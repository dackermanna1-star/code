"""Builds every NPC from MakeHuman/MPFB data (CC0 / CC-BY) and exports one GLB per character.

    blender -b --python tools/assets/build_characters.py -- <out dir> [name ...]

Needs the MPFB extension plus the MakeHuman asset packs listed in CREDITS.md.
"""
import bpy, bmesh, sys, os, json, glob, math, random
import numpy as np
from mathutils import Vector, noise
sys.path.insert(0, os.path.dirname(__file__))
from roster import ROSTER, FACE
from cloth_textures import make_texture
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
from bl_ext.user_default.mpfb.services.clothesservice import ClothesService
from bl_ext.user_default.mpfb.services.locationservice import LocationService
import raincoat

args = sys.argv[sys.argv.index('--') + 1:]
OUT = args[0]; ONLY = args[1:]
TMP = os.path.join(OUT, '_tex'); os.makedirs(TMP, exist_ok=True)
FACEDIR = os.path.join(LocationService.get_user_data('targets'), 'faceunits')
MORPHS = {
    'blink': ['eyeBlinkLeft', 'eyeBlinkRight'],
    'jaw': ['jawOpen'],
    'pucker': ['mouthPucker'],
    'smile': ['mouthSmileLeft', 'mouthSmileRight'],
    'frown': ['mouthFrownLeft', 'mouthFrownRight'],
    'browUp': ['browInnerUp', 'browOuterUpLeft', 'browOuterUpRight'],
    'browDown': ['browDownLeft', 'browDownRight'],
}


def wipe():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.preferences.addon_enable(module='bl_ext.user_default.mpfb')


def diffuse_of(obj):
    best = None
    for slot in obj.material_slots:
        if not slot.material or not slot.material.use_nodes: continue
        for n in slot.material.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image:
                p = bpy.path.abspath(n.image.filepath)
                if any(k in p.lower() for k in ('norm', '_nm', 'bump', 'spec', 'rough', '_ao', 'disp')): continue
                if best is None or 'diff' in p.lower(): best = p
    return best


def coords(obj):
    dg = bpy.context.evaluated_depsgraph_get()
    if obj.data.shape_keys:
        kb = obj.data.shape_keys.key_blocks
        n = len(obj.data.vertices)
        base = np.empty(n * 3); kb[0].data.foreach_get('co', base); out = base.copy()
        for k in kb[1:]:
            if k.value and not k.mute:
                a = np.empty(n * 3); k.data.foreach_get('co', a); out += (a - base) * k.value
        return out.reshape(-1, 3)
    a = np.empty(len(obj.data.vertices) * 3); obj.data.vertices.foreach_get('co', a)
    return a.reshape(-1, 3)


def new_material(name, tex, rough, alpha, size):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; bsdf = nt.nodes['Principled BSDF']; bsdf.inputs['Roughness'].default_value = rough
    img = bpy.data.images.load(tex); img.name = name
    if max(img.size) > size:
        s = size / max(img.size); img.scale(int(img.size[0] * s), int(img.size[1] * s))
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = img
    nt.links.new(n.outputs['Color'], bsdf.inputs['Base Color'])
    if alpha: nt.links.new(n.outputs['Alpha'], bsdf.inputs['Alpha'])
    return m


def masked_verts(obj):
    dead = set()
    for mod in obj.modifiers:
        if mod.type != 'MASK' or not mod.show_viewport: continue
        vg = obj.vertex_groups.get(mod.vertex_group)
        if not vg: continue
        inside = {v.index for v in obj.data.vertices if any(g.group == vg.index and g.weight > mod.threshold for g in v.groups)}
        dead |= inside if mod.invert_vertex_group else set(range(len(obj.data.vertices))) - inside
    return dead


def build(name, spec):
    wipe()
    info = HumanService._create_default_human_info_dict()
    ph = info['phenotype']
    for k in ('gender', 'age', 'muscle', 'weight', 'height', 'proportions'): ph[k] = spec[k]
    ph['race'] = {'african': 0, 'asian': 0, 'caucasian': 0, **spec.get('race', {'caucasian': 1})}
    ph['cupsize'] = spec.get('cup', .45); ph['firmness'] = .5
    info['name'] = name; info['rig'] = 'game_engine'
    info['targets'] = [{'target': t, 'value': v} for t, v in spec.get('face', {}).items()]
    info['eyes'] = 'low-poly.mhclo'; eyetex = LocationService.get_user_data('eyes') + '/materials/' + spec.get('eye', 'brown') + '_eye.png'; info['eyebrows'] = spec['brows'] + '.mhclo'; info['eyelashes'] = spec.get('lashes', 'eyelashes02') + '.mhclo'
    info['teeth'] = 'teeth_base.mhclo'; info['tongue'] = 'tongue01.mhclo'
    if spec.get('hair'): info['hair'] = spec['hair'][0] + '.mhclo'
    info['clothes'] = [c[0] + '.mhclo' for c in spec['clothes']]
    info['skin_mhmat'] = spec['skin'] + '.mhmat'; info['skin_material_type'] = 'MAKESKIN'
    st = HumanService.get_default_deserialization_settings(); st.update(subdiv_levels=0, scale=.1)
    base = HumanService.deserialize_from_dict(info, st)
    rig = base.parent
    TargetService.bake_targets(base)

    objs = [o for o in bpy.data.objects if o.type == 'MESH' and o != base]
    def kind(o):
        n = o.name.lower()
        for k in ('eyebrow', 'eyelash', 'teeth', 'tongue'):
            if k in n: return k
        if 'low-poly' in n or 'high-poly' in n: return 'eyes'
        if spec.get('hair') and spec['hair'][0].lower() in n: return 'hair'
        for c in spec['clothes']:
            if c[0].lower() in n: return c[0]
        return n
    kinds = {o: kind(o) for o in objs}
    facial = [o for o in objs if kinds[o] in ('eyebrow', 'eyelash', 'teeth', 'tongue') or any(w in kinds[o] for w in ('beard', 'moustache'))]

    # Face morphs: evaluate each ARKit unit on the body and re-fit lashes, brows, teeth and beard to it.
    n = len(base.data.vertices)
    rest = {o: coords(o).copy() for o in facial + [base]}
    if not base.data.shape_keys: base.shape_key_add(name='Basis')
    snaps = {}
    for m, units in MORPHS.items():
        keys = [TargetService.load_target(base, os.path.join(FACEDIR, u + '.target'), weight=1.0, name='fu_' + u) for u in units]
        for k in base.data.shape_keys.key_blocks:
            if k.name.startswith('fu_'): k.value = 1.0 if k.name[3:] in units else 0.0
        snaps[m] = {base: coords(base).copy()}
        for o in facial:
            ClothesService.fit_clothes_to_human(o, base, set_parent=False)
            snaps[m][o] = coords(o).copy()
    base.shape_key_clear()
    for o in facial:
        o.data.vertices.foreach_set('co', rest[o].ravel()); o.data.update()
    for o in facial + [base]:
        o.shape_key_add(name='Basis')
        for m in MORPHS:
            d = snaps[m][o] - rest[o]
            if o != base and np.abs(d).max() < 1e-5: d[:] = 0
            k = o.shape_key_add(name=m); k.data.foreach_set('co', (rest[o] + d).ravel()); k.value = 0

    # Drop skin that clothing hides, helper geometry, and any torso/legs that would only ever be underneath.
    gi = {g.index: g.name for g in base.vertex_groups}
    dead = masked_verts(base)
    keepers = ('head', 'neck_01', 'hand_', 'thumb', 'index', 'middle', 'ring', 'pinky') + tuple(spec.get('bare', ()))
    for v in base.data.vertices:
        w = {}
        for g in v.groups:
            nme = gi[g.group]
            if nme in rig.data.bones: w[nme] = g.weight
        if not w: dead.add(v.index); continue
        top = max(w, key=w.get)
        if not top.startswith(keepers) and not (top in ('spine_03', 'clavicle_l', 'clavicle_r') and rest[base][v.index][2] > spec.get('neckline', .985) * _shoulder(rig)): dead.add(v.index)
    # Trousers under an untucked top never show above its hem: remove them so nothing pokes through while walking.
    tops = [c[0] for c in spec['clothes'] if any(w in c[0] for w in ('shirt', 'sweater', 'jacket'))]; legs = [c[0] for c in spec['clothes'] if any(w in c[0] for w in ('pants', 'trouser', 'jeans'))]
    if tops and legs and not spec.get('tucked') and not spec.get('raincoat'):
        to = [o for o in objs if kinds[o] in tops]; hem = min(v.co.z for o in to for v in o.data.vertices if abs(v.co.x) < .16)
        for o in objs:
            if kinds[o] in legs: o['cutz'] = hem + .03
    if spec.get('raincoat') and legs:
        for o in objs:
            if kinds[o] in legs: o['cutz'] = spec['raincoat']['length'] * max((base.matrix_world @ v.co).z for v in base.data.vertices) + .05
    coat = raincoat.build(name, spec, rig, rest[base], None, base) if spec.get('raincoat') else None
    def cut(o, dead):
        bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[bm.verts[i] for i in dead], context='VERTS')
        bm.to_mesh(o.data); bm.free()
    cut(base, dead)
    for o in objs:
        d = masked_verts(o)
        if 'cutz' in o: d |= {v.index for v in o.data.vertices if v.co.z > o['cutz']}
        if d: cut(o, d)

    for o in objs + [base] + ([coat] if coat else []):
        k = 'skin' if o == base else ('coat' if o == coat else kinds[o])
        for mod in list(o.modifiers):
            if mod.type != 'ARMATURE': o.modifiers.remove(mod)
        opts = {}
        if k == 'hair': opts = spec['hair'][1] if len(spec['hair']) > 1 else {}
        for c in spec['clothes']:
            if c[0] == k and len(c) > 1: opts = c[1]
        limit = opts.get('tris', 9000 if k == 'hair' else 6000)
        tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
        if tris > limit and not o.data.shape_keys:
            bpy.context.view_layer.objects.active = o
            md = o.modifiers.new('dec', 'DECIMATE'); md.ratio = limit / tris
            while o.modifiers[0] != md: bpy.ops.object.modifier_move_up(modifier='dec')
            bpy.ops.object.modifier_apply(modifier='dec')
        if k == 'coat': continue
        src = eyetex if k == 'eyes' else diffuse_of(o)
        alpha = k in ('hair', 'eyebrow', 'eyelash', 'eyes') or 'beard' in k or 'moustache' in k
        group = 'skin' if k == 'skin' else 'eyes' if k == 'eyes' else 'mouth' if k in ('teeth', 'tongue') else 'hair' if alpha else 'cloth'
        if k == 'skin': opts = spec.get('skinopts', {})
        if k in ('eyebrow',) or 'beard' in k or 'moustache' in k: opts = {**(spec['hair'][1] if spec.get('hair') and len(spec['hair']) > 1 else {}), **opts, **spec.get('browopts', {})}
        size = opts.get('size', {'skin': 2048, 'hair': 1024, 'cloth': 1024, 'eyes': 256, 'mouth': 256}[group])
        opts = dict(opts, uv=[[tuple(o.data.uv_layers.active.data[i].uv) for i in p.loop_indices] for p in o.data.polygons]); tex = make_texture(src, os.path.join(TMP, f'{name}_{k}.png'), group, opts, size)
        mat = new_material(f'{group}_{k}', tex, opts.get('rough', {'skin': .55, 'hair': .5, 'cloth': .85, 'eyes': .08, 'mouth': .3}[group]), alpha, size)
        if opts.get('shiny'): mat['shiny'] = 1
        o.data.materials.clear(); o.data.materials.append(mat)
        for p in o.data.polygons: p.material_index = 0; p.use_smooth = True
        o.name = f'{name}_{k}'; o.data.name = o.name

    bpy.ops.object.select_all(action='DESELECT')
    allobjs = objs + [base] + ([coat] if coat else [])
    for o in allobjs:
        o.select_set(True)
        if o.parent != rig: o.parent = rig
        for g in list(o.vertex_groups):
            if g.name not in rig.data.bones: o.vertex_groups.remove(g)
        bpy.context.view_layer.objects.active = o
        if o.vertex_groups:
            bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
            bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
    rig.select_set(True); rig.name = name
    tri = sum(len(p.vertices) - 2 for o in allobjs for p in o.data.polygons)
    path = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_yup=True, export_skins=True, export_morph=True,
        export_morph_normal=False, export_animations=False, export_image_format='AUTO', export_apply=False, export_def_bones=False, export_extras=True)
    print('BUILT', name, 'tris', tri, 'MB', round(os.path.getsize(path) / 1e6, 2), 'height', round(max((o.matrix_world @ v.co).z for o in [base] for v in o.data.vertices), 2))


def _shoulder(rig):
    return (rig.matrix_world @ rig.data.bones['clavicle_l'].head_local).z


for nme, spec in ROSTER.items():
    if ONLY and nme not in ONLY: continue
    build(nme, spec)
