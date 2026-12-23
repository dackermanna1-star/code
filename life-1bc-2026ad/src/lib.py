import bpy, math, os, sys, numpy as np, random
from mathutils import Vector, Matrix, Euler
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(HERE); PH=ROOT+'/ph'; FPS=30
S=None
def lerp(a,b,t): return a+(b-a)*t
def clamp(x,a=0.,b=1.): return max(a,min(b,x))
def prog(t,a,b): return clamp((t-a)/(b-a))
def ss(x): x=clamp(x); return x*x*(3-2*x)
def io5(x): x=clamp(x); return 16*x**5 if x<.5 else 1-(-2*x+2)**5/2
def io3(x): x=clamp(x); return 4*x**3 if x<.5 else 1-(-2*x+2)**3/2
def out3(x): x=clamp(x); return 1-(1-x)**3
def out5(x): x=clamp(x); return 1-(1-x)**5
def in3(x): return clamp(x)**3
def back(x,s=1.7): x=clamp(x); return 1+(s+1)*(x-1)**3+s*(x-1)**2
def vlerp(a,b,t): return tuple(lerp(x,y,t) for x,y in zip(a,b))
def catmull(pts,t):
    """pts: [(time, value-tuple)], centripetal-ish hermite through keyed times"""
    if t<=pts[0][0]: return pts[0][1]
    if t>=pts[-1][0]: return pts[-1][1]
    i=max(k for k in range(len(pts)-1) if pts[k][0]<=t)
    t0,p0=pts[i]; t1,p1=pts[i+1]; h=t1-t0; u=(t-t0)/h
    def tan(j):
        if j==0: a,b=0,1
        elif j==len(pts)-1: a,b=j-1,j
        else: a,b=j-1,j+1
        return [(y-x)/(pts[b][0]-pts[a][0]) for x,y in zip(pts[a][1],pts[b][1])]
    m0,m1=tan(i),tan(i+1); a=2*u**3-3*u*u+1; b=u**3-2*u*u+u; c=-2*u**3+3*u*u; d=u**3-u*u
    return tuple(a*x+b*h*m+c*y+d*h*n for x,m,y,n in zip(p0,m0,p1,m1))

def reset(W=1920,H=1080,spp=12):
    global S; bpy.ops.wm.read_factory_settings(use_empty=True)
    S=bpy.context.scene; S.render.engine='CYCLES'; c=S.cycles; c.device='CPU'
    c.samples=spp; c.use_adaptive_sampling=False; c.max_bounces=3; c.diffuse_bounces=2; c.glossy_bounces=2; c.transmission_bounces=3; c.transparent_max_bounces=6
    c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.denoising_quality='BALANCED'; c.denoising_prefilter='FAST'; c.denoising_input_passes='RGB_ALBEDO_NORMAL'
    c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=6; c.sample_clamp_direct=0; c.filter_width=1.3
    c.use_light_tree=False
    r=S.render; r.resolution_x=W; r.resolution_y=H; r.fps=FPS; r.use_persistent_data=True; r.film_transparent=False
    r.image_settings.media_type='MULTI_LAYER_IMAGE'; r.image_settings.file_format='OPEN_EXR_MULTILAYER'; r.image_settings.color_depth='16'; r.image_settings.exr_codec='DWAA'
    S.view_layers[0].use_pass_z=True; S.view_settings.view_transform='Raw' if 'Raw' in [e.identifier for e in S.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Standard'
    S.frame_start=0; S.frame_end=2000
    global FOG; FOG=None; _mats.clear(); return S
_mats={}
FOG=None
def set_fog(D=.004,k=.05,amb=(.5,.6,.8),sun=(1.,.7,.4),g=8,sundir=(0,1,.1),base=0.,start=0.):
    """analytic exponential height fog as one shared node group"""
    global FOG; FOG=dict(D=D,k=k,amb=amb,sun=sun,g=g,sundir=Vector(sundir).normalized(),base=base,start=start)
    ng=bpy.data.node_groups.new('Fog','ShaderNodeTree'); I=ng.interface
    I.new_socket('Shader',in_out='INPUT',socket_type='NodeSocketShader'); I.new_socket('Alpha',in_out='INPUT',socket_type='NodeSocketFloat'); I.new_socket('Shader',in_out='OUTPUT',socket_type='NodeSocketShader')
    N=ng.nodes; L=ng.links; gi=N.new('NodeGroupInput'); go=N.new('NodeGroupOutput')
    def m(op,a,b=None,c=None):
        n=N.new('ShaderNodeMath'); n.operation=op
        for i,v in enumerate((a,b,c)):
            if v is None: continue
            if hasattr(v,'links') or hasattr(v,'is_linked'): L.new(v,n.inputs[i])
            else: n.inputs[i].default_value=v
        return n.outputs[0]
    cd=N.new('ShaderNodeCameraData'); geo=N.new('ShaderNodeNewGeometry'); lp=N.new('ShaderNodeLightPath')
    val=lambda name,v:(lambda n:(setattr(n,'name',name),setattr(n.outputs[0],'default_value',v),n.outputs[0])[-1])(N.new('ShaderNodeValue'))
    vD=val('D',D); vk=val('k',k); vb=val('base',base); vs=val('start',start)
    dist=cd.outputs['View Distance']; sp=N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'],sp.inputs[0]); si=N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Incoming'],si.inputs[0])
    pz=m('SUBTRACT',sp.outputs[2],vb); cz=m('ADD',pz,m('MULTIPLY',si.outputs[2],dist))
    dz=m('SUBTRACT',pz,cz); dzs=m('MULTIPLY',m('MAXIMUM',m('ABSOLUTE',dz),.01),m('SUBTRACT',m('MULTIPLY',m('GREATER_THAN',dz,0),2),1))
    ec=m('EXPONENT',m('MULTIPLY',m('MULTIPLY',cz,vk),-1)); ep=m('EXPONENT',m('MULTIPLY',m('MULTIPLY',pz,vk),-1))
    od=m('MULTIPLY',m('MULTIPLY',vD,m('MAXIMUM',m('SUBTRACT',dist,vs),0)),m('DIVIDE',m('SUBTRACT',ec,ep),m('MULTIPLY',dzs,vk)))
    f=m('SUBTRACT',1,m('EXPONENT',m('MULTIPLY',m('MAXIMUM',od,0),-1)))
    f=m('MULTIPLY',m('MULTIPLY',f,gi.outputs['Alpha']),lp.outputs['Is Camera Ray'])
    dt=N.new('ShaderNodeVectorMath'); dt.operation='DOT_PRODUCT'; L.new(geo.outputs['Incoming'],dt.inputs[0]); dt.inputs[1].default_value=-FOG['sundir']
    ph=m('POWER',m('MAXIMUM',dt.outputs['Value'],0),g)
    mx=N.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.name='fogcol'; L.new(ph,mx.inputs[0]); mx.inputs[6].default_value=(*amb,1); mx.inputs[7].default_value=(*sun,1)
    em=N.new('ShaderNodeEmission'); L.new(mx.outputs[2],em.inputs[0]); ms=N.new('ShaderNodeMixShader'); L.new(f,ms.inputs[0]); L.new(gi.outputs['Shader'],ms.inputs[1]); L.new(em.outputs[0],ms.inputs[2]); L.new(ms.outputs[0],go.inputs[0])
    FOG['ng']=ng; return ng
def fogify(mat):
    if FOG is None or mat is None or mat.get('fog'): return mat
    nt=mat.node_tree; out=next((n for n in nt.nodes if n.type=='OUTPUT_MATERIAL' and n.is_active_output),None)
    if not out or not out.inputs[0].links: return mat
    src=out.inputs[0].links[0].from_socket; g=nt.nodes.new('ShaderNodeGroup'); g.node_tree=FOG['ng']; g.inputs['Alpha'].default_value=1
    al=next((s for s in src.node.inputs if s.name=='Alpha'),None)
    if al is not None and al.links: nt.links.new(al.links[0].from_socket,g.inputs['Alpha'])
    nt.links.new(src,g.inputs['Shader']); nt.links.new(g.outputs[0],out.inputs[0]); mat['fog']=1; return mat
def fogall():
    for m in bpy.data.materials:
        if m.users: fogify(m)

def hdr_cache(name,clampv,flipbelow=True):
    import cv2; os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
    p=f'{ROOT}/cache/{name}_{clampv}.hdr'; os.makedirs(ROOT+'/cache',exist_ok=True)
    if not os.path.exists(p):
        im=cv2.imread(f'{PH}/h/{name}.hdr',cv2.IMREAD_UNCHANGED).astype(np.float32); l=im.max(2,keepdims=True); im*=np.minimum(1,clampv/np.maximum(l,1e-6)); cv2.imwrite(p+'.tmp.hdr',im); os.replace(p+'.tmp.hdr',p)
    return p
def sun_uv(name):
    import cv2; im=cv2.imread(f'{PH}/h/{name}.hdr',cv2.IMREAD_UNCHANGED); im=cv2.GaussianBlur(cv2.resize(im,(1024,512),interpolation=cv2.INTER_AREA),(0,0),3).sum(2); y,x=np.unravel_index(im.argmax(),im.shape); return x/1024,y/512
def sky(name,strength=1.,clampv=12.,sun_az=None,tint=(1,1,1),horizon_fog=True,cam_strength=None,sat=1.,fogk=1.):
    """HDRI world; rotated so its sun sits at world azimuth sun_az (deg, 0=+Y clockwise to +X)."""
    w=bpy.data.worlds.new(name); S.world=w; w.use_nodes=True; nt=w.node_tree; N=nt.nodes; L=nt.links; N.clear()
    tc=N.new('ShaderNodeTexCoord'); mp=N.new('ShaderNodeMapping'); mp.name='rot'; env=N.new('ShaderNodeTexEnvironment'); env.image=bpy.data.images.load(hdr_cache(name,clampv)); env.interpolation='Linear'
    L.new(tc.outputs['Generated'],mp.inputs[0]); L.new(mp.outputs[0],env.inputs[0])
    if sun_az is not None:
        u,_=sun_uv(name); a=math.pi-u*2*math.pi   # blender: u=0.5 -> -... x axis
        world=math.radians(90-sun_az); mp.inputs['Rotation'].default_value=(0,0,a-world)
    hs=N.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value=sat; L.new(env.outputs[0],hs.inputs['Color'])
    mu=N.new('ShaderNodeMix'); mu.data_type='RGBA'; mu.blend_type='MULTIPLY'; mu.inputs[0].default_value=1; mu.inputs[7].default_value=(*tint,1); L.new(hs.outputs[0],mu.inputs[6])
    bg=N.new('ShaderNodeBackground'); bg.name='bg'; bg.inputs[1].default_value=strength; L.new(mu.outputs[2],bg.inputs[0]); out=N.new('ShaderNodeOutputWorld'); last=bg.outputs[0]
    lp=N.new('ShaderNodeLightPath')
    if cam_strength is not None:
        b2=N.new('ShaderNodeBackground'); b2.name='bgcam'; b2.inputs[1].default_value=cam_strength; L.new(mu.outputs[2],b2.inputs[0]); mx=N.new('ShaderNodeMixShader'); L.new(lp.outputs['Is Camera Ray'],mx.inputs[0]); L.new(last,mx.inputs[1]); L.new(b2.outputs[0],mx.inputs[2]); last=mx.outputs[0]
    if FOG and horizon_fog:
        def m(op,a,b=None):
            n=N.new('ShaderNodeMath'); n.operation=op
            for i,v in enumerate((a,b)):
                if v is None: continue
                (L.new(v,n.inputs[i]) if hasattr(v,'links') else setattr(n.inputs[i],'default_value',v))
            return n.outputs[0]
        sp=N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Generated'],sp.inputs[0])
        od=m('DIVIDE',FOG['D']/FOG['k']*fogk,m('MAXIMUM',sp.outputs[2],.002)); f=m('MULTIPLY',m('SUBTRACT',1,m('EXPONENT',m('MULTIPLY',od,-1))),lp.outputs['Is Camera Ray'])
        dt=N.new('ShaderNodeVectorMath'); dt.operation='DOT_PRODUCT'; L.new(tc.outputs['Generated'],dt.inputs[0]); dt.inputs[1].default_value=FOG['sundir']
        ph=m('POWER',m('MAXIMUM',dt.outputs['Value'],0),FOG['g']); mc=N.new('ShaderNodeMix'); mc.data_type='RGBA'; mc.name='fogcol'; L.new(ph,mc.inputs[0]); mc.inputs[6].default_value=(*FOG['amb'],1); mc.inputs[7].default_value=(*FOG['sun'],1)
        em=N.new('ShaderNodeBackground'); L.new(mc.outputs[2],em.inputs[0]); mx=N.new('ShaderNodeMixShader'); L.new(f,mx.inputs[0]); L.new(last,mx.inputs[1]); L.new(em.outputs[0],mx.inputs[2]); last=mx.outputs[0]
    L.new(last,out.inputs[0]); return w
def flat_world(col,strength=1):
    w=bpy.data.worlds.new('flat'); S.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.name='bg'; b.inputs[0].default_value=(*col,1); b.inputs[1].default_value=strength; return w
def sundir(az,el): a,e=math.radians(az),math.radians(el); return Vector((math.sin(a)*math.cos(e),math.cos(a)*math.cos(e),math.sin(e)))
def sun(az,el,energy=4,col=(1,.9,.75),angle=.6):
    l=bpy.data.lights.new('Sun','SUN'); l.energy=energy; l.color=col; l.angle=math.radians(angle); o=bpy.data.objects.new('Sun',l); o.rotation_mode='QUATERNION'; o.rotation_quaternion=sundir(az,el).to_track_quat('Z','Y'); link(o); return o
def point(loc,energy,col=(1,.6,.3),r=.1):
    l=bpy.data.lights.new('P','POINT'); l.energy=energy; l.color=col; l.shadow_soft_size=r; o=bpy.data.objects.new('P',l); o.location=loc; link(o); return o
def area(loc,target,size,energy,col=(1,1,1)):
    l=bpy.data.lights.new('A','AREA'); l.energy=energy; l.color=col; l.shape='RECTANGLE'; l.size,l.size_y=size; o=bpy.data.objects.new('A',l); o.location=loc; o.rotation_mode='QUATERNION'; o.rotation_quaternion=(Vector(loc)-Vector(target)).to_track_quat('Z','Y'); link(o); return o
def link(o): S.collection.objects.link(o); return o

# ---------- materials
def mat(name,col=(.8,.8,.8),rough=.5,metal=0.,emit=None,es=1.,spec=.5,coat=0.,trans=0.):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); i=b.inputs
    i['Base Color'].default_value=(*col,1); i['Roughness'].default_value=rough; i['Metallic'].default_value=metal; i['Specular IOR Level'].default_value=spec; i['Coat Weight'].default_value=coat; i['Transmission Weight'].default_value=trans
    if emit: i['Emission Color'].default_value=(*emit,1); i['Emission Strength'].default_value=es
    return m
def emis(name,col,s):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); e=nt.nodes.new('ShaderNodeEmission'); e.name='em'; e.inputs[0].default_value=(*col,1); e.inputs[1].default_value=s; o=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0],o.inputs[0]); return m
def img(path,data=False):
    im=bpy.data.images.load(path,check_existing=True)
    if data: im.colorspace_settings.name='Non-Color'
    return im
def pbr(tex,scale=1.,box=True,tint=(1,1,1),rough=1.,bump=1.,sat=1.,metal=0.,snow=0.,snowcol=(.85,.9,1.),dirt=None,blend=.25,val=1.,name=None,moss=0.,spec=.4):
    """textured material; box=object-space triplanar in metres (1/scale metres per tile)"""
    key=(tex,scale,box,tint,rough,bump,sat,metal,snow,dirt,val,moss)
    if key in _mats: return _mats[key]
    d=f'{PH}/t/{tex}/'; f={x.split('.')[0]:d+x for x in os.listdir(d)}
    m=bpy.data.materials.new(name or tex); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; L=nt.links; b=next(n for n in N if n.type=='BSDF_PRINCIPLED'); b.inputs['Metallic'].default_value=metal; b.inputs['Specular IOR Level'].default_value=spec
    tc=N.new('ShaderNodeTexCoord'); mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(scale,)*3; L.new(tc.outputs['Object' if box else 'UV'],mp.inputs[0])
    def t(k,data):
        n=N.new('ShaderNodeTexImage'); n.image=img(f[k],data); 
        if box: n.projection='BOX'; n.projection_blend=blend
        L.new(mp.outputs[0],n.inputs[0]); return n
    c=t('diff',False); hs=N.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value=sat; hs.inputs['Value'].default_value=val; L.new(c.outputs[0],hs.inputs['Color'])
    mu=N.new('ShaderNodeMix'); mu.data_type='RGBA'; mu.blend_type='MULTIPLY'; mu.inputs[0].default_value=1; mu.inputs[7].default_value=(*tint,1); L.new(hs.outputs[0],mu.inputs[6]); col=mu.outputs[2]
    r=t('rough',True); rm=N.new('ShaderNodeMath'); rm.operation='MULTIPLY'; rm.inputs[1].default_value=rough; rm.use_clamp=True; L.new(r.outputs[0],rm.inputs[0]); ro=rm.outputs[0]
    if dirt or moss:
        nz=N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=.35; nz.inputs['Detail'].default_value=6; L.new(tc.outputs['Object'],nz.inputs['Vector']); cr=N.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=.42; cr.color_ramp.elements[1].position=.62; L.new(nz.outputs[0],cr.inputs[0])
        d2=N.new('ShaderNodeMix'); d2.data_type='RGBA'; d2.blend_type='MULTIPLY'; L.new(cr.outputs[0],d2.inputs[0]); L.new(col,d2.inputs[6]); d2.inputs[7].default_value=(*(dirt or (.45,.55,.25)),1); col=d2.outputs[2]
    if bump:
        h=t('disp',True) if 'disp' in f else c; bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=min(1,bump*.6); bp.inputs['Distance'].default_value=.05*bump/scale; L.new(h.outputs[0],bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal'])
    if snow:
        g=N.new('ShaderNodeNewGeometry'); s=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Normal'],s.inputs[0]); n2=N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=1.5; n2.inputs['Detail'].default_value=5; L.new(tc.outputs['Object'],n2.inputs['Vector'])
        a=N.new('ShaderNodeMath'); a.operation='MULTIPLY_ADD'; L.new(n2.outputs[0],a.inputs[0]); a.inputs[1].default_value=.7; a.inputs[2].default_value=-.35; ad=N.new('ShaderNodeMath'); L.new(s.outputs[2],ad.inputs[0]); L.new(a.outputs[0],ad.inputs[1]); cr=N.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=1-snow; cr.color_ramp.elements[1].position=min(1,1-snow+.12); L.new(ad.outputs[0],cr.inputs[0])
        sn=N.new('ShaderNodeMix'); sn.data_type='RGBA'; sn.name='snowmix'; L.new(cr.outputs[0],sn.inputs[0]); L.new(col,sn.inputs[6]); sn.inputs[7].default_value=(*snowcol,1); col=sn.outputs[2]
        rr=N.new('ShaderNodeMix'); L.new(cr.outputs[0],rr.inputs[0]); L.new(ro,rr.inputs[2]); rr.inputs[3].default_value=.65; ro=rr.outputs[0]
    L.new(col,b.inputs['Base Color']); L.new(ro,b.inputs['Roughness']); _mats[key]=m; return m

# ---------- assets
_lib={}
def asset(i,names=None):
    """append meshes from a poly haven blend; returns {name: object} (not linked to the scene)"""
    before=set(bpy.data.objects)
    with bpy.data.libraries.load(f'{PH}/m/{i}/{i}.blend') as (a,b): b.objects=[n for n in a.objects if (names is None or any(n==x or (x.endswith('*') and n.startswith(x[:-1])) for x in names))]
    out={o.name.split('.0')[0] if False else o.name:o for o in set(bpy.data.objects)-before}
    for o in out.values():
        for md in list(o.modifiers):
            if md.type in('NODES','WEIGHTED_NORMAL','DATA_TRANSFER','ARMATURE'): o.modifiers.remove(md)
    return out
def inst(o,loc=(0,0,0),rot=(0,0,0),scale=1,name=None,parent=None):
    n=bpy.data.objects.new(name or o.name+'_i',o.data); n.location=loc; n.rotation_euler=rot; n.scale=(scale,)*3 if isinstance(scale,(int,float)) else scale
    for a,b in zip(n.material_slots,o.material_slots): pass
    if parent: n.parent=parent
    return link(n)
def empty(loc=(0,0,0),rot=(0,0,0),scale=1): o=bpy.data.objects.new('E',None); o.location=loc; o.rotation_euler=rot; o.scale=(scale,)*3; return link(o)
def mesh(name,v,f,mats=(),uv=None,smooth=False,mi=None):
    me=bpy.data.meshes.new(name); v=np.asarray(v,np.float32); me.from_pydata(v.tolist(),[],f if isinstance(f,list) else np.asarray(f).tolist()); 
    for m in mats: me.materials.append(m)
    if uv is not None: l=me.uv_layers.new(); l.data.foreach_set('uv',np.asarray(uv,np.float32).ravel())
    if mi is not None: me.polygons.foreach_set('material_index',np.asarray(mi,np.int32))
    if smooth: me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool))
    me.update(); return bpy.data.objects.new(name,me)
def box(sx,sy,sz,m=None,bevel=0,z0=True,name='box'):
    a,b=sx/2,sy/2; z=(0,sz) if z0 else (-sz/2,sz/2); v=[(x,y,h) for h in z for x,y in((-a,-b),(a,-b),(a,b),(-a,b))]; o=mesh(name,v,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],[m] if m else [])
    if bevel: bmod(o,bevel)
    return o
def bmod(o,w,seg=2):
    md=o.modifiers.new('b','BEVEL'); md.width=w; md.segments=seg; md.limit_method='ANGLE'; md.angle_limit=.6; o.data.polygons.foreach_set('use_smooth',np.ones(len(o.data.polygons),bool)); md.harden_normals=False
    return o
def bake_mod(o):
    dg=bpy.context.evaluated_depsgraph_get()
    if o.name not in S.collection.all_objects: link(o); dg=bpy.context.evaluated_depsgraph_get(); un=True
    else: un=False
    dg.update(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=me
    if un: S.collection.objects.unlink(o)
    return o
def lathe(prof,seg=32,m=None,smooth=True,name='lathe',flute=None):
    p=np.array(prof,float); n=len(p); a=np.arange(seg)/seg*2*np.pi; v=[]
    for r,z in p:
        rr=r*np.ones(seg)
        if flute: rr=r*(1-flute[1]*(z>flute[2])*(z<flute[3])*np.abs(np.sin(a*flute[0]/2))**.8)
        v+=list(zip(rr*np.cos(a),rr*np.sin(a),np.full(seg,z)))
    f=[(i*seg+j,i*seg+(j+1)%seg,(i+1)*seg+(j+1)%seg,(i+1)*seg+j) for i in range(n-1) for j in range(seg)]+[tuple(range(seg))[::-1],tuple(range((n-1)*seg,n*seg))]
    return mesh(name,v,f,[m] if m else [],smooth=smooth)
def join(objs,name='joined'):
    """merge meshes honouring their transforms (no modifiers)"""
    V=[];F=[];MI=[];U=[];mats=[];off=0;hasuv=any(o.data.uv_layers for o in objs);sm=[]
    for o in objs:
        me=o.data; n=len(me.vertices); v=np.empty(n*3,np.float32); me.vertices.foreach_get('co',v); v=v.reshape(-1,3); M=np.array(o.matrix_basis); V.append(v@M[:3,:3].T+M[:3,3])
        idx=[]
        for s in (list(me.materials) or [None]):
            if s not in mats: mats.append(s)
            idx.append(mats.index(s))
        ls=np.empty(len(me.polygons),np.int32); me.polygons.foreach_get('loop_start',ls); lt=np.empty(len(me.polygons),np.int32); me.polygons.foreach_get('loop_total',lt); vi=np.empty(len(me.loops),np.int32); me.loops.foreach_get('vertex_index',vi); mi=np.empty(len(me.polygons),np.int32); me.polygons.foreach_get('material_index',mi); s_=np.empty(len(me.polygons),bool); me.polygons.foreach_get('use_smooth',s_)
        F.append((vi+off,lt)); MI.append(np.array(idx)[np.minimum(mi,len(idx)-1)]); sm.append(s_); off+=n
        if hasuv:
            u=np.zeros(len(me.loops)*2,np.float32)
            if me.uv_layers: me.uv_layers[0].data.foreach_get('uv',u)
            U.append(u)
    me=bpy.data.meshes.new(name); v=np.concatenate(V); vi=np.concatenate([a for a,_ in F]); lt=np.concatenate([b for _,b in F]); me.vertices.add(len(v)); me.vertices.foreach_set('co',v.ravel().astype(np.float32)); me.loops.add(len(vi)); me.loops.foreach_set('vertex_index',vi.astype(np.int32)); me.polygons.add(len(lt)); me.polygons.foreach_set('loop_start',np.concatenate([[0],np.cumsum(lt)[:-1]]).astype(np.int32))
    for m in mats: me.materials.append(m)
    me.polygons.foreach_set('material_index',np.concatenate(MI).astype(np.int32)); me.polygons.foreach_set('use_smooth',np.concatenate(sm))
    if hasuv: l=me.uv_layers.new(); l.data.foreach_set('uv',np.concatenate(U))
    me.update(calc_edges=True); me.validate(); return bpy.data.objects.new(name,me)
def at(o,loc=(0,0,0),rot=(0,0,0),scale=1):
    n=bpy.data.objects.new(o.name,o.data); n.matrix_basis=Matrix.LocRotScale(Vector(loc),Euler(rot),Vector((scale,)*3 if isinstance(scale,(int,float)) else scale)); return n
def text(s,font,size=1.,depth=.2,bevel=.02,m=None,res=6,space=1.,bseg=2,center=True):
    c=bpy.data.curves.new('t','FONT'); c.body=s; c.font=bpy.data.fonts.load(f'{ROOT}/fonts/{font}.ttf',check_existing=True); c.size=1; c.extrude=.1; c.resolution_u=res; c.space_character=space
    o=bpy.data.objects.new('t_'+s,c); link(o); dg=bpy.context.evaluated_depsgraph_get(); bb=np.array(o.bound_box); h=bb[:,1].max()-bb[:,1].min(); k=size/h; c.size=k; c.extrude=depth/2-bevel; c.bevel_depth=bevel; c.bevel_resolution=bseg; c.offset=-bevel*.6
    dg.update(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o); v=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',v); v=v.reshape(-1,3); cx=(v[:,0].min()+v[:,0].max())/2 if center else v[:,0].min(); w=np.c_[v[:,0]-cx,-v[:,2],v[:,1]-v[:,1].min()]; me.vertices.foreach_set('co',w.ravel().astype(np.float32)); me.materials.clear()
    if m: me.materials.append(m)
    me.update(); n=bpy.data.objects.new('txt_'+s,me); n['w']=float(w[:,0].max()-w[:,0].min()); return n   # stands on XZ plane, faces -Y, base at z=0
def digits(s,font,size,depth,bevel,m,gap=.06,**k):
    """each glyph a separate object; returns [(obj, x)]"""
    out=[];x=0
    for ch in s:
        if ch==' ': x+=size*.35; continue
        o=text(ch,font,size,depth,bevel,m,**k); w=o['w']; out.append((o,x+w/2)); x+=w+gap*size
    tot=x-gap*size; return [(o,a-tot/2) for o,a in out],tot
from functools import lru_cache
def fbm(x,y,seed=0,octaves=5,lac=2.03,gain=.5):
    rs=np.random.RandomState(seed); P=rs.permutation(256); P=np.r_[P,P]; G=rs.rand(256)*2-1; x=np.asarray(x,float); y=np.asarray(y,float); s=0;a=1.;tot=0
    for o in range(octaves):
        xi=np.floor(x).astype(int); yi=np.floor(y).astype(int); u=x-xi; v=y-yi; u=u*u*u*(u*(u*6-15)+10); v=v*v*v*(v*(v*6-15)+10); h=lambda i,j:G[P[(P[(xi+i)&255]+yi+j)&255]]
        s=s+a*((h(0,0)*(1-u)+h(1,0)*u)*(1-v)+(h(0,1)*(1-u)+h(1,1)*u)*v); tot+=a; a*=gain; x=x*lac+17.3; y=y*lac+9.1
    return s/tot
def terrain(fn,x0,x1,y0,y1,n,m,name='terrain',warp=None):
    nx=n; ny=int(n*(y1-y0)/(x1-x0)); X,Y=np.meshgrid(np.linspace(x0,x1,nx),np.linspace(y0,y1,ny)); 
    if warp: X,Y=warp(X,Y)
    Z=fn(X,Y); v=np.c_[X.ravel(),Y.ravel(),Z.ravel()]; i=np.arange(nx*ny).reshape(ny,nx); f=np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4)
    return link(mesh(name,v,f,[m],smooth=True))

# ---------- animation / camera
def bake(o,f0,f1,fn,step=1):
    """fn(t seconds)->dict(loc=,rot=,scale=,quat=)"""
    for f in range(f0-1,f1+2,step):
        d=fn(f/FPS)
        if 'loc' in d: o.location=d['loc']; o.keyframe_insert('location',frame=f)
        if 'rot' in d: o.rotation_euler=d['rot']; o.keyframe_insert('rotation_euler',frame=f)
        if 'quat' in d: o.rotation_mode='QUATERNION'; o.rotation_quaternion=d['quat']; o.keyframe_insert('rotation_quaternion',frame=f)
        if 'scale' in d: s=d['scale']; o.scale=(s,)*3 if isinstance(s,(int,float)) else s; o.keyframe_insert('scale',frame=f)
    linear(o)
def linear(idb):
    ad=idb.animation_data
    if ad and ad.action:
        for fc in fcurves(ad.action):
            for k in fc.keyframe_points: k.interpolation='LINEAR'
def fcurves(act):
    if hasattr(act,'fcurves'): return list(act.fcurves)
    return [fc for l in act.layers for s in l.strips for cb in s.channelbags for fc in cb.fcurves]
def bakeval(sock,f0,f1,fn,path='default_value',idb=None):
    for f in range(f0-1,f1+2): setattr(sock,path,fn(f/FPS)); sock.keyframe_insert(path,frame=f)
    if idb is not None: linear(idb)
def cam_quat(p,t,roll=0.):
    q=(Vector(p)-Vector(t)).to_track_quat('Z','Y'); return q@Euler((0,0,math.radians(roll))).to_quaternion()
def camera(f0,f1,fn):
    """fn(t)->dict(pos,tgt,lens,roll,focus,fstop)"""
    c=bpy.data.cameras.new('cam'); o=link(bpy.data.objects.new('cam',c)); S.camera=o; c.sensor_width=36; c.clip_start=.02; c.clip_end=20000; c.dof.use_dof=True; c.dof.aperture_blades=0; o.rotation_mode='QUATERNION'; prev=None
    for f in range(f0-1,f1+2):
        d=fn(f/FPS); o.location=d['pos']; q=cam_quat(d['pos'],d['tgt'],d.get('roll',0))
        if prev is not None and q.dot(prev)<0: q.negate()
        prev=q; o.rotation_quaternion=q; o.keyframe_insert('location',frame=f); o.keyframe_insert('rotation_quaternion',frame=f)
        c.lens=d.get('lens',28); c.keyframe_insert('lens',frame=f); fo=d.get('focus'); c.dof.focus_distance=fo if fo else (Vector(d['pos'])-Vector(d['tgt'])).length; c.dof.keyframe_insert('focus_distance',frame=f); c.dof.aperture_fstop=d.get('fstop',64); c.dof.keyframe_insert('aperture_fstop',frame=f)
    linear(o); linear(c); return o
def mblur(on=True,shutter=.5):
    S.render.use_motion_blur=on; S.render.motion_blur_shutter=shutter; S.render.motion_blur_position='CENTER'
def tree(loc=(0,0,0),scale=2.,rot=0.,lod=1):
    a=asset('island_tree_01',[f'island_tree_01_LOD{lod}']); o=list(a.values())[0]; n=bpy.data.objects.new('TREE',o.data); n.location=loc; n.scale=(scale,)*3; n.rotation_euler=(0,0,rot); link(n)
    return n
