#!/usr/bin/env python3
"""Add entropy and density data for the log p-h chart to VHP_REFRIGERANTS in dist/vicare-heatpump-card.js.

Needs CoolProp (pip install CoolProp). For each refrigerant it adds, next to the existing tables:
  svap  entropy of superheated vapour, kJ/(kg K), on the same grid as vap (rows: dew temperatures tg,
        columns: superheat sh); the card uses it for point 2s (isentropic compression) and the
        compressor's isentropic efficiency
  dvap  density of superheated vapour, kg/m3, same grid (suction gas density)
  ise   isentropes for drawing: [[s, [[h, p], ...]], ...] in the vapour region, h kJ/kg, p bar a
  isd   isochores for drawing:  [[rho, [[h, p], ...]], ...] in the vapour region
Reference state IIR (h = 200 kJ/kg, s = 1 kJ/(kg K) for saturated liquid at 0 C), as the existing tables.
The plot range (and so the reach of ise and isd) follows sat: run it after tools/make_sat.py.
Run from the repository root: python3 tools/make_ph_extras.py
"""
import json
import math
import re
import sys

import CoolProp.CoolProp as CP

from polyline import simplify

PATH = "dist/vicare-heatpump-card.js"
src = open(PATH, encoding="utf-8").read()
m = re.search(r"^const VHP_REFRIGERANTS = (\{.*\});$", src, re.M)
if not m:
    sys.exit("VHP_REFRIGERANTS not found")
R = json.loads(m.group(1))

K = 273.15


def r(v, n):
    return float(f"{v:.{n}g}") if abs(v) >= 1 else round(v, n)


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


for name, d in R.items():
    fl = name
    try:
        CP.PropsSI("Tcrit", fl)
    except ValueError:
        continue  # a blend built by tools/make_mixtures.py, which makes these tables itself
    tg, sh = d["tg"], d["sh"]
    svap, dvap = [], []
    for t in tg:
        p = CP.PropsSI("P", "T", t + K, "Q", 1, fl)
        tdew = t + K
        rs, rd = [], []
        for x in sh:
            T = tdew + max(x, 0.05)
            rs.append(round(CP.PropsSI("S", "P", p, "T", T, fl) / 1000, 4))
            rd.append(r(CP.PropsSI("D", "P", p, "T", T, fl), 4))
        svap.append(rs)
        dvap.append(rd)
    d["svap"], d["dvap"] = svap, dvap

    # plot range as the card draws it
    pmax = max(row[1] for row in d["sat"]) * 1.12
    hmax = math.ceil((max(row[4] for row in d["sat"]) + 70) / 50) * 50
    tcrit = CP.PropsSI("Tcrit", fl)
    # dense in pressure (the lines are simplified afterwards), a little above the chart's top
    pgrid = [10 ** (k * math.log10(pmax * 1.05) / 240) for k in range(241)]

    def line(point):
        """point(pb) -> h or None along pgrid; the start on the dew line found exactly by bisection in p,
        then simplified to the points needed for a smooth line within about a pixel."""
        pts, prev = [], None
        for pb in pgrid:
            h = point(pb)
            if h is None or h > hmax + 110:
                if pts:
                    break
                prev = pb
                continue
            if not pts and prev is not None:
                lo, hi = prev, pb  # no line at lo, a line at hi: the dew line lies between
                for _ in range(30):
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

    def dew_p(T):
        return CP.PropsSI("P", "T", T, "Q", 1, fl) / 1e5

    # isentropes: from the saturated vapour line up and to the right
    s_hi_sat = CP.PropsSI("S", "T", K - 25, "Q", 1, fl) / 1000
    s_lo_sat = CP.PropsSI("S", "T", min(K + 65, tcrit - 3), "Q", 1, fl) / 1000
    s_right = CP.PropsSI("S", "P", 1.5e5, "H", hmax * 1000, fl) / 1000
    svals = [s for s in nice_steps(min(s_lo_sat, s_hi_sat), max(s_right, s_hi_sat), 10)]
    def ise_h(pb, s):
        p = pb * 1e5
        try:
            sv = CP.PropsSI("S", "P", p, "Q", 1, fl) / 1000
        except ValueError:
            sv = -1  # above the critical pressure: always vapour-like
        if s < sv:
            return None
        try:
            return CP.PropsSI("H", "P", p, "S", s * 1000, fl) / 1000
        except ValueError:
            return None

    ise = [[s, pts] for s in svals for pts in [line(lambda pb: ise_h(pb, s))] if pts]
    d["ise"] = ise

    # isochores: suction gas density lines
    rho_lo = CP.PropsSI("D", "P", 1.0e5, "H", hmax * 1000, fl)
    rho_hi = CP.PropsSI("D", "T", min(K + 40, tcrit - 10), "Q", 1, fl)
    rvals = [v for v in (1, 1.5, 2, 3, 5, 7, 10, 15, 20, 30, 50, 70, 100, 150, 200) if rho_lo * 1.2 <= v <= rho_hi]
    def isd_h(pb, rho):
        p = pb * 1e5
        try:
            dv = CP.PropsSI("D", "P", p, "Q", 1, fl)
        except ValueError:
            dv = 1e9
        if rho > dv:
            return None  # denser than saturated vapour at this pressure: inside the dome
        try:
            return CP.PropsSI("H", "P", p, "D", rho, fl) / 1000
        except ValueError:
            return None

    isd = [[rho, pts] for rho in rvals for pts in [line(lambda pb: isd_h(pb, rho))] if pts]
    d["isd"] = isd
    print(name, "ise", [x[0] for x in ise], "isd", [x[0] for x in isd], file=sys.stderr)

new = "const VHP_REFRIGERANTS = " + json.dumps(R, separators=(",", ":")) + ";"
src = src[: m.start()] + new + src[m.end():]
open(PATH, "w", encoding="utf-8").write(src)
print("size", len(new), file=sys.stderr)
