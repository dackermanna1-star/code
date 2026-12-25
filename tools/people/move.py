"""Recorded movement on our people, plus built poses (seated, kneeling ...)."""
from core import *; import re
D=np.load('people.npz'); NM=[str(x) for x in D['names']]; PAR=D['par']; ix={n:i for i,n in enumerate(NM)}
SRC={'Hips':'root','LHipJoint':'lhipjoint','LeftUpLeg':'lfemur','LeftLeg':'ltibia','LeftFoot':'lfoot','LeftToeBase':'ltoes','RHipJoint':'rhipjoint','RightUpLeg':'rfemur','RightLeg':'rtibia','RightFoot':'rfoot','RightToeBase':'rtoes','LowerBack':'lowerback','Spine':'upperback','Spine1':'thorax','Neck':'lowerneck','Neck1':'upperneck','Head':'head','LeftShoulder':'lclavicle','LeftArm':'lhumerus','LeftForeArm':'lradius','LeftHand':'lwrist','RightShoulder':'rclavicle','RightArm':'rhumerus','RightForeArm':'rradius','RightHand':'rwrist'}
KID={'LeftUpLeg':'LeftLeg','LeftLeg':'LeftFoot','RightUpLeg':'RightLeg','RightLeg':'RightFoot','LeftArm':'LeftForeArm','LeftForeArm':'LeftHand','RightArm':'RightForeArm','RightForeArm':'RightHand'}
def between(a,b):
    a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); v=np.cross(a,b); c=a@b; K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+K+K@K/(1+c+1e-9)
def q2m(q):
    x,y,z,w=np.moveaxis(q/np.linalg.norm(q,axis=-1,keepdims=True),-1,0); return np.stack([np.stack([1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],-1),np.stack([2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],-1),np.stack([2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)],-1)],-2)
def rx(a): c,s=math.cos(a),math.sin(a); return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def ry(a): c,s=math.cos(a),math.sin(a); return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def rz(a): c,s=math.cos(a),math.sin(a); return np.array([[c,-s,0],[s,c,0],[0,0,1]])
def read_glb(p,fps=30):
    b=open(p,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[28+n:]
    def acc(k):
        a=j['accessors'][k]; v=j['bufferViews'][a['bufferView']]; c={'SCALAR':1,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]; assert a['componentType']==5126; return np.frombuffer(B,np.float32,a['count']*c,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,c)
    N=j['nodes']; par=[-1]*len(N)
    for i,x in enumerate(N):
        for k in x.get('children') or []: par[k]=i
    A=j['animations'][0]; T=max(acc(s['input'])[-1,0] for s in A['samplers']); t=np.arange(0,T,1/fps); R=np.tile(np.eye(3),(len(t),len(N),1,1)); root=np.zeros((len(t),3))
    for c in A['channels']:
        s=A['samplers'][c['sampler']]; ti=acc(s['input'])[:,0]; v=acc(s['output']); k=c['target']['node']
        if c['target']['path']=='rotation':
            v=v.copy(); 
            for f in range(1,len(v)):
                if v[f]@v[f-1]<0: v[f]*=-1
            R[:,k]=q2m(np.stack([np.interp(t,ti,v[:,d]) for d in range(4)],1))
        elif c['target']['path']=='translation' and N[k]['name']=='root': root=np.stack([np.interp(t,ti,v[:,d]) for d in range(3)],1)
    G=R.copy(); order=[]
    def w(i): order.append(i); [w(k) for k in N[i].get('children') or []]
    [w(i) for i in range(len(N)) if par[i]<0]
    for i in order:
        if par[i]>=0: G[:,i]=G[:,par[i]]@R[:,i]
    off={x.get('name'):np.array(x.get('translation',[0,0,0]),float) for x in N}; return {x['name']:G[:,i] for i,x in enumerate(N) if 'name' in x},root,off,t
def retarget(p,who='you'):
    """-> (frames, bones, 3,3) world rotations relative to the rest pose, and the hips path scaled to our body"""
    G,root,off,t=read_glb(p); J=D[who+'_J']; R=np.zeros((len(t),len(NM),3,3))
    CH={'LeftUpLeg':'ltibia','LeftLeg':'lfoot','RightUpLeg':'rtibia','RightLeg':'rfoot','LeftArm':'lradius','LeftForeArm':'lwrist','RightArm':'rradius','RightForeArm':'rwrist'}; A={}
    for n in NM:
        if n in CH: A[n]=between(J[ix[KID[n]]]-J[ix[n]],off[CH[n]])
        elif n in ('LeftHand','RightHand'): A[n]=A[NM[PAR[ix[n]]]]
        else: A[n]=np.eye(3)
        R[:,ix[n]]=G[SRC[n]]@A[n] if n in SRC else R[:,PAR[ix[n]]]
    # the recorded skeletons stand with knees bent about 15 degrees too much: straighten them, keep the feet as they are
    for u_,l_ in (('LeftUpLeg','LeftLeg'),('RightUpLeg','RightLeg')):
        f_=u_.replace('UpLeg','Foot'); du=J[ix[l_]]-J[ix[u_]]; dl=J[ix[f_]]-J[ix[l_]]; du=du/np.linalg.norm(du); dl=dl/np.linalg.norm(dl)
        for f in range(len(t)):
            p=R[f,ix[u_]]@du; q=R[f,ix[l_]]@dl; c=np.cross(p,q); n=np.linalg.norm(c); fl=math.atan2(n,p@q); de=min(fl*.92,math.radians(17)*(1-math.exp(-fl/math.radians(12))))
            if n<1e-4: continue
            k=c/n; K=np.array([[0,-k[2],k[1]],[k[2],0,-k[0]],[-k[1],k[0],0]]); ro=lambda a:np.eye(3)+math.sin(a)*K+(1-math.cos(a))*K@K
            R[f,ix[u_]]=ro(de*.5)@R[f,ix[u_]]; R[f,ix[l_]]=ro(-de*.5)@R[f,ix[l_]]
    lt=np.linalg.norm(off['ltibia'])+np.linalg.norm(off['lfoot']); lm=np.linalg.norm(J[ix['LeftLeg']]-J[ix['LeftUpLeg']])+np.linalg.norm(J[ix['LeftFoot']]-J[ix['LeftLeg']]); return R,root*lm/lt
def fk(R,who,root=None):
    J=D[who+'_J']; P=np.zeros((len(NM),3)); P[0]=J[0] if root is None else root
    for i in range(1,len(NM)): P[i]=P[PAR[i]]+R[PAR[i]]@(J[i]-J[PAR[i]])
    return P
NT_,NA_=20,36
def _seg(P,L,t):
    """point and direction at distance t*total along a polyline"""
    d=[np.linalg.norm(P[k+1]-P[k]) for k in range(len(P)-1)]; x=t*L; k=0
    while k<len(d)-1 and x>d[k]: x-=d[k]; k+=1
    u=(P[k+1]-P[k])/d[k]; return P[k]+u*x,u
def drape(R,P,who):
    """a skirt draped around both legs: rings along the legs, each the soft hull of two circles"""
    u=float(D[who+'_u']); rb=float(D[who+'_robe']); L=[np.array([P[ix[a]],P[ix[b]],P[ix[c]]]) for a,b,c in (('LeftUpLeg','LeftLeg','LeftFoot'),('RightUpLeg','RightLeg','RightFoot'))]; tot=.80*u*rb*.5/.5; full=np.linalg.norm(L[0][1]-L[0][0])+np.linalg.norm(L[0][2]-L[0][1]); up=R[0]@np.array([0,1.,0]); side=R[0]@np.array([1.,0,0]); th=np.arange(NA_)/NA_*2*math.pi; V=[]
    dp=None
    for i in range(NT_):
        t=i/(NT_-1); s=min(1.0,t*rb*.93); c0,d0=_seg(L[0],full,s); c1,d1=_seg(L[1],full,s); d=d0+d1; d/=np.linalg.norm(d)+1e-9; d=d if dp is None else dp*.55+d*.45; d/=np.linalg.norm(d); dp=d
        lift=(1-min(1,t/.16))*.13*u; c0=c0+up*lift; c1=c1+up*lift; e1=side-d*(side@d); e1/=np.linalg.norm(e1); e2=np.cross(d,e1); r=(.100+.030*math.sin(min(1,t/.3)*math.pi/2)+.022*t)*u; q=np.outer(np.cos(th),e1)+np.outer(np.sin(th),e2); a=(q@(c0-c1))/(.05*u); w=1/(1+np.exp(-np.clip(a,-30,30)))[:,None]; f=1+.055*np.sin(th*7+t*1.5)*t
        zs=np.where(np.sin(th)*np.sign(e2@(R[0]@np.array([0,0,1.])))<0,1.12,1.0); V.append(c0*w+c1*(1-w)+q*(r*f*(zs if t<.4 else 1))[:,None])
    V=np.concatenate(V); return V
DT=np.array([[i*NA_+k,(i+1)*NA_+(k+1)%NA_,(i+1)*NA_+k] for i in range(NT_-1) for k in range(NA_)]+[[i*NA_+k,i*NA_+(k+1)%NA_,(i+1)*NA_+(k+1)%NA_] for i in range(NT_-1) for k in range(NA_)])
MESH={}
def mesh(who):
    if who not in MESH:
        T=D[who+'_T'].astype(np.int64); R=D[who+'_R']; n=len(D[who+'_X'])
        if float(D[who+'_robe'])>0: T=np.concatenate([T,DT+n]); R=np.concatenate([R,np.full(len(DT),6,np.uint8)])
        MESH[who]=(T,R)
    return MESH[who]
def hands(R,curl=.55):
    """relaxed fingers"""
    R=R.copy()
    for s,(h,f,g,t) in zip((1,-1),(('LeftHand','LeftFingerBase','LeftHandFinger1','LThumb'),('RightHand','RightFingerBase','RightHandFinger1','RThumb'))):
        J=D['you_J']; a=J[ix[g]]-J[ix[h]]; a/=np.linalg.norm(a); up=np.array([0,0,1.]); n=np.cross(a,up); n/=np.linalg.norm(n); v=up-a*(up@a); v/=np.linalg.norm(v)      # curl about the axis that runs front to back across the palm
        def rot(ax,an): K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); return np.eye(3)+math.sin(an)*K+(1-math.cos(an))*K@K
        H=R[ix[h]]; R[ix[f]]=H@rot(v,-s*curl*.35); R[ix[g]]=H@rot(v,-s*curl*1.5); R[ix[t]]=H@rot(v,-s*curl*.5)@rot(a,s*.35)
    return R
def skin(R,who,root=None):
    J=D[who+'_J'].astype(float); X=D[who+'_X'].astype(float); I=D[who+'_I']; W=D[who+'_W']; P=fk(R,who,root); tr=P-np.einsum('bij,bj->bi',R,J); o=np.zeros_like(X)
    for k in range(4): b=I[:,k]; o+=W[:,k:k+1]*(np.einsum('nij,nj->ni',R[b],X)+tr[b])
    return np.concatenate([o,drape(R,P,who)]) if float(D[who+'_robe'])>0 else o
CL=np.array([0,.40,1.0,.80,.22,.25,.9])
def pic(X,who,yaw,h=300,w=200,H=None,col=True):
    X=X.copy(); X[:,1]-=X[:,1].min(); I,O=show(X,*mesh(who),yaw,h,w,2,scale=h*.88/(H or 1.75)); s=np.clip(.35+.65*(O@np.array([.4,.5,.7])),0,1)*(I>0)*CL[I]
    import cv2; return cv2.resize((s*255).astype(np.uint8),(w,h),interpolation=cv2.INTER_AREA)
