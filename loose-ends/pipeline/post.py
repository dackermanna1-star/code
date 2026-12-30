"""finish generated stills: post.py bg|cut|title|props [names…]  (upscale, grade lightly, key props)"""
import sys,os,glob,cv2,numpy as np; sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/tools'); from sprites import upscale,key,bbox; from rig import edgekey
R='/tmp/claude-0/s/580219458783/scratchpad'
def grain(im,a=5,seed=0):                                                                     # paper tooth so flats are never dead
    g=np.random.default_rng(seed).normal(0,1,im.shape[:2]).astype(np.float32); g=cv2.GaussianBlur(g,(0,0),1.1)*2.2; return (im.astype(np.float32)+g[...,None]*a).clip(0,255).astype(np.uint8)
def redden(d):
    im=cv2.imread(d).astype(np.float32); r=im[...,2]; o=np.maximum(im[...,0],im[...,1]); k=np.clip((r-o-12)/40,0,1)[...,None]; t=np.dstack([o*.30,o*.26,r*.88]); cv2.imwrite(d,(im*(1-k)+t*k).clip(0,255).astype(np.uint8))
def deckle(im):
    """paintings come with a ragged paper border: find it and crop inside it, keeping the aspect"""
    h,w=im.shape[:2]; mn=im.min(2).astype(np.float32); pale=lambda a:(a>222).mean()
    if max(pale(mn[:4]),pale(mn[-4:]),pale(mn[:,:4]),pale(mn[:,-4:]))<.5: return im
    k=0
    for q in np.arange(.01,.07,.004):
        x,y=int(w*q),int(h*q); e=[mn[y:y+3,x:w-x],mn[h-y-3:h-y,x:w-x],mn[y:h-y,x:x+3],mn[y:h-y,w-x-3:w-x]]
        if max(pale(a) for a in e)<.06: k=q+.006; break
    else: k=.05
    x,y=int(w*k),int(h*k); return im[y:h-y,x:w-x]
def plate(src,dst,s=2,g=3.2):
    im=deckle(cv2.imread(src)); u=upscale(im,s); lz=cv2.resize(im,(u.shape[1],u.shape[0]),interpolation=cv2.INTER_LANCZOS4); u=cv2.addWeighted(u,.72,lz,.28,0); cv2.imwrite(dst,grain(u,g))
def prop(src,dst):
    im=cv2.imread(src); s=key(im); S=upscale(im,3); al=cv2.resize(s[...,3],(S.shape[1],S.shape[0]),interpolation=cv2.INTER_CUBIC); B,al=edgekey(im,s,S,al)
    x0,y0,x1,y1=bbox(al,4); x1,y1=min(x1,S.shape[1]),min(y1,S.shape[0]); cv2.imwrite(dst,np.dstack([B,al])[y0:y1,x0:x1].clip(0,255).round().astype(np.uint8))
def hell(src,dst):
    """the kitchen after Craig opens the mouth to hell: same painting, lit from below in red"""
    im=cv2.imread(src).astype(np.float32); h,w=im.shape[:2]; l=im@np.float32([.114,.587,.299]); yy,xx=np.mgrid[0:h,0:w].astype(np.float32); up=np.clip((yy/h-.1)/.9,0,1)**1.3; g=np.exp(-(((xx/w-.5)/.42)**2+((yy/h-.72)/.5)**2)); k=(.18+.55*up+.75*g)[...,None]
    o=np.dstack([l*.16+im[...,0]*.10,l*.20+im[...,1]*.10,l*.92+im[...,2]*.22])*k*1.45; o+=np.dstack([g*4,g*16,g*52]); vg=1-.55*np.clip(((xx/w-.5)**2*2.4+(yy/h-.5)**2*2.2),0,1)[...,None]; cv2.imwrite(dst,(o*vg).clip(0,255).astype(np.uint8))
if __name__=='__main__':
    k=sys.argv[1]; only=sys.argv[2:]; S,D={'bg':('bg','bgx'),'cut':('cut','cutx'),'title':('title','titlex'),'props':('propsrc','props')}[k]; os.makedirs(f'{R}/art/{D}',exist_ok=True)
    for f in sorted(glob.glob(f'{R}/art/{S}/*.png')):
        n=os.path.basename(f)[:-4]; d=f'{R}/art/{D}/{n}.png'
        if n.endswith('.tmp') or (only and n not in only) or (not only and os.path.exists(d) and os.path.getmtime(d)>os.path.getmtime(f)): continue
        (prop if k=='props' else plate)(f,d); print(k,n,flush=True)
        if k=='title' and n=='thread': redden(d)
        if k=='bg' and n=='kitchen': hell(d,f'{R}/art/bgx/kitchen_hell.png')
