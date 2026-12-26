"""The shore at Cortaillod, one locked camera, five moments in three thousand years.  blender -b -P bl_lake.py -- village posts mud now [--fast]
Each moment is rendered in separate light passes (sky, sun, fire) and again from under the water for its reflection."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from bird_model import *
import time
A = sys.argv[sys.argv.index("--") + 1:]; FAST = "--fast" in A; A = [a for a in A if a[0] != "-"]; EYE = 2.6; HZ = 600
def cube(loc, dim, rot=(0, 0, 0), m=None, col=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = bpy.context.object; o.scale = dim
    if m: o.data.materials.append(m)
    return o
def meshobj(name, V, F, m): me = bpy.data.meshes.new(name); me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.append(m); return o
class Heap:
    """Many small parts in one mesh."""
    def __init__(s): s.V, s.F = [], []
    def post(s, x, y, z0, z1, r, R, lean=.03, n=7, taper=.85):
        k = len(s.V); lx, ly = R.gauss(0, lean), R.gauss(0, lean); H = z1 - z0; seg = 4
        for j in range(seg + 1):
            u = j / seg; q = r * (1 - (1 - taper) * u) * R.uniform(.92, 1.08)
            for i in range(n): a = 6.2832 * i / n + .3; s.V.append((x + lx * H * u + q * math.cos(a), y + ly * H * u + q * math.sin(a), z0 + H * u + (R.uniform(-.05, .05) if j == seg else 0)))
        for j in range(seg):
            for i in range(n): a, b = k + j * n + i, k + j * n + (i + 1) % n; s.F.append((a, b, b + n, a + n))
        s.F.append(tuple(k + seg * n + i for i in range(n)))
    def box(s, c, d, M=None):
        k = len(s.V)
        for a in (-.5, .5):
            for b in (-.5, .5):
                for e in (-.5, .5): v = Vector((a * d[0], b * d[1], e * d[2])); v = (M @ v if M else v) + Vector(c); s.V.append(tuple(v))
        for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)): s.F.append(tuple(k + i for i in f))
    def make(s, name, m): return meshobj(name, s.V, s.F, m)
def noisy(name, c0, c1, scale, rough=.9, bump=.4, dist=.05, stretch=(1, 1, 1), detail=8):
    m, n, l, b = mat(name); t = n.new("ShaderNodeTexCoord"); mp = n.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = stretch; x = n.new("ShaderNodeTexNoise"); x.inputs["Scale"].default_value = scale; x.inputs["Detail"].default_value = detail; x.inputs["Roughness"].default_value = .65; r = n.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].position = .32; r.color_ramp.elements[1].position = .68; r.color_ramp.elements[0].color = (*c0, 1); r.color_ramp.elements[1].color = (*c1, 1); l.new(t.outputs["Object"], mp.inputs[0]); l.new(mp.outputs[0], x.inputs["Vector"]); l.new(x.outputs["Fac"], r.inputs[0]); l.new(r.outputs[0], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = rough; bp = n.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = bump; bp.inputs["Distance"].default_value = dist; l.new(x.outputs["Fac"], bp.inputs["Height"]); l.new(bp.outputs[0], b.inputs["Normal"]); return m
def glow(name, col, p): m, n, l, b = mat(name); b.inputs["Base Color"].default_value = (0, 0, 0, 1); b.inputs["Emission Color"].default_value = (*col, 1); b.inputs["Emission Strength"].default_value = p; return m
def person(H, x, y, z, h, R, face=0, sit=False):
    H.post(x, y, z, z + h * .50, .15 * h / 1.7, R, .01, 8, 1.15); H.post(x, y, z + h * .45, z + h * .83, .19 * h / 1.7, R, .02, 8, .78); H.post(x, y, z + h * .86, z + h * 1.0, .095, R, .0, 8, .8)
def house(P, W_, T, L_, x, y, rot, ln, wd, fz, R, lit):
    c, s = math.cos(rot), math.sin(rot); T2 = lambda a, b, z: (x + a * c - b * s, y + a * s + b * c, z); M = mathutils.Matrix.Rotation(rot, 3, "Z"); wh = R.uniform(1.75, 2.05); rh = wd * R.uniform(.72, .82)
    for i in range(int(ln / 1.5) + 1):
        for j in range(4): a = -ln / 2 + i * ln / int(ln / 1.5) + R.gauss(0, .07); b = -wd / 2 + j * wd / 3 + R.gauss(0, .06); q = T2(a, b, 0); P.post(q[0], q[1], -.0, fz + (R.uniform(.0, .25) if j in (0, 3) and R.random() < .3 else 0), R.uniform(.075, .125), R)
    P.box(T2(0, 0, fz), (ln + .9, wd + .8, .13), M)
    for i in range(int((ln + .9) / .28)): P.box(T2(-ln / 2 - .4 + i * .28, 0, fz + .08), (.24, wd + .8 + R.uniform(-.1, .35), .05), M)
    n = int(ln / .22)
    for sd in (-1, 1):                                                         # plank walls, slightly uneven, with gaps where the light gets out
        for i in range(n): a = -ln / 2 + (i + .5) * ln / n; W_.box(T2(a, sd * wd / 2 + R.gauss(0, .012), fz + wh / 2 + .1), (ln / n * R.uniform(.82, .97), .05, wh + R.uniform(-.04, .04)), M)
    m = int(wd / .22)
    for sd in (-1, 1):
        for i in range(m):
            b = -wd / 2 + (i + .5) * wd / m; hh = wh + rh * (1 - abs(b) / (wd / 2)) * .96
            if sd == -1 and abs(b) < .42 and lit is not None: W_.box(T2(sd * ln / 2, b, fz + 1.75 + (hh - 1.75) / 2 + .1), (.05, wd / m * .94, hh - 1.75), M)      # doorway
            else: W_.box(T2(sd * ln / 2 + R.gauss(0, .012), b, fz + hh / 2 + .1), (.05, wd / m * R.uniform(.84, .97), hh), M)
    # thatch: thick, combed, ragged at the eaves
    nu, nv = 60, 26; ov = .75; k = len(T.V)
    for sd in (-1, 1):
        k = len(T.V)
        for i in range(nu + 1):
            for j in range(nv + 1):
                a = -ln / 2 - .7 + i * (ln + 1.4) / nu; v = j / nv; b = v * (wd / 2 + ov); z = fz + wh + rh + .35 - v * (rh + ov * rh / (wd / 2)) * (1 - .06 * math.sin(v * 3.1)); z += .05 * math.sin(a * 9 + j) * .3 + R.gauss(0, .035) + (.10 * math.sin(a * .7 + x) + .05 * math.sin(a * 2.3 + y)) + (R.uniform(-.22, .03) if j == nv else 0) + .05 * ((j % 6) < 1); T.V.append(T2(a, sd * b, z))
        for i in range(nu):
            for j in range(nv): q = k + i * (nv + 1) + j; T.F.append((q, q + 1, q + nv + 2, q + nv + 1) if sd > 0 else (q, q + nv + 1, q + nv + 2, q + 1))
    for i in range(int((ln + 1.2) / .55)): q = T2(-ln / 2 - .6 + i * .55, 0, fz + wh + rh + .42); T.box(q, (.10, .9, .12), mathutils.Matrix.Rotation(rot + R.gauss(0, .1), 3, "Z") @ mathutils.Matrix.Rotation(R.choice((-.7, .7)), 3, "X"))
    if lit: L_.box(T2(0, 0, fz + .7), (ln * .5, wd * .4, .5), M); d = bpy.data.lights.new("fire", "POINT"); d.energy = 130 * lit; d.color = (1, .48, .16); d.shadow_soft_size = .35; o = bpy.data.objects.new("fire", d); bpy.context.collection.objects.link(o); o.location = T2(ln * .12, 0, fz + .9); FIRES.append(o)
def piles(H, R, seed, lo, hi, dens=1.0, broken=True):
    for (x, y, rot, ln, wd) in PLAN:
        c, s = math.cos(rot), math.sin(rot)
        for i in range(int(ln / 1.5) + 1):
            for j in range(4):
                if R.random() > dens: continue
                a = -ln / 2 + i * ln / int(ln / 1.5) + R.gauss(0, .1); b = -wd / 2 + j * wd / 3 + R.gauss(0, .08); H.post(x + a * c - b * s, y + a * s + b * c, 0, R.uniform(lo, hi) * (R.uniform(.25, 1) if broken else 1), R.uniform(.07, .12), R, .06, 7, R.uniform(.35, .8))
    for (x, y) in FENCE:
        if R.random() < dens: H.post(x, y, 0, R.uniform(lo, hi) * R.uniform(.2, .8), R.uniform(.06, .10), R, .09, 7, R.uniform(.3, .8))
R0 = random.Random(1010); PLAN = []; FIRES = []
for row in range(6):                                                           # rows of houses, as in the plan of the site
    d = 98 + row * 13.5; k0 = -.345 * d; n = 7 + row // 2
    for k in range(n): PLAN.append((k0 + k * (6.9 + .15 * row) + (row % 2) * 2.6 + R0.gauss(0, .45), d + R0.gauss(0, .8), math.radians(90 - 14) + R0.gauss(0, .05), R0.uniform(7.0, 9.2), R0.uniform(4.3, 5.2)))
PLAN = [p for p in PLAN if p[0] < .085 * p[1] - 2.5]; FENCE = [(-20 + i * .95 + R0.gauss(0, .16), 60 + 6 * math.sin(i * .05) + R0.gauss(0, .35)) for i in range(46)]
def crowd(seed=2):
    import people
    def flat(nm, col, rough=.8, spec=.3): m, n, k, b = mat(nm); b.inputs["Base Color"].default_value = (*[c * .8 for c in col], 1); b.inputs["Roughness"].default_value = rough; return m
    return people.setup(flat, seed)
def build(what):
    Person = crowd(); put = lambda x, y, z, ang, h, dress="coat", hat=False: (lambda p: (p.pose(0), hat or (p.hat and setattr(p.hat, "hide_render", True))))(Person(x, y, ang, 0, h, True, dress, z))
    R = random.Random(7); wood = noisy("wood", (.030, .024, .019), (.115, .092, .072), 5, stretch=(6, 6, .7)); plank = noisy("plank", (.040, .030, .022), (.15, .115, .085), 4, stretch=(5, 5, .5)); grey = noisy("grey", (.025, .026, .027), (.15, .148, .14), 6, stretch=(7, 7, .6)); black = noisy("black", (.006, .006, .006), (.040, .036, .032), 9, .45, stretch=(7, 7, .7))
    if what == "village":
        thatch = noisy("thatch", (.050, .042, .030), (.20, .165, .112), 7, .95, .8, .06, (9, 1.5, 1.5)); P, Wl, T, L = Heap(), Heap(), Heap(), Heap()
        for i, p in enumerate(PLAN): house(P, Wl, T, L, *p[:2], p[2], p[3], p[4], 1.55 + R.uniform(-.1, .12), R, R.choice((1.0, .7, .5, .35)) if R.random() < .72 else 0)
        for (x, y) in FENCE: P.post(x, y, 0, R.uniform(.9, 1.7), R.uniform(.06, .10), R, .05, 7, .7)
        for i in range(66): x = -34 + i * .72; P.box((x, 86 + .8 * math.sin(i * .11) + R.gauss(0, .02), 1.42 + R.gauss(0, .015)), (.66, 2.2 + R.uniform(-.2, .3), .09)); (i % 4 == 0) and [P.post(x, 86 + .8 * math.sin(i * .11) + q, 0, 1.45 + (.75 if R.random() < .3 else 0), .10, R) for q in (-.9, .9)]
        put(9.7, 86.0, 1.47, 2.9, .98); put(8.95, 86.05, 1.47, 3.3, .60, "dress")       # a father and a child, on the walkway
        k = 40; V = []; F = []; 
        for i in range(k + 1): u = i / k * 2 - 1; w = .42 * (1 - abs(u) ** 3.2); [V.append((13.4 + u * 3.1, 70 + q[0] * w + u * .5, q[1] + .10 * abs(u) ** 3)) for q in ((-1, .36), (-.75, .0), (.75, .0), (1, .36))]
        for i in range(k): [F.append((i * 4 + j, i * 4 + j + 1, i * 4 + j + 5, i * 4 + j + 4)) for j in range(3)]
        meshobj("boat", V, F, wood); P.make("posts", wood); Wl.make("walls", plank); T.make("thatch", thatch); L.make("embers", glow("ember", (1, .42, .12), .6))
    elif what in ("posts", "boat"):
        H = Heap(); piles(H, R, 3, 1.1, 2.7, .80); H.make("old", grey)
        k = 40; V = []; F = []; bx, by = 9.6, 58.0
        for i in range(k + 1): u = i / k * 2 - 1; w = .44 * (1 - abs(u) ** 3.0); [V.append((bx + u * 3.1, by + q[0] * w + u * .8, q[1] + .16 * abs(u) ** 3)) for q in ((-1, .38), (-.72, .0), (.72, .0), (1, .38))]
        for i in range(k): [F.append((i * 4 + j, i * 4 + j + 1, i * 4 + j + 5, i * 4 + j + 4)) for j in range(3)]
        meshobj("boat", V, F, wood); p = Person(bx + .45, by + .10, 1.95, 0, .98, True, "coat", -.42); p.pose(0); T = mathutils.Matrix.Translation; piv = Vector((bx + .45, by + .10, .46)); lean = T(piv) @ mathutils.Matrix.Rotation(.50, 4, Vector((math.cos(1.95 - 0), math.sin(1.95), 0))) @ T(-piv)       # sitting in the boat, leaning over the side
        for o in [p.body, p.head, p.hair] + [q for a in p.arms for q in a]: o.matrix_world = lean @ o.matrix_world
        for a in p.legs: [setattr(q, "hide_render", True) for q in a]
        for ua, la in p.arms: ua.matrix_world = ua.matrix_world @ mathutils.Matrix.Rotation(-.55, 4, "X"); la.matrix_world = ua.matrix_world @ T((0, 0, -.285)) @ mathutils.Matrix.Rotation(-.35, 4, "X")
    elif what == "mud":
        n = 300; V, F = [], []; from mathutils import noise
        for i in range(n + 1):
            for j in range(n + 1):
                y = 12.0 + 140 * (j / n) ** 1.8; x = (-.42 + .84 * i / n) * y; z = .62 - .0062 * y + .16 * noise.noise(Vector((x * .16, y * .16, 2))) + .06 * noise.noise(Vector((x * .7, y * .7, 5))) + .018 * noise.noise(Vector((x * 3.5, y * 3.5, 9))); V.append((x, y, z))
        for i in range(n): [F.append((i * (n + 1) + j, (i + 1) * (n + 1) + j, (i + 1) * (n + 1) + j + 1, i * (n + 1) + j + 1)) for j in range(n)]
        mu = noisy("mud", (.018, .016, .014), (.085, .076, .064), 1.6, .42, .6, .05); g = meshobj("mud", V, F, mu); [setattr(f, "use_smooth", True) for f in g.data.polygons]; H = Heap(); piles(H, R, 3, .35, 1.25, .92); 
        for _ in range(60): H.post(R.uniform(-13, 14), R.uniform(24, 58), 0, R.uniform(.45, 1.1), R.uniform(.06, .11), R, .10, 7, R.uniform(.3, .7))
        H.make("stubs", black); [put(x, y, .60 - .0062 * y, ang, h, "coat") for x, y, ang, h in ((9.2, 62, .4, 1.0), (10.25, 62.5, -.9, .97), (15.5, 74, 2.2, .98), (-5.5, 78, 1.2, .97))]
        for x, y, h in ((9.2, 62, 1.0), (10.25, 62.5, .97), (15.5, 74, .98), (-5.5, 78, .97)): z0 = .60 - .0062 * y; T_ = Heap(); T_.post(x, y, z0 + 1.71 * h, z0 + 1.735 * h, .135, R, 0, 18, 1); T_.post(x, y, z0 + 1.73 * h, z0 + 1.93 * h, .090, R, 0, 18, 1.02); T_.make("hat", black)
        SN = noisy("snow", (.55, .58, .62), (.80, .83, .87), 2, .8, .3); V, F = [], []
        for i in range(n + 1):
            for j in range(n + 1): x_, y_, z_ = g.data.vertices[i * (n + 1) + j].co; V.append((x_, y_, z_ + .16 * (noise.noise(Vector((x_ * .23, y_ * .10, 11))) + .55 * noise.noise(Vector((x_ * 1.1, y_ * .55, 4))) - .22)))
        for i in range(n): [F.append((i * (n + 1) + j, (i + 1) * (n + 1) + j, (i + 1) * (n + 1) + j + 1, i * (n + 1) + j + 1)) for j in range(n)]
        sno = meshobj("snowlay", V, F, SN); [setattr(f, "use_smooth", True) for f in sno.data.polygons]
    elif what == "now":
        con = noisy("concrete", (.16, .16, .165), (.30, .30, .30), 1.5, .7, .1); dark = noisy("steel", (.012, .012, .014), (.03, .03, .033), 3, .4, 0); P, C, G = Heap(), Heap(), Heap()
        X0, Y0 = -36, 112
        for i in range(10): [P.post(X0 + i * 4.1, Y0 + q, 0, 2.4, .15, R, 0, 10, 1) for q in (0, 10)]            # the museum: a long lit room, on legs, over the same mud
        C.box((X0 + 18.5, Y0 + 5, 2.5), (39.5, 13, .38)); C.box((X0 + 18.5, Y0 + 5, 6.5), (41, 14.5, .5)); [P.box((X0 - .6 + i * 1.9, Y0 - 1.2, 4.45), (.09, .12, 3.6)) for i in range(21)]; G.box((X0 + 21.5, Y0 + 10, 4.45), (31.5, .2, 3.5)); C.box((X0 + 2.6, Y0 + 5, 4.5), (8.5, 11, 3.6)); [P.box((X0 + 9 + i * 3.7, Y0 + 5.5, 3.5), (1.1, .6, 1.6)) for i in range(8)]; [put(X0 + 14.3 + i * 6.3, Y0 + 2.2, 2.7, 3.0 + i, .98, d) for i, d in enumerate(("coat", "dress", "short"))]
        for i in range(60): P.box((2 + i * .62, 76 + i * .10, 1.05), (.57, 2.2, .09))
        for i in range(17): [P.post(2 + i * 2.3, 76 + i * .37 + q, 0, 1.05 if q > 0 else 2.1, .075, R, 0, 9, 1) for q in (-1.05, 1.05)]
        for z in (1.6, 2.08): P.box((20.3, 77.95, z), (37.5, .04, .04), mathutils.Matrix.Rotation(math.atan(.1613), 3, "Z"))
        put(13.2, 78.0, 1.10, 2.5, 1.02)
        P.make("steel", dark); C.make("concrete", con); G.make("lit", glow("lit", (1, .80, .55), 2.2)); H = Heap(); piles(H, R, 3, .2, .9, .16); H.make("old", grey)
        for i in range(4): d = bpy.data.lights.new("fire", "AREA"); d.energy = 420; d.color = (1, .80, .56); d.size = 4; o = bpy.data.objects.new("fire", d); bpy.context.collection.objects.link(o); o.location = (X0 + 9 + i * 8.2, Y0 + 4.5, 6.0); FIRES.append(o)
def shoot(what):
    global FIRES; FIRES = []; s = reset((1920, 1080), 40 if FAST else 110, True); s.view_settings.view_transform = "Raw"; s.view_settings.look = "None"; s.render.image_settings.file_format = "OPEN_EXR"; s.render.image_settings.color_depth = "16"; s.render.image_settings.color_mode = "RGBA"; build(what)
    em = [(m, m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"], m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value) for m in bpy.data.materials if m.use_nodes and m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value > 0 and m.name in ("ember", "lit")]
    sun = bpy.data.lights.new("sun", "SUN"); sun.angle = .03; so = bpy.data.objects.new("sun", sun); bpy.context.collection.objects.link(so); so.rotation_euler = (math.radians(-80), 0, math.radians(-16)); bg = s.world.node_tree.nodes["Background"]; c = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(co); s.camera = co; c.sensor_width = 36; c.lens = 18 / math.tan(math.radians(44 * 1920 / 2304 / 2)); c.clip_end = 500; sh = (HZ - 540) / 1920
    for side in ("up", "dn"):
        co.location = (0, 0, EYE if side == "up" else -EYE); co.rotation_euler = (math.pi / 2, 0, 0); c.shift_y = sh if side == "up" else -sh
        for p in ("sky", "sun", "fire"):
            bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = 1.0 if p == "sky" else 0; sun.energy = 3.0 if p == "sun" else 0
            if p == "fire" and not FIRES: continue
            for o in FIRES: o.hide_render = p != "fire"
            for m, i, v in em: i.default_value = v if p == "fire" else 0
            if side == "dn": s.cycles.samples = 24
            else: s.cycles.samples = 40 if FAST else 110
            s.render.filepath = f"{WORK}/ren/lake_{what}_{side}_{p}.exr"; t = time.time(); bpy.ops.render.render(write_still=True); print("SHOT", what, side, p, "%.0fs" % (time.time() - t), flush=True)
for a in A: shoot(a)
