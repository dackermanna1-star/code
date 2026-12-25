"""Draws the car texture atlas (textures/entity/car.png). Layout must match mesh/Atlas.java."""
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = Path(__file__).resolve().parent.parent / "src/main/resources/assets/crumplezone/textures/entity/car.png"
S = 4  # supersampling
random.seed(7)
np.random.seed(7)
atlas = Image.new("RGBA", (1024, 1024), (255, 255, 255, 255))


def font(size):
    for name in ("DejaVuSans-Bold.ttf", "LiberationSans-Bold.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default(size)


def tile(w, h, colour):
    img = Image.new("RGBA", (w * S, h * S), colour)
    return img, ImageDraw.Draw(img)


def put(img, x, y, w, h):
    atlas.paste(img.resize((w, h), Image.LANCZOS), (x, y))


def disc(d, cx, cy, r, fill):
    d.ellipse([(cx - r) * S, (cy - r) * S, (cx + r) * S, (cy + r) * S], fill=fill)


def box(d, x0, y0, x1, y1, fill, r=0):
    d.rounded_rectangle([x0 * S, y0 * S, x1 * S, y1 * S], radius=r * S, fill=fill)


def reflector(d, cx, cy, r):
    """A projector lamp: chrome bowl, dark ring, glass ball."""
    for i in range(14):
        t = i / 13
        g = int(90 + 150 * abs(math.sin(t * 5.2 + 0.6)))
        disc(d, cx, cy, r * (1 - 0.45 * t), (g, g + 3, g + 8, 255))
    disc(d, cx, cy, r * 0.56, (26, 28, 32, 255))
    for i in range(10):
        t = i / 9
        g = int(120 + 125 * t)
        disc(d, cx - r * 0.06 * t, cy - r * 0.10 * t, r * 0.48 * (1 - 0.75 * t), (g, g + 4, min(255, g + 12), 255))


def headlight(style):
    img, d = tile(256, 128, (20, 21, 24, 255))
    for y in range(0, 128, 2):  # faint chrome shelves
        g = 30 + int(16 * math.sin(y * 0.35))
        box(d, 0, y, 256, y + 1, (g, g, g + 3, 255))
    if style == 0:
        reflector(d, 78, 62, 44)
        reflector(d, 168, 66, 38)
        box(d, 12, 108, 244, 118, (238, 244, 252, 255), 5)
        box(d, 214, 22, 246, 96, (224, 132, 36, 255), 8)
    elif style == 1:
        reflector(d, 66, 64, 50)
        reflector(d, 178, 64, 50)
        for i in range(3):
            box(d, 116, 24 + i * 30, 128, 46 + i * 30, (240, 244, 250, 255), 3)
    elif style == 2:
        box(d, 8, 8, 248, 84, (120, 124, 130, 255), 6)
        for i in range(22):
            g = 150 + (i % 2) * 70
            box(d, 12 + i * 10.6, 12, 21 + i * 10.6, 80, (g, g + 2, g + 6, 255), 1)
        reflector(d, 128, 46, 34)
        box(d, 8, 92, 248, 120, (226, 130, 34, 255), 5)
        for i in range(24):
            box(d, 10 + i * 10, 92, 12 + i * 10, 120, (190, 98, 20, 255))
    elif style == 3:
        reflector(d, 96, 66, 52)
        reflector(d, 196, 74, 30)
        d.arc([30 * S, 2 * S, 162 * S, 130 * S], 150, 390, fill=(245, 248, 255, 255), width=5 * S)
    else:
        for i in range(3):
            box(d, 24 + i * 66, 40, 78 + i * 66, 84, (44, 46, 52, 255), 6)
            reflector(d, 51 + i * 66, 62, 20)
        d.line([(8 * S, 112 * S), (170 * S, 104 * S), (248 * S, 18 * S)], fill=(240, 248, 255, 255), width=8 * S, joint="curve")
    return img


def taillight(style):
    img, d = tile(256, 128, (92, 6, 8, 255))
    for x in range(0, 256, 4):
        for y in range(0, 128, 4):
            v = 14 if (x // 4 + y // 4) % 2 else 0
            box(d, x, y, x + 3, y + 3, (104 + v, 8, 10, 255))
    glow, core = (214, 18, 20, 255), (255, 74, 60, 255)
    if style == 0:
        box(d, 10, 12, 246, 58, glow, 12)
        box(d, 18, 22, 238, 34, core, 6)
        box(d, 10, 68, 120, 116, (222, 124, 30, 255), 10)
        box(d, 132, 68, 246, 116, (214, 216, 220, 255), 10)
    elif style == 1:
        for i in range(3):
            box(d, 10 + i * 82, 12, 78 + i * 82, 116, glow, 6)
            box(d, 34 + i * 82, 20, 54 + i * 82, 108, core, 6)
    elif style == 2:
        box(d, 6, 6, 250, 76, glow, 8)
        for i in range(12):
            box(d, 14 + i * 20, 12, 24 + i * 20, 70, core, 3)
        box(d, 6, 84, 250, 122, (214, 216, 220, 255), 6)
    elif style == 3:
        disc(d, 72, 64, 52, glow)
        disc(d, 72, 64, 36, (120, 8, 10, 255))
        disc(d, 72, 64, 24, core)
        box(d, 136, 12, 246, 60, (222, 124, 30, 255), 8)
        box(d, 136, 68, 246, 116, (214, 216, 220, 255), 8)
    else:
        box(d, 0, 40, 256, 88, (30, 4, 6, 255))
        for i in range(2):
            box(d, 4, 46 + i * 20, 252, 60 + i * 20, glow, 5)
            box(d, 8, 50 + i * 20, 248, 55 + i * 20, core, 2)
    return img


def honeycomb():
    img, d = tile(256, 128, (13, 14, 16, 255))
    r = 9.5
    dx, dy = r * 1.5, r * math.sqrt(3)
    for i in range(-1, 20):
        for j in range(-1, 9):
            cx, cy = i * dx, j * dy + (dy / 2 if i % 2 else 0)
            for rr, c in ((r * 0.98, (58, 60, 65, 255)), (r * 0.86, (30, 31, 34, 255)), (r * 0.76, (6, 6, 7, 255))):
                d.polygon([((cx + rr * math.cos(math.pi / 3 * k)) * S, (cy + rr * math.sin(math.pi / 3 * k)) * S) for k in range(6)], fill=c)
    return img


def slats():
    img, d = tile(256, 128, (9, 10, 11, 255))
    for i in range(6):
        y = 6 + i * 21
        for k in range(10):
            g = int(70 + 170 * math.sin(math.pi * (k + 0.5) / 10))
            box(d, 0, y + k, 256, y + k + 1.1, (g, g + 2, g + 5, 255))
    return img


def truck_grille():
    img, d = tile(256, 128, (10, 11, 12, 255))
    for i in range(32):
        box(d, i * 8, 0, i * 8 + 2, 128, (40, 42, 45, 255))
    for i in range(16):
        box(d, 0, i * 8, 256, i * 8 + 2, (34, 35, 38, 255))
    for y in (18, 56, 94):
        for k in range(16):
            g = int(80 + 165 * math.sin(math.pi * (k + 0.5) / 16))
            box(d, 0, y + k, 256, y + k + 1.1, (g, g + 2, g + 5, 255))
    return img


def plate(text, bg, fg, band):
    img, d = tile(256, 64, (30, 30, 32, 255))
    box(d, 2, 2, 254, 62, bg, 6)
    box(d, 2, 2, 254, 13, band, 5)
    f = font(38 * S)
    b = d.textbbox((0, 0), text, font=f)
    d.text(((256 * S - b[2] - b[0]) / 2, 15 * S - b[1] + 5 * S), text, font=f, fill=fg)
    return img


def tyre(offroad):
    """One segment of tread; v runs across the profile from the outer bead to the inner one."""
    img, d = tile(64, 256, (54, 54, 56, 255))
    # Profile rows, in equal steps of the lathe: bead, wall, wall, shoulder, tread edge, tread, tread, tread, tread edge ...
    step = 256 / 12
    for i in range(0, 256, 1):
        t = i / 256
        wall = t < 3.2 / 12 or t > 8.8 / 12
        g = 40 + (6 if wall else 0) + int(4 * math.sin(i * 0.9))
        box(d, 0, i, 64, i + 1, (g, g, g + 1, 255))
    for ring in (1.3, 2.4, 9.6, 10.7):
        box(d, 0, ring * step, 64, ring * step + 2, (66, 66, 68, 255))
    dark = (15, 15, 16, 255)
    a, z = 3.4 * step, 8.6 * step
    if offroad:
        for k in range(5):
            y = a + (z - a) * k / 5
            box(d, 0 if k % 2 else 34, y, 30 if k % 2 else 64, y + (z - a) / 5 * 0.82, (64, 64, 66, 255), 4)
            box(d, 0, y + (z - a) / 5 * 0.84, 64, y + (z - a) / 5, dark)
        box(d, 28, a, 37, z, dark)
        box(d, 20, 2.7 * step, 44, a, dark)
        box(d, 20, z, 44, 9.3 * step, dark)
    else:
        for k in (0.22, 0.42, 0.58, 0.78):
            y = a + (z - a) * k
            box(d, 0, y - 3, 64, y + 3, dark)
        for y0, y1 in ((a, a + (z - a) * 0.2), (a + (z - a) * 0.8, z)):
            box(d, 26, y0 - 6, 32, y1 + 6, dark)
        for k in range(3):
            d.line([(k * 24 * S, (a + (z - a) * 0.44) * S), ((k * 24 + 14) * S, (a + (z - a) * 0.56) * S)], fill=dark, width=2 * S)
    return img


def gauges():
    img, d = tile(256, 128, (6, 7, 9, 255))
    for cx, n, major in ((70, 8, "x1000"), (186, 13, "km/h")):
        disc(d, cx, 66, 56, (28, 30, 34, 255))
        disc(d, cx, 66, 53, (8, 9, 11, 255))
        for i in range(n * 5 + 1):
            t = i / (n * 5)
            a = math.radians(140 + 260 * t)
            long = i % 5 == 0
            r0 = 40 if long else 46
            red = cx == 70 and t > 0.8
            c = (238, 60, 48, 255) if red else (226, 232, 240, 255)
            d.line([((cx + r0 * math.cos(a)) * S, (66 + r0 * math.sin(a)) * S), ((cx + 51 * math.cos(a)) * S, (66 + 51 * math.sin(a)) * S)], fill=c,
                   width=(2 if long else 1) * S)
        f = font(9 * S)
        b = d.textbbox((0, 0), major, font=f)
        d.text((cx * S - b[2] / 2, 88 * S), major, font=f, fill=(150, 160, 172, 255))
        a = math.radians(152)
        d.line([(cx * S, 66 * S), ((cx + 42 * math.cos(a)) * S, (66 + 42 * math.sin(a)) * S)], fill=(255, 96, 40, 255), width=3 * S)
        disc(d, cx, 66, 7, (40, 42, 46, 255))
    return img


def screen():
    img, d = tile(256, 128, (12, 18, 26, 255))
    d.line([(20 * S, 128 * S), (70 * S, 70 * S), (150 * S, 60 * S), (190 * S, 0)], fill=(70, 130, 210, 255), width=9 * S, joint="curve")
    for x0, y0, x1, y1 in ((0, 40, 256, 34), (110, 128, 120, 0), (0, 96, 256, 104), (40, 0, 48, 128)):
        d.line([(x0 * S, y0 * S), (x1 * S, y1 * S)], fill=(44, 58, 74, 255), width=3 * S)
    d.polygon([(108 * S, 56 * S), (118 * S, 74 * S), (108 * S, 69 * S), (98 * S, 74 * S)], fill=(255, 255, 255, 255))
    box(d, 188, 8, 250, 120, (24, 32, 44, 255), 5)
    for i in range(4):
        box(d, 196, 16 + i * 26, 242, 34 + i * 26, (46, 66, 92, 255), 4)
    return img


def cracks():
    """Spider-web fracture on transparent glass."""
    img, d = tile(256, 256, (0, 0, 0, 0))
    for cx, cy in ((92, 110), (178, 160)):
        spokes = [2 * math.pi * k / 17 + random.uniform(-0.1, 0.1) for k in range(17)]
        for a in spokes:
            x, y = cx, cy
            r = 0
            while r < 150:
                r += random.uniform(10, 24)
                nx, ny = cx + r * math.cos(a + random.uniform(-0.05, 0.05)), cy + r * math.sin(a + random.uniform(-0.05, 0.05))
                d.line([(x * S, y * S), (nx * S, ny * S)], fill=(235, 245, 250, max(0, int(235 - r * 1.3))), width=S)
                x, y = nx, ny
        for r in (8, 15, 25, 38, 55, 78):
            pts = [((cx + r * random.uniform(0.85, 1.12) * math.cos(a)) * S, (cy + r * random.uniform(0.85, 1.12) * math.sin(a)) * S) for a in spokes]
            d.line(pts + pts[:1], fill=(235, 245, 250, int(225 - r * 2)), width=S)
        disc(d, cx, cy, 5, (240, 248, 252, 230))
    return img


for i in range(5):
    put(headlight(i), 0, i * 128, 256, 128)
    put(taillight(i), 256, i * 128, 256, 128)
white, ink = (236, 238, 240, 255), (24, 34, 70, 255)
plates = [("MRD 482", white, ink, (40, 80, 160, 255)), ("V8 NOISE", (242, 178, 40, 255), (20, 20, 22, 255), (30, 30, 32, 255)),
          ("HAUL 1T", white, (150, 30, 24, 255), (150, 30, 24, 255)), ("PIP 001", white, ink, (40, 150, 90, 255)),
          ("CRUMPLE", (24, 25, 28, 255), (230, 232, 236, 255), (120, 200, 40, 255))]
for i, p in enumerate(plates):
    put(plate(*p), 512, i * 64, 256, 64)
put(honeycomb(), 0, 640, 256, 128)
put(slats(), 256, 640, 256, 128)
put(truck_grille(), 512, 640, 256, 128)
put(tyre(False), 768, 0, 64, 256)
put(tyre(True), 832, 0, 64, 256)
put(gauges(), 0, 896, 256, 128)
put(screen(), 256, 896, 256, 128)
img = cracks().resize((256, 256), Image.LANCZOS)
atlas.paste(img, (512, 768))
OUT.parent.mkdir(parents=True, exist_ok=True)
atlas.save(OUT, optimize=True)
print("wrote", OUT, OUT.stat().st_size)
