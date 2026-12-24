"""Cycles contact-sheet preview: preview.py out.png model.glb [view ...]; view = name of preset"""
import bpy, sys, math; from mathutils import Vector
Z = 2.1 if any(k in sys.argv[2] for k in ('bus', 'truck', 'stepvan')) else 1
V = {'f34': ((-3.6*Z, 4.6*Z, 1.5), (0, .15, .62*Z), 42), 'r34': ((3.6*Z, -4.8*Z, 1.7), (0, -.1, .65), 42), 'side': ((-7.5, 0, 1.0), (0, 0, .72), 55), 'front': ((0, 7, 1.0), (0, 0, .7), 55), 'drv': None, 'mir': None}
out, f, *vs = sys.argv[1:]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f); sc = bpy.context.scene
import json, os
m = json.load(open(f[:-4]+'.json')) if os.path.exists(f[:-4]+'.json') else None
w = bpy.data.objects.get('wheel')
if w:
    from carspecs import ALL; S = next((s for s in ALL if s['name'] in os.path.basename(f)), None) or (lambda q: dict(q, W=q['W']))(json.load(open(f[:-7]+'.json'))); hw = S['W']/2-S['tw']/2-.02
    for x in (-1, 1):
        for y in (S['wb']/2, -S['wb']/2): q = w.copy(); sc.collection.objects.link(q); q.location = (x*hw, y, S['R']); q.rotation_mode = 'XYZ'; q.rotation_euler = (0, 0, 0 if x > 0 else math.pi)
    w.hide_render = True
for o in list(sc.objects):
    if o.name.startswith('wiper'): o.hide_render = True
for mt in bpy.data.materials:
    b = mt.node_tree.nodes.get('Principled BSDF') if mt.node_tree else None
    if b and mt.name.startswith('glass'): b.inputs['Alpha'].default_value = .3
    if b and mt.name.startswith('paint'): b.inputs['Base Color'].default_value = (.05, .16, .2, 1); b.inputs['Coat Weight'].default_value = .8
bpy.ops.mesh.primitive_plane_add(size=60); wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; nt = wd.node_tree; sk = nt.nodes.new('ShaderNodeTexGradient'); bg = nt.nodes['Background']; bg.inputs[0].default_value = (.75, .82, .92, 1); bg.inputs[1].default_value = .8
s = bpy.data.lights.new('s', 'SUN'); s.energy = 2.2; s.angle = .2; so = bpy.data.objects.new('s', s); so.rotation_euler = (.7, .3, .4); sc.collection.objects.link(so)
sc.render.engine = 'CYCLES'; sc.cycles.samples = 10; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 5; sc.render.resolution_x, sc.render.resolution_y = 720, 440; cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; ims = []
for v in vs:
    if v == 'drv': e = m['eye']; p = Vector((e[0], -e[2], e[1])); t = p+Vector((.18, 1, -.22)); cam.angle = math.radians(84)
    elif v == 'cab': e = m['eye']; p = Vector((e[0]+.1, -e[2]-.2, e[1]+.12)); t = p+Vector((.5, 1, -.75)); cam.angle = math.radians(80)
    else: p, t, a = V[v]; p, t = Vector(p), Vector(t); cam.angle = math.radians(a)
    cam.clip_start = .02; co.location = p; co.rotation_euler = (t-p).to_track_quat('-Z', 'Y').to_euler(); r = f'{out}_{v}.png'; sc.render.filepath = r; bpy.ops.render.render(write_still=True); ims.append(r)
from PIL import Image
I = [Image.open(i).convert('RGB') for i in ims]; n = 2; Wd = Image.new('RGB', (720*min(n, len(I)), 440*(-(-len(I)//n))))
for i, q in enumerate(I): Wd.paste(q, (i % n*720, i//n*440))
Wd.save(out)
