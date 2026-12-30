"""Cut one A-pose drawing into rig parts. Config per character: joints + a few cut points, everything else automatic."""
import sys, json, cv2, numpy as np; sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/tools'); sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/derry/t')
R='/tmp/claude-0/s/580219458783/scratchpad/derry'
def key(im,z=1):
    """uneven magenta background and its ground shadow -> clean alpha, colour spill removed"""
    f=im.astype(np.float32); B,G,Rr=f[...,0],f[...,1],f[...,2]; m=(np.minimum(B,Rr)-G)/(f.max(2)+36); br=np.zeros(m.shape,bool); br[:14]=br[-14:]=True; br[:,:14]=br[:,-14:]=True; ref=np.median(m[br]); r=m/ref; a=1-np.clip((r-.34)/.34,0,1)
    bg=(a<.5).astype(np.uint8); n,l,st,_=cv2.connectedComponentsWithStats(bg,connectivity=4); edge=set(np.unique(np.r_[l[0],l[-1],l[:,0],l[:,-1]]))-{0}; med=np.median(f[br],0); d=np.sqrt(((f-med)**2).sum(2)); keep=np.isin(l,list(edge))
    for i in range(1,n):
        if i not in edge and st[i,4]>150*z*z and np.median(d[l==i])<70: keep|=l==i
    a=np.where(cv2.dilate(keep.astype(np.uint8),np.ones((3,3)))>0,a,1.); fg=(a>=.5).astype(np.uint8); n,l,st,_=cv2.connectedComponentsWithStats(fg); a[l!=1+st[1:,4].argmax()]=0
    near=cv2.dilate((a<.5).astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(4*z+5,)*2))>0; c=f.copy(); mag=near&(m>.02); lum=np.minimum(G,f.min(2)); c[mag]=(lum[mag]*.75)[:,None]+np.array([6,0,3]); return np.dstack([c.clip(0,255),a*255]).round().astype(np.uint8)
def smooth(a,sg):
    """iron pixel steps out of the silhouette but leave hair tips, notches and corners alone"""
    A=a>127; b=cv2.GaussianBlur(A.astype(np.float32),(0,0),sg); S=b>.5; d=(A^S).astype(np.uint8); e=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)); big=cv2.dilate(cv2.morphologyEx(d,cv2.MORPH_OPEN,e),np.ones((13,13))); w=cv2.GaussianBlur(big.astype(np.float32),(0,0),3); w=np.clip(w*2,0,1); s=np.clip((b-.5)*sg*2.2+.5,0,1)*255
    return (a*w+s*(1-w)).clip(0,255).astype(np.uint8)
def art2(f,k=2):
    """upscale first, then cut out: outlines stay smooth"""
    import sr; b=sr.up(cv2.imread(f) if isinstance(f,str) else f,k); r=key(b,k); a=cv2.GaussianBlur(r[...,3].astype(np.float32),(0,0),1.5); r[...,3]=smooth(np.clip((a-92)*2.6+128,0,255),2.4*k); return r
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
def spread(rgb,src,dst):
    """fill dst with the smooth cloth colour of src, ignoring ink lines"""
    v=rgb.astype(np.float32); lum=v.max(2); ok=src&(lum>np.percentile(lum[src],35)); w=ok.astype(np.float32); o=v*w[...,None]; out=np.zeros_like(v); W=np.zeros(w.shape,np.float32)
    for k in (15,41,101,241,501): b,q=cv2.blur(o,(k,k)),cv2.blur(w,(k,k)); t=(W<=0)&(q>.02); out[t]=(b/np.maximum(q,1e-4)[...,None])[t]; W[t]=1
    r=rgb.copy(); r[dst]=cv2.GaussianBlur(out,(0,0),5)[dst].clip(0,255).astype(np.uint8); return r
def disc(sh,c,r): yy,xx=np.mgrid[:sh[0],:sh[1]]; return np.hypot(xx-c[0],yy-c[1])-r
def nologo(im,ps,th=62):
    im=im.copy(); S=im[...,:3]; z=np.zeros(im.shape[:2],bool)
    for p in ps: z|=(poly(im.shape[:2],p)>0)&(S.min(2)>th)
    z=cv2.dilate(z.astype(np.uint8),np.ones((9,9))); ys,xs=np.where(z); 
    for p in ps: q=np.array(p); x0,y0=q.min(0)-24; x1,y1=q.max(0)+24; im[y0:y1,x0:x1,:3]=cv2.inpaint(im[y0:y1,x0:x1,:3].copy(),z[y0:y1,x0:x1],5,cv2.INPAINT_TELEA)
    return im
def cut(name,art,C):
    im=nologo(art,C['logos']) if C.get('logos') else art; sh=im.shape[:2]; A=im[...,3]>40; J=C['J']; hd=poly(sh,C['headpoly'])>0; out={}; used=np.zeros(sh,bool); P=lambda k:np.array(J[k],float)
    def seg(m,seed): n,l=cv2.connectedComponents(m.astype(np.uint8)); y,x=map(int,seed[::-1]); r=l[max(0,y-8):y+9,max(0,x-8):x+9]; r=r[r>0]; return l==np.bincount(r).argmax()
    arc=[]
    for k in C.get('arms','LR'):                                              # round shoulder joint: the sleeve ends in a disc centred on the joint
        a,b=np.array(C['pit'+k],float),np.array(C['top'+k],float); e=(b-a)/np.linalg.norm(b-a)*34; line=np.zeros(sh,np.uint8); cv2.line(line,tuple(map(int,a-e)),tuple(map(int,b+e)),1,3); m=(A&~hd&(poly(sh,C['armpoly'+k])>0)) if C.get('armpoly'+k) else grow(seg(A&~hd&(line==0),P('el'+k)),A,3); assert C.get('armpoly'+k) or m.sum()<.2*A.sum(),f'{name}: arm {k} leaks into the body'
        d=P('wr'+k)-P('el'+k); d/=np.linalg.norm(d); yy,xx=np.mgrid[:sh[0],:sh[1]]; past=((xx-J['wr'+k][0])*d[0]+(yy-J['wr'+k][1])*d[1])
        c0=P('sh'+k); r=C.get('rsh',72) if not isinstance(C.get('rsh'),dict) else C['rsh'][k]; d=P('el'+k)-c0; d/=np.linalg.norm(d); n=np.array([-d[1],d[0]]); n*=np.sign((a-c0)@n); S=(xx-c0[0])*d[0]+(yy-c0[1])*d[1]; Q=(xx-c0[0])*n[0]+(yy-c0[1])*n[1]; sp,qp=(a-c0)@d,(a-c0)@n; tn=max(0,(qp-r)/max(sp,30)); dd=np.hypot(xx-c0[0],yy-c0[1])
        full=A&~hd&(m|(dd<r)); kp=full&(((S>=0)&(Q<=r+np.maximum(S,0)*tn))|(dd<r)|((S>max(sp,0)+6)&m)); fw=(S>=0)&(Q<=r+np.maximum(S,0)*tn)|((S>max(sp,0)+6)&m); sf=np.where(fw,1.,np.clip((r-dd)/3+.5,0,1)); arm=np.where(kp&(past<C.get('cuff',6)),im[...,3]*sf,0)
        p1=c0+n*(r-3)+d*4; p2=c0+n*(r+tn*max(sp,0)-3)+d*(max(sp,0)+26); off=(dd<r+3)&~cv2.erode(m.astype(np.uint8),np.ones((9,9))).astype(bool); rgb=spread(im[...,:3],m&(dd<r*1.9)&(S>-r*.4),off&(S<r)); sw=cv2.GaussianBlur((off&~m).astype(np.float32),(0,0),6)[...,None]; rgb=(rgb*np.clip(sw*1.6,0,1)+im[...,:3]*(1-np.clip(sw*1.6,0,1))).astype(np.uint8); AR=np.dstack([rgb,arm.clip(0,255).astype(np.uint8)]); q=AR.copy(); lw=C.get('lw',7); cv2.line(q,tuple(map(int,p1)),tuple(map(int,p2)),(24,20,28,255),lw,cv2.LINE_AA); w=np.clip((S-2)/40,0,1)[...,None]*(arm>0)[...,None]; AR=(q*w+AR*(1-w)).astype(np.uint8); out['hi'+k]=AR; lo=np.dstack([im[...,:3],AR[...,3]]); out['arm'+k]=np.where((w>0)&(np.abs(Q-(r+np.maximum(S,0)*tn))[...,None]<lw+4),AR,lo).astype(np.uint8)
        ink=cv2.dilate((arm>127).astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(lw*2+1,)*2))*255.; ink*=np.clip((r*1.9-dd)/20,0,1); out['ink'+k]=np.dstack([np.full(sh+(3,),(26,20,24),np.uint8),cv2.GaussianBlur(ink,(0,0),1).astype(np.uint8)])
        used|=cv2.erode(kp.astype(np.uint8),np.ones((13,13)))>0; used|=kp&(S>max(sp,0)+16); used|=m&(Q<-r*.55)&(S>-3); used|=m&(S>2); arc.append((a,c0+n*(r-8)+d*2,c0,r))
    if C.get('wipe'):                                                         # hair lying on the collar: paint cloth back underneath
        hs=cv2.cvtColor(im[...,:3],cv2.COLOR_BGR2HSV); wz=poly(sh,C['wipe'])>0; hr=wz&(((hs[...,0]<19)|(hs[...,0]>172))&(hs[...,1]>100)&(hs[...,2]>60)); hr=(cv2.dilate(hr.astype(np.uint8),np.ones((15,15)))>0)&wz; im=im.copy(); im[...,:3]=spread(im[...,:3],A&~hr&~hd&(poly(sh,C['wipesrc'])>0),hr)
    head=poly(sh,C['headpoly'])>0; legs=np.zeros(sh,bool)
    for k in 'LR':
        yy,xx=np.mgrid[:sh[0],:sh[1]]; sx=C['crotch'][0]; sd=(xx<sx) if (k=='L')==(J['hpL'][0]<J['hpR'][0]) else (xx>=sx); 
        if C.get('legpoly'+k): sd=poly(sh,C['legpoly'+k])>0
        m=A&sd&~used&(yy>C['crotch'][1]-C.get('legup',120)); an=P('an'+k); kn=P('kn'+k); d=an-kn; d/=np.linalg.norm(d); past=(xx-an[0])*d[0]+(yy-an[1])*d[1]; leg=m&(past<C.get('ank',14)); shoe=A&sd&(past>-C.get('shoeup',4)); lrgb=im[...,:3]
        if C.get('hem'):                                                      # part of the leg hidden under coat or shirt: same cloth, no ink
            cv_=grow(poly(sh,C['hem'])>0,np.ones(sh,bool),8)&(yy<an[1]-150); lrgb=spread(im[...,:3],leg&~cv_&(yy<C['crotch'][1]+260),cv_&leg)
        out['leg'+k]=np.dstack([lrgb,(leg*im[...,3]).astype(np.uint8)]); legs|=A&sd&(yy>C['crotch'][1]+C.get('tdown',26)); ys,xs=np.where(shoe); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1; out['shoe'+k]=np.dstack([im[...,:3],(shoe*im[...,3]).astype(np.uint8)])[y0:y1,x0:x1]; C.setdefault('shoe',{})[k]=[int(x0),int(y0)]
    t=A&~used&~head&~legs; ta=(t*im[...,3]).astype(np.uint8); rgb=im[...,:3].copy(); out['torso']=np.dstack([rgb,ta]); T=out['torso'].copy()
    for a,b,c0,r in arc: cv2.line(T,tuple(map(int,a)),tuple(map(int,b)),(24,20,28,255),C.get('lw',7),cv2.LINE_AA)
    T[...,3]=np.minimum(T[...,3],im[...,3])
    if C.get('hem'):
        up=poly(sh,C['hem'])>0; Q=T.copy(); Q[up,3]=0; ex=C.get('hipdown',10); yy=np.mgrid[:sh[0],:sh[1]][0]; Q[yy>C['crotch'][1]+ex,3]=0; T[~up,3]=0; out['hips']=Q
    out['torso']=T
    for n,i in out.items(): cv2.imwrite(f'{R}/art/rig/{name}_{n}.png',i)
    d=dict(J=J,view=C.get('view','34'),head=C['head'],top=C['topy'],hw=C['hw'],hand=C.get('hand',1.5),skin=C['skin'],lw=C.get('lw',7),shoe=C['shoe'],hips=bool(C.get('hem')),ink=True,**C.get('extra',{})); json.dump(d,open(f'{R}/art/rig/{name}.json','w')); return out
def cutx(name,src,cro,ank=.93,k=2):
    """background walker from one side-view drawing with legs together: body in one piece, one leg shape used twice. cro/ank = crotch and ankle height as fractions"""
    a=art2(src,k); ys,xs=np.where(a[...,3]>60); a=a[ys.min():ys.max()+1,xs.min():xs.max()+1]; a=cv2.copyMakeBorder(a,10,10,60,60,cv2.BORDER_CONSTANT,value=(0,0,0,0)); H,W=a.shape[:2]; yc,ya=int(H*cro),int(H*ank); al=a[...,3]
    mid=lambda y:float(np.where(al[y-3:y+4]>60)[1].mean()); wid=lambda y:float(np.ptp(np.where(al[y]>60)[0])); hp,an=[mid(yc+int(.03*H)),yc-int(.03*H)],[mid(ya-int(.02*H)),ya]; kn=[(hp[0]+an[0])/2+H*.004,(hp[1]+an[1])/2]
    part=lambda y0,y1:np.dstack([a[...,:3],np.where((np.arange(H)[:,None]>=y0)&(np.arange(H)[:,None]<y1),al,0).astype(np.uint8)])
    cv2.imwrite(f'{R}/art/rig/{name}_side_torso.png',part(0,yc+int(.012*H))); so={}
    ys,xs=np.where(part(ya-4,H)[...,3]>40); x0,y0=int(xs.min()),int(ys.min()); sh=part(ya-4,H)[y0:ys.max()+1,x0:xs.max()+1]
    for q in 'LR': cv2.imwrite(f'{R}/art/rig/{name}_side_leg{q}.png',part(yc-int(.03*H),ya+8)); cv2.imwrite(f'{R}/art/rig/{name}_side_shoe{q}.png',sh); so[q]=[x0,y0]
    J={}; 
    for q in 'LR': J.update({'hp'+q:hp,'kn'+q:kn,'an'+q:an,'sh'+q:[mid(int(.25*H)),.25*H],'el'+q:[mid(int(.25*H)),.4*H],'wr'+q:[mid(int(.25*H)),.55*H]})
    J.update(neck=[mid(int(.2*H)),.2*H],hip=[hp[0],float(yc)],ground=[hp[0],float(H-12)]); json.dump(dict(J=J,view='side',head=dict(name=None,scale=1),top=10.,hw=dict(arm=20,leg=wid(yc+int(.05*H))*.62),hand=1,skin=[214,170,150],lw=5,shoe=so,order=['legR','shoeR','legL','shoeL','torso'],legcap=8,ankcap=6),open(f'{R}/art/rig/{name}_side.json','w'))
def backhead(name,im,pts,c,r,pivot,skin,lw=7,hairref=None):
    im=im.copy(); b=im[...,:3].astype(int); pk=((np.minimum(b[...,0],b[...,2])-b[...,1])>14)&(im[...,3]>20)&(poly(im.shape[:2],pts)>0); pk=cv2.dilate(pk.astype(np.uint8),np.ones((5,5))); y,x=np.where(poly(im.shape[:2],pts)>0); sl=(slice(y.min(),y.max()),slice(x.min(),x.max())); im[...,:3][sl]=cv2.inpaint(im[...,:3][sl].copy(),pk[sl],4,cv2.INPAINT_TELEA)
    if hairref:                                                               # same hair colour as the reference head
        g=lambda q,al:cv2.cvtColor(q,cv2.COLOR_BGR2LAB).astype(np.float32); o=lambda q,al:(cv2.cvtColor(q,cv2.COLOR_BGR2HSV)[...,0]<18)&(cv2.cvtColor(q,cv2.COLOR_BGR2HSV)[...,1]>130)&(q.max(2)>110)&(al>200); rf=cv2.imread(hairref,-1); L1,L2=g(rf[...,:3],0),g(im[...,:3],0); k1,k2=o(rf[...,:3],rf[...,3]),o(im[...,:3],im[...,3]); d=L1[k1].mean(0)-L2[k2].mean(0); w=cv2.GaussianBlur((im[...,:3].max(2)/255.).astype(np.float32),(0,0),1)[...,None]; im[...,:3]=cv2.cvtColor((L2+d*np.clip(w*1.5,0,1)).clip(0,255).astype(np.uint8),cv2.COLOR_LAB2BGR); print('hair shift',d.round(1))
    m=cv2.GaussianBlur((poly(im.shape[:2],pts)>0).astype(np.float32),(0,0),1.2); cv2.imwrite(f'{R}/art/rig/{name}.png',np.dstack([im[...,:3],(im[...,3]*m).astype(np.uint8)])); json.dump(dict(c=c,r=r,chin=c[1]+r[1],hair_y=c[1]+20,lw=lw,pivot=pivot,skin=skin,eyes=[],brows=[]),open(f'{R}/art/rig/{name}.json','w'))
def cutside(name,im,C):
    """side view: near sleeve lifted off the jacket, one clean leg used for both sides"""
    sh=im.shape[:2]; J=C['J']; P=lambda k:np.array(J[k],float); A=im[...,3]>40; u8=lambda q:np.clip(q,0,255).astype(np.uint8); lw=C.get('lw',7); INK=(24,20,28,255); O={}; soft=lambda m,s=1.2:cv2.GaussianBlur(m.astype(np.float32),(0,0),s)
    am=(poly(sh,C['arm'])>0)&A; d=P('wr')-P('el'); d/=np.linalg.norm(d); yy,xx=np.mgrid[:sh[0],:sh[1]]; past=(xx-J['wr'][0])*d[0]+(yy-J['wr'][1])*d[1]; a=soft(am&(past<C.get('cuff',4)))*im[...,3]; O['armL']=np.dstack([im[...,:3],u8(a)]); q=O['armL'].copy(); cv2.polylines(q,[np.array(C['arm'],np.int32)],True,INK,lw,cv2.LINE_AA) if C.get('armink') else None; O['armL']=q
    O['hiL']=O['armL']; ink=cv2.dilate((a>127).astype(np.uint8),np.ones((lw*2+1,)*2))*255.; O['inkL']=np.dstack([np.full(sh+(3,),(26,20,24),np.uint8),u8(ink*0)])
    up=(poly(sh,C['hem'])>0)&A; hole=cv2.erode(am.astype(np.uint8),np.ones((5,5)))>0; rim=C.get('rim',14); ins=cv2.distanceTransform(A.astype(np.uint8),cv2.DIST_L2,3)>rim; hs=cv2.cvtColor(im[...,:3],cv2.COLOR_BGR2HSV); hair=cv2.dilate(((hs[...,0]<17)&(hs[...,1]>120)&(hs[...,2]>70)).astype(np.uint8),np.ones((13,13)))>0 if C.get('wipehair') else np.zeros(sh,bool); bad=(hole&ins)|(hair&up)|((poly(sh,C['wipe'])>0) if C.get('wipe') else False); rgb=spread(im[...,:3],up&~am&~bad,bad&A); w=soft(bad,3)[...,None]; rgb=u8(rgb*w+im[...,:3]*(1-w)); ta=soft(up)*im[...,3]; T=np.dstack([rgb,u8(ta)])
    if C.get('belt'): bp,bw,bc=C['belt']; q=np.array(bp,np.int32); cv2.polylines(T,[q],False,INK,bw+lw*2,cv2.LINE_AA); cv2.polylines(T,[q],False,bc+(255,),bw,cv2.LINE_AA); T[~up,3]=0
    for ln in C.get('lines',[]): cv2.polylines(T,[np.array(ln,np.int32)],False,INK,lw,cv2.LINE_AA)
    O['torso']=T; hp=poly(sh,C['hips'])>0; lg=(poly(sh,C['leg'])>0)&A; cb=C.get('cuffb'); bel=(poly(sh,cb+[(cb[-1][0]+30,cb[-1][1]-10),(cb[-1][0]+500,cb[-1][1]-10),(cb[-1][0]+500,sh[0]),(cb[0][0]-200,sh[0]),(cb[0][0]-200,cb[0][1]-10)])>0) if cb else None; lg=lg&~bel if cb else lg; fx=(poly(sh,C['legfix'])>0) if C.get('legfix') else np.zeros(sh,bool); col=spread(im[...,:3],lg&~fx&(yy<C['leg'][0][1]+400)&(im[...,:3].min(2)<150),hp|lg); H=np.dstack([col,u8(soft(hp)*255)]); cv2.polylines(H,[np.array(C['hips'],np.int32)],True,INK,lw,cv2.LINE_AA); O['hips']=H
    d=P('an')-P('kn'); d/=np.linalg.norm(d); past=(xx-J['an'][0])*d[0]+(yy-J['an'][1])*d[1]; bl=(poly(sh,C['legfix'])>0) if C.get('legfix') else np.zeros(sh,bool); w=soft(bl,7)[...,None]; L=np.dstack([u8(col*w+im[...,:3]*(1-w)),u8(soft(lg&(past<(70 if cb else C.get('ank',12))))*im[...,3])])
    for ln in C.get('leglines',[]): cv2.polylines(L,[np.array(ln,np.int32)],False,INK,lw,cv2.LINE_AA)
    sm=(poly(sh,C['shoep'])>0)&A&(past>-6); S=im[...,:3].copy()
    if cb: ab=~bel; sm=(poly(sh,C['shoep'])>0)&(past>-30)&((A&bel)|(ab&(xx>cb[0][0]+C.get('shaft',24))&(xx<cb[-1][0]-34))); src=sm&bel&(S.max(2)>60)&(yy<cb[0][1]+46); fl=sm&ab; S=u8(spread(S,src,fl|src)) if 0 else S; S[fl]=spread(im[...,:3],src,fl)[fl].astype(np.uint8)
    if C.get('logo'): lo=(poly(sh,C['logo'])>0)&(S.min(2)>70); lo=cv2.dilate(lo.astype(np.uint8),np.ones((9,9)))>0; S[lo]=cv2.inpaint(S,lo.astype(np.uint8),5,cv2.INPAINT_TELEA)[lo]
    ys,xs=np.where(sm); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1; so=np.dstack([S,u8(sm*(np.where(bel,im[...,3],255) if cb else im[...,3]))])[y0:y1,x0:x1]
    if C.get('legshift'): q=C['legshift']; L=np.roll(L,q,1); x0+=q; J=dict(J,**{k:[J[k][0]+q,J[k][1]] for k in('hp','kn','an')})
    for k in 'LR': O['leg'+k]=L; O['shoe'+k]=so; O['arm'+k]=O['armL']; O['hi'+k]=O['hiL']; O['ink'+k]=O['inkL']
    for n,i in O.items(): cv2.imwrite(f'{R}/art/rig/{name}_{n}.png',i)
    JJ={k:J[k] for k in('neck','hip','ground')}
    for k in 'LR': JJ.update({'sh'+k:J['sh'],'el'+k:J['el'],'wr'+k:J['wr'],'hp'+k:J['hp'],'kn'+k:J['kn'],'an'+k:J['an']})
    json.dump(dict(J=JJ,view='side',head=C['head'],top=C['topy'],hw=C['hw'],hand=C.get('hand',1.5),skin=C['skin'],lw=lw,shoe={k:[int(x0),int(y0)] for k in 'LR'},hips=True,ink=False,**C.get('extra',{})),open(f'{R}/art/rig/{name}.json','w')); return O
