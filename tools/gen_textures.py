#!/usr/bin/env python3
"""Paints every FULL STOP texture procedurally.   usage: python3 tools/gen_textures.py   (numpy, pillow, scipy)"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ndi

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
TEX = os.path.join(ROOT, "src/client/resources/assets/fullstop/textures")
rng = np.random.default_rng(7)

INK = np.array([14, 18, 40]) / 255
INK_HI = np.array([38, 48, 92]) / 255
IVORY = np.array([244, 240, 228]) / 255
TEAL = np.array([61, 245, 224]) / 255
VIOLET = np.array([138, 92, 255]) / 255


def save(name, a):
    p = os.path.join(TEX, name)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), "RGBA").save(p, optimize=True)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def fbm(n, octaves=5, base=4, seed=0, tile=True):
    r = np.random.default_rng(seed)
    out = np.zeros((n, n))
    amp = 1
    for o in range(octaves):
        c = min(base * 2 ** o, n)
        g = r.random((c, c))
        g = np.pad(g, 2, mode="wrap" if tile else "edge")
        z = ndi.zoom(g, n / c, order=3, mode="grid-wrap", grid_mode=True)
        k = int(round(2 * n / c))
        out += amp * z[k:k + n, k:k + n]
        amp *= .5
    out -= out.min()
    return out / out.max()


# ================================================================= hero suit
Q = 4  # texture pixels per skin pixel


class Skin:
    def __init__(self):
        self.c = np.zeros((64 * Q, 64 * Q, 4))
        self.g = np.zeros((64 * Q, 64 * Q, 4))

    def face(self, x, y, w, h, fn):
        v, u = np.mgrid[0:h * Q, 0:w * Q]
        u, v = (u + .5) / Q, (v + .5) / Q
        rgb, a, glow = fn(u, v, w, h)
        s = np.s_[y * Q:(y + h) * Q, x * Q:(x + w) * Q]
        self.c[s][..., :3], self.c[s][..., 3] = rgb, a
        self.g[s] = glow


def blank(u): return np.zeros(u.shape + (4,))


def cloth(u, v, seed=0, tone=0.0):
    """ink-dark weave with soft vertical shading"""
    r = np.random.default_rng(seed + int(u.size))
    weave = .5 + .5 * np.sin(u * np.pi * 2 * 2) * np.sin(v * np.pi * 2 * 2)
    n = ndi.gaussian_filter(r.random(u.shape), .8)
    k = .22 + .16 * weave + .22 * (n - .5) + tone
    return INK[None, None] * (1 - k[..., None]) + INK_HI[None, None] * k[..., None]


def lay(rgb, col, m):
    m = np.clip(m, 0, 1)[..., None]
    return rgb * (1 - m) + np.asarray(col) * m


def glow_of(col, m):
    g = np.zeros(m.shape + (4,))
    g[..., :3] = col
    g[..., 3] = np.clip(m, 0, 1)
    return g


def line(d, w): return 1 - smooth(w * .5, w * .5 + .22, np.abs(d))


def bevel(rgb, u, v, w, h, amt=.35):
    e = np.minimum(np.minimum(u, w - u), np.minimum(v, h - v))
    return rgb * (1 - amt * (1 - smooth(0, .9, e)))[..., None]


def torso_front(u, v, w, h):
    rgb = cloth(u, v, 1)
    x = u - w / 2
    for cx, cy, rx, ry, a in [(-1.9, 2.7, 1.7, 1.5, .5), (1.9, 2.7, 1.7, 1.5, .5), (-.95, 6.1, .85, .7, .4), (.95, 6.1, .85, .7, .4), (-.95, 7.7, .85, .7, .4),
                              (.95, 7.7, .85, .7, .4), (-.95, 9.2, .8, .6, .3), (.95, 9.2, .8, .6, .3)]:
        r = np.hypot((x - cx) / rx, (v - cy) / ry)
        rgb = lay(rgb, INK_HI * 1.45, a * np.exp(-r ** 2 * 1.6))
        rgb = lay(rgb, INK * .4, .5 * np.exp(-((r - 1.15) / .16) ** 2) * (v > cy))
    r = np.hypot(x, v - 3.1)
    dot = 1 - smooth(1.12, 1.3, r)
    halo = line(r - 1.72, .24)
    seam = line(np.abs(x) - (1.75 + np.maximum(0, 3.1 - v) * .75), .2) * (v < 3.1) * (v > .1)
    seam = np.maximum(seam, line(np.abs(x) - (3.3 - (v - 4.6) * .22), .18) * (v > 4.6) * (v < 10.4))
    rgb = lay(rgb, IVORY * (1 - .12 * r[..., None]), dot)
    m = np.maximum(halo, seam)
    rgb = lay(rgb, TEAL * .8, m)
    belt = smooth(10.3, 10.4, v)
    rgb = lay(rgb, INK * .55, belt)
    dots = np.zeros_like(u)
    for cx in (-1.5, 0, 1.5): dots = np.maximum(dots, 1 - smooth(.34, .48, np.hypot(x - cx, v - 11.15)))
    rgb = lay(rgb, IVORY, dots)
    return bevel(rgb, u, v, w, h, .22), 1.0, glow_of(TEAL, m) + 0


def torso_back(u, v, w, h):
    rgb = cloth(u, v, 2)
    x = u - w / 2
    rgb = lay(rgb, INK * .45, .6 * np.exp(-(x / .4) ** 2) * (v > 1.5) * (v < 10))
    for s in (-1, 1):
        r = np.hypot((x - s * 2) / 1.6, (v - 3.6) / 2.3)
        rgb = lay(rgb, INK_HI * 1.35, .45 * np.exp(-r ** 2 * 1.5))
    m = line(np.abs(x) - (.5 + np.abs(v - 5) * .35), .18) * (v > .3) * (v < 10.2)
    rgb = lay(rgb, TEAL * .8, m)
    rgb = lay(rgb, INK * .55, smooth(10.3, 10.4, v))
    return bevel(rgb, u, v, w, h, .22), 1.0, glow_of(TEAL, m)


def torso_side(u, v, w, h):
    rgb = cloth(u, v, 3, -.05)
    rib = .5 + .5 * np.sin(v * 3.6 + u * .8)
    rgb = lay(rgb, INK * .5, .35 * rib * (v > 2.5) * (v < 9.8))
    rgb = lay(rgb, INK * .55, smooth(10.3, 10.4, v))
    return bevel(rgb, u, v, w, h, .25), 1.0, blank(u)


def plain(tone=0.0, seed=9):
    def f(u, v, w, h): return bevel(cloth(u, v, seed, tone), u, v, w, h, .2), 1.0, blank(u)
    return f


def arm(side):
    def f(u, v, w, h):
        rgb = cloth(u, v, 11 + len(side))
        x = u - w / 2
        rgb = lay(rgb, INK_HI * 1.4, .45 * np.exp(-((x / 1.3) ** 2 + ((v - 3.6) / 1.7) ** 2)))
        rgb = lay(rgb, INK * .4, .5 * np.exp(-((v - 5.7) / .25) ** 2))
        m = np.zeros_like(u)
        if side == "outer":
            m = line(x, .22) * (v < 7.2)
        gl = smooth(7.1, 7.25, v)
        plate = IVORY * (.94 - .22 * smooth(7.2, 12, v))[..., None]
        rgb = lay(rgb, plate, gl)
        rgb = lay(rgb, INK * .8, gl * line(v - 9.7, .16))
        if side in ("outer", "front"):
            for k in range(4):
                c = (k + .5) * w / 4
                rgb = lay(rgb, INK_HI, .55 * gl * line(u - (k + 1) * w / 4, .1) * (v > 10.2))
        cuff = line(v - 7.35, .3)
        m = np.maximum(m, cuff)
        rgb = lay(rgb, TEAL * .85, m)
        return bevel(rgb, u, v, w, h, .18), 1.0, glow_of(TEAL, m)
    return f


def fist(u, v, w, h):
    rgb = np.ones(u.shape + (3,)) * IVORY * .86
    m = np.zeros_like(u)
    for k in range(4):
        r = np.hypot(u - (k + .5) * w / 4, (v - h * .42) * .8)
        rgb = lay(rgb, IVORY, 1 - smooth(.28, .46, r))
        rgb = lay(rgb, INK_HI, .7 * line(u - (k + 1) * w / 4, .1))
    r = np.hypot(u - w / 2, v - h * .82)
    m = 1 - smooth(.3, .42, r)
    rgb = lay(rgb, TEAL, m)
    return bevel(rgb, u, v, w, h, .3), 1.0, glow_of(TEAL, m)


def leg(side):
    def f(u, v, w, h):
        rgb = cloth(u, v, 21 + len(side))
        x = u - w / 2
        rgb = lay(rgb, INK_HI * 1.35, .42 * np.exp(-((x / 1.3) ** 2 + ((v - 2.8) / 2.2) ** 2)))
        if side == "front":
            r = np.hypot(x, (v - 6.1) * 1.1)
            rgb = lay(rgb, INK_HI * 1.6, .7 * (1 - smooth(.9, 1.1, r)))
            rgb = lay(rgb, INK * .4, .7 * line(r - 1.15, .2))
        m = line(x + (v - 4) * .12, .2) * (v < 8) if side == "outer" else np.zeros_like(u)
        boot = smooth(8.0, 8.1, v)
        rgb = lay(rgb, INK * .5 + INK_HI * .16, boot)
        cuff = line(v - 8.2, .26)
        m = np.maximum(m, cuff)
        rgb = lay(rgb, IVORY * .92, smooth(11.1, 11.2, v))
        rgb = lay(rgb, TEAL * .85, m)
        return bevel(rgb, u, v, w, h, .18), 1.0, glow_of(TEAL, m)
    return f


def mask_front(u, v, w, h):
    """a blank ivory page for a face, two slashes of light, one full stop"""
    x = u - w / 2
    rgb = np.ones(u.shape + (3,)) * IVORY * (1.0 - .1 * np.abs(x) / 4 - .1 * smooth(5, 8, v))[..., None]
    hood = np.maximum(smooth(3.35, 3.55, np.abs(x)), 1 - smooth(.75, .95, v))
    hood = np.maximum(hood, smooth(7.35, 7.5, v + .0 * x))
    eye = np.zeros_like(u)
    for s in (-1, 1):
        t = (x * s - .75) / 2.15
        d = v - (4.35 - .75 * t)
        eye = np.maximum(eye, (1 - smooth(.26 + .22 * t, .36 + .24 * t, np.abs(d))) * (t > 0) * (t < 1))
    socket = ndi.gaussian_filter(eye, 2.2)
    rgb = lay(rgb, INK * .9, np.clip(socket * 1.9, 0, .85))
    rgb = lay(rgb, INK_HI * .8, .28 * line(x, .12) * (v > 5.2))
    dot = 1 - smooth(.34, .48, np.hypot(x - 1.55, v - 6.05))
    rgb = lay(rgb, INK * .5, dot)
    rgb = lay(rgb, cloth(u, v, 31), hood)
    rgb = lay(rgb, [.85, 1, .98], eye)
    return rgb, 1.0, glow_of(np.array([.75, 1, .96]), eye * (1 - hood))


def hood(seed, ridge=False):
    def f(u, v, w, h):
        rgb = cloth(u, v, seed)
        m = line(u - w / 2, .22) if ridge else np.zeros_like(u)
        rgb = lay(rgb, TEAL * .8, m)
        return bevel(rgb, u, v, w, h, .25), 1.0, glow_of(TEAL, m)
    return f


def hat_front(u, v, w, h):
    x = u - w / 2
    rgb = cloth(u, v, 41, .04)
    a = np.maximum(smooth(3.45, 3.6, np.abs(x) + .25 * smooth(4, 8, v)), 1 - smooth(1.0 + .35 * (np.abs(x) / 4), 1.15 + .35 * (np.abs(x) / 4), v))
    return rgb, (a > .5) * 1.0, blank(u)


def cut(fn, keep):
    """overlay version of a face: only keep where keep(v) is true"""
    def f(u, v, w, h):
        rgb, a, g = fn(u, v, w, h)
        k = keep(u, v) * 1.0
        g = g.copy()
        g[..., 3] *= k
        return rgb, a * k, g
    return f


def box(s, x, y, w, h, d, fr, bk, rt, lf, top, bot):
    s.face(x + d, y, w, d, top)
    s.face(x + d + w, y, w, d, bot)
    s.face(x, y + d, d, h, rt)
    s.face(x + d, y + d, w, h, fr)
    s.face(x + d + w, y + d, d, h, lf)
    s.face(x + 2 * d + w, y + d, w, h, bk)


def suit(slim):
    s = Skin()
    aw = 3 if slim else 4
    box(s, 0, 0, 8, 8, 8, mask_front, hood(32), hood(33), hood(34), hood(35, True), hood(36))
    box(s, 32, 0, 8, 8, 8, hat_front, hood(37), hood(38), hood(39), hood(40, True), lambda u, v, w, h: (cloth(u, v), 0.0, blank(u)))
    box(s, 16, 16, 8, 12, 4, torso_front, torso_back, torso_side, torso_side, plain(.08), plain(-.1))
    # jacket layer: only the belt stands proud
    belt = lambda u, v: v > 10.35
    box(s, 16, 32, 8, 12, 4, cut(torso_front, belt), cut(torso_back, belt), cut(torso_side, belt), cut(torso_side, belt), cut(plain(), lambda u, v: v < -1), cut(plain(), lambda u, v: v > -1))
    glove = lambda u, v: (v > 7.1) | (v < 1.6)
    for bx, by, ox, oy in [(40, 16, 40, 32), (32, 48, 48, 48)]:
        outer_first = bx == 40
        o, i = arm("outer"), arm("inner")
        box(s, bx, by, aw, 12, 4, arm("front"), arm("back"), o if outer_first else i, i if outer_first else o, plain(.1), fist)
        box(s, ox, oy, aw, 12, 4, cut(arm("front"), glove), cut(arm("back"), glove), cut(o if outer_first else i, glove), cut(i if outer_first else o, glove), plain(.14), fist)
    boot = lambda u, v: v > 8.05
    for bx, by, ox, oy, first in [(0, 16, 0, 32, True), (16, 48, 0, 48, False)]:
        o, i = leg("outer"), leg("inner")
        box(s, bx, by, 4, 12, 4, leg("front"), leg("back"), o if first else i, i if first else o, plain(), plain(-.2))
        box(s, ox, oy, 4, 12, 4, cut(leg("front"), boot), cut(leg("back"), boot), cut(o if first else i, boot), cut(i if first else o, boot), cut(plain(), lambda u, v: v < -1), plain(-.2))
    return s


def scarf():
    h, w = 256, 64
    v, u = np.mgrid[0:h, 0:w]
    u, v = (u + .5) / w, (v + .5) / h
    n = fbm(256, 5, 6, 3)[:, :64]
    k = .55 + .3 * np.sin(u * 9 + n * 5) + .25 * n
    rgb = (VIOLET * .36)[None, None] * (1 - k[..., None]) + (VIOLET * .92)[None, None] * k[..., None]
    rgb = lay(rgb, IVORY * .92, 1 - smooth(.055, .075, np.abs(u - .5) * 0 + np.minimum(u, 1 - u)))
    for i in range(3):
        r = np.hypot((u - .5) * .25 * 4, (v - (.70 + i * .085)) * 4)
        rgb = lay(rgb, IVORY, 1 - smooth(.115, .135, r))
    fray = .955 + .035 * np.sin(u * 40) * n
    a = (v < fray) * 1.0
    save("entity/hero/scarf.png", np.dstack([rgb, a]))


# =================================================================== vfx atlas
C = 256


def cell_uv():
    v, u = np.mgrid[0:C, 0:C]
    x, y = (u + .5) / C * 2 - 1, (v + .5) / C * 2 - 1
    return x, y, np.hypot(x, y), np.arctan2(y, x)


def atlas():
    A = np.zeros((C * 4, C * 4, 4))
    x, y, r, th = cell_uv()

    def put(i, lum, a):
        s = np.s_[(i // 4) * C:(i // 4 + 1) * C, (i % 4) * C:(i % 4 + 1) * C]
        A[s][..., :3] = np.clip(lum, 0, 1)[..., None]
        A[s][..., 3] = np.clip(a, 0, 1)

    one = np.ones_like(r)
    edge = 1 - smooth(.86, .985, np.maximum(np.abs(x), np.abs(y)))
    put(0, one, (np.exp(-r ** 2 * 5.5) - .004) * edge)                                            # 0 glow
    flare = np.exp(-np.abs(y) * 46) * np.exp(-np.abs(x) * 3.4) + np.exp(-np.abs(x) * 46) * np.exp(-np.abs(y) * 3.4)
    put(1, one, (flare + np.exp(-r ** 2 * 60) + .35 * np.exp(-r ** 2 * 9)) * edge)                # 1 star
    put(2, one, np.exp(-(y * 7) ** 2) * smooth(-1, .2, x) * (1 - smooth(.55, .97, x)) * edge)     # 2 streak
    put(3, one, (np.exp(-((r - .82) / .035) ** 2) + .35 * np.exp(-((r - .74) / .11) ** 2) * (r < .82)) * edge)  # 3 ring
    for k in range(4):                                                                            # 4-7 smoke
        n = fbm(C, 6, 3, 50 + k, False)
        warp = fbm(C, 4, 4, 80 + k, False)
        d = r + (warp - .5) * .75
        dens = (1 - smooth(.18, .82, d)) * (.45 + .75 * n)
        gy, gx = np.gradient(ndi.gaussian_filter(dens, 3))
        light = .74 + 9 * (-gy * .8 - gx * .5)
        put(4 + k, light, dens ** 1.15 * 1.25 * edge)
    n = fbm(C, 6, 8, 99)
    rays = fbm(C, 5, 24, 98)[C // 2][((th / np.pi + 1) * .5 * (C - 1)).astype(int)]
    band = np.exp(-((r - .80) / .055) ** 2) + .55 * smooth(.25, .8, r) * (1 - smooth(.8, .84, r)) * (.25 + 1.1 * rays ** 2)
    put(8, one, band * (.65 + .6 * n) * edge)                                                     # 8 shock ring
    for k in range(2):                                                                            # 9-10 ink splats
        rr = np.random.default_rng(300 + k)
        f = np.zeros_like(r)
        prof = .32 + .1 * np.sin(th * 5 + k) + .12 * fbm(C, 5, 12, 301 + k)[C // 2][((th / np.pi + 1) * .5 * (C - 1)).astype(int)]
        f = np.maximum(f, 1 - smooth(prof, prof + .03, r))
        for _ in range(34):
            a, q = rr.uniform(-np.pi, np.pi), rr.uniform(.3, .86)
            s = rr.uniform(.012, .055) * (1.2 - q * .7)
            cx, cy = np.cos(a) * q, np.sin(a) * q
            al = (x - cx) * np.cos(a) + (y - cy) * np.sin(a)
            pe = -(x - cx) * np.sin(a) + (y - cy) * np.cos(a)
            f = np.maximum(f, 1 - smooth(1, 1.35, np.hypot(al / (s * 2.4), pe / s)))
        put(9 + k, one, f * edge)
    wind = fbm(C, 5, 4, 120)
    lines = ndi.gaussian_filter1d(np.random.default_rng(5).random((C, C)), 40, axis=0, mode="wrap")
    lines = ndi.gaussian_filter1d(lines, 1.1, axis=1, mode="wrap")
    lines = (lines - lines.min()) / np.ptp(lines)
    put(11, one, smooth(.45, .85, lines) * (.4 + .8 * wind) * (1 - smooth(.7, .99, np.abs(y))))   # 11 wind streaks (u tiles)
    d = np.abs(x) * .9 + np.abs(y) * 1.1 + .2 * fbm(C, 4, 6, 140, False)
    put(12, .55 + .45 * fbm(C, 5, 8, 141, False), 1 - smooth(.6, .66, d))                         # 12 grit
    put(13, one, np.maximum(1 - smooth(.70, .73, r), .5 * np.exp(-((r - .7) / .1) ** 2)) * edge)   # 13 the full stop
    e = np.abs(fbm(C, 6, 4, 150) - .5) * 2
    put(14, one, np.exp(-e * 9) * 1.15)                                                           # 14 plasma veins (tiles)
    put(15, one, one)                                                                             # 15 solid
    save("vfx/atlas.png", A)


def cracks(name="cracks", n=512, spokes=13, width=1.0, seed=12):
    ss = 2
    k = n / 512
    im = Image.new("L", (n * ss, n * ss), 0)
    d = ImageDraw.Draw(im)
    r = np.random.default_rng(seed)

    def branch(px, py, a, ln, w, depth):
        while ln > 0 and w > .5 * k * width:
            st = r.uniform(10, 26) * ss * (k if width == 1 else 1)
            a += r.normal(0, .28)
            qx, qy = px + np.cos(a) * st, py + np.sin(a) * st
            d.line([px, py, qx, qy], fill=255, width=max(1, int(w * ss)))
            if depth < 3 and r.random() < .3:
                branch(qx, qy, a + r.choice([-1, 1]) * r.uniform(.4, 1.0), ln * .5, w * .6, depth + 1)
            px, py, ln, w = qx, qy, ln - st, w * (.9 if width == 1 else .965)
    for i in range(spokes):
        branch(n * ss / 2, n * ss / 2, i / spokes * 2 * np.pi + r.uniform(-.2, .2), r.uniform(150, 235) * ss * k, r.uniform(5, 8) * k * width, 0)
    c = np.asarray(im.resize((n, n), Image.LANCZOS)) / 255
    v, u = np.mgrid[0:n, 0:n]
    rad = np.hypot(u - n / 2, v - n / 2) / (n / 2)
    fade = 1 - smooth(.8, .98, rad)
    c = c * fade
    g = ndi.gaussian_filter(c, 5) * 1.6
    # r = hard crack, g = soft glow. shader-free: two textures
    save(f"vfx/{name}.png", np.dstack([np.zeros((n, n, 3)) + .02, np.clip(c + ndi.gaussian_filter(c, 2) * .5 + .35 * width ** 2 * np.exp(-rad ** 2 * 14), 0, 1)]))
    save(f"vfx/{name}_glow.png", np.dstack([np.ones((n, n, 3)), np.clip(c * .9 + g * .55, 0, 1) * (1 - smooth(.55, .95, rad))]))


# ======================================================================= boss
def boss():
    """The Run-On: slabs of wet slate, scribbled over by a sentence that never ends."""
    n = 256
    base = fbm(n, 6, 4, 200)
    fine = fbm(n, 4, 32, 201)
    lum = .10 + .16 * base + .10 * (fine - .5)
    strata = .5 + .5 * np.sin(np.mgrid[0:n, 0:n][0] * .39 + base * 9)
    lum *= .8 + .35 * strata
    rgb = np.dstack([lum * .92, lum * .96, lum * 1.35])
    vein = np.exp(-np.abs(fbm(n, 5, 6, 203) - .5) * 60)
    r = np.random.default_rng(8)
    im = Image.new("L", (n * 3, n * 3), 0)
    d = ImageDraw.Draw(im)
    for row in range(26):       # looping, meaningless cursive
        y0 = row * 30 + 12
        t = np.arange(0, 100, .12)
        amp = r.uniform(4, 8)
        px = t * 8 + 6 * np.sin(t * 2.2 + row)
        py = y0 + amp * np.sin(t * 2.2 + 1.3 + row) * (.6 + .4 * np.sin(t * .37 + row))
        gate = np.sin(t * .45 + row * 1.7) > -.55
        for i in range(len(t) - 1):
            if gate[i]: d.line([px[i], py[i], px[i + 1], py[i + 1]], fill=255, width=2)
    script = np.asarray(im.resize((n, n), Image.LANCZOS)) / 255
    glow = np.clip(script * .85 * smooth(.35, .6, fbm(n, 3, 5, 205)) + vein * .55, 0, 1)
    rgb = rgb * (1 - .5 * script[..., None]) + (VIOLET * .8) * (glow * .6)[..., None]
    a = np.ones((n, n))
    # ivory quills live in the bottom-right 64x64
    v, u = np.mgrid[0:64, 0:64] / 64
    q = IVORY * (.95 - .55 * v[..., None]) * (.86 + .14 * np.sin(u * 60 + v * 9))[..., None]
    rgb[192:, 192:] = q
    glow[192:, 192:] = 0
    # eye: bottom-left 64x64, a spiral
    x, y = u * 2 - 1, v * 2 - 1
    rr, th = np.hypot(x, y), np.arctan2(y, x)
    sp = smooth(-.1, .35, np.cos(th * 1 - rr * 19)) * (1 - smooth(.86, .95, rr))
    sp = np.maximum(sp, 1 - smooth(.1, .16, rr))
    rgb[192:, :64] = INK * .35 + sp[..., None] * (VIOLET * .5 + .5)
    glow[192:, :64] = sp
    save("entity/run_on/run_on.png", np.dstack([rgb, a]))
    gc = np.dstack([np.ones((n, n, 3)) * (VIOLET * .75 + .25), glow])
    save("entity/run_on/run_on_glow.png", gc)


# ======================================================================== gui
def disc(x, y, r, s=.02): return 1 - smooth(r - s, r + s, np.hypot(x, y))


def capsule(x, y, x0, y0, x1, y1, r0, r1=None, s=.02):
    r1 = r0 if r1 is None else r1
    dx, dy = x1 - x0, y1 - y0
    t = np.clip(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy), 0, 1)
    return 1 - smooth(-s, s, np.hypot(x - x0 - t * dx, y - y0 - t * dy) - (r0 + (r1 - r0) * t))


def glyphs():
    n = 128
    v, u = np.mgrid[0:n, 0:n]
    x, y = (u + .5) / n * 2 - 1, (v + .5) / n * 2 - 1
    comma = np.maximum(disc(x, y + .12, .3), capsule(x, y, .17, 0, -.16, .62, .15, .02))
    G = {
        "period": disc(x, y, .42),
        "ellipsis": np.maximum.reduce([disc(x + .58, y, .2), disc(x, y, .2), disc(x - .58, y, .2)]),
        "em_dash": capsule(x, y, -.72, 0, .72, 0, .13),
        "comma": comma,
        "exclamation": np.maximum(capsule(x, y, 0, -.72, 0, .2, .19, .09), disc(x, y - .62, .18)),
        "end_of_story": np.maximum.reduce([disc(x, y, .3), 1 - smooth(.0, .02, np.abs(np.hypot(x, y) - .56) - .05), 1 - smooth(.0, .02, np.abs(np.hypot(x, y) - .82) - .035)]),
    }
    for k, a in G.items(): save(f"gui/glyph/{k}.png", np.dstack([np.ones((n, n, 3)), a]))
    # charge ring drawn as 32 frames in one strip-sheet (8x4)
    f = 64
    sheet = np.zeros((4 * f, 8 * f, 4))
    v, u = np.mgrid[0:f, 0:f]
    x, y = (u + .5) / f * 2 - 1, (v + .5) / f * 2 - 1
    ang = (np.arctan2(x, -y) / (2 * np.pi)) % 1
    for k in range(32):
        p = (k + 1) / 32
        a = (1 - smooth(.02, .06, np.abs(np.hypot(x, y) - .82) - .07)) * (1 - smooth(p - .004, p + .004, ang) if p < 1 else 1)
        sheet[(k // 8) * f:(k // 8 + 1) * f, (k % 8) * f:(k % 8 + 1) * f] = np.dstack([np.ones((f, f, 3)), a])
    save("gui/ring.png", sheet)
    brush_w, brush_h = 512, 64
    v, u = np.mgrid[0:brush_h, 0:brush_w]
    u, v = u / brush_w, v / brush_h * 2 - 1
    r = np.random.default_rng(4)
    bristle = ndi.gaussian_filter1d(r.random((brush_h, brush_w)), 60, axis=1)
    bristle = (bristle - bristle.min()) / np.ptp(bristle)
    half = .55 * (1 - .35 * u) + .1 * np.sin(u * 7)
    a = (1 - smooth(half - .08, half + .05, np.abs(v + .12 * np.sin(u * 4)))) * smooth(0, .015, u) * (1 - smooth(.55, 1, u + .35 * (bristle - .5)))
    a *= np.where(u > .35, smooth(.25 * (u - .35), .3 + .5 * (u - .35), bristle), 1)
    save("gui/brush.png", np.dstack([np.ones((brush_h, brush_w, 3)), a]))


def items():
    def px(n, ss=8):
        v, u = np.mgrid[0:n * ss, 0:n * ss]
        return (u + .5) / (n * ss) * 2 - 1, (v + .5) / (n * ss) * 2 - 1

    def down(a, n, ss=8):
        pre = a.copy()
        pre[..., :3] *= pre[..., 3:]
        s = pre.reshape(n, ss, n, ss, 4).mean((1, 3))
        s[..., :3] /= np.maximum(s[..., 3:], 1e-4)
        s[..., 3] = (s[..., 3] > .45)
        return s
    n = 32
    x, y = px(n)
    r = np.hypot(x, y)
    # sigil: an ivory seal holding a drop of absolute black
    rgb = np.ones(x.shape + (3,)) * IVORY * (.92 - .25 * (x + y) / 2)[..., None]
    a = disc(x, y, .84, .01)
    rgb = lay(rgb, INK_HI * 1.2, 1 - smooth(.0, .02, np.abs(r - .8) - .05))
    rgb = lay(rgb, TEAL, 1 - smooth(.0, .02, np.abs(r - .6) - .045))
    rgb = lay(rgb, INK * .5, disc(x, y, .42, .01))
    rgb = lay(rgb, [1, 1, 1], disc(x + .15, y + .15, .07, .01))
    save("item/sigil.png", down(np.dstack([rgb, a]), n))
    # unfinished sentence: a torn page, script running off the edge
    c, s = np.cos(-.22), np.sin(-.22)
    X, Y = x * c - y * s, x * s + y * c
    torn = .66 + .07 * np.sign(np.sin(Y * 19)) * np.abs(np.sin(Y * 11))
    a = ((X > -.62) & (X < torn) & (np.abs(Y) < .8)) * 1.0
    rgb = np.ones(x.shape + (3,)) * IVORY * (.95 - .12 * (X + Y) / 2)[..., None]
    for k in range(6):
        ly = -.58 + k * .22
        rgb = lay(rgb, INK, (np.abs(Y - ly - .035 * np.sin(X * 24 + k)) < .045) * (X > -.48) * 1.0)
    rgb = lay(rgb, VIOLET, ((np.abs(Y - .52 - .05 * np.sin(X * 20)) < .055) & (X > -.1)) * 1.0)
    save("item/unfinished_sentence.png", down(np.dstack([rgb, a]), n))
    # egg
    egg = np.hypot(x / (.62 + .1 * y), (y - .08) / .8)
    a = (egg < 1) * 1.0
    k = fbm(256, 5, 6, 77)
    rgb = INK[None, None] * 1.6 + INK_HI * (.5 - .5 * (x + y) / 2)[..., None]
    rgb = lay(rgb, VIOLET, (np.abs(k - .5) < .045) * 1.0)
    save("item/run_on_spawn_egg.png", down(np.dstack([rgb, a]), n))


def icon():
    n = 512
    v, u = np.mgrid[0:n, 0:n]
    x, y = (u + .5) / n * 2 - 1, (v + .5) / n * 2 - 1
    r, th = np.hypot(x, y), np.arctan2(y, x)
    rgb = np.ones((n, n, 3)) * INK * (1.6 - r * .7)[..., None]
    ray = fbm(256, 5, 24, 400)[128][((th / np.pi + 1) * .5 * 255).astype(int)]
    ray = ndi.gaussian_filter(ray, 1)
    rgb = lay(rgb, INK_HI * 1.8, smooth(.45, .8, ray) * smooth(.4, .9, r) * .9)
    rgb = lay(rgb, VIOLET, np.exp(-((r - .74) / .05) ** 2) * (.4 + .6 * ray))
    rgb = lay(rgb, TEAL, np.exp(-((r - .58) / .03) ** 2) + .35 * np.exp(-((r - .55) / .12) ** 2))
    rgb = lay(rgb, IVORY, disc(x, y, .4, .006))
    p = os.path.join(ROOT, "src/main/resources/assets/fullstop/icon.png")
    os.makedirs(os.path.dirname(p), exist_ok=True)
    Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8)).resize((256, 256), Image.LANCZOS).save(p, optimize=True)


if __name__ == "__main__":
    for slim, name in ((False, "wide"), (True, "slim")):
        s = suit(slim)
        save(f"entity/hero/suit_{name}.png", s.c)
        save(f"entity/hero/suit_{name}_glow.png", s.g)
    scarf(); atlas(); cracks(); cracks("cracks_wide", 1024, 17, .36, 31); boss(); glyphs(); items(); icon()
    print("textures written")
