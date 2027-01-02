"""Compact 28-bone human skeleton on the hm08 body, pose representation, IK helpers.

Every bone's bind rotation is the identity (axes = world axes), so a pose is a set of *global* rotations G[bone] plus the
hips position; local rotations follow as G[parent]^T G[bone].
"""
import numpy as np
import mh

BONES = ['hips', 'spine1', 'spine2', 'chest', 'neck', 'head']
PARENT = {'hips': None, 'spine1': 'hips', 'spine2': 'spine1', 'chest': 'spine2', 'neck': 'chest', 'head': 'neck'}
for s in 'LR':
    for b, p in [('clav', 'chest'), ('uparm', 'clav'), ('loarm', 'uparm'), ('hand', 'loarm'), ('fing1', 'hand'), ('fing2', 'fing1'),
                 ('thumb', 'hand'), ('thigh', 'hips'), ('shin', 'thigh'), ('foot', 'shin'), ('toe', 'foot')]:
        BONES.append(b + s); PARENT[b + s] = p if p in ('chest', 'hips') else p + s
BI = {b: i for i, b in enumerate(BONES)}


def _map(n):
    side = {'.L': 'L', '.R': 'R'}.get(n[-2:], ''); k = n[:-2] if side else n
    if k in ('root', 'pelvis', 'spine05'): return 'hips'
    if k == 'spine04': return 'spine1'
    if k == 'spine03': return 'spine2'
    if k in ('spine02', 'spine01', 'breast'): return 'chest'
    if k.startswith('neck'): return 'neck'
    if k in ('clavicle', 'shoulder01'): return 'clav' + side
    if k.startswith('upperarm'): return 'uparm' + side
    if k.startswith('lowerarm'): return 'loarm' + side
    if k == 'wrist' or k.startswith('metacarpal'): return 'hand' + side
    if k.startswith('finger1'): return 'thumb' + side
    if k.startswith('finger'): return ('fing1' if k.endswith('-1') else 'fing2') + side
    if k.startswith('upperleg'): return 'thigh' + side
    if k.startswith('lowerleg'): return 'shin' + side
    if k == 'foot': return 'foot' + side
    if k.startswith('toe'): return 'toe' + side
    return 'head'


def weights(nv):
    _, w = mh.skel(); W = np.zeros((nv, len(BONES)))
    for n, lst in w.items():
        a = np.array(lst); W[a[:, 0].astype(int), BI[_map(n)]] += a[:, 1]
    s = W.sum(1); W[s == 0, 0] = 1; return W / W.sum(1, keepdims=True)


def heads(v):
    j = mh.joints(v); h = {}
    up = (j['upperleg01.L____head'] + j['upperleg01.R____head']) / 2
    h['hips'] = np.array([0, up[1] + .03 * 1, up[2]])
    h['spine1'] = j['spine04____head'] + [0, 0, .02]; h['spine2'] = j['spine03____head']; h['chest'] = j['spine02____head']
    h['neck'] = j['neck01____head']; h['head'] = j['head____head']
    for s in 'LR':
        e = f'.{s}____head'
        for a, b in dict(clav='clavicle', uparm='upperarm01', loarm='lowerarm01', hand='wrist', thumb='finger1-1', thigh='upperleg01', shin='lowerleg01', foot='foot').items():
            h[a + s] = j[b + e]
        h['fing1' + s] = np.mean([j[f'finger{i}-1{e}'] for i in (2, 3, 4, 5)], 0)
        h['fing2' + s] = np.mean([j[f'finger{i}-2{e}'] for i in (2, 3, 4, 5)], 0)
        h['toe' + s] = np.mean([j[f'toe{i}-1{e}'] for i in (1, 2, 3, 4, 5)], 0)
    return np.array([h[b] for b in BONES])


# ---- rotation helpers -------------------------------------------------------------------------------------------
def unit(a): a = np.asarray(a, float); return a / (np.linalg.norm(a) + 1e-12)
def rot(axis, deg):
    a = unit(axis); t = np.radians(deg); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
def rx(d): return rot([1, 0, 0], d)
def ry(d): return rot([0, 1, 0], d)
def rz(d): return rot([0, 0, 1], d)
def frame(d, a):
    """orthonormal frame with first axis d and second axis ~a"""
    d = unit(d); b = unit(a - d * (a @ d)); return np.stack([d, b, np.cross(d, b)], 1)
def frame_to(d0, a0, d1, a1): return frame(d1, np.asarray(a1, float)) @ frame(d0, np.asarray(a0, float)).T
def quat(R):
    from scipy.spatial.transform import Rotation as Ro
    return Ro.from_matrix(R).as_quat()


class Rig:
    def __init__(s, H, W=None):
        s.H = np.asarray(H, float); s.W = W; s.par = [BI[PARENT[b]] if PARENT[b] else -1 for b in BONES]
        # hinge axes in bind (flexion positive about these axes)
        s.axis = {}
        for sd in 'LR':
            u = s.H[BI['loarm' + sd]] - s.H[BI['uparm' + sd]]; f = s.H[BI['hand' + sd]] - s.H[BI['loarm' + sd]]
            n = np.cross(u, f)
            s.axis['elbow' + sd] = unit(n); s.axis['knee' + sd] = np.array([1., 0, 0])
    def h(s, b): return s.H[BI[b]]
    def fk(s, hips, G):
        """G: dict bone -> global 3x3 (missing bones inherit the parent's). Returns (R[nb,3,3], P[nb,3])"""
        n = len(BONES); R = np.zeros((n, 3, 3)); P = np.zeros((n, 3))
        for i, b in enumerate(BONES):
            p = s.par[i]
            R[i] = G[b] if b in G else (R[p] if p >= 0 else np.eye(3))
            P[i] = np.asarray(hips, float) if p < 0 else P[p] + R[p] @ (s.H[i] - s.H[p])
        return R, P
    def skin(s, v, R, P, W=None, H=None):
        W = s.W if W is None else W; H = s.H if H is None else H; out = np.zeros_like(v)
        for b in range(len(H)):
            w = W[:, b]; k = np.nonzero(w > 1e-5)[0]
            if len(k): out[k] += w[k, None] * ((v[k] - H[b]) @ R[b].T + P[b])
        return out


def two_bone(a, t, l1, l2, pole):
    """joint position for a 2-bone chain from a to t, bending toward pole (direction). Returns (mid, end)."""
    d = t - a; L = np.linalg.norm(d); d = d / (L + 1e-9); L = np.clip(L, abs(l1 - l2) + 1e-4, (l1 + l2) * .9995)
    x = (l1 * l1 - l2 * l2 + L * L) / (2 * L); y = np.sqrt(max(l1 * l1 - x * x, 0))
    p = np.asarray(pole, float); p = unit(p - d * (p @ d)); return a + d * x + p * y, a + d * L


class Pose:
    """mutable pose builder bound to a Rig"""
    def __init__(s, rig): s.rig = rig; s.hips = rig.h('hips').copy(); s.G = {'hips': np.eye(3)}
    def torso(s, tilt=0, yaw=0, roll=0, bend=0, twist=0, lean=0, hipyaw=None, neck=(0, 0, 0), head=(0, 0, 0)):
        """pelvis tilt/yaw/roll in degrees; bend/twist/lean = added thorax flexion / axial rotation / side-bend over the spine.
        neck, head: (pitch, yaw, roll) relative to chest, in degrees. Positive pitch = forward/down."""
        g = ry(yaw) @ rz(roll) @ rx(tilt); s.G['hips'] = g
        for b, k in (('spine1', .36), ('spine2', .68), ('chest', 1.)): s.G[b] = g @ ry(twist * k) @ rz(lean * k) @ rx(bend * k)
        c = s.G['chest']; s.G['neck'] = c @ ry(neck[1]) @ rz(neck[2]) @ rx(neck[0])
        s.G['head'] = s.G['neck'] @ ry(head[1]) @ rz(head[2]) @ rx(head[0]); return s
    def pos(s, b): return s.rig.fk(s.hips, s.G)[1][BI[b]]
    def leg(s, side, ankle, toe_dir, pitch=0, toe_bend=0, knee=None, roll=0):
        """ankle world target; toe_dir = heading in degrees (+ = outward); pitch + = toes down; knee = pole direction"""
        r = s.rig; sg = 1 if side == 'L' else -1; a = s.pos('thigh' + side)
        l1 = np.linalg.norm(r.h('shin' + side) - r.h('thigh' + side)); l2 = np.linalg.norm(r.h('foot' + side) - r.h('shin' + side))
        h = ry(sg * toe_dir); pole = h @ np.array([0, 0, 1.]) if knee is None else np.asarray(knee, float)
        k, e = two_bone(a, np.asarray(ankle, float), l1, l2, pole); ax = np.cross(unit(e - a), unit(pole)); ax = -unit(ax)
        if (e - a) @ (e - a) < 1e-6: ax = np.array([1., 0, 0])
        # hinge axis: +x for a forward-pointing knee
        ax = unit(np.cross(pole, e - a)) ; ax = ax if ax @ (h @ np.array([1., 0, 0])) > 0 else -ax
        x = np.array([1., 0, 0])
        s.G['thigh' + side] = frame_to(r.h('shin' + side) - r.h('thigh' + side), x, k - a, ax)
        s.G['shin' + side] = frame_to(r.h('foot' + side) - r.h('shin' + side), x, e - k, ax)
        f = h @ rz(roll) @ rx(pitch); s.G['foot' + side] = f; s.G['toe' + side] = f @ rx(-toe_bend); return s
    def knee_angle(s, side):
        R, P = s.rig.fk(s.hips, s.G); a, k, e = (P[BI[b + side]] for b in ('thigh', 'shin', 'foot'))
        return np.degrees(np.arccos(np.clip(unit(k - a) @ unit(e - k), -1, 1)))
    def shrug(s, side, up=0, fwd=0):
        sg = 1 if side == 'L' else -1; s.G['clav' + side] = s.G.get('chest', np.eye(3)) @ rz(sg * up) @ ry(-sg * fwd); return s
    def arm(s, side, flex=0, abd=0, twist=0, elbow=10, pron=0, wrist=(0, 0), rel='chest'):
        """FK arm: flex = forward raise, abd = sideways raise from hanging straight down, twist = humeral internal rotation."""
        r = s.rig; sg = 1 if side == 'L' else -1; g = s.G.get(rel, np.eye(3))
        down = np.array([0, -1., 0]); d = g @ rx(-flex) @ rz(sg * abd) @ down
        ax = g @ rx(-flex) @ rz(sg * abd) @ ry(-sg * twist) @ np.array([-1., 0, 0])   # elbow flexion axis, forearm swings forward
        u0 = r.h('loarm' + side) - r.h('uparm' + side); f0 = r.h('hand' + side) - r.h('loarm' + side); a0 = r.axis['elbow' + side]
        s.G['uparm' + side] = frame_to(u0, a0, d, ax)
        fd = rot(ax, elbow) @ d; s.G['loarm' + side] = rot(fd, -sg * pron) @ frame_to(f0, a0, fd, ax)
        s.hand(side, wrist); return s
    def reach(s, side, target, pole, pron=0, wrist=(0, 0)):
        r = s.rig; sg = 1 if side == 'L' else -1; a = s.pos('uparm' + side)
        l1 = np.linalg.norm(r.h('loarm' + side) - r.h('uparm' + side)); l2 = np.linalg.norm(r.h('hand' + side) - r.h('loarm' + side))
        m, e = two_bone(a, np.asarray(target, float), l1, l2, pole)
        u0 = r.h('loarm' + side) - r.h('uparm' + side); f0 = r.h('hand' + side) - r.h('loarm' + side); a0 = r.axis['elbow' + side]
        ax = np.cross(m - a, e - m)
        if np.linalg.norm(ax) < 1e-5: ax = np.cross(-np.asarray(pole, float), m - a)
        s.G['uparm' + side] = frame_to(u0, a0, m - a, ax); s.G['loarm' + side] = rot(e - m, -sg * pron) @ frame_to(f0, a0, e - m, ax)
        s.hand(side, wrist); return s
    def hand(s, side, wrist=(0, 0), fingers=None, palm=None):
        """wrist = (flexion, ulnar deviation) relative to the forearm; or aim: fingers dir + palm normal in world space"""
        f = s.G['loarm' + side]; sg = 1 if side == 'L' else -1; r = s.rig
        if fingers is not None:
            d0, n0 = s.hand_frame(side); s.G['hand' + side] = frame_to(d0, n0, fingers, palm)
        else:
            d0, n0 = s.hand_frame(side); ax = np.cross(d0, n0)
            s.G['hand' + side] = f @ rot(ax, wrist[0]) @ rot(n0, sg * wrist[1])
        for b in ('fing1', 'fing2', 'thumb'): s.G.pop(b + side, None)
        return s
    def hand_frame(s, side):
        """bind-space finger direction and palm normal"""
        r = s.rig; d = unit(r.h('fing1' + side) - r.h('hand' + side)); t = unit(r.h('thumb' + side) - r.h('hand' + side))
        # palm normal from finger direction and thumb side: thumb points radially; palm = d x thumb (sign by side)
        n = np.cross(d, t) * (1 if side == 'L' else -1); return d, s.palm_sign * unit(n)
    palm_sign = 1
    def grip(s, side, f1=25, f2=35, thumb=10):
        """curl of the fingers in degrees"""
        d, n = s.hand_frame(side); ax = np.cross(d, n); h = s.G['hand' + side]
        s.G['fing1' + side] = h @ rot(ax, f1); s.G['fing2' + side] = h @ rot(ax, f1 + f2)
        s.G['thumb' + side] = h @ rot(ax, thumb); return s
    def solve(s): return s.rig.fk(s.hips, s.G)


def make(v, scale=.1):
    """body verts (dm, MH space) -> (verts in metres on the ground, Rig) in MH's own rest pose"""
    b = mh.base(); vi = np.unique(b['f'][mh.body_faces()]); H = heads(v) * scale; v = v * scale
    y0 = v[vi, 1].min(); v = v - [0, y0, 0]; H = H - [0, y0, 0]; z = H[0, 2]
    v[:, 2] -= z; H[:, 2] -= z; r = Rig(H, weights(len(v))); return v, r


def rebind(v, rig, pose, W=None):
    """bake a pose into a new bind pose"""
    R, P = pose.solve(); v2 = rig.skin(v, R, P, W); r = Rig(P, rig.W)
    for sd in 'LR':
        r.axis['elbow' + sd] = R[BI['uparm' + sd]] @ rig.axis['elbow' + sd]
    return v2, r


def stance(rig, width=.1, toe=8, arms=None, back=0., ankle_y=None):
    """neutral standing pose used as bind: arms slightly out, feet `width` from the midline."""
    p = Pose(rig); ay = rig.h('footL')[1] if ankle_y is None else ankle_y
    off = rig.h('hips')[1] - rig.h('footL')[1]
    dx = rig.h('footL')[0] - rig.h('thighL')[0]; L = np.hypot(off, dx)
    x1 = width - rig.h('thighL')[0]; p.hips = np.array([0, ay + np.sqrt(L * L - x1 * x1) - .004, rig.h('hips')[2]])
    for s, sg in (('L', 1), ('R', -1)):
        # keep MH's own foot orientation (already flat), heading `toe`
        p.leg(s, [sg * width, ay, rig.h('foot' + s)[2] + back], 0)
        a = dict(abd=20, flex=2, twist=0, elbow=12, pron=0); a.update((arms or {}).get(s, {}))
        p.arm(s, **a)
    return p
