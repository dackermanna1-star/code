#!/usr/bin/env python3
"""Decimate the scanned props and bake undergrowth cards.  python bake_props.py <raw_dir> <out_dir> [mesh|cards]"""
import sys, os, json, math, gzip, glob
import numpy as np
from PIL import Image
from scipy import ndimage
import bpy, OpenEXR
from mathutils import Matrix
RAW, OUT = map(os.path.abspath, sys.argv[1:3]); MODE = sys.argv[3] if len(sys.argv) > 3 else 'both'
TMP = f'{OUT}/_tmp_{MODE}'; os.makedirs(TMP, exist_ok=True)

# model -> (texture layer, objects to take, triangle target each, kind)
MESH = [('rock_moss_set_01', 0, None, 900, 'rock'), ('rock_moss_set_02', 1, None, 900, 'rock'), ('boulder_01', 2, None, 2600, 'boulder'),
        ('tree_stump_01', 3, None, 1900, 'stump'), ('dead_tree_trunk', 4, None, 2600, 'log'), ('dead_tree_trunk_02', 5, None, 2600, 'log'),
        ('dry_branches_medium_01', 6, None, 700, 'branch'), ('fern_02', 7, None, 1500, 'fern')]


def load(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=f'{RAW}/models/{name}/{name}.gltf')
    al = glob.glob(f'{RAW}/models/{name}/textures/*_alpha_*')
    if al:
        for m in bpy.data.materials:
            b = [n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED']
            if b:
                t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(al[0]); t.image.colorspace_settings.name = 'Non-Color'
                for l in list(b[0].inputs['Alpha'].links): m.node_tree.links.remove(l)
                m.node_tree.links.new(t.outputs['Color'], b[0].inputs['Alpha'])
    return [o for o in bpy.context.scene.objects if o.type == 'MESH']


def extract(o, target):
    dg = bpy.context.evaluated_depsgraph_get(); me0 = o.data; me0.calc_loop_triangles(); nt = len(me0.loop_triangles)
    if nt > target * 1.05:
        w = o.modifiers.new('w', 'WELD'); w.merge_threshold = 1e-5
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = target / nt; m.use_collapse_triangulate = True; dg.update()
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = ev.to_mesh(); me.calc_loop_triangles(); W = np.array(o.matrix_world)
    nl = len(me.loops); vi = np.empty(nl, int); me.loops.foreach_get('vertex_index', vi); co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    nn = np.empty(nl * 3); me.corner_normals.foreach_get('vector', nn); nn = nn.reshape(-1, 3); uv = np.empty(nl * 2); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    tri = np.empty(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('loops', tri)
    P = (W[:3, :3] @ co[vi].T).T; N = (W[:3, :3] @ nn.T).T; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    P, N = P[:, [0, 2, 1]] * [1, 1, -1], N[:, [0, 2, 1]] * [1, 1, -1]   # to y-up
    key = np.concatenate([np.round(P, 4), np.round(N, 1), np.round(uv, 4)], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
    return P[first], N[first], uv[first], inv[tri]


def meshes():
    blob, meta = bytearray(), []
    for name, layer, _, target, kind in MESH:
        for o in sorted(load(name), key=lambda o: o.name):
            p, n, uv, idx = extract(o, target); lo, hi = p.min(0), p.max(0); c = (lo + hi) / 2
            p = p - [c[0], lo[1], c[2]]; lo, hi = p.min(0), p.max(0); uv = uv.copy(); uv[:, 1] = 1 - uv[:, 1]
            um = uv.min(0); uv -= np.floor(um); uvm = max(1., uv.max())
            st = [((p - lo) / (hi - lo) * 65535 + .5).astype('<u2'), (uv / uvm * 65535 + .5).astype('<u2'), np.round(np.concatenate([n, np.zeros((len(n), 1))], 1) * 127).astype('i1'), idx.astype('<u2')]
            off = []
            for s in st:
                while len(blob) % 4: blob.append(0)
                off.append(len(blob)); blob += s.tobytes()
            meta.append(dict(name=o.name, kind=kind, layer=layer, nv=len(p), ni=int(idx.size), off=off, lo=lo.round(4).tolist(), hi=hi.round(4).tolist(), uv=round(float(uvm), 5)))
            print(kind, o.name, 'v', len(p), 't', idx.size // 3, 'size', (hi - lo).round(2), flush=True)
    open(f'{OUT}/props.bin', 'wb').write(gzip.compress(bytes(blob), 9)); json.dump(meta, open(f'{OUT}/props.json', 'w'), separators=(',', ':'))


CELL = 512
CARDS = [('grass_medium_01', 'tall_a'), ('grass_medium_01', 'tall_b'), ('grass_medium_01', 'tall_c'), ('grass_medium_01', 'large_b'),
         ('fern_02', '02_a'), ('fern_02', '02_b'), ('nettle_plant', 'tall_a'), ('nettle_plant', 'medium_a'),
         ('flower_ursinia', 'ursinia_a'), ('flower_ursinia', 'ursinia_c'), ('dandelion_01', '01_a'), ('dandelion_01', '01_c'),
         ('weed_plant_02', '02_a'), ('weed_plant_02', '02_c'), ('grass_medium_01', 'mid_a'), ('grass_medium_01', 'large_a')]


def srgb(x): x = np.clip(x, 0, 1); return np.where(x < .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)


def cards():
    C = np.zeros((CELL * 4, CELL * 4, 4), np.float32); Nn = np.zeros((CELL * 4, CELL * 4, 3), np.float32); meta = []
    for q, (name, key) in enumerate(CARDS):
        obs = load(name); s = bpy.context.scene; ob = [o for o in obs if key in o.name][0]
        for o in obs:
            if o is not ob: bpy.data.objects.remove(o)
        s.render.engine = 'CYCLES'; s.cycles.samples = 40; s.cycles.use_denoising = False; s.cycles.max_bounces = 2; s.cycles.transparent_max_bounces = 48
        s.render.resolution_x = s.render.resolution_y = CELL; s.render.film_transparent = True; vl = s.view_layers[0]
        vl.use_pass_diffuse_color = vl.use_pass_normal = vl.use_pass_ambient_occlusion = True
        w = bpy.data.worlds.new('w'); s.world = w; w.light_settings.distance = .35
        # plain diffuse so that the colour pass is the albedo
        for m in bpy.data.materials:
            for nd in m.node_tree.nodes:
                if nd.type == 'BSDF_PRINCIPLED':
                    for k in ('Metallic', 'Transmission Weight', 'Coat Weight', 'Sheen Weight'):
                        for l in list(nd.inputs[k].links): m.node_tree.links.remove(l)
                        nd.inputs[k].default_value = 0
        bpy.context.view_layer.update(); M = np.array(ob.matrix_world); v = np.array([M[:3, :3] @ np.array(x.co) + M[:3, 3] for x in ob.data.vertices])
        lo, hi = v.min(0), v.max(0); W = max(hi[0] - lo[0], hi[2] - max(lo[2], M[2, 3] - .01)) * 1.02; z0 = max(lo[2], M[2, 3] - .01)
        cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = W; co = bpy.data.objects.new('c', cam); s.collection.objects.link(co); s.camera = co
        co.location = ((lo[0] + hi[0]) / 2, lo[1] - 3, z0 + W / 2); co.rotation_euler = (math.pi / 2, 0, 0)
        im = s.render.image_settings; im.media_type = 'MULTI_LAYER_IMAGE'; im.file_format = 'OPEN_EXR_MULTILAYER'; im.color_depth = '32'; im.use_exr_interleave = True
        s.render.filepath = f'{TMP}/r.exr'; bpy.ops.render.render(write_still=True)
        ch = OpenEXR.File(f'{TMP}/r.exr', separate_channels=True).channels(); g = lambda k: ch['ViewLayer.' + k].pixels.astype(np.float32)
        a = g('Combined.A'); alb = np.stack([g('Diffuse Color.' + c) for c in 'RGB'], -1); nor = np.stack([g('Normal.X'), g('Normal.Z'), -g('Normal.Y')], -1); ao = g('Ambient Occlusion.R')
        nor /= np.maximum(np.linalg.norm(nor, axis=-1, keepdims=True), 1e-4); nor = np.where(nor[..., 2:] < 0, nor * [1, 1, -1], nor)
        m = a > .3; ix = ndimage.distance_transform_edt(~m, return_distances=False, return_indices=True); alb, nor, ao = alb[ix[0], ix[1]], nor[ix[0], ix[1]], np.clip(ao, 0, 1)[ix[0], ix[1]]
        r, c = divmod(q, 4); sl = np.s_[r * CELL:(r + 1) * CELL, c * CELL:(c + 1) * CELL]; C[sl][..., :3] = srgb(alb); C[sl][..., 3] = a; Nn[sl][..., 0] = nor[..., 0] * .5 + .5; Nn[sl][..., 1] = nor[..., 1] * .5 + .5; Nn[sl][..., 2] = ao
        meta.append(dict(name=ob.name, size=round(float(W), 3))); print('card', ob.name, 'size %.2f' % W, 'cov %.2f' % m.mean(), 'alb', alb[a > .8].mean(0) if (a > .8).any() else None, flush=True)
    Image.fromarray((np.clip(C, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA').save(f'{OUT}/under_c.png'); Image.fromarray((np.clip(Nn, 0, 1) * 255 + .5).astype(np.uint8), 'RGB').save(f'{OUT}/under_n.png'); json.dump(meta, open(f'{OUT}/under.json', 'w'))


if MODE in ('mesh', 'both'): meshes()
if MODE in ('cards', 'both'): cards()
