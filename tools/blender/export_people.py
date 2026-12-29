"""Build Adrian or Lauren and export an optimised GLB.

  python export_people.py adrian out/adrian.glb

Head is split from body so that only the head carries the ~60 face shapes, and head/hand
skin textures are cropped out of the full-body UV sheet so the face keeps its full resolution.
"""
import sys, os, math, copy
import numpy as np
from PIL import Image, ImageFilter, ImageEnhance
from mpfb_boot import *
from people import PEOPLE
from bl_ext.user_default.mpfb.services.faceservice import META_VISEMES, ARKIT_FACEUNITS
import bmesh, mathutils

who, out = sys.argv[1], os.path.abspath(sys.argv[2])
P = PEOPLE[who]
TMP = os.path.join(os.path.dirname(out), 'tex_' + who); os.makedirs(TMP, exist_ok=True)
FACE = [n for n in ARKIT_FACEUNITS if n not in ('tongueOut', 'eyeLookInLeft', 'eyeLookInRight', 'eyeLookOutLeft', 'eyeLookOutRight')]
VIS = [n for n in META_VISEMES if n != 'viseme_sil']
SHAPES = FACE + VIS

b = HumanService.create_human(mask_helpers=True, macro_detail_dict=P['macro'])
for t, w in P['targets'].items():
    TargetService.load_target(b, target(t), weight=w, name=t)
rig = HumanService.add_builtin_rig(b, 'mixamo')
rig = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
HumanService.set_character_skin(skin(P['skin']), b, skin_type='MAKESKIN', material_instances=False)
parts = {}
for key, kind, folder, name in [('eyes','Eyes','eyes','high-poly'), ('brows','Eyebrows','eyebrows',P['brows']), ('lashes','Eyelashes','eyelashes',P['lashes']),
                                ('teeth','Teeth','teeth','teeth_base'), ('tongue','Tongue','tongue','tongue01'), ('hair','Hair','hair',P['hair'])]:
    parts[key] = HumanService.add_mhclo_asset(asset(folder, name), b, kind, 0)
for i, c in enumerate(P['clothes']):
    before = set(b.modifiers.keys()); parts[P['keys'][i]] = HumanService.add_mhclo_asset(asset('clothes', c), b, 'Clothes', 0)
    if 'jacket' in P['keys'] and P['keys'][i] != 'top':   # worn open, and trimmed: their own hiding masks would remove what now shows
        for m in set(b.modifiers.keys()) - before: print('UNMASK', m); b.modifiers.remove(b.modifiers[m])
FaceService.load_targets(b, False, True, True)
FaceService.interpolate_targets(b)
bpy.context.view_layer.update()

def coords(kb):
    a = np.empty(len(kb.data) * 3, np.float32); kb.data.foreach_get('co', a); return a.reshape(-1, 3)

def bake(ob):
    """Return (final base coords, {shape: delta}) and strip shape keys + mask modifiers, deleting masked verts."""
    me = ob.data; n = len(me.vertices); deltas = {}
    if me.shape_keys:
        kbs = me.shape_keys.key_blocks; base = coords(kbs[0]); mix = base.copy()
        for k in kbs[1:]:
            d = coords(k) - base
            if k.name in SHAPES:
                if np.abs(d).max() > 2e-5: deltas[k.name] = d
            elif k.name not in META_VISEMES + ARKIT_FACEUNITS:
                mix += d * k.value
        ob.shape_key_clear()
    else:
        mix = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', mix); mix = mix.reshape(-1, 3)
    me.vertices.foreach_set('co', mix.ravel()); me.update()
    keep = np.ones(n, bool)
    for m in list(ob.modifiers):
        if m.type == 'MASK':
            gi = ob.vertex_groups[m.vertex_group].index
            g = np.array([any(e.group == gi and e.weight > 0.001 for e in v.groups) for v in me.vertices])
            keep &= (~g if m.invert_vertex_group else g)
        if m.type != 'ARMATURE': ob.modifiers.remove(m)
    # vertex normals of the intact mesh, so cuts stay invisible
    nrm = np.array([v.normal[:] for v in me.vertices], np.float32)
    return mix, deltas, keep, nrm

def rebuild(ob, keep_v, deltas, nrm, name):
    """Copy ob keeping only keep_v; re-add shapes; pin normals."""
    o = ob.copy(); o.data = ob.data.copy(); o.name = name; o.data.name = name
    bpy.context.collection.objects.link(o)
    bm = bmesh.new(); bm.from_mesh(o.data); lay = bm.verts.layers.int.new('oi')
    for i, v in enumerate(bm.verts): v[lay] = i
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[v for i, v in enumerate(bm.verts) if not keep_v[i]], context='VERTS')
    oi = np.array([v[lay] for v in bm.verts]); bm.to_mesh(o.data); bm.free()
    base = np.empty(len(oi) * 3, np.float32); o.data.vertices.foreach_get('co', base); base = base.reshape(-1, 3)
    if deltas:
        o.shape_key_add(name='Basis')
        for s in SHAPES:
            if s in deltas and np.abs(deltas[s][oi]).max() > 2e-5:
                k = o.shape_key_add(name=s); k.value = 0; k.data.foreach_set('co', (base + deltas[s][oi]).ravel())
    o.data.normals_split_custom_set_from_vertices([tuple(x) for x in nrm[oi]])
    return o

# --- eye bones ------------------------------------------------------------
ev = np.array([(parts['eyes'].matrix_world @ v.co)[:] for v in parts['eyes'].data.vertices])
L, R = ev[ev[:, 0] > 0], ev[ev[:, 0] < 0]
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
inv = rig.matrix_world.inverted(); hb = rig.data.edit_bones['mixamorig:Head']
for nm, pts in (('LeftEye', L), ('RightEye', R)):
    # fit the sphere centre by its bounding box depth
    c = (pts.max(0) + pts.min(0)) / 2; r = (pts[:, 0].max() - pts[:, 0].min()) / 2
    e = rig.data.edit_bones.new(nm); c = inv @ mathutils.Vector(c); e.head = c; e.tail = c + mathutils.Vector((0, 0, 0.03)); e.parent = hb
    print('EYE', nm, c, 'r', r)
bpy.ops.object.mode_set(mode='OBJECT')
eo = parts['eyes']
for g in list(eo.vertex_groups): eo.vertex_groups.remove(g)
gl, gr = eo.vertex_groups.new(name='LeftEye'), eo.vertex_groups.new(name='RightEye')
gl.add([i for i in range(len(ev)) if ev[i, 0] > 0], 1.0, 'REPLACE'); gr.add([i for i in range(len(ev)) if ev[i, 0] <= 0], 1.0, 'REPLACE')

# --- body -> head + body ----------------------------------------------------
mix, deltas, keep, nrm = bake(b)
me = b.data; gi = {g.name: g.index for g in b.vertex_groups}
def wsum(names):
    ids = {gi[x] for x in names if x in gi}; return np.array([sum(e.weight for e in v.groups if e.group in ids) for v in me.vertices])
wh = wsum(['mixamorig:Head']); wn = wsum(['mixamorig:Neck'])
moved = np.zeros(len(mix), bool)
for d in deltas.values(): moved |= np.abs(d).max(1) > 2e-4
polys = [p.vertices[:] for p in me.polygons]
moved &= wh > 0.02; print('MOVED', moved.sum(), (wh > .35).sum())
headv = (wh > 0.35) | moved
poly_head = np.array([all(headv[i] for i in p) for p in polys])
# the front of the neck is painted on the torso island, so it belongs to the body mesh
_uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', _uv); _uv = _uv.reshape(-1, 2); eye_z = ev[:, 2].mean() if who else 0
poly_head &= np.array([not (_uv[p.loop_start:p.loop_start + p.loop_total, 0].mean() < .6 and mix[list(p.vertices), 2].mean() < eye_z - .085) for p in me.polygons]); print('HEADPOLYS', poly_head.sum())
def split(sel_poly):
    """bmesh copy with only selected polys"""
    kv = np.zeros(len(mix), bool)
    for p, s in zip(polys, sel_poly):
        if s and all(keep[i] for i in p): kv[list(p)] = True
    return kv
def only_polys(o, sel):  # drop polygons that slipped in because all their verts were kept by neighbours
    pass
hv, bv = split(poly_head), split(~poly_head)
if who == 'adrian':   # everything the shirt, trousers and shoes hide would only poke through them
    hands = wsum(['mixamorig:%sHand%s' % (a, f) for a in ('Left', 'Right') for f in [''] + [g + str(i) for g in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky') for i in (1, 2, 3)]])
    fore = wsum(['mixamorig:LeftForeArm', 'mixamorig:RightForeArm']); nz = mix[wn > 0.5][:, 2].min()
    wrist = np.abs(mix[hands > 0.5][:, 0]).min()
    bv &= (hands > 0.02) | ((fore > 0.5) & (np.abs(mix[:, 0]) > wrist - 0.06)) | ((mix[:, 2] > nz - 0.075) & (np.abs(mix[:, 0]) < 0.105))
if who == 'lauren':   # jacket sleeves and shoulders, and the dress below its neckline
    hands = wsum(['mixamorig:%sHand%s' % (a, f) for a in ('Left', 'Right') for f in [''] + [g + str(i) for g in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky') for i in (1, 2, 3)]]); fore = wsum(['mixamorig:LeftForeArm', 'mixamorig:RightForeArm']); wrist = np.abs(mix[hands > 0.5][:, 0]).min()
    bv &= (hands > 0.02) | ((fore > 0.5) & (np.abs(mix[:, 0]) > wrist - 0.055)) | ((mix[:, 2] < .80) & (mix[:, 2] > .345)) | ((mix[:, 2] > 1.12) & (np.abs(mix[:, 0]) < 0.115))
head = rebuild(b, hv, deltas, nrm, 'head'); body = rebuild(b, bv, {}, nrm, 'body')
# remove body polys that are fully head polys
def drop(o, kept, want_head):
    idx = np.where(kept)[0]; remap = {int(v): i for i, v in enumerate(idx)}
    keys = {tuple(sorted(remap[i] for i in p)) for p, s in zip(polys, poly_head) if s != want_head and all(kept[i] for i in p)}
    if not keys: return
    bm = bmesh.new(); bm.from_mesh(o.data)
    dead = [f for f in bm.faces if tuple(sorted(v.index for v in f.verts)) in keys]
    bmesh.ops.delete(bm, geom=dead, context='FACES_ONLY'); bm.to_mesh(o.data); bm.free()
drop(head, hv, True); drop(body, bv, False)

final = {'head': head, 'body': body}; zipd = None
if 'jacket' in parts:
    import outfit
    for k in ('top', 'jacket', 'shoes'): bake(parts[k])
    zipd = outfit.jacket(parts['jacket'], parts['top'], .895); outfit.boots(parts['shoes'], rig, .418)
for k, ob in parts.items():
    m, d, kp, n = bake(ob)
    if k in ('hair', 'top', 'bottom', 'shoes', 'eyes', 'jacket'): d = {}
    final[k] = rebuild(ob, kp, d, n, k)
for o in [b] + list(parts.values()): bpy.data.objects.remove(o, do_unlink=True)

# --- textures ---------------------------------------------------------------
def tex_of(kind, name, key):
    d = os.path.join(UD, kind, name)
    for f in os.listdir(d):
        if f.endswith('.mhmat'):
            for line in open(os.path.join(d, f), errors='ignore'):
                s = line.split()
                if len(s) >= 2 and s[0].lower() == key.lower():
                    p = os.path.join(d, ' '.join(s[1:]))
                    if os.path.exists(p): return p
    return None

def crop_uv(o, img, size, pad=0.01):
    """Crop the texture to this mesh's UV bounds (keeping full source resolution) and remap UVs."""
    uv = o.data.uv_layers.active.data; a = np.empty(len(uv) * 2, np.float32); uv.foreach_get('uv', a); a = a.reshape(-1, 2)
    lo, hi = np.clip(a.min(0) - pad, 0, 1), np.clip(a.max(0) + pad, 0, 1)
    a = (a - lo) / (hi - lo); uv.foreach_set('uv', a.ravel())
    W, H = img.size; c = img.crop((int(lo[0]*W), int((1-hi[1])*H), int(hi[0]*W), int((1-lo[1])*H)))
    print('CROP', o.name, lo, hi, c.size)
    s = min(size, max(c.size)); return c.resize((s, s) if abs(c.size[0]-c.size[1]) < 200 else (max(64, int(c.size[0]*s/max(c.size))), max(64, int(c.size[1]*s/max(c.size)))), Image.LANCZOS)

def set_mat(o, nm, img=None, alpha=False, normal=None):
    o.data.materials.clear(); m = bpy.data.materials.new(nm); m.use_nodes = True; nt = m.node_tree; bs = nt.nodes['Principled BSDF']; o.data.materials.append(m)
    for p in o.data.polygons: p.material_index = 0; p.use_smooth = True
    if img is not None:
        f = os.path.join(TMP, nm + ('.png' if alpha else '.jpg')); img.save(f, **({} if alpha else dict(quality=90)))
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f); nt.links.new(t.outputs['Color'], bs.inputs['Base Color'])
        if alpha: nt.links.new(t.outputs['Alpha'], bs.inputs['Alpha']); m.blend_method = 'CLIP'
    if normal is not None:
        f = os.path.join(TMP, nm + '_n.jpg'); normal.convert('RGB').save(f, quality=88)
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f); t.image.colorspace_settings.name = 'Non-Color'
        n = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t.outputs['Color'], n.inputs['Color']); nt.links.new(n.outputs['Normal'], bs.inputs['Normal'])

def crop_head(o, img):
    # The face island sits in x>0.625 of the MakeHuman sheet; eye-socket interiors sit far left, so park those on the mouth interior.
    uv = o.data.uv_layers.active.data; a = np.empty(len(uv) * 2, np.float32); uv.foreach_get('uv', a); a = a.reshape(-1, 2)
    far = a[:, 0] < 0.6; a[far] = a[far] * 0.05 + np.array([0.80, 0.045]); x0, y1 = 0.625, 0.83   # y1 in V (from bottom)
    neck = a[:, 1] > y1; a[neck, 1] = y1 - 0.002
    a[:, 0] = np.clip((a[:, 0] - x0) / (1 - x0), 0, 1); a[:, 1] = a[:, 1] / y1; uv.foreach_set('uv', a.ravel())
    W, H = img.size; c = img.crop((int(x0*W), int((1-y1)*H), W, H)); print('HEADCROP', c.size)
    c = c.resize((1024, 2048), Image.LANCZOS); return c.filter(ImageFilter.UnsharpMask(1.6, 60, 1))

sk = Image.open(tex_of('skins', P['skin'], 'diffuseTexture')).convert('RGB'); print('SKIN', sk.size)
set_mat(final['head'], 'head', crop_head(final['head'], sk)); set_mat(final['body'], 'body', sk.resize((1024, 1024), Image.LANCZOS))
set_mat(final['eyes'], 'eyes', Image.open(os.path.join(UD, 'eyes/materials', P['eyes'] + '_eye.png')).convert('RGB').resize((1024, 1024), Image.LANCZOS))
for k, kind, nm in (('brows','eyebrows',P['brows']), ('lashes','eyelashes',P['lashes']), ('hair','hair',P['hair'])):
    if not tex_of(kind, nm, 'diffuseTexture'):
        set_mat(final[k], k); continue
    im = Image.open(tex_of(kind, nm, 'diffuseTexture')).convert('RGBA'); s = min(2048 if k == 'hair' else 512, max(im.size))
    nn = tex_of(kind, nm, 'normalmapTexture')
    set_mat(final[k], k, im.resize((s, s), Image.LANCZOS), True, Image.open(nn).resize((1024, 1024), Image.LANCZOS) if nn and k == 'hair' else None)
set_mat(final['teeth'], 'teeth', Image.open(tex_of('teeth', 'teeth_base', 'diffuseTexture')).convert('RGB').resize((512, 512))); set_mat(final['tongue'], 'tongue', Image.open(tex_of('tongue', 'tongue01', 'diffuseTexture')).convert('RGB').resize((256, 256)))
for k, c in zip(P['keys'], P['clothes']):
    if k == 'jacket' or (k == 'shoes' and who == 'lauren'): set_mat(final[k], k); continue
    im = Image.open(tex_of('clothes', c, 'diffuseTexture')).convert('RGB'); s = min(1024 if k != 'top' else 2048, max(im.size)); nn = tex_of('clothes', c, 'normalmapTexture')
    print('CLOTH', c, im.size, nn and Image.open(nn).size)
    set_mat(final[k], k, im.resize((s, s), Image.LANCZOS), False, Image.open(nn).resize((s, s), Image.LANCZOS) if nn else None)

# --- ambient occlusion per vertex, cast against the whole dressed figure -----------
from mathutils.bvhtree import BVHTree
_v, _f = [], []
for k, o in final.items():
    if k in ('brows', 'lashes'): continue
    n0 = len(_v); _v += [o.matrix_world @ v.co for v in o.data.vertices]; _f += [[n0 + i for i in p.vertices] for p in o.data.polygons]
_t = BVHTree.FromPolygons(_v, _f); _r = np.random.default_rng(3); _d = _r.normal(size=(72, 3)); _d /= np.linalg.norm(_d, axis=1, keepdims=True)
for k, o in final.items():
    if k in ('brows', 'lashes', 'eyes'): continue
    m3 = o.matrix_world.to_3x3(); ao = np.ones(len(o.data.vertices), np.float32); reach = .5 if k in ('top', 'bottom', 'body', 'shoes', 'jacket') else .35
    for v in o.data.vertices:
        c = o.matrix_world @ v.co; n = (m3 @ v.normal).normalized(); N = np.array(n); w = _d @ N; q = c + n * .0012; hit = tot = 0.
        for d, x in zip(_d, w):
            if x <= .04: continue
            tot += x; h = _t.ray_cast(q, d, reach)
            if h[0] is not None: hit += x * (1 - (h[3] / reach) ** 1.5 * .8)
        ao[v.index] = 1 - hit / max(tot, 1e-6)
    ca = o.data.color_attributes.new('COLOR_0', 'BYTE_COLOR', 'POINT') if 'COLOR_0' not in o.data.color_attributes else o.data.color_attributes['COLOR_0']; ca.data.foreach_set('color', np.stack([ao, np.clip(zipd / .1, 0, 1).astype(np.float32) if k == 'jacket' else ao, ao, np.ones_like(ao)], 1).ravel()); o.data.color_attributes.active_color = ca; o.data.color_attributes.render_color_index = 0; print('AO', k, ao.min().round(2), ao.mean().round(2))

for bn in rig.data.bones: bn.name = bn.name.replace('mixamorig:', '')
rig.name = who
for k, o in final.items():
    o.parent = rig
    for m in list(o.modifiers): o.modifiers.remove(m)
    md = o.modifiers.new('Armature', 'ARMATURE'); md.object = rig
    valid = {x.name for x in rig.data.bones}
    for g in list(o.vertex_groups):
        if g.name.replace('mixamorig:', '') in valid: g.name = g.name.replace('mixamorig:', '')
        else: o.vertex_groups.remove(g)
    print('MESH', k, len(o.data.vertices), len(o.data.polygons), len(o.data.shape_keys.key_blocks) - 1 if o.data.shape_keys else 0)
bpy.ops.object.select_all(action='DESELECT')
for o in [rig] + list(final.values()): o.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, use_selection=True, export_format='GLB', export_yup=True, export_morph=True, export_morph_normal=True, export_try_sparse_sk=True,
    export_animations=False, export_skins=True, export_influence_nb=4, export_all_influences=False, export_image_format='WEBP', export_image_quality=88, export_apply=False, export_tangents=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True)
print('DONE', os.path.getsize(out) / 1e6)
