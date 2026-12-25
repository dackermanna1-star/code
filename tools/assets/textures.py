"""Every texture used by the mod except the slot symbols themselves."""
from __future__ import annotations

import math
import os
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import symbols
from common import ASSETS, Art, gradient, mix, multi_gradient, noise, save, star_points, tint

WHEEL_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26]
RED = {1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36}
RED_COLOR, BLACK_COLOR, GREEN_COLOR = "#b3141f", "#17171c", "#0f7a3c"


# --- tileable cabinet materials (64 texels per block) ------------------------------------------------------------

def materials():
    n = 64
    y = np.linspace(0, 1, n)[:, None] * np.ones((1, n))
    x = np.linspace(0, 1, n)[None] * np.ones((n, 1))

    brushed = noise((n, n), (2, 32), 1, 2)
    save(tint(brushed * 0.5 + 0.25 + 0.15 * np.sin(x * math.tau), "#8a5a0c", "#ffdf7c"), "block/gold.png")
    save(tint(noise((n, n), (2, 32), 2, 2) * 0.45 + 0.35, "#5d6470", "#eef2f7"), "block/chrome.png")
    for name, seed, dark, light in (("burgundy", 3, "#3d0610", "#8e1a2c"), ("blue_lacquer", 4, "#0c1444", "#2b48b4"), ("black_gloss", 5, "#08080c", "#2a2a36")):
        save(tint(noise((n, n), (3, 3), seed, 3) * 0.5 + 0.3, dark, light), f"block/{name}.png")

    grain = noise((n, n), (2, 16), 6, 4)
    rings = 0.5 + 0.5 * np.sin((y * 5 + grain * 1.6) * math.tau)
    save(tint(0.25 + rings * 0.35 + noise((n, n), (4, 32), 7, 2) * 0.3, "#2a1309", "#8a4f26"), "block/walnut.png")
    rng = np.random.default_rng(8)
    save(tint(0.35 + rng.random((n, n)) * 0.3 + noise((n, n), (8, 8), 9, 2) * 0.2, "#04401f", "#128a4a"), "block/felt.png")
    leather = noise((n, n), (16, 16), 10, 2)
    save(tint(np.abs(leather - 0.5) * 2.2 + 0.15, "#1c0d08", "#5b3322"), "block/leather.png")
    save(Image.new("RGB", (16, 16), (5, 7, 10)), "block/screen.png")


def bulbs(name, color, frames=4):
    """A strip of chasing marquee bulbs; tiles horizontally and vertically."""
    sheet = Image.new("RGB", (64, 64 * frames))
    for frame in range(frames):
        a = Art(64, 64, mix(color, "#000000", 0.86))
        for i in range(4):
            for j in range(4):
                lit = (i + j) % frames == frame
                cx, cy = i * 16 + 8, j * 16 + 8
                shape = a.ellipse(cx - 5, cy - 5, cx + 5, cy + 5)
                if lit:
                    a.glow(shape, color, 5, 0.9).shade(shape, "#ffffff", mix(color, "#ffffff", 0.35))
                else:
                    a.shade(shape, mix(color, "#000000", 0.25), mix(color, "#000000", 0.55))
        sheet.paste(a.finish(True), (0, 64 * frame))
    save(sheet, f"block/{name}.png", {"animation": {"frametime": 4, "width": 64, "height": 64}})


def neon(name, color):
    save(multi_gradient((16, 16), [(0, mix(color, "#000000", 0.2)), (0.5, mix(color, "#ffffff", 0.65)), (1, mix(color, "#000000", 0.2))]), f"block/{name}.png")


# --- fitted artwork ------------------------------------------------------------------------------------------------

def rays(a: Art, cx, cy, c1, c2, count=28, phase=0.0):
    for i in range(count):
        t0, t1 = (i + phase) / count * math.tau, (i + 0.5 + phase) / count * math.tau
        r = max(a.w, a.h) * 1.5
        a.fill(a.polygon([(cx, cy), (cx + r * math.cos(t0), cy + r * math.sin(t0)), (cx + r * math.cos(t1), cy + r * math.sin(t1))]), c1 if i % 2 else c2)


def sign(name, text, w, h, base, accent, glow_color, size, frames=4, kind="sign", stretch=1.0):
    """An illuminated marquee sign with chasing bulbs around the edge."""
    sheet = Image.new("RGB", (w, h * frames))
    pitch = 16
    cols, rows = w // pitch, h // pitch
    spots = [(i * pitch + 8, 7) for i in range(cols)] + [(w - 7, j * pitch + 8) for j in range(1, rows - 1)]
    spots += [(i * pitch + 8, h - 7) for i in reversed(range(cols))] + [(7, j * pitch + 8) for j in reversed(range(1, rows - 1))]
    for frame in range(frames):
        a = Art(w, h, base)
        rays(a, w / 2, h * 0.55, mix(base, accent, 0.55), base, 36)
        a.fill(a.rect(0, 0, w, h * 0.45), "#ffffff", 0.05)
        ring = a.rect(1, 1, w - 1, h - 1, 5)
        inner = a.rect(13, 13, w - 13, h - 13, 5)
        frame_mask = Image.composite(Image.new("L", ring.size, 0), ring, inner)
        a.fill(frame_mask, "#1a0508").fill(frame_mask, "#c98a1a", 0.35)
        for index, (x, y) in enumerate(spots):
            lit = (index + frame) % 2 == 0 if frames == 2 else (index - frame) % frames < 2
            shape = a.ellipse(x - 4, y - 4, x + 4, y + 4)
            if lit:
                a.glow(shape, "#ffc34a", 4, 0.9).fill(shape, "#fffbe2")
            else:
                a.fill(shape, "#8a5a14")
        label = a.text_mask(text, w / 2, h / 2 + 1, size, kind, stretch)
        a.glow(label, glow_color, 7, 0.9)
        a.shade(label, "#ffffff", accent, mix(base, "#000000", 0.6), 2.5)
        sheet.paste(a.finish(True), (0, h * frame))
    save(sheet, f"block/{name}.png", {"animation": {"frametime": 5, "width": w, "height": h}})


def slot_belly():
    a = Art(160, 96, "#4c0312")
    rays(a, 80, 58, "#a80f26", "#5a0616", 32)
    glow = a.ellipse(30, 10, 130, 106)
    a.glow(glow, "#ff7a2a", 12, 0.35)
    for x, s, rot in ((34, 50, 14), (126, 50, -14), (80, 74, 0)):
        art = symbols.seven().rotate(rot, Image.BICUBIC, expand=True)
        a.paste(art, x - s / 2 - (6 if rot else 0), 50 - s / 2, s * art.width / 128, s * art.height / 128)
    for x, y, s in ((14, 16, 5), (62, 14, 4), (100, 14, 4), (147, 18, 5), (16, 82, 4), (146, 82, 4), (56, 86, 3), (106, 86, 3)):
        a.fill(a.polygon(star_points(x, y, s * 1.6, s * 0.4, 4)), "#fff2b0")
    save(a.finish(True), "block/slot_belly.png")


def slot_deck():
    a = Art(208, 64)
    a.image.paste(gradient(a.image.size, "#2c2c38", "#0d0d13"))
    a.fill(a.rect(3, 3, 205, 61, 4), "#d99a26", 0.9).fill(a.rect(4.5, 4.5, 203.5, 59.5, 3), "#14141b")
    for x, label in ((29, "LINES"), (67, "BET"), (105, "MAX"), (170, "SPIN")):
        a.fill(a.text_mask(label, x, 13, 9, "bold"), "#ffe2a0")
    save(a.finish(True), "block/slot_deck.png")


def coin_slot():
    a = Art(32, 80)
    a.image.paste(gradient(a.image.size, "#dfe5ec", "#7d8794"))
    a.fill(a.rect(1, 1, 31, 79, 3), "#4b5360", 0.35).fill(a.rect(2.5, 2.5, 29.5, 77.5, 2), "#b9c2cd")
    a.fill(a.text_mask("COINS", 16, 9, 7.5), "#232a33")
    a.shade(a.rect(12, 16, 20, 42, 3), "#6b7480", "#3b434e").fill(a.rect(14.6, 18, 17.4, 40, 1), "#000000")
    a.fill(a.polygon([(16, 53), (9, 46), (23, 46)]), "#28d95e")
    a.fill(a.rect(4, 58, 28, 73, 2), "#0c0f13").fill(a.rect(6, 64, 26, 67, 1), "#28d95e")
    save(a.finish(True), "block/coin_slot.png")


def pusher_backboard():
    w, h = 384, 176
    a = Art(w, h)
    a.image.paste(multi_gradient(a.image.size, [(0, "#1a0b52"), (0.55, "#3a1a9c"), (1, "#0b3a86")]))
    rays(a, w / 2, h * 0.9, "#4a2ac2", "#2b1482", 40)
    rng = np.random.default_rng(12)
    for _ in range(70):
        x, y, s = rng.random() * w, rng.random() * h, 0.8 + rng.random() * 1.8
        a.fill(a.ellipse(x - s, y - s, x + s, y + s), "#ffffff", 0.35 + rng.random() * 0.5)
    label = a.text_mask("GOLD RUSH", w / 2, 88, 41, "sign", 1.05)
    a.glow(label, "#ff9a1f", 9, 0.9).shade(label, "#fff6bf", "#ff9f1a", "#3b1200", 3)
    for i, x in enumerate((40, 344)):
        a.paste(symbols.diamond(), x - 26, 60 + i * 4, 52, 52)
    save(a.finish(True), "block/pusher_backboard.png")


def pusher_belly():
    w, h = 384, 96
    a = Art(w, h, "#0b1040")
    rays(a, w / 2, h * 1.1, "#2a3fb8", "#111a62", 44)
    rng = np.random.default_rng(4)
    heap = sorted(((rng.normal(w / 2, w / 5), h - 4 - rng.random() * 44) for _ in range(150)), key=lambda p: p[1])
    for x, y in heap:
        if abs(x - w / 2) / (w / 2) + (h - y) / h > 0.98:
            continue
        shape = a.ellipse(x - 12, y - 6, x + 12, y + 6)
        a.fill(a.ellipse(x - 12, y - 3, x + 12, y + 9), "#7a4a06").shade(shape, "#ffe98a", "#e09a12", "#6b3f04", 0.8)
        a.fill(a.ellipse(x - 7, y - 3.2, x + 7, y + 3.2), "#ffd34a", 0.8)
    for x, y, s in ((40, 24, 8), (344, 24, 8), (96, 16, 5), (288, 16, 5), (150, 30, 4), (236, 28, 4)):
        a.fill(a.polygon(star_points(x, y, s * 1.6, s * 0.35, 4)), "#fff8d0")
    save(a.finish(True), "block/pusher_belly.png")


def pusher_deck():
    w, h = 384, 320
    a = Art(w, h)
    a.image.paste(tint(noise(a.image.size, (6, 160), 15, 2) * 0.4 + 0.3, "#5c6472", "#c9d2de").convert("RGBA"))
    for i in range(12):
        a.fill(a.rect(i * 32 + 15.4, 0, i * 32 + 16.6, h), "#2c3340", 0.35)
    a.fill(a.rect(0, h - 14, w, h), "#101319")
    for i in range(-1, 26):
        a.fill(a.polygon([(i * 16, h), (i * 16 + 8, h), (i * 16 + 22, h - 14), (i * 16 + 14, h - 14)]), "#f0b01e")
    save(a.finish(True), "block/pusher_deck.png")


def pusher_controls():
    a = Art(416, 48)
    a.image.paste(gradient(a.image.size, "#2b2f45", "#0d0f1a"))
    a.fill(a.rect(2, 2, 414, 46, 5), "#d99a26").fill(a.rect(4, 4, 412, 44, 4), "#121522")
    for x, label in ((70, "LEFT"), (208, "DROP"), (346, "RIGHT")):
        a.fill(a.text_mask(label, x, 36, 10, "bold"), "#ffe2a0")
    save(a.finish(True), "block/pusher_controls.png")


def roulette_apron():
    """Inlaid front of the roulette table; spans all three blocks."""
    w, h = 768, 48
    a = Art(w, h)
    grain = noise(a.image.size, (8, 10), 21, 4)
    a.image.paste(tint(0.3 + grain * 0.5, "#2a1309", "#8a4f26").convert("RGBA"))
    a.fill(a.rect(0, 3, w, 5), "#e0a52e").fill(a.rect(0, h - 5, w, h - 3), "#e0a52e")
    for i in range(12):
        cx = 32 + i * 64
        suit = i % 4
        color = "#c4202e" if suit in (0, 2) else "#111116"
        a.shade(a.polygon([(cx, 9), (cx + 17, 24), (cx, 39), (cx - 17, 24)]), "#ffe08a", "#b87a14")
        a.fill(a.polygon([(cx, 11.5), (cx + 14, 24), (cx, 36.5), (cx - 14, 24)]), "#f3ead6")
        draw_suit(a, suit, cx, 24, 7, color)
    save(a.finish(True), "block/roulette_apron.png")


def draw_suit(a: Art, suit, cx, cy, s, color):
    if suit == 0:  # heart
        a.fill(a.ellipse(cx - s, cy - s, cx + 0.1 * s, cy + 0.2 * s), color).fill(a.ellipse(cx - 0.1 * s, cy - s, cx + s, cy + 0.2 * s), color)
        a.fill(a.polygon([(cx - 0.93 * s, cy - 0.1 * s), (cx + 0.93 * s, cy - 0.1 * s), (cx, cy + s)]), color)
    elif suit == 1:  # spade
        a.fill(a.ellipse(cx - s, cy - 0.2 * s, cx + 0.1 * s, cy + 0.8 * s), color).fill(a.ellipse(cx - 0.1 * s, cy - 0.2 * s, cx + s, cy + 0.8 * s), color)
        a.fill(a.polygon([(cx - 0.95 * s, cy + 0.2 * s), (cx + 0.95 * s, cy + 0.2 * s), (cx, cy - s)]), color)
        a.fill(a.polygon([(cx, cy), (cx + 0.4 * s, cy + s), (cx - 0.4 * s, cy + s)]), color)
    elif suit == 2:  # diamond
        a.fill(a.polygon([(cx, cy - s), (cx + 0.75 * s, cy), (cx, cy + s), (cx - 0.75 * s, cy)]), color)
    else:  # club
        for ox, oy in ((0, -0.5), (-0.5, 0.2), (0.5, 0.2)):
            a.fill(a.ellipse(cx + (ox - 0.45) * s, cy + (oy - 0.45) * s, cx + (ox + 0.45) * s, cy + (oy + 0.45) * s), color)
        a.fill(a.polygon([(cx, cy), (cx + 0.4 * s, cy + s), (cx - 0.4 * s, cy + s)]), color)


# --- textures for the dynamic parts ----------------------------------------------------------------------------------

def slot_reels():
    """Symbols on ivory reel paper: five columns, two rows, in SlotSymbol order."""
    sheet = Image.new("RGB", (640, 256))
    for index, (_, draw) in enumerate(symbols.ALL):
        a = Art(128, 128)
        a.image.paste(multi_gradient(a.image.size, [(0, "#efe6d2"), (0.12, "#fffdf5"), (0.88, "#fffdf5"), (1, "#efe6d2")], True))
        a.fill(a.rect(0, 0, 128, 1), "#c9bda2").fill(a.rect(0, 127, 128, 128), "#c9bda2")
        a.paste(draw(), 6, 6, 116, 116)
        sheet.paste(a.finish(True), (index % 5 * 128, index // 5 * 128))
    save(sheet, "entity/slot_reels.png", {"texture": {"blur": True}})
    icons = Image.new("RGBA", (48 * 10, 48))
    for index, (_, draw) in enumerate(symbols.ALL):
        icons.paste(draw().resize((48, 48), Image.LANCZOS), (index * 48, 0))
    save(icons, "gui/slot_symbols.png", {"texture": {"blur": True}})


def roulette_wheel():
    """Top view of the rotor (radius 0..1 of the image). Pocket 0 is centred at the top, numbers run clockwise."""
    n = 768
    a = Art(n, n)
    c = n / 2
    step = math.tau / 37

    def wedge(i, r0, r1, half=0.5):
        points = []
        for k in range(9):
            t = (i - half + k / 8 * 2 * half) * step - math.pi / 2
            points.append((c + r1 * c * math.cos(t), c + r1 * c * math.sin(t)))
        for k in reversed(range(9)):
            t = (i - half + k / 8 * 2 * half) * step - math.pi / 2
            points.append((c + r0 * c * math.cos(t), c + r0 * c * math.sin(t)))
        return a.polygon(points)

    a.fill(a.ellipse(0, 0, n, n), "#d9a032")
    for i, number in enumerate(WHEEL_ORDER):
        color = GREEN_COLOR if number == 0 else RED_COLOR if number in RED else BLACK_COLOR
        a.fill(wedge(i, 0.78, 0.985), color)
        a.fill(wedge(i, 0.52, 0.765), mix(color, "#000000", 0.35))
        a.fill(wedge(i, 0.52, 0.60), mix(color, "#000000", 0.55), 0.8)
    for i in range(37):
        t = (i + 0.5) * step - math.pi / 2
        a.fill(a.line([(c + 0.52 * c * math.cos(t), c + 0.52 * c * math.sin(t)), (c + 0.985 * c * math.cos(t), c + 0.985 * c * math.sin(t))], 3), "#f3cf72")
    for i, number in enumerate(WHEEL_ORDER):
        label = Art(80, 80)
        label.fill(label.text_mask(str(number), 40, 40, 38, "serif", 0.92), "#ffffff")
        art = label.finish().rotate(-i * 360 / 37, Image.BICUBIC)
        t = i * step - math.pi / 2
        a.paste(art, c + 0.885 * c * math.cos(t) - 40, c + 0.885 * c * math.sin(t) - 40, 80, 80)
    # Turned wooden cone with a brass inlay star in the centre.
    y, x = np.mgrid[0:n * 4, 0:n * 4] / (n * 4) * 2 - 1
    r, theta = np.hypot(x, y), np.arctan2(y, x)
    wood = 0.45 + 0.18 * np.sin(r * 90) + 0.15 * np.sin(theta * 24) * r
    a.fill(a.ellipse(c * 0.48, c * 0.48, c * 1.52, c * 1.52), tint(wood, "#33150a", "#a8622e"))
    a.fill(a.polygon(star_points(c, c, 0.44 * c, 0.13 * c, 8)), "#e8b84a").fill(a.polygon(star_points(c, c, 0.40 * c, 0.115 * c, 8)), "#7a3f18")
    a.fill(a.ellipse(c * 0.83, c * 0.83, c * 1.17, c * 1.17), "#f0c65a")
    save(a.finish(), "entity/roulette_wheel.png", {"texture": {"blur": True}})


def roulette_layout():
    """Betting layout as seen from the front of the table: zero at the far end, 32 texels per model pixel."""
    s = 32
    w, h = 14 * s, 27 * s
    a = Art(w, h)
    felt = 0.35 + np.random.default_rng(31).random((h * 4, w * 4)) * 0.12
    a.image.paste(tint(felt, "#04401f", "#128a4a").convert("RGBA"))
    white = "#f4efe0"
    x_even, x_dozen, x_num, cell_w = 0.35 * s, 2.55 * s, 4.75 * s, 3 * s
    y0, cell_h = 2.2 * s, 1.88 * s

    def box(x0, y0_, x1, y1, color=None):
        outer, inner = a.rect(x0, y0_, x1, y1), a.rect(x0 + 1.6, y0_ + 1.6, x1 - 1.6, y1 - 1.6)
        a.fill(outer, white)
        a.fill(inner, color or "#0b5e31")

    def label(text, cx, cy, size, rotate=False, color=white):
        if not rotate:
            a.fill(a.text_mask(text, cx, cy, size, "serif"), color)
            return
        t = Art(160, 40)
        t.fill(t.text_mask(text, 80, 20, size, "serif"), color)
        art = t.finish().rotate(90, expand=True)
        a.paste(art, cx - 20, cy - 80, 40, 160)

    box(x_num, 0.3 * s, x_num + 3 * cell_w, y0 + 1.6, GREEN_COLOR)
    label("0", x_num + 1.5 * cell_w, 1.25 * s, 46)
    for number in range(1, 37):
        col, row = (number - 1) % 3, (number - 1) // 3
        x, y = x_num + col * cell_w, y0 + row * cell_h
        box(x, y, x + cell_w + 1.6, y + cell_h + 1.6, RED_COLOR if number in RED else BLACK_COLOR)
        label(str(number), x + cell_w / 2, y + cell_h / 2, 42)
    end = y0 + 12 * cell_h
    for col in range(3):
        box(x_num + col * cell_w, end, x_num + (col + 1) * cell_w + 1.6, end + 1.9 * s)
        label("2:1", x_num + (col + 0.5) * cell_w, end + 0.95 * s, 32)
    for i, text in enumerate(("1st 12", "2nd 12", "3rd 12")):
        box(x_dozen, y0 + i * 4 * cell_h, x_num + 1.6, y0 + (i + 1) * 4 * cell_h + 1.6)
        label(text, (x_dozen + x_num) / 2, y0 + (i + 0.5) * 4 * cell_h, 34, True)
    for i, text in enumerate(("1-18", "EVEN", "RED", "BLACK", "ODD", "19-36")):
        color = RED_COLOR if text == "RED" else BLACK_COLOR if text == "BLACK" else None
        box(x_even, y0 + i * 2 * cell_h, x_dozen + 1.6, y0 + (i + 1) * 2 * cell_h + 1.6, color)
        label(text, (x_even + x_dozen) / 2, y0 + (i + 0.5) * 2 * cell_h, 28, True)
    save(a.finish(True), "entity/roulette_layout.png", {"texture": {"blur": True}})


CHIP_COLORS = ["#f2f2f2", "#d02334", "#1f9d4d", "#26262e", "#7a35c8"]


def coin_face(a: Art, x, y, size, top, bottom, edge, center):
    c = size / 2
    a.shade(a.ellipse(x, y, x + size, y + size), top, bottom)
    a.fill(a.ellipse(x + size * 0.09, y + size * 0.09, x + size * 0.91, y + size * 0.91), edge, 0.8)
    a.shade(a.ellipse(x + size * 0.13, y + size * 0.13, x + size * 0.87, y + size * 0.87), mix(top, bottom, 0.25), mix(top, bottom, 0.8))
    center(a, x + c, y + c, size)
    a.fill(a.polygon([(x + size * 0.2, y + size * 0.34), (x + size * 0.42, y + size * 0.15), (x + size * 0.5, y + size * 0.16), (x + size * 0.2, y + size * 0.46)]), "#ffffff", 0.35)


def dollar(color, edge):
    def paint(a, cx, cy, size):
        label = a.text_mask("$", cx, cy, size * 0.56, "bold")
        a.shade(label, mix(color, "#ffffff", 0.35), color, edge, size * 0.02)
    return paint


def machine_parts():
    """256x256 atlas for small dynamic geometry; the layout is mirrored by client/render/PartsAtlas.java."""
    a = Art(256, 256, "#ffffff")
    coin_face(a, 0, 0, 64, "#ffe98a", "#d08b10", "#8a5405", dollar("#ffd34a", "#7a4704"))

    def value(text, color):
        return lambda art, cx, cy, size: art.shade(art.text_mask(text, cx, cy, size * 0.42), "#ffffff", color, "#4b1a00", size * 0.025)
    a.fill(a.rect(64, 0, 128, 64), "#ffb52e")
    coin_face(a, 64, 0, 64, "#fff2a8", "#ff9d1a", "#a34b00", lambda art, cx, cy, size: art.shade(art.polygon(star_points(cx, cy, size * 0.33, size * 0.15)), "#ffffff", "#ffd23c", "#a34b00", 1.5))
    a.fill(a.rect(128, 0, 192, 64), "#d3127f")
    coin_face(a, 128, 0, 64, "#ff8ae0", "#a50b7c", "#4d0140", lambda art, cx, cy, size: art.paste(symbols.crown(), cx - size * 0.31, cy - size * 0.31, size * 0.62, size * 0.62))
    for i, color in enumerate(CHIP_COLORS):
        x, y = i * 48, 64
        a.fill(a.rect(x, y, x + 48, y + 48), color)
        spot = "#2b3a8c" if i == 0 else "#ffffff"
        for k in range(8):
            t0, t1 = (k - 0.2) / 8 * math.tau, (k + 0.2) / 8 * math.tau
            a.fill(a.polygon([(x + 24, y + 24), (x + 24 + 25 * math.cos(t0), y + 24 + 25 * math.sin(t0)), (x + 24 + 25 * math.cos(t1), y + 24 + 25 * math.sin(t1))]), spot)
        a.fill(a.ellipse(x + 6, y + 6, x + 42, y + 42), color)
        a.fill(a.ellipse(x + 8.5, y + 8.5, x + 39.5, y + 39.5), spot, 0.85).fill(a.ellipse(x + 10, y + 10, x + 38, y + 38), mix(color, "#000000", 0.12))
        a.fill(a.text_mask(("1", "5", "25", "100", "500")[i], x + 24, y + 24, 15 if i >= 3 else 20), "#1b2350" if i == 0 else "#ffffff")
        # Chip edge: eight alternating stripes wrap around the rim.
        for k in range(8):
            a.fill(a.rect(i * 48 + k * 6, 112, i * 48 + k * 6 + 6, 120), spot if k % 2 else color)
    # Milled edges for coin, token and jackpot token.
    for i, (dark, light) in enumerate((("#a5690a", "#ffd860"), ("#b85c00", "#ffcf4a"), ("#6b0552", "#ff7ad6"))):
        for k in range(32):
            a.fill(a.rect(i * 64 + k * 2, 120, i * 64 + k * 2 + 2, 128), light if k % 2 else dark)
    swatches = [("#ffe07a", "#b67a12"), ("#f4f7fb", "#79828f"), ("#ff5a5a", "#a00014"), ("#6b3519", "#2f150a"),
                ("#fdfdfd", "#c9ccd4"), ("#10131a", "#06070a"), ("#2c3a9c", "#101a52"), ("#0f7a3c", "#0b5e31")]
    for i, (top, bottom) in enumerate(swatches):
        a.image.paste(gradient((32 * 4, 32 * 4), top, bottom), (i * 32 * 4, 128 * 4))
    emerald = Art(64, 64)
    emerald.shade(emerald.polygon([(20, 3), (44, 3), (59, 20), (59, 44), (44, 61), (20, 61), (5, 44), (5, 20)]), "#a7ffc9", "#0b9a48")
    emerald.fill(emerald.rect(18, 16, 46, 48, 3), "#5df0a0", 0.8)
    a.fill(a.rect(0, 160, 64, 224), "#16b75c").paste(emerald.finish(), 0, 160, 64, 64)
    a.fill(a.rect(64, 160, 128, 224), "#63d9ff")
    gem = Art(64, 64)
    gem.shade(gem.rect(0, 0, 64, 64), "#d8f8ff", "#36b4ee")
    for p, color in (([(0, 0), (32, 32), (0, 64)], "#8be6ff"), ([(0, 0), (64, 0), (32, 32)], "#f4feff"), ([(64, 0), (64, 64), (32, 32)], "#3fbdf2")):
        gem.fill(gem.polygon(p), color)
    a.paste(gem.finish(), 64, 160, 64, 64)
    # Shelf plate with hazard stripe.
    a.image.paste(tint(noise((64 * 4, 64 * 4), (3, 48), 40, 2) * 0.4 + 0.35, "#565e6c", "#d5dde8").convert("RGBA"), (128 * 4, 160 * 4))
    for i in range(-1, 9):
        a.fill(a.polygon([(192 + i * 8, 176), (196 + i * 8, 176), (204 + i * 8, 160), (200 + i * 8, 160)]), "#f0b01e")
    a.fill(a.rect(188, 160, 192, 176), "#8d96a4").fill(a.rect(192, 176, 256, 192), "#ffffff")
    save(a.finish(True), "entity/machine_parts.png", {"texture": {"blur": True}})


def effects():
    n = 64
    y, x = np.mgrid[0:n, 0:n] / (n - 1) * 2 - 1
    falloff = np.clip(1 - np.hypot(x, y), 0, 1) ** 1.7
    data = np.full((n, n, 4), 255, np.uint8)
    data[..., 3] = (falloff * 255).round()
    save(Image.fromarray(data, "RGBA"), "entity/glow.png", {"texture": {"blur": True}})
    glass = np.zeros((n, n, 4), np.uint8)
    glass[..., :3] = (225, 240, 255)
    d = (x + y * 0.6)
    glass[..., 3] = 9 + 30 * np.exp(-((d + 0.45) / 0.13) ** 2) + 18 * np.exp(-((d + 0.1) / 0.05) ** 2) + 22 * np.exp(-((d - 0.8) / 0.18) ** 2)
    save(Image.fromarray(glass, "RGBA"), "entity/glass.png", {"texture": {"blur": True}})


# --- items ---------------------------------------------------------------------------------------------------------

def items():
    a = Art(32, 32)
    a.fill(a.ellipse(1, 1, 31, 31), "#5b3203")
    coin_face(a, 2, 2, 28, "#ffe98a", "#d08b10", "#8a5405", dollar("#ffd34a", "#7a4704"))
    save(a.finish(), "item/casino_coin.png")
    for value, base, dark in ((5, "#8fc7f2", "#1d4f86"), (20, "#8fdc9a", "#1b6b34"), (100, "#f2c76b", "#7d4a08")):
        a = Art(32, 32)
        a.shade(a.rect(1, 7.5, 31, 24.5, 1), mix(base, "#ffffff", 0.45), base, dark, 1)
        a.fill(a.rect(2.5, 9, 29.5, 23), dark, 0.65).fill(a.rect(3.4, 9.9, 28.6, 22.1), mix(base, "#ffffff", 0.35))
        a.fill(a.ellipse(9.5, 9.5, 22.5, 22.5), dark, 0.9).fill(a.ellipse(10.5, 10.5, 21.5, 21.5), mix(base, "#ffffff", 0.75))
        a.fill(a.text_mask(str(value), 16, 16, 8.4 if value < 100 else 6.4, "bold", 0.95), dark)
        for x, y in ((5.8, 12.2), (26.2, 12.2), (5.8, 19.8), (26.2, 19.8)):
            a.fill(a.polygon([(x, y - 1.7), (x + 1.7, y), (x, y + 1.7), (x - 1.7, y)]), dark)
        save(a.finish(), f"item/casino_bill_{value}.png")


# --- interface -----------------------------------------------------------------------------------------------------

def nine_slice(size, border):
    return {"gui": {"scaling": {"type": "nine_slice", "width": size, "height": size, "border": border}}}


def interface():
    def frame(name, size, border, top, bottom, rim_light, rim_dark, radius):
        a = Art(size, size)
        a.fill(a.rect(0, 0, size, size, radius), "#050305")
        a.shade(a.rect(1, 1, size - 1, size - 1, max(radius - 1, 0)), rim_light, rim_dark)
        a.shade(a.rect(2.5, 2.5, size - 2.5, size - 2.5, max(radius - 2, 0)), top, bottom)
        save(a.finish(), f"gui/sprites/{name}.png", nine_slice(size, border))

    frame("panel", 48, 8, "#3a1420", "#16070c", "#ffe08a", "#94600f", 6)
    frame("panel_green", 48, 8, "#0f6a38", "#07421f", "#ffe08a", "#94600f", 6)
    frame("inset", 24, 5, "#040608", "#0d1116", "#4a3a1a", "#1c150a", 3)
    for name, top, bottom in (("red", "#ff5f5f", "#a30d1c"), ("green", "#6fe07f", "#14752f"), ("gold", "#ffdf78", "#b8780f"), ("dark", "#5a5566", "#26222e"), ("blue", "#7bb4ff", "#1c4bab")):
        for state, adjust in (("", 0.0), ("_highlighted", 0.28), ("_disabled", -0.55)):
            t = mix(top, "#ffffff", adjust) if adjust >= 0 else mix(top, "#2a272c", -adjust)
            b = mix(bottom, "#ffffff", adjust * 0.6) if adjust >= 0 else mix(bottom, "#1a181b", -adjust)
            a = Art(32, 20)
            a.fill(a.rect(0, 0, 32, 20, 4), "#050305")
            a.fill(a.rect(1, 1, 31, 19, 3.2), mix(b, "#000000", 0.35))
            a.shade(a.rect(1, 1, 31, 17, 3.2), t, b)
            a.fill(a.rect(3, 2, 29, 7.5, 2.4), "#ffffff", 0.26 if adjust >= 0 else 0.08)
            save(a.finish(), f"gui/sprites/button_{name}{state}.png", {"gui": {"scaling": {"type": "nine_slice", "width": 32, "height": 20, "border": 5}}})
    for i, color in enumerate(CHIP_COLORS):
        parts = Image.open(ASSETS / "textures/entity/machine_parts.png")
        face = parts.crop((i * 48, 64, i * 48 + 48, 112)).convert("RGBA")
        mask = Image.new("L", (192, 192), 0)
        ImageDraw.Draw(mask).ellipse((2, 2, 189, 189), fill=255)
        face.putalpha(mask.resize((48, 48), Image.LANCZOS))
        save(face, f"gui/sprites/chip_{i}.png")


def led_font():
    """Seven segment digits plus a few symbols, 8x12 cells drawn at 2x resolution."""
    chars = "0123456789,-$"
    segments = {"0": "abcdef", "1": "bc", "2": "abged", "3": "abgcd", "4": "fgbc", "5": "afgcd", "6": "afgedc", "7": "abc", "8": "abcdefg", "9": "abcdfg", "-": "g"}
    cw, ch = 16, 24
    image = Image.new("RGBA", (cw * len(chars), ch))
    d = ImageDraw.Draw(image)
    for i, c in enumerate(chars):
        x = i * cw
        if c == ",":
            d.polygon([(x + 1, 18), (x + 4, 18), (x + 4, 21), (x + 1, 23)], fill="white")
            continue
        if c == "$":
            glyph = Art(16, 24)
            glyph.fill(glyph.text_mask("$", 7, 12, 19), "#ffffff")
            art = glyph.finish()
            art.putalpha(art.getchannel("A").point(lambda v: 255 if v > 110 else 0))
            image.paste(art, (x, 0), art)
            continue
        l, r, t, m, b, w = x + 1, x + 12, 2, 11, 20, 2
        shapes = {
            "a": [(l + 1, t), (r - 1, t), (r - 1 - w, t + w), (l + 1 + w, t + w)], "g": [(l + 2, m), (r - 2, m), (r - 2, m + w - 1), (l + 2, m + w - 1)],
            "d": [(l + 1 + w, b), (r - 1 - w, b), (r - 1, b + w), (l + 1, b + w)], "f": [(l, t + 1), (l + w, t + 3), (l + w, m - 1), (l, m)],
            "b": [(r, t + 1), (r - w, t + 3), (r - w, m - 1), (r, m)], "e": [(l, m + 2), (l + w, m + 3), (l + w, b - 1), (l, b + 1)],
            "c": [(r, m + 2), (r - w, m + 3), (r - w, b - 1), (r, b + 1)],
        }
        for s in segments[c]:
            d.polygon(shapes[s], fill="white")
    save(image, "font/led.png")


def icon():
    a = Art(128, 128)
    a.shade(a.rect(2, 2, 126, 126, 18), "#ffe08a", "#94600f")
    a.shade(a.rect(8, 8, 120, 120, 13), "#a3142c", "#3d0610")
    a.paste(symbols.seven(), 24, 16, 80, 80)
    label = a.text_mask("CASINO", 64, 106, 20, "sign")
    a.shade(label, "#ffffff", "#ffc933", "#2a0207", 2)
    image = a.finish()
    path = ASSETS / "icon.png"
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, optimize=True)


def reel_window_item():
    """Static stand-in for the reels, used only by the item model."""
    atlas = Image.open(ASSETS / "textures/entity/slot_reels.png")
    image = Image.new("RGB", (160, 96))
    for i, index in enumerate((6, 0, 7, 4, 2, 6, 6, 6, 9, 3, 1, 8, 5, 3, 0)):
        cell = atlas.crop((index % 5 * 128, index // 5 * 128, index % 5 * 128 + 128, index // 5 * 128 + 128))
        image.paste(cell.resize((32, 32), Image.LANCZOS), (i % 5 * 32, i // 5 * 32))
    save(image, "block/slot_reels_item.png")
    wheel = Image.open(ASSETS / "textures/entity/roulette_wheel.png").resize((128, 128), Image.LANCZOS)
    save(wheel, "block/roulette_wheel_item.png")
    layout = Image.open(ASSETS / "textures/entity/roulette_layout.png").resize((112, 208), Image.LANCZOS)
    save(layout, "block/roulette_layout_item.png")


# Independent jobs run in parallel; the second stage reads images written by the first.
STAGES = [
    [
        (materials,), (bulbs, "bulbs", "#ffb52e"),
        (neon, "neon_red", "#ff2b4d"), (neon, "neon_gold", "#ffb52e"), (neon, "neon_cyan", "#27c8ff"), (neon, "neon_magenta", "#ff3fc8"),
        (sign, "slot_marquee", "LUCKY 7s", 224, 64, "#6b0618", "#ffcf3f", "#ff5a1f", 34, 4, "sign", 1.08),
        (sign, "pusher_marquee", "COIN PUSHER", 496, 80, "#141a5e", "#ffd34a", "#27c8ff", 46, 4, "sign", 1.1),
        (slot_belly,), (slot_deck,), (coin_slot,), (pusher_backboard,), (pusher_belly,), (pusher_deck,), (pusher_controls,),
        (roulette_apron,), (slot_reels,), (roulette_wheel,), (roulette_layout,), (machine_parts,), (effects,), (items,), (led_font,), (icon,),
    ],
    [(interface,), (reel_window_item,)],
]


def generate():
    with ProcessPoolExecutor(max_workers=min(os.cpu_count() or 1, 4)) as pool:
        for stage in STAGES:
            for job in [pool.submit(*entry) for entry in stage]:
                job.result()


if __name__ == "__main__":
    generate()
