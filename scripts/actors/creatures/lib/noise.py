"""Procedural 3-D noise (numba) and surface Voronoi scales."""
import numpy as np, numba as nb
from scipy.spatial import cKDTree

@nb.njit(inline='always')
def _h(x, y, z):
    n = (x*73856093) ^ (y*19349663) ^ (z*83492791); n = (n ^ (n >> 13))*1274126177 & 0x7fffffff
    return ((n ^ (n >> 16)) & 0xffff)/65535.0*2-1

@nb.njit(parallel=True, fastmath=True, cache=True)
def _vn(P, out):
    for i in nb.prange(P.shape[0]):
        x, y, z = P[i, 0], P[i, 1], P[i, 2]
        a = int(np.floor(x)); b = int(np.floor(y)); c = int(np.floor(z)); u = x-a; v = y-b; w = z-c
        u = u*u*u*(u*(u*6-15)+10); v = v*v*v*(v*(v*6-15)+10); w = w*w*w*(w*(w*6-15)+10)
        s = 0.0
        for dx in (0, 1):
            for dy in (0, 1):
                for dz in (0, 1):
                    s += _h(a+dx, b+dy, c+dz)*(u if dx else 1-u)*(v if dy else 1-v)*(w if dz else 1-w)
        out[i] = s

def vnoise(P, scale=1.0, seed=0):
    """value noise, roughly -1..1; scale = cycles per metre (scalar or xyz)."""
    Q = np.ascontiguousarray(P*np.asarray(scale, float)+np.array([seed*17.3, seed*9.1, seed*31.7])); o = np.empty(len(Q)); _vn(Q, o); return o

def fbm(P, scale=1.0, oct=4, seed=0, gain=0.5):
    s = 0; a = 1; t = 0
    for i in range(oct):
        s = s+a*vnoise(P, np.asarray(scale, float)*2.03**i, seed+i*3); t += a; a *= gain
    return s/t

def ridged(P, scale=1.0, oct=3, seed=0):
    s = 0; a = 1; t = 0
    for i in range(oct):
        s = s+a*(1-2*np.abs(vnoise(P, np.asarray(scale, float)*2.03**i, seed+i*3))); t += a; a *= 0.5
    return s/t

def poisson_surface(V, F, radius, rng, maxn=250000, tries=5):
    """dart-throwing on a triangle mesh; radius may be a function of position."""
    A = np.linalg.norm(np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]]), axis=1)/2
    ctr = V[F].mean(1); fr = (lambda x: np.broadcast_to(np.asarray(radius(x), float), len(x)).copy()) if callable(radius) else (lambda x: np.full(len(x), float(radius))); rf = fr(ctr)
    w = A/rf**2; n = int(min(maxn*tries, tries*w.sum()*1.3))
    f = rng.choice(len(F), n, p=w/w.sum()); u = rng.random((n, 2)); m = u.sum(1) > 1; u[m] = 1-u[m]
    P = V[F[f, 0]]+(V[F[f, 1]]-V[F[f, 0]])*u[:, :1]+(V[F[f, 2]]-V[F[f, 0]])*u[:, 1:]
    r = fr(P)
    return P[_dart(P, r, r.max())]

@nb.njit(cache=True)
def _dart(P, r, rm):
    lo = np.array([P[:, 0].min(), P[:, 1].min(), P[:, 2].min()]); n = P.shape[0]
    nx = int((P[:, 0].max()-lo[0])/rm)+1; ny = int((P[:, 1].max()-lo[1])/rm)+1
    head = nb.typed.Dict.empty(nb.int64, nb.int64); nxt = np.full(n, -1); keep = np.zeros(n, np.bool_)
    for i in range(n):
        a = int((P[i, 0]-lo[0])/rm); b = int((P[i, 1]-lo[1])/rm); c = int((P[i, 2]-lo[2])/rm); ok = True
        for da in (-1, 0, 1):
            for db in (-1, 0, 1):
                for dc in (-1, 0, 1):
                    key = (a+da)+(b+db)*(nx+2)+(c+dc)*(nx+2)*(ny+2)
                    j = head[key] if key in head else -1
                    while j >= 0 and ok:
                        d = (P[i, 0]-P[j, 0])**2+(P[i, 1]-P[j, 1])**2+(P[i, 2]-P[j, 2])**2
                        if d < (0.5*(r[i]+r[j]))**2: ok = False
                        j = nxt[j]
                    if not ok: break
                if not ok: break
            if not ok: break
        if ok:
            keep[i] = True; key = a+b*(nx+2)+c*(nx+2)*(ny+2); nxt[i] = head[key] if key in head else -1; head[key] = i
    return keep

class Scales:
    """surface Voronoi: returns normalised edge distance (0 at groove .. 1 centre) and a random value per scale."""
    def __init__(s, V, F, radius, seed=1, **k):
        rng = np.random.default_rng(seed); s.S = poisson_surface(V, F, radius, rng, **k); s.t = cKDTree(s.S); s.r = rng.random(len(s.S))
    def __call__(s, P):
        d, i = s.t.query(P, k=2, workers=2)
        e = (d[:, 1]**2-d[:, 0]**2)/(2*np.maximum(np.linalg.norm(s.S[i[:, 1]]-s.S[i[:, 0]], axis=1), 1e-9))   # distance to bisector
        return e, d[:, 0], s.r[i[:, 0]]

def fur(P, D, f, stretch=9.0, seed=0, oct=2):
    """hair-like streak noise: high frequency f across, f/stretch along the hair direction field D (unit vectors)."""
    o = 0; a = 1; t = 0
    for i in range(oct):
        k = f*1.9**i; al = (P*D).sum(1); Q = P*k-D*(al*k*(1-1/stretch))[:, None]; w = .35*np.stack([vnoise(P, k/stretch, seed+41), vnoise(P, k/stretch, seed+42), vnoise(P, k/stretch, seed+43)], 1); o = o+a*vnoise(Q+w, 1.0, seed+i*5); t += a; a *= .6
    return o/t
def unit(v): return v/np.maximum(np.linalg.norm(v, axis=-1), 1e-9)[..., None]
