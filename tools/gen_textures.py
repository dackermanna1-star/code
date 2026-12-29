#!/usr/bin/env python3
"""Draws the aftermath blocks, the detonator, the sprite sheet of the particle systems and the mod icon."""
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

ASSETS = Path(__file__).parent.parent / "src/client/resources/assets/criticality"
BLOCK, ITEM, EFFECT = (ASSETS / "textures" / n for n in ("block", "item", "effect"))


def field(rng, n, octaves, falloff=0.55):
    """Tileable value noise in 0..1."""
    out, amp = np.zeros((n, n)), 1.0
    ys, xs = np.mgrid[0:n, 0:n] / n
    for o in octaves:
        out += amp * ndimage.map_coordinates(rng.random((o, o)), [ys * o, xs * o], order=3, mode="grid-wrap")
        amp *= falloff
    return (out - out.min()) / (np.ptp(out) + 1e-9)


def ramp(values, colors):
    """Maps 0..1 onto a hand picked palette without interpolation, the way pixel art is shaded."""
    colors = np.array(colors, float)
    return colors[np.clip((values * len(colors)).astype(int), 0, len(colors) - 1)]


def rank(v):
    """Equalises a field so that every palette entry gets the same share of pixels."""
    return np.argsort(np.argsort(v, axis=None)).reshape(v.shape) / v.size


def save(folder, name, rgb, alpha=None):
    folder.mkdir(parents=True, exist_ok=True)
    data = np.clip(rgb, 0, 255).astype(np.uint8)
    if alpha is not None:
        data = np.dstack([data, np.clip(alpha, 0, 255).astype(np.uint8)])
    Image.fromarray(data).save(folder / f"{name}.png", optimize=True)


def cells(rng, n, count):
    """Tileable Voronoi diagram: cell index and distance to the nearest border."""
    pts = rng.random((count, 2)) * n
    ys, xs = np.mgrid[0:n, 0:n] + 0.5
    d = np.abs(np.stack([ys, xs], -1)[:, :, None, :] - pts)
    d = np.sqrt((np.minimum(d, n - d) ** 2).sum(-1))
    order = np.sort(d, -1)
    return d.argmin(-1), order[..., 1] - order[..., 0]


def blocks():
    n = 16
    earth = [(24, 20, 18), (31, 26, 23), (38, 32, 28), (46, 38, 33), (54, 45, 38), (64, 54, 46)]
    rng = np.random.default_rng(11)
    v = rank(field(rng, n, (4, 8, 16), 0.8) + 0.25 * rng.random((n, n)))
    side = ramp(v, earth)
    save(BLOCK, "scorched_earth_side", side)
    idx, edge = cells(rng, n, 7)
    top = ramp(np.clip(v * 0.75 + 0.18, 0, 0.999), earth)
    top[edge < 0.9] = (16, 13, 12)
    ash = rank(rng.random((n, n))) > 0.93
    top[ash] = (104, 98, 92)
    save(BLOCK, "scorched_earth", top)

    stone = [(30, 29, 30), (38, 37, 38), (46, 45, 46), (55, 54, 54), (66, 64, 63)]
    rng = np.random.default_rng(23)
    v = rank(field(rng, n, (3, 8, 16), 0.7))
    idx, edge = cells(rng, n, 6)
    rgb = ramp(v, stone)
    rgb[edge < 0.75] = (19, 18, 19)
    rgb[np.roll(edge < 0.75, 1, 0) & (edge >= 0.75)] += 12
    save(BLOCK, "scorched_stone", rgb)

    rng = np.random.default_rng(37)
    idx, edge = cells(rng, n, 13)
    tones = np.array([(92, 88, 84), (74, 71, 69), (110, 104, 97), (62, 60, 60), (98, 78, 66), (84, 82, 80)])
    rgb = tones[idx % 6] * (0.86 + 0.28 * field(rng, n, (8, 16))[..., None])
    gap = edge < 1.15
    rgb[np.roll(gap, 1, 0)] *= 1.18
    rgb[np.roll(gap, -1, 0)] *= 0.78
    cold = rgb.copy()
    cold[gap] = (34, 32, 32)
    save(BLOCK, "rubble", cold)
    # Same stones, glowing joints. Eight frames of slowly drifting heat.
    gap = edge < 0.62
    base = field(rng, n, (3, 6))
    frames = []
    for f in range(8):
        phase = 0.5 + 0.5 * np.sin(2 * math.pi * (f / 8 + base * 1.6))
        hot = rgb * 0.46
        heat = np.clip(0.35 + 0.65 * phase, 0, 1)[..., None]
        glow = np.array([255, 178, 62]) * heat ** 2.2 + np.array([176, 40, 10]) * (1 - heat ** 2.2)
        hot = np.where(gap[..., None], glow, hot)
        near = (ndimage.binary_dilation(gap) & ~gap)[..., None]
        hot = np.where(near, hot + np.array([62, 18, 4]) * heat, hot)
        frames.append(hot)
    save(BLOCK, "smoldering_rubble", np.concatenate(frames))
    (BLOCK / "smoldering_rubble.png.mcmeta").write_text('{\n  "animation": {\n    "frametime": 6,\n    "interpolate": true\n  }\n}\n')

    rng = np.random.default_rng(1945)
    glass = [(86, 112, 84), (102, 130, 98), (118, 148, 112), (138, 168, 130), (160, 188, 150)]
    rgb = ramp(rank(field(rng, n, (3, 6, 12), 0.7)), glass)
    for _ in range(9):
        y, x = rng.integers(0, n, 2)
        rgb[y, x] = (52, 70, 54)
        rgb[(y - 1) % n, x] = (206, 224, 194)
    sand = rank(field(rng, n, (5, 16))) > 0.90
    rgb[sand] = (158, 146, 112)
    save(BLOCK, "trinitite", rgb)

    bark = [(18, 17, 17), (25, 23, 22), (33, 30, 28), (42, 38, 35), (56, 51, 47)]
    rng = np.random.default_rng(51)
    streaks = ndimage.map_coordinates(rng.random((3, 16)), [np.mgrid[0:n, 0:n][0] / n * 3, np.mgrid[0:n, 0:n][1]], order=1, mode="grid-wrap")
    v = rank(streaks + 0.35 * rng.random((n, n)))
    rgb = ramp(v, bark)
    for y in (3, 8, 13):  # char cracks into blocks across the grain
        for x in range(n):
            if rng.random() < 0.5:
                rgb[(y + rng.integers(-1, 2)) % n, x] = (10, 9, 9)
    save(BLOCK, "charred_log", rgb)
    ys, xs = np.mgrid[0:n, 0:n] - 7.5
    r = np.maximum(np.abs(xs), np.abs(ys)) + rng.random((n, n)) * 0.5
    rgb = ramp(np.clip(0.28 + 0.5 * ((r % 2.6) < 1.3) + 0.14 * rng.random((n, n)), 0, 0.99), bark)
    rgb[r > 6.9] = ramp(rank(rng.random((n, n))), bark[:3])[r > 6.9]
    for a in np.arange(3) * 2.1 + 0.4:
        for k in np.linspace(0, 6, 14):
            rgb[int(7.5 + math.sin(a) * k), int(7.5 + math.cos(a) * k)] = (9, 8, 8)
    save(BLOCK, "charred_log_top", rgb)

    rng = np.random.default_rng(64)
    rgb = np.zeros((n, n, 3))
    for row in range(4):
        grain = ndimage.map_coordinates(rng.random((4, 5)), [np.mgrid[0:4, 0:n][0], np.mgrid[0:4, 0:n][1] / n * 5], order=1, mode="grid-wrap")
        rgb[row * 4:row * 4 + 4] = ramp(rank(grain + 0.2 * rng.random((4, n))), [(28, 25, 24), (36, 32, 30), (45, 40, 37), (55, 49, 45)])
        rgb[row * 4 + 3] = (14, 13, 12)
        rgb[row * 4:row * 4 + 3, (row * 7 + 3) % 16] = (18, 16, 15)
    save(BLOCK, "charred_planks", rgb)

    rng = np.random.default_rng(77)
    v = rank(field(rng, n, (4, 8, 16), 0.9) + 0.5 * rng.random((n, n)))
    rgb = ramp(v, [(118, 114, 110), (132, 128, 123), (144, 140, 135), (156, 152, 146), (168, 164, 158)])
    rgb[rng.random((n, n)) > 0.965] = (62, 58, 56)
    save(BLOCK, "ash", rgb)


def detonator():
    """32x32 hand unit: antenna, guarded red switch, three status lamps."""
    im = Image.new("RGBA", (32, 32))
    d = ImageDraw.Draw(im)
    d.line([(21, 9), (21, 1)], fill=(96, 98, 104, 255)); d.point((21, 0), (188, 190, 196, 255)); d.line([(22, 9), (22, 4)], fill=(54, 55, 60, 255))
    d.rectangle([8, 9, 24, 30], fill=(26, 27, 24, 255))
    d.rectangle([9, 10, 23, 29], fill=(78, 84, 60, 255))
    d.line([(9, 10), (23, 10)], fill=(118, 126, 92, 255)); d.line([(9, 10), (9, 29)], fill=(104, 112, 82, 255))
    d.line([(23, 11), (23, 29)], fill=(52, 57, 40, 255)); d.line([(10, 29), (23, 29)], fill=(46, 50, 36, 255))
    d.rectangle([11, 12, 21, 20], fill=(212, 170, 34, 255))
    for x in range(-6, 14, 4):
        for k in range(2):
            pts = [(11 + x + k + i, 20 - i) for i in range(9)]
            for q in pts:
                if 11 <= q[0] <= 21:
                    d.point(q, (30, 28, 24, 255))
    d.rectangle([13, 13, 19, 19], fill=(48, 10, 10, 255)); d.rectangle([14, 13, 18, 17], fill=(206, 36, 28, 255))
    d.line([(14, 13), (18, 13)], fill=(255, 122, 100, 255)); d.point((15, 14), (255, 190, 176, 255)); d.line([(14, 18), (18, 18)], fill=(120, 16, 14, 255))
    for x, c in ((12, (72, 224, 96)), (16, (240, 190, 48)), (20, (120, 28, 24))):
        d.rectangle([x - 1, 23, x, 24], fill=c + (255,)); d.point((x - 1, 23), tuple(min(255, v + 60) for v in c) + (255,))
    for y in (26, 28):
        d.line([(12, y), (20, y)], fill=(48, 52, 38, 255))
    for p in ((10, 11), (22, 11), (10, 28), (22, 28)):
        d.point(p, (150, 152, 150, 255))
    ITEM.mkdir(parents=True, exist_ok=True)
    im.save(ITEM / "detonator.png", optimize=True)


def sprites():
    """4x4 atlas of 128 px smoke puffs. R: density, G: light from above, B: heat mask, A unused (packed as opacity 1)."""
    size, grid = 128, 4
    sheet = np.zeros((size * grid, size * grid, 3))
    ys, xs = (np.mgrid[0:size, 0:size] + 0.5) / size * 2 - 1
    for i in range(grid * grid):
        rng = np.random.default_rng(900 + i)
        dens = np.zeros((size, size))
        for _ in range(26):  # cauliflower: overlapping lobes, smaller towards the rim
            a, r = rng.random() * 2 * math.pi, 0.52 * math.sqrt(rng.random())
            w = (0.34 - 0.26 * r) * (0.75 + 0.5 * rng.random())
            cy, cx = r * math.sin(a), r * math.cos(a)
            d2 = ((ys - cy) ** 2 + (xs - cx) ** 2) / (w * w)
            dens = np.maximum(dens, np.sqrt(np.clip(1 - d2, 0, None)) * (0.6 + 0.4 * rng.random()) * (1.1 - 0.5 * r))
        warp = field(rng, size, (6, 12, 24, 48), 0.6)
        fine = field(rng, size, (16, 32, 64), 0.6)
        height = ndimage.gaussian_filter(dens, 2.2) * (0.62 + 0.55 * warp) - 0.16 * fine
        edge = np.clip(1 - np.hypot(xs, ys), 0, 1)
        alpha = np.clip(height * 1.9 - 0.12, 0, 1) * np.clip(edge * 4.5, 0, 1)
        gy, gx = np.gradient(ndimage.gaussian_filter(height, 1.2))
        lit = np.clip(0.52 + gy * 9.0 - gx * 3.2 + 0.22 * (height - 0.5), 0, 1)
        heat = np.clip(1.25 * height * (0.45 + 0.9 * fine) - 0.22, 0, 1)
        y0, x0 = i // grid * size, i % grid * size
        sheet[y0:y0 + size, x0:x0 + size] = np.stack([alpha, lit, heat], -1) * 255
    save(EFFECT, "smoke_puffs", sheet)

    # 4x4 flame licks: R density, G core temperature.
    size = 64
    sheet = np.zeros((size * 4, size * 4, 3))
    ys, xs = (np.mgrid[0:size, 0:size] + 0.5) / size
    for i in range(16):
        rng = np.random.default_rng(300 + i)
        warp = field(rng, size, (3, 6, 12, 24), 0.6) - 0.5
        h = 1 - ys
        x = (xs - 0.5) * 2 + warp * (0.35 + 1.3 * h)
        width = 0.62 * np.sqrt(np.clip(h * 5, 0, 1)) * np.clip(1.0 - h, 0, 1) ** 0.75
        body = np.clip(1 - np.abs(x) / (width + 1e-3), 0, 1)
        tongues = field(rng, size, (4, 9, 18), 0.7)
        dens = np.clip(body * 2.0 * (0.55 + tongues * 0.9) - h * 0.55, 0, 1) * np.clip(ys * 8, 0, 1) * np.clip(h * 12, 0, 1)
        core = np.clip(body * 1.25 - h * 0.7 + 0.18 * tongues, 0, 1)
        y0, x0 = i // 4 * size, i % 4 * size
        sheet[y0:y0 + size, x0:x0 + size] = np.stack([dens, core, dens * 0], -1) * 255
    save(EFFECT, "flames", sheet)


def icon():
    """Mushroom cloud mark, supersampled and dithered to a small palette."""
    n = 256
    rng = np.random.default_rng(6)
    ys, xs = (np.mgrid[0:n, 0:n] + 0.5) / n
    warp = field(rng, n, (5, 10, 20, 40), 0.55) - 0.5
    sky = np.array([18, 20, 34])[None, None] * (1 - ys[..., None]) + np.array([214, 92, 34])[None, None] * ys[..., None] ** 2.2 * 1.05
    glow = np.exp(-(((xs - 0.5) / 0.42) ** 2 + ((ys - 0.42) / 0.36) ** 2))[..., None]
    rgb = sky + glow * np.array([255, 150, 58]) * 0.62
    w = warp * 0.10
    cap = np.hypot((xs - 0.5 + w) / 0.36, (ys - 0.34 + w * 0.8) / 0.215)
    curl = np.minimum(np.hypot((xs - 0.24 + w) / 0.13, (ys - 0.42 + w) / 0.10), np.hypot((xs - 0.76 + w) / 0.13, (ys - 0.42 + w) / 0.10))
    stem = np.abs(xs - 0.5 + w * 0.7) / (0.075 + 0.16 * np.clip((ys - 0.72) / 0.2, 0, 1) ** 2 + 0.07 * np.clip((0.55 - ys) / 0.15, 0, 1))
    stem = np.where((ys > 0.36) & (ys < 0.90), stem, 9)
    base = np.hypot((xs - 0.5 + w) / 0.40, (ys - 0.89 + w * 0.5) / 0.085)
    d = np.minimum.reduce([cap, curl, stem, base])
    mask = np.clip((1.0 - d) * 9, 0, 1)[..., None]
    lit = np.clip(0.75 - (ys - 0.18) * 1.0 + warp * 1.4, 0, 1)
    heat = np.exp(-((np.hypot((xs - 0.5) * 1.1, ys - 0.43)) / 0.19) ** 2) * np.clip(0.55 + warp * 2.2, 0, 1.4)
    smoke = lit[..., None] * np.array([204, 176, 156]) + (1 - lit[..., None]) * np.array([58, 34, 36])
    body = smoke + heat[..., None] * np.array([310, 170, 46])
    rgb = rgb * (1 - mask) + body * mask
    ground = ys > 0.93
    rgb[ground] = rgb[ground] * 0.12
    img = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).resize((128, 128), Image.LANCZOS)
    out = ASSETS / "icon.png"
    img.save(out, optimize=True)


if __name__ == "__main__":
    blocks(); detonator(); sprites(); icon()
