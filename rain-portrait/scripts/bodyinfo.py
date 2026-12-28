import sys; sys.path.insert(0,'/tmp/rainscene')
from posing import *
bpy.ops.wm.open_mainfile(filepath=S+'/stage/human_rest.blend'); rig=bpy.data.objects['Rig']; bm=bpy.data.objects['Human']
for m in bm.modifiers:
    if m.type=='MASK': m.show_viewport=False
for i in range(9):
    pose(rig,i/8); np.save(f'stage/body_{i}.npy',verts(bm))
    if i in(0,8): print(i,{n:[round(x,3) for x in rig.pose.bones[n].head] for n in ('clavicle.L','upperarm01.L','lowerarm01.L','wrist.L','spine05','spine01','neck01','pelvis.L')})
g={k.name:k.index for k in bm.vertex_groups}; import json
W={}
N=len(bm.data.vertices); names=[k.name for k in bm.vertex_groups]; M=np.zeros((N,len(names)),np.float32)
for x in bm.data.vertices:
    for q in x.groups: M[x.index,q.group]=q.weight
np.save('stage/bw.npy',M); json.dump(names,open('stage/bw.json','w'))
f=[list(p.vertices) for p in bm.data.polygons]; json.dump(f,open('stage/bf.json','w')); print(N,len(f))
v=np.load('stage/body_0.npy'); bd=M[:,g['body']]>0; print('body verts',bd.sum())
for z in np.arange(.85,1.45,.05):
    s=v[bd&(abs(v[:,2]-z)<.012)&(abs(v[:,0])<.17)]; print(round(z,2),'x',s[:,0].min().round(3),s[:,0].max().round(3),'y',s[:,1].min().round(3),s[:,1].max().round(3))
