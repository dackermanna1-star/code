#!/usr/bin/env python3
"""Writes the repetitive JSON: block states, models, item definitions, recipes, loot tables, tags."""
import json
import os

ROOT = os.path.join(os.path.dirname(__file__), "../src/main/resources")
A = "assets/crumplezone/"
D = "data/crumplezone/"
CARS = {"meridian": 0, "stiletto": 0, "pip": 0, "packmule": 0, "breadbox": 0, "goliath": 0}


def put(path, value):
    path = os.path.join(ROOT, path + ".json")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as f:
        json.dump(value, f, indent=2)
        f.write("\n")


def default_colors():
    src = open(os.path.join(os.path.dirname(__file__), "../src/main/java/dev/crumplezone/vehicle/VehicleCatalog.java")).read()
    out = {}
    for car in CARS:
        part = src[src.index('s.id = "%s"' % car):]
        k = part.index("defaultColor = ") + 15
        out[car] = int(part[k:part.index(";", k)], 16)
    return out


# --- items -------------------------------------------------------------------------------------------------------
for car, color in default_colors().items():
    put(A + f"items/{car}", {"model": {"type": "minecraft:model", "model": f"crumplezone:item/{car}",
                                       "tints": [{"type": "minecraft:constant", "value": -1}, {"type": "minecraft:dye", "default": color - (1 << 24)}]}})
    put(A + f"models/item/{car}", {"parent": "minecraft:item/generated", "textures": {"layer0": f"crumplezone:item/{car}", "layer1": f"crumplezone:item/{car}_paint"},
                                   "display": {"gui": {"scale": [1.12, 1.12, 1.12]}}})
for tool in ("wrench", "winch"):
    put(A + f"items/{tool}", {"model": {"type": "minecraft:model", "model": f"crumplezone:item/{tool}"}})
    put(A + f"models/item/{tool}", {"parent": "minecraft:item/handheld", "textures": {"layer0": f"crumplezone:item/{tool}"}})

# --- blocks ------------------------------------------------------------------------------------------------------
T = "crumplezone:block/"


def block_item(name, model=None):
    put(A + f"items/{name}", {"model": {"type": "minecraft:model", "model": T + (model or name)}})


put(A + "blockstates/asphalt", {"variants": {"": [{"model": T + "asphalt"}, {"model": T + "asphalt", "y": 90}, {"model": T + "asphalt", "y": 180}, {"model": T + "asphalt", "y": 270}]}})
put(A + "models/block/asphalt", {"parent": "minecraft:block/cube_all", "textures": {"all": T + "asphalt"}})
put(A + "blockstates/asphalt_slab", {"variants": {"type=bottom": {"model": T + "asphalt_slab"}, "type=top": {"model": T + "asphalt_slab_top"}, "type=double": {"model": T + "asphalt"}}})
for suffix, parent in (("", "slab"), ("_top", "slab_top")):
    put(A + "models/block/asphalt_slab" + suffix, {"parent": "minecraft:block/" + parent, "textures": {k: T + "asphalt" for k in ("bottom", "top", "side")}})
put(A + "blockstates/asphalt_line", {"variants": {f"facing={f}": {"model": T + "asphalt_line", "y": y} for f, y in (("north", 0), ("south", 180), ("east", 90), ("west", 270))}})
put(A + "models/block/asphalt_line", {"parent": "minecraft:block/cube_bottom_top", "textures": {"top": T + "asphalt_line", "bottom": T + "asphalt", "side": T + "asphalt"}})
for n in ("asphalt", "asphalt_slab", "asphalt_line"):
    block_item(n)


def box(a, b, faces, **more):
    return {"from": a, "to": b, "faces": {f: ({"texture": t} if isinstance(t, str) else t) for f, t in faces.items()}, **more}


def every(side, top=None, bottom=None):
    return {**{f: side for f in ("north", "south", "east", "west")}, "up": top or side, "down": bottom or top or side}


put(A + "blockstates/concrete_barrier", {"variants": {f"facing={f}": {"model": T + "concrete_barrier", "y": y} for f, y in (("north", 0), ("south", 0), ("east", 90), ("west", 90))}})
put(A + "models/block/concrete_barrier", {
    "parent": "minecraft:block/block", "textures": {"side": T + "barrier_side", "end": T + "barrier", "particle": T + "barrier"},
    "elements": [
        box([0, 0, 3], [16, 3, 13], every("#end")),
        box([0, 3, 4], [16, 5, 12], every("#end")),
        box([0, 5, 5.2], [16, 7, 10.8], every("#end")),
        box([0, 7, 5.8], [16, 14, 10.2], every("#side", "#end")),
    ]})
block_item("concrete_barrier")
put(A + "blockstates/tyre_stack", {"variants": {"": [{"model": T + "tyre_stack"}, {"model": T + "tyre_stack", "y": 90}]}})
tyres = []
for i in range(4):
    y0, y1 = i * 4 + 0.15, i * 4 + 3.85
    tyres += [box([3, y0, 1], [13, y1, 15], every("#side", "#top")), box([1, y0, 3], [15, y1, 13], every("#side", "#top"))]
    tyres[-1]["from"][1] += 0.02
    tyres[-1]["to"][1] -= 0.02
put(A + "models/block/tyre_stack", {"parent": "minecraft:block/block", "textures": {"side": T + "tyre_side", "top": T + "tyre_top", "particle": T + "tyre_side"}, "elements": tyres})
block_item("tyre_stack")
put(A + "blockstates/traffic_cone", {"variants": {"": {"model": T + "traffic_cone"}}})
cone = [box([3, 0, 3], [13, 1, 13], every("#base"))]
for i in range(6):
    r = 3.1 - i * 0.42
    y = 1 + i * 2
    cone.append(box([8 - r, y, 8 - r], [8 + r, y + 2, 8 + r], {f: {"texture": "#cone", "uv": [8 - r, 14 - y, 8 + r, 16 - y]} for f in ("north", "south", "east", "west")} | {"up": "#cone"}))
put(A + "models/block/traffic_cone", {"parent": "minecraft:block/block", "textures": {"cone": T + "cone", "base": T + "cone_base", "particle": T + "cone"}, "elements": cone})
block_item("traffic_cone")

# --- particles ---------------------------------------------------------------------------------------------------
for name, n in (("puff", 4), ("flame", 4), ("shard", 4)):
    put(A + "particles/" + name, {"textures": [f"crumplezone:{name}_{i}" for i in range(n)]})
put(A + "particles/spark", {"textures": ["crumplezone:spark"]})

# --- loot --------------------------------------------------------------------------------------------------------
for name in ("asphalt", "asphalt_line", "concrete_barrier", "tyre_stack", "traffic_cone"):
    put(D + "loot_table/blocks/" + name, {"type": "minecraft:block", "pools": [{"rolls": 1, "conditions": [{"condition": "minecraft:survives_explosion"}], "entries": [{"type": "minecraft:item", "name": "crumplezone:" + name}]}]})
put(D + "loot_table/blocks/asphalt_slab", {"type": "minecraft:block", "pools": [{"rolls": 1, "entries": [{"type": "minecraft:item", "name": "crumplezone:asphalt_slab", "functions": [
    {"function": "minecraft:set_count", "count": 2, "conditions": [{"condition": "minecraft:block_state_property", "block": "crumplezone:asphalt_slab", "properties": {"type": "double"}}]},
    {"function": "minecraft:explosion_decay"}]}]}]})

# --- recipes -----------------------------------------------------------------------------------------------------
def shaped(name, count, rows, key, category="misc"):
    put(D + "recipe/" + name, {"type": "minecraft:crafting_shaped", "category": category, "pattern": rows, "key": key, "result": {"id": "crumplezone:" + name, "count": count}})


I, B, P, R, G, W, L = "minecraft:iron_ingot", "minecraft:iron_block", "minecraft:piston", "minecraft:redstone", "minecraft:glass_pane", "minecraft:black_wool", "minecraft:leather"
TY = "crumplezone:tyre_stack"
shaped("tyre_stack", 1, ["CWC", "W W", "CWC"], {"C": "minecraft:coal", "W": W})
shaped("pip", 1, ["IGI", "RPR", "T T"], {"I": I, "G": G, "R": R, "P": P, "T": TY})
shaped("meridian", 1, ["GGG", "BPB", "T T"], {"B": B, "G": G, "P": P, "T": TY})
shaped("stiletto", 1, ["DGG", "BPB", "T T"], {"B": B, "G": G, "P": P, "T": TY, "D": "minecraft:diamond"})
shaped("packmule", 1, ["CGG", "BPB", "T T"], {"B": B, "G": G, "P": P, "T": TY, "C": "#minecraft:wooden_slabs"})
shaped("breadbox", 1, ["CGC", "BPB", "T T"], {"B": B, "G": G, "P": P, "T": TY, "C": "minecraft:chest"})
shaped("goliath", 1, ["PGP", "BPB", "T T"], {"B": B, "G": G, "P": P, "T": TY})
shaped("wrench", 1, ["I I", " I ", " I "], {"I": I}, "equipment")
shaped("winch", 1, [" SH", "IRS", "II "], {"I": I, "R": R, "S": "minecraft:string", "H": "minecraft:tripwire_hook"}, "equipment")
shaped("asphalt", 8, ["GCG", "CWC", "GCG"], {"G": "minecraft:gravel", "C": "minecraft:coal", "W": "minecraft:water_bucket"}, "building")
shaped("asphalt_slab", 6, ["AAA"], {"A": "crumplezone:asphalt"}, "building")
put(D + "recipe/asphalt_line", {"type": "minecraft:crafting_shapeless", "category": "building", "ingredients": ["crumplezone:asphalt"] * 4 + ["minecraft:white_dye"], "result": {"id": "crumplezone:asphalt_line", "count": 4}})
shaped("concrete_barrier", 6, [" S ", "SSS"], {"S": "minecraft:smooth_stone"}, "building")
shaped("traffic_cone", 4, [" O ", "OWO", "SSS"], {"O": "minecraft:orange_dye", "W": "minecraft:white_wool", "S": "minecraft:smooth_stone_slab"}, "building")

# --- tags --------------------------------------------------------------------------------------------------------
def tag(path, values):
    put(path, {"values": values})


mc = lambda *names: ["minecraft:" + n for n in names]
opt = lambda *names: [{"id": n, "required": False} for n in names]
tag(D + "tags/block/smooth_terrain", ["#minecraft:dirt", "#minecraft:sand", "#minecraft:snow", "#minecraft:base_stone_overworld", "#minecraft:base_stone_nether", "#minecraft:nylium", "#minecraft:terracotta",
                                      "#crumplezone:loose", "#minecraft:ice"]
    + mc("dirt_path", "farmland", "sandstone", "red_sandstone", "calcite", "end_stone", "soul_sand", "soul_soil", "magma_block", "coal_ore", "iron_ore", "copper_ore", "clay", "podzol", "mycelium", "mud") + ["crumplezone:asphalt", "crumplezone:asphalt_line", "crumplezone:asphalt_slab"])
tag(D + "tags/block/road", ["crumplezone:asphalt", "crumplezone:asphalt_line", "crumplezone:asphalt_slab"]
    + [f"minecraft:{c}_concrete" for c in "white orange magenta light_blue yellow lime pink gray light_gray cyan purple blue brown green red black".split()]
    + mc("smooth_stone", "smooth_stone_slab", "polished_andesite", "polished_deepslate", "polished_blackstone", "deepslate_tiles", "stone_bricks"))
tag(D + "tags/block/loose", mc("gravel", "suspicious_gravel", "clay", "coarse_dirt", "rooted_dirt") + ["#minecraft:concrete_powder"])
tag(D + "tags/block/flimsy", ["#minecraft:planks", "#minecraft:wooden_slabs", "#minecraft:wooden_stairs", "#minecraft:wooden_fences", "#minecraft:fence_gates", "#minecraft:wooden_doors", "#minecraft:wooden_trapdoors",
                              "#minecraft:wool", "#minecraft:signs", "#minecraft:bamboo_blocks", "#minecraft:banners", "#minecraft:beds", "#minecraft:candles", "#minecraft:flower_pots", "#minecraft:lanterns", "#minecraft:wooden_shelves"]
    + mc("bookshelf", "chiseled_bookshelf", "crafting_table", "cartography_table", "fletching_table", "loom", "barrel", "chest", "trapped_chest", "composter", "lectern", "hay_block", "pumpkin", "carved_pumpkin", "jack_o_lantern",
         "melon", "cactus", "bamboo", "scaffolding", "target", "note_block", "jukebox", "beehive", "bee_nest", "dried_kelp_block", "ladder", "glowstone", "sea_lantern", "redstone_lamp", "decorated_pot", "bell", "cake", "sponge")
    + ["crumplezone:tyre_stack", "crumplezone:traffic_cone"])
tag("data/minecraft/tags/block/mineable/pickaxe", ["crumplezone:asphalt", "crumplezone:asphalt_line", "crumplezone:asphalt_slab", "crumplezone:concrete_barrier"])
tag("data/minecraft/tags/block/slabs", ["crumplezone:asphalt_slab"])
tag("data/minecraft/tags/item/dyeable", ["crumplezone:" + c for c in CARS])

# --- damage ------------------------------------------------------------------------------------------------------
put(D + "damage_type/crash", {"message_id": "crumplezone.crash", "scaling": "never", "exhaustion": 0.1})
put(D + "damage_type/run_over", {"message_id": "crumplezone.run_over", "scaling": "when_caused_by_living_non_player", "exhaustion": 0.1})
print("data written")
