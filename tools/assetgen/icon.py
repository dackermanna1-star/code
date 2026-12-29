"""Draws the mod icon: a cottage with a lit window under an autumn tree, on a 32-pixel grid scaled to 256."""
from pathlib import Path

import numpy as np
from PIL import Image

import flora as fl
import materials as mt
from texlib import N, fbm, grid, hexrgb, ramp, white

X, Y = grid()


def main():
    sky = ramp(1 - Y / N, ['f6b76b', 'e98f63', 'a9688a', '564a86', '2c2f63'], 9)
    img = sky.copy()
    img[(white('stars') > 0.985) & (Y < 11)] = hexrgb('f3ead0')
    far = Y > 19 - 4 * fbm(3, 1, 'hills', 2)[0]
    img[far] = hexrgb('5a4a72')
    near = Y > 24 - 2.4 * np.sin(X / N * np.pi + 0.4)
    turf = ramp(0.25 + 0.5 * fbm(8, 8, 'turf', 2), ['24361f', '365126', '4f7030', '74913f'], 6)
    img[near] = turf[near]
    wall = (X >= 5) & (X <= 18) & (Y >= 16) & (Y <= 25)
    img[wall] = mt.plaster('e3d0a8', 'iw', 0.4).albedo()[wall]
    beams = wall & ((X == 5) | (X == 18) | (X == 11) | (Y == 16) | (Y == 21))
    img[beams] = hexrgb('4b3322')
    roof = (Y >= 8) & (Y <= 16) & (np.abs(X - 11.5) <= (Y - 8) * 1.02 + 1.2)
    img[roof] = mt.shingles(['8a4a34', '9c573c', '76402f'], 'ir', 5, 5).albedo()[roof]
    img[(X >= 15) & (X <= 17) & (Y >= 6) & (Y <= 12)] = hexrgb('7d6f66')
    glow = np.exp(-(((X - 8.0) / 3.4) ** 2 + ((Y - 19) / 3.0) ** 2))
    img = img + glow[..., None] * np.array([0.32, 0.18, 0.02]) * (Y > 15)[..., None]
    img[(X >= 7) & (X <= 9) & (Y >= 18) & (Y <= 20)] = hexrgb('ffe08a')
    img[(X >= 13) & (X <= 16) & (Y >= 20) & (Y <= 25)] = hexrgb('5b3a24')
    trunk = (np.abs(X - 25 - np.sin(Y / 4) * 0.7) < 1.4) & (Y >= 13) & (Y <= 27)
    img[trunk] = hexrgb('4a3324')
    crown = np.hypot((X - 24.5) / 7.2, (Y - 9.5) / 6.6) + 0.35 * (fbm(6, 6, 'crown', 2) - 0.5) < 0.98
    leaf = fl.foliage('icon', ['7a2a1a', 'a8431f', 'd0702a', 'eba03e', 'f8cc6a'], 260, 3.0, 1.6)
    lit = np.clip(1.12 - 0.030 * (X - 18) - 0.022 * (Y - 3), 0.6, 1.2)
    img[crown] = (np.where((leaf.a > 0.5)[..., None], leaf.albedo(), hexrgb('8c351c')) * lit[..., None])[crown]
    out = Image.fromarray((np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGB').resize((256, 256), Image.NEAREST)
    out.save(Path(__file__).resolve().parents[2] / 'src/main/resources/assets/hearthwild/icon.png')


if __name__ == '__main__':
    main()
