"""Tileable utility textures: multi-purpose noise, ocean normals, caustics (photon-splatted refraction), glass smudges, veined marble, brushed metal, rug/art."""
import numpy as np, os
from PIL import Image, ImageFilter, ImageDraw
O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/tex/'); R=np.random.default_rng(5)
def spec(n,p,lo=1,hi=1e9,aniso=(1,1),seed=None):
    r=np.random.default_rng(seed) if seed is not None else R; f=np.fft.fftfreq(n)*n; X,Y=np.meshgrid(f*aniso[0],f*aniso[1]); k=np.hypot(X,Y); k[0,0]=1
    A=np.where((k>=lo)&(k<=hi),k**(-p),0); a=np.fft.ifft2(A*np.exp(2j*np.pi*r.random((n,n)))).real; a-=a.mean(); return a/a.std()
sv=lambda a,n,q=92,**k: Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(O+n,quality=q,**k)
n=512
# noise: R soft fbm, G crisp fbm, B hairline scratches
sc=Image.new('L',(n*2,n*2),0); d=ImageDraw.Draw(sc)
for _ in range(260):
    x,y=R.random(2)*n*2; a=R.random()*6.28; L=R.random()**2*220+20; c=int(R.random()**2*190+30); bx=(R.random()-.5)*20
    pts=[(x+np.cos(a)*L*t-np.sin(a)*bx*t*t,y+np.sin(a)*L*t+np.cos(a)*bx*t*t) for t in np.linspace(0,1,9)]
    for ox in(-n*2,0,n*2):
        for oy in(-n*2,0,n*2): d.line([(p+ox,q+oy) for p,q in pts],fill=c,width=1)
sc=np.asarray(sc.resize((n,n),Image.LANCZOS)).astype(float)/255*1.6
sv(np.stack([spec(n,1.9)*.155+.5,spec(n,1.25,3)*.155+.5,sc],-1),'noise.jpg',95,subsampling=0)
# ocean surface: directional spectrum -> slopes + height
m=512; f=np.fft.fftfreq(m)*m; X,Y=np.meshgrid(f,f); k=np.hypot(X,Y); k[0,0]=1; ang=np.arctan2(Y,X); A=k**-1.75*np.exp(-(3.2/k)**2)*(.25+.75*np.cos(ang-.4)**2)*np.exp(-(k/170)**2)
S=A*np.exp(2j*np.pi*R.random((m,m))); h=np.fft.ifft2(S).real; sx=np.fft.ifft2(S*2j*np.pi*X/m).real; sy=np.fft.ifft2(S*2j*np.pi*Y/m).real; s=max(sx.std(),sy.std()); hh=h/h.std()
sv(np.stack([sx/s*.14+.5,sy/s*.14+.5,hh*.15+.5],-1),'waves.jpg',93,subsampling=0)
# caustics: refract a dense photon grid through a small wave field
q=512; A=k**-2.1*np.exp(-(2.2/k)**2)*np.exp(-(k/26)**2); S=A*np.exp(2j*np.pi*R.random((q,q))); gx=np.fft.ifft2(S*2j*np.pi*X/q).real; gy=np.fft.ifft2(S*2j*np.pi*Y/q).real; sd=gx.std(); up=6
yy,xx=np.mgrid[0:q*up,0:q*up]/up; from numpy import roll
def smp(a):
    x0=np.floor(xx).astype(int); y0=np.floor(yy).astype(int); u=xx-x0; v=yy-y0; x1=(x0+1)%q; y1=(y0+1)%q; return a[y0,x0]*(1-u)*(1-v)+a[y0,x1]*u*(1-v)+a[y1,x0]*(1-u)*v+a[y1,x1]*u*v
D=15.5; px=(xx+smp(gx)/sd*D)%q; py=(yy+smp(gy)/sd*D)%q; H,_,_=np.histogram2d(py.ravel(),px.ravel(),bins=q,range=[[0,q],[0,q]]); H/=H.mean()
im=Image.fromarray(np.clip(H/7,0,1).astype(np.float32)); H=np.asarray(im.filter(ImageFilter.GaussianBlur(.7))) if False else np.clip(H/7,0,1); H=(H+roll(H,1,0)+roll(H,1,1)+roll(H,-1,0)+roll(H,-1,1))/5
sv(np.clip(H,0,1)**.62,'caustic.jpg',90)
# glass smudges: R fingerprints & palm smears, G dried water spots
W=1024; sm=np.zeros((W,W)); yy,xx=np.mgrid[0:W,0:W]
for _ in range(46):
    cx,cy=R.random(2)*W; a=R.random()*3.14; r=R.uniform(13,19); dx=(xx-cx+W/2)%W-W/2; dy=(yy-cy+W/2)%W-W/2; u=dx*np.cos(a)+dy*np.sin(a); v=-dx*np.sin(a)+dy*np.cos(a); e=np.hypot(u/r,v/(r*1.38)); msk=np.clip((1-e)*5,0,1)
    wh=np.hypot(u*1.0,(v+r*.25)*.8)+2.2*np.sin(np.arctan2(v,u)*2+R.random()*6); sm=np.maximum(sm,msk*(.45+.55*np.sin(wh*2.05))*R.uniform(.35,.95))
sme=np.clip(spec(W,1.5,2,60,(1,3.2))*.22,0,1)*np.clip(spec(W,1.8,1,9)*.5,0,1); sm=np.clip(sm+sme*.8,0,1); sp=np.zeros((W,W))
for _ in range(900):
    cx,cy=R.integers(0,W,2); r=R.uniform(1.5,6.5); z=int(r+3); ys=np.arange(cy-z,cy+z+1); xs=np.arange(cx-z,cx+z+1); Y2,X2=np.meshgrid(ys-cy,xs-cx,indexing='ij'); e=np.hypot(X2,Y2); sp[np.ix_(ys%W,xs%W)]+=np.exp(-((e-r)/.9)**2)*R.uniform(.2,.7)+.12*(e<r)
sv(np.stack([sm,np.clip(sp,0,1),np.zeros_like(sm)],-1),'smudge.jpg',90,subsampling=0)
# calacatta marble: domain-warped veins on warm white, polished roughness with mineral variation
W=1024; w1=spec(W,2.1,1,24); w2=spec(W,1.7,2,70); v=np.zeros((W,W)); base=(xx+yy*.55)/W*2*np.pi
ph=2*np.pi*(1*xx+1*yy)/W; t=np.sin(ph*1+w1*1.55+w2*.22); v+=np.exp(-np.abs(t)*13)*np.clip(.55+spec(W,1.9,1,8)*.35,0,1.2); t=np.sin(2*np.pi*(2*xx-1*yy)/W+w1*2.4+w2*.35); v+=np.exp(-np.abs(t)*30)*.5*np.clip(spec(W,1.9,1,9)*.5+.3,0,1); t=np.sin(2*np.pi*(3*xx+2*yy)/W+w1[::-1]*3.1+w2*.5); v+=np.exp(-np.abs(t)*60)*.33*np.clip(spec(W,1.8,1,12)*.5+.2,0,1)
halo=np.asarray(Image.fromarray((np.clip(v,0,1)*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(18))).astype(float)/255; v=np.clip(v,0,1); wh=np.array([.925,.915,.895]); gr=np.array([.44,.43,.42]); go=np.array([.66,.55,.40])
c=wh*(1+.012*w1[...,None]+.006*w2[...,None]); gm=np.clip(.35+spec(W,1.8,1,6)*.5,0,1)[...,None]; c=c*(1-.34*halo[...,None])+.34*halo[...,None]*np.array([.70,.69,.67]); c=c*(1-.8*v[...,None])+.8*v[...,None]*(gr*(1-gm*.6)+go*gm*.6)
sv(c,'marble_d.webp',90,method=5); g=spec(W,1.0,20)*.02; ro=.13+.05*v+.012*w2; sv(np.stack([.5+g*.2,.5+g.T*.2,ro],-1),'marble_n.jpg',90,subsampling=0)
# dark marble (Marquina)
c=np.array([.030,.030,.033])*(1+.25*w1[...,None]*.5)+ (np.clip(v*1.15-.18,0,1)**1.5)[...,None]*np.array([.80,.78,.74]); sv(np.clip(c,0,1)**(1/2.2)*.98,'darkmarble_d.webp',90,method=5); sv(np.stack([.5+g*.2,.5+g.T*.2,ro*.9],-1),'darkmarble_n.jpg',90,subsampling=0)
# brushed metal
b=spec(W,.35,2,480,(.016,1)); b2=spec(W,.8,1,300,(.02,1)); sv(np.repeat((.80+.028*b+.02*b2)[...,None],3,-1),'brushed_d.webp',88,method=5); gyy=np.gradient(b,axis=0); sv(np.stack([np.full((W,W),.5),.5+gyy*.05,.34+.05*b2],-1),'brushed_n.jpg',90,subsampling=0)
