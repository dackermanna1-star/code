"""Denise talks with the mouth from her own 'shock' drawing (small/open) and the dropped jaw from the face redraw (wide). run after mouths.py denise"""
import sys,json,cv2,numpy as np; sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/tools'); from sprites import upscale
from rig import skin_of; from sprites import key
R='/tmp/claude-0/s/580219458783/scratchpad'; D=f'{R}/art/mouth/denise'; L=json.load(open(f'{D}/lib.json')); U=3; H=145/130.
im=cv2.imread(f'{R}/art/pose/denise_shock.png'); S=upscale(im,U); sk=skin_of(im,key(im,nokey=True)[...,3],[148,60,293,205],np.float32([152,188,92]))
pts=np.array([[201,187],[206,179],[212,175],[220,174],[228,177],[233,183],[234,189],[228,191],[215,190],[207,190]],np.float32)*U; m=np.zeros(S.shape[:2],np.uint8); cv2.fillPoly(m,[np.int32(pts)],255); m=cv2.GaussianBlur(m,(0,0),1.6)
x0,y0,x1,y1=196*U,169*U,239*U,196*U; cut=np.dstack([S,m])[y0:y1,x0:x1]; c=(218*U-x0,183*U-y0)
for v,k in (('open',1.0),('small',.66)): cv2.imwrite(f'{D}/{v}.png',cut); L[v]=[float(c[0]),float(c[1]),k/(U*H)]+[float(q) for q in sk]
im=cv2.imread(f'{R}/art/pose/denise_yell.png'); S=upscale(im,U); sk=skin_of(im,key(im,nokey=True)[...,3],[160,60,305,205],np.float32([152,188,92]))
pts=np.array([[202,176],[207,164],[216,158],[227,158],[235,163],[238,177],[235,191],[224,195],[212,194],[206,186]],np.float32)*U; m=np.zeros(S.shape[:2],np.uint8); cv2.fillPoly(m,[np.int32(pts)],255); m=cv2.GaussianBlur(m,(0,0),1.6)
x0,y0,x1,y1=196*U,152*U,244*U,201*U; cut=np.dstack([S,m])[y0:y1,x0:x1]; cv2.imwrite(f'{D}/wide.png',cut); L['wide']=[float(219*U-x0),float(170*U-y0),.8/(U*H)]+[float(q) for q in sk]
L.pop('closed',0); json.dump(L,open(f'{D}/lib.json','w')); print({k:[round(q,2) for q in v] for k,v in L.items()})
