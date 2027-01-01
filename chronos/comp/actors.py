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
        side = 1 if i % 2 else -1; k = (i + 1) // 2; off = np.array([side * k * 1.15 + r.normal(0, .25), -k * 1.5 + r.normal(0, .3), r.normal(0, .35)]); f = r.uniform(2.9, 3.3); ph = r.uniform(0, 6.3); gl = ss(.35, .6, .5 + .5 * math.sin(t * .55 + i * .35)); hd = -1.15; R = np.array([[math.cos(hd), -math.sin(hd)], [math.sin(hd), math.cos(hd)]]); p = np.array([-36., 74.]) + R @ (off[:2] + [0, 9.5 * (u - 7.5)]); draw(c, z, cam, FLK, (p[0], p[1], 15.5 + off[2] + .5 * math.sin(t * .7 + i)), hd, 1., LI, V=flap(FLK, 2 * math.pi * f * t + ph, .15 + .5 * gl), trans=.45, spec=.01)
CAST = dict(devonian=devonian, florida=florida)
