"""Sculpts, unwraps, bakes and rigs the characters.

Everything is modelled as signed distance fields, meshed with marching cubes,
decimated, unwrapped with xatlas and painted per texel from bind-pose position.
usage: build_character.py girl|man|dog|thing <denim_dir> <out_dir>
"""
import sys, json, base64, numpy as np, time
from skimage import measure
from scipy import ndimage
from PIL import Image
import fast_simplification, xatlas, os
import girl_shape

rng = np.random.default_rng(7)
V = lambda *a: np.array(a, float)
nrm = lambda q: np.sqrt((q * q).sum(-1))
sstep = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
gau = lambda x, s: np.exp(-(x / s) ** 2)

def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def ell(P, c, r):
    r = np.asarray(r, float); q = (P - c) / r
    k0 = nrm(q); return k0 * (k0 - 1) / (nrm(q / r) + 1e-9)
def rcone(P, a, b, r1, r2):
    ab = b - a; t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1)
    return nrm(P - a - t[..., None] * ab) - (r1 + (r2 - r1) * t)
def tri(P, a, b, c):
    ba, cb, ac = b - a, c - b, a - c; pa, pb, pc = P - a, P - b, P - c; n = np.cross(ba, ac); d2 = lambda v: (v * v).sum(-1); e = lambda v, p: d2(v * np.clip((p @ v) / (v @ v), 0, 1)[:, None] - p)
    inside = (np.sign(pa @ np.cross(ba, n)) + np.sign(pb @ np.cross(cb, n)) + np.sign(pc @ np.cross(ac, n))) < 2
    return np.sqrt(np.where(inside, np.minimum(np.minimum(e(ba, pa), e(cb, pb)), e(ac, pc)), (pa @ n) ** 2 / (n @ n)))
def sheet(P, rows, th, pad=.02):
    """distance to a strip of cloth given as rows of points"""
    d = np.full(len(P), pad)
    for A, B in zip(rows[:-1], rows[1:]):
        for j in range(len(A) - 1):
            for T in ((A[j], B[j], A[j + 1]), (B[j], B[j + 1], A[j + 1])):
                lo, hi = np.min(T, 0) - pad, np.max(T, 0) + pad; w = np.where(((P > lo) & (P < hi)).all(1))[0]
                if len(w): d[w] = np.minimum(d[w], tri(P[w], *T))
    return d - th
def rbox(P, c, h, r):
    q = np.abs(P - c) - (np.asarray(h) - r)
    return nrm(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r
def column(P, ys, a, b, z, k=.012):
    y = P[..., 1]
    from scipy.interpolate import PchipInterpolator as I
    yc = np.clip(y, ys[0], ys[-1])
    A, B, Z = I(ys, a)(yc), I(ys, b)(yc), I(ys, z)(yc)
    d = (np.sqrt((P[..., 0] / A) ** 2 + ((P[..., 2] - Z) / B) ** 2) - 1) * np.minimum(A, B)
    return smax(smax(d, y - ys[-1], k), ys[0] - y, k)

_lat = rng.random((32, 32, 32))
def noise(P, f, o=0.):
    q = (P * f + o + 100.) % 32
    return ndimage.map_coordinates(_lat, q.reshape(-1, 3).T, order=1, mode='grid-wrap').reshape(P.shape[:-1]) * 2 - 1
def fbm(P, f, n=3):
    s = 0; a = 1; t = 0
    for i in range(n): s = s + a * noise(P, f * 2 ** i, i * 7.3); t += a; a *= .5
    return s / t

def mirror(f):
    def g(P):
        Q = P.copy(); Q[..., 0] = np.abs(Q[..., 0]); return f(Q)
    return g

# --------------------------------------------------------------------------- rig
def make_rig(c):
    """bone: name, parent, head, tail, radius. Bind orientation is identity for all."""
    s = c['s']; J = c['J']
    B = []
    def b(n, p, h, t, r): B.append([n, p, np.array(h, float), np.array(t, float), r])
    b('hips', -1, J['hips'], J['spine1'], .12 * s)
    b('spine1', 0, J['spine1'], J['spine2'], .12 * s)
    b('spine2', 1, J['spine2'], J['chest'], .12 * s)
    b('chest', 2, J['chest'], J['neck'], .12 * s)
    b('neck', 3, J['neck'], J['head'], .045 * s)
    b('head', 4, J['head'], J['head'] + V(0, .2, 0) * s, .11 * s)
    for sd, x in (('L', 1), ('R', -1)):
        m = V(x, 1, 1); k = len(B)
        b('clav' + sd, 3, J['clav'] * m, J['sho'] * m, .055 * s)
        b('uarm' + sd, k, J['sho'] * m, J['elb'] * m, .047 * s)
        b('farm' + sd, k + 1, J['elb'] * m, J['wri'] * m, .040 * s)
        d = (J['wri'] - J['elb']); d = d / nrm(d); L = c['hand']
        k1 = (J['wri'] + d * .075 * L); k2 = k1 + d * .035 * L
        b('hand' + sd, k + 2, J['wri'] * m, k1 * m, .03 * s)
        b('fngA' + sd, k + 3, k1 * m, k2 * m, .02 * s)
        b('fngB' + sd, k + 4, k2 * m, (k2 + d * .04 * L) * m, .02 * s)
        th = J['wri'] + d * .028 * L + V(0, 0, .022) * L
        b('thmb' + sd, k + 3, th * m, (th + d * .045 * L + V(0, 0, .03) * L) * m, .014 * s)
    for sd, x in (('L', 1), ('R', -1)):
        m = V(x, 1, 1); k = len(B)
        b('thigh' + sd, 0, J['hip'] * m, J['kne'] * m, .062 * s)
        b('shin' + sd, k, J['kne'] * m, J['ank'] * m, .046 * s)
        b('foot' + sd, k + 1, J['ank'] * m, J['ball'] * m, .036 * s)
        b('toe' + sd, k + 2, J['ball'] * m, (J['ball'] + V(0, 0, .06) * s) * m, .034 * s)
    if c.get('pony'):
        k = len(B); p = c['pony']
        for i in range(3): b(f'pony{i}', 5 if i == 0 else k + i - 1, p[i], p[i + 1], .035)
    return B

def weights(P, B, allowed, sharp=5.):
    W = np.zeros((len(P), len(B)))
    for i, (n, p, h, t, r) in enumerate(B):
        if any(n.startswith(a) for a in allowed):
            d = np.maximum(rcone(P, h, t, 0, 0), 1e-4) / r
            W[:, i] = 1 / (d ** sharp + .004)
    idx = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, idx, 1)
    w[w < .02 * w[:, :1]] = 0
    return idx, w / w.sum(1, keepdims=True)

# ------------------------------------------------------------------ hair
def curve(K, n=9):
    K = np.asarray(K, float); K = np.vstack([2 * K[0] - K[1], K, 2 * K[-1] - K[-2]]); o = []
    for t in np.linspace(0, len(K) - 3 - 1e-6, n):
        i = int(t); f = t - i; a, b, c, d = K[i:i + 4]; o.append(.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3))
    return np.array(o)
def lock(P, K, R, n=10, flat=None, k=.006):
    """tapered strand along a curve; flat = (axis, factor) squashes the section"""
    C = curve(K, n); Rr = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(R)), R); Q = P; d = np.full(P.shape[:-1], 9.)
    if flat is not None: a, f = flat; a = np.asarray(a, float); a = a / nrm(a); w = lambda q: q + (q @ a)[..., None] * a * (f - 1); Q = w(P); C = w(C)
    for i in range(n - 1): d = np.minimum(d, rcone(Q, C[i], C[i + 1], Rr[i], Rr[i + 1]))
    return d
HC, HR, TIE = V(0, 1.418, .002), V(.119, .138, .142), V(0, 1.345, -.128)
PART = V(-.034, 1.553, .030)                                                        # the parting the fringe falls from
_th = lambda x, z: np.degrees(np.arctan2(x, z + .004))
# lower edge of the hair by azimuth: -90 her right ear, 0 brow, 90 her left ear
EDGE = np.array([(-180, 1.288), (-140, 1.290), (-112, 1.300), (-104, 1.308), (-100, 1.392), (-84, 1.394), (-79, 1.378), (-70, 1.383), (-56, 1.397), (-36, 1.417), (-16, 1.438), (-6, 1.447), (2, 1.441), (10, 1.420), (22, 1.407), (40, 1.402), (54, 1.391), (64, 1.374), (72, 1.360), (80, 1.366), (85, 1.392), (100, 1.392), (104, 1.308), (112, 1.300), (140, 1.290), (180, 1.288)])
CR_F = np.array([-1.32, -.86, -.47, -.16, .12, .42, .80, 1.22, 1.62]); CR_B = np.array([-2.62, -2.05, -1.55, -1.12, -.70, -.30, .10, .52, .93, 1.38, 1.86, 2.35, 2.92])
def hair_flow(P):
    """long strand coordinate for the two masses: fringe (fans out of the parting) and the rest (gathered to the tie)"""
    q = P - PART; f = np.arctan2(q[..., 0] + .35 * q[..., 2] * 0, np.maximum(q[..., 2], -.02) + .02 + .55 * np.maximum(-q[..., 1], 0) * 0 + 1e-6)
    ax = TIE - HC; ax = ax / nrm(ax); u = np.cross(ax, V(1, 0, 0)); u = u / nrm(u); w = np.cross(ax, u); g = P - HC; b = np.arctan2(g @ w, g @ u)
    m = sstep(-.010, .016, P[..., 2] - .024 + .30 * (P[..., 1] - 1.42) * (P[..., 1] < 1.42) + .55 * np.maximum(P[..., 1] - 1.50, 0)); return f, b, m
ARM_B = V(.7071, .7071, 0)
def arm_mask(Q, sho, lo=.0, hi=.05): v = Q - sho; return sstep(lo, hi, v @ V(.7071, -.7071, 0)) * sstep(-.090, -.066, v @ ARM_B)   # sleeve only, never the flank below it
def creases(a, C, w): return np.maximum.reduce([np.exp(-((a - c) / w) ** 2) for c in C])

# ------------------------------------------------------------------------- girl
def girl():
    A = V(.7071, -.7071, 0)
    sho = V(.122, 1.146, -.008); elb = sho + A * .222; wri = elb + A * .20 + V(0, 0, .012)
    c = dict(s=1., hand=1.12, J=dict(hips=V(0, .80, 0), spine1=V(0, .885, -.004), spine2=V(0, .975, -.006), chest=V(0, 1.07, -.008),
             neck=V(0, 1.185, -.014), head=V(0, 1.268, -.006), clav=V(.03, 1.150, -.005), sho=sho, elb=elb, wri=wri,
             hip=V(.066, .765, 0), kne=V(.074, .415, .006), ank=V(.078, .078, -.012), ball=V(.080, .026, .072)),
             pony=[TIE + V(0, 0, .004), V(0, 1.330, -.172), V(0, 1.280, -.188), V(0, 1.225, -.186)])
    parts = {}
    # --- head: deliberately blank, a smooth shell with a soft jaw and nothing on it
    def head(P):
        P = P.copy(); P[..., 0] = np.sqrt(P[..., 0] ** 2 + .014 ** 2) - .003; x, y, z = P[..., 0], P[..., 1], P[..., 2]
        d = ell(P, V(0, 1.412, -.002), (.106, .124, .126))
        q = np.stack([x / .088, (y - 1.348) / .106, (z - .040) / .094], -1); k0 = (np.abs(q) ** 2.7).sum(-1) ** (1 / 2.7); d = smin(d, (k0 - 1) * .088, .045)      # face block: flat front, rounded chin
        d = smin(d, rcone(P, V(.058, 1.300, .006), V(.022, 1.276, .080), .030, .028), .030)                                                             # jaw line
        neck = rcone(P, V(0, 1.12, -.018), V(0, 1.32, -.010), .0415, .0365); d = smin(d, neck, .018)
        d = smin(d, column(P, [1.07, 1.12, 1.155, 1.180, 1.200], [.080, .078, .062, .046, .040], [.074, .072, .058, .047, .042], [.004, .002, -.006, -.012, -.014], .006), .012)   # collarbones, seen in the open collar
        E = P - V(.1085, 1.3560, -.010); c_, s_ = np.cos(.16), np.sin(.16); E = np.stack([E[..., 0], E[..., 1] * c_ - E[..., 2] * s_, E[..., 1] * s_ + E[..., 2] * c_], -1); E = np.stack([E[..., 0] * .88 + E[..., 2] * .47, E[..., 1], E[..., 2] * .88 - E[..., 0] * .47], -1)
        ear = smin(ell(E, V(0, .005, 0), (.0085, .0275, .0190)), ell(E, V(0, -.020, .005), (.0080, .0150, .0120)), .010); ear = smax(ear, -ell(E, V(.0105, .0060, .0020), (.0075, .0170, .0105)), .005)
        return smin(d, ear, .007)
    parts['skinHead'] = dict(f=head, lo=(-.135, 1.08, -.14), hi=(.135, 1.55, .145), res=.0034, tris=5200, bones=('neck', 'head', 'chest'), mat='head', dens=1.3)
    # --- hair: two smooth masses with a few long strand breaks
    def hair(P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]; f, b, m = hair_flow(P)
        d = ell(P, HC, HR); d = smin(d, ell(P, V(0, 1.392, -.052), (.096, .098, .086)), .03)                                                          # occiput
        top = sstep(1.532, 1.470, y); d = d - m * (.0004 + .0050 * sstep(1.52, 1.43, y))                                                                  # the fringe lies over the rest
        d = d + (.0017 * creases(f, CR_F, .055) * m + .0009 * creases(b, CR_B, .050) * (1 - m) * sstep(.0, .03, nrm(P - TIE) - .01)) * top - .0009 * np.sin(f * 7 + 1) * m * top
        d = smin(d, ell(P, V(.010, 1.446, .100), (.074, .044, .050)), .055)                                                                            # weight of the fringe over the brow
        th = _th(x, z); lo = np.interp(th, EDGE[:, 0], EDGE[:, 1]) + .0016 * np.sin(f * 9) * m
        d = smax(d, lo - y, .010)
        inner = ell(P, V(0, 1.400, .004), (.099, .150, .128)); d = smax(d, -smax(inner, y - 1.50, .01), .004)
        fl = (1, 0, .15)
        d = smin(d, lock(P, [(-.098, 1.440, .048), (-.1075, 1.395, .034), (-.1080, 1.345, .024), (-.1020, 1.292, .020)], [.018, .0215, .0125, .0024], 10, (fl, 2.3)), .012)
        d = smin(d, lock(P, [(.098, 1.440, .050), (.1080, 1.388, .036), (.1080, 1.332, .024), (.1015, 1.278, .018)], [.018, .0220, .0130, .0024], 10, (fl, 2.3)), .012)
        d = smin(d, lock(P, [(.022, 1.480, .108), (.036, 1.440, .1300), (.045, 1.416, .1290), (.052, 1.401, .1230)], [.014, .0180, .0115, .0016], 9, ((.4, 0, 1), 1.7)), .016)
        d = smin(d, lock(P, [(.062, 1.460, .088), (.080, 1.414, .0950), (.0860, 1.386, .0850)], [.014, .0150, .0016], 8, ((.7, 0, .7), 1.7)), .014)
        e = lock(P, [(0, 1.345, -.120), (0, 1.350, -.136)], [.0150, .0140], 3); t = 9.
        for px, py, ps, L, fl_ in PONY: t = smin(t, lock(P, [(px * .3, 1.348 + py * .3, -.134), (px, 1.348 + py, -.162), (px * 1.25, 1.314 + py, -.184 + ps * .5), (px * 1.15, 1.272 + py * .5, -.188 + ps), (px * 1.3, 1.266 - L, -.182 + ps * 1.6 - fl_)], [.0120, .0235, .0260, .0185, .0014], 11), .010)
        return smin(d, smin(e, t, .006), .004)
    PONY = [(0, .004, 0, .034, .002), (.019, -.002, .004, .026, .000), (-.019, -.002, .002, .030, -.002), (.011, .010, -.016, .016, .018), (-.010, .008, -.017, .022, .010), (.004, -.014, .018, .038, 0), (.006, .014, -.024, .004, .030), (-.004, .004, -.020, .044, .022), (.012, -.006, -.008, .048, .012)]
    parts['hair'] = dict(f=hair, lo=(-.15, 1.15, -.27), hi=(.15, 1.58, .175), res=.0030, tris=12000, bones=('head', 'pony'), mat='hair')
    # --- hands (left, mirrored)
    ax = A; tz = V(0, 0, 1); nn = np.cross(tz, ax)   # back of hand
    def hand(P):
        w = wri
        P = w + (P - w) / 1.12
        def L(a, b, n): return w + ax * a + tz * b + nn * n
        d = rcone(P, L(-.055, 0, 0), L(.008, 0, 0), .0205, .0205)
        palm = smin(rcone(P, L(.018, .011, 0), L(.064, .0185, 0), .0155, .0115), rcone(P, L(.018, -.010, 0), L(.062, -.0165, 0), .0155, .0105), .022)
        palm = smin(palm, rcone(P, L(.03, 0, .001), L(.064, 0, 0), .0145, .0115), .022)
        d = smin(d, palm, .018)
        for zz, ln, st in ((.0200, .060, .064), (.0066, .068, .067), (-.0068, .063, .065), (-.0190, .050, .059)):
            sp = 1.26 if zz > .015 else 1.05; m = L(st + ln * .52, zz * sp ** .5, -.0015); e = L(st + ln, zz * sp, -.0070)
            f = smin(rcone(P, L(st - .006, zz, 0), m, .0094, .0082), rcone(P, m, e, .0082, .0062), .004)
            d = smin(d, f, .0045)
        t1 = L(.018, .017, -.003); t2 = L(.046, .042, -.008); t3 = L(.078, .055, -.012)
        d = smin(d, smin(rcone(P, t1, t2, .0135, .0096), rcone(P, t2, t3, .0096, .0068), .004), .012)
        return d * 1.12
    parts['skinHand'] = dict(f=hand, lo=wri + V(-.05, -.14, -.05), hi=wri + V(.13, .05, .08), res=.0024, tris=2600, bones=('farm', 'hand', 'fng', 'thmb'), mat='hand', mir=True)
    # --- jacket
    def folds(P):
        x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; q_ = np.stack([x, y, z], -1); s = (q_ - sho) @ A; arm = arm_mask(q_, sho); n = fbm(P, 6, 2)
        e = np.sin(s * 88 + z * 60 + n * 4) * gau(s - .222, .042) * .0016 * (.6 + .4 * n) + np.sin(s * 62 - z * 46 + n * 4) * gau(s - .345, .05) * .0013
        t = np.sin(y * 48 + x * 40 * np.sign(P[..., 0] + 1e-6) + n * 5) * gau(y - .925, .05) * .0018 + np.sin((y + x * .8) * 50 + n * 4) * gau(x - .10, .05) * gau(y - 1.05, .07) * .0016
        return arm * e + (1 - arm) * t * .7 + n * .0010
    def gap_x(y): return np.interp(y, [.84, .92, 1.00, 1.08, 1.12, 1.16], [.0190, .0160, .0125, .0095, .0095, .0140])                                       # half width of the opening
    @mirror
    def jbase(P):
        ys = [.838, .880, .940, 1.00, 1.06, 1.11, 1.150, 1.182, 1.205]
        d = column(P, ys, [.128, .126, .123, .125, .131, .131, .112, .074, .054], [.099, .097, .095, .097, .101, .098, .084, .064, .052], [.002, .001, .0, .001, .002, -.001, -.007, -.012, -.014])
        arm = smin(rcone(P, V(.086, 1.134, -.007), sho, .040, .0425), rcone(P, sho, elb, .0425, .0415), .02); arm = smin(arm, rcone(P, elb, wri - A * .004, .0415, .0350), .010)
        return smin(d, arm, .022)
    def collar(P):
        d = np.full(P.shape[:-1], .05); w = np.where((P[..., 1] > 1.085) & (P[..., 1] < 1.26) & (np.abs(P[..., 0]) < .13))[0]
        if not len(w): return d
        q = P[w].copy(); q[:, 0] = np.abs(q[:, 0]); K = np.linspace(180, 20, 21); at = lambda a, *v: np.interp(a, [20, 45, 80, 120, 180], v); n = lambda a: V(np.sin(np.radians(a)), 0, np.cos(np.radians(a)))
        I = np.array([V(np.sin(np.radians(a)) * at(a, .036, .0445, .0490, .0515, .0520), at(a, 1.134, 1.170, 1.206, 1.224, 1.228), -.012 + np.cos(np.radians(a)) * at(a, .086, .060, .052, .051, .052)) for a in K])
        O = np.array([V(np.sin(np.radians(a)) * at(a, .152, .116, .099, .091, .085), at(a, 1.126, 1.147, 1.175, 1.187, 1.189), -.012 + np.cos(np.radians(a)) * at(a, .117, .102, .087, .081, .081)) for a in K])
        ker = np.array([1, 2, 3, 2, 1]) / 9; sm = lambda M: np.stack([np.convolve(np.pad(M[:, k], 2, mode='reflect' if k == 0 else 'edge'), ker, 'valid') for k in range(3)], 1); tip = O[-1].copy(); I, O = sm(I), sm(O); O[-1] = tip; I[0, 0] = O[0, 0] = 0
        M1 = np.array([a * .66 + b * .34 + V(0, .0075, 0) + n(k) * .003 for a, b, k in zip(I, O, K)]); M2 = np.array([a * .33 + b * .67 + V(0, .0065, 0) + n(k) * .003 for a, b, k in zip(I, O, K)])
        d[w] = sheet(q, [I, M1, M2, O], .0042); return d
    parts['collar'] = dict(f=collar, lo=(-.125, 1.08, -.115), hi=(.125, 1.25, .125), res=.0024, tris=4200, bones=('chest', 'clav', 'neck'), mat='collar')
    def jacket(P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]; Q = np.stack([np.abs(x), y, z], -1); s = (Q - sho) @ A; arm = arm_mask(Q, sho); ax_ = np.abs(x)
        d = jbase(P) + folds(P)
        d = d - (1 - arm) * .0016 * (1 - sstep(.876, .880, y)) - .0018 * arm * sstep(.374, .378, s)                                                       # hem band, cuffs
        front = sstep(.03, .05, z) * (1 - arm); px = np.abs(ax_ - .068); g = gap_x(y)
        d = d - .0022 * front * (1 - sstep(.0150, .0168, ax_ - g))                                                                                     # button bands
        fl = np.maximum(px - .027, np.maximum(y - 1.090, 1.052 + .26 * px - y)); d = d - .0028 * front * (1 - sstep(-.0012, .0012, fl))                      # chest flaps
        bd = np.maximum(px - .025, np.maximum(y - 1.07, 1.000 + .30 * (.025 - px) - y)); d = d - .0010 * front * (1 - sstep(-.0012, .0012, bd))
        d = smax(d, -smax(np.where(z > .02, ax_ - g, 9.), .058 - z, .003), .0030)                                                                      # hangs open
        d = smax(d, -rcone(P, V(0, 1.150, .000), V(0, 1.30, -.012), .046, .060), .005)
        d = smax(d, -np.where(z > .0, np.maximum(ax_ - (.010 + .32 * np.maximum(y - 1.118, 0)), 1.10 - y), 9.), .004)                                   # the V at the throat
        return d
    parts['jacket'] = dict(f=jacket, lo=(-.47, .80, -.14), hi=(.47, 1.26, .14), res=.0032, tris=15000, bones=('hips', 'spine', 'chest', 'clav', 'uarm', 'farm'), mat='jacket')
    @mirror
    def tee(P): return column(P, [.795, .85, .94, 1.02, 1.08, 1.115, 1.135], [.092, .092, .090, .092, .088, .070, .050], [.070, .070, .068, .070, .066, .056, .044], [.000, .002, .003, .004, .003, .000, -.004], .008)
    parts['tee'] = dict(f=tee, lo=(-.13, .78, -.10), hi=(.13, 1.16, .10), res=.0050, tris=1200, bones=('hips', 'spine', 'chest'), mat='tee', dens=.6)
    # --- jeans
    hip, kne, ank = c['J']['hip'], c['J']['kne'], c['J']['ank']
    @mirror
    def jnbase(P):
        d = column(P, [.700, .745, .800, .850, .895], [.100, .127, .127, .119, .115], [.078, .093, .094, .087, .083], [-.004, -.006, -.006, -.002, .0], .02)
        leg = smin(rcone(P, hip + V(.004, -.03, 0), kne, .0695, .0505), rcone(P, kne, V(.078, .120, -.008), .0505, .0425), .02)
        leg = smin(leg, ell(P, kne + V(0, -.10, -.012), (.047, .095, .050)), .03)
        return smin(d, leg, .036)
    def jeans(P):
        x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; n = fbm(P, 10)
        m = .4 + .9 * fbm(P, 6)
        w = np.sin(y * 78 + z * 70 + n * 5) * gau(y - .405, .045) * (.0008 + .0018 * (z < 0)) * m
        w += np.sin(y * 84 + z * 44 + n * 5) * gau(y - .165, .045) * .0014 * m
        w += np.sin((y - x * 1.1) * 62 + n * 5) * gau(y - .735, .045) * .0014 * m
        return jnbase(P) + w * .6 + n * .0008
    parts['jeans'] = dict(f=jeans, lo=(-.16, .105, -.13), hi=(.16, .91, .13), res=.0038, tris=9000, bones=('hips', 'thigh', 'shin'), mat='jeans')
    def cuff(P):
        r = np.sqrt((P[..., 0] - .078) ** 2 + (P[..., 2] + .009) ** 2); y = P[..., 1]
        n = fbm(P, 14)
        a = np.abs(r - (.0455 + n * .0018)) - .0052 - .0016 * gau(y - .148, .008)
        return smax(smax(a, y - (.153 + n * .002), .004), .108 + n * .002 - y, .004)
    parts['cuff'] = dict(f=cuff, lo=(.01, .09, -.08), hi=(.15, .17, .06), res=.0028, tris=1100, bones=('shin',), mat='cuff', mir=True)
    def ankle(P): return smin(rcone(P, V(.078, .165, -.010), V(.078, .060, -.014), .0315, .0275), ell(P, V(.078, .05, -.02), (.03, .03, .035)), .02)
    parts['skinAnkle'] = dict(f=ankle, lo=(.03, .03, -.07), hi=(.13, .17, .04), res=.0035, tris=500, bones=('shin', 'foot'), mat='ankle', mir=True)
    # --- shoes
    def outline(P):
        z = P[..., 2]; cx = .079 + .006 * np.sin((z + .07) * 11)
        zs = [-.060, -.055, -.046, -.030, -.002, .035, .075, .106, .126, .139, .1475, .1535]; hw = [.012, .0195, .0255, .0295, .0300, .0305, .0358, .0355, .0308, .0240, .0165, .0075]
        return smax(np.abs(P[..., 0] - cx) - np.interp(z, zs, hw), np.maximum(z - .1535, -.0585 - z), .006)
    def sole(P):
        return smax(smax(outline(P) + .0002, P[..., 1] - .0290, .004), .0005 - P[..., 1], .007)
    parts['sole'] = dict(f=sole, lo=(.03, -.004, -.085), hi=(.13, .035, .17), res=.0024, tris=1500, bones=('foot', 'toe'), mat='sole', mir=True)
    def upper(P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        top = np.interp(z, [-.061, -.050, -.036, -.016, .002, .014, .037, .064, .095, .121, .142, .157], [.078, .085, .083, .080, .090, .101, .091, .073, .056, .049, .041, .030])
        d = smax(outline(P) + .0030 + np.clip(y - .03, 0, 1) * .11, y - top, .018)
        d = smax(d, .018 - y, .004)
        op = ell(P, V(.078, .121, -.016), (.0265, .058, .0345))
        d = smax(d, -op, .006)
        for i in range(4):   # laces
            zz = .020 + i * .0148; yy = np.interp(zz, [.012, .035, .060, .090], [.0995, .0895, .0715, .0545])
            d = smin(d, rcone(P, V(.0655, yy - .0035, zz), V(.0925, yy - .0035, zz + .002), .0032, .0032), .0015)
        return d
    parts['shoe'] = dict(f=upper, lo=(.03, .005, -.085), hi=(.13, .12, .17), res=.0025, tris=2100, bones=('foot', 'toe'), mat='shoe', mir=True)
    c['parts'] = parts; c['A'] = A
    return c

# ----------------------------------------------------------- adults in the crowd
def man():
    A = V(.7071, -.7071, 0)
    sho = V(.178, 1.440, -.015); elb = sho + A * .29; wri = elb + A * .255 + V(0, 0, .012)
    c = dict(s=1.25, hand=1.22, J=dict(hips=V(0, .98, 0), spine1=V(0, 1.075, -.004), spine2=V(0, 1.19, -.008), chest=V(0, 1.31, -.012),
             neck=V(0, 1.485, -.02), head=V(0, 1.572, -.008), clav=V(.035, 1.44, -.008), sho=sho, elb=elb, wri=wri,
             hip=V(.088, .935, 0), kne=V(.096, .505, .006), ank=V(.10, .085, -.015), ball=V(.104, .030, .092)))
    parts = {}
    @mirror
    def head(P):  # nobody here has a face
        P = P.copy(); P[..., 0] = np.sqrt(P[..., 0] ** 2 + .010 ** 2) - .002
        d = ell(P, V(0, 1.702, -.006), (.080, .100, .100))
        d = smin(d, ell(P, V(0, 1.652, .022), (.066, .086, .074)), .05)
        d = smin(d, ell(P, V(0, 1.600, .046), (.040, .030, .040)), .045)
        d = smin(d, rcone(P, V(0, 1.42, -.025), V(0, 1.62, -.014), .056, .050), .035)
        return smin(d, ell(P, V(.082, 1.655, -.010), (.009, .029, .018)), .007)
    parts['skinHead'] = dict(f=head, lo=(-.115, 1.43, -.125), hi=(.115, 1.82, .135), res=.0045, tris=1500, bones=('neck', 'head', 'chest'), mat='mhead')
    def hair(P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]; ax_ = np.abs(x); a = np.degrees(np.arctan2(ax_, z + .01))
        d = smin(ell(P, V(.004, 1.722, -.012), (.0935, .1030, .1130)), ell(P, V(-.022, 1.782, .048), (.058, .034, .050)), .05); d = smin(d, ell(P, V(0, 1.640, -.066), (.064, .052, .044)), .04)
        lo = np.interp(a, [0, 25, 48, 60, 74, 84, 98, 112, 140, 180], [1.758, 1.748, 1.722, 1.668, 1.654, 1.694, 1.690, 1.622, 1.592, 1.588])
        d = d + (np.sin(a * .55 + y * 60) * .5 + np.sin(a * .23 - z * 50)) * .0012
        return smax(d, lo - y, .010)
    parts['hair'] = dict(f=hair, lo=(-.115, 1.55, -.14), hi=(.115, 1.85, .13), res=.0045, tris=1500, bones=('head',), mat='mhair')
    ax, tz = A, V(0, 0, 1); nn = np.cross(tz, ax); K = 1.22
    def hand(P):
        def L(a, b, n): return wri + (ax * a + tz * b + nn * n) * K
        d = smin(rcone(P, sho + A * .17, elb, .044, .039), rcone(P, elb, elb + A * .09, .040, .041), .02); d = smin(d, rcone(P, elb + A * .09, wri + A * .012, .041, .026), .03)
        d = smin(d, smin(rcone(P, L(.018, .013, 0), L(.068, .020, 0), .019, .014), rcone(P, L(.018, -.011, 0), L(.066, -.018, 0), .019, .013), .02), .018)
        for zz, ln, st in ((.023, .050, .068), (.008, .057, .071), (-.0075, .052, .069), (-.0215, .042, .063)):
            d = smin(d, rcone(P, L(st, zz, 0), L(st + ln, zz * 1.05, -.012), .0115, .0085), .005)
        return smin(d, rcone(P, L(.022, .020, -.004), L(.070, .054, -.013), .0165, .0095), .012)
    parts['skinHand'] = dict(f=hand, lo=wri + V(-.32, -.18, -.07), hi=wri + V(.16, .32, .10), res=.0045, tris=1300, bones=('uarm', 'farm', 'hand', 'fng', 'thmb'), mat='mhand', mir=True)
    @mirror
    def sb(P):  # a loose short sleeved shirt, tucked in
        d = column(P, [1.00, 1.05, 1.10, 1.18, 1.28, 1.37, 1.425, 1.465, 1.495, 1.515], [.134, .146, .167, .168, .172, .170, .150, .108, .076, .064], [.094, .104, .121, .116, .118, .112, .100, .082, .068, .062], [0, 0, 0, .002, .002, -.002, -.010, -.016, -.018, -.018])
        a = smin(rcone(P, V(.105, 1.405, -.012), sho + V(-.006, -.010, 0), .056, .053), rcone(P, sho + V(-.006, -.010, 0), sho + A * .24, .053, .060), .02); Q = (P - sho) @ A
        return smin(d, smax(a, Q - .225, .006), .030)
    def shirt(P):
        y, z = P[..., 1], P[..., 2]; x = np.abs(P[..., 0]); n = fbm(P, 8); s = (np.stack([x, y, z], -1) - sho) @ A; arm = sstep(0, .06, s)
        w = (1 - arm) * (np.sin(x * 70 + n * 3) * gau(y - 1.07, .05) * .0035 + np.sin((y - x * .7) * 44 + n * 4) * .0016) + arm * np.sin(s * 60 + z * 30 + n * 3) * .0014
        d = sb(P) + w
        cr = np.abs(np.sqrt(x ** 2 + (z + .016) ** 2) - (.064 + .42 * np.clip(1.540 - y, 0, .06))) - .0055
        cr = smax(smax(cr, y - 1.538, .005), 1.488 - y, .005)
        return smax(smin(d, cr, .005), -rcone(P, V(0, 1.48, -.02), V(0, 1.7, -.014), .058, .064), .005)
    parts['shirt'] = dict(f=shirt, lo=(-.42, 1.0, -.17), hi=(.42, 1.56, .17), res=.0060, tris=3400, bones=('hips', 'spine', 'chest', 'clav', 'uarm'), mat='shirt')
    hip, kne = c['J']['hip'], c['J']['kne']
    @mirror
    def tr(P):
        d = column(P, [.86, .92, .98, 1.04, 1.075], [.130, .158, .162, .160, .160], [.098, .114, .118, .118, .118], [-.006, -.010, -.006, 0, 0], .02)
        leg = smin(rcone(P, hip + V(.004, -.04, 0), kne, .086, .061), rcone(P, kne, V(.10, .062, -.008), .061, .054), .05)
        n = fbm(P, 8); y = P[..., 1]
        return smax(smin(d, leg, .035) + np.sin(y * 80 + P[..., 2] * 40 + n * 3) * gau(y - .11, .05) * .0025 + n * .0015, .035 - y, .006)
    parts['trousers'] = dict(f=tr, lo=(-.21, .05, -.15), hi=(.21, 1.10, .15), res=.0068, tris=2600, bones=('hips', 'thigh', 'shin'), mat='trousers')
    def shoe(P):
        d = smin(ell(P, V(.10, .050, -.03), (.040, .055, .055)), ell(P, V(.106, .036, .085), (.044, .036, .085)), .05); return smax(d, .002 - P[..., 1], .006)
    parts['shoe'] = dict(f=shoe, lo=(.03, -.01, -.11), hi=(.18, .13, .20), res=.005, tris=500, bones=('foot', 'toe'), mat='mshoe', mir=True)
    c['parts'] = parts; c['A'] = A
    return c

# --------------------------------------------------------------------- the dog
def dog():
    """a lean, short-haired guard dog, 0.66 m at the withers, facing +z. It has no eyes: nobody here has a face."""
    J = dict(hips=V(0, .585, -.27), sp1=V(0, .600, -.09), sp2=V(0, .600, .12), neck=V(0, .655, .27), head=V(0, .815, .435), jaw=V(0, .795, .480),
             t0=V(0, .595, -.365), t1=V(0, .505, -.440), t2=V(0, .385, -.485), t3=V(0, .270, -.500), t4=V(0, .180, -.490),
             sca=V(.045, .610, .200), sho=V(.078, .470, .300), elb=V(.084, .370, .205), car=V(.085, .165, .230), fpa=V(.085, .040, .245),
             hip=V(.070, .555, -.275), kne=V(.090, .375, -.175), hoc=V(.085, .185, -.365), hpa=V(.085, .040, -.335))
    B = []
    def b(n, p, h, t, r): B.append([n, p, np.array(h, float), np.array(t, float), r])
    b('hips', -1, J['hips'], J['sp1'], .085); b('spine1', 0, J['sp1'], J['sp2'], .085); b('spine2', 1, J['sp2'], J['neck'], .095)
    b('neck', 2, J['neck'], J['head'], .070); b('head', 3, J['head'], V(0, .815, .60), .062); b('jaw', 4, J['jaw'], V(0, .765, .635), .020)
    for i in range(4): b(f'tail{i}', 0 if i == 0 else len(B) - 1, J[f't{i}'], J[f't{i + 1}'], .020)
    for sd, x in (('L', 1), ('R', -1)):
        m = V(x, 1, 1); k = len(B)
        b('scap' + sd, 2, J['sca'] * m, J['sho'] * m, .045); b('fup' + sd, k, J['sho'] * m, J['elb'] * m, .042); b('flo' + sd, k + 1, J['elb'] * m, J['car'] * m, .030); b('fpaw' + sd, k + 2, J['car'] * m, J['fpa'] * m, .026)
    for sd, x in (('L', 1), ('R', -1)):
        m = V(x, 1, 1); k = len(B)
        b('hup' + sd, 0, J['hip'] * m, J['kne'] * m, .058); b('hlo' + sd, k, J['kne'] * m, J['hoc'] * m, .030); b('hme' + sd, k + 1, J['hoc'] * m, J['hpa'] * m, .024); b('hpaw' + sd, k + 2, J['hpa'] * m, (J['hpa'] + V(0, -.015, .045)) * m, .026)
    TL = [J[f't{i}'] for i in range(5)]
    @mirror
    def body(P):
        P = P.copy(); P[..., 0] = np.sqrt(P[..., 0] ** 2 + .006 ** 2) - .001
        d = ell(P, V(0, .515, .165), (.092, .152, .190)); d = smin(d, rcone(P, V(0, .560, .150), V(0, .580, -.110), .098, .072), .06); d = smin(d, rcone(P, V(0, .580, -.110), V(0, .572, -.270), .070, .076), .05); d = smin(d, ell(P, V(0, .565, -.285), (.080, .082, .105)), .05)
        d = smin(d, rcone(P, V(0, .632, .195), V(0, .622, -.05), .044, .036), .05); d = smin(d, rcone(P, V(0, .590, .245), V(0, .790, .415), .086, .058), .07); d = smin(d, rcone(P, V(0, .52, .30), V(0, .74, .43), .060, .040), .05)
        d = smin(d, ell(P, V(0, .828, .462), (.058, .055, .075)), .03); d = smin(d, ell(P, V(.034, .806, .480), (.026, .030, .042)), .02)
        d = smin(d, rcone(P, V(0, .812, .525), V(0, .797, .640), .034, .023), .022); d = smin(d, ell(P, V(0, .803, .660), (.014, .012, .010)), .008)
        d = smin(d, rcone(P, V(0, .782, .500), V(0, .771, .622), .022, .014), .010)
        Q = (P - V(.036, .872, .440)) * V(1, 1, 1.7) + V(.036, .872, .440); d = smin(d, rcone(Q, V(.036, .872, .440), V(.047, .950, .436), .023, .004), .014)
        for i in range(4): d = smin(d, rcone(P, TL[i], TL[i + 1], [.024, .020, .017, .013][i], [.020, .017, .013, .006][i]), .018)
        d = smin(d, ell(P, V(.062, .500, .250), (.046, .105, .078)), .035); d = smin(d, rcone(P, J['sho'], J['elb'], .043, .036), .03); d = smin(d, rcone(P, J['elb'], J['car'], .034, .0205), .02); d = smin(d, rcone(P, J['car'], J['fpa'], .0215, .0200), .012); d = smin(d, ell(P, V(.085, .024, .268), (.029, .024, .043)), .014)
        d = smin(d, ell(P, V(.062, .500, -.245), (.046, .100, .085)), .035); d = smin(d, rcone(P, J['hip'], J['kne'], .070, .043), .035); d = smin(d, rcone(P, J['kne'], J['hoc'], .041, .0175), .022); d = smin(d, rcone(P, J['hoc'], J['hpa'], .0195, .0185), .012); d = smin(d, ell(P, V(.085, .022, -.312), (.028, .022, .041)), .014)
        return smax(d, .001 - P[..., 1], .004)
    def f(P):
        n = fbm(P * V(1, 1, .5), 26); return body(P) + n * .0022
    c = dict(s=.8, J=J, rig=B, parts=dict(dog=dict(f=f, lo=(-.16, -.01, -.54), hi=(.16, .98, .69), res=.0056, tris=7000, bones=('',), mat='fur'))); return c

# ------------------------------------------------------------- what is in the forest
def thing():
    """Two and a half metres of something that has been standing among trees for a long time. Same bones as a man, wrong lengths."""
    A = V(.7071, -.7071, 0); sho = V(.165, 2.02, -.02); elb = sho + A * .56; wri = elb + A * .60 + V(0, 0, .02)
    c = dict(s=1.25, hand=2.0, J=dict(hips=V(0, 1.30, 0), spine1=V(0, 1.42, -.004), spine2=V(0, 1.60, -.012), chest=V(0, 1.80, -.022), neck=V(0, 2.08, -.02), head=V(0, 2.22, .03), clav=V(.03, 2.02, -.01), sho=sho, elb=elb, wri=wri, hip=V(.075, 1.25, 0), kne=V(.082, .67, .012), ank=V(.085, .085, -.015), ball=V(.090, .030, .100)))
    hip, kne = c['J']['hip'], c['J']['kne']; ax, tz = A, V(0, 0, 1); nn = np.cross(tz, ax); K = 2.0
    def arm(P):
        def L(a, b, n): return wri + (ax * a + tz * b + nn * n) * K
        d = smin(rcone(P, V(.07, 2.03, -.02), sho, .055, .046), rcone(P, sho, elb, .042, .030), .03); d = smin(d, rcone(P, elb, wri, .032, .018), .02); d = smin(d, rcone(P, L(.010, .002, 0), L(.055, .002, 0), .024, .024), .02)
        for zz, ln, st in ((.020, .075, .055), (.0065, .090, .058), (-.0070, .082, .056), (-.0195, .062, .050)):
            d = smin(d, smin(rcone(P, L(st, zz, 0), L(st + ln * .5, zz * 1.3, .003), .0115, .0100), rcone(P, L(st + ln * .5, zz * 1.3, .003), L(st + ln, zz * 1.35, -.012), .0100, .0035), .004), .006)
        return smin(d, rcone(P, L(.015, .016, -.004), L(.070, .050, -.018), .013, .005), .012)
    def leg(P):
        d = smin(rcone(P, hip, kne, .062, .038), rcone(P, kne, V(.085, .10, -.012), .040, .024), .03); return smax(smin(d, smin(ell(P, V(.085, .045, -.03), (.030, .046, .046)), ell(P, V(.090, .026, .085), (.034, .024, .100)), .04), .03), .001 - P[..., 1], .004)
    @mirror
    def body(P):
        d = ell(P, V(0, 1.86, -.025), (.150, .230, .098)); d = smin(d, rcone(P, V(0, 1.70, -.02), V(0, 1.36, 0), .092, .070), .07); d = smin(d, ell(P, V(0, 1.30, 0), (.115, .095, .078)), .05); d = smin(d, rcone(P, V(0, 2.02, -.02), V(0, 2.24, .03), .056, .038), .06)
        h = ell(P, V(0, 2.325, .045), (.066, .118, .078)); h = smax(h, -ell(P, V(0, 2.315, .135), (.034, .066, .048)), .030); d = smin(d, h, .035)     # where a face would be there is a hollow
        x, y, z = P[..., 0], P[..., 1], P[..., 2]; rib = np.sin((y + x * .35) * 118) * gau(y - 1.84, .13) * sstep(.02, .07, np.abs(x)) * .0040; d = d + rib
        return smin(smin(d, arm(P), .04), leg(P), .035)
    def f(P):
        q = P * V(1, .16, 1); g = fbm(q, 34); return body(P) + np.abs(g) * .0085 + fbm(P, 9) * .004                                       # grain, like bark, running up the limbs
    c['parts'] = dict(thing=dict(f=f, lo=(-1.36, -.01, -.16), hi=(1.36, 2.47, .24), res=.0092, tris=9000, bones=('',), mat='bark')); c['A'] = A; return c

# ----------------------------------------------------------------------- meshing
def mesh_part(p):
    lo, hi = np.array(p['lo'], float), np.array(p['hi'], float); r = p['res']
    n = np.ceil((hi - lo) / r).astype(int) + 1
    ax = [lo[i] + np.arange(n[i]) * r for i in range(3)]
    G = np.stack(np.meshgrid(*ax, indexing='ij'), -1)
    D = np.concatenate([p['f'](G[i:i + 24].reshape(-1, 3)).reshape(-1, n[1], n[2]) for i in range(0, n[0], 24)])
    D = np.pad(D, 1, constant_values=.02)
    v, f, _, _ = measure.marching_cubes(D, 0); v = (v - 1) * r + lo
    f = f[:, ::-1]
    if len(f) > p['tris']: v, f = fast_simplification.simplify(v.astype(np.float32), f.astype(np.int32), target_count=p['tris'], agg=4)
    v = v.astype(float); e = 6e-4                                         # gradient normals
    N = np.stack([p['f'](v + e * np.eye(3)[i]) - p['f'](v - e * np.eye(3)[i]) for i in range(3)], -1)
    N /= nrm(N)[:, None] + 1e-12
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    if (fn * N[f].mean(1)).sum() < 0: f = f[:, ::-1]
    return v, f.astype(int), N

def ao(P, N, sdf):
    o = np.ones(len(P))
    for h in (.006, .014, .03, .06):
        o -= np.clip(h - sdf(P + N * h), 0, h) / h * .24
    return np.clip(o, 0, 1)

# ---------------------------------------------------------------------- painting
JACKET = V(.049, .089, .123)
def paint(mat, P, N, c, denim):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; ax = np.abs(x); n = fbm(P, 12); n2 = fbm(P, 60, 2); H = np.zeros(len(P)); R = np.full(len(P), .8)
    ln = lambda d, w: 1 - sstep(w * .5, w * 1.1, np.abs(d))
    mix = lambda a, b, t: a * (1 - t)[:, None] + np.asarray(b) * t[:, None]
    J = c['J']; A = c.get('A', V(.7071, -.7071, 0)); Q = np.stack([ax, y, z], -1); s = (Q - J['sho']) @ A
    def dn(P, sc):    # triplanar denim weave, returned as luminance ratio
        w = np.abs(N) ** 4; w /= w.sum(1, keepdims=True); o = 0
        for i, (a, b) in enumerate(((2, 1), (0, 2), (0, 1))):
            o = o + w[:, i] * ndimage.map_coordinates(denim, [(P[:, b] * sc * denim.shape[0]) % denim.shape[0], (P[:, a] * sc * denim.shape[1]) % denim.shape[1]], order=1, mode='grid-wrap')
        return o
    if mat in ('head', 'hand', 'ankle'):
        C = np.tile(V(.735, .590, .480), (len(P), 1)) * (1 + .03 * n + .015 * n2)[:, None]; R[:] = .56
        if mat == 'hand':
            tip = sstep(.10, .135, (Q - J['wri']) @ A); C = mix(C, (.74, .43, .34), .45 * tip); C = mix(C, (.66, .42, .33), .3 * gau((Q - J['wri']) @ A - .07, .012) * (n2 > 0))
        if mat == 'head':
            C = np.tile(V(.745, .605, .495), (len(P), 1)) * (1 + .012 * n + .008 * n2)[:, None]; C = mix(C, (.70, .40, .31), .22 * gau(nrm(Q - V(.106, 1.356, -.006)), .034)); C = mix(C, (.60, .38, .30), .22 * gau(nrm(Q - V(.02, 1.27, .03)), .06)); R[:] = .58
            th = _th(x, z); lo = np.interp(th, EDGE[:, 0], EDGE[:, 1]); C = mix(C, (.20, .062, .030), sstep(.000, .012, y - lo - .004)); H = 0 * n
    elif mat == 'tee': C = np.tile(V(.016, .018, .023), (len(P), 1)) * (1 + .10 * n)[:, None]; R[:] = .92
    elif mat == 'hair':
        f, b, m = hair_flow(P); tl = z < -.142; pa = np.arctan2(x, y - 1.31) ; a = np.where(tl, pa * 1.3, np.where(m > .5, f, b)); st = .5 * np.sin(a * 23 + 2.0 * n) + .5 * np.sin(a * 41 + 1.7 + 1.5 * n); fine = np.sin(a * 150 + 5 * n)
        C = V(.200, .053, .032)[None] * (1 + .045 * st + .018 * fine + .04 * n)[:, None]; cr = np.where(tl, 0, creases(f, CR_F, .030) * m + creases(b, CR_B, .026) * (1 - m)) * sstep(1.532, 1.470, y); C = mix(C, (.150, .034, .017), .30 * cr)
        C = mix(C, (.29, .090, .052), .16 * sstep(1.46, 1.56, y)); C = mix(C, (.16, .045, .022), .30 * sstep(1.40, 1.30, y) * (~tl))
        tie = (nrm((P - V(0, 1.347, -.130)) * V(1, 1, 1.6)) < .0215) * (z < -.122) * (z > -.139); C = mix(C, (.030, .026, .028), .92 * tie); H = st * .00014 + fine * .00005; R[:] = .66 - .03 * st
    elif mat == 'collar':
        wv = 1 + (dn(P, 3.2) / denim.mean() - 1) * .45; C = JACKET[None] * (wv * (1 + .05 * n))[:, None] * .94; e = 4e-4; q = np.stack([ax, y, z], -1); a = np.degrees(np.arctan2(q[:, 0], q[:, 2] + .012)); lo = np.interp(a, [20, 45, 80, 120, 180], [1.126, 1.147, 1.175, 1.187, 1.189]); L = ln(y - lo - .0075, .0014) * (N[:, 1] > .1); C = mix(C, (.150, .21, .25), .40 * L); H = (wv - 1) * .0004 + .0002 * L; R[:] = .86
    elif mat in ('jacket', 'jeans', 'cuff'):
        d = dn(P, 3.2); wv = 1 + (d / denim.mean() - 1) * .45
        if mat == 'jacket':
            C = JACKET[None] * (wv * (1 + .07 * n))[:, None]; arm = arm_mask(Q, J['sho'], .0, .02); front = (z > .02) & (arm < .5); back = (z < -.02) & (arm < .5); g = np.interp(y, [.84, .92, 1.00, 1.08, 1.12, 1.16], [.0190, .0160, .0125, .0095, .0095, .0140])
            L = np.zeros(len(P)); G = np.zeros(len(P)); every = np.ones(len(P), bool)
            def seam(m, dd, two=False, groove=True):
                nonlocal L, G
                dd = np.where(m, dd, 9.); G = np.maximum(G, ln(dd, .0016) * groove); L = np.maximum(L, ln(dd - .0040, .0012))
                if two: L = np.maximum(L, .8 * ln(dd - .0084, .0012))
            col = (y > 1.115) & (arm < .5) & (np.abs(x) < .1) & (nrm(np.stack([ax, z + .012], -1)) > .050) & (y > 1.108 + .35 * np.maximum(.09 - z, 0))
            seam(front & ~col, ax - g - .0165); seam(front & ~col, ax - g + .0010, groove=False)                                                       # button band
            px = np.abs(ax - .068); seam(front & (px < .0275) & (y > 1.05), 1.092 - y, groove=False); seam(front & (px < .027) & (y > 1.03) & (y < 1.09), y - 1.052 - .26 * px)
            seam(front & (y < 1.052) & (y > 1.0), .0255 - px); seam(front & (px < .025) & (y < 1.03), y - 1.000 - .30 * (.025 - px))
            seam(front & (y < 1.000) & (y > .878), ax - (.052 + .12 * (y - .88)))
            seam(front & ~col & (ax > .026), y - 1.0965, two=True); seam(back & ~col, y - 1.105, two=True); seam(back & (y < 1.105) & (y > .878), np.abs(ax - (.058 + .06 * (y - .88))))
            seam(arm < .5, .8755 - y); seam((arm < .5), y - .842, groove=False)
            seam(~col & (((Q - J['sho']) @ ARM_B) > -.085), s - .006 + 2.2 * (z + .008) ** 2, two=True); seam((arm < .9) & ~col & (y > 1.1), np.where(np.abs(ax - .09) < .04, z - .004, 9.)); seam(arm > .5, s - .376); seam(arm > .5, .402 - s, groove=False); seam((arm > .5) & (s < .374) & (z < 0), (Q - J['sho']) @ np.cross(A, V(0, 0, 1)))
            wear = np.clip(fbm(P, 26) * .9 + .35 * n2, 0, 1)
            C = C * (1 - .30 * G)[:, None]; C = mix(C, (.150, .21, .25), .48 * L)
            edge = np.maximum(gau(y - .840, .006) * (arm < .5), np.maximum(gau(s - .397, .006) * (arm > .5), gau(np.where(front, ax - g, 9), .0022))); C = mix(C, (.10, .15, .19), .35 * edge * (.5 + wear))
            C = mix(C, (.08, .125, .165), .22 * wear * gau(s - .22, .06) * (z < 0) * arm); inner = front & (ax < g + .0005) & (z < .088) & (y < 1.12); C = np.where(inner[:, None], C * .30, C); H = -.0006 * G + .0002 * L + (wv - 1) * .0004
            for by in (.858,):   # shank buttons on her right band
                r = np.where(front, nrm(np.stack([-x - g - .0085, y - by], -1)), 9.); b = 1 - sstep(.0052, .0062, r); C = mix(C, (.44, .43, .40), b); H = H + .0016 * b; R = R * (1 - b) + .32 * b
            r = np.where(front, nrm(np.stack([ax - .068, y - 1.0660], -1)), 9.); b = 1 - sstep(.0052, .0062, r); C = mix(C, (.50, .49, .46), b); H = H + .0014 * b; R = R * (1 - b) + .32 * b
        elif mat == 'jeans':
            C = V(.029, .043, .056)[None] * (wv * (1 + .08 * n))[:, None]
            fade = gau(y - .56, .13) * sstep(0, .06, z) * (1 - sstep(.02, .055, np.abs(ax - .072))) + .7 * gau(y - .405, .05) * (z > 0); C = mix(C, (.052, .072, .090), .28 * np.clip(fade, 0, 1))
            sm = np.where(ax > .072, np.abs(z + .004), 9); L = ln(sm - .004, .0011); G = ln(sm, .0016); C = C * (1 - .45 * G)[:, None]; C = mix(C, (.23, .22, .18), .5 * L); H = -.0009 * G + (wv - 1) * .0006
            fx = np.where(z > .03, np.abs(x + .012 * sstep(.76, .72, y) - .012), 9.); L2 = ln(fx, .0012) * (y > .735) * (y < .87); C = mix(C, (.10, .125, .14), .5 * L2); dirt = sstep(.30, .12, y) * np.clip(.4 + n, 0, 1); C = mix(C, (.085, .080, .072), .35 * dirt)
        else:
            C = V(.120, .165, .190)[None] * (wv * (1 + .05 * n))[:, None]; L = ln(y - .140, .0011) + ln(y - .118, .0011); C = mix(C, (.26, .29, .30), .4 * np.clip(L, 0, 1)); C = mix(C, (.10, .095, .085), .35 * np.clip(n + .3, 0, 1)); H = (wv - 1) * .0006
        R[:] = np.where(R < .5, R, .86)
    elif mat == 'sole':
        C = V(.70, .69, .655)[None] * (1 + .06 * n)[:, None]; C = mix(C, (.30, .30, .29), .6 * ln(y - .0245, .0012)); C = mix(C, (.34, .32, .29), .35 * np.clip(n + n2 * .5 + .1, 0, 1)); R[:] = .6
    elif mat == 'shoe':
        C = np.tile(V(.0165, .0165, .019), (len(P), 1)) * (1 + .3 * n2)[:, None]; side = np.abs(N[:, 0]) > .35
        yy = np.interp(z, [-.040, -.012, .002, .014, .024, .046, .078], [.0415, .0455, .0560, .0625, .0610, .0470, .0370]); st = np.where(side & (z > -.040) & (z < .078), 1 - sstep(.0044, .0054, np.abs(y - yy)), 0); C = mix(C, (.72, .71, .68), st)
        C = mix(C, (.50, .49, .47), 1. * ((np.abs(x - .0790) < .0125) & (z > .013) & (z < .074) & (N[:, 1] > .3) & (y > .045))); lace = 0
        for i in range(4):
            zz = .020 + i * .0148; lace = np.maximum(lace, (np.abs(z - zz - .001) < .0046) & (np.abs(x - .0790) < .0165) & (N[:, 1] > .35) & (y > .04))
        C = mix(C, (.72, .71, .67), lace * 1.); H = .0008 * st; C = mix(C, (.10, .095, .085), .25 * np.clip(n, 0, 1) * (y < .04)); R[:] = .78
    elif mat in ('mhead', 'mhand'): C = np.tile(V(.58, .42, .34), (len(P), 1)) * (1 + .03 * n)[:, None]; R[:] = .62
    elif mat == 'mhair': C = np.tile(V(.030, .026, .024), (len(P), 1)) * (1 + .4 * n2)[:, None]; R[:] = .5
    elif mat == 'shirt':
        C = V(.56, .57, .57)[None] * (1 + .05 * n)[:, None]; G = np.maximum(ln(np.where(z > 0, x, 9), .0016), ln(s - .205, .0014)); C = C * (1 - .4 * G)[:, None]; H = -.001 * G; R[:] = .85
    elif mat == 'trousers': C = np.tile(V(.052, .058, .068), (len(P), 1)) * (1 + .10 * n)[:, None]; b = (np.abs(y - 1.052) < .015); C = mix(C, (.012, .012, .012), b * 1.); R[:] = .85
    elif mat == 'fur':
        fl = fbm(P * V(1, 1, .28), 90, 2); C = V(.034, .029, .025)[None] * (1 + .30 * n + .22 * fl)[:, None]; tan = np.clip(np.maximum(sstep(.30, .16, y) * .8, gau(nrm(Q - V(.02, .775, .59)), .07)) + .6 * gau(nrm(Q - V(.05, .44, .33)), .05), 0, 1); C = mix(C, (.120, .072, .040), .72 * tan); C = mix(C, (.090, .080, .070), .35 * sstep(.2, .9, n) * (y > .5)); C = mix(C, (.008, .008, .008), 1. * (nrm(Q - V(0, .803, .664)) < .016)); C = mix(C, (.012, .010, .010), .85 * ln(y - (.789 - .10 * (z - .52)), .0030) * (z > .50) * (ax < .05)); C = mix(C, (.030, .030, .032), .95 * (np.abs((P - V(0, .705, .335)) @ V(0, .70, .714)) < .013) * (y > .55) * (z > .2)); H = fl * .0011; R[:] = .74 + .08 * fl
    elif mat == 'bark':
        q = P * V(1, .14, 1); g = np.abs(fbm(q, 40)); g2 = np.abs(fbm(q, 120, 2)); C = V(.060, .056, .050)[None] * (1 - .85 * gau(g, .07) + .25 * n)[:, None]; C = mix(C, (.150, .150, .135), .55 * sstep(.25, .6, g)); C = mix(C, (.035, .046, .028), .65 * sstep(.10, .55, n) * sstep(-.2, .5, N[:, 1])); C = mix(C, (.006, .006, .006), sstep(.050, .020, nrm((Q - V(0, 2.315, .115)) * V(1, .55, 1)))); H = .0026 * np.clip(g, 0, .3) / .3 + .0006 * g2; R[:] = .88
    elif mat == 'mshoe': C = np.tile(V(.012, .012, .012), (len(P), 1)); R[:] = .35
    return np.clip(C, 0, 1), H, np.clip(R, .05, 1)

def main():
    who, dd, out = sys.argv[1:4]; T = time.time()
    c = dict(girl=girl, man=man, dog=dog, thing=thing)[who](); B = c.get('rig') or make_rig(c); size = int(__import__('os').environ.get('SIZE', 2048)) if who == 'girl' else 512
    dim = np.asarray(Image.open(dd + '/denim_fabric_03_diff.jpg').convert('L'), float) / 255
    dim = np.clip(dim / ndimage.gaussian_filter(dim, 60, mode='wrap') * .5, 0, 1)
    pv, pf, pn, wi, ww, info = [], [], [], [], [], []; off = 0; dens = []; pn_ = []; sd_ = []; FIT = os.environ.get('FIT')
    if FIT:
        for p in c['parts'].values(): p['tris'] = int(p['tris'] * .32); p['res'] *= 1.25
    for name, p in c['parts'].items():
        v, f, N = mesh_part(p); sides = [(1, '')] if not p.get('mir') else [(1, 'L'), (-1, 'R')]
        for sx, sd in sides:
            m = V(sx, 1, 1); vv, nn, ff = v * m, N * m, (f if sx > 0 else f[:, ::-1])
            bn = p['bones'] if not sd else [b + ('' if b in ('neck',) else '') for b in p['bones']]
            BB = [b if (not sd or b[0].endswith(sd)) else ['#'] + b[1:] for b in B]
            i, w = weights(vv, BB, bn, 7. if 'fng' in bn else 5.)
            dens.append(np.full(len(vv), p.get('dens', 1.)))
            pv.append(vv); pn.append(nn); pf.append(ff + off); wi.append(i); ww.append(w); info += [(name, sx)] * len(ff); pn_ += [name] * len(vv); sd_ += [sx if sd else 0] * len(vv); off += len(vv)
        print(name, len(v), len(f), round(time.time() - T, 1), flush=True)
    v, n, f = np.concatenate(pv), np.concatenate(pn), np.concatenate(pf); wi, ww = np.concatenate(wi), np.concatenate(ww)
    if FIT:   # light mesh for the fitter: no unwrap, no paint
        np.savez(FIT, v=v, f=f, n=n, wi=wi, ww=ww, part=np.array(pn_), side=np.array(sd_), bones=np.array([(b[0], b[1], *b[2], *b[3]) for b in B], object), allow_pickle=True); print('fit mesh', len(v), len(f), round(time.time() - T, 1)); return
    dens = np.concatenate(dens); at = xatlas.Atlas(); at.add_mesh((v * dens[:, None]).astype(np.float32), f.astype(np.uint32), n.astype(np.float32))
    co = xatlas.ChartOptions(); co.max_iterations = 1; po = xatlas.PackOptions(); po.resolution = size; po.padding = 6; po.bilinear = True
    at.generate(co, po); vm, fi, uv = at[0]; print('atlas', at.width, at.height, len(vm), round(time.time() - T, 1), flush=True)
    pn_ = np.array(pn_)[vm]; v, n, wi, ww, dens = v[vm], n[vm], wi[vm], ww[vm], dens[vm]; uvp = uv * size
    # rasterise the atlas: per texel barycentric -> bind position
    tid = np.full((size, size), -1, np.int32); bc = np.zeros((size, size, 2), np.float32)
    for t, (a, b, d) in enumerate(uvp[fi]):
        x0, y0 = np.floor(np.minimum(np.minimum(a, b), d) - 1).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(a, b), d) + 1).astype(int)
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, size), min(y1, size)
        X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); dn = (b[0] - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (b[1] - a[1])
        if abs(dn) < 1e-9: continue
        u = ((X - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (Y - a[1])) / dn; w = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / dn
        e = .6 / np.sqrt(abs(dn)); m = (u >= -e) & (w >= -e) & (u + w <= 1 + e); sub = tid[y0:y1, x0:x1]; m &= (sub < 0) | ((u >= 0) & (w >= 0) & (u + w <= 1))
        sub[m] = t; bc[y0:y1, x0:x1][m] = np.stack([u, w], -1)[m]
    print('raster', round(time.time() - T, 1), flush=True)
    alb = np.zeros((size, size, 3)); hgt = np.zeros((size, size)); rgh = np.ones((size, size)); occ = np.ones((size, size)); cov = tid >= 0
    names = np.array([i[0] for i in info]); mirs = np.array([i[1] for i in info])
    parts = c['parts']; full = lambda P: np.minimum.reduce([parts[k]['f'](P if not parts[k].get('mir') else P * np.array([1, 1, 1]) * np.where(P[:, :1] < 0, [-1, 1, 1], 1)) for k in parts])
    for name, p in parts.items():
        ids = np.where((names[np.maximum(tid, 0)] == name) & cov); t = tid[ids]; B2 = bc[ids]; wgt = np.stack([1 - B2.sum(1), B2[:, 0], B2[:, 1]], 1)
        P = (v[fi[t]] * wgt[..., None]).sum(1); N = (n[fi[t]] * wgt[..., None]).sum(1); N /= nrm(N)[:, None] + 1e-9
        if p.get('mir'): P = P * np.stack([mirs[t], np.ones(len(t)), np.ones(len(t))], 1); N = N * np.stack([mirs[t], np.ones(len(t)), np.ones(len(t))], 1)
        C, H, R = paint(p['mat'], P, N, c, dim); alb[ids] = C; hgt[ids] = H; rgh[ids] = R
    print('paint', round(time.time() - T, 1), flush=True)
    ii = ndimage.distance_transform_edt(~cov, return_distances=False, return_indices=True); alb, hgt, rgh, occ = (q[ii[0], ii[1]] for q in (alb, hgt, rgh, occ))
    v0_, n0_ = v.copy(), n.copy()
    sv = v * dens[:, None]; dmap = np.where(cov, dens[fi[np.maximum(tid, 0), 0]], 1.)[ii[0], ii[1]]; a3 = nrm(np.cross(sv[fi[:, 1]] - sv[fi[:, 0]], sv[fi[:, 2]] - sv[fi[:, 0]])).sum(); u1, u2 = uvp[fi[:, 1]] - uvp[fi[:, 0]], uvp[fi[:, 2]] - uvp[fi[:, 0]]; au = np.abs(u1[:, 0] * u2[:, 1] - u1[:, 1] * u2[:, 0]).sum()
    tx = np.sqrt(a3 / au); gx, gy = ndimage.sobel(hgt, 1) / 8 / tx * dmap, ndimage.sobel(hgt, 0) / 8 / tx * dmap
    nx, ny = -gx, -gy; l = np.sqrt(nx ** 2 + ny ** 2 + 1)
    im = lambda q: Image.fromarray(np.clip(q * 255 + .5, 0, 255).astype(np.uint8))
    im(np.sqrt(alb)).save(f'{out}/{who}_a.webp', quality=88, method=4)
    im(np.stack([nx / l * .5 + .5, ny / l * .5 + .5, rgh], -1)).save(f'{out}/{who}_n.webp', quality=90, method=4)
    va = np.concatenate([ao(v0_[i:i + 6000], n0_[i:i + 6000], full) for i in range(0, len(v0_), 6000)])
    if who == 'girl':
        mold = girl_shape.load(); v0 = v; v, JN = girl_shape.apply(v, wi, ww, pn_, B, mold)
        for b, h in zip(B, JN): b[2] = h
        uq, inv = np.unique(np.round(v0, 6), axis=0, return_inverse=True); inv = inv.reshape(-1); fn = np.cross(v[fi[:, 1]] - v[fi[:, 0]], v[fi[:, 2]] - v[fi[:, 0]]); f0 = np.cross(v0[fi[:, 1]] - v0[fi[:, 0]], v0[fi[:, 2]] - v0[fi[:, 0]])
        def vn(q): o = np.zeros((len(uq), 3)); [np.add.at(o, inv[fi[:, k]], q) for k in range(3)]; o /= nrm(o)[:, None] + 1e-12; return o[inv]
        n = n + vn(fn) - vn(f0); n /= nrm(n)[:, None] + 1e-9                                                  # carry the sculpted normals over the mould
    kinds = dict(skinHead=1, skinHand=1, skinAnkle=1, hair=2); names2 = np.zeros(len(v), int); names2[fi.reshape(-1)] = np.repeat([kinds.get(k, 0) for k in names], 3)
    b64 = lambda q: base64.b64encode(q.tobytes()).decode()
    js = dict(n=len(v), bones=[dict(n=b[0], p=int(b[1]), h=[round(float(q), 5) for q in b[2]]) for b in B], pos=b64(v.astype('<f4')),
              nrm=b64(np.clip(np.round(np.c_[n, np.zeros(len(n))] * 127), -127, 127).astype('i1')), uv=b64(uv.astype('<f4')), si=b64(wi.astype('u1')),
              sw=b64(np.round(ww * 255).astype('u1')), ex=b64(np.stack([np.round(va * 255), names2 * 80, names2 * 0, names2 * 0], 1).astype('u1')), idx=b64(fi.astype('<u4')))
    json.dump(js, open(f'{out}/{who}.json', 'w')); print('verts', len(v), 'tris', len(fi), 'texel mm', round(tx * 1000, 2), round(time.time() - T, 1))
main()
