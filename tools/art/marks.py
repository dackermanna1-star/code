from kit import *
import math
# ---- graffiti: transparent sheets ----
INK = dict(blue=(.10,.14,.52),black=(.06,.06,.08),red=(.68,.08,.10),green=(.06,.36,.18),viol=(.38,.10,.48),pencil=(.30,.30,.31))
def sheet(w, h, L, seed, doodles=(), bold=1.):
    """L: (text, x, y, size, colour, font, rotation, pressure)"""
    rgb = np.zeros((h,w,3),np.float32)+.2; al = np.zeros((h,w),np.float32); r = rng(seed)
    def comp(a,c): nonlocal rgb,al; a = np.clip(a,0,1); rgb = rgb*(1-a[...,None])+np.array(c,np.float32)*a[...,None] if al.max()>0 else np.ones((h,w,3),np.float32)*np.array(c,np.float32); al = 1-(1-al)*(1-a)
    for k,(t,x,y,s,c,f,rot,pr) in enumerate(L):
        W = int(tw(t.split('\n')[0] if '\n' in t else t,f,s)*1.35+s*2); H = int(s*2.6); m = mask(W,H); write(m,(s*.6,s*.5),t,f,s,r,1.6,val=int(255)); a = warp(m,max(16,s*.7),s*.055,seed+k)
        if f in ('cavb','shan','pang','neu') and pr > .7: a = np.maximum(a,cv2.GaussianBlur(a,(0,0),1.1)*1.3) if s > 40 else a
        M = cv2.getRotationMatrix2D((0,H/2),rot,1); M[:,2] += (x,y-H/2); a = cv2.warpAffine(a,M,(w,h)); g = noise(w,h,3,seed+k,2); p = noise(w,h,60,seed+40+k); comp(np.clip(a,0,1)*(pr*(.72+.5*p)-(.45*g if c=='pencil' else .12*g)),INK[c])
    for k,(fn,c,pr) in enumerate(doodles):
        m = mask(w,h); fn(ImageDraw.Draw(m)); a = warp(m,26,3,seed+90+k); comp(a*pr*(.75+.4*noise(w,h,40,seed+91+k)),INK[c])
    return rgba(rgb,np.clip(al,0,1))
def heart(x,y,s,w=5): return lambda d:d.line([(x+s*16*math.sin(t)**3/16,y-s*(13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t))/16) for t in np.linspace(0,6.35,60)],fill=255,width=w)
def star(x,y,s,w=4): return lambda d:d.line([(x+s*math.sin(k*4*math.pi/5),y-s*math.cos(k*4*math.pi/5)) for k in range(6)],fill=255,width=w)
def tally(x,y,n): return lambda d:[d.line((x+k*12,y,x+k*12+3,y+34),fill=255,width=3) for k in range(n)]+[d.line((x-6,y+26,x+n*12,y+8),fill=255,width=3)]
def ttt(x,y,s): return lambda d:[d.line((x+s*k,y,x+s*k+4,y+3*s),fill=255,width=3) for k in (1,2)]+[d.line((x,y+s*k,x+3*s,y+s*k+3),fill=255,width=3) for k in (1,2)]+[d.ellipse((x+s*i+6,y+s*j+6,x+s*i+s-6,y+s*j+s-6),outline=255,width=3) for i,j in ((0,0),(1,1),(2,2))]+[q for i,j in ((2,0),(0,2),(1,0)) for q in (d.line((x+s*i+7,y+s*j+7,x+s*i+s-7,y+s*j+s-7),fill=255,width=3),d.line((x+s*i+s-7,y+s*j+7,x+s*i+7,y+s*j+s-7),fill=255,width=3))]
def face(x,y,s): return lambda d:(d.ellipse((x-s,y-s,x+s,y+s),outline=255,width=4),d.ellipse((x-s*.45,y-s*.35,x-s*.2,y-s*.05),fill=255),d.ellipse((x+s*.2,y-s*.35,x+s*.45,y-s*.05),fill=255),d.arc((x-s*.55,y-s*.3,x+s*.55,y+s*.6),20,160,fill=255,width=4))
def skull(x,y,s): return lambda d:(d.arc((x-s,y-s,x+s,y+s*.8),140,400,fill=255,width=5),d.ellipse((x-s*.55,y-s*.3,x-s*.1,y+s*.15),fill=255),d.ellipse((x+s*.1,y-s*.3,x+s*.55,y+s*.15),fill=255),d.line((x-s*.5,y+s*.6,x-s*.5,y+s*1.1,x+s*.5,y+s*1.1,x+s*.5,y+s*.6),fill=255,width=5),[d.line((x+q*s,y+s*.7,x+q*s,y+s*1.1),fill=255,width=3) for q in (-.25,0,.25)])
def anarch(x,y,s): return lambda d:(d.ellipse((x-s,y-s,x+s,y+s),outline=255,width=5),d.line((x-s*.8,y+s*1.1,x,y-s*1.2,x+s*.8,y+s*1.1),fill=255,width=5),d.line((x-s*1.2,y+s*.2,x+s*1.2,y+s*.1),fill=255,width=5))
def g_wall1(): return sheet(1100,720,[('Цой жив!',60,120,112,'black','cavb',4,1.),('КИНО',80,250,86,'black','kelly',-3,.9),('Спартак — чемпион',420,90,58,'red','cavb',-2,.95),('ЦСКА — кони',470,160,46,'blue','cav',5,.8),('Здесь был Вован',560,260,54,'blue','cav',-6,.85),('14.02.04',640,310,38,'blue','cav',-6,.8),('Лена + Серёга',120,400,60,'red','cavb',3,.95),('Физика — жесть',520,410,50,'pencil','cav',2,.9),('Панки хой!',700,470,62,'black','shan',8,.95),('8 «Б» рулит',90,540,64,'green','cavb',-4,.9),('Не сорить!!!',420,560,48,'black','neu',0,.8),('Кто не курит и не пьёт…',560,630,38,'blue','cav',1,.75),('Скоро каникулы',60,650,40,'pencil','cav',2,.9),('RAMMSTEIN',700,180,58,'black','kelly',2,.9)],200,[(heart(450,430,46),'red',.9),(anarch(960,560,46),'black',.9),(star(380,240,34),'black',.85),(tally(860,350,4),'pencil',.9),(ttt(330,600,30),'blue',.8)])
def g_wall2(): return sheet(1100,720,[('Король и Шут',50,110,88,'black','cavb',2,1.),('Сектор Газа',640,100,70,'red','shan',-4,.95),('NIRVANA',90,240,76,'black','kelly',5,.9),('Саня 9 «Б» 2003',520,220,50,'blue','cav',3,.85),('Маша, я тебя люблю!',70,370,62,'viol','cavb',-3,.9),('а она меня нет',560,390,44,'blue','cav',2,.85),('ДДТ',870,300,64,'black','oswb',-6,.8),('Дай списать',640,480,52,'pencil','cav',-2,.95),('Физрук зверь',80,500,54,'green','cavb',4,.9),('Counter-Strike',430,560,64,'black','kelly',-3,.9),('Хочу домой',820,590,52,'blue','cavb',3,.85),('Димон был тут 5.11.04',60,640,40,'pencil','cav',0,.9),('Алиса',420,300,60,'red','lob',-8,.85)],230,[(skull(990,470,48),'black',.9),(heart(480,470,30),'viol',.85),(star(380,150,30),'black',.85),(face(330,570,36),'blue',.85)])
def g_wall3(): return sheet(1300,780,[('Локомотив',60,130,96,'red','cavb',-3,.95),('чемпион 2004',90,215,60,'red','cavb',-2,.9),('Кто читает — тот в армию идёт',500,90,46,'blue','cav',2,.85),('Сплин',980,210,84,'black','lob',6,.95),('HALF-LIFE 2',560,210,60,'black','kelly',-3,.85),('рулит форева',600,275,40,'pencil','cav',-2,.9),('Серый + Настя',90,360,62,'viol','cavb',4,.9),('= 4 балла из 5',170,430,40,'blue','cav',3,.85),('Бумер',480,420,92,'black','wet',-4,.8),('До каникул 4 дня!',840,380,54,'green','cavb',-5,.9),('Земфира',70,560,74,'black','cavb',-6,.9),('9 «В» жжёт',420,570,58,'red','shan',3,.9),('химичка болеет УРА',800,520,44,'blue','cav',2,.85),('ТОХА 2002',860,640,76,'black','kelly',-3,.95),('писать на стенах нехорошо',60,680,42,'pencil','cav',1,.95),('сам пишешь',250,740,38,'blue','cavb',-3,.85)],320,[(face(1180,330,44),'black',.85),(heart(420,350,34),'viol',.85),(anarch(730,690,40),'black',.85),(tally(1130,560,5),'pencil',.9)])
def g_wall4(): return sheet(1100,720,[('Гражданская Оборона',50,110,70,'black','cavb',-2,.95),('Лёха Т. 7 «Б»',640,190,56,'blue','cavb',5,.9),('Eminem',80,240,86,'black','kelly',4,.85),('Катя самая красивая',430,300,52,'viol','cavb',-3,.9),('подпись: Катя',560,360,36,'pencil','cav',-3,.9),('Ненавижу алгебру',60,400,60,'red','cavb',3,.9),('x = ? y = ? z = zzz',600,450,48,'blue','cav',-2,.85),('Динамо',80,540,80,'blue','shan',-6,.85),('Звери',470,560,72,'red','lob',4,.85),('кто взял мой пенал???',700,590,40,'pencil','cavb',2,.95),('Урок 45 мин, а жизнь одна',70,660,46,'black','cav',-1,.85)],340,[(star(960,90,40),'red',.85),(skull(980,320,40),'black',.85),(ttt(350,470,28),'blue',.8)])
def g_wall5(): return sheet(1100,720,[('АлисА',70,140,110,'red','cavb',5,.95),('Ночной дозор',470,110,62,'black','oswb',-3,.85),('все выйти из сумрака',500,175,40,'blue','cav',-3,.9),('Макс 10 «А»',90,280,64,'black','wet',-3,.8),('У кого есть физика № 214?',430,290,44,'blue','cav',3,.85),('нет и не будет',560,350,38,'pencil','cavb',2,.9),('Prodigy',80,430,76,'black','kelly',-4,.9),('Наташка дура',450,450,56,'viol','cavb',5,.85),('САМ ТАКОЙ',760,440,50,'red','neu',-4,.9),('Слава труду!',110,570,54,'green','shan',2,.85),('Прощай, школа 2003',420,570,58,'black','cavb',-2,.9),('соскучусь — вернусь',500,640,42,'black','cav',-2,.85)],360,[(anarch(960,240,44),'black',.85),(heart(330,520,32),'red',.85),(star(70,640,30),'blue',.8),(tally(860,650,3),'pencil',.9)])
def g_door(): return sheet(620,1100,[('Занято!',60,120,96,'red','cavb',-5,.95),('Зенит',340,230,80,'blue','cavb',6,.9),('Курить',60,330,72,'black','cavb',2,.9),('вредно',220,400,60,'black','cavb',-3,.85),('а жить?',330,470,46,'blue','cav',4,.85),('Вика 8 «А»',60,560,54,'viol','cav',-3,.9),('Ария',60,680,90,'black','lob',5,.95),('Оля + ?',330,650,50,'red','cavb',-4,.85),('Тут был Паша Ж.',60,800,48,'pencil','cav',2,.95),('2 + 2 = 5',330,870,60,'green','cavb',-6,.85),('Metallica',50,960,66,'black','kelly',3,.9),('Нужен реферат — спроси Лёху из 11 «А»',40,1050,30,'blue','cav',0,.85)],260,[(heart(470,340,34),'red',.9),(skull(510,760,42),'black',.85),(tally(400,560,4),'pencil',.9),(star(520,120,36),'blue',.85)])
def g_small(k): return [lambda:sheet(420,260,[('Я ♥ 11 «А»'.replace('♥','люблю'),20,70,56,'blue','cavb',-3,.9),('2004',220,160,60,'blue','cav',5,.8)],280,[(heart(110,170,34),'red',.85)]),lambda:sheet(420,260,[('Прогульщики',20,70,54,'pencil','cav',2,.95),('всех классов, вперёд!',20,140,38,'pencil','cav',1,.95)],284,[(face(350,200,30),'pencil',.9)]),lambda:sheet(420,260,[('ТЁМА',10,120,84,'black','wet',-6,.85)],288,[(star(360,60,30),'black',.8)])][k]
# ---- desk tops: worn laminate with ink, scratches, carved initials ----
def desk(k):
    def f():
        w,h = 900,380; r = rng(400+k); im = cv2.resize(cv2.imread(f'{RAW}/{"white_maple_veneer" if k<3 else "sapele_veneer_02"}/diff.jpg')[...,::-1].astype(np.float32)/255,(w,w))[100:100+h]; g = im@np.array([.3,.59,.11],np.float32); im = (g/g.mean())[...,None]*np.array(((.80,.64,.44),(.76,.60,.42),(.82,.68,.50),(.46,.26,.14))[k],np.float32); im *= (.95+.1*noise(w,h,200,401+k))[...,None]; dark = k==3
        ed = np.zeros((h,w),np.float32); ed[:9] = ed[-9:] = 1; ed[:,:9] = ed[:,-9:] = 1; im = lay(im,np.clip(cv2.GaussianBlur(ed,(0,0),4)*(1.8*noise(w,h,22,402+k)-.5),0,1),(.52,.42,.32) if not dark else (.66,.50,.36),.6)
        for y in (240,): im[y:,:] = lay(im[y:],np.clip(noise(w,h-y,120,403+k)*.9-.25,0,1),(.45,.36,.28),.28)   # hand grime at the sitting edge
        sc = mask(w,h); d = ImageDraw.Draw(sc)
        for _ in range(130): x,y,a,l = r.random()*w,r.random()*h,r.normal()*.6+(1.57 if r.random()<.3 else 0),10+r.exponential(46); d.line((x,y,x+l*math.cos(a),y+l*math.sin(a)),fill=int(40+130*r.random()),width=1)
        im = lay(im,np.asarray(sc,np.float32)/255,(.95,.88,.78) if not dark else (.72,.56,.42),.6)
        T = (('Саша','ДМБ','Алиса','sin² + cos² = 1','2Б','хочу спать'),('КиШ','Оля','11 «Б»','F = ma','Зенит','скукота'),('Вова','ЦОЙ','Rock','а² + b²','5 уроков(((','Лёха'),('С. П. 1998','ТОЛЯН','9 «В»','Люба','1987','К. М.'))[k]
        for i,t in enumerate(T):
            x,y,s,rot = 40+(i%3)*280+r.random()*70,60+(i//3)*170+r.random()*60,26+r.random()*26,r.normal()*14; m = mask(w,h); q = Image.new('L',(420,130),0); write(q,(20,20),t,('cav','cavb','kelly')[i%3],s,r,1.4); q = q.rotate(rot,Image.BICUBIC); m.paste(q,(int(x),int(y-50))); a = warp(m,20,2,405+k+i)
            if i%3 == 2 or dark: im = lay(im,np.roll(a,(1,1),(0,1)),(.95,.85,.70) if not dark else (.80,.62,.45),.45); im = lay(im,a,(.30,.20,.12) if not dark else (.14,.07,.04),.85)   # carved
            else: im = lay(im,a*(.6+.5*noise(w,h,8,406+i)),INK[('blue','pencil')[i%2]],.75)
        m = mask(w,h); (heart(720,130,30,3) if k%2 else ttt(700,90,26))(ImageDraw.Draw(m)); im = lay(im,warp(m,20,2,410+k),INK['blue'],.6)
        for _ in range(3): x,y = r.random()*w,r.random()*h; b = np.exp(-(((np.arange(w)-x)/(10+20*r.random()))**2)[None]-(((np.arange(h)-y)/(8+14*r.random()))**2)[:,None]); im = lay(im,(b*(.4+noise(w,h,9,411))>.5).astype(np.float32),INK['blue'],.35)
        return rgba(im)
    return f
# ---- wear decals ----
def dec(col, a): h,w = a.shape; return rgba(np.ones((h,w,3),np.float32)*np.array(col,np.float32) if np.ndim(col)==1 else col, np.clip(a,0,1))
def crack(k):
    def f():
        w,h = 640,640; r = rng(500+k); m = mask(w,h); d = ImageDraw.Draw(m)
        def go(x,y,a,l,wd):
            a0 = a
            while l > 0:
                nx,ny = x+9*math.cos(a),y+9*math.sin(a); d.line((x,y,nx,ny),fill=int(150+100*r.random()),width=max(1,int(wd))); x,y = nx,ny; a = a0+(a-a0)*.9+r.normal()*.33; l -= 9; wd *= .995
                if r.random() < .05 and wd > .8 and l > 80: go(x,y,a+r.choice([-1,1])*(.5+.6*r.random()),l*.55,wd*.6)
        go(20,60+k*200,.6-.35*k,900,3.2); a = np.asarray(m,np.float32)/255; hi = np.roll(a,(2,1),(0,1))*(1-a); e = np.clip(a+hi*.5,0,1); col = np.where((a>hi)[...,None],np.array([.16,.14,.12]),np.array([.92,.90,.86])).astype(np.float32); return dec(col,e*.85)
    return f
def leak(k):
    def f():
        a = cv2.imread(f'{RAW}/{("Leaking004","Leaking008","Leaking002")[k]}/alpha.jpg',0).astype(np.float32)/255; c = cv2.imread(f'{RAW}/{("Leaking004","Leaking008","Leaking002")[k]}/diff.jpg')[...,::-1].astype(np.float32)/255; a,c = cv2.resize(a,(512,512)),cv2.resize(c,(512,512)); xx = np.linspace(0,1,512); e = np.clip(np.minimum(xx,1-xx)*4,0,1)[None]*np.clip(np.minimum(xx*9,(1-xx)*2.2),0,1)[:,None]; e = e*e*(3-2*e); j = np.clip(.35+noise(512,512,90,519+k)*1.1,0,1); return dec(c*.5+np.array([.30,.24,.16])*.5,a*e*j*.62)
    return f
def stain(k):
    def f():
        # several damp-and-dry cycles: overlapping tide lines, each sharp outside and fading inwards
        w = h = 512; yy,xx = np.mgrid[0:h,0:w]; r = rng(520+k); A = np.zeros((h,w)); fine = noise(w,h,14,527+k)
        for q in range(4):
            cx,cy = w/2+r.normal()*42,h/2+r.normal()*42; R_ = w*(.20+.055*q+.03*r.random()); d = np.hypot(xx-cx,yy-cy)/R_+(noise(w,h,150,530+k*7+q,4)-.5)*1.0+(fine-.5)*.05; t = 1-d; edge = np.where(t>0,np.exp(-np.clip(t,0,9)/.055),np.exp(np.clip(t,-9,0)/.012)); A += edge*(.10+.17*r.random())*(.3+.9*noise(w,h,60,540+q+k))+np.clip(t*3,0,1)*.035
        m = np.hypot(xx-w/2,yy-h/2)/(w*.5); A *= np.clip((1-m)*5,0,1); return dec((.50,.38,.21),np.clip(A,0,.55))
    return f
def scuff(k):
    def f():
        w,h = 1024,200; r = rng(530+k); m = mask(w,h); d = ImageDraw.Draw(m)
        for _ in range(100): x = r.random()*w; y = h-abs(r.normal())*62; l = 8+r.exponential(34); a = r.normal()*.35; wd = int(1+r.exponential(2.2)); d.line((x,y,x+l*math.cos(a),y+l*math.sin(a)),fill=int(40+170*r.random()),width=wd)
        a = warp(m,20,3,531+k); g = np.linspace(0,1,h)[:,None]**3.2*(.35+.7*noise(w,h,70,532+k)); xx = np.linspace(0,1,w); e = np.clip(np.minimum(xx,1-xx)*9,0,1)[None]; return dec((.10,.085,.07),(a*.55*noise(w,h,4,533+k)*1.5+g*.55)*e)
    return f
def grime(): w=h=400; yy,xx = np.mgrid[0:h,0:w]; d = np.hypot((xx-w/2)/(w*.34),(yy-h/2)/(h*.42)); return dec((.20,.16,.12),np.exp(-d**2*2.0)*np.clip(noise(w,h,110,540,5)*1.7-.35,0,1)*(.5+.6*noise(w,h,16,541,3))*.42)
def peel(k):   # flaked paint patch exposing plaster and an older coat
    def f():
        w,h = 640,480; yy,xx = np.mgrid[0:h,0:w]; f_ = noise(w,h,90,550+k,5)+.30*noise(w,h,18,551+k,3)-.55*np.hypot((xx-w/2)/(w*.5),(yy-h/2)/(h*.5))**1.6; a = np.clip((f_-.42)*26,0,1); b = np.clip((f_-.50)*26,0,1); old = np.array(((.42,.55,.50),(.55,.42,.32),(.36,.46,.60))[k]); pl = np.array([.70,.66,.58])*(.72+.5*noise(w,h,14,552+k,3))[...,None]; c = old*(1-b[...,None])+pl*b[...,None]; gy = np.roll(a,3,0)-a; c = c*(1-np.clip(-gy,0,1)[...,None]*.0)*(1-.62*np.clip(np.roll(1-a,(4,2),(0,1))*a,0,1))[...,None]; rim = np.clip(cv2.dilate(a,np.ones((5,5)))-a,0,1); c = np.where(rim[...,None]>.4,.90,c); return dec(c.astype(np.float32),np.maximum(a,rim*.55))
    return f
def prints():   # wet boot prints from melted snow
    w,h = 512,1024; al = np.zeros((h,w),np.float32); r = rng(560)
    for i in range(7):
        x,y,a = 170+170*(i%2)+r.normal()*14,h-90-i*130+r.normal()*10,r.normal()*7+(6 if i%2 else -6); m = Image.new('L',(120,240),0); d = ImageDraw.Draw(m); d.ellipse((22,8,98,140),fill=255); d.rounded_rectangle((32,150,88,228),24,fill=255); [d.line((14,yy,106,yy+9),fill=70,width=6) for yy in range(20,226,17)]; q = np.asarray(m.rotate(a,Image.BICUBIC),np.float32)/255; y0,x0 = int(y-120),int(x-60); y1 = max(0,y0); y2 = min(h,y0+240); al[y1:y2,x0:x0+120] = np.maximum(al[y1:y2,x0:x0+120],q[y1-y0:y2-y0]*(.35+.5*(1-i/8)))
    return dec((.10,.085,.07),cv2.GaussianBlur(warp(Image.fromarray((al*255).astype(np.uint8)),30,3,561),(0,0),1.6)*(.4+.8*noise(w,h,26,562)))
def puddle(): w=h=512; yy,xx = np.mgrid[0:h,0:w]; f_ = noise(w,h,130,570,4)-.42*np.hypot((xx-w/2)/(w*.5),(yy-h/2)/(h*.5))**2; a = np.clip((f_-.28)*9,0,1); return dec((.09,.08,.07),a*.42+np.clip(cv2.dilate(a,np.ones((9,9)))-a,0,1)*.2)
def dust(): w,h = 512,256; return dec((.86,.87,.84),np.clip(1.5*noise(w,h,70,580,5)-.45,0,1)*np.exp(-((np.linspace(-1,1,w)[None]/.62)**4)-((np.linspace(-1,1,h)[:,None]/.55)**4))*(.4+.8*noise(w,h,3,581,2))*.8)
def gum(): w=h=256; r = rng(585); a = np.zeros((h,w),np.float32); [cv2.ellipse(a,(int(20+r.random()*216),int(20+r.random()*216)),(int(4+r.random()*7),int(3+r.random()*6)),r.random()*180,0,360,.55+.4*r.random(),-1,cv2.LINE_AA) for _ in range(13)]; return dec((.09,.085,.08),cv2.GaussianBlur(a,(0,0),.8))
def path(): w,h = 256,512; xx = np.linspace(-1,1,w)[None]; yy = np.linspace(0,1,h)[:,None]; return dec((.72,.68,.60),np.exp(-(xx/.5)**2*1.8)*np.clip(np.minimum(yy,1-yy)*7,0,1)*(.2+.9*noise(w,h,40,590,4))*.42*(.5+.6*noise(w,h,3,591,2)))
def glass():   # dusty pane: greasy corners, wipes, fingerprints
    w=h=512; r = rng(595); xx,yy = np.meshgrid(np.linspace(0,1,w),np.linspace(0,1,h)); e = np.exp(-np.minimum(xx,1-xx)*17)+np.exp(-np.minimum(yy,1-yy)*17); a = .10*noise(w,h,90,596)+.52*np.clip(e,0,1.4)*(.3+noise(w,h,30,597)); s = noise(w,h,2,598,1)>.93; a += .22*s*noise(w,h,80,599)
    for _ in range(9): cx,cy = r.random()*400+50,250+r.random()*220; m = np.exp(-(((xx*w-cx)/9)**2+((yy*h-cy)/13)**2)); a += .34*m*(.5+.5*np.sin(np.hypot((xx*w-cx)*1.2,yy*h-cy-6)*1.5))
    for y in (110,260,400): a += .07*np.exp(-((yy*h-y-26*np.sin(xx*4+y))/36)**2)*noise(w,h,6,600+y,2)
    return dec((.80,.80,.76),a*.72)
def flake(k):   # cut-paper snowflake
    def f():
        w = 360; r = rng(610+k); yy,xx = np.mgrid[0:w,0:w]; dx,dy = xx-w/2,yy-w/2; R = np.hypot(dx,dy)/(w/2); n = 6 if k%2 else 8; t = np.abs(((np.arctan2(dy,dx)*n/(2*np.pi))%1)-.5)*2; a = (R < .80+.17*np.cos(t*3.14*(1+k%2))).astype(np.float32)
        for _ in range(6): c,q,s,u = .16+.7*r.random(),r.random(),.05+.055*r.random(),.13+.16*r.random(); a[(np.abs(R-c)/s+np.abs(t-q)/u)<1] = 0
        for q in (0,1): a[(np.abs(R-(.88-.1*q))/.09+np.abs(t-q)/.22)<1] = 0
        a = cv2.GaussianBlur(a,(0,0),1); return dec(np.ones((w,w,3),np.float32)*(.90+.08*noise(w,w,50,612+k))[...,None]*(1-.10*(np.abs(t-.5)>.47))[...,None],a)
    return f
def nail(): w,h = 512,256; r = rng(640); a = np.zeros((h,w),np.float32); c = np.zeros((h,w,3),np.float32)+.55; [cv2.rectangle(a,(int(x),int(y)),(int(x+30+40*r.random()),int(y+10+26*r.random())),.5+.3*r.random(),-1) for x,y in zip(r.random(9)*430,r.random(9)*210)]; return dec((.88,.85,.76),cv2.GaussianBlur(a,(0,0),.7)*(.3+.9*noise(w,h,12,641)))
def fir():   # artificial fir branch
    w,h = 256,512; r = rng(700); m = mask(w,h); c = np.zeros((h,w,3),np.float32)+np.array([.07,.20,.10]); d = ImageDraw.Draw(m); d.line((128,h,128,14),fill=255,width=5)
    def nd(x,y,a,l): d.line((x,y,x+l*math.cos(a),y+l*math.sin(a)),fill=int(200+55*r.random()),width=2)
    for y in range(10,h-6,4):
        for s_ in (-1,1): nd(128,y,-1.57+s_*(.75+.25*r.random()),24+16*r.random())
    for y in range(120,h-60,74):
        for s_ in (-1,1):
            L_ = 64+34*(y/h); a = -1.57+s_*.85; [ (d.line((128,y,128+L_*math.cos(a),y+L_*math.sin(a)),fill=255,width=3)) for _ in (0,)]
            for q in np.linspace(.12,1,24): [nd(128+q*L_*math.cos(a),y+q*L_*math.sin(a),a+t*(.7+.2*r.random()),13+8*r.random()) for t in (-1,1)]
    return dec(c*(.6+.9*noise(w,h,9,701))[...,None],np.asarray(m,np.float32)/255)
def twig():   # spray of bare birch twigs; it thins out before the card's edge so that no card ever shows its outline
    w = h = 1024; r = rng(710); m = mask(w,h); d = ImageDraw.Draw(m)
    def go(x,y,a,l,wd):
        for _ in range(int(l/14)):
            nx,ny = x+14*math.cos(a),y+14*math.sin(a); q = math.hypot((nx-512)/470,(ny-560)/500)
            if q>1 or (q>.72 and r.random()<(q-.72)*.9): return
            d.line((x,y,nx,ny),fill=int(255*min(1,(1.04-q)*3.2)) if q>.7 else 255,width=max(2,int(wd))); x,y = nx,ny; a += r.normal()*.09+.012*math.cos(a); wd *= .955
            if r.random()<.15 and l>60: go(x,y,a+r.choice([-1,1])*(.30+.45*r.random()),l*(.42+.25*r.random()),wd*.55)
    [go(512+q*10,1020,-1.57+q*.30,900,9) for q in (-1.4,-.5,.4,1.3)]; return dec((.13,.10,.09),cv2.resize(np.asarray(m,np.float32)/255,(512,512),interpolation=cv2.INTER_AREA))
def net():
    w = 384; yy,xx = np.mgrid[0:w,0:w].astype(np.float32); wb = (noise(w,w,90,720)-.5)*14; a = np.maximum(np.clip(2.2-np.abs(((xx+yy+wb)%48)-24)*.9,0,1),np.clip(2.2-np.abs(((xx-yy+wb)%48)-24)*.9,0,1)); return dec((.78,.76,.70),a)
def grille(): w = 256; yy,xx = np.mgrid[0:w,0:w]; return dec((.40,.41,.40),np.maximum(np.clip(2.6-np.abs((xx%32)-16),0,1),np.clip(2.6-np.abs((yy%32)-16),0,1)))
def tinsel(): 
    w,h = 128,512; r = rng(730); m = mask(w,h); d = ImageDraw.Draw(m); [d.line((64,y,64+(8+46*r.random())*r.choice([-1,1]),y+18*r.normal()),fill=int(150+105*r.random()),width=2) for y in np.arange(4,h-4,.7)]; return dec(np.array([.86,.88,.92])*(.35+1.1*noise(w,h,4,731,2))[...,None].astype(np.float32),np.asarray(m,np.float32)/255)
ART = dict(fir=fir,twig=twig,net=net,grille=grille,tinsel=tinsel,graf1=g_wall1,graf2=g_wall2,graf3=g_wall3,graf4=g_wall4,graf5=g_wall5,grafdoor=g_door,**{f'grafs{k}':g_small(k) for k in range(3)},**{f'desk{k}':desk(k) for k in range(4)},**{f'crack{k}':crack(k) for k in range(2)},**{f'leak{k}':leak(k) for k in range(3)},**{f'stain{k}':stain(k) for k in range(2)},**{f'scuff{k}':scuff(k) for k in range(2)},grime=grime,**{f'peel{k}':peel(k) for k in range(3)},prints=prints,puddle=puddle,chalkdust=dust,gum=gum,path=path,glass=glass,**{f'flake{k}':flake(k) for k in range(4)},tape=nail)
