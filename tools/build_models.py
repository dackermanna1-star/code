#!/usr/bin/env python3
"""Reduces CC0 Poly Haven photoscans to game budgets: every scanned leaf -> one least-squares-fitted quad, wood/rocks decimated.
Output: models.json + models.bin  (vertex = int16 pos[3], uint16 wind | int8 nrm[3], uint8 tone | uint16 uv[2] ; uint16 indices)"""
import sys,json,os,numpy as np,fast_simplification as fs
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt
SRC,OUT=sys.argv[1],sys.argv[2];rng=np.random.default_rng(5)
class G:
    def __init__(s,m):
        s.g=json.load(open(f'{SRC}/{m}/{m}.gltf'));s.b=open(f"{SRC}/{m}/"+s.g['buffers'][0]['uri'],'rb').read()
    def acc(s,i):
        a=s.g['accessors'][i];v=s.g['bufferViews'][a['bufferView']];T={5126:np.float32,5125:np.uint32,5123:np.uint16}[a['componentType']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
        return np.frombuffer(s.b,T,a['count']*n,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n)
    def prim(s,mi,pi):
        p=s.g['meshes'][mi]['primitives'][pi];A=p['attributes'];return s.acc(A['POSITION']).astype(np.float64),s.acc(A['NORMAL']).astype(np.float64),s.acc(A['TEXCOORD_0']).astype(np.float64),s.acc(p['indices']).reshape(-1,3).astype(np.int64)
def weld(P,I):
    k=np.round((P-P.min(0))/max(np.ptp(P,0).max(),1e-6)*200000).astype(np.int64);_,f,w=np.unique(k@np.array([1,1<<20,1<<40]),return_index=True,return_inverse=True);J=w.reshape(-1)[I];J=J[(J[:,0]!=J[:,1])&(J[:,1]!=J[:,2])&(J[:,0]!=J[:,2])];return P[f],J,w.reshape(-1)
def vnorm(P,I):
    n=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]);N=np.zeros_like(P)
    for k in range(3):np.add.at(N,I[:,k],n)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
def simp(P,I,target,agg=5):
    Q,J,_=weld(P,I)
    if len(J)>target: q,j=fs.simplify(Q.astype(np.float32),J.astype(np.int32),target_count=int(target),agg=agg)
    else:q,j=Q,J
    q=q.astype(np.float64);j=j.astype(np.int64);N0=vnorm(Q,J);d,nn=cKDTree(Q).query(q,k=min(6,len(Q)));n=N0[nn].sum(1);return q,n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9),j
def prune(P,I,keep):   # drop the smallest twigs so the simplifier's budget goes to visible wood
    Q,J,_=weld(P,I);n,c=connected_components(coo_matrix((np.ones(len(J)*2),(np.r_[J[:,0],J[:,1]],np.r_[J[:,1],J[:,2]])),shape=(len(Q),)*2));
    a=np.linalg.norm(np.cross(Q[J[:,1]]-Q[J[:,0]],Q[J[:,2]]-Q[J[:,0]]),axis=1);s=np.bincount(c[J[:,0]],a,n);o=np.argsort(-s);ok=np.zeros(n,bool);ok[o[:max(1,int(n*keep))]]=True;return Q,J[ok[c[J[:,0]]]]
def quads(P,N,U,I,count,scale,bend=True):
    _,J,w=weld(P,I);n,c=connected_components(coo_matrix((np.ones(len(J)*2),(np.r_[J[:,0],J[:,1]],np.r_[J[:,1],J[:,2]])),shape=(w.max()+1,)*2));cv=c[w]
    o=np.argsort(cv,kind='stable');cs=np.searchsorted(cv[o],np.arange(n+1));pick=rng.permutation(n)[:count];V=[];NN=[];UU=[];ctr=P.mean(0)
    for k in pick:
        i=o[cs[k]:cs[k+1]]
        if len(i)<4:continue
        p,u=P[i],U[i];a,b=u.min(0),u.max(0)
        if min(b-a)<1e-4:continue
        M=np.c_[np.ones(len(u)),u];X,*_=np.linalg.lstsq(M,p,rcond=None);uc=u.mean(0);base=p.mean(0)
        root=p[np.argmin(np.linalg.norm(p-np.array([ctr[0],p[:,1].mean(),ctr[2]]),axis=1))]
        q=[];uv=[(a[0],a[1]),(b[0],a[1]),(b[0],b[1]),(a[0],b[1])]
        for t in uv:q.append(root+(np.array([1,*t])@X-root)*scale)
        nn=N[i].mean(0);nn/=np.linalg.norm(nn)+1e-9;out=base-ctr;out/=np.linalg.norm(out)+1e-9;m=nn*(1 if nn@out>0 else -1)*.45+out*.75+np.array([0,.25,0]);m/=np.linalg.norm(m)
        V+=q;NN+=[m]*4;UU+=uv
    V=np.array(V);m=len(V)//4;K=np.arange(m)[:,None]*4;return V,np.array(NN),np.array(UU)%1.0001,np.r_[K+[0,1,2],K+[0,2,3]]
bufV=[];bufI=[];J={};vo=io=0
def put(name,parts):
    """parts: (kind,layer,P,N,U,I)"""
    global vo,io
    allP=np.concatenate([p[2] for p in parts]);lo,hi=allP.min(0),allP.max(0);c=(lo+hi)/2;s=float(np.abs(allP-c).max());J[name]=dict(center=c.tolist(),scale=s,parts=[]);H=max(hi[1],1e-3)
    for kind,layer,P,N,U,I in parts:
        a=np.zeros(len(P),dtype=[('p','<i2',3),('w','<u2'),('n','i1',3),('t','u1'),('u','<u2',2)]);a['p']=np.round((P-c)/s*32767);h=np.clip(P[:,1]/H,0,1);r=np.linalg.norm(P[:,[0,2]],axis=1);a['w']=(np.clip((.35*h+.65*np.clip(r/max(np.abs(P[:,[0,2]]).max(),1e-3),0,1))*h,0,1)*65535)
        a['n']=np.round(np.clip(N,-1,1)*127);a['t']=rng.integers(0,256,len(P)) if kind!='leaf' else np.repeat(rng.integers(0,256,len(P)//4+1),4)[:len(P)];a['u']=np.clip((U if U is not None else np.zeros((len(P),2))),0,1)*65535
        assert len(P)<65536,(name,len(P));bufV.append(a.tobytes());bufI.append(I.astype('<u2').tobytes());J[name]['parts'].append(dict(kind=kind,layer=layer,vo=vo,vc=len(P),io=io,ic=int(I.size)));vo+=len(P);io+=int(I.size)
    print(name,[(p[0],len(p[5])) for p in parts],'scale %.2f'%s)
LEAF=[]
def leaftex(m,d,a,size=512,gain=(1,1,1)):
    im=np.asarray(Image.open(f'{SRC}/{m}/textures/{d}').convert('RGB')).astype(np.float32);al=Image.open(f'{SRC}/{m}/textures/{a}');al=al.point(lambda v:v/256).convert('L') if al.mode.startswith('I') else al.convert('L');al=np.asarray(al.resize(im.shape[1::-1]))
    i=distance_transform_edt(al<200,return_distances=False,return_indices=True);im=np.clip(im[i[0],i[1]]*np.array(gain),0,255).astype('uint8');o=Image.fromarray(np.dstack([im,al])).resize((size,size),Image.BOX);LEAF.append(m);o.save(f'{OUT}/leaf{len(LEAF)-1}.webp',quality=88,exact=True,method=6);return len(LEAF)-1
# --- trees and shrubs
g=G('tree_small_02');l=leaftex('tree_small_02','tree_small_02_leaves_diff_1k.jpg','leaves_alpha.png',gain=(1.12,1.0,.72));T=g.prim(0,2);B=g.prim(0,0);L=g.prim(0,1)
bp,bi=prune(B[0],B[3],.5);put('acacia0',[('wood','bark',*(lambda q:(q[0],q[1],None,q[2]))(simp(T[0],T[3],2600))),('wood','bark',*(lambda q:(q[0],q[1],None,q[2]))(simp(bp,bi,5000))),('leaf',l,*quads(*L,5600,1.75))])
bp,bi=prune(B[0],B[3],.12);put('acacia1',[('wood','bark',*(lambda q:(q[0],q[1],None,q[2]))(simp(T[0],T[3],300))),('wood','bark',*(lambda q:(q[0],q[1],None,q[2]))(simp(bp,bi,500))),('leaf',l,*quads(*L,900,4.0))])
g=G('island_tree_01');l=leaftex('island_tree_01','island_tree_01_leaves_diff_1k.jpg','leaves_alpha.png',gain=(1.05,1.05,.95));T=g.prim(0,0);L=g.prim(0,1);B=g.prim(0,2)
bp,bi=prune(B[0],B[3],.5);put('jujube0',[('wood','bark',*(lambda q:(q[0],q[1],None,q[2]))(simp(T[0],T[3],3200))),('wood','bark',*(lambda q:(q[0],q[1],None,q[2]))(simp(bp,bi,5200))),('leaf',l,*quads(*L,7600,2.1))])
bp,bi=prune(B[0],B[3],.02);put('jujube1',[('wood','bark',*(lambda q:(q[0],q[1],None,q[2]))(simp(T[0],T[3],400))),('wood','bark',*(lambda q:(q[0],q[1],None,q[2]))(simp(bp,bi,450))),('leaf',l,*quads(*L,1200,5.0))])
g=G('searsia_lucida');l=leaftex('searsia_lucida','searsia_lucida_diff_1k.jpg','Alpha.png',gain=(1.1,1.06,.8))
for k,(mi,q0,q1) in enumerate([(0,2600,520),(2,2000,420),(4,1424,300)]):
    W=g.prim(mi,0);L=g.prim(mi,1);put(f'shrub{k}_0',[('wood','bark',*(lambda q:(q[0],q[1],None,q[2]))(simp(*prune(W[0],W[3],.45),2000-500*k))),('leaf',l,*quads(*L,q0,1.45))]);put(f'shrub{k}_1',[('wood','bark',*(lambda q:(q[0],q[1],None,q[2]))(simp(*prune(W[0],W[3],.05),260))),('leaf',l,*quads(*L,q1,3.0))])
g=G('wild_rooibos_bush');l=leaftex('wild_rooibos_bush','wild_rooibos_bush_diff_1k.jpg','Alpha.png',gain=(1.35,1.3,1.15))
for k,mi in enumerate([0,1]):
    W=g.prim(mi,2);L=g.prim(mi,1);put(f'scrub{k}_0',[('wood','bark',*(lambda q:(q[0],q[1],None,q[2]))(simp(*prune(W[0],W[3],.4),700))),('leaf',l,*quads(*L,1100-300*k,1.5))]);put(f'scrub{k}_1',[('leaf',l,*quads(*L,170,3.2))])
g=G('shrub_02');l=leaftex('shrub_02','shrub_02_diff_1k.jpg','Alpha.png',gain=(1.05,1.05,.9))
W=g.prim(0,0);P,I=weld(W[0],W[3])[:2];put('willowherb',[('leaf',l,W[0]-np.array([0,0,0]),W[1],W[2],W[3])])
def ico(sub):
    t=(1+5**.5)/2;v=[(-1,t,0),(1,t,0),(-1,-t,0),(1,-t,0),(0,-1,t),(0,1,t),(0,-1,-t),(0,1,-t),(t,0,-1),(t,0,1),(-t,0,-1),(-t,0,1)];v=[np.array(x)/np.linalg.norm(x) for x in v]
    f=[(0,11,5),(0,5,1),(0,1,7),(0,7,10),(0,10,11),(1,5,9),(5,11,4),(11,10,2),(10,7,6),(7,1,8),(3,9,4),(3,4,2),(3,2,6),(3,6,8),(3,8,9),(4,9,5),(2,4,11),(6,2,10),(8,6,7),(9,8,1)]
    for _ in range(sub):
        m={};g=[]
        def mid(a,b):
            k=(min(a,b),max(a,b))
            if k not in m:x=v[a]+v[b];v.append(x/np.linalg.norm(x));m[k]=len(v)-1
            return m[k]
        for a,b,c in f:ab,bc,ca=mid(a,b),mid(b,c),mid(c,a);g+=[(a,ab,ca),(b,bc,ab),(c,ca,bc),(ab,bc,ca)]
        f=g
    return np.array(v),np.array(f)
# --- stones: scanned boulders/stones normalised to a unit box, 3 LODs, shared by tower, town wall, stream and hearths
SRCS=[('namaqualand_boulder_05',0),('namaqualand_stones_01',1),('namaqualand_stones_01',2),('namaqualand_stones_01',3),('stone_01',0),('namaqualand_stones_01',4)]
for k,(m,mi) in enumerate(SRCS):
    P,N,U,I=G(m).prim(mi,0);c=(P.min(0)+P.max(0))/2;e=np.ptp(P,0)/2;Q=(P-c)/e;o=np.argsort(-e);Q=Q[:,[o[0],o[2],o[1]]]      # long axis x, thinnest y, depth z
    if np.linalg.det(np.eye(3)[[o[0],o[2],o[1]]])<0:I=I[:,::-1]
    Q=np.sign(Q)*np.abs(Q)**.86                                                                  # fill the box a little so courses sit tight
    Q=Q-Q.mean(0)*.5;R=np.linalg.norm(Q,axis=1);D=cKDTree(Q/R[:,None]);_,_,NQ=simp(Q,I,10**9)[0:3];QN=vnorm(*weld(Q,I)[:2]);QP=weld(Q,I)[0];KD=cKDTree(QP)
    for lod,sub in enumerate((2,1,0)):
        d,j=ico(sub);dist,nn=D.query(d,k=10);rr=np.average(R[nn],axis=1,weights=1/(dist+.02)**2);q=d*rr[:,None];n=vnorm(q,j)
        if sub==2: n2=QN[KD.query(q,k=12)[1]].sum(1);n2/=np.linalg.norm(n2,axis=1,keepdims=True);n=n*.6+n2*.4*np.sign((n2*n).sum(1))[:,None];n/=np.linalg.norm(n,axis=1,keepdims=True)
        if sub==0: q=q*1.08
        put(f'stone{k}_{lod}',[('stone','limestone',q,n,None,j)])
for k,mi in enumerate([0,2]):
    P,N,U,I=G('dry_branches_medium_01').prim(mi,0);q,n,j=simp(P,I,420);put(f'branch{k}',[('wood','wood',q,n,None,j)])
v=b''.join(bufV);open(f'{OUT}/models.bin','wb').write(v+b''.join(bufI));json.dump(dict(vertexBytes=len(v),stride=16,leaves=LEAF,models=J),open(f'{OUT}/models.json','w'));print('bytes',len(v),io*2)
