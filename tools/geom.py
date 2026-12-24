"""Patch-based geometry builder. Everything static is emitted as patches carrying metric lightmap coords,
so lightmap charts are exact, dense where wanted and never distorted. No Blender dependency."""
import math, json, random
import numpy as np
from texlib import BUILD
V = lambda *a: np.array(a, np.float64)
ATL = {}
def rect(key):
    for a in ('print', 'products', 'foliage'):
        if a not in ATL: ATL[a] = json.load(open(f'{BUILD}/{a}.json'))
        if key in ATL[a]: return a, ATL[a][key]
    raise KeyError(key)
TILE = {}      # material -> metres per texture tile (filled from mats.py)

class Buf:
    def __init__(s): s.P, s.N, s.U, s.M, s.T, s.C, s.W, s.n = [], [], [], [], [], [], [], 0
    def add(s, P, N, U, T, M, chart, W=None):
        P = np.asarray(P, np.float64); k = len(P); s.P.append(P); s.N.append(np.broadcast_to(np.asarray(N, np.float64), (k, 3))); s.U.append(np.asarray(U, np.float64)); s.M.append(np.asarray(M, np.float64)); s.C.append(np.full(k, chart)); s.W.append(np.zeros((k, 2)) if W is None else np.broadcast_to(np.asarray(W, float), (k, 2))); s.T.append(np.asarray(T, np.int64)+s.n); s.n += k
    def done(s): return dict(P=np.concatenate(s.P), N=np.concatenate(s.N), U=np.concatenate(s.U), M=np.concatenate(s.M), C=np.concatenate(s.C), T=np.concatenate(s.T))

class Scene:
    def __init__(s):
        s.bufs, s.charts, s.cols, s.dyn, s.inst, s.lights, s.tags = {}, [], [], {}, [], [], {}
        s.zone, s.lm, s.dens, s.cur, s.X = 'x', None, 1.0, None, None
    # --- state -------------------------------------------------------
    def at(s, zone=None, lm='keep', dens=None): return _Ctx(s, zone=zone, lm=lm, dens=dens)
    def node(s, name, pivot, parent=None, **kw): return _Dyn(s, name, pivot, parent, kw)
    def xf(s, origin=(0, 0, 0), yaw=0.0, M=None): return _Xf(s, origin, yaw, M)
    def _tx(s, P, N):
        P, N = np.asarray(P, np.float64), np.asarray(N, np.float64)
        if s.X is not None: P = P@s.X[0].T+s.X[1]; N = N@s.X[0].T
        if s.cur is not None and s.cur.get('pivot') is not None: P = P-s.cur['pivot']
        return P, N
    def patch(s, mat, P, N, U, T, M, dens=1.0, W=None):
        P, N = s._tx(P, N); M = np.asarray(M, np.float64); M = M-M.min(0)
        if s.cur is not None: key = ('dyn', s.cur['name'], mat); ch = -1
        else:
            lm = s.lm; key = (s.zone, lm, mat)
            if lm: d = s.dens*dens; w, h = M.max(0); s.charts.append((lm, w, h, d)); ch = len(s.charts)-1
            else: ch = -1
        if key not in s.bufs: s.bufs[key] = Buf()
        s.bufs[key].add(P, N, U, T, M, ch, W)
    # --- primitives --------------------------------------------------
    def quad(s, mat, a, b, c, d, uv=None, dens=1.0, sub=1, two=False):
        """a,b,c,d counter-clockwise seen from the front. uv: rect (u0,v0,u1,v1) or None=metric"""
        a, b, c, d = map(lambda q: np.asarray(q, np.float64), (a, b, c, d)); w = np.linalg.norm(b-a); h = np.linalg.norm(d-a); n = np.cross(b-a, d-a); n = n/(np.linalg.norm(n)+1e-12); t = np.linspace(0, 1, sub+1)
        g = np.array([(i, j) for j in t for i in t]); P = np.array([a*(1-i)*(1-j)+b*i*(1-j)+c*i*j+d*(1-i)*j for i, j in g]); M = g*[w, h]
        if uv is None: tl = TILE.get(mat, 1.0); ax = np.argmax(np.abs(n)); U = np.delete(P, ax, 1)/tl
        else: U = np.array([(uv[0]+(uv[2]-uv[0])*i, uv[1]+(uv[3]-uv[1])*j) for i, j in g])
        T = []; m = sub+1
        for j in range(sub):
            for i in range(sub): o = j*m+i; T += [(o, o+1, o+m+1), (o, o+m+1, o+m)]
        s.patch(mat, P, n, U, T, M, dens)
        if two: s.patch(mat, P, -n, U, np.array(T)[:, ::-1], M, dens)
    def box(s, mat, lo, hi, bev=0.0, col=False, skip='', uvo=None, dens=1.0, rot=None, uv=None, surf=None, mats=None):
        """axis box lo..hi; skip faces via chars from 'udnsew'; rot=(rx,ry,rz) deg about centre; mats: per-face material override dict"""
        lo, hi = np.asarray(lo, float), np.asarray(hi, float); lo, hi = np.minimum(lo, hi), np.maximum(lo, hi); c, h = (lo+hi)/2, (hi-lo)/2; bev = min(bev, h.min()*.49); R = euler(rot) if rot is not None else None
        F = {'e': (0, 1), 'w': (0, -1), 'n': (1, 1), 's': (1, -1), 'u': (2, 1), 'd': (2, -1)}; tl0 = TILE.get(mat, 1.0); uo = np.zeros(2) if uvo is None else np.asarray(uvo, float)
        order = {(0, 1): (1, 2), (0, -1): (1, 2), (1, 1): (0, 2), (1, -1): (0, 2), (2, 1): (0, 1), (2, -1): (0, 1)}
        for f, (ax, sg) in F.items():
            if f in skip: continue
            m = (mats or {}).get(f, mat); tl = TILE.get(m, 1.0); i, j = order[(ax, sg)]; n = np.zeros(3); n[ax] = sg; hi_, hj = h[i]-bev, h[j]-bev
            pts = [(-hi_, -hj), (hi_, -hj), (hi_, hj), (-hi_, hj)]; e = np.zeros(3); e[i] = 1; e2 = np.zeros(3); e2[j] = 1; flip = np.dot(np.cross(e, e2), n) < 0
            P, N, M = [], [], []
            for a, b in pts: p = np.zeros(3); p[ax] = sg*h[ax]; p[i] = a; p[j] = b; P.append(p); N.append(n); M.append((a, b))
            T = [(0, 1, 2), (0, 2, 3)]
            if bev > 0:   # each face owns half of each chamfer: bevel edge verts pushed toward 45deg
                q = 1/math.sqrt(2)
                for k, (a, b, na, nb) in enumerate(((0, 1, 0, -1), (1, 2, 1, 0), (2, 3, 0, 1), (3, 0, -1, 0))):
                    o = len(P); d = np.zeros(3); d[i] = na; d[j] = nb
                    for vi in (a, b):
                        p = P[vi].copy(); p[ax] -= sg*bev*.293; p = p+d*bev*.707; other = pts[vi]; ci, cj = np.sign(other[0]), np.sign(other[1])
                        P.append(p); N.append((n+d)*q); M.append((M[vi][0]+na*bev, M[vi][1]+nb*bev))
                    T += [(a, o, o+1), (a, o+1, b)]
                for k, (a, o1, o2) in enumerate(((0, 4, 11), (1, 6, 5), (2, 8, 7), (3, 10, 9))): T += [(a, o2, o1)]
            P = np.array(P); N = np.array(N); T = np.array(T); T = T[:, ::-1] if flip else T
            if uv is not None and f in uv: r = uv[f]; Q = np.array(M); mir = {'s': 1, 'e': 1, 'u': 1}.get(f, -1); uu = Q[:, 0]/h[i]*.5*mir+.5; vv = Q[:, 1]/h[j]*.5+.5; U = np.stack([r[0]+(r[2]-r[0])*uu, r[1]+(r[3]-r[1])*vv], 1)
            else: W = P+c; U = np.stack([W[:, i], W[:, j]], 1)/tl+uo
            if R is not None: P = P@R.T; N = N@R.T
            s.patch(m, P+c, N, U, T, M, dens)
        if col: s.collide(lo, hi, rot[2] if rot is not None else 0, surf)
    def collide(s, lo, hi, yaw=0, surf=None, tag=None):
        lo, hi = np.asarray(lo, float), np.asarray(hi, float); c, h = (lo+hi)/2, np.abs(hi-lo)/2
        if s.X is not None: c = s.X[0]@c+s.X[1]; yaw = yaw+s.X[2]
        s.cols.append(dict(c=c.round(3).tolist(), h=h.round(3).tolist(), yaw=round(yaw, 2), surf=surf, tag=tag or (s.cur or {}).get('name')))
    def lathe(s, mat, prof, o=(0, 0, 0), seg=16, axis='z', uv=None, dens=1.0, sharp=40, caps=True):
        """prof: [(r,z)...] bottom to top; splits normals at sharp corners"""
        o = np.asarray(o, float); prof = np.asarray(prof, float); d = np.diff(prof, axis=0); L_ = np.hypot(d[:, 0], d[:, 1]); nn = np.stack([d[:, 1], -d[:, 0]], 1)/np.maximum(L_, 1e-9)[:, None]
        runs, cur = [], [0]
        for i in range(1, len(d)):
            if np.dot(nn[i], nn[i-1]) < math.cos(math.radians(sharp)): runs.append(cur); cur = [i]
            else: cur.append(i)
        runs.append(cur); tl = TILE.get(mat, 1.0); th = np.linspace(0, 2*math.pi, seg+1); zmin, zmax = prof[:, 1].min(), prof[:, 1].max()
        for run in runs:
            idx = list(range(run[0], run[-1]+2)); R_ = prof[idx]; N2 = []
            for k, i in enumerate(idx): a = nn[max(i-1, run[0])]; b = nn[min(i, run[-1])]; m = a+b; N2.append(m/np.linalg.norm(m))
            ln = np.concatenate([[0], np.cumsum(L_[run])]); rm = max(R_[:, 0].max(), 1e-4); P, N, U, M = [], [], [], []
            for k, (r, z) in enumerate(R_):
                for j, t in enumerate(th):
                    cs, sn = math.cos(t), math.sin(t); P.append((r*cs, r*sn, z)); N.append((N2[k][0]*cs, N2[k][0]*sn, N2[k][1])); u = j/seg; M.append((u*2*math.pi*rm, ln[k]))
                    U.append((uv[0]+(uv[2]-uv[0])*u, uv[1]+(uv[3]-uv[1])*((z-zmin)/(zmax-zmin+1e-9))) if uv is not None else (u*2*math.pi*rm/tl, (z+o[2])/tl if abs(N2[k][1]) < .7 else r/tl))
            T = []; m = seg+1
            for k in range(len(R_)-1):
                for j in range(seg):
                    a = k*m+j
                    if R_[k][0] > 1e-6: T.append((a, a+1, a+m+1 if R_[k+1][0] > 1e-6 else a+m))
                    if R_[k+1][0] > 1e-6: T.append((a, a+m+1, a+m))
            P, N = np.array(P), np.array(N)
            if axis == 'x': P, N = P[:, [2, 0, 1]], N[:, [2, 0, 1]]
            elif axis == 'y': P, N = P[:, [1, 2, 0]], N[:, [1, 2, 0]]
            s.patch(mat, P+o, N, U, T, M, dens)
    def cyl(s, mat, a, b, r, seg=12, caps=True, r2=None, uv=None, dens=1.0, col=False):
        a, b = np.asarray(a, float), np.asarray(b, float); L_ = np.linalg.norm(b-a); r2 = r if r2 is None else r2; Mx = frame((b-a)/L_); prof = ([(0, 0)] if caps else [])+[(r, 0), (r2, L_)]+([(0, L_)] if caps else [])
        with s.xf(a, M=Mx): s.lathe(mat, prof, seg=seg, uv=uv, dens=dens)
        if col: s.collide(np.minimum(a, b)-[r, r, 0], np.maximum(a, b)+[r, r, 0])
    def tube(s, mat, pts, r, seg=6, dens=.5, closed=False):
        """swept pipe through points"""
        pts = np.asarray(pts, float); k = len(pts); t = np.gradient(pts, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]+1e-12; ref = V(0, 0, 1) if abs(t[0][2]) < .9 else V(1, 0, 0); P, N, U, M = [], [], [], []; ln = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]); tl = TILE.get(mat, 1.0); u = np.cross(ref, t[0]); u /= np.linalg.norm(u)
        for i in range(k):
            u = u-t[i]*np.dot(u, t[i]); u /= np.linalg.norm(u)+1e-12; w = np.cross(t[i], u)
            for j in range(seg+1): a = 2*math.pi*j/seg; n = u*math.cos(a)+w*math.sin(a); P.append(pts[i]+n*r); N.append(n); U.append((j/seg*2*math.pi*r/tl, ln[i]/tl)); M.append((j/seg*2*math.pi*r, ln[i]))
        T = []; m = seg+1
        for i in range(k-1):
            for j in range(seg): a = i*m+j; T += [(a, a+1, a+m+1), (a, a+m+1, a+m)]
        s.patch(mat, P, N, U, T, M, dens)
    def poly(s, mat, pts, z0, z1, dens=1.0, top=True, sides=True, sidemat=None, bottom=False):
        """convex-ish polygon prism (ccw)"""
        pts = np.asarray(pts, float); n = len(pts); tl = TILE.get(mat, 1.0); T = ear(pts)
        if top: s.patch(mat, np.c_[pts, np.full(n, z1)], (0, 0, 1), pts/tl, T, pts, dens)
        if bottom: s.patch(mat, np.c_[pts, np.full(n, z0)], (0, 0, -1), pts/tl, np.array(T)[:, ::-1], pts, dens)
        if sides:
            for i in range(n): a, b = pts[i], pts[(i+1) % n]; s.quad(sidemat or mat, (*a, z0), (*b, z0), (*b, z1), (*a, z1), dens=dens)
    def panel(s, key, c, w, h=None, face='s', off=0.004, mat=None, t=0.0, backmat='plastic_white', dens=1.0, roll=0, two=False, emis=False, tilt=0):
        """printed rectangle facing n/s/e/w/u (from an atlas)"""
        a, r = rect(key); h = h or w/r[4]; c = np.asarray(c, float); n, rt, up = FACE[face]
        if roll: q = math.radians(roll); rt, up = rt*math.cos(q)+up*math.sin(q), up*math.cos(q)-rt*math.sin(q)
        if tilt: q = math.radians(tilt); n, up = n*math.cos(q)+up*math.sin(q), up*math.cos(q)-n*math.sin(q)
        m = mat or (a+('_lit' if emis else '')); o = c+n*(off+t)
        s.quad(m, o-rt*w/2-up*h/2, o+rt*w/2-up*h/2, o+rt*w/2+up*h/2, o-rt*w/2+up*h/2, uv=r[:4], dens=dens)
        if two: o = c-n*(off+t); s.quad(m, o+rt*w/2-up*h/2, o-rt*w/2-up*h/2, o-rt*w/2+up*h/2, o+rt*w/2+up*h/2, uv=r[:4], dens=dens)
        if t:
            B = np.stack([rt, up, n], 1); 
            with s.xf(c+n*off, M=B): s.box(backmat, (-w/2, -h/2, 0), (w/2, h/2, t-.0008), dens=dens*.5, skip='' if not two else '')
    def plain(s, mat, c, w, h, face='s', uv=(0, 0, 1, 1), off=0.004, dens=1.0, roll=0):
        c = np.asarray(c, float); n, rt, up = FACE[face]
        if roll: q = math.radians(roll); rt, up = rt*math.cos(q)+up*math.sin(q), up*math.cos(q)-rt*math.sin(q)
        o = c+n*off; s.quad(mat, o-rt*w/2-up*h/2, o+rt*w/2-up*h/2, o+rt*w/2+up*h/2, o-rt*w/2+up*h/2, uv=uv, dens=dens)
    def put(s, prop, pos, yaw=0, scale=1, rot=None, tint=None, col=None, dyn=None, **kw):
        """instance of a library prop. rot=(rx,ry,rz) deg overrides yaw"""
        p = np.asarray(pos, float); r = rot if rot is not None else (0, 0, yaw); M = euler(r)
        if s.X is not None: p = s.X[0]@p+s.X[1]; M = s.X[0]@M
        s.inst.append(dict(prop=prop, zone=s.zone, pos=p, M=M, scale=scale, tint=tint, dyn=dyn, **kw))
        if col: hx, hy, hz = col; s.cols.append(dict(c=[p[0], p[1], p[2]+hz/2], h=[hx/2, hy/2, hz/2], yaw=math.degrees(math.atan2(M[1, 0], M[0, 0])), surf=None, tag=dyn or prop))
    def light(s, grp, kind, pos, power, color=(1, 1, 1), size=(1, .2), dir=(0, 0, -1), spot=None, **kw):
        p = np.asarray(pos, float); d = np.asarray(dir, float)
        if s.X is not None: p = s.X[0]@p+s.X[1]; d = s.X[0]@d
        s.lights.append(dict(grp=grp, kind=kind, pos=p.tolist(), power=power, color=list(color), size=list(size), dir=d.tolist(), spot=spot, **kw))

FACE = {'s': (V(0, -1, 0), V(1, 0, 0), V(0, 0, 1)), 'n': (V(0, 1, 0), V(-1, 0, 0), V(0, 0, 1)), 'e': (V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)), 'w': (V(-1, 0, 0), V(0, -1, 0), V(0, 0, 1)), 'u': (V(0, 0, 1), V(1, 0, 0), V(0, 1, 0)), 'd': (V(0, 0, -1), V(1, 0, 0), V(0, -1, 0))}
class _Ctx:
    def __init__(s, S, **k): s.S, s.k = S, k
    def __enter__(s):
        S = s.S; s.o = (S.zone, S.lm, S.dens)
        if s.k['zone'] is not None: S.zone = s.k['zone']
        if s.k['lm'] != 'keep': S.lm = s.k['lm']
        if s.k['dens'] is not None: S.dens = s.k['dens']
    def __exit__(s, *a): s.S.zone, s.S.lm, s.S.dens = s.o
class _Dyn:
    def __init__(s, S, name, pivot, parent, kw):
        p = np.asarray(pivot, float); yaw = 0
        if S.X is not None: p = S.X[0]@p+S.X[1]; yaw = S.X[2]
        assert name not in S.dyn, name
        s.S = S; s.d = dict(name=name, pivot=p, yaw=yaw, parent=parent, zone=S.zone, kw=kw); S.dyn[name] = s.d
    def __enter__(s): s.o = s.S.cur; s.S.cur = s.d; return s.d
    def __exit__(s, *a): s.S.cur = s.o
class _Xf:
    def __init__(s, S, o, yaw, M): s.S, s.o, s.M, s.y = S, np.asarray(o, float), (euler((0, 0, yaw)) if M is None else np.asarray(M, float)), yaw
    def __enter__(s):
        p = s.S.X; s.p = p; s.S.X = (s.M, s.o, s.y) if p is None else (p[0]@s.M, p[0]@s.o+p[1], p[2]+s.y)
    def __exit__(s, *a): s.S.X = s.p
def euler(r):
    x, y, z = np.radians(r); cx, sx, cy, sy, cz, sz = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z)
    return np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])@np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])@np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
def frame(d):
    d = np.asarray(d, float); r = V(1, 0, 0) if abs(d[0]) < .8 else V(0, 1, 0); x = np.cross(r, d); x /= np.linalg.norm(x); return np.stack([x, np.cross(d, x), d], 1)
def ear(p):
    n = len(p); I = list(range(n)); T = []; cr = lambda a, b, c: (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    while len(I) > 3:
        for k in range(len(I)):
            a, b, c = I[k-1], I[k], I[(k+1) % len(I)]
            if cr(p[a], p[b], p[c]) <= 1e-12: continue
            if any(cr(p[a], p[b], p[q]) > 0 and cr(p[b], p[c], p[q]) > 0 and cr(p[c], p[a], p[q]) > 0 for q in I if q not in (a, b, c)): continue
            T.append((a, b, c)); I.pop(k); break
        else: I.pop(0)
    T.append(tuple(I)); return T
def sag(a, b, d, n=12):
    a, b = np.asarray(a, float), np.asarray(b, float); t = np.linspace(0, 1, n)[:, None]; p = a*(1-t)+b*t; p[:, 2] -= (4*d*t*(1-t))[:, 0]; return p
def pack(charts, lm, S=2048, pad=2):
    """shelf-pack all charts of one lightmap; returns {chart: (x,y,scale)} in texels"""
    ids = [i for i, c in enumerate(charts) if c[0] == lm]
    def tryit(k):
        it = []
        for i in ids: _, w, h, d = charts[i]; W, H = max(1, math.ceil(w*d*k)), max(1, math.ceil(h*d*k)); it.append((H, W, i))
        it.sort(reverse=True); x = y = row = 0; res = {}
        for H, W, i in it:
            if W+2*pad > S or H+2*pad > S: return None
            if x+W+2*pad > S: x = 0; y += row; row = 0
            if y+H+2*pad > S: return None
            res[i] = (x+pad, y+pad, W, H); x += W+2*pad; row = max(row, H+2*pad)
        return res
    lo, hi, best = .5, 400., None
    for _ in range(18):
        m = (lo*hi)**.5; r = tryit(m)
        if r: best, lo = (r, m), m
        else: hi = m
    if best is None: raise SystemExit(f'lightmap {lm} cannot fit {len(ids)} charts')
    return best
