"""Rest state everything is built on: her body standing on the balls of her feet as in a heeled boot, z=0 at the floor; reduced skeleton; skin weights."""
import numpy as np, pickle, os
from body import *
KEEP = ['root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'neck02', 'neck03', 'head', 'eye', 'clavicle', 'shoulder01', 'upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist', 'metacarpal1', 'metacarpal2', 'metacarpal3', 'metacarpal4', 'pelvis', 'upperleg01', 'upperleg02', 'lowerleg01', 'lowerleg02', 'foot', 'ball'] + [f'finger{i}-{j}' for i in range(1, 6) for j in range(1, 4)]
HEEL, PLAT = .072, .009
def rotm(ax, a):
    ax = np.asarray(ax, float) / np.linalg.norm(ax); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
def rest():
    if os.path.exists('../base.pkl') and os.path.getmtime('../base.pkl') > max(os.path.getmtime('body.py'), os.path.getmtime('base.py')): return pickle.load(open('../base.pkl', 'rb'))
    v = make(); r = room(v); z0 = r[:NB, 2].min(); r = r - [0, 0, z0]; o, B, W = rig(v)
    for b in B.values(): b['head'] = b['head'] - [0, 0, z0]; b['tail'] = b['tail'] - [0, 0, z0]
    # one ball bone per foot instead of ten toes
    for s in 'LR':
        t = [n for n in o if n.startswith('toe') and n.endswith(s)]; h = np.mean([B[f'toe{i}-1.{s}']['head'] for i in (1, 2, 3)], 0); B['ball.' + s] = dict(head=h, tail=h + [.06, 0, 0], parent='foot.' + s); w = W[:, [o.index(n) for n in t]].sum(1); o.append('ball.' + s); W = np.c_[W, w]; W[:, [o.index(n) for n in t]] = 0
    keep = [n for n in o if n.split('.')[0] in KEEP]
    def anc(n):
        if n.startswith('breast'): return 'spine02'
        while n not in keep: n = B[n]['parent']
        return n
    W2 = np.zeros((len(r), len(keep)))
    for i, n in enumerate(o): W2[:, keep.index(anc(n))] += W[:, i]
    for n in keep:
        p = B[n]['parent']; B[n]['parent'] = anc(p) if p else None
    def deps(n, out):
        if n in out: return
        if B[n]['parent']: deps(B[n]['parent'], out)
        out.append(n)
    out = []; [deps(n, out) for n in keep]; W2 = W2[:, [keep.index(n) for n in out]]; o = out
    # heels
    for s in 'LR':
        f, b = 'foot.' + s, 'ball.' + s; a, c = B[f]['head'].copy(), B[b]['head'].copy(); L = np.linalg.norm((c - a)[[0, 2]]); th = np.arcsin(min(.95, (HEEL + (a[2] - c[2])) / L)) - np.arcsin((a[2] - c[2]) / L); R = rotm([0, 1, 0], th); i, j = o.index(f), o.index(b); wf, wb = W2[:, i:i + 1], W2[:, j:j + 1]
        p1 = (r - a) @ R.T + a; c2 = R @ (c - a) + a; p2 = r + (c2 - c); r = r * (1 - wf - wb) + p1 * wf + p2 * wb; B[b]['head'] = c2; B[b]['tail'] = B[b]['tail'] + (c2 - c); B[f]['tail'] = c2
    dz = PLAT - r[:NB, 2].min(); r = r + [0, 0, dz]
    for b in B.values(): b['head'] = b['head'] + [0, 0, dz]; b['tail'] = b['tail'] + [0, 0, dz]
    d = dict(r=r, o=o, B={n: B[n] for n in o}, W=W2, v=v, dz=dz - z0); pickle.dump(d, open('../base.pkl', 'wb')); return d
if __name__ == '__main__':
    d = rest(); r, o, B = d['r'], d['o'], d['B']; print(len(o), 'bones', 'tall', r[:NB, 2].max().round(3))
    for n in ('eye.L', 'head', 'neck01', 'clavicle.L', 'upperarm01.L', 'lowerarm01.L', 'wrist.L', 'spine01', 'spine02', 'spine03', 'spine04', 'spine05', 'root', 'upperleg01.L', 'lowerleg01.L', 'foot.L', 'ball.L'): print(n, B[n]['parent'], B[n]['head'].round(3), B[n]['tail'].round(3))
    b = r[:NB]
    for z in np.arange(.06, 1.42, .06): s = b[(abs(b[:, 2] - z) < .012) & (abs(b[:, 1]) < .19)]; l = s[s[:, 1] > 0]; print(round(z, 2), 'y', l[:, 1].min().round(3), l[:, 1].max().round(3), 'x', l[:, 0].min().round(3), l[:, 0].max().round(3))
