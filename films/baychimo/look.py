"""The look of the short: fog, stars and northern lights, colour, bloom, grain, lettering. BAYDATA: folder with the path-traced pictures and the archive photographs"""
import sys, os, math, functools, numpy as np, cv2, skia; D = os.environ['BAYDATA']; W, H = 1080, 1920; FONTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/fonts/')
clamp = lambda x, a=0., b=1.: np.clip(x, a, b); st = lambda x, a, b: (lambda q: q * q * (3 - 2 * q))(clamp((x - a) / (b - a)))
def world(d, z):
    h, w = d.shape; P = z['proj'].astype(np.float32); x, y = np.meshgrid((np.arange(w, dtype=np.float32) + .5) / w * 2 - 1, 1 - (np.arange(h, dtype=np.float32) + .5) / h * 2); q = np.minimum(d, 4e4); v = np.stack([(x + P[0, 2]) / P[0, 0] * q, (y + P[1, 2]) / P[1, 1] * q, -q], -1); return v @ z['cam'][:3, :3].T.astype(np.float32) + z['cam'][:3, 3].astype(np.float32), np.linalg.norm(v, axis=-1)
def project(p, z): q = z['view'] @ np.array([*p, 1.]); c = z['proj'] @ q; return (c[0] / c[3] * .5 + .5) * W, (.5 - c[1] / c[3] * .5) * H
def noise(w, h, cx, cy, seed, oct_=5):
    r = np.random.default_rng(seed); o = np.zeros((h, w), np.float32); a = 1
    for i in range(oct_): g = r.normal(size=(int(cy * 2 ** i) + 3, int(cx * 2 ** i) + 3)).astype(np.float32); o += a * cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC); a *= .5
    return o
@functools.lru_cache(12)
def bank(seed, cx, cy):
    """A strip of mist twice as wide as the picture that joins up with itself, so it can drift for ever"""
    n = noise(W * 2 + 400, H, cx * 2, cy, seed); k = np.linspace(0, 1, 400, dtype=np.float32)[None]; n[:, :400] = n[:, :400] * k + n[:, -400:] * (1 - k); return np.ascontiguousarray(n[:, :-400]).astype(np.float32)
def slide(m, x): x = x % m.shape[1]; i = int(x); f = x - i; a = np.roll(m, -i, 1)[:, :W + 1]; return a[:, :W] * (1 - f) + a[:, 1:W + 1] * f
def fog(a, d, z, col, dist, base=0., fall=14., wisps=.5, start=0., sky=1.0, seed=3, t=0.):
    """Mist that thickens with distance, hugs the ice and drifts"""
    p, r = world(d, z); hgt = np.maximum(p[..., 2] - base, 0); n = slide(bank(seed, 3, 9), 26 * t + 200); n2 = slide(bank(seed + 1, 5, 16), 95 * t + 500); far = d > 3e4; r = np.where(far, 900, r); nq = st(r, 22, 75); low = np.where(far, np.exp(-np.maximum(p[..., 2], 0) / np.maximum(p[..., 2].max(), 1) * 5.5) * sky, np.exp(-hgt / fall) + .10)
    k = 1 - np.exp(-np.maximum(r - start, 0) / dist * low * (1 + wisps * (n * nq + n2 * (1 - nq)) * .6)); return (a[..., :3] * (1 - k[..., None]) + np.array(col, np.float32) * k[..., None]).astype(np.float32)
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
@functools.lru_cache(8)
def photo(p): return cv2.cvtColor(cv2.imread(p), cv2.COLOR_BGR2RGB).astype(np.float32) / 255
def skim(a): a = np.dstack([(clamp(a) * 255).astype(np.uint8), np.full(a.shape[:2], 255, np.uint8)]); return skia.Image.fromarray(np.ascontiguousarray(a), colorType=skia.kRGBA_8888_ColorType)
def print_(c, a, cx, cy, w, rot=0, border=16, al=1.0):
    """An archive print lying on the page: paper border, soft shadow; the photograph itself is untouched"""
    h = w * a.shape[0] / a.shape[1]; (c.saveLayerAlpha(None, int(255 * al)) if al < 1 else c.save()); c.translate(cx, cy); c.rotate(rot); R = skia.Rect.MakeLTRB(-w / 2 - border, -h / 2 - border, w / 2 + border, h / 2 + border); p = skia.Paint(AntiAlias=True, Color4f=skia.Color4f(0, 0, 0, .75), MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 26)); c.drawRect(R.makeOffset(8, 18), p); c.drawRect(R, skia.Paint(AntiAlias=True, Color4f=skia.Color4f(.90, .885, .85, 1))); c.drawImageRect(skim(a), skia.Rect.MakeLTRB(-w / 2, -h / 2, w / 2, h / 2), skia.SamplingOptions(skia.CubicResampler.Mitchell())); c.restore(); return h
@functools.lru_cache(4)
def slate(seed=5):
    """A dark, quiet background with a pool of light"""
    x, y = np.meshgrid(np.linspace(-1, 1, W), np.linspace(-1, 1, H)); g = np.exp(-((x * .9) ** 2 + (y * .75 + .12) ** 2) * 1.6)[..., None]; b = np.array((.075, .095, .115)) + g * np.array((.085, .105, .125)); return b + noise(W, H, 4, 7, seed)[..., None] * .0035
def stars(sky, seed=7, n=2600):
    r = np.random.default_rng(seed); o = np.zeros((H, W, 3), np.float32); m = r.pareto(1.9, n) * .10 + .05
    for x, y, a, t in zip(r.uniform(0, W, n), r.uniform(0, H, n), np.minimum(m, 1.4), r.uniform(0, 1, n)): col = np.array((.80, .90, 1.0)) * (1 - t) + np.array((1.0, .92, .80)) * t; xi, yi = int(x), int(y); o[max(0, yi):yi + 1, max(0, xi):xi + 1] += a * col * 2.2
    return (cv2.GaussianBlur(o, (0, 0), .8) * 2.2 + cv2.GaussianBlur(np.maximum(o - .9, 0), (0, 0), 3.2) * 5) * sky[..., None]
AUR = {}
def aurora(z, seed=4, k=1.0, t=0.0, half=False):
    """Ribbons of light standing 100 to 300 km above the ground, seen in true perspective from where the camera is"""
    W, H = (globals()['W'] // 2, globals()['H'] // 2) if half else (globals()['W'], globals()['H']); o = np.zeros((H * W, 3), np.float32); az = math.atan2(-z['cam'][1, 2], -z['cam'][0, 2]); f = np.array((math.cos(az), math.sin(az))); g = np.array((f[1], -f[0])); r = np.random.default_rng(seed); T_ = t; n = 30000 if not half else 16000; t = np.linspace(0, 1, n); sm = lambda m, s: (lambda a, b, v: cv2.GaussianBlur((np.interp((t + v * T_) % 1, np.linspace(0, 1, m), a) * .72 + np.interp((t - v * .7 * T_ + .3) % 1, np.linspace(0, 1, m), b) * .72).astype(np.float32)[None], (0, 0), s * n / 30000)[0])(r.normal(size=m), r.normal(size=m), r.uniform(.0015, .004))
    for st_, (d0, d1), (o0, o1), wob, tops in ((1.0, (900, 120), (-420, 210), 62, 42), (.40, (1100, 420), (330, -330), 50, 34)):
        ds = d0 + (d1 - d0) * t; of = o0 + (o1 - o0) * t + wob * np.sin(t * 9 + seed + .16 * T_) * (.4 + .6 * t) + 16 * np.sin(t * 27 + .5 * T_); xy = (f[None] * ds[:, None] + g[None] * of[:, None]) * 1000; ray = clamp(.55 + .30 * sm(90, 60) + .30 * sm(700, 9) + .18 * sm(2600, 2.5), .05, 2) * (.55 + .45 * clamp(1 + .8 * sm(14, 700), .1, 2)); tl = tops * clamp(1 + .35 * sm(120, 60), .45, 1.8); step = np.hypot(*np.gradient(xy, axis=0).T) / 1000
        for h in np.linspace(97, 300, 420 if not half else 210):
            p = np.c_[xy, np.full(n, h * 1000), np.ones(n)]; q = p @ z['view'].T; c = q @ z['proj'].T; X = ((c[:, 0] / c[:, 3] * .5 + .5) * W).astype(int); Y = ((.5 - c[:, 1] / c[:, 3] * .5) * H).astype(int); m = (q[:, 2] < 0) & (X >= 0) & (X < W) & (Y >= 0) & (Y < H); D2 = (q[:, :3] ** 2).sum(1) / 1e10
            u = h - 100; e = ray * step * st_ / D2 * (np.exp(-np.maximum(u, 0) / tl) * st(np.array(u), -3, 4.)); v = st(np.array(u), 35., 110.); col = np.array((.20, 1.0, .58)) * (1 - v) + np.array((.62, .34, .95)) * v * 1.4; ix = Y[m] * W + X[m]; w = np.bincount(ix, e[m], H * W).astype(np.float32); o += w[:, None] * col
    o = o.reshape(H, W, 3); o = cv2.GaussianBlur(o, (0, 0), 2.2 if not half else 1.2); o = o * .8 + cv2.GaussianBlur(o, (0, 0), 34 if not half else 17) * .55; o /= AUR.setdefault(seed, float(np.percentile(o[..., 1], 99.3))); return (o / (1 + .35 * o)).astype(np.float32) * k
