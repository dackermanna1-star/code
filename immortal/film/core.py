"""Shared tools for the film: easing, type, noise, compositing, and the final film look.
Pictures are float32 RGB, 0..1, display referred, 1920x1080."""
import os, math, functools, random
import numpy as np, cv2, skia
from numba import njit, prange

W, H, FPS = 1920, 1080, 24
WORK = os.environ.get("FILM_WORK", "/tmp/claude-0/s/257400448162/scratchpad")
BONE = (232, 226, 214); ASH = (172, 168, 160); SMOKE = (92, 90, 87); CLAY = (214, 112, 66)      # clay is only ever used for her

def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def lerp(a, b, t): return a + (b - a) * t
def ss(t, a=0.0, b=1.0):
    if a == b: return float(t >= a)
    x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x)
def sss(t, a=0.0, b=1.0):
    x = clamp((t - a) / (b - a)) if b != a else float(t >= a); return x * x * x * (x * (6 * x - 15) + 10)
def eo(t, a=0.0, b=1.0, p=3): return 1 - (1 - clamp((t - a) / (b - a))) ** p
def env(t, d, i=.8, o=.8): return ss(t, 0, i) * (1 - ss(t, d - o, d))
def ssa(x, a, b): y = np.clip((x - a) / (b - a), 0, 1); return y * y * (3 - 2 * y)
def drift(t, s=0.0, f=.05): return .6 * math.sin(6.283 * (t * f + s)) + .4 * math.sin(6.283 * (t * f * 1.73 + s * 2.3 + .2))

# ---------------------------------------------------------------- type: the lettering of the film ages with its narrator
FONTS = dict(sans=("InterTight", 0), sansm=("InterTight", 1), light=("HankenGrotesk", 0), caps=("Cinzel", 0), black=("UnifrakturMaguntia", 0), garamond=("EBGaramond", 0), garamondi=("EBGaramond", 1),
             bodoni=("BodoniModa", 0), caslon=("LibreCaslonText", 0), caslons=("LibreCaslonText", 1), type=("SpecialElite", 0), mono=("IBMPlexMono", 0), uncial=("UncialAntiqua", 0), script=("PinyonScript", 0), greek=("GFSNeohellenic", 0), serif=("InstrumentSerif", 0), serifi=("InstrumentSerif", 1), noto=("NotoSerif", 0))
@functools.lru_cache(None)
def face(name):
    fam, k = FONTS[name]; fs = sorted(f for f in os.listdir(f"{WORK}/fonts") if f.startswith(fam + "-")); tf = [skia.Typeface.MakeFromFile(f"{WORK}/fonts/{f}") for f in fs]
    tf.sort(key=lambda t: (t.isItalic(), t.fontStyle().weight())); return tf[min(k, len(tf) - 1)] if name not in ("garamondi", "caslons", "serifi") else tf[-1]
@functools.lru_cache(None)
def font(name, size):
    f = skia.Font(face(name), size); f.setSubpixel(True); f.setEdging(skia.Font.Edging.kAntiAlias); f.setHinting(skia.FontHinting.kNone); return f
def tw(s, name, size, track=0): return font(name, size).measureText(s) + track * max(0, len(s) - 1)

class Ink:
    """A transparent sheet for type and lines, laid over a picture at the end."""
    def __init__(s): s.a = np.zeros((H, W, 4), np.uint8); s.sf = skia.Surface.MakeRasterDirect(skia.ImageInfo.Make(W, H, skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType), s.a, W * 4); s.c = s.sf.getCanvas(); s.used = False
    def clear(s): s.a[:] = 0; s.used = False
    def text(s, t, x, y, size=28, col=BONE, a=1.0, f="sans", align="l", track=0, blur=0):
        if a <= .004 or not t: return
        s.used = True; ft = font(f, size); p = skia.Paint(AntiAlias=True, Color=skia.Color(*map(int, col), int(255 * clamp(a))))
        if blur > .3: p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur))
        w = tw(t, f, size, track); x -= w / 2 if align == "c" else w if align == "r" else 0
        if not track: s.c.drawString(t, x, y, ft, p)
        else:
            for ch in t: s.c.drawString(ch, x, y, ft, p); x += ft.measureText(ch) + track
    def rise(s, t, x, y, k, size=28, **q):
        """Letters come up out of the dark one after another. k runs 0..1."""
        if k <= 0: return
        f = q.get("f", "sans"); tr = q.pop("track", 0); al = q.pop("align", "l"); a = q.pop("a", 1.0); w = tw(t, f, size, tr); x -= w / 2 if al == "c" else w if al == "r" else 0; n = len(t)
        for i, ch in enumerate(t):
            u = ss(k * (1 + .6), i / max(1, n) , i / max(1, n) + .6); s.text(ch, x, y, size, a=a * u, blur=(1 - u) * size * .12, **q); x += font(f, size).measureText(ch) + tr
    def line(s, x0, y0, x1, y1, w=1.5, col=BONE, a=1.0, blur=0, cap=True):
        if a <= .004: return
        s.used = True; p = skia.Paint(AntiAlias=True, Color=skia.Color(*map(int, col), int(255 * clamp(a))), Style=skia.Paint.kStroke_Style, StrokeWidth=w, StrokeCap=skia.Paint.kRound_Cap if cap else skia.Paint.kButt_Cap)
        if blur: p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur))
        s.c.drawLine(x0, y0, x1, y1, p)
    def path(s, p, w=1.5, col=BONE, a=1.0, blur=0, dash=None, fill=False):
        if a <= .004: return
        s.used = True; q = skia.Paint(AntiAlias=True, Color=skia.Color(*map(int, col), int(255 * clamp(a))), Style=skia.Paint.kFill_Style if fill else skia.Paint.kStroke_Style, StrokeWidth=w, StrokeCap=skia.Paint.kRound_Cap, StrokeJoin=skia.Paint.kRound_Join)
        if blur: q.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur))
        if dash: q.setPathEffect(skia.DashPathEffect.Make(list(dash), 0))
        s.c.drawPath(p, q)
    def dot(s, x, y, r, col=BONE, a=1.0, blur=0):
        if a <= .004: return
        s.used = True; p = skia.Paint(AntiAlias=True, Color=skia.Color(*map(int, col), int(255 * clamp(a))))
        if blur: p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur))
        s.c.drawCircle(x, y, r, p)
    def over(s, im):
        if not s.used: return im
        s.sf.flushAndSubmit(); _over(im, s.a); return im
@njit(parallel=True, cache=True, fastmath=True)
def _over(im, a):
    h, w = im.shape[:2]
    for y in prange(h):
        for x in range(w):
            k = a[y, x, 3]
            if k:
                q = 1 - k / 255.0
                for c in range(3): im[y, x, c] = im[y, x, c] * q + a[y, x, c] / 255.0
def poly(pts):
    p = skia.Path(); p.moveTo(*map(float, pts[0])); [p.lineTo(*map(float, q)) for q in pts[1:]]; return p
def partial(p, f, f0=0.0):
    m = skia.PathMeasure(p, False); o = skia.Path(); L = m.getLength(); m.getSegment(L * clamp(f0), L * clamp(f), o, True); return o

# ---------------------------------------------------------------- noise and air
@functools.lru_cache(32)
def cloud(seed, w=960, h=540, base=90, octs=5, gain=.55, wrap=True):
    """Soft tiling noise, 0..1."""
    r = np.random.default_rng(seed); fy, fx = np.fft.fftfreq(h)[:, None], np.fft.rfftfreq(w)[None, :]; f = np.sqrt(fx ** 2 + fy ** 2); o = np.zeros((h, w), np.float32)
    for k in range(octs):
        s = base / 2 ** k; F = np.fft.rfft2(r.standard_normal((h, w))) * np.exp(-(f * s) ** 2 * 9); n = np.fft.irfft2(F, (h, w)); o += (n / n.std() * gain ** k).astype(np.float32)
    o = (o - o.mean()) / o.std(); return np.clip(.5 + o * .22, 0, 1).astype(np.float32)
def slide(n, x, y, z=1.0, w=W, h=H):
    """Window into tiling noise, moved by x,y (noise pixels) and scaled z."""
    a = n.shape[1] / w / z; b = n.shape[0] / h / z; M = np.float32([[a, 0, x], [0, b, y]]); return cv2.warpAffine(n, M, (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_WRAP)
def mist(im, t, a=.3, col=(.7, .74, .78), y0=.3, y1=1.0, speed=5, seed=2, z=1.0, top=1.0):
    n = slide(cloud(seed), t * speed, 4 * math.sin(t * .1), z, W // 4, H // 4) * .65 + slide(cloud(seed + 9, base=45), -t * speed * .6 + 200, 30, z, W // 4, H // 4) * .35
    yy = np.linspace(0, 1, H // 4)[:, None]; m = ssa(yy, y0, (y0 + y1) / 2) * (1 - ssa(yy, (y0 + y1) / 2, y1) * (1 - top)); k = np.clip((n - .32) * 1.9, 0, 1) * m * a; k = cv2.resize(k.astype(np.float32), (W, H), interpolation=cv2.INTER_LINEAR); _tint(im, k, np.array(col, np.float32)); return im
@njit(parallel=True, cache=True, fastmath=True)
def _tint(im, k, c):
    for y in prange(im.shape[0]):
        for x in range(im.shape[1]):
            q = k[y, x]
            for i in range(3): im[y, x, i] = im[y, x, i] * (1 - q) + c[i] * q
@functools.lru_cache(16)
def _P(n, seed): return np.random.default_rng(seed).random((n, 6))
@njit(cache=True, fastmath=True)
def _specks(im, X, Y, R, A, col):
    h, w = im.shape[:2]
    for i in range(len(X)):
        r = R[i]; k = int(r * 2.2) + 2; x0, y0 = int(X[i]), int(Y[i])
        for y in range(max(0, y0 - k), min(h, y0 + k + 1)):
            for x in range(max(0, x0 - k), min(w, x0 + k + 1)):
                d = ((x - X[i]) ** 2 + (y - Y[i]) ** 2) / (r * r); q = A[i] * math.exp(-d * 1.1)
                if q > .002:
                    for c in range(3): im[y, x, c] += (col[c] - im[y, x, c] * .6) * q
def snow(im, t, n=420, a=.6, wind=30, fall=70, seed=3, col=(.86, .88, .92)):
    P = _P(n, seed); z = P[:, 2]; s = .35 + z ** 2 * 2.2; X = (P[:, 0] * (W + 240) + t * wind * s + np.sin(t * .7 + P[:, 3] * 6.28) * 16 * s) % (W + 240) - 120; Y = (P[:, 1] * (H + 120) + t * fall * s) % (H + 120) - 60
    _specks(im, X.astype(np.float32), Y.astype(np.float32), (.9 + 1.7 * s).astype(np.float32), (a * (.25 + .55 * P[:, 4]) * np.where(z > .86, .4, 1)).astype(np.float32), np.array(col, np.float32)); return im
def motes(im, t, n=90, a=.25, seed=5, col=(1, .92, .8), up=5):
    P = _P(n, seed); z = P[:, 2]; X = (P[:, 0] * W + t * 8 * (z - .3) + np.sin(t * .21 + P[:, 3] * 6.28) * 45) % W; Y = (P[:, 1] * H - t * up * (z + .2) + np.cos(t * .17 + P[:, 4] * 6.28) * 34) % H
    _specks(im, X.astype(np.float32), Y.astype(np.float32), (1.1 + 3.2 * z ** 3).astype(np.float32), (a * (.3 + .7 * np.abs(np.sin(t * .35 + P[:, 5] * 9))) * (1 - .6 * z)).astype(np.float32), np.array(col, np.float32)); return im

# ---------------------------------------------------------------- pictures with depth
def find(name):
    for d in ("img", "arch", "ren", "data"):
        for e in ("png", "jpg", "jpeg", "webp"):
            p = f"{WORK}/{d}/{name}.{e}"
            if os.path.exists(p): return p
    raise FileNotFoundError(name)
def load(name): return (cv2.imread(find(name), cv2.IMREAD_COLOR)[..., ::-1] / np.float32(255)).astype(np.float32)
def fit(im, w=W, h=H, cx=.5, cy=.5, zoom=1.0):
    ih, iw = im.shape[:2]; s = max(w / iw, h / ih) * zoom; r = cv2.resize(im, (max(w, round(iw * s)), max(h, round(ih * s))), interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_LANCZOS4); y = int((r.shape[0] - h) * cy); x = int((r.shape[1] - w) * cx); return r[y:y + h, x:x + w]
@njit(parallel=True, cache=True, fastmath=True)
def _warp(im, d, out, zoom, dz, dx, dy, cx, cy):
    """Camera move through a still: near things (d=1) slide and grow more than far things."""
    h, w = out.shape[:2]; ih, iw = im.shape[:2]; sx = iw / w; sy = ih / h; m = 1.09
    for y in prange(h):
        for x in range(w):
            u, v = float(x), float(y)
            for _ in range(3):
                iu = min(max(u, 0.0), w - 1.001); iv = min(max(v, 0.0), h - 1.001); a, b = int(iu), int(iv); fu, fv = iu - a, iv - b
                q = (d[b, a] * (1 - fu) + d[b, a + 1] * fu) * (1 - fv) + (d[b + 1, a] * (1 - fu) + d[b + 1, a + 1] * fu) * fv - .4
                k = 1.0 / (zoom * (1 + dz * q)); u = (x - cx) * k / m + w / 2 + (cx - w / 2) / m - dx * q; v = (y - cy) * k / m + h / 2 + (cy - h / 2) / m - dy * q
            fx = min(max(u * sx, 0.0), iw - 1.001); fy = min(max(v * sy, 0.0), ih - 1.001); a, b = int(fx), int(fy); fu, fv = fx - a, fy - b
            for c in range(3): out[y, x, c] = (im[b, a, c] * (1 - fu) + im[b, a + 1, c] * fu) * (1 - fv) + (im[b + 1, a, c] * (1 - fu) + im[b + 1, a + 1, c] * fu) * fv
class Still:
    cache = {}
    def __init__(s, name, sharp=.35, blur=14):
        im = load(name); s.im = fit(im, 2304, 1296)
        if sharp: s.im = np.clip(s.im + sharp * (s.im - cv2.GaussianBlur(s.im, (0, 0), 1.6)), 0, 1)
        s.im = np.ascontiguousarray(s.im.astype(np.float32)); p = f"{WORK}/depth/{name}.png"
        d = cv2.imread(p, 0).astype(np.float32) / 255 if os.path.exists(p) else np.full((270, 480), .4, np.float32)
        d = cv2.resize(d, (960, 540)); d = cv2.dilate(d, np.ones((5, 5))); s.d = cv2.resize(cv2.GaussianBlur(d, (0, 0), blur), (W, H)).astype(np.float32)
    @classmethod
    def get(cls, name, **k):
        key = (name, tuple(sorted(k.items())))
        if key not in cls.cache:
            while len(cls.cache) > 6: cls.cache.pop(next(iter(cls.cache)))
            cls.cache[key] = cls(name, **k)
        return cls.cache[key]
    def at(s, zoom=1.0, dz=0.0, dx=0.0, dy=0.0, cx=W / 2, cy=H / 2):
        o = np.empty((H, W, 3), np.float32); _warp(s.im, s.d, o, zoom, dz, dx, dy, cx, cy); return o

# ---------------------------------------------------------------- the look: one curve for all, a palette for each age
AGES = {  # shadows, highlights (multipliers), saturation, contrast, gain
    "bronze": ((.88, 1.0, 1.10), (1.03, 1.0, .93), .82, 1.10, 1.0), "rome": ((.98, .98, .98), (1.06, 1.0, .88), .86, 1.08, 1.0), "dark": ((.90, 1.0, 1.05), (.98, 1.0, .97), .55, 1.10, .95),
    "winter": ((.90, 1.0, 1.12), (.97, 1.0, 1.04), .38, 1.12, .95), "steam": ((1.02, 1.0, .95), (1.04, 1.0, .90), .35, 1.10, 1.0), "war": ((.97, 1.0, 1.02), (1.0, 1.0, .98), .10, 1.18, .92), "now": ((.90, 1.0, 1.12), (1.02, 1.0, 1.0), .88, 1.08, 1.0), "none": ((1, 1, 1), (1, 1, 1), 1.0, 1.0, 1.0)}
@njit(parallel=True, cache=True, fastmath=True)
def _grade(im, sh, hi, sat, con, gain):
    for y in prange(im.shape[0]):
        for x in range(im.shape[1]):
            r, g, b = im[y, x]; l = .25 * r + .65 * g + .10 * b; k = min(max(l * 1.4, 0.0), 1.0)
            for c, v in enumerate((r, g, b)):
                v = (l + (v - l) * sat) * (sh[c] * (1 - k) + hi[c] * k) * gain; v = max(v, 0.0); v = v + (con - 1) * v * (v - .32) * (1.6 - v); im[y, x, c] = v
def grade(im, age="none", gain=1.0, sat=1.0):
    sh, hi, s, c, g = AGES[age]; _grade(im, np.array(sh, np.float32), np.array(hi, np.float32), s * sat, c, g * gain); return im

_gr = [None] * 6
def _grain(i):
    if _gr[i] is None:
        r = np.random.default_rng(500 + i); g = cv2.GaussianBlur(r.normal(0, 1, (H + 160, W + 160)).astype(np.float32), (0, 0), .95) + .5 * cv2.GaussianBlur(r.normal(0, 1, (H + 160, W + 160)).astype(np.float32), (0, 0), 1.7) * .9; _gr[i] = (g / g.std()).astype(np.float32)
    return _gr[i]
@njit(parallel=True, cache=True, fastmath=True)
def _finish(im, bl, gr, ox, oy, amt, bloom, vig, out):
    h, w = im.shape[:2]; bh, bw = bl.shape[:2]
    for y in prange(h):
        v = (y - h / 2) / (h / 2); by = min(max((y + .5) * bh / h - .5, 0.0), bh - 1.001); b0 = int(by); fb = by - b0
        for x in range(w):
            u = (x - w / 2) / (w / 2); r = (u * u * .85 + v * v * .75); q = 1 - vig * max(0.0, r - .25) ** 1.35; bx = min(max((x + .5) * bw / w - .5, 0.0), bw - 1.001); a0 = int(bx); fa = bx - a0
            l = 0.0
            for c in range(3): l += im[y, x, c]
            l = min(max(l / 3, 0.0), 1.0); n = gr[y + oy, x + ox] * amt * (.35 + 1.5 * math.sqrt(l) * (1 - .75 * l))
            for c in range(3):
                g = (bl[b0, a0, c] * (1 - fa) + bl[b0, a0 + 1, c] * fa) * (1 - fb) + (bl[b0 + 1, a0, c] * (1 - fa) + bl[b0 + 1, a0 + 1, c] * fa) * fb
                z = (im[y, x, c] + g * bloom) * q
                if z > .82: z = .82 + .18 * (1 - math.exp(-(z - .82) / .18))
                z = z + n; z = z * 255 + .5; out[y, x, c] = 0 if z < 0 else 255 if z > 255 else int(z)
def finish(im, n, grain=.0062, bloom=.20, vig=.30):
    s = cv2.resize(im, (W // 8, H // 8), interpolation=cv2.INTER_AREA); s = np.maximum(s - .30, 0); s = cv2.GaussianBlur(s, (0, 0), 5) * .6 + cv2.GaussianBlur(s, (0, 0), 18) * .7; r = random.Random(n); out = np.empty((H, W, 3), np.uint8)
    _finish(im, s.astype(np.float32), _grain(n % 6), r.randrange(160), r.randrange(160), grain, bloom, vig, out); return out
def black(): return np.zeros((H, W, 3), np.float32)
