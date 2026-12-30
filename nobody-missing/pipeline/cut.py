"""Cut one A-pose drawing into rig parts. Config per character: joints + a few cut points, everything else automatic."""
import sys, json, cv2, numpy as np; sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/tools'); sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/derry/t')
R='/tmp/claude-0/s/580219458783/scratchpad/derry'
def key(im):
    """solid magenta background -> clean alpha with colour spill removed"""
    f=im.astype(np.float32); bg=np.median(np.concatenate([f[:12].reshape(-1,3),f[-12:].reshape(-1,3),f[:,:12].reshape(-1,3),f[:,-12:].reshape(-1,3)]),0); d=np.sqrt(((f-bg)**2).sum(2)); a=np.clip((d-46)/70,0,1)
    m=(a<.5).astype(np.uint8); n,l,st,_=cv2.connectedComponentsWithStats(m,connectivity=4); edge=set(np.unique(np.r_[l[0],l[-1],l[:,0],l[:,-1]]))-{0}; keep=np.isin(l,list(edge))|((st[l,4]>260)&(l>0)&(d<60)); a=np.where(cv2.dilate(keep.astype(np.uint8),np.ones((5,5)))>0,a,1.); fg=1-(a<.5); n,l,st,_=cv2.connectedComponentsWithStats(fg.astype(np.uint8)); a[(l!=1+st[1:,4].argmax())&(l>0)]=0
    c=(f-bg*(1-a[...,None]))/np.maximum(a[...,None],.15); e=(a<.98)&(a>0); g=c.min(2,keepdims=True); c=np.where(e[...,None],g*.8+c*.2*0+8,c); mag=(c[...,2]>c[...,1]+42)&(c[...,0]>c[...,1]+42)&(cv2.dilate((a<.5).astype(np.uint8),np.ones((9,9)))>0); c[mag]=c[mag].min(1,keepdims=True)*.9
    return np.dstack([c.clip(0,255),a*255]).round().astype(np.uint8)
def up2(rgba,s=2):
    import sr; flat=np.where(rgba[...,3:]>127,rgba[...,:3],(24,20,26)).astype(np.uint8); k=(rgba[...,3]>127).astype(np.uint8)
    for _ in range(6): b=cv2.blur(flat.astype(np.float32)*k[...,None],(5,5)); w=cv2.blur(k.astype(np.float32),(5,5)); flat=np.where((k==0)[...,None]&(w[...,None]>0),b/np.maximum(w[...,None],1e-3),flat).astype(np.uint8); k=((k>0)|(w>0)).astype(np.uint8)
    o=sr.up(flat,s); a=cv2.resize(rgba[...,3],(o.shape[1],o.shape[0]),interpolation=cv2.INTER_CUBIC); a=np.clip((cv2.GaussianBlur(a,(0,0),1.1).astype(np.float32)-110)*4+128,0,255).astype(np.uint8); return np.dstack([o,a])
def poly(sh,p): m=np.zeros(sh,np.uint8); cv2.fillPoly(m,[np.array(p,np.int32)],255); return m
def side(sh,a,b,inside):
    """mask of the half plane of line a-b that contains `inside`"""
    yy,xx=np.mgrid[:sh[0],:sh[1]]; f=lambda x,y:(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]); s=f(xx,yy); return (s>0) if f(*inside)>0 else (s<0)
def comp(m,seed): n,l=cv2.connectedComponents(m.astype(np.uint8)); y,x=int(seed[1]),int(seed[0]); v=l[y,x]; 
def grow(mask,within,px): return (cv2.dilate(mask.astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(px*2+1,px*2+1)))>0)&within
def cut(name,art,C):
    im=art; sh=im.shape[:2]; A=im[...,3]>40; J=C['J']; out={}; used=np.zeros(sh,bool); P=lambda k:np.array(J[k],float)
    def seg(m,seed): n,l=cv2.connectedComponents(m.astype(np.uint8)); y,x=map(int,seed[::-1]); r=l[max(0,y-8):y+9,max(0,x-8):x+9]; r=r[r>0]; return l==np.bincount(r).argmax()
    for k in C.get('arms','LR'):
        a,b=C['pit'+k],C['top'+k]; line=np.zeros(sh,np.uint8); cv2.line(line,tuple(map(int,a)),tuple(map(int,b)),1,3); m=seg(A&(line==0),P('el'+k)); d=P('wr'+k)-P('el'+k); d/=np.linalg.norm(d); yy,xx=np.mgrid[:sh[0],:sh[1]]; past=((xx-J['wr'+k][0])*d[0]+(yy-J['wr'+k][1])*d[1]); used|=grow(m,A,4); arm=grow(m,A,C.get('over',34))&(past<C.get('cuff',6)); al=arm*im[...,3].astype(np.float32); ins=cv2.distanceTransform((~m).astype(np.uint8),cv2.DIST_L2,3); al*=np.clip(1-(ins-6)/(C.get('over',34)-8),0,1); out['arm'+k]=np.dstack([im[...,:3],al.clip(0,255).astype(np.uint8)])
    hy=C['neckcut']; head=poly(sh,C['headpoly'])>0; legs=np.zeros(sh,bool)
    for k in 'LR':
        yy,xx=np.mgrid[:sh[0],:sh[1]]; sx=C['crotch'][0]; sd=(xx<sx) if (k=='L')==(J['hpL'][0]<J['hpR'][0]) else (xx>=sx); 
        if C.get('legpoly'+k): sd=poly(sh,C['legpoly'+k])>0
        m=A&sd&~used&(yy>C['crotch'][1]-C.get('legup',120)); an=P('an'+k); kn=P('kn'+k); d=an-kn; d/=np.linalg.norm(d); past=(xx-an[0])*d[0]+(yy-an[1])*d[1]; leg=m&(past<C.get('ank',14)); shoe=A&sd&(past>-C.get('shoeup',4)); out['leg'+k]=np.dstack([im[...,:3],(leg*im[...,3]).astype(np.uint8)]); legs|=A&sd&(yy>C['crotch'][1]+C.get('tdown',26)); ys,xs=np.where(shoe); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1; out['shoe'+k]=np.dstack([im[...,:3],(shoe*im[...,3]).astype(np.uint8)])[y0:y1,x0:x1]; C.setdefault('shoe',{})[k]=[int(x0),int(y0)]
    t=A&~used&~head&~legs; ta=(t*im[...,3]).astype(np.uint8); rgb=im[...,:3].copy(); out['torso']=np.dstack([rgb,ta]); T=out['torso'].copy()
    for k in C.get('arms','LR'): a,b=np.array(C['pit'+k],float),np.array(C['top'+k],float); cv2.line(T,tuple(map(int,a)),tuple(map(int,a+(b-a)*.62)),(24,20,28,255),C.get('lw',7),cv2.LINE_AA)
    out['torso']=T
    for n,i in out.items(): cv2.imwrite(f'{R}/art/rig/{name}_{n}.png',i)
    d=dict(J=J,view=C.get('view','34'),head=C['head'],top=C['topy'],hw=C['hw'],hand=C.get('hand',1.5),skin=C['skin'],lw=C.get('lw',7),shoe=C['shoe'],**C.get('extra',{})); json.dump(d,open(f'{R}/art/rig/{name}.json','w')); return out
def cutx(name,src,cro,ank=.93,k=2):
    """background walker from one side-view drawing with legs together: body in one piece, one leg shape used twice. cro/ank = crotch and ankle height as fractions"""
    a=up2(key(cv2.imread(src)),k); ys,xs=np.where(a[...,3]>60); a=a[ys.min():ys.max()+1,xs.min():xs.max()+1]; a=cv2.copyMakeBorder(a,10,10,60,60,cv2.BORDER_CONSTANT,value=(0,0,0,0)); H,W=a.shape[:2]; yc,ya=int(H*cro),int(H*ank); al=a[...,3]
    mid=lambda y:float(np.where(al[y-3:y+4]>60)[1].mean()); wid=lambda y:float(np.ptp(np.where(al[y]>60)[0])); hp,an=[mid(yc+int(.03*H)),yc-int(.03*H)],[mid(ya-int(.02*H)),ya]; kn=[(hp[0]+an[0])/2+H*.004,(hp[1]+an[1])/2]
    part=lambda y0,y1:np.dstack([a[...,:3],np.where((np.arange(H)[:,None]>=y0)&(np.arange(H)[:,None]<y1),al,0).astype(np.uint8)])
    cv2.imwrite(f'{R}/art/rig/{name}_side_torso.png',part(0,yc+int(.012*H))); so={}
    ys,xs=np.where(part(ya-4,H)[...,3]>40); x0,y0=int(xs.min()),int(ys.min()); sh=part(ya-4,H)[y0:ys.max()+1,x0:xs.max()+1]
    for q in 'LR': cv2.imwrite(f'{R}/art/rig/{name}_side_leg{q}.png',part(yc-int(.03*H),ya+8)); cv2.imwrite(f'{R}/art/rig/{name}_side_shoe{q}.png',sh); so[q]=[x0,y0]
    J={}; 
    for q in 'LR': J.update({'hp'+q:hp,'kn'+q:kn,'an'+q:an,'sh'+q:[mid(int(.25*H)),.25*H],'el'+q:[mid(int(.25*H)),.4*H],'wr'+q:[mid(int(.25*H)),.55*H]})
    J.update(neck=[mid(int(.2*H)),.2*H],hip=[hp[0],float(yc)],ground=[hp[0],float(H-12)]); json.dump(dict(J=J,view='side',head=dict(name=None,scale=1),top=10.,hw=dict(arm=20,leg=wid(yc+int(.05*H))*.62),hand=1,skin=[214,170,150],lw=5,shoe=so,order=['legR','shoeR','legL','shoeL','torso'],legcap=8,ankcap=6),open(f'{R}/art/rig/{name}_side.json','w'))
