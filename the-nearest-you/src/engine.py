"""Frame engine: relit stills with depth parallax, vector graphics (Skia), type, grade, grain."""
import numpy as np, cv2, skia, math, functools, os
from numba import njit
cv2.setNumThreads(1)
W, H, FPS = 1920, 1080, 24
EXR = os.environ.get('EXR', '/opt/work/exr'); FD = '/opt/assets/fonts/'
INK = (.905, .890, .855); DIM = (.52, .52, .51); WARMC = (.93, .70, .45); COOL = (.60, .70, .80)

# ---- time helpers
def clamp(x, a=0., b=1.): return a if x < a else b if x > b else x
def ss(a, b, x):
    x = clamp((x - a) / (b - a)) if b != a else float(x >= a); return x * x * (3 - 2 * x)
def sss(a, b, x): x = clamp((x - a) / (b - a)); return x * x * x * (x * (6 * x - 15) + 10)
def lin(a, b, x): return clamp((x - a) / (b - a))
def mix(a, b, k): return a + (b - a) * k
def inout(t, d, i=1., o=1.): return ss(0, i, t) * (1 - ss(d - o, d, t)) if o > 0 else ss(0, i, t)

# ---- images
def black(v=0.0): return np.full((H, W, 3), v, np.float32)

@njit(cache=True, fastmath=True)
def _tone(im, ev, out):
    h, w, _ = im.shape
    for y in range(h):
        for x in range(w):
            for c in range(3):
                v = im[y, x, c] * ev
                if v < 0: v = 0.
                a = v * (v * 2.51 + .03) / (v * (v * 2.43 + .59) + .14)
                if a > 1: a = 1.
                out[y, x, c] = a ** .4545
    return out
def tone(im, ev=0.): return _tone(im, 2.0 ** ev, np.empty_like(im))

@njit(cache=True, fastmath=True)
def _splat(depth, f, cx, cy, tx, ty, tz, zoom, ox, oy, w, h, out):
    """Depth of the still as seen by the moved camera (nearest surface wins)."""
    sh, sw = depth.shape; out[:] = 1e9
    for y in range(sh):
        for x in range(sw):
            Z = depth[y, x]; q = Z - tz
            if q < .02: continue
            k = Z / q; u = ((x + .5 - cx - f * tx / Z) * k - ox) * zoom + w * .5 - .5; v = ((y + .5 - cy - f * ty / Z) * k - oy) * zoom + h * .5 - .5; r = .5 * k * zoom + .02
            a = int(np.ceil(u - r)); b = int(np.floor(u + r)); c = int(np.ceil(v - r)); d = int(np.floor(v + r))
            if b < 0 or d < 0 or a >= w or c >= h: continue
            for j in range(max(c, 0), min(d, h - 1) + 1):
                for i in range(max(a, 0), min(b, w - 1) + 1):
                    if Z < out[j, i]: out[j, i] = Z

@njit(cache=True, fastmath=True)
def _close(z):
    """Pin-holes only: a lone empty pixel between two filled ones."""
    h, w = z.shape
    for y in range(h):
        for x in range(1, w - 1):
            if z[y, x] > 1e8 and z[y, x - 1] < 1e8 and z[y, x + 1] < 1e8 and abs(z[y, x - 1] - z[y, x + 1]) < .04 * z[y, x - 1]: z[y, x] = z[y, x - 1]
    for y in range(1, h - 1):
        for x in range(w):
            if z[y, x] > 1e8 and z[y - 1, x] < 1e8 and z[y + 1, x] < 1e8 and abs(z[y - 1, x] - z[y + 1, x]) < .04 * z[y - 1, x]: z[y, x] = z[y - 1, x]

@njit(cache=True, fastmath=True)
def _back(zt, depth, f, cx, cy, tx, ty, tz, zoom, ox, oy, mx, my):
    """Where in the still each output pixel comes from. What the still could not see is filled from the surface behind."""
    h, w = zt.shape; sh, sw = depth.shape; DI = (-1, 1, 0, 0, 1, -1, 1, -1); DJ = (0, 0, -1, 1, 1, 1, -1, -1); cd = np.zeros(8, np.int64); cz = np.zeros(8)
    for j in range(h):
        for i in range(w):
            Z = zt[j, i]
            if Z > 1e8: mx[j, i] = -1e9; continue
            u = (i + .5 - w * .5) / zoom + ox; v = (j + .5 - h * .5) / zoom + oy
            for _ in range(3):
                k = (Z - tz) / Z; xs = u * k + f * tx / Z + cx; ys = v * k + f * ty / Z + cy; ix = min(max(int(xs), 0), sw - 1); iy = min(max(int(ys), 0), sh - 1); q = depth[iy, ix]
                if abs(q - Z) < .02 * Z: Z = q
                else: break
            mx[j, i] = xs - .5; my[j, i] = ys - .5
    for j in range(h):
        for i in range(w):
            if zt[j, i] < 1e8: continue
            best = -1.; bd = 0; bi = i; bj = j; gi = 0; gj = 0; near = 1e9; nmin = 1000
            for q in range(8): cd[q] = 0
            for q in range(8):      # the first surface met in each direction
                a, b = i, j
                for n in range(1, 160):
                    a += DI[q]; b += DJ[q]
                    if a < 0 or b < 0 or a >= w or b >= h: break
                    if zt[b, a] < 1e8: cd[q] = n; cz[q] = zt[b, a]; nmin = min(nmin, n); break
            for wide in range(2):      # 0: close by, if there is a step in depth there. 1: anywhere in reach
                best = -1.; near = 1e9
                for q in range(8):
                    if cd[q] == 0 or (not wide and cd[q] > 3 * nmin + 2): continue
                    if cz[q] < near: near = cz[q]
                    if cz[q] > best * 1.05 or (cz[q] > best * .95 and cd[q] < bd): best = cz[q]; bd = cd[q]; gi = DI[q]; gj = DJ[q]; bi = i + gi * bd; bj = j + gj * bd
                if best > 1.05 * near: break
            if 0 < best <= 1.15 * near and best <= 1.05 * near:      # nothing but the near object itself: look past it
                for q in range(8):
                    a, b = i, j
                    for n in range(1, 60):
                        a += DI[q]; b += DJ[q]
                        if a < 0 or b < 0 or a >= w or b >= h: break
                        z = zt[b, a]
                        if z < 1e8 and z > 1.15 * near:
                            if z > best * 1.05 or (z > best * .95 and n < bd): best = z; bd = n; bi = a; bj = b; gi = DI[q]; gj = DJ[q]
                            break
            if best < 0: mx[j, i] = i * sw / w; my[j, i] = j * sh / h; continue
            for n in range(bd + 4, -1, -1):      # mirror the surface behind, as far as it goes on being that surface
                a = bi + gi * n; b = bj + gj * n
                if 0 <= a < w and 0 <= b < h and abs(zt[b, a] - best) < .1 * best: break
            mx[j, i] = mx[b, a]; my[j, i] = my[b, a]

@njit(cache=True, fastmath=True)
def _settle(o, zt):
    """Filled areas take the middle one of their neighbours, so that no stray pixel is left in them."""
    h, w = zt.shape; r = o.copy(); L = np.zeros(49, np.float32); P = np.zeros(49, np.int64); g = np.empty((h, w), np.float32)
    for j in range(h):
        for i in range(w): g[j, i] = o[j, i, 0] + 2 * o[j, i, 1] + o[j, i, 2]
    for j in range(h):
        for i in range(w):
            if zt[j, i] < 1e8: continue
            n = 0
            for b in range(max(0, j - 3), min(h, j + 4)):
                for a in range(max(0, i - 3), min(w, i + 4)): L[n] = g[b, a]; P[n] = b * w + a; n += 1
            lo = 0; hi = n - 1; k = n // 2
            while lo < hi:      # quickselect
                v = L[k]; a = lo; b = hi
                while a <= b:
                    while L[a] < v: a += 1
                    while L[b] > v: b -= 1
                    if a <= b: L[a], L[b] = L[b], L[a]; P[a], P[b] = P[b], P[a]; a += 1; b -= 1
                if b < k: lo = a
                if k < a: hi = b
            q = P[k]; r[j, i] = o[q // w, q % w]
    return r
def mend(o, zt):
    """Gaps a few pixels wide have no room for a surface behind them: take the average of what is on either side."""
    e = (zt > 1e8).astype(np.uint8); n = cv2.subtract(e, cv2.morphologyEx(e, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)))
    if not e.any(): return o
    v = (1 - e).astype(np.float32); d = cv2.blur(v, (5, 5)); f = cv2.blur(o * v[..., None], (5, 5)); q = (n > 0) & (d > .1); o[q] = f[q] / d[q][:, None]; return _settle(o, zt)
def despeckle(g, only=None):
    """Where two bars of a window frame cross at the same depth, the renderer leaves a black dot. Fill those, and nothing else, from the bar itself."""
    s = sum(a.mean(-1) for a in g.values()); K = np.ones((13, 13), np.uint8); c = cv2.morphologyEx(s, cv2.MORPH_CLOSE, K); m = ((s < .16 * c) & (c > np.percentile(s, 20))).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(m, connectivity=8)
    ok = np.zeros(n, bool)
    for i in range(1, n): w, h, a = st[i][2:5]; ok[i] = 4 <= a <= 150 and max(w, h) <= 13 and max(w, h) <= 2.5 * min(w, h)
    q = cv2.dilate(ok[lab].astype(np.uint8), np.ones((3, 3), np.uint8)); f = cv2.GaussianBlur(q.astype(np.float32), (0, 0), .7)[..., None]; f = np.maximum(f, q[..., None] * .92)
    return {k: a * (1 - f) + cv2.morphologyEx(a, cv2.MORPH_CLOSE, K) * f for k, a in g.items()}
SPECKLED = {'corner', 'door_light', 'enf0', 'enf1', 'enf2', 'enf3', 'enf4', 'room0_window'}
FLAT = {'torsion', 'sherry', 'keys', 'coffee', 'book', 'hotel_paper', 'hotel_desk'}      # shallow focus: soft edges have no single depth, so these only slide and zoom
class Still:
    """A relightable photograph. Camera offsets are in metres in camera space (x right, y down, z forward)."""
    _c = {}
    def __new__(cls, name):
        if name not in cls._c:
            o = super().__new__(cls); o._load(name); cls._c[name] = o
            if len(cls._c) > 7: cls._c.pop(next(iter(cls._c)))
        return cls._c[name]
    def _load(s, name):
        d = np.load(f'{EXR}/{name}.npz'); s.g = {k[2:]: d[k].astype(np.float32) for k in d.files if k.startswith('g_')}
        if name in SPECKLED: s.g = despeckle(s.g)
        K = eval(str(d['cam'][0])); s.K = K; z = d['depth']; s.h, s.w = z.shape; far = np.percentile(z[z < 1e5], 99.5) if (z < 1e5).any() else 100.
        z = cv2.medianBlur(np.minimum(z, far * 3).astype(np.float32), 5); s.z = cv2.erode(z, np.ones((5, 5), np.uint8)); s._lamps(); s.f = K['lens'] / 36. * s.w; s.fit = W / s.w; s.M = np.array(K['M'])
        q = 1 / s.z; e = (cv2.dilate(q, np.ones((3, 3))) - cv2.erode(q, np.ones((3, 3)))); e[e < .06 * q] = 0; yy, xx = np.mgrid[0:s.h, 0:s.w]; r = np.hypot(xx - s.w / 2, yy - s.h / 2).astype(np.float32); s.zm = float(np.median(z))
        s.gap = (float(np.percentile(e, 99.85)) * s.f * s.fit, float(np.percentile(e * r, 99.85)) * s.fit)
        if name in FLAT: s.z = np.full_like(s.z, s.zm); s.gap = (1e9, 1e9)
    def _lamps(s):
        """A glowing opening moves with its rim: one depth for both."""
        for a in s.g.values():
            b = a.mean(-1)
            if b.max() < 4: continue
            n, lab, st, _ = cv2.connectedComponentsWithStats((b > .25 * b.max()).astype(np.uint8), connectivity=8)
            for i in range(1, n):
                x, y, w, h, q = st[i]
                if not 60 < q < 30000 or max(w, h) > 420: continue
                x0, y0 = max(0, x - 12), max(0, y - 12); sl = (slice(y0, y + h + 12), slice(x0, x + w + 12)); m = (lab[sl] == i).astype(np.uint8); z = s.z[sl]; r = cv2.dilate(m, np.ones((9, 9), np.uint8)) > 0; k = float(np.percentile(z[m > 0], 20)); z[(m > 0) | (r & (abs(z - k) < .15 * k))] = k
    def limit(s, pan, push, px=6.):
        """How much of a camera move the still can bear before more than px of unseen background is uncovered."""
        return min(1., px / max(abs(pan) * .5 * s.gap[0] + abs(push) * s.gap[1], 1e-6))
    def project(s, p, cam=(0, 0, 0), zoom=1.0, off=(0, 0)):
        """Where a point of the set (in metres) lands on screen."""
        q = np.linalg.inv(s.M) @ np.array([*p, 1.]); X, Y, Z = q[0] - cam[0], -q[1] - cam[1], -q[2] - cam[2]; k = s.f * zoom * s.fit / Z; return W / 2 + X * k - off[0], H / 2 + Y * k - off[1], k
    def frame(s, light=None, cam=(0, 0, 0), zoom=1.0, off=(0, 0), ev=0., bloom=.10, raw=False, tint=None, aux=False):
        """zoom is relative to the full still filling the frame; off is a pan in output pixels."""
        im = None
        for k, a in s.g.items():
            w = 1. if light is None else light.get(k, 0.)
            if isinstance(w, tuple): w = np.array(w, np.float32)
            elif w <= 0: continue
            im = a * w if im is None else im + a * w
        if im is None: return black()
        Z = zoom * s.fit; g = (s.f, s.w * .5, s.h * .5, cam[0], cam[1], cam[2], Z, off[0] / Z, off[1] / Z); zt = np.empty((H, W), np.float32); mx = np.empty_like(zt); my = np.empty_like(zt)
        _splat(s.z, *g, W, H, zt); _close(zt); _back(zt, s.z, *g, mx, my)
        o = cv2.remap(im, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101); o = mend(np.maximum(o, 0), zt)
        if aux: return o, zt - cam[2], (zt < 1e8) & (mx > 1) & (my > 1) & (mx < s.w - 2) & (my < s.h - 2)
        if bloom: o = glow(o, bloom)
        if tint is not None: o = o * np.array(tint, np.float32)
        return o if raw else tone(o, ev)

def glow(im, k=.1, thr=.5):
    s = cv2.resize(im, (W // 4, H // 4), interpolation=cv2.INTER_AREA); b = np.minimum(np.maximum(s - thr, 0), 6)
    b = cv2.GaussianBlur(b, (0, 0), 5) * .55 + cv2.GaussianBlur(b, (0, 0), 22) * .45; return im + cv2.resize(b, (im.shape[1], im.shape[0]), interpolation=cv2.INTER_LINEAR) * k * 2.2

# ---- vector layers
_tf = {}
def tf(n):
    if n not in _tf: _tf[n] = skia.Typeface.MakeFromFile(FD + n + '.ttf')
    return _tf[n]

class Layer:
    """Skia canvas over a float image."""
    def __init__(s, w=W, h=H):
        s.a = np.zeros((h, w, 4), np.uint8); s.s = skia.Surface(s.a, colorType=skia.kRGBA_8888_ColorType, alphaType=skia.kPremul_AlphaType); s.c = s.s.getCanvas(); s.c.clear(0); s.w, s.h = w, h
    def paint(s, col=INK, a=1., stroke=0, blur=0, cap=True):
        p = skia.Paint(AntiAlias=True); p.setColor4f(skia.Color4f(col[0], col[1], col[2], clamp(a)))
        if stroke:
            p.setStyle(skia.Paint.kStroke_Style); p.setStrokeWidth(stroke)
            if cap: p.setStrokeCap(skia.Paint.kRound_Cap); p.setStrokeJoin(skia.Paint.kRound_Join)
        if blur: p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur))
        return p
    def line(s, x0, y0, x1, y1, col=INK, a=1., w=1.5, blur=0): s.c.drawLine(x0, y0, x1, y1, s.paint(col, a, w, blur))
    def poly(s, pts, col=INK, a=1., w=1.5, blur=0, close=False, fill=False):
        p = skia.Path(); p.moveTo(*map(float, pts[0])); [p.lineTo(float(q[0]), float(q[1])) for q in pts[1:]]
        if close: p.close()
        s.c.drawPath(p, s.paint(col, a, 0 if fill else w, blur))
    def circle(s, x, y, r, col=INK, a=1., w=0, blur=0): s.c.drawCircle(x, y, r, s.paint(col, a, w, blur))
    def arc(s, x, y, r, a0, sweep, col=INK, a=1., w=1.5): s.c.drawArc(skia.Rect.MakeLTRB(x - r, y - r, x + r, y + r), a0, sweep, False, s.paint(col, a, w))
    def text(s, t, x, y, size=30, font='Jost-300', col=INK, a=1., track=0., align='c', blur=0, reveal=None):
        """Letter-spaced text. track in em. reveal in 0..1 fades glyphs in left to right."""
        if a <= 0 or not t: return 0
        f = skia.Font(tf(font), size); f.setSubpixel(True); f.setEdging(skia.Font.Edging.kAntiAlias); f.setHinting(skia.FontHinting.kNone)
        g = f.textToGlyphs(t); w = f.getWidths(g); tr = track * size; tot = sum(w) + tr * (len(w) - 1); x0 = x - tot / 2 if align == 'c' else x - tot if align == 'r' else x
        if reveal is None or reveal >= 1:
            pos = []; q = x0
            for ww in w: pos.append(skia.Point(q, y)); q += ww + tr
            b = skia.TextBlobBuilder(); b.allocRunPos(f, g, pos); s.c.drawTextBlob(b.make(), 0, 0, s.paint(col, a, blur=blur))
        else:
            q = x0; n = len(w); soft = 7
            for i, ww in enumerate(w):
                k = clamp((reveal * (n + soft) - i) / soft); k = k * k * (3 - 2 * k)
                if k > 0: b = skia.TextBlobBuilder(); b.allocRunPos(f, [g[i]], [skia.Point(q, y)]); s.c.drawTextBlob(b.make(), 0, 0, s.paint(col, a * k, blur=blur))
                q += ww + tr
        return tot
    def over(s, im, k=1.): return _over(im, s.a, k)

@njit(cache=True, fastmath=True)
def _over(im, L, k):
    h, w, _ = im.shape; f = k / 255.
    for y in range(h):
        for x in range(w):
            a = L[y, x, 3]
            if a:
                q = 1 - a * f
                im[y, x, 0] = im[y, x, 0] * q + L[y, x, 0] * f; im[y, x, 1] = im[y, x, 1] * q + L[y, x, 1] * f; im[y, x, 2] = im[y, x, 2] * q + L[y, x, 2] * f
    return im

# ---- the three marks
def mark(L, kind, x, y, r=9, a=1., prog=1., w=1.6, col=INK):
    """kind 2 = measured (full), 1 = proposed (half), 0 = imagined (empty)."""
    if a <= 0: return
    L.arc(x, y, r, -90, 360 * clamp(prog), col, a, w)
    if kind == 2: L.circle(x, y, r * 1.0, col, a * ss(.55, 1, prog))
    if kind == 1:
        p = skia.Path(); p.addArc(skia.Rect.MakeLTRB(x - r, y - r, x + r, y + r), 90, 180); p.close(); L.c.drawPath(p, L.paint(col, a * ss(.55, 1, prog)))
NAMES = {2: 'MEASURED', 1: 'PROPOSED', 0: 'IMAGINED'}
def corner_mark(L, kind, a=1.):
    mark(L, kind, 104, H - 92, 10, a * .95, w=1.6); L.text(NAMES[kind], 132, H - 85.5, 18.5, 'Hanken-400', INK, a * .80, .20, 'l')

def label(L, t, sub=None, a=1., x=96, y=112, reveal=None, col=INK):
    L.text(t, x, y, 25, 'Hanken-400', col, a * .94, .20, 'l', reveal=reveal)
    if sub:
        for i, q in enumerate(sub.split('|')): L.text(q, x, y + 37 + 32 * i, 23, 'Hanken-300', col, a * (.70 if i == 0 and col is INK else .46 if col is INK else .9), .05, 'l', reveal=reveal)

# ---- noise fields
@functools.lru_cache(None)
def field(n=1024, beta=3.0, seed=0, lo=0):
    """Tileable power-law noise in 0..1."""
    r = np.random.default_rng(seed); f = np.fft.fftfreq(n)[:, None] ** 2 + np.fft.rfftfreq(n)[None] ** 2; f[0, 0] = 1; a = f ** (-beta / 4)
    if lo: a[f < (lo / n) ** 2] = 0
    a[0, 0] = 0; x = np.fft.irfft2(a * np.exp(2j * np.pi * r.random(f.shape)), (n, n)); x = (x - x.mean()) / x.std(); return np.clip(.5 + x / 5, 0, 1).astype(np.float32)
def tile(img, x, y, scale, w=W, h=H, rot=0.):
    """Sample a tileable texture. (x,y) offset in texture pixels, scale = texture px per output px."""
    c, s = math.cos(rot) * scale, math.sin(rot) * scale; n = img.shape[0]; M = np.array([[c, -s, x - c * w / 2 + s * h / 2], [s, c, y - s * w / 2 - c * h / 2]], np.float32)
    return cv2.warpAffine(img, M, (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_WRAP)

# ---- finishing
@functools.lru_cache(None)
def _plates():
    r = np.random.default_rng(5); P = []
    for i in range(6):
        g = r.normal(0, 1, (H + 128, W + 128)).astype(np.float32); g = .62 * g + 1.6 * cv2.GaussianBlur(g, (0, 0), .9); P.append((g / g.std()).astype(np.float32))
    y, x = np.mgrid[0:H, 0:W].astype(np.float32); d = np.sqrt(((x - W / 2) / (W / 2)) ** 2 + ((y - H / 2) / (H / 2) * .8) ** 2); v = 1 - .20 * np.clip((d - .45) / .85, 0, 1) ** 1.8
    return P, v.astype(np.float32)

@njit(cache=True, fastmath=True)
def _finish(im, g, v, amt, fade, seed, out):
    h, w, _ = im.shape; s = seed
    for y in range(h):
        for x in range(w):
            L = (im[y, x, 0] * .3 + im[y, x, 1] * .59 + im[y, x, 2] * .11); L = 0. if L < 0 else 1. if L > 1 else L
            n = g[y, x] * amt * (.40 + 1.9 * L * (1 - L) * 1.6)
            for c in range(3):
                s = (s * 1664525 + 1013904223) & 0xFFFFFFFF
                q = im[y, x, c] * v[y, x]; q = (q * .985 + .012 + n) * fade; z = q * 255. + (s >> 8) / 16777216. - .0
                z = 0. if z < 0 else 255. if z > 255 else z; out[y, x, c] = int(z)
    return out
def finish(im, n, grain=.0085, fade=1.0):
    P, v = _plates(); r = np.random.default_rng(n * 7 + 1); ox, oy = r.integers(0, 128, 2); return _finish(im, P[n % 6][oy:oy + H, ox:ox + W], v, grain, fade, int(n * 2654435 % 4294967291), np.empty((H, W, 3), np.uint8))
