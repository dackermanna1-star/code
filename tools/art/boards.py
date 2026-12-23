from kit import *
import math
def chem(m, xy, s, size, r, f='cavb'):
    """Handwritten formula with subscripts; '_' starts/ends a subscript, ^ and v draw gas/precipitate arrows."""
    x, y = xy; sub = False
    for ch in s:
        if ch == '_': sub = not sub; continue
        d = ImageDraw.Draw(m)
        if ch in '^v~':
            yt, yb = y+size*.35, y+size*.95
            if ch == '~': x += size*.25; continue
            d.line((x+size*.15,yt,x+size*.15,yb),fill=230,width=max(2,int(size*.06))); t = yt if ch=='^' else yb; k = size*.14*(1 if ch=='^' else -1)
            d.line((x+size*.15-abs(k)*.7,t+k,x+size*.15,t,x+size*.15+abs(k)*.7,t+k),fill=230,width=max(2,int(size*.06))); x += size*.36; continue
        fs = size*(.62 if sub else 1)*(1+.03*r.normal()); fo = font(f,fs); d.text((x,y+(size*.5 if sub else 0)+size*.02*r.normal()),ch,font=fo,fill=int(235+20*r.random())); x += fo.getlength(ch)*(1.02 if ch!=' ' else .9)
    return x
def lines(m, x, y, step, size, L, r, f='marck', jit=1.):
    for i,t in enumerate(L): write(m,(x+r.normal()*size*.12,y+i*step),t,f,size,r,jit)
def wavy(d, x0, x1, y, a=4, p=11, w=3): d.line([(x,y+a*math.sin(x/p*2)) for x in np.arange(x0,x1,2)],fill=225,width=w)
def b_rus_c():
    w,h = 1024,632; r = rng(1); im = board(w,h,1,ghosts=[('Сложное предложение','marck',64,120,300),('§ 33 упр. 264','marck',60,500,420),('деепричастный оборот','marck',52,80,90)]); m = mask(w,h)
    write(m,(190,22),'Двадцать третье декабря.','marck',58,r); write(m,(300,92),'Классная работа.','marck',58,r)
    lines(m,70,188,66,54,['Мороз и солнце; день чудесный!','Ещё ты дремлешь, друг прелестный —','Пора, красавица, проснись:','Открой сомкнуты негой взоры','Навстречу северной Авроры,','Звездою севера явись!'],r)
    d = ImageDraw.Draw(m); d.line((85,252,205,250),fill=235,width=3); d.line((268,252,410,250),fill=235,width=3); wavy(d,560,775,254); d.line((690,300,800,232),fill=0)
    d.arc((70,168,210,204),190,350,fill=230,width=3); im = chalk(im, warp(m,46,2.2,2), seed=3)
    m = mask(w,h); write(m,(610,560),'А. С. Пушкин, 1829','marck',40,r); d = ImageDraw.Draw(m); d.line((70,320,640,317),fill=0); wavy(d,75,330,520,3,9,3); im = chalk(im, warp(m,40,2,5),(.93,.84,.45),seed=6); return rgba(im)
def b_rus_l():
    w,h = 512,632; r = rng(4); im = board(w,h,7,ghosts=[('сущ. + прил.','marck',60,60,340)]); m = mask(w,h)
    lines(m,44,40,60,46,['Дежурные:','Петров С.','Ахметова Л.'],r); ImageDraw.Draw(m).line((44,96,222,94),fill=230,width=3)
    lines(m,40,300,58,46,['Домашнее задание:','§ 34, упр. 271','(письменно),','стих. наизусть'],r); ImageDraw.Draw(m).line((40,358,400,354),fill=230,width=3); ImageDraw.Draw(m).line((28,270,480,266),fill=190,width=2); return rgba(chalk(im,warp(m,46,2.2,8),seed=9))
def b_rus_r():
    w,h = 512,632; r = rng(5); im = board(w,h,11,ghosts=[('аккомпанемент','marck',50,40,450),('винегрет','marck',50,60,520)],haze=.16); m = mask(w,h)
    write(m,(60,30),'Словарные слова','marck',46,r); lines(m,56,110,60,48,['иней, метель,','аккуратный,','искусство,','вокзал, пейзаж,','прекрасный,','расстояние'],r); d = ImageDraw.Draw(m); d.line((62,86,400,83),fill=230,width=3); im = chalk(im,warp(m,46,2.2,12),seed=13)
    m = mask(w,h); d = ImageDraw.Draw(m)
    for x,y in ((108,168),(160,228),(192,288),(94,348),(262,408)): d.line((x,y,x+24,y-1),fill=240,width=4)
    return rgba(chalk(im,np.asarray(m,np.float32)/255,(.92,.55,.5),seed=15))
def b_chem_c():
    w,h = 1024,632; r = rng(21); im = board(w,h,21,ghosts=[('CuSO + 2NaOH','cavb',70,160,260),('Валентность','marck',70,420,90)]); m = mask(w,h)
    write(m,(60,18),'23.12.04','cavb',50,r); write(m,(262,20),'Тема: Кислоты и их свойства','marck',56,r); ImageDraw.Draw(m).line((262,92,900,88),fill=230,width=3)
    for i,t in enumerate(['Zn + 2HCl = ZnCl_2_ + H_2_^','CuO + H_2_SO_4_ = CuSO_4_ + H_2_O','NaOH + HCl = NaCl + H_2_O','BaCl_2_ + H_2_SO_4_ = BaSO_4_v + 2HCl','Na_2_CO_3_ + 2HCl = 2NaCl + H_2_O + CO_2_^']): chem(m,(70+r.normal()*8,112+i*76),t,62,r)
    write(m,(70,520),'Лакмус в кислоте — красный!','marck',52,r); im = chalk(im,warp(m,50,2.2,22),seed=23)
    m = mask(w,h); d = ImageDraw.Draw(m); d.rounded_rectangle((52,186,745,262),20,outline=235,width=4); d.line((70,586,640,582),fill=230,width=4); return rgba(chalk(im,warp(m,60,4,24),(.92,.55,.5),seed=25))
def b_chem_l():
    w,h = 512,632; r = rng(26); im = board(w,h,27); m = mask(w,h); write(m,(40,20),'Дано:','marck',46,r); chem(m,(40,80),'m(Zn) = 13 г',44,r); chem(m,(40,140),'V(H_2_) — ?',44,r); d = ImageDraw.Draw(m); d.line((262,24,258,200),fill=225,width=3); d.line((36,134,258,131),fill=225,width=3)
    write(m,(290,20),'Решение:','marck',44,r); chem(m,(286,84),'n = m : M',42,r); chem(m,(286,142),'n = 13 : 65 =',42,r); chem(m,(40,220),'= 0,2 моль',44,r); chem(m,(40,290),'n(H_2_) = n(Zn) = 0,2 моль',42,r); chem(m,(40,356),'V = 0,2 · 22,4 = 4,48 л',44,r); write(m,(40,440),'Ответ: 4,48 л','marck',48,r); d.line((40,500,320,497),fill=230,width=3); return rgba(chalk(im,warp(m,46,2.2,28),seed=29))
def b_chem_r():
    w,h = 512,632; r = rng(30); im = board(w,h,31,haze=.17,ghosts=[('Al + O','cavb',90,80,120),('H — O — H','cavb',70,120,430)]); m = mask(w,h); d = ImageDraw.Draw(m)
    write(m,(40,24),'Прибор для','marck',44,r); write(m,(40,72),'получения газа','marck',44,r)
    d.line((120,180,120,340),fill=230,width=4); d.line((170,180,170,340),fill=230,width=4); d.arc((120,315,170,365),0,180,fill=230,width=4); d.rectangle((114,165,176,186),outline=230,width=4); d.line((145,165,145,140,330,140,330,300),fill=230,width=4); d.rectangle((270,250,430,390),outline=230,width=4); d.line((270,290,430,290),fill=200,width=2)
    d.line((124,290,166,290),fill=200,width=2); write(m,(50,390),'кислота','marck',36,r); write(m,(290,400),'вода','marck',36,r); write(m,(40,500),'Д/з: § 21, № 3, 5','marck',48,r)
    for k in range(9): x,y = 320+14*r.normal(),350-10*k*r.random()*2; d.ellipse((x-4,y-4,x+4,y+4),outline=220,width=2)
    return rgba(chalk(im,warp(m,46,3,32),seed=33))
def b_geo_c():
    w,h = 1024,632; r = rng(41); im = board(w,h,41,ghosts=[('Западная Сибирь','marck',74,180,300)]); m = mask(w,h); write(m,(230,20),'Контрольная работа','marck',62,r); write(m,(170,90),'«Природные зоны России»','marck',56,r); d = ImageDraw.Draw(m); d.line((512,176,508,600),fill=220,width=3)
    write(m,(150,166),'I вариант','marck',50,r); write(m,(660,166),'II вариант','marck',50,r)
    lines(m,40,238,60,40,['1. Перечислите','природные зоны.','2. Климат тундры.','3. Животный мир','тайги.','4. Река Обь.'],r); lines(m,545,238,60,40,['1. Почвы степи.','2. Климат тайги.','3. Растения тундры.','4. Почему вечная','мерзлота мешает','строить? Река Лена.'],r); return rgba(chalk(im,warp(m,46,2.2,42),seed=43))
def b_geo_l():
    w,h = 512,632; r = rng(44); im = board(w,h,45); m = mask(w,h); d = ImageDraw.Draw(m); write(m,(50,20),'Климатограмма','marck',46,r); d.line((70,110,70,440,460,440),fill=230,width=4); T = [-18,-16,-8,2,10,16,18,16,10,2,-8,-15]
    pts = [(90+i*32,330-t*7) for i,t in enumerate(T)]; d.line(pts,fill=235,width=4)
    for i,v in enumerate([20,15,18,25,40,60,72,66,50,38,30,24]): d.rectangle((80+i*32,440-v*1.7,102+i*32,440),outline=190,width=2)
    d.line((70,330,460,330),fill=150,width=2); write(m,(74,455),'я ф м а м и и а с о н д','cav',34,r,jit=.4); write(m,(60,530),'г. Якутск','marck',46,r); return rgba(chalk(im,warp(m,46,3,46),seed=47))
def b_geo_r():
    w,h = 512,632; r = rng(48); im = board(w,h,49,haze=.2,ghosts=[('Урал','marck',90,140,180),('Волга, Кама, Ока','marck',56,40,330)]); m = mask(w,h); lines(m,46,440,62,50,['Осталось 20 мин!'],r); write(m,(40,520),'Подписать листочки','marck',44,r); ImageDraw.Draw(m).line((50,508,380,503),fill=235,width=4); return rgba(chalk(im,warp(m,46,3,50),seed=51))
def b_prim_g():   # lined board for penmanship
    w,h = 768,512; r = rng(61); im = board(w,h,61,col=(.09,.22,.15)); g = mask(w,h); d = ImageDraw.Draw(g)
    for y in range(40,h,72): d.line((0,y,w,y),fill=150,width=2); d.line((0,y+34,w,y+34),fill=150,width=2)
    for x in range(-260,w,90): d.line((x+220,0,x,h),fill=70,width=1)
    im = lay(im,np.asarray(g,np.float32)/255,(.75,.82,.75),.55); m = mask(w,h)
    for i,t in enumerate(['23 декабря.','Классная работа.','Ш ш ш  Щ щ щ  ши жи','Шла зима. Шёл снег.','Хороши наши ёлки!','Саша лепит шар.']): write(m,(40,18+i*72),t,'marck',56,r,.7)
    return rgba(chalk(im,warp(m,46,1.6,62),seed=63))
def b_prim_w():   # white magnetic board with marker
    w,h = 1024,512; r = rng(65); im = np.ones((h,w,3),np.float32)*np.array([.90,.91,.91])*(.96+.05*noise(w,h,200,65))[...,None]
    for t,x,y,c in (('10 – 4 = 6',620,330,(.2,.3,.7)),('Молодцы!',90,380,(.7,.2,.2))):
        g = mask(w,h); write(g,(x,y),t,'cavb',80,r); im = lay(im,cv2.GaussianBlur(np.asarray(g,np.float32)/255,(0,0),6),c,.12)
    for c,L in (((.10,.18,.62),[('Устный счёт',330,24,72,'cavb'),('7 + 5 = 12',70,130,74,'cavb'),('14 – 6 = 8',70,215,74,'cavb'),('9 + 4 = 13',70,300,74,'cavb')]),((.72,.08,.08),[('До Нового года',560,130,62,'cavb'),('9 дней!',640,196,90,'cavb')]),((.05,.42,.16),[('Не забыть сменку!',520,420,54,'cavb')])):
        m = mask(w,h)
        for t,x,y,s,f in L: write(m,(x,y),t,f,s,r)
        im = ink(im,warp(m,50,2,66),c,67,.92,.8)
    def tree(d):
        for k in range(3): d.line([(500,330+k*42),(460-k*14,378+k*44),(540+k*14,378+k*44),(500,330+k*42)],fill=255,width=5)
        d.rectangle((492,462,508,492),outline=255,width=5)
    im = draw(im,tree,(.05,.42,.16),.9,68,4); return rgba(im)
def b_inf():
    w,h = 1024,560; r = rng(71); im = np.ones((h,w,3),np.float32)*np.array([.89,.90,.905])*(.95+.06*noise(w,h,160,71))[...,None]; g = mask(w,h); write(g,(500,60),'for i := 1 to n do','cavb',70,r); im = lay(im,cv2.GaussianBlur(np.asarray(g,np.float32)/255,(0,0),4),(.2,.2,.3),.16)
    m = mask(w,h); lines(m,50,24,58,54,['Тема: Циклы в Паскале','1 байт = 8 бит','1 Кбайт = 1024 байт'],r,'cavb'); im = ink(im,warp(m,50,2,72),(.08,.10,.14),73,.9,.8)
    m = mask(w,h); lines(m,60,232,52,50,['program Summa;','var i, s: integer;','begin','  s := 0;','  for i := 1 to 10 do'],r,'cavb'); im = ink(im,warp(m,50,2,74),(.10,.18,.62),75,.9,.8)
    def flow(d):
        d.ellipse((680,40,840,100),outline=255,width=4); d.line((760,100,760,140),fill=255,width=4); d.rectangle((670,140,850,200),outline=255,width=4); d.line((760,200,760,240),fill=255,width=4); d.polygon((760,240,880,300,760,360,640,300),outline=255,width=4); d.line((760,360,760,410),fill=255,width=4); d.ellipse((680,410,840,470),outline=255,width=4); d.line((880,300,940,300,940,120,760,120),fill=255,width=4)
    im = draw(im,flow,(.72,.08,.08),.9,76,4); m = mask(w,h); write(m,(705,44),'начало','cavb',40,r); write(m,(700,146),'s := 0','cavb',42,r); write(m,(702,274),'i <= 10','cavb',40,r); write(m,(715,415),'конец','cavb',40,r); return rgba(ink(im,np.asarray(m,np.float32)/255,(.72,.08,.08),77,.9,.8))
ART = {k[2:] if k.startswith('b_') else k: v for k,v in globals().items() if k.startswith('b_')}
ART = {'board_'+k: v for k,v in ART.items()}
