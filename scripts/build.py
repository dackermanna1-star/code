"""Assemble the full scene -> scene.blend. Units metres. Hero camera at the origin looking +Y; horizon at z=0."""
import bpy, numpy as np, math, os, sys, random, time
from mathutils import Vector, Matrix, Euler
S=os.path.realpath(os.environ.get('WORK','work'))+'/'; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import castle as CA
t0=time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; rng=np.random.default_rng(11); R=random.Random(5)
def coll(n): c=bpy.data.collections.new(n); sc.collection.children.link(c); return c
C_={n:coll(n) for n in('Sky','Valley','Forest','Castle','City','Foreground','Plants','Lights','Cameras')}
def lk(o,c): C_[c].objects.link(o); return o
def load(a,names):
    with bpy.data.libraries.load(f'{S}ph/{a}/{a}.blend') as (x,y): y.objects=[n for n in x.objects if n in names]
    r=[]
    for o in y.objects:
        o.modifiers.clear() if a!='modular_fort_01' else [o.modifiers.remove(m) for m in list(o.modifiers) if m.type=='NODES']
        r.append(o)
    return sorted(r,key=lambda o:names.index(o.name.split('.')[0]) if o.name.split('.')[0] in names else 0)
def inst(o,c,loc,rot=(0,0,0),s=1.):
    q=bpy.data.objects.new(o.name,o.data)
    for m in o.modifiers:
        n=q.modifiers.new(m.name,m.type)
        for p in m.bl_rna.properties:
            if not p.is_readonly and p.identifier not in('name','type'):
                try: setattr(n,p.identifier,getattr(m,p.identifier))
                except Exception: pass
    q.location=loc; q.rotation_euler=rot; q.scale=(s,s,s) if np.isscalar(s) else s; return lk(q,c)
# ---- noise + terrain ----------------------------------------------------------------------------------------
P_=rng.permutation(4096)
def vn(x,y):
    xi=np.floor(x).astype(int); yi=np.floor(y).astype(int); fx=x-xi; fy=y-yi; u=fx*fx*(3-2*fx); v=fy*fy*(3-2*fy); h=lambda a,b:P_[(P_[a&4095]+b)&4095]/4095.
    return (h(xi,yi)*(1-u)+h(xi+1,yi)*u)*(1-v)+(h(xi,yi+1)*(1-u)+h(xi+1,yi+1)*u)*v
def fb(x,y,o=5):
    s=0;a=.5
    for i in range(o): s=s+a*(vn(x+17*i,y+9*i)-.5); x=x*2.03;y=y*2.03;a*=.5
    return s
F_=688.; W2=199.5; HZ=262.
def ridge(d,pts,tree): px=np.array(pts,float); return (px[:,0]-W2)/F_*d,(HZ-px[:,1])/F_*d-tree
RID=[(172,60,ridge(172,[(150,470),(205,436),(250,416),(300,411),(340,403),(370,384),(399,364),(470,350),(560,360)],12)),
     (335,65,ridge(335,[(-260,352),(-60,344),(60,347),(100,353),(150,362),(200,372),(250,383),(285,395),(330,412)],11.5)),
     (520,95,ridge(520,[(190,372),(255,352),(300,341),(350,331),(399,335),(520,322),(760,330)],15)),
     (820,130,ridge(820,[(150,338),(235,321),(300,309),(399,315),(520,305),(800,312)],15)),
     (1350,200,ridge(1350,[(-500,300),(-200,298),(150,304),(260,297),(330,300),(420,292),(700,297),(900,290)],14))]
CX,CY=(91-W2)/F_*900,900.
def zval(x,y):
    z=-96+14*fb(x/160.,y/160.)
    for d,w,(px,pz) in RID:
        h=np.interp(x,px,pz)+18*fb(x/55.+d,y/80.,4); q=np.abs(y-d-25*fb(x/120.,d*.1+0*x,3))/w; z=np.maximum(z,h-46*(1-np.exp(-q**2*1.4)))
    r=np.hypot((x-CX-4)/104.,(y-CY)/76.)+.30*fb(x/46.+3,y/46.,4)+.10*fb(x/13.,y/13.,3); cr=-27-9*np.clip((x-CX)/90,0,1.4)**2-78*np.clip((r-.84)/.40,0,1)**.7+16*fb(x/28.,y/28.)*np.clip((r-.75)*4,0,1)
    return np.maximum(z,cr)
def grid(name,xs,ys,f,c,mat):
    X,Y=np.meshgrid(xs,ys); Z=f(X,Y); n,m=X.shape; V=np.c_[X.ravel(),Y.ravel(),Z.ravel()]; i=np.arange((n-1)*(m-1)); r=i//(m-1); k=i%(m-1); a=r*m+k; Fq=np.c_[a,a+1,a+m+1,a+m]
    me=bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co',V.ravel()); me.loops.add(len(Fq)*4); me.loops.foreach_set('vertex_index',Fq.ravel()); me.polygons.add(len(Fq)); me.polygons.foreach_set('loop_start',np.arange(0,len(Fq)*4,4)); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth',[True]*len(Fq)); me.materials.append(mat)
    return lk(bpy.data.objects.new(name,me),c)
# ---- materials ----------------------------------------------------------------------------------------------
def img(n,cs='Non-Color'): i=bpy.data.images.load(S+'tex/'+n,check_existing=True); i.colorspace_settings.name=cs; return i
def boxmat(name,tex,scale,tint=(1,1,1),bump=.6,dist=.1,tint2=None,rough_add=0.,nscale=.02):
    """box-projected scanned texture with large scale colour variation"""
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; L=nt.links; p=N['Principled BSDF']; tc=N.new('ShaderNodeTexCoord'); mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1/scale,)*3; L.new(tc.outputs['Object'],mp.inputs['Vector'])
    def T(k,cs):
        t=N.new('ShaderNodeTexImage'); t.image=img(f'{tex}_{k}.jpg',cs); t.projection='BOX'; t.projection_blend=.25; L.new(mp.outputs[0],t.inputs[0]); return t
    d=T('diff','sRGB'); no=N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=nscale; no.inputs['Detail'].default_value=9; no.inputs['Roughness'].default_value=.65; L.new(tc.outputs['Object'],no.inputs['Vector'])
    mc=N.new('ShaderNodeMix'); mc.data_type='RGBA'; mc.inputs[6].default_value=(*tint,1); mc.inputs[7].default_value=(*(tint2 or tint),1); r=N.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value=.38; r.inputs['From Max'].default_value=.62; L.new(no.outputs['Fac'],r.inputs['Value']); L.new(r.outputs['Result'],mc.inputs[0])
    mu=N.new('ShaderNodeMix'); mu.data_type='RGBA'; mu.blend_type='MULTIPLY'; mu.inputs[0].default_value=1; L.new(d.outputs[0],mu.inputs[6]); L.new(mc.outputs[2],mu.inputs[7]); L.new(mu.outputs[2],p.inputs['Base Color'])
    ro=T('rough','Non-Color'); L.new(ro.outputs[0],p.inputs['Roughness']); h=T('disp','Non-Color'); b=N.new('ShaderNodeBump'); b.inputs['Strength'].default_value=bump; b.inputs['Distance'].default_value=dist; L.new(h.outputs[0],b.inputs['Height']); L.new(b.outputs[0],p.inputs['Normal']); p.inputs['Specular IOR Level'].default_value=.25; return m
M_ST=boxmat('CastleStone','castle_wall_slates',9.,(2.3,.80,.46),1.,.35,(1.5,.46,.27)); M_RF=boxmat('CastleRoof','grey_roof_tiles_02',7.,(.95,.50,.40),1.,.2,(.62,.38,.33))
M_VD=bpy.data.materials.new('CastleWindow'); M_VD.use_nodes=True; M_VD.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.006,.005,.005,1)
M_VAL=boxmat('ForestFloor','leafy_grass',14.,(.30,.32,.16),.8,.4,(.16,.15,.08)); M_CR=boxmat('Crag','cliff_side',26.,(.42,.33,.30),1.,1.6,(.22,.19,.17)); M_GR=boxmat('Ground','forest_ground_04',2.6,(.20,.22,.20),1.,.05,(.12,.15,.12),nscale=.4)
# ---- valley + castle -----------------------------------------------------------------------------------------
xs=np.r_[np.linspace(-1500,-420,60)[:-1],np.linspace(-420,420,260),np.linspace(420,1500,60)[1:]]; ys=np.r_[np.linspace(75,1100,330),np.linspace(1100,2600,90)[1:]]
grid('Valley',xs,ys,zval,'Valley',M_VAL)
co=CA.build(); co.location=(CX,CY,0); [co.data.materials.append(m) for m in(M_ST,M_RF,M_VD)]; lk(co,'Castle'); m=co.modifiers.new('b','BEVEL'); m.width=.16; m.segments=1; m.limit_method='ANGLE'
xc=np.linspace(-175,175,300); yc=np.linspace(-120,90,170)
def crag(x,y):
    z=zval(x+CX,y+CY); r=np.hypot((x-4)/104.,y/76.)+.30*fb((x+CX)/46.+3,(y+CY)/46.,4); return z+2.2+7*np.abs(fb(x/11.,y/11.,5))*np.clip((r-.6)*3,0,1)*4-60*np.clip((r-1.38)*4,0,1)
o=grid('Crag',xc,yc,crag,'Castle',M_CR); o.location=(CX,CY,0)
cl2=load('namaqualand_cliff_02',['namaqualand_cliff_02_LOD1'])[0]; mts=load('mountainside',['mountainside_LOD1'])[0]; rf2=load('rock_face_02',['rock_face_02'])[0]
for i in range(26):                                        # scanned rock walls wrapped round the crag, facing outward
    a=math.radians(-172+344/25*i*.5+R.uniform(-3,3)) if i<26 else 0; x=4+100*math.cos(a)*R.uniform(.86,1.0); y=69*math.sin(a)*R.uniform(.86,1.0); src=R.choice((cl2,mts,mts)); s=R.uniform(4.2,6.2) if src is mts else R.uniform(3.2,4.4)
    inst(src,'Castle',(CX+x,CY+y,-40-9*max(x/90,0)**2-s*(6.2 if src is mts else 3.6)+R.uniform(-2,10)),(R.uniform(-.1,.1),R.uniform(-.12,.12),a+math.pi/2+R.uniform(-.25,.25)),(s,s*.8,s*R.uniform(.9,1.2)))
# ---- distant city ----------------------------------------------------------------------------------------------
V=[];F=[];b=CA.B()
for i in range(210):
    y=R.uniform(3000,4700); u=R.gauss(.13,.22) if R.random()<.6 else R.uniform(-.62,.75); x=u*y; k=R.random(); h=R.uniform(6,24)+(R.uniform(10,40) if k<.16 else 0)+(26 if k<.025 else 0); w=R.uniform(10,30) if k>.16 else R.uniform(7,15); z0=-34+R.uniform(-6,8)
    if k<.55: b.lathe(x,y,[(w*.62,z0-230),(w*.54,z0-30),(w*.52,z0+h),(w*.64,z0+h+1),(w*.62,z0+h+w*.4),(w*.45,z0+h+w*.4),(.1,z0+h+w*R.uniform(.5,1.7))],10)
    else: b.box(x,y,z0-230,w*1.6,w*1.2,230+h*.7,R.uniform(-.4,.4))      # footings reach far below the mist, so no flat bottoms show; 
for i in range(26): b.box(R.uniform(-.55,.7)*3600,3600+R.uniform(-300,300),-264,R.uniform(80,240),12,244+R.uniform(0,12),R.uniform(-.2,.2))
me=bpy.data.meshes.new('City'); me.from_pydata(b.v,[],b.f); me.materials.append(M_ST); lk(bpy.data.objects.new('City',me),'City')
# ---- forest ----------------------------------------------------------------------------------------------------
trees=load('island_tree_01',['island_tree_01_LOD1'])+load('island_tree_02',['island_tree_02_LOD1'])+load('tree_small_02',['tree_small_02_LOD1'])+load('searsia_burchellii',['searsia_burchellii_large_LOD1'])
TS=[2.45,2.9,2.5,2.7]
def plant(xr,yr,n,smin,smax,zmin=-84):
    x=rng.uniform(*xr,n);y=rng.uniform(*yr,n); z=zval(x,y); k=(z>zmin)&(vn(x/34.,y/34.)*.6+vn(x/11.,y/11.)*.4>.26)&(np.hypot((x-CX)/112.,(y-CY)/76.)>1.0)
    for X,Y,Z in zip(x[k],y[k],z[k]):
        i=rng.choice(4,p=[.38,.22,.20,.20]); s=TS[i]*rng.uniform(smin,smax); inst(trees[i],'Forest',(X,Y,Z-.5),(rng.normal(0,.06),rng.normal(0,.06),rng.uniform(0,6.283)),(s,s,s*rng.uniform(.85,1.2)))
plant((-10,190),(128,215),620,.62,1.15); plant((-260,120),(285,385),1500,.75,1.25); plant((-60,420),(455,585),2000,.8,1.35); plant((-260,700),(730,920),2600,.95,1.5,-80); plant((-700,1000),(1230,1480),2600,1.1,1.8,-80)
for t_ in trees:                                            # matte leaves: no sun glints from kilometres away
    for mm in t_.data.materials:
        for p_ in [n for n in mm.node_tree.nodes if n.type=='BSDF_PRINCIPLED']:
            p_.inputs['Specular IOR Level'].default_value=0.; q_=p_.inputs['Roughness']; [mm.node_tree.links.remove(l_) for l_ in list(q_.links)]; q_.default_value=.9
print('forest',len(C_['Forest'].objects),round(time.time()-t0,1))
# ---- foreground: hill under the camera, rider's bluff --------------------------------------------------------------
PX,PY,PZ=-5.65,32.,-5.1
def zfg(x,y):
    crest=20.5+2.2*fb(x/9.,3.3+0*x,3)+.02*x; hill=-1.75-.166*y-.0*x+.55*fb(x/5.,y/5.,4)+.010*np.clip(x,-30,30)*0-np.clip(y-crest,0,None)**1.7*.18
    n=fb(x/3.1,y/3.1,4); edge=-2.75+.9*fb(y/2.3,1.1+0*y,3)
    dx=np.clip(x-edge,0,None); dy=np.clip((28.9+.9*fb(x/2.1,7.+0*x,3))-y,0,None); back=np.clip(y-(33.1+.5*fb(x/2.7,2.2+0*x,3)+np.clip(-8.2-x,0,6)*.8),0,None); r=np.hypot(np.hypot(dx,dy),back)
    pl=PZ+.10+.22*n-.035*np.clip(-8.5-x,0,None)*0+.16*np.clip(-9.-x,0,8)-np.clip(r,0,None)**.9*4.2
    return np.maximum(np.maximum(hill,pl),-60)
o=grid('NearGround',np.linspace(-46,46,520),np.linspace(-9,72,470),zfg,'Foreground',M_GR)
for (x,y,z,s,rz,src) in((-9.8,29.3,-9.95,.62,.02,cl2),(-8.5,28.9,-9.75,.56,.06,cl2),(-5.2,29.7,-9.45,.84,.75,rf2),(-4.7,31.6,-9.5,.88,1.35,rf2),(-6.6,28.6,-9.55,.84,-.05,rf2),(-14.5,29.3,-9.7,.62,-.1,cl2),(-3.75,31.9,-8.55,.46,1.62,cl2),(-4.3,30.0,-8.30,.62,.85,rf2),(-4.4,32.6,-8.75,.72,1.75,rf2),(-6.7,28.8,-8.35,.42,.25,cl2),(-2.78,30.6,-9.0,.80,1.45,rf2),(-3.1,29.0,-9.05,.80,.35,rf2)): inst(src,'Foreground',(x,y,z),(0,0,rz),s)
rocks=load('rock_moss_set_01',[f'rock_moss_set_01_rock0{i}' for i in range(1,7)])
for i in range(30):
    if i<16: x=R.uniform(-9,-2.9); y=R.uniform(28.6,30.2)
    else: x=R.uniform(-13,13); y=R.uniform(8.5,20)
    if abs(x-PX)<1.9 and 29.5<y<33.2: continue
    inst(R.choice(rocks),'Foreground',(x,y,float(zfg(np.array([x]),np.array([y]))[0])-.06),(R.uniform(-.4,.4),R.uniform(-.4,.4),R.uniform(0,6.28)),R.uniform(.5,1.5)*(.55 if i<16 else .6))
for (x,y,z,s_) in((-3.3,29.7,-6.5,1.0),(-3.25,30.9,-6.6,1.1),(-3.5,28.9,-6.6,1.0),(-3.2,32.2,-6.7,1.1),(-4.2,28.4,-6.6,1.1),(-3.0,30.2,-7.6,1.2),(-3.2,29.2,-7.5,1.2),(-3.5,29.9,-5.75,.6),(-3.35,31.5,-5.85,.7)): inst(R.choice(rocks),'Foreground',(x,y,z),(R.uniform(-.5,.5),R.uniform(-.5,.5),R.uniform(0,6.28)),s_)
for i in range(26):                                        # broken rock over the bare end of the bluff
    y=R.uniform(29.2,31.7); z=R.uniform(-6.7,-5.25); inst(R.choice(rocks),'Foreground',(-2.80+.10*(-5.1-z)+R.uniform(-.06,.04),y,z),(R.uniform(-3,3),R.uniform(-3,3),R.uniform(0,6.28)),R.uniform(.24,.44))
fort=load('modular_fort_01',['modular_fort_01_wall_thick_end_02','modular_fort_01_wall_thick_straight_01','modular_fort_01_tower_round'])
inst(fort[0],'Foreground',(-13.0,29.4,-9.75),(0,.02,math.pi/2),(1.,1.0,1.0)); inst(fort[1],'Foreground',(-28.3,29.7,-9.1),(0,-.01,math.pi/2),1.); inst(fort[2],'Foreground',(-33,38,-13.),(0,0,.4),1.)
br=load('dry_branches_medium_01',['dry_branches_medium_01_a','dry_branches_medium_01_b','dry_branches_medium_01_c']); px,py=-.66,18.4
inst(br[1],'Foreground',(px,py,float(zfg(np.array([px]),np.array([py]))[0])+.80),(math.pi/2,.10,.3),(1.15,1.35,1.15))
# ---- plants ------------------------------------------------------------------------------------------------------
G1=load('grass_medium_01',[f'grass_medium_01_{a}_LOD1' for a in('tall_a','tall_b','tall_c','mid_a','large_a','large_b')]); G2=load('grass_medium_02',[f'grass_medium_02_{a}' for a in 'abcde'])
SH=load('shrub_02',[f'shrub_02_{a}_LOD1' for a in 'abcd']); S3=load('shrub_03',[f'shrub_03_{a}_LOD1' for a in 'abcd']); S1=load('shrub_01',[f'shrub_01_{a}_LOD1' for a in 'abcdefgh']); NE=load('nettle_plant',[f'nettle_plant_tall_{a}_LOD1' for a in 'ab']); RO=load('wild_rooibos_bush',[f'wild_rooibos_bush_{a}_LOD1' for a in 'abcde']); S4=load('shrub_04',[f'shrub_04_{a}_LOD1' for a in 'abcd'])
def scat(src,n,box,smin,smax,mask=None,tilt=.15,sink=.02):
    x=rng.uniform(box[0],box[1],n); y=rng.uniform(box[2],box[3],n); z=zfg(x,y); gx=(zfg(x+.1,y)-z)/.1; gy=(zfg(x,y+.1)-z)/.1; k=np.hypot(gx,gy)<1.6
    if mask is not None: k&=mask(x,y)
    for X,Y,Z in zip(x[k],y[k],z[k]): s=rng.uniform(smin,smax); inst(src[rng.integers(len(src))],'Plants',(X,Y,Z-sink*s),(rng.normal(0,tilt),rng.normal(0,tilt),rng.uniform(0,6.283)),(s,s,s*rng.uniform(.85,1.3)))
near=lambda x,y:np.abs(x)<1.5+.42*y; clump=lambda th,sc_:(lambda x,y:near(x,y)&(vn(x/sc_,y/sc_)>th))
scat(G1,8500,(-14,14,5.5,22.5),1.4,2.7,near); scat(G2,4200,(-14,14,5.5,22.5),1.8,2.9,clump(.35,2.)); scat(SH,170,(-13,13,7.5,21.5),.45,1.0,clump(.5,2.5)); scat(S3,520,(-13,13,7,22),1.5,2.7,clump(.45,1.7)); scat(S1,520,(-13,13,6,21),1.5,2.6,clump(.5,2.2)); scat(NE,360,(-13,13,6,21),2.2,4.0,clump(.52,1.6)); scat(RO,240,(-13,13,7,22),.7,1.5,clump(.45,3.)); scat(S4,260,(-13,13,7,22),1.6,3.0,clump(.5,2.))
scat(RO,170,(-5,13,16.5,21.5),.8,1.7,clump(.42,2.2)); scat(SH,90,(-4,13,16.5,21.5),.6,1.15,clump(.45,2.)); scat(S4,160,(-5,13,16,21.5),2.,3.6,clump(.45,1.7))
plat=lambda x,y:(x>-26)&(y>28.6)
hoof=lambda x,y:plat(x,y)&~((np.abs(x-PX)<1.5)&(np.abs(y-PY)<.55)&(rng.random(len(x))<.55))
scat(G1,6200,(-15,-2.2,28.4,39),.42,.9,hoof); scat(G2,2400,(-15,-2.2,28.4,39),.6,1.25,hoof); scat(S3,170,(-15,-2.3,28.6,31.),.7,1.4,plat); scat(RO,60,(-15,-7.6,28.7,36),.6,1.5,plat); scat(SH,46,(-16,-8.4,28.5,33),.5,1.2,plat); scat(G2,520,(-4.6,-2.3,29,33.5),1.0,2.3,plat); scat(S3,60,(-4.3,-2.4,29,33.5),.8,1.5,plat)
for i in range(110): x=R.uniform(-16,-8.9); s=R.uniform(.35,.95); inst(R.choice(SH+RO),'Plants',(x,R.uniform(28.6,31.),-1.25+R.uniform(-.9,.02) if R.random()<.6 else R.uniform(-5,-2)),(R.uniform(-.9,.3),R.uniform(-.5,.5),R.uniform(0,6.28)),s)     # growth on the ruined wall
for i in range(46): inst(R.choice(S3+RO+G2),'Plants',(R.uniform(-2.95,-2.50),R.uniform(29.2,31.9),R.uniform(-5.7,-5.0)),(R.uniform(-.5,.5),R.uniform(.2,1.2),R.uniform(0,6.28)),R.uniform(.5,1.15))      # growth hanging over the edge
for me in {o.data for o in C_['Plants'].objects}|{q.data for q in rocks+[rf2,cl2]}:
    for mm in me.materials:
        if not mm or mm.get('tint'): continue
        mm['tint']=1; T_=mm.node_tree; pb=[n for n in T_.nodes if n.type=='BSDF_PRINCIPLED']
        for p_ in pb:
            p_.inputs['Specular IOR Level'].default_value=.12; q_=p_.inputs['Roughness']; [T_.links.remove(l_) for l_ in list(q_.links)]; q_.default_value=.72
            i_=p_.inputs['Base Color']; hs=T_.nodes.new('ShaderNodeMix'); hs.data_type='RGBA'; hs.blend_type='MULTIPLY'; hs.inputs[0].default_value=1; hs.inputs[7].default_value=(.62,.62,.58,1) if 'rock' not in mm.name and 'cliff' not in mm.name else (.34,.38,.42,1)
            if i_.is_linked: T_.links.new(i_.links[0].from_socket,hs.inputs[6]); T_.links.new(hs.outputs[2],i_)
print('plants',len(C_['Plants'].objects),round(time.time()-t0,1))
# ---- rider -------------------------------------------------------------------------------------------------------
with bpy.data.libraries.load(S+'rider.blend') as (x,y): y.collections=['HorseRider']
sc.collection.children.link(y.collections[0]); rg=bpy.data.objects.new('RiderRig',None); lk(rg,'Foreground')
for o in y.collections[0].objects:
    if o.parent is None: o.parent=rg
rg.scale=(.93,)*3; rg.location=(PX,PY,PZ+.13); print('hoof ground',[round(float(zfg(np.array([PX+d]),np.array([PY+e]))[0]),2) for d in(-1.,.25) for e in(-.22,.22)])
# ---- sky -----------------------------------------------------------------------------------------------------------
def npimg(name,path,flipz=False):
    A=np.load(path); H,W,_=A.shape; i=bpy.data.images.new(name,W,H,float_buffer=True,alpha=False); i.colorspace_settings.name='Linear Rec.709'; B_=np.ones((H,W,4),np.float32); B_[:,:,:3]=np.maximum(A[::-1],0); i.pixels.foreach_set(B_.ravel()); i.filepath_raw=S+name+'.exr'; i.file_format='OPEN_EXR'; i.save(); return bpy.data.images.load(S+name+'.exr')
hi=S+'sky_fin.npy' if os.path.exists(S+'sky_fin.npy') and '--lowsky' not in sys.argv else None
w=bpy.data.worlds.new('World'); sc.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes['Background']; e=nt.nodes.new('ShaderNodeTexEnvironment'); e.image=npimg('sky_env',S+'sky_env.npy'); tc=nt.nodes.new('ShaderNodeTexCoord'); mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value=(0,0,math.pi/2); nt.links.new(tc.outputs['Generated'],mp.inputs[0]); nt.links.new(mp.outputs[0],e.inputs[0]); nt.links.new(e.outputs[0],bg.inputs[0])
if hi: a0,a1,e0,e1=-40,40,-3,40; im=npimg('sky_hi',hi)
else: a0,a1,e0,e1=-52,52,-3,40; im=npimg('sky_low',S+'sky_w.npy')
nu,nv=81,44; RR=8200.; V=[];uv=[]
for j in range(nv):
    for i in range(nu): a=math.radians(a0+(a1-a0)*i/(nu-1)); el=math.radians(e0+(e1-e0)*j/(nv-1)); V.append((RR*math.sin(a)*math.cos(el),RR*math.cos(a)*math.cos(el),RR*math.sin(el))); uv.append((i/(nu-1),j/(nv-1)))
F=[(j*nu+i,j*nu+i+1,(j+1)*nu+i+1,(j+1)*nu+i) for j in range(nv-1) for i in range(nu-1)]; me=bpy.data.meshes.new('SkyDome'); me.from_pydata(V,[],F); ul=me.uv_layers.new(); ul.data.foreach_set('uv',np.array([uv[l.vertex_index] for l in me.loops]).ravel())
m=bpy.data.materials.new('SkyDome'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); t=nt.nodes.new('ShaderNodeTexImage'); t.image=im; t.interpolation='Cubic'; t.extension='EXTEND'; em=nt.nodes.new('ShaderNodeEmission'); ou=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(t.outputs[0],em.inputs[0]); nt.links.new(em.outputs[0],ou.inputs[0]); me.materials.append(m); m.cycles.emission_sampling='NONE'
o=lk(bpy.data.objects.new('SkyDome',me),'Sky'); 
for a in('visible_diffuse','visible_glossy','visible_transmission','visible_volume_scatter','visible_shadow'): setattr(o,a,False)
# ---- fog: absorbing + glowing volume (sun-lit mist), seen by camera rays only --------------------------------------------
bpy.ops.mesh.primitive_cube_add(size=1); o=bpy.context.object; [c.objects.unlink(o) for c in o.users_collection]; lk(o,'Sky'); o.name='ValleyMist'; o.scale=(9000,5600,560); o.location=(0,2790,160)
m=bpy.data.materials.new('Mist'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); N=nt.nodes; L=nt.links
def M(op,a,b=None,c=None,clamp=False):
    n=N.new('ShaderNodeMath'); n.operation=op; n.use_clamp=clamp
    for i,v in enumerate((a,b,c)):
        if v is None: continue
        if isinstance(v,(int,float)): n.inputs[i].default_value=v
        else: L.new(v,n.inputs[i])
    return n.outputs[0]
def MR(v,a,b,c,d,sm='SMOOTHSTEP'):
    n=N.new('ShaderNodeMapRange'); n.interpolation_type=sm; [n.inputs[i+1].__setattr__('default_value',q) for i,q in enumerate((a,b,c,d))]; L.new(v,n.inputs[0]); return n.outputs[0]
g=N.new('ShaderNodeNewGeometry'); sx=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'],sx.inputs[0]); X,Y,Z=sx.outputs
def NZ(sc_,det,stretch=(1,1,1.8),off=0):
    p=N.new('ShaderNodeMapping'); p.inputs['Scale'].default_value=[1/sc_*q for q in stretch]; p.inputs['Location'].default_value=(off,off*2,0); L.new(g.outputs['Position'],p.inputs[0]); n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=1; n.inputs['Detail'].default_value=det; n.inputs['Roughness'].default_value=.55; n.inputs['Distortion'].default_value=.6; L.new(p.outputs[0],n.inputs['Vector']); return n.outputs[0]
n1=NZ(210,3); n2=NZ(62,4,(1,1,2.2),3.3)
cr_=MR(M('ADD',M('POWER',M('DIVIDE',M('SUBTRACT',X,CX),170.),2.),M('POWER',M('DIVIDE',M('SUBTRACT',Y,CY),150.),2.)),.25,1.9,20.,0.); topz=M('ADD',M('ADD',M('MULTIPLY',M('SUBTRACT',n1,.5),72.),-56.),cr_); lay=MR(M('SUBTRACT',Z,topz),0.,-30.,0.,1.); wis=MR(n2,.34,.68,.22,1.8)
near_=MR(Y,80.,270.,0.,1.); mist=M('MULTIPLY',M('MULTIPLY',M('MULTIPLY',lay,wis),.0150),near_)
haze=M('MULTIPLY',M('MULTIPLY',M('EXPONENT',M('DIVIDE',M('ADD',Z,60.),-150.)),.00080),MR(Z,5.,80.,1.,.0)); haze=M('MULTIPLY',haze,MR(Y,35.,130.,0.,1.)); haze=M('MULTIPLY',haze,1.); haze.node.name='HazeAmount'; dens=M('ADD',mist,haze)
far=MR(Y,90.,2300.,0.,1.); up=MR(Z,-90.,10.,.0,1.)
c1=N.new('ShaderNodeMix'); c1.data_type='RGBA'; c1.inputs[6].default_value=(.74,.475,.205,1); c1.inputs[7].default_value=(1.26,.745,.310,1); L.new(far,c1.inputs[0])
c2=N.new('ShaderNodeMix'); c2.data_type='RGBA'; L.new(c1.outputs[2],c2.inputs[6]); c2.inputs[7].default_value=(1.22,.80,.355,1); L.new(MR(Z,-6.,-34.,0.,1.),c2.inputs[0])      # valley floor mist glows; the air at castle height stays dusky
sh=MR(M('ADD',M('POWER',M('DIVIDE',M('SUBTRACT',X,CX),125.),2.),M('POWER',M('DIVIDE',M('SUBTRACT',Y,CY-70),120.),2.)),0.,1.6,.66,1.)      # the crag shades the mist below it
gl=M('MULTIPLY',sh,M('ADD',M('MULTIPLY',up,.22),.88))
ab=N.new('ShaderNodeVolumeAbsorption'); ab.inputs['Color'].default_value=(0,0,0,1); L.new(dens,ab.inputs['Density']); em=N.new('ShaderNodeEmission'); L.new(c2.outputs[2],em.inputs[0]); L.new(M('MULTIPLY',dens,gl),em.inputs[1]); ad=N.new('ShaderNodeAddShader'); L.new(ab.outputs[0],ad.inputs[0]); L.new(em.outputs[0],ad.inputs[1]); ou=N.new('ShaderNodeOutputMaterial'); L.new(ad.outputs[0],ou.inputs['Volume']); o.data.materials.append(m); m.cycles.emission_sampling='NONE'
for a in('visible_diffuse','visible_glossy','visible_transmission','visible_volume_scatter','visible_shadow'): setattr(o,a,False)
# ---- lights + cameras ---------------------------------------------------------------------------------------------------
def sun(n,az,el,col,e_,ang):
    l=bpy.data.lights.new(n,'SUN'); l.energy=e_; l.color=col; l.angle=math.radians(ang); o=bpy.data.objects.new(n,l); d=Vector((math.sin(math.radians(az))*math.cos(math.radians(el)),math.cos(math.radians(az))*math.cos(math.radians(el)),math.sin(math.radians(el)))); o.rotation_euler=d.to_track_quat('Z','Y').to_euler(); lk(o,'Lights')
sun('LowSun',52,9,(1.,.55,.27),5.0,2.5); sun('PillarLight',7.3,19,(.78,.86,1.),.8,5)
rc=bpy.data.collections.new('SunReceivers'); [rc.children.link(C_[k]) for k in('Valley','Forest','Castle','City')]; bpy.data.objects['LowSun'].light_linking.receiver_collection=rc
rc3=bpy.data.collections.new('PillarReceivers'); [rc3.children.link(c_) for c_ in(C_['Foreground'],C_['Plants'],bpy.data.collections['HorseRider'])]; bpy.data.objects['PillarLight'].light_linking.receiver_collection=rc3
sun('RimSun',32,8,(1.,.62,.30),1.5,2.5); rc2=bpy.data.collections.new('RimReceivers'); rc2.children.link(y.collections[0]) if False else rc2.children.link(bpy.data.collections['HorseRider']); bpy.data.objects['RimSun'].light_linking.receiver_collection=rc2
sun('ForestFill',62,30,(1.,.70,.50),1.6,12); rc4=bpy.data.collections.new('ForestReceivers'); rc4.children.link(C_['Forest']); bpy.data.objects['ForestFill'].light_linking.receiver_collection=rc4
sun('GrassLight',7.3,24,(.66,.86,1.),.7,8); rc5=bpy.data.collections.new('GrassReceivers'); rc5.children.link(C_['Plants']); bpy.data.objects['GrassLight'].light_linking.receiver_collection=rc5
def cam(n,loc,az,el,lens,res,fstop=None,focus=None,vert=False,roll=0):
    c=bpy.data.cameras.new(n); c.lens=lens; c.clip_end=20000; c.clip_start=.05
    if vert: c.sensor_fit='VERTICAL'; c.sensor_height=24
    o=bpy.data.objects.new(n,c); o.location=loc; o.rotation_euler=Euler((math.radians(90+el),math.radians(roll),math.radians(-az)),'XYZ'); o['res']=res
    if fstop: c.dof.use_dof=True; c.dof.aperture_fstop=fstop; c.dof.focus_distance=focus
    lk(o,'Cameras'); return o
sc.camera=cam('01_hero',(0,0,0),0,.96,688/501*24,[1600,2008],vert=True)
cam('02_rider',(-2.3,23.7,-3.95),-11.5,2.8,38,[1920,1080],2.8,8.7); cam('03_vigil',(-6.5,22.6,-3.1),.4,3.6,31,[1600,2008],3.5,8.9,vert=True); cam('04_castle',(3,2,1.2),-8.7,1.35,96,[1920,1080]); cam('05_wide',(1.0,-3.5,.9),-1.5,5.2,27,[2048,858]); cam('06_knight',(-4.75,26.0,-3.05),-4.2,2.2,62,[1920,1080],2.2,5.9)
sun('CloudFill',-150,38,(.62,.76,1.),.10,70); bpy.data.objects['CloudFill'].light_linking.receiver_collection=rc2
sc.render.engine='CYCLES'; cy=sc.cycles; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.max_bounces=5; cy.diffuse_bounces=3; cy.glossy_bounces=3; cy.transmission_bounces=3; cy.transparent_max_bounces=24; cy.volume_bounces=0; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.02; cy.sample_clamp_indirect=3; cy.sample_clamp_direct=5; cy.volume_biased=True; cy.volume_step_rate=3.5; cy.volume_max_steps=192; cy.caustics_reflective=cy.caustics_refractive=False
sc.render.use_persistent_data=False; sc.view_settings.view_transform='AgX'
bpy.ops.file.make_paths_absolute(); bpy.ops.wm.save_as_mainfile(filepath=S+'scene.blend',compress=False); print('built',len(bpy.data.objects),'objects',round(time.time()-t0,1),'s')
