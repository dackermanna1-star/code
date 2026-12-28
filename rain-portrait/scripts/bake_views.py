# ray-cast the scanned jacket into flat "pattern space" maps: front, back, and unrolled sleeves
import bpy, sys; import numpy as np, multiprocessing as mp
from mathutils.bvhtree import BVHTree; from mathutils import Vector
from PIL import Image
from scipy import ndimage as nd
S='/tmp/rainscene'
d=np.load(S+'/stage/jacket_raw.npz'); V,F,UV=d['v'],d['f'],d['uv']
tex=np.asarray(Image.open(S+'/stage/jk_Image_0.png').convert('RGB')).astype(np.float32)/255
bvh=BVHTree.FromPolygons(V.tolist(),F.tolist())
PX=700  # px per unit
CL={-1:([1.0,.9,.7,.35,0,-.3,-.6,-.8,-1.0,-1.2],[-.69,-.70,-.73,-.755,-.80,-.86,-.86,-.83,-.79,-.78],[.0,.0,.03,.05,.07,.03,-.03,-.10,-.12,-.12]),
     1:([1.0,.9,.7,.35,0,-.3,-.6,-.8,-1.0,-1.2],[.69,.70,.72,.75,.79,.83,.83,.80,.765,.76],[.0,.0,.03,.05,.04,.0,-.04,-.10,-.12,-.12])}
def samp(uv):
    H,W=tex.shape[:2]; x=np.clip(uv[:,0]*W-.5,0,W-1.001); y=np.clip((1-uv[:,1])*H-.5,0,H-1.001)
    x0=x.astype(int);y0=y.astype(int);fx=(x-x0)[:,None];fy=(y-y0)[:,None]
    return (tex[y0,x0]*(1-fx)+tex[y0,x0+1]*fx)*(1-fy)+(tex[y0+1,x0]*(1-fx)+tex[y0+1,x0+1]*fx)*fy
def rays(args):
    O,D=args; n=len(O); idx=np.full(n,-1); P=np.zeros((n,3))
    for i in range(n):
        h=bvh.ray_cast(Vector(O[i]),Vector(D[i]))
        if h[0] is not None: P[i]=h[0]; idx[i]=h[2]
    c=np.zeros((n,3),np.float32); ok=idx>=0; t=F[idx[ok]]; a,b,cc=V[t[:,0]],V[t[:,1]],V[t[:,2]]; p=P[ok]
    v0,v1,v2=b-a,cc-a,p-a; d00=(v0*v0).sum(1);d01=(v0*v1).sum(1);d11=(v1*v1).sum(1);d20=(v2*v0).sum(1);d21=(v2*v1).sum(1); de=d00*d11-d01*d01+1e-20
    v=(d11*d20-d01*d21)/de; w=(d00*d21-d01*d20)/de; uv=UV[idx[ok]]; q=uv[:,0]*(1-v-w)[:,None]+uv[:,1]*v[:,None]+uv[:,2]*w[:,None]; c[ok]=samp(q)
    return c,P,ok
def job(O,D,shape,pool):
    ch=np.array_split(np.arange(len(O)),32); r=pool.map(rays,[(O[k],D[k]) for k in ch])
    return [np.concatenate([x[i] for x in r]).reshape(shape+((3,) if i<2 else ())) for i in range(3)]
if __name__=='__main__':
    pool=mp.Pool(4)
    X=(np.arange(int(2.1*PX))+.5)/PX-1.05; Z=1.2-(np.arange(int(2.4*PX))+.5)/PX; xx,zz=np.meshgrid(X,Z); sh=xx.shape
    for nme,y0,dy in (('front',-2,1),('back',2,-1)):
        O=np.stack([xx.ravel(),np.full(xx.size,y0),zz.ravel()],1); D=np.tile([0,dy,0],(xx.size,1)); c,P,ok=job(O,D,sh,pool); np.savez_compressed(S+f'/stage/view_{nme}.npz',c=c,y=P[...,1].astype(np.float32),ok=ok)
        Image.fromarray((c*255).astype(np.uint8)).save(S+f'/out/view_{nme}.png')
    th=np.linspace(-np.pi,np.pi,900,endpoint=False); z=np.linspace(1.0,-1.17,1500); tt,zz=np.meshgrid(th,z)
    for s in (-1,1):
        cz,cx,cy=[np.array(k) for k in CL[s]]; ax=np.interp(zz.ravel(),cz[::-1],cx[::-1]); ay=np.interp(zz.ravel(),cz[::-1],cy[::-1])
        dx=s*np.cos(tt.ravel()); dy=-np.sin(tt.ravel())   # theta=0 outward, +90deg = front (-y)
        O=np.stack([ax+dx*.4,ay+dy*.4,zz.ravel()],1); D=np.stack([-dx,-dy,0*dx],1); c,P,ok=job(O,D,zz.shape,pool)
        r=np.hypot(P[...,0]-ax.reshape(zz.shape),P[...,1]-ay.reshape(zz.shape)); np.savez_compressed(S+f'/stage/sleeve_{"L" if s>0 else "R"}.npz',c=c,r=r.astype(np.float32),ok=ok)
        Image.fromarray((c*255).astype(np.uint8)).save(S+f'/out/sleeve_{"L" if s>0 else "R"}.png')
