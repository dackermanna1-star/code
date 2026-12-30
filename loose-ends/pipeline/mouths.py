"""cut the drawn mouths out of the face redraws -> art/mouth/{char}/{vis}.png + lib.json {vis:[ax,ay,scale to design px]}"""
import sys,os,json,numpy as np,cv2; sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/tools')
from art_mouth import CROP,SH; from sprites import upscale; from rig import blank
R='/tmp/claude-0/s/580219458783/scratchpad'; A=json.load(open(f'{R}/art/rig.json')); Z=json.load(open(f'{R}/tools/zones.json')) if os.path.exists(f'{R}/tools/zones.json') else {}
S=2; only=sys.argv[1:]
for c,(x0,y0,x1,y1) in CROP.items():
    if only and c not in only: continue
    a=A[c]['1']; k=384/(x1-x0); mx,my=(a['mouth'][0]-x0)*k,(a['mouth'][1]-y0)*k; ex,ey=[(a['ec'][i]-(x0,y0)[i])*k for i in (0,1)]; rx,ry=[v*k for v in a['er']]
    base=cv2.imread(f'{R}/art/face/{c}.png').astype(np.float32); bl,col=blank(base,ex,ey,rx,ry,0); L={}; os.makedirs(f'{R}/art/mouth/{c}',exist_ok=True); prev=[]
    zx,zy,zw,zh=Z.get(c,[0,.35,2.0,2.2]); cx,cy=mx+zx*rx,my+zy*ry; ZX,ZY=rx*zw,max(ry*zh,rx*.8*zh/2.2)
    for v in SH:
        f=f'{R}/art/mouthsrc/{c}_{v}.png'
        if not os.path.exists(f): continue
        im=cv2.imread(f).astype(np.float32); yy,xx=np.mgrid[0:384,0:384]; zone=((xx-cx)/ZX)**2+((yy-cy)/ZY)**2<1
        skin=np.median(im[(np.abs(im-col).max(2)<40)&zone],0) if ((np.abs(im-col).max(2)<40)&zone).sum()>50 else col
        near=np.exp(-(np.abs(im-skin).max(2)/34.)**2)[...,None]; im=np.clip(im+(col-skin)*near,0,255).astype(np.float32); skin=col
        d=np.abs(cv2.GaussianBlur(im,(0,0),.8)-cv2.GaussianBlur(bl,(0,0),.8)).max(2); ds=np.abs(im-skin).max(2); m=((d>38)&(ds>30)&zone).astype(np.uint8)
        m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)); n,lb,st,ce=cv2.connectedComponentsWithStats(m); keep=np.zeros_like(m)
        for i in range(1,n):
            if st[i,4]>40 : keep[lb==i]=1
        cn,_=cv2.findContours(keep,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); fill=np.zeros_like(m); cv2.drawContours(fill,cn,-1,1,-1)
        fill=cv2.dilate(fill,np.ones((3,3),np.uint8)); ys,xs=np.where(fill)
        if len(xs)<20: print('empty',c,v); continue
        big=upscale(im.astype(np.uint8),S); al=cv2.GaussianBlur(cv2.resize(fill*255,(384*S,384*S),interpolation=cv2.INTER_LINEAR),(0,0),1.3); p=6; X0,Y0,X1,Y1=max(0,xs.min()-p)*S,max(0,ys.min()-p)*S,(xs.max()+p)*S,(ys.max()+p)*S
        cut=np.dstack([big,al])[Y0:Y1,X0:X1]; cv2.imwrite(f'{R}/art/mouth/{c}/{v}.png',cut); L[v]=[float(mx*S-X0),float(my*S-Y0),1/(k*S)]+[float(v2) for v2 in col]
        q=bl.copy(); aa=al[::S,::S,None]/255.; q=q*(1-aa)+im*aa; prev.append(np.hstack([im,q]))
    json.dump(L,open(f'{R}/art/mouth/{c}/lib.json','w'))
    if prev:
        z=np.zeros_like(prev[0]); prev=(prev+[z]*6)[:6]; cv2.imwrite(f'{R}/probe/mo_{c}.png',np.vstack([np.hstack(prev[:3]),np.hstack(prev[3:])]))
