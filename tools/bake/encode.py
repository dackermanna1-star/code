# Packs baker output for the web: log-encoded WebP lightmaps, half-float probe grid, visibility bits.
import numpy as np, json, sys, os
from PIL import Image
B='/home/user/code/build/'; O='/home/user/code/assets/level/'; W=2048; LO=-11.0; HI=4.0
rng=np.random.default_rng(1); stats={}
for g in range(4):
    a=np.fromfile(f'{B}lm{g}.bin',np.float32).reshape(W,W,3); a=np.maximum(a,2.0**LO)
    e=(np.log2(np.minimum(a,2.0**HI))-LO)/(HI-LO)*255; e=e+rng.random((W,W,1),dtype=np.float32)-.5
    im=Image.fromarray(np.clip(np.round(e),0,255).astype(np.uint8)); im.save(f'{O}lm{g}.webp',quality=93,method=5,use_sharp_yuv=True); stats[g]=[float(np.percentile(a.max(-1),p)) for p in(50,90,99,99.9)]
    if len(sys.argv)>1: Image.fromarray((np.clip(a*float(sys.argv[1]),0,1)**(1/2.2)*255).astype(np.uint8)).resize((1024,1024),Image.BOX).save(f'{B}lm{g}.jpg')
p=np.fromfile(f'{B}probes.bin',np.float32); p.astype(np.float16).tofile(f'{O}probes.bin'); pv=np.fromfile(f'{B}pvs.bin',np.uint8); n=int(len(pv)**.5)
json.dump(dict(lo=LO,hi=HI,p0=[-34.5,.27,-31.0],cs=[1.0,1.08,1.0],n=[70,11,60],pvs=[''.join(map(str,r)) for r in pv.reshape(n,n)]),open(f'{O}light.json','w'))
print(stats,[os.path.getsize(f'{O}lm{g}.webp')//1024 for g in range(4)],'KB probes',os.path.getsize(O+'probes.bin')//1024,'KB max',np.abs(p).max())
