"""For each pose: ask for the same face with two other mouths (and shut eyes), then graft only lips/eyelids back onto the original drawing."""
import cv2,json,os,sys,glob,numpy as np
from face import landmarks,OUT,EYEL,EYER
from matte import matte
A="/root/nyc/art"; RAW=A+"/raw/poses"; M=A+"/raw/mouths"; os.makedirs(M,exist_ok=True); os.makedirs(A+"/poses",exist_ok=True)
STILL={"laugh_cover","mimic_yell","exhausted"}          # mouth covered or held: no lip movement
BASE="The exact same graphite pencil drawing of the same woman's face, every line, freckle, hair strand, head angle and shading unchanged, same crop. The only change: "
def geom(n):
    im=cv2.imread(f"{RAW}/{n}.png")[:,:,::-1].copy(); l=landmarks(im)
    if l is None: return im,None,None
    lo,hi=l[OUT].min(0),l[OUT].max(0); w=np.hypot(*(l[61]-l[291])); gap=np.hypot(*(l[13]-l[14]))/max(w,1)
    fh=np.hypot(*(l[10]-l[152])); c=(l[10]+l[152])/2; s=int(np.clip(fh*1.75,200,700)); x=int(np.clip(c[0]-s/2,0,im.shape[1]-s)); y=int(np.clip(c[1]-s/2,0,im.shape[0]-s))
    return im,l,dict(box=[x,y,s],gap=float(gap),fh=float(fh),c=[float(v) for v in c],cat="closed" if gap<.07 else "mid" if gap<.38 else "wide")
def variants(cat):
    return {"closed":{"a":"her eyes are shut with lowered eyelids, and her lips are slightly parted in mid-speech with the same expression.","b":"her mouth is open speaking an 'ah' sound with the same expression, upper teeth visible, dark inside."},
            "mid":{"a":"her eyes are shut with lowered eyelids, and her mouth is closed with her lips resting together.","b":"her mouth is open wider speaking an 'ah' sound, upper teeth visible, dark inside."},
            "wide":{"a":"her eyes are shut with lowered eyelids, and her mouth is closed with her lips pressed together.","b":"her mouth is only half open in mid-word, smaller opening, upper teeth visible."}}[cat]
ROLE={"closed":dict(closed="drawn",mid="a",open="b"),"mid":dict(closed="a",mid="drawn",open="b"),"wide":dict(closed="a",mid="b",open="drawn")}
def queue(names,pri="12"):
    from q import add
    for n in names:
        im,l,g=geom(n)
        if g is None: print("no face",n); continue
        if n in STILL: continue
        x,y,s=g["box"]
        for k,t in variants(g["cat"]).items(): add(pri,f"mouth_{n}_{k}",BASE+t,f"{M}/{n}_{k}.png",512,512,3,[[f"{RAW}/{n}.png",[x,y,x+s,y+s,512,512]]])
        print(n,g["cat"],round(g["gap"],2),g["box"])
def graft(im,l,g,var,which):
    """paste lips or eyelids from the variant crop, registered to the original lines and feathered."""
    x,y,s=g["box"]; v=cv2.resize(var,(s,s),interpolation=cv2.INTER_AREA if s<512 else cv2.INTER_CUBIC); o=im[y:y+s,x:x+s]
    P=l-[x,y]; lv=landmarks(cv2.resize(v,(512,512))); 
    mask=np.zeros((s,s),np.uint8); mw=np.hypot(*(l[61]-l[291]))
    if which=="mouth":
        pts=[P[OUT]]; 
        if lv is not None: pts.append(lv[OUT]*s/512)
        hull=cv2.convexHull(np.concatenate(pts).astype(np.float32).round().astype(np.int32)); cv2.fillConvexPoly(mask,hull,255); r=max(4,int(mw*.20))
    else:
        for E in (EYEL,EYER): cv2.fillConvexPoly(mask,cv2.convexHull(P[E].round().astype(np.int32)),255)
        r=max(4,int(mw*.17))
    mask=cv2.dilate(mask,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,)*2))
    # register on the lines around the change, not inside it
    go,gv=[cv2.GaussianBlur(cv2.cvtColor(q,cv2.COLOR_RGB2GRAY),(0,0),1.2).astype(np.float32) for q in (o,v)]
    ring=((cv2.dilate(mask,np.ones((int(s*.14),)*2))>0)&(mask==0)).astype(np.uint8)*255; W=np.eye(2,3,dtype=np.float32)
    try: cc,W=cv2.findTransformECC(go,gv,W,cv2.MOTION_TRANSLATION,(3,60,1e-5),ring,5)
    except cv2.error: cc=-1
    if abs(W[0,2])>s*.05 or abs(W[1,2])>s*.05: W=np.eye(2,3,dtype=np.float32)
    v=cv2.warpAffine(v,W,(s,s),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    rg=ring>0; v+= (o[rg].astype(np.float32).mean(0)-v[rg].mean(0))      # match paper tone
    a=cv2.GaussianBlur(mask.astype(np.float32)/255,(0,0),max(2,r*.38))[...,None]; out=im.copy(); out[y:y+s,x:x+s]=np.clip(o*(1-a)+v*a,0,255); return out,float(cc)
def build(names):
    ref=geom_ref(); rep=[]
    for n in names:
        im,l,g=geom(n); st={"drawn":im}; cc={}
        if g and n not in STILL and all(os.path.exists(f"{M}/{n}_{k}.png") for k in "ab"):
            V={k:cv2.imread(f"{M}/{n}_{k}.png")[:,:,::-1].copy() for k in "ab"}
            for role,src in ROLE[g["cat"]].items():
                if src!="drawn": st[role],cc[role]=graft(im,l,g,V[src],"mouth")
                else: st[role]=im
            st["blink"],cc["blink"]=graft(im,l,g,V["a"],"eyes")
        save(n,st,g,ref); rep.append((n,g and g["cat"],{k:round(v,2) for k,v in cc.items()}))
    return rep
def geom_ref(): return None
CUS=("cu_",)
def save(n,st,g,ref):
    a=matte(st["drawn"]); cu=n.startswith("cu_"); S=1.34 if cu else 1.045
    adj=json.load(open("/root/nyc/adjust.json")).get(n,{}) if os.path.exists("/root/nyc/adjust.json") else {}
    S*=adj.get("s",1); h,w=a.shape; 
    def up(x): return cv2.resize(x,(int(w*S),int(h*S)),interpolation=cv2.INTER_LANCZOS4 if x.ndim==3 else cv2.INTER_LINEAR)
    al=up(a); H=al.shape[0]; names=[]
    for k,im in st.items():
        u=up(im.astype(np.float32)); b=cv2.GaussianBlur(u,(0,0),1.1); u=np.clip(u+(u-b)*.5,0,255)
        cv2.imwrite(f"{A}/poses/{n}.{k}.png",np.dstack([u[:,:,::-1],np.clip(al,0,1)*255]).astype(np.uint8),[cv2.IMWRITE_PNG_COMPRESSION,3]); names.append(k)
    cx=(g["c"][0] if g else w/2)*S; cx=.5*cx+.5*w/2*S
    dy=int(H-1080) if cu else 0
    json.dump(dict(states=names,cx=cx+adj.get("x",0),dy=(H-1080 if cu else max(0,H-1080-adj.get("crop",0)))+adj.get("y",0),still=n in STILL),open(f"{A}/poses/{n}.json","w"))
if __name__=="__main__":
    names=sys.argv[2].split(",") if len(sys.argv)>2 else [os.path.basename(f)[:-4] for f in sorted(glob.glob(RAW+"/*.png"))]
    if sys.argv[1]=="queue": queue(names)
    else:
        for r in build(names): print(*r)
