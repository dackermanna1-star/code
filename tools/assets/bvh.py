import numpy as np, re
def qmul(a,b):
    w1,x1,y1,z1=np.moveaxis(a,-1,0); w2,x2,y2,z2=np.moveaxis(b,-1,0)
    return np.stack([w1*w2-x1*x2-y1*y2-z1*z2,w1*x2+x1*w2+y1*z2-z1*y2,w1*y2-x1*z2+y1*w2+z1*x2,w1*z2+x1*y2-y1*x2+z1*w2],-1)
def qinv(a): return a*np.array([1,-1,-1,-1.])
def qrot(q,v):
    v=np.broadcast_to(v,q.shape[:-1]+(3,)); u=q[...,1:]; t=2*np.cross(u,v); return v+q[...,:1]*t+np.cross(u,t)
def qaxis(ax,ang):
    ang=np.asarray(ang,float); s=np.sin(ang/2); r=np.zeros(ang.shape+(4,)); r[...,0]=np.cos(ang/2); r[...,1+ax]=s; return r
def qbetween(a,b):
    a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); w=1+a@b
    if w<1e-6: return np.array([0,0,0,1.])
    q=np.r_[w,np.cross(a,b)]; return q/np.linalg.norm(q)
def norm(q): return q/np.linalg.norm(q,axis=-1,keepdims=True)
class BVH:
    def __init__(s,path):
        t=open(path).read(); i=t.index('MOTION'); s.names=[];s.par=[];s.off=[];s.ch=[];st=[]
        for l in t[:i].split('\n'):
            p=l.split()
            if not p: continue
            if p[0] in('ROOT','JOINT'): s.names.append(p[1]); s.par.append(st[-1] if st else -1); s.ch.append([]); s.off.append(None); cur=len(s.names)-1
            elif p[0]=='End': cur=-2
            elif p[0]=='{': st.append(cur)
            elif p[0]=='}': st.pop()
            elif p[0]=='OFFSET' and cur>=0: s.off[cur]=[float(x) for x in p[1:4]]
            elif p[0]=='CHANNELS': s.ch[cur]=p[2:]
        m=t[i:].split('\n',3); s.n=int(m[1].split(':')[1]); s.dt=float(m[2].split(':')[1])
        d=np.array(m[3].split(),dtype=np.float64); w=sum(map(len,s.ch)); d=d[:len(d)//w*w].reshape(-1,w); s.n=len(d); s.off=np.array(s.off)
        s.d=d
    def world(s,sl=slice(None)):
        d=s.d[sl]; N=len(d); J=len(s.names); R=np.zeros((N,J,4)); P=np.zeros((N,J,3)); c=0
        for j in range(J):
            q=np.tile([1.,0,0,0],(N,1)); pos=np.tile(s.off[j],(N,1))
            for ch in s.ch[j]:
                v=d[:,c]; c+=1; a='XYZ'.index(ch[0])
                if 'pos' in ch.lower(): pos[:,a]=v if s.par[j]<0 else pos[:,a]*0+v
                else: q=qmul(q,qaxis(a,np.radians(v)))
            p=s.par[j]
            if p<0: R[:,j]=q; P[:,j]=pos
            else: R[:,j]=qmul(R[:,p],q); P[:,j]=P[:,p]+qrot(R[:,p],pos)
        return R,P
