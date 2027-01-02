"""Separately modelled hard parts for the left half: teeth, claws, horns, eyes, lids."""
import numpy as np

class Part:
    def __init__(s, V, F, mat, bone, N=None, dens=1.0, c=None, d=None): s.V = np.asarray(V, float); s.F = np.asarray(F, np.int64); s.mat = mat; s.bone = bone; s.N = N; s.dens = dens; s.c = c; s.d = d

def _nrm(V, F):
    from .mesh import smooth_normals; return smooth_normals(V, F)

def tube(pts, rad, mat, bone, seg=6, flat=1.0, up=(0, 1, 0), tip=True, base=False, dens=1.0, mid=False):
    """swept cone through pts with radii rad; flat = thickness ratio across `up`x tangent. mid: keep only x>=0 half."""
    P = np.array(pts, float); R = np.array(rad, float); n = len(P); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; V = []; F = []
    U = np.array(up, float); angs = np.linspace(0, 2*np.pi, seg, endpoint=False) if not mid else np.linspace(-np.pi/2, np.pi/2, seg); m = len(angs)
    last = n-1 if tip else n
    for i in range(last):
        u = U-T[i]*(U@T[i]); u /= np.linalg.norm(u); r = np.cross(u, T[i])
        if mid: r = np.array([1.0, 0, 0]); u = np.cross(T[i], r)
        for a in angs: V.append(P[i]+R[i]*(np.cos(a)*r*flat+np.sin(a)*u))
    q = m if not mid else m-1
    for i in range(last-1):
        for k in range(q):
            a, b = i*m+k, i*m+(k+1) % m; c, d = a+m, b+m; F += [[a, b, d], [a, d, c]]
    if tip:
        V.append(P[-1]); t = len(V)-1; i = last-1
        for k in range(q): F.append([i*m+k, i*m+(k+1) % m, t])
    if base:
        V.append(P[0]); t = len(V)-1
        for k in range(q): F.append([(k+1) % m, k, t])
    V = np.array(V); F = np.array(F); N = _nrm(V, F); c = P.mean(0)
    k = len(F)//3; ctr = V[F[k]].mean(0); ax = P[min(k//(2*q)+0, n-1)]
    nf = np.cross(V[F[k, 1]]-V[F[k, 0]], V[F[k, 2]]-V[F[k, 0]])
    if nf@(ctr-P[np.argmin(np.linalg.norm(P-ctr, axis=1))]) < 0: F = F[:, ::-1]; N = -N
    if mid: V[np.abs(V[:, 0]) < 1e-6, 0] = 0
    return Part(V, F, mat, bone, N, dens, c, P[-1]-P[0])

def cap(c, d, r, mat, bone, ang=80, seg=10, rings=4, dens=6.0, squash=1.0):
    """spherical cap facing d (eyeball)."""
    d = np.array(d, float); d /= np.linalg.norm(d); a = np.cross([0, 1, 0], d); a /= np.linalg.norm(a); b = np.cross(d, a); V = [np.array(c)+d*r]; F = []
    for i in range(1, rings+1):
        t = np.radians(ang)*i/rings
        for k in range(seg): p = 2*np.pi*k/seg; V.append(np.array(c)+r*(np.cos(t)*d+np.sin(t)*(np.cos(p)*a+np.sin(p)*b*squash)))
    for k in range(seg): F.append([0, 1+k, 1+(k+1) % seg])
    for i in range(rings-1):
        for k in range(seg): p, q = 1+i*seg+k, 1+i*seg+(k+1) % seg; F += [[p, p+seg, q+seg], [p, q+seg, q]]
    V = np.array(V); return Part(V, np.array(F), mat, bone, (V-c)/r, dens, np.array(c, float), d)

def lid(c, d, r, mat, bone, seg=8, rings=3, open_=62, dens=2.0, span=78):
    """upper eyelid: a strip of sphere stored rolled up above the aperture; rotating it about the transverse axis through the
    eye centre (+X rotation for a left-facing eye handled by the caller) closes the eye."""
    d = np.array(d, float); d /= np.linalg.norm(d); a = np.cross([0, 1, 0], d); a /= np.linalg.norm(a); b = np.cross(d, a); V = []; F = []
    for i in range(rings+1):
        e = np.radians(open_+(125-open_)*i/rings)
        for k in range(seg+1):
            h = np.radians(-span+2*span*k/seg); dirv = np.sin(h)*a+np.cos(h)*(np.cos(e)*d+np.sin(e)*b); V.append(np.array(c)+r*dirv)
    for i in range(rings):
        for k in range(seg): p = i*(seg+1)+k; q = p+1; F += [[p, q, q+seg+1], [p, q+seg+1, p+seg+1]]
    V = np.array(V); return Part(V, np.array(F), mat, bone, (V-c)/r, dens, np.array(c, float), d)

def hoof(c, yaw, w, l, h, mat, bone, seg=8, slope=.28, dens=1.4, back=.35):
    """blunt hoof / ungual: rounded front wall standing on the ground, top narrower. c = centre of the sole's rear edge."""
    a = np.linspace(-np.pi/2, np.pi/2, seg+1); V = []; F = []; yw = np.radians(yaw); R = np.array([[np.cos(yw), 0, np.sin(yw)], [0, 1, 0], [-np.sin(yw), 0, np.cos(yw)]])
    for y, k in ((0, 1.0), (.5, 1-slope*.45), (1, 1-slope)):
        for t in a: V.append([w*k*np.sin(t), y*h*(1-.25*(1-np.cos(t))), l*(k*np.cos(t))])
    n = seg+1
    for i in range(2):
        for j in range(seg): p = i*n+j; F += [[p, p+1, p+n+1], [p, p+n+1, p+n]]
    V.append([0, h*1.02, -back*l]); k = len(V)-1
    for j in range(seg): F.append([2*n+j, 2*n+j+1, k])
    V = np.array(V)@R.T+np.array(c, float); F = np.array(F); from .mesh import smooth_normals
    N = smooth_normals(V, F); m = V.mean(0)
    if ((V-m)*N).sum() < 0: F = F[:, ::-1]; N = -N
    return Part(V, F, mat, bone, N, dens, m, np.array([0, 1., 0]))

def sheet(top, mat, bone, thick=.002, dens=1.0):
    """double-sided membrane from a (n, m, 3) grid of points (upper surface seen from +Y)."""
    from .mesh import smooth_normals
    G = np.asarray(top, float); n, m = G.shape[:2]; V = G.reshape(-1, 3); F = []
    for i in range(n-1):
        for j in range(m-1): a = i*m+j; F += [[a, a+1, a+m+1], [a, a+m+1, a+m]]
    F = np.array(F); N = smooth_normals(V, F)
    if N[:, 1].mean() < 0: F = F[:, ::-1]; N = -N
    return Part(np.r_[V+N*thick/2, V-N*thick/2], np.r_[F, F[:, ::-1]+len(V)], mat, bone, np.r_[N, -N], dens, V.mean(0), np.array([0, 1., 0]))

def leaf(base, tipdir, face, ln, w, mat, bone, cup=.5, thick=.006, rows=5, cols=4, shape=((0, .42), (.25, .85), (.5, 1.0), (.75, .74), (1.0, .06)), curl=0.0, dens=1.3, droop=0.0):
    """cupped ear: base point, direction to the tip, direction the concave side faces, length, full width."""
    from .mesh import smooth_normals
    t = np.asarray(tipdir, float); t /= np.linalg.norm(t); f = np.asarray(face, float); f = f-t*(f@t); f /= np.linalg.norm(f); s = np.cross(t, f); sh = np.array(shape); G = np.zeros((rows, cols+1, 3)); b = np.asarray(base, float)
    for i, v in enumerate(np.linspace(0, 1, rows)):
        hw = np.interp(v, sh[:, 0], sh[:, 1])*w/2; tt = t*np.cos(np.radians(droop*v))+(-f*0+np.array([0, -1., 0]))*np.sin(np.radians(droop*v)) if droop else t; c = b+tt*ln*v+f*curl*ln*v*v
        for j, u in enumerate(np.linspace(-1, 1, cols+1)): a = u*1.35*(cup+(1-v)*.25); G[i, j] = c+s*hw*(np.sin(a)/max(np.sin(1.35*(cup+(1-v)*.25)), .2) if cup > .05 else u)+f*hw*cup*1.1*(1-np.cos(a))
    V = G.reshape(-1, 3); m = cols+1; F = np.array([[i*m+j, i*m+j+1, (i+1)*m+j+1] for i in range(rows-1) for j in range(cols)]+[[i*m+j, (i+1)*m+j+1, (i+1)*m+j] for i in range(rows-1) for j in range(cols)]); N = smooth_normals(V, F)
    if (N@f).mean() < 0: F = F[:, ::-1]; N = -N
    n = len(V); return Part(np.r_[V+N*thick/2, V-N*thick/2], np.r_[F, F[:, ::-1]+n], mat, bone, np.r_[N, -N], dens, V.mean(0), f)
