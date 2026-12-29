import requests,io,numpy as np
from PIL import Image,ImageFilter
Image.MAX_IMAGE_PIXELS=None
S=requests.Session(); S.headers['User-Agent']='asset-fetch/1.0'
def pano(k):
    import os
    p=f'hdri/{k}.jpg'
    if not os.path.exists(p): open(p,'wb').write(S.get(S.get(f'https://api.polyhaven.com/files/{k}').json()['tonemapped']['url'],timeout=120).content)
    m=Image.open(p).convert('RGB'); m.thumbnail((8192,4096)); return np.asarray(m).astype(np.float32)/255
def view(a,yaw,pitch,fov,w,h):
    H,W,_=a.shape; f=.5*w/np.tan(np.radians(fov)/2); x,y=np.meshgrid(np.arange(w)-w/2+.5,np.arange(h)-h/2+.5); d=np.stack([x/f,-y/f,np.ones_like(x)],-1); d/=np.linalg.norm(d,axis=-1,keepdims=True)
    p=np.radians(pitch); t=np.radians(yaw); dy=d[...,1]*np.cos(p)+d[...,2]*np.sin(p); dz=-d[...,1]*np.sin(p)+d[...,2]*np.cos(p); dx=d[...,0]; X=dx*np.cos(t)+dz*np.sin(t); Z=-dx*np.sin(t)+dz*np.cos(t)
    u=(np.arctan2(X,Z)/(2*np.pi)+.5)*W; v=(.5-np.arcsin(np.clip(dy,-1,1))/np.pi)*H; return a[np.clip(v.astype(int),0,H-1),u.astype(int)%W]
if __name__=='__main__':
    names=['lake_pier','durban_pier_dawn','stone_alley_03','venetian_crossroads','cedar_bridge_sunset_1','san_giuseppe_bridge','palermo_sidewalk']
    R=[]
    for k in names:
        a=pano(k); R.append(np.concatenate([view(a,y,4,62,300,200) for y in range(0,360,60)],1))
    Image.fromarray((np.concatenate(R,0)*255).astype(np.uint8)).save('hdri/views.png')
