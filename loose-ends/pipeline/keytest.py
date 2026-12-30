import sys; sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/tools'); import cv2,numpy as np; from sprites import key
o=[]; H=int(sys.argv[2])
for f in sys.argv[3:]:
    k=key(cv2.imread(f)); a=k[...,3:]/255.; q=(k[...,:3]*a+np.array([200,120,230])*(1-a)).astype(np.uint8); o.append(cv2.resize(q,(int(q.shape[1]*H/q.shape[0]),H),interpolation=cv2.INTER_AREA))
cv2.imwrite(sys.argv[1],np.hstack(o))
