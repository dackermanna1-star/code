"""World outlines for the atlas, in the Equal Earth projection (1000 x 487 units).
Modern coast: Natural Earth 1:110m (public domain). Ancient coasts: present-day coastlines moved to their reconstructed
positions with GPlates Web Service, model MERDITH2021 (Merdith et al. 2021, CC BY) - outlines of today's land, not ancient shores.
Usage: python3 -I scripts/build-maps.py <dir with land110.json p66.json p318.json> src/data/coastlines.json"""
import json, math, sys
A = (1.340264, -0.081106, 0.000893, 0.003796); M = math.sqrt(3) / 2
def proj(lon, lat):
    l, p = math.radians(lon), math.radians(lat); t = math.asin(M * math.sin(p)); t2 = t * t; t6 = t2 ** 3
    x = l * math.cos(t) / (M * (A[0] + 3 * A[1] * t2 + t6 * (7 * A[2] + 9 * A[3] * t2))); y = t * (A[0] + A[1] * t2 + t6 * (A[2] + A[3] * t2))
    return 500 + x * 500 / 2.70663, 243.5 - y * 243.5 / 1.31737
def simp(pts, eps):
    if len(pts) < 3: return pts
    (x0, y0), (x1, y1) = pts[0], pts[-1]; dx, dy = x1 - x0, y1 - y0; L = math.hypot(dx, dy); best, bi = 0, 0
    for i in range(1, len(pts) - 1):
        px, py = pts[i]; d = abs(dy * px - dx * py + x1 * y0 - y1 * x0) / L if L > 1e-9 else math.hypot(px - x0, py - y0)
        if d > best: best, bi = d, i
    return [pts[0], pts[-1]] if best < eps else simp(pts[:bi + 1], eps)[:-1] + simp(pts[bi:], eps)
def rings(g):
    if g['type'] == 'Polygon': yield g['coordinates'][0]
    elif g['type'] == 'MultiPolygon':
        for p in g['coordinates']: yield p[0]
def path(f, eps, amin):
    out = []; sys.setrecursionlimit(20000)
    for ft in json.load(open(f))['features']:
        for r in rings(ft['geometry']):
            if max(abs(r[i][0] - r[i - 1][0]) for i in range(1, len(r))) > 180 and min(p[1] for p in r) > -60: continue
            q = [proj(*p[:2]) for p in r]; a = abs(sum(q[i - 1][0] * q[i][1] - q[i][0] * q[i - 1][1] for i in range(len(q)))) / 2
            if a < amin: continue
            h = len(q) // 2; s = simp(q[:h + 1], eps)[:-1] + simp(q[h:], eps)
            if len(s) > 3: out.append('M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in s[:-1]) + 'Z')
    return ''.join(out)
d, o = sys.argv[1:3]
res = {'now': path(d + '/land110.json', .35, .6), 'ma66': path(d + '/p66.json', .6, 3), 'ma318': path(d + '/p318.json', .6, 3)}
json.dump(res, open(o, 'w')); print({k: len(v) for k, v in res.items()})
