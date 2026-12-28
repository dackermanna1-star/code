import sys; from cloth import *
v,f,W,names,ib=body(); col=Collider(v,f)
def edges_from(I,Q,wrapless=True):
    E=[];L=[];K=[];C=[]
    def ed(a,b,l,k,c): E.append(np.stack([a.ravel(),b.ravel()],1));L.append(l.ravel());K.append(np.full(a.size,k));C.append(np.full(a.size,c))
    d=lambda A,B:np.linalg.norm(A-B,axis=-1)
    ed(I[:,:-1],I[:,1:],d(Q[:,:-1],Q[:,1:]),.9,.7);ed(I[:-1],I[1:],d(Q[:-1],Q[1:]),.95,.8)
    ed(I[:-1,:-1],I[1:,1:],d(Q[:-1,:-1],Q[1:,1:]),.2,.2);ed(I[1:,:-1],I[:-1,1:],d(Q[1:,:-1],Q[:-1,1:]),.2,.2)
    ed(I[:,:-2],I[:,2:],d(Q[:,:-2],Q[:,2:]),0,.12);ed(I[:-2],I[2:],d(Q[:-2],Q[2:]),0,.12); ed(I[:,:-4],I[:,4:],d(Q[:,:-4],Q[:,4:]),0,.05);ed(I[:-4],I[4:],d(Q[:-4],Q[4:]),0,.05)
    return E,L,K,C
if sys.argv[1]=='sweater':
    # front+back panels welded at the side, crew neck; metric pattern
    NA,NB,NF_=60,30,90; NR=NA+NB+1; hz=.850; za=1.16
    def panel(back):
        G=np.zeros((NR,NF_,2)); u=np.linspace(-1,1,NF_)
        for r in range(NR):
            if r<=NA: z=np.full(NF_,hz+(za-hz)*r/NA); hw=np.interp(r/NA,[0,.35,1],[.205,.205,.222])
            else:
                t=(r-NA)/NB; hw=np.interp(t,[0,.3,1],[.222,.190,.185]); nk=1.372 if back else 1.325
                top=np.interp(abs(u),[0,.18,.32,.40,1],[nk,nk+.004,nk+.022,1.372,1.330]) if not back else np.interp(abs(u),[0,.38,1],[1.366,1.376,1.330]); z=za+(top-za)*t
            G[r]=np.stack([u*hw,z],1)
        return G
    A,Bk=panel(False),panel(True); n=NR*NF_; iA=np.arange(n).reshape(NR,NF_); iB=n+np.arange(n).reshape(NR,NF_); iB[:NA+1,0]=iA[:NA+1,0]; iB[:NA+1,-1]=iA[:NA+1,-1]
    u=np.linspace(-1,1,NF_); sh=(abs(u)>=.40); iB[-1,sh]=iA[-1,sh]; X=np.zeros((2*n,3))
    for G,I,sg in ((Bk,iB,1),(A,iA,-1)):
        for r in range(NR):
            w=np.clip((r-NA)/NB,0,1); w=w*w; ph=u*1.57; a=np.stack([.205*np.sin(ph)*np.interp(r/NA,[0,1],[.95,1]),-.045+sg*.155*np.cos(ph),G[r,:,1]],1); fl=np.stack([G[r,:,0],np.where(sh,.005,sg*.04+.015),G[r,:,1]],1); X[I[r]]=(1-w)*a+w*fl
    P=[edges_from(iA,A),edges_from(iB,Bk)]; E,L,K,C=[np.concatenate([np.concatenate(p[k]) for p in P]) for k in range(4)]
    key=np.sort(E,1); _,uq=np.unique(key[:,0]*10**7+key[:,1],return_index=True); E,L,K,C=E[uq],L[uq],K[uq],C[uq]; wt=np.zeros(2*n); wt[E.ravel()]=1; nr_=np.zeros(2*n); ins=abs(u)<.42; nr_[iA[-3:][:,ins]]=1; nr_[iB[-3:][:,ins]]=1; L=np.where((nr_[E[:,0]]>0)&(nr_[E[:,1]]>0),L*.84,L)
    x=simulate(X,wt,E,L,K,C,col,.0045,steps=120,iters=14,g=lambda s:0 if s<25 else 1.0,damp=.08,fric=.4,log=60)
    np.savez('stage/sweater_sim.npz',x=x,iA=iA,iB=iB,A=A,B=Bk); print('sweater hem',x[iA[0]].min(0),x[iA[0]].max(0),'neck',x[iA[-1,NF_//2]])
else:
    # jeans from the leg surface, extra length so it buckles into real folds
    zt,zb=.985,.082; N=np.zeros_like(v)
    g=lambda p:np.array([i for i,q in enumerate(names) if q.startswith(p)])
    legs=[t for t in f if all(zb-.03<v[i,2]<zt+.02 and W[i][g(('wrist','finger','metacarpal','lowerarm','upperarm'))].sum()<.1 for i in t)]
    used=np.unique(np.concatenate([np.array(t) for t in legs])); mp=-np.ones(len(v),int); mp[used]=np.arange(len(used)); X=v[used]; Fq=np.array([[mp[i] for i in t] for t in legs if len(t)==4])
    def subdiv(X,F):
        e=np.sort(np.concatenate([F[:,[k,(k+1)%4]] for k in range(4)]),1); u,inv=np.unique(e,axis=0,return_inverse=True); inv=inv.ravel(); n=len(X); m=len(F); em=n+inv.reshape(4,m); c=n+len(u)+np.arange(m)
        # smooth (Catmull-Clark positions)
        fc=X[F].mean(1); cnt=np.bincount(inv); 
        ef=np.zeros((len(u),3)); np.add.at(ef,inv,np.tile(fc,(4,1))); b=cnt==1; ep=(X[u].sum(1)+ef)/4; ep[b]=X[u[b]].mean(1)
        val=np.bincount(F.ravel(),minlength=n).astype(float); fa=np.zeros((n,3)); np.add.at(fa,F.ravel(),np.repeat(fc,4,0)); fa/=np.maximum(val,1)[:,None]
        ea=np.zeros((n,3)); np.add.at(ea,u.ravel(),np.repeat(X[u].mean(1),2,0)); ev=np.bincount(u.ravel(),minlength=n).astype(float); ea/=np.maximum(ev,1)[:,None]; k=np.maximum(ev,3)[:,None]; vp=(fa+2*ea+(k-3)*X)/k; bv=np.zeros(n,bool); bv[u[b].ravel()]=True; vp[bv]=X[bv]
        Y=np.vstack([vp,ep,fc]); G=np.concatenate([np.stack([F[:,k],em[k],c,em[(k-1)%4]],1) for k in range(4)]); return Y,G
    for _ in range(2): X,Fq=subdiv(X,Fq)
    e=np.sort(np.concatenate([Fq[:,[k,(k+1)%4]] for k in range(4)]),1); e=np.unique(e,axis=0); dg=np.concatenate([Fq[:,[0,2]],Fq[:,[1,3]]])
    # bend pairs: opposite verts through valence-4 vertices
    import collections; nb_=collections.defaultdict(list)
    for a,b in e: nb_[a].append(b); nb_[b].append(a)
    bp=[]
    for i,q in nb_.items():
        if len(q)==4:
            d=X[q]-X[i]; d/=np.linalg.norm(d,axis=1,keepdims=True); M=d@d.T; j=int(np.argmin(M[0])); r=[z for z in range(1,4) if z!=j]; bp+= [(q[0],q[j]),(q[r[0]],q[r[1]])]
    bp=np.array(bp); print('jeans',len(X),len(Fq),len(bp))
    rng=np.random.default_rng(3)
    def rest(p):
        d=X[p[:,1]]-X[p[:,0]]; l=np.linalg.norm(d,axis=1); z=X[p].mean(1)[:,2]; vert=(d[:,2]/l)**2
        ex=np.interp(z,[.08,.16,.26,.36,.43,.50,.58,.70,.80,.90,1.0],[.10,.13,.06,.09,.14,.11,.05,.035,.06,.02,0.0]); ci=np.interp(z,[.08,.2,.45,.7,.9,1.0],[.10,.055,.04,.03,.02,.01])
        return l*(1+ex*vert+ci*(1-vert))
    E=np.concatenate([e,dg,bp]); L=np.concatenate([rest(e),rest(dg),rest(bp)]); K=np.concatenate([np.full(len(e),1.),np.full(len(dg),.25),np.zeros(len(bp))]); C=np.concatenate([np.full(len(e),.9),np.full(len(dg),.25),np.full(len(bp),.16)])
    n0=(X-col.P[col.t.query(X)[1]]); N=col.N[col.t.query(X)[1]]; Y=X+N*.004+rng.normal(0,.0006,X.shape); wt=np.ones(len(X)); wt[X[:,2]>zt-.005]=0
    x=simulate(Y,wt,E,L,K,C,col,.0022,steps=110,iters=14,g=.6,damp=.1,fric=.3,log=50)
    np.savez('stage/jeans_sim.npz',x=x,F=Fq,X0=X); print('jeans z',x[:,2].min(),x[:,2].max())
