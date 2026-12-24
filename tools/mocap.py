"""Motion capture -> compact runtime library.  mocap.py <data dir> <out.txt> | mocap.py <data dir> look <clip…>
Sources: 100STYLE (Mason et al. 2022, CC BY 4.0) for locomotion, CMU Graphics Lab Motion Capture Database for everyday actions.
Every bone is stored as a rotation from a shared T-pose (arms out, palms down, soles flat), so any body can play any clip."""
import sys, os, re, json, struct, gzip, base64, csv, numpy as np
from scipy.ndimage import gaussian_filter1d
BONES = 'pelvis spine_01 spine_02 spine_03 neck_01 head clavicle_l upperarm_l lowerarm_l hand_l clavicle_r upperarm_r lowerarm_r hand_r thigh_l calf_l foot_l ball_l thigh_r calf_r foot_r ball_r'.split()
PAR = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20]
S100 = 'Hips Chest Chest3 Chest4 Neck Head LeftCollar LeftShoulder LeftElbow LeftWrist RightCollar RightShoulder RightElbow RightWrist LeftHip LeftKnee LeftAnkle LeftToe RightHip RightKnee RightAnkle RightToe'.split()
CMU = 'Hips LowerBack Spine Spine1 Neck1 Head LeftShoulder LeftArm LeftForeArm LeftHand RightShoulder RightArm RightForeArm RightHand LeftUpLeg LeftLeg LeftFoot LeftToeBase RightUpLeg RightLeg RightFoot RightToeBase'.split()
CAN = np.array([[0, 1, 0]] * 6 + [[1, 0, 0]] * 4 + [[-1, 0, 0]] * 4 + [[0, -1, 0], [0, -1, 0], [0, 0, 1], [0, 0, 1]] * 2, float)
# ---- quaternions, xyzw
def qm(a, b):
    ax, ay, az, aw = np.moveaxis(a, -1, 0); bx, by, bz, bw = np.moveaxis(b, -1, 0); return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)
qc = lambda q: q * [-1, -1, -1, 1]
def qr(q, v): t = 2 * np.cross(q[..., :3], v); return v + q[..., 3:] * t + np.cross(q[..., :3], t)
def qft(a, b):
    a, b = np.broadcast_arrays(np.asarray(a, float), np.asarray(b, float)); a = a / np.linalg.norm(a, axis=-1, keepdims=True); b = b / np.linalg.norm(b, axis=-1, keepdims=True); q = np.concatenate([np.cross(a, b), 1 + (a * b).sum(-1, keepdims=True)], -1); return q / np.maximum(np.linalg.norm(q, axis=-1, keepdims=True), 1e-9)
def qax(ax, t): t = np.asarray(t) / 2; o = np.zeros(t.shape + (4,)); o[..., 'xyz'.index(ax)] = np.sin(t); o[..., 3] = np.cos(t); return o
def cont(q):
    q = q.copy(); d = (q[1:] * q[:-1]).sum(-1); s = np.cumprod(np.where(d < 0, -1, 1), 0); q[1:] *= s[..., None]; return q
def smoothq(q, s): q = gaussian_filter1d(cont(q), s, axis=0); return q / np.linalg.norm(q, axis=-1, keepdims=True)

# how much each part is smoothed, in seconds (one sigma, zero phase). People have almost no power above 6 Hz; what is left there is marker noise
SM = dict(walk=(.024, .018, .030), act=(.036, .030, .034), still=(.080, .080, .070))         # trunk and head, legs, arms
def bvh(p):
    L = open(p).read().split('MOTION'); N, P, O, C, st = [], [], [], [], []; skip = False
    for l in L[0].splitlines():
        a = l.split()
        if not a: continue
        if a[0] in ('ROOT', 'JOINT'): N.append(a[1]); P.append(st[-1] if st else -1)
        elif a[0] == 'End': N.append('end'); P.append(st[-1])
        elif a[0] == '{': st.append(len(N) - 1)
        elif a[0] == '}': st.pop()
        elif a[0] == 'OFFSET': O.append([float(x) for x in a[1:4]])
        elif a[0] == 'CHANNELS': C.append((len(N) - 1, a[2:]))
    m = L[1].split('\n', 3); ft = float(m[2].split()[-1]); D = np.array(m[3].split(), np.float32) if len(m) > 3 else None; nc = sum(len(c) for _, c in C); return N, P, np.array(O), C, ft, D.reshape(-1, nc)
def load(p, src, a=0, b=None, sm='walk'):
    """-> root xz (leg lengths), pelvis height, 22 T-pose-relative global rotations, at 30 fps; positions of ankle/toe for contacts"""
    N, P, O, C, ft, D = bvh(p); D = D[a:b]; fps = 1 / ft; st = round(fps / 30); n = len(D); G = {}; pos = {}; k = 0; ch = {}
    for j, c in C: ch[j] = (k, c); k += len(c)
    for j in range(len(N)):
        q = np.tile([0., 0, 0, 1], (n, 1)); t = np.tile(O[j], (n, 1))
        if j in ch:
            k, c = ch[j]
            for i, x in enumerate(c):
                if x.endswith('rotation'): q = qm(q, qax(x[0].lower(), np.radians(D[:, k + i])))
                else: t[:, 'XYZ'.index(x[0])] = D[:, k + i] + (O[j]['XYZ'.index(x[0])] if P[j] >= 0 else 0)
        if P[j] >= 0: q, t = qm(G[P[j]], q), pos[P[j]] + qr(G[P[j]], t)
        G[j], pos[j] = q, t
    M = [N.index(x) for x in (S100 if src == 's' else CMU)]; kid = {m: next((i for i in range(m + 1, len(N)) if P[i] == m and np.linalg.norm(O[i]) > .01), None) for m in M}; leg = sum(np.linalg.norm(O[N.index(x)]) for x in (('LeftKnee', 'LeftAnkle') if src == 's' else ('LeftLeg', 'LeftFoot'))); W = np.zeros((n, 22, 4)); X = np.zeros((n, 22, 3))
    for i, m in enumerate(M):
        r = np.array(O[kid[m]] if kid[m] is not None else CAN[i]); r = r if BONES[i] not in ('pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head') and 'clav' not in BONES[i] else CAN[i]; X[:, i] = pos[m] / leg; W[:, i] = G[m] if BONES[i][:4] in ('foot', 'ball') else qm(G[m], np.broadcast_to(qft(CAN[i], r), (n, 4)))
    # soles: whatever orientation the foot has while planted is flat
    fl = np.percentile(np.minimum(X[:, 17, 1], X[:, 21, 1]), 8); X[..., 1] -= fl
    for f, t in ((16, 17), (20, 21)):
        v = np.linalg.norm(np.gradient(X[:, t], axis=0), axis=1) * fps; v2 = np.linalg.norm(np.gradient(X[:, f], axis=0), axis=1) * fps; pl = (v < .12) & (v2 < .12) & (X[:, t, 1] < np.percentile(X[:, t, 1], 40) + .02); pl = pl if pl.sum() > 20 else np.argsort(v + v2)[:max(20, n // 10)]
        for i in (f, t):
            u = qr(qc(W[pl, i]), np.array([0, 1., 0])).mean(0); c = qft([0, 1., 0], u)
            if i == f: fw = qr(W[pl, i], qr(c, np.array([0, 0, 1.])))                  # keep natural toe-out
            W[:, i] = qm(W[:, i], np.broadcast_to(c, (n, 4)))
    t, l, m = (x * fps for x in SM[sm]); k = [l if i >= 14 else m if i >= 6 else t for i in range(22)]; W = np.stack([smoothq(W[:, i], k[i]) for i in range(22)], 1); X = np.stack([gaussian_filter1d(X[:, i], k[i], axis=0) for i in range(22)], 1)
    return W[::st], X[::st]

def rooted(W, X, still=False):
    """split into a smooth ground path (x, z, heading) and a pose relative to it"""
    n = len(W); hip = X[:, 0].copy(); f = qr(W[:, 0], np.array([0, 0, 1.])) * .5 + qr(W[:, 3], np.array([0, 0, 1.])) * .5; f = gaussian_filter1d(f, 12 if still else 9, axis=0, mode='nearest'); yaw = np.unwrap(np.arctan2(f[:, 0], f[:, 2])); path = gaussian_filter1d(hip[:, [0, 2]], 20 if still else 7, axis=0, mode='nearest'); q = qax('y', -yaw); rel = hip.copy(); rel[:, [0, 2]] -= path; rel = qr(q, rel); return path, yaw, rel, qm(q[:, None], W)
def local(W):
    L = W.copy()
    for i in range(1, 22): L[:, i] = qm(qc(W[:, PAR[i]]), W[:, i])
    return np.stack([cont(L[:, i]) for i in range(22)], 1)
def ease_arms(L, W, X, k, tk=1.):
    """performers talk to the back row: bring their arms k of the way out from where the same person rests them"""
    lo = np.maximum(X[:, 9, 1], X[:, 13, 1]); I = lo <= np.quantile(lo, .06); L = L.copy()
    for b in range(1, 14):
        k_ = k; k = tk if b < 6 else k_
        if k == 1: k = k_; continue
        q = cont(L[:, b]); m = q[I].mean(0) if b > 5 else q.mean(0); m /= np.linalg.norm(m); d = qm(np.broadcast_to(m * [-1, -1, -1, 1], q.shape), q); d = d * np.where(d[:, 3:] < 0, -1, 1); a = np.arccos(np.clip(d[:, 3], -1, 1)); s = np.where(a > 1e-5, np.sin(a * k) / np.maximum(np.sin(a), 1e-9), k); L[:, b] = qm(np.broadcast_to(m, q.shape), np.concatenate([d[:, :3] * s[:, None], np.cos(a * k)[:, None]], 1)); k = k_
    return L
def despike(L, name, r=6, lim=(7., 9.), k_=2.4):
    """bridge the single-frame snaps (gimbal flips, swapped markers) left in some old captures"""
    L = L.copy(); n = len(L)
    for _ in range(4):
        w = np.stack([2 * np.arccos(np.clip(np.abs((L[1:, b] * L[:-1, b]).sum(-1)), 0, 1)) * 30 for b in range(22)], 1); hit = []
        for b in range(22):
            for k in np.where(w[:, b] > (lim[0] if b < 6 else lim[1]))[0]:
                near = np.r_[w[max(0, k - 5):max(0, k - 1), b], w[k + 2:k + 6, b]]
                if len(near) and w[k, b] > k_ * np.median(near) + 1: hit.append((k, b))
        if not hit: break
        for k0 in sorted({k // 6 * 6 for k, _ in hit}):
            H = [(k, b) for k, b in hit if k // 6 * 6 == k0]; k = int(np.mean([k for k, _ in H])); B = range(22) if any(b < 6 for _, b in H) else sorted({b for _, b in H}); i, j = max(0, k - r), min(n - 1, k + r + 1)
            for b in B:
                q0, q1 = L[i, b].copy(), L[j, b].copy(); q1 = -q1 if q0 @ q1 < 0 else q1; th = np.arccos(np.clip(q0 @ q1, -1, 1))
                for f in range(i + 1, j): t = (f - i) / (j - i); t = t * t * (3 - 2 * t); q = q0 * (1 - t) + q1 * t if th < 1e-3 else (q0 * np.sin((1 - t) * th) + q1 * np.sin(t * th)) / np.sin(th); L[f, b] = q / np.linalg.norm(q)
            print('  bridged', name, 'frame', k, 'joints', sorted({b for _, b in H}))
    return L
def contacts(X):
    o = []
    for a, t in ((16, 17), (20, 21)): v = np.linalg.norm(np.gradient(X[:, t], axis=0), axis=1) * 30; h = X[:, t, 1]; o.append(steady((v < .28) & (h < .09)))
    return np.stack(o, 1)
def steady(c, n=4):
    """no contact, and no gap in one, shorter than n frames"""
    c = c.copy()
    for want in (True, False):
        e = np.flatnonzero(np.diff(np.r_[0, (c == want).astype(int), 0])); 
        for a, b in e.reshape(-1, 2):
            if want is False and b - a < n and a > 0 and b < len(c): c[a:b] = True
            if want is True and b - a < n: c[a:b] = False
    return c

STY = os.environ.get('NPC', '.') + '/style/100STYLE'; CM = os.environ.get('NPC', '.') + '/cmu'
def cuts():
    p = f'{STY}/../Frame_Cuts.csv'; return {r['STYLE_NAME']: r for r in csv.DictReader(open(p))}
if __name__ == '__main__' and sys.argv[2] == 'look':
    np.set_printoptions(precision=2, suppress=True, linewidth=220)
    for c in sys.argv[3:]:
        W, X = load(f'{STY}/{c.split("_")[0]}/{c}.bvh', 's') if c[0].isalpha() else load(f'{CM}/{c}.bvh', 'c'); path, yaw, rel, R = rooted(W, X); v = np.linalg.norm(np.diff(path, axis=0), axis=1) * 30 * .9; w = np.diff(yaw) * 30; k = 45; m = len(v) // k * k
        print(c, len(W) / 30, 's  speed', v[:m].reshape(-1, k).mean(1).round(1).tolist(), '\n turn', w[:m].reshape(-1, k).mean(1).round(1).tolist(), '\n hip', rel[:m:k, 1].round(2).tolist(), 'yaw', np.round(np.degrees(yaw[:m:k * 2])).tolist())

# ---- the library.  Everyday walkers, each with their own starts, stops, curves and square corners: name -> (clip, from s, to s)
WALK = dict(a=[('91_29', .8, 17.6), ('91_31', 0, 16), ('91_34', .8, 17.8), ('91_62', 0, 15.2), ('91_01', .8, 22.2)], q=[('91_04', .6, 17.4), ('91_03', .8, 15.2)], b=[('104_19', .4, 7.5), ('104_22', .6, 15), ('104_27', 0, 20), ('104_36', 0, 19)],
            f=[('113_05', 0, 22), ('113_06', 0, 16.7), ('113_25', 0, 5.6), ('113_26', 0, 10.8)], c=[('15_01', 0, 45.8), ('15_09', 0, 42)], d=[('69_07', 0, 43.4), ('69_12', 0, 40), ('69_01', .2, 3.8), ('69_13', 0, 20)], e=[('38_04', 0, 71.6)])
# theatrical sets from 100STYLE that ordinary people do share: hands in pockets, worn out, on a call, a bad leg
LOCO = dict(Neutral='neutral', HandsInPockets='pocket', Depressed='tired', OnPhoneRight='call', LimpRight='limp')
STAND = 'Neutral LimpRight LimpLeft DragLeftLeg Proud Rushed DuckFoot ArmsBehindBack'.split()
TURNS = ['69_16', '69_17', '69_18', '69_19']
ACTS = [('111_28', 'stand', 'x', .2, 3.4), ('18_08', 'stand', 'x', 3.6, 9.4), ('77_02', 'stand', 'x', .4, 7.8),
        # clip, tag, style, from, to, how much of the performer's arm movement to keep
        ('18_08', 'talk', 'a', 8.6, 17, .5), ('19_08', 'talk', 'b', 1.6, 7.8, .42), ('19_08', 'talk', 'b2', 9.6, 16.4, .42), ('80_14', 'talk', 'c', .8, 12.2, .5), ('22_13', 'talk', 'e', .6, 6.4, .6), ('80_44', 'laugh', '', .4, 4.2, .55, .35),
        ('79_41', 'sip', '', 1.2, 8.6), ('79_80', 'palm', '', 1.4, 7.4), ('79_68', 'cold', '', 1.2, 8.8, .85), ('56_07', 'yawn', '', 1.2, 5.6), ('113_16', 'shrug', '', .4, 3.2, .8, .5),
        ('114_05', 'sit', 'lap', 2.4, 4.6), ('114_05', 'sit', 'cross', 7.6, 9.8), ('86_15', 'sit', 'thighs', 15.6, 24.4), ('13_05', 'sit', 'elbows', 17.2, 22.6), ('13_06', 'sit', 'chin', 29.6, 34.2),
        ('143_18', 'down', '', 0, 0, 1., .6), ('143_18', 'up', '', 0, 0), ('113_15', 'down', '', 0, 0, 1., .6), ('113_15', 'up', '', 0, 0), ('82_05', 'floor', '', 1.5, 18.2)]
LEGS = {'79_80': 'LimpRight', '79_41': 'Neutral', '80_14': 'Proud'}
HEADT = dict(stand=-5, shrug=-3, talk=2, laugh=0, sip=-4, palm=-24, cold=-14, yawn=0, eat=-10, sit=-8, down=-14, up=-10, floor=-6)
def nods(R, tgt):
    """captured heads sit at slightly different angles per performer: bring the median pitch to a sensible value"""
    f = qr(R[:, 5], np.array([0, 0, 1.])); p = np.degrees(np.arcsin(np.clip(f[:, 1], -1, 1))); d = np.radians(np.median(p) - tgt); R = R.copy()
    for i, k in ((5, .65), (4, .35)): R[:, i] = qm(R[:, i], np.broadcast_to(qax('x', np.array(d * (1. if i == 5 else .4))), (len(R), 4)))
    return R
def marks(h, which):
    s = np.percentile(h, 92); lo = h.min(); d = int(np.argmin(h > (s + lo) / 2)); n = len(h); a = d
    while a > 0 and h[a] < s - .012: a -= 1
    b = d
    while b < n - 1 and h[b] > lo + .035: b += 1
    e = b
    while e < n - 1 and h[e] < lo + .05: e += 1
    f = e
    while f < n - 1 and h[f] < s - .015: f += 1
    return (max(0, a - 6), min(b + 8, e)) if which == 'down' else (max(b, e - 6), min(n - 1, f + 8))
if __name__ == '__main__' and sys.argv[2] == 'pack':
    clips, blobs, C = [], [], cuts()
    def emit(n, tag, sty, W, X, a, b, still, tgt=None, fix=False, arms=1., trunk=1., legs=None):
        path, yaw, rel, R = rooted(W, X, still); R = nods(R[a:b], tgt) if tgt is not None else R[a:b]; path, yaw, rel = path[a:b] - (path[a:b].min(0) + path[a:b].max(0)) / 2, yaw[a:b], rel[a:b]; L = local(R); L = despike(L, n) if still else despike(L, n, 2, (9., 17.), 3.) if fix else L; L = ease_arms(L, W[a:b], X[a:b], arms, trunk) if arms < 1 or trunk < 1 else L; c = contacts(X)[a:b]
        if legs:                                                                            # a gesture made in an odd stance: keep it from the waist up, on somebody's ordinary one
            r_ = C[legs]; Wq, Xq = load(f'{STY}/{legs}/{legs}_ID.bvh', 's', sm='still'); o = (int(r_['ID_START']) + int(r_['ID_STOP'])) // 4 - (b - a) // 2; _, _, r2, R2 = rooted(Wq, Xq, True); K = local(R2[o:o + b - a]); L = L.copy(); L[:, [0, *range(14, 22)]] = K[:, [0, *range(14, 22)]]; rel = r2[o:o + b - a]; path = path * 0; yaw = yaw * 0; c = c * 0 + 1
        L = L * np.where(L[..., 3:] < 0, -1, 1); N = b - a; assert np.abs(path).max() < 5.4, (n, np.abs(path).max())
        I = np.concatenate([np.round(L[..., :3] * 8191).reshape(N, 66), np.round(rel * 8000), np.round(path * 6000), np.round(((yaw + np.pi) % (2 * np.pi) - np.pi)[:, None] * 10000)], 1).astype(np.int16); D = np.diff(np.vstack([np.zeros((1, I.shape[1]), np.int16), I]).astype(np.int32), axis=0).astype(np.int16).T; u = D.astype(np.uint16); z = ((D.astype(np.int32) << 1) ^ (D.astype(np.int32) >> 15)).astype(np.uint16)
        blobs.append((z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes() + (c[:, 0] + 2 * c[:, 1]).astype(np.uint8).tobytes()); clips.append(dict(n=n, t=tag, s=sty, f=int(N))); print(n, tag, sty, round(N / 30, 1), 's hip', rel[:, 1].min().round(2), rel[:, 1].max().round(2), 'contact', c.mean().round(2))
    for s, k in LOCO.items():
        r = C[s]; W, X = load(f'{STY}/{s}/{s}_FW.bvh', 's'); a, b = int(r['FW_START']) // 2, int(r['FW_STOP']) // 2; p, y, _, _ = rooted(W, X); w = np.abs(np.gradient(y) * 30) < .3; ln = min(b - a, 30 * (62 if k == 'neutral' else 44)); q = np.convolve(w[a:b], np.ones(ln), 'valid'); o = a + int(np.argmax(q)); emit(s, 'walk', k, W, X, o, o + ln, False)
        W, X = load(f'{STY}/{s}/{s}_ID.bvh', 's'); a, b = int(r['ID_START']) // 2, int(r['ID_STOP']) // 2; arm = np.abs(qr(W[:, 7], np.array([1., 0, 0]))[:, 1]); lo = next(i for i in range(a, 0, -1) if arm[i] < .35 or i < 30); hi = next((i for i in range(b, len(W)) if arm[i] < .35), len(W) - 4); lo, hi = lo + 12, hi - 12; p, _, _, _ = rooted(W, X); sp = np.linalg.norm(np.gradient(gaussian_filter1d(p, 4, axis=0), axis=0), axis=1) * 30; mid = min(b, a + 30 * 14); q = next((i for i in range(a, lo, -1) if sp[i] > .30), a); g_ = next((i for i in range(b, hi) if sp[i] > .30), b)
        for fn in ('FW', 'ID'):                                                             # the performers step off from a stand at the head of each file and pull up at its tail
            W2, X2 = load(f'{STY}/{s}/{s}_{fn}.bvh', 's'); p2 = rooted(W2, X2)[0]; v2 = np.linalg.norm(np.gradient(gaussian_filter1d(p2, 4, axis=0), axis=0), axis=1) * 30; bad = np.where(np.abs(qr(W2[:, 7], np.array([1., 0, 0]))[:, 1]) < .62)[0]; n2 = len(W2); e0 = next((i for i in bad if i > 8), n2); e1 = next((i for i in bad[::-1] if i < n2 - 8), 0)
            i0 = 4 if 4 not in bad else 10; i1 = min(e0 - 5, 84)
            if i1 - i0 > 40 and v2[i0:i1].max() > .7 and v2[i0 + 2] < .35: emit(s, 'start', k, W2, X2, i0, i1, False)
            j0 = max(e1 + 8, n2 - 150); j1 = n2 - 3; q = next((i for i in range(j1 - 1, j0, -1) if v2[i] > .12), j0)
            if q - j0 > 40 and v2[j0:q].max() > .7: emit(s, 'stop', k, W2, X2, max(j0, q - 75), min(j1, q + 40), False)
        if k in ('call', 'tired', 'pocket'): W, X = load(f'{STY}/{s}/{s}_ID.bvh', 's', sm='still'); emit(s, 'idle', k, W, X, a + 10, min(mid, a + 370), True)
    for s in STAND + ['ArmsFolded']:
        r = C[s]; W, X = load(f'{STY}/{s}/{s}_ID.bvh', 's', sm='still'); a, b = int(r['ID_START']) // 2 + 14, int(r['ID_STOP']) // 2 - 10; p = rooted(W, X, True)[0]; sp = np.linalg.norm(np.gradient(p, axis=0), axis=1) * 30; n = min(b - a, 330); q = np.convolve(sp[a:b], np.ones(n), 'valid'); o = a + int(np.argmin(q)); emit(s, 'stand' if s != 'ArmsFolded' else 'idle', 'folded' if s == 'ArmsFolded' else s, W, X, o, o + n, True)
    for k, L_ in WALK.items():
        for c, a, b in L_: W, X = load(f'{CM}/{c}.bvh', 'c', a=3); emit(c, 'walk', k, W, X, int(a * 30), min(int(b * 30), len(W) - 2), False, -5, True)
    for c in TURNS:                                                                         # a quarter turn at a time, from rest to rest
        W, X = load(f'{CM}/{c}.bvh', 'c', a=3); w = np.abs(gaussian_filter1d(np.gradient(rooted(W, X)[1]) * 30, 4)); y = rooted(W, X)[1]; ct = contacts(X).all(1); n = len(w); cut = [0] + [i for i in range(8, n - 8) if w[i] == w[i - 7:i + 8].min() and ct[i]] + [n - 3]
        for a, b in zip(cut, cut[1:]):
            t = np.degrees(y[b] - y[a])
            if 45 < abs(t) < 140 and 24 < b - a < 90: emit(c, 'turn', 'L' if t > 0 else 'R', W, X, a, b, False, -5, True); print('   turn', round(t), 'rates', w[a].round(2), w[b].round(2))
    for c, tag, sty, a, b, *arms in ACTS:
        st = tag not in ('down', 'up'); W, X = load(f'{CM}/{c}.bvh', 'c', a=3, sm='still' if tag in ('stand', 'sit', 'floor') else 'act')
        if not st: a, b = marks(rooted(W, X)[2][:, 1], tag)
        else: a, b = int(a * 30), min(int(b * 30), len(W) - 2)
        emit(c, tag, sty, W, X, a, b, True, HEADT[tag], arms=arms[0] if arms else 1., trunk=arms[1] if len(arms) > 1 else 1., legs=LEGS.get(c))
    J = json.dumps(dict(bones=BONES, par=PAR, clips=clips)).encode(); J += b' ' * (-(len(J) + 4) % 4); raw = struct.pack('<I', len(J)) + J + b''.join(blobs); z = base64.b64encode(gzip.compress(raw, 9)); open(sys.argv[3], 'wb').write(z); print('frames', sum(c['f'] for c in clips), 'raw KB', len(raw) // 1024, 'file KB', len(z) // 1024)
