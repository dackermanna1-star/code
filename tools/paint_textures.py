#!/usr/bin/env python3
"""Paints Alice's texture atlas. Region coordinates mirror net.alicemod.client.rig.Atlas.

Run from the repository root:  python3 tools/paint_textures.py
Needs numpy and Pillow.
"""
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path("src/client/resources/assets/alice/textures/entity/alice.png")
D = 8  # texels per model unit
rng = np.random.default_rng(20)
atlas = np.zeros((512, 512, 4), np.float32)


def rgb(code):
    return np.array([int(code[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255


SKIN, SKIN_DARK, SKIN_LIGHT = rgb("FBCFB1"), rgb("E09C7C"), rgb("FFE6D2")
HAIR_DARK, HAIR, HAIR_LIGHT, HAIR_GLOW = rgb("7E2C0E"), rgb("C9541A"), rgb("EE8B3A"), rgb("FFBE70")
CREAM, CREAM_DARK = rgb("F4EAD6"), rgb("CDB998")
TEAL, TEAL_DARK, TEAL_LIGHT = rgb("2F736B"), rgb("1B4A47"), rgb("4B978B")
GOLD, GOLD_DARK, GOLD_LIGHT = rgb("DDAA47"), rgb("9A6A22"), rgb("FFE08A")
LEATHER, LEATHER_DARK, LEATHER_LIGHT = rgb("7A4A2B"), rgb("4A2A18"), rgb("A56C42")
LEGGING, LEGGING_DARK = rgb("4B3D3A"), rgb("2F2526")
PLUM, PLUM_DARK = rgb("8E3F4C"), rgb("5E2632")


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def cells(h, w, size, amount):
    """Blocky value noise: the hand-placed pixel look at a chosen cell size."""
    small = rng.normal(0, 1, (h // size + 1, w // size + 1))
    return np.clip(np.kron(small, np.ones((size, size)))[:h, :w], -2, 2) * amount


def grid(h, w):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    return y + 0.5, x + 0.5


def mix(a, b, t):
    t = np.asarray(t)[..., None]
    return a * (1 - t) + b * t


def put(x, y, color, alpha=None):
    h, w = color.shape[:2]
    atlas[y:y + h, x:x + w, :3] = np.clip(color, 0, 1)
    atlas[y:y + h, x:x + w, 3] = 1 if alpha is None else alpha


def fill(h, w, color):
    return np.broadcast_to(color, (h, w, 3)).copy()


def head():
    h, w = 64, 256
    y, x = grid(h, w)
    face = fill(h, w, SKIN)
    face *= (1 + cells(h, w, 4, 0.008) + cells(h, w, 8, 0.006))[..., None]
    up = 8 - y / D  # model height, 8 at the crown
    face = mix(face, SKIN_DARK, 0.62 * smoothstep(5.3, 7.0, up))          # shade cast by the fringe
    face = mix(face, SKIN_DARK, 0.35 * smoothstep(1.0, -0.2, up))         # under the jaw
    side = np.abs(((x / D - 12 + 16) % 32) - 16)                          # distance from face centre, in units
    face = mix(face, SKIN_DARK, 0.45 * smoothstep(4.2, 8.0, side))        # towards the ears
    fx = x / D - 12                                                       # face x, her left positive
    centre = np.exp(-((fx / 1.5) ** 2 + ((up - 6.0) / 1.4) ** 2))
    face = mix(face, SKIN_LIGHT, 0.25 * centre)
    for s in (-1, 1):
        socket = np.exp(-(((fx - s * 1.95) / 1.5) ** 2 + ((up - 4.9) / 0.95) ** 2) * 1.2)
        face = mix(face, SKIN_DARK, 0.26 * socket)
        cheek = np.exp(-(((fx - s * 2.5) / 0.9) ** 2 + ((up - 2.15) / 0.45) ** 2) * 1.5)
        face = mix(face, SKIN_LIGHT, 0.32 * cheek)
    chin = np.exp(-((fx / 0.8) ** 2 + ((up - 0.45) / 0.3) ** 2) * 1.5)
    face = mix(face, SKIN_LIGHT, 0.3 * chin)
    face = mix(face, SKIN_DARK, 0.35 * np.exp(-((fx / 0.7) ** 2 + ((up - 1.92) / 0.14) ** 2) * 1.5))
    # Freckles over the nose and cheeks.
    spots = [(-3.0, 2.55), (-2.65, 2.15), (-2.3, 2.5), (-1.95, 2.1), (-1.6, 2.42), (-1.15, 2.2), (-0.75, 2.62), (0.7, 2.55),
             (1.1, 2.15), (1.5, 2.45), (1.9, 2.08), (2.25, 2.5), (2.6, 2.2), (3.05, 2.6), (-0.2, 2.72), (0.25, 2.62), (-2.8, 1.75), (2.45, 1.78)]
    for sx, sy in spots:
        size = rng.uniform(0.55, 0.95)
        dist = np.hypot(fx - sx, up - sy) * D
        face = mix(face, rgb("BF7650"), rng.uniform(0.3, 0.5) * smoothstep(size + 0.4, size - 0.4, dist))
    put(0, 0, face)


def cloth(h, w, base, dark, light, folds=0.0, seed_cell=4, noise=0.03):
    y, x = grid(h, w)
    c = fill(h, w, base)
    c *= (1 + cells(h, w, seed_cell, noise) + cells(h, w, 2, noise * 0.35))[..., None]
    if folds:
        wave = np.sin(x * 0.42 + np.sin(y * 0.05) * 1.5) * 0.6 + np.sin(x * 0.19 + 2) * 0.4
        c = mix(c, dark, np.clip(-wave, 0, 1) * folds)
        c = mix(c, light, np.clip(wave, 0, 1) * folds * 0.6)
    return c


def torso():
    h, w = 105, 192
    y, x = grid(h, w)
    up = 12.2 - y / D
    blouse = cloth(h, w, CREAM, CREAM_DARK, rgb("FFFFFF"), folds=0.3, noise=0.015)
    vest = cloth(h, w, TEAL, TEAL_DARK, TEAL_LIGHT, noise=0.03)
    # Model x for each texel, on whichever face it belongs to.
    front = (x >= 32) & (x < 96)
    back = x >= 128
    mx = np.where(front, x / D - 8, np.where(back, 20 - x / D, np.where(x < 32, -4, 4)))
    contour = np.exp(-(((np.abs(mx) - 1.75) / 1.5) ** 2 + ((up - 8.5) / 1.3) ** 2))
    vest = mix(vest, TEAL_LIGHT, 0.3 * contour * front)
    vest = mix(vest, TEAL_DARK, 0.5 * smoothstep(7.4, 5.8, up) * smoothstep(3.6, 5.6, up))
    vest = mix(vest, TEAL_DARK, 0.4 * smoothstep(2.6, 4.0, np.abs(mx)) * (front | back))
    neckline = np.where(front, 11.6 - (2.7 - np.abs(mx)) * 1.65, 11.4)
    neckline = np.where(np.abs(mx) < 0.45, np.minimum(neckline, 2.5), neckline) * front + neckline * ~front
    covered = (up < neckline) & ((np.abs(mx) < 3.35) | (up < 9.2) | (~front & ~back & (up < 9.2)))
    color = np.where(covered[..., None], vest, blouse)
    # Gold piping along the neckline and front opening.
    d = np.abs(up - neckline) * D
    piping = front & (np.abs(mx) >= 0.45) & (np.abs(mx) < 2.9) & (d < 3.0) & (up > 7.5)
    edge = front & (np.abs(np.abs(mx) - 0.56) < 0.13) & (up < 8.2) & (up > 2)
    color = np.where((piping | edge)[..., None], fill(h, w, GOLD) * (0.92 + 0.1 * np.sin(y)[..., None]), color)
    # Shade where the vest sits on the blouse, then criss-cross lacing over the gap.
    lace_y = up % 1.1
    gap = front & (np.abs(mx) < 0.5) & (up < 8.0) & (up > 2.6)
    color = np.where(gap[..., None], color * 0.86, color)
    lace = gap & ((np.abs(lace_y - (mx + 0.5) * 1.1) < 0.16) | (np.abs(lace_y - (0.5 - mx) * 1.1) < 0.16))
    color = np.where(lace[..., None], fill(h, w, LEATHER_DARK), color)
    seam = back & (np.abs(mx) < 0.07)
    color = np.where(seam[..., None], fill(h, w, TEAL_DARK), color)
    # Satchel strap: over her right shoulder, down to the left hip, front and back.
    line = -2.7 + (12.0 - up) * 0.58
    off = mx - line
    strap = (front | back) & (np.abs(off) < 0.52)
    leather = cloth(h, w, LEATHER, LEATHER_DARK, LEATHER_LIGHT, noise=0.05)
    leather = mix(leather, LEATHER_DARK, 0.75 * smoothstep(0.36, 0.5, np.abs(off)))
    stitch = strap & (np.abs(np.abs(off) - 0.3) < 0.055) & ((y % 5) < 3)
    leather = np.where(stitch[..., None], fill(h, w, rgb("D8B07A")), leather)
    shadow = (front | back) & (off > 0.5) & (off < 0.8)
    color = np.where(shadow[..., None], color * 0.82, color)
    color = np.where(strap[..., None], leather, color)
    color *= (1 - 0.3 * smoothstep(3.6, 2.6, up))[..., None]   # occlusion above the belt
    color *= (1 - 0.25 * smoothstep(10.6, 12.2, up))[..., None]  # under the kerchief
    put(0, 64, color)


def arm():
    h, w = 90, 96
    y, x = grid(h, w)
    c = fill(h, w, SKIN) * (1 + cells(h, w, 4, 0.01))[..., None]
    c = mix(c, SKIN_DARK, 0.5 * smoothstep(5.6 * D, 7.2 * D, y) * smoothstep(8.4 * D, 7.0 * D, y))
    c = mix(c, SKIN_DARK, 0.22 * (0.5 + 0.5 * np.cos(x / 96 * 2 * np.pi)))
    put(192, 64, c)


def leg():
    h, w = 95, 128
    y, x = grid(h, w)
    c = cloth(h, w, LEGGING, LEGGING_DARK, rgb("66534C"), noise=0.05)
    knit = ((x.astype(int) // 2 + y.astype(int) // 3) % 2) * 0.05
    c *= (1 - knit)[..., None]
    front = np.exp(-((x - 48) / 14) ** 2)
    c = mix(c, rgb("6E5A52"), 0.35 * front * np.exp(-((y - 50) / 16) ** 2))
    for seam in (16, 80):
        c = np.where((np.abs(x - seam) < 1)[..., None], c * 0.65, c)
    put(288, 64, c)


def skirt():
    h, w = 48, 208
    y, x = grid(h, w)
    c = cloth(h, w, TEAL, TEAL_DARK, TEAL_LIGHT, noise=0.03)
    fold = np.sin(x / 208 * 2 * np.pi * 10)
    c = mix(c, TEAL_DARK, np.clip(-fold, 0, 1) * 0.55 * smoothstep(0, 40, y))
    c = mix(c, TEAL_LIGHT, np.clip(fold, 0, 1) * 0.32 * smoothstep(0, 40, y))
    c = mix(c, TEAL_DARK, 0.6 * smoothstep(14, 0, y))
    shade = (0.88 + 0.12 * fold)[..., None]
    trim = ((y > 39) & (y < 42)) | (y > 45.5)
    c = np.where(trim[..., None], GOLD * shade, c)
    # A row of little stitched leaves above the hem.
    lx = (x % 13) - 6.5
    leaf = (np.abs(lx) / 2.6 + np.abs(y - 34) / 3.6 < 1) & (np.abs(lx - (y - 34) * 0.3) > 0.45)
    c = np.where(leaf[..., None], mix(fill(h, w, GOLD_LIGHT), CREAM, 0.5) * shade, c)
    put(256, 0, c)


def leather_patch(h, w, base=LEATHER, dark=LEATHER_DARK, light=LEATHER_LIGHT, noise=0.05):
    y, x = grid(h, w)
    c = cloth(h, w, base, dark, light, noise=noise)
    c = mix(c, light, 0.25 * smoothstep(h * 0.35, 0, y))
    return mix(c, dark, 0.4 * smoothstep(h * 0.6, h, y))


def boots():
    h, w = 40, 128
    y, x = grid(h, w)
    c = leather_patch(h, w, rgb("6B3F25"), rgb("3C2115"), rgb("8F5C39"))
    c = np.where((y < 9)[..., None], leather_patch(h, w, rgb("A8764B"), rgb("7A4F2D"), rgb("CB9A68")), c)
    stitch = ((np.abs(y - 1.8) < 0.7) | (np.abs(y - 7.2) < 0.7)) & (x % 5 < 3)
    c = np.where(stitch[..., None], fill(h, w, rgb("E8CC9A")), c)
    fx = x - 48
    tongue = (np.abs(fx) < 5) & (y > 10)
    c = np.where(tongue[..., None], c * 0.72, c)
    ly = (y - 11) % 7
    lace = (np.abs(fx) < 5.5) & (y > 11) & ((np.abs(ly - (fx + 5) * 0.6) < 0.85) | (np.abs(ly - (5 - fx) * 0.6) < 0.85))
    c = np.where(lace[..., None], fill(h, w, rgb("E2C99C")), c)
    put(128, 240, c)
    h, w = 16, 160
    y, x = grid(h, w)
    c = leather_patch(h, w, rgb("6B3F25"), rgb("3C2115"), rgb("8F5C39"))
    cap = (x > 48) & (x < 80) & (y > 2)
    c = np.where(cap[..., None], mix(c, rgb("8F5C39"), np.full((h, w), 0.4)), c)
    c = np.where((y > 11)[..., None], fill(h, w, rgb("2B1A13")) * (1 + cells(h, w, 2, 0.05))[..., None], c)
    c = np.where((np.abs(y - 10.4) < 0.6)[..., None], fill(h, w, rgb("D8B07A")) * 0.8, c)
    put(128, 312, c)


def sleeve():
    h, w = 59, 128
    y, x = grid(h, w)
    c = cloth(h, w, CREAM, CREAM_DARK, rgb("FFFFFF"), folds=0.45, noise=0.015)
    c = mix(c, CREAM_DARK, 0.45 * smoothstep(36, 51, y))
    band = y > 51
    c = np.where(band[..., None], cloth(h, w, rgb("EADBBE"), CREAM_DARK, CREAM, noise=0.02), c)
    zig = band & (np.abs((y - 55) - (np.abs(x % 6 - 3) - 1.5)) < 0.8)
    c = np.where(zig[..., None], fill(h, w, TEAL), c)
    put(272, 240, c)


def kerchief():
    h, w = 36, 160
    y, x = grid(h, w)
    c = cloth(h, w, PLUM, PLUM_DARK, rgb("B25C69"), folds=0.45, noise=0.03)
    dots = ((x + (y // 6 % 2) * 4) % 8 - 4) ** 2 + (y % 6 - 3) ** 2 < 1.6
    c = np.where(dots[..., None], mix(c, CREAM, np.full((h, w), 0.6)), c)
    put(296, 304, c)
    h, w = 13, 208
    y, x = grid(h, w)
    c = leather_patch(h, w, rgb("5E351F"), rgb("371D11"), rgb("8A5636"))
    c = np.where(((np.abs(y - 2.2) < 0.7) | (np.abs(y - 10.2) < 0.7))[..., None] & (x % 5 < 3)[..., None], fill(h, w, rgb("C79C66")), c)
    put(272, 344, c)


def hair():
    h, w = 192, 128
    y, x = grid(h, w)
    t = y / h
    streak = np.repeat(rng.normal(0, 1, w // 2), 2)[None, :] * 0.55 + np.repeat(rng.normal(0, 1, w // 4), 4)[None, :] * 0.45
    drift = cells(h, w, 4, 0.05) + np.kron(rng.normal(0, 0.16, (h // 32 + 1, w // 2)), np.ones((32, 2)))[:h, :w]
    tone = 0.45 + 0.17 * streak + 0.5 * drift
    c = mix(fill(h, w, HAIR_DARK), HAIR, np.clip(tone * 1.7, 0, 1))
    c = mix(c, HAIR_LIGHT, np.clip(tone * 1.5 - 0.6, 0, 1))
    c = mix(c, HAIR_DARK, 0.45 * smoothstep(0.12, 0.0, t))
    halo = np.exp(-(((t - 0.27) + 0.012 * streak) / 0.055) ** 2)
    c = mix(c, HAIR_GLOW, 0.6 * halo)
    c = mix(c, HAIR_LIGHT, 0.5 * smoothstep(0.55, 1.0, t))
    # Thin darker gaps between strands.
    gaps = (np.repeat(rng.random(w // 2), 2) < 0.16)[None, :] & (np.kron(rng.random((h // 24 + 1, w // 2)), np.ones((24, 2)))[:h, :w] < 0.7)
    c = np.where(gaps[..., None], c * 0.72, c)
    put(0, 176, c)

    h, w = 64, 128
    y, x = grid(h, w)
    streak = np.repeat(rng.normal(0, 1, w // 2), 2)[None, :]
    tone = 0.45 + 0.2 * streak + cells(h, w, 4, 0.03)
    c = mix(fill(h, w, HAIR_DARK), HAIR, np.clip(tone * 1.7, 0, 1))
    c = mix(c, HAIR_LIGHT, np.clip(tone * 1.5 - 0.6, 0, 1))
    c = mix(c, HAIR_GLOW, 0.4 * np.exp(-((y - 9 + streak) / 3.5) ** 2))
    c = mix(c, HAIR_DARK, 0.35 * smoothstep(26, 60, y))
    put(128, 176, c)


def eyes():
    n = 32
    y, x = grid(n, n)
    px = (np.floor(x / 2) * 2 + 1 - 16) / 16
    py = (np.floor(y / 2) * 2 + 1 - 16) / 16
    r = (np.abs((x - 16) / 16) ** 3 + np.abs((y - 16) / 16) ** 3) ** (1 / 3)
    rp = np.hypot(px, py)
    angle = np.arctan2(py, px)
    c = mix(fill(n, n, rgb("9BE36F")), rgb("3FA35F"), smoothstep(0.3, 0.75, rp))
    c = mix(c, rgb("F0E27A"), 0.55 * np.exp(-((rp - 0.42) / 0.12) ** 2))
    c *= (1 + 0.1 * np.sin(angle * 11))[..., None]
    c = mix(c, rgb("1D5A40"), 0.75 * smoothstep(0.35, -1.0, py))
    c = mix(c, rgb("C6F58E"), 0.5 * smoothstep(0.1, 0.85, py) * smoothstep(1.0, 0.6, rp))
    c = mix(c, rgb("143327"), smoothstep(0.78, 0.96, r))
    put(416, 96, c, (r < 1.0).astype(np.float32))

    n = 16
    y, x = grid(n, n)
    r = (np.abs((x - 8) / 8) ** 2.6 + np.abs((y - 8) / 8) ** 2.6) ** (1 / 2.6)
    put(448, 96, fill(n, n, np.ones(3)), (r < 1.0).astype(np.float32))
    put(480, 96, fill(8, 8, np.ones(3)))

    angle = np.arctan2(y - 8, x - 8)
    r = np.hypot(x - 8, y - 8)
    petal = r < 5.2 + 2.6 * np.abs(np.cos(angle * 4))
    c = mix(fill(n, n, rgb("FFFFFF")), rgb("CFD6E6"), smoothstep(5, 2, r))
    c = mix(c, rgb("BFC8DC"), 0.6 * (np.abs(np.cos(angle * 4)) < 0.3))
    c = np.where((r < 2.9)[..., None], mix(fill(n, n, rgb("FFCF3F")), rgb("D98A1E"), smoothstep(0.5, 3, r)), c)
    put(464, 112, c, petal.astype(np.float32))


def patches():
    n = 32
    y, x = grid(n, n)
    skin = fill(n, n, SKIN) * (1 + cells(n, n, 4, 0.01))[..., None]
    put(416, 64, mix(skin, SKIN_DARK, 0.18 * smoothstep(8, 20, y)))
    glove = leather_patch(n, n, rgb("8A5835"), rgb("55321D"), rgb("B47F54"))
    glove = np.where(((np.abs(y - 1.6) < 0.7) & (x % 5 < 3))[..., None], fill(n, n, rgb("E2C08C")), glove)
    put(448, 64, glove)
    put(480, 64, leather_patch(n, n))
    gold = mix(fill(n, n, GOLD), GOLD_LIGHT, 0.6 * smoothstep(8, 0, y))
    put(416, 144, mix(gold, GOLD_DARK, 0.7 * smoothstep(6, 16, y)))
    gem = mix(fill(n, n, rgb("B07BE6")), rgb("EFD6FF"), smoothstep(5, 0, y))
    put(448, 144, mix(gem, rgb("5A2E94"), smoothstep(3, 9, y)))
    put(480, 144, cloth(n, n, TEAL, TEAL_DARK, TEAL_LIGHT, folds=0.4))


for paint in (head, torso, arm, leg, skirt, boots, sleeve, kerchief, hair, eyes, patches):
    paint()

OUT.parent.mkdir(parents=True, exist_ok=True)
Image.fromarray((np.clip(atlas, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA").save(OUT, optimize=True)
print("wrote", OUT)
