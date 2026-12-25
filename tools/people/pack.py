"""moves.npz: walks as seamless loops, other clips as they are. Rotations are world rotations relative to the rest pose, facing +Z."""
from move import *
def m2q(M):
    q=np.empty(M.shape[:-2]+(4,)); t=np.trace(M,axis1=-2,axis2=-1)
    a=np.stack([M[...,2,1]-M[...,1,2],M[...,0,2]-M[...,2,0],M[...,1,0]-M[...,0,1]],-1); d=np.stack([M[...,0,0],M[...,1,1],M[...,2,2]],-1)
    q[...,3]=np.sqrt(np.maximum(0,1+t))/2; v=np.sqrt(np.maximum(0,1+2*d-t[...,None]))/2; k=np.argmax(np.concatenate([v,q[...,3:]],-1),-1)
    # robust: build from the largest component
    out=np.empty_like(q); x,y,z=v[...,0],v[...,1],v[...,2]; w=q[...,3]
    S1=[(x,(M[...,0,1]+M[...,1,0])/4/np.maximum(x,1e-9),(M[...,0,2]+M[...,2,0])/4/np.maximum(x,1e-9),a[...,0]/4/np.maximum(x,1e-9)),((M[...,0,1]+M[...,1,0])/4/np.maximum(y,1e-9),y,(M[...,1,2]+M[...,2,1])/4/np.maximum(y,1e-9),a[...,1]/4/np.maximum(y,1e-9)),((M[...,0,2]+M[...,2,0])/4/np.maximum(z,1e-9),(M[...,1,2]+M[...,2,1])/4/np.maximum(z,1e-9),z,a[...,2]/4/np.maximum(z,1e-9)),(a[...,0]/4/np.maximum(w,1e-9),a[...,1]/4/np.maximum(w,1e-9),a[...,2]/4/np.maximum(w,1e-9),w)]
    for c,s in enumerate(S1): m=k==c; out[m]=np.stack(s,-1)[m]
    return out/np.linalg.norm(out,axis=-1,keepdims=True)
def cont(q):
    q=q.copy()
    for f in range(1,len(q)): s=(q[f]*q[f-1]).sum(-1)<0; q[f][s]*=-1
    return q
from scipy.ndimage import gaussian_filter1d
O={}
def heading(R,sig=25): h=np.unwrap(np.arctan2(R[:,0,0,2],R[:,0,2,2])); return gaussian_filter1d(h,sig,mode='nearest')
def loop(name,clip,lo=0,hi=None):
    R,root=retarget(MOCAP+clip+'.glb'); R=R[lo:hi]; root=root[lo:hi]; h=heading(R,12); R=np.array([ry(-a)@r for a,r in zip(h,R)]); q=cont(m2q(R)); J=D['you_J']
    z=np.array([ (lambda P:P[ix['LeftFoot'],2]-P[ix['RightFoot'],2])(fk(r,'you')) for r in R]); best=(9,0,0)
    for P in range(24,62):
        for f in range(8,len(R)-P-8):
            if np.linalg.norm(root[f+P,[0,2]]-root[f,[0,2]])<.45 or np.ptp(z[f:f+P])<.25 or abs(h[f+P]-h[f])>.25: continue
            d=np.abs(q[f]-q[f+P]).mean()+np.abs(q[f+1]-q[f+P+1]).mean(); best=min(best,(d,f,P))
    d,f,P=best; c=q[f:f+P].copy(); nb=min(8,f)
    for k in range(nb): w=.5*(k+1)/(nb+1)+.5*(k+1)/(nb+1); a=q[f-nb+k]; s=np.sign((a*c[P-nb+k]).sum(-1,keepdims=True)); c[P-nb+k]=c[P-nb+k]*(1-w)+a*s*w
    c/=np.linalg.norm(c,axis=-1,keepdims=True); st=np.ptp(z[f:f+P]); v=np.linalg.norm(root[f+P,[0,2]]-root[f,[0,2]]); print(name,clip,'period',P/30,'s match',round(d,4),'stride',round(float(v),2),'m'); k0=int(np.argmax(z[f:f+P])); c=np.roll(c,-k0,0); O[name]=cont(c).astype(np.float32); O[name+'_stride']=np.float32(v)
def clip(name,c,lo,hi,turn=True):
    R,root=retarget(MOCAP+c+'.glb'); R=R[lo:hi]; h=heading(R,40)[0] if turn else 0; R=np.array([ry(-h)@r for r in R]); q=m2q(R); q=gaussian_filter1d(cont(q),1.0,axis=0,mode='nearest'); q/=np.linalg.norm(q,axis=-1,keepdims=True); O[name]=q.astype(np.float32); print(name,c,len(q)/30,'s')
if __name__=='__main__':
    loop('walk','104_19'); loop('walk_old','137_33'); loop('walk_slow','07_04'); loop('walk_brisk','07_01'); loop('walk_sad','105_14'); loop('walk_limp','105_16'); loop('walk_clumsy','105_15')
    clip('idle','137_28',0,930); clip('shift','139_02',0,235); clip('look','139_03',0,246); clip('look2','77_04',0,450); clip('rest','111_28',30,98)
    np.savez_compressed('moves.npz',**O)
