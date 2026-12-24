"""Sky visibility per vertex in the rest pose. ao.py part parts"""
import sys, pickle, time; import bpy, numpy as np; from mathutils.bvhtree import BVHTree; from mathutils import Vector
k, K = int(sys.argv[1]), int(sys.argv[2]); M = pickle.load(open('../her0.pkl', 'rb')); v, n, f, mat = M['v'], M['n'], M['f'], M['mat']; t0 = time.time(); H = 4
skip = np.isin(mat[f[:, 0]], [H, 2]); b = BVHTree.FromPolygons(v.tolist(), f[~skip].tolist()); hb = BVHTree.FromPolygons(v.tolist(), f[mat[f[:, 0]] == H].tolist()); u = np.unique(f); u = u[mat[u] != H]; pk, inv = np.unique(np.round(np.c_[v[u] * 2500, n[u] * 3]).astype(int), axis=0, return_index=True)[:2] if 0 else (None, None); my = u[k::K]
rng = np.random.default_rng(1); m = 36; a = np.arange(m) * 2.399963; r = np.sqrt((np.arange(m) + .5) / m); L = np.c_[r * np.cos(a), r * np.sin(a), np.sqrt(1 - r * r)]; out = np.zeros(len(my)); R = .30
for i, j in enumerate(my):
    N = n[j]; T = np.cross(N, [0, 0, 1.] if abs(N[2]) < .9 else [1., 0, 0]); T /= np.linalg.norm(T); D = L @ np.stack([T, np.cross(N, T), N]); p = Vector(v[j] + N * .0012); s = 0.
    for d in D:
        d = Vector(d); h = b.ray_cast(p, d, R); x = 1. if h[0] is None else min(1, h[3] / R) ** 1.0
        if x > .3: g = hb.ray_cast(p + d * .004, d, .12); x *= 1 if g[0] is None else .55
        s += x
    out[i] = s / m
pickle.dump((my, out), open(f'../ao_{k}.pkl', 'wb')); print(k, len(my), round(time.time() - t0, 1))
