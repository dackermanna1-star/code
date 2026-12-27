#!/usr/bin/env python3
"""Stage 1f - mosaic the orthophoto tiles onto the 1 m world grid: ortho1.npy (H,W,3) uint8, row 0 = south."""
import numpy as np, io, sys, time, multiprocessing as mp
from PIL import Image
from common import *
from dem import B4
X0,Y0,X1,Y1=B4; W,H=X1-X0,Y1-Y0; B=512
def px(x,y,z):
    lon,lat=xy2ll(x,y); n=256*2**z; return (lon+180)/360*n, (1-np.arcsinh(np.tan(np.radians(lat)))/np.pi)/2*n
_c={}
def tile(z,x,y):
    k=(z,x,y)
    if k not in _c:
        if len(_c)>400: _c.clear()
        p=RAW/'ortho'/str(z)/str(x)/f'{y}.jpg'
        try: _c[k]=np.asarray(Image.open(p).convert('RGB'))
        except Exception: _c[k]=None
    return _c[k]
def block(j):
    bx,by=j; out=np.load(WORK/'ortho1.npy',mmap_mode='r+')
    w,h=min(B,W-bx),min(B,H-by); g=np.linspace(0,1,5); gx,gy=np.meshgrid(g*w,g*h); u,v=px(X0+bx+gx,Y0+by+gy,18)
    A=np.c_[np.ones(25),gx.ravel(),gy.ravel(),gx.ravel()*gy.ravel()]; cu=np.linalg.lstsq(A,u.ravel(),rcond=None)[0]; cv=np.linalg.lstsq(A,v.ravel(),rcond=None)[0]
    X,Y=np.meshgrid(np.arange(w)+.5,np.arange(h)+.5); f=lambda c,dx,dy:c[0]+c[1]*(X+dx)+c[2]*(Y+dy)+c[3]*X*Y
    acc=np.zeros((h,w,3),np.float32); got=np.zeros((h,w),np.float32)
    for dx,dy in((-.25,-.25),(.25,-.25),(-.25,.25),(.25,.25)):
        U=f(cu,dx,dy).astype(int); V=f(cv,dx,dy).astype(int); tx,ty=U>>8,V>>8
        for k in set(zip(tx.ravel().tolist()[::97],ty.ravel().tolist()[::97]))|{(a,b) for a in range(tx.min(),tx.max()+1) for b in range(ty.min(),ty.max()+1)}:
            m=(tx==k[0])&(ty==k[1])
            if not m.any(): continue
            t=tile(18,*k)
            if t is not None: acc[m]+=t[V[m]&255,U[m]&255]; got[m]+=1
            else:
                z=3; t=tile(15,k[0]>>3,k[1]>>3)
                if t is not None: acc[m]+=t[(V[m]>>3)&255,(U[m]>>3)&255]; got[m]+=1
    out[by:by+h,bx:bx+w]=(acc/np.maximum(got,1)[...,None]).astype(np.uint8)
if __name__=='__main__':
    t=time.time(); np.lib.format.open_memmap(WORK/'ortho1.npy',mode='w+',dtype=np.uint8,shape=(H,W,3)).flush()
    with mp.Pool(4) as p: list(p.imap_unordered(block,[(x,y) for y in range(0,H,B) for x in range(0,W,B)],8))
    print('ortho1',f'{time.time()-t:.0f}s')
