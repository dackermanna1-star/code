"""Surface layers for the world material: assets/tex/<name>_a.webp (albedo 1024) + _n.webp (normal.xy, roughness; 512).
Sources: Poly Haven (CC0), ambientCG (CC0); siding, shingles, trim, garage door and flesh are generated here."""
import sys,io,os,json,zipfile,urllib.request
import numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
W,OUT=sys.argv[1:3]; os.makedirs(OUT,exist_ok=True); os.makedirs(W,exist_ok=True)
def ua(u):
    f=os.path.join(W,''.join(c if c.isalnum() else '_' for c in u)[-120:])
    if not os.path.exists(f):
        d=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=60).read();open(f,'wb').write(d)
    return open(f,'rb').read()
IM=lambda b,m='RGB',s=1024:Image.open(io.BytesIO(b)).convert(m).resize((s,s),Image.LANCZOS)
def ph(n):
    d=json.loads(ua('https://api.polyhaven.com/files/'+n));g=lambda k:ua(d[k]['1k']['jpg']['url'])
    k={x.lower():x for x in d};c=IM(g(k.get('diffuse') or k.get('diff') or 'Diffuse'));nr=IM(g('nor_gl'),s=512)
    r=IM(g(k['rough']),'L',512) if 'rough' in k else Image.new('L',(512,512),200);a=IM(g(k['ao']),'L') if 'ao' in k else None
    return c,nr,r,a
def ac(n):
    z=zipfile.ZipFile(io.BytesIO(ua(f'https://ambientcg.com/get?file={n}_1K-JPG.zip')));f={x.split('_')[-1].split('.')[0]:x for x in z.namelist() if x.endswith('.jpg')}
    return IM(z.read(f['Color'])),IM(z.read(f['NormalGL']),s=512),IM(z.read(f['Roughness']),'L',512),(IM(z.read(f['AmbientOcclusion']),'L') if 'AmbientOcclusion' in f else None)
def save(n,c,nr,r,ao=None,lum=None,sat=1.0,nstr=1.0,aos=.7):
    c=np.asarray(c,np.float32)/255
    if ao is not None:c=c*(1-aos+aos*(np.asarray(ao,np.float32)/255)[...,None])
    if sat!=1:l=(c@np.array([.3,.59,.11]))[...,None];c=l+(c-l)*sat
    if lum:c=c*(lum/max(1e-3,(c@np.array([.3,.59,.11])).mean()))
    nr=np.asarray(nr,np.float32);nr=(nr-127.5)*nstr+127.5;o=nr.copy();o[...,2]=np.asarray(r,np.float32)
    Image.fromarray((np.clip(c,0,1)*255).astype(np.uint8)).save(f'{OUT}/{n}_a.webp',quality=80,method=4)
    Image.fromarray(np.clip(o,0,255).astype(np.uint8)).save(f'{OUT}/{n}_n.webp',quality=84,method=4)
    print(n,os.path.getsize(f'{OUT}/{n}_a.webp')>>10,os.path.getsize(f'{OUT}/{n}_n.webp')>>10,flush=True)
rng=np.random.default_rng(5)
def tnoise(s,f,o=4,seed=0):  # tileable fbm through the FFT
    r=np.random.default_rng(seed).standard_normal((s,s));k=np.fft.fftfreq(s)*s;K=np.hypot(*np.meshgrid(k,k));F=np.fft.fft2(r)*np.where(K>0,1/(1+(K/f)**(1.6)),0)*(K<f*2**o)
    x=np.real(np.fft.ifft2(F));return (x-x.min())/(x.max()-x.min())
def norm_from(h,st):
    dx=(np.roll(h,1,1)-np.roll(h,-1,1))*st;dy=(np.roll(h,1,0)-np.roll(h,-1,0))*st;l=np.sqrt(dx*dx+dy*dy+1);return Image.fromarray(np.stack([dx/l*127.5+127.5,-dy/l*127.5+127.5,1/l*127.5+127.5],-1).clip(0,255).astype(np.uint8)).resize((512,512),Image.LANCZOS)
G=lambda a:Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).resize((512,512))
def siding():   # 1.6 m tile, 10 laps
    s=1024;y=np.linspace(0,10,s,endpoint=False)[:,None].repeat(s,1);f=y%1;h=f*1.0;n=tnoise(s,40,4,1);g=tnoise(s,5,4,2);st=tnoise(s,3,5,3)
    c=.80+.06*(n-.5)+.05*(g-.5);c-=np.exp(-((f-.985)/.03)**2)*.42;c-=np.clip(f-.75,0,1)*.12;c-=np.clip(st-.6,0,1)*.45*(f>.5);c=c[...,None]*np.array([1,.99,.965])
    return Image.fromarray((np.clip(c,0,1)*255).astype(np.uint8)),norm_from(np.where(f<.97,f,0)*6+n*.6,1.0),G(.62+.2*g)
def shingles(): # 2 m tile, 14 courses of architectural asphalt shingle
    s=1024;R=14;c=np.zeros((s,s));h=np.zeros((s,s));y=np.arange(s)*R/s;row=y.astype(int)%R;f=y%1
    for r in range(R):
        x=0;rows=np.where(row==r)[0];o=int(rng.integers(0,90))
        while x<s:
            w=int(rng.integers(44,120));w=min(w,s-x);t=rng.uniform(.55,1.05);lay=rng.random()<.45;cols=(np.arange(x,x+w)+o)%s
            hh=(.55 if lay else 0);ff=f[rows][:,None];cc=np.full((len(rows),w),t)
            if lay:cc=cc*np.where(ff>.42,1.0,.86)
            c[np.ix_(rows,cols)]=cc;h[np.ix_(rows,cols)]=ff*.9+np.where(ff>.42,hh,0) if lay else ff*.9
            e=[cols[0],cols[-1]];c[np.ix_(rows,e)]*=.55;x+=w
    c*= (1-.5*np.exp(-((f-.98)/.05)**2))[:,None];gr=rng.random((s,s));gr=np.asarray(Image.fromarray((gr*255).astype(np.uint8)).resize((s,s)),np.float32)/255;m=tnoise(s,3,4,8)
    c=c*(.66+.62*gr)*(.8+.4*m);tint=np.stack([c*1.02,c*.97,c*.93],-1)*.34;return Image.fromarray((np.clip(tint,0,1)*255).astype(np.uint8)),norm_from(h*5+gr*1.2,1.0),G(.86+.1*gr)
def trim():
    s=1024;n=tnoise(s,30,4,11);g=tnoise(s,4,5,12);c=(.80+.05*(n-.5)-.35*np.clip(g-.62,0,1))[...,None]*np.array([1,.985,.95]);return Image.fromarray((np.clip(c,0,1)*255).astype(np.uint8)),norm_from(n*2,1),G(.5+.25*g)
def garage():  # raised-panel door, one tile = 1.2 x 0.55 m
    s=1024;u,v=np.meshgrid(np.linspace(0,1,s,False),np.linspace(0,1,s,False));d=np.minimum(np.minimum(u,1-u)*2.2,np.minimum(v,1-v)*1.0);sm=lambda a,b,x:np.clip((x-a)/(b-a),0,1)
    h=sm(.10,.14,d)-sm(.17,.25,d)*.6;seam=np.minimum(v,1-v)<.012;n=tnoise(s,25,4,21);g=tnoise(s,4,5,22);c=.78+.04*(n-.5)-.3*np.clip(g-.6,0,1)-.10*(np.abs(d-.12)<.025)-.05*(np.abs(d-.2)<.04);c=np.where(seam,.22,c)[...,None]*np.array([1,.99,.96])
    return Image.fromarray((np.clip(c,0,1)*255).astype(np.uint8)),norm_from(h*9-seam*4,1),G(.45+.25*g)
def flesh():
    s=1024;a=tnoise(s,14,5,31);b=tnoise(s,40,4,32);f=1-np.abs(2*tnoise(s,9,4,33)-1);c=np.stack([.30+.28*a-.1*b,.03+.05*a+.10*np.clip(b-.6,0,1),.03+.04*a+.05*np.clip(b-.6,0,1)],-1)*(.6+.6*f[...,None]);fat=np.clip((tnoise(s,18,4,34)-.68)*8,0,1)[...,None];c=c*(1-fat*.7)+np.array([.55,.36,.18])*fat*.7
    return Image.fromarray((np.clip(c,0,1)*255).astype(np.uint8)),norm_from(a*22+b*8,1),G(.18+.22*b)
L=[('road',lambda:ac('Road012C'),dict(lum=.20,sat=.7)),('asphalt',lambda:ph('asphalt_02'),dict(lum=.21)),('grass',lambda:ac('Grass004'),dict(lum=.24,sat=.8)),('leaflitter',lambda:ph('forest_leaves_02'),dict(lum=.24)),('ground',lambda:ac('Ground037'),dict(lum=.27,sat=.8)),
 ('sidewalk',lambda:ph('brushed_concrete'),dict(lum=.42,sat=.6)),('drive',lambda:ph('concrete_floor_worn_001'),dict(lum=.40,sat=.7)),('woodfloor',lambda:ph('wood_floor_worn'),dict(lum=.27)),('carpet',lambda:ac('Carpet016'),dict(lum=.55)),
 ('checker',lambda:ph('floor_tiles_06'),dict(lum=.42)),('bathtile',lambda:ph('interior_tiles'),dict(lum=.5)),('plaster',lambda:ph('painted_plaster_wall'),dict(lum=.62,sat=.5)),('siding',siding,{}),('shingles',shingles,{}),('brick',lambda:ph('red_brick'),dict(lum=.26)),
 ('deck',lambda:ph('old_wood_floor'),dict(lum=.25)),('fence',lambda:ph('wood_planks_grey'),dict(lum=.33)),('trim',trim,{}),('garage',garage,{}),('dirt',lambda:ph('dirt'),dict(lum=.17)),('bark',lambda:ph('bark_brown_02'),dict(lum=.17)),('flesh',flesh,{})]
# Brooklyn swaps a few of the suburb's surfaces for its own and adds more (src/world/brooklyn.js lists them)
CITY=[('brownstone',lambda:ph('sandstone_blocks_08'),dict(lum=.50,sat=.45)),('tarroof',lambda:ph('tarred_gravel'),dict(lum=.13,sat=.5)),('shutter',lambda:ph('painted_metal_shutter'),dict(lum=.50,sat=.5)),('brickb',lambda:ph('red_brick_03'),dict(lum=.23)),('brickc',lambda:ph('painted_worn_brick'),dict(lum=.50,sat=.4)),
 ('subway',lambda:ph('long_white_tiles'),dict(lum=.60,sat=.7)),('steel',lambda:ph('rusty_painted_metal'),dict(lum=.42,sat=.45)),('pave',lambda:ph('concrete_pavement_02'),dict(lum=.40,sat=.6)),('terrazzo',lambda:ph('terrazzo_tiles'),dict(lum=.45,sat=.7))]
def one(l):
    try:r=l[1]();save(l[0],r[0],r[1],r[2],r[3] if len(r)>3 else None,**l[2])
    except Exception as e:print('FAIL',l[0],repr(e))
only=set(sys.argv[3:])  # names, to redo just those
with ThreadPoolExecutor(8) as ex:list(ex.map(one,[l for l in L+CITY if not only or l[0] in only]))
if only:sys.exit()
json.dump([l[0] for l in L],open(OUT+'/layers.json','w'))
def leaves(n,out):
    z=zipfile.ZipFile(io.BytesIO(ua(f'https://ambientcg.com/get?file={n}_1K-JPG.zip')));f={x.split('_')[-1].split('.')[0]:x for x in z.namelist() if x.endswith('.jpg')};c=IM(z.read(f['Color']));a=IM(z.read(f['Opacity']),'L');c.putalpha(a);c.resize((512,512),Image.LANCZOS).save(f'{OUT}/{out}.webp',quality=82);print(out)
leaves('LeafSet027','leaf_maple');leaves('LeafSet030','leaf_oak')
def hdr(n,out,w=256):
    d=json.loads(ua('https://api.polyhaven.com/files/'+n));open(f'{W}/{out}.hdr','wb').write(ua(d['hdri']['1k']['hdr']['url']))
for a,b in(('qwantani_night_puresky','night'),('qwantani_dusk_2_puresky','dusk'),('kloppenheim_02_puresky','overcast')):hdr(a,b)
