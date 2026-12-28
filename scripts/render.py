"""render.py <camera> <scale%> <samples> <out.exr>   linear EXR (graded afterwards by grade.py)"""
import bpy,sys,os,time,math
S=os.path.realpath(os.environ.get('WORK','work'))+'/'; cam,pc,spp,out=sys.argv[1],float(sys.argv[2]),int(sys.argv[3]),os.path.abspath(sys.argv[4])
bpy.ops.wm.open_mainfile(filepath=S+'scene.blend'); sc=bpy.context.scene; c=bpy.data.objects[cam]; sc.camera=c; sc.render.resolution_x,sc.render.resolution_y=[int(q) for q in c['res']]; sc.render.resolution_percentage=int(pc)
rot={'03_vigil':(76,(-5.55,31.4))}.get(cam)
if rot:
    r=bpy.data.objects['RiderRig']; r.rotation_euler[2]=math.radians(rot[0])
    if rot[1]: r.location.x,r.location.y=rot[1]
bpy.data.lights['RimSun'].energy=3.2 if cam in('06_knight','02_rider') else 1.8
bpy.data.lights['CloudFill'].energy={'02_rider':.35,'06_knight':1.7,'03_vigil':.35}.get(cam,.10)
if cam=='04_castle': bpy.data.materials['Mist'].node_tree.nodes['HazeAmount'].inputs[1].default_value=.55      # clearer air for the long lens
if len(sys.argv)>5: exec(sys.argv[5])
sc.cycles.samples=spp; sc.render.image_settings.file_format='OPEN_EXR'; sc.render.image_settings.color_depth='16'; sc.render.filepath=out; t=time.time(); bpy.ops.render.render(write_still=True); print('RENDERED',cam,round(time.time()-t,1),'s')
