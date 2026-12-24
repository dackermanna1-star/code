# Cuts one seamless step cycle out of a recorded take: left foot lands at phase 0, right foot at 0.5.
import re,sys; sys.path.insert(0,'py'); from retarget import *
from scipy.ndimage import gaussian_filter1d as gf
from scipy.signal import find_peaks
K=48; LEG=.88; REF=refskel('Male_Adult_05')[0]
MIRJ=[0,1,2,3,4,5,10,11,12,13,6,7,8,9,18,19,20,21,14,15,16,17]
def smoothq(G,s):
    G=G.copy()
    for k in range(1,len(G)):
        f=(G[k]*G[k-1]).sum(-1)<0; G[k][f]*=-1
    return norm(gf(G,s,axis=0,mode='nearest'))
def lerpq(a,b,t):
    d=(a*b).sum(-1,keepdims=True); b=np.where(d<0,-b,b); return norm(a*(1-t)+b*t)
def mirror(h,G):
    h=h*[-1,1,1]; G=G[:,MIRJ]*np.array([1,1,-1,-1]); return h,G
def fkw(h,G): return fk(G,h,REF,LEG)
def cycle(path,kind,mode='F',a=0,b=0,pick=None,sym=.5,verbose=1,want=None):
    fps=int(round(1/float(re.search(r'Frame Time:\s*([\d.]+)',open('dl/'+path).read(200000)).group(1)))); L=load(path,kind,fps=fps)
    G,h=L['G'],L['hip']; sl=slice(a,b or None); G=smoothq(G[sl],max(.6,fps/100)); h=gf(h[sl],max(.6,fps/100),axis=0)
    P=fkw(h,G); v=np.gradient(gf(h[:,[0,2]]*LEG,fps*.2,axis=0),axis=0)*fps; sp=np.hypot(v[:,0],v[:,1]); d=v/(sp[:,None]+1e-9)
    side=np.stack([d[:,1],-d[:,0]],1) # left of travel
    s=((P[:,16]-P[:,20])[:,[0,2]]*d).sum(1); s=gf(s,fps*.025)
    pk,_=find_peaks(s,prominence=.12,distance=int(.45*fps)); out=[]
    for i,j in zip(pk[:-1],pk[1:]):
        T=(j-i)/fps
        if not .45<T<1.8: continue
        V=(h[j,[0,2]]-h[i,[0,2]])*LEG/T; sp0=np.hypot(*V); 
        if sp0<.25: continue
        th=np.arctan2(V[0],V[1])+{'F':0,'B':np.pi,'L':-np.pi/2,'R':np.pi/2}[mode]
        # seam error: pose difference between both ends, in the cycle's own frame
        Pi=P[i]-[h[i,0]*LEG,0,h[i,2]*LEG]; Pj=P[j]-[h[j,0]*LEG,0,h[j,2]*LEG]; e=np.linalg.norm(Pi-Pj,axis=1).mean()
        vs=np.ptp(sp[i:j]); fw=qrot(G[i:j,3],np.array([0,0,1.]))+qrot(G[i:j,0],np.array([0,0,1.])); fy=np.arctan2(fw[:,0].mean(),fw[:,2].mean()); off=np.degrees((fy-th+np.pi)%(2*np.pi)-np.pi)
        out.append((e*100+vs*6+abs(off)*.12,i,j,T,sp0,e,vs,off,th))
    if want is not None: out=[o for o in out if want[0]<=o[4]<=want[1]]
    out.sort()
    if verbose:
        for o in out[:4]: print(f'   {path.split("/")[-1]:24s} {mode} frames {o[1]}-{o[2]} T {o[3]:.2f} speed {o[4]:.2f} seam {o[5]*100:.1f}cm dv {o[6]:.2f} facing {o[7]:.0f} deg')
    if not out: return None
    q,i,j,T,sp0,e,vs,off,th=out[pick or 0]
    # resample in the travel frame with a constant-speed root
    ph=np.linspace(0,1,K+1); t=i+ph*(j-i); k=np.minimum(t.astype(int),len(G)-2); f=t-k
    H=h[k]*(1-f)[:,None]+h[k+1]*f[:,None]; Q=lerpq(G[k],G[k+1],f[:,None,None])
    root=h[i,[0,2]]*(1-ph)[:,None]+h[j,[0,2]]*ph[:,None]; H=H.copy(); H[:,0]-=root[:,0]; H[:,2]-=root[:,1]
    ry=qaxis(1,np.full(K+1,-th)); H=qrot(ry,H); Q=qmul(ry[:,None],Q)
    # close the seam: spread the difference over the whole cycle
    dh=H[-1]-H[0]; H=H-dh*(ph-.5)[:,None]
    for n in range(22):
        a0,b0=Q[0,n],Q[-1,n]; b0=b0 if a0@b0>0 else -b0; D=qmul(b0[None],qinv(a0[None]))[0]; ang=2*np.arccos(np.clip(D[0],-1,1)); ax=D[1:]/(np.linalg.norm(D[1:])+1e-9)
        w=-(ph-.5)*ang/2; C=np.concatenate([np.cos(w)[:,None],np.sin(w)[:,None]*ax],1); Q[:,n]=norm(qmul(C,Q[:,n]))
    H=H[:K]; Q=Q[:K]
    H[:,0]-=H[:,0].mean(); H[:,2]-=H[:,2].mean()
    if sym and mode in 'FB': # average with the mirrored half-step so both legs match
        h2,q2=mirror(np.roll(H,-K//2,0),np.roll(Q,-K//2,0)); w=np.array([sym]*22); w[4:14]=sym*.75; H=H*(1-sym)+h2*sym; Q=lerpq(Q,q2,w[None,:,None])
    # round off the corners a slower recording leaves between its frames
    for m in range(1,K):
        f=(Q[m]*Q[m-1]).sum(-1)<0; Q[m][f]*=-1
    sg=max(.5,.55*K/(T*fps)); X=np.concatenate([Q,Q,Q]); 
    for n in range(22):
        if (Q[-1,n]*Q[0,n]).sum()<0: X[:K,n]*=-1; X[2*K:,n]*=-1
    Q=norm(gf(X,sg,axis=0))[K:2*K]; H=gf(H,sg,axis=0,mode='wrap')
    return dict(H=H,Q=Q,T=T,v=sp0,mode=mode,src=path.split('/')[-1][:-4])
def analyse(c):
    H,Q=c['H'],c['Q']; P=fkw(H,Q); d={'F':[0,1],'B':[0,-1],'L':[1,0],'R':[-1,0]}[c['mode']]; V=np.array([d[0],0,d[1]])*c['v']; dt=c['T']/K
    res={}
    for s,an,to in (('l',16,17),('r',20,21)):
        va=(np.roll(P[:,an],-1,0)-np.roll(P[:,an],1,0))/(2*dt)+V; vt=(np.roll(P[:,to],-1,0)-np.roll(P[:,to],1,0))/(2*dt)+V
        res[s]=(P[:,an,1],P[:,to,1],np.hypot(va[:,0],va[:,2]),np.hypot(vt[:,0],vt[:,2]))
    return P,res
if __name__=='__main__':
    T=[('cmu/35_01.bvh','cmu','F'),('cmu/07_01.bvh','cmu','F'),('cmu/45_01.bvh','cmu','F'),('cmu/07_12.bvh','cmu','F'),('cmu/02_03.bvh','cmu','F'),('cmu/35_17.bvh','cmu','F'),('cmu/35_20.bvh','cmu','F'),('cmu/35_22.bvh','cmu','F'),('cmu/104_06.bvh','cmu','F'),('cmu/104_37.bvh','cmu','F'),('cmu/104_01.bvh','cmu','F'),('accad/Male1/Male1_C03_Run.bvh','accad','F'),('accad/Male2/Male2_C3_Run.bvh','accad','F'),('accad/Male2/Male2_B3_Walk.bvh','accad','F'),('accad/Male2/Male2_B5_WalkBackwards.bvh','accad','B'),('accad/Male1/Male1_B6_WalkBackwards.bvh','accad','B'),('cmu/09_12.bvh','cmu','B'),('accad/Male2/Male2_B22_SideStepLeft.bvh','accad','L'),('accad/Male1/Male1_B22_SideStepLeft.bvh','accad','L'),('accad/Male2/Male2_B23_SideStepRight.bvh','accad','R'),('100STYLE/Neutral/Neutral_SW.bvh','100','L'),('100STYLE/Swat/Swat_SW.bvh','100','L'),('100STYLE/Crouched/Crouched_FW.bvh','100','F'),('100STYLE/Crouched/Crouched_BW.bvh','100','B'),('100STYLE/Crouched/Crouched_SW.bvh','100','L')]
    from concurrent.futures import ProcessPoolExecutor
    import io,contextlib
    def g(t):
        s=io.StringIO()
        with contextlib.redirect_stdout(s):
            try: cycle(*t)
            except Exception as e: print('  ERR',t[0],repr(e)[:120])
        return s.getvalue()
    import multiprocessing as mp
    with mp.get_context('fork').Pool(4) as p: print(''.join(p.map(g,T)))
