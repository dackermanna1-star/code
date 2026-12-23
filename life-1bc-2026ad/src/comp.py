"""comp.py indir outdir|- frames...  : effects, lens, grade, type.  Pure function of the frame number."""
import sys,os,math,random,importlib,numpy as np,cv2; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy; import lib; from lib import lerp,clamp,prog,ss,io3,io5,out3,out5,in3,back,sundir
import fx; from fx import *; from view import load; from PIL import Image,ImageDraw,ImageFont
cv2.setNumThreads(1); W,H=1920,1080; FPS=30; SC=[('a',0,6),('c',6,8.5),('d',8.5,10.5),('e',10.5,13.5),('f',13.5,16),('g',16,18.5),('h',18.5,20),('i',20,22),('j',22,24),('k',24,27),('l',27,28.5),('m',28.5,30.001)]
M={}
def mod(s):
    if s not in M: M[s]=importlib.import_module('s_'+s)
    return M[s]
def scene(t): return next(s for s,a,b in SC if a<=t+1e-6<b)
AT=puffs()
R=lambda n,s,k=1:np.random.RandomState(s).rand(n,k) if k>1 else np.random.RandomState(s).rand(n)
class Fx:
    def __init__(s,cam,cam2,Z): s.c,s.c2,s.Z=cam,cam2,Z; s.sm=[];s.st=[];s.bk=[]
    def puff(s,X,r,rot,al,idn,col,em=(0,0,0),soft=None):
        """world-space puffs: X(n,3) r(n) ..."""
        x,y,z=s.c.proj(X); k=z>.15; rr=np.broadcast_to(r,z.shape); px=rr*s.c.f/np.maximum(z,.15); n=len(z); f=lambda v,m=1:np.broadcast_to(np.asarray(v,float),(n,m)) if m>1 else np.broadcast_to(np.asarray(v,float),(n,)).reshape(n,1)
        near=np.clip((z-rr*.35)/(rr*.6),0,1)   # fade puffs the lens is inside of
        a=np.c_[x,y,px,f(rot),z,(f(al)[:,0]*near),f(idn),f(col,3),f(em,3),f(rr*.6 if soft is None else soft)]; s.sm.append(a[k&(px>.6)&(x>-px)&(x<W+px)&(y>-px)&(y<H+px)])
    def dot(s,X,X0,r,col,al=0.,minpx=.55):
        """streak from previous position X0 (projected with the previous camera) to X"""
        x,y,z=s.c.proj(X); u,v,z0=s.c2.proj(X0); k=(z>.1)&(z0>.1); n=len(z); px=np.broadcast_to(r,(n,))*s.c.f/np.maximum(z,.1); g=np.where(px<minpx,(px/minpx)**2,1.); px=np.maximum(px,minpx); col=np.broadcast_to(np.asarray(col,float),(n,3)); al=np.broadcast_to(np.asarray(al,float),(n,)); add=al<=0
        a=np.c_[lerp(x,u,.55),lerp(y,v,.55),x,y,px,z,np.where(add[:,None],col*g[:,None],col),np.where(add,0,np.maximum(al*g,1e-4))]; s.st.append(a[k&(x>-200)&(x<W+200)&(y>-200)&(y<H+200)])
    def disc(s,X,r,col):
        x,y,z=s.c.proj(X); k=z>.05; n=len(z); s.bk.append(np.c_[x,y,np.broadcast_to(r,(n,)),z,np.broadcast_to(np.asarray(col,float),(n,3))][k])
    def draw(s,img,L=(0,1,.3),sun=(1,1,1),amb=(.3,.3,.3)):
        if s.sm:
            P=np.concatenate(s.sm); P=P[np.argsort(-P[:,4])]; q=P.copy(); q[:,:3]*=.5; h,w=H//2,W//2; zz=np.minimum.reduce([s.Z[0::2,0::2],s.Z[1::2,1::2]]).astype(np.float32); buf=np.zeros((h,w,3),np.float32); tr=np.ones((h,w),np.float32); smoke(buf,tr,zz,AT,q.astype(np.float64),np.r_[sun,amb].astype(float),np.asarray(s.c.ldir(L),float)); buf[:,-1]=buf[:,-2]; buf[-1]=buf[-2]; tr[:,-1]=tr[:,-2]; tr[-1]=tr[-2]; img=img*cv2.resize(tr,(W,H),interpolation=cv2.INTER_LINEAR)[...,None]+cv2.resize(buf,(W,H),interpolation=cv2.INTER_LINEAR)
        img=np.ascontiguousarray(img,np.float32); Z=s.Z.astype(np.float32)
        if s.st: streaks(img,Z,np.concatenate(s.st).astype(float))
        if s.bk: zq=cv2.medianBlur(cv2.medianBlur(Z[2::4,2::4].copy(),5),5); bokeh(img,cv2.resize(zq,(W,H),interpolation=cv2.INTER_LINEAR),np.concatenate(s.bk).astype(float))
        return img
def burst(F,t,t0,c,n,r0,v,life,size,col,seed,al=.55,flat=.25,em=(0,0,0),up=0.):
    """ring of dust thrown out by an impact at t0"""
    u=t-t0
    if u<0 or u>life: return
    q=R(n,seed,6); a=q[:,0]*6.283; d=r0*(.6+.4*q[:,1])+v*(.5+q[:,1])*(1-np.exp(-3.2*u))/3.2; X=np.c_[c[0]+d*np.cos(a),c[1]+d*np.sin(a)*.8,c[2]+size*.25+(flat+q[:,2])*v*.16*(1-np.exp(-2*u))+up*u*q[:,2]]; k=u/life
    F.puff(X,size*(.45+.75*q[:,3])*(.45+1.1*k**.5),q[:,4]*6.28+u*(q[:,5]-.5)*1.2,al*(1-k)**1.4*min(1,u/.05),np.floor(q[:,5]*16),col,em)
def fire(F,t,c,h,w,n,seed,gain=1.,rate=1.5):
    """flame tongues: soft additive capsules that taper, sway and cool as they rise"""
    n=int(n*3.2); q=R(n,seed,6); s_=rate*(.75+.6*q[:,0]); a=(t*s_+q[:,1])%1.; ph=np.floor(t*s_+q[:,1]); an=(q[:,2]*6.283+ph*2.4); hk=(.45+.55*((q[:,3]+ph*.618)%1)); 
    def P(b): d=w*np.sqrt(q[:,4])*(1-b)**.8*(.9+.5*np.sin(b*3.1)); sw=.10*h*b*np.sin(t*6.5+b*5+q[:,5]*2.); return np.c_[c[0]+d*np.cos(an)+sw,c[1]+d*np.sin(an)*.8,c[2]+h*hk*b]
    k=((1-a)**1.1*np.minimum(a*7,1))[:,None]; col=np.where((a<.34)[:,None],np.array([1.9,.98,.34]),np.array([1.5,.46,.085]))*k*gain; F.dot(P(a),P(np.maximum(a-.17,0)),w*.34*(1-.62*a),col*.62)
    m=n//5; e=a[:m]; F.puff(P(1.)[:m]*0+np.c_[c[0]+.14*h*e*np.sin(q[:m,5]*9+t),np.full(m,c[1]),c[2]+h*(.7+1.1*e)],w*(.5+1.1*e),an[:m],.11*np.minimum(e*5,1)*(1-e),np.arange(m)%16,(.10,.08,.075))
def embers(F,t,c,ext,n,seed,v=1.6,r=.018,col=(9,2.6,.45),h=9.,life=3.2,wind=(.8,0)):
    q=R(n,seed,7); a=(t/life+q[:,0])%1; P=lambda a_:np.c_[c[0]+(q[:,1]-.5)*ext[0]+wind[0]*a_*life+.5*np.sin(a_*9+q[:,4]*6.28),c[1]+(q[:,2]-.5)*ext[1]+wind[1]*a_*life+.4*np.cos(a_*8+q[:,5]*6.28),c[2]+h*a_*(.5+q[:,3])]
    F.dot(P(a),P(a-1/FPS/life),r*(.6+q[:,6]),np.array(col)*((1-a)**.6*np.minimum(a*8,1)*(.6+.6*np.sin(t*20+q[:,5]*30)**2))[:,None])
def fall(F,t,c,ext,n,seed,vz,r,col,al,sway=.35,wind=(0,0),spin=False):
    """wrapping box of falling flakes around c"""
    q=R(n,seed,6)
    def P(t_): y=(q[:,2]-t_*vz*(.7+.6*q[:,3])/ext[2])%1; return np.c_[c[0]+(((q[:,0]+wind[0]*t_/ext[0])%1)-.5)*ext[0]+sway*np.sin(t_*2.2+q[:,4]*6.28),c[1]+(((q[:,1]+wind[1]*t_/ext[1])%1)-.5)*ext[1]+sway*np.cos(t_*1.9+q[:,5]*6.28),c[2]+y*ext[2]]
    X,X0=P(t),P(t-1/FPS); X0=np.where(np.abs(X-X0)>1.5,X,X0); g=(.35+.65*np.abs(np.sin(t*9*(.6+q[:,3])+q[:,5]*20)))[:,None] if spin else 1.; F.dot(X,X0,r*(.6+.8*q[:,4]),np.asarray(col)*g if np.ndim(col)==1 else col*g,al)
def column(F,t,c,n,seed,r0,r1,h,wind,rate,col,al,em=(0,0,0),t0=-99,curl=.6):
    """continuous rising plume"""
    q=R(n,seed,5); a=((t*rate+q[:,0])%1); born=t-a/rate; k=(born>t0); X=np.c_[c[0]+wind[0]*a**1.5*h+curl*r1*a*np.sin(q[:,1]*6.28+a*5),c[1]+wind[1]*a**1.5*h+curl*r1*a*np.cos(q[:,2]*6.28+a*4),c[2]+h*a**.85]; F.puff(X[k],(r0+(r1-r0)*a**.7)[k],(q[:,3]*6.28+a*2*(q[:,4]-.5))[k],(al*np.minimum(a*12,1)*(1-a)**.9)[k],np.floor(q[:,4]*16)[k],col,(np.asarray(em)*((1-a[:,None])**5))[k] if np.any(em) else (0,0,0))
G0=dict(exp=1.,sat=1.08,con=1.06,sh=(0,0,0),hi=(1,1,1),bloom=.09,thr=1.1,streak=0.,vig=.30,gr=.012)
def fx_scene(s,t,img,Z,F,cam,m):
    g=dict(G0); sky=(Z>5e3).astype(np.float32); sunx=None
    if s=='a':
        az,el=m.sunpos(t); L=sundir(az,max(el,4)); lt=m.light(t); sc=np.array([1.9,1.05,.55])*lt+np.array([.10,.14,.26])*(1-lt); am=np.array([.34,.36,.45])*lt+np.array([.03,.045,.09])*(1-lt)
        if t<3: q=R(170,3,6); w=np.c_[(q[:,0]-.5)*2.6+.1+.08*np.sin(t*1.3+q[:,3]*9),-.55+q[:,1]*3.4,.03+q[:,2]*.95+.05*np.sin(t*1.1+q[:,4]*9)+.03*t]; f=1-ss(prog(t,1.7,2.6)); d=np.abs(math.dist(cam.p,(0,0,.2))-cam.proj(w)[2]); F.disc(w,2.2+34*d/(d+1.1)*q[:,5]**.5,np.array([1.5,.85,.32])*((.05+.30*q[:,4]**3)*f*(.5+.5*np.sin(t*3+q[:,3]*20)))[:,None])
        else: embers(F,t,(1,2,.3),(26,24),160,5,r=.012,col=(1.6,1.0,.4),h=3.2,life=5.,wind=(.6,.2))
        if t>4.3:
            for i in range(3): burst(F,t,4.80+.1*i,(10.2+(i-1)*4.6,9.6,.1),40,2.2,15,1.2,1.7,(.78,.70,.60),20+i,.30)
            for i in range(3): burst(F,t,4.72+.05*i,(2.6+(i-1)*5,7.5,.1),34,2.4,9,1.1,1.6,(.78,.70,.60),30+i,.26)
            for i,(x,y,t0) in enumerate(((-30,43,4.62),(-24,46,4.8),(-22,38,4.95),(-32,52,5.05),(-26,42,5.25))): burst(F,t,t0,(x,y,1.),52,4,15,1.9,5.2,(.80,.69,.54),40+i,.62,.6)
        sunx=(L,ss((el+2)/6)*lerp(.45,.62,prog(t,1.5,3))); g.update(exp=lerp(.86,.80,prog(t,1.5,3)) if t<4 else lerp(1.35,.92,lt),sat=1.14,sh=(.004,.0,.012),hi=(1.03,1.,.95),bloom=.075); g['rays']=lerp(.20,.34,prog(t,1.5,3))
        return F.draw(img,L,sc,am),g,sunx
    if s=='c':
        L=sundir(m.AZ,m.EL); fall(F,t,(cam.p[0],cam.p[1]+13,-.5),(34,28,17),1900,7,1.7,.021,(.95,.97,1.05),.85,.4,(2.6,0)); fall(F,t,(cam.p[0]*.6,cam.p[1]+3.4,0),(9,6,5),70,9,1.6,.016,(1,1,1.05),.55,.3,(2.6,0))
        for i,(x,y,t0) in enumerate(((-13,20,6.05),(-2,20,6.15),(8,20,6.25),(-24,17,6.3),(19.5,18,6.55),(-3,40,7.02),(13,48,7.05),(-24,20,6.5))): burst(F,t,t0,(x,y,.4),40,6,16,1.5,3.8,(.90,.93,1.),60+i,.36,.7)
        for i in range(4): burst(F,t,6.5+.125*i,(13.2+(i-1.5)*4.6,7.2,.1),34,2.,14,1.1,1.5,(.92,.95,1.),80+i,.40)
        fire(F,t,(-5.2,-8.9,.55),1.7,.42,46,5,1.); embers(F,t,(-5.2,-8.9,.9),(.6,.6),70,6,r=.012,h=4.5,life=1.5,wind=(1.2,0))
        g.update(exp=1.06,sat=1.06,sh=(-.004,.002,.016),hi=(1.02,1.,.97),bloom=.08,con=1.10); return F.draw(img,L,(1.0,.86,.72),(.30,.38,.52)),g,None
    if s=='d':
        for i,(x,y,z,e) in enumerate(m.FIRES): column(F,t,(x,y,z-1),46,90+i,2.4,11,36,(.32,.05),.24,(.11,.085,.08),.55,(1.5,.36,.07)); fire(F,t*.8+i,(x,y,z+4),8,2.6,26,100+i,1.0,.9)
        q=R(46,11,5); X=np.c_[(q[:,0]-.5)*64+t*1.2,-4+q[:,1]*26,.5+q[:,2]*1.0]; F.puff(X,3.8+3*q[:,3],q[:,4]*6.28+t*.12,.17,np.arange(46)%16,(.36,.20,.17))
        fire(F,t,(-5.2,-8.9,.55),1.9,.45,54,5,1.1); embers(F,t,(-2,4,.2),(46,40),640,12,r=.017,h=15,life=3.6,wind=(2.4,-.6)); embers(F,t,(cam.p[0],cam.p[1]+2.5,-.4),(7,3.5),80,13,r=.0028,h=4,life=2.4,wind=(1.2,-.2),col=(7,2.,.35)); embers(F,t,(-5.2,-8.9,.9),(.6,.6),90,6,r=.012,h=4.5,life=1.4)
        g.update(exp=1.18,sat=1.10,sh=(.004,.001,.014),hi=(1.04,.99,.92),bloom=.12,vig=.42,con=1.12); return F.draw(img,(0,.6,-.7),(.95,.28,.10),(.05,.045,.07)),g,None
    if s=='e':
        L=sundir(m.AZ,m.EL)
        for i in range(4): t0=11.62+i*.125; x=17+(i-1.5)*8.4; burst(F,t,t0+.06,(x,28.5,-.6),60,2.2,13,1.2,1.7,(.95,.92,.90),120+i,.16,1.2,up=5); 
        for i in range(4):
            u=t-(11.66+i*.125)
            if 0<u<1.0: q=R(240,130+i,5); a=q[:,0]*6.283; v=np.c_[np.cos(a)*(2+5*q[:,1]),np.sin(a)*(1+3*q[:,1])-2,7+9*q[:,2]]; P=lambda w:np.array([17+(i-1.5)*8.4,28.6,-.5])+np.c_[(q[:,3]-.5)*5,q[:,4]*0,q[:,4]*0]+v*w-np.array([0,0,4.9*2.6])*w*w; F.dot(P(u),P(u-1/FPS),.045+.06*q[:,1],(1.9,1.35,1.0),.75*(1-u)**.5)
        q=R(120,140,5); a=(t*.55+q[:,0])%1; X=np.c_[m.ship_x(t)-13+26*q[:,1]+3*a,31-1.5*q[:,2],-.6+1.6*np.sin(a*3.14)*q[:,3]]; F.puff(X,.8+1.2*a,q[:,4]*6.28,.10*np.sin(a*3.14),np.arange(120)%16,(.95,.9,.9)); w_=q[:,3]*.8; Xs=X+np.c_[0*a,-.3*q[:,4],.9*np.sin(a*3.14)*q[:,4]]; F.dot(Xs,Xs-np.array([.10,0,-.03]),.035+.05*q[:,2],(1.5,1.1,.9),.6*np.sin(a*3.14))
        gulls(F,img,t,cam); sunx=(L,.6); g.update(exp=.80,sat=1.18,sh=(.010,.0,.020),hi=(1.04,1.,.93),bloom=.075,con=1.14); g['rays']=.20; return F.draw(img,L,(2.0,1.1,.6),(.36,.28,.34)),g,sunx
    if s=='f':
        L=sundir(m.AZ,m.EL); yl=m.run(t); q=R(250,150,6); age=q[:,0]*2.3; tb=t-((t*0+age)); 
        # exhaust left behind in world space, chuffing four beats per second
        N=120; tk=np.floor(t*36)/36; b=tk-np.arange(N)/36.; k=b>13.3; b=b[k]; age=t-b; r=R(N,151,6)[k]; ch=.55+.45*np.maximum(0,np.sin(b*6.283*4)); idx=(np.round(b*36).astype(int)); h=np.random.RandomState(5).rand(4000,5)[idx%4000]; y0=np.array([m.run(x) for x in b])+.85
        X=np.c_[7+(h[:,0]-.5)*.5*(1+age*2)-1.8*age,y0+(h[:,1]-.5)*.8+2.2*age,3.9+ (6.2*(1-np.exp(-1.7*age))+.5*age)+(h[:,2]-.5)*.8]; F.puff(X,(.30+2.7*age**.62)*(.8+.4*h[:,3]),h[:,4]*6.28+age*(h[:,0]-.5)*2,np.minimum(.95,ch*1.15)*np.exp(-age*.55)*np.minimum(1,age*14+.3),idx%16,(.93,.90,.86))
        for sx in(-1,1):
            X=np.c_[7+sx*(1.0+3.6*(1-np.exp(-2.4*age))*(.5+.6*h[:,1])),y0+.2+(h[:,2]-.5)*.7+1.2*age,.75+1.5*age*h[:,3]]; kk=age<1.3; F.puff(X[kk],((.18+1.25*age**.6))[kk],(h[:,4]*6.28+age)[kk],(.50*ch*(1-age/1.3).clip(0,1))[kk],(idx%16)[kk],(.95,.92,.88))
        for i,(x,y,hh,rr) in enumerate(m.CHIM): column(F,t,(x,y,hh-1),40,160+i,rr*.6,rr*3.6,24,(1.15,-.15),.16,(.17,.14,.12),.62)
        for i in range(4): burst(F,t,13.75+.125*i,(7+(i-1.5)*4.2,8.4,7.3),44,1.4,8,1.0,1.1,(.62,.48,.36),170+i,.20,.4)
        embers(F,t,(7,yl+.85,4),(.3,.3),60,14,r=.02,h=5,life=1.1,wind=(-1,3)); fl=ss(prog(t,15.62,16.))
        if fl>0: h2=R(60,180,5); X=np.c_[cam.p[0]+(h2[:,0]-.5)*7,cam.p[1]+1.4+h2[:,1]*3.4,.2+h2[:,2]*3.4]; F.puff(X,1.0+1.7*fl*h2[:,3],h2[:,4]*6.28+t,.60*fl,np.arange(60)%16,(1.,.95,.86),(.5*fl,.36*fl,.2*fl),soft=.6)
        im=F.draw(img,L,(1.7,1.12,.62),(.38,.33,.29)); V=np.array([-.06,-1,-.035]); V/=np.linalg.norm(V); b=halfbeam(cam,Z,[7,yl-.4,1.62],V,.20,.13,.55,70); im=im+b[...,None]*np.array([1.,.70,.38])*lerp(.8,1.6,prog(t,14.6,15.6)); im=glow(im,cam,Z,(7,yl-.45,1.62),(1.,.72,.40),lerp(5,60,prog(t,14.5,15.9)**2),.55)
        g.update(exp=.98,sat=1.05,sh=(.006,.004,.002),hi=(1.03,1.,.94),bloom=.11,con=1.12,streak=.05); g['scol']=(1.,.7,.4); return im,g,None
    if s=='g':
        im=img; q=R(26,190,5); X=np.c_[(q[:,0]-.5)*40,-4+q[:,1]*40,.4+q[:,2]*.9]; F.puff(X,3.2+2.5*q[:,3],q[:,4]*6.28+t*.1,.085,np.arange(26)%16,(.55,.50,.50))
        if t>17.72:
            u=t-17.75; q=R(620,191,8); v=np.c_[(q[:,0]-.5)*17,(q[:,1]-.75)*13,5+10*q[:,2]]; P=lambda w:np.array([5.5,7.5,4.5])+np.c_[(q[:,3]-.5)*13,q[:,4]*2,q[:,4]*3]+v*((1-np.exp(-1.6*np.maximum(w,0)))/1.6)-np.array([0,0,2.1])*np.maximum(w,0)**1.35+np.c_[.25*np.sin(w*5+q[:,5]*9),.2*np.cos(w*4+q[:,6]*9),0*q[:,0]]; f=np.abs(np.sin(t*11*(.5+q[:,7])+q[:,5]*20)); col=np.where((q[:,6]>.72)[:,None],np.array([1.8,.22,.14]),np.array([2.6,1.55,.50]))*(.18+1.5*f**3)[:,None]; F.dot(P(u),P(u-1/FPS),.040+.03*q[:,4],col,.95)
        im=F.draw(im,(0,.5,-.8),(.55,.34,.18),(.10,.10,.17))
        for x,y in m.LAMPS[:12]:
            o=m.lamp_on(y); 
            if t>o: im=glow(im,cam,Z,(x,y,3.65),(1.,.62,.30),2.6*(1+2*math.exp(-9*(t-o))),.42)
        g.update(exp=1.25,sat=1.08,sh=(.0,.002,.016),hi=(1.04,1.,.93),bloom=.085,streak=.04,con=1.08); g['scol']=(1.,.72,.42); return im,g,None
    if s=='h':
        fall(F,t,(cam.p[0],cam.p[1]+12,-.3),(34,26,15),900,17,.75,.020,(.42,.45,.50),.75,.5,(.5,0),True); im=F.draw(img,(0,.5,-.8),(.3,.34,.42),(.05,.06,.08))
        D=cam.rays(W//4,H//4); zq=cv2.resize(Z,(W//4,H//4),interpolation=cv2.INTER_NEAREST); acc=np.zeros((H//4,W//4))
        for k,(x,y,*_) in enumerate(m.BEAMS): acc+=beam(cam,D,zq,(x,y,0),m.beam_dir(k,t),1.5,.022,.17*ss(prog(t,18.62+.12*k,18.75+.12*k)),900,.7)
        acc=cv2.GaussianBlur(acc.astype(np.float32),(0,0),1.2); im=im+cv2.resize(acc,(W,H),interpolation=cv2.INTER_LINEAR)[...,None]*np.array([.80,.92,1.12]); w=ss(prog(t,19.76,20.0)); im=im+w*w*np.array([1.1,1.25,1.5])
        g.update(exp=1.35,sat=.55,sh=(-.002,.001,.010),hi=(.97,1.,1.05),bloom=.10,con=1.10,vig=.45); return im,g,None
    if s=='i':
        ig=ss(prog(t,20.,20.2)); h=m.rise(t); RX,RY=m.RX,m.RY; hot=np.array([1.,.46,.15]); u=t-20.
        N=210; q=R(N,200,7); b=q[:,0]*2.0; age=u-b; k=age>0; a=age[k]; q=q[k]; sd=np.sign(q[:,1]-.5); d=(12+78*q[:,2])*(1-np.exp(-1.3*a)); X=np.c_[RX+sd*d+(q[:,3]-.5)*16,RY-12-34*q[:,4]*(1-np.exp(-a))+(q[:,5]-.5)*22,-3+(6+25*q[:,6])*(1-np.exp(-.9*a))]; near=np.exp(-d/34)[:,None]; F.puff(X,(5+17*a**.55)*(.7+.6*q[:,3]),q[:,4]*6.28+a*(q[:,5]-.5),.80*np.minimum(1,a*7),np.floor(q[:,6]*16),(.85,.80,.78),hot*near*2.4*ig,soft=12)
        n=70; q=R(n,201,5); a=(t*2.2+q[:,0])%1; zz=2+h; Lp=max(5,min(105,6+h*1.0)); X=np.c_[RX+(q[:,1]-.5)*5*(1+a*2.2),RY-7+(q[:,2]-.5)*5,zz-Lp*a]; F.puff(X,3.6+6*a,q[:,3]*6.28+t*3,.42*ig*(1-a)**.6,np.floor(q[:,4]*16),(.3,.2,.15),hot*np.array([8,6.5,4.5])*((1-a)[:,None]**1.4))
        embers(F,t*1.6,(RX,RY-14,4),(70,20),int(260),18,r=.17,h=40,life=1.7,wind=(0,0),col=(8*ig,2.8*ig,.6*ig)); im=F.draw(img,(0,-.45,-.9),1.25*hot*ig+.03,(.045+.10*ig,.040+.05*ig,.07+.03*ig)); im=glow(im,cam,Z*0+1e6,(RX,RY-6,max(1,h-12)),(1.,.50,.20),30*ig*(.93+.09*math.sin(t*61)),6.5); w=ss(prog(t,21.76,22.)); im=im+w**2*np.array([2.6,1.5,.8]); 
        g.update(exp=1.12,sat=1.10,sh=(.003,.0,.016),hi=(1.03,1.,.95),bloom=.10,streak=.03,con=1.10); g['scol']=(1.,.6,.3); return im,g,None
    if s=='j':
        for i in range(4):
            u=t-(22.25+.25*i)
            if 0<u<1.4: q=R(150,210+i,5); a=q[:,0]*6.283; v=np.c_[np.cos(a)*(1+2.6*q[:,1]),np.sin(a)*(1+2.6*q[:,1])-.6,.6+1.9*q[:,2]]; P=lambda w:np.array([4.6+(i-1.5)*3.9,8.6,.02])+np.c_[(q[:,3]-.5)*3.4,q[:,4]*.3,q[:,4]*0]+v*w-np.array([0,0,.81])*w*w; F.dot(P(u),P(u-1/FPS),.018+.03*q[:,3],(.62,.60,.57),.8)
        im=F.draw(img); g.update(exp=.90,sat=1.12,sh=(-.001,.0,.004),hi=(1.,1.,1.02),bloom=.06,con=1.14,vig=.34); return im,g,None
    if s=='k':
        im=img; cols=[(1.,.35,.75),(.3,.8,1.),(1.,.72,.28),(.55,.45,1.),(.4,1.,.7)]
        for j,(t0,x,y,z,c,sz) in enumerate(((25.0,-60,330,235,0,75),(25.25,40,340,265,1,85),(25.5,115,320,225,2,75),(25.75,-20,350,285,3,90),(26.0,150,340,250,4,80),(26.125,-110,340,255,2,80),(26.375,70,360,300,0,95),(26.5,-40,330,240,1,80),(26.625,20,300,190,2,70),(26.7,120,330,210,3,80))):
            u=t-t0
            if 0<u<1.5: q=R(240,220+j,4); th=q[:,0]*6.283; ph=np.arccos(2*q[:,1]-1); v=np.c_[np.sin(ph)*np.cos(th),np.sin(ph)*np.sin(th),np.cos(ph)]*(.88+.16*q[:,2])[:,None]; P=lambda w:np.array([x,y,z])+v*sz*(1-math.exp(-2.6*max(w,0)))-np.array([0,0,14.])*max(w,0)**2; f=(1-u/1.5)**1.6*(.7+.5*np.sin(t*37+q[:,3]*40)); F.dot(P(u),P(u-2.4/FPS),.75,np.array(cols[c])*np.maximum(f,0)[:,None]*11+f[:,None]*2.0*(u<.3))
        w=in3(prog(t,26.55,27.))
        if w>0: q=R(80,230,5); X=cam.p+np.c_[(q[:,0]-.5)*260,(q[:,1]-.5)*150,(q[:,2]-.5)*190]@np.eye(3)+np.array([12,120,-85.]); F.puff(X,34+46*q[:,3],q[:,4]*6.28,.62*w,np.arange(80)%16,(.62,.50,.78),(.10,.07,.16),soft=30)
        D=cam.rays(W//4,H//4); zq=cv2.resize(Z,(W//4,H//4),interpolation=cv2.INTER_NEAREST); acc=np.zeros((H//4,W//4,3),np.float32); on=ss(prog(t,25.4,25.8))
        if on>0:
            for k in range(7): x=22+(k-3)*62; a=.34*math.sin(t*1.5+k*1.9); b=beam(cam,D,zq,(x,300,0),np.array([math.sin(a),.05,math.cos(a)]),2.0,.012,.085*on,900,.6); acc+=b[...,None].astype(np.float32)*np.array(cols[k%5],np.float32)
            im=im+cv2.resize(acc,(W,H),interpolation=cv2.INTER_LINEAR)
        im=F.draw(im,(.3,.5,.4),(.9,.45,.65),(.30,.24,.44)); g.update(exp=1.02,sat=1.12,sh=(.004,.0,.016),hi=(1.02,.99,1.),bloom=.085,streak=.035,con=1.10,thr=1.6); g['scol']=(.6,.75,1.); return im,g,None
    if s=='l':
        q=R(900,240,5); th=q[:,0]*6.283; ph=np.arccos(2*q[:,1]-1); X=np.c_[np.sin(ph)*np.cos(th),np.sin(ph)*np.sin(th),np.cos(ph)]*4000; c0=np.array([[1.,.9,.8],[.8,.9,1.]])[(q[:,2]>.5).astype(int)]; F.dot(X,X,.1,c0*((.25+3*q[:,3]**6)[:,None])*900,minpx=.8); im=F.draw(img); g.update(exp=1.12,sat=1.12,bloom=.10,con=1.10,streak=.05); g['scol']=(.5,.75,1.); sunx=None; return im,g,(np.array(m.SD),.85)
    if s=='m':
        L=sundir(m.AZ,m.EL); q=R(150,250,6); w=np.c_[(q[:,0]-.5)*3.2+.3+.08*np.sin(t*1.3+q[:,3]*9),-.9+q[:,1]*4.6,.03+q[:,2]*1.3+.05*np.sin(t*1.1+q[:,4]*9)+.04*(t-28.5)]; d=np.abs(math.dist(cam.p,(.36,-.05,.3))-cam.proj(w)[2]); F.disc(w,2.0+30*d/(d+1.4)*q[:,5]**.5,np.array([1.6,.92,.36])*((.05+.32*q[:,4]**3)*(.5+.5*np.sin(t*3+q[:,3]*20)))[:,None]); g.update(exp=1.0,sat=1.14,sh=(.004,.0,.012),hi=(1.03,1.,.95),bloom=.12); g['rays']=.55; return F.draw(img),g,(L,1.)
def halfbeam(cam,Z,p,v,r0,tan,I,L):
    D=cam.rays(W//2,H//2); return cv2.resize(cv2.GaussianBlur(beam(cam,D,cv2.resize(Z,(W//2,H//2),interpolation=cv2.INTER_NEAREST),p,v,r0,tan,I,L,1.).astype(np.float32),(0,0),1.),(W,H),interpolation=cv2.INTER_LINEAR)
YX=np.mgrid[0:H,0:W].astype(np.float32)
def glow(im,cam,Z,p,col,I,r):
    """soft halo around a light, hidden when the source is"""
    x,y,z=cam.proj(np.array([p],float)); x,y,z=x[0],y[0],z[0]
    if z<.1 or not(-400<x<W+400 and -400<y<H+400): return im
    xi,yi=int(clamp(x,2,W-3)),int(clamp(y,2,H-3)); vis=float((Z[yi-2:yi+3,xi-2:xi+3]>z-1.2).mean()) if (0<=x<W and 0<=y<H) else .6
    if vis<=0: return im
    R_=max(3.,r*cam.f/z); q=int(min(max(R_*9,40),1500)); x0,x1,y0,y1=max(0,int(x-q)),min(W,int(x+q)),max(0,int(y-q)),min(H,int(y+q))
    if x1<=x0 or y1<=y0: return im
    d2=((YX[1,y0:y1,x0:x1]-x)**2+(YX[0,y0:y1,x0:x1]-y)**2)/(R_*R_); f=(1/(1+d2*1.4)**1.5)*np.clip(1-np.sqrt(d2)/9,0,1); im[y0:y1,x0:x1]+=(f*I*.12*vis)[...,None]*np.array(col,np.float32); return im
def gulls(F,img,t,cam):
    q=R(11,260,6); 
    for i in range(11):
        x=8+(q[i,0]-.5)*46+3.2*(t-12)*(1 if q[i,1]>.4 else -1); y=34+q[i,2]*40; z=9+q[i,3]*13+math.sin(t*1.7+i); w=.85; f=math.sin(t*9*(.8+.4*q[i,4])+q[i,5]*6); P=np.array([[x-w,y,z+.45*f],[x-w*.4,y,z+.18*(1-abs(f))],[x,y,z],[x+w*.4,y,z+.18*(1-abs(f))],[x+w,y,z+.45*f]]); F.dot(P[1:],P[:-1],.055,(.10,.075,.08),.96); k=F.st.pop(); u,v,_=cam.proj(P); k[:,0]=u[:-1][:len(k)]; k[:,1]=v[:-1][:len(k)]; F.st.append(k)
# ---- population line + label
POP=[(0,255),(4,255),(4.6,206),(5.9,207),(6.1,254),(7,285),(8.45,443),(8.7,443),(10.35,374),(10.6,440),(11.6,453),(13.2,520),(13.9,1000),(14.6,1245),(15.7,1500),(16.6,1965),(18.3,2060),(19.2,2350),(19.9,2560),(20.7,3400),(21.4,3620),(23.6,3850),(24.4,5000),(25.1,6170),(25.7,7100),(26.5,8300),(30.1,8300)]
from scipy.interpolate import PchipInterpolator
_pc=PchipInterpolator(*map(np.array,zip(*POP)))
def pop(t): return float(_pc(min(max(t,0),30)))
FT={}
def font(w,s): return FT.setdefault((w,s),ImageFont.truetype(f'{ROOT}/fonts/inter-tight-{w}.ttf',s))
def track(d,xy,s,f,fill,tr=0,anchor='l'):
    w=sum(d.textlength(c,font=f)+tr for c in s)-tr; x=xy[0]-(w if anchor=='r' else w/2 if anchor=='m' else 0)
    for c in s: d.text((x,xy[1]),c,font=f,fill=fill,anchor='ls'); x+=d.textlength(c,font=f)+tr
    return w
def hud(t):
    """white coverage mask, drawn at 2x"""
    a=ss(prog(t,2.6,3.3))
    if a<=0: return None
    im=Image.new('L',(W*2,360*2),0); d=ImageDraw.Draw(im); x0,x1,yb,hh=96,W-96,300,150; X=lambda u:x0+(x1-x0)*prog(u,2.6,27.2)
    Y=lambda p:yb-hh*(p/8300); T=min(t,27.2); le=1-ss(prog(t,28.6,29.0)); us=np.arange(2.6,T+1e-6,1/60.); pts=[(X(u)*2,Y(pop(u))*2) for u in us]+[(X(T)*2,Y(pop(T))*2)]
    d.line([(x0*2,(yb+7)*2),(x1*2,(yb+7)*2)],fill=int(54*a*le),width=2)
    if len(pts)>1 and le>0: d.line(pts,fill=int(235*a*le),width=5,joint='curve')
    px,py=X(T),Y(pop(T)); r=5.5; d.ellipse([(px-r)*2,(py-r)*2,(px+r)*2,(py+r)*2],fill=int(255*a*le)); p=pop(t); num=f'{p:.0f}' if p<995 else f'{p/1000:.2f}' if p<8295 else '8.3'; un='MILLION' if p<995 else 'BILLION'
    f1,f2,f3=font(700,116),font(600,50),font(600,36); w=d.textlength(num,font=f1)/2+12+sum(d.textlength(c,font=f2)+4 for c in un)/2; right=ss(prog(px+18+w,W-140,W-60)); lx=lerp(px-4,x1-w,1 if px-4+w>x1 else 0); under=[Y(pop(u)) for u in np.arange(2.6,T+.01,.1) if lx-8<=X(u)<=lx+w+8]; ly=min(under+[py,yb])-22
    d.text((lx*2,ly*2),num,font=f1,fill=int(255*a),anchor='ls'); track(d,(lx*2+d.textlength(num,font=f1)+24,ly*2),un,f2,int(235*a),6); track(d,(lx*2+3,(ly-52)*2),'PEOPLE ALIVE',f3,int(200*a),6); m=np.asarray(im.resize((W,360),Image.LANCZOS),np.float32)/255; return m
def endcard(t):
    a=prog(t,29.0,29.5)
    if a<=0: return None
    im=Image.new('L',(W,H),0); d=ImageDraw.Draw(im); s='Still growing.'; f=font(600,104); x=W/2+30; w=d.textlength(s,font=f); x=W*.60-w/2+150; y=262
    for i,c in enumerate(s):
        k=out5(prog(t,29.0+i*.018,29.42+i*.018)); 
        if k>0: d.text((x,y+34*(1-k)),c,font=f,fill=int(255*k),anchor='ls')
        x+=d.textlength(c,font=f)
    return np.asarray(im,np.float32)/255
# light carries every cut, but in the colour and at the speed of its own source; only the headlamp and ignition blow right out
CUTS={6.:((1.5,1.7,2.1),.15,.05),8.5:((3.0,.78,.10),.17,.12),10.5:((2.6,1.25,.34),.22,.10),13.5:((.95,.86,.76),.30,.10),16.:((7.,4.4,2.1),.13,.07),20.:((3.2,3.4,3.8),.10,.05),22.:((2.6,2.3,2.0),.13,.04),24.:((.55,.80,1.9),.16,.12),27.:((.75,.42,1.05),.17,.10),28.5:((1.9,1.12,.45),.26,.12)}
def cutw(t):
    W_=0; col=np.zeros(3)
    for c,(k,dn,up) in CUTS.items():
        w=math.exp(-(t-c)/dn*2.6) if c<=t<c+dn*2.4 else ss(1-(c-t)/up)**2*.8 if c-up<t<c else 0
        if w>.004: W_=w; col=np.array(k)
    return W_,col
def frame(f,ind):
    t=f/FPS; s=scene(t); m=mod(s); d=load(f'{ind}/{f:04d}.exr'); k=[x for x in d if 'Combined' in x][0]; img=d[k][...,:3].astype(np.float32); Z=d[[x for x in d if x.endswith('.Z')][0]].astype(np.float32); img=np.nan_to_num(np.clip(img,0,400))
    if img.shape[1]!=W: lg=cv2.resize(np.log1p(img*4),(W,H),interpolation=cv2.INTER_LANCZOS4); img=np.maximum(np.expm1(lg)/4,0); b=cv2.GaussianBlur(img,(0,0),1.1); img=np.clip(img+.45*(img-b),0,None)*(1.); Z=cv2.resize(Z,(W,H),interpolation=cv2.INTER_NEAREST)
    if s in 'am' and (s=='m' or t<2.4):   # far, fully defocused background: smooth residual sampling speckle
        far=12 if s=='m' else lerp(3,40,ss(prog(t,1.25,1.8))); mk=cv2.GaussianBlur(cv2.medianBlur(((Z>far)*255).astype(np.uint8),9).astype(np.float32)/255,(0,0),3); q=np.minimum(img,6); bl=cv2.GaussianBlur(q*mk[...,None],(0,0),7)/np.maximum(cv2.GaussianBlur(mk,(0,0),7),1e-3)[...,None]; w_=(mk*(1. if s=='m' else 1-ss(prog(t,1.6,2.4))))[...,None]; img=img*(1-w_)+bl*w_
    for i in(0,1): img[i]=img[2]; img[-1-i]=img[-3]; img[:,i]=img[:,2]; img[:,-1-i]=img[:,-3]
    soft=(s=='a' and t<2.4) or s=='m'
    cam=Cam(m.cam(t),W,H); cam2=Cam(m.cam(max(t-1/FPS,m.T0)),W,H); F=Fx(cam,cam2,Z); img,g,sunx=fx_scene(s,t,img,Z,F,cam,m); img=img.astype(np.float32)
    if sunx is not None:
        L,a=sunx; x,y,z=cam.proj(cam.p+np.array(L)*1e5); x,y,z=x[0],y[0],z[0]
        if z>0 and -900<x<W+900 and -900<y<H+900 and a>0:
            sky=(Z>5e3).astype(np.float32) if s!='l' else (Z>1e5).astype(np.float32); sky=cv2.GaussianBlur(sky,(0,0),4) if soft else sky; d2=(YX[1]-x)**2+(YX[0]-y)**2; r=math.tan(math.radians(.55 if s!='l' else .8))*cam.f; disc=1/(1+np.exp(np.minimum((np.sqrt(d2)-r)/1.6,60))); sc=np.array([1.,.66,.34],np.float32) if s!='l' else np.array([1.,.95,.88],np.float32); img+=(disc*sky*16*a)[...,None]*sc
            if g.get('rays'): img+=godrays(img,sky,x,y,g['rays']*a)*np.array([1.05,.92,.74],np.float32)
            vis=float(cv2.blur(sky[max(0,int(y)-24):max(1,int(y)+24),max(0,int(x)-24):max(1,int(x)+24)],(9,9)).mean()) if 0<=x<W and 0<=y<H else .15
            if vis>0: flare(img,x,y,a*vis*(1. if s!='l' else 1.6),sc)
    w,col=cutw(t)
    if w>0: img=img*(1-.75*w)+np.array(col,np.float32)*w
    if 18.5<=t<19.: fl=(1 if t<18.533 else .15 if t<18.6 else .8 if t<18.633 else ss(prog(t,18.66,19.0))); img*=fl
    img=bloom(img*g['exp'],g['bloom'],g['thr'],g['streak'],g.get('scol',(1,1,1)))
    # lens: chromatic fringe + vignette
    e=.0011; img=np.stack([cv2.warpAffine(img[...,i],np.float32([[1+q,0,-q*W/2],[0,1+q,-q*H/2]]),(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE) for i,q in enumerate((e,0,-e))],-1); rr=((YX[1]/W-.5)**2*1.15+(YX[0]/H-.5)**2)*2; img*=(1-g['vig']*np.clip(rr,0,1)**1.35)[...,None]
    if t<.5: img*=ss(prog(t,-.05,.42))
    x=aces(np.maximum(img,0)*1.0); l=x@np.array([.2126,.7152,.0722],np.float32); x=l[...,None]+(x-l[...,None])*g['sat']; x=x*np.array(g['hi'],np.float32)+np.array(g['sh'],np.float32)*(1-l[...,None])**2*1.6; x=np.clip(x,0,1); x=np.clip(.5+(x-.5)*g['con'],0,1)*.35+.65*np.clip(x+(g['con']-1)*1.4*(x-.42)*(1-np.abs(2*x-1)),0,1)
    h=hud(t); red=ss(prog(t,8.7,8.95))*(1-ss(prog(t,10.35,10.5)))
    if h is not None: b=x[H-360:]; sh=cv2.GaussianBlur(h,(0,0),9)[...,None]; b*=(1-.42*(1-ss(prog(float(b.mean()),.55,.80)))*(1-min(1,1.3*w))*ss(prog(t,2.6,3.3))*(np.linspace(0,1,360,dtype=np.float32)**1.6))[:,None,None]; b*=1-.60*np.clip(sh*2.2,0,1); b[:]=b*(1-h[...,None])+h[...,None]*(np.array([1.,.985,.95],np.float32)*(1-red)+red*np.array([1.,.36,.22],np.float32))
    q=endcard(t)
    if q is not None: sh=cv2.GaussianBlur(q,(0,0),16)[...,None]; x*=1-.38*np.clip(sh*1.4,0,1); x=x*(1-q[...,None])+q[...,None]*np.array([1.,.985,.95],np.float32)
    n=np.random.RandomState(f).normal(0,1,(H,W)).astype(np.float32); n=cv2.GaussianBlur(n,(0,0),.7)*1.7; x=x+(n*g['gr']*(1-.6*np.abs(2*l-1)))[...,None]; return (np.clip(x,0,1)*255+.5).astype(np.uint8)
def flare(img,x,y,a,col):
    d=np.sqrt((YX[1]-x)**2+(YX[0]-y)**2); img+=(a*(.55*np.exp(-d/90)+.16*np.exp(-d/330)))[...,None]*col*1.6; s=np.exp(-np.abs(YX[0]-y)/2.4)*np.exp(-np.abs(YX[1]-x)/420); img+=(a*.55*s)[...,None]*col
    for k,r,i in((-.35,26,.030),(-.62,60,.016),(-.9,18,.045),(.45,38,.020),(-1.25,110,.010)):
        gx,gy=W/2+(x-W/2)*k,H/2+(y-H/2)*k; q=np.hypot(YX[1]-gx,YX[0]-gy); img+=(a*i*(1/(1+np.exp((q-r)/2.5)))*(.6+.6*(q/r).clip(0,1)**3))[...,None]*np.array([.6,1.,.75] if r>30 else [1.,.7,.4],np.float32)
if __name__=='__main__':
    ind,out=sys.argv[1:3]; fr=[]
    for a in sys.argv[3:]:
        if a.startswith('t='): fr.append(round(float(a[2:])*FPS))
        elif '-' in a: p,q=a.split('-'); fr+=range(int(p),int(q)+1)
        else: fr.append(int(a))
    if out.endswith(('.mkv','.mp4')):
        import subprocess; p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-preset','ultrafast','-qp','0','-pix_fmt','yuv444p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=out_color_matrix=bt709:out_range=tv',out],stdin=subprocess.PIPE)
        for f in fr: p.stdin.write(frame(f,ind).tobytes()); print('C',f,flush=True)
        p.stdin.close(); p.wait()
    else:
        os.makedirs(out,exist_ok=True)
        for f in fr: Image.fromarray(frame(f,ind)).save(f'{out}/{f:04d}.png'); print('C',f,flush=True)
