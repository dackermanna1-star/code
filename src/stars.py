"""The real sky. HYG catalogue + NASA Milky Way map, carried back to 3000 BC (precession and proper motion)."""
from world import *
SKY = f"{ASSETS}/sky"; LATO = 48.2; EPOCH = -3000

def _R(ax, deg):
    a = math.radians(deg); c, s = math.cos(a), math.sin(a)
    return np.array({"x": [[1, 0, 0], [0, c, -s], [0, s, c]], "z": [[c, -s, 0], [s, c, 0], [0, 0, 1]], "y": [[c, 0, s], [0, 1, 0], [-s, 0, c]]}[ax])
def precess(year):
    """J2000 equatorial -> equatorial of date (constant-rate general precession; good to a fraction of a degree)."""
    n = year - 2000; eps0 = 23.4393; eps = 23.4393 - .013 * n / 100; dl = 50.29 * n / 3600 + 1.11e-4 * (n / 100) ** 2 * 1.0 * (1 if n > 0 else 1) / 3600 * 100
    return _R("x", eps) @ _R("z", dl) @ _R("x", -eps0)
ST = np.load(f"{SKY}/stars.npz")["stars"].astype(np.float64); HIP = {int(h): i for i, h in enumerate(ST[:, 8]) if h}
def vecs(year):
    v = ST[:, :3] + ST[:, 3:6] * (year - 2000); v = v / np.linalg.norm(v, axis=1, keepdims=True); return v @ precess(year).T
V = vecs(EPOCH); MAG = ST[:, 6]
def _bv(ci):
    ci = np.clip(ci, -.3, 1.8); pts = [(-.3, (.70, .80, 1)), (.0, (.86, .91, 1)), (.5, (1, .97, .92)), (1.0, (1, .86, .68)), (1.8, (1, .70, .46))]
    return np.stack([np.interp(ci, [p[0] for p in pts], [p[1][k] for p in pts]) for k in range(3)], 1)
COL = _bv(ST[:, 7]); ORD = np.argsort(MAG)
DIPPER = [54061, 53910, 58001, 59774, 62956, 65378, 67301]            # Dubhe Merak Phecda Megrez Alioth Mizar Alkaid
POLARIS, THUBAN = 11767, 68756
DRACO = [56211, 61281, 68756, 75458, 78527, 80331, 83895, 89937, 94376, 87585, 87833, 85670, 85829, 87585]

class View:
    """Stereographic camera facing north. lst in degrees; alt0 is the altitude at screen centre."""
    def __init__(s, lst, alt0=48.0, f=560, cx=W / 2, cy=H / 2, az=0.0):
        # of-date equatorial -> local (east, north, up)
        h = _R("z", -lst); la = math.radians(LATO); sl, cl = math.sin(la), math.cos(la)
        s.M = np.array([[0, 1, 0], [-sl, 0, cl], [cl, 0, sl]]) @ h; a, z = math.radians(alt0), math.radians(az)
        F = np.array([math.sin(z) * math.cos(a), math.cos(z) * math.cos(a), math.sin(a)]); R = np.array([math.cos(z), -math.sin(z), 0]); s.B = np.stack([R, np.cross(R, F), F]); s.f, s.cx, s.cy = f, cx, cy
    def __call__(s, v):
        l = v @ s.M.T; q = l @ s.B.T; k = 2 / (1 + np.maximum(q[..., 2], -.9)); return s.cx + s.f * q[..., 0] * k, s.cy - s.f * q[..., 1] * k, l[..., 2], q[..., 2]
    def rays(s, w, h):
        """Unit vectors (of-date equatorial) for a w x h grid covering the screen."""
        X, Y = np.meshgrid((np.linspace(0, W, w) - s.cx) / s.f, -(np.linspace(0, H, h) - s.cy) / s.f); r2 = X * X + Y * Y; z = (4 - r2) / (4 + r2); q = np.stack([X * (1 + z) / 2, Y * (1 + z) / 2, z], -1)
        return q @ s.B @ s.M
_MW = None
def milky(c, view, a=1.0, gain=1.0):
    global _MW
    if a <= .003: return
    if _MW is None:
        m = (cv2.imread(f"{SKY}/milky.png", cv2.IMREAD_UNCHANGED)[..., ::-1].astype(np.float32) / 65535) ** 2 * 3; g = m.mean(2, keepdims=True)
        _MW = (np.clip(g, 0, None) ** .80 * (.45 * m / (g + 1e-4) + .55 * np.array([.92, .96, 1.08], np.float32))).astype(np.float32)
    w, h = 640, 360; r = view.rays(w, h) @ precess(EPOCH); ra = np.arctan2(r[..., 1], r[..., 0]); dec = np.arcsin(np.clip(r[..., 2], -1, 1))
    mx = ((.5 - ra / (2 * np.pi)) % 1 * 2048).astype(np.float32); my = ((.5 - dec / np.pi) * 1024).astype(np.float32); im = cv2.remap(_MW, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP) * gain
    im = np.concatenate([im * np.array([.62, .68, .80], np.float32), np.ones((h, w, 1), np.float32)], -1); p = skia.Paint(); p.setBlendMode(ADD); p.setAlphaf(a)
    c.drawImageRect(np_image(im), skia.Rect.MakeWH(W, H), skia.SamplingOptions(skia.CubicResampler.CatmullRom()), p)

def field(c, view, a=1.0, t=0.0, lim=6.4, emerge=1.0, boost=1.0):
    """Stars as points; emerge 0..1 lets the bright ones come out first."""
    if a <= .003: return
    x, y, alt, z = view(V); cut = lerp(-1.5, lim, emerge); vis = (MAG < cut) & (alt > -.02) & (x > -20) & (x < W + 20) & (y > -20) & (y < H + 20) & (z > -.5)
    for lo, hi, r, al in ((4.8, 9, .62, .42), (3.9, 4.8, .85, .60), (3.0, 3.9, 1.15, .80), (2.2, 3.0, 1.55, .95)):
        s = vis & (MAG >= lo) & (MAG < hi)
        if s.any(): 
            for q in range(2): ss = s & ((ST[:, 7] > .7) == bool(q)); dots(c, np.stack([x[ss], y[ss]], 1), r * boost, (.86, .91, 1) if not q else (1, .88, .72), al * a * min(1, (cut - lo) * 1.2))
    for i in np.nonzero(vis & (MAG < 2.2))[0]:
        k = clamp(cut - MAG[i]) * a * (.86 + .14 * math.sin(t * 3 + i)); r = 2.0 + .62 * max(0, 2.2 - MAG[i]); circle(c, x[i], y[i], r * boost, tuple(COL[i]), k); glow(c, float(x[i]), float(y[i]), r * 9, tuple(COL[i]), .32 * k)

def trails(c, view_at, lst0, lst1, a=1.0, lim=4.6, hot=None):
    """Arcs swept by the stars between two sidereal angles."""
    if a <= .003 or abs(lst1 - lst0) < .05: return
    s = np.nonzero(MAG < lim)[0]; n = max(4, int(abs(lst1 - lst0) / 2.2) + 2); X, Y, A = [], [], []
    for l in np.linspace(lst0, lst1, n): x, y, alt, z = view_at(l)(V[s]); X.append(x); Y.append(y); A.append(np.where(z > -.45, alt, -1))
    X, Y, A = np.array(X), np.array(Y), np.array(A); on = (A > -.03) & (X > -300) & (X < W + 300) & (Y > -300) & (Y < H + 300)
    for lo, hi, w, al in ((-2, 1.6, 2.3, .85), (1.6, 2.8, 1.7, .62), (2.8, 3.8, 1.25, .42), (3.8, 9, 1.0, .26)):
        for warm in (0, 1):
            path = skia.Path(); m = (MAG[s] >= lo) & (MAG[s] < hi) & ((ST[s, 7] > .7) == bool(warm))
            for j in np.nonzero(m)[0]:
                pen = False
                for i in range(n):
                    if not on[i, j]: pen = False; continue
                    (path.lineTo if pen else path.moveTo)(float(X[i, j]), float(Y[i, j])); pen = True
            c.drawPath(path, P((.80, .87, 1) if not warm else (1, .84, .66), al * a, w))
def at(view, hip):
    x, y, alt, z = view(V[HIP[hip]][None]); return float(x[0]), float(y[0]), float(alt[0])
def chain(c, view, hips, k, col=INK, a=1.0, w=1.6, gap=9):
    pts = [at(view, h)[:2] for h in hips]; n = len(pts) - 1
    for i, (x, y) in enumerate(pts): circle(c, x, y, 2.6, INK, a * S(k * n, i - .3, i + .2))
    for i in range(n):
        q = seg(k * n, i, i + 1)
        if q <= 0: break
        (x0, y0), (x1, y1) = pts[i], pts[i + 1]; d = math.hypot(x1 - x0, y1 - y0); g = min(gap / max(d, 1), .4); line(c, x0 + (x1 - x0) * g, y0 + (y1 - y0) * g, x0 + (x1 - x0) * (1 - g), y0 + (y1 - y0) * (1 - g), col, a, w, q)
CL = np.load(f"{SKY}/lines.npz")["seg"].astype(np.float64) @ precess(EPOCH).T
def figures(c, view, k=1.0, col=INK, a=.3, w=1.2):
    """All constellation lines, drawn on together."""
    if a <= .003 or k <= 0: return
    x, y, alt, z = view(CL); ok = (alt.min(1) > -.05) & (z.min(1) > -.3); path = skia.Path()
    for (x0, x1), (y0, y1) in zip(x[ok], y[ok]):
        if max(x0, x1) < -50 or min(x0, x1) > W + 50 or max(y0, y1) < -50 or min(y0, y1) > H + 50: continue
        g = .06; path.moveTo(float(lerp(x0, x1, g)), float(lerp(y0, y1, g))); path.lineTo(float(lerp(x0, x1, g + (1 - 2 * g) * k)), float(lerp(y0, y1, g + (1 - 2 * g) * k)))
    c.drawPath(path, P(col, a, w))
if __name__ == "__main__":
    for n, h in (("Thuban", THUBAN), ("Polaris", POLARIS)): print(n, "distance from pole in 3000 BC:", round(90 - math.degrees(math.asin(V[HIP[h]][2])), 2), "deg;  in 2000:", round(90 - math.degrees(math.asin(vecs(2000)[HIP[h]][2])), 2))
    print("missing", [h for h in DIPPER + DRACO if h not in HIP])
