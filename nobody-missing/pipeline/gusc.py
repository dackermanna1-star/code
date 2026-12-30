"""match the side-view jacket (drawn olive) to the brown of Gus's front drawing"""
import cv2,numpy as np
R='/tmp/claude-0/s/580219458783/scratchpad/derry'
def jk(im,y0,y1):
    h=cv2.cvtColor(im[...,:3],cv2.COLOR_BGR2HSV).astype(np.float32); y=np.arange(im.shape[0])[:,None]
    return h,(im[...,3]>200)&(h[...,0]>8)&(h[...,0]<42)&(h[...,1]>95)&(h[...,2]>45)&(y>y0)&(y<y1)
f=cv2.imread(R+'/out/k_gus_W.png',-1); s=cv2.imread(R+'/out/k_gus_side_1.png',-1)
hf,mf=jk(f,640,1060); hs,ms=jk(s,520,1160); a=np.median(hf[mf],0); b=np.median(hs[ms],0); print('front',a,'side',b)
lab=cv2.cvtColor(s[...,:3],cv2.COLOR_BGR2LAB).astype(np.float32); lf=cv2.cvtColor(f[...,:3],cv2.COLOR_BGR2LAB).astype(np.float32); d=np.median(lf[mf],0)-np.median(lab[ms],0); print('dLab',d)
y=np.arange(s.shape[0])[:,None]; w=((hs[...,0]>16)&(hs[...,0]<46)&(y>520)&(y<1160)).astype(np.float32)*np.clip((hs[...,1]-60)/50,0,1)
sk=np.zeros(s.shape[:2],np.uint8); [cv2.fillPoly(sk,[np.array(p)],1) for p in ([(560,1085),(700,1060),(730,1260),(560,1260)],[(900,1050),(1010,1050),(1010,1220),(900,1220)],[(690,440),(800,440),(800,560),(690,520)])]
w[sk>0]=0; w=cv2.GaussianBlur(w,(0,0),1.6)[...,None]; o=np.clip(lab+d*w*np.array([1,1,1]),0,255).astype(np.uint8); s[...,:3]=cv2.cvtColor(o,cv2.COLOR_LAB2BGR); 
hd=np.zeros(s.shape[:2],np.uint8); cv2.fillPoly(hd,[np.array([(450,440),(690,440),(700,500),(748,556),(700,556),(640,543),(585,538),(545,548),(515,565),(484,594),(452,565)])],1)
h=cv2.cvtColor(s[...,:3],cv2.COLOR_BGR2HSV); w=(hd>0)&(h[...,2]>62)&(h[...,1]>22); w=cv2.GaussianBlur(cv2.dilate(w.astype(np.uint8),np.ones((3,3))).astype(np.float32)*hd,(0,0),1.5)[...,None]
L=cv2.cvtColor(s[...,:3],cv2.COLOR_BGR2LAB).astype(np.float32); t=L.copy(); t[...,1]=127; t[...,2]=124; s[...,:3]=cv2.cvtColor(np.clip(t*w+L*(1-w),0,255).astype(np.uint8),cv2.COLOR_LAB2BGR); cv2.imwrite(R+'/out/k_gus_sidec.png',s)
