"""KUZUHA runtime: direction-vector posing, linear-blend skinning, verlet hair, XPBD coat, sundial ring."""
import bpy, numpy as np, math
from numba import njit
from core import *
from mathutils import Matrix
nz = lambda v: np.asarray(v, float) / (np.linalg.norm(v) + 1e-12)
def rot(axis, deg):
    a = math.radians(deg); x, y, z = nz(axis); c, s = math.cos(a), math.sin(a); C = 1 - c
    return np.array([[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])
def eul(p, r, y): return rot((0, 0, 1), y) @ rot((1, 0, 0), p) @ rot((0, 1, 0), r)     # pitch(+ = bow forward), roll, yaw; character faces -Y
def arc(a, b):
    a, b = nz(a), nz(b); v = np.cross(a, b); c = a @ b
    if c < -.99999: v = np.cross(a, [0, 0, 1.0]); v = nz(v if np.linalg.norm(v) > 1e-4 else np.cross(a, [1.0, 0, 0])); return 2 * np.outer(v, v) - np.eye(3)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def frame(d, n): d = nz(d); n = nz(np.asarray(n, float) - d * (d @ np.asarray(n, float))); return np.c_[d, n, np.cross(d, n)]
def ss(t, a=0.0, b=1.0): t = min(1, max(0, (t - a) / (b - a + 1e-9))); return t * t * (3 - 2 * t)

FING = ('thumb', 'index', 'middle', 'ring', 'pinky')
HANDS = {'relax': [(8, 12, 10), (16, 22, 14), (20, 26, 16), (24, 28, 18), (28, 30, 18)], 'open': [(-10, 0, 0), (-4, 4, 3), (-3, 4, 3), (-3, 5, 3), (-4, 6, 4)], 'fist': [(28, 38, 40), (78, 95, 60), (80, 98, 62), (82, 98, 62), (84, 96, 60)],
         'claw': [(0, 28, 32), (-6, 50, 38), (-4, 52, 40), (0, 52, 40), (2, 50, 40)], 'point': [(26, 34, 30), (0, 3, 2), (72, 88, 55), (78, 92, 58), (80, 92, 56)], 'blade': [(18, 14, 8), (0, 3, 2), (0, 3, 2), (1, 4, 2), (2, 5, 3)], 'pinch': [(16, 26, 22), (38, 42, 24), (30, 32, 18), (18, 22, 14), (10, 16, 10)]}
STAND = dict(pos=(0, 0, 0), yaw=0., pitch=0., roll=0., hip=(0, 0, 0), hipo=(0, 0, 0), spine=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0),
             uL=(.26, .02, -.97), fL=(.12, -.22, -.95), uR=(-.26, .02, -.97), fR=(-.12, -.22, -.95), hL=(.05, -.25, -.95), nL=(-.95, -.1, 0), hR=(-.05, -.25, -.95), nR=(.95, -.1, 0),
             tL=(.10, -.03, -1), sL=(.05, .10, -1), tR=(-.10, -.03, -1), sR=(-.05, .10, -1), foL=(.12, -1, -.38), foR=(-.12, -1, -.38), gL='relax', gR='relax', smirk=0., narrow=.25, wide=0., gaze=(0, 0), eye=1., shrug=(0, 0), ring=1.0, ringrot=0.0)
def pose(base=None, **kw): p = dict(base or STAND); p.update(kw); return p
def lerp_pose(a, b, t):
    o = {}
    for k in a:
        x, y = a[k], b[k]
        if k in ('gL', 'gR'):
            fx = np.array(HANDS[x] if isinstance(x, str) else x, float); fy = np.array(HANDS[y] if isinstance(y, str) else y, float); o[k] = fx + (fy - fx) * t
        elif k in ('uL', 'uR', 'fL', 'fR', 'hL', 'hR', 'nL', 'nR', 'tL', 'tR', 'sL', 'sR', 'foL', 'foR'):
            x, y = nz(x), nz(y); w = math.acos(max(-1, min(1, x @ y)))
            o[k] = x + (y - x) * t if w < .02 else (math.sin((1 - t) * w) * x + math.sin(t * w) * y) / (math.sin(w) + 1e-9)
        elif isinstance(x, (tuple, list, np.ndarray)): o[k] = np.asarray(x, float) + (np.asarray(y, float) - np.asarray(x, float)) * t
        else: o[k] = x + (y - x) * t
    return o
class Track:
    """Keyframed poses [(time, pose, ease)], ease 's' smooth, 'l' linear, 'i' accelerate, 'o' decelerate, 'c' cut."""
    def __init__(s, keys): s.k = [(k[0], k[1], k[2] if len(k) > 2 else 's') for k in keys]
    def __call__(s, t):
        k = s.k
        if t <= k[0][0]: return lerp_pose(k[0][1], k[0][1], 0)
        for (t0, a, _), (t1, b, e) in zip(k[:-1], k[1:]):
            if t < t1:
                u = (t - t0) / (t1 - t0); u = {'s': u * u * (3 - 2 * u), 'l': u, 'i': u ** 2.6, 'o': 1 - (1 - u) ** 2.6, 'c': 0.0, 'S': u ** 3 * (u * (6 * u - 15) + 10)}[e]; return lerp_pose(a, b, u)
        return lerp_pose(k[-1][1], k[-1][1], 0)
L_TH, L_SH = None, None
def leg_ik(hip, ank, fwd=(0, -1, 0), l1=.448, l2=.419):
    d = np.asarray(ank, float) - hip; L = min(np.linalg.norm(d), (l1 + l2) * .9995); d = nz(d); a = (l1 * l1 - l2 * l2 + L * L) / (2 * L); h = math.sqrt(max(0, l1 * l1 - a * a)); f = np.asarray(fwd, float); f = nz(f - d * (f @ d)); k = d * a + f * h
    return nz(k), nz(d * L - k)
def walk(t, speed=1.05, cyc=1.18, arms=1.0, base=None, **kw):
    """In-place walk, feet planted for root speed (m/s) along -Y; cyc = seconds per full cycle."""
    p = pose(base, **kw); ph = t / cyc; st = speed * cyc * .5 * 1.0; hz = .935 - .012 + .012 * math.cos(4 * math.pi * ph + .6); sway = math.sin(2 * math.pi * ph) * .022
    for s, o, m in (('L', 0.0, 1), ('R', .5, -1)):
        u = (ph + o) % 1.0; hip = np.array([.097 * m + sway * 0, 0, hz])
        if u < .58: k = u / .58; y = -st * .58 + 2 * st * .58 * k; z = .11 + .05 * max(0, (k - .72) / .28) ** 2; foot = -.16 - 0.55 * max(0, (k - .70) / .30) ** 1.5 + .30 * max(0, 1 - k / .16)
        else: k = (u - .58) / .42; e = k * k * (3 - 2 * k); y = st * .58 - 2 * st * .58 * e; z = .11 + .05 * (1 - k) ** 2 + .085 * math.sin(math.pi * k); foot = -.71 + (.71 + .14) * ss(k, 0, .8)
        th, sh = leg_ik(hip, (.085 * m, y, z)); p['t' + s] = tuple(th); p['s' + s] = tuple(sh); p['fo' + s] = (.12 * m, -1, foot - .1)
    a = math.sin(2 * math.pi * ph + .5) * arms
    p['hipo'] = (sway, 0, hz - .99); p['hip'] = (0, 1.5 * math.sin(2 * math.pi * ph), -5 * math.cos(2 * math.pi * ph)); b = p['chest']; p['chest'] = (b[0], b[1], b[2] + 7 * math.cos(2 * math.pi * ph))
    if arms:
        p['uL'] = tuple(np.array(p['uL']) + [0, .24 * a, 0]); p['fL'] = tuple(np.array(p['fL']) + [0, .24 * a - .06, 0]); p['uR'] = tuple(np.array(p['uR']) - [0, .24 * a, 0]); p['fR'] = tuple(np.array(p['fR']) - [0, .24 * a + .06, 0]); p['hL'] = p['fL']; p['hR'] = p['fR']
    return p

@njit(cache=True, fastmath=True)
def hair_step(P, Q, rest, pins, pdir, seglen, head, hR, cap, wind, dt, grav, stiff, n, m, seed):
    for i in range(n):
        for j in range(1, m):
            k = i * m + j; a = j / (m - 1.0)
            for c in range(3):
                v = (P[k, c] - Q[k, c]) * .955; Q[k, c] = P[k, c]; w = wind[c] * (1 + .5 * math.sin(seed * 5.0 + i * 1.7 + j * .55 + c * 2.0)) * (.35 + .65 * a)
                P[k, c] += v + (w + (grav if c == 2 else 0.0)) * dt * dt
        for c in range(3): P[i * m, c] = pins[i, c]; P[i * m + 1, c] = pins[i, c] + pdir[i, c] * seglen[i]
        for it in range(3):
            for j in range(1, m):
                k = i * m + j; st = stiff * (8.0 if j < 5 else (3.5 if j < 7 else 1 - .85 * j / (m - 1.0))) if j > 1 else 0.0
                for c in range(3): P[k, c] += (rest[k, c] - P[k, c]) * st
                # head ellipsoid and shoulder capsules
                dx, dy, dz = P[k, 0] - head[0], P[k, 1] - head[1], P[k, 2] - head[2]; r = math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9
                if r < hR: s = hR / r; P[k, 0] = head[0] + dx * s; P[k, 1] = head[1] + dy * s; P[k, 2] = head[2] + dz * s
                for q in range(cap.shape[0]):
                    ax, ay, az, bx, by, bz, cr = cap[q]; ux, uy, uz = bx - ax, by - ay, bz - az; t = ((P[k, 0] - ax) * ux + (P[k, 1] - ay) * uy + (P[k, 2] - az) * uz) / (ux * ux + uy * uy + uz * uz); t = min(1.0, max(0.0, t))
                    ex, ey, ez = P[k, 0] - ax - ux * t, P[k, 1] - ay - uy * t, P[k, 2] - az - uz * t; r = math.sqrt(ex * ex + ey * ey + ez * ez) + 1e-9
                    if r < cr: s = cr / r - 1; P[k, 0] += ex * s; P[k, 1] += ey * s; P[k, 2] += ez * s
                b = k - 1; dx, dy, dz = P[k, 0] - P[b, 0], P[k, 1] - P[b, 1], P[k, 2] - P[b, 2]; r = math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9; s = seglen[i] / r
                if j > 1: P[k, 0] = P[b, 0] + dx * s; P[k, 1] = P[b, 1] + dy * s; P[k, 2] = P[b, 2] + dz * s
@njit(cache=True, fastmath=True)
def cloth_step(P, Q, pins, C, L, K, nc, nr, cap, wind, dt, grav, floor, seed, iters):
    N = nc * nr
    for r in range(1, nr):
        for c in range(nc):
            k = r * nc + c
            for a in range(3):
                v = (P[k, a] - Q[k, a]) * .975; Q[k, a] = P[k, a]; w = wind[a] * (1 + .6 * math.sin(seed * 4.0 + c * .42 + r * .33 + a)) * (r / nr)
                P[k, a] += v + (w + (grav if a == 2 else 0.0)) * dt * dt
    for it in range(iters):
        for c in range(nc):
            for a in range(3): P[c, a] = pins[c, a]
        for e in range(C.shape[0]):
            i, j = C[e, 0], C[e, 1]; dx, dy, dz = P[j, 0] - P[i, 0], P[j, 1] - P[i, 1], P[j, 2] - P[i, 2]; r = math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9; d = (r - L[e]) / r * K[e]; wi = 0.0 if i < nc else .5; wj = .5 if i >= nc else 1.0
            P[i, 0] += dx * d * wi; P[i, 1] += dy * d * wi; P[i, 2] += dz * d * wi; P[j, 0] -= dx * d * wj; P[j, 1] -= dy * d * wj; P[j, 2] -= dz * d * wj
        for k in range(nc, N):
            for q in range(cap.shape[0]):
                ax, ay, az, bx, by, bz, cr = cap[q]; ux, uy, uz = bx - ax, by - ay, bz - az; t = ((P[k, 0] - ax) * ux + (P[k, 1] - ay) * uy + (P[k, 2] - az) * uz) / (ux * ux + uy * uy + uz * uz); t = min(1.0, max(0.0, t))
                ex, ey, ez = P[k, 0] - ax - ux * t, P[k, 1] - ay - uy * t, P[k, 2] - az - uz * t; r = math.sqrt(ex * ex + ey * ey + ez * ez) + 1e-9
                if r < cr: s = cr / r - 1; P[k, 0] += ex * s; P[k, 1] += ey * s; P[k, 2] += ez * s
            if P[k, 2] < floor: P[k, 2] = floor

# ---------------------------------------------------------------- materials (colour script: bone white, crimson, bronze, amber)
def hero_mats():
    M = {}
    def skin(g):
        n = g.noise(g.coord(), 38.0, 3.0, .6); t = g.attr('tint'); c = g.mix(n, (.40, .225, .145), (.50, .30, .20)); c = g.mix(1.0, c, t, 'MULTIPLY')
        return g.bsdf(c, .46, spec=.42, normal=g.bump(g.noise(g.coord(), 420.0, 2.0), .06, .001))
    def cloth(col, dark, scale=1.0):
        def f(g):
            u = g.coord(); w = g.noise(u, 9.0, 4.0, .6); wv = g.noise(u, 260.0, 1.0); return g.bsdf(g.mix(w.smooth(.35, .75), dark, col), .78, spec=.22, normal=g.bump(wv + w * 2.5, .16, .003))
        return f
    M['skin'] = material('h_skin', skin); M['scalp'] = m = material('h_scalp', lambda g: g.bsdf((.010, .009, .011), .5))
    M['wrap'] = material('h_wrap', lambda g: g.bsdf(g.mix(((g.sep(g.coord())[2] * 34.0 + g.sep(g.coord())[1] * 16.0).fract()).smooth(.0, .22), (.006, .006, .007), (.055, .050, .050)), .7))
    M['suit'] = material('h_suit', lambda g: g.bsdf(g.mix(g.noise(g.coord(), 7.0, 3.0), (.014, .014, .018), (.040, .038, .045)), .55, spec=.35, normal=g.bump(g.noise(g.coord(), 190.0, 1.0), .1, .002)))
    M['boot'] = material('h_boot', lambda g: g.bsdf(g.mix(g.noise(g.coord(), 14.0, 4.0), (.012, .010, .010), (.035, .028, .025)), .32, spec=.6))
    M['bronze'] = material('h_bronze', lambda g: g.bsdf(g.mix(g.noise(g.coord(), 22.0, 5.0, .65).smooth(.35, .7), (.62, .34, .13), (.16, .10, .055)), g.noise(g.coord(), 30.0, 3.0) * .35 + .16, 1.0))
    M['sash'] = material('h_sash', cloth((.36, .012, .022), (.16, .004, .010))); M['lining'] = material('h_lining', cloth((.34, .012, .022), (.15, .004, .010)))
    M['coat'] = material('h_coat', cloth((.74, .70, .63), (.50, .46, .41))); M['trim'] = material('h_trim', lambda g: g.bsdf((.62, .36, .14), .3, 1.0))
    def skirt(g):
        u, v, _ = g.sep(g.uv()); w = g.noise(g.xyz(u * 6.0, v * 6.0), 3.0, 4.0, .6); c = g.mix(w.smooth(.35, .75), (.50, .46, .41), (.74, .70, .63)); hem = ((v > .955) + (u < .012) + (u > .988)).sat()
        c = g.mix(hem, c, (.62, .36, .14)); c = g.mix(v.smooth(.72, 1.0, 0.0, .55), c, (.13, .10, .09)); return g.bsdf(g.mix(g.geo('Backfacing'), c, (.33, .012, .022)), .75, spec=.2, normal=g.bump(w, .15, .004))
    M['skirt'] = material('h_skirt', skirt)
    def hair(g):
        t = g.sep(g.uv())[1]; r = g.attr('hr', 'Fac'); s = g.noise(g.xyz(g.sep(g.uv())[0] * 9.0, r * 40.0, t * .7), 5.0, 2.0)
        c = g.mix(s, (.010, .009, .012), (.045, .036, .040)); c = g.mix(t.smooth(.70, 1.0) * (r > .45), c, (.26, .060, .016)); return g.bsdf(c, .34, spec=.42, normal=g.bump(s, .25, .004))
    M['hair'] = material('h_hair', hair); M['brow'] = material('h_brow', lambda g: g.bsdf((.008, .007, .008), .6))
    def glow(name, col): return lambda g: g.bsdf((.05, .02, .01), .4, emit=col, estr=g.obj('Color') if False else g.sep(g.obj('Color'))[0] * 4.2)
    M['seam'] = material('h_seam', glow('s', (1.0, .56, .16)))
    def eye(g):
        p = g.vec('NORMALIZE', g.coord()); x, y, z = g.sep(p); ang = g.math('ARCCOSINE', (-y).min(.99999)); q = g.sep(g.obj('Color'))[0]; at = g.math('ARCTAN2', x, z)
        ray = g.noise(g.xyz(at * 3.0, ang * 2.0), 7.0, 3.0, .6); iris = g.ramp(ang / .50, [(0, (.9, .5, .10)), (.45, (1, .42, .05)), (.8, (.55, .12, .01)), (1, (.05, .01, .0))])
        ir = 1.0 - ang.smooth(.455, .50); pu = 1.0 - ang.smooth(.150, .175); halo = ang.smooth(.165, .185) * (1.0 - ang.smooth(.20, .235)); scl = g.scale((.60, .56, .52), 1.0 - ang.smooth(.55, 1.15) * .75)
        c = g.mix(ir, scl, g.scale(iris, .35)); c = g.mix(pu, c, (0, 0, 0)); e = g.vec('ADD', g.scale(iris, ir * (1.0 - pu) * (.35 + ray * 1.3) * q * .62), g.scale((1.0, .80, .42), halo * q * 1.9))
        return g.bsdf(c, .06, spec=.7, emit=e, estr=1.0)
    M['eye'] = material('h_eye', eye); return M

class Hero:
    CLOTH_ROWS = 26
    def __init__(s, seed=3):
        d = s.d = dict(np.load(f'{WORK}/hero.npz', allow_pickle=False)); s.n = [str(x) for x in d['names']]; s.i = {n: k for k, n in enumerate(s.n)}; s.par = d['par']; s.H = d['head']; s.T = d['tail']; M = s.M = hero_mats(); s.o = {}
        s.coll = bpy.data.collections.new('HERO'); bpy.context.scene.collection.children.link(s.coll); s.pieces = [str(x) for x in d['pieces']]
        for p in s.pieces:
            mats = [M[str(x)] for x in d[p + '_mats']]; s.o[p] = obj('H_' + p, new_mesh('H_' + p, d[p + '_v'], d[p + '_f'].astype(int), mats, d[p + '_m'], smooth=True), coll=s.coll)
        # painted face: lips, sunken eye sockets, cheek hollows
        v = d['skin_v'] / 1.10; ax = np.abs(v[:, 0]); g = lambda c, r: np.exp(-(((np.c_[ax, v[:, 1], v[:, 2]] - c) / r) ** 2).sum(1)); t = np.ones((len(v), 4), np.float32)
        so = np.clip(g((.032, -.13, 1.578), (.024, .05, .013)) * 1.25, 0, 1); li = np.clip(g((0, -.15, 1.505), (.021, .04, .0075)) * 1.6, 0, 1); ch = g((.050, -.10, 1.515), (.02, .05, .02)) * .35
        t[:, :3] = 1 - so[:, None] * [.58, .66, .62] - ch[:, None] * [.6, .65, .6]; t[:, :3] *= 1 - li[:, None] * [.28, .52, .48]; a = s.o['skin'].data.attributes.new('tint', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.clip(t, .05, 1).ravel())
        # eyes
        mb = MB(); r = .0131 * 1.10; th = np.linspace(0, math.pi, 17); ph = np.arange(28) / 28 * 2 * math.pi
        mb.loft([[[math.sin(a) * math.cos(b) * r, -math.cos(a) * r, math.sin(a) * math.sin(b) * r] for b in ph] for a in np.clip(th, .02, math.pi - .02)]); em = mb.mesh('eye', [M['eye']], True)
        s.eyes = [obj('H_eye', em, coll=s.coll) for _ in range(2)]
        # face lines: ribbons that ride on the head bone
        s.rig = []   # (object, bone, rest verts)
        def tube(name, pts, w, mat, flat=.45, bone='head'):
            pts = np.asarray(pts); n = len(pts); R = []; dr = np.gradient(pts, axis=0)
            for i in range(n):
                k = i / (n - 1); out = nz([pts[i][0], pts[i][1] + .02, 0]); sd = nz(np.cross(dr[i], out)); ww = w(k); R.append([pts[i] + sd * ww * math.cos(a) + out * ww * flat * math.sin(a) for a in np.arange(6) / 6 * 2 * math.pi])
            m = MB(); m.loft(R); me = m.mesh(name, [mat], True); o = obj('H_' + name, me, coll=s.coll); vv = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', vv); s.rig.append((o, bone, vv.reshape(-1, 3))); return o
        s.seams = [tube(f'seam{i}', d[f'seam{i}'], lambda k: .00125 * (1 - .75 * abs(2 * k - 1) ** 3) + .0002, M['seam']) for i in range(4)]
        for i in range(2): tube(f'brow{i}', d[f'brow{i}'], lambda k: .0033 * (min(1, k * 7 + .45) * (1 - k) ** .7) + .0004, M['brow'], .35)
        # bronze arm rings + shoulder plate + belt disc
        def torus(c, ax_, R_, r_, k=28, m=8):
            u = nz(np.cross(ax_, [0, 0, 1.0]) if abs(nz(ax_)[2]) < .95 else [1.0, 0, 0]); w = np.cross(nz(ax_), u); ax_ = nz(ax_); mb = MB(); rg = [[c + (u * math.cos(a) + w * math.sin(a)) * (R_ + r_ * math.cos(b)) + ax_ * r_ * 1.6 * math.sin(b) for b in np.arange(m) / m * 2 * math.pi] for a in np.linspace(0, 2 * math.pi, k + 1)]; mb.loft(rg, 0, False); return mb.mesh('ring', [M['bronze']], True)
        def rigid(me, bone): o = obj('H_r', me, coll=s.coll); vv = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', vv); s.rig.append((o, bone, vv.reshape(-1, 3)))
        a, b = s.H[s.i['foreR']], s.T[s.i['ftwR']]
        for k, rr in ((.30, .050), (.62, .045), (.93, .037)): rigid(torus(a + (b - a) * k, b - a, rr, .0052), 'foreR' if k < .5 else 'ftwR')
        a, b = s.H[s.i['upR']], s.T[s.i['upR']]; ax_ = nz(b - a); mb = MB(); ot = nz(np.array([-1, 0, .35])); fw = np.array([0, -1.0, 0]); up = np.cross(fw, ot)
        for q in range(3):
            c = a + ax_ * (.012 + .040 * q) + ot * .004; R0 = .086 - .006 * q; rg = []
            for e in np.linspace(-.15, 1.0, 7): rg.append([c + (ot * math.cos(p) + fw * math.sin(p)) * R0 * math.cos((1 - e) * 1.15) * 1.0 + nz(-ax_) * (R0 * .82 * math.sin((1 - e) * 1.15) - .012) for p in np.linspace(-1.35, 1.35, 15)])
            mb.loft(rg, 0, False, False)
        rigid(mb.mesh('pauldron', [M['bronze']], True), 'upR')
        c = np.array([0, d['waist'][:, 1].min() - .030, 1.03 * 1.1]); mb = MB(); mb.cyl(c + [0, .012, 0], c + [0, -.012, 0], .040, .034, 32, 0); mb.cyl(c + [0, -.012, 0], c + [0, -.015, 0], .009, .007, 20, 1); rigid(mb.mesh('buckle', [M['bronze'], M['seam']]), 'spine'); s.o['buckle'] = s.rig[-1][0]
        s._hair(seed); s._skirt(); s._ring(); s.first = True; s.root = np.zeros(3); s.wind = np.zeros(3); s.t = 0.0; s.gravity = -9.8; s.floor = -1e9
    # ------------------------------------------------ hair
    def _hair(s, seed):
        rng = np.random.default_rng(seed); r = s.d['roots']; n = s.d['rootn']; hc = np.array([0, -.035, 1.585]) * 1.10; m = s.hm = 15; N = len(r); s.hn = N; front = np.clip((-(r[:, 1]) / 1.1 - .02) / .10, 0, 1); hi = np.clip((r[:, 2] / 1.1 - 1.59) / .09, 0, 1); side = r[:, 0] / 1.1 / .08
        X_, Z_ = r[:, 0] / 1.1, r[:, 2] / 1.1; L = .64 + rng.uniform(-.10, .16, N)
        temple = (np.abs(X_) > .040) & (front > .55) & (Z_ < 1.645); bang = temple & (rng.random(N) < .42); wisp = (front > .8) & (Z_ > 1.63) & (rng.random(N) < .05); bang |= wisp; L[bang] = rng.uniform(.24, .44, bang.sum()); s.seg = L / (m - 1); sg = np.sign(X_ + rng.normal(0, .004, N))
        # rest curve: lifts off the hairline, combs back over the crown, then falls behind the shoulders
        D = nz_rows(n * .55 + np.c_[side * .10, .60 + .55 * front, .10 + .22 * front]); D = nz_rows(D - n * (D * n).sum(1, keepdims=True)) + n * .32; D = nz_rows(D); D[bang] = nz_rows(n[bang] * .8 + np.c_[sg[bang] * .75, np.full(bang.sum(), -.10), np.full(bang.sum(), .15)]); s.hdir = D
        from scipy.spatial import cKDTree
        sv = s.d['skin_v']; sv = sv[sv[:, 2] > 1.50 * 1.1]; dv = sv - hc; rv = np.linalg.norm(dv, axis=1); kd = cKDTree(dv / rv[:, None])
        lift = .004 + .012 * rng.random(N)
        C = np.zeros((N, m, 3)); C[:, 0] = r - n * .004; p = C[:, 0].copy(); dr = D.copy()
        for j in range(1, m):
            p = p + dr * s.seg[:, None]; C[:, j] = p; back = np.clip((p[:, 1] - .035) / .07, 0, 1)[:, None]; tgt = (1 - back) * np.c_[side * .06, np.ones(N), np.full(N, .10)] + back * np.c_[side * .06 + sg * .03, np.full(N, .20 - .18 * j / m), np.full(N, -1.0)]
            tgt[bang] = np.c_[sg[bang] * (.16 if j < 5 else -.03), np.full(bang.sum(), .06), np.full(bang.sum(), -1.0)]; dr = nz_rows(dr * .55 + nz_rows(tgt) * .45 + rng.normal(0, .028, (N, 3)))
            v = p - hc; q = np.linalg.norm(v, axis=1); dq, iq = kd.query(v / q[:, None]); R = np.where(dq < .12, rv[iq], .10) + lift * min(1, j / 2.5) + .003; p = np.where((q < R)[:, None], hc + v * (R / q)[:, None], p)
        s.hrest = C; w = rng.uniform(.0085, .0150, N); w[bang] *= .62; s.hw = w; k = 6; s.hk = k; uv = []; F = []; hr = []
        for i in range(N):
            b = i * m * k
            for j in range(m - 1):
                for q in range(k): a0, a1 = b + j * k + q, b + j * k + (q + 1) % k; F.append([a0, a1, a1 + k, a0 + k]); uv += [[q / k, j / (m - 1)], [(q + 1) / k, j / (m - 1)], [(q + 1) / k, (j + 1) / (m - 1)], [q / k, (j + 1) / (m - 1)]]
            hr += [rng.random()] * (m * k)
        me = new_mesh('H_hair', np.zeros((N * m * k, 3)), np.array(F), [s.M['hair']], None, uv, True); a = me.attributes.new('hr', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.array(hr, np.float32)); s.o['hair'] = obj('H_hair', me, coll=s.coll); s.hc = hc
        j = np.arange(m) / (m - 1); s.prof = (np.minimum(1, .55 + j * 2.2) * np.clip(1 - j, 0, 1) ** .62 + .02)
    # ------------------------------------------------ coat skirt
    def _skirt(s):
        w = s.d['waist']; nc = len(w); nr = s.CLOTH_ROWS; s.nc = nc; cen = np.array([0, -.022, 1.03 * 1.1]); LEN = .86; P = np.zeros((nr, nc, 3)); o = w - cen; th = np.linspace(0, 1, nc)
        for r in range(nr): k = r / (nr - 1); fl = 1 + 1.15 * k; P[r] = cen + o * [fl, fl, 0] + np.c_[np.zeros(nc), np.full(nc, .06 * k), np.full(nc, -LEN * k - .05 * k * np.cos(th * 9))]
        s.crest = P.reshape(-1, 3); C = []; K = []
        for r in range(nr):
            for c in range(nc):
                i = r * nc + c
                for dr, dc, k in ((0, 1, .95), (1, 0, 1.0), (1, 1, .35), (1, -1, .35), (0, 2, .10), (2, 0, .16)):
                    if r + dr < nr and 0 <= c + dc < nc: C.append((i, i + dr * nc + dc)); K.append(k)
        s.cC = np.array(C, np.int64); s.cK = np.array(K); s.cL = np.linalg.norm(s.crest[s.cC[:, 0]] - s.crest[s.cC[:, 1]], axis=1); F = [[r * nc + c, r * nc + c + 1, (r + 1) * nc + c + 1, (r + 1) * nc + c] for r in range(nr - 1) for c in range(nc - 1)]
        F = [f[::-1] for f in F]; uv = [[(i % nc) / (nc - 1), (i // nc) / (nr - 1)] for f in F for i in f]; me = new_mesh('H_skirt', s.crest, np.array(F), [s.M['skirt']], None, uv, True); s.o['skirt'] = obj('H_skirt', me, coll=s.coll); m = s.o['skirt'].modifiers.new('sub', 'SUBSURF'); m.levels = m.render_levels = 1
    # ------------------------------------------------ the broken sundial
    def _ring(s):
        s.rings = []; rng = np.random.default_rng(5); M = s.M
        def arcseg(a0, a1, R, w, th, ticks=True):
            mb = MB(); n = max(3, int((a1 - a0) / .06)); t = np.linspace(a0, a1, n); rg = []
            for a in t: c, q = math.cos(a), math.sin(a); rg.append([[c * (R + x), y, q * (R + x)] for x, y in ((-w, -th), (w, -th), (w, th), (-w, th))])
            mb.loft(rg, 0); rg = []
            for a in t: c, q = math.cos(a), math.sin(a); rg.append([[c * (R + x), y, q * (R + x)] for x, y in ((-w * .13, -th * 1.15), (w * .13, -th * 1.15), (w * .13, th * 1.15), (-w * .13, th * 1.15))])
            mb.loft(rg, 1)
            if ticks:
                for a in np.arange(math.ceil(a0 / (math.pi / 30)) * math.pi / 30 + .02, a1 - .02, math.pi / 30):
                    c, q = math.cos(a), math.sin(a); big = abs((a / (math.pi / 6)) - round(a / (math.pi / 6))) < .12; l = w * (2.6 if big else .9); mb.box((c * (R + w + l / 2), 0, q * (R + w + l / 2)), (l, th * 1.3, w * (.42 if big else .22)), 0, rot=rot((0, 1, 0), -math.degrees(a)))
            return mb.mesh('dial', [M['bronze'], M['seam']])
        gaps = [(.12, 1.55), (1.68, 2.20), (2.42, 3.95), (4.10, 4.52), (4.80, 6.18)]
        for i, (a, b) in enumerate(gaps): s.rings.append((obj('H_dial', arcseg(a, b, .62, .024, .009), coll=s.coll), 1.0, i))
        for i, (a, b) in enumerate([(.5, 2.4), (2.9, 4.4), (4.9, 6.4)]): s.rings.append((obj('H_dial2', arcseg(a, b, .47, .010, .006, False), coll=s.coll), -1.7, i + 10))
        mb = MB(); mb.loft([[[x * w, y * .006, z] for x, y in ((-1, 0), (0, -1), (1, 0), (0, 1))] for z, w in ((-.16, .004), (-.05, .020), (.05, .012), (.58, .002))], 0); s.hand = obj('H_gnomon', mb.mesh('gnomon', [M['bronze']]), coll=s.coll)
    # ------------------------------------------------ skeleton
    def bones(s, p):
        n = len(s.n); R = np.zeros((n, 3, 3)); O = np.zeros((n, 3)); I = s.i; root = eul(p['pitch'], p['roll'], p['yaw']); piv = np.array([0, 0, .99]); s.Rroot = root
        def put(b, rm, off=None):
            k = I[b]; R[k] = rm; q = s.par[k]; O[k] = (O[q] + R[q] @ (s.H[k] - s.H[q])) if q >= 0 else off
            return rm
        h = put('hips', root @ eul(*p['hip']), root @ (s.H[0] - piv + np.asarray(p['hipo'], float)) + piv + np.asarray(p['pos'], float))
        sp = put('spine', h @ eul(*p['spine'])); ch = put('chest', sp @ eul(*p['chest'])); ne = put('neck', ch @ eul(*p['neck'])); put('head', ne @ eul(*p['head']))
        for S_, m in (('L', 1), ('R', -1)):
            sh = p['shrug'][0 if S_ == 'L' else 1]; u = ch @ nz(p['u' + S_]); raise_ = max(0.0, float(nz(p['u' + S_])[2])) * 22 + sh; cl = put('clav' + S_, ch @ rot((0, 1, 0), -m * raise_))
            rd = lambda b: nz(s.T[I[b]] - s.H[I[b]]); ru = put('up' + S_, arc(cl @ rd('up' + S_), u) @ cl); f = ch @ nz(p['f' + S_]); fo = put('fore' + S_, arc(ru @ rd('fore' + S_), f) @ ru)
            hd = ch @ nz(p['h' + S_]); nn = ch @ nz(p['n' + S_]); k = I['hand' + S_]; hr = frame(hd, nn) @ frame(rd('hand' + S_), np.array([-m, -.12, -.35])).T
            loc = fo.T @ hr; ax = rd('fore' + S_); q = Matrix(loc.tolist()).to_quaternion(); tw = 2 * math.degrees(math.atan2(q.x * ax[0] + q.y * ax[1] + q.z * ax[2], q.w)); tw = (tw + 180) % 360 - 180
            put('ftw' + S_, fo @ rot(ax, tw * .62)); put('hand' + S_, hr); g = p['g' + S_]; g = HANDS[g] if isinstance(g, str) else g
            for fi, fn in enumerate(FING):
                Rf = hr
                for j in range(3):
                    b = f'{fn}{j}{S_}'; d = rd(b); axis = nz(np.cross(d, [-m, 0, 0])) if fn != 'thumb' else nz(np.cross(d, [-m * .5, .55, -.6])); Rf = Rf @ rot(axis, float(g[fi][j])); put(b, Rf)
            t = h @ nz(p['t' + S_]); th = put('thigh' + S_, arc(h @ rd('thigh' + S_), t) @ h); q = h @ nz(p['s' + S_]); st = put('shin' + S_, arc(th @ rd('shin' + S_), q) @ th)
            fr = h @ nz(p['fo' + S_]); ft = put('foot' + S_, arc(st @ nz([.10 * m, -1, -.38]), fr) @ st); put('toe' + S_, ft)
        return R, O
    def xf(s, b, x): k = s.i[b]; return (np.asarray(x) - s.H[k]) @ s.R[k].T + s.O[k]
    def caps(s, for_hair):
        c = lambda b, r, e=None: np.r_[s.O[s.i[b]], s.xf(b, s.T[s.i[b]]) if e is None else e, r]
        if for_hair: return np.array([c('chest', .125), c('upL', .075), c('upR', .085), c('spine', .13)])
        return np.array([c('thighL', .160), c('thighR', .160), c('shinL', .098), c('shinR', .098), np.r_[s.xf('hips', [-.05, -.01, .97]), s.xf('hips', [.05, -.01, .97]), .182]])
    def _targets(s, p):
        s.R, s.O = s.bones(p); return s.xf('head', s.hrest[:, 0]), s.R[s.i['head']], s.xf('spine', s.d['waist'])
    def reset(s, p):
        """Drop simulation state onto the pose (after a cut or a blink)."""
        s._targets(p); s.hP = s.xf('head', s.hrest.reshape(-1, 3)).copy(); s.hQ = s.hP.copy(); s.cP = s.xf('hips', s.crest).copy(); s.cQ = s.cP.copy(); s.first = False; s.prev = lerp_pose(p, p, 0)
    def shift(s, d):
        for a in (s.hP, s.hQ, s.cP, s.cQ): a += d
        s.prev['pos'] = np.asarray(s.prev['pos'], float) + d
    def advance(s, p, dt, sub=6):
        if s.first:
            s.reset(p)
            for _ in range(30): s.advance(p, 1 / 24, 3)
        a = s.prev; h = dt / sub
        for k in range(sub):
            q = lerp_pose(a, p, (k + 1) / sub); pins, Rh, wa = s._targets(q); s.t += h; hc = s.xf('head', s.hc); rest = s.xf('head', s.hrest.reshape(-1, 3)); w = np.asarray(s.wind, float)
            gust = w * (.75 + .35 * math.sin(s.t * 2.3) + .25 * math.sin(s.t * 5.1 + 1)); hair_step(s.hP, s.hQ, rest, pins, s.hdir @ Rh.T, s.seg, hc, .108, s.caps(True), gust, h, s.gravity * .75, .020, s.hn, s.hm, s.t)
            cloth_step(s.cP, s.cQ, wa, s.cC, s.cL, s.cK, s.nc, s.CLOTH_ROWS, s.caps(False), gust * .8, h, s.gravity, s.floor + .015, s.t, 10)
        s.prev = lerp_pose(p, p, 0)
    def commit(s, p):
        """Write the current state into the Blender meshes. Vertices are stored relative to the root for precision."""
        s._targets(p); d = s.d; org = np.asarray(p['pos'], float); s.root = org
        A = np.concatenate([s.R, (s.O - np.einsum('nij,nj->ni', s.R, s.H) - org)[..., None]], 2)
        for q in s.pieces:
            v = d[q + '_v']
            if q == 'skin': v = v + d['skin_sh'][0] * p['smirk'] + d['skin_sh'][1] * p['narrow'] + d['skin_sh'][2] * p['wide']
            B = np.einsum('vk,vkij->vij', d[q + '_w'], A[d[q + '_wi']]); o = s.o[q]; set_verts(o.data, np.einsum('vij,vj->vi', B[:, :, :3], v) + B[:, :, 3]); o.location = org
        for o, b, v in s.rig: set_verts(o.data, s.xf(b, v) - org); o.location = org
        hv = s.hP.reshape(s.hn, s.hm, 3); t = np.gradient(hv, axis=1); t /= np.linalg.norm(t, axis=2, keepdims=True) + 1e-9; out = hv - s.xf('head', s.hc + [0, .02, -.03]); sd = np.cross(t, out); sd /= np.linalg.norm(sd, axis=2, keepdims=True) + 1e-9; up = np.cross(sd, t); w = (s.hw[:, None] * s.prof)[..., None]
        an = np.arange(s.hk) / s.hk * 2 * math.pi; V = np.stack([hv + sd * w * math.cos(a) + up * w * .34 * math.sin(a) for a in an], 2); set_verts(s.o['hair'].data, V.reshape(-1, 3) - org); s.o['hair'].location = org
        set_verts(s.o['skirt'].data, s.cP - org); s.o['skirt'].location = org; Rh = s.R[s.i['head']]; e = s.d['eye']
        for o, m in zip(s.eyes, (1, -1)):
            gz = Rh @ rot((0, 0, 1), p['gaze'][0]) @ rot((1, 0, 0), p['gaze'][1]); M4 = np.eye(4); M4[:3, :3] = gz; M4[:3, 3] = s.xf('head', e * [m, 1, 1]); o.matrix_world = Matrix(M4.tolist()); o.color = (p['eye'],) * 3 + (1,)
        for o in s.seams + [s.o['buckle']]: o.color = (p['eye'],) * 3 + (1,)
        # sundial floats behind the shoulders
        k = s.i['chest']; Rc = s.R[k]; c = s.xf('chest', np.array([0, .34, 1.40]) * 1.10) + Rc @ [0, 0, .02 * math.sin(s.t * 1.3)]; sc = p['ring']
        for i, (o, sp, sd_) in enumerate(s.rings):
            wob = .012 * math.sin(s.t * 1.1 + sd_ * 2.1); M4 = np.eye(4); M4[:3, :3] = Rc @ rot((0, 1, 0), (p['ringrot'] + s.t * 7) * sp + 2 * math.sin(s.t * .8 + sd_)) @ rot((1, 0, 0), 2.0 * math.sin(s.t * .9 + sd_)) * sc; M4[:3, 3] = c + Rc @ [0, wob, 0]; o.matrix_world = Matrix(M4.tolist()); o.color = (.25 + .5 * p['eye'],) * 3 + (1,)
        M4 = np.eye(4); M4[:3, :3] = Rc @ rot((0, 1, 0), -(p['ringrot'] * 2.2 + s.t * 16)) * sc; M4[:3, 3] = c + Rc @ [0, .015, 0]; s.hand.matrix_world = Matrix(M4.tolist())
    def update(s, p, dt=1 / 24): s.advance(p, dt); s.commit(p)
    def visible(s, v):
        for o in s.coll.objects: o.hide_render = not v
def nz_rows(a): return a / (np.linalg.norm(a, axis=1, keepdims=True) + 1e-12)
