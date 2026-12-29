#!/usr/bin/env python3
"""Bakes the tiling 3D noise volume used by the volumetric shaders into a 2D atlas.

Blaze3D only exposes 2D textures, so the 64^3 volume is stored as an 8x8 grid of
slices, each with a one texel wrap border so hardware bilinear filtering stays
seamless. Every texel also stores the *next* slice, which turns a trilinear
lookup of two independent noise fields into a single texture fetch:

    R = shape(z)   G = shape(z + 1)    Perlin-Worley, large billows
    B = detail(z)  A = detail(z + 1)   Worley fBm, cauliflower erosion
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

N = 64
TILES = 8
RNG = np.random.default_rng(1945)


def fade(t):
    return t * t * t * (t * (t * 6 - 15) + 10)


def perlin(freq):
    """Tiling gradient noise in roughly [-1, 1]."""
    g = RNG.normal(size=(freq, freq, freq, 3))
    g /= np.linalg.norm(g, axis=-1, keepdims=True)
    c = np.arange(N) * freq / N
    x, y, z = np.meshgrid(c, c, c, indexing="ij")
    xi, yi, zi = (a.astype(int) for a in (x, y, z))
    xf, yf, zf = x - xi, y - yi, z - zi
    u, v, w = fade(xf), fade(yf), fade(zf)
    out = np.zeros_like(x)
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                gr = g[(xi + dx) % freq, (yi + dy) % freq, (zi + dz) % freq]
                d = gr[..., 0] * (xf - dx) + gr[..., 1] * (yf - dy) + gr[..., 2] * (zf - dz)
                out += d * (u if dx else 1 - u) * (v if dy else 1 - v) * (w if dz else 1 - w)
    return out * 1.5


def worley(freq):
    """Tiling inverted cellular noise: 1 at feature points, 0 far away."""
    pts = RNG.random((freq, freq, freq, 3))
    c = np.arange(N) * freq / N
    x, y, z = np.meshgrid(c, c, c, indexing="ij")
    xi, yi, zi = (a.astype(int) for a in (x, y, z))
    best = np.full(x.shape, 9.0)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                p = pts[(xi + dx) % freq, (yi + dy) % freq, (zi + dz) % freq]
                d = ((xi + dx + p[..., 0] - x) ** 2 + (yi + dy + p[..., 1] - y) ** 2
                     + (zi + dz + p[..., 2] - z) ** 2)
                best = np.minimum(best, d)
    return 1.0 - np.clip(np.sqrt(best), 0, 1)


def normalise(a, lo=0.5, hi=99.5):
    p, q = np.percentile(a, [lo, hi])
    return np.clip((a - p) / (q - p), 0, 1)


def build():
    pfbm = perlin(4) + 0.5 * perlin(8) + 0.25 * perlin(16)
    pfbm = normalise(pfbm)
    billow = 0.62 * worley(4) + 0.26 * worley(8) + 0.12 * worley(16)
    billow = normalise(billow)
    # Schneider remap: Perlin connectivity, Worley billows.
    shape = normalise((pfbm - (billow - 1.0)) / (2.0 - billow) * 0.45 + billow * 0.55)
    detail = normalise(0.55 * worley(6) + 0.3 * worley(12) + 0.15 * worley(24))
    return shape, detail


def pack(shape, detail):
    cell = N + 2
    img = np.zeros((TILES * cell, TILES * cell, 4), np.uint8)
    wrap = np.arange(-1, N + 1) % N
    q = lambda a: np.round(a * 255).astype(np.uint8)
    for z in range(N):
        n = (z + 1) % N
        layers = [shape[:, :, z], shape[:, :, n], detail[:, :, z], detail[:, :, n]]
        tile = np.stack([q(l[np.ix_(wrap, wrap)]).T for l in layers], axis=-1)
        ty, tx = divmod(z, TILES)
        img[ty * cell:(ty + 1) * cell, tx * cell:(tx + 1) * cell] = tile
    return img


if __name__ == "__main__":
    out = Path(sys.argv[1] if len(sys.argv) > 1 else
               Path(__file__).parent.parent / "src/client/resources/assets/criticality/textures/effect/noise_volume.png")
    out.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(pack(*build()), "RGBA").save(out, optimize=True)
    print(out, out.stat().st_size // 1024, "KiB")
