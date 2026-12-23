"""School No. 17, Thursday 23 December 2004, 10:52 - third lesson. Lays out every space and dresses it by hand.
x = east, z = south, y = up. Usage: school.py TEX_DIR MODELS.npz OUT_DIR"""
import sys
from props import *
F2, CH, T = 3.6, 3.3, .2
sc = Scene(); rnd = np.random.default_rng(1704); RG = rnd.random
OPEN = {}; ROOMS = {}
def opening(cell, side, a, b, y0, y1): OPEN.setdefault((cell,side),[]).append((min(a,b),max(a,b),y0,y1))
NRM = dict(N=(0,0,1),S=(0,0,-1),W=(1,0,0),E=(-1,0,0)); RY = dict(N=0,S=180,W=90,E=-90)
WH = ('whitewash',(.93,.92,.88))
STY = dict(
 corr1=dict(lower=('oilpaint',(.79,.85,.74),1.35),upper=WH,line=(.55,.70,.55)),
 corr2=dict(lower=('oilpaint',(.60,.68,.70),1.42),upper=('whitewash',(.93,.89,.82)),bands=[(1.42,1.62,(.86,.60,.36)),(1.70,1.79,(.86,.60,.36))]),
 green=dict(lower=('oilpaint',(.72,.80,.50),1.5),upper=('whitewash',(.84,.89,.66)),line=(.45,.58,.30)),
 beige=dict(lower=('woodpanel',(.66,.45,.26),1.2),upper=('whitewash',(.92,.87,.72)),line=(.35,.22,.13)),
 blue=dict(lower=('oilpaint_chip',(.52,.66,.76),1.55),upper=('whitewash',(.90,.91,.90)),line=(.25,.35,.48)),
 peach=dict(lower=('oilpaint',(.86,.72,.56),1.5),upper=('whitewash',(.94,.90,.82)),line=(.55,.35,.24)),
 plainw=dict(lower=('oilpaint',(.82,.83,.78),1.3),upper=WH),
 yellow=dict(lower=('oilpaint',(.90,.74,.34),1.6),upper=('whitewash',(.93,.90,.78)),line=(.50,.62,.30)),
 stair=dict(lower=('oilpaint_chip',(.44,.60,.52),1.55),upper=('whitewash_old',(.93,.93,.90)),line=(.20,.32,.27)),
 wc=dict(lower=('tile_wall',(.98,.97,.93),1.8),upper=('whitewash_old',(.80,.88,.84)),line=(.45,.58,.48)),
 gym=dict(lower=('oilpaint',(.42,.60,.50),1.9),upper=('whitewash',(.91,.90,.82)),line=(.85,.80,.55)),
 cant=dict(lower=('tile_wall',(.93,.97,.98),1.65),upper=('whitewash',(.95,.86,.70)),line=(.75,.40,.20)))
class Room:
    def __init__(s, cell, x0, x1, z0, z1, y0, h, style, floor, dens=46, ceil=('ceiling',(.95,.95,.92)), walls=None, skirt=(.36,.22,.14), cdens=22, fdens=None):
        s.c,s.x0,s.x1,s.z0,s.z1,s.y,s.h = cell,x0,x1,z0,z1,y0,h; s.S = {}; w,d = x1-x0,z1-z0; ROOMS[cell] = s
        for side,o,u,L_ in (('N',(x0,y0,z0),(1,0,0),w),('S',(x1,y0,z1),(-1,0,0),w),('W',(x0,y0,z1),(0,0,-1),d),('E',(x1,y0,z0),(0,0,1),d)):
            if walls and side not in walls: continue
            f = s.S[side] = sc.surf(cell,o,u,(0,1,0),L_,h,dens); f.holes = [(*sorted((s.s(side,a),s.s(side,b))),c,e) for a,b,c,e in OPEN.get((cell,side),[])]; paint(f,STY[style],h); n = NRM[side]
            low = sorted((a,b) for a,b,c,e in f.holes if c < .3); p = 0
            for a,b in low+[(L_,L_)]:
                if a-p > .02: q,r = f.world((p,0))[0],f.world((a,0))[0]; sc.solid(q[0],y0,q[2],r[0]-n[0]*.18,y0+h,r[2]-n[2]*.18) if n[0] else sc.solid(q[0],y0,q[2],r[0],y0+h,r[2]-n[2]*.18)
                if skirt and a-p > .06: k = max(1,round((a-p)/3)); l = (a-p)/k; [s.hang(side,lambda l=l:skirting(l,skirt),None,0,s_=p+(i+.5)*l,key=('skirt',round(l,2),skirt)) for i in range(k)]
                p = b
        if floor: s.F = sc.surf(cell,(x0,y0,z1),(1,0,0),(0,0,-1),w,d,fdens or dens); s.F.region(0,0,w,d,*floor[:2],rot=len(floor)>2 and floor[2]); sc.floors.append((x0,x1,z0,z1,y0))
        if ceil: s.C = sc.surf(cell,(x0,y0+h,z0),(1,0,0),(0,0,1),w,d,cdens); s.C.region(0,0,w,d,*ceil)
    def s(s, side, wc): return {'N':wc-s.x0,'S':s.x1-wc,'W':s.z1-wc,'E':wc-s.z0}[side]
    def hang(s, side, mesh, wc, y, off=0, s_=None, key=None, cl=0, turn=0):
        f = s.S[side]; p = f.world((s.s(side,wc) if s_ is None else s_, y),off)[0]; return sc.add(s.c,mesh,*p,ry=RY[side]+turn,key=key,cl=cl)
    def put(s, side, art, wc, y, w, h=None, ex=None, **k):
        f = s.S[side]; q = s.s(side,wc); f.put(art,q,y,w,h,**k)
        if ex: a = L.art[art]; exam(art,f.world((q,y))[0],NRM[side],w,h or w*a['px'][1]/a['px'][0],ex)
    def frame(s, side, art, wc, y, w, ex=None, col=(.40,.25,.15), glass=True): a = L.art[art]; s.hang(side,lambda:framed(art,w,col,glass=glass),wc,y,key=('fr',art,w,col)); ex and exam(art,s.S[side].world((s.s(side,wc),y),.03)[0],NRM[side],w,w*a['px'][1]/a['px'][0],ex)
    def fput(s, art, x, z, w, h=None, **k): s.F.put(art,x-s.x0,s.z1-z,w,h,**k)
    def cput(s, art, x, z, w, h=None, **k): s.C.put(art,x-s.x0,z-s.z0,w,h,**k)
def exam(art, p, n, w, h, title): sc.items.append(dict(art=art,p=[round(float(q),3) for q in p],n=[float(q) for q in n],w=round(w,3),h=round(h,3),t=title))
def paint(f, st, h):
    m,t,y = st['lower']; H = [(a,c,b,d) for a,b,c,d in f.holes]; f.region(0,0,f.w,y,m,t,H); lo = y
    for a,b,c in st.get('bands',[]):
        if a > lo: f.region(0,lo,f.w,a,*st['upper'],H)
        f.region(0,a,f.w,b,'oilpaint',c,H); lo = b
    f.region(0,lo,f.w,h,*st['upper'],H)
    if 'line' in st: f.region(0,y-.012,f.w,y+.018,'oilpaint',st['line'],H,lift=.0008,valid=False)
def wear(r, sides='NSWE', k=1.):
    """Scuffs along the skirting, cracks, flaked paint, leaks, tape residue - placed irregularly."""
    for sd in sides:
        if sd not in r.S: continue
        f = r.S[sd]; free = lambda a,b,y0,y1: all(b<h[0]-.05 or a>h[1]+.05 or y1<h[2]-.05 or y0>h[3]+.05 for h in f.holes) and a>.05 and b<f.w-.05; x = RG()*1.2
        while x < f.w-1:
            w = 1.3+RG()*1.6
            if free(x,x+w,0,.4) and RG() < .8*k: f.put(f'scuff{int(RG()*2)}',x+w/2,.07+.16,w,.32,flip=RG()<.5)
            x += w*(.8+RG()*1.1)
        for art,n,sz_,yr in (('crack0',.05,1.3,(1.5,2.7)),('crack1',.04,1.1,(1.8,2.7)),('peel0',.035,.5,(.3,1.3)),('peel1',.03,.42,(.25,1.2)),('peel2',.03,.46,(.3,1.4)),('tape',.06,.5,(1.3,2.1)),('grime',.10,1.5,(1.0,1.35))):
            for _ in range(rnd.poisson(n*f.w*k)):
                w = sz_*(.6+.7*RG()); h = w*(.7+.4*RG()) if 'grime'!=art else w*(.26+.10*RG()); x,y = w/2+RG()*(f.w-w),yr[0]+RG()*(yr[1]-yr[0])
                if free(x-w/2,x+w/2,y-h/2,y+h/2) and y+h/2 < r.h: f.put(art,x,y,w,h,rot=0 if art=='grime' else rnd.normal()*(12 if 'peel' in art else 25),flip=RG()<.5)
        for h in f.holes:
            if h[2] > .5 and RG() < .5*k: w = .5+.7*RG(); f.put(f'leak{int(RG()*3)}',h[0]+RG()*(h[1]-h[0]),h[2]-.30,w,.6,flip=RG()<.5)
def stains(r, n):
    for _ in range(n): w = .7+1.3*RG(); r.cput(f'stain{int(RG()*2)}',r.x0+.6+RG()*(r.x1-r.x0-1.2),r.z0+.5+RG()*(r.z1-r.z0-1.),w,w*.9,rot=RG()*360)
    for _ in range(max(1,n//2)): r.cput(f'crack{int(RG()*2)}',r.x0+1+RG()*(r.x1-r.x0-2),r.z0+.8+RG()*(r.z1-r.z0-1.6),1.6,1.6,rot=RG()*360)
# ---- openings: doors, windows, archways -----------------------------------
def slab_seams(r, step, ax='x', c=(.80,.80,.78)):
    a = step
    while a < (r.x1-r.x0 if ax=='x' else r.z1-r.z0)-.3:
        q = (a-.006,0,a+.006,r.z1-r.z0) if ax=='x' else (0,a-.006,r.x1-r.x0,a+.006); r.C.region(*q,'whitewash_old',c,lift=.001,valid=False); a += step
def door(ca, cb, ax, c, p, y, w=.9, h=2.05, style='class', ang=0, hinge=-1, locked=False, name='', d=T, faces=('S','N'), dbl=False, tr=0):
    """ax: axis the opening spans. c: centre along it, p: wall centre plane. ca/cb: cells on the two sides whose walls are named by faces."""
    for cell,side in ((ca,faces[0]),(cb,faces[1])):
        if cell: opening(cell,side,c-w/2-.035,c+w/2+.035,0,h+.035+tr)
    base = 0 if ax=='x' else -90; X = (lambda s:(c+s,y,p)) if ax=='x' else (lambda s:(p,y,c+s)); gid = len(sc.doors); tint = dict(cls=W1,brown=(.30,.17,.12),blue=(.50,.62,.70),green=(.50,.62,.52)).get(style.split('-')[-1],W1); gl = 'gl' in style; fl = 'flush' in style
    mt = 'darkwood' if style.endswith('brown') else 'paintwood'
    def fr(): return door_frame(w,h,d,tint if style.endswith('brown') else W1,tr)
    fi = sc.add('doors',fr,*X(0),ry=base,key=('frame',w,h,d,style,tr)); L_ = [(-1,w/2),(1,w/2)] if dbl else [(hinge,w)]; idx = []
    for hs,lw in L_:
        i = sc.add('doors',lambda lw=lw:door_leaf(lw-.006,h-.012,tint,'flush' if fl else 'panel',gl,mt,handle=not dbl or lw>0),*X(hs*w/2),ry=base+(0 if hs<0 else 180),key=('leaf',round(lw,3),h,style)); a = ang*(1 if hs<0 else -1); a = a if not dbl or hs<0 else a*.93; idx.append(dict(i=i,a=a,s=1 if hs<0 else -1)); 
        sc.inst[i]['dyn'] = len(sc.doors)+len(idx)-1; sc.inst[i]['y'] += .008
    sc.add('doors',lambda:box(w,.016,d+.03,'plywood',(.55,.36,.22),.004,y=0).tess(.4),*X(0),ry=base,key=('thr',w)); q = X(0)
    if not locked: sc.floors.append((c-w/2,c+w/2,p-d/2-.03,p+d/2+.03,y) if ax=='x' else (p-d/2-.03,p+d/2+.03,c-w/2,c+w/2,y))
    hx,hz = (w/2,.10) if ax=='x' else (.10,w/2); 
    for k,e in enumerate(idx): h_ = sc.inst[e['i']]; sc.doors.append(dict(g=gid,hinge=[h_['x'],h_['y'],h_['z']],base=h_['ry'],a=e['a'],s=e['s'],w=L_[k][1],locked=locked,name=name,c=[q[0],q[1]+1.1,q[2]],col=len(sc.col),ca=ca,cb=cb if not locked else None,glass=gl))
    sc.col.append((q[0]-hx,y,q[2]-hz,q[0]+hx,y+h,q[2]+hz,gid))
    if ca and cb and not locked: sc.portals.append(dict(a=ca,b=cb,c=[q[0],y+(h+tr)/2,q[2]],h=[hx if ax=='x' else 0,(h+tr)/2,0 if ax=='x' else hz],door=gid,glass=gl or tr>0))
def archway(ca, cb, ax, c, p, y, w, h, d=T, faces=('S','N'), trim=None):
    opening(ca,faces[0],c-w/2,c+w/2,0,h); b0 = y if cb=='stair' else 0; opening(cb,faces[1],c-w/2,c+w/2,b0,b0+h); sc.portals.append(dict(a=ca,b=cb,c=[c,y+h/2,p] if ax=='x' else [p,y+h/2,c],h=[w/2,h/2,0] if ax=='x' else [0,h/2,w/2],door=-1,glass=False)); LATER.append((ca,ax,c,p,y,w,h,d,trim))
LATER = []
def reveals(cell, f, s0, s1, y0, y1, depth, mat, tint, dens=44):
    n = f.n; u = f.u; v = f.v; P = lambda s,y,off: f.o+u*s+v*y-n*off
    for o,uu,vv,w,h in ((P(s0,y0,0),-n,v,depth,y1-y0),(P(s1,y0,depth),n,v,depth,y1-y0),(P(s0,y1,depth),u,n,s1-s0,depth))+(((P(s0,y0,0),u,-n,s1-s0,depth),) if y0 > .01 else ()): sc.surf(cell,o,uu,vv,w,h,dens).region(0,0,w,h,mat,tint)
def winhole(cell, side, c, y0=.85, w=2.1, h=2.05): opening(cell,side,c-w/2,c+w/2,y0,y0+h)
def windows(r, side, cs, y0=.85, w=2.1, h=2.05, rad=10, sillp=True, frame=.20, flakes=0, ajar=(), var=0, plants=0, half=False, depth=.5, rtint=(.86,.85,.80)):
    f = r.S[side]; n = np.array(NRM[side])
    for k,c in enumerate(cs):
        s = r.s(side,c); reveals(r.c,f,s-w/2,s+w/2,y0,y0+h,depth,'whitewash',(.95,.95,.92)); v = (var+k)%4; p = f.world((s,y0),-frame)[0]; fl = ()
        if flakes: fl = [(f'flake{int(RG()*4)}',-w/2+.35+RG()*(w-.7),.45+RG()*(h-.8),.20+.16*RG()) for _ in range(rnd.poisson(flakes))]
        sc.add(r.c,(lambda v=v,k=k,fl=fl:window(w,h,seed=v,ajar=k in ajar,flakes=fl)),*p,ry=RY[side],key=None if fl or k in ajar else ('win',w,h,v)); m = p+np.array([0,h/2,0]); sc.wins.append(dict(c=[*m],u=[float(q) for q in np.abs(f.u)*w/2],v=[0,h/2,0],n=[*map(float,n)],cell=r.c)); sc.sounds.append(dict(k='wind',p=[*m],cell=r.c))
        if sillp: r.hang(side,lambda:sill(w+.16,.34),None,y0-.034,-.02,s_=s,key=('sill',w)); 
        if rad and y0 < 1.2:
            r.hang(side,lambda:radiator(rad,rtint),None,.22,.10,s_=s,key=('rad',rad,rtint)); g = rad*.094/2; r.hang(side,lambda g=g:join([pipe([(g,.055,0),(g+.12,.055,0),(g+.12,-.12,-.03),(w/2+.42,-.12,-.03)],.0135,rtint),pipe([(g,.45,0),(g+.05,.45,0),(g+.17,.45,-.03),(w/2+.42,.45,-.03)],.0135,rtint),valve().t(g+.05,.45,0)]),None,.22,.10,s_=s,key=('radp',rad,w,rtint)); q = f.world((s,0))[0]; hh = rad*.05; sc.solid(q[0]-(hh if n[2] else 0),r.y,q[2]-(hh if n[0] else 0),q[0]+(hh if n[2] else n[0]*.19),r.y+.8,q[2]+(hh if n[0] else n[2]*.19))
            if s+w/2+.42 < f.w-.05: r.hang(side,lambda H=r.h:pipe([(0,0,0),(0,H,0)],.0165,rtint),None,0,.07,s_=s+w/2+.42,key=('riser',r.h,rtint))
        for _ in range(rnd.poisson(plants)): a,b = f.world((s-w/2+.2+RG()*(w-.4),y0),-.03+.04*RG())[0][[0,2]]; k_ = int(RG()*4); sc.add(r.c,(lambda k_=k_:(violet(0),spider(1),violet(1),spider(2))[k_]),a,r.y+y0,b,RG()*360,key=('plant',k_),cl=1)
def lamps(r, pts, kind, on=lambda i:1, fl=(), ry=0, power=1.):
    H = r.y+r.h; g = dict(tube=(lamp_tube,1.18,.14,-.098),sq=(lamp_sq,.57,.57,-.085),globe=(lamp_globe,.20,.20,-.225))[kind]
    for i,(x,z) in enumerate(pts):
        o = on(i); f = i in fl; sc.add(r.c,(lambda o=o,f=f:g[0](o).flag(0) if not f else mark(g[0](1))),x,H,z,ry,key=('lamp',kind,o,f)); w,d = (g[1],g[2]) if ry==0 else (g[2],g[1])
        if o or f: sc.lamps.append(dict(c=[x,H+g[3]-.004,z],w=w,d=d,cell=r.c,e=[power*q*(2.2 if kind=='globe' else 1.) for q in ((3.0,3.02,2.85) if kind!='globe' else (3.2,2.62,1.85))],fl=1 if f else 0)); sc.sounds.append(dict(k='buzz' if kind!='globe' else 'hum',p=[x,H-.1,z],cell=r.c,fl=int(f)))
def mark(m): m = m.copy(); m.F = np.where(m.F&EMIT,m.F|DYN,m.F); return m
# ============================ openings first ================================
C1D = [('prim',4.9,'№3','cls',98,-1),('cant',11.4,'Столовая','cls-gl',86,0)]
door('c1','prim','x',7.6,3.5,0,.9,style='class',ang=-92,hinge=1,name='Кабинет № 3')
door('c1','cant','x',12.2,3.5,0,1.5,style='gl-class',ang=-88,dbl=True,name='Столовая')
door('c1',None,'x',24.6,3.5,0,.9,style='brown',locked=True,name='Мастерская'); door('c1',None,'x',33.4,3.5,0,.9,style='brown',locked=True,name='Директор'); door('c1',None,'x',39.2,3.5,0,.9,style='class',locked=True,name='Медкабинет',hinge=1)
door('c1',None,'x',9.3,-.1,0,.8,style='class',locked=True,faces=('N','S'),name='Туалет'); door('c1',None,'x',11.5,-.1,0,.8,style='class',locked=True,faces=('N','S'),name='Туалет',hinge=1)
door('c1',None,'z',1.7,-.1,0,1.4,2.15,style='gl-class',locked=True,faces=('W','E'),dbl=True,name='Запасный выход')
door('c1','gym','z',1.7,42.1,0,1.5,2.1,style='gl-green',ang=82,faces=('E','W'),dbl=True,name='Спортивный зал')
archway('c1','stair','x',6.6,-.1,0,2.6,2.6,faces=('N','S')); archway('c2','stair','x',6.6,-.1,F2,2.6,2.6,faces=('N','S'))
archway('c1','vest','x',19.2,-.1,0,2.6,2.75,faces=('N','S')); archway('c1','vest','x',22.8,-.1,0,2.6,2.75,faces=('N','S'))
archway('vest','ward','z',-4.4,25.1,0,3.2,2.5,faces=('E','W'))
door('c2','rus','x',1.2,3.5,F2,.9,style='class',ang=-100,hinge=-1,name='Кабинет № 21'); door('c2','chem','x',17.3,3.5,F2,.9,style='class',ang=-52,hinge=1,name='Кабинет № 22'); door('c2','geo','x',19.8,3.5,F2,.9,style='brown',ang=-78,hinge=-1,name='Кабинет № 23'); door('c2','inf','x',28.6,3.5,F2,.9,style='class',ang=-34,hinge=-1,name='Кабинет № 24')
door('c2',None,'x',37.4,3.5,F2,.9,style='brown',locked=True,name='Учительская'); door('c2','wc','x',9.4,-.1,F2,.8,style='class',ang=66,hinge=1,faces=('N','S'),name='Туалет'); door('c2',None,'x',11.6,-.1,F2,.8,style='class',locked=True,faces=('N','S'),name='Туалет',hinge=1)
door('c2',None,'z',1.7,42.1,F2,1.4,2.1,style='class',locked=True,faces=('E','W'),dbl=True,name='Актовый зал')
door('vest',None,'x',21,-7.0,0,1.7,2.2,style='gl-class',locked=True,faces=('N','S'),dbl=True,name='Главный вход',tr=.5)
WN1 = [2.3,14.8,35.2,38.0,40.6]; WN2 = [2.3,14.8,17.7,20.6,23.5,26.4,29.3,32.2,35.1,38.0,40.6]
SW = dict(prim=[1.6,4.3,7.0],cant=[10.3,13.6,16.9,20.0],rus=[1.6,4.3,7.0],chem=[10.3,13.6,16.9],geo=[20.2,22.9,25.6],inf=[28.8,31.0,33.2][:3])
for x in WN1: winhole('c1','N',x)
for x in WN2: winhole('c2','N',x)
for c,X in SW.items(): [winhole(c,'S',x,w=1.7 if c=='inf' else 2.1) for x in X]
for x in (18.4,23.6): winhole('vest','N',x,1.0,1.2,1.7)
for x in (27.2,30.8): winhole('ward','N',x,1.1,1.8,1.6)
for x in (44.8,48.4,52.0,55.6): winhole('gym','S',x,2.7,2.7,2.7)
winhole('wc','N',10.6,1.2,1.3,1.5); [winhole('stair','N',6.6,y,1.8,1.7) for y in (2.75,6.35)]; winhole('c2','W',1.7,.85,1.5,2.05)
# ============================ rooms =========================================
TZ = (.52,.36,.31); D1,D2 = 40,44
c1 = Room('c1',0,42,0,3.4,0,CH,'corr1',('terrazzo',TZ),D1,cdens=24,skirt=(.52,.50,.52),fdens=42)
c2 = Room('c2',0,42,0,3.4,F2,CH,'corr2',('lino',(.50,.44,.36)),D1,cdens=24,fdens=42)
prim = Room('prim',0,8.6,3.6,9.8,0,CH,'green',('lino',(.70,.46,.27)),D2); cant = Room('cant',8.8,21.6,3.6,9.8,0,CH,'cant',('tile_floor',(1,1,1)),36,skirt=None)
rus = Room('rus',0,8.6,3.6,9.8,F2,CH,'beige',('planks',(.50,.24,.12)),D2); chem = Room('chem',8.8,18.4,3.6,9.8,F2,CH,'blue',('lino_pattern',(1,1,1)),D2); geo = Room('geo',18.6,27.2,3.6,9.8,F2,CH,'peach',('planks',(.55,.27,.13)),D2); inf = Room('inf',27.4,34.6,3.6,9.8,F2,CH,'plainw',('lino',(.42,.44,.47)),D2,ceil=('armstrong',(.96,.96,.93)))
vest = Room('vest',17,25,-6.9,-.2,0,CH,'yellow',('terrazzo',(.46,.47,.42)),40,skirt=(.40,.42,.38)); ward = Room('ward',25.2,33,-6.9,-.2,0,CH,'plainw',('terrazzo',(.46,.47,.42)),34,skirt=(.40,.42,.38))
gym = Room('gym',42.2,58.2,-1.6,9.8,0,6.3,'gym',('gymfloor',(1,1,1),True),26,cdens=14,fdens=36,skirt=(.40,.30,.20)); wc = Room('wc',8.4,12.6,-6.4,-.2,F2,CH,'wc',('tile_floor',(1,1,1)),46,skirt=None)
st = Room('stair',5.0,8.2,-6.4,-.2,0,10.4,'stair',('terrazzo',(.50,.50,.47)),34,skirt=None,ceil=('whitewash_old',(.93,.93,.90)))
for ca,ax,c,p,y,w,h,d,trim in LATER:
    r = ROOMS[ca]; side = {'x':'N' if p<r.z0+.01 else 'S','z':'W' if p<r.x0+.01 else 'E'}[ax]; f = r.S[side]; s = r.s(side,c); reveals(ca,f,s-w/2,s+w/2,0,h,d,'oilpaint',STY['corr1' if ca!='c2' else 'corr2']['lower'][1])
    n = np.array(NRM[side]); q = f.world((s,0))[0]-n*d/2; fl = sc.surf(ca,(c-w/2,y,p+d/2) if ax=='x' else (p-d/2,y,c+w/2),(1,0,0),(0,0,-1),w if ax=='x' else d,d if ax=='x' else w,40); fl.region(0,0,fl.w,fl.h,'terrazzo',TZ if ca=='c1' else (.50,.50,.47)); sc.floors.append((c-w/2,c+w/2,p-d/2-.02,p+d/2+.02,y) if ax=='x' else (p-d/2-.02,p+d/2+.02,c-w/2,c+w/2,y))
# ============================ corridor 1 (reference 3) ======================
def star(r, x, z, R_, ca=(.80,.62,.46), cb=(.68,.68,.60)):
    f = r.F; X,Y = x-r.x0,r.z1-z; k = R_*.52
    for i in range(8):
        a = i*math.pi/4; e = 1 if i%2==0 else .80
        for s,col in ((-1,ca if i%2 else cb),(1,cb if i%2 else ca)): tip = (X+R_*1.25*e*math.cos(a),Y+R_*.80*e*math.sin(a)); m = (X+k*1.2*math.cos(a+s*math.pi/8),Y+k*.8*math.sin(a+s*math.pi/8)); f.poly([(X,Y),m,tip][::1 if s<0 else -1] if 1 else 0,'terrazzo',col,lift=.0008)
for x in np.arange(2.4,42,4.55): star(c1,x,1.75,.92)
for a,b in ((.30,.52),(3.4-.52,3.4-.30)): c1.F.region(0,a,42,b,'terrazzo',(.72,.74,.62),lift=.0006,valid=False)
c1.F.region(16.95,.52,17.02,2.88,'terrazzo',(.72,.74,.62),lift=.0006,valid=False); c1.F.region(33.0,.52,33.07,2.88,'terrazzo',(.72,.74,.62),lift=.0006,valid=False)
def zig(r, side, pts, w=.085, c=(.12,.46,.24)):
    f = r.S[side]; P = np.array(pts,float)
    for a,b in zip(P,P[1:]):
        for i in range(max(1,int(abs(b[0]-a[0])/2.2))):
            n = max(1,int(abs(b[0]-a[0])/2.2)); p,q = a+(b-a)*i/n,a+(b-a)*(i+1)/n; mx = (p[0]+q[0])/2
            if any(h[0]-.09<max(p[0],q[0]) and h[1]+.09>min(p[0],q[0]) and h[3]+.12>min(p[1],q[1]) for h in f.holes): continue
            d = (q-p)/np.linalg.norm(q-p); o = np.array([-d[1],d[0]])*w/2; f.poly([p-o-d*.03,q-o+d*.03,q+o+d*.03,p+o-d*.03],'oilpaint',c,lift=.0009)
Wz = [(0,2.62)];
for k,x in enumerate(np.arange(3.2,40,4.1)): Wz += [(x,2.62),(x+.5,1.85+.25*(k%2)),(x+.95,2.62)]
zig(c1,'S',Wz+[(42,2.62)]); Wy = [(0,2.98)]
for k,x in enumerate(np.arange(5.1,40,5.3)): Wy += [(x,2.98),(x+.75,2.20),(x+1.15,2.50),(x+2.0,2.50),(x+2.45,2.98)]
zig(c1,'S',Wy+[(42,2.98)]); zig(c1,'N',[(0,3.06),(42,3.06)],.10); 
windows(c1,'N',WN1,rad=9,rtint=(.30,.52,.36),plants=.5,flakes=1.2); windows(c2,'N',WN2,rad=10,var=1,plants=.9,flakes=.9,ajar=(4,)); windows(c2,'W',[1.7],w=1.5,rad=7)
lamps(c1,[(x,1.7) for x in np.arange(1.9,42,3.55)],'sq',on=lambda i:i not in (3,7,9),fl=(2,)); lamps(c2,[(x,1.7) for x in np.arange(2.0,42,4.2)],'globe',on=lambda i:i in (0,2,5),power=.9)
for r in (c1,c2): slab_seams(r,1.5); wear(r,k=1.15); stains(r,7)
for r,xs in ((c1,(4.0,10.0,16.5,29.,36.)),(c2,(5.,12.,22.,31.,38.))): [r.fput('path',x,1.75,1.7,5.4,rot=90) for x in xs]; [r.fput('gum',x+1.2,1.2+RG(),1.1) for x in xs]
sgn = lambda r,side,art,x,y=2.24,w=.42: r.hang(side,lambda:box(w+.01,w*L.art[art]['px'][1]/L.art[art]['px'][0]+.01,.006,'plastic',(.15,.2,.4),.001,y=-w*L.art[art]['px'][1]/L.art[art]['px'][0]/2-.005,z=.003)+card(art,w).t(0,0,.0068),x,y,.02,key=('sign',art))
sgn(c1,'S','sign_3',7.6); sgn(c1,'S','sign_canteen',12.2,2.26,.5); sgn(c1,'S','sign_labor',24.6); sgn(c1,'S','sign_dir',33.4); sgn(c1,'S','sign_med',39.2); sgn(c1,'N','sign_w',9.3,2.26,.16); sgn(c1,'N','sign_m',11.5,2.26,.16); sgn(c1,'E','sign_gym',1.7,2.34,.6)
sgn(c2,'S','sign_21',1.2); sgn(c2,'S','sign_22',17.3); sgn(c2,'S','sign_23',19.8); sgn(c2,'S','sign_24',28.6); sgn(c2,'S','sign_teach',37.4); sgn(c2,'N','sign_m',9.4,2.26,.16); sgn(c2,'N','sign_w',11.6,2.26,.16); sgn(c2,'E','sign_hall',1.7,2.34,.6)
c1.hang('W',exitbox,1.7,2.42,.02); c1.hang('E',exitbox,1.7,2.72,.0); c2.hang('N',exitbox,4.72,2.62,.0); c1.hang('N',exitbox,8.35,2.45,0)
c1.frame('S','schedule',16.2,1.62,1.25,'Расписание уроков на II четверть'); c1.frame('S','bells',17.35,1.62,.46,'Расписание звонков'); c1.frame('S','rules',18.25,1.62,.62,'Правила поведения учащихся',(.62,.64,.66)); c1.frame('S','newspaper',20.1,1.60,1.5,'Стенгазета 7 «А»',(.70,.55,.35),False)
c1.frame('N','evac1',12.95,1.62,.72,'План эвакуации, 1 этаж',(.6,.1,.1)); c1.frame('S','terror',27.0,1.60,.56,'Осторожно: терроризм!',(.5,.5,.5)); c1.frame('S','smoke',28.1,1.60,.50,'Курение — яд!',(.5,.5,.5)); c1.put('S','note_repair',30.2,1.6,.32,rot=1.5,ex='Объявление'); c1.put('S','note_disco',22.6,1.55,.30,rot=-2,ex='Дискотека'); c1.put('N','arrow',10.4,1.55,.34); c1.put('S','arrow',9.8,1.62,.34,flip=True)
c1.hang('N',hydrant,13.35,.75,0) if 0 else c1.hang('S',hydrant,22.9-.0,.85) if 0 else c1.hang('S',hydrant,31.4,.82); c1.hang('S',extinguisher,30.85,.62,.085); c1.hang('S',elbox,36.2,1.0); c1.hang('N',speaker,16.6,2.75,.06); c1.hang('S',bell,14.0,2.75); c1.hang('S',clock,23.4,2.45)
for r,L_ in ((c1,((2.6,'S'),(15.2,'S'),(36.8,'S'),(28.8,'S'))),(c2,((6.0,'S'),(24.,'S'),(33.8,'S'),(39.6,'S')))):
    for x,s in L_: sc.add(r.c,bench,x,r.y,3.4-.24,180,key='bench'); sc.solid(x-.9,r.y,2.95,x+.9,r.y+.45,3.4)
for r,xs in ((c1,(3.6,14.0,26.0,38.2)),(c2,(3.0,16.2,21.0,30.0))): [r.hang('S',lambda:switch(2),x,1.45,.012,key='sw2') or r.S['S'].put('grime',r.s('S',x),1.42,.45) for x in xs]
c1.hang('S',lambda:cable([(0,0),(0,1.5)]),14.0,1.45+.1); c1.hang('S',lambda:cable([(-6,0),(6,0)],.02),20.0,3.18,key='cab12'); c1.hang('S',lambda:cable([(-6,0),(6,0)],.02),32.0,3.18,key='cab12'); c1.hang('S',lambda:cable([(-6,0),(6,0)],.02),8.0,3.18,key='cab12')
[c2.hang('N',lambda:cable([(-6,0),(6,0)],.02),x,3.12,key='cab12') for x in (14.5,26.5)]; c2.hang('S',lambda:cable([(-6,0),(6,0)],.03),24,2.55,key='cab12b')
# corridor 2 (reference 5): gym lines painted on the lino, orange bands
for a,b in ((.42,.47),(2.95,3.0)): c2.F.region(0,a,42,b,'planks',(.90,.89,.82),lift=.0007,valid=False)
for x in (6.0,14.6,23.2,31.8): c2.F.region(x,.47,x+.05,2.95,'planks',(.90,.89,.82),lift=.0007,valid=False); c2.F.poly([(x+.05,.47),(x+.11,.47),(x+4.36,2.95),(x+4.30,2.95)],'planks',(.88,.86,.78),lift=.0007)
c2.frame('S','flag',10.7,1.72,1.15,'Государственные символы России',(.62,.64,.66)); c2.frame('S','evac2',13.0,1.66,.72,'План эвакуации, 2 этаж',(.6,.1,.1)); c2.frame('S','lermontov',22.4,1.75,.40,None,(.30,.18,.10)); c2.frame('S','gogol',23.4,1.75,.40,None,(.30,.18,.10)); c2.frame('S','chekhov',24.6,1.75,.40,None,(.30,.18,.10)); c2.frame('S','rules',31.9,1.7,.56,'Правила поведения',(.62,.64,.66)); c2.frame('S','terror',35.2,1.7,.52,'Осторожно: терроризм!'); c2.put('S','note_test',20.62,1.62,.26,rot=-3,ex='На двери географии'); c2.put('S','note_disco',15.6,1.55,.28,rot=3,ex='Дискотека'); c2.put('N','note_smoke',10.35,1.5,.28,rot=-1,ex='Приказ'); c2.put('N','grafs0',12.6,1.05,.42,rot=3); c2.put('S','grafs1',8.2,1.18,.36,rot=-2)
c2.frame('E','newspaper',2.95-.05,1.7,.62,None) if 0 else None; c2.hang('S',bell,26.6,2.75); c2.hang('S',extinguisher,12.2,.62,.085); c2.hang('S',speaker,16.4,2.7,.06); c2.hang('S',hydrant,36.0,.82); c2.hang('S',elbox,33.2,1.05)
c1.fput('prints',14.6,1.4,.55,rot=70); c1.fput('puddle',22.4,1.1,1.0); c1.fput('prints',24.5,1.6,.55,rot=-80); c1.fput('puddle',19.6,.8,.9)
sc.add('c1',backpack((.12,.30,.22),(.75,.62,.15)) if 0 else (lambda:backpack((.12,.30,.22),(.75,.62,.15))),15.75,.44,3.02,172,cl=1); sc.add('c1',lambda:shoebag((.16,.24,.52)).r('x',-86).t(0,.07,0),14.7,.44,3.1,60,cl=1); sc.add('c2',lambda:open_book('book1',.26),23.7,F2+.44,3.18,200,cl=1); sc.add('c2',bin_,13.6,F2,3.18,key='bin'); sc.add('c1',bin_,16.8,0,3.18,key='bin'); sc.add('c2',lambda:backpack((.38,.12,.20),(.16,.16,.20)),6.6,F2,3.0,150,cl=1)
# ============================ stairwell =====================================
STP = (.50,.50,.47)
def flight(x0, x1, za, ya, zb, yb, n=12):
    """n risers from (za,ya) to (zb,yb); treads terrazzo with worn nosing, whitewashed soffit."""
    d = (zb-za)/(n-1); r = (yb-ya)/n; o = []
    for i in range(n):
        y = ya+r*(i+1); z = za+d*i
        if i < n-1: o.append(tread(x1-x0,abs(d)).t((x0+x1)/2,y,z+d/2))
        o.append(riser(x1-x0,r).r('y',0 if d<0 else 180).t((x0+x1)/2,y-r/2,z))
    a = np.array([0,yb-ya-r,zb-za]); L_ = np.linalg.norm(a); a /= L_; o0 = np.array([0,(ya+yb-r)/2-.10,(za+zb)/2])-a*L_/2; up = d < 0; f = sc.surf('stair',(x1 if up else x0,o0[1],o0[2]),(-1 if up else 1,0,0),a,x1-x0,L_,30); f.region(0,0,x1-x0,L_,'whitewash_old',(.92,.92,.88)); f.put('stain1',.7,1.6,1.0); f.put('crack1',.8,2.7,1.1,rot=70)
    side = [stringer(za,ya,zb,yb,x,sg,n) for x,sg in ((x0,-1),(x1,1))]; return join(o+side)
@lru_cache(None)
def tread(w, d): return box(w,.03,d+.03,'plain',(.55,.55,.52),.004,y=-.03,faces='Yz').tess(.22)
def terr(m): o = m.copy(); return o
@lru_cache(None)
def riser(w, h): return quad(w,h,'paintwood',(.34,.42,.38),.3)
def q_quad(w, h, mat, t): m = quad(w,h,'paintwood',t,.35); return m
def stringer(za, ya, zb, yb, x, sg, n): 
    r = (yb-ya)/n; P = [(x,ya,za),(x,yb-r,zb),(x,yb-r-.10-.12,zb),(x,ya-.12,za)]; u = [(p[2],p[1]) for p in P]; I = [(0,1,2),(0,2,3)]; m = M(P,[(sg,0,0)]*4,np.array(u)/.9,I,'paintwood_chip',(.40,.52,.47)); f = np.cross(m.P[1]-m.P[0],m.P[2]-m.P[0]); m.I = m.I if f[0]*sg>0 else m.I[:,::-1]; return m.tess(.35)
def rail(x, za, ya, zb, yb, n=11, end=True):
    o = []; h = .92
    for i in range(n): t = (i+.5)/n; z,y = za+(zb-za)*t,ya+(yb-ya)*t; o.append(box(.016,h,.016,'metal_worn',(.24,.38,.34),.002,x=x,y=y,z=z).tess(.5))
    for q,w_,m_,c_ in ((h,.05,'darkwood',(.50,.28,.15)),(h-.05,.03,'metal_worn',(.24,.38,.34)),(.10,.026,'metal_worn',(.24,.38,.34))): o.append(tube([(x,ya+q,za),(x,yb+q,zb)],w_/2,m_,c_,8 if q==h else 4,sq=q!=h).tess(.35))
    return join(o+[box(.05,h+.06,.05,'metal_worn',(.24,.38,.34),.006,x=x,y=ya,z=za).tess(.4)])
Z0,Z1 = -1.6,-4.9
for k,y in enumerate((0,F2)):
    sc.add('stair',lambda y=y:flight(5.0,6.5,Z0,y,Z1,y+1.8),0,0,0); sc.add('stair',lambda y=y:flight(6.7,8.2,Z1,y+1.8,Z0,y+3.6),0,0,0); sc.add('stair',lambda y=y:rail(6.46,Z0,y+.12,Z1,y+1.86),0,0,0); sc.add('stair',lambda y=y:rail(6.74,Z1,y+1.92,Z0,y+3.66),0,0,0)
    ld = sc.surf('stair',(5.0,y+1.8,Z1),(1,0,0),(0,0,-1),3.2,1.5,36); ld.region(0,0,3.2,1.5,'terrazzo',STP); sc.floors.append((5.0,8.2,-6.4,Z1+.02,y+1.8)); lc = sc.surf('stair',(5.0,y+1.62,-6.4),(1,0,0),(0,0,1),3.2,1.5,24); lc.region(0,0,3.2,1.5,'whitewash_old',(.93,.93,.90)); lc.put('stain0',1.2,.8,1.2); fe = sc.surf('stair',(5.0,y+1.62,Z1),(1,0,0),(0,1,0),3.2,.18,24); fe.region(0,0,3.2,.18,'oilpaint_chip',(.44,.60,.52))
    sc.ramps += [(5.0,6.55,Z1,Z0,y+1.8,y),(6.65,8.2,Z1,Z0,y+1.8,y+3.6)]; sc.solid(6.52,y,Z1,6.68,y+3.0,Z0+.02)
for y in (F2,2*F2):
    ld = sc.surf('stair',(5.0,y,-.2),(1,0,0),(0,0,-1),3.2,1.4,36); ld.region(0,0,3.2,1.4,'terrazzo',STP); lc = sc.surf('stair',(5.0,y-.18,Z0),(1,0,0),(0,0,1),3.2,1.4,24); lc.region(0,0,3.2,1.4,'whitewash_old',(.93,.93,.90)); fe = sc.surf('stair',(8.2,y-.18,Z0),(-1,0,0),(0,1,0),3.2,.18,24); fe.region(0,0,3.2,.18,'oilpaint_chip',(.44,.60,.52)); lc.put('stain1',1.6,.7,1.1); lc.put('crack0',1.5,.7,1.2)
sc.floors.append((5.0,8.2,Z0-.02,-.2,F2)); sc.add('stair',lambda:bars(1.46,2.25),5.74,F2+.02,Z0-.04); sc.solid(5.0,F2,Z0-.10,6.52,F2+2.3,Z0-.02); sc.add('stair',lambda:card('note_repair',.34).r('z',2),5.76,F2+1.45,Z0-.015); exam('note_repair',(5.76,F2+1.45,Z0),(0,0,1),.34,.24,'3 этаж закрыт'); sc.add('stair',lambda:box(.05,.06,.022,'steel',b=.004,flags=METAL)+tube([(-.016,.055,0),(-.016,.09,0),(.016,.09,0),(.016,.055,0)],.004,'steel',n=5,flags=METAL),6.42,F2+1.1,Z0-.01)
windows(st,'N',[6.6],2.75,1.8,1.7,rad=0,var=2); windows(st,'N',[6.6],6.35,1.8,1.7,rad=0,var=3); [st.hang('N',lambda:radiator(8,(.60,.70,.64)),6.6,y,.10,key='radst') for y in (2.02,5.62)]
sc.lamps_y = 0
for y,p in ((F2-.18,(6.6,-.85)),(2*F2-.18,(6.6,-.85))): sc.add('stair',lambda:lamp_globe(1),p[0],y,p[1],key=('lamp','globe',1,False)); sc.lamps.append(dict(c=[p[0],y-.23,p[1]],w=.2,d=.2,cell='stair',e=[6.4,5.2,3.6],fl=0)); sc.sounds.append(dict(k='hum',p=[p[0],y-.1,p[1]],cell='stair',fl=0))
wear(st,k=1.3); st.put('W','peel0',-3.1,2.9,.9,ex=None); st.put('E','peel2',-3.6,4.2,.8); st.put('E','crack0',-2.6,5.8,1.6); st.put('W','grafs2',-2.6,1.5,.5,rot=4); st.put('W','grafs1',-4.2,2.95,.42); st.put('E','sign_floor2',-.75,F2+2.0,.34); st.put('E','sign_floor1',-.75,2.05,.34); st.put('N','leak0',6.6,2.3,1.6,.8); st.put('N','leak1',6.2,5.9,1.5,.8)
sc.add('stair',mop,5.25,.02,-4.3,30); sc.add('stair',bucket,5.55,0,-4.55,10); sc.add('stair',lambda:hero('trashbag'),7.55,0,-5.4,40); sc.add('stair',lambda:hero('cardboard_box_01'),6.6,0,-5.6,20); sc.add('stair',lambda:hero('plastic_broom').r('x',-14),7.9,.02,-4.0,60); sc.solid(6.68,0,-6.4,8.2,1.5,-3.6)
# ============================ vestibule and cloakroom =======================
windows(vest,'N',[18.4,23.6],1.0,1.2,1.7,rad=7,var=1,flakes=2); windows(ward,'N',[27.2,30.8],1.1,1.8,1.6,rad=9,var=2); lamps(vest,[(19,-2.2),(23,-2.2),(19,-5),(23,-5)],'sq',on=lambda i:i!=3); lamps(ward,[(27.2,-2.4),(27.2,-5),(31,-2.4),(31,-5)],'tube',on=lambda i:i in (0,3))
for r in (vest,ward): wear(r); stains(r,3); slab_seams(r,1.5)
vest.S['S'].put('welcome',vest.s('S',21),2.98,2.6) ; vest.put('N','note_shoes',22.45,1.62,.36,rot=-1.5,ex='Объявление у входа'); sc.add('vest',xmas,18.35,0,-1.55,20); sc.solid(17.7,0,-2.2,19.0,2.,-.95); [sc.add('vest',lambda a=a,k=k:tinsel(*a,c=((1.3,.95,.35),(1.25,1.25,1.3),(1.3,.35,.3),(.5,1.2,.55))[k%4]),0,0,0) for k,a in enumerate((((17.2,3.1,-6.5),(21,3.15,-6.6),.35),((21,3.15,-6.6),(24.8,3.1,-6.5),.35),((17.1,3.1,-6.4),(17.1,3.1,-3.2),.3),((17.1,3.1,-3.2),(17.1,3.1,-.4),.3)))]
sc.add('vest',lambda:teacher_desk(1.3,(.40,.25,.16)),24.2,0,-1.25,-90); sc.solid(23.8,0,-1.95,24.6,.9,-.55); sc.add('vest',lambda:soft_chair((.30,.14,.12)),24.72 if 0 else 24.68,0,-1.2,-100); D = .762
def on_desk(cell, x, y, z, ry, items):
    a = math.radians(ry); c,s = math.cos(a),math.sin(a)
    for m,dx,dz,r_ in items: sc.add(cell,m,x+c*dx+s*dz,y,z-s*dx+c*dz,ry+r_,cl=1)
def phone(): return box(.20,.055,.17,'plastic',(.55,.10,.09),.012)+box(.06,.035,.19,'plastic',(.55,.10,.09),.012,x=-.065,y=.055)+cyl(.052,.012,'plastic',(.88,.86,.80),16).r('x',14).t(.035,.05,.02)+tube([(-.09,.02,.08),(-.13,.004,.06),(-.15,.004,-.05),(-.1,.004,-.09)],.004,'plastic',BLACK,4)
def desklamp(): return lathe([(0,.025),(.05,.022),(.085,.006),(.085,0)],'metal',(.12,.28,.20),16)+tube([(0,.02,0),(0,.20,-.03),(.0,.33,.02),(0,.36,.10)],.007,'metal',(.12,.28,.20),6)+lathe([(.02,.05),(.035,.04),(.085,-.02),(.082,-.02),(.03,.03)],'metal',(.12,.28,.20),14,TWO).r('x',18).t(0,.35,.13)
on_desk('vest',24.2,D,-1.25,-90,[(phone,.45,-.12,12),(lambda:open_nb('register',.42) if 0 else flatcard('register',.21).t(0,.004,0)+box(.215,.003,.285,'paper',b=.0005),-.02,.10,-6),(desklamp,-.50,-.18,30),(pen,.12,.14,50),(lambda:glass_cup(),.30,.16,0),(lambda:hero('cassette_player').r('x',-90) if 0 else hero('cassette_player'),-.28,-.24,14)]); exam('register',(24.2-.08,D+.03,-1.25),(-.25,.97,0),.23,.31,'Журнал учёта посетителей')
vest.hang('E',lambda:switch(3),-2.35,1.5,.012); vest.hang('E',lambda:framed('bells',.42,(.5,.5,.5)),-.95 if 0 else -2.0-.05,2.2) if 0 else None; vest.frame('W','flag',-3.4,1.7,1.3,'Государственные символы России',(.62,.64,.66)); vest.frame('W','evac1',-1.2,1.7,.75,'План эвакуации',(.6,.1,.1)); vest.frame('W','rules',-5.6,1.65,.70,'Правила поведения учащихся',(.62,.64,.66)); vest.hang('E',clock,-1.3,2.55); vest.hang('E',lambda:mirror(.9,1.3),-6.45+.0,.75,.005)
vest.put('S','note_keys',24.6,1.6,.26,rot=2,ex='Объявление'); vest.hang('N',exitbox,21,3.0,.0); sc.add('vest',lambda:box(1.7,.018,1.1,'knit',(.16,.17,.16),.004).tess(.3),21,.0,-6.1); [vest.fput(*a) for a in (('puddle',20.7,-5.1,1.3),('prints',21.3,-4.0,.62),('prints',20.5,-2.5,.6,None),('puddle',22,-3.4,.8),('prints',23.4,-4.4,.6))]; [sc.add('vest',lambda:bench(1.6),17.35,0,z,90,key='bench16') for z in (-5.0,)]; sc.solid(17,0,-5.8,17.6,.45,-4.2)
sc.add('vest',lambda:hero('potted_plant_02',None).s(1.),24.55,0,-6.45,0) if 0 else None; sc.add('vest',lambda:join([box(.5,.45,.5,'veneer',(.40,.25,.16),.006),hero('potted_plant_02').t(0,.45,0)]),17.5,0,-6.35,40); sc.solid(17,0,-6.7,17.8,1.2,-6.05)
[sc.add('vest',lambda i=i:column(),21.0,0,-.2) for i in ()]
JC = [((.12,.16,.34),'quilt'),((.42,.08,.10),'quilt'),((.09,.09,.10),'quilt'),((.18,.34,.24),'jersey'),((.55,.36,.14),'quilt'),((.30,.32,.36),'jersey'),((.68,.30,.42),'quilt'),((.16,.38,.55),'quilt'),((.36,.28,.20),'leather'),((.62,.60,.54),'quilt'),((.32,.16,.38),'jersey'),((.10,.10,.11),'leather')]
def jk(i): c,m = JC[i%12]; return jacket(c,m,.52+.10*((i*7)%5)/4,hood=i%3!=0,fur=((.45,.38,.30) if i%4==1 else None),seed=i)
def coat(cell, x, y, z, ry, i):
    sc.add(cell,(lambda i=i:jk(i%16)),x,y,z,ry+rnd.normal()*9,key=('jk',i%16))
    if RG()<.30: sc.add(cell,(lambda k=int(RG()*4):hat(((.5,.1,.12),(.12,.2,.45),(.2,.2,.22),(.75,.70,.62))[k],k!=2)),x+math.sin(math.radians(ry))*.02,y+.02,z+math.cos(math.radians(ry))*.02,ry,key=('hat',i%4),cl=1) if RG()<.6 else sc.add(cell,(lambda k=i%3:scarf(((.2,.35,.5),(.65,.62,.5),(.5,.12,.16))[k])),x,y,z,ry,key=('scarf',i%3),cl=1)
    if RG()<.36: a = math.radians(ry); sc.add(cell,(lambda k=i%5:shoebag(((.45,.12,.16),(.14,.2,.45),(.12,.32,.22),(.55,.45,.15),(.2,.2,.22))[k])),x+math.cos(a)*.10+math.sin(a)*.11,y-.02,z-math.sin(a)*.10+math.cos(a)*.11,ry+20*rnd.normal(),key=('sb',i%5),cl=1)
n = 0
for x in (28.1,29.5,30.9,32.2):
    sc.add('ward',rack,x,0,-3.55 if x<32 else -3.4,90,key='rack'); sc.solid(x-.16,0,-4.8,x+.16,1.7,-2.3)
    for i in range(12):
        for s in (-1,1):
            if RG() < .60: coat('ward',x+s*.10,1.47,-3.55+1.1-i*.2,90*s,n) if x<32 or s<0 else 0
            n += 1
    for i in range(5): sc.add('ward',(lambda k=int(RG()*3):boots(((.10,.10,.10),(.35,.22,.14),(.30,.12,.16))[k])),x+(.12 if RG()<.5 else -.14),.004,-4.5+i*.45+RG()*.1,90+rnd.normal()*30,key=('boots',i%3),cl=1)
[sc.add('ward',lambda:grille(1.5,.75),25.1,2.5-.0,-5.25+i*1.7 if 0 else -5.2+i*1.6,90,key='gr') for i in ()]; sc.add('ward',lambda:counter_w(),0,0,0) if 0 else None
def wcounter(): return box(1.9,1.0,.10,'paintwood_chip',(.50,.62,.52),.006).tess(.3)+box(1.95,.035,.36,'veneer',(.46,.28,.16),.006,y=1.0).tess(.3)
sc.add('ward',wcounter,25.1,0,-3.82,90); sc.solid(24.92,0,-4.78,25.28,1.1,-2.86); sc.add('ward',lambda:grille(1.9,1.42),25.1,1.06,-3.82,90) if 0 else None; sgn(vest,'E','sign_ward',-4.4,2.64,.6); sc.add('ward',lambda:box(.34,.03,.24,'plywood',(.7,.5,.3),.003)+join([cyl(.016,.004,'steel',(.85,.75,.45),8,flags=METAL).t(-.12+(i%6)*.048,.03+.004*(i%2),-.07+(i//6)*.05) for i in range(17)]),25.12,1.035,-3.3,80,cl=1)
ward.put('S','grafs0',29.5,1.1,.4); ward.frame('S','smoke',26.6,1.6,.46,'Курение — яд!'); ward.fput('puddle',27.0,-2.4,1.0); ward.fput('prints',26.2,-4.6,.55,rot=80); sc.add('ward',lambda:bench(1.8),30.2,0,-.48,180,key='bench'); sc.solid(29.3,0,-.7,31.1,.45,-.2); sc.add('ward',lambda:hero('dustpan'),32.6,.0,-6.5,30); sc.add('ward',lambda:hero('painted_wooden_stool'),26.0,0,-6.2,14); sc.solid(25.8,0,-6.45,26.25,.6,-6.0)
# ============================ classrooms ====================================
NB = ['nb_rus','nb_math','nb_open0','nb_open1','nb_open2','nb_open3']; PC = [(.20,.25,.45),(.55,.15,.18),(.12,.12,.14),(.18,.40,.32),(.70,.55,.20)]; PENC = [(.12,.18,.60),(.08,.08,.10),(.15,.45,.70),(.75,.60,.10)]
BPC = [((.16,.20,.42),(.6,.1,.12)),((.10,.10,.12),(.35,.36,.40)),((.42,.10,.14),(.12,.12,.14)),((.18,.34,.26),(.72,.60,.20)),((.45,.25,.50),(.20,.18,.40))]
def seats(r, X, Z, deskv, frame, covers, chairs=None, books=('book2','book0'), ry=90, fill=.85, skip=()):
    """Rows of two-seat desks; pupils face -X (ry=90 turns the desk front, which is -Z, towards -X)."""
    k = 0
    for iz,z in enumerate(Z):
        for ix,x in enumerate(X):
            if (ix,iz) in skip: continue
            dv = deskv[int(RG()*len(deskv))]; x_,z_ = x+rnd.normal()*.018,z+rnd.normal()*.02; a = ry+rnd.normal()*1.1; sc.add(r.c,(lambda dv=dv:desk(dv,frame)),x_,r.y,z_,a,key=('desk',dv,frame)); sc.solid(x_-.26,r.y,z_-.62,x_+.26,r.y+.76,z_+.62); sa = math.sin(math.radians(a)); H = r.y+.7415; row = []
            for s in (-1,1):   # seat s: along the desk (world -z for local +x)
                pull = .10+.28*RG()**2; tn = rnd.normal()*7+(rnd.normal()*38 if RG()<.16 else 0); cx,cz = x_+.36+pull,z_-s*.29; sc.add(r.c,lambda:chair(frame),cx,r.y,cz,ry+180+tn,key=('chair',frame)) if 1 else 0; sc.solid(cx-.13,r.y,cz-.17,cx+.17,r.y+.5,cz+.17)
                if RG() < fill:
                    it = []; nb = NB[int(RG()*6)] if covers[0]!='cov_rus' or RG()<.5 else 'nb_rus'; it.append((lambda nb=nb:open_nb(nb,.33),('nb',nb),s*.29+rnd.normal()*.015,.08+rnd.normal()*.02,rnd.normal()*7-4)); it.append((lambda k=int(RG()*4):pen(PENC[k]),('pen',int(RG()*4)),s*.29+.09,.09+.05*RG(),30+rnd.normal()*40))
                    if RG()<.75: c = covers[int(RG()*len(covers))]; it.append((lambda c=c:lay_book(c),('lb',c),s*.29-.19*(1 if RG()<.5 else -1)*.0+s*.12,-.13,rnd.normal()*9))
                    if RG()<.65: q = int(RG()*5); it.append((lambda q=q:pencase(PC[q]),('pcs',q),s*.29-s*.10,-.17,rnd.normal()*14))
                    if RG()<.30: it.append((ruler,'ruler',s*.29,-.05,rnd.normal()*30))
                    if RG()<.22: it.append((lambda:open_book('diary',.27),'diary',s*.29+s*.05,-.10,rnd.normal()*12))
                    ca,sa_ = math.cos(math.radians(a)),math.sin(math.radians(a))
                    for m,ky,dx,dz,t_ in it: dz = -dz if 0 else dz; sc.add(r.c,m,x_+ca*dx+sa_*dz,H,z_-sa_*dx+ca*dz,a+t_,key=ky,cl=1)
                if RG() < .62: q = int(RG()*5); sc.add(r.c,(lambda q=q:backpack(*BPC[q])),x_+.16+.2*RG(),r.y,z_-s*(.72 if RG()<.6 else .28),RG()*360,key=('bp',q),cl=1)
            k += 1
def tdesk(r, x, z, items, tint=(.46,.24,.13), ry=90, ch=(.16,.18,.30)): sc.add(r.c,(lambda:teacher_desk(1.4,tint)),x,r.y,z,ry,key=('td',tint)); s = abs(math.sin(math.radians(ry)))>.5; sc.solid(x-(.36 if s else .7),r.y,z-(.7 if s else .36),x+(.36 if s else .7),r.y+.8,z+(.7 if s else .36)); on_desk(r.c,x,r.y+D,z,ry,items); a = math.radians(ry); sc.add(r.c,(lambda:soft_chair(ch)),x+.72*math.sin(a)-.1,r.y,z+.72*math.cos(a)+.1,ry+180+22,key=('sch',ch))
def cab(r, side, c, seed, tint=(.50,.30,.17), w=.9, top=None): r.hang(side,lambda:cabinet(w,2.1,.42,tint,seed=seed),c,0,.215); p = r.S[side].world((r.s(side,c),0))[0]; n = NRM[side]; sc.solid(p[0]-(w/2 if n[2] else 0),r.y,p[2]-(w/2 if n[0] else 0),p[0]+(w/2 if n[2] else n[0]*.44),r.y+2.1,p[2]+(w/2 if n[0] else n[2]*.44)); top and r.hang(side,top,c,2.1,.2)
def curtains(r, cs, w, c, y=.78, h=2.3, off=.14, seed=0):
    for i,x in enumerate(cs): r.hang('S',lambda:rail(2.75) if 0 else crail(w+.62),x,3.14,off,key=('rail',w)); [r.hang('S',(lambda s=s,i=i:curtain(.42+.16*((i+s)%2),h,c,5,seed+i%2*2+s)),x+(s*2-1)*(w/2+.10),y,off,key=('cur',c,h,i%2,s)) for s in (0,1)]
def crail(w): return tube([(-w/2,0,0),(w/2,0,0)],.011,'metal',(.75,.72,.62),6).tess(.6)+join([tube([(x,0,0),(x,.02,-.13)],.005,'metal',(.75,.72,.62),4) for x in (-w/2+.1,w/2-.1)])
def boardset(r, m, z, y=.92, lamp=True, chalk=True):
    r.hang('W',m,z,y,.012); lamp and r.hang('W',lambda:blamp(1.6),z,2.34,.36); r.S['W'].put('chalkdust',r.s('W',z),.80,1.7,.35); r.fput('chalkdust',r.x0+.35,z,1.6,.8,rot=90)
    if chalk: sc.add(r.c,chalks,r.x0+.07,r.y+y-.007,z+.3,90,key='chalks',cl=1); sc.add(r.c,rag,r.x0+.065,r.y+y-.006,z-.45,90,key='rag',cl=1)
# --- No 3, primary: green walls, alphabet, children's drawings (references 1 and 2)
windows(prim,'S',SW['prim'],flakes=3.2,plants=1.8,rad=11); seats(prim,[2.75+i*1.28 for i in range(4)],[4.75,6.55,8.35],[0,1],GRN,['cov_prim','tetr0'],fill=.95); boardset(prim,lambda:join([single('board_prim_w',1.9,.95).t(-.35,0,0),single('board_prim_g',1.35,.95).t(1.32,0,0)]),6.6); prim.put('W','alphabet',6.7,2.12,3.9,ex=None); prim.hang('W',lambda:framed('pushkin',.30,(.35,.22,.12),glass=True),9.2,1.75) if 0 else None
tdesk(prim,1.15,8.7,[(globe,.45,-.12,40),(lambda:stack(['tetr0','tetr3','tetr1','tetr0','tetr2'],1),-.42,-.05,5),(lambda:open_nb('nb_rus'),0,.08,-6),(lambda:hero('stationery_supplies',['pencilcup','pencil_new','pen_red']).s(1),.18,-.20,0),(lambda:lay_book('cov_journal',.21,.022),-.12,-.22,3)],(.62,.42,.26)); cab(prim,'E',4.4,3,(.62,.42,.26),top=globe); cab(prim,'E',5.35,4,(.62,.42,.26)); [prim.put('E',f'kid{i}',6.55+(i%3)*.62,1.92-(i//3)*.46,.55,rot=rnd.normal()*2,ex='Рисунок' if i==2 else None) for i in range(6)]; prim.frame('N','mult',3.2,1.75,.72,'Таблица умножения',(.62,.42,.26),False); prim.put('N','banner',4.9,2.88,2.5); prim.hang('N',clock,1.6,2.45); prim.hang('N',lambda:switch(2),6.8,1.45,.012,key='sw2'); prim.S['N'].put('grime',prim.s('N',6.8),1.4,.4)
curtains(prim,SW['prim'],2.1,(.86,.62,.42)); lamps(prim,[(2.4,5.2),(6.2,5.2),(2.4,8.2),(6.2,8.2)],'tube',on=lambda i:0); [sc.add('prim',lambda a=a,k=k:tinsel(*a,c=((1.3,.35,.3),(1.3,.95,.35),(1.25,1.25,1.3),(.4,.7,1.3))[k%4]),0,0,0) for k,a in enumerate((((.4,3.15,3.9),(4.3,3.05,6.7),.35),((4.3,3.05,6.7),(8.3,3.15,9.4),.35),((.4,3.15,9.4),(4.3,3.05,6.7),.3),((4.3,3.05,6.7),(8.3,3.15,3.9),.3)))]; sc.add('prim',lambda:hero('pachira_aquatica_01').s(1.7).t(0,.27,0)+pot((.62,.32,.20),.17,.30),8.15,0,9.2,30); sc.solid(7.9,0,8.95,8.5,.6,9.5); wear(prim,k=.7); stains(prim,2)
# --- No 21, Russian (reference 1: wood wainscot, beige)
windows(rus,'S',SW['rus'],flakes=1.0,plants=1.7,rad=11,var=2,ajar=(1,)); seats(rus,[2.85+i*1.30 for i in range(4)],[4.80,6.60,8.40],[3,2],(.30,.32,.33),['cov_rus','cov_lit','cov_push','tetr0'],fill=.92); boardset(rus,lambda:triple('board_rus_l','board_rus_c','board_rus_r'),6.65)
tdesk(rus,1.12,9.0-.35,[(lambda:open_book('journal',.44),-.05,.06,4),(lambda:stack(['tetr0','tetr2','tetr0','tetr1','tetr3','tetr0','tetr2'],2),.44,-.10,-8),(lambda:lay_book('cov_push',.14,.03),-.48,-.16,12),(lambda:hero('potted_plant_04').s(.8),-.55,.12,0),(lambda:pen((.7,.08,.08)),.22,.13,70),(lambda:lay_book('cov_rus'),.24,-.20,5),(lambda:glass_cup(),-.33,.2,0),(lambda:flatcard('test',.18).t(0,.001,0),.40,.17,25)]); exam('journal',(1.18,F2+D+.02,8.70),(.1,.99,0),.60,.44,'Классный журнал 7 «А»'); exam('test',(1.3,F2+D+.02,8.25),(.1,.99,0),.25,.25,'Контрольная Жукова П.')
[rus.frame('E',p,4.45+i*1.05,2.30,.40,t,(.30,.18,.10)) for i,(p,t) in enumerate((('pushkin','А. С. Пушкин'),('lermontov','М. Ю. Лермонтов'),('gogol','Н. В. Гоголь'),('tolstoy','Л. Н. Толстой'),('chekhov','А. П. Чехов')))]; cab(rus,'E',4.2,11); cab(rus,'E',5.15,12); cab(rus,'E',6.1,13,top=lambda:hero('book_encyclopedia_set_01').t(0,0,0)); cab(rus,'E',7.05,14); rus.frame('N','cases',3.3,1.75,.74,'Падежи',(.45,.30,.18),False); rus.frame('N','rules',4.6,1.70,.55,None); rus.hang('N',clock,2.3,2.55); rus.hang('N',lambda:switch(2),2.0,1.42,.012,key='sw2'); rus.S['N'].put('grime',rus.s('N',2.0),1.38,.4); curtains(rus,SW['rus'],2.1,(.70,.60,.40),seed=4); lamps(rus,[(2.4,5.2),(6.2,5.2),(2.4,8.2),(6.2,8.2)],'tube',on=lambda i:0); wear(rus,k=.75); stains(rus,3); sc.add('rus',lambda:hero('potted_plant_02').s(.8),8.15,F2,9.25,70); sc.solid(7.8,F2,8.9,8.5,F2+.7,9.6); sc.add('rus',lambda:flatcard('passnote',.10).t(0,.0012,0),4.25,F2+.7425,6.42,64,cl=1); exam('passnote',(4.25,F2+.75,6.42),(.2,.98,0),.14,.14,'Записка под тетрадью'); rus.fput('path',4.6,5.70,1.0,4.6,rot=90); sc.add('rus',lambda:pointer().r('z',86),.22,F2+.935,5.8,90) if 0 else None; rus.hang('W',lambda:pointer(),4.35,.02,.05,turn=0); rus.hang('W',lambda:bin_(),4.1,0,.2)
# --- No 22, chemistry
windows(chem,'S',SW['chem'],flakes=.4,plants=1.2,rad=11,var=3); seats(chem,[12.6+i*1.32 for i in range(4)],[4.80,6.60,8.40],[0,2,1],(.24,.30,.42),['cov_chem','tetr2'],fill=.85,skip=((3,0),)); boardset(chem,lambda:triple('board_chem_l','board_chem_c','board_chem_r'),6.6); chem.frame('W','mendeleev',4.55,2.0,1.45,'Периодическая система Д. И. Менделеева',(.62,.64,.66),False); chem.frame('W','chemtb',9.05,1.75,.62,'Техника безопасности',(.62,.64,.66)); chem.frame('N','solubility',11.6,1.85,1.15,'Таблица растворимости',(.62,.64,.66),False)
def demo(): return join([box(2.4,.88,.62,'paintwood_chip',(.86,.86,.82),.006).tess(.3),box(2.46,.03,.70,'ceramic',(.70,.72,.70),.004,y=.88).tess(.25)]+[box(.55,.55,.012,'paintwood',(.80,.82,.80),.004,x=-.88+i*.59,y=.2,z=.315).tess(.4) for i in range(4)])
sc.add('chem',demo,10.75,F2,6.7,90); sc.solid(10.38,F2,5.5,11.12,F2+.95,7.9); on_desk('chem',10.75,F2+.912,6.7,90,[(lambda:hero('chemistry_set').s(.95),-.35,.0,0),(lambda:hero('vintage_microscope').s(.95),.55,-.05,200),(lambda:open_book('book2'),.95,.05,8),(lambda:lay_book('cov_chem'),.88,-.22,20)]); tdesk(chem,9.75,8.95,[(lambda:lay_book('cov_journal',.21,.022),-.3,0,8),(lambda:stack(['tetr2','tetr1','tetr2'],4),.35,-.1,-4),(lambda:hero('stationery_supplies',['pencilcup','pen_fancy']),.05,-.2,0)],(.50,.34,.22)); cab(chem,'E',4.35,21,(.80,.80,.76)); cab(chem,'E',5.3,22,(.80,.80,.76)); cab(chem,'E',9.2,23,(.80,.80,.76)); chem.frame('E','mult' if 0 else 'smoke',7.2,1.8,.52,'Курение — яд!'); chem.hang('N',lambda:sink(),9.9,0,0); chem.hang('N',lambda:hydrant() if 0 else extinguisher(),16.2,.55,.085); chem.hang('N',lambda:switch(2),16.55,1.45,.012,key='sw2'); chem.S['N'].put('tape',2.6,1.7,.5); lamps(chem,[(11.2,5.2),(15.6,5.2),(11.2,8.2),(15.6,8.2)],'tube',on=lambda i:i in (0,2)); curtains(chem,SW['chem'],2.1,(.42,.52,.66),seed=8); wear(chem); stains(chem,3); chem.hang('N',clock,14.2,2.55); sc.sounds.append(dict(k='drip',p=[9.9,F2+.9,3.8],cell='chem'))
# --- No 23, geography (peach, plank floor)
windows(geo,'S',SW['geo'],flakes=1.5,plants=2.4,rad=11,var=1); seats(geo,[21.45+i*1.30 for i in range(4)],[4.80,6.60,8.40],[2,3,0],BRN,['cov_geo','tetr3'],fill=.8); boardset(geo,lambda:triple('board_geo_l','board_geo_c','board_geo_r'),6.6)
tdesk(geo,19.75,8.7,[(globe,.42,-.1,130),(lambda:open_book('book2'),-.05,.08,6),(lambda:flatcard('test',.19).t(0,.001,0),-.42,.08,-14),(lambda:stack(['tetr3','tetr3','tetr1'],6),-.40,-.18,4)]); geo.frame('E','map_russia',6.0,1.95,2.5,'Российская Федерация. Физическая карта',(.45,.30,.18),False); geo.frame('N','map_world',23.6,1.85,2.0,'Политическая карта мира',(.45,.30,.18),False); cab(geo,'E',8.4,31); cab(geo,'E',9.33,32,top=globe); geo.hang('N',lambda:switch(2),20.5,1.45,.012,key='sw2'); geo.hang('N',clock,25.6,2.55); curtains(geo,SW['geo'],2.1,(.36,.50,.38),seed=2); lamps(geo,[(20.9,5.2),(24.8,5.2),(20.9,8.2),(24.8,8.2)],'tube',on=lambda i:0); wear(geo,k=.9); stains(geo,3); sc.add('geo',lambda:hero('pachira_aquatica_01').s(1.4).t(0,.24,0)+pot((.75,.72,.66),.15,.27),26.8,F2,4.0,80); sc.solid(26.5,F2,3.7,27.2,F2+.6,4.3); geo.fput('path',23,5.70,1.0,4.6,rot=90); sc.add('geo',lambda:join([hero('cardboard_box_01')]+[tube([(-.05+i*.04,.2,0),(-.12+i*.07,1.1,-.05)],.022,'paper',W1,8) for i in range(4)]),26.75,F2,5.0,15)
# --- No 24, informatics: CRT monitors along the walls
windows(inf,'S',SW['inf'],w=1.7,rad=9,var=0); boardset(inf,lambda:single('board_inf',1.9,1.04),7.6,lamp=False,chalk=False); k = 0
def station(x, z, ry, scr):
    sc.add('inf',comp_desk,x,F2,z,ry,key='cd'); a = math.radians(ry); c,s = math.cos(a),math.sin(a); P = lambda dx,dz:(x+c*dx+s*dz,z-s*dx+c*dz); H = F2+.7505
    for m,dx,dy,dz,r_,ky in ((lambda:crt(scr),-.10,0,-.10,rnd.normal()*7,('crt',scr)),(keyboard,-.08,-.095 if 0 else 0,.20,rnd.normal()*4,'kbd'),(mouse,.30,.004,.19,rnd.normal()*9,'mouse')): p = P(dx,dz); sc.add('inf',m,p[0],H+dy,p[1],ry+r_,key=ky)
    p = P(.30,-.05); sc.add('inf',tower,p[0],F2+.01,p[1],ry,key='tower'); p = P(.02+rnd.normal()*.06,.72+.15*RG()); sc.add('inf',lambda:chair((.24,.30,.42)),p[0],F2,p[1],ry+180+rnd.normal()*16,key=('chair',(.24,.30,.42))); w,d = (.45,.33) if abs(c)>.5 else (.33,.45); sc.solid(x-w,F2,z-d,x+w,F2+1.1,z+d); sc.solid(p[0]-.17,F2,p[1]-.17,p[0]+.17,F2+.5,p[1]+.17)
    if scr is not None: sc.sounds.append(dict(k='pc',p=[x,F2+.5,z],cell='inf'))
for i,scr in enumerate((0,1,None,0,2)): station(30.0+i*.96,4.02,0,scr)
for i,scr in enumerate((None,0,3,1)): station(34.18,5.75+i*.98,-90,scr)
for i,scr in enumerate((2,None,0)): station(30.6+i*.96,6.75,180,scr); 
for i in range(3): sc.add('inf',lambda:desk(0,(.24,.30,.42)),30.0+i*1.3,F2,8.45,90+RG()*2,key=('desk',0,(.24,.30,.42))); sc.solid(29.7+i*1.3,F2,7.85,30.3+i*1.3,F2+.75,9.05); [sc.add('inf',lambda:chair((.24,.30,.42)),30.45+i*1.3+.1*RG(),F2,8.45+s*.29,270+rnd.normal()*9,key=('chair',(.24,.30,.42))) for s in (-1,1)]; sc.add('inf',lambda:open_nb('nb_open2'),30.02+i*1.3,F2+.7415,8.2,92,key=('nb','nb_open2'),cl=1); sc.add('inf',lambda:lay_book('cov_inf'),29.9+i*1.3,F2+.7415,8.75,75,key=('lb','cov_inf'),cl=1)
inf.frame('E','solubility' if 0 else 'evac2',4.6,2.2,.7,None) if 0 else None; inf.put('E','note_hands' if 0 else 'grafs1',8.9,1.6,.3) if 0 else None; inf.frame('N','rules',32.2,1.95,.5,None); inf.hang('N',lambda:switch(2),29.6-.05,1.45,.012,key='sw2'); inf.hang('N',clock,31.3,2.5); lamps(inf,[(29.4,5.4),(32.6,5.4),(29.4,8.0),(32.6,8.0)],'sq',on=lambda i:i!=3); wear(inf,k=.6); stains(inf,1); inf.S['W'].put('tape',1.2,1.8,.5); [inf.hang('S',lambda:blind(.10,2.25,(.86,.80,.70)).r('y',0),x-.95+j*.105+(0 if j<7 else .55),.80,.10,turn=64+rnd.normal()*5,key=None if 0 else ('bl',)) for x in SW['inf'] for j in range(14)]; tdesk(inf,28.35,9.1,[(lambda:crt(1),.3,-.05,10),(keyboard,.25,.22,3),(lambda:lay_book('cov_inf'),-.35,.05,12)],(.62,.45,.30),ch=(.10,.10,.11)); sc.add('inf',lambda:hero('television_02').s(1.45),28.0,F2+2.05,4.25,45); sc.add('inf',lambda:box(.62,.03,.5,'metal_worn',(.3,.3,.3),.004)+box(.05,.05,.7,'metal_worn',(.3,.3,.3),.004,y=-.05,z=-.3),28.0,F2+2.02,4.25,45)
# ============================ canteen =======================================
windows(cant,'S',SW['cant'],plants=.8,rad=11,flakes=1.5); lamps(cant,[(x,z) for x in (10.8,14.0,17.2) for z in (5.4,8.2)],'tube',on=lambda i:i in (1,2,4)); 
for i,x in enumerate((10.1,12.4,14.7,17.0)):
    for j,z in enumerate((5.35,8.25)):
        if (i,j) == (1,0): continue
        a = rnd.normal()*2; sc.add('cant',ctable,x,0,z,90+a,key='ctable'); sc.solid(x-.38,0,z-.76,x+.38,.75,z+.76)
        for s in (-1,1): q = x+s*(.62+.1*RG()); sc.add('cant',cbench,q,0,z+rnd.normal()*.05,90+rnd.normal()*3,key='cbench'); sc.solid(q-.13,0,z-.7,q+.13,.45,z+.7)
        for _ in range(rnd.poisson(2.2)): dx,dz = rnd.normal()*.14,(RG()-.5)*1.1; sc.add('cant',*[((lambda:plate(),),(lambda:glass_cup(),),(lambda:tray(),),(lambda:glass_cup(False),))[int(RG()*4)][0]],x+dx,.743,z+dz,RG()*360,cl=1)
        sc.add('cant',lambda:lathe([(0,0),(.022,0),(.024,.05),(.015,.075),(0,.08)],'ceramic',W1,10)+lathe([(0,0),(.03,0),(.036,.08),(.034,.08),(.028,.005)],'ceramic',(.80,.60,.5),12,TWO).t(.09,0,.02)+join([box(.06,.11,.0008,'paper',W1,.0002,x=.09,z=.02+k*.004,y=.03).r('z',0) for k in range(5)]),x,.743,z+.1*rnd.normal(),0,key='salt',cl=1)
sc.add('cant',lambda:counter(3.6),20.55,0,6.6,-90); sc.solid(20.1,0,4.75,21.0,1.,8.45); cant.put('N','slogan',17.6,2.60,3.2); cant.frame('E','menu',9.1,1.75,.50,'Меню на 23 декабря',(.62,.42,.26)); cant.hang('N',lambda:sink(),19.9,0,0); cant.hang('N',lambda:sink(),19.2,0,0); cant.put('N','note_hands',19.55,1.55,.28,rot=1.5,ex='Объявление'); cant.hang('W',clock,6.7,2.55); cant.frame('W','flag',5.0,1.9,1.0,None)
def hatch(): return join([box(2.6,1.25,.03,'metal_worn',(.72,.74,.74),.004,y=0).tess(.3)]+[box(2.56,.006,.036,'metal',(.55,.56,.56),.001,y=.06+i*.075) for i in range(15)]+[box(.09,1.35,.05,'paintwood',W1,.005,x=s*1.33,y=-.05,grain='y') for s in (-1,1)]+[box(2.75,.09,.05,'paintwood',W1,.005,y=1.25)])
cant.hang('E',hatch,6.6,1.12,.02); on_desk('cant',20.55,.982,6.6,-90,[(lambda:join([tray().t(0,i*.021,0) for i in range(9)]),-1.45,.0,4),(lambda:join([plate().t(.003*rnd.normal(),i*.007,.003*rnd.normal()) for i in range(12)]),-.85,.05,0),(lambda:hero('pot_enamel_01').s(1.7),-.1,-.05,20),(lambda:hero('pot_enamel_01',['base']).s(1.4),.5,-.02,70),(lambda:join([glass_cup(True).t((i%4)*.085,0,(i//4)*.085) for i in range(12)]),1.0,-.12,0)]); wear(cant,k=.6); stains(cant,3); sc.add('cant',bin_,9.2,0,4.0,key='bin'); sc.add('cant',lambda:hero('dustpan'),9.6,0,3.9,40)
for s in 'NSW': cant.S[s].put('leak1',2.2,1.3,.9,.7)
# ============================ washroom (reference 6) ========================
PG = (.60,.76,.61); windows(wc,'N',[10.6],1.2,1.3,1.5,rad=0,var=3); lamps(wc,[(10.0,-1.4),(10.6,-4.6)],'globe',on=lambda i:0,fl=(0,1),power=1.15); pf = sc.surf('wc',(11.05,F2+.17,-2.75),(1,0,0),(0,0,-1),1.55,3.65,46); 
SQ = [(11.95,-3.35),(11.95,-4.55),(11.95,-5.75)]; H = [(x-11.05-.19,-2.75-z-.27,x-11.05+.19,-2.75-z+.27) for x,z in SQ]; pf.region(0,0,1.55,3.65,'tile_floor',(1,1,1),H); pe = sc.surf('wc',(11.05,F2,-6.4),(0,0,1),(0,1,0),3.65,.17,46); pe.region(0,0,3.65,.17,'tile_floor',(.9,.9,.9)); pe = sc.surf('wc',(11.05,F2,-2.75),(1,0,0),(0,1,0),1.55,.17,46); pe.region(0,0,1.55,.17,'tile_floor',(.9,.9,.9)); sc.floors.append((11.05,12.6,-6.4,-2.75,F2+.17))
def part(l, h, t=.10): return box(l,h,t,'ceramic',(1,1,1),.004)
def partw(cell, x0, z0, x1, z1, y, h, th=.10):
    """Tiled partition with lightmapped faces and a painted cap."""
    ax = abs(x1-x0) > abs(z1-z0); l = abs(x1-x0)+abs(z1-z0); a,b = min(x0,x1),min(z0,z1); fs = [((a,y,b+th/2),(1,0,0)),((a+l,y,b-th/2),(-1,0,0))] if ax else [((a+th/2,y,b+l),(0,0,-1)),((a-th/2,y,b),(0,0,1))]; o = []
    for p,u in fs: f = sc.surf(cell,p,u,(0,1,0),l,h,46); f.region(0,0,l,h,'tile_wall',(.98,.97,.93)); o.append(f)
    sc.add(cell,lambda:box(l+.02 if ax else th+.03,.05,th+.03 if ax else l+.02,'paintwood_chip',PG,.006).tess(.25),a+(l/2 if ax else 0),y+h,b+(0 if ax else l/2))
    for e in (0,1): sc.add(cell,lambda:box(.06 if ax else th+.02,h+.03,th+.02 if ax else .06,'paintwood_chip',PG,.006,grain='y').tess(.25),a+(l*e if ax else 0),y,b+(0 if ax else l*e))
    sc.solid(a-(0 if ax else th/2),y,b-(th/2 if ax else 0),a+(l if ax else th/2),y+h,b+(th/2 if ax else l)); return o
Y = F2+.17; P1 = [partw('wc',11.15,z,12.6,z,Y,1.35) for z in (-3.95,-5.15)]; P0 = partw('wc',10.95,-2.75,12.6,-2.75,F2,2.0,.12); P2 = partw('wc',8.4,-2.75,9.5,-2.75,F2,2.0,.12)
for i,(x,z) in enumerate(SQ): sc.add('wc',squat,x,Y+.002,z,-90,key='squat'); sc.add('wc',lambda:cistern(PG).t(0,-.0,0),12.58,Y,z,-90,key='cist')
P1[0][0].put('grafs0',.8,.85,.55,rot=-4); P1[1][0].put('graf4',.72,.72,1.3,.85); P1[0][1].put('graf5',.72,.70,1.3,.85); P0[1].put('graf2',.85,1.25,1.5,.98); P0[0].put('graf1',.8,1.35,1.4,.92); P2[1].put('grafdoor',.55,1.05,.9,1.6); wc.put('E','grafs1',-3.4,1.3,.5,rot=3); wc.put('E','grafs2',-5.75,1.25,.55,rot=-5); wc.put('W','graf3',-4.4,1.22,2.0,rot=1); wc.put('N','grafs1',9.2,1.4,.5,rot=2); wc.put('W','note_smoke',-1.9,1.62,.26,rot=-2,ex='НЕ КУРИТЬ!'); wc.put('W','note_hands',-1.0,1.70,.24,ex='Объявление'); exam('graf2',(11.8,F2+1.25,-2.82),(0,0,-1),1.5,.98,'Надписи на стене'); exam('graf3',(8.42,F2+1.22,-4.4),(1,0,0),2.0,1.2,'Надписи на стене')
sc.add('wc',lambda:pipe([(0,0,0),(0,3.3,0)],.055,PG,10,.3),8.55,F2,-6.25); sc.add('wc',lambda:join([pipe([(0,2.66,0),(0,2.66,-3.9)],.024,PG),pipe([(0,2.42,0),(0,2.42,-3.9)],.017,PG)]),12.5,F2,-2.45); sc.add('wc',lambda:pipe([(0,0,0),(0,3.3,0)],.045,PG,9,.3),12.45,F2,-2.55); [wc.hang('W',urinal,z,0,0,key='uri') for z in (-3.5,-4.25,-5.0)]; [wc.hang('W',sink,z,0,0,key='sink') for z in (-.95,-1.75)]; wc.hang('W',lambda:mirror(.5,.6),-.95,1.35,.004) ; sc.solid(8.4,F2,-2.05,8.9,F2+.9,-.65); sc.solid(8.4,F2,-5.2,8.75,F2+1.1,-3.3); wc.hang('W',lambda:pipe([(-2.8,.44,.03),(2.8,.44,.03)],.017,PG),-3.0,0,0); sc.add('wc',bucket,12.3,F2,-2.35,40); sc.add('wc',lambda:mop().r('z',8).r('x',-8),12.4,F2+.01,-1.6,-70); sc.add('wc',lambda:bin_((.55,.12,.10)),12.25,F2,-.5,0); sc.add('wc',lambda:radiator(6,PG),10.6,F2+.2,-6.28,0); [wc.fput('puddle',*q) for q in ((9.3,-1.4,.8),(10.0,-4.6,1.1))]; pf.put('puddle',.6,1.2,.7); wear(wc,'NSWE',1.0); stains(wc,3); [wc.cput('stain0',11.8,-4.2,1.7,1.5)]; sc.sounds += [dict(k='drip',p=[8.6,F2+.95,-.95],cell='wc'),dict(k='pipes',p=[12.4,F2+2.4,-4.5],cell='wc')]
[f.put('peel0',.4,.35,.35) for f in (P1[1][1],)]; wc.put('E','leak0',-3.4,1.4,1.0,1.2); wc.put('E','leak2',-5.6,1.5,.9,1.3); wc.hang('N',lambda:vent(.28),11.95,2.7,.01)
# ============================ gym ===========================================
windows(gym,'S',(44.8,48.4,52.0,55.6),2.7,2.7,2.7,rad=0,sillp=False,var=1); [gym.hang('S',lambda:join([card('net',.9,.9,seg=9,flags=TWO).t(-.9+i*.9,.45+j*.9,0) for i in range(3) for j in range(3)]),x,2.7,.07,key='gnet') for x in (44.8,48.4,52.0,55.6)]; lamps(gym,[(x,z) for x in (45.5,50.2,54.9) for z in (1.2,6.9)],'sq',on=lambda i:i in (0,3,4),power=3.2)
def lines(f, L_, c, w=.05): [f.region(min(a,c_)-w/2,min(b,d)-w/2,max(a,c_)+w/2,max(b,d)+w/2,'planks',c,lift=.0008,valid=False) for a,b,c_,d in L_]
def circle(f, x, y, R_, c, w=.05, a0=0, a1=360): N_ = 26; [f.poly([(x+q*math.cos(t),y+q*math.sin(t)) for q,t in ((R_-w,s0),(R_,s0),(R_,s1),(R_-w,s1))],'planks',c,lift=.0009) for i in range(N_) for s0,s1 in ((math.radians(a0+(a1-a0)*i/N_),math.radians(a0+(a1-a0)*(i+1)/N_)),)]
lines(gym.F,[(.8,.8,15.2,.8),(.8,10.6,15.2,10.6),(.8,.8,.8,10.6),(15.2,.8,15.2,10.6),(8,.8,8,10.6)],(.92,.91,.86)); circle(gym.F,8,5.7,1.7,(.92,.91,.86)); circle(gym.F,.8,5.7,4.2,(.75,.20,.14),a0=-90,a1=90); circle(gym.F,15.2,5.7,4.2,(.75,.20,.14),a0=90,a1=270); lines(gym.F,[(3.4,1.9,3.4,9.5),(12.6,1.9,12.6,9.5),(3.4,1.9,12.6,1.9),(3.4,9.5,12.6,9.5)],(.20,.38,.62))
[gym.hang('N',wallbars,44.2+i*.95,0,0,key='wb') for i in range(8)]; gym.hang('E',hoop,4.1,3.2,1.0); gym.hang('W',hoop,4.1,3.2,1.0); [sc.add('gym',lambda:box(.30,.34,11.4,'whitewash_old' if 0 else 'paintwood',(.90,.89,.84),.01).tess(.6),x,5.96,4.1,key='beam') for x in (46.2,50.2,54.2)]; [sc.add('gym',gbench,x,0,z,r_,key='gb') for x,z,r_ in ((47,9.35,0),(51.2,9.35,0),(54,-1.1,2))]; [sc.solid(x-1.7,0,z-.15,x+1.7,.32,z+.15) for x,z in ((47,9.35),(51.2,9.35),(54,-1.1))]; sc.add('gym',lambda:join([mat().t(.01*rnd.normal(),i*.071,.012*rnd.normal()) for i in range(6)]),56.7,0,1.0,88); sc.solid(56.2,0,0,57.2,.45,2.0); sc.add('gym',goat,55.3,0,2.4,65); sc.solid(54.95,0,2.05,55.65,1.2,2.75); [sc.add('gym',(lambda c=c:ball(c)),x,0,z,RG()*360,cl=1) for x,z,c in ((49.1,6.8,(.80,.40,.17)),(56.6,6.4,(.80,.40,.17)),(57.4,8.9,(.86,.84,.78)),(43.2,8.8,(.80,.40,.17)))]; [sc.add('gym',medball,x,0,z,40,key='mb',cl=1) for x,z in ((57.6,5.3),(57.75,4.95),(57.45,5.0))]; [sc.add('gym',lambda:rope(5.9),52.6+i*.8,0,-.5,key='rope') for i in range(2)]; sc.add('gym',mat,47.4,0,3.2,14); gym.hang('E',lambda:framed('smoke',.6),8.6,1.9); gym.hang('E',clock,8.6,3.3); gym.hang('W',lambda:switch(3),3.4,1.5,.012); wear(gym,k=.8); stains(gym,4); [gym.hang('E',lambda:radiator(14,(.62,.72,.62)),z,.3,.1,key='rad14') for z in (1.5,7.0)]; sc.sounds.append(dict(k='vent',p=[50,6,4],cell='gym'))
# ============================ outside =======================================
G = -.6
for z0,z1 in ((-46,-.5),(10.3,56)): f = sc.surf('ext',(-34,G,z1),(1,0,0),(0,0,-1),130,z1-z0,3.2,ext=True); f.region(0,0,130,z1-z0,'snow')
def ew(o, u, w, y1, mat='brick', dens=7): f = sc.surf('ext',o,u,(0,1,0),w,y1-o[1],dens,ext=True); f.region(0,0,w,y1-o[1],mat)
ew((4.6,G,-.5),(0,0,-1) if 0 else (0,0,-1),6.4,10.8) if 0 else ew((4.6,G,-6.9),(0,0,1),6.4,10.8); ew((13.0,G,-.5),(0,0,-1),6.4,7.4); ew((16.6,G,-7.4),(0,0,1),6.9,3.72); ew((33.4,G,-.5),(0,0,-1),6.9,3.72); ew((42.0,G,-2.1),(0,0,1),1.6,7.0)
rf = sc.surf('ext',(16.5,3.72,-.45),(1,0,0),(0,0,-1),17,7.05,9,ext=True); rf.region(0,0,17,7.05,'snow'); 
for i,(x,z,h) in enumerate(((3,19,10),(11.5,24,11.5),(18.5,17.5,9),(26,27,12),(33,20,10),(47,24,11),(-7,26,12),(56,19,10),(9,-19,11),(16,-25,12),(25,-17,9),(31,-27,12),(38,-20,11),(-5,-22,12))): sc.add('ext',(lambda i=i:birch(10,i%4)),x,G-.05,z,i*77,key=('birch',i%4),scale=h/10)
[sc.add('ext',fence,-30+i*2.5,G,z,key='fence') for z in (40,-33) for i in range(44)]; [sc.add('ext',goal,x,G,z,r_,key='goal') for x,z,r_ in ((14,33,90),(38,33,90))]; [sc.add('ext',lamppost,x,G,z,r_,key='lampp') for x,z,r_ in ((-2,15,180),(29,15.5,180),(4,-13,0),(34,-14,0))]
for r in ROOMS.values(): sc.cells[r.c] = dict(b=[r.x0,r.y,r.z0,r.x1,r.y+r.h,r.z1])
sc.cells['ext'] = dict(b=[-34,-1,-46,96,12,56]); sc.cells['doors'] = dict(b=[0,0,0,0,0,0])
for c,x,y,z in (('c1',23.4,2.45,3.35),('vest',24.95,2.55,-1.3),('prim',1.6,2.45,3.65),('rus',2.3,F2+2.55,3.65),('chem',14.2,F2+2.55,3.65),('geo',25.6,F2+2.55,3.65),('inf',31.3,F2+2.5,3.65),('cant',8.85,2.55,6.7),('gym',58.1,3.3,8.6)): sc.sounds.append(dict(k='tick',p=[x,y,z],cell=c))
