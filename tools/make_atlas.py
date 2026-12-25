"""Paints the 8x8 material atlas used by every vehicle (512x512, 64px tiles)."""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

T = 128
rng = np.random.default_rng(7)
atlas = Image.new("RGBA", (T * 8, T * 8), (255, 0, 255, 255))


def noise(size, scale, seed):
    r = np.random.default_rng(seed)
    out = np.zeros((size, size))
    amp, total = 1.0, 0.0
    s = scale
    while s >= 1:
        n = max(2, size // s)
        g = r.random((n, n))
        img = Image.fromarray((g * 255).astype(np.uint8)).resize((size, size), Image.BICUBIC)
        out += np.asarray(img) / 255.0 * amp
        total += amp
        amp *= 0.55
        s //= 2
    return out / total


def flat(rgb, amount=0.06, scale=16, seed=1, alpha=255):
    n = noise(T, scale, seed) - 0.5
    a = np.zeros((T, T, 4))
    for i in range(3):
        a[..., i] = np.clip(rgb[i] * (1 + n * 2 * amount), 0, 255)
    a[..., 3] = alpha
    return Image.fromarray(a.astype(np.uint8), "RGBA")


def put(idx, img):
    atlas.paste(img, ((idx % 8) * T, (idx // 8) * T))


put(0, flat((250, 250, 250), 0.012, 4, 1))
put(1, flat((34, 35, 38), 0.10, 2, 2))
g = flat((40, 52, 58), 0.02, 32, 3, 105)
put(2, g)

# Cracked glass: spider web on tinted pane.
g = flat((120, 135, 140), 0.05, 32, 4, 150)
d = ImageDraw.Draw(g)
cx, cy = T * 0.45, T * 0.5
angles = np.sort(rng.random(17) * 2 * np.pi)
rings = [0.10, 0.2, 0.34, 0.5, 0.72, 0.95]
pts = {}
for i, a in enumerate(angles):
    for j, r in enumerate(rings):
        rr = r * T * (0.85 + rng.random() * 0.3)
        aa = a + (rng.random() - 0.5) * 0.12
        pts[i, j] = (cx + np.cos(aa) * rr, cy + np.sin(aa) * rr)
    d.line([(cx, cy)] + [pts[i, j] for j in range(len(rings))], fill=(235, 245, 248, 235), width=1)
for i in range(len(angles)):
    for j in range(len(rings) - 1):
        if rng.random() < 0.8:
            d.line([pts[i, j], pts[(i + 1) % len(angles), j]], fill=(225, 238, 242, 210), width=1)
put(3, g)

# Headlight: two projectors and a daytime-running strip.
g = Image.new("RGBA", (T, T), (46, 50, 56, 255))
d = ImageDraw.Draw(g)
for y in range(T):
    d.line([(0, y), (T, y)], fill=(40 + y // 5, 44 + y // 5, 50 + y // 5, 255))
for cx, r in ((T * 0.28, T * 0.24), (T * 0.66, T * 0.20)):
    for k in range(int(r), 0, -1):
        f = 1 - k / r
        c = int(110 + 145 * f)
        d.ellipse([cx - k * 0.75, T * 0.52 - k * 1.55, cx + k * 0.75, T * 0.52 + k * 1.55], fill=(c, c, min(255, c + 6), 255))
d.rectangle([4, 6, T - 5, 15], fill=(235, 240, 250, 255))
d.rectangle([T - 14, 10, T - 6, T - 12], fill=(226, 140, 40, 255))
put(4, g.filter(ImageFilter.GaussianBlur(0.7)))

# Tail light: lit bars in a dark red lens.
g = Image.new("RGBA", (T, T), (92, 8, 10, 255))
d = ImageDraw.Draw(g)
for i in range(5):
    y = 10 + i * 23
    d.rounded_rectangle([8, y, T - 34, y + 12], 5, fill=(205, 22, 20, 255))
    d.rounded_rectangle([12, y + 3, T - 38, y + 8], 3, fill=(255, 80, 66, 255))
d.rounded_rectangle([T - 28, 8, T - 6, T // 2 - 4], 4, fill=(232, 232, 232, 255))
d.rounded_rectangle([T - 28, T // 2 + 4, T - 6, T - 8], 4, fill=(236, 150, 40, 255))
put(5, g.filter(ImageFilter.GaussianBlur(0.6)))

# Honeycomb grille.
g = Image.new("RGBA", (T, T), (9, 9, 11, 255))
d = ImageDraw.Draw(g)
h = 12.8
for row in range(-1, 12):
    for col in range(-1, 12):
        x = col * h + (row % 2) * h / 2
        y = row * h * 0.87
        p = [(x + np.cos(np.pi / 6 + k * np.pi / 3) * h * 0.56, y + np.sin(np.pi / 6 + k * np.pi / 3) * h * 0.56) for k in range(6)]
        d.line(p + [p[0]], fill=(62, 64, 68, 255), width=2)
put(6, g)

g = flat((208, 212, 218), 0.05, 8, 5)
put(7, g)

# Road tread: grooves run around the tyre (texture v is across the tread).
g = flat((38, 38, 40), 0.10, 2, 6)
d = ImageDraw.Draw(g)
for y in (T * 0.27, T * 0.42, T * 0.58, T * 0.73):
    d.rectangle([0, y - 3, T, y + 3], fill=(14, 14, 15, 255))
for i in range(8):
    x = i * T / 8
    d.line([(x, 0), (x + 10, T * 0.24)], fill=(16, 16, 17, 255), width=3)
    d.line([(x + 10, T * 0.76), (x, T)], fill=(16, 16, 17, 255), width=3)
    d.line([(x + 5, T * 0.46), (x + 11, T * 0.54)], fill=(18, 18, 19, 255), width=2)
put(8, g)

g = flat((40, 40, 42), 0.07, 3, 7)
d = ImageDraw.Draw(g)
d.rectangle([0, T * 0.47, T, T * 0.485], fill=(56, 56, 58, 255))
d.rectangle([0, T * 0.93, T, T * 0.95], fill=(26, 26, 27, 255))
for i in range(4):
    d.rectangle([20 + i * 9, T * 0.62, 25 + i * 9, T * 0.72], fill=(78, 78, 80, 255))
put(9, g)

put(10, flat((232, 234, 238), 0.04, 6, 8))

# Vented brake disc with a caliper.
g = Image.new("RGBA", (T, T), (18, 18, 20, 255))
d = ImageDraw.Draw(g)
c = T / 2
for k in range(int(c * 0.98), 0, -1):
    s = 118 + int(26 * np.sin(k * 0.9))
    d.ellipse([c - k, c - k, c + k, c + k], fill=(s, s - 4, s - 10, 255))
d.ellipse([c - 27, c - 27, c + 27, c + 27], fill=(70, 70, 74, 255))
for i in range(24):
    a = i * np.pi / 12
    r = 36 + (i % 3) * 9
    d.ellipse([c + np.cos(a) * r - 2, c + np.sin(a) * r - 2, c + np.cos(a) * r + 2, c + np.sin(a) * r + 2], fill=(28, 28, 30, 255))
put(11, g)

# Seat cloth with piping.
g = flat((58, 58, 64), 0.16, 2, 9)
d = ImageDraw.Draw(g)
for i in range(5):
    y = 14 + i * 24
    d.line([(16, y), (T - 16, y)], fill=(40, 40, 45, 255), width=2)
d.rectangle([5, 5, T - 6, T - 6], outline=(150, 34, 34, 255), width=2)
put(12, g)

put(13, flat((52, 53, 57), 0.09, 2, 10))

# Ribbed cast engine block.
g = flat((150, 152, 156), 0.14, 6, 11)
d = ImageDraw.Draw(g)
for i in range(8):
    d.rectangle([0, i * 16, T, i * 16 + 4], fill=(108, 110, 114, 255))
for x, y in ((12, 12), (T - 14, 12), (12, T - 14), (T - 14, T - 14)):
    d.ellipse([x - 5, y - 5, x + 5, y + 5], fill=(60, 62, 66, 255))
put(14, g)

put(15, flat((44, 42, 40), 0.25, 10, 12))
put(16, flat((36, 36, 40), 0.22, 2, 13))

# Licence plate.
g = Image.new("RGBA", (T, T), (238, 238, 232, 255))
d = ImageDraw.Draw(g)
d.rectangle([2, 4, T - 3, T - 5], outline=(30, 44, 90, 255), width=3)
try:
    big = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 52)
    small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 17)
except OSError:
    big = small = ImageFont.load_default()
t = Image.new("RGBA", (290, 80), (0, 0, 0, 0))
ImageDraw.Draw(t).text((145, 40), "CRMPL 1", font=big, fill=(28, 40, 96, 255), anchor="mm")
t = t.resize((T - 16, 74))
g.paste(t, (8, 36), t)
d.text((T / 2, 20), "OVERWORLD", font=small, fill=(150, 30, 30, 255), anchor="mm")
put(17, g)

put(18, flat((240, 150, 30), 0.05, 6, 14))

# Gauges.
g = Image.new("RGBA", (T, T), (10, 11, 14, 255))
d = ImageDraw.Draw(g)
for cx in (T * 0.27, T * 0.73):
    cy, r = T * 0.52, T * 0.22
    d.ellipse([cx - r, cy - r * 1.6, cx + r, cy + r * 1.6], outline=(170, 176, 186, 255), width=2)
    for i in range(11):
        a = np.pi * 0.8 + i * np.pi * 1.4 / 10
        d.line([(cx + np.cos(a) * r * 0.78, cy + np.sin(a) * r * 1.25), (cx + np.cos(a) * r * 0.92, cy + np.sin(a) * r * 1.47)], fill=(235, 235, 235, 255), width=1)
    d.line([(cx, cy), (cx - r * 0.6, cy + r * 0.5)], fill=(255, 70, 40, 255), width=2)
d.rectangle([T * 0.46, T * 0.35, T * 0.54, T * 0.72], fill=(40, 120, 190, 255))
put(19, g)

# Radiator core.
g = Image.new("RGBA", (T, T), (30, 32, 34, 255))
d = ImageDraw.Draw(g)
for i in range(0, T, 4):
    d.line([(i, 0), (i, T)], fill=(74, 78, 82, 255))
for i in range(0, T, 10):
    d.line([(0, i), (T, i)], fill=(112, 116, 120, 255), width=2)
d.rectangle([0, 0, T, 12], fill=(24, 24, 26, 255))
d.rectangle([0, T - 12, T, T], fill=(24, 24, 26, 255))
d.ellipse([T * 0.2, T * 0.2, T * 0.8, T * 0.8], outline=(16, 16, 18, 255), width=5)
put(20, g)

# Bare, scraped steel.
g = flat((150, 148, 146), 0.2, 6, 15)
d = ImageDraw.Draw(g)
for _ in range(70):
    x, y = rng.random(2) * T
    d.line([(x, y), (x + rng.random() * 50 - 25, y + rng.random() * 8 - 4)], fill=(205, 204, 202, 255))
put(21, g)

put(22, flat((10, 10, 11), 0.05, 4, 16))

# Ribbed bed liner.
g = flat((44, 45, 47), 0.16, 2, 17)
d = ImageDraw.Draw(g)
for i in range(8):
    d.rectangle([0, i * 16 + 6, T, i * 16 + 10], fill=(66, 67, 70, 255))
put(23, g)

# Off-road tread blocks.
g = Image.new("RGBA", (T, T), (13, 13, 14, 255))
d = ImageDraw.Draw(g)
base = flat((46, 46, 48), 0.12, 2, 18)
mask = Image.new("L", (T, T), 0)
md = ImageDraw.Draw(mask)
for i in range(3):
    x = i * T / 3
    md.polygon([(x + 4, 0), (x + 30, 0), (x + 34, T * 0.26), (x + 8, T * 0.26)], fill=255)
    md.polygon([(x + 8, T), (x + 34, T), (x + 30, T * 0.74), (x + 4, T * 0.74)], fill=255)
    md.polygon([(x + 0, T * 0.32), (x + 22, T * 0.30), (x + 26, T * 0.48), (x + 6, T * 0.48)], fill=255)
    md.polygon([(x + 18, T * 0.52), (x + 38, T * 0.52), (x + 42, T * 0.70), (x + 20, T * 0.68)], fill=255)
g.paste(base, (0, 0), mask)
put(24, g)

put(25, flat((236, 236, 232), 0.02, 6, 19))

out = sys.argv[1]
atlas.save(out, optimize=True)
