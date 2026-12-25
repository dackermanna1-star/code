"""Paints the sheet of smoke, flames, sparks, glows and decals used by the client effects."""
import os

import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), "../src/main/resources/assets/crumplezone/textures/effect/effects.png")
W, H = 1024, 512
rng = np.random.default_rng(7)
sheet = np.zeros((H, W, 4), np.float32)


def grid(w, h):
    y, x = np.mgrid[0:h, 0:w]
    return (x + 0.5) / w * 2 - 1, (y + 0.5) / h * 2 - 1


def noise(w, h, scale, seed):
    r = np.random.default_rng(seed)
    n = int(scale) + 3
    g = r.random((n, n))
    y, x = np.mgrid[0:h, 0:w]
    fx, fy = x / w * scale, y / h * scale
    ix, iy = fx.astype(int), fy.astype(int)
    tx, ty = fx - ix, fy - iy
    tx, ty = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
    return (g[iy, ix] * (1 - tx) + g[iy, ix + 1] * tx) * (1 - ty) + (g[iy + 1, ix] * (1 - tx) + g[iy + 1, ix + 1] * tx) * ty


def fbm(w, h, scale, seed, octaves=4):
    total, amp, out = 0, 1.0, np.zeros((h, w))
    for i in range(octaves):
        out += noise(w, h, scale * 2**i, seed + i) * amp
        total += amp
        amp *= 0.55
    return out / total


def put(x, y, rgb, a):
    h, w = a.shape
    sheet[y:y + h, x:x + w, :3] = rgb
    sheet[y:y + h, x:x + w, 3] = np.clip(a, 0, 1)


def smooth(lo, hi, v):
    t = np.clip((v - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


# Smoke: ragged puffs, lit a little from above.
for i in range(4):
    x, y = grid(128, 128)
    r = np.hypot(x, y)
    n = fbm(128, 128, 5, 10 + i * 9)
    body = smooth(1.0, 0.25, r + (n - 0.5) * 0.9) * (0.55 + 0.45 * n)
    shade = np.clip(0.86 - y * 0.10 + (fbm(128, 128, 7, 50 + i * 9) - 0.5) * 0.35, 0, 1)
    put(i * 128, 0, np.repeat(shade[..., None], 3, 2), body * smooth(1.0, 0.8, r))

# Flames: tongues that taper upwards.
for i in range(4):
    x, y = grid(128, 128)
    n = fbm(128, 128, 5, 100 + i * 11)
    up = (1 - y) / 2
    wobble = (n - 0.5) * 0.9 * (0.3 + up)
    width = 0.72 * np.sqrt(np.clip(1 - up, 0, 1)) * smooth(-0.02, 0.25, up)
    core = smooth(1, 0, np.abs(x + wobble) / (width + 1e-3)) * smooth(1.0, 0.7, up + (n - 0.5) * 0.4)
    heat = np.clip(core * 1.25 - up * 0.25, 0, 1)
    rgb = np.stack([np.clip(0.55 + heat * 1.2, 0, 1), np.clip(heat * 1.05 - 0.05, 0, 1), np.clip(heat * 1.3 - 0.75, 0, 1)], -1)
    put(i * 128, 128, rgb, core)

# Soft glow, and a lamp flare with a faint star.
x, y = grid(128, 128)
r = np.hypot(x, y)
fade = smooth(1, 0.7, r)
put(512, 0, 1, (np.exp(-r * r * 9) * 0.75 + np.exp(-r * r * 60) * 0.6) * fade)
star = np.exp(-np.abs(y) * 34) * np.exp(-np.abs(x) * 3.2) * 0.55 + np.exp(-np.abs(x) * 44) * np.exp(-np.abs(y) * 5) * 0.25
put(640, 0, 1, (np.exp(-r * r * 11) * 0.42 + np.exp(-r * r * 160) * 1.1 + star) * fade)

# Spark: a hot streak, head to the right.
x, y = grid(128, 32)
t = (x + 1) / 2
put(768, 0, np.stack([np.ones_like(t), 0.62 + 0.38 * t, 0.25 + 0.7 * t**2], -1), np.exp(-y * y * (26 - 14 * t)) * t**1.3 * smooth(1, 0.93, t))

# Shards of glass and flakes of paint.
for i in range(2):
    x, y = grid(64, 64)
    a = np.arctan2(y, x)
    corners = np.sort(rng.random(5) * 2 * np.pi)
    edge = np.full_like(a, 9.0)
    for j in range(5):
        p, q = corners[j], corners[(j + 1) % 5] + (2 * np.pi if j == 4 else 0)
        for turn in (0, 2 * np.pi):
            b = a + np.pi + turn
            inside = (b >= p) & (b < q)
            mid, half = (p + q) / 2, (q - p) / 2
            edge = np.where(inside, 0.85 * np.cos(min(half, 1.2)) / np.maximum(np.cos(b - mid), 0.2), edge)
    solid = smooth(0.03, -0.03, np.hypot(x, y) - np.minimum(edge, 0.95))
    shade = np.clip(0.75 + 0.25 * (x + y) / 2 + (noise(64, 64, 4, 200 + i) - 0.5) * 0.3, 0, 1)
    put(768 + i * 64, 32, np.repeat(shade[..., None], 3, 2), solid)

# Droplet.
x, y = grid(64, 64)
r = np.hypot(x, y)
put(896, 32, 1, smooth(1, 0.2, r) * 0.9)

# Shadow of a car, denser towards the middle.
x, y = grid(128, 256)
w, l = 1.0, 2.6
dx = np.maximum(np.abs(x) * w - 0.60, 0)
dy = np.maximum(np.abs(y) * l - 2.20, 0)
d = np.hypot(dx, dy)
put(512, 128, 0, smooth(0.40, 0.0, d) * 0.92)

# Tyre marks: black rubber with a tread, and pressed ruts.
x, y = grid(64, 256)
grain = 0.75 + 0.25 * noise(64, 256, 30, 300)
ribs = 1 - 0.45 * sum(np.exp(-((x - c) / 0.045) ** 2) for c in (-0.45, 0, 0.45))
put(640, 128, 0.02, smooth(1.0, 0.86, np.abs(x)) * ribs * grain)
lugs = 0.6 + 0.4 * (np.sin((y * 40 + np.abs(x) * 6) * np.pi) > 0)
put(704, 128, 0.10, smooth(1.0, 0.7, np.abs(x)) * lugs * grain)

img = np.zeros((H, W, 4), np.uint8)
img[...] = np.clip(sheet * 255 + 0.5, 0, 255)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
Image.fromarray(img).save(OUT)
print("wrote", os.path.normpath(OUT))
