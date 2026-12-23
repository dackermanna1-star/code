"""Encode generator output as lossless WebP (16-bit height split over R,G + AO in B) and render a hillshade preview."""
import numpy as np,sys,json,shutil
from PIL import Image
D=sys.argv[1]; O=sys.argv[2]; N=2048
L=lambda n: np.fromfile(f'{D}/{n}.f32',np.float32).reshape(N,N)
h=L('h'); lo,hi=float(h.min())-1,float(h.max())+1; q=np.round((h-lo)/(hi-lo)*65535).astype(np.uint32)
im=np.stack([q>>8,q&255,(L('ao')*255).astype(np.uint32)],-1).astype(np.uint8); Image.fromarray(im).save(f'{O}/height.webp',lossless=True,quality=70,method=4)
def half(a): return a.reshape(N//2,2,N//2,2).mean((1,3))
m=np.stack([half(L('rock')),half(L('mud')),half(L('veg'))],-1); Image.fromarray((np.clip(m,0,1)*255).astype(np.uint8)).save(f'{O}/mask.webp',quality=90,method=5)
m=np.stack([half(L('path')),half(L('flow')),half(L('ao'))],-1); Image.fromarray((np.clip(m,0,1)*255).astype(np.uint8)).save(f'{O}/mask2.webp',quality=90,method=5)
json.dump({'min':lo,'max':hi,'ext':3072,'n':N,'path':json.load(open(f'{D}/path.json'))},open(f'{O}/terrain.json','w'))
gy,gx=np.gradient(h,3.0); n=np.stack([-gx,np.ones_like(h),-gy],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True); s=np.array([-.6,.55,.5]); s/=np.linalg.norm(s); sh=np.clip((n*s).sum(-1),0,1)
c=np.stack([.82-.25*L('rock'),.68-.2*L('rock'),.5-.12*L('rock')],-1); v=L('veg')[...,None]; c=c*(1-v)+np.array([.3,.4,.15])*v; p=L('path')[...,None]; c=c*(1-p)+np.array([1,.2,.1])*p; mu=L('mud')[...,None]; c=c*(1-mu*.6)+np.array([.4,.5,.6])*mu*.6
Image.fromarray((np.clip(c*sh[...,None]*1.2,0,1)**.8*255).astype(np.uint8)).resize((1200,1200)).save(f'{D}/hill.png'); Image.fromarray((np.clip(c*sh[...,None]*1.2,0,1)**.8*255).astype(np.uint8)).crop((900,850,1700,1450)).save(f'{D}/crop.png'); print(lo,hi)
