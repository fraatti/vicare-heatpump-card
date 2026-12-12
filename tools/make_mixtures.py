#!/usr/bin/env python3
"""Build the refrigerant tables of zeotropic blends that CoolProp has no ready-made fluid for (R452B, R454B,
R454C) and add them to VHP_REFRIGERANTS in dist/vicare-heatpump-card.js.

Needs CoolProp (pip install CoolProp). The blends are mixed from their components by mass. Saturation comes from
(Q, T) flashes, with CoolProp's phase envelope (bubble and dew lines) as the fallback where a flash fails; the vapour
from gas-phase (p, T) flashes. The sat rows run like those of the other refrigerants (tools/make_sat.py: 2 K steps,
then a few rows up to Tc - 1 K). Rows up to LEGACY_TOP keep the original method; the rows above it, close to the
critical point where plain flashes fail and the fallback breaks down, come from (Q, T) flashes started from the
phase envelope (sat_exact). Enthalpy and entropy are
shifted to the IIR reference (h = 200 kJ/kg, s = 1 kJ/(kg K) for saturated liquid at 0 C), like the other tables.
The entry has the same keys as the others: tc, crit, sat, sh, tg, vap, iso, svap, dvap, ise, isd.
Run from the repository root: python3 tools/make_mixtures.py
"""
import json
import math
import re
import sys

import numpy as np
import CoolProp
from polyline import simplify
from CoolProp.CoolProp import AbstractState, PyGuessesStructure

from make_sat import check, sat_temps

PATH = "dist/vicare-heatpump-card.js"
K = 273.15
LEGACY_TOP = 74  # the sat rows up to here (the original table) keep sat_point; those above come from sat_exact

BLENDS = {
    "R452B": (["R32", "R125", "R1234yf"], [0.67, 0.07, 0.26]),
    "R454B": (["R32", "R1234yf"], [0.689, 0.311]),
    "R454C": (["R32", "R1234yf"], [0.215, 0.785]),
}


def nice_steps(lo, hi, count):
    raw = (hi - lo) / count
    mag = 10 ** math.floor(math.log10(raw))
    step = next(s * mag for s in (1, 2, 2.5, 5, 10) if s * mag >= raw)
    v = math.ceil(lo / step) * step
    out = []
    while v <= hi + 1e-9:
        out.append(round(v, 6))
        v += step
    return out


def r4(v):
    return float(f"{v:.4g}")


def build(name, comps, mf):
    AS = AbstractState("HEOS", "&".join(comps))
    AS.set_mass_fractions(mf)
    M = AS.molar_mass()
    crit = [c for c in AS.all_critical_points() if c.p > 0][0]
    Tc, pc = crit.T - K, crit.p / 1e5

    AS.build_phase_envelope("")
    PE = AS.get_phase_envelope_data()
    Q = np.array(PE.Q)
    T = np.array(PE.T) - K
    p = np.array(PE.p) / 1e5

    def branch(mask):
        idx = np.where(mask & (p < pc * 0.98) & (p > 0.05))[0]
        return idx[np.argsort(T[idx])]

    dew, bub = branch(Q > 0.5), branch(Q < 0.5)

    def env_p(br, t):  # pressure on a branch of the phase envelope, interpolated in log p
        return float(np.exp(np.interp(t, T[br], np.log(p[br]))))

    def dew_T_at_p(pp):
        o = np.argsort(p[dew])
        return float(np.interp(pp, p[dew][o], T[dew][o]))

    def fresh(phase=None):
        a = AbstractState("HEOS", "&".join(comps))
        a.set_mass_fractions(mf)
        if phase is not None:
            a.specify_phase(phase)
        return a

    def sat_point(t, q):
        """(p bar, h kJ/kg, s kJ/kg K, rho kg/m3) of saturated liquid (q 0) or vapour (q 1), without reference shift."""
        try:
            a = fresh()
            a.update(CoolProp.QT_INPUTS, q, t + K)
            return a.p() / 1e5, a.hmass() / 1000, a.smass() / 1000, a.rhomass()
        except ValueError:
            pp = env_p(dew if q else bub, t)
            a = fresh(CoolProp.iphase_gas if q else CoolProp.iphase_liquid)
            a.update(CoolProp.PT_INPUTS, pp * 1e5, t + K + (0.01 if q else -0.01))
            return pp, a.hmass() / 1000, a.smass() / 1000, a.rhomass()

    z = list(AS.get_mole_fractions())
    X, rl, rv = np.array(PE.x), np.array(PE.rhomolar_liq), np.array(PE.rhomolar_vap)

    def sat_exact(t, q):
        """Like sat_point, by a (Q, T) flash started from the phase envelope interpolated at t: works up to the
        critical point. On the envelope the *_vap arrays and y belong to the bulk (composition z) on both branches,
        the *_liq arrays and x to the incipient phase."""
        br = np.where(((Q > 0.5) if q else (Q < 0.5)) & (p > 0.05) & (p < pc * 1.01))[0]
        br = br[np.argsort(T[br])]
        br = br[np.unique(T[br], return_index=True)[1]]
        if not (T[br][0] <= t < Tc):
            raise ValueError(f"T {t} outside the {'dew' if q else 'bubble'} branch")
        ip = lambda arr: float(np.interp(t, T[br], arr[br]))
        g = PyGuessesStructure()
        g.T, g.p = t + K, math.exp(ip(np.log(p))) * 1e5
        inc = [ip(X[j]) for j in range(len(z))]
        if q:
            g.y, g.x, g.rhomolar_vap, g.rhomolar_liq = z, inc, ip(rv), ip(rl)
        else:
            g.x, g.y, g.rhomolar_liq, g.rhomolar_vap = z, inc, ip(rv), ip(rl)
        a = fresh()
        a.update_with_guesses(CoolProp.QT_INPUTS, q, t + K, g)
        return a.p() / 1e5, a.hmass() / 1000, a.smass() / 1000, a.rhomass()

    def sat_row(t, q):
        return sat_point(t, q) if t <= LEGACY_TOP else sat_exact(t, q)

    l0 = sat_point(0, 0)
    h_off, s_off = 200 - l0[1], 1 - l0[2]

    def gas_pt(pb, t):
        a = fresh(CoolProp.iphase_gas)
        a.update(CoolProp.PT_INPUTS, pb * 1e5, t + K)
        return a.hmass() / 1000 + h_off, a.smass() / 1000 + s_off, a.rhomass()

    def liq_h(pb, t):
        try:
            a = fresh(CoolProp.iphase_liquid)
            a.update(CoolProp.PT_INPUTS, pb * 1e5, t + K)
            return a.hmass() / 1000 + h_off
        except ValueError:
            return sat_point(t, 0)[1] + h_off

    temps = sat_temps(Tc)
    t_top = temps[-1]
    sat = []
    for t in temps:
        lq, vp = sat_row(t, 0), sat_row(t, 1)
        sat.append([t, round(lq[0], 3), round(vp[0], 3), round(lq[1] + h_off, 2), round(vp[1] + h_off, 2)])
    # critical point: its enthalpy from a flash at the critical density
    a = fresh()
    try:
        a.update(CoolProp.DmolarT_INPUTS, crit.rhomolar, crit.T)
        h_crit = a.hmass() / 1000 + h_off
    except ValueError:
        h_crit = (sat[-1][3] + sat[-1][4]) / 2
    check(name, sat, [h_crit, pc])

    sh = list(range(0, 101, 5))
    tg = [t for t in range(-30, 76, 5) if t <= Tc - 3]
    vap, svap, dvap = [], [], []
    for t in tg:
        pd, hv0, sv0, dv0 = sat_point(t, 1)
        rh, rs, rd = [round(hv0 + h_off, 1)], [round(sv0 + s_off, 4)], [r4(dv0)]
        for x in sh[1:]:
            h, s, d = gas_pt(pd, t + x)
            rh.append(round(h, 1))
            rs.append(round(s, 4))
            rd.append(r4(d))
        vap.append(rh)
        svap.append(rs)
        dvap.append(rd)

    p_top = max(r[1] for r in sat)
    pmax = p_top * 1.12
    hmax = math.ceil((max(r[4] for r in sat) + 70) / 50) * 50

    # isotherms: liquid (above the bubble pressure), the two-phase step, vapour down to 1 bar
    iso = []
    for T_iso in range(-30, 121, 10):  # every 10 K, like tools/make_iso.py
        pts = []
        if T_iso <= t_top:
            lq, vp = sat_row(T_iso, 0), sat_row(T_iso, 1)
            pb, pd = lq[0], vp[0]
            for q in np.geomspace(pmax * 1.05, pb * 1.002, 40):  # from a little above the chart's top
                try:
                    pts.append([round(liq_h(float(q), T_iso), 1), round(float(q), 3)])
                except ValueError:
                    pass
            pts.append([round(lq[1] + h_off, 1), round(pb, 3)])
            pts.append([round(vp[1] + h_off, 1), round(pd, 3)])
            ps = np.geomspace(pd, 1.0, 160)[1:]
        else:
            ps = np.geomspace(pmax * 1.05, 1.0, 200)  # supercritical: flashes that fail are skipped
        for q in ps:
            try:
                h, _, _ = gas_pt(float(q), T_iso)
                pts.append([round(h, 1), round(float(q), 3)])
            except ValueError:
                pass
        # dense sampling, then only the points needed for a smooth line; liquid (with the bubble point) and
        # vapour (from the dew point) separately, so the corners at the dome stay exact
        if T_iso <= t_top:
            nb = next(n for n, q in enumerate(pts) if q[1] == round(pb, 3))
            pts = simplify(pts[: nb + 1]) + simplify(pts[nb + 1 :])
        else:
            pts = simplify(pts)
        iso.append([T_iso, pts])

    # isentropes and isochores in the vapour region, by bisection on gas (p, T) flashes
    pgrid = [10 ** (k * math.log10(pmax * 1.05) / 160) for k in range(161)]  # dense; simplified afterwards

    def solve(pb, fn, target, rising):
        if pb >= pc * 0.98:
            lo = Tc + 0.5
        else:
            lo = dew_T_at_p(pb) + 0.05
        hi = lo + 150
        try:
            flo, fhi = fn(pb, lo), fn(pb, hi)
        except ValueError:
            return None
        if rising and not (flo <= target <= fhi):
            return None
        if not rising and not (fhi <= target <= flo):
            return None
        for _ in range(32):
            m = (lo + hi) / 2
            v = fn(pb, m)
            if (v < target) == rising:
                lo = m
            else:
                hi = m
        return gas_pt(pb, (lo + hi) / 2)[0]

    s_of = lambda pb, t: gas_pt(pb, t)[1]
    d_of = lambda pb, t: gas_pt(pb, t)[2]
    s_hi = sat_point(-25, 1)[2] + s_off
    s_lo = sat_point(min(65, t_top), 1)[2] + s_off
    try:
        s_right = s_of(1.5, dew_T_at_p(1.5) + 120)
    except ValueError:
        s_right = s_hi + 0.3
    def line(point):
        """point(pb) -> h or None along pgrid; the start on the dew line found by bisection in p, then simplified."""
        pts, prev = [], None
        for pb in pgrid:
            h = point(pb)
            if h is None or h > hmax + 110:
                if pts:
                    break
                prev = pb
                continue
            if not pts and prev is not None:
                lo, hi = prev, pb
                for _ in range(20):
                    m = math.sqrt(lo * hi)
                    if point(m) is None:
                        lo = m
                    else:
                        hi = m
                hb = point(hi)
                if hb is not None:
                    pts.append([round(hb, 1), round(hi, 3)])
            pts.append([round(h, 1), round(pb, 3)])
        return simplify(pts) if len(pts) >= 3 else []

    ise = [[s, pts] for s in nice_steps(min(s_lo, s_hi), max(s_right, s_hi), 10) for pts in [line(lambda pb: solve(pb, s_of, s, True))] if pts]
    rho_lo = d_of(1.0, dew_T_at_p(1.0) + 100)
    rho_hi = sat_point(min(40, t_top), 1)[3]
    isd = [[rho, pts] for rho in [v for v in (1, 1.5, 2, 3, 5, 7, 10, 15, 20, 30, 50, 70, 100, 150, 200) if rho_lo * 1.2 <= v <= rho_hi]
           for pts in [line(lambda pb: solve(pb, d_of, rho, False))] if pts]
    print(name, "Tc", round(Tc, 1), "pc", round(pc, 2), "sat", len(sat), "tg", len(tg), "ise", [x[0] for x in ise], "isd", [x[0] for x in isd], file=sys.stderr)
    return {"tc": round(Tc, 1), "crit": [round(h_crit, 1), round(pc, 2)], "sat": sat, "sh": sh, "tg": tg, "vap": vap,
            "iso": iso, "svap": svap, "dvap": dvap, "ise": ise, "isd": isd}


src = open(PATH, encoding="utf-8").read()
m = re.search(r"^const VHP_REFRIGERANTS = (\{.*\});$", src, re.M)
if not m:
    sys.exit("VHP_REFRIGERANTS not found")
R = json.loads(m.group(1))
for name, (comps, mf) in BLENDS.items():
    R[name] = build(name, comps, mf)
new = "const VHP_REFRIGERANTS = " + json.dumps(R, separators=(",", ":")) + ";"
src = src[: m.start()] + new + src[m.end():]
open(PATH, "w", encoding="utf-8").write(src)
print("size", len(new), file=sys.stderr)
