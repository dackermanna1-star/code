"""Deterministic part classification + lightmap packing shared by bake.py and export.py"""
import numpy as np
from geo import pack
def split(S,clear):
    A={};V=[];DY=[]
    for p in S.parts:
        if p.lm=='a': A.setdefault(p.room,[]).append(p)
        else: (DY if (p.node is not None or p.flags.get('norays') or clear(p.mat)) else V).append(p)
    return A,V,DY
def packall(S,A,CFG,LS=1,apply=True,sizes=None):
    at={}
    for r,ps in A.items():
        size=sizes[r] if sizes else int(CFG.get('lm',{}).get(r,1024)*LS); rects=np.array([c for p in ps for c in p.charts],'f8'); d,pos,rot=pack(rects,size); k=0; at[r]=(size,d)
        for p in ps:
            ch=p.ch+k; w=rects[ch]; ro=rot[ch][:,None]; uv=np.where(ro,p.U2[:,::-1],p.U2); W=np.where(ro,w[:,::-1],w); px=np.maximum(np.ceil(W*d),1); p.U2=(pos[ch]+2.5+uv/np.maximum(W,1e-6)*px)/size; k+=len(p.charts)
            if p.flags.get('weldch'):   # chamfer triangles get their own coordinates collapsed onto one chart edge
                cc=p.ch[p.T]; mix=(cc!=cc[:,:1]).any(1)
                if mix.any():
                    T2=p.T[mix]; c0=cc[mix]; n=len(p.P); idx=T2.ravel(); same=c0==c0[:,:1]; U=p.U2[T2]; rep=np.where(same[:,2:3],U[:,2],np.where(same[:,1:2],U[:,1],U[:,0])); U=np.where(same[...,None],U,rep[:,None,:])
                    p.P=np.r_[p.P,p.P[idx]]; p.N=np.r_[p.N,p.N[idx]]; p.UV=np.r_[p.UV,p.UV[idx]]; p.U2=np.r_[p.U2,U.reshape(-1,2)]; T=p.T.copy(); T[mix]=np.arange(n,n+len(idx)).reshape(-1,3); p.T=T
    return at
