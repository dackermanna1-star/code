"""soft-particle and lens toolkit (numba) used by comp.py"""
import numpy as np, math, os, cv2
from numba import njit, prange
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(HERE)
def _noise3(n,cells,rs):
    g=rs.rand(cells,cells,cells); x=np.arange(n)/n*cells; i=x.astype(int); f=x-i; f=f*f*(3-2*f); j=(i+1)%cells
    a=g[i]*(1-f)[:,None,None]+g[j]*f[:,None,None]; a=a[:,i]*(1-f)[None,:,None]+a[:,j]*f[None,:,None]; return a[:,:,i]*(1-f)+a[:,:,j]*f
def puffs():
    """16 smoke puffs ray-marched once with light from six directions: channels = alpha,+x,-x,+y,-y,front,back"""
    p=ROOT+'/cache/puffs.npy'
    if os.path.exists(p): return np.load(p)
    n=112; out=[]; c=(np.arange(n)+.5)/n*2-1; Z,Y,X=np.meshgrid(c,c,c,indexing='ij'); r=np.sqrt(X*X+Y*Y+Z*Z)
    for s in range(16):
        rs=np.random.RandomState(s); f=sum(_noise3(n,k,rs)*a for k,a in((4,.5),(8,.27),(16,.15),(32,.08))); d=np.clip((f*1.55-.42-(r-.36)*1.35)*2.6,0,1)*np.clip((1-r)*5,0,1); k=9./n; T=lambda ax,rev:np.exp(-k*1.25*(np.flip(np.cumsum(np.flip(d,ax),ax),ax) if rev else np.cumsum(d,ax)))
        view=np.exp(-k*2.6*np.cumsum(d,0)); w=view*(1-np.exp(-k*2.6*d)); A=w.sum(0); ch=[A]+[(w*q).sum(0)/np.maximum(A,1e-4) for q in(T(2,True),T(2,False),T(1,False),T(1,True),T(0,False),T(0,True))]; out.append(np.stack(ch,-1))
    a=np.array(out,np.float32); np.save(p,a); return a
@njit(cache=True,fastmath=True)
def smoke(rgb,tr,depth,atlas,P,sun,L):
    """P rows: x,y,r,rot,z,alpha,id,cr,cg,cb,er,eg,eb,soft ; sorted far->near. L: light dir in camera space (x right,y up,z toward viewer)"""
    H,W=depth.shape; n=atlas.shape[1]
    for k in range(P.shape[0]):
        x,y,r,rot,z,al,idn,cr,cg,cb,er,eg,eb,soft=P[k]; x0=max(0,int(x-r)); x1=min(W-1,int(x+r)+1); y0=max(0,int(y-r)); y1=min(H-1,int(y+r)+1)
        if x1<=x0 or y1<=y0 or al<=.003: continue
        c=math.cos(rot); s=math.sin(rot); lx=L[0]*c+L[1]*s; ly=-L[0]*s+L[1]*c; lz=L[2]; wx=lx*lx; wy=ly*ly; wz=lz*lz; ix=1 if lx>0 else 2; iy=3 if ly>0 else 4; iz=5 if lz>0 else 6; m=int(idn)%atlas.shape[0]; inv=n*.5/r
        for j in range(y0,y1):
            for i in range(x0,x1):
                d=depth[j,i]
                if d<z-soft: continue
                u=(i-x); v=(y-j); a=(u*c+v*s)*inv+n*.5-.5; b=(-(-u*s+v*c))*inv+n*.5-.5
                if a<0 or b<0 or a>=n-1 or b>=n-1: continue
                ia=int(a); ib=int(b); fa=a-ia; fb=b-ib; w00=(1-fa)*(1-fb); w10=fa*(1-fb); w01=(1-fa)*fb; w11=fa*fb
                A=(atlas[m,ib,ia,0]*w00+atlas[m,ib,ia+1,0]*w10+atlas[m,ib+1,ia,0]*w01+atlas[m,ib+1,ia+1,0]*w11)*al
                if A<=.002: continue
                sf=(d-(z-soft))/(2*soft); 
                if sf<1: A*=max(0.,sf)
                li=0.
                for q,wq in((ix,wx),(iy,wy),(iz,wz)): li+=wq*(atlas[m,ib,ia,q]*w00+atlas[m,ib,ia+1,q]*w10+atlas[m,ib+1,ia,q]*w01+atlas[m,ib+1,ia+1,q]*w11)
                li=.52+li*.62
                t=1-A; core=atlas[m,ib,ia,0]
                rgb[j,i,0]=rgb[j,i,0]*t+A*(cr*(sun[0]*li+sun[3])+er*core*core); rgb[j,i,1]=rgb[j,i,1]*t+A*(cg*(sun[1]*li+sun[4])+eg*core*core*core); rgb[j,i,2]=rgb[j,i,2]*t+A*(cb*(sun[2]*li+sun[5])+eb*core*core*core*core); tr[j,i]*=t
@njit(cache=True,fastmath=True)
def streaks(img,depth,P):
    """P rows: x0,y0,x1,y1,rad,z,r,g,b,alpha(0=additive) ; soft capsules"""
    H,W=depth.shape
    for k in range(P.shape[0]):
        ax,ay,bx,by,rad,z,cr,cg,cb,al=P[k]; rr=rad*2.2+1; x0=max(0,int(min(ax,bx)-rr)); x1=min(W-1,int(max(ax,bx)+rr)+1); y0=max(0,int(min(ay,by)-rr)); y1=min(H-1,int(max(ay,by)+rr)+1)
        if x1<=x0 or y1<=y0: continue
        dx=bx-ax; dy=by-ay; l2=dx*dx+dy*dy; ln=math.sqrt(l2); g=(rad*1.77)/(rad*1.77+ln); s2=1/(rad*rad+.12)
        for j in range(y0,y1):
            for i in range(x0,x1):
                if depth[j,i]<z: continue
                t=0. if l2<1e-6 else max(0.,min(1.,((i-ax)*dx+(j-ay)*dy)/l2)); u=i-ax-t*dx; v=j-ay-t*dy; q=(u*u+v*v)*s2
                if q>5: continue
                w=math.exp(-q)*g
                if al>0: w*=al; img[j,i,0]+=(cr-img[j,i,0])*w; img[j,i,1]+=(cg-img[j,i,1])*w; img[j,i,2]+=(cb-img[j,i,2])*w
                else: img[j,i,0]+=cr*w; img[j,i,1]+=cg*w; img[j,i,2]+=cb*w
@njit(cache=True,fastmath=True)
def bokeh(img,depth,P):
    """P rows: x,y,rad,z,r,g,b — additive discs with a soft bright rim"""
    H,W=depth.shape
    for k in range(P.shape[0]):
        x,y,rad,z,cr,cg,cb=P[k]
        for j in range(max(0,int(y-rad-1)),min(H-1,int(y+rad+2))):
            for i in range(max(0,int(x-rad-1)),min(W-1,int(x+rad+2))):
                if depth[j,i]<z: continue
                d=math.sqrt((i-x)**2+(j-y)**2)/rad
                if d>1.05: continue
                w=(.62+.5*d**6)*min(1.,(1.05-d)*max(3.,rad*.35)); img[j,i,0]+=cr*w; img[j,i,1]+=cg*w; img[j,i,2]+=cb*w
class Cam:
    def __init__(s,d,W,H):
        import mathutils; from lib import cam_quat
        q=cam_quat(d['pos'],d['tgt'],d.get('roll',0)); s.R=np.array(q.to_matrix()); s.p=np.array(d['pos'],float); s.f=d.get('lens',28)/36*W; s.W,s.H=W,H
    def proj(s,X):
        v=(np.atleast_2d(X)-s.p)@s.R; z=-v[:,2]; zz=np.maximum(z,1e-3); return s.W/2+v[:,0]/zz*s.f,s.H/2-v[:,1]/zz*s.f,z
    def ldir(s,d): return np.array(d,float)@s.R
    def rays(s,W,H):
        x,y=np.meshgrid((np.arange(W)+.5)/W*s.W-s.W/2,(np.arange(H)+.5)/H*s.H-s.H/2); v=np.stack([x/s.f,-y/s.f,-np.ones_like(x)],-1); return v@s.R.T
def beam(cam,D,depth,P,V,r0,tan,I,L=600,fall=1.):
    """volumetric light cone (D: unnormalised view rays with unit depth)"""
    P=np.array(P,float); V=np.array(V,float); w=cam.p-P; a=(D*D).sum(-1); b=D@V; d=D@w; e=V@w; den=np.maximum(a-b*b,1e-5); t=(b*e-d)/den; s=(a*e-b*d)/den; t=np.maximum(t,.0); s=e+b*t; Q=w+D*t[...,None]-V*s[...,None]; dist=np.sqrt((Q*Q).sum(-1)); r=r0+np.maximum(s,0)*tan
    g=np.exp(-(dist/r)**2*2.2)*(s>0)*np.clip((L-s)/(L*.5),0,1)*(t<depth); sn=np.sqrt(np.maximum(den/a,1e-3)); return I*g*np.minimum(1/sn,6)*(r0/r)**fall
def godrays(img,mask,sx,sy,amt,decay=.94,n=5,length=.55):
    """iterated radial blur from the light source on a quarter-res buffer"""
    H,W=img.shape[:2]; h,w=H//4,W//4; b=cv2.resize(img*mask[...,None],(w,h),interpolation=cv2.INTER_AREA); b=np.minimum(b,14); cx,cy=sx/4,sy/4; Y,X=np.mgrid[0:h,0:w].astype(np.float32); s=length/2
    for k in range(n):
        acc=np.zeros_like(b); N=6
        for i in range(N): q=1-s*i/N; acc+=cv2.remap(b,((X-cx)*q+cx).astype(np.float32),((Y-cy)*q+cy).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)*(decay**i)
        b=acc/sum(decay**i for i in range(N)); s*=.5
    return cv2.resize(b,(W,H),interpolation=cv2.INTER_LINEAR)*amt
def bloom(img,amt=.10,thr=1.0,streak=0.,scol=(.55,.75,1.)):
    H,W=img.shape[:2]; l=img.max(2,keepdims=True); b=img*np.clip((l-thr)/np.maximum(l,1e-4),0,1); b=np.minimum(b,60); p=cv2.resize(b,(W//2,H//2),interpolation=cv2.INTER_AREA); acc=np.zeros_like(img); lv=p
    for k,w in enumerate((.30,.26,.20,.14,.10,.08)):
        g=cv2.GaussianBlur(lv,(0,0),2.2); acc+=cv2.resize(g,(W,H),interpolation=cv2.INTER_LINEAR)*w
        if min(lv.shape[:2])>16: lv=cv2.resize(g,(lv.shape[1]//2,lv.shape[0]//2),interpolation=cv2.INTER_AREA)
    out=img+acc*amt*4+img*0
    if streak: q=cv2.resize(b*np.clip((l-6)/6,0,1),(W//8,H//4),interpolation=cv2.INTER_AREA); q=cv2.blur(cv2.blur(cv2.blur(q,(61,1)),(41,1)),(21,1)); out+=cv2.resize(q,(W,H),interpolation=cv2.INTER_LINEAR)*np.array(scol,np.float32)*streak
    return out
A_=np.array([[.59719,.35458,.04823],[.076,.90834,.01566],[.0284,.13383,.83777]],np.float32); B_=np.array([[1.60475,-.53108,-.07367],[-.10208,1.10813,-.00605],[-.00327,-.07276,1.07602]],np.float32)
def aces(x):
    v=x@A_.T; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.432951)+.238081); v=np.clip(v@B_.T,0,1); return np.where(v<.0031308,v*12.92,1.055*np.power(np.maximum(v,1e-8),1/2.4)-.055)
