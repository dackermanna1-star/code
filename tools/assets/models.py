"""Machine cabinets.

Cabinets are described once in machine space (model pixels): u runs left to right as seen by a player standing in front,
v is height and w is the distance from the front. The generator cuts the boxes along block boundaries and writes one
model per block of the multi-block, so every piece is lit by the block it actually occupies. A second, uncut version is
written for the inventory icon.
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field

from common import ASSETS, write_json

NS = "casinocraft"


@dataclass
class Box:
    lo: tuple
    hi: tuple
    material: str
    faces: dict = field(default_factory=dict)  # face -> material override, None hides the face
    fit: set = field(default_factory=set)  # faces whose texture is stretched over the whole face
    glow: int = 0
    item_only: bool = False


class Machine:
    def __init__(self, name, size, particle, item_offset, display):
        self.name, self.size, self.particle = name, size, particle
        self.item_offset, self.display = item_offset, display
        self.boxes: list[Box] = []

    def box(self, u0, v0, w0, u1, v1, w1, material, glow=0, item_only=False, **faces):
        fit, overrides = set(), {}
        for face, value in faces.items():
            if isinstance(value, str) and value.startswith("fit:"):
                fit.add(face)
                value = value[4:]
            overrides[face] = value
        self.boxes.append(Box((u0, v0, w0), (u1, v1, w1), material, overrides, fit, glow, item_only))

    def cells(self, box):
        """Yields the parts of a box per 16-pixel cell; cells outside the footprint fold into the nearest block."""
        def cuts(axis):
            lo, hi, count = box.lo[axis], box.hi[axis], self.size[axis]
            edges = [lo] + [16 * k for k in range(1, count) if lo < 16 * k < hi] + [hi]
            return [(a, b, min(max(int(((a + b) / 2) // 16), 0), count - 1)) for a, b in zip(edges, edges[1:])]
        for u0, u1, pu in cuts(0):
            for v0, v1, pv in cuts(1):
                for w0, w1, pw in cuts(2):
                    yield (u0, v0, w0), (u1, v1, w1), (pu, pv, pw)

    def element(self, box, lo, hi, offset):
        """offset maps machine space to model space: x = offset[0] - u, y = v + offset[1], z = w + offset[2]."""
        faces = {}
        for face, axis, side, s_axis, t_axis in (
            ("front", 2, 0, 0, 1), ("back", 2, 1, 0, 1), ("left", 0, 0, 2, 1), ("right", 0, 1, 2, 1), ("top", 1, 1, 0, 2), ("bottom", 1, 0, 0, 2)
        ):
            material = box.faces.get(face, box.material)
            surface = (hi if side else lo)[axis]
            if material is None or surface != (box.hi if side else box.lo)[axis]:
                continue

            def texture(axis_, value, vertical):
                if face in box.fit:
                    t = (value - box.lo[axis_]) / (box.hi[axis_] - box.lo[axis_]) * 16
                    return 16 - t if vertical else t
                base = math.floor((lo[axis_] + hi[axis_]) / 2 / 16) * 16
                t = min(max(value - base, 0), 16)
                return 16 - t if vertical else t

            def s(value):
                return texture(s_axis, value, False)

            def t(value):
                return texture(t_axis, value, True)

            if face == "front":
                uv = [s(lo[0]), t(hi[1]), s(hi[0]), t(lo[1])]
            elif face == "back":
                uv = [16 - s(hi[0]), t(hi[1]), 16 - s(lo[0]), t(lo[1])]
            elif face == "left":
                uv = [16 - s(hi[2]), t(hi[1]), 16 - s(lo[2]), t(lo[1])]
            elif face == "right":
                uv = [s(lo[2]), t(hi[1]), s(hi[2]), t(lo[1])]
            elif face == "top":
                uv = [s(hi[0]), t(lo[2]), s(lo[0]), t(hi[2])]
            else:
                uv = [s(hi[0]), t(hi[2]), s(lo[0]), t(lo[2])]
            name = {"front": "north", "back": "south", "left": "east", "right": "west", "top": "up", "bottom": "down"}[face]
            faces[name] = {"uv": [round(value, 3) for value in uv], "texture": f"#{material}"}
        if not faces:
            return None, set()
        element = {
            "from": [round(offset[0] - hi[0], 3), round(lo[1] + offset[1], 3), round(lo[2] + offset[2], 3)],
            "to": [round(offset[0] - lo[0], 3), round(hi[1] + offset[1], 3), round(hi[2] + offset[2], 3)],
        }
        if box.glow:
            element["shade"] = False
            element["light_emission"] = box.glow
        element["faces"] = faces
        return element, {f["texture"][1:] for f in faces.values()}

    def model(self, elements, used, extra=None):
        textures = {name: f"{NS}:block/{name}" for name in sorted(used)}
        textures["particle"] = f"{NS}:block/{self.particle}"
        return {"textures": textures, **(extra or {}), "elements": elements}

    def write(self):
        parts: dict[tuple, tuple[list, set]] = {}
        item_elements, item_used = [], set()
        for box in self.boxes:
            for lo, hi, part in self.cells(box):
                pu, pv, pw = part
                if not box.item_only:
                    element, used = self.element(box, lo, hi, (16 + 16 * pu, -16 * pv, -16 * pw))
                    if element:
                        elements, all_used = parts.setdefault(part, ([], set()))
                        elements.append(element)
                        all_used |= used
                element, used = self.element(box, lo, hi, self.item_offset)
                if element:
                    item_elements.append(element)
                    item_used |= used

        variants = {}
        su, sv, sw = self.size
        for pw in range(sw):
            for pv in range(sv):
                for pu in range(su):
                    index = pu + su * (pv + sv * pw)
                    elements, used = parts.get((pu, pv, pw), ([], set()))
                    name = f"{self.name}_{index}"
                    write_json(ASSETS / f"models/block/{name}.json", self.model(elements, used))
                    for facing, y in (("north", 0), ("east", 90), ("south", 180), ("west", 270)):
                        variant = {"model": f"{NS}:block/{name}"}
                        if y:
                            variant["y"] = y
                        variants[f"facing={facing},part={index}"] = variant
        write_json(ASSETS / f"blockstates/{self.name}.json", {"variants": variants})
        extra = {"gui_light": "side", "display": self.display}
        write_json(ASSETS / f"models/item/{self.name}.json", self.model(item_elements, item_used, extra))
        write_json(ASSETS / f"items/{self.name}.json", {"model": {"type": "minecraft:model", "model": f"{NS}:item/{self.name}"}})
        return sum(len(p[0]) for p in parts.values())


def display(scale, lift=0.0):
    def pose(rotation, translation, factor):
        return {"rotation": rotation, "translation": translation, "scale": [round(factor, 4)] * 3}
    # Machines face north in model space, so 210 degrees turns their front towards the viewer.
    return {
        "gui": pose([25, 210, 0], [0, lift, 0], scale),
        "ground": pose([0, 0, 0], [0, 3, 0], scale * 0.5),
        "fixed": pose([0, 0, 0], [0, 0, 0], scale * 0.9),
        "head": pose([0, 180, 0], [0, 12, 0], scale),
        "thirdperson_righthand": pose([75, 45, 0], [0, 2.5, 0], scale * 0.6),
        "firstperson_righthand": pose([0, 135, 0], [0, 0, 0], scale * 0.62),
        "firstperson_lefthand": pose([0, 225, 0], [0, 0, 0], scale * 0.62),
    }


def slot_machine():
    m = Machine("slot_machine", (1, 2, 1), "burgundy", (16, -8, 0), display(0.46))
    # Plinth and lower cabinet
    m.box(0.7, 0, 2.2, 13.8, 1.2, 15.6, "black_gloss")
    m.box(0.9, 1.2, 2, 13.6, 1.6, 15.7, "gold")
    m.box(1, 1.6, 2.5, 13.5, 11.8, 15.2, "burgundy")
    m.box(0.6, 1.6, 2.1, 1.3, 11.8, 3.2, "gold")
    m.box(13.2, 1.6, 2.1, 13.9, 11.8, 3.2, "gold")
    # Belly art and coin entry
    m.box(1.7, 6.1, 2.2, 10.2, 11.3, 2.5, "gold", glow=9, front="fit:slot_belly")
    m.box(10.6, 6.1, 2.1, 12.8, 11.3, 2.5, "chrome", front="fit:coin_slot")
    # Payout tray
    m.box(2.4, 2.2, 0.5, 12.1, 2.7, 2.5, "chrome")
    m.box(2.4, 2.7, 0.5, 12.1, 3.7, 0.9, "chrome")
    m.box(2.4, 2.7, 0.9, 2.8, 4.1, 2.5, "chrome")
    m.box(11.7, 2.7, 0.9, 12.1, 4.1, 2.5, "chrome")
    m.box(2.8, 2.7, 2.35, 11.7, 5.4, 2.5, "screen")
    m.box(2.4, 5.4, 1.7, 12.1, 5.8, 2.5, "gold")
    # Button deck
    m.box(0.7, 11.8, 0.6, 13.8, 13.2, 15.2, "black_gloss", top="fit:slot_deck", front="burgundy")
    m.box(0.6, 11.7, 0.4, 13.9, 12.0, 0.7, "gold")
    m.box(1.6, 13.2, 1.5, 3.2, 13.6, 2.7, "neon_cyan", glow=12)
    m.box(4.1, 13.2, 1.5, 5.7, 13.6, 2.7, "neon_gold", glow=12)
    m.box(6.6, 13.2, 1.5, 8.2, 13.6, 2.7, "neon_magenta", glow=12)
    m.box(9.7, 13.2, 1.2, 12.9, 13.35, 3.2, "gold")
    m.box(9.95, 13.35, 1.4, 12.65, 13.9, 3.0, "neon_red", glow=13)
    # Reel housing
    m.box(1, 13.2, 11.5, 13.5, 24.4, 15.2, "burgundy")
    m.box(1, 13.2, 3.6, 2, 24.4, 11.5, "burgundy")
    m.box(12.5, 13.2, 3.6, 13.5, 24.4, 11.5, "burgundy")
    m.box(2, 13.2, 3.9, 12.5, 16.6, 11.5, "black_gloss", front="screen")
    m.box(2, 16.6, 11, 12.5, 23.6, 11.5, "screen")
    m.box(1.7, 23.6, 3.2, 12.8, 24.4, 11.5, "burgundy", front="gold", bottom="screen")
    m.box(1.7, 16.3, 3.2, 12.8, 16.9, 3.9, "gold")
    m.box(1.4, 13.2, 3.2, 2.1, 24.4, 3.9, "gold")
    m.box(12.4, 13.2, 3.2, 13.1, 24.4, 3.9, "gold")
    m.box(0.85, 13.2, 3.0, 1.4, 24.4, 3.6, "neon_red", glow=14)
    m.box(13.1, 13.2, 3.0, 13.65, 24.4, 3.6, "neon_red", glow=14)
    m.box(2.1, 16.9, 5.5, 12.4, 23.6, 5.6, "screen", item_only=True, front="fit:slot_reels_item", back=None, top=None, bottom=None, left=None, right=None)
    # Jackpot display and marquee
    m.box(0.8, 24.4, 2.6, 13.7, 27.0, 15.0, "burgundy", front="screen")
    m.box(0.7, 24.3, 2.3, 13.8, 24.7, 2.9, "gold")
    m.box(0.5, 27.0, 2, 14.0, 31.0, 15.0, "burgundy", glow=0, front=None)
    m.box(0.5, 27.0, 1.9, 14.0, 31.0, 2, "gold", glow=14, front="fit:slot_marquee", back=None)
    m.box(0.3, 31.0, 1.7, 14.2, 31.5, 15.2, "gold")
    m.box(5.9, 31.5, 7.2, 8.6, 32, 9.9, "chrome")
    # Lever mount
    m.box(13.5, 13.6, 6.4, 14.5, 17.4, 10.2, "chrome")
    m.box(13.9, 14.4, 7.2, 14.8, 16.6, 9.4, "gold")
    return m


def roulette_table():
    m = Machine("roulette_table", (3, 1, 2), "walnut", (32, 0, -8), display(0.42, 1.5))
    for u0, u1 in ((7, 23), (31, 43)):
        m.box(u0 - 1.5, 0, 7, u1 + 1.5, 1, 25, "gold")
        m.box(u0, 1, 8.5, u1, 9.5, 23.5, "walnut")
        m.box(u0 - 0.4, 7.6, 8.1, u1 + 0.4, 8.2, 23.9, "gold")
    m.box(1, 9.5, 1, 47, 12.6, 31, "walnut", front="fit:roulette_apron", back="fit:roulette_apron")
    m.box(1.2, 9.2, 1.2, 46.8, 9.5, 30.8, "neon_gold", glow=11)
    m.box(1.8, 12.6, 1.8, 46.2, 13.0, 30.2, "walnut", top="felt")
    # Padded leather rail
    m.box(0, 12.2, 0, 48, 14.0, 1.8, "leather")
    m.box(0, 12.2, 30.2, 48, 14.0, 32, "leather")
    m.box(0, 12.2, 1.8, 1.8, 14.0, 30.2, "leather")
    m.box(46.2, 12.2, 1.8, 48, 14.0, 30.2, "leather")
    m.box(1.8, 13.0, 1.8, 46.2, 13.4, 2.1, "gold")
    m.box(1.8, 13.0, 29.9, 46.2, 13.4, 30.2, "gold")
    m.box(1.8, 13.0, 2.1, 2.1, 13.4, 29.9, "gold")
    m.box(45.9, 13.0, 2.1, 46.2, 13.4, 29.9, "gold")
    # Cashier: coin entry and payout cup on the front rail
    m.box(33.5, 14.0, 0.3, 36.5, 14.25, 1.6, "chrome")
    m.box(34.0, 14.25, 0.75, 36.0, 14.3, 1.1, "screen")
    m.box(37.5, 10.0, -1.6, 45.5, 10.4, 1, "chrome")
    m.box(37.5, 10.4, -1.6, 45.5, 11.4, -1.2, "chrome")
    m.box(37.5, 10.4, -1.2, 37.9, 11.8, 1, "chrome")
    m.box(45.1, 10.4, -1.2, 45.5, 11.8, 1, "chrome")
    m.box(37.9, 10.4, 0.8, 45.1, 12.0, 0.99, "screen")
    # Result board
    m.box(37.4, 13.0, 30.3, 38.6, 19.0, 31.3, "gold")
    m.box(30.0, 19.0, 30.1, 46.0, 28.0, 31.6, "walnut", front="screen")
    for v0, v1 in ((18.6, 19.0), (28.0, 28.4)):
        m.box(29.6, v0, 29.9, 46.4, v1, 31.8, "gold")
    m.box(29.6, 19.0, 29.9, 30.0, 28.0, 31.8, "neon_gold", glow=13)
    m.box(46.0, 19.0, 29.9, 46.4, 28.0, 31.8, "neon_gold", glow=13)
    # Icon-only wheel and layout
    m.box(3.0, 13.0, 3.5, 28.0, 14.4, 28.5, "walnut", item_only=True, top="gold")
    m.box(4.5, 14.4, 5.0, 26.5, 14.5, 27.0, "gold", item_only=True, top="fit:roulette_wheel_item", front=None, back=None, left=None, right=None)
    m.box(31.0, 13.0, 2.6, 45.0, 13.05, 29.4, "felt", item_only=True, top="fit:roulette_layout_item", front=None, back=None, left=None, right=None)
    return m


def coin_pusher():
    m = Machine("coin_pusher", (2, 2, 2), "blue_lacquer", (24, -8, -8), display(0.38))
    # Plinth and lower cabinet up to the collection tray
    m.box(1, 0, 3, 31, 1.4, 31.4, "black_gloss")
    m.box(0.8, 1.4, 2.8, 31.2, 1.8, 31.6, "gold")
    m.box(1, 1.8, 3, 31, 7.2, 31.4, "blue_lacquer")
    m.box(2.2, 2.2, 2.7, 29.8, 5.4, 3, "gold", glow=9, front="fit:pusher_belly")
    # Control ledge with three buttons and a coin entry
    m.box(2, 5.6, 0.6, 30, 7.0, 3, "black_gloss", front="fit:pusher_controls", top="gold")
    m.box(5.6, 7.0, 1.1, 7.8, 7.45, 2.4, "neon_cyan", glow=13)
    m.box(14.2, 7.0, 1.0, 17.8, 7.55, 2.5, "neon_red", glow=13)
    m.box(24.2, 7.0, 1.1, 26.4, 7.45, 2.4, "neon_cyan", glow=13)
    m.box(27.6, 7.0, 0.9, 29.4, 8.4, 2.6, "chrome")
    m.box(28.35, 7.4, 0.8, 28.65, 8.2, 0.9, "screen")
    # Collection tray: chrome cup in front of the lip
    m.box(1, 7.2, 3, 31, 7.7, 9, "chrome")
    m.box(3.4, 7.7, 2.8, 28.6, 9.0, 3.3, "chrome")
    m.box(1, 7.7, 2.6, 3.4, 13.0, 9, "blue_lacquer")
    m.box(28.6, 7.7, 2.6, 31, 13.0, 9, "blue_lacquer")
    m.box(3.4, 11.3, 2.6, 28.6, 11.9, 3.2, "gold")
    m.box(3.4, 11.9, 2.7, 28.6, 13.0, 3.1, "bulbs", glow=13)
    # Deck, gutters and side walls. Units: 1 block of playfield = 16 pixels, back wall at w = 29.
    m.box(4, 7.7, 9, 28, 13.0, 29, "blue_lacquer", top="fit:pusher_deck", front="chrome")
    m.box(1, 7.2, 9, 31, 7.9, 29, "screen")
    for outer, inner, a, b in ((1, 2, 2, 4), (30, 31, 28, 30)):
        m.box(outer, 7.9, 9, inner, 13.0, 29, "blue_lacquer")
        m.box(a, 7.9, 14.6, b, 13.0, 29, "blue_lacquer")
    for a, b, c, d in ((1, 3.6, 3.6, 4), (28.4, 31, 28, 28.4)):
        m.box(a, 13.0, 14.6, b, 15.4, 29, "blue_lacquer")
        m.box(c, 13.0, 14.6, d, 15.4, 29, "chrome")
        m.box(a, 15.4, 14.6, b, 15.8, 29, "neon_magenta", glow=12)
    # Back board, pegs and rear compartment
    m.box(1, 13.0, 29, 31, 25, 31.4, "blue_lacquer", front="screen")
    m.box(4, 14.8, 28.8, 28, 25, 29, "gold", glow=10, front="fit:pusher_backboard", back=None)
    for row, height in enumerate((0.58, 0.48, 0.38, 0.28)):
        count = 8 if row % 2 == 0 else 7
        for i in range(count):
            u = 16 + (i - (count - 1) / 2) * 3
            v = 13 + height * 16
            m.box(u - 0.2, v - 0.2, 27.6, u + 0.2, v + 0.2, 28.8, "chrome")
    # Corner posts and roof
    for a, b in ((1, 2.2), (29.8, 31)):
        m.box(a, 13.0, 2.8, b, 25, 4.0, "gold")
        m.box(a, 15.8, 28.0, b, 25, 29, "gold")
    m.box(1, 24.9, 25.2, 31, 25.1, 26.8, "chrome")
    m.box(0.6, 25, 2.2, 31.4, 31.4, 31.6, "blue_lacquer", front=None, bottom="screen")
    m.box(0.6, 26.4, 2.1, 31.4, 31.4, 2.2, "gold", glow=14, front="fit:pusher_marquee", back=None)
    m.box(0.6, 25, 2.0, 31.4, 26.4, 2.2, "gold", front="screen")
    m.box(3, 24.8, 4.5, 29, 25, 5.5, "neon_cyan", glow=15)
    m.box(0.4, 31.4, 1.9, 31.6, 32, 31.8, "gold")
    # Icon-only shelf and coins
    m.box(4, 13.0, 20, 28, 14.6, 28.9, "chrome", item_only=True, front="bulbs")
    for i in range(38):
        u, w = 5.5 + (i * 7.3) % 21, 10.5 + (i * 3.7) % 16
        v = 14.6 if w > 21 else 13.0
        m.box(u - 1, v, w - 1, u + 1, v + 0.45, w + 1, "gold", item_only=True)
    return m


def generate():
    counts = {machine.name: machine.write() for machine in (slot_machine(), roulette_table(), coin_pusher())}
    for name in ("casino_coin", "casino_bill_5", "casino_bill_20", "casino_bill_100"):
        write_json(ASSETS / f"models/item/{name}.json", {"parent": "minecraft:item/generated", "textures": {"layer0": f"{NS}:item/{name}"}})
        write_json(ASSETS / f"items/{name}.json", {"model": {"type": "minecraft:model", "model": f"{NS}:item/{name}"}})
    chars = "0123456789,-$"
    write_json(ASSETS / "font/led.json", {"providers": [
        {"type": "space", "advances": {" ": 4}},
        {"type": "bitmap", "file": f"{NS}:font/led.png", "height": 12, "ascent": 10, "chars": [chars]},
    ]})
    print("cabinet elements:", counts)


if __name__ == "__main__":
    generate()
