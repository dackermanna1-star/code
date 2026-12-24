"""100STYLE capture -> clean averaged step cycles (phase 0 = left heel strike) in the room's axes."""
import numpy as np, csv, os, pickle, sys
from scipy.spatial.transform import Rotation as Ro; from scipy.ndimage import gaussian_filter1d as gf
MD = '../mocap/'; NPH = 48; MX = np.array([[0, 0, 1.], [1, 0, 0], [0, 1, 0]])
CUT = {r['STYLE_NAME']: r for r in csv.DictReader(open(MD + 'Frame_Cuts.csv'))}
def bvh(path, a=None, b=None):
    L = open(path).read().split('\n'); k = L.index(next(l for l in L if l.startswith('MOTION'))); names, par, off, ch, st, end = [], [], [], [], [], False
    for l in L[:k]:
        w = l.split()
        if not w: continue
        if w[0] in ('ROOT', 'JOINT'): names.append(w[1]); par.append(st[-1] if st else -1); cur = len(names) - 1; end = False
        elif w[0] == 'End': end = True
        elif w[0] == '{': st.append(-2 if end else cur)
        elif w[0] == '}': st.pop(); end = False
        elif w[0] == 'OFFSET' and not end: off.append([float(x) for x in w[1:]])
        elif w[0] == 'CHANNELS': ch.append(w[2:])
    rows = L[k + 3 + (a or 0):k + 3 + (b or 10 ** 9)]; D = np.array([[float(x) for x in l.split()] for l in rows if l.strip()]); T = len(D); G = [None] * len(names); P = [None] * len(names); c = 0; off = np.array(off)
    for j, n in enumerate(names):
        o = np.repeat(off[j][None], T, 0); rot = ''; ang = []
        for q in ch[j]:
            if q.endswith('position'): o[:, 'XYZ'.index(q[0])] = D[:, c]
            else: rot += q[0]; ang.append(D[:, c])
            c += 1
        r = Ro.from_euler(rot, np.array(ang).T, degrees=True).as_matrix(); p = par[j]
        if p < 0: G[j], P[j] = r, o
        else: G[j] = G[p] @ r; P[j] = P[p] + (G[p] @ o[..., None])[..., 0]
    G = {n: MX @ g @ MX.T for n, g in zip(names, G)}; P = {n: p @ MX.T / 100 for n, p in zip(names, P)}; return names, G, P, off
def yaw_of(R): f = R[:, :, 0]; return np.unwrap(np.arctan2(f[:, 1], f[:, 0]))
def Rz(a): c, s = np.cos(a), np.sin(a); o = np.zeros(np.shape(a) + (3, 3)); o[..., 0, 0] = c; o[..., 0, 1] = -s; o[..., 1, 0] = s; o[..., 1, 1] = c; o[..., 2, 2] = 1; return o
def strikes(P, s, thr=.42):
    """first frames of ground contact of a foot"""
    a, t = P[s + 'Ankle'], P[s + 'Toe']; h = np.minimum(a[:, 2] - .08, t[:, 2] + .012); v = np.r_[0, np.linalg.norm(np.diff((a + t) / 2, axis=0), axis=1)] * 60; v = gf(v, 1.5); on = v < thr; on = np.convolve(on, np.ones(5) / 5, 'same') > .5; i = np.where(on[1:] & ~on[:-1])[0] + 1; j = np.where(~on[1:] & on[:-1])[0] + 1; return i, j
def mean_rot(R): return Ro.from_matrix(R).mean().as_matrix()
def cycles(style, mv, maxturn=9, thr=.42):
    a, b = int(CUT[style][mv + '_START']), int(CUT[style][mv + '_STOP']); names, G, P, off = bvh(f'{MD}{style}_{mv}.bvh', a, b); y = gf(yaw_of(G['Hips'] @ np.eye(3)), 12); L0, Lo = strikes(P, 'Left', thr); R0, Ro_ = strikes(P, 'Right', thr); C = []; H = P['Hips']
    for i, j in zip(L0[:-1], L0[1:]):
        if not 30 < j - i < 110: continue
        r = R0[(R0 > i) & (R0 < j)]
        if len(r) != 1: continue
        d = H[j] - H[i]; sp = np.hypot(d[0], d[1]) / (j - i) * 60; turn = np.degrees(y[j] - y[i]); wob = np.degrees(np.ptp(y[i:j])); lo = Lo[(Lo > i) & (Lo < j)]; lo = lo[0] if len(lo) else i; C.append((i, j, r[0], lo, sp, turn, wob))
    C = np.array(C); ok = np.abs(C[:, 5]) < maxturn; sp = np.median(C[ok, 4]); ok &= np.abs(C[:, 4] - sp) < .14 * sp + .02; ok &= np.abs((C[:, 2] - C[:, 0]) / (C[:, 1] - C[:, 0]) - .5) < .06; return names, G, P, y, C[ok], off
def clip(style, mv, mirror=False, **k):
    names, G, P, y, C, off = cycles(style, mv, **k); u = np.arange(NPH) / NPH; acc = {n: [] for n in names}; ap = {n: [] for n in ('Hips', 'LeftAnkle', 'RightAnkle', 'LeftToe', 'RightToe', 'Head')}; dirs = []
    for c in C:
        i, j, r = int(c[0]), int(c[1]), int(c[2]); t = np.where(u < .5, i + (r - i) * u * 2, r + (j - r) * (u * 2 - 1)); f = np.floor(t).astype(int); w = (t - f)[:, None]; ym = y[i] + (y[j] - y[i]) * u; Rm = Rz(-ym); S = lambda X: X[f] * (1 - w) + X[f + 1] * w; h = S(P['Hips']); v = (P['Hips'][j] - P['Hips'][i]); base = P['Hips'][i:j].mean(0) + v * (u - .5)[:, None]; base[:, 2] = 0
        for n in names: q = Ro.from_matrix(G[n][f]); q2 = Ro.from_matrix(G[n][f + 1]); d = (q.inv() * q2).as_rotvec(); acc[n].append(Rm @ (q * Ro.from_rotvec(d * w)).as_matrix())
        for n in ap: ap[n].append((Rm @ (S(P[n]) - base)[..., None])[..., 0])
        vv = Rz(-np.array([y[i:j].mean()]))[0] @ v; dirs.append(vv / (j - i) * 60)
    R = {n: np.stack([mean_rot(np.array(a)[:, k]) for k in range(NPH)]) for n, a in acc.items()}; Q = {n: np.mean(a, 0) for n, a in ap.items()}; return dict(R=R, P=Q, n=len(C), T=float(np.median(C[:, 1] - C[:, 0]) / 60), v=np.mean(dirs, 0), duty=float(np.median((C[:, 3] - C[:, 0]) / (C[:, 1] - C[:, 0]))), sd=float(np.degrees(np.mean([Ro.from_matrix(np.array(acc['Chest4'])[:, 0]).std() if 0 else 0]))))
def idle(style):
    a, b = int(CUT[style]['ID_START']), int(CUT[style]['ID_STOP']); names, G, P, off = bvh(f'{MD}{style}_ID.bvh', a, b); y = yaw_of(G['Hips']); ym = y.mean(); Rm = Rz(np.array([-ym]))[0]; m = P['Hips'].mean(0) * [1, 1, 0]; return dict(R={n: Rm @ G[n] for n in names}, P={n: (P[n] - m) @ Rm.T for n in names}, off=off, names=names)
if __name__ == '__main__':
    out = {}; 
    for st, mv in (('Neutral', 'FW'), ('Neutral', 'BW'), ('Neutral', 'SW'), ('Neutral', 'FR'), ('Strutting', 'FW'), ('Proud', 'FW'), ('Crouched', 'FW'), ('Neutral', 'SR'), ('Neutral', 'BR')):
        try: c = clip(st, mv, thr=1.2 if mv in ('FR', 'SR') else .42)
        except Exception as e: print(st, mv, 'x', repr(e)[:90]); continue
        out[st, mv] = c; q = c['P']; print(st, mv, 'cycles', c['n'], 'T', round(c['T'], 2), 'v', c['v'].round(2), 'duty', round(c['duty'], 2), 'hip z', q['Hips'][:, 2].mean().round(3), 'bob', np.ptp(q['Hips'][:, 2]).round(3), 'sway', np.ptp(q['Hips'][:, 1]).round(3), 'step w', (q['LeftAnkle'][:12, 1].mean() - q['RightAnkle'][24:36, 1].mean()).round(3), 'lift', np.ptp(q['LeftAnkle'][:, 2]).round(3))
    for st in ('Neutral', 'Strutting', 'Proud'): out[st, 'ID'] = idle(st)
    pickle.dump(out, open('../mocap.pkl', 'wb'))
