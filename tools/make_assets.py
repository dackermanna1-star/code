"""Writes block and item models, block textures, interface pictures, recipes, loot tables, tags and the English text."""
import json
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../src/main/resources")
ASSETS = os.path.join(BASE, "assets/crumplezone")
DATA = os.path.join(BASE, "data/crumplezone")
rng = np.random.default_rng(5)

CARS = {
    "meridian": ("Meridian", "A sensible family saloon", 0x2E5E8C, "minecraft:iron_block"),
    "vandal": ("Vandal V8", "Rear-wheel drive and very little restraint", 0xD9600F, "minecraft:blaze_powder"),
    "packhorse": ("Packhorse", "Four-wheel-drive pickup for bad roads and no roads", 0x4A5B3C, "minecraft:chest"),
    "pip": ("Pip", "Turbocharged hot hatch", 0xE8B80F, "minecraft:slime_ball"),
    "stiletto": ("Stiletto", "Mid-engined V10 supercar", 0x7BD11A, "minecraft:diamond"),
}


def write(root, path, value):
    path = os.path.join(root, path)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(value, f, indent=2, ensure_ascii=False)
        f.write("\n")


def picture(name, img):
    path = os.path.join(ASSETS, "textures", name + ".png")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path)


# ---- Block textures -----------------------------------------------------------------------------------------------

def grain(size, colour, spread, flecks=0.0):
    a = np.full((size, size, 3), colour, float) + rng.normal(0, spread, (size, size, 1))
    if flecks:
        a[rng.random((size, size)) < flecks] += 26
        a[rng.random((size, size)) < flecks] -= 16
    return a


def image(a, alpha=None):
    a = np.clip(a, 0, 255).astype(np.uint8)
    if alpha is not None:
        a = np.dstack([a, np.asarray(alpha, np.uint8)])
    return Image.fromarray(a)


tarmac = grain(16, (58, 59, 62), 4, 0.07)
picture("block/asphalt", image(tarmac))
line = tarmac.copy()
line[:, 7:9] = np.array([214, 212, 204]) + rng.normal(0, 6, (16, 2, 1))
picture("block/asphalt_line", image(line))
double = tarmac.copy()
for c in (5, 9):
    double[:, c:c + 2] = np.array([222, 168, 40]) + rng.normal(0, 6, (16, 2, 1))
picture("block/asphalt_double_line", image(double))

concrete = grain(16, (148, 149, 147), 4, 0.03)
barrier = concrete.copy()
barrier[0] += 14
barrier[-1] -= 18
picture("block/barrier", image(barrier))

yy, xx = np.mgrid[0:16, 0:16]
hazard = np.where((((xx + yy) // 4) % 2 == 0)[..., None], (226, 180, 32), (34, 34, 36)) + rng.normal(0, 4, (16, 16, 1))
wall = grain(16, (120, 122, 124), 4, 0.02)
wall[3:13] = hazard[3:13]
wall[[2, 13]] = (84, 86, 88)
picture("block/crash_wall", image(wall))
picture("block/crash_wall_end", image(grain(16, (120, 122, 124), 4, 0.02)))

ramp = concrete.copy()
for i in range(16):
    y = abs(i - 7.5) * 0.7 + 4
    for dy in range(3):
        ramp[int(y) + dy, i] = np.array([224, 176, 36]) + rng.normal(0, 5)
picture("block/ramp", image(ramp))
# Sides are cut to the slope by transparency, four pixels to each of the usual ones.
fine = np.kron(concrete, np.ones((4, 4, 1)))
for rise in range(4):
    top = 64 - (rise * 16 + (np.arange(64) + 0.5) / 4)
    mask = (np.arange(64)[:, None] + 0.5 >= top[None, :]) * 255
    side = fine.copy()
    side[(np.arange(64)[:, None] + 0.5 < top[None, :] + 4)] = (112, 113, 111)
    picture(f"block/ramp_side_{rise}", image(side, mask))

tyre = grain(16, (30, 30, 32), 2)
for row in range(0, 16, 4):
    tyre[row] = (16, 16, 17)
    tyre[row + 2, ::2] = (44, 44, 46)
picture("block/tyre_stack", image(tyre))
r = np.hypot(xx - 7.5, yy - 7.5)
top = grain(16, (34, 34, 36), 2)
top[(r > 6.2) & (r < 6.9)] = (52, 52, 54)
top[r < 3.6] = (12, 12, 13)
picture("block/tyre_stack_top", image(top))

cone = grain(16, (232, 96, 24), 4)
cone[5:8] = np.array([236, 236, 232]) + rng.normal(0, 4, (3, 16, 1))
cone[11:13] = np.array([236, 236, 232]) + rng.normal(0, 4, (2, 16, 1))
picture("block/traffic_cone", image(cone))
picture("block/traffic_cone_base", image(grain(16, (44, 44, 46), 3)))


# ---- Block models -------------------------------------------------------------------------------------------------

def box(a, b, tex, **over):
    """An element with every face, mapped as if cut from a full block."""
    x0, y0, z0 = a
    x1, y1, z1 = b
    uv = {
        "north": [16 - x1, 16 - y1, 16 - x0, 16 - y0], "south": [x0, 16 - y1, x1, 16 - y0], "west": [z0, 16 - y1, z1, 16 - y0],
        "east": [16 - z1, 16 - y1, 16 - z0, 16 - y0], "up": [x0, z0, x1, z1], "down": [x0, 16 - z1, x1, 16 - z0],
    }
    return {"from": list(a), "to": list(b), "faces": {d: {"texture": over.get(d, tex), "uv": uv[d]} for d in uv if over.get(d, tex)}}


def block_model(name, textures, elements=None, parent="minecraft:block/block"):
    textures = {k: "crumplezone:block/" + v for k, v in textures.items()}
    value = {"parent": parent, "textures": textures}
    if elements:
        value["elements"] = elements
    write(ASSETS, f"models/block/{name}.json", value)


def item(name, model=None, extra=None):
    write(ASSETS, f"items/{name}.json", {"model": {"type": "minecraft:model", "model": model or f"crumplezone:block/{name}", **(extra or {})}})


TURNS = {"north": 0, "east": 90, "south": 180, "west": 270}


def facing(name):
    write(ASSETS, f"blockstates/{name}.json", {"variants": {f"facing={d}": {"model": f"crumplezone:block/{name}", **({"y": y} if y else {})} for d, y in TURNS.items()}})
    item(name)


for name in ("asphalt", "crash_wall"):
    write(ASSETS, f"blockstates/{name}.json", {"variants": {"": {"model": f"crumplezone:block/{name}"}}})
    item(name)

block_model("asphalt", {"all": "asphalt"}, parent="minecraft:block/cube_all")
block_model("crash_wall", {"side": "crash_wall", "end": "crash_wall_end"}, parent="minecraft:block/cube_column")
for name in ("asphalt_line", "asphalt_double_line"):
    block_model(name, {"top": name, "side": "asphalt", "bottom": "asphalt"}, parent="minecraft:block/cube_bottom_top")
    facing(name)

block_model("barrier", {"particle": "barrier", "all": "barrier"}, [
    box((0, 0, 3), (16, 4, 13), "#all"), box((0, 4, 5.5), (16, 15, 10.5), "#all", down=None),
    # Splayed cheeks between the foot and the top.
    {"from": [0, 3.6, 3.2], "to": [16, 8.4, 5.2], "rotation": {"origin": [8, 4, 4], "axis": "x", "angle": 28}, "faces": {"north": {"texture": "#all", "uv": [0, 7, 16, 12]}, "up": {"texture": "#all", "uv": [0, 0, 16, 2]}}},
    {"from": [0, 3.6, 10.8], "to": [16, 8.4, 12.8], "rotation": {"origin": [8, 4, 12], "axis": "x", "angle": -28}, "faces": {"south": {"texture": "#all", "uv": [0, 7, 16, 12]}, "up": {"texture": "#all", "uv": [0, 0, 16, 2]}}},
])
facing("barrier")
block_model("tyre_stack", {"particle": "tyre_stack", "side": "tyre_stack", "top": "tyre_stack_top"},
            [box((1, i * 4, 1), (15, i * 4 + 3.4, 15), "#side", up="#top", down="#top") for i in range(4)] + [box((2, 0, 2), (14, 15.9, 14), "#side", up=None, down=None)])
facing("tyre_stack")
block_model("traffic_cone", {"particle": "traffic_cone", "side": "traffic_cone", "base": "traffic_cone_base"}, [
    box((3.5, 0, 3.5), (12.5, 1, 12.5), "#base"), box((5, 1, 5), (11, 4, 11), "#side"), box((5.7, 4, 5.7), (10.3, 7, 10.3), "#side"),
    box((6.4, 7, 6.4), (9.6, 10, 9.6), "#side"), box((7.1, 10, 7.1), (8.9, 12.5, 8.9), "#side")])
facing("traffic_cone")

variants = {}
for rise in range(4):
    lo, hi = rise * 4, rise * 4 + 4
    mid = (lo + hi) / 2
    # Facing north, the surface climbs towards z = 0. One pixel in four is a slope of 14.036 degrees.
    elements = [
        {"from": [0, mid, 0], "to": [16, mid, 16], "rotation": {"origin": [8, mid, 8], "axis": "x", "angle": 14.0362, "rescale": True},
         "faces": {"up": {"texture": "#top", "uv": [0, 0, 16, 16]}}},
        {"from": [0, 0, 0], "to": [16, 16, 16], "faces": {
            "east": {"texture": "#side", "uv": [0, 0, 16, 16], "cullface": "east"}, "west": {"texture": "#side", "uv": [16, 0, 0, 16], "cullface": "west"},
            "down": {"texture": "#base", "uv": [0, 0, 16, 16], "cullface": "down"}}},
        {"from": [0, 0, 0], "to": [16, hi, 16], "faces": {"north": {"texture": "#base", "uv": [0, 16 - hi, 16, 16], "cullface": "north"}}},
    ]
    if lo:
        elements.append({"from": [0, 0, 0], "to": [16, lo, 16], "faces": {"south": {"texture": "#base", "uv": [0, 16 - lo, 16, 16], "cullface": "south"}}})
    block_model(f"ramp_{rise}", {"particle": "barrier", "top": "ramp", "base": "barrier", "side": f"ramp_side_{rise}"}, elements)
    for d, y in TURNS.items():
        variants[f"facing={d},rise={rise}"] = {"model": f"crumplezone:block/ramp_{rise}", **({"y": y} if y else {})}
write(ASSETS, "blockstates/ramp.json", {"variants": variants})
item("ramp", "crumplezone:block/ramp_1")


# ---- Items --------------------------------------------------------------------------------------------------------

def signed(rgb):
    v = 0xFF000000 | rgb
    return v - (1 << 32)


for car, (_, _, paint, _) in CARS.items():
    write(ASSETS, f"models/item/{car}.json", {"parent": "minecraft:item/generated", "textures": {"layer0": f"crumplezone:item/{car}_paint", "layer1": f"crumplezone:item/{car}"}})
    item(car, f"crumplezone:item/{car}", {"tints": [{"type": "minecraft:dye", "default": signed(paint)}]})
for name, parent in (("wrench", "handheld"), ("engine", "generated"), ("wheel", "generated")):
    write(ASSETS, f"models/item/{name}.json", {"parent": f"minecraft:item/{parent}", "textures": {"layer0": f"crumplezone:item/{name}"}})
    item(name, f"crumplezone:item/{name}")


def sketch(size, draw):
    """Draws at eight times the size and shrinks, keeping crisp edges."""
    img = Image.new("RGBA", (size * 8, size * 8))
    draw(ImageDraw.Draw(img))
    small = np.asarray(img.resize((size, size), Image.BOX)).copy().astype(float)
    a = small[..., 3:4]
    small[..., :3] = np.where(a > 0, small[..., :3], 0)
    small[..., 3] = np.where(small[..., 3] > 110, 255, 0)
    return Image.fromarray(small.astype(np.uint8))


def wrench(d):
    d.line((22, 106, 84, 44), fill=(96, 102, 110), width=20)
    d.line((22, 103, 84, 41), fill=(168, 175, 184), width=9)
    d.ellipse((64, 8, 120, 64), fill=(128, 135, 144))
    d.ellipse((70, 12, 114, 56), fill=(178, 185, 194))
    d.polygon([(90, 38), (128, -14), (142, 14), (104, 46)], fill=(0, 0, 0, 0))
    d.ellipse((6, 92, 38, 124), fill=(128, 135, 144))
    d.ellipse((15, 101, 29, 115), fill=(0, 0, 0, 0))


def engine(d):
    d.rectangle((24, 48, 104, 104), fill=(84, 88, 94))
    d.rectangle((24, 48, 104, 58), fill=(120, 126, 133))
    d.rectangle((32, 24, 96, 48), fill=(168, 44, 36))
    d.rectangle((32, 24, 96, 32), fill=(206, 74, 60))
    for x in (40, 56, 72, 88):
        d.rectangle((x - 4, 14, x + 3, 26), fill=(40, 42, 46))
    d.rectangle((32, 104, 96, 114), fill=(52, 55, 60))
    d.ellipse((90, 66, 122, 98), fill=(44, 46, 50))
    d.ellipse((99, 75, 113, 89), fill=(160, 166, 173))
    for x in (34, 50, 66):
        d.rectangle((x, 66, x + 9, 96), fill=(64, 67, 72))
    d.rectangle((8, 54, 24, 70), fill=(150, 156, 163))


def wheel(d):
    d.ellipse((6, 6, 121, 121), fill=(26, 26, 28))
    d.ellipse((14, 14, 113, 113), fill=(42, 42, 45))
    d.ellipse((30, 30, 97, 97), fill=(66, 69, 74))
    for i in range(5):
        a = i * 2 * np.pi / 5 - np.pi / 2
        x, y = 63.5 + np.cos(a) * 32, 63.5 + np.sin(a) * 32
        d.line((63.5, 63.5, x, y), fill=(188, 194, 201), width=13)
    d.ellipse((30, 30, 97, 97), outline=(176, 182, 190), width=6)
    d.ellipse((53, 53, 74, 74), fill=(214, 219, 225))


for name, draw in (("wrench", wrench), ("engine", engine), ("wheel", wheel)):
    picture("item/" + name, sketch(16, draw))


# ---- Dashboard ----------------------------------------------------------------------------------------------------

S = 4
dial = Image.new("RGBA", (256 * S, 256 * S))
d = ImageDraw.Draw(dial)
d.ellipse((2 * S, 2 * S, 254 * S, 254 * S), fill=(8, 10, 13, 168))
d.ellipse((2 * S, 2 * S, 254 * S, 254 * S), outline=(196, 204, 212, 210), width=4 * S)
d.ellipse((7 * S, 7 * S, 249 * S, 249 * S), outline=(20, 24, 28, 200), width=2 * S)
d.ellipse((76 * S, 76 * S, 180 * S, 180 * S), fill=(8, 10, 13, 90))
picture("gui/dial", dial.resize((256, 256), Image.LANCZOS))


def icon(draw):
    img = Image.new("RGBA", (256, 256))
    draw(ImageDraw.Draw(img))
    return img.resize((32, 32), Image.LANCZOS)


W = (255, 255, 255, 255)


def lamp(d, slant):
    d.pieslice((96, 48, 256, 208), -90, 90, fill=W)
    d.rectangle((160, 48, 178, 208), fill=W)
    for y in (64, 104, 144, 184):
        d.line((20, y + slant, 132, y), fill=W, width=16)


ICONS = [
    lambda d: d.polygon([(16, 128), (128, 32), (128, 88), (240, 88), (240, 168), (128, 168), (128, 224)], fill=W),
    lambda d: d.polygon([(240, 128), (128, 32), (128, 88), (16, 88), (16, 168), (128, 168), (128, 224)], fill=W),
    lambda d: lamp(d, 22),
    lambda d: lamp(d, 0),
    lambda d: (d.ellipse((52, 52, 204, 204), outline=W, width=16), d.rectangle((119, 84, 137, 140), fill=W), d.ellipse((117, 154, 139, 176), fill=W),
               d.arc((14, 14, 242, 242), 130, 230, fill=W, width=16), d.arc((14, 14, 242, 242), -50, 50, fill=W, width=16)),
    lambda d: (d.polygon([(48, 96), (88, 96), (104, 72), (176, 72), (176, 96), (200, 112), (200, 136), (232, 136), (232, 184), (200, 184), (176, 208), (88, 208), (64, 176), (48, 176)], outline=W, width=16),
               d.line((104, 48, 168, 48), fill=W, width=16), d.line((136, 48, 136, 72), fill=W, width=16), d.line((20, 108, 20, 164), fill=W, width=16), d.line((20, 136, 48, 136), fill=W, width=14)),
    lambda d: (d.line((128, 28, 128, 150), fill=W, width=22), d.ellipse((98, 128, 158, 188), fill=W), d.line((128, 56, 176, 56), fill=W, width=14), d.line((128, 92, 176, 92), fill=W, width=14),
               d.line((24, 216, 80, 200, 128, 220, 176, 200, 232, 216), fill=W, width=14)),
    lambda d: (d.rounded_rectangle((84, 40, 172, 120), 24, fill=W), d.line((72, 236, 120, 196, 84, 168, 112, 140), fill=W, width=16), d.line((152, 236, 200, 196, 164, 168, 192, 140), fill=W, width=16)),
    lambda d: (d.arc((40, 24, 216, 216), -60, 240, fill=W, width=18), d.line((84, 204, 172, 204), fill=W, width=18), d.rectangle((119, 76, 137, 140), fill=W), d.ellipse((117, 154, 139, 176), fill=W)),
    lambda d: d.polygon([(128, 12), (168, 80), (180, 60), (212, 136), (200, 204), (152, 240), (104, 240), (56, 204), (44, 136), (76, 84), (92, 112)], fill=W),
]
strip = Image.new("RGBA", (320, 32))
for i, draw in enumerate(ICONS):
    strip.paste(icon(draw), (i * 32, 0))
picture("gui/icons", strip)


# ---- Data ---------------------------------------------------------------------------------------------------------

BLOCKS = {
    "asphalt": "Asphalt", "asphalt_line": "Asphalt with Lane Line", "asphalt_double_line": "Asphalt with Double Line", "ramp": "Ramp",
    "barrier": "Concrete Barrier", "crash_wall": "Crash Test Wall", "tyre_stack": "Tyre Stack", "traffic_cone": "Traffic Cone",
}
for name in BLOCKS:
    write(DATA, f"loot_table/blocks/{name}.json", {"type": "minecraft:block", "pools": [{"rolls": 1, "conditions": [{"condition": "minecraft:survives_explosion"}],
          "entries": [{"type": "minecraft:item", "name": f"crumplezone:{name}"}]}], "random_sequence": f"crumplezone:blocks/{name}"})


def recipe(name, pattern, key, count=1, unlock="minecraft:iron_ingot"):
    write(DATA, f"recipe/{name}.json", {"type": "minecraft:crafting_shaped", "category": "misc", "pattern": pattern, "key": key, "result": {"id": f"crumplezone:{name}", "count": count}})
    write(DATA, f"advancement/recipes/{name}.json", {
        "parent": "minecraft:recipes/root",
        "criteria": {"has_ingredient": {"trigger": "minecraft:inventory_changed", "conditions": {"items": [{"items": unlock}]}},
                     "has_the_recipe": {"trigger": "minecraft:recipe_unlocked", "conditions": {"recipe": f"crumplezone:{name}"}}},
        "requirements": [["has_the_recipe", "has_ingredient"]], "rewards": {"recipes": [f"crumplezone:{name}"]}})


recipe("wrench", ["I I", " I ", " I "], {"I": "minecraft:iron_ingot"})
recipe("wheel", [" K ", "KIK", " K "], {"K": "minecraft:dried_kelp", "I": "minecraft:iron_ingot"}, 2)
recipe("engine", ["IPI", "CFC", "IRI"], {"I": "minecraft:iron_ingot", "P": "minecraft:piston", "C": "minecraft:copper_ingot", "F": "minecraft:furnace", "R": "minecraft:redstone"})
for car, (_, _, _, special) in CARS.items():
    recipe(car, ["IGI", "WEW", "WSW"], {"I": "minecraft:iron_block", "G": "minecraft:glass_pane", "W": "crumplezone:wheel", "E": "crumplezone:engine", "S": special}, unlock="crumplezone:engine")
recipe("asphalt", ["GGG", "GCG", "GGG"], {"G": "minecraft:gravel", "C": ["minecraft:coal", "minecraft:charcoal"]}, 8, "minecraft:gravel")
recipe("asphalt_line", ["AAA", "ADA", "AAA"], {"A": "crumplezone:asphalt", "D": "minecraft:white_dye"}, 8, "crumplezone:asphalt")
recipe("asphalt_double_line", ["AAA", "ADA", "AAA"], {"A": "crumplezone:asphalt", "D": "minecraft:yellow_dye"}, 8, "crumplezone:asphalt")
recipe("ramp", ["  A", " AA", "AAA"], {"A": "crumplezone:asphalt"}, 6, "crumplezone:asphalt")
recipe("barrier", [" C ", "CCC"], {"C": "minecraft:light_gray_concrete"}, 4, "minecraft:light_gray_concrete")
recipe("crash_wall", ["OIO", "IYI", "OIO"], {"O": "minecraft:obsidian", "I": "minecraft:iron_ingot", "Y": "minecraft:yellow_dye"}, 8, "minecraft:obsidian")
recipe("tyre_stack", ["W", "W", "W"], {"W": "crumplezone:wheel"}, 2, "crumplezone:wheel")
recipe("traffic_cone", ["O", "W", "S"], {"O": "minecraft:orange_concrete", "W": "minecraft:white_concrete", "S": "minecraft:stone_slab"}, 8, "minecraft:orange_concrete")

write(DATA, "damage_type/crash.json", {"message_id": "crumplezone.crash", "exhaustion": 0.0, "scaling": "never"})
write(DATA, "damage_type/run_over.json", {"message_id": "crumplezone.run_over", "exhaustion": 0.1, "scaling": "when_caused_by_living_non_player"})
VANILLA = os.path.join(BASE, "data/minecraft")
write(VANILLA, "tags/damage_type/no_knockback.json", {"values": ["crumplezone:crash", "crumplezone:run_over"]})
write(VANILLA, "tags/damage_type/bypasses_shield.json", {"values": ["crumplezone:crash", "crumplezone:run_over"]})
write(VANILLA, "tags/damage_type/panic_causes.json", {"values": ["crumplezone:run_over"]})
write(VANILLA, "tags/item/dyeable.json", {"values": ["crumplezone:" + c for c in CARS]})
write(VANILLA, "tags/block/mineable/pickaxe.json", {"values": ["crumplezone:" + b for b in ("asphalt", "asphalt_line", "asphalt_double_line", "ramp", "barrier", "crash_wall")]})

text = {"itemGroup.crumplezone": "Crumple Zone", "item.crumplezone.wrench": "Wrench", "item.crumplezone.engine": "Engine", "item.crumplezone.wheel": "Wheel"}
for car, (title, blurb, _, _) in CARS.items():
    text[f"item.crumplezone.{car}"] = title
    text[f"item.crumplezone.{car}.tooltip"] = blurb
    text[f"entity.crumplezone.{car}"] = title
for name, title in BLOCKS.items():
    text[f"block.crumplezone.{name}"] = title
text |= {
    "key.category.crumplezone.driving": "Crumple Zone: Driving",
    "key.crumplezone.horn": "Horn", "key.crumplezone.look_back": "Look Back (Hold)", "key.crumplezone.recover": "Recover / Repair (Creative)",
    "key.crumplezone.lights": "Headlights", "key.crumplezone.left": "Left Indicator", "key.crumplezone.right": "Right Indicator", "key.crumplezone.hazards": "Hazard Lights",
    "key.crumplezone.shift_down": "Shift Down", "key.crumplezone.shift_up": "Shift Up", "key.crumplezone.transmission": "Manual / Automatic",
    "key.crumplezone.assists": "Driving Assists", "key.crumplezone.engine": "Start / Stop Engine", "key.crumplezone.slow_motion": "Slow Motion",
    "crumplezone.manual": "Manual gearbox", "crumplezone.automatic": "Automatic gearbox", "crumplezone.assists_on": "Driving assists on", "crumplezone.assists_off": "Driving assists off",
    "crumplezone.not_allowed": "Slow motion affects the whole server, so it needs operator rights", "crumplezone.no_room": "There is no room for a car here",
    "crumplezone.real_time": "Real time", "crumplezone.slow_motion": "Slow motion: %s times slower",
    "crumplezone.hud.slow": "Slow motion %s",
    "crumplezone.hint.drive": "%1$s/%2$s accelerate and brake, %3$s/%4$s steer, %5$s handbrake",
    "crumplezone.hint.view": "%1$s change view, %2$s lights, %3$s horn, %4$s slow motion",
    "crumplezone.hint.recover": "%1$s recover the car, %2$s get out",
    "death.attack.crumplezone.crash": "%1$s forgot which pedal was the brake",
    "death.attack.crumplezone.crash.player": "%1$s crashed while trying to get away from %2$s",
    "death.attack.crumplezone.run_over": "%1$s was run over by %2$s",
    "death.attack.crumplezone.run_over.item": "%1$s was run over by %2$s",
    "commands.crumplezone.no_car": "There is no car nearby", "commands.crumplezone.no_model": "There is no such model; try " + ", ".join(CARS),
    "commands.crumplezone.spawned": "Spawned a %s", "commands.crumplezone.launched": "Launched at %s km/h", "commands.crumplezone.repaired": "Good as new",
    "commands.crumplezone.cleared": "Removed %s cars", "commands.crumplezone.stats": "%s cars loaded, %s moving, %s ms per tick",
    "subtitles.crumplezone.starter": "Engine starts", "subtitles.crumplezone.backfire": "Exhaust pops", "subtitles.crumplezone.skid": "Tyres squeal", "subtitles.crumplezone.burst": "Tyre bursts",
    "subtitles.crumplezone.crash": "Metal crumples", "subtitles.crumplezone.glass": "Glass shatters", "subtitles.crumplezone.tear": "Metal tears", "subtitles.crumplezone.scrape": "Metal scrapes",
    "subtitles.crumplezone.horn": "Horn sounds", "subtitles.crumplezone.fire": "Car burns",
}
write(ASSETS, "lang/en_us.json", text)
print("done")
