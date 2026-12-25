"""Slot machine symbols, drawn on 128x128 cells."""
from __future__ import annotations

import math

from PIL import Image

from common import Art, mix, star_points

GOLD_TOP, GOLD_MID, GOLD_LOW, GOLD_EDGE = "#fff3a8", "#ffc933", "#c77d0a", "#5b3203"


def gold_shape(a: Art, mask, width=3.0, gloss=0.35):
    a.shade(mask, "#ffe98a", "#d98c10", GOLD_EDGE, width, gloss)


def cherry() -> Image.Image:
    a = Art(128, 128)
    for points in ([(38, 84), (46, 52), (76, 20)], [(88, 92), (90, 56), (76, 20)]):
        a.fill(a.line(points, 8), "#1f4a12").fill(a.line(points, 4.5), "#5fae2e")
    leaf = a.polygon([(76, 20), (92, 8), (114, 12), (118, 26), (100, 34), (84, 30)])
    a.shade(leaf, "#9be14b", "#2f8a22", "#164a10", 2.5, 0.3)
    a.fill(a.line([(80, 22), (112, 18)], 1.6), "#2a6d1d")
    for cx, cy in ((38, 88), (88, 94)):
        a.shade(a.ellipse(cx - 27, cy - 26, cx + 27, cy + 26), "#ff5064", "#9c0420", "#4a0010", 3)
        a.fill(a.ellipse(cx - 17, cy - 19, cx - 3, cy - 7), "#ffffff", 0.75)
        a.fill(a.ellipse(cx + 6, cy + 10, cx + 17, cy + 18), "#ff8c98", 0.4)
    return a.finish()


def lemon() -> Image.Image:
    a = Art(128, 128)
    body = a.polygon([(64 + 47 * math.cos(t) * (1 + 0.16 * abs(math.cos(t)) ** 9), 70 + 34 * math.sin(t)) for t in [i / 90 * math.tau for i in range(90)]])
    a.shade(body, "#fff685", "#eeb200", "#7a5200", 3, 0.5)
    leaf = a.polygon([(62, 36), (72, 18), (96, 12), (104, 22), (90, 36), (72, 40)])
    a.shade(leaf, "#9be14b", "#2f8a22", "#164a10", 2.5, 0.3)
    for x, y in ((44, 80), (58, 88), (76, 84), (88, 74), (70, 72), (52, 68)):
        a.fill(a.ellipse(x - 1.6, y - 1.6, x + 1.6, y + 1.6), "#d99a00", 0.7)
    return a.finish()


def orange() -> Image.Image:
    a = Art(128, 128)
    a.shade(a.ellipse(20, 28, 108, 114), "#ffc14d", "#e55d00", "#6e2a00", 3, 0.42)
    for i in range(26):
        t, r = i * 2.4, 8 + 6.2 * math.sqrt(i) * 1.15
        x, y = 64 + r * math.cos(t), 74 + r * math.sin(t)
        a.fill(a.ellipse(x - 1.4, y - 1.4, x + 1.4, y + 1.4), "#c94f00", 0.55)
    a.shade(a.polygon([(64, 32), (72, 14), (96, 8), (106, 18), (94, 32), (76, 36)]), "#9be14b", "#2f8a22", "#164a10", 2.5, 0.3)
    a.fill(a.line([(64, 34), (60, 20)], 5), "#5b3a12")
    return a.finish()


def plum() -> Image.Image:
    a = Art(128, 128)
    a.shade(a.ellipse(22, 30, 106, 116), "#c77bff", "#4d1291", "#22043f", 3)
    a.fill(a.line([(66, 34), (58, 60), (60, 92), (68, 112)], 3), "#3a0a70", 0.8)
    a.fill(a.ellipse(32, 42, 54, 66), "#ffffff", 0.55)
    a.shade(a.polygon([(66, 34), (78, 14), (102, 12), (110, 22), (96, 34), (80, 40)]), "#9be14b", "#2f8a22", "#164a10", 2.5, 0.3)
    a.fill(a.line([(66, 36), (62, 18)], 5), "#5b3a12")
    return a.finish()


def bell() -> Image.Image:
    a = Art(128, 128)
    gold_shape(a, a.ellipse(54, 8, 74, 30))
    a.shade(a.ellipse(50, 94, 78, 120), "#ffd94f", "#a55c05", GOLD_EDGE, 3, 0.3)
    outline = [(64, 18), (78, 21), (90, 34), (95, 60), (99, 80), (113, 96), (113, 104), (15, 104), (15, 96), (29, 80), (33, 60), (38, 34), (50, 21)]
    gold_shape(a, a.polygon(outline), 3.5, 0.0)
    a.fill(a.polygon([(48, 28), (40, 44), (36, 76), (46, 76), (48, 48), (56, 26)]), "#fffbd6", 0.8)
    a.fill(a.rect(17, 90, 111, 95), "#a7650a", 0.65)
    a.fill(a.rect(22, 98, 80, 101), "#fff3b0", 0.8)
    return a.finish()


def bar() -> Image.Image:
    a = Art(128, 128)
    a.shade(a.rect(8, 38, 120, 90, 9), "#ffe98a", "#b86f0a", GOLD_EDGE, 3)
    a.shade(a.rect(14, 44, 114, 84, 5), "#4a4a58", "#0b0b10")
    a.fill(a.rect(16, 46, 112, 62, 4), "#ffffff", 0.10)
    text = a.text_mask("BAR", 64, 64, 39, "bold", 1.12)
    a.shade(text, "#ffffff", "#ffc933", "#3b2002", 1.6)
    return a.finish()


def seven() -> Image.Image:
    a = Art(128, 128)
    shape = a.polygon([(18, 14), (110, 14), (112, 38), (78, 74), (68, 116), (34, 116), (44, 78), (74, 42), (42, 42), (38, 54), (18, 54)])
    a.shade(shape, "#ffe98a", "#d98c10", GOLD_EDGE, 7)
    a.fill(shape, "#ffd65c")
    inner = a.polygon([(24, 20), (104, 20), (105, 36), (72, 71), (63, 110), (42, 110), (51, 80), (86, 36), (37, 36), (33, 48), (24, 48)])
    a.shade(inner, "#ff4a4a", "#b00018")
    a.fill(a.polygon([(27, 23), (101, 23), (101, 28), (27, 28)]), "#ffffff", 0.55)
    return a.finish()


def diamond() -> Image.Image:
    a = Art(128, 128)
    top, girdle, bottom = 26, 52, 114
    xs_top, xs_mid = [34, 50, 78, 94], [10, 40, 88, 118]
    a.shade(a.polygon([(34, top), (94, top), (118, girdle), (64, bottom), (10, girdle)]), "#bff6ff", "#1492d6", "#063a66", 4)
    facets = [
        ([(34, top), (50, top), (40, girdle), (10, girdle)], "#8fe9ff"), ([(50, top), (78, top), (64, 40)], "#ffffff"),
        ([(50, top), (64, 40), (40, girdle)], "#c9f7ff"), ([(78, top), (88, girdle), (64, 40)], "#9deaff"),
        ([(64, 40), (88, girdle), (40, girdle)], "#e9fdff"), ([(78, top), (94, top), (118, girdle), (88, girdle)], "#48c5f5"),
        ([(10, girdle), (40, girdle), (64, bottom)], "#5fd2fa"), ([(40, girdle), (88, girdle), (64, bottom)], "#a8efff"),
        ([(88, girdle), (118, girdle), (64, bottom)], "#1a8fd0"),
    ]
    for points, color in facets:
        a.fill(a.polygon(points), color)
    for points in ([(10, girdle), (118, girdle)], [(40, girdle), (64, bottom), (88, girdle)]):
        a.fill(a.line(points, 1.4), "#ffffff", 0.7)
    a.fill(a.polygon(star_points(94, 24, 15, 3, 4)), "#ffffff")
    return a.finish()


def wild() -> Image.Image:
    a = Art(128, 128)
    star = a.polygon(star_points(64, 62, 60, 29))
    a.glow(star, "#ff9bf2", 6, 0.6)
    a.shade(star, "#ffef8a", "#ff8a00", "#6b1500", 4)
    a.shade(a.polygon(star_points(64, 62, 48, 24)), "#fff9c9", "#ffb21c")
    a.shade(a.rect(8, 48, 120, 86, 8), "#ff5bd6", "#7b0ea8", "#2d0346", 3)
    a.fill(a.rect(12, 51, 116, 63, 5), "#ffffff", 0.22)
    a.shade(a.text_mask("WILD", 64, 67.5, 32, "sign", 1.08), "#ffffff", "#ffe36b", "#3a0452", 1.8)
    return a.finish()


def crown() -> Image.Image:
    a = Art(128, 128)
    shape = a.polygon([(12, 36), (38, 62), (64, 18), (90, 62), (116, 36), (106, 100), (22, 100)])
    a.glow(shape, "#ffd34d", 7, 0.55)
    a.shade(shape, "#fff0a0", "#d98200", GOLD_EDGE, 4)
    a.shade(a.rect(20, 92, 108, 112, 4), "#ffd84f", "#a65c04", GOLD_EDGE, 3)
    a.fill(a.polygon([(18, 46), (38, 68), (34, 88), (25, 88)]), "#fffbe0", 0.6)
    for cx, cy, color in ((12, 32, "#ff3b52"), (64, 15, "#35c8ff"), (116, 32, "#ff3b52")):
        a.shade(a.ellipse(cx - 8, cy - 8, cx + 8, cy + 8), mix(color, "#ffffff", 0.45), color, GOLD_EDGE, 2, 0.6)
    for cx, color in ((40, "#36d66b"), (64, "#ff3b52"), (88, "#36d66b")):
        a.shade(a.ellipse(cx - 7, 95, cx + 7, 109), mix(color, "#ffffff", 0.5), mix(color, "#000000", 0.25), GOLD_EDGE, 1.5)
    a.shade(a.polygon([(64, 58), (76, 74), (64, 88), (52, 74)]), "#ff8b9a", "#b3001e", GOLD_EDGE, 2)
    return a.finish()


# Same order as com.casinocraft.game.slot.SlotSymbol
ALL = [("cherry", cherry), ("lemon", lemon), ("orange", orange), ("plum", plum), ("bell", bell),
       ("bar", bar), ("seven", seven), ("diamond", diamond), ("wild", wild), ("crown", crown)]
