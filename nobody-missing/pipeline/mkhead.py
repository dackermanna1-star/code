"""Turn head art into a rig texture: remove drawn eyes/brows/mouth by diffusing only the surrounding SKIN through the masks (ink lines act as walls)."""
import cv2, numpy as np, json, sys
R='/tmp/claude-0/s/580219458783/scratchpad/derry'
def heal(im, m, skin=None, tol=70, pad=40):
    """skin = BGR; pixels far from it (ink, hair) are never used as a colour source"""
    m=m>0; ys,xs=np.where(m); y0,y1,x0,x1=max(ys.min()-pad,0),ys.max()+pad,max(xs.min()-pad,0),xs.max()+pad; a=im[y0:y1,x0:x1].astype(np.float32); k=m[y0:y1,x0:x1]
    good=~k
    if skin is not None: d=np.abs(a-np.array(skin,np.float32)).max(2); bad=(d>tol)&~k; bad=cv2.dilate(bad.astype(np.uint8),np.ones((9,9),np.uint8))>0; good=~k&~bad
    lev=[(a,good.astype(np.float32))]
    while min(lev[-1][1].shape)>10:
        p,w=lev[-1]; h,ww=w.shape; sz=((ww+1)//2,(h+1)//2); v=cv2.resize(w,sz,interpolation=cv2.INTER_AREA); s=cv2.resize(p*w[...,None],sz,interpolation=cv2.INTER_AREA); lev.append((np.where(v[...,None]>.01,s/np.maximum(v,.01)[...,None],0).astype(np.float32),(v>.01).astype(np.float32)))
    cur=None
    for p,w in lev[::-1]:
        u=w<.5; o=p.copy(); o[u]=(p[~u].mean(0) if (~u).any() else 0) if cur is None else cv2.resize(cur,(p.shape[1],p.shape[0]),interpolation=cv2.INTER_LINEAR)[u]
        for _ in range(80): b=cv2.blur(o,(3,3),borderType=cv2.BORDER_REPLICATE); o[u]=b[u]
        cur=o
    out=im.copy(); out[y0:y1,x0:x1][k]=cur[k].clip(0,255).astype(im.dtype); return out
