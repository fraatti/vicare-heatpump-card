#!/usr/bin/env python3
"""Build the isotherms (iso) of the refrigerants CoolProp has a ready-made fluid for (R410A, R32, R290, R134a, R407C)
in VHP_REFRIGERANTS in dist/vicare-heatpump-card.js, over the whole height of the card's log p-h chart.

Needs CoolProp. Run from the repository root after tools/make_sat.py (the chart's top pressure is 1.12 x the highest
bubble pressure of sat), before tools/make_mixtures.py (which builds the blends' isotherms itself):
  python3 tools/make_iso.py
  iso  [[T C, [[h kJ/kg, p bar a], ...]], ...] for -30 ... 120 C in 10 K steps, from the top of the chart down to
       1 bar: the liquid part (nearly vertical), the two-phase step between the bubble and dew points, then vapour.
       Above the critical temperature the isotherm is one supercritical curve.
Enthalpy on the IIR reference (h = 200 kJ/kg for saturated liquid at 0 C), like the other tables.
"""
import json
import re
import sys

import numpy as np
import CoolProp.CoolProp as CP

from polyline import simplify

PATH = "dist/vicare-heatpump-card.js"
K = 273.15

if __name__ == "__main__":
    src = open(PATH, encoding="utf-8").read()
    m = re.search(r"^const VHP_REFRIGERANTS = (\{.*\});$", src, re.M)
    R = json.loads(m.group(1))
    for name, d in R.items():
        fl = "HEOS::" + name
        try:
            Tc = CP.PropsSI("Tcrit", fl) - K
        except ValueError:
            continue  # a blend: tools/make_mixtures.py
        h0 = CP.PropsSI("H", "T", K, "Q", 0, fl)
        hr = lambda h: round((h - h0) / 1000 + 200, 1)
        ptop = max(r[1] for r in d["sat"]) * 1.12 * 1.05  # a little above the chart's top
        iso = []
        for t in range(-30, 121, 10):  # every 10 K: the enlarged chart shows all, the normal one every 20 K
            T, pts = t + K, []
            if t < Tc - 0.5:
                pb = CP.PropsSI("P", "T", T, "Q", 0, fl) / 1e5
                pd = CP.PropsSI("P", "T", T, "Q", 1, fl) / 1e5
                for q in np.geomspace(ptop, pb * 1.002, 40):
                    try:
                        pts.append([hr(CP.PropsSI("H", "T", T, "P", q * 1e5, fl)), round(float(q), 3)])
                    except ValueError:
                        pass
                pts.append([hr(CP.PropsSI("H", "T", T, "Q", 0, fl)), round(pb, 3)])
                pts.append([hr(CP.PropsSI("H", "T", T, "Q", 1, fl)), round(pd, 3)])
                ps = np.geomspace(pd, 1.0, 160)[1:]
            else:
                ps = np.geomspace(ptop, 1.0, 200)
            for q in ps:
                try:
                    pts.append([hr(CP.PropsSI("H", "T", T, "P", float(q) * 1e5, fl)), round(float(q), 3)])
                except ValueError:
                    pass
            # dense sampling, then only the points needed for a smooth line; liquid (with the bubble point) and
            # vapour (from the dew point) separately, so the corners at the dome stay exact
            if t < Tc - 0.5:
                nb = next(n for n, q in enumerate(pts) if q[1] == round(pb, 3))
                pts = simplify(pts[: nb + 1]) + simplify(pts[nb + 1 :])
            else:
                pts = simplify(pts)
            iso.append([t, pts])
        d["iso"] = iso
        print(name, "iso", [(t, len(p), p[0]) for t, p in iso], file=sys.stderr)
    new = "const VHP_REFRIGERANTS = " + json.dumps(R, separators=(",", ":")) + ";"
    open(PATH, "w", encoding="utf-8").write(src[: m.start()] + new + src[m.end():])
