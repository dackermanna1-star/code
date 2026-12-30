"""contact sheet: sheet.py out.png cols cell files..."""
import sys,cv2,numpy as np,os
o,c,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); F=[f for f in sys.argv[4:] if os.path.exists(f)]; cells=[]
for f in F:
    im=cv2.imread(f,cv2.IMREAD_UNCHANGED)
    if im.ndim==3 and im.shape[2]==4: a=im[...,3:]/255.; im=(im[...,:3]*a+np.array([200,170,220])*(1-a)).astype(np.uint8)
    im=im[...,:3]; k=w/im.shape[1]; im=cv2.resize(im,(w,int(im.shape[0]*k)),interpolation=cv2.INTER_AREA); cells.append((os.path.basename(f)[:-4],im))
h=max(i.shape[0] for _,i in cells); S=np.full(((len(cells)+c-1)//c*(h+18),c*w,3),40,np.uint8)
for n,(t,i) in enumerate(cells):
    y,x=n//c*(h+18),n%c*w; S[y+18:y+18+i.shape[0],x:x+w]=i; cv2.putText(S,t,(x+4,y+13),0,.45,(255,255,255),1,cv2.LINE_AA)
cv2.imwrite(o,S)
