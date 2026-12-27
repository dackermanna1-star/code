"""Builds KUZUHA (original character) once: body regions, weights, costume pieces, hair roots -> hero.npz
Base anatomy: Blender Studio 'Human Base Meshes' (CC0)."""
import bpy, numpy as np, math, os, sys
from core import *
SC = 1.10
d1 = np.load(f'{WORK}/body1.npz'); d0 = np.load(f'{WORK}/body0.npz'); V = d1['v'].copy(); F = d1['f']; V0 = d0['v']; F0 = d0['f']

def arm_center(z):
    q = V[(abs(V[:, 2] - z) < .012) & (V[:, 0] > .1)]; x = np.sort(q[:, 0]); g = np.diff(x); k = np.argmax(g); s = x[k] + g[k] / 2 if g[k] > .012 else .2
    a = q[q[:, 0] > s]; return np.array([(a[:, 0].min() + a[:, 0].max()) / 2, (a[:, 1].min() + a[:, 1].max()) / 2, z])
def leg_center(z, lo=.0):
    q = V[(abs(V[:, 2] - z) < .012) & (V[:, 0] > lo) & (V[:, 0] < .3)]; return np.array([(q[:, 0].min() + q[:, 0].max()) / 2, (q[:, 1].min() + q[:, 1].max()) / 2, z])
el, wr = arm_center(1.10), arm_center(.885); kn, an = leg_center(.475), leg_center(.10)
print('elbow', el, 'wrist', wr, 'knee', kn, 'ankle', an)
J = {'hips': ([0, 0, .90], [0, 0, 1.00]), 'spine': ([0, .005, 1.00], [0, .005, 1.14]), 'chest': ([0, .005, 1.14], [0, .015, 1.38]),
     'neck': ([0, .02, 1.385], [0, -.02, 1.475]), 'head': ([0, -.02, 1.475], [0, -.03, 1.68])}
fing = {'thumb': [(.374, -.088, .862), (.362, -.126, .846), (.364, -.152, .829), (.368, -.176, .810)], 'index': [(.404, -.127, .808), (.414, -.144, .780), (.417, -.156, .762), (.418, -.166, .744)],
        'middle': [(.413, -.108, .801), (.428, -.124, .766), (.431, -.134, .744), (.432, -.142, .722)], 'ring': [(.417, -.086, .797), (.430, -.099, .762), (.428, -.106, .740), (.426, -.112, .717)],
        'pinky': [(.417, -.063, .802), (.427, -.063, .770), (.426, -.063, .748), (.425, -.063, .725)]}
for s, m in (('L', 1), ('R', -1)):
    f = lambda p: [p[0] * m, p[1], p[2]]
    sh = (.168, .018, 1.352); hp = (.088, -.005, .885)
    J['clav' + s] = (f((.02, .0, 1.375)), f(sh)); J['up' + s] = (f(sh), f(el)); mid = (np.asarray(el) + wr) / 2
    J['fore' + s] = (f(el), f(mid)); J['ftw' + s] = (f(mid), f(wr)); J['hand' + s] = (f(wr), f((.412, -.10, .805)))
    J['thigh' + s] = (f(hp), f(kn)); J['shin' + s] = (f(kn), f(an)); J['foot' + s] = (f(an), f((.205, -.07, .02))); J['toe' + s] = (f((.205, -.07, .02)), f((.225, -.13, .015)))
    for n, p in fing.items():
        for k in range(3): J[f'{n}{k}{s}'] = (f(p[k]), f(p[k + 1]))
names = list(J); PAR = {'hips': None, 'spine': 'hips', 'chest': 'spine', 'neck': 'chest', 'head': 'neck'}
for s in 'LR':
    PAR.update({'clav' + s: 'chest', 'up' + s: 'clav' + s, 'fore' + s: 'up' + s, 'ftw' + s: 'fore' + s, 'hand' + s: 'ftw' + s, 'thigh' + s: 'hips', 'shin' + s: 'thigh' + s, 'foot' + s: 'shin' + s, 'toe' + s: 'foot' + s})
    for n in fing: PAR.update({f'{n}0{s}': 'hand' + s, f'{n}1{s}': f'{n}0{s}', f'{n}2{s}': f'{n}1{s}'})

# --- bone-heat weights on the light mesh, transferred to the dense one
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
o = obj('body', new_mesh('body', V0, F0)); ad = bpy.data.armatures.new('A'); a = obj('A', ad)
bpy.context.view_layer.objects.active = a; bpy.ops.object.mode_set(mode='EDIT')
for n in names:
    b = ad.edit_bones.new(n); b.head, b.tail = [np.asarray(x, float) for x in J[n]]
for n in names:
    if PAR[n]: ad.edit_bones[n].parent = ad.edit_bones[PAR[n]]
bpy.ops.object.mode_set(mode='OBJECT'); o.select_set(True); a.select_set(True); bpy.ops.object.parent_set(type='ARMATURE_AUTO')
W0 = np.zeros((len(V0), len(names)), np.float32)
for v in o.data.vertices:
    for g in v.groups: W0[v.index, names.index(o.vertex_groups[g.group].name)] = g.weight
print('unweighted', (W0.sum(1) < 1e-3).sum())
from scipy.spatial import cKDTree
bad = W0.sum(1) < 1e-3
if bad.any(): W0[bad] = W0[~bad][cKDTree(V0[~bad]).query(V0[bad])[1]]
# region guards: head stays rigid, fingers never pull the body
hd = V0[:, 2] > 1.50; W0[hd] = 0; W0[hd, names.index('head')] = 1
dd, ii = cKDTree(V0).query(V, k=4); w = 1 / (dd + 1e-5); w /= w.sum(1, keepdims=True); W = (W0[ii] * w[..., None]).sum(1)
E = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]])
def lap(X, it, lam=.5, mask=None, E=E, n=None):
    n = n or len(X); c = np.zeros(n); np.add.at(c, E[:, 0], 1); np.add.at(c, E[:, 1], 1); X = X.copy()
    for _ in range(it):
        s = np.zeros_like(X); np.add.at(s, E[:, 0], X[E[:, 1]]); np.add.at(s, E[:, 1], X[E[:, 0]]); Y = X + lam * (s / np.maximum(c, 1)[:, None] - X)
        X = Y if mask is None else X + (Y - X) * mask[:, None]
    return X
W = lap(W, 6); W /= W.sum(1, keepdims=True)

def normals(V, F):
    fn = np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]]); n = np.zeros_like(V)
    for k in range(4): np.add.at(n, F[:, k], fn)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
def gs(p, c, r): return np.exp(-(((p - np.asarray(c)) / np.asarray(r)) ** 2).sum(1))

# --- face sculpt: narrower jaw, higher cheekbones, sharper brow, longer eyes: his own face
X, Y, Z = V.T; ax = abs(X); face = (Z > 1.40) & (Y < .03)
low = np.clip((1.545 - Z) / .09, 0, 1) * (Z > 1.42) * np.clip((.03 - Y) / .08, 0, 1)
V[:, 0] *= 1 - .115 * low
V[:, 2] -= .010 * gs(np.c_[ax, Y, Z], (0, -.13, 1.465), (.03, .05, .022))            # longer chin
for sx in (-1, 1):
    P = V * [sx, 1, 1]
    V[:, 0] += sx * .0045 * gs(P, (.058, -.095, 1.548), (.018, .03, .016))              # cheekbones out
    V[:, 1] -= .0045 * gs(P, (.050, -.115, 1.550), (.018, .03, .014))
    V[:, 1] += .0060 * gs(P, (.050, -.105, 1.515), (.018, .03, .018))                  # hollow cheeks
    V[:, 1] -= .0050 * gs(P, (.030, -.14, 1.597), (.022, .03, .007))                   # brow ridge
    V[:, 2] -= .0035 * gs(P, (.017, -.14, 1.594), (.013, .03, .009))                   # inner brow pulled down
    V[:, 2] += .0040 * gs(P, (.052, -.115, 1.582), (.014, .03, .010))                  # outer eye lifted
    V[:, 2] -= .0022 * gs(P, (.030, -.135, 1.583), (.016, .02, .0035))                 # heavy upper lid
V[:, 1] -= .003 * gs(V, (0, -.16, 1.555), (.008, .02, .03))
N = normals(V, F)
# expression shapes
SH = np.zeros((3, len(V), 3), np.float32); P = V
for sx, amt in ((1, 1.0), (-1, .35)):
    Q = P * [sx, 1, 1]
    g = gs(Q, (.026, -.135, 1.503), (.012, .03, .010)); SH[0, :, 2] += .0075 * amt * g; SH[0, :, 0] += sx * .006 * amt * g; SH[0, :, 1] += .002 * g   # smirk
    SH[0, :, 2] += .0028 * amt * gs(Q, (.040, -.115, 1.540), (.02, .03, .012))
    up = gs(Q, (.033, -.135, 1.5795), (.015, .02, .0050)); lo = gs(Q, (.033, -.135, 1.5665), (.015, .02, .0045)); SH[1, :, 2] += -.0062 * up + .0030 * lo   # narrow eyes
    SH[2, :, 2] += .0045 * up - .0020 * lo                                                                                                         # wide eyes

# --- region masks on dense mesh
X, Y, Z = V.T; wi = lambda n: W[:, names.index(n)]
armL = sum(wi(n + 'L') for n in ('up', 'fore', 'ftw', 'hand')) ; armR = sum(wi(n + 'R') for n in ('up', 'fore', 'ftw', 'hand'))
handL = wi('handL') + sum(wi(f'{n}{k}L') for n in fing for k in range(3)); handR = wi('handR') + sum(wi(f'{n}{k}R') for n in fing for k in range(3))
def along(s):   # 0 at shoulder .. 1 at wrist
    a, b, c = [np.asarray(J[k + s][i], float) for k, i in (('up', 0), ('fore', 0), ('hand', 0))]
    L1, L2 = np.linalg.norm(b - a), np.linalg.norm(c - b); t1 = np.clip(((V - a) @ (b - a)) / L1 ** 2, 0, 1); t2 = np.clip(((V - b) @ (c - b)) / L2 ** 2, 0, 2)
    return (t1 * L1 + t2 * L2) / (L1 + L2)
armR = armR + sum(wi(f'{n}{k}R') for n in fing for k in range(3))
aL, aR = along('L'), along('R'); fm = lambda m: m[F].all(1); fa = lambda m: m[F].any(1)
PIECES = {}
def piece(name, fmask, disp, mats, matf=None, thick=0.0, smooth_it=0, uv=None, border=0, post=None):
    f = F[fmask]; u, inv = np.unique(f, return_inverse=True); f = inv.reshape(f.shape); v = (V + N * disp[:, None])[u]; ww = W[u]
    if smooth_it:
        e = np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 3]], f[:, [3, 0]]]); v = lap(v, smooth_it, .5, None, e); ww = lap(ww, smooth_it // 2 + 1, .5, None, e); ww /= ww.sum(1, keepdims=True)
    mi = np.zeros(len(f), int) if matf is None else matf[fmask]
    if border:
        raw = np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 3]], f[:, [3, 0]]]); _, ix, ct = np.unique(np.sort(raw, 1), axis=0, return_index=True, return_counts=True); be = raw[ix[ct == 1]]
        on = np.zeros(len(v)); on[be.ravel()] = 1
        for q in range(border): v = lap(v, 1, .5 if q % 2 == 0 else -.46, on, be)
        near = on.copy()
        ee = np.vstack([raw, raw[:, ::-1]]); near2 = near.copy(); np.maximum.at(near2, ee[:, 0], near[ee[:, 1]]); v = lap(v, 6, .5, (near2 > 0) * (1 - on), raw)
    if post is not None: v = post(v)
    if thick:
        nn = normals(v, f); e = np.sort(np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 3]], f[:, [3, 0]]]), 1); raw = np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 3]], f[:, [3, 0]]])
        _, ix, ct = np.unique(e, axis=0, return_index=True, return_counts=True); bd = raw[ix[ct == 1]]; n = len(v)
        f = np.vstack([f, f[:, ::-1] + n, np.c_[bd[:, 1], bd[:, 0], bd[:, 0] + n, bd[:, 1] + n]]); v = np.vstack([v, v - nn * thick]); ww = np.vstack([ww, ww]); mi = np.r_[mi, np.full(len(mi), 1), np.full(len(bd), 2)]; u = np.r_[u, u]
    PIECES[name] = dict(v=v, f=f, w=ww, m=mi, src=u, mats=mats)
neckline = (Z > 1.375 - .9 * np.clip(-Y, 0, .2) * 0) & (ax < .085)
# skin: head, neck, V of the chest, right arm, both hands
vdepth = 1.18; chestV = (Y < -.02) & (ax < np.clip((Z - vdepth) * .42, 0, .1)) & (Z > vdepth)
skin = fa((Z > 1.36) & (ax < .12) | chestV | (handL > .4) | (armR > .35))
skin_core = skin.copy()
for _ in range(4):
    vm = np.zeros(len(V), bool); vm[F[skin].ravel()] = True; skin = vm[F].any(1)
scalp = (Z > 1.622 + .018 * np.clip((-Y - .06) / .06, -3, 1.0) * 1.0 - .11 * np.clip((Y + .045) / .05, 0, 1)) & (Z > 1.50) & ~((ax > .066) & (Y > -.07) & (Y < .005) & (Z < 1.60))
wrap = (aR > .60) & (aR < 1.02) & (armR > .5) & (handR < .75)
mf = np.zeros(len(F), int); mf[fm(scalp)] = 1; mf[fm(wrap)] = 2
piece('skin', skin, np.zeros(len(V)), ['skin', 'scalp', 'wrap'], mf)
# undersuit + trousers with gathered folds
leg = Z < .92; fold = np.sin(Z * 95 + np.sin(X * 60) * 1.4 + Y * 30) * .5 + .5
dl = np.where(leg, .010 + .010 * np.clip((.9 - Z) / .3, 0, 1) + .007 * fold * (np.exp(-((Z - .47) / .07) ** 2) + .8 * np.exp(-((Z - .78) / .07) ** 2) + np.exp(-((Z - .33) / .05) ** 2)), .003)
piece('suit', ~skin_core & fm(Z > .27) & ~fa(handL > .4), dl + .0025, ['suit'], smooth_it=2, border=60)
# boots
b = Z < .40; db = np.full(len(V), .013); db[Z < .06] = .010
def boot_foot(v):
    v = v.copy()
    for m in (1, -1):
        k = np.where((v[:, 0] * m > 0) & (v[:, 2] < .13))[0]; heel, toe = np.array([.160 * m, .095, .0]), np.array([.232 * m, -.150, .0]); L = np.linalg.norm(toe - heel); a = (toe - heel) / L; b = np.array([-a[1], a[0], 0]); q = v[k] - heel
        s_ = np.clip(q @ a / L, -.05, 1.05); y = q @ b; z = v[k][:, 2] - .034; th = np.arctan2(z, y); r = np.hypot(y, z); ns, nt = 26, 28; S_ = np.clip(((s_ + .05) / 1.1 * ns).astype(int), 0, ns - 1); T_ = ((th + math.pi) / (2 * math.pi) * nt).astype(int) % nt
        G_ = np.zeros((ns, nt)); np.maximum.at(G_, (S_, T_), r); from scipy.ndimage import gaussian_filter, maximum_filter, map_coordinates
        G_ = np.where(G_ == 0, maximum_filter(G_, 5, mode=('nearest', 'wrap')), G_); G_ = gaussian_filter(maximum_filter(G_, 3, mode=('nearest', 'wrap')), (1.6, 1.4), mode=('nearest', 'wrap')); R_ = map_coordinates(G_, [(s_ + .05) / 1.1 * ns - .5, (th + math.pi) / (2 * math.pi) * nt - .5], order=1, mode='wrap')
        w_ = np.clip((.125 - v[k][:, 2]) / .05, 0, 1) * np.clip((s_ - .12) / .25, 0, 1); R_ = r + (R_ - r) * w_; v[k] = v[k] + (b * (np.cos(th) * R_ - y)[:, None]) + np.array([0, 0, 1.0]) * (np.sin(th) * R_ - z)[:, None]
    v[:, 2] = np.maximum(v[:, 2], -.006); return v
piece('boots', fm(b), db + .010 * np.exp(-((Z - .385) / .012) ** 2), ['boot', 'boot', 'bronze'], (np.abs(V[F].mean(1)[:, 2] - .385) < .012).astype(int) * 2, smooth_it=4, post=boot_foot, border=10)
p = PIECES['boots']; v = p['v']; t = v[:, 2] < .012; v[t, 2] = .0 - .004; 
# sash
piece('sash', fm((Z > .985) & (Z < 1.075) & (armL < .3) & (armR < .3)), np.full(len(V), .050) + .003 * np.sin(Z * 260 + X * 12), ['sash', 'sash', 'sash'], thick=.014, smooth_it=10, border=30)
# coat bodice: open front, full left sleeve with bell cuff, bare right arm
opening = (Y < .0) & (ax < .036 + .085 * np.clip((Z - 1.02) / .34, 0, 1) ** .9)
cb = (Z > 1.0) & (Z < 1.425) & (armR < .42) & ~opening & ~((ax < .072) & (Z > 1.36)) | ((armL > .4) & (aL < .93) & (handL < .5))
dc = .022 + .008 * np.clip(aL, 0, 1) + .055 * np.clip((aL - .55) / .4, 0, 1) ** 1.6 * (armL > .3) + .006 * np.sin(aL * 38 + X * 30) * (armL > .4) + .010 * np.exp(-((Z - 1.36) / .03) ** 2) * (ax > .08)
piece('coat', fm(cb), dc, ['coat', 'lining', 'trim'], thick=.008, smooth_it=5, border=80)
# waist ring for the skirt simulation (angle around body, front gap)
nc = 60; gap = math.radians(20); th = np.linspace(-math.pi / 2 + gap, 1.5 * math.pi - gap, nc)
tor = V[(abs(Z - 1.03) < .02) & (armL < .2) & (armR < .2)]; ang = np.arctan2(tor[:, 1] + .02, tor[:, 0]); R = np.hypot(tor[:, 0], tor[:, 1] + .02); wr_ = []
for t in th:
    dl_ = np.abs((ang - t + math.pi) % (2 * math.pi) - math.pi); r = R[np.argsort(dl_)[:8]].max() + .034; wr_.append([math.cos(t) * r, math.sin(t) * r - .02, 1.03])
waist = np.array(wr_)
# face curves: seam + brows, projected on the face
def onface(x, z, off=.0008):
    q = np.where((Z > 1.40) & (Y < -.02) & (N[:, 1] < .2))[0]; k = q[np.argsort((X[q] - x) ** 2 + (Z[q] - z) ** 2)[:4]]; w_ = 1 / (np.hypot(X[k] - x, Z[k] - z) + 1e-4); y = (Y[k] * w_).sum() / w_.sum(); n = N[k].mean(0); return np.array([x, y, z]) + n / np.linalg.norm(n) * off
seam = [(.030, 1.655), (.036, 1.640), (.031, 1.626), (.040, 1.612), (.037, 1.600), (.044, 1.588), None, (.041, 1.560), (.046, 1.548), (.040, 1.535), (.047, 1.520), (.043, 1.507), (.036, 1.494), (.038, 1.480), (.030, 1.466)]
br2 = [(.046, 1.548), (.055, 1.541), (.060, 1.530)]; br3 = [(.040, 1.612), (.050, 1.617), (.056, 1.627)]
def dens(pts, n=6): 
    q = np.array(pts); t = np.linspace(0, len(q) - 1, (len(q) - 1) * n + 1); return np.array([onface(np.interp(a, range(len(q)), q[:, 0]), np.interp(a, range(len(q)), q[:, 1])) for a in t])
seams = [dens(seam[:6]), dens(seam[7:]), dens(br2), dens(br3)]
brow = [np.array([onface(sx * x, 1.5895 + .0135 * math.sin(min(1, (x - .010) / .036) * 1.75) + .001, .0016) for x in np.linspace(.0105, .058, 16)]) for sx in (1, -1)]
# hair roots
q = np.where(scalp & (Z > 1.505))[0]; rng = np.random.default_rng(7); sel = [q[np.argmin(((V[q] - [0, -.1, 1.67]) ** 2).sum(1))]]; D = np.full(len(q), 9.0)
for _ in range(520): D = np.minimum(D, ((V[q] - V[sel[-1]]) ** 2).sum(1)); sel.append(q[np.argmax(D)])
roots = V[sel]; rn = N[sel]
out = dict(names=np.array(names), par=np.array([names.index(PAR[n]) if PAR[n] else -1 for n in names]), head=np.array([J[n][0] for n in names]) * SC, tail=np.array([J[n][1] for n in names]) * SC,
           waist=waist * SC, roots=roots * SC, rootn=rn, eye=np.array([.0329, -.1212, 1.5737]) * SC, pieces=np.array(list(PIECES)))
for i, s in enumerate(seams): out[f'seam{i}'] = s * SC
for i, s in enumerate(brow): out[f'brow{i}'] = s * SC
for n, p in PIECES.items():
    k = np.argsort(-p['w'], 1)[:, :5]; w5 = np.take_along_axis(p['w'], k, 1); w5 /= w5.sum(1, keepdims=True)
    out.update({n + '_v': p['v'] * SC, n + '_f': p['f'], n + '_wi': k, n + '_w': w5, n + '_m': p['m'], n + '_mats': np.array(p['mats'])})
    if n == 'skin': out['skin_sh'] = SH[:, p['src']] * SC
    print(n, len(p['v']), len(p['f']))
np.savez(f'{WORK}/hero.npz', **out)
