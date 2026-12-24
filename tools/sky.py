"""usage: sky.py  — converts the panoramic HDR skies to compact 8-bit (sqrt-encoded) dome textures + metadata in assets/skies.json"""
import sys, os, json, numpy as np
sys.path.insert(0, os.path.dirname(__file__)); from geo import RAW; from PIL import Image; import bpy
AS=os.path.join(os.path.dirname(__file__),'..','assets'); H=f'{RAW}/hdri'
JOBS={ # name: (file, width, top fraction, clip radiance)
 'day':('kloofendal_48d_partly_cloudy_puresky',4096,.56,3.2),'dusk':('qwantani_sunset_puresky',4096,.56,14),'night':('qwantani_night_puresky',4096,.56,5),'forest':('drakensberg_solitary_mountain_puresky',2048,.56,2.4),'snow':('snow_field_puresky',2048,.56,2.4),'gold':('belfast_sunset_puresky',4096,.56,12),'hills':('rolling_hills',4096,1,5)}
def load(p):
    im=bpy.data.images.load(p); w,h=im.size; a=np.empty(w*h*4,'f4'); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(h,w,4)[::-1,:,:3]
meta={}
for k,(f,W,top,pc) in JOBS.items():
    a=load(f'{H}/{f}.hdr'); h,w=a.shape[:2]; L=a@np.array([.2126,.7152,.0722]); L2=np.where(np.arange(h)[:,None]<h*.55,L,0); pk=np.unravel_index(np.argmax(L2),L2.shape); el=90-180*(pk[0]+.5)/h; az=360*(pk[1]+.5)/w
    f2=w//W; b=a[:h//f2*f2].reshape(h//f2,f2,W,f2,3).mean((1,3)) if f2>1 else a; b=b[:int(b.shape[0]*top)]; s=float(pc); e=(np.clip(np.sqrt(np.maximum(b,0)/s),0,1)*255+np.random.rand(*b.shape)*.9).astype('u1')
    Image.fromarray(e).save(f'{AS}/sky_{k}.webp',quality=95,method=5); up=b[:int(b.shape[0]*.5/top)]; th=np.pi*(np.arange(len(up))+.5)/(2*len(up)); wgt=(np.sin(th)*np.cos(th))[:,None,None]; am=(up*wgt).sum((0,1))/(wgt.sum()*up.shape[1]); hz=b[int(len(up)*.93):len(up)].mean((0,1))
    meta[k]=dict(file=f'sky_{k}.webp',scale=round(s,4),top=top,sunEl=round(float(el),2),sunAz=round(float(az),2),amb=[round(float(x),4) for x in am],hor=[round(float(x),4) for x in hz],peak=float(L.max())); print(k,meta[k],os.path.getsize(f'{AS}/sky_{k}.webp')//1024,'kB')
json.dump(meta,open(f'{AS}/skies.json','w'),separators=(',',':'))
