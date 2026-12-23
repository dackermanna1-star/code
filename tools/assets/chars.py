import bpy,sys,os,json,glob,numpy as np
RB='/home/user/microsoft/microsoft-rocketbox/Assets/Avatars/'
CB=['Pelvis','Spine','Spine1','Spine2','Neck','Head']+[s+' '+b for s in 'LR' for b in('Clavicle','UpperArm','Forearm','Hand')]+[s+' '+b for s in 'LR' for b in('Thigh','Calf','Foot','Toe0')]+['MJaw','LEye','REye']+[s+' Finger'+f+k for s in 'LR' for f in '01234' for k in('','1','2')]
PAR={'Pelvis':-1,'Spine':'Pelvis','Spine1':'Spine','Spine2':'Spine1','Neck':'Spine2','Head':'Neck','MJaw':'Head','LEye':'Head','REye':'Head'}
for s in 'LR':
    PAR.update({s+' Clavicle':'Spine2',s+' UpperArm':s+' Clavicle',s+' Forearm':s+' UpperArm',s+' Hand':s+' Forearm',s+' Thigh':'Pelvis',s+' Calf':s+' Thigh',s+' Foot':s+' Calf',s+' Toe0':s+' Foot'})
    for f in '01234': PAR[s+' Finger'+f]=s+' Hand'; PAR[s+' Finger'+f+'1']=s+' Finger'+f; PAR[s+' Finger'+f+'2']=s+' Finger'+f+'1'
IDX={b:i for i,b in enumerate(CB)}
parents=[-1 if PAR[b]==-1 else IDX[PAR[b]] for b in CB]
def conv(v): return np.stack([v[...,0],v[...,2],-v[...,1]],-1)
def load(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=path)
    A=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
    M=max([o for o in bpy.data.objects if o.type=='MESH'],key=lambda o:len(o.data.vertices))
    bones={b.name.replace('Bip01 ',''):conv(np.array(A.matrix_world@b.head_local)) for b in A.data.bones}
    bpar={b.name.replace('Bip01 ',''):(b.parent.name.replace('Bip01 ','') if b.parent else None) for b in A.data.bones}
    me=M.data; mw=np.array(M.matrix_world); n=len(me.vertices)
    co=np.zeros(n*3); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); co=conv(co@mw[:3,:3].T+mw[:3,3])
    me.calc_loop_triangles(); nt=len(me.loop_triangles)
    lt=np.zeros(nt*3,int); me.loop_triangles.foreach_get('loops',lt); mt=np.zeros(nt,int); me.loop_triangles.foreach_get('material_index',mt)
    nl=len(me.loops); lv=np.zeros(nl,int); me.loops.foreach_get('vertex_index',lv)
    uv=np.zeros(nl*2); me.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
    nr=np.zeros(nl*3); me.corner_normals.foreach_get('vector',nr); nr=conv(nr.reshape(-1,3)@np.linalg.inv(mw[:3,:3])); nr/=np.linalg.norm(nr,axis=1,keepdims=True)+1e-9
    def mapb(b):
        while b not in IDX: b=bpar.get(b) or 'Pelvis'
        return IDX[b]
    gn=[g.name.replace('Bip01 ','') for g in M.vertex_groups]; gi=[mapb(g) if g in bpar else 0 for g in gn]
    W=np.zeros((n,len(CB))); raw={}
    for v in me.vertices:
        for g in v.groups:
            W[v.index,gi[g.group]]+=g.weight
            if gn[g.group] not in IDX: raw.setdefault(gn[g.group],{})[v.index]=g.weight
    W/=W.sum(1,keepdims=True)+1e-9
    return dict(bones=bones,co=co,tri=lt.reshape(-1,3),mt=mt,lv=lv,uv=uv,nr=nr,W=W,raw=raw,mats=[m.name for m in me.materials],h=co[:,1].max())
if __name__=='__main__':
    os.makedirs('chars',exist_ok=True)
    for f in sys.argv[1:]:
        p=glob.glob(RB+'*/'+f+'/Export/'+f+'.fbx')[0]; d=load(p)
        J=np.array([d['bones'][b] for b in CB])
        np.savez_compressed(f'chars/{f}.npz',J=J,co=d['co'],tri=d['tri'],mt=d['mt'],lv=d['lv'],uv=d['uv'],nr=d['nr'],W=d['W'],mats=d['mats'],raw=json.dumps(d['raw']),par=parents,names=CB)
        print(f,len(d['co']),len(d['tri']),d['mats'],round(d['h'],2),'uv',d['uv'].min(0).round(2),d['uv'].max(0).round(2),flush=True)
