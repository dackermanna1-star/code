# Cuts real pinned butterflies (museum photographs, CC0) out of their backgrounds and lays the right-hand wings of each,
# upper side and under side, into one sheet. usage: python3 -I butterflies.py <raw dir> <index.json> <out dir> name=file ...
import sys,json,cv2,numpy as np
raw,idx,out=sys.argv[1:4]; T=256; items=[a.split('=') for a in sys.argv[4:]]
def cut(im,glass,soft=True):
    h,w=im.shape[:2]; lab=cv2.cvtColor(im,cv2.COLOR_BGR2LAB).astype(np.float32)
    # background varies smoothly: fit it from the border
    m=np.zeros((h,w),bool); b=max(6,w//28); m[:b]=m[:, :b]=m[:, -b:]=True; yy,xx=np.mgrid[0:h,0:w]; X=np.stack([np.ones(h*w),xx.ravel()/w,yy.ravel()/h,(xx.ravel()/w)**2,(yy.ravel()/h)**2,(xx*yy).ravel()/w/h],1); bg=np.zeros_like(lab)
    for c in range(3): k,*_=np.linalg.lstsq(X[m.ravel()],lab[...,c].ravel()[m.ravel()],rcond=None); bg[...,c]=(X@k).reshape(h,w)
    d=np.sqrt((((lab-bg)*[.7,1.25,1.25])**2).sum(2)); g=np.full((h,w),cv2.GC_PR_BGD,np.uint8); g[d>26]=cv2.GC_PR_FGD; g[d>52]=cv2.GC_FGD; g[d<9]=cv2.GC_BGD; g[:b//2]=g[:, :b//2]=g[:, -b//2:]=cv2.GC_BGD
    # cast shadows keep the cloth's hue: grow the background through them
    bl=cv2.cvtColor(cv2.GaussianBlur(im,(3,3),0),cv2.COLOR_BGR2LAB).astype(np.float32); A,B=bl[...,1]-128,bl[...,2]-128; bc=np.median(bg.reshape(-1,3),0); cloth=bc[2]-128<-6; ch=np.hypot(A,B)
    if cloth and not glass and soft:
        like=((B<-5.5)&(A<5)&(ch<27)&(bl[...,0]<bc[0]+16)|(bl[...,0]<16)&(B<-3.5)&(A<3)).astype(np.uint8); like=cv2.morphologyEx(like,cv2.MORPH_OPEN,np.ones((3,3),np.uint8)); n,l=cv2.connectedComponents(like); rim=np.unique(np.concatenate([l[:3].ravel(),l[:, :3].ravel(),l[:, -3:].ravel(),l[-4:].ravel()])); sh=np.isin(l,rim[rim>0]); g[sh]=cv2.GC_BGD; d=np.where(sh,0,d)
    if not glass: cv2.grabCut(im,g,None,np.zeros((1,65)),np.zeros((1,65)),4,cv2.GC_INIT_WITH_MASK)
    f=((g==1)|(g==3)).astype(np.uint8)
    if cloth and not glass: f[(B<-7)&(A<4)&(ch<26)&(d<(40 if soft else 20))&(bl[...,0]<bc[0]+6)&(cv2.blur(np.abs(cv2.Laplacian(bl[...,0],cv2.CV_32F)),(7,7))<1.6)]=0
    f=cv2.morphologyEx(f,cv2.MORPH_OPEN,np.ones((3,3),np.uint8)); n,l,s,_=cv2.connectedComponentsWithStats(f); k=1+np.argmax(s[1:,4]); big=(l==k).astype(np.uint8)
    full=cv2.morphologyEx(big,cv2.MORPH_CLOSE,np.ones((91,91) if glass else (5,5),np.uint8)); inv=cv2.copyMakeBorder(full,4,4,4,4,cv2.BORDER_CONSTANT,value=0); ff=np.zeros((h+10,w+10),np.uint8); cv2.floodFill(inv,ff,(0,0),2); inv=inv[4:-4,4:-4]; full=(inv!=2).astype(np.uint8)
    a=cv2.GaussianBlur(full.astype(np.float32),(3,3),0)
    return a,d,s[k],bg
# scraps of cloth that sit between wing and body, traced by hand in tile coordinates: (tile, side) -> outline
TRIM={('achilles',0):[[(0,0),(.3,0),(.3,.17),(.22,.27),(.1,.42),(0,.48)]],('achilles',1):[[(0,0),(.25,0),(.2,.3),(.08,.45),(0,.5)]],('owlbf',0):[[(0,0),(.55,0),(.3,.15),(.17,.31),(.06,.47),(0,.47)]],('owlbf',1):[[(0,0),(.5,0),(.3,.14),(.17,.29),(.06,.43),(0,.45)]],
 ('longwing',0):[[(0,0),(.5,0),(.28,.28),(.05,.44),(0,.44)],[(.05,.66),(.2,.85),(.38,.97),(.5,1),(.05,1)]],('longwing',1):[[(0,0),(.5,0),(.28,.25),(.05,.44),(0,.44)],[(.05,.7),(.25,.88),(.45,.97),(.55,1),(.05,1)]],('malachite',1):[[(.03,.7),(.2,.86),(.5,.97),(.5,1),(0,1)]]}
sheet=np.zeros((T*4,T*8,4),np.uint8); meta=[]
for n,(name,fl) in enumerate(items):
    im=cv2.imread(f'{raw}/{fl}.jpg'); H,W=im.shape[:2]
    # dorsal above, ventral below, ruler between: find ruler rows by brightness, else split by thirds
    k0,k1=(.378,.806) if 'Caligo' in fl else (.366,.775) if 'Philaethria' in fl else (.376,.79); parts=[im[:int(H*k0)],im[int(H*.415):int(H*k1)]]; glass=name.startswith('glass'); res=[]
    for p in parts: a,d,s,bg=cut(p,glass,'Catonephele' not in fl); ys,xs=np.where(a>.5); res.append((p,a,d,ys.min(),ys.max(),xs.min(),xs.max()))
    (p,a,d,y0,y1,x0,x1)=res[0]; span=x1-x0; tall=y1-y0; meta.append(dict(name=name,file=fl,aspect=round(float(tall/(span/2)),3)))
    if glass: res[0]=res[1]
    for side,(p,a,d,y0,y1,x0,x1) in enumerate(res):
        # body line = brightness-weighted symmetric centre
        best,bc=-1,(x0+x1)/2
        for c in np.linspace((x0+x1)/2-span*.06,(x0+x1)/2+span*.06,41):
            r=int(min(c-x0,x1-c)); ci=int(c); A=a[y0:y1,ci-r:ci]; B=a[y0:y1,ci:ci+r][:, ::-1]; sc=(A*B).sum()/max(1,np.maximum(A,B).sum());
            if sc>best: best,bc=sc,c
        ci=int(round(bc)); w=x1-ci; r=p[y0:y1+1,ci:x1+1]; al=a[y0:y1+1,ci:x1+1].copy()
        if glass: dd=d[y0:y1+1,ci:x1+1]; al*=np.clip(.10+(dd-8)/26,.10,1)
        o=cv2.resize(r,(T-6,T-6),interpolation=cv2.INTER_AREA); al=cv2.resize(al,(T-6,T-6),interpolation=cv2.INTER_AREA); solid=(al>.6 if not glass else al>.45).astype(np.uint8); col=o.copy(); hole=(1-cv2.erode(solid,np.ones((3,3),np.uint8))).astype(np.uint8); col=cv2.inpaint(col,hole*255,3,cv2.INPAINT_TELEA) if glass else np.where(cv2.dilate(solid,np.ones((1,1),np.uint8))[...,None]>0,col,cv2.inpaint(col,hole*255,4,cv2.INPAINT_TELEA))
        t=sheet[(n//4)*T:(n//4)*T+T,((n%4)*2+side)*T:((n%4)*2+side)*T+T]; t[3:T-3,3:T-3,:3]=col[...,::-1]; t[3:T-3,3:T-3,3]=(np.clip(al,0,1)*255).astype(np.uint8)
        for q in TRIM.get((name,side),[]): m=np.zeros((T,T),np.uint8); cv2.fillPoly(m,[np.int32(np.array(q)*T)],1); t[...,3][m>0]=0; t[...,:3][m>0]=0
        # bleed the edge colour into the gutter
        k=t[...,3]==0; t[...,:3]=cv2.inpaint(t[...,:3].copy(),k.astype(np.uint8)*255,3,cv2.INPAINT_TELEA)
from PIL import Image; I=Image.fromarray(sheet,'RGBA'); I.save(f'{out}/butterflies.png'); json.dump(meta,open(f'{out}/butterflies.json','w')); print(meta)
