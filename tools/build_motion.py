"""Bakes real human motion capture onto the game rig and adds it to assets/char/anim.json.
Sources: CMU Graphics Lab Motion Capture Database (free for research and commercial projects; credit line in the game),
100STYLE by Ian Mason et al. (CC BY 4.0). Loops are the average of every clean stride in several takes, time-aligned,
with the heading removed and left and right averaged half a stride apart, so what is left is how people really move.
usage: build_motion.py <cmu_dir> <100style_dir> <anim.json>"""
import json, sys, os, base64, numpy as np
from scipy.spatial.transform import Rotation as R, Slerp
from scipy.ndimage import gaussian_filter1d as gf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bvh import load, cycles
CMU, STY, OUT = sys.argv[1:4]; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B = json.load(open(ROOT + '/assets/char/girl.json'))['bones']; nm = [b['n'] for b in B]; H = {b['n']: np.array(b['h'], float) for b in B}; NB = len(B)
LEG = np.linalg.norm(H['thighL'] - H['shinL']) + np.linalg.norm(H['shinL'] - H['footL']); FPS = 30
def between(a, b):
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); c = np.cross(a, b); return R.from_rotvec(c / (np.linalg.norm(c) + 1e-12) * np.arccos(np.clip(a @ b, -1, 1)))
def curl(s, a): m = 1 if s == 'L' else -1; return R.from_euler('z', 45 * m, degrees=True) * R.from_euler('z', -a * m, degrees=True) * R.from_euler('z', -45 * m, degrees=True)
def bake(m, i, j, fist=28, hands=.35):
    """local rotations and hip offset for frames i..j-1; the body faces +z, travel removed"""
    P, G, Z = m['P'], m['G'], m['Z']; n = j - i; C = {}
    for s in 'LR':
        for a, b in (('uarm', 'farm'), ('farm', 'hand'), ('thigh', 'shin'), ('shin', 'foot'), ('foot', 'toe')): C[a + s] = between(H[b + s] - H[a + s], Z[b + s] - Z[a + s])
        # a planted shoe lies flat: take out the angle the actor's shoe or markers add
        if 'flat' + s not in m:
            t = P['toe' + s]; v = np.linalg.norm(np.gradient(gf(t, .02 / m['dt'], axis=0), m['dt'], axis=0), axis=1); f = (G['foot' + s] * C['foot' + s]).apply([0, 0, 1]); pit = np.degrees(np.arctan2(-f[:, 1], np.hypot(f[:, 0], f[:, 2]))); a = np.linalg.norm(np.gradient(gf(P['foot' + s], .02 / m['dt'], axis=0), m['dt'], axis=0), axis=1); e = v + a; ok = (e <= np.percentile(e, 12)) & (P['foot' + s][:, 1] < np.percentile(P['foot' + s][:, 1], 45)); m['flat' + s] = float(np.median(pit[ok])) if ok.any() else 0
        C['foot' + s] = C['foot' + s] * R.from_euler('x', -m['flat' + s], degrees=True)
        C['hand' + s] = C['farm' + s]; C['clav' + s] = R.identity(); C['toe' + s] = C['foot' + s]
    hp = P['hips'][i:j]; d = np.array(m.get('head') or [0, 0, 0], float)
    if not d.any():
        f = G['hips'][i:j].apply([0, 0, 1]); d = f.mean(0); w = hp[-1] - hp[0]
        if np.hypot(w[0], w[2]) > .5 and not m.get('face'): d = w
    yaw = np.arctan2(d[0], d[2]); Y = R.from_euler('y', -yaw); g = {}; Q = np.zeros((n, NB, 4)); fl = np.percentile(np.minimum(P['toeL'][:, 1], P['toeR'][:, 1]), 4)
    for k, b in enumerate(B):
        a = b['n']; par = g[b['p']] if b['p'] >= 0 else None
        if a in G or a in ('handL', 'handR'):
            g[k] = Y * G[a][i:j] * C.get(a, R.identity())
            if a.startswith('hand'): g[k] = Slerp([0, 1], R.concatenate([R.identity(), R.identity()]))([0] * n) * par * R.from_rotvec((par.inv() * g[k]).as_rotvec() * hands)
            if a.startswith('toe'): g[k] = par * R.from_rotvec((par.inv() * g[k]).as_rotvec() * [.8, 0, 0])
        elif a.startswith('fng'): g[k] = par * curl(a[-1], fist)
        else: g[k] = par
        q = (g[k] if par is None else par.inv() * g[k]).as_quat()
        for f in range(1, n):
            if q[f] @ q[f - 1] < 0: q[f] *= -1
        Q[:, k] = q
    leg = np.linalg.norm(Z['thighL'] - Z['shinL']) + np.linalg.norm(Z['shinL'] - Z['footL']); K = LEG / leg; mid = (P['thighL'][i:j] + P['thighR'][i:j]) / 2; pel = Y.apply(mid - hp)
    # hip height: legs as bent as the actor's; ankles sit at their own rest height
    an = np.percentile(np.minimum(P['footL'][:, 1], P['footR'][:, 1]), 6); y = (mid[:, 1] - an) * K + H['footL'][1]; h = np.stack([0 * y, y, 0 * y], 1); root = Y.apply(hp - hp[0]) * K
    off = g[0].apply((H['thighL'] + H['thighR']) / 2 - H['hips']); h = h - off - np.array([0, H['hips'][1], 0]); h[:, 0] = root[:, 0]; h[:, 2] = root[:, 2]; return Q, h, K
MIR = [nm.index(x[:-1] + 'R') if x.endswith('L') else nm.index(x[:-1] + 'L') if x.endswith('R') else i for i, x in enumerate(nm)]
def mirror(Q, h): q = Q[:, MIR].copy(); q[..., 1] *= -1; q[..., 2] *= -1; h = h.copy(); h[:, 0] *= -1; return q, h
def rs(Q, h, N):
    n = len(Q); t = np.linspace(0, n - 1, N); a = np.floor(t).astype(int).clip(0, n - 2); w = (t - a)[:, None]; q = Q[a] * (1 - w[..., None]) + Q[a + 1] * w[..., None]; return q / np.linalg.norm(q, axis=-1, keepdims=True), h[a] * (1 - w) + h[a + 1] * w
def loop(name, takes, T=None, sym=True, N=49, vr=(0, 99), **kw):
    acc = []; hs = []; sp = []; Ts = []; sl = []
    for t in takes:
        m = load(t); pk, _, _, _ = cycles(m); dt = m['dt']
        for s in 'LR':
            for i, j in zip(pk[s], pk[s][1:]):
                d = m['P']['hips'][j] - m['P']['hips'][i]; L = np.hypot(d[0], d[2]); tt = (j - i) * dt; v = L / tt; f0, f1 = [m['G']['hips'][k].apply([0, 0, 1]) for k in (i, j)]; turn = abs(np.degrees(np.arctan2(f0[0] * f1[2] - f0[2] * f1[0], f0[0] * f1[0] + f0[2] * f1[2])))
                if not .4 < tt < 1.9 or turn > kw.get('turn', 12) or not vr[0] < v < vr[1]: continue
                if kw.get('side'): # sidesteps: everything is turned into a step to her left
                    f = m['G']['hips'][i:j].apply([0, 0, 1]).mean(0); lat = d[0] * f[2] - d[2] * f[0]
                    if (lat > 0) != (s == 'L'): continue
                    m['face'] = True; m['head'] = None
                Q, h, K = bake(m, i, j + 1, kw.get('fist', 28)); h = h - np.linspace(0, 1, len(h))[:, None] * np.array([h[-1, 0] - h[0, 0], 0, h[-1, 2] - h[0, 2]]); h[:, 0] -= h[:, 0].mean(); h[:, 2] -= h[:, 2].mean()
                if s == 'R': Q, h = mirror(Q, h)
                q, h = rs(Q, h, N); acc.append(q); hs.append(h); sp.append(v * K); Ts.append(tt); sl.append(L * K)
    if not acc: print(name, 'NO CYCLES'); return
    A = np.array(acc); ref = A[0]; A *= np.sign((A * ref).sum(-1, keepdims=True) + 1e-12)
    # drop odd strides: keep those nearest the median
    med = np.median(A, 0); e = np.linalg.norm(A - med, axis=-1).mean((1, 2)); keep = np.argsort(e)[:max(1, int(len(e) * .8 + .5))]; q = A[keep].mean(0); h = np.array(hs)[keep].mean(0)
    if sym: # only right strides were mirrored, so a half-stride shift of the mirror image completes the symmetry
        q2, h2 = mirror(q[:-1], h[:-1]); k = (N - 1) // 2; q2 = np.roll(q2, k, 0); h2 = np.roll(h2, k, 0); q2 *= np.sign((q2 * q[:-1]).sum(-1, keepdims=True)); qq = (q[:-1] + q2) / 2; hh = (h[:-1] + h2) / 2
    else: qq, hh = q[:-1], h[:-1]
    # close the loop and smooth around it
    qq = gf(qq, .8, axis=0, mode='wrap'); hh = gf(hh, .8, axis=0, mode='wrap'); q = np.concatenate([qq, qq[:1]]); h = np.concatenate([hh, hh[:1]]); q /= np.linalg.norm(q, axis=-1, keepdims=True); put(name, q, h, T or float(np.median(Ts)), float(np.median(sp)), stride=float(np.median(sl)), k=len(keep))
clips = json.load(open(OUT))
def put(name, q, h, T, v=0, **kw):
    clips['clips'][name] = dict(t=round(T, 4), n=len(q), speed=round(v, 3), q=base64.b64encode(np.round(q * 32767).astype('<i2').tobytes()).decode(), h=base64.b64encode(h.astype('<f4').tobytes()).decode()); print(f'{name:12s} n {len(q):4d} t {T:.2f} v {v:.2f}', {k: round(x, 3) if isinstance(x, float) else x for k, x in kw.items()}, 'hipY %.3f..%.3f' % (h[:, 1].min(), h[:, 1].max()))
def shot(name, take, a, b, fist=28, still=False, hold=None, sm=1.2, mir=False):
    """one-shot from a take, seconds a..b, at 30 frames a second; keeps the travel in h unless still"""
    m = load(take); dt = m['dt']; i, j = int(a / dt), min(m['n'], int(b / dt)); m['face'] = hold
    if hold is not None: f = m['G']['hips'][int(hold / dt)].apply([0, 0, 1]); m['head'] = [f[0], 0, f[2]]
    Q, h, K = bake(m, i, j, fist); s = max(1, round(1 / FPS / dt)); Q = gf(Q, sm / 30 / dt * .5, axis=0); Q /= np.linalg.norm(Q, axis=-1, keepdims=True); Q, h = Q[::s], gf(h, sm / 30 / dt * .5, axis=0)[::s]
    if mir: Q, h = mirror(Q, h)
    if still: h[:, 0] -= h[:, 0].mean(); h[:, 2] -= h[:, 2].mean()
    put(name, Q, h, (len(Q) - 1) / FPS)
def still(name, take, a, b, fps=12, fist=26, x=1.0, hold=None):
    """a waiting loop: seconds a..b, its last x seconds melted into its first"""
    m = load(take); dt = m['dt']; f = m['G']['hips'][int((hold or a) / dt)].apply([0, 0, 1]); m['head'] = [f[0], 0, f[2]]; i, j = int(a / dt), min(m['n'], int(b / dt)); Q, h, K = bake(m, i, j, fist); Q = gf(Q, .06 / dt, axis=0); h = gf(h, .06 / dt, axis=0); h[:, 0] -= h[:, 0].mean(); h[:, 2] -= h[:, 2].mean(); k = int(x / dt); w = np.linspace(0, 1, k); w = w * w * (3 - 2 * w); e = Q[-k:]; e = e * np.sign((e * Q[:k]).sum(-1, keepdims=True)); Q[:k] = e * (1 - w)[:, None, None] + Q[:k] * w[:, None, None]; h[:k] = h[-k:] * (1 - w)[:, None] + h[:k] * w[:, None]; Q, h = Q[:-k], h[:-k]
    s = round(1 / fps / dt); n = len(Q) // s; Q, h = Q[:n * s:s], h[:n * s:s]; Q = np.concatenate([Q, Q[:1]]); h = np.concatenate([h, h[:1]]); Q /= np.linalg.norm(Q, axis=-1, keepdims=True)
    for f in range(1, len(Q)): Q[f] *= np.sign((Q[f] * Q[f - 1]).sum(-1, keepdims=True) + 1e-12)
    put(name, Q, h, n / fps)
def crawl(name, take, a, b, N=49):
    m = load(take); dt = m['dt']; i0, i1 = int(a / dt), int(b / dt); P = m['P']; d = P['hips'][i1] - P['hips'][i0]; u = np.array([d[0], 0, d[2]]) / np.hypot(d[0], d[2]); from scipy.signal import find_peaks
    x = gf(((P['shinL'] - P['hips']) * u).sum(1), .05 / dt)[i0:i1]; pk = find_peaks(x, distance=int(.7 / dt), prominence=.05)[0] + i0; print(name, 'cycles', len(pk) - 1, [round((q - p) * dt, 2) for p, q in zip(pk, pk[1:])]); A, H_, T, V = [], [], [], []; m['head'] = list(u)
    for i, j in zip(pk, pk[1:]):
        Q, h, K = bake(m, i, j + 1, 12, 1.0); tr = h[-1, 2] - h[0, 2]; h = h - np.linspace(0, 1, len(h))[:, None] * np.array([h[-1, 0] - h[0, 0], 0, tr]); h[:, 0] -= h[:, 0].mean(); h[:, 2] -= h[:, 2].mean(); q, h = rs(Q, h, N); A.append(q); H_.append(h); T.append((j - i) * dt); V.append(tr / T[-1])
    A = np.array(A); A *= np.sign((A * A[0]).sum(-1, keepdims=True) + 1e-12); q = A.mean(0)[:-1]; h = np.mean(H_, 0)[:-1]; q = gf(q, 1, axis=0, mode='wrap'); h = gf(h, 1, axis=0, mode='wrap'); q = np.concatenate([q, q[:1]]); h = np.concatenate([h, h[:1]]); q /= np.linalg.norm(q, axis=-1, keepdims=True); put(name, q, h, float(np.mean(T)), float(np.mean(V)))
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'motion_list.py')).read())
clips['nb'] = NB; json.dump(clips, open(OUT, 'w'), separators=(',', ':'))
