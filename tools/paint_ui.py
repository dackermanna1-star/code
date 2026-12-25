#!/usr/bin/env python3
"""Draws the soft shapes of the dialogue window: white with alpha, tinted and nine-sliced in the game."""
import json
import numpy as np
from PIL import Image, ImageFilter

OUT = 'src/client/resources/assets/alice/textures/gui/'


def rounded(size, inset, radius, softness=1.0):
    """Coverage of a rounded square, from its signed distance."""
    c = (np.arange(size) + 0.5) - size / 2
    x, y = np.meshgrid(np.abs(c), np.abs(c))
    half = size / 2 - inset - radius
    dx, dy = np.maximum(x - half, 0), np.maximum(y - half, 0)
    distance = np.hypot(dx, dy) - radius
    return np.clip(0.5 - distance / softness, 0, 1)


def save(name, alpha):
    a = (np.clip(alpha, 0, 1) * 255 + 0.5).astype('uint8')
    white = np.full_like(a, 255)
    Image.fromarray(np.dstack([white, white, white, a])).save(OUT + name + '.png', optimize=True)
    json.dump({'texture': {'blur': True, 'clamp': True}}, open(OUT + name + '.png.mcmeta', 'w'))


fill = rounded(96, 1, 31)
save('panel', fill)
save('border', fill * (1 - rounded(96, 6.0, 26.0)))
shadow = Image.fromarray((rounded(144, 40, 24) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(15))
save('shadow', np.asarray(shadow) / 255.0)
save('dot', rounded(64, 6, 26, 2.0))
glow = (np.arange(128) + 0.5) - 64
gx, gy = np.meshgrid(glow, glow)
save('glow', np.clip(1 - np.hypot(gx, gy) / 62, 0, 1) ** 2)
