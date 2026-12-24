"""Averaged captured cycles -> her own bones: local rotations per phase, hip travel, and how a foot flies and rolls."""
import numpy as np, pickle, json, sys; from mocap import *; from base import rest
d = rest(); B = d['B']; UP = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'neck02', 'neck03', 'head'] + [f'{n}.{s}' for s in 'LR' for n in ('clavicle', 'upperarm01', 'lowerarm01', 'wrist')]
SRC = {'spine05': 'Hips', 'spine04': 'Chest', 'spine03': 'Chest2', 'spine02': 'Chest3', 'spine01': 'Chest4', 'neck01': 'Neck', 'neck02': 'Neck', 'neck03': 'Head', 'head': 'Head'}
u_ = lambda a: np.asarray(a) / np.linalg.norm(a)
def between(a, b):
    a, b = u_(a), u_(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
H = lambda n: np.array(B[n]['head']); AL = {}
for s, sg in (('L', 1), ('R', -1)):
    t = np.array([0, sg, 0.]); AL['upperarm01.' + s] = between(H('lowerarm01.' + s) - H('upperarm01.' + s), t); AL['lowerarm01.' + s] = between(H('wrist.' + s) - H('lowerarm01.' + s), t); AL['wrist.' + s] = between(H('finger3-1.' + s) - H('wrist.' + s), t)
def par(n):
    p = B[n]['parent']
    while p and p not in UP: p = B[p]['parent']
    return p
def retarget(R, ref, chest=1.):
    T = len(R['Hips']); G = {}
    for n in UP:
        if n in SRC: G[n] = R[SRC[n]] @ ref[SRC[n]].T
        else:
            b, s = n.split('.'); side = {'L': 'Left', 'R': 'Right'}[s]
            if b == 'clavicle': G[n] = R[side + 'Collar'] @ ref[side + 'Collar'].T
            else: G[n] = R[side + dict(upperarm01='Shoulder', lowerarm01='Elbow', wrist='Wrist')[b]] @ AL[n]
    G['neck02'] = np.stack([Ro.from_matrix(np.stack([a, b])).mean().as_matrix() for a, b in zip(G['neck01'], G['head'])]); L = {}
    for n in UP: p = par(n); L[n] = G[n] if p is None else np.swapaxes(G[p], 1, 2) @ G[n]
    return L
def qs(L): q = np.stack([Ro.from_matrix(L[n]).as_quat() for n in UP], 1); s = np.sign((q * q[:1]).sum(-1, keepdims=True)); s[s == 0] = 1; q = q * s; return q      # (T, bones, xyzw)
def mirror(L):
    M = np.diag([1, -1, 1.]); o = {}
    for n in UP: m = n[:-1] + {'L': 'R', 'R': 'L'}[n[-1]] if '.' in n else n; o[n] = np.roll(M @ L[m] @ M, 0, 0)
    return o
if __name__ == '__main__':
    C = pickle.load(open('../mocap.pkl', 'rb')); ref = {n: mean_rot(C['Neutral', 'ID']['R'][n][::10]) for n in C['Neutral', 'ID']['names']}; k = .955 / .97; out = {}; 
    def blend(a, b, w): return {n: np.stack([Ro.from_rotvec((Ro.from_matrix(x).inv() * Ro.from_matrix(y)).as_rotvec() * w).as_matrix() for x, y in zip(a[n], b[n])]) for n in UP} if 0 else {n: np.stack([x @ Ro.from_rotvec(Ro.from_matrix(x.T @ y).as_rotvec() * w).as_matrix() for x, y in zip(a[n], b[n])]) for n in UP}
    W = {}
    for nm, key in dict(walk=('Neutral', 'FW'), strut=('Strutting', 'FW'), back=('Neutral', 'BW'), side=('Neutral', 'SW'), run=('Neutral', 'FR')).items():
        if key not in C: print('no', key); continue
        c = C[key]; h = c['P']['Hips'] * k; hp = h - h.mean(0); W[nm] = (retarget(c['R'], ref), hp, c)
    L = blend(W['walk'][0], W['strut'][0], .45); hp = W['walk'][1] * .55 + W['strut'][1] * .45; clips = dict(walk=(L, hp)); clips['back'] = W['back'][:2]; clips['side'] = W['side'][:2]; clips['run'] = W['run'][:2] if 'run' in W else clips['walk']
    I = C['Neutral', 'ID']; n0 = 40; T_ = 720; f = 60; R = {n: g[n0:n0 + T_ + f][::6] for n, g in I['R'].items()}; Li = retarget(R, ref); qi = qs(Li); m = T_ // 6; w = np.linspace(0, 1, 10)[:, None, None]; tail = qi[m:m + 10]; tail = tail * np.sign((tail * qi[:10]).sum(-1, keepdims=True)); qi = np.vstack([tail * (1 - w) + qi[:10] * w, qi[10:m]]); qi /= np.linalg.norm(qi, axis=-1, keepdims=True); hi = I['P']['Hips'][n0:n0 + T_ + f:6] * k; hi = hi - hi.mean(0); hi = np.vstack([hi[m:m + 10] * (1 - w[..., 0]) + hi[:10] * w[..., 0], hi[10:m]])
    Q = {n: qs(a) for n, (a, _) in clips.items()}; hips = {n: h for n, (_, h) in clips.items()}; Q['idle'] = qi; hips['idle'] = hi
    # the foot: flight and roll, both sides averaged
    def foot(c):
        rf = {s: ref[s + 'Ankle'] for s in ('Left', 'Right')}; o = []; v = np.hypot(*c['v'][:2]); d = c['duty']; 
        for s, sh in (('Left', 0), ('Right', NPH // 2)):
            g = np.roll(c['R'][s + 'Ankle'], -sh, 0) @ rf[s].T; p = np.roll(c['P'][s + 'Ankle'], -sh, 0); pitch = np.arctan2(-g[:, 2, 0], np.hypot(g[:, 0, 0], g[:, 1, 0])); u = np.arange(NPH) / NPH; dr = c['v'][:2] / v; x = p[:, :2] @ dr + v * c['T'] * u; o.append((x, p[:, 2] - p[:, 2].min(), pitch))
        x, z, pi = [np.mean([a[i] for a in o], 0) for i in range(3)]; u = np.arange(NPH) / NPH; ext = lambda a, add=0: np.r_[a, a[:8] + add]; ue = np.r_[u, 1 + u[:8]]; s = np.linspace(0, 1, 17); us = d + (1 - d) * s; X = np.interp(us, ue, ext(x, v * c['T'])); X = (X - X[0]) / (X[-1] - X[0]); Z = np.interp(us, ue, ext(z)); Pp = np.interp(us, ue, ext(pi)); st = np.interp(d * s, u, pi); return dict(p=X, z=Z, pitch=Pp, stance=st)
    F = {n: foot(W[n][2]) for n in W}
    for n, a in F.items(): print(n, 'p', a['p'][::4].round(2), 'z', a['z'][::4].round(3), 'pitch', np.degrees(a['pitch'][::4]).round(0), 'stance', np.degrees(a['stance'][::4]).round(0))
    for n in Q: e = Ro.from_quat(Q[n][:, UP.index('upperarm01.L')]).as_matrix(); a = e @ u_(H('lowerarm01.L') - H('upperarm01.L')); print(n, Q[n].shape, 'arm.L fwd/out/down', a.mean(0).round(2), np.ptp(a[:, 0]).round(2), 'hips', np.ptp(hips[n], 0).round(3), 'roll/pitch/yaw pelvis', np.degrees(np.ptp(Ro.from_quat(Q[n][:, 0]).as_euler('xyz'), 0)).round(1))
    pickle.dump(dict(UP=UP, Q=Q, hips=hips, foot=F), open('../motion.pkl', 'wb'))
