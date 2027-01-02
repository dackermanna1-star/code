"""SDF -> high mesh -> decimated half mesh -> UV atlas -> baked maps."""
import numpy as np, numba as nb, fast_simplification, xatlas, io
from skimage.measure import marching_cubes
from scipy.ndimage import map_coordinates, distance_transform_edt, gaussian_filter, uniform_filter
from scipy.spatial import cKDTree
from PIL import Image

def high(body):
    """marching cubes of the half grid, clipped at x = 0."""
    V, F, _, _ = marching_cubes(body.F, 0.0, spacing=(body.h,)*3); V = V+body.lo; F = F.astype(np.int64)
    if (np.cross(V[F[:, 0]], V[F[:, 1]])*V[F[:, 2]]).sum() < 0: F = F[:, ::-1]
    return V, F

def clip_mid(V, F):
    """keep x>=0: drop triangles wholly on the other side, snap crossing vertices to the plane."""
    keep = (V[F][:, :, 0] > 0).any(1); F = F[keep]; V = V.copy(); V[:, 0] = np.maximum(V[:, 0], 0)
    return compact(V, F)

def compact(V, F):
    u, inv = np.unique(F, return_inverse=True); F = inv.reshape(-1, 3); V = V[u]
    a = np.linalg.norm(np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]]), axis=1); return V, F[a > 1e-14]

def largest(V, F, n=1):
    import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components
    g = sp.coo_matrix((np.ones(len(F)*2), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), shape=(len(V),)*2)
    _, l = connected_components(g, directed=False); c = np.bincount(l[F[:, 0]]); ok = np.isin(l[F[:, 0]], np.argsort(-c)[:n]); return compact(V, F[ok])

class Field:
    """trilinear sampling of the SDF grid, with a lightly smoothed gradient."""
    def __init__(s, body, sm=0.8):
        s.b = body; s.G = gaussian_filter(body.F, sm) if sm else body.F
    def _s(s, A, P, o=1):
        Q = np.array(P, float); Q[:, 0] = np.abs(Q[:, 0]); return map_coordinates(A, ((Q-s.b.lo)/s.b.h).T, order=o, mode='nearest', prefilter=False)
    def val(s, P): return s._s(s.b.F, P)
    def grad(s, P, e=None):
        e = e or s.b.h; g = np.empty((len(P), 3))
        for i in range(3):
            d = np.zeros(3); d[i] = e
            g[:, i] = s._s(s.G, P+d)-s._s(s.G, P-d)
        return g/np.maximum(np.linalg.norm(g, axis=1), 1e-12)[:, None]
    def project(s, P, it=4, mx=None):
        P = P.copy(); mx = mx or 6*s.b.h
        for _ in range(it):
            d = np.clip(s.val(P), -mx, mx); P = P-s.grad(P)*d[:, None]*0.9
        return P

def warp(P, dens):
    """dens: list of (function(P)->0..1 mask, centre function or point, magnification). Local magnification so that
    decimation and the UV atlas give heads, hands and feet more resolution."""
    Q = P.copy()
    for mask, c, m in dens:
        w = mask(P)[:, None]; c = c(P) if callable(c) else np.array(c, float); Q = Q+w*(m-1)*(P-c)
    return Q

def decimate(V, F, target, dens, field):
    W = warp(V, dens); W2, F2 = fast_simplification.simplify(W.astype(np.float32), F.astype(np.int32), target_count=int(target), agg=5)
    W2, F2 = compact(np.array(W2, float), np.array(F2, np.int64))
    d, i = cKDTree(W).query(W2, k=6); w = 1/(d+1e-5)**2; P = (V[i]*w[..., None]).sum(1)/w.sum(1)[:, None]
    # boundary of the half mesh sits on the mirror plane
    e = np.sort(np.r_[F2[:, [0, 1]], F2[:, [1, 2]], F2[:, [2, 0]]], 1); u, c = np.unique(e, axis=0, return_counts=True); b = np.unique(u[c == 1])
    P = field.project(P, 3); P[b, 0] = 0
    for _ in range(3):
        q = field.project(P, 1); P = q; P[b, 0] = 0
    return P, F2

def smooth_normals(V, F):
    n = np.zeros_like(V); f = np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]])
    for k in range(3): np.add.at(n, F[:, k], f)
    return n/np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]

def unwrap(W, F, res=1024, pad=5, label=None):
    """xatlas charts (never crossing face labels), packed by our own mask packer into a full square."""
    label = np.zeros(len(F), int) if label is None else label
    key = F+label[:, None]*len(W); u, inv = np.unique(key, return_inverse=True); G = inv.reshape(-1, 3); src = u % len(W); X = W[src]
    a = xatlas.Atlas(); a.add_mesh(X.astype(np.float32), G.astype(np.uint32)); co = xatlas.ChartOptions(); co.max_cost = 7.0; co.normal_deviation_weight = 1.1; co.roundness_weight = 0.01; co.straightness_weight = 4.0; co.normal_seam_weight = 1.0; co.max_iterations = 3
    po = xatlas.PackOptions(); po.texels_per_unit = 64.0; po.padding = 0; po.create_image = False; po.bruteForce = False; a.generate(co, po)
    vm, idx, uv = a[0]; idx = idx.astype(np.int64); uv = np.array(uv, float)*[a.width/64, a.height/64]; Xo = X[vm.astype(int)]
    import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components
    _, cl = connected_components(sp.coo_matrix((np.ones(len(idx)*2), (np.r_[idx[:, 0], idx[:, 1]], np.r_[idx[:, 1], idx[:, 2]])), shape=(len(uv),)*2), directed=False)
    nc = cl.max()+1; fc = cl[idx[:, 0]]; ch = []
    for c in range(nc):
        vi = np.where(cl == c)[0]; f = idx[fc == c]; q = uv[vi]; q = q-q.mean(0)
        A3 = np.linalg.norm(np.cross(Xo[f[:, 1]]-Xo[f[:, 0]], Xo[f[:, 2]]-Xo[f[:, 0]]), axis=1).sum(); A2 = abs(np.cross2(uv[f[:, 1]]-uv[f[:, 0]], uv[f[:, 2]]-uv[f[:, 0]])).sum() if hasattr(np, 'cross2') else np.abs((uv[f[:, 1], 0]-uv[f[:, 0], 0])*(uv[f[:, 2], 1]-uv[f[:, 0], 1])-(uv[f[:, 2], 0]-uv[f[:, 0], 0])*(uv[f[:, 1], 1]-uv[f[:, 0], 1])).sum()
        q = q*np.sqrt(A3/max(A2, 1e-12)); best = None                                   # equal texel density, tightest box angle
        for t in np.radians(np.arange(0, 90, 6)): r = q@np.array([[np.cos(t), -np.sin(t)], [np.sin(t), np.cos(t)]]); e = np.ptp(r, 0).prod(); best = (e, r) if best is None or e < best[0] else best
        q = best[1]-best[1].min(0); lm = np.searchsorted(vi, f); ch.append((vi, q, lm, A3/2))
    ch.sort(key=lambda x: -np.ptp(x[1], 0).prod()); tot = sum(c[3] for c in ch); n = 256; cell = res/n; hi = np.sqrt(res*res/tot); lo = hi*.5; best = None; s = hi*.84
    for _ in range(8):
        r = _pack(ch, s, n, cell, pad)
        if r is not None: best = (s, r); lo = s
        else: hi = s
        if hi/lo < 1.012: break
        s = (lo*hi)**.5
    s, r = best; out = np.zeros_like(uv)
    for (vi, q, _, _), (k, x, y) in zip(ch, r): out[vi] = (_rot(q, k)*s+pad/2+np.array([x, y])*cell)/res
    return src[vm.astype(int)], idx, out, dict(charts=nc, texels_per_unit=round(s, 1), fill=round(tot*s*s/res/res, 3))

def _rot(q, k):
    m = q.max(0)
    return [q, np.stack([m[1]-q[:, 1], q[:, 0]], 1), m-q, np.stack([q[:, 1], m[0]-q[:, 0]], 1)][k]

def _pack(ch, s, n, cell, pad):
    import scipy.fft as sf
    N = 2*n; occ = np.zeros((n, n), np.float32); out = []; yy, xx = np.mgrid[0:n, 0:n]
    for vi, q, f, _ in ch:
        best = None; O = sf.rfft2(occ, (N, N))
        for k in range(4 if len(ch) < 400 else 2):
            p = (_rot(q, k)*s+pad/2)/cell; w, h = np.ceil(p.max(0)+pad/2/cell).astype(int)+1
            if w > n or h > n: continue
            m = np.zeros((h, w), bool); _mask(p, f, m, (pad/2+.5)/cell); K = sf.rfft2(m.astype(np.float32), (N, N)); C = sf.irfft2(O*np.conj(K), (N, N))[:n-h+1, :n-w+1]; ok = C < .5
            if not ok.any(): continue
            cost = np.where(ok, np.maximum(yy[:n-h+1, :n-w+1]+h, xx[:n-h+1, :n-w+1]+w)*4+yy[:n-h+1, :n-w+1]+xx[:n-h+1, :n-w+1], 1e9); i = np.argmin(cost); c = cost.flat[i]
            if best is None or c < best[0]: y, x = np.unravel_index(i, cost.shape); best = (c, k, x, y, m)
        if best is None: return None
        _, k, x, y, m = best; occ[y:y+m.shape[0], x:x+m.shape[1]] += m; out.append((k, x, y))
    return out

@nb.njit(cache=True)
def _mask(p, F, m, g):
    """conservative triangle coverage of grid cells, grown by g cells."""
    H, W = m.shape
    for t in range(F.shape[0]):
        a, b, c = p[F[t, 0]], p[F[t, 1]], p[F[t, 2]]
        d = (b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]); sg = 1.0 if d > 0 else -1.0
        x0 = max(0, int(min(a[0], b[0], c[0])-g)); x1 = min(W-1, int(max(a[0], b[0], c[0])+g)); y0 = max(0, int(min(a[1], b[1], c[1])-g)); y1 = min(H-1, int(max(a[1], b[1], c[1])+g))
        for j in range(y0, y1+1):
            for i in range(x0, x1+1):
                px = i+.5; py = j+.5; ok = True
                for (u, v) in ((a, b), (b, c), (c, a)):
                    ex = v[0]-u[0]; ey = v[1]-u[1]; l = (ex*ex+ey*ey)**.5+1e-9
                    if sg*(ex*(py-u[1])-ey*(px-u[0]))/l < -(g+.71): ok = False
                if ok: m[j, i] = True

@nb.njit(cache=True)
def _rast(uv, F, R, fid, bc):
    for t in range(F.shape[0]):
        x0, y0 = uv[F[t, 0]]*R; x1, y1 = uv[F[t, 1]]*R; x2, y2 = uv[F[t, 2]]*R
        d = (x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
        if abs(d) < 1e-12: continue
        a0 = max(0, int(min(x0, x1, x2)-1.5)); a1 = min(R-1, int(max(x0, x1, x2)+1.5)); b0 = max(0, int(min(y0, y1, y2)-1.5)); b1 = min(R-1, int(max(y0, y1, y2)+1.5))
        for j in range(b0, b1+1):
            for i in range(a0, a1+1):
                px = i+0.5; py = j+0.5
                u = ((px-x0)*(y2-y0)-(x2-x0)*(py-y0))/d; v = ((x1-x0)*(py-y0)-(px-x0)*(y1-y0))/d; w = 1-u-v
                m = min(u, v, w)
                # conservative: accept slightly outside texels if not already owned by a better triangle
                lim = -0.9*max(abs(y2-y0)+abs(x2-x0), abs(y1-y0)+abs(x1-x0), abs(x2-x1)+abs(y2-y1))/abs(d)
                if m >= 0 or (m > lim and (fid[j, i] < 0 or bc[j, i, 2] < m)):
                    if m >= 0: fid[j, i] = t; bc[j, i, 0] = u; bc[j, i, 1] = v; bc[j, i, 2] = 1.0
                    elif bc[j, i, 2] < 0.5: fid[j, i] = t; bc[j, i, 0] = u; bc[j, i, 1] = v; bc[j, i, 2] = m

def rasterize(uv, F, R):
    fid = np.full((R, R), -1, np.int64); bc = np.zeros((R, R, 3)); bc[..., 2] = -9; _rast(uv.astype(float), F, R, fid, bc); return fid, bc

def frames(V, N, uv, F, tri, b):
    """per-texel interpolated normal and the same derivative tangent frame three.js uses."""
    w = np.stack([1-b[:, 0]-b[:, 1], b[:, 0], b[:, 1]], 1); f = F[tri]
    P = (V[f]*w[..., None]).sum(1); n = (N[f]*w[..., None]).sum(1); n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
    e1 = V[f[:, 1]]-V[f[:, 0]]; e2 = V[f[:, 2]]-V[f[:, 0]]; a = uv[f[:, 1]]-uv[f[:, 0]]; c = uv[f[:, 2]]-uv[f[:, 0]]
    d = a[:, 0]*c[:, 1]-c[:, 0]*a[:, 1]; d = np.where(np.abs(d) < 1e-14, 1e-14, d)[:, None]
    T = (e1*c[:, 1:]-e2*a[:, 1:])/d; B = (e2*a[:, :1]-e1*c[:, :1])/d
    T -= n*(T*n).sum(1)[:, None]; B -= n*(B*n).sum(1)[:, None]
    s = 1/np.sqrt(np.maximum(np.maximum((T*T).sum(1), (B*B).sum(1)), 1e-20))[:, None]
    return P, n, T*s, B*s

def ao(field, P, N, dist, n=14, seed=0):
    """SDF-marched ambient occlusion."""
    rng = np.random.default_rng(seed); d = rng.normal(size=(n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; o = np.zeros(len(P)); wt = 0
    lo, hi = field.b.lo, field.b.lo+field.b.h*(np.array(field.b.F.shape)-1)
    for k in range(n):
        D = N+d[k]*0.95; D /= np.linalg.norm(D, axis=1)[:, None]; vis = np.ones(len(P))
        for t in (0.06, 0.14, 0.3, 0.6, 1.0):
            r = t*dist; Q = P+D*r; A = Q.copy(); A[:, 0] = np.abs(A[:, 0]); ins = ((A >= lo-1e-6) & (A <= hi)).all(1)
            v = np.full(len(P), 1e3); v[ins] = field.val(Q[ins]); vis = np.minimum(vis, np.clip(0.5+v/(0.45*r), 0, 1))
        o += vis
    return o/n

def dilate(img, mask):
    _, (i, j) = distance_transform_edt(~mask, return_indices=True); return img[i, j]

def lin(h):
    """'#rrggbb' or sRGB array -> linear."""
    if isinstance(h, str): h = np.array([int(h[i:i+2], 16) for i in (1, 3, 5)])/255
    h = np.asarray(h, float); return np.where(h <= 0.04045, h/12.92, ((h+0.055)/1.055)**2.4)
def srgb(l): l = np.clip(l, 0, 1); return np.where(l <= 0.0031308, l*12.92, 1.055*l**(1/2.4)-0.055)
def ss(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def mix(a, b, t):
    t = np.asarray(t); return a+(b-a)*(t[..., None] if t.ndim else t)

def encode(img, q=80, fmt='WEBP'):
    b = io.BytesIO(); im = Image.fromarray((np.clip(img, 0, 1)*255+0.5).astype(np.uint8)); im.save(b, fmt, quality=q, method=6) if fmt == 'WEBP' else im.save(b, fmt, quality=q, subsampling=0); return b.getvalue()
