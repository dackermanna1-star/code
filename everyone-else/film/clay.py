"""White-clay dioramas, rendered with Blender Cycles.
usage: python clay.py SHOT OUTDIR [first last step] [--w 1280 --spp 12]"""
import bpy, sys, math, random, os, time, numpy as np
from mathutils import Vector, noise
A = sys.argv; SHOT, OUT = A[1], A[2]
opt = lambda k, d: type(d)(A[A.index(k) + 1]) if k in A else d
RW, SPP = opt("--w", 1280), opt("--spp", 12); FPS = 12          # animated 'on twos', like stop motion
R = random.Random(4)
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene

def mat(name, col=.72, rough=.92, emit=None, power=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    c = (col,) * 3 if isinstance(col, (int, float)) else col
    b.inputs["Base Color"].default_value = (*c, 1); b.inputs["Roughness"].default_value = rough
    if emit: b.inputs["Emission Color"].default_value = (*emit, 1); b.inputs["Emission Strength"].default_value = power
    return m
CLAY = mat("clay", .74); GROUND = mat("ground", .20); DARK = mat("dark", .16); STONE = mat("stone", .60); SNOW = mat("snow", .84)
EMB = (1.0, .20, .07); ICE = (.16, .55, 1.0); WARM = (1.0, .62, .28)
def mesh(name, v, f, m, loc=(0, 0, 0), rot=0, smooth=True, scale=1):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, p)) for p in v], [], f); me.materials.append(m)
    if smooth: me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me); o.location = loc; o.rotation_euler = (0, 0, rot); o.scale = (scale,) * 3; S.collection.objects.link(o); return o
def inst(src, loc, rot=0, scale=1, m=None):
    o = bpy.data.objects.new(src.name, src.data); o.location = loc; o.rotation_euler = (0, 0, rot); o.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    S.collection.objects.link(o)
    if m: o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = m
    return o
def lathe(prof, n=20, sx=1, sy=1):
    v, f = [], []
    for r, z in prof: v += [(r * sx * math.cos(6.2832 * i / n), r * sy * math.sin(6.2832 * i / n), z) for i in range(n)]
    for k in range(len(prof) - 1): f += [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for i in range(n)]
    f += [tuple(reversed(range(n))), tuple(range((len(prof) - 1) * n, len(prof) * n))]; return v, f
def join(*parts):
    V, F = [], []
    for (v, f), (dx, dy, dz) in parts:
        k = len(V); V += [(a + dx, b + dy, c + dz) for a, b, c in v]; F += [tuple(i + k for i in q) for q in f]
    return V, F
def box(x0, x1, y0, y1, z0, z1): return [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
sphere = lambda r, sz=1.0: lathe([(max(.002, r * math.sin(a)), -r * sz * math.cos(a)) for a in np.linspace(.03, 3.11, 12)], 16)
# ---- people -------------------------------------------------------------
BONNET = lambda: ([(-z * 1.0 + .02, y, x) for x, y, z in lathe([(.02, .150), (.075, .138), (.118, .085), (.132, .02), (.130, -.045), (.146, -.075), (.140, -.082), (.115, -.05)], 18)[0]], lathe([(.02, .150), (.075, .138), (.118, .085), (.132, .02), (.130, -.045), (.146, -.075), (.140, -.082), (.115, -.05)], 18)[1])
SHAWL = lambda: lathe([(.262, -.10), (.268, -.085), (.262, .06), (.245, .17), (.19, .27), (.10, .345), (.07, .36)], 22, 1, .86)
def woman():  # long skirt, shawl, linen cap
    b = lathe([(.33, 0), (.345, .03), (.30, .35), (.23, .75), (.155, .98), (.15, 1.02), (.19, 1.12), (.225, 1.27), (.215, 1.37), (.12, 1.45), (.06, 1.49)], 22, 1, .8)
    return join((b, (0, 0, 0)), (sphere(.112, 1.12), (.012, 0, 1.585)), (BONNET(), (-.03, 0, 1.60)), (SHAWL(), (0, 0, 1.12)))
def woman_sit():  # sitting, facing +x
    t = lathe([(.17, .45), (.165, .62), (.155, .75), (.20, .87), (.225, 1.0), (.21, 1.1), (.12, 1.17), (.06, 1.2)], 22, 1, .85)
    lap = lathe([(.17, -.06), (.20, .06), (.21, .25), (.20, .44), (.14, .50)], 16); lap = ([(c, a * 1.05, b * .72 + .53) for a, b, c in lap[0]], [tuple(reversed(q)) for q in lap[1]])
    sk = lathe([(.30, -.04), (.28, .15), (.22, .40), (.17, .58), (.08, .64)], 20, .72, 1)
    return join((t, (0, 0, 0)), (lap, (0, 0, 0)), (sk, (.43, 0, 0)), (sphere(.112, 1.12), (.035, 0, 1.30)), (BONNET(), (-.008, 0, 1.315)), (SHAWL(), (0, 0, .84)))
def person(): return join((lathe([(.13, 0), (.15, .03), (.155, .45), (.17, .85), (.165, .95), (.19, 1.1), (.215, 1.3), (.20, 1.42), (.09, 1.49), (.055, 1.53)], 18, .78, 1.08), (0, 0, 0)), (sphere(.108, 1.18), (.01, 0, 1.64)))
# ---- nature --------------------------------------------------------------
def tree(seed, h=5.5):
    r = random.Random(seed); V, F = [], []
    def limb(p, d, ln, rad, dep):
        q = p; n = 6 if dep < 2 else 4; seg = 4 if dep < 2 else 3; k0 = None
        for s in range(seg + 1):
            u = d.orthogonal().normalized(); w = d.cross(u); rr = rad * (1 - .5 * s / seg); k = len(V)
            for i in range(n): a = 6.2832 * i / n; V.append(tuple(q + (u * math.cos(a) + w * math.sin(a)) * rr))
            if k0 is not None: F.extend([(k0 + i, k0 + (i + 1) % n, k + (i + 1) % n, k + i) for i in range(n)])
            k0 = k
            if s < seg:
                d = (d + Vector((r.uniform(-.22, .22), r.uniform(-.22, .22), r.uniform(-.05, .17)))).normalized(); q = q + d * ln / seg
                if dep < 5 and s >= (1 if dep == 0 else 0):
                    for _ in range(1 if dep < 1 else r.choice([1, 1, 2])):
                        a = r.uniform(0, 6.28); o = (d * r.uniform(.5, .9) + Vector((math.cos(a), math.sin(a), r.uniform(.05, .5))) * .8).normalized(); limb(q, o, ln * r.uniform(.5, .72), rr * .55, dep + 1)
    limb(Vector((0, 0, -.1)), Vector((0, 0, 1)), h * .62, .15, 0); return V, F
def bush(seed, rx=.62, rz=.95):
    V, F = [], []; r = random.Random(seed)
    for _ in range(430):                       # bare winter hedge: hundreds of thin twigs
        z = r.uniform(0, rz * .75); p = Vector((r.uniform(-rx, rx), r.gauss(0, .13) * (1.25 - .5 * z), z)); d = Vector((r.gauss(0, .55), r.gauss(0, .55), r.uniform(.25, 1.3))).normalized(); ln = r.uniform(.18, .46) * (1.15 - .35 * z / rz); w = r.uniform(.006, .0135)
        u = d.orthogonal().normalized(); q = d.cross(u); e = p + d * ln + Vector((r.uniform(-.05, .05), r.uniform(-.05, .05), 0)); k = len(V)
        V += [tuple(p + u * w), tuple(p - u * w * .5 + q * w * .87), tuple(p - u * w * .5 - q * w * .87), tuple(e)]; F += [(k, k + 1, k + 3), (k + 1, k + 2, k + 3), (k + 2, k, k + 3)]
    return V, F
lane = lambda x: 1.9 * math.sin(x * .115) + .8 * math.sin(x * .27 + 1)           # centre line of the road
def gz(x, y):
    d = abs(y - lane(x)); base = .75 * noise.noise(Vector((x * .055, y * .055, 1.3))) + 1.1 * noise.noise(Vector((x * .021, y * .03, 7))); fine = .035 * noise.noise(Vector((x * 1.4, y * 1.4, 0)))
    k = min(1, max(0, (d - .75) / 1.1)); k = k * k * (3 - 2 * k); rut = -.035 * math.exp(-((d - .38) / .13) ** 2)
    return base * (.55 + .45 * k) + fine * (.5 + k) + .17 * k + rut + .022 * noise.noise(Vector((x * 5, y * 5, 3)))
def terrain(x0, x1, y0, y1, st):
    nx, ny = int((x1 - x0) / st) + 1, int((y1 - y0) / st) + 1; V = [(x0 + i * st, y0 + j * st, gz(x0 + i * st, y0 + j * st)) for j in range(ny) for i in range(nx)]
    return V, [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(ny - 1) for i in range(nx - 1)]
def cottage(loc, rot, lit=EMB, power=16, L=7.0, D=4.2, H=2.9, name="house"):
    x, y = L / 2, D / 2; rh = H + 2.3; v, f = box(-x, x, -y, y, -1, H); k = 8; v += [(-x, 0, rh), (x, 0, rh)]; f = f[:1] + f[2:] + [(7, 4, 8), (5, 6, 9)]
    o = [mesh(name, v, f, STONE, loc, rot, False)]
    e = .32; o.append(mesh("roof", [(-x - e, -y - e, H - .28), (x + e, -y - e, H - .28), (x + e, 0, rh + .12), (-x - e, 0, rh + .12), (x + e, y + e, H - .28), (-x - e, y + e, H - .28)] + [(-x - e, -y - e, H - .45), (x + e, -y - e, H - .45), (x + e, y + e, H - .45), (-x - e, y + e, H - .45), (-x - e, 0, rh - .08), (x + e, 0, rh - .08)], [(0, 1, 2, 3), (3, 2, 4, 5), (6, 10, 11, 7), (10, 9, 8, 11), (0, 6, 7, 1), (5, 4, 8, 9), (0, 3, 10, 6), (3, 5, 9, 10), (1, 7, 11, 2), (2, 11, 8, 4)], SNOW, loc, rot, False))
    for cx in (-x + .55, x - .55): o.append(mesh("chim", *box(cx - .38, cx + .38, -.32, .32, H, rh + 1.0), STONE, loc, rot, False))
    G = mat("glass", .05); W = mat("lit", .5, 1, lit, power)
    for i, (wx, wz) in enumerate([(-2.2, .95), (0.95, .95), (2.4, .95), (-2.2, 2.05), (2.4, 2.05)]):
        on = i == 1 if power else False
        o.append(mesh("frame", *box(wx - .44, wx + .44, -y - .06, -y + .02, wz - .08, wz + .74), CLAY, loc, rot, False)); o.append(mesh("win", *box(wx - .35, wx + .35, -y - .075, -y - .05, wz, wz + .66), W if on else G, loc, rot, False)); o.append(mesh("mull", *box(wx - .02, wx + .02, -y - .1, -y - .07, wz, wz + .66), CLAY, loc, rot, False)); o.append(mesh("mull", *box(wx - .35, wx + .35, -y - .1, -y - .07, wz + .31, wz + .35), CLAY, loc, rot, False))
    o.append(mesh("door", *box(-.85, -.05, -y - .07, -y, 0, 1.75), DARK, loc, rot, False))
    if power:
        L_ = bpy.data.lights.new("win", "AREA"); L_.energy = power * 7; L_.color = lit; L_.size = .7; ob = bpy.data.objects.new("winl", L_); p = Vector((1.3, -y - .25, 1.3)); p.rotate(o[0].rotation_euler); ob.location = Vector(loc) + p; ob.rotation_euler = (math.radians(72), 0, rot); S.collection.objects.link(ob); o.append(ob)
    return o
def church(loc, rot):
    v, f = join((box(-1.6, 1.6, -1.6, 1.6, -1, 8), (0, 0, 0)), (box(1.6, 9, -2.2, 2.2, -1, 3.6), (0, 0, 0))); mesh("church", v, f, STONE, loc, rot, False); mesh("spire", [(-1.5, -1.5, 8), (1.5, -1.5, 8), (1.5, 1.5, 8), (-1.5, 1.5, 8), (0, 0, 14.5)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], SNOW, loc, rot, False)
    mesh("nave", [(1.6, -2.4, 3.5), (9.2, -2.4, 3.5), (9.2, 0, 5.6), (1.6, 0, 5.6), (9.2, 2.4, 3.5), (1.6, 2.4, 3.5)], [(0, 1, 2, 3), (3, 2, 4, 5), (1, 4, 2)], SNOW, loc, rot, False)
def stile(loc, rot):
    p = [box(-.07, .07, -.62, -.50, -.3, 1.25), box(-.07, .07, .50, .62, -.3, 1.25), box(-.035, .035, -.6, .6, .92, 1.04), box(-.035, .035, -.6, .6, .60, .70), box(-.42, .42, -.17, .17, .42, .475), box(-.38, -.28, -.1, .1, -.2, .42), box(.28, .38, -.1, .1, -.2, .42)]
    return mesh("stile", *join(*[(q, (0, 0, 0)) for q in p]), CLAY, loc, rot, False)
def area(loc, tgt, e, size, col=(1, 1, 1)):
    L = bpy.data.lights.new("a", "AREA"); L.energy = e; L.size = size; L.color = col; o = bpy.data.objects.new("a", L); o.location = loc; o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o); return o
def world(c=(.55, .62, .75), s=.12): w = bpy.data.worlds.new("w"); S.world = w; w.cycles_visibility.camera = False; w.use_nodes = True; b = w.node_tree.nodes["Background"]; b.inputs[0].default_value = (*c, 1); b.inputs[1].default_value = s
STX = 14.0
def countryside(lit=EMB, power=16, seed=0, stile_on=True, far_church=True):
    global SITY
    mesh("land", *terrain(-26, 58, -26, 30, .24), GROUND)
    B = [mesh("bush", *bush(i), CLAY, (0, 0, -50)) for i in range(5)]; T = [mesh("tree", *tree(i + 3 + seed), CLAY, (0, 0, -50)) for i in range(4)]
    r = random.Random(9 + seed); x = -8
    while x < 56:
        for s in (1, -1):
            y = lane(x) + s * 1.95
            if not (s == 1 and stile_on and abs(x - STX) < 1.05) and not (x < 3 and s == 1): inst(r.choice(B), (x, y, gz(x, y) - .02), r.uniform(0, 6.3) if False else r.choice([0, 3.14]) + .115 * 1.9 * math.cos(x * .115), (r.uniform(.8, 1.1), r.uniform(.8, 1.1), r.uniform(.75, 1.25)))
        x += .72
    for _ in range(30):
        x, y = r.uniform(-20, 56), r.choice([-1, 1]) * r.uniform(3.2, 22); y += lane(x)
        if abs(x) < 9 and abs(y - 5) < 9 or (abs(x - STX) < 3.5 and 0 < y < 9): continue
        if SHOT == 'walk' and y < lane(x) and -14 < x < 22: continue                     # keep the foreground clear
        inst(r.choice(T), (x, y, gz(x, y)), r.uniform(0, 6.28), r.uniform(.7, 1.35))
    cottage((0, 6.2, gz(0, 6) + .02), 0.12, lit, power)
    if far_church: church((49, lane(49) + 9, gz(49, 12)), .5); cottage((43, lane(43) + 6.5, gz(43, 8)), .3, lit, 0); cottage((41, lane(41) - 6, gz(41, -5)), 2.9, lit, 0)
    SITY = lane(STX) + 1.75
    if stile_on: stile((STX, SITY + .1, gz(STX, SITY)), math.pi / 2)
    area((30, 24, 15), (13, 0, 0), 8200, 5, (.86, .92, 1)); area((-16, -22, 16), (13, 1, 0), 1300, 12, (.62, .74, 1)); world((.45, .58, .85), .045)
def bake(objs, fn, n):   # keyframe every rendered frame
    for f in range(n):
        for i, o in enumerate(objs):
            loc, rz, hide = fn(i, f / FPS); o.location = loc; o.rotation_euler[2] = rz; o.keyframe_insert("location", frame=f); o.keyframe_insert("rotation_euler", frame=f)
            o.hide_render = hide; o.keyframe_insert("hide_render", frame=f)
def walk(i, x, sp=1.25, t=0, side=.42, dx=-.38):      # dx: how far the second woman is ahead of the first, so they never line up in the lens
    y = lane(x) + (side if i == 0 else -side * .6) ; h = math.atan2(lane(x + .1) - lane(x), .1) * (1 if sp > 0 else 1) + (0 if sp > 0 else math.pi); b = abs(math.sin(t * 5.6 + i * 1.3)) * .028
    return (x + (0 if i == 0 else dx), y, gz(x, y) + b), h + .05 * math.sin(t * 5.6 + i), False
sm = lambda x: max(0, min(1, x)) ** 2 * (3 - 2 * max(0, min(1, x)))
CAM = None; D = 10; POSE = A[A.index('--pose') + 1] if '--pose' in A else None
def cam(keys, lens=50, fstop=1.4):
    """keys: [(t, pos, look)] eased between"""
    c = bpy.data.cameras.new("c"); global CAM; CAM = bpy.data.objects.new("c", c); S.collection.objects.link(CAM); S.camera = CAM; c.lens = lens; c.dof.use_dof = True; c.dof.aperture_fstop = fstop
    for f in range(int(D * FPS) + 1):
        t = f / FPS; k = 0
        while k < len(keys) - 2 and t > keys[k + 1][0]: k += 1
        a, b = keys[k], keys[k + 1]; u = (t - a[0]) / (b[0] - a[0]); u = u if len(keys) == 2 else sm(u); u = max(0, min(1, u)); u = .5 * u + .5 * sm(u)
        p = Vector(a[1]).lerp(Vector(b[1]), u); q = Vector(a[2]).lerp(Vector(b[2]), u); p += Vector((noise.noise(Vector((t * .3, 0, 0))), noise.noise(Vector((0, t * .3, 5))), noise.noise(Vector((9, 0, t * .3))))) * .02 * (p - q).length * .12
        CAM.location = p; CAM.rotation_euler = (q - p).to_track_quat('-Z', 'Y').to_euler(); c.dof.focus_distance = (q - p).length
        CAM.keyframe_insert("location", frame=f); CAM.keyframe_insert("rotation_euler", frame=f); c.dof.keyframe_insert("focus_distance", frame=f)

# ============================================================== shots
def two(sit=False): return [mesh("w", *(woman_sit() if sit else woman()), SNOW), mesh("w2", *(woman_sit() if sit else woman()), SNOW, scale=.94)]
def seat(i): x = STX + (-.29 if i == 0 else .30); return (x, SITY - .02, gz(STX, SITY) + .02), -math.pi / 2 + (.10 if i else -.14)
if SHOT == "cottage":
    D = 17; countryside(); cam([(0, (13, -17, 7.5), (1.5, 5, 1.8)), (17, (6.5, -7.5, 3.0), (1.2, 4.6, 1.6))], 45, .9)
elif SHOT == "walk":
    D = 13; countryside(); area((6, -14, 12), (8, 1, 0), 900, 5, (.9, .95, 1)); w = two(); bake(w, lambda i, t: walk(i, 1.5 + t * .92, 1, t, dx=.45), D * FPS + 1)
    cam([(0, (-6, -13, 10.5), (4.5, 1, .6)), (13, (6, -10, 7.2), (12.2, 1.5, .7))], 42, .8)
elif SHOT == "sit":
    D = 24; countryside(); area((STX - 5.5, SITY - 6.5, 5.5), (STX, SITY, 1), 620, 2.2, (.93, .96, 1)); w = two(); s = two(True); T0 = 4.6
    bake(w, lambda i, t: (*walk(i, min(STX - (.15 if i else .30), STX - 5.2 + t * 1.13), 1, t, dx=.45)[:2], POSE == 'seat' if POSE else t >= T0 + i * .35), D * FPS + 1)
    bake(s, lambda i, t: ((seat(i)[0][0], seat(i)[0][1], seat(i)[0][2] + .008 * math.sin(t * 1.5 + i)), seat(i)[1] + .10 * math.sin(t * .55 + i * 2.2) * (1 if t > T0 + 1.5 else 0), POSE == 'stand' if POSE else t < T0 + i * .35), D * FPS + 1)
    cam([(0, (STX - 6.4, SITY - 7.6, 3.0), (STX - 1.6, SITY - .3, .95)), (10, (STX - 3.0, SITY - 6.0, 2.1), (STX, SITY, 1.05)), (24, (STX - 1.5, SITY - 4.3, 1.65), (STX, SITY, 1.02))], 50, .7)
elif SHOT == "back":     # over their shoulders, the house still lit far behind
    D = 14; countryside(power=30); area((STX - 5.5, SITY - 6.5, 5.5), (STX, SITY, 1), 620, 2.2, (.93, .96, 1)); s = two(True)
    bake(s, lambda i, t: ((seat(i)[0][0], seat(i)[0][1], seat(i)[0][2] + .008 * math.sin(t * 1.5 + i)), seat(i)[1] + .12 * math.sin(t * .5 + i * 2.2), False), D * FPS + 1)
    cam([(0, (STX + 3.4, SITY - 3.5, 1.75), (STX - .4, SITY + .1, 1.1)), (14, (STX + 4.6, SITY - 2.6, 1.9), (STX - .6, SITY + .1, 1.1))], 50, .8)
elif SHOT == "pass":     # this time they do not sit down
    D = 15; countryside(); area((STX - 5.5, SITY - 6.5, 5.5), (STX, SITY, 1), 620, 2.2, (.93, .96, 1)); w = two(); bake(w, lambda i, t: walk(i, STX - 6.6 + t * 1.0, 1, t, dx=.52), D * FPS + 1)
    cam([(0, (STX - 4.6, SITY - 7.4, 2.9), (STX - 2.5, SITY - .5, 1.0)), (15, (STX + 1.5, SITY - 7.0, 2.7), (STX + 3.4, SITY - .8, 1.0))], 46, .8)
elif SHOT == "rise":     # they get up, and walk home, not hurrying
    D = 17; countryside(power=26); area((STX - 5.5, SITY - 6.5, 5.5), (STX, SITY, 1), 620, 2.2, (.93, .96, 1)); w = two(); s = two(True); T0 = 2.6
    bake(s, lambda i, t: (*seat(1 - i), POSE == 'stand' if POSE else t >= T0 + i * .5), D * FPS + 1)
    bake(w, lambda i, t: (*walk(i, STX - max(0, t - T0 - 1.2 - i * .3) * .74 + (.35 if i else -.1), -1, max(0, t - T0 - 1.2), .3)[:2], POSE == 'seat' if POSE else t < T0 + i * .5), D * FPS + 1)
    cam([(0, (STX + 2.2, SITY - 4.6, 1.75), (STX, SITY, 1.0)), (17, (STX + 5.4, SITY - 3.6, 3.3), (STX - 7.0, SITY - .2, 1.0))], 48, .8)
elif SHOT == "other":    # another village, that same winter
    D = 10; lane = lambda x: -1.6 * math.sin(x * .10 + 2) + .9 * math.sin(x * .23); countryside(ICE, 26, 11, False, True); w = two()[:1]
    bake(w, lambda i, t: walk(0, 4.5 + t * 2.7, 1, t * 1.9, .1), D * FPS + 1)
    cam([(0, (17, -14, 8.5), (3.5, 3, 1)), (10, (22, -11, 7.0), (12, 1.5, 1))], 42, .8)
elif SHOT in ("wings", "swap"):
    D = 14; world((.4, .5, .7), .012)
    mesh("floor", *box(-30, 30, -30, 30, -.2, 0), mat("fl", .22, .5), smooth=False); v = []; f = []; n = 420
    for i in range(n): x = -13 + 26 * i / (n - 1); y = 6.5 + .28 * math.sin(x * 5.1) + .12 * math.sin(x * 11 + 1); v += [(x, y, 0), (x, y, 12)]
    f = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n - 1)]; mesh("curtain", v, f, mat("cur", .30))
    for q in range(3):                                         # leg drapes that hide the wings
        v = []; m_ = 60
        for i in range(m_): x = -5.6 - 1.9 * i / (m_ - 1); y = 3.6 - q * 2.5 + .1 * math.sin(i * .9); v += [(x, y, 0), (x, y, 12)]
        mesh("leg", v, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(m_ - 1)], DARK)
    P = mesh("p", *person(), SNOW, (0, 0, -50)); W_ = mesh("pw", *woman(), SNOW, (0, 0, -50)); star = inst(P, (1.4, 1.2, 0), -1.9)
    ln = [(-7.6, -2.3), (-8.3, -1.4), (-7.9, -.3), (-8.7, .4), (-8.1, 1.5), (-9.2, 2.2), (-8.5, 3.1), (-9.7, -.9)]
    for i, (x, y) in enumerate(ln):
        if SHOT == "swap" and i == 2: continue
        inst(W_ if i in (1, 4, 6) else P, (x, y, 0), .12 * ((i * 7) % 5 - 2), 1 + .03 * ((i * 3) % 4 - 1))
    if SHOT == "swap":
        o = inst(P, (0, 0, 0), 0, 1.02); bake([star], lambda i, t: ((1.4 + max(0, t - 1) * 1.15, 1.2 + max(0, t - 1) * .5, abs(math.sin(t * 5)) * .02 * (t > 1)), .4 if t > 1 else -1.9, False), D * FPS + 1)
        bake([o], lambda i, t: ((min(1.4, -7.9 + max(0, t - 2.2) * 1.2), min(1.2, -.3 + max(0, t - 2.2) * .2), abs(math.sin(t * 5)) * .02 * (2.2 < t < 10)), 0 if t < 10 else -1.9, False), D * FPS + 1)
    sp = bpy.data.lights.new("spot", "SPOT"); sp.energy = 5200; sp.spot_size = .30; sp.spot_blend = .25; sp.shadow_soft_size = .12; sp.color = (1, .95, .88); so = bpy.data.objects.new("spot", sp); so.location = (3.5, -7, 11); so.rotation_euler = (Vector((1.4, 1.2, .5)) - so.location).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(so)
    area((-12, 6, 5), (-8, 0, 1), 190, 1.5, (.6, .75, 1)); area((-4, -4, 7), (-8, 0, 1), 16, 2, (1, .5, .3))
    cam([(0, (-12.0, -4.6, 1.9), (-5.5, .3, 1.35)), (14, (-11.0, -5.2, 2.1), (-3.6, .5, 1.35))] if SHOT == "wings" else [(0, (-10.8, -5.4, 2.0), (-3.4, .5, 1.35)), (14, (-8.6, -6.4, 2.1), (-1.0, .9, 1.35))], 40, 1.0)
elif SHOT == "bottleneck":
    D = 27; world((.45, .55, .8), .05); r = random.Random(21); P = [mesh("p", *person(), SNOW, (0, 0, -50)), mesh("pw", *lathe([(.16, 0), (.17, .5), (.16, .9), (.19, 1.15), (.2, 1.3), (.08, 1.42), (.05, 1.45)], 16, .8, 1), SNOW, (0, 0, -50))]
    hd = mesh("h", *join((person(), (0, 0, 0))), SNOW, (0, 0, -50)); pts = []
    def gg(x, y): return .55 * noise.noise(Vector((x * .06, y * .06, 2))) + .05 * noise.noise(Vector((x * .8, y * .8, 0)))
    n = 170; e = 85; mesh("g", [(-e + 2 * e * i / n, -e + 2 * e * j / n, gg(-e + 2 * e * i / n, -e + 2 * e * j / n)) for j in range(n + 1) for i in range(n + 1)], [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)], mat("g", .34))
    C = [(r.gauss(0, 11), r.gauss(0, 8), r.uniform(1.2, 3.4)) for _ in range(46)]
    while len(pts) < 1280:                                     # exactly 1,280 people
        c = r.choice(C); x, y = r.gauss(c[0], c[2]), r.gauss(c[1], c[2])
        if all((x - a) ** 2 + (y - b) ** 2 > .34 for a, b in pts[-400:]): pts.append((x, y))
    for i, (x, y) in enumerate(pts): k = r.random(); inst(P[0], (x, y, gg(x, y)), r.uniform(0, 6.28), .98 if k < .6 else (.9 if k < .8 else r.uniform(.45, .75)))
    print("people:", len(pts)); area((-30, -26, 26), (0, 0, 0), 9000, 10, (1, .92, .84)); area((34, 30, 14), (0, 0, 0), 2600, 10, (.55, .72, 1))
    cam([(0, (-3.5, -21, 1.9), (0, -8, 1.2)), (9, (-6, -30, 9), (0, -2, .5)), (27, (-4, -46, 36), (0, -1, 0))], 40, 1.2)
elif SHOT == "rings":
    D = 17; world((.4, .5, .7), .004); r = random.Random(8)
    def gg(x, y): return .10 * noise.noise(Vector((x * .5, y * .5, 2))) + .03 * noise.noise(Vector((x * 3, y * 3, 0))) + .010 * noise.noise(Vector((x * 11, y * 11, 4))) + .05 * max(0, math.hypot(x, y) - 6) ** 1.4
    n = 260; e = 11; mesh("g", [(-e + 2 * e * i / n, -e + 2 * e * j / n, gg(-e + 2 * e * i / n, -e + 2 * e * j / n)) for j in range(n + 1) for i in range(n + 1)], [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)], mat("g", .40))
    def spele(s): q = random.Random(s); k = q.uniform(.045, .08); return lathe([(k * 1.1, 0), (k * q.uniform(.95, 1.15), .1), (k * q.uniform(.8, 1.05), .22), (k * q.uniform(.7, .95), .33), (k * .3, .36)], 10)
    K = [mesh("s", *spele(i), CLAY, (0, 0, -50)) for i in range(7)]; cnt = 0
    def ring(cx, cy, a, b, n, lay):
        global cnt
        for L in range(lay):
            for i in range(n):
                u = 6.2832 * (i + .5 * L + r.uniform(-.2, .2)) / n; x = cx + math.cos(u) * a * (1 + r.uniform(-.035, .035)); y = cy + math.sin(u) * b * (1 + r.uniform(-.035, .035)); o = inst(r.choice(K), (x, y, gg(x, y) + .06 + L * .115), 0, r.uniform(.8, 1.25)); o.rotation_euler = (math.pi / 2 + r.uniform(-.15, .15), 0, u + r.uniform(-.25, .25)) if r.random() < .82 else (r.uniform(-.3, .3), r.uniform(-.3, .3), 0); cnt += 1
    ring(0, 0, 3.35, 2.25, 62, 4); ring(3.9, -3.1, 1.1, 1.05, 24, 3); print("pieces", cnt)
    for i in range(70):
        a = r.uniform(0, 6.28); q = r.uniform(5.5, 10); x, y = q * math.cos(a), q * math.sin(a); h = r.uniform(.4, 3.2); mesh("st", *lathe([(.34 * h ** .5, -.2), (.22 * h ** .5, h * .2), (.13 * h ** .5, h * .55), (.07 * h ** .5, h * .9), (.01, h)], 12), STONE, (x, y, gg(x, y)))
        if i % 2: mesh("sc", *lathe([(.01, 6 - h), (.06, 6 - h * .9), (.16 * h ** .5, 6.2)], 10), STONE, (r.uniform(-9, 9), r.uniform(-1, 9), 0))
    FL = [(2.9, 1.15), (-3.1, .9), (-1.2, -2.15), (1.9, -1.85), (.1, 2.2), (4.4, -2.1)]
    for i, (x, y) in enumerate(FL):
        m = mat(f"f{i}", .1, 1, (1, .32, .08), 30)
        for j in range(5): mesh("fl", *lathe([(.035, 0), (.05, .06), (.03, .15), (.004, .25)], 8), m, (x + r.uniform(-.1, .1), y + r.uniform(-.1, .1), gg(x, y) + .42), scale=r.uniform(.7, 1.3))
        L = bpy.data.lights.new("p", "POINT"); L.color = (1, .42, .16); L.shadow_soft_size = .12; o = bpy.data.objects.new("p", L); o.location = (x, y, gg(x, y) + .85); S.collection.objects.link(o)
        for f_ in range(int(D * FPS) + 1): L.energy = 52 * (1 + .35 * noise.noise(Vector((f_ * .33, i * 9, 0))) + .15 * noise.noise(Vector((f_ * .9, i * 5, 3)))); L.keyframe_insert("energy", frame=f_)
    cam([(0, (-1.5, -9.2, 1.5), (0, -.6, .5)), (17, (2.8, -7.6, 5.4), (.6, -.6, .1))], 32, 1.4)

# ============================================================== render
S.render.engine = "CYCLES"; C = S.cycles; C.device = "CPU"; C.samples = SPP; C.use_adaptive_sampling = False; C.use_denoising = True; C.denoiser = "OPENIMAGEDENOISE"; C.max_bounces = 3; C.diffuse_bounces = 2; C.glossy_bounces = 1; C.caustics_reflective = C.caustics_refractive = False; C.sample_clamp_indirect = 4
S.render.use_persistent_data = True; S.render.resolution_x = RW; S.render.resolution_y = RW * 9 // 16; S.render.image_settings.file_format = "JPEG"; S.render.image_settings.quality = 95; S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - Medium High Contrast"; S.view_settings.exposure = opt("--ev", .35); S.render.threads_mode = "FIXED"; S.render.threads = opt("--threads", 4)
os.makedirs(OUT, exist_ok=True)
if "--track" in A or not os.path.exists(OUT + "/track.json"):
    import json; from bpy_extras.object_utils import world_to_camera_view as wv
    P3 = {}
    if SHOT in ("cottage", "walk", "sit", "back", "pass", "rise", "other"):
        P3 = {"house": (0, 6.2, 7.2), "church": (49, lane(49) + 9, 15.5), "stile": (STX, SITY, 1.7)}; P3.update({f"l{i}": (1.5 + i * 1.5, lane(1.5 + i * 1.5), gz(1.5 + i * 1.5, lane(1.5 + i * 1.5)) + .12) for i in range(30)})
    elif SHOT in ("wings", "swap"): P3 = {"star": (1.4, 1.2, 2.35), "u0": (-7.6, -2.3, 2.2), "u2": (-7.9, -.3, 2.3)}
    elif SHOT == "rings": P3 = {"big": (0, 0, .6), "small": (3.9, -3.1, .6), "bl": (-3.35, 0, .4), "br": (3.35, 0, .4), "st": (3.9, -3.1, .9)}
    T = {k: [] for k in P3}
    for f in range(int(D * FPS) + 1):
        S.frame_set(f); bpy.context.view_layer.update()
        for k, p in P3.items(): q = wv(S, CAM, Vector(p)); T[k].append([round(q.x, 4), round(1 - q.y, 4), round(q.z, 2)])
    json.dump(T, open(OUT + "/track.json", "w"))
num = [int(a) for a in A[3:6] if a.lstrip('-').isdigit()]; f0, f1, st = (num + [0, int(D * FPS), 1][len(num):])
print("shot", SHOT, "seconds", D, "frames", int(D * FPS) + 1, flush=True)
for f in range(f0, f1 + 1, st):
    p = f"{OUT}/{f:04d}.jpg"
    if os.path.exists(p): continue
    t = time.time(); S.frame_set(f); S.render.filepath = p; bpy.ops.render.render(write_still=True); print(f"frame {f} {time.time()-t:.1f}s", flush=True)
