"""bobbie_bun_1 with clothes and neck matched to the approved drawing -> out/k_bobbie_bunc.png"""
from cut import *; O=R+'/out/'
a=cv2.imread(O+'k_bobbie_A_1.png',-1); b=cv2.imread(O+'k_bobbie_bun_1.png',-1); yy,xx=np.mgrid[:b.shape[0],:b.shape[1]]
def m(i,h0,h1): h=cv2.cvtColor(i[...,:3],cv2.COLOR_BGR2HSV); return (h[...,0]>=h0)&(h[...,0]<=h1)&(h[...,1]>70)&(h[...,2]>90)&(i[...,3]>200)&(yy>500)&(yy<1090)
L=lambda i:cv2.cvtColor(i[...,:3],cv2.COLOR_BGR2LAB).astype(np.float32); A,B=L(a),L(b); Q=B.copy()
def sh(d,q): global Q; w=cv2.GaussianBlur(cv2.dilate(q.astype(np.uint8),np.ones((5,5))).astype(np.float32),(0,0),2)[...,None]*np.clip(B[...,:1]/120,0,1); Q=Q+d*w; print(d.round(1),q.sum())
for h in ((40,80),(95,115)): p,q=m(a,*h),m(b,*h); sh(A[p].mean(0)-B[q].mean(0),q)
h=cv2.cvtColor(b[...,:3],cv2.COLOR_BGR2HSV); q=(h[...,0]<34)&(h[...,2]>150)&(xx>560)&(xx<720)&(yy>465)&(yy<585)&(b[...,3]>200); sk=cv2.cvtColor(np.uint8([[[176,206,245]]]),cv2.COLOR_BGR2LAB).astype(np.float32)[0,0]; sh(sk-np.median(B[q],0)-np.array([6,0,0]),q)
b[...,:3]=cv2.cvtColor(Q.clip(0,255).astype(np.uint8),cv2.COLOR_LAB2BGR); cv2.imwrite(O+'k_bobbie_bunc.png',b)
