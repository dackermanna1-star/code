"""Signed-distance body building: lofts (generalised cylinders with egg-shaped sections), ellipsoids, capsules,
spindle muscles, smooth unions. Everything is modelled for x >= 0 (the animal's left side) and mirrored later.
Axes: +Y up, +Z forward, metres."""
import numpy as np, numba as nb
from scipy.interpolate import PchipInterpolator
nb.set_num_threads(2)

@nb.njit(parallel=True, fastmath=True, cache=True)
def _loft(P, C, T, U, W, HU, HD, NU, ND, CAP, out):
    M = C.shape[0]
    for i in nb.prange(P.shape[0]):
        px, py, pz = P[i, 0], P[i, 1], P[i, 2]
        best = 1e18; bj = 0; bt = 0.0
        for j in range(M - 1):
            dx = C[j+1, 0]-C[j, 0]; dy = C[j+1, 1]-C[j, 1]; dz = C[j+1, 2]-C[j, 2]
            L2 = dx*dx+dy*dy+dz*dz
            t = ((px-C[j, 0])*dx+(py-C[j, 1])*dy+(pz-C[j, 2])*dz)/L2
            tc = min(1.0, max(0.0, t))
            qx = px-C[j, 0]-tc*dx; qy = py-C[j, 1]-tc*dy; qz = pz-C[j, 2]-tc*dz
            d = qx*qx+qy*qy+qz*qz
            if d < best:
                best = d; bj = j; bt = tc
        # parametrise by the normal planes at the samples (continuous even far from a curved centreline)
        j = bj; t = bt
        for it in range(6):
            a0 = (px-C[j, 0])*T[j, 0]+(py-C[j, 1])*T[j, 1]+(pz-C[j, 2])*T[j, 2]
            b0 = (px-C[j+1, 0])*T[j+1, 0]+(py-C[j+1, 1])*T[j+1, 1]+(pz-C[j+1, 2])*T[j+1, 2]
            if a0 < 0 and j > 0: j -= 1; continue
            if b0 > 0 and j < M-2: j += 1; continue
            if a0 < 0: t = 0.0
            elif b0 > 0: t = 1.0
            elif a0-b0 > 1e-12: t = a0/(a0-b0)
            break
        s = 1-t
        tx = T[j, 0]*s+T[j+1, 0]*t; ty = T[j, 1]*s+T[j+1, 1]*t; tz = T[j, 2]*s+T[j+1, 2]*t
        n = (tx*tx+ty*ty+tz*tz)**0.5; tx /= n; ty /= n; tz /= n
        ux = U[j, 0]*s+U[j+1, 0]*t; uy = U[j, 1]*s+U[j+1, 1]*t; uz = U[j, 2]*s+U[j+1, 2]*t
        dt = ux*tx+uy*ty+uz*tz; ux -= dt*tx; uy -= dt*ty; uz -= dt*tz
        n = (ux*ux+uy*uy+uz*uz)**0.5; ux /= n; uy /= n; uz /= n
        rx = uy*tz-uz*ty; ry = uz*tx-ux*tz; rz = ux*ty-uy*tx
        vx = px-(C[j, 0]*s+C[j+1, 0]*t); vy = py-(C[j, 1]*s+C[j+1, 1]*t); vz = pz-(C[j, 2]*s+C[j+1, 2]*t)
        a = vx*tx+vy*ty+vz*tz
        r = abs(vx*rx+vy*ry+vz*rz); v = vx*ux+vy*uy+vz*uz
        w = W[j]*s+W[j+1]*t
        if v >= 0:
            h = HU[j]*s+HU[j+1]*t; e = NU[j]*s+NU[j+1]*t
        else:
            h = HD[j]*s+HD[j+1]*t; e = ND[j]*s+ND[j+1]*t; v = -v
        if (j == 0 and t <= 0.0) or (j == M-2 and t >= 1.0):
            capl = CAP*(2*w+HU[j]*s+HU[j+1]*t+HD[j]*s+HD[j+1]*t)*0.25+1e-9
            q = ((r/w)**e+(v/h)**e)**(1/e); q = (q*q+(a/capl)**2)**0.5
            l = (r*r+v*v+a*a)**0.5
        else:
            q = ((r/w)**e+(v/h)**e)**(1/e)
            l = (r*r+v*v)**0.5
        if q < 1e-6:
            out[i] = -min(w, h)
        else:
            out[i] = max(l*(1-1/q), -min(w, h))

@nb.njit(parallel=True, fastmath=True, cache=True)
def _ell(P, c, R, r, out):
    for i in nb.prange(P.shape[0]):
        x = P[i, 0]-c[0]; y = P[i, 1]-c[1]; z = P[i, 2]-c[2]
        a = (R[0, 0]*x+R[1, 0]*y+R[2, 0]*z); b = (R[0, 1]*x+R[1, 1]*y+R[2, 1]*z); d = (R[0, 2]*x+R[1, 2]*y+R[2, 2]*z)
        k0 = ((a/r[0])**2+(b/r[1])**2+(d/r[2])**2)**0.5
        k1 = ((a/r[0]**2)**2+(b/r[1]**2)**2+(d/r[2]**2)**2)**0.5
        out[i] = k0*(k0-1)/k1 if k1 > 1e-9 else -min(r[0], min(r[1], r[2]))

@nb.njit(parallel=True, fastmath=True, cache=True)
def _smin(f, d, K):
    for i in nb.prange(f.shape[0]):
        a = f[i]; b = d[i]; k = K[i] if K.shape[0] > 1 else K[0]
        if k > 0:
            h = max(k-abs(a-b), 0.0)/k
            f[i] = min(a, b)-h*h*k*0.25
        else:
            f[i] = min(a, b)

@nb.njit(parallel=True, fastmath=True, cache=True)
def _smax(f, d, K):   # f = smax(f, -d): carve d out of f
    for i in nb.prange(f.shape[0]):
        a = -f[i]; b = d[i]; k = K[i] if K.shape[0] > 1 else K[0]
        if k > 0:
            h = max(k-abs(a-b), 0.0)/k
            f[i] = -(min(a, b)-h*h*k*0.25)
        else:
            f[i] = -min(a, b)

def rot(ax=0, ay=0, az=0):
    """Rotation matrix, degrees, applied X then Y then Z."""
    a, b, c = np.radians([ax, ay, az]); ca, sa, cb, sb, cc, sc = np.cos(a), np.sin(a), np.cos(b), np.sin(b), np.cos(c), np.sin(c)
    X = np.array([[1, 0, 0], [0, ca, -sa], [0, sa, ca]]); Y = np.array([[cb, 0, sb], [0, 1, 0], [-sb, 0, cb]]); Z = np.array([[cc, -sc, 0], [sc, cc, 0], [0, 0, 1]])
    return Z@Y@X

class Xf:
    """rigid transform p -> c + R (p-c) + t, composable, for posing groups of primitives."""
    def __init__(s, R=np.eye(3), c=(0, 0, 0), t=(0, 0, 0)): s.R = np.array(R, float); s.o = np.array(c, float)+np.array(t, float)-s.R@np.array(c, float)
    def __call__(s, p): return np.asarray(p, float)@s.R.T+s.o
    def d(s, v): return np.asarray(v, float)@s.R.T
    def __matmul__(s, b): r = Xf(s.R@b.R); r.o = s.R@b.o+s.o; return r

class Loft:
    """stations: rows (x,y,z, w, hu, hd[, nu, nd]); resampled with monotone splines."""
    def __init__(s, st, up=(0, 1, 0), n=2.0, samples=None, cap=1.0, smooth=True, xf=None):
        st = np.array([list(r)+[n]*(8-len(r)) for r in st], float)
        if xf is not None: st[:, :3] = xf(st[:, :3]); up = xf.d(up)
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(st[:, :3], axis=0), axis=1))]
        m = samples or max(8, min(90, 7*(len(st)-1)+1))
        t = np.linspace(0, d[-1], m)
        if smooth and len(st) > 2: A = np.stack([PchipInterpolator(d, st[:, k])(t) for k in range(8)], 1)
        else: A = np.stack([np.interp(t, d, st[:, k]) for k in range(8)], 1)
        s.C = A[:, :3].copy(); T = np.gradient(s.C, axis=0); s.T = T/np.linalg.norm(T, axis=1)[:, None]
        up = np.asarray(up, float); U = np.broadcast_to(up, s.T.shape) if up.ndim == 1 else np.stack([np.interp(t, d, up[:, k]) for k in range(3)], 1)
        U = U-(U*s.T).sum(1)[:, None]*s.T; s.U = U/np.linalg.norm(U, axis=1)[:, None]
        s.W, s.HU, s.HD, s.NU, s.ND = [np.maximum(A[:, k], 1e-4).copy() for k in range(3, 8)]; s.cap = float(cap)
        R = np.maximum(s.W, np.maximum(s.HU, s.HD)).max(); Rl = np.maximum(s.W, np.maximum(s.HU, s.HD))[:, None]*1.02
        s.lo = (s.C-Rl).min(0); s.hi = (s.C+Rl).max(0)
    def dist(s, P):
        o = np.empty(len(P)); _loft(np.ascontiguousarray(P, float), s.C, s.T, s.U, s.W, s.HU, s.HD, s.NU, s.ND, s.cap, o); return o

class Ell:
    def __init__(s, c, r, R=None, xf=None):
        s.c = np.array(c, float); s.r = np.array(r, float); s.R = np.eye(3) if R is None else np.array(R, float)
        if xf is not None: s.c = xf(s.c); s.R = xf.R@s.R
        e = np.sqrt(((s.R*s.r)**2).sum(1)); s.lo = s.c-e; s.hi = s.c+e
    def dist(s, P):
        o = np.empty(len(P)); _ell(np.ascontiguousarray(P, float), s.c, s.R, s.r, o); return o

class Half:
    """Half-space (for cutting flat soles etc.): inside where (p-c).n < 0."""
    def __init__(s, c, n, lo, hi): s.c = np.array(c, float); s.n = np.array(n, float)/np.linalg.norm(n); s.lo = np.array(lo, float); s.hi = np.array(hi, float)
    def dist(s, P): return (P-s.c)@s.n

def capsule(a, b, ra, rb, flat=1.0, up=(1, 0, 0), samples=8):
    """round-ish cone from a to b; flat scales the radius along `up`'s perpendicular (lateral) axis."""
    a, b = np.array(a, float), np.array(b, float)
    return Loft([[*a, ra*flat, ra, ra], [*b, rb*flat, rb, rb]], up=up, samples=samples, smooth=False)

def muscle(a, b, r, re=0.25, flat=1.0, up=(1, 0, 0), mid=0.5, bow=(0, 0, 0)):
    """spindle: belly radius r at fraction mid, ends re*r; `up` is the thickness axis, flat widens the other axis."""
    a, b, bow = [np.array(v, float) for v in (a, b, bow)]
    st = []
    for t in np.linspace(0, 1, 9):
        u = t/mid*0.5 if t < mid else 0.5+(t-mid)/(1-mid)*0.5
        k = re+(1-re)*np.sin(np.pi*u)**0.8
        c = a+(b-a)*t+bow*4*t*(1-t); st.append([*c, r*k*flat, r*k, r*k])
    return Loft(st, up=up, samples=17)

class VK:
    """position-dependent blend radius (max value first, so bounding boxes can be grown)."""
    def __init__(s, mx, fn): s.mx = mx; s.fn = fn
def _k(k, P): return np.array([float(k)]) if not isinstance(k, VK) else np.ascontiguousarray(k.fn(P), float)
def _kmax(k): return k.mx if isinstance(k, VK) else float(k)

class Body:
    def __init__(s, reach=0.3): s.ops = []; s.reach = reach
    def add(s, prim, k=0.05, tag='body', op='u'):
        s.ops.append((prim, k, tag, op)); return prim
    def cut(s, prim, k=0.02): s.ops.append((prim, k, None, 's'))
    def bounds(s):
        u = [o for o in s.ops if o[3] == 'u']
        return np.min([o[0].lo for o in u], 0), np.max([o[0].hi for o in u], 0)
    def eval(s, P):
        f = np.full(len(P), 1e3)
        for prim, k, tag, op in s.ops:
            km = _kmax(k); m = ((P >= prim.lo-km-s.reach) & (P <= prim.hi+km+s.reach)).all(1)
            if not m.any(): continue
            d = prim.dist(P[m]); g = f[m]
            (_smin if op == 'u' else _smax)(g, d, _k(k, P[m])); f[m] = g
        return f
    def tagdist(s, P):
        """per-tag minimum primitive distance (for skin weights / painting)."""
        out = {}
        for prim, k, tag, op in s.ops:
            if op != 'u': continue
            d = prim.dist(P); out[tag] = np.minimum(out[tag], d) if tag in out else d
        return out
    def grid(s, h, pad=3, disp=None):
        lo, hi = s.bounds(); lo = lo-pad*h; hi = hi+pad*h
        lo[0] = -2*h                       # half model, two cells past the midline
        n = np.ceil((hi-lo)/h).astype(int)+1
        F = np.full(n, 10*h+0.5, np.float32)
        ax = [lo[i]+h*np.arange(n[i]) for i in range(3)]
        for prim, k, tag, op in s.ops:
            km = _kmax(k); a = np.maximum(np.floor((prim.lo-km-3*h-lo)/h).astype(int), 0); b = np.minimum(np.ceil((prim.hi+km+3*h-lo)/h).astype(int)+1, n)
            if (b <= a).any(): continue
            for x0 in range(a[0], b[0], 48):
                x1 = min(b[0], x0+48)
                X = np.stack(np.meshgrid(np.abs(ax[0][x0:x1]), ax[1][a[1]:b[1]], ax[2][a[2]:b[2]], indexing='ij'), -1).reshape(-1, 3)
                d = prim.dist(X); sl = (slice(x0, x1), slice(a[1], b[1]), slice(a[2], b[2]))
                g = F[sl].astype(np.float64).ravel(); (_smin if op == 'u' else _smax)(g, d, _k(k, X)); F[sl] = g.reshape(F[sl].shape)
        s.F, s.lo, s.h = F, lo, h
        return F

class Bent:
    """space-warped primitive: dist(P) = prim.dist(fn(P)) * k; give world bounds."""
    def __init__(s, prim, fn, lo, hi, k=.9): s.p = prim; s.fn = fn; s.lo = np.array(lo, float); s.hi = np.array(hi, float); s.k = k
    def dist(s, P): return s.p.dist(s.fn(np.array(P, float)))*s.k
