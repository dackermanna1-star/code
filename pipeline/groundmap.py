#!/usr/bin/env python3
"""Stage 7 - ground colour maps for everything beyond the detailed streets.
  web/data/map/<i>_<j>.webp  2048 m regions, 2 m/px: surveyed surface classes, tinted by the orthophoto
                             where it is sunlit, with every mapped tree crown painted in
  web/data/ovw.webp          the whole borough at 8 m/px
  web/data/ctx.webp          Manhattan / Queens / harbour orthophoto at 16 m/px
Raw orthophotos carry building shadows and leaning roofs that look wrong under real 3D geometry, so the
picture is rebuilt from the survey and the photo only supplies local colour."""
import numpy as np, sys, time, json, pickle, shapely, multiprocessing as mp
from PIL import Image
from scipy import ndimage as ndi
from rasterio.features import rasterize
from rasterio.transform import from_origin
from common import *
from dem import B4,B32
from orthogrid import tile as otile, px
X0,Y0,X1,Y1=B4; R=2048; G={}
COL={0:(98,98,100),1:(166,162,153),2:(104,106,80),3:(90,110,62),4:(98,116,72),5:(208,191,154),6:(112,111,110),7:(58,76,78),8:(92,168,186),9:(120,104,92),10:(100,128,68),11:(150,86,68),12:(122,120,80),13:(130,121,100),14:(112,104,96),15:(142,134,122),16:(140,138,130),17:(160,152,140),18:(112,106,100),32:(114,114,115),33:(165,162,156),34:(92,86,82),35:(156,138,112)}
MIX={0:.15,1:.2,2:.45,3:.5,4:.45,5:.5,6:.35,7:.25,8:.1,9:.8,10:.5,11:.4,12:.6,13:.55,14:.35,15:.55,16:.3,17:.5,18:.2,32:.15,33:.2,34:.2,35:.3}
LUT=np.zeros((64,3),np.float32); MX=np.zeros(64,np.float32)
for k,c in COL.items(): LUT[k]=c; MX[k]=MIX[k]
TREE=np.array([(74,96,46),(92,112,52),(70,92,44),(78,104,50),(82,104,50),(96,116,56),(52,74,48),(92,104,60),(84,104,48),(108,98,82)],np.float32)
def polys(p):
    o=q=0; out=[]; xy=p['xy'].astype(float)/100
    for c,n in zip(p['c'],p['nr']):
        rs=[]
        for _ in range(n): rs.append(xy[o:o+p['rl'][q]]); o+=p['rl'][q]; q+=1
        out.append((int(c),rs))
    return out
def region(k):
    i,j=k; x0,y0=X0+i*R,Y0+j*R; tf=from_origin(0,R,1,1); gr=[]; dk=[]; T=[]
    for a in range(8):
        for b in range(8):
            t=(i*8+a,j*8+b); g=G['gr'].get(t); ox,oy=a*256,b*256
            if g:
                for src,dst in(('poly',gr),('dpoly',dk)):
                    if src in g: dst+=[({'type':'Polygon','coordinates':[(np.vstack([r,r[:1]])+[ox,oy]).tolist() for r in rs]},c+1) for c,rs in polys(g[src])]
            p=G['pr'].get(t)
            if p and len(p['trees']): q=np.array(p['trees'],float).reshape(-1,5); q[:,0]+=ox; q[:,1]+=oy; T.append(q)
    if not gr: return k,0
    c=rasterize(gr,out_shape=(R,R),transform=tf,dtype='uint8',fill=0)[::-1]
    if dk: d=rasterize(dk,out_shape=(R,R),transform=tf,dtype='uint8',fill=0)[::-1]; c=np.where(d>0,d,c)
    land=c>0; c=np.where(land,c-1,7); rng=np.random.default_rng(i*97+j)
    base=LUT[c]; o=np.zeros((R,R,3),np.float32); src=np.load(WORK/'ortho1.npy',mmap_mode='r')[j*R:j*R+R,i*R:i*R+R]; o[:src.shape[0],:src.shape[1]]=src
    L=o@np.array([.3,.59,.11],np.float32); lit=np.clip((L-62)/40,0,1)*(o.sum(2)>0); o[...,2]=np.where((c==8)|(c==9)|(c==7),o[...,2],np.minimum(o[...,2],np.maximum(o[...,0],o[...,1])*.94))
    w=(lit*MX[c])[...,None]; col=base*(1-w)+o*w
    green=np.clip((o[...,1]-np.maximum(o[...,0],o[...,2]))/14,0,1); n=ndi.zoom(rng.random((R//8+1,R//8+1),dtype=np.float32),8,order=1)[:R,:R]
    paved=((c==2)&(green<.2))*np.clip(n*2.2-.6,0,1)*.75; col=col*(1-paved[...,None])+np.array([146,139,128],np.float32)*paved[...,None]
    col*=(.94+.12*ndi.zoom(rng.random((R//4+1,R//4+1),dtype=np.float32),4,order=1)[:R,:R])[...,None]
    if T:
        T=np.concatenate(T); T=T[np.argsort(T[:,3])]; paint(col,T[:,0].copy(),T[:,1].copy(),T[:,2].astype(int),T[:,4].copy(),TREE)
    col=np.where(land[...,None],col,np.array([58,74,76],np.float32)); a=np.clip(col.reshape(R//2,2,R//2,2,3).mean((1,3)),0,255).astype(np.uint8)
    (TILES/'map').mkdir(parents=True,exist_ok=True); p=TILES/'map'/f'{i}_{j}.webp'; Image.fromarray(a[::-1]).save(p,quality=60,method=4)
    lm=land.reshape(R//8,8,R//8,8).mean((1,3)); return k,p.stat().st_size,a.reshape(R//8,4,R//8,4,3).mean((1,3)),lm
import numba as nb
@nb.njit(cache=True)
def paint(col,x,y,k,r,C):
    H,W=col.shape[:2]
    for t in range(len(x)):
        rr=max(r[t],.8); f=.9+.2*((t*7919)%97)/97.
        for j in range(max(0,int(y[t]-rr)),min(H,int(y[t]+rr)+2)):
            for i in range(max(0,int(x[t]-rr)),min(W,int(x[t]+rr)+2)):
                dx=i+.5-x[t]; dy=j+.5-y[t]; d=np.sqrt(dx*dx+dy*dy)/rr
                if d<1:
                    s=f*(1.0-.34*d*d+.16*(dx-dy)/rr*-.7); a=.93 if d<.75 else .7
                    for q in range(3): col[j,i,q]=col[j,i,q]*(1-a)+C[k[t],q]*s*a
def ctx():
    x0,y0,x1,y1=B32; S=16; W,H=(x1-x0)//S,(y1-y0)//S; out=np.zeros((H,W,3),np.float32); X=x0+(np.arange(W)+.5)*S; Y=y0+(np.arange(H)+.5)*S; off=[(a,b) for a in(-6,-2,2,6) for b in(-6,-2,2,6)]
    for dx,dy in off:
        for a in range(0,H,256):
            xx,yy=np.meshgrid(X+dx,Y[a:a+256]+dy); u,v=px(xx,yy,15); u=u.astype(int); v=v.astype(int); key=(u>>8)*100000+(v>>8)
            for k in np.unique(key):
                m=key==k; t=otile(15,int(k//100000),int(k%100000))
                if t is not None: out[a:a+256][m]+=t[v[m]&255,u[m]&255]
    c=out/len(off); L=c@[.3,.59,.11]; c[...,2]=np.where(L>30,np.minimum(c[...,2],np.maximum(c[...,0],c[...,1])*1.0),c[...,2]); c=c*.92+8
    Image.fromarray(np.clip(c,0,255).astype(np.uint8)[::-1]).save(OUT/'ctx.webp',quality=66,method=4); return (OUT/'ctx.webp').stat().st_size
if __name__=='__main__':
    t=time.time(); G['gr']=pickle.load(open(WORK/'ground.pkl','rb')); G['pr']=pickle.load(open(WORK/'props.pkl','rb'))['tiles']; (TILES/'map').mkdir(parents=True,exist_ok=True); [f.unlink() for f in (TILES/'map').iterdir()]
    ks=sorted({(i//8,j//8) for i,j in G['gr']}); H,W=(Y1-Y0+7)//8,(X1-X0+7)//8; ov=np.zeros((H+256,W+256,3),np.uint8); ov[:]=(58,74,76); s=0; got=[]
    with mp.Pool(3) as p:
        c=p.apply_async(ctx)
        for r in p.imap_unordered(region,ks):
            if r[1]: (i,j),b,a,_=r; s+=b; ov[j*256:j*256+256,i*256:i*256+256]=a; got.append([i,j])
        print('ctx',c.get())
    Image.fromarray(ov[:H,:W][::-1]).save(OUT/'ovw.webp',quality=70,method=4); json.dump(got,open(TILES/'map'/'index.json','w')); print(len(got),'regions',f'{s/1e6:.1f}MB, overview {(OUT/"ovw.webp").stat().st_size/1e6:.1f}MB {time.time()-t:.0f}s')
