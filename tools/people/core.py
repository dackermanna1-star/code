"""Shared by the figure tools. ANNY: the unpacked `anny` 0.6.2 package from PyPI (MakeHuman base mesh, rig and shape targets, CC0). MOCAP: a folder of CMU motion-capture skeletons as .glb."""
import os
import numpy as np, json, gzip, glob, struct, numba as nb, math
M=os.path.join(os.environ.get('ANNY','anny'),'anny/data/mpfb2/'); MOCAP=os.environ.get('MOCAP','skeleton')+'/'
def load_obj():
    V=[];F=[];G=[];g=None
    for l in open(M+'3dobjs/base.obj'):
        s=l.split()
        if not s: continue
        if s[0]=='v': V.append([float(x) for x in s[1:4]])
        elif s[0]=='g': g=s[1]
        elif s[0]=='f':
            i=[int(x.split('/')[0])-1 for x in s[1:]]; F.append(i if len(i)==4 else i+[i[2]]); G.append(g)
    return np.array(V),np.array(F),np.array(G)
def target(p):
    d=np.zeros((19158,3))
    for l in gzip.open(M+'targets/'+p+'.target.gz','rt'):
        s=l.split()
        if len(s)==4 and s[0][0]!='#': d[int(s[0])]=[float(x) for x in s[1:]]
    return d
RIG=json.load(open(M+'rigs/standard/rig.cmu_mb.json')); WT=json.load(open(M+'rigs/standard/weights.cmu_mb.json'))['weights']
ORD=[]
def _w(b):
    ORD.append(b); [ _w(k) for k,v in RIG.items() if v['parent']==b ]
_w('Hips'); PAR=[-1 if not RIG[b]['parent'] else ORD.index(RIG[b]['parent']) for b in ORD]
@nb.njit(fastmath=True,cache=True)
def raster(P,F,R,N,w,h):
    """P: x,y pixels, z toward the viewer. returns region id image and normal image"""
    Z=np.full((h,w),-1e9,np.float32); I=np.zeros((h,w),np.uint8); O=np.zeros((h,w,3),np.float32)
    for f in range(F.shape[0]):
        a,b,c=F[f,0],F[f,1],F[f,2]; x0,y0,x1,y1,x2,y2=P[a,0],P[a,1],P[b,0],P[b,1],P[c,0],P[c,1]
        A=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
        if abs(A)<1e-9: continue
        lx=max(0,int(math.floor(min(x0,x1,x2)))); hx=min(w-1,int(math.ceil(max(x0,x1,x2)))); ly=max(0,int(math.floor(min(y0,y1,y2)))); hy=min(h-1,int(math.ceil(max(y0,y1,y2))))
        for y in range(ly,hy+1):
            for x in range(lx,hx+1):
                px=x+.5; py=y+.5; u=((x1-px)*(y2-py)-(x2-px)*(y1-py))/A; v=((x2-px)*(y0-py)-(x0-px)*(y2-py))/A; t=1-u-v
                if u<-1e-5 or v<-1e-5 or t<-1e-5: continue
                z=u*P[a,2]+v*P[b,2]+t*P[c,2]
                if z>Z[y,x]:
                    Z[y,x]=z; I[y,x]=R[f]
                    for k in range(3): O[y,x,k]=u*N[a,k]+v*N[b,k]+t*N[c,k]
    return I,O,Z
def tri(F): 
    T=np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]]); return T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]
def normals(V,T):
    n=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]); N=np.zeros_like(V); [np.add.at(N,T[:,k],n) for k in range(3)]; return N/np.maximum(1e-9,np.linalg.norm(N,axis=1,keepdims=True))
def show(V,T,R,yaw,H=700,W=500,ss=2,scale=None):
    c,s=math.cos(yaw),math.sin(yaw); X=V@np.array([[c,0,s],[0,1,0],[-s,0,c]]).T; N=normals(X,T); k=(H*ss*.92)/1.75 if scale is None else scale*ss
    P=np.stack([W*ss/2+X[:,0]*k,H*ss*.97-X[:,1]*k,X[:,2]*k],1).astype(np.float32); I,O,Z=raster(P,T.astype(np.int64),R.astype(np.uint8),N.astype(np.float32),W*ss,H*ss); return I,O
