from kit import *
from boards import chem
import math
BL = (.10,.14,.52)
def ruled(w, h, seed, kind='line', step=17, tilt=.0):
    im = paper(w,h,(.94,.94,.90),seed,.35); c = (.55,.66,.86); g = np.zeros((h,w),np.float32)
    if kind == 'line': g[18::step] = .75
    else: g[::step] = .6; g[:,::step] = .6
    im = lay(im,g,c); x = w-46; im[:,x:x+2] = im[:,x:x+2]*.3+np.array([.85,.35,.38])*.7; return im
def spread(L, R):   # two notebook pages with a gutter shadow and staples
    im = np.hstack([L,R]); h,w = im.shape[:2]; x = np.abs(np.arange(w)-w/2); im = im*(1-.42*np.exp(-x/9)-.10*np.exp(-x/60))[None,:,None]
    for y in (int(h*.25),int(h*.72)): cv2.line(im,(w//2,y),(w//2,y+16),(.6,.6,.62),2)
    return im
def script(im, L, seed, x0=14, step=17, f='bad', s=20, col=BL, y0=1, every=1, jit=.8):
    h,w = im.shape[:2]; m = mask(w,h); r = rng(seed)
    for i,t in enumerate(L):
        if t: write(m,(x0+r.normal()*1.5,y0+i*step*every-4),t,f,s,r,jit)
    return ink(im,warp(m,22,.8,seed),col,seed,.92,.35)
def red(im, items, seed):
    h,w = im.shape[:2]; m = mask(w,h); r = rng(seed)
    for t,x,y,s in items: write(m,(x,y),t,'marck' if len(t)<3 else 'cavb',s,r)
    return ink(im,np.asarray(m,np.float32)/255,(.82,.06,.08),seed)
def nb_rus():
    w,h = 300,390; A = script(ruled(w,h,1),['       22 декабря.','     Домашняя работа.','      Упражнение 268.','Наступила зима. Пушистый','снег, выпавший ночью,','укрыл землю. Мы шли','по дороге, занесённой','снегом. Ребята, игравшие','во дворе, слепили снеж-','ную бабу. На ветках,','покрытых инеем, сидели','снегири.','','     Словарная работа.','Искусный, искусственный,','ветреный, серебряный,','деревянный, стеклянный.'],2,step=17,s=19,y0=4,every=1)
    A = red(A,[('5',206,270,64),('Молодец!',150,340,26)],3); B = script(ruled(w,h,4),['       23 декабря.','     Классная работа.','Мороз и солнце; день чудес-','ный! Ещё ты дремлешь, друг','прелестный —'],5,step=17,s=19,y0=4); return rgba(spread(A,B))
def nb_math():
    w,h = 300,390; A = script(ruled(w,h,6,'sq',15),['         № 412','2x + 7 = 3x – 5','2x – 3x = –5 – 7','–x = –12','x = 12        Ответ: 12','','         № 414','(a + b)(a – b) = a – b','16y – 9 = (4y – 3)(4y + 3)','','         № 417','S = v · t = 60 · 2,5 =','= 150 (км)'],7,step=15,f='cav',s=22,every=1.8,y0=8); A = red(A,[('4',220,300,60),('пропуск!',30,340,26)],8)
    B = ruled(w,h,9,'sq',15)
    def tri(d): d.polygon((50,210,230,210,120,90),outline=255,width=2); d.line((120,90,120,210),fill=255,width=1); d.line((120,200,130,200,130,210),fill=255,width=1); [d.ellipse((60+k*26,300+j*26,78+k*26,318+j*26),outline=255,width=2) for k,j in ((0,0),(1,1),(2,2),(1,0))]; [d.line((60+k*26,300+j*26,78+k*26,318+j*26),fill=255,width=2) or d.line((78+k*26,300+j*26,60+k*26,318+j*26),fill=255,width=2) for k,j in ((2,0),(0,1),(0,2))]; d.line((82,296,82,376),fill=255); d.line((108,296,108,376),fill=255); d.line((56,322,136,322),fill=255); d.line((56,348,136,348),fill=255)
    B = draw(B,tri,(.25,.25,.3),.85,10,1.2); return rgba(spread(A,script(B,['   Геометрия','','','','','','','','S = a · h : 2'],11,step=15,f='cav',s=22,every=1.8)))
def nb_open(k):
    w,h = 300,390; r = rng(20+k); W = 'урок тема правило задача ответ дано свойства река город климат население воздух вода почва леса горы равнина север запад древний народ война реформа князь закон право земля пример сумма вывод опыт кислота металл газ масса формула'.split(); mk = lambda s: [' '.join(r.choice(W,3+int(r.random()*1.6))) if r.random()>.1 else '' for _ in range(int(14+r.random()*7))]
    c = ((.10,.14,.52),(.12,.10,.40),(.08,.08,.12),(.16,.12,.55))[k]; f = ('bad','cav','marck','cav')[k]; return rgba(spread(script(ruled(w,h,21+k),mk(0),22+k,f=f,s=19,col=c,y0=4),script(ruled(w,h,25+k),mk(1)[:int(4+r.random()*12)],26+k,f=f,s=19,col=c,y0=4)))
def diary():
    w,h = 300,390; im = [paper(w,h,(.95,.94,.89),30+k,.35) for k in (0,1)]; D = [('Понедельник',['Алгебра','Русский яз.','Физ-ра','История','Биология']),('Вторник',['Литература','Геометрия','Химия','Англ. яз.','Труд']),('Среда',['Физика','Алгебра','География','ИЗО','Русский яз.']),('Четверг',['Химия','Русский яз.','География','Информ.','Физ-ра']),('Пятница',['Алгебра','Литература','ОБЖ','Физика','История']),('Суббота',['','','','',''])]; H = ['№ 412, 414','упр. 268','форма!','§ 17','§ 21','наизусть','','§ 34 упр. 271','к/р!','']; r = rng(33)
    for i,(d,L) in enumerate(D):
        p = im[i//3]; y = 14+(i%3)*124; p = text(p,(14,y+48),'','sans',10,(0,0,0)); p = text(p,(12,y),d,'sansb',13,(.2,.3,.55)); p = draw(p,lambda q:[q.line((10,y+18+k*20,w-10,y+18+k*20),fill=255) for k in range(6)]+[q.line((x,y+18,x,y+118),fill=255) for x in (108,232,258)],(.45,.55,.75),.8); m = mask(w,h)
        for k,t in enumerate(L): write(m,(14,y+17+k*20),t,'cav',18,r,.6); (write(m,(112,y+17+k*20),H[(i*3+k)%10],'cav',18,r,.6) if t else 0)
        p = ink(p,np.asarray(m,np.float32)/255,BL,34+i); im[i//3] = red(p,[(str(r.integers(3,6)),239,y+14+20*int(r.integers(0,4)),24)] if i<4 else [],40+i)
    im[1] = red(im[1],[('Бегал на перемене!',20,270,26),('Прошу зайти в школу.',20,296,24)],44); return rgba(spread(*im))
def journal():
    w,h = 400,540; N = 'Абрамов Д.;Ахметова Л.;Белов К.;Васильева Н.;Воробьёв И.;Гаврилова А.;Денисов С.;Егорова М.;Жуков П.;Зайцев Р.;Иванова О.;Ильин В.;Кириллова Т.;Козлов А.;Лебедева Е.;Макаров Г.;Николаева Ю.;Орлов Ф.;Петров С.;Романова К.;Сидоров М.;Титова В.;Фёдоров Н.;Шевцова Д.'.split(';'); r = rng(50); A = paper(w,h,(.95,.94,.88),50,.4); A = draw(A,lambda d:[d.line((8,44+k*20,w-6,44+k*20),fill=255) for k in range(25)]+[d.line((x,24,x,524),fill=255) for x in [8,30,150]+list(range(168,396,18))],(.4,.5,.62),.8); A = text(A,(160,6),'Русский язык   ноябрь — декабрь','sans',14,(.2,.2,.3)); m = mask(w,h)
    for i,n in enumerate(N): write(m,(34,42+i*20),n,'cav',19,r,.4); A = text(A,(12,47+i*20),str(i+1),'sans',12,(.2,.2,.3)); [write(m,(172+k*18,42+i*20),c,'cav',19,r,.4) for k in range(12) for c in [str(r.choice(['5','4','3','4','5','2','н'],p=[.24,.28,.2,.08,.05,.05,.1])) if r.random()<.33 else ''] if c]
    A = ink(A,np.asarray(m,np.float32)/255,(.12,.12,.45),51); B = paper(w,h,(.95,.94,.88),52,.4); B = draw(B,lambda d:[d.line((8,44+k*20,w-10,44+k*20),fill=255) for k in range(25)]+[d.line((x,24,x,524),fill=255) for x in (8,60,270,390)],(.4,.5,.62),.8); B = text(B,(66,8),'Содержание урока','sans',13,(.2,.2,.3)); B = text(B,(276,8),'Задано на дом','sans',13,(.2,.2,.3)); m = mask(w,h)
    for i,(d,a,b) in enumerate((('6.12','Причастие как часть речи','§ 28, упр. 231'),('8.12','Склонение причастий','§ 29, упр. 238'),('10.12','Причастный оборот','§ 30, упр. 244'),('13.12','Причастный оборот','упр. 249'),('15.12','Диктант','повторить'),('17.12','Работа над ошибками','—'),('20.12','Описание внешности','сочинение'),('22.12','Действит. причастия','§ 33, упр. 268'),('23.12','','§ 34, упр. 271'))): write(m,(12,42+i*40),d,'cav',19,r,.4); write(m,(64,42+i*40),a,'cav',19,r,.4); write(m,(274,42+i*40),b,'cav',19,r,.4)
    return rgba(spread(A,ink(B,np.asarray(m,np.float32)/255,(.12,.12,.45),53)))
PUSH = 'У лукоморья дуб зелёный; Златая цепь на дубе том: И днём и ночью кот учёный Всё ходит по цепи кругом; Идёт направо — песнь заводит, Налево — сказку говорит. Там чудеса: там леший бродит, Русалка на ветвях сидит; Там на неведомых дорожках Следы невиданных зверей; Избушка там на курьих ножках Стоит без окон, без дверей; Там лес и дол видений полны; Там о заре прихлынут волны На брег песчаный и пустой, И тридцать витязей прекрасных Чредой из вод выходят ясных, И с ними дядька их морской; '
GOG = 'Чуден Днепр при тихой погоде, когда вольно и плавно мчит сквозь леса и горы полные воды свои. Ни зашелохнет; ни прогремит. Глядишь, и не знаешь, идёт или не идёт его величавая ширина, и чудится, будто весь вылит он из стекла, и будто голубая зеркальная дорога, без меры в ширину, без конца в длину, реет и вьётся по зелёному миру. Любо тогда и жаркому солнцу оглядеться с вышины и погрузить лучи в холод стеклянных вод. '
def book(k):
    w,h = 300,410; T = (PUSH*3,GOG*4,GOG*4)[k]; P = []
    for q in (0,1):
        p = paper(w,h,(.93,.90,.81),60+k*2+q,.6); y = 34; p = text(p,(w/2,18),('А. С. ПУШКИН','Н. В. ГОГОЛЬ','§ 34. Повторение')[k],'serif',12,(.2,.18,.15),'mm'); i = 0
        for l in wrap(T[q*90:],'serif',15,w-60):
            if k == 2 and q == 0 and 120 < y < 250: y = 250
            if y > h-44: break
            p = text(p,(30,y),l,'serif',15,(.13,.12,.11)); y += 20
        if k == 2 and q == 0: p = draw(p,lambda d:(d.rectangle((40,125,w-40,240),outline=255,width=2),d.line((50,220,110,160,150,190,200,140,250,215),fill=255,width=2)),(.2,.3,.4))
        p = text(p,(w/2,h-22),str(112+q+k*30),'serif',13,(.2,.18,.15),'mm'); P.append(p)
    return rgba(spread(*P))
def cover(t, sub, bg, fg, seed, deco, cls='7', w=240, h=320):
    def f():
        im = np.ones((h,w,3),np.float32)*np.array(bg,np.float32)*(.93+.12*noise(w,h,90,seed))[...,None]; r = rng(seed)
        if deco == 'geo': im = draw(im,lambda d:[d.polygon([(int(r.random()*w),int(120+r.random()*150)) for _ in range(3)],outline=255,width=2) for _ in range(7)],fg,.5)
        elif deco == 'globe': im = draw(im,lambda d:[d.ellipse((60+q,140,180-q,260),outline=255,width=2) for q in (0,20,42,58)]+[d.line((60,200,180,200),fill=255,width=2)],fg,.7)
        elif deco == 'atom': im = lay(im,sum(np.asarray((lambda m:(ImageDraw.Draw(m).ellipse((50,175,190,225),outline=255,width=3),m.rotate(a,center=(120,200)))[1])(mask(w,h)),np.float32)/255 for a in (0,60,120)),fg,.75)
        elif deco == 'band': im[150:250] = lay(im[150:250],np.ones((100,w)),fg,.35)
        elif deco == 'orn': im = draw(im,lambda d:(d.rectangle((14,14,w-14,h-14),outline=255,width=3),d.rectangle((22,22,w-22,h-22),outline=255,width=1)),fg,.8)
        L = t.split('\n'); ff = 'sansb' if deco!='orn' else 'serifb'; s = min(38,min(38*(w-52)/tw(l,ff,38) for l in L))
        for i,l in enumerate(L): im = text(im,(w/2,58+i*s*1.05),l,'sansb' if deco!='orn' else 'serifb',s,fg,'mm')
        im = text(im,(w/2,h-58),cls,'oswb',64,fg,'mm') if cls else im; im = text(im,(w/2,h-18),sub,'sans',min(13,13*(w-24)/tw(sub,'sans',13)),fg,'mm'); sc = noise(w,h,3,seed+1,2)>.72; im = lay(im,cv2.GaussianBlur(sc.astype(np.float32),(0,0),.6)*(noise(w,h,60,seed+2)>.5),(.9,.88,.84),.35); e = np.zeros((h,w),np.float32); e[:3] = e[-3:] = 1; e[:,-3:] = 1; e[-14:,-14:] = .7; return rgba(lay(im,cv2.GaussianBlur(e,(0,0),1.3)*noise(w,h,9,seed+3)*1.3,(.86,.83,.76)))
    return f
def tetr(name, subj, bg, seed):
    def f():
        w,h = 240,300; im = np.ones((h,w,3),np.float32)*np.array(bg,np.float32)*(.93+.1*noise(w,h,70,seed))[...,None]*(1-.05*noise(w,h,2,seed+1,1))[...,None]; ik = (.12,.16,.2); im = text(im,(w/2,74),'ТЕТРАДЬ','serifb',30,ik,'mm'); m = mask(w,h); r = rng(seed)
        for i,(a,b) in enumerate((('для',subj),('учени','цы 7 «А» класса'),('школы','№ 17'),('',name))): im = text(im,(26,128+i*30),a,'serif',15,ik); im = draw(im,lambda d:d.line((26+tw(a,'serif',15),146+i*30,w-24,146+i*30),fill=255),ik,.6); write(m,(34+tw(a,'serif',15),118+i*30),b,'bad',22,r,.6)
        return rgba(ink(im,np.asarray(m,np.float32)/255,BL,seed))
    return f
def test():
    w,h = 300,400; im = script(ruled(w,h,90),['Контрольная работа','Ученика 7 «А» Жукова П.','       I вариант','1. Арктическая пустыня,','тундра, лесотундра, тайга,','смешаные леса, степь.','2. В тундре холодно. Зима','длиная, лето короткое.','3. Медведь, волк, белка.','4. Обь — большая река.'],91,step=17,every=1.6,s=20,f='cav',y0=8); im = red(im,[('3',214,300,78),('см.',30,330,30)],92); return rgba(draw(im,lambda d:(d.line((28,176,92,174),fill=255,width=3),d.line((14,230,64,229),fill=255,width=3)),(.82,.06,.08),.9))
def note_pass(): 
    w,h = 200,130; im = draw(ruled(w,h,95,'sq',12),lambda d:(d.rectangle((14,62,26,74),outline=255,width=2),d.rectangle((78,62,90,74),outline=255,width=2),d.line((15,66,20,73,31,55),fill=255,width=2)),BL); return rgba(script(im,['Ленка, пойдёшь на','дискотеку?','   да      нет','         Серёга'],96,f='cavb',s=24,step=24,x0=14,y0=10))
def screen(k):
    w,h = 480,360; im = np.zeros((h,w,3),np.float32)
    if k == 0:   # text-mode Pascal IDE
        im[:] = (.0,.0,.62); im[:18] = (.72,.72,.72); im[-18:] = (.72,.72,.72); im = text(im,(8,2),' File  Edit  Search  Run  Compile  Debug  Help','mono',14,(.05,.05,.05)); im = text(im,(8,h-17),' F1 Help  F2 Save  F3 Open  Alt+F9 Compile','mono',14,(.05,.05,.05)); im = draw(im,lambda d:(d.rectangle((4,24,w-5,h-24),outline=255,width=1),d.rectangle((7,27,w-8,h-27),outline=255,width=1)),(.9,.9,.9)); im[20:34,180:300] = (0,0,.62); im = text(im,(240,27),' SUMMA.PAS ','mono',14,(.95,.95,.95),'mm')
        for i,l in enumerate(('program Summa;','uses Crt;','var i, s: integer;','begin','  ClrScr; s := 0;','  for i := 1 to 10 do','    s := s + i;',"  WriteLn('Summa = ', s);",'  ReadLn;','end.')): im = text(im,(16,40+i*18),l,'mono',15,(1,1,.35) if i not in (0,1,2,3,9) else (.97,.97,.97))
        im[40+6*18+15:40+6*18+18,132:141] = 1
    elif k == 1:   # two-pane file manager
        im[:] = (0,.0,.55); im = draw(im,lambda d:[d.rectangle((3+x,4,x+w//2-3,h-44),outline=255,width=1) for x in (0,w//2)],(.3,.95,.95)); r = rng(5)
        for x in (0,w//2): [im.__setitem__(slice(None),text(im,(x+10,14+i*17),n,'mono',13,(.45,1,1))) for i,n in enumerate(('..','DOCS','GAMES','PASCAL','TEMP','UROK_1','UROK_2','WINDOWS','autoexec bat','config   sys','command  com','kontr_9a txt','lab1     pas','lab2     pas','otvety   txt','readme   txt'))]
        im[14+6*17:14+7*17,6:w//2-6] = lay(im[14+6*17:14+7*17,6:w//2-6],np.ones((17,w//2-12)),(0,.65,.65),.7); im[-40:] = 0; im = text(im,(6,h-38),'C:\\UROK_2>_','mono',14,(.85,.85,.85)); im = text(im,(6,h-18),'1Помощь 2Меню 3Чтение 4Правка 5Копия 6Нов.имя 8Удал','mono',13,(.6,.95,.95))
    elif k == 2:   # grey desktop with a document window
        im[:] = (0,.40,.42); im[-22:] = (.75,.75,.75); im = text(im,(8,h-19),'Пуск','sansb',14,(0,0,0)); im = text(im,(w-44,h-19),'10:52','sans',13,(0,0,0)); im[28:300,60:440] = (.75,.75,.75); im[31:49,63:437] = (0,0,.5); im = text(im,(68,32),'Реферат_готовый.doc','sansb',13,(1,1,1)); im[70:296,64:436] = 1; im = text(im,(250,96),'РЕФЕРАТ','serifb',24,(0,0,0),'mm'); im = text(im,(250,124),'на тему: «Вирусы и антивирусы»','serif',17,(0,0,0),'mm')
        for i in range(7): im = text(im,(82,150+i*19),'Компьютерный вирус — это программа, способная'[:46-i*3],'serif',14,(.1,.1,.1))
        for i,t in enumerate(('Мои док.','Корзина','Игры')): im[24+i*70:52+i*70,14:42] = ((.9,.8,.3),(.8,.85,.8),(.5,.6,.9))[i]; im = text(im,(28,62+i*70),t,'sans',11,(1,1,1),'mm')
    else:   # star field screensaver
        r = rng(8); a = r.random((160,2)); 
        for x,y in a: b = r.random(); cv2.circle(im,(int(x*w),int(y*h)),int(1+b*1.6),(b,b,b),-1)
    im *= (1-.16*((np.arange(h)%3)==0))[:,None,None]; return rgba(cv2.GaussianBlur(im,(0,0),.45))
def register():
    w,h = 420,560; im = paper(w,h,(.93,.91,.83),98,.6); im = text(im,(w/2,24),'ЖУРНАЛ УЧЁТА ПОСЕТИТЕЛЕЙ','sansb',18,(.15,.15,.2),'mm'); im = draw(im,lambda d:[d.line((10,48+k*24,w-10,48+k*24),fill=255) for k in range(21)]+[d.line((x,48,x,528),fill=255) for x in (10,70,210,330,w-10)],(.35,.4,.5),.8); m = mask(w,h); r = rng(99)
    for i,(a,b,c,d) in enumerate((('8.05','Смирнова И. А.','к кл. рук. 5 «А»','8.40'),('8.20','Кузнецов','к директору','9.10'),('9.00','СЭС, Панова','столовая','10.15'),('9.35','Ткачук О. В.','в 2 «А»','9.50'),('10.10','электрик','щитовая',''),('10.25','Белова Р. М.','в учительскую',''))): [write(m,(x,46+i*24),t,'cav',21,r,.5) for t,x in ((a,16),(b,74),(c,214),(d,336))]
    return rgba(ink(im,np.asarray(m,np.float32)/255,(.1,.12,.45),100))
ART = dict(nb_rus=nb_rus,nb_math=nb_math,**{f'nb_open{k}':(lambda k=k:nb_open(k)) for k in range(4)},diary=diary,journal=journal,**{f'book{k}':(lambda k=k:book(k)) for k in range(3)},test=test,passnote=note_pass,register=register,**{f'screen{k}':(lambda k=k:screen(k)) for k in range(4)},
 cov_rus=cover('РУССКИЙ\nЯЗЫК','Учебник для 7 класса',(.16,.36,.56),(.96,.94,.85),1,'band'),cov_alg=cover('АЛГЕБРА','Учебник',(.62,.14,.16),(.97,.93,.80),2,'geo'),cov_geo=cover('ГЕОГРАФИЯ\nРОССИИ','Природа',(.16,.45,.30),(.96,.95,.82),3,'globe','8'),cov_chem=cover('ХИМИЯ','Неорганическая химия',(.82,.62,.18),(.20,.12,.10),4,'atom','8'),cov_lit=cover('ЛИТЕРАТУРА','Хрестоматия. Часть 1',(.44,.24,.16),(.95,.86,.62),5,'orn'),cov_inf=cover('ИНФОРМАТИКА','Базовый курс',(.30,.34,.62),(.95,.95,.98),6,'geo','9'),cov_push=cover('А. С. ПУШКИН','Избранное',(.12,.24,.20),(.90,.78,.45),7,'orn',''),cov_prim=cover('РОДНАЯ\nРЕЧЬ','Книга для чтения',(.88,.45,.18),(.99,.97,.88),8,'band','2'),cov_diary=cover('ДНЕВНИК','школьный',(.12,.16,.42),(.92,.88,.70),9,'orn',''),cov_journal=cover('КЛАССНЫЙ\nЖУРНАЛ','2004 / 2005 учебный год',(.34,.10,.12),(.92,.84,.60),10,'orn','7 «А»',w=260,h=340),
 tetr0=tetr('Ахметовой Лены','работ по русскому',(.62,.78,.62),20),tetr1=tetr('Петрова С.','работ по алгебре',(.62,.76,.66),21),tetr2=tetr('Ивановой Оли','работ по химии',(.55,.68,.82),22),tetr3=tetr('Жукова Паши','контр. работ',(.66,.80,.64),23))
