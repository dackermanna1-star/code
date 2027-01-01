#!/usr/bin/env python3
"""assets/env/noise.bin (gzip): 512x512 RGBA tiling noise (fbm coarse, fbm fine, cracks, cloud coverage) then 64^3 RG (perlin-worley, worley fbm)."""
import numpy as np, gzip, os
R=np.random.default_rng(5)
def perlin(n,cells,dim):
    g=R.normal(size=(cells,)*dim+(dim,)); g/=np.linalg.norm(g,axis=-1,keepdims=True); t=(np.arange(n)+.5)/n*cells; i=np.floor(t).astype(int); f=t-i; s=f*f*f*(f*(f*6-15)+10); out=0
    for c in np.ndindex(*(2,)*dim):
        idx=np.ix_(*[(i+k)%cells for k in c]); w=1.; d=0.
        for a,k in enumerate(c):
            sh=[1]*dim; sh[a]=n; w=w*(s if k else 1-s).reshape(sh); d=d+g[idx][...,a]*(f-k).reshape(sh)
        out=out+w*d
    return out
def worley(n,cells,dim,second=False):
    p=R.random(size=(cells,)*dim+(dim,)); t=(np.arange(n)+.5)/n*cells; i=np.floor(t).astype(int); f=t-i; b=np.full((n,)*dim,9.); b2=b.copy()
    for c in np.ndindex(*(3,)*dim):
        o=[k-1 for k in c]; q=p[np.ix_(*[(i+k)%cells for k in o])]; d=0.
        for a,k in enumerate(o): sh=[1]*dim; sh[a]=n; d=d+(q[...,a]+k-f.reshape(sh))**2
        d=np.sqrt(d); b2=np.where(d<b,b,np.minimum(b2,d)); b=np.minimum(b,d)
    return b2-b if second else b
def fbm(n,c,o,dim,g=.5): return sum(g**k*perlin(n,c*2**k,dim) for k in range(o))
def nz(a,lo=.5,hi=99.5): a0,a1=np.percentile(a,[lo,hi]); return np.clip((a-a0)/(a1-a0),0,1)
def eq(a): return (np.argsort(np.argsort(a.ravel()))/(a.size-1)).reshape(a.shape)
N=512; cov=eq(fbm(N,5,6,2,.52)+.35*(1-worley(N,9,2)))
d2=np.stack([nz(fbm(N,4,6,2)),nz(fbm(N,16,5,2)),nz(1-np.clip(worley(N,14,2,True)*5,0,1)**.5*(.7+.3*nz(fbm(N,8,3,2)))),cov],-1)
M=64; pf=nz(fbm(M,4,3,3)); w=[1-np.clip(worley(M,c,3)*1.05,0,1) for c in (4,8,16)]; wf=.625*w[0]+.25*w[1]+.125*w[2]; pw=nz(pf*.55+wf*.6); hf=nz(.625*w[1]+.375*w[2])
d3=np.stack([pw,hf],-1)
o=(d2*255).round().astype(np.uint8).tobytes()+(d3*255).round().astype(np.uint8).tobytes()
p=os.path.join(os.path.dirname(__file__),'..','assets','env','noise.bin'); open(p,'wb').write(gzip.compress(o,9)); print(len(o),os.path.getsize(p))
