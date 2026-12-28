"""grade.py in.exr out.png [exposure] : filmic curve, bloom, soft vignette and fine grain on the linear render"""
import bpy,sys,numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image
i=bpy.data.images.load(sys.argv[1]); i.colorspace_settings.name='Linear Rec.709'; W,H=i.size; A=np.empty(W*H*4,'f'); i.pixels.foreach_get(A); A=A.reshape(H,W,4)[::-1,:,:3].astype(np.float32); A=np.nan_to_num(A)
ex=float(sys.argv[3]) if len(sys.argv)>3 else 1.; A*=ex; k=H/2008*1.0
b=np.minimum(A,6); hot=np.clip(b-.75,0,None); bl=sum(w*np.stack([gaussian_filter(hot[:,:,c],s*k*(W/1600 if W<H else 1)) for c in range(3)],-1) for s,w in((6,.22),(24,.16),(80,.12))); A=A+bl
f=lambda x:np.clip((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0,1); L=f(A*.6)
l=L.mean(2,keepdims=True); sh=np.clip(1-l*3.2,0,1)**2; L=L+sh*np.array([.0012,.0012,.0058])*(l>.0005)            # cool shadows, as in the reference
y,x=np.mgrid[-1:1:H*1j,-1:1:W*1j]; L*=1-.16*np.clip((x**2+y**2)/2,0,1)[:,:,None]**1.3
o=np.clip(L,0,1)**(1/2.2); g=gaussian_filter(np.random.default_rng(1).normal(0,1,(H,W)),.6*max(k,.5)); o=o+(g*.011*(1-.5*o.mean(2)))[:,:,None]
Image.fromarray((np.clip(o,0,1)*255+.5).astype('uint8')).save(sys.argv[2])
