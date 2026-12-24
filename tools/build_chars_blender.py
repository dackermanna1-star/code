"""Run: blender -b --python build_chars_blender.py -- <mh_dir> <out_dir> <name> [name...]
Builds each cast member with MPFB (MakeHuman), poses the fingers, and dumps raw mesh + weights + rest joints + texture paths."""
import bpy,sys,os,json,glob,math
import numpy as np
from mathutils import Matrix,Vector,Quaternion
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from cast import CAST
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
from bl_ext.user_default.mpfb.services.locationservice import LocationService
MH,OUT,*names=sys.argv[sys.argv.index('--')+1:]
BONES=['pelvis','spine_01','spine_02','spine_03','neck_01','head','clavicle_l','upperarm_l','lowerarm_l','hand_l','clavicle_r','upperarm_r','lowerarm_r','hand_r','thigh_l','calf_l','foot_l','thigh_r','calf_r','foot_r']
def mapbone(n):
    if n in BONES: return BONES.index(n)
    if n.startswith('ball_'): return BONES.index('foot_'+n[-1])
    for f in('thumb','index','middle','ring','pinky'):
        if n.startswith(f): return BONES.index('hand_'+n[-1])
    if n=='Root': return 0
    return None
def find(p,ext):
    d=os.path.join(MH,p); return sorted(glob.glob(d+'/*.'+ext))[0]
def mhmat(path):
    d={}; base=os.path.dirname(path)
    for l in open(path,errors='ignore'):
        t=l.split()
        if len(t)>=2 and t[0] in('diffuseTexture','normalmapTexture','bumpmapTexture'):
            f=l.strip().split(None,1)[1]; q=os.path.join(base,f)
            if not os.path.exists(q):
                c=glob.glob(os.path.join(base,'**',os.path.basename(f)),recursive=True); q=c[0] if c else None
            if q: d[t[0]]=q
        if len(t)>=4 and t[0]=='diffuseColor': d['color']=[float(x) for x in t[1:4]]
    return d
def matof(p):
    mats=sorted(glob.glob(os.path.join(MH,p)+'/*.mhmat')); clo=glob.glob(os.path.join(MH,p)+'/*.mhclo')
    if clo:
        for l in open(clo[0],errors='ignore'):
            if l.startswith('material '):
                q=os.path.join(os.path.dirname(clo[0]),l.split(None,1)[1].strip())
                if os.path.exists(q): return mhmat(q)
    return mhmat(mats[0]) if mats else {}
def build(name):
    c=CAST[name]
    bpy.ops.wm.read_homefile(use_empty=True)
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()
    body=HumanService.create_human(True,True,True,True,0.1,c['macro'])
    if c.get('jaw'):
        r='caucasian'
        t=os.path.join(LocationService.get_mpfb_data('targets'),'expression','units',r,'mouth-open.target.gz')
        TargetService.load_target(body,t,weight=c['jaw'],name='jaw')
    rig=HumanService.add_builtin_rig(body,'game_engine')
    parts=[(body,'skin',{ 'diffuseTexture':None })]
    sk=[g for g in glob.glob(MH+'/*/skins/'+c['skin']+'/*.mhmat')]
    parts[0]=(body,'skin',mhmat(sk[0]))
    def add(p,kind,atype):
        o=HumanService.add_mhclo_asset(find(p,'mhclo'),body,asset_type=atype,subdiv_levels=0,material_type='MAKESKIN')
        parts.append((o,kind,matof(p))); return o
    add('makehuman_system_assets/eyes/low-poly','eyes','Eyes')
    if c.get('jaw'): add('makehuman_system_assets/teeth/teeth_base','teeth','Teeth')
    if c.get('hair'): add(c['hair'],'hair','Hair')
    for p,k in c['clothes']: add(p,k,'Clothes')
    # fingers: a gun grip for the survivor, half-clenched claws for everyone else
    bpy.context.view_layer.objects.active=rig; bpy.ops.object.mode_set(mode='POSE')
    for pb in rig.pose.bones:
        pb.rotation_mode='QUATERNION'
        f=pb.name.split('_')[0]
        if f in('index','middle','ring','pinky'):
            j=int(pb.name.split('_')[1]); s=pb.name[-1]
            ang=(62 if j<3 else 45) if c.get('grip') else (14+9*('index','middle','ring','pinky').index(f)+10*(j-1))
            if c.get('grip') and f=='index' and s=='r': ang=[25,40,20][j-1]
            pb['_ang']=ang
    bpy.ops.object.mode_set(mode='OBJECT')
    B=rig.data.bones
    for s in 'lr':
        hand=B['hand_'+s]; ix=B['index_01_'+s].head_local; pk=B['pinky_01_'+s].head_local; w=hand.head_local
        n=((ix-w).cross(pk-w)).normalized()              # back-of-hand / palm normal
        thumb=B['thumb_03_'+s].tail_local
        across=(ix-pk).normalized()                       # finger hinge axis
        # sign: curling must bring the finger tip toward the palm side (where the thumb pad is)
        tip=B['middle_03_'+s].tail_local; piv=B['middle_01_'+s].head_local
        q=Quaternion(across,math.radians(60)); t1=q@(tip-piv)+piv; q2=Quaternion(across,math.radians(-60)); t2=q2@(tip-piv)+piv
        ax=across if (t1-thumb).length<(t2-thumb).length else -across
        for f in('index','middle','ring','pinky','thumb'):
            for j in(1,2,3):
                pb=rig.pose.bones[f'{f}_0{j}_{s}']; ang=pb.get('_ang',12 if c.get('grip') else 4)
                loc=pb.bone.matrix_local.to_3x3().inverted()@ax
                pb.rotation_quaternion=Quaternion(loc,math.radians(ang))
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get()
    rest={}; M=rig.matrix_world
    for b in BONES: rest[b]=[list(M@B[b].head_local),list(M@B[b].tail_local)]
    rest['toe_l']=[list(M@B['ball_l'].tail_local)]*2; rest['toe_r']=[list(M@B['ball_r'].tail_local)]*2
    P=[];N=[];U=[];W=[];J=[];I=[];K=[]; meta=[]; off=0
    for o,kind,mat in parts:
        ev=o.evaluated_get(dg); me=ev.to_mesh(); me.calc_loop_triangles()
        mw=o.matrix_world; nm=mw.to_3x3().inverted().transposed()
        gi={g.index:mapbone(g.name) for g in o.vertex_groups}
        uv=me.uv_layers.active.data if me.uv_layers.active else None
        vw=[]
        for v in me.vertices:
            a=[0.0]*20
            for g in v.groups:
                b=gi.get(g.group)
                if b is not None: a[b]+=g.weight
            vw.append(a)
        vw=np.array(vw,np.float32)
        cn=me.corner_normals
        key={}; idx=[]
        for tri in me.loop_triangles:
            for li in tri.loops:
                vi=me.loops[li].vertex_index; u=tuple(round(x,5) for x in uv[li].uv) if uv else(0,0); n=cn[li].vector
                k=(vi,u)
                if k not in key:
                    key[k]=len(key)
                    p=mw@me.vertices[vi].co; nn=(nm@Vector(n)).normalized()
                    P.append((p.x,p.z,-p.y)); N.append((nn.x,nn.z,-nn.y)); U.append(u); W.append(vw[vi])
                idx.append(key[k])
        cnt=len(key); I+= [i+off for i in idx]; K+=[len(meta)]*cnt; off+=cnt
        meta.append(dict(kind=kind,tex=mat.get('diffuseTexture'),nrm=mat.get('normalmapTexture') or mat.get('bumpmapTexture'),color=mat.get('color'),verts=cnt,tris=len(idx)//3))
        ev.to_mesh_clear()
    conv=lambda v:[v[0],v[2],-v[1]]
    np.savez(os.path.join(OUT,name+'.npz'),P=np.array(P,np.float32),N=np.array(N,np.float32),U=np.array(U,np.float32),W=np.array(W,np.float32),I=np.array(I,np.uint32),K=np.array(K,np.uint8))
    json.dump(dict(name=name,parts=meta,bones=BONES,rest={k:[conv(a),conv(b)] for k,(a,b) in rest.items()},cast={k:v for k,v in c.items() if k in('grip','jaw','bloat','gear')}),open(os.path.join(OUT,name+'.json'),'w'),indent=1)
    print('BUILT',name,[(m['kind'],m['tris'],os.path.basename(str(m['tex']))) for m in meta],'h=',max(p[1] for p in P))
for n in names:
    try: build(n)
    except Exception as e:
        import traceback; traceback.print_exc(); print('FAILED',n,e)
