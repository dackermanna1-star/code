"""Finishes the 3D shots: fog, stars and northern lights, colour, bloom, grain, then the lettering. usage: post.py FRAME OUT.png   (BAYDATA: folder with renders and archive photographs)"""
import sys, os, math, numpy as np, cv2, skia; D = os.environ['BAYDATA']; F, OUT = sys.argv[1:3]; W, H = 1080, 1920; FONTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/fonts/')
clamp = lambda x, a=0., b=1.: np.clip(x, a, b); st = lambda x, a, b: (lambda q: q * q * (3 - 2 * q))(clamp((x - a) / (b - a)))
def load(n):
    z = np.load(f'{D}/out/{n}.npz'); a = z['rgba']; d = z['z']
    if a.shape[1] != W: s = W / a.shape[1]; a = cv2.resize(a, (W, round(a.shape[0] * s)), interpolation=cv2.INTER_CUBIC if s > 1 else cv2.INTER_AREA); d = cv2.resize(d, (a.shape[1], a.shape[0]), interpolation=cv2.INTER_NEAREST)
    return np.maximum(a, 0), d, z
def world(d, z):
    h, w = d.shape; P = z['proj']; x, y = np.meshgrid((np.arange(w) + .5) / w * 2 - 1, 1 - (np.arange(h) + .5) / h * 2); q = np.minimum(d, 4e4); v = np.stack([(x + P[0, 2]) / P[0, 0] * q, (y + P[1, 2]) / P[1, 1] * q, -q], -1); return v @ z['cam'][:3, :3].T + z['cam'][:3, 3], np.linalg.norm(v, axis=-1)
def project(p, z): q = z['view'] @ np.array([*p, 1.]); c = z['proj'] @ q; return (c[0] / c[3] * .5 + .5) * W, (.5 - c[1] / c[3] * .5) * H
def noise(w, h, cx, cy, seed, oct_=5):
    r = np.random.default_rng(seed); o = np.zeros((h, w), np.float32); a = 1
    for i in range(oct_): g = r.normal(size=(int(cy * 2 ** i) + 3, int(cx * 2 ** i) + 3)).astype(np.float32); o += a * cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC); a *= .5
    return o
def fog(a, d, z, col, dist, base=0., fall=14., wisps=.5, start=0., sky=1.0, seed=3):
    """Mist that thickens with distance and hugs the ice"""
    p, r = world(d, z); hgt = np.maximum(p[..., 2] - base, 0); n = noise(W, a.shape[0], 3, 9, seed); n2 = noise(W, a.shape[0], 5, 16, seed + 1); far = d > 3e4; r = np.where(far, 900, r); low = np.where(far, np.exp(-np.maximum(p[..., 2], 0) / np.maximum(p[..., 2].max(), 1) * 5.5) * sky, np.exp(-hgt / fall) + .10)
    k = 1 - np.exp(-np.maximum(r - start, 0) / dist * low * (1 + wisps * np.where(r > 45, n, n2) * .6)); return a[..., :3] * (1 - k[..., None]) + np.array(col) * k[..., None]
def tone(x, ex=1.0): x = x * ex; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14)) ** (1 / 2.2)
def finish(c, bloom=.18, thr=.72, vig=.42, grain=.020, shadows=(.0, .012, .022), highs=(.012, .004, -.012), sat=1.0, contrast=1.06, seed=1):
    b = cv2.GaussianBlur(np.maximum(c - thr, 0) * 2.2, (0, 0), 16) + cv2.GaussianBlur(np.maximum(c - thr, 0) * 1.6, (0, 0), 60); c = 1 - (1 - clamp(c)) * (1 - clamp(b * bloom * 2)); l = c.mean(-1, keepdims=True); c = l + (c - l) * sat; c = (c - .42) * contrast + .42 - .01; c = c + np.array(shadows) * (1 - l) ** 3 + np.array(highs) * l ** 2
    h, w = c.shape[:2]; x, y = np.meshgrid(np.linspace(-1, 1, w), np.linspace(-1, 1, h)); c = c * (1 - vig * st(np.hypot(x * .82, y * .92), .45, 1.45))[..., None]; r = np.random.default_rng(seed); g = cv2.GaussianBlur(r.normal(size=(h, w)).astype(np.float32), (0, 0), .7); return clamp(c + (g * grain * (1.25 - clamp(l[..., 0])))[..., None])
def resharp(c, k=.35): return clamp(c + (c - cv2.GaussianBlur(c.astype(np.float32), (0, 0), 1.1)) * k)
# ------------------------------------------------------------------ lettering
_T = {i: skia.Typeface.MakeFromFile(FONTS + f'jost{i}.ttf') for i in range(1, 6)}
def width(s, size, i, tr): f = skia.Font(_T[i], size); return sum(f.measureText(ch) + tr * size for ch in s) - tr * size
def text(c, s, x, y, size, i=3, col=(1, 1, 1), a=1., tr=.0, al='c', sh=.55, kern=True):
    f = skia.Font(_T[i], size); f.setSubpixel(True); f.setEdging(skia.Font.Edging.kAntiAlias); w = width(s, size, i, tr); x0 = x - w / 2 if al == 'c' else x - w if al == 'r' else x
    for m in ((1, 0) if sh else (0,)):
        px = x0
        for ch in s:
            p = skia.Paint(AntiAlias=True, Color4f=skia.Color4f(0, 0, 0, sh * a) if m else skia.Color4f(*col, a))
            if m: p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, max(4, size * .16)))
            c.drawString(ch, px, y + (2 if m else 0), f, p); px += f.measureText(ch) + tr * size
    return w
def ln(c, x0, y0, x1, y1, a=.8, wd=2, col=(1, 1, 1), dash=None): p = skia.Paint(AntiAlias=True, Color4f=skia.Color4f(*col, a), Style=skia.Paint.kStroke_Style, StrokeWidth=wd, StrokeCap=skia.Paint.kRound_Cap); (p.setPathEffect(skia.DashPathEffect.Make(list(dash), 0)) if dash else None); c.drawLine(x0, y0, x1, y1, p)
def dot(c, x, y, r, col=(1, 1, 1), a=1., stroke=0, blur=0): p = skia.Paint(AntiAlias=True, Color4f=skia.Color4f(*col, a)); (p.setStyle(skia.Paint.kStroke_Style), p.setStrokeWidth(stroke)) if stroke else None; p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur)) if blur else None; c.drawCircle(x, y, r, p)
def caption(c, s, hot=None, y=1500, size=66):
    """One calm line; the word being spoken is warm"""
    ws = s.split(); sp = size * .27; L = [width(w, size, 4, 0) for w in ws]; x = W / 2 - (sum(L) + sp * (len(ws) - 1)) / 2
    for w, l in zip(ws, L): text(c, w, x, y, size, 4, GOLD if w.strip('.,') == hot else (1, 1, 1), 1, 0, 'l', .85); x += l + sp
GOLD = (.98, .78, .42); PALE = (.80, .86, .92)
def shade(c, y, half_, k=.45):
    """A soft band of darkness so white words stay readable over snow"""
    return c * (1 - k * np.exp(-((np.arange(H)[:, None] - y) / half_) ** 2 * 1.2))[..., None]
def canvas(c): im = np.dstack([(clamp(c) * 255).astype(np.uint8), np.full(c.shape[:2], 255, np.uint8)]); s = skia.Surface(W, H); k = s.getCanvas(); k.drawImage(skia.Image.fromarray(np.ascontiguousarray(im), colorType=skia.kRGBA_8888_ColorType), 0, 0); return s, k
def photo(p): return cv2.cvtColor(cv2.imread(p), cv2.COLOR_BGR2RGB).astype(np.float32) / 255
def skim(a): a = np.dstack([(clamp(a) * 255).astype(np.uint8), np.full(a.shape[:2], 255, np.uint8)]); return skia.Image.fromarray(np.ascontiguousarray(a), colorType=skia.kRGBA_8888_ColorType)
def print_(c, a, cx, cy, w, rot=0, border=16):
    """An archive print lying on the page: paper border, soft shadow; the photograph itself is untouched"""
    h = w * a.shape[0] / a.shape[1]; c.save(); c.translate(cx, cy); c.rotate(rot); R = skia.Rect.MakeLTRB(-w / 2 - border, -h / 2 - border, w / 2 + border, h / 2 + border); p = skia.Paint(AntiAlias=True, Color4f=skia.Color4f(0, 0, 0, .75), MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 26)); c.drawRect(R.makeOffset(8, 18), p); c.drawRect(R, skia.Paint(AntiAlias=True, Color4f=skia.Color4f(.90, .885, .85, 1))); c.drawImageRect(skim(a), skia.Rect.MakeLTRB(-w / 2, -h / 2, w / 2, h / 2), skia.SamplingOptions(skia.CubicResampler.Mitchell())); c.restore(); return h
def slate(seed=5):
    """A dark, quiet background with a pool of light"""
    x, y = np.meshgrid(np.linspace(-1, 1, W), np.linspace(-1, 1, H)); g = np.exp(-((x * .9) ** 2 + (y * .75 + .12) ** 2) * 1.6)[..., None]; b = np.array((.075, .095, .115)) + g * np.array((.085, .105, .125)); return b + noise(W, H, 4, 7, seed)[..., None] * .0035
def stars(sky, seed=7, n=2600):
    r = np.random.default_rng(seed); o = np.zeros((H, W, 3), np.float32); m = r.pareto(1.9, n) * .10 + .05
    for x, y, a, t in zip(r.uniform(0, W, n), r.uniform(0, H, n), np.minimum(m, 1.4), r.uniform(0, 1, n)): col = np.array((.80, .90, 1.0)) * (1 - t) + np.array((1.0, .92, .80)) * t; xi, yi = int(x), int(y); o[max(0, yi):yi + 1, max(0, xi):xi + 1] += a * col * 2.2
    return (cv2.GaussianBlur(o, (0, 0), .8) * 2.2 + cv2.GaussianBlur(np.maximum(o - .9, 0), (0, 0), 3.2) * 5) * sky[..., None]
def aurora(z, seed=4, k=1.0):
    """Ribbons of light standing 100 to 300 km above the ground, seen in true perspective from where the camera is"""
    o = np.zeros((H * W, 3), np.float32); az = math.atan2(-z['cam'][1, 2], -z['cam'][0, 2]); f = np.array((math.cos(az), math.sin(az))); g = np.array((f[1], -f[0])); r = np.random.default_rng(seed); n = 30000; t = np.linspace(0, 1, n); sm = lambda m, s: cv2.GaussianBlur(np.interp(t, np.linspace(0, 1, m), r.normal(size=m)).astype(np.float32)[None], (0, 0), s)[0]
    for st_, (d0, d1), (o0, o1), wob, tops in ((1.0, (900, 120), (-420, 210), 62, 42), (.40, (1100, 420), (330, -330), 50, 34)):
        ds = d0 + (d1 - d0) * t; of = o0 + (o1 - o0) * t + wob * np.sin(t * 9 + seed) * (.4 + .6 * t) + 16 * np.sin(t * 27); xy = (f[None] * ds[:, None] + g[None] * of[:, None]) * 1000; ray = clamp(.55 + .30 * sm(90, 60) + .30 * sm(700, 9) + .18 * sm(2600, 2.5), .05, 2) * (.55 + .45 * clamp(1 + .8 * sm(14, 700), .1, 2)); tl = tops * clamp(1 + .35 * sm(120, 60), .45, 1.8); step = np.hypot(*np.gradient(xy, axis=0).T) / 1000
        for h in np.linspace(97, 300, 420):
            p = np.c_[xy, np.full(n, h * 1000), np.ones(n)]; q = p @ z['view'].T; c = q @ z['proj'].T; X = ((c[:, 0] / c[:, 3] * .5 + .5) * W).astype(int); Y = ((.5 - c[:, 1] / c[:, 3] * .5) * H).astype(int); m = (q[:, 2] < 0) & (X >= 0) & (X < W) & (Y >= 0) & (Y < H); D2 = (q[:, :3] ** 2).sum(1) / 1e10
            u = h - 100; e = ray * step * st_ / D2 * (np.exp(-np.maximum(u, 0) / tl) * st(np.array(u), -3, 4.)); v = st(np.array(u), 35., 110.); col = np.array((.20, 1.0, .58)) * (1 - v) + np.array((.62, .34, .95)) * v * 1.4; ix = Y[m] * W + X[m]; w = np.bincount(ix, e[m], H * W).astype(np.float32); o += w[:, None] * col
    o = o.reshape(H, W, 3); o = cv2.GaussianBlur(o, (0, 0), 2.2); o = o * .8 + cv2.GaussianBlur(o, (0, 0), 34) * .55; o /= np.percentile(o[..., 1], 99.3); return (o / (1 + .35 * o)).astype(np.float32) * k
# -------------------------------------------------------------------- frames
if F == 'hook':
    a, d, z = load('hook'); c = fog(a, d, z, (.100, .150, .182), 72, 0, 20, .50, 18, 1.0); c = tone(c, 3.0); c = resharp(finish(c, .22, .62, .55, .020)); s, k = canvas(c)
    text(k, 'THIS SHIP SAILED FOR', W / 2, 300, 44, 3, PALE, 1, .22); text(k, '38 YEARS', W / 2, 478, 196, 4, (1, 1, 1), 1, .01, sh=.45); text(k, 'WITH NOBODY ON IT', W / 2, 566, 44, 3, GOLD, 1, .28)
elif F == 'model':
    c = slate(); a, d, z = load('model'); al = clamp(a[..., 3:4]); m = tone(a[..., :3] / np.maximum(al, 1e-3), 3.4); y0 = 700; mh = m.shape[0]; hull = c.copy(); wl = 7.6; hull[y0:y0 + mh] = hull[y0:y0 + mh] * (1 - al) + resharp(m, .3) * al; c = finish(hull, .10, .8, .35, .016); s, k = canvas(c); g = photo(D + '/ref/p1.jpg'); g = g[70:800, 8:1252]; h = print_(k, g, W / 2, 500, 900, -1.2, 16)
    text(k, 'THE REAL SHIP, 1931', 92, 196, 30, 3, PALE, .95, .16, 'l'); pp = lambda x, zz: project2((35 - x, 0, zz), z, y0, mh)
    def project2(p, z, y0, mh): q = z['view'] @ np.array([*p, 1.]); v = z['proj'] @ q; return (v[0] / v[3] * .5 + .5) * W, y0 + (.5 - v[1] / v[3] * .5) * mh
    xa, yb = pp(0, -4.4); xb, _ = pp(70, -4.4); yb += 46; ln(k, xa, yb, xb, yb, .85, 2); [ln(k, x, yb - 13, x, yb + 13, .85, 2) for x in (xa, xb)]; text(k, '230 FEET', W / 2, yb + 50, 36, 4, (1, 1, 1), 1, .14)
    for lab, x, zz, dx, dy, al_ in (("CROW'S NEST", 18.6, 16.7, -40, -92, 'r'), ('WHEELHOUSE', 32.2, 9.0, -14, -160, 'c'), ('FUNNEL', 53.6, 14.6, 74, -96, 'l')): px, py = pp(x, zz); ln(k, px, py, px + dx, py + dy, .75, 2); dot(k, px, py, 5, GOLD); text(k, lab, px + dx + (0 if al_ == 'c' else 12 if al_ == 'l' else -12), py + dy + (-14 if al_ == 'c' else 9), 25, 3, PALE, 1, .14, al_)
    caption(k, 'This is the Baychimo.', 'Baychimo', 1540)
elif F == 'aerial':
    a, d, z = load('aerial'); c = tone(a[..., :3], 1.45); sh = noise(W, H, 1.6, 2.6, 21, 3); c = c * (1 - .12 * st(sh, .1, 1.3))[..., None]; c = resharp(finish(c, .10, .92, .42, .014, (.0, .014, .030), (.022, .006, -.022), 1.08, 1.10)); c = shade(shade(c, 500, 210, .42), 1480, 180, .45); s, k = canvas(c); x, y = project((8.2, 1.5, 9), z); ln(k, x, y, x, 560, .95, 2.5); dot(k, x, y, 7, GOLD); x = W / 2; text(k, 'OCTOBER 1931', x, 526, 60, 4, (1, 1, 1), 1, .10, sh=.9); text(k, 'NORTH COAST OF ALASKA', x, 462, 30, 4, (1, 1, 1), 1, .20, sh=.9); caption(k, 'Then the ice closed in.', 'ice')
elif F == 'map':
    a, d, z = load('map'); c = tone(a[..., :3], 2.1); p, _ = world(d, z); c = c * (.55 + .45 * st(-np.hypot(p[..., 0] + 40, (p[..., 1] - 90) * .8), -520, -120))[..., None]; c = resharp(finish(c, .10, .85, .55, .016, (.0, .012, .026), (.02, .004, -.02), .95, 1.12)); s, k = canvas(c)
    def ll(lo, la): la0, lo0 = math.radians(70.6), math.radians(-157.5); la, lo = math.radians(la), math.radians(lo); q = math.sin(la0) * math.sin(la) + math.cos(la0) * math.cos(la) * math.cos(lo - lo0); r = math.acos(q); n = 6371 * (r / math.sin(r) if r else 1); return project((n * math.cos(la) * math.sin(lo - lo0), n * (math.cos(la0) * math.sin(la) - math.sin(la0) * math.cos(la) * math.cos(lo - lo0)), 1.5), z)
    pts = [('1931', 'abandoned', -157.9, 71.25, 46, -170, 'c'), ('1933', 'boarded', -160.9, 70.80, -46, -100, 'c'), ('1962', 'seen drifting', -150.5, 71.35, 0, -110, 'c'), ('1969', 'last sighting', -159.6, 71.75, -30, -175, 'c')]
    P = [ll(q[2], q[3]) for q in pts]
    for (yr, wh, _, _, dx, dy, al_), (x, y) in zip(pts, P): last = yr == '1969'; dot(k, x, y, 26, GOLD, .35, blur=12); dot(k, x, y, 9, GOLD if last else (1, 1, 1)); dot(k, x, y, 18, GOLD if last else (1, 1, 1), .8, 2); ln(k, x + dx * .16, y + dy * .16, x + dx, y + dy, .8, 2); text(k, yr, x + dx, y + dy - 46, 58, 4, GOLD if last else (1, 1, 1), 1, .04, al_, .9); text(k, wh, x + dx, y + dy - 12, 29, 4, (1, 1, 1), .95, .03, al_, .9)
    for nm, lo, la, sz, tr in (('ALASKA', -154.6, 69.55, 58, .42), ('BEAUFORT SEA', -150.2, 73.6, 26, .28), ('CHUKCHI SEA', -163.6, 73.6, 26, .28)): text(k, nm, *ll(lo, la), sz, 3, PALE, .9, tr, sh=.8)
    for nm, lo, la, dx, dy in (('Point Barrow', -156.48, 71.38, 20, 44), ('Wainwright', -160.03, 70.64, 22, 30)): x, y = ll(lo, la); dot(k, x, y, 4.5, (1, 1, 1), .9); text(k, nm, x + dx, y + dy, 26, 4, (1, 1, 1), .95, .02, 'l', .9)
    text(k, 'positions approximate', W / 2, 1650, 27, 4, (1, 1, 1), .85, .04, sh=.9); caption(k, 'People kept spotting it.', 'spotting', 1585)
elif F == 'portrait':
    c = finish(slate(9), .1, .8, .4, .016); s, k = canvas(c); g = photo(D + '/ref/h1.jpg'); g = g[4:456, 3:336]; h = print_(k, g, W / 2 + 0, 690, 640, 1.1, 18); text(k, 'ISOBEL WYLIE HUTCHISON', W / 2, 1216, 38, 4, (1, 1, 1), 1, .16); text(k, 'Scottish botanist and explorer', W / 2, 1262, 31, 3, PALE, .95, .02); ln(k, W / 2 - 34, 1302, W / 2 + 34, 1302, .9, 3, GOLD); text(k, '\u201cRust-stained and battered', W / 2, 1366, 42, 2, (1, 1, 1), 1, .01); text(k, 'by the frozen seas.\u201d', W / 2, 1418, 42, 2, (1, 1, 1), 1, .01); caption(k, 'In 1933, she climbed aboard.', 'aboard', 1560)
elif F == 'last':
    a, d, z = load('last'); sk = cv2.GaussianBlur((d > 3e4).astype(np.float32), (0, 0), .7); au = aurora(z); c = a[..., :3] * 1.0; yy = np.arange(H)[:, None]; hz = float(np.argmax((d < 3e4).mean(1) > .6)); up = st(hz - yy, 0, 420); c = c + (au * .30 * (.25 + .75 * up)[..., None] + stars(np.ones((H, W)) * up) * .22) * sk[..., None]; refl = cv2.GaussianBlur(au, (0, 0), 90).mean(0)[None]; c = c * (1 + (1 - sk)[..., None] * np.array((-.02, .05, .02))); c = fog(np.dstack([c, a[..., 3]]), np.where(sk > .5, 5e4, d), z, (.018, .036, .046), 420, 0, 10, .5, 40, .35, 12); c = tone(c, 2.4); c = resharp(finish(c, .30, .55, .50, .022, (.0, .010, .022), (0, .01, 0), 1.02, 1.08)); s, k = canvas(c); text(k, 'LAST SEEN', W / 2, 300, 44, 3, PALE, 1, .30); text(k, '1969', W / 2, 470, 190, 4, (1, 1, 1), 1, .03, sh=.45); caption(k, 'Nobody knows where it is.', 'Nobody', 1620)
s.makeImageSnapshot().save(OUT, skia.kPNG)
