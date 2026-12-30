"""cut the drawn mouths out of the face redraws -> art/mouth/{char}/{vis}.png + lib.json {vis:[ax,ay,scale to design px]}"""
import sys,os,json,numpy as np,cv2; sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/tools')
from art_mouth import CROP,SH; from sprites import upscale; from rig import blank
R='/tmp/claude-0/s/580219458783/scratchpad'; A=json.load(open(f'{R}/art/rig.json')); Z=json.load(open(f'{R}/tools/zones.json')) if os.path.exists(f'{R}/tools/zones.json') else {}
OV={'craig_wide':[.52]}; S=2; only=sys.argv[1:]
for c,(x0,y0,x1,y1) in CROP.items():
    if only and c not in only: continue
    a=A[c]['1']; k=384/(x1-x0); mx,my=(a['mouth'][0]-x0)*k,(a['mouth'][1]-y0)*k; ex,ey=[(a['ec'][i]-(x0,y0)[i])*k for i in (0,1)]; rx,ry=[v*k for v in a['er']]
    base=cv2.imread(f'{R}/art/face/{c}.png').astype(np.float32); bl,col=blank(base,ex,ey,rx,ry,0); L={}; os.makedirs(f'{R}/art/mouth/{c}',exist_ok=True); prev=[]
    for v in SH:
        if (c,v) in {('denise','round'),('denise','teeth')}: continue
        f=f'{R}/art/mouthsrc/{c}_{v}.png'
        if not os.path.exists(f): continue
        z=Z.get(f'{c}_{v}',Z.get(c)); cx,cy,ZX,ZY=z if z else (mx,my+.35*ry,rx*2.0,max(ry*2.2,rx*.8))
        im=cv2.imread(f).astype(np.float32); yy,xx=np.mgrid[0:384,0:384]; zone=((xx-cx)/ZX)**2+((yy-cy)/ZY)**2<1
        bgc=np.median(np.concatenate([im[:24,:24].reshape(-1,3),im[:24,-24:].reshape(-1,3)]),0); isbg=(np.abs(im-bgc).max(2)<20)&(np.abs(bgc-col).max()>34) if c not in('barb','karen','timmy','craig','wendell') else np.zeros((384,384),bool)
        isbg=cv2.morphologyEx(isbg.astype(np.uint8),cv2.MORPH_OPEN,np.ones((5,5),np.uint8))>0; zone&=~isbg
        P=im[zone&(im.sum(2)>.55*col.sum())]; H=(P//14).astype(int); key_=H[:,0]*400+H[:,1]*20+H[:,2]; u,n_=np.unique(key_,return_counts=True); dist=np.array([np.abs(P[key_==q].mean(0)-col).max() for q in u]); n_=np.where(dist<85,n_,0); skin=np.median(P[key_==u[n_.argmax()]],0)
        near=np.exp(-(np.abs(im-skin).max(2)/40.)**2)[...,None]; im=np.clip(im+(col-skin)*near,0,255).astype(np.float32); skin=col
        d=np.abs(cv2.GaussianBlur(im,(0,0),.8)-cv2.GaussianBlur(bl,(0,0),.8)).max(2); ds=np.abs(im-skin).max(2); m=((d>38)&(ds>30)&zone).astype(np.uint8)
        m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)); n,lb,st,ce=cv2.connectedComponentsWithStats(m); keep=np.zeros_like(m)
        rim=zone&~(cv2.erode(zone.astype(np.uint8),np.ones((5,5),np.uint8))>0); big_=max([st[i,4] for i in range(1,n)]+[1])
        for i in range(1,n):
            if st[i,4]>40 and (st[i,4]>.35*big_ or not (rim&(lb==i)).any()): keep[lb==i]=1
        cn,_=cv2.findContours(keep,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); fill=np.zeros_like(m); cv2.drawContours(fill,cn,-1,1,-1)
        if c=='denise' and v!='closed' and cn: cv2.fillConvexPoly(fill,cv2.convexHull(np.vstack([q for q in cn])),1)
        fill=cv2.dilate(fill,np.ones((3,3),np.uint8))&(~isbg).astype(np.uint8); ys,xs=np.where(fill)
        if len(xs)<20: print('empty',c,v); continue
        big=upscale(im.astype(np.uint8),S); al=cv2.GaussianBlur(cv2.resize(fill*255,(384*S,384*S),interpolation=cv2.INTER_LINEAR),(0,0),1.3); p=6; X0,Y0,X1,Y1=max(0,xs.min()-p)*S,max(0,ys.min()-p)*S,(xs.max()+p)*S,(ys.max()+p)*S
        cut=np.dstack([big,al])[Y0:Y1,X0:X1]; cv2.imwrite(f'{R}/art/mouth/{c}/{v}.png',cut); ov=OV.get(f'{c}_{v}'); L[v]=([float((X1-X0)/2),float((Y1-Y0)*.2),1/(k*S)*ov[0]] if ov else [float(mx*S-X0),float(my*S-Y0),1/(k*S)])+[float(v2) for v2 in col]
        q=bl.copy(); aa=al[::S,::S,None]/255.; q=q*(1-aa)+im*aa; prev.append(np.hstack([im,q]))
    json.dump(L,open(f'{R}/art/mouth/{c}/lib.json','w'))
    if prev:
        z=np.zeros_like(prev[0]); prev=(prev+[z]*6)[:6]; cv2.imwrite(f'{R}/probe/mo_{c}.png',np.vstack([np.hstack(prev[:3]),np.hstack(prev[3:])]))
