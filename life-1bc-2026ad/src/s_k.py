from kit import *
import lib
T0,T1=24.,27.; AZ,EL=24.,1.5
def cam(t):
    P=[(24.,(1.2,-15.5,1.5)),(24.75,(.2,-18.5,2.6)),(25.4,(-5,-44,22)),(26.1,(-9,-118,92)),(27.,(4,-205,222))]; G=[(24.,(3.0,26,10.5)),(24.75,(4,60,26)),(25.4,(13,150,56)),(26.1,(21,235,58)),(27.,(22,240,44))]
    p,g=catmull(P,t),catmull(G,t); q=sum(.10*math.exp(-11*(t-h)) for h in(24,24.25,24.5,24.75,25,25.5) if t>=h)
    return dict(pos=(p[0]+q*math.sin(t*87),p[1],p[2]+q*math.cos(t*79)),tgt=g,lens=lerp(21,25,ss(prog(t,24.6,26))),fstop=11,focus=60,roll=lerp(-4,2.5,ss(prog(t,24,26.8))))
def facade_mat(name,tile,es,rough=.18,tint=(1,1,1),etint=(1,1,1),base=.5,metal=0.,fill=None):
    m=bpy.data.materials.new('F_'+name); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; L=nt.links; b=next(n for n in N if n.type=='BSDF_PRINCIPLED'); b.inputs['Metallic'].default_value=metal; tc=N.new('ShaderNodeTexCoord'); oi=N.new('ShaderNodeObjectInfo'); mu=N.new('ShaderNodeVectorMath'); mu.operation='MULTIPLY_ADD'; cb=N.new('ShaderNodeCombineXYZ'); fl=N.new('ShaderNodeMath'); fl.operation='MULTIPLY'; fl.inputs[1].default_value=7.31; L.new(oi.outputs['Random'],fl.inputs[0]); fr=N.new('ShaderNodeMath'); fr.operation='SNAP'; fr.inputs[1].default_value=1/16; L.new(fl.outputs[0],fr.inputs[0]); [L.new(fr.outputs[0],cb.inputs[i]) for i in range(3)]; L.new(tc.outputs['Object'],mu.inputs[0]); mu.inputs[1].default_value=(1/tile,)*3; L.new(cb.outputs[0],mu.inputs[2])
    def T(k,d): n=N.new('ShaderNodeTexImage'); n.image=img(f'{PH}/f/{name}/{name}_1K-JPG_{k}.jpg',d); n.projection='BOX'; n.projection_blend=0; L.new(mu.outputs[0],n.inputs[0]); return n
    c=T('Color',False); e=T('Emission',False); g=N.new('ShaderNodeNewGeometry'); s=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Normal'],s.inputs[0]); up=N.new('ShaderNodeMath'); up.operation='LESS_THAN'; up.inputs[1].default_value=.5; L.new(s.outputs[2],up.inputs[0])
    x=N.new('ShaderNodeMix'); x.data_type='RGBA'; L.new(up.outputs[0],x.inputs[0]); x.inputs[6].default_value=(.03,.03,.035,1); t=N.new('ShaderNodeMix'); t.data_type='RGBA'; t.blend_type='MULTIPLY'; t.inputs[0].default_value=1; t.inputs[7].default_value=(*[q*base for q in tint],1); L.new(c.outputs[0],t.inputs[6]); L.new(t.outputs[2],x.inputs[7]); L.new(x.outputs[2],b.inputs['Base Color']); b.inputs['Roughness'].default_value=rough
    v=N.new('ShaderNodeMix'); v.data_type='RGBA'; v.blend_type='MULTIPLY'; v.inputs[0].default_value=1; v.inputs[7].default_value=(*etint,1); L.new(e.outputs[0],v.inputs[6]); ad=N.new('ShaderNodeMix'); ad.data_type='RGBA'; ad.blend_type='ADD'; ad.inputs[0].default_value=1; ad.inputs[7].default_value=(*([q*.06 for q in fill] if fill else (0,0,0)),1); L.new(v.outputs[2],ad.inputs[6]); L.new(ad.outputs[2],b.inputs['Emission Color']); q=N.new('ShaderNodeMath'); q.operation='MULTIPLY'; q.inputs[1].default_value=es; L.new(up.outputs[0],q.inputs[0]); L.new(q.outputs[0],b.inputs['Emission Strength']); return m
def fmats(k=1.): return [facade_mat('Facade009',58,9*k,etint=(1,1,1.05)),facade_mat('Facade012',112,15*k,base=.35),facade_mat('Facade014',112,26*k,base=.25),facade_mat('Facade015',112,15*k,base=.4),facade_mat('Facade016',112,14*k,base=.5),facade_mat('Facade017',44,8*k,base=.4)]
def tower(r,w,d,h,mats,cap):
    """one of several silhouettes, joined"""
    k=r.random(); m=r.choice(mats); P=[]
    if k<.38 or h<45: P=[at(box(w,d,h,m)),at(box(w*.5,d*.4,4,cap),(0,0,h))]
    elif k<.68: a=r.uniform(.5,.7); b=r.uniform(.8,.92); P=[at(box(w,d,h*a,m)),at(box(w*.76,d*.76,h*b,m)),at(box(w*.5,d*.5,h,m)),at(box(w*.2,d*.2,h*.05,cap),(0,0,h))]
    elif k<.84:   # wedge crown
        o=box(w,d,h,m); [setattr(v.co,'z',h*.84) for v in o.data.vertices if v.co.z>1 and v.co.x<0]; P=[at(o)]
    else: P=[at(lathe([(w*.55,0),(w*.55,h*.9),(w*.45,h),(w*.1,h)],28,m,smooth=False))]
    if h>110: P.append(at(lathe([(.8,0),(.25,h*.18)],6,cap),(0,0,h)))
    return join(P,'tower')
def city(r,mats,cap,x0,x1,y0,y1,clear,grid=34,hf=None):
    out=[]
    for i in range(int(x0//grid),int(x1//grid)+1):
        for j in range(int(y0//grid),int(y1//grid)+1):
            x,y=i*grid+grid/2,j*grid+grid/2
            if clear(x,y): continue
            n=r.choice([1,1,2,3]); S_=[(0,0,24,24)] if n==1 else ([(-6.3,0,11.6,24),(6.3,0,11.6,24)] if n==2 else [(0,-6.3,24,11.6),(0,6.3,24,11.6)])
            for dx,dy,w,d in S_: out.append((x+dx,y+dy,w*r.uniform(.86,1),d*r.uniform(.86,1),hf(x,y,r)))
    return out
DX=22.; DY=255.; DH=132.
def build(f0,f1):
    sd=sundir(AZ,EL); set_fog(D=.0021,k=.012,amb=(.10,.085,.22),sun=(1.25,.42,.36),g=6,sundir=sd,base=0); sky('belfast_sunset_puresky',.42,6,sun_az=AZ,tint=(1.0,.70,1.15),sat=1.25,fogk=.85); sun(AZ,3,1.2,(1,.42,.30),1.)
    mats=fmats(); cap=mat('cap',(.04,.04,.05),.6); r=random.Random(12)
    rd=mat('asphalt',(.02,.02,.024),.22,spec=.6); link(mesh('gnd',[(-2500,-900,-.02),(2500,-900,-.02),(2500,3500,-.02),(-2500,3500,-.02)],[(0,1,2,3)],[rd]))
    H=lambda x,y:fbm(np.asarray(x,float)*.05,np.asarray(y,float)*.05,4)*.5*np.clip((30-np.hypot(x,y))/10,0,1)+.02; a=np.linspace(0,6.2832,97)[:-1]; R=np.linspace(0,30,40); A,B=np.meshgrid(a,R); X,Y=B*np.cos(A),B*np.sin(A); i=np.arange(X.size).reshape(X.shape); link(mesh('park',np.c_[X.ravel(),Y.ravel(),H(X,Y).ravel()],np.stack([i[:-1],np.roll(i[:-1],-1,1),np.roll(i[1:],-1,1),i[1:]],-1).reshape(-1,4)[:,::-1],[pbr('aerial_grass_rock',.25,tint=(.45,.6,.4))],smooth=True)); field(grass_mat('g',(.015,.03,.01),(.06,.13,.03),(.16,.24,.07)),[(.8,-17,.9,46,120000,-60,60)],H,3,(.05,.16),keep=lambda x,y:(np.hypot(x,y)<29)&(np.hypot(x,y)>2.6)&(np.abs(x-1)>1.5))
    pth=pbr('concrete_floor_worn_001',.3,tint=(.5,.5,.52),rough=.5); q=link(box(3,27,.09,pth)); q.location=(1,-16.4,0); link(lathe([(4.1,-.1),(4.1,.10),(2.6,.12),(2.55,.5),(2.2,.5),(2.1,.35),(.01,.4)],64,pth,smooth=False)); glo=emis('ringglow',(1,.62,.28),14); link(lathe([(2.63,.14),(2.66,.14),(2.66,.2),(2.63,.2)],64,glo))
    T=tree((0,0,.3),2.4,1.9); fm=emis('fest',(1,.66,.32),38); q=random.Random(3); sph=lathe([(.001,-.085),(.05,-.07),(.085,0),(.05,.07),(.001,.085)],8,fm); Q=[]
    for k in range(260): a_=q.uniform(0,6.283); rr=4.3*math.sqrt(q.random()); z=5.3+q.uniform(-1.4,5.2)*(1-rr/7.6); Q.append(at(sph,(rr*math.cos(a_)+.3,rr*math.sin(a_),z),scale=.7))
    link(join(Q,'fest')); point((0,-.6,6.8),1500,(1,.64,.30),1.6); [point((x,y,.7),160,(1,.62,.3),.2) for x,y in((-1.9,-1.9),(1.9,-1.9))]; area((8,-14,7),(0,0,5),(5,5),420,(.55,.65,1))
    tl=[o for o in bpy.data.objects if o.name.startswith('TREE')][0]
    for k in range(13):
        a_=k/13*6.283+.35; x,y=26*math.cos(a_),26*math.sin(a_)
        if y>-20: inst(T,(x,y,0),(0,0,k*2.1),1.0+.35*q.random())
    tw=lathe([(.09,0),(.06,4.2)],8,cap); gl=emis('plamp',(1,.70,.40),60); PL=[]
    for k in range(18): a_=k/18*6.283; x,y=31.5*math.cos(a_),31.5*math.sin(a_); PL+= [at(tw,(x,y,0)),at(lathe([(.001,-.2),(.22,0),(.001,.2)],10,gl),(x,y,4.3))]
    link(join(PL,'plamps'))
    for x,y in((14,20),(-14,20),(-24,-6),(24,-6)): point((x,y,4.3),1100,(1,.68,.38),.25)
    # skyline: rises from the ground on the beat, nearest first
    half=205.
    def clear(x,y): return (math.hypot(x,y)<48) or (abs(x)<13 and y<DY-30) or (DY-36<y<DY+46 and abs(x-DX)<half+22) or (abs(y)<9) or (abs(x+4)<60 and y<0)
    def hf(x,y,r):
        base=28+70*r.random()**1.6; d=math.hypot(x,y)
        if DY+46<=y<DY+260 and abs(x-DX)<260: base=60+120*r.random()
        if 48<y<DY-30 and abs(x-DX)<330: base=(46+34*r.random()) if (y<105 and abs(x-DX)>74) else (24+20*r.random() if y<105 else 12+17*r.random())
        if y>DY+260: base=80+190*r.random()**1.7
        if abs(x)>210: base*=1.15
        return base
    B=city(r,mats,cap,-560,640,-230,820,clear,34,hf); print('towers',len(B)); proto=[]
    for x,y,w,d,h in B:
        o=link(tower(r,w,d,h,mats,cap)); D_=math.hypot(x,y); t0=24.0+.125*round(clamp((D_-45)/420)*11)+.03*r.random(); o.location=(x,y,0)
        if D_>620: continue
        bake(o,f0,min(f1,int((t0+.75)*FPS)),lambda t,x=x,y=y,h=h,t0=t0:dict(loc=(x,y,-(h*1.22+6)*(1-back(prog(t,t0,t0+.5),1.25)))))
    red=emis('beacon',(1,.04,.02),90); bs=[]
    # 2026, built as skyscrapers
    dm=[facade_mat('Facade009',52,15,base=.12,fill=(.05,.16,.40),etint=(.75,.95,1.25)),facade_mat('Facade009',52,15,base=.12,fill=(.05,.16,.40),etint=(1.25,.72,.95)),facade_mat('Facade009',52,15,base=.12,fill=(.05,.16,.40),etint=(.72,1.0,1.25)),facade_mat('Facade009',52,15,base=.12,fill=(.05,.16,.40),etint=(1.25,.8,.6))]; D,_=digits('2026','unbounded-800',DH,34,.6,None,gap=.10,res=8,bseg=1); ln=emis('neon',(.45,.80,1.),13)
    for i,(o,x) in enumerate(D):
        o.data.materials.append(dm[i]); link(o); t0=25.0+.25*i; Z=lambda t,t0=t0:-(DH*1.1)*(1-back(prog(t,t0-.1,t0+.5),1.15)); bake(o,f0,f1,lambda t,x=x,Z=Z:dict(loc=(x+DX,DY,Z(t))))
        c=bpy.data.curves.new('ol','FONT'); c.body='2026'[i]; c.font=bpy.data.fonts.load(f'{ROOT}/fonts/unbounded-800.ttf',check_existing=True); c.fill_mode='NONE'; c.bevel_depth=.0005; e=bpy.data.objects.new('ol',c); link(e); dg=bpy.context.evaluated_depsgraph_get(); bb=np.array(e.bound_box); k=DH/(bb[:,1].max()-bb[:,1].min()); c.size=k; c.bevel_depth=1.25; dg.update(); me=bpy.data.meshes.new_from_object(e.evaluated_get(dg)); bpy.data.objects.remove(e); v=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',v); v=v.reshape(-1,3); v=np.c_[v[:,0]-(v[:,0].min()+v[:,0].max())/2,-v[:,2],v[:,1]-v[:,1].min()]; me.vertices.foreach_set('co',v.astype(np.float32).ravel()); me.materials.clear(); me.materials.append(ln); n=link(bpy.data.objects.new('ol',me)); bake(n,f0,f1,lambda t,x=x,Z=Z:dict(loc=(x+DX,DY-17.6,Z(t))))
        p=area((x+DX,DY-60,70),(x+DX,DY-120,0),(50,90),1,(.6,.85,1)); bakeval(p.data,f0,f1,lambda t,t0=t0:0 if t<t0 else 5000,'energy',p.data)
    # traffic
    wh=emis('head',(1,.88,.70),70); rdm=emis('tail',(1,.05,.02),55)
    def lane(axis,off,dirn,m,n,L_,sp,z=.6):
        q=random.Random(int(off*7)+n); o=link(join([at(box(*((1.5,3.2,.35) if axis=='y' else (3.2,1.5,.35)),m),((0,q.uniform(-L_,L_),z) if axis=='y' else (q.uniform(-L_,L_),0,z))) for _ in range(n)],'lane')); bake(o,f0,f1,lambda t:dict(loc=(off,dirn*sp*(t-25.5),0) if axis=='y' else (dirn*sp*(t-25.5),off,0)))
    for k in range(-14,17):
        c=k*34
        if abs(c)>40: 
            lane('y',c-2.5,1,wh,46,700,62); lane('y',c+2.5,-1,rdm,46,700,62)
        if c>40 or c<-40: lane('x',c-2.5,1,wh,46,600,58); lane('x',c+2.5,-1,rdm,46,600,58)
