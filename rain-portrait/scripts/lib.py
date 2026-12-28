import bpy,math,numpy as np,os
from mathutils import Vector,Matrix,Quaternion
S='/tmp/rainscene'
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def verts(o,ev=True):
    if ev:
        d=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(d); m=e.to_mesh()
    else: m=o.data
    a=np.empty(len(m.vertices)*3,np.float32); m.vertices.foreach_get('co',a); a=a.reshape(-1,3)
    M=np.array(o.matrix_world); a=a@M[:3,:3].T+M[:3,3]
    if ev: e.to_mesh_clear()
    return a
def new_mesh(name,v,f,col=None):
    m=bpy.data.meshes.new(name); m.from_pydata([tuple(map(float,x)) for x in v],[],[tuple(map(int,x)) for x in f]); m.update()
    o=bpy.data.objects.new(name,m); (col or bpy.context.scene.collection).objects.link(o); return o
def smooth(o):
    o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons))
def studio(cams,out,res=(700,900),spp=24,strength=.7,world=None):
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=spp; s.cycles.use_denoising=True; s.render.resolution_x,s.render.resolution_y=res; s.render.resolution_percentage=100
    s.view_settings.view_transform='AgX'
    if s.world is None:
        w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[1].default_value=strength; w.node_tree.nodes['Background'].inputs[0].default_value=(.85,.92,1,1)
        l=bpy.data.objects.new('key',bpy.data.lights.new('key','AREA')); l.data.energy=90; l.data.size=2; l.location=(-2,-2.5,3); l.rotation_euler=(Vector((0,0,1.2))-l.location).to_track_quat('-Z','Y').to_euler(); s.collection.objects.link(l)
    c=bpy.data.objects.get('pcam')
    if not c: c=bpy.data.objects.new('pcam',bpy.data.cameras.new('pcam')); s.collection.objects.link(c)
    s.camera=c; fs=[]
    for i,(loc,tgt,lens) in enumerate(cams):
        c.data.lens=lens; c.location=loc; c.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); c.data.clip_start=.01
        s.render.filepath=f'{out}_{i}.png'; bpy.ops.render.render(write_still=True); fs.append(s.render.filepath)
    from PIL import Image
    ims=[Image.open(f) for f in fs]; W=sum(i.width for i in ims); im=Image.new('RGB',(W,ims[0].height)); x=0
    for i in ims: im.paste(i,(x,0)); x+=i.width
    im.save(out+'.png')
