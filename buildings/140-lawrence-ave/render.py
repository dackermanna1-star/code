import bpy, sys, math, json, os
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__)); FT = .3048
view, w, h, spp, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, 'lawrence.blend')); sc = bpy.context.scene
V = {  # position, target (feet), lens mm on a 36 mm sensor
 'hero':  ((92, -78, 21), (-22, 14, 24.5), 31),
 'house': ((60, -30, 6.4), (36.5, 14, 11.8), 27),
 'aerial':((105, -120, 92), (-38, 28, 20), 38),
 'front': ((-20, -40, 6), (-78, 4, 22), 22)}
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
r = sc.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y = w, h; r.filepath = out; r.image_settings.file_format = 'PNG'
sun_el, sun_az = 36, 47     # sun over the corner, so both visible faces are lit
if view == 'photo':
    x, y, z, yaw, pit, rol, f, a = json.load(open(os.path.join(HERE, 'data/cam.json')))
    fw = Vector((math.sin(yaw)*math.cos(pit), math.cos(yaw)*math.cos(pit), math.sin(pit))); rt = fw.cross(Vector((0, 0, 1))).normalized(); up = rt.cross(fw)
    R = Matrix((rt, up, -fw)).transposed().to_4x4(); cam.matrix_world = Matrix.Translation(Vector((x, y, z)) * FT) @ R
    cam.data.sensor_width = 36; cam.data.lens = f / 610 * 36
else:
    p, t, l = V[view]; p, t = Vector(p) * FT, Vector(t) * FT
    cam.matrix_world = Matrix.Translation(p) @ (t - p).to_track_quat('-Z', 'Y').to_matrix().to_4x4(); cam.data.lens = l
cam.data.clip_end = 2000
wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; nt = wd.node_tree
bg = next(n for n in nt.nodes if n.type == 'BACKGROUND'); sky = nt.nodes.new('ShaderNodeTexSky')
types = [i.identifier for i in sky.bl_rna.properties['sky_type'].enum_items]; sky.sky_type = 'MULTIPLE_SCATTERING' if 'MULTIPLE_SCATTERING' in types else types[-1]
d = Vector((math.sin(math.radians(sun_az)), -math.cos(math.radians(sun_az)), 0))
for k, v in dict(sun_disc=False, sun_elevation=math.radians(sun_el), sun_rotation=math.atan2(d.x, d.y), air_density=1.0, aerosol_density=1.2).items():
    if hasattr(sky, k): setattr(sky, k, v)
nt.links.new(sky.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .11
L = bpy.data.lights.new('sun', 'SUN'); L.energy = 3.6; L.angle = math.radians(.6); L.color = (1, .93, .82); so = bpy.data.objects.new('sun', L); sc.collection.objects.link(so)
e = math.radians(sun_el); so.matrix_world = Vector((d.x*math.cos(e), d.y*math.cos(e), math.sin(e))).to_track_quat('Z', 'Y').to_matrix().to_4x4()
if view == 'photo': L.energy = 1.1; L.angle = math.radians(20); bg.inputs[1].default_value = .14
c = sc.cycles; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True; c.max_bounces = 6; c.transparent_max_bounces = 16; c.caustics_reflective = False; c.caustics_refractive = False
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .35
if len(sys.argv) > 6:   # optional patch: left,top,right,bottom in pixels
    a, b, c_, d_ = map(int, sys.argv[6].split(',')); r.use_border = r.use_crop_to_border = True
    r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = a / w, c_ / w, 1 - d_ / h, 1 - b / h
bpy.ops.render.render(write_still=True)
