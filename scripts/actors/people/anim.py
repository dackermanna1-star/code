"""Clips as functions of phase u in [0,1) -> Pose. Walk is built from normative gait events (Perry/Winter: 60 % stance, heel rocker to 8 %,
foot flat to 38 %, ball rocker to 60 %, swing) with stance feet locked to a treadmill at exactly the clip's walk speed, so they cannot slide."""
import numpy as np
from scipy.interpolate import PchipInterpolator, CubicSpline
from rig import *

TAU = 2 * np.pi
def sm(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def per(keys, vals):
    """smooth periodic curve through keys"""
    k = np.array(keys, float); v = np.array(vals, float); K = np.r_[k - 1, k, k + 1]; V = np.r_[v, v, v]; f = PchipInterpolator(K, V); return lambda p: f(np.asarray(p) % 1.)


class Gait:
    def __init__(s, rig, stride=1.28, T=1.12, width=.055, toe=6, bob=None, pelvic_yaw=5, list_=3.2, sway=.017, flex=4., lift=1., lean=4.):
        s.rig, s.stride, s.T, s.width, s.toe = rig, stride, T, width, toe; s.v = stride / T; s.py, s.pl, s.sw, s.lean = pelvic_yaw, list_, sway, lean
        k = min(stride / 1.28, 1.05)
        s.pitch = per([0, .08, .36, .43, .50, .57, .62, .67, .76, .86, .94], [-17 * k, 0, 0, 6, 22, 44 * k, 56 * k, 58 * k, 30, -2, -14 * k])
        s.toeb = per([0, .1, .36, .43, .50, .56, .62, .70, .85], [0, 0, 0, 6, 22, 33 * k, 22 * k, 4, 0])
        a = rig.h('footL'); b = rig.h('toeL'); s.ay = a[1]; s.ball = np.array([b[1] - a[1], b[2] - a[2]]); s.heel = np.array([-a[1] + .004, -.045])
        s.z0 = .25 * stride; s._swing(lift); N = 48; u = np.arange(N) / N; L = sum(np.linalg.norm(rig.h(x) - rig.h(y)) for x, y in (('thighL', 'shinL'), ('shinL', 'footL')))
        Lm = L * np.cos(np.radians(flex / 2)); lim = np.full(N, 9.)
        hz = rig.h('thighL')[2]
        for q in (0, .5):                                  # hip height limited by the stance leg
            for i, p in enumerate((u + q) % 1):
                if p > .58: continue
                an = s.ankle(p); yw = np.sin(np.radians(s.py)) * .11 * np.cos(TAU * p); dz = an[1] - hz - yw; lim[i] = min(lim[i], an[0] + np.sqrt(Lm**2 - dz**2 - .03**2))
        o = rig.h('hips')[1] - rig.h('thighL')[1]; c = np.cos(2 * TAU * u); A = np.stack([np.ones(N), c, np.sin(2 * TAU * u)], 1); w, *_ = np.linalg.lstsq(A, lim, rcond=None)
        amp = np.hypot(w[1], w[2]); m = .024 if bob is None else bob
        if amp > m: w[1:] *= m / amp
        y = A @ w; w[0] -= max((y - lim).max(), 0) * .85; s.hy = lambda p: w[0] + w[1] * np.cos(2 * TAU * p) + w[2] * np.sin(2 * TAU * p) + o
    def _st(s, p):
        """stance ankle (y, z) for p in [0,.62]"""
        th = np.radians(s.pitch(p)); c, n = np.cos(th), np.sin(th); R = lambda y, z: np.array([y * c - z * n, y * n + z * c]); g = s.z0 - s.stride * p
        if p < .08: q = s.heel; r = R(*-q); return np.array([.004 * 0 + 0. + r[0] + .004, g + q[1] + r[1]])
        if p <= .36: return np.array([s.ay, g])
        q = s.ball; r = R(*-q); return np.array([s.ay + q[0] + r[0], g + q[1] + r[1]])
    def _swing(s, lift):
        e = .004; a, b = s._st(.62), s._st(0.); va = (s._st(.62) - s._st(.62 - e)) / e; vb = np.array([-.1, -s.stride])
        s._z = CubicSpline([.62, .80, 1.], [a[1], a[1] + (b[1] - a[1]) * .52, b[1]], bc_type=((1, va[1] * .5), (1, vb[1])))
        s._y = PchipInterpolator([.62, .68, .78, .88, 1.], [a[0], a[0] + .022 * lift, s.ay + .068 * lift, s.ay + .024 * lift, b[0]])
    def ankle(s, p): p = p % 1; return s._st(p) if p <= .62 else np.array([s._y(p), s._z(p)])
    def pose(s, u, arms=True, swing=15, elbow=(16, 9), abd=7, head=(0, 0), bend=0., tilt=3.):
        p = Pose(s.rig); c = np.cos(TAU * u); hx = np.cos(TAU * (u - .30))     # u: right heel strike at 0; right stance mid at .30
        p.hips = np.array([-s.sw * hx, float(s.hy(u)), s.rig.h('hips')[2] + .006 * np.sin(2 * TAU * (u - .1))])
        yaw = s.py * c; roll = -s.pl * np.cos(TAU * (u - .20))                     # right side forward at right strike; drop on the swing side
        p.torso(tilt=tilt, yaw=yaw, roll=roll, bend=s.lean - tilt + bend, twist=-yaw * 2.0, lean=-roll * 1.25, neck=(head[0] * .5 - s.lean * .3, yaw * .5, roll * .1), head=(head[0] * .5, yaw * .5 + head[1], 0))
        for sd, q in (('R', u), ('L', u + .5)):
            y, z = s.ankle(q); g = -1 if sd == 'R' else 1
            p.leg(sd, [g * s.width, y, z], s.toe, pitch=float(s.pitch(q)), toe_bend=float(s.toeb(q)))
            if arms:
                f = -np.cos(TAU * (q - .02)); p.shrug(sd, 0, 0); p.arm(sd, flex=-1 + swing * f, abd=abd, twist=8, elbow=elbow[0] + elbow[1] * f, pron=12, wrist=(6, 0)); p.grip(sd, 16, 24, 8)
        return p


def feet(p, rig, hips_dx=0., width=.1, toe=10, fz=(0., 0.), heel=(0., 0.)):
    """plant both feet (bind height); fz = fore-aft offset L,R; heel = heel lift pitch L,R"""
    for i, (sd, g) in enumerate((('L', 1), ('R', -1))):
        a = rig.h('foot' + sd); b = rig.h('toe' + sd) - a; h = heel[i]; an = np.array([g * width, a[1], a[2] + fz[i]])
        if h: R = rx(h); an = an + (b - R @ b) * [0, 1, 1]
        p.leg(sd, an, toe, pitch=h, toe_bend=h)
    return p


def idle(rig, u, shift=.032, width=.095, arm=None, look=10, drop=.006, toe=10, fz=(.03, -.02)):
    """weight rests on the left leg, moves to the right at u~.45 and back at ~.95; breathing at four cycles per loop"""
    w = float(1 - 2 * (sm(.36, .52, u) - sm(.86, 1., u)))
    br = np.sin(TAU * 4 * u); p = Pose(rig); h0 = rig.h('hips')
    p.hips = np.array([shift * w, h0[1] - drop - .004 * (1 - w * w) - .0015 * np.sin(TAU * u), h0[2] + .004 * np.sin(TAU * u + 1)])
    hy = look * (.8 * np.sin(TAU * u + .6) + .45 * np.sin(2 * TAU * u + 2.)); hp = 1.5 * np.sin(2 * TAU * u + .4)
    p.torso(tilt=2, yaw=-2.5 * w, roll=3.0 * w, bend=.7 * br - 1, twist=3 * w, lean=-4.2 * w, neck=(1, hy * .4, .6 * w), head=(hp, hy * .6, .6 * w))
    feet(p, rig, width=width, toe=toe, fz=fz)
    for i, sd in enumerate('LR'):
        g = 1 if sd == 'L' else -1; a = dict(flex=1 + 1.5 * np.sin(TAU * u + i), abd=7 + 1.2 * g * w, twist=10, elbow=14 + 2 * np.sin(TAU * u + 2 * i), pron=14, wrist=(6, 0)); gr = (16, 24, 8)
        a.update({k: v for k, v in (arm or {}).get(sd, {}).items() if k != 'grip'}); gr = (arm or {}).get(sd, {}).get('grip', gr)
        p.shrug(sd, .8 * br, 0); p.arm(sd, **a); p.grip(sd, *gr)
    return p


# ------------------------------------------------------------------------------------------------- tasks
def kneel(p, rig, knee=(.1, .055, .04), dz=.2, spread=0., tuck=False):
    """both knees on the ground; pelvis dz behind the knees. Sets hips and legs."""
    l1 = np.linalg.norm(rig.h('shinL') - rig.h('thighL')); l2 = np.linalg.norm(rig.h('footL') - rig.h('shinL')); tx = abs(rig.h('thighL')[0]); kx, ky, kz = knee
    hj = p.G['hips'] @ (rig.h('thighL') - rig.h('hips')); y = ky + np.sqrt(l1**2 - dz**2 - (kx - tx)**2); p.hips = np.array([p.hips[0], y - hj[1], kz - dz - hj[2]]); pt, ay = (68, .165) if tuck else (142, .075)
    for sd, g in (('L', 1), ('R', -1)):
        a = p.pos('thigh' + sd); ax = g * (kx - spread * .5); kn = np.array([g * kx, ky, kz]); an = np.array([ax, ay, kz - np.sqrt(l2**2 - (ay - ky)**2 - (kx - abs(ax))**2)]); p.leg(sd, an, -2 if not tuck else 2, pitch=pt, toe_bend=45 if tuck else -12, knee=kn - (a + an) / 2)
    return p


def grind(rig, u, near=.36, far=.56, yn=.245, yf=.205, grip_dx=.065, dz=.20, knee=(.1, .055, .04)):
    """kneeling at a saddle quern: both hands drive a handstone away and draw it back; the trunk carries the stroke"""
    s = .5 - .5 * np.cos(TAU * u); s = s + .04 * np.sin(TAU * 2 * u); p = Pose(rig); p.torso(tilt=26 + 9 * s, bend=20 + 5 * s, neck=(8, 0, 0), head=(6, 2 * np.sin(TAU * u), 0)); kneel(p, rig, knee=knee, dz=dz - .06 * s)
    z = near + (far - near) * s; y = yn + (yf - yn) * s
    for sd, g in (('L', 1), ('R', -1)):
        p.shrug(sd, 2 + 2 * s, 10 + 8 * s); p.reach(sd, [g * (grip_dx + .035), y + .085, z - .075], [g * 1., .25, -.35]); p.hand(sd, fingers=[-g * .42, -.42, .8], palm=[-g * .1, -1, -.25]); p.grip(sd, 22, 30, 12)
    return p


def handstone(near=.36, far=.56, yn=.245, yf=.205):
    def f(u): s = .5 - .5 * np.cos(TAU * u); s = s + .04 * np.sin(TAU * 2 * u); return rx(np.degrees(np.arctan2(yn - yf, far - near))), np.array([0, yn + (yf - yn) * s, near + (far - near) * s])
    return f


def head_carry(side='R', top=1.7, hx=.135, hy=.12, hz=.03):
    """walk post-process: load balanced on the head, one hand steadying it, head kept level"""
    def f(p, u):
        g = 1 if side == 'L' else -1; c = p.G['chest']; p.G['neck'] = c @ ry(0); p.G['neck'] = ry(0) @ rx(1); p.G['head'] = np.eye(3); hp = p.pos('head'); p.shrug(side, 9, 0); h0 = p.rig.h('head'); t = hp + np.array([g * hx, top - h0[1] + hy, hz]); p.reach(side, t, [g * 1., -.35, .25])
        p.hand(side, fingers=[-g * .25, .95, .1], palm=[-g * .95, -.2, 0]); p.grip(side, 12, 18, 6)
    return f


def talk(rig, u, side='R', hold=None, amp=1., look=8):
    """standing conversation: one hand explains in two phrases, the other hangs or holds the garment"""
    p = idle(rig, u, shift=.02, look=look, arm=hold); a = (sm(.06, .16, u) - sm(.40, .52, u)) + .75 * (sm(.58, .66, u) - sm(.84, .95, u)); a *= amp; b = np.sin(TAU * 3 * u) * a; g = 1 if side == 'L' else -1
    c = p.G['chest']; nod = 4 * a * np.sin(TAU * 4 * u + 1); p.G['head'] = p.G['head'] @ rx(nod)
    h = (hold or {}).get(side, {}); e0 = dict(flex=1, abd=8, twist=10, elbow=14, pron=14); e0.update({k: v for k, v in h.items() if k in e0}); e1 = dict(flex=9 + 4 * b, abd=10 + 2 * b, twist=-4 - 12 * b, elbow=82 + 12 * b, pron=-38 - 14 * b)
    p.arm(side, **{k: e0[k] * (1 - a) + e1[k] * a for k in e0}, wrist=(-8 * a + 8 * b, 0)); p.grip(side, 16 - 4 * a, 24 - 8 * a, 8 - 6 * a); return p


def _carve(u):
    """two mallet blows per cycle; returns (chisel tip, chisel dir, mallet height 0..1)"""
    k = (u * 3) % 1.; up = sm(0, .55, k) * (1 - sm(.62, .86, k)); tip = np.array([.03 + .03 * np.sin(TAU * u), .80, .50]); d = unit(np.array([.55, 1., -.35])); return tip, d, up, k


def carve(rig, u):
    """standing at a block about 0.8 m high, chisel in the left hand, mallet in the right"""
    tip, d, up, k = _carve(u); p = Pose(rig); h0 = rig.h('hips'); hit = np.exp(-((k - .87) / .05)**2); p.hips = np.array([.01, h0[1] - .035, h0[2] + .015]); p.torso(tilt=12, yaw=-6 + 3 * up, bend=15 - 3 * up + 1.5 * hit, twist=2 - 7 * up, lean=-2 * up, neck=(16, 4, 0), head=(14, 3, 0)); feet(p, rig, width=.12, toe=12, fz=(.12, -.10))
    hl = tip + d * .13; p.shrug('L', 2, 6); p.reach('L', hl + np.array([.055, -.005, -.075]), [1., -.5, -.5]); p.hand('L', fingers=[-.75, -.05, .55], palm=[-.5, -.35, -.75]); p.grip('L', 50, 60, 22)
    (Rm, hm), sw = _mallet(u); gp = hm + Rm @ np.array([0, -.15, 0]); p.shrug('R', 2 + 7 * up, 4); hd = Rm @ np.array([0, 1., 0]); p.reach('R', gp + np.array([-.075, -.01, -.045]), [-1., -.45, -.35]); p.hand('R', fingers=[.85, .05, .45], palm=[.3, -.3, -.9] ); p.grip('R', 62, 66, 30); return p


def _mallet(u):
    tip, d, up, k = _carve(u); head = tip + d * .235; rest = head + np.array([-.02, .02, 0]); R0 = frame_to([0, 1, 0], [0, 0, 1], [.95, -.1, .3], [0, 1, 0]); top = rest + np.array([-.13, .17, -.06]); R = rot([0, 0, 1], 40 * up) @ rot([1, 0, 0], -10 * up) @ R0; return (R, rest * (1 - up) + top * up), up


def carve_tool(side):
    def f(u):
        tip, d, up, k = _carve(u)
        if side == 'L': return frame_to([0, 1, 0], [0, 0, 1], d, [0, 0, 1]), tip + d * .11
        return _mallet(u)[0]
    return f
