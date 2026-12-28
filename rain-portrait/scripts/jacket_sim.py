import sys; from cloth import *
s=.275; ZO=1.32-.87*s
P=lambda x,y:np.array([x/600*2.1-1.05,1.2-y/686*2.4])
def curve(pts,n,brk=None):
    p=np.array([P(*q) for q in pts]); l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; t=np.linspace(0,l[-1],n); return np.stack([np.interp(t,l,p[:,0]),np.interp(t,l,p[:,1])],1)
NA,NB=48,32  # rows hem->armpit, armpit->shoulder
NR=NA+NB+1; NF=26; NN=26
def split(a,b): return np.concatenate([curve(a,NA+1),curve(b,NB+1)[1:]])
def coons(b,t,l,r): # bottom,top (cols) left,right (rows)
    n,m=len(l),len(b); v=np.linspace(0,1,n)[:,None,None]; u=np.linspace(0,1,m)[None,:,None]
    return (1-v)*b[None]+v*t[None]+(1-u)*l[:,None]+u*r[:,None]-((1-u)*(1-v)*b[0]+u*(1-v)*b[-1]+(1-u)*v*t[0]+u*v*t[-1])
# front, wearer's right (image left): columns side->opening
sideR=split([(100,576),(97,400),(96,250)],[(96,250),(97,205),(92,150),(86,93)])
openR=split([(182,601),(190,570),(215,480),(232,400),(245,300),(247,252)],[(247,252),(258,190),(262,152),(244,95),(216,62),(192,46)])
FR=coons(curve([(100,576),(140,590),(182,601)],NF),curve([(86,93),(140,68),(192,46)],NF),sideR,openR)
sideL=split([(486,563),(488,400),(490,250)],[(490,250),(492,205),(497,150),(506,93)])
openL=split([(372,609),(365,560),(350,480),(335,400),(325,330),(321,252)],[(321,252),(314,215),(317,186),(342,120),(372,70),(402,47)])
FL=coons(curve([(486,563),(425,605),(372,609)],NF),curve([(506,93),(455,68),(402,47)],NF),sideL,openL)
bsR=split([(44,578),(70,470),(92,390),(112,330),(120,262)],[(120,262),(114,205),(104,150),(90,95)])
bsL=split([(535,572),(515,470),(497,390),(482,330),(474,262)],[(474,262),(480,205),(492,150),(508,95)])
NC=2*NF+NN-2+0
top=np.concatenate([curve([(90,95),(145,70),(200,47)],NF),curve([(200,47),(230,60),(299,66),(368,60),(398,47)],NN+2)[1:-1],curve([(398,47),(453,70),(508,95)],NF)])
NBc=len(top); BK=coons(curve([(44,578),(200,583),(299,586),(400,583),(535,572)],NBc),top,bsR,bsL)
# vertex indexing with welded side & shoulder seams
n=0; idF=[];pos=[];uvs=[]
def add(k):
    global n; r=np.arange(n,n+k); n+=k; return r
iBK=add(NR*NBc).reshape(NR,NBc)
iFR=np.full((NR,NF),-1); iFR[1:,0]=0
iFR=add(NR*NF).reshape(NR,NF); iFL=add(NR*NF).reshape(NR,NF)
iFR[:NA+1,0]=iBK[:NA+1,0]; iFL[:NA+1,0]=iBK[:NA+1,-1]
iFR[-1,:]=iBK[-1,:NF]; iFL[-1,:]=iBK[-1,::-1][:NF]
# initial wrap
X=np.zeros((n,3)); yc=-.045
KB=1.17; KF=1.24
def place(G,I,side,back):
    for r in range(NR):
        z=G[r,:,1]; xs=G[r,:,0]*s; zz=ZO+z*s; w=np.clip((r-NA)/(NR-1-NA),0,1); w=w*w*(3-2*w)
        if back: phi=np.clip(xs/abs(xs).max(),-1,1)*np.interp(r,[0,NA,NR],[1.6,1.55,1.0]); a=np.stack([np.sin(phi)*.205,yc+.15*np.cos(phi),zz],1); fl=np.stack([xs,np.full(len(xs),.0),zz+.01],1)
        else:
            q=np.clip(np.abs(xs)/.207,0,.999); a=np.stack([xs,yc-.165*np.sqrt(1-q*q),zz],1); fl=np.stack([xs,np.full(len(xs),.0),zz+.01],1)
        X[I[r]]=(1-w)*a+w*fl
place(BK,iBK,0,True); place(FR,iFR,-1,False); place(FL,iFL,1,False)
E=[];L=[];K=[];C=[]
def edge(a,b,l,k,c): E.append(np.stack([a.ravel(),b.ravel()],1));L.append(np.broadcast_to(l,a.shape).ravel());K.append(np.full(a.size,k));C.append(np.full(a.size,c))
def grid_edges(I,G,kx):
    Q=G*s*np.array([kx,1.0]); d=lambda A,B:np.linalg.norm(A-B,axis=-1)
    edge(I[:,:-1],I[:,1:],d(Q[:,:-1],Q[:,1:]),1,.9); edge(I[:-1],I[1:],d(Q[:-1],Q[1:]),1,.9)
    edge(I[:-1,:-1],I[1:,1:],d(Q[:-1,:-1],Q[1:,1:]),.35,.35); edge(I[1:,:-1],I[:-1,1:],d(Q[1:,:-1],Q[:-1,1:]),.35,.35)
    edge(I[:,:-2],I[:,2:],d(Q[:,:-2],Q[:,2:]),.0,.22); edge(I[:-2],I[2:],d(Q[:-2],Q[2:]),.0,.22)
    edge(I[:,:-4],I[:,4:],d(Q[:,:-4],Q[:,4:]),.0,.06); edge(I[:-4],I[4:],d(Q[:-4],Q[4:]),.0,.06)
grid_edges(iBK,BK,KB); grid_edges(iFR,FR,KF); grid_edges(iFL,FL,KF)
# sleeves
import json
J={'L':[(.157,-.007,1.273),(.234,-.051,1.056),(.331,-.123,.877)],'R':[(-.157,-.007,1.273),(-.23,-.051,1.058),(-.336,-.122,.881)]}
NK=92; sl={}
for S_,sg,iF,Bc in (('L',1,iFL,-1),('R',-1,iFR,0)):
    loop=np.concatenate([iF[NA:,0],iBK[NA+1:-1,Bc][::-1]]); M=len(loop); I=np.full((NK+1,M),0); I[0]=loop; I[1:]=add(NK*M).reshape(NK,M)
    hz=np.concatenate([np.linspace(0,1,NB+1),np.linspace(0,1,NB+1)[1:-1][::-1]]); th=np.concatenate([np.linspace(np.pi,0,NB+1),-np.linspace(0,np.pi,NB+1)[1:-1]])
    j0,j1,j2=[np.array(q) for q in J[S_]]; 
    ll=.345+(.482-.345)*hz**.9; print('armhole',np.linalg.norm(np.diff(np.concatenate([FL[NA:,0],BK[NA:,-1][::-1]]),axis=0),axis=1).sum()*s)
    pts=np.zeros((NK+1,M,3)); ax=np.array([j0,j1,j2,j2+(j2-j1)*.3]); al=np.r_[0,np.cumsum(np.linalg.norm(np.diff(ax,axis=0),axis=1))]
    circ=np.interp(np.linspace(0,1,NK+1),[0,.15,.45,.8,.93,1],[.355,.33,.295,.26,.222,.222])
    for k in range(NK+1):
        t=k/NK; u=(t*(ll.max()*.90))*np.ones(M)+(1-t)*(-(hz-.35)*.06); c=np.stack([np.interp(u,al,ax[:,i]) for i in range(3)],1); d=(j1-j0) if t<.45 else (j2-j1); d=d/np.linalg.norm(d)
        out=np.array([sg,0,0.]); out-=d*out.dot(d); out/=np.linalg.norm(out); fr=np.array([0,-1,0.]); fr-=d*fr.dot(d); fr-=out*fr.dot(out); fr/=np.linalg.norm(fr)
        pts[k]=c+circ[k]/(2*np.pi)*(np.cos(th)[:,None]*out+np.sin(th)[:,None]*fr)
    X.resize((n,3),refcheck=False); X[I[1:]]=pts[1:]
    dl=np.broadcast_to(ll/NK,(NK,M)); dc=np.broadcast_to((circ/M)[:,None],(NK+1,M)); N1=np.roll(I,-1,1)
    edge(I[1:],N1[1:],dc[1:],1,.9); edge(I[:-1],I[1:],dl,1,.85); dg=np.sqrt(dl**2+dc[:-1]**2); edge(I[:-1],N1[1:],dg,.3,.3); edge(N1[:-1],I[1:],dg,.3,.3)
    edge(I[1:],np.roll(I,-2,1)[1:],2*dc[1:],0,.15); edge(I[:-2],I[2:],2*dl[:-1],0,.30); edge(I[:-4],I[4:],4*dl[:-3],0,.10); edge(I[1:],np.roll(I,-4,1)[1:],3.6*dc[1:],0,.05)
    sl[S_]=(I,th)
E=np.concatenate(E);L=np.concatenate(L);K=np.concatenate(K);C=np.concatenate(C); keep=E[:,0]!=E[:,1]; E,L,K,C=E[keep],L[keep],K[keep],C[keep]
# drop duplicate seam edges
key=np.sort(E,1)[:,0]*10_000_000+np.sort(E,1)[:,1]; _,u=np.unique(key,return_index=True); E,L,K,C=E[u],L[u],K[u],C[u]
print('verts',n,'edges',len(E))
v,f,W,names,ib=body(); col0=Collider(v,f)
sw=np.load('stage/sweater_sim.npz'); sf=[]
for I_,rv in ((sw['iA'],0),(sw['iB'],1)):
    if rv: I_=I_[:,::-1]
    sf+=np.stack([I_[:-1,:-1],I_[:-1,1:],I_[1:,1:],I_[1:,:-1]],-1).reshape(-1,4).tolist()
cs=Collider(sw['x'],[t for t in sf if len(set(t))==4])
class Both:
    def push(s,p,off,prev=None,fric=.5):
        col0.push(p,off,prev,fric); m=tors[:len(p)] if len(p)==n else np.ones(len(p),bool); q=p[m]; cs.push(q,.0085,prev[m] if prev is not None else None,fric); p[m]=q
col=Both(); tors=np.zeros(n,bool); tors[np.unique(np.concatenate([iBK.ravel(),iFR.ravel(),iFL.ravel()]))]=True
off=np.full(n,.0100); 
for S_ in sl: off[sl[S_][0][3:]]=.0065
l0=np.linalg.norm(X[E[:,0]]-X[E[:,1]],axis=1); r=l0/L; st=K>=.9; print('init stretch pct',np.percentile(r[st],[1,25,50,75,99,100]).round(2)); bad=np.argsort(-r*st)[:5]; print(X[E[bad]].round(2).tolist(),L[bad])
used=np.zeros(n,bool); used[E.ravel()]=True; W0=used.astype(float); X[~used]=[0,0,-1]
def cb(st,x):
    if st%25==0: print(st,'top',x[iBK[-1,10]].round(3),'hem',x[iBK[0,40]].round(3),'fr',x[iFR[60,20]].round(3),'cuffL',x[sl['L'][0][-1,0]].round(3),flush=True)
x=simulate(X,W0,E,L,K,C,col,off,steps=int(sys.argv[1]) if len(sys.argv)>1 else 160,iters=16,damp=.08,fric=.5,g=lambda st:0. if st<30 else min(1.2,(st-30)/40*1.2),cb=cb)

# ---- collar: stand + fall, first row fixed to neckline
def rowof(G,px): return int(np.argmin(np.linalg.norm(G[:,-1]-P(*px),axis=1)))
rR=rowof(FR,(260,165)); rL=rowof(FL,(315,190))
nk=np.concatenate([iFR[rR:,-1],iBK[-1,NF:NBc-NF],iFL[rL:,-1][::-1]]); B=x[nk]; M=len(nk)
ds=np.linalg.norm(np.diff(B,axis=0),axis=1); al=np.r_[0,np.cumsum(ds)]; a=al/al[-1]
NC_=18; nf=5  # rows; fold row
t=np.linspace(0,1,NC_+1); front=np.clip(np.minimum(a,1-a)/.22,0,1); front=front*front*(3-2*front)
stand=.004+.026*front; fall=.062+.004*front
CX=np.zeros((NC_+1,M,3)); cen=np.array([0,.01,0]); out=B-cen; out[:,2]=0; out/=np.linalg.norm(out,axis=1,keepdims=True)
out[:,0]*=1.0; up=np.array([0,0,1.])
for r in range(NC_+1):
    if r<=nf: CX[r]=B+(r/nf)*stand[:,None]*(up*.95+out*.12*0-out*.10)
    else: q=(r-nf)/(NC_-nf); CX[r]=CX[nf]+q*fall[:,None]*(out*.80-up*.45)
I=np.arange((NC_+1)*M).reshape(NC_+1,M); ce=[];cl=[];ck=[];cc=[]
def ed(a_,b_,l,k,c): ce.append(np.stack([a_.ravel(),b_.ravel()],1));cl.append(np.broadcast_to(l,a_.shape).ravel());ck.append(np.full(a_.size,k));cc.append(np.full(a_.size,c))
wd=np.where(np.arange(NC_)[:,None]<nf,stand/nf,fall/(NC_-nf)); grow=np.where(np.arange(NC_+1)<=nf,1.0,1+.30*(np.arange(NC_+1)-nf)/(NC_-nf))
hl=ds[None]*(1+(grow[:,None]-1)*(.4+.6*(front[None,:-1])))
ed(I[:,:-1],I[:,1:],hl,1,.9); ed(I[:-1],I[1:],wd,1,.95); dg=np.sqrt(((wd[:,:-1]+wd[:,1:])/2)**2+((hl[:-1]+hl[1:])/2)**2)
ed(I[:-1,:-1],I[1:,1:],dg,.3,.3); ed(I[:-1,1:],I[1:,:-1],dg,.3,.3); ed(I[:,:-2],I[:,2:],hl[:,:-1]+hl[:,1:],0,.5)
for r in range(NC_-1):
    if r+1!=nf: ed(I[r:r+1],I[r+2:r+3],(wd[r]+wd[r+1])[None],0,.8)
w=np.ones((NC_+1,M)); w[0]=0; w[1]=0
F=[]
def q(I_,wrap=False):
    A=I_ if not wrap else np.concatenate([I_,I_[:,:1]],1); F.extend(np.stack([A[:-1,:-1],A[:-1,1:],A[1:,1:],A[1:,:-1]],-1).reshape(-1,4).tolist())
q(iBK[:,::-1]);q(iFR[:,::-1]);q(iFL);q(sl['L'][0],True);q(sl['R'][0],True); F=[tuple(z) for z in F if len(set(z))==4]
jc=Collider(x,F); c_=np.array([0,-.03,1.2]); s_=(jc.P[:,2]>1.1)&(abs(jc.P[:,0])<.1); 
if (((jc.P[s_]-c_)*jc.N[s_]).sum(1)).mean()<0: jc.N*=-1; print('flip')
fi=np.arange(nf+2,NC_+1); sel=I[fi].ravel()
def extra(xx,prev):
    y=xx[sel]; jc.push(y,.0045,prev[sel],.3); xx[sel]=y
cx=simulate(CX.reshape(-1,3),w.ravel(),np.concatenate(ce),np.concatenate(cl),np.concatenate(ck),np.concatenate(cc),col,np.repeat(np.where(np.arange(NC_+1)<=nf,.008,.011),M),steps=110,iters=16,g=1.5,damp=.08,fric=.3,extra=extra)
np.savez('stage/jacket_sim.npz',x=x,collar=cx.reshape(NC_+1,M,3),nf=nf,rR=rR,rL=rL,X0=X,iBK=iBK,iFR=iFR,iFL=iFL,BK=BK,FR=FR,FL=FL,iSL=sl['L'][0],iSR=sl['R'][0],thL=sl['L'][1],thR=sl['R'][1])
print('gap@chest',x[iFL[NA,-1]][0]-x[iFR[NA,-1]][0],'gap hem',x[iFL[0,-1]][0]-x[iFR[0,-1]][0],'hem z',x[iFL[0]][:,2].mean(),'cuff',x[sl['L'][0][-1]].mean(0),x[sl['R'][0][-1]].mean(0))
