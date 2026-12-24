"""Everything that is not wall or floor. Returns {cluster: [meshes]}, dynamic parts, decals."""
import numpy as np, math, bpy, os
from mathutils.bvhtree import BVHTree
from meshlib import *
import layout as L, ceramics as C, litter as LT, extras as EX
Z = np.array([0, 0, 1.])
from props_tex import TEX
def wall(N): N = np.array(N, float); return basis(np.cross(N, Z), N, Z)          # ceramics frame -> world
def flatw(N): N = np.array(N, float); return basis(np.cross(Z, N), Z, N)          # (right, up, out) -> world
_ph = {}
def ph(name, part=None):
    if name not in _ph:
        bpy.ops.object.select_all(action="DESELECT"); bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, "ph", name, name + ".gltf")); obs = [o for o in bpy.context.selected_objects if o.type == "MESH"]; _ph[name] = {}; dg = bpy.context.evaluated_depsgraph_get()
        for o in obs:
            me = o.data; me.calc_loop_triangles(); n = len(me.loops); v = np.empty(len(me.vertices)*3); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3); vi = np.empty(n, int); me.loops.foreach_get("vertex_index", vi); nn = np.empty(n*3); me.corner_normals.foreach_get("vector", nn); uv = np.empty(n*2); me.uv_layers[0].data.foreach_get("uv", uv); t = np.empty(len(me.loop_triangles)*3, int); me.loop_triangles.foreach_get("loops", t); R = np.array(o.matrix_world)
            P = np.c_[v[vi], np.round(nn.reshape(-1, 3), 3), uv.reshape(-1, 2)]; _, ix, inv = np.unique(np.round(P, 5), axis=0, return_index=True, return_inverse=True); m = M(v[vi][ix] @ R[:3, :3].T + R[:3, 3], inv.reshape(-1)[t].reshape(-1, 3), nrm(nn.reshape(-1, 3)[ix] @ np.linalg.inv(R[:3, :3])), "tex", uv=uv.reshape(-1, 2)[ix]); m.rnd[:, 0] = TEX.index(name) / 255.; _ph[name][o.name] = m
        for o in list(bpy.context.selected_objects): bpy.data.objects.remove(o)
    d = _ph[name]; m = join([v for k, v in d.items() if part is None or part in k]).copy(); lo, hi = m.v.min(0), m.v.max(0); m.v -= [(lo[0]+hi[0])/2, (lo[1]+hi[1])/2, lo[2]]; return m
SRC = None

def wrapq(target, c, N, up, w, h, off=.0004, n=(9, 9), shape="rect", rng=None, curl=0., cell=(0, 0, 1, 1), layer=None, mat="tex", spin=0., reach=.12, warp=.0):
    """a decal/sticker grid laid onto whatever surface is underneath"""
    N = nrm(np.array(N, float)); U = nrm(np.cross(np.array(up, float), N)); V = np.cross(N, U); cs, sn = math.cos(spin), math.sin(spin); U, V = U*cs + V*sn, V*cs - U*sn; a, b = np.meshgrid(np.linspace(-1, 1, n[0]), np.linspace(-1, 1, n[1])); uv = np.c_[a.ravel(), b.ravel()]; p = uv.copy()
    if shape == "disc": p = np.c_[uv[:, 0] * np.sqrt(1 - uv[:, 1]**2 / 2), uv[:, 1] * np.sqrt(1 - uv[:, 0]**2 / 2)]; uv = p
    if shape == "torn": k = rng.uniform(.55, .95); e = p[:, 0] > .99; p[:, 0] = np.where(p[:, 0] > 0, p[:, 0] * (k + .12 * np.sin(p[:, 1] * 9 + 2) + rng.normal(0, .03, len(p)) * e), p[:, 0]); uv = p
    X = np.array(c) + np.outer(p[:, 0] * w/2, U) + np.outer(p[:, 1] * h/2, V); out, nn = np.zeros_like(X), np.zeros_like(X); miss = 0
    for i, x in enumerate(X):
        r = target.ray_cast(tuple(x + N * reach), tuple(-N), reach * 2.5) if target else (None,)*4
        if r[0] is None: out[i], nn[i] = x, N; miss += 1
        else: out[i], nn[i] = np.array(r[0]), np.array(r[1]) if np.dot(np.array(r[1]), N) > 0 else N
    if curl:
        q = rng.choice([-1, 1], 2); d = np.maximum(0, (p @ q) / 1.41 - (1.05 - curl)); out = out + N * (d * d * .06)[:, None] - np.outer(d * d * .02, U * q[0] + V * q[1])
    out = out + (nn if mat == "decal" else N) * off; u0, v0, u1, v1 = cell; T = np.c_[u0 + (uv[:, 0]*.5+.5)*(u1-u0), v0 + (uv[:, 1]*.5+.5)*(v1-v0)]; m = M(out, grid(*n), None, mat, uv=T); m.n = nrm(m.n * .4 + nn) if not curl else m.n
    if (m.n @ N).mean() < 0: m.f = m.f[:, ::-1]; m.n = -m.n
    if layer is not None: m.rnd[:, 0] = layer / 255.
    m.rnd[:, 1:] = 0 if rng is None else rng.random(2); return m
def bvh(m): return BVHTree.FromPolygons(m.v.tolist(), m.f.tolist())
def screw(p, N, r=.0035, mat="stainless"): return lathe([(0, .0016), (r*.6, .0014), (r, .0004), (r, -.001)][::-1], 10, mat).xf(flatw(N), p)
def scell(i): i = int(i); return 12 + i // 16, ((i % 4) / 4 + .004, 1 - (i % 16 // 4 + 1) / 4 + .004, (i % 4 + 1) / 4 - .004, 1 - (i % 16 // 4) / 4 - .004)
def gcell(i): return ((i % 4) / 4 + .002, 1 - (i // 4 + 1) / 4 + .002, (i % 4 + 1) / 4 - .002, 1 - (i // 4) / 4 - .002)

def tap(broken=False, mat="chrome"):
    b = [lathe([(.0, .0), (.024, 0), (.025, .004), (.019, .010), (.015, .016), (.0145, .055), (.017, .060), (.017, .074), (.010, .080), (0, .081)], 24, mat)]
    if broken: return join(b[:1]).set(mask=(.4, .3, 0, 1))
    P = spline([(0, 0, .058), (0, .03, .072), (0, .075, .074), (0, .105, .060), (0, .110, .044)], 28); b.append(tube(P, np.linspace(.0115, .0085, 28), 16, mat)); b.append(lathe([(.0085, 0), (.0098, 0), (.0098, .012), (.008, .013)], 16, mat).xf(None, (0, .110, .034))); return join(b).set(mask=(.35, .25, 0, .9))
def tap_handle(mat="chrome"):
    h = [lathe([(.0095, 0), (.0095, .012), (.015, .016), (.015, .022), (.006, .026), (0, .026)], 18, mat)]
    for i in range(4): a = i * math.pi/2 + .3; d = np.array([math.cos(a), math.sin(a), 0]); h.append(tube([d*.008+Z*.019, d*.026+Z*.021, d*.031+Z*.021], [.0045, .0048, .0052], 10, mat))
    return join(h).set(mask=(.3, .2, 0, .9))
def trap(p, N, rng, white=True, broken=False):
    N = np.array(N, float); p = np.array(p, float); m = "plastic_white" if white else "rust"; r = .0175; a = [p, p - Z*.13]
    if broken: return join([tube(np.linspace(p, p - Z*.10, 6), r, 16, m), lathe([(.021, 0), (.023, .002), (.023, .02), (.019, .022)], 20, m).xf(None, p - Z*.11)]).set(mask=(.5, .4, 0, .3))
    P = bend([p, p - Z*.20, p - Z*.20 - N*.075, p - Z*.12 - N*.075, p - Z*.12 - N*.24], .037, 9); o = [tube(P, r, 16, m)]
    for q, d in ((p - Z*.06, Z), (p - Z*.145, Z), (p - Z*.15 - N*.075, Z), (p - Z*.12 - N*.14, N)): R = basis(*([(1, 0, 0), (0, 1, 0), (0, 0, 1)] if d is Z else [np.cross(Z, N), Z, N])); o.append(lathe([(.019, 0), (.0235, .002), (.0235, .020), (.019, .022)], 20, m).xf(R, q))
    return join(o).set(mask=(.45, .35, 0, .3), rnd=rng.random(3))
def clip_(p, N, r, mat="galv"): return join([lathe([(r*.98, -.006), (r+.0018, -.006), (r+.0018, .006), (r*.98, .006)], 18, mat).xf(None, p), box(.012, .02, .012, .002, mat).xf(flatw(N), np.array(p) - np.array(N) * (r + .008))])
def hinge(h=.09, mat="stainless"): o = [tube([(0, 0, -h/2), (0, 0, h/2)], .006, 12, mat)]; o += [box(.034, .0022, h * .96, .0008, mat, 1, (s * .021, .003, 0)) for s in (-1, 1)]; o += [screw((s * .024, .0042, z), (0, 1, 0)) for s in (-1, 1) for z in (-h*.32, 0, h*.32)]; return join(o)

def build(rng, src):
    global SRC; SRC = src; S = {k: [] for k in ("main", "ceil", "s1", "s2", "s3", "alc", "litter")}; D = {}; DEC = {k: [] for k in ("main", "s1", "s2", "s3", "alc")}; r3 = lambda: rng.random(3); K = lambda i: scell(i)
    def stick(cl, bv, c, N, i, s, up=Z, shape="rect", asp=1., curl=None, spin=None, **k): ly, ce = K(i); S[cl].append(wrapq(bv, c, N, up, s * asp, s, .00025 + .0003 * rng.random(), (9, 9) if shape == "rect" else (11, 11), shape, rng, (rng.uniform(.15, .6) if rng.random() < .35 else 0) if curl is None else curl, ce, ly, spin=rng.normal(0, .12) if spin is None else spin, **k).set(mask=(rng.uniform(.1, .5), 0, 0, .5)))
    # ---------------------------------------------------------------- basins
    cy0, cy1 = L.COUNTER_Y; cz, cd = L.COUNTER_Z, L.COUNTER_D; hole = lambda u, v, bed=False: np.any([((v - y + cy0) / (.236 if not bed else .226)) ** 2 + ((u - .285) / (.182 if not bed else .172)) ** 2 < 1 for y in L.SINK_Y], 0)
    from room import mosaic; m_ = S["main"]
    m_.append(mosaic((0, 0, cd, cy1 - cy0), ((0, cy0, cz), (1, 0, 0), (0, 1, 0)), rng, miss=.018, holes=hole)); m_.append(mosaic((0, 0, cy1 - cy0, .104), ((cd + .0, cy1, cz - .104 + .0035), (0, -1, 0), (0, 0, 1)), rng, miss=.03)); m_.append(mosaic((0, 0, cd, .104), ((0, cy0, cz - .104 + .0035), (1, 0, 0), (0, 0, 1)), rng, miss=.02))
    m_.append(box(cd - .02, cy1 - cy0 - .02, .05, .002, "mortar", 1, (cd/2 - .012, (cy0+cy1)/2, cz - .128 + .035 - .012), rnd=.5, mask=(.7, 0, 0, 0)).xf()) if False else None
    m_.append(box(.03, cy1 - cy0, .10, .002, "mortar", 1, (cd - .018, (cy0+cy1)/2, cz - .052), mask=(.6, 0, 0, 0)))
    for y in (cy0 + .03, 1.95, 3.05, 4.15, 5.55): m_.append(box(cd - .05, .05, .05, .003, "beam", 1, (cd/2 - .02, y, cz - .135), rnd=r3(), mask=(.5, .2, 0, .8))); m_.append(box(.045, .045, cz - .16, .003, "beam", 1, (cd - .10, y, (cz - .16)/2), rnd=r3(), mask=(.5, .3, 0, .8))); m_.append(box(.10, .10, .006, .001, "beam", 1, (cd - .10, y, .004), rnd=r3(), mask=(.8, .5, 0, .8)))
    bas = C.basin(); tp = []
    for i, y in enumerate(L.SINK_Y):
        b = bas.xf(wall((1, 0, 0)), (.285, y, cz + .006)); b.rnd[:] = r3(); b.mask[:, :2] = np.clip(b.mask[:, :2] * [rng.uniform(.8, 1.4), rng.uniform(.6, 1.5)], 0, 1); m_.append(b); R = wall((1, 0, 0)); tz = (.075, y, cz + .0035); br = i == 2
        m_.append(tap(br).xf(R, tz)); D[f"tap{i}"] = dict(m=tap_handle().xf(), p=(.075, y, cz + .0035 + .081), group="main") if not br else None
        dr = (.285 + .014, y, cz - .135); m_.append(lathe([(.0235, .002), (.0215, .0035), (.017, .002), (.016, -.004), (.004, -.006), (0, -.006)][::-1], 24, "chrome").xf(None, (.299, y, cz - .131)).set(mask=(.7, .5, .6, .8))); m_.append(trap((.299, y, cz - .155), (1, 0, 0), rng, i != 1, i == 3))
        P = bend([(.075, y, cz - .02), (.075, y, cz - .34), (.02, y, cz - .34), (.0, y, cz - .34)], .03); m_.append(tube(P, .0065, 10, "copper", rnd=r3(), mask=(.4, .5, 0, .5))); m_.append(lathe([(.012, 0), (.012, .012), (.009, .02)], 14, "brass").xf(None, (.075, y, cz - .20)))
    m_.append(tube([(.035, cy0 + .02, .42), (.035, 5.58, .42)], .0135, 12, "galv", mask=(.6, .5, 0, .6), rnd=r3())); m_.append(tube([(.06, cy0 + .1, .30), (.06, 5.58, .27)], .026, 14, "plastic_grey", mask=(.7, .3, 0, .3), rnd=r3()))
    for y in np.arange(1.0, 5.6, .9): m_.append(clip_((0.035, y, .42), (1, 0, 0), .0135).xf() if False else box(.05, .02, .034, .002, "galv", 1, (.022, y, .42)))
    # ---------------------------------------------------------------- mirrors (own cluster: planar reflection)
    MR = []; bx = .0085
    def mir(y0, y1, z0, z1, crack=None):
        if crack is None: MR.append(plate([(y0, z0), (y1, z0), (y1, z1), (y0, z1)], .005, "mirror").xf(basis((0, 1, 0), (0, 0, 1), (1, 0, 0)), (bx - .005, 0, 0)))
        else:
            from shapely.geometry import LineString, Point, box as sb; import room as RM; P = [sb(y0, z0, y1, z1)]; c = np.array(crack); an = np.sort(rng.uniform(0, TAU, 11))
            cuts = [RM.jag(c, c + 2 * np.array([math.cos(a), math.sin(a)]), rng, .012, 16).buffer(.00022) for a in an] + [LineString([c + r * (1 + .25 * rng.normal()) * np.array([math.cos(a), math.sin(a)]) for a in np.r_[an, an[:1]]]).buffer(.0002) for r in (.05, .13)]
            for l in cuts:
                n = []
                for q in P: d = q.difference(l); n += list(d.geoms) if hasattr(d, "geoms") else [d]
                P = [q for q in n if q.area > 2e-6]
            for q in P:
                c2 = np.array(q.centroid.coords[0])
                if (np.hypot(*(c2 - c)) < .055 and rng.random() < .55) or (c2[1] < z0 + .16 and c2[0] > y1 - .18): continue   # shards already on the floor
                e = np.array(q.simplify(.0003).exterior.coords)[:-1]; m = plate(e, .005, "mirror"); t = rng.normal(0, .010, 2); t *= np.exp(-np.hypot(*(c2 - c)) / .35); m.n = nrm(m.n + np.where((m.n[:, 2] > .9)[:, None], [t[0], t[1], 0], 0)); MR.append(m.xf(basis((0, 1, 0), (0, 0, 1), (1, 0, 0)), (bx - .005, 0, 0)))
        for z, s in ((z0, -1), (z1, 1)): m_.append(box(.010, y1 - y0 + .01, .014, .001, "stainless", 1, (.008, (y0+y1)/2, z + s*.003), mask=(.5, .5, 0, .8), rnd=r3()))
        m_.append(M([(.0012, y0 + .01, z0 + .01), (.0012, y1 - .01, z0 + .01), (.0012, y1 - .01, z1 - .01), (.0012, y0 + .01, z1 - .01)], [(0, 1, 2), (0, 2, 3)], np.tile([1., 0, 0], (4, 1)), "mortar", rnd=.4, mask=(.35, .2, 0, 0)))
    mir(1.00, 2.24, 1.14, 1.90); mir(2.30, 3.54, 1.14, 1.90, (2.86, 1.58)); mir(3.60, 4.84, 1.14, 1.90)
    # ---------------------------------------------------------------- wall units
    def dispenser_towel(p, N):   # battered folded-towel cabinet, front hanging open
        o = [box(.27, .105, .37, .004, "enamel", 2, (0, .055, .185)), box(.21, .06, .02, .002, "rubber", 1, (0, .055, -.0005))]; f = box(.268, .003, .345, .001, "enamel", 1, (0, 0, .172)); g = f.v; g[:, 1] += .012 * np.exp(-((g[:, 0] - .05) / .06) ** 2 - ((g[:, 2] - .2) / .08) ** 2); o.append(f.xf(rot((1, 0, 0), -.16), (0, .112, .012))); o.append(lathe([(0, .004), (.008, .004), (.009, .0)][::-1], 14, "stainless").xf(basis((1, 0, 0), (0, 0, -1), (0, 1, 0)), (0, .162, .30))); t = LT.sheet(.2, .22, 22, rng, .125, 60, 3.2); t.v -= t.v.mean(0); o.append(t.xf(rot((1, 0, 0), 1.45) , (.0, .06, -.075))); return join(o).set().xf(wall(N), p)
    a = dispenser_towel((.0035, .36, 1.18), (1, 0, 0)); a.mask[:, 0] = np.maximum(a.mask[:, 0], .3); a.mask[:, 3] = .8; a.rnd[:] = r3(); m_.append(a); tb = bvh(a); 
    dry = [mesh_sdf(lambda p: smin(sd_box(p, (0, .085, .13), (.135, .085, .125), .045), sd_cap(p, (0, .10, .03), (0, .13, -.03), .030), .03), (-.16, -.005, -.08), (.16, .19, .27), .005, "enamel", 6000)]; dry.append(lathe([(.022, -.01), (.0225, 0), (.029, .001), (.030, .012), (.026, .013)], 22, "chrome").xf(rot((1, 0, 0), math.pi - .35), (0, .131, -.055))); dr = join(dry).set(rnd=r3(), mask=(.35, .15, 0, .8)); drp = (2.75, .0035, 1.16); dr = dr.xf(wall((0, 1, 0)), drp); m_.append(dr); D["dryer"] = dict(m=lathe([(0, .012), (.016, .011), (.0195, .006), (.0195, 0)][::-1], 24, "chrome").set(mask=(.3, .1, 0, 1)).xf(flatw((0, 1, 0))), p=(2.75, .1745, 1.33), group="main")
    db = bvh(dr); DEC["main"].append(wrapq(db, (2.75, .17, 1.27), (0, 1, 0), Z, .20, .20, cell=gcell(8), mat="decal", n=(17, 17), rng=rng)); stick("main", db, (2.83, .17, 1.22), (0, 1, 0), 5, .06); stick("main", db, (2.67, .17, 1.20), (0, 1, 0), 14, .05, shape="disc")
    DEC["main"].append(wrapq(tb, (.13, .36, 1.38), (1, 0, 0), Z, .24, .30, cell=gcell(9), mat="decal", n=(13, 13), rng=rng)); stick("main", tb, (.14, .30, 1.46), (1, 0, 0), 2, .07); stick("main", tb, (.14, .43, 1.33), (1, 0, 0), 19, .06)
    soap = []
    for y in (1.95, 4.15):   # push soap dispensers between the basins
        b = mesh_sdf(lambda p: smin(sd_box(p, (0, .05, .11), (.05, .045, .095), .022), sd_cap(p, (0, .055, .02), (0, .08, -.012), .013), .015), (-.07, -.005, -.04), (.07, .12, .22), .0035, "plastic_white", 4000).set(mask=(.4, .3, 0, .6), rnd=r3()); m_.append(b.xf(wall((1, 0, 0)), (.0035, y - .28 if y > 3 else y + .32, .925))) if False else None
    for i, y in enumerate((.86,)):
        b = mesh_sdf(lambda p: smin(sd_box(p, (0, .05, .11), (.05, .045, .095), .022), sd_cap(p, (0, .055, .02), (0, .08, -.012), .013), .015), (-.07, -.005, -.04), (.07, .12, .22), .0035, "plastic_white", 4000).set(mask=(.4, .3, 0, .6), rnd=r3()); b = b.xf(wall((1, 0, 0)), (.0035, y, 1.14)); m_.append(b); D["soap"] = dict(m=box(.056, .016, .07, .006, "plastic_grey", 3).set(mask=(.45, .1, 0, .8)).xf(wall((1, 0, 0))), p=(.103, y, 1.20), group="main"); stick("main", bvh(b), (.1, y, 1.29), (1, 0, 0), 9, .045)
    # entrance: welded steel door, chained shut
    x0, x1, H = L.ENTR; fr = dict(rnd=r3(), mask=(.45, .3, 0, .8))
    for x in (x0 - .025, x1 + .025): m_.append(box(.05, .055, H + .05, .003, "beam", 1, (x, .012, (H+.05)/2), **fr))
    m_.append(box(x1 - x0 + .1, .055, .05, .003, "beam", 1, ((x0+x1)/2, .012, H + .025), **fr)); m_.append(box(x1 - x0 - .04, .003, .20, .001, "stainless", 1, ((x0+x1)/2, .0125, .13), rnd=r3(), mask=(.6, .3, 0, .9)))
    for z in (.32, .95, 1.75): m_.append(hinge(.11, "rust").xf(basis((-1, 0, 0), (0, 1, 0), (0, 0, -1)), (x0 + .004, .022, z)))
    bar = [box(.06, .035, .05, .006, "galv", 2, (s, .03, 1.02)) for s in (x0 + .10, x1 - .10)] + [tube(bend([(x0 + .10, .05, 1.02), (x0 + .10, .075, 1.02), (x1 - .10, .075, 1.02), (x1 - .10, .05, 1.02)], .02), .0125, 14, "chrome")]; m_.append(join(bar).set(mask=(.45, .2, 0, .9)))
    def chain(P, r=.0024, L_=.020, w=.0068, mat="galv"):
        P = spline(P, 400); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; pitch = L_ * .74; o = []; lk = [(math.cos(t) * w, 0, math.sin(t) * w + (1 if math.sin(t) > 0 else -1) * (L_/2 - w)) for t in np.linspace(0, TAU, 14, endpoint=False)]; k = tube(np.array(lk + lk[:1]), r, 6, mat, cap=False)
        for i in range(int(d[-1] / pitch)):
            c = np.array([np.interp((i + .5) * pitch, d, P[:, j]) for j in range(3)]); t = nrm(np.array([np.interp((i+.5)*pitch + .004, d, P[:, j]) for j in range(3)]) - np.array([np.interp((i+.5)*pitch - .004, d, P[:, j]) for j in range(3)])); a = nrm(np.cross(t, (.3, .9, .2))); b = np.cross(t, a); q = i * math.pi/2 + rng.normal(0, .2); o.append(k.xf(basis(a*math.cos(q)+b*math.sin(q), -a*math.sin(q)+b*math.cos(q), t), c))
        return join(o)
    hx = x1 - .10; m_.append(box(.04, .035, .16, .008, "galv", 2, (x1 - .02, .035, 1.02), rnd=r3(), mask=(.5, .4, 0, .9))); m_.append(chain([(hx, .092, 1.05), (hx + .05, .095, 1.03), (x1 + .02, .06, 1.03), (x1 + .055, .045, 1.0), (x1 + .02, .07, .97), (hx + .02, .095, .965), (hx - .01, .10, 1.0), (hx - .03, .085, 1.055)], .0033, .030, .0095).set(mask=(.35, .3, 0, .9), rnd=r3())); m_.append(tube(bend([(x1 + .055, .02, 1.05), (x1 + .055, .06, 1.05), (x1 + .055, .06, .95), (x1 + .055, .02, .95)], .02), .006, 10, "galv", mask=(.4, .3, 0, .8)))
    pl = join([box(.045, .02, .04, .005, "brass", 2), tube(np.array([(-.014, 0, .018), (-.014, 0, .036), (-.008, 0, .046), (.0, 0, .049), (.008, 0, .046), (.014, 0, .036), (.014, 0, .018)]), .0036, 10, "chrome")]).set(mask=(.4, .3, 0, .9)); D["lock"] = dict(m=chain([(0, 0, 0), (.004, .004, -.05)], .0033, .030, .0095).set(mask=(.35, .3, 0, .9)).xf() if False else join([pl.xf(None, (0, 0, -.085)), chain([(0, 0, .0), (0.001, .002, -.045)], .0033, .030, .0095)]), p=(hx + .012, .098, .962), group="main")
    # bin, overflowing
    bt = lambda k, z: [(x, y, z) for x, y in [(k*.19, -k*.16), (k*.19, k*.16), (-k*.19, k*.16), (-k*.19, -k*.16)]]
    def binf(p): z = p[..., 2]; k = .80 + .20 * z / .62; o = sd_box(np.stack([p[..., 0] / k, p[..., 1] / k, z], -1), (0, 0, .31), (.20, .165, .31), .04); o = smin(o, smax(sd_box(p, (0, 0, .605), (.212, .177, .018), .012), -sd_box(p, (0, 0, .6), (.19, .155, .05), .02), .002), .004); return smax(o, -sd_box(np.stack([p[..., 0] / k, p[..., 1] / k, z], -1), (0, 0, .36), (.193, .158, .34), .035), .003)
    bn = mesh_sdf(binf, (-.23, -.19, -.01), (.23, .19, .64), .006, "plastic_grey", 9000).set(rnd=r3(), mask=(.45, .1, 0, .7)); bn = bn.xf(rot(Z, 1.62), (.30, .37, 0)); m_.append(bn); DEC["main"].append(wrapq(bvh(bn), (.47, .37, .40), (1, 0, 0), Z, .30, .30, cell=gcell(10), mat="decal", n=(9, 9), rng=rng)); stick("main", bvh(bn), (.47, .30, .5), (1, 0, 0), 21, .07)
    # paper library
    lib = [LT.sheet(.24, .22, 34, rng, R, 240, 1., mt) for R, mt in ((.030, "towel"), (.034, "towel"), (.040, "towel"), (.046, "towel"), (.030, "paper"), (.038, "paper"), (.055, "towel"), (.026, "paper"))]; flt = [LT.sheet(.24, .22, 30, rng, R, 130, fa, mt) for R, fa, mt in ((.105, 3.2, "towel"), (.115, 4., "towel"), (.10, 3.5, "paper"), (.12, 4.5, "towel"))]
    def drop(cl, m, x, y, z=0, a=None, **k): m = m.xf(rot(Z, rng.uniform(0, TAU) if a is None else a), (x, y, z)); m.rnd[:, 1:] = rng.random(2); [m.set(**k)] if k else 0; S[cl].append(m); return m
    for i in range(34):   # heap in the bin
        a, q = rng.uniform(0, TAU), rng.uniform(0, 1) ** .6; h = .60 + .13 * (1 - q) + rng.uniform(-.02, .03); m = lib[rng.integers(8)].copy(); m.v -= m.v.mean(0); S["main"].append(m.xf(euler(*rng.uniform(0, 6, 3)), (.30 + .15*q*math.cos(a), .37 + .18*q*math.sin(a), h)).set(rnd=r3(), mask=(rng.uniform(.05, .45), rng.random() * .4 * (rng.random() < .3), 0, 0)))
    lay = lambda n: TEX.index(n); lab = lay("labels"); cc = lambda i: ((i % 2) / 2 + .003, 1 - (i // 2 + 1) / 4 + .003, (i % 2 + 1) / 2 - .003, 1 - (i // 2) / 4 - .003)
    S["main"].append(LT.cup(rng, lab, cc(3), .15).xf(euler(.7, .5, 0), (.34, .28, .72))); S["main"].append(LT.can(rng, lab, cc(0), .4).xf(euler(1.2, .3, 2), (.22, .46, .75)))
    # wet floor sign that fell over, broom, bag, cleaning products under the counter
    w = ph("WetFloorSign_01"); S["main"].append(w.xf(rot(Z, .7) @ rot((1, 0, 0), math.pi/2 - .02), (2.62, 1.35, .15)).set(mask=(.55, 0, 0, .8)) if False else w.xf(rot(Z, 2.0) @ rot((1, 0, 0), -math.pi/2 + .02), (2.45, 5.15, .155)).set(mask=(.55, 0, 0, .8)))
    b = ph("wooden_broom"); b.v = b.v @ rot((1, 0, 0), -.16).T; b = b.xf(rot(Z, math.pi)); S["main"].append(b.xf(None, (2.72, 5.34, -b.v[:, 2].min())).set(mask=(.4, 0, 0, .5)))
    S["main"].append(ph("trashbag").xf(rot(Z, 1.1), (.36, 5.18, 0), .72).set(mask=(.35, 0, 0, 0))); 
    for n, x, y, a in (("bleach_bottle", .16, 4.42, .4), ("drain_cleaner", .22, 4.60, 2.2)): S["main"].append(ph(n).xf(rot(Z, a), (x, y, 0)).set(mask=(.5, 0, 0, .5)))
    # floor drain
    g = [plate([(-.095, -.095), (.095, -.095), (.095, .095), (-.095, .095)], .004, "stainless", holes=[[(x - .035, y - .0035), (x + .035, y - .0035), (x + .035, y + .0035), (x - .035, y + .0035)] for x in (-.042, .042) for y in np.arange(-.07, .071, .0175)]).xf(None, (1.72, 3.02, -.006))]; g += [screw((1.72 + a, 3.02 + b, -.002), Z, .004) for a in (-.08, .08) for b in (-.08, .08)]; m_.append(join(g).set(mask=(.8, .5, .4, .8), rnd=r3())); m_.append(box(.17, .17, .001, .0004, "rubber", 1, (1.72, 3.02, -.05)))
    # photo 2: loose black floor squares
    for x, y, a, z in ((2.02, 3.32, .12, .0), (2.28, 3.52, .42, .0035), (2.36, 3.14, -.25, .0)): b = box(.30, .30, .007, .0015, "rubber", 1, (0, 0, .004)); g = b.v; m = 14; u, v = np.meshgrid(np.linspace(-.15, .15, m), np.linspace(-.15, .15, m)); h = .0075 + .010 * np.maximum(0, (u * .7 + v * .7) / .15 - .55) ** 2 * 3 + .001 * np.sin(u * 40) * np.sin(v * 31); t = M(np.c_[u.ravel(), v.ravel(), h.ravel()], grid(m, m), None, "rubber"); m_.append(join([b, t]).set(mask=(.45, .1, .25, .6), rnd=r3()).xf(rot(Z, a), (x, y, z + .001)))
    # signs
    m_.append(wrapq(None, (2.98 - .55, .0042, 1.82), (0, 1, 0), Z, .21, .30, .0012, (2, 2), cell=cc(5), layer=lab, rng=rng).set(mask=(.4, 0, 0, .7))); 
    for a, b in ((-.095, -.14), (.095, -.14), (.095, .14), (-.095, .14)): m_.append(screw((2.43 + a, .0052, 1.82 + b), (0, 1, 0)))
    m_.append(wrapq(None, (2.75, .182, 1.44), (0, .97, .2), Z, .19, .13, .002, (12, 9), cell=cc(4), layer=lab, rng=rng, curl=.55).set(mask=(.15, 0, 0, .2)))
    # ---------------------------------------------------------------- ceiling
    c_ = S["ceil"]; roofz = lambda x: 3.02 + .55 * (1 - abs(x - L.RX/2) / (L.RX/2)); x = np.linspace(-.05, L.RX + .05, 63 * 6 + 1); h = roofz(x) + .009 * np.sin(x * TAU / .0762); ys = np.array([-.05, 1.9, 1.9, 3.8, 3.8, 5.65]); V = []; 
    for j, y in enumerate(ys): V.append(np.c_[x, np.full(len(x), y), h + (.003 if j in (2, 3) else 0)])
    rf = M(np.vstack(V), grid(len(x), 6), None, "roof", rnd=r3(), mask=(.45, .35, 0, .5)); rf.f = rf.f[:, ::-1]; rf.n = -np.abs(rf.n[:, 2:]) * [0, 0, 1] + rf.n * [1, 1, 0] * -np.sign(rf.n[:, 2:]); c_.append(rf)
    for y in (.85, 2.45, 3.65, 5.05):   # tie beams (I section) + sloping rafters
        I = lambda L_, s=.16, w=.075: join([box(L_, w, .009, .001, "beam", 1, (0, 0, s/2)), box(L_, w, .009, .001, "beam", 1, (0, 0, -s/2)), box(L_, .006, s, .001, "beam", 1)])
        c_.append(I(L.RX + .1).xf(None, (L.RX/2, y, 2.80)).set(rnd=r3(), mask=(.45, .35, 0, .7)))
        for s in (-1, 1): a = math.atan(.55 / (L.RX/2)); c_.append(I(L.RX/2 / math.cos(a) + .05, .10, .06).xf(rot((0, 1, 0), s * a), (L.RX/2 + s * L.RX/4, y, 3.02 + .275 - .085)).set(rnd=r3(), mask=(.45, .35, 0, .7)))
        c_.append(box(.06, .06, .62, .002, "beam", 1, (L.RX/2, y, 3.16)).set(rnd=r3(), mask=(.45, .35, 0, .7)))
    for x_ in (.35, 1.35, 3.35, 4.35): c_.append(box(.05, L.RY + .1, .075, .003, "timber", 1, (x_, L.RY/2, roofz(x_) - .055)).set(rnd=r3(), mask=(.4, 0, 0, .3)))
    for yy, N in ((0, 1), (L.RY, -1)):   # boarded gables with gaps, studs in front (photo 2)
        x_ = -.02
        while x_ < L.RX: w = rng.uniform(.13, .16); c_.append(box(w - rng.uniform(.004, .018), .018, roofz(x_ + w/2) - 2.66, .002, "timber", 1, (x_ + w/2, yy - N * .012, 2.68 + (roofz(x_ + w/2) - 2.68)/2)).set(rnd=r3(), mask=(.45, .1, 0, .3))); x_ += w
        for x_ in np.arange(.45, L.RX, .62): c_.append(box(.045, .07, roofz(x_) - 2.75, .002, "timber", 1, (x_, yy + N * .034, 2.73 + (roofz(x_) - 2.75)/2)).set(rnd=r3(), mask=(.4, .1, 0, .3)))
        c_.append(box(L.RX, .09, .045, .003, "timber", 1, (L.RX/2, yy + N * .045, 2.722)).set(rnd=r3(), mask=(.5, .1, 0, .4)))
    for xx, N in ((0, 1), (L.RX, -1)):
        for z in (2.76, 2.90): c_.append(box(.02, L.RY, .13, .002, "timber", 1, (xx - N * .012, L.RY/2, z)).set(rnd=r3(), mask=(.45, .1, 0, .3)))
        c_.append(box(.10, L.RY, .045, .003, "timber", 1, (xx + N * .05, L.RY/2, 2.722)).set(rnd=r3(), mask=(.5, .1, 0, .4)))
    ON, tubes = [], {}
    for n, c, ax, ln, grp in L.TUBES:   # fluorescent battens
        R = np.eye(3) if ax == "x" else rot(Z, math.pi/2); c = np.array(c); o = []
        if n.startswith("tube"):
            o += [box(ln + .05, .062, .045, .003, "enamel", 1, (0, 0, .062)), box(.03, .03, .055, .004, "plastic_white", 2, (-ln/2 - .004, 0, .018)), box(.03, .03, .055, .004, "plastic_white", 2, (ln/2 + .004, 0, .018))]
            for s in (-1, 1): o.append(tube([(s*ln*.36, 0, .085), (s*ln*.36, 0, 2.72 - c[2] if ax == "y" else .12)], .0035, 8, "galv")) if n != "tubeC" else None
            if n == "tubeC": o.append(box(.05, 1.0, .05, .002, "timber", 1, (0, .0, .115)))
            T = tube(np.linspace((-ln/2 + .012, 0, 0), (ln/2 - .012, 0, 0), 24), .0128, 16, "tube_on"); T.uv[:, 0] = (T.v[:, 0] / ln) + .5
        else:   # bulkheads bolted to the partitions / walls
            o += [box(ln + .04, .09, .03, .006, "enamel", 2, (0, 0, .045))]; T = tube(np.linspace((-ln/2 + .02, 0, 0), (ln/2 - .02, 0, 0), 20), .0128, 16, "tube_on"); T.uv[:, 0] = T.v[:, 0] / ln + .5; o += [box(.02, .03, .05, .003, "plastic_white", 2, (s * ln/2, 0, .01)) for s in (-1, 1)]; o.append(tube([(0, 0, .06), (0, 0, 2.72 - c[2])], .008, 8, "galv"))
        c_.append(join(o).set(rnd=r3(), mask=(.3, .15, 0, .5)).xf(R, c)); T.rnd[:, 0] = L.TUBES.index(next(t for t in L.TUBES if t[0] == n)) / 8; tubes[n] = T.xf(R, c)
    c_.append(tube(bend([(1.55, 1.75, 2.72), (1.55, 1.75, 2.70), (.02, 1.75, 2.70), (.02, 1.75, 2.12), (.02, .62, 2.12), (.02, .62, 1.6)], .04), .009, 10, "plastic_white", mask=(.5, .2, 0, .3))); c_.append(box(.035, .075, .075, .004, "plastic_white", 2, (.018, .62, 1.56), mask=(.5, .2, 0, .5)))
    blade = lambda: (lambda u, v: M(np.c_[u.ravel(), v.ravel() + .012 * u.ravel(), (-.22 * v + .010 * np.cos(v / .06)).ravel()], grid(26, 7), None, "enamel"))(*np.meshgrid(np.linspace(.13, .58, 26), np.linspace(-.062, .062, 7)))
    for i, (x_, y, spin, bent) in enumerate(((1.5, .62, .4, 0), (1.55, 3.02, 0, 0), (3.55, 3.75, 1.1, 1))):
        hub = [lathe([(0, -.075), (.045, -.07), (.085, -.045), (.095, -.01), (.095, .03), (.07, .055), (.02, .06), (.011, .07)], 28, "enamel")]
        for k in range(3):
            b = blade(); b2 = M(b.v - [0, 0, .0025], b.f[:, ::-1], -b.n, "enamel"); e = join([b, b2])
            if bent and k == 1: e.v[:, 2] -= .55 * np.maximum(0, e.v[:, 0] - .25) ** 1.4; e.n = vnormals(e.v, e.f)
            hub.append(join([e, box(.16, .03, .005, .001, "stainless", 1, (.14, 0, .006))]).xf(rot(Z, spin + k * TAU/3)))
        zc = 2.50; c_.append(tube([(x_, y, zc + .06), (x_, y, 3.0)], .0105, 12, "enamel", mask=(.4, .2, 0, .5))); c_.append(lathe([(.012, 0), (.045, .02), (.05, .06)], 20, "enamel").xf(None, (x_, y, 2.92))); h = join(hub).set(mask=(.55, .15, 0, .4), rnd=r3())
        if i == 1: D["fan"] = dict(m=h, p=(x_, y, zc), group="ceil")
        else: c_.append(h.xf(None, (x_, y, zc)))
    # ---------------------------------------------------------------- cubicle 1 (photo 1)
    s = S["s1"]; yc = (L.STALLS[0][0] + L.STALLS[0][1])/2 + .0; Rw = wall((-1, 0, 0)); bxw = L.RX - .001; at = lambda m, dy=0, z=0, dx=0: m.xf(Rw, (bxw - dx, yc + dy, z))
    pn = C.pan(True); st = C.seat(); ld = C.lid(); ci = C.cistern(.40, .17, .36, "ceramic"); PAN = pn
    s.append(at(pn)); s.append(at(st, z=.402)); lx = ld.copy(); lx.v -= [0, .222, 0]; lx = lx.xf(rot((1, 0, 0), 1.80), (0, .228, .425)); lidw = at(lx); s.append(lidw); cw = at(ci, z=.425); cw.mask[:, 1] = .35; s.append(cw); s.append(at(C.bowl_water())); s += [at(lathe([(0, .012), (.012, .010), (.0125, 0)][::-1], 14, "plastic_white").xf(None, (q, .225, .414))) for q in (-.075, .075)]
    s.append(at(box(.10, .26, .001, .0004, "crumble", 1, (0, .5, .02), mask=(1, 0, 0, 0)))); s.append(at(lathe([(0, .010), (.018, .009), (.020, 0)][::-1], 20, "chrome", mask=(.4, .2, 0, .9)).xf(None, (.02, .10, .818))))
    cx = yc; hp = np.array([4.665, 5.6 - (2.4 + .62 + .24), .905]); P = spline([hp + [.02, 0, 0], hp + [-.03, 0, 0], hp + [-.055, .03, -.03], hp + [-.06, .09, -.075], (4.61, yc - .205, .79)], 40); s.append(tube(P, .0075, 12, "hose", mask=(.5, .3, 0, .6))); s.append(lathe([(.010, 0), (.0135, 0), (.0135, .018), (.010, .018)], 6, "brass", mask=(.4, .4, 0, .6)).xf(basis((0, 0, 1), (0, 1, 0), (-1, 0, 0)), hp + [-.01, 0, 0])); s.append(tube([hp + [.03, 0, 0], hp + [-.012, 0, 0]], .011, 12, "rust", mask=(.7, .5, 0, .6))); s.append(lathe([(.010, 0), (.014, 0), (.014, .022), (.010, .022)], 6, "brass").xf(basis((1, 0, 0), (0, 0, -1), (0, 1, 0)), (4.61, yc - .222, .79)))
    q = ph("plunger"); s.append(q.xf(None, (4.60, 3.10, 0)).set(mask=(.45, 0, 0, .3)))
    br = [lathe([(0, .004), (.045, .003), (.050, 0), (.052, .004), (.047, .02), (.044, .125), (.047, .130), (.044, .131), (.041, .125), (.043, .012), (0, .010)], 28, "plastic_white"), tube(spline([(.0, 0, .05), (.012, .0, .16), (.045, .008, .30), (.070, .012, .40)], 20), np.r_[np.full(12, .0075), np.linspace(.008, .013, 8)], 12, "plastic_white")]
    for _ in range(150): a = rng.uniform(0, TAU); z_ = rng.uniform(.06, .15); br.append(tube([(0.004, 0, z_), (.004 + .033*math.cos(a), .033*math.sin(a), z_ + rng.uniform(-.012, .02))], .0009, 3, "plastic_white", cap=False))
    s.append(join(br).set(mask=(.45, .55, 0, .3), rnd=r3()).xf(rot(Z, 2.6), (4.16, 3.02, 0)))
    def d1(p): return smin(sd_box(p, (0, .075, .15), (.15, .075, .15), .055), sd_box(p, (0, .06, .06), (.14, .06, .075), .03), .01)   # big white roll housing with a grimy skirt
    dd = mesh_sdf(d1, (-.17, -.005, -.03), (.17, .17, .32), .0055, "plastic_white", 7000); dd.mask[:] = (.3, .2, 0, .5); low_ = dd.v[:, 2] < .10; dd.mask[low_, 0] = .85; dd.mask[low_, 1] = .6; dw = dd.xf(wall((0, -1, 0)), (4.06, 3.199, .78)); s.append(dw); dv = bvh(dw); s.append(LT.ribbon([(4.02, 3.12, .775), (4.02, 3.115, .70), (4.03, 3.11, .62)], .10, "paper", rng).xf() if False else box(.10, .002, .13, .0005, "paper", 1, (4.03, 3.125, .715)).set(rnd=r3()))
    for x_, z_, i, sz, sh in ((4.16, .98, 0, .085, "disc"), (4.10, .985, 1, .06, "rect"), (4.03, .97, 3, .075, "disc"), (3.97, .99, 4, .055, "rect"), (4.13, .90, 6, .06, "rect"), (4.05, .89, 7, .07, "rect"), (3.97, .90, 8, .05, "rect"), (4.0, 1.03, 10, .05, "rect"), (4.10, 1.04, 11, .055, "disc")): stick("s1", dv, (x_, 3.05, z_), (0, -1, 0), i, sz, shape=sh, reach=.15)
    cv_ = bvh(cw); DEC["s1"] += [wrapq(cv_, (4.51, yc, .625), (-1, 0, 0), Z, .37, .30, cell=gcell(0), mat="decal", n=(9, 9), rng=rng)]; lv = bvh(lidw); nL = nrm(np.array([-math.sin(1.80 - math.pi/2 + 1.5708) , 0, 0]) + np.array([0, 0, .0])); upL = np.array([math.cos(1.80) * -1, 0, math.sin(1.80)]); fL = nrm(np.array([-1, 0, 1/math.tan(1.80) * -1 * -1])); DEC["s1"] += [wrapq(lv, lidw.v.mean(0) + fL * .02, fL, Z, .33, .43, cell=gcell(1), mat="decal", n=(13, 13), rng=rng, reach=.06)]
    for x_, z_, i, sz in ((.12, .825, 12, .05), (-.09, .826, 15, .055)): stick("s1", cv_, (4.60, yc + x_, .84), (0, 0, 1), i, sz, up=(1, 0, 0), reach=.05)
    s.append(drop("s1", lib[7], 3.98, 2.32)) if False else drop("s1", lib[7], 3.98, 2.36, mask=(.65, .5, 0, 0))
    # sticker clusters on the walls (both reference photos)
    def wst(cl, x, N, i, sz, **k): stick(cl, None, x, N, i, sz, **k)
    u2y = lambda u: L.RY - u
    for u, z_, i, sz, sh in ((2.4+.55, 1.13, 0, .085, "rect"), (2.4+.50, 1.24, 13, .07, "rect"), (2.4+.60, 1.24, 16, .06, "rect"), (2.4+.72, 1.34, 17, .075, "rect"), (2.4+.86, 1.33, 18, .065, "rect"), (2.4+.57, 1.05, 20, .05, "disc"), (2.4+.3, 1.36, 22, .07, "rect"), (2.4+.42, 1.35, 23, .06, "disc"), (2.4+.94, 1.45, 24, .06, "rect")): wst("s1", (L.RX - .0006, u2y(u), z_), (-1, 0, 0), i, sz, shape=sh)
    for _ in range(16): sd = rng.random() < .6; wst("s1", (rng.uniform(3.5, 4.6), 3.1994 if sd else 2.1006, rng.uniform(1.0, 1.9)), (0, -1 if sd else 1, 0), rng.integers(32), rng.uniform(.04, .08), shape=rng.choice(["rect", "rect", "disc", "torn"]))
    for _ in range(9): wst("main", (.0008, rng.uniform(.9, 5.4), rng.uniform(1.92, 1.97)), (1, 0, 0), rng.integers(32), rng.uniform(.03, .06), shape=rng.choice(["rect", "disc", "torn"]))
    for _ in range(10): wst("main", (rng.uniform(.2, 3.0), 5.5992, rng.uniform(.9, 1.9)), (0, -1, 0), rng.integers(32), rng.uniform(.04, .08), shape=rng.choice(["rect", "disc", "torn"]))
    for _ in range(16): wst("main", (rng.choice([rng.uniform(.1, .65), rng.uniform(1.8, 4.5)]), .0008, rng.uniform(.9, 1.9)), (0, 1, 0), rng.integers(32), rng.uniform(.04, .085), shape=rng.choice(["rect", "disc", "torn"]))
    for a, b in ((2.1, 2.32), (3.04, 3.50), (4.22, 4.70)):
        for _ in range(4): wst("main", (L.SX - .0008, rng.uniform(a + .05, b - .05), rng.uniform(.9, 1.85)), (-1, 0, 0), rng.integers(32), rng.uniform(.035, .07), shape=rng.choice(["rect", "disc", "torn"]))
    # ---------------------------------------------------------------- cubicle 2 (photo 3)
    s = S["s2"]; yc = 3.85; pn2 = pn.copy(); s.append(at(C.pan(False), 0)); sg = C.seat(True); s.append(at(sg, z=.402)); s.append(at(C.bowl_water())); h2 = C.cistern(.48, .19, .33, "ochre", True, -.018); h2.mask[:] = (.35, .1, 0, .5); hc = at(h2, z=2.07); s.append(hc); hv = bvh(hc); DEC["s2"] += [wrapq(hv, (4.49, yc, 2.24), (-1, 0, 0), Z, .46, .30, cell=gcell(2), mat="decal", n=(9, 9), rng=rng)]
    s += [box(.10, .02, .03, .003, "ochre", 1, (4.65, yc + q, 2.055)) for q in (-.17, .17)]
    P = bend([(4.585, yc, 2.075), (4.585, yc, 1.80), (4.70, yc, 1.80)], .05, 12); s.append(tube(P, .022, 18, "ochre", mask=(.4, .15, 0, .6), rnd=r3())); s.append(lathe([(.024, 0), (.032, .002), (.032, .030), (.024, .034)], 8, "ochre").xf(None, (4.585, yc, 2.035)).set(mask=(.4, .2, 0, .8))); s.append(lathe([(.023, 0), (.040, 0), (.038, .008), (.023, .010)], 24, "ochre").xf(basis((0, 0, 1), (0, 1, 0), (-1, 0, 0)), (4.70, yc, 1.80)))
    s.append(tube([(4.60, yc - .24, 2.33), (4.60, yc - .32, 2.335), (4.60, yc - .335, 2.32)], .006, 10, "galv", mask=(.4, .3, 0, .8))); top = (4.60, yc - .335, 2.315)
    D["chain"] = dict(m=join([chain([(0, 0, 0), (.003, .002, -.5), (0, 0, -1.12)], .0021, .021, .0068, "beam"), lathe([(0, -.075), (.010, -.07), (.013, -.045), (.008, -.012), (.003, 0)], 16, "plastic_black").xf(None, (0, 0, -1.115))]).set(mask=(.3, .3, 0, .8)), p=top, group="s2")
    P = bend([(4.60, yc - .24, 2.13), (4.60, yc - .30, 2.13), (4.60, yc - .30, 2.05), (4.70, yc - .30, 2.05)], .03); s.append(tube(P, .008, 10, "copper", mask=(.5, .4, 0, .5)))
    jd = [lathe([(0, .118), (.05, .1175), (.115, .112), (.134, .095), (.138, .070), (.138, .012), (.135, .0)][::-1], 56, "plastic_white")]; j = join(jd); fr_ = (j.v[:, 1] < -.03) & (j.v[:, 2] > .02); j.mask[:] = (.25, .15, 0, .5); j.mat[fr_ & (j.v[:, 1] < -.045)] = MAT["plastic_grey"]; j = j.xf(flatw((-1, 0, 0)), (4.70, yc - .02, 1.42)); s.append(j); jv = bvh(j); stick("s2", jv, (4.56, yc - .015, 1.515), (-1, 0, 0), 25, .062, shape="disc", curl=0); stick("s2", jv, (4.56, yc + .055, 1.45), (-1, 0, 0), 26, .055, curl=0); DEC["s2"] += [wrapq(jv, (4.56, yc - .02, 1.41), (-1, 0, 0), Z, .22, .20, cell=gcell(3), mat="decal", n=(15, 15), rng=rng)]; s.append(box(.012, .012, .02, .003, "chrome", 2, (4.576, yc - .02, 1.42)))
    sl = [[(x_ - .105, z_ - .004), (x_ + .105, z_ - .004), (x_ + .105, z_ + .004), (x_ - .105, z_ + .004)] for x_ in (0,) for z_ in np.arange(-.095, .096, .0158)]; vg = plate([(-.13, -.13), (.13, -.13), (.13, .13), (-.13, .13)], .0022, "stainless", holes=sl); s.append(join([vg] + [screw((a, b, .0022), Z, .004).xf(None, (0, 0, 0)) for a in (-.118, .118) for b in (-.118, .118)]).set(mask=(.55, .3, 0, .9), rnd=r3()).xf(flatw((-1, 0, 0)), (4.694, yc - .33, 1.87))); s.append(box(.002, .24, .24, .0004, "rubber", 1, (4.6985, yc - .33, 1.87))); s += [M(np.array([(0, -.105, -.004), (0, .105, -.004), (-.010, .105, -.011), (-.010, -.105, -.011)]) * [-1, 1, 1] + [4.6915, yc - .33, 1.87 + z_ + .008], [(0, 1, 2), (0, 2, 3)], None, "stainless") for z_ in np.arange(-.095, .096, .0158)][:0]
    hl = [[(x_ + .017 * math.cos(t), .0 + .017 * math.sin(t)) for t in np.linspace(0, TAU, 24, endpoint=False)] for x_ in (-.105, .0, .105)]; cp = plate([(-.165, -.048), (.165, -.048), (.165, .048), (-.165, .048)], .0025, "stainless", holes=hl); s.append(join([cp] + [lathe([(.0165, .003), (.019, .0045), (.021, .0022)], 24, "chrome").xf(None, (x_, 0, 0)) for x_ in (-.105, 0, .105)] + [screw((a, b, .0025), Z, .0035) for a in (-.155, .155) for b in (-.038, .038)]).set(mask=(.4, .3, 0, 1), rnd=r3()).xf(flatw((-1, 0, 0)), (4.698, yc - .30, .93))); s.append(box(.001, .30, .07, .0003, "rubber", 1, (4.6985, yc - .30, .93)))
    for u, z_, i, sz, spn in ((1.2 + .37, 1.77, 27, .075, .15), (1.2 + .385, 1.69, 28, .085, -.35), (1.2 + .28, 2.31, 29, .10, .0), (1.2+.62, 2.30, 14, .085, 0), (1.2+.76, 2.38, 30, .085, .1)):
        if z_ > 2: stick("s2", hv, (4.50, u2y(u), z_ - .06), (-1, 0, 0), i, sz * .8, shape="disc" if i == 14 else "rect", spin=spn)
        else: wst("s2", (4.6985, u2y(u), z_), (-1, 0, 0), i, sz, spin=spn)
    # ---------------------------------------------------------------- cubicle 3: wrecked
    s = S["s3"]; yc = 5.05; p3 = at(pn, 0); p3.mask[:, :2] = np.clip(p3.mask[:, :2] * 1.7 + .15, 0, 1); s.append(p3); s += [at(q) for q in EX.clog(pn, lib, None, np.random.default_rng(4))]
    c3 = C.cistern(.40, .17, .36, "ceramic", False); c3.mask[:, :2] += .3; c3 = c3.xf(rot((0, 1, 0), .05)); s.append(at(c3, z=.425)); s.append(at(box(.36, .13, .002, .0005, "water", 1, (0, .097, .56)))); s.append(at(lathe([(0, .0), (.03, .01), (.045, .035), (.03, .06), (0, .07)], 18, "plastic_black").xf(None, (.09, .10, .55)))); s.append(at(tube([(-.05, .1, .43), (-.05, .1, .70)], .013, 12, "plastic_white", mask=(.6, .6, 0, 0))))
    s.append(C.seat().xf(rot(Z, .8) @ rot((1, 0, 0), .06), (3.75, 4.95, .012)).set(mask=(.55, .4, 0, .6))); lx = C.lid(); lx.v -= lx.v.mean(0); s.append(lx.xf(rot(Z, 1.9) @ rot((1, 0, 0), 1.22), (3.42, 5.42, .19)).set(mask=(.5, .3, 0, .6)))
    s.append(tube(spline([(4.70, 5.42, .62), (4.62, 5.42, .60), (4.55, 5.40, .50), (4.52, 5.36, .38), (4.50, 5.30, .34)], 30), .0075, 12, "hose", mask=(.6, .5, 0, .5))); s.append(tube(bend([(4.62, 5.60, .10), (4.62, 5.60, 1.02), (4.62, 5.38, 1.02), (4.70, 5.38, 1.02)], .04) - [0, .035, 0], .0135, 14, "rust", mask=(.6, .5, 0, .8), rnd=r3())); s.append(box(.012, .05, .05, .002, "beam", 1, (4.693, 4.72, 1.30)))
    for _ in range(46): x_, y_ = rng.uniform(3.3, 4.6), rng.uniform(4.56, 5.56); s.append(LT.shard(rng, rng.uniform(.010, .05)).xf(rot(Z, rng.uniform(0, 6)), (x_, y_, .0005)))
    # ---------------------------------------------------------------- urinals
    s = S["alc"]; ur = C.urinal(); us = []
    for i, y in enumerate(L.URINAL_Y):
        u = ur.xf(wall((-1, 0, 0)), (4.6985, y, .46)); u.rnd[:] = r3(); u.mask[:, :2] = np.clip(u.mask[:, :2] * rng.uniform(.8, 1.35), 0, 1); s.append(u); us.append(u); s.append(lathe([(0, .004), (.02, .004), (.026, .002), (.027, 0)][::-1], 22, "stainless", mask=(.7, .7, .6, .5)).xf(None, (4.62, y, .552)))
        if i != 1: P = bend([(4.665, y, 1.06), (4.665, y, 1.30), (4.70, y, 1.30)], .02); s.append(tube(P, .0105, 14, "chrome", mask=(.4, .3, 0, .9))); s.append(lathe([(.012, 0), (.020, .002), (.022, .02), (.022, .055), (.016, .062), (0, .063)], 22, "chrome", mask=(.4, .3, 0, 1)).xf(None, (4.665, y, 1.135))); D[f"valve{i}"] = dict(m=join([lathe([(0, .016), (.012, .015), (.014, .010), (.014, 0)][::-1], 20, "chrome")]).set(mask=(.3, .1, 0, 1)).xf(flatw((-1, 0, 0))), p=(4.643, y, 1.165), group="alc")
        else: s.append(tube([(4.70, y, 1.30), (4.672, y, 1.30)], .0105, 14, "rust", mask=(.6, .6, 0, .8))); s.append(wrapq(bvh(u), (4.40, y, .84), (-.93, 0, .1), Z, .21, .15, .002, (12, 9), cell=cc(6), layer=lab, rng=rng, curl=.3, reach=.12).set(mask=(.2, .1, 0, .2)))
        s.append(trap((4.60, y, .47), (-1, 0, 0), rng, True, i == 1) if i != 2 else tube(bend([(4.60, y, .48), (4.60, y, .33), (4.70, y, .33)], .04), .016, 14, "chrome", mask=(.5, .5, 0, .8)))
        for q in (-1, 1): s.append(screw((4.662, y + q * .135, 1.055), Z, .005)) if False else None
        if i != 1: DEC["alc"].append(wrapq(bvh(u), (4.46, y, 1.0), (-1, 0, .15), Z, .26, .10, cell=gcell(4 + i), mat="decal", n=(11, 5), rng=rng, reach=.1))
    for a, b in ((.72, None), (1.32, None)): s.append(box(.40, .022, .75, .006, "ceramic", 2, (4.50, a, .95), rnd=r3(), mask=(.45, .35, 0, .5)))   # privacy blades
    s.append(ph("can_rusted").xf(None, (4.56, 1.02, 0), 1.25).set(mask=(.4, 0, 0, 0))); s.append(lathe([(0, .012), (.026, .011), (.030, .004), (.028, 0)][::-1], 20, "gum").set(rnd=(.9, .5, .5)).xf(None, (4.57, .42, .575)))
    # ---------------------------------------------------------------- doors
    for i, (a, b) in enumerate(L.DOORS):
        w, h, t = L.DOOR_W, L.DOOR_H, .034; hy = b - .012; o = [box(t - .001, w - .001, .0025, .0008, "timber", 1, (0, -w/2, 0)), box(t - .001, w - .001, .0025, .0008, "timber", 1, (0, -w/2, h)), box(.0025, t - .001, h, .0008, "timber", 1).xf(rot(Z, math.pi/2), (0, 0, h/2)), box(.0025, t - .001, h, .0008, "timber", 1).xf(rot(Z, math.pi/2), (0, -w, h/2))]
        for z in (.18, h - .18): o.append(hinge(.10, "rust" if i != 1 else "stainless").xf(basis((0, 1, 0), (-1, 0, 0), (0, 0, 1)), (-t/2, .002, z)))
        zl = h * .54; o.append(join([box(.05, .012, .075, .004, "stainless", 2, (0, .006, 0)), lathe([(.012, 0), (.012, .006), (.015, .010), (.016, .022), (.010, .027), (0, .027)], 20, "chrome").xf(basis((1, 0, 0), (0, 0, -1), (0, 1, 0)), (0, .012, .008)), box(.055, .008, .012, .002, "chrome", 1, (.03, .016, -.018))]).xf(basis((0, 1, 0) if True else 0, (1, 0, 0), (0, 0, -1)), (t/2, -w + .045, zl)) if i != 2 else screw((t/2, -w + .045, zl), (1, 0, 0)))
        o.append(lathe([(0, .004), (.017, .004), (.020, 0)][::-1], 24, "stainless").xf(flatw((-1, 0, 0)), (-t/2, -w + .045, zl)))
        if i == 1: o.append(join([tube(bend([(0, 0, 0), (0, .035, 0), (0, .04, -.03), (0, .03, -.045)], .012), .004, 8, "chrome")]).xf(basis((0, 1, 0), (1, 0, 0), (0, 0, -1)) @ rot((0, 1, 0), 0), (t/2, -w/2, h - .22)))
        D[f"door{i}"] = dict(m=join(o).set(rnd=r3(), mask=(.45, .3, 0, .8)), p=(L.SX + .05, hy, L.DOOR_Z), group="main", angle=(1.42, 1.78, 1.12)[i], door=i)
    # ---------------------------------------------------------------- litter
    l_ = "litter"; dens = lambda: ([(rng.uniform(.6, 3.0), rng.uniform(.15, 5.5)), (rng.choice([.72, 2.95]) + rng.normal(0, .08), rng.uniform(.2, 5.4)), (rng.uniform(.62, 3.0), rng.choice([.18, 5.42]) + rng.normal(0, .06)), (rng.uniform(3.3, 4.5), rng.uniform(.1, 1.9)), (.62 + abs(rng.normal(0, .35)), .35 + abs(rng.normal(0, .5))), (rng.uniform(.06, .55), rng.uniform(.9, 5.4)), (rng.uniform(3.3, 4.55), rng.uniform(4.6, 5.5)), (rng.uniform(3.3, 3.9), rng.uniform(2.2, 3.1)), (rng.uniform(3.3, 3.9), rng.uniform(3.4, 4.3))][rng.choice(9, p=[.16, .15, .08, .13, .16, .08, .12, .07, .05])])
    for i in range(44): drop(l_, lib[rng.integers(8)], *dens(), mask=(rng.uniform(.1, .8), rng.uniform(0, .5) * (rng.random() < .4), .0, 0))
    for i in range(17): m = flt[rng.integers(4)]; x_, y_ = dens(); drop(l_, m, x_, y_, .001, mask=(rng.uniform(.2, .8), rng.uniform(0, .5) * (rng.random() < .5), .3 * (rng.random() < .4), 0))
    for i in range(120): x_, y_ = dens(); drop(l_, LT.butt(rng), x_, y_, .0004)
    for i in range(18): drop(l_, LT.butt(rng), 4.55 + rng.normal(0, .10), rng.choice(L.URINAL_Y) + rng.normal(0, .12), .0004)
    for P, w in (([(3.62, 2.86, .002), (3.5, 2.70, .002), (3.42, 2.45, .004), (3.2, 2.40, .002), (2.95, 2.52, .002), (2.72, 2.44, .003), (2.60, 2.60, .002)], .10), ([(4.12, 5.35, .30), (4.05, 5.3, .12), (3.95, 5.22, .004), (3.7, 5.3, .002), (3.5, 5.1, .003), (3.3, 5.12, .002)], .10), ([(1.05, 1.6, .002), (1.2, 1.9, .003), (1.15, 2.2, .002), (1.35, 2.4, .003)], .10), ([(3.95, 4.05, .002), (3.75, 4.18, .003), (3.55, 4.1, .002), (3.35, 4.15, .002)], .10)): S[l_].append(LT.ribbon(P, w, "paper", rng))
    for i in range(60): x_, y_ = dens(); S[l_].append(LT.shard(rng, rng.uniform(.004, .02)).xf(rot(Z, rng.uniform(0, 6)), (x_, y_, .0004)))
    for i in range(40): x_, y_ = dens(); S[l_].append(LT.hair(rng, rng.uniform(.04, .16)).xf(None, (x_, y_, .0005)))
    for i in range(24): x_, y_ = rng.uniform(.7, 3), rng.uniform(.3, 5.4); S[l_].append(lathe([(0, .0014), (.006, .0013), (.0095, .0006), (.0105, 0)][::-1], 14, "gum").xf(rot(Z, rng.uniform(0, 6)), (x_, y_, .0002), (1, rng.uniform(.6, 1), 1)).set(rnd=(rng.uniform(0, .5), .5, .5)))
    # ---- things worth finding, left along the counter
    fd = os.environ.get("HANDS", "hands/package/dist/profiles/generic-hand/right.glb"); put = lambda n, m, x, y, z, a, tilt=None: D.__setitem__(n, dict(m=m.xf(rot(Z, a) @ (np.eye(3) if tilt is None else tilt)), p=(x, y, cz + z), group="main", rest=float(a)))
    put("it_phone", EX.phone(), .455, 3.05, .0055, 1.95); lay = rot((0, 1, 0), math.pi/2); put("it_marker", EX.marker(), .455, 1.93, .0083, .55, lay); put("it_cap", EX.cap(), .50, 2.10, .0090, -.9, lay); pk = ph("cigarette_pack").copy(); pk.mask[:, 0] = .15; put("it_pack", pk.xf(rot((1, 0, 0), math.pi/2)), .44, .93, .0062, 2.2)
    ph("vintage_lighter"); zl = _ph["vintage_lighter"]; body = join([v for k, v in zl.items() if "hinge" not in k]); lidm = join([v for k, v in zl.items() if "hinge" in k]); put("it_lighter", join([body, lidm]).xf(rot((1, 0, 0), -math.pi/2)), .50, 1.02, .0072, .7)
    for n, m in EX.held(fd, None, rng).items(): D["held_" + n] = dict(m=m, p=(0, 0, 0), group="main")
    for n, m in zip(("filter", "paper", "ash"), EX.cig()): D["held_" + n] = dict(m=m, p=(0, 0, 0), group="main")
    D["held_lbody"] = dict(m=body.copy(), p=(0, 0, 0), group="main"); D["held_llid"] = dict(m=lidm.copy(), p=(0, 0, 0), group="main"); D["held_fly"] = dict(m=EX.fly(), p=(0, 0, 0), group="main")
    # broken mirror splinters in and under the basin
    for i in range(16): x_, y_ = rng.uniform(.10, .5), 3.45 + rng.normal(0, .12); m = LT.shard(rng, rng.uniform(.008, .03), "stainless", .004); S["main"].append(m.xf(rot(Z, rng.uniform(0, 6)), (x_ if abs(x_ - .28) > .2 else .52, y_, cz + .0042)).set(mask=(.1, 0, 0, .2)))
    # ---------------------------------------------------------------- things you can kick (dynamic, unbaked occluders)
    wb = ph("wine_bottles_01", "bordeaux"); wb2 = ph("wine_bottles_01", "burgundy"); cen = lambda m: M(m.v - (m.v.min(0) + m.v.max(0))/2, m.f, m.n, m.mat, m.rnd, m.mask, m.uv, m.tl)
    lay_ = lambda m: cen(m).xf(rot((0, 1, 0), math.pi/2))
    sc = ph("spray_paint_bottles_02", "dented"); sc = ph("spray_paint_bottles_02").copy(); left = sc.v[:, 0] < 0; 
    def half(m, side): k = (m.v[:, 0] < 0) if side else (m.v[:, 0] >= 0); f = m.f[k[m.f].all(1)]; ix = np.unique(f); mp = np.zeros(len(m.v), int); mp[ix] = np.arange(len(ix)); return M(m.v[ix], mp[f], m.n[ix], m.mat[ix], m.rnd[ix], m.mask[ix], m.uv[ix], m.tl[ix])
    kick = [("can", lay_(LT.can(rng, lab, cc(0), .25)), 1.75, 1.35, .034), ("can", lay_(LT.can(rng, lab, cc(1), .55)), 2.35, 2.55, .031), ("can", lay_(LT.can(rng, lab, cc(2), .12)), 3.75, 1.55, .034), ("glass", lay_(wb), 2.62, .72, .038), ("glass", lay_(wb2), 1.05, 3.55, .040), ("spray", lay_(half(sc, True)), 2.55, 4.35, .033), ("spray", lay_(half(sc, False)), 3.55, 1.02, .033), ("pet", lay_(LT.pet(rng)), 1.55, 4.85, .030), ("cup", lay_(LT.cup(rng, lab, cc(3), .25)), 1.95, .95, .038), ("paper", cen(lib[0]), 1.9, 2.3, .030), ("paper", cen(lib[2]), 2.75, 3.2, .036), ("paper", cen(lib[4]), 1.25, 2.75, .028), ("paper", cen(lib[1]), 2.2, 1.7, .032), ("paper", cen(lib[5]), 1.45, 3.9, .034)]
    for i, (k, m, x_, y_, r) in enumerate(kick): m.mask[:, 0] = np.maximum(m.mask[:, 0], .2); D[f"kick{i}"] = dict(m=m, p=(x_, y_, r), group="litter", kick=k, r=r, yaw=float(rng.uniform(0, TAU)), len=float(np.ptp(m.v[:, 0])))
    return S, {k: v for k, v in D.items() if v}, DEC, join(MR), tubes
