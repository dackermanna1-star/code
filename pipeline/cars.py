"""Convert CC-BY car scans/models to compact runtime meshes: one atlas each, opaque glass, no cabins, settled snow."""
import sys, os, numpy as np
SRC = os.environ.get('CARSRC', '/tmp/claude-0/s/219663119348/scratchpad/obja/glb/'); OUT = os.environ.get('BUILD', '/tmp/claude-0/s/219663119348/scratchpad/build') + '/cars/'
# id, axis ('y': nose -Y, 'x': nose -X), length, drop, glass, decimate{mat: ratio}, plate heights (front, rear), base paint sRGB
CARS = dict(
    vaz2107=('91270dab', 'y', 4.13, ['Interior'], ['Windows'], dict(Bottom=.25), (.43, .66)), vaz2104=('ba563a31', 'y', 4.11, [], ['Glass'], dict(Body=.55, Wheel=.6), (.43, .70)),
    logan=('e4f9463f', 'y', 4.25, [], ['glass'], {'Podveska_Salon': .12, 'Podveska_Salon.001': .4, 'Kuzov1': .6}, (.45, .50)), nexia=('90006f59', 'y', 4.48, [], ['Glass'], dict(Body=.34, Wheel=.16), (.40, .66)),
    lada2105=('300e85f5', 'y', 4.13, [], [], dict(sasija=.6), (.44, .67)), uaz=('4f45aa2e', 'y', 4.37, [], ['Uaz_glass'], {}, (.62, .80)), wagon=('02a509ba', 'y', 4.24, [], [], dict(Wheel=.14), (.40, .60)),
    vaz21099=('a2053323', 'y', 4.2, [], [], {}, (.41, .62)), sedan=('7fd6e157', 'x', 4.4, ['solar_void'], ['solar_glass', 'solar_glass_rim'], dict(solar_bottom=.4), (.36, .78)))


def load(name):
    import bpy
    gid, ax, L, drop, glass, dec, plate = CARS[name]
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=SRC + gid + '.glb'); bpy.context.view_layer.update()
    parts = []; dg = None
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        mats = [m.name for m in o.data.materials]; mn = mats[0] if mats else '-'
        if mn in drop: continue
        if mn in dec and len(o.data.polygons) > 300:
            m = o.modifiers.new('d', 'DECIMATE'); m.ratio = dec[mn]; m.use_collapse_triangulate = True
        dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles()
        nt = len(me.loop_triangles)
        if nt == 0: continue
        lt = np.zeros(nt * 3, np.int32); me.loop_triangles.foreach_get('loops', lt); vt = np.zeros(nt * 3, np.int32); me.loop_triangles.foreach_get('vertices', vt)
        co = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); cn = np.zeros(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3)
        uv = np.zeros(len(me.loops) * 2, np.float32)
        if me.uv_layers: me.uv_layers[0].data.foreach_get('uv', uv)
        uv = uv.reshape(-1, 2); mw = np.array(o.matrix_world); R = mw[:3, :3]; v = co[vt] @ R.T + mw[:3, 3]; n = cn[lt] @ np.linalg.inv(R); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        if np.linalg.det(R) < 0: v = v.reshape(-1, 3, 3)[:, ::-1].reshape(-1, 3); n = n.reshape(-1, 3, 3)[:, ::-1].reshape(-1, 3); u = uv[lt].reshape(-1, 3, 2)[:, ::-1].reshape(-1, 2)
        else: u = uv[lt]
        parts.append((mn, v, n, u, o.name)); e.to_mesh_clear()
    def tex(m, sock):
        b = next((x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'), None) if m.node_tree else None
        if not b: return None, .5
        i = b.inputs[sock]
        if not i.links: d = i.default_value; return None, (np.array(d)[:3] if hasattr(d, '__len__') else float(d))
        st = [i.links[0].from_node]
        while st:
            f = st.pop()
            if f.type == 'TEX_IMAGE' and f.image: a = np.array(f.image.pixels[:], np.float32).reshape(f.image.size[1], f.image.size[0], -1); return a, None
            for q in f.inputs: st += [l.from_node for l in q.links]
        return None, .5
    texs = {m.name: (tex(m, 'Base Color'), tex(m, 'Roughness'), tex(m, 'Normal')) for m in bpy.data.materials if m.name in {p[0] for p in parts}}
    return parts, texs


def conv(name):
    import cv2
    import bpy; from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    gid, ax, L, drop, glass, dec, plate = CARS[name]; donor = None
    if name == 'lada2105':                       # this model ships without glazing; the 2107 shares its greenhouse
        dp, dt = load('vaz2107'); av = np.concatenate([p[1] for p in dp]); donor = ([p for p in dp if p[0] == 'Windows'], dt['Windows'], av.min(0), av.max(0))
    parts, texs = load(name)
    if donor:
        av = np.concatenate([p[1] for p in parts]); a, b = av.min(0), av.max(0); k = (b - a) / (donor[3] - donor[2]); texs['Windows'] = donor[1]; glass = ['Windows']
        for p in donor[0]: parts.append((p[0], (p[1] - donor[2]) * k + a, p[2], p[3], p[4]))
    allv = np.concatenate([p[1] for p in parts]); lo, hi = allv.min(0), allv.max(0); s = L / (hi - lo)[1 if ax == 'y' else 0]; c = (lo + hi) / 2
    def xf(v, pos=True):
        q = (v - [c[0], c[1], lo[2]]) * s if pos else v
        return np.stack([-q[:, 1], q[:, 0], q[:, 2]], 1) if ax == 'y' else np.stack([-q[:, 0], -q[:, 1], q[:, 2]], 1)
    # atlas: biggest paint-bearing material gets the 1024 cell
    count = {}
    for p in parts: count[p[0]] = count.get(p[0], 0) + (np.linalg.norm(np.cross(p[1][1::3] - p[1][::3], p[1][2::3] - p[1][::3]), axis=1).sum() * (0 if p[0] in glass else .1 if 'Salon' in p[0] or p[0] in ('solar_bottom', 'Bottom') else 1))
    order = sorted(count, key=lambda k: -count[k]); cells = {order[0]: (0, 0, 1024)}
    free = [(1024, 0, 512), (1536, 0, 512), (1024, 512, 512), (1536, 512, 256), (1792, 512, 256), (1536, 768, 256), (1792, 768, 256)]
    for k in order[1:]: cells[k] = free.pop(0)
    C = np.full((1024, 2048, 3), .1, np.float32); Nn = np.zeros((1024, 2048, 3), np.float32); Nn[..., :2] = .5; Nn[..., 2] = .5
    for k, (x, y, w) in cells.items():
        (a, ac), (r, rc), (n, nc) = texs[k]
        if a is not None: C[y:y + w, x:x + w] = cv2.resize(a[..., :3], (w, w), interpolation=cv2.INTER_AREA)
        else: ac = np.asarray(ac) * np.ones(3); C[y:y + w, x:x + w] = np.clip(ac, 0, 1) ** (1 / 2.2)
        Nn[y:y + w, x:x + w, 2] = cv2.resize(r[..., 1], (w, w), interpolation=cv2.INTER_AREA) if r is not None else rc
        if n is not None: Nn[y:y + w, x:x + w, :2] = cv2.resize(n[..., :2], (w, w), interpolation=cv2.INTER_AREA)
    V, N, T, X = [], [], [], []
    for mn, v, n, u, on in parts:
        x, y, w = cells[mn]; f = np.floor(u.reshape(-1, 3, 2).mean(1) + 1e-4); u = np.clip(u - np.repeat(f, 3, 0), .002, .998); g = 1. if mn in glass else 0.
        q = xf(v)
        if g:                                              # drop baked ground-shadow cards; lamps are 'half glass'
            ok = np.repeat(q.reshape(-1, 3, 3)[..., 2].max(1) > .12, 3); q, n, u = q[ok], n[ok], u[ok]; g = np.where(np.repeat(q.reshape(-1, 3, 3)[..., 2].max(1), 3) < (.98 if name != 'uaz' else .3), .5, 1.)
        V.append(q); N.append(xf(n, False)); T.append(np.stack([(x + u[:, 0] * w) / 2048, (y + u[:, 1] * w) / 1024], 1)); X.append(np.broadcast_to(g, (len(q),)).astype(float))
    V, N, T, X = map(np.concatenate, (V, N, T, X))
    # weld
    key = np.round(np.hstack([V * 2000, N * 60, T * 4000, X[:, None]])).astype(np.int64); _, fi, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); I = inv.reshape(-1, 3); I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]; V, N, T, X = V[fi], N[fi], T[fi], X[fi]
    if name in ('wagon', 'vaz21099'):
        g = glass_by_look(V, N, T, I, C); k = len(V); j = I[g].ravel(); V, N, T, X = (np.concatenate([q, q[j]]) for q in (V, N, T, X)); X[k:] = 1.; I = I.copy(); I[g] = np.arange(k, k + len(j)).reshape(-1, 3)
    bvh = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(map(int, t)) for t in I])
    pl = []
    for sg, z in ((1, plate[0]), (-1, plate[1])):                       # number plates sit on whatever is there
        hit = [bvh.ray_cast(Vector((sg * 3, yy, zz)), Vector((-sg, 0, 0)))[0] for yy in (-.2, 0, .2) for zz in (z - .04, z + .04)]; pl.append((max(h.x * sg for h in hit if h) * sg + sg * .008, z, sg))
    # --- snow: height field on top of the body
    res = .043; nx, ny = int(L / res) + 3, int((V[:, 1].max() - V[:, 1].min()) / res) + 3; xs = np.linspace(V[:, 0].min() - res, V[:, 0].max() + res, nx); ys = np.linspace(V[:, 1].min() - res, V[:, 1].max() + res, ny)
    Zt = np.full((nx, ny), -1., np.float32); nz = np.zeros_like(Zt); gl = np.zeros_like(Zt)
    for i, a in enumerate(xs):
        for j, b in enumerate(ys):
            h = bvh.ray_cast(Vector((a, b, 4)), Vector((0, 0, -1)))
            if h[0] is not None: Zt[i, j] = h[0].z; nz[i, j] = abs(h[1].z); gl[i, j] = X[I[h[2]]].mean() > .9
    from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as gf, label
    sn = []
    rng = np.random.default_rng(len(name) * 7 + ord(name[-1]))
    for k, (dep, thr) in enumerate(((.125, .42), (.045, .62))):
        ok = (Zt > .62) & (nz > thr); ok &= np.maximum.reduce([np.abs(np.roll(Zt, d, a) - Zt) for d in (1, -1) for a in (0, 1)]) < .085
        if k: ok &= ~((gl > .5) & (nz < .8))
        lb, m = label(ok); sz = np.bincount(lb.ravel()); ok &= sz[lb] > 40
        D = edt(np.pad(ok, 1))[1:-1, 1:-1] * res; R = dep * 1.15; q = np.clip((D - res * .5) / R, 0, 1); lump = gf(rng.standard_normal(Zt.shape), 3.0) * 9; lump2 = gf(rng.standard_normal(Zt.shape), 1.1) * 2.2
        t = dep * (1 - (1 - q) ** 2.6) ** .42 * np.clip((nz - thr) / .32, .25, 1) ** .7 * (1 + .16 * lump + .07 * lump2); base = np.where(ok, Zt, 0); w = gf(ok.astype(float), 1.2); sm = gf(base, 1.2) / np.maximum(w, 1e-3); top = np.where(ok, .45 * Zt + .55 * np.maximum(sm, Zt - .01) + t, sm - .018)
        keep = ok | (gf(ok.astype(float), .6) > .02) & (Zt > .5); idx = -np.ones(Zt.shape, int); sel = np.zeros(Zt.shape, bool); qd = keep[:-1, :-1] & keep[1:, :-1] & keep[:-1, 1:] & keep[1:, 1:] & (ok[:-1, :-1] | ok[1:, :-1] | ok[:-1, 1:] | ok[1:, 1:])
        jump = np.maximum.reduce([top[:-1, :-1], top[1:, :-1], top[:-1, 1:], top[1:, 1:]]) - np.minimum.reduce([top[:-1, :-1], top[1:, :-1], top[:-1, 1:], top[1:, 1:]]); qd &= jump < .22
        for a, b in ((0, 0), (1, 0), (0, 1), (1, 1)): sel[a:nx - 1 + a, b:ny - 1 + b] |= qd
        idx[sel] = np.arange(sel.sum()); gx, gy = np.gradient(top, xs[1] - xs[0], ys[1] - ys[0]); nn = np.stack([-gx, -gy, np.ones_like(gx)], -1); nn /= np.linalg.norm(nn, axis=-1, keepdims=True); XX, YY = np.meshgrid(xs, ys, indexing='ij')
        full = np.zeros(Zt.shape, int); [np.add.at(full, (np.nonzero(qd)[0] + a, np.nonzero(qd)[1] + b), 1) for a in (0, 1) for b in (0, 1)]; rim = sel & (full < 4); rim2 = sel & ~rim & (gf(rim.astype(float), .7) > .05); wt = sel.astype(float)
        for it in range(5):                              # relax the outline so it reads as settled, not sampled
            for A in (XX, YY):
                m8 = sum(np.roll(A * wt * rim, (a, b), (0, 1)) for a in (-1, 0, 1) for b in (-1, 0, 1)) / np.maximum(sum(np.roll(wt * rim, (a, b), (0, 1)) for a in (-1, 0, 1) for b in (-1, 0, 1)), 1); A[rim] = .35 * A[rim] + .65 * m8[rim]
                m9 = sum(np.roll(A * wt, (a, b), (0, 1)) for a in (-1, 0, 1) for b in (-1, 0, 1)) / np.maximum(sum(np.roll(wt, (a, b), (0, 1)) for a in (-1, 0, 1) for b in (-1, 0, 1)), 1); A[rim2] = .6 * A[rim2] + .4 * m9[rim2]
        i, j = np.nonzero(qd); f = np.concatenate([np.stack([idx[i, j], idx[i + 1, j], idx[i + 1, j + 1]], 1), np.stack([idx[i, j], idx[i + 1, j + 1], idx[i, j + 1]], 1)]); sn.append((np.stack([XX, YY, top], -1)[sel], nn[sel], f))
    os.makedirs(OUT, exist_ok=True)
    cv2.imwrite(OUT + name + '_c.png', (np.clip(C[::-1, :, ::-1], 0, 1) * 255).astype(np.uint8)); cv2.imwrite(OUT + name + '_n.png', (np.clip(cv2.resize(Nn, (1024, 512), interpolation=cv2.INTER_AREA)[::-1, :, ::-1], 0, 1) * 255).astype(np.uint8))
    np.savez(OUT + name + '.npz', v=V, n=N, t=T, g=X, i=I, plates=np.array(pl), **{'sv%d' % k: a[0] for k, a in enumerate(sn)}, **{'sn%d' % k: a[1] for k, a in enumerate(sn)}, **{'si%d' % k: a[2] for k, a in enumerate(sn)})
    print(name, 'v', len(V), 'f', len(I), 'dims', np.round(V.max(0) - V.min(0), 2), 'snow', [len(a[2]) for a in sn], 'glass %.2f' % X.mean(), 'cells', order, flush=True)


def glass_by_look(V, N, T, I, C):
    """Models with glazing painted into the body texture: flag dark, grey, upright triangles above the waistline."""
    bc = np.array([[1, 1, 1], [3, 1, 1], [1, 3, 1], [1, 1, 3]], float); bc /= bc.sum(1, keepdims=True); tt = np.einsum('kj,fjc->kfc', bc, T[I]); p = C[np.clip((tt[..., 1] * 1024).astype(int), 0, 1023), np.clip((tt[..., 0] * 2048).astype(int), 0, 2047)]
    c = V[I].mean(1); w = np.abs(np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]])); w /= np.maximum(np.linalg.norm(w, axis=1, keepdims=True), 1e-9); m = p.mean(0)
    return (c[:, 2] > .86) & (c[:, 2] < 1.36) & (m.mean(1) < .42) & (m.max(1) - m.min(1) < .10) & (w[:, 2] < .88) & (np.linalg.norm(V[I].max(1) - V[I].min(1), axis=1) > .22)


if __name__ == '__main__':
    for n in sys.argv[1:]: conv(n)
