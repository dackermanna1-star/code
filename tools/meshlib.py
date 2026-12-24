"""Small numpy mesh kit: every part of the room is generated from these."""
import numpy as np, math, mapbox_earcut as earcut
from skimage import measure
TAU = math.tau
# material ids - keep in sync with src/materials.js
MAT = {n: i for i, n in enumerate("""tile_white tile_cream tile_star tile_black mosaic tile_brown tile_floor grout mortar biscuit plaster ochre door_brown door_red door_steel vinyl
ceramic ceramic_old chrome stainless galv rust beam timber roof plastic_white plastic_grey rubber paper towel cardboard cig_paper
cig_filter ash water glass_green mirror brass enamel tube_on tube_off plastic_black foil copper gum tex decal pet hose crumble
skin sleeve poop sludge phone_pink screen marker_ink ember fly soiled""".split())}

def nrm(a): return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)

class M:
    """vertex arrays. extra per-vertex channels: mat, rnd(3), mask(4: dirt, stain, wet, wear), uv(2), tl(4), layer in rnd[0] for textured"""
    __slots__ = ("v", "n", "f", "mat", "rnd", "mask", "uv", "tl")
    def __init__(s, v, f, n=None, mat=0, rnd=None, mask=None, uv=None, tl=None):
        s.v = np.asarray(v, np.float64).reshape(-1, 3); s.f = np.asarray(f, np.int64).reshape(-1, 3); k = len(s.v)
        s.n = vnormals(s.v, s.f) if n is None else np.asarray(n, np.float64).reshape(-1, 3)
        s.mat = np.full(k, MAT[mat] if isinstance(mat, str) else mat, np.uint8) if np.ndim(mat) == 0 else np.asarray(mat, np.uint8)
        s.rnd = np.zeros((k, 3)) + (0 if rnd is None else rnd); s.mask = np.zeros((k, 4)) + (0 if mask is None else mask)
        s.uv = np.zeros((k, 2)) if uv is None else np.asarray(uv, float); s.tl = np.full((k, 4), .5) if tl is None else np.asarray(tl, float)
    def copy(s): return M(s.v.copy(), s.f.copy(), s.n.copy(), s.mat.copy(), s.rnd.copy(), s.mask.copy(), s.uv.copy(), s.tl.copy())
    def xf(s, R=None, t=(0, 0, 0), k=1.0):
        m = s.copy(); k = np.broadcast_to(np.asarray(k, float), 3); m.v = m.v * k; m.n = nrm(m.n / k)
        if np.prod(k) < 0: m.f = m.f[:, ::-1]
        if R is not None: R = np.asarray(R); m.v = m.v @ R.T; m.n = m.n @ R.T
        m.v = m.v + np.asarray(t); return m
    def set(s, **k):
        for a, b in k.items():
            if a == "mat": s.mat[:] = MAT[b] if isinstance(b, str) else b
            else: getattr(s, a)[:] = b
        return s
def join(ms):
    ms = [m for m in ms if m is not None and len(m.f)]; o = 0; f = []
    for m in ms: f.append(m.f + o); o += len(m.v)
    c = lambda a: np.concatenate([getattr(m, a) for m in ms]); return M(c("v"), np.concatenate(f), c("n"), c("mat"), c("rnd"), c("mask"), c("uv"), c("tl"))
def vnormals(v, f):
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]; fn = np.cross(b - a, c - a); n = np.zeros_like(v)
    for i in range(3): np.add.at(n, f[:, i], fn)
    return nrm(n)
def rot(axis, a):
    x, y, z = nrm(np.asarray(axis, float)); c, s = math.cos(a), math.sin(a); C = 1 - c
    return np.array([[c+x*x*C, x*y*C-z*s, x*z*C+y*s], [y*x*C+z*s, c+y*y*C, y*z*C-x*s], [z*x*C-y*s, z*y*C+x*s, c+z*z*C]])
def euler(x, y, z): return rot((0, 0, 1), z) @ rot((0, 1, 0), y) @ rot((1, 0, 0), x)
def basis(x, y, z): return np.array([x, y, z], float).T

def flat(m, ang=30):
    """split vertices so creases sharper than `ang` degrees stay hard"""
    v, f = m.v, m.f; fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); area = np.linalg.norm(fn, axis=1); fu = nrm(fn)
    from collections import defaultdict
    vf = defaultdict(list)
    for i, t in enumerate(f):
        for j in t: vf[j].append(i)
    ca = math.cos(math.radians(ang)); nv, nn, src = [], [], []; nf = np.zeros_like(f); key = {}
    for i, t in enumerate(f):
        for c, j in enumerate(t):
            nb = vf[j]; d = fu[nb] @ fu[i]; w = np.where(d > ca, area[nb], 0); n = nrm((fu[nb] * w[:, None]).sum(0)); k = (j, *np.round(n * 200).astype(int))
            if k not in key: key[k] = len(src); src.append(j); nn.append(n)
            nf[i, c] = key[k]
    s = np.array(src); return M(v[s], nf, np.array(nn), m.mat[s], m.rnd[s], m.mask[s], m.uv[s], m.tl[s])

def grid(nu, nv, wrap_u=False, wrap_v=False):
    a = np.arange(nu * nv).reshape(nv, nu); r = np.roll(a, -1, 1) if wrap_u else None; f = []
    A = np.c_[a, a[:, :1]] if wrap_u else a; A = np.r_[A, A[:1]] if wrap_v else A
    p, q, r, s = A[:-1, :-1], A[:-1, 1:], A[1:, 1:], A[1:, :-1]
    return np.concatenate([np.stack([p, q, r], -1).reshape(-1, 3), np.stack([p, r, s], -1).reshape(-1, 3)])

def lathe(prof, seg=32, mat=0, sharp=(), **k):
    """profile [(r,z)...] bottom->top outside, revolved round z. `sharp` = indices of hard corners."""
    prof = np.asarray(prof, float); P, N = [], []; d = np.diff(prof, axis=0); sn = nrm(np.c_[d[:, 1], -d[:, 0]]); rows = []
    for i in range(len(prof)):
        a = sn[i - 1] if i > 0 else sn[0]; b = sn[i] if i < len(sn) else sn[-1]
        if i in sharp and 0 < i < len(prof) - 1: rows += [(prof[i], a), (prof[i], b)]
        else: rows.append((prof[i], nrm(a + b)))
    t = np.linspace(0, TAU, seg + 1); c, s = np.cos(t), np.sin(t); v = np.concatenate([np.c_[p[0]*c, p[0]*s, np.full(seg+1, p[1])] for p, n in rows]); n = np.concatenate([np.c_[n[0]*c, n[0]*s, np.full(seg+1, n[1])] for p, n in rows])
    ln = np.r_[0, np.cumsum(np.linalg.norm(np.diff([p for p, _ in rows], axis=0), axis=1))]; ln /= max(ln[-1], 1e-9); uv = np.concatenate([np.c_[t / TAU, np.full(seg+1, l)] for l in ln])
    return M(v, grid(seg + 1, len(rows)), n, mat, uv=uv, **k)

def frames(P):
    P = np.asarray(P, float); T = nrm(np.gradient(P, axis=0)); up = np.array([0, 0, 1.]) if abs(T[0][2]) < .9 else np.array([1., 0, 0]); X = [nrm(np.cross(up, T[0]))]
    for i in range(1, len(P)): x = X[-1] - T[i] * (X[-1] @ T[i]); X.append(nrm(x))
    X = np.array(X); return T, X, np.cross(T, X)
def spline(P, n=60):
    P = np.asarray(P, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    from scipy.interpolate import PchipInterpolator, CubicSpline
    t = np.linspace(0, d[-1], n); return CubicSpline(d, P, bc_type="natural")(t) if len(P) > 2 else np.array([np.interp(t, d, P[:, i]) for i in range(3)]).T
def bend(P, r=.03, n=8):
    """polyline with rounded corners"""
    P = np.asarray(P, float); out = [P[0]]
    for i in range(1, len(P) - 1):
        a, b, c = P[i-1], P[i], P[i+1]; k = min(r, np.linalg.norm(a-b)*.49, np.linalg.norm(c-b)*.49); p, q = b + nrm(a-b)*k, b + nrm(c-b)*k
        for t in np.linspace(0, 1, n): out.append((1-t)**2*p + 2*t*(1-t)*b + t*t*q)
    out.append(P[-1]); return np.array(out)
def tube(P, r, seg=12, mat=0, cap=True, flatten=1.0, **k):
    P = np.asarray(P, float); T, X, Y = frames(P); r = np.broadcast_to(r, len(P)); a = np.linspace(0, TAU, seg, endpoint=False); d = np.cos(a)[None, :, None] * X[:, None] + np.sin(a)[None, :, None] * Y[:, None] * flatten
    v = (P[:, None] + d * r[:, None, None]).reshape(-1, 3); m = M(v, grid(seg, len(P), wrap_u=True), nrm(d).reshape(-1, 3), mat, **k)
    if not cap: return m
    cs = []
    for e, s in ((0, -1), (-1, 1)):
        ring = v.reshape(len(P), seg, 3)[e]; f = np.array([[0, i + 1, (i + 1) % seg + 1] for i in range(seg)]); f = f if s > 0 else f[:, ::-1]
        cs.append(M(np.vstack([P[e], ring]), f, np.tile(T[e] * s, (seg + 1, 1)), mat, **k))
    return join([m] + cs)

def box(sx, sy, sz, b=.002, mat=0, seg=2, c=(0, 0, 0), **k):
    """rounded box centred at c"""
    b = min(b, sx*.49, sy*.49, sz*.49); h = np.array([sx, sy, sz]) / 2 - b; vs, ns, fs = [], [], []; o = 0
    g = np.r_[[-1.] * 1, [1.] * 1]
    a = np.linspace(-math.pi / 4, math.pi / 4, seg + 1); u = np.tan(a)
    line = np.r_[[(-1, t) for t in u], [(1, t) for t in u]]  # (side, tangent)
    for ax in range(3):
        for s in (-1, 1):
            i, j = [(1, 2), (2, 0), (0, 1)][ax]
            if s < 0: i, j = j, i
            U, V = np.meshgrid(range(len(line)), range(len(line))); U, V = U.ravel(), V.ravel(); n = np.zeros((len(U), 3)); n[:, ax] = s; n[:, i] = np.where(line[U, 0] < 0, np.minimum(line[U, 1], 0) , np.maximum(line[U, 1], 0)); n[:, j] = np.where(line[V, 0] < 0, np.minimum(line[V, 1], 0), np.maximum(line[V, 1], 0))
            n = nrm(n); base = np.zeros_like(n); base[:, ax] = s * h[ax]; base[:, i] = line[U, 0] * h[i]; base[:, j] = line[V, 0] * h[j]
            vs.append(base + n * b); ns.append(n); fs.append(grid(len(line), len(line)) + o); o += len(U)
    f = np.concatenate(fs); v = np.concatenate(vs); ar = np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1); f = f[ar > 1e-12]
    m = M(v + np.asarray(c), f, np.concatenate(ns), mat, **k); m.uv = (m.v[:, [0, 2]] - np.asarray(c)[[0, 2]]) / [sx, sz] + .5; return m

def plate(poly, h, mat=0, bev=.0008, holes=(), **k):
    """extruded polygon (xy) from z=0 to h"""
    poly = np.asarray(poly, float); hs = [np.asarray(q, float) for q in holes]; allp = np.vstack([poly] + hs); rings = np.cumsum([len(poly)] + [len(q) for q in hs]).astype(np.uint32); t = earcut.triangulate_float64(allp, rings).reshape(-1, 3).astype(int)
    a = allp[t[:, 1]] - allp[t[:, 0]]; b = allp[t[:, 2]] - allp[t[:, 0]]; t = np.where((a[:, 0]*b[:, 1] - a[:, 1]*b[:, 0] < 0)[:, None], t[:, ::-1], t); n = len(allp)
    out = [M(np.c_[allp, np.full(n, h)], t, np.tile([0, 0, 1.], (n, 1)), mat, **k), M(np.c_[allp, np.zeros(n)], t[:, ::-1], np.tile([0, 0, -1.], (n, 1)), mat, **k)]
    for q, sg in [(poly, 1)] + [(q, -1) for q in hs]:
        ar = .5 * np.sum(q[:, 0] * np.roll(q[:, 1], -1) - np.roll(q[:, 0], -1) * q[:, 1]); q = q if (ar > 0) == (sg > 0) else q[::-1]; m = len(q); e = np.roll(q, -1, 0) - q; en = nrm(np.c_[e[:, 1], -e[:, 0]]); vn = nrm(en + np.roll(en, 1, 0)); v = np.vstack([np.c_[q, np.zeros(m)], np.c_[q, np.full(m, h)]])
        out.append(M(v, grid(m, 2, wrap_u=True), np.tile(np.c_[vn, np.zeros(m)], (2, 1)), mat, **k))
    return join(out)

# ---- signed distance fields -> clean meshes ---------------------------------
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def sd_box(p, c, h, r):
    q = np.abs(p - np.asarray(c)) - (np.asarray(h) - r); return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def sd_cap(p, a, b, r): a, b = np.asarray(a, float), np.asarray(b, float); pa, ba = p - a, b - a; h = np.clip((pa @ ba) / (ba @ ba), 0, 1); return np.linalg.norm(pa - h[..., None] * ba, axis=-1) - r
def sd_ell(p, c, r): q = (p - np.asarray(c)) / np.asarray(r); l = np.linalg.norm(q, axis=-1); g = np.linalg.norm(q / np.asarray(r), axis=-1); return l * (l - 1) / np.maximum(g, 1e-6)
def egg(x, y, a, bf, bb, yc, e=2.0):
    """2-D egg: half width a, front/back half lengths, superellipse exponent"""
    d = y - yc; b = np.where(d > 0, bf, bb); q = (np.abs(x / a) ** e + np.abs(d / b) ** e) ** (1 / e); return (q - 1) * np.minimum(a, b)
def loft(p, rows, e=2.0):
    """rows: z, half-width, front, back, centre-y  (monotone cubic between)"""
    from scipy.interpolate import PchipInterpolator
    R = np.asarray(rows, float); R = R[np.argsort(R[:, 0])]; z = np.clip(p[..., 2], R[0, 0], R[-1, 0]); I = PchipInterpolator(R[:, 0], R[:, 1:])(z); return egg(p[..., 0], p[..., 1], I[..., 0], I[..., 1], I[..., 2], I[..., 3], e)
def mesh_sdf(fn, lo, hi, h=.004, mat=0, target=None, **k):
    lo, hi = np.asarray(lo, float), np.asarray(hi, float); n = np.ceil((hi - lo) / h).astype(int) + 1; ax = [lo[i] + np.arange(n[i]) * h for i in range(3)]; P = np.stack(np.meshgrid(*ax, indexing="ij"), -1); D = fn(P)
    v, f, _, _ = measure.marching_cubes(D, 0, spacing=(h, h, h)); v = v + lo; f = f[:, ::-1]
    def grad(v, e=h * .5):
        g = np.stack([fn(v + np.eye(3)[i] * e) - fn(v - np.eye(3)[i] * e) for i in range(3)], -1) / (2 * e); return g
    if target and len(f) > target:
        import bpy
        me = bpy.data.meshes.new("t"); me.vertices.add(len(v)); me.vertices.foreach_set("co", v.ravel()); me.loops.add(f.size); me.loops.foreach_set("vertex_index", f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set("loop_start", np.arange(0, f.size, 3)); me.update(); o = bpy.data.objects.new("t", me); bpy.context.scene.collection.objects.link(o)
        d = o.modifiers.new("d", "DECIMATE"); d.ratio = target / len(f); d.use_collapse_triangulate = True; dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg).to_mesh(); v = np.empty(len(e.vertices) * 3); e.vertices.foreach_get("co", v); v = v.reshape(-1, 3); e.calc_loop_triangles(); f = np.empty(len(e.loop_triangles) * 3, int); e.loop_triangles.foreach_get("vertices", f); f = f.reshape(-1, 3); bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    for _ in range(2): g = grad(v); d = fn(v); v = v - g * (d / np.maximum((g * g).sum(-1), .05))[:, None]
    n = nrm(grad(v)); fn_ = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    if ((fn_ * n[f].mean(1)).sum(-1) < 0).mean() > .5: f = f[:, ::-1]
    return M(v, f, n, mat, **k)
