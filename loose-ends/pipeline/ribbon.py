"""A photographed thread laid along any moving curve."""
import numpy as np, cv2
R='/tmp/claude-0/s/580219458783/scratchpad'; _T=None
def tex():
    """straighten the macro photo into a seamless strip (length x width) with alpha from luminance"""
    global _T
    if _T is None:
        im=cv2.imread(f'{R}/art/title/threadtex.png').astype(np.float32); red=im[...,2]; h,w=red.shape; ys=np.arange(h)[:,None]
        m=np.clip(red-40,0,None); c=(m*ys).sum(0)/(m.sum(0)+1e-6); c=cv2.GaussianBlur(c.astype(np.float32)[None],(0,0),12)[0]
        prof=np.array([red[np.clip((c+d).round().astype(int),0,h-1),np.arange(w)].mean() for d in range(-120,121)]); on=np.where(prof>prof.max()*.35)[0]; hw=(on[-1]-on[0])/2*1.45; V=64
        my=(c[None]+np.linspace(-hw,hw,V)[:,None]).astype(np.float32); mx=np.tile(np.arange(w,dtype=np.float32),(V,1)); s=cv2.remap(im,mx,my,cv2.INTER_LINEAR)
        k=80; r=np.linspace(0,1,k)[None,:,None]; s[:,:k]=s[:,:k]*r+s[:,-k:]*(1-r); s=s[:,:-k]
        lum=s.max(2); a=np.clip((lum-26)/60,0,1); yy=np.abs(np.linspace(-1,1,V))[:,None]; a=np.maximum(a,np.clip((.66-yy)/.1,0,1)*.98); a*=np.clip((1-yy)/.12,0,1)
        _T=np.dstack([s,a*255]).astype(np.float32),hw
    return _T
def spline(P,n=26):
    P=np.asarray(P,np.float32); Q=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); o=[]
    for i in range(1,len(Q)-2):
        t=np.linspace(0,1,n,endpoint=False)[:,None]; a,b,c,d=Q[i-1:i+3]; o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.vstack(o+[Q[-2:-1]])
def resample(C,step=3.):
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(C,axis=0).T))]; n=max(2,int(d[-1]/step)); u=np.linspace(0,d[-1],n); return np.stack([np.interp(u,d,C[:,0]),np.interp(u,d,C[:,1])],1),u
def draw(fr,C,width=14.,upto=1.,frm=0.,gain=1.,shadow=.55,off=0.,blur=0.,sh=(6,10),alpha=1.,join=0,crisp=0):
    """C: dense curve (px). width: thread thickness. upto/frm: portion of its length that exists"""
    T,_=tex(); H,W=fr.shape[:2]; C,u=resample(C); L=u[-1]; keep=(u<=L*upto)&(u>=L*frm); C=C[keep]; u=u[keep]
    if len(C)<3: return fr
    r=width*1.0; pad=int(r*2+24); x0,y0=np.maximum(np.floor(C.min(0)-pad),0).astype(int); x1,y1=np.minimum(np.ceil(C.max(0)+pad),[W,H]).astype(int)
    if x1-x0<3 or y1-y0<3: return fr
    m=np.full((y1-y0,x1-x0),255,np.uint8); idx=np.full(m.shape,-1,np.int32); p=np.round(C-[x0,y0]).astype(int); ok=(p[:,0]>=0)&(p[:,1]>=0)&(p[:,0]<x1-x0)&(p[:,1]<y1-y0); I=np.where(ok)[0]
    if len(I)<2: return fr
    m[p[I,1],p[I,0]]=0; idx[p[I,1],p[I,0]]=I
    D,lab=cv2.distanceTransformWithLabels(m,cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL); lut=np.zeros(lab.max()+1,np.int32); z=m==0; lut[lab[z]]=idx[z]
    zone=D<r*1.25+2; ys,xs=np.where(zone); k=lut[lab[ys,xs]]; g=np.gradient(C,axis=0); g/=np.linalg.norm(g,axis=1,keepdims=True)+1e-6
    dx=xs+x0-C[k,0]; dy=ys+y0-C[k,1]; sd=dx*-g[k,1]+dy*g[k,0]; al=dx*g[k,0]+dy*g[k,1]; s=u[k]+al; V,TW=T.shape[:2]; sc=V/(2*r)
    tx=((s*sc*.9+off)%(TW-1)).astype(np.float32); ty=((sd/r*.5+.5)*(V-1)).astype(np.float32); n=len(tx); cw=2048; pd=(-n)%cw; q=cv2.remap(T,np.pad(tx,(0,pd)).reshape(-1,cw),np.pad(ty,(0,pd)).reshape(-1,cw),cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT).reshape(-1,4)[:n].copy(); end=np.where((np.abs(al)>2.5),0,1); q[:,3]*=end
    if join: q[:,3]*=np.clip(s/join,0,1)
    if crisp: q[:,3]*=np.clip((q[:,:3].max(1)-crisp)/50,0,1)
    lay=np.zeros(m.shape+(4,),np.float32); lay[ys,xs]=q; lay[...,:3]*=gain
    if blur: a=lay[...,3:]/255; lay[...,:3]*=a; lay=cv2.GaussianBlur(lay,(0,0),blur); pre=True
    else: lay[...,:3]*=lay[...,3:]/255
    roi=fr[y0:y1,x0:x1].astype(np.float32)
    if shadow: S=cv2.GaussianBlur(np.roll(lay[...,3],(sh[1],sh[0]),(0,1)),(0,0),7)[...,None]/255*shadow*alpha; roi*=1-S
    a=lay[...,3:]/255*alpha; roi=roi*(1-a)+lay[...,:3]*alpha; fr[y0:y1,x0:x1]=roi.clip(0,255).astype(np.uint8); return fr
