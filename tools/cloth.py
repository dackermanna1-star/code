"""Cloth simulations (duvet, throw, draped towel, hung curtain) -> $RAW/cloth/*.npz"""
import bpy, os, sys, numpy as np, math
RAW=os.environ['RAW']; os.makedirs(f'{RAW}/cloth',exist_ok=True)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.frame_start=1; sc.frame_end=200
def obst(a,b,r=.05):
    bpy.ops.mesh.primitive_cube_add(size=1,location=[(p+q)/2 for p,q in zip(a,b)]); o=bpy.context.object; o.scale=[q-p for p,q in zip(a,b)]
    bpy.ops.object.transform_apply(scale=True,location=False); m=o.modifiers.new('b','BEVEL'); m.width=r; m.segments=5; o.modifiers.new('c','COLLISION'); o.collision.thickness_outer=.012; o.collision.cloth_friction=18; return o
def cyl(p,r,l,axis):
    bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=l,location=p,rotation=axis,vertices=24); o=bpy.context.object; o.modifiers.new('c','COLLISION'); o.collision.thickness_outer=.006; o.collision.cloth_friction=30
def cloth(name,w,d,loc,nx,ny,frames,mass=.35,bend=.8,press=0,jitter=.01,rot=0,shear=5,pin=None,tilt=0):
    v=[];uv=[];rg=np.random.default_rng(5)
    for j in range(ny+1):
        for i in range(nx+1): v.append(((i/nx-.5)*w,(j/ny-.5)*d,rg.normal()*jitter+.02*math.sin(i*.35+j*.2))); uv.append((i/nx*w,j/ny*d))
    f=[(j*(nx+1)+i,j*(nx+1)+i+1,(j+1)*(nx+1)+i+1,(j+1)*(nx+1)+i) for j in range(ny) for i in range(nx)]
    m=bpy.data.meshes.new(name); m.from_pydata(v,[],f); o=bpy.data.objects.new(name,m); bpy.context.collection.objects.link(o); o.location=loc; o.rotation_euler=(tilt,0,rot)
    if pin: g=o.vertex_groups.new(name='pin'); g.add([k for k,p in enumerate(v) if pin(p)],1,'REPLACE')
    c=o.modifiers.new('cl','CLOTH'); s=c.settings; s.quality=7; s.mass=mass; s.tension_stiffness=60; s.compression_stiffness=30; s.shear_stiffness=shear; s.bending_stiffness=bend; s.air_damping=1.5
    if pin: s.vertex_group_mass='pin'
    cs=c.collision_settings; cs.distance_min=.01; cs.collision_quality=3; cs.use_self_collision=True; cs.self_distance_min=.008; c.point_cache.frame_end=frames
    sc=bpy.context.scene; sc.frame_end=frames
    for fr in range(1,frames+1): sc.frame_set(fr)
    ev=o.evaluated_get(bpy.context.evaluated_depsgraph_get()); e=ev.to_mesh(); P=np.zeros(len(e.vertices)*3,'f'); e.vertices.foreach_get('co',P)
    P=P.reshape(-1,3); M=np.array(o.matrix_world); P=P@M[:3,:3].T+M[:3,3]; np.savez(f'{RAW}/cloth/{name}.npz',P=P,uv=np.array(uv),nx=nx,ny=ny); print(name,P.min(0),P.max(0),flush=True)
job=sys.argv[-1]; reset()
if job in('duvet','duvet2','bench'): obst((-1,-2,-.2),(4,2,.03),.01)
if job=='duvet':   # mattress 2.0(x: head->foot) x 1.8, top at .56; duvet covers x .55..2.05
    obst((0,-.9,.1),(2.04,.9,.56),.07); cloth('duvet',1.75,2.55,(1.33,.04,.70),84,120,70,mass=.5,bend=6,rot=.02)
if job=='duvet2':
    obst((0,-.7,.1),(2.0,.7,.50),.07); cloth('duvet2',1.7,2.05,(1.3,-.05,.64),76,92,70,mass=.5,bend=5,rot=-.05)
if job=='throw':   # over sofa arm/back: ridge along y
    obst((-.11,-1,0),(.11,1,.62),.05); obst((-1,-1,0),(-.11,1,.42),.05); obst((-2,-2,-.1),(2,2,0),.01); cloth('throw',1.35,.95,(-.10,0,.75),76,54,75,mass=.3,bend=1.2,rot=.12)
if job=='bench':   # over the foot of a bed
    obst((0,-.9,.1),(2.04,.9,.60),.07); cloth('bench',.75,2.3,(1.66,0,.72),42,128,70,mass=.35,bend=1.5,rot=-.03)
if job=='towel':   # over a rail
    cyl((0,0,0),.013,.9,(math.pi/2,0,0)); cloth('towel',1.0,.46,(.02,0,.05),76,36,70,mass=.35,bend=3,shear=12)
