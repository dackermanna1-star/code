"""The thumbnail, part 1: hill, bench and one person, lit by a giant Sun (Blender). usage: thumb_scene.py OUT.png 80 100"""
import bpy, math, random, sys
from mathutils import Vector, noise
out, samples, scale = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; R = random.Random(4)
def mat(name, col, rough=.7, sheen=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Specular IOR Level"].default_value = .35; return m
WOOD, IRON, COAT, HAIR, GRASS, SOIL, SKIN = mat("wood", (.16, .085, .045), .55), mat("iron", (.03, .03, .03), .4), mat("coat", (.05, .06, .09), .9), mat("hair", (.03, .018, .01), .6), mat("grass", (.05, .075, .02), .6), mat("soil", (.03, .025, .015), 1), mat("skin", (.30, .16, .10), .5)
def height(x, y): r2 = (x / 7.5) ** 2 + ((y + .3) / 4.2) ** 2; return -1.15 * (1 - math.exp(-r2 * .9)) + .035 * noise.noise(Vector((x * .9, y * .9, 3))) + .012 * noise.noise(Vector((x * 4, y * 4, 9)))
def mesh(name, v, f, m, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.materials.append(m); [setattr(p, "use_smooth", smooth) for p in me.polygons]; o = bpy.data.objects.new(name, me); S.collection.objects.link(o); return o
n = 160; v = [(-14 + 28 * i / n, -9 + 18 * j / n, height(-14 + 28 * i / n, -9 + 18 * j / n)) for j in range(n + 1) for i in range(n + 1)]
mesh("hill", v, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)], SOIL, True)
v, f = [], []          # grass: tapering, bending blades
for _ in range(150000):
    x = R.gauss(0, 4.2); y = R.uniform(-6.5, 2.2); under = abs(x) < .95 and -.1 < y < .75
    if abs(x) > 12: continue
    h = R.uniform(.05, .15) * (1 + .9 * max(0, noise.noise(Vector((x * .7, y * .7, 1))))) * (.35 if under else 1); w = R.uniform(.0025, .005); a = R.uniform(0, 6.283); b = R.uniform(.1, .7) * h; ca, sa = math.cos(a), math.sin(a); z = height(x, y) - .01; k = len(v); d = R.uniform(0, 6.283); bx, by = b * math.cos(d) + .25 * h, b * math.sin(d)
    v += [(x - w * ca, y - w * sa, z), (x + w * ca, y + w * sa, z), (x + bx * .35 + w * .75 * ca, y + by * .35 + w * .75 * sa, z + h * .55), (x + bx * .35 - w * .75 * ca, y + by * .35 - w * .75 * sa, z + h * .55), (x + bx, y + by, z + h)]; f += [(k, k + 1, k + 2, k + 3), (k + 3, k + 2, k + 4)]
mesh("grass", v, f, GRASS)
def box(c, s, m, rot=(0, 0, 0), bev=.006):
    bpy.ops.mesh.primitive_cube_add(size=1, location=c, rotation=rot); o = bpy.context.object; o.scale = s; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); b = o.modifiers.new("b", "BEVEL"); b.width = bev; b.segments = 3; o.data.materials.append(m); return o
g = -.02; L = 1.82; tilt = math.radians(-12)     # the bench: we look at its back; the person faces +y, the Sun
for i in range(4): box((0, .02 + i * .115, g + .45), (L, .095, .032), WOOD)
for i in range(3): z = .56 + i * .135; box((0, -.045 - (z - .45) * .21, g + z), (L, .028, .098), WOOD, (-tilt * -1 * -1, 0, 0))
for sx in (-1, 1):
    x = sx * (L / 2 - .17); box((x, .40, g + .2), (.055, .055, .5), WOOD); box((x, -.03, g + .2), (.055, .06, .52), WOOD); box((x, -.075, g + .66), (.055, .04, .48), WOOD, (math.radians(12), 0, 0)); box((x, .19, g + .41), (.05, .48, .05), WOOD); box((x, .20, g + .66), (.06, .50, .035), WOOD); box((x, .42, g + .55), (.045, .045, .22), WOOD)
px = float(sys.argv[4]) if len(sys.argv) > 4 else -.32; s = g + .47
def solid(name, parts, m, vox=.009, smooth=6):          # ellipsoids melted into one body
    v, f = [], []
    for (x, y, z, rx, ry, rz) in parts:
        k = len(v); N, M = 24, 14; v += [(px + x + rx * math.sin(math.pi * j / M) * math.cos(6.28318 * i / N), y + ry * math.sin(math.pi * j / M) * math.sin(6.28318 * i / N), s + z + rz * math.cos(math.pi * j / M)) for j in range(M + 1) for i in range(N)]
        f += [(k + j * N + i, k + (j + 1) * N + i, k + (j + 1) * N + (i + 1) % N, k + j * N + (i + 1) % N) for j in range(M) for i in range(N)]
    o = mesh(name, v, f, m, True); r = o.modifiers.new("r", "REMESH"); r.mode = "VOXEL"; r.voxel_size = vox; r.use_smooth_shade = True; q = o.modifiers.new("s", "SMOOTH"); q.factor = .5; q.iterations = smooth; return o
def limb(a, b, r0, r1, k=14): return [(a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k, a[2] + (b[2] - a[2]) * i / k, *(3 * [r0 + (r1 - r0) * i / k])) for i in range(k + 1)]
body = [(0, .14, .08, .185, .15, .12), (0, .12, .20, .170, .125, .15), (0, .10, .33, .180, .125, .15), (0, .085, .44, .185, .115, .12)] + limb((-.165, .085, .505), (.165, .085, .505), .073, .073) + limb((-.13, .09, .55), (.13, .09, .55), .045, .045) + limb((-.07, .09, .585), (.07, .09, .585), .045, .045)
body += limb((-.185, .085, .50), (-.235, .09, .25), .068, .056) + limb((-.235, .09, .25), (-.13, .34, .12), .056, .044) + limb((.185, .085, .50), (.225, .11, .25), .068, .056) + limb((.225, .11, .25), (.12, .35, .12), .056, .044)
body += limb((-.09, .15, .07), (-.12, .52, .04), .095, .075) + limb((.09, .15, .07), (.11, .52, .04), .095, .075) + limb((-.12, .52, .02), (-.12, .56, -.40), .07, .055) + limb((.11, .52, .02), (.11, .60, -.40), .07, .055)
solid("coat", body, COAT); k = 26; solid("collar", [(.070 * math.cos(6.2832 * i / k), .095 + .070 * math.sin(6.2832 * i / k), .622 + .012 * math.sin(6.2832 * i / k + 1), .020, .020, .036) for i in range(k)], COAT, .006, 4)
solid("neck", limb((0, .095, .56), (0, .105, .72), .054, .052), SKIN); solid("ears", [(-.0735, .122, .738, .010, .016, .026), (.0735, .122, .738, .010, .016, .026)], SKIN, .003, 2)
solid("head", [(0, .108, .772, .080, .101, .092), (0, .125, .737, .072, .087, .095), (0, .095, .715, .064, .072, .070)], HAIR, .006, 5)
hr = random.Random(2); v, f = [], []          # short hair: strands lying close, so that the head has a real edge against the light
for _ in range(9000):
    u = hr.uniform(0, 6.2832); c = hr.uniform(-.55, 1); q = math.sqrt(1 - c * c); d = Vector((q * math.cos(u) * .079, q * math.sin(u) * .099, c * .092)); p = Vector((px, .108, s + .770)) + d; dn = d.normalized()
    t = (Vector((hr.gauss(0, .35), hr.gauss(0, .35), -.9)) + dn * hr.uniform(.12, .42)); t = (t - dn * min(0, t.dot(dn)) * .9).normalized(); l = hr.uniform(.012, .030); w = .0008; e = p + t * l; k = len(v); sd = t.cross(dn); sd = sd.normalized() * w if sd.length > 1e-4 else Vector((w, 0, 0)); v += [tuple(p - sd), tuple(p + sd), tuple(e)]; f.append((k, k + 1, k + 2))
mesh("strands", v, f, HAIR)
W = bpy.data.worlds.new("w"); S.world = W; W.use_nodes = True; W.node_tree.nodes["Background"].inputs[0].default_value = (.10, .02, .03, 1); W.node_tree.nodes["Background"].inputs[1].default_value = .35
def disk(loc, size, e, col, to=(0, 0, .8)): d = bpy.data.lights.new("l", "AREA"); d.shape = "DISK"; d.size = size; d.energy = e; d.color = col; o = bpy.data.objects.new("l", d); S.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); o.visible_camera = False
disk((0, 26, 5.0), 24, 26000, (1, .36, .10)); disk((-7, -5, 5), 5, 45, (.35, .42, 1))
c = bpy.data.cameras.new("c"); C = bpy.data.objects.new("c", c); S.collection.objects.link(C); S.camera = C; C.location = (0, -7.2, .62); c.lens = 58; c.sensor_width = 36
C.rotation_euler = (Vector((0, 0, .80)) - Vector(C.location)).to_track_quat("-Z", "Y").to_euler(); c.shift_x = -.229; c.shift_y = .030; c.dof.use_dof = True; c.dof.focus_distance = 7.2; c.dof.aperture_fstop = 5.6
S.render.engine = "CYCLES"; S.cycles.device = "CPU"; S.cycles.samples = samples; S.cycles.use_denoising = True; S.render.film_transparent = True; S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = 1920, 1080, scale
S.render.image_settings.file_format = "PNG"; S.render.image_settings.color_mode = "RGBA"; S.render.image_settings.color_depth = "16"; S.view_settings.view_transform = "Standard"; S.render.filepath = out; S.render.threads_mode = "FIXED"; S.render.threads = 4
bpy.ops.render.render(write_still=True); print("ok")
