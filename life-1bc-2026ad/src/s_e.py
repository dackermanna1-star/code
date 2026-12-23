from kit import *
import lib
T0,T1=10.5,13.5; AZ,EL=0.,3.2
def cam(t):
    P=[(10.5,(-1.0,-46,2.2)),(11.5,(1.5,-40,2.0)),(12.3,(7,-30,2.6)),(13.5,(11,-22,3.6))]
    G=[(10.5,(-.5,60,5.6)),(11.5,(1,60,6.5)),(12.3,(8,60,8.5)),(13.5,(12.5,60,10.))]
    p,g=catmull(P,t),catmull(G,t); sw=.22*math.sin(t*2.6)
    return dict(pos=(p[0],p[1],p[2]+sw),tgt=(g[0],g[1],g[2]+sw*.6),lens=lerp(58,25,io3(prog(t,11.0,12.35))),fstop=11,focus=50,roll=1.6*math.sin(t*1.9+.6))
def ship_x(t): return -1-13*(t-10.5)
def ocean(f0,f1,size=70,res=15,rep=5,scale=1.5,wind=11,seed=2):
    m=mat('ocean',(.006,.022,.030),.09,spec=.6); nt=m.node_tree; N=nt.nodes; L=nt.links; b=next(n for n in N if n.type=='BSDF_PRINCIPLED'); at_=N.new('ShaderNodeVertexColor'); at_.layer_name='foam'; g=N.new('ShaderNodeNewGeometry'); nz=N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=2.2; nz.inputs['Detail'].default_value=8; nz.inputs['Roughness'].default_value=.7; L.new(g.outputs['Position'],nz.inputs['Vector']); mu=N.new('ShaderNodeMath'); mu.operation='MULTIPLY'; L.new(at_.outputs[0],mu.inputs[0]); r=N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.42; r.color_ramp.elements[1].position=.68; L.new(nz.outputs[0],r.inputs[0]); L.new(r.outputs[0],mu.inputs[1]); cl=N.new('ShaderNodeMath'); cl.operation='MULTIPLY'; cl.inputs[1].default_value=2.2; cl.use_clamp=True; L.new(mu.outputs[0],cl.inputs[0])
    x=N.new('ShaderNodeMix'); x.data_type='RGBA'; L.new(cl.outputs[0],x.inputs[0]); x.inputs[6].default_value=(.006,.022,.030,1); x.inputs[7].default_value=(.75,.78,.8,1); L.new(x.outputs[2],b.inputs['Base Color']); rr=N.new('ShaderNodeMix'); L.new(cl.outputs[0],rr.inputs[0]); rr.inputs[2].default_value=.08; rr.inputs[3].default_value=.7; L.new(rr.outputs[0],b.inputs['Roughness'])
    bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.25; bp.inputs['Distance'].default_value=.15; n2=N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=1.7; n2.inputs['Detail'].default_value=6; n2.noise_dimensions='4D'; L.new(g.outputs['Position'],n2.inputs['Vector']); L.new(n2.outputs[0],bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal']); bakeval(n2.inputs['W'],f0,f1,lambda t:t*.9,idb=nt)
    o=link(mesh('ocean',[(0,0,0),(1,0,0),(1,1,0),(0,1,0)],[(0,1,2,3)],[m])); md=o.modifiers.new('o','OCEAN'); md.geometry_mode='GENERATE'; md.spatial_size=size; md.resolution=res; md.viewport_resolution=res; md.repeat_x=rep; md.repeat_y=rep; md.wave_scale=scale; md.wind_velocity=wind; md.choppiness=1.25; md.wave_alignment=.35; md.wave_direction=math.radians(200); md.damping=.4; md.random_seed=seed; md.use_foam=True; md.foam_layer_name='foam'; md.foam_coverage=.12; md.use_normals=False
    for f in(f0-1,f1+1): md.time=f/FPS*1.25; md.keyframe_insert('time',frame=f)
    linear(o); o.location=(-size*rep/2,-70,0); return o
def ship(name,parts_scale=1.,sail_glow=.55):
    a=asset(name); e=empty(); 
    for k,o in a.items():
        if o.type!='MESH': continue
        n=link(o); n.parent=e
        if 'sail' in k:
            for m in o.data.materials:
                nt=m.node_tree; b=next(q for q in nt.nodes if q.type=='BSDF_PRINCIPLED'); out=next(q for q in nt.nodes if q.type=='OUTPUT_MATERIAL'); tr=nt.nodes.new('ShaderNodeBsdfTranslucent'); s=b.inputs['Base Color']
                if s.links: nt.links.new(s.links[0].from_socket,tr.inputs[0])
                mx=nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value=sail_glow; nt.links.new(b.outputs[0],mx.inputs[1]); nt.links.new(tr.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],out.inputs[0])
    return e
def build(f0,f1):
    sd=sundir(AZ,EL); set_fog(D=.0019,k=.05,amb=(.42,.30,.34),sun=(2.0,.92,.32),g=14,sundir=sd,base=0); sky('the_sky_is_on_fire',.95,9,sun_az=AZ,tint=(1.1,.9,.86),fogk=1.0); sun(AZ,EL,5.,(1,.50,.20),.7)
    S.cycles.sample_clamp_direct=9; ocean(f0,f1); far=sea(-.6,9000,(.006,.02,.028),.16,.12,.55); 
    # galleon crossing the sun
    S1=ship('dutch_ship_large_01'); bake(S1,f0,f1,lambda t:dict(loc=(ship_x(t),34,-1.0+.45*math.sin(t*2.1)),rot=(.035*math.sin(t*2.1+1),.05*math.sin(t*1.7),math.radians(-100)+.03*math.sin(t)),scale=1.0))
    S2=ship('dutch_ship_medium'); bake(S2,f0,f1,lambda t:dict(loc=(44-4*(t-12),150,-.6+.3*math.sin(t*1.8+2)),rot=(.03*math.sin(t*2),.05*math.sin(t*1.6+1),math.radians(-80)),scale=1.0))
    S3=ship('dutch_ship_medium'); bake(S3,f0,f1,lambda t:dict(loc=(-40-4*(t-12),190,-.6+.3*math.sin(t*1.7)),rot=(.03*math.sin(t*2.2),.05*math.sin(t*1.5+2),math.radians(-95)),scale=1.0))
    # gilded numerals surging from the sea
    g=mat('gilt',(.95,.62,.22),.24,1.); nt=g.node_tree; b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'); tc=nt.nodes.new('ShaderNodeTexCoord'); nz=nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=1.6; nz.inputs['Detail'].default_value=8; nt.links.new(tc.outputs['Object'],nz.inputs['Vector']); bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.35; bp.inputs['Distance'].default_value=.12; nt.links.new(nz.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],b.inputs['Normal']); r=nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.45; r.color_ramp.elements[0].color=(.16,.07,.025,1); r.color_ramp.elements[1].position=.56; r.color_ramp.elements[1].color=(1.,.66,.25,1); nt.links.new(nz.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],b.inputs['Base Color'])
    D,_=digits('1492','playfair-display-900',9.5,2.4,.16,g,gap=.06)
    for i,(o,x) in enumerate(D):
        link(o); t0=11.62+i*.125; bake(o,f0,f1,lambda t,x=x,t0=t0,i=i:dict(loc=(x+17,30,-1.3-13*(1-back(prog(t,t0,t0+.55),1.5))+.25*math.sin(t*2.3+i)),rot=(.03*math.sin(t*2+i),.03*math.sin(t*1.7+i),-.10)))
    area((26,-40,16),(17,30,5),(26,12),21000,(1,.72,.5))
    # the headland, with the tree
    c=list(asset('namaqualand_cliff_01',['namaqualand_cliff_01_LOD1']).values())[0]; c.location=(0,0,0); mt=c.data.materials[0]; tintmat(mt,(.62,.52,.46)); q=random.Random(5)
    for x,y,z,rz,s in((58,62,-3,.2,4.2),(72,70,-2,-.5,5.4),(47,72,-6,.9,3.4),(66,60,-9,2.4,4.),(84,66,-4,.3,5.),(57,68,2,1.2,3.3),(70,76,3,3.3,5),(90,84,0,.8,6.4)): inst(c,(x,y,z),(0,0,rz),s)
    tree((56,58,16.6),2.6,.6)
    c2=mat('mtn',(.10,.085,.09),.95); mountains(c2,2200,330,seed=31,az=(-70,-14)); 
def post(f0,f1): pass
