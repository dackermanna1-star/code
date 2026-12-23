from kit import *
import lib,s_a,s_k
T0,T1=28.5,30.; AZ,EL=-9.,5.
def cam(t):
    u=prog(t,28.5,30.); a=1-(1-u)**2.2; return dict(pos=(lerp(.62,.42,a),lerp(-2.05,-1.38,a),lerp(.62,.36,a)),tgt=(lerp(.02,.06,a),0,lerp(.36,.30,a)),lens=lerp(33,38,a),fstop=lerp(1.6,1.3,a),focus=math.dist((lerp(.62,.42,a),lerp(-2.05,-1.38,a),lerp(.62,.36,a)),(.30,-.05,.3)),roll=lerp(2,0,a))
SX,SY=.33,-.05
def build(f0,f1):
    sd=sundir(AZ,EL); set_fog(D=.0013,k=.02,amb=(.36,.40,.56),sun=(1.9,1.0,.46),g=9,sundir=sd,base=0); sky('belfast_sunset_puresky',1.,8,sun_az=AZ,tint=(1.08,.96,.90),fogk=1.,cam_strength=.34); sun(AZ,EL,5.8,(1,.60,.30),.7)
    H=lambda x,y:fbm(np.asarray(x,float)*.12,np.asarray(y,float)*.12,8)*.35*np.clip(np.hypot(x,y)/6-.2,0,1)+fbm(np.asarray(x,float)*.9,np.asarray(y,float)*.9,9)*.05; terrain(H,-40,40,-8,72,300,pbr('forest_ground_04',.5,tint=(.9,.85,.75))); rad=np.hypot
    T=tree((-1.35,1.55,-.12),2.6,2.7); [tintmat(m,(1.15,1.05,.95)) for m in T.data.materials if 'leaves' not in m.name]
    field(grass_mat(),[(.5,-1.6,.35,40,150000,-60,60),(.36,-.1,.05,3,26000,-180,180)],H,2,(.05,.17),keep=lambda x,y:(rad(x-SX,y-SY)>.05)&(rad(x+1.35,y-1.55)>1.25)&(rad(x-.5,y+1.6)>.55))
    fl=list(asset('dandelion_01',[f'dandelion_01_{c}_LOD1' for c in 'abcde']).values()); scatter(fl,26,disc(7,1.0,.5,1.8),9,(.8,1.2),H)
    LV=s_a.olive_leaves(); par=empty((SX,SY,float(H([SX],[SY])[0])-.004),scale=1.32)
    for o,M,u in sapling(LV):
        n=inst(o,parent=par); L,q,s=M.decompose(); n.rotation_mode='QUATERNION'; n.rotation_quaternion=q
        def sc(t,u=u,s=s):
            g=out3(prog(t,28.35,29.1))
            if u==0: return dict(scale=(max(.02,g),)*3,loc=(0,0,0))
            k=back(prog(t,28.55+u*.5,28.95+u*.6),2.); return dict(scale=tuple(max(.001,k*x) for x in s),loc=(L[0]*g,L[1]*g,L[2]*g))
        bake(n,f0,f1,sc)
    bake(par,f0,f1,lambda t:dict(rot=(0,.04*math.sin(t*2.1),0)))
    S.cycles.sample_clamp_direct=2; mats=s_k.fmats(.30); cap=mat('cap',(.05,.05,.06),.6); r=random.Random(5)
    for k in range(120):
        a=math.radians(r.uniform(-48,44)); d=r.uniform(170,520); r.random(); h=(35+150*r.random()**1.8); o=s_k.tower(r,24,24,h,mats,cap)
        gp=abs(math.degrees(a)-AZ-1)
        if gp<11: bpy.data.objects.remove(o); o=s_k.tower(r,24,24,d*(.035+.055*(gp/11)**1.6+.03*r.random()),mats,cap)
        link(o); o.location=(d*math.sin(a),d*math.cos(a),-6); o.rotation_euler=(0,0,r.choice((0,.3)))
    link(mesh('gnd',[(-1500,60,-6),(1500,60,-6),(1500,2500,-6),(-1500,2500,-6)],[(0,1,2,3)],[mat('g2',(.06,.065,.07),.6)]))
    area((2.5,-3.5,2.2),(.2,0,.3),(1.6,1.2),120,(1,.88,.74)); area((-1.2,2.6,1.6),(.36,0,.3),(.8,.8),60,(1,.62,.32))
