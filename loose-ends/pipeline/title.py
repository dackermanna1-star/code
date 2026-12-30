"""Main titles: one unbroken red thread through a dead man's house. Photographic stills, Italiana capitals, grain."""
from kit import *
import ribbon
INKW=(226,232,236)                                                  # bone white (BGR)
@functools.lru_cache(maxsize=80)
def word(txt,sz,track=.32,f='italiana',col=INKW):
    """letters as separate glyph images so they can arrive one by one"""
    F=font(f,sz*2); o=[]; x=0
    for c in txt:
        w=F.getlength(c)
        if c!=' ':
            im=Image.new('L',(int(w)+sz,int(sz*3.0)),0); ImageDraw.Draw(im).text((sz//2,sz//2),c,font=F,fill=255,stroke_width=(1 if sz<=70 else 0)); a=cv2.resize(np.array(im),None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA).astype(np.float32)/255
            o.append((c,x/2-sz//4,a))
        x+=w+track*sz*2
    return o,(x-track*sz*2)/2
def type_on(fr,txt,x,y,sz,t,t0,t1,track=.32,f='italiana',col=INKW,stag=.045,align='l',seed=1,glow=.35,op=.94):
    if t<t0 or t>t1+.8: return
    G,w=word(txt,sz,track,f); x0=x-(w if align=='r' else w/2 if align=='c' else 0); x0-= (t-t0)*1.6; rng=np.random.RandomState(seed); d=rng.rand(len(G))*stag*len(G)
    for q,(c,gx,a) in enumerate(G):
        u=min(1,max(0,(t-t0-d[q])/.7)); v=1-min(1,max(0,(t-t1-d[q]*.4)/.5)); k=u*u*(3-2*u)*v*op
        if k<=.01: continue
        g=a if u>=1 else cv2.GaussianBlur(a,(0,0),.1+5*(1-u)); px,py=x0+gx,y-sz*.25; ix,iy=int(px),int(py); M=np.float32([[1,0,px-ix],[0,1,py-iy]]); g=cv2.warpAffine(g,M,(a.shape[1]+1,a.shape[0]+1))
        paste_ink(fr,g*k,ix,iy,col,glow)
def paste_ink(fr,a,x,y,col,glow=0.):
    h,w=a.shape; X0,Y0,X1,Y1=max(0,x),max(0,y),min(W,x+w),min(H,y+h)
    if X1<=X0 or Y1<=Y0: return
    a=a[Y0-y:Y1-y,X0-x:X1-x,None]; r=fr[Y0:Y1,X0:X1].astype(np.float32); fr[Y0:Y1,X0:X1]=(r*(1-a)+np.float32(col)*a).clip(0,255).astype(np.uint8)
@functools.lru_cache(maxsize=14)
def plate(n):
    im=cv2.imread(f'{R}/art/titlex/{n}.png'); g=cv2.GaussianBlur(im,(0,0),18); im=cv2.addWeighted(im,1.,g,.12,0); return im
def shot_plate(fr,n,t,d,z0,z1,cx=.5,cy=.5,dx=0,dy=0,gain=1.):
    im=plate(n); h,w=im.shape[:2]; u=t/d; z=z0+(z1-z0)*u; k=max(W/w,H/h)*z; wx=math.sin(t*7.1)*.6+math.sin(t*13.7)*.35; wy=math.cos(t*6.3)*.6
    M=np.float32([[k,0,W/2-(w*cx)*k+dx*u+wx],[0,k,H/2-(h*cy)*k+dy*u+wy]]); cv2.warpAffine(im,M,(W,H),dst=fr,flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    r=random.Random(int(t*24)//2+hash(n)%97); g=gain*(1-.05*r.random())
    if g!=1: cv2.convertScaleAbs(fr,fr,g,0)
    return M,w,h
def finish(fr,t,n):
    np.copyto(fr,fx_vig(.75)(fr,t,n)); np.copyto(fr,fx_grain(9)(fr,t,n))
@functools.lru_cache(maxsize=4)
def _tagtxt(s):
    im=Image.new('L',(1000,560),0); d=ImageDraw.Draw(im); d.text((70,60),'NAME',font=font('special',60),fill=150); d.line((70,470,930,470),fill=110,width=5); F=font('permanent',330); d.text((500-F.getlength(s)/2,70),s,font=F,fill=235); return np.array(im)
def tag_write(fr,Q,s,u):
    """marker pen on the toe tag, in perspective"""
    a=_tagtxt(s).copy(); u=min(1,max(0,u)); a[45:465,60+int(880*u):]=0 if u<1 else a[45:465,60+int(880*u):]
    M=cv2.getPerspectiveTransform(np.float32([[0,0],[1000,0],[1000,560],[0,560]]),np.float32(Q)); m=cv2.warpPerspective(a,M,(1920,1080),flags=cv2.INTER_AREA)[...,None].astype(np.float32)/255; m=cv2.GaussianBlur(m,(0,0),.7)[...,None]; fr[:]=(fr*(1-m)+np.float32((38,26,24))*m).astype(np.uint8)
def wob(P,t,a=5.,s=0.):
    return [(x+a*math.sin(t*1.3+i*1.7+s)*(.3 if i in(0,len(P)-1) else 1),y+a*math.cos(t*1.05+i*2.1+s)) for i,(x,y) in enumerate(P)]
def thread(fr,P,t,upto=1.,frm=0.,w=13,off=0.,a=5.,**k): ribbon.draw(fr,ribbon.spline(wob(P,t,a)),w,upto,frm,off=off,**k)
# plate, duration weight, zoom, thread path (enters left edge -> leaves right edge), credit
SEQ=json.load(open(f'{R}/tools/title_seq.json')) if os.path.exists(f'{R}/tools/title_seq.json') else []
SONG='title_2'
def build():
    if not SEQ: return
    for q,e in enumerate(SEQ):
        s=Shot(f'tt{q:02d}',None); s.room='void'; d=e['d']
        def bgfn(fr,t,cam,e=e,d=d):
            fr[:]=0
            mp=lambda P:P; zk=1.
            if e.get('plate'):
                M,pw,ph=shot_plate(fr,e['plate'],t,d,*e.get('z',(1.02,1.1)),*e.get('c',(.5,.5)),*e.get('drift',(0,0)),gain=e.get('gain',1.)); mp=lambda P:[(M[0,0]*u*pw+M[0,2],M[1,1]*v*ph+M[1,2]) for u,v in P]; zk=M[0,0]*pw/1920
            if e.get('tag'): tag_write(fr,mp(e['tag']['q']),e['tag']['s'],(t-e['tag']['t0'])/e['tag']['dur'])
            clean=fr.copy() if any('hide' in p for p in e.get('th',[])) else None
            for p in e.get('th',[]):                                     # thread paths live in the photograph, so they move with it
                u=min(1,max(0,(t-p.get('t0',0))/max(.01,p.get('draw',.01)))); u=u if p.get('lin') else ease('io',u); f=min(1,max(0,(t-p['pull'])/p.get('pd',.5)))**2 if 'pull' in p else 0
                if u<=0 or f>=1: continue
                C=ribbon.spline(wob(mp(p['P']),t,p.get('a',3.))); w0=p.get('w',13)*zk; w1=p.get('w2',p.get('w',13))*zk; N=1 if w0==w1 else 7
                for j in range(N):
                    lo,hi=j/N,(j+1)/N; lo2,hi2=max(lo-.004,f),min(hi,u)
                    if hi2>lo2: ribbon.draw(fr,C,w0+(w1-w0)*(lo+hi)/2,hi2,lo2,off=-t*p.get('run',50),shadow=p.get('sh',.55),blur=p.get('blur',0),gain=p.get('g',.92),sh=tuple(p.get('so',(5,8))),join=p.get('join',0),crisp=p.get('crisp',0))
                for H_ in p.get('hide',[]):
                    m=np.zeros((1080,1920),np.uint8); cv2.fillPoly(m,[np.int32(mp(H_))],255,cv2.LINE_AA); m=cv2.GaussianBlur(m,(0,0),1.2)[...,None].astype(np.float32)/255; fr[:]=(fr*(1-m)+clean*m).astype(np.uint8)
            for c in e.get('txt',[]): type_on(fr,c['s'],c['x'],c['y'],c.get('sz',54),t,c.get('t0',.35),c.get('t1',d-.45),align=c.get('al','l'),track=c.get('tr',.42),seed=q,f=c.get('f','italiana'),op=c.get('op',.94))
            if e.get('fade'): k=1-min(1,t/e['fade']); fr[:]=cv2.convertScaleAbs(fr,alpha=1-k) if k>0 else fr
            finish(fr,t,int(t*24))
        s.bgfn=bgfn; s.dur=d
        if q==0: s.music(SONG,1.05,fin=.5,start=8.95)
        for (n,v,dt) in e.get('sfx',[]): s.sfx(n,v,dt=dt)
    logo()
def logo(d=8.8,fall=6.35):
    """LOOSE ENDS: hairline capitals sewn together by the thread; one tug and the last S lets go"""
    s=Shot('tt99',None); s.room='void'; sz=272; G1,w1=word('LOOSE',sz,.30); G2,w2=word('ENDS',sz,.30); y1,y2=205,560; x1,x2=960-w1/2,960-w2/2
    def at(line,i,u,v): G,x=(G1,x1) if line==0 else (G2,x2); c,gx,a=G[i]; return (x+gx+sz*.25+(a.shape[1]-sz*.5)*u,(y1 if line==0 else y2)+sz*(v*1.25+.13))
    PA=[(-60,300),(170,410),at(0,0,.05,.55),at(0,0,.6,.78),at(0,1,.0,.45),at(0,1,.5,.33),at(0,1,1.,.66),at(0,2,.02,.62),at(0,2,.55,.40),at(0,2,1.,.52),at(0,3,.25,.72),at(0,3,.75,.48),at(0,4,.0,.62),at(0,4,.75,.50),(1700,330),(1990,410)]
    PB=[(-60,840),(230,770),at(1,0,.02,.44),at(1,0,.7,.68),at(1,1,.02,.62),at(1,1,.5,.42),at(1,1,1.,.70),at(1,2,.0,.52),at(1,2,.55,.70),at(1,2,1.02,.48),at(1,3,.3,.40),at(1,3,.72,.66),(1560,790),(1990,700)]
    def glyph(fr,L,i,t,band=None):
        G,x,y=((G1,x1,y1),(G2,x2,y2))[L]; c,gx,a=G[i]; u=min(1,max(0,(t-.4-(i+L*5)*.15)/1.1)); k=u*u*(3-2*u)
        if k<=0: return
        px,py=x+gx,y; g=a if u>=1 else cv2.GaussianBlur(a,(0,0),.1+7*(1-u)); tug=t-fall+.25
        if tug>0: px+=math.sin(t*60+i)*4*max(0,1-abs(tug-.12)/.14)
        if L==1 and i==3 and t>fall:
            q=t-fall; r=40*(1-math.exp(-3.0*q)*math.cos(q*10)); 
            if q>.85: v=q-.85; py+=min(1700*v*v,226); r=40+min(v/.36,1)*42
            h,w=g.shape; big=cv2.copyMakeBorder(g,h//2,h//2,w//2,w//2,cv2.BORDER_CONSTANT); M=cv2.getRotationMatrix2D((w//2+sz*.30,h//2+sz*.52),-r,1); g=cv2.warpAffine(big,M,(big.shape[1],big.shape[0])); px-=w//2; py-=h//2
        if band is not None: g=g.copy(); hh,ww=g.shape; xx=np.arange(ww)[None]/ww; g*=np.clip((xx-band[0])*40,0,1)*np.clip((band[1]-xx)*40,0,1)
        paste_ink(fr,g*k*.96,int(px),int(py),INKW)
    def bgfn(fr,t,cam):
        fr[:]=(7,7,9); np.add(fr,_glow(),out=fr,casting='unsafe'); N=[(0,i) for i in range(5)]+[(1,i) for i in range(4)]
        for L,i in N: glyph(fr,L,i,t)
        f=max(0,(t-fall-.08)/.5)**2.2
        for P,a,b in ((PA,.9,2.9),(PB,2.7,4.7)):
            up=ease('io',(t-a)/(b-a))
            if up>0 and f<1: thread(fr,P,t,up,min(f,1),6.5,off=-t*30-max(0,t-fall)*2600,a=2.2 if t<fall else 8,shadow=.75,sh=(4,7))
        if f<1:                                                            # over, under, over, under
            for L,i in N:
                if not(L==1 and i==3 and t>fall): glyph(fr,L,i,t,(0,.44) if (i+L)%2 else (.5,1))
        type_on(fr,"EPISODE ONE",x1+6,968,30,t,4.3,fall+.9,align='l',track=.55); type_on(fr,"BARB'S DISH",x1+w1-6,968,30,t,4.6,fall+.9,align='r',track=.55)
        finish(fr,t,int(t*24))
    s.bgfn=bgfn; s.sfx('ratchet1',.25,dt=fall-.2,cut=.3).sfx('whoosh2',.35,dt=fall+.05).sfx('creak2',.25,dt=fall+.2,cut=.6).sfx('pan2',.7,dt=fall+1.2).sfx('glassding1',.25,dt=fall+1.24); s.dur=d
    s.t=d-.05; s.stop(fade=.05); return s
@functools.lru_cache(maxsize=1)
def _glow(): y,x=np.mgrid[0:H,0:W].astype(np.float32); g=np.exp(-(((x-960)/820)**2+((y-520)/420)**2)); return (g[...,None]*np.float32([15,13,20])).astype(np.uint8)
# ------------------------------------------------------------------ end credits: the cast pegged out on the line
CRED=[("LOOSE ENDS","episode one: Barb's Dish"),("WENDELL","as someone who has just found out"),("DENISE","still under protest"),("GARY","still in the basement"),("CRAIG","served at room temperature"),("BARB","41 out, 40 back"),("HAROLD PINKUS","1934 - any minute now"),("LENNY COFFIN","it's pronounced co-FEEN"),("KAREN & TIMMY","thoughts and prayers"),("THE DOCTOR","out of network"),
("WRITTEN, ANIMATED & CUT BY","Claude, an AI, with nobody to stop it"),("DRAWINGS & PAINTINGS","FLUX.2 [klein]   Real-ESRGAN"),("VOICES","This audio was created with Boson AI's Higgs Audio\nhttps://www.boson.ai/higgs-audio\nvoice casting: Qwen3-TTS"),("SONGS & SCORE","ACE-Step 1.5"),("SOUND EFFECTS","FSD50K / Freesound CC0 contributors\nand SFXMint"),("NO HORSES WERE HARMED","one was disappointed")]
LINE=[('wendell','wave'),('denise','cross'),('gary','stare'),('craig','smug'),('barb','clasp'),('harold','casket'),('coffin','wide'),('timmy','1'),('karen','plead'),('doctor','watch')]
def credits(song='credits_1',per=2.3):
    s=Shot('cr00',None); s.room='void'; d=per*len(CRED)+1.2; s.dur=d; v=250.
    sag=lambda x,t:235+38*math.sin((x+t*v)*math.pi/760)+5*math.sin(t*2+x*.004)
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32); glow=np.exp(-((yy-440)/250)**2-((xx-960)/900)**2)[...,None]*np.float32([50,42,44])+np.float32([13,11,14]); glow=glow.clip(0,255).astype(np.uint8)   # stage light, so black suits read
    A=[]
    for q,(c,p) in enumerate(LINE): a=Actor(c,p,0,0,HH[c]*dict(craig=.72,harold=.46).get(c,.62),seed='cr',z=0); A.append(a)
    def bgfn(fr,t,cam):
        fr[:]=glow; gap=560; tot=gap*len(A)
        for q,a in enumerate(A):
            x=2100+q*gap-t*v; 
            while x<-500: x+=tot
            if x>2400: continue
            m=meta(a.char,a.pose_at(0)[1]); hpx=a.h(t)*m['foot'][1]/m['h']; sw=7*math.sin(t*3.0+q*1.9); y=sag(x,t); rr=math.radians(sw)
            a.x.v0=x-math.sin(rr)*hpx*.93; a.y.v0=y+math.cos(rr)*hpx*.93; a.rot.v0=sw; a.draw(fr,t,(960,540,1.),None)
        C=np.float32([[x,sag(x,t)] for x in range(-60,2000,30)]); ribbon.draw(fr,C,12,off=t*v*1.0,shadow=.5)
        i=int(t/per)
        if i<len(CRED):
            u=t-i*per; h,b=CRED[i]; type_on(fr,h,960,770,64,u,.05,per-.62,align='c',track=.3,stag=.02)
            for k,l in enumerate(b.split('\n')): type_on(fr,l,960,875+k*52,34 if len(l)<48 else 30,u,.2,per-.62,align='c',track=.06,f='special',stag=.008,col=(178,186,196))
        finish(fr,t,int(t*24))
    s.bgfn=bgfn; s.music(song,.9,fin=.01); s.t=d-1.0; s.stop(fade=1.); return s
