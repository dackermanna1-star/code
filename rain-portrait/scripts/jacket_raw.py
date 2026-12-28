import sys; sys.path.insert(0,'/tmp/rainscene')
from posing import *
import bmesh, scipy.sparse as sp, scipy.sparse.csgraph as cg
reset(); bpy.ops.import_scene.gltf(filepath=S+'/obj/glb/4348be24475c45dd9a5bdf6e62ba7ebc.glb'); bpy.context.view_layer.update()
o=[o for o in bpy.context.scene.objects if o.type=='MESH'][0]
v=verts(o); v-= (v.min(0)+v.max(0))/2
f=np.array([list(p.vertices) for p in o.data.polygons]); uv=np.empty(len(o.data.loops)*2,np.float32); o.data.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,3,2)
# weld by position
key=np.round(v,5); u,inv=np.unique(key,axis=0,return_inverse=True); inv=inv.ravel(); fw=inv[f]; ok=(fw[:,0]!=fw[:,1])&(fw[:,1]!=fw[:,2])&(fw[:,0]!=fw[:,2]); fw=fw[ok]; uv=uv[ok]
np.savez('stage/jacket_raw.npz',v=u,f=fw,uv=uv); print(len(u),len(fw))
for im in bpy.data.images: im.filepath_raw=S+f'/stage/jk_{im.name}.png'; im.file_format='PNG'; im.save(); print(im.name,im.size[:])
