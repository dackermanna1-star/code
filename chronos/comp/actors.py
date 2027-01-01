"""Living and moving things, as real meshes animated in numpy and drawn by kern.raster (sun + sky lit, depth-tested, refracted/reflected with the scene)."""
from core import *
ip = C.POINTER(C.c_int)
def grid_faces(n, k): i = (np.arange(n - 1)[:, None] * k + np.arange(k - 1)[None]).ravel(); q = np.stack([i, i + k, i + k + 1, i + 1], 1); return np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
def normals(V, F): a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; n = np.cross(b - a, c - a); N = np.zeros_like(V); [np.add.at(N, F[:, i], n) for i in range(3)]; return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)
class Mesh:
    def __init__(s, V, F, C_): s.V, s.F, s.C = np.asarray(V, np.float32), np.ascontiguousarray(F, np.int32), np.ascontiguousarray(np.broadcast_to(C_, (len(V), 3)).astype(np.float32))
def join(*M): n = np.cumsum([0] + [len(m.V) for m in M]); return Mesh(np.concatenate([m.V for m in M]), np.concatenate([m.F + k for m, k in zip(M, n)]), np.concatenate([m.C for m in M]))
def draw(c, z, cam, m, pos, yaw=0., scale=1., L_=None, V=None, spec=.05, trans=0., opacity=1., tilt=None):
    V = (m.V if V is None else V) * scale; N = normals(V, m.F); cs, sn = math.cos(yaw), math.sin(yaw); R = np.array([[cs, -sn, 0], [sn, cs, 0], [0, 0, 1]], np.float32)
    if tilt is not None: R = R @ tilt.astype(np.float32)
    V, N = np.ascontiguousarray((V @ R.T + np.asarray(pos, np.float32)).astype(np.float32)), np.ascontiguousarray((N @ R.T).astype(np.float32)); v3 = lambda a: (F * 3)(*[float(q) for q in a]); L.raster(A(c), A(z), C.byref(cam), A(V), A(N), A(m.C), len(V), m.F.ctypes.data_as(ip), len(m.F), v3(L_['dir']), v3(L_['sun']), v3(L_['sky']), v3(L_['gnd']), F(spec), F(trans), F(opacity))
def blob(c, z, cam, p, rx, ry, rz, ang, k): L.shade_blob(A(c), A(z), C.byref(cam), (F * 3)(*[float(q) for q in p]), F(rx), F(ry), F(rz), F(ang), F(k))
def rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def ry(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def trilobite(seed=0, spiny=True):
    """Burmeisteria-like homalonotid: long, strongly arched, weakly trilobed, 13 thoracic segments, rows of spines, small eyes, pointed pygidium. Unit length, head +Y."""
    r = np.random.default_rng(seed); n, k = 190, 71; s = np.linspace(0, 1, n)[:, None]; u = np.linspace(-1, 1, k)[None]; w = np.interp(s, [0, .03, .08, .16, .26, .33, .6, .78, .9, .97, 1], [.0, .10, .165, .205, .225, .215, .20, .165, .10, .035, 0]); arch = np.sqrt(np.clip(1 - np.abs(u) ** 2.3, 0, 1)); h = np.interp(s, [0, .05, .15, .3, .6, .8, .95, 1], [.0, .045, .095, .115, .11, .085, .035, .0]); ax = np.exp(-(u / .36) ** 4); z = h * (.80 * arch + .20 * ax * arch); fur = np.exp(-((np.abs(u) - .40) / .055) ** 2); z = z - .010 * fur * ss(.05, .15, s) * (1 - ss(.9, 1, s))
    th = (s > .285) & (s < .74); seg = (s - .285) / (.74 - .285) * 13; f = seg - np.floor(seg); ridge = np.where(th, .010 * (np.sin(np.clip(f / .72, 0, 1) * np.pi) ** .6) - .006 * (f > .74), 0); z = z + ridge * arch ** .5; py = s > .74; q = (s - .74) / .26 * 9; z = z + np.where(py, .0055 * np.sin(q * 2 * np.pi) * (1 - ss(.9, 1, s)) * arch, 0)
    gl = np.exp(-((s - .15) / .085) ** 4) * np.exp(-(u / .44) ** 4); z = z + .020 * gl; e = np.exp(-((s - .175) / .022) ** 2 - ((np.abs(u) - .56) / .075) ** 2); z = z + .034 * e; z = z * (1 + .0 * u); pl = np.where(th, .010 * np.sin(np.clip(f, 0, 1) * np.pi), 0) * np.abs(u) ** 3
    x = u * (w + pl) * (1 - .0 * s); y = .5 - s + 0 * u - np.where(th, .016 * np.abs(u) ** 2, 0); z = np.maximum(z, 0) + .004; V = np.stack([x, y, z], -1).reshape(-1, 3); F_ = grid_faces(n, k); mot = np.repeat(np.repeat(r.normal(0, 1, (24, 12)), 8, 0)[:n], 6, 1)[:, :k]; mot = cv2.GaussianBlur(mot.astype(np.float32), (0, 0), 3.2); base = np.array([.058, .036, .022]); C_ = base * (1 + .55 * mot[..., None]) * (1 - .55 * np.where(th, ss(.68, .8, f) * (1 - ss(.9, 1, f)), 0) - .4 * fur)[..., None]; C_ = C_ * (1 - e[..., None]) + np.array([.02, .018, .016]) * e[..., None]; M = [Mesh(V, F_, C_.reshape(-1, 3).clip(.008))]
    if spiny:
        for i in range(13):
            for uu in (-.36, .36) + ((0.,) if i % 2 else ()):
                si = int((.285 + (i + .4) / 13 * .455) * n); ku = int((uu + 1) / 2 * (k - 1)); p = V.reshape(n, k, 3)[si, ku]; a = np.linspace(0, 2 * np.pi, 7); rr = .0075; l_ = .034 * r.uniform(.7, 1.2); ring = np.c_[rr * np.cos(a), rr * np.sin(a), 0 * a - .004]; tip = np.array([[uu * .02, -.018, l_]]); M.append(Mesh(np.r_[ring, tip] + p, [[j, j + 1, 7] for j in range(6)], [.09, .06, .04]))
    return join(*M)
def bird(span=.95, neck=True, white=(.86, .85, .83), dark=(.05, .05, .05), legs=True):
    """wading bird in flight; wings are rebuilt every frame by flap()"""
    n, k = 26, 12; t = np.linspace(0, 1, n)[:, None]; a = np.linspace(0, 2 * np.pi, k)[None]; prof = np.interp(t, [0, .05, .1, .30, .42, .55, .72, .88, 1], [.003, .006, .018, .020, .045, .075, .07, .035, .010]); L0 = .78; y = (.42 - t) * L0; zc = np.interp(t, [0, .1, .3, .42, .6, 1], [-.03, -.012, .0, .0, 0, .012]); V = np.stack([prof * np.cos(a), y + 0 * a, zc + prof * .92 * np.sin(a)], -1).reshape(-1, 3); C_ = np.where((t < .07)[..., None], np.array([.20, .09, .05]), np.array(white)) * np.ones((n, k, 1)); M = [Mesh(V, grid_faces(n, k), C_.reshape(-1, 3))]
    if legs: q = np.array([[-.012, -.40, -.01], [.012, -.40, -.01], [-.006, -.66, .0], [.006, -.66, .0]]); M.append(Mesh(q, [[0, 1, 3], [0, 3, 2]], [.06, .05, .05]))
    body = join(*M); nb = len(body.V); S_, K = 15, 7; F_ = grid_faces(S_, K); wc = np.ones((S_ * K, 3)) * np.array(white); sp = np.repeat(np.linspace(0, 1, S_), K); ch = np.tile(np.linspace(0, 1, K), S_); wc[(sp > .86) | ((ch > .80) & (sp > .45) & (dark is not None))] = dark if dark is not None else white; W_ = [Mesh(np.zeros((S_ * K, 3)), F_, wc) for _ in range(2)]; m = join(body, *W_); m.nb, m.S, m.K, m.span = nb, S_, K, span; return m
def flap(m, ph, amp=.62):
    """two-joint wing beat: inner arm leads, hand follows with lag and flexes on the upstroke"""
    V = m.V.copy(); s = np.linspace(0, 1, m.S)[:, None]; c = np.linspace(0, 1, m.K)[None]; a1 = amp * math.sin(ph) + .12; a2 = amp * 1.15 * math.sin(ph - .75) + .02; ds = m.span / 2 / (m.S - 1); ang = np.where(s < .42, a1, a1 * .35 + a2 * .8)[:, 0]; fold = 1 - .22 * max(0, math.cos(ph)) * ss(.3, 1, s[:, 0]); X = np.cumsum(np.cos(ang) * ds * fold) + .03; Z = np.cumsum(np.sin(ang) * ds) + .03; ch = np.interp(s, [0, .15, .5, .8, 1], [.20, .225, .20, .15, .05]); sw = np.interp(s, [0, .4, 1], [0, .055, -.06]); Y = .06 + sw - c * ch; cam_ = .018 * np.sin(c * np.pi) * (1 - s) ; W_ = np.stack([X[:, None] + 0 * c, Y, Z[:, None] + cam_ - .05 * c * math.cos(ph) * s], -1).reshape(-1, 3); n = m.S * m.K; V[m.nb:m.nb + n] = W_; V[m.nb + n:] = W_ * [-1, 1, 1]; V[:m.nb, 2] -= .018 * math.sin(ph); return V.astype(np.float32)
# ---------------------------------------------------------------- per-scene casts
TRI = None; FLK = None
def bed_z(name):      # height fields without bpy: reuse the numpy parts of the scene file
    return None
def devonian(env, c, z, cam, u, t, mirror):
    global TRI
    if mirror or u < 8 or u > 23: return
    if TRI is None: TRI = [trilobite(i) for i in range(3)]
    LI = dict(dir=sund(*env.P['sun']), sun=(4.2, 4.05, 3.8), sky=(1.0, 1.15, 1.35), gnd=(.55, .5, .42))
    for i, (x0, y0, a0, L0, v, k, ph) in enumerate(((.38, 2.98, 1.05, .165, .020, 0, 0), (-.34, 3.42, -1.9, .175, .016, 1, 2.1), (.78, 3.75, 2.5, .13, .024, 2, 4.), (-.95, 3.20, -.4, .14, .018, 0, 1.2), (.05, 4.25, .6, .16, .02, 1, 3.3), (1.5, 3.5, 1.9, .16, .015, 2, 5.))):
        w = u - 9; s = v * (w + 1.1 * math.sin(w * .8 + ph) * .8); a = a0 + .28 * math.sin(w * .22 + ph) + .05 * math.sin(w * 2.1 + ph); x, y = x0 - math.sin(a0) * s, y0 + math.cos(a0) * s; zz = float(DEV(x, y)) + .003 + .0012 * math.sin(w * 7 + ph); d = .55; blob(c, z, cam, (x + .018, y + .004, zz), L0 * .26, L0 * .52, .05, a, .62); draw(c, z, cam, TRI[k], (x, y, zz), a, L0, LI, spec=.10)
def DEV(x, y):
    global _dev
    if '_dev' not in globals():
        import types; sys.modules.setdefault('bpy', types.ModuleType('bpy')); src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib.py')).read(); i = src.index('# ---------------------------------------------------------------- numpy noise / terrain'); j = src.index("PREV = 'preview'"); g = dict(np=np, math=math); exec(src[i:j], g); s = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scene_devonian.py')).read(); i = s.index('ZW ='); j = s.index('def pick'); exec(s[i:j], g); _dev = g['H']
    return _dev(np.array([x]), np.array([y]))[0]
def florida(env, c, z, cam, u, t, mirror):
    """a skein of white ibis crossing behind the cypress, and a slow alligator gliding mid-slough"""
    global FLK
    if FLK is None: FLK = bird(.95)
    LI = dict(dir=sund(*env.P['sun']), sun=(4.0, 3.5, 2.7), sky=(.95, 1.05, 1.2), gnd=(.35, .36, .33)); r = np.random.default_rng(5)
    for i in range(13):
        side = 1 if i % 2 else -1; k = (i + 1) // 2; off = np.array([side * k * 1.15 + r.normal(0, .25), -k * 1.5 + r.normal(0, .3), r.normal(0, .35)]); f = r.uniform(2.9, 3.3); ph = r.uniform(0, 6.3); gl = ss(.35, .6, .5 + .5 * math.sin(t * .55 + i * .35)); hd = -1.15; R = np.array([[math.cos(hd), -math.sin(hd)], [math.sin(hd), math.cos(hd)]]); p = np.array([5.6, 79.8]) + R @ (off[:2] + [0, 9.5 * (u - 2.5)]); draw(c, z, cam, FLK, (p[0], p[1], 15.5 + off[2] + .5 * math.sin(t * .7 + i)), hd, 1., LI, V=flap(FLK, 2 * math.pi * f * t + ph, .15 + .5 * gl), trans=.45, spec=.01)
FER = None; GUL = None
def boxm(c, d, col, tp=(1., 1.)):
    """box with optional taper of its top (x, y)"""
    x, y, z = np.array(d) / 2; V = np.array([[sx * x * (tp[0] if sz > 0 else 1), sy * y * (tp[1] if sz > 0 else 1), sz * z] for sz in (-1, 1) for sy in (-1, 1) for sx in (-1, 1)]) + np.array(c); F_ = []
    for q in ((0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)): F_ += [V[list(q)]]
    return Mesh(np.concatenate(F_), [[4 * k, 4 * k + a, 4 * k + b] for k in range(6) for a, b in ((1, 2), (2, 3))], col)
def person(r, p):
    """a standing figure, only ever seen from 200 m: proportions, posture and clothing colours are what reads"""
    h = r.uniform(1.58, 1.86); col = [(.05, .06, .08), (.24, .22, .19), (.10, .14, .20), (.32, .12, .08), (.42, .40, .36), (.12, .15, .10)][r.integers(6)]; leg = [(.05, .05, .07), (.14, .12, .10), (.08, .10, .15)][r.integers(3)]; sk = [(.42, .27, .19), (.20, .11, .07), (.33, .20, .13)][r.integers(3)]; a = np.linspace(0, 2 * np.pi, 9)[None]; t = np.array([0, .05, .25, .47, .50, .66, .79, .825, .85, .872, .90, .935, .97, 1.])[:, None]; lean = r.normal(0, .03)
    w = np.array([.09, .10, .13, .16, .165, .165, .215, .17, .065, .060, .085, .092, .072, .012])[:, None]; V = np.stack([w * np.cos(a), w * .62 * np.sin(a) + lean * t, t * h + 0 * a], -1).reshape(-1, 3); C_ = np.where(t < .47, leg, np.where(t < .845, col, np.where(t > .945, (.05, .035, .025), sk)))[:, None].repeat(9, 1).reshape(-1, 3); m = Mesh(V, grid_faces(14, 9), C_); c, s_ = math.cos(r.uniform(0, 6.3)), math.sin(r.uniform(0, 6.3)); m.V = (m.V * [1, 1, 1]).astype(np.float32); return Mesh(m.V + np.array(p), m.F, m.C)
def ferry():
    """26 m electric catamaran ferry: twin slender hulls, glazed saloon with mullions, timber upper deck under a photovoltaic canopy, mast, rails, a few passengers.  bow +Y, waterline z = 0"""
    r = np.random.default_rng(7); wh, tim, gl, dk, pv = (.52, .54, .53), (.36, .22, .12), (.035, .05, .06), (.06, .065, .07), (.025, .035, .06); M = []
    for sx in (-2.9, 2.9):
        n = 22; t = np.linspace(0, 1, n)[:, None]; a = np.linspace(0, 1, 9)[None]; hw = np.interp(t, [0, .12, .65, .9, 1], [.62, .80, .80, .42, .03]); zz = np.array([1.35, .9, .35, -.35, -.8, -.35, .35, .9, 1.35])[None] * np.ones((n, 1)); xx = np.array([1., 1., .96, .75, 0, -.75, -.96, -1., -1.])[None]; y = -13 + 26 * t + np.interp(t, [0, .85, 1], [0, 0, .9]) * (zz + .8) / 2.1; V = np.stack([sx + xx * hw, y + 0 * a, zz + np.interp(t, [0, .7, 1], [0, 0, .45]) * (zz > 0)], -1).reshape(-1, 3); cc = np.where((zz.ravel() < .28)[:, None], dk, wh); M.append(Mesh(V, grid_faces(n, 9), cc))
    M += [boxm((0, -.6, 1.42), (7.5, 23.6, .28), wh), boxm((0, -1.6, 2.72), (6.7, 18.4, 2.3), wh, (.95, .965)), boxm((0, -1.6, 2.84), (6.86, 18.1, 1.12), gl, (.965, .97)), boxm((0, -1.8, 3.98), (7.3, 20.2, .20), wh), boxm((0, -1.8, 4.10), (7.0, 19.8, .06), tim), boxm((0, 5.9, 5.10), (4.0, 3.6, 2.0), wh, (.88, .78)), boxm((0, 6.0, 5.28), (4.06, 3.66, .86), gl, (.93, .88)), boxm((0, -3.6, 6.52), (7.2, 14.6, .12), wh), boxm((0, -3.6, 6.60), (6.9, 14.2, .05), pv), boxm((0, 4.9, 7.5), (.12, .12, 2.9), dk), boxm((0, 4.9, 8.1), (1.5, .10, .08), dk), boxm((0, 8.9, 1.75), (5.6, 3.9, .40), wh, (.7, .9))]
    for y in np.arange(-10.2, 7.3, 1.55): M += [boxm((sx * 3.36, y, 2.84), (.10, .16, 1.16), wh) for sx in (-1, 1)]
    for y in np.arange(-10.4, 3.6, 2.75): M += [boxm((sx * 3.35, y, 5.3), (.11, .11, 2.4), wh) for sx in (-1, 1)]
    for zz in (4.55, 4.85, 5.12): M += [boxm((sx * 3.42, -3.9, zz), (.04, 15.4, .035), dk) for sx in (-1, 1)] + [boxm((0, -11.6, zz), (6.8, .04, .035), dk)]
    for zz in (1.95, 2.35): M += [boxm((sx * 2.75, 9.0, zz), (.04, 4.2, .035), dk) for sx in (-1, 1)]
    for (x, y) in [(3.0, -9.1), (2.9, -8.5), (-2.8, -7.6), (3.05, -4.3), (-3.0, -3.0), (2.95, -1.1), (2.9, -.5), (-2.9, 1.4), (1.0, -6.2)]: M.append(person(r, (x + r.normal(0, .06), y, 4.12)))
    for (x, y) in [(1.6, 8.3), (-.9, 9.1)]: M.append(person(r, (x, y, 1.95)))
    return join(*M)
def wake(u):
    """low, broken foam at the two stems and astern; rebuilt so that it drifts aft"""
    r = np.random.default_rng(3); M = []
    for sx in (-2.9, 2.9):
        for sd in (-1, 1): n = 40; t = np.linspace(0, 1, n)[:, None]; k = np.array([0, .5, 1])[None]; w = .12 + .55 * t; ph = np.sin(t * 60 - u * 14 + sx) * .5 + np.sin(t * 23 - u * 6.5 + sd) * .5; V = np.stack([sx + sd * (.25 + 2.5 * t ** 1.1 + w * k * (1 + .35 * ph)), 12.6 - 15 * t + 0 * k, .05 + .16 * np.exp(-t * 7) * (1 - k) + 0 * k], -1).reshape(-1, 3); f = np.clip(.62 * np.exp(-t * 3.2) * (.75 + .6 * ph), .0, 1) * (1 - .7 * np.abs(k - .4)); M.append((Mesh(V, grid_faces(n, 3), np.repeat(.10 + .62 * f.reshape(-1, 1), 3, 1)), float(.5)))
    n = 60; t = np.linspace(0, 1, n)[:, None]; k = np.linspace(-1, 1, 9)[None]; ph = np.sin(t * 90 - u * 11 + 5 * k) * np.sin(k * 7 + t * 31 - u * 4); V = np.stack([k * (3.4 + 3.5 * t), -12.8 - 46 * t + 0 * k, .04 + 0 * t * k], -1).reshape(-1, 3); f = np.clip(np.exp(-t * 2.6) * (.45 + .55 * ph), 0, 1) * (1 - np.abs(k) ** 3 * .6); M.append((Mesh(V, grid_faces(n, 9), np.repeat(.10 + .55 * f.reshape(-1, 1), 3, 1)), .42)); return M
def fpos(u): az = math.radians(np.interp(u, [-3, 30], [63, 23])); d = np.interp(u, [-3, 12, 30], [262, 190, 322]); return np.array([-math.sin(az) * d, math.cos(az) * d])
FP = [(-3 + .25 * k) for k in range(133)]; FQ = np.stack([fpos(q) for q in FP]); FQ = np.stack([np.convolve(np.pad(FQ[:, i], 30, 'reflect', reflect_type='odd'), np.hanning(61) / np.hanning(61).sum(), 'valid') for i in range(2)], 1)
def brooklyn(env, c, z, cam, u, t, mirror):
    """an electric ferry crossing below the old bridge, gulls working the wind over the reefs"""
    global FER, GUL
    if FER is None: FER = ferry(); GUL = bird(1.35, white=(.80, .80, .79), legs=False); nb = GUL.nb; q = GUL.V[:nb, 1]; GUL.V[:nb, 1] = np.where(q > .02, .02 + (q - .02) * .42, q * .8); w_ = GUL.C[nb:]; w_[w_[:, 0] > .5] = (.50, .52, .55); GUL.C[:int(nb * .08)] = (.55, .38, .06)
    LI = dict(dir=sund(*env.P['sun']), sun=(3.6, 3.1, 2.4), sky=(.85, .98, 1.18), gnd=(.28, .30, .30)); zw = env.P['water']['zw']; p = np.array([np.interp(u, FP, FQ[:, i]) for i in range(2)]); q = np.array([np.interp(u + .5, FP, FQ[:, i]) for i in range(2)]) - p; hd = math.atan2(-q[0], q[1]); tl = rx(.006 * math.sin(t * .9)) @ ry(.010 * math.sin(t * .63 + 1)); P = (p[0], p[1], zw + .04 * math.sin(t * .8))
    draw(c, z, cam, FER, P, hd, 1., LI, spec=.10, tilt=tl)
    if not mirror: [draw(c, z, cam, m, (p[0], p[1], zw), hd, 1., LI, spec=0., opacity=o) for m, o in wake(u)]
    for i, (u0, a0, rate, d, h, f) in enumerate(((.8, 40, -7.0, 45, 12, 2.5), (1.1, 47, -6.6, 52, 15, 2.7), (9.5, 60, -5.7, 60, 17, 2.4), (10.2, 66, -6.0, 56, 13, 2.8), (9.0, 71, -5.2, 74, 20, 2.5), (17.0, -20, -8.4, 38, 10, 2.6), (17.6, -14, -7.7, 47, 14, 2.5))):
        az = math.radians(a0 + rate * (u - u0) + 3 * math.sin(.5 * u + i * 2)); dd = d + 5 * math.sin(.33 * u + i * 1.7); gl = ss(.45, .7, .5 + .5 * math.sin(t * .8 + i * 1.9)); pz = h + 1.6 * math.sin(.42 * u + i) + .05 * math.sin(2 * math.pi * f * t); draw(c, z, cam, GUL, (-math.sin(az) * dd, math.cos(az) * dd, pz), az - math.pi / 2 + .25 * math.sin(.33 * u + i), 1., LI, V=flap(GUL, 2 * math.pi * f * t + i, .10 + .48 * gl), trans=.35, spec=.01, tilt=ry(.22 * math.sin(.42 * u + i * 2)))
CAST = dict(devonian=devonian, florida=florida, brooklyn=brooklyn)
