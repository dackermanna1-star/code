"""hospital_flat: same painting, dead patient (heartbeat trace repainted as a flat line)"""
import cv2,numpy as np; X='/tmp/claude-0/s/580219458783/scratchpad/art/bgx/'
im=cv2.imread(X+'hospital.png'); x0,y0,x1,y1=1960,372,2088,440; r=im[y0:y1,x0:x1]; g=r.max(2); ys,xs=np.where(g>95); print('trace px',len(ys),xs.min()+x0,xs.max()+x0,ys.min()+y0,ys.max()+y0)
m=np.zeros(im.shape[:2],np.uint8); m[y0:y1,x0:x1]=(cv2.dilate((g>58).astype(np.uint8),np.ones((3,3),np.uint8),iterations=2))*255; out=cv2.inpaint(im,m,5,cv2.INPAINT_TELEA)
rng=np.random.RandomState(2); P=[(x,int(424-(x-1958)*.085+rng.uniform(-.8,.8))) for x in range(1958,2084,9)]; cv2.polylines(out,[np.int32(P)],False,(196,214,204),3,cv2.LINE_AA); cv2.imwrite(X+'hospital_flat.png',out)
c=lambda q:cv2.resize(q[280:570,1890:2220],None,fx=2.4,fy=2.4,interpolation=cv2.INTER_CUBIC); cv2.imwrite('/tmp/claude-0/s/580219458783/scratchpad/probe/t.png',np.hstack([c(im),c(out)]))
