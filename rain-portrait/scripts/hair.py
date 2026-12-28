import sys; from cloth import *; import json; from scipy.ndimage import gaussian_filter1d as nd_g
from scipy.spatial import cKDTree
rng=np.random.default_rng(11)
v,f,W,names,ib=body(); col=Collider(v,f); fr=np.load('stage/face_frame.npz'); eM=(fr['eL']+fr['eR'])/2; dn,rt,fw=fr['down'],fr['right'],fr['fwd']
j=np.load('stage/jacket_surf.npz'); JF=j['F'][::3]; jc=Collider(j['V'],[]) if False else None
from scipy.spatial import cKDTree as KD
P=j['V'];F=j['F']; n=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,3]]-P[F[:,0]]); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12; c=P[F].mean(1); k=(c[:,2]>1.0)&(np.abs(c[:,0])<.24)
class JC: pass
jc=Collider.__new__(Collider); jc.P=c[k][::2]; jc.N=n[k][::2]; ax_=jc.P-np.array([0,-.01,0]); ax_[:,2]=np.where(jc.P[:,2]>1.30,.06,0.); jc.N*=np.where((jc.N*ax_).sum(1)<0,-1,1)[:,None]; jc.t=KD(jc.P)
s_=(np.abs(jc.P[:,0])<.09)&(jc.P[:,1]>.03)&(jc.P[:,2]<1.25); print('jacket back normal y',jc.N[s_][:,1].mean()); s_=(np.abs(jc.P[:,0]-.1)<.03)&(jc.P[:,1]<-.06)&(jc.P[:,2]<1.25); print('front normal y',jc.N[s_][:,1].mean())
# --- scalp sampling
T=np.array([t if len(t)==4 else t+t[-1:] for t in f]); tri=np.concatenate([T[:,[0,1,2]],T[:,[0,2,3]]]); cen=v[tri].mean(1); tri=tri[cen[:,2]>1.44]
def scalp(p):
    u=-(p-eM)@dn; q=(p-eM)@fw; r=(p-eM)@rt; ar=np.abs(r)
    line=np.interp(q,[-.20,-.16,-.135,-.11,-.095,-.075,-.060,-.045,-.028,0,.05],[-.075,-.070,-.058,-.030,-.004,.004,.022,.040,.050,.058,.060]); return u>line-.006*np.sin(r*160)*(q>-.05), u,q,r
A=np.linalg.norm(np.cross(v[tri[:,1]]-v[tri[:,0]],v[tri[:,2]]-v[tri[:,0]]),axis=1)
def sample(n):
    i=rng.choice(len(tri),n,p=A/A.sum()); a,b=rng.random((2,n)); s=a+b>1; a[s]=1-a[s]; b[s]=1-b[s]; t=v[tri[i]]; p=t[:,0]+a[:,None]*(t[:,1]-t[:,0])+b[:,None]*(t[:,2]-t[:,0]); m,_,_,_=scalp(p); return p[m]
pool=sample(400000); print('scalp samples',len(pool))
# farthest-ish guide roots
NG=430; g=[pool[0]]; q=pool[rng.choice(len(pool),12000,False)]; d=np.linalg.norm(q-g[0],axis=1)
for _ in range(NG-1): i=np.argmax(d*(.75+.25*rng.random(len(d)))); g.append(q[i]); d=np.minimum(d,np.linalg.norm(q-q[i],axis=1))
G=np.array(g); _,u,qf,r=scalp(G); 
dd,ii=col.t.query(G); NN=col.N[ii]
# side of the part: slightly to her left like the photo (more mass on image right)
side=np.where(r>-.012,1,-1)
frontness=np.clip((qf+.13)/.12,0,1); prob=np.where(side>0,.28+.40*frontness,.25+.42*frontness); toF=rng.random(NG)<prob
SEG=34; X=np.zeros((NG,SEG+1,3)); 
def bez(p,t): # catmull through points
    p=np.array(p); l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; from scipy.interpolate import PchipInterpolator as PI; return PI(l/l[-1],p)(t)
t=np.linspace(0,1,SEG+1)
for i in range(NG):
    sg=side[i]; back=-fw; fr_=np.clip((qf[i]+.115)/.06,0,1); ov=fr_*toF[i]; comb=back*(.75-.45*ov)+rt*(sg*(.55+.15*ov)*fr_+(1-fr_)*r[i]*4.); n_=NN[i]; comb-=n_*comb.dot(n_); comb/=np.linalg.norm(comb)
    p=[G[i],G[i]+n_*.012+comb*.018]
    h=v[(v[:,2]>1.40)]; 
    cur=p[-1].copy(); dirn=comb.copy()
    # crawl over the skull towards the side/back, blending into free fall
    for s in range(9):
        w=min(1,s/7); dirn=dirn*(1-.35*w)+np.array([sg*.10*fr_+(1-fr_)*r[i]*1.2,(.10 if not toF[i] else -.06),-1.0])*.35*w; dirn/=np.linalg.norm(dirn); cur=cur+dirn*.018; y=cur[None].copy(); col.push(y,.0035+.0065*rng.random()); cur=y[0]; p.append(cur.copy())
        if cur[2]<1.47: break
    if toF[i]:
        xs=sg*(.056+.112*rng.random()**1.0) if sg>0 else sg*(.052+.078*rng.random()); end=np.array([np.clip(xs*1.05+rng.normal(.0,.022),.018,.188),-.155+.35*max(xs-.12,0),rng.uniform(1.165,1.30)]) if sg>0 else np.array([np.clip(xs*1.08+rng.normal(0,.024),-.150,-.012),-.150,rng.uniform(1.175,1.31)])
        p+= [np.array([xs*.96,min(cur[1],.0)-.030,1.430]),np.array([xs*1.02,-.090,1.370]),np.array([(xs+end[0])/2,-.140,1.305]),end]
    else:
        xs=np.clip(cur[0]*1.10+rng.normal(0,.022),-.13,.14); p+=[np.array([xs,max(cur[1],.05)+.02,1.40]),np.array([xs*1.05,.115,1.32]),np.array([xs*1.05+rng.normal(0,.015),.13,rng.uniform(1.19,1.29)])]
    # drop waypoints that would climb back up
    P_=[p[0]]; 
    for z in p[1:]:
        if np.linalg.norm(z-P_[-1])>.004: P_.append(z)
    X[i]=bez(P_,t)
idx=np.arange(NG*(SEG+1)).reshape(NG,SEG+1); L0=np.linalg.norm(np.diff(X,axis=1),axis=2)
E=np.concatenate([np.stack([idx[:,:-1].ravel(),idx[:,1:].ravel()],1),np.stack([idx[:,:-2].ravel(),idx[:,2:].ravel()],1),np.stack([idx[:,:-4].ravel(),idx[:,4:].ravel()],1)]); L=np.concatenate([L0.ravel(),(L0[:,:-1]+L0[:,1:]).ravel()*.997,(L0[:,:-3]+L0[:,1:-2]+L0[:,2:-1]+L0[:,3:]).ravel()*.985]); K=np.concatenate([np.ones(L0.size),np.full(idx[:,:-2].size,.10),np.full(idx[:,:-4].size,.03)]); C=np.concatenate([np.ones(L0.size),np.full(idx[:,:-2].size,.28),np.full(idx[:,:-4].size,.08)])
w=np.ones((NG,SEG+1)); w[:,:2]=0
rad=rng.uniform(.003,.014,NG); X0=X.copy(); ank=(np.interp(t,[0,.40,.6,1],[0,.05,.16,.16])[None]*np.where(toF,1.,.35)[:,None]).ravel(); offb=(np.interp(t,[0,.05,.2,1],[.002,.4,1,1])[None]*rad[:,None]).ravel(); offj=(rng.uniform(.008,.024,NG)[:,None]*np.ones(SEG+1)).ravel()
def extra(x,prev):
    m=x[:,2]<1.40; y=x[m]; jc.push(y,offj[m],prev[m],.55); x[m]=y; x[:,0]+=ank*(X0[...,0].ravel()-x[:,0])
    # locks keep some distance from each other
x=simulate(X.reshape(-1,3),w.ravel(),E,L,K,C,col,offb,steps=60,iters=12,g=lambda s:min(1.0,s/20),damp=.12,fric=.25,extra=extra,log=35).reshape(NG,SEG+1,3)
np.savez('stage/hair_guides.npz',x=x,side=side,toF=toF,G=G)
# --- strands: clumped wet curls
from scipy.interpolate import CubicSpline
NS=int(sys.argv[1]) if len(sys.argv)>1 else 62000; PTS=46
roots=pool[rng.choice(len(pool),NS,False)]; gd,gi=KD(G).query(roots,k=3); ch=(rng.random(NS)[:,None]>np.cumsum(np.array([.80,.15,.05]))).sum(1); own=gi[np.arange(NS),ch]
tt=np.linspace(0,1,PTS); cs=CubicSpline(t,x,axis=1); GX=cs(tt); TG=cs(tt,1); TG/=np.linalg.norm(TG,axis=2,keepdims=True)
U=np.zeros_like(TG); u0=np.cross(TG[:,0],[0,0,1.]); u0/=np.linalg.norm(u0,axis=1,keepdims=True)+1e-9; U[:,0]=u0
for k_ in range(1,PTS): q=U[:,k_-1]-TG[:,k_]*(U[:,k_-1]*TG[:,k_]).sum(1,keepdims=True); U[:,k_]=q/(np.linalg.norm(q,axis=1,keepdims=True)+1e-9)
Vv=np.cross(TG,U); GL=np.linalg.norm(np.diff(GX,axis=1),axis=2).sum(1)
NSUB=5; thick=rng.uniform(.42,1.10,NG); amp=rng.uniform(.0032,.0072,NG); wl=rng.uniform(.052,.092,NG); ph=rng.uniform(0,6.28,NG); hand=rng.choice([-1,1],NG)
sA=rng.uniform(.0008,.0026,(NG,NSUB)); sph=rng.uniform(0,6.28,(NG,NSUB)); swl=rng.uniform(.026,.050,(NG,NSUB)); so=rng.normal(0,1,(NG,NSUB,2)); sl_=rng.uniform(.80,1.06,(NG,NSUB))
sub=rng.integers(0,NSUB,NS); ls=(sl_[own,sub]*rng.uniform(.90,1.03,NS)); fly=rng.random(NS)<.030; ls[fly]*=rng.uniform(.5,1,fly.sum())
tp=np.clip(tt[None]*ls[:,None],0,1.06); 
def interp(A): # sample guide arrays at tp
    f_=np.clip(tp*(PTS-1),0,PTS-1.0001); i0=f_.astype(int); a=(f_-i0)[...,None]; o=own[:,None]; return A[o,i0]*(1-a)+A[o,i0+1]*a
base=interp(GX); uu=interp(U); vv=interp(Vv); arc=tp*GL[own][:,None]
on=np.clip((arc-.030)/.13,0,1); on=on*on*(3-2*on)
a1=hand[own][:,None]*arc/wl[own][:,None]*6.283+ph[own][:,None]; m1=amp[own][:,None]*on*(1+.35*tp)
a2=-hand[own][:,None]*arc/swl[own,sub][:,None]*6.283+sph[own,sub][:,None]; m2=sA[own,sub][:,None]*on
spread=np.interp(tp,[0,.15,.5,.85,1.06],[.0045,.0045,.0038,.0032,.0018])*thick[own][:,None]; st=rng.normal(0,1,(NS,2)); tight=np.interp(tp,[0,.2,.6,1.06],[.0040,.0014,.00078,.00030])*thick[own][:,None]; st*=np.where(fly,3.6,1)[:,None]
fz=np.cumsum(rng.normal(0,1,(NS,PTS,2)),1); fz-=np.linspace(0,1,PTS)[None,:,None]*0; fz*=.000035*np.where(fly,9,1)[:,None,None]
cu=m1*np.cos(a1)+m2*np.cos(a2)+spread*so[own,sub][:,0:1]*.62+tight*st[:,0:1]+fz[...,0]; cv=m1*np.sin(a1)*.8+m2*np.sin(a2)+spread*so[own,sub][:,1:2]*.62+tight*st[:,1:2]+fz[...,1]
Y=base+uu*cu[...,None]+vv*cv[...,None]
rel=np.interp(tt,[0,.10,.32],[1,.55,0])[None,:,None]; Y=Y+(roots-Y[:,0])[:,None]*rel   # blend to true root
N_=NS*PTS; Z=Y.reshape(-1,3); off=np.broadcast_to(np.interp(tt,[0,.04,.12,1],[-.001,.0015,.003,.003]),(NS,PTS)).ravel(); near=Z[:,2]>1.30
q=Z[near]; col.push(q,off[near]); Z[near]=q; low=Z[:,2]<1.42; q=Z[low]; jc.push(q,.0030); Z[low]=q; Y=Z.reshape(NS,PTS,3); Y[:,0]=roots-(roots-0)*0
# wet strands clinging to temples and cheeks
m_,u_,q_,r_=scalp(pool); ln_=np.interp(q_,[-.20,-.16,-.135,-.11,-.095,-.075,-.060,-.045,-.028,0,.05],[-.075,-.070,-.058,-.030,-.004,.004,.022,.040,.050,.058,.060]); cand=np.where((u_-ln_<.012)&(q_>-.085)&(np.abs(r_)>.030))[0]; ex=[]
for c_ in rng.choice(cand,22,False):
    p=pool[c_].copy(); st_=rng.uniform(.0016,.0030); a_,b_=rng.uniform(0,6.28),rng.uniform(.10,.24); path=[p.copy()]; sd=np.sign(r_[c_])
    for k_ in range(PTS-1):
        d_=np.array([0,0,-1.])+fw*rng.uniform(.05,.35)+rt*(-sd)*.10; lat=np.cross(d_,p-eM+fw*.05); lat/=np.linalg.norm(lat)+1e-9; d_=d_/np.linalg.norm(d_)+lat*.75*np.sin(a_+k_*b_*1.6); p=p+d_/np.linalg.norm(d_)*st_; q=p[None].copy(); dd_,ii_=col.t.query(q); hh_=((q-col.P[ii_])*col.N[ii_]).sum(1); 
        if dd_[0]<.03: q+=col.N[ii_]*(np.clip(.0021-hh_,-.0012,None))[:,None]
        p=q[0]; path.append(p.copy())
    path=np.array(path); path=np.stack([nd_g(path[:,i_],1.2,mode='nearest') for i_ in range(3)],1); nn_=rng.integers(9,30); off_=rng.normal(0,.00045,(nn_,3)); tp_=np.interp(tt,[0,.3,1],[2.6,1.,.35])[None,:,None]; ex.append(path[None]+off_[:,None]*tp_)
ex=np.concatenate(ex); print('clinging strands',len(ex)); Y=np.concatenate([Y,ex]); NS=len(Y)
rd=np.interp(tt,[0,.1,.7,1],[.000055,.000062,.000055,.000018])
np.savez('stage/hair.npz',p=Y.astype(np.float32),r=rd.astype(np.float32),rnd=rng.random(NS).astype(np.float32)); print('strands',Y.shape, 'z min',Y[...,2].min())
