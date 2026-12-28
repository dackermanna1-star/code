import sys; sys.path.insert(0,'/tmp/rainscene')
from lib import *
from scipy import ndimage as nd
import plants
SC=1.03; rng=np.random.default_rng(77); CAMH=(0,-5.45,1.10)
HAZE=(.120,.178,.205); HL=1150.
# ---------- noise & terrain
_t=[nd.gaussian_filter(np.random.default_rng(100+i).normal(size=(512,512)),6,mode='wrap') for i in range(6)]; _t=[a/a.std() for a in _t]
def ns(x,y,s,i): # tileable noise, feature size ~ s metres
    k=20/s; return nd.map_coordinates(_t[i],[(np.asarray(y)*k)%512,(np.asarray(x)*k)%512],order=1,mode='wrap')
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
X1=lambda y:.05*np.sin(y*.45)*ss(.5,3,np.abs(y))+.0035*np.maximum(y-3,0)**2*(y<60)+.0035*57**2*(y>=60); X2=lambda y:X1(y)+1.66+.06*np.sin(y*.6+1)
def mudmask(x,y):
    d1=np.abs(x-X1(y)); d2=np.abs(x-X2(y)); w1=.25+.07*ns(x,y,.8,0); w2=.30+.08*ns(x,y,.7,1); n=.13*ns(x,y,.22,2); fade=1-ss(6,16,np.abs(y))
    return np.clip(np.maximum(1-ss(w1*.55,w1*1.25,d1+n*.5),(1-ss(w2*.5,w2*1.25,d2+n*.5)))*(.35+.65*fade),0,1)
FEET=[(.104,-.075),(-.104,-.080)]
def H(x,y,fine=True):
    x=np.asarray(x,float);y=np.asarray(y,float); d1=x-X1(y); d2=x-X2(y)
    z=-.040*np.exp(-(d1/.24)**2)-.050*np.exp(-(d2/.22)**2)+.035*ss(.45,1.3,-d1)+.045*ss(.35,1.2,d2)+.012
    near=1-ss(8,20,np.hypot(x,y)); 
    if fine: z=z+near*(.0125*ns(x,y,.30,3)+.0055*ns(x,y,.10,4)+.0022*ns(x,y,.04,5))
    z=z+.05*ns(x,y,3.,1)*ss(1.5,6,np.hypot(x,y))+.16*ns(x,y,22,2)*ss(10,50,np.hypot(x,y))
    z=z+.0195*np.maximum(y-20,0)*ss(-14,14,x)-.020*np.maximum(y-40,0)*ss(5,60,-x)
    if fine:
        for fx,fy in FEET:
            g=np.exp(-(((x-fx)/.085)**2+((y-fy)/.17)**2)**1.6); z=z*(1-g)+g*(-.010); ring=np.exp(-((np.sqrt(((x-fx)/.075)**2+((y-fy)/.165)**2)-1.12)/.16)**2); z=z+.007*ring
    return z
WATER=-.0215
def add_haze(m,L=HL,d0=6.):
    t=m.node_tree; out=[n for n in t.nodes if n.type=='OUTPUT_MATERIAL' and n.is_active_output] or [n for n in t.nodes if n.type=='OUTPUT_MATERIAL']; out=out[0]
    if not out.inputs[0].links or m.get('hz'): return
    m['hz']=1; src=out.inputs[0].links[0].from_socket; cd=t.nodes.new('ShaderNodeCameraData'); a=t.nodes.new('ShaderNodeMath'); a.operation='MULTIPLY_ADD'; a.inputs[1].default_value=-1/L; a.inputs[2].default_value=d0/L; t.links.new(cd.outputs['View Distance'],a.inputs[0]); e=t.nodes.new('ShaderNodeMath'); e.operation='EXPONENT'; t.links.new(a.outputs[0],e.inputs[0]); s=t.nodes.new('ShaderNodeMath'); s.operation='SUBTRACT'; s.use_clamp=True; s.inputs[0].default_value=1; t.links.new(e.outputs[0],s.inputs[1]); em=t.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value=(*HAZE,1); mx=t.nodes.new('ShaderNodeMixShader'); t.links.new(s.outputs[0],mx.inputs[0]); t.links.new(src,mx.inputs[1]); t.links.new(em.outputs[0],mx.inputs[2]); t.links.new(mx.outputs[0],out.inputs[0])
def append(name,objs):
    p=f'{S}/ph/models/{name}/{name}.blend'
    with bpy.data.libraries.load(p,link=False) as (a,b): b.objects=[o for o in a.objects if o in objs]
    r=[bpy.data.objects[o.name] if isinstance(o,bpy.types.Object) else bpy.data.objects[o] for o in b.objects if o]
    for im in bpy.data.images:
        if im.source=='FILE' and not os.path.exists(bpy.path.abspath(im.filepath)):
            q=f'{S}/ph/models/{name}/textures/'+os.path.basename(im.filepath.replace('\\','/'))
            if os.path.exists(q): im.filepath=q
    return r
def scatter(name,coll,x,y,scale,tilt=.12,sink=.0,z=None):
    n=len(x); 
    if n==0: return
    me=bpy.data.meshes.new('pts_'+name); me.vertices.add(n); z=(H(x,y)-sink) if z is None else z; me.vertices.foreach_set('co',np.stack([x,y,z],1).astype(np.float32).ravel())
    r=np.stack([rng.normal(0,tilt,n),rng.normal(0,tilt,n),rng.uniform(0,6.283,n)],1); a=me.attributes.new('rot','FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',r.astype(np.float32).ravel()); a=me.attributes.new('scl','FLOAT','POINT'); a.data.foreach_set('value',np.broadcast_to(scale,n).astype(np.float32)); a=me.attributes.new('idx','INT','POINT'); a.data.foreach_set('value',rng.integers(0,len(coll.objects),n).astype(np.int32))
    o=bpy.data.objects.new('SC_'+name,me); ENV.objects.link(o); g=bpy.data.node_groups.new('inst_'+name,'GeometryNodeTree'); g.interface.new_socket('Geometry',in_out='INPUT',socket_type='NodeSocketGeometry'); g.interface.new_socket('Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry'); N=g.nodes.new; L=g.links.new; i=N('NodeGroupInput'); u=N('NodeGroupOutput'); ci=N('GeometryNodeCollectionInfo'); ci.inputs['Collection'].default_value=coll; ci.inputs['Separate Children'].default_value=True; ci.inputs['Reset Children'].default_value=True; ip=N('GeometryNodeInstanceOnPoints'); ip.inputs['Pick Instance'].default_value=True
    def at(nm,ty): q=N('GeometryNodeInputNamedAttribute'); q.data_type=ty; q.inputs[0].default_value=nm; return next(s for s in q.outputs if s.enabled and s.name=='Attribute')
    L(i.outputs[0],ip.inputs['Points']); L(ci.outputs[0],ip.inputs['Instance']); L(at('idx','INT'),ip.inputs['Instance Index']); er=N('FunctionNodeEulerToRotation'); L(at('rot','FLOAT_VECTOR'),er.inputs[0]); L(er.outputs[0],ip.inputs['Rotation']); L(at('scl','FLOAT'),ip.inputs['Scale']); L(ip.outputs[0],u.inputs[0]); m=o.modifiers.new('inst','NODES'); m.node_group=g; print('scatter',name,n); return o
def pts(dens,x0,x1,y0,y1,f): # rejection sample density f(x,y)*dens per m^2
    n=int(dens*(x1-x0)*(y1-y0)); x=rng.uniform(x0,x1,n); y=rng.uniform(y0,y1,n); k=rng.random(n)<f(x,y); return x[k],y[k]
def clearfeet(x,y,r=.13): 
    d=np.min([np.hypot((x-fx)/1.0,(y-fy-.0)/1.55) for fx,fy in FEET],0); return (d>r)&~((np.abs(x)<.30)&(y<.0)&(y>-1.0-(r>.15)*.7))
# ---------- build
def M(n): m=bpy.data.materials.new(n); m.use_nodes=True; return m,m.node_tree,m.node_tree.nodes['Principled BSDF']
def tex(t,name,mp,s,cs='sRGB',which='Diffuse'):
    import glob; f=glob.glob(f'{S}/ph/tex/{name}/{which}.*')[0]; i=bpy.data.images.load(f,check_existing=True); i.colorspace_settings.name=cs; n=t.nodes.new('ShaderNodeTexImage'); n.image=i; m=t.nodes.new('ShaderNodeMapping'); m.inputs['Scale'].default_value=(s,s,s); m.inputs['Rotation'].default_value=(0,0,.6); t.links.new(mp,m.inputs[0]); t.links.new(m.outputs[0],n.inputs[0]); return n.outputs[0]
def ground():
    m,t,p=M('Ground'); L=t.links.new; g=t.nodes.new('ShaderNodeNewGeometry'); ps=g.outputs['Position']; a=t.nodes.new('ShaderNodeAttribute'); a.attribute_name='mud'; mud=a.outputs['Fac']
    c1=tex(t,'brown_mud_leaves_01',ps,.62); c2=tex(t,'forest_floor',ps,.8); mx=t.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; L(mud,mx.inputs[0]); 
    dk=t.nodes.new('ShaderNodeMix'); dk.data_type='RGBA'; dk.blend_type='MULTIPLY'; dk.inputs[0].default_value=1; dk.inputs[7].default_value=(.34,.29,.24,1); ds=t.nodes.new('ShaderNodeHueSaturation'); ds.inputs['Saturation'].default_value=.62; ds.inputs['Value'].default_value=.80; L(c1,ds.inputs['Color']); L(ds.outputs[0],dk.inputs[6]); gr=t.nodes.new('ShaderNodeMix'); gr.data_type='RGBA'; gr.blend_type='MULTIPLY'; gr.inputs[0].default_value=1; gr.inputs[7].default_value=(.17,.24,.115,1); d2=t.nodes.new('ShaderNodeHueSaturation'); d2.inputs['Saturation'].default_value=.45; L(c2,d2.inputs['Color']); L(d2.outputs[0],gr.inputs[6]); L(gr.outputs[2],mx.inputs[6]); L(dk.outputs[2],mx.inputs[7]); 
    fa=t.nodes.new('ShaderNodeAttribute'); fa.attribute_name='far'; fc=t.nodes.new('ShaderNodeMix'); fc.data_type='RGBA'; n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=.35; n.inputs['Detail'].default_value=8; L(ps,n.inputs[0]); r=t.nodes.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.35; e[0].color=(.026,.048,.014,1); e[1].position=.68; e[1].color=(.075,.090,.034,1); L(n.outputs[0],r.inputs[0]); L(fa.outputs['Fac'],fc.inputs[0]); L(mx.outputs[2],fc.inputs[6]); L(r.outputs[0],fc.inputs[7]); L(fc.outputs[2],p.inputs['Base Color'])
    mr=t.nodes.new('ShaderNodeMapRange'); mr.inputs[3].default_value=.75; mr.inputs[4].default_value=.22; L(mud,mr.inputs[0]); L(mr.outputs[0],p.inputs['Roughness']); b=t.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value=.9; b.inputs['Distance'].default_value=.012; L(tex(t,'brown_mud_leaves_01',ps,.62,'Non-Color','Displacement'),b.inputs['Height']); n2=t.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=90; n2.inputs['Detail'].default_value=9; n2.inputs['Roughness'].default_value=.6; n2.inputs['Distortion'].default_value=.12; L(ps,n2.inputs[0]); b2=t.nodes.new('ShaderNodeBump'); b2.inputs['Strength'].default_value=.5; b2.inputs['Distance'].default_value=.004; L(n2.outputs[0],b2.inputs['Height']); L(b.outputs[0],b2.inputs['Normal']); L(b2.outputs[0],p.inputs['Normal'])
    def gridmesh(nm,xs,ys,hole=None):
        xx,yy=np.meshgrid(xs,ys); z=H(xx,yy); 
        if hole is not None: z=z-.10*((np.abs(xx)<hole-.6)&(np.abs(yy)<hole-.6))
        n,m_=xx.shape; I=np.arange(n*m_).reshape(n,m_); f=np.stack([I[:-1,:-1],I[:-1,1:],I[1:,1:],I[1:,:-1]],-1).reshape(-1,4); me=bpy.data.meshes.new(nm); me.vertices.add(n*m_); me.vertices.foreach_set('co',np.stack([xx,yy,z],-1).astype(np.float32).ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index',f.ravel().astype(np.int32)); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start',np.arange(0,f.size,4,dtype=np.int32)); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth',[True]*len(f))
        for k,v in (('mud',mudmask(xx,yy)),('far',ss(9,22,np.hypot(xx,yy)))): me.attributes.new(k,'FLOAT','POINT').data.foreach_set('value',v.astype(np.float32).ravel())
        o=bpy.data.objects.new(nm,me); ENV.objects.link(o); me.materials.append(m); return o
    ax=lambda a,b,r:np.concatenate([-np.geomspace(b,a,r)[:-1],np.linspace(-a,a,41),np.geomspace(a,b,r)[1:]])
    gridmesh('GroundNear',np.r_[np.linspace(-6,-.9,150)[:-1],np.linspace(-.9,2.6,330),np.linspace(2.6,6,100)[1:]],np.r_[np.linspace(-6,-1.2,190)[:-1],np.linspace(-1.2,1.2,250),np.linspace(1.2,6,190)[1:]]); gridmesh('GroundFar',ax(8,900,70),ax(8,900,70),hole=6.0); add_haze(m)
    # puddle water
    w,t,p=M('Puddle'); L=t.links.new; p.inputs['Base Color'].default_value=(.50,.42,.33,1); p.inputs['Transmission Weight'].default_value=1; p.inputs['IOR'].default_value=1.33; p.inputs['Roughness'].default_value=.015; g=t.nodes.new('ShaderNodeNewGeometry'); hs=None
    for s_,k in ((5.5,95.),(3.7,75.)):
        v=t.nodes.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value=s_; L(g.outputs['Position'],v.inputs['Vector']); sp=t.nodes.new('ShaderNodeSeparateColor'); L(v.outputs['Color'],sp.inputs[0]); f=t.nodes.new('ShaderNodeMath'); f.operation='SUBTRACT'; mm=t.nodes.new('ShaderNodeMath'); mm.operation='MULTIPLY'; mm.inputs[1].default_value=.45; L(sp.outputs[0],mm.inputs[0]); L(v.outputs['Distance'],f.inputs[0]); L(mm.outputs[0],f.inputs[1]); sq=t.nodes.new('ShaderNodeMath'); sq.operation='MULTIPLY'; L(f.outputs[0],sq.inputs[0]); L(f.outputs[0],sq.inputs[1]); ga=t.nodes.new('ShaderNodeMath'); ga.operation='MULTIPLY'; ga.inputs[1].default_value=-160; L(sq.outputs[0],ga.inputs[0]); ex=t.nodes.new('ShaderNodeMath'); ex.operation='EXPONENT'; L(ga.outputs[0],ex.inputs[0]); si=t.nodes.new('ShaderNodeMath'); si.operation='MULTIPLY'; si.inputs[1].default_value=k; L(f.outputs[0],si.inputs[0]); sn=t.nodes.new('ShaderNodeMath'); sn.operation='COSINE'; L(si.outputs[0],sn.inputs[0]); pr=t.nodes.new('ShaderNodeMath'); pr.operation='MULTIPLY'; L(ex.outputs[0],pr.inputs[0]); L(sn.outputs[0],pr.inputs[1])
        if hs is None: hs=pr.outputs[0]
        else: ad=t.nodes.new('ShaderNodeMath'); L(hs,ad.inputs[0]); L(pr.outputs[0],ad.inputs[1]); hs=ad.outputs[0]
    b=t.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value=.5; b.inputs['Distance'].default_value=.0035; L(hs,b.inputs['Height']); L(b.outputs[0],p.inputs['Normal']); o=new_mesh('Water',[(-1.2,-6,WATER),(3.2,-6,WATER),(3.2,7,WATER),(-1.2,7,WATER)],[(0,1,2,3)],ENV); o.data.materials.append(w); o.visible_shadow=False
def meadow(C,cams):
    R=9.5; lane=lambda x,y:(x>X1(y)-.62)&(x<X2(y)+.55); front=lambda x,y:(y<-.75)
    left=lambda x,y,a=.55,b=1.25:ss(a,b,X1(y)-x); right=lambda x,y,a=.45,b=1.1:ss(a,b,x-X2(y))
    def ok(x,y,r=.13): 
        k=clearfeet(x,y,r)
        for c in cams: k&=np.hypot(x-c[0],y-c[1])>.55
        return k
    def go(nm,c,dens,f,sc_,tilt=.12,r=.15,box=(-R,R,-R,R),sink=.004,clear=.55):
        x,y=pts(dens,*box,f); k=ok(x,y,r); x,y=x[k],y[k]; s=sc_(x,y) if callable(sc_) else rng.uniform(*sc_,len(x)); return scatter(nm,c,x,y,s,tilt,sink)
    dry=lambda x,y:1-mudmask(x,y); g5=lambda x,y,i,s=.6:ss(-.6,.9,ns(x,y,s,i))
    corr=lambda x,y:np.where(((y<-.35)&(y>-1.7)&(np.abs(x)<.66+.12*np.sin(y*9)))|((y<=-1.7)&(np.abs(x)<.29*(y+5.45)+.35)),.0,1.)      # keep the sight line to the figure clear
    low=lambda x,y:np.where((y<-.5),.62,1.)*rng.uniform(.75,1.25,len(x))
    go('short',C['P_short'],240,lambda x,y:np.clip(dry(x,y)**1.3+.04,0,1)*(.45+.55*lane(x,y)),lambda x,y:rng.uniform(.7,1.45,len(x)),.25,.12,box=(-5,6.5,-9.5,8))
    go('mid',C['P_mid'],95,lambda x,y:dry(x,y)**3*(.20+.80*np.maximum(left(x,y,.2,.7),right(x,y,.30,.75)))*(.4+.6*g5(x,y,3)),low,.16,.17,box=(-6.5,8,-7.5,9))
    go('tall',C['P_tall'],62,lambda x,y:np.maximum(left(x,y),right(x,y))*corr(x,y)*(.35+.65*g5(x,y,4,1.1)),lambda x,y:low(x,y)*np.interp(np.abs(x-.8),[1.3,3],[.72,1.05]),.14,.3)
    go('seed',C['P_seed'],15,lambda x,y:np.maximum(left(x,y,.6,1.2),right(x,y,.6,1.4))*corr(x,y),(.62,1.08),.10,.4)
    go('sorrel',C['P_sorrel'],11,lambda x,y:np.maximum(left(x,y,.8,1.5)*.20,right(x,y,.8,2.0)*ss(-1.5,1.,y))*corr(x,y)*(.3+.7*g5(x,y,5,1.6)),lambda x,y:rng.uniform(.80,1.12,len(x))*np.where(x>1.5,1.22,.95),.08,.35)
    go('umbel',C['P_umbel'],7.5,lambda x,y:np.maximum(left(x,y,1.2,2.2)*.12,right(x,y,.8,1.7))*corr(x,y),lambda x,y:rng.uniform(.75,1.05,len(x))*np.where(x>1.5,1.20,.9),.08,.35)
    go('clover',C['P_clover'],58,lambda x,y:dry(x,y)**3*g5(x,y,0,.7)*np.exp(-(np.maximum(np.abs(x-.4)-2.3,0)/1.2)**2),(.7,1.35),.18,.16,box=(-4.5,5,-6,6))
    go('cflower',C['P_cflower'],11,lambda x,y:dry(x,y)**3*g5(x,y,1,.8)*np.exp(-(np.maximum(np.abs(x-.4)-2.3,0)/1.2)**2),(.75,1.30),.16,.2,box=(-4.5,5,-6,6))
    go('broad',C['P_broad'],7,lambda x,y:dry(x,y)**2*lane(x,y)*1.,(.6,1.2),.12,.2,box=(-3,5,-6,7))
    go('phg1',C['PH_g1'],34,lambda x,y:dry(x,y)**2*(.6+.4*lane(x,y)),(.65,1.25),.12,.17,box=(-5,6,-6,7)); go('phg2',C['PH_g2'],15,lambda x,y:dry(x,y)**3*np.maximum(left(x,y,.1,.6),right(x,y,.1,.6)),(.6,1.05),.12,.25,box=(-5,6,-6,7)); go('phw',C['PH_w'],7,lambda x,y:dry(x,y)**2*lane(x,y)*1.,(.6,1.1),.1,.2,box=(-3,5,-6,7))
    x,y=pts(150,-3.4,-.35,-3.6,-.3,lambda x,y:ss(.30,.75,X1(y)-x)*(.25+.75*g5(x,y,0,.7))*(np.abs(x)<.32*(y+5.45)+.4)); scatter('clover_front',C['P_clover'],x,y,rng.uniform(.8,1.5,len(x)),.18,.004); x,y=pts(30,-3.0,-.45,-3.4,-.2,lambda x,y:ss(.45,.9,X1(y)-x)*g5(x,y,1,.8)*(np.abs(x)<.32*(y+5.45)+.4)); scatter('cfl_front',C['P_cflower'],x,y,rng.uniform(.8,1.35,len(x)),.15,.004)
    go('nettleL',C['PH_n'],7,lambda x,y:left(x,y,.8,1.5)*corr(x,y)*g5(x,y,2,1.2),(1.8,3.0),.12,.4)
    # the herb bank along the right-hand rut
    bk=lambda x,y:ss(.50,1.1,x-X2(y))*(.35+.65*g5(x,y,5,1.8))*(np.abs(x)<.36*(y+5.45)+1.); bx=(1.9,9,-1.6,13); s1=lambda a,b:(lambda x,y:rng.uniform(a,b,len(x))*np.interp(x-X2(y),[.5,1.4],[.62,1.]))
    for nm,cn,dn,a,b in (('bkT','P_tall',44,1.0,1.42),('bkS','P_sorrel',9,1.10,1.45),('bkU','P_umbel',6.5,1.05,1.40),('bkG','P_seed',9,1.0,1.3),('bkN','PH_n',26,2.2,3.7),('bkS2','P_sorrel',10,1.0,1.35)): x,y=pts(dn,*bx,bk); scatter(nm,C[cn],x,y,s1(a,b)(x,y),.10,.01)
    # hero stems, placed like the photo
    hx=np.array([-1.02,-1.36,-1.22,-.92,-1.55,-1.7,-1.12]); hy=np.array([.05,-.55,.35,.55,.1,-.3,.9]); scatter('heroS',C['P_sorrel'],hx,hy,np.array([1.08,.85,.8,.75,.9,.8,.7]),.05); scatter('heroG',C['P_seed'],hx-.1,hy-.12,np.array([.95,1.15,.9,.85,1.05,1.1,.8]),.06)
    # distance: larger, sparser clumps, full circle
    def ringf(nm,c,dens,r0,r1,f,s,tilt=.12):
        n=int(dens*np.pi*(r1**2-r0**2)); r=np.sqrt(rng.uniform(r0**2,r1**2,n)); a=rng.uniform(0,6.283,n); x,y=r*np.cos(a),r*np.sin(a); view=(np.abs(x)<.42*(y+7)+3)|(r<26)|(rng.random(n)<.5); k=view&(rng.random(n)<f(x,y)); x,y=x[k],y[k]; scatter(nm,c,x,y,rng.uniform(*s,len(x)),tilt,.02,H(x,y,False)-.02)
    trk=lambda x,y:1-.85*np.maximum(np.exp(-((x-X1(y))/.35)**2),np.exp(-((x-X2(y))/.35)**2))*(np.abs(y)<30)
    lane2=lambda x,y:np.where((x>X1(y)-.7)&(x<X2(y)+.7)&(np.abs(y)<26),.30,1.); redz=lambda x,y:ss(.0,6,x-X2(y))*ss(4,12,y)
    ringf('far_tall1',C['P_tall'],24,9.2,24,lambda x,y:trk(x,y)*lane2(x,y),(.50,.82)); ringf('far_mid1',C['P_mid'],28,9.0,20,trk,(.8,1.25)); ringf('far_seed1',C['P_seed'],10,9,30,lambda x,y:lane2(x,y)**2,(.55,.85)); ringf('far_sor1',C['P_sorrel'],7.,9,30,lambda x,y:np.clip(redz(x,y)+.06,0,1),(1.0,1.45)); ringf('far_umb1',C['P_umbel'],2.4,9,28,lambda x,y:.25+.75*ss(2,5,x),(.85,1.25))
    ringf('far_tall2',C['P_tall'],15,24,70,lambda x,y:1.+0*x,(.36,.62)); ringf('far_seed2',C['P_seed'],5.0,28,80,lambda x,y:1.+0*x,(.42,.68)); ringf('far_sor3',C['P_sorrel'],10,28,75,redz,(.55,.92)); ringf('far_seed3',C['P_seed'],16,24,85,lambda x,y:np.clip(redz(x,y)+.25,0,1),(.72,1.02)); ringf('far_sor2',C['P_sorrel'],3.6,28,100,lambda x,y:np.clip(redz(x,y)*1.0+.05,0,1),(.45,.75)); ringf('far_tall3',C['P_tall'],5,70,125,lambda x,y:1.+0*x,(.5,.8))
def trees(C):
    T=lambda d,px:(px-688)/2293*d
    def put(nm,c,L,sink=.3): # list of (distance from hero cam, image x, height scale)
        a=np.array(L); d=a[:,0]; x=T(d,a[:,1]); y=d-5.45; return scatter(nm,c,x,y,a[:,2],.03,0,H(x,y,False)-sink)
    def row(x0,x1,d0,d1,n,s0,s1): return [(rng.uniform(d0,d1),rng.uniform(x0,x1),rng.uniform(s0,s1)) for _ in range(n)]
    sil=lambda px:np.interp(px,[-200,0,60,160,240,330,400,440,560,640,770,800,860,900,960,1000,1060,1130,1200,1260,1320,1376,1700],[205,205,238,246,238,212,160,170,168,172,170,108,102,88,98,72,76,80,64,54,36,26,20])
    def rowh(x0,x1,d0,d1,n,h0,f0,f1): # scale so the tops follow the skyline measured from the photo
        L=[]
        for _ in range(n): d=rng.uniform(d0,d1); px=rng.uniform(x0,x1); L.append((d,px,((285-sil(px))/2293*d+1.0)/h0*rng.uniform(f0,f1)))
        return L
    put('fir_r',C['T_fir'],rowh(775,1700,104,138,420,15.4,.80,1.02)+rowh(330,700,150,185,95,15.4,.72,1.03)+rowh(-200,330,140,180,40,15.4,.6,1.0)); put('dec_r',C['T_dec'],rowh(800,1700,92,102,60,4.7,.30,.62)+row(300,700,122,145,50,.9,1.45)+row(-250,40,95,125,34,1.1,1.7)+row(240,340,110,130,12,1.0,1.5)+row(40,240,100,125,26,.45,.8))
    put('dark_l',C['T_dec'],[(82,95,1.05),(80,140,1.15),(84,30,.8),(86,-20,.9),(78,120,1.12),(83,168,.85)],.4)
    put('bush',C['T_bush'],[(60,260,.55),(58,310,.62),(57,365,.85),(56,420,.98),(57,470,.92),(58,515,.75),(60,552,.52),(59,390,.82),(58,445,.90),(55,335,.6),(55,395,.8),(54,440,.85),(55,490,.78),(56,535,.55),(52,800,.62),(50,835,.80),(51,865,.70),(53,770,.6),(52,745,.55),(62,215,.5),(56,340,.8),(57,495,.9)],.25)
    # closed forest ring behind the hero view so every other camera has a real horizon
    def ring(nm,c,n,r0,r1,s0,s1,sink): a=np.radians(rng.uniform(22.5,337,n)); r=rng.uniform(r0,r1,n); x,y=r*np.sin(a),r*np.cos(a); scatter(nm,c,x,y,rng.uniform(s0,s1,n),.03,0,H(x,y,False)-sink)
    ring('ring_fir',C['T_fir'],2600,88,125,.50,1.0,.6); ring('ring_dec',C['T_dec'],560,80,90,.45,1.05,.9); ring('ring_bush',C['T_bush'],260,76,84,.35,.75,.45)
def hills():
    m,t,p=M('Hill'); L=t.links.new; g=t.nodes.new('ShaderNodeNewGeometry'); n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=.06; n.inputs['Detail'].default_value=10; n.inputs['Roughness'].default_value=.75; L(g.outputs['Position'],n.inputs[0]); r=t.nodes.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.36; e[0].color=(.006,.013,.010,1); e[1].position=.66; e[1].color=(.035,.055,.035,1); L(n.outputs[0],r.inputs[0]); a=t.nodes.new('ShaderNodeAttribute'); a.attribute_name='field'; mx=t.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.inputs[7].default_value=(.23,.27,.13,1); L(a.outputs['Fac'],mx.inputs[0]); L(r.outputs[0],mx.inputs[6]); L(mx.outputs[2],p.inputs['Base Color']); p.inputs['Roughness'].default_value=1; p.inputs['Specular IOR Level'].default_value=0; add_haze(m,HL)
    def ridge(D,prof,dep,seed,tree,field=None):
        r_=np.random.default_rng(seed); az=np.linspace(-1.0,1.0,1400); px=688+2293*np.tan(az); top=np.interp(px,*np.array(prof).T); q=nd.gaussian_filter1d(r_.normal(size=1400),1.2); q=q/q.std()*tree; el=(285-top+q)/2293; hh=el*D+1.1; v=[];f=[];fd=[]
        rows=np.linspace(0,1,40)
        for k in rows: d=D-dep*(1-k); z=-25+(hh+25)*np.sin(k*np.pi/2)**.9; v.append(np.stack([np.tan(az)*d,np.full(1400,d-5.45),z],1)); fd.append(np.zeros(1400) if field is None else (ss(field[0],field[0]+25,px)*(1-ss(field[1]-25,field[1],px))*ss(field[2],field[2]+.03,k)*(1-ss(field[3]-.03,field[3],k))))
        I=np.arange(40*1400).reshape(40,1400); f=np.stack([I[:-1,:-1],I[:-1,1:],I[1:,1:],I[1:,:-1]],-1).reshape(-1,4); o=new_mesh(f'Hill{seed}',np.concatenate(v),f,ENV); o.data.attributes.new('field','FLOAT','POINT').data.foreach_set('value',np.concatenate(fd).astype(np.float32)); smooth(o); o.data.materials.append(m)
    ridge(1500,[(-900,150),(-200,140),(0,122),(60,120),(130,124),(190,133),(235,122),(290,120),(330,128),(400,142),(470,150),(560,148),(640,142),(760,150),(900,160),(2300,170)],500,1,1.6); ridge(620,[(-900,190),(0,178),(90,172),(200,186),(300,180),(420,196),(520,205),(700,215),(2300,240)],260,2,3.0,(62,236,.43,.64))
def sky():
    w=bpy.data.worlds.new('Sky'); bpy.context.scene.world=w; w.use_nodes=True; t=w.node_tree; L=t.links.new; t.nodes.clear(); out=t.nodes.new('ShaderNodeOutputWorld'); tc=t.nodes.new('ShaderNodeTexCoord'); mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value=(0,0,2.2); L(tc.outputs['Generated'],mp.inputs[0]); en=t.nodes.new('ShaderNodeTexEnvironment'); en.image=bpy.data.images.load(S+'/ph/hdri/overcast_soil_puresky.hdr'); L(mp.outputs[0],en.inputs[0]); ti=t.nodes.new('ShaderNodeMix'); ti.data_type='RGBA'; ti.blend_type='MULTIPLY'; ti.inputs[0].default_value=1; ti.inputs[7].default_value=(.86,.98,1.12,1); L(en.outputs[0],ti.inputs[6]); b1=t.nodes.new('ShaderNodeBackground'); b1.inputs[1].default_value=1.0; L(ti.outputs[2],b1.inputs[0])
    s=t.nodes.new('ShaderNodeSeparateXYZ'); L(tc.outputs['Generated'],s.inputs[0]); m2=t.nodes.new('ShaderNodeMapping'); m2.inputs['Scale'].default_value=(3.2,3.2,20); L(tc.outputs['Generated'],m2.inputs[0]); n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=1.; n.inputs['Detail'].default_value=7; n.inputs['Roughness'].default_value=.52; n.inputs['Distortion'].default_value=.12; L(m2.outputs[0],n.inputs[0]); ad=t.nodes.new('ShaderNodeMath'); ad.operation='MULTIPLY_ADD'; ad.inputs[1].default_value=.17; L(n.outputs[0],ad.inputs[0]); q=t.nodes.new('ShaderNodeMath'); q.operation='SUBTRACT'; q.inputs[1].default_value=.085; L(s.outputs[2],q.inputs[0]); L(q.outputs[0],ad.inputs[2])
    r=t.nodes.new('ShaderNodeValToRGB'); L(ad.outputs[0],r.inputs[0]); e=r.color_ramp.elements; st=[(0,(.42,.49,.53)),(.042,(.50,.565,.60)),(.072,(.66,.70,.72)),(.084,(.42,.49,.535)),(.100,(.180,.250,.300)),(.15,(.108,.165,.212)),(.35,(.15,.21,.255)),(1,(.30,.34,.37))]
    while len(e)<len(st): e.new(.5)
    for k,(p_,c) in zip(e,st): k.position=p_; k.color=(*c,1)
    m3=t.nodes.new('ShaderNodeMapping'); m3.inputs['Scale'].default_value=(4.2,4.2,9.5); L(tc.outputs['Generated'],m3.inputs[0]); n2=t.nodes.new('ShaderNodeTexNoise'); n2.inputs['Detail'].default_value=9; n2.inputs['Roughness'].default_value=.6; n2.inputs['Distortion'].default_value=.12; n2.inputs['Scale'].default_value=1.; L(m3.outputs[0],n2.inputs[0]); mr=t.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=.3; mr.inputs[2].default_value=.7; mr.inputs[3].default_value=.70; mr.inputs[4].default_value=1.32; L(n2.outputs[0],mr.inputs[0]); b2=t.nodes.new('ShaderNodeBackground'); L(r.outputs[0],b2.inputs[0]); L(mr.outputs[0],b2.inputs[1]); lp=t.nodes.new('ShaderNodeLightPath'); mx=t.nodes.new('ShaderNodeMixShader'); L(lp.outputs['Is Camera Ray'],mx.inputs[0]); L(b1.outputs[0],mx.inputs[1]); L(b2.outputs[0],mx.inputs[2]); L(mx.outputs[0],out.inputs[0])
def key():
    l=bpy.data.objects.new('SkyOpening',bpy.data.lights.new('SkyOpening','SUN')); ENV.objects.link(l); l.data.energy=2.9; l.data.angle=math.radians(48); l.data.color=(1.,.965,.91); l.rotation_euler=Vector((.42,.30,-1.0)).to_track_quat('-Z','Y').to_euler()
def rain():
    m,t,p=M('Rain'); t.nodes.remove(p); L=t.links.new; em=t.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value=(.74,.82,.88,1); em.inputs[1].default_value=.80; tr=t.nodes.new('ShaderNodeBsdfTransparent'); mx=t.nodes.new('ShaderNodeMixShader'); a=t.nodes.new('ShaderNodeAttribute'); a.attribute_name='al'; L(a.outputs['Fac'],mx.inputs[0]); L(tr.outputs[0],mx.inputs[1]); L(em.outputs[0],mx.inputs[2]); L(mx.outputs[0],t.nodes['Material Output'].inputs[0])
    n=24000; r=14*rng.random(n)**.55; a_=rng.uniform(0,6.283,n); P=np.stack([r*np.cos(a_),r*np.sin(a_),rng.uniform(.02,5.5,n)],1); k=(np.hypot(P[:,0],P[:,1]+.02)>.42)|(P[:,2]>1.75); 
    P=P[k]; n=len(P); Ln=rng.uniform(.030,.085,n); w=rng.uniform(.0010,.0022,n); sl=np.stack([rng.normal(.035,.012,n),rng.normal(.01,.012,n),-np.ones(n)],1); v=[];al=[]
    q=rng.uniform(0,3.14159,n); 
    ts=(0,.25,.75,1); prof=(0,1,1,0)
    V=np.stack([np.stack([P+sl*(Ln*t_)[:,None]+sg*np.stack([np.cos(q),np.sin(q),0*q],1)*w[:,None]/2 for sg in(-1,1)],1) for t_ in ts],1) # n,4,2,3
    # second crossed blade so every camera sees it
    V2=np.stack([np.stack([P+sl*(Ln*t_)[:,None]+sg*np.stack([-np.sin(q),np.cos(q),0*q],1)*w[:,None]/2 for sg in(-1,1)],1) for t_ in ts],1); V=np.concatenate([V,V2]); N_=len(V); I=np.arange(N_*8).reshape(N_,4,2); f=np.stack([I[:,:-1,0],I[:,:-1,1],I[:,1:,1],I[:,1:,0]],-1).reshape(-1,4); br=np.tile(rng.uniform(.15,.75,n),2)
    me=bpy.data.meshes.new('Rain'); me.vertices.add(N_*8); me.vertices.foreach_set('co',V.astype(np.float32).ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index',f.ravel().astype(np.int32)); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start',np.arange(0,f.size,4,dtype=np.int32)); me.update(calc_edges=True); me.attributes.new('al','FLOAT','POINT').data.foreach_set('value',(br[:,None,None]*np.array(prof)[None,:,None]*np.ones((1,1,2))).astype(np.float32).ravel()); me.materials.append(m)
    o=bpy.data.objects.new('Rain',me); ENV.objects.link(o); o.visible_shadow=False; o.visible_diffuse=False; o.visible_glossy=False; o.visible_transmission=False
def drips():
    import json; V=np.load(S+'/stage/body_8.npy').astype(float); names=json.load(open(S+'/stage/bw.json')); W=np.load(S+'/stage/bw.npy',mmap_mode='r'); m,t,p=M('WaterDrop'); p.inputs['Transmission Weight'].default_value=1; p.inputs['IOR'].default_value=1.33; p.inputs['Roughness'].default_value=0.; p.inputs['Base Color'].default_value=(1,1,1,1)
    vs=[];fs=[];n0=0; th=np.linspace(0,np.pi,13); ph=np.arange(18)/18*2*np.pi
    def drop(c,r,st):
        nonlocal n0
        z=np.cos(th); q=np.sin(th)*np.where(z>0,(1-z*.55),1.); v=np.stack([np.outer(q,np.cos(ph)),np.outer(q,np.sin(ph)),np.outer(z*np.where(z>0,st,1.),np.ones(18))],-1).reshape(-1,3)*r+c; vs.append(v); fs.extend([(n0+i*18+j,n0+(i+1)*18+j,n0+(i+1)*18+(j+1)%18,n0+i*18+(j+1)%18) for i in range(12) for j in range(18)]); n0+=len(v)
    for S_ in 'LR':
        for k in range(1,6):
            i=np.asarray(W[:,names.index(f'finger{k}-3.{S_}')])>.5; q=V[i]; tip=q[q[:,2].argmin()]*SC
            if k in(2,3,4,5): drop(tip+np.array([0,-.0004,.0012]),.0021 if k%2 else .0027,1.7)
            if k in((3,5) if S_=='L' else (2,4)): drop(tip+np.array([rng.normal(0,.002),0,-rng.uniform(.018,.05)]),.0021,1.25); drop(tip+np.array([rng.normal(0,.003),0,-rng.uniform(.07,.14)]),.0019,1.1)
    o=new_mesh('Drips',np.concatenate(vs),fs,ENV); smooth(o); o.data.materials.append(m); o.visible_shadow=False
if __name__=='__main__':
    bpy.ops.wm.open_mainfile(filepath=S+'/stage/charh.blend'); sc=bpy.context.scene
    for o in list(sc.objects):
        if o.name in ('pcam','key'): bpy.data.objects.remove(o)
    root=bpy.data.objects.new('CharRoot',None); sc.collection.objects.link(root); root.scale=(SC,)*3
    for o in bpy.data.collections['Character'].objects: o.parent=root
    ENV=bpy.data.collections.new('Environment'); sc.collection.children.link(ENV); LIB=bpy.data.collections.new('Library'); sc.collection.children.link(LIB); C=plants.build(LIB)
    def lib(n,items):
        c=bpy.data.collections.new(n); LIB.children.link(c); C[n]=c
        for a,objs in items:
            for o in append(a,objs): 
                c.objects.link(o); o.location=(0,0,0)
    lib('PH_g1',[('grass_medium_01',[f'grass_medium_01_{k}_LOD0' for k in ('tall_a','tall_b','tall_c','mid_a','mid_b','mid_c','large_a')])]); lib('PH_g2',[('grass_medium_02',[f'grass_medium_02_{k}' for k in 'abcde'])]); lib('PH_w',[('dandelion_01',[f'dandelion_01_{k}_LOD0' for k in 'cde']),('weed_plant_02',[f'weed_plant_02_{k}_LOD0' for k in 'abc'])])
    lib('PH_n',[('nettle_plant',['nettle_plant_tall_a_LOD1','nettle_plant_tall_b_LOD1'])]); lib('T_fir',[('fir_tree_01',['fir_tree_01_a_LOD1','fir_tree_01_b_LOD1','fir_tree_01_c_LOD1'])]); lib('T_dec',[('tree_small_02',['tree_small_02_LOD1']),('island_tree_01',['island_tree_01_LOD1'])]); lib('T_bush',[('island_tree_02',['island_tree_02_LOD1'])])
    for m in bpy.data.materials:
        if any(k in m.name for k in ('grass_medium','dandelion','weed','nettle','fir_','tree','GrassLeaf','Stem','Petal')) and m.node_tree: add_haze(m)
    def tint(key,rgb,sat=1.):
        for m in bpy.data.materials:
            if not(any(k in m.name for k in key) and m.node_tree): continue
            t=m.node_tree
            T_=[n.inputs[0] for n in t.nodes if n.type in('BSDF_PRINCIPLED','BSDF_TRANSLUCENT','BSDF_DIFFUSE')]
            for n in t.nodes:
                if n.type=='GROUP' and any(o.type=='SHADER' for o in n.outputs): T_+=[i for i in n.inputs if i.type=='RGBA' and i.links and not any(q in i.name.lower() for q in('nor','rough','alpha','mask','opac'))]; print('grp',m.name,[(i.name,i.type,bool(i.links)) for i in n.inputs])
            for i in T_:
                if not i.links: continue
                hs=t.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value=sat; mx=t.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; mx.inputs[7].default_value=(*rgb,1); t.links.new(i.links[0].from_socket,hs.inputs['Color']); t.links.new(hs.outputs[0],mx.inputs[6]); t.links.new(mx.outputs[2],i)
    print('tree mats',[m.name for m in bpy.data.materials if any(k in m.name for k in('fir_','tree'))]); [o.data.transform(Matrix.Diagonal((.80,.80,1,1))) for o in C['T_fir'].objects]; tint(('fir_',),(.38,.55,.43),.85); tint(('tree_small','island_tree_01'),(.27,.44,.27),.8); tint(('island_tree_02',),(.72,.95,.46),.95); tint(('grass_medium','dandelion','weed','nettle'),(.62,.72,.55),.95)
    miss=[i.name for i in bpy.data.images if i.source=='FILE' and not os.path.exists(bpy.path.abspath(i.filepath))]; print('missing images',miss[:8]); print({c.name:[(o.name,[round(x,2) for x in o.dimensions]) for o in c.objects][:3] for k,c in C.items() if k[:2] in('PH','T_')})
    ground(); meadow(C,[CAMH[:2]]); trees(C); hills(); sky(); key(); rain(); drips()
    lc=bpy.context.view_layer.layer_collection.children['Library']; lc.exclude=True
    bpy.ops.wm.save_as_mainfile(filepath=S+'/stage/scene.blend',compress=False)
