"""Pull skin that is covered by clothing inwards, so knees and elbows never poke through a garment when they bend.
usage: python3 -I tools/tuck_skin.py <src dir with *.chr> <assets/chars>"""
import sys,json,struct,glob,os
import numpy as np
from concurrent.futures import ProcessPoolExecutor
def hit(o,d,A,E1,E2,far):
    """nearest hit distance of each ray (o,d) with any triangle, inf when none is closer than far"""
    out=np.full(len(o),np.inf)
    for i in range(len(o)):
        p=np.cross(d[i],E2);det=(E1*p).sum(1);ok=np.abs(det)>1e-12;inv=np.where(ok,1/np.where(ok,det,1),0);s=o[i]-A;u=(s*p).sum(1)*inv;q=np.cross(s,E1);v=(q@d[i])*inv;t=(E2*q).sum(1)*inv
        m=ok&(u>=-1e-4)&(v>=-1e-4)&(u+v<=1.0002)&(t>1e-5)&(t<far)
        if m.any():out[i]=t[m].min()
    return out
def job(a):
    f,out=a;b=bytearray(open(f,'rb').read());hl=struct.unpack('<I',b[:4])[0];h=json.loads(bytes(b[4:4+hl]));o=4+hl;v=h['views']
    P=np.frombuffer(b,np.int16,v[0][1]//2,o+v[0][0]).reshape(-1,4);N=np.frombuffer(b,np.int8,v[1][1],o+v[1][0]).reshape(-1,4)[:,:3].astype(float);T=np.frombuffer(b,np.uint16,v[5][1]//2,o+v[5][0]).reshape(-1,3).astype(int)
    K=P[:,3];X=P[:,:3]/16000.;cloth=np.isin(K[T[:,0]],(1,2,3,7));C=T[cloth];A=X[C[:,0]];E1=X[C[:,1]]-A;E2=X[C[:,2]]-A;st=T[K[T[:,0]]==0]
    # one normal per position so split vertices move together
    u,inv=np.unique(P[:,:3],axis=0,return_inverse=True);inv=inv.ravel();n=np.zeros((len(u),3));np.add.at(n,inv,N);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
    use=np.unique(inv[st]);x=u[use]/16000.;nn=n[use]
    cov=(hit(x,nn,A,E1,E2,.055)<.055)|(hit(x,-nn,A,E1,E2,.02)<.02)
    SA=X[st[:,0]];S1=X[st[:,1]]-SA;S2=X[st[:,2]]-SA;th=hit(x-nn*.001,-nn,SA,S1,S2,.4);th[~np.isfinite(th)]=.1
    w=np.zeros(len(u));w[use]=cov;tt=np.full(len(u),.1);tt[use]=th;ti=inv[st]
    m=w.copy()
    for a,b_ in((0,1),(1,2),(2,0),(1,0),(2,1),(0,2)):np.minimum.at(m,ti[:,a],w[ti[:,b_]])
    d=np.minimum(.026,tt*.3)*m;Q=P.copy();sk=K==0;Q[sk,:3]=np.round((X[sk]-n[inv[sk]]*d[inv[sk]][:,None])*16000).astype(np.int16)
    b[o+v[0][0]:o+v[0][0]+v[0][1]]=Q.tobytes();open(f'{out}/{os.path.basename(f)}','wb').write(b);return os.path.basename(f),len(use),int(cov.sum()),int((m>0).sum())
if __name__=='__main__':
    src,out=sys.argv[1:3]
    with ProcessPoolExecutor(4) as e:
        for r in e.map(job,[(f,out) for f in sorted(glob.glob(src+'/*.chr'))]):print(*r,flush=True)
