"""which parts of the car picture are glass or outdoors: flood filled between the ink lines"""
import cv2,numpy as np; R='/tmp/claude-0/s/580219458783/scratchpad/derry/'
a=cv2.imread(R+'art/bg/buick_in.png'); H,W=a.shape[:2]; g=cv2.cvtColor(a,cv2.COLOR_BGR2GRAY); ink=(g<118).astype(np.uint8); ink=cv2.morphologyEx(ink,cv2.MORPH_CLOSE,np.ones((5,5)))
free=(1-ink).astype(np.uint8); n,L,st,_=cv2.connectedComponentsWithStats(free,connectivity=4); m=np.zeros((H,W),np.uint8)
for x,y in ((700,320),(1250,320),(600,400),(870,430),(1130,430),(100,60),(1850,60),(600,60),(1300,60),(300,350),(200,470),(1600,350),(1680,480),(60,560),(1860,560),(1880,300),(40,300),(960,360),(520,400),(1390,400)):
    l=L[y,x]; print((x,y),l and st[l][4],end=' ')
    if l and st[l][4]<700000: m[L==l]=1
m=cv2.dilate(m,np.ones((5,5))); b=a.astype(int); bx=np.zeros_like(m); bx[318:452,905:1005]=1; tree=((b[...,1]-b[...,2]>9)|(g<150))&(bx>0); tree=cv2.morphologyEx(tree.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((9,9))); m[tree>0]=0 ; m=cv2.GaussianBlur(m*255,(0,0),1.1); cv2.imwrite(R+'art/bg/buick_mask.png',np.dstack([m*0+255]*3+[m]))
