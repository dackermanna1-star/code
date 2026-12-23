"""Furniture, fixtures and clutter prototypes. Units are metres, y up, fronts face +Z."""
from geo import *
W1 = (.90,.89,.85); CREAM = (.88,.85,.76); BRN = (.24,.14,.10); GRN = (.22,.36,.28); STEEL = (.95,.95,.95); BLACK = (.09,.09,.095)
R = np.random.default_rng(11)
def cyl(r, h, mat, tint=(1,1,1), n=12, b=.002, flags=0): return lathe([(0,0),(r-b,0),(r-b,0),(r,b),(r,h-b),(r-b,h),(r-b,h),(0,h)],mat,tint,n,flags)
# ---- seating and desks ----
def desk(k, frame=BRN, panel=(.86,.74,.56)):
    t = box(1.2,.022,.5,'beech' if k<3 else 'veneer',(.80,.64,.44) if k<3 else (.45,.26,.14),.003,y=.718).tess(.3)+card(f'desk{k}',1.194,.494,seg=.2).r('x',-90).t(0,.7408,0)
    f = lambda *a: tube(a,.0125,'metal_worn',frame,4,True,sq=True)
    o = [t]+[f((s*.54,0,.20),(s*.54,.715,.20)) for s in (-1,1)]+[f((s*.54,0,-.20),(s*.54,.715,-.20)) for s in (-1,1)]+[f((s*.54,.12,-.2),(s*.54,.12,.2)) for s in (-1,1)]+[f((s*.54,.70,-.2),(s*.54,.70,.2)) for s in (-1,1)]+[f((-.54,.12,-.2),(.54,.12,-.2))]
    o += [box(1.06,.33,.016,'beech' if k<3 else 'veneer',panel if k<3 else (.45,.26,.14),.002,y=.36,z=-.2).tess(.35), box(1.06,.012,.30,'beech' if k<3 else 'veneer',panel if k<3 else (.42,.25,.14),.002,y=.585,z=-.03).tess(.3)]
    o += [tube([(s*.555,.60,.1),(s*.585,.585,.1),(s*.585,.555,.1),(s*.605,.555,.1),(s*.605,.58,.1)],.003,'steel',n=4,flags=METAL) for s in (-1,1)]+[box(.036,.012,.036,'plastic',BLACK,.003,x=x,z=z) for x in (-.54,.54) for z in (-.2,.2)]; return join(o)
def chair(frame=BRN, ply=(.80,.62,.42)):
    seat = box(.38,.013,.38,'plywood',ply,.004,y=.44).tess(.1).warp(lambda P: P+np.stack([0*P[:,0],-.020*np.cos(P[:,0]/.19*1.4)*np.cos((P[:,2]+.03)/.19*1.2)-.05*np.maximum(0,P[:,2]-.12)**1.5*8,0*P[:,0]],1)); back = box(.38,.18,.011,'plywood',ply,.004).tess(.08).warp(lambda P: np.stack([P[:,0],P[:,1]+.62,P[:,2]-.215-.055*np.cos(P[:,0]/.19*1.3)+.055*.27-(P[:,1])*.22],1))
    o = [seat,back]
    for s in (-1,1): o += [tube([(s*.165,0,.185),(s*.165,.425,.155),(s*.165,.432,.12),(s*.165,.432,-.15),(s*.165,.46,-.185),(s*.165,.79,-.262)],.0105,'metal_worn',frame,6),tube([(s*.165,.425,-.11),(s*.165,0,-.235)],.0105,'metal_worn',frame,6),tube([(s*.165,.17,.173),(s*.165,.17,-.186)],.008,'metal_worn',frame,5)]+[cyl(.014,.014,'plastic',BLACK,8).t(s*.165,0,z) for z in (.185,-.235)]+[lathe([(0,.003),(.006,.002),(.007,0)],'steel',n=6,flags=METAL).r('x',90).t(s*.165,y,-.214-(y-.62)*.22+.004) for y in (.66,.76)]
    return join(o+[tube([(-.165,.40,.157),(.165,.40,.157)],.008,'metal_worn',frame,5),tube([(-.165,.40,-.118),(.165,.40,-.118)],.008,'metal_worn',frame,5)])
def teacher_desk(w=1.4, tint=(.46,.24,.13)):
    V = lambda *a,**k: box(*a,'veneer',tint,.003,**k).tess(.35); o = [V(w,.026,.70,y=.735),V(.022,.735,.64,x=-w/2+.03),V(.022,.735,.64,x=w/2-.03),V(w-.08,.42,.018,y=.30,z=-.27),V(.022,.70,.60,x=w/2-.46)]
    for i in range(3): o += [V(.41,.20,.018,x=w/2-.245,y=.08+i*.215,z=.315),tube([(w/2-.30,.18+i*.215,.325),(w/2-.30,.18+i*.215,.345),(w/2-.19,.18+i*.215,.345),(w/2-.19,.18+i*.215,.325)],.005,'steel',n=5,flags=METAL)]
    return join(o)
def soft_chair(tint=(.16,.18,.30)): return join([box(.46,.07,.44,'leather',tint,.025,y=.43).tess(.12),box(.44,.42,.05,'leather',tint,.022,y=.58).r('x',-8).t(0,.03,-.16).tess(.12)]+[tube([(s*.2,.0,.19),(s*.2,.43,.17)],.011,'metal',BLACK,6) for s in (-1,1)]+[tube([(s*.2,.0,-.24),(s*.2,.45,-.19),(s*.2,.9,-.27)],.011,'metal',BLACK,6) for s in (-1,1)])
def bench(w=1.8, tint=(.55,.33,.18), leg=(.25,.27,.28)): return join([box(w,.028,.085,'darkwood',tint,.006,y=.42,z=z).tess(.35) for z in (-.105,0,.105)]+[tube([(x,0,.13),(x,.41,.13),(x,.41,-.13),(x,0,-.13)],.014,'metal_worn',leg,4,sq=True) for x in (-w/2+.2,w/2-.2)]+[tube([(-w/2+.2,.12,0),(w/2-.2,.12,0)],.010,'metal_worn',leg,5)])
def cabinet(w=.9, h=2.1, d=.42, tint=(.50,.30,.17), glass=True, seed=0):
    V = lambda *a,**k: box(*a,'veneer',tint,.002,grain='y',**k).tess(.4); r = np.random.default_rng(seed); o = [V(.018,h,d,x=-w/2+.009),V(.018,h,d,x=w/2-.009),V(w,.02,d,y=h-.02),V(w-.04,.06,d-.05,y=0),V(w-.04,h-.05,.008,y=.03,z=-d/2+.01),V(.018,h-.1,.02,y=.05,z=d/2-.02)]; lv = [.80,1.13,1.45,1.77]
    o += [V(w-.04,.018,d-.03,y=y-.018,z=-.005) for y in [.06]+lv]; o += [V(w/2-.012,.70,.018,x=s*w/4,y=.075,z=d/2) for s in (-1,1)]+[lathe([(0,.022),(.008,.020),(.011,.012),(.005,.004),(.005,0)],'steel',n=8,flags=METAL).r('x',90).t(s*.035,.55,d/2+.01) for s in (-1,1)]
    if glass: o += [box(.03,1.26,.018,'veneer',tint,.002,x=x,y=.80,z=d/2-.012,grain='y') for x in (-w/2+.02,-.018,.018,w/2-.02)]
    for y in lv: o.append(books_row(w-.12,d,int(r.integers(1e6)),full=.55+.45*r.random()).t(-w/2+.05,y,-.06))
    return join(o)
BOOKC = [(.55,.12,.12),(.14,.25,.50),(.12,.36,.24),(.70,.55,.22),(.35,.22,.14),(.62,.60,.54),(.18,.18,.22),(.45,.18,.30),(.76,.40,.18),(.25,.42,.50),(.80,.76,.66),(.36,.10,.10)]
def book(w=.145, h=.21, t=.02, col=0, cover=None):
    """Standing book: spine faces +Z."""
    c = BOOKC[col%len(BOOKC)]; o = [box(t,h,w,'paper',c,.0015,flags=0),box(t-.005,h-.008,.004,'pages',b=.0005,y=.004,z=-w/2-.0005)]
    return join(o)+box(t*.72,.004,.001,'paper',(.85,.75,.45),.0002,y=h*.78,z=w/2+.0004)+(card(cover,w-.004,h-.004).r('y',90).t(t/2+.0006,h/2,0) if cover else 0)
def books_row(L_, d, seed, full=1.):
    r = np.random.default_rng(seed); x = 0; o = []; base = int(r.integers(12)); run = 0
    while x < L_*full:
        if run <= 0: run = int(r.integers(1,7)); base = int(r.integers(12)); h = .17+.09*r.random(); t = .012+.03*r.random(); w = .12+.05*r.random()
        o.append(book(w,h*(1+.01*r.random()),t,base).t(x+t/2,0,.10-w/2+.006*r.random())); x += t+.0012; run -= 1
        if r.random() < .06 and x < L_*full-.15: hh = .20; o.append(book(.15,hh,.02,int(r.integers(12))).r('z',14+8*r.random()).t(x+.06,.003,.02)); x += .085
    if full < .9 and L_-x > .24: [o.append(book(.14,.21,.022,int(r.integers(12))).r('z',90).r('y',8*r.normal()).t(x+.21,.011+k*.024,.02)) for k in range(int(r.integers(1,4)))]
    return join(o)
def lay_book(cover, w=.145, t=.018, back=(.8,.78,.7)): a = L.art[cover]; h = w*a['px'][1]/a['px'][0]; return join([box(w,.0015,h,'paper',back,.0004),box(w-.004,t-.003,h-.006,'pages',b=.0006,y=.0015),box(w,.0015,h,'paper',back,.0004,y=t-.0015),card(cover,w,h).r('x',-90).t(0,t+.0004,0)])
def open_book(art, w=.30, t=.012):
    a = L.art[art]; h = w*a['px'][1]/a['px'][0]; f = lambda P: P+np.stack([0*P[:,0],t*.9*np.exp(-((np.abs(P[:,0])-.06)/.05)**2)-t*.85*np.exp(-(np.abs(P[:,0])/.012)**2),0*P[:,0]],1); return card(art,w,h,seg=.04).r('x',-90).t(0,t*.35,0).warp(f)+box(w-.006,t*.4,h-.006,'pages',b=.001)
def open_nb(art, w=.33): return open_book(art,w,.005)
def stack(covers, seed=0, w=.165, t=.0045): r = np.random.default_rng(seed); return join([lay_book(c,w,t).r('y',6*r.normal()).t(.006*r.normal(),i*(t+.0008),.006*r.normal()) for i,c in enumerate(covers)])
def pen(c=(.12,.18,.60), l=.142): return lathe([(0,0),(.0012,.002),(.0037,.018),(.0037,.018),(.0037,l),(.0,l+.001)],'plastic',c,6).r('x',90).t(0,.0037,-l/2)
def pencase(c=(.20,.25,.45)): return box(.21,.045,.07,'leather',c,.018).tess(.06)+box(.17,.003,.004,'steel',b=.0005,y=.0445,flags=METAL)
def ruler(): return box(.21,.002,.03,'plastic',(.88,.72,.35),.0005)
def backpack(c=(.16,.20,.42), c2=(.6,.1,.12)):
    b = box(.32,.42,.17,'jersey',c,.05).tess(.07).warp(lambda P: P*[1,1,1]+np.stack([.018*np.sin(P[:,1]*17+P[:,2]*9)*np.abs(P[:,0])*4*.3,-.02*(P[:,1]>.35)*np.cos(P[:,0]*9)*.5,.03*np.cos(P[:,0]*8)*np.sin(np.clip(P[:,1],0,.42)*7.2)*np.sign(P[:,2])],1)); p = box(.24,.20,.05,'jersey',c2,.022).tess(.07).t(0,.05,.10); s = [tube([(x,.40,-.07),(x*1.2,.36,-.12),(x*1.25,.2,-.15),(x*1.1,.05,-.085)],.012,'jersey',BLACK,5) for x in (-.09,.09)]
    return join([b,p,tube([(-.03,.41,-.05),(-.025,.455,-.05),(.025,.455,-.05),(.03,.41,-.05)],.008,'jersey',BLACK,5),tube([(-.13,.31,.088),(0,.40,.083),(.13,.31,.088)],.0035,'steel',n=4,flags=METAL),box(.2,.004,.004,'steel',b=.001,y=.235,z=.128,flags=METAL)]+s)
def shoebag(c=(.45,.12,.16)): return lathe([(0,0),(.08,.004),(.115,.05),(.12,.13),(.10,.22),(.045,.285),(.02,.30),(.034,.325),(.03,.33)],'jersey',c,14,TWO,sx=1,sz_=.62).warp(lambda P: P+np.stack([.012*np.sin(P[:,1]*30+P[:,2]*20),0*P[:,0],.012*np.cos(P[:,1]*24+P[:,0]*22)],1)).t(0,-.33,0)+tube([(0,-.03,0),(0.004,.04,.0),(0,.10,-.01)],.0025,'linen',W1,4)
def jacket(c=(.15,.20,.38), mat='quilt', l=.62, hood=True, fur=None, seed=0):
    """Coat hanging from a hook by its loop."""
    r = np.random.default_rng(seed); ph = r.random(4)*6; prof = [(.0,0),(.055,-.012),(.13,-.05),(.205,-.10),(.215,-.18),(.205,-.32),(.215,-.45),(.235,-l),(.22,-l-.004),(.19,-l+.03)]
    f = lambda P: np.stack([P[:,0]*(1+.03*np.sin(P[:,1]*13+ph[0])),P[:,1]-.012*np.cos(P[:,0]*9+ph[1])*(P[:,1]<-.3),P[:,2]+.018*np.sin(np.arctan2(P[:,2],P[:,0])*5+ph[2])*np.clip(-P[:,1]*2,0,1)],1); b = lathe(prof,mat,c,20,TWO,sx=1.,sz_=.46).warp(f); o = [b]
    for s in (-1,1): a = r.normal()*.02; o.append(tube([(s*.17,-.075,0),(s*.225,-.14,.01),(s*(.255+a),-.30,.025),(s*(.245+a),-.44,.045),(s*(.235+a),-.57,.06)],[.055,.062,.055,.05,.045],mat,c,9)); o.append(lathe([(.040,0),(.044,.02),(.040,.04)],'knit',BLACK,8).t(s*(.235+a),-.615,.06))
    if hood: o.append(lathe([(.02,.05),(.09,.03),(.12,-.03),(.11,-.10),(.07,-.13)],mat,c,12,TWO,sz_=.6).t(0,-.02,-.055))
    if fur: o.append(tube([(.11*math.cos(t),-.045+.05*math.sin(t),.05+.03*math.sin(t)) for t in np.linspace(0,6.283,11)],.026,'knit',fur,7,False))
    o.append(box(.006,l-.12,.004,'steel',b=.001,y=-l+.02,z=.102,flags=METAL)); return join(o)
def hat(c=(.5,.1,.12), pom=True): return lathe([(.098,0),(.104,.02),(.104,.055),(.098,.06),(.095,.11),(.06,.16),(.0,.175)],'knit',c,14,TWO,sz_=.8)+(lathe([(0,.0),(.024,.008),(.03,.028),(.02,.05),(0,.056)],'knit',W1,8).t(0,.17,0) if pom else 0)
def scarf(c=(.2,.35,.5)): return join([box(.13,.52,.022,'knit',c,.009).tess(.1).warp(lambda P: P+np.stack([.012*np.sin(P[:,1]*14),0*P[:,1],.012*np.cos(P[:,1]*11)],1)).t(x,-.52-dy,z) for x,z,dy in ((-.05,.05,0),(.04,.075,.12))])
def boots(c=BLACK): return join([lathe([(.0,.0),(.045,.0),(.05,.02),(.047,.05),(.045,.17),(.05,.22),(.046,.225),(.04,.18)],'leather',c,10,TWO,sz_=1.25).warp(lambda P: P+np.stack([0*P[:,0],0*P[:,0],np.clip(.07-P[:,1],0,1)*1.6*(P[:,2]>0)],1)).r('y',a).t(x,0,0) for x,a in ((-.06,5),(.065,-9))])
# ---- blackboards ----
def triple(l, c, r_, w=1.7, h=1.05, frame=(.72,.73,.72)):
    b = lambda art,W: box(W,h,.022,'plain',(.13,.22,.17),.002,faces='xXyYz').tess(.4)+card(art,W-.03,h-.03,seg=.2).t(0,h/2,.0125); f = lambda W: join([tube([(-W/2,0,.004),(W/2,0,.004)],.011,'steel',frame,4,sq=True,flags=METAL),tube([(-W/2,h,.004),(W/2,h,.004)],.011,'steel',frame,4,sq=True,flags=METAL),tube([(-W/2,0,.004),(-W/2,h,.004)],.011,'steel',frame,4,sq=True,flags=METAL),tube([(W/2,0,.004),(W/2,h,.004)],.011,'steel',frame,4,sq=True,flags=METAL)]).tess(.3)
    side = lambda a,s,an: (b(a,w/2)+f(w/2)).t(s*w/4,0,0).r('y',-s*an).t(s*w/2,0,.012); tray = box(w-.1,.012,.085,'steel',frame,.002,y=-.02,z=.05,flags=METAL).tess(.3)+box(w-.1,.022,.004,'steel',frame,.001,y=-.02,z=.09,flags=METAL).tess(.4)
    return join([b(c,w),f(w),side(l,-1,14),side(r_,1,9),tray])
def single(art, w, h, frame=(.78,.79,.80)): return join([card(art,w-.04,h-.04,seg=.2,flags=GLOSS).t(0,h/2,.012),box(w,h,.018,'plain',(.7,.7,.7),.002,z=.0,faces='xXyYz')]+[tube(p,.013,'steel',frame,4,sq=True,flags=METAL).tess(.4) for p in ([(-w/2,0,.01),(w/2,0,.01)],[(-w/2,h,.01),(w/2,h,.01)],[(-w/2,0,.01),(-w/2,h,.01)],[(w/2,0,.01),(w/2,h,.01)])]+[box(w-.1,.012,.07,'steel',frame,.002,y=-.02,z=.045,flags=METAL).tess(.4)])
def chalks(seed=0): r = np.random.default_rng(seed); return join([cyl(.0052,.02+.05*r.random(),'plain',((.95,.95,.92),(.95,.95,.92),(.9,.6,.55),(.92,.85,.5))[int(r.integers(4))],7,.0008).r('z',90).r('y',r.random()*180).t(.05*i+.02*r.normal(),.005,.012*r.normal()) for i in range(6)])
def rag(c=(.62,.58,.50)): return box(.19,.02,.075,'linen',c,.008).tess(.035).warp(lambda P: P+np.stack([.01*np.sin(P[:,2]*60),.012*np.sin(P[:,0]*47+1)*np.cos(P[:,2]*52)+.01,.012*np.sin(P[:,0]*31)],1))
def pointer(): return lathe([(0,0),(.0055,.002),(.005,.5),(.0025,1.0),(0,1.002)],'plywood',(.80,.60,.38),7)
def triangle(): a = .42; return join([box(a,.035,.008,'plywood',(.85,.66,.40),.002),box(.035,a*.95,.008,'plywood',(.85,.66,.40),.002,x=-a/2+.0175,grain='y'),box(.035,a*1.33,.008,'plywood',(.85,.66,.40),.002,grain='y').r('z',48).t(a/2-.02,.02,0)])
def blamp(w=1.5): return box(w,.09,.13,'metal',W1,.012).tess(.35)+box(w-.06,.006,.10,'plastic',W1,.002,y=-.004).tess(.4)+join([tube([(x,.05,-.06),(x,.12,-.22),(x,.10,-.36)],.009,'metal',W1,5) for x in (-w/3,w/3)])
# ---- light fittings: (mesh, emitter w, d) ----
def lamp_tube(on=1): e = (3.,3.05,2.75); return box(1.25,.055,.17,'metal',W1,.01,y=-.055).tess(.4)+join([tube([(-.59,-.078,z),(.59,-.078,z)],.016,'plain',(1,1,.97) if on else (.72,.72,.70),8,flags=EMIT if on else 0) for z in (-.045,.045)])+join([box(.035,.035,.15,'plastic',W1,.004,x=x,y=-.095) for x in (-.605,.605)])
def lamp_sq(on=1): return box(.62,.04,.62,'metal',W1,.006,y=-.04).tess(.35)+box(.57,.045,.57,'plastic',(1,1,.97) if on else (.70,.72,.69),.018,y=-.082,flags=EMIT if on else GLOSS).tess(.2)
def lamp_globe(on=1): return lathe([(.085,0),(.09,-.02),(.07,-.035)],'metal',W1,14)+lathe([(.06,-.03),(.105,-.06),(.125,-.11),(.115,-.165),(.07,-.205),(0,-.22)],'plastic',(1,1,.95) if on else (.80,.79,.74),16,EMIT if on else GLOSS)
# ---- heating ----
def radiator(n=10, tint=(.86,.85,.80)):
    sec = []
    for s in (-1,1): sec.append(lathe([(0,.0),(.022,.006),(.030,.03),(.026,.06),(.026,.44),(.030,.47),(.022,.50),(0,.505)],'metal_worn' if 0 else 'metal',tint,7,sz_=1.1).tess(.17).t(0,0,s*.042))
    sec += [box(.018,.40,.055,'metal',tint,.004,y=.05).tess(.2),tube([(-.05,.055,0),(.05,.055,0)],.024,'metal',tint,7,False),tube([(-.05,.45,0),(.05,.45,0)],.024,'metal',tint,7,False)]; s = join(sec); return join([s.t((i-(n-1)/2)*.094,0,0) for i in range(n)]+[box(.03,.16,.10,'metal',tint,.004,x=x,y=-.16) for x in (-n*.094/2+.09,n*.094/2-.09)])
def pipe(pts, r=.017, tint=(.86,.85,.80), n=8, seg=.4): return tube(pts,r,'metal',tint,n,True).tess(seg)
def valve(c=(.65,.10,.10)): return join([cyl(.022,.05,'metal',(.7,.68,.6),8,flags=METAL).r('z',90).t(.025,0,0),cyl(.007,.05,'steel',n=6,flags=METAL),lathe([(.022,.05),(.028,.055),(.028,.062),(.022,.067),(.018,.058)],'plastic',c,10)])
# ---- windows ----
def window(w=2.1, h=2.05, tint=W1, deep=.18, seed=0, ajar=False, flakes=()):
    """Paired Soviet casement: two glazing layers, narrow bay with a fortochka on top. Origin: middle of the opening's sill, z=0 inner face of the frame, outside is -Z."""
    r = np.random.default_rng(seed); o = []; X = [-w/2,-w/2+w*.37,-w/2+w*.63,w/2] if 0 else [-w/2,-w/2+w*.385,-w/2+w*.77,w/2]; mt = 'paintwood_chip' if seed%3==0 else 'paintwood'
    B = lambda a,b,c,d,z,t=.05,m='paintwood',g='x': box(b-a,d-c,t,m,tint,.005,x=(a+b)/2,y=c,z=z,grain=g).tess(.55)
    for z in (0,-deep):
        o += [B(-w/2,w/2,0,.055,z,.06,mt),B(-w/2,w/2,h-.055,h,z,.06),B(-w/2,-w/2+.055,.05,h-.05,z,.06,mt,'y'),B(w/2-.055,w/2,.05,h-.05,z,.06,'paintwood','y')]+[B(x-.035,x+.035,.05,h-.05,z,.06,'paintwood','y') for x in X[1:3]]
        for i in range(3):
            a,b = X[i]+(.055 if i==0 else .035),X[i+1]-(.055 if i==2 else .035); cuts = [(.055,h-.055)] if i<2 else [(.055,h*.66),(h*.66+.05,h-.055)]
            if i == 2: o.append(B(a,b,h*.66,h*.66+.05,z,.06))
            for k,(c,d) in enumerate(cuts):
                f = .042; S = [B(a,b,c,c+f,.012,.045,mt),B(a,b,d-f,d,.012,.045),B(a,a+f,c+f,d-f,.012,.045,'paintwood','y'),B(b-f,b,c+f,d-f,.012,.045,'paintwood','y')]; g = card('glass',b-a-2*f+.01,d-c-2*f+.01,seg=.6,uvrot=0,flags=GLASS).t((a+b)/2,(c+d)/2,.01); g.F &= ~CUT; sash = join(S+[g])
                if z == 0:
                    sash = sash+box(.016,.085,.012,'steel',(.85,.75,.5),.003,x=(b-f/2) if i!=1 else a+f/2,y=(c+d)/2-.04,z=.042,flags=METAL)+box(.05,.012,.012,'steel',(.85,.75,.5),.003,x=((b-f/2) if i!=1 else a+f/2)+(-.02 if i!=1 else .02),y=(c+d)/2+.0,z=.052,flags=METAL)
                if ajar and i==2 and k==1: hx = b if z==0 else b; sash = sash.t(-hx,0,0).r('y',(38 if z==0 else 0)).t(hx,0,0)
                o.append(sash.t(0,0,z))
    for a,x,y,s in flakes: o.append(card(a,s,s,seg=.5,flags=TWO).r('z',r.random()*60).t(x,y,.0205))
    return join(o)
def sill(w=2.3, d=.42): return box(w,.035,d,'paintwood_chip',W1,.008).tess(.2)
def curtain(w=.55, h=2.35, c=(.72,.66,.50), folds=6, seed=0):
    r = np.random.default_rng(seed); n = folds*8; X = np.linspace(-w/2,w/2,n+1); Y = np.linspace(0,h,8); P,U,N,I = [],[],[],[]; ph = r.random()*6
    for y in Y:
        k = .5+.5*(1-y/h); z = .045*np.sin(X/w*folds*2*math.pi+ph+.25*math.sin(y*2))*(k*.6+.5)+.012*np.sin(X*37+y*3); P += [(x*(1-.10*math.sin(y/h*3.1)),y,q) for x,q in zip(X,z)]; U += [(x*1.8/.45,y/.45) for x in X]
    m = n+1; I = [t for j in range(7) for i in range(n) for t in ((j*m+i,j*m+i+1,(j+1)*m+i),(j*m+i+1,(j+1)*m+i+1,(j+1)*m+i))]; o = M(P,[(0,0,1)]*len(P),U,I,'linen',c,TWO); o.normals(); return o
def rail(w=2.8): return tube([(-w/2,0,0),(w/2,0,0)],.012,'metal',(.75,.72,.62),6).tess(.5)+join([tube([(x,0,0),(x,.02,-.11)],.006,'metal',(.75,.72,.62),5) for x in (-w/2+.1,0,w/2-.1)])
def blind(w=.115, h=2.3, c=(.92,.82,.72)): return box(w,h,.0015,'linen',c,.0004).tess(.5)
# ---- doors ----
def door_leaf(w=.9, h=2.04, tint=W1, style='panel', gl=False, mat='paintwood', handle=True, right=False):
    """Hinge edge at x=0, leaf extends to +x, 40 mm thick and centred on z=0."""
    B = lambda a,b,c,d,t=.04,m=mat,g='y',tt=tint: box(b-a,d-c,t,m,tt,.004,x=(a+b)/2,y=c,grain=g).tess(.45); s = .115; o = [B(0,s,0,h),B(w-s,w,0,h),B(s,w-s,0,.20,g='x',m='paintwood_chip' if mat=='paintwood' else mat),B(s,w-s,h-s,h,g='x')]
    if style == 'flush': o = [B(0,w,0,h)]
    elif gl: o += [B(s,w-s,.92,1.04,g='x'),B(s,w-s,.20,.92,.02)]; g = card('glass',w-2*s+.02,h-s-1.04+.02,seg=.6,flags=GLASS|TWO).t(w/2,(1.04+h-s)/2,0); g.F &= ~CUT; o += [g]+[box(.022,h-s-1.04,.02,mat,tint,.003,x=w/2,y=1.04,grain='y').tess(.5)]
    else: o += [B(s,w-s,.92,1.05,g='x'),B(s,w-s,.20,.92,.018),B(s,w-s,1.05,h-s,.018)]
    if handle:
        for z in (-1,1): x = w-.055; o += [box(.038,.19,.006,'steel',(.86,.80,.62),.002,x=x,y=.93,z=z*.022,flags=METAL),tube([(x,1.05,z*.022),(x,1.05,z*.062),(x-.02,1.052,z*.068),(x-.115,1.045,z*.066)],.0085,'steel',(.80,.80,.80),7,flags=METAL)]
        o += [card('grime',.34,.42,seg=.5).t(w-.13,1.05,.0206),card('grime',.34,.42,seg=.5).r('y',180).t(w-.13,1.05,-.0206)]
    o += [card('scuff0',w-.02,.17,seg=.5,sub=(.1,0,.62,1)).t(w/2,.09,.0207),card('scuff1',w-.02,.17,seg=.5,sub=(.2,0,.7,1)).r('y',180).t(w/2,.09,-.0207)]
    o += [cyl(.009,.09,'steel',n=6,flags=METAL).t(0,y,.022) for y in (.22,1.72)]; return join(o)
def door_frame(w=.9, h=2.05, d=.2, tint=W1, tr=0):
    """Lining + architraves for an opening centred on x=0 with wall centre at z=0. tr: glazed transom height."""
    H = h+tr; B = lambda *a,**k: box(*a,'paintwood',tint,.004,**k).tess(.45); o = [B(.035,H,d+.01,x=s*(w/2+.0175),grain='y') for s in (-1,1)]+[B(w+.07,.035,d+.01,y=H)]+[B(.085,H+.09,.018,x=s*(w/2+.045),z=z*(d/2+.009),grain='y') for s in (-1,1) for z in (-1,1)]+[B(w+.005,.085,.018,y=H+.005,z=z*(d/2+.009)) for z in (-1,1)]+[box(w,.018,d+.02,'darkwood',(.40,.26,.17),.005).tess(.4)]
    if tr: g = card('glass',w,tr-.05,seg=.5,flags=GLASS|TWO).t(0,h+.05+(tr-.05)/2,0); g.F &= ~CUT; o += [B(w,.05,d*.6,y=h),g,B(.03,tr-.05,.04,y=h+.05,grain='y')]
    return join(o)
# ---- sanitary ----
def squat():   # enamelled cast-iron pan set flush in a tiled step
    c = (.86,.84,.78); rim = lathe([(.10,-.16),(.12,-.10),(.185,-.012),(.205,.004),(.24,.006),(.25,0)],'ceramic',c,22,TWO,sx=.78,sz_=1.12); hole = lathe([(.0,-.30),(.055,-.29),(.06,-.18),(.10,-.16)],'ceramic',(.36,.27,.18),16,TWO,sx=.9,sz_=1.1); f = [box(.115,.022,.26,'metal_worn',(.62,.60,.55),.008,x=s*.215,y=.0).tess(.1)+join([box(.09,.006,.008,'metal_worn',(.40,.36,.32),.002,x=s*.215,y=.022,z=-.10+i*.028) for i in range(8)]) for s in (-1,1)]; return join([rim,hole]+f)
def cistern(tint=(.62,.76,.62)): return join([box(.44,.30,.19,'metal_worn',(.80,.79,.74),.03,y=2.02,z=.10).tess(.2),box(.46,.03,.21,'metal_worn',(.80,.79,.74),.01,y=2.32,z=.10),tube([(0,2.03,.10),(0,1.9,.10),(0,.34,.10),(0,.26,.14),(0,.22,.22)],.026,'metal_worn',tint,9).tess(.4),tube([(.19,2.2,.21),(.20,2.0,.215),(.195,1.42,.215)],.0025,'steel',n=4,flags=METAL),lathe([(0,0),(.013,.006),(.016,.05),(.006,.075),(0,.08)],'plastic',W1,8).t(.195,1.345,.215)])
def urinal(): return lathe([(.0,.02),(.06,.0),(.12,.02),(.155,.12),(.165,.28),(.15,.46),(.135,.48),(.12,.44),(.13,.28),(.115,.12),(.05,.055),(0,.05)],'ceramic',W1,18,TWO,sz_=.85).t(0,.52,.10)+box(.34,.62,.05,'ceramic',W1,.02,y=.48,z=.02).tess(.2)+tube([(0,1.08,.035),(0,1.5,.035)],.011,'steel',n=6,flags=METAL)
def sink(): return lathe([(0,-.155),(.04,-.15),(.15,-.11),(.225,-.02),(.245,.0),(.285,.0),(.29,-.02),(.24,-.13),(.12,-.19),(0,-.2)],'ceramic',W1,22,TWO,sz_=.80).t(0,.82,.23)+box(.54,.11,.05,'ceramic',W1,.018,y=.77,z=.025).tess(.2)+tube([(0,.63,.23),(0,.48,.23),(0,.42,.2),(0,.44,.12),(0,.44,.0)],.02,'plastic',(.80,.79,.74),8)+tap().t(0,.88,.03)
def tap(): return join([tube([(0,0,0),(0,.05,.02),(0,.10,.05),(0,.115,.10),(0,.10,.145),(0,.075,.15)],.010,'steel',n=8,flags=METAL),box(.13,.03,.035,'steel',b=.008,y=-.012,z=.005,flags=METAL)]+[lathe([(.0,.05),(.012,.05),(.022,.042),(.022,.03),(.010,.024),(.010,0)],'steel',c,8,flags=METAL).t(s*.055,.015,.005) for s,c in ((-1,(1,.8,.78)),(1,(.78,.86,1)))])
def mirror(w=.5, h=.7): return box(w,h,.006,'steel',(1.1,1.12,1.12),.002,flags=METAL|GLOSS)+join([box(.02,.02,.01,'steel',b=.002,x=x,y=y,z=.003,flags=METAL) for x in (-w/2+.05,w/2-.05) for y in (0,h-.02)])
def bin_(c=(.35,.36,.35), mat='metal_worn'): return lathe([(0,.012),(.105,.012),(.115,0),(.118,0),(.15,.30),(.156,.305),(.150,.31),(.143,.30),(.112,.02),(0,.02)],mat,c,16,TWO)
def bucket(): return lathe([(0,.0),(.095,.0),(.10,.008),(.135,.26),(.143,.265),(.134,.27),(.095,.015),(0,.012)],'steel',(.75,.76,.77),16,TWO|METAL)+tube([(.137*math.cos(t),.26-.10*math.sin(t),.137*0+.10*math.sin(t)) for t in np.linspace(0,3.14,9)],.003,'steel',n=4,flags=METAL)
def mop(): return tube([(0,0,0),(0,1.25,0)],.012,'plywood',(.66,.48,.30),7).tess(.4)+box(.34,.03,.045,'plywood',(.60,.45,.30),.006,y=0)+box(.42,.02,.12,'linen',(.42,.40,.36),.008,y=-.008).tess(.06).warp(lambda P:P+np.stack([0*P[:,0],.012*np.sin(P[:,0]*40)*np.cos(P[:,2]*50),.02*np.sin(P[:,0]*21)],1))
# ---- small fixtures ----
def switch(n=1): return join([box(.08,.08,.022,'plastic',CREAM,.006,x=(i-(n-1)/2)*.084) .r('x',0)+box(.05,.05,.008,'plastic',W1,.003,x=(i-(n-1)/2)*.084,y=.015,z=.013).r('x',0) for i in range(n)])
def socket(): return lathe([(0,.024),(.030,.024),(.036,.030),(.042,.026),(.044,0)],'plastic',CREAM,14).r('x',90)+join([cyl(.004,.002,'plastic',BLACK,6).r('x',90).t(s*.0095,0,.024) for s in (-1,1)])
def junction(): return lathe([(0,.03),(.038,.028),(.044,.018),(.044,0)],'plastic',W1,12).r('x',90)
def clock():   # quartz wall clock, 10:52
    hand = lambda deg,l,w_,z,c: box(w_,l,.0012,'plastic',c,.0003,y=-.022).t(0,0,z).r('z',-deg)
    return disc('clock',.152,36,.02,GLOSS).t(0,0,.033)+lathe([(.172,0),(.172,.030),(.165,.048),(.152,.048),(.150,.030)],'plastic',(.35,.20,.12),36,GLOSS).r('x',90)+hand(326,.095,.009,.036,BLACK)+hand(312,.140,.006,.0385,BLACK)+hand(171,.150,.0018,.0405,(.70,.08,.06))+cyl(.007,.004,'plastic',BLACK,10).r('x',90).t(0,0,.0385)
def bell(): return join([lathe([(0,.075),(.03,.074),(.075,.05),(.085,.02),(.08,.015)],'metal',(.72,.09,.08),16,flags=GLOSS).r('x',90),box(.10,.13,.035,'plastic',(.18,.18,.18),.006,y=-.17,z=.02),cyl(.008,.09,'steel',n=6,flags=METAL).r('x',90)])
def speaker(): return box(.26,.34,.12,'darkwood',(.38,.24,.15),.006)+box(.22,.26,.006,'jersey',(.45,.40,.30),.002,y=.05,z=.061)
def extinguisher(): return join([lathe([(0,0),(.062,0),(.07,.008),(.07,.36),(.06,.40),(.028,.43),(.022,.45),(.022,.47),(0,.475)],'metal',(.74,.06,.05),16,GLOSS),box(.03,.05,.03,'plastic',BLACK,.005,y=.47),tube([(0,.50,.01),(.0,.53,.06),(0,.525,.11)],.006,'metal',BLACK,5),tube([(.0,.505,.01),(0,.56,.05),(0,.565,.10)],.006,'metal',(.6,.05,.05),5),tube([(.02,.49,0),(.10,.47,.0),(.115,.34,.01),(.10,.16,.02)],.010,'plastic',BLACK,7),lathe([(.010,0),(.024,.09),(.021,.09)],'plastic',BLACK,8,TWO).t(.10,.06,.02),lathe([(.0712,.13),(.0714,.30)],'paper',(.92,.90,.82),16)])
def hydrant(): return box(.60,.66,.20,'metal_worn',(.80,.80,.77),.006,z=.10).tess(.25)+box(.54,.60,.004,'metal',(.84,.84,.81),.002,y=.03,z=.201).tess(.25)+card('sign_pk',.20).t(0,.45,.2042)+tube([(.20,.30,.203),(.20,.30,.225),(.20,.40,.225),(.20,.40,.203)],.005,'steel',n=5,flags=METAL)
def elbox(): return box(.42,.58,.14,'plastic',(.56,.59,.57),.005,z=.07).tess(.12)+box(.37,.53,.006,'plastic',(.60,.63,.61),.003,y=.025,z=.141).tess(.12)+card('sign_volt',.15).t(0,.42,.1482)+cyl(.012,.012,'steel',n=8,flags=METAL).r('x',90).t(.15,.3,.146)
def vent(w=.28): return box(w,w,.02,'plastic',CREAM,.004)+join([box(w-.05,.006,.012,'plastic',(.35,.34,.31),.002,y=.03+i*.022,z=.008) for i in range(int((w-.05)/.022))])
def exitbox(): return box(.42,.16,.07,'plastic',W1,.008,y=-.08,z=.035)+card('exit',.40,.143,emit=1.4).t(0,0,.0712)
def framed(art, w, frame=(.40,.25,.15), fw=.028, glass=False, back=True):
    a = L.art[art]; h = w*a['px'][1]/a['px'][0]; F = lambda W,H,x,y,g: box(W,H,.022,'veneer',frame,.004,x=x,y=y,grain=g).tess(.5); return join([card(art,w,h,seg=.35,flags=GLOSS if glass else 0).t(0,0,.012),F(w+2*fw,fw,0,h/2,'x'),F(w+2*fw,fw,0,-h/2-fw,'x'),F(fw,h,-w/2-fw/2,-h/2,'y'),F(fw,h,w/2+fw/2,-h/2,'y')]).t(0,0,.011)
def cable(pts, w=.012, c=W1): return join([box(abs(b[0]-a[0])+w if abs(b[0]-a[0])>abs(b[1]-a[1]) else w, abs(b[1]-a[1])+w if abs(b[1]-a[1])>=abs(b[0]-a[0]) else w,.009,'plastic',c,.002,x=(a[0]+b[0])/2,y=min(a[1],b[1])-w/2,z=.0045).tess(.6) for a,b in zip(pts,pts[1:])])
def skirting(l, tint=(.36,.22,.14), h=.07, mat='paintwood_chip'): return box(l,h,.018,mat,tint,.005,z=.009,faces='xXYZ').tess(.33)
def globe(): 
    a = L.art['map_world']; u0,v0,u1,v1 = a['uv']; mx,my = a['px']; U0,U1,V0,V1 = u0+(u1-u0)*30/mx,u1-(u1-u0)*30/mx,v0+(v1-v0)*66/my,v1-(v1-v0)*34/my; s = lathe([(.13*math.cos(t),.13*math.sin(t)) for t in np.linspace(-1.5,1.5,17)],'plain',(1,1,1),24,GLOSS); n = 25; j = np.arange(len(s.P)); lon = (j%n)/24; lat = (j//n)/16; s.U = np.stack([U0+(U1-U0)*(1-lon),V1+(V0-V1)*lat],1); s.F |= ART; s.C[:,3] = a['p']; s.C[:,:3] = 1; s.A[:] = a['avg']
    return s.r('z',-23).t(0,.21,0)+tube([(.148*math.sin(t+.4),.21+.148*math.cos(t+.4),0) for t in np.linspace(0,3.14,14)],.006,'plastic',BLACK,6)+lathe([(0,.03),(.02,.03),(.03,.015),(.09,.008),(.095,0)],'plastic',BLACK,16)+tube([(.02,.03,0),(.0,.06,0)],.008,'plastic',BLACK,6)
def pot(c=(.62,.32,.20), r=.09, h=.15): return lathe([(0,0),(r*.68,0),(r*.7,.004),(r*.94,h*.82),(r*1.04,h*.82),(r*1.04,h),(r*.95,h),(r*.92,h*.88),(0,h*.88)],'plastic',c,16,TWO)+lathe([(0,h*.885),(r*.9,h*.87)],'soil',n=12)+lathe([(0,.004),(r*.9,.004),(r*1.05,.018),(r*1.08,.018)],'plastic',c,14,TWO)
def violet(seed=0):
    r = np.random.default_rng(seed); o = [pot((.58,.30,.19) if seed%2 else (.80,.78,.70),.075,.12)]
    for i in range(22): a = i*2.4; l = .05+.06*(i/22); q = lathe([(0,.0),(.022,.004),(.028,.002)],'leather',(.16,.30+.08*r.random(),.13),7,TWO,sz_=1.25).r('x',28+30*(1-i/22)).t(0,.10+.05*(1-i/22),l).r('y',math.degrees(a)); o.append(q)
    for i in range(8): o.append(lathe([(0,.003),(.011,.0)],'plain',((.55,.25,.65),(.90,.55,.65))[seed%2],6,TWO).r('x',20*r.normal()).t(.035*r.normal(),.165+.02*r.random(),.035*r.normal()))
    return join(o)
def spider(seed=0):   # chlorophytum: long arching blades
    r = np.random.default_rng(seed); o = [pot((.55,.28,.18),.085,.14)]
    for i in range(34):
        a = r.random()*6.28; l = .20+.22*r.random(); up = .10+.13*r.random(); t = np.linspace(0,1,7); X = l*t; Y = .13+up*4*t*(1-t*.86)-.16*t**3; w = .011*np.sin(np.clip(t*1.05+.12,0,1)*3.14)**.6+.001; P = np.stack([np.concatenate([w,-w]),np.concatenate([Y,Y]),np.concatenate([X,X])],1); I = [q for k in range(6) for q in ((k,k+7,k+1),(k+1,k+7,k+8))]; m = M(P,[(0,1,0)]*14,P[:,[2,0]]*4,I,'plain',(.36+.12*r.random(),.52+.08*r.random(),.26),TWO); m.normals(); o.append(m.r('y',math.degrees(a)))
    return join(o)
# ---- informatics ----
def crt(k, tint=(.80,.77,.68)):
    g = box(.40,.34,.05,'plastic',tint,.014,y=.075,z=.15).tess(.2)+box(.34,.29,.30,'plastic',tint,.03,y=.095,z=-.02).tess(.2).warp(lambda P: P*np.stack([np.where(P[:,2]<-.1,.74,1),np.where(P[:,2]<-.1,.86,1),0*P[:,0]+1],1)); s = card(f'screen{k}' if k is not None else 'screen3',.305,.228,seg=.08,emit=1.1 if k is not None else 0,tint=(1,1,1) if k is not None else (.35,.38,.36),flags=GLOSS).warp(lambda P:P+np.stack([0*P[:,0],0*P[:,0],.007*(1-(P[:,0]/.16)**2)*(1-(P[:,1]/.12)**2)],1)).t(0,.262,.1762); bz = join([box(a,b,.018,'plastic',tint,.005,x=x,y=y,z=.181) for a,b,x,y in ((.40,.032,0,.115),(.40,.032,0,.375),(.044,.24,-.178,.142),(.044,.24,.178,.142))]); return join([g,s,bz,lathe([(0,.02),(.09,.02),(.125,.006),(.125,0)],'plastic',tint,18),lathe([(.05,.02),(.05,.08)],'plastic',tint,12),box(.012,.006,.003,'plastic',(.3,.9,.3),.001,x=.15,y=.095,z=.178,flags=EMIT if k is not None else 0,emit=0)]+[box(.022,.008,.004,'plastic',(.7,.67,.6),.002,x=-.05+i*.03,y=.095,z=.178) for i in range(4)]+[box(.20-.004*i,.0045,.004,'plastic',(.16,.15,.13),.001,y=.20+i*.0125,z=-.1702) for i in range(9)]+[box(.004,.003,.13,'plastic',(.16,.15,.13),.001,x=-.09+i*.012,y=.3845,z=.03) for i in range(16)])
def tower(tint=(.80,.77,.68)): return join([box(.19,.42,.42,'plastic',tint,.008).tess(.25),box(.155,.042,.004,'plastic',(.76,.73,.64),.002,y=.345,z=.211),box(.135,.012,.004,'plastic',(.55,.52,.46),.001,y=.36,z=.213),box(.10,.026,.004,'plastic',(.70,.67,.58),.002,y=.285,z=.211),box(.09,.004,.004,'plastic',BLACK,.001,y=.297,z=.213),cyl(.012,.006,'plastic',(.70,.67,.58),10).r('x',90).t(0,.20,.21),box(.006,.004,.003,'plastic',(.3,.95,.3),.001,x=.04,y=.22,z=.211,flags=EMIT)]+[box(.12,.004,.003,'plastic',(.45,.43,.38),.001,y=.05+i*.014,z=.211) for i in range(7)])
def keyboard(tint=(.82,.79,.70)):
    o = [box(.45,.022,.165,'plastic',tint,.006).tess(.2)]
    for j in range(5): o += [box(.0165 if not(j==4 and 3<i<10) else .0165,.007,.0165,'plastic',tint if 0<i<14 and j else (.68,.66,.60),.002,x=-.205+i*.0195,y=.021,z=-.050+j*.0195) for i in range(15) if not (j==4 and 4<=i<=9)]+[box(.0165,.007,.0165,'plastic',tint,.002,x=.115+i*.0195,y=.021,z=-.050+j*.0195) for i in range(5)]
    return join(o+[box(.112,.007,.0165,'plastic',tint,.002,x=-.078,y=.021,z=.028)])
def mouse(tint=(.82,.79,.70)): return box(.058,.032,.10,'plastic',tint,.014).tess(.03)+box(.21,.003,.18,'jersey',(.12,.18,.36),.001,y=-.004)+tube([(0,.012,-.05),(.015,.003,-.10),(.02,.003,-.16),(-.01,.003,-.22),(-.05,.003,-.27),(-.12,.003,-.30)],.0018,'plastic',(.42,.40,.36),4)
def comp_desk(w=.9): V = lambda *a,**k: box(*a,'beech',(.72,.55,.36),.003,**k).tess(.35); return join([V(w,.022,.66,y=.728),V(.018,.728,.60,x=-w/2+.02),V(.018,.728,.60,x=w/2-.02),V(w-.05,.30,.016,y=.40,z=-.27),V(w-.06,.016,.30,y=.645,z=.15)])
# ---- cloakroom ----
def rack(w=2.4): f = (.36,.44,.42); return join([tube([(x,0,0),(x,1.72,0)],.018,'metal_worn',f,6).tess(.5) for x in (-w/2,0,w/2)]+[tube([(x,.02,-.24),(x,.02,.24)],.014,'metal_worn',f,5) for x in (-w/2,0,w/2)]+[tube([(-w/2,y,0),(w/2,y,0)],.012,'metal_worn',f,6).tess(.5) for y in (1.70,1.50,.30)]+[tube([(-w/2+.1+i*(w-.2)/11,1.50,0),(-w/2+.1+i*(w-.2)/11,1.49,s*.05),(-w/2+.1+i*(w-.2)/11,1.52,s*.085)],.004,'steel',n=4,flags=METAL) for i in range(12) for s in (-1,1)])
def grille(w, h, fr=(.36,.44,.42)):
    o = [tube(p,.014,'metal_worn',fr,4,sq=True).tess(.5) for p in ([(-w/2,0,0),(w/2,0,0)],[(-w/2,h,0),(w/2,h,0)],[(-w/2,0,0),(-w/2,h,0)],[(w/2,0,0),(w/2,h,0)])]; nx,ny = max(1,round(w/.64)),max(1,round(h/.64)); return join(o+[card('grille',w/nx,h/ny,seg=.7,flags=TWO|METAL).t(-w/2+(i+.5)*w/nx,(j+.5)*h/ny,0) for i in range(nx) for j in range(ny)])
def bars(w, h, c=(.30,.42,.40)): n = int(w/.11); return join([tube([(-w/2+i*w/n,0,0),(-w/2+i*w/n,h,0)],.007,'metal_worn',c,5).tess(.6) for i in range(n+1)]+[box(w,.03,.012,'metal_worn',c,.002,y=y).tess(.6) for y in (0,h*.5,h-.03)])
# ---- gym ----
def wallbars(w=.9, h=2.6): return join([box(.045,h,.11,'darkwood',(.62,.40,.22),.006,x=s*w/2,z=.09,grain='y').tess(.5) for s in (-1,1)]+[tube([(-w/2,.18+i*.165,.10),(w/2,.18+i*.165,.10)],.017,'plywood',(.78,.56,.34),7,False).s(1,1,1).tess(.5) for i in range(int((h-.25)/.165)+1)])
def hoop():
    b = box(1.8,1.05,.03,'paintwood_chip',(.90,.90,.88),.004,y=-.15).tess(.35); m = join([box(a,c,.004,'paintwood',(.10,.10,.12),.001,x=x,y=y,z=.017) for a,c,x,y in ((1.8,.05,0,-.15),(1.8,.05,0,.85),(.05,1.05,-.875,-.15),(.05,1.05,.875,-.15),(.59,.05,0,.0),(.59,.05,0,.42),(.05,.42,-.27,.02),(.05,.42,.27,.02))]); r = tube([(.225*math.cos(t),0,.375+.225*math.sin(t)) for t in np.linspace(0,6.283,21)],.010,'metal_worn',(.80,.26,.08),6,False); net = join([tube([(.225*math.cos(t),0,.375+.225*math.sin(t)),(.19*math.cos(t+.26*s),-.14,.375+.19*math.sin(t+.26*s)),(.13*math.cos(t+.5*s),-.30,.375+.13*math.sin(t+.5*s)),(.14*math.cos(t+.72*s),-.42,.375+.14*math.sin(t+.72*s))],.0035,'linen',W1,3,False) for t in np.linspace(0,6.283,13)[:-1] for s in (-1,1)]); fr = join([tube([(x,.6,-.02),(x*.8,.6,-1.0)],.02,'metal_worn',(.35,.38,.40),6) for x in (-.6,.6)]+[tube([(x,-.05,-.02),(x*.8,.5,-1.0)],.016,'metal_worn',(.35,.38,.40),6) for x in (-.6,.6)]); return join([b,m,r,net,fr])
def goat(): return join([box(.34,.32,.62,'leather',(.46,.24,.13),.09,y=.92).tess(.1)]+[tube([(x*.12,.95,z*.2),(x*.24,0,z*.32)],.022,'metal_worn',(.55,.57,.55),7) for x in (-1,1) for z in (-1,1)])
def mat(): return box(1.9,.07,.95,'leather',(.18,.28,.42),.02).tess(.25)
def gbench(): return join([box(3.4,.035,.24,'darkwood',(.68,.44,.24),.006,y=.265).tess(.4),box(3.3,.08,.05,'darkwood',(.60,.38,.20),.006,y=.07).tess(.5)]+[box(.06,.27,.24,'darkwood',(.60,.38,.20),.008,x=x) for x in (-1.4,0,1.4)])
def ball(c=(.72,.32,.13), r=.12): return hero('dirty_football').s(r/.11).paint(c)
def medball(c=(.36,.20,.13)): return lathe([(.13*math.cos(t),.13+.13*math.sin(t)) for t in np.linspace(-1.57,1.57,12)],'leather',c,18)
def rope(h): return tube([(0,y,.01*math.sin(y*3)) for y in np.linspace(.35,h,14)],.018,'linen',(.66,.56,.40),7)+lathe([(0,0),(.03,.01),(.034,.08),(.02,.12),(.0,.13)],'leather',(.4,.25,.15),8).t(0,.25,0)
# ---- canteen ----
def ctable(): return join([box(1.5,.022,.75,'beech',(.86,.82,.70),.004,y=.72).tess(.3),box(1.504,.016,.754,'metal',(.55,.55,.55),.003,y=.722,flags=METAL)]+[tube([(s*.62,0,.30),(s*.62,.71,.26),(s*.62,.71,-.26),(s*.62,0,-.30)],.013,'metal_worn',(.70,.71,.70),6) for s in (-1,1)])
def cbench(): return join([box(1.45,.026,.27,'beech',(.80,.62,.40),.005,y=.42).tess(.35)]+[tube([(s*.55,0,.11),(s*.55,.415,.09),(s*.55,.415,-.09),(s*.55,0,-.11)],.012,'metal_worn',(.70,.71,.70),6) for s in (-1,1)])
def plate(c=W1): return lathe([(0,.004),(.06,.004),(.075,.010),(.108,.022),(.110,.020),(.07,.002),(0,0)],'ceramic',c,20,TWO)
def glass_cup(tea=True): o = lathe([(.030,.0),(.031,.004),(.036,.10),(.0345,.10),(.029,.007)],'plain',(.9,.95,.95),12,GLASS|TWO); o.C[:,3] = 255; return o+(lathe([(0,.008),(.0285,.008),(.0325,.07),(0,.07)],'plain',(.42,.18,.05),12,GLOSS) if tea else 0)
def tray(c=(.42,.28,.20)): return box(.45,.012,.33,'plastic',c,.006).tess(.2)+join([box(a,.022,b,'plastic',c,.005,x=x,z=z) for a,b,x,z in ((.45,.012,0,.16),(.45,.012,0,-.16),(.012,.33,.22,0),(.012,.33,-.22,0))])
def counter(w): return join([box(w,.9,.6,'metal',(.76,.77,.76),.006,y=.05).tess(.35),box(w+.04,.03,.66,'steel',(.86,.87,.88),.004,y=.95,flags=METAL).tess(.35)]+[tube([(-w/2,.86,z),(w/2,.86,z)],.013,'steel',n=7,flags=METAL).tess(.5) for z in (.38,.46,.54)]+[tube([(x,.86,.54),(x,.80,.42),(x,.80,.30)],.01,'steel',n=5,flags=METAL) for x in (-w/2+.2,0,w/2-.2)])
# ---- holiday ----
def xmas(h=2.3, seed=4):
    r = np.random.default_rng(seed); o = [tube([(0,.05,0),(0,h,0)],.025,'bark',(.35,.26,.20),7),box(.5,.05,.06,'darkwood',(.45,.3,.2),.004),box(.06,.05,.5,'darkwood',(.45,.3,.2),.004)]; y = .42; k = 0
    while y < h-.05:
        l = (h-y)/h*.95+.12; n = max(4,int(11*l+3))
        for i in range(n): a = (i/n*360+k*37+12*r.normal()); L_ = l*(.9+.2*r.random()); o.append(card('fir',L_*.62,L_,seg=9,flags=TWO).t(0,L_/2,0).r('y',25*r.normal()).r('x',98+10*r.normal()).t(0,y,0).r('y',a))
        y += .13+.03*r.random(); k += 1
    for i in range(46): y = .35+r.random()*(h-.7); l = ((h-y)/h*.95+.12)*(.72+.22*r.random()); a = r.random()*6.28; c = ((.80,.08,.08),(.85,.65,.15),(.12,.25,.65),(.75,.76,.80),(.10,.45,.22))[i%5]; q = .022+.018*r.random(); o.append(lathe([(q*math.cos(t),q*math.sin(t)) for t in np.linspace(-1.57,1.57,8)]+[(.005,q*1.2)],'plastic',c,10,METAL|GLOSS).t(l*math.cos(a),y-.05,l*math.sin(a)))
    for i in range(16): y = .5+r.random()*(h-1.); l = ((h-y)/h*.95+.12)*.8; a = r.random()*360; o.append(card('tinsel',.10,.45,seg=.3,flags=TWO|METAL).t(l,y-.1,0).r('y',a))
    o.append(lathe([(0,.0),(.03,.02),(.02,.05),(.04,.10),(.015,.17),(.006,.30),(0,.31)],'plastic',(.80,.10,.08),12,METAL|GLOSS).t(0,h-.05,0)); return join(o)
def tinsel(p0, p1, sag=.25, w=.10, c=(1.25,1.25,1.3)):
    a,b = np.array(p0,float),np.array(p1,float); n = max(3,int(np.linalg.norm(b-a)/.35)); o = []; q = lambda t: a+(b-a)*t+np.array([0,-sag*4*t*(1-t),0]); d = b-a; yaw = math.degrees(math.atan2(-d[2],d[0]))
    for i in range(n):
        s,e = q(i/n),q((i+1)/n); L_ = np.linalg.norm(e-s); pit = math.degrees(math.atan2(e[1]-s[1],math.hypot(e[0]-s[0],e[2]-s[2])))
        for tw_ in (0,90): o.append(card('tinsel',w,L_*1.02,seg=.4,flags=TWO|GLOSS,tint=c).r('y',tw_).r('z',-90).r('z',pit).r('y',yaw).t(*((s+e)/2)))
    return join(o)
# ---- outside ----
def birch(h=9, seed=0):
    r = np.random.default_rng(seed); o = []
    def br(p,d,l,rad,dep):
        n = 7 if dep==0 else 4; P = [np.array(p,float)]; d = np.array(d,float)
        for i in range(n): d = d+r.normal(size=3)*(.05 if dep==0 else .14)+np.array([0,-.02*dep,0]); d /= np.linalg.norm(d); P.append(P[-1]+d*l/n)
        o.append(tube(P,np.linspace(rad,rad*(.30 if dep==0 else .25),n+1),'bark',(.86,.85,.82) if dep<2 else (.25,.20,.18),7 if dep==0 else 5,False).tess(1.2))
        if dep < 2:
            for k in range(11 if dep==0 else 4): t = .30+.68*r.random() if dep==0 else .3+.7*r.random(); i = min(n-1,int(t*n)); q = P[i]+(P[i+1]-P[i])*(t*n-i); a = r.random()*6.28; br(q,[math.cos(a)*.8,.75 if dep==0 else .3,math.sin(a)*.8],l*(.36*(1.2-t) if dep==0 else .55),rad*(.36 if dep==0 else .5),dep+1)
        else:
            for k in range(3): L_ = .8+.6*r.random(); o.append(card('twig',L_,L_,seg=9,flags=TWO).t(0,L_/2,0).r('z',r.normal()*50).r('y',r.random()*180).t(*P[-1-k]))
    br((0,0,0),(0,1,0),h,.13,0); return join(o)
def fence(w=2.5): return join([tube([(-w/2+i*w/12,.12,0),(-w/2+i*w/12,1.45,0)],.010,'metal_worn',(.20,.30,.26),4,sq=True) for i in range(13)]+[tube([(-w/2,y,0),(w/2,y,0)],.016,'metal_worn',(.20,.30,.26),4,sq=True) for y in (.25,1.30)]+[tube([(-w/2,0,0),(-w/2,1.55,0)],.035,'metal_worn',(.20,.30,.26),5)])
def goal(): c = (.80,.80,.76); return tube([(-1.5,0,0),(-1.5,2,0),(1.5,2,0),(1.5,0,0)],.04,'metal_worn',c,7)
def lamppost(): return tube([(0,0,0),(0,6.5,0),(0,7,.3),(0,7.1,1.1)],.07,'concrete' if 0 else 'metal_worn',(.62,.62,.60),8)+box(.22,.1,.5,'metal',(.6,.6,.6),.03,y=7.05,z=1.25)
