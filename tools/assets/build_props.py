"""Normalises third-party props and vehicles: joined, metres, origin on the ground, front to -Y (glTF +Z), decimated. See CREDITS.md for sources.
usage: blender -b --python build_props.py -- <objaverse glb dir> <polyhaven dir> <outdir> [names...]"""
import bpy, sys, math, os, json
from mathutils import Matrix, Vector
OBJ, PH, OUT, *ONLY = sys.argv[sys.argv.index('--') + 1:]
def o(f, dim, size, tris, rot=0, **k): return dict(file=f'{OBJ}/{f}.glb', dim=dim, size=size, tris=tris, rot=rot, **k)
def p(f, dim, size, tris, rot=0, **k): return dict(file=f'{PH}/{f}/{f}.gltf', dim=dim, size=size, tris=tris, rot=rot, **k)
PROPS = {
 'register': p('CashRegister_01', 'z', .5, 5200, keep='drawer'), 'tv': p('Television_01', 'x', .56, 1900), 'wetsign': p('WetFloorSign_01', 'z', .63, 228), 'ledger': p('binder_notebook', 'x', .62, 3000, keepx=(.05, 9)),
 'radio': p('boombox', 'x', .5, 3200), 'box': p('cardboard_box_01', 'z', .34, 900), 'log': p('dead_tree_trunk', 'x', 3.05, 1500), 'lamp': p('desk_lamp_arm_01', 'z', .7, 2600), 'aircon': p('exterior_aircon_unit', 'z', .93, 3200, keepx=(-9, 0)),
 'extinguisher': p('korean_fire_extinguisher_01', 'z', .6, 1500), 'desk': p('metal_office_desk', 'x', 1.7, 3000), 'can': p('metal_trash_can', 'z', .8, 1800, keepx=(-9, 0)), 'tyre': p('old_tyre', 'z', .62, 900), 'broom': p('plastic_broom', 'z', 1.3, 1200),
 'crate': p('plastic_crate_01', 'z', .28, 1500), 'crate2': p('plastic_crate_02', 'z', .25, 1200), 'generator': p('portable_generator', 'x', .95, 5000), 'fusebox': p('power_box_01', 'z', .5, 3000), 'propane': p('propane_tank', 'z', .55, 1200),
 'cam': p('security_camera_01', 'y', .32, 1500, ground=0), 'sofa': p('sofa_03', 'x', 1.95, 3500), 'rack': p('steel_frame_shelves_01', 'z', 2.05, 900), 'trashbag': p('trashbag', 'z', .52, 1800), 'ubox': p('utility_box_01', 'z', 1.15, 1500), 'ubox2': p('utility_box_02', 'z', 1.35, 1800),
 'flashlight': p('vintage_flashlight', 'y', .24, 2400), 'microwave': p('vintage_microwave', 'x', .56, 3000), 'clock': p('wall_clock', 'z', .34, 1800, ground=0),
 'icebox': o('icefreezer', 'z', 1.95, 564), 'locker': o('locker', 'z', 1.85, 3000), 'newsbox': o('newsbox', 'z', 1.15, 1200, keepx=(-9, 0)), 'sink': o('sinkA', 'x', .56, 1400, ground=0), 'toilet': o('toiletB', 'z', .8, 1500, rot=90), 'airpump': o('tireinfl', 'z', 1.7, 3500, keepx=(-9, 0)),
 'payphone': o('payphoneC', 'z', 1.6, 4500), 'pole': o('polesA', 'z', 9.5, 900, keepx=(-9, 0)), 'punchclock': o('punchclock', 'z', .34, 700), 'coffeemaker': o('coffeeB', 'z', .52, 3500), 'chair': o('officechair', 'z', 1.02, 2600), 'crt': o('crt', 'x', .42, 2300), 'papers': o('newsstack', 'z', .2, 800),
 'dumpster': o('dumpsterB', 'x', 2.1, 3288), 'mop': o('mop', 'z', 1.35, 1500),
}
def car(f, L, rot=90): return dict(file=f'{OBJ}/{f}.glb', dim='y', size=L, tris=15000, rot=rot, car=1)
PROPS.update(veh_wagon=car('wagon80', 5.1), veh_sedan=car('sedan80', 5.2), veh_van=car('van', 4.9), veh_gray=car('midsedan', 4.95), veh_pickup=car('pickup90', 5.0), veh_lang=car('sedan88', 4.95), veh_red=car('japsedan', 4.4), veh_police=car('police', 5.1), veh_old=car('gsedan83', 4.7), veh_compact=car('citycompact', 3.9), veh_truck=dict(file=f'{OBJ}/kw_w900.glb', dim='y', size=19.5, tris=18000, rot=-90, car=1))
SKIP = ('engine', 'transfer', 'hood_inner', 'suspension', 'gearknob', 'exhaust')
def bbox(obs):
    pts = [m.matrix_world @ v.co for m in obs for v in m.data.vertices]; return Vector([min(q[i] for q in pts) for i in range(3)]), Vector([max(q[i] for q in pts) for i in range(3)])
def join(obs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for x in obs: x.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); a = bpy.context.view_layer.objects.active; a.name = name; a.data.name = name; return a
def build(name, s):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=s['file'])
    ms = [x for x in bpy.data.objects if x.type == 'MESH']
    for m in ms:
        w = m.matrix_world.copy(); m.parent = None; m.matrix_world = w
        if m.data.users > 1: m.data = m.data.copy()
    for x in list(bpy.data.objects):
        if x.type != 'MESH': bpy.data.objects.remove(x)
    if s.get('car'):
        for m in list(ms):
            if any(k in m.name.lower() for k in SKIP): ms.remove(m); bpy.data.objects.remove(m)
    bpy.ops.object.select_all(action='SELECT'); bpy.context.view_layer.objects.active = ms[0]; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    lo, hi = bbox(ms)
    if s.get('keepx'):
        a, b = s['keepx']; mid = (lo.x + hi.x) / 2; scale = (hi.x - lo.x)
        for m in list(ms):  # drop the second copy in display sets; meshes that hold both get split first
            l, h = bbox([m]);
            if l.x < mid < h.x and h.x - l.x > .55 * scale:
                bpy.ops.object.select_all(action='DESELECT'); m.select_set(True); bpy.context.view_layer.objects.active = m; bpy.ops.mesh.separate(type='LOOSE')
        ms = [x for x in bpy.data.objects if x.type == 'MESH']; keepleft = a < 0
        for m in list(ms):
            l, h = bbox([m]); c = (l.x + h.x) / 2
            if (c > mid) if keepleft else (c < mid): ms.remove(m); bpy.data.objects.remove(m)
    R = Matrix.Rotation(math.radians(s['rot']), 4, 'Z')
    for m in ms: m.data.transform(R)
    lo, hi = bbox(ms); d = hi - lo; k = s['size'] / d['xyz'.index(s['dim'])]
    off = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z if s.get('ground', 1) else (lo.z + hi.z) / 2)); T = Matrix.Scale(k, 4) @ Matrix.Translation(-off)
    for m in ms: m.data.transform(T); m.matrix_world = Matrix()
    groups = {}
    for m in ms:
        g = name; n = m.name.lower()
        if s.get('car') and ('wheel_' in n or n.startswith('wheel')) and 'steering' not in n:
            l, h = bbox([m]); c = (l + h) / 2
            if h.x - l.x < .6: g = f"{name}_w{'F' if c.y < 0 else 'R'}{'L' if c.x > 0 else 'R'}"
        if s.get('keep') and s['keep'] in n: g = f"{name}_{s['keep']}"
        groups.setdefault(g, []).append(m)
    out = [join(v, g) for g, v in groups.items()]; total = sum(len(x.data.polygons) and sum(len(q.vertices) - 2 for q in x.data.polygons) for x in out)
    if total > s['tris'] * 1.15:
        for x in out:
            bpy.context.view_layer.objects.active = x; md = x.modifiers.new('d', 'DECIMATE'); md.ratio = s['tris'] / total; md.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
    for x in out:
        if x.name != name and s.get('car'):
            l, h = bbox([x]); c = (l + h) / 2; x.data.transform(Matrix.Translation(-c)); x.location = c
    root = next((x for x in out if x.name == name), out[0])
    for x in out:
        if x is not root: x.parent = root
    for m in bpy.data.materials: m.use_backface_culling = False if name in ('trashbag',) else m.use_backface_culling
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{name}.glb', export_format='GLB', use_selection=True, export_animations=False, export_morph=False, export_skins=False, export_extras=False)
    lo, hi = bbox(out); print('PROP', name, [round(v, 2) for v in hi - lo], sum(sum(len(q.vertices) - 2 for q in x.data.polygons) for x in out), len(out), [m.name for m in bpy.data.materials][:8])
for n, s in PROPS.items():
    if ONLY and n not in ONLY: continue
    if os.path.exists(f'{OUT}/{n}.glb') and not ONLY: continue
    try: build(n, s)
    except Exception as e: print('PROPFAIL', n, repr(e))
