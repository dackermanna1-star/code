#!/usr/bin/env python3
"""Generates the flashlight model and textures. Run from the repository root: python3 tools/generate_assets.py

The barrel is built from octagonal prisms: four boxes per prism, two of them turned by 45 degrees. Round end faces are
single quads whose corners are transparent. The model points towards -Z, which is "forward" for a held item.
"""
import json
import math
import random
from pathlib import Path

from PIL import Image

ASSETS = Path(__file__).resolve().parent.parent / "src/client/resources/assets/umbralight"
SIZE = 64          # texture edge length in pixels
DENSITY = 4        # pixels per model unit
CENTER = 8.0       # axis of the barrel in x and y
SIDE = math.tan(math.radians(22.5))

random.seed(7)


def clamp(v):
    return max(0, min(255, int(round(v))))


def shade(rgb, factor, jitter=0.0):
    k = factor + random.uniform(-jitter, jitter)
    return tuple(clamp(c * k) for c in rgb) + (255,)


METAL = (58, 62, 68)
METAL_DARK = (40, 43, 48)
STEEL = (128, 134, 142)
BRASS = (196, 132, 52)
RUBBER = (30, 31, 33)

sheet = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
regions = {}


def paint(name, x, y, w, h, color_at):
    regions[name] = (x, y, w, h)
    for j in range(h):
        for i in range(w):
            rgba = color_at(i, j, w, h)
            if rgba is not None:
                sheet.putpixel((x + i, y + j), rgba)


def tube(base, edge=0.86, jitter=0.035):
    """Smooth metal: brightest in the middle of each facet, darker along its edges."""
    def at(i, j, w, h):
        middle = 1.0 - abs((i + 0.5) / w - 0.5) * 2.0
        return shade(base, edge + (1.12 - edge) * middle, jitter)
    return at


def knurl(i, j, w, h):
    """Diamond pattern milled into the grip."""
    raised = (i + j) % 4 in (0, 1) and (i - j) % 4 in (0, 1)
    groove = j in (0, h - 1)
    return shade(METAL_DARK, 0.62 if groove else 1.42 if raised else 0.86, 0.05)


def fins(i, j, w, h):
    return shade(METAL, (1.38, 1.0, 0.5, 0.62)[j % 4], 0.03)


def ribbed(i, j, w, h):
    return shade(METAL_DARK, 1.35 if j % 2 == 0 else 0.7, 0.04)


def disc(color_at):
    def at(i, j, w, h):
        r = math.hypot((i + 0.5) / w - 0.5, (j + 0.5) / h - 0.5) * 2.0
        return None if r > 1.0 else color_at(r, i, j, w, h)
    return at


def bezel_face(r, i, j, w, h):
    return shade(STEEL, 1.05 - 0.4 * (j / h), 0.04)


def plain_face(r, i, j, w, h):
    return shade(METAL_DARK, 1.05 - 0.35 * r, 0.03)


def lens_off(r, i, j, w, h):
    if r > 0.86:
        return shade(METAL_DARK, 0.7)
    if r < 0.16:
        return (222, 202, 120, 255)  # LED die
    if r < 0.27:
        return (92, 94, 98, 255)
    # Reflector: concentric bands, lit from above, with a glass glint.
    tone = 118 + 46 * math.sin(r * 13.0) - 70 * (j / h - 0.4)
    if 0.28 < i / w - j / h + 0.35 < 0.42:
        tone += 60
    return (clamp(tone * 0.94), clamp(tone), clamp(tone * 1.08), 255)


def lens_on(r, i, j, w, h):
    if r > 0.86:
        return (188, 178, 150, 255)
    core = max(0.0, 1.0 - r * 1.3)
    ring = 0.5 + 0.5 * math.sin(r * 13.0)
    return (255, clamp(238 + 17 * core), clamp(196 + 52 * core + 14 * ring), 255)


paint("body", 0, 0, 4, 32, tube(METAL))
paint("grip", 5, 0, 5, 22, knurl)
paint("tail", 11, 0, 5, 7, ribbed)
paint("neck", 17, 0, 6, 6, tube(METAL, 0.8))
paint("accent", 17, 7, 6, 2, tube(BRASS, 0.8))
paint("head", 24, 0, 8, 7, tube(METAL, 0.82))
paint("fins", 24, 8, 8, 8, fins)
paint("bezel", 33, 0, 8, 3, tube(STEEL, 0.78))
paint("button_top", 33, 4, 5, 5, lambda i, j, w, h: shade(BRASS if 0 < i < 4 and 0 < j < 4 else RUBBER, 1.0 + 0.2 * (j == 1), 0.04))
paint("button_side", 39, 4, 5, 2, lambda i, j, w, h: shade(RUBBER, 1.1, 0.05))
paint("cap_bezel", 0, 34, 19, 19, disc(bezel_face))
paint("cap_plain", 20, 34, 19, 19, disc(plain_face))
paint("lens_off", 40, 34, 16, 16, disc(lens_off))
paint("lens_on", 40, 16, 16, 16, disc(lens_on))
paint("rubber", 45, 4, 8, 8, disc(lambda r, i, j, w, h: shade(RUBBER, 1.6 - r * 0.7, 0.06)))


def uv(name, w_units=None, h_units=None):
    x, y, w, h = regions[name]
    if w_units is not None:
        w = min(w, w_units * DENSITY)
    if h_units is not None:
        h = min(h, h_units * DENSITY)
    return [round(v * 16.0 / SIZE, 4) for v in (x, y, x + w, y + h)]


def face(name, w_units=None, h_units=None, rotation=0):
    f = {"uv": uv(name, w_units, h_units), "texture": "#body"}
    if rotation:
        f["rotation"] = rotation
    return f


def box(x0, y0, z0, x1, y1, z1, faces, turn=False, glow=False, name=""):
    e = {"name": name, "from": [round(v, 4) for v in (x0, y0, z0)], "to": [round(v, 4) for v in (x1, y1, z1)]}
    if turn:
        e["rotation"] = {"angle": 45, "axis": "z", "origin": [CENTER, CENTER, CENTER]}
    if glow:
        e["light_emission"] = 15
        e["shade"] = False
    e["faces"] = faces
    return e


def prism(name, texture, width, z0, z1):
    """Eight-sided tube segment. Only the outer facets get faces."""
    h = width / 2
    s = h * SIDE
    length = z1 - z0
    out = []
    for turn in (False, True):
        out.append(box(CENTER - h, CENTER - s, z0, CENTER + h, CENTER + s, z1, {
            "east": face(texture, 2 * s, length, 90),
            "west": face(texture, 2 * s, length, 270),
        }, turn, name=name))
        out.append(box(CENTER - s, CENTER - h, z0, CENTER + s, CENTER + h, z1, {
            "up": face(texture, 2 * s, length),
            "down": face(texture, 2 * s, length, 180),
        }, turn, name=name))
    return out


def cap(name, texture, width, z, direction, glow=False):
    h = width / 2
    return box(CENTER - h, CENTER - h, z, CENTER + h, CENTER + h, z, {direction: face(texture)}, glow=glow, name=name)


def elements(lit):
    e = []
    e += prism("tail cap", "tail", 2.5, 13.4, 15.0)
    e.append(cap("tail end", "cap_plain", 2.62, 15.0, "south"))
    e.append(cap("tail switch", "rubber", 1.5, 15.02, "south"))
    e += prism("barrel", "body", 2.15, 5.6, 13.4)
    e += prism("grip", "grip", 2.45, 7.6, 12.8)
    e.append(cap("grip front", "cap_plain", 2.56, 7.6, "north"))
    e.append(cap("grip back", "cap_plain", 2.56, 12.8, "south"))
    e += prism("accent ring", "accent", 2.6, 5.5, 5.9)
    e.append(cap("accent back", "cap_plain", 2.72, 5.9, "south"))
    e += prism("neck", "neck", 2.95, 4.3, 5.5)
    e.append(cap("neck back", "cap_plain", 3.08, 5.5, "south"))
    e += prism("cooling fins", "fins", 3.7, 2.7, 4.3)
    e.append(cap("fins back", "cap_plain", 3.87, 4.3, "south"))
    e += prism("head", "head", 4.0, 1.2, 2.7)
    e.append(cap("head back", "cap_plain", 4.18, 2.7, "south"))
    e += prism("bezel", "bezel", 4.35, 0.6, 1.2)
    e.append(cap("bezel back", "cap_plain", 4.55, 1.2, "south"))
    e.append(cap("bezel front", "cap_bezel", 4.55, 0.6, "north"))
    e.append(cap("lens", "lens_on" if lit else "lens_off", 3.7, 0.58, "north", glow=lit))
    e.append(box(7.4, 9.0, 6.1, 8.6, 9.4, 7.3, {
        "up": face("button_top"), "north": face("button_side"), "south": face("button_side"),
        "east": face("button_side"), "west": face("button_side"),
    }, name="side switch"))
    return e


DISPLAY = {
    # Along the arm: hangs down at the side, points ahead when the arm is raised.
    "thirdperson_righthand": {"rotation": [6, 0, 0], "translation": [0, -1.0, -1.5], "scale": [0.62, 0.62, 0.62]},
    "thirdperson_lefthand": {"rotation": [6, 0, 0], "translation": [0, -1.0, -1.5], "scale": [0.62, 0.62, 0.62]},
    "firstperson_righthand": {"rotation": [4, 3, 0], "translation": [0.6, 2.6, -1.2], "scale": [0.78, 0.78, 0.78]},
    "firstperson_lefthand": {"rotation": [4, 3, 0], "translation": [0.6, 2.6, -1.2], "scale": [0.78, 0.78, 0.78]},
    "gui": {"rotation": [28, 128, 0], "translation": [0, 0, 0], "scale": [1.12, 1.12, 1.12]},
    "ground": {"rotation": [0, 0, 0], "translation": [0, 1, 0], "scale": [0.6, 0.6, 0.6]},
    "fixed": {"rotation": [0, 90, -45], "translation": [0, 0, 0], "scale": [1.05, 1.05, 1.05]},
    "head": {"rotation": [0, 0, 0], "translation": [0, 9, -4], "scale": [0.8, 0.8, 0.8]},
}


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent="\t") + "\n")


def battery():
    image = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    outline = (24, 24, 28, 255)
    for y in range(1, 15):
        for x in range(4, 12):
            if y == 1 and not 6 <= x <= 9:
                continue
            tone = (0.72, 1.0, 1.25, 1.1, 0.98, 0.9, 0.8, 0.62)[x - 4]
            if y <= 2:
                base = STEEL if 6 <= x <= 9 else (90, 94, 100)
            elif y <= 6:
                base = (204, 118, 62)
            elif y == 7:
                base = (236, 178, 116)
            else:
                base = (46, 49, 55)
            image.putpixel((x, y), shade(base, tone, 0.03))
    for y in range(2, 15):
        image.putpixel((4, y), outline)
        image.putpixel((11, y), outline)
    for x in range(4, 12):
        image.putpixel((x, 14), outline)
        if not 6 <= x <= 9:
            image.putpixel((x, 2), outline)
    for x in range(6, 10):
        image.putpixel((x, 0), outline)
    image.putpixel((5, 1), outline)
    image.putpixel((10, 1), outline)
    # Lightning bolt.
    for x, y in ((8, 8), (8, 9), (7, 9), (7, 10), (8, 10), (9, 10), (8, 11), (7, 11), (7, 12)):
        image.putpixel((x, y), (246, 206, 84, 255))
    image.save(ASSETS / "textures/item/battery.png")


def main():
    (ASSETS / "textures/item").mkdir(parents=True, exist_ok=True)
    sheet.save(ASSETS / "textures/item/flashlight.png")
    battery()
    for name, lit in (("flashlight", False), ("flashlight_on", True)):
        write_json(ASSETS / f"models/item/{name}.json", {
            "credit": "Generated by tools/generate_assets.py",
            "gui_light": "side",
            "textures": {"body": "umbralight:item/flashlight", "particle": "umbralight:item/flashlight"},
            "elements": elements(lit),
            "display": DISPLAY,
        })
    write_json(ASSETS / "models/item/battery.json", {"parent": "minecraft:item/generated", "textures": {"layer0": "umbralight:item/battery"}})
    write_json(ASSETS / "items/battery.json", {"model": {"type": "minecraft:model", "model": "umbralight:item/battery"}})
    write_json(ASSETS / "items/flashlight.json", {"model": {
        "type": "minecraft:condition",
        "property": "minecraft:has_component",
        "component": "umbralight:lit",
        "on_true": {"type": "minecraft:model", "model": "umbralight:item/flashlight_on"},
        "on_false": {"type": "minecraft:model", "model": "umbralight:item/flashlight"},
    }})


if __name__ == "__main__":
    main()
