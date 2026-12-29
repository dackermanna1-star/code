"""Heartwood art engine.

Everything in the pack is painted through this module so that every texture obeys the same rules:

* colour lives in short OKLab ramps whose shadows drift violet and whose highlights drift gold;
* form comes from height fields / vector shapes lit by one light at the upper left;
* the lit result is quantised to the ramp and *cleaned*, so what remains are deliberate
  pixel clusters instead of noise;
* sprites are drawn as vectors at 4x and reduced by majority vote - never blurred.
"""
import zlib
import numpy as np

S = 32          # texture size
SS = 4          # supersampling used while modelling form
W = S * SS

# --------------------------------------------------------------------------- colour
def hexrgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float)

def _lin(c):
    c = np.asarray(c, float) / 255
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)

def _unlin(c):
    c = np.clip(c, 0, 1)
    return 255 * np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)

_M1 = np.array([[.4122214708, .5363325363, .0514459929], [.2119034982, .6806995451, .1073969566], [.0883024619, .2817188376, .6299787005]])
_M2 = np.array([[.2104542553, .7936177850, -.0040720468], [1.9779984951, -2.4285922050, .4505937099], [.0259040371, .7827717662, -.8086757660]])
_M1i, _M2i = np.linalg.inv(_M1), np.linalg.inv(_M2)

def lab(rgb):
    return np.cbrt(_lin(rgb) @ _M1.T) @ _M2.T

def unlab(l):
    return _unlin(((np.asarray(l) @ _M2i.T) ** 3) @ _M1i.T)

SHADOW_AB = np.array([.018, -.062])   # toward violet-blue
LIGHT_AB = np.array([.012, .058])     # toward candle gold

def ramp(*stops, n=None):
    """Ramp from explicit hex stops (dark -> light), interpolated in OKLab to n colours."""
    L = np.array([lab(hexrgb(s)) if isinstance(s, str) else lab(s) for s in stops])
    if n is None or n == len(L):
        return unlab(L)
    t = np.linspace(0, len(L) - 1, n)
    return unlab(np.stack([np.interp(t, np.arange(len(L)), L[:, k]) for k in range(3)], 1))

def R(base, n=7, lo=.24, hi=.17, sh=.55, hl=.5, sat=1.0):
    """House ramp grown from one mid colour: violet shadows, golden highlights."""
    b = lab(hexrgb(base) if isinstance(base, str) else base)
    out = []
    for t in np.linspace(-1, 1, n):
        c = b.copy()
        if t < 0:
            c[0] = b[0] + t * lo * (.45 + .75 * b[0])
            c[1:] = b[1:] * (1 + .10 * t) * sat + SHADOW_AB * sh * -t
        else:
            c[0] = b[0] + t * hi * (1.25 - .55 * b[0])
            c[1:] = b[1:] * (1 - .16 * t) * sat + LIGHT_AB * hl * t
        c[0] = np.clip(c[0], .03, .985)
        out.append(c)
    return unlab(np.array(out))

def mix(a, b, t):
    a = hexrgb(a) if isinstance(a, str) else np.asarray(a, float)
    b = hexrgb(b) if isinstance(b, str) else np.asarray(b, float)
    return unlab(lab(a) * (1 - t) + lab(b) * t)

def shift(rgb, dl=0., sat=1., tint=None, k=0.):
    l = lab(rgb).copy()
    l[..., 0] = np.clip(l[..., 0] + dl, 0, 1)
    l[..., 1:] *= sat
    if tint is not None:
        l[..., 1:] = l[..., 1:] * (1 - k) + lab(hexrgb(tint) if isinstance(tint, str) else tint)[1:] * k
    return unlab(l)

# --------------------------------------------------------------------------- noise & fields
def rng(*key):
    return np.random.default_rng(zlib.crc32('|'.join(map(str, key)).encode()))

def grid(w=W, h=None):
    h = h or w
    y, x = np.mgrid[0:h, 0:w]
    return (x + .5) / w, (y + .5) / h

def perlin(fx, fy, seed, w=W, h=None, warp=None):
    """Tileable gradient noise, roughly -1..1."""
    h = h or w
    fx, fy = max(1, int(fx)), max(1, int(fy))
    g = rng('perlin', seed, fx, fy)
    a = g.uniform(0, 2 * np.pi, (fy, fx))
    gx, gy = np.cos(a), np.sin(a)
    x, y = grid(w, h)
    if warp is not None:
        x, y = x + warp[0], y + warp[1]
    x, y = x * fx, y * fy
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int)
    xf, yf = x - xi, y - yi
    u, v = xf ** 3 * (xf * (xf * 6 - 15) + 10), yf ** 3 * (yf * (yf * 6 - 15) + 10)
    def d(ix, iy, dx, dy):
        i, j = (yi + iy) % fy, (xi + ix) % fx
        return gx[i, j] * dx + gy[i, j] * dy
    n = (d(0, 0, xf, yf) * (1 - u) + d(1, 0, xf - 1, yf) * u) * (1 - v) + (d(0, 1, xf, yf - 1) * (1 - u) + d(1, 1, xf - 1, yf - 1) * u) * v
    return n * 1.5

def fbm(fx, fy, octaves, seed, w=W, h=None, gain=.5, warp=None):
    o, a, t = 0, 1., 0
    for i in range(octaves):
        o = o + a * perlin(fx * 2 ** i, fy * 2 ** i, (seed, i), w, h, warp)
        t += a
        a *= gain
    return o / t

def norm(a):
    lo, hi = a.min(), a.max()
    return (a - lo) / (hi - lo + 1e-9)

def smooth(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)

class Vor:
    """Tileable Voronoi. pts in 0..1. Exposes d1, d2, id, dx, dy (vector from site, in 0..1 units)."""
    def __init__(s, pts, w=W, h=None, aspect=(1., 1.), warp=None, wrap=True, power=None):
        h = h or w
        x, y = grid(w, h)
        if warp is not None:
            x, y = x + warp[0], y + warp[1]
        P = np.asarray(pts, float)
        dx = x[..., None] - P[:, 0]
        dy = y[..., None] - P[:, 1]
        if wrap:
            dx -= np.round(dx); dy -= np.round(dy)
        D = np.hypot(dx * aspect[0], dy * aspect[1])
        if power is not None:
            D = D - np.asarray(power)
        o = np.argsort(D, -1)[..., :2]
        s.id = o[..., 0]
        s.id2 = o[..., 1]
        s.d1 = np.take_along_axis(D, o[..., :1], -1)[..., 0]
        s.d2 = np.take_along_axis(D, o[..., 1:2], -1)[..., 0]
        s.dx = np.take_along_axis(dx, o[..., :1], -1)[..., 0]
        s.dy = np.take_along_axis(dy, o[..., :1], -1)[..., 0]
        s.edge = s.d2 - s.d1
        s.n = len(P)

def jgrid(nx, ny, jit, seed, stagger=True):
    g = rng('jgrid', seed, nx, ny)
    p = []
    for j in range(ny):
        for i in range(nx):
            p.append(((i + .5 + (.5 * (j % 2) if stagger else 0) + g.uniform(-jit, jit)) / nx % 1, (j + .5 + g.uniform(-jit, jit)) / ny % 1))
    return np.array(p)

def poisson(n, seed, tries=30):
    """Best-candidate tileable point set."""
    g = rng('poisson', seed, n)
    p = [g.random(2)]
    for _ in range(n - 1):
        c = g.random((tries, 2))
        d = np.abs(c[:, None] - np.array(p)[None])
        d = np.minimum(d, 1 - d)
        p.append(c[np.argmax((d ** 2).sum(-1).min(1))])
    return np.array(p)

# --------------------------------------------------------------------------- light
LIGHT = np.array([-.55, -.75])

def down(a, k=SS):
    h, w = a.shape[:2]
    return a.reshape(h // k, k, w // k, k, *a.shape[2:]).mean((1, 3))

def blur(a, r, wrap=True):
    if r <= 0:
        return a
    k = np.exp(-np.arange(-int(3 * r + 1), int(3 * r + 1) + 1) ** 2 / (2 * r * r)); k /= k.sum()
    m = len(k) // 2
    mode = 'wrap' if wrap else 'edge'
    for ax in (0, 1):
        p = [(0, 0)] * a.ndim; p[ax] = (m, m)
        b = np.pad(a, p, mode=mode)
        a = np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), ax, b)
    return a

def slope(h, wrap=True):
    """Directional light on a height field: + faces the light, - turns away."""
    if wrap:
        gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2
        gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2
    else:
        gy, gx = np.gradient(h)
    return -(gx * LIGHT[0] + gy * LIGHT[1])

def light(h, k=1., wrap=True):
    """slope() scaled for W-sized fields and softly clamped to about -1..1."""
    s = slope(h, wrap) * h.shape[0] * .12 * k
    return np.tanh(s)

# --------------------------------------------------------------------------- quantise
def q(v, n):
    """0..1 field -> ramp index."""
    return np.clip(np.floor(v * n), 0, n - 1).astype(int)

def qw(v, weights):
    """Assign ramp indices by area: weights say how much of the tile each step receives."""
    w = np.cumsum(np.asarray(weights, float) / np.sum(weights))[:-1]
    t = np.quantile(v, w)
    return np.searchsorted(t, v, side='right')

def clean(ix, passes=1, wrap=True, mask=None):
    """Remove orphan pixels: any pixel with no equal 4-neighbour joins its neighbours' median."""
    ix = ix.copy()
    for _ in range(passes):
        p = np.pad(ix, 1, mode='wrap' if wrap else 'edge')
        nb = np.stack([p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]])
        lone = (nb != ix).all(0)
        if mask is not None:
            lone &= mask
        med = np.sort(nb, 0)[1]
        ix = np.where(lone, med, ix)
    return ix

def paint(rmp, ix, a=None):
    out = np.zeros(ix.shape + (4,))
    out[..., :3] = np.asarray(rmp)[ix]
    out[..., 3] = 255 if a is None else np.where(a, 255, 0)
    return out

def over(base, top, mask=None):
    """Composite RGBA top over base (optionally only where mask)."""
    a = top[..., 3:4] / 255
    if mask is not None:
        a = a * mask[..., None]
    ba = base[..., 3:4] / 255
    oa = a + ba * (1 - a)
    rgb = np.where(oa > 0, (top[..., :3] * a + base[..., :3] * ba * (1 - a)) / np.maximum(oa, 1e-6), 0)
    return np.concatenate([rgb, oa * 255], -1)

def tone(img, idxdelta, rmp):
    """Move every pixel of img `idxdelta` steps along rmp (nearest-colour lookup)."""
    d = ((img[..., None, :3] - np.asarray(rmp)) ** 2).sum(-1)
    i = np.clip(d.argmin(-1) + idxdelta, 0, len(rmp) - 1)
    o = img.copy(); o[..., :3] = np.asarray(rmp)[i]
    return o

def mode_down(ix, k=SS):
    """Majority-vote reduction of an integer label image (labels >= 0)."""
    h, w = ix.shape
    b = ix.reshape(h // k, k, w // k, k).transpose(0, 2, 1, 3).reshape(h // k, w // k, k * k)
    n = int(b.max()) + 1
    c = np.zeros(b.shape[:2] + (n,), np.int16)
    for i in range(k * k):
        np.add.at(c, (np.arange(b.shape[0])[:, None], np.arange(b.shape[1])[None], b[..., i]), 1)
    return c.argmax(-1)

# --------------------------------------------------------------------------- vector sprites
class Spr:
    """Vector sprite canvas. Coordinates are in 32px-texture pixels; every primitive writes ramp colours."""
    def __init__(s, w=S, h=S, ss=SS, wrap=False):
        s.w, s.h, s.ss = w, h, ss
        s.pal = [np.zeros(3)]
        s.ix = np.zeros((h * ss, w * ss), int)       # 0 = empty
        y, x = np.mgrid[0:h * ss, 0:w * ss]
        s.x, s.y = (x + .5) / ss, (y + .5) / ss
        s.wrap = wrap

    def _reg(s, rmp):
        k = len(s.pal)
        s.pal += [np.asarray(c, float) for c in rmp]
        return k

    def put(s, mask, rmp, t, clip=None):
        """Fill mask with ramp step chosen by t in 0..1."""
        rmp = np.asarray(rmp, float)
        if rmp.ndim == 1:
            rmp = rmp[None]
        k = s._reg(rmp)
        i = q(np.broadcast_to(t, mask.shape), len(rmp))
        if clip is not None:
            mask = mask & clip
        s.ix = np.where(mask, k + i, s.ix)

    def mask(s):
        return s.ix > 0

    def _d(s, cx, cy):
        dx, dy = s.x - cx, s.y - cy
        if s.wrap:
            dx -= np.round(dx / s.w) * s.w; dy -= np.round(dy / s.h) * s.h
        return dx, dy

    def blob(s, cx, cy, rx, ry=None, rot=0., rmp=None, amb=.5, k=.42, clip=None, flat=0.):
        ry = ry or rx
        dx, dy = s._d(cx, cy)
        c, n = np.cos(rot), np.sin(rot)
        u, v = (dx * c + dy * n) / rx, (-dx * n + dy * c) / ry
        r = np.hypot(u, v)
        nx, ny = u * c * 1. - v * n, u * n + v * c
        t = amb + k * (nx * LIGHT[0] + ny * LIGHT[1]) * (1 - flat) + .12 * (1 - r ** 2)
        s.put(r <= 1, rmp, np.clip(t, 0, .999), clip)
        return r <= 1

    def ring(s, cx, cy, r0, r1, rmp, amb=.5, k=.4, clip=None):
        dx, dy = s._d(cx, cy); r = np.hypot(dx, dy)
        m = (r >= r0) & (r <= r1)
        u = (r - (r0 + r1) / 2) / max(.01, (r1 - r0) / 2)
        t = amb + k * u * (dx * LIGHT[0] + dy * LIGHT[1]) / np.maximum(r, .01)
        s.put(m, rmp, np.clip(t, 0, .999), clip)
        return m

    def stroke(s, pts, w0, w1=None, rmp=None, amb=.5, k=.42, clip=None, taper=None, n=28):
        """Tapered, cylinder-shaded stroke along a Catmull-Rom curve."""
        w1 = w0 if w1 is None else w1
        P = curve(pts, n)
        best = np.full(s.x.shape, 1e9); side = np.zeros(s.x.shape); wid = np.ones(s.x.shape)
        nx = np.zeros(s.x.shape); ny = np.zeros(s.x.shape)
        m = len(P) - 1
        for i in range(m):
            a, b = P[i], P[i + 1]
            d = b - a; L = max(1e-6, d @ d)
            px, py = s._d(a[0], a[1]) if s.wrap else (s.x - a[0], s.y - a[1])
            t = np.clip((px * d[0] + py * d[1]) / L, 0, 1)
            ex, ey = px - t * d[0], py - t * d[1]
            f = (i + t) / m
            r = (w0 + (w1 - w0) * f) / 2 if taper is None else taper(f) / 2
            dd = np.hypot(ex, ey) / np.maximum(r, .05)
            u = dd < best
            best = np.where(u, dd, best)
            nx = np.where(u, ex / np.maximum(r, .05), nx); ny = np.where(u, ey / np.maximum(r, .05), ny)
        t = amb + k * (nx * LIGHT[0] + ny * LIGHT[1])
        mk = best <= 1
        s.put(mk, rmp, np.clip(t, 0, .999), clip)
        return mk

    def leaf(s, x0, y0, x1, y1, width, rmp, bend=0., rib=True, lit=None, clip=None, belly=.45, gap=None):
        """Leaf blade from base to tip with a lit half, a shaded half and an optional midrib."""
        a, b = np.array([x0, y0], float), np.array([x1, y1], float)
        d = b - a; L = np.hypot(*d); d = d / max(L, 1e-6); nrm = np.array([-d[1], d[0]])
        px, py = s._d(a[0], a[1])
        u = (px * d[0] + py * d[1]) / L
        v = px * nrm[0] + py * nrm[1] - bend * 4 * u * (1 - u)
        uu = np.clip(u, 0, 1)
        prof = np.where(uu < belly, np.maximum(0, np.sin(uu / belly * np.pi / 2)) ** .8, np.maximum(0, np.cos((uu - belly) / (1 - belly) * np.pi / 2)) ** .9)
        hw = width / 2 * np.clip(prof, 0, 1)
        m = (u >= 0) & (u <= 1) & (np.abs(v) <= hw)
        facing = nrm @ LIGHT
        side = np.sign(v) * np.sign(facing if facing else 1)
        t = .5 + .24 * side + .16 * (u - .4) + .10 * side * np.abs(v) / np.maximum(hw, .1)
        if rib:
            t = np.where((np.abs(v) < .26) & (u < .85), .86 if rib is True else rib, t)
        s.put(m, rmp, np.clip(t, 0, .999), clip)
        return m

    def poly(s, pts, rmp, amb=.5, bevel=1.2, k=.38, grad=0., clip=None, tex=None):
        """Bevelled polygon: edge bands catch or lose the light by their orientation."""
        P = np.asarray(pts, float); n = len(P)
        inside = np.zeros(s.x.shape, bool)
        best = np.full(s.x.shape, 1e9); lam = np.zeros(s.x.shape)
        area = .5 * np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1])
        for i in range(n):
            a, b = P[i], P[(i + 1) % n]
            c = ((a[1] > s.y) != (b[1] > s.y)) & (s.x < (b[0] - a[0]) * (s.y - a[1]) / (b[1] - a[1] + 1e-12) + a[0])
            inside ^= c
            d = b - a; L = max(1e-9, np.hypot(*d))
            t = np.clip(((s.x - a[0]) * d[0] + (s.y - a[1]) * d[1]) / L ** 2, 0, 1)
            e = np.hypot(s.x - a[0] - t * d[0], s.y - a[1] - t * d[1])
            nrm = np.array([d[1], -d[0]]) / L * (1 if area > 0 else -1)
            u = e < best
            best = np.where(u, e, best); lam = np.where(u, nrm @ LIGHT, lam)
        w = np.clip(1 - best / max(bevel, .01), 0, 1) if bevel else 0
        w = (w > 0) * (.55 + .45 * w) if bevel else 0
        cx, cy = P.mean(0)
        t = amb + k * lam * w + grad * ((s.x - cx) * LIGHT[0] + (s.y - cy) * LIGHT[1]) / 10
        if tex is not None:
            t = t + tex
        s.put(inside, rmp, np.clip(t, 0, .999), clip)
        return inside

    def erase(s, mask):
        s.ix = np.where(mask, 0, s.ix)

    def render(s, thresh=.5, outline=None, sel=.0, cleanup=True):
        """Reduce to texture pixels by majority vote. outline=(strength_dark, strength_light) darkens the rim."""
        k = s.ss
        b = s.ix.reshape(s.h, k, s.w, k).transpose(0, 2, 1, 3).reshape(s.h, s.w, k * k)
        a = (b > 0).mean(-1) >= thresh
        pal = np.array(s.pal)
        # merge identical colours so votes are not split
        key = np.round(pal).astype(int); key = key[:, 0] * 65536 + key[:, 1] * 256 + key[:, 2]
        uq, inv = np.unique(key[1:], return_inverse=True)
        cmap = np.concatenate([[0], inv + 1])
        first = np.zeros(len(uq) + 1, int)
        for i in range(len(pal) - 1, 0, -1):
            first[cmap[i]] = i
        b = cmap[b]
        out = np.zeros((s.h, s.w, 4))
        n = len(uq) + 1
        for yy in range(s.h):
            for xx in range(s.w):
                if a[yy, xx]:
                    c = np.bincount(b[yy, xx], minlength=n); c[0] = 0
                    out[yy, xx, :3] = pal[first[c.argmax()]]; out[yy, xx, 3] = 255
        if outline:
            out = rim(out, *outline, wrap=s.wrap)
        return out

def curve(pts, n=28):
    P = np.asarray(pts, float)
    if len(P) == 2:
        return P[0] + (P[1] - P[0]) * np.linspace(0, 1, 9)[:, None]
    Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    seg = max(2, n // (len(P) - 1))
    for i in range(1, len(Q) - 2):
        t = np.linspace(0, 1, seg, endpoint=False)[:, None]
        p0, p1, p2, p3 = Q[i - 1:i + 3]
        out.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t ** 2 + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    out.append(P[-1:])
    return np.vstack(out)

INK = lab(hexrgb('#1b1428'))

def rim(img, dark=.62, lite=.34, wrap=False):
    """Selective outline: silhouette pixels sink toward plum ink, less so on the lit side."""
    a = img[..., 3] > 127
    p = np.pad(a, 1, mode='wrap' if wrap else 'constant')
    up, dn, lf, rt = ~p[:-2, 1:-1], ~p[2:, 1:-1], ~p[1:-1, :-2], ~p[1:-1, 2:]
    e_l, e_d = a & (up | lf), a & (dn | rt)
    k = np.where(e_d, dark, np.where(e_l, lite, 0.))
    L = lab(img[..., :3])
    L = L * (1 - k[..., None]) + INK * k[..., None]
    o = img.copy(); o[..., :3] = np.where(a[..., None], unlab(L), 0)
    return o

def u8(img):
    img = np.asarray(img)
    if img.shape[-1] == 3:
        img = np.concatenate([img, np.full(img.shape[:-1] + (1,), 255.)], -1)
    return np.clip(np.round(img), 0, 255).astype(np.uint8)
