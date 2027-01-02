"""Cut the drawn figure out of its blank paper: flood the paper in from the borders, keep everything else."""
import numpy as np, cv2
def matte(rgb, tol=16, grow=5):
    im=cv2.cvtColor(rgb,cv2.COLOR_RGB2LAB).astype(np.float32); h,w=im.shape[:2]
    sm=cv2.bilateralFilter(rgb,9,40,7); L=cv2.cvtColor(sm,cv2.COLOR_RGB2LAB).astype(np.float32)
    top=np.concatenate([L[:h//3,:14].reshape(-1,3),L[:h//3,-14:].reshape(-1,3),L[:10].reshape(-1,3)])
    paper=np.median(top,0); d=np.sqrt((((L-paper)*np.array([1,1.6,1.6]))**2).sum(-1))
    wall=(d>tol).astype(np.uint8)
    wall=cv2.morphologyEx(wall,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
    free=(1-wall).astype(np.uint8)
    n,lab=cv2.connectedComponents(free,connectivity=4)
    edge=set(np.unique(np.concatenate([lab[0],lab[:int(h*.97),0],lab[:int(h*.97),-1]])))-{0}
    bg=np.isin(lab,list(edge))
    fg=(~bg).astype(np.uint8)
    n,lab,st,_=cv2.connectedComponentsWithStats(fg,connectivity=8)
    k=1+np.argmax(st[1:,4]); fg=(lab==k).astype(np.uint8)
    fg=cv2.dilate(fg,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*grow+1,)*2))
    a=cv2.GaussianBlur(fg.astype(np.float32),(0,0),1.4)
    return np.clip((a-.25)/.5,0,1)
