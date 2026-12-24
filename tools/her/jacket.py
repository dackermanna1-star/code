"""Cropped biker jacket: shell from the distance field, worn open; leather draped by cloth simulation; lapels, collar, belt, zips laid on afterwards."""
import sys, pickle, time; from cloth import *
B = rest()['B']; SH, EL, WR = [np.array(B[n + '.L']['head']) for n in ('upperarm01', 'lowerarm01', 'wrist')]
HEM = 1.098
def gap(z): return np.interp(z, [1.08, 1.16, 1.25, 1.33, 1.40, 1.45], [.086, .082, .078, .073, .066, .056])
def shell():
    D, lo, h = sdf_torso(); X, Y, Z = grid(D, lo, h); T = gaussian_filter(D, 2.6); A_ = gaussian_filter(D, 1.4)
    arm = sm(.165, .215, Y + .35 * np.maximum(0, 1.40 - Z)); E = T.copy()                     # leather hangs from bust and shoulder blades instead of following the waist
    for k in range(E.shape[2] - 2, -1, -1): E[:, :, k] = np.minimum(E[:, :, k], E[:, :, k + 1] + h * np.where(X[:, :, k] > .02, .16, .22) * (1 + 3 * arm[:, :, k]))
    u = np.where(True, E * (1 - arm) + A_ * arm, 0); ua, ub = (EL - SH), (WR - EL); la, lb = np.linalg.norm(ua), np.linalg.norm(ub); P = np.stack([X, Y, Z], -1); t = np.where(((P - EL) @ ub) > 0, 1 + ((P - EL) @ ub) / lb ** 2, ((P - SH) @ ua) / la ** 2)
    off = .0135 * (1 - arm) + arm * np.interp(t, [0, .3, .9, 1.2, 1.75, 1.95], [.0125, .013, .0125, .0125, .0085, .0080]); u = gaussian_filter(u - off, .8); v, f = mc(u, lo, h)
    v, f = clip(v, f, -v[:, 1]); v, f = clip(v, f, np.where(v[:, 1] < .23, HEM - v[:, 2] + 1e-5, -1.)); q = v @ np.eye(3); tw = 1 + ((v - EL) @ ub) / lb ** 2; v, f = clip(v, f, np.where((v[:, 1] > .22), tw - 1.955, -1.)); 
    v, f = clip(v, f, np.where(v[:, 1] < .10, v[:, 2] - (1.470 - .34 * v[:, 0] - .25 * np.maximum(0, v[:, 1] - .055)), -1.)); v, f = clip(v, f, np.where(v[:, 0] > .0, gap(v[:, 2]) - v[:, 1], -1.)); return v, f
def largest(v, f):
    import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components as cc; n, l = cc(sp.csr_matrix((np.ones(len(f) * 2), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), (len(v), len(v)))); k = np.bincount(l[f[:, 0]]).argmax(); f = f[l[f[:, 0]] == k]; u, i = np.unique(f, return_inverse=True); return v[u], i.reshape(-1, 3)
def mirror(v, q):
    import collections; c = collections.Counter(tuple(sorted(e)) for a in q for e in zip(a, list(a[1:]) + [a[0]])); bd = np.zeros(len(v), bool); bd[[i for e, k in c.items() if k == 1 for i in e]] = True; s = bd & (np.abs(v[:, 1]) < .007); v = v.copy(); v[s, 1] = 0; n = len(v); m = np.arange(n); k = 0; idx = np.zeros(n, int)
    for i in range(n):
        if s[i]: idx[i] = i
        else: idx[i] = n + k; k += 1
    return np.vstack([v, v[~s] * [1, -1, 1]]), [list(a) for a in q] + [[int(idx[i]) for i in a][::-1] for a in q]
if __name__ == '__main__':
    t = time.time(); v, f = largest(*shell()); print('raw', len(v), len(f), v.min(0).round(3), v.max(0).round(3)); V, Q = remesh(v, f, 4200); V, Q = mirror(V, Q); print('quads', len(V), len(Q), 'tris', sum(len(q) == 3 for q in Q), round(time.time() - t, 1)); pickle.dump((V, Q), open('../jshell.pkl', 'wb'))
