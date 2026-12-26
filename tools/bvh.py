import numpy as np, re
from scipy.spatial.transform import Rotation as R
# generic BVH: any channel order; returns metres (CMU units are inches/0.45)
def load(path, scale=None):
    names, par, off, chn = [], [], [], []; st = []; cur = -1; end = False; f = open(path)
    for ln in f:
        t = ln.split()
        if not t: continue
        if t[0] in ('ROOT', 'JOINT'): names.append(t[1]); par.append(cur); off.append([0, 0, 0]); chn.append([]); cur = len(names) - 1
        elif t[0] == 'End': end = True
        elif t[0] == '{': pass
        elif t[0] == '}':
            if end: end = False
            else: cur = par[cur]
        elif t[0] == 'OFFSET' and not end: off[cur] = [float(x) for x in t[1:4]]
        elif t[0] == 'CHANNELS': chn[cur] = t[2:]
        elif t[0] == 'Frames:': n = int(t[1])
        elif t[0] == 'Frame': dt = float(t[2]); break
    d = np.loadtxt(f, dtype=np.float32, max_rows=n).astype(float); cmu = 'LHipJoint' in names; k0 = scale or (.056444 if cmu else .01)
    G, P, k = {}, {}, 0; off = np.array(off) * k0
    for i, nm in enumerate(names):
        c = chn[i]; tr = np.tile(off[i], (len(d), 1)); p = [x for x in c if 'pos' in x]; r = [x for x in c if 'rot' in x]
        if p: tr = d[:, k:k + 3] * k0; k += 3
        q = R.from_euler(''.join(x[0] for x in r), d[:, k:k + 3], degrees=True); k += 3
        if par[i] < 0: P[nm], G[nm] = tr, q
        else: pn = names[par[i]]; P[nm] = P[pn] + G[pn].apply(tr); G[nm] = G[pn] * q
    # rest: all rotations zero
    Z = {}
    for i, nm in enumerate(names): Z[nm] = off[i] + (Z[names[par[i]]] if par[i] >= 0 else 0)
    C = dict(hips='Hips', spine1='LowerBack', spine2='Spine', chest='Spine1', neck='Neck', head='Head', **{a + s: b % t for s, t in (('L', 'Left'), ('R', 'Right')) for a, b in dict(clav='%sShoulder', uarm='%sArm', farm='%sForeArm', hand='%sHand', fng='%sFingerBase', thigh='%sUpLeg', shin='%sLeg', foot='%sFoot', toe='%sToeBase').items()}) if cmu else dict(hips='Hips', spine1='Chest', spine2='Chest2', chest='Chest4', neck='Neck', head='Head', **{a + s: b % t for s, t in (('L', 'Left'), ('R', 'Right')) for a, b in dict(clav='%sCollar', uarm='%sShoulder', farm='%sElbow', hand='%sWrist', thigh='%sHip', shin='%sKnee', foot='%sAnkle', toe='%sToe').items()})
    s0 = 1 if cmu else 0 # CMU frame 0 is the T-pose
    return dict(P={a: P[b][s0:] for a, b in C.items()}, G={a: G[b][s0:] for a, b in C.items()}, Z={a: Z[b] for a, b in C.items()}, dt=dt, cmu=cmu, n=len(d) - s0)
def cycles(m, lo=.3, hi=1.7):
    P, dt = m['P'], m['dt']; hp = P['hips']; from scipy.ndimage import gaussian_filter1d as gf
    # left and right foot fore-aft position relative to the hips along travel: peaks forward are steady stride marks
    v = np.gradient(gf(hp[:, [0, 2]], .12 / dt, axis=0), dt, axis=0); sp = np.linalg.norm(v, axis=1); u = v / (sp[:, None] + 1e-6)
    x = {s: gf(((P['foot' + s] - hp)[:, [0, 2]] * u).sum(1), .02 / dt) for s in 'LR'}; from scipy.signal import find_peaks
    pk = {s: find_peaks(x[s], distance=int(lo / dt), prominence=.12)[0] for s in 'LR'}; return pk, sp, u, x
def stats(m, i, j):
    P = m['P']; s = slice(i, j); hp = P['hips'][s]; v = hp[-1] - hp[0]; v[1] = 0; T = (j - i) * m['dt']; d = np.linalg.norm(v); u = v / d; leg = np.linalg.norm(m['Z']['thighL'] - m['Z']['shinL']) + np.linalg.norm(m['Z']['shinL'] - m['Z']['footL'])
    ang = lambda a, b, c: np.degrees(np.arccos(np.clip(np.einsum('ij,ij->i', *(lambda p, q: (p / np.linalg.norm(p, axis=1)[:, None], q / np.linalg.norm(q, axis=1)[:, None]))(P[a][s] - P[b][s], P[c][s] - P[b][s])), -1, 1)))
    pit = lambda a, b: np.degrees(np.arctan2(((P[b][s] - P[a][s]) * u).sum(1), np.abs(P[b][s] - P[a][s])[:, 1])); up = pit('hips', 'neck'); th = -np.degrees(np.arctan2(((P['shinL'][s] - P['thighL'][s]) * u).sum(1), (P['thighL'][s] - P['shinL'][s])[:, 1])); ua = np.degrees(np.arctan2(((P['farmL'][s] - P['uarmL'][s]) * u).sum(1), (P['uarmL'][s] - P['farmL'][s])[:, 1]))
    kn = 180 - ang('thighL', 'shinL', 'footL'); el = 180 - ang('uarmL', 'farmL', 'handL'); return dict(v=d / T, T=T, sl=d / leg, leg=leg, lean=up.mean(), thF=-th.min(), thB=th.max(), kn=kn.max(), knS=kn.min(), arm=np.ptp(ua), el=el.mean(), elr=np.ptp(el), bob=np.ptp(hp[:, 1]) / leg)
