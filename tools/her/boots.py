"""Knee-high heeled leather boot, grown as a distance field around her posed leg: smooth last, almond toe, arched sole, block heel."""
import bpy, numpy as np, pickle; from base import *; from mathutils.bvhtree import BVHTree; from mathutils import Vector; from scipy.ndimage import gaussian_filter, map_coordinates; from skimage.measure import marching_cubes
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
smin = lambda a, b, k: (lambda h: b + (a - b) * h - k * h * (1 - h))(np.clip(.5 + .5 * (b - a) / k, 0, 1))
smax = lambda a, b, k: -smin(-a, -b, k)
TOP = .492; YC = .161
def zs(x): return PLAT + (HEEL - .001) * sm(.082, .006, x) + .006 * sm(.13, .185, x)                    # where the foot rests, heel to toe
def half(x):                                                                                       # half width of the sole along the foot
    return np.interp(x, [-.050, -.046, -.036, -.020, .004, .035, .065, .092, .118, .142, .160, .172, .1785], [0, .012, .0205, .0258, .0262, .0245, .0315, .0375, .0375, .0315, .0228, .0132, 0])
def yc(x): return YC + np.interp(x, [-.05, .02, .09, .18], [.002, .001, .001, -.004])
def field(h=.0025):
    d = rest(); r = d['r']; fb = [f for f, g in zip(F, FG) if g == 'body' and all(r[i, 1] > .02 and r[i, 2] < TOP + .07 for i in f)]; T = [t for f in fb for t in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))]; bv = BVHTree.FromPolygons(r[:NB].tolist(), T)
    lo = np.array([-.085, .075, -.004]); hi = np.array([.200, .245, TOP + .03]); n = np.ceil((hi - lo) / h).astype(int); ax = [lo[k] + h * np.arange(n[k]) for k in range(3)]; G = np.stack(np.meshgrid(*ax, indexing='ij'), -1); D = np.empty(tuple(n), np.float32); g = G.reshape(-1, 3)
    out = np.empty(len(g), np.float32)
    for i, p in enumerate(g):
        c, N, _, dist = bv.find_nearest(Vector(p)); out[i] = dist if (p - np.array(c)) @ np.array(N) > 0 else -dist
    D = out.reshape(tuple(n)); np.savez('../leg_sdf.npz', D=D, lo=lo, h=h); return D, lo, h
def upper():
    import os
    if os.path.exists('../leg_sdf.npz') and os.path.getmtime('../leg_sdf.npz') > os.path.getmtime('../base.pkl'): z = np.load('../leg_sdf.npz'); D, lo, h = z['D'], z['lo'], float(z['h'])
    else: D, lo, h = field()
    n = D.shape; X, Y, Z = np.meshgrid(*[lo[k] + h * np.arange(n[k]) for k in range(3)], indexing='ij')
    S = gaussian_filter(D, 2.2); S2 = gaussian_filter(D, 4.5); k = sm(.20, .10, Z); D2 = S * (1 - k) + S2 * k
    off = .0055 + .0045 * sm(.36, .47, Z) + .0015 * sm(.10, .16, Z) * sm(.24, .17, Z); u = D2 - off
    # the last: plan outline times a side profile
    w = np.maximum(half(X), 1e-4); top = np.interp(X, [-.05, .0, .03, .07, .10, .13, .16, .1785], [.05, .10, .085, .060, .0465, .036, .024, .008]); zc = zs(X); hx = np.interp(X, [-.05, .10, .13, .16, .1785], [1, 1, .97, .85, .4])
    q = (np.abs((Y - yc(X)) / w) ** 2.4 + np.abs(np.maximum(Z - zc, 0) / np.maximum(top, .004)) ** 2.2) ** (1 / 2.3) - 1; last = q * np.minimum(w, .02); last = np.where((X < -.0495) | (X > .178), np.maximum(last, np.maximum(-.0495 - X, X - .178)), last); last = gaussian_filter(last, 1.1)
    a, b = np.array([-.010, .163, .165]), np.array([-.004, .157, .33]); ap = np.stack([X, Y, Z], -1) - a; t = np.clip((ap @ (b - a)) / ((b - a) @ (b - a)), 0, 1); u = smin(u, np.linalg.norm(ap - t[..., None] * (b - a), axis=-1) - .0365, .03)      # counter: no hollow above the heel
    u = gaussian_filter(u, 1.6); u = smin(u, last, .016); u = smax(u, zc - Z, .003); u = np.maximum(u, Z - TOP); return u, lo, h, (X, Y, Z)
from cloth import mc
def prism(n=40, m=7):
    """sole: outline of the last with a welt, thin under the arch; block heel"""
    x = -.0495 + (.1795 + .0495) * (1 - np.cos(np.linspace(0, np.pi, n))) / 2; w = half(x) + .0022; w[0] = w[-1] = .0035; V = []; prof = [(-.0008, .0012, 1.), (.0009, .0005, 1.), (.0016, -.0014, 1.), (.0012, -.5, 0), (-.0002, -.94, 0), (-.0024, -1., 0)]
    out = []
    th = np.where(x > .07, PLAT, np.interp(x, [-.05, .02, .055, .07], [.006, .0050, .0062, PLAT]))
    for e, z, ab in prof:
        ww = np.maximum(w + e, .0008); zz = zs(x) + (z if ab else z * th); L = np.r_[np.c_[x, yc(x) + ww, zz], np.c_[x, yc(x) - ww, zz][::-1]]; out.append(L)
    k = 2 * n; v = np.vstack(out); f = []
    for a in range(len(prof) - 1):
        for i in range(k): j = (i + 1) % k; f.append([a * k + i, a * k + j, (a + 1) * k + j, (a + 1) * k + i])
    b = (len(prof) - 1) * k
    for i in range(n - 1): f.append([b + i, b + i + 1, b + k - 2 - i, b + k - 1 - i]); f.append([i + 1, i, k - 1 - i, k - 2 - i])
    return v, f
def heel(n=28, m=12):
    a = np.linspace(0, 2 * np.pi, n, endpoint=False); V = []
    for j, t in enumerate(np.linspace(0, 1, m)):       # 0 = seat, 1 = floor; D-shaped section, flat front
        cx = np.interp(t, [0, .25, 1], [-.0175, -.0195, -.0215]); hx = np.interp(t, [0, .2, .6, 1], [.0300, .0255, .0215, .0212]); hy = np.interp(t, [0, .2, .6, 1], [.0268, .0238, .0212, .0215]); c, s = np.cos(a), np.sin(a); p = 2 / np.where(c > 0, 5., 2.4); X = cx + hx * np.sign(c) * np.abs(c) ** p; Y = YC + .001 + hy * np.sign(s) * np.abs(s) ** (2 / 3.); top = zs(np.minimum(X, .02)) - .0048; Z = top * (1 - t) + 0 * t; V.append(np.c_[X, Y, Z])
    v = np.vstack(V); f = [[j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n] for j in range(m - 1) for i in range(n)]; f.append([(m - 1) * n + i for i in range(n)][::-1]); return v, f
if __name__ == '__main__':
    import time; t = time.time(); u, lo, h, _ = upper(); v, f = mc(u, lo, h); print('upper', len(v), len(f), v.min(0).round(3), v.max(0).round(3), round(time.time() - t, 1), 's'); pickle.dump(dict(up=(v, f), sole=prism(), heel=heel(), sdf=(u, lo, h)), open('../boot_raw.pkl', 'wb'))
