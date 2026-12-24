"""usage: bake.py <scene module> <spp> [lightmap size scale] [layers]
Builds the scene, packs lightmaps, path-traces sky / sun-bounce / lamp irradiance with Cycles, writes $RAW/baked/<scene>.npz"""
import sys, os, time, importlib, numpy as np
sys.path.insert(0, os.path.dirname(__file__)); from geo import *; from materials import MATS, NEUTRAL; from PIL import Image
MOD, SPP = sys.argv[1], int(sys.argv[2]); LS=float(sys.argv[3]) if len(sys.argv)>3 else 1; LAYERS=(sys.argv[4] if len(sys.argv)>4 else 'sky,sun,lamp').split(',')
t0=time.time(); mod=importlib.import_module(MOD); S=mod.S; OUT=f'{RAW}/baked'; os.makedirs(OUT,exist_ok=True); CFG=getattr(mod,'BAKE',{})
if CFG.get('nosky'): LAYERS=[l for l in LAYERS if l=='lamp']
_avg={}
def avg(path):
    if path not in _avg:
        try: a=np.asarray(Image.open(path).convert('RGB').resize((32,32),Image.BOX)).astype('f')/255; _avg[path]=(np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)).reshape(-1,3).mean(0)
        except Exception: _avg[path]=np.array([.5]*3)
    return _avg[path]
def albedo(m):
    if m.startswith('m:'):
        d=S.modelmats[m]; c=avg(f"{d['dir']}/{d['diff']}") if d['diff'] else np.array([.8]*3); return np.clip(c*np.array(d['color'][:3]),.01,.85), d['glass']
    d=MATS[m]; c=np.array(d['c']); 
    if d['t'] and os.path.exists(f"{RAW}/tex/{d['t']}/diff.jpg"): c=c*(.80 if d['t'] in NEUTRAL else avg(f"{RAW}/tex/{d['t']}/diff.jpg"))
    if d['m']>.5: c=c*.6
    return np.clip(c,.005,.86), d['k'] in('glass','decal','sheer')
# ---------------------------------------------------------------- split parts
import bakesplit
A,V,DY=bakesplit.split(S,lambda m:albedo(m)[1]); atlas=bakesplit.packall(S,A,CFG,LS)
for r,(z,d) in atlas.items(): print('atlas',r,z,'density %.0f px/m'%d)
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; cy=sc.cycles; cy.device='CPU'; cy.samples=SPP; cy.use_adaptive_sampling=False; cy.max_bounces=6; cy.diffuse_bounces=6; cy.glossy_bounces=0; cy.transmission_bounces=0; cy.transparent_max_bounces=4; cy.sample_clamp_indirect=CFG.get('clamp',4); cy.caustics_reflective=cy.caustics_refractive=False; cy.use_light_tree=True
bm={}
def bmat(m):
    if m in bm: return bm[m]
    c,clear=albedo(m); x=bpy.data.materials.new(m[:60]); x.use_nodes=True; nt=x.node_tree; nt.nodes.clear(); o=nt.nodes.new('ShaderNodeOutputMaterial'); d=nt.nodes.new('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value=(*c,1); s=d
    tr=0 if m.startswith('m:') else MATS[m].get('trans',0)
    if tr: 
        t=nt.nodes.new('ShaderNodeBsdfTranslucent'); t.inputs[0].default_value=(*c,1); mx=nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value=tr; nt.links.new(d.outputs[0],mx.inputs[1]); nt.links.new(t.outputs[0],mx.inputs[2]); s=mx
    nt.links.new(s.outputs[0],o.inputs[0]); im=nt.nodes.new('ShaderNodeTexImage'); nt.nodes.active=im; x['im']=im.name; bm[m]=x; return x
def mesh(name,ps,uv2=False):
    n=np.cumsum([0]+[len(p.P) for p in ps]); P=np.vstack([p.P for p in ps]); N=np.vstack([p.N for p in ps]); T=np.vstack([p.T+o for p,o in zip(ps,n)]); m=bpy.data.meshes.new(name); m.vertices.add(len(P)); m.vertices.foreach_set('co',P.astype('f4').ravel()); m.loops.add(len(T)*3); m.loops.foreach_set('vertex_index',T.astype('i4').ravel()); m.polygons.add(len(T)); m.polygons.foreach_set('loop_start',np.arange(len(T),dtype='i4')*3)
    names=sorted({p.mat for p in ps}); [m.materials.append(bmat(q)) for q in names]; m.polygons.foreach_set('material_index',np.concatenate([np.full(len(p.T),names.index(p.mat)) for p in ps]).astype('i4')); m.polygons.foreach_set('use_smooth',np.ones(len(T),'?')); m.update(calc_edges=True)
    if uv2: u=m.uv_layers.new(name='lm'); u.data.foreach_set('uv',np.c_[np.vstack([p.U2 for p in ps])[:,0],1-np.vstack([p.U2 for p in ps])[:,1]][T.ravel()].astype('f4').ravel())
    m.normals_split_custom_set_from_vertices(N.astype('f4')); o=bpy.data.objects.new(name,m); sc.collection.objects.link(o); return o,n
obj={}
for r,ps in A.items(): obj['A_'+r]=mesh('A_'+r,ps,True)
OV=mesh('V',V) if V else None
def points(name,ps):
    """one micro-triangle per unique (position, normal): each covers exactly one texel, so a vertex bake costs one sample set per vertex"""
    P=np.vstack([p.P for p in ps]); N=np.vstack([p.N for p in ps]); q=np.c_[np.round(P*1000),np.round(N*8)].astype('i4'); _,ix,inv=np.unique(q,axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); P,N=P[ix],N[ix]; n=len(P); size=int(np.ceil(np.sqrt(n)))
    x=unit(np.cross(N,np.where(np.abs(N[:,2:3])<.9,[[0,0,1.]],[[1.,0,0]]))); y=np.cross(N,x); O=P+N*.0025; e=.0012; W=np.stack([O-x*e-y*e*.6,O+x*e-y*e*.6,O+y*e*1.2],1).reshape(-1,3)
    m=bpy.data.meshes.new(name); m.vertices.add(n*3); m.vertices.foreach_set('co',W.astype('f4').ravel()); m.loops.add(n*3); m.loops.foreach_set('vertex_index',np.arange(n*3,dtype='i4')); m.polygons.add(n); m.polygons.foreach_set('loop_start',np.arange(n,dtype='i4')*3); m.update(calc_edges=True); m.materials.append(bmat('white'))
    i=np.arange(n)%size; j=np.arange(n)//size; uv=np.stack([np.c_[i+.06,j+.12],np.c_[i+.94,j+.12],np.c_[i+.5,j+.97]],1).reshape(-1,2)/size; u=m.uv_layers.new(name='lm'); u.data.foreach_set('uv',uv.astype('f4').ravel())
    o=bpy.data.objects.new(name,m); sc.collection.objects.link(o); o.visible_diffuse=o.visible_shadow=o.visible_glossy=o.visible_transmission=False; print('points',name,len(inv),'->',n); return o,size,inv,n
ALL=V+DY; PT=points('P',ALL)
# ---------------------------------------------------------------- lights
def quat_to(d): from mathutils import Vector; return Vector(d).to_track_quat('-Z','Y').to_euler()
Lobj=[]
for L in S.lights:
    d=bpy.data.lights.new('l',L['kind']); d.energy=L['W']*(1 if L['kind']!='SPOT' else 6); d.color=L['col']
    if L['kind']=='AREA': d.shape='RECTANGLE'; d.size=L['size']; d.size_y=L['size2'] or L['size']; d.spread=2.6
    else: d.shadow_soft_size=L['size']
    if L['kind']=='SPOT': d.spot_size=np.radians(L['spot']); d.spot_blend=L['blend']
    o=bpy.data.objects.new('l',d); o.location=L['pos']; o.rotation_euler=quat_to(L['dir'])
    if L['kind']=='AREA':   # keep the long edge along its axis
        dv=np.array(L['dir']); ax=np.array([1,0,0]) if (L['size']>= (L['size2'] or 0)) else np.array([1,0,0]); z=-unit(dv); 
        x=np.array([1.,0,0]); x=unit(x-z*(x@z)); y=np.cross(z,x)
        if abs(z[0])>.9: x=np.array([0,0,1.]); y=np.cross(z,x)
        s1,s2=L['size'],L['size2'] or L['size']
        # size is the x-extent, size2 the y-extent (or z for wall-mounted strips)
        from mathutils import Matrix
        if abs(dv[2])<.5 and abs(dv[0])<abs(dv[1])*.5: pass
        o.rotation_euler=Matrix(np.c_[x,y,z].tolist()).to_euler(); 
        if abs(z[0])>.9: d.size,d.size_y=s1,s2
    sc.collection.objects.link(o); Lobj.append(o)
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes['Background'] if 'Background' in nt.nodes else nt.nodes.new('ShaderNodeBackground')
if not nt.nodes.get('World Output'): o=nt.nodes.new('ShaderNodeOutputWorld'); nt.links.new(bg.outputs[0],o.inputs[0])
tc=nt.nodes.new('ShaderNodeTexCoord'); sp=nt.nodes.new('ShaderNodeSeparateXYZ'); rp=nt.nodes.new('ShaderNodeValToRGB'); mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-1; nt.links.new(tc.outputs['Generated'],sp.inputs[0]); nt.links.new(sp.outputs[2],mr.inputs[0]); nt.links.new(mr.outputs[0],rp.inputs[0]); e=rp.color_ramp.elements
SKYC=CFG.get('sky',[(0,(.16,.16,.16)),(.47,(.30,.31,.33)),(.505,(.95,.97,1.0)),(.62,(.62,.74,.95)),(1,(.34,.48,.78))])
while len(e)<len(SKYC): e.new(.5)
for q,(a,c) in zip(e,SKYC): q.position=a; q.color=(*c,1)
nt.links.new(rp.outputs[0],bg.inputs[0])
SUN=None
if CFG.get('sun'):
    d=bpy.data.lights.new('sun','SUN'); d.energy=CFG['sun'].get('E',10); d.angle=np.radians(1.2); d.color=CFG['sun'].get('col',(1,1,1)); SUN=bpy.data.objects.new('sun',d); SUN.rotation_euler=quat_to(-np.array(CFG['sun']['to'])); sc.collection.objects.link(SUN)
ports=[]
for (x0,x1,z0,z1,y,s) in CFG.get('portals',[]):
    d=bpy.data.lights.new('p','AREA'); d.shape='RECTANGLE'; d.size=x1-x0; d.size_y=z1-z0; d.cycles.is_portal=True; o=bpy.data.objects.new('p',d); o.location=((x0+x1)/2,y,(z0+z1)/2); o.rotation_euler=(np.pi/2 if s<0 else -np.pi/2,0,0); sc.collection.objects.link(o); ports.append(o)
print('built',round(time.time()-t0,1),'s',flush=True)
os.environ.setdefault('X','1')
import ctypes, glob
import oidn
def denoise(a):
    d=oidn.NewDevice(); oidn.CommitDevice(d); f=oidn.NewFilter(d,'RTLightmap'); a=np.ascontiguousarray(a.astype('f4')); r=np.zeros_like(a); oidn.SetSharedFilterImage(f,'color',a,oidn.FORMAT_FLOAT3,a.shape[1],a.shape[0]); oidn.SetSharedFilterImage(f,'output',r,oidn.FORMAT_FLOAT3,a.shape[1],a.shape[0]); oidn.CommitFilter(f); oidn.ExecuteFilter(f); oidn.ReleaseFilter(f); oidn.ReleaseDevice(d); return np.maximum(r,0)
res={}
def sel(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
only=os.environ.get('ROOMS'); only=only.split(',') if only else None
for layer in LAYERS:
    bg.inputs[1].default_value=1.0*CFG.get('skyk',1) if layer=='sky' else 0
    for o in ports: o.hide_render=layer!='sky'
    if SUN: SUN.hide_render=layer!='sun'
    for o in Lobj: o.hide_render=layer!='lamp'
    if layer=='sun' and not SUN: continue
    pf={'INDIRECT'} if layer=='sun' else {'DIRECT','INDIRECT'}
    for r in A:
        if only and r not in only: continue
        o,n=obj['A_'+r]; size=atlas[r][0]; im=bpy.data.images.new('t',size,size,float_buffer=True,alpha=False)
        for m in o.data.materials: nd=m.node_tree.nodes[m['im']]; nd.image=im; m.node_tree.nodes.active=nd
        sel(o); bpy.ops.object.bake(type='DIFFUSE',pass_filter=pf,margin=6,margin_type='EXTEND'); a=np.zeros(size*size*4,'f4'); im.pixels.foreach_get(a); a=a.reshape(size,size,4)[::-1,:,:3]; res[f'A_{r}_{layer}']=denoise(a).astype('f2'); bpy.data.images.remove(im)
        print(layer,r,round(time.time()-t0,1),'mean %.3f'%a.mean(),flush=True)
    if only and 'V' not in only: continue
    o,size,inv,n=PT; im=bpy.data.images.new('t',size,size,float_buffer=True,alpha=False); m=o.data.materials[0]; nd=m.node_tree.nodes[m['im']]; nd.image=im; m.node_tree.nodes.active=nd; cy.samples=max(4,int(SPP*CFG.get('vspp',1.5))); sel(o)
    bpy.ops.object.bake(type='DIFFUSE',pass_filter=pf,margin=0); cy.samples=SPP; a=np.zeros(size*size*4,'f4'); im.pixels.foreach_get(a); c=a.reshape(-1,4)[:n,:3][inv].copy(); bpy.data.images.remove(im)
    nn=np.cumsum([0]+[len(p.P) for p in ALL]); T=np.vstack([p.T+q for p,q in zip(ALL,nn)]); E=np.r_[T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]; NN=np.vstack([p.N for p in ALL]); cosw=np.clip((NN[E[:,0]]*NN[E[:,1]]).sum(1),0,1)**8*.8; L_=len(c)
    for _ in range(3):   # edge-aware smoothing along the mesh cleans up residual noise
        g=np.log(c+1e-3); w_=cosw*np.exp(-2*np.abs(g[E[:,0]]-g[E[:,1]]).max(1)); w2=np.r_[w_,w_]; i_=np.r_[E[:,0],E[:,1]]; j_=np.r_[E[:,1],E[:,0]]; den=1+np.bincount(i_,w2,L_); c=np.stack([(c[:,k]+np.bincount(i_,w2*c[j_,k],L_))/den for k in range(3)],1)
    k=sum(len(p.P) for p in V); res[f'V_{layer}']=np.maximum(c[:k],0).astype('f2'); res[f'D_{layer}']=np.maximum(c[k:],0).astype('f2'); print(layer,'V',n,round(time.time()-t0,1),'mean %.3f'%c.mean(),flush=True)
old={}
f=f'{OUT}/{MOD}.npz'
if only and os.path.exists(f): old=dict(np.load(f))
old.update(res); np.savez(f,**old); print('saved',f,round(time.time()-t0,1))
