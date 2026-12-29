"""Light the apartment once, offline. Stages share a .blend so each can be re-run on its own.
   python bake.py prep|A|B|V|env <workdir> [samples]
A: the shell (walls, floors), B: low-poly furniture  -> lightmaps
V: dense models, doors, and light probes             -> irradiance per vertex
The two KEY ceiling lights are real-time in the game, so only their bounce is baked."""
import sys, os
import bpy
stage, WD = sys.argv[1], os.path.abspath(sys.argv[2]); os.makedirs(WD + '/bake', exist_ok=True); BL = WD + '/bake/apt.blend'
FINE = ('modern_arm_chair', 'mid_century', 'dining_chair', 'stool', 'mantel_clock', 'CAMERA', 'PARENTS', 'WEDDING', 'potted_plant', 'side_table_tall', 'brass', 'vintage', 'bottle', 'wall_clock', 'ornate', 'SUITCASE')   # evenly tessellated
RES = {'A': 2048, 'B': 2048}
def sel(obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]

def prep():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    from apartment import build, Matrix, Vector, bmesh, np, MATS, mat
    from PIL import Image, ImageDraw
    sc = build(); bpy.context.view_layer.update()
    # moving parts wait in their resting places while the light is measured
    for o in list(sc.objects):
        if o.get('move') == 'frontdoor': o.matrix_basis = Matrix.Translation((4.954, -3.665, 0)) @ o.matrix_basis
        if o.get('move') == 'record': o.matrix_basis = Matrix.Translation((1.58, 5.10, .785))
    # dense scans take light per vertex; anything with big flat faces needs a lightmap
    for o in sc.objects:
        if o.type != 'MESH' or not o.get('ph') or o['bake'] == 'N': continue
        s = o.matrix_world.to_scale()[0]; me = o.data; L = np.array([max((me.vertices[a].co - me.vertices[b].co).length for a, b in p.edge_keys) for p in me.polygons]) * s; A = np.array([p.area for p in me.polygons]); i = np.argsort(L)
        big = L[i][np.searchsorted(np.cumsum(A[i]), A.sum() * .93)]; o['bake'] = 'V' if big < .075 or o.name.startswith(FINE) else 'B'
        print('GROUP', o['bake'], o.name[:40], round(float(big), 3), len(me.vertices))
    # probes: tiny spheres that record irradiance from every side
    pts = []
    def grid(x0, x1, y0, y1, nx, ny, zone):
        for z in (.95, 1.6):
            for i in range(nx):
                for j in range(ny): pts.append((x0 + (x1 - x0) * (i + .5) / nx, y0 + (y1 - y0) * (j + .5) / ny, z, zone))
    G = [(0, 6.2, 0, 5.4, 8, 7, 0), (6.2, 10.6, 0, 5.4, 6, 7, 1), (4.6, 6.2, -3.6, 0, 2, 5, 2), (3.2, 7.6, -6.0, -3.72, 5, 3, 3)]
    for g in G: grid(*g)
    bm = bmesh.new()
    for p in pts: bmesh.ops.create_icosphere(bm, subdivisions=2, radius=.012, matrix=Matrix.Translation(p[:3]))
    me = bpy.data.meshes.new('PROBES'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('PROBES', me); sc.collection.objects.link(o); me.materials.append(mat('probe', (.5, .5, .5))); o['bake'] = 'P'
    import json; json.dump({'grids': G, 'n': len(pts), 'verts': len(me.vertices) // len(pts)}, open(WD + '/bake/probes.json', 'w'))
    # second UV set, then merge each lightmapped group into one object
    for o in sc.objects:
        if o.type == 'MESH':
            if 'UVMap' not in o.data.uv_layers: o.data.uv_layers.new(name='UVMap')
            for l in [l.name for l in o.data.uv_layers if l.name != 'UVMap']: o.data.uv_layers.remove(o.data.uv_layers[l])
    for g in 'AB':
        obs = [o for o in sc.objects if o.type == 'MESH' and o['bake'] == g]; sel(obs); bpy.ops.object.join(); j = bpy.context.object; j.name = 'LM_' + g; bpy.ops.object.transform_apply()
        lm = j.data.uv_layers.new(name='LM'); j.data.uv_layers.active = lm; j.data.uv_layers['UVMap'].active_render = True
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math_rad(60), island_margin=0, area_weight=0, correct_aspect=True, scale_to_bounds=False); bpy.ops.uv.average_islands_scale()
        bpy.ops.uv.pack_islands(rotate=True, rotate_method='AXIS_ALIGNED', scale=True, margin_method='FRACTION', margin=.0016 if g == 'A' else .0011, shape_method='CONCAVE' if g == 'A' else 'AABB')
        bpy.ops.object.mode_set(mode='OBJECT')
        uv = np.empty(len(j.data.loops) * 2, np.float32); j.data.uv_layers['LM'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); im = Image.new('L', (1024, 1024)); d = ImageDraw.Draw(im); ua = 0.
        for p in j.data.polygons:
            q = uv[p.loop_start:p.loop_start + p.loop_total]; d.polygon([tuple(c * 1024) for c in q], fill=255); x, y = q[:, 0], q[:, 1]; ua += abs(np.dot(x, np.roll(y, 1)) - np.dot(y, np.roll(x, 1))) / 2
        im.save(f'{WD}/bake/uv_{g}.png'); area = sum(p.area for p in j.data.polygons); print('ATLAS', g, len(j.data.polygons), 'area', round(area, 1), 'fill', round(ua, 3), 'px/m', round((ua / area) ** .5 * RES[g]), 'range', uv.min(), uv.max())
    obs = [o for o in sc.objects if o.type == 'MESH' and o['bake'] == 'V']; print('V verts', sum(len(o.data.vertices) for o in obs), 'loops', sum(len(o.data.loops) for o in obs))
    bpy.ops.wm.save_as_mainfile(filepath=BL)
def math_rad(d): return d * 3.14159265 / 180

def common(samples):
    bpy.ops.wm.open_mainfile(filepath=BL); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = samples; c.use_denoising = False; c.use_adaptive_sampling = False; c.max_bounces = 7; c.diffuse_bounces = 7; c.sample_clamp_indirect = 8; c.caustics_reflective = False; c.caustics_refractive = False; sc.render.use_persistent_data = True
    if not sc.world: sc.world = bpy.data.worlds.new('w')
    sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.006, .009, .018, 1)
    for m in bpy.data.materials:    # normal maps belong to the real-time shader, not the lightmap
        if m.use_nodes:
            for l in list(m.node_tree.links):
                if l.to_node.type == 'BSDF_PRINCIPLED' and l.to_socket.name == 'Normal': m.node_tree.links.remove(l)
    return sc
def lights(which):
    for o in bpy.data.objects:
        if o.type == 'LIGHT': o.hide_render = bool(o['key']) != (which == 'key')
    for m in bpy.data.materials:    # glowing shades belong to the ordinary lights
        b = m.node_tree and m.node_tree.nodes.get('Principled BSDF')
        if b and 'es' not in m: m['es'] = b.inputs['Emission Strength'].default_value
        if b: b.inputs['Emission Strength'].default_value = 0 if which == 'key' else m['es']

def lightmap(g, n):
    import numpy as np; sc = common(n); o = bpy.data.objects['LM_' + g]; R = RES[g]; img = bpy.data.images.new('bake', R, R, float_buffer=True, alpha=True); img.colorspace_settings.name = 'Non-Color'
    for s in o.material_slots:
        t = s.material.node_tree; node = t.nodes.new('ShaderNodeTexImage'); node.image = img; t.nodes.active = node; node.select = True
    o.data.uv_layers.active = o.data.uv_layers['LM']; o.data.uv_layers['UVMap'].active_render = True; sel([o]); out = 0; b = sc.render.bake; b.margin = 6; b.margin_type = 'EXTEND'; b.use_clear = True
    for which, f in (('all', {'DIRECT', 'INDIRECT'}), ('key', {'INDIRECT'})):
        lights(which); sc.cycles.samples = n if which == 'all' else n // 2
        bpy.ops.object.bake(type='DIFFUSE', pass_filter=f, uv_layer='LM', margin=6); a = np.empty(R * R * 4, np.float32); img.pixels.foreach_get(a); a = a.reshape(R, R, 4)[..., :3].copy(); np.save(f'{WD}/bake/{g}_{which}.npy', a[::-1]); print('BAKED', g, which, a.mean(), np.percentile(a, 99.5), flush=True)

def verts(n):
    import numpy as np; sc = common(n); obs = [o for o in bpy.data.objects if o.type == 'MESH' and o['bake'] in 'VP']
    for o in obs: ca = o.data.color_attributes.new('IRR', 'FLOAT_COLOR', 'CORNER'); o.data.color_attributes.active_color = ca
    sc.render.bake.target = 'VERTEX_COLORS'; res = {}
    for which, f in (('all', {'DIRECT', 'INDIRECT'}), ('key', {'INDIRECT'})):
        lights(which); sel(obs); sc.cycles.samples = n if which == 'all' else n // 2
        bpy.ops.object.bake(type='DIFFUSE', pass_filter=f, target='VERTEX_COLORS')
        for o in obs:
            a = np.empty(len(o.data.loops) * 4, np.float32); o.data.color_attributes['IRR'].data.foreach_get('color', a); res[o.name] = res.get(o.name, 0) + a.reshape(-1, 4)[:, :3]
        print('BAKED V', which, flush=True)
    np.savez(f'{WD}/bake/V.npz', **res)

def env(n):
    """Reflections: a panorama from the middle of each room (without the key lights' lamps)."""
    from mathutils import Vector; sc = common(n); sc.cycles.use_denoising = True; bpy.data.objects['PROBES'].hide_render = True
    for o in bpy.data.objects:
        if o.type == 'LIGHT': o.hide_render = False
    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.type = 'PANO'; cam.panorama_type = 'EQUIRECTANGULAR'
    sc.render.resolution_x, sc.render.resolution_y = 1024, 512; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.view_settings.view_transform = 'Raw'
    for name, p in (('living', (3.0, 3.1, 1.45)), ('kitchen', (7.6, 2.4, 1.45)), ('hall', (5.4, -1.6, 1.45))):
        co.location = p; co.rotation_euler = (1.5707963, 0, 0); sc.render.filepath = f'{WD}/bake/env_{name}.exr'; bpy.ops.render.render(write_still=True); print('ENV', name, flush=True)

n = int(sys.argv[3]) if len(sys.argv) > 3 else 64
{'prep': prep, 'A': lambda: lightmap('A', n), 'B': lambda: lightmap('B', n), 'V': lambda: verts(n), 'env': lambda: env(n)}[stage]()
