"""Everybody in the film: simple lathe-turned people who can walk.  Call setup(flat, seed) once per scene."""
from bird_model import *
HIM = (1e6, 1e6)
def setup(flat, seed=6, him=None):
    global R, HIM, COATS, SKIN, HAIR, MESH, CACHE, part, partc, lathe, Person
    R = random.Random(seed); HIM = him or HIM; CACHE = {}
    COATS = [flat("c%d" % i, c, .9) for i, c in enumerate([(.012, .012, .015), (.022, .021, .021), (.035, .028, .022), (.016, .022, .032), (.045, .042, .038), (.030, .014, .012), (.018, .024, .018), (.06, .055, .048)])]; SKIN = [flat("s%d" % i, c, .6) for i, c in enumerate([(.42, .27, .19), (.30, .18, .12), (.10, .055, .035), (.50, .34, .25)])]; HAIR = [flat("h%d" % i, c, .7) for i, c in enumerate([(.010, .008, .007), (.035, .022, .013), (.12, .085, .045), (.20, .19, .18)])]
    def lathe(prof, nm, n=16):
        V, F = [], []; g = lambda p, q, k: tuple(p[i] + (q[i] - p[i]) * k for i in range(4)); prof = [prof[0], g(prof[0], prof[1], .06)] + list(prof[1:-1]) + [g(prof[-1], prof[-2], .06), prof[-1]]
        for z, rx, ry, dy in prof: V += [(rx * math.cos(a), ry * math.sin(a) + dy, z) for a in [i / n * 6.28318 for i in range(n)]]
        for j in range(len(prof) - 1): F += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
        F.append(tuple(reversed(range(n)))); F.append(tuple((len(prof) - 1) * n + i for i in range(n))); me = bpy.data.meshes.new(nm); me.from_pydata(V, [], F); me.update(); [setattr(f, "use_smooth", True) for f in me.polygons]; return me
    # unit person 1.75 m; z measured from the hip for limbs, from the ground for the trunk. Forward is -Y.
    COAT_L = [(.50, .205, .165, .01), (.62, .200, .160, .005), (.80, .185, .148, 0), (.98, .170, .132, 0), (1.10, .162, .122, 0), (1.24, .176, .130, .005), (1.32, .182, .124, .01), (1.385, .160, .108, .014), (1.43, .112, .088, .014), (1.475, .068, .070, .006), (1.53, .058, .062, -.004), (1.60, .054, .060, -.012)]
    COAT_S = [(.80, .172, .136, .0), (.92, .176, .138, 0), (1.10, .164, .124, 0), (1.24, .180, .134, .005), (1.32, .188, .128, .01), (1.385, .166, .112, .014), (1.43, .116, .090, .014), (1.475, .070, .072, .006), (1.53, .058, .062, -.004), (1.60, .054, .060, -.012)]; DRESS = [(.42, .215, .185, .01), (.60, .200, .170, 0), (.80, .182, .150, 0), (.95, .166, .132, 0), (1.09, .134, .106, 0), (1.24, .150, .116, .0), (1.34, .160, .108, .01), (1.40, .146, .090, .014), (1.44, .095, .070, .012), (1.48, .056, .056, .004), (1.53, .050, .054, -.004), (1.60, .048, .054, -.012)]
    HEAD = [(1.535, .030, .040, -.022), (1.555, .055, .072, -.022), (1.60, .070, .090, -.014), (1.65, .076, .097, -.006), (1.70, .074, .094, -.002), (1.745, .052, .068, 0), (1.765, .02, .03, .003)]; HAIRP = [(1.585, .056, .040, .058), (1.62, .076, .070, .036), (1.665, .083, .093, .015), (1.71, .081, .100, .006), (1.755, .060, .078, .004), (1.782, .022, .034, .006)]; HAIRL = [(1.44, .070, .030, .080), (1.50, .086, .046, .070), (1.56, .090, .060, .056), (1.61, .088, .078, .034), (1.665, .087, .096, .014), (1.71, .083, .101, .006), (1.757, .061, .079, .004), (1.785, .022, .034, .006)]; HAT = [(1.70, .118, .130, 0), (1.708, .118, .130, 0), (1.715, .087, .102, 0), (1.79, .080, .095, 0), (1.81, .05, .06, 0)]
    THIGH = [(.10, .070, .085, 0), (.02, .090, .098, 0), (-.18, .080, .086, 0), (-.36, .065, .071, 0), (-.47, .058, .064, 0)]; SHIN = [(.06, .054, .060, 0), (-.04, .057, .064, 0), (-.18, .056, .064, .008), (-.33, .046, .050, .004), (-.39, .046, .066, -.012), (-.425, .048, .118, -.048), (-.465, .047, .128, -.052)]; UARM = [(.045, .030, .040, 0), (.02, .054, .062, 0), (-.06, .056, .062, 0), (-.18, .050, .054, 0), (-.31, .044, .047, 0)]; LARM = [(.05, .042, .045, 0), (-.02, .045, .048, 0), (-.14, .040, .043, 0), (-.235, .036, .038, -.002), (-.255, .024, .034, -.008), (-.34, .022, .032, -.014), (-.36, .014, .022, -.014)]
    MESH = {k: lathe(v, k) for k, v in dict(coat=COAT_L, short=COAT_S, dress=DRESS, head=HEAD, hair=HAIRP, hairl=HAIRL, hat=HAT, thigh=THIGH, shin=SHIN, uarm=UARM, larm=LARM).items()}
    def part(nm, m): o = bpy.data.objects.new(nm, MESH[nm].copy()); o.data.materials.clear(); o.data.materials.append(m); bpy.context.collection.objects.link(o); o.rotation_mode = "XYZ"; md = o.modifiers.new("s", "SUBSURF"); md.levels = md.render_levels = 1; return o
    def partc(nm, m):
        k = (nm, m.name)
        if k not in CACHE:                                   # smoothed once, then shared by everybody who wears it
            t = bpy.data.objects.new("t", MESH[nm]); bpy.context.collection.objects.link(t); md = t.modifiers.new("s", "SUBSURF"); md.levels = md.render_levels = 1; bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(t); [setattr(f, "use_smooth", True) for f in me.polygons]; me.materials.clear(); me.materials.append(m); CACHE[k] = me
        o = bpy.data.objects.new(nm, CACHE[k]); bpy.context.collection.objects.link(o); return o
    class Person:
        def __init__(p, x, y, ang, v, h, still=False, dress=None, z=0.0):
            p.z = z
            p.x, p.y, p.ang, p.v, p.h, p.ph, p.still = x, y, ang, v, h, R.random() * 6.283, still; kid = h < .8; c = COATS[1] if still else R.choice(COATS); tr = COATS[0] if still or R.random() < .6 else R.choice(COATS[:4]); fem = not still and R.random() < .5; sk = R.choice(SKIN) if not still else SKIN[0]
            body = dress if dress else "coat" if still else ("dress" if fem and R.random() < .35 else "coat" if R.random() < .55 else "short"); p.body = partc(body, c); p.head = partc("head", sk); p.hair = partc("hairl" if fem and R.random() < .75 else "hair", HAIR[0] if still else R.choice(HAIR)); p.hat = partc("hat", R.choice(COATS)) if not still and R.random() < .10 else None; p.legs = [(partc("thigh", tr), partc("shin", tr)) for _ in (0, 1)]; p.arms = [(partc("uarm", c), partc("larm", c)) for _ in (0, 1)]; p.wide = R.uniform(.92, 1.10); p.bag = None
            if not still and not kid and R.random() < .55:
                t = R.choice("abc"); m = R.choice(COATS); p.bagk = t; me = bpy.data.meshes.new("bag"); d = {"a": (.13, .36, .27), "b": (.30, .17, .44), "c": (.38, .24, .56)}[t]; V = [(sx * d[0] / 2, sy * d[1] / 2, sz * d[2] / 2) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]; me.from_pydata(V, [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]); me.materials.append(m); p.bag = bpy.data.objects.new("bag", me); bpy.context.collection.objects.link(p.bag); bv = p.bag.modifiers.new("b", "BEVEL"); bv.width = .04; bv.segments = 3
        def pose(p, t):
            d = p.v * t; x = p.x + math.sin(p.ang) * d; y = p.y - math.cos(p.ang) * d; ang = p.ang
            if not p.still:                                    # everybody steps around the one who is standing still
                rx, ry = x - HIM[0], y - HIM[1]; q = math.hypot(rx, ry); push = 1.7 * math.exp(-(q / 1.9) ** 2); nx, ny = math.cos(p.ang), math.sin(p.ang); sd = 1 if rx * nx + ry * ny >= 0 else -1; x += nx * push * sd; y += ny * push * sd
            p.at = (x, y); M = mathutils.Matrix.Translation((x, y, p.z)) @ mathutils.Matrix.Rotation(ang, 4, "Z") @ mathutils.Matrix.Scale(p.h, 4); st = .74 * p.h; a = p.ph + (d / st) * math.pi; T = mathutils.Matrix.Translation; X = lambda q: mathutils.Matrix.Rotation(q, 4, "X"); amp = 0 if p.still else 1
            bob = amp * .022 * abs(math.cos(a)) ; Mb = M @ T((0, 0, bob - .012 * amp)); lean = X(.045 * amp); sway = mathutils.Matrix.Rotation(.05 * math.sin(a) * amp, 4, "Z"); B = Mb @ T((0, 0, .92)) @ lean @ T((0, 0, -.92)); p.body.matrix_world = B @ sway @ mathutils.Matrix.Diagonal((p.wide, p.wide, 1, 1)); hd = B @ T((0, 0, 1.55)) @ X(-.16 if p.still else 0) @ T((0, 0, -1.55)); p.head.matrix_world = hd; p.hair.matrix_world = hd
            if p.hat: p.hat.matrix_world = hd
            for i, (th, sh) in enumerate(p.legs):
                q = a + i * math.pi; sw = -.42 * math.sin(q) * amp; kn = (.10 + .62 * max(0, math.cos(q)) ** 1.6) * amp; L = Mb @ T(((-.085 if i else .085) * (1 if amp else 1.2), 0, .92)) @ X(sw); th.matrix_world = L; sh.matrix_world = L @ T((0, 0, -.45)) @ X(kn if amp else 0)
            for i, (ua, la) in enumerate(p.arms):
                q = a + (1 - i) * math.pi; hold = p.bag and p.bagk in "ac" and i == 0; sw = (-.38 * math.sin(q) * (.25 if hold else 1)) * amp + .03; sx = -1 if i else 1; L = B @ sway @ T((sx * .176 * p.wide, .010, 1.352)) @ mathutils.Matrix.Rotation(sx * -.115, 4, "Y") @ X(sw); ua.matrix_world = L; E = L @ T((0, 0, -.285)) @ X(-.22 - .20 * max(0, math.sin(q)) * amp); la.matrix_world = E
                if hold: p.bag.matrix_world = (B @ T((.275 * p.wide, 0, .72)) if p.bagk == "a" else M @ T((.30, .48, .36)) @ X(-.35))
            if p.bag and p.bagk == "b": p.bag.matrix_world = B @ T((0, .19, 1.22))
            return B @ Vector((0, 0, 1.30)), hd @ Vector((0, 0, 1.68))

    return Person
