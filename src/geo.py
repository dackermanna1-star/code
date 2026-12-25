"""Map data: land masks, globe projection, rivers, terrain ridgelines."""
from world import *
import json, urllib.request
G = f"{ASSETS}/geo"

def _polys(fn, sel=None):
    out = []
    for f in json.load(open(f"{G}/{fn}"))["features"]:
        if sel and not sel(f["properties"]): continue
        g = f["geometry"]
        if not g: continue
        for p in ([g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]): out.append([np.array(r, float)[:, :2] for r in p])
    return out
def _raster(polys, w=2880):
    h = w // 2; im = np.zeros((h, w), np.uint8)
    for p in polys:
        for j, r in enumerate(p):
            q = np.stack([(r[:, 0] + 180) / 360 * w, (90 - r[:, 1]) / 180 * h], 1); cv2.fillPoly(im, [np.round(q * 16).astype(np.int32)], 255 if j == 0 else 0, shift=4)
    return im
def _masks():
    F = "10m_geography_regions_polys.json"
    ld = _raster(_polys("50m_land.json")); ice = _raster(_polys("50m_glaciated_areas.json")); ice[int(150 / 180 * 1440):] = 255
    des = _raster(_polys(F, lambda p: p.get("FEATURECLA") == "Desert")); mou = _raster(_polys(F, lambda p: p.get("FEATURECLA") == "Range/mtn"))
    return np.stack([ld, ice, des, mou])
M = cached("geomasks", _masks)
def look(m, lon, lat):
    h, w = m.shape; return m[np.clip(((90 - np.asarray(lat)) / 180 * h).astype(int), 0, h - 1), np.clip(((np.asarray(lon) + 180) / 360 * w).astype(int) % w, 0, w - 1)] > 127
def is_land(lon, lat): return look(M[0], lon, lat)

def _fib():
    n = 26000; i = np.arange(n) + .5; lat = np.degrees(np.arcsin(1 - 2 * i / n)); lon = (np.degrees(np.pi * (1 + 5 ** .5) * i) + 180) % 360 - 180
    k = is_land(lon, lat); return np.stack([lon[k], lat[k]])
FIB = cached("fibland", _fib)

def ortho(lon, lat, rot, tilt):
    lo = np.radians(np.asarray(lon) - rot); la = np.radians(lat); t = math.radians(tilt)
    x = np.cos(la) * np.sin(lo); y = np.cos(t) * np.sin(la) - np.sin(t) * np.cos(la) * np.cos(lo); z = np.sin(t) * np.sin(la) + np.cos(t) * np.cos(la) * np.cos(lo)
    return x, y, z

def globe_dots(c, cx, cy, R, rot, tilt, col, a, r, k=1):
    x, y, z = ortho(FIB[0], FIB[1], rot, tilt); px, py = cx + x * R, cy - y * R
    vis = (z > .02) & (px > -20) & (px < W + 20) & (py > -20) & (py < H + 20)
    for lo, hi, m in ((.02, .15, .25), (.15, .35, .5), (.35, .65, .78), (.65, 1.01, 1.0)):
        s = vis & (z >= lo) & (z < hi); dots(c, np.stack([px[s], py[s]], 1), r * (.6 + .4 * m), col, a * m)

_CO = None
def _coast():
    global _CO
    if _CO is None: _CO = [r[0] for r in _polys("50m_land.json") if len(r[0]) > 12]
    return _CO
def _gline(c, ls, cx, cy, R, rot, tilt, col, a, w):
    if a <= .003: return
    p = P(col, a, w); path = skia.Path()
    for l in ls:
        x, y, z = ortho(l[:, 0], l[:, 1], rot, tilt)
        if z.max() < .02: continue
        px, py = cx + x * R, cy - y * R
        if px.max() < -50 or px.min() > W + 50 or py.max() < -50 or py.min() > H + 50: continue
        pen = False
        for X, Y, Z in zip(px, py, z):
            if Z < .02: pen = False; continue
            (path.lineTo if pen else path.moveTo)(float(X), float(Y)); pen = True
    c.drawPath(path, p)
def globe_coast(c, *a): _gline(c, _coast(), *a)
_RV = {}
def rivers(names=None):
    k = tuple(names) if names else None
    if k not in _RV:
        out = []
        for f in json.load(open(f"{G}/50m_rivers_lake_centerlines.json"))["features"]:
            if names and f["properties"].get("name") not in names: continue
            g = f["geometry"]
            if g: out += [np.array(l, float)[:, :2] for l in ([g["coordinates"]] if g["type"] == "LineString" else g["coordinates"])]
        _RV[k] = out
    return _RV[k]
def globe_rivers(c, cx, cy, R, rot, tilt, col, a, w):
    _gline(c, rivers(), cx, cy, R, rot, tilt, col, a * .35, w * .6); _gline(c, rivers(("Donau", "Danube", "Dunav", "Duna")), cx, cy, R, rot, tilt, col, a, w * 1.4)

# --------------------------------------------------- flat world map (Natural Earth-like projection)
_A = (0.8707, -0.131979, 0.013791 * -1, 0.003971, -0.001529); _B = (1.007226, 0.015085, -0.044475, 0.028874, -0.005916)
def flat(lon, lat):
    p = np.radians(lat); l = np.radians(lon); p2 = p * p; p4 = p2 * p2
    x = l * (.8707 - .131979 * p2 + p4 * (-.013791 + p4 * (.003971 * p2 - .001529 * p4))); y = p * (1.007226 + p2 * (.015085 + p4 * (-.044475 + .028874 * p2 - .005916 * p4)))
    return W / 2 + x * 330 + 0 * y, 560 - y * 330
def _flatdots():
    out = []
    for yy in np.arange(-82, 84, 1.55):
        n = int(232 * (.8707 - .131979 * math.radians(yy) ** 2) / .8707); lo = np.linspace(-180, 180, n, endpoint=False) + (.8 if int(yy / 1.55) % 2 else 0)
        out.append(np.stack([lo, np.full(n, yy)]))
    d = np.concatenate(out, 1); k = is_land(d[0], d[1]) & (d[1] > -60); d = d[:, k]
    cls = np.zeros(d.shape[1]); cls[look(M[3], *d)] = 3; cls[look(M[2], *d)] = 2; cls[look(M[1], *d) | (d[1] > 76)] = 1
    return np.concatenate([d, cls[None]])
FD = cached("flatdots", _flatdots)
def map_dots(c, col, tint, dim=0.0, a=1.0, r=3.0):
    x, y = flat(FD[0], FD[1]); pts = np.stack([x, y], 1)
    for k, nm in ((0, None), (1, "ice"), (2, "desert"), (3, "mountain")):
        s = FD[2] == k
        cc, q = tint.get(nm, (col, 0)) if nm else (col, 0)
        dots(c, pts[s], r, mix(col, cc, q), a * lerp(lerp(.42, .85 if nm else .30, q), .24 if nm else .17, dim))

# where people were, roughly: (lon, lat, spread, weight)
_POP = [(45, 31.6, 2.2, 13), (31, 28, 1.8, 11), (31.3, 30.8, .9, 6), (72, 29, 4, 14), (113, 34.5, 4.5, 18), (117, 30.5, 4, 10), (105, 30, 4, 4), (36, 34, 2.5, 7), (30, 39, 4.5, 7), (52, 32, 5, 5),
        (23, 40, 3, 5), (20, 46, 4.5, 8), (10, 48, 5, 7), (2, 46, 4.5, 5), (-3, 52, 2.6, 4), (-5, 40, 3.5, 4), (13, 42, 2.6, 4), (33, 49, 6, 4), (78, 18, 6, 6), (100, 16, 6, 4), (8, 11, 9, 5), (35, 8, 7, 4), (-99, 19, 4, 3), (-77, -10, 4, 5), (-68, -15, 5, 2), (145, -6, 3, 2), (140, 36, 3, 3), (135, -26, 12, 1), (-88, 36, 9, 2), (25, -20, 10, 1.4), (12, 58, 3, 2)]
def _people():
    r = np.random.default_rng(3); w = np.array([p[3] for p in _POP]); w = w / w.sum(); out = []
    while len(out) < 140:
        p = _POP[r.choice(len(_POP), p=w)]; lo, la = p[0] + r.normal(0, p[2]), p[1] + r.normal(0, p[2] * .7)
        if is_land([lo], [la])[0]: out.append((lo, la))
    return np.array(out)
PPL = cached("people", _people)
def people_dots(c, k, t, a=1.0):
    if k <= 0: return
    x, y = flat(PPL[:, 0], PPL[:, 1]); n = len(x)
    for i in range(int(n * k)):
        b = outc(seg(k * n - i, 0, 14)); glow(c, float(x[i]), float(y[i]), 26, EMBER, .30 * b * a); circle(c, float(x[i]), float(y[i]), 3.6 + 5 * (1 - b), EMBER, b * a)

# ------------------------------------------------------------- terrain (AWS open terrain tiles)
def _dem():
    """South Germany to the main Alpine crest, sampled to a regular grid."""
    z = 8; lon0, lon1, lat0, lat1 = 7.6, 12.4, 46.3, 48.75; n = 2 ** z
    fx = lambda lo: (lo + 180) / 360 * n; fy = lambda la: (1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * n
    x0, x1, y0, y1 = int(fx(lon0)), int(fx(lon1)), int(fy(lat1)), int(fy(lat0)); rows = []
    for y in range(y0, y1 + 1):
        r = []
        for x in range(x0, x1 + 1):
            d = urllib.request.urlopen(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png", timeout=40).read()
            im = cv2.imdecode(np.frombuffer(d, np.uint8), 1).astype(np.float32); r.append(im[..., 2] * 256 + im[..., 1] + im[..., 0] / 256 - 32768)
        rows.append(np.hstack(r))
    big = np.vstack(rows); la = np.linspace(lat1, lat0, 170); lo = np.linspace(lon0, lon1, 520)
    mx = np.array([(fx(l) - x0) * 256 for l in lo], np.float32); my = np.array([(fy(l) - y0) * 256 for l in la], np.float32)
    g = cv2.GaussianBlur(big, (0, 0), 1.1); return cv2.remap(g, *[q.astype(np.float32) for q in np.meshgrid(mx, my)], cv2.INTER_LINEAR)
_D = None
def ridgelines(c, k, t):
    """Looking south across the Danube to the Alps (so east is on the left)."""
    global _D
    if _D is None:
        _D = cached("dem", _dem); lo_ = np.linspace(0, 1, _D.shape[1]); edge = np.clip(np.minimum(lo_, 1 - lo_) / .12, 0, 1)
        _D = cv2.GaussianBlur(_D, (0, 0), 1.5) * (.35 + .65 * edge)[None] 
    ny, nx = _D.shape; cam = outc(k); rise = outq(seg(k, 0, .45)); la = np.linspace(48.75, 46.3, ny); xs = -(np.linspace(7.6, 12.4, nx) - 10) * .67
    dan = np.concatenate([r for r in rivers(("Donau", "Danube"))]); dan = dan[(dan[:, 0] > 7.6) & (dan[:, 0] < 12.4) & (dan[:, 1] > 47)]
    yaw = math.radians(lerp(8, -6, cam))
    def proj(X, Yn, h):
        Z = Yn + lerp(1.05, .72, cam); X2 = X * math.cos(yaw) + (Yn - 1.2) * math.sin(yaw); f = 1500
        return W / 2 + X2 / Z * f, lerp(330, 250, cam) + (.50 - h * .000135 * rise) / Z * f
    j = ny - 1
    while j >= 0:                                         # far (south) to near
        d = 48.75 - la[j]; px, py = proj(xs, d, _D[j]); near = 1 - j / ny
        if py.min() < H + 40:
            v = (px > -80) & (px < W + 80); X, Y = px[v], py[v]
            if len(X) > 2:
                c.drawPath(poly([(X[0], H + 60)] + list(zip(X, Y)) + [(X[-1], H + 60)], True), P(BG))
                hh = _D[j].max(); al = lerp(.20, .82, seg(hh, 500, 3000)) * S(k * 1.3, (1 - near) * .40, (1 - near) * .40 + .18)
                c.drawPath(poly(zip(X, Y)), P(mix((.50, .60, .64), INK, seg(hh, 700, 2600)), al, 1.3))
        j -= 2 if near < .5 else 1
    pts = []
    for l, b in dan[np.argsort(dan[:, 0])]:
        i = int((l - 7.6) / 4.8 * (nx - 1)); j = int((48.75 - b) / 2.45 * (ny - 1))
        if 0 <= j < ny: pts.append(proj(-(l - 10) * .67, 48.75 - b, _D[j, i] + 40))
    if len(pts) > 3:
        kk = S(k, .12, .5); p = smooth_path([tuple(map(float, q)) for q in pts]); draw_on(c, p, kk, COLD, .25, 10); draw_on(c, p, kk, mix(COLD, (1, 1, 1), .3), 1, 3)
    x, y = proj(-(9.7 - 10) * .67, 48.75 - 48.25, 560); q = S(k, .4, .6); u = (t * .8) % 1
    glow(c, x, y, 80, EMBER, .55 * q); circle(c, x, y, 5.5, GOLD, q); circle(c, x, y, 6 + 40 * u, EMBER, (1 - u) * .7 * q, 1.6)
    return x, y
