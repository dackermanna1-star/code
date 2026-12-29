"""The "Hearthwild Materials" pack: vanilla's natural and building blocks, redrawn with the mod's own painters.

Nothing is upscaled. Each block is described from scratch with the same height fields, ramps and lighting as the mod's
materials, so old and new blocks sit side by side as one set. Common ground blocks get several drawings each, which the
game picks from by position, so large areas do not show a repeating tile.

    python3 tools/assetgen/vanilla.py [--sheet out.png]
"""
import json
import os
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image

import flora as fl
import materials as mt
from texlib import N, Tex, blur, fbm, grid, hexrgb, per_unit, ramp, rng, smooth, tones, vnoise, white, worley

PACK = Path(__file__).resolve().parents[2] / 'src/main/resources/resourcepacks/materials'
OUT = PACK / 'assets/minecraft'
TEX = {}
STATES = {}
MODELS = {}
X, Y = grid()


def put(name, t):
    TEX[name] = t
    return t


# ================================================================ helpers

def tinted(t, mean=0.60):
    """Brings a greyscale texture to the brightness that vanilla's biome colours are made for."""
    m = t.a > 0.5
    now = t.albedo()[m].mean()
    t.rgb = np.clip(t.rgb * (mean / now), 0, 1)
    return t


def blend(a, b, m):
    """b over a where m is 1."""
    t = a.copy()
    t.rgb = a.rgb * (1 - m[..., None]) + b.rgb * m[..., None]
    t.h = a.h * (1 - m) + b.h * m
    t.rough = a.rough * (1 - m) + b.rough * m
    t.metal = np.where(m > 0.5, b.metal, a.metal)
    t.a = np.maximum(a.a * (1 - m), m)
    return t


def variants(name, make, count, turns=True, parent='minecraft:block/cube_all', key='all', states=None):
    """Several drawings of one block; the first keeps vanilla's name so that other models still find it."""
    entries = []
    for k in range(count):
        tex = name if k == 0 else f'{name}_hw{k}'
        put(tex, make(f'v_{name}{k}'))
        model = f'minecraft:block/{name}' if k == 0 else f'minecraft:block/{tex}'
        if k:
            MODELS[tex] = {'parent': parent, 'textures': {key: f'minecraft:block/{tex}'}}
        entries += [{'model': model, 'y': a} if a else {'model': model} for a in ((0, 90, 180, 270) if turns else (0,))]
    if states is not False:
        STATES[name] = states(entries) if states else {'variants': {'': entries}}


def frame(t, seed, inset=2, depth=0.5):
    """A dressed border around a face."""
    e = np.minimum(np.minimum(X, N - 1 - X), np.minimum(Y, N - 1 - Y))
    groove = (np.abs(e - inset) < 0.6)
    t.h = t.h * 0.6 + depth * smooth(-0.4, 1.0, e) - groove * 0.35
    t.mul(groove, 0.78)
    return t


def chiselled(base, seed, motif):
    t = frame(base, seed, 3)
    cx, cy = X - 15.5, Y - 15.5
    if motif == 'circle':
        r = np.hypot(cx, cy)
        m = (np.abs(r - 8.5) < 1.0) | (np.abs(r - 3.5) < 1.0)
    elif motif == 'diamond':
        d = np.abs(cx) + np.abs(cy)
        m = (np.abs(d - 10.5) < 1.1) | (np.abs(d - 4) < 1.1)
    elif motif == 'knot':
        a, b = np.abs(cx), np.abs(cy)
        m = (np.abs(np.maximum(a, b) - 8) < 1) | ((np.abs(a - b) < 1.2) & (np.maximum(a, b) < 8))
    else:  # leaf scroll
        r, a = np.hypot(cx, cy), np.arctan2(cy, cx)
        m = (np.abs(r - (5.5 + 3.2 * np.cos(4 * a))) < 1.1) | (r < 1.8)
    t.h -= 0.55 * blur(m.astype(float), 1)
    t.mul(m, 0.80)
    return t


def ore(base, seed, cols, nodules=5, glow=0.0, metal=0, size=2.7, shine=0.35, angular=0.35):
    """Nodules bedded in the host rock with a darker rim, a lit top and a broken outline."""
    t = base.copy()
    r = rng(f'{seed}ore')
    angle = r.random() * 6
    for k in range(nodules):
        a = angle + k * 2.399
        d = 3.5 + 8.6 * ((k + 0.4) / nodules) ** 0.6
        cx, cy = 15.5 + np.cos(a) * d, 15.5 + np.sin(a) * d
        rad = size * r.uniform(0.7, 1.25)
        ang = np.arctan2(Y - cy, X - cx)
        rag = 1 + angular * np.sin(ang * r.integers(3, 6) + r.random() * 6) * 0.6 + 0.2 * (white(f'{seed}{k}r') - 0.5)
        q = np.hypot((X - cx) * r.uniform(0.75, 1.0), Y - cy) / (rad * rag)
        rim = (q < 1.35) & (q >= 1)
        t.mul(rim, 0.62)
        t.h -= rim * 0.25
        m = q < 1
        v = 0.62 - 0.30 * ((X - cx) + (Y - cy)) / (2 * rad) + 0.28 * (white(f'{seed}{k}') - 0.5)
        col = ramp(v, cols, 6)
        t.rgb[m] = col[m]
        t.h[m] = (t.h.max() * 0 + 0.75 + 0.35 * (1 - q))[m]
        t.rough[m] = shine
        t.metal[m] = metal
        if glow:
            t.glow[m] = glow * np.clip(v, 0, 1)[m]
    return t


def turf(seed, cols=fl.GREY, blades=430, lo=2.2, hi=5.2):
    """Grass seen from above: overlapping blades over a dark thatch, longer in some patches."""
    b = fl.Brush(seed=seed, wrap=True)
    r = rng(seed)
    long_ = fbm(3, 3, f'{seed}l', 2)
    pts = [(r.random() * N, r.random() * N) for _ in range(blades)]
    base = ramp(0.18 + 0.32 * fbm(8, 8, f'{seed}b', 2), cols, 7)
    for x, y in pts:
        k = long_[int(y) % N, int(x) % N]
        length = lo + (hi - lo) * k * r.uniform(0.6, 1.2)
        a = r.uniform(-np.pi, np.pi)
        tone = r.uniform(0.2, 0.75) + 0.2 * k
        n = max(2, int(length * 1.4))
        for s in range(n):
            f = s / (n - 1)
            c = ramp(np.array([[min(1, tone * (0.55 + 0.55 * f))]]), cols, 9)[0, 0]
            b.px(x + np.cos(a) * length * f, y + np.sin(a) * length * f * 0.8, c, 0.3 + 0.5 * f)
    t = b.done()
    bare = t.a < 0.5
    t.rgb[bare] = base[bare]
    t.h[bare] = 0.1
    t.a[:] = 1
    t.rough[:] = 0.9
    t.shade = 0.35
    t.sss = 0.4
    return t


def fringe(seed, cols=fl.GREY, lo=4, hi=11):
    """Overhanging turf on the side of a block; transparent below."""
    t = turf(f'{seed}t', cols)
    r = rng(f'{seed}f')
    drop = lo + (hi - lo) * vnoise(7, 1, f'{seed}d')[0] * 0.75 + r.uniform(-1.6, 1.6, N)
    m = Y < drop[None, :]
    low = np.clip((Y - drop[None, :] + 4) / 4, 0, 1)
    t.mul(m, 1)
    t.rgb *= (1.0 - 0.28 * low)[..., None]
    t.a = m.astype(float)
    t.h = np.where(m, t.h + 0.5, 0)
    return t


def side(ground, top, seed):
    """Soil below an opaque, untinted cover."""
    m = top.a
    shadow = np.roll(m, 2, 0) * (1 - m)
    t = ground.copy()
    t.mul(shadow, 0.72)
    return blend(t, top, m)


def wool(mid, seed):
    t = mt.fabric(mid, seed, 2)
    pile = fbm(8, 8, f'{seed}pile', 2)
    t.rgb = ramp(0.36 + 0.34 * pile + 0.16 * (white(f'{seed}w') - 0.5), tones(mid, 0.30, 6), 9)
    t.h = 0.4 * pile + 0.25 * white(f'{seed}w')
    t.rough[:] = 0.97
    t.shade = 0.45
    return t


def terracotta(mid, seed):
    """Fired clay: throwing marks, fine pores and a faint darker firing cloud."""
    t = mt.plaster(mid, seed, 0.5, 0.0)
    lines = vnoise(2, 32, f'{seed}th')
    cloud = fbm(2, 2, f'{seed}cl', 3)
    t.rgb = ramp(0.42 + 0.22 * (lines - 0.5) + 0.30 * (cloud - 0.5) + 0.07 * (white(f'{seed}w') - 0.5), tones(mid, 0.26, 7), 11)
    t.tint(white(f'{seed}p') > 0.978, hexrgb(mid) * 0.55, 0.7)
    t.h = 0.22 * lines + 0.2 * cloud
    t.rough[:] = 0.86
    return t


def crystal(mid, seed, cells=9, sheen=0.12, crack='ffffff', spread=0.2):
    """Ice: smooth body, buried fracture planes and bubbles."""
    t = Tex()
    n = fbm(2, 3, seed, 4)
    f1, f2, cid = worley(cells, f'{seed}c')
    e = np.abs(f2 - f1 + (fbm(5, 5, f'{seed}e', 2) - 0.5) * 2.4)
    t.rgb = ramp(0.34 + 0.4 * n + per_unit(cid, f'{seed}u', -0.10, 0.10), tones(mid, spread, 7), 11)
    t.tint(smooth(0.9, 0.0, e) * (fbm(3, 3, f'{seed}k', 2) > 0.45), crack, 0.55)
    t.tint(white(f'{seed}b') > 0.985, crack, 0.6)
    t.h = 0.12 * n
    t.rough[:] = sheen
    t.shade = 0.35
    return t


def metal_block(mid, seed, rough=0.32, patina=None, amount=0.0):
    t = mt.panel(mid, seed, 1, 1, rough=rough, metal=1, bolts=False)
    brushed = vnoise(2, 32, f'{seed}br')
    t.rgb = ramp(0.46 + 0.20 * (brushed - 0.5) + 0.22 * (fbm(2, 2, f'{seed}s', 2) - 0.5) + 0.16 * smooth(30, 0, X + Y), tones(mid, 0.34, 7), 12)
    frame(t, seed, 3, 0.45)
    if patina:
        n = 0.65 * fbm(3, 3, f'{seed}pa', 4) + 0.35 * vnoise(10, 3, f'{seed}ps')
        n = (n - n.min()) / np.ptp(n)
        m = smooth(1 - amount - 0.12, 1 - amount + 0.12, n)
        col = ramp(0.3 + 0.5 * fbm(6, 6, f'{seed}pc', 2), tones(patina, 0.34, 6), 9)
        t.rgb = t.rgb * (1 - m[..., None]) + col * m[..., None]
        t.metal = np.where(m > 0.5, 0, t.metal)
        t.rough = t.rough * (1 - m) + 0.9 * m
    return t


def water(size, frames, seed, flow=0):
    """Animated water. Waves are sums of sines with whole periods in space and time, so tile and loop close."""
    r = rng(seed)
    y, x = np.mgrid[0:size, 0:size] / size * 2 * np.pi
    waves = []
    for _ in range(9):
        kx, ky = r.integers(-3, 4), r.integers(-3, 4)
        if flow:
            kx, ky = r.integers(-2, 3), r.integers(1, 5)
        if kx == 0 and ky == 0:
            kx = 1
        w = -ky * flow if flow else int(r.choice([-2, -1, 1, 2]))
        waves.append((kx, ky, w, r.random() * 2 * np.pi, r.uniform(0.6, 1.0) / (1 + 0.35 * np.hypot(kx, ky))))
    out = np.zeros((size * frames, size, 4), np.uint8)
    for f in range(frames):
        p = f / frames * 2 * np.pi
        wx = 0.6 * np.sin(y * 2 + p) + 0.3 * np.sin(x + y - p)
        h = sum(a * np.sin(kx * (x + wx) + ky * y + w * p + ph) for kx, ky, w, ph, a in waves)
        h /= sum(a for *_, a in waves)
        # Bright lines where the surface folds over, as light does on a stream bed.
        line = np.exp(-(h / 0.085) ** 2)
        v = 0.56 + 0.26 * h + 0.24 * line
        v = np.round(np.clip(v, 0, 1) * 14) / 14
        out[f * size:(f + 1) * size, :, :3] = (v * 255)[..., None]
        out[f * size:(f + 1) * size, :, 3] = np.clip(168 + 46 * line + 16 * h, 0, 255)
    return Image.fromarray(out, 'RGBA')


# ================================================================ ground

def ground():
    dirt = lambda s: mt.soil('7c5c40', s, clods=26, stones=2, roots=True, bits=['a88a66', '4d3726'])
    variants('dirt', dirt, 3)
    variants('coarse_dirt', lambda s: mt.soil('735439', s, clods=20, stones=9, stone_col='8f877b'), 2)
    put('rooted_dirt', mt.soil('80603f', 'v_rooted', clods=22, stones=1, roots=True, bits=['c7ab82', 'b1946c', '5b4330']))
    base = TEX['dirt']

    for k in range(4):
        put('grass_block_top' if k == 0 else f'grass_block_top_hw{k}', tinted(turf(f'v_turf{k}')))
    sides = [tinted(fringe(f'v_fringe{k}')) for k in range(2)]
    entries = []
    for k in range(4):
        s = '' if k % 2 == 0 else '_hw1'
        if k:
            MODELS[f'grass_block_hw{k}'] = {'parent': 'minecraft:block/grass_block', 'textures': {
                'top': f'minecraft:block/grass_block_top_hw{k}', 'side': f'minecraft:block/grass_block_side{s}', 'overlay': f'minecraft:block/grass_block_side_overlay{s}',
                'bottom': f'minecraft:block/dirt{s}', 'particle': 'minecraft:block/dirt'}}
        m = 'minecraft:block/grass_block' + (f'_hw{k}' if k else '')
        entries += [{'model': m, 'y': a} if a else {'model': m} for a in (0, 90, 180, 270)]
    STATES['grass_block'] = {'variants': {'snowy=false': entries, 'snowy=true': {'model': 'minecraft:block/grass_block_snow'}}}
    for k, f in enumerate(sides):
        s = '' if k == 0 else '_hw1'
        soil = TEX[f'dirt{s}'].copy()
        soil.mul(np.roll(f.a, 2, 0) * (1 - f.a), 0.70)
        put(f'grass_block_side{s}', soil)
        put(f'grass_block_side_overlay{s}', f)

    litter = ['3d2a18', '5c4022', '7b562c', '9a7038', 'b98d4a', 'd0a862']
    pod = blend(mt.soil('5a3f26', 'v_podzol', clods=30), turf('v_podneedles', litter, 260, 2, 6), smooth(0.35, 0.5, fbm(4, 4, 'v_podm', 2)))
    put('podzol_top', pod)
    put('podzol_side', side(base, fringe('v_podside', litter, 3, 8), 'v_ps'))
    myc = ['4d444c', '655a63', '7d717a', '968a91', 'b3a8ab', 'd0c8c6']
    put('mycelium_top', turf('v_myc', myc, 330, 1, 3))
    put('mycelium_side', side(base, fringe('v_mycs', myc, 3, 8), 'v_ms'))
    snow = snow_tex('v_snow')
    f = fringe('v_snowy', lo=5, hi=10)
    f.rgb, f.rough = snow.rgb.copy(), snow.rough
    put('grass_block_snow', side(base, f, 'v_gs'))
    path = mt.soil('97794c', 'v_path', clods=16, stones=4, stone_col='a89a80', spread=0.3)
    put('dirt_path_top', path)
    cover = path.copy()
    cover.a = (Y < 5 + 3 * vnoise(8, 1, 'v_pathd')).astype(float)
    put('dirt_path_side', side(base, cover, 'v_dps'))
    for n, c in (('farmland', '7f5b3c'), ('farmland_moist', '4d3322')):
        t = mt.soil(c, f'v_{n}', clods=36, bits=['a5875f'])
        furrow = 0.5 + 0.5 * np.cos(X / N * 8 * np.pi + (fbm(3, 3, f'v_{n}w', 2) - 0.5) * 1.2)
        t.h = 0.35 * t.h + 0.8 * furrow
        t.rgb *= (0.62 + 0.5 * furrow)[..., None]
        put(n, t)
    variants('sand', lambda s: mt.sand('d9c793', s, 0.45), 3)
    variants('red_sand', lambda s: mt.sand('bb6a31', s, 0.45, ('e3a06a', '7e4320')), 2)
    variants('gravel', lambda s: mt.pebbles(['8b8580', '75706d', 'a19a92', '6b6f73', '96826f'], s, 49, '5c554e'), 3)
    put('clay', mt.plaster('9ea5b2', 'v_clay', 0.7, 0.0))
    put('mud', mt.soil('45413f', 'v_mud', clods=14, spread=0.3)).rough[:] = 0.35
    put('packed_mud', mt.cracked_mud('8d6a4f', 'v_pmud', 9))
    put('mud_bricks', mt.masonry(4, 2, ['8b6a51', '7d5e47', '977459'], '5f4736', 'v_mudb', wobble=1.0))
    m = mt.moss(mt.soil('4f5f2c', 'v_moss', clods=30), 'v_moss', 1.2, '4d672c')
    put('moss_block', m)
    put('pale_moss_block', mt.moss(mt.soil('6c7069', 'v_pmoss', clods=30), 'v_pmoss', 1.2, '7d837a'))
    put('muddy_mangrove_roots_top', mt.soil('453b34', 'v_mmr', clods=18, roots=True, bits=['6a4d3a', '7b5b44']))
    variants('snow', snow_tex, 1, states=False)
    put('powder_snow', snow_tex('v_powder'))
    STATES['snow_block'] = {'variants': {'': [{'model': 'minecraft:block/snow_block', 'y': a} if a else {'model': 'minecraft:block/snow_block'} for a in (0, 90, 180, 270)]}}
    t = put('ice', crystal('8fb3ea', 'v_ice', 5))
    t.a[:] = 0.72
    for k in range(4):
        q = put(f'frosted_ice_{k}', crystal('8fb3ea', 'v_ice', 5 + 5 * k))
        q.a[:] = 0.72
    put('packed_ice', crystal('8cb0ec', 'v_packed', 12))
    put('blue_ice', crystal('6f9ff0', 'v_blue', 8, spread=0.26))


def snow_tex(s):
    t = Tex()
    drift = fbm(2, 3, s, 4)
    g = white(f'{s}g')
    t.h = 0.6 * drift + 0.10 * g
    t.rgb = ramp(0.35 + 0.55 * drift + 0.08 * (g - 0.5), ['c9d6ea', 'dbe5f3', 'e9f0f8', 'f4f8fb', 'fbfcfc', 'ffffff'], 9)
    t.tint(g > 0.985, 'ffffff', 0.9)
    t.rough[:] = 0.7
    t.sss = 0.5
    t.shade = 0.22
    return t


# ================================================================ stone

def stone():
    variants('stone', lambda s: mt.rock('7f7f80', s, 7, 0.5, 0.25, spread=0.24), 4, states=lambda e: {'variants': {'': [q for q in e if q.get('y', 0) in (0, 180)]}})
    host = TEX['stone']
    put('smooth_stone', mt.concrete('9d9d9d', 'v_smooth', pores=0.0, stain=0.0))
    put('smooth_stone_slab_side', frame(mt.concrete('9d9d9d', 'v_smooths', pores=0.0, stain=0.0), 'v_ss', 15, 0.3))
    variants('cobblestone', lambda s: mt.rubble(['7c7b7b', '8b8a87', '6d6d70', '94928c'], '504e4d', s, 16), 2)
    put('mossy_cobblestone', mt.moss(TEX['cobblestone'].copy(), 'v_mcobble', 0.42))
    sb = lambda s: mt.masonry(2, 1, ['7f7e7e', '888786', '757577'], '575656', s, bevel=3, lum=0.09)
    put('stone_bricks', sb('v_sbrick'))
    put('mossy_stone_bricks', mt.moss(sb('v_sbrick'), 'v_msb', 0.40, top=0.15))
    put('cracked_stone_bricks', mt.cracks(sb('v_sbrick'), 'v_csb', 5, amount=1.0, spread=0.75))
    put('chiseled_stone_bricks', chiselled(mt.concrete('818080', 'v_chis', stain=0.1), 'v_chis', 'circle'))
    bed = mt.rock('4b4b4d', 'v_bed', 10, 0.8, 0.4, spread=0.6)
    put('bedrock', bed)
    for n, c, sp in (('granite', '95654f', ('c79a83', '5d3b30', 'b8ada6')), ('diorite', 'b9b8b8', ('e8e6e2', '7b7a7c', '5e5d61')), ('andesite', '868786', ('a9aaa7', '626465'))):
        g = mt.rock(c, f'v_{n}', 7, 0.30, 0.3, speckle=sp, spread=0.24)
        put(n, g)
        put(f'polished_{n}', frame(mt.terrazzo(c, list(sp) + [c], f'v_p{n}'), n, 1, 0.3))
    ds = lambda s: mt.rock('4f4f54', s, 8, 0.6, 0.25, strata=0.45, spread=0.36)
    put('deepslate', ds('v_deep'))
    put('deepslate_top', mt.rock('535358', 'v_deept', 9, 0.6, 0.25, spread=0.32))
    deep = TEX['deepslate']
    put('cobbled_deepslate', mt.rubble(['4b4b50', '56565b', '424247', '5f5e61'], '2b2b30', 'v_cdeep', 14))
    put('polished_deepslate', frame(mt.concrete('4a4a4e', 'v_pdeep', pores=0.2, stain=0.0), 'v_pd', 1))
    put('deepslate_bricks', mt.masonry(4, 2, ['4a4a4e', '535357', '424246'], '2a2a2f', 'v_dbrick', lum=0.10))
    put('cracked_deepslate_bricks', mt.cracks(TEX['deepslate_bricks'].copy(), 'v_cdb', 5, spread=0.75))
    dt = put('deepslate_tiles', mt.masonry(4, 4, ['3b3b40', '45454a', '35353a'], '1f1f24', 'v_dtile', offset=0, lum=0.10))
    put('cracked_deepslate_tiles', mt.cracks(dt.copy(), 'v_cdt', 5, spread=0.75))
    put('chiseled_deepslate', chiselled(mt.concrete('45454a', 'v_cdeep2', stain=0.0), 'v_cd', 'knot'))
    tuff = put('tuff', mt.rock('6d6e66', 'v_tuff', 10, 0.35, 0.45, speckle=('8f8f84', '4f514b'), spread=0.30))
    put('polished_tuff', frame(mt.concrete('656860', 'v_ptuff', stain=0.0), 'v_pt', 1))
    put('tuff_bricks', mt.masonry(4, 2, ['676a61', '727469', '5b5e56'], '41443e', 'v_tuffb', lum=0.09))
    put('chiseled_tuff', chiselled(mt.concrete('656860', 'v_ctuff', stain=0.0), 'v_ct', 'diamond'))
    put('calcite', mt.rock('dcdcd7', 'v_calcite', 9, 0.25, 0.25, spread=0.14))
    put('dripstone_block', mt.rock('8a6e5c', 'v_drip', 8, 0.35, 0.25, strata=0.55, spread=0.3, bands=7))
    put('obsidian', mt.rock('1c1428', 'v_obs', 8, 0.2, 0.15, speckle=('5b4480',), spread=0.7)).rough[:] = 0.08
    put('crying_obsidian', ore(TEX['obsidian'], 'v_cry', ['4a14a0', '7a2be0', 'b066ff', 'd9b3ff'], 5, glow=0.8, size=1.8))
    for n, c, seed in (('sandstone', 'd6c690', 'v_sst'), ('red_sandstone', 'b5652f', 'v_rsst')):
        lay = lambda s, **k: mt.rock(c, s, 6, 0.15, 0.22, strata=0.7, spread=0.24, **k)
        t = lay(seed, bands=6)
        put(n, t)
        put(f'{n}_top', frame(mt.sand(c, f'{seed}t', 0.15), seed, 1, 0.25))
        put(f'{n}_bottom', mt.rock(c, f'{seed}b', 8, 0.3, 0.3, spread=0.26))
        cut = mt.masonry(2, 1, [c], tuple(hexrgb(c) * 0.62), f'{seed}c', offset=0.5, lum=0.04, bevel=2.5, rough=0.25)
        put(f'cut_{n}', cut)
        put(f'chiseled_{n}', chiselled(mt.concrete(c, f'{seed}ch', stain=0.0, pores=0.1), seed, 'leaf'))
    ores = {
        'coal': (['17171a', '26262b', '3b3b42', '5a5a63'], dict(size=3.0, shine=0.5)),
        'iron': (['8a5a3f', 'b98562', 'd9ab87', 'f0d2b6'], dict(shine=0.5)),
        'copper': (['8a4a30', 'c46d47', 'e39065', '63b295'], dict(shine=0.5)),
        'gold': (['a9701a', 'e0a92b', 'f8d648', 'fff3a6'], dict(metal=1, shine=0.25)),
        'redstone': (['5e0b0b', 'a31212', 'e02a20', 'ff7a66'], dict(glow=0.35, size=2.3)),
        'emerald': (['0c6b34', '17a653', '3fdc82', 'b8ffd6'], dict(nodules=4, size=2.1, shine=0.1, angular=0.6)),
        'lapis': (['152f86', '1f49b8', '3f6fe0', '8fb0ff'], dict(size=2.4, shine=0.45)),
        'diamond': (['1f9f9c', '3fd0c9', '86efe6', 'e6fffb'], dict(nodules=5, size=2.2, shine=0.08, angular=0.6)),
    }
    for n, (cols, kw) in ores.items():
        put(f'{n}_ore', ore(host, f'v_{n}', cols, **kw))
        put(f'deepslate_{n}_ore', ore(deep, f'v_{n}', cols, **kw))
    for n, cols in (('raw_iron_block', ['8a5a3f', 'a87a5c', 'c89a78', 'e5c4a6']), ('raw_copper_block', ['7c3f28', 'a85c3c', 'cc7c55', '5fa98d']), ('raw_gold_block', ['a9701a', 'd19a2a', 'eec24a', 'fbe58c'])):
        t = mt.rock(cols[1], f'v_{n}', 12, 0.5, 0.4, spread=0.4)
        t.rgb = ramp((t.h - t.h.min()) / np.ptp(t.h), cols, 8)
        put(n, t)


# ================================================================ built

DYES = {
    'white': ('dfe0dc', 'cfb3a2', 'e8e9e6'), 'orange': ('d0672a', '9f5629', 'dd7a2c'), 'magenta': ('a04a92', '93586b', 'ad5a9f'), 'light_blue': ('4d93b9', '716e87', '5fa7c8'),
    'yellow': ('e0ae3c', 'b6852f', 'e8bd4c'), 'lime': ('6e9c37', '687539', '80ab43'), 'pink': ('cc7c93', '9d5452', 'd993a8'), 'gray': ('43474a', '3b2d27', '4c5053'),
    'light_gray': ('86867d', '866b62', '94948c'), 'cyan': ('2e7a83', '575c5c', '358891'), 'purple': ('693a8c', '744859', '77479b'), 'blue': ('38458f', '4b3e5b', '43509d'),
    'brown': ('654530', '4e3626', '725039'), 'green': ('4f6230', '4d5430', '5b6f36'), 'red': ('94332c', '8c4133', 'a13b34'), 'black': ('1d1e22', '281a15', '222328'),
}


def built():
    put('bricks', mt.masonry(4, 2, ['98604f', '8a5446', 'a56c58', '7f4c41'], 'a79c8e', 'v_bricks', rough=0.45, lum=0.13))
    for n, (concrete, clay, wool_) in DYES.items():
        put(f'{n}_concrete', mt.concrete(concrete, f'v_{n}c', pores=0.25, stain=0.06))
        p = mt.sand(concrete, f'v_{n}p', 0.12, (tuple(np.clip(hexrgb(concrete) * 1.35 + 0.06, 0, 1)), tuple(hexrgb(concrete) * 0.7)))
        put(f'{n}_concrete_powder', p)
        put(f'{n}_terracotta', terracotta(clay, f'v_{n}t'))
        put(f'{n}_wool', wool(wool_, f'v_{n}w'))
    put('terracotta', terracotta('975f45', 'v_terra'))
    q = 'e8e2da'
    put('quartz_block_top', mt.marble(q, 'cfc4b8', 'v_qt', 0.4))
    put('quartz_block_side', mt.marble(q, 'cfc4b8', 'v_qs', 0.4))
    put('quartz_block_bottom', mt.marble(q, 'cfc4b8', 'v_qb', 0.4))
    put('quartz_bricks', mt.masonry(4, 2, [q, 'ded6cc'], 'b9aea2', 'v_qbr', lum=0.05, rough=0.15, sheen=0.35))
    put('chiseled_quartz_block', chiselled(mt.marble(q, 'cfc4b8', 'v_qc', 0.3), 'v_qc', 'leaf'))
    flute = 0.5 + 0.5 * np.cos(X / N * 8 * np.pi)
    p = mt.marble(q, 'cfc4b8', 'v_qp', 0.3)
    p.h = 0.6 * flute
    p.rgb *= (0.86 + 0.14 * flute)[..., None]
    put('quartz_pillar', p)
    put('netherrack', mt.rock('6a2c2b', 'v_rack', 14, 0.8, 0.5, spread=0.5))
    put('nether_bricks', mt.masonry(4, 2, ['341a1f', '3f2026', '2b151a'], '180b0f', 'v_nb', lum=0.12))
    put('cracked_nether_bricks', mt.cracks(TEX['nether_bricks'].copy(), 'v_cnb', 5, col='0c0507', spread=0.75))
    put('red_nether_bricks', mt.masonry(4, 2, ['4d0f10', '5e1514', '3f0c0e'], '210607', 'v_rnb', lum=0.12))
    put('blackstone', mt.rock('2d2730', 'v_black', 9, 0.5, 0.3, spread=0.6))
    put('blackstone_top', mt.rock('2f2932', 'v_blackt', 9, 0.5, 0.3, spread=0.6))
    put('polished_blackstone', frame(mt.concrete('37323b', 'v_pbs', stain=0.0), 'v_pbs', 1))
    pb = put('polished_blackstone_bricks', mt.masonry(4, 2, ['322d36', '3c3640', '29242d'], '17141a', 'v_pbb', lum=0.1))
    put('cracked_polished_blackstone_bricks', mt.cracks(pb.copy(), 'v_cpb', 5, spread=0.75))
    put('basalt_side', mt.bark('4b4b50', 'v_basalt', 'fibrous'))
    put('basalt_top', mt.rock('55555a', 'v_basaltt', 14, 0.6, 0.2))
    put('smooth_basalt', mt.rock('48484e', 'v_sbasalt', 6, 0.3, 0.2, spread=0.28))
    put('soul_sand', mt.soil('513e33', 'v_soul', clods=12, spread=0.5))
    put('soul_soil', mt.soil('4a382d', 'v_soils', clods=26))
    put('end_stone', mt.rock('d9dca1', 'v_end', 14, 0.45, 0.35, spread=0.26))
    put('end_stone_bricks', mt.masonry(4, 2, ['dade9f', 'd0d495', 'e3e6b0'], 'a9ad74', 'v_endb', lum=0.07))
    put('purpur_block', mt.tiles(2, ['a67aa6', 'b087b0'], '7d567d', 'v_purpur', sheen=0.5))
    put('prismarine_bricks', mt.masonry(4, 2, ['5f9f95', '6cae9f', '549188'], '3c6d68', 'v_prisb', lum=0.1, sheen=0.5))
    put('dark_prismarine', mt.tiles(4, ['32594b', '3a6656', '2b4e42'], '1f3a31', 'v_dpris', sheen=0.4))
    for n, c, pat, amt in (('iron_block', 'd6d8d9', None, 0), ('gold_block', 'eec341', None, 0), ('copper_block', 'c06c4d', None, 0), ('exposed_copper', 'a9745e', '7f9176', 0.3),
                           ('weathered_copper', '8f7a62', '659a77', 0.78), ('oxidized_copper', '7a8d78', '55a387', 1.05), ('netherite_block', '453f42', None, 0)):
        put(n, metal_block(c, f'v_{n}', patina=pat, amount=amt))
    for n in ('copper', 'exposed_copper', 'weathered_copper', 'oxidized_copper'):
        src = TEX['copper_block' if n == 'copper' else n]
        cut = src.copy()
        e = np.minimum(np.minimum(X % 16, 15 - X % 16), np.minimum(Y % 16, 15 - Y % 16))
        cut.h = 0.5 * smooth(-0.4, 1.2, e)
        cut.mul(e < 1, 0.72)
        put(f'cut_{n}', cut)
    glass()
    straw()


def glass():
    t = mt.glass('d6e8ea', 'v_glass', 0.10, frame='b9cdd0', bar=1, grimeamt=0.0)
    put('glass', t)
    for n, (c, *_ ) in DYES.items():
        g = mt.glass(c, f'v_{n}g', 0.46, frame=tuple(np.clip(hexrgb(c) * 0.8, 0, 1)), bar=1)
        put(f'{n}_stained_glass', g)


def straw():
    s = mt.thatch('b9973f', 'v_hay')
    side_ = s.copy()
    for band in (8, 22):
        m = (np.abs(Y - band - 0.5) < 1.6)
        side_.tint(m, '8d3f28', 0.85)
        side_.h += m * 0.4
    put('hay_block_side', side_)
    t = mt.pebbles(['c4a24a', 'b18d3a', 'd6b965'], 'v_hayt', 100, '6d5420')
    put('hay_block_top', t)


# ================================================================ wood

WOODS = {
    # name: plank, bark, bark style, accent, heart
    'oak': ('a88654', '6b5438', 'furrowed', '7b7a52', 'b8935d'), 'spruce': ('7a5936', '453022', 'plated', '6b5a48', '8a683f'), 'birch': ('c7b483', 'dedbd2', 'papery', 'b8b4a4', 'cdbb8b'),
    'jungle': ('a5785a', '5a4a2c', 'smooth', '6b6b3a', 'b08562'), 'acacia': ('ab6038', '6f665c', 'plated', '857a6c', 'b2653c'), 'dark_oak': ('4c3420', '3e3021', 'furrowed', '4f4a33', '55391f'),
    'mangrove': ('7b3d34', '574334', 'fibrous', '6b5a48', '854236'), 'cherry': ('dcaca4', '45303a', 'ringed', '5b4049', 'e0b5ad'), 'pale_oak': ('dcd2cd', '625855', 'furrowed', '8b8480', 'e4dbd6'),
}


def wood():
    for n, (plank, bark, style, accent, heart) in WOODS.items():
        put(f'{n}_planks', mt.planks(plank, f'v_{n}', boards=4, lum=0.10, wear=0.16, spread=0.32))
        put(f'{n}_log', mt.bark(bark, f'v_{n}b', style, accent))
        put(f'{n}_log_top', mt.log_end(heart, bark, f'v_{n}e'))
        put(f'stripped_{n}_log', mt.beam(heart, f'v_{n}s'))
        put(f'stripped_{n}_log_top', mt.log_end(heart, tuple(hexrgb(heart) * 0.86), f'v_{n}se'))
    for n, c, s in (('crimson', '6b3247', '5b1c22'), ('warped', '2f7068', '3a3f56')):
        put(f'{n}_planks', mt.planks(c, f'v_{n}', boards=4, wear=0.16))
        put(f'{n}_stem', mt.bark(s, f'v_{n}b', 'fibrous', '9a2a2a' if n == 'crimson' else '1d9c90'))
        put(f'{n}_stem_top', mt.log_end(c, s, f'v_{n}e'))
        put(f'stripped_{n}_stem', mt.beam(c, f'v_{n}s'))
        put(f'stripped_{n}_stem_top', mt.log_end(c, tuple(hexrgb(c) * 0.86), f'v_{n}se'))


# ================================================================ plants

def plants():
    g = fl.GREY
    leaf = {
        'oak': dict(count=150, length=5.0, width=2.0, shape='oval'), 'birch': dict(count=190, length=3.6, width=1.7, shape='oval'), 'jungle': dict(count=110, length=6.5, width=2.3, shape='oval'),
        'acacia': dict(count=240, length=2.8, width=1.1, shape='oval'), 'dark_oak': dict(count=160, length=5.4, width=2.2, shape='oval', gaps=0.08), 'mangrove': dict(count=140, length=5.2, width=1.8, shape='oval'),
        'spruce': dict(count=330, length=4.0, width=0.6, shape='oval', gaps=0.10),
    }
    for n, kw in leaf.items():
        put(f'{n}_leaves', tinted(fl.foliage(f'v_{n}l', g, **kw), 0.57))
    put('cherry_leaves', fl.foliage('v_cherryl', ['b0718f', 'cf8ba8', 'e6a6bf', 'f3c1d2', 'fbdbe4'], count=210, length=3.0, width=1.9, twig='4a3038'))
    put('pale_oak_leaves', fl.foliage('v_palel', ['565c55', '6b726a', '818880', '98a096', 'b0b7ad'], count=160, length=4.8, width=1.9))
    put('azalea_leaves', fl.foliage('v_azl', ['34491e', '47632a', '5c7c36', '769846', '94b45f'], count=190, length=3.6, width=1.8))
    put('flowering_azalea_leaves', fl.foliage('v_azl', ['34491e', '47632a', '5c7c36', '769846', '94b45f'], count=190, length=3.6, width=1.8, accents=(['a748a4', 'c35fc0', 'e08bdc'], 0.16)))
    put('short_grass', tinted(fl.grass_tuft('v_sg', 30, 9, 22, g)))
    put('tall_grass_bottom', tinted(fl.grass_tuft('v_tgb', 34, 26, 40, g, w=1.5), 0.56))
    top = fl.grass_tuft('v_tgt', 24, 10, 27, g, w=1.3, spread=0.8, seedheads=0.25)
    put('tall_grass_top', tinted(top))
    put('fern', tinted(fl.fern('v_fern', 9, g, 17, 0.7)))
    st = dict(leafcols=fl.GREEN)
    put('dandelion', fl.flowers('v_dand', 'f0c832', 'd99a1c', stems=4, petals=9, r0=2.4, lo=8, hi=16, **st))
    put('poppy', fl.flowers('v_poppy', 'cf2f25', '1d1a1c', stems=4, petals=4, r0=2.9, lo=12, hi=21, **st))
    put('blue_orchid', fl.flowers('v_orch', '39b5e2', 'f0f4c8', stems=4, petals=5, r0=2.4, lo=11, hi=20, **st))
    put('allium', fl.flowers('v_all', 'b275d8', 'd3a6ee', stems=3, petals=12, r0=3.2, lo=17, hi=25, **st))
    put('azure_bluet', fl.flowers('v_bluet', 'e9eff2', 'e8c33a', stems=7, petals=4, r0=1.8, lo=7, hi=15, **st))
    for n, c in (('red', 'c8362a'), ('orange', 'dd7a2a'), ('white', 'e8e8e0'), ('pink', 'dc8fb4')):
        put(f'{n}_tulip', fl.flowers(f'v_{n}tul', c, tuple(hexrgb(c) * 0.8), stems=3, petals=3, r0=2.6, lo=13, hi=20, **st))
    put('oxeye_daisy', fl.flowers('v_oxeye', 'f3f2ea', 'e8b92c', stems=4, petals=9, r0=2.8, lo=11, hi=20, **st))
    put('cornflower', fl.flowers('v_corn', '4a68c8', '2b3a86', stems=4, petals=8, r0=2.5, lo=12, hi=20, **st))
    put('lily_of_the_valley', fl.spire('v_lily', 'f2f3ee', stems=3, height=17, width=1.1, start=0.5, bells=True))


# ================================================================ output

def write():
    if PACK.exists():
        shutil.rmtree(PACK)
    d = OUT / 'textures/block'
    d.mkdir(parents=True)
    for n, t in TEX.items():
        t.image().save(d / f'{n}.png')
        t.normal().save(d / f'{n}_n.png')
        t.specular().save(d / f'{n}_s.png')
    water(32, 32, 'v_water').save(d / 'water_still.png')
    water(64, 32, 'v_flow', flow=1).save(d / 'water_flow.png')
    for n in ('water_still', 'water_flow'):
        (d / f'{n}.png.mcmeta').write_text(json.dumps({'animation': {'frametime': 3, 'interpolate': True}}) + '\n')
    for kind, files in (('blockstates', STATES), ('models/block', MODELS)):
        (OUT / kind).mkdir(parents=True)
        for n, j in files.items():
            (OUT / kind / f'{n}.json').write_text(json.dumps(j, separators=(',', ':')) + '\n')
    (PACK / 'pack.mcmeta').write_text(json.dumps({'pack': {'description': 'Vanilla blocks redrawn to match Hearthwild', 'min_format': 75, 'max_format': 75}}, indent=2) + '\n')


def sheet(path, only=None):
    names = [n for n in TEX if not only or n in only]
    cols, s = 24, 80
    im = Image.new('RGBA', (cols * s, (len(names) + cols - 1) // cols * s), (60, 90, 60, 255))
    for i, n in enumerate(names):
        q = TEX[n].image().resize((s - 8, s - 8), Image.NEAREST)
        im.paste(q, (i % cols * s + 4, i // cols * s + 4), q)
    im.save(path)


def main():
    ground(); stone(); built(); wood(); plants()
    if '--sheet' in sys.argv:
        sheet(sys.argv[sys.argv.index('--sheet') + 1])
    write()
    print(f'{len(TEX)} textures, {len(STATES)} block states')


if __name__ == '__main__':
    main()
