"""Global illumination for the station, baked with Cycles.
  blender -b world.blend --python bake_world.py -- preview <props> <outprefix> [cam...]
  blender -b world.blend --python bake_world.py -- uv <props> <uv.blend>                    lightmap UVs + glb export
  blender -b uv.blend    --python bake_world.py -- bake <props> <outdir> <int|ext|probes> <A|B> <spp>
Light group A = store power, group B = canopy, neon, lamps and sky."""
import bpy, sys, os, math, json, time, struct
import numpy as np
from mathutils import Vector, Matrix
mode, PROPDIR, *REST = sys.argv[sys.argv.index('--') + 1:]
sc = bpy.context.scene; J = json.load(open(os.path.join(os.path.dirname(bpy.data.filepath), 'world.blend.json')))
def setup(groups):
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.render.threads_mode = 'AUTO'; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 6; sc.cycles.diffuse_bounces = 5; sc.cycles.sample_clamp_indirect = 4; sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = .03
    sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False
    lib = {}
    for p in J['props']:
        n = p['n']
        if n == 'crt' and p['id'] == 'monitor' or p['s'] < .05: continue
        if n not in lib:
            before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{PROPDIR}/{n}.glb'); new = [o for o in bpy.data.objects if o not in before]; lib[n] = [(o.data, o.matrix_world.copy()) for o in new if o.type == 'MESH']; [bpy.data.objects.remove(o) for o in new]
        M = Matrix.Translation((p['x'], p['y'], p['z'])) @ Matrix.Rotation(p['r'], 4, 'Z') @ Matrix.Scale(p['s'], 4)
        for d, w in lib[n]: o = bpy.data.objects.new('prop_' + n, d); o.matrix_world = M @ w; sc.collection.objects.link(o)
    for i, l in enumerate(J['lights']):
        if l['g'] not in groups: continue
        d = bpy.data.lights.new(f'l{i}', l['k']); d.energy = l['e']; d.color = l['c']
        if l['k'] == 'AREA': d.shape = 'RECTANGLE'; d.size, d.size_y = l['s']
        else: d.shadow_soft_size = l['s']
        o = bpy.data.objects.new(f'l{i}', d); o.location = l['p']; o.rotation_euler = l['r']; o.visible_camera = False; sc.collection.objects.link(o)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.34, .47, .72, 1); bg.inputs[1].default_value = .02 if 'B' in groups else 0
    for o in sc.objects:
        if o.name.startswith(('glass', 'dyn:neon', 'dyn:slide', 'dyn:cooler', 'dyn:chest', 'dyn:door', 'dyn:mwlight', 'dyn:blinds', 'dyn:roadsign', 'dyn:barrier', 'dyn:bwsign', 'dyn:lostbox')) and not (mode == 'preview' and 'glass' not in o.name): o.hide_render = True
        if o.name.startswith('dyn:cooler') and mode == 'preview': o.hide_render = True
def emissive(groups):  # visible lamps for previews only
    for m in bpy.data.materials:
        if m.name.startswith(('light_', 'neon')): b = m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (1, .1, .05, 1) if 'neon' in m.name else (1, 1, .95, 1); b.inputs['Emission Strength'].default_value = 3
if mode == 'preview':
    out, *names = REST; setup('AB'); emissive('AB')
    CAMS = dict(front=((9, -24, 1.7), (-1, 0, 2.2), 60), clerk=((-5.4, 2.4, 1.65), (2, 5, 1.1), 78), aisle=((-3.0, 3.9, 1.65), (5, 4.1, 1.1), 72), rear=((-13, 20, 1.7), (0, 14, 1.4), 65), store=((6.4, 1.0, 1.7), (-5, 7, 1.1), 80), storage=((-1.6, 11.0, 1.65), (-7, 13.6, 1.0), 80), office=((1.5, 12.0, 1.65), (0, 14.8, 1.0), 80), brk=((4.9, 12.0, 1.65), (3, 14.6, .9), 85), hall=((6.4, 7.6, 1.65), (6.5, 14, 1.2), 70), hidden=((-7.9, 12.5, 1.6), (-10.9, 12.6, 1.1), 85), pumps=((-9, -12.8, 1.7), (3, -11, 1.4), 65), top=((0, -8, 46), (0, -4, 0), 60), counter=((-2.5, .9, 1.65), (-6, 3, 1.0), 75), road=((-30, -33, 1.7), (0, -8, 2.5), 50))
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; sc.render.resolution_x, sc.render.resolution_y = 832, 468; sc.cycles.samples = 24; sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = 1.0; sc.render.image_settings.file_format = 'JPEG'
    for n in names or CAMS:
        p, t, f = CAMS[n]; cam.location = p; cam.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.angle = math.radians(f); sc.render.filepath = f'{out}{n}.jpg'; t0 = time.time(); bpy.ops.render.render(write_still=True); print('SHOT', n, round(time.time() - t0, 1))
elif mode == 'uv':
    for n in ('int', 'ext'):
        o = sc.objects[n]; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; o.data.uv_layers.new(name='Lightmap'); o.data.uv_layers.active = o.data.uv_layers['Lightmap']
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5, use_unselected=False) if 0 else None
        bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0, area_weight=0, correct_aspect=False, scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True, rotate_method='AXIS_ALIGNED', margin_method='FRACTION', margin=.0011, shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')
        uv = np.zeros(len(o.data.loops) * 2, np.float32); o.data.uv_layers['Lightmap'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); A3 = sum(p.area for p in o.data.polygons); A2 = sum(abs(sum(uv[p.loop_indices[i]][0] * uv[p.loop_indices[(i + 1) % p.loop_total]][1] - uv[p.loop_indices[(i + 1) % p.loop_total]][0] * uv[p.loop_indices[i]][1] for i in range(p.loop_total))) / 2 for p in o.data.polygons)
        print('UV', n, 'area', round(A3), 'm2, atlas fill', round(A2, 3), 'texel cm @2048', round(100 / (2048 * math.sqrt(A2 / A3)), 2), uv.min(), uv.max()); o.data.uv_layers.active = o.data.uv_layers['UVMap']
    bpy.ops.wm.save_as_mainfile(filepath=REST[0])
elif mode == 'export':
    for o in sc.objects: o.hide_render = False
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=REST[0], export_format='GLB', use_selection=True, export_animations=False, export_yup=True, export_vertex_color='ACTIVE', export_materials='EXPORT', export_image_format='NONE', export_all_vertex_colors=False)
elif mode == 'bake':
    out, what, grp, spp = REST[:4]; setup(grp); sc.cycles.samples = int(spp); size = int(REST[4]) if len(REST) > 4 else 2048
    if what == 'probes':
        # tiny white cubes on two lattices; each of the 6 faces records the irradiance arriving from that side
        GR = [dict(o=(-11.0, 0.0, .35), d=(1.0, 1.0, .95), n=(20, 16, 3)), dict(o=(-27, -34, .4), d=(3.0, 3.0, 1.9), n=(19, 21, 3))]; faces = [((1, 0, 0), (0, 1, 0)), ((-1, 0, 0), (0, -1, 0)), ((0, 1, 0), (-1, 0, 0)), ((0, -1, 0), (1, 0, 0)), ((0, 0, 1), (1, 0, 0)), ((0, 0, -1), (1, 0, 0))]
        V, F, UV = [], [], []; pts = [Vector((g['o'][0] + i * g['d'][0], g['o'][1] + j * g['d'][1], g['o'][2] + k * g['d'][2])) for g in GR for k in range(g['n'][2]) for j in range(g['n'][1]) for i in range(g['n'][0])]; N = len(pts) * 6; C = math.ceil(math.sqrt(N)); T = 4; sz = C * T; r = .035
        for a, p in enumerate(pts):
            for b, (n, u) in enumerate(faces):
                n, u = Vector(n), Vector(u); w = n.cross(u); k = a * 6 + b; cx, cy = k % C, k // C; b0 = len(V); V += [p + n * r + u * r * s1 + w * r * s2 for s1, s2 in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; F.append((b0, b0 + 1, b0 + 2, b0 + 3)); UV += [((cx + x) / C, (cy + y) / C) for x, y in ((0, 0), (1, 0), (1, 1), (0, 1))]
        me = bpy.data.meshes.new('probes'); me.from_pydata(V, [], F); l = me.uv_layers.new(name='Lightmap'); l.data.foreach_set('uv', [c for u in UV for c in u]); m = bpy.data.materials.new('probe'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0, 0, 0, 1); me.materials.append(m); o = bpy.data.objects.new('probes', me); sc.collection.objects.link(o); o.visible_diffuse = False; o.visible_shadow = False; o.visible_glossy = False; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1, 1, 1, 1); size = sz; sc.cycles.use_denoising = False
    else: o = sc.objects[what]
    img = bpy.data.images.new('lm', size, size, float_buffer=True, alpha=False); img.generated_color = (0, 0, 0, 1); o.data.uv_layers.active = o.data.uv_layers['Lightmap']; o.data.uv_layers['Lightmap'].active_render = True
    for ms in o.data.materials: nt = ms.node_tree; n = nt.nodes.new('ShaderNodeTexImage'); n.image = img; [setattr(q, 'select', False) for q in nt.nodes]; n.select = True; nt.nodes.active = n
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; sc.render.bake.use_pass_direct = True; sc.render.bake.use_pass_indirect = True; sc.render.bake.use_pass_color = False; sc.render.bake.margin = 0 if what == 'probes' else 5; sc.render.bake.margin_type = 'EXTEND'
    t0 = time.time(); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, use_clear=True); a = np.zeros(size * size * 4, np.float32); img.pixels.foreach_get(a); a = a.reshape(size, size, 4)[..., :3]; np.save(f'{out}/{what}_{grp}.npy', a.astype(np.float16)); print('BAKED', what, grp, size, round(time.time() - t0), 's mean', a.mean(), 'p99', np.percentile(a, 99))
