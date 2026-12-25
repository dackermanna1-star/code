"""Retargets Quaternius' Universal Animation Library (CC0) onto the game rig.
usage: build_anims.py <gltf_dir> <char.json> <out.json>"""
import json, sys, base64, numpy as np
from scipy.spatial.transform import Rotation as R, Slerp
src, chj, out = sys.argv[1:4]
g = json.load(open(src + '/AnimationLibrary_Godot_Standard.gltf')); bn = open(src + '/' + g['buffers'][0]['uri'], 'rb').read()
def acc(i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]
    return np.frombuffer(bn, '<f4', a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n).astype(float)
N = g['nodes']; par = {c: i for i, n in enumerate(N) for c in n.get('children', [])}; idx = {n['name']: i for i, n in enumerate(N)}
rest = {i: (np.array(n.get('translation', [0, 0, 0]), float), np.array(n.get('rotation', [0, 0, 0, 1]), float)) for i, n in enumerate(N)}
FPS = 30
def sample(anim):
    ch = {}
    for c in anim['channels']:
        s = anim['samplers'][c['sampler']]; p = c['target']['path']
        if p != 'scale': ch[(c['target']['node'], p)] = (acc(s['input'])[:, 0], acc(s['output']))
    T = max(t[-1] for t, _ in ch.values()); n = max(2, int(round(T * FPS)) + 1); ts = np.linspace(0, T, n); G = {}
    def glob(i):
        if i in G: return G[i]
        t0, r0 = rest[i]; tr = np.tile(t0, (n, 1)); ro = np.tile(r0, (n, 1))
        if (i, 'translation') in ch: t, v = ch[(i, 'translation')]; tr = np.stack([np.interp(ts, t, v[:, k]) for k in range(3)], 1)
        if (i, 'rotation') in ch:
            t, v = ch[(i, 'rotation')]; ro = v if len(t) < 2 else Slerp(t, R.from_quat(v))(np.clip(ts, t[0], t[-1])).as_quat()
            if len(ro) != n: ro = np.tile(ro[0], (n, 1))
        q = R.from_quat(ro)
        if i in par: pt, pq = glob(par[i]); tr = pt + pq.apply(tr); q = pq * q
        G[i] = (tr, q); return G[i]
    for i in range(len(N)): glob(i)
    return T, n, G
anims = {a['name']: a for a in g['animations']}
_, _, G0 = sample(anims['A_TPose']); REF = {i: (t[0], q[0]) for i, (t, q) in G0.items()}
ch = json.load(open(chj)); B = ch['bones']; nm = [b['n'] for b in B]
M = {'hips': 'hips', 'spine1': 'spine.001', 'spine2': 'spine.002', 'chest': 'spine.003', 'neck': 'neck', 'head': 'head'}
for s in 'LR':
    M |= {f'clav{s}': f'shoulder.{s}', f'uarm{s}': f'upper_arm.{s}', f'farm{s}': f'forearm.{s}', f'hand{s}': f'hand.{s}', f'fngA{s}': f'f_middle.01.{s}', f'fngB{s}': f'f_middle.02.{s}',
          f'thmb{s}': f'thumb.02.{s}', f'thigh{s}': f'thigh.{s}', f'shin{s}': f'shin.{s}', f'foot{s}': f'foot.{s}', f'toe{s}': f'toe.{s}'}
nxt = {f'uarm{s}': f'farm{s}' for s in 'LR'} | {f'farm{s}': f'hand{s}' for s in 'LR'} | {f'hand{s}': f'fngA{s}' for s in 'LR'} | {f'fngA{s}': f'fngB{s}' for s in 'LR'} | {f'thigh{s}': f'shin{s}' for s in 'LR'} | {f'shin{s}': f'foot{s}' for s in 'LR'}
def between(a, b):
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); c = np.cross(a, b); d = a @ b
    return R.from_rotvec(c / (np.linalg.norm(c) + 1e-12) * np.arccos(np.clip(d, -1, 1)))
C = {}
for b in nm:
    if b in nxt:
        mine = np.array(B[nm.index(nxt[b])]['h']) - np.array(B[nm.index(b)]['h']); ref = REF[idx['DEF-' + M[nxt[b]]]][0] - REF[idx['DEF-' + M[b]]][0]; C[b] = between(mine, ref)
    elif b.startswith(('fngB', 'thmb')): C[b] = C['fngA' + b[-1]] if b.startswith('fngB') else C['hand' + b[-1]]
    else: C[b] = R.identity()
hs = B[nm.index('hips')]['h'][1]; legm = B[nm.index('thighL')]['h'][1]; legs = REF[idx['DEF-thigh.L']][0][1]; K = legm / legs
want = sys.argv[4].split(',') if len(sys.argv) > 4 else None
res = {}
for name, a in anims.items():
    short = name.replace('_Loop', '')
    if short not in want: continue
    T, n, G = sample(a); Q = np.zeros((n, len(B), 4)); gl = {}
    for k, b in enumerate(B):
        if b['n'] in M:
            i = idx['DEF-' + M[b['n']]]; gl[k] = G[i][1] * REF[i][1].inv() * C[b['n']]
        else: gl[k] = gl[b['p']]
        lq = gl[k] if b['p'] < 0 else gl[b['p']].inv() * gl[k]; q = lq.as_quat()
        for f in range(1, n):
            if q[f] @ q[f - 1] < 0: q[f] *= -1
        Q[:, k] = q
    hp = (G[idx['DEF-hips']][0] - REF[idx['DEF-hips']][0]) * K
    # locomotion speed from the planted foot
    f = {s: G[idx[f'DEF-toe.{s}']][0] * K for s in 'LR'}; v = []
    for s in 'LR':
        dz = np.diff(f[s][:, 2]) * (n - 1) / T; low = f[s][:-1, 1] < f[s][:, 1].min() + .02; v += list(-dz[low])
    sp = float(np.median(v)) if v else 0
    res[short] = dict(t=round(T, 4), n=n, speed=round(sp, 3), q=base64.b64encode(np.round(Q * 32767).astype('<i2').tobytes()).decode(), h=base64.b64encode(hp.astype('<f4').tobytes()).decode())
    print(short, n, 'speed', round(sp, 2), 'hipY', round(hp[:, 1].min(), 3), round(hp[:, 1].max(), 3), 'z', np.round(np.ptp(hp[:, 2]), 2))
json.dump(dict(bones=nm, fps=FPS, clips=res), open(out, 'w'))
