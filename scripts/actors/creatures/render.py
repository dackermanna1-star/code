"""Cycles check renders. usage: render.py file.glb out.png [clip:frac,...] [view,...] [--size WxH] [--samples n]
views: side front34 front top rear34 head, or az:el:dist:cx:cy:cz"""
import bpy, sys, math, os, mathutils
def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]; opt = {x.split('=')[0]: x.split('=')[1] for x in sys.argv[1:] if x.startswith('--')}
    glb, out = a[0], a[1]; poses = (a[2] if len(a) > 2 else 'idle:0').split(','); views = (a[3] if len(a) > 3 else 'side,front34').split(','); W, H = map(int, opt.get('--size', '512x320').split('x'))
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=glb); sc = bpy.context.scene
    me = [o for o in sc.objects if o.type == 'MESH' and len(o.data.vertices) > 50][0]; ar = [o for o in sc.objects if o.type == 'ARMATURE'][0]
    for o in list(sc.objects):
        if o.type == 'MESH' and o is not me: bpy.data.objects.remove(o)
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = int(opt.get('--samples', 20)); sc.cycles.use_denoising = True; sc.cycles.max_bounces = 3; sc.render.threads_mode = 'FIXED'; sc.render.threads = 2
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.55, .68, .9, 1); bg.inputs[1].default_value = .75
    L = bpy.data.lights.new('sun', 'SUN'); L.energy = 3.6; L.angle = .01; L.color = (1, .94, .84); lo = bpy.data.objects.new('sun', L); lo.rotation_euler = (math.radians(48), 0, math.radians(float(opt.get('--sun', 35)))); sc.collection.objects.link(lo)
    sc.view_settings.view_transform = opt.get('--view', 'AgX'); sc.view_settings.exposure = 0.3
    if '--noground' not in opt:
        bpy.ops.mesh.primitive_plane_add(size=400); g = bpy.context.object; mt = bpy.data.materials.new('g'); mt.use_nodes = True; mt.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.23, .19, .14, 1); mt.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .95; g.data.materials.append(mt)
    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.lens = 60; cam.clip_end = 1000; cam.clip_start = .005
    bb = [me.matrix_world@mathutils.Vector(c) for c in me.bound_box]; lo_ = [min(v[i] for v in bb) for i in range(3)]; hi = [max(v[i] for v in bb) for i in range(3)]; ctr = [(x+y)/2 for x, y in zip(lo_, hi)]; S = max(h-l for h, l in zip(hi, lo_)); ht = hi[2]-lo_[2]
    acts = {x.name.split('_Armature')[0]: x for x in bpy.data.actions}; sc.render.resolution_x = W; sc.render.resolution_y = H; sc.render.film_transparent = False
    files = []; k = S*60/36*1.08*max(1, 1.0)
    named = dict(side=(90, 4, k, *ctr), sideR=(-90, 4, k, *ctr), front34=(40, 9, k*.95, *ctr), front=(0, 5, k*.55, *ctr), top=(90, 89, k, *ctr), rear34=(140, 12, k*.95, *ctr), low34=(30, -2, k*.8, *ctr), person=(55, 0, k*.75, ctr[0], ctr[1], max(ctr[2], 1.0)))
    for ps in poses:
        cn, fr = ps.split(':') if ':' in ps else (ps, '0')
        act = next((acts[x] for x in acts if x == cn or x.startswith(cn)), None)
        if act is None: print('no clip', cn, list(acts)); continue
        ar.animation_data_create()
        for t in list(ar.animation_data.nla_tracks): ar.animation_data.nla_tracks.remove(t)
        ar.animation_data.action = act
        if hasattr(ar.animation_data, 'action_slot') and act.slots: ar.animation_data.action_slot = act.slots[0]
        f0, f1 = act.frame_range; f = f0+(f1-f0)*float(fr); sc.frame_set(int(f), subframe=f-int(f))
        for v in views:
            az, el, d, cx, cy, cz = named[v] if v in named else [float(x) for x in v.split('/')]
            a_, e_ = math.radians(az-90), math.radians(el); dr = mathutils.Vector((math.cos(a_)*math.cos(e_), math.sin(a_)*math.cos(e_), math.sin(e_)))   # glTF +Z is Blender -Y; az 0 = head-on
            co.location = mathutils.Vector((cx, cy, cz))+dr*d; co.rotation_euler = (-dr).to_track_quat('-Z', 'Y').to_euler()
            p = f'{out}.{len(files)}.png'; sc.render.filepath = p; bpy.ops.render.render(write_still=True); files.append(p)
    from PIL import Image
    ims = [Image.open(f).convert('RGB') for f in files]; cols = int(opt.get('--cols', len(views))); rows = -(-len(ims)//cols); sh = Image.new('RGB', (W*cols, H*rows))
    for i, im in enumerate(ims): sh.paste(im, ((i % cols)*W, (i//cols)*H))
    sh.save(out); [os.remove(f) for f in files]; print('rendered', out)
main()
