"""A railway station at six in the evening. One man standing still.  blender -b -P bl_crowd.py -- first last step [spp] [scale%]
Also writes ren/crowd/heads.json: where every person is on the screen, frame by frame, so the edit can light them one at a time."""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from bird_model import *
from bpy_extras.object_utils import world_to_camera_view
A = sys.argv[sys.argv.index("--") + 1:]; F0, F1, ST = map(int, A[:3]); SPP = int(A[3]) if len(A) > 3 else 24; PC = int(A[4]) if len(A) > 4 else 100; OUT = f"{WORK}/ren/crowd"; os.makedirs(OUT, exist_ok=True)
s = reset((1920, 1080), SPP); s.render.resolution_percentage = PC; s.cycles.max_bounces = 4; s.cycles.diffuse_bounces = 2; s.cycles.glossy_bounces = 2; s.world.node_tree.nodes["Background"].inputs[0].default_value = (.10, .125, .17, 1); s.world.node_tree.nodes["Background"].inputs[1].default_value = .16
FOG = (.46, .27, .16); FD = 150.0
def fog(m, k=1.0):
    n, l = m.node_tree.nodes, m.node_tree.links; o = n["Material Output"]; src = o.inputs[0].links[0].from_socket; cd = n.new("ShaderNodeCameraData"); d = n.new("ShaderNodeMath"); d.operation = "DIVIDE"; d.inputs[1].default_value = -FD / k; e = n.new("ShaderNodeMath"); e.operation = "EXPONENT"; i = n.new("ShaderNodeMath"); i.operation = "SUBTRACT"; i.inputs[0].default_value = 1; l.new(cd.outputs["View Distance"], d.inputs[0]); l.new(d.outputs[0], e.inputs[0]); l.new(e.outputs[0], i.inputs[1]); em = n.new("ShaderNodeEmission"); em.inputs[0].default_value = (*FOG, 1); em.inputs[1].default_value = .50; mx = n.new("ShaderNodeMixShader"); l.new(i.outputs[0], mx.inputs[0]); l.new(src, mx.inputs[1]); l.new(em.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], o.inputs[0]); return m
def flat(nm, col, rough=.8, spec=.3): m, n, l, b = mat(nm); b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Specular IOR Level"].default_value = spec; return fog(m)
def emit(nm, col, p): m, n, l, b = mat(nm); b.inputs["Base Color"].default_value = (0, 0, 0, 1); b.inputs["Emission Color"].default_value = (*col, 1); b.inputs["Emission Strength"].default_value = p; return m
def box(c, d, m, rot=(0, 0, 0)): bpy.ops.mesh.primitive_cube_add(size=1, location=c, rotation=rot); o = bpy.context.object; o.scale = d; o.data.materials.append(m); return o
R = random.Random(6)
# ---- the hall
m, n, l, b = mat("floor"); tc = n.new("ShaderNodeTexCoord"); br = n.new("ShaderNodeTexBrick"); br.offset = 0; br.inputs["Scale"].default_value = 1; br.inputs["Brick Width"].default_value = 1.6; br.inputs["Row Height"].default_value = 1.6; br.inputs["Mortar Size"].default_value = .012; br.inputs["Color1"].default_value = (.16, .15, .14, 1); br.inputs["Color2"].default_value = (.12, .115, .11, 1); br.inputs["Mortar"].default_value = (.03, .03, .03, 1); l.new(tc.outputs["Object"], br.inputs[0]); l.new(br.outputs[0], b.inputs["Base Color"]); no = n.new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value = .7; no.inputs["Detail"].default_value = 8; l.new(tc.outputs["Object"], no.inputs["Vector"]); mr = n.new("ShaderNodeMapRange"); mr.inputs["To Min"].default_value = .16; mr.inputs["To Max"].default_value = .42; l.new(no.outputs[0], mr.inputs[0]); l.new(mr.outputs[0], b.inputs["Roughness"]); fog(m, .7)
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 30, 0)); f = bpy.context.object; f.scale = (120, 200, 1); bpy.ops.object.transform_apply(scale=True); f.data.materials.append(m)
stone = flat("stone", (.10, .092, .085), .9); dark = flat("iron", (.014, .013, .013), .6); HW, EY = 21, 74
for sd in (-1, 1):
    for i in range(9): y = -8 + i * 10; box((sd * HW, y, 6), (1.6, 2.0, 12), stone); box((sd * HW, y, 12.2), (2.2, 2.7, .5), stone); box((sd * HW, y, .4), (2.1, 2.5, .8), stone); box((sd * (HW + 6), y + 5, 7.5), (.4, 10, 15), dark)
    box((sd * HW, 32, 14), (2.0, 90, 3.2), stone)
sky = emit("sky", (1.0, .56, .27), 7.0); bpy.ops.mesh.primitive_plane_add(size=1, location=(0, EY + 6, 14), rotation=(math.pi / 2, 0, 0)); p = bpy.context.object; p.scale = (60, 40, 1); p.data.materials.append(sky); p.visible_shadow = False
RAD_ = 15.5; Z0 = 5.0                                                          # the great window: ribs of iron in a half circle
V, F_ = [], []; N = 48
for i in range(N + 1): a = math.pi * i / N; V += [(RAD_ * math.cos(a), EY, Z0 + RAD_ * math.sin(a)), (60 * math.cos(a), EY, Z0 + 46 * math.sin(a))]
for i in range(N): F_.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
k = len(V); V += [(-60, EY, Z0), (-RAD_, EY, Z0), (-RAD_, EY, 0), (-60, EY, 0), (RAD_, EY, Z0), (60, EY, Z0), (60, EY, 0), (RAD_, EY, 0)]; F_ += [(k, k + 1, k + 2, k + 3), (k + 4, k + 5, k + 6, k + 7)]
me = bpy.data.meshes.new("wall"); me.from_pydata(V, [], F_); w = bpy.data.objects.new("wall", me); bpy.context.collection.objects.link(w); me.materials.append(stone)
for i in range(1, 12): a = math.pi * i / 12; box((RAD_ / 2 * math.cos(a), EY + .1, Z0 + RAD_ / 2 * math.sin(a)), (RAD_, .3, .16), dark, (0, -a, 0))
for rr in (4.0, 8.0, 12.0, 15.4):
    for i in range(36): a = math.pi * (i + .5) / 36; box((rr * math.cos(a), EY + .1, Z0 + rr * math.sin(a)), (.14 if rr < 15 else .5, .32, rr * math.pi / 36 * 1.03), dark, (0, -a, 0))
for i in range(-5, 6): box((i * 3.1, EY + .1, Z0 / 2 + .6), (.16, .3, Z0 + 1.2), dark)
box((0, EY, Z0), (2 * RAD_, .6, .5), dark); box((0, EY, .5), (2 * RAD_, .5, 1.0), dark)
sun = bpy.data.lights.new("sun", "SUN"); sun.energy = 16; sun.color = (1, .60, .32); sun.angle = .012; so = bpy.data.objects.new("sun", sun); bpy.context.collection.objects.link(so); so.rotation_euler = (Vector((-.10, -1, -.185))).to_track_quat("-Z", "Y").to_euler()
box((-10.5, 42, 9.4), (9.5, .5, 2.7), dark); bd = emit("board", (.75, .85, 1.0), 1.0)
for i in range(6): [box((-14.2 + j * 1.25 + (j > 1) * .8, 41.72, 10.35 - i * .38), (R.choice((.5, .8, 1.0)), .03, .13), bd) for j in range(6)]
# ---- people
HIM = (0.0, 14.5); import people; Person = people.setup(flat, 6, HIM)
P = [Person(*HIM, math.pi, 0, 1.03, True)]
for i in range(300):
    y = R.uniform(-14, 72); x = R.uniform(-19, 19); 
    if math.hypot(x, y - 14.5) < 1.6: continue
    g = R.random(); ang = (R.gauss(0, .22) if g < .50 else math.pi + R.gauss(0, .22) if g < .84 else R.choice((-1, 1)) * math.pi / 2 + R.gauss(0, .35)); v = R.uniform(1.15, 1.75); h = R.gauss(.985, .05); P.append(Person(x, y, ang, v, h))
    if R.random() < .16: o = .62; P.append(Person(x + math.cos(ang) * o, y + math.sin(ang) * o, ang, v, R.uniform(.56, .80) if R.random() < .6 else R.gauss(.97, .05))); P[-1].ph = P[-2].ph + .3
cam = camera((3.2, -13.5, 6.6), (0, 17, 2.6), 36, 0); T_ = 11.2; heads = {}; hp = f"{OUT}/heads.json"
for f in range(F0, F1 + 1, ST):
    pth = f"{OUT}/{f:05d}.png"; t = f / 24; u = t / T_; e = u * u * (3 - 2 * u); cam.location = (3.2 - 2.4 * e, -13.5 + 5.5 * e, 6.6 - .6 * e); look(cam, (0, 17, 2.7 + .5 * e)); q = [p.pose((t - 10) * .50) for p in P]; bpy.context.view_layer.update(); hs = []
    for a, b in q:
        c = world_to_camera_view(s, cam, a); c2 = world_to_camera_view(s, cam, b)
        hs.append([round(c.x * 1920, 1), round((1 - c.y) * 1080, 1), round(c.z, 2), round(c2.x * 1920, 1), round((1 - c2.y) * 1080, 1)] if c.z > 1 and -.05 < c.x < 1.05 else None)       # everyone keeps their place in the list
    json.dump(hs, open(f"{OUT}/{f:05d}.json", "w"))
    if os.path.exists(pth): continue
    s.render.filepath = pth; bpy.ops.render.render(write_still=True); print("FRAME crowd", f, len(P), flush=True)
