"""Re-pose the CC0 Poly Haven rearing statue into a calm standing horse. Output: horse.npz (V metres, F), facing +X."""
import bpy, bmesh, numpy as np, scipy.sparse as sp, sys, os
from scipy.spatial import cKDTree
S=os.environ.get('WORK','/tmp/claude-0/s/095232109767/scratchpad')
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
with bpy.data.libraries.load(S+'/ph/horse_statue_01/horse_statue_01.blend') as (a,b): b.objects=['horse_statue_01']
st=b.objects[0]; sc.collection.objects.link(st); st.data.materials.clear()
_v=np.empty(len(st.data.vertices)*3,'f'); st.data.vertices.foreach_get('co',_v); _t=[tuple(p.vertices) for p in st.data.polygons]
_m=bpy.data.meshes.new('st'); _m.from_pydata((_v.reshape(-1,3)*100).tolist(),[],_t); st.modifiers.clear(); st.data=_m; bpy.context.view_layer.update(); print('statue cm',tuple(st.dimensions))
def prism(poly,y0,y1):
    n=len(poly); v=[(x,y0,z) for x,z in poly]+[(x,y1,z) for x,z in poly]
    f=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
    m=bpy.data.meshes.new('p'); m.from_pydata(v,[],f); bm=bmesh.new(); bm.from_mesh(m); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(m); bm.free()
    o=bpy.data.objects.new('p',m); sc.collection.objects.link(o); return o
def apply(o):
    dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=me
def remesh(o,vs):
    m=o.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=vs; m.adaptivity=0; apply(o)
remesh(st,0.06); print('remeshed',len(st.data.vertices))   # dense, watertight
cut=[prism([(-7,-1),(9,-1),(9,2.3),(-7,2.3)],-9,9),   # plinth
     prism([(6.42,9.6),(6.15,8.4),(6.12,7.2),(5.6,6.55),(4.35,6.3),(4.35,-1),(9,-1),(9,9.6)],-9,9), # tail
     prism([(-3,6.9),(5.2,6.9),(5.2,-1),(-3,-1)],-9,-0.05),        # fused -Y hind leg (replaced by mirror)
     prism([(-2.75,20.05),(-1.7,19.72),(-.75,19.0),(-.05,18.0),(.22,16.6),(.52,14.9),(.6,14.2),(5,14.2),(5,23),(-5.2,23),(-5.2,19.75),(-4.75,19.42),(-4.2,19.5),(-3.5,19.85)],-9,9)] # mane
for c in cut:
    m=st.modifiers.new('b','BOOLEAN'); m.operation='DIFFERENCE'; m.solver='EXACT'; m.object=c
    apply(st); print('after cut',len(st.data.vertices))
remesh(st,0.05)
me=st.data; me.calc_loop_triangles()
V=np.array([v.co for v in me.vertices]); F=np.array([p.vertices[:] for p in me.polygons]); E=np.array([e.vertices[:] for e in me.edges])
# keep the largest connected piece
A=sp.coo_matrix((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(len(V),)*2).tocsr()
n,l=sp.csgraph.connected_components(A); k=np.bincount(l).argmax(); keep=l==k; print('components',n,np.sort(np.bincount(l))[-4:])
mp=np.cumsum(keep)-1; F=mp[F[keep[F].all(1)]]; V=V[keep]; A=A[keep][:,keep]
print('verts',len(V),V.min(0),V.max(0))
def ym(x,z,s,r=.45):
    m=(np.hypot(V[:,0]-x,V[:,2]-z)<r)&((V[:,1]*s)>0.15); q=V[m,1]; return (q.min()+q.max())/2 if m.any() else s*1.6
def J(x,z,s): return np.array([x,ym(x,z,s),z])
# rest joints ------------------------------------------------------------
B={} # name:(parent,head,tail,target_dir_deg in xz, target_y_slope)
B['trunk']=(None,np.array([4.5,0,10.2]),np.array([-1.0,0,13.0]),None)
B['pelvis']=('trunk',np.array([3.6,0,10.3]),np.array([5.6,0,9.4]),None)
B['neck1']=('trunk',np.array([-.9,0,14.2]),np.array([-1.25,-.1,16.6]),146)
B['neck2']=('neck1',np.array([-1.25,-.1,16.6]),np.array([-2.35,-.7,19.0]),158)
B['head']=('neck2',np.array([-2.35,-.7,19.0]),np.array([-5.5,-1.15,17.5]),232)
for s,n,kn,fe,ho in ((-1,'L',(-5.6,13.65),(-6.85,11.55),(-6.6,10.0)),(1,'R',(-5.6,14.95),(-7.75,13.35),(-7.95,12.3))):
    el=np.array([-2.3,s*1.45,12.75]); sh=np.array([-1.6,s*1.3,13.7]); k=J(*kn,s); f=J(*fe,s); h=J(*ho,s)
    d=0 if s<0 else 3
    B['hum'+n]=('trunk',sh,el,None); B['fore'+n]=('hum'+n,el,k,269-d); B['cann'+n]=('fore'+n,k,f,270-d); B['past'+n]=('cann'+n,f,h,243-d)
hip=np.array([4.5,1.35,8.9]); sti=np.array([2.0,1.6,7.7]); hk=J(2.95,4.75,1); fe=J(-.05,3.5,1); ho=J(-.75,2.4,1)
B['fem']=('pelvis',hip,sti,None); B['tib']=('fem',sti,hk,314); B['hcan']=('tib',hk,fe,268); B['hpas']=('hcan',fe,ho,238)
names=list(B)
# weights: nearest bone (radius-normalised) then diffusion over the surface ---------------------------------
rad=dict(trunk=2.6,pelvis=2.4,neck1=1.6,neck2=1.35,head=1.0,fem=1.5,tib=.75,hcan=.42,hpas=.42)
def segd(P,a,b):
    ab=b-a; t=np.clip((P-a)@ab/(ab@ab),0,1); return np.linalg.norm(P-a-t[:,None]*ab,axis=1)
D=[]
for nme in names:
    r=rad.get(nme,1.15 if nme[:3]=='hum' else .62 if nme[:4]=='fore' else .4)
    a,b=B[nme][1],B[nme][2]; b2=b+(b-a)*.25 if nme in('head',) or 'pas' in nme else b
    d=segd(V,a,b2)/r
    if nme in('fem','tib','hcan','hpas'): d=np.where(V[:,1]<0.0,99,d)
    D.append(d)
D=np.array(D).T; lab=D.argmin(1); W=np.eye(len(names))[lab]
deg=np.asarray(A.sum(1)).ravel(); L=sp.diags(1/deg)@A
fine=np.isin(lab,[names.index(n) for n in names if n[:4] in('cann','past','hcan','hpas')])
Wf=W.copy()
for i in range(60): Wf=.5*Wf+.5*(L@Wf)
Wc=Wf.copy()
for i in range(420): Wc=.5*Wc+.5*(L@Wc)
mix=fine.astype(float)[:,None]
for i in range(150): mix=.5*mix+.5*(L@mix)
W=Wc*(1-mix)+Wf*mix; W/=W.sum(1,keepdims=True)
# pose ---------------------------------------------------------------
def Ry(deg): # rotate direction angle by +deg in the x-z plane
    a=np.radians(deg); c,s=np.cos(a),np.sin(a); return np.array([[c,0,-s],[0,1,0],[s,0,c]])
def ang(v): return np.degrees(np.arctan2(v[2],v[0]))%360
T0=30.0; Rs={};Ts={};Ss={}
for nme in names:
    p,h,t,tgt=B[nme]
    if p is None: R=Ry(T0); H=h.copy()
    else:
        H=Rs[p]@Ss[p]@(h-B[p][1])+Ts[p]
        if nme[:3]=='hum': R=Ry(T0+38)
        elif nme=='pelvis': R=Ry(T0-3)
        elif nme=='fem': R=Ry(T0+2)
        else:
            v=t-h; R=Ry((tgt-ang(v)+180)%360-180)
            # remove sideways lean
            w=R@v; want=np.array([w[0],0,w[2]]); want*=np.linalg.norm(w)/np.linalg.norm(want); want[1]=0
            if nme[:4] in('neck','head'): want=w*np.array([1,.15,1])
            a,b=w/np.linalg.norm(w),want/np.linalg.norm(want); x=np.cross(a,b); K=np.array([[0,-x[2],x[1]],[x[2],0,-x[0]],[-x[1],x[0],0]]); R=(np.eye(3)+K+K@K/(1+a@b))@R
    Rs[nme]=R; Ts[nme]=H
    d=t-h; d=d/np.linalg.norm(d); Ss[nme]=np.eye(3)+(dict(fore=.30,cann=.27).get(nme[:4],0))*np.outer(d,d)
Vn=np.zeros_like(V)
for i,nme in enumerate(names): Vn+=W[:,i:i+1]*((V-B[nme][1])@Ss[nme].T@Rs[nme].T+Ts[nme])
# keep the clean +Y half, mirror it (with a slight step), re-attach the original neck and head ----------------
def mk(V,F,name):
    m=bpy.data.meshes.new(name); m.from_pydata(V.tolist(),[],F.tolist()); o=bpy.data.objects.new(name,m); sc.collection.objects.link(o); return o
def solid(o,cut_y=False):
    bm=bmesh.new(); bm.from_mesh(o.data)
    if cut_y: bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,-.03,0),plane_no=(0,-1,0),clear_outer=True)
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
    bmesh.ops.holes_fill(bm,edges=[e for e in bm.edges if e.is_boundary],sides=0); bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4]); bm.to_mesh(o.data); bm.free()
nk=W[:,[names.index(x) for x in('neck1','neck2','head')]].sum(1)
ls=[i for i,x in enumerate(names) if x.endswith('L') and x[:3] in('hum','for','can','pas')]
badL=W[:,ls].sum(1)>.3
half=(nk<.62)&(Vn[:,1]>-.4)&~badL
A_=Vn.copy(); M_=Vn.copy()
def step(P,front,hind):
    P=P.copy(); t=np.clip((8.6-P[:,2]+Vn[:,2].min()*0)/8.0,0,1.4); f=P[:,0]<0.6
    P[:,0]+=np.where(f,front,hind)*t; return P
A_=step(A_,0.0,0.25); M_=step(M_,0.9,-1.15)*[1,-1,1]
a_=mk(A_,F[half[F].all(1)],'a'); solid(a_,True)
hm=F[half[F].all(1)]; m_=mk(M_*[1,-1,1],hm,'m'); solid(m_,True); m_.data.transform(__import__('mathutils').Matrix.Scale(-1,4,(0,1,0))); m_.data.flip_normals()
n_=mk(Vn,F[(nk>.22)[F].all(1)],'n'); solid(n_)
K_=1/.151
def cone(p,q,r0,r1,seg=24):
    """tapered capsule in posed statue space (used to rebuild forearm and shoulder muscle)"""
    p=np.array(p,float);q=np.array(q,float);d=q-p;L_=np.linalg.norm(d);d/=L_; u=np.cross(d,[0,1,.01]);u/=np.linalg.norm(u);w=np.cross(d,u)
    prof=[(-r0*np.cos(t),r0*np.sin(t)) for t in np.linspace(0,np.pi/2,6)]+[(L_+r1*np.sin(t),r1*np.cos(t)) for t in np.linspace(0,np.pi/2,6)]
    vv=[p+d*h+(u*np.cos(f)+w*np.sin(f))*max(r,1e-3) for h,r in prof for f in np.linspace(0,2*np.pi,seg,endpoint=False)]; n=len(prof)
    ff=[(i*seg+j,i*seg+(j+1)%seg,(i+1)*seg+(j+1)%seg,(i+1)*seg+j) for i in range(n-1) for j in range(seg)]+[tuple(range(seg-1,-1,-1)),tuple(range((n-1)*seg,n*seg))]
    o=mk(np.array(vv),np.array([f for f in ff if len(f)==4]),'c'); solid(o)
    bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(o.data);bm.free(); return o
el=Ts['foreR']; kn=Ts['cannR']; sh=Ts['humR']
c=prism([(el[0]-1.0,el[2]-.9),(sh[0]-.95,sh[2]+.75),(sh[0]-6,sh[2]+.75),(sh[0]-6,el[2]-2.2),(el[0]-1.0,el[2]-2.2)],-9,9)
for o in(a_,m_):
    remesh(o,.055); m=o.modifiers.new('b','BOOLEAN'); m.operation='DIFFERENCE'; m.solver='EXACT'; m.object=c; apply(o)
extra=[]
for sgn,fr in((1,0.),(-1,.9)):
    k=kn.copy(); k[0]+=fr*(8.6-k[2])/8*1.0; k[1]=abs(kn[1])*sgn; e_=np.array([el[0]+.05+fr*.0,sgn*1.38,el[2]+.15]); s_=np.array([sh[0]+.25,sgn*1.2,sh[2]+.5]); mid=e_*.45+k*.55
    extra+=[cone(s_,e_,1.05,.84),cone(e_+[.12,0,0],mid+[.05,0,0],.82,.56),cone(mid,k+[0,0,.35],.54,.40)]
extra.append(cone([sh[0]+.35,0,sh[2]+.3],[el[0]+.35,0,el[2]-.1],1.45,1.15))
bpy.ops.object.select_all(action='DESELECT')
for o in[a_,m_,n_]+extra: o.select_set(True)
bpy.context.view_layer.objects.active=a_; bpy.ops.object.join(); body=a_
remesh(body,0.055)
# remove the skin ledge left between the re-posed forelegs, then relax locally
P=np.array([v.co for v in body.data.vertices]); el=Ts['foreR']; kn=Ts['cannR']; ch=Ts['humR']
print('elbow',el,'knee',kn,'shoulder',ch,'hip',Ts['fem'],'hock',Ts['hcan'])
vg=body.vertex_groups.new(name='relax')
seam=Vn[(nk>.2)&(nk<.64)]
dd,_=cKDTree(seam[::4]).query(P); w=np.exp(-(dd/.55)**2)*.95
d=np.hypot((P[:,0]-el[0])/2.3,(P[:,2]-(el[2]+.1))/2.6); w=np.maximum(w,np.clip(1.5-1.5*d,0,1))
w=np.maximum(w,np.exp(-(P[:,1]/.35)**2)*.6*(P[:,0]>Ts['neck1'][0]))
for i in np.nonzero(w>.02)[0]: vg.add([int(i)],float(w[i]),'REPLACE')
m=body.modifiers.new('s1','SMOOTH'); m.factor=.7; m.iterations=140; m.vertex_group='relax'
m=body.modifiers.new('s2','SMOOTH'); m.factor=.5; m.iterations=6; apply(body)
V=np.array([v.co for v in body.data.vertices]); F=np.array([p.vertices[:] for p in body.data.polygons])
V=V*[-1,-1,1]*0.151; V[:,2]-=np.percentile(V[:,2],.05); V[:,0]-=(V[:,0].min()+V[:,0].max())/2
J_={k:((Ts[k]*[-1,-1,1]*0.151)).tolist() for k in Ts}
print('horse',len(V),V.min(0),V.max(0)); np.savez(S+'/horse.npz',V=V,F=F)
