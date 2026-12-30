"""doormat typo: FEOT -> FEET (paint out the O, copy the E beside it)"""
import cv2,numpy as np
P='/tmp/claude-0/s/580219458783/scratchpad/art/bgx/porch.png'; im=cv2.imread(P); X=817;Y=1076; q=lambda v:int(v/1.2)
x0,x1,y0,y1=X+q(728),X+q(832),Y+q(212),Y+q(316); tx,ty=X+q(190),Y+q(316)
w,h=x1-x0,y1-y0; src=im[Y+q(100):Y+q(100)+h, X+q(815):X+q(815)+w].copy()                        # bare coir right of WIPE
src=np.hstack([src[:,:w*45//100],src[:,:w*45//100][:,::-1],src[:,:w-2*(w*45//100)]])
m=np.zeros((h,w),np.float32); cv2.ellipse(m,(w//2,h//2),(int(w*.47),int(h*.47)),0,0,360,1,-1); m=cv2.GaussianBlur(m,(0,0),4)[...,None]
ring=im[y0:y1,x0:x1][:4].reshape(-1,3).astype(np.float32).mean(0); s=src.astype(np.float32); s+=ring-s.reshape(-1,3).mean(0); r=im[y0:y1,x0:x1].astype(np.float32); im[y0:y1,x0:x1]=(r*(1-m)+s*m).clip(0,255)
ex0,ex1,ey0,ey1=X+q(622),X+q(724),Y+q(214),Y+q(312); E=im[ey0:ey1,ex0:ex1].astype(np.float32); lum=E.mean(2); g=((lum>185)|(lum<75)).astype(np.uint8); g=cv2.morphologyEx(g,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)); mk=cv2.GaussianBlur(cv2.dilate(g,np.ones((3,3),np.uint8)).astype(np.float32),(0,0),1)[...,None]
dx=q(106); d=im[ey0:ey1,ex0+dx:ex1+dx].astype(np.float32); im[ey0:ey1,ex0+dx:ex1+dx]=(d*(1-mk)+E*mk).clip(0,255); cv2.imwrite(P,im)
cv2.imwrite('probe/m.png',cv2.resize(im[Y:Y+340,X:X+916],None,fx=.8,fy=.8))
