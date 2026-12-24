"""NumPy geometry kit. Authoring space is Z-up metres (x east, y north); export converts to Y-up."""
import os, json, math, numpy as np
RAW = os.environ.get('RAW', os.path.expanduser('~/.cache/dream-apartment'))
rng = np.random.default_rng(7)
R = lambda a, b: float(rng.uniform(a, b))

def rotz(d):
    a = math.radians(d); c, s = math.cos(a), math.sin(a); return np.array([[c,-s,0],[s,c,0],[0,0,1.]])
def rotx(d):
    a = math.radians(d); c, s = math.cos(a), math.sin(a); return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def roty(d):
    a = math.radians(d); c, s = math.cos(a), math.sin(a); return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

class Part:
    __slots__ = ('P','N','UV','T','mat','lm','U2','ch','charts','room','node','flags')
    def __init__(s, P, N, UV, T, mat, lm='v', U2=None, ch=None, charts=None):
        s.P, s.N, s.UV, s.T = np.asarray(P,'f8'), np.asarray(N,'f8'), np.asarray(UV,'f8'), np.asarray(T,'i8').reshape(-1,3)
        s.mat, s.lm, s.U2, s.ch, s.charts = mat, lm, U2, ch, charts; s.room = s.node = None; s.flags = {}

def smooth_normals(P, T, weld=True):
    n = np.cross(P[T[:,1]]-P[T[:,0]], P[T[:,2]]-P[T[:,0]])
    if weld:
        k = np.round(P*5000).astype('i8'); _, inv = np.unique(k, axis=0, return_inverse=True); inv = inv.ravel()
    else: inv = np.arange(len(P))
    A = np.zeros((inv.max()+1, 3))
    for c in range(3): np.add.at(A, inv[T[:,c]], n)
    return unit(A)[inv]

_cache = {}
CT = {5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'}; NC = {'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def quat(q):
    x,y,z,w = q; return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def load_gltf(mid):
    """-> (list of (nodename, P, N, UV, T, matname)), {matname: def}) in Z-up space."""
    if mid in _cache: return _cache[mid]
    d = f'{RAW}/models/{mid}'; g = json.load(open(f'{d}/{mid}.gltf'))
    bufs = [np.fromfile(f"{d}/{b['uri']}", 'u1') for b in g['buffers']]
    def acc(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; n = NC[a['type']]; dt = np.dtype(CT[a['componentType']])
        o = v.get('byteOffset',0)+a.get('byteOffset',0); st = v.get('byteStride',0) or dt.itemsize*n; b = bufs[v['buffer']]
        if st == dt.itemsize*n: r = np.frombuffer(b.tobytes()[o:o+st*a['count']], dt).reshape(-1,n)
        else: r = np.stack([np.frombuffer(b[o+k*st:o+k*st+dt.itemsize*n].tobytes(), dt) for k in range(a['count'])])
        if a.get('normalized'): r = r/np.iinfo(dt).max
        return r.astype('f8') if dt.kind=='f' or a.get('normalized') else r
    img = lambda t: g['images'][g['textures'][t['index']]['source']]['uri'] if t else None
    mats = {}
    for m in g.get('materials', []):
        p = m.get('pbrMetallicRoughness', {}); ex = m.get('extensions', {})
        mats[m['name']] = dict(diff=img(p.get('baseColorTexture')), nor=img(m.get('normalTexture')), arm=img(p.get('metallicRoughnessTexture')), em=img(m.get('emissiveTexture')),
            color=p.get('baseColorFactor',[1,1,1,1]), rough=p.get('roughnessFactor',1), metal=p.get('metallicFactor',1), alpha=m.get('alphaMode','OPAQUE'), ds=m.get('doubleSided',False),
            glass='KHR_materials_transmission' in ex or (m.get('alphaMode')=='BLEND' and 'glass' in m['name'].lower()), dir=d)
    out = []
    def walk(i, M):
        n = g['nodes'][i]; L = np.eye(4)
        if 'matrix' in n: L = np.array(n['matrix']).reshape(4,4).T
        else:
            L[:3,:3] = quat(n.get('rotation',[0,0,0,1]))*np.array(n.get('scale',[1,1,1])); L[:3,3] = n.get('translation',[0,0,0])
        M = M@L
        if 'mesh' in n:
            for q in g['meshes'][n['mesh']]['primitives']:
                A = q['attributes']; P = acc(A['POSITION'])@M[:3,:3].T+M[:3,3]; Nn = unit(acc(A['NORMAL'])@np.linalg.inv(M[:3,:3]))
                UV = acc(A['TEXCOORD_0']).copy() if 'TEXCOORD_0' in A else np.zeros((len(P),2)); T = acc(q['indices']).reshape(-1,3).astype('i8')
                Z = np.array([[1,0,0],[0,0,-1],[0,1,0.]]); UV[:,1] = 1-UV[:,1]
                out.append((n['name'], P@Z.T, Nn@Z.T, UV, T, g['materials'][q['material']]['name'] if 'material' in q else None))
        for c in n.get('children', []): walk(c, M)
    for r in g['scenes'][g.get('scene',0)]['nodes']: walk(r, np.eye(4))
    _cache[mid] = (out, mats); return _cache[mid]

def decimate(key, P, N, UV, T, ratio):
    """quadric collapse through Blender (keeps UV seams); cached"""
    f=f'{RAW}/deci/{key}_{ratio:.4f}.npz'
    if not os.path.exists(f):
        import bpy; os.makedirs(f'{RAW}/deci',exist_ok=True)
        k=np.round(P*20000).astype('i8'); _,first,inv=np.unique(k,axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); W=P[first]; F=inv[T]; ok=(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2]); F=F[ok]; To=T[ok]
        m=bpy.data.meshes.new('d'); m.vertices.add(len(W)); m.vertices.foreach_set('co',W.astype('f4').ravel()); m.loops.add(len(F)*3); m.loops.foreach_set('vertex_index',F.astype('i4').ravel()); m.polygons.add(len(F)); m.polygons.foreach_set('loop_start',np.arange(len(F),dtype='i4')*3); m.update(calc_edges=True)
        u=m.uv_layers.new(name='u'); u.data.foreach_set('uv',UV[To].astype('f4').ravel()); o=bpy.data.objects.new('d',m); bpy.context.scene.collection.objects.link(o); d=o.modifiers.new('d','DECIMATE'); d.ratio=ratio; bpy.context.view_layer.update()
        e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); n=len(e.loops); vi=np.zeros(n,'i4'); e.loops.foreach_get('vertex_index',vi); co=np.zeros(len(e.vertices)*3,'f4'); e.vertices.foreach_get('co',co); co=co.reshape(-1,3); uv=np.zeros(n*2,'f4'); e.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2); t=np.zeros(len(e.loop_triangles)*3,'i4'); e.loop_triangles.foreach_get('loops',t); t=t.reshape(-1,3)
        A=np.c_[co[vi],uv]; q,ix,iv=np.unique(np.round(A*50000).astype('i8'),axis=0,return_index=True,return_inverse=True); P2=A[ix,:3]; T2=iv.ravel()[t]; np.savez(f,P=P2,UV=A[ix,3:],T=T2,N=smooth_normals(P2,T2)); bpy.data.objects.remove(o); bpy.data.meshes.remove(m)
    z=np.load(f); return z['P'],z['N'],z['UV'],z['T']

class Scene:
    def __init__(s, name):
        s.name = name; s.parts = []; s.nodes = []; s.lights = []; s.cols = []; s.rooms = {}; s.marks = {}; s.M = [(np.eye(3), np.zeros(3))]
        s._room = None; s._node = None; s.modelmats = {}; s.modelsize = {}; s.open = []; s.flag = {}
    # context -----------------------------------------------------------
    def room(s, name, box=None, **k):
        s._room = name
        if name not in s.rooms: s.rooms[name] = dict(box=box, **k)
        return s
    def at(s, x=0, y=0, z=0, rz=0, sc=1, R3=None):
        class C:
            def __enter__(c): A, t = s.M[-1]; B = (rotz(rz) if R3 is None else R3)*sc; s.M.append((A@B, A@np.array([x,y,z],'f8')+t))
            def __exit__(c, *a): s.M.pop()
        return C()
    def pt(s, p): A, t = s.M[-1]; return A@np.asarray(p,'f8')+t
    def node(s, name, pivot, **ia):
        class C:
            def __enter__(c):
                A, t = s.M[-1]; Rn = A/np.cbrt(abs(np.linalg.det(A))); c.prev = s._node
                s._node = len(s.nodes); s.nodes.append(dict(name=name, room=s._room, pos=s.pt(pivot), rot=Rn, ia=ia)); return s._node
            def __exit__(c, *a): s._node = c.prev
        return C()
    def add(s, p, **fl):
        A, t = s.M[-1]; p.P = p.P@A.T+t; p.N = unit(p.N@np.linalg.inv(A))
        if np.linalg.det(A) < 0: p.T = p.T[:, ::-1]
        p.room, p.node = s._room, s._node; p.flags = {**s.flag, **fl}
        if p.node is not None: p.lm = 'v'
        s.parts.append(p); return p
    def mark(s, name, p, rz=0, **k): s.marks[name] = dict(pos=s.pt(p), rz=rz, room=s._room, **k)
    def light(s, kind, p, W, col=(1,.80,.58), size=.1, size2=None, dir=(0,0,-1), spot=75, blend=.6, room=None):
        A, _ = s.M[-1]; s.lights.append(dict(kind=kind, pos=s.pt(p), W=W, col=col, size=size, size2=size2, dir=unit(A@np.array(dir,'f8')), spot=spot, blend=blend, room=room or s._room))
    def col(s, a, b, tag=None):
        """box collider (axis aligned in the local frame)"""
        a, b = np.minimum(a,b), np.maximum(a,b); A, t = s.M[-1]; k = np.cbrt(abs(np.linalg.det(A)))
        s.cols.append(dict(room=s._room, node=s._node, c=A@((np.array(a)+b)/2)+t, h=(np.array(b)-a)/2*k, rot=A/k, tag=tag))
    # primitives ----------------------------------------------------------
    def box(s, a, b, mat, bev=.0015, skip='', uvrot=0, lm=None, col=False, uvo=None, sub=0, **fl):
        a0, b0 = np.minimum(a,b).astype('f8'), np.maximum(a,b).astype('f8'); d = b0-a0; bev = min(bev, d.min()*.45)
        o = np.array([R(0,7), R(0,7)]) if uvo is None else np.array(uvo)
        P=[];N=[];UV=[];T=[];U2=[];ch=[];charts=[]; idx={}
        lm = lm or ('a' if sorted(d)[1] > .28 and s._node is None else 'v')
        F = {'x':(0,-1,1,2),'X':(0,1,1,2),'y':(1,-1,0,2),'Y':(1,1,0,2),'z':(2,-1,0,1),'Z':(2,1,0,1)}
        for f,(ax,sg,u,v) in F.items():
            if f in skip: continue
            nu = nv = 1
            if lm=='v': nu, nv = max(1,min(24,int(d[u]/.35))), max(1,min(24,int(d[v]/.35)))
            if sub: nu, nv = max(1,int(d[u]/sub)), max(1,int(d[v]/sub))
            k0 = len(P); n = np.zeros(3); n[ax]=sg; c = len(charts); charts.append((d[u],d[v]))
            for j in range(nv+1):
                for i in range(nu+1):
                    p = np.zeros(3); p[ax] = b0[ax] if sg>0 else a0[ax]
                    p[u] = a0[u]+bev+(d[u]-2*bev)*i/nu; p[v] = a0[v]+bev+(d[v]-2*bev)*j/nv
                    P.append(p); N.append(n); q = p[[u,v]]; UV.append((q[::-1] if uvrot else q)+o); U2.append(p[[u,v]]-a0[[u,v]]); ch.append(c)
            flip = (sg>0) == (ax==1)
            for j in range(nv):
                for i in range(nu):
                    q = k0+j*(nu+1)+i; t = [(q,q+1,q+nu+2),(q,q+nu+2,q+nu+1)]; T += [x[::-1] for x in t] if flip else t
            for i in (0,1):
                for j in (0,1): idx[(f, (i,j)) ] = k0+j*nv*(nu+1)+i*nu
            if nu*nv>1:
                for e in range(nu+1): idx[(f,'v0',e)] = k0+e; idx[(f,'v1',e)] = k0+nv*(nu+1)+e
        if bev > 0 and not skip:   # chamfer strips + corners share the face vertices, so shading reads as a rounded edge
            def vtx(f, sx): ax,sg,u,v = F[f]; return idx[(f,(int(sx[u]>0), int(sx[v]>0)))]
            fs = lambda ax,sg: 'xyz'[ax] if sg<0 else 'XYZ'[ax]
            def emit(tri):
                p = [np.array(P[i]) for i in tri]; n = np.cross(p[1]-p[0],p[2]-p[0]); m = sum(np.array(N[i]) for i in tri)
                T.append(tuple(tri) if n@m>0 else tuple(tri[::-1]))
            for ax in range(3):
                o1,o2 = [q for q in range(3) if q!=ax]
                for s1 in (-1,1):
                    for s2 in (-1,1):
                        f1,f2 = fs(o1,s1),fs(o2,s2); sa=[0,0,0]; sa[o1]=s1; sa[o2]=s2; sb=list(sa); sa[ax]=-1; sb[ax]=1
                        A_,B_,C_,D_ = vtx(f1,sa),vtx(f1,sb),vtx(f2,sb),vtx(f2,sa); emit((A_,B_,C_)); emit((A_,C_,D_))
            for sx in np.ndindex(2,2,2):
                q = [2*i-1 for i in sx]; emit((vtx(fs(0,q[0]),q),vtx(fs(1,q[1]),q),vtx(fs(2,q[2]),q)))
        p = Part(P,N,UV,T,mat,lm,np.array(U2),np.array(ch),charts); p.flags={}
        if lm=='a' and bev>0 and not skip: p.flags['weldch']=1
        if col: s.col(a0,b0)
        return s.add(p, **{**p.flags, **fl})
    def panel(s, o, u, v, w, h, mat, holes=(), uvo=(0,0), uvrot=0, col=True, lm='a', cuts=0, **fl):
        """flat rectangle at origin o spanned by unit u,v with rectangular holes (u0,u1,v0,v1); normal = u x v"""
        o,u,v = (np.asarray(q,'f8') for q in (o,u,v)); n = np.cross(u,v)
        us = sorted({0,w,*([float(q) for q in np.arange(cuts,w-.01,cuts)] if cuts else []),*[max(0,min(w,q)) for H in holes for q in H[:2]]}); vs = sorted({0,h,*[max(0,min(h,q)) for H in holes for q in H[2:]]})
        P=[];UV=[];U2=[];T=[]
        for vv in vs:
            for uu in us: P.append(o+u*uu+v*vv); U2.append((uu,vv)); UV.append((vv+uvo[0],uu+uvo[1]) if uvrot else (uu+uvo[0],vv+uvo[1]))
        L=len(us)
        for j in range(len(vs)-1):
            for i in range(L-1):
                cu,cv=(us[i]+us[i+1])/2,(vs[j]+vs[j+1])/2
                if any(H[0]<cu<H[1] and H[2]<cv<H[3] for H in holes): continue
                q=j*L+i; T+=[(q,q+1,q+L+1),(q,q+L+1,q+L)]
                if col:
                    a=o+u*us[i]+v*vs[j]; b=o+u*us[i+1]+v*vs[j+1]-n*.14; s.col(a,b,tag='arch')
        return s.add(Part(P,np.tile(n,(len(P),1)),UV,T,mat,lm,np.array(U2,'f8'),np.zeros(len(P),'i8'),[(w,h)]), **fl)
    def lathe(s, prof, c, mat, seg=28, axis=None, uvs=1, col=False, **fl):
        pr = np.array(prof,'f8'); L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pr,axis=0),axis=1))]; P=[];UV=[];T=[]
        for i,(r,z) in enumerate(pr):
            for k in range(seg+1):
                a=2*math.pi*k/seg; P.append((r*math.cos(a),r*math.sin(a),z)); UV.append((k/seg*uvs*max(.05,pr[:,0].max()*6.28), L[i]))
        for i in range(len(pr)-1):
            for k in range(seg):
                q=i*(seg+1)+k; T+=[(q,q+1,q+seg+2),(q,q+seg+2,q+seg+1)]
        P=np.array(P); T=np.array(T); ar=np.linalg.norm(np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]),axis=1); T=T[ar>1e-10]
        N=smooth_normals(P,T); 
        if axis is not None:
            z=unit(np.array(axis,'f8')); x=unit(np.cross([0,1,0] if abs(z[1])<.9 else [1,0,0],z)); B=np.stack([x,np.cross(z,x),z],1); P=P@B.T; N=N@B.T
        if col: r=pr[:,0].max(); s.col(np.array(c)+(-r*.85,-r*.85,pr[:,1].min()),np.array(c)+(r*.85,r*.85,pr[:,1].max()))
        return s.add(Part(P+np.array(c),N,UV,T,mat), **fl)
    def cyl(s, c, r, h, mat, axis=None, seg=24, bev=.0012, r2=None, **fl):
        r2 = r if r2 is None else r2; b=min(bev,h*.3,r*.3); e=1e-4
        return s.lathe([(0,0),(r-b-e,0),(r-b,0),(r,b),(r,b+e),(r2,h-b-e),(r2,h-b),(r2-b,h),(r2-b-e,h),(0,h)],c,mat,seg,axis,**fl)
    def tube(s, pts, r, mat, seg=10, smooth=0, cap=True, uvs=1, **fl):
        p=np.array(pts,'f8')
        if smooth:
            from numpy import interp
            q=np.vstack([2*p[0]-p[1],p,2*p[-1]-p[-2]]); o=[]
            for i in range(1,len(q)-2):
                for t in np.linspace(0,1,smooth,endpoint=False):
                    a,b_,c_,d=q[i-1:i+3]; o.append(.5*((2*b_)+(-a+c_)*t+(2*a-5*b_+4*c_-d)*t*t+(-a+3*b_-3*c_+d)*t**3))
            p=np.array(o+[p[-1]])
        n=len(p); t=unit(np.gradient(p,axis=0)); up=np.array([0,0,1.]) if abs(t[0][2])<.9 else np.array([1.,0,0]); x=unit(np.cross(up,t[0])); P=[];N=[];UV=[];T=[]; L=0
        rr=np.asarray(r,'f8'); rr=np.full(n,float(rr)) if rr.ndim==0 else (rr if len(rr)==n else np.interp(np.linspace(0,1,n),np.linspace(0,1,len(rr)),rr))
        for i in range(n):
            x=unit(x-t[i]*(x@t[i])); y=np.cross(t[i],x); L+=0 if i==0 else np.linalg.norm(p[i]-p[i-1])
            for k in range(seg+1):
                a=2*math.pi*k/seg; d=x*math.cos(a)+y*math.sin(a); P.append(p[i]+d*rr[i]); N.append(d); UV.append((k/seg*6.28*rr.max()*uvs,L*uvs))
        for i in range(n-1):
            for k in range(seg): q=i*(seg+1)+k; T+=[(q,q+1,q+seg+2),(q,q+seg+2,q+seg+1)]
        if cap:
            for i,sg in ((0,-1),(n-1,1)):
                k0=len(P); P.append(p[i]); N.append(t[i]*sg); UV.append((0,0))
                for k in range(seg+1): P.append(P[i*(seg+1)+k]); N.append(t[i]*sg); UV.append((.01*math.cos(k),.01*math.sin(k)))
                for k in range(seg): T.append((k0,k0+1+k,k0+2+k) if sg>0 else (k0,k0+2+k,k0+1+k))
        return s.add(Part(P,N,UV,T,mat), **fl)
    def surf(s, f, nu, nv, mat, uvsize=(1,1), closed=False, flip=False, uvo=None, **fl):
        """parametric grid f(U,V)->P arrays with u,v in 0..1"""
        U,V=np.meshgrid(np.linspace(0,1,nu),np.linspace(0,1,nv)); P=np.stack(f(U,V),-1).reshape(-1,3); T=[]
        q=(np.arange(nv-1)[:,None]*nu+np.arange(nu-1)).ravel(); T=np.r_[np.c_[q,q+1,q+nu+1],np.c_[q,q+nu+1,q+nu]]
        if flip: T=T[:,::-1]
        o=np.array([R(0,5),R(0,5)]) if uvo is None else np.array(uvo)
        return s.add(Part(P,smooth_normals(P,T),np.c_[U.ravel()*uvsize[0],V.ravel()*uvsize[1]]+o,T,mat), **fl)
    def poly(s, pts, z0, z1, mat, bev=.002, uvo=None, **fl):
        """vertical extrusion of a CCW polygon (star-shaped about its centroid)"""
        p=np.array(pts,'f8'); c=p.mean(0); n=len(p); o=np.array([R(0,5),R(0,5)]) if uvo is None else np.array(uvo); P=[];N=[];UV=[];T=[]
        for z,sg in ((z1,1),(z0,-1)):
            k0=len(P); ins=p+unit(c-p)*bev; P+= [(*c,z)]+[(*q,z) for q in ins]; N+=[(0,0,sg)]*(n+1); UV+=[c+o]+[q+o for q in ins]
            for k in range(n): t=(k0,k0+1+k,k0+1+(k+1)%n); T.append(t if sg>0 else t[::-1])
        L=0; k0=len(P); e=unit(np.roll(p,-1,0)-np.roll(p,1,0)); nn=np.c_[e[:,1],-e[:,0]]
        for k in range(n+1):
            j=k%n; L+=0 if k==0 else np.linalg.norm(p[j]-p[k-1])
            for z in (z0+bev,z1-bev): P.append((*p[j],z)); N.append((*nn[j],0)); UV.append((L+o[0],z+o[1]))
        for k in range(n): q=k0+2*k; T+=[(q,q+2,q+3),(q,q+3,q+1)]
        for k in range(n):
            j=(k+1)%n; a,b=1+k,1+j; q=k0+2*k; T+=[(q+1,q+3,b),(q+1,b,a)]; a+=n+1; b+=n+1; T+=[(q,b,q+2),(q,a,b)]
        return s.add(Part(P,N,UV,T,mat), **fl)
    def rrect(s, x0,y0,x1,y1,r,k=6):
        o=[]
        for cx,cy,a0 in ((x1-r,y0+r,-90),(x1-r,y1-r,0),(x0+r,y1-r,90),(x0+r,y0+r,180)):
            for i in range(k+1): a=math.radians(a0+90*i/k); o.append((cx+r*math.cos(a),cy+r*math.sin(a)))
        return o
    def pillow(s, w, d, h, mat, c=(0,0,0), wr=.012, n=26, pw=2.6, seam=True, flat=0, seed=None, crown=1, piping=None, sag=0, **fl):
        """stuffed cushion lying in xy, bottom at z=0 (flat=1 gives a boxy seat cushion)"""
        g=np.random.default_rng(rng.integers(1e9) if seed is None else seed); ph=g.uniform(0,6.28,12); fr=g.uniform(3,9,12); an=g.uniform(0,6.28,12)
        lin=np.sin(np.linspace(-1,1,n)*math.pi/2); U,V=np.meshgrid(lin,lin); q=np.abs(U)**pw; r=np.abs(V)**pw
        prof=np.maximum(1-q,0)**(.5 if not flat else .22)*np.maximum(1-r,0)**(.5 if not flat else .22)
        W=sum(np.sin((U*np.cos(a)+V*np.sin(a))*f+p) for a,f,p in zip(an,fr,ph))/5; edge=np.maximum(np.abs(U),np.abs(V))**3
        rad=np.sin(np.arctan2(V,U)*9+ph[0]+3*W)*edge*np.minimum(1,(1-np.maximum(np.abs(U),np.abs(V)))*8); W2=W*.6+rad*.9
        pin=1-.05*(1-V*V)*np.abs(U)**4; pin2=1-.05*(1-U*U)*np.abs(V)**4
        Z1=h/2*prof*crown+wr*W2*prof-sag*np.exp(-(U**2+V**2)*2); Z0=-h/2*prof+wr*.5*W2[::-1]*prof
        P=[];UV=[];T=[]
        for Z,sg in ((Z1,1),(Z0,-1)):
            k0=len(P)*0+sum(len(x) for x in P); P.append(np.stack([U*w/2*pin,V*d/2*pin2,Z+h/2],-1).reshape(-1,3)); UV.append(np.stack([U*w/2,V*d/2+(0 if sg>0 else d)],-1).reshape(-1,2))
            i=(np.arange(n-1)[:,None]*n+np.arange(n-1)).ravel()+k0; t=np.r_[np.c_[i,i+1,i+n+1],np.c_[i,i+n+1,i+n]]; T.append(t if sg>0 else t[:,::-1])
        P=np.vstack(P);T=np.vstack(T);UV=np.vstack(UV)+[R(0,3),R(0,3)]
        with s.at(*c):
            s.add(Part(P,smooth_normals(P,T),UV,T,mat), **fl)
            if seam:
                t=np.linspace(-1,1,14); e=lambda a: np.sin(a*math.pi/2); f=lambda u,v:(u*w/2*(1-.05*(1-v*v)*abs(u)**4),v*d/2*(1-.05*(1-u*u)*abs(v)**4),h/2)
                L=[f(e(a),-1) for a in t]+[f(1,e(a)) for a in t[1:]]+[f(-e(a),1) for a in t[1:]]+[f(-1,-e(a)) for a in t[1:]]
                s.tube(L,.0035,piping or mat,6,cap=False,**fl)
    def model(s, mid, x=0, y=0, z=0, rz=0, sc=1, only=None, remap=None, lm='v', col=None, R3=None, center=False, ground=False, maxt=7000, **fl):
        parts, mats = load_gltf(mid); sel=[p for p in parts if only is None or any(o in p[0] for o in ([only] if isinstance(only,str) else only))]
        assert sel, (mid, only, [p[0] for p in parts])
        A=np.vstack([p[1] for p in sel]); c=np.zeros(3)
        if center or only is not None: c=np.r_[(A.min(0)[:2]+A.max(0)[:2])/2, A.min(0)[2]]
        elif ground: c[2]=A.min(0)[2]
        size=float((A.max(0)-A.min(0)).max()*sc); out=[]
        tot=sum(len(p[4]) for p in sel)
        if maxt and tot>maxt: sel=[(p[0],*decimate(f'{mid}_{p[0]}_{p[5]}',p[1],p[2],p[3],p[4],maxt/tot),p[5]) for p in sel]
        with s.at(x,y,z,rz,sc,None if R3 is None else R3):
            for nm,P,N,UV,T,mt in sel:
                key=(remap or {}).get(mt) or (remap or {}).get('*') or f'm:{mid}:{mt}'
                if key.startswith('m:'): s.modelmats[key]=mats[mt]; s.modelsize[key]=max(size,s.modelsize.get(key,0))
                q=s.add(Part(P-c,N,UV,T,key,lm), **fl); q.flags['colmesh']=col=='mesh' or (col is None and size>.35 and s._node is None); q.flags['part']=nm; out.append(q)
            if col=='box': s.col(A.min(0)-c,A.max(0)-c)
        return out
    def pick(s, name, mid, x, y, z, rz=0, sc=1, only=None, mass=.3, **k):
        with s.node(name, (x,y,z), t='pick', label=name, mass=mass): return s.model(mid,x,y,z,rz,sc,only=only,center=only is None,**k)

def pack(rects, size, pad=2):
    """shelf-pack (w,h) metre rects into a size² atlas; returns density(px/m) and list of (x,y,rot)"""
    R_=np.array(rects,'f8'); rot=R_[:,1]>R_[:,0]; W=np.where(rot,R_[:,1],R_[:,0]); H=np.where(rot,R_[:,0],R_[:,1])
    def tryd(d):
        w=np.maximum(np.ceil(W*d),1)+1+2*pad; h=np.maximum(np.ceil(H*d),1)+1+2*pad
        if w.max()>size: return None
        o=np.lexsort((-w,-h)); pos=np.zeros((len(w),2)); shelves=[]; y=0
        for i in o:
            for S in shelves:
                if S[2]>=h[i] and S[1]+w[i]<=size: pos[i]=(S[1],S[0]); S[1]+=w[i]; break
            else:
                if y+h[i]>size: return None
                shelves.append([y,w[i],h[i]]); pos[i]=(0,y); y+=h[i]
        return pos
    lo,hi=1,2000
    for _ in range(22):
        m=(lo+hi)/2
        if tryd(m) is None: hi=m
        else: lo=m
    return lo, tryd(lo), rot
