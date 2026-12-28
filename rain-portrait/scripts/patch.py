import sys,numpy as np; from PIL import Image
def patch(base,out_,items):
    A=np.asarray(Image.open(base).convert('RGB')).astype(np.float32); H,W=A.shape[:2]; out=A.copy()
    for f,(x0,y0,x1,y1) in items:
        P=np.asarray(Image.open(f).convert('RGB')).astype(np.float32); h,w=P.shape[:2]; best=None; ed=np.zeros((h,w),bool); ed[:14]=ed[-14:]=True; ed[:,:14]=ed[:,-14:]=True
        for dy in range(-3,4):
            for dx in range(-3,4):
                X,Y=int(x0*W)+dx,int(y0*H)+dy; e=np.abs(A[Y:Y+h,X:X+w]-P)[ed].mean(); best=min(best,(e,X,Y)) if best else (e,X,Y)
        e,X,Y=best; yy,xx=np.mgrid[0:h,0:w]; m=np.minimum(np.minimum(xx,w-1-xx),np.minimum(yy,h-1-yy)); a=np.clip(m/24.,0,1)[...,None]; a=a*a*(3-2*a)
        out[Y:Y+h,X:X+w]=out[Y:Y+h,X:X+w]*(1-a)+P*a; print(f,P.shape,'at',X,Y,'edge diff',round(float(e),2))
    Image.fromarray(np.uint8(np.clip(out+.5,0,255))).save(out_)
PATCHES={ # shot: [(patch image, crop as fractions of the frame)]
 'hero':[('hp1',(.44,.02,.57,.34)),('hp2',(.47,.52,.53,.62))],
 'port':[('pp',(.27,.17,.68,.52))],
 'hand':[('hap',(.26,.30,.55,.96))],
 'back':[('bp1',(.50,.57,.60,.76)),('bp2',(.79,.74,.88,.96))],
 'wide':[('wp',(.465,.36,.535,.50))],
}
if __name__=='__main__':
    for n in sys.argv[1:] or PATCHES: patch(f'final/{n}.png',f'final/{n}_fixed.png',[(f'final/{f}.png',c) for f,c in PATCHES[n]])
