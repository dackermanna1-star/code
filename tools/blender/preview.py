import sys, json, math, copy
from mpfb_boot import *
from people import PEOPLE
import os
who=sys.argv[1]; out=os.path.abspath(sys.argv[2]); over=json.loads(sys.argv[3]) if len(sys.argv)>3 else {}
P=copy.deepcopy(PEOPLE[who]); P.update(over)
def make(P):
    b=HumanService.create_human(mask_helpers=True, macro_detail_dict=P['macro'])
    for t,w in P['targets'].items(): TargetService.load_target(b,target(t),weight=w,name=t)
    HumanService.add_builtin_rig(b,'mixamo')
    HumanService.set_character_skin(skin(P['skin']),b,skin_type='MAKESKIN',material_instances=False)
    HumanService.add_mhclo_asset(asset('eyes','high-poly'),b,'Eyes',0)
    for k,n in (('Eyebrows',P['brows']),('Eyelashes',P['lashes']),('Teeth','teeth_base'),('Tongue','tongue01'),('Hair',P['hair'])):
        HumanService.add_mhclo_asset(asset({'Eyebrows':'eyebrows','Eyelashes':'eyelashes','Teeth':'teeth','Tongue':'tongue','Hair':'hair'}[k],n),b,k,0)
    for c in P['clothes']: HumanService.add_mhclo_asset(asset('clothes',c),b,'Clothes',0)
    return b
b=make(P)
if __name__=='__main__':
    import mathutils
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=24; sc.cycles.use_denoising=True; sc.render.threads_mode='FIXED'; sc.render.threads=2
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.35,.36,.4,1)
    l=bpy.data.lights.new('k','AREA'); l.energy=60; l.size=1.2; lo=bpy.data.objects.new('k',l); sc.collection.objects.link(lo); lo.location=(1.2,-1.8,2.4); lo.rotation_euler=(mathutils.Vector((0,0,1.5))-lo.location).to_track_quat('-Z','Y').to_euler()
    cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
    head=max((o for o in bpy.data.objects if o.type=='ARMATURE'),key=lambda o:1).data.bones['mixamorig:Head']
    hz=head.head_local.z*1.0+0.07
    arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; hz=(arm.matrix_world@head.head_local).z+0.08
    def shot(name,pos,look,lens,rx,ry):
        co.location=pos; co.rotation_euler=(mathutils.Vector(look)-mathutils.Vector(pos)).to_track_quat('-Z','Y').to_euler(); cam.lens=lens
        sc.render.resolution_x=rx; sc.render.resolution_y=ry; sc.render.filepath=name; bpy.ops.render.render(write_still=True)
    shot(out+'_face.png',(0.28,-0.95,hz+0.03),(0,0,hz),60,420,480)
    shot(out+'_body.png',(0.9,-3.4,1.2),(0,0,0.9),50,300,480)
    print('HZ',hz)
