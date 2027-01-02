"""Garment patterns -> cloth meshes. Flat pattern coordinates (metres) double as texture coordinates.

T-pattern garments (bag tunic, tunica, chiton, cotte, kirtle...) are cut as front + back panels with welded seams and put on a
body standing in T-pose; the arms are then lowered with the cloth simulated. Wrapped garments (kilt, himation, toga...) start as a
spiral around the convex hull of the body.
"""
import numpy as np
from scipy.spatial import ConvexHull
from scipy.ndimage import gaussian_filter1d, gaussian_filter
from rig import BI, BONES
from cloth import Cloth

ARM = [BI[b + s] for s in 'LR' for b in ('uparm', 'loarm', 'hand', 'fing1', 'fing2', 'thumb')]


class Sheet:
    """simulation mesh: x (n,3), t (nt,3), flat (nt,3,2) pattern coords per corner, panel (nt) id, tag: dict name -> vertex ids,
    q: (n,2) representative pattern coordinate per vertex"""
    def __init__(s, x, t, flat, panel, q, tag=None):
        s.x = np.asarray(x, float); s.t = np.asarray(t, int); s.flat = np.asarray(flat, float); s.panel = np.asarray(panel, int); s.q = np.asarray(q, float); s.tag = tag or {}; s.x0 = s.x.copy()
    def cloth(s, gather=None, **k):
        c = Cloth(s.x, s.t, s.flat, **k)
        if gather is not None:                       # scale of horizontal rest length as a function of pattern coords
            qm = (s.q[c.e[:, 0]] + s.q[c.e[:, 1]]) / 2; d = s.q[c.e[:, 0]] - s.q[c.e[:, 1]]; g = gather(qm)
            ok = np.abs(np.hypot(d[:, 0], d[:, 1]) - c.re) < 1e-3
            c.re = np.where(ok, np.hypot(d[:, 0] * g, d[:, 1]), c.re)
            qm = (s.q[c.b[:, 0]] + s.q[c.b[:, 1]]) / 2; d = s.q[c.b[:, 0]] - s.q[c.b[:, 1]]; g = gather(qm)
            ok = np.abs(np.hypot(d[:, 0], d[:, 1]) - c.rb) < 1e-3
            c.rb = np.where(ok, np.hypot(d[:, 0] * g, d[:, 1]), c.rb * np.minimum(g, 1))
        return c


def body_part(W, arms=False, head=True):
    k = np.ones(len(W), bool)
    if not arms: k &= W[:, ARM].sum(1) < .45
    if not head: k &= W[:, BI['head']] < .6
    return k


class Hull:
    """polar support radius r(phi, y) of horizontal slices. phi = 0 front (+Z), +90deg = figure's left (+X)."""
    def __init__(s, v, sel, y0=0., y1=1.9, dy=.01, na=180, smooth=(2, 3), hang=0., cz=None, band=.012):
        p = v[sel]; s.y = np.arange(y0, y1, dy); s.na = na; s.phi = np.arange(na) / na * 2 * np.pi
        D = np.stack([np.sin(s.phi), np.cos(s.phi)], 1); R = np.zeros((len(s.y), na)); C = np.zeros((len(s.y), 2)); ok = np.zeros(len(s.y), bool)
        for i, y in enumerate(s.y):
            q = p[np.abs(p[:, 1] - y) < band][:, [0, 2]]
            if len(q) < 6: continue
            ok[i] = True; C[i] = [0, (q[:, 1].max() + q[:, 1].min()) / 2]
            h = q[ConvexHull(q, qhull_options='QJ').vertices]; R[i] = s._ray(h - C[i], D)
        ii = np.nonzero(ok)[0]
        for k in range(na): R[:, k] = np.interp(np.arange(len(s.y)), ii, R[ii, k])
        C[:, 1] = np.interp(np.arange(len(s.y)), ii, C[ii, 1]); s.top = s.y[ii[-1]]
        if cz is not None: C[:, 1] = cz
        else: C[:, 1] = gaussian_filter1d(C[:, 1], 6)
        if hang:                                      # cloth hanging from the hips does not follow the legs inwards
            for i in range(len(s.y) - 2, -1, -1): R[i] = np.maximum(R[i], R[i + 1] - hang * dy)
        s.R = gaussian_filter(R, smooth, mode=('nearest', 'wrap')); s.C = C
    @staticmethod
    def _ray(h, D):
        h = h[np.argsort(np.arctan2(h[:, 0], h[:, 1]))]; n = np.roll(h, -1, 0) - h; N = np.stack([-n[:, 1], n[:, 0]], 1); c = (N * h).sum(1); g = D @ N.T
        t = np.where(np.sign(g) == np.sign(c), c / np.where(np.abs(g) < 1e-9, 1e-9, g), np.inf); return t.min(1)
    def r(s, phi, y):
        a = (np.asarray(phi) / (2 * np.pi) * s.na) % s.na; b = np.clip((np.asarray(y) - s.y[0]) / (s.y[1] - s.y[0]), 0, len(s.y) - 1.001)
        i, j = np.floor(b).astype(int), np.floor(a).astype(int); u, w = b - i, a - j; R = s.R; j2 = (j + 1) % s.na; j = j % s.na
        return (1 - u) * ((1 - w) * R[i, j] + w * R[i, j2]) + u * ((1 - w) * R[i + 1, j] + w * R[i + 1, j2])
    def p(s, phi, y, off=0.):
        phi, y, off = np.broadcast_arrays(phi, y, off); r = s.r(phi, y) + off; cz = np.interp(y, s.y, s.C[:, 1])
        return np.stack([np.sin(phi) * r, y, cz + np.cos(phi) * r], -1)
    def girth(s, y, off=0.):
        a = np.linspace(0, 2 * np.pi, 241); q = s.p(a, y, off); return np.linalg.norm(np.diff(q, axis=0), axis=1).sum()
    def arc(s, phi, y, off=0.):
        """cumulative arc length at the given (increasing) angles"""
        q = s.p(phi, np.full(len(phi), y), off); return np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]


def grid_tris(ids):
    """ids: (r,c) vertex index array with -1 for holes; alternating diagonals"""
    t = []; r, c = ids.shape
    for j in range(r - 1):
        for i in range(c - 1):
            a, b, d, e = ids[j, i], ids[j, i + 1], ids[j + 1, i], ids[j + 1, i + 1]
            if min(a, b, d, e) < 0: continue
            if (i + j) % 2: t += [((j, i), (j + 1, i), (j, i + 1)), ((j, i + 1), (j + 1, i), (j + 1, i + 1))]
            else: t += [((j, i), (j + 1, i), (j + 1, i + 1)), ((j, i), (j + 1, i + 1), (j, i + 1))]
    return np.array(t).reshape(-1, 3, 2)


def tunic(body, W, rig, length, halfw, sleeve=.25, sl_root=.2, sl_cuff=.16, neck=.1, drop=(.05, .01), ds=.014, hull=None, lift=.0, depth=.02, oneshoulder=None, slit=None):
    """body = T-pose vertices. halfw(y) = half-width of one panel at distance y below the shoulder line (pattern metres).
    sl_root / sl_cuff = flat depth of the sleeve at the armhole / cuff. drop = neckline depth (front, back). slit = open side seams from y > slit."""
    halfw = halfw if callable(halfw) else (lambda y, h=halfw: np.full_like(np.asarray(y, float), h))
    sel = body_part(W); H = hull or Hull(body, sel)
    ysh = rig.h('uparmL')[1]; ytop = max(ysh + .075, body[sel & (np.abs(body[:, 0]) > neck * .9) & (body[:, 1] < ysh + .12)][:, 1].max() + .012) + lift
    nx = int(round(float(halfw(0.)) / ds)); ny = int(round(length / ds)); ns = int(round(sleeve / ds)); nr = max(3, int(round(sl_root / ds)))
    ncol = 2 * (nx + ns) + 1; I = np.arange(ncol) - (nx + ns); J = np.arange(ny + 1)
    yy = J * (length / ny); hw = halfw(yy)
    X = np.zeros((ny + 1, ncol)); Y = np.zeros_like(X); ok = np.zeros_like(X, bool)
    for j in J:
        for c, i in enumerate(I):
            if abs(i) <= nx: X[j, c] = hw[j] * i / nx; Y[j, c] = yy[j]; ok[j, c] = True
            elif j <= nr:
                k = (abs(i) - nx) / ns; X[j, c] = np.sign(i) * (hw[j] + (abs(i) - nx) * ds); Y[j, c] = yy[j] * ((1 - k) + k * sl_cuff / (nr * length / ny)); ok[j, c] = True
    ids = np.full((2, ny + 1, ncol), -1); pos, q = [], []; flat = [np.zeros((ny + 1, ncol, 2)) for _ in range(2)]
    zc = lambda y3: np.interp(y3, H.y, H.C[:, 1])
    for f in (0, 1):
        dr = drop[f]; XX, YY = X.copy(), Y.copy()
        m = np.abs(X) < neck; dip = np.zeros_like(X); dip[m] = dr * np.sqrt(np.maximum(1 - (X[m] / neck)**2, 0)); YY = Y + dip * np.exp(-(Y / .12)**2)
        flat[f][..., 0] = XX; flat[f][..., 1] = -YY
        sg = 1 if f == 0 else -1
        for j in J:
            for c, i in enumerate(I):
                if not ok[j, c]: continue
                seam = (j == 0 and abs(X[0, c]) >= neck - ds * .3) or (abs(i) > nx and j == nr) or (abs(i) == nx and j >= nr and (slit is None or Y[j, c] < slit))
                if f == 1 and seam: ids[1, j, c] = ids[0, j, c]; continue
                x, y = XX[j, c], YY[j, c]; y3 = ytop - y
                if abs(i) <= nx:
                    R = np.array([H.r(0., y3), H.r(np.pi, y3)]); D = max(R) + depth
                    top = np.clip(Y[j, c] / .1, 0, 1); a = np.sqrt(1 - (1 - top)**2)
                    if j >= nr: b = np.sqrt(max(1 - (i / nx)**2, 0)); b = b**.7
                    else: b = 1 - .45 * (abs(i) / nx)**2; s2 = 2 * j / nr - 1; b = min(b, 1) if abs(i) < nx * .8 else b * np.sqrt(max(1 - s2 * s2, 0)) * (abs(i) / nx - .8) / .2 + b * (1 - (abs(i) / nx - .8) / .2)
                    z = D * a * b
                else: s2 = 2 * j / nr - 1; z = .55 * (D := .15) * np.sqrt(max(1 - s2 * s2, 0)) * (1 - .3 * (abs(i) - nx) / ns)
                if f == 1 and j == 0: z = max(z, .004)
                if f == 0 and not seam: z = max(z, .004)
                ids[f, j, c] = len(pos); pos.append([x, y3, zc(y3) + sg * z]); q.append([x, -y])
    pos = np.array(pos)
    T, FL, PN = [], [], []
    for f in (0, 1):
        t = grid_tris(ids[f]); g = ids[f][t[..., 0], t[..., 1]]; fl = flat[f][t[..., 0], t[..., 1]]
        # outward winding: front panel seen from +Z has x right, y up -> tris from grid (row down) are counter-clockwise when (r,c),(r+1,c),(..c+1)
        if f == 1: g = g[:, ::-1]; fl = fl[:, ::-1]
        T.append(g); FL.append(fl); PN += [f] * len(g)
    row = lambda j: np.unique(ids[:, j, :][(ids[:, j, :] >= 0)])
    s = Sheet(pos, np.concatenate(T), np.concatenate(FL), PN, q); s.ids = ids; s.nx, s.ns, s.nr, s.ny = nx, ns, nr, ny; s.yy = yy; s.ytop = ytop; s.ds = ds; s.X = X
    if oneshoulder:                                   # remove the cloth of one shoulder (exomis): keep what lies below a diagonal
        d, g = oneshoulder(s.q); k = np.abs(d) < ds * .62; s.q[k] -= d[k, None] * g; fl = s.q[s.t]; s.flat = fl; s.x[k] -= np.c_[d[k, None] * g, np.zeros(k.sum())]; s = submesh(s, d > -ds * .62)
    return s


def submesh(s, keep):
    k = keep[s.t].all(1); u = np.unique(s.t[k]); m = np.full(len(s.x), -1); m[u] = np.arange(len(u))
    r = Sheet(s.x[u], m[s.t[k]], s.flat[k], s.panel[k], s.q[u], {a: m[b][m[b] >= 0] for a, b in s.tag.items()}); r.map = m
    for a in ('nx', 'ns', 'nr', 'ny', 'yy', 'ytop', 'ds', 'X'): setattr(r, a, getattr(s, a, None))
    r.ids = np.where(s.ids >= 0, m[np.maximum(s.ids, 0)], -1) if hasattr(s, 'ids') else None
    return r


def wrap(H, phi0, phi1, top, bottom, ds=.014, off=.012, per_turn=.012, full=1.0, yref=.9, over=0.):
    """spiral wrap from angle phi0 to phi1 (radians, may exceed 2pi). top(k)/bottom(k) heights as functions of 0..1 along the cloth.
    full = cloth length / path length. over = length of an overfold hanging outside from the top edge."""
    d = np.sign(phi1 - phi0); ph = np.linspace(0, 1, 721); pp = phi0 + (phi1 - phi0) * ph; L = H.arc(pp, yref, off); N = int(round(L[-1] * full / ds)); u = np.linspace(0, 1, N + 1)
    k = np.interp(u, L / L[-1], ph); phi = phi0 + (phi1 - phi0) * k; tp, bt = top(k), bottom(k)
    no = int(round(over / ds)); nr = int(round((tp - bt).max() / ds)); pos, q = [], []; ids = np.zeros((no + nr + 1, N + 1), int); flat = np.zeros((no + nr + 1, N + 1, 2)); o0 = off + per_turn * np.abs(phi - phi0) / (2 * np.pi)
    for j in range(no + nr + 1):
        for i in range(N + 1):
            s = (j - no) / nr; h = tp[i] - bt[i]
            if j >= no: y = tp[i] - s * h; o = o0[i]; fy = -s * h
            else: y = tp[i] - (no - j) * ds; o = o0[i] + .012; fy = (no - j) * ds
            ids[j, i] = len(pos); pos.append(H.p(phi[i], y, o)); flat[j, i] = [u[i] * L[-1] * full * (1 if d > 0 else -1), fy + tp[i]]; q.append(flat[j, i])
    t = grid_tris(ids); g = ids[t[..., 0], t[..., 1]]; fl = flat[t[..., 0], t[..., 1]]
    if d < 0: g = g[:, ::-1]; fl = fl[:, ::-1]
    s = Sheet(np.array(pos), g, fl, np.zeros(len(g), int), q); s.ids = ids; s.no = no; s.phi = phi; s.ds = ds; s.u = k; return s


def normals(x, t):
    n = np.zeros_like(x); f = np.cross(x[t[:, 1]] - x[t[:, 0]], x[t[:, 2]] - x[t[:, 0]])
    for k in range(3): np.add.at(n, t[:, k], f)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)


def smooth(x, t, it=1, lam=.5, fix=None):
    from scipy.sparse import coo_matrix
    e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); n = len(x); A = coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); A.data[:] = 1
    d = np.asarray(A.sum(1)).ravel(); x = x.copy()
    for _ in range(it):
        y = x + lam * (A @ x / np.maximum(d, 1)[:, None] - x)
        if fix is not None: y[fix] = x[fix]
        x = y
    return x
