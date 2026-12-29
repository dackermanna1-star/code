"""Quick Cycles look at the apartment: python shot.py out_prefix [view...]"""
import sys, os
bpy_out = os.path.abspath(sys.argv[1])
import bpy; bpy.ops.wm.read_factory_settings(use_empty=True)
from apartment import *
sc = build(); sc.render.engine = 'CYCLES'; sc.cycles.samples = 40; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 6; sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = 1.0
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.01, .015, .03, 1)
V = {'hall': ((5.4, -3.3, 1.62), (5.2, 1.5, 1.3), 20), 'living': ((5.7, .5, 1.62), (1.8, 3.0, .9), 20), 'sofa': ((2.4, 4.6, 1.55), (2.6, .4, .8), 20), 'kitchen': ((5.6, 1.6, 1.62), (9.2, 4.0, 1.0), 20), 'west': ((4.4, 3.9, 1.6), (0, 1.8, 1.1), 20), 'top': ((5.3, .8, 11), (5.3, .81, 0), 24), 'dining': ((6.4, 4.4, 1.6), (9.2, .6, .9), 20), 'land': ((5.4, -5.8, 1.62), (5.4, -3.6, 1.4), 22)}
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.sensor_width = 36
print('TRIS', sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'), 'OBJ', len(bpy.data.objects))
for v in sys.argv[2:]:
    p, t, l = V[v]; co.location = p; co.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.lens = l; cam.clip_start = .02
    if v == 'top':
        for o in bpy.data.objects: o.hide_render = o.name.startswith('ceil')
    sc.render.resolution_x = 800; sc.render.resolution_y = 460; sc.render.filepath = f'{bpy_out}_{v}.png'; bpy.ops.render.render(write_still=True)
