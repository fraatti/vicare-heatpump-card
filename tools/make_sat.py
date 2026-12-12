#!/usr/bin/env python3
"""Build the saturation tables (sat, tc, crit) of the refrigerants CoolProp has a ready-made fluid for (R410A, R32,
R290, R134a, R407C) in VHP_REFRIGERANTS in dist/vicare-heatpump-card.js.

Needs CoolProp (pip install CoolProp). Fluids are CoolProp's HEOS ones (R410A and R407C are its pseudo-pure fluids,
whose bubble and dew pressures differ). Enthalpy is shifted to the IIR reference (h = 200 kJ/kg for saturated
liquid at 0 C), like the other tables.
  sat   [T C, p_bubble bar a, p_dew bar a, h_liquid kJ/kg, h_vapour kJ/kg] from -40 C in 2 K steps up to about
        Tc - 3 K, then a few rows closer to the critical point (sat_temps) so that the log p-h dome closes smoothly
        at crit; the near-critical temperatures are not whole numbers (rounded to 0.1 K)
  tc    critical temperature, C
  crit  [h, p] of the critical point (h at the critical temperature and density)
The blends without a CoolProp fluid (R452B, R454B, R454C) are left to tools/make_mixtures.py.
Run from the repository root, before tools/make_ph_extras.py (which takes its plot range from sat):
  python3 tools/make_sat.py
"""
import json
import math
import re
import sys

import CoolProp.CoolProp as CP

PATH = "dist/vicare-heatpump-card.js"
K = 273.15


def sat_temps(tc):
    """Table temperatures for critical temperature tc (C): -40 C in 2 K steps up to Tc - 3 K, then Tc - 3, - 2, - 1.5
    and - 1 K (rounded to 0.1 K, those at least 0.5 K above the row before)."""
    ts = list(range(-40, 2 * math.floor((tc - 3) / 2) + 1, 2))
    for off in (3, 2, 1.5, 1):
        t = round(tc - off, 1)
        if t >= ts[-1] + 0.5:
            ts.append(int(t) if t == int(t) else t)
    return ts


def check(name, sat, crit):
    """Bubble and dew pressures rise with T and stay below the critical pressure, h' rises and h'' ends above h_crit."""
    for a, b in zip(sat, sat[1:]):
        if not (b[0] > a[0] and b[1] > a[1] and b[2] > a[2] and b[3] > a[3]):
            sys.exit(f"{name}: sat not monotonic at {a[0]} -> {b[0]}")
    last = sat[-1]
    if not (last[1] < crit[1] and last[2] < crit[1] and last[3] < crit[0] < last[4]):
        sys.exit(f"{name}: last row {last} not below the critical point {crit}")


if __name__ == "__main__":
    src = open(PATH, encoding="utf-8").read()
    m = re.search(r"^const VHP_REFRIGERANTS = (\{.*\});$", src, re.M)
    if not m:
        sys.exit("VHP_REFRIGERANTS not found")
    R = json.loads(m.group(1))

    for name, d in R.items():
        fl = "HEOS::" + name
        try:
            Tc = CP.PropsSI("Tcrit", fl)
        except ValueError:
            continue  # a blend built by tools/make_mixtures.py
        pc = CP.PropsSI("pcrit", fl)
        h0 = CP.PropsSI("H", "T", K, "Q", 0, fl)
        hr = lambda h: (h - h0) / 1000 + 200
        sat = []
        for t in sat_temps(Tc - K):
            T = t + K
            sat.append([t, round(CP.PropsSI("P", "T", T, "Q", 0, fl) / 1e5, 3), round(CP.PropsSI("P", "T", T, "Q", 1, fl) / 1e5, 3),
                        round(hr(CP.PropsSI("H", "T", T, "Q", 0, fl)), 2), round(hr(CP.PropsSI("H", "T", T, "Q", 1, fl)), 2)])
        crit = [round(hr(CP.PropsSI("H", "T", Tc, "Dmass", CP.PropsSI("rhomass_critical", fl), fl)), 1), round(pc / 1e5, 2)]
        check(name, sat, crit)
        d["tc"], d["crit"], d["sat"] = round(Tc - K, 1), crit, sat
        print(name, "Tc", d["tc"], "crit", crit, "sat", len(sat), "rows, last", sat[-1], file=sys.stderr)

    new = "const VHP_REFRIGERANTS = " + json.dumps(R, separators=(",", ":")) + ";"
    src = src[: m.start()] + new + src[m.end():]
    open(PATH, "w", encoding="utf-8").write(src)
    print("size", len(new), file=sys.stderr)
