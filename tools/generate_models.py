#!/usr/bin/env python3
"""Builds every ArcadeCraft model and texture. Run with --preview DIR to also render previews."""
import math
import os
import sys

import numpy as np
from PIL import Image

from modelkit import ASSETS, Model, flat, glass, metal, plastic, rgb, save_json, text_mask

INK = "#15121f"
CHROME = "#b9c0cc"


def moulding(color):
    """Rounded T-moulding strip."""
    def paint(f):
        f.fill(color).grain(0.02)
        f.where(np.minimum(f.u, f.w - f.u) < f.w * 0.25 if f.w < f.h else np.minimum(f.v, f.h - f.v) < f.h * 0.25, "#000000", 0.22)
        f.bevel(0.3, 0.2)
    return paint


def vents(color="#1b1b26"):
    def paint(f):
        plastic(color)(f)
        inside = (f.u > 2) & (f.u < f.w - 2) & (f.v > 2) & (f.v < f.h - 2)
        f.where(inside & (f.v % 1.5 < 0.6), "#07070b")
    return paint


def speaker(color="#22222e"):
    def paint(f):
        plastic(color)(f)
        f.where(((f.u % 1.0) < 0.5) & ((f.v % 1.0) < 0.5), "#08080c")
    return paint


def coin_door(accent="#ff5a3c"):
    def paint(f):
        metal("#4a4e5a", "v")(f)
        f.rect(0.4, 0.4, f.w - 0.4, 0.7, "#8a909c").rect(0.4, f.h - 0.7, f.w - 0.4, f.h - 0.4, "#23252d")
        for side in (0.27, 0.73):
            cu = f.w * side
            f.rect(cu - 1.0, 0.9, cu + 1.0, 3.0, "#16171d").rect(cu - 0.8, 1.1, cu + 0.8, 2.8, accent)
            f.rect(cu - 0.14, 1.3, cu + 0.14, 2.6, "#1a0a08")
            f.rect(cu - 0.9, f.h - 2.2, cu + 0.9, f.h - 0.9, "#0c0c10").rect(cu - 0.9, f.h - 2.2, cu + 0.9, f.h - 2.0, "#8a909c")
        f.screw(0.8, 0.9).screw(f.w - 0.8, 0.9).screw(0.8, f.h - 0.9).screw(f.w - 0.8, f.h - 0.9)
    return paint


def ticket_slot(f):
    metal("#c2a24a", "h")(f)
    f.rect(0.35, f.h * 0.42, f.w - 0.35, f.h * 0.62, "#0b0a06")


def marquee(text, top, bottom, ink, glow, stars=True, second=None):
    """Back-lit marquee artwork."""
    def paint(f):
        t = (f.v / f.h)[..., None]
        f.px[..., :3] = rgb(top) * (1 - t) + rgb(bottom) * t
        cu, cv = f.w / 2, f.h * 0.5
        angle = np.arctan2(f.v - cv, (f.u - cu) * 0.45)
        f.where((angle * 9 / math.pi) % 2 < 1, "#ffffff", 0.10)
        if stars:
            for _ in range(int(f.w * f.h * 0.35)):
                f.px[f.rng.integers(f.th), f.rng.integers(f.tw), :3] = rgb("#ffffff")
        f.rect(0, 0, f.w, 0.35, "#ffffff", 0.6).rect(0, f.h - 0.35, f.w, f.h, "#000000", 0.35)
        scale = max(1, int((f.tw - 4) // (len(text) * 6)))
        while scale * 7 > f.th * 0.86:
            scale -= 1
        f.text(text, cu, cv, scale, ink, outline="#1a0a28", glow=glow, gradient=second)
    return paint


# --- arcade cabinet -------------------------------------------------------------------------------

def cabinet_side(f):
    """Continuous sunset-grid side art driven by machine coordinates."""
    f.fill("#1a1236")
    y, z = f.y, f.z
    sky = np.clip((y - 10) / 22, 0, 1)[..., None]
    f.px[..., :3] = rgb("#5a1c78") * (1 - sky) + rgb("#141036") * sky
    sun = (z - 7) ** 2 + (y - 15.5) ** 2 < 5.2 ** 2
    bands = (y < 15.5) & ((y * 1.25) % 1.5 < 0.55)
    glow = np.clip((y - 10) / 11, 0, 1)[..., None]
    f.px[..., :3] = np.where((sun & ~bands)[..., None], rgb("#ff3c8c") * (1 - glow) + rgb("#ffd84a") * glow, f.px[..., :3])
    ground = y < 10
    f.where(ground, "#120b2c")
    row = np.where(ground, 10 - y, 1.0)
    lines = ground & ((np.abs(((z - 7.5) / (row + 1.4) * 3.2) % 1 - 0.5) > 0.44) | (np.abs((np.log2(row + 0.6) * 2.4) % 1 - 0.5) > 0.42))
    f.where(lines, "#36e4ff", 0.85)
    f.where((y >= 9.8) & (y < 10.2), "#ff8ad4")
    stars = (f.rng.random(f.px.shape[:2]) > 0.985) & (y > 21)
    f.where(stars, "#ffffff")
    stripe = np.abs((z * 0.55 + 23.0) - y)
    f.where((stripe < 0.8) & (y > 22), "#36e4ff").where((np.abs(stripe - 1.6) < 0.45) & (y > 22), "#ff4fa8")
    f.grain(0.03).shade(0.04, -0.06)


def control_art(f):
    f.fill("#1b1236").grain(0.03)
    f.where(np.abs(f.v - f.h * 0.5 + (f.u - f.w / 2) * 0.12) < 0.35, "#ff4fa8").where(np.abs(f.v - f.h * 0.72 + (f.u - f.w / 2) * 0.12) < 0.2, "#36e4ff")
    # Only the front half of the deck shows in front of the monitor bezel.
    f.disc(3.7, 5.4, 1.2, "#0c0818").disc(3.7, 5.4, 1.0, "#2a1c50")
    for cu, cv in ((8.1, 5.3), (10.3, 5.0), (12.5, 5.0)):
        f.disc(cu, cv, 1.1, "#0c0818")
    f.bevel(0.3, 0.3)


def cabinet():
    pink = moulding("#ff3f9e")
    m = Model("arcade_cabinet", (1, 2, 1))
    m.box((1, 0, 1), (15, 1.5, 13.4), plastic("#101018"), "nsewu")
    front = plastic("#1d1838")

    def front_art(f):
        front(f)
        f.where(np.abs(((f.u + f.v * 0.6) % 7) - 3.5) < 0.18, "#ff4fa8", 0.35).where(np.abs(((f.u - f.v * 0.6) % 7) - 3.5) < 0.18, "#36e4ff", 0.35)
    m.box((1, 1.5, 1), (15, 11, 14), {"s": front_art, "n": vents()}, "ns", res=3)
    # Silhouette panels, stepped finely enough to read as a slope.
    profile = [(0, 11, 14.8), (11, 14.6, 16), (14.6, 16, 14.6), (16, 17.5, 13.8), (17.5, 19.5, 13.3), (19.5, 25, 12.9), (25, 26, 13.6), (26, 32, 14.6)]
    for x in (0, 15):
        for y0, y1, depth in profile:
            faces = "sewud" if y0 else "sewd"
            m.box((x, y0, 0), (x + 1, y1, depth), {"*": cabinet_side, "s": pink, "u": pink, "d": pink, "e": cabinet_side, "w": cabinet_side}, faces, res=3)
    m.box((0, 0, 0), (16, 32, 1), {"n": vents("#171426")}, "n")
    m.box((1, 31, 1), (15, 32, 14.2), plastic("#221a44"), "us")
    # Coin door, coin lamps and ticket dispenser.
    m.box((3.4, 2.4, 14), (10.6, 9.4, 14.5), {"s": coin_door(), "*": metal("#3a3d47")}, "sewud", res=4)
    m.box((11.6, 6.6, 14), (14.4, 8.8, 14.6), {"s": ticket_slot, "*": metal("#8a7434")}, "sewud", res=4)
    # Control deck.
    m.box((1, 11, 9), (15, 14, 15.8), {"u": control_art, "s": moulding("#2a2050"), "d": plastic("#120e22")}, "usd", res=4)
    # Bezel leaning back 10 degrees; the live screen sits on it.
    def bezel(f):
        plastic("#0b0b12")(f)
        f.rect(0.9, 0.35, f.w - 0.9, f.h - 0.6, "#050508")
        f.where((np.abs(f.u - f.w / 2) < f.w / 2 - 0.35) & (np.abs(f.u - f.w / 2) > f.w / 2 - 0.55), "#ff4fa8", 0.8)
    m.box((1, 14, 11.2), (15, 25.4, 12.4), {"s": bezel, "u": plastic("#0b0b12")}, "su", res=3, rot=("x", -10, (8, 14, 12.4)))
    m.box((1, 24.2, 1), (15, 26, 12.6), {"d": speaker(), "s": speaker()}, "ds", res=2)
    # Back-lit marquee.
    m.box((1, 26, 12.6), (15, 31, 14), plastic("#171426"), "d")
    m.box((1, 26, 1), (15, 31, 14), {"s": marquee("ARCADE", "#ff3f9e", "#5a1ca8", "#fff6b0", "#ffd84a", second="#ffb03c")}, "s", res=6, glow=15)
    return m


# --- shared animated parts ------------------------------------------------------------------------

def shared_parts():
    m = Model("arcade_parts")
    m.part("joystick")
    m.box((-1.1, 0, -1.1), (1.1, 0.35, 1.1), metal("#30323c"), "nsewu", res=4)
    m.box((-0.3, 0, -0.3), (0.3, 2.4, 0.3), metal(CHROME, "v"), "nsew", res=4)

    def ball(f):
        f.fill("#e8243c").shade(0.18, -0.35)
        f.disc(f.w * 0.32, f.h * 0.3, 0.32, "#ffd0d4")
    m.box((-0.95, 2.4, -0.75), (0.95, 3.9, 0.75), ball, res=6)
    m.box((-0.75, 2.4, -0.95), (0.75, 3.9, 0.95), ball, res=6)
    m.box((-0.75, 2.2, -0.75), (0.75, 4.1, 0.75), ball, res=6)
    for name, color in (("red", "#ff3b45"), ("yellow", "#ffd02e"), ("green", "#3ddc58"), ("blue", "#3aa0ff")):
        def cap(f, color=color):
            f.fill(color)
            r = np.sqrt((f.u - f.w / 2) ** 2 + (f.v - f.h / 2) ** 2) / (f.w / 2)
            f.where(r > 0.72, "#000000", 0.25).where(r < 0.5, "#ffffff", 0.22)
            f.disc(f.w * 0.36, f.h * 0.34, f.w * 0.1, "#ffffff", 0.7)
        side = lambda f, color=color: f.fill(color).shade(0.0, -0.4)
        m.part("button_" + name)
        m.box((-0.62, 0, -0.9), (0.62, 0.7, 0.9), {"u": cap, "*": side}, "nsewu", res=6, glow=9)
        m.box((-0.9, 0, -0.62), (0.9, 0.7, 0.62), {"u": cap, "*": side}, "nsewu", res=6, glow=9)

    def ticket(f):
        ticket_art(f)
    m.part("ticket")
    m.box((-1, -2, 0), (1, 0, 0.06), ticket, "ns", res=8)
    return m


def ticket_art(f):
    f.fill("#ffb938").grain(0.03)
    f.rect(0.0, 0.0, f.w, 0.08, "#c07818").rect(0, f.h - 0.08, f.w, f.h, "#c07818")
    f.rect(0.25, 0.35, f.w - 0.25, 0.45, "#a8461c").rect(0.25, f.h - 0.45, f.w - 0.25, f.h - 0.35, "#a8461c")
    f.disc(f.w / 2, f.h / 2, 0.48, "#a8461c").disc(f.w / 2, f.h / 2, 0.3, "#ffe08a")


# --- claw machine ---------------------------------------------------------------------------------

STAR = ["...#...", "...#...", ".#####.", "..###..", ".##.##.", ".#...#."]


def claw_panel(f):
    f.fill("#e8347c").grain(0.02)
    f.where(((f.x + f.y) % 5 < 2.5), "#f04c90")
    f.shade(0.08, -0.14).bevel()


def claw_front(f):
    claw_panel(f)
    f.rect(0, 0, f.w, 0.8, "#ffd84a").rect(0, f.h - 0.6, f.w, f.h, "#8a1c50")


def pit_floor(f):
    f.fill("#4a7cf0")
    f.where((np.floor(f.x / 1.6) + np.floor(f.z / 1.6)) % 2 < 1, "#6a98ff").grain(0.03)


def star_wall(f):
    t = (f.v / f.h)[..., None]
    f.px[..., :3] = rgb("#2c2c84") * (1 - t) + rgb("#7a48c8") * t
    for _ in range(16):
        cu, cv = f.rng.uniform(1, f.w - 1), f.rng.uniform(1, f.h - 1)
        f.sprite(STAR if f.rng.random() < 0.4 else ["#"], {"#": f.rng.choice(["#ffe86a", "#ffffff", "#8ad8ff"])}, cu, cv, 1)


def claw_machine():
    gold = moulding("#ffc82e")
    m = Model("claw_machine", (1, 2, 1))
    m.box((1, 0, 1), (15, 1.5, 14), plastic("#1c1a26"), "nsew")
    m.box((0.5, 1.5, 0.5), (15.5, 12, 15), {"s": claw_front, "*": claw_panel}, "nsewd", res=2)

    def door(f):
        metal("#34363f")(f)
        f.rect(0.45, 0.45, f.w - 0.45, f.h - 0.45, "#08080c").rect(0.6, 0.6, f.w - 0.6, f.h - 1.3, "#8f96a4")
        f.rect(0.6, 0.6, f.w - 0.6, 0.85, "#dfe4ec").text("PUSH", f.w / 2, f.h * 0.46, 1, "#c02848")
    m.box((1.6, 2.4, 15), (7.4, 8.4, 15.4), {"s": door, "*": metal("#5a5e6a")}, "sewud", res=5)
    m.box((8.3, 7, 15), (14.7, 10.6, 15.4), {"s": plastic("#0c0c14"), "*": plastic("#22222e")}, "sewud", res=4)

    def coins(f):
        metal("#c8ccd6")(f)
        f.rect(1.3, 0.7, 1.7, 2.1, "#101014").rect(3.2, 0.6, 5.2, 2.2, "#101014").rect(3.4, 0.8, 5.0, 2.0, "#ff5a3c")
        f.rect(4.05, 1.0, 4.35, 1.8, "#2a0a06")
    m.box((8.6, 3, 15), (14.4, 5.8, 15.4), {"s": coins, "*": metal("#7a7e8a")}, "sewud", res=5)
    # Control deck.
    def deck(f):
        f.fill("#2a1c50").grain(0.03)
        f.where(((f.u - f.v) % 4) < 0.5, "#e8347c", 0.7)
        f.disc(4.5, 3.0, 1.15, "#120c24").disc(11, 3.0, 1.15, "#120c24")
        f.bevel(0.3, 0.3)
    m.box((0.5, 10.8, 13.8), (15.5, 12.4, 18), {"u": deck, "s": gold, "*": plastic("#3a2468")}, "sewud", res=4)
    # Pit: carpet with an open chute in the front-left corner.
    m.box((1, 12, 0.8), (15, 14, 9.3), {"u": pit_floor}, "u", res=2)
    m.box((6.7, 12, 9.3), (15, 14, 15), {"u": pit_floor}, "u", res=2)
    dark = plastic("#1a1430")
    m.box((1, 11, 9.3), (6.7, 12.6, 15), {"u": plastic("#0d0a18")}, "u", res=2)
    m.box((1, 12, 9.2), (6.7, 14, 9.3), {"s": dark}, "s")
    m.box((6.7, 12, 9.3), (6.8, 14, 15), {"w": dark}, "w")
    m.box((0.5, 12, 15), (15.5, 14.4, 15.6), {"s": gold, "*": gold, "n": dark}, "nseud", res=3)
    for x0, x1 in ((0.5, 1), (15, 15.5)):
        m.box((x0, 12, 0.5), (x1, 14.4, 15), gold, "ewu", res=2)
    # Chute glass.
    m.box((6.6, 14, 9.3), (6.8, 18.5, 14.8), glass("#ffffff", 0.16), "ewu", res=3)
    m.box((1.2, 14, 9.2), (6.8, 18.5, 9.4), glass("#ffffff", 0.16), "nsu", res=3)
    # Frame, panes and star-field back wall.
    for x in (0.5, 14.5):
        for z in (0.5, 14.6):
            m.box((x, 14.4, z), (x + 1, 28.5, z + 1), metal(CHROME, "v"), "nsew", res=3)
    m.box((1.5, 14.4, 15.1), (14.5, 28.5, 15.3), glass(), "sn", res=4)
    m.box((0.7, 14.4, 1.5), (0.9, 28.5, 14.6), glass(), "ew", res=4)
    m.box((15.1, 14.4, 1.5), (15.3, 28.5, 14.6), glass(), "ew", res=4)
    m.box((1, 14, 0.6), (15, 29, 1), {"s": star_wall, "n": plastic("#e8347c")}, "ns", res=3, glow=7)
    # Gantry rails.
    for x in (1.2, 14.2):
        m.box((x, 27.4, 1), (x + 0.6, 28, 15), metal("#7a808e"), "nsewud", res=3)
    # Canopy: lit ceiling and marquee.
    def ceiling(f):
        f.fill("#fff2d8")
        f.where((f.u % 3.5 < 0.4) | (f.v % 3.5 < 0.4), "#d8c49a")
    m.box((0.5, 28.5, 0.5), (15.5, 32, 15.6), {"d": ceiling}, "d", glow=13)
    m.box((0.5, 28.5, 0.5), (15.5, 32, 15.6), {"*": claw_panel}, "newu", res=2)
    m.box((0.5, 28.5, 15.6), (15.5, 32, 16), {"s": marquee("CLAW", "#3a2cc0", "#e8347c", "#ffffff", "#ffd84a", second="#ffe45a"), "*": gold}, "sewud", res={"s": 6, "*": 3}, glow=15)

    # Animated gantry and claw.
    m.part("crossbar", (0, 28, 0))
    m.box((1.4, -0.3, -0.35), (14.6, 0.3, 0.35), metal("#a6adba"), res=3)
    m.part("carriage", (0, 28, 0))
    m.box((-1.2, -0.7, -1.2), (1.2, 0.5, 1.2), metal("#ffc82e"), res=4)
    m.box((-0.5, -1.1, -0.5), (0.5, -0.7, 0.5), metal("#5a5e6a"), "nsewd", res=4)
    m.part("cable", (0, 0, 0))
    m.box((-0.18, 0, -0.18), (0.18, 1, 0.18), lambda f: f.fill("#2c2e36").where((f.v % 0.5) < 0.2, "#6a6e7a"), "nsew", res=8)
    m.part("hub", (0, 0, 0))
    m.box((-1.15, -0.9, -1.15), (1.15, 0.2, 1.15), metal("#d2d8e2"), res=4)
    m.box((-0.7, 0.2, -0.7), (0.7, 0.8, 0.7), metal("#ff3b45"), "nsewu", res=4)
    m.box((-0.45, -1.5, -0.45), (0.45, -0.9, 0.45), metal("#7a808e"), "nsewd", res=4)
    # Finger: hinge at the origin, reaching out along +x and curling back in.
    m.part("finger", (0, 0, 0))
    m.box((-0.3, -2.4, -0.32), (0.3, 0.2, 0.32), metal("#c6ccd8", "v"), res=4, rot=("z", 34, (0, 0, 0)))
    m.box((1.05, -4.0, -0.32), (1.6, -1.8, 0.32), metal("#aeb5c2", "v"), res=4, rot=("z", -22, (1.33, -1.9, 0)))
    m.box((0.42, -4.35, -0.4), (1.0, -3.7, 0.4), plastic("#ff3b45"), res=4, rot=("z", -22, (0.7, -4, 0)))
    return m


# --- whack-a-mole ---------------------------------------------------------------------------------

HOLES = [(8, 7), (16, 7), (24, 7), (4, 12.2), (12, 12.2), (20, 12.2), (28, 12.2)]


def mole_field(f):
    f.fill("#58b83c").grain(0.05)
    f.where((np.floor(f.x / 2) + np.floor(f.z / 2)) % 2 < 1, "#66c848")
    tufts = f.rng.random(f.px.shape[:2]) > 0.975
    f.where(tufts, "#8ae860").where(np.roll(tufts, 1, 0), "#3e8c28")
    for hx, hz in HOLES:
        d = np.sqrt((f.x - hx) ** 2 + (f.z - hz) ** 2)
        f.where(d < 3.25, "#6a4424").where(d < 3.05, "#a87848")
        f.where((d < 3.05) & (f.z > hz + 0.4), "#c49258")
        f.where(d < 2.62, "#23150c").where((d < 2.62) & (f.z < hz - 1.0), "#0c0704")


def dirt_front(f):
    """Cut-away meadow: grass on top, tunnels and sleeping moles below."""
    f.fill("#8a5a34").grain(0.08)
    f.where(f.y > 11.2 + 0.5 * np.sin(f.x * 2.1), "#58b83c").where(f.y > 12.2, "#6cd04c")
    f.where((f.rng.random(f.px.shape[:2]) > 0.98), "#6a4424").where((f.rng.random(f.px.shape[:2]) > 0.988), "#b08458")
    path = 5.2 + 1.7 * np.sin(f.x * 0.42)
    f.where(np.abs(f.y - path) < 1.55, "#3c2414").where(np.abs(f.y - path) < 1.3, "#2a180c")
    for cx in (5, 27):
        cy = 5.2 + 1.7 * math.sin(cx * 0.42)
        d = ((f.x - cx) / 1.6) ** 2 + ((f.y - cy + 0.2) / 1.25) ** 2
        f.where(d < 1, "#7c5638").where(d < 0.75, "#96704c")
        f.disc(cx - f.x.min(), f.h - (cy - f.y.min()) + 0.1, 0.32, "#ff8aa8")
        for side in (-0.7, 0.7):
            f.where((np.abs(f.x - cx - side) < 0.3) & (np.abs(f.y - cy - 0.45) < 0.14), "#1a100a")
    f.shade(0.02, -0.1)


def whack_side(f):
    f.fill("#f08a28").grain(0.02)
    f.where(((f.z + f.y) % 6) < 3, "#f8a040").shade(0.05, -0.12).bevel()


def whack_a_mole():
    yellow = moulding("#ffd83c")
    m = Model("whack_a_mole", (2, 2, 1))
    m.box((1, 0, 1), (31, 1.5, 14.4), plastic("#241a14"), "nsew")
    m.box((0.5, 1.5, 0.5), (31.5, 13, 15.5), {"s": dirt_front, "*": whack_side, "n": vents("#5a3414")}, "nsewd", res=3)
    m.box((0.6, 13, 4), (31.4, 14, 15.4), {"u": mole_field}, "u", res=4)
    m.box((0, 12.2, 15.3), (32, 14.9, 16), yellow, "nsewud", res=3)
    for x in (0, 31.2):
        m.box((x, 12.2, 4), (x + 0.8, 14.9, 15.3), yellow, "ewudn", res=3)

    def backdrop(f):
        t = np.clip((f.y - 14) / 14, 0, 1)[..., None]
        f.px[..., :3] = rgb("#bdeaff") * (1 - t) + rgb("#4aa4ec") * t
        hills = 16.4 + 1.1 * np.sin(f.x * 0.35) + 0.6 * np.sin(f.x * 0.9)
        f.where(f.y < hills, "#4aa838").where(f.y < hills - 1.1, "#58b83c")
        for cx, cy in ((3, 24.5), (29, 23.6)):
            for ox, r in ((-1.2, 0.8), (0, 1.2), (1.3, 0.9)):
                f.where((f.x - cx - ox) ** 2 + (f.y - cy) ** 2 < r * r, "#ffffff")
        f.grain(0.015)
    m.box((0.5, 13, 0.5), (31.5, 26, 4), {"s": backdrop, "*": whack_side, "n": vents("#5a3414")}, "nsew", res=3)
    m.box((4.8, 17.2, 4), (27.2, 24.8, 4.6), {"s": plastic("#0c0c12"), "*": yellow}, "sewud", res=3)
    m.box((0, 26, 0.5), (32, 32, 4.4), {"*": whack_side, "u": yellow, "d": yellow}, "newud", res=2)
    m.box((0, 26, 4.4), (32, 32, 5), {"s": marquee("WHACK-A-MOLE", "#ff9a2c", "#d8341c", "#fff8c8", "#7a2408", stars=False, second="#ffd83c"), "*": yellow}, "sewud", res={"s": 5, "*": 3}, glow=15)
    m.box((12.4, 2.6, 15.5), (19.6, 9.6, 16), {"s": coin_door("#ffb02e"), "*": metal("#3a3d47")}, "sewud", res=4)
    m.box((21, 6.4, 15.5), (23.8, 8.6, 16), {"s": ticket_slot, "*": metal("#8a7434")}, "sewud", res=4)

    def fur(base, light):
        def paint(f):
            f.fill(base).grain(0.10, "v").shade(0.08, -0.14)
            f.where((f.rng.random(f.px.shape[:2]) > 0.9), light, 0.5)
        return paint

    def face(base, light, belly, dazed=False, teeth=True):
        def paint(f):
            fur(base, light)(f)
            f.where(((f.u - f.w / 2) / 1.35) ** 2 + ((f.v - f.h) / 2.6) ** 2 < 1, belly)
            for side in (-1, 1):
                cu = f.w / 2 + side * 0.95
                if dazed:
                    for k in np.linspace(-0.42, 0.42, 9):
                        f.disc(cu + k, 1.15 + k, 0.13, "#140c08").disc(cu + k, 1.15 - k, 0.13, "#140c08")
                else:
                    f.disc(cu, 1.1, 0.46, "#ffffff").disc(cu + 0.05, 1.18, 0.3, "#140c08").disc(cu - 0.08, 1.02, 0.11, "#ffffff")
            if teeth:
                f.rect(f.w / 2 - 0.42, 2.72, f.w / 2 - 0.04, 3.4, "#fffdf0").rect(f.w / 2 + 0.04, 2.72, f.w / 2 + 0.42, 3.4, "#fffdf0")
        return paint

    def build_mole(name, base, light, belly, nose):
        for suffix, dazed in (("", False), ("_dazed", True)):
            m.part(name + suffix)
            m.box((-2, -2, -1.7), (2, 4.2, 1.7), {"s": face(base, light, belly, dazed), "*": fur(base, light)}, "nsewu", res=5)
            m.box((-1.6, 4.2, -1.3), (1.6, 4.8, 1.3), fur(base, light), "nsewu", res=5)
            m.box((-0.55, 2.0, 1.7), (0.55, 2.8, 2.5), lambda f: f.fill(nose).shade(0.2, -0.2).disc(0.35, 0.25, 0.14, "#ffffff"), "sewud", res=5)
            for side in (-1, 1):
                x = side * 2.0
                m.box((min(x, x + side * 0.5), 0.6, 0.4), (max(x, x + side * 0.5), 1.9, 1.9), lambda f: f.fill("#f0b8a0").shade().where(f.u % 0.5 < 0.12, "#a86a58"), "sewud" + "n", res=5)
    build_mole("mole", "#7c5638", "#96704c", "#c8a078", "#ff7a9c")
    build_mole("mole_gold", "#f0b428", "#ffe070", "#fff0b0", "#ff9a3c")

    m.part("helmet")
    steel = metal("#b8bec8")
    m.box((-2.3, 3.2, -2.0), (2.3, 5.2, 2.0), steel, "nsewud", res=4)
    m.box((-1.6, 5.2, -1.4), (1.6, 5.8, 1.4), steel, "nsewu", res=4)
    m.box((-0.3, 3.0, -2.1), (0.3, 6.1, 2.1), metal("#ffc82e"), "nsewu", res=4)

    def creeper_skin(f):
        f.fill("#4cc04c").grain(0.02)
        blocks = f.rng.uniform(-0.14, 0.14, (math.ceil(f.h * 2), math.ceil(f.w * 2)))
        tile = blocks[(f.v * 2).astype(int), (f.u * 2).astype(int)]
        f.px[..., :3] *= (1 + tile)[..., None]

    def creeper_face(f):
        creeper_skin(f)
        c = f.w / 2
        for u0, v0, u1, v1 in ((-1.4, 0.9, -0.45, 1.8), (0.45, 0.9, 1.4, 1.8), (-0.48, 1.8, 0.48, 3.0), (-0.95, 2.3, -0.48, 3.5), (0.48, 2.3, 0.95, 3.5)):
            f.rect(c + u0, v0, c + u1, v1, "#0c140c")
    m.part("creeper")
    m.box((-2, -2, -2), (2, 4.4, 2), {"s": creeper_face, "*": creeper_skin}, "nsewu", res=4)
    m.box((-0.2, 4.4, -0.2), (0.2, 5.4, 0.2), flat("#d8d0c0"), "nsew", res=4)
    m.box((-0.35, 5.4, -0.35), (0.35, 6.0, 0.35), flat("#ffb02e"), res=4, glow=15)

    # Mallet: hinge at the grip, head reaching away from the player along -z.
    def head_side(f):
        f.fill("#e83a3a").shade(0.15, -0.25)
        f.where((f.v < 0.8) | (f.v > f.h - 0.8), "#ffd83c").shade(0.0, 0.0)

    def head_end(f):
        f.fill("#ffd83c").grain(0.02)
        f.disc(f.w / 2, f.h / 2, 1.25, "#e8a81c").disc(f.w / 2, f.h / 2, 0.95, "#fff0a0")
    m.part("mallet")
    m.box((-0.45, -0.45, -8), (0.45, 0.45, 1.2), lambda f: f.fill("#b07a44").grain(0.12, "h" if f.w > f.h else "v"), res=4)
    m.box((-0.6, -0.6, -0.2), (0.6, 0.6, 1.5), plastic("#2a2a34"), res=4)
    m.box((-1.3, -2.3, -10.9), (1.3, 2.3, -7.1), {"u": head_end, "d": head_end, "*": head_side}, res=4)
    m.box((-1.9, -2.3, -10.3), (1.9, 2.3, -7.7), {"u": head_end, "d": head_end, "*": head_side}, res=4)
    return m


# --- basketball -----------------------------------------------------------------------------------

def hoops_side(f):
    f.fill("#23252f").grain(0.03)
    f.where(np.abs(f.y - 9 - (47 - f.z) * 0.14) < 1.6, "#ff6a1c").where(np.abs(f.y - 12.2 - (47 - f.z) * 0.14) < 0.5, "#ffffff")
    for cz in (12, 26, 39):
        cy = 5.2 + (47 - cz) * 0.08
        d = np.sqrt((f.z - cz) ** 2 + (f.y - cy) ** 2)
        f.where(d < 2.5, "#1a0a04").where(d < 2.25, "#f07820")
        ball = d < 2.25
        f.where(ball & (np.abs(f.z - cz) < 0.17), "#1a0a04").where(ball & (np.abs(f.y - cy) < 0.17), "#1a0a04")
        f.where(ball & (np.abs(np.sqrt((f.z - cz - 2.6) ** 2 + (f.y - cy) ** 2) - 1.8) < 0.17), "#1a0a04")
        f.where(ball & (np.abs(np.sqrt((f.z - cz + 2.6) ** 2 + (f.y - cy) ** 2) - 1.8) < 0.17), "#1a0a04")
    f.shade(0.04, -0.12)


def hoops_front(f):
    f.fill("#23252f").grain(0.03)
    f.rect(0, 0, f.w, 1.1, "#ff6a1c").rect(0, 1.1, f.w, 1.5, "#ffffff")
    f.shade(0.04, -0.12).bevel()


def net(f):
    f.fill("#e8ecf4")
    f.alpha(0)
    f.alpha(1.0, ((f.u + f.v) % 3 < 0.34) | ((f.u - f.v) % 3 < 0.34))


def basketball_arcade():
    orange = moulding("#ff6a1c")
    m = Model("basketball_arcade", (1, 3, 3))
    m.box((1, 0, 1), (15, 1.5, 46), plastic("#101116"), "nsew")
    m.box((1.2, 1.5, 40), (14.8, 10.2, 47.4), {"s": hoops_front, "u": plastic("#30323e")}, "sud", res=3)
    m.box((0, 10.2, 46), (16, 14, 47.6), {"*": orange, "u": orange}, "nsewud", res=3)
    # Return ramp, rising from the tray (y 11, z 46) to the back wall (y 17, z 2).

    def ramp(f):
        f.fill("#c8874a").grain(0.05, "v")
        f.where(f.x % 2.6 < 0.14, "#8a5628", 0.7)
        f.where(np.abs(f.z - 30) < 0.35, "#ffffff", 0.85).where(np.abs(f.z - 14) < 0.35, "#ffffff", 0.85)
        f.where(np.abs(np.sqrt((f.x - 8) ** 2 + (f.z - 30) ** 2) - 3.6) < 0.3, "#ffffff", 0.85)
    m.box((1.3, 10, 1.6), (14.7, 11, 46), {"u": ramp, "d": plastic("#30323e")}, "ud", res=2, rot=("x", math.degrees(math.atan2(6, 44)), (8, 11, 46)))
    for x0, x1 in ((0, 1.3), (14.7, 16)):
        m.box((x0, 0, 1), (x1, 18, 47.4), {"e": hoops_side, "w": hoops_side, "*": orange}, "nsewu", res=2)
        m.box((x0, 14, 46.2), (x1, 46.6, 47.4), metal("#d8562a", "v"), "nsew", res=2)
        m.box((x0, 46.6, 1), (x1, 48, 47.4), metal("#d8562a", "h"), "nsewud", res=2)
        middle = (x0 + x1) / 2
        m.box((middle - 0.05, 18, 1.5), (middle + 0.05, 46.6, 46.2), net, "ew", res=3)
    m.box((0, 46.6, 46.2), (16, 48, 47.4), metal("#d8562a", "h"), "nsud", res=2)

    def back(f):
        f.fill("#1a1c26").grain(0.03)
        f.where((np.abs((f.x + f.y) % 8 - 4) < 0.25) | (np.abs((f.x - f.y) % 8 - 4) < 0.25), "#ff6a1c", 0.35)
    m.box((0, 0, 0), (16, 48, 1.4), {"s": back, "n": vents("#23252f"), "*": plastic("#23252f")}, "nsewu", res=2)
    m.box((1, 42.9, 1.4), (15, 47.9, 2.6), {"s": plastic("#08080c"), "*": orange}, "sewud", res=3)
    m.box((4.4, 2.2, 47.4), (11.6, 8.4, 47.9), {"s": coin_door("#ff8a2c"), "*": metal("#3a3d47")}, "sewud", res=4)
    m.box((12, 5.4, 47.4), (14.6, 7.4, 47.9), {"s": ticket_slot, "*": metal("#8a7434")}, "sewud", res=4)

    def board(f):
        f.fill("#f4f6fa").grain(0.015)
        f.where((f.u < 0.45) | (f.u > f.w - 0.45) | (f.v < 0.45) | (f.v > f.h - 0.45), "#ff5a1c")
        inner = (np.abs(f.u - f.w / 2) < 2.0) & (f.v > f.h - 5.0) & (f.v < f.h - 1.2)
        f.where(inner, "#ff5a1c").where(inner & (np.abs(f.u - f.w / 2) < 1.6) & (f.v > f.h - 4.6) & (f.v < f.h - 1.6), "#f4f6fa")
        f.text("HOOPS", f.w / 2, 2.2, 1, "#1a1c26")
    # Backboard is centred on the hoop so it can sway with it. Pivot height is the rim.
    m.part("backboard")
    m.box((-5.6, -1.5, 3.0), (5.6, 8.5, 4.2), {"s": board, "*": orange}, "nsewud", res={"s": 4, "*": 2})
    m.box((-1.1, -0.9, 4.2), (1.1, 0.4, 5.0), metal("#ff5a1c"), "nsewud", res=4)
    m.box((-0.8, -3.0, 1.4), (0.8, 5, 3.0), metal("#5a5e6a"), "ewud", res=2)
    return m


def ball_texture():
    """Equirectangular basketball for the round ball mesh."""
    w, h = 128, 64
    rng = np.random.default_rng(7)
    image = np.zeros((h, w, 4))
    lon = (np.arange(w) + 0.5) / w * 2 * math.pi
    lat = (0.5 - (np.arange(h) + 0.5) / h) * math.pi
    lon, lat = np.meshgrid(lon, lat)
    x, y, z = np.cos(lat) * np.cos(lon), np.sin(lat), np.cos(lat) * np.sin(lon)
    image[..., :3] = rgb("#e8762a") * (1 + 0.10 * rng.uniform(-1, 1, (h, w)))[..., None]
    pebble = (np.arange(w)[None, :] + (np.arange(h)[:, None] % 4 // 2) * 1) % 3 == 0
    image[..., :3] *= np.where(pebble & (np.arange(h)[:, None] % 2 == 0), 0.90, 1.0)[..., None]
    seams = (np.abs(x) < 0.045) | (np.abs(y) < 0.045) | (np.abs(np.abs(z) - 0.62 - 0.0 * x) < 0.04) & (np.abs(y) > -1)
    image[seams, :3] = rgb("#22110a")
    image[..., 3] = 1
    return image


def net_texture():
    w, h = 64, 32
    u, v = np.meshgrid(np.arange(w), np.arange(h))
    strand = (((u + v) % 8) < 1.6) | (((u - v) % 8) < 1.6)
    image = np.ones((h, w, 4))
    image[..., :3] = np.where((v < 2)[..., None], 1.0, 0.93)
    image[..., 3] = strand | (v < 2)
    return image


# --- ticket redemption ----------------------------------------------------------------------------

def redeem_panel(f):
    f.fill("#12888c").grain(0.02)
    f.where((np.abs((f.u + f.v) % 6 - 3) < 0.4) | (np.abs((f.u - f.v) % 6 - 3) < 0.4), "#1aa4a4")
    f.shade(0.08, -0.14).bevel()


def redemption():
    gold = moulding("#ffc82e")
    m = Model("ticket_redemption", (2, 2, 1))
    m.box((1, 0, 1), (31, 1.5, 14), plastic("#14181c"), "nsew")

    def counter(f):
        redeem_panel(f)
        f.rect(0, 0, f.w, 0.7, "#ffc82e")
        f.text("PRIZES", f.w * 0.5, f.h * 0.52, 2, "#ffe88a", outline="#0a3c40")
    m.box((0.5, 1.5, 0.5), (18.8, 10, 15), {"s": counter, "*": redeem_panel, "u": plastic("#2a1c50")}, "nswu", res={"s": 4, "*": 2})
    # Display case with glass shelves.

    def velvet(f):
        t = (f.v / f.h)[..., None]
        f.px[..., :3] = rgb("#7a2cc0") * (1 - t) + rgb("#3c1470") * t
        f.where(np.abs((f.u % 4) - 2) < 0.12, "#ffd84a", 0.4).grain(0.03)
    m.box((0.5, 10, 0.5), (18.8, 28, 1.5), {"s": velvet, "n": vents("#0e5a60"), "w": redeem_panel}, "nsw", res=2, glow=8)
    for y in (15.9, 21.9):
        m.box((1, y, 1.5), (18.6, y + 0.25, 14.2), glass("#d8f4ff", 0.30), "ud", res=2)
        m.box((1, y, 14.2), (18.6, y + 0.25, 14.4), flat("#bfe8f4"), "sud", res=2, glow=6)
    m.box((1, 10, 14.6), (18.6, 28, 14.8), glass(), "sn", res=3)
    m.box((0.6, 10, 1.5), (0.8, 28, 14), glass(), "ew", res=3)
    m.box((0.5, 10, 14), (1.3, 28, 15), gold, "nsew", res=3)
    # Kiosk.
    m.box((18.8, 1.5, 0.5), (31.5, 28, 14.4), {"*": redeem_panel, "s": redeem_panel, "w": plastic("#0e5a60")}, "nsew", res=2)
    m.box((18.8, 1.5, 14.4), (20, 28, 15.2), gold, "sewd", res=3)
    m.box((30.3, 1.5, 14.4), (31.5, 28, 15.2), gold, "sewd", res=3)
    m.box((20.2, 18, 14.4), (30.1, 27, 15), {"s": plastic("#0a0c12"), "*": plastic("#2a3038")}, "sewud", res=3)

    def intake(f):
        metal("#c2a24a")(f)
        f.rect(1.6, 1.3, f.w - 1.6, 1.9, "#0a0806")
        f.rect(1.6, 1.0, f.w - 1.6, 1.15, "#fff0b0")
        f.text("TICKETS", f.w / 2, 2.8, 1, "#3c2408")
    m.box((20.8, 12.4, 14.4), (29.5, 16, 15.4), {"s": intake, "*": metal("#8a7434")}, "sewud", res=5)

    def tray(f):
        metal("#4a4e5a")(f)
        f.rect(0.5, 0.5, f.w - 0.5, f.h - 0.7, "#07080b").rect(0.5, f.h - 1.3, f.w - 0.5, f.h - 0.7, "#23252d")
    m.box((20.8, 3.4, 14.4), (29.5, 9.8, 15.2), {"s": tray, "*": metal("#3a3d47")}, "sewud", res=4)
    m.box((20.8, 3.4, 15.2), (29.5, 4.3, 17), metal("#8a909c"), "sewud", res=3)
    # Marquee canopy.
    m.box((0.5, 28, 0.5), (31.5, 32, 15.2), {"d": lambda f: f.fill("#ffeec8")}, "d", glow=13)
    m.box((0.5, 28, 0.5), (31.5, 32, 15.2), {"*": redeem_panel}, "newu", res=2)
    m.box((0.5, 28, 15.2), (31.5, 32, 15.8), {"s": marquee("PRIZE CORNER", "#0ea0a4", "#0a3c70", "#ffffff", "#ffd84a", second="#ffd84a"), "*": gold}, "sewud", res={"s": 5, "*": 3}, glow=15)
    return m


# --- plush collection and trophy ------------------------------------------------------------------

def stitch(f, color="#000000", amount=0.22):
    """Dashed seam just inside the edge, the tell-tale of a plush toy."""
    edge = np.minimum(np.minimum(f.u, f.w - f.u), np.minimum(f.v, f.h - f.v))
    dash = ((f.u + f.v) % 1.0) < 0.55
    f.where((edge > 0.25) & (edge < 0.45) & dash, color, amount)
    return f


def cloth(color, noise=0.07):
    return lambda f: stitch(f.fill(color).grain(noise).shade(0.05, -0.12))


def dots(base, marks):
    """Cloth with rectangles (u0, v0, u1, v1, colour) stitched on."""
    def paint(f):
        cloth(base)(f)
        for u0, v0, u1, v1, color in marks:
            f.rect(u0, v0, u1, v1, color)
    return paint


def eyes(base, y=2.6, gap=1.5, size=0.55, extra=()):
    def paint(f):
        cloth(base)(f)
        for side in (-1, 1):
            f.disc(f.w / 2 + side * gap, y, size, "#121016").disc(f.w / 2 + side * gap - 0.15, y - 0.18, size * 0.35, "#ffffff")
        for u0, v0, u1, v1, color in extra:
            f.rect(f.w / 2 + u0, v0, f.w / 2 + u1, v1, color)
    return paint


def plushes():
    items = {}

    def sitting(name, body, head, limbs, face, belly=None, head_lo=(4.5, 5, 4.6), head_hi=(11.5, 11, 10.6)):
        m = Model(name)
        belly_paint = dots(body, [(1.1, 0.8, 3.9, 4.6, belly)]) if belly else cloth(body)
        m.box((5.5, 0.4, 5), (10.5, 5.4, 9.4), {"s": belly_paint, "*": cloth(body)}, res=4)
        for x in (4.3, 9.6):
            m.box((x, 0, 8), (x + 2.1, 2, 12), cloth(limbs), res=4)
        m.box((3.9, 2.2, 6.4), (5.5, 4.8, 8.6), cloth(limbs), res=4, rot=("z", -18, (5.5, 4.8, 7.5)))
        m.box((10.5, 2.2, 6.4), (12.1, 4.8, 8.6), cloth(limbs), res=4, rot=("z", 18, (10.5, 4.8, 7.5)))
        m.box(head_lo, head_hi, {"s": face, "*": cloth(head)}, res=4)
        items[name] = m
        return m

    def creeper_face(f, base="#58c858"):
        cloth(base, 0.12)(f)
        c = f.w / 2
        for u0, v0, u1, v1 in ((-2.4, 1.6, -0.8, 3.0), (0.8, 1.6, 2.4, 3.0), (-0.8, 2.9, 0.8, 5.0), (-1.6, 3.7, -0.8, 5.6), (0.8, 3.7, 1.6, 5.6)):
            f.rect(c + u0, v0, c + u1, v1, "#142014")
    sitting("creeper_plush", "#4cb84c", "#58c858", "#3f9c3f", creeper_face, "#7ce07c")

    pig = sitting("pig_plush", "#f49cac", "#f8a8b8", "#e88a9c", eyes("#f8a8b8", 2.3, 2.3, 0.5), "#ffc8d2")
    pig.box((6.3, 6.4, 10.6), (9.7, 8.8, 11.7), {"s": dots("#ffc0cc", [(0.7, 0.8, 1.2, 1.6, "#a84a60"), (2.2, 0.8, 2.7, 1.6, "#a84a60")]), "*": cloth("#ffc0cc")}, res=4)
    for x in (4.2, 9.8):
        pig.box((x, 10.4, 7), (x + 2, 12, 8), cloth("#e88a9c"), res=4)

    axolotl = sitting("axolotl_plush", "#ff9cc8", "#ffb0d4", "#ff8abc", eyes("#ffb0d4", 3.2, 2.6, 0.45, ((-0.9, 4.0, 0.9, 4.25, "#c04c88"),)), "#ffd8ea",
                      head_lo=(4, 5, 4.8), head_hi=(12, 10.2, 10.4))
    for side, x in ((-1, 4), (1, 12)):
        for i, y in enumerate((5.8, 7.4, 9.0)):
            lo, hi = (min(x, x + side * 2.6), y, 6.8), (max(x, x + side * 2.6), y + 0.9, 7.6)
            axolotl.box(lo, hi, cloth("#e0409c"), res=4, rot=("z", side * (i - 0.6) * 24, (x, y + 0.45, 7.2)))
    axolotl.box((7, 1, 2), (9, 3, 5), cloth("#ff8abc"), res=4)

    def slime_side(f):
        f.fill("#7ce070").grain(0.05).shade(0.12, -0.14).alpha(1.0)
        stitch(f)

    def slime_face(f):
        slime_side(f)
        for side in (-1, 1):
            f.rect(f.w / 2 + side * 2.2 - 0.8, 2.8, f.w / 2 + side * 2.2 + 0.8, 4.4, "#18381c").rect(f.w / 2 + side * 2.2 - 0.6, 3.0, f.w / 2 + side * 2.2 - 0.1, 3.5, "#ffffff")
        f.rect(f.w / 2 - 0.9, 5.6, f.w / 2 + 0.9, 6.3, "#18381c")
        f.rect(f.w / 2 - 3.4, 4.8, f.w / 2 - 2.4, 5.3, "#ff9cb0").rect(f.w / 2 + 2.4, 4.8, f.w / 2 + 3.4, 5.3, "#ff9cb0")
    slime = Model("slime_plush")
    slime.box((3.5, 0, 3.5), (12.5, 8.4, 12.5), {"s": slime_face, "*": slime_side}, res=4)
    slime.box((4.4, 8.4, 4.4), (11.6, 9.4, 11.6), cloth("#94ec86"), "nsewu", res=4)
    items["slime_plush"] = slime

    ender = sitting("enderman_plush", "#20202c", "#262634", "#1a1a24", dots("#262634", [(0.7, 2.3, 2.9, 3.1, "#e070ff"), (4.1, 2.3, 6.3, 3.1, "#e070ff"), (1.5, 2.4, 2.1, 3.0, "#ffffff"), (4.9, 2.4, 5.5, 3.0, "#ffffff")]))
    ender.box((5.6, 0.6, 9.4), (10.4, 4.4, 13), dots("#6ab04c", []), res=4)
    ender.box((5.6, 3.6, 9.4), (10.4, 4.5, 13.05), cloth("#7cd058"), "sewu", res=4)

    fox = sitting("fox_plush", "#e8842c", "#f09038", "#3a2c28", dots("#f09038", [(0, 3.6, 2.2, 6, "#fff4e4"), (4.8, 3.6, 7, 6, "#fff4e4"), (1.1, 2.4, 1.9, 3.3, "#1a1210"), (5.1, 2.4, 5.9, 3.3, "#1a1210")]), "#fff4e4")
    fox.box((6.5, 5.2, 10.6), (9.5, 7.2, 12.4), {"s": dots("#fff4e4", [(1.0, 0, 2.0, 0.8, "#1a1210")]), "*": cloth("#fff4e4"), "u": cloth("#f09038")}, res=4)
    for x in (4.7, 9.4):
        fox.box((x, 11, 7.2), (x + 1.9, 13, 8.4), {"s": dots("#e8842c", [(0.5, 0.6, 1.4, 2, "#3a2c28")]), "*": cloth("#e8842c")}, res=4)
    fox.box((7, 0.8, 1.2), (9.4, 3.2, 5), cloth("#e8842c"), res=4, rot=("y", 14, (8, 2, 5)))
    fox.box((7.1, 0.9, 0), (9.3, 3.1, 1.2), cloth("#fff4e4"), res=4, rot=("y", 14, (8, 2, 5)))

    panda = sitting("panda_plush", "#f4f4f0", "#fafaf6", "#23232a", dots("#fafaf6", [(0.8, 2.0, 2.7, 3.9, "#23232a"), (4.3, 2.0, 6.2, 3.9, "#23232a"), (1.5, 2.5, 2.1, 3.1, "#ffffff"), (4.9, 2.5, 5.5, 3.1, "#ffffff"), (3.0, 3.8, 4.0, 4.4, "#23232a"), (2.6, 4.8, 4.4, 5.0, "#23232a")]))
    for x in (4.2, 9.8):
        panda.box((x, 10.4, 6.8), (x + 2, 12.2, 8), cloth("#23232a"), res=4)

    bee = Model("bee_plush")

    def bee_side(f):
        cloth("#f8c43c")(f)
        f.where((f.z % 3.6) < 1.5, "#3c2a20") if f.name in "ewud" else None
    bee.box((4.4, 1.2, 3), (11.6, 7.6, 12), {"s": eyes("#f8c43c", 2.6, 2.3, 0.62, ((-3.2, 3.6, -2.2, 4.1, "#ff9c9c"), (2.2, 3.6, 3.2, 4.1, "#ff9c9c"), (-0.7, 4.0, 0.7, 4.2, "#3c2a20"))), "*": bee_side}, res=4)
    for side in (-1, 1):
        x = 8 + side * 1.4
        bee.box((x - 0.25, 7.6, 11), (x + 0.25, 9.6, 11.5), cloth("#3c2a20"), res=4, rot=("z", -side * 14, (x, 7.6, 11.2)))
        lo, hi = (min(8 + side * 0.8, 8 + side * 6.4), 7.8, 5), (max(8 + side * 0.8, 8 + side * 6.4), 8.4, 9)
        bee.box(lo, hi, cloth("#e4f2ff"), res=4, rot=("z", side * 20, (8 + side * 0.8, 7.8, 7)))
        for z in (4.5, 7, 9.5):
            bee.box((8 + side * 2.2 - 0.5, 0, z), (8 + side * 2.2 + 0.5, 1.2, z + 1), cloth("#3c2a20"), "nsewd", res=4)
    bee.box((7.5, 3.8, 2), (8.5, 4.8, 3), cloth("#3c2a20"), "nsewud", res=4)
    items["bee_plush"] = bee

    def shiny(f):
        f.fill("#ffc62c").grain(0.05).shade(0.2, -0.22)
        f.where(((f.u + f.v) % 7) < 0.9, "#fff4c0", 0.8)
        stitch(f, "#a86a00", 0.6)

    def golden_face(f):
        shiny(f)
        c = f.w / 2
        for u0, v0, u1, v1 in ((-2.4, 1.6, -0.8, 3.0), (0.8, 1.6, 2.4, 3.0), (-0.8, 2.9, 0.8, 5.0), (-1.6, 3.7, -0.8, 5.6), (0.8, 3.7, 1.6, 5.6)):
            f.rect(c + u0, v0, c + u1, v1, "#6a3c00")
    golden = Model("golden_creeper_plush")
    golden.box((5.5, 0.4, 5), (10.5, 5.4, 9.4), shiny, res=4)
    for x in (4.3, 9.6):
        golden.box((x, 0, 8), (x + 2.1, 2, 12), shiny, res=4)
    golden.box((3.9, 2.2, 6.4), (5.5, 4.8, 8.6), shiny, res=4, rot=("z", -18, (5.5, 4.8, 7.5)))
    golden.box((10.5, 2.2, 6.4), (12.1, 4.8, 8.6), shiny, res=4, rot=("z", 18, (10.5, 4.8, 7.5)))
    golden.box((4.5, 5, 4.6), (11.5, 11, 10.6), {"s": golden_face, "*": shiny}, res=4)
    for x, y, z, w, h in ((5.4, 11, 5.6, 5.2, 1.0), (5.4, 12, 5.6, 1.2, 1.2), (7.4, 12, 5.6, 1.2, 1.6), (9.4, 12, 5.6, 1.2, 1.2)):
        golden.box((x, y, z), (x + w, y + h, z + 4), metal("#ff5a78" if h > 1.1 else "#ffe88a"), "nsewu", res=4)
    items["golden_creeper_plush"] = golden

    trophy = Model("arcade_trophy")
    gold = metal("#ffca3a", "v")

    def plaque(f):
        plastic("#3a2418")(f)
        f.rect(1.4, 0.7, f.w - 1.4, f.h - 0.7, "#ffd84a").text("NO.1", f.w / 2, f.h / 2, 1, "#5a2c08")
    trophy.box((4, 0, 4), (12, 3, 12), {"s": plaque, "*": plastic("#3a2418")}, res=6)
    trophy.box((5, 3, 5), (11, 3.8, 11), gold, "nsewu", res=4)
    trophy.box((7.2, 3.8, 7.2), (8.8, 6.6, 8.8), gold, "nsew", res=4)
    trophy.box((6, 6.6, 6), (10, 8, 10), gold, res=4)

    def cup(f):
        gold(f)
        f.sprite(["..#..", ".###.", "#####", ".###.", ".#.#."], {"#": "#fff6c8"}, f.w / 2, f.h / 2, 2)
    trophy.box((5, 8, 5), (11, 13.4, 11), {"*": cup, "u": plastic("#a86a10"), "d": gold}, res=5)
    trophy.box((4.7, 13, 4.7), (11.3, 13.8, 11.3), {"*": gold, "u": lambda f: gold(f) or f.rect(0.8, 0.8, f.w - 0.8, f.h - 0.8, "#8a5408")}, res=4)
    for side in (-1, 1):
        x = 8 + side * 3
        for y0, y1 in ((9, 9.8), (11.8, 12.6)):
            trophy.box((min(x, x + side * 2), y0, 7.5), (max(x, x + side * 2), y1, 8.5), gold, res=4)
        x = 8 + side * 4.6
        trophy.box((x - 0.4, 9, 7.5), (x + 0.4, 12.6, 8.5), gold, res=4)
    items["arcade_trophy"] = trophy
    return items


# --- flat item icons ------------------------------------------------------------------------------

def item_icon(name, image):
    path = os.path.join(ASSETS, "textures", "item")
    os.makedirs(path, exist_ok=True)
    Image.fromarray((np.clip(image, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(path, name + ".png"), optimize=True)
    save_json(os.path.join(ASSETS, "models", "item", name + ".json"), {"parent": "minecraft:item/generated", "textures": {"layer0": f"arcadecraft:item/{name}"}})
    save_json(os.path.join(ASSETS, "items", name + ".json"), {"model": {"type": "minecraft:model", "model": f"arcadecraft:item/{name}"}})


def token_icon():
    n = 32
    v, u = np.meshgrid(np.arange(n) + 0.5, np.arange(n) + 0.5, indexing="ij")
    d = np.sqrt((u - 16) ** 2 + (v - 16) ** 2)
    image = np.zeros((n, n, 4))
    image[d < 14] = [*rgb("#7a4408"), 1]
    body = d < 12.6
    light = np.clip(1.12 - ((u + v) - 32) / 60, 0.7, 1.3)[..., None]
    image[body, :3] = (rgb("#f2b430") * light)[body]
    ring = (d > 9.6) & (d < 10.8)
    image[ring, :3] = rgb("#a8660e")
    inner = d < 9.6
    image[inner, :3] = (rgb("#ffd45a") * light)[inner]
    glyph = text_mask("A", 2)
    top, left = 16 - glyph.shape[0] // 2, 16 - glyph.shape[1] // 2
    for r, c in zip(*np.nonzero(glyph)):
        image[top + r + 1, left + c + 1, :3] = rgb("#fff4b8")
        image[top + r, left + c, :3] = rgb("#8a4c08")
    for angle in range(0, 360, 30):
        x, y = 16 + 11.7 * math.cos(math.radians(angle)), 16 + 11.7 * math.sin(math.radians(angle))
        image[int(y), int(x), :3] = rgb("#fff0a8")
    return image


def ticket_icon():
    n = 32
    v, u = np.meshgrid(np.arange(n) + 0.5, np.arange(n) + 0.5, indexing="ij")
    a = math.radians(-28)
    x = (u - 16) * math.cos(a) - (v - 16) * math.sin(a)
    y = (u - 16) * math.sin(a) + (v - 16) * math.cos(a)
    image = np.zeros((n, n, 4))
    body = (np.abs(x) < 14) & (np.abs(y) < 7.4)
    for side in (-14, 14):
        body &= (x - side) ** 2 + y ** 2 > 2.6 ** 2
    image[body] = [*rgb("#8a3c10"), 1]
    inner = body & (np.abs(x) < 12.9) & (np.abs(y) < 6.3)
    for side in (-14, 14):
        inner &= (x - side) ** 2 + y ** 2 > 3.6 ** 2
    image[inner, :3] = (rgb("#ffbc40") * np.clip(1.1 - y / 40, 0.8, 1.2)[..., None])[inner]
    image[inner & (np.abs(np.abs(x) - 9.2) < 0.55) & ((y % 2.2) < 1.3), :3] = rgb("#b85a18")
    star = np.arctan2(y, x)
    radius = 4.6 * (0.62 + 0.38 * np.cos(5 * (star + math.pi / 2)))
    image[inner & (np.sqrt(x ** 2 + y ** 2) < radius), :3] = rgb("#c83c28")
    return image


def circuit_icon():
    n = 32
    image = np.zeros((n, n, 4))
    image[4:28, 4:28] = [*rgb("#0c3c20"), 1]
    image[5:27, 5:27, :3] = rgb("#1c8a44")
    rng = np.random.default_rng(3)
    image[5:27, 5:27, :3] *= (1 + 0.05 * rng.uniform(-1, 1, (22, 22)))[..., None]
    trace = rgb("#5ae07c")
    for r in (8, 23):
        image[r, 6:26, :3] = trace
    for c in (8, 23):
        image[8:24, c, :3] = trace
    for k in range(5):
        image[11 + 2 * k, 8:24, :3] = trace
    image[10:22, 11:21, :3] = rgb("#1a1a22")
    image[11:21, 12:20, :3] = rgb("#2c2c38")
    glyph = text_mask("A")
    for r, c in zip(*np.nonzero(glyph)):
        image[13 + r, 14 + c, :3] = rgb("#ffcf4a")
    for r in range(11, 21, 2):
        image[r, 9:11, :3] = rgb("#d8dce4")
        image[r, 21:23, :3] = rgb("#d8dce4")
    for r, c in ((6, 6), (6, 24), (24, 6), (24, 24)):
        image[r:r + 2, c:c + 2, :3] = rgb("#ffcf4a")
    return image


def main():
    machines = {
        "arcade_cabinet": (cabinet(), [], 0.50),
        "claw_machine": (claw_machine(), [("crossbar", (0, 28, 8)), ("carriage", (8, 28, 8)), ("cable", (8, 26, 8)), ("hub", (8, 25, 8))], 0.50),
        "whack_a_mole": (whack_a_mole(), [("mole", (8, 14, 7)), ("mole", (20, 14, 12.2)), ("creeper", (28, 12, 12.2)), ("mole_gold", (4, 11, 12.2))], 0.42),
        "basketball_arcade": (basketball_arcade(), [("backboard", (8, 34, 0))], 0.32),
        "ticket_redemption": (redemption(), [], 0.42),
    }
    for model, item_parts, scale in machines.values():
        model.export(item_parts, scale)
    parts = shared_parts().export()
    props = plushes()
    for prop in props.values():
        prop.export((), 1.05, (0, 1.5, 0))
    item_icon("arcade_token", token_icon())
    item_icon("arcade_ticket", ticket_icon())
    item_icon("arcade_circuit", circuit_icon())
    entity = os.path.join(ASSETS, "textures", "entity")
    os.makedirs(entity, exist_ok=True)
    for name, image in (("basketball", ball_texture()), ("net", net_texture()), ("white", np.ones((4, 4, 4)))):
        Image.fromarray((np.clip(image, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(entity, name + ".png"), optimize=True)
    # Mod icon: the cabinet marquee colours around a token.
    icon = Image.fromarray((np.clip(token_icon(), 0, 1) * 255).astype(np.uint8)).resize((128, 128), Image.NEAREST)
    card = Image.new("RGBA", (128, 128), (40, 20, 80, 255))
    card.alpha_composite(icon)
    card.save(os.path.join(ASSETS, "icon.png"))
    print("models:", ", ".join(machines), "+", len(props), "props; atlas sizes", {k: v[0].texture_size for k, v in machines.items()}, parts.texture_size)

    if "--preview" in sys.argv:
        out = sys.argv[sys.argv.index("--preview") + 1]
        machines["arcade_cabinet"][0].preview(f"{out}/cabinet.png", (34, 34, 62), (8, 16, 8))
        machines["claw_machine"][0].preview(f"{out}/claw.png", (30, 34, 62), (8, 16, 8), poses=[("crossbar", (0, 28, 8)), ("carriage", (8, 28, 8)), ("hub", (8, 24, 8))] )
        machines["whack_a_mole"][0].preview(f"{out}/whack.png", (30, 40, 64), (16, 15, 8), 45, poses=[("mole", (8, 14, 7)), ("mole_dazed", (20, 14, 12.2)), ("creeper", (28, 14, 12.2)), ("mole_gold", (4, 14, 12.2)), ("mole", (24, 14, 7)), ("helmet", (24, 14, 7)), ("mallet", (14, 17, 21))])
        machines["basketball_arcade"][0].preview(f"{out}/hoops.png", (50, 56, 112), (8, 24, 24), 42, poses=[("backboard", (8, 34, 0))])
        machines["ticket_redemption"][0].preview(f"{out}/redeem.png", (26, 34, 70), (16, 16, 8), 42)
        for i, (name, prop) in enumerate(props.items()):
            prop.preview(f"{out}/prop_{i:02d}.png", (17, 15, 32), (8, 6, 8), 34, (240, 240))


if __name__ == "__main__":
    main()
