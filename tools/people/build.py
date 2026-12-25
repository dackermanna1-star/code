"""Dressed people from the MakeHuman base mesh + movement from CMU recordings -> people.npz, moves.npz"""
from core import *; from scipy.sparse import coo_matrix; from scipy.ndimage import gaussian_filter1d
V0,F,G=load_obj(); V0=V0*.1
Wm=np.zeros((19158,len(ORD)),np.float32)
for b,l in WT.items():
    for i,w in l: Wm[i,ORD.index(b)]=w
Wm/=np.maximum(1e-6,Wm.sum(1,keepdims=True))
def tg(p,k): return target(p)*k*.1 if k else 0
def body(male=.5,age='young',old=0,muscle=0,weight=0,height=0,child=0):
    V=V0.copy()
    for g,k in (('female',1-male),('male',male)):
        for a,ka in (('young',(1-old)*(1-child)),('old',old),('child',child)):
            if k*ka<1e-3: continue
            V+=tg(f'macrodetails/caucasian-{g}-{a}',k*ka); mw=abs(muscle); ww=abs(weight); mn='maxmuscle' if muscle>0 else 'minmuscle'; wn='maxweight' if weight>0 else 'minweight'
            for m,km in (('averagemuscle',1-mw),(mn,mw)):
                for w,kw in (('averageweight',1-ww),(wn,ww)): V+=tg(f'macrodetails/universal-{g}-{a}-{m}-{w}',k*ka*km*kw) if km*kw>1e-3 else 0
    return V
def cube(V,n): return V[np.unique(F[G==n])].mean(0)
def joints(V):
    J=np.array([cube(V,RIG[b]['head']['cube_name']) if RIG[b]['head'].get('cube_name') else np.array(RIG[b]['head']['default_position'])[[0,2,1]]*[1,1,-1] for b in ORD]); return J
def smooth_mesh(X,T,it,lam=.5,mask=None):
    n=len(X); i=np.concatenate([T[:,0],T[:,1],T[:,2]]); j=np.concatenate([T[:,1],T[:,2],T[:,0]]); A=coo_matrix((np.ones(2*len(i)),(np.concatenate([i,j]),np.concatenate([j,i]))),(n,n)).tocsr(); A.data[:]=1; d=np.asarray(A.sum(1)).ravel(); d[d==0]=1
    for _ in range(it): Y=(A@X)/d[:,None]; X=X+lam*(Y-X) if mask is None else X+lam*mask[:,None]*(Y-X)
    return X
sm=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def axis_radial(X,P,Q):
    """nearest point on the segment P-Q and the position along it"""
    d=Q-P; t=((X-P)@d)/(d@d); C=P+np.clip(t,0,1)[:,None]*d; return t,C
def noise(X,f,seed):
    r=np.random.default_rng(seed); o=0
    for k in range(5): d=r.normal(size=3); d/=np.linalg.norm(d); o=o+np.sin(X@d*f*(1+.5*k)+r.uniform(0,6.3))/(1+.5*k)
    return o/2.6
def dress(V,kind='modern',hair='short',seed=0,robe=1.0,shoes=None):
    """returns verts, tris, region per tri (1 legs, 2 top, 3 skin, 4 hair, 5 shoes, 6 robe), weights"""
    shoes=kind=='modern' if shoes is None else shoes
    J=joints(V); jj=lambda b:J[ORD.index(b)]; H=V[:13380,1].max()-V[:13380,1].min(); u=H/1.70; parts=[]
    fb=F[G=='body']; ft=F[G=='helper-tights']; Tb,Tt=tri(fb),tri(ft); N=normals(V,Tb); Nt=normals(V,Tt); g0=V[:13380,1].min()
    leg=[('LeftUpLeg','LeftLeg','LeftFoot'),('RightUpLeg','RightLeg','RightFoot')]; arm=[('LeftArm','LeftForeArm','LeftHand'),('RightArm','RightForeArm','RightHand')]
    armw=sum(Wm[:,ORD.index(b)] for b in ('LeftArm','LeftForeArm','LeftHand','RightArm','RightForeArm','RightHand','LThumb','RThumb','LeftFingerBase','RightFingerBase','LeftHandFinger1','RightHandFinger1'))
    legw=sum(Wm[:,ORD.index(b)] for b in ('LeftUpLeg','LeftLeg','LeftFoot','RightUpLeg','RightLeg','RightFoot','LeftToeBase','RightToeBase'))
    handw=sum(Wm[:,ORD.index(b)] for b in ORD if 'Hand' in b or 'Finger' in b or 'Thumb' in b); headw=sum(Wm[:,ORD.index(b)] for b in ('Head','Neck1','Neck'))
    footw=sum(Wm[:,ORD.index(b)] for b in ORD if 'Foot' in b or 'Toe' in b); hip=jj('LeftUpLeg')[1]
    def add(X,T,R,W): 
        k=np.unique(T); m=np.full(len(X),-1); m[k]=np.arange(len(k)); parts.append((X[k],m[T],np.full(len(T),R),W[k]))
    # --- trousers
    if kind=='modern':
        X=V+Nt*.008*u; low=(V[:,1]<hip+.10*u)&(armw<.4)
        for s,(a,b,c) in zip((1,-1),leg):
            A,B,C=jj(a),jj(b),jj(c); ank=C+(C-B)/np.linalg.norm(C-B)*.055*u; side=low&(V[:,0]*s>0)
            for P,Q,r0,r1 in ((A,B,.0,.071),(B,ank,.071,.083)):
                t,c0=axis_radial(X,P,Q); m=side&(t>0)&(t<=1.35) if P is B else side&(t>.25)&(t<=1); d=X-c0; r=np.linalg.norm(d,axis=1); want=(r0+(r1-r0)*np.clip(t,0,1))*u*(1+.05*noise(V/u,38,seed+3)); k=sm(.25,.7,t) if P is A else 1.0
                nr=np.maximum(r,want); nr=r+(nr-r)*k; X[m]=(c0+d/np.maximum(r,1e-6)[:,None]*nr[:,None])[m]
        X=X+Nt*(.0035*u*noise(V/u,52,seed+4))[:,None]*(low)[:,None]
        hy=g0+.040*u; T=Tt[(low[Tt].all(1))&(V[Tt][:,:,1].max(1)>hy)]; X=smooth_mesh(X,T,4,.5); X[:,1]=np.where(low,np.maximum(X[:,1],hy),X[:,1]); add(X,T,1,Wm)
    # --- top
    hem=hip+(-.055*u if kind=='modern' else -.02*u); X=V.copy(); ax=np.stack([np.zeros(len(V)),V[:,1],np.interp(V[:,1],[hip,jj('Spine')[1],jj('Neck')[1]],[jj('LeftUpLeg')[2]-.012*u,jj('Spine')[2]+.015*u,jj('Neck')[2]+.01*u])],1)
    d=(V-ax); a=np.arctan2(d[:,0],d[:,2]); r=np.linalg.norm(d,axis=1); ch=(armw<.35)&(V[:,1]>hem-.03*u)
    rx,rz=(.176*u,.138*u) if kind=='modern' else (.165*u,.128*u); wid=np.linalg.norm(J[ORD.index('LeftArm')]-J[ORD.index('RightArm')])/(.36*u); rx*=wid; want=1/np.sqrt((np.sin(a)/rx)**2+(np.cos(a)/rz)**2); ky=1-sm(jj('Spine1')[1]+.02*u,jj('LeftArm')[1]-.01*u,V[:,1])
    nr=np.maximum(r+.016*u,r+(want-r)*ky*(want>r)); nr=nr*(1+.022*noise(V/u*[1,1.6,1],30,seed)*ky); X[ch]=(ax+d/np.maximum(r,1e-6)[:,None]*nr[:,None])[ch]
    up=~ch; X[up]=(V+Nt*.013*u)[up]
    for s,(p,q,w) in zip((1,-1),arm):
        A,B,C=jj(p),jj(q),jj(w); m0=(armw>.35)&(V[:,0]*s>0)
        for P,Q,r0,r1 in ((A,B,.060,.054),(B,C,.054,.044)):
            t,c0=axis_radial(V,P,Q); m=m0&((t>=0)&(t<=1.0) if P is A else t>0); d=V-c0; r=np.linalg.norm(d,axis=1); want=(r0+(r1-r0)*np.clip(t,0,1))*u*(1+.07*noise(V/u,46,seed+1)); k=sm(.05,.4,t) if P is A else 1; nr=np.maximum(r+.010*u,want); nr=(r+.013*u)+(nr-(r+.013*u))*k; X[m]=(c0+d/np.maximum(r,1e-6)[:,None]*nr[:,None])[m]
    T=Tt[((V[Tt][:,:,1].max(1)>hem)&(armw[Tt].min(1)<=.5))|(armw[Tt].min(1)>.5)]; X=smooth_mesh(X,T,5,.5); X[:,1]=np.where(armw<.35,np.maximum(X[:,1],hem),X[:,1]); add(X,T,2,Wm)
    if kind=='modern':                                  # a hood folded down behind the neck
        n=jj('Neck'); c=np.array([0,n[1]-.022*u,n[2]+.018*u]); na,nb_=28,12; P=[];Wt=[]
        for i in range(na):
            th=2*math.pi*i/na; back=.5-.5*math.cos(th); R=(.070+.012*back)*u; r1=(.012+.028*back**1.4)*u; cc=c+np.array([math.sin(th)*R*1.12,-.062*u+.074*u*back**.8,math.cos(th)*R*1.02-.026*u*back]); o=np.array([math.sin(th),0,math.cos(th)])
            for k in range(nb_): f=2*math.pi*k/nb_; P.append(cc+o*r1*math.cos(f)*(1-.38*back)+np.array([0,1,0])*r1*math.sin(f)*(1+.75*back if math.sin(f)<0 else 1.0)+o*back*.012*u*max(0,-math.sin(f))); w=np.zeros(len(ORD)); w[ORD.index('Spine1')]=1-.35*(math.sin(f)>0); w[ORD.index('Neck')]=.35*(math.sin(f)>0); Wt.append(w)
        T=np.array([[i*nb_+k,((i+1)%na)*nb_+k,((i+1)%na)*nb_+(k+1)%nb_] for i in range(na) for k in range(nb_)]+[[i*nb_+k,((i+1)%na)*nb_+(k+1)%nb_,i*nb_+(k+1)%nb_] for i in range(na) for k in range(nb_)]); add(np.array(P),T,2,np.array(Wt))
    # --- robe / skirt
    if kind=='robe':                                    # the skirt itself is draped around the legs in every pose (see drape)
        T=Tb[(legw[Tb].min(1)>.5)&(V[Tb][:,:,1].max(1)<hip-.05*u)]; add(V+N*.004,T,1,Wm)
    # --- feet
    if shoes:                                            # shoes: the hull around each foot, plus a sole
        from scipy.spatial import ConvexHull
        for s_,(a_,t_) in zip((1,-1),(('LeftFoot','LeftToeBase'),('RightFoot','RightToeBase'))):
            q=np.where((np.arange(len(V))<13380)&(footw>.3)&(V[:,0]*s_>0)&(V[:,1]<g0+.100*u))[0]; Q=V[q].copy(); fc=Q.mean(0); Q[:,0]=fc[0]+(Q[:,0]-fc[0])*1.0; Q=Q+N[q]*.004*u; zt=Q[:,2].max(); zh=Q[:,2].min(); f=(Q[:,2]-zh)/(zt-zh); Q[:,1]=np.minimum(Q[:,1],g0+(.100-.058*sm(.30,.78,f)-.010*sm(.85,1,f))*u); Q[:,1]=np.maximum(Q[:,1],g0-.004*u)
            Z=[Q]; low=Q[Q[:,1]<g0+.03*u].copy(); low[:,1]=g0-.020*u+.010*u*sm(.80,1.0,(low[:,2]-zh)/(zt-zh)); low[:,2]=zh+(low[:,2]-zh)*1.02-.004*u; Z.append(low); Q=np.concatenate(Z); w=np.concatenate([Wm[q],Wm[q][(np.maximum(V[q,1],g0)<1e9)][:0],Wm[q][Z[0][:,1]<g0+.03*u]])
            # hull in slices along the foot, so the instep keeps its curve
            for lo,hi in ((-.01,.42),(.30,.72),(.58,1.05)):
                f=(Q[:,2]-zh)/(zt-zh); k=np.where((f>=lo)&(f<=hi))[0]; h=ConvexHull(Q[k]); t=h.simplices; nn=np.cross(Q[k][t[:,1]]-Q[k][t[:,0]],Q[k][t[:,2]]-Q[k][t[:,0]]); fl=(nn*h.equations[:,:3]).sum(1)<0; t=t.copy(); t[fl]=t[fl][:,::-1]; add(Q[k],t,5,w[k])
    else:
        T=Tb[(V[Tb][:,:,1].max(1)<g0+.10*u)&(footw[Tb].min(1)>.3)]; X=smooth_mesh(V.copy(),T,8,.5); X=X+normals(X,T)*.006*u; add(X,T,5,Wm)
    # --- hands, head
    add(V,Tb[handw[Tb].min(1)>.01],3,Wm); T=Tb[(headw[Tb].min(1)>.25)&(V[Tb][:,:,1].min(1)>jj('Neck')[1]-.03*u)]; add(V,T,3,Wm); k=np.unique(F[np.isin(G,['helper-l-eye','helper-r-eye'])]); add(V,tri(F[np.isin(G,['helper-l-eye','helper-r-eye'])]),3,Wm)
    # --- hair
    hj=jj('Head'); top=V[:13380,1].max(); y=(V[:,1]-hj[1])/(top-hj[1]); z=V[:,2]-hj[2]; front=V[(headw>.9)&(np.arange(len(V))<13380),2].max()-hj[2]; line=np.interp(z/front,[-1.2,-.35,.05,.38,.50,.72,.95],[.02,.05,.30,.42,.62,.80,.93]); k=sm(-.02,.16,y-line)*(headw>.95); L=(.009+.017*sm(.45,.95,y)+.006*sm(-.2,-.8,z/front)*sm(.1,.5,y))*u*(1 if hair=='short' else .7)
    X=V+N*(k*L*(1+.42*noise(V/u,120,seed+7)))[:,None]; X[:,1]+=k*sm(.75,1.0,y)*.006*u; T=Tb[(k[Tb].max(1)>.04)&(np.array(Tb)<13380).all(1)]; add(X+N*.0015*u,T,4,Wm)
    if hair=='long':
        T=tri(F[G=='helper-hair']); chin=hj[1]-.02*u; T=T[~((V[T][:,:,2].min(1)>hj[2]+.45*front)&(V[T][:,:,1].max(1)>chin)&(V[T][:,:,1].min(1)<hj[1]+.72*(top-hj[1])))]; T=T[~((np.abs(V[T][:,:,0]).min(1)<.085*u)&(V[T][:,:,2].min(1)>hj[2]+.35*front)&(V[T][:,:,1].max(1)<chin+.05*u))]; X=V+normals(V,T)*.012*u; cut=jj('Spine1')[1]+.06*u; X[:,1]=np.where(X[:,1]<hj[1],hj[1]-(hj[1]-X[:,1])*min(1,(hj[1]-cut)/(hj[1]-V[np.unique(T),1].min())),X[:,1]); W=Wm.copy(); add(X,T,4,W); add(X-normals(V,T)*.02*u,T[:,::-1],4,W)
    n=0; XX=[];TT=[];RR=[];WW=[]
    for X,T,R,W in parts: XX.append(X);TT.append(T+n);RR.append(R);WW.append(W); n+=len(X)
    X=np.concatenate(XX);T=np.concatenate(TT);R=np.concatenate(RR);W=np.concatenate(WW); W=W/np.maximum(1e-6,W.sum(1,keepdims=True)); ix=np.argsort(-W,1)[:,:4]; w4=np.take_along_axis(W,ix,1); w4/=w4.sum(1,keepdims=True); X[:,1]-=g0; J=J.copy(); J[:,1]-=g0
    return dict(X=X.astype(np.float32),T=T.astype(np.int32),R=R.astype(np.uint8),I=ix.astype(np.uint8),W=w4.astype(np.float32),J=J.astype(np.float32),H=np.float32(X[:,1].max()),robe=np.float32(robe if kind=='robe' else 0),u=np.float32(u))
if __name__=='__main__':
    P={'you':dress(body(.62,muscle=0,weight=-.25)),'man':dress(body(1,weight=-.2,muscle=.3),'robe','long',1,.80),'woman':dress(body(0,weight=-.1),'robe','long',2,1.05),'ice':dress(body(1,old=.35,weight=-.2,muscle=.2),'robe','long',5,.62,shoes=True),'elder':dress(body(.9,old=1,weight=-.4),'robe','long',3,1.10),'child':dress(body(.5,child=1),'robe','short',4,.9),'mman':dress(body(1,weight=-.1,muscle=.15),'modern','short',6),'mwoman':dress(body(0,weight=-.2),'modern','long',7)}
    o={'par':np.array(PAR),'names':np.array(ORD)}
    for n,d in P.items(): print(n,len(d['X']),len(d['T']),float(d['H'])); o.update({f'{n}_{k}':v for k,v in d.items()})
    B=body(.8,muscle=.1,weight=-.25); Tb=tri(F[G=='body']); g0=B[:13380,1].min(); X=B[:13380]-[0,g0,0]; J=joints(B)-[0,g0,0]; ix4=np.argsort(-Wm[:13380],1)[:,:4]; w4=np.take_along_axis(Wm[:13380],ix4,1); w4/=w4.sum(1,keepdims=True)
    o.update(bare_X=X.astype(np.float32),bare_T=Tb.astype(np.int32),bare_R=np.full(len(Tb),3,np.uint8),bare_I=ix4.astype(np.uint8),bare_W=w4.astype(np.float32),bare_J=J.astype(np.float32),bare_H=np.float32(X[:,1].max()),bare_robe=np.float32(0),bare_u=np.float32(X[:,1].max()/1.7))
    np.savez_compressed('people.npz',**o)
    im=[]; import cv2; C=np.array([0,.45,1.0,.75,.25,.3,1.0])
    for n,d in list(P.items())[:5]:
        for yaw in (0,1.57,2.4): I,O=show(d['X'].astype(float),d['T'],d['R'],yaw,560,360,2); s=np.clip(.35+.65*(O@np.array([.4,.5,.7])),0,1)*(I>0)*C[I]; im.append(cv2.resize((s*255).astype(np.uint8),(360,560),interpolation=cv2.INTER_AREA)[:, 40:320])
    cv2.imwrite('dress.png',np.vstack([np.hstack(im[:8]),np.hstack(im[8:]+[im[0]*0])]))
