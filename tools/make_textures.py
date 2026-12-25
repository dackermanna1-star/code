#!/usr/bin/env python3
"""Draws every texture except the car atlas (make_atlas.py) and the car icons (rendered by the IconShots dev tool)."""
import math
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), "../src/main/resources/assets/crumplezone/textures")
rng = np.random.default_rng(7)


def save(a, name):
    path = os.path.join(OUT, name + ".png")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if isinstance(a, np.ndarray):
        a = Image.fromarray(np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8), "RGBA" if a.shape[2] == 4 else "RGB")
    a.save(path, optimize=True)


def grid(n):
    c = (np.arange(n) + 0.5) / n * 2 - 1
    return np.meshgrid(c, c)


def noise(n, cells, octaves=4):
    """Smooth value noise that tiles."""
    out = np.zeros((n, n))
    amp = 1.0
    total = 0.0
    for _ in range(octaves):
        g = rng.random((cells, cells))
        t = np.arange(n) / n * cells
        i = np.floor(t).astype(int)
        f = t - i
        f = f * f * (3 - 2 * f)
        a = g[np.ix_(i % cells, i % cells)]
        b = g[np.ix_(i % cells, (i + 1) % cells)]
        c = g[np.ix_((i + 1) % cells, i % cells)]
        d = g[np.ix_((i + 1) % cells, (i + 1) % cells)]
        fx = f[None, :]
        fy = f[:, None]
        out += amp * ((a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy)
        total += amp
        amp *= 0.5
        cells = min(cells * 2, n)
    return out / total


def white(alpha):
    return np.dstack([np.ones_like(alpha)] * 3 + [alpha])


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# --- particles ---------------------------------------------------------------------------------------------------
x, y = grid(32)
r = np.hypot(x, y)
for k in range(4):
    cloud = noise(32, 3)
    a = smooth(1.0, 0.15, r + (cloud - 0.5) * 0.9) * (0.62 + 0.5 * cloud) * smooth(1.0, 0.86, r)
    shade = 0.80 + 0.35 * noise(32, 4) - 0.10 * y
    save(np.dstack([shade, shade, shade, a]), f"particle/puff_{k}")
    lick = noise(32, 4)
    f = smooth(0.95, 0.1, np.hypot(x * 1.15, (y - 0.1) * (1.0 - 0.25 * (y < 0))) + (lick - 0.5) * 1.0)
    core = smooth(0.35, 0.95, f)
    save(np.dstack([np.ones_like(f), 0.72 + 0.28 * core, 0.45 + 0.55 * core, f * smooth(1.0, 0.85, r)]), f"particle/flame_{k}")
x, y = grid(16)
streak = np.clip(1.15 - np.abs(x) ** 1.6 * 1.15, 0, 1) * np.exp(-(y / 0.10) ** 2)
save(white(np.clip(streak * 1.4, 0, 1)), "particle/spark")
for k in range(4):
    im = Image.new("RGBA", (32, 32))
    d = ImageDraw.Draw(im)
    n = 3 + k % 2
    p = []
    for i in range(n):
        t = 2 * math.pi * (i + rng.random() * 0.6) / n
        q = 9 + 6 * rng.random()
        p.append((16 + math.cos(t) * q, 16 + math.sin(t) * q))
    d.polygon(p, fill=(235, 240, 240, 215), outline=(255, 255, 255, 255))
    save(im.resize((8, 8), Image.BOX), f"particle/shard_{k}")

# --- light, shadow and rubber ------------------------------------------------------------------------------------
x, y = grid(64)
r = np.hypot(x, y)
halo = np.clip(np.exp(-(r / 0.10) ** 2) * 1.0 + np.exp(-(r / 0.30) ** 2) * 0.42 + 0.16 * np.clip(1 - r, 0, 1) ** 2, 0, 1)
star = np.exp(-(np.abs(y) / 0.03) ** 1.2) * np.clip(1 - np.abs(x), 0, 1) ** 3 * 0.25
save(white(np.clip((halo + star) * smooth(1.0, 0.8, r), 0, 1)), "effect/glow")

# Seen from above: u runs from right to left over 16 blocks, v runs from the bumper to 24 blocks ahead.
n = 256
u = ((np.arange(n) + 0.5) / n - 0.5) * 16
v = (np.arange(n) + 0.5) / n * 24
U, V = np.meshgrid(u, v)
pool = np.zeros((n, n))
for side in (-0.65, 0.65):
    for spread, reach, power in ((0.30, 24, 0.75), (0.13, 24, 0.55)):
        half = 0.35 + V * spread
        across = np.exp(-((U - side) / half) ** 2 * 1.6)
        along = smooth(0.0, 1.6, V) * smooth(reach, reach * 0.35, V)
        pool += across * along * power
pool *= 0.92 + 0.16 * noise(n, 9)
save(white(np.clip(pool * 0.75, 0, 1)), "effect/beam")

n = 64
im = Image.new("L", (n, n), 0)
ImageDraw.Draw(im).rounded_rectangle((7, 4, n - 8, n - 5), 12, fill=255)
blob = np.asarray(im.filter(ImageFilter.GaussianBlur(3.6))) / 255.0
blob[0, :] = blob[-1, :] = blob[:, 0] = blob[:, -1] = 0
save(np.dstack([np.zeros((n, n))] * 3 + [blob]), "effect/shadow")

n = 32
c = (np.arange(n) + 0.5) / n * 2 - 1
edge = np.clip((1 - np.abs(c)) * 6, 0, 1)
ribs = 0.72 + 0.28 * np.cos(c * math.pi * 5)
save(white(np.tile(edge * ribs, (n, 1)) * (0.75 + 0.35 * noise(n, 8))), "effect/skid")

# --- rev counter -------------------------------------------------------------------------------------------------
n = 384
x, y = grid(n)
r = np.hypot(x, y)
inside = smooth(1.0, 0.985, r)
face = 0.055 + 0.05 * smooth(1.0, 0.2, np.hypot(x, y + 0.5))
ring = smooth(0.955, 0.965, r) * inside
light = 0.45 + 0.4 * np.clip(-y * 0.7 - x * 0.4, -1, 1)
hub = smooth(0.31, 0.30, r)
g = face * (1 - ring) + ring * light
a = inside * (0.80 * (1 - ring) + ring)
hub_ring = np.exp(-((r - 0.305) / 0.012) ** 2) * 0.35
save(np.dstack([g + hub_ring, g + hub_ring, g * 1.08 + hub_ring, a]), "gui/dial")

# --- blocks ------------------------------------------------------------------------------------------------------
def speckle(base, spread, n=16, tint=(1.0, 1.0, 1.0)):
    v = base + (rng.random((n, n)) - 0.5) * spread + (noise(n, 4, 2) - 0.5) * spread
    return np.dstack([v * t for t in tint])


asphalt = speckle(0.235, 0.075, tint=(1.0, 1.01, 1.04))
for _ in range(9):
    asphalt[rng.integers(16), rng.integers(16)] += 0.09
save(asphalt, "block/asphalt")
line = asphalt.copy()
paint = np.zeros((16, 16))
paint[:, 6:10] = 1
wearing = 0.80 + 0.14 * rng.random((16, 16))
line = np.where((paint * (rng.random((16, 16)) > 0.05))[..., None] > 0, np.dstack([wearing, wearing, wearing * 0.96]), line)
save(line, "block/asphalt_line")
save(speckle(0.66, 0.07, tint=(1.0, 0.99, 0.96)), "block/barrier")
stripe = speckle(0.66, 0.06, tint=(1.0, 0.99, 0.96))
for j in range(16):
    for i in range(16):
        if (i + j) % 16 < 8 and 3 <= j < 7:
            stripe[j, i] = [0.80, 0.17, 0.12]
save(stripe, "block/barrier_side")
tyre = speckle(0.105, 0.04)
for j in range(16):
    if j % 4 == 3:
        tyre[j] = 0.03
    elif j % 4 == 0:
        tyre[j] *= 1.7
for i in range(0, 16, 2):
    tyre[[1, 5, 9, 13], i] *= 0.45
save(tyre, "block/tyre_side")
x, y = grid(16)
r = np.hypot(x, y)
top = speckle(0.11, 0.03)
top[(r > 0.62) & (r < 0.74)] *= 1.8
top = np.dstack([top, np.where((r < 0.98) & (r > 0.42), 1.0, np.where(r <= 0.42, 1.0, 1.0))])
top[r <= 0.42, :3] = 0.015
save(top, "block/tyre_top")
cone = np.zeros((16, 16, 3))
cone[:] = [0.93, 0.36, 0.07]
cone[4:7] = [0.92, 0.92, 0.90]
cone[9:11] = [0.92, 0.92, 0.90]
cone += (rng.random((16, 16, 1)) - 0.5) * 0.05
save(cone, "block/cone")
base = np.zeros((16, 16, 3))
base[:] = [0.16, 0.16, 0.17]
base += (rng.random((16, 16, 1)) - 0.5) * 0.04
save(base, "block/cone_base")

# --- items -------------------------------------------------------------------------------------------------------
def pixels(rows, palette, name):
    a = np.zeros((16, 16, 4))
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            if ch in palette:
                c = palette[ch]
                a[j, i] = [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255, 1]
    save(a, name)


pixels([
    "..........dd....",
    ".........dls....",
    ".........dl...dd",
    ".........dls.dsd",
    ".........dllssld",
    ".........dlllld.",
    "........dlllld..",
    ".......dllldd...",
    "......dllld.....",
    ".....dllld......",
    "....dllld.......",
    "...dllld........",
    "..dllld.........",
    ".dlssd..........",
    ".dssd...........",
    "..dd............",
], {"d": 0x3A3F47, "l": 0xC9CFD6, "s": 0x8D959F}, "item/wrench")
pixels([
    "...........hh...",
    "............hh..",
    ".........h...h..",
    ".........hh.hh..",
    "..........hhh...",
    "..........c.....",
    ".........c......",
    "........c.......",
    "..dddddc........",
    ".doooodd........",
    "dooyyoood.......",
    "doyccyood.......",
    "doyccyoodb......",
    "dooyyooodbb.....",
    ".doooood..bb....",
    "..ddddd.........",
], {"h": 0xB9C0C8, "c": 0x70767E, "d": 0x6A2A0C, "o": 0xE06A1C, "y": 0xF7B04A, "b": 0x2E3238}, "item/winch")
print("textures written")
