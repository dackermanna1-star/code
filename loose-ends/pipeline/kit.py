"""Director's shorthand: framings, business, supers."""
import sys; sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/tools')
from show import *
from PIL import Image, ImageDraw, ImageFont
RIG=json.load(open(f'{R}/art/rig.json')) if os.path.exists(f'{R}/art/rig.json') else {}
HH=dict(wendell=640,denise=880,gary=730,barb=620,coffin=600,doctor=960,karen=640,timmy=440,harold=755,craig=250)          # standing heights in wides
CUW=dict(wendell=560,denise=480,gary=450,barb=410,coffin=470,doctor=300,karen=470,timmy=360,harold=430,craig=900)       # head widths in close-ups
CUY=dict(wendell=500,denise=480,gary=470,barb=520,coffin=470,doctor=455,karen=510,timmy=480,harold=480,craig=560)
ROOMS=dict(hospital='hospital',office='office',basement='basement',hearse='car',road='out',barbhouse='out',porch='out',kitchen='kitchen',chapel='chapel',morgue='morgue',graveyard='tv',exterior='out')
AMB=dict(hospital=[('fridge1',.10)],office=[('buzz1',.05),('fridge2',.08)],basement=[('drip1',.14),('hollow-metallic-dark-horror-drone-01',.10)],hearse=[('engine2',.22)],road=[('engine2',.2)],barbhouse=[('birds1',.22)],porch=[('birds1',.2)],kitchen=[('clock1',.10),('fridge1',.10)],chapel=[('fridge2',.05)],morgue=[('fridge1',.22)],exterior=[('birds2',.08)])
VIEWS=dict(hospital=(700,520,1.7),office=(1050,560,1.6),basement=(800,560,1.6),kitchen=(1000,520,1.6),barbhouse=(960,620,1.5),porch=(960,520,1.4),chapel=(960,520,1.6),morgue=(960,560,1.6),exterior=(960,600,1.4),graveyard=(960,600,1.4),hearse=(960,430,1.3))
TINT=dict(hospital=(.86,.97,1.03),office=(.90,1.0,1.0),basement=(.98,.90,.76),hearse=(.96,.95,.97),barbhouse=(1.,1.,1.),porch=(1.,.97,1.),kitchen=(.97,1.,1.),kitchen_hell=(.50,.58,1.12),chapel=(1.,.92,.94),morgue=(1.02,.86,.70),graveyard=(1.,1.,1.),exterior=(.97,.96,.94))        # BGR light per set
_actor=Shot.actor
def _lit(s,char,pose,x,y,h=800,name=None,**k):
    a=_actor(s,char,pose,x,y,h,name,**k); a.tint=TINT.get(s.bg); return a
Shot.actor=_lit
def stand(c): return RIG.get(c,{}).get('stand',2.)
def W_(name,bg,cam=(960,540,1.),view=None,amb=True,room=None):
    s=Shot(name,bg,cam); s.room=room or ROOMS.get(bg,'dry')
    if view: s.view=view
    if amb is True: [s.amb(n,v) for n,v in AMB.get(bg,[])]
    return s
def put(s,c,pose,x,y=1000,k=1.,**kw): return s.actor(c,pose,x,y,HH[c]*k,**kw)
def cu(name,bg,c,pose,x=960,y=None,k=1.,view=None,push=1.05,dur=None,amb=True,z=0,who=None,**kw):
    """single: the face fills the frame, slow push unless told otherwise"""
    s=W_(name,bg,view=view or VIEWS.get(bg),amb=amb); s.actor(c,pose,x,CUY[c] if y is None else y,CUW[c]*k*stand(c),anchor='head',z=z,name=who,**kw)
    if push!=1: s.cam(cx=x*.5+480,cy=(CUY[c] if y is None else y)*.5+270,z=push,dur=6,e='lin')
    return s
def add_cu(s,c,pose,x,y=None,k=1.,z=0,**kw): return s.actor(c,pose,x,CUY[c] if y is None else y,CUW[c]*k*stand(c),anchor='head',z=z,**kw)
# ------------------------------------------------------------------ business
def walk(a,t,x1,dur,step=.17,h=22,tilt=5):
    x0=a.x(t); a.x.to(t,x1,dur,'lin'); n=max(1,int(dur/step)); y0=a.y(t)
    for i in range(n): u=t+i*dur/n; a.y.to(u,y0-h,dur/n/2,'out'); a.y.to(u+dur/n/2,y0,dur/n/2,'in'); a.rot.to(u,tilt if i%2 else -tilt,dur/n,'io')
    a.rot.to(t+dur,0,.12); return t+dur
def zip_in(a,t,x0,x1,dur=.3): a.x.v0=x0; a.x.to(t,x1,dur,'back'); a.rot.to(t,(8 if x1<x0 else -8),.05); a.rot.to(t+dur*.7,0,.25,'back')
def hop(a,t,h=60,dur=.3):
    y0=a.y(t); a.sy.to(t,.86,.06); a.sy.to(t+.06,1.08,.06); a.y.to(t+.06,y0-h,dur/2,'out'); a.y.to(t+.06+dur/2,y0,dur/2,'in'); a.sy.to(t+.06+dur,.85,.05); a.sy.to(t+.13+dur,1,.16,'back')
def boing(a,t0,t1,h=70,per=.42):
    """keep jumping: up fast, hang, slam, squash; every third jump is a bit bigger"""
    y0=a.y(t0); t=t0; i=0
    while t+per<t1+.05:
        q=h*(1.35 if i%3==2 else 1.); a.sy.to(t,1.07,.05); a.y.to(t,y0-q,per*.42,'out'); a.y.to(t+per*.42,y0,per*.36,'in'); a.sy.to(t+per*.78,.87,.05); a.sy.to(t+per*.78+.05,1.,.05); t+=per; i+=1
def punchin(s,*C):
    """hard camera cuts inside a take: (time, zoom, cx, cy), each followed by a slow creep"""
    for t,z,x,y in C:
        s.cx.to(t,x); s.cy.to(t,y); s.cz.to(t,z); s.cz.to(t+.001,z*1.05,5,'lin')
def shiver(a,t,d,amp=5): a.jx.to(t,amp); a.jx.to(t+d,0)
def beeps(s,t0,t1,per=.95,vol=.16):
    q=s.t; t=t0
    while t<t1: s.t=t; s.sfx('beep',vol); t+=per
    s.t=q
def still_eyes(a): a.noblink=True; return a
# ------------------------------------------------------------------ supers (OFL fonts)
def font(n,sz): import glob as G; f=[p for p in G.glob(f'{R}/fonts/*.ttf') if n in os.path.basename(p)]; return ImageFont.truetype(f[0],sz)
def sup(txt,f='bowlby',sz=120,fill=(255,230,40),stroke=(200,20,30),sw=10,shadow=8,track=0,rot=0):
    F=font(f,sz); L=txt.split('\n'); m=sw+shadow+12; w=int(max(F.getlength(l)+track*len(l) for l in L))+2*m; lh=int(sz*1.12); h=lh*len(L)+2*m
    im=Image.new('RGBA',(w,h),(0,0,0,0)); d=ImageDraw.Draw(im)
    for layer in ((shadow,(0,0,0,170),(0,0,0,170)),(0,fill+(255,),stroke+(255,))):
        o,fc,sc=layer
        if o==0 and not shadow: pass
        for i,l in enumerate(L):
            lw=F.getlength(l)+track*(len(l)-1); x=(w-lw)/2+o; y=m+i*lh+o
            if track:
                for c in l: d.text((x,y),c,font=F,fill=fc,stroke_width=sw,stroke_fill=sc); x+=F.getlength(c)+track
            else: d.text((x,y),l,font=F,fill=fc,stroke_width=sw,stroke_fill=sc)
    if rot: im=im.rotate(rot,expand=True,resample=Image.BICUBIC)
    a=np.array(im)[...,[2,1,0,3]].astype(np.float32); a[...,:3]*=a[...,3:]/255; return a.round().astype(np.uint8)
def addsup(s,txt,x,y,t0=0,t1=1e9,z=90,pop=True,scale=1.,**k):
    im=sup(txt,**k); p=s.prop(im,x,y,im.shape[0]*scale,z=z,t0=t0,t1=t1,twos=False)
    if pop: p.sx.v0=p.sy.v0=.2; p.sx.to(t0,1,.22,'back'); p.sy.to(t0,1,.22,'back')
    return p
def full(name,img,room='dry',z0=1.03,z1=1.14,dur=5.,c0=(960,540),c1=(960,540)):
    """full-frame illustration with a slow move"""
    s=Shot(name,f'{R}/art/cutx/{img}.png',(c0[0],c0[1],z0)); s.room=room; s.cam(c1[0],c1[1],z1,dur,'lin'); return s
