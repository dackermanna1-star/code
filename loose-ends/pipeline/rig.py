"""Rigging: pose drawings -> keyed, inked-up sprites with mouth shapes from each character's drawn lip chart and blink frames.
annotations: art/rig.json {char:{"stand":<full standing height / head width>, pose:{head:[x0,y0,x1,y1], mouth:[cx,cy,w,rot], er:[rx,ry], eyes:[[cx,cy,rx,ry,rot]], foot:[x,y], neck:[x,y,fall], pins:{}, rest:'base'}}}  (source pixels)"""
import sys,os,json,numpy as np,cv2; sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/tools')
from sprites import key,upscale,bbox
R='/tmp/claude-0/s/580219458783/scratchpad'; UP=3
VIS=['closed','small','open','wide','round','teeth','scream','smile','frown']
PICK=json.load(open(f'{R}/art/design_pick.json'))
def src(c,p):
    if p=='1': return f'{R}/art/design2/{PICK[c]}.png'
    for d in ('pose','design2'):
        f=f'{R}/art/{d}/{c}_{p}.png'
        if os.path.exists(f): return f
def lib(c):
    f=f'{R}/art/mouth/{c}/lib.json'; return json.load(open(f)) if os.path.exists(f) else {}
def over(dst,srcim,cx,cy,k,rot,ax,ay):
    """paste premultiplied-less BGRA srcim (anchor ax,ay) into BGR float dst"""
    M=cv2.getRotationMatrix2D((ax,ay),-rot,k); M[0,2]+=cx-ax; M[1,2]+=cy-ay; h,w=dst.shape[:2]
    s=srcim.astype(np.float32); a=s[...,3:]/255; s[...,:3]*=a; q=cv2.warpAffine(s,M,(w,h),flags=cv2.INTER_AREA if k<1 else cv2.INTER_CUBIC,borderValue=(0,0,0,0)); al=q[...,3:].clip(0,255)/255
    over.al=al[...,0]; return q[...,:3].clip(0,255)+dst*(1-al)
def blank(im,cx,cy,rx,ry,rot,seed=0):
    """paint skin over an ellipse: smooth fill diffused in from the surrounding skin (ink and highlights ignored)"""
    h,w=im.shape[:2]; r=int(max(rx,ry)*2.2)+12; X0,Y0,X1,Y1=max(0,int(cx)-r),max(0,int(cy)-r),min(w,int(cx)+r),min(h,int(cy)+r); q=im[Y0:Y1,X0:X1].astype(np.float32)
    m=np.zeros(q.shape[:2],np.uint8); cv2.ellipse(m,(int(cx)-X0,int(cy)-Y0),(int(rx),int(ry)),rot,0,360,255,-1,cv2.LINE_AA)
    kr=max(5,int(min(rx,ry)*.45))|1; ring=(cv2.dilate(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(kr,kr)))>0)&(m==0); px=q[ring]; l=px.sum(1); px=px[l>np.percentile(l,35)]; col=np.median(px,0)
    ok=((np.abs(q-col).max(2)<26)&(m==0)).astype(np.uint8); ok=cv2.erode(ok,np.ones((3,3),np.uint8)).astype(np.float32); sg=max(4.,min(rx,ry)*.55); f=max(1,int(sg/5)); sm=lambda a:cv2.resize(cv2.GaussianBlur(cv2.resize(a,None,fx=1/f,fy=1/f,interpolation=cv2.INTER_AREA),(0,0),sg/f),(q.shape[1],q.shape[0]),interpolation=cv2.INTER_LINEAR)
    wgt=sm(ok)[...,None]+1e-4; fill=(sm(q*ok[...,None])+col*1e-4)/wgt; a=cv2.GaussianBlur(m,(0,0),1.6)[...,None]/255.; out=im.copy(); out[Y0:Y1,X0:X1]=q*(1-a)+fill*a; return out,col
def edgekey(im,s,S,al,spare=6):
    """crisp outline: re-key the band around the silhouette on the super-resolved drawing; the low-res key only says where the outside is"""
    from sprites import key_color
    kc=key_color(im); f=S.astype(np.float32); lab=cv2.cvtColor(S,cv2.COLOR_BGR2LAB).astype(np.float32); kl=cv2.cvtColor(np.uint8([[kc]]),cv2.COLOR_BGR2LAB)[0,0].astype(np.float32)
    lo=al.astype(np.float32)/255; band=cv2.dilate((lo<.98).astype(np.uint8),np.ones((5,5),np.uint8))>0; deep=cv2.erode((lo<.35).astype(np.uint8),np.ones((3,3),np.uint8))>0
    ks=kc.sum(); t=np.clip(((f-0)*kc).sum(2)/(kc*kc).sum(),0,1)                                      # how much key light is left when ink covers it
    hue=np.abs(f/(f.sum(2,keepdims=True)+1)-kc/ks).sum(2); d=np.sqrt((.6*(lab[...,0]-kl[0]))**2+(lab[...,1]-kl[1])**2+(lab[...,2]-kl[2])**2)
    a=np.clip((d-16)/(92-16),0,1); a=np.where(hue<.30,np.minimum(a,np.clip((1-t)*1.25-.12,0,1)),a); a=np.where(deep&(a<.85),np.minimum(a,lo*1.5),a); a=np.where(band,a,1.)
    out=(f-(1-a[...,None])*kc)/np.maximum(a,.15)[...,None]; B=np.where(((a<.995)&band)[...,None],out.clip(0,255),f)
    e=cv2.dilate((a<.99).astype(np.uint8),np.ones((5,5),np.uint8))>0; o=1 if kc[1]>max(kc[0],kc[2]) else None
    if o: lim=np.maximum(B[...,0],B[...,2])+np.where(a<.9,6,spare); B[...,1]=np.where(e,np.minimum(B[...,1],lim),B[...,1])
    else: lim=B[...,1]+14; B[...,0]=np.where(e,np.minimum(B[...,0],lim),B[...,0]); B[...,2]=np.where(e,np.minimum(B[...,2],np.maximum(lim,B[...,2]*.75)),B[...,2])
    m=(a>.4).astype(np.uint8); n,lb,st,_=cv2.connectedComponentsWithStats(m,connectivity=8)
    small=np.isin(lb,[k for k in range(1,n) if st[k,4]<500]); a=np.where(small,0,a); return B,a*255
EXT={'denise'}
SKIN={}                                                                                          # {char:[B,G,R]} filled from art/skin.json: one skin tone per character across all poses
if os.path.exists(f'{R}/art/skin.json'): SKIN=json.load(open(f'{R}/art/skin.json'))
def skin_of(im,al,hd,tgt=None):
    x0,y0,x1,y1=[int(v) for v in hd]; q=im[y0:y1,x0:x1].reshape(-1,3).astype(np.float32); q=q[(al[y0:y1,x0:x1].reshape(-1)>250)&(q.sum(1)>200)]
    H=(q//10).astype(int); k=H[:,0]*900+H[:,1]*30+H[:,2]; u,i,n=np.unique(k,return_inverse=True,return_counts=True); order=np.argsort(-n)
    for j in order[:12]:
        c=np.median(q[i==j],0)
        if tgt is None or np.abs(c-tgt).max()<(125 if tgt[1]>tgt[0]>tgt[2] else 48): return np.median(q[np.abs(q-c).max(1)<14],0)
    return np.median(q[i==order[0]],0)
def reskin(B,sk,tg):
    """move the skin tone (and its anti-aliased ink edges) from sk to tg, leaving other colours alone"""
    f=B.astype(np.float32); s=f.sum(-1,keepdims=True)+1; hue=np.abs(f/s-sk/sk.sum()).sum(-1,keepdims=True); t=s/sk.sum(); w=np.clip((.17-hue)/.09,0,1)*np.clip((1.22-t)/.1,0,1)*np.clip(t,0,1.05); return (f+w*(tg-sk)).clip(0,255)
def build(c,p,A,stand,L):
    dw=A['1']['head'][2]-A['1']['head'][0]
    f=src(c,p); im=cv2.imread(f); a=A[p]; s=key(im,nokey=c!='karen' and (c,p)!=('craig','1')); S=upscale(im,UP); al=cv2.resize(s[...,3],(S.shape[1],S.shape[0]),interpolation=cv2.INTER_CUBIC)
    B,al=edgekey(im,s,S,al,62 if c=='denise' else 6)
    if c in SKIN:
        tg=np.float32(SKIN[c]); sk=skin_of(im,s[...,3],a['head'],tg)
        if 6<np.abs(sk-tg).max()<(125 if c=='denise' else 48) and not a.get('sick'): B=reskin(B,sk,tg)
    for sx,sy,srx,sry in a.get('solid',[]):                                                       # key-coloured things that belong to the drawing (green faces, lenses)
        m_=np.zeros(al.shape,np.uint8); cv2.ellipse(m_,(int(sx*UP),int(sy*UP)),(int(srx*UP),int(sry*UP)),0,0,360,255,-1); m_=m_>0; al=np.where(m_,255.,al); F=S.astype(np.float32)
        if a.get('sick'): hsv=cv2.cvtColor(S,cv2.COLOR_BGR2HSV).astype(np.float32); g_=(hsv[...,0]>28)&(hsv[...,0]<80); hsv[...,0]=np.where(g_,44,hsv[...,0]); hsv[...,1]=np.where(g_,hsv[...,1]*.50,hsv[...,1]); hsv[...,2]=np.where(g_,hsv[...,2]*.86,hsv[...,2]); F=cv2.cvtColor(hsv.clip(0,255).astype(np.uint8),cv2.COLOR_HSV2BGR).astype(np.float32)
        B=np.where(m_[...,None],F,B)
    for w in a.get('wipe',[]): B,_=blank(B,w[0]*UP,w[1]*UP,w[2]*UP,w[3]*UP,w[4] if len(w)>4 else 0)      # drawing mistakes: extra mouths and so on
    if a.get('bluedish'):
        hsv=cv2.cvtColor(B.clip(0,255).astype(np.uint8),cv2.COLOR_BGR2HSV); g_=(hsv[...,0]>48)&(hsv[...,0]<92)&(hsv[...,1]<140)&(hsv[...,1]>25)&(np.arange(B.shape[0])[:,None]>290*UP); L_=hsv[...,2:3].astype(np.float32)/165; B=np.where(g_[...,None],(np.float32([238,214,158])*L_).clip(0,255),B)
    for fr_,to_ in a.get('dye',[]): B=reskin(B,np.float32(fr_),np.float32(to_))
    if 'graft' in a:                                                                              # borrow a detail (an eye) from another pose: [pose,sx,sy,r, dx,dy,r2]
        gp,sx,sy,sr,dx,dy,r2=a['graft']; G=upscale(cv2.imread(src(c,gp)),UP).astype(np.float32); k=r2/sr; M=np.float32([[k,0,(dx-sx*k)*UP],[0,k,(dy-sy*k)*UP]]); g=cv2.warpAffine(G,M,(B.shape[1],B.shape[0]),flags=cv2.INTER_CUBIC); m_=np.zeros(B.shape[:2],np.uint8); cv2.circle(m_,(int(dx*UP),int(dy*UP)),int(r2*UP),255,-1,cv2.LINE_AA); m_=cv2.GaussianBlur(m_,(0,0),1.3)[...,None]/255.; B=(B*(1-m_)+g*m_).clip(0,255)
    for bx in a.get('cut',[]): x0,y0,x1,y1=[int(v*UP) for v in bx]; al[y0:y1,x0:x1]=0           # stray marks
    x0,y0,x1,y1=bbox(al,6); x1,y1=min(x1,S.shape[1]),min(y1,S.shape[0]); B=B[y0:y1,x0:x1].astype(np.float32); al=al[y0:y1,x0:x1]; o=np.array([x0,y0])
    P=lambda q:[float(q[0]*UP-o[0]),float(q[1]*UP-o[1])]
    D=f'{R}/art/sprites/{c}'; os.makedirs(D,exist_ok=True); cv2.imwrite(f'{D}/{p}.png',np.dstack([B,al]).round().astype(np.uint8))
    hd=a['head']; hw=(hd[2]-hd[0])*UP; m=dict(h=float(hw*stand*a.get('sc',1.)),foot=P(a['foot']),head=P([(hd[0]+hd[2])/2,(hd[1]+hd[3])/2]),headh=float((hd[3]-hd[1])*UP),patches={},rest=a.get('rest','base'),pins={k:P(v) for k,v in a.get('pins',{}).items()})
    n=a.get('neck',[(hd[0]+hd[2])/2,hd[3]]); m['ext']=c in EXT; m['neck']=P(n); m['neckfall']=float((n[2] if len(n)>2 else (hd[3]-hd[1])*.3)*UP); m['eyes']=[P(e[:2])+[e[2]*UP,e[3]*UP] for e in a.get('eyes',[])]
    if 'jaw' in a: m['jaw']=P(a['jaw'][:2])+[a['jaw'][2]*UP]
    def patch(name,img,box,pa=None):
        X0,Y0,X1,Y1=[int(v) for v in box]; X0,Y0=max(0,X0),max(0,Y0); X1,Y1=min(B.shape[1],X1),min(B.shape[0],Y1); r=img[Y0:Y1,X0:X1]; d=np.abs(r-B[Y0:Y1,X0:X1]).max(2); k=cv2.GaussianBlur(cv2.dilate((d>5).astype(np.uint8)*255,np.ones((5,5),np.uint8)),(0,0),1.2)
        if pa is not None: k=np.maximum(k*(al[Y0:Y1,X0:X1]/255.),pa[Y0:Y1,X0:X1]*255)
        cv2.imwrite(f'{D}/{p}.{name}.png',np.dstack([r,k]).clip(0,255).round().astype(np.uint8)); m['patches'][name]=[X0,Y0]
    if 'mouth' in a and L:
        cx,cy=a['mouth'][:2]; rot=a.get('mr',0); ms=a.get('ms',1.)*(hd[2]-hd[0])/dw; (cx,cy)=P([cx,cy]); rx,ry=[v*UP for v in a['er']]
        ec=P(a['ec']) if 'ec' in a else (cx,cy); bl,col=blank(B,ec[0],ec[1],rx,ry,rot)
        for e2 in a.get('er2',[]): bl,_=blank(bl,*P(e2[:2]),e2[2]*UP,e2[3]*UP,0)
        for v,q in L.items():
            if c=='denise' and v=='closed': continue
            g=cv2.imread(f'{R}/art/mouth/{c}/{v}.png',cv2.IMREAD_UNCHANGED); k=UP*ms*q[2]; sk=np.float32(q[3:6]) if len(q)>5 else None
            if sk is not None: gg=g[...,:3].astype(np.float32); nr=np.exp(-(np.abs(gg-sk).max(2)/34.)**2)[...,None]; g=np.dstack([(gg+(col-sk)*nr).clip(0,255),g[...,3]]).astype(np.uint8)
            out=over(bl,g,cx,cy,k,rot,q[0],q[1]); rr=max([rx,ry,max(g.shape[:2])*k*.8]+[abs(P(e2[:2])[0]-cx)+e2[2]*UP for e2 in a.get('er2',[])])*1.2; patch(v,out,(cx-rr,cy-rr,cx+rr,cy+rr),over.al if c in EXT else None)
    if a.get('eyes'):
        E=B.copy(); 
        for e in a['eyes']:
            ex,ey=P(e[:2]); rx,ry=e[2]*UP,e[3]*UP; rot=e[4] if len(e)>4 else 0; t=max(4,rx*.16)
            E2,col=blank(E,ex,ey,rx*1.22,ry*1.22,rot)
            if c in('denise','barb'): lm=np.zeros(E.shape[:2],np.uint8); cv2.ellipse(lm,(int(ex),int(ey)),(int(rx*1.12),int(ry*1.15)),rot,0,360,255,-1,cv2.LINE_AA); lm=cv2.GaussianBlur(lm,(0,0),1.2)[...,None]/255.; E2=E*(1-lm)+np.float32(SKIN[c])*(.86 if c=='denise' else .97)*lm
            yy,xx=np.mgrid[0:B.shape[0],0:B.shape[1]]; E=E2
            ov=np.zeros(B.shape[:2],np.uint8); pts=np.array([[ex+rx*u,ey+ry*(.12+.42*(1-u*u))+1.2*np.sin(u*5+ex)] for u in np.linspace(-1.02,1.02,24)])
            for i in range(len(pts)-1): cv2.line(ov,tuple(np.int32(pts[i]*8)),tuple(np.int32(pts[i+1]*8)),255,int(t*(.75+.4*np.sin(i*.35+1))),cv2.LINE_AA,3)
            k=ov[...,None]/255.; E=E*(1-k)+np.float32([18,14,16])*k
        xs=[P(e[:2])[0] for e in a['eyes']]; ys=[P(e[:2])[1] for e in a['eyes']]; r=max(max(e[2],e[3]) for e in a['eyes'])*UP*1.6; patch('blink',E,(min(xs)-r,min(ys)-r,max(xs)+r,max(ys)+r))
    json.dump(m,open(f'{D}/{p}.json','w')); return m
if __name__=='__main__':
    A=json.load(open(f'{R}/art/rig.json')); only=sys.argv[1:]
    for c,d in A.items():
        L=lib(c)
        for p in d:
            if p=='stand' or (only and c not in only and f'{c}_{p}' not in only): continue
            if src(c,p) is None: print('missing',c,p); continue
            f=f'{R}/art/sprites/{c}/{p}.json'
            build(c,p,d,d['stand'],L); print(c,p,flush=True)
