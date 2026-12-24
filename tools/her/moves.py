"""100STYLE takes -> a searchable library of her own poses: root path, hips, upper body, feet, contacts, 30 a second. moves.py OUT.bin"""
import sys, json, struct, numpy as np; from motion import *; from mocap import *
K = .918; HZ = 60                       # her legs against the performer's, frames a second in the takes
TAKES = [('Neutral', 'FW', 1), ('Neutral', 'TR1', 1), ('Proud', 'FW', 1), ('Proud', 'TR1', 1), ('StartStop', 'FW', .36), ('CrowdAvoidance', 'FW', 1), ('Rushed', 'FW', 1), ('Rushed', 'TR1', .6), ('Neutral', 'FR', 1), ('Proud', 'FR', .7), ('Neutral', 'ID', 1)]
def path(st, mv):
    for d in ('../mocap/', '../mocap2/'):
        if os.path.exists(f'{d}{st}_{mv}.bvh'): return f'{d}{st}_{mv}.bvh'
def load(st, mv, part=1): a, b = int(CUT[st][mv + '_START']), int(CUT[st][mv + '_STOP']); return bvh(path(st, mv), a, a + int((b - a) * part))
def pw(q, w): return Ro.from_rotvec(Ro.from_matrix(q).as_rotvec() * np.asarray(w)[:, None]).as_matrix()
def phase(P, T, thr):
    """left strike 0, right strike .5; None where the feet tell no story"""
    L0, _ = strikes(P, 'Left', thr); R0, _ = strikes(P, 'Right', thr); e = sorted([(i, 0) for i in L0] + [(i, 1) for i in R0]); ph = np.zeros(T); ok = np.zeros(T)
    for (i, a), (j, b) in zip(e[:-1], e[1:]):
        if a != b and 16 < j - i < 60: ph[i:j] = a * .5 + .5 * np.arange(j - i) / (j - i); ok[i:j] = 1
    return ph % 1, gf(ok, 6)
def contact(P, s, thr):
    a, t = P[s + 'Ankle'], P[s + 'Toe']; v = lambda p: np.linalg.norm(np.gradient(gf(p, 1.5, axis=0), axis=0), axis=1) * HZ; on = (np.minimum(v(a), v(t)) < thr) & (np.minimum(a[:, 2] - .135, t[:, 2] - .035) < .035); on = np.convolve(on, np.ones(5) / 5, 'same') > .5; return on & np.r_[on[2:], False, False]   # let go a touch early: the last moment is only the toe leaving
if __name__ == '__main__':
    ID0 = load('Neutral', 'ID'); ref = {n: mean_rot(ID0[1][n][::10]) for n in ID0[0]}; idn = {n: mean_rot(R[::30]) for n, R in retarget({k: v - 0 for k, v in ID0[1].items()}, ref).items()}
    MT = pickle.load(open('../motion.pkl', 'rb')); tgt = {n: Ro.from_quat(MT['Q']['walk'][:, i]) for i, n in enumerate(UP)}; own = {}
    z0 = {}; out, meta, at = [], [], 0
    for st, mv, part in TAKES:
        names, G, P, off = load(st, mv, part); T = len(P['Hips']); run = mv == 'FR'; thr = 1.2 if run else .45
        y = gf(yaw_of(G['Hips']), 14); xy = gf(P['Hips'][:, :2], 9, axis=0); Rm = Rz(-y); v = np.gradient(gf(xy, 5, axis=0), axis=0) * HZ; sp = np.linalg.norm(v, axis=1); fw = (v[:, 0] * np.cos(y) + v[:, 1] * np.sin(y)) / np.maximum(sp, .05)
        L = retarget({n: Rm @ g for n, g in G.items()}, ref)
        if st not in z0:
            a = load(st, 'ID') if path(st, 'ID') else ID0; z0[st] = [np.percentile(a[2][s + 'Ankle'][:, 2], 50) for s in ('Left', 'Right')]; ya = yaw_of(a[1]['Hips']); LI = retarget({n: Rz(-ya) @ g for n, g in a[1].items()}, ref); own[st] = {n: mean_rot(R[::30]) for n, R in LI.items()}
        # one way of walking out of several: each take's average stride is swapped for hers, what is left is turning, leaning and chance
        if not run and mv != 'ID':
            ph, w = phase(P, T, thr); w = w * np.clip((sp - .22) / .33, 0, 1); w = gf(w, 8); good = (w > .85 * np.percentile(w, 95)) & (fw > .85); b = np.floor(ph * 24).astype(int) % 24
            for n in UP:
                lv, R = L[n], Ro.from_matrix(L[n]); av = [R[good & (b == k)].mean() if (good & (b == k)).sum() > 8 else R[good].mean() for k in range(24)]; av = Ro.concatenate(av); d = Ro.concatenate([Ro.from_matrix(np.stack([(av[(k + j) % 24].inv() * tgt[n][int(((k + j + .5) % 24) * 2) % 48]).as_matrix() for j in (-1, 0, 1)])).mean() for k in range(24)]); x = ph * 24 - .5; i = np.floor(x).astype(int); f = x - i
                da, db = d[i % 24], d[(i + 1) % 24]; dd = (da * Ro.from_rotvec((da.inv() * db).as_rotvec() * f[:, None])).as_matrix(); still = Ro.from_matrix(own[st][n].T @ idn[n]).as_rotvec(); L[n] = lv @ pw(dd, w) @ Ro.from_rotvec(still[None] * (1 - np.clip(sp / .5, 0, 1) if st != 'Neutral' else np.zeros(T))[:, None]).as_matrix()
        q = np.stack([Ro.from_matrix(L[n]).as_quat() for n in UP], 1); s = np.ones_like(q[:, :, :1]); s[1:] = np.cumprod(np.where((q[1:] * q[:-1]).sum(-1, keepdims=True) < 0, -1, 1), 0); q = gf(q * s, 1.2, axis=0); q /= np.linalg.norm(q, axis=-1, keepdims=True); q *= np.where(q[..., 3:] < 0, -1, 1)
        hj = (P['LeftHip'] + P['RightHip']) / 2; loc = lambda p: np.einsum('tij,tj->ti', Rm, np.c_[p[:, :2] - xy, p[:, 2]]); h = loc(hj); zf = np.mean(z0[st]); H = np.c_[h[:, 0] * K, h[:, 1] * K, .150 + (h[:, 2] - zf) * K - .004]; F = []
        for s_, sg, i in (('Left', 1, 0), ('Right', -1, 1)):
            a = loc(P[s_ + 'Ankle']); g = Rm @ G[s_ + 'Ankle'] @ ref[s_ + 'Ankle'].T; yw = np.unwrap(np.arctan2(g[:, 1, 0], g[:, 0, 0])); pt = np.arctan2(-g[:, 2, 0], np.hypot(g[:, 0, 0], g[:, 1, 0])); c = contact(P, s_, thr); cs = gf(c.astype(float), 2.5)
            pt = np.where(pt < 0, pt * .8, .95 * np.tanh(pt / .95)); ax, ay, az = a[:, 0] * K, a[:, 1] * K * .80, .150 + (a[:, 2] - z0[st][i]) * K; yw = yw + sg * .09
            cp, sn = np.cos(pt), np.sin(pt); px = np.where(pt >= 0, .078, -.062); pz = np.where(pt >= 0, .010, 0); AX = -px; AZ = .150 - pz; dx = px + AX * cp + AZ * sn; dz = pz - AX * sn + AZ * cp   # as Her.ankle() puts the ankle over the point it rolls on
            lift = np.maximum(0, az - dz) * (1 - cs); F.append(np.c_[ax - np.cos(yw) * dx, ay - np.sin(yw) * dx, lift, yw, pt, c])
        keep = ((fw > .55) | (sp < .30)); keep = np.convolve(keep, np.ones(9) / 9, 'same') > .6
        if run: keep &= sp > .5
        rec = np.c_[xy * K, y, H, *[f[:, :5] for f in F]]; rec = gf(rec, 1., axis=0); D = np.arange(0, T - 1, 2); out.append((rec[D], q[D], F[0][D, 5].astype(int) | F[1][D, 5].astype(int) << 1 | keep[D].astype(int) << 2 | (int(run) << 3))); meta.append([st + mv, at, len(D)]); at += len(D)
        lf = [f[:, 2] for f in F]; print(st, mv, len(D), 'keep', keep.mean().round(2), 'speed', (np.percentile(sp, [5, 50, 95]) * K).round(2), 'contact', [f[:, 5].mean().round(2) for f in F], 'lift max', [np.percentile(a, 98).round(3) for a in lf], 'hipz', np.percentile(H[:, 2], [2, 50, 98]).round(3), 'foot y', [np.median(f[:, 1]).round(3) for f in F], 'arm out', np.degrees(np.arccos(np.clip((Ro.from_matrix(np.einsum('tij,tjk,tkl,tlm,tmn,tno->tio', *[L[n] for n in ('spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'clavicle.L')]) @ L['upperarm01.L']).as_matrix() @ u_(H_('lowerarm01.L') - H_('upperarm01.L')))[:, 2] * -1, -1, 1))).mean().round(1) if 0 else '')
    rec = np.concatenate([o[0] for o in out]); q = np.concatenate([o[1] for o in out]); fl = np.concatenate([o[2] for o in out]).astype(np.uint8); yw = rec[:, 2].copy(); rec[:, 2] = 0; S = np.abs(rec).max(0) + 1e-6; n = len(rec)
    J = json.dumps(dict(n=n, up=UP, takes=meta, s=[round(float(a), 6) for a in S])).encode(); J += b' ' * (-(len(J) + 4) % 4); body = b''.join([np.float32(yw).tobytes(), np.round(rec / S * 32767).astype(np.int16).tobytes(), np.round(q[..., :3] * 32767).astype(np.int16).tobytes(), fl.tobytes()]); open(sys.argv[1], 'wb').write(struct.pack('<I', len(J)) + J + body); print(n, 'frames', len(body) / 1e6, 'MB')
