import numpy as np, numba as nb, json
from scipy.spatial import cKDTree
S='/tmp/rainscene'
@nb.njit(cache=True,fastmath=True)
def solve_edges(p,w,e,L,kp,kc,order):
    for q in range(len(order)):
        i=order[q]; a=e[i,0]; b=e[i,1]; wa=w[a]; wb=w[b]; ws=wa+wb
        if ws==0: continue
        dx=p[b,0]-p[a,0]; dy=p[b,1]-p[a,1]; dz=p[b,2]-p[a,2]; l=(dx*dx+dy*dy+dz*dz)**.5+1e-12
        c=l-L[i]; k=kp[i] if c>0 else kc[i]; s=k*c/l/ws
        p[a,0]+=wa*s*dx;p[a,1]+=wa*s*dy;p[a,2]+=wa*s*dz; p[b,0]-=wb*s*dx;p[b,1]-=wb*s*dy;p[b,2]-=wb*s*dz
class Collider:
    def __init__(s,v,f):
        pts=[];nr=[]
        for g in (3,4):
            F=np.array([x for x in f if len(x)==g]); 
            if len(F)==0: continue
            P=v[F]; n=np.cross(P[:,1]-P[:,0],P[:,-1]-P[:,0]); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12
            N=np.zeros_like(v)
            s_=None
            nr.append((F,n)); 
        N=np.zeros_like(v)
        for F,n in nr:
            for k in range(F.shape[1]): np.add.at(N,F[:,k],n)
        N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12; A=[];B=[]
        for F,n in nr:
            P=v[F];Q=N[F];m=F.shape[1]
            A.append(P.mean(1));B.append(Q.mean(1))
            for k in range(m): A.append((P[:,k]+P[:,(k+1)%m])/2);B.append((Q[:,k]+Q[:,(k+1)%m])/2); A.append(P[:,k]*.5+P.mean(1)*.5);B.append(Q[:,k]*.5+Q.mean(1)*.5)
        u=np.unique(np.concatenate([F.ravel() for F,_ in nr])); A.append(v[u]);B.append(N[u])
        s.P=np.concatenate(A); s.N=np.concatenate(B); s.N/=np.linalg.norm(s.N,axis=1,keepdims=True)+1e-12; s.t=cKDTree(s.P)
    def push(s,p,off,prev=None,fric=.5,k=1):
        d,i=s.t.query(p,k=3,workers=4); w=1/(d+1e-4); w/=w.sum(1,keepdims=True); q=(s.P[i]*w[...,None]).sum(1); n=(s.N[i]*w[...,None]).sum(1); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12
        h=((p-q)*n).sum(1); m=(h<off)&(d[:,0]<.09); p[m]+=((off if np.isscalar(off) else off[m])-h[m])[:,None]*n[m]
        if prev is not None and fric>0:
            dv=p[m]-prev[m]; t=dv-(dv*n[m]).sum(1,keepdims=True)*n[m]; p[m]-=fric*t
        return m
def simulate(x,w,e,L,kp,kc,col,off,steps=200,iters=12,g=9.81,dt=1/60,damp=.04,fric=.4,seed=0,cb=None,extra=None,log=None):
    x=x.astype(np.float64).copy(); v=np.zeros_like(x); w=w.astype(np.float64); e=e.astype(np.int64); rng=np.random.default_rng(seed); order=rng.permutation(len(e))
    kp=np.broadcast_to(kp,len(e)).astype(np.float64).copy(); kc=np.broadcast_to(kc,len(e)).astype(np.float64).copy(); L=L.astype(np.float64)
    for st in range(steps):
        prev=x.copy(); gg=g(st) if callable(g) else g; v[:,2]-=gg*dt*(w>0); x+=v*dt*(w>0)[:,None]
        if cb: cb(st,x)
        for it in range(iters):
            solve_edges(x,w,e,L,kp,kc,order if it%2==0 else order[::-1])
            if it%4==3 or it==iters-1:
                if col is not None: col.push(x,off,prev,fric)
                if extra: extra(x,prev)
        v=(x-prev)/dt*(1-damp); sp=np.linalg.norm(v,axis=1,keepdims=True); v*=np.minimum(1,1.5/(sp+1e-9))
        if log and st%log==0: print(st,'maxv',round(float(sp.max()),3),'mean',round(float(sp.mean()),4),flush=True)
    return x
def body(name='body_8',parts=None):
    v=np.load(S+f'/stage/{name}.npy').astype(np.float64); f=json.load(open(S+'/stage/bf.json')); names=json.load(open(S+'/stage/bw.json')); W=np.load(S+'/stage/bw.npy',mmap_mode='r')
    ib=np.asarray(W[:,names.index('body')])>0; f=[q for q in f if all(ib[i] for i in q)]
    return v,f,np.asarray(W),names,ib
