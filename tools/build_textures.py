#!/usr/bin/env python3
"""Packs CC0 photoscans (Poly Haven) + two procedurally baked layers into texture-array slices.
  <layer>_a.jpg : albedo (sRGB, mild cavity AO multiplied in)
  <layer>_n.jpg : R,G = tangent normal xy, B = height
Usage: build_textures.py <dir with polyhaven 2k maps> <out dir>"""
import sys,os,json,numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom
from PIL import ImageFile
Image.MAX_IMAGE_PIXELS=None; ImageFile.MAXBLOCK=2**24
SRC,OUT=sys.argv[1],sys.argv[2]; S=1024
# name, source, target mean albedo (sRGB 0-255), amount of mean shift, contrast, normal strength
LAYERS=[('plaster',None,(183,152,112),1,1.25,1.25),('erodedmud','excavated_soil_wall',(160,128,92),1,.9,1.),('mudbrick',None,(166,136,99),1,1,1),
('floor','clay_floor_001',(158,132,102),1,1.3,1.1),('path','dirt_floor',(178,150,116),1,.9,1.),('soil','dry_ground_rocks',(170,142,108),1,.9,1.),
('rocky','rocky_trail',(160,140,114),.9,.9,1.),('mud','brown_mud_03',(104,82,60),1,.7,1.),('drygrass','withered_grass',(172,148,104),1,1.,1.),
('limestone','rock_boulder_dry',(186,170,142),1,1.,1.),('bedrock','rock_face_03',(176,152,120),1,.9,1.),('thatch','reed_roof_04',(170,142,98),1,1.05,1.),
('wood','rough_wood',(128,106,82),1,1.,1.),('bark','bark_willow',(106,90,72),1,1.,1.),('palmbark','palm_tree_bark',(128,108,86),1,1.1,1.),
('pebbles','ganges_river_pebbles',(150,136,116),.9,.9,1.),('ash','burned_ground_01',(84,76,68),1,.8,1.),('mat',None,(178,152,104),1,1,1)]
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4); srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,0,None)**(1/2.4)-.055)
def load(n,t,mode='RGB'):
    for e in('jpg','png'):
        p=f'{SRC}/{n}_{t}.{e}'
        if os.path.exists(p):
            im=Image.open(p)
            if im.mode.startswith('I'): a=np.asarray(im).astype(np.float32);a=a/max(a.max(),1);im=Image.fromarray((a*255).astype('uint8'))
            im=im.convert(mode)
            if n=='reed_roof_04': im=im.crop((0,int(im.height*.10),im.width,im.height))   # drop the ridge strip
            a=np.asarray(im.resize((S,S),Image.LANCZOS)).astype(np.float32)/255
            if n=='reed_roof_04':
                w=np.linspace(0,1,96)[:,None] if a.ndim==2 else np.linspace(0,1,96)[:,None,None]; a[:96]=a[:96]*w+np.roll(a,-int(S*.47),0)[:96]*(1-w); a[-96:]=a[-96:]*w[::-1]+np.roll(a,-int(S*.47),0)[S-96:]*(1-w[::-1])
            return a
    raise FileNotFoundError(n+t)
def nrm_from_h(h,k):
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*k; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*k
    n=np.dstack([-gx,gy,np.ones_like(h)]);return n/np.linalg.norm(n,axis=2,keepdims=True)
def tnoise(rng,f,oct=4):
    o=np.zeros((S,S),np.float32);a=1;
    for i in range(oct):
        g=rng.random((f,f)).astype(np.float32);g=np.pad(g,2,mode='wrap');z=zoom(g,S/f,order=3)[int(2*S/f):int(2*S/f)+S,int(2*S/f):int(2*S/f)+S];o+=a*(z-.5);a*=.5;f*=2
    return o
def brick():
    """hog-backed / plano-convex PPNA bricks: flat bed, humped top, thick mud mortar. 2 m tile, 16 courses."""
    rng=np.random.default_rng(8000); d=load('excavated_soil_wall','disp','L');c=load('excavated_soil_wall','diff');c=np.roll(c,300,1);d=np.roll(d,300,1)
    y,x=np.mgrid[0:S,0:S]/S; wob=tnoise(rng,6)*.016; h=np.zeros((S,S),np.float32);tone=np.ones((S,S,3),np.float32);rows=16
    for r in range(rows):
        y0=(r+.5)/rows; n=6; off=rng.random(); ed=off+np.cumsum(np.r_[0,np.clip(rng.normal(1,.13,n),.7,1.3)]); ed=off+(ed-off)/(ed[-1]-off)
        for i in range(n):
            a,b=ed[i],ed[i+1];cx=(a+b)/2;w=(b-a)/2-.011;yy=(y+wob-y0-rng.normal(0,.0025)+.5)%1-.5;xx=(x+wob.T-cx+.5)%1-.5
            hh=.5/rows-.0045+rng.normal(0,.0012); u=np.clip(np.abs(xx)/w,0,1.5); top=hh*(1-.42*u**2.2)     # humped back
            e=np.maximum(np.abs(xx)/w, np.where(yy<0,-yy/top,yy/hh)); m=np.clip((1-e)*6,0,1); m=m*m*(3-2*m)
            lev=.62+rng.normal(0,.07); v=m*(lev+.12*(1-np.clip(e,0,1)**3)); k=v>h; h=np.where(k,v,h)
            t=1+rng.normal(0,.075)+np.array([.02,0,-.025])*rng.normal(0,1.); tone=np.where((m>.3)[...,None],t,tone)
    er=np.clip(tnoise(rng,5)*1.4+.1,0,1); h=h*(1-.35*er); H=h*.8+d*.3+tnoise(rng,64,3)*.06
    m=np.clip(h*1.6,0,1)[...,None]; A=c*(tone*(.80+.28*m)); 
    straw=np.zeros((S,S),np.float32)
    for _ in range(1500):
        px,py,an,L=rng.random()*S,rng.random()*S,rng.random()*np.pi,rng.uniform(8,26);tt=np.linspace(0,L,int(L*2));straw[(py+tt*np.sin(an)).astype(int)%S,(px+tt*np.cos(an)).astype(int)%S]=rng.uniform(.4,1)
    straw=gaussian_filter(straw,.6,mode='wrap')[...,None];A=A*(1-straw*.6)+np.array([.80,.69,.47])*straw*.6
    return A,nrm_from_h(gaussian_filter(H,.7,mode='wrap'),16),np.clip(H,0,1)
def mat():
    """2/2 twill plaited reed mat (mat impressions are known from Jericho floors)."""
    rng=np.random.default_rng(3);n=48;y,x=np.mgrid[0:S,0:S]/S*n;ix,iy=x.astype(int),y.astype(int);fx,fy=x-ix,y-iy
    over=((ix+iy)%4)<2; prof=lambda f:np.sqrt(np.clip(1-(2*f-1)**2*.95,0,1)); 
    run=np.where(over,(ix+iy)%4+0,((ix+iy)%4)-2); ph=np.where(over,(run+fx)/2,(run+fy)/2); arch=.55+.45*np.sin(np.pi*np.clip(ph,0,1))
    h=np.where(over,prof(fy),prof(fx))*arch; tx,ty=rng.normal(1,.11,(n,n)),rng.normal(1,.11,(n,n))
    t=np.where(over,tx[iy%n,(ix//8)%n],ty[(iy//8)%n,ix%n]); fib=np.where(over,tnoise(rng,128,2),tnoise(rng,128,2).T)*.12
    hue=np.where(over,rng.normal(0,.04,(n,))[iy%n],rng.normal(0,.04,(n,))[ix%n])
    A=np.clip(np.dstack([.72*(t+fib)+hue*.3,.62*(t+fib),.42*(t+fib)-hue*.6]),0,1)*(.45+.55*h)[...,None]
    return A,nrm_from_h(gaussian_filter(h,1.,mode='wrap'),3.2),h
def plaster():
    """hand-daubed mud plaster: clay_plaster relief + grit + chopped-straw temper + drying cracks"""
    rng=np.random.default_rng(12);A=load('clay_plaster','diff');H=load('clay_plaster','disp','L');gA=load('dirt_floor','diff');gH=load('dirt_floor','disp','L')
    cr=load('dry_ground_01','disp','L');cr=np.clip((gaussian_filter(cr,6,mode='wrap')-cr)*9-.15,0,1)*np.clip(tnoise(rng,4)*1.9+.25,0,1)
    st=np.zeros((S,S),np.float32);sh=np.zeros((S,S),np.float32)
    for k in range(2600):
        px,py,an,L=rng.random()*S,rng.random()*S,rng.normal(0,.9),rng.gamma(3,3.4)+3;tt=np.linspace(0,L,int(L*2)+2);b=rng.normal(0,.35);yy=(py+tt*np.sin(an)+b*np.sin(tt/L*3.1)*3).astype(int)%S;xx=(px+tt*np.cos(an)).astype(int)%S
        (st if k%3 else sh)[yy,xx]=rng.uniform(.3,1)
    st=gaussian_filter(st,.62,mode='wrap');sh=gaussian_filter(sh,.7,mode='wrap'); g=gA/gaussian_filter(gA,(40,40,0),mode='wrap')
    A=A*(.35+.65*g)*(1-.5*cr[...,None])*(1-.45*sh[...,None]);A=A*(1-st[...,None]*.42)+np.array([.66,.55,.38])*st[...,None]*.42
    h=(H-gaussian_filter(H,60,mode='wrap'))*1.0+gH*.28-cr*.16+st*.03-sh*.05+.3
    return A,nrm_from_h(gaussian_filter(h,.8,mode='wrap'),17),np.clip(h,0,1)
def build(a):
    i,(name,src,tgt,amt,con,ns)=a
    if src: 
        A=load(src,'diff');N=load(src,'nor')*2-1;H=load(src,'disp','L');ao=load(src,'arm')[...,0]
        N[...,:2]*=ns;N/=np.linalg.norm(N,axis=2,keepdims=True)
    else: A,N,H=dict(mudbrick=brick,mat=mat,plaster=plaster)[name]();ao=np.ones((S,S))
    L=lin(A);lo=gaussian_filter(L,(S*.18,S*.18,0),mode='wrap');mean=L.mean((0,1));L=L*(mean/np.maximum(lo,1e-4))**.75      # flatten large-scale tone so tiling hides
    mean=L.mean((0,1));L=mean*(np.maximum(L,1e-4)/mean)**con; T=lin(np.array(tgt)/255.);L*= (T/L.mean((0,1)))**amt
    L*= (.55+.45*ao)[...,None]
    lo,hi=np.percentile(H,.5),np.percentile(H,99.5);H=np.clip((H-lo)/(hi-lo+1e-5),0,1)
    Image.fromarray((np.clip(srgb(L),0,1)*255+.5).astype('uint8')).save(f'{OUT}/{name}_a.jpg',quality=88,subsampling=0 if name=='mat' else 2)
    Image.fromarray((np.clip(np.dstack([N[...,0]*.5+.5,N[...,1]*.5+.5,H]),0,1)*255+.5).astype('uint8')).save(f'{OUT}/{name}_n.jpg',quality=88,subsampling=0)
    return name
ONLY=set(sys.argv[3].split(',')) if len(sys.argv)>3 else None
with ThreadPoolExecutor(4) as ex: print(list(ex.map(build,[x for x in enumerate(LAYERS) if not ONLY or x[1][0] in ONLY])))
json.dump([l[0] for l in LAYERS],open(f'{OUT}/layers.json','w'))
