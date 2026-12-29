"""Everything that is not a painted texture: pack.mcmeta, variant blockstates, models, colormaps."""
import json, os, zipfile
from functools import lru_cache
import numpy as np
from PIL import Image
from core import *

def J(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True); json.dump(obj, open(path, 'w'), indent=2)

@lru_cache(None)
def vanilla_meta(jar):
    o = {}
    if jar:
        with zipfile.ZipFile(jar) as z:
            for n in z.namelist():
                if n.startswith('assets/minecraft/textures/') and n.endswith('.png.mcmeta'): o[n[len('assets/minecraft/textures/'):-len('.png.mcmeta')]] = json.loads(z.read(n))
    return o

# Natural and masonry blocks get several hand-tuned siblings, chosen per position by the vanilla variant system.
CUBES = dict(stone=[('stone', 5), ('stone_1', 4), ('stone_2', 4), ('stone_3', 3)], dirt=[('dirt', 4), ('dirt_1', 3), ('dirt_2', 3)],
             sand=[('sand', 1), ('sand_1', 1), ('sand_2', 1)], red_sand=[('red_sand', 1), ('red_sand_1', 1), ('red_sand_2', 1)], gravel=[('gravel', 1), ('gravel_1', 1)],
             cobblestone=[('cobblestone', 3), ('cobblestone_1', 2), ('cobblestone_2', 2)], mossy_cobblestone=[('mossy_cobblestone', 1), ('mossy_cobblestone_1', 1)],
             stone_bricks=[('stone_bricks', 3), ('stone_bricks_1', 2), ('stone_bricks_2', 2)], mossy_stone_bricks=[('mossy_stone_bricks', 1), ('mossy_stone_bricks_1', 1)],
             netherrack=[('netherrack', 1), ('netherrack_1', 1), ('netherrack_2', 1)], end_stone=[('end_stone', 1), ('end_stone_1', 1)])
for sp in ('oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak', 'mangrove', 'cherry', 'pale_oak', 'crimson', 'warped'):
    CUBES[f'{sp}_planks'] = [(f'{sp}_planks', 3), (f'{sp}_planks_1', 2), (f'{sp}_planks_2', 2)]

def blockstates(out):
    A = os.path.join(out, 'assets/minecraft')
    for b, vs in CUBES.items():
        for t, w in vs:
            if t != b: J(f'{A}/models/block/{t}.json', {'parent': 'minecraft:block/cube_all', 'textures': {'all': f'minecraft:block/{t}'}})
        J(f'{A}/blockstates/{b}.json', {'variants': {'': [dict(model=f'minecraft:block/{t}', weight=w) for t, w in vs]}})
    g = []
    for i in range(4):
        n = 'grass_block' + (f'_{i}' if i else '')
        if i: J(f'{A}/models/block/{n}.json', {'parent': 'minecraft:block/grass_block', 'textures': {'top': f'minecraft:block/grass_block_top_{i}'}})
        for r in (0, 90, 180, 270): g.append(dict(model=f'minecraft:block/{n}', **({'y': r} if r else {})))
    J(f'{A}/blockstates/grass_block.json', {'variants': {'snowy=false': g, 'snowy=true': {'model': 'minecraft:block/grass_block_snow'}}})
    d = []
    for t in ('deepslate', 'deepslate_1', 'deepslate_2'):
        if t != 'deepslate': J(f'{A}/models/block/{t}.json', {'parent': 'minecraft:block/cube_column', 'textures': {'end': 'minecraft:block/deepslate_top', 'side': f'minecraft:block/{t}'}})
        d.append(t)
    J(f'{A}/blockstates/deepslate.json', {'variants': {'axis=x': [dict(model=f'minecraft:block/{t}', x=90, y=90) for t in d], 'axis=y': [dict(model=f'minecraft:block/{t}') for t in d], 'axis=z': [dict(model=f'minecraft:block/{t}', x=90) for t in d]}})

def plants(out):
    A = os.path.join(out, 'assets/minecraft')
    for i in (1, 2): J(f'{A}/models/block/short_grass_{i}.json', {'parent': 'minecraft:block/tinted_cross', 'textures': {'cross': f'minecraft:block/short_grass_{i}'}})
    J(f'{A}/blockstates/short_grass.json', {'variants': {'': [dict(model='minecraft:block/' + t) for t in ('short_grass', 'short_grass_1', 'short_grass_2')]}})

# Biome palettes: (temperature, rainfall) -> colour. Interpolated smoothly in OKLab.
GRASSMAP = [((1, 0), '#c9b257'), ((1, .15), '#c0b356'), ((.8, .4), '#94bb55'), ((.7, .8), '#6fb04a'), ((.6, .6), '#82b354'), ((.95, .9), '#4fb035'), ((1, 1), '#46b22f'),
            ((.5, .5), '#86b066'), ((.3, .8), '#74a873'), ((.25, .8), '#73a677'), ((.2, .3), '#8bab7f'), ((0, .5), '#83ab98'), ((0, 0), '#8db0a0'), ((.5, 0), '#b0b268'), ((.8, .9), '#5dac3f'), ((.5, 1), '#66ab5c')]
LEAFMAP = [((1, 0), '#b49a34'), ((1, .15), '#aa9e36'), ((.8, .4), '#7ba834'), ((.7, .8), '#569b2e'), ((.6, .6), '#6da139'), ((.95, .9), '#339b1c'), ((1, 1), '#2f9c18'),
           ((.5, .5), '#70a04c'), ((.3, .8), '#5a9357'), ((.25, .8), '#58915a'), ((.2, .3), '#739a66'), ((0, .5), '#649a7f'), ((0, 0), '#729e88'), ((.5, 0), '#a29c48'), ((.8, .9), '#439624'), ((.5, 1), '#4f9640')]
DRYMAP = [((1, 0), '#a8722f'), ((.8, .4), '#a3683a'), ((.7, .8), '#8f5a38'), ((.95, .9), '#85603a'), ((0, .5), '#8a6a5a'), ((.25, .8), '#8b6148'), ((.5, .5), '#9a6640'), ((1, 1), '#84622f')]
def colormap(pts):
    y, x = np.mgrid[0:256, 0:256]; T = 1 - x / 255; RT = 1 - y / 255
    P = np.array([(t, t * r) for (t, r), _ in pts]); C = lab(np.array([hexrgb(c) for _, c in pts]))
    d2 = (T[..., None] - P[:, 0]) ** 2 + (RT[..., None] - P[:, 1]) ** 2; w = 1 / (d2 + .004) ** 1.35
    return unlab((w[..., None] * C).sum(-2) / w.sum(-1, keepdims=True))

def write(out, jar):
    A = os.path.join(out, 'assets/minecraft')
    blockstates(out); plants(out)
    for n, m in (('grass', GRASSMAP), ('foliage', LEAFMAP), ('dry_foliage', DRYMAP)):
        os.makedirs(f'{A}/textures/colormap', exist_ok=True); Image.fromarray(u8(colormap(m))).convert('RGB').save(f'{A}/textures/colormap/{n}.png', optimize=True)
    J(f'{out}/pack.mcmeta', {'pack': {'description': [{'text': 'Heartwood ', 'color': '#e2b45c', 'bold': True}, {'text': '32x', 'color': '#b9c7a0'}, {'text': '\nThe same world, lovingly carved.', 'color': '#a9a39b'}], 'min_format': 75, 'max_format': 75}})
