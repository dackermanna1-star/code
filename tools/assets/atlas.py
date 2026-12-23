import numpy as np, json, os, subprocess, sys
from PIL import Image,ImageDraw,ImageFont,ImageFilter
sys.path.insert(0,'py'); rng=np.random.default_rng(7)
BASISU='/home/user/binomialllc/basis_universal/bin/basisu'; OUT='/home/user/code/assets/atlas/'; os.makedirs(OUT,exist_ok=True)
F=lambda n,s: ImageFont.truetype(f'fonts/{n}.ttf',s)
def fit(d,t,n,w,h,s=400):
    while s>6:
        f=F(n,s); b=d.textbbox((0,0),t,font=f)
        if b[2]-b[0]<=w and b[3]-b[1]<=h: return f,b
        s=int(s*.93)
    return f,b
def text(d,box,t,n,col,al='c',s=400):
    x,y,w,h=box; f,b=fit(d,t,n,w,h,s); tw,th=b[2]-b[0],b[3]-b[1]; X=x+(w-tw)/2 if al=='c' else x; d.text((X-b[0],y+(h-th)/2-b[1]),t,font=f,fill=col); return th
def noise(h,w,s):
    a=np.zeros((h,w))
    for o in range(5):
        k=max(2,s>>o); g=rng.random((h//k+2,w//k+2)); im=Image.fromarray((g*255).astype(np.uint8)).resize((w,h),Image.BICUBIC); a+=np.asarray(im)/255*.5**o
    return a/1.94
def save(im,name,srgb=1,uastc=0,q='220'):
    p=OUT+name+'.png'; im.save(p); o=OUT+name+'.ktx2'; subprocess.run([BASISU,'-ktx2',p,'-output_file',o,'-mipmap']+([] if srgb else ['-linear'])+(['-uastc','-uastc_level','1','-uastc_rdo_l','1.5'] if uastc else ['-q',q,'-comp_level','1']),capture_output=True); print(name,os.path.getsize(o)//1024,'KB'); im.convert('RGB').resize((im.width//2,im.height//2)).save('atlas_'+name+'.jpg'); os.remove(p)
# ---------- product labels 8x8
def labels():
    S=Image.new('RGB',(2048,2048)); d=ImageDraw.Draw(S); idx={}
    P=[('box',"Maple Os","Lobster",'#c23b22','#f6d36b'),('box',"Crunch Owls","Righteous",'#1f5fa8','#ffd23f'),('box',"Oat Harbor","Playfair700" if os.path.exists('fonts/Playfair700.ttf') else 'PlayfairDisplay700','#e9dcc0','#5b3a1e'),('box',"Berry Bits","Pacifico",'#7a2a6b','#ffe3f1'),
     ('box',"Mac & Gold","Lobster",'#f0a020','#7a1f0f'),('box',"Pasta Nera","AbrilFatface",'#12304f','#f3e9d2'),('box',"Saltine Bros","Oswald600",'#d9d2c0','#a31621'),('box',"Pop-Rite Corn","Righteous",'#d62828','#fff3d0'),
     ('box',"BRITE WASH","ArchivoBlack",'#ff7a00','#ffffff'),('box',"SUDS 22","ArchivoBlack",'#0a7abf','#ffffff'),('box',"Fluff Dryer Sheets","Montserrat800",'#cfe6f2','#2d5d7b'),('box',"Kindle-Lite Logs","Oswald600",'#3a2a1c','#e98a2c'),
     ('box',"Cocoa Cabin","Lobster",'#4a2512','#f2d3a2'),('box',"Ginger Snaps","Pacifico",'#b5651d','#fff1d6'),('box',"Chamomile Tea","Cinzel700",'#e6e0b8','#5c6b2f'),('box',"Black Pine Coffee","Staatliches",'#1b1b1b','#c9a227'),
     ('can',"TOMATO SOUP","Oswald600",'#a61c1c','#f5f0e1'),('can',"Black Beans","Montserrat800",'#2b2b2b','#e4c36a'),('can',"Sweet Corn","Lobster",'#2e7d32','#ffe45e'),('can',"Peach Halves","Pacifico",'#f2a65a','#7b2d26'),
     ('can',"CHILI No.5","Staatliches",'#7f1d1d','#ffcf56'),('can',"Dog & Co.","ArchivoBlack",'#23527c','#f4d35e'),('can',"Tuna Bay","Righteous",'#0b4f6c','#f6f7eb'),('can',"Green Beans","Oswald600",'#3f6b35','#f1f5d8'),
     ('can',"COLA","Lobster",'#b3001b','#ffffff'),('can',"Zest Lime","Righteous",'#4f9d27','#fffbd6'),('can',"Root Barrel","AbrilFatface",'#4b2e1e','#e2b36b'),('can',"VOLT energy","Staatliches",'#111111','#39ff88'),
     ('bot',"Spring Dew","Montserrat800",'#cfe8f5','#1b6ca8'),('bot',"Apple Press","Lobster",'#c98b2b','#3e2208'),('bot',"Cranberry","Pacifico",'#8b1230','#ffd9df'),('bot',"Dish Soap","ArchivoBlack",'#2aa198','#ffffff'),
     ('bot',"Pine Clean","Oswald600",'#2f5d34','#f0f3d0'),('bot',"Shampoo +","Montserrat800",'#e7d7ef','#6b3f8f'),('bot',"Motor Oil 5W","ArchivoBlack",'#22272e','#ffb703'),('bot',"Vinegar","Cinzel700",'#efe9d9','#55452f'),
     ('med',"IBUPROFEN 200","Montserrat800",'#ffffff','#c1121f'),('med',"COLD-EEZE NT","Montserrat800",'#003f88','#ffffff'),('med',"Antacid","Oswald600",'#f7cad0','#9d0208'),('med',"GAUZE 4x4","Montserrat800",'#f1faee','#1d3557'),
     ('med',"Vitamin D3","Lobster",'#ffb703','#5f370e'),('med',"Allergy 24H","Montserrat800",'#90be6d','#1b4332'),('med',"Bandages 100","Montserrat800",'#e63946','#ffffff'),('med',"Cough Syrup","Oswald600",'#5a189a','#f1e3ff'),
     ('elc',"SOUNDPOD Mini","Montserrat800",'#f4f4f4','#111111'),('elc',"NOVA TAB 10","Oswald600",'#14213d','#e5e5e5'),('elc',"Powerbank 20K","Montserrat800",'#202020','#00d1b2'),('elc',"HDMI 2m","Oswald600",'#d9d9d9','#d00000'),
     ('elc',"RETRO 64","Staatliches",'#5a189a','#ffd60a'),('elc',"Drone X4","Righteous",'#e5383b','#ffffff'),('elc',"Smart Bulb","Montserrat800",'#ffffff','#219ebc'),('elc',"Headphones","Oswald600",'#0b0b0b','#ff6d00'),
     ('toy',"Yeti Pals","Pacifico",'#48cae4','#03045e'),('toy',"BLOCK TOWN","ArchivoBlack",'#ffd60a','#d00000'),('toy',"Moon Rover","Righteous",'#22223b','#f2e9e4'),('toy',"Tiny Tea Set","Pacifico",'#ffc8dd','#7b2cbf'),
     ('gift',"","Oswald600",'#a4161a','#f5cb5c'),('gift',"","Oswald600",'#1b4332','#e9c46a'),('gift',"","Oswald600",'#dad7cd','#9b2226'),('gift',"","Oswald600",'#14213d','#e5e5e5'),
     ('shoe',"STRIDE","ArchivoBlack",'#e85d04','#ffffff'),('shoe',"ridgeline","Montserrat800",'#344e41','#dad7cd'),('book',"","Oswald600",'#6b2d2d','#e9c46a'),('book',"","Oswald600",'#24435c','#e8e8e8')]
    for i,(t,n,f,bg,fg) in enumerate(P):
        x,y=(i%8)*256,(i//8)*256; d.rectangle([x,y,x+255,y+255],fill=bg); idx.setdefault(t,[]).append(i)
        if t=='gift':
            for k in range(-240,256,32): d.line([(x+max(0,k),y+max(0,-k)),(x+min(255,k+255),y+min(255,255-k)) if k>0 else (x+255+k,y+255)],fill=tuple(int(c*.86) for c in Image.new('RGB',(1,1),bg).getpixel((0,0))),width=8)
            d.rectangle([x+108,y,x+148,y+255],fill=fg); d.rectangle([x,y+108,x+255,y+148],fill=fg); continue
        if t=='book':
            d.rectangle([x+10,y+18,x+246,y+26],fill=fg); d.rectangle([x+10,y+230,x+246,y+238],fill=fg); d.rectangle([x+60,y+70,x+196,y+150],outline=fg,width=5); continue
        if t in('box','med','elc','toy','shoe'):
            if n not in('BRITE WASH',): 
                d.ellipse([x+58,y+108,x+198,y+238],fill=tuple(int(c*.5+128*.5) for c in Image.new('RGB',(1,1),fg).getpixel((0,0))))
                for k in range(7): a=rng.uniform(0,6.28); r=rng.uniform(0,42); s=rng.uniform(12,24); d.ellipse([x+128+r*np.cos(a)-s,y+172+r*np.sin(a)-s*.8,x+128+r*np.cos(a)+s,y+172+r*np.sin(a)+s*.8],fill=fg if k%2 else bg,outline=fg,width=2)
            d.rectangle([x,y+14,x+255,y+96],fill=fg); w=n.split(' '); text(d,(x+14,y+20,228,70),n,f,bg)
            text(d,(x+20,y+238,216,12),"NET WT 14 OZ (397g)",'RobotoCondensed400',fg)
        else:
            d.rectangle([x,y,x+255,y+26],fill=fg); d.rectangle([x,y+230,x+255,y+255],fill=fg); d.ellipse([x+16,y+60,x+240,y+196],fill=fg); text(d,(x+32,y+92,192,72),n,f,bg); text(d,(x+60,y+202,136,14),"KEEP COOL & DRY",'RobotoCondensed400',fg)
    a=np.asarray(S).astype(float); a*=(.72+.42*noise(2048,2048,64))[...,None]; S=Image.fromarray(np.clip(a,0,255).astype(np.uint8)); save(S,'labels'); return idx
# ---------- signs
def signs():
    S=Image.new('RGBA',(2048,2048),(0,0,0,255)); d=ImageDraw.Draw(S); R={}
    def put(k,x,y,w,h,bg,fn): d.rectangle([x,y,x+w-1,y+h-1],fill=bg); fn(x,y,w,h); R[k]=[x/2048,y/2048,w/2048,h/2048]
    st=[('lark','Lark & Vale','PlayfairDisplay700','#17130f','#f3dfb8'),('carepoint','CAREPOINT PHARMACY','Montserrat800','#0c3b2e','#eafff2'),('voltage','VOLTAGE','ArchivoBlack','#0a0f1f','#7fe3ff'),('daybreak','Daybreak Coffee','Yellowtail','#2a160c','#ffcf8a'),('hartwell','HARTWELL FOODS','Righteous','#7a1512','#fff1cf'),('ridgeline','RIDGELINE OUTDOORS','Staatliches','#1d2a1d','#f2c14e'),('paper','Paper Lantern Books','Cinzel700','#231a2b','#f6e3c5'),('pawn','SECOND CHANCE PAWN','Oswald600','#101010','#ffd000'),('stride','STRIDE','ArchivoBlack','#e2e2e2','#d63a0f'),('noodle','NOODLE BAR','BebasNeue','#6e0f12','#ffe8b0'),('rosalita',"Rosalita's Cantina",'Pacifico','#0d4c4a','#ffd166'),('slice','SLICE CO.','Lobster','#1c3b1e','#ff6b4a')]
    for i,(k,t,f,bg,fg) in enumerate(st): put(k,(i%2)*1024,(i//2)*176,1024,176,bg,lambda x,y,w,h:text(d,(x+60,y+30,w-120,h-60),t,f,fg))
    y0=1056
    put('galleria',0,y0,1024,176,'#1a1a1d',lambda x,y,w,h:(text(d,(x+60,y+16,w-120,96),'Harrow Creek','PlayfairDisplay700','#f5e6c8'),text(d,(x+60,y+122,w-120,34),'G  A  L  L  E  R  I  A','Montserrat800','#c9a86a')))
    put('exit',1024,y0,256,128,'#140202',lambda x,y,w,h:text(d,(x+20,y+16,w-40,h-32),'EXIT','Oswald600','#ff2a1a'))
    put('restroom',1280,y0,384,128,'#16324a',lambda x,y,w,h:text(d,(x+20,y+30,w-40,h-60),'RESTROOMS','Montserrat800','#ffffff'))
    put('security',1664,y0,384,128,'#101418',lambda x,y,w,h:text(d,(x+20,y+30,w-40,h-60),'MALL SECURITY','Oswald600','#9fc6ff'))
    put('staff',1024,y0+128,384,48,'#8d1b1b',lambda x,y,w,h:text(d,(x+10,y+8,w-20,h-16),'AUTHORIZED PERSONNEL ONLY','Oswald600','#ffffff'))
    put('foodcourt',1408,y0+128,640,48,'#1a1a1d',lambda x,y,w,h:text(d,(x+10,y+6,w-20,h-12),'FOOD COURT   ·   CINEMA   ·   LEVEL 2','Montserrat800','#f5e6c8'))
    # posters
    y1=1240; pw,ph=256,384
    def quarantine(x,y,w,h):
        d.rectangle([x,y,x+w,y+64],fill='#c1121f'); text(d,(x+12,y+12,w-24,40),'QUARANTINE','Oswald600','#fff'); text(d,(x+12,y+72,w-24,28),'ZONE 7 — HARROW COUNTY','Oswald600','#111')
        for i,l in enumerate(['By order of the National','Emergency Quarantine Authority','this facility is a designated','RELIEF & SCREENING CENTER.','','Bitten persons MUST report to','triage on Level 2.','','Do not touch the deceased.','Do not open sealed shutters.','Do not make noise after dark.','They follow sound.']): d.text((x+14,y+112+i*20),l,font=F('RobotoCondensed400' if i not in(3,11) else 'RobotoCondensed700',17),fill='#111')
        d.rectangle([x+6,y+6,x+w-7,y+h-7],outline='#111',width=2)
    put('quarantine',0,y1,pw,ph,'#e6dfcf',quarantine)
    def evac(x,y,w,h):
        text(d,(x+12,y+16,w-24,70),'EVACUATION','BebasNeue','#ffd166'); text(d,(x+12,y+92,w-24,30),'HELICOPTER LIFT','Oswald600','#fff')
        for i,l in enumerate(['DEC 19  06:00  Group A','DEC 19  14:00  Group B','DEC 20  06:00  Group C']): d.text((x+20,y+140+i*30),l,font=F('RobotoCondensed700',22),fill='#fff')
        text(d,(x+18,y+250,w-36,90),'CANCELLED','PermanentMarker','#e5383b')
    put('evac',256,y1,pw,ph,'#1d3557',evac)
    def missing(x,y,w,h):
        text(d,(x+12,y+10,w-24,46),'MISSING','ArchivoBlack','#111'); d.rectangle([x+48,y+66,x+208,y+226],fill='#8f8778'); d.ellipse([x+98,y+92,x+158,y+162],fill='#c9b79c'); d.ellipse([x+76,y+160,x+180,y+280],fill='#5c6d7e'); d.rectangle([x+40,y+227,x+216,y+290],fill='#efe9da')
        text(d,(x+16,y+234,w-32,26),'THEO, 8 — RED COAT','Oswald600','#111')
        for i,l in enumerate(['Last seen by the big tree,','Saturday. If you find him','tell him I am at the pawn shop.','                 — Mom']): d.text((x+20,y+270+i*24),l,font=F('Caveat700',23),fill='#1a2a6c')
    put('missing',512,y1,pw,ph,'#efe9da',missing)
    def sale(x,y,w,h):
        for k in range(26): a,b=rng.integers(0,w-6),rng.integers(0,h-6); d.ellipse([x+a,y+b,x+a+6,y+b+6],fill='#ffffff')
        text(d,(x+16,y+40,w-32,80),'Holiday','Lobster','#fff'); text(d,(x+16,y+130,w-32,110),'SALE','ArchivoBlack','#ffd166'); text(d,(x+16,y+260,w-32,60),'UP TO 60% OFF','Oswald600','#fff')
    put('sale',768,y1,pw,ph,'#9d0208',sale)
    def santa(x,y,w,h):
        text(d,(x+16,y+24,w-32,60),'Photos with','Pacifico','#fff'); text(d,(x+16,y+88,w-32,90),'SANTA','Righteous','#ff4d4d'); d.ellipse([x+68,y+190,x+188,y+310],fill='#ffd9c0'); d.pieslice([x+58,y+200,x+198,y+350],0,180,fill='#ffffff'); d.polygon([(x+62,y+230),(x+130,y+170),(x+196,y+230)],fill='#d00000'); d.ellipse([x+98,y+238,x+110,y+250],fill='#111'); d.ellipse([x+146,y+238,x+158,y+250],fill='#111')
    put('santa',1024,y1,pw,ph,'#0b3d2e',santa)
    def direc(x,y,w,h):
        text(d,(x+16,y+16,w-32,36),'DIRECTORY','Montserrat800','#f5e6c8')
        for i,(l,c) in enumerate([('LEVEL 2','#c9a86a'),('Food Court','#ddd'),('Paper Lantern Books','#ddd'),('Second Chance Pawn','#ddd'),('Stride Shoes','#ddd'),('Mall Security','#ddd'),('LEVEL 1','#c9a86a'),('Hartwell Foods','#ddd'),('Ridgeline Outdoors','#ddd'),('CarePoint Pharmacy','#ddd'),('Lark & Vale','#ddd'),('Voltage','#ddd'),('Daybreak Coffee','#ddd')]): d.text((x+22,y+66+i*23),l,font=F('RobotoCondensed700' if c!='#ddd' else 'RobotoCondensed400',19),fill=c)
    put('directory',1280,y1,pw,ph,'#141418',direc)
    def wanted(x,y,w,h):
        text(d,(x+14,y+18,w-28,54),'KNOW THE SIGNS','BebasNeue','#111')
        for i,l in enumerate(['1  Fever, tremor (0-6h)','2  Light sensitivity (6-12h)','3  Loss of speech (12-20h)','4  Aggression','','There is no 5.']): d.text((x+20,y+96+i*38),l,font=F('RobotoCondensed700',20),fill='#111')
    put('signs',1536,y1,pw,ph,'#e9c46a',wanted)
    def menu(x,y,w,h):
        text(d,(x+16,y+14,w-32,40),'Menu','Pacifico','#ffcf8a')
        for i,l in enumerate(['Drip Coffee .... 2.25','Latte .......... 4.50','Peppermint Mocha 5.25','Gingerbread .... 3.00','Bagel .......... 2.75','Hot Cocoa ...... 3.50']): d.text((x+18,y+74+i*42),l,font=F('RobotoCondensed400',21),fill='#f7efe2')
    put('menu',1792,y1,pw,ph,'#20130b',menu)
    # second row: screens, keypad etc
    y2=1628
    def crt(x,y,w,h):
        for k in range(0,h,4): d.line([(x,y+k),(x+w,y+k)],fill='#0d2a16')
        text(d,(x+16,y+20,w-32,30),'HCG SECURITY v2.1','CourierPrime','#7dff9a'); 
        for i,l in enumerate(['CAM 01 ATRIUM ..... NO SIGNAL','CAM 04 MARKET ..... NO SIGNAL','CAM 07 LOADING .... MOTION','MAIN BUS .......... OFFLINE','GENERATOR ......... FUSES 0/3']): d.text((x+16,y+64+i*26),l,font=F('CourierPrime',17),fill='#7dff9a')
    put('crt',0,y2,384,224,'#04120a',crt)
    put('banner',384,y2,256,416,'#7a0f14',lambda x,y,w,h:(text(d,(x+20,y+40,w-40,70),'Joy','Lobster','#f5cb5c'),text(d,(x+20,y+130,w-40,70),'to the','Yellowtail','#fff'),text(d,(x+20,y+210,w-40,80),'World','Lobster','#f5cb5c'),text(d,(x+30,y+350,w-60,26),'Harrow Creek Galleria','PlayfairDisplay700','#fff')))
    put('white',640,y2,32,32,'#ffffff',lambda *a:0)
    def note(x,y,w,h): 
        for i in range(12): d.line([(x+16,y+36+i*26),(x+w-16,y+36+i*26)],fill='#9fb3c8')
        for i in range(9): 
            yy=y+44+i*26; xx=x+22
            while xx<x+w-50: l=rng.integers(10,34); d.line([(xx,yy+rng.integers(6,14)),(xx+l,yy+rng.integers(6,14))],fill='#1a2a6c',width=2); xx+=l+8
    put('note',688,y2,256,336,'#f1ead6',note)
    def arrow(x,y,w,h): text(d,(x+16,y+20,w-32,h-40),'SAFE','PermanentMarker','#111')
    put('vend',944,y2,256,416,'#16213e',lambda x,y,w,h:(d.rectangle([x+16,y+16,x+176,y+330],fill='#cfe8ff'),[d.rounded_rectangle([x+26+(i%5)*30,y+26+(i//5)*50,x+48+(i%5)*30,y+66+(i//5)*50],4,fill=['#b3001b','#4f9d27','#4b2e1e','#0b4f6c','#ffb703'][int(rng.integers(5))]) for i in range(30)],d.rectangle([x+190,y+90,x+240,y+190],fill='#222'),text(d,(x+16,y+346,w-32,50),'ICE COLD','Righteous','#e94560')))
    put('arcade',1200,y2,256,192,'#12002b',lambda x,y,w,h:(text(d,(x+20,y+24,w-40,60),'TILT!','Monoton' if os.path.exists('fonts/Monoton.ttf') else 'Righteous','#ff2e88'),text(d,(x+30,y+120,w-60,26),'INSERT COIN','CourierPrime','#ffe66d')))
    save(S.convert('RGB'),'signs'); return R
# ---------- decals RGBA (graffiti, leaks, cracks, dirt, bullet)
def soft(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def decals():
    N=2048;T=512; A=np.zeros((N,N,4),np.float32); names=['they_hear','no_room','safe','dont_wake','theo','leak_a','leak_b','crack','dirt_a','dirt_b','bul_wall','bul_metal','bul_wood','bul_glass','scorch','papers']; R={}
    yy,xx=np.mgrid[0:T,0:T]/T
    for i,n in enumerate(names):
        r,c=i//4*T,i%4*T; R[n]=i; o=np.zeros((T,T,4),np.float32)
        if i<5:
            t=[['THEY','HEAR','YOU'],['NO ROOM','LEFT','IN HELL-O'],['SAFE','UPSTAIRS','>>>'],["DON'T","WAKE THE","TREE"],['THEO -','I WAITED','4 DAYS']][i]; t=[['THEY','HEAR','YOU'],['NO','MORE','ROOM'],['SAFE','UPSTAIRS','>>>'],["DON'T","TRUST THE","QUIET"],['THEO -','I WAITED','4 DAYS']][i]
            im=Image.new('L',(T,T),0); d=ImageDraw.Draw(im)
            for k,l in enumerate(t): text(d,(30,30+k*155,T-60,130),l,['PermanentMarker','RockSalt','PermanentMarker','PermanentMarker','Caveat700'][i],255)
            m=np.asarray(im.filter(ImageFilter.GaussianBlur(2))).astype(np.float32)/255; m2=np.asarray(im.filter(ImageFilter.GaussianBlur(9))).astype(np.float32)/255; m=np.clip(m*1.1+m2*.28,0,1)*(.72+.5*noise(T,T,16))
            for k in range(16): # drips
                x=rng.integers(40,T-40); col=np.where(m[:,x]>.6)[0]
                if len(col): y0=col[-1]; L=rng.integers(20,110); w=rng.uniform(1.5,3); m[y0:y0+L]=np.maximum(m[y0:y0+L],np.exp(-((np.arange(T)-x)/w)**2)*np.linspace(.95,.5,min(L,T-y0))[:,None][:T-y0])
            o[...,:3]=np.array([[.35,.02,.02],[.04,.04,.05],[.05,.22,.08],[.45,.03,.03],[.03,.05,.22]][i]); o[...,3]=np.clip(m,0,1)*.93
        elif i<7:
            s=noise(T,T,256)*.4+np.asarray(Image.fromarray((noise(16,T,24)*255).astype(np.uint8)).resize((T,T)))/255*.6; m=soft(.42,.72,s+.25*(1-yy)-.1)*soft(1,.55,yy)*soft(0,.12,xx)*soft(1,.88,xx)*soft(0,.03,yy); o[...,:3]=np.array([.12,.085,.045]) if i==5 else np.array([.05,.045,.04]); o[...,3]=m*.75
        elif i==7:
            im=Image.new('L',(T,T),0); d=ImageDraw.Draw(im)
            def br(x,y,a,l,w):
                if l<6 or w<.6: return
                for _ in range(int(l/9)): x2=x+9*np.cos(a); y2=y+9*np.sin(a); d.line([(x,y),(x2,y2)],fill=255,width=max(1,int(w))); x,y=x2,y2; a+=rng.normal(0,.38)
                for _ in range(2): br(x,y,a+rng.uniform(-1,1),l*rng.uniform(.5,.8),w*.7)
            for k in range(4): br(T/2,T/2,k*1.57+rng.uniform(-.4,.4),120,4)
            m=np.asarray(im).astype(np.float32)/255; o[...,:3]=.02; o[...,3]=m*soft(.5,.35,np.hypot(xx-.5,yy-.5))
        elif i<10:
            m=soft(.45,.75,noise(T,T,128))*soft(.5,.2,np.hypot(xx-.5,yy-.5)); o[...,:3]=np.array([.10,.08,.06])*(.6+.8*noise(T,T,20))[...,None]; o[...,3]=m*.8
        elif i<14:
            r0=np.hypot(xx-.5,yy-.5); th=np.arctan2(yy-.5,xx-.5); n_=noise(T,T,48); 
            if n=='bul_glass':
                m=np.zeros((T,T)); 
                for k in range(22): a=rng.uniform(-3.14,3.14); L=rng.uniform(.15,.48); da=np.abs(np.angle(np.exp(1j*(th-a-.25*(n_-.5))))); m=np.maximum(m,(da*r0<.0022)*(r0<L))
                for rr in(.07,.13,.21): m=np.maximum(m,(np.abs(r0-rr-.03*(n_-.5))<.0025)*.7*(noise(T,T,30)>.5))
                o[...,:3]=.8; o[...,3]=np.clip(np.asarray(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1)))/255.+soft(.05,.02,r0),0,1); o[...,:3]=np.where((r0<.028)[...,None],.02,o[...,:3])
            else:
                hole=soft(.085,.05,r0+.03*(n_-.5)); chip=soft(.30,.14,r0+.24*(n_-.5)); base={'bul_wall':[.62,.6,.56],'bul_metal':[.5,.5,.52],'bul_wood':[.55,.40,.24]}[n]; o[...,:3]=np.array(base)*(.6+.6*n_)[...,None]; o[...,:3]=o[...,:3]*(1-hole[...,None])+.012*hole[...,None]; o[...,3]=np.maximum(hole,chip*(.9 if n!='bul_metal' else .5))
        elif i==14: rr=np.hypot(xx-.5,yy-.5); o[...,:3]=.015; o[...,3]=soft(.5,.1,rr+.25*(noise(T,T,64)-.5))*.85
        else:
            im=Image.new('RGBA',(T,T),(0,0,0,0)); 
            for k in range(26):
                p=Image.new('RGBA',(90,120),(0,0,0,0)); d=ImageDraw.Draw(p); v=int(rng.integers(150,215)); d.rectangle([8,8,82,112],fill=(v,int(v*.96),int(v*.88),255)); 
                for l in range(9): d.line([(16,22+l*10),(74-int(rng.integers(0,30)),22+l*10)],fill=(70,70,80,255),width=2)
                p=p.rotate(int(rng.integers(0,360)),expand=True,resample=Image.BICUBIC); im.alpha_composite(p,(int(rng.integers(0,T-p.width)),int(rng.integers(0,T-p.height))))
            a=np.asarray(im).astype(np.float32)/255; o[...,:3]=(a[...,:3])**1; o[...,3]=a[...,3]
        if i<15: o[...,:3]=np.clip(o[...,:3],0,1)**(1/2.2)
        A[r:r+T,c:c+T]=o
    save(Image.fromarray((np.clip(A,0,1)*255).astype(np.uint8)),'decals',1,1); return R
# ---------- blood: R thickness, G nx, B ny
def blood():
    T=512; tiles=[]; yy,xx=np.mgrid[0:T,0:T]/T
    def drops(m,n,dirn=None,spread=1,core=(.5,.5),big=.02):
        for _ in range(n):
            a=rng.uniform(0,6.283) if dirn is None else dirn+rng.normal(0,spread); r=abs(rng.normal(0,.19 if dirn is None else .30)); s=max(.0018,rng.exponential(big*.35)*(1-r*1.3)); x=core[0]+r*np.cos(a); y=core[1]+r*np.sin(a); el=1+ (r*5 if dirn is None else 3*rng.random()+r*4)
            if not(.03<x<.97 and .03<y<.97): continue
            dx=xx-x; dy=yy-y; u=dx*np.cos(a)+dy*np.sin(a); v=-dx*np.sin(a)+dy*np.cos(a); q=np.sqrt((u/el)**2+v**2)/s; m=np.maximum(m,np.clip(1.35-q,0,1))
        return m
    n0=lambda k:noise(T,T,k)
    for i in range(16):
        m=np.zeros((T,T)); r=np.hypot(xx-.5,yy-.5); th=np.arctan2(yy-.5,xx-.5)
        if i<5: # radial splat
            wob=sum(rng.uniform(.01,.035)*np.sin(k*th+rng.uniform(0,6)) for k in (3,5,7,11,13)); m=soft(.17+rng.uniform(-.05,.03),.09,r+wob+.09*(n0(40)-.5)); m=drops(m,170,big=.03)
        elif i<8: m=drops(m,260,dirn=0,spread=.22,core=(.08,.5),big=.03); m=np.maximum(m,soft(.14,.05,np.hypot((xx-.12)*.8,yy-.5)+.08*(n0(40)-.5)))
        elif i<10: # wall drip
            m=soft(.15,.08,np.hypot(xx-.5,(yy-.2)*1.3)+.1*(n0(48)-.5)); m=drops(m,90,core=(.5,.2),big=.02)
            for k in range(11): x=.5+rng.normal(0,.09); L=rng.uniform(.15,.72); w=rng.uniform(.003,.009); path=x+.006*np.sin(yy*30+k); m=np.maximum(m,np.clip(1.3-np.abs(xx-path)/w,0,1)*((yy>.16)&(yy<.2+L))); m=np.maximum(m,np.clip(1.4-np.hypot(xx-x,(yy-.2-L)*.7)/(w*1.7),0,1))
        elif i<12: # pool: distance field for growth
            wob=sum(rng.uniform(.012,.045)*np.sin(k*th+rng.uniform(0,6)) for k in (2,3,4,6,9)); m=np.clip(1.0-(r+wob+.05*(n0(80)-.5))/.46,0,1)
        elif i==12: # hand print
            im=Image.new('L',(T,T),0); d=ImageDraw.Draw(im); d.ellipse([190,250,340,410],fill=255)
            for a,l,x0,y0 in((-.5,120,200,270),(-.18,170,228,255),(0,180,262,250),(.17,165,298,256),(.95,110,330,340)): x1=x0+l*np.sin(a); y1=y0-l*np.cos(a); d.line([(x0,y0),(x1,y1)],fill=255,width=36); d.ellipse([x1-18,y1-18,x1+18,y1+18],fill=255)
            m=np.asarray(im.filter(ImageFilter.GaussianBlur(4))).astype(float)/255*soft(.25,.6,n0(36)); 
            for k in range(4): x=(.42+.06*k); m=np.maximum(m,np.clip(1.2-np.abs(xx-x)/.008,0,1)*((yy>.6)&(yy<.95))*soft(.3,.6,n0(30))*soft(.97,.6,yy))
        elif i==13: # shoe print (toe up)
            im=Image.new('L',(T,T),0); d=ImageDraw.Draw(im); d.ellipse([180,40,330,280],fill=255); d.rounded_rectangle([200,200,312,340],30,fill=190); d.ellipse([196,330,316,480],fill=255)
            for k in range(14): d.line([(170,60+k*32),(340,48+k*32)],fill=0,width=9)
            m=np.asarray(im.filter(ImageFilter.GaussianBlur(3))).astype(float)/255*soft(.28,.62,n0(40))
        elif i==14: # drag smear
            s=np.asarray(Image.fromarray((noise(24,T,8)*255).astype(np.uint8)).resize((T,T),Image.BICUBIC))/255.; m=soft(.38,.62,s+.15*n0(64)-.08)*soft(.42,.28,np.abs(xx-.5)+.08*(n0(60)-.5))*soft(0,.1,yy)*soft(1,.8,yy)
        else: # gore chunk splat
            m=soft(.2,.05,r+.2*(n0(30)-.5)); m=drops(m,60,big=.05)
        tiles.append(m)
    A=np.zeros((2048,2048,3),np.float32)
    from scipy.ndimage import gaussian_filter as g
    for i,m in enumerate(tiles):
        h=g(np.clip(m,0,1),1.6)**.6; gy,gx=np.gradient(h); r,c=i//4*T,i%4*T; k=9; A[r:r+T,c:c+T,0]=np.clip(m,0,1); A[r:r+T,c:c+T,1]=np.clip(.5-gx*k*.5,0,1); A[r:r+T,c:c+T,2]=np.clip(.5+gy*k*.5,0,1)
    save(Image.fromarray((A*255).astype(np.uint8)),'blood',0,1)
j={'labels':labels(),'signs':signs(),'decals':decals()}; blood(); json.dump(j,open(OUT+'atlas.json','w'),separators=(',',':'))
