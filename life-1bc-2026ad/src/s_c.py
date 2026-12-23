from kit import *
import lib
T0,T1=6.,8.5; AZ,EL=117.,15.
def cam(t):
    P=[(6.0,(-15,-19,1.5)),(6.7,(-9.5,-19.5,2.0)),(7.6,(-1.5,-20,2.7)),(8.05,(.2,-19,2.6)),(8.5,(-3.95,-12.6,1.45))]
    G=[(6.0,(3,10,6.5)),(6.7,(5,10,6.6)),(7.6,(6.6,10,6.4)),(8.05,(4.4,8,5.)),(8.5,(-5.2,-8.9,1.0))]
    u=t if t<8.05 else 8.05+.45*in3((t-8.05)/.45)*.999
    p,g=catmull(P,u),catmull(G,u); q=math.exp(-7*(t-6)) if t<8 else 0
    for h in(6.0,6.25,6.5,6.75,7.0,7.5): 
        if t>=h: q+=.5*math.exp(-14*(t-h))
    return dict(pos=(p[0]+.07*q*math.sin(t*83),p[1],p[2]+.09*q*math.cos(t*71)),tgt=g,lens=24,fstop=11 if t<8.05 else lerp(11,3,ss((t-8.05)/.45)),focus=None if t>8.2 else 24,roll=lerp(3,0,ss(prog(t,6,7.2))))
def ground(x,y,seed=3):
    d=np.hypot(x,y); n=fbm(x*.02,y*.02,seed)*5*np.clip(d/40-.3,0,1)+fbm(x*.12,y*.12,seed+1)*.7*np.clip(d/10-.3,0,1)+fbm(x*.6,y*.6,seed+2)*.06; return n*(1-np.exp(-((y-32)/14)**2)*np.exp(-(x/45)**8))+1.0*np.exp(-((y-38)/18)**2)
def castle(f0,f1,rise=None,snow=.5,flagcol=(.55,.02,.02)):
    a=asset('modular_fort_01'); K={k.replace('modular_fort_01_',''):v for k,v in a.items()}; out=[]
    if snow: 
        for o in K.values(): [snowify(m,snow) for m in o.data.materials]
    W=[('wall_thick_straight_01',(-20.5,22),0,1),('wall_thin_gate_01',(-6,22),0,1),('wall_thick_straight_02',(1.4,22),0,1),('wall_thick_straight_01',(-32,43),-68,1),('wall_thick_straight_02',(21.5,29),56,1)]
    def add(k,loc,rz,s,i):
        o=inst(K[k],(*loc,.2),(0,0,math.radians(rz)),s); h=K[k].dimensions[2]*(s if isinstance(s,(int,float)) else s[2]); out.append((o,loc,h,i)); return o
    TW=[((-24,25),(1.0,1.0,1.05),6.25),((19.5,25.5),(1.,1.,1.15),6.5),((-3,49),(1.35,1.35,2.35),7.0),((-33,58),(1.,1.,1.5),6.75),((31,46),(.95,.95,1.7),6.75),((13,56),(.8,.8,2.6),7.0)]
    for i,(k,l,r,s) in enumerate(W): add(k,l,r+90,s,6.02+.10*i)
    for l,s,h in TW: add('tower_round',l,30*l[0],s,h-.12)
    sl=pbr('roof_slates_03',.35,box=False,rough=.9); 
    if snow: snowify(sl,.45)
    for (l,s,h),(rr,hh) in zip(TW,((0,0),(0,0),(8.2,12),(6.2,9),(5.9,9),(5.0,11))):
        if not rr: continue
        n=40; v=[(rr*math.cos(6.2832*i/n),rr*math.sin(6.2832*i/n),0) for i in range(n+1)]+[(0,0,hh)]; f=[(i,i+1,n+1) for i in range(n)]; uv=[]
        for i in range(n): uv+=[(i/n*9,0),((i+1)/n*9,0),((i+.5)/n*9,3)]
        c=link(mesh('roof',v,f,[sl],uv=uv,smooth=False)); c.location=(*l,13.3*s[2]); out.append((c,l,None,h-.12,13.3*s[2]))
    fm=mat('banner',flagcol,.8); pm=mat('pole',(.05,.04,.03),.7)
    for k,(l,z,s) in enumerate((((-24,25),14.5,1.0),((19.5,25.5),16.,1.15),((-3,49),43.5,2.2),((13,56),45.5,1.9),((31,46),32,1.5))):
        p=link(lathe([(.06*s,0),(.05*s,4.6*s)],8,pm)); p.location=(*l,z-.6); g=wavy(link(flag(fm,3.6*s,1.7*s)),f0,f1,.25*s,11,2.4/s,k); g.location=(*l,z+3.*s); g.rotation_euler=(0,0,math.radians(18+k*7)); out+=[(p,l,None,7.1,z-.6),(g,l,None,7.1,z+3.*s)]
    if rise:
        for e in out:
            o,l,h,t0=e[:4]; z1=.2 if h else e[4]; dz=(h+2) if h else z1+6
            bake(o,f0,f1,lambda t,z1=z1,dz=dz,t0=t0,l=l:dict(loc=(l[0],l[1],z1-dz*(1-back(prog(t,t0,t0+.42),1.1)))))
    return out
def build(f0,f1):
    sd=sundir(AZ,EL); set_fog(D=.0055,k=.045,amb=(.50,.62,.82),sun=(1.35,1.12,.85),g=5,sundir=sd,base=-2); sky('table_mountain_1_puresky',.85,7,sun_az=AZ,sat=.75,tint=(.92,.98,1.08),fogk=.9); sun(AZ,EL,5.2,(1,.78,.54),.6)
    H=lambda x,y:ground(np.asarray(x,float),np.asarray(y,float)); terrain(H,-130,130,-40,160,300,pbr('snow_02',.3,val=1.9,sat=.25,tint=(.96,1.,1.10),rough=.9,bump=.8)); mountains(snowify(mat('mtn',(.13,.15,.18),.95),.62,scale=.004),1300,420,seed=21)
    T=tree((0,0,-.05),2.0,1.9); [snowify(m,.42) for m in T.data.materials if 'leaves' not in m.name]; [tintmat(m,(.85,.9,.75)) for m in T.data.materials if 'leaves' in m.name]
    castle(f0,f1,rise=True)
    st=pbr('castle_brick_07',.3,tint=(1.25,1.16,1.02),sat=.12,bump=1.6,snow=.36,val=1.25); D,_=digits('1066','uncial-antiqua-400',5.6,1.7,.08,st,gap=.03)
    for i,(o,x) in enumerate(D): link(o); t0=6.5+.125*i; bake(o,f0,f1,lambda t,x=x,t0=t0:dict(loc=(x+13.2,8.0,-.2+(45*(1-prog(t,t0-.14,t0+.03)) if t<t0+.03 else .22*abs(math.sin((t-t0-.03)*24))*math.exp(-10*(t-t0-.03)))),rot=(0,0,-.06)))
    gr=grass_mat('dead',(.08,.06,.03),(.30,.24,.13),(.70,.62,.42),.3); field(gr,[(-6,-19,1.0,60,26000,-60,60),(-4,-13,.8,30,14000,-60,60)],H,4,(.12,.42),w=.004,keep=lambda x,y:fbm(x*.25,y*.25,77,3)>.08)
    pit=list(asset('stone_fire_pit').values())[0]; snowify(pit.data.materials[0],.3); o=inst(pit,(-5.2,-8.9,float(H([-5.2],[-8.9])[0])-.03),(0,0,1),1.25); wood=pbr('wood_planks_dirt',1.2,tint=(.35,.28,.22))
    for k in range(6): a=k*1.05; q=link(lathe([(.05,0),(.045,.95)],8,wood)); q.location=(-5.2+.32*math.cos(a),-8.9+.32*math.sin(a),.12); q.rotation_euler=(-.55*math.sin(a)*-1,-.55*math.cos(a),0)
    p=point((-5.2,-8.9,1.05),420,(1,.42,.12),.35); bakeval(p.data,f0,f1,lambda t:420*(.8+.25*math.sin(t*31)+.15*math.sin(t*53+1)),'energy',p.data)
    bl=list(asset('rock_moss_set_01').values()); [snowify(m,.5) for m in bl[0].data.materials]; scatter(bl,26,disc(48,9,0,8,.8),5,(.4,1.1),H,keep=lambda x,y:abs(x+3)>7 or y>0)
