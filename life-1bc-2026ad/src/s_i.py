from kit import *
import lib
T0,T1=20.,22.
RX,RY,RZ=37.,190.,-2.
def rise(t): u=max(0,t-20.42); return 34*u*u+13*u**3
def cam(t):
    u=prog(t,20,22); h=rise(t); q=.012+.055*ss(prog(t,20.0,20.5))*(1-.3*u); lk=lerp(48,46+h*.80,ss(prog(t,20.5,21.4)))
    return dict(pos=(lerp(4,6.2,u)+q*math.sin(t*113),lerp(-15.5,-13.2,ss(u)),1.7+q*math.sin(t*149+1)),tgt=(lerp(24,RX-5,ss(u)),RY,lk),lens=lerp(27,31,u),fstop=11,focus=60,roll=q*14*math.sin(t*67))
def rocket():
    W=mat('white',(.86,.86,.85),.35); K=mat('black',(.015,.015,.018),.4); G=mat('bell',(.25,.22,.2),.3,1.); R=empty(); r1,r2,r3=5.05,3.3,1.95
    seg=[(r1,0,6,W),(r1,6,13,K),(r1,13,30,W),(r1,30,36,K),(r1,36,44,W),(r1,44,47.5,K),(r1,47.5,64,W)]
    for r,a,b,m in seg: link(lathe([(r,a),(r,b)],48,m)).parent=R
    for a in range(4): 
        q=link(mesh('s',[(r1*1.004*math.cos(a*1.5708+x),r1*1.004*math.sin(a*1.5708+x),z) for z in(13,30) for x in np.linspace(0,.78,8)],[(i,i+1,i+9,i+8) for i in range(7)],[K])); q.parent=R
    for p,m in (([(r1,64),(r2,70)],W),([(r2,70),(r2,73)],K),([(r2,73),(r2,86)],W),([(r2,86),(r2,87.2)],K),([(r2,87.2),(r3,95.5)],W),([(r3,95.5),(r3,102.5)],mat('sm',(.7,.7,.72),.25,.8)),([(r3,102.5),(.35,105.6)],W),([(.32,105.6),(.32,109)],W),([(.32,109),(.02,110.8)],W)): link(lathe(p,40,m)).parent=R
    for a in range(4):
        c,s=math.cos(a*1.5708+.785),math.sin(a*1.5708+.785); f=link(mesh('fin',[(c*5,s*5,0),(c*8.6,s*8.6,0),(c*8,s*8,3),(c*5,s*5,9)],[(0,1,2,3)],[W])); f.parent=R; sh=link(lathe([(1.9,-1),(1.6,4),(.3,9)],20,W)); sh.location=(c*4.6,s*4.6,0); sh.parent=R
        b=link(lathe([(1.85,-5.2),(1.45,-3),(.8,-1),(.7,0)],24,G)); b.location=(c*3.6,s*3.6,0); b.parent=R
    return R
def truss(P,m,x,y,w,h,step,t=.35):
    for a in(-w/2,w/2):
        for b in(-w/2,w/2): P.append(at(box(t,t,h,m),(x+a,y+b,0)))
    n=int(h/step); L=math.hypot(w,step)
    for k in range(n):
        for a in(-w/2,w/2): P.append(at(box(w,t*.6,t*.6,m,z0=False),(x,y+a,k*step))); P.append(at(box(t*.6,w,t*.6,m,z0=False),(x+a,y,k*step))); P.append(at(box(L,t*.5,t*.5,m,z0=False),(x,y+a,(k+.5)*step),(0,math.atan2(step,w)*(-1)**k,0))); P.append(at(box(t*.5,L,t*.5,m,z0=False),(x+a,y,(k+.5)*step),(math.atan2(step,w)*(-1)**k,0,0)))
def build(f0,f1):
    fg=set_fog(D=.0011,k=.012,amb=(.028,.035,.075),sun=(.10,.06,.09),g=4,sundir=(.18,1,.02),base=-4); w=sky('qwantani_moonrise_puresky',.16,3,sun_az=160,tint=(.75,.72,1.35),fogk=.8); ig=lambda t:ss(prog(t,20.0,20.22))
    H=hills(z0=-8,shore=22,amp=.55); terrain(H,-90,90,-30,60,240,pbr('aerial_grass_rock',.25,tint=(.5,.5,.5))); sea(-4.6,6000,(.004,.008,.014),.10,.10,.9); T=tree((-1.4,3.5,-.1),2.3,1.9); field(grass_mat('g',(.02,.03,.01),(.09,.11,.03),(.30,.26,.12)),[(5,-15,.9,60,90000,-60,60)],H,3,(.12,.42))
    pad=mat('pad',(.035,.035,.04),.9); o=link(box(70,60,5,pad)); o.location=(RX-6,RY+8,-6); far=mat('shoreline',(.012,.013,.018),1.); link(mesh('coast',[(-900,RY+60,-5),(900,RY+60,-5),(900,RY+90,2.5),(-900,RY+90,2.5)],[(0,1,2,3)],[far]))
    rm=mat('lut',(.52,.05,.025),.55); P=[]; truss(P,rm,0,0,11,122,7.6,.55); [P.append(at(box(9,1.6,1.4,rm,z0=False),(-9,0,z))) for z in(20,34,48,62,76,90)]; P.append(at(box(14,2.2,1.2,rm),(3,0,122))); g=link(join(P,'lut')); g.location=(RX+16.5,RY+2,1)
    R=rocket(); bake(R,f0,f1,lambda t:dict(loc=(RX,RY,6.2+rise(t)),rot=(0,0,.4)))
    # flame body: emissive, soft-edged, gives real light and reflections
    fm=bpy.data.materials.new('flame'); fm.use_nodes=True; nt=fm.node_tree; N=nt.nodes; L=nt.links; N.clear(); lw=N.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value=.35; e=N.new('ShaderNodeEmission'); e.name='em'; e.inputs[0].default_value=(1,.55,.20,1); tr=N.new('ShaderNodeBsdfTransparent'); mx=N.new('ShaderNodeMixShader'); L.new(lw.outputs['Facing'],mx.inputs[0]); L.new(e.outputs[0],mx.inputs[1]); L.new(tr.outputs[0],mx.inputs[2]); ou=N.new('ShaderNodeOutputMaterial'); L.new(mx.outputs[0],ou.inputs[0]); bakeval(e.inputs[1],f0,f1,lambda t:150*ig(t)*(.92+.08*math.sin(t*190)),idb=nt)
    f=link(lathe([(4.2,0),(5.6,-8),(6.2,-22),(5.0,-48),(2.6,-74),(.05,-98)][::-1],28,fm)); f.visible_shadow=False; bake(f,f0,f1,lambda t:dict(loc=(RX,RY,2+rise(t)),scale=(1+.05*math.sin(t*170),1+.05*math.sin(t*170),max(.02,min(1.,ig(t)*(.06+rise(t)/98)))*(1+.04*math.sin(t*231)))))
    p=point((RX,RY-12,0),1,(1,.50,.18),6); bake(p,f0,f1,lambda t:dict(loc=(RX,RY-14,max(8,rise(t)-14)))); bakeval(p.data,f0,f1,lambda t:2.0e6*ig(t)*(.93+.10*math.sin(t*61)+.06*math.sin(t*103)),'energy',p.data)
    k=area((40,60,30),(0,2,4),(20,20),1,(1,.48,.18)); bakeval(k.data,f0,f1,lambda t:26000*ig(t)*(.92+.1*math.sin(t*57)),'energy',k.data)
    for x,y,z in((RX-50,RY-50,2),(RX+60,RY-50,2)): a=area((x,y,z),(RX,RY,70),(4,4),190000,(.8,.9,1.))
    mb=fg.nodes['fogcol']; bakeval(mb.inputs[7],f0,f1,lambda t:(.10+1.0*ig(t),.06+.36*ig(t),.09+.05*ig(t),1),idb=fg); n2=w.node_tree.nodes['fogcol']; bakeval(n2.inputs[7],f0,f1,lambda t:(.10+1.0*ig(t),.06+.36*ig(t),.09+.05*ig(t),1),idb=w.node_tree)
