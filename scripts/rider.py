"""Knight + horse asset. Reads horse.npz / body.npz, writes rider.blend (collection 'HorseRider', facing +X, feet on z=0)."""
import bpy, bmesh, numpy as np, math, os, sys, scipy.sparse as sp
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree
S=os.path.realpath(os.environ.get('WORK','work')); rng=np.random.default_rng(3)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
col=bpy.data.collections.new('HorseRider'); sc.collection.children.link(col)
def mesh(name,V,F,mat=None,smooth=True):
    m=bpy.data.meshes.new(name); m.from_pydata(np.asarray(V,float).tolist(),[],[tuple(int(i) for i in f) for f in F]); m.update()
    if smooth: m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
    o=bpy.data.objects.new(name,m); col.objects.link(o)
    if mat: m.materials.append(mat)
    return o
def bake(o):
    dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=me; return o
# ---- materials --------------------------------------------------------------------------------------------
def pbsdf(name,color,rough,metal=0,sheen=0,noise=None,bump=0,scale=20,spec=.5):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; p=nt.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value=(*color,1); p.inputs['Roughness'].default_value=rough; p.inputs['Metallic'].default_value=metal; p.inputs['Specular IOR Level'].default_value=spec
    if sheen: p.inputs['Sheen Weight'].default_value=sheen; p.inputs['Sheen Roughness'].default_value=.45
    tc=nt.nodes.new('ShaderNodeTexCoord'); n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=8; nt.links.new(tc.outputs['Object'],n.inputs['Vector'])
    if noise:
        r=nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.35; r.color_ramp.elements[1].position=.68; r.color_ramp.elements[0].color=(*color,1); r.color_ramp.elements[1].color=(*noise,1)
        nt.links.new(n.outputs['Fac'],r.inputs['Fac']); nt.links.new(r.outputs['Color'],p.inputs['Base Color'])
        mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value=max(rough-.12,.05); mr.inputs['To Max'].default_value=min(rough+.2,1); nt.links.new(n.outputs['Fac'],mr.inputs['Value']); nt.links.new(mr.outputs['Result'],p.inputs['Roughness'])
    if bump:
        b=nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value=bump; b.inputs['Distance'].default_value=.004; nt.links.new(n.outputs['Fac'],b.inputs['Height']); nt.links.new(b.outputs['Normal'],p.inputs['Normal'])
    return m
COAT=pbsdf('HorseCoat',(.016,.010,.007),.42,0,.25,(.040,.022,.013),.12,14); HOOF=pbsdf('Hoof',(.03,.024,.02),.5)
STEEL=pbsdf('Steel',(.26,.27,.285),.30,1,0,(.17,.165,.16),.10,17); GOLD=pbsdf('AgedBrass',(.42,.27,.10),.38,1,0,(.16,.09,.04),.2,30)
LEATHER=pbsdf('Leather',(.030,.016,.009),.5,0,0,(.065,.034,.018),.5,45); MAIL=pbsdf('Mail',(.10,.10,.105),.42,1,0,(.05,.05,.05),1.0,420)
def fabric(name,c1,c2):
    m=pbsdf(name,c1,.88,0,.5,c2,.35,7); nt=m.node_tree; w=nt.nodes.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value=260; w.inputs['Distortion'].default_value=1.5
    b=[n for n in nt.nodes if n.type=='BUMP'][0]; b2=nt.nodes.new('ShaderNodeBump'); b2.inputs['Strength'].default_value=.25; b2.inputs['Distance'].default_value=.0015
    tc=[n for n in nt.nodes if n.type=='TEX_COORD'][0]; nt.links.new(tc.outputs['Object'],w.inputs['Vector']); nt.links.new(w.outputs['Fac'],b2.inputs['Height']); nt.links.new(b.outputs['Normal'],b2.inputs['Normal'])
    p=nt.nodes['Principled BSDF']; nt.links.new(b2.outputs['Normal'],p.inputs['Normal'])
    tr=nt.nodes.new('ShaderNodeBsdfTranslucent'); tr.inputs['Color'].default_value=(*[c*1.6 for c in c2],1); mx=nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value=.12; out=nt.nodes['Material Output']
    nt.links.new(p.outputs[0],mx.inputs[1]); nt.links.new(tr.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],out.inputs['Surface']); return m
CLOAK=fabric('CloakWool',(.040,.012,.010),(.085,.024,.018)); CLOTH=fabric('SaddleCloth',(.022,.026,.034),(.05,.055,.066))
def hairmat(name,mel,rough=.3):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); o=nt.nodes.new('ShaderNodeOutputMaterial'); h=nt.nodes.new('ShaderNodeBsdfHairPrincipled'); h.parametrization='MELANIN'
    h.inputs['Melanin'].default_value=mel; h.inputs['Melanin Redness'].default_value=.6; h.inputs['Roughness'].default_value=rough; h.inputs['Random Roughness'].default_value=.3; h.inputs['Random Color'].default_value=.3; nt.links.new(h.outputs[0],o.inputs['Surface']); return m
MANE=hairmat('ManeHair',.93); FUR=hairmat('CoatHair',.86,.38)
def strands(name,P,rad,mat):
    """P: (N,K,3) strand points"""
    N,K,_=P.shape; c=bpy.data.hair_curves.new(name); c.add_curves([K]*N); c.points.foreach_set('position',P.reshape(-1).astype('f'))
    c.points.foreach_set('radius',(np.tile(np.linspace(1,.25,K),N)*np.repeat(rad if np.ndim(rad) else np.full(N,rad),K)).astype('f')); c.materials.append(mat); o=bpy.data.objects.new(name,c); col.objects.link(o); return o
# ---- horse -------------------------------------------------------------------------------------------------
z=np.load(S+'/horse.npz'); HV,HF=z['V'].copy(),z['F']; horse=mesh('Horse',HV,HF,COAT); horse.data.materials.append(HOOF)
fc=HV[HF].mean(1); horse.data.polygons.foreach_set('material_index',(fc[:,2]<.085).astype(int))
bvh=BVHTree.FromPolygons(HV.tolist(),HF.tolist()); kd=cKDTree(HV)
def near(p): h=bvh.find_nearest(Vector(p)); return np.array(h[0]),np.array(h[1])
def top(x,y=0.,z0=3.):
    h=bvh.ray_cast(Vector((x,y,z0)),Vector((0,0,-1))); return None if h[0] is None else np.array(h[0])
def side(x,z,s):
    h=bvh.ray_cast(Vector((x,s*1.5,z)),Vector((0,-s,0))); return None if h[0] is None else np.array(h[0])
def midy(x):                                              # centre of the topline at x
    m=np.abs(HV[:,0]-x)<.02; q=HV[m]; t=q[q[:,2]>q[:,2].max()-.02]; return t[:,1].mean(),t[:,2].max()
print('topline',[(round(x,2),*[round(float(v),2) for v in midy(x)]) for x in np.arange(-1.2,1.21,.2)])
# ears: cupped leaf shells, rolled at the base, opening forward and outward, tips curving in
def ear(base,d,side_,L=.205):
    d=np.array(d,float); d/=np.linalg.norm(d); o=np.array([.80,side_*.60,.05]); o-=o@d*d; o/=np.linalg.norm(o); s=np.cross(d,o); inw=np.array([.25,-side_*1.,0]); n,m=26,22; V=[];F=[]; H=[]
    for i in range(n+1):
        t=i/n; w=np.interp(t,[0,.12,.38,.62,.82,.94,1],[.026,.034,.0475,.043,.026,.011,.001]); A=np.interp(t,[0,.2,.5,1],[2.75,2.35,1.75,1.45]); dp=np.interp(t,[0,.3,1],[1.,.92,.70])
        c=base+d*L*t+inw*.024*t**2.6-o*.010*np.sin(np.pi*t)
        for j in range(m):
            a=np.pi+A*(2*j/(m-1)-1); u=o*np.cos(a)*dp+s*np.sin(a); q=c+u*w; V.append(q)
            if .04<t<.97:
                for _ in range(5): h=q+d*rng.uniform(-.004,.004)+s*rng.uniform(-.003,.003); g=u*.35+d*1.+rng.normal(0,.16,3); H.append([h,h+g*.006,h+g*.012+d*.002])
            if j in(0,1,m-2,m-1) and .06<t<.9:
                for _ in range(7): h=q+d*rng.uniform(-.004,.004); g=(c-q)*9+d*.8+o*.35+rng.normal(0,.22,3); g/=np.linalg.norm(g); lh=rng.uniform(.010,.024); H.append([h,h+g*lh*.5,h+g*lh+d*lh*.15])
    for i in range(n):
        for j in range(m-1): F.append((i*m+j,i*m+j+1,(i+1)*m+j+1,(i+1)*m+j))
    e=mesh('Ear',V,F,COAT); mf=e.modifiers.new('sb','SUBSURF'); mf.levels=1; mf=e.modifiers.new('so','SOLIDIFY'); mf.thickness=.005; mf.offset=0; bake(e)
    strands('EarHair',np.array(H),.00032,FUR); return e
hx=.90; hy,hz=midy(hx)
for s in(-1,1): ear(np.array([hx-.01,hy+s*.058,hz-.040]),(.16,s*.20,1),s)
# coat fuzz -------------------------------------------------------------------------------------------
def surf(n,zmin=.1):
    A,B,C=HV[HF[:,0]],HV[HF[:,1]],HV[HF[:,2]]; N=np.cross(B-A,C-A); ar=np.linalg.norm(N,axis=1)+1e-20; i=rng.choice(len(HF),n,p=ar/ar.sum()); u=np.sqrt(rng.random(n))[:,None]; w=rng.random(n)[:,None]
    P=(1-u)*A[i]+u*(1-w)*B[i]+u*w*C[i]; k=P[:,2]>zmin; return P[k],(N/ar[:,None])[i][k]
P,N=surf(170000); fl=np.array([-1,0,-.75])+rng.normal(0,.18,(len(P),3)); fl-=(fl*N).sum(1)[:,None]*N; fl/=np.linalg.norm(fl,axis=1)[:,None]; L=(rng.uniform(.007,.014,len(P))*np.where(P[:,2]<.35,2.2,1))[:,None]
strands('CoatHair',np.stack([P-N*.001,P+fl*L*.5+N*L*.28,P+fl*L+N*L*.30],1),.00028,FUR)
# mane -------------------------------------------------------------------------------------------------
xs=np.linspace(.02,.93,90); cr=np.array([[x,*midy(x)] for x in xs]); cr[:,1]=np.convolve(np.pad(cr[:,1],6,'edge'),np.ones(13)/13,'valid'); cr[:,2]=np.convolve(np.pad(cr[:,2],3,'edge'),np.ones(7)/7,'valid')
def mane(n,K=14):
    u=rng.random(n); idx=u*(len(cr)-1); i0=idx.astype(int).clip(0,len(cr)-2); f=(idx-i0)[:,None]; R=cr[i0]*(1-f)+cr[i0+1]*f
    s=np.where(rng.random(n)<.80,-1.,1.); clump=np.floor(u*60)/60; cl=np.sin(clump*911.)*.5+.5; L=(.17+.13*np.sin(np.pi*(.15+.8*u)))*(.7+.45*cl)*rng.uniform(.75,1.08,n)
    out=np.zeros((n,K,3)); p=R+np.c_[rng.normal(0,.004,n),rng.normal(0,.010,n),np.full(n,-.006)]; d=np.c_[rng.normal(0,.10,n)-.12,s*rng.uniform(.35,.8,n),rng.uniform(.5,1.,n)]; d/=np.linalg.norm(d,axis=1)[:,None]
    for k in range(K):
        out[:,k]=p; st=(L/(K-1))[:,None]; g=np.c_[-.10+.14*np.sin(clump*300+k*.35),s*.02,np.full(n,-1.)]; d=d+g*.42+rng.normal(0,.035,(n,3)); d/=np.linalg.norm(d,axis=1)[:,None]; p=p+d*st
        q,ii=kd.query(p); 
        nr=(p-HV[ii]); h=horse_n[ii]; dep=(nr*h).sum(1); push=np.where(dep<.010+.012*k/K,.010+.012*k/K-dep,0)*(q<.09); p=p+h*push[:,None]
    return out
horse_n=np.empty(len(HV)*3,'f'); horse.data.vertices.foreach_get('normal',horse_n); horse_n=horse_n.reshape(-1,3)
strands('Mane',mane(9000),.00042,MANE)
# forelock
n=700; b=np.array([hx+.03,hy,hz-.005]); p=b+rng.normal(0,1,(n,3))*[.02,.022,.004]; d=np.c_[np.full(n,.8),rng.normal(0,.25,n),rng.uniform(0,.5,n)]; Q=np.zeros((n,9,3)); L=rng.uniform(.14,.25,n)[:,None]/8
for k in range(9):
    Q[:,k]=p; d=d/np.linalg.norm(d,axis=1)[:,None]; p=p+d*L; d=d+[0,0,-.55]+rng.normal(0,.05,(n,3)); q,ii=kd.query(p); dep=((p-HV[ii])*horse_n[ii]).sum(1); p=p+horse_n[ii]*np.where(dep<.008,.008-dep,0)[:,None]
strands('Forelock',Q,.0004,MANE)
# tail
tx=HV[:,0].min(); m=(HV[:,0]<tx+.16)&(np.abs(HV[:,1])<.05); dock=HV[m][HV[m][:,2].argmax()]; dock=np.array([dock[0]-.0,0,dock[2]-.04]); print('dock',dock)
n=7000; K=18; th=rng.uniform(0,2*np.pi,n); r=np.sqrt(rng.random(n))*.030; cl=rng.integers(0,70,n); cd=rng.normal(0,1,(70,3)); start=rng.random(n)**1.6*.26; p=dock+np.c_[-start*.75,r*np.cos(th),r*np.sin(th)-start*.55]; Q=np.zeros((n,K,3)); L=rng.uniform(.75,1.12,n)*(1-.25*start); d=np.c_[-np.ones(n)*.85,np.cos(th)*.12,-.2+np.sin(th)*.1]
for k in range(K):
    Q[:,k]=p; d=d/np.linalg.norm(d,axis=1)[:,None]; p=p+d*(L/(K-1))[:,None]; t=k/K; d=d+np.c_[-.02-.16*t*np.ones(n)+.05*cd[cl,0]*t,.07*cd[cl,1]*t,-.46*np.ones(n)]+rng.normal(0,.03,(n,3))
    q,ii=kd.query(p); dep=((p-HV[ii])*horse_n[ii]).sum(1); p=p+horse_n[ii]*np.where((dep<.02)&(q<.08),.02-dep,0)[:,None]
strands('Tail',Q,.0005,MANE)
# ---- straps fitted to the horse surface -----------------------------------------------------------------
def ribbon(name,pts,w,th,mat,off=.006,closed=False,n=90,fit=True):
    pts=np.array(pts,float); 
    if closed: pts=np.r_[pts,pts[:1]]
    t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]; from scipy.interpolate import CubicSpline
    C=CubicSpline(t,pts,bc_type='periodic' if closed else 'natural')(np.linspace(0,t[-1],n)); Nn=np.zeros_like(C)
    for i in range(n):
        q,nn=near(C[i]); 
        if fit: C[i]=q+nn*off
        Nn[i]=nn
    for _ in range(3): C[1:-1]=.5*C[1:-1]+.25*(C[:-2]+C[2:]); Nn[1:-1]=.5*Nn[1:-1]+.25*(Nn[:-2]+Nn[2:])
    T=np.gradient(C,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; Nn-=(Nn*T).sum(1)[:,None]*T; Nn/=np.linalg.norm(Nn,axis=1)[:,None]; S_=np.cross(T,Nn); V=[]
    for i in range(n):
        for a,b in((-1,0),(-.8,1),(.8,1),(1,0)): V.append(C[i]+S_[i]*w/2*a+Nn[i]*th*b)
    F=[(i*4+j,i*4+j+1,i*4+j+5,i*4+j+4) for i in range(n-1) for j in range(3)]; return mesh(name,V,F,mat)
def on(x,z,s): 
    q=side(x,z,s); return q if q is not None else near((x,s*.3,z))[0]
sx=-.20; sz=midy(sx)[1]                                                        # saddle position
# saddle cloth: grid draped over the back
nu,nv=60,70; V=[];F=[]
for i in range(nu):
    x=sx-.34+.66*i/(nu-1)
    for j in range(nv):
        v=2*j/(nv-1)-1; a=v*1.0; drop=.62+.05*np.cos((x-sx)*9); s=np.sign(v) or 1
        zt=midy(x)[1]; zz=zt-abs(v)**1.25*drop
        if abs(v)<.32: q=top(x,v*.55); q=q if q is not None else np.array([x,v*.5,zt]); q=q+[0,0,.014]
        else: 
            q=side(x,zz,s); q=(q if q is not None else np.array([x,s*.33,zz]))+[0,s*(.014+.012*max(abs(v)-.7,0)*(1+np.sin(x*38))),0]
        V.append(q)
V=np.array(V).reshape(nu,nv,3)
for _ in range(6): V[1:-1,1:-1]=.4*V[1:-1,1:-1]+.15*(V[:-2,1:-1]+V[2:,1:-1]+V[1:-1,:-2]+V[1:-1,2:])
F=[(i*nv+j,(i+1)*nv+j,(i+1)*nv+j+1,i*nv+j+1) for i in range(nu-1) for j in range(nv-1)]; o=mesh('SaddleCloth',V.reshape(-1,3),F,CLOTH); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.008; m.offset=1; bake(o)
E_=[V[0,j] for j in range(nv)]+[V[i,-1] for i in range(nu)]+[V[-1,j] for j in range(nv-1,-1,-1)]+[V[i,0] for i in range(nu-1,-1,-1)]
ribbon('ClothTrim',E_[::4],.035,.006,GOLD,off=.022,closed=True,n=260)
# saddle: deep medieval seat with high pommel and cantle
nu,nv=40,36; V=[]
for i in range(nu):
    u=i/(nu-1); x=sx-.27+.52*u; pr=.03+.20*np.exp(-((u-.02)/.13)**2)+.17*np.exp(-((u-1.0)/.11)**2)
    for j in range(nv):
        v=2*j/(nv-1)-1; w=.20+.05*np.cos(np.pi*(u-.1)); y=np.sin(v*1.25)*w*1.05; zt=midy(x)[1]; V.append([x+(-.06 if u<.3 else .03 if u>.8 else 0)*pr*4*(1-abs(v)),y,zt+.035+pr*np.cos(v*1.35)**.7-abs(v)**2.2*.26])
F=[(i*nv+j,(i+1)*nv+j,(i+1)*nv+j+1,i*nv+j+1) for i in range(nu-1) for j in range(nv-1)]; o=mesh('Saddle',V,F,LEATHER); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.035; m=o.modifiers.new('b','SUBSURF'); m.levels=1; bake(o)
g=[on(sx+.12,zz,-1) for zz in(1.55,1.35,1.18)]; bot=bvh.ray_cast(Vector((sx+.12,0,.3)),Vector((0,0,1)))[0]
ribbon('Girth',[near((sx+.12,-.3,1.6))[0]]+[near((sx+.12,-.36,1.35))[0],near((sx+.12,-.25,1.1))[0],np.array(bot),near((sx+.12,.25,1.1))[0],near((sx+.12,.36,1.35))[0],near((sx+.12,.3,1.6))[0]],.07,.007,LEATHER,off=.026)
cz=1.42; fx=HV[(np.abs(HV[:,2]-cz)<.03)&(np.abs(HV[:,1])<.1)][:,0].max()
ribbon('BreastCollar',[near((sx+.24,-.33,1.52))[0],near((.18,-.33,1.46))[0],near((fx-.03,-.17,cz))[0],near((fx,0,cz-.02))[0],near((fx-.03,.17,cz))[0],near((.18,.33,1.46))[0],near((sx+.24,.33,1.52))[0]],.075,.009,LEATHER,off=.012,n=140)
for k in range(-5,6):                                                         # brass bosses on the collar
    q,nn=near((fx-.03-abs(k)*.045,k*.058,cz+.004*abs(k))); bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=14,v_segments=8,radius=.017); M=bpy.data.meshes.new('Boss'); bm.to_mesh(M); bm.free(); M.materials.append(GOLD); o=bpy.data.objects.new('Boss',M); o.location=Vector(q+nn*.022); col.objects.link(o)
ribbon('Crupper',[near((sx-.3,-.02,2))[0],near((-.8,-.03,2))[0],near((dock[0]+.12,-.02,2))[0]],.035,.007,LEATHER,off=.01)
for s in(-1,1): ribbon('Breeching',[near((sx-.34,s*.4,1.5))[0],near((-.85,s*.4,1.38))[0],near((-1.12,s*.25,1.30))[0],near((-1.23,0.0,1.28))[0]],.045,.008,LEATHER,off=.010)
# bridle: find head frame from the vertices
head=HV[HV[:,0]>.86]; muz=head[head[:,2]<head[:,2].min()+.05].mean(0); poll=np.array([hx,hy,hz]); ax=muz-poll; Lh=np.linalg.norm(ax); ax/=Lh; lat=np.array([0,1,0])-ax[1]*ax; lat/=np.linalg.norm(lat); dor=np.cross(lat,ax); dor*=np.sign(dor[0]+1e-9); print('head',poll,muz)
def ring(t,tilt=0): # loop round the head at fraction t
    c=poll+ax*Lh*t-dor*.05; q=HV[np.abs((HV-c)@ax)<.02]; q=q[np.linalg.norm(q-c,axis=1)<.15]; c=q.mean(0); return [near(c+(lat*np.cos(a)+dor*np.sin(a))*.13+ax*tilt*np.sin(a))[0] for a in np.linspace(0,2*np.pi,13)[:-1]],c
R1,c1=ring(.66); ribbon('Noseband',R1,.028,.006,LEATHER,closed=True); c2=poll+ax*Lh*.20-dor*.05
ribbon('Browband',[near(c2+q_)[0] for q_ in(lat*.3,dor*.25+lat*.16,dor*.3,dor*.25-lat*.16,-lat*.3)],.026,.006,LEATHER,n=60); ribbon('Crownpiece',[near(c2+lat*.3)[0],near(poll-ax*.045+lat*.14)[0],near(poll-ax*.06-ax*.2)[0],near(poll-ax*.045-lat*.14)[0],near(c2-lat*.3)[0]],.026,.006,LEATHER,n=60)
bit={}
for s in(-1,1):
    ck=[near(c2+lat*s*.3)[0],near(c1*.5+c2*.5+lat*s*.3)[0],near(c1+lat*s*.3)[0],near(poll+ax*Lh*.80+lat*s*.25)[0]]; ribbon('Cheek',ck,.022,.006,LEATHER); bit[s]=ck[-1]
    bpy.ops.mesh.primitive_torus_add(major_radius=.034,minor_radius=.005,location=ck[-1]+lat*s*.012,rotation=(math.pi/2,0,.2)); o=bpy.context.object; o.name='BitRing'; o.data.materials.append(STEEL); [c.objects.unlink(o) for c in o.users_collection]; col.objects.link(o)
# ---- rider body ------------------------------------------------------------------------------------------
z=np.load(S+'/body.npz'); BV,BF=z['V'],z['F']; BV=np.c_[-BV[:,1],BV[:,0],BV[:,2]]*1.17; k106=1.17
g=lambda x,y,z_:np.array([-y,x,z_])*k106
J={'pelvis':(None,g(0,.01,.92),g(0,.02,1.05)),'spine':('pelvis',g(0,.02,1.05),g(0,.02,1.36)),'head':('spine',g(0,.03,1.44),g(0,-.03,1.62))}
for s,n in((1,'L'),(-1,'R')):
    J['th'+n]=('pelvis',g(s*.095,0,.86),g(s*.135,0,.46)); J['sh'+n]=('th'+n,g(s*.135,0,.46),g(s*.175,.06,.09)); J['ft'+n]=('sh'+n,g(s*.175,.06,.09),g(s*.23,-.1,.02))
    J['ua'+n]=('spine',g(s*.19,.04,1.34),g(s*.285,.06,1.09)); J['fa'+n]=('ua'+n,g(s*.285,.06,1.09),g(s*.375,-.04,.87)); J['ha'+n]=('fa'+n,g(s*.375,-.04,.87),g(s*.42,-.10,.76))
nm=list(J); rad={'pelvis':1.5,'spine':1.7,'head':1.2,'th':1.1,'sh':.75,'ft':.6,'ua':.65,'fa':.5,'ha':.5}
def segd(P,a,b): ab=b-a; t=np.clip((P-a)@ab/(ab@ab),0,1); return np.linalg.norm(P-a-t[:,None]*ab,axis=1)
D=np.array([segd(BV,J[n][1],J[n][2])/rad.get(n,rad.get(n[:2])) for n in nm]).T
for i,n in enumerate(nm):
    if n[-1] in 'LR' and len(n)==3: D[:,i]=np.where(BV[:,1]*(1 if n[-1]=='L' else -1)<0,9,D[:,i])
W=np.eye(len(nm))[D.argmin(1)]; E=np.r_[BF[:,[0,1]],BF[:,[1,2]],BF[:,[2,0]]]; A=sp.coo_matrix((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(len(BV),)*2).tocsr(); A.data[:]=1; Lp=sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A
lab=np.array(nm)[W.argmax(1)]
for i in range(9): W=.5*W+.5*(Lp@W)
seat=np.array([sx-.03,0,sz+.115]); tg={'pelvis':(.06,0,1),'spine':(.10,0,1),'head':(.32,.10,1)}
for s,n in((1,'L'),(-1,'R')): tg['th'+n]=(.50,s*.62,-.66); tg['sh'+n]=(-.10,s*.02,-1); tg['ft'+n]=(1,s*.25,-.02); tg['ua'+n]=(.20,s*.30,-1); tg['fa'+n]=(1,-s*.36,-.10); tg['ha'+n]=(1,-s*.1,-.35)
def rot(a,b): a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); x=np.cross(a,b); K=np.array([[0,-x[2],x[1]],[x[2],0,-x[0]],[-x[1],x[0],0]]); return np.eye(3)+K+K@K/(1+a@b)
Rr={};Tt={}
for n in nm:
    p,h,t=J[n]; Tt[n]=seat if p is None else Rr[p]@(h-J[p][1])+Tt[p]; base=np.eye(3) if p is None else Rr[p]; Rr[n]=rot(base@(t-h),np.array(tg[n],float))@base
PV=sum(W[:,i:i+1]*((BV-J[n][1])@Rr[n].T+Tt[n]) for i,n in enumerate(nm)); print('hands',Tt['haL'],Tt['haR'],'foot',Tt['ftL'],'shoulder',Tt['uaL'],'head',Tt['head'])
body=mesh('RiderBody',PV,BF[(BV[BF][:,:,2].min(1)/k106<1.445)],MAIL); bn=np.empty(len(PV)*3,'f'); 
_t=bpy.data.meshes.new('t'); _t.from_pydata(PV.tolist(),[],BF.tolist()); _t.update(); _t.vertices.foreach_get('normal',bn); bn=bn.reshape(-1,3)
RK=1.13
def scl(o,c):
    c=np.array(c); M=Matrix.Translation(Vector(c))@Matrix.Scale(RK,4)@Matrix.Translation(Vector(-c)); o.data.transform(M); return o
def plate(name,sel,off,th=.003,mat=STEEL,vox=None,smooth=12):
    """armour plate = smoothed offset shell of a body region"""
    f=BF[sel[BF].all(1)]; u,inv=np.unique(f,return_inverse=True); o=mesh(name,PV[u]+bn[u]*off,inv.reshape(-1,3),mat); m=o.modifiers.new('sm','SMOOTH'); m.iterations=smooth; m.factor=.5; m=o.modifiers.new('sd','SUBSURF'); m.levels=1; m=o.modifiers.new('d','DISPLACE'); m.strength=off*.45; m.mid_level=0
    m=o.modifiers.new('s','SOLIDIFY'); m.thickness=th; m.offset=1; m.use_rim=True; m=o.modifiers.new('b','BEVEL'); m.width=.0012; m.segments=2; m.angle_limit=.9; return bake(o)
def frac(n): a,b=J[n][1],J[n][2]; return (BV-a)@(b-a)/((b-a)@(b-a))
for n in 'LR':
    t=frac('sh'+n); plate('Greave',(lab=='sh'+n)&(t>.10)&(t<.97),.014); t=frac('th'+n); plate('Cuisse',(lab=='th'+n)&(t>.18)&(t<.90),.016)
    k=np.linalg.norm(BV-J['sh'+n][1],axis=1)<.085*k106; plate('Poleyn',k,.026,smooth=6); plate('Sabaton',(lab=='ft'+n)|((lab=='sh'+n)&(frac('sh'+n)>.9)),.012,smooth=25)
    t=frac('fa'+n); plate('Vambrace',(lab=='fa'+n)&(t>.12)&(t<.96),.012); t=frac('ua'+n); plate('Rerebrace',(lab=='ua'+n)&(t>.38)&(t<.92),.013)
    k=np.linalg.norm(BV-J['fa'+n][1],axis=1)<.068*k106; plate('Couter',k,.020,smooth=6); plate('Gauntlet',lab=='ha'+n,.007,.002,LEATHER,smooth=2)
    # layered pauldron
    c=Tt['ua'+n]; s=1 if n=='L' else -1; up=np.array([.05,s*.55,.83]); up/=np.linalg.norm(up); a1=np.array([1.,0,0]); a1-=a1@up*up; a1/=np.linalg.norm(a1); a2=np.cross(up,a1)
    for q in range(4):
        r=.112+.006*(3-q); V=[];cc=c+np.array([-.005,s*(.004+.016*q),-.012-.036*q])
        for i in range(9):
            ph=np.radians(.4+ (70 if q==0 else 47)*i/8+(0 if q==0 else 38)); V+= [cc+(up*np.cos(ph)+(a1*np.cos(b)+a2*np.sin(b)*1.0)*np.sin(ph))*r for b in np.linspace(-np.pi,np.pi,33)[:-1]]
        F=[(i*32+j,(i+1)*32+j,(i+1)*32+(j+1)%32,i*32+(j+1)%32) for i in range(8) for j in range(32)]; o=scl(mesh('Pauldron',V,F,STEEL),c); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.004; m.offset=1; m=o.modifiers.new('b','SUBSURF'); m.levels=1; bake(o)
zr=BV[:,2]/k106
plate('Cuirass',np.isin(lab,['spine','pelvis','uaL','uaR'])&(zr>.99)&(zr<1.40)&(np.abs(BV[:,1])<.185*k106),.020,smooth=30); plate('Fauld',np.isin(lab,['spine','pelvis','thL','thR'])&(zr>.80)&(zr<1.02),.030,smooth=30)
plate('Gorget',(zr>1.355)&(zr<1.435)&(np.abs(BV[:,1])<.10),.018,smooth=15)
# helmet: pointed bascinet with visor slit and brass crest
hc=PV[(zr>1.56)&(np.abs(BV[:,1])<.05)].mean(0); hd=Rr['head']@np.array([0,0,1.]); hf=Rr['head']@np.array([1.,0,0]); hl=np.cross(hd,hf); hc=Tt['head']+hd*.150+hf*.020
pr=[(.110,-.135),(.112,-.11),(.106,-.07),(.107,-.02),(.110,.03),(.107,.075),(.094,.115),(.070,.148),(.040,.172),(.014,.192),(.004,.212)]; n=48; V=[]
for r,h in pr:
    for a in np.linspace(0,2*np.pi,n,endpoint=False):
        q=.86+.14*np.cos(a)**2; snout=max(np.cos(a),0)**5*np.exp(-((h+.035)/.055)**2)*.050; V.append(hc+hd*h+hf*(np.cos(a)*r*1.13+snout-.010*(h>.1)*(h*9))+hl*np.sin(a)*r*q)
F=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(pr)-1) for j in range(n)]; o=scl(mesh('Helmet',V,F,STEEL),hc); m=o.modifiers.new('b','SUBSURF'); m.levels=2; m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.004; helm=bake(o)
def band(h,r,w,mat,a0=-np.pi,a1=np.pi,lift=.004,name='HelmBand',N=60,dark=False):
    V=[]
    for a in np.linspace(a0,a1,N):
        q=.86+.14*np.cos(a)**2; sn=max(np.cos(a),0)**5*np.exp(-((h+.035)/.055)**2)*.050
        for dz,l in((-w/2,0),(-w/2,lift),(w/2,lift),(w/2,0)): V.append(hc+hd*(h+dz)+hf*(np.cos(a)*(r+l)*1.13+sn)+hl*np.sin(a)*(r+l)*q)
    F=[(i*4+j,i*4+j+1,i*4+j+5,i*4+j+4) for i in range(N-1) for j in range(3)]; return scl(mesh(name,V,F,mat),hc)
DARK=pbsdf('Void',(.002,.002,.002),.9); band(.052,.109,.016,GOLD); band(-.118,.112,.018,GOLD)
# eye slit and breathing holes: dark shapes laid flush on the visor by casting rays at the finished helmet
hb=BVHTree.FromPolygons([v.co.copy() for v in helm.data.vertices],[tuple(f.vertices) for f in helm.data.polygons])
def onhelm(a_,h_):
    d=hf*np.cos(a_)+hl*np.sin(a_); q,nn,_,_=hb.ray_cast(Vector(hc+hd*h_*RK+d*.4),Vector(-d)); nn=np.array(nn); return np.array(q)+nn*np.sign(nn@d)*.0006
_a=np.linspace(-1.0,1.0,81); _w=.0062*np.minimum(1,((1-np.abs(_a))/.05).clip(.15))**.5     # eye slit with rounded ends
mesh('EyeSlit',[onhelm(a_,.026+j*w_) for a_,w_ in zip(_a,_w) for j in(-1,0,1)],[(i*3+j,i*3+j+1,i*3+j+4,i*3+j+3) for i in range(80) for j in(0,1)],DARK)
def slot(h,a,wa=.055,wh=.0042,k=14):
    V=[onhelm(a,h)]+[onhelm(a+wa/2*np.cos(t),h+wh/2*np.sin(t)) for t in np.linspace(0,2*np.pi,k,endpoint=False)]
    mesh('Breath',V,[(0,i+1,(i+1)%k+1) for i in range(k)],DARK)
for h_ in(-.026,-.042,-.058):
    for a_ in(.30,.42,.54,.66): slot(h_,a_); slot(h_,-a_)
V=[];N=60                                                                    # comb crest following the skull profile
_h=np.array([h for r_,h in pr if h>=.05]+[.212]); _r=np.array([r_ for r_,h in pr if h>=.05]+[0.]); _t=np.linspace(0,1,len(_h)); _pts=[(np.interp(t_,_t,_r)*1.13-.010*(np.interp(t_,_t,_h)>.1)*np.interp(t_,_t,_h)*9,np.interp(t_,_t,_h)) for t_ in np.linspace(0,1,30)]+[(-np.interp(t_,_t,_r)*1.13-.010*(np.interp(t_,_t,_h)>.1)*np.interp(t_,_t,_h)*9,np.interp(t_,_t,_h)) for t_ in np.linspace(1,0,30)]
for i,(fx_,hz_) in enumerate(_pts):
    bz=hc+hf*fx_+hd*hz_; out=hf*fx_*.9+hd*max(hz_-.02,.02); out/=np.linalg.norm(out); ht=.004+.016*np.sin(np.pi*i/(N-1))**.6
    for s in(-1,1): V+= [bz-out*.012+hl*s*.0045,bz+out*ht+hl*s*.0015]
F=[(i*4,i*4+4,i*4+5,i*4+1) for i in range(N-1)]+[(i*4+2,i*4+3,i*4+7,i*4+6) for i in range(N-1)]+[(i*4+1,i*4+5,i*4+7,i*4+3) for i in range(N-1)]; scl(mesh('Crest',V,F,GOLD),hc)
# short horsehair plume falling from the helmet point
n=1500; p=hc+hd*.205-hf*.02+rng.normal(0,.006,(n,3)); d=np.tile(hd*.9-hf*.35,(n,1))+rng.normal(0,.22,(n,3)); Q=np.zeros((n,12,3)); L=rng.uniform(.20,.34,n)[:,None]/11
for k in range(12): Q[:,k]=p; d/=np.linalg.norm(d,axis=1)[:,None]; p=p+d*L; d=d+np.array([-.16,0,-.30])+rng.normal(0,.05,(n,3))
pm=hairmat('PlumeHair',.35,.35); pm.node_tree.nodes['Principled Hair BSDF'].inputs['Melanin Redness'].default_value=1.0; strands('Plume',hc+(Q-hc)*RK,.0004,pm)
# stirrups + leathers
for s,n in((1,'L'),(-1,'R')):
    f=Tt['ft'+n]+np.array([.075,s*.015,-.085]); V=[];N=28
    for i in range(N+1):
        a=np.pi*i/N; c=f+np.array([0,np.cos(a)*.062,np.sin(a)*.135])
        for dx,dl in((-.016,0),(.016,0),(.016,.007),(-.016,.007)): V.append(c+np.array([dx,np.cos(a)*dl,np.sin(a)*dl]))
    b=len(V); F=[(i*4+j,i*4+(j+1)%4,i*4+4+(j+1)%4,i*4+4+j) for i in range(N) for j in range(4)]; V+=[f+np.array([dx,dy,dz]) for dx in(-.03,.03) for dy in(-.066,.066) for dz in(-.008,.0)]; F+=[(b+a_,b+b_,b+c_,b+d_) for a_,b_,c_,d_ in((0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3))]; mesh('Stirrup',V,F,STEEL,False)
    tp=f+np.array([0,0,.14]); q=np.array([sx+.06,s*.30,sz-.12]); V=[]
    for i in range(20): t=i/19; c=tp*(1-t)+q*t+np.array([0,s*.02*np.sin(np.pi*t),0]); V+=[c+[-.013,0,0],c+[.013,0,0]]
    o=mesh('StirrupLeather',V,[(i*2,i*2+1,i*2+3,i*2+2) for i in range(19)],LEATHER); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.005; bake(o)
# reins: sagging curves from bit rings to the hands
for s,n in((1,'L'),(-1,'R')):
    a=bit[s]+lat*s*.02; h=Tt['ha'+n]+Rr['ha'+n]@(J['ha'+n][2]-J['ha'+n][1])*.55; V=[]
    for i in range(50):
        t=i/49; c=a*(1-t)+h*t+np.array([0,s*.10*np.sin(np.pi*min(t*1.3,1)),-.17*np.sin(np.pi*t)]); ys=side(c[0],c[2],s)                       # keep each rein on its own side of neck and head
        if ys is not None and s*c[1]<s*ys[1]+.02: c[1]=ys[1]+s*.02
        V+=[c+[0,0,-.009],c+[0,0,.009]]
    o=mesh('Rein',V,[(i*2,i*2+1,i*2+3,i*2+2) for i in range(49)],LEATHER); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.004; bake(o)
# ---- cloak: cloth simulation over rider + horse ----------------------------------------------------------
nk=Tt['head']+np.array([-.02,0,-.070])
cv=[];cf=[];off=0
for o in col.objects:                                      # one collision surface from everything the cloth can touch
    if o.type=='MESH' and o.name.split('.')[0] in('Horse','RiderBody','Cuirass','Fauld','Pauldron','Rerebrace','Vambrace','Cuisse','SaddleCloth','Saddle','Poleyn'):
        cv+=[v.co[:] for v in o.data.vertices]; cf+=[tuple(q+off for q in p.vertices) for p in o.data.polygons]; off=len(cv)
cb=BVHTree.FromPolygons(cv,cf)
def out_(P,D,gap):
    """push points out of the collider; slide directions along it"""
    for i in range(len(P)):
        q,n_,_,dist=cb.find_nearest(Vector(P[i]),.35)
        if q is None: continue
        q=np.array(q);n_=np.array(n_); h=(P[i]-q)@n_
        if h<gap and (dist<gap*1.5 or h<0):
            P[i]=q+n_*gap
            if D is not None:
                k=D[i]@n_
                if k<0: D[i]-=k*n_
NU,NK=150,56; an=np.pi+np.linspace(-1,1,NU)*np.radians(128); rad_=np.c_[np.cos(an),np.sin(an)*.95,np.zeros(NU)]
p=nk+rad_*.125+[0,0,.05]; d=rad_*1.0+[0,0,-.12]; ST=1.36/(NK-1)*(1-.12*np.abs(np.linspace(-1,1,NU))**2); C=np.zeros((NU,NK,3)); from scipy.ndimage import gaussian_filter1d as gf
fold=np.sin(an*13+.8*np.sin(an*4))+.55*np.sin(an*29+1.7)+.4*np.sin(an*7+.5)
for k in range(NK):
    C[:,k]=p; t=k/(NK-1); d=d+np.array([-.045,0,-.36])+rad_*.05; d/=np.linalg.norm(d,axis=1)[:,None]; p=p+d*ST[:,None]; out_(p,d,.020); p=gf(p,1.6,axis=0,mode='nearest'); d=gf(d,1.6,axis=0,mode='nearest'); d/=np.linalg.norm(d,axis=1)[:,None]
C=gf(C,1.2,axis=1,mode='nearest')
tt=np.linspace(0,1,NK); Tg=np.gradient(C,axis=1); La=np.gradient(C,axis=0); Nr=np.cross(La,Tg); Nr/=np.linalg.norm(Nr,axis=2)[:,:,None]+1e-9
Nr*=np.sign((Nr*rad_[:,None,:]).sum((1,2)))[:,None,None]
C+=Nr*(fold[:,None]*(.006+.030*tt**.8)[None,:]*(1+.35*np.sin(tt*7+an[:,None]*3)))[:,:,None]
C=C.reshape(-1,3); out_(C,None,.014)
F=[(i*NK+j,(i+1)*NK+j,(i+1)*NK+j+1,i*NK+j+1) for i in range(NU-1) for j in range(NK-1)]; cl=mesh('Cloak',C,F,CLOAK)
m=cl.modifiers.new('sm','SMOOTH'); m.iterations=4; m=cl.modifiers.new('sub','SUBSURF'); m.levels=1; tx_=bpy.data.textures.new('wr','CLOUDS'); tx_.noise_scale=.16; tx_.noise_depth=3; m=cl.modifiers.new('w','DISPLACE'); m.texture=tx_; m.strength=.030; m.mid_level=.5; m=cl.modifiers.new('s','SOLIDIFY'); m.thickness=.006; bake(cl)
cvs=np.array([v.co for v in cl.data.vertices]); print('cloak',cvs.min(0),cvs.max(0))
# fur collar
n=9000; a=rng.uniform(np.radians(180-138),np.radians(180+138),n); ph=rng.uniform(0,2*np.pi,n); rr=.036; ctr=nk+np.c_[np.cos(a)*.128,np.sin(a)*.118,np.full(n,.052)]; nn=np.c_[np.cos(a)*np.cos(ph),np.sin(a)*np.cos(ph),np.sin(ph)]; p=ctr+nn*rr*[1,1,.8]; d=nn+rng.normal(0,.35,(n,3))+[0,0,-.35]; d/=np.linalg.norm(d,axis=1)[:,None]; L=rng.uniform(.025,.05,n)[:,None]
strands('FurCollar',np.stack([p-nn*.01,p+d*L*.5,p+d*L+np.array([0,0,-.012])],1),.0004,hairmat('CollarFur',.75,.4))
V=[ctr_+n_*rr for a_ in np.linspace(np.radians(42),np.radians(318),40) for ph_ in np.linspace(0,2*np.pi,12,endpoint=False) for ctr_,n_ in[(nk+np.array([np.cos(a_)*.128,np.sin(a_)*.118,.052]),np.array([np.cos(a_)*np.cos(ph_),np.sin(a_)*np.cos(ph_),np.sin(ph_)*.8]))]]
mesh('CollarCore',V,[(i*12+j,i*12+(j+1)%12,(i+1)*12+(j+1)%12,(i+1)*12+j) for i in range(39) for j in range(12)],LEATHER)
bpy.ops.wm.save_as_mainfile(filepath=S+'/rider.blend',compress=True); print('saved',len(col.objects),'objects')
