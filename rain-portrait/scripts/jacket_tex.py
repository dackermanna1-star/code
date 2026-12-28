import numpy as np; from scipy import ndimage as nd; from PIL import Image,ImageDraw
S='/tmp/rainscene'; PX=700; rng=np.random.default_rng(5)
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4); srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,0,None)**(1/2.4)-.055)
def nblur(a,m,s): return nd.gaussian_filter(a*m,s)/(nd.gaussian_filter(m.astype(np.float32),s)+1e-6)
def fill(a,m):
    i=nd.distance_transform_edt(~m,return_distances=False,return_indices=True); return a[tuple(i)]
def noise(sh,sx,sy,seed):
    r=np.random.default_rng(seed).normal(size=sh).astype(np.float32); n=nd.gaussian_filter(r,(sy,sx),mode='wrap'); return (n-n.mean())/n.std()
def grade(c,m,seed,distress=None):
    c=lin(c); Y=c@np.array([.2126,.7152,.0722]); loc=nblur(Y,m,90); t=Y/(loc+1e-4)            # flatten baked lighting
    t=.75*t+.25*Y/(Y[m].mean()); 
    t=t*(1+.10*noise(Y.shape,10,60,seed))*(1+.10*noise(Y.shape,70,90,seed+1))
    K=np.array([0,.45,.8,1.1,1.5,2.2,3.5]); R=np.array([[.003,.0050,.011],[.006,.0125,.032],[.015,.037,.092],[.030,.073,.172],[.068,.142,.285],[.180,.29,.43],[.44,.53,.61]])
    R=R*np.array([1.18,1.20,1.16]); o=np.stack([np.interp(t,K,R[:,i]) for i in range(3)],-1)
    warm=np.clip((c[...,0]-c[...,2]*.93)/(Y+1e-3)*3.2,0,1)[...,None]*np.clip((t-1.0)*2,0,1)[...,None]   # thread
    o=o*(1-.8*warm)+.8*warm*(c*np.array([1.0,.74,.46])*1.05)
    if distress is not None:
        d=np.clip(distress,0,1)[...,None]; o=o*(1-d)+d*np.array([.50,.58,.66])*(.75+.25*np.clip(t,0,1.4))[...,None]
    return np.clip(o,0,1)
def patches(sh,L,seed):
    H,W=sh; yy,xx=np.mgrid[0:H,0:W]; out=np.zeros(sh,np.float32); st=noise(sh,2.2,9,seed); bl=noise(sh,9,16,seed+3)
    for (px,py,rx,ry,a) in L:
        x=px/600*W; y=py/686*H; g=np.exp(-(((xx-x)/(rx/600*W))**2+((yy-y)/(ry/686*H))**2)); out=np.maximum(out,a*np.clip((g*2.2-1.0+.33*st+.38*bl),0,1))
    return out
def poly(px,sh):
    im=Image.new('L',(sh[1],sh[0])); ImageDraw.Draw(im).polygon([(x/600*sh[1],y/686*sh[0]) for x,y in px],fill=255); return np.asarray(im)>0
D={}
for n in ('front','back'):
    d=np.load(S+f'/stage/view_{n}.npz'); c,y,ok=d['c'],d['y'],d['ok']; sh=y.shape
    j=np.load(S+'/stage/jacket_sim.npz')
    def outline(G):
        p=np.concatenate([G[0],G[:,-1],G[-1][::-1],G[::-1,0]]); return [((a+1.05)/2.1*600,(1.2-b)/2.4*686) for a,b in p]
    m=np.zeros(sh,bool)
    for G in (('FR','FL') if n=='front' else ('BK',)): m|=poly(outline(j[G]),sh)
    wing=poly([(190,42),(238,50),(262,150),(188,160)],sh)|poly([(405,50),(350,48),(316,184),(410,180)],sh) if n=='front' else poly([(200,45),(245,12),(355,12),(400,45),(395,60),(300,66),(205,60)],sh)
    m=(m|wing)&ok; dep=y if n=='front' else -y
    if n=='front': m&=~((y>nblur(y,m,60)+.055)); 
    m=nd.binary_opening(m,iterations=2); me=nd.binary_erosion(m,iterations=3)
    c=fill(c,me); y2=fill(dep,me); H=-(y2-nblur(y2,me,45)); H=np.clip(nd.gaussian_filter(H,.8),-.010,.045)
    L=[(118,118,9,38,1.0),(140,320,9,26,.75),(115,430,18,75,.45),(150,470,14,70,.42),(425,315,6,18,.6),(432,390,7,62,.72),(445,470,10,60,.45),(440,597,45,8,.7),(120,582,30,6,.5),(230,560,10,20,.3)] if n=='front' else [(200,300,25,60,.3),(420,180,40,12,.35),(300,575,150,5,.4)]
    col=grade(c,me,11 if n=='front' else 23,patches(sh,L,7)); Image.fromarray((srgb(col)*255).astype(np.uint8)).save(S+f'/stage/T_{n}.png'); D['H_'+n]=H.astype(np.float32)
for n in 'LR':
    d=np.load(S+f'/stage/sleeve_{n}.npz'); c,r,ok=d['c'],d['r'],d['ok']; H_,W_=r.shape
    th=(np.arange(W_)/W_*2-1)*180; lim=88; tri=lambda a,l:l-abs((a%(2*l))-l); te=np.where(th>=0,tri(th,lim),-tri(-th,46)); ix=((te/180+1)/2*W_).astype(int)%W_
    c=c[:,ix]; r=r[:,ix]; ok=ok[:,ix]&(r<.33)&(r>.02); c=fill(c,ok); r=fill(r,ok); H=nd.gaussian_filter(r,(1.2,1.6),mode=('nearest','wrap'))-nd.gaussian_filter(r,(13,13),mode=('nearest','wrap')); H=.009*np.tanh(H/.009); H*=np.clip((np.arange(H_)/H_-.14)/.08,0,1)[:,None]
    yy,xx=np.mgrid[0:H_,0:W_]; col=grade(c,ok,31 if n=='L' else 37,patches((H_,W_),[(300,330,60,50,.32),(250,470,70,40,.30),(340,240,40,60,.22),(300,655,200,5,.35)],3 if n=='L' else 9))
    Image.fromarray((srgb(col)*255).astype(np.uint8)).save(S+f'/stage/T_sl{n}.png'); D['H_sl'+n]=H.astype(np.float32)
np.savez(S+'/stage/jk_height.npz',**D)
