"""Lauren's clothes, altered from library garments: a fitted jacket cropped, opened and given a zip edge,
and tall boots with the cuff taken off, trimmed below the knee and stood on a real heel."""
import numpy as np, bmesh, heapq
from mathutils import Vector
from mathutils.bvhtree import BVHTree
HEEL = .058
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def co_of(me): a = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def nr_of(me): return np.array([v.normal[:] for v in me.vertices], np.float32)
def components(me):
    par = list(range(len(me.vertices)))
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for e in me.edges: par[f(e.vertices[0])] = f(e.vertices[1])
    r = np.array([f(i) for i in range(len(par))]); return r, {k: int((r == k).sum()) for k in set(r)}
def edit(ob, dead, cuts=()):
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[v for v in bm.verts if dead[v.index]], context='VERTS')
    for co, no in cuts: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, clear_outer=True)
    bm.to_mesh(ob.data); bm.free(); ob.data.update()
def hem(ob, sel, inward, up, depth):
    """Turn a cut edge over so that it has a thickness."""
    bm = bmesh.new(); bm.from_mesh(ob.data); es = [e for e in bm.edges if e.is_boundary and all(sel(v.co) for v in e.verts)]; r = bmesh.ops.extrude_edge_only(bm, edges=es); vs = [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]
    for v in vs: v.co += inward(v.co) * depth
    r = bmesh.ops.extrude_edge_only(bm, edges=[g for g in r['geom'] if isinstance(g, bmesh.types.BMEdge)])
    for v in [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]: v.co.z += up
    bm.to_mesh(ob.data); bm.free(); ob.data.update()
def outside(co, nr, tree, gap):
    """Push points until they sit at least gap outside the surface in tree."""
    out = co.copy()
    for i, c in enumerate(co):
        p, n, _, d = tree.find_nearest(Vector(c), .08)
        if p is None: continue
        s = (Vector(c) - p).dot(n)
        if s < gap: out[i] = c + np.array(n) * (gap - s)
    return out
def relax(co, me, it, w, free):
    e = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); n = np.zeros(len(co)); np.add.at(n, e[:, 0], 1); np.add.at(n, e[:, 1], 1)
    for _ in range(it): s = np.zeros_like(co); np.add.at(s, e[:, 0], co[e[:, 1]]); np.add.at(s, e[:, 1], co[e[:, 0]]); co = co + (s / np.maximum(n, 1)[:, None] - co) * w * free[:, None]
    return co

def jacket(ob, dress, waist):
    me = ob.data; r, C = components(me); big = max(C, key=C.get); edit(ob, r != big, [(Vector((0, 0, waist)), Vector((0, 0, -1)))]); me = ob.data
    co = co_of(me); n = len(co); adj = [[] for _ in range(n)]
    for e in me.edges: a, b = e.vertices; l = float(np.linalg.norm(co[a] - co[b])) + 1e-6; adj[a].append((b, l)); adj[b].append((a, l))
    def geo(seeds):
        D = np.full(n, 9.); h = [(0., int(s)) for s in seeds]; D[seeds] = 0; heapq.heapify(h)
        while h:
            d, i = heapq.heappop(h)
            if d > D[i]: continue
            for j, l in adj[i]:
                if d + l < D[j]: D[j] = d + l; heapq.heappush(h, (D[j], j))
        return D
    side = lambda s: np.where((s * co[:, 0] > .115) & (co[:, 2] < 1.12) & (np.abs(co[:, 1] + .02) < .03))[0]
    dl, dr = geo(side(1)), geo(side(-1)); s = np.where(dl < dr, 1., -1.)
    for _ in range(12): s = np.array([np.sign(s[i] * 1.01 + sum(s[j] for j, _l in adj[i])) for i in range(n)])
    print('JACKET', n, len(side(1)), len(side(-1)))
    # swing each front panel round the ribs, away from the middle
    yc = -.035; dx, dy = co[:, 0], co[:, 1] - yc; ph = np.arctan2(dx, -dy); rad = np.hypot(dx, dy); arm = sm(.17, .21, np.abs(co[:, 0])) ; z = co[:, 2]
    f = (1 - sm(np.radians(12), np.radians(105), s * ph)) * (1 - arm) * (1 - sm(1.30, 1.40, z)); D = np.radians(27) + np.radians(15) * (1 - sm(waist, 1.12, z)); ph2 = ph + s * D * f
    new = co.copy(); new[:, 0] = np.sin(ph2) * rad; new[:, 1] = yc - np.cos(ph2) * rad
    dc = co_of(dress.data); T = BVHTree.FromPolygons([Vector(c) for c in dc], [p.vertices[:] for p in dress.data.polygons]); body = np.abs(new[:, 0]) < .19
    for gap, it in ((.012, 6), (.012, 2)):
        q = outside(new, None, T, gap); new[body] = q[body]; new = relax(new, me, it, .5, f * .8)
    q = outside(new, None, T, .008); new[body] = q[body]; me.vertices.foreach_set('co', new.astype(np.float32).ravel()); me.update()
    # slivers (buttonholes, facing folds) stretched by the opening would hang like threads
    bad = [p.index for p in me.polygons if max(np.linalg.norm(new[a] - new[b]) for a, b in p.edge_keys) > .034 and max(np.linalg.norm(co[a] - co[b]) for a, b in p.edge_keys) < .030]; print('SLIVERS', len(bad))
    if bad: bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in bad], context='FACES_ONLY'); bm.to_mesh(me); bm.free(); me.update()
    # distance to the open front edge drives the zip in the shader
    cnt = {}
    for p in me.polygons:
        for k in p.edge_keys: cnt[k] = cnt.get(k, 0) + 1
    edge = {i for k, c in cnt.items() if c == 1 for i in k}; front = np.array([i for i in edge if new[i, 1] < -.05 and abs(new[i, 0]) < .16 and new[i, 2] < 1.36 and new[i, 2] > waist + .004]); print('EDGE', len(edge), len(front))
    co = new; D = geo(front) if len(front) else np.full(n, 9.); hem(ob, lambda c: abs(c.z - waist) < .002, lambda c: Vector((-c.x, -(c.y - yc), 0)).normalized(), .014, .004); D = np.concatenate([D, np.full(len(ob.data.vertices) - n, 9.)]); return D

def boots(ob, rig, knee):
    import bpy
    me = ob.data; r, C = components(me); co = co_of(me); dead = np.zeros(len(co), bool)
    for k in C:
        if co[r == k, 2].min() > .25: dead |= r == k      # the turned-down cuff
    edit(ob, dead, [(Vector((0, 0, knee)), Vector((0, 0, 1)))]); me = ob.data; co = co_of(me); W = rig.matrix_world; new = co.copy()
    for s, side in ((1, 'Left'), (-1, 'Right')):
        A = np.array(W @ rig.data.bones['mixamorig:%sFoot' % side].head_local); B = np.array(W @ rig.data.bones['mixamorig:%sToeBase' % side].head_local); m = s * co[:, 0] > 0; d = B - A; d[2] = 0; L = np.linalg.norm(d); fw = d / L; ax = np.cross(fw, [0, 0, 1.]); sole = co[m, 2].min()
        p = co[m]; q = p - A; a = q @ fw; lat = q @ ax; h = q[:, 2]; hb = B[2] - A[2]; th = np.arcsin(np.clip(HEEL / L, 0, .8))
        rot = lambda a, h, t: (a * np.cos(t) + h * np.sin(t), -a * np.sin(t) + h * np.cos(t)); w = 1 - sm(-.035, .055, h - np.clip(a, 0, 1) * .5); t = th * w
        a1, h1 = rot(a, h, t); ba, bh = rot(np.array(L), np.array(sole - A[2]), th); k = sm(L - .035, L + .02, a) * w; a2, h2 = ba + (a - L), bh + (h - (sole - A[2])); a3, h3 = a1 + (a2 - a1) * k, h1 + (h2 - h1) * k
        floor = bh; heel = (a < .012) & (p[:, 2] < sole + .006); hc = a3[heel].mean(); lc = lat[heel].mean(); a3[heel] = hc - .006 + (a3[heel] - hc) * .62; lat = lat.copy(); lat[heel] = lc + (lat[heel] - lc) * .62; h3[heel] = floor + .0005; h3 = np.maximum(h3, floor); new[m] = A + a3[:, None] * fw + lat[:, None] * ax + h3[:, None] * np.array([0, 0, 1.]); print('BOOT', side, 'L', L.round(3), 'heel verts', int(heel.sum()), 'floor', (A[2] + floor).round(4))
    me.vertices.foreach_set('co', new.astype(np.float32).ravel()); me.update(); d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = .42; bpy.context.view_layer.objects.active = ob; bpy.ops.object.modifier_apply(modifier='d'); me = ob.data; new = co_of(me); mid = {s: new[(s * new[:, 0] > 0) & (new[:, 2] > knee - .03)].mean(0) for s in (1, -1)}
    hem(ob, lambda c: abs(c.z - knee) < .002, lambda c: Vector((mid[1 if c.x > 0 else -1][0] - c.x, mid[1 if c.x > 0 else -1][1] - c.y, 0)).normalized(), -.02, .004)
