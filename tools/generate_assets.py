#!/usr/bin/env python3
"""Generates every texture, model and data file that follows a pattern. Usage: python3 tools/generate_assets.py"""
import json
import os

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
RES = os.path.join(HERE, '../src/main/resources')
ASSETS = os.path.join(RES, 'assets/upheaval')
DATA = os.path.join(RES, 'data')


def write_json(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w') as f:
        json.dump(obj, f, indent=2)
        f.write('\n')


def save(img, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, optimize=True)


# --- noise -----------------------------------------------------------------------------------------------------------

def value_noise(r, size, cells):
    g = r.random((cells + 1, cells + 1))
    t = np.linspace(0, cells, size, endpoint=False)
    i = t.astype(int)
    f = t - i
    f = f * f * f * (f * (f * 6 - 15) + 10)
    a = g[np.ix_(i, i)] * (1 - f) + g[np.ix_(i, i + 1)] * f
    b = g[np.ix_(i + 1, i)] * (1 - f) + g[np.ix_(i + 1, i + 1)] * f
    return a * (1 - f[:, None]) + b * f[:, None]


def fbm(r, size, cells, octaves, gain=0.5):
    out = np.zeros((size, size))
    amp, total = 1.0, 0.0
    for _ in range(octaves):
        out += amp * value_noise(r, size, cells)
        total += amp
        amp *= gain
        cells *= 2
    return out / total


def smooth(x, lo, hi):
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


# --- dust atlas ------------------------------------------------------------------------------------------------------
# 4x4 tiles. Red/green hold a surface normal so puffs can be lit per pixel, blue holds detail used to erode them as they
# disperse, alpha holds opacity. Tiles: 0-9 billows, 10-13 thin wisps, 14 soft disc, 15 hard spark.

TILE = 128


def tile_grid():
    c = (np.arange(TILE) + 0.5) / TILE * 2 - 1
    return np.meshgrid(c, c)


def billow(r, wispy):
    x, y = tile_grid()
    # Warp the domain so outlines curl instead of looking like a fuzzy ball.
    wx = fbm(r, TILE, 3, 4) - 0.5
    wy = fbm(r, TILE, 3, 4) - 0.5
    k = 0.85 if wispy else 0.6
    px, py = x + wx * k, y + wy * k
    if wispy:
        py = py * r.uniform(1.3, 1.9)
    height = np.zeros((TILE, TILE))
    # Overlapping lobes: the cauliflower look of real blast dust.
    for _ in range(9 if wispy else 16):
        a, d = r.uniform(0, 6.283), abs(r.normal(0, 0.30))
        cx, cy, rad = d * np.cos(a), d * np.sin(a), r.uniform(0.24, 0.46)
        q = 1 - ((px - cx) ** 2 + (py - cy) ** 2) / rad ** 2
        height = np.maximum(height, np.sqrt(np.clip(q, 0, 1)) * rad * r.uniform(1.4, 2.0))
    detail = fbm(r, TILE, 6, 5, 0.6)
    fine = fbm(r, TILE, 14, 3, 0.6)
    body = height + (detail - 0.5) * 0.50
    alpha = smooth(body, 0.10, 0.62 if wispy else 0.46) * (0.55 + 0.45 * detail)
    alpha *= smooth(1 - np.sqrt(x * x + y * y), 0.02, 0.30)
    if wispy:
        alpha *= 0.8 * (0.4 + 0.6 * smooth(fine, 0.3, 0.7))
    relief = height * 1.3 + detail * 0.5 + fine * 0.14
    gy, gx = np.gradient(relief)
    s = 11.0
    nx, ny = -gx * s, -gy * s
    n = np.sqrt(nx * nx + ny * ny + 1)
    erode = np.clip(0.60 * detail + 0.25 * fine + 0.35 * height, 0, 1)
    erode = (erode - erode.min()) / (erode.max() - erode.min())
    return np.stack([nx / n * 0.5 + 0.5, ny / n * 0.5 + 0.5, erode, np.clip(alpha, 0, 1)], -1)


def disc(power, core):
    x, y = tile_grid()
    d = np.sqrt(x * x + y * y)
    a = np.clip(1 - d, 0, 1) ** power
    a = np.maximum(a, smooth(core - d, 0, 0.12)) if core else a
    half = np.full_like(a, 0.5)
    return np.stack([half, half, np.ones_like(a), a], -1)


def dust():
    r = np.random.default_rng(20)
    tiles = [billow(r, False) for _ in range(10)] + [billow(r, True) for _ in range(4)] + [disc(1.7, 0), disc(2.5, 0.35)]
    atlas = np.zeros((TILE * 4, TILE * 4, 4))
    for i, t in enumerate(tiles):
        atlas[i // 4 * TILE:(i // 4 + 1) * TILE, i % 4 * TILE:(i % 4 + 1) * TILE] = t
    lit = (atlas * 255 + 0.5).astype('uint8')
    flat = lit.copy()
    # The vanilla particle shader multiplies texture colour directly, so the fallback bakes soft shading into grey.
    shade = 0.80 + 0.35 * (0.5 - atlas[..., 1]) + 0.12 * (atlas[..., 2] - 0.5)
    flat[..., :3] = np.clip(shade * 255, 0, 255).astype('uint8')[..., None]
    for name, img in (('dust', lit), ('dust_flat', flat)):
        path = os.path.join(ASSETS, 'textures/effect', name + '.png')
        save(Image.fromarray(img, 'RGBA'), path)
        write_json(path + '.mcmeta', {'texture': {'blur': True, 'clamp': True}})


# --- rubble blocks ---------------------------------------------------------------------------------------------------

PALETTES = {
    'stone': ['#5c5c5e', '#6e6e6f', '#7d7d7e', '#8b8b8b', '#9b9b9a'],
    'deepslate': ['#2f2f35', '#3c3c43', '#4a4a50', '#58585e', '#69696d'],
    'masonry': ['#57504c', '#6f625b', '#85766c', '#988b81', '#ada197'],
    'soil': ['#4a3322', '#5d412b', '#704f36', '#835d40', '#96704f'],
    'sand': ['#b5a273', '#c7b684', '#d6c795', '#e0d3a4', '#ebe0b6'],
    'timber': ['#4b3820', '#69502f', '#866a40', '#a28453', '#bb9d68'],
}
LAYER_HEIGHTS = [3, 6, 10, 14]


def rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)


def rubble_texture(kind, r):
    """Voronoi cobble with a lit upper-left edge and a dark lower-right one; planks and grains get their own layouts."""
    pal = [rgb(c) for c in PALETTES[kind]]
    img = np.zeros((16, 16, 3))
    if kind == 'timber':
        img[:] = pal[0]
        for _ in range(17):
            tone = r.integers(1, 5)
            x, y = r.integers(-4, 14), r.integers(0, 16)
            dx, dy = [(1, 0), (1, 0.5), (1, -0.5), (0.5, 1), (0, 1)][r.integers(5)]
            for s in range(r.integers(6, 13)):
                px, py = int(x + dx * s) % 16, int(y + dy * s) % 16
                img[py, px] = pal[tone] * r.uniform(0.93, 1.05)
                img[(py + 1) % 16, px] = pal[max(tone - 1, 0)] * r.uniform(0.9, 1.0)
        return img
    n = {'stone': 13, 'deepslate': 13, 'masonry': 10, 'soil': 24, 'sand': 40}[kind]
    pts = r.random((n, 2)) * 16
    tones = r.integers(1, 4, n)
    for y in range(16):
        for x in range(16):
            d = np.abs((np.array([x + 0.5, y + 0.5]) - pts + 8) % 16 - 8)
            dist = np.maximum(d[:, 0], d[:, 1]) * 0.6 + d.sum(1) * 0.4 if kind == 'masonry' else np.hypot(d[:, 0], d[:, 1])
            o = np.argsort(dist)
            edge = dist[o[1]] - dist[o[0]]
            off = (np.array([x + 0.5, y + 0.5]) - pts[o[0]] + 8) % 16 - 8
            t = tones[o[0]] + (0.9 if off.sum() < -1 else 0) - (0.9 if off.sum() > 1.6 else 0)
            if edge < (0.55 if kind in ('sand', 'soil') else 0.85):
                t -= 1.4
            t += r.normal(0, 0.33)
            img[y, x] = pal[int(np.clip(round(t), 0, 4))]
    return img


def rubble_geometry(level, r):
    """A bed of debris with separate lumps poking out, so heaps have an uneven silhouette from every side."""
    top = LAYER_HEIGHTS[level]
    bed = max(top - 2 - level // 2, 1)
    faces = {d: {'texture': '#rubble', 'cullface': d} for d in ('north', 'south', 'east', 'west', 'down')}
    elements = [{'from': [0, 0, 0], 'to': [16, bed, 16], 'faces': {**faces, 'up': {'texture': '#rubble'}}}]
    for _ in range(7 + level):
        w, d = r.integers(3, 8), r.integers(3, 8)
        x, z = r.integers(0, 17 - w), r.integers(0, 17 - d)
        h = min(bed + int(r.integers(1, 4 + level // 2)), 16)
        box = {'from': [int(x), max(bed - 1, 0), int(z)], 'to': [int(x + w), h, int(z + d)],
               'faces': {k: {'texture': '#rubble'} for k in ('north', 'south', 'east', 'west', 'up')}}
        if r.random() < 0.6:
            box['rotation'] = {'origin': [int(x + w // 2), bed, int(z + d // 2)], 'axis': 'y', 'angle': float(r.choice([-45, -22.5, 22.5, 45]))}
        elements.append(box)
    return {'parent': 'minecraft:block/block', 'textures': {'particle': '#rubble'}, 'elements': elements}


DROPS = {
    'stone': 'minecraft:cobblestone', 'deepslate': 'minecraft:cobbled_deepslate', 'masonry': 'minecraft:gravel',
    'soil': 'minecraft:dirt', 'sand': 'minecraft:sand', 'timber': 'minecraft:stick',
}


def rubble():
    r = np.random.default_rng(7)
    shapes = 3
    for level in range(4):
        for v in range(shapes):
            write_json(f'{ASSETS}/models/block/rubble/heap_{level + 1}_{v}.json', rubble_geometry(level, r))
    for kind in PALETTES:
        name = f'{kind}_rubble'
        tex = Image.fromarray(np.clip(rubble_texture(kind, r), 0, 255).astype('uint8'), 'RGB')
        save(tex, f'{ASSETS}/textures/block/{name}.png')
        variants = {}
        for level in range(4):
            options = []
            for v in range(shapes):
                model = f'{name}_{level + 1}_{v}'
                write_json(f'{ASSETS}/models/block/{model}.json',
                           {'parent': f'upheaval:block/rubble/heap_{level + 1}_{v}', 'textures': {'rubble': f'upheaval:block/{name}'}})
                options += [{'model': f'upheaval:block/{model}', **({'y': a} if a else {})} for a in (0, 90, 180, 270)]
            variants[f'layers={level + 1}'] = options
        write_json(f'{ASSETS}/blockstates/{name}.json', {'variants': variants})
        write_json(f'{ASSETS}/items/{name}.json', {'model': {'type': 'minecraft:model', 'model': f'upheaval:block/{name}_2_0'}})
        # A heap only gives a full block back once it holds a full block's worth of material.
        full = {'condition': 'minecraft:block_state_property', 'block': f'upheaval:{name}', 'properties': {'layers': '4'}}
        silk = {'condition': 'minecraft:match_tool', 'predicate': {'predicates': {'minecraft:enchantments': [
            {'enchantments': 'minecraft:silk_touch', 'levels': {'min': 1}}]}}}
        per_layer = [{'function': 'minecraft:set_count', 'count': i, 'conditions': [{'condition': 'minecraft:block_state_property', 'block': f'upheaval:{name}',
                      'properties': {'layers': str(i)}}]} for i in range(2, 5)]
        write_json(f'{DATA}/upheaval/loot_table/blocks/{name}.json', {
            'type': 'minecraft:block',
            'pools': [{'rolls': 1, 'bonus_rolls': 0, 'entries': [{'type': 'minecraft:alternatives', 'children': [
                {'type': 'minecraft:item', 'name': f'upheaval:{name}', 'conditions': [silk], 'functions': per_layer},
                {'type': 'minecraft:item', 'name': DROPS[kind], 'conditions': [] if kind == 'timber' else [full],
                 'functions': per_layer if kind == 'timber' else []}]}]}]})
    tools = {'pickaxe': ['stone', 'deepslate', 'masonry'], 'shovel': ['soil', 'sand'], 'axe': ['timber']}
    for tool, kinds in tools.items():
        write_json(f'{DATA}/minecraft/tags/block/mineable/{tool}.json', {'values': [f'upheaval:{k}_rubble' for k in kinds]})


# --- data ------------------------------------------------------------------------------------------------------------

def data():
    write_json(f'{DATA}/upheaval/tags/block/natural_ground.json', {'values': [
        '#minecraft:base_stone_overworld', '#minecraft:base_stone_nether', '#minecraft:dirt', '#minecraft:sand', '#minecraft:badlands_terracotta',
        '#minecraft:nylium', '#minecraft:ice', '#minecraft:snow', '#minecraft:coal_ores', '#minecraft:iron_ores', '#minecraft:copper_ores',
        '#minecraft:gold_ores', '#minecraft:redstone_ores', '#minecraft:lapis_ores', '#minecraft:diamond_ores', '#minecraft:emerald_ores',
        *['minecraft:' + b for b in ('gravel', 'suspicious_gravel', 'clay', 'sandstone', 'red_sandstone', 'calcite', 'dripstone_block', 'smooth_basalt',
                                     'amethyst_block', 'budding_amethyst', 'end_stone', 'magma_block', 'soul_sand', 'soul_soil', 'nether_quartz_ore',
                                     'nether_gold_ore', 'ancient_debris', 'glowstone', 'infested_stone', 'infested_deepslate', 'raw_iron_block',
                                     'raw_copper_block', 'sculk', 'dirt_path', 'farmland', 'obsidian', 'crying_obsidian')]]})
    write_json(f'{DATA}/upheaval/tags/block/protected.json', {'values': ['#minecraft:wither_immune', '#minecraft:portals']})
    write_json(f'{DATA}/upheaval/damage_type/crushed.json', {'message_id': 'upheaval.crushed', 'exhaustion': 0.1, 'scaling': 'when_caused_by_living_non_player'})


def lang():
    names = {'stone': 'Stone Rubble', 'deepslate': 'Deepslate Rubble', 'masonry': 'Masonry Rubble', 'soil': 'Loose Soil', 'sand': 'Loose Sand', 'timber': 'Splintered Timber'}
    table = {f'block.upheaval.{k}_rubble': v for k, v in names.items()}
    with open(os.path.join(HERE, 'lang_en_us.json')) as f:
        table.update(json.load(f))
    with open(os.path.join(HERE, 'subtitles.json')) as f:
        table.update(json.load(f))
    write_json(f'{ASSETS}/lang/en_us.json', table)


def icon():
    """A cracked block bursting out of a dust cloud, drawn from the mod's own textures."""
    r = np.random.default_rng(3)
    size = 256
    yy, xx = np.mgrid[0:size, 0:size] / size
    img = np.zeros((size, size, 3))
    img[:] = (30, 32, 38)
    img += (np.clip(1 - np.hypot(xx - 0.5, yy - 0.62) * 1.7, 0, 1) ** 1.6)[..., None] * np.array([235, 140, 60]) * 0.75
    atlas = np.asarray(Image.open(f'{ASSETS}/textures/effect/dust_flat.png'), float)
    for i in range(26):
        t = int(r.integers(10))
        tile = Image.fromarray(atlas[t // 4 * TILE:(t // 4 + 1) * TILE, t % 4 * TILE:(t % 4 + 1) * TILE].astype('uint8'), 'RGBA')
        s = int(r.uniform(80, 150))
        tile = np.asarray(tile.rotate(r.uniform(0, 360)).resize((s, s)), float)
        x, y = int(size * (0.5 + r.normal(0, 0.24)) - s / 2), int(size * (0.80 + r.normal(0, 0.08)) - s / 2)
        x0, y0, x1, y1 = max(x, 0), max(y, 0), min(x + s, size), min(y + s, size)
        if x1 <= x0 or y1 <= y0:
            continue
        p = tile[y0 - y:y1 - y, x0 - x:x1 - x]
        a = p[..., 3:] / 255 * 0.55
        img[y0:y1, x0:x1] = img[y0:y1, x0:x1] * (1 - a) + p[..., :3] / 255 * np.array([176, 152, 124]) * a
    out = Image.fromarray(np.clip(img, 0, 255).astype('uint8')).convert('RGBA')
    stone = Image.open(f'{ASSETS}/textures/block/stone_rubble.png').convert('RGBA')
    soil = Image.open(f'{ASSETS}/textures/block/soil_rubble.png').convert('RGBA')
    for tex, s, x, y, a in ((stone, 84, 82, 74, 17), (soil, 46, 28, 60, -31), (stone, 40, 186, 52, 38), (soil, 28, 142, 22, 12), (stone, 24, 58, 24, -20), (stone, 20, 214, 118, 50)):
        lit = np.asarray(tex.resize((s, s), Image.NEAREST), float).copy()
        lit[..., :3] *= np.linspace(1.22, 0.72, s)[:, None, None]
        out.alpha_composite(Image.fromarray(np.clip(lit, 0, 255).astype('uint8')).rotate(a, Image.NEAREST, expand=True), (x, y))
    save(out.resize((128, 128), Image.LANCZOS), f'{ASSETS}/icon.png')


if __name__ == '__main__':
    dust()
    rubble()
    data()
    lang()
    icon()
