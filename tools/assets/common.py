"""Shared drawing helpers for the CasinoCraft asset generator."""
from __future__ import annotations

import json
import math
import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "src/main/resources/assets/casinocraft"
DATA = ROOT / "src/main/resources/data"
SS = 4  # supersampling factor

FONTS = {
    "sign": ["/usr/share/fonts/opentype/inter/InterDisplay-BlackItalic.otf", "DejaVuSans-BoldOblique.ttf"],
    "bold": ["/usr/share/fonts/opentype/inter/InterDisplay-Black.otf", "DejaVuSans-Bold.ttf"],
    "serif": ["/usr/share/fonts/truetype/crosextra/Caladea-Bold.ttf", "DejaVuSerif-Bold.ttf"],
    "script": ["/usr/share/fonts/truetype/crosextra/Caladea-BoldItalic.ttf", "DejaVuSerif-BoldItalic.ttf"],
}


def font(kind: str, size: float) -> ImageFont.FreeTypeFont:
    for name in FONTS[kind]:
        try:
            return ImageFont.truetype(name, max(int(round(size)), 1))
        except OSError:
            continue
    raise SystemExit(f"No font available for '{kind}', tried {FONTS[kind]}")


def rgb(value) -> tuple[int, int, int]:
    if isinstance(value, str):
        value = value.lstrip("#")
        return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))
    return tuple(value[:3])


def mix(a, b, t):
    a, b = rgb(a), rgb(b)
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def save(image: Image.Image, path: str, meta: dict | None = None) -> None:
    target = ASSETS / "textures" / path
    target.parent.mkdir(parents=True, exist_ok=True)
    image.save(target, optimize=True)
    if meta is not None:
        write_json(target.with_name(target.name + ".mcmeta"), meta)


def write_json(path: Path, value) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2) + "\n", encoding="utf-8")


def gradient(size, top, bottom, horizontal=False) -> Image.Image:
    w, h = size
    t = np.linspace(0, 1, w if horizontal else h)[:, None]
    line = np.array(rgb(top))[None] * (1 - t) + np.array(rgb(bottom))[None] * t
    data = np.repeat(line[None], h, 0) if horizontal else np.repeat(line[:, None], w, 1)
    return Image.fromarray(data.round().astype(np.uint8), "RGB")


def multi_gradient(size, stops, horizontal=False) -> Image.Image:
    w, h = size
    n = w if horizontal else h
    t = np.linspace(0, 1, n)
    xs = [s[0] for s in stops]
    line = np.stack([np.interp(t, xs, [rgb(s[1])[c] for s in stops]) for c in range(3)], 1)
    data = np.repeat(line[None], h, 0) if horizontal else np.repeat(line[:, None], w, 1)
    return Image.fromarray(data.round().astype(np.uint8), "RGB")


def noise(size, scale, seed, octaves=3) -> np.ndarray:
    """Tileable value noise in [0, 1]."""
    rng = np.random.default_rng(seed)
    w, h = size
    out = np.zeros((h, w))
    total = 0
    for octave in range(octaves):
        cw, ch = max(int(scale[0] * 2 ** octave), 1), max(int(scale[1] * 2 ** octave), 1)
        grid = rng.random((ch, cw))
        ys, xs = np.arange(h) * ch / h, np.arange(w) * cw / w
        y0, x0 = ys.astype(int), xs.astype(int)
        fy, fx = (ys - y0)[:, None], (xs - x0)[None]
        fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
        a = grid[y0 % ch][:, x0 % cw]
        b = grid[y0 % ch][:, (x0 + 1) % cw]
        c = grid[(y0 + 1) % ch][:, x0 % cw]
        d = grid[(y0 + 1) % ch][:, (x0 + 1) % cw]
        amp = 0.5 ** octave
        out += amp * ((a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy)
        total += amp
    return out / total


def tint(field: np.ndarray, dark, light) -> Image.Image:
    a, b = np.array(rgb(dark), float), np.array(rgb(light), float)
    data = a + (b - a) * np.clip(field, 0, 1)[..., None]
    return Image.fromarray(data.round().astype(np.uint8), "RGB")


class Art:
    """A supersampled RGBA canvas using logical pixel coordinates."""

    def __init__(self, w: int, h: int, background=None):
        self.w, self.h = w, h
        self.image = Image.new("RGBA", (w * SS, h * SS), (0, 0, 0, 0))
        if background is not None:
            self.image.paste(Image.new("RGBA", self.image.size, rgb(background) + (255,)))

    def mask(self, painter) -> Image.Image:
        mask = Image.new("L", self.image.size, 0)
        painter(ImageDraw.Draw(mask), lambda *v: [c * SS for c in v])
        return mask

    def ellipse(self, x0, y0, x1, y1):
        return self.mask(lambda d, s: d.ellipse(s(x0, y0, x1, y1), fill=255))

    def rect(self, x0, y0, x1, y1, radius=0):
        return self.mask(lambda d, s: d.rounded_rectangle([x0 * SS, y0 * SS, x1 * SS - 1, y1 * SS - 1], radius * SS, fill=255))

    def polygon(self, points):
        return self.mask(lambda d, s: d.polygon([(x * SS, y * SS) for x, y in points], fill=255))

    def line(self, points, width):
        def paint(d, s):
            scaled = [(x * SS, y * SS) for x, y in points]
            d.line(scaled, fill=255, width=int(width * SS), joint="curve")
            for x, y in (scaled[0], scaled[-1]):
                r = width * SS / 2
                d.ellipse([x - r, y - r, x + r, y + r], fill=255)
        return self.mask(paint)

    def text_mask(self, text, cx, cy, size, kind="bold", stretch=1.0, spacing=0.0):
        f = font(kind, size * SS)
        if spacing:
            widths = [f.getlength(ch) + spacing * SS for ch in text]
            total = sum(widths) - spacing * SS
        else:
            widths, total = None, f.getlength(text)
        box = f.getbbox(text)
        layer = Image.new("L", (int(total) + 8 * SS, int(box[3] - box[1]) + 8 * SS), 0)
        d = ImageDraw.Draw(layer)
        if widths:
            x = 4 * SS
            for ch, width in zip(text, widths):
                d.text((x, 4 * SS - box[1]), ch, font=f, fill=255)
                x += width
        else:
            d.text((4 * SS - box[0], 4 * SS - box[1]), text, font=f, fill=255)
        if stretch != 1.0:
            layer = layer.resize((max(int(layer.width * stretch), 1), layer.height), Image.LANCZOS)
        mask = Image.new("L", self.image.size, 0)
        mask.paste(layer, (int(cx * SS - layer.width / 2), int(cy * SS - layer.height / 2)))
        return mask

    def fill(self, mask, paint, alpha=1.0):
        if isinstance(paint, Image.Image):
            layer = paint.convert("RGBA").resize(self.image.size, Image.BILINEAR)
        else:
            layer = Image.new("RGBA", self.image.size, rgb(paint) + (255,))
        a = mask if alpha >= 1 else mask.point(lambda v: int(v * alpha))
        layer.putalpha(a)
        self.image.alpha_composite(layer)
        return self

    def shade(self, mask, top, bottom, outline=None, width=0.0, gloss=0.0):
        """Fills a mask with a vertical gradient fitted to it, plus an optional outline and glossy top light."""
        box = mask.getbbox()
        if box is None:
            return self
        if outline is not None and width > 0:
            self.fill(grow(mask, width), outline)
        layer = Image.new("RGB", self.image.size)
        layer.paste(gradient((box[2] - box[0], box[3] - box[1]), top, bottom), box[:2])
        self.fill(mask, layer)
        if gloss > 0:
            w, h = box[2] - box[0], box[3] - box[1]
            light = Image.new("L", self.image.size, 0)
            ImageDraw.Draw(light).ellipse([box[0] + w * 0.12, box[1] + h * 0.05, box[2] - w * 0.12, box[1] + h * 0.5], fill=int(255 * gloss))
            light = light.filter(ImageFilter.GaussianBlur(max(w, h) * 0.03))
            self.fill(ImageChops.multiply(light, mask), "#ffffff")
        return self

    def glow(self, mask, color, radius, strength=1.0):
        soft = grow(mask, radius * 0.3).filter(ImageFilter.GaussianBlur(radius * SS * 0.6))
        return self.fill(soft.point(lambda v: min(int(v * strength), 255)), color)

    def paste(self, art: Image.Image, x, y, w, h):
        scaled = art.resize((int(w * SS), int(h * SS)), Image.LANCZOS)
        self.image.alpha_composite(scaled, (int(x * SS), int(y * SS)))
        return self

    def finish(self, opaque=False) -> Image.Image:
        # Premultiplied downsampling keeps dark fringes away from transparent edges.
        data = np.asarray(self.image, dtype=np.float64)
        alpha = data[..., 3:4] / 255
        packed = np.concatenate([data[..., :3] * alpha, data[..., 3:4]], -1)
        packed = packed.reshape(self.h, SS, self.w, SS, 4).mean((1, 3))
        a = packed[..., 3:4] / 255
        color = np.where(a > 0, packed[..., :3] / np.maximum(a, 1e-6), 0)
        out = Image.fromarray(np.concatenate([color, packed[..., 3:4]], -1).round().clip(0, 255).astype(np.uint8), "RGBA")
        return out.convert("RGB") if opaque else out


def grow(mask: Image.Image, amount: float) -> Image.Image:
    """Dilates a mask by roughly {amount} logical pixels with round corners."""
    r = amount * SS
    if r <= 0:
        return mask
    soft = mask.filter(ImageFilter.GaussianBlur(r * 0.6))
    return ImageChops.lighter(soft.point(lambda v: 255 if v > 24 else int(v * 10)), mask)


def star_points(cx, cy, outer, inner, n=5, rotation=-math.pi / 2):
    points = []
    for i in range(n * 2):
        r = outer if i % 2 == 0 else inner
        a = rotation + i * math.pi / n
        points.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return points
