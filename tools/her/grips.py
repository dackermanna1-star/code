"""Her own hand takes over the grips the floating hands had: same contact points, her bones. Also a relaxed hand."""
import sys, pickle, numpy as np; sys.path.insert(0, '/home/user/code/tools')
from base import rest; from scipy.optimize import least_squares; from scipy.spatial.transform import Rotation as Ro
import hands as HD, extras as EX
cap = {}
def grab():
    log = []; op = HD.pose
    class Stub:      # carries the joints through the same frame change the mesh would get
        def __init__(s, T): s.T = T
    def pose(H, b, th): log.append((b, th)); return op(H, b, th, 0)
    HD.pose = pose; ob = EX.basis; Bs = []
    def bas(*a): B = ob(*a); Bs.append(B); return B
    EX.basis = bas; join = EX.join; EX.join = lambda l: (l[0] if len(l) == 2 else join(l)); H = None; ol = HD.load
    def load(p): cap['H'] = ol(p); return cap['H']
    HD.load = load; X = {}; import meshlib as ML; xf = ML.M.xf
    def xf2(s, R=None, t=(0, 0, 0), *a, **k): X.setdefault('l', []).append((np.array(R) if R is not None else None, np.array(t))); return xf(s, R, t, *a, **k)
    ML.M.xf = xf2; EX.held('../hands/package/dist/profiles/generic-hand/right.glb', None, np.random.default_rng(1)); ML.M.xf = xf; return log, X['l']
log, X = grab(); H = cap['H']; J = H['J']; names = ['hand_pen', 'hand_cig', 'hand_light', 'hand_phone']; X = X[-4:]; print(len(log), len(X))
d = rest(); B = d['B']; h = lambda n: np.array(B[n]['head']); tl = lambda n: np.array(B[n]['tail']); S = '.R'
FI = {1: 'thumb', 2: 'index-finger', 3: 'middle-finger', 4: 'ring-finger', 5: 'pinky-finger'}; SEG = {1: ('thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'), **{k: tuple(FI[k] + q for q in ('-phalanx-proximal', '-phalanx-intermediate', '-phalanx-distal', '-tip')) for k in (2, 3, 4, 5)}}
P = {k: [h(f'finger{k}-{j}{S}') for j in (1, 2, 3)] + [tl(f'finger{k}-3{S}')] for k in FI}; W0 = h('wrist' + S); u = lambda a: a / np.linalg.norm(a)
r = d['r']; from mh import F, FG, NB
wi = d['W'][:, d['o'].index('wrist' + S)] + sum(d['W'][:, d['o'].index(f'metacarpal{k}{S}')] for k in (1, 2, 3, 4)); 
kn = u(P[5][0] - P[2][0]); fw = u(P[3][0] - W0); pn = u(np.cross(fw, kn)); cu = np.cross(P[3][1] - P[3][0], P[3][3] - P[3][2]); ax0 = u(cu); 
if np.cross(ax0, fw) @ pn < 0: pn = -pn      # fingers curl towards the palm
print('palm looks', pn.round(2), 'forward', fw.round(2)); AX = {k: u(np.cross(u(P[k][1] - P[k][0]), pn)) for k in (2, 3, 4, 5)}
# positive turn about AX brings the finger to the palm?
for k in AX:
    if Ro.from_rotvec(AX[k] * .3).apply(P[k][1] - P[k][0]) @ pn < 0: AX[k] = -AX[k]
tp = u(np.cross(P[1][3] - P[1][1], pn)); td = u(P[1][3] - P[1][1]); inw = u((P[3][0] - P[1][1]) - td * ((P[3][0] - P[1][1]) @ td)); TA = u(np.cross(td, u(inw + pn * .6)))
def fk(x):      # x: per finger (flex, spread, pip, dip), thumb (3 rot, 2 bends) -> joint rotations (rest-world axes, local) and points relative to the wrist
    R, Q = {}, {}
    for i, k in enumerate((2, 3, 4, 5)):
        a, s, b, c = x[i * 4:i * 4 + 4]; q1 = Ro.from_rotvec(pn * s) * Ro.from_rotvec(AX[k] * a); q2 = Ro.from_rotvec(AX[k] * b); q3 = Ro.from_rotvec(AX[k] * c); p0, p1, p2, p3 = P[k]; A = q1; a1 = p0 + A.apply(p1 - p0); A2 = A * q2; a2 = a1 + A2.apply(p2 - p1); A3 = A2 * q3; Q[k] = [p0, a1, a2, a2 + A3.apply(p3 - p2)]; R[k] = [q1, q2, q3]
    t = x[16:21]; q1 = Ro.from_rotvec(t[:3]); q2 = Ro.from_rotvec(TA * t[3]); q3 = Ro.from_rotvec(TA * t[4]); p0, p1, p2, p3 = P[1]; a1 = p0 + q1.apply(p1 - p0); A2 = q1 * q2; a2 = a1 + A2.apply(p2 - p1); A3 = A2 * q3; Q[1] = [p0, a1, a2, a2 + A3.apply(p3 - p2)]; R[1] = [q1, q2, q3]; return R, Q
lo = np.array([-.35, -.30, 0, 0] * 4 + [-1.2, -1.2, -1.2, -.3, -.3]); hi = np.array([1.5, .30, 1.8, 1.1] * 4 + [1.2, 1.2, 1.2, 1.0, 1.2]); G = {}
sc = np.linalg.norm(P[3][0] - W0) / np.linalg.norm(J['middle-finger-phalanx-proximal'] - J['wrist']) if 'wrist' in J else 1; print('hand size ratio', round(float(sc), 3))
for nm, (b, th), (R_, t_) in zip(names, log[-4:], X):
    T = HD.joints(H, b, th); toO = lambda p: R_ @ p + t_; tgt = {}
    for k, s in SEG.items(): tgt[k] = [toO(HD.at(H, T, s[i] if i < 3 else s[2], J[s[i]])) for i in range(4)]
    wr = toO(J['wrist']); wgt = {'hand_pen': {1: 9, 2: 9, 3: 5, 4: 1.5, 5: 1.}, 'hand_cig': {1: 3, 2: 9, 3: 9, 4: 2, 5: 1.5}, 'hand_light': {1: 6, 2: 6, 3: 6, 4: 6, 5: 4}, 'hand_phone': {1: 6, 2: 6, 3: 6, 4: 6, 5: 5}}[nm]
    def e(x):
        q = Ro.from_rotvec(x[3:6]); R, Q = fk(x[6:]); g = lambda p: q.apply(p - W0) + x[:3]; o = [(x[:3] - wr) * 12]
        for k in FI:
            for i in range(4): o.append((g(Q[k][i]) - tgt[k][i]) * 100 * wgt[k] * (1. if i == 3 else .45 if i == 2 else .25 if i == 1 else .15))
            a, c = g(Q[k][3]) - g(Q[k][2]), tgt[k][3] - tgt[k][2]; o.append((u(a) - u(c)) * wgt[k] * .5)
        y = x[6:]; o.append((y[[1, 5, 9, 13]]) * .8); o.append((y[[3, 7, 11, 15]] - .55 * y[[2, 6, 10, 14]]) * .8); o.append(y[16:19] * .5); return np.concatenate(o)
    # start: align palm frames
    f2 = u(tgt[3][0] - wr); k2 = u(tgt[5][0] - tgt[2][0]); n2 = u(np.cross(f2, k2)); k1 = u(np.cross(pn, fw)); s = np.sign(k1 @ kn); A1 = np.stack([fw, u(np.cross(fw, kn)), np.cross(fw, u(np.cross(fw, kn)))], 1); A2 = np.stack([f2, n2, np.cross(f2, n2)], 1); x0 = np.r_[wr, Ro.from_matrix(A2 @ A1.T).as_rotvec(), np.array([q for b_ in b for q in (b_[0], 0, b_[1], b_[2])]) * .95, 0, 0, 0, .3, .3]; L_, U_ = np.r_[[-9] * 6, lo], np.r_[[9] * 6, hi]; x0 = np.clip(x0, L_ + 1e-3, U_ - 1e-3)
    s_ = least_squares(e, x0, bounds=(L_, U_), max_nfev=200); x = s_.x; R, Q = fk(x[6:]); q = Ro.from_rotvec(x[3:6]); er = {k: round(float(np.linalg.norm(q.apply(Q[k][3] - W0) + x[:3] - tgt[k][3]) * 1000), 1) for k in FI}; print(nm, 'fingertips off by mm', er, 'wrist', x[:3].round(3)); G[nm] = dict(p=x[:3], q=q.as_quat(), f={f'finger{k}-{i + 1}': R[k][i].as_quat() for k in FI for i in range(3)})
def hand(v, t):
    R, _ = fk(np.r_[np.ravel(v), t]); return {f'finger{k}-{i + 1}': R[k][i].as_quat() for k in FI for i in range(3)}
G['relax'] = dict(f=hand([(.22, .02, .34, .20), (.30, 0, .40, .24), (.38, -.02, .46, .28), (.46, -.06, .50, .30)], pn * -.05 + 0 * fw)[None] if 0 else hand([(.22, .02, .34, .20), (.30, 0, .40, .24), (.38, -.02, .46, .28), (.46, -.06, .50, .30)], [*(TA * .22), .18, .25]))
G['fist'] = dict(f=hand([(.75, .0, 1.1, .5), (.85, 0, 1.15, .55), (.95, 0, 1.15, .55), (1.0, 0, 1.1, .5)], [*(TA * .5), .5, .5])); pickle.dump(G, open('../grips.pkl', 'wb'))
