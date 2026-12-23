from kit import *
import lib
T0,T1=13.5,16.; AZ,EL=-38.,16.
def loco(f0,f1,xf):
    """1851-style express engine; runs along -Y, rail top z=0, origin under front buffer beam"""
    gr=mat('paint',(.012,.085,.045),.18,coat=1.); bk=mat('iron',(.018,.018,.02),.38,.6); br=mat('brass',(.95,.60,.22),.16,1.); rd=mat('red',(.42,.018,.012),.28,coat=.8); st=mat('steel',(.62,.62,.64),.22,1.); hot=emis('lamp',(1,.78,.45),260)
    R=empty(); P=[]
    def add(o,loc=(0,0,0),rot=(0,0,0),s=1): o=at(o,loc,rot,s); P.append(o); return o
    def cyl(r,l,m,seg=40): return lathe([(0.001,0),(r*.97,0),(r,.02),(r,l-.02),(r*.97,l),(.001,l)],seg,m)
    B=2.25 ; rx=(-math.pi/2,0,0)
    add(cyl(.74,1.25,bk),(0,.25,B),rx); add(cyl(.70,3.7,gr),(0,1.5,B),rx); [add(cyl(.725,.07,br),(0,y,B),rx) for y in(1.48,2.4,3.3,4.2,5.15)]
    door=lathe([(.62,0),(.60,-.05),(.40,-.11),(.12,-.14),(.001,-.14)][::-1],40,bk); add(door,(0,.25,B),(math.pi/2+math.pi,0,0)); add(cyl(.08,.1,br),(0,.03,B),rx); add(cyl(.655,.03,st),(0,.235,B),rx)
    for k in range(14): a=k/14*6.283; add(cyl(.028,.05,st,8),(.69*math.cos(a),.20,B+.69*math.sin(a)),rx)
    add(lathe([(.36,0),(.27,.12),(.235,.3),(.225,1.35),(.30,1.42),(.34,1.52),(.34,1.60),(.26,1.60),(.2,1.0)],36,bk),(0,.85,B+.62)); add(lathe([(.345,1.38),(.36,1.42),(.36,1.52),(.345,1.56)],36,br),(0,.85,B+.62))
    add(lathe([(.42,0),(.36,.1),(.34,.55),(.30,.78),(.18,.92),(.001,.96)],36,br),(0,3.0,B+.62)); add(lathe([(.16,0),(.13,.05),(.12,.4),(.2,.44),(.2,.5),(.001,.52)],24,br),(0,4.6,B+.66))
    add(bmod(box(1.75,1.5,1.55,gr),.05),(0,5.95,1.45)); add(bmod(box(2.05,1.55,1.5,gr),.04),(0,6.9,1.35)); add(bmod(box(2.3,2.0,.09,bk),.03),(0,6.9,3.62)); [add(box(.07,.07,.95,bk),(x,y,2.75)) for x in(-.95,.95) for y in(6.2,7.6)]; add(bmod(box(1.9,.06,.8,gr),.02),(0,6.18,2.82)); [add(cyl(.2,.05,br,28),(x,6.13,3.2),rx) for x in(-.5,.5)]; [add(cyl(.17,.08,hot,28),(x,6.12,3.2),rx) for x in()]
    add(bmod(box(2.45,.28,.42,rd),.03),(0,.0,1.05)); [add(cyl(.13,.42,st,24),(x,-.42,1.25),rx) for x in(-.87,.87)]; [add(cyl(.23,.06,st,28),(x,-.46,1.25),rx) for x in(-.87,.87)]
    add(bmod(box(2.2,7.6,.1,bk),.02),(0,.1+3.8,1.28)); [add(box(.09,7.8,.36,rd),(x,3.9,.93)) for x in(-.62,.62)]; [add(cyl(.26,.95,gr,30),(x,.75,.98),rx) for x in(-.98,.98)]; [add(cyl(.275,.05,br,30),(x,.72,.98),rx) for x in(-.98,.98)]
    add(lathe([(.10,0),(.21,.05),(.225,.34),(.19,.38)],30,br),(0,-.02,1.62),(math.pi/2,0,0)); add(cyl(.175,.05,hot,30),(0,-.33,1.62),rx); add(cyl(.11,.05,hot,24),(-.87,-.12,1.75),rx); add(cyl(.11,.05,hot,24),(.87,-.12,1.75),rx)
    for x in(-.75,.75): add(cyl(.018,6.,st,8),(x*1.06,.3,B+.42),rx)
    # tender
    add(bmod(box(2.2,3.6,1.5,gr),.05),(0,10.2,1.15)); add(box(2.0,3.3,.3,mat('coal',(.01,.01,.012),.6)),(0,10.2,2.6)); add(box(2.0,3.7,.2,bk),(0,10.2,.95))
    body=link(join([bake_mod(o) if o.modifiers else o for o in P],'loco')); body.parent=R
    def wheel(r,sp,m):
        q=[lathe([(r*.86,-.065),(r*.985,-.065),(r,-.05),(r,.05),(r*.985,.065),(r*.86,.065),(r*.86,-.065)],48,st),lathe([(r*.80,-.05),(r*.865,-.05),(r*.865,.05),(r*.80,.05),(r*.80,-.05)],48,m),at(cyl(r*.17,.2,m,24),(0,0,-.1))]
        for k in range(sp): q.append(at(box(r*.055,r*.72,.06,m,z0=False),(math.sin(k/sp*6.2832)*r*-.48,math.cos(k/sp*6.2832)*r*.48,0),(0,0,k/sp*6.2832)))
        q.append(at(box(r*.4,r*.32,.07,m,z0=False),(0,-r*.55,0))); o=join(q,'wheel'); v=np.empty(len(o.data.vertices)*3,np.float32); o.data.vertices.foreach_get('co',v); v=v.reshape(-1,3); o.data.vertices.foreach_set('co',np.c_[v[:,2],v[:,1],v[:,0]].ravel().astype(np.float32)); o.data.update(); return o
    big=wheel(1.0,18,rd); sm=wheel(.55,11,rd)
    WH=[(big,3.6,1.0),(sm,1.25,.55),(big,5.75,1.0),(sm,9.2,.55),(sm,11.3,.55)]
    for o,y,r in WH:
        for x in(-.76,.76):
            w=link(at(o)); w.parent=R; bake(w,f0,f1,lambda t,x=x,y=y,r=r:dict(loc=(x,y,r),rot=(-xf(t)/r,0,0)))
    rod=join([at(box(.05,2.15,.13,st),(0,0,-.065)),at(cyl(.14,.09,st,20),(-.045,1.075,0),(0,math.pi/2,0)),at(cyl(.14,.09,st,20),(-.045,-1.075,0),(0,math.pi/2,0))],'rod'); con=join([at(box(.05,2.9,.11,st),(0,-1.45,-.055))],'con')
    for sgn in(-1,1):
        o=link(at(rod)); o.parent=R; c=link(at(con)); c.parent=R
        def pin(t): a=-xf(t)/1.0; return (math.sin(a)*.42*1,-math.cos(a)*.42)
        bake(o,f0,f1,lambda t,s=sgn:dict(loc=(s*.90,4.675+pin(t)[0],1+pin(t)[1]))); 
        def cn(t,s=sgn): p=pin(t); return dict(loc=(s*.97,3.6+p[0],1+p[1]),rot=(math.asin((p[1]+.02)/2.9),0,0))
        bake(c,f0,f1,cn)
    for (x,y,z,e) in((0,-.7,1.62,900),): p=point((x,y,z),e,(1,.75,.42),.15); p.parent=R
    return R
TRK=7.0  # track x
def run(t): return 72-31*(t-13.5)-1.1*(t-13.5)**2 if t>13.5 else 72
def cam(t):
    P=[(13.5,(1.2,-15,1.1)),(14.6,(2.4,-14.5,1.35)),(15.3,(4.2,-14,1.45)),(16.,(6.6,-13.2,1.6))]; G=[(13.5,(4.5,20,5.2)),(14.6,(5.4,20,5.2)),(15.3,(6.2,10,3.8)),(16.,(7.0,4,1.75))]
    p,g=catmull(P,t),catmull(G,t); d=max(1,run(t)+13); q=.55/(1+d*.35)*.16+.012
    return dict(pos=(p[0]+q*math.sin(t*97),p[1],p[2]+q*math.sin(t*121+1)),tgt=g,lens=lerp(24,34,ss(prog(t,14.9,16.))),fstop=9,focus=max(4,min(30,d)),roll=lerp(-3,0,ss(prog(t,13.5,14.5)))+q*4*math.sin(t*60))
def kitpiece(K,k,x,z,y=0,ry=0): o=inst(K[k],(x,y,z),(0,0,ry)); return o
def factory(K,W,floors,nx,x0,y0,rz,seed,lit=.5,glow=(1,.55,.2)):
    """facade grid from the modular kit, joined into one mesh"""
    r=random.Random(seed); P=[]; 
    for f in range(floors):
        for i in range(nx):
            k=r.choice(W) if f else W[0]; wn=k.replace('wall_','')
            for n in(k,wn):
                if n in K: P.append(at(K[n],(i*3,0,f*3)))
    o=link(join([bake_mod(p) if p.modifiers else p for p in P],'facade')); o.location=(x0,y0,0); o.rotation_euler=(0,0,rz); return o
def build(f0,f1):
    sd=sundir(AZ,EL); set_fog(D=.0080,k=.035,amb=(.23,.185,.16),sun=(1.45,.78,.32),g=5,sundir=sd,base=0); sky('kloppenheim_07_puresky',.85,7,sun_az=AZ,tint=(1.15,.88,.62),sat=.6,fogk=1.4); sun(AZ,EL,5.,(1,.66,.34),1.2); area((-6,-26,10),(6,10,4),(14,10),2600,(1,.82,.62)); area((-7,-13,3),(8,9,9.5),(5,5),7500,(1,.74,.46))
    H=lambda x,y:(lambda n,tk:n*(1-tk)-.22*0+0*n-.32+.0*tk)(fbm(np.asarray(x,float)*.09,np.asarray(y,float)*.09,5)*.5+fbm(np.asarray(x,float)*.7,np.asarray(y,float)*.7,6)*.05,np.exp(-((np.asarray(x,float)-TRK)/3.2)**4))
    terrain(H,-90,110,-30,170,260,pbr('brown_mud_leaves_01',.4,tint=(.62,.55,.48),rough=.8)); T=tree((-3.6,2,-.35),2.15,2.3); [tintmat(m,(.62,.55,.42)) for m in T.data.materials]
    # track
    rl=mat('rail',(.42,.40,.38),.25,1.); prof=[(-.035,-.14),(.035,-.14),(.035,-.03),(.036,0),(-.036,0),(-.035,-.03)]
    for x in(-.76,.76): n=len(prof); v=[(TRK+x+a,y,b) for y in(-30,170) for a,b in prof]; link(mesh('rail',v,[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],[rl]))
    slp=bmod(box(2.6,.26,.16,pbr('wood_planks_dirt',.8,tint=(.34,.27,.22))),.02); r=random.Random(1); link(join([at(bake_mod(slp),(TRK+r.uniform(-.05,.05),-29+i*.72,-.30),(0,0,r.uniform(-.03,.03))) for i in range(270)],'sleepers'))
    gv=pbr('coast_sand_rocks_02',.8,tint=(.36,.32,.30),bump=1.5); v=[];f=[]; ys=np.linspace(-30,170,260); xs=np.linspace(-2.6,2.6,22)
    X,Y=np.meshgrid(xs,ys); Z=-.23-.45*np.clip((np.abs(X)-1.5)/1.1,0,1)**1.2+fbm(X*3,Y*3,12)*.05; i=np.arange(X.size).reshape(X.shape); link(mesh('ballast',np.c_[(X+TRK).ravel(),Y.ravel(),Z.ravel()],np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4),[gv],smooth=True))
    R=loco(f0,f1,run); bake(R,f0,f1,lambda t:dict(loc=(TRK+.012*math.sin(t*37),run(t),.012*math.sin(t*51)),rot=(0,.006*math.sin(t*23),0)))
    # gantry with riveted-iron year
    ir=pbr('rusty_metal_02',.5,tint=(.85,.62,.5),rough=.75,metal=.7,bump=.6); gy=9.; Pz=[]
    for x in(TRK-9.6,TRK+9.6):
        for dy in(-.5,.5): Pz.append(at(box(.28,.28,7.6,ir),(x,gy+dy,-.4)))
        for k in range(6): Pz.append(at(box(.1,1.5,.1,ir,z0=False),(x,gy,.5+k*1.2),(.85*(-1)**k,0,0)))
    for z in(6.1,7.1):
        for dy in(-.5,.5): Pz.append(at(box(19.6,.2,.24,ir),(TRK,gy+dy,z)))
    for k in range(20):
        for dy in(-.5,.5): Pz.append(at(box(.09,.09,1.45,ir,z0=False),(TRK-9.3+k*.98,gy+dy,6.72),(0,.75*(-1)**k,0)))
    link(join(Pz,'gantry')); num=pbr('metal_plate',.35,tint=(1.5,1.12,.78),rough=.6,metal=.45,bump=.8); D,_=digits('1851','ultra-400',4.6,1.1,.07,num,gap=.05); rv=lathe([(.001,.05),(.05,.035),(.07,0)][::-1],10,mat('rivet',(.75,.55,.38),.3,1.))
    for i,(o,x) in enumerate(D):
        link(o); t0=13.75+.125*i; me=o.data; vs=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',vs); vs=vs.reshape(-1,3)
        bake(o,f0,f1,lambda t,x=x,t0=t0:dict(loc=(TRK+x,gy,7.34+(26*(1-prog(t,t0-.12,t0+.04)) if t<t0+.04 else .16*abs(math.sin((t-t0-.04)*26))*math.exp(-10*(t-t0-.04)))),rot=(0,0,0)))
    # mills and chimneys
    K=asset('modular_factory_facade'); [tintmat(m,(.55,.42,.36)) for m in {m for o in K.values() if o.type=='MESH' for m in o.data.materials if m and 'glass' not in m.name.lower() and 'window' not in m.name.lower()}]
    W=['wall_window_tall_large_01','wall_window_tall_large_02','wall_window_tall_large_03']
    warm=emis('millglow',(1,.40,.10),2.1)
    for x0,y0,fl,nx,rz,s in((13,34,5,9,-.35,1),(-31,36,4,8,.25,2),(20,70,7,10,-.1,3),(-26,78,6,9,.1,4)):
        o=factory(K,W,fl,nx,x0,y0,rz,s); bk=link(box(nx*3,14,fl*3+.4,mat('wall',(.10,.055,.04),.9))); bk.location=Vector((x0,y0,0))+Matrix.Rotation(rz,3,'Z')@Vector((nx*1.5-1.5,7.25,0)); bk.rotation_euler=(0,0,rz)
        bb=np.array(o.bound_box); xa,xb=bb[:,0].min(),bb[:,0].max(); bk.location=Vector((x0,y0,0))+Matrix.Rotation(rz,3,'Z')@Vector(((xa+xb)/2,7.4,0))
        gl=link(mesh('glow',[(xa+.15,.32,.2),(xb-.15,.32,.2),(xb-.15,.32,fl*3-.2),(xa+.15,.32,fl*3-.2)],[(0,1,2,3)],[warm])); gl.location=(x0,y0,0); gl.rotation_euler=(0,0,rz)
        for q in range(3): rf=link(mesh('saw',[(0,0,0),(nx,0,0),(nx,14,0),(0,14,0),(0,0,2.6),(0,14,2.6)],[(1,2,5,4),(0,4,5,3),(0,1,4),(2,3,5)],[bk.data.materials[0]])); rf.location=Vector((x0,y0,fl*3+.4))+Matrix.Rotation(rz,3,'Z')@Vector((xa+q*nx,.3,0)); rf.rotation_euler=(0,0,rz)
    ch=pbr('red_brick_03',.45,box=True,tint=(.62,.45,.38))
    for x,y,h,r_ in CHIM: o=link(lathe([(r_*1.35,0),(r_*1.3,h*.08),(r_*1.05,h*.1),(r_*.72,h*.94),(r_*.95,h*.95),(r_*.95,h*.985),(r_*.75,h),(r_*.55,h),(r_*.5,h*.9)],28,ch)); o.location=(x,y,-.5)
CHIM=[(-13,40,30,1.9),(45,56,38,2.2),(-34,66,44,2.5),(-22,95,50,2.8),(64,86,42,2.4),(-58,120,56,3.)]
