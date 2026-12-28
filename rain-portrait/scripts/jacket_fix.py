from cloth import *
J=dict(np.load('stage/jacket_sim.npz')); src='stage/jacket_sim_raw.npz'
import os
if os.path.exists(src) and '--raw' not in __import__('sys').argv: J=dict(np.load(src))
else: np.savez(src,**J)
x=J['x'].copy(); n=len(x); NA,NB=48,32
wt=np.zeros(n); nb_=[set() for _ in range(n)]
def link(I,wrap):
    A=np.concatenate([I,I[:,:1]],1) if wrap else I
    for a,b in ((A[:,:-1],A[:,1:]),(A[:-1],A[1:])):
        for p,q in zip(a.ravel(),b.ravel()):
            if p!=q: nb_[p].add(q); nb_[q].add(p)
for k in ('iBK','iFR','iFL'): link(J[k],False)
for k in ('iSL','iSR'): link(J[k],True)
for k in ('iSL','iSR'):
    I=J[k]; 
    for r in range(74): wt[I[r]]=np.maximum(wt[I[r]],np.interp(r,[0,8,20,73],[1,.6,.25,.12]))
for k,side in (('iFR',0),('iFL',0),('iBK',0),('iBK',-1)):
    I=J[k]; m=I.shape[1]
    for c in range(9):
        cc=c if side==0 else m-1-c; ro=np.arange(NA-8,NA+NB+1); w_=np.interp(c,[0,2,8],[1,.8,0])*np.interp(ro,[NA-8,NA],[0,1]); wt[I[ro,cc]]=np.maximum(wt[I[ro,cc]],w_)
act=np.where(wt>0)[0]; mx=max(len(nb_[a]) for a in act); NBR=np.zeros((len(act),mx),int); MK=np.zeros((len(act),mx))
for i,a in enumerate(act): l=list(nb_[a]); NBR[i,:len(l)]=l; MK[i,:len(l)]=1
v,f,W,names,ib=body(); col=Collider(v,f); w=wt[act][:,None]; x0=x.copy()
from scipy import ndimage as nd
JN={'iSL':[(.157,-.007,1.273),(.234,-.051,1.056),(.331,-.123,.877)],'iSR':[(-.157,-.007,1.273),(-.23,-.051,1.058),(-.336,-.122,.881)]}
rg=np.random.default_rng(8)
for k in ('iSL','iSR'):
    I=J[k]; M=I.shape[1]; NK=I.shape[0]-1; A=x[I].copy(); a=np.array(JN[k]); sg=np.sign(a[0,0])
    d2=a[2]-a[1]; d2/=np.linalg.norm(d2); d1=a[1]-a[0]; d1/=np.linalg.norm(d1)
    R=60; t=np.arange(NK+1)/NK
    # clean target ring: circle-ish section round the forearm just below the elbow, keeps the column phase of the draped sleeve
    c_=A[56:70].mean((0,1)); axc=a[1]+d2*((c_-a[1])@d2); B=A[56:70].mean(0); B=B-d2*((B-axc)@d2)[:,None]; o=B-axc; r=np.linalg.norm(o,axis=1); r=np.clip(nd.gaussian_filter1d(r,5,mode='wrap'),.049,.058); B=axc+o/np.linalg.norm(o,axis=1,keepdims=True)*r[:,None]
    L=A[0]; TA=np.tile(d1*.8+np.array([sg*.12,0,0]),(M,1)); h=np.linalg.norm(B-L,axis=1)[:,None]
    P=[]
    for i in range(R+1):
        u=i/R; h00=2*u**3-3*u*u+1; h10=u**3-2*u*u+u; h01=-2*u**3+3*u*u; h11=u**3-u*u; P.append(h00*L+h10*TA*h*.55+h01*B+h11*((d1*.5+d2*.5)*h*.8))
    P=np.array(P)
    # soft diagonal drag folds
    out=P-P.mean(1,keepdims=True); out/=np.linalg.norm(out,axis=2,keepdims=True); u=np.arange(R+1)[:,None]/R; th=np.arange(M)[None]/M*6.283
    n1=nd.gaussian_filter(rg.normal(size=(R+1,M)),(2.6,7),mode=('nearest','wrap')); n1/=n1.std(); P=P+out*((.0030*n1+.0026*np.sin(u*34+1.6*np.sin(th+.6)+rg.uniform(0,6)))*np.sin(np.pi*np.clip(u,0,1))**.6)[...,None]
    bl=np.clip((np.arange(NK+1)-R+0)/20.,0,1); bl=bl*bl*(3-2*bl); D_=B-A[R]
    N_=A.copy(); N_[:R+1]=P; 
    for i in range(R+1,NK+1): N_[i]=A[i]+D_*(1-bl[i])
    x[I[1:]]=N_[1:]
sw=np.load('stage/sweater_sim.npz'); sf=[]
for I_,rv in ((sw['iA'],0),(sw['iB'],1)):
    if rv: I_=I_[:,::-1]
    sf+=np.stack([I_[:-1,:-1],I_[:-1,1:],I_[1:,1:],I_[1:,:-1]],-1).reshape(-1,4).tolist()
cs=Collider(sw['x'],[t for t in sf if len(set(t))==4])
slv=np.unique(np.concatenate([J[k][5:].ravel() for k in ('iSL','iSR')])); bod=~np.isin(act,slv)
for it in range(40):
    a=(x[NBR]*MK[...,None]).sum(1)/MK.sum(1,keepdims=True); x[act]+=w*.6*(a-x[act])
    if it%5==4: q=x[act]; col.push(q,.0105); q2=q[bod]; cs.push(q2,.0085); q[bod]=q2; x[act]=q
print('moved max',np.linalg.norm(x-x0,axis=1).max(),'mean',np.linalg.norm(x[act]-x0[act],axis=1).mean()); J['x']=x; np.savez('stage/jacket_sim.npz',**J)
