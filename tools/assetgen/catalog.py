"""The content catalogue: every texture and block of the mod, defined once.

Run `python3 tools/assetgen/catalog.py` with MC_ASSETS pointing at an unpacked vanilla client jar.
"""
import json
import os
import sys

import numpy as np

if not os.path.isdir(os.path.join(os.environ.get('MC_ASSETS', ''), 'assets/minecraft/blockstates')):
    sys.exit('Set MC_ASSETS to the root of an unpacked 1.21.11 client jar (the folder that holds assets/minecraft).')

import details as dt
import flora as fl
import materials as mt
from models import (ASSETS, DATA, FACINGS, MOD, ROOT, Model, bushy, clean_generated, cross, dump, facing_state, flat_item, item, model,
                    parent_model, random_state, rot_ref, state, tex_id, tuft, vanilla_state)
from props import PROPS
from texlib import N, Tex, fbm, hexrgb, rng, smooth

TEX = {}
CAT = []
LANG = {}
TAGS = {}
RECIPES = {}
SPECIAL_NAMES = {}


def T(name, t):
    TEX[name] = t
    return name


def tag(name, *ids):
    TAGS.setdefault(name, [])
    TAGS[name] += [i if ':' in i or i.startswith('#') else f'{MOD}:{i}' for i in ids if i not in TAGS[name]]


MINE = {'stone': 'pickaxe', 'brick': 'pickaxe', 'metal': 'pickaxe', 'ceramic': 'pickaxe', 'plaster': 'pickaxe', 'wood': 'axe', 'soil': 'shovel',
        'sand': 'shovel', 'gravel': 'shovel', 'asphalt': 'pickaxe', 'leaves': 'hoe', 'thatch': 'hoe', 'moss': 'hoe'}


def add(id, kind, mat, tab, shape=None, light=0, tint=None, layer=None, tags=(), drop=True, name=None, **kw):
    e = {'id': id, 'kind': kind, 'mat': mat, 'tab': tab}
    if shape:
        e['shape'] = shape
    if light:
        e['light'] = light
    if tint:
        e['tint'] = tint
    if layer:
        e['layer'] = layer
    e.update(kw)
    CAT.append(e)
    LANG[f'block.{MOD}.{id}'] = name or SPECIAL_NAMES.get(id) or id.replace('_', ' ').title().replace(' Of ', ' of ')
    if mat in MINE:
        tag(f'minecraft:mineable/{MINE[mat]}', id)
    tag(f'{MOD}:material/{mat}', id)
    for t in tags:
        tag(t if ':' in t else f'minecraft:{t}', id)
    loot(id, kind, mat, drop)
    return id


def loot(id, kind, mat, drop):
    ref = f'{MOD}:{id}'
    ent = {'type': 'minecraft:item', 'name': ref}
    pool = {'rolls': 1, 'entries': [ent], 'conditions': [{'condition': 'minecraft:survives_explosion'}]}
    if kind == 'slab':
        ent['functions'] = [{'function': 'minecraft:set_count', 'add': False, 'count': 2, 'conditions': [{'condition': 'minecraft:block_state_property', 'block': ref, 'properties': {'type': 'double'}}]}]
    elif kind in ('door', 'tall_plant', 'reed'):
        ent['conditions'] = [{'condition': 'minecraft:block_state_property', 'block': ref, 'properties': {'half': 'lower'}}]
    if mat in ('leaves', 'glass') or drop == 'shears':
        tools = [{'condition': 'minecraft:any_of', 'terms': [
            {'condition': 'minecraft:match_tool', 'predicate': {'items': 'minecraft:shears'}},
            {'condition': 'minecraft:match_tool', 'predicate': {'predicates': {'minecraft:enchantments': [{'enchantments': 'minecraft:silk_touch', 'levels': {'min': 1}}]}}}]}]
        ent['conditions'] = ent.get('conditions', []) + tools
    if isinstance(drop, list):
        silk = {'condition': 'minecraft:match_tool', 'predicate': {'predicates': {'minecraft:enchantments': [{'enchantments': 'minecraft:silk_touch', 'levels': {'min': 1}}]}}}
        pool['entries'] = [{'type': 'minecraft:alternatives', 'children': [{**ent, 'conditions': [silk]}, {'type': 'minecraft:item', 'name': drop[0]}]}]
    pools = [pool]
    if kind in ('container', 'wall_container') and kind:
        pass
    dump(f'{DATA}/loot_table/blocks/{id}.json', {'type': 'minecraft:block', 'pools': pools} if drop else {'type': 'minecraft:block'})


def recipe(name, obj):
    dump(f'{DATA}/recipe/{name}.json', obj)


def cut(src, out, count=1):
    s = src.split(':')[-1].replace('#', '')
    recipe(f'{out}_from_{s}_cutting', {'type': 'minecraft:stonecutting', 'ingredient': src if ':' in src else f'{MOD}:{src}', 'result': {'id': f'{MOD}:{out}', 'count': count}})


def shaped(out, count, pattern, **key):
    recipe(out, {'type': 'minecraft:crafting_shaped', 'category': 'building', 'pattern': pattern,
                 'key': {k: v if ':' in v else f'{MOD}:{v}' for k, v in key.items()}, 'result': {'id': f'{MOD}:{out}', 'count': count}})


# ================================================================ emitters per block kind

def cube(id, mat, tab, tex=None, variants=None, spin=False, source=None, **kw):
    refs = []
    for i, t in enumerate(variants or [tex or id]):
        refs.append(parent_model(id if i == 0 else f'{id}_v{i}', 'cube_all', all=t))
    random_state(id, refs, spin)
    item(id)
    add(id, 'cube', mat, tab, **kw)
    if source:
        cut(source, id)
    return id


def top_cube(id, mat, tab, top, side, bottom, spin=True, tint=None, kind='cube', **kw):
    m = parent_model(id, 'cube_bottom_top', top=top, side=side, bottom=bottom)
    random_state(id, [m], spin)
    item(id)
    add(id, kind, mat, tab, tint=tint, **kw)
    return id


def pillar(id, mat, tab, side, end, **kw):
    a = parent_model(id, 'cube_column', side=side, end=end)
    b = parent_model(f'{id}_horizontal', 'cube_column_horizontal', side=side, end=end)
    state(id, {'variants': {'axis=y': rot_ref(a), 'axis=z': rot_ref(b, 0, 90), 'axis=x': rot_ref(b, 90, 90)}})
    item(id)
    add(id, 'pillar', mat, tab, **kw)
    return id


def base_name(id):
    for a in ('_bricks', '_tiles', '_planks'):
        if id.endswith(a):
            return id[:-1] if a != '_planks' else id[:-7]
    return id


def stairs(id, mat, tab, tex, of):
    a = parent_model(id, 'stairs', bottom=tex, top=tex, side=tex)
    b = parent_model(f'{id}_inner', 'inner_stairs', bottom=tex, top=tex, side=tex)
    c = parent_model(f'{id}_outer', 'outer_stairs', bottom=tex, top=tex, side=tex)
    vanilla_state('oak_stairs', id, [('oak_stairs_inner', b), ('oak_stairs_outer', c), ('oak_stairs', a)])
    item(id)
    add(id, 'stairs', mat, tab, of=of, tags=['stairs'] + (['wooden_stairs'] if mat == 'wood' else []))
    shaped(id, 4, ['#  ', '## ', '###'], **{'#': of})
    if mat != 'wood':
        cut(of, id)


def slab(id, mat, tab, tex, of):
    a = parent_model(id, 'slab', bottom=tex, top=tex, side=tex)
    b = parent_model(f'{id}_top', 'slab_top', bottom=tex, top=tex, side=tex)
    state(id, {'variants': {'type=bottom': {'model': a}, 'type=top': {'model': b}, 'type=double': {'model': f'{MOD}:block/{of}'}}})
    item(id)
    add(id, 'slab', mat, tab, of=of, tags=['slabs'] + (['wooden_slabs'] if mat == 'wood' else []))
    shaped(id, 6, ['###'], **{'#': of})
    if mat != 'wood':
        cut(of, id, 2)


def wall(id, mat, tab, tex, of):
    p = parent_model(f'{id}_post', 'template_wall_post', wall=tex)
    s = parent_model(f'{id}_side', 'template_wall_side', wall=tex)
    t = parent_model(f'{id}_side_tall', 'template_wall_side_tall', wall=tex)
    parent_model(f'{id}_inventory', 'wall_inventory', wall=tex)
    vanilla_state('cobblestone_wall', id, [('cobblestone_wall_post', p), ('cobblestone_wall_side_tall', t), ('cobblestone_wall_side', s)])
    item(id, f'{MOD}:block/{id}_inventory')
    add(id, 'stone_wall', mat, tab, of=of, tags=['walls'])
    shaped(id, 6, ['###', '###'], **{'#': of})
    cut(of, id)


def family(id, mat, tab, parts='stairs slab wall', tex=None, **kw):
    cube(id, mat, tab, tex, **kw)
    b = base_name(id)
    t = tex or (kw.get('variants') or [id])[0]
    for p in parts.split():
        {'stairs': stairs, 'slab': slab, 'wall': wall}[p](f'{b}_{p}', mat, tab, t, id)
    return id


def fence(id, tab, tex, of):
    p = parent_model(f'{id}_post', 'fence_post', texture=tex)
    s = parent_model(f'{id}_side', 'fence_side', texture=tex)
    parent_model(f'{id}_inventory', 'fence_inventory', texture=tex)
    vanilla_state('oak_fence', id, [('oak_fence_post', p), ('oak_fence_side', s)])
    item(id, f'{MOD}:block/{id}_inventory')
    add(id, 'fence', 'wood', tab, tags=['wooden_fences'])
    shaped(id, 3, ['#/#', '#/#'], **{'#': of, '/': 'minecraft:stick'})


def custom_fence(id, mat, tab, post, side, kind='fence', recipe_of=None):
    """Fence with bespoke geometry: post and one north-facing side."""
    a, b = model(f'{id}_post', post), model(f'{id}_side', side)
    parts = [{'apply': {'model': a}}]
    for f, y in FACINGS.items():
        parts.append({'when': {f: 'true'}, 'apply': rot_ref(b, y)})
    state(id, {'multipart': parts})
    inv = Model(post.particle)
    inv.el = post.el + side.el
    inv.tex = {**post.tex}
    for k, v in side.tex.items():
        assert post.tex.get(k, v) == v, id
        inv.tex[k] = v
    model(f'{id}_inventory', inv)
    item(id, f'{MOD}:block/{id}_inventory')
    add(id, kind, mat, tab, layer='cutout', tags=['fences'] if kind == 'fence' else [])


def gate(id, tab, tex, of):
    m = {k: parent_model(f'{id}{k}', f'template_fence_gate{k}', texture=tex) for k in ('', '_open', '_wall', '_wall_open')}
    vanilla_state('oak_fence_gate', id, [('oak_fence_gate_wall_open', m['_wall_open']), ('oak_fence_gate_wall', m['_wall']), ('oak_fence_gate_open', m['_open']), ('oak_fence_gate', m[''])])
    item(id)
    add(id, 'gate', 'wood', tab, tags=['fence_gates'])
    shaped(id, 1, ['/#/', '/#/'], **{'#': of, '/': 'minecraft:stick'})


def door(id, mat, tab, style, of=None):
    top, bot = dt.door(style, style)
    T(f'{id}_top', top)
    T(f'{id}_bottom', bot)
    repl = []
    for half in ('bottom', 'top'):
        for side in ('left', 'right'):
            for o in ('', '_open'):
                repl.append((f'oak_door_{half}_{side}{o}', parent_model(f'{id}_{half}_{side}{o}', f'door_{half}_{side}{o}', bottom=f'{id}_bottom', top=f'{id}_top')))
    vanilla_state('oak_door', id, repl)
    flat_item(id, icon(f'{id}_icon', top, bot))
    add(id, 'door', mat, tab, layer='cutout', tags=['wooden_doors'] if mat == 'wood' else ['doors'])
    if of:
        shaped(id, 3, ['##', '##', '##'], **{'#': of})


def icon(name, top, bot):
    """Combines both door halves into one inventory sprite."""
    t = Tex()
    t.a[:] = 0
    for src, y0 in ((top, 0), (bot, 16)):
        small = src.albedo()[::2, ::2]
        t.rgb[y0:y0 + 16, 8:24] = small
        t.a[y0:y0 + 16, 8:24] = 1
    t.shade = 0
    return T(name, t)


def trapdoor(id, mat, tab, tex, of=None):
    m = {k: parent_model(f'{id}_{k}', f'template_orientable_trapdoor_{k}', texture=tex) for k in ('bottom', 'top', 'open')}
    vanilla_state('spruce_trapdoor', id, [('spruce_trapdoor_bottom', m['bottom']), ('spruce_trapdoor_top', m['top']), ('spruce_trapdoor_open', m['open'])])
    item(id, m['bottom'])
    add(id, 'trapdoor', mat, tab, layer='cutout', tags=['wooden_trapdoors'] if mat == 'wood' else ['trapdoors'])
    if of:
        shaped(id, 2, ['###', '###'], **{'#': of})


def pane(id, tab, tex, edge, layer='translucent', mat='glass'):
    m = {k: parent_model(f'{id}_{k}', f'template_glass_pane_{k}', pane=tex, **({'edge': edge} if k in ('post', 'side', 'side_alt') else {})) for k in ('post', 'side', 'side_alt', 'noside', 'noside_alt')}
    vanilla_state('glass_pane', id, [(f'glass_pane_{k}', m[k]) for k in ('side_alt', 'side', 'noside_alt', 'noside', 'post')])
    flat_item(id, tex)
    add(id, 'pane', mat, tab, layer=layer)


def glazing(id, tab, tex, edge, layer='translucent'):
    cube(id, 'glass', tab, tex, layer=layer, kindof='glass')
    CAT[-1]['kind'] = 'glass'
    pane(f'{id}_pane', tab, tex, edge, layer)


def leaves(id, tex, tint=None, planes=2, constant=None, particles=None, **kw):
    refs = [model(id if i == 0 else f'{id}_v{i}', bushy(tex, 0 if tint else None, planes, f'{id}{i}')) for i in range(3)]
    random_state(id, refs, False)
    item(id, tint=constant if tint else None)
    add(id, 'leaves', 'leaves', 'nature', layer='cutout', tint=tint, tags=['leaves'], sway='leaves', color=constant, **kw)


def plant(id, textures, seed=None, planes=3, w=15, h=15, tilt=(4, 14), tint=None, variants=3, kind='plant', geometry='tuft', soil='soil', light=0,
          shape=None, item_tint=None, scatter=2.0, sway='plant', drop=True, tags=(), **kw):
    refs = []
    for i in range(variants):
        tx = [textures[(i + k) % len(textures)] for k in range(len(textures))]
        if geometry == 'tuft':
            m = tuft(tx, f'{seed or id}{i}', planes, w, h, tilt, 0 if tint else None, scatter)
        else:
            m = cross(tx[0], w, h, 0 if tint else None, planes=planes)
        refs.append(model(id if i == 0 else f'{id}_v{i}', m))
    random_state(id, refs, True)
    flat_item(id, textures[0], item_tint)
    add(id, kind, 'plant', 'nature', layer='cutout', tint=tint, light=light, soil=soil, sway=sway, shape=shape or [[2, 0, 2, 14, min(h, 14), 14]], drop=drop, tags=tags, **kw)


def tall_plant(id, low, high, tint=None, kind='tall_plant', planes=3, soil='soil', item_tex=None, item_tint=None, tilt=(3, 9), drop=True, w=15, **kw):
    a = [model(f'{id}_bottom{i or ""}', tuft([low], f'{id}{i}', planes, w, 16, (0.4, 2), 0 if tint else None, 1.6)) for i in range(2)]
    b = [model(f'{id}_top{i or ""}', tuft([high], f'{id}{i}', planes, w, 16, tilt, 0 if tint else None, 1.6)) for i in range(2)]
    v = {'half=lower': [rot_ref(r) for r in a], 'half=upper': [rot_ref(r) for r in b]}
    state(id, {'variants': v})
    flat_item(id, item_tex or high, item_tint)
    add(id, kind, 'plant', 'nature', layer='cutout', tint=tint, soil=soil, sway='tall', shape=[[2, 0, 2, 14, 16, 14]], drop=drop, **kw)


def ground(id, textures, tab='nature', mat='plant', tint=None, item_tint=None, extra=None, y=0.3, sway=None, **kw):
    refs = []
    for i, t in enumerate(textures):
        m = Model(t, ao=False)
        m.ground(t, y, tint=0 if tint else None)
        if extra:
            extra(m, i)
        refs.append(model(id if i == 0 else f'{id}_v{i}', m))
    random_state(id, refs, True)
    flat_item(id, textures[0], item_tint)
    add(id, 'flat', mat, tab, layer='cutout', tint=tint, shape=[[0, 0, 0, 16, 1, 16]], **kw)


def wall_decal(id, textures, tab='materials', mat='paper', depth=15.8, glow=0, tint=None):
    refs = []
    for i, t in enumerate(textures):
        m = Model(t, ao=False)
        m.plane(0, 0, 16, 16, t, z=depth, light=glow, tint=0 if tint else None, front='n')
        refs.append(model(id if i == 0 else f'{id}_v{i}', m))
    facing_state(id, refs if len(refs) > 1 else refs[0])
    flat_item(id, textures[0])
    add(id, 'wall', mat, tab, layer='cutout', shape=[[0, 0, 15, 16, 16, 16]], light=0, tint=tint)


def sixway(id, mat, tab, core, arm, r, **kw):
    """Connecting pipe-like block. Arms point north in the model."""
    c = model(f'{id}_core', core)
    a = model(f'{id}_arm', arm)
    parts = [{'apply': {'model': c}}]
    for f, (x, y) in {'north': (0, 0), 'east': (0, 90), 'south': (0, 180), 'west': (0, 270), 'up': (270, 0), 'down': (90, 0)}.items():
        parts.append({'when': {f: 'true'}, 'apply': rot_ref(a, y, x)})
    state(id, {'multipart': parts})
    inv = Model(core.particle)
    inv.box(8 - r, 0, 8 - r, 8 + r, 16, 8 + r, core.particle)
    model(f'{id}_inventory', inv)
    item(id, f'{MOD}:block/{id}_inventory')
    add(id, 'branch' if 'log' in kw else 'pipe', mat, tab, radius=r, **kw)


def branch(id, bark, r, of):
    core = Model(bark)
    core.box(8 - r, 8 - r, 8 - r, 8 + r, 8 + r, 8 + r, bark)
    arm = Model(bark)
    arm.box(8 - r, 8 - r, 0, 8 + r, 8 + r, 8 - r, bark, skip='s')
    sixway(id, 'wood', 'nature', core, arm, r, log=of, tags=['logs_that_burn'])


def roof(id, tex, sheath, mat='ceramic', tab='materials'):
    """True 45 degree roof slope with a stepped, sheathed variant for gable ends, and a matching ridge."""
    R = ((8, 0, 0), -45, 0, 0)
    L = 22.627
    m = Model(tex)
    m.box(0, -2.4, -1.2, 16, 0.6, L - 1.2, {'u': tex, 'd': sheath, 'n': tex, 'e': sheath, 'w': sheath}, rot=R, fit='u')
    b = Model(tex)
    b.box(0, -2.4, -1.2, 16, 0.6, L - 1.2, {'u': tex, 'n': tex, 'e': sheath, 'w': sheath}, rot=R, fit='u')
    for i in range(4):
        b.box(0, i * 4, i * 4 + 4, 16, i * 4 + 4, 16, sheath, skip='u')
    r = Model(tex)
    r.box(0, -2.4, -1.2, 16, 0.6, L / 2 + 0.6, {'u': tex, 'd': sheath, 'n': tex, 'e': sheath, 'w': sheath}, rot=R)
    r.box(0, -2.4, 15.4 - L / 2, 16, 0.6, 17.2, {'u': tex, 'd': sheath, 's': tex, 'e': sheath, 'w': sheath}, rot=((8, 0, 16), 45, 0, 0))
    r.box(0, 7.6, 6.4, 16, 9.4, 9.6, tex)
    a = model(f'{id}_slope', m)
    c = model(f'{id}_gable', b)
    facing_state(f'{id}_slope', None, extra={'backed=false': a, 'backed=true': c})
    item(f'{id}_slope', c)
    add(f'{id}_slope', 'roof', mat, tab, layer='solid')
    d = model(f'{id}_ridge', r)
    state(f'{id}_ridge', {'variants': {'axis=x': rot_ref(d), 'axis=z': rot_ref(d, 90)}})
    item(f'{id}_ridge')
    add(f'{id}_ridge', 'ridge', mat, tab)
    cut(id, f'{id}_slope')
    cut(id, f'{id}_ridge')


# ================================================================ textures and blocks

exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'content.py')).read())


# ================================================================ output

def save_textures():
    d = f'{ASSETS}/textures/block'
    os.makedirs(d, exist_ok=True)
    for n, t in TEX.items():
        t.image().save(f'{d}/{n}.png')
        t.normal().save(f'{d}/{n}_n.png')
        t.specular().save(f'{d}/{n}_s.png')


def check():
    """Every texture and model referenced by generated JSON must exist."""
    missing = set()
    for root, _, files in os.walk(f'{ASSETS}/models'):
        for f in files:
            j = json.load(open(os.path.join(root, f)))
            for v in j.get('textures', {}).values():
                if v.startswith(f'{MOD}:block/') and v.split('/', 1)[1] not in TEX:
                    missing.add((f, v))
    if missing:
        for m in sorted(missing)[:40]:
            print('MISSING', *m)
        sys.exit(1)
    ids = [e['id'] for e in CAT]
    assert len(ids) == len(set(ids)), [i for i in ids if ids.count(i) > 1]


def colours():
    """Average colour per block, from which the game picks a map colour."""
    for e in CAT:
        t = TEX.get(e['id']) or TEX.get(e.get('of', ''))
        if t is None:
            f = f"{ASSETS}/models/block/{e['id']}.json"
            if not os.path.exists(f):
                continue
            v = next((v.split('/', 1)[1] for v in json.load(open(f)).get('textures', {}).values() if v.startswith(f'{MOD}:block/')), None)
            t = TEX.get(v)
        if t is not None:
            w = t.a > 0.5
            c = t.albedo()[w].mean(0) if w.any() else np.array([0.5, 0.5, 0.5])
            r, g, b = (int(round(float(q) * 255)) for q in c)
            e['rgb'] = r << 16 | g << 8 | b


def main():
    check()
    save_textures()
    colours()
    dump(f'{ROOT}/{MOD}/catalog.json', CAT)
    for t, ids in TAGS.items():
        ns, p = t.split(':')
        dump(f'{ROOT}/data/{ns}/tags/block/{p}.json', {'values': sorted(set(ids))})
    for t in ('leaves', 'logs_that_burn', 'planks', 'wooden_stairs', 'wooden_slabs', 'stairs', 'slabs', 'walls', 'wooden_fences', 'fences', 'fence_gates', 'wooden_doors', 'doors', 'wooden_trapdoors', 'trapdoors', 'saplings', 'small_flowers'):
        if f'minecraft:{t}' in TAGS:
            dump(f'{ROOT}/data/minecraft/tags/item/{t}.json', {'values': sorted(set(TAGS[f'minecraft:{t}']))})
    dump(f'{ASSETS}/lang/en_us.json', dict(sorted({**LANG, **EXTRA_LANG}.items())))
    print(f'{len(CAT)} blocks, {len(TEX)} textures')


if __name__ == '__main__':
    main()
