from kit import *
import json, math
WA = os.environ.get('ATLAS_DIR','atlas')
def base(w, h, col, seed, age=.6): return paper(w,h,col,seed,age)
def box(im,x0,y0,x1,y1,w): cv2.rectangle(im,(int(x0),int(y0)),(int(x1),int(y1)),(.2,.2,.25),w)
def framebox(im, m, col, wd=3): h,w = im.shape[:2]; return draw(im, lambda d: d.rectangle((m,m,w-m,h-m),outline=255,width=wd), col)
def para(im, x, y, w, f, s, L, col, step=1.35, num=False):
    for i,t in enumerate(L):
        for k,l in enumerate(wrap(t,f,s,w-(s*1.6 if num else 0))):
            if num and k == 0: im = text(im,(x,y),f'{i+1}.',f,s,col)
            im = text(im,(x+(s*1.6 if num else 0),y),l,f,s,col); y += int(s*step)
        y += int(s*.28)
    return im, y
# ---- maps ----
def topo(n='countries-50m'):
    t = json.load(open(f'{WA}/{n}.json')); sc,tr = t['transform']['scale'],t['transform']['translate']; arcs = []
    for a in t['arcs']: p = np.cumsum(np.array(a,np.float64),0); arcs.append(p*sc+tr)
    out = []
    for g in t['objects']['countries']['geometries']:
        if g['type'] is None: continue
        P = g['arcs'] if g['type']=='MultiPolygon' else [g['arcs']]; R = []
        for poly in P: R.append([np.vstack([arcs[i] if i>=0 else arcs[~i][::-1] for i in ring]) for ring in poly])
        out.append((g.get('id'), g['properties']['name'], R))
    return out
RU = {'Russia':('РОССИЯ',100,63,30),'China':('КИТАЙ',103,35,20),'United States of America':('США',-100,40,22),'Canada':('КАНАДА',-106,60,24),'Brazil':('БРАЗИЛИЯ',-53,-9,20),'Australia':('АВСТРАЛИЯ',134,-24,20),'India':('ИНДИЯ',79,22,15),'Argentina':('АРГЕНТИНА',-65,-35,11),'Kazakhstan':('КАЗАХСТАН',67,49,13),'Algeria':('АЛЖИР',3,28,12),'Dem. Rep. Congo':('ДР КОНГО',23,-3,10),'Sudan':('СУДАН',30,15,11),'Libya':('ЛИВИЯ',18,27,11),'Saudi Arabia':('САУД. АРАВИЯ',45,24,9),'Iran':('ИРАН',54,33,11),'Mongolia':('МОНГОЛИЯ',103,47,11),'Greenland':('ГРЕНЛАНДИЯ',-41,72,13),'Mexico':('МЕКСИКА',-103,24,11),'South Africa':('ЮАР',24,-30,11),'Egypt':('ЕГИПЕТ',30,27,10),'Peru':('ПЕРУ',-75,-9,10),'Indonesia':('ИНДОНЕЗИЯ',113,-1,11),'France':('ФРАНЦИЯ',2,47,8),'Ukraine':('УКРАИНА',31,49,8),'Turkey':('ТУРЦИЯ',35,39,8),'Spain':('ИСПАНИЯ',-4,40,7),'Sweden':('ШВЕЦИЯ',15,62,7),'Japan':('ЯПОНИЯ',139,37,8),'Antarctica':('АНТАРКТИДА',40,-80,18)}
PALC = np.array([[.93,.72,.72],[.96,.88,.62],[.74,.86,.68],[.80,.74,.88],[.95,.78,.60],[.70,.84,.84],[.88,.82,.70]])
def p_world():
    w,h = 1360,800; X = lambda lo: (lo+180)/360*(w-60)+30; Y = lambda la: 66+(1-(np.clip(la,-85,84)+85)/169)*(h-100); r = rng(3); S = 2; im = np.ones((h*S,w*S,3),np.float32)*np.array([.72,.85,.93],np.float32)
    for k,(i,n,R) in enumerate(topo()):
        c = np.array([.95,.70,.72]) if n=='Russia' else PALC[(k*5+3)%7]*(.97+.05*r.random()); c = np.array([.97,.97,.98]) if n=='Antarctica' else c
        for poly in R:
            q = [np.stack([X(a[:,0]),Y(a[:,1])],1)*S for a in poly]; q = [(a*16).astype(np.int32) for a in q]; cv2.fillPoly(im,q,[float(x) for x in c],cv2.LINE_AA,4); cv2.polylines(im,q,True,(.45,.35,.38),2,cv2.LINE_AA,4)
    im = cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA)
    im = draw(im,lambda d:[d.line((X(a),66,X(a),h-34),fill=255) for a in range(-180,181,30)]+[d.line((30,Y(a),w-30,Y(a)),fill=255) for a in range(-60,81,20)],(.35,.5,.65),.4)
    for n,(t,lo,la,s) in RU.items(): im = text(im,(X(lo),Y(la)),t,'sansb',s*1.15,(.16,.12,.16),'mm',.9)
    for t,lo,la in (('ТИХИЙ ОКЕАН',-150,5),('АТЛАНТИЧЕСКИЙ\nОКЕАН',-34,16),('ИНДИЙСКИЙ\nОКЕАН',78,-24),('СЕВЕРНЫЙ ЛЕДОВИТЫЙ ОКЕАН',20,82)): im = text(im,(X(lo),Y(la)),t,'serifi',17,(.15,.32,.55),'mm',.9)
    b = base(w,h,(.94,.92,.86),4); b[66:h-34,30:w-30] = im[66:h-34,30:w-30]; b = text(b,(w/2,34),'ПОЛИТИЧЕСКАЯ КАРТА МИРА','serifb',36,(.15,.1,.12),'mm'); b = text(b,(w-40,h-18),'Масштаб 1 : 25 000 000','sans',14,(.2,.2,.2),'rm'); b = draw(b,lambda d:d.rectangle((29,65,w-30,h-34),outline=255,width=2),(.2,.15,.2)); return rgba(wearp(b,5))
def wearp(im, seed, folds=True):
    h,w = im.shape[:2]
    if folds:
        for x in (w//4,w//2,3*w//4): im[:,x-1:x+2] = im[:,x-1:x+2]*.9+.08; im[:,x+2:x+9] *= .965
        for y in (h//2,): im[y-1:y+2] = im[y-1:y+2]*.9+.08; im[y+2:y+9] *= .965
    return fade(im*(.94+.1*noise(w,h,w/3,seed))[...,None],.09)
def p_russia():
    w,h = 1360,800; f1,f2,f0,l0 = [math.radians(a) for a in (50,68,60,100)]; n = (math.sin(f1)+math.sin(f2))/2; C = math.cos(f1)**2+2*n*math.sin(f1); r0 = math.sqrt(C-2*n*math.sin(f0))/n
    def pr(lo,la):
        lo = np.where(np.asarray(lo,float)<-20,np.asarray(lo,float)+360,lo); rr = np.sqrt(np.maximum(C-2*n*np.sin(np.radians(la)),0))/n; th = n*(np.radians(lo)-l0); return 682+rr*np.sin(th)*760, 452-(r0-rr*np.cos(th))*760
    S = 2; sea = np.array([.60,.79,.90]); im = np.ones((h*S,w*S,3),np.float32)*sea.astype(np.float32); mk = np.zeros((h*S,w*S),np.float32); oth = np.zeros_like(mk); L = []
    for i,nm,R in topo():
        if nm in ('Antarctica','United States of America','Canada'): continue
        for poly in R:
            a = poly[0]; c = a.mean(0)
            if a[:,1].max() < 28: continue
            q = [(np.stack(pr(b[:,0],b[:,1]),1)*S*16).astype(np.int32) for b in poly]; russ = nm=='Russia' and not (32<c[0]<37 and 44<c[1]<46.4); cv2.fillPoly(mk if russ else oth,q,1.,cv2.LINE_AA,4); L.append((q,russ))
    lo = np.linspace(20,190,400); la = np.linspace(38,80,200); H = np.zeros((h*S,w*S),np.float32)
    def ridge(P,wd,a):
        g = np.zeros_like(H); x,y = pr(np.array([p[0] for p in P]),np.array([p[1] for p in P])); cv2.polylines(g,[(np.stack([x,y],1)*S*16).astype(np.int32)],False,1.,wd*S,cv2.LINE_AA,4); return cv2.GaussianBlur(g,(0,0),wd*S*.55)*a
    H += ridge([(60,52),(58,56),(59,60),(60,64),(65,67)],16,.8)+ridge([(38,44),(43,43),(47,42)],14,1.3)+ridge([(83,50),(88,50),(95,51),(103,52),(112,55),(120,57)],46,.95)+ridge([(127,62),(132,68),(140,66),(150,64),(160,66),(172,67)],52,.95)+ridge([(158,52),(160,56),(162,59)],14,1.1)+ridge([(92,68),(98,69),(104,68)],40,.6)+ridge([(134,47),(138,51),(142,53)],18,.9)
    nz = noise(w*S,h*S,70,5,4); H = np.clip(H*(.55+.9*nz)+.35*(nz-.45),0,1.2)[...,None]; low = np.array([.62,.78,.52]); mid = np.array([.95,.87,.60]); hi = np.array([.78,.52,.32]); ter = np.where(H<.4,low+(mid-low)*np.clip(H/.4,0,1),mid+(hi-mid)*np.clip((H-.4)/.6,0,1)).astype(np.float32)
    im = lay(im,oth,(.93,.90,.82)); im = im*(1-mk[...,None])+ter*mk[...,None]
    for q,ru in L: cv2.polylines(im,q,True,(.62,.25,.30) if ru else (.55,.5,.5),3 if ru else 1,cv2.LINE_AA,4)
    for P in ([(33,57),(38,58),(44,56.3),(49,55.7),(49,53),(46,51.5),(45,48.7),(48,46)],[(86,52),(83,54),(80,58),(69,61),(66,64),(67,66.6),(72,67)],[(92,51),(93,56),(90,61),(87,66),(83,70)],[(108,54),(112,58),(120,60),(129,62),(127,66),(124,70),(127,72.5)],[(120,53),(127,50),(131,48),(135,48.5),(140,53)],[(104,52),(103,56),(95,58)]):
        x,y = pr(np.array([p[0] for p in P]),np.array([p[1] for p in P])); t = np.linspace(0,len(P)-1,80); x = np.interp(t,range(len(P)),x)+4*(noise(80,1,7,int(x[0]))[0]-.5); y = np.interp(t,range(len(P)),y)+9*(noise(80,1,7,int(y[0]))[0]-.5); cv2.polylines(im,[(np.stack([x,y],1)*S*16).astype(np.int32)],False,(.25,.45,.75),4,cv2.LINE_AA,4)
    im = cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA)
    for t,lo_,la_,b in (('МОСКВА',37.6,55.7,1),('Санкт-Петербург',30.3,59.9,0),('Мурманск',33,69,0),('Архангельск',40.5,64.5,0),('Нижний Новгород',44,56.3,0),('Казань',49.1,55.8,0),('Самара',50.1,53.2,0),('Волгоград',44.5,48.7,0),('Ростов-на-Дону',39.7,47.2,0),('Екатеринбург',60.6,56.8,0),('Омск',73.4,55,0),('Новосибирск',82.9,55,0),('Красноярск',92.9,56,0),('Норильск',88.2,69.3,0),('Иркутск',104.3,52.3,0),('Якутск',129.7,62,0),('Чита',113.5,52,0),('Магадан',150.8,59.6,0),('Хабаровск',135,48.5,0),('Владивосток',131.9,43.1,0),('Петропавловск-\nКамчатский',158.6,53,0),('Тюмень',65.5,57.1,0),('Воркута',64,67.5,0)):
        x,y = map(float,pr(lo_,la_)); im = draw(im,lambda d:d.ellipse((x-4,y-4,x+4,y+4),fill=255),(.75,.1,.1)); im = text(im,(x+7,y),t,'sansb' if b else 'sans',18 if b else 13,(.1,.08,.1),'lm')
    for t,lo_,la_,s in (('ЗАПАДНО-СИБИРСКАЯ\nРАВНИНА',75,60.8,14),('СРЕДНЕСИБИРСКОЕ\nПЛОСКОГОРЬЕ',105,64,14),('УРАЛЬСКИЕ ГОРЫ',57,61,11),('ВОСТОЧНО-ЕВРОПЕЙСКАЯ\nРАВНИНА',46,59.5,11)): x,y = map(float,pr(lo_,la_)); im = text(im,(x,y),t,'serifi',s,(.35,.2,.1),'mm',.85)
    for t,lo_,la_ in (('КАРСКОЕ МОРЕ',72,74.5),('МОРЕ ЛАПТЕВЫХ',122,76),('ОХОТСКОЕ МОРЕ',147,54),('БАРЕНЦЕВО МОРЕ',42,73)): x,y = map(float,pr(lo_,la_)); im = text(im,(x,y),t,'serifi',14,(.12,.3,.55),'mm')
    b = base(w,h,(.94,.92,.86),8); b[62:h-34,30:w-30] = im[62:h-34,30:w-30]; b = text(b,(w/2,32),'РОССИЙСКАЯ ФЕДЕРАЦИЯ. ФИЗИЧЕСКАЯ КАРТА','serifb',32,(.15,.1,.12),'mm'); b = draw(b,lambda d:d.rectangle((29,61,w-30,h-34),outline=255,width=2),(.2,.15,.2)); return rgba(wearp(b,9))
# ---- science tables ----
EL = '''H Водород 1,008;He Гелий 4,003;Li Литий 6,94;Be Бериллий 9,012;B Бор 10,81;C Углерод 12,011;N Азот 14,007;O Кислород 15,999;F Фтор 18,998;Ne Неон 20,18;Na Натрий 22,99;Mg Магний 24,305;Al Алюминий 26,98;Si Кремний 28,086;P Фосфор 30,974;S Сера 32,06;Cl Хлор 35,453;Ar Аргон 39,95;K Калий 39,098;Ca Кальций 40,08;Sc Скандий 44,96;Ti Титан 47,87;V Ванадий 50,94;Cr Хром 51,996;Mn Марганец 54,94;Fe Железо 55,85;Co Кобальт 58,93;Ni Никель 58,69;Cu Медь 63,55;Zn Цинк 65,39;Ga Галлий 69,72;Ge Германий 72,6;As Мышьяк 74,92;Se Селен 78,96;Br Бром 79,90;Kr Криптон 83,8;Rb Рубидий 85,47;Sr Стронций 87,62;Y Иттрий 88,91;Zr Цирконий 91,22;Nb Ниобий 92,91;Mo Молибден 95,94;Tc Технеций 98;Ru Рутений 101,1;Rh Родий 102,9;Pd Палладий 106,4;Ag Серебро 107,87;Cd Кадмий 112,4;In Индий 114,8;Sn Олово 118,7;Sb Сурьма 121,8;Te Теллур 127,6;I Йод 126,9;Xe Ксенон 131,3;Cs Цезий 132,9;Ba Барий 137,3;La Лантан 138,9;Hf Гафний 178,5;Ta Тантал 180,9;W Вольфрам 183,8;Re Рений 186,2;Os Осмий 190,2;Ir Иридий 192,2;Pt Платина 195,1;Au Золото 196,97;Hg Ртуть 200,6;Tl Таллий 204,4;Pb Свинец 207,2;Bi Висмут 208,98;Po Полоний 209;At Астат 210;Rn Радон 222;Fr Франций 223;Ra Радий 226;Ac Актиний 227;Rf Резерфордий 261;Db Дубний 262;Sg Сиборгий 263;Bh Борий 262;Hs Хассий 265;Mt Мейтнерий 266'''.split(';')
def p_mend():
    w,h = 1300,900; im = base(w,h,(.95,.94,.89),12); Z = list(range(1,58))+list(range(72,90))+list(range(104,110)); rows = [[1]+[0]*6+[2],[3,4,5,6,7,8,9,10],[11,12,13,14,15,16,17,18],[19,20,21,22,23,24,25,(26,27,28)],[29,30,31,32,33,34,35,36],[37,38,39,40,41,42,43,(44,45,46)],[47,48,49,50,51,52,53,54],[55,56,57,72,73,74,75,(76,77,78)],[79,80,81,82,83,84,85,86],[87,88,89,104,105,106,107,(108,109)]]
    im = text(im,(w/2,34),'ПЕРИОДИЧЕСКАЯ СИСТЕМА ХИМИЧЕСКИХ ЭЛЕМЕНТОВ Д. И. МЕНДЕЛЕЕВА','narb',38,(.62,.08,.10),'mm'); x0,y0,cw,ch = 70,96,118,68; E = {z:EL[i].split(' ') for i,z in enumerate(Z)}
    sp = (.95,.52,.55); pp = (.98,.83,.42); dd = (.52,.70,.90)
    def typ(z): return sp if z in (1,2,3,4,11,12,19,20,37,38,55,56,87,88) else dd if z in list(range(21,31))+list(range(39,49))+[57]+list(range(72,81))+[89]+list(range(104,110)) else pp
    for i,t in enumerate(('I','II','III','IV','V','VI','VII','VIII')): im = text(im,(x0+i*cw+cw/2+(cw if i==7 else 0),y0-14),t,'serifb',20,(.1,.1,.2),'mm')
    for j,R in enumerate(rows):
        for i,z in enumerate(R):
            for k,q in enumerate(z if isinstance(z,tuple) else (z,)):
                if not q: continue
                x,y = x0+i*cw+k*cw,y0+j*ch; s,nm,m = E[q]; c = typ(q); im[y+1:y+ch-1,x+1:x+cw-1] = im[y+1:y+ch-1,x+1:x+cw-1]*np.array(c)*1.03; box(im,x,y,x+cw,y+ch,2); left = c!=dd or j in (4,6,8) and i<2
                im = text(im,(x+8 if left else x+cw-8,y+4),s,'serifb',31,(.08,.08,.12),'la' if left else 'ra'); im = text(im,(x+cw-7 if left else x+7,y+5),str(q),'sansb',17,(.1,.1,.15),'ra' if left else 'la'); im = text(im,(x+8,y+38),nm,'nar',14,(.1,.1,.15)); im = text(im,(x+8,y+52),m,'nar',13,(.1,.1,.15))
        im = text(im,(x0-24,y0+j*ch+ch/2),str((1,2,3,4,4,5,5,6,6,7)[j]),'serifb',22,(.1,.1,.2),'mm')
    y = y0+10*ch+12
    for r_,(t,L) in enumerate((('* ЛАНТАНОИДЫ','Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu'),('** АКТИНОИДЫ','Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr'))):
        im = text(im,(x0,y+r_*52+12),t,'narb',18,(.62,.08,.1))
        for i,s in enumerate(L.split()): x = x0+150+i*72; im[y+r_*52:y+r_*52+46,x:x+70] *= np.array((.72,.88,.70)); box(im,x,y+r_*52,x+70,y+r_*52+46,1); im = text(im,(x+6,y+r_*52+10),s,'serifb',24,(.08,.08,.12)); im = text(im,(x+66,y+r_*52+3),str((58,90)[r_]+i),'nar',13,(.1,.1,.1),'ra')
    return rgba(wearp(im,13))
def p_solub():
    w,h = 900,640; im = base(w,h,(.94,.94,.90),15); im = text(im,(w/2,30),'РАСТВОРИМОСТЬ КИСЛОТ, СОЛЕЙ И ОСНОВАНИЙ В ВОДЕ','narb',29,(.1,.2,.45),'mm'); cat = 'H⁺ NH₄⁺ K⁺ Na⁺ Ag⁺ Ba²⁺ Ca²⁺ Mg²⁺ Zn²⁺ Cu²⁺ Hg²⁺ Pb²⁺ Fe²⁺ Fe³⁺ Al³⁺'; C = 'H NH4 K Na Ag Ba Ca Mg Zn Cu Hg Pb Fe Fe Al'.split(); A = [('OH','  Р Р Р – Р М Н Н Н – Н Н Н Н'),('NO3','Р Р Р Р Р Р Р Р Р Р Р Р Р Р Р'),('Cl','Р Р Р Р Н Р Р Р Р Р Р М Р Р Р'),('S','Р Р Р Р Н Р М Р Н Н Н Н Н Н –'),('SO3','Р Р Р Р М М М М М – – Н М – –'),('SO4','Р Р Р Р М Н М Р Р Р – М Р Р Р'),('CO3','Р Р Р Р Н Н Н Н Н – – Н Н – –'),('SiO3','Н – Р Р – Н Н Н – – – Н Н – –'),('PO4','Р Р Р Р Н Н Н Н Н Н Н Н Н Н Н'),('CH3COO','Р Р Р Р Р Р Р Р Р Р Р Р Р – Р')]; x0,y0,cw,ch = 100,64,52,52; K = {'Р':(.80,.92,.98),'М':(.98,.93,.62),'Н':(.97,.76,.74),'–':(.88,.88,.86)}
    for i,c in enumerate(C): im = text(im,(x0+i*cw+cw/2,y0+22),c,'serifb',22,(.1,.1,.2),'mm')
    for j,(a,v) in enumerate(A):
        y = y0+44+j*ch; im = text(im,(x0-10,y+ch/2),a,'serifb',21,(.1,.1,.2),'rm'); vs = v.split(); vs = ['–']*(15-len(vs))+vs
        for i,s in enumerate(vs): x = x0+i*cw; im[y+1:y+ch-1,x+1:x+cw-1] *= np.array(K[s]); box(im,x,y,x+cw,y+ch,1); im = text(im,(x+cw/2,y+ch/2),s,'sansb',22,(.1,.1,.2),'mm')
    return rgba(wearp(im,16,False))
# ---- russian language / primary ----
def p_cases():
    w,h = 640,860; im = base(w,h,(.97,.95,.84),20); im[:90] = lay(im[:90],np.ones((90,w)),(.16,.40,.62),.92); im = text(im,(w/2,46),'ПАДЕЖИ','oswb',54,(.98,.97,.92),'mm')
    for i,(a,b,c) in enumerate((('Именительный','кто?  что?','есть'),('Родительный','кого?  чего?','нет'),('Дательный','кому?  чему?','дать'),('Винительный','кого?  что?','вижу'),('Творительный','кем?  чем?','доволен'),('Предложный','о ком?  о чём?','думаю'))):
        y = 112+i*120; im[y:y+108,24:w-24] = lay(im[y:y+108,24:w-24],np.ones((108,w-48)),((.98,.86,.86),(.99,.93,.76),(.86,.95,.82),(.84,.92,.98),(.93,.87,.97),(.90,.93,.90))[i],.9); im = text(im,(48,y+30),a[0],'serifb',60,(.78,.1,.12),'lm'); im = text(im,(104,y+34),a[1:],'serifb',36,(.12,.12,.2),'lm'); im = text(im,(48,y+82),b,'serifi',32,(.1,.25,.55),'lm'); im = text(im,(w-44,y+82),c,'sans',26,(.35,.35,.35),'rm')
    return rgba(wearp(im,21,False))
def p_mult():
    w,h = 620,860; im = base(w,h,(.96,.96,.90),23); im = text(im,(w/2,44),'ТАБЛИЦА УМНОЖЕНИЯ','oswb',44,(.75,.1,.12),'mm')
    for k in range(9):
        a = k+2 if k<8 else 10; x,y = 22+(k%3)*196,84+(k//3)*254; im[y:y+244,x:x+186] = lay(im[y:y+244,x:x+186],np.ones((244,186)),PALC[k%7],.55)
        for b in range(1,11): im = text(im,(x+18,y+8+(b-1)*23),f'{a} × {b} = {a*b}','sansb',21,(.1,.1,.25))
    return rgba(wearp(im,24,False))
def p_alpha():
    w,h = 2030,150; im = base(w,h,(.97,.97,.95),26,.3); L = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ'; cw = w/33
    for i,c in enumerate(L):
        x = int(i*cw); vow = c in 'АЕЁИОУЫЭЮЯ'; col = (.95,.62,.60) if vow else (.80,.86,.84) if c in 'ЪЬ' else (.56,.74,.93); im[4:h-4,x+2:int(x+cw)-2] = lay(im[4:h-4,x+2:int(x+cw)-2],np.ones((h-8,int(x+cw)-x-4)),col,.85); im = text(im,(x+cw/2,40),c+c.lower(),'sansb',32,(.1,.1,.2),'mm'); im = text(im,(x+cw/2,102),(c+' '+c.lower()) if c not in 'ЪЫЬ' else c.lower(),'marck',42,(.1,.1,.35),'mm')
    return rgba(wearp(im,27,False))
def p_kid(k):
    w,h = 420,300; r = rng(300+k); im = base(w,h,(.96,.95,.91),300+k,.3); wx = lambda i,fn,c,s=0: draw(i,fn,c,.8,310+k+s,5,24)
    def scr(i,box,c,ang=30,n=60,s=0):   # crayon hatching
        x0,y0,x1,y1 = box; m = mask(w,h); d = ImageDraw.Draw(m)
        for j in range(n): t = j/n; y = y0+(y1-y0)*t; d.line((x0+4*r.normal(),y+3*r.normal(),x1+4*r.normal(),y-ang*.3+3*r.normal()),fill=int(120+100*r.random()),width=3)
        a = warp(m,20,3,s+k)*np.clip(1.7*noise(w,h,2.4,s+k,2)-.25,0,1); return lay(i,a,c,.85)
    im = scr(im,(0,8,w,120),(.45,.65,.92),n=34) if k%2 else im; im = scr(im,(0,235,w,h),(.70,.80,.95) if k<3 else (.35,.65,.3),n=30,s=1)
    if k in (0,3):
        im = scr(im,(130,150,280,240),(.82,.45,.25),n=40,s=2); im = wx(im,lambda d:(d.polygon((115,152,205,80,295,152),outline=255,width=7),d.rectangle((130,150,280,240),outline=255,width=6),d.rectangle((180,175,230,215),outline=255,width=5),d.line((205,175,205,215),fill=255,width=4)),(.55,.15,.1)); im = wx(im,lambda d:(d.ellipse((330,20,386,76),fill=255),[d.line((358+36*math.cos(a),48+36*math.sin(a),358+56*math.cos(a),48+56*math.sin(a)),fill=255,width=5) for a in np.arange(0,6.28,.6)]),(.98,.78,.12))
    if k in (0,1,2,4):
        x = (60,210,330,110)[k if k<3 else 3]
        for j in range(3): im = scr(im,(x-28-j*13,95+j*45,x+28+j*13,140+j*45),(.12,.50,.22),n=26,s=4+j)
        im = wx(im,lambda d:[d.polygon((x,78+j*42,x-34-j*14,138+j*46,x+34+j*14,138+j*46),outline=255,width=5) for j in range(3)],(.08,.36,.14)); im = wx(im,lambda d:[d.ellipse((x+dx-7,y-7,x+dx+7,y+7),fill=255) for dx,y in ((-12,130),(14,150),(-22,182),(18,200),(2,222),(40,224))],(.9,.15,.15))
    if k in (2,5): im = wx(im,lambda d:[d.ellipse((150-q,250-2*q-y,150+q,250-y),outline=255,width=6) for q,y in ((44,0),(32,80),(22,136))]+[d.line((108,150,70,120),fill=255,width=5),d.line((192,150,232,118),fill=255,width=5)],(.25,.4,.75)); im = wx(im,lambda d:(d.polygon((150,82,176,90,150,96),fill=255)),(.95,.5,.1))
    im = wx(im,lambda d:[d.ellipse((x_,y_,x_+7,y_+7),fill=255) for x_,y_ in zip(r.random(40)*w,r.random(40)*230)],(.55,.72,.95)) if k in (1,2,4) else im
    m = mask(w,h); write(m,(230,262),('Катя 2 «А»','Дима К. 2 «А»','Настя','Зима. Олег','Вика 7 лет','Маша 2 «А»')[k],'pang',24,r); return rgba(ink(im,np.asarray(m,np.float32)/255,(.2,.2,.5),k))
# ---- stands ----
CL = ['5 «А»','6 «А»','7 «А»','8 «Б»','9 «А»','10 «А»','11 «А»']; SUB = ['Рус. яз.','Алгебра','Литер.','Физ-ра','История','Геогр.','Химия','Физика','Англ. яз.','Информ.','Биолог.','Труд','ОБЖ','Геометр.','ИЗО','Музыка','Черчение','Обществ.']
def p_sched():
    w,h = 1150,860; r = rng(30); im = base(w,h,(.92,.93,.95),30); im[:78] = lay(im[:78],np.ones((78,w)),(.12,.30,.52)); im = text(im,(w/2,40),'РАСПИСАНИЕ УРОКОВ НА II ЧЕТВЕРТЬ','oswb',42,(.97,.97,.95),'mm'); x0,y0,cw,ch = 84,120,150,23.6
    im = draw(im,lambda d:[d.line((x0+i*cw,84,x0+i*cw,h-14),fill=255,width=2) for i in range(8)]+[d.line((14,y0+j*ch*6+j*3,w-14,y0+j*ch*6+j*3),fill=255,width=3) for j in range(6)]+[d.line((x0,y0+j*ch*6+k*ch+j*3,w-14,y0+j*ch*6+k*ch+j*3),fill=130,width=1) for j in range(5) for k in range(6)],(.2,.25,.4))
    m = mask(w,h)
    for i,c in enumerate(CL): im = text(im,(x0+i*cw+cw/2,102),c,'sansb',24,(.6,.08,.1),'mm')
    for j,dn in enumerate(('ПН','ВТ','СР','ЧТ','ПТ')):
        im = text(im,(50,y0+j*ch*6+70),dn,'oswb',32,(.12,.2,.45),'mm')
        for i in range(7):
            s = r.permutation(18)
            for k in range(6 if i>1 else 5): write(m,(x0+i*cw+10,y0+j*(ch*6+3)+k*ch-3),f'{k+1}. {SUB[s[k]]}','cav',23,r,.5)
    im = ink(im,np.asarray(m,np.float32)/255,(.10,.14,.45),31)
    for x,y,t in ((388,338,'Замена! каб. 23'),(845,590,'нет — болеет')): im[y:y+24,x:x+142] = .93; g = mask(w,h); write(g,(x+6,y-2),t,'cavb',23,r,.4); im = ink(im,np.asarray(g,np.float32)/255,(.78,.08,.1),32)
    return rgba(wearp(im,33,False))
def p_bells():
    w,h = 420,560; im = base(w,h,(.97,.96,.92),35); im = framebox(im,10,(.7,.1,.12),5); im = text(im,(w/2,62),'РАСПИСАНИЕ ЗВОНКОВ','oswb',37,(.7,.1,.12),'mm')
    for i,t in enumerate(('8.30 – 9.15','9.25 – 10.10','10.30 – 11.15','11.35 – 12.20','12.30 – 13.15','13.25 – 14.10','14.20 – 15.05')): im = text(im,(34,122+i*60),f'{i+1} урок','sansb',30,(.12,.2,.45)); im = text(im,(w-30,122+i*60),t,'sansb',32,(.1,.1,.12),'ra')
    return rgba(wearp(im,36,False))
def p_evac(fl):
    w,h = 860,600; im = base(w,h,(.96,.96,.93),40+fl,.4); im = text(im,(w/2,36),f'ПЛАН ЭВАКУАЦИИ ПРИ ПОЖАРЕ. {fl} ЭТАЖ','narb',34,(.75,.08,.08),'mm'); im = text(im,(w-22,66),'УТВЕРЖДАЮ\nДиректор школы № 17','sans',15,(.15,.15,.15),'ra'); X = lambda x: 40+x*18.4; Y = lambda z: 330+z*18.4
    R = ([(0,3.4,8.6,9.8,'3'),(8.8,3.4,21.6,9.8,'Столовая'),(21.8,3.4,30.4,9.8,'Труд'),(30.6,3.4,42,9.8,'Кладовая'),(5,-6.4,8.2,0,''),(8.4,-6.4,12.4,0,'WC'),(17,-6.7,25,0,'Вестибюль'),(25.2,-6.7,33,0,'Гардероб')] if fl==1 else [(0,3.4,8.6,9.8,'21'),(8.8,3.4,18.4,9.8,'22'),(18.6,3.4,27.2,9.8,'23'),(27.4,3.4,34.6,9.8,'24'),(34.8,3.4,42,9.8,'Учит.'),(5,-6.4,8.2,0,''),(8.4,-6.4,12.4,0,'WC')])
    im = draw(im,lambda d:[d.rectangle((X(a),Y(b),X(c),Y(e)),outline=255,width=4) for a,b,c,e,_ in R]+[d.rectangle((X(0),Y(0),X(42),Y(3.4)),outline=255,width=4)],(.15,.15,.2))
    for a,b,c,e,t in R: im = text(im,(X((a+c)/2),Y((b+e)/2)),t,'sansb',18,(.2,.2,.3),'mm')
    im = draw(im,lambda d:[(d.line((X(a),Y(1.7),X(b),Y(1.7)),fill=255,width=5),d.polygon((X(b),Y(1.7),X(b)-s*14,Y(1.7)-9,X(b)-s*14,Y(1.7)+9),fill=255)) for a,b,s in ((1,4.6,1),(18,8,-1),(28,20,-1),(41,30,-1))]+[d.line((X(4+k*8.6),Y(5),X(4+k*8.6),Y(2)),fill=255,width=4) for k in range(5)],(.05,.55,.22)); im = draw(im,lambda d:d.ellipse((X(12)-8,Y(2.4)-8,X(12)+8,Y(2.4)+8),fill=255),(.85,.1,.1)); im = text(im,(X(12)+14,Y(2.4)+2),'Вы здесь','sansb',15,(.85,.1,.1),'lm')
    im = text(im,(40,h-46),'При пожаре звонить 01. Ответственный за пожарную безопасность: завхоз Кузьмин П. И.','sans',17,(.1,.1,.1)); return rgba(wearp(im,42,False))
def stand(w,h,title,items,seed,head=(.75,.10,.10),paper_=(.97,.96,.90),f='sans',fs=24,num=True,foot=None):
    im = base(w,h,paper_,seed); hh = int(h*.13); im[:hh] = lay(im[:hh],np.ones((hh,w)),head); ts = min(hh*.62, hh*.62*(w-40)/tw(title,'oswb',hh*.62)); im = text(im,(w/2,hh/2),title,'oswb',ts,(.98,.97,.94),'mm'); im,_ = para(im,28,hh+24,w-56,f,fs,items,(.12,.12,.16),num=num)
    if foot: im = text(im,(w/2,h-30),foot,'sansb',fs,head,'mm')
    return rgba(wearp(im,seed+1,False))
def p_terror(): return stand(560,780,'ОСТОРОЖНО: ТЕРРОРИЗМ!',['Обнаружив подозрительный предмет, не трогайте его и не передвигайте.','Отойдите на безопасное расстояние и предупредите окружающих.','Немедленно сообщите учителю, охраннику или по телефону 02.','Не пользуйтесь мобильным телефоном вблизи находки.','Не поддавайтесь панике. Выполняйте указания взрослых.'],50,(.10,.10,.12),(.98,.93,.55),'sansb',29,foot='ТЕЛЕФОН ДОВЕРИЯ ФСБ')
def p_rules(): return stand(620,840,'ПРАВИЛА ПОВЕДЕНИЯ УЧАЩИХСЯ',['Приходить в школу за 15 минут до начала занятий, в опрятном виде.','Входить в школу только в сменной обуви.','Не бегать по коридорам и лестницам, не сидеть на подоконниках.','Бережно относиться к школьному имуществу и учебникам.','Уважать старших, не обижать младших.','Не приносить и не распивать спиртные напитки, не курить в здании и на территории школы.','Во время урока отключать мобильные телефоны и пейджеры.'],52,(.14,.36,.24),fs=26,foot='Администрация школы № 17')
def p_chemtb(): return stand(560,780,'ТЕХНИКА БЕЗОПАСНОСТИ',['Не пробуй вещества на вкус!','Не наклоняйся над пробиркой.','Кислоту лей в воду, а не наоборот.','Нагревай пробирку равномерно, отверстием от себя и соседей.','Пролил реактив — сразу скажи учителю.','После работы вымой руки с мылом.'],54,(.80,.32,.06),fs=32,foot='Кабинет химии')
def p_smoke(): return stand(480,640,'КУРЕНИЕ — ЯД!',['Каждая сигарета отнимает 5–15 минут жизни.','В табачном дыме более 4000 вредных веществ.','Курящие подростки отстают в росте и чаще болеют.','Брось сигарету — возьми мяч!'],56,(.55,.08,.10),(.90,.92,.94),'sansb',31)
def p_menu():
    w,h = 480,660; r = rng(58); im = base(w,h,(.97,.96,.93),58); im = framebox(im,12,(.2,.45,.25),4); im = text(im,(w/2,50),'МЕНЮ','lob',58,(.75,.12,.12),'mm'); m = mask(w,h); write(m,(150,84),'на 23 декабря','cavb',36,r,.6)
    for i,(a,b) in enumerate((('Щи из св. капусты','4-20'),('Рассольник','4-50'),('Котлета с пюре','9-50'),('Макароны с сосиской','8-70'),('Каша гречневая','3-00'),('Пицца школьная','6-00'),('Булочка с повидлом','3-50'),('Чай с сахаром','1-50'),('Компот из с/ф','2-00'))): write(m,(34,140+i*50),a,'cavb',36,r,.6); write(m,(382,140+i*50),b,'cavb',36,r,.6)
    write(m,(160,602),'Приятного аппетита!','cavb',34,r,.6); return rgba(wearp(ink(im,np.asarray(m,np.float32)/255,(.10,.14,.5),59),60,False))
def p_flag():
    w,h = 900,640; im = base(w,h,(.96,.96,.94),62,.35); im[:70] = lay(im[:70],np.ones((70,w)),(.62,.06,.08)); im = text(im,(w/2,36),'ГОСУДАРСТВЕННЫЕ СИМВОЛЫ РОССИИ','oswb',38,(.98,.95,.85),'mm')
    for i,c in enumerate(((.97,.97,.97),(.10,.22,.60),(.80,.10,.12))): im[104+i*78:104+(i+1)*78,36:386] = np.array(c)*(.95+.08*noise(350,78,60,63))[...,None]
    im = draw(im,lambda d:d.rectangle((36,104,386,338),outline=255,width=2),(.4,.4,.4)); im = text(im,(211,362),'Государственный флаг','sansb',22,(.15,.15,.2),'mm'); im,_ = para(im,36,400,360,'sans',19,['Флаг России — полотнище из трёх равновеликих горизонтальных полос: верхней — белого, средней — синего и нижней — красного цвета.','День Государственного флага — 22 августа.'],(.15,.15,.2)); im = text(im,(650,108),'ГИМН РОССИЙСКОЙ ФЕДЕРАЦИИ','narb',26,(.62,.06,.08),'mm')
    for i,t in enumerate(('Россия — священная наша держава,','Россия — любимая наша страна.','Могучая воля, великая слава —','Твоё достоянье на все времена!','','Славься, Отечество наше свободное,','Братских народов союз вековой,','Предками данная мудрость народная!','Славься, страна! Мы гордимся тобой!','','От южных морей до полярного края','Раскинулись наши леса и поля.')): im = text(im,(430,140+i*37),t,'serif',25,(.12,.12,.18))
    return rgba(wearp(im,64,False))
def p_news():   # hand-made New Year wall newspaper
    w,h = 1200,800; r = rng(70); im = base(w,h,(.95,.95,.93),70,.35); sky = noise(w,h,130,71,4); yy = np.linspace(0,1,h)[:,None]; wc = np.clip(1.2-yy*1.25+.7*(sky-.5),0,1)*np.clip(noise(w,h,18,72)*.6+.62,0,1); im = im*(1-wc[...,None]*(1-np.array([.42,.60,.90]))); snow = cv2.GaussianBlur((r.random((h,w))>.9985).astype(np.float32),(0,0),2.3)*22; im = lay(im,np.clip(snow,0,1),(.98,.98,1.))
    def fir(im,x,y,s):
        for j in range(4): im = draw(im,lambda d:d.polygon((x,y-s*(1.-j*.2),x-s*(.2+j*.11),y-s*(.62-j*.2),x+s*(.2+j*.11),y-s*(.62-j*.2)),fill=230),(.10,.38+.05*j,.20),.85,73+j,6,20)
        im = draw(im,lambda d:d.rectangle((x-s*.05,y-s*.02,x+s*.05,y+s*.1),fill=255),(.4,.25,.12),.9); 
        for q in range(12): a,b = x+(r.random()-.5)*s*.5,y-r.random()*s*.75; c = ((.9,.15,.15),(.98,.8,.15),(.2,.4,.9))[q%3]; im = draw(im,lambda d:d.ellipse((a-s*.028,b-s*.028,a+s*.028,b+s*.028),fill=255),c)
        return im
    im = fir(im,130,560,330); im = fir(im,1070,560,370); cols = [(.85,.10,.12),(.95,.55,.08),(.80,.12,.45),(.10,.25,.65)]; x = 262
    for i,c in enumerate('С НОВЫМ ГОДОМ!'):
        m = mask(w,h); ImageDraw.Draw(m).text((x,46+12*math.sin(i*1.1)),c,font=font('lob',92),fill=255,stroke_width=0); g = np.asarray(m,np.float32)/255; im = lay(im,cv2.GaussianBlur(np.roll(g,5,1),(0,0),3),(.1,.1,.3),.4); im = lay(im,g,cols[i%4]); im = lay(im,cv2.GaussianBlur(np.roll(g,-3,0)*(r.random((h,w))>.93),(0,0),.8),(1,1,.9),.9); x += tw(c,'lob',92)+2
    im = text(im,(600,212),'2005','oswb',120,(.75,.08,.1),'mm'); im = draw(im,lambda d:d.text((600,212),'2005',font=font('oswb',120),fill=0,anchor='mm',stroke_width=3,stroke_fill=255),(.98,.82,.25))
    for k,(x,y,ww,hh,t,c) in enumerate(((290,300,270,215,'Дорогие учителя и ребята! Поздравляем вас с Новым годом! Желаем здоровья, счастья, пятёрок в дневнике и весёлых каникул! 7 «А»',(.99,.97,.85)),(640,300,270,215,'Наступает год Петуха! Он любит смелых, честных и трудолюбивых. А двоечников клюёт!',(.88,.95,.99)),(300,555,250,200,'29 декабря — ДИСКОТЕКА! Актовый зал, 17.00. Вход по билетам — 10 руб.',(.99,.88,.90)),(620,560,300,190,'Анекдот. — Вовочка, почему у тебя в диктанте те же ошибки, что у соседа? — А у нас учительница одна!',(.93,.99,.88)))):
        p = paper(ww,hh,c,80+k,.4); m = mask(ww,hh); yy_ = 10
        for l in wrap(t,'cavb',27,ww-26): write(m,(12,yy_),l,'cavb',27,r,.5); yy_ += 28
        p = ink(p,np.asarray(m,np.float32)/255,((.1,.15,.5),(.6,.1,.1),(.4,.1,.5),(.1,.35,.15))[k],81+k); a = np.ones((hh,ww),np.float32); M = cv2.getRotationMatrix2D((ww/2,hh/2),(r.random()-.5)*7,1); M[:,2] += (x,y); P = cv2.warpAffine(p,M,(w,h)); A = cv2.warpAffine(a,M,(w,h)); im = lay(im,cv2.GaussianBlur(np.roll(A,(4,4),(0,1)),(0,0),4),(0,0,0),.28); im = im*(1-A[...,None])+P*A[...,None]
    def rooster(d): d.ellipse((965,640,1075,730),fill=255); d.polygon((975,690,935,600,1000,650),fill=255); d.polygon((1060,680,1080,600,1105,640,1085,690),fill=255)
    im = draw(im,rooster,(.80,.28,.10),.95,90,4); im = draw(im,lambda d:(d.polygon((1072,602,1080,580,1088,600,1096,582,1102,606),fill=255),d.polygon((1088,640,1096,664,1080,650),fill=255),d.polygon((938,602,918,650,960,690,940,640),fill=255)),(.88,.08,.1),.95,91,3); im = draw(im,lambda d:(d.polygon((1104,618,1126,626,1104,634),fill=255),d.line((1010,728,1004,768),fill=255,width=6),d.line((1036,728,1040,768),fill=255,width=6)),(.95,.65,.1)); im = draw(im,lambda d:d.ellipse((1086,614,1093,621),fill=255),(0,0,0)); return rgba(wearp(im,92,False))
def portrait(i,name,yrs):
    def f():
        w,h = 380,500; im = np.asarray(Image.open(f'{RAW}/../portraits/{i}.img').convert('RGB')).astype(np.float32)/255; H,W = im.shape[:2]; k = max(w/W,(h-64)/H); im = cv2.resize(im,None,fx=k,fy=k,interpolation=cv2.INTER_AREA); H,W = im.shape[:2]; x = (W-w)//2; im = im[:h-64,x:x+w]; g = im@np.array([.3,.59,.11],np.float32); im = (g[...,None]*.55+im*.45)*np.array([1.,.93,.80]); o = base(w,h,(.93,.90,.82),95+i); o[14:h-64,14:w-14] = im[14:,14:w-14]*.94+.03
        o = text(o,(w/2,h-40),name,'serifb',24,(.15,.1,.08),'mm'); o = text(o,(w/2,h-16),yrs,'serif',19,(.2,.15,.1),'mm'); return rgba(wearp(o,96+i,False))
    return f
# ---- signs ----
def plate(l1,l2=None,l3=None,w=420,h=140,bg=(.10,.16,.36),fg=(.95,.95,.92),seed=0):
    def f():
        im = np.ones((h,w,3),np.float32)*np.array(bg,np.float32)*(.94+.12*noise(w,h,80,seed))[...,None]; im = framebox(im,7,fg,2)
        if l3 or l2: s1 = 40; im = text(im,(w/2,38),l1,'sansb',s1,fg,'mm'); s = min(30,30*(w-40)/tw(l2,'sansb',30)); im = text(im,(w/2,80),l2,'sansb',s,fg,'mm')
        else: s = min(h*.5,h*.5*(w-40)/tw(l1,'sansb',h*.5)); im = text(im,(w/2,h/2),l1,'sansb',s,fg,'mm')
        if l3: im = text(im,(w/2,115),l3,'sans',19,fg,'mm')
        return rgba(fade(im,.05))
    return f
def p_exit():
    w,h = 420,150; im = np.ones((h,w,3),np.float32)*np.array([.02,.42,.18],np.float32); im = text(im,(w/2,h/2),'ВЫХОД','sansb',92,(.96,.99,.95),'mm'); return rgba(im)
def p_arrow():
    w,h = 340,130; im = np.ones((h,w,3),np.float32)*np.array([.04,.46,.24],np.float32); return rgba(fade(draw(im,lambda d:(d.rectangle((40,50,220,80),fill=255),d.polygon((210,28,300,65,210,102),fill=255)),(.95,.97,.94)),.06))
def note(t,seed,w=420,h=300,f='cavb',s=40,col=(.72,.08,.1),bg=(.95,.95,.92),just=True):
    def fn():
        r = rng(seed); im = base(w,h,bg,seed,.4); m = mask(w,h); L = []
        for q in t.split('\n'): L += wrap(q,f,s,w-50)
        y = (h-len(L)*s*1.08)/2-s*.1
        for l in L: write(m,((w-tw(l,f,s))/2,y),l,f,s,r,.6); y += s*1.08
        im = ink(im,np.asarray(m,np.float32)/255,col,seed)
        for x,y in ((0,0),(w-52,0),(0,h-26),(w-52,h-26)): im[y:y+26,x:x+52] = im[y:y+26,x:x+52]*.86+.10*np.array([1,.95,.7])   # adhesive tape
        return rgba(im)
    return fn
def p_banner():   # flag-letter garland
    L = 'С НОВЫМ ГОДОМ'; cw,h = 150,220; w = cw*len(L); rgb = np.zeros((h,w,3),np.float32); al = np.zeros((h,w),np.float32); cols = [(.86,.10,.12),(.98,.76,.12),(.10,.48,.22),(.12,.28,.70)]; j = 0
    al[14:19] = 1; rgb[14:19] = (.75,.72,.62)
    for i,c in enumerate(L):
        if c == ' ': continue
        m = mask(w,h); ImageDraw.Draw(m).polygon((i*cw+12,18,(i+1)*cw-12,18,(i+1)*cw-12,170,i*cw+cw/2,206,i*cw+12,170),fill=255); g = np.asarray(m,np.float32)/255; col = np.array(cols[j%4])*(.9+.15*noise(w,h,90,j))[...,None]; rgb = rgb*(1-g[...,None])+col*g[...,None]; al = np.maximum(al,g); m = mask(w,h); ImageDraw.Draw(m).text((i*cw+cw/2,94),c,font=font('oswb',116),fill=255,anchor='mm',stroke_width=2); rgb = lay(rgb,np.asarray(m,np.float32)/255,(.99,.97,.88) if j%4!=1 else (.75,.08,.1)); j += 1
    rgb[al<=0] = (.6,.4,.3); return rgba(cv2.resize(rgb,(1300,147),interpolation=cv2.INTER_AREA),cv2.resize(al,(1300,147),interpolation=cv2.INTER_AREA))
def p_slogan(): 
    w,h = 1300,170; im = base(w,h,(.93,.90,.80),110); im = text(im,(w/2,h/2),'ХЛЕБ — ВСЕМУ ГОЛОВА!','oswb',104,(.62,.20,.08),'mm'); return rgba(wearp(im,111,False))
def p_welcome():
    w,h = 1300,200; im = np.ones((h,w,3),np.float32)*np.array([.14,.33,.60],np.float32)*(.93+.12*noise(w,h,200,112))[...,None]; im = text(im,(w/2,66),'ДОБРО ПОЖАЛОВАТЬ!','oswb',84,(.98,.96,.90),'mm'); im = text(im,(w/2,150),'МОУ «Средняя общеобразовательная школа № 17»','sansb',42,(.98,.90,.55),'mm'); return rgba(fade(im,.06))
def p_clock():
    w = 420; im = np.ones((w,w,3),np.float32)*np.array([.93,.92,.87],np.float32)*(.95+.07*noise(w,w,140,113))[...,None]; c = w/2
    im = draw(im,lambda d:[d.line((c+math.sin(a*math.pi/30)*(172 if a%5==0 else 184),c-math.cos(a*math.pi/30)*(172 if a%5==0 else 184),c+math.sin(a*math.pi/30)*196,c-math.cos(a*math.pi/30)*196),fill=255,width=6 if a%5==0 else 2) for a in range(60)],(.08,.08,.1))
    for k in range(1,13): im = text(im,(c+math.sin(k*math.pi/6)*142,c-math.cos(k*math.pi/6)*142),str(k),'sansb',46,(.08,.08,.1),'mm')
    im = text(im,(c,c+62),'ЯНТАРЬ','sansb',18,(.5,.1,.1),'mm'); im = text(im,(c,c+84),'кварц','sans',14,(.2,.2,.2),'mm'); return rgba(im)
ART = dict(map_world=p_world,map_russia=p_russia,mendeleev=p_mend,solubility=p_solub,cases=p_cases,mult=p_mult,alphabet=p_alpha,schedule=p_sched,bells=p_bells,evac1=lambda:p_evac(1),evac2=lambda:p_evac(2),terror=p_terror,rules=p_rules,chemtb=p_chemtb,smoke=p_smoke,menu=p_menu,flag=p_flag,newspaper=p_news,exit=p_exit,arrow=p_arrow,banner=p_banner,slogan=p_slogan,welcome=p_welcome,clock=p_clock,
 pushkin=portrait(0,'А. С. ПУШКИН','1799–1837'),lermontov=portrait(1,'М. Ю. ЛЕРМОНТОВ','1814–1841'),gogol=portrait(2,'Н. В. ГОГОЛЬ','1809–1852'),tolstoy=portrait(3,'Л. Н. ТОЛСТОЙ','1828–1910'),chekhov=portrait(4,'А. П. ЧЕХОВ','1860–1904'),
 sign_21=plate('№ 21','РУССКИЙ ЯЗЫК И ЛИТЕРАТУРА','Зав. кабинетом Соколова Т. В.',seed=1),sign_22=plate('№ 22','ХИМИЯ','Зав. кабинетом Гринберг М. Л.',seed=2),sign_23=plate('№ 23','ГЕОГРАФИЯ','Зав. кабинетом Орлова Н. С.',seed=3),sign_24=plate('№ 24','ИНФОРМАТИКА','Зав. кабинетом Лебедев А. А.',seed=4),sign_3=plate('№ 3','НАЧАЛЬНЫЕ КЛАССЫ','2 «А» — Зайцева Е. П.',seed=5),
 sign_gym=plate('СПОРТИВНЫЙ ЗАЛ',seed=6,h=110),sign_canteen=plate('СТОЛОВАЯ',seed=7,h=110),sign_ward=plate('ГАРДЕРОБ',seed=8,h=110),sign_teach=plate('УЧИТЕЛЬСКАЯ',seed=9,h=110),sign_dir=plate('ДИРЕКТОР',seed=10,h=110),sign_med=plate('МЕДКАБИНЕТ',seed=11,h=110),sign_hall=plate('АКТОВЫЙ ЗАЛ',seed=12,h=110),sign_labor=plate('МАСТЕРСКАЯ',seed=13,h=110),
 sign_m=plate('М',w=130,h=130,seed=14),sign_w=plate('Ж',w=130,h=130,seed=15),sign_pk=plate('ПК-2',w=200,h=100,bg=(.90,.90,.88),fg=(.75,.06,.08),seed=16),sign_volt=plate('220 В',w=180,h=100,bg=(.95,.80,.12),fg=(.08,.08,.08),seed=17),sign_floor1=plate('1 ЭТАЖ',w=260,h=100,seed=18),sign_floor2=plate('2 ЭТАЖ',w=260,h=100,seed=19),
 note_shoes=note('Без сменной обуви вход в школу ВОСПРЕЩЁН!',120,s=46),note_keys=note('Найдены ключи с брелком. Обращаться на вахту.',121,320,220,s=32,col=(.1,.15,.5)),note_repair=note('3 этаж закрыт. РЕМОНТ. Проход запрещён!',122,s=48),note_test=note('ТИХО! Идёт контрольная!',123,360,220,s=44),note_hands=note('Уходя, выключай воду и свет!',124,340,220,s=36,col=(.1,.15,.5)),note_smoke=note('НЕ КУРИТЬ! Увижу — вызову родителей. Директор',125,380,270,s=38),note_lunch=note('Обед 13.00 – 14.00',126,300,160,s=36,col=(.1,.1,.12)),note_disco=note('29 декабря в 17.00 ДИСКОТЕКА! Актовый зал. 8–11 классы. Вход 10 руб.',127,420,380,s=46,col=(.45,.08,.5),bg=(.97,.93,.60)),
 **{f'kid{k}':(lambda k=k:p_kid(k)) for k in range(6)})
