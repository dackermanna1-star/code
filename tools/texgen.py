"""Generated artwork: book spines, paintings, labels, screens, marble tile sheets -> $RAW/tex/gen_*"""
import os, numpy as np, math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
RAW=os.environ['RAW']; random.seed(4); g=np.random.default_rng(4)
def out(n,**k):
    d=f'{RAW}/tex/{n}'; os.makedirs(d,exist_ok=True)
    for a,im in k.items(): (im if isinstance(im,Image.Image) else Image.fromarray(np.clip(im,0,255).astype('u1'))).convert('RGB').save(f'{d}/{a}.jpg',quality=94)
import glob; F=[f for f in glob.glob('/usr/share/fonts/**/*.ttf',recursive=True)+glob.glob('/usr/share/fonts/**/*.otf',recursive=True)]
serif=[f for f in F if 'erif' in f and 'ans' not in f] or F; sans=[f for f in F if 'ans' in f and 'ono' not in f] or F
font=lambda s,l=None: ImageFont.truetype(random.choice(l or serif+sans),s)
def noise(h,w,f,oct=5,seed=0):
    r=np.random.default_rng(seed); o=np.zeros((h,w))
    for k in range(oct):
        n=max(2,int(f*2**k)); im=Image.fromarray(r.random((n+1,n+1)).astype('f')).resize((w,h),Image.BICUBIC); o+=np.array(im)/2**k
    return (o-o.min())/(o.max()-o.min())
def nor(h,s):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*s; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*s; n=np.stack([-dx,dy,np.ones_like(h)],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True); return n*127.5+127.5
def books():
    W=H=2048; im=Image.new('RGB',(W,H)); d=ImageDraw.Draw(im); w=W//16; h=H//4
    pal=['#1d2b3a','#7a2e24','#d9cdb8','#24443b','#c58b3b','#efe9dd','#3b3b3f','#8a9aa0','#5b2236','#b9a98d','#0f1a20','#cf5b35','#2f4d6b','#e3d5a8','#6a6f4e','#f4f1ea']
    A=['The','A','On','Notes on','Beyond the','After','Letters from','An Atlas of','The Quiet','Inside']; B=['Threshold','Tide','House','Corridor','Orchard','Seventh Floor','Winter Light','Salt','Interiors','Rooms','Weather','Distance','Mirror','Long Hall','Stillness','Harbour','Deep Water','Inverted City']
    N=['M. Aldous','R. Vane','I. Okafor','L. Brandt','S. Marchetti','T. Hale','J. Lindqvist','E. Moreau','K. Sato','A. Novak']
    for k in range(64):
        x,y=(k%16)*w,(k//16)*h; c=random.choice(pal); d.rectangle((x,y,x+w,y+h),fill=c); L=sum(int(c[i:i+2],16) for i in (1,3,5))/3; ink='#f3ead6' if L<128 else '#1c1a18'; ac=random.choice(['#c9a04e','#d8d2c4','#a33b2a',ink])
        if random.random()<.6: 
            for q in (28,34,h-60,h-54): d.line((x+6,y+q,x+w-6,y+q),fill=ac,width=random.choice([2,3,5]))
        if random.random()<.35: d.rectangle((x,y+h*.62,x+w,y+h*.8),fill=random.choice(pal))
        t=random.choice(A)+' '+random.choice(B); f=font(random.choice([44,54,64])); s=Image.new('L',(h-150,w)); q=ImageDraw.Draw(s); bb=q.textbbox((0,0),t,font=f)
        while bb[2]>h-160: f=font(int(f.size*.88)); bb=q.textbbox((0,0),t,font=f)
        q.text(((h-150-bb[2])/2,(w-bb[3]-bb[1])/2),t,font=f,fill=255); s=s.rotate(-90,expand=True); im.paste(ink,(x,y+70),s); f=font(20,sans); d.text((x+w/2,y+h-28),random.choice(N),font=f,fill=ink,anchor='mm')
    a=np.array(im).astype('f'); n=noise(H,W,60,4,1)[...,None]; a=a*(.86+.2*n)+g.normal(0,3,(H,W,1)); out('gen_books',diff=a,rough=np.repeat(150+60*n,3,-1),nor=nor(g.random((H,W)),.12))
def art():
    def canv(a,nm): h,w=a.shape[:2]; t=(np.sin(np.arange(w)*math.pi/2)[None]*np.sin(np.arange(h)*math.pi/2)[:,None]); br=noise(h,w,40,5,3); out(nm,diff=a+t[...,None]*4+(br[...,None]-.5)*22,nor=nor(br*2+t*.06,2.2),rough=np.full((h,w,3),200)-br[...,None]*70)
    # large abstract: layered horizon washes
    H,W=1024,1536; y=np.linspace(0,1,H)[:,None]; n=noise(H,W,3,6,11); n2=noise(H,W,2,5,12); q=np.clip(y+ (n-.5)*.33,0,1)
    stops=np.array([[226,219,205],[214,196,170],[186,132,92],[92,58,48],[28,44,58],[18,30,42]]); t=q*5; i=np.minimum(t.astype(int),4); f=(t-i)[...,None]; f=f*f*(3-2*f); a=stops[i]*(1-f)+stops[i+1]*f; m=(n2>.62)[...,None]; a=np.where(m,a*.6+np.array([200,150,70])*.4,a); canv(a,'gen_art1')
    # tall diptych: ink arcs on paper
    im=Image.new('RGB',(1024,1536),'#e9e2d4'); d=ImageDraw.Draw(im)
    for k in range(11): r=140+k*62; d.arc((512-r,980-r,512+r,980+r),180+k*3,352-k*5,fill=(24+k*4,28+k*3,34),width=34-k*2)
    d.ellipse((610,210,850,450),fill='#a5482c'); a=np.array(im.filter(ImageFilter.GaussianBlur(1.6))).astype('f'); a+= (noise(1536,1024,30,5,5)[...,None]-.5)*34; canv(a,'gen_art2')
    # blue field
    n=noise(1024,1024,4,6,21); s=noise(1024,1024,24,3,22); a=np.stack([20+60*n,54+86*n,92+92*n],-1)+(s[...,None]-.5)*30; a[(n>.74)]=[232,226,212]; canv(a,'gen_art3')
def labels():
    im=Image.new('RGB',(2048,2048),'#ddd'); d=ImageDraw.Draw(im); items=[('Rolled Oats','#e8d9b8','#6b3d1e'),('San Marzano','#b3271e','#fff3df'),('Coffee Beans','#201a17','#d9a763'),('Olive Oil','#4d5a26','#f0e7c4'),('Spaghetti','#17406d','#f7efe0'),('Sea Salt','#f3f4f2','#28506b'),('Dark Chocolate','#35201a','#e7c9a0'),('Granola','#c9772f','#fff6e6'),('Whole Milk','#f7f7f4','#1f5fa8'),('Orange Juice','#f08a1c','#fffbe9'),('Butter','#f3d877','#5a3b0a'),('Yoghurt','#fbfbfa','#b04a6e'),('Basmati Rice','#efe3c8','#7b1f2d'),('Black Tea','#1d2f2b','#d8c38c'),('Crackers','#d1b070','#412a12'),('Honey','#d08a19','#fff4d3')]
    for k,(t,bg,fg) in enumerate(items):
        x,y=(k%4)*512,(k//4)*512; d.rectangle((x,y,x+511,y+511),fill=bg); d.rectangle((x+26,y+26,x+486,y+486),outline=fg,width=5); f=font(84)
        ws=t.split(); 
        for j,q in enumerate(ws): d.text((x+256,y+160+j*92),q,font=ImageFont.truetype(f.path,78 if len(q)<8 else 62),fill=fg,anchor='mm')
        d.line((x+120,y+318,x+392,y+318),fill=fg,width=4); d.text((x+256,y+360),random.choice(['500 g','1 kg','750 ml','250 g']),font=font(40,sans),fill=fg,anchor='mm'); d.text((x+256,y+436),random.choice(['Stone milled','Small batch','Estate grown','Product of the valley']),font=font(26,sans),fill=fg,anchor='mm')
    out('gen_labels',diff=im)
def screens():
    # laptop / monitor: a floor plan that does not close
    im=Image.new('RGB',(1536,864),'#11151a'); d=ImageDraw.Draw(im); d.rectangle((0,0,1536,40),fill='#1b2128'); d.rectangle((0,40,250,864),fill='#161b21')
    f=font(20,sans); [d.text((24,70+i*34),t,font=f,fill='#8fa0ad') for i,t in enumerate(['PLAN 41-A','walls','doors','doors (new)','doors (not ours)','level +0','level +0','level -0','section','notes'])]
    d.text((290,10),'apartment_41A_survey_rev19.dwg',font=f,fill='#9fb0bd')
    def rect(*a,c='#d5e2ea',w=4): d.rectangle(a,outline=c,width=w)
    ox,oy,s=330,640,44; P=lambda x,y:(ox+x*s,oy-y*s)
    for x0,y0,x1,y1 in ((0,0,8.6,6),(8.6,0,12.6,6),(12.6,0,17.4,6),(0,6.15,17.4,7.65),(0,7.8,3.4,12.6),(3.55,7.8,5.6,10.4),(5.75,7.8,8.3,11),(8.45,7.8,12.2,12),(12.35,7.8,17.4,12.6),(17.55,0,23.15,7.65),(17.55,7.8,20.6,12.6),(20.75,7.8,23.15,12.6)):
        a,b=P(x0,y1),P(x1,y0); rect(*a,*b)
    a,b=P(22.4,10.2),P(29,2.5); rect(*a,*b,c='#e0603c',w=3); a,b=P(3.7,17),P(5.5,10.4); rect(*a,*b,c='#e0603c',w=3); d.text(P(23.4,5.6),'?? 96 sq m',font=f,fill='#e0603c'); out('gen_screen',diff=im)
    im=Image.new('RGB',(512,512),'#f4f2ec'); d=ImageDraw.Draw(im); [d.line((40,60+i*22,40+random.randint(250,430),60+i*22),fill='#5a5f66',width=2) for i in range(19)]; out('gen_paper',diff=im)
    im=Image.new('RGB',(1024,512),'#ccc'); d=ImageDraw.Draw(im)
    for k,(c,t,c2) in enumerate([('#e9e4da','INTERIOR','#23211f'),('#23333b','Field','#eadfc6'),('#b75b3a','ATLAS','#f7ecd8'),('#dfe3e2','Plan','#a33')]):
        x=k*256; d.rectangle((x,0,x+255,511),fill=c); d.text((x+128,54),t,font=ImageFont.truetype(sans[0],46),fill=c2,anchor='mm'); a=Image.fromarray((noise(330,206,3,5,40+k)*255).astype('u1')); im.paste(Image.merge('RGB',(a,a.point(lambda v:v*.9),a.point(lambda v:v*.78))),(x+25,110))
    out('gen_mags',diff=im)
def tiles():
    # 60x120 marble slabs, each a different crop of the scan, with worn grout
    for name,src,nx,ny,S,gw,gc in (('gen_marbletile','Marble012',2,4,2048,5,(188,184,176)),('gen_travtile','Travertine001',2,2,2048,4,(150,138,120))):
        c=Image.open(f'{RAW}/tex/{src}/diff.jpg').convert('RGB').resize((2048,2048)); r=Image.open(f'{RAW}/tex/{src}/rough.jpg').convert('L').resize((2048,2048)); C=np.zeros((S,S,3),'f'); Rr=np.zeros((S,S),'f'); Hh=np.ones((S,S),'f'); w,h=S//nx,S//ny
        for j in range(ny):
            for i in range(nx):
                x,y=random.randint(0,2048-w),random.randint(0,2048-h); a=np.array(c.crop((x,y,x+w,y+h))).astype('f'); b=np.array(r.crop((x,y,x+w,y+h))).astype('f')
                if random.random()<.5: a=a[:,::-1]; b=b[:,::-1]
                if random.random()<.5: a=a[::-1]; b=b[::-1]
                C[j*h:(j+1)*h,i*w:(i+1)*w]=a*random.uniform(.95,1.03); Rr[j*h:(j+1)*h,i*w:(i+1)*w]=b; Hh[j*h:(j+1)*h,i*w:(i+1)*w]+=random.uniform(-.05,.05)
        yy,xx=np.mgrid[0:S,0:S]; dd=np.minimum(np.minimum(xx%w,w-xx%w),np.minimum(yy%h,h-yy%h)); m=np.clip((dd-gw/2)/2.5,0,1); n=noise(S,S,60,4,9)
        C=C*m[...,None]+(np.array(gc)*(.72+.42*n[...,None]))*(1-m[...,None]); Rr=Rr*m+(1-m)*215; H=Hh*m+(1-m)*.0+noise(S,S,200,2,8)*.04*(1-m); out(name,diff=C,rough=np.repeat(Rr[...,None],3,-1),nor=nor(H,3))
def smudge():
    # fingerprints / wipe marks used as a roughness mask on glass, screens and polished metal
    S=1024; a=noise(S,S,5,6,31)*.35; im=Image.new('L',(S,S)); d=ImageDraw.Draw(im)
    for k in range(34):
        x,y=random.randint(40,S-40),random.randint(40,S-40); rr=random.randint(9,15); t=Image.new('L',(80,80)); q=ImageDraw.Draw(t)
        for r in range(2,rr*2,3): q.ellipse((40-r*.62,40-r,40+r*.62,40+r),outline=random.randint(90,190),width=1)
        t=t.rotate(random.randint(0,180)).filter(ImageFilter.GaussianBlur(.6)); im.paste(255,(x-40,y-40),t)
    for k in range(16):
        x,y=random.randint(0,S),random.randint(0,S); d.arc((x-300,y-200,x+300,y+240),random.randint(0,180),random.randint(190,340),fill=random.randint(20,60),width=random.randint(8,40))
    b=np.array(im.filter(ImageFilter.GaussianBlur(.7))).astype('f')/255; v=np.clip(a*.5+b*.8,0,1); out('gen_smudge',rough=np.repeat((v*255)[...,None],3,-1))
if __name__=='__main__':
    for f in (books,art,labels,screens,tiles,smudge): f()
    print('ok')
