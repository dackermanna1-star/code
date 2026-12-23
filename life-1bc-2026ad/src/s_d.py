from kit import *
import lib,s_c
T0,T1=8.5,10.5
FIRES=[(-14,33,3,5200),(9,36,3,6500),(-3,30,2,3000),(27,34,3,4200),(-29,40,3,3600)]
def cam(t):
    u=prog(t,8.5,10.5); a=out3(prog(t,8.5,9.3)); p=vlerp((-5.0,-11.3,1.35),(1.2,-15.6,1.5),a); g=vlerp((-5.2,-8.9,1.1),(-1.7,6,5.4),a); w=ss(u); p=(p[0]-2.3*w,p[1]-3.6*w,p[2]+1.1*w); g=(g[0]-.6*w,g[1],g[2]+.9*w)
    q=.10*math.exp(-8*(t-9.0)) if t>=9 else 0; q+=.10*math.exp(-8*(t-10)) if t>=10 else 0
    return dict(pos=(p[0],p[1],p[2]+q*math.sin(t*70)),tgt=g,lens=26,fstop=lerp(2.5,8,a),focus=lerp(2.6,20,a),roll=-2*u)
def build(f0,f1):
    fg=set_fog(D=.0105,k=.06,amb=(.030,.026,.045),sun=(.80,.17,.035),g=7,sundir=(-.05,1,.05),base=-1); sky('kloppenheim_07_puresky',.16,3,sun_az=150,sat=.5,tint=(.8,.75,1.1),fogk=.8)
    H=lambda x,y:s_c.ground(np.asarray(x,float),np.asarray(y,float)); terrain(H,-130,130,-40,160,260,pbr('brown_mud_leaves_01',.35,tint=(.75,.68,.66),rough=.75)); T=tree((0,0,-.05),2.05,1.9); [tintmat(m,(.45,.40,.38)) for m in T.data.materials]
    s_c.castle(f0,f1,None,snow=0,flagcol=(.03,.03,.035)); area((-16,-14,14),(0,6,3),(10,10),900,(.45,.6,1)); 
    for k,(x,y,z,e) in enumerate(FIRES): p=point((x,y,z),e,(1,.33,.07),1.2); bakeval(p.data,f0,f1,lambda t,e=e,k=k:e*(.8+.22*math.sin(t*23+k*2)+.14*math.sin(t*41+k)),'energy',p.data)
    # charred numerals with ember cracks
    m=mat('char',(.018,.015,.014),.85); nt=m.node_tree; N=nt.nodes; L=nt.links; b=next(n for n in N if n.type=='BSDF_PRINCIPLED'); tc=N.new('ShaderNodeTexCoord'); vo=N.new('ShaderNodeTexVoronoi'); vo.feature='DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value=.85; nz=N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=2.2; nz.inputs['Detail'].default_value=6; L.new(tc.outputs['Object'],nz.inputs['Vector']); av=N.new('ShaderNodeVectorMath'); av.operation='MULTIPLY_ADD'; L.new(nz.outputs[1],av.inputs[0]); av.inputs[1].default_value=(.7,.7,.7); L.new(tc.outputs['Object'],av.inputs[2]); L.new(av.outputs[0],vo.inputs['Vector']); r=N.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=0; e[0].color=(1,1,1,1); e[1].position=.035; e[1].color=(0,0,0,1); L.new(vo.outputs[0],r.inputs[0]); mu=N.new('ShaderNodeMath'); mu.operation='MULTIPLY'; mu.name='glow'; ba=N.new('ShaderNodeMath'); ba.inputs[1].default_value=.035; L.new(r.outputs[0],ba.inputs[0]); L.new(ba.outputs[0],mu.inputs[0]); mu.inputs[1].default_value=22; b.inputs['Emission Color'].default_value=(1,.17,.025,1); L.new(mu.outputs[0],b.inputs['Emission Strength'])
    bp=N.new('ShaderNodeBump'); bp.inputs['Distance'].default_value=.12; L.new(vo.outputs[0],bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal']); bakeval(mu.inputs[1],f0,f1,lambda t:14+30*math.exp(-3.5*((t-8.5)%.5 if t>=9 else 1))+5*math.sin(t*17),idb=nt)
    D,_=digits('1348','almendra-700',6.0,1.5,.05,m,gap=.05)
    for i,(o,x) in enumerate(D): link(o); o.location=(x-10.5,8.5,-.15); o.rotation_euler=(0,(-.03,.02,-.02,.05)[i],.08)
    pit=list(asset('stone_fire_pit').values())[0]; inst(pit,(-5.2,-8.9,float(H([-5.2],[-8.9])[0])-.03),(0,0,1),1.25); wood=pbr('wood_planks_dirt',1.2,tint=(.2,.15,.12))
    for k in range(6): a=k*1.05; q=link(lathe([(.05,0),(.045,.95)],8,wood)); q.location=(-5.2+.32*math.cos(a),-8.9+.32*math.sin(a),.12); q.rotation_euler=(.55*math.sin(a),-.55*math.cos(a),0)
    p=point((-5.2,-8.9,1.05),260,(1,.38,.09),.35); bakeval(p.data,f0,f1,lambda t:260*(.8+.25*math.sin(t*31)+.15*math.sin(t*53+1)),'energy',p.data)
    gr=grass_mat('dead',(.03,.022,.012),(.10,.08,.05),(.22,.18,.12),.3); field(gr,[(-3,-17.5,.8,45,50000,-60,60)],H,4,(.12,.45),keep=lambda x,y:fbm(x*.25,y*.25,77,3)>-.05)
    for k,(x,y,rz) in enumerate(((6.5,-3,.3),(8.8,-1.2,1.1),(-13,1,.2),(12,3,-.5))):   # grave markers
        w=pbr('wood_planks_dirt',1.,tint=(.5,.45,.42)); z=float(H([x],[y])[0]); a=link(box(.16,.12,1.9,w)); a.location=(x,y,z-.2); a.rotation_euler=(.05,.09*(-1)**k,rz); c=link(box(.95,.12,.15,w)); c.location=(x,y-.03,z+1.05); c.rotation_euler=(.05,.09*(-1)**k,rz)
