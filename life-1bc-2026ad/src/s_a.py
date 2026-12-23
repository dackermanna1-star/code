from kit import *
import lib
T0,T1=0.,6.; AZ,EL=-9.,5.5
FALL=4.45
def day(t):  # time-lapse phase in turns
    u=prog(t,4.0,6.0); return 3.0*(u+.12*math.sin(2*math.pi*u)*0) if t>4 else 0
def sunpos(t):
    d=day(t); a=2*math.pi*d; el=EL+ (62*math.sin(a) if math.sin(a)>0 else 40*math.sin(a)); az=AZ+ (d%1)*360; return az,el
def light(t): az,el=sunpos(t); return ss((el+3)/9)
def cam(t):
    P=[(0,(.34,-.60,.10)),(1.1,(.20,-.66,.15)),(1.9,(.55,-1.9,.5)),(2.75,(1.9,-10.5,1.35)),(3.4,(2.5,-14.,1.75)),(4.3,(2.2,-16.,2.1)),(6.05,(-1.6,-17.5,2.8))]
    G=[(0,(0,0,.13)),(1.1,(0,0,.2)),(1.9,(0,1,.42)),(2.75,(.1,9,2.6)),(3.4,(0,10,3.3)),(4.3,(0,10,3.6)),(6.05,(0,9,4.4))]
    p=catmull(P,t); g=catmull(G,t); d=math.dist(p,(0,0,.2)); fo=lerp(d,math.dist(p,(0,12,3)),ss(prog(t,1.9,2.9)))
    fs=lerp(3.2,3.5,prog(t,0,1.5)) if t<1.9 else lerp(3.2,8,prog(t,1.9,3))
    sh=.10*math.exp(-6*(t-5.0)) if t>5 else 0; p=(p[0]+sh*math.sin(t*90),p[1],p[2]+sh*math.cos(t*77))
    return dict(pos=p,tgt=g,lens=lerp(40,25,ss(prog(t,.9,2.8))),fstop=fs*(.18 if t<1.0 else lerp(.18,1,ss(prog(t,1.0,2.6)))),focus=fo,roll=lerp(-2.5,0,ss(prog(t,0,3))))
def build(f0,f1):
    sd=sundir(AZ,EL); fg=set_fog(D=.0045,k=.035,amb=(.30,.40,.58),sun=(1.9,1.02,.48),g=9,sundir=sd,base=-8)
    w=sky('belfast_sunset_puresky',1.,8,sun_az=AZ,tint=(1.08,.98,.92),fogk=1.4); sl=sun(AZ,EL,5.5,(1,.60,.30),.7)
    gm=pbr('aerial_grass_rock',.22,sat=1.15,val=1.0); H=hills(); terrain(H,-160,160,-40,200,420,gm); sea(-25); mountains(mat('mtn',(.16,.17,.16),.95,spec=.1),1500,300)
    Z=lambda x,y:H(np.asarray(x,float),np.asarray(y,float))
    gr=grass_mat(); rad=np.hypot
    field(gr,[(.3,-.6,.3,9,70000,-60,60),(.6,-3,.6,8,40000,-60,60),(2.2,-16.5,.9,95,330000,-52,50)],H,1,keep=lambda x,y:(rad(x,y+.0)>.12+.10*np.sin(np.arctan2(y,x)*3)),hf=lambda x,y:(.30+.70*np.clip((rad(x-.1,y+.2)-.55)/2.4,0,1))*(.28+.72*np.clip((rad(x-.3,y+.62)-.12)/.34,0,1))*(.30+.70*np.clip((rad(x-.6,y+2.1)-.2)/1.3,0,1)))
    fl=list(asset('dandelion_01',[f'dandelion_01_{c}_LOD1' for c in 'abcde']).values()); scatter(fl,120,disc(13,1.2,0,-5),9,(1.1,1.9),H)
    area((9,-22,9),(2,12,3),(18,10),2600,(1,.86,.74))
    olv=[at(o,(0,0,0)) for o in []]; T=tree((0,0,-.05),.01); 
    for x,y,s,r in((-15,70,1.7,1),(24,52,1.6,2.2),(33,64,1.9,.4),(46,48,1.5,4),(-52,60,2.,3),(15,68,1.5,5)): inst(T,(x,y,float(Z([x],[y])[0])-.1),(0,0,r),s)
    # seedling
    LV=olive_leaves(); par=empty((0,0,float(Z([0.],[0.])[0])-.004)); 
    for o,M,u in sapling(LV):
        n=inst(o,parent=par); L,q,s=M.decompose(); n.location=L; n.rotation_mode='QUATERNION'; n.rotation_quaternion=q
        def sc(t,u=u,s=s):
            if u==0: k=out3(prog(t,.12,.95)); return dict(scale=(max(.02,k),)*2+(max(.001,k),),loc=(0,0,0))
            k=back(prog(t,.32+u*.55,.75+u*.62),2.2); g=out3(prog(t,.12,.95)); return dict(scale=tuple(max(.001,k*x) for x in s),loc=(L[0]*g,L[1]*g,L[2]*g))
        bake(n,max(f0,0),min(f1,60),sc) if f0<60 else [setattr(n,a,b) for a,b in zip(('scale','location'),(s,L))]
    bake(par,f0,f1,lambda t:dict(scale=lerp(.84,5.3,ss(prog(t,1.6,3.4)))*(1 if t<4.15 else max(.001,1-prog(t,4.15,4.35))),rot=(0,.05*math.sin(t*2.1),0)))
    def grow(t): u=prog(t,4.08,5.9); return .001 if t<4.08 else 1.75*(.16+.84*(ss(u)*.8+.2*u))*min(1,prog(t,4.08,4.2)+.2)
    bake(T,f0,f1,lambda t:dict(scale=grow(t),rot=(0,0,1.9+.0*t)))
    # temple
    mb=marble('temple',(.86,.80,.70),(.55,.47,.38),.35,.55,dirt=1.); st=marble('steps',(.74,.69,.61),(.4,.35,.3),.3,.7,dirt=1.4)
    loc,rz=(-26,40),.45; z=float(Z([loc[0]],[loc[1]+8])[0])-.7; R=Matrix.Translation((*loc,z))@Matrix.Rotation(rz,4,'Z')
    parts=temple_parts(mb,st); objs=[]
    for o,l,r,k in parts:
        n=link(bpy.data.objects.new(k,o.data)); 
        for md in o.modifiers: b=n.modifiers.new('b','BEVEL'); b.width=md.width; b.segments=1; b.limit_method='ANGLE'
        n.matrix_world=R@Matrix.Translation(l); objs.append((n,k))
    # 1 BC in marble
    nm=marble('one',(.90,.86,.79),(.42,.35,.29),.5,.28,dirt=.35); ds,_=digits('1 BC','cinzel-decorative-900',5.2,1.5,.07,nm); num=[]
    for o,x in ds:
        zz=float(Z([x+2.6],[12.])[0])-.25; link(o); num.append((o,(x+2.6,12,zz)))
    for i,(o,l) in enumerate(num):
        bake(o,f0,f1,lambda t,l=l,i=i:dict(loc=(l[0],l[1],l[2]-1.6*in3(prog(t,4.55,5.0))),rot=((-1)*math.radians(97)*in3(prog(t,4.25+i*.05,4.85+i*.05)),0,.0+.12*(i-1)*prog(t,4.25,4.85))))
    sm=marble('old',(.70,.61,.49),(.25,.2,.16),.6,.75,dirt=1.6,bump=.7); d2,_=digits('476','cinzel-decorative-900',6.0,1.9,.05,sm,gap=.04)
    for i,(o,x) in enumerate(d2):
        link(o); zz=-.3; t_=4.80+i*.10
        bake(o,f0,f1,lambda t,x=x,t_=t_,i=i:dict(loc=(x+10.2,10.5,(zz+60*(1-prog(t,t_-.16,t_+.04))**1.0) if t<t_+.04 else zz+.25*abs(math.sin((t-t_-.04)*22))*math.exp(-9*(t-t_-.04))),rot=(0,.05*(i-1)*(1 if t>t_ else 0),0)) if t>t_-.2 else dict(loc=(x+10.2,10.5,200),rot=(0,0,0)))
    # collapse
    if f1>FALL*FPS: collapse(objs,Z,R,f0,f1)
    # time-lapse light
    if f1>=119:
        bake(sl,f0,f1,lambda t:dict(quat=(lambda a,e:sundir(a,e if e>1.5 else max(12,-e)))(*sunpos(t)).to_track_quat('Z','Y')))
        L=sl.data; bakeval(L,f0,f1,lambda t:lerp(1.1,5.5*(1+.4*ss(sunpos(t)[1]/40)),light(t)) if t>4 else 5.5,'energy',L)
        def scol(t): k=ss(sunpos(t)[1]/28); return vlerp((.35,.5,1),vlerp((1,.60,.30),(1,.93,.82),k),light(t))
        bakeval(L,f0,f1,scol,'color',L); nt=w.node_tree
        for n in('bg',): bakeval(nt.nodes[n].inputs[1],f0,f1,lambda t:.16+.88*light(t),idb=nt)
        r0=nt.nodes['rot'].inputs['Rotation'].default_value[2]; bakeval(nt.nodes['rot'].inputs['Rotation'],f0,f1,lambda t:(0,0,r0-(t-4)*.9 if t>4 else r0),idb=nt)
        def fa(t): k=light(t); h=ss(sunpos(t)[1]/28); return (*vlerp((.05,.075,.15),vlerp((.30,.40,.58),(.55,.66,.82),h),k),1)
        def fsn(t): k=light(t); h=ss(sunpos(t)[1]/28); return (*vlerp((.05,.075,.15),vlerp((1.9,1.02,.48),(.9,.88,.85),h),k),1)
        for ng in (fg,nt):
            m=ng.nodes['fogcol']; bakeval(m.inputs[6],f0,f1,fa,idb=ng); bakeval(m.inputs[7],f0,f1,fsn,idb=ng)
def collapse(objs,Z,R,f0,f1):
    """bullet rigid bodies, baked to keyframes"""
    cache=f'{ROOT}/cache/collapse.npz'; col=[o for o,k in objs if k!='step']; stp=[o for o,k in objs if k=='step']
    n0=int(FALL*FPS); N=60
    if not os.path.exists(cache):
        sc=S; bpy.ops.rigidbody.world_add(); rw=sc.rigidbody_world; c=bpy.data.collections.new('rb'); rw.collection=c; rw.point_cache.frame_start=1; rw.point_cache.frame_end=400; rw.substeps_per_frame=20; rw.solver_iterations=20; rw.time_scale=2.7
        r=random.Random(3); ground=link(box(200,200,2)); ground.location=(0,40,R.translation.z-1.9+.0)
        def add(o,t,shape,mass=1.,fr=.7): c.objects.link(o); o.rigid_body.type=t; o.rigid_body.collision_shape=shape; o.rigid_body.mass=mass; o.rigid_body.friction=fr; o.rigid_body.restitution=.05; o.rigid_body.use_margin=True; o.rigid_body.collision_margin=.005
        add(ground,'PASSIVE','BOX'); [add(o,'PASSIVE','CONVEX_HULL') for o in stp]
        for o in col: add(o,'ACTIVE','CONVEX_HULL',{'col':6,'ent':3,'ped':8}.get(o.name.split('.')[0],3)); o.rigid_body.use_deactivation=False
        ram=[]
        for k in range(3):   # unseen push: a kinematic wall sweeping through the colonnade
            b=link(box(24,.6,3.)); b.rotation_euler=R.to_euler(); add(b,'PASSIVE','BOX'); b.rigid_body.kinematic=True; ram.append(b)
            y0=-4-k*0; 
            for f,(ly,lz) in {1:(28+k*2.0,6.2),4+k*2:(28+k*2.0,6.2),16+k*5:(15-k*9,6.2)}.items(): b.location=R@Vector((0,ly if k else ly,lz+(0 if f<100 else 0))); b.keyframe_insert('location',frame=f)
        out=np.zeros((N*1+1,len(col),7),np.float32); dg=bpy.context.evaluated_depsgraph_get()
        for f in range(1,N+2):
            sc.frame_set(f); dg=bpy.context.evaluated_depsgraph_get()
            for i,o in enumerate(col): l,q,_=o.evaluated_get(dg).matrix_world.decompose(); out[f-1,i]=(*l,*q)
        np.savez(cache,m=out); bpy.ops.rigidbody.world_remove()
        for b in ram+[ground]: bpy.data.objects.remove(b)
    m=np.load(cache)['m']
    for i,o in enumerate(col):
        o.rotation_mode='QUATERNION'; pq=None
        for f in range(max(f0-1,n0-1),f1+2):
            k=min(max(f-n0,0),N); q=m[k,i,3:]; 
            if pq is not None and np.dot(pq,q)<0: q=-q
            pq=q; o.location=m[k,i,:3]; o.rotation_quaternion=q; o.keyframe_insert('location',frame=f); o.keyframe_insert('rotation_quaternion',frame=f)
        linear(o)
