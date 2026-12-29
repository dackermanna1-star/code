"""Texture synthesis toolkit.

Every material is described by a tileable height field, a colour ramp and surface properties. Albedo shading,
LabPBR normal (_n) and specular (_s) maps are all derived from that one description, so they always agree.

Art direction, applied centrally in Tex.albedo():
  * shadows shift towards cool violet, lights towards warm yellow
  * tones are posterised to a small number of steps, which keeps a drawn, Minecraft-like character
  * light always falls from the upper left
"""
import zlib

import numpy as np
from PIL import Image

N = 32


def rng(name):
    return np.random.default_rng(zlib.crc32(str(name).encode()))


def grid(n=N):
    y, x = np.mgrid[0:n, 0:n]
    return x.astype(float), y.astype(float)


def hexrgb(h):
    if isinstance(h, str):
        h = h.lstrip('#')
        return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float) / 255
    return np.asarray(h, float)


# ---------------------------------------------------------------- tileable noise

def vnoise(cx, cy, seed, n=N):
    """Periodic smooth value noise with cx by cy lattice cells across the tile, in [0, 1]."""
    r = rng(seed)
    lat = r.random((cy, cx))
    x, y = grid(n)
    u, v = x * cx / n, y * cy / n
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    fu, fv = u - i, v - j
    fu = fu * fu * fu * (fu * (fu * 6 - 15) + 10)
    fv = fv * fv * fv * (fv * (fv * 6 - 15) + 10)
    a = lat[j % cy, i % cx]
    b = lat[j % cy, (i + 1) % cx]
    c = lat[(j + 1) % cy, i % cx]
    d = lat[(j + 1) % cy, (i + 1) % cx]
    return (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv


def fbm(cx, cy, seed, octaves=3, n=N, gain=0.5):
    t = np.zeros((n, n))
    amp = norm = 0
    amp = 1.0
    for o in range(octaves):
        if cx * 2 ** o > n or cy * 2 ** o > n:
            break
        t += amp * vnoise(cx * 2 ** o, cy * 2 ** o, f'{seed}/{o}', n)
        norm += amp
        amp *= gain
    t /= norm
    lo, hi = t.min(), t.max()
    return (t - lo) / (hi - lo + 1e-9)


def white(seed, n=N):
    return rng(seed).random((n, n))


def worley(count, seed, n=N, stretch=(1, 1)):
    """Periodic cellular noise. Returns nearest distance, second distance, cell id and per-pixel offsets."""
    r = rng(seed)
    side = max(1, int(round(count ** 0.5)))
    pts = []
    for a in range(side):
        for b in range(side):
            pts.append(((a + 0.5 + (r.random() - 0.5) * 0.85) * n / side, (b + 0.5 + (r.random() - 0.5) * 0.85) * n / side))
    pts = np.array(pts)
    x, y = grid(n)
    d = []
    for px, py in pts:
        dx = (x + 0.5 - px + n / 2) % n - n / 2
        dy = (y + 0.5 - py + n / 2) % n - n / 2
        d.append(np.hypot(dx * stretch[0], dy * stretch[1]))
    d = np.array(d)
    o = np.argsort(d, axis=0)
    f1 = np.take_along_axis(d, o[:1], 0)[0]
    f2 = np.take_along_axis(d, o[1:2], 0)[0] if len(pts) > 1 else f1 + 9
    return f1, f2, o[0]


def blur(a, k=1):
    for _ in range(k):
        a = (a * 4 + np.roll(a, 1, 0) * 2 + np.roll(a, -1, 0) * 2 + np.roll(a, 1, 1) * 2 + np.roll(a, -1, 1) * 2
             + np.roll(np.roll(a, 1, 0), 1, 1) + np.roll(np.roll(a, 1, 0), -1, 1)
             + np.roll(np.roll(a, -1, 0), 1, 1) + np.roll(np.roll(a, -1, 0), -1, 1)) / 16
    return a


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def ramp(t, colors, steps=0):
    """Maps [0, 1] through a list of colours, dark to light."""
    t = np.clip(t, 0, 1)
    if steps:
        t = np.round(t * steps) / steps
    c = np.array([hexrgb(h) for h in colors])
    p = t * (len(c) - 1)
    i = np.clip(np.floor(p).astype(int), 0, len(c) - 2)
    f = (p - i)[..., None]
    return c[i] * (1 - f) + c[i + 1] * f


def tones(mid, spread=0.34, n=5):
    """Builds a hue-shifted ramp around one colour: cool, saturated shadows and warm, light highlights."""
    m = hexrgb(mid)
    out = []
    for k in np.linspace(-1, 1, n):
        if k < 0:
            c = m * (1 + k * spread * 1.35) + np.array([-0.012, -0.006, 0.035]) * -k
        else:
            c = m + (np.array([1.0, 0.985, 0.90]) - m) * k * spread * 0.62
        out.append(np.clip(c, 0, 1))
    return out


# ---------------------------------------------------------------- texture container

class Tex:
    def __init__(self, n=N, h=None):
        self.n = n
        self.h = np.zeros((n, n)) if h is None else h
        self.rgb = np.ones((n, n, 3)) * 0.5
        self.a = np.ones((n, n))
        self.rough = np.full((n, n), 0.85)
        self.metal = np.zeros((n, n))
        self.glow = np.zeros((n, n))
        self.sss = 0.0
        self.shade = 0.55
        self.steps = 0
        self.bump = 1.0

    def copy(self):
        t = Tex(self.n, self.h.copy())
        for k in ('rgb', 'a', 'rough', 'metal', 'glow'):
            setattr(t, k, getattr(self, k).copy())
        t.sss, t.shade, t.bump = self.sss, self.shade, self.bump
        return t

    def tint(self, mask, color, amount=1.0):
        m = (mask * amount)[..., None]
        self.rgb = self.rgb * (1 - m) + hexrgb(color) * m
        return self

    def mul(self, mask, factor):
        self.rgb = self.rgb * (1 + (factor - 1) * mask)[..., None]
        return self

    def relief(self):
        h = self.h
        gx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * 0.5
        gy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * 0.5
        light = -(gx + gy)  # raised edges facing up-left are lit
        cavity = h - blur(h, 3)
        return np.clip(light * 1.5 + cavity * 0.9, -0.5, 0.5)

    def albedo(self):
        s = self.relief() * self.shade
        c = self.rgb
        warm = np.array([1.0, 0.97, 0.86])
        cool = np.array([-0.02, -0.01, 0.05])
        lit = c + (warm - c) * np.clip(s, 0, 1)[..., None]
        dark = c * (1 + np.clip(s, -1, 0) * 1.25)[..., None] + cool * np.clip(-s, 0, 1)[..., None]
        return np.clip(np.where((s > 0)[..., None], lit, dark), 0, 1)

    def image(self):
        rgb = self.albedo()
        q = 40
        rgb = np.round(rgb * q) / q
        out = np.dstack([rgb, self.a])
        return Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')

    def normal(self):
        h = self.h * self.bump
        gx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * 1.6
        gy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * 1.6
        l = np.sqrt(gx * gx + gy * gy + 1)
        ao = np.clip(1 + (self.h - blur(self.h, 3)) * 1.6, 0.35, 1)
        depth = np.clip(0.75 + 0.25 * (self.h - self.h.max()) / (np.ptp(self.h) + 1e-6), 0.02, 1)
        out = np.dstack([gx / l * 0.5 + 0.5, gy / l * 0.5 + 0.5, ao, depth])
        return Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')

    def specular(self):
        smoothness = 1 - np.sqrt(np.clip(self.rough, 0, 1))
        f0 = np.where(self.metal > 0.5, 230 / 255, 10 / 255)
        poro = np.full((self.n, self.n), (65 + self.sss * 190) / 255 if self.sss > 0 else 0.12)
        emis = np.where(self.glow > 0, np.clip(self.glow, 0, 1) * 254 / 255, 1.0)
        out = np.dstack([smoothness, f0, poro, emis])
        return Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')


# ---------------------------------------------------------------- layout helpers

def bond(rows, cols, offset=0.5, gap=1.0, n=N, seed=0, wobble=0.0, vary=0.0):
    """Masonry layout. Returns (edge distance in px, unit id, local u, local v)."""
    r = rng(f'bond{seed}')
    x, y = grid(n)
    if wobble:
        x = x + (fbm(4, 4, f'{seed}wx', 2, n) - 0.5) * wobble
        y = y + (fbm(4, 4, f'{seed}wy', 2, n) - 0.5) * wobble
    rh = n / rows
    row = np.floor(y / rh).astype(int) % rows
    fy = (y % rh)
    cw = n / cols
    if vary:
        edges = []
        for i in range(rows):
            e = (np.arange(cols) + (r.random(cols) - 0.5) * vary) * cw + (offset * cw if i % 2 else 0)
            edges.append(np.sort(e % n))
        uid = np.zeros((n, n), int)
        left = np.zeros((n, n))
        width = np.ones((n, n))
        for i in range(rows):
            e = edges[i]
            m = row == i
            xs = x[m] % n
            k = (np.searchsorted(e, xs, side='right') - 1) % cols
            lx = (xs - e[k]) % n
            w = (e[(k + 1) % cols] - e[k]) % n
            w = np.where(w == 0, n, w)
            uid[m] = i * cols + k
            left[m] = lx
            width[m] = w
        fx, w = left, width
    else:
        sx = (x + np.where(row % 2 == 1, offset * cw, 0)) % n
        k = np.floor(sx / cw).astype(int) % cols
        fx = sx % cw
        w = np.full((n, n), cw)
        uid = row * cols + k
    ex = np.minimum(fx, w - gap - fx) + 0.5
    ey = np.minimum(fy, rh - gap - fy) + 0.5
    return np.minimum(ex, ey), uid, fx / w, fy / rh


def per_unit(uid, seed, lo=0.0, hi=1.0):
    r = rng(seed)
    v = r.random(int(uid.max()) + 1)
    return lo + (hi - lo) * v[uid]


def paste(dst, src, x, y):
    n = dst.n
    for f in ('rgb', 'h', 'a', 'rough', 'metal', 'glow'):
        d, s = getattr(dst, f), getattr(src, f)
        d[y:y + src.n, x:x + src.n] = s
    return n
