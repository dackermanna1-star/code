"""Shared tools for the clothes: distance field of her body, clipping, remeshing, projection."""
import bpy, numpy as np, os; from base import *; from mathutils.bvhtree import BVHTree; from mathutils import Vector; from scipy.ndimage import gaussian_filter, map_coordinates; from skimage.measure import marching_cubes
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
smin = lambda a, b, k: (lambda h: b + (a - b) * h - k * h * (1 - h))(np.clip(.5 + .5 * (b - a) / k, 0, 1))
smax = lambda a, b, k: -smin(-a, -b, k)
nrm = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
def tri(f): return np.array([(q[0], q[k], q[k + 1]) for q in f for k in range(1, len(q) - 1)])
BT = tri([f for f, g in zip(F, FG) if g == 'body'])
def bvh(v, t): return BVHTree.FromPolygons(np.asarray(v).tolist(), [tuple(map(int, q)) for q in t])
def sdf_torso(h=.004):
    p = '../torso_sdf.npz'; lo = np.array([-.20, -.02, .93]); hi = np.array([.26, .52, 1.60])
    if os.path.exists(p) and os.path.getmtime(p) > os.path.getmtime('../base.pkl'): return np.load(p)['D'], lo, h
    r = rest()['r']; b = bvh(r[:NB], BT); n = np.ceil((hi - lo) / h).astype(int); G = np.stack(np.meshgrid(*[lo[k] + h * np.arange(n[k]) for k in range(3)], indexing='ij'), -1).reshape(-1, 3)
    # coarse first: far cells need no exact distance
    out = np.full(len(G), .08, np.float32); c = np.stack(np.meshgrid(*[lo[k] + h * 4 * np.arange(n[k] // 4 + 2) for k in range(3)], indexing='ij'), -1); q = np.array([b.find_nearest(Vector(p_))[3] for p_ in c.reshape(-1, 3)]).reshape(c.shape[:3]); near = map_coordinates(q, ((G - lo) / (h * 4)).T, order=1) < .055
    for i in np.where(near)[0]:
        co, N, _, d = b.find_nearest(Vector(G[i])); out[i] = d if (Vector(G[i]) - co).dot(N) > 0 else -d
    D = out.reshape(tuple(n)); 
    # inside cells that were skipped as far
    from scipy.ndimage import label; L, k = label(D > .079); ed = set(np.unique(np.r_[L[0].ravel(), L[-1].ravel(), L[:, -1].ravel(), L[:, :, -1].ravel()])); 
    for i in range(1, k + 1):
        if i not in ed: D[L == i] = -.08
    np.savez(p, D=D); return D, lo, h
def grid(D, lo, h): return np.meshgrid(*[lo[k] + h * np.arange(D.shape[k]) for k in range(3)], indexing='ij')
def mc(u, lo, h): v, f, n, _ = marching_cubes(np.where(np.abs(u) < 1e-4, np.where(u < 0, -1e-4, 1e-4), u), 0., spacing=(h,) * 3, allow_degenerate=False); return v + lo, f[:, ::-1]
def clip(v, f, s):
    """keep the part of a triangle mesh where s < 0, cut exactly along s = 0"""
    v = list(map(tuple, v)); s = list(s); out = []; E = {}
    def cut(a, b):
        k = (a, b) if a < b else (b, a)
        if k not in E: t = min(.94, max(.06, s[a] / (s[a] - s[b]))); E[k] = len(v); v.append(tuple(np.array(v[a]) + t * (np.array(v[b]) - np.array(v[a])))); s.append(0.)
        return E[k]
    for t in f:
        i = [s[a] < 0 for a in t]; n = sum(i)
        if n == 3: out.append(tuple(t))
        elif n == 1: k = i.index(True); a, b, c = t[k], t[k - 2], t[k - 1]; out.append((a, cut(a, b), cut(a, c)))
        elif n == 2: k = i.index(False); a, b, c = t[k], t[k - 2], t[k - 1]; x, y = cut(a, b), cut(a, c); out += [(x, b, c), (x, c, y)]
    v = np.array(v); f = np.array(out); u, inv = np.unique(f, return_inverse=True); return v[u], inv.reshape(-1, 3)
def obj_(name, v, f):
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(v).tolist(), [], [list(map(int, q)) for q in f]); me.validate(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o; [x.select_set(False) for x in bpy.data.objects]; o.select_set(True); return o
def weld(v, f, eps=2e-4):
    k = np.round(v / eps).astype(int); _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); f = inv.reshape(-1)[f]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]; return v[i], f
def remesh(v, f, n, sharp=False, sym=False):
    o = obj_('q', np.asarray(v) * 100, f); bpy.ops.object.quadriflow_remesh(mode='FACES', target_faces=n, use_preserve_boundary=True, use_preserve_sharp=sharp, use_mesh_symmetry=sym, seed=1); me = o.data; V = np.array([p.co for p in me.vertices]) / 100; Q = [list(p.vertices) for p in me.polygons]; bpy.data.objects.remove(o); return V, Q
def lap(v, f, k=5, lam=.5, pin=None):
    import scipy.sparse as sp; I, J = [], []
    for q in f:
        for a, b in zip(q, list(q[1:]) + [q[0]]): I += [a, b]; J += [b, a]
    A_ = sp.csr_matrix((np.ones(len(I)), (I, J)), (len(v), len(v))); A_.data[:] = 1; d = np.maximum(np.asarray(A_.sum(1)).ravel(), 1); 
    for _ in range(k):
        n = A_ @ v / d[:, None] - v
        if pin is not None: n = n * pin[:, None]
        v = v + lam * n
    return v
def push(v, b, m):
    """keep points at least m outside a surface"""
    out = v.copy(); m = np.broadcast_to(m, len(v))
    for i, p in enumerate(v):
        c, N, _, d = b.find_nearest(Vector(p)); s = (Vector(p) - c).dot(N)
        if s < 0 or d < m[i]: out[i] = np.array(c) + np.array(N) * m[i]
    return out
def fnorm(v, f): T = tri(f); return vnorm(np.asarray(v), T)
if __name__ == '__main__':
    import time; t = time.time(); D, lo, h = sdf_torso(); print(D.shape, 'sdf', round(time.time() - t, 1), 's'); X, Y, Z = grid(D, lo, h)
    for z in (1.0, 1.04, 1.08, 1.12, 1.16, 1.2, 1.24, 1.28, 1.32, 1.36, 1.4, 1.44, 1.47):
        k = int(round((z - lo[2]) / h)); i = D[:, 5:, k] < 0; q = X[:, 5:, k][i]; s = i & (Y[:, 5:, k] < .19); print(z, 'x', q.min().round(3), q.max().round(3), 'y', Y[:, 5:, k][s].max().round(3), 'front at y=.04/.08', [round(float(X[:, int((y - lo[1]) / h), k][D[:, int((y - lo[1]) / h), k] < 0].max(initial=-1)), 3) for y in (0, .04, .08, .12)])
