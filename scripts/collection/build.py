"""
Builds public/collection/*.glb from the institutions' own open-access scans.

    python -I scripts/collection/build.py --work /path/to/scratch [--only id,id] [--step fetch|models|sheet|all]

Needs (none of it in package.json, none of it shipped):
  * Blender as a module:  pip install bpy          (tested with 5.3.1, Python 3.13)
  * pip install xatlas numpy pillow                (add the folder with --pylib if installed elsewhere)
  * for the four Smithsonian scans, a folder with  npm i @gltf-transform/core @gltf-transform/extensions draco3dgltf
    passed as --node-modules

For each object: import the scan, turn it upright facing +Z (glTF), scale it to the size in the institution's record,
weld, decimate, unwrap with xatlas, bake colour (and normals / metal-roughness) from the full-resolution scan to one
WebP atlas, and write a plain GLB (float attributes, one mesh, one material, EXT_texture_webp).
Flat works and the catalogue text are handled by flats.py and src/data/collection.ts.
"""
import argparse, io, json, math, os, struct, subprocess, sys, time

ap = argparse.ArgumentParser()
ap.add_argument('--work', required=True)
ap.add_argument('--only', default='')
ap.add_argument('--step', default='all')
ap.add_argument('--pylib', default='')
ap.add_argument('--node-modules', default='')
ap.add_argument('--out', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'collection'))
A = ap.parse_args()
if A.pylib:
    sys.path.insert(0, os.path.abspath(A.pylib))
WORK, OUT = os.path.abspath(A.work), os.path.abspath(A.out)

OBJAVERSE = 'https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/%s.glb'  # CC0 uploads by the museums themselves
SI = 'https://3d-api.si.edu/content/document/3d_package:%s/%s.glb'

# az  – degrees: the scan's side that should face the visitor, as a turn about the vertical (0 = Blender -Y)
# rot – explicit 3x3 (rows = new X, Y, Z in Blender axes) for scans that are not stored upright
# fit – (axis, metres): make this bounding-box axis exactly that long;  scale – plain factor to metres
# tris / tex – budget;  nrm – bake a normal map;  mr – bake metal-roughness;  rough/metal – constants otherwise
UP_IS_MINUS_Y = [[1, 0, 0], [0, 0, 1], [0, -1, 0]]
OBJECTS = {
    # ---- atrium
    'mammoth': dict(src=[SI % ('341c96cd-f967-4540-8ed1-d3fc56d31f12', 'woolly-mammoth-150k-4096-high')], draco=True,
                    rot=UP_IS_MINUS_Y, scale=0.001, tris=40000, tex=2048, tint=True, rough=0.72),
    # ---- deep time
    'triceratops': dict(src=[SI % ('d8c623be-4ebc-11ea-b77f-2e728ce88125', 'Triceratops_20M-150k-4096-high')], draco=True,
                        rot=[[0, 0, -1], [1, 0, 0], [0, -1, 0]], scale=1, tris=40000, tex=2048, rough=0.7, q=78, nq=76),
    'trex-skull': dict(src=[OBJAVERSE % '000-092/cf48487de55d454b8adc92dce2840a0d'], az=0, fit=('y', 1.35), tris=30000, tex=2048,
                       rough=0.75, double=True, drop=0.004),
    'trilobite': dict(src=[OBJAVERSE % '000-022/c8660b8b14364e1d9ff19372fd5fa052'],
                      rot=[[-0.1332, -0.9908, 0.0227], [0.0103, -0.0243, -0.9997], [0.991, -0.1329, 0.0135]], scale=0.0571, tris=12000, rough=0.9),
    'eurypterid': dict(src=[OBJAVERSE % '000-087/e77233952c8e4264b1b1603c2bc19a5b'],
                       rot=[[0.98, 0.062, 0.189], [-0.0692, 0.9971, 0.0317], [-0.1865, -0.0442, 0.9815]], scale=0.0945, tris=10000, rough=0.9),
    'ammonite': dict(src=[OBJAVERSE % '000-085/a478a7dd64cc43b4a542b1923c45e374'],
                     rot=[[-0.9665, 0.2493, -0.0613], [-0.2472, -0.9682, -0.0394], [-0.0692, -0.0229, 0.9973]], fit=('x', 0.12), tris=10000, rough=0.35),
    'fern': dict(src=[OBJAVERSE % '000-006/467b1faa231b40a9936a4458a51a5fea'],
                 rot=[[-0.0158, -0.2316, -0.9727], [0.0034, 0.9728, -0.2317], [0.9999, -0.0069, -0.0146]], fit=('z', 0.165), tris=8000, rough=0.85),
    # ---- first peoples
    'handaxe': dict(src=[OBJAVERSE % '000-153/06309df47b73468a8cd2500b236e80ee'],
                    rot=[[-0.015, -0.0099, -0.9998], [-0.0035, -0.9999, 0.01], [-0.9999, 0.0036, 0.015]], fit=('z', 0.167), tris=8000, rough=0.45),
    'clovis-point': dict(src=[OBJAVERSE % '000-028/f5a48834fc66497ebc416ef94ec2eeeb'],
                         rot=[[-1.0, -0.002, -0.0024], [0.002, -0.9999, 0.0121], [-0.0024, 0.0121, 0.9999]], fit=('z', 0.0845), tris=8000, rough=0.7),
    'cave-bear-skull': dict(src=[OBJAVERSE % '000-037/637c3670291947e8b95669af9020b364'], az=0, fit=('x', 0.44), tris=15000, rough=0.65, double=True),
    'oblazowa-boomerang': dict(src=[OBJAVERSE % '000-124/07c2843a8e1645fe96901db9fdfe49fb'],
                               rot=[[0.0021, 0.0081, 1.0], [-0.9991, -0.043, 0.0025], [0.043, -0.999, 0.0081]], scale=0.001, tris=10000, rough=0.4),
    'maszycka-sceptre': dict(src=[OBJAVERSE % '000-133/63e1de253d2a43e981c94ae4fb146f8e'],
                             rot=[[-0.0228, 0.063, 0.9978], [-0.1955, -0.979, 0.0573], [0.9804, -0.1938, 0.0346]], fit=('x', 0.298), tris=10000, rough=0.7, recalc=True),
    'bronocice-pot': dict(src=[OBJAVERSE % '000-067/d4a39f66551644ae99ac743d53eccc19'], az=205, fit=('z', 0.103), tris=12000, rough=0.85),
    'dogu': dict(src=[OBJAVERSE % '000-117/6ebf8880ce7349798f9c1a983a3bdf3c'], az=0, scale=1, tris=15000, rough=0.7),
    # ---- ancient world
    'amenhotep-iii': dict(src=[OBJAVERSE % '000-096/ff3dd192a81944a0a93a54beb8a7a27f'], az=180, fit=('z', 0.391), tris=15000, rough=0.5),
    'nimrud-relief': dict(src=[OBJAVERSE % '000-097/e059aaa709694929abcd87c2411c1a06'], az=270, fit=('z', 2.299), tris=30000, tex=2048, rough=0.75),
    'cylinder-seal': dict(src=[OBJAVERSE % '000-049/bb5cd29ea64141c09ad62d6bb79fecdd'], az=95, fit=('z', 0.04), tris=10000, rough=0.35),
    'fangyi': dict(src=[SI % ('d8c62f94-4ebc-11ea-b77f-2e728ce88125', 'f1930_54-part_01-smartscan-fixed-textured-150k-4096-high'),
                        SI % ('d8c62f94-4ebc-11ea-b77f-2e728ce88125', 'f1930_54-part_02-smartscan-fixed-textured-150k-4096-high')], draco=True,
                   az=90, scale=0.001, tris=30000, tex=2048, rough=0.6, metal=0.15),
    'neck-amphora': dict(src=[OBJAVERSE % '000-145/0bb2525bdd734bf69d5a7b2b051928ad'], az=180, fit=('z', 0.398), tris=12000, rough=0.38),
    'doryphoros': dict(src=[OBJAVERSE % '000-139/8a54983061b74de4bf8b7ca2aca25990'], az=0, fit=('z', 1.981), tris=25000, tex=2048, rough=0.6, double=True),
    'nasca-bird': dict(src=[OBJAVERSE % '000-131/52f6f8d86c4c4da5b829186f7075ef73'], az=20, fit=('z', 0.1905), tris=12000, rough=0.35),
    # ---- medieval and early modern
    'cosmic-buddha': dict(src=[SI % ('d8c62be8-4ebc-11ea-b77f-2e728ce88125', 'cosmic-buddha-laser-scan-150k-4096-high')], draco=True,
                          az=135, scale=0.001, tris=30000, tex=2048, rough=0.7),
    'nataraja': dict(src=[OBJAVERSE % '000-024/6862a3c673d4434a8dc39ced2a5b5720'], az=0, fit=('z', 1.13), tris=35000, tex=2048, rough=0.5, metal=0.35),
    'astrolabe': dict(src=[OBJAVERSE % '000-090/530bd21edcdf4c4695cc4c8af856d6bf'], az=0, fit=('x', 0.25), tris=15000, mr=True),
    'kashan-ram': dict(src=[OBJAVERSE % '000-134/105cf696f6c44dc88a7b6f579e9cf9fe'], az=0, fit=('z', 0.1778), tris=14000, rough=0.25),
    'sallet': dict(src=[OBJAVERSE % '000-021/c1d459a7014442889b1729460b0e4228'], az=0, fit=('z', 0.265), tris=14000, mr=True, double=True),
    'chalchiuhtlicue': dict(src=[OBJAVERSE % '000-143/cc716337f8804046a55da0383820ba82'], az=0, fit=('z', 0.5842), tris=14000, rough=0.85),
    'microscope': dict(src=[OBJAVERSE % '000-132/dfb9849f5af049f6a945de6e7e0001d9'], az=180, fit=('z', 0.286), tris=15000, mr=True),
    'deity-earring': dict(src=[OBJAVERSE % '000-060/27834259e0c944af8647b9db1f1f851d'], az=0, fit=('z', 0.095), tris=15000, mr=True, q=78, nq=74),
    # ---- earth and sky
    'moon-rock': dict(src=[OBJAVERSE % '000-106/73c4fa8c048e46638f9f19d5b2785624'], az=0, scale=1, tris=15000, rough=0.95, q=76, nq=74),
    'mars-meteorite': dict(src=[OBJAVERSE % '000-062/fed05a58c22949568ba3648f64052f03'], az=0, scale=1, tris=10000, rough=0.9),
    'imilac-pallasite': dict(src=[OBJAVERSE % '000-128/ef00e0522790402f8184d0d26abf4fea'],
                             rot=[[0.3889, -0.0958, -0.9163], [0.8057, 0.5177, 0.2879], [0.4467, -0.8502, 0.2785]], fit=('x', 0.34), tris=12000, rough=0.55, metal=0.2),
    'banded-iron': dict(src=[OBJAVERSE % '000-038/d717a761393a4a61b6d00139f4f2b093'],
                        rot=[[0.578, 0.6389, 0.5076], [-0.4914, 0.7692, -0.4085], [-0.6514, -0.0133, 0.7586]], fit=('x', 0.6), tris=10000, rough=0.6),
    'celestial-globe': dict(src=[OBJAVERSE % '000-066/341fa8a777e94883841409438756f747'], az=0, fit=('x', 0.51), tris=24000, tex=2048, rough=0.45),
}


def fetch(oid):
    d = os.path.join(WORK, 'src', oid)
    os.makedirs(d, exist_ok=True)
    out = []
    for n, url in enumerate(OBJECTS[oid]['src']):
        raw = os.path.join(d, 'scan%s.glb' % (n + 1 if n else ''))
        if not os.path.exists(raw) or os.path.getsize(raw) == 0:
            subprocess.run(['curl', '-fsSL', '--retry', '3', '-o', raw, url], check=True)
        if OBJECTS[oid].get('draco'):
            dec = os.path.join(d, 'dec%s.glb' % (n + 1 if n else ''))
            if not os.path.exists(dec):
                subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'decode-draco.mjs'), A.node_modules, raw, dec], check=True)
            raw = dec
        out.append(raw)
    return out


def tidy(pos, nrm, tri):
    """In place: base centre exactly at the origin after decimation, and no zero-length normals (NaN in the shader)."""
    import numpy as np
    mn, mx = pos.min(0), pos.max(0)
    pos -= np.array([(mn[0] + mx[0]) / 2, mn[1], (mn[2] + mx[2]) / 2], np.float32)
    ln = np.linalg.norm(nrm, axis=1)
    bad = np.flatnonzero(~(ln > 0.5))
    for v in bad:
        t = tri[(tri == v).any(1)]
        n = np.cross(pos[t[:, 1]] - pos[t[:, 0]], pos[t[:, 2]] - pos[t[:, 0]])
        n = n[np.argmax(np.linalg.norm(n, axis=1))] if len(n) else np.zeros(3)
        k = np.linalg.norm(n)
        nrm[v] = n / k if k > 0 else (0, 1, 0)
    ok = np.ones(len(nrm), bool)
    ok[bad] = False
    nrm[ok] /= ln[ok, None]
    return len(bad)


def build(oid):
    import bpy, bmesh, numpy as np, xatlas
    from mathutils import Matrix
    from PIL import Image
    Image.MAX_IMAGE_PIXELS = None
    c = OBJECTS[oid]
    t0 = time.time()
    files = fetch(oid)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for f in files:
        bpy.ops.import_scene.gltf(filepath=f)
    highs = [o for o in bpy.data.objects if o.type == 'MESH']
    for o in highs:
        o.data.transform(o.matrix_world)
        o.parent = None
        o.matrix_world = Matrix()
        if c.get('recalc') and o.data.has_custom_normals:  # the file's vertex normals are scrambled
            for k in ('custom_normal', 'sharp_edge', 'sharp_face'):
                if k in o.data.attributes:
                    o.data.attributes.remove(o.data.attributes[k])
            o.data.update()
    for o in [o for o in bpy.data.objects if o.type != 'MESH']:
        bpy.data.objects.remove(o)

    def coords(o):
        a = np.empty(len(o.data.vertices) * 3, np.float32)
        o.data.vertices.foreach_get('co', a)
        return a.reshape(-1, 3)

    R = np.array(c['rot'], float) if 'rot' in c else np.eye(3)
    if 'az' in c:
        a = math.radians(-c['az'])
        R = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
    P = np.concatenate([coords(o) for o in highs]) @ R.T
    mn, mx = P.min(0), P.max(0)
    s = c['fit'][1] / (mx - mn)['xyz'.index(c['fit'][0])] if 'fit' in c else c['scale']
    off = -np.array([(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, mn[2]]) * s
    M = Matrix([[*(R[i] * s), off[i]] for i in range(3)] + [[0, 0, 0, 1]])
    for o in highs:
        o.data.transform(M)
    dims = (mx - mn) * s
    size = float(dims.max())

    # work at unit size so Blender's tolerances behave the same for a seal and a mammoth
    K = 1 / size
    for o in highs:
        o.data.transform(Matrix.Scale(K, 4))

    # --- low-poly mesh
    bm = bmesh.new()
    for o in highs:
        bm.from_mesh(o.data)
    while len(bm.loops.layers.uv):  # every source UV set must go, or the bake lands in the source layout
        bm.loops.layers.uv.remove(bm.loops.layers.uv[0])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5)
    if c.get('drop'):  # loose floating crumbs of photogrammetry
        seen, small = set(), []
        for f0 in bm.faces:
            if f0 in seen:
                continue
            stack, comp = [f0], []
            seen.add(f0)
            while stack:
                f = stack.pop()
                comp.append(f)
                for e in f.edges:
                    for g in e.link_faces:
                        if g not in seen:
                            seen.add(g)
                            stack.append(g)
            if len(comp) < c['drop'] * len(bm.faces):
                small += comp
        print('  dropping', len(small), 'loose faces')
        bmesh.ops.delete(bm, geom=small, context='FACES')
    me = bpy.data.meshes.new('low')
    bm.to_mesh(me)
    bm.free()
    me.materials.clear()
    low = bpy.data.objects.new(oid, me)
    bpy.context.scene.collection.objects.link(low)
    n0 = len(me.polygons)
    bpy.context.view_layer.objects.active = low
    if n0 > c['tris']:
        mod = low.modifiers.new('d', 'DECIMATE')
        mod.ratio = c['tris'] / n0
        mod.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier='d')
    bm = bmesh.new()
    bm.from_mesh(low.data)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(low.data)
    bm.free()
    me = low.data
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    F = np.empty(len(me.polygons) * 3, np.int32)
    me.polygons.foreach_get('vertices', F)
    F = F.reshape(-1, 3)
    V = coords(low)
    N = np.empty(len(V) * 3, np.float32)
    me.vertices.foreach_get('normal', N)
    N = N.reshape(-1, 3)

    # --- unwrap
    tex = c.get('tex', 1024)
    atlas = xatlas.Atlas()
    atlas.add_mesh(V, F.astype(np.uint32), N)
    co, po = xatlas.ChartOptions(), xatlas.PackOptions()
    co.max_iterations = 2
    po.resolution, po.padding, po.bilinear, po.bruteForce = tex, max(3, tex // 340), True, False
    atlas.generate(co, po)
    vmap, I, UV = atlas[0]
    if UV.max() > 1.001 or atlas.atlas_count > 1:
        po.resolution = 0
        atlas = xatlas.Atlas()
        atlas.add_mesh(V, F.astype(np.uint32), N)
        atlas.generate(co, po)
        vmap, I, UV = atlas[0]
    assert len(me.uv_layers) == 0
    uvl = me.uv_layers.new(name='uv')
    uvl.data.foreach_set('uv', UV[I.reshape(-1)].astype(np.float32).ravel())

    # --- bake
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 4
    sc.cycles.use_denoising = False
    sc.render.threads_mode, sc.render.threads = 'FIXED', 2
    sc.view_settings.view_transform = 'Standard'
    b = sc.render.bake
    b.use_selected_to_active, b.use_clear, b.margin = True, True, max(8, tex // 64)
    b.cage_extrusion, b.max_ray_distance = c.get('cage', 0.006), 0.0
    mat = bpy.data.materials.new(oid)
    mat.use_nodes = True
    nt = mat.node_tree
    target = nt.nodes.new('ShaderNodeTexImage')
    nt.nodes.active = target
    me.materials.append(mat)
    for o in bpy.data.objects:
        o.select_set(o in highs or o is low)
    bpy.context.view_layer.objects.active = low

    mats = {m for o in highs for m in o.data.materials if m}
    if any(len(o.data.materials) == 0 for o in highs):
        raise SystemExit(oid + ': part without material')

    def bake(kind, res, colour):
        img = bpy.data.images.new(kind, res, res, alpha=False, float_buffer=False, is_data=not colour)
        target.image = img
        bpy.ops.object.bake(type='NORMAL' if kind == 'normal' else 'EMIT')
        a = np.empty(res * res * 4, np.float32)
        img.pixels.foreach_get(a)
        bpy.data.images.remove(img)
        return (np.clip(a.reshape(res, res, 4)[::-1, :, :3], 0, 1) * 255 + 0.5).astype(np.uint8)

    saved = {}

    def principled(m):
        return next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)

    def emit(m, build_colour):
        t = m.node_tree
        out = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL')
        saved.setdefault(m.name, out.inputs['Surface'].links[0].from_socket)
        e = t.nodes.new('ShaderNodeEmission')
        build_colour(m, t, e.inputs['Color'])
        t.links.new(e.outputs[0], out.inputs['Surface'])

    def colour_of(m, t, sock):
        p = principled(m)
        if c.get('tint'):
            # the Smithsonian mammoth has geometry, normals and occlusion but no colour: bone tint, darker in the recesses
            occ = next(n for n in t.nodes if n.type == 'TEX_IMAGE' and n.image and n.image.colorspace_settings.name != 'sRGB'
                       and not any(l.to_node.type == 'NORMAL_MAP' for l in n.outputs[0].links))
            sep = t.nodes.new('ShaderNodeSeparateColor')
            t.links.new(occ.outputs[0], sep.inputs[0])
            noise = t.nodes.new('ShaderNodeTexNoise')
            noise.inputs['Scale'].default_value = 14
            noise.inputs['Detail'].default_value = 8
            tc = t.nodes.new('ShaderNodeTexCoord')
            t.links.new(tc.outputs['Object'], noise.inputs['Vector'])
            mul = t.nodes.new('ShaderNodeMath')
            mul.operation = 'MULTIPLY_ADD'
            t.links.new(noise.outputs[0], mul.inputs[0])
            mul.inputs[1].default_value = 0.5
            t.links.new(sep.outputs[0], mul.inputs[2])
            ramp = t.nodes.new('ShaderNodeValToRGB')
            r = ramp.color_ramp
            r.elements[0].position, r.elements[0].color = 0.25, (0.045, 0.026, 0.014, 1)
            r.elements[1].position, r.elements[1].color = 1.3 / 1.3, (0.42, 0.29, 0.17, 1)
            mid = r.elements.new(0.7)
            mid.color = (0.2, 0.125, 0.066, 1)
            sc_ = t.nodes.new('ShaderNodeMath')
            sc_.operation = 'MULTIPLY'
            sc_.inputs[1].default_value = 0.77
            t.links.new(mul.outputs[0], sc_.inputs[0])
            t.links.new(sc_.outputs[0], ramp.inputs[0])
            t.links.new(ramp.outputs[0], sock)
            return
        if p:
            i = p.inputs['Base Color']
            if i.links:
                t.links.new(i.links[0].from_socket, sock)
            else:
                sock.default_value = i.default_value
            return
        ti = next(n for n in t.nodes if n.type == 'TEX_IMAGE' and n.image)
        t.links.new(ti.outputs[0], sock)

    def mr_of(m, t, sock):
        p = principled(m)
        comb = t.nodes.new('ShaderNodeCombineColor')
        for name, ch in (('Roughness', 1), ('Metallic', 2)):
            i = p.inputs[name]
            if i.links:
                t.links.new(i.links[0].from_socket, comb.inputs[ch])
            else:
                comb.inputs[ch].default_value = i.default_value
        t.links.new(comb.outputs[0], sock)

    def restore():
        for m in mats:
            t = m.node_tree
            t.links.new(saved[m.name], next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL').inputs['Surface'])

    maps = {}
    if c.get('mr'):
        for m in mats:
            emit(m, mr_of)
        maps['mr'] = Image.fromarray(bake('mr', tex // 2, False))
        restore()
    for m in mats:
        emit(m, colour_of)
    up = 2 if tex <= 1024 else 1
    maps['colour'] = Image.fromarray(bake('colour', tex * up, True)).resize((tex, tex), Image.LANCZOS)
    restore()
    for m in mats:  # unlit materials have no shading normal to bake: give them a plain BSDF
        if not principled(m):
            t = m.node_tree
            d = t.nodes.new('ShaderNodeBsdfDiffuse')
            t.links.new(d.outputs[0], next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL').inputs['Surface'])
    sc.cycles.samples = 8
    maps['normal'] = Image.fromarray(bake('normal', tex, False))

    # --- write GLB. Blender (x, y, z-up) -> glTF (x, z, -y)
    def g(a):
        return np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1).astype(np.float32)

    pos, nrm = g(V[vmap]) * size, g(N[vmap])
    tidy(pos, nrm, I.reshape(-1, 3))
    uv = np.stack([UV[:, 0], 1 - UV[:, 1]], 1).astype(np.float32)
    idx = I.reshape(-1)
    idx = idx.astype(np.uint16 if len(pos) < 65535 else np.uint32)
    chunks, views = [], []

    def add(data, tgt=None):
        o = sum(len(x) for x in chunks)
        chunks.append(data + b'\0' * (-len(data) % 4))
        views.append({'buffer': 0, 'byteOffset': o, 'byteLength': len(data), **({'target': tgt} if tgt else {})})
        return len(views) - 1

    acc = [
        dict(bufferView=add(pos.tobytes(), 34962), componentType=5126, count=len(pos), type='VEC3', min=pos.min(0).tolist(), max=pos.max(0).tolist()),
        dict(bufferView=add(nrm.tobytes(), 34962), componentType=5126, count=len(pos), type='VEC3'),
        dict(bufferView=add(uv.tobytes(), 34962), componentType=5126, count=len(pos), type='VEC2'),
        dict(bufferView=add(idx.tobytes(), 34963), componentType=5123 if idx.dtype == np.uint16 else 5125, count=len(idx), type='SCALAR'),
    ]
    images = []

    def add_img(key, q):
        bio = io.BytesIO()
        maps[key].save(bio, 'WEBP', quality=q, method=6)
        images.append({'mimeType': 'image/webp', 'name': '%s-%s' % (oid, key), 'bufferView': add(bio.getvalue())})
        return len(images) - 1

    tx = [add_img('colour', c.get('q', 84)), add_img('normal', c.get('nq', 82))]
    pbr = {'baseColorTexture': {'index': 0}, 'metallicFactor': c.get('metal', 0.0), 'roughnessFactor': c.get('rough', 0.8)}
    if 'mr' in maps:
        tx.append(add_img('mr', 80))
        pbr.update(metallicRoughnessTexture={'index': 2}, metallicFactor=1.0, roughnessFactor=1.0)
    gl = {
        'asset': {'version': '2.0', 'generator': 'time-travel-museum scripts/collection/build.py', 'extras': {'source': c['src'], 'licence': 'see public/collection/CREDITS.md'}},
        'extensionsUsed': ['EXT_texture_webp'], 'extensionsRequired': ['EXT_texture_webp'],
        'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': oid}],
        'meshes': [{'name': oid, 'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2}, 'indices': 3, 'material': 0}]}],
        'materials': [{'name': oid, 'doubleSided': bool(c.get('double')), 'pbrMetallicRoughness': pbr, 'normalTexture': {'index': 1}}],
        'textures': [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': i}}} for i in tx],
        'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}],
        'images': images, 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': sum(len(x) for x in chunks)}],
    }
    js = json.dumps(gl, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    body = b''.join(chunks)
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, oid + '.glb'), 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(body)))
        f.write(struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(body), 0x004E4942) + body)
    kb = os.path.getsize(os.path.join(OUT, oid + '.glb')) / 1024
    print('BUILT %s w×h×d %.4f × %.4f × %.4f m, %d tris (from %d), %d verts, %d px, %.0f KB, %.0f s' % (
        oid, dims[0], dims[2], dims[1], len(idx) // 3, n0, len(pos), tex, kb, time.time() - t0), flush=True)
    stats_path = os.path.join(WORK, 'stats.json')
    stats = json.load(open(stats_path)) if os.path.exists(stats_path) else {}
    stats[oid] = dict(w=round(float(dims[0]), 4), h=round(float(dims[2]), 4), d=round(float(dims[1]), 4), tris=len(idx) // 3, kb=round(kb))
    json.dump(stats, open(stats_path, 'w'), indent=1)


def sheet(ids, name='sheet', res=300):
    """Contact sheet of the finished GLBs: front, three-quarter, back, seen as a visitor would."""
    import bpy, numpy as np
    from mathutils import Matrix, Vector
    from PIL import Image, ImageDraw
    d = os.path.join(WORK, 'check')
    os.makedirs(d, exist_ok=True)
    rows = []
    for oid in ids:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, oid + '.glb'))
        o = next(o for o in bpy.data.objects if o.type == 'MESH')
        V = np.array([o.matrix_world @ v.co for v in o.data.vertices])
        mn, mx = V.min(0), V.max(0)
        s = 1 / (mx - mn).max()
        o.matrix_world = Matrix.Scale(float(s), 4) @ o.matrix_world
        h = float((mx[2] - mn[2]) * s)
        sc = bpy.context.scene
        bpy.ops.mesh.primitive_plane_add(size=6)
        fl = bpy.data.materials.new('f')
        fl.diffuse_color = (0.3, 0.3, 0.3, 1)
        bpy.context.object.data.materials.append(fl)
        sc.render.engine, sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = 'CYCLES', 20, False, 3
        sc.render.threads_mode, sc.render.threads = 'FIXED', 2
        sc.render.resolution_x = sc.render.resolution_y = res
        sc.view_settings.view_transform = 'Standard'
        w = bpy.data.worlds.new('w')
        w.use_nodes = True
        bg = w.node_tree.nodes['Background']
        bg.inputs[0].default_value, bg.inputs[1].default_value = (0.8, 0.84, 0.9, 1), 0.6
        sc.world = w
        cam = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
        sc.collection.objects.link(cam)
        sc.camera = cam
        cam.data.type, cam.data.ortho_scale = 'ORTHO', 1.3
        sun = bpy.data.objects.new('l', bpy.data.lights.new('l', 'SUN'))
        sun.data.energy, sun.data.angle = 2.6, 0.1
        sun.rotation_euler = (0.75, 0.15, 0.5)
        sc.collection.objects.link(sun)
        ims = []
        for az, el in ((0, 6), (-40, 18), (180, 6), (0, 70)):
            a, e = math.radians(az), math.radians(el)
            z = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
            x = Vector((math.cos(a), math.sin(a), 0))
            m = Matrix((x, z.cross(x), z)).transposed().to_4x4()
            m.translation = z * 4 + Vector((0, 0, h / 2))
            cam.matrix_world = m
            sc.render.filepath = os.path.join(d, '_t.png')
            bpy.ops.render.render(write_still=True)
            ims.append(Image.open(sc.render.filepath).convert('RGB'))
        row = Image.new('RGB', (res * 4, res + 14), 'white')
        for k, im in enumerate(ims):
            row.paste(im, (k * res, 0))
        ImageDraw.Draw(row).text((4, res + 1), '%s   w %.3f  h %.3f  d %.3f m   %d tris' % (oid, *(mx - mn)[[0, 2, 1]], len(o.data.polygons)), fill='red')
        row.save(os.path.join(d, oid + '.png'))
        rows.append(row)
    for n in range(0, len(rows), 8):
        im = Image.new('RGB', (res * 4, (res + 14) * len(rows[n:n + 8])))
        for k, r in enumerate(rows[n:n + 8]):
            im.paste(r, (0, k * (res + 14)))
        im.save(os.path.join(d, '%s%d.jpg' % (name, n // 8)), quality=86)


ids = [i for i in A.only.split(',') if i] or list(OBJECTS)
if A.step in ('fetch', 'all'):
    for i in ids:
        fetch(i)
if A.step in ('models', 'all'):
    for i in ids:
        build(i)
if A.step in ('sheet', 'all'):
    sheet(ids)
