from kit import *
import lib
T0,T1=22.,24.; AZ,EL=-122.,14.
E_DIR=sundir(9.5,15.5); ED,ER=3000.,350.
def cam(t):
    u=prog(t,22,24); a=1-(1-u)**2; push=in3(prog(t,23.5,24.)); p=(lerp(-3.4,1.2,a),lerp(-15.5,-12.4,a),lerp(1.0,1.9,a)); g=vlerp((lerp(1.2,3.2,a),14,lerp(3.6,4.9,a)),tuple(E_DIR*200),push)
    return dict(pos=p,tgt=g,lens=lerp(25,28,a)+push*170,fstop=lerp(9,16,u),focus=22,roll=lerp(-3.5,0,a))
PR=[]
r_=random.Random(2)
for k in range(17):
    y=-13.6+k*.78; x=-1.1+.55*math.sin(y*.19)+(.16 if k%2 else -.16); PR.append((x,y,.35*math.cos(y*.19)*.4+(.12 if k%2 else -.12)))
def moon(x,y,prints=False):
    x=np.asarray(x,float); y=np.asarray(y,float); z=fbm(x*.012,y*.012,3,6)*9*np.clip((np.hypot(x-2,y-8)-18)/70,0,1)+fbm(x*.11,y*.11,4,4)*.55+fbm(x*.9,y*.9,5,5)*.075; r=np.random.RandomState(6)
    for k in range(150):
        a=r.rand()*6.283; d=8+190*r.rand()**.6; cx,cy=2+d*math.cos(a),10+d*math.sin(a); R=(.5+7*r.rand()**4)*(1+d/70)
        if math.hypot(cx-4,cy-8)<R+9: continue
        q=np.hypot(x-cx,y-cy)/R; z=z+np.where(q<1.9,R*.17*np.where(q<1,(q*q-1)*1.0+.35,.35*np.exp(-((q-1)/.35)**2)),0)
    if prints:
        for px,py,ro in PR:
            c,s=math.cos(ro),math.sin(ro); u=(x-px)*c+(y-py)*s; v=-(x-px)*s+(y-py)*c; w=.062*(1+.18*np.sin((v/.17)*1.8)); d=np.hypot(u/w,v/.165); z=z-.06*(1/(1+np.exp((d-1)*14)))*(1+.32*np.sign(np.sin(v*150))*(d<.92))+.013*np.exp(-((d-1.22)/.16)**2)
    return z
def lander(foil,wh,dk):
    P=[]; n=8
    def octa(r,z0,z1,m,rz=.3927): P.append(at(lathe([(r*.96,z0),(r,z0+.05),(r,z1-.05),(r*.96,z1)],8,m,smooth=False),(0,0,0),(0,0,rz)))
    octa(2.15,1.3,3.0,foil); octa(1.2,3.0,3.35,dk); P.append(at(bmod(box(2.5,2.2,2.1,wh),.28),(0,0,3.3))); P.append(at(lathe([(1.15,-1.1),(1.2,1.1)],24,wh),(0,0,4.4),(math.pi/2,0,0))); P.append(at(bmod(box(1.3,1.0,1.1,foil),.2),(1.35,0,3.5))); P.append(at(bmod(box(1.1,1.1,1.0,dk),.15),(-1.35,0,3.6))); P.append(at(lathe([(.75,-1.05),(.45,-.3),(.3,0)],24,dk),(0,0,1.35)))
    for a in range(4):
        c,s=math.cos(a*1.5708+.785),math.sin(a*1.5708+.785)
        def rod(p,q,r,m): v=Vector(q)-Vector(p); o=lathe([(r,0),(r,v.length)],10,m); o.rotation_mode='QUATERNION'; o.matrix_basis=Matrix.Translation(p)@v.to_track_quat('Z','Y').to_matrix().to_4x4(); P.append(o)
        rod((c*2.1,s*2.1,2.9),(c*4.1,s*4.1,.25),.09,foil); rod((c*2.0-s*.8,s*2.0+c*.8,1.4),(c*3.6,s*3.6,.9),.05,foil); rod((c*2.0+s*.8,s*2.0-c*.8,1.4),(c*3.6,s*3.6,.9),.05,foil); P.append(at(lathe([(.001,-.02),(.46,0),(.48,.12),(.3,.2)],20,foil),(c*4.1,s*4.1,.12)))
    P.append(at(lathe([(.33,0),(.05,-.22),(.001,-.24)],24,wh),(.7,0,6.0),(1.2,0,.5)))
    return join([bake_mod(o) if o.modifiers else o for o in P],'lander')
def build(f0,f1):
    lib.FOG=None; flat_world((0,0,0),0); S.cycles.max_bounces=3; sun(AZ,EL,11,(1,.965,.92),.53); area((14,-22,16),(4,8,2),(24,16),1100,(.62,.76,1.))
    m=mat('regolith',(.17,.165,.158),.95,spec=.15); nt=m.node_tree; b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'); g=nt.nodes.new('ShaderNodeNewGeometry'); nz=nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=14; nz.inputs['Detail'].default_value=9; nz.inputs['Roughness'].default_value=.72; nt.links.new(g.outputs['Position'],nz.inputs['Vector']); bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.55; bp.inputs['Distance'].default_value=.05; nt.links.new(nz.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],b.inputs['Normal'])
    terrain(lambda x,y:moon(x,y)-np.where((x>-6.)&(x<8.)&(y>-15.)&(y<1.),.25,0),-190,190,-24,330,620,m); terrain(lambda x,y:moon(x,y,True),-6.2,8.2,-15.2,1.2,1250,m)
    for i,n in enumerate(('moon_rock_01','moon_rock_03','moon_rock_05')):
        a=[o for o in asset(n).values() if o.type=='MESH' and ('LOD1' in o.name or 'LOD' not in o.name)][:1]; [tintmat(q,(.8,.8,.8)) for q in a[0].data.materials]; dm=max(a[0].dimensions); scatter(a,60,disc(95,4,2,10,.8),20+i,(.12/dm,1.5/dm),moon,keep=lambda x,y:abs(x+1.1)>1.0 and not(-6<x-4<10 and 5<y<12))
    ch=mat('chrome',(.86,.86,.88),.2,.55,coat=.6); D,_=digits('1969','orbitron-900',4.4,1.5,.10,ch,gap=.12)
    for i,(o,x) in enumerate(D):
        link(o); t0=22.25+.25*i; z=float(moon([x+4.6],[9.])[0]); bake(o,f0,f1,lambda t,x=x,z=z,t0=t0:dict(loc=(x+4.6,9.,z-.12+9*(1-out3(prog(t,t0-.55,t0+.02)))+.05*math.exp(-5*max(0,t-t0))*abs(math.sin((t-t0)*9)) if t>t0-.56 else 60),rot=(0,0,-.05)))
    foil=mat('foil',(.95,.62,.20),.28,1.); nt=foil.node_tree; b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'); v=nt.nodes.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value=5; tc=nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Object'],v.inputs['Vector']); bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Distance'].default_value=.12; nt.links.new(v.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],b.inputs['Normal'])
    l=link(lander(foil,mat('hull',(.62,.62,.62),.5,.4),mat('dk',(.05,.05,.055),.5,.5))); l.location=(-10.5,17,float(moon([-10.5],[17.])[0])-.05); l.rotation_euler=(0,.02,.5)
    # Earth
    e=link(lathe([(ER*math.sin(a),-ER*math.cos(a)) for a in np.linspace(.001,math.pi-.001,90)],180,earth_mat(sundir(AZ,EL)))); e.location=E_DIR*ED; uvsphere(e,ER); e.rotation_euler=(.25,.15,math.radians(-65)); at_=link(atmo(ER*1.018,sundir(AZ,EL),(.25,.52,1.),2.2)); at_.location=e.location
def uvsphere(o,R):
    me=o.data; ul=me.uv_layers.new(); v=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',v); v=v.reshape(-1,3); vi=np.empty(len(me.loops),np.int32); me.loops.foreach_get('vertex_index',vi); ls=np.empty(len(me.polygons),np.int32); me.polygons.foreach_get('loop_start',ls); lt=np.empty(len(me.polygons),np.int32); me.polygons.foreach_get('loop_total',lt); u=np.arctan2(v[:,1],v[:,0])/6.283185+.5; w=np.arcsin(np.clip(v[:,2]/R,-1,1))/math.pi+.5; U=u[vi]; first=np.repeat(U[ls],lt); U=np.where(U-first>.5,U-1,np.where(U-first<-.5,U+1,U)); ul.data.foreach_set('uv',np.c_[U,w[vi]].astype(np.float32).ravel())
def earth_mat(sd,night=0.,day=1.,clouds=1.):
    E=ROOT+'/npm/package/example/'; m=mat('earth',(.1,.1,.1),.6,spec=.2); nt=m.node_tree; N=nt.nodes; L=nt.links; b=next(n for n in N if n.type=='BSDF_PRINCIPLED'); uv=N.new('ShaderNodeUVMap')
    def T(p,d=False): n=N.new('ShaderNodeTexImage'); n.image=img(E+p,d); n.interpolation='Cubic'; L.new(uv.outputs[0],n.inputs[0]); return n
    c=T('img/earth-blue-marble.jpg'); cl=T('clouds/clouds.png'); h=N.new('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value=1.15; h.inputs['Value'].default_value=1.7*day; L.new(c.outputs[0],h.inputs['Color']); x=N.new('ShaderNodeMix'); x.data_type='RGBA'; q=N.new('ShaderNodeMath'); q.operation='MULTIPLY'; q.inputs[1].default_value=clouds; L.new(cl.outputs['Alpha'],q.inputs[0]); L.new(q.outputs[0],x.inputs[0]); L.new(h.outputs[0],x.inputs[6]); x.inputs[7].default_value=(.9*day,.92*day,.95*day,1); L.new(x.outputs[2],b.inputs['Base Color'])
    if night:
        n=T('../../../cache/lights.png'); g=N.new('ShaderNodeNewGeometry'); dt=N.new('ShaderNodeVectorMath'); dt.operation='DOT_PRODUCT'; L.new(g.outputs['Normal'],dt.inputs[0]); dt.inputs[1].default_value=sd; r=N.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value=.10; r.inputs['From Max'].default_value=-.12; L.new(dt.outputs['Value'],r.inputs['Value']); pw=N.new('ShaderNodeGamma'); pw.inputs[1].default_value=1.0; L.new(n.outputs[0],pw.inputs[0]); hs=N.new('ShaderNodeMix'); hs.data_type='RGBA'; hs.blend_type='MULTIPLY'; hs.inputs[0].default_value=1; hs.inputs[7].default_value=(1.,.70,.38,1); L.new(pw.outputs[0],hs.inputs[6]); L.new(hs.outputs[2],b.inputs['Emission Color']); mu=N.new('ShaderNodeMath'); mu.operation='MULTIPLY'; mu.name='nightgain'; mu.inputs[1].default_value=night; L.new(r.outputs[0],mu.inputs[0]); L.new(mu.outputs[0],b.inputs['Emission Strength'])
    m['fog']=1; return m
def atmo(R,sd,col,gain,power=3.2,amb=.0):
    """limb glow: bright at grazing angles on the lit side"""
    m=bpy.data.materials.new('atmo'); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; L=nt.links; N.clear(); g=N.new('ShaderNodeNewGeometry'); d=N.new('ShaderNodeVectorMath'); d.operation='DOT_PRODUCT'; L.new(g.outputs['Normal'],d.inputs[0]); d.inputs[1].default_value=sd; r=N.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value=-.28; r.inputs['From Max'].default_value=.55; L.new(d.outputs['Value'],r.inputs['Value']); v=N.new('ShaderNodeVectorMath'); v.operation='DOT_PRODUCT'; L.new(g.outputs['Normal'],v.inputs[0]); L.new(g.outputs['Incoming'],v.inputs[1])
    def M(op,a,b_): n=N.new('ShaderNodeMath'); n.operation=op; [L.new(q,n.inputs[i]) if hasattr(q,'links') else setattr(n.inputs[i],'default_value',q) for i,q in enumerate((a,b_))]; return n.outputs[0]
    f=M('ABSOLUTE',v.outputs['Value'],0); rim=M('MULTIPLY',M('POWER',M('SUBTRACT',1,f),power),M('MINIMUM',M('MULTIPLY',f,6.),1)); s=M('MULTIPLY',rim,M('ADD',r.outputs[0],amb)); e=N.new('ShaderNodeEmission'); e.inputs[0].default_value=(*col,1); L.new(M('MULTIPLY',s,gain),e.inputs[1]); t=N.new('ShaderNodeBsdfTransparent'); a=N.new('ShaderNodeAddShader'); L.new(e.outputs[0],a.inputs[0]); L.new(t.outputs[0],a.inputs[1]); mx=N.new('ShaderNodeMixShader'); L.new(g.outputs['Backfacing'],mx.inputs[0]); L.new(a.outputs[0],mx.inputs[1]); L.new(t.outputs[0],mx.inputs[2]); o=N.new('ShaderNodeOutputMaterial'); L.new(mx.outputs[0],o.inputs[0]); m['fog']=1
    o=lathe([(R*math.sin(a),-R*math.cos(a)) for a in np.linspace(.001,math.pi-.001,90)],180,m); o.visible_shadow=False; return o
