"""Sculpts, unwraps, bakes and rigs the characters.

Everything is modelled as signed distance fields, meshed with marching cubes,
decimated, unwrapped with xatlas and painted per texel from bind-pose position.
usage: build_character.py girl|man <denim_dir> <out_dir>
"""
import sys, json, base64, numpy as np, time
from skimage import measure
from scipy import ndimage
from PIL import Image
import fast_simplification, xatlas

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

# ------------------------------------------------------------------------- girl
def girl():
    A = V(.7071, -.7071, 0)
    sho = V(.128, 1.150, -.008); elb = sho + A * .222; wri = elb + A * .20 + V(0, 0, .012)
    c = dict(s=1., hand=1.0, J=dict(hips=V(0, .80, 0), spine1=V(0, .885, -.004), spine2=V(0, .975, -.006), chest=V(0, 1.07, -.008),
             neck=V(0, 1.185, -.014), head=V(0, 1.262, -.006), clav=V(.03, 1.150, -.005), sho=sho, elb=elb, wri=wri,
             hip=V(.066, .765, 0), kne=V(.074, .415, .006), ank=V(.078, .078, -.012), ball=V(.080, .026, .072)),
             pony=[V(0, 1.352, -.118), V(0, 1.315, -.160), V(0, 1.250, -.176), V(0, 1.176, -.170)])
    parts = {}
    # --- head
    @mirror
    def head(P):
        d = ell(P, V(0, 1.385, -.006), (.093, .108, .108))
        d = smin(d, ell(P, V(0, 1.318, .030), (.070, .070, .072)), .05)      # face mass
        d = smin(d, ell(P, V(0, 1.272, .052), (.037, .028, .036)), .045)     # chin
        d = smin(d, ell(P, V(.050, 1.318, .055), (.026, .028, .030)), .03)   # cheek
        d = smin(d, ell(P, V(0, 1.372, .078), (.060, .020, .026)), .03)      # brow
        d = smax(d, -ell(P, V(.037, 1.347, .124), (.024, .015, .022)), .016) # socket
        d = smin(d, ell(P, V(.036, 1.346, .083), (.0165, .0135, .0165)), .004)  # eyeball lid
        d = smin(d, rcone(P, V(0, 1.352, .094), V(0, 1.324, .1115), .0055, .0085), .012)  # nose
        d = smin(d, ell(P, V(.0075, 1.321, .102), (.0065, .005, .007)), .006)
        d = smin(d, ell(P, V(0, 1.2985, .0905), (.019, .0065, .0085)), .010) # lips
        d = smax(d, -rcone(P, V(-.016, 1.2985, .1005), V(.016, 1.2985, .0995), .0009, .0006), .003)
        neck = rcone(P, V(0, 1.13, -.018), V(0, 1.30, -.012), .046, .040)
        d = smin(d, neck, .028)
        ear = smax(ell(P, V(.094, 1.338, -.010), (.011, .030, .019)), -ell(P, V(.104, 1.342, -.006), (.008, .018, .010)), .004)
        return smin(d, ear, .006)
    parts['skinHead'] = dict(f=head, lo=(-.125, 1.14, -.13), hi=(.125, 1.50, .135), res=.0030, tris=4600, bones=('neck', 'head', 'chest'), mat='head')
    # --- hair
    def hair(P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        cap = ell(P, V(0, 1.386, -.012), (.1035, .116, .119))
        cap = smin(cap, ell(P, V(.010, 1.440, .030), (.070, .050, .072)), .04)
        d = smax(cap, -ell(P, V(.0, 1.300, .112), (.079, .100, .092)), .010)
        d = smax(d, -(y - (1.302 + .30 * np.clip(-z - .02, -.05, .06))), .02)
        # fringe: one heavy mass swept from a side parting over the brow, plus the shorter side
        a, b, e, g = V(.048, 1.474, .046), V(.004, 1.446, .100), V(-.060, 1.404, .094), V(-.095, 1.345, .052)
        fr = smin(smin(rcone(P, a, b, .024, .0235), rcone(P, b, e, .0235, .019), .018), rcone(P, e, g, .019, .0075), .018)
        fr2 = smin(rcone(P, a, V(.074, 1.425, .078), .022, .018), rcone(P, V(.074, 1.425, .078), V(.097, 1.350, .045), .018, .0075), .02)
        d = smin(d, smin(fr, fr2, .008), .014)
        for sx in (1, -1):   # locks falling in front of the ears
            l = smin(rcone(P, V(sx * .096, 1.385, .032), V(sx * .093, 1.315, .038), .0125, .0085), rcone(P, V(sx * .093, 1.315, .038), V(sx * .082, 1.262, .046), .0085, .0022), .01)
            d = smin(d, l, .010)
        d = smin(d, rcone(P, V(0, 1.375, -.10), V(0, 1.352, -.128), .060, .022), .035)
        p = smin(rcone(P, V(0, 1.350, -.134), V(0, 1.318, -.162), .016, .037), rcone(P, V(0, 1.318, -.162), V(0, 1.245, -.176), .037, .031), .02)
        p = smin(p, rcone(P, V(0, 1.245, -.176), V(.006, 1.176, -.168), .031, .007), .02)
        d = smin(d, p, .007)
        q = P - V(0, 1.352, -.12); an = np.arctan2(q[..., 0], q[..., 1] + .02)
        g = np.where(z < -.135, np.arctan2(x, z + .165) * 1.6, an * 3.2)
        st = np.sin(g * 7 + 4 * fbm(P, 7)) * .0011 + np.sin(g * 19 + 6 * fbm(P, 11)) * .0005
        return d + st + fbm(P, 10) * .0030
    parts['hair'] = dict(f=hair, lo=(-.14, 1.17, -.23), hi=(.14, 1.55, .15), res=.0032, tris=6200, bones=('head', 'pony'), mat='hair')
    # --- hands (left, mirrored)
    ax = A; tz = V(0, 0, 1); nn = np.cross(tz, ax)   # back of hand
    def hand(P):
        w = wri
        def L(a, b, n): return w + ax * a + tz * b + nn * n
        d = rcone(P, L(-.055, 0, 0), L(.008, 0, 0), .0215, .021)
        palm = smin(rcone(P, L(.018, .013, 0), L(.066, .0215, 0), .0165, .0125), rcone(P, L(.018, -.011, 0), L(.064, -.0185, 0), .0165, .0115), .02)
        palm = smin(palm, rcone(P, L(.03, 0, .002), L(.066, 0, 0), .0155, .0125), .02)
        d = smin(d, palm, .018)
        for zz, ln, st in ((.0235, .050, .068), (.0080, .057, .071), (-.0075, .052, .069), (-.0215, .042, .063)):
            m = L(st + ln * .52, zz * 1.06, -.004); e = L(st + ln, zz * 1.05, -.017)
            f = smin(rcone(P, L(st - .006, zz, 0), m, .0098, .0086), rcone(P, m, e, .0086, .0070), .003)
            d = smin(d, f, .0045)
        t1 = L(.022, .020, -.004); t2 = L(.046, .043, -.010); t3 = L(.071, .055, -.013)
        d = smin(d, smin(rcone(P, t1, t2, .0145, .0105), rcone(P, t2, t3, .0105, .0080), .004), .012)
        return d
    parts['skinHand'] = dict(f=hand, lo=wri + V(-.05, -.14, -.05), hi=wri + V(.13, .05, .08), res=.0024, tris=2600, bones=('farm', 'hand', 'fng', 'thmb'), mat='hand', mir=True)
    # --- jacket
    def folds(P):
        x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]
        s = (P * V(1, 1, 1) - 0); s = ((np.stack([x, y, z], -1) - sho) @ A)       # along the arm
        arm = sstep(.0, .05, s)
        n = fbm(P, 9); m = .5 + .8 * fbm(P, 6)
        e = np.sin(s * 135 + z * 85 + n * 6) * gau(s - .222, .040) * .0022 * m
        e += np.sin(s * 95 - z * 70 + n * 6) * gau(s - .35, .05) * .0016 * m
        e += np.sin(s * 90 + z * 110 + n * 5) * gau(s - .05, .05) * .0014 * m
        t = np.sin(y * 70 + x * 60 * np.sign(P[..., 0] + 1e-6) + n * 7) * gau(y - .930, .050) * .0022 * m
        t += np.sin((y + x * .8) * 70 + n * 6) * gau(x - .10, .05) * gau(y - 1.06, .07) * .0018 * m
        return arm * e + (1 - arm) * t + n * .0026
    @mirror
    def jbase(P):
        ys = [.838, .880, .940, 1.00, 1.06, 1.11, 1.150, 1.182, 1.205]
        d = column(P, ys, [.131, .128, .123, .125, .134, .137, .118, .076, .054], [.099, .097, .093, .096, .101, .098, .084, .064, .052],
                   [.002, .001, .0, .001, .002, -.001, -.007, -.012, -.014])
        arm = smin(rcone(P, V(.088, 1.138, -.007), sho, .042, .0445), rcone(P, sho, elb, .0445, .0420), .02)
        arm = smin(arm, rcone(P, elb, wri - A * .012, .0420, .0355), .012)
        return smin(d, arm, .024)
    def jacket(P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        Q = np.stack([np.abs(x), y, z], -1); s = (Q - sho) @ A; arm = sstep(.0, .05, s)
        d = jbase(P) + folds(P) * sstep(.0, 1, 1)
        d = d - (1 - arm) * .0034 * (1 - sstep(.876, .880, y))                        # hem band
        d = d - .0032 * sstep(.372, .376, s)                                           # cuff
        front = sstep(.03, .05, z) * (1 - arm)
        d = d - .0026 * front * (1 - sstep(.0165, .0185, np.abs(x)))                   # placket
        px = np.abs(np.abs(x) - .070); fl = np.maximum(px - .028, np.maximum(y - 1.108, (1.066 + .30 * px - .000) - y - .008))
        d = d - .0030 * front * (1 - sstep(-.0012, .0012, fl))                         # pocket flap
        bd = np.maximum(px - .027, np.maximum(y - 1.09, (1.004 + .35 * (.027 - px)) - y))
        d = d - .0012 * front * (1 - sstep(-.0012, .0012, bd))
        # collar: turned-down band plus two points
        r = np.sqrt((x / 1.0) ** 2 + ((z + .012) / .96) ** 2)
        gap = sstep(.010, .020, np.abs(x)) + (z < .02)
        lift = 1.196 + .10 * np.clip(-z - .0, -.06, .05)
        cr = np.abs(r - (.062 + .42 * np.clip(lift + .020 - y, -.02, .06))) - .0042
        cr = smax(smax(cr, y - (lift + .021), .005), (lift - .022) - y, .005)
        cr = np.where(gap > .5, cr, .02)
        pts = 9.
        for sx in (1, -1):
            a, b, e = V(sx * .014, 1.184, .056), V(sx * .052, 1.196, .040), V(sx * .050, 1.140, .086)
            f = smin(rcone(P, a, e, .0072, .0052), rcone(P, b, e, .0085, .0052), .02)
            f = smin(f, rcone(P, (a + b) / 2, e, .0075, .0055), .02); pts = np.minimum(pts, f)
        col = smin(cr, pts, .010)
        d = smin(d, col, .005)
        return smax(d, -rcone(P, V(0, 1.17, -.014), V(0, 1.30, -.012), .050, .058), .005)
    parts['jacket'] = dict(f=jacket, lo=(-.47, .80, -.14), hi=(.47, 1.25, .14), res=.0040, tris=13500, bones=('hips', 'spine', 'chest', 'clav', 'uarm', 'farm'), mat='jacket')
    # --- jeans
    hip, kne, ank = c['J']['hip'], c['J']['kne'], c['J']['ank']
    @mirror
    def jnbase(P):
        d = column(P, [.700, .745, .800, .850, .895], [.100, .127, .127, .119, .115], [.078, .093, .094, .087, .083], [-.004, -.006, -.006, -.002, .0], .02)
        leg = smin(rcone(P, hip + V(.004, -.03, 0), kne, .0695, .0505), rcone(P, kne, V(.078, .120, -.008), .0505, .0425), .02)
        leg = smin(leg, ell(P, kne + V(0, -.10, -.012), (.047, .095, .050)), .03)
        return smin(d, leg, .022)
    def jeans(P):
        x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; n = fbm(P, 10)
        m = .4 + .9 * fbm(P, 6)
        w = np.sin(y * 105 + z * 95 + n * 7) * gau(y - .405, .045) * (.0014 + .0018 * (z < 0)) * m
        w += np.sin(y * 115 + z * 60 + n * 8) * gau(y - .165, .045) * .0022 * m
        w += np.sin((y - x * 1.1) * 85 + n * 6) * gau(y - .735, .045) * .0018 * m
        return jnbase(P) + w + n * .0026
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
        zs = [-.074, -.066, -.045, -.01, .03, .070, .105, .130, .143, .148]; hw = [.001, .020, .0295, .0300, .0305, .0365, .0365, .0285, .0155, .001]
        return np.abs(P[..., 0] - cx) - np.interp(z, zs, hw)
    def sole(P):
        return smax(smax(outline(P) - .0020, P[..., 1] - .0215, .004), .0005 - P[..., 1], .003)
    parts['sole'] = dict(f=sole, lo=(.03, -.004, -.085), hi=(.13, .03, .16), res=.0026, tris=900, bones=('foot', 'toe'), mat='sole', mir=True)
    def upper(P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        top = np.interp(z, [-.075, -.060, -.030, .0, .030, .060, .100, .135, .15], [.083, .086, .078, .074, .073, .062, .048, .038, .028])
        d = smax(outline(P) + .0045 + np.clip(y - .03, 0, 1) * .16, y - top, .020)
        d = smax(d, .012 - y, .004)
        op = ell(P, V(.078, .105, -.022), (.0265, .055, .037))
        d = smax(d, -op, .006)
        for i in range(4):   # laces
            zz = .022 + i * .0155; yy = np.interp(zz, [.0, .030, .060, .100], [.0745, .0735, .0625, .048])
            d = smin(d, rcone(P, V(.060, yy - .003, zz), V(.097, yy - .003, zz + .002), .0030, .0030), .0015)
        return d
    parts['shoe'] = dict(f=upper, lo=(.03, .005, -.085), hi=(.13, .10, .16), res=.0025, tris=2100, bones=('foot', 'toe'), mat='shoe', mir=True)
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
    def head(P):
        d = ell(P, V(0, 1.700, -.004), (.080, .102, .102))
        d = smin(d, ell(P, V(0, 1.640, .030), (.062, .072, .068)), .05)
        d = smin(d, ell(P, V(0, 1.590, .056), (.034, .024, .032)), .04)
        d = smin(d, ell(P, V(0, 1.690, .074), (.056, .017, .024)), .03)
        d = smax(d, -ell(P, V(.034, 1.668, .116), (.022, .014, .020)), .014)
        d = smin(d, rcone(P, V(0, 1.674, .090), V(0, 1.640, .112), .0065, .0105), .012)
        d = smin(d, rcone(P, V(0, 1.42, -.025), V(0, 1.62, -.014), .058, .053), .03)
        return smin(d, ell(P, V(.083, 1.655, -.008), (.010, .030, .018)), .006)
    parts['skinHead'] = dict(f=head, lo=(-.115, 1.43, -.125), hi=(.115, 1.82, .135), res=.0045, tris=1500, bones=('neck', 'head', 'chest'), mat='mhead')
    def hair(P):
        d = ell(P, V(0, 1.712, -.012), (.090, .106, .110)); d = smax(d, -ell(P, V(0, 1.640, .100), (.082, .092, .085)), .012)
        return smax(d, 1.635 + .22 * np.clip(P[..., 2] + .05, -.05, .1) - P[..., 1], .012) + fbm(P, 18) * .003
    parts['hair'] = dict(f=hair, lo=(-.11, 1.58, -.14), hi=(.11, 1.84, .12), res=.005, tris=900, bones=('head',), mat='mhair')
    ax, tz = A, V(0, 0, 1); nn = np.cross(tz, ax); K = 1.22
    def hand(P):
        def L(a, b, n): return wri + (ax * a + tz * b + nn * n) * K
        d = rcone(P, L(-.05, 0, 0), L(.01, 0, 0), .025, .024)
        d = smin(d, smin(rcone(P, L(.018, .013, 0), L(.068, .020, 0), .019, .014), rcone(P, L(.018, -.011, 0), L(.066, -.018, 0), .019, .013), .02), .018)
        for zz, ln, st in ((.023, .050, .068), (.008, .057, .071), (-.0075, .052, .069), (-.0215, .042, .063)):
            d = smin(d, rcone(P, L(st, zz, 0), L(st + ln, zz * 1.05, -.012), .0115, .0085), .005)
        return smin(d, rcone(P, L(.022, .020, -.004), L(.070, .054, -.013), .0165, .0095), .012)
    parts['skinHand'] = dict(f=hand, lo=wri + V(-.06, -.18, -.06), hi=wri + V(.16, .06, .10), res=.004, tris=700, bones=('farm', 'hand', 'fng', 'thmb'), mat='mhand', mir=True)
    @mirror
    def sb(P):
        d = column(P, [1.00, 1.06, 1.14, 1.22, 1.32, 1.40, 1.45, 1.49, 1.515], [.158, .160, .152, .158, .176, .176, .150, .088, .066], [.118, .116, .106, .110, .120, .115, .100, .076, .064],
                   [0, 0, 0, .002, .004, 0, -.008, -.016, -.018])
        a = smin(rcone(P, V(.125, 1.43, -.01), sho, .056, .060), rcone(P, sho, elb, .060, .050), .02)
        return smin(d, smin(a, rcone(P, elb, wri - A * .02, .050, .038), .012), .035)
    def shirt(P):
        y, z = P[..., 1], P[..., 2]; x = np.abs(P[..., 0]); n = fbm(P, 8); s = (np.stack([x, y, z], -1) - sho) @ A; arm = sstep(0, .06, s)
        w = arm * (np.sin(s * 110 + z * 50 + n * 3) * gau(s - .28, .08) * .005 + np.sin(s * 90 + n * 3) * gau(s - .05, .06) * .003)
        w += (1 - arm) * (np.sin(y * 60 + x * 40 + n * 5) * gau(y - 1.08, .06) * .006 + np.sin((y + x) * 48 + n * 4) * .002)
        d = sb(P) + w + n * .003 - .004 * sstep(.50, .505, s)
        cr = np.abs(np.sqrt(x ** 2 + (z + .016) ** 2) - (.066 + .35 * np.clip(1.535 - y, 0, .05))) - .005
        cr = smax(smax(cr, y - 1.536, .005), 1.492 - y, .005)
        return smax(smin(d, cr, .006), -rcone(P, V(0, 1.48, -.02), V(0, 1.7, -.014), .060, .066), .005)
    parts['shirt'] = dict(f=shirt, lo=(-.62, .97, -.17), hi=(.62, 1.56, .17), res=.0068, tris=3600, bones=('hips', 'spine', 'chest', 'clav', 'uarm', 'farm'), mat='shirt')
    hip, kne = c['J']['hip'], c['J']['kne']
    @mirror
    def tr(P):
        d = column(P, [.86, .92, .98, 1.04, 1.085], [.135, .164, .165, .157, .154], [.10, .118, .120, .113, .110], [-.004, -.006, -.004, 0, 0], .02)
        leg = smin(rcone(P, hip + V(.006, -.04, 0), kne, .090, .066), rcone(P, kne, V(.10, .075, -.006), .066, .060), .03)
        n = fbm(P, 8); y = P[..., 1]
        return smin(d, leg, .03) + np.sin(y * 90 + P[..., 2] * 40 + n * 3) * (gau(y - .5, .07) + gau(y - .14, .07)) * .004 + n * .003
    parts['trousers'] = dict(f=tr, lo=(-.21, .05, -.15), hi=(.21, 1.10, .15), res=.0068, tris=2600, bones=('hips', 'thigh', 'shin'), mat='trousers')
    def shoe(P):
        d = smin(ell(P, V(.10, .050, -.03), (.040, .055, .055)), ell(P, V(.106, .036, .085), (.044, .036, .085)), .05); return smax(d, .002 - P[..., 1], .006)
    parts['shoe'] = dict(f=shoe, lo=(.03, -.01, -.11), hi=(.18, .13, .20), res=.005, tris=500, bones=('foot', 'toe'), mat='mshoe', mir=True)
    c['parts'] = parts; c['A'] = A
    return c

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
def paint(mat, P, N, c, denim):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; ax = np.abs(x); n = fbm(P, 12); n2 = fbm(P, 60, 2); H = np.zeros(len(P)); R = np.full(len(P), .8)
    ln = lambda d, w: 1 - sstep(w * .5, w * 1.1, np.abs(d))
    mix = lambda a, b, t: a * (1 - t)[:, None] + np.asarray(b) * t[:, None]
    J = c['J']; A = c['A']; Q = np.stack([ax, y, z], -1); s = (Q - J['sho']) @ A
    def dn(P, sc):    # triplanar denim weave, returned as luminance ratio
        w = np.abs(N) ** 4; w /= w.sum(1, keepdims=True); o = 0
        for i, (a, b) in enumerate(((2, 1), (0, 2), (0, 1))):
            o = o + w[:, i] * ndimage.map_coordinates(denim, [(P[:, b] * sc * denim.shape[0]) % denim.shape[0], (P[:, a] * sc * denim.shape[1]) % denim.shape[1]], order=1, mode='grid-wrap')
        return o
    if mat in ('head', 'hand', 'ankle'):
        C = np.tile(V(.690, .505, .400), (len(P), 1)) * (1 + .05 * n + .03 * n2)[:, None]; R[:] = .56
        if mat == 'hand':
            tip = sstep(.10, .135, (Q - J['wri']) @ A); C = mix(C, (.74, .43, .34), .45 * tip); C = mix(C, (.66, .42, .33), .3 * gau((Q - J['wri']) @ A - .07, .012) * (n2 > 0))
        if mat == 'head':
            C = mix(C, (.78, .40, .31), .13 * gau(nrm((Q - V(.050, 1.318, .085)) / V(1, .8, 1)), .026))
            C = mix(C, (.78, .42, .33), .12 * gau(nrm(Q - V(0, 1.322, .115)), .014))
            C = mix(C, (.70, .36, .28), .2 * gau(nrm(Q - V(.1, 1.338, -.01)), .03))
            fr = (noise(P, 260) > .62) * gau(nrm((Q - V(.03, 1.330, .1)) / V(1.3, .7, 1)), .03); C = mix(C, (.55, .30, .19), .35 * fr)
            lip = gau((y - 1.2985) / 1.0, .0062) * sstep(.021, .012, ax) * sstep(.08, .09, z); C = mix(C, (.58, .33, .27), .30 * lip)
            C = mix(C, (.34, .18, .14), .42 * ln(y - 1.2985, .0011) * sstep(.019, .012, ax) * (z > .085)); R -= .1 * lip
            ey = np.sqrt(((ax - .0360) / .0098) ** 2 + ((y - 1.3462) / (.0052 - .10 * np.maximum(0, np.abs(ax - .0360) - .003))) ** 2); eye = (1 - sstep(.70, 1.15, ey)) * (z > .07)
            C = mix(C, (.42, .27, .21), .30 * gau(ey - .6, 1.6) * (z > .07)); C = mix(C, (.030, .024, .022), .90 * eye); R = R * (1 - eye) + .20 * eye
            br = gau(y - (1.3725 - .12 * np.maximum(0, ax - .042) + .05 * np.minimum(0, ax - .03)), .0042) * sstep(.016, .022, ax) * sstep(.062, .050, ax) * (z > .05); C = mix(C, (.42, .17, .08), .42 * br * (.7 + .3 * n2))
            sc = sstep(1.40, 1.43, y + .4 * np.maximum(-z, 0)); C = mix(C, (.36, .13, .06), sc)
    elif mat == 'hair':
        q = P - V(0, 1.352, -.12); g = np.where(z < -.135, np.arctan2(x, z + .165) * 1.6, np.arctan2(q[:, 0], q[:, 1] + .02) * 3.2)
        st = .5 * np.sin(g * 27 + 5 * fbm(P, 14)) + .5 * np.sin(g * 74 + 7 * fbm(P, 22)); fine = np.sin(g * 190 + 9 * n)
        C = V(.262, .070, .031)[None] * (1 + .16 * st + .10 * fine + .16 * n)[:, None]; C = mix(C, (.40, .125, .052), .22 * np.clip(st, 0, 1))
        tie = gau(nrm(P - V(0, 1.351, -.133)) - .016, .006) * (z < -.125); C = mix(C, (.035, .035, .045), .9 * (tie > .5)); H = st * .0004 + fine * .0002; R[:] = .58 - .05 * st
    elif mat in ('jacket', 'jeans', 'cuff'):
        d = dn(P, 3.2); wv = d / denim.mean()
        if mat == 'jacket':
            C = V(.090, .158, .226)[None] * (wv ** 1.0 * (1 + .14 * n))[:, None]; arm = sstep(.02, .05, s); front = (z > .02) & (arm < .5); back = (z < -.02) & (arm < .5)
            L = np.zeros(len(P)); G = np.zeros(len(P))
            def seam(dd, two=True):
                nonlocal L, G
                G = np.maximum(G, ln(dd, .0016)); dash = .0
                L = np.maximum(L, ln(dd - .0042, .0011)); 
                if two: L = np.maximum(L, ln(dd - .0082, .0011))
            fz = lambda m, dd, **k: seam(np.where(m, dd, 9.), **k)
            fz(front, ax - .0180, two=False); fz(front, .0180 - ax + .0, two=False)
            px = np.abs(ax - .070); fz(front & (px < .0285), 1.108 - y, two=False)
            fl = (y - (1.058 + .30 * px)); fz(front & (px < .0285) & (y > 1.05), fl, two=False)
            fz(front & (y < 1.108), (1.117 - y), two=True) if False else None
            va = ax - (.046 + .10 * (y - .88)); vb = (.096 + .03 * (y - .88)) - ax; m = front & (y < 1.06) & (y > .878)
            fz(m, va, two=False); fz(m, vb, two=False); fz(front & (ax > .02) & (y > 1.1), y - 1.1185); fz(back, y - 1.105); fz(back & (y < 1.105) & (y > .878), np.abs(ax - (.058 + .06 * (y - .88))) + .0)
            fz(arm < .5, .8755 - y, two=False); fz(arm < .5, y - .844, two=False)
            fz(np.ones(len(P), bool), s - .012 + .25 * (z + .008) ** 2 * 20); fz(arm > .5, s - .374, two=False); fz((arm > .5) & (s < .374), np.where(z < 0, (Q - J['sho']) @ np.cross(A, V(0, 0, 1)), 9.))
            fz(arm > .5, .396 - s, two=False)
            wear = np.clip(fbm(P, 26) * .9 + .35 * n2, 0, 1)
            C = C * (1 - .50 * G)[:, None]; C = mix(C, (.33, .39, .42), .60 * L * (.75 + .25 * np.sin((x + y + z) * 1500)))
            edge = np.maximum(gau(y - .840, .006) * (arm < .5), np.maximum(gau(s - .397, .006), gau(np.where(front, ax - .0185, 9), .0022))); C = mix(C, (.26, .35, .42), .5 * edge * (.5 + wear))
            C = mix(C, (.19, .28, .35), .30 * wear * gau(s - .22, .06) * (z < 0)); H = -.0010 * G + .0004 * L + (wv - 1) * .0007
            for by in (1.150, 1.086, 1.022, .958, .894, .858):   # shank buttons
                r = np.where(front, nrm(np.stack([x + .000, y - by], -1)), 9.); b = 1 - sstep(.0052, .0062, r); C = mix(C, (.44, .43, .40), b); H = H + .0016 * b; R = R * (1 - b) + .32 * b
            r = np.where(front, nrm(np.stack([ax - .070, y - 1.0725], -1)), 9.); b = 1 - sstep(.0045, .0055, r); C = mix(C, (.50, .49, .46), b); H = H + .0014 * b; R = R * (1 - b) + .32 * b
        elif mat == 'jeans':
            C = V(.036, .056, .082)[None] * (wv ** 1.1 * (1 + .18 * n))[:, None]
            fade = gau(y - .56, .13) * sstep(0, .06, z) * (1 - sstep(.02, .055, np.abs(ax - .072))) + .7 * gau(y - .405, .05) * (z > 0); C = mix(C, (.095, .135, .172), .40 * np.clip(fade, 0, 1))
            sm = np.where(ax > .072, np.abs(z + .004), 9); L = ln(sm - .004, .0011); G = ln(sm, .0016); C = C * (1 - .45 * G)[:, None]; C = mix(C, (.23, .22, .18), .5 * L); H = -.0009 * G + (wv - 1) * .0006
            dirt = sstep(.30, .12, y) * np.clip(.4 + n, 0, 1); C = mix(C, (.085, .080, .072), .35 * dirt)
        else:
            C = V(.150, .205, .245)[None] * (wv * (1 + .1 * n))[:, None]; L = ln(y - .140, .0011) + ln(y - .118, .0011); C = mix(C, (.40, .42, .42), .5 * np.clip(L, 0, 1)); C = mix(C, (.10, .095, .085), .35 * np.clip(n + .3, 0, 1)); H = (wv - 1) * .0006
        R[:] = np.where(R < .5, R, .86)
    elif mat == 'sole':
        C = V(.70, .69, .655)[None] * (1 + .06 * n)[:, None]; C = mix(C, (.02, .02, .02), ln(y - .0175, .0014)); C = mix(C, (.26, .24, .21), .55 * np.clip(n + n2 * .5 + .1, 0, 1)); R[:] = .6
    elif mat == 'shoe':
        C = np.tile(V(.0165, .0165, .019), (len(P), 1)) * (1 + .3 * n2)[:, None]; side = np.abs(N[:, 0]) > .35
        yy = np.interp(z, [-.062, -.030, .0, .030, .060], [.050, .046, .040, .047, .030]); st = np.where(side & (z > -.062) & (z < .060), 1 - sstep(.0033, .0043, np.abs(y - yy)), 0); C = mix(C, (.72, .71, .68), st)
        lace = 0
        for i in range(4):
            zz = .022 + i * .0155; lace = np.maximum(lace, (np.abs(z - zz - .001) < .0036) & (np.abs(x - .0785) < .0225) & (N[:, 1] > .1) & (y > .04))
        C = mix(C, (.72, .71, .67), lace * 1.); H = .0008 * st; C = mix(C, (.10, .095, .085), .25 * np.clip(n, 0, 1) * (y < .04)); R[:] = .78
    elif mat in ('mhead', 'mhand'): C = np.tile(V(.58, .42, .34), (len(P), 1)) * (1 + .06 * n)[:, None]; R[:] = .6
    elif mat == 'mhair': C = np.tile(V(.030, .026, .024), (len(P), 1)) * (1 + .4 * n2)[:, None]; R[:] = .5
    elif mat == 'shirt':
        C = V(.56, .57, .57)[None] * (1 + .05 * n)[:, None]; G = np.maximum(ln(np.where(z > 0, x, 9), .0018), ln(s - .505, .002)); C = C * (1 - .4 * G)[:, None]; H = -.001 * G; R[:] = .85
    elif mat == 'trousers': C = np.tile(V(.040, .046, .058), (len(P), 1)) * (1 + .15 * n)[:, None]; b = (np.abs(y - 1.045) < .016); C = mix(C, (.012, .012, .012), b * 1.); R[:] = .85
    elif mat == 'mshoe': C = np.tile(V(.012, .012, .012), (len(P), 1)); R[:] = .35
    return np.clip(C, 0, 1), H, np.clip(R, .05, 1)

def main():
    who, dd, out = sys.argv[1:4]; T = time.time()
    c = girl() if who == 'girl' else man(); B = make_rig(c); size = 2048 if who == 'girl' else 512
    dim = np.asarray(Image.open(dd + '/denim_fabric_03_diff.jpg').convert('L'), float) / 255
    dim = np.clip(dim / ndimage.gaussian_filter(dim, 60, mode='wrap') * .5, 0, 1)
    pv, pf, pn, wi, ww, info = [], [], [], [], [], []; off = 0; fs = []
    for name, p in c['parts'].items():
        v, f, N = mesh_part(p); sides = [(1, '')] if not p.get('mir') else [(1, 'L'), (-1, 'R')]
        for sx, sd in sides:
            m = V(sx, 1, 1); vv, nn, ff = v * m, N * m, (f if sx > 0 else f[:, ::-1])
            bn = p['bones'] if not sd else [b + ('' if b in ('neck',) else '') for b in p['bones']]
            BB = [b if (not sd or b[0].endswith(sd)) else ['#'] + b[1:] for b in B]
            i, w = weights(vv, BB, bn, 7. if 'fng' in bn else 5.)
            pv.append(vv); pn.append(nn); pf.append(ff + off); wi.append(i); ww.append(w); info += [(name, sx)] * len(ff); off += len(vv)
        print(name, len(v), len(f), round(time.time() - T, 1), flush=True)
    v, n, f = np.concatenate(pv), np.concatenate(pn), np.concatenate(pf); wi, ww = np.concatenate(wi), np.concatenate(ww)
    at = xatlas.Atlas(); at.add_mesh(v.astype(np.float32), f.astype(np.uint32), n.astype(np.float32))
    co = xatlas.ChartOptions(); co.max_iterations = 1; po = xatlas.PackOptions(); po.resolution = size; po.padding = 4; po.bilinear = True
    at.generate(co, po); vm, fi, uv = at[0]; print('atlas', at.width, at.height, len(vm), round(time.time() - T, 1), flush=True)
    v, n, wi, ww = v[vm], n[vm], wi[vm], ww[vm]; uvp = uv * size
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
        k = 4 if size > 1000 else 1; o = ao(P[::k], N[::k], full); occ[ids] = np.repeat(o, k)[:len(P)]
    print('paint', round(time.time() - T, 1), flush=True)
    ii = ndimage.distance_transform_edt(~cov, return_distances=False, return_indices=True); alb, hgt, rgh, occ = (q[ii[0], ii[1]] for q in (alb, hgt, rgh, occ))
    occ = ndimage.gaussian_filter(occ, 2.)
    a3 = nrm(np.cross(v[fi[:, 1]] - v[fi[:, 0]], v[fi[:, 2]] - v[fi[:, 0]])).sum(); u1, u2 = uvp[fi[:, 1]] - uvp[fi[:, 0]], uvp[fi[:, 2]] - uvp[fi[:, 0]]; au = np.abs(u1[:, 0] * u2[:, 1] - u1[:, 1] * u2[:, 0]).sum()
    tx = np.sqrt(a3 / au); gx, gy = ndimage.sobel(hgt, 1) / 8 / tx, ndimage.sobel(hgt, 0) / 8 / tx
    nx, ny = -gx, -gy; l = np.sqrt(nx ** 2 + ny ** 2 + 1)
    im = lambda q: Image.fromarray(np.clip(q * 255 + .5, 0, 255).astype(np.uint8))
    im(np.sqrt(alb)).save(f'{out}/{who}_a.webp', quality=88, method=4)
    im(np.stack([nx / l * .5 + .5, ny / l * .5 + .5, rgh], -1)).save(f'{out}/{who}_n.webp', quality=90, method=4)
    va = occ[np.clip(uvp[:, 1].astype(int), 0, size - 1), np.clip(uvp[:, 0].astype(int), 0, size - 1)]
    kinds = dict(skinHead=1, skinHand=1, skinAnkle=1, hair=2); names2 = np.zeros(len(v), int); names2[fi.reshape(-1)] = np.repeat([kinds.get(k, 0) for k in names], 3)
    b64 = lambda q: base64.b64encode(q.tobytes()).decode()
    js = dict(n=len(v), bones=[dict(n=b[0], p=int(b[1]), h=[round(float(q), 5) for q in b[2]]) for b in B], pos=b64(v.astype('<f4')),
              nrm=b64(np.clip(np.round(np.c_[n, np.zeros(len(n))] * 127), -127, 127).astype('i1')), uv=b64(uv.astype('<f4')), si=b64(wi.astype('u1')),
              sw=b64(np.round(ww * 255).astype('u1')), ex=b64(np.stack([np.round(va * 255), names2 * 80, names2 * 0, names2 * 0], 1).astype('u1')), idx=b64(fi.astype('<u4')))
    json.dump(js, open(f'{out}/{who}.json', 'w')); print('verts', len(v), 'tris', len(fi), 'texel mm', round(tx * 1000, 2), round(time.time() - T, 1))
main()
