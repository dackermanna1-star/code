"""Maps, city lights, stars and the spreading-ripple illustration."""
from engine import *; import json, zipfile, io
D = f"{WORK}/data/"
@functools.lru_cache(4)
def coast(res):
    j = json.load(open(D + f"land{res}.json")); (sx, sy), (tx, ty) = j["transform"]["scale"], j["transform"]["translate"]; out = []
    for a in j["arcs"]:
        q = np.cumsum(np.array(a, float), 0); q[:, 0] = q[:, 0] * sx + tx; q[:, 1] = q[:, 1] * sy + ty; k = np.where(np.abs(np.diff(q[:, 0])) > 60)[0] + 1; out += [p for p in np.split(q, k) if len(p) > 1]      # no lines across the date line
    return out
@functools.lru_cache(1)
def rivers():
    o = []
    for f in json.load(open(D + "rivers.geojson"))["features"]:
        g = f["geometry"] or {}; L = [g["coordinates"]] if g.get("type") == "LineString" else g.get("coordinates", [])
        o += [np.array(l, float)[:, :2] for l in L if len(l) > 2]
    return o
@functools.lru_cache(1)
def cities():
    z = zipfile.ZipFile(D + "cities15000.zip"); r = []
    for ln in io.TextIOWrapper(z.open("cities15000.txt"), "utf8"): p = ln.split("\t"); r.append((float(p[5]), float(p[4]), float(p[14] or 0)))
    a = np.array(r); return a[a[:, 2] > 0]
class View:
    """Equirectangular window: centre lon/lat and pixels per degree."""
    def __init__(s, lon, lat, k): s.lon, s.lat, s.k = lon, lat, k; s.c = max(.35, math.cos(math.radians(lat))) if k > 14 else lerp(.80, max(.35, math.cos(math.radians(lat))), clamp((k - 5.4) / 9))
    def xy(s, lon, lat): return (np.asarray(lon) - s.lon) * s.k * s.c + W / 2, -(np.asarray(lat) - s.lat) * s.k + H / 2
def views(a, b, u): return View(lerp(a[0], b[0], u), lerp(a[1], b[1], u), math.exp(lerp(math.log(a[2]), math.log(b[2]), u)))
def lines(c, V, arcs, col, a, sw=1.4, f=1.0, skip=1):
    if a <= .003: return
    p = skia.Path()
    for q in arcs:
        x, y = V.xy(q[:, 0], q[:, 1])
        if x.max() < -50 or x.min() > W + 50 or y.max() < -50 or y.min() > H + 50: continue
        n = max(2, int(len(x) * f)); p.addPoly([skia.Point(float(u), float(v)) for u, v in zip(x[:n:skip], y[:n:skip])], False)
    c.drawPath(p, skia.Paint(AntiAlias=True, Color=rgb(col, a), Style=skia.Paint.kStroke_Style, StrokeWidth=sw))
def splat(x, y, w, col, rad=1.0, glow=.8):
    """Additive points -> float image."""
    B = np.zeros((H // 1, W // 1, 3), np.float32); ok = (x > 1) & (x < W - 2) & (y > 1) & (y < H - 2); x, y, w = x[ok], y[ok], w[ok]; col = np.broadcast_to(np.asarray(col, np.float32), (len(ok), 3))[ok] / 255
    xi, yi = x.astype(int), y.astype(int); fx, fy = x - xi, y - yi
    for dx, dy, k in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)): np.add.at(B, (yi + dy, xi + dx), col * (w * k)[:, None])
    o = cv2.GaussianBlur(B, (0, 0), rad) * (rad * rad * 7)
    if glow: s = cv2.resize(B, (W // 4, H // 4), interpolation=cv2.INTER_AREA); o += cv2.resize(cv2.GaussianBlur(s, (0, 0), 2.6), (W, H)) * 150 * glow * .35
    m = o.max(2) + 1e-6; L = np.minimum(1, .33 * np.log1p(4.2 * m)); hue = o / m[..., None]; wh = (.55 * np.clip((m - 1.5) / 9, 0, 1))[..., None]
    return (hue + (1 - hue) * wh) * L[..., None]
def add_img(c, B, a=1.0):
    B = np.clip(B * a, 0, 1); im = np.dstack([B, B.max(2)]); c.drawImage(to_img((im * 255).astype(np.uint8)), 0, 0, skia.SamplingOptions(), skia.Paint(BlendMode=skia.BlendMode.kScreen))
@functools.lru_cache(1)
def alt_cities():
    """The same shores and rivers, settled by somebody else."""
    r = np.random.default_rng(1642); C = cities(); P = np.vstack([q[::3] for q in coast("50") if len(q) > 6] + [q[::2] for q in rivers()] * 2); P = P[P[:, 1] > -56]
    H2, ex, ey = np.histogram2d(C[:, 0], C[:, 1], bins=(180, 90), range=((-180, 180), (-90, 90))); H2 = cv2.GaussianBlur(H2.astype(np.float32), (0, 0), 1.3)
    d = H2[np.clip(((P[:, 0] + 180) / 2).astype(int), 0, 179), np.clip(((P[:, 1] + 90) / 2).astype(int), 0, 89)]; q = P[r.choice(len(P), 1500, p=d / d.sum())]        # new centres
    n = 25000; w = r.pareto(1.15, len(q)) + .3; k = r.choice(len(q), n, p=w / w.sum()); s = r.exponential(1.15, n)[:, None] * r.normal(0, 1, (n, 2)) * .8; o = q[k] + s
    keep = d[np.random.default_rng(3).choice(len(P), n)] >= 0; g = H2[np.clip(((o[:, 0] + 180) / 2).astype(int), 0, 179), np.clip(((o[:, 1] + 90) / 2).astype(int), 0, 89)]
    m = keep & (g > .25); return np.column_stack([o, r.pareto(1.2, n) * 22000 + 12000])[m]
def lights(V, C, col, amt=1.0, on=None):
    x, y = V.xy(C[:, 0], C[:, 1]); w = np.clip((C[:, 2] / 9e4) ** .55, .16, 6) * .34 * amt * max(1, (V.k / 9) ** .55)
    if on is not None: w = w * on
    return splat(x, y, w, col, max(.8, min(2.2, V.k / 18)))
# ---- the ripple: arrival time grows with distance from one road in Lincolnshire --------------
ROAD = (-.63, 52.81)
@functools.lru_cache(1)
def ripple():
    r = np.random.default_rng(12); C = cities(); E = C[(C[:, 0] > -11) & (C[:, 0] < 9) & (C[:, 1] > 48) & (C[:, 1] < 60)]; ex = np.vstack([np.repeat(E, 9, 0)]); ex[:, :2] += r.normal(0, .12, (len(ex), 2)); ex[:, 2] = 9000
    L = np.column_stack([ROAD[0] + r.normal(0, .22, 900), ROAD[1] + r.normal(0, .14, 900), np.full(900, 5000.)]); A = np.vstack([C, ex, L])
    la, lo = np.radians(A[:, 1]), np.radians(A[:, 0]); a0, o0 = math.radians(ROAD[1]), math.radians(ROAD[0]); km = 6371 * np.arccos(np.clip(np.sin(la) * math.sin(a0) + np.cos(la) * math.cos(a0) * np.cos(lo - o0), -1, 1))
    t = 1642 + 17 * np.log1p(km / 6) * (1 + .20 * r.normal(size=len(A))) + r.exponential(16, len(A)) + np.where(km > 3500, r.uniform(20, 120, len(A)), 0); return A, t
# ---- sky ------------------------------------------------------------------------------------
@functools.lru_cache(1)
def stars():
    r = []
    for f in json.load(open(D + "stars6.json"))["features"]:
        lo, la = f["geometry"]["coordinates"]; p = f["properties"]
        try: r.append((lo, la, float(p["mag"]), float(p.get("bv") or 0), int(f["id"])))
        except Exception: pass
    return np.array(r)
def sky(ra0=84, de0=-3, k=17.0, roll=0.0):
    S = stars(); a, d = np.radians(S[:, 0]), np.radians(S[:, 1]); a0, d0 = math.radians(ra0), math.radians(de0); cc = np.sin(d0) * np.sin(d) + np.cos(d0) * np.cos(d) * np.cos(a - a0)
    x = -np.cos(d) * np.sin(a - a0) / np.maximum(cc, .1); y = -(np.cos(d0) * np.sin(d) - np.sin(d0) * np.cos(d) * np.cos(a - a0)) / np.maximum(cc, .1); q = k * 57.3; X, Y = x * q, y * q
    X, Y = X * math.cos(roll) - Y * math.sin(roll) + W / 2, X * math.sin(roll) + Y * math.cos(roll) + H / 2; X[cc < .3] = -999; return X, Y, S
HIP = lambda S, h: int(np.where(S[:, 4] == h)[0][0])
ORION = [(27989, 25336), (27989, 26727), (25336, 25930), (25930, 26311), (26311, 26727), (26727, 27366), (25930, 24436), (27989, 26207), (26207, 25336)]
ALT1 = [27989, 37279, 32349, 27366, 26311, 27989]                 # a lantern
ALT2 = [21421, 25428, 25336, 25930, 24436, 23875, 22449, 21421]   # a boat
ALT3 = [32349, 33579, 34444, 30324, 32349]
