import sys,numpy as np,OpenEXR,cv2
def load(p):
    f=OpenEXR.File(p); out={}
    for part in f.parts:
        for k,c in part.channels.items(): out[k]=c.pixels
    return out
def tm(x,e=1.):
    x=x*e; a=np.array([[.59719,.35458,.04823],[.076,.90834,.01566],[.0284,.13383,.83777]],np.float32); b=np.array([[1.60475,-.53108,-.07367],[-.10208,1.10813,-.00605],[-.00327,-.07276,1.07602]],np.float32); v=x@a.T; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.432951)+.238081); v=np.clip(v@b.T,0,1); return np.where(v<.0031308,v*12.92,1.055*v**(1/2.4)-.055)
if __name__=='__main__':
    out=sys.argv[1]; cols=int(sys.argv[2]); ims=[]
    for p in sys.argv[3:]:
        d=load(p); k=[x for x in d if 'Combined' in x][0]; ims.append((tm(d[k][...,:3].astype(np.float32))*255).astype(np.uint8)[...,::-1])
        if len(ims)==1: print({a:(b.shape,b.dtype) for a,b in d.items()})
    h,w=ims[0].shape[:2]
    while len(ims)%cols: ims.append(np.zeros_like(ims[0]))
    cv2.imwrite(out,np.vstack([np.hstack(ims[i:i+cols]) for i in range(0,len(ims),cols)]))
