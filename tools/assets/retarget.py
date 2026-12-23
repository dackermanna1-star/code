import sys,os,json,glob; sys.path.insert(0,'py')
from bvh import *
import functools
# canonical 22 bones
CB=['hips','spine','spine1','chest','neck','head','lclav','larm','lfore','lhand','rclav','rarm','rfore','rhand','lthigh','lcalf','lfoot','ltoe','rthigh','rcalf','rfoot','rtoe']
PAR=[-1,0,1,2,3,4,3,6,7,8,3,10,11,12,0,14,15,16,0,18,19,20]
MAP={
'100':dict(hips='Hips',spine='Chest',spine1='Chest2',chest='Chest4',neck='Neck',head='Head',lclav='LeftCollar',larm='LeftShoulder',lfore='LeftElbow',lhand='LeftWrist',rclav='RightCollar',rarm='RightShoulder',rfore='RightElbow',rhand='RightWrist',lthigh='LeftHip',lcalf='LeftKnee',lfoot='LeftAnkle',ltoe='LeftToe',rthigh='RightHip',rcalf='RightKnee',rfoot='RightAnkle',rtoe='RightToe'),
'cmu':dict(hips='Hips',spine='LowerBack',spine1='Spine',chest='Spine1',neck='Neck1',head='Head',lclav='LeftShoulder',larm='LeftArm',lfore='LeftForeArm',lhand='LeftHand',rclav='RightShoulder',rarm='RightArm',rfore='RightForeArm',rhand='RightHand',lthigh='LeftUpLeg',lcalf='LeftLeg',lfoot='LeftFoot',ltoe='LeftToeBase',rthigh='RightUpLeg',rcalf='RightLeg',rfoot='RightFoot',rtoe='RightToeBase'),
'accad':dict(hips='Hips',spine='ToSpine',spine1='Spine',chest='Spine1',neck='Neck',head='Head',lclav='LeftShoulder',larm='LeftArm',lfore='LeftForeArm',lhand='LeftHand',rclav='RightShoulder',rarm='RightArm',rfore='RightForeArm',rhand='RightHand',lthigh='LeftUpLeg',lcalf='LeftLeg',lfoot='LeftFoot',ltoe='LeftToeBase',rthigh='RightUpLeg',rcalf='RightLeg',rfoot='RightFoot',rtoe='RightToeBase')}
TDIR={'larm':(1,0,0),'lfore':(1,0,0),'rarm':(-1,0,0),'rfore':(-1,0,0),'lthigh':(0,-1,0),'lcalf':(0,-1,0),'rthigh':(0,-1,0),'rcalf':(0,-1,0)}
CH={'larm':'lfore','lfore':'lhand','rarm':'rfore','rfore':'rhand','lthigh':'lcalf','lcalf':'lfoot','rthigh':'rcalf','rcalf':'rfoot'}
def basis(x,y):  # quats from x(left) and approx y(up): N,3
    x=x/np.linalg.norm(x,axis=-1,keepdims=True); z=np.cross(x,y); z/=np.linalg.norm(z,axis=-1,keepdims=True); y=np.cross(z,x)
    M=np.stack([x,y,z],-1); return m2q(M)
def m2q(M):
    from scipy.spatial.transform import Rotation as Ro
    s=M.shape[:-2]; q=Ro.from_matrix(M.reshape(-1,3,3)).as_quat(); return q[:,[3,0,1,2]].reshape(s+(4,))
def avgq(q):
    A=np.einsum('ni,nj->ij',q,q); w,v=np.linalg.eigh(A); return v[:,-1]
def posG(P,ix):
    p=lambda n:P[:,ix[n]]
    N=len(P); G={}
    hl=p('lthigh')-p('rthigh'); G['hips']=basis(hl,p('chest')-p('hips'))
    G['chest']=basis(p('larm')-p('rarm'),p('neck')-p('chest'))
    from numpy import sum as S
    def slerp(a,b,t):
        d=(a*b).sum(-1,keepdims=True); b=np.where(d<0,-b,b); q=a*(1-t)+b*t; return norm(q)
    G['spine']=slerp(G['hips'],G['chest'],.33); G['spine1']=slerp(G['hips'],G['chest'],.66); G['neck']=G['chest']; G['head']=G['chest']
    for s in 'lr':
        G[s+'clav']=G['chest']
        a=p(s+'fore')-p(s+'arm'); b=p(s+'hand')-p(s+'fore'); sg=1 if s=='l' else -1
        ax=np.cross(a,b) # elbow hinge ; canonical T: arm +-x, hinge: flex brings forearm forward(+z): x cross z = -y for left ; (-x) x z = +y for right
        up=-ax*sg
        for n,v in((s+'arm',a),(s+'fore',b)): G[n]=basis(v*sg,up)
        G[s+'hand']=G[s+'fore']
        t=p(s+'calf')-p(s+'thigh'); c=p(s+'foot')-p(s+'calf'); hx=np.cross(c,t) # knee bend back: hinge = left axis(+x)? t=(0,-1,.1) c=(0,-1,-.1)
        for n,v in((s+'thigh',t),(s+'calf',c)):
            y=-v/np.linalg.norm(v,axis=-1,keepdims=True); x=np.cross(y,np.cross(hx,y)); x/=np.linalg.norm(x,axis=-1,keepdims=True)+1e-9; x*=np.sign((x*hl).sum(-1,keepdims=True)); G[n]=m2q(np.stack([x,y,np.cross(x,y)],-1))
        f=p(s+'toe')-p(s+'foot'); f=f*[1,0,1]; f/=np.linalg.norm(f,axis=-1,keepdims=True); y=np.tile([0,1.,0],(N,1)); G[s+'foot']=m2q(np.stack([np.cross(y,f),y,f],-1)); G[s+'toe']=G[s+'foot']
    return np.stack([G[b] for b in CB],1)
@functools.lru_cache(None)
def accadC(who):
    b=BVH(f'dl/accad/{who}/{who}_A1_Stand.bvh'); R,P=b.world(); ix={k:b.names.index(v) for k,v in MAP['accad'].items()}
    G=posG(P,ix); Rr=R[:,[ix[c] for c in CB]]; C=[]
    for j in range(22): C.append(avgq(qmul(qinv(Rr[:,j]),G[:,j])))
    return np.array(C)
def load(path,kind,fps=30):
    b=BVH('dl/'+path); st=max(1,int(round(1/b.dt/fps))); R,P=b.world(slice(0,None,st)); ix={k:b.names.index(v) for k,v in MAP[kind].items()}
    Rr=R[:,[ix[c] for c in CB]]
    if kind=='accad':
        C=accadC(path.split('/')[1]); G=qmul(Rr,C[None])
    else:
        # zero-pose rest
        off=b.off; w=np.zeros_like(off)
        for j in range(len(b.names)):
            if b.par[j]>=0: w[j]=w[b.par[j]]+off[j]
        A=np.tile([1.,0,0,0],(22,1))
        for i,c in enumerate(CB):
            if c in TDIR: d=w[ix[CH[c]]]-w[ix[c]]; A[i]=qbetween(np.array(TDIR[c],float),d)
            if c in('lfoot','rfoot'): A[i]=qbetween(np.array([0,0,1.]),(w[ix[c[0]+'toe']]-w[ix[c]])*[1,0,1])
        G=qmul(Rr,A[None])
        if kind=='100': pass
    hipw=P[:,ix['hips']].copy()
    leg=np.linalg.norm(b.off[ix['lcalf']])+np.linalg.norm(b.off[ix['lfoot']])
    # use thigh joint midpoint as pelvis reference
    hipc=(P[:,ix['lthigh']]+P[:,ix['rthigh']])/2
    fl=min(P[:,ix['ltoe'],1].min(),P[:,ix['rtoe'],1].min()) if False else np.percentile(np.minimum(P[:,ix['ltoe'],1],P[:,ix['rtoe'],1]),2)
    hipc[:,1]-=fl
    return dict(G=norm(G),hip=hipc/leg,n=len(G),P=P,ix=ix,leg=leg)
def fk(G,hip,off,leg):
    N=len(G); P=np.zeros((N,22,3)); P[:,0]=hip*leg-qrot(G[:,0],(off[14]+off[18])/2)
    for j in range(1,22): P[:,j]=P[:,PAR[j]]+qrot(G[:,PAR[j]],off[j])
    return P
# reference skeleton: T-pose offsets derived from avatar bind
def refskel(name):
    d=np.load(f'chars/{name}.npz',allow_pickle=True); J=d['J']; A=bindA(J); par=d['par']; off=np.zeros((22,3))
    for j in range(1,22): off[j]=qrot(qinv(A[PAR[j]]),J[j]-J[PAR[j]])
    return off,A,J
def bindA(J): # J ordered like CB in chars.py (22 first identical order)
    A=np.tile([1.,0,0,0],(len(J),1)); ix={c:i for i,c in enumerate(CB)}
    for s,sg,fb in(('l',1,25),('r',-1,40)):
        a=J[ix[s+'fore']]-J[ix[s+'arm']]; f=J[ix[s+'hand']]-J[ix[s+'fore']]
        A[ix[s+'arm']]=qbetween(np.array([sg,0,0.]),a); A[ix[s+'fore']]=qmul(qbetween(a,f),A[ix[s+'arm']])
        mid=J[fb+6]-J[ix[s+'hand']]; spread=J[fb+3]-J[fb+12] # index - pinky
        x=mid/np.linalg.norm(mid)*sg; z=spread-(spread@x)*x; z/=np.linalg.norm(z); y=np.cross(z,x)
        A[ix[s+'hand']]=m2q(np.stack([x,y,z],-1)[None])[0]
        th=J[ix[s+'calf']]-J[ix[s+'thigh']]; ca=J[ix[s+'foot']]-J[ix[s+'calf']]
        A[ix[s+'thigh']]=qbetween(np.array([0,-1.,0]),th); A[ix[s+'calf']]=qbetween(np.array([0,-1.,0]),ca)
        ft=(J[ix[s+'toe']]-J[ix[s+'foot']])*[1,0,1]; A[ix[s+'foot']]=qbetween(np.array([0,0,1.]),ft); A[ix[s+'toe']]=A[ix[s+'foot']]
        for k in range(fb,fb+15): # finger bones inherit hand alignment (axes = hand axes)
            A[k]=A[ix[s+'hand']]
    return A
