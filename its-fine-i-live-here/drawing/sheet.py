"""contact sheet: sheet.py out.jpg cols thumbwidth files..."""
import sys,cv2,numpy as np,os
out,c,tw=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); T=[]
for f in sys.argv[4:]:
    im=cv2.imread(f); th=int(tw*im.shape[0]/im.shape[1]); im=cv2.resize(im,(tw,th),interpolation=cv2.INTER_AREA); cv2.putText(im,os.path.basename(f)[:-4],(6,th-8),0,.5,(0,0,255),1,cv2.LINE_AA); T.append(im)
h=max(t.shape[0] for t in T); T=[cv2.copyMakeBorder(t,0,h-t.shape[0],0,0,cv2.BORDER_CONSTANT) for t in T]; T+=[np.zeros_like(T[0])]*((-len(T))%c)
cv2.imwrite(out,np.vstack([np.hstack(T[i:i+c]) for i in range(0,len(T),c)]),[1,88])
