"""Type and line on top of the picture (Skia), and the look of a security camera."""
import numpy as np, cv2, skia, functools, math
W, H = 1920, 1080; FD = '/opt/assets/fonts/'
F = dict(sans='Hanken-300', sansl='Hanken-200', sansm='Hanken-400', sansb='Hanken-500', mono='PlexMono-400', monol='PlexMono-300', serif='Newsreader-300', serifi='Newsreader-300i', serifm='Newsreader-400', hand='hand1656', hand2='hand053d', type='CourierPrime-400')
INK = (.93, .92, .89); DIM = (.58, .58, .57); PUR = (.62, .36, .86)
def clamp(x, a=0., b=1.): return a if x < a else b if x > b else x
def ss(a, b, x): x = clamp((x - a) / (b - a)) if b != a else float(x >= a); return x * x * (3 - 2 * x)
def sss(a, b, x): x = clamp((x - a) / (b - a)); return x * x * x * (x * (6 * x - 15) + 10)
def mix(a, b, k): return a + (b - a) * k
def io(t, d, i=1., o=1.): return ss(0, i, t) * (1 - ss(d - o, d, t))
@functools.lru_cache(None)
def face(n): return skia.Typeface.MakeFromFile(FD + F[n] + '.ttf')
@functools.lru_cache(None)
def font(n, s): f = skia.Font(face(n), s); f.setSubpixel(True); f.setEdging(skia.Font.Edging.kAntiAlias); return f
def width(s, n, z, tr=0.): f = font(n, z); return sum(f.measureText(c) for c in s) + tr * z * (len(s) - 1) if tr else f.measureText(s)
def col(c, a=1.): return skia.Color4f(*[float(x) for x in c], float(clamp(a)))
class Ink:
    """A transparent sheet; draw on it, then lay it over a frame."""
    def __init__(s, w=W, h=H): s.a = np.zeros((h, w, 4), np.uint8); s.sf = skia.Surface.MakeRasterDirect(skia.ImageInfo.Make(w, h, skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType), s.a); s.c = s.sf.getCanvas(); s.used = False
    def text(s, t, x, y, n='sans', z=30, c=INK, a=1., al='l', tr=0., reveal=None, soft=6):
        """reveal 0..1 brings the letters in one after another."""
        if a <= 0 or not t: return 0
        s.used = True; f = font(n, z); w = width(t, n, z, tr); x = x - (w / 2 if al == 'c' else w if al == 'r' else 0); p = skia.Paint(AntiAlias=True)
        if not tr and reveal is None: p.setColor4f(col(c, a)); s.c.drawString(t, x, y, f, p); return w
        for i, ch in enumerate(t): k = 1. if reveal is None else ss(0, 1, reveal * (len(t) + soft) / soft - i / soft); (p.setColor4f(col(c, a * k)), s.c.drawString(ch, x, y, f, p)) if k > 0 else None; x += f.measureText(ch) + tr * z
        return w
    def line(s, P, w=2., c=INK, a=1., cap=True, dash=None):
        if a <= 0 or len(P) < 2: return
        s.used = True; q = skia.Path(); q.moveTo(*map(float, P[0])); [q.lineTo(*map(float, r)) for r in P[1:]]; p = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=w, StrokeCap=skia.Paint.kRound_Cap if cap else skia.Paint.kButt_Cap, StrokeJoin=skia.Paint.kRound_Join); p.setColor4f(col(c, a)); p.setPathEffect(skia.DashPathEffect.Make(list(dash), 0)) if dash else None; s.c.drawPath(q, p)
    def poly(s, P, c=INK, a=1.):
        if a <= 0: return
        s.used = True; q = skia.Path(); q.moveTo(*map(float, P[0])); [q.lineTo(*map(float, r)) for r in P[1:]]; q.close(); p = skia.Paint(AntiAlias=True); p.setColor4f(col(c, a)); s.c.drawPath(q, p)
    def circle(s, x, y, r, c=INK, a=1., w=None):
        if a <= 0: return
        s.used = True; p = skia.Paint(AntiAlias=True); p.setColor4f(col(c, a)); (p.setStyle(skia.Paint.kStroke_Style), p.setStrokeWidth(w)) if w else None; s.c.drawCircle(float(x), float(y), float(r), p)
    def rect(s, x, y, w, h, c=INK, a=1., sw=None, r=0):
        if a <= 0: return
        s.used = True; p = skia.Paint(AntiAlias=True); p.setColor4f(col(c, a)); (p.setStyle(skia.Paint.kStroke_Style), p.setStrokeWidth(sw)) if sw else None; s.c.drawRoundRect(skia.Rect.MakeXYWH(float(x), float(y), float(w), float(h)), r, r, p)
    def over(s, im, soft=0.):
        """Lay over a uint8 frame; soft adds a faint dark halo so that type stays readable on bright pictures."""
        if not s.used: return im
        a = s.a.astype(np.float32) / 255; r = im.astype(np.float32)
        if soft: k = cv2.GaussianBlur(cv2.resize(a[..., 3], None, fx=.125, fy=.125, interpolation=cv2.INTER_AREA), (0, 0), 3.2); r *= 1 - soft * np.clip(cv2.resize(k, (a.shape[1], a.shape[0])) * 2.2, 0, 1)[..., None]
        return np.clip(r * (1 - a[..., 3:]) + a[..., :3] * 255, 0, 255).astype(np.uint8)
def place(im, l1, l2='', t=0., d=5., x=110, y=128, src=None):
    """Where and when: a short name, upper left. The source of a claim: lower right."""
    k = Ink(); a = ss(.3, 1.2, t) * (1 - ss(d - 1.1, d - .2, t)); k.rect(x, y - 24, 2, 68 if l2 else 28, INK, a * .8); k.text(l1.upper(), x + 20, y, 'sansm', 28, INK, a, tr=.16); k.text(l2, x + 20, y + 40, 'sans', 27, (.90, .90, .88), a, tr=.02); return k.over(im, .8 * a)
def source(im, s, t, d, a0=.8): k = Ink(); a = ss(.6, 1.6, t) * (1 - ss(d - 1., d - .2, t)) * a0; k.text(s, W - 80, H - 62, 'sans', 19, (.80, .80, .78), a, 'r', tr=.03); return k.over(im, .4 * a)
def quote(k, L, x, y, z, t, step=.55, al='l', n='serifi', lead=1.32, c=INK, a=1.):
    for i, l in enumerate(L): k.text(l, x, y + i * z * lead, n, z, c, a, al, reveal=clamp((t - i * step) / 1.5))
@functools.lru_cache(None)
def _barrel(w, h, k=-.10):
    x, y = np.meshgrid((np.arange(w) - w / 2) / (w / 2), (np.arange(h) - h / 2) / (w / 2)); r = x * x + y * y; f = (1 + k * r) / (1 + k * .1); return ((x * f + 1) * w / 2).astype(np.float32), ((y * f) * w / 2 + h / 2).astype(np.float32)
def cctv(im, label, clock, t, w=W, h=H, res=(640, 360), seed=0, keep=True, rec=True, dark=1., glitch=0., amount=1.):
    """Low resolution, noise, scan lines; no colour except the bag's."""
    rng = np.random.default_rng(int(t * 24) * 7 + seed); a = cv2.resize(im, res, interpolation=cv2.INTER_AREA).astype(np.float32); g = a @ np.array([.3, .59, .11], np.float32); pu = np.clip((np.minimum(a[..., 0], a[..., 2]) - a[..., 1] * 1.25) / 28 - .15, 0, 1) if keep else 0 * g; pu = cv2.GaussianBlur(pu, (0, 0), .8); g = np.clip((g - 118) * 1.12 + 112, 0, 255) * dark; n = rng.normal(0, 7.5, g.shape).astype(np.float32); n += cv2.resize(rng.normal(0, 4, (res[1] // 6, res[0] // 6)).astype(np.float32), res); g = g + n; o = np.dstack([g * .93, g * 1.0, g * .985]); o = o * (1 - pu[..., None]) + pu[..., None] * np.dstack([g * .75 + 62, g * .25 + 10, g * .85 + 105])
    if glitch > 0:
        for _ in range(int(3 + glitch * 26)):
            y = rng.integers(0, res[1] - 8); hh = rng.integers(2, 6 + int(26 * glitch)); o[y:y + hh] = np.roll(o[y:y + hh], int(rng.normal(0, 60 * glitch)), 1)
        b = max(2, int(2 + 22 * glitch)); q = cv2.resize(cv2.resize(o, (res[0] // b, res[1] // b), interpolation=cv2.INTER_AREA), res, interpolation=cv2.INTER_NEAREST); m = cv2.resize((rng.random((res[1] // 20, res[0] // 20)) < glitch).astype(np.float32), res, interpolation=cv2.INTER_NEAREST)[..., None]; o = o * (1 - m) + q * m
    o = cv2.remap(o, *_barrel(*res), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT); o = cv2.resize(o, (w, h), interpolation=cv2.INTER_CUBIC); y = np.arange(h); s = 1 - .10 * (np.sin(y * 2 * np.pi * res[1] / h) * .5 + .5); o *= s[:, None, None]; o = np.clip(o, 0, 255).astype(np.uint8); k = Ink(w, h); u = w / 1920; k.text(label, 74 * u, 84 * u, 'mono', 32 * u, (.95, .95, .95), .92); k.text(clock, w - 74 * u, 84 * u, 'mono', 32 * u, (.95, .95, .95), .92, 'r')
    return k.over(o, .5)
