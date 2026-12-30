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
    """paint skin over an ellipse, sampling the flat colour around it"""
    h,w=im.shape[:2]; m=np.zeros((h,w),np.uint8); cv2.ellipse(m,(int(cx),int(cy)),(int(rx),int(ry)),rot,0,360,255,-1,cv2.LINE_AA)
    ring=cv2.dilate(m,np.ones((9,9),np.uint8))>0; ring&=m==0; px=im[ring]; l=px.astype(int).sum(1); px=px[l>np.percentile(l,35)]; col=np.median(px,0)
    a=cv2.GaussianBlur(m,(0,0),1.6)[...,None]/255.; return im*(1-a)+np.float32(col)*a,col
EXT={'denise'}
def build(c,p,A,stand,L):
    dw=A['1']['head'][2]-A['1']['head'][0]
    f=src(c,p); im=cv2.imread(f); a=A[p]; s=key(im); S=upscale(im,UP); al=cv2.resize(s[...,3],(S.shape[1],S.shape[0]),interpolation=cv2.INTER_CUBIC)
    al=np.clip((al.astype(np.float32)-88)*255/(168-88),0,255)                                   # crisp ink edge after upscaling
    K=cv2.resize(s[...,:3],(S.shape[1],S.shape[0]),interpolation=cv2.INTER_CUBIC); near=cv2.dilate((al<250).astype(np.uint8),np.ones((7,7),np.uint8))>0
    B=S.copy(); B[near]=K[near]; 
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
            g=cv2.imread(f'{R}/art/mouth/{c}/{v}.png',cv2.IMREAD_UNCHANGED); k=UP*ms*q[2]; sk=np.float32(q[3:6]) if len(q)>5 else None
            if sk is not None: gg=g[...,:3].astype(np.float32); nr=np.exp(-(np.abs(gg-sk).max(2)/34.)**2)[...,None]; g=np.dstack([(gg+(col-sk)*nr).clip(0,255),g[...,3]]).astype(np.uint8)
            out=over(bl,g,cx,cy,k,rot,q[0],q[1]); rr=max([rx,ry,max(g.shape[:2])*k*.8]+[abs(P(e2[:2])[0]-cx)+e2[2]*UP for e2 in a.get('er2',[])])*1.2; patch(v,out,(cx-rr,cy-rr,cx+rr,cy+rr),over.al if c in EXT else None)
    if a.get('eyes'):
        E=B.copy(); 
        for e in a['eyes']:
            ex,ey=P(e[:2]); rx,ry=e[2]*UP,e[3]*UP; rot=e[4] if len(e)>4 else 0; t=max(4,rx*.16)
            E2,col=blank(E,ex,ey,rx*1.22,ry*1.22,rot); yy,xx=np.mgrid[0:B.shape[0],0:B.shape[1]]; E=E2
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
