"""Douglas-Peucker simplification of a curve in the log p-h chart's own proportions, so the isotherms are sampled
densely (smooth where they bend, e.g. near the critical point) without storing hundreds of points."""
import math


def simplify(pts, tol=0.0004, h_span=350.0, logp_span=2.0):
    """pts [[h, p], ...]; keeps the points needed to stay within tol (fraction of the chart) of the dense curve."""
    if len(pts) < 3:
        return pts
    xy = [(h / h_span, math.log10(p) / logp_span) for h, p in pts]
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (x0, y0), (x1, y1) = xy[a], xy[b]
        dx, dy = x1 - x0, y1 - y0
        L = math.hypot(dx, dy) or 1e-12
        best, idx = -1.0, None
        for k in range(a + 1, b):
            d = abs(dy * (xy[k][0] - x0) - dx * (xy[k][1] - y0)) / L
            if d > best:
                best, idx = d, k
        if idx is not None and best > tol:
            keep[idx] = True
            stack += [(a, idx), (idx, b)]
    return [q for q, k in zip(pts, keep) if k]
