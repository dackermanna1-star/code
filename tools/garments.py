"""Things the asset packs do not have: quilted puffer coats, hi-vis vests, backpacks, baseball caps, scarves, headphones, earbuds, and shell-fur beards and cropped hair.
All of them are grown from the wearer's own body so they fit.  Metres, y up, facing +z."""
import numpy as np, cv2
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
import human as h
from human import Part

def noise(n, sc, seed, oct=4, ani=(1, 1)):
    r = np.random.default_rng(seed); o = np.zeros((n, n), np.float32); a = 1
    for k in range(oct):
        c = max(2, int(sc * 2 ** k)); g = r.random((max(2, int(c * ani[1])), max(2, int(c * ani[0])))).astype(np.float32); g = np.pad(g, ((0, 1), (0, 1)), 'wrap'); o += a * cv2.resize(g, (n, n), interpolation=cv2.INTER_CUBIC); a *= .5
    return (o - o.min()) / (o.max() - o.min())
def nmap(H, k):
    gy, gx = np.gradient(H); n = np.dstack([-gx * k, gy * k, np.ones_like(H)]); n /= np.linalg.norm(n, axis=2, keepdims=True); return np.uint8(np.clip(n * .5 + .5, 0, 1) * 255)
def normals(V, F):
    n = np.zeros_like(V)
    for k in sorted({len(f) for f in F}):
        q = np.array([[v for v, _ in f] for f in F if len(f) == k]); c = np.cross(V[q[:, 2]] - V[q[:, 0]], V[q[:, -1]] - V[q[:, 1]])
        for j in range(k): np.add.at(n, q[:, j], c)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def rings(F, n):
    a = [set() for _ in range(n)]
    for f in F:
        q = [v for v, _ in f]
        for i in range(len(q)): a[q[i]].add(q[i - 1]); a[q[i - 1]].add(q[i])
    return [np.array(sorted(s), int) for s in a]
def smooth(V, F, it, lam=.5, keep=None):
    A = rings(F, len(V)); V = V.copy(); u = [i for i in range(len(V)) if len(A[i]) and (keep is None or not keep[i])]
    for _ in range(it):
        N = V.copy()
        for i in u: N[i] += lam * (V[A[i]].mean(0) - V[i])
        V = N
    return V
def border(F, n):
    e = {}; b = np.zeros(n, bool)
    for f in F:
        q = [v for v, _ in f]
        for i in range(len(q)): k = tuple(sorted((q[i - 1], q[i]))); e[k] = e.get(k, 0) + 1
    for (i, j), c in e.items():
        if c == 1: b[i] = b[j] = True
    return b
def catmull(V, F, W, extra=None):
    """one linear-ish subdivision: split every quad in four, new points averaged; UVs in F are recomputed by the caller"""
    E = {}; NV = [V]; NW = [W]; k = len(V); ev, ew = [], []
    F = [f for f in F if len(f) == 4]; G = []
    fc = np.array([[v for v, _ in f] for f in F])
    def mid(a, b):
        nonlocal k
        t = (min(a, b), max(a, b))
        if t not in E: E[t] = k; ev.append((V[a] + V[b]) / 2); ew.append((W[a] + W[b]) / 2); k += 1
        return E[t]
    M = [[mid(q[i], q[(i + 1) % 4]) for i in range(4)] for q in fc]; c0 = k
    for i, q in enumerate(fc):
        c = c0 + i; m = M[i]
        for j in range(4): G.append([(q[j], -1), (m[j], -1), (c, -1), (m[j - 1], -1)])
    return np.vstack([V, np.array(ev), V[fc].mean(1)]), G, np.vstack([W, np.array(ew), W[fc].mean(1)])

def shell(ctx, sel, off, smooth_it=6, sub=1):
    """offset copy of the body-tights helper for the vertices chosen by sel(V, w, j)"""
    V, W, H, J = ctx['V'], ctx['W'], ctx['H'], ctx['J']; B = [f for g, f in h.base()[2] if g == 'helper-tights']; m = sel(V, W, H, J); F = [f for f in B if all(m[v] for v, _ in f)]
    ids = sorted({v for f in F for v, _ in f}); mp = {v: i for i, v in enumerate(ids)}; F = [[(mp[v], -1) for v, _ in f] for f in F]; P = V[ids].copy(); w = W[ids].copy()
    P = smooth(P, F, smooth_it, .5, None); n = normals(P, F); P += n * (off(P, w) if callable(off) else off)[:, None] if callable(off) else n * off
    P = smooth(P, F, 3, .5, border(F, len(P)))
    for _ in range(sub): P, F, w = catmull(P, F, w)
    P = smooth(P, F, 2, .5, border(F, len(P))); return P, F, w
def limb(ctx, w):
    """which tube each vertex belongs to: 0 torso, 1 left arm, 2 right arm"""
    J = ctx['J']; L = sum(w[:, J[b]] for b in ('upperarm_l', 'lowerarm_l', 'hand_l')); R = sum(w[:, J[b]] for b in ('upperarm_r', 'lowerarm_r', 'hand_r')); return np.where(L > .5, 1, np.where(R > .5, 2, 0))
def tubeuv(ctx, P, F, w):
    """u around each tube, v along it (metres), with seams split"""
    J, H = ctx['J'], ctx['H']; l = limb(ctx, w); uv = np.zeros((len(P), 2)); g = np.zeros((len(P), 3)); c0 = np.array([0, 0, H[J['spine_02']][2] + .02])
    for k, s in ((0, None), (1, 'l'), (2, 'r')):
        i = l == k
        if k == 0: a = np.array([0, 1., 0]); c = c0; r = .17; d1, d2 = np.array([1., 0, 0]), np.array([0, 0, 1.])
        else: c = H[J['upperarm_' + s]]; a = H[J['hand_' + s]] - c; a /= np.linalg.norm(a); r = .07; d2 = np.cross(a, [0, 1., 0]); d2 /= np.linalg.norm(d2); d1 = np.cross(d2, a)
        q = P[i] - c; uv[i, 1] = q @ a; uv[i, 0] = np.arctan2(q @ d1, q @ d2) * r; g[i] = a
    T, G, K = [], [], {}; per = {0: .17, 1: .07, 2: .07}
    for f in F:
        q = [v for v, _ in f]; k = l[q[0]]; u = uv[q].copy()
        if k == 0 and any(l[v] for v in q) or k and any(l[v] != k for v in q):   # shoulder faces: use the torso frame
            pc = P[q] - c0; u = np.c_[np.arctan2(pc[:, 0], pc[:, 2]) * .17, pc[:, 1]]; k = 0
        pr = 2 * np.pi * per[int(k)]; u[:, 0] = u[0, 0] + (u[:, 0] - u[0, 0] + pr / 2) % pr - pr / 2; q2 = []
        for v, a in zip(q, u):
            t = (v, round(float(a[0]), 4), round(float(a[1]), 4))
            if t not in K: K[t] = len(T); T.append(a)
            q2.append((v, K[t]))
        G.append(q2)
    return np.array(T), G, uv, l

def puffer(ctx, col, bank=.085, sleeveless=False, length=.0, thick=.026, col2=None, seed=1, name='puffer'):
    J, H = ctx['J'], ctx['H']; hem = H[J['thigh_l']][1] - .015 - length; W = ctx['W']; top = H[J['neck_01']][1] + .035
    def sel(V, w, H, J):
        arm = sum(w[:, J[b]] for b in ('hand_l', 'hand_r')); leg = sum(w[:, J[b]] for b in ('thigh_l', 'thigh_r', 'calf_l', 'calf_r')); m = (V[:, 1] > hem) & (V[:, 1] < top) | (np.abs(V[:, 0]) > .2 * V[:, 1].max() / 1.75) & (V[:, 1] > hem - .3)
        m &= ~((np.abs(V[:, 0]) < .3) & (V[:, 1] < hem)); ln = w[:, J['lowerarm_l']] + w[:, J['lowerarm_r']]; ua = w[:, J['upperarm_l']] + w[:, J['upperarm_r']]
        d = np.minimum(np.linalg.norm(V - H[J['hand_l']], axis=1), np.linalg.norm(V - H[J['hand_r']], axis=1)); m &= (arm < .35) & (d > .012)
        if sleeveless: m &= (ln < .1) & (ua < .62)
        return m & (leg < .98)
    P, F, w = shell(ctx, sel, lambda P, w: np.where(limb(ctx, w) > 0, thick * .72, thick) * np.clip((top + .01 - P[:, 1]) / .05, .45, 1), 10, 2); T, G, uv, l = tubeuv(ctx, P, F, w); n = normals(P, F)
    s = np.abs(np.sin(np.pi * uv[:, 1] / bank)); r = np.random.default_rng(seed); lump = np.sin(uv[:, 0] * 41 + 3 * np.sin(uv[:, 1] * 23 + seed)) * .5 + .5
    wide = np.abs(uv[:, 0]) < .012; front = (l == 0) & (np.abs(P[:, 0]) < .014) & (P[:, 2] > H[J['spine_03']][2]); d = (s ** .45 * (.75 + .35 * lump) - .55) * thick * .62; d[front] = -thick * .25; P = P + n * d[:, None]
    # quilting texture, one bank per repeat in v, half a metre in u
    N = 512; y, x = np.mgrid[0:N, 0:N] / N; v = np.abs(np.sin(np.pi * y)); big = noise(N, 5, seed, 3, (2.4, 1)); fine = noise(N, 9, seed + 1, 4, (1, .22)); ht = v ** .5 * 1.1 + .34 * big * v + .22 * fine * (1 - v) ** 1.5 + .16 * fine; nm = nmap(gaussian_filter(ht, 1.2, mode='wrap'), 26)
    c = np.array(col) * 255; sh = (.66 + .34 * v ** .5) * (.90 + .16 * big); im = np.uint8(np.clip(sh[..., None] * c, 0, 255)); st = np.abs(y - .5) > .488; im[st] = im[st] * .55
    return Part(name, P, T / [.5, bank], G, w, im, nm, 'nylon', two=True, flip=True, hem=float(hem))
def hoodroll(ctx, parts, col, seed=1, r0=.030):
    """a coat's hood lying folded behind the neck"""
    J, H = ctx['J'], ctx['H']; t, BV, BW = bvh(parts); c = H[J['neck_01']]; w = np.zeros(BW.shape[1]); w[J['spine_03']] = .85; w[J['neck_01']] = .15; out = []
    for k, (rr, dy, s, fl) in enumerate(((.098, .030, 1., .62), (.120, -.012, 1.25, .5))):
        a = np.linspace(-2.05, 2.05, 30) * (1 if k == 0 else .72); b = np.cos(a / (2.05 if k == 0 else 1.5) * np.pi / 2) ** .6; P = np.c_[np.sin(a) * rr * (1.02 + .06 * b), c[1] + dy + .030 * (1 - b) * (0 if k else 1) - .020 * b * k, c[2] - .004 - np.cos(a) * rr * (1 + .12 * k)]
        V, T, F = tube(P, r0 * s * (.25 + .95 * b) * (1 + .07 * np.sin(a * 9 + seed)), 14, (1, 5), 1 / fl * .9, None); out.append(rigid('hood', V, T, F, w, None, None, 'nylon', wrap=True))
    N = 512; y, x = np.mgrid[0:N, 0:N] / N; f = noise(N, 7, seed, 4, (1, .5)); im = np.uint8(np.clip(np.array(col) * 255 * (.82 + .3 * f)[..., None], 0, 255)); nm = nmap(gaussian_filter(f, 1.5), 40)
    for p in out: p.tex, p.nrm = im, nm
    return out
def vest(ctx, col=(.95, .30, .05), name='hivis'):
    J, H = ctx['J'], ctx['H']; hem = H[J['thigh_l']][1] + .02; top = H[J['neck_01']][1] - .02
    def sel(V, w, H, J): return (V[:, 1] > hem) & (V[:, 1] < top + .02) & (w[:, J['upperarm_l']] + w[:, J['upperarm_r']] < .5) & (w[:, J['lowerarm_l']] + w[:, J['lowerarm_r']] < .05) & (w[:, J['thigh_l']] + w[:, J['thigh_r']] < .9)
    P, F, w = shell(ctx, sel, .026, 14, 1); T, G, uv, l = tubeuv(ctx, P, F, w); n = normals(P, F); N = 1024; ht = noise(N, 6, 5, 4, (.5, 1.6)); im = np.zeros((N, N, 3)); im[:] = np.array(col); y, x = np.mgrid[0:N, 0:N] / N; Y = -.35 + y * .8; X = (x - .5) * 1.1   # Y metres above spine_02, X round the body
    mesh = (.9 + .1 * np.sign(np.sin(x * 900) * np.sin(y * 760))); im *= mesh[..., None]
    lime = np.array([.72, .92, .10]); sil = np.array([.72, .74, .74]); ax = np.abs(X); vs = (np.abs(ax - (.115)) < .036) | (np.abs(ax - (.534 - .115)) < .036); vs2 = (np.abs(ax - .115) < .023) | (np.abs(ax - .419) < .023); hs = (np.abs(Y + .06) < .036); hs2 = np.abs(Y + .06) < .023
    im[vs & (Y > -.09)] = lime; im[hs] = lime; im[vs2 & (Y > -.09)] = sil; im[hs2] = sil; im *= (.82 + .3 * ht)[..., None]; im[(np.abs(X) < .006)] *= .35; T = np.c_[T[:, 0] / 1.1 + .5, (T[:, 1] + .35 - (H[J['spine_02']][1])) / .8]
    return Part(name, P, T, G, w, np.uint8(np.clip(im, 0, 1) * 255), nmap(gaussian_filter(ht, 2), 40), 'hivis', two=True, flip=True)

def bvh(parts):
    from mathutils.bvhtree import BVHTree
    V, F, k = [], [], 0
    for p in parts: V.append(p.V); F += [[v + k for v, _ in f] for f in p.F]; k += len(p.V)
    V = np.vstack(V); return BVHTree.FromPolygons(V.tolist(), F), V, np.vstack([p.W for p in parts])
def tube(C, R, n, uv=(1, 1), flat=1., up=None, close=False):
    """swept tube through points C with radii R (scalar or (a, b)); returns V, T, F"""
    C = np.array(C, float); m = len(C); t = np.gradient(C, axis=0) if not close else np.roll(C, -1, 0) - np.roll(C, 1, 0); t /= np.linalg.norm(t, axis=1, keepdims=True); V, T, F = [], [], []; u0 = np.array(up if up is not None else [0, 1., 0], float); R = np.broadcast_to(np.array(R, float), (m,)) if np.ndim(R) < 2 else R; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    for i in range(m):
        a = (up[i] if np.ndim(up) == 2 else u0); b = np.cross(t[i], a); b /= max(np.linalg.norm(b), 1e-6); a = np.cross(b, t[i])
        for j in range(n + 1): th = 2 * np.pi * j / n; V.append(C[i] + (a * np.cos(th) * flat + b * np.sin(th)) * R[i]); T.append([j / n * uv[0], s[i] * uv[1]])
    q = n + 1
    for i in range(m - 1 + close):
        for j in range(n): a, b = i * q + j, ((i + 1) % m) * q + j; F.append([(a, a), (a + 1, a + 1), (b + 1, b + 1), (b, b)])
    return np.array(V), np.array(T), F
def rigid(name, V, T, F, W1, tex, nrm, kind, **k): return Part(name, V, T, F, np.tile(W1, (len(V), 1)), tex, nrm, kind, **k)
def cloth_tex(col, seed, weave=140, k=.10, n=512):
    y, x = np.mgrid[0:n, 0:n] / n; w = np.sin(x * weave * np.pi) * np.sin(y * weave * np.pi); nz = noise(n, 5, seed); c = np.clip(np.array(col) * (.84 + .3 * nz + k * w)[..., None], 0, 1); return np.uint8(c * 255), nmap(gaussian_filter(nz * 3 + w * .25, .7), 6)

def box(sz, r, div=6):
    """rounded box centred on the origin with per-face UVs"""
    V, T, F = [], [], []; s = np.array(sz) / 2
    for ax in range(3):
        for sg in (-1, 1):
            a, b = (ax + 1) % 3, (ax + 2) % 3; k = len(V)
            for i in range(div + 1):
                for j in range(div + 1):
                    p = np.zeros(3); p[ax] = sg; p[a] = 2 * i / div - 1; p[b] = 2 * j / div - 1; q = p * s; c = np.clip(q, -(s - r), s - r); d = q - c; l = np.linalg.norm(d); V.append(c + (d / l * r if l > 1e-9 else d)); T.append([i / div, j / div])
            for i in range(div):
                for j in range(div): q = [k + i * (div + 1) + j, k + (i + 1) * (div + 1) + j, k + (i + 1) * (div + 1) + j + 1, k + i * (div + 1) + j + 1]; q = q if sg > 0 else q[::-1]; F.append([(v, v) for v in q])
    return np.array(V), np.array(T, float), F
def backpack(ctx, parts, col=(.10, .11, .13), seed=3):
    J, H = ctx['J'], ctx['H']; t, BV, BW = bvh(parts); kd = cKDTree(BV); y1 = H[J['clavicle_l']][1] + .015; y0 = y1 - .45; zb = max(-(t.ray_cast((x, y, -1.), (0, 0, 1.))[0] or [0, 0, 0])[2] for x in (-.06, 0, .06) for y in (y1 - .08, y1 - .2)); out = []
    V, T, F = box((.29, .45, .15), .055, 9); u = V[:, 1] / .45 + .5; V[:, 2] *= 1 - .28 * u; V[:, 2] -= .02 * np.sin(np.pi * np.clip(u, 0, 1)) * (V[:, 2] < 0); V[:, 0] *= 1 - .12 * u ** 2; r = np.random.default_rng(seed); V += .004 * np.sin(V[:, [1, 2, 0]] * 47 + seed); c = np.array([0, (y0 + y1) / 2, -zb - .072]); V = V + c
    n = 512; y, x = np.mgrid[0:n, 0:n] / n; tx, nm = cloth_tex(col, seed, 200, .06, n); d = tx.astype(float) / 255
    for yy in (.62, .2): z = np.abs(y - yy) < .008; d[z & (np.abs(x - .5) < .4)] = [.03, .03, .03]; d[(np.abs(y - yy) < .02) & (np.abs(x - .5) < .42) & ~z] *= .8
    d[(np.abs(y - .03) < .03)] *= .7; W1 = np.zeros(BW.shape[1]); W1[J['spine_03']] = .75; W1[J['spine_02']] = .25; out.append(rigid('pack', V, T, F, W1, np.uint8(np.clip(d, 0, 1) * 255), nm, 'nylon'))
    V, T, F = box((.21, .19, .06), .025, 6); out.append(rigid('pack2', V + c + [0, -.10, -.075], T, F, W1, np.uint8(np.clip(d * .95, 0, 1) * 255), nm, 'nylon'))
    for s in (-1, 1):                                                                  # straps lie on whatever is worn under them
        pts = []
        for a in np.linspace(-.35, 3.45, 22):                                             # round the shoulder: from the back, over, down the chest, under the arm
            x = s * (.088 + .012 * np.sin(max(a, 0))); yo = y1 - .10; o = np.array([x, yo, .0]); d3 = np.array([0, np.sin(a + .0), -np.cos(a)]); q = t.ray_cast((o + d3 * .5).tolist(), (-d3).tolist())[0]
            if q is None or a > 2.7: continue
            l = np.linalg.norm(np.array(q) - o); pts.append(o + d3 * (min(l, .155) + .007))
        for f in np.linspace(.15, 1, 7): y = pts[14][1] if len(pts) > 14 else y1 - .2; yy = (y1 - .20) - .10 * f; x = s * (.10 + .085 * f); q = t.ray_cast((x + s * .05 * f, yy, .6 * (1 - f) + .02), (-s * .4 * f, 0, -1.))[0]; pts.append(np.array(q) + [s * .005, 0, .006] if q is not None else pts[-1] + [s * .02, -.02, -.02])
        pts.append(np.array([s * .135, y0 + .06, -zb - .01])); C = np.array(pts); C = np.array([np.convolve(np.pad(C[:, k], 1, 'edge'), [.25, .5, .25], 'valid') for k in range(3)]).T; ks = np.linspace(0, len(C) - 1, 2 * len(C) - 1); C = np.array([np.interp(ks, np.arange(len(C)), C[:, k]) for k in range(3)]).T
        for it in range(3):                                                             # never closer to the cloth than its own thickness, never cutting through it
            for i in range(1, len(C) - 2):
                c, n, _, d = t.find_nearest(C[i].tolist()); c, n = np.array(c), np.array(n); n = -n if n @ (c - [0, c[1], .0]) < 0 else n; e = (C[i] - c) @ n
                if e < .009 or d > .03: C[i] = c + n * .009 if e < .009 else C[i]
            if it < 2: C[1:-1] = C[1:-1] * .5 + (C[:-2] + C[2:]) * .25
        nr = np.array([np.array(t.find_nearest(p.tolist())[1]) for p in C]); V, T, F = tube(C, .026, 8, (1, 8), .22, nr); _, i = kd.query(V); w = BW[i].copy(); out.append(Part('strap', V, T, F, w, tx, nm, 'nylon', wrap=True))
    return out

def scalp(ctx):
    """how far under a natural hairline each body vertex is (metres, negative = bare skin), borrowed from a fitted close-cropped cut"""
    V = ctx['V']; R, S, *_ = h.asset('hair', 'short04'); U = h.fit(R, S, ctx['raw']); U = (U - [0, ctx['f0'], 0]) * .1; d, _ = cKDTree(U).query(V); m = .012 - d; fs = [[v for v, _ in f] for g, f in h.base()[2] if g == 'body']; e = H_ = ctx['H'][-1]; nb = {}
    for f in fs:
        if V[f[0]][1] > e[1] - .16:
            for i, v in enumerate(f): nb.setdefault(v, set()).update((f[i - 1], f[(i + 1) % len(f)]))
    K = list(nb); A = {v: list(nb[v]) for v in K}
    for op in (max, max, max, min, min, min): m2 = m.copy(); m2[K] = [op(m[v], op(m[A[v]])) for v in K]; m = m2                    # close the gaps between locks
    ear = np.zeros(len(V), bool)
    for s in 'lr':
        t = h.target(f'ears/{s}-ear-wing-incr')
        if t is not None: q = np.linalg.norm(t[1], axis=1); ear[t[0][q > .05 * q.max()]] = True
    zf = V[ear][:, 2].max() if ear.any() else e[2] - .085; m = np.where((V[:, 2] > zf + .013 - .35 * np.clip(e[1] - .004 - V[:, 1], 0, .05)) & (V[:, 1] < e[1] + .002), -.01, m); m = np.where((V[:, 1] < e[1] - .034) & (V[:, 2] > zf - .012), -.01, m); m[ear] = -.012
    for _ in range(2): m2 = m.copy(); m2[K] = [.5 * m[v] + .5 * m[A[v]].mean() for v in K]; m = m2
    m[ear] = -.012; return m
def cap(ctx, col=(.05, .06, .09), logo=None, seed=1):
    V, W, H, J = ctx['V'], ctx['W'], ctx['H'], ctx['J']; body = [f for g, f in h.base()[2] if g == 'body']; head = W[:, J['head']] > .5; eye = H[-1]; top = V[head][:, 1].max(); ln = eye[1] + .034; sk = V[head & (V[:, 1] > ln + .02)][:, 2]; zc = (sk.max() + sk.min()) / 2; m = head & (V[:, 1] > ln + (.0 + (H[-1][2] - V[:, 2]) * .10)) & (np.linalg.norm(V[:, [0, 2]] - [0, zc], axis=1) < .20)
    F = [f for f in body if all(m[v] for v, _ in f)]; ids = sorted({v for f in F for v, _ in f}); mp = {v: i for i, v in enumerate(ids)}; F = [[(mp[v], -1) for v, _ in f] for f in F]; P = smooth(V[ids].copy(), F, 14, .5, border(F, len(ids))); n = normals(P, F); P += n * .011; P[:, 1] += .010 * np.clip((P[:, 1] - ln) / .08, 0, 1); P0 = V[ids]; n0 = normals(P0, F)
    for _ in range(4): P += n0 * np.maximum(0, .0125 - ((P - P0) * n0).sum(1))[:, None]; P = P * .6 + smooth(P.copy(), F, 1, .5, border(F, len(ids))) * .4                 # the crown clears the skull everywhere
    P += n0 * np.maximum(0, .0115 - ((P - P0) * n0).sum(1))[:, None];  bo = border(F, len(P)); P[bo, 1] = ln - .002 + (eye[2] - P[bo, 2]) * .06
    from mathutils.bvhtree import BVHTree
    tb = BVHTree.FromPolygons(V.tolist(), [[v for v, _ in f] for f in body])
    for i, v in enumerate(P):                                                          # rim included: stay a finger's width outside the skull at that height
        d = v - [0, v[1], zc]; l = np.linalg.norm(d)
        if l > .03: q = tb.ray_cast((v + d / l * .2).tolist(), (-d / l).tolist(), .3)[0]; P[i] = v + d / l * max(0, np.linalg.norm(np.array(q)[[0, 2]] - [0, zc]) + .0095 - l) if q is not None else v
    a = np.arctan2(P[:, 0], P[:, 2] - zc); r = np.linalg.norm(P[:, [0, 2]] - [0, zc], axis=1); T = np.c_[.5 + r * np.sin(a) * 3.6, .5 + r * np.cos(a) * 3.6]; F = [[(v, v) for v, _ in f] for f in F]
    W1 = np.zeros(W.shape[1]); W1[J['head']] = 1; N = 512; y, x = np.mgrid[0:N, 0:N] / N; tx, nm = cloth_tex(col, seed, 180, .05, N); d = tx.astype(float) / 255; an = np.arctan2(x - .5, y - .5); rr = np.hypot(x - .5, y - .5); st = np.abs(np.sin(an * 3)) * rr < .004; d[st] *= .5; d[rr < .02] *= .7
    if logo is not None: q = (np.abs(x - .5) < .085) & (np.abs(y - .20) < .045); e = (np.abs(np.abs(x - .5) - .045) < .014) | (np.abs(y - .20) < .012); d[q & e] = logo
    dome = rigid('cap', P, T, F, W1, np.uint8(np.clip(d, 0, 1) * 255), nm, 'cloth', two=True); fr = P[bo]; fa = np.arctan2(fr[:, 0], fr[:, 2] - zc); so = np.argsort(fa); fr, fa = fr[so], fa[so]; k = []
    for u in np.linspace(-1.02, 1.02, 15):                                               # brim follows the front edge of the crown
        q = [np.interp(u, fa, fr[:, k_]) for k_ in range(3)]; q[0] *= 1.02
        for t in np.linspace(0, 1, 5): L = .072 * np.cos(u * .98) ** .55; k.append([q[0] * (1 + .02 * t), q[1] + .004 - .010 * t - .035 * t * (q[0] / .075) ** 2 * .6 - .006 * t * t, q[2] + L * t])
    k = np.array(k); G = [[(i * 5 + j, i * 5 + j), (i * 5 + j + 1,) * 2, (i * 5 + 6 + j,) * 2, (i * 5 + 5 + j,) * 2] for i in range(14) for j in range(4)]; tt = np.array([[i / 14, j / 4] for i in range(15) for j in range(5)]); return [dome, rigid('brim', k, tt, G, W1, tx, nm, 'cloth', two=True)]
def shells(ctx, mask, length, n, col, name, seed=1, curl=0., thick=1.0, droop=0., scale=1.):
    """layered fur: mask (0..1 per body vertex) scales length; alpha falls with height so strands taper"""
    V, W = ctx['V'], ctx['W']; bT = h.base()[1]; body = [f for g, f in h.base()[2] if g == 'body' and any(mask[v] > .02 for v, _ in f)]; ids = sorted({v for f in body for v, _ in f}); mp = {v: i for i, v in enumerate(ids)}; nr = normals(V, [f for g, f in h.base()[2] if g == 'body'])[ids]; mk = mask[ids]; P0 = V[ids]; tt = sorted({t for f in body for _, t in f}); mt = {t: i for i, t in enumerate(tt)}; VV, TT, FF, WW = [], [], [], []
    for k in range(n):
        a = (k + .6) / n; o = nr * (length * a * np.clip(mk * 1.4, .15, 1))[:, None]; o[:, 1] -= droop * a * a * length; VV.append(P0 + o); u = bT[tt] % 1; TT.append(np.c_[(u[:, 0] + 0) , u[:, 1]] + [k, 0]); FF += [[(mp[v] + k * len(ids), mt[t] + k * len(tt)) for v, t in f] for f in body]; WW.append(W[ids])
    p = Part(name, np.vstack(VV), np.vstack(TT), FF, np.vstack(WW), None, None, 'hair', layers=n); p.k['shell'] = dict(mask=mask, n=n, col=col, seed=seed, curl=curl, thick=thick, scale=scale); return p
def scarf(ctx, parts, col=(.35, .08, .08), seed=2):
    J, H = ctx['J'], ctx['H']; c = H[J['neck_01']] * .55 + H[J['head']] * .45; t, BV, BW = bvh(parts); C, r = [], np.random.default_rng(seed); w = np.zeros(BW.shape[1]); w[J['neck_01']] = .55; w[J['spine_03']] = .45; out = []
    for k, (dy, rr, th) in enumerate(((-.040, .088, .034), (-.007, .080, .028))):
        P = [c + [np.sin(a) * rr * 1.02, dy + .016 * np.cos(a + k) - .018 * np.cos(a), np.cos(a) * rr * 1.05 + .004] for a in np.linspace(0, 2 * np.pi, 28, endpoint=False)]; V, T, F = tube(P, [th * (1 + .12 * np.sin(5 * a + k * 2)) for a in np.linspace(0, 2 * np.pi, 28, endpoint=False)], 12, (1, 6), .82, None, True); out.append((V, T, F))
    tx, nm = cloth_tex(col, seed, 60, .22, 512); y = np.mgrid[0:512, 0:512][0] / 512; bands = (np.sin(y * 12.566) > .55)[..., None]; tx = np.uint8(np.where(bands, tx * .55 + 40, tx)); R = [rigid('scarf', V, T, F, w, tx, nm, 'cloth', wrap=True) for V, T, F in out]
    pts = []
    for y in np.linspace(c[1] - .05, c[1] - .40, 9): q = t.ray_cast((.045, y, .6), (0, 0, -1.))[0]; pts.append([.045 + .01 * np.sin(y * 20), y, (q[2] if q else .12) + .014])
    V, T, F = tube(pts, [.032 + .02 * k / 8 for k in range(9)], 10, (1, 6), .26, [0, 0, 1.]); W1 = np.zeros(BW.shape[1]); W1[J['spine_03']] = 1; R.append(rigid('scarf', V, T, F, W1, tx, nm, 'cloth', wrap=True)); return R
def headphones(ctx, col=(.04, .04, .045)):
    V, W, H, J = ctx['V'], ctx['W'], ctx['H'], ctx['J']; head = W[:, J['head']] > .6; hv = V[head]; ear = {}; W1 = np.zeros(W.shape[1]); W1[J['head']] = 1; out = []; im = np.full((64, 64, 3), np.array(col) * 255, np.uint8); ey = H[-1][1] - .012; ez = H[-1][2] - .092
    for s in (-1, 1): q = hv[(hv[:, 0] * s > 0) & (np.abs(hv[:, 1] - ey) < .03) & (np.abs(hv[:, 2] - ez) < .035)]; ear[s] = np.array([s * (np.abs(q[:, 0]).max() + .008), ey, ez])
    for s in (-1, 1):
        P, T, F = tube([ear[s] + [s * d, 0, 0] for d in (-.016, -.014, .006, .012, .016, .0165)], [.030, .037, .038, .034, .026, .001], 20); out.append(rigid('phones', P, T, F, W1, im, None, 'plastic'))
    top = hv[np.abs(hv[:, 2] - ez) < .03][:, 1].max() + .022; a = np.linspace(0, np.pi, 22); C = np.c_[np.cos(a) * (ear[1][0] + .006), ey + .02 + np.sin(a) ** .8 * (top - ey - .02), np.full(22, ez)]; P, T, F = tube(C, .013, 10, (1, 4), .4, np.c_[np.cos(a), np.sin(a), 0 * a]); out.append(rigid('phones', P, T, F, W1, im, None, 'plastic')); return out
def buds(ctx):
    V, W, H, J = ctx['V'], ctx['W'], ctx['H'], ctx['J']; hv = V[W[:, J['head']] > .6]; W1 = np.zeros(W.shape[1]); W1[J['head']] = 1; out = []; im = np.full((32, 32, 3), 225, np.uint8); ey = H[-1][1] - .020; ez = H[-1][2] - .083
    for s in (-1, 1): q = hv[(hv[:, 0] * s > 0) & (np.abs(hv[:, 1] - ey) < .012) & (np.abs(hv[:, 2] - ez) < .010)]; x = s * (np.median(np.abs(q[:, 0])) + .001) if len(q) else s * .075; c = np.array([x, ey, ez]); P, T, F = tube([c + [s * d, 0, 0] for d in (-.004, 0, .006, .009, .0095)], [.004, .0075, .0078, .005, .0005], 10); out.append(rigid('buds', P, T, F, W1, im, None, 'plastic')); P, T, F = tube([c + [s * .006, 0, .001], c + [s * .008, -.013, .006], c + [s * .008, -.030, .011], c + [s * .008, -.0305, .0112]], [.0032, .0031, .003, .0003], 8, up=[1., 0, 0]); out.append(rigid('buds', P, T, F, W1, im, None, 'plastic'))
    return out
