"""annotation sheet with pixel grid: ann.py out.png files... (native pixels, 1.4x)"""
import sys,cv2,numpy as np
K=1.5; o=[]
for f in sys.argv[2:]:
    im=cv2.imread(f); h,w=im.shape[:2]; b=cv2.resize(im,None,fx=K,fy=K,interpolation=cv2.INTER_CUBIC)
    for v in range(0,max(w,h),20):
        c=(255,0,255) if v%100==0 else (190,120,190); th=1
        if v<w: cv2.line(b,(int(v*K),0),(int(v*K),b.shape[0]),c,th) if v%100==0 else cv2.line(b,(int(v*K),0),(int(v*K),7),c,1)
        if v<h: cv2.line(b,(0,int(v*K)),(b.shape[1],int(v*K)),c,th) if v%100==0 else cv2.line(b,(0,int(v*K)),(7,int(v*K)),c,1)
        if v%100==0:
            if v<w: cv2.putText(b,str(v),(int(v*K)+2,12),0,.42,(0,0,200),1,cv2.LINE_AA)
            if v<h: cv2.putText(b,str(v),(2,int(v*K)-3),0,.42,(0,0,200),1,cv2.LINE_AA)
    # fine ticks every 50
    for y in range(50,h,100):
        for x in range(0,w,50): cv2.drawMarker(b,(int(x*K),int(y*K)),(255,0,255),cv2.MARKER_CROSS,6,1)
    for y in range(0,h,100):
        for x in range(50,w,100): cv2.drawMarker(b,(int(x*K),int(y*K)),(255,0,255),cv2.MARKER_CROSS,6,1)
    cv2.putText(b,f.split('/')[-1][:-4],(60,b.shape[0]-8),0,.6,(0,0,0),2,cv2.LINE_AA); o.append(b)
H=max(b.shape[0] for b in o); cv2.imwrite(sys.argv[1],np.hstack([cv2.copyMakeBorder(b,0,H-b.shape[0],0,6,0) for b in o]))
