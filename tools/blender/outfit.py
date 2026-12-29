"""Clothes and small things made to measure on the finished body: Lauren's leather jacket and heeled
knee boots, the rings, watch, necklace and earrings. Metres, z up, facing -y; x > 0 is the wearer's left.

Channels for the shader travel as point attributes: chG (distance to a zip / 0.1 m, or the material of a trinket), chB."""
import numpy as np, bpy, bmesh, heapq
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
unit = lambda v: v / max(1e-9, np.linalg.norm(v))
units = lambda v: v / np.maximum(1e-12, np.linalg.norm(v, axis=-1, keepdims=True))
bone = lambda rig, n, tail=False: np.array(rig.matrix_world @ (rig.data.bones['mixamorig:' + n].tail_local if tail else rig.data.bones['mixamorig:' + n].head_local))

def co_of(me): a = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', a); return a.reshape(-1, 3).astype(float)
def nr_of(me): me.update(); return np.array([v.normal[:] for v in me.vertices], float)
def put(me, co): me.vertices.foreach_set('co', np.asarray(co, np.float32).ravel()); me.update()
def channel(ob, name, val):
    a = ob.data.attributes.get(name) or ob.data.attributes.new(name, 'FLOAT', 'POINT'); a.data.foreach_set('value', np.broadcast_to(np.asarray(val, np.float32), len(ob.data.vertices)).copy())
def make(name, V, F, g=1., b=1.):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in V], [], F); me.update(); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); me.uv_layers.new(name='UVMap'); channel(ob, 'chG', g); channel(ob, 'chB', b); return ob
def loft(rings, cap0=False, cap1=False, closed=True):
    """rings: list of (n,3). Quads between neighbours, wound so that ring direction x ring order points out."""
    n = len(rings[0]); V = np.concatenate(rings); F = []
    for r in range(len(rings) - 1):
        for i in range(n if closed else n - 1): j = (i + 1) % n; F.append((r * n + i, r * n + j, r * n + n + j, r * n + n + i))
    V = list(V)
    for cap, r in ((cap0, 0), (cap1, len(rings) - 1)):
        if cap: c = len(V); V.append(np.mean(rings[r], 0)); F += [(c, r * n + (i + 1) % n, r * n + i) if r == 0 else (c, r * n + i, r * n + (i + 1) % n) for i in range(n)]
    return np.array(V), F
def join(name, obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = name; return o
def faceout(ob):
    """Make faces look away from the middle of whatever they belong to."""
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(ob.data); bm.free(); ob.data.update()
def weights(ob, W):
    for n, w in W.items():
        g = ob.vertex_groups.get('mixamorig:' + n) or ob.vertex_groups.new(name='mixamorig:' + n)
        for i in np.where(np.asarray(w) > .004)[0]: g.add([int(i)], float(w[i]), 'REPLACE')
def borrow(ob, src, tree, pick=None):
    """Weights of the nearest point of the body, blended over the triangle it lies on."""
    names = {g.index: g.name for g in src.vertex_groups if g.name.startswith('mixamorig:')}; me = src.data; mv = [{names[e.group]: e.weight for e in v.groups if e.group in names} for v in me.vertices]; polys = tree[1]; out = {}
    for i, v in enumerate(ob.data.vertices):
        p, n, f, d = tree[0].find_nearest(v.co); ids = polys[f]; k = [1 / (1e-4 + (me.vertices[q].co - p).length) for q in ids]; t = sum(k)
        for q, kk in zip(ids, k):
            for g, w in mv[q].items(): out.setdefault(g, np.zeros(len(ob.data.vertices)))[i] += w * kk / t
    for g, w in out.items():
        G = ob.vertex_groups.get(g) or ob.vertex_groups.new(name=g)
        for i in np.where(w > .004)[0]: G.add([int(i)], float(w[i]), 'REPLACE')
def tree_of(b, mix):
    gi = b.vertex_groups['body'].index; ok = np.array([any(e.group == gi for e in v.groups) for v in b.data.vertices]); P = [tuple(p.vertices) for p in b.data.polygons if all(ok[i] for i in p.vertices)]; return BVHTree.FromPolygons([Vector(c) for c in mix], P), P
def outside(co, T, gap, reach=.09):
    out = co.copy(); gap = np.broadcast_to(gap, len(co))
    for i, c in enumerate(co):
        p, n, _, d = T.find_nearest(Vector(c), reach)
        if p is None: continue
        s = (Vector(c) - p).dot(n)
        if s < gap[i]: out[i] = c + np.array(n) * (gap[i] - s)
    return out
def links(me): e = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', e); return e.reshape(-1, 2)
def relax(co, e, it, w):
    n = np.zeros(len(co)); np.add.at(n, e[:, 0], 1); np.add.at(n, e[:, 1], 1)
    for _ in range(it): s = np.zeros_like(co); np.add.at(s, e[:, 0], co[e[:, 1]]); np.add.at(s, e[:, 1], co[e[:, 0]]); co = co + (s / np.maximum(n, 1)[:, None] - co) * np.asarray(w)[:, None]
    return co

# ---------------------------------------------------------------------------------------------------- boots
#        instep (forward, up)   sole or heel back        half width, squareness of the sole side
LAST = [((.047, .042), (-.040, .042), .0325, 2.), ((.0515, .020), (-.0455, .017), .0322, 2.), ((.059, .000), (-.0525, -.010), .0322, 2.1), ((.067, -.017), (-.0535, -.0335), .0312, 2.3), ((.077, -.033), (-.030, -.0405), .0305, 3.2), ((.088, -.048), (-.002, -.0505), .0315, 4.),
        ((.099, -.0605), (.030, -.0715), .0335, 4.5), ((.111, -.0715), (.056, -.0965), .0365, 4.5), ((.124, -.0815), (.079, -.1130), .0392, 4.5), ((.139, -.0900), (.106, -.1143), .0383, 4.5), ((.154, -.0960), (.134, -.1142), .0325, 4.), ((.168, -.1005), (.158, -.1135), .0228, 3.2), ((.178, -.1045), (.175, -.1125), .0122, 2.6), ((.1825, -.1085), (.1825, -.1105), .0030, 2.)]
SOLE = .0036; FLOOR = -.1143 - SOLE
def boots(b, mix, rig, T):
    N = 36; th = np.arange(N) / N * 2 * np.pi; obs = []
    for s, side in ((1, 'Left'), (-1, 'Right')):
        A, B, K = bone(rig, side + 'Foot'), bone(rig, side + 'ToeBase'), bone(rig, side + 'Leg'); fw = B - A; fw[2] = 0; fw = unit(fw); med = np.cross(fw, [0, 0, 1.]) * s; up = np.array([0, 0, 1.]); P = lambda a, m, h: A + np.multiply.outer(a, fw) + np.multiply.outer(m, med) + np.multiply.outer(h, up)
        W = lambda p: ((p - A) @ fw, (p - A) @ med, p[:, 2] - A[2])
        # --- the shaft: her own calf, with ease, smoothed the way leather bridges hollows
        top = K[2] - A[2] - .036; H = np.r_[np.linspace(top, .125, 19), np.linspace(.119, .046, 17)]; R = np.zeros((len(H), N, 2))
        for i, h in enumerate(H):
            c = A + (K - A) * (h / (K[2] - A[2]))
            for j, t in enumerate(th):
                d = np.cos(t) * fw + np.sin(t) * med; hit = T.ray_cast(Vector(c), Vector(d), .2); r = hit[3] if hit[0] is not None else .045; r += .0048 + .0055 * np.exp(-((h - .085) / .06) ** 2) + .0085 * sm(top - .10, top, h); q = c + d * r - A; R[i, j] = q @ fw, q @ med
        for _ in range(3): R[1:-1] = R[1:-1] * .5 + (R[:-2] + R[2:]) * .25
        for _ in range(3): R = R * .6 + (np.roll(R, 1, 1) + np.roll(R, -1, 1)) * .2
        # --- the foot, lofted along a heeled last
        Fk = np.array([k[0] for k in LAST]); Bk = np.array([k[1] for k in LAST]); Wk = np.array([k[2] for k in LAST]); Kk = np.array([k[3] for k in LAST])
        def cr(a, t): i = np.clip(int(t), 0, len(a) - 2); f = t - i; p = [a[np.clip(i + k, 0, len(a) - 1)] for k in (-1, 0, 1, 2)]; return .5 * (2 * p[1] + (p[2] - p[0]) * f + (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3]) * f * f + (3 * p[1] - p[0] - 3 * p[2] + p[3]) * f ** 3)
        ts = np.r_[np.linspace(0, 4, 21), np.linspace(4.2, 13, 40)]; foot = []
        for t in ts:
            F, S, w, k = cr(Fk, t), cr(Bk, t), cr(Wk, t), cr(Kk, t); x0 = -.42 * sm(2.5, 6, t); c, n = np.cos(th), np.sin(th); e = np.where(c >= 0, 1., 2 / k); x = np.where(c >= 0, x0 + (1 - x0) * np.abs(c) ** 1., x0 - (1 + x0) * np.abs(c) ** e); m = w * np.sign(n) * np.abs(n) ** e
            m = m * np.where(c > 0, 1 - .10 * sm(5, 8, t) * c, 1.) + .0035 * sm(6, 9, t) * (1 - .3 * sm(10, 13, t)); a = (F[0] + S[0]) / 2 + (F[0] - S[0]) / 2 * x; h = (F[1] + S[1]) / 2 + (F[1] - S[1]) / 2 * x; foot.append(np.stack([a, m, h], 1))
        shaft = [np.stack([R[i, :, 0], R[i, :, 1], np.full(N, H[i])], 1) for i in range(len(H))]; tilt = lambda r, h: h + (.011 * np.cos(th)) * sm(top - .07, top, h)
        for r, h in zip(shaft, H): r[:, 2] = tilt(r, h)
        for i, r in enumerate(shaft):            # hand over to the last at the ankle
            k = float(1 - sm(.042, .098, H[i])); f0 = foot[0].copy(); f0[:, 2] = r[:, 2]; r += (f0 - r) * k
        rings = shaft + foot[1:]; Q = np.array(rings)
        # creases where the ankle bends
        a, m, h = Q[..., 0], Q[..., 1], Q[..., 2]; C = np.stack([a.mean(1), m.mean(1)], 1)[:, None]; d = np.stack([a, m], 2) - C; d /= np.linalg.norm(d, axis=2, keepdims=True); win = sm(-.022, .012, h) * (1 - sm(.055, .115, h)); front = .5 + .5 * np.cos(th)[None]
        fold = np.sin(2 * np.pi * (h / .0235 + .30 * np.cos(th)[None] + .13 * np.sin(2 * th)[None] + s * .1)); fold = np.sign(fold) * np.abs(fold) ** .8; amp = .0021 * win * (.45 + .55 * np.abs(2 * front - 1)); Q[..., 0] += d[..., 0] * fold * amp; Q[..., 1] += d[..., 1] * fold * amp
        big = .0009 * sm(.10, .16, h) * (1 - sm(top - .09, top - .03, h)) * np.sin(2 * np.pi * h / .083 + 2.2 * np.sin(th)[None] + s); Q[..., 0] += d[..., 0] * big; Q[..., 1] += d[..., 1] * big
        def inn(r0, k, dz): c0 = r0.mean(0); return np.c_[r0[:, :2] + (c0[:2] - r0[:, :2]) * (k / np.linalg.norm(c0[:2] - r0[:, :2], axis=1, keepdims=True)), r0[:, 2] + dz]
        lip = [inn(Q[3], .0040, 0), inn(Q[2], .0038, 0), inn(Q[1], .0036, 0), inn(Q[0], .0034, .0004), inn(Q[0], .0020, .0020), inn(Q[0], .0006, .0014)]; Q = np.concatenate([np.array(lip), Q]); V, F = loft([P(r[:, 0], r[:, 1], r[:, 2]) for r in Q], cap1=True)
        arc = np.abs(np.arange(N) - N // 4); arc = np.minimum(arc, N - arc) * (2 * np.pi * .05 / N); g = np.ones((len(Q), N)); hh = Q[..., 2]; use = (hh > .012) & (hh < top - .004) & (np.arange(len(Q))[:, None] >= len(lip)); g = np.where(use, np.clip(arc / .1, 0, 1), 1.); up_ = make('boot' + side, V, F, np.r_[g.ravel(), 1.])
        # --- sole and heel, their own pieces so the edges stay crisp
        so = []
        for t in np.r_[np.linspace(3.9, 12, 32), 12.5, 13]:
            S, w, F_ = cr(Bk, t), cr(Wk, t), cr(Fk, t); SL = .0012 + (SOLE - .0012) * sm(5.2, 7.6, t); wb = w * (.97 if t < 11 else 1.) + .0014; c = .0035 * sm(6, 9, t) * (1 - .3 * sm(10, 13, t)); a = S[0] + (.0018 if t > 12.9 else 0); z = S[1]; so.append(np.array([P(a, c + x * wb, z + q) for x, q in ((-.55, .0010), (.55, .0010), (.96, .0012), (1., -.0004), (.99, -SL), (.5, -SL), (-.5, -SL), (-.99, -SL), (-1., -.0004), (-.96, .0012))]))
        V, F = loft(so[::-1], True, True); sole = make('sole' + side, V, F); hl = []
        for u in np.r_[np.linspace(0, .93, 13), .932, 1.]:
            f = sm(0, 1, u ** .62); ab, af = -.0515 + .0080 * f + .0022 * np.sin(np.pi * u), -.002 - .0205 * f; w = .0283 - .0148 * f; c, n = np.cos(th), np.sin(th); e = np.where(c >= 0, .45, 1.); a = (ab + af) / 2 + (af - ab) / 2 * np.sign(c) * np.abs(c) ** e; m = w * np.sign(n) * np.abs(n) ** e; tz = np.interp(a, [-.0535, -.030, -.002, .02], [-.0320, -.0398, -.0498, -.063]); hl.append(P(a, m, tz * (1 - u) + FLOOR * u + (.0005 if u == 1. else 0)))
        V, F = loft(hl, False, True); heel = make('heel' + side, V, F)
        for o in (up_, sole, heel):
            a, m, h = W(co_of(o.data)); toe = sm(.062, .100, a) * (h < -.03); leg = sm(-.014, .058, h) * (o is up_); weights(o, {side + 'Leg': leg, side + 'ToeBase': toe * (1 - leg), side + 'Foot': (1 - toe) * (1 - leg)}); obs.append(o)
        print('BOOT', side, 'lift', round(-FLOOR - A[2], 4), 'top', round(A[2] + top, 3), 'verts', len(up_.data.vertices))
    o = join('shoes', obs); return o

# --------------------------------------------------------------------------------------------------- jacket
HEM = .925
def jacket(b, mix, dress, rig, T, TP):
    SA, EL, WR = bone(rig, 'LeftArm'), bone(rig, 'LeftForeArm'), bone(rig, 'LeftHand'); dU, dF = unit(EL - SA), unit(WR - EL); LU, LF = np.linalg.norm(EL - SA), np.linalg.norm(WR - EL); yc = -.028; M = lambda c: np.stack([np.abs(c[:, 0]), c[:, 1], c[:, 2]], 1)
    zn = lambda c: 1.372 + .52 * c[:, 1] + .10 * np.maximum(0, np.abs(c[:, 0]) - .05)
    xo = lambda z: np.interp(z, [.90, .94, 1.00, 1.08, 1.16, 1.24, 1.30, 1.34, 1.40], [.083, .078, .068, .064, .070, .070, .062, .052, .046])
    o = b.copy(); o.data = b.data.copy(); o.name = 'jk'; bpy.context.scene.collection.objects.link(o); gi = b.vertex_groups['body'].index; body = np.array([any(e.group == gi for e in v.groups) for v in o.data.vertices]); c = mix; q = M(c); far = q[:, 0] > .25
    keep = body & (c[:, 2] < 1.46) & (far | (c[:, 2] > HEM - .06)) & ((q - EL) @ dF < LF + .05); bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[v for i, v in enumerate(bm.verts) if not keep[i]], context='VERTS'); bm.to_mesh(o.data); bm.free()
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers): o.modifiers.remove(m)
    m = o.modifiers.new('s', 'SUBSURF'); m.levels = 2; m.subdivision_type = 'CATMULL_CLARK'; bpy.ops.object.modifier_apply(modifier='s')
    def cut(f):
        """Move the nearest points onto f = 0 and drop the far side, so that the edge is a clean line."""
        me = o.data; c = co_of(me); v = f(c); e = links(me); done = np.zeros(len(c), bool); x = e[np.sign(v[e[:, 0]]) * np.sign(v[e[:, 1]]) < 0]; x = x[np.argsort(np.minimum(np.abs(v[x[:, 0]]), np.abs(v[x[:, 1]])))]
        for a, b_ in x:
            if done[a] or done[b_] or v[a] * v[b_] >= 0: continue
            k = v[a] / (v[a] - v[b_]); p = c[a] + (c[b_] - c[a]) * k; i = a if k < .5 else b_; c[i] = p; v[i] = 0; done[i] = True
        put(me, c); bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[w for w in bm.verts if v[w.index] < -1e-7], context='VERTS'); bmesh.ops.delete(bm, geom=[w for w in bm.verts if not w.link_faces], context='VERTS'); bm.to_mesh(me); bm.free(); me.update()
    cut(lambda c: LF + .010 - (M(c) - EL) @ dF); cut(lambda c: np.where(np.abs(c[:, 0]) > .25, 1., c[:, 2] - HEM)); cut(lambda c: np.where((np.abs(c[:, 0]) < .13) & (c[:, 2] > 1.25), zn(c) - c[:, 2], 1.)); cut(lambda c: np.where(c[:, 1] < yc + .02, np.abs(c[:, 0]) - xo(c[:, 2]), 1.))
    bm = bmesh.new(); bm.from_mesh(o.data); bv_ = {v for x in bm.edges if x.is_boundary for v in x.verts}; bmesh.ops.remove_doubles(bm, verts=list(bv_ | {x.other_vert(v) for v in bv_ for x in v.link_edges}), dist=.0024); bmesh.ops.delete(bm, geom=[x for x in bm.edges if not x.link_faces], context='EDGES'); bm.to_mesh(o.data); bm.free()
    me = o.data; c = co_of(me); n = nr_of(me); e = links(me); cnt = np.zeros(len(e), int); ek = {tuple(sorted(x)): i for i, x in enumerate(e.tolist())}
    for p in me.polygons:
        for k in p.edge_keys: cnt[ek[tuple(sorted(k))]] += 1
    edge = np.zeros(len(c), bool); edge[e[cnt == 1].ravel()] = True; q = M(c); arm = (q - EL) @ dF; ua = (q - SA) @ dU; s = np.sign(c[:, 0]); onarm = sm(.0, .05, ua) * sm(.145, .19, q[:, 0]); fopen = edge & (np.abs(q[:, 0] - xo(c[:, 2])) < .003) & (c[:, 1] < yc)
    TD = BVHTree.FromPolygons([Vector(v) for v in co_of(dress.data)], [tuple(p.vertices) for p in dress.data.polygons])
    gap = .0085 + .003 * onarm + .002 * sm(1.2, 1.0, c[:, 2]) * (1 - onarm); new = c + n * gap[:, None]; free = np.where(edge, 0., .5)
    for it in range(16):
        new = relax(new, e, 3, free * (1 - .55 * onarm)); new = outside(new, T, gap * .92)
        if it % 3 == 0 or it > 12: t = ~(onarm > .4); new[t] = outside(new[t], TD, .0055)
    # panels hang from the bust instead of following the waist
    Tj = BVHTree.FromPolygons([Vector(v) for v in new], [tuple(p.vertices) for p in me.polygons]); tor = (onarm < .3) & (new[:, 2] < 1.17) & (np.abs(new[:, 0]) < .25)
    for i in np.where(tor)[0]:
        x, y, z = new[i]; d = np.array([x, y - yc]); r = np.linalg.norm(d); d /= r; R = []
        for zz in (1.168, HEM + .004): h = Tj.ray_cast(Vector((d[0] * .3, yc + d[1] * .3, zz)), Vector((-d[0], -d[1], 0)), .3); R.append(.3 - h[3] if h[0] is not None else None)
        if None in R: ph = np.arctan2(abs(d[0]), -d[1]); R = [v if v is not None else r for v in R]
        env = R[1] + (R[0] - R[1]) * (z - HEM) / (1.168 - HEM)
        if env > r: k = r + (env - r) * .42; new[i, 0], new[i, 1] = d[0] * k, yc + d[1] * k
    new = relax(new, e, 4, free * .6 * (onarm < .3))
    # creases: elbows, sleeves, waist, under the arms
    q = M(new); el = np.where((q - EL) @ dF > 0, (q - EL) @ dF, -((EL - q) @ dU)); ax = np.where(((q - EL) @ dF > 0)[:, None], dF, dU); rad = q - EL - ax * el[:, None]; k_ = .125 * sm(.045, .12, (q - SA) @ dU) * sm(LF - .03, LF - .09, el) * sm(.150, .195, np.abs(new[:, 0])); q = q - rad * k_[:, None]; new = np.stack([q[:, 0] * np.where(new[:, 0] < 0, -1, 1), q[:, 1], q[:, 2]], 1)
    put(me, new); n = nr_of(me); q = M(new); el = np.where((q - EL) @ dF > 0, (q - EL) @ dF, -((EL - q) @ dU)); ax = np.where(((q - EL) @ dF > 0)[:, None], dF, dU); rad = q - EL - ax * el[:, None]; bend = unit(dF - dU); side = np.cross(dU, bend); ph = np.arctan2(rad @ side, rad @ bend); ridge = lambda v: np.sign(np.sin(v)) * np.abs(np.sin(v)) ** .75
    A_ = sm(.17, .21, q[:, 0]); f = .0038 * np.exp(-(el / .052) ** 2) * ridge(2 * np.pi * (el / .031 + .32 * np.cos(ph) * s)) * (.35 + .65 * (.5 + .5 * np.cos(ph))); f += .0021 * (1 - np.exp(-(el / .055) ** 2)) * np.sin(2 * np.pi * el / .062 + 1.9 * np.sin(ph + .6) * s + 1.3) * sm(-LU + .04, -LU + .09, el); f *= A_ * (1 - sm(LF - .045, LF - .02, el))
    ang = np.arctan2(new[:, 2] - 1.19, q[:, 0] - .150); pit = np.exp(-(np.hypot(q[:, 0] - .150, new[:, 2] - 1.19) / .05) ** 2); f += .0011 * pit * np.sin(ang * 6 + s) * (1 - A_)
    az = np.arctan2(new[:, 0], -(new[:, 1] - yc)); f += .0020 * np.exp(-((new[:, 2] - 1.005) / .035) ** 2) * np.sin(2 * np.pi * new[:, 2] / .036 + 2.2 * np.sin(az * 1.0) + 1.1 * np.cos(2 * az)) * (1 - A_) * sm(.35, .9, np.abs(az)); new += n * (f * np.where(edge, .3, 1.))[:, None]
    D = np.full(len(new), 9.); adj = [[] for _ in new]                      # distance to the open edge
    for a, b_ in e: l = float(np.linalg.norm(new[a] - new[b_])); adj[a].append((b_, l)); adj[b_].append((a, l))
    hp = [(0., int(i)) for i in np.where(fopen)[0]]; D[fopen] = 0; heapq.heapify(hp)
    while hp:
        d, i = heapq.heappop(hp)
        if d > D[i] or d > .08: continue
        for j, l in adj[i]:
            if d + l < D[j]: D[j] = d + l; heapq.heappush(hp, (D[j], j))
    new += n * (.0075 * np.exp(-(D / .030) ** 2) * sm(1.33, 1.25, new[:, 2]))[:, None]; hem = np.where(np.abs(new[:, 0]) < .25, new[:, 2] - HEM, LF + .010 - el); new += n * (.0022 * sm(.036, .031, hem))[:, None]; put(me, new)
    # true the edges: slide them into smooth lines, corners staying put
    new = trueup(new, e[cnt == 1])
    put(me, new); hold = np.where(edge, 0., .5) * (D < .05); near_ = np.zeros(len(new)); near_[edge] = 1; near_ = relax(near_[:, None], e, 4, np.full(len(new), .6))[:, 0]; new = relax(new, e, 6, np.where(edge, 0., np.clip(near_ * 1.4, 0, .5))); put(me, new)
    channel(o, 'chG', np.where(new[:, 2] < 1.115, np.clip(D / .1, 0, 1), np.clip(D / .1 + .3 * sm(1.115, 1.13, new[:, 2]), 0, 1))); channel(o, 'chB', 1.)
    # turn every edge in: thickness, then a facing
    bm = bmesh.new(); bm.from_mesh(me); lay = bm.verts.layers.float.get('chG'); bm.normal_update(); es = [x for x in bm.edges if x.is_boundary]; vs = {v for x in es for v in x.verts}; info = {}
    for v in vs: nb = [x.other_vert(v) for x in v.link_edges if not x.is_boundary]; m_ = sum((w.co for w in nb), Vector()) / max(1, len(nb)) if nb else v.co; out = (v.co - m_); out -= v.normal * out.dot(v.normal); info[v] = (v.normal.copy(), out.normalized() if out.length > 1e-6 else Vector())
    side_ = {v: [x.other_vert(v) for x in v.link_edges if x.is_boundary] for v in vs}
    for _ in range(10):                                  # one direction along the whole edge, not one per vertex
        info = {v: ((info[v][0] * 2 + sum((info[w][0] for w in side_[v]), Vector())).normalized(), (info[v][1] * 2 + sum((info[w][1] for w in side_[v]), Vector())).normalized()) for v in vs}
    r = bmesh.ops.extrude_edge_only(bm, edges=es); nv = [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]; ne = [g for g in r['geom'] if isinstance(g, bmesh.types.BMEdge)]; old = {tuple(np.round(v.co, 6)): info[v] for v in vs}; keepi = {}
    for v in nv: nn, out = old[tuple(np.round(v.co, 6))]; v.co = v.co - nn * .0022 + out * .0012; keepi[tuple(np.round(v.co, 6))] = (nn, out); v[lay] = 1.
    for k_, (dn, do) in enumerate(((.0024, -.0010), (.0030, -.0050))):
        r = bmesh.ops.extrude_edge_only(bm, edges=[x for x in ne if x.is_boundary]); ne = [g for g in r['geom'] if isinstance(g, bmesh.types.BMEdge)]; k2 = {}
        for v in [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]: nn, out = keepi[tuple(np.round(v.co, 6))]; v.co = v.co - nn * dn + out * do; k2[tuple(np.round(v.co, 6))] = (nn, out); v[lay] = 1.
        keepi = k2
    bm.to_mesh(me); bm.free(); me.update(); parts = [o]; Tj = BVHTree.FromPolygons([Vector(v) for v in new], [tuple(p.vertices) for p in me.polygons if max(p.vertices) < len(new)])
    # --- collar: a stand, folded over
    rim = new[edge & (np.abs(new[:, 2] - zn(new)) < .03) & (np.abs(new[:, 0]) < .13) & (new[:, 2] > 1.28) & ~(fopen & (new[:, 2] < 1.31))]; az = np.arctan2(rim[:, 0], -(rim[:, 1] + .004)); k = np.argsort(az); rim, az = rim[k], az[k]; pos, neg = rim[(az > 0)], rim[az < 0]; a0 = az[az > 0].min()
    U = np.linspace(a0, 2 * np.pi - a0, 57); a2 = np.where(az < 0, az + 2 * np.pi, az); k = np.argsort(a2); base = np.stack([np.interp(U, a2[k], rim[k, i]) for i in range(3)], 1)
    for _ in range(4): base[1:-1] = base[1:-1] * .5 + (base[:-2] + base[2:]) * .25
    upn = unit(np.array([0, -.34, 1.])); prof = [(-.001, -.010), (.0005, .002), (.001, .011), (.0025, .020), (.0060, .0270), (.0110, .0295), (.0165, .0270), (.0215, .020), (.0265, .010), (.0315, -.001), (.0365, -.012), (.0375, -.0145), (.0362, -.0145)]; rows = []
    for i, p in enumerate(base):
        ot = np.array([np.sin(U[i]), -np.cos(U[i]), 0]); end = min(i, len(base) - 1 - i); pt = 1 + .22 * np.exp(-(end / 6.) ** 2); fwd = np.array([0, -1, 0]) * .007 * np.exp(-(end / 5.) ** 2); rows.append(np.array([p + ot * u_ * (pt if u_ > .012 else 1) + upn * w_ * (pt if w_ < .0 and u_ > .02 else 1) + fwd * sm(.01, .035, u_) for u_, w_ in prof]))
    cv = np.array(rows); sh = cv.shape; fl = cv.reshape(-1, 3); idx = np.tile(np.arange(len(prof)), sh[0]); over = (idx >= 7); lift = np.where(idx >= 12, .0060, .0085); fl[over] = outside(fl[over], Tj, lift[over], .05); g_ = fl.reshape(sh)
    for _ in range(5): g_[1:-1, 5:12] = g_[1:-1, 5:12] * .5 + (g_[:-2, 5:12] + g_[2:, 5:12]) * .25
    fl = g_.reshape(-1, 3); fl[over] = outside(fl[over], Tj, lift[over] * .7, .05); V, F = loft(list(fl.reshape(sh)), closed=False); F = [f[::-1] for f in F]; parts.append(make('collar', V, F)); n_ = len(prof)
    TC = BVHTree.FromPolygons([Vector(v) for v in V], [f for f in F if min(k % n_ for k in f) >= 6]); cs_, nn_ = co_of(me), nr_of(me)      # what the collar covers steps back from it
    for i in range(len(new)):
        h = TC.find_nearest(Vector(cs_[i]), .016)
        if h[0] is not None: cs_[i] -= nn_[i] * (.0055 * sm(.016, .010, h[3]))
    tk = sm(.024, .0, np.abs(cs_[:, 0]) - xo(cs_[:, 2])) * (cs_[:, 1] < yc) * sm(1.118, 1.150, cs_[:, 2]) * (np.abs(cs_[:, 0]) < .13); cs_[:, 0] += np.sign(cs_[:, 0]) * .0085 * tk; cs_[:, 1] += .0040 * tk      # the raw front edge hides behind the lapel
    put(me, cs_)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y < yc and v.co.z > 1.285 and abs(v.co.x) < float(xo(v.co.z)) + .019 or v.co.y < yc and 1.150 < v.co.z <= 1.285 and abs(v.co.x) < float(xo(v.co.z)) + .012], context='VERTS'); bm.to_mesh(me); bm.free(); me.update()      # and the corner under the collar is not needed at all
    # --- lapels: the top of each front, folded back
    zb, zt = 1.115, 1.318
    for sd in (1, -1):
        g_ = np.zeros((25, 13, 3)); raw = np.zeros((25, 13, 6)); gg = np.ones((25, 13))
        for i, t in enumerate(np.linspace(0, 1, 25)):
            z = zb + (zt - zb) * t; w = .080 * sm(0, .80, t) ** .85 * (1 - .10 * sm(.86, 1, t)); x0 = xo(z) - .002
            for j, u_ in enumerate(np.linspace(0, 1, 13)):
                x, zz = x0 + w * u_, z + w * u_ * (.10 + .20 * t); h = Tj.ray_cast(Vector((sd * max(x, x0 + .004), -.4, zz)), Vector((0, 1, 0)), .5); hp_, hn = (np.array(h[0]), np.array(h[1])) if h[0] is not None else (g_[i, j - 1], np.array([0, -1., 0])); hn = hn if hn[1] < 0 else -hn
                if i and (h[0] is None or hp_[1] > raw[i - 1, j, 1] + .02): hp_, hn = raw[i - 1, j, :3] + np.array([0, 0, (zt - zb) / 24]), raw[i - 1, j, 3:]      # the ray went through the neck opening
                raw[i, j] = np.r_[hp_, hn]
                roll = .0045 + .0085 * np.exp(-((u_ - .10) / .16) ** 2) * sm(0, .15, t) - .0030 * (1 - sm(0, .05, u_)); roll *= .35 + .65 * sm(0, .12, t); p = hp_ + hn * roll; p[0] = sd * x + hn[0] * roll; g_[i, j] = p; gg[i, j] = np.clip((1 - u_) * w / .1, 0, 1)
        for _ in range(2): g_[1:-1, 1:-1] = g_[1:-1, 1:-1] * .5 + (g_[:-2, 1:-1] + g_[2:, 1:-1] + g_[1:-1, :-2] + g_[1:-1, 2:]) * .125
        # underside, so that the edge has a body
        und = g_.copy(); und[:, :, 1] += .0032; und[:, -1, 0] -= sd * .002; tube = np.concatenate([g_, und[:, ::-1]], 1); gt = np.concatenate([gg, np.ones_like(gg)], 1); V, F = loft(list(tube)); top_ = len(tube) - 1; m_ = tube.shape[1]; F += [tuple(top_ * m_ + k for k in (j, j + 1, m_ - 2 - j, m_ - 1 - j)) for j in range(12)]; ob = make('lapel', V, F, gt.ravel()); faceout(ob); parts.append(ob)
    for p in parts[1:]: borrow(p, b, (T, TP))
    ob = join('jacket', parts); print('JACKET', len(ob.data.vertices)); return ob

# ------------------------------------------------------------------------------------------------- trinkets
GOLD, STEEL, STRAP, DIAL, STONE = 0., .2, .4, .6, .8
def around(T, c, axis, n, gap, up=(0, 0, 1.)):
    """Points on the skin around an axis, found from inside."""
    axis = unit(np.array(axis, float)); u = unit(np.cross(axis, up)); v = np.cross(axis, u); out = []
    for t in np.arange(n) / n * 2 * np.pi: d = np.cos(t) * u + np.sin(t) * v; h = T.ray_cast(Vector(c), Vector(d), .06); out.append((h[3] if h[0] is not None else np.nan) + gap)
    r = np.array(out); r = np.where(np.isnan(r), np.nanmedian(r), r); r = np.minimum(r, np.nanmedian(r) * 1.35)
    for _ in range(2): r = r * .5 + (np.roll(r, 1) + np.roll(r, -1)) * .25
    return r, u, v, axis
def band(T, c, axis, prof, n, gap, g):
    r, u, v, ax = around(T, c, axis, n, gap); t = np.arange(n) / n * 2 * np.pi; d = np.cos(t)[:, None] * u + np.sin(t)[:, None] * v; R = [c + d * (r + o_)[:, None] + ax * a for o_, a in prof]; V, F = loft(R + [R[0]]); return make('band', V, F, g), r, u, v, ax
def tube(P, r, g, closed=False, k=6):
    P = np.array(P); n = len(P); R = []
    for i in range(n): t = unit((P[(i + 1) % n] - P[i - 1]) if closed else P[min(i + 1, n - 1)] - P[max(i - 1, 0)]); a = unit(np.cross(t, [.31, .2, .93])); b_ = np.cross(t, a); R.append(P[i] + r * np.array([np.cos(q) * a + np.sin(q) * b_ for q in np.arange(k) / k * 2 * np.pi]))
    V, F = loft(R + ([R[0]] if closed else [])); return make('tube', V, F, g)
def disc(c, n, r, h, g, k=28, bev=.0008):
    n = unit(np.array(n, float)); a = unit(np.cross(n, [.2, .9, .3])); b_ = np.cross(n, a); ring = lambda rr, z: c + n * z + rr * np.array([np.cos(q) * a + np.sin(q) * b_ for q in np.arange(k) / k * 2 * np.pi]); V, F = loft([ring(r - bev, 0), ring(r, bev), ring(r, h - bev), ring(r - bev, h)], True, True); return make('disc', V, F, g)
def trinkets(who, b, mix, rig, T, TP):
    obs = []; R0, R1 = bone(rig, 'LeftHandRing1'), bone(rig, 'LeftHandRing2'); ax = unit(R1 - R0); c = R0 + (R1 - R0) * .55; pr = lambda w, t: [(-.0002, -w), (t * .8, -w * .9), (t, 0), (t * .8, w * .9), (-.0002, w)]
    w = .0021 if who == 'adrian' else .0011; o, r, u, v, a = band(T, c, ax, pr(w, .0013), 28, .0002, GOLD); obs.append(o); hand = bone(rig, 'LeftHand'); H1 = bone(rig, 'LeftHandIndex1'); H4 = bone(rig, 'LeftHandPinky1'); f = unit(bone(rig, 'LeftHandMiddle1') - hand); dors = unit(np.cross(H1 - H4, f)); dors = dors if dors[2] > 0 or dors[0] > 0 else -dors
    E, Wr = bone(rig, 'LeftForeArm'), hand; fa = unit(Wr - E)
    if who == 'lauren':
        o, r, u, v, a = band(T, c + ax * .0034, ax, pr(.0008, .0011), 28, .0002, GOLD); obs.append(o); d = dors - ax * dors.dot(ax); d = unit(d); h = T.ray_cast(Vector(c), Vector(d), .05); rr = h[3] if h[0] is not None else .008; p = c + ax * .0034 + d * (rr + .0002); obs.append(disc(p, d, .0019, .0016, GOLD, 10, .0004)); obs.append(disc(p + d * .0012, d, .0017, .0014, STONE, 8, .0007))
        pts = []                                                              # a fine chain with a small disc
        for x in np.linspace(-1, 1, 41): X = .066 * x; Z = 1.262 + .090 * abs(x) ** 1.35; h = T.ray_cast(Vector((X, -.4, Z)), Vector((0, 1, 0)), .6); pts.append(np.array(h[0]) + np.array(h[1]) * .0013 if h[0] is not None else pts[-1])
        pts = np.array(pts); obs.append(tube(pts, .00065, GOLD, k=5)); p = pts[20]; h = T.find_nearest(Vector(p + np.array([0, 0, -.0065]))); obs.append(disc(np.array(h[0]) + np.array(h[1]) * .0004, h[1], .0058, .0013, GOLD, 24, .0004))
        gi = b.vertex_groups['ears'].index; ear = mix[[i for i, q in enumerate(b.data.vertices) if any(e.group == gi for e in q.groups)]]
        for sd in (1, -1): q = ear[ear[:, 0] * sd > 0]; q = q[q[:, 2] < q[:, 2].min() + .007]; p = q[np.argmax(q[:, 0] * sd)]; t = np.arange(26) / 26 * 2 * np.pi; obs.append(tube(np.array([p + np.array([sd * .0008, np.sin(k) * .0085, -.0060 - np.cos(k) * -.0085 - .0015]) for k in t]), .0008, GOLD, True, 6))
        o, r, u, v, a = band(T, Wr - fa * .004, fa, pr(.0010, .0014), 40, .0016, GOLD); obs.append(o)      # bangle on the glass hand side
    else:
        c = Wr + fa * .006; o, r, u, v, a = band(T, c, fa, [(-.0004, -.0088), (.0018, -.0084), (.0024, 0), (.0018, .0084), (-.0004, .0088)], 44, .0010, STRAP); obs.append(o); d = dors - fa * dors.dot(fa); d = unit(d); h = T.ray_cast(Vector(c), Vector(d), .06); rr = h[3] if h[0] is not None else .025; p = c + d * (rr + .0005)
        obs.append(disc(p, d, .0192, .0072, STEEL, 40, .0012)); obs.append(disc(p + d * .0067, d, .0172, .0008, DIAL, 40, .0003)); sidev = unit(np.cross(d, fa)); obs.append(disc(p + d * .0036 + fa * .0188, fa, .0024, .0030, STEEL, 12, .0005)); q = p + d * .0077
        for k, l, wd in ((1.05, .0100, .0011), (-.75, .0140, .0008)): dr = np.cos(k) * fa + np.sin(k) * sidev; sv = np.cross(d, dr); V = [q - dr * .002 - sv * wd / 2, q - dr * .002 + sv * wd / 2, q + dr * l + sv * wd / 2, q + dr * l - sv * wd / 2]; ob = make('hand', V, [(0, 1, 2, 3)], STEEL); obs.append(ob)
    for o in obs: faceout(o) if len(o.data.polygons) > 1 else None; borrow(o, b, (T, TP))
    if who == 'adrian':     # a watch does not bend with the wrist
        for o in obs[1:]:
            for g in list(o.vertex_groups): o.vertex_groups.remove(g)
            weights(o, {'LeftForeArm': np.full(len(o.data.vertices), .5), 'LeftHand': np.full(len(o.data.vertices), .5)})
    ob = join('trim', obs); print('TRIM', len(ob.data.vertices)); return ob

# ------------------------------------------------------------------------------------------ hanging arms
def hang(ob, rig, sd, ang=.70, rad=.036, ease_=1.):
    """The figures are modelled with their arms half raised. Plain skinning turns the shoulder cap into a pad when
    the arm hangs, so work out where the cloth ought to go and return it as an offset in the modelled pose."""
    me = ob.data; p = co_of(me); e = links(me); nm = 'Left' if sd > 0 else 'Right'; names = {g.index: g.name.replace('mixamorig:', '') for g in ob.vertex_groups}; bones_ = {x.name.replace('mixamorig:', '') for x in rig.data.bones}
    chain = lambda n: n.startswith(nm) and n[len(nm):].startswith(('Arm', 'ForeArm', 'Hand')); w = np.zeros(len(p)); tot = np.zeros(len(p))
    for v in me.vertices:
        g = sorted([(x.weight, names[x.group]) for x in v.groups if names[x.group] in bones_], reverse=True)[:4]; tot[v.index] = sum(a for a, _ in g); w[v.index] = sum(a for a, n in g if chain(n))
    w /= np.maximum(tot, 1e-9); SA = bone(rig, nm + 'Arm'); a = ang * sd; c, s = np.cos(a), np.sin(a); R = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]); A = np.eye(3) + w[:, None, None] * (R - np.eye(3)); q = np.einsum('nij,nj->ni', A, p - SA) + SA
    near = np.linalg.norm(p - SA, axis=1) < .26; el = np.linalg.norm(p[e[:, 0]] - p[e[:, 1]], axis=1)[near[e[:, 0]]]; L = np.median(el) if len(el) else .01; it = int(np.clip(2 * (rad / L) ** 2, 12, 260)); fr = np.ones(len(p)); sp, sq = relax(p, e, it, fr * .7), relax(q, e, it, fr * .7)
    def frames(v):
        n = np.zeros_like(v); tri = np.array([[f.vertices[0], f.vertices[i], f.vertices[i + 1]] for f in me.polygons for i in range(1, len(f.vertices) - 1)]); k = np.cross(v[tri[:, 1]] - v[tri[:, 0]], v[tri[:, 2]] - v[tri[:, 0]])
        for i in range(3): np.add.at(n, tri[:, i], k)
        n = units(n); nb = np.zeros(len(v), int); nb[e[:, 1]] = e[:, 0]; nb[e[:, 0]] = e[:, 1]; t = v[nb] - v; t = units(t - n * (t * n).sum(1, keepdims=True)); return np.stack([t, np.cross(n, t), n], 2)
    Fp, Fq = frames(sp), frames(sq); d = np.einsum('nji,nj->ni', Fp, p - sp); z = sq + np.einsum('nij,nj->ni', Fq, d)
    # the cap itself: a hanging arm draws the point of the shoulder down and in
    r = z - SA; out = r[:, 0] * sd; k = sm(.17, .03, np.linalg.norm(r * [1, .9, .8], axis=1)) * sm(-.035, .03, out) * sm(-.10, .02, r[:, 2]); z = z + ease_ * k[:, None] * np.array([-sd * .010, 0, -.012]) * (1 + .6 * sm(.02, .06, r[:, 2]))[:, None]
    f = sm(.25, .16, np.linalg.norm(p - SA, axis=1)); return np.linalg.solve(A, ((z - q) * f[:, None])[:, :, None])[:, :, 0], q, z * f[:, None] + q * (1 - f[:, None])
def inherit(field, co, tree, e=None):
    """Carry a per-vertex field of the body over to whatever is worn on it."""
    T, F = tree[:2]; out = np.zeros_like(co)
    for i, c in enumerate(co):
        p, n, f, d = T.find_nearest(Vector(c)); q = tree[2][list(F[f])]; k = 1 / (1e-4 + np.linalg.norm(q - np.array(p), axis=1)); out[i] = (field[list(F[f])] * k[:, None]).sum(0) / k.sum()
    return relax(out, e, 4, np.full(len(co), .5)) if e is not None and len(e) else out
def trueup(co, e, corner=.45, sig=.011, step=.003):
    """Redraw every open edge as a smooth line between its corners."""
    nb = {}
    for a, b in e: nb.setdefault(a, []).append(b); nb.setdefault(b, []).append(a)
    seen = set(); co = co.copy()
    for st in nb:
        if st in seen or len(nb[st]) != 2: continue
        ch = [st]; seen.add(st); cur, prev = nb[st][0], st
        while cur != st and cur not in seen and len(nb[cur]) == 2: ch.append(cur); seen.add(cur); nx = [x for x in nb[cur] if x != prev]; prev, cur = cur, nx[0] if nx else st
        if len(ch) < 12: continue
        p = co[ch]; q = np.vstack([p, p[:1]]); s_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; Ln = s_[-1]; m = max(16, int(Ln / step)); at = lambda x: np.stack([np.interp(np.mod(x, Ln), s_, q[:, i]) for i in range(3)], -1); u = np.arange(m) * Ln / m; g = at(u)
        for _ in range(3): g = g * .5 + (np.roll(g, 1, 0) + np.roll(g, -1, 0)) * .25
        w = max(2, int(.014 / step)); t0, t1 = units(g - np.roll(g, w, 0)), units(np.roll(g, -w, 0) - g); c = (t0 * t1).sum(1); pin = np.array([c[i] < corner and c[i] == min(c[(i + np.arange(-w, w + 1)) % m]) for i in range(m)]); g = at(u); free = np.where(pin, 0., .5)[:, None]
        for _ in range(int(2 * (sig / step) ** 2)): g = g + ((np.roll(g, 1, 0) + np.roll(g, -1, 0)) / 2 - g) * free
        G = np.vstack([g, g[:1]]); co[ch] = np.stack([np.interp(s_[:-1], np.r_[u, Ln], G[:, i]) for i in range(3)], 1); print('EDGE', len(ch), round(Ln, 3), 'corners', int(pin.sum()))
    return co
