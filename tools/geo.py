"""Mesh kit, lightmap charts and scene container for the school builder."""
import json, math, sys, numpy as np
from functools import lru_cache
METAL, CUT, ART, EMIT, GLASS, TWO, GLOSS, DYN = 1, 2, 4, 8, 16, 32, 64, 128
class Lib: pass
L = Lib()
def init(tex, models):
    j = json.load(open(f'{tex}/materials.json')); L.mat = j['meta']; L.nlay = {k:len(v) for k,v in j['layers'].items()}; a = json.load(open(f'{tex}/art.json')); L.art = a['art']; L.pages = a['pages']; L.models = np.load(models, allow_pickle=True)
def lin(c): return tuple(float(x)**2.2 for x in c)
def albedo(mat, tint): m = L.mat[mat]; return [m['base'][k]+m['tint'][k]*(tint[k]/1.) for k in range(3)]
class M:
    """Triangle soup with indexed vertices: P pos, N normal, U uv, C (tint rgb, layer), F flags, A bounce albedo, E emission."""
    __slots__ = ('P','N','U','C','F','A','E','I')
    def __init__(s, P, N, U, I, mat=None, tint=(1,1,1), flags=0, emit=0, layer=None, avg=None):
        n = len(P); s.P = np.asarray(P,np.float64).reshape(-1,3); s.N = np.asarray(N,np.float64).reshape(-1,3); s.U = np.asarray(U,np.float64).reshape(-1,2); s.I = np.asarray(I,np.int64).reshape(-1,3)
        if mat is not None: tint = lin(tint); layer = L.mat[mat]['layer']; avg = albedo(mat, tint); flags |= CUT if L.mat[mat].get('cut') else 0
        s.C = np.tile(np.array([*tint, layer if layer is not None else 0],np.float64),(n,1)); s.F = np.full(n,flags,np.int64); s.A = np.tile(np.array(avg if avg is not None else tint,np.float64),(n,1)); s.E = np.tile(np.array(emit if np.ndim(emit) else [emit]*3,np.float64),(n,1))
    def copy(s):
        o = M.__new__(M)
        for k in M.__slots__: setattr(o,k,getattr(s,k).copy())
        return o
    def t(s, x=0, y=0, z=0): o = s.copy(); o.P += (x,y,z); return o
    def r(s, ax, deg):
        a = math.radians(deg); c,q = math.cos(a),math.sin(a); R = {'x':[[1,0,0],[0,c,-q],[0,q,c]],'y':[[c,0,q],[0,1,0],[-q,0,c]],'z':[[c,-q,0],[q,c,0],[0,0,1]]}[ax]; o = s.copy(); R = np.array(R); o.P = o.P@R.T; o.N = o.N@R.T; return o
    def s(s, x, y=None, z=None):
        y = x if y is None else y; z = x if z is None else z; o = s.copy(); o.P *= (x,y,z); o.N = o.N/np.array([x,y,z]); o.N /= np.linalg.norm(o.N,axis=1,keepdims=True)+1e-12
        if x*y*z < 0: o.I = o.I[:,::-1]
        return o
    def flag(s, f): o = s.copy(); o.F |= f; return o
    def paint(s, tint): o = s.copy(); o.C[:,:3] *= lin(tint); o.A *= lin(tint); return o
    def warp(s, fn): o = s.copy(); o.P = fn(o.P); o.normals(); return o
    def normals(s, ang=None):
        f = np.cross(s.P[s.I[:,1]]-s.P[s.I[:,0]], s.P[s.I[:,2]]-s.P[s.I[:,0]]); key = np.round(s.P,5); _,inv = np.unique(key,axis=0,return_inverse=True); inv = inv.reshape(-1); n = np.zeros((inv.max()+1,3)); [np.add.at(n,inv[s.I[:,k]],f) for k in range(3)]; s.N = n[inv]; s.N /= np.linalg.norm(s.N,axis=1,keepdims=True)+1e-12
    def __add__(s, o): return join([s,o])
    __radd__ = lambda s,o: s if o == 0 else join([o,s])
    def tess(s, mx):
        """Split every edge longer than mx (consistently, so no cracks) - gives baked vertex light enough samples."""
        o = s
        for _ in range(9):
            I = o.I; e = np.stack([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]],1); ln = np.linalg.norm(o.P[e[...,0]]-o.P[e[...,1]],axis=2); mk = ln > mx*1.001
            if not mk.any(): break
            es = np.sort(e.reshape(-1,2),1); u,inv = np.unique(es,axis=0,return_inverse=True); inv = inv.reshape(-1,3); used = np.zeros(len(u),bool); used[inv[mk]] = True; nid = np.full(len(u),-1); nid[used] = np.arange(used.sum())+len(o.P); a,b = u[used].T; q = M.__new__(M)
            for k in ('P','N','U','C','A','E'): v = getattr(o,k); setattr(q,k,np.vstack([v,(v[a]+v[b])/2]))
            q.N /= np.linalg.norm(q.N,axis=1,keepdims=True)+1e-12; q.F = np.concatenate([o.F,o.F[a]]); T = []; m = nid[inv]; m[~mk] = -1; c = mk.sum(1); T.append(I[c==0])
            w = c==3; i,j = I[w],m[w]; T += [np.stack(x,1) for x in ((i[:,0],j[:,0],j[:,2]),(j[:,0],i[:,1],j[:,1]),(j[:,2],j[:,1],i[:,2]),(j[:,0],j[:,1],j[:,2]))]
            for k in range(3):
                w = (c==1)&mk[:,k]; i,j = np.roll(I[w],-k,1),m[w,k]; T += [np.stack([i[:,0],j,i[:,2]],1),np.stack([j,i[:,1],i[:,2]],1)]
                w = (c==2)&~mk[:,k]; i = np.roll(I[w],-k,1); j1,j2 = m[w,(k+1)%3],m[w,(k+2)%3]; T += [np.stack([i[:,0],i[:,1],j1],1),np.stack([i[:,0],j1,j2],1),np.stack([j1,i[:,2],j2],1)]
            q.I = np.vstack(T); o = q
        return o
def join(ms):
    ms = [m for m in ms if m is not None and not isinstance(m,int)]; o = M.__new__(M); off = np.cumsum([0]+[len(m.P) for m in ms])
    for k in M.__slots__: setattr(o,k,(np.concatenate if k=='F' else np.vstack)([getattr(m,k)+(off[i] if k=='I' else 0) for i,m in enumerate(ms)]))
    return o
def sz(mat): return L.mat[mat]['size']
_q = 0
def box(w, h, d, mat, tint=(1,1,1), b=.004, x=0, y=0, z=0, grain='x', flags=0, uvo=None, emit=0, faces='xXyYzZ'):
    """Bevelled box, base centre at (x,y,z). 24 shared verts: bevels interpolate the face normals so edges catch light."""
    global _q; _q += 1; b = min(b,w*.3,h*.3,d*.3); H = np.array([w,h,d])/2; s = sz(mat); P,N,U,I = [],[],[],[]; ix = {}; o = np.array(uvo if uvo else ((_q*.37)%1,(_q*.61)%1))
    for ax in range(3):
        for sg in (-1,1):
            u,v = (ax+1)%3,(ax+2)%3; n = np.zeros(3); n[ax] = sg
            for a,c in ((-1,-1),(1,-1),(1,1),(-1,1)):
                p = np.zeros(3); p[ax] = sg*H[ax]; p[u] = a*(H[u]-b); p[v] = c*(H[v]-b); key = [0,0,0]; key[ax] = sg; key[u] = a; key[v] = c; ix[(ax,*key)] = len(P); P.append(p); N.append(n); g = {'x':0,'y':1,'z':2}[grain]
                uv = (p[u],p[v]) if u==g else (p[v],p[u]) if v==g else (p[u],p[v]); U.append(np.array(uv)/s+o)
            k = len(P)-4; nm = 'xyz'[ax] if sg<0 else 'XYZ'[ax]
            if nm in faces: I += [(k,k+1,k+2),(k,k+2,k+3)] if sg>0 else [(k,k+2,k+1),(k,k+3,k+2)]
    for ax in range(3):
        u,v = (ax+1)%3,(ax+2)%3
        for su in (-1,1):
            for sv in (-1,1):
                def g(f,e): k = [0,0,0]; k[ax]=e; k[u]=su; k[v]=sv; return ix[(f,*k)]
                q = (g(u,-1),g(u,1),g(v,1),g(v,-1)); I += [(q[0],q[1],q[2]),(q[0],q[2],q[3])] if su*sv<0 else [(q[0],q[2],q[1]),(q[0],q[3],q[2])]
    for sx in (-1,1):
        for sy in (-1,1):
            for s_ in (-1,1): t = tuple(ix[(a,sx,sy,s_)] for a in range(3)); I.append(t if sx*sy*s_>0 else t[::-1])
    m = M(P,N,U,I,mat,tint,flags,emit); m.P += (x,y+h/2,z); return m
def tube(pts, r, mat, tint=(1,1,1), n=8, cap=True, flags=0, sq=False):
    """Sweep a circular (or rounded square) section along a polyline with parallel-transported frames."""
    p = np.array(pts,float); m = len(p); T = np.gradient(p,axis=0) if m>2 else np.repeat((p[1]-p[0])[None],m,0)
    if m > 2: d = np.diff(p,axis=0); d /= np.linalg.norm(d,axis=1,keepdims=True)+1e-9; T[0],T[-1] = d[0],d[-1]; T[1:-1] = d[:-1]+d[1:]
    T /= np.linalg.norm(T,axis=1,keepdims=True)+1e-9; u = np.cross(T[0],(0,1,0) if abs(T[0][1])<.9 else (1,0,0)); u /= np.linalg.norm(u); R = np.broadcast_to(np.asarray(r,float),(m,)); a = np.arange(n+1)/n*2*math.pi+(math.pi/4 if sq else 0); P,N,U,I = [],[],[],[]; l = 0
    for i in range(m):
        u = u-T[i]*(u@T[i]); u /= np.linalg.norm(u); v = np.cross(T[i],u); l += np.linalg.norm(p[i]-p[i-1]) if i else 0; k = 1/max(.35,math.sqrt((1+T[i]@(T[i-1] if i else T[i]))/2)) if 0 else 1
        ring = np.cos(a)[:,None]*u+np.sin(a)[:,None]*v; rr = R[i]*(1/np.maximum(np.abs(np.cos(a-math.pi/4)),np.abs(np.sin(a-math.pi/4))) if sq else 1)
        P.append(p[i]+ring*np.reshape(rr,(-1,1))*k); N.append(ring); U.append(np.stack([np.full(n+1,l),a*R[i]],1)/sz(mat))
        if i: b = (i-1)*(n+1); I += [t for j in range(n) for t in ((b+j,b+j+1,b+n+1+j),(b+j+1,b+n+2+j,b+n+1+j))]
    P,N,U = map(np.vstack,(P,N,U)); ms = [M(P,N,U,np.array(I)[:,::1],mat,tint,flags)]
    f = np.cross(P[I[0][1]]-P[I[0][0]],P[I[0][2]]-P[I[0][0]])
    if f@N[I[0][0]] < 0: ms[0].I = ms[0].I[:,::-1]
    if cap:
        for e,sg in ((0,-1),(m-1,1)):
            q = P[e*(n+1):e*(n+1)+n]; t = [(0,j,j+1) for j in range(1,n-1)]; c = M(q,np.repeat((T[e]*sg)[None],n,0),q[:,[0,2]]/sz(mat),t,mat,tint,flags); fn = np.cross(q[1]-q[0],q[2]-q[0]); c.I = c.I if fn@(T[e]*sg)>0 else c.I[:,::-1]; ms.append(c)
    return join(ms)
def lathe(prof, mat, tint=(1,1,1), n=16, flags=0, sx=1, sz_=1, hard=()):
    """Revolve [(r,y),...] about Y; repeated points make hard edges. The profile may be listed either way up."""
    if prof[0][0] < 1e-6 and prof[-1][0] < 1e-6: flags &= ~TWO   # a closed vessel has its own inner wall; two-sided light is for cloth
    p = np.array(prof,float); q = np.vstack([[0,p[0,1]],p,[0,p[-1,1]]]); p = p[::-1] if (q[:,0]*np.roll(q[:,1],-1)-np.roll(q[:,0],-1)*q[:,1]).sum() < -1e-9 else p; d = np.gradient(p,axis=0); seg = np.diff(p,axis=0); nr = np.zeros_like(p)
    for i in range(len(p)):
        for s in (seg[i-1] if i else None, seg[i] if i<len(seg) else None):
            if s is not None and np.hypot(*s) > 1e-7: nr[i] += np.array([s[1],-s[0]])/np.hypot(*s)
    nr /= np.linalg.norm(nr,axis=1,keepdims=True)+1e-9; a = np.arange(n+1)/n*2*math.pi; c,s = np.cos(a),np.sin(a); l = np.concatenate([[0],np.cumsum(np.hypot(*seg.T))]); P = np.stack([np.outer(p[:,0],c),np.repeat(p[:,1:],n+1,1),np.outer(p[:,0],s)],2).reshape(-1,3); N = np.stack([np.outer(nr[:,0],c),np.repeat(nr[:,1:],n+1,1),np.outer(nr[:,0],s)],2).reshape(-1,3); R = max(p[:,0].max(),.01); U = np.stack([np.tile(a*R,(len(p),1)),np.repeat(l[:,None],n+1,1)],2).reshape(-1,2)/sz(mat)
    I = [t for i in range(len(p)-1) for j in range(n) for t in ((i*(n+1)+j,(i+1)*(n+1)+j,i*(n+1)+j+1),(i*(n+1)+j+1,(i+1)*(n+1)+j,(i+1)*(n+1)+j+1))]; o = M(P,N,U,I,mat,tint,flags); a_ = np.linalg.norm(np.cross(o.P[o.I[:,1]]-o.P[o.I[:,0]],o.P[o.I[:,2]]-o.P[o.I[:,0]]),axis=1); o.I = o.I[a_>1e-10]; return o.s(sx,1,sz_) if (sx!=1 or sz_!=1) else o
def card(art, w, h=None, seg=.25, flags=0, sub=None, tint=(1,1,1), emit=0, uvrot=0, curl=0):
    """Textured rectangle in XY facing +Z, centred on the origin."""
    a = L.art[art]; h = h or w*a['px'][1]/a['px'][0]; u0,v0,u1,v1 = a['uv']
    if sub: u0,v0,u1,v1 = u0+(u1-u0)*sub[0],v0+(v1-v0)*sub[1],u0+(u1-u0)*sub[2],v0+(v1-v0)*sub[3]
    U = [(u0,v1),(u1,v1),(u1,v0),(u0,v0)]; U = U[uvrot:]+U[:uvrot]; em = np.array(a['avg'])*emit if emit else 0
    m = M([(-w/2,-h/2,0),(w/2,-h/2,0),(w/2,h/2,0),(-w/2,h/2,0)],[(0,0,1)]*4,U,[(0,1,2),(0,2,3)],None,lin(tint),ART|(CUT if a['alpha'] else 0)|(EMIT if emit else 0)|flags,em,a['p'],np.array(a['avg'])*lin(tint)).tess(seg)
    if curl: m = m.warp(lambda P: P+np.stack([0*P[:,0],0*P[:,0],curl*((P[:,0]/w)**2*4*.6+(np.maximum(0,P[:,1]/h-.2))**2*4)],1))
    return m
def disc(art, r, n=32, inset=0.0, flags=0):
    """Round cut-out of an art piece, facing +Z. No vertex at the centre, where a spindle would leave its light black."""
    a = L.art[art]; u0,v0,u1,v1 = a['uv']; t = np.arange(n)/n*2*math.pi; o = np.stack([np.cos(t),np.sin(t)],1); q = np.vstack([o*.55,o]); j = (np.arange(n)+1)%n; i_ = np.arange(n); k = .5*(1-inset); U = np.stack([(u0+u1)/2+q[:,0]*k*(u1-u0),(v0+v1)/2-q[:,1]*k*(v1-v0)],1)
    return M(np.column_stack([q*r,0*q[:,0]]),[(0,0,1)]*(2*n),U,[(0,k,k+1) for k in range(1,n-1)]+[t_ for a_,b_ in zip(i_,j) for t_ in ((a_,n+a_,n+b_),(a_,n+b_,b_))],None,lin((1,1,1)),ART|flags,0,a['p'],np.array(a['avg']))
def flatcard(art, w, h=None, **k): return card(art,w,h,**k).r('x',-90)   # lying on a table, readable from +Z
def quad(w, h, mat, tint=(1,1,1), seg=.3, flags=0): s = sz(mat); return M([(-w/2,-h/2,0),(w/2,-h/2,0),(w/2,h/2,0),(-w/2,h/2,0)],[(0,0,1)]*4,[(0,0),(w/s,0),(w/s,h/s),(0,h/s)],[(0,1,2),(0,2,3)],mat,tint,flags).tess(seg)
def hero(n, only=None, skip=None, cutdown=1):
    o = []; i = 0; Z = L.models
    while f'{n}/{i}/p' in Z:
        k = f'{n}/{i}'; mn,nd = str(Z[k+'/m']),str(Z[k+'/node']); i += 1
        if (only and not any(q in nd for q in only)) or (skip and any(q in nd for q in skip)): continue
        glass = mn not in L.mat; mt = None if glass else L.mat[mn]
        o.append(M(Z[k+'/p'],Z[k+'/n'],Z[k+'/u'],Z[k+'/i'],None,(1,1,1),(GLASS if glass else 0)|(CUT|TWO if mt and mt.get('cut') else 0)|(METAL if mt and mt.get('metal',0)>.5 else 0),0,0 if glass else mt['layer'],(.1,.1,.1) if glass else mt['base']))
    return join(o)
class Surf:
    """Planar architectural surface with its own lightmap chart; decals laid on it reuse the chart."""
    def __init__(s, sc, cell, o, u, v, w, h, dens, ext=False):
        s.sc,s.cell,s.o,s.u,s.v,s.w,s.h,s.dens,s.ext = sc,cell,np.array(o,float),np.array(u,float),np.array(v,float),w,h,dens,ext; s.n = np.cross(s.u,s.v); s.G,s.D,s.valid = [],[],[]; s.id = len(sc.surfs); sc.surfs.append(s); s.rnd = sc.rng.random(2)*3
    def region(s, x0, y0, x1, y1, mat, tint=(1,1,1), holes=(), rot=False, lift=0, valid=True, flags=0, uvo=None):
        """Axis-aligned area minus rectangular holes, split into a grid of quads."""
        X = sorted({x0,x1,*[min(max(q,x0),x1) for h in holes for q in (h[0],h[2])]}); Y = sorted({y0,y1,*[min(max(q,y0),y1) for h in holes for q in (h[1],h[3])]})
        for a,b in zip(X,X[1:]):
            run = None
            for c,d in zip(Y,Y[1:]):
                if b-a<1e-6 or d-c<1e-6: continue
                hit = any(h[0]<(a+b)/2<h[2] and h[1]<(c+d)/2<h[3] for h in holes)
                if hit:
                    if run: s._q(a,run[0],b,run[1],mat,tint,rot,lift,valid,flags,uvo); run = None
                else: run = (run[0],d) if run else (c,d)
            if run: s._q(a,run[0],b,run[1],mat,tint,rot,lift,valid,flags,uvo)
        return s
    def _q(s, x0, y0, x1, y1, mat, tint, rot, lift, valid, flags, uvo): s.poly([(x0,y0),(x1,y0),(x1,y1),(x0,y1)],mat,tint,rot,lift,flags,uvo); (s.valid.append((x0,y0,x1,y1)) if valid else 0)
    def poly(s, pts, mat, tint=(1,1,1), rot=False, lift=0, flags=0, uvo=None):
        p = np.array(pts,float); z = sz(mat); uv = (p[:,::-1]*[1,-1] if rot else p)/z+(s.rnd if uvo is None else np.array(uvo)); t = lin(tint); a = 0.5*np.sum(p[:,0]*np.roll(p[:,1],-1)-np.roll(p[:,0],-1)*p[:,1]); I = [(0,k,k+1) for k in range(1,len(p)-1)]; I = I if a>0 else [i[::-1] for i in I]; s.G.append((p,uv,I,(*t,L.mat[mat]['layer']),lift,albedo(mat,t),flags|(1 if rot else 0))); return s
    def put(s, art, x, y, w, h=None, rot=0, tint=(1,1,1), lift=.0015, op=1., flip=False, crop=None):
        """Decal / poster centred at (x,y) on the surface."""
        a = L.art[art]; h = h or w*a['px'][1]/a['px'][0]; c,q = math.cos(math.radians(rot)),math.sin(math.radians(rot)); u0,v0,u1,v1 = a['uv']; (u0,u1) = (u1,u0) if flip else (u0,u1); p = np.array([(-w/2,-h/2),(w/2,-h/2),(w/2,h/2),(-w/2,h/2)])
        if crop: u0,v0,u1,v1 = u0+(u1-u0)*crop[0],v0+(v1-v0)*crop[1],u0+(u1-u0)*crop[2],v0+(v1-v0)*crop[3]
        p = p@np.array([[c,q],[-q,c]])+(x,y); s.D.append((p,np.array([(u0,v1),(u1,v1),(u1,v0),(u0,v0)]),(*lin(tint),a['p']),lift+.0004*len(s.D)/6,op)); return s
    def world(s, p, lift=0): p = np.asarray(p,float).reshape(-1,2); return s.o+p[:,:1]*s.u+p[:,1:]*s.v+s.n*lift
class Scene:
    def __init__(s): s.rng = np.random.default_rng(2004); s.surfs,s.protos,s.inst,s.pid,s.lamps,s.wins,s.doors,s.cells,s.portals,s.col,s.items,s.sounds,s.ramps,s.floors = [],[],[],{},[],[],[],{},[],[],[],[],[],[]
    def surf(s, *a, **k): return Surf(s,*a,**k)
    def add(s, cell, mesh, x=0, y=0, z=0, ry=0, key=None, dyn=None, cl=0, scale=1):
        """Place a mesh. key: share the prototype between placements. cl: 1 = small clutter (distance culled)."""
        if key is None or key not in s.pid:
            s.protos.append(mesh() if callable(mesh) else mesh)
            if key is not None: s.pid[key] = len(s.protos)-1
            i = len(s.protos)-1
        else: i = s.pid[key]
        s.inst.append(dict(p=i,cell=cell,x=x,y=y,z=z,ry=ry,cl=cl,dyn=dyn,s=scale)); return len(s.inst)-1
    def solid(s, x0, y0, z0, x1, y1, z1, door=None): s.col.append((min(x0,x1),min(y0,y1),min(z0,z1),max(x0,x1),max(y0,y1),max(z0,z1),door if door is not None else -1))
