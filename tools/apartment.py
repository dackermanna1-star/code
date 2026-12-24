"""The apartment: twelve rooms, authored in metres. x east, y north, z up."""
from kit import *
S=Scene('apartment')
D=lambda n,*a,**k: door(S,n,*a,**k)
WIN=2.84
# ---- openings used on both faces of a wall
LH=(1.2,3.0,0,2.55)                        # living <-> hall
FH=(1.2,3.0,0,2.55)                        # foyer <-> hall
dST,dLA,dOF,dB2=(4.1,5.0,0,2.3),(6.6,7.5,0,2.3),(9.9,10.8,0,2.3),(14.4,15.3,0,2.3)
dPR=(6.45,7.35,0,2.3); dBA,dCL=(18.5,19.4,0,2.3),(21.5,22.4,0,2.3); dOC=(4.35,5.45,0,2.45)
dFO=(9.5,10.4,0,2.3); dUP=(4.1,5.0,0,2.3); dFR=(1.15,2.15,0,2.4)
WL=(.2,8.4,.03,WIN); WD=(9.0,12.2,.03,2.7); WK=(13.3,16.7,1.02,2.6); WP=(17.95,22.75,.03,WIN); WO=(9.1,11.6,.75,2.65); W2=(13.3,16.4,.5,2.65); WB=(18.1,20.05,.95,2.6)
SKY=(13.0,16.5,8.75,11.75)
def jamb(x0,x1,z0,z1,y,s,mat='wall',t=.3,axis='y'):
    """window reveal through the facade; s=-1 south, +1 north"""
    a,b=sorted((y,y+s*t)); S.panel((x0,a,z0),(0,0,1),(0,1,0),z1-z0,t,mat,col=False) if False else None
    S.box((x0-.02,a,z0-.02),(x0,b,z1+.02),mat,bev=0,lm='v'); S.box((x1,a,z0-.02),(x1+.02,b,z1+.02),mat,bev=0,lm='v'); S.box((x0,a,z1),(x1,b,z1+.02),mat,bev=0,lm='v'); S.box((x0,a,z0-.02),(x1,b,z0),'stone_sill',bev=.001,lm='v')
def glazing(x0,x1,z0,z1,y,xs,fr='bronze',d=.09,hidden=None,skipg=()):
    w=.05; S.box((x0,y-d,z0),(x1,y,z0+w),fr,lm='v'); S.box((x0,y-d,z1-w),(x1,y,z1),fr,lm='v')
    e=[x0,*xs,x1]
    for q in e: a=min(max(q-w/2,x0),x1-w); S.box((a,y-d,z0+w),(a+w,y,z1-w),fr,lm='v')
    for k,(a,b) in enumerate(zip(e,e[1:])):
        if k in skipg: continue
        S.box((a+w/2,y-d/2-.012,z0+w),(b-w/2,y-d/2+.012,z1-w),'glass',bev=0,lm='v',norays=1)
    if z0<.1: S.col((x0,y-d,z0),(x1,y,z1))
# ================================================================= LIVING
shell(S,'living',0,8.6,0,6.0,hS=[WL],hN=[LH],no='E',hC=[])
S.open+=[('living','dining',((8.6,0,0),(8.6,6,0),(8.6,6,3),(8.6,0,3)),None),('living','hall',((1.2,6.07,0),(3,6.07,0),(3,6.07,2.55),(1.2,6.07,2.55)),None)]
jamb(*WL,0,-1); glazing(*WL,-.12,[1.08,3.52,5.96],skipg=(0,))
with S.node('hidden_panel',(1.05,-.165,0),t='door',ang=-100,label='Window panel',snd='win',portal='salt',w=.8):   # the pane that should not open
    for a,b in (((.225,-.2,.08),(.27,-.13,2.79)),((1.01,-.2,.08),(1.055,-.13,2.79)),((.27,-.2,.08),(1.01,-.13,.125)),((.27,-.2,2.745),(1.01,-.13,2.79))): S.box(a,b,'bronze',bev=.002)
    S.box((.27,-.175,.125),(1.01,-.155,2.745),'glass',bev=0,norays=1); S.cyl((.30,-.13,1.05),.011,.03,'brass',axis=(0,1,0)); S.tube([(.30,-.1,1.05),(.30,-.1,.93)],.007,'brass'); S.col((.225,-.2,.08),(1.055,-.13,2.79))
S.mark('salt',(.64,-.165,.08),0,w=.83,h=2.71)
cove(S,0,8.6,0,6.0,w=.62,W=34,sides='NSW')
for x in (1.4,3.2,5.0,6.8): downlight(S,x,5.68,2.78,W=16)
for x in (2.1,4.3,6.5): downlight(S,x,.31,2.78,W=7)
curtain(S,'curtain_l1',.12,1.35,.13,'linen_heavy',z1=2.77,open_to='L',seed=2); curtain(S,'curtain_l2',7.55,8.5,.13,'linen_heavy',z1=2.77,open_to='R',seed=3)
curtain(S,'sheer_l1',1.4,2.3,.07,'sheer',z1=2.77,open_to='L',seed=4,amp=.03,folds=10); curtain(S,'sheer_l2',6.7,7.55,.07,'sheer',z1=2.77,open_to='R',seed=5,amp=.03,folds=10)
S.box((.05,.05,2.765),(8.55,.17,2.78),'bronze',lm='v')
# media wall
with S.at(0,0,0): S.box((0,1.15,0),(.07,4.95,2.78),'travertine',bev=.003,skip='xz',uvrot=0)
for y in (1.12,4.98): S.light('AREA',(.03,y,1.4),7,(1,.72,.44),size=2.6,size2=.02,dir=(.25,-1 if y<2 else 1,0)); S.box((.015,y-.012,.1),(.03,y+.012,2.7),'led_warm',bev=0,lm='v')
S.box((.07,1.45,.28),(.50,4.65,.62),'walnut',bev=.002,skip='x'); S.col((0,1.4,.2),(.5,4.7,.62))
for k in range(4):
    y=1.46+k*.7975
    with S.node(f'media_{k}',(.50,y+(.79 if k%2 else .003),0),t='door',ang=100 if k%2 else -100,label='Cabinet',snd='cup'): S.box((.50,y+.002,.283),(.518,y+.7935,.617),'walnut',bev=.0015,sub=.3)
S.light('AREA',(.3,3.05,.27),5,(1,.72,.44),size=.1,size2=3.0,dir=(0,0,-1))
with S.node('tv',(.12,3.05,1.35),t='tv',label='Television'):
    S.box((.075,2.17,.86),(.10,3.93,1.86),'black_metal',bev=.004); S.box((.099,2.178,.87),(.1025,3.922,1.852),'tv_screen',bev=0,uvo=(0,0)); S.mark('tv_screen',(.1035,3.05,1.361),90,w=1.744,h=.982)
S.box((.12,2.55,.62),(.21,3.55,.675),'speaker',bev=.008,lm='v'); S.box((.119,2.56,.628),(.2105,3.54,.667),'speaker_mesh',bev=.004,lm='v')
S.pick('Games console','gaming_console',.28,4.2,.62,96,ground=True); S.pick('Controller','gamepad',2.95,3.4,.392,30,ground=True,mass=.2,sc=1)
S.model('antique_ceramic_vase_01',.28,1.78,.62,0,.72,ground=True); stack(S,.27,2.15,.62,3); S.model('standing_picture_frame_01',.24,4.5,.62,80,.8,ground=True)
rug(S,1.35,1.35,4.75,4.65,'rug_wool')
# sofa: low modular, boucle, facing the media wall
def sofa():
    fb='boucle'; lg='black_wood'
    with S.at(5.55,1.0,0,90):   # local x runs north, local -y faces west... front at y=0.. depth +y toward west
        pass
    W=.96
    def seat(cx,cy,w,d,sd,back=True): 
        S.pillow(w-.012,d,.20,fb,(cx,cy,.27),wr=.007,flat=1,pw=8,seed=sd,piping=fb,sag=.012); 
    x0=4.02; xb=5.42
    S.box((x0+.03,1.02,.075),(xb,4.98,.29),fb,bev=.03,lm='v',sub=.2)                       # plinth base upholstered
    S.box((x0+.10,1.12,.0),(xb-.10,4.88,.08),lg,skip='Zz',lm='v')
    seats=[(1.72,1.20),(2.93,1.20),(4.14,1.20)]
    for k,(cy,w) in enumerate(seats): 
        with S.at(4.50,cy,.27,90): S.pillow(w-.012,.98,.20,fb,wr=.008,flat=1,pw=8,seed=20+k,sag=.014,n=30)
        with S.at(5.10,cy,.44,R3=rotz(90)@rotx(-78)@np.diag([1,1,1])): S.pillow(w-.05,.46,.20,fb,(0,.16,-.1),wr=.016,seed=40+k,pw=5,flat=.4,n=30)
    S.box((5.18,1.02,.10),(5.44,4.98,.74),fb,bev=.05,lm='v',sub=.16)                      # back
    for a,b in ((1.0,1.13),(4.79,5.0)): S.box((x0+.02,a-.02,.10),(5.42,b+.02,.60),fb,bev=.045,lm='v',sub=.16)
    S.col((4.0,.98,0),(5.2,5.02,.44)); S.col((5.18,.98,0),(5.46,5.02,.74)); S.col((4.0,.96,0),(5.44,1.16,.60)); S.col((4.0,4.77,0),(5.44,5.02,.60))
    for cy,rz,ty,m,sd,w in ((1.42,20,-68,'cush_rust',1,.48),(1.72,-6,-62,'cush_linen',2,.54),(4.42,-14,-66,'cush_green',3,.50),(4.05,8,-60,'cush_linen',4,.42)):
        with S.at(4.80,cy,.47,R3=rotz(90+rz)@rotx(-ty)): S.pillow(w,w,.17,m,(0,w/2-.02,-.07),wr=.02,seed=sd,n=32)
sofa(); cloth(S,'throw','knit',4.7,4.93,.12,90,sc=.92)
# coffee tables
S.model('coffee_table_round_01',2.75,3.0,.014,12,1.0,ground=True); zt=.0
P=np.vstack([p.P for p in S.parts if p.mat.startswith('m:coffee_table_round_01')]); zt=float(P[:,2].max())
S.model('side_table_01',4.75,5.42,0,0,.9,ground=True); zs=float(np.vstack([p.P for p in S.parts if p.mat.startswith('m:side_table_01')])[:,2].max())
zz=stack(S,2.55,3.12,zt,3); S.pick('Magnifying glass','magnifying_glass_01',2.52,3.12,zz,40,ground=True)
with S.node('mug_l',(2.98,2.84,zt),t='pick',label='Coffee cup',mass=.3,fill='coffee'): mug(S,2.98,2.84,zt,rz=35)
S.lathe([(.046,.0003),(.043,.0006),(.040,.0003)],(2.86,3.22,zt),'water_ring',32)
S.poly([(2.62,2.60),(2.84,2.56),(2.88,2.84),(2.66,2.88)],zt,zt+.005,'mags_a',bev=.0005,uvo=(-2.62,-2.56))
with S.node('remote',(3.05,3.18,zt),t='remote',label='Remote control',mass=.15):
    with S.at(3.05,3.18,zt,-28):
        S.box((-.02,-.085,0),(.02,.085,.014),'black_plastic',bev=.004)
        for i in range(3):
            for j in range(6): S.cyl((-.011+i*.011,-.06+j*.016,.0135),.0035,.0014,'rubber_g',seg=10)
        S.cyl((0,.055,.0135),.0125,.0012,'rubber_g',seg=20)
# lounge corner
S.model('mid_century_lounge_chair',1.75,5.05,0,150,1.0,ground=True); S.model('Ottoman_01',3.15,5.25,0,8,.62,ground=True)
S.model('pachira_aquatica_01',8.05,5.45,.30,40,.95,only=['bark_a','leaves_a'],ground=True,maxt=26000); 
def planter(x,y,r=.24,h=.42,mat='planter'):
    S.lathe([(0,0),(r*.72,0),(r*.78,.01),(r,h-.02),(r,h),(r-.018,h),(r-.03,h-.05),(0,h-.05)],(x,y,0),mat,44,col=True); S.lathe([(r-.026,h-.048),(r*.5,h-.040),(0,h-.036)],(x,y,0),'soil',30)
planter(8.05,5.45); planter(8.1,.75,.20,.36,'planter_dk'); S.model('calathea_orbifolia_01',8.1,.75,.32,0,1.7,only='_a',ground=True); S.model('calathea_orbifolia_01',8.14,.70,.31,130,1.5,only='_b',ground=True)
# arc floor lamp
S.lathe([(0,0),(.17,0),(.175,.006),(.175,.05),(.17,.056),(0,.056)],(5.85,5.3,0),'marble_dk',44,col=True)
S.tube([(5.85,5.3,.05),(5.86,5.28,.9),(5.75,5.0,1.75),(5.2,4.4,2.12),(4.35,3.75,2.08),(4.1,3.55,1.98)],.0095,'brass',12,smooth=10)
with S.node('lamp_arc',(4.1,3.55,1.98),t='lamp',label='Floor lamp',target='living_lamp'): S.lathe([(.012,.02),(.05,.0),(.13,-.07),(.17,-.16),(.168,-.16),(.128,-.072),(.05,-.004),(0,-.002)],(4.1,3.55,1.98),'brass',44); S.lathe([(0,-.05),(.03,-.055),(.045,-.09),(.03,-.125),(0,-.135)],(4.1,3.55,1.98),'bulb',20)
S.light('SPOT',(4.1,3.55,1.90),42,(1,.72,.45),size=.09,spot=120,blend=.6); S.light('POINT',(4.1,3.55,1.94),7,(1,.72,.45),size=.05)
# bookshelf wall
def shelfwall(x0,x1,y,zt=2.78,d=.34):
    n=4; w=(x1-x0)/n; t=.032; S.box((x0,y-.012,0),(x1,y,zt),'walnut_dk',skip='Y',bev=0)
    for k in range(n+1): a=x0+k*w; S.box((max(x0,a-t/2),y-d,0),(min(x1,a+t/2),y-.012,zt),'walnut',skip='z')
    zs=[.0,.42,.80,1.18,1.56,1.94,2.32]
    for z in zs+[zt-t]: S.box((x0+t,y-d+.004,z),(x1-t,y-.012,z+t),'walnut')
    for k in range(n):
        with S.node(f'shelfdoor_{k}',(x0+k*w+(.02 if k%2==0 else w-.02),y-d,0),t='door',ang=-105 if k%2==0 else 105,label='Cabinet',snd='cup'): S.box((x0+k*w+.018,y-d-.018,.036),(x0+(k+1)*w-.018,y-d,.418),'walnut',bev=.0015,sub=.3)
    for z in zs[2:]: S.light('AREA',((x0+x1)/2,y-d+.04,z-.006),2.2,(1,.74,.47),size=x1-x0-.1,size2=.015,dir=(0,.5,-1)); 
    S.col((x0,y-d,0),(x1,y,zt)); return [[(x0+k*w+t/2+.01,x0+(k+1)*w-t/2-.01,z+t) for k in range(n)] for z in zs]
SH=shelfwall(4.2,8.35,6.0); yb=5.72
plan={1:'bbob',2:'obBb',3:'bBob',4:'oboB',5:'bobo'}
objs=[lambda x,z:S.model('marble_bust_01',x,yb+.08,z,0,.60,ground=True),lambda x,z:S.model('horse_statue_01',x,yb+.06,z,20,.8,ground=True),lambda x,z:S.model('ceramic_vase_02',x,yb+.07,z,0,.62,ground=True),lambda x,z:S.model('lambis_shell',x,yb+.06,z,30,.9,ground=True),
 lambda x,z:S.model('brass_vase_03',x,yb+.06,z,0,.55,ground=True),lambda x,z:S.model('Camera_01',x,yb+.02,z,160,.9,ground=True),lambda x,z:S.model('standing_picture_frame_02',x,yb+.06,z,8,.8,ground=True),lambda x,z:S.model('ceramic_vase_04',x,yb+.06,z,0,.6,ground=True)]
o=0
for lv,row in plan.items():
    for k,c in enumerate(row):
        a,b,z=SH[lv][k]
        if c=='b': books(S,a,b,yb,z,hmax=.29,fill=R(.55,1))
        if c=='B': books(S,a,b,yb,z,hmax=.29,fill=.45); stack(S,b-.2,yb+.11,z,4)
        if c=='o': objs[o%len(objs)]((a+b)/2-.12,z); stack(S,b-.18,yb+.12,z,2); o+=1
switch(S,(3.2,6.0,1.1),0,'living','Living room lights'); switch(S,(3.32,6.0,1.1),0,'living_lamp','Reading lamp'); socket(S,(3.9,6.0,.3),0); socket(S,(0,.75,.3),90,plug=True)
S.tube([(.04,.75,.29),(.12,.76,.12),(.2,.80,.004),(.42,.95,.004),(.30,1.25,.004),(.42,1.5,.004),(.40,1.7,.25)],.0022,'cable_w',6,smooth=6)
# ================================================================= DINING
shell(S,'dining',8.6,12.6,0,6.0,hS=[WD],no='WE')
S.open+=[('dining','kitchen',((12.6,0,0),(12.6,6,0),(12.6,6,3),(12.6,0,3)),None),('dining','balcony',((9,-.1,0),(12.2,-.1,0),(12.2,-.1,2.7),(9,-.1,2.7)),None)]
jamb(*WD,0,-1); glazing(9.0,12.2,.03,2.7,-.12,[10.6],skipg=(0,1)) if False else None
for a,b in (((9.0,-.21,.03),(12.2,-.10,.05)),((9.0,-.21,2.65),(12.2,-.10,2.7)),((9.0,-.21,.05),(9.05,-.10,2.65)),((12.15,-.21,.05),(12.2,-.10,2.65))): S.box(a,b,'bronze',lm='v')
def slider(n,x0,x1,y,ia):
    with S.node(n,(x0,y,0),**ia):
        for a,b in (((x0,y-.02,.05),(x0+.055,y+.02,2.65)),((x1-.055,y-.02,.05),(x1,y+.02,2.65)),((x0+.055,y-.02,.05),(x1-.055,y+.02,.12)),((x0+.055,y-.02,2.58),(x1-.055,y+.02,2.65))): S.box(a,b,'bronze')
        S.box((x0+.05,y-.008,.12),(x1-.05,y+.008,2.58),'glass',bev=0,norays=1); S.col((x0,y-.02,.05),(x1,y+.02,2.65)); S.box((x1-.045,y+.02,.95),(x1-.02,y+.05,1.25),'brass',bev=.003)
slider('balcony_fixed',9.05,10.65,-.18,dict(t='static')); slider('balcony_door',10.58,12.15,-.13,dict(t='slide',dist=-1.45,label='Balcony door',snd='win'))
cove(S,8.6,12.6,0,6,w=.62,W=16,sides='NS')
S.poly(S.rrect(9.35,2.62,11.95,3.72,.10),.715,.755,'walnut',bev=.006,uvo=(0,0))
for x in (9.95,11.35): S.poly([(x+.30*math.cos(a),3.17+.36*math.sin(a)) for a in np.linspace(0,2*math.pi,40,endpoint=False)],0,.03,'black_metal'); S.lathe([(.16,0),(.085,.10),(.07,.35),(.085,.60),(.20,.69)],(x,3.17,.025),'black_metal',36)
S.col((9.4,2.65,.70),(11.9,3.69,.755)); S.col((9.75,2.95,0),(11.55,3.4,.7))
for i,(x,y,rz) in enumerate(((9.95,2.36,180),(10.65,2.30,176),(11.38,2.38,184),(9.93,3.98,0),(10.70,3.99,3),(11.45,4.22,-24))):
    with S.node(f'chair_{i}',(x,y,0),t='move',label='Chair',mass=8): S.model('dining_chair_02',x,y,0,rz,1.0,ground=True)
for k,(x,z) in enumerate(((9.98,1.55),(10.65,1.62),(11.32,1.55))):
    S.tube([(x,3.17,z+.2),(x,3.17,2.99)],.0022,'cable_b',6); S.cyl((x,3.17,z+.13),.022,.075,'brass',seg=20); S.lathe([(.02,.135),(.075,.10),(.115,.045),(.13,-.02),(.115,-.085),(.075,-.12),(0,-.13)],(x,3.17,z),'globe',36); S.light('POINT',(x,3.17,z),17,(1,.75,.5),size=.13)
S.box((9.75,3.14,2.985),(11.55,3.20,3.0),'brass',lm='v')
S.model('ceramic_vase_03',10.35,3.10,.755,20,.55,ground=True); S.model('brass_vase_01',10.52,3.28,.755,0,.62,ground=True); S.pick('Wine bottle','wine_bottles_01',11.05,3.02,.755,0,only='burgundy',mass=1.2)
for i,(x,y) in enumerate(((11.25,2.86),(10.05,3.5),(11.42,3.45))):
    with S.node(f'wine_{i}',(x,y,.755),t='pick',label='Wine glass',mass=.15,fill='wine' if i<2 else 0): glass(S,x,y,.755,'wine',.03 if i<2 else 0)
for i,(x,y) in enumerate(((9.95,2.87),(10.65,2.87),(9.95,3.5),(10.70,3.5))): 
    with S.node(f'dplate_{i}',(x,y,.755),t='pick',label='Plate',mass=.4): plate(S,x,y,.755); 
    S.poly(S.rrect(x+.17,y-.05,x+.25,y+.13,.004),.755,.758,'napkin'); 
picture(S,10.6,5.985,1.62,0,1.8,1.2,'art1',crooked=.7)
S.box((9.3,5.56,.18),(11.9,6.0,.78),'walnut',skip='Y'); S.col((9.3,5.55,0),(11.9,6,.78))
for k in range(52): x=9.325+k*.0495; S.box((x,5.545,.20),(x+.03,5.562,.765),'walnut',bev=.004,skip='Y',lm='v')
S.box((9.45,5.64,0),(11.75,5.9,.18),'black_metal',skip='zZ',lm='v'); S.model('potted_plant_04',9.65,5.78,.78,0,1.05,ground=True); S.model('book_encyclopedia_set_01',11.3,5.8,.78,0,.8,only=['book01','book02','book03','book04','book05','book06'],ground=True); S.model('mantel_clock_01',10.7,5.8,.78,2,.8,ground=True); S.pick('Compass goblet','brass_goblets',10.1,5.75,.78,0,only='01')
switch(S,(12.35,6.0,1.1),0,'dining','Dining lights'); picture(S,8.62,0,0,0,.01,.01,'art3') if False else None
# ================================================================= KITCHEN
shell(S,'kitchen',12.6,17.4,0,6.0,hS=[WK],no='W',wN='zellige')
S.open+=[('kitchen','balcony',((13.3,-.1,1.0),(16.7,-.1,1.0),(16.7,-.1,2.6),(13.3,-.1,2.6)),None)]
jamb(*WK,0,-1); glazing(*WK,-.12,[14.43,15.57])
for x in (13.6,15.0,16.4):
    for y in (1.35,4.75): downlight(S,x,y,3.0,W=13)
cN=cab(S,'kn',12.75,5.4,0,3.99,.60,.80,0,[('D',.8,3),('L',.6),('X',.79),('D',.9,3),('R',.45),('L',.45)],mat='walnut',label='Cabinet')
S.box((12.72,5.37,.88),(14.13,6.0,.92),'marble',bev=.003); S.box((14.13,5.37,.88),(14.92,5.42,.92),'marble',bev=.003); S.box((14.13,5.94,.88),(14.92,6,.92),'marble',bev=.003); S.box((14.92,5.37,.88),(16.74,6.0,.92),'marble',bev=.003); S.col((12.72,5.37,.8),(16.74,6,.92))
# oven + induction hob in the N run (module 2: x 14.15..14.94)
with S.at(14.53,5.4,0):
    S.box((-.39,.03,.16),(.39,.56,.84),'oven_in',bev=.001,skip='y',lm='v') if False else None
    for a,b in (((-.38,.03,.12),(-.365,.56,.72)),((.365,.03,.12),(.38,.56,.72)),((-.365,.03,.12),(.365,.56,.135)),((-.365,.03,.705),(.365,.56,.72)),((-.365,.55,.135),(.365,.56,.705))): S.box(a,b,'oven_in',lm='v')
    for z in (.30,.48): [S.tube([(-.36,.06+q*.05,z),(.36,.06+q*.05,z)],.0022,'steel',6) for q in range(9)]
    with S.node('oven_door',(0,.02,.115),t='door',ang=88,axis='x',label='Oven',snd='oven'):
        S.box((-.392,-.02,.115),(-.30,.02,.725),'steel'); S.box((.30,-.02,.115),(.392,.02,.725),'steel'); S.box((-.30,-.02,.115),(.30,.02,.20),'steel'); S.box((-.30,-.02,.62),(.30,.02,.725),'steel'); S.box((-.30,-.016,.20),(.30,.012,.62),'glass_dark',bev=0); S.tube([(-.31,-.058,.675),(.31,-.058,.675)],.009,'steel',12); [S.cyl((q,-.02,.675),.007,.038,'steel',axis=(0,-1,0),seg=10) for q in (-.28,.28)]
    S.box((-.392,-.02,.735),(.392,.02,.872),'glass_blk',bev=.002)
    for k,x in enumerate((-.31,-.23,.23,.31)):
        with S.node(f'knob_{k}',(x,-.02,.80),t='knob',label=['Oven','Oven light','Hob left','Hob right'][k],target=['oven','ovenlight','hob0','hob1'][k]): S.cyl((x,-.02,.80),.021,.024,'steel',axis=(0,-1,0),seg=30); S.box((x-.0012,-.0465,.803),(x+.0012,-.044,.818),'white',bev=0)
    S.mark('oven_lcd',(0,-.0215,.80),0,w=.16,h=.05); S.mark('oven_glow',(0,.3,.42))
    S.box((-.40,.05,.905),(.39,.53,.926),'glass_blk',bev=.002,lm='v'); 
    for q,(hx,hy,hr) in enumerate(((-.20,.18,.095),(.20,.18,.075),(-.20,.40,.075),(.20,.40,.10))): S.lathe([(hr,.0004),(hr-.0016,.0006),(hr-.003,.0004)],(hx,hy,.926),'hob_ring',48)
    S.mark('hob0',(-.20,.18,.927)); S.mark('hob1',(.20,.40,.927))
with S.node('pot',(14.33,5.58,.928),t='pick',label='Stock pot',mass=1.5,shape='cyl'): S.lathe([(0,.002),(.10,0),(.108,.006),(.11,.15),(.114,.152),(.114,.155),(.107,.155),(.106,.15),(.104,.010),(0,.008)],(14.33,5.58,.928),'steel',44); [S.tube([(14.33+sg*.108,5.55,1.05),(14.33+sg*.145,5.555,1.055),(14.33+sg*.145,5.605,1.055),(14.33+sg*.108,5.61,1.05)],.005,'steel',8,smooth=3) for sg in (-1,1)]; S.lathe([(.1045,.115),(0,.115)],(14.33,5.58,.928),'pot_water',36)
S.mark('pot_top',(14.33,5.58,1.09)); S.model('brass_pan_01',14.75,5.82,.929,160,.72,ground=True)
# hood + uppers
S.box((14.13,5.55,1.95),(14.93,6.0,2.02),'steel',bev=.002); S.box((14.38,5.72,2.02),(14.68,6,3.0),'steel',bev=.002,skip='zZY'); S.light('AREA',(14.53,5.75,1.945),5,(1,.85,.68),size=.5,size2=.1)
cab(S,'ku1',12.75,5.65,0,1.38,.35,.95,1.45,[('L',.46,2),('L',.46,2),('R',.46,2)],mat='cab',label='Cupboard'); cab(S,'ku2',14.94,5.65,0,1.80,.35,.95,1.45,[('L',.45,2),('R',.45,2),('L',.45,2),('R',.45,2)],mat='cab',label='Cupboard')
for x0,x1 in ((12.8,14.1),(14.98,16.7)): S.light('AREA',((x0+x1)/2,5.72,1.44),6,(1,.80,.58),size=x1-x0,size2=.02,dir=(0,.15,-1))
for x,z in ((12.95,1.468),(13.42,1.468)): 
    for k in range(5): plate(S,x+.02,5.84,z+.002+k*.011,.12)
for x in (12.9,13.02,13.36,13.48,13.60): glass(S,x,5.8,1.784); 
for i,x in enumerate((13.85,13.98)): mug(S,x,5.8,1.468,rz=60*i,liquid=None); mug(S,x,5.82,1.784,'ceramic_g',rz=30,liquid=None)
def packet(x,y,z,k,w=.12,d=.07,h=.19,rz=0,mat='labels',**fl):
    u,v=(k%4)/4,(k//4)/4; e=.002
    with S.at(x,y,z,rz):
        F=[((-w/2,-d/2),(w/2,-d/2),(0,-1)),((w/2,-d/2),(w/2,d/2),(1,0)),((w/2,d/2),(-w/2,d/2),(0,1)),((-w/2,d/2),(-w/2,-d/2),(-1,0))]; P=[];N=[];UV=[];T=[]
        for q,(a,b,n) in enumerate(F): i=len(P); P+=[(*a,0),(*b,0),(*b,h),(*a,h)]; N+=[(*n,0)]*4; uu=(u,u+.25) if q%2==0 else (u+.005,u+.035); UV+=[(uu[0],v+.25),(uu[1],v+.25),(uu[1],v),(uu[0],v)]; T+=[(i,i+1,i+2),(i,i+2,i+3)]
        i=len(P); P+=[(-w/2,-d/2,h),(w/2,-d/2,h),(w/2,d/2,h),(-w/2,d/2,h)]; N+=[(0,0,1)]*4; UV+=[(u+.01,v+.03),(u+.03,v+.03),(u+.03,v+.01),(u+.01,v+.01)]; T+=[(i,i+1,i+2),(i,i+2,i+3)]
        S.add(Part(P,N,UV,T,mat),**fl)
def jar(x,y,z,k,r=.045,h=.13,**fl):
    u,v=(k%4)/4,(k//4)/4; seg=28; a=np.linspace(0,2*np.pi,seg+1); P=[];N=[];UV=[];T=[]
    for zz,vv in ((h*.18,v+.25),(h*.8,v)):
        for i,q in enumerate(a): P.append((x+(r+.0006)*math.cos(q),y+(r+.0006)*math.sin(q),z+zz)); N.append((math.cos(q),math.sin(q),0)); UV.append((u+.25*((i/seg*2)%1 if i<seg else 1),vv))
    for i in range(seg): T+=[(i,i+1,i+seg+2),(i,i+seg+2,i+seg+1)]
    S.add(Part(P,N,UV,T,'labels'),**fl); S.lathe([(0,0),(r-.004,0),(r,.004),(r,h*.9),(r*.86,h*.96),(r*.86,h)],(x,y,z),'glassware',seg,**fl); S.lathe([(0,.004),(r-.005,.006),(r-.005,h*.75),(0,h*.78)],(x,y,z),'honey',20,**fl); S.lathe([(r*.9,h*.96),(r*.9,h*1.13),(r*.86,h*1.15),(0,h*1.15)],(x,y,z),'brass',seg,**fl)
for x,k in ((15.05,0),(15.2,4),(15.5,12),(15.65,14),(15.95,2),(16.12,6)): packet(x,5.82,1.468,k,rz=R(-8,8))
for x,k in ((15.1,15),(15.22,1),(16.45,15),(16.58,15)): jar(x,5.8,1.784 if x<16 else 1.468,k)
# worktop things
S.model('wooden_cutting_board',13.15,5.80,1.10,0,.85,R3=rotz(0)@rotx(78)); S.pick('Lemon','lemon',13.45,5.62,.92,20,ground=True); S.pick('Onion','yellow_onion',13.58,5.72,.92,0,ground=True); S.pick('Oil jug','jug_01',13.85,5.8,.92,200,.75,ground=True)
S.lathe([(0,0),(.055,0),(.058,.004),(.06,.15),(.057,.153),(.054,.15),(.052,.01),(0,.008)],(13.68,5.86,.92),'ceramic_g',36)
for k in range(5): a=k*1.2; S.model('wooden_spoon',13.68+.02*math.cos(a),5.86+.02*math.sin(a),1.02,0,.85,center=True,R3=rotz(a*57)@roty(78+k)) if k<3 else S.tube([(13.68,5.86,.94),(13.68+.03*math.cos(a),5.86+.03*math.sin(a),1.17)],.004,'steel',8)
# espresso machine
def espresso(x,y,z):
    with S.at(x,y,z):
        S.box((-.14,-.18,0),(.14,.18,.05),'steel',bev=.006,lm='v'); S.box((-.14,.02,.05),(.14,.18,.36),'steel',bev=.008,lm='v'); S.box((-.14,-.17,.25),(.14,.02,.36),'steel',bev=.008,lm='v'); S.box((-.125,-.17,.05),(.125,.0,.056),'black_metal',lm='v'); [S.box((-.12+i*.02,-.165,.056),(-.114+i*.02,-.01,.059),'steel',bev=0,lm='v') for i in range(13)]
        S.cyl((0,-.09,.215),.034,.036,'chrome',seg=30); S.cyl((0,-.09,.19),.036,.022,'chrome',seg=30); S.tube([(0,-.12,.20),(0,-.17,.198),(0,-.24,.19)],[.009,.012,.014],'black_plastic',12); [S.tube([(q,-.09,.19),(q,-.095,.17)],.005,'chrome',8) for q in (-.012,.012)]; S.tube([(.115,-.10,.26),(.125,-.13,.22),(.12,-.14,.12)],.004,'chrome',8,smooth=3)
        S.cyl((-.08,-.171,.305),.024,.006,'chrome',axis=(0,-1,0)); S.cyl((-.08,-.177,.305),.021,.0006,'white',axis=(0,-1,0)); S.box((-.081,-.1782,.305),(-.079,-.1776,.322),'black',bev=0,lm='v')
        with S.node('coffee_machine',(.05,-.171,.305),t='button',label='Coffee machine',target='coffee'): S.cyl((.03,-.171,.305),.014,.007,'chrome',axis=(0,-1,0)); S.cyl((.075,-.171,.305),.014,.007,'chrome',axis=(0,-1,0))
        S.mark('coffee_out',(0,-.095,.17)); S.col((-.14,-.18,0),(.14,.18,.36))
espresso(15.35,5.78,.92)
with S.node('espresso_cup',(15.35,5.685,.98),t='pick',label='Espresso cup',mass=.2,fill='coffee0'): mug(S,15.35,5.685,.9795,r=.031,h=.058,rz=-50,liquid=None)
def toaster(x,y,z):
    with S.at(x,y,z):
        S.box((-.15,-.085,.012),(.15,.085,.19),'steel',bev=.018,lm='v'); [S.box((-.115,q-.013,.1885),(.115,q+.013,.1915),'black',bev=0,lm='v') for q in (-.033,.033)]; [S.cyl((a,b,0),.012,.014,'rubber',seg=12) for a in (-.12,.12) for b in (-.06,.06)]
        with S.node('toaster_lever',(.15,0,.14),t='toaster',label='Toaster'): S.box((.150,-.018,.135),(.178,.018,.148),'black_plastic',bev=.004)
        S.cyl((.150,0,.055),.014,.012,'black_plastic',axis=(1,0,0),seg=20); S.mark('toaster',(0,0,.19)); S.col((-.15,-.085,0),(.15,.085,.19))
toaster(15.95,5.8,.92); 
S.poly([(16.2,5.5),(16.58,5.47),(16.6,5.74),(16.22,5.76)],.92,.935,'oak',bev=.003); S.pick('Bread','hamburger_buns',16.4,5.61,.935,0) if False else S.model('croissant',16.33,5.62,.935,20,.95,ground=True); S.pick('Croissant','croissant',16.49,5.60,.935,75,.95,ground=True)
for k in range(46): S.cyl((16.38+rng.normal()*.09,5.52+abs(rng.normal())*.05-.06,.9201),R(.0006,.0022),R(.0006,.0016),'crumb',seg=5)
# south run with sink
cS=cab(S,'ks',16.75,.60,180,3.99,.60,.80,0,[('D',.6,4),('L',.55),('X',.6),('L',.42),('R',.42),('D',.7,2),('R',.70)],mat='walnut',label='Cabinet')
SX0,SX1,SY0,SY1=14.42,15.16,.12,.50       # sink cut-out
for a,b in (((12.72,0,.88),(SX0,.63,.92)),((SX1,0,.88),(16.78,.63,.92)),((SX0,0,.88),(SX1,SY0,.92)),((SX0,SY1,.88),(SX1,.63,.92))): S.box(a,b,'marble',bev=.002)
for a,b in (((SX0-.004,SY0-.004,.66),(SX0,SY1+.004,.885)),((SX1,SY0-.004,.66),(SX1+.004,SY1+.004,.885)),((SX0,SY0-.004,.66),(SX1,SY0,.885)),((SX0,SY1,.66),(SX1,SY1+.004,.885)),((SX0,SY0,.656),(SX1,SY1,.66))): S.box(a,b,'steel_sink',bev=0,sub=.08,lm='v')
S.cyl(((SX0+SX1)/2,.31,.6605),.045,.002,'chrome',seg=36); S.mark('sink',((SX0+SX1)/2,.31,.662),0,w=SX1-SX0,h=SY1-SY0); S.col((12.72,0,.60),(16.78,.63,.66)); S.col((12.72,0,.6),(SX0,.63,.92)); S.col((SX1,0,.6),(16.78,.63,.92)); S.col((SX0,SY1,.6),(SX1,.63,.92)); S.col((SX0,0,.6),(SX1,SY0,.92))
faucet(S,'kitchen_tap',14.79,.075,.92,180,reach=.20,rise=.36,label='Kitchen tap')
S.model('multi_cleaner_bottle',15.32,.12,.92,200,.62,ground=True); S.box((15.24,.24,.92),(15.33,.30,.945),'sponge',bev=.006,lm='v'); S.model('potted_plant_02',13.35,.30,.92,30,.62,ground=True); S.model('food_pears_asian_01',13.75,.30,.92,0,1,only='_a',ground=True)
with S.node('water_glass',(13.95,.34,.92),t='pick',label='Glass of water',mass=.3,fill='water',refill=1): glass(S,13.95,.34,.92)
S.mark('water_glass',(13.95,.34,.92)); S.lathe([(.036,.0003),(.034,.0005),(.031,.0003)],(14.07,.42,.92),'water_ring',32)
# dish rack
for k in range(6): plate(S,16.05+k*.028,.30,1.045,.12) if False else S.add(Part(*(lambda p:(p.P,p.N,p.UV,p.T))((lambda: (S.parts.pop() if S.lathe([(0,.002),(.066,.002),(.075,0),(.08,.003),(.12,.018),(.12,.0205),(.117,.021),(.08,.0075),(0,.0065)],(16.02+k*.03,.30,1.045),'ceramic',30,axis=(1,0,.12)) else None))()),'ceramic'))
S.tube([(15.95,.17,.935),(16.35,.17,.935),(16.35,.43,.935),(15.95,.43,.935),(15.95,.17,.935)],.0035,'chrome',8); [S.tube([(16.0+k*.03,.17,.935),(16.0+k*.03,.17,.99),(16.0+k*.03,.43,.99),(16.0+k*.03,.43,.935)],.0018,'chrome',6) for k in range(9)]
socket(S,(12.95,6.0,1.15),0); socket(S,(16.2,6.0,1.15),0,plug=True); switch(S,(17.4,5.75,1.15),-90,'kitchen','Kitchen lights')
# dishwasher front (module 5/6 left) – modelled into the south run
with S.at(15.0,.6,0,180): pass
# island
IX0,IX1,IY0,IY1=13.75,16.05,2.55,3.55
S.box((IX0,IY0,.88),(IX1,IY1,.92),'marble',bev=.003); S.box((IX0,IY0,0),(IX0+.04,IY1,.88),'marble',bev=.002,skip='Zz'); S.box((IX1-.04,IY0,0),(IX1,IY1,.88),'marble',bev=.002,skip='Zz'); S.col((IX0,IY0,.86),(IX1,IY1,.92)); S.mark('island',(14.9,3.05,.92),0,w=2.3,h=1.0)
cI=cab(S,'ki',IX1-.04,3.53,180,2.22,.60,.78,0,[('D',.74,3),('D',.74,2),('L',.37),('R',.37)],mat='walnut'); S.box((IX0+.04,2.90,.02),(IX1-.04,2.925,.88),'walnut',bev=0,skip='zZ')
for i,x in enumerate((14.2,14.9,15.6)):
    with S.node(f'stool_{i}',(x,2.45,0),t='move',label='Stool',mass=6):
        with S.at(x,2.42+R(-.05,.05),0,R(-14,14)):
            S.pillow(.38,.36,.07,'leather_t',(0,0,.62),flat=1,pw=5,wr=.003,n=18); S.box((-.17,-.16,.605),(.17,.16,.625),'black_metal'); [S.tube([(a*.13,b*.12,.61),(a*.19,b*.18,.0)],.009,'black_metal',10) for a in (-1,1) for b in (-1,1)]; S.tube([(-.167,-.157,.22),(.167,-.157,.22),(.167,.157,.22),(-.167,.157,.22),(-.167,-.157,.22)],.006,'black_metal',8); S.col((-.19,-.18,0),(.19,.18,.68))
# fruit bowl
S.model('wooden_bowl_02',14.35,3.05,.92,0,1.15,ground=True)
for n,x,y,z,r in (('food_apple_01',14.29,3.02,.955,10),('food_lime_01',14.38,2.98,.955,0),('food_apple_01',14.42,3.08,.955,130),('food_kiwi_01',14.33,3.12,.955,50),('food_avocado_01',14.27,3.09,.965,80)): S.model(n,x,y,z,r,1.0,ground=True)
with S.node('odd_fruit',(14.36,3.05,1.06),t='spin',label='Pomegranate',mass=.3): S.model('food_pomegranate_01',14.36,3.05,1.012,0,1.0,ground=True)
S.pick('Bananas','bananas',14.75,3.2,.92,30,only='bunch'); S.pick('Apple','food_apple_01',14.65,2.85,.92,0,ground=True); S.mark('grower',(15.35,2.95,.92))
with S.node('grow_duck',(15.75,3.3,.92),t='pick',label='Rubber duck',mass=.1,grow=1): S.model('rubber_duck_toy',15.75,3.3,.92,-150,.75,ground=True)
stack(S,15.05,3.3,.92,2); S.pick('Notepad','office_notepads',15.25,2.8,.92,12,only='yellow_pad') 
# tall bank on the east wall
FX=16.78; cE=cab(S,'ke',FX,5.30,-90,4.60,.62,2.50,0,[('L',.76,4),('L',.9,1),('X',.74),('R',.70,5),('R',.72,4),('L',.76,3)],mat='walnut_fl' if False else 'walnut',label='Larder',shelves=4) if False else None
def tall():
    # local x runs south from y=5.35, front faces west at x=16.78
    with S.at(FX,5.35,0,-90):
        W=[('fridge',.80),('freezer',.80),('ovens',.72),('larder',.80),('tunnel',.80)]; x=0; d=.62; zt=2.55; V=dict(lm='v')
        S.box((0,.05,0),(3.92,d,.08),'plinth',skip='YZz'); S.box((-.02,.0,.08),(0,d,zt),'walnut',lm='a'); S.box((3.92,.0,.08),(3.94,d,zt),'walnut',lm='a'); S.box((-.02,0,zt),(3.94,d,zt+.02),'walnut',lm='a'); S.box((-.02,.02,zt+.02),(3.94,d,3.0),'wall',skip='Zz',lm='a')
        S.col((-.02,.02,zt),(3.94,d,3)); 
        for n,w in W:
            a,b=x,x+w; S.box((a,.02,.08),(a+.012,d,zt),'cab_in',**V); S.box((b-.012,.02,.08),(b,d,zt),'cab_in',**V)
            if n in('freezer','ovens','larder'): S.col((a,.0,0),(b,d,zt)); S.box((a,d-.012,.08),(b,d-.002,zt),'cab_in' if n!='freezer' else 'fridge_in',**V)
            else: S.col((a,0,0),(a+.02,d,zt)); S.col((b-.02,0,0),(b,d,zt)); S.col((a,.0,2.42),(b,d,zt))
            if n=='fridge':
                for p,q in (((a+.012,.02,.08),(a+.05,.60,2.40)),((b-.05,.02,.08),(b-.012,.60,2.40)),((a+.05,.02,2.36),(b-.05,.60,2.40)),((a+.05,.02,.04),(b-.05,.60,.08))): S.box(p,q,'fridge_in',bev=.004,**V)
                S.mark('snow',((a+b)/2,.30,.08),0,w=w-.10,h=2.28); S.light('AREA',((a+b)/2,.10,2.35),2,(.85,.93,1),size=.3,size2=.04)
                with S.node('fridge_door',(a+.003,0,0),t='door',ang=-112,label='Refrigerator',snd='fridge',portal='snow',w=w):
                    S.box((a+.003,0,.085),(b-.003,.022,zt-.003),'walnut',bev=.0015,sub=.3); S.box((a+.02,.022,.10),(b-.02,.075,2.38),'fridge_in',bev=.008); S.tube([(b-.05,-.034,.85),(b-.05,-.034,1.75)],.008,'brass',12); [S.cyl((b-.05,0,q),.006,.034,'brass',axis=(0,-1,0),seg=8) for q in (.9,1.7)]
                    for z in (.35,.78,1.2,1.6): S.box((a+.07,.075,z),(b-.07,.165,z+.008),'fridge_in',bev=.002); S.box((a+.07,.160,z),(b-.07,.165,z+.075),'glassware_f',bev=.001); S.box((a+.062,.075,z),(a+.07,.165,z+.08),'fridge_in'); S.box((b-.07,.075,z),(b-.062,.165,z+.08),'fridge_in')
                    for q,(xx,z,k) in enumerate(((.15,.36,8),(.27,.36,9),(.45,.36,8),(.6,.36,9),(.2,1.21,10),(.42,1.21,11),(.55,1.21,11))): packet(a+xx,.118,z,k,.075,.062,.22 if z<1 else .09)
                    jar(a+.18,.12,.79,15,.036,.11); jar(a+.3,.12,.79,1,.036,.13); S.model('wine_bottles_01',a+.5,.12,.79,0,1,only='alsace')
            if n=='freezer':
                S.light('AREA',((a+b)/2,.12,2.35),2.5,(.85,.93,1),size=.3,size2=.04)
                for k in range(6): z=.12+k*.37; S.box((a+.03,.06,z),(b-.03,.58,z+.008),'glassware_f',bev=.001); 
                for k in (0,1,2,3): z=.13+k*.37; S.box((a+.05,.05,z),(b-.05,.056,z+.22),'glassware_f',bev=.002); S.box((a+.05,.056,z),(b-.05,.55,z+.006),'glassware_f',bev=0)
                for k in range(14): S.box((a+R(.08,.5),R(.12,.4),.14+.37*(k%4)),(a+R(.55,.7),R(.42,.5),.14+.37*(k%4)+R(.05,.16)),['frost','labels_ice','frost'][k%3] if False else 'frost',bev=.012)
                S.model('carrot_cake',(a+b)/2,.32,1.98,0,.8,ground=True); packet(a+.2,.3,1.61,10,.1,.08,.09); packet(a+.5,.3,1.61,6,.1,.08,.2)
                with S.node('freezer_door',(b-.003,0,0),t='door',ang=112,label='Freezer',snd='fridge'):
                    S.box((a+.003,0,.085),(b-.003,.022,zt-.003),'walnut',bev=.0015,sub=.3); S.box((a+.02,.022,.10),(b-.02,.07,2.38),'fridge_in',bev=.008); S.tube([(a+.05,-.034,.85),(a+.05,-.034,1.75)],.008,'brass',12); [S.cyl((a+.05,0,q),.006,.034,'brass',axis=(0,-1,0),seg=8) for q in (.9,1.7)]
            if n=='ovens':
                S.box((a+.003,0,.085),(b-.003,.022,1.05),'walnut',bev=.0015); S.box((a+.003,0,1.72),(b-.003,.022,zt-.003),'walnut',bev=.0015); m0,m1=a+.02,b-.02
                for p,q in (((m0,.0,1.06),(m1,.022,1.09)),((m0,0,1.52),(m1,.022,1.71)),((m0,0,1.09),(m0+.03,.022,1.52)),((m1-.15,0,1.09),(m1,.022,1.52))): S.box(p,q,'steel',**V)
                for p,q in (((m0+.03,.022,1.09),(m0+.04,.45,1.52)),((m1-.16,.022,1.09),(m1-.15,.45,1.52)),((m0+.04,.022,1.08),(m1-.16,.45,1.09)),((m0+.04,.022,1.52),(m1-.16,.45,1.53)),((m0+.04,.44,1.09),(m1-.16,.45,1.52))): S.box(p,q,'steel',**V)
                S.lathe([(0,0),(.13,0),(.14,.008),(.135,.008),(0,.004)],((m0+m1)/2-.06,.24,1.105),'glassware_f',36); S.mark('micro',((m0+m1)/2-.06,.24,1.12)); mug(S,(m0+m1)/2-.06,.24,1.11,'ceramic_g')
                with S.node('micro_door',(m0+.03,-.005,0),t='door',ang=-105,label='Microwave',snd='micro'): S.box((m0+.03,-.02,1.09),(m1-.15,.0,1.52),'glass_dark',bev=.003); S.tube([(m1-.17,-.045,1.14),(m1-.17,-.045,1.47)],.006,'steel',10)
                with S.node('micro_btn',(m1-.075,-.0,1.20),t='button',label='Microwave start',target='micro'): S.cyl((m1-.075,0,1.20),.022,.008,'chrome',axis=(0,-1,0))
                S.mark('micro_lcd',(m1-.075,-.0015,1.44),0,w=.09,h=.035); S.box((m1-.125,-.001,1.415),(m1-.025,.002,1.465),'glass_blk',bev=0,**V)
                S.box((m0+.1,-.001,1.56),(m1-.1,.001,1.67),'glass_blk',bev=0,**V)
            if n=='larder':
                for k in range(5): z=.45+k*.40; S.box((a+.012,.10,z),(b-.012,.60,z+.018),'cab_in',**V)
                for k in range(6):
                    z=[.082,.469,.869,1.269,1.669,2.069][k]; xx=a+.09
                    while xx<b-.1: q=int(rng.integers(16)); (packet(xx,R(.2,.3),z,q,R(.09,.13),.07,R(.14,.24),rz=R(-7,7)) if rng.random()<.62 else jar(xx,R(.18,.3),z,[1,3,15,2][q%4],R(.034,.046),R(.10,.16))); xx+=R(.13,.17)
                S.model('russian_food_cans_01',a+.4,.42,.87,0,1,only='can_cond'); S.model('long_life_food',a+.55,.45,.47,0,1,only='tomatoes'); S.light('AREA',((a+b)/2,.06,2.5),2,(1,.8,.58),size=.5,size2=.02,dir=(0,.3,-1))
                with S.node('larder_door',(b-.003,0,0),t='door',ang=112,label='Larder',snd='cup'): S.box((a+.003,0,.085),(b-.003,.022,zt-.003),'walnut',bev=.0015,sub=.3); S.tube([(a+.05,-.03,.95),(a+.05,-.03,1.55)],.006,'brass',12); [S.cyl((a+.05,0,q),.005,.03,'brass',axis=(0,-1,0),seg=8) for q in (1.0,1.5)]
            if n=='tunnel':
                S.mark('tunnel',((a+b)/2,.30,.08),0,w=w-.05,h=2.30)
                with S.node('tunnel_door',(a+.003,0,0),t='door',ang=-112,label='Cupboard',snd='creak',portal='tunnel',w=w): S.box((a+.003,0,.085),(b-.003,.022,zt-.003),'walnut',bev=.0015,sub=.3); S.tube([(b-.05,-.03,.95),(b-.05,-.03,1.55)],.006,'brass',12); [S.cyl((b-.05,0,q),.005,.03,'brass',axis=(0,-1,0),seg=8) for q in (1.0,1.5)]
            x=b
tall()
# cutlery
with in_node(S,'ki_0_2'):
    nd=S.nodes[S._node]['pos']
    for i in range(5):
        for j in range(5): x,y=IX1-.04-.11-i*.11+j*.013,3.53-.14; S.tube([(x,y-.09,nd[2]+.028),(x,y+.02,nd[2]+.031),(x,y+.06,nd[2]+.029)],[.0032,.0022,.0065 if i%2 else .003],'steel',7)
# ================================================================= HALL
shell(S,'hall',0,17.4,6.15,7.65,h=2.7,hS=[LH],hN=[FH,dST,dLA,dOF,dB2],hE=[dPR])
S.open+=[('hall','foyer',((1.2,7.72,0),(3,7.72,0),(3,7.72,2.55),(1.2,7.72,2.55)),None)]
for n,o in (('storage',dST),('laundry',dLA),('office',dOF),('bedroom2',dB2)): S.open.append(('hall',n,((o[0],7.72,0),(o[1],7.72,0),(o[1],7.72,2.3),(o[0],7.72,2.3)),n+'_door'))
S.open.append(('hall','primary',((17.47,dPR[0],0),(17.47,dPR[1],0),(17.47,dPR[1],2.3),(17.47,dPR[0],2.3)),'primary_door'))
for y0,y1 in ((6.0,6.15),(7.65,7.8)):   # plastered through-openings
    for x in (1.2,3.0): S.box((x-.002 if x>2 else x-.02,y0,0),(x+.02 if x>2 else x+.002,y1,2.55),'wall',bev=0,lm='v',skip='zZ')
    S.box((1.2,y0,2.55),(3.0,y1,2.57),'wall',bev=0,lm='v'); S.box((1.2,y0,-.02),(3.0,y1,0),'oak_floor',bev=0,uvo=(1.2,y0),lm='v')
for x in (3.7,6.0,8.6,11.2,13.8,16.2): downlight(S,x,6.9,2.7,W=11,spot=88)
S.box((4.0,6.42,.0004),(16.4,7.38,.010),'runner',bev=.003,lm='a',uvo=(0,0),shell=1)
for x,m,w,h in ((4.9,'art2',.5,.75),(7.2,'art3',.6,.6),(9.3,'art2',.5,.75),(11.9,'art1',.9,.6),(14.6,'art3',.6,.6)): picture(S,x,6.15,1.55,180,w,h,m,crooked=R(-1.1,1.1),mount=.05)
S.box((.0,6.45,.0),(.34,7.35,.78),'walnut',skip='xz') if False else None
S.poly([(0.0,6.40),(.34,6.40),(.34,7.40),(.0,7.40)],.74,.78,'marble_dk',bev=.003); [S.tube([(.28,y,0),(.28,y,.74)],.012,'brass',12) for y in (6.48,7.32)]; [S.tube([(.04,y,0),(.04,y,.74)],.012,'brass',12) for y in (6.48,7.32)]; S.col((0,6.4,0),(.34,7.4,.78))
S.model('ceramic_vase_01',.18,6.62,.78,0,.72,ground=True); S.pick('Binoculars','binoculars',.17,7.1,.78,70,ground=True,mass=.6); picture(S,.0,6.9,1.6,90,.7,.9,'art2')
switch(S,(1.05,7.65,1.1),0,'hall','Hall lights'); switch(S,(17.4,7.5,1.1),-90,'hall','Hall lights')
D('storage_door',4.1,7.725,0,room2='storage',ang=100); D('laundry_door',6.6,7.725,0,room2='laundry',ang=100); D('office_door',9.9,7.725,0,room2='office',ang=100); D('bedroom2_door',14.4,7.725,0,room2='bedroom2',ang=100)
D('primary_door',17.475,7.35,-90,room2='primary',ang=100)
# ================================================================= FOYER
shell(S,'foyer',0,3.4,7.8,12.6,hS=[FH],hN=[dFR],hW=[dFO],floor='foyer_floor')
cove(S,0,3.4,7.8,12.6,w=.45,W=12)
for y in (9.0,10.2,11.4): downlight(S,1.7,y,3.0,W=10)
D('front_door',1.15,12.675,0,w=1.0,h=2.4,mat='walnut_v',ang=0,label='Front door',locked=1); D('forest_door',-.075,9.5,90,ang=105,label='Coat closet',portal='forest',casing=(0,1) if False else (1,1),swing=-1)
S.mark('forest',(-.075,9.95,0),90,w=.9,h=2.3)
with S.at(3.4,10.2,0,-90):    # full height mirror on the E wall; local -y faces west
    w,h=1.5,2.3; S.mark('mirror_foyer',(0,-.022,.06),0,w=w,h=h,mirror=1)
    for a,b in (((-w/2-.02,-.03,.04),(-w/2,0,h+.08)),((w/2,-.03,.04),(w/2+.02,0,h+.08)),((-w/2,-.03,h+.06),(w/2,0,h+.08)),((-w/2,-.03,.04),(w/2,0,.06))): S.box(a,b,'brass',lm='v')
S.box((.0,8.1,.44),(.42,9.2,.50),'walnut',bev=.004); [S.box((.03,y,.0),(.39,y+.04,.44),'black_metal',lm='v') for y in (8.16,9.1)]; S.col((0,8.1,0),(.42,9.2,.5)); S.pillow(.52,.38,.08,'cush_linen',(.21,8.45,.50),flat=1,pw=6,wr=.004)
for x,y,r,m in ((.16,8.32,80,'leather_t'),(.17,8.44,84,'leather_t'),(.2,8.72,95,'canvas_w'),(.18,8.85,88,'canvas_w')): shoe(S,x,y,.0,r,m)
shoe(S,.62,9.25,0,20,'suede_n'); shoe(S,.79,9.33,0,-14,'suede_n')
S.box((.0,8.1,1.55),(.02,9.2,1.72),'walnut'); 
for k,y in enumerate((8.2,8.45,8.7,8.95,9.1)): S.tube([(.02,y,1.63),(.07,y,1.63),(.09,y,1.66)],.006,'brass',10,smooth=2)
hanger(S,.105,8.45,1.67,'wool_coat',w=.44,L=1.02,rz=90,seed=3,sleeve=.58,thick=.07); hanger(S,.105,8.95,1.67,'cloth_navy',w=.42,L=.78,rz=90,seed=5,sleeve=.55,thick=.06)
with S.at(3.4,8.5,0,-90): S.poly(S.rrect(-.5,-.32,.5,.0,.03),.80,.83,'marble',bev=.004); [S.box((q-.012,-.28,.56),(q+.012,-.02,.80),'brass',lm='v') for q in (-.36,.36)]; S.col((-.5,-.32,.5),(.5,0,.83)); bowl(S,-.25,-.16,.83,.10,.05,'ceramic_g'); S.tube([(-.27,-.15,.845),(-.24,-.17,.85),(-.22,-.14,.845),(-.25,-.12,.848),(-.27,-.15,.845)],.0025,'brass',6,smooth=3); S.model('potted_plant_01',.22,-.16,.83,30,.42,ground=True,maxt=16000)
picture(S,3.4,8.5,1.6,-90,.5,.75,'art2',mount=.05); S.model('korean_fire_extinguisher_01',.16,12.3,0,0,.9,ground=True); switch(S,(2.4,12.6,1.1),0,'foyer','Entrance lights')
S.tube([(1.7,10.2,2.99),(1.7,10.2,2.35)],.002,'cable_b',6) if False else None
# ================================================================= STORAGE
shell(S,'storage',3.55,5.6,7.8,10.4,hS=[dST],hN=[dUP],floor='concrete_floor',h=2.7)
S.tube([(4.57,8.55,2.69),(4.57,8.55,2.38)],.003,'cable_b',6); S.lathe([(0,0),(.018,-.005),(.02,-.03),(.03,-.07),(.02,-.10),(0,-.108)],(4.57,8.55,2.38),'bulb',22); S.light('POINT',(4.57,8.55,2.31),30,(1,.72,.42),size=.05)
D('inverted_door',4.1,10.475,0,portal='inverted',ang=105,label='Door',snd='creak',swing=-1); S.mark('inverted',(4.55,10.475,0),0,w=.9,h=2.3)
S.model('steel_frame_shelves_01',3.85,9.15,0,90,1.0,ground=True); B=np.vstack([p.P for p in S.parts if p.mat.startswith('m:steel_frame_shelves_01')]); 
S.model('steel_frame_shelves_01',5.32,9.15,0,-90,1.0,ground=True)
zsh=[z for z in (.13,.55,.97,1.39,1.80)]
S.model('cardboard_box_01',3.85,8.85,.02,8,.75,ground=True,maxt=5000); S.model('metal_tool_chest',5.3,8.85,.02,-90,.75,ground=True); S.model('vintage_suitcase',5.28,8.12,0,-82,.95,only=['_01_'],ground=True); S.model('wooden_ladder',3.72,10.05,.02,82,.62,ground=True)
S.pick('Drill','Drill_01',4.95,8.2,.0,30,ground=True,mass=1); S.model('plastic_broom',5.5,10.12,0,0,.9,ground=True); S.model('football',5.0,10.15,0,0,1,only='inflated'); S.pick('Spray can','spray_paint_bottles',3.75,8.05,0,0,only='bottles',mass=.3); S.model('power_box_01',3.55,8.35,1.5,90,.8,ground=True)
switch(S,(5.2,7.8,1.1),180,'storage','Store light')
# ================================================================= LAUNDRY
shell(S,'laundry',5.75,8.3,7.8,11.0,hS=[dLA],floor='laundry_floor',wN='tile_white',h=2.7)
for x in (6.4,7.6): downlight(S,x,9.2,2.7,W=13,col=(1,.86,.70))
def washer(n,x,y,rz,glassy=True):
    with S.at(x,y,0,rz):
        S.box((-.30,.0,.01),(.30,.60,.85),'appliance',bev=.008,lm='v',sub=.25,skip='y') ; f='appliance'
        for a,b in (((-.30,.0,.72),(.30,.01,.85)),((-.30,0,.01),(.30,.01,.14)),((-.30,0,.14),(-.235,.01,.72)),((.235,0,.14),(.30,.01,.72))): S.box(a,b,f,bev=.002)
        # drum surround
        seg=40; a=np.linspace(0,2*np.pi,seg,endpoint=False); 
        def ringf(U,V): t=U*2*np.pi; sq=np.maximum(np.abs(np.cos(t)),np.abs(np.sin(t))); r0=.19; X=np.where(V<.5,r0*np.cos(t),.235*np.cos(t)/sq); Z=np.where(V<.5,r0*np.sin(t),.29*np.sin(t)/sq); X=r0*np.cos(t)*(1-V)+np.clip(.33*np.cos(t)/sq,-.235,.235)*V; Z=r0*np.sin(t)*(1-V)+np.clip(.33*np.sin(t)/sq,-.29,.29)*V; return X,np.zeros_like(X),.43+Z
        S.surf(ringf,57,3,f); S.lathe([(.19,0),(.185,-.03),(.18,-.04),(.24,-.06),(.24,-.40),(0,-.41)],(0,0,.43),'drum',40,axis=(0,-1,0))
        S.mark('drum_'+n,(0,.2,.43)); 
        with S.node(n+'_door',(-.235,-.005,.43),t='door',ang=-115,label='Washing machine' if n=='washer' else 'Dryer',snd='washer'): S.lathe([(.15,.0),(.155,.02),(.21,.026),(.226,.018),(.228,.0)],(0,-.0,.43),'chrome',44,axis=(0,-1,0)); S.lathe([(.155,.018),(.12,-.02),(0,-.055)],(0,-.0,.43),'glass_dark',40,axis=(0,-1,0)); S.box((.185,-.034,.40),(.21,-.022,.46),'chrome',bev=.003)
        with S.node(n+'_btn',(.2,-.006,.785),t='button',label='Start' ,target=n): S.cyl((.2,0,.785),.027,.016,'chrome',axis=(0,-1,0),seg=32)
        S.box((-.10,-.002,.765),(.08,.002,.81),'glass_blk',bev=0); S.mark(n+'_lcd',(-.01,-.003,.787),0,w=.16,h=.036); S.box((-.28,-.003,.755),(-.13,.0,.835),f,bev=.002); S.col((-.30,0,0),(.30,.6,.85))
washer('washer',6.12,10.38,0); washer('dryer',6.76,10.38,0); S.box((5.75,10.34,.87),(8.3,11.0,.905),'marble_dk',bev=.003); S.col((5.75,10.34,.85),(8.3,11,.905))
cab(S,'lb',7.10,10.40,0,1.20,.60,.80,0,[('L',.6),('R',.6)],mat='cab'); cab(S,'lu',5.75,10.65,0,2.55,.35,.80,1.62,[('L',.51),('R',.51),('L',.51),('R',.51),('L',.51)],mat='cab'); S.light('AREA',(7.0,10.72,1.6),7,(1,.84,.66),size=2.4,size2=.02)
S.model('all_purpose_cleaner',5.92,10.75,.905,170,.9,ground=True); S.model('bleach_bottle',6.03,10.8,.905,200,.9,ground=True); S.model('multi_cleaner_5_litre',7.95,10.75,.905,160,.62,ground=True); S.model('wicker_basket_01',7.35,10.68,.905,0,.62,ground=True)
for k in range(5): S.pillow(.32,.24,.055,['towel_w','towel_g','towel_w','cloth_navy','towel_w'][k],(6.6,10.72,.905+k*.045),flat=1,pw=9,wr=.004,n=16,seed=k)
S.model('wicker_basket_02',8.0,9.7,0,40,1.35,only='base',ground=True); [S.pillow(.40,.3,.16,m,(8.0+dx,9.7+dy,z),wr=.05,n=22,seed=k) for k,(m,dx,dy,z) in enumerate((('cloth_navy',0,0,.22),('towel_w',.03,.02,.28),('denim',-.04,-.02,.31)))]
S.tube([(5.78,8.35,1.95),(5.78,9.9,1.95)],.012,'chrome',12); [S.cyl((5.75,y,1.95),.02,.03,'chrome',axis=(1,0,0)) for y in (8.4,9.85)]
for k,(y,m) in enumerate(((8.55,'cloth_white'),(8.85,'cloth_sky'),(9.2,'cloth_white'),(9.55,'cloth_sage'))): hanger(S,5.93,y,1.93,m,L=.72,rz=90+R(-10,10),seed=60+k,sleeve=.52) if False else hanger(S,5.83+.12,y,1.955,m,L=.72,rz=R(70,110),seed=60+k,sleeve=.52)
S.model('plastic_broom',8.2,8.3,0,30,.9,ground=True); S.model('dustpan',8.1,8.65,0,0,1,ground=True); switch(S,(7.65,7.8,1.1),180,'laundry','Laundry lights'); S.model('rubber_boots',8.1,9.05,0,-70,.95,only=['_dirty_l','_dirt_r'],ground=True)
# ================================================================= OFFICE
shell(S,'office',8.45,12.2,7.8,12.0,hS=[dOF],hN=[WO],wW='wall_olive',floorrot=0)
jamb(*WO,12.0,1); glazing(*WO,12.21,[10.35])
for x in (9.4,11.2):
    for y in (9.0,10.8): downlight(S,x,y,3.0,W=8)
S.poly(S.rrect(9.35,11.05,11.35,11.82,.03),.71,.745,'oak',bev=.004,uvo=(0,0)); [S.box((x,11.12,0),(x+.03,11.75,.71),'black_metal',lm='v') for x in (9.45,11.22)]; S.col((9.35,11.05,.68),(11.35,11.82,.745)); S.col((9.45,11.12,0),(9.48,11.75,.7)); S.col((11.22,11.12,0),(11.25,11.75,.7))
with S.node('laptop',(10.75,11.42,.745),t='laptop',label='Laptop'): 
    with S.at(10.75,11.38,.745,14): S.box((-.155,-.11,0),(.155,.11,.013),'alu',bev=.003); S.box((-.13,-.02,.0128),(.13,.085,.0136),'black_plastic',bev=0); [S.box((-.127+i*.0212,-.015+j*.0195,.0135),(-.109+i*.0212,.0005+j*.0195,.0145),'rubber',bev=.0004) for i in range(12) for j in range(5)]; S.box((-.045,-.098,.0128),(.045,-.034,.0133),'alu_d',bev=0)
    with S.at(10.75-.025,11.487,.758,R3=rotz(14)@rotx(-14)): S.box((-.155,-.003,0),(.155,.003,.215),'alu',bev=.002); S.mark('laptop_screen',(0,-.0038,.0085),14,w=.294,h=.19); S.box((-.149,-.0034,.007),(.149,-.0030,.209),'glass_blk',bev=0)
S.box((9.75,11.64,.745),(10.05,11.80,.752),'alu',lm='v'); S.box((9.88,11.70,.75),(9.92,11.72,.95),'alu',lm='v')
with S.node('monitor',(9.9,11.69,1.1),t='screen',label='Monitor'): S.box((9.52,11.67,.90),(10.28,11.69,1.345),'black_plastic',bev=.004); S.mark('monitor_screen',(9.9,11.669,.912),0,w=.744,h=.418); S.box((9.528,11.6685,.912),(10.272,11.671,1.332),'glass_blk',bev=0)
S.box((9.62,11.25,.745),(10.06,11.39,.757),'alu',bev=.003,lm='v'); [S.box((9.63+i*.0278,11.262+j*.0235,.757),(9.654+i*.0278,11.282+j*.0235,.762),'plastic_w',bev=.001,lm='v') for i in range(15) for j in range(5)]; S.pillow(.062,.105,.034,'plastic_w',(10.2,11.32,.745),wr=0,seam=False,n=14)
S.model('desk_lamp_arm_01',11.2,11.62,.745,200,.85,ground=True); S.light('POINT',(11.05,11.45,1.2),6,(1,.74,.48),size=.03); S.model('stationery_supplies',10.42,11.66,.745,0,1,only=['pencilcup','pen_red','pencil_new_a','pencil_used'],ground=True); S.pick('Glasses','round_spectacles',10.42,11.25,.745,200,ground=True,mass=.05); S.pick('Watch','digital_wrist_watch',10.32,11.5,.745,60,ground=True,mass=.05)
S.box((9.40,11.20,.745),(9.61,11.50,.747),'paper_p',bev=0,uvo=(0,0),lm='v'); 
with S.node('mug_o',(9.5,11.6,.745),t='pick',label='Mug',mass=.3): mug(S,9.5,11.6,.745,'ceramic_g',rz=200)
with S.at(10.05,10.55,0,172):   # task chair
    with S.node('office_chair',(0,0,0),t='move',label='Office chair',mass=8):
        for k in range(5): a=k*2*math.pi/5; S.tube([(0,0,.09),(.29*math.cos(a),.29*math.sin(a),.07)],[.022,.014],'black_plastic',10); S.cyl((.29*math.cos(a),.29*math.sin(a)-.012,.028),.028,.024,'rubber',axis=(0,1,0),seg=18)
        S.cyl((0,0,.08),.024,.34,'chrome',seg=20); S.box((-.09,-.1,.41),(.09,.1,.435),'black_plastic'); S.pillow(.50,.48,.10,'leather_k',(0,0,.43),flat=1,pw=5,wr=.006); S.tube([(0,.18,.43),(0,.29,.47),(0,.30,.66)],.016,'black_plastic',12,smooth=4)
        with S.at(0,.27,.58,R3=rotx(84)): S.pillow(.46,.52,.09,'leather_k',(0,.24,-.03),flat=1,pw=4,wr=.006)
        [S.tube([(sg*.23,.05,.45),(sg*.285,.05,.47),(sg*.285,.03,.64)],.012,'black_plastic',10,smooth=3) or S.box((sg*.285-.035,-.13,.64),(sg*.285+.035,.12,.665),'black_plastic',bev=.008) for sg in (-1,1)]; S.col((-.25,-.24,0),(.25,.24,.52)); S.col((-.22,.2,.5),(.22,.33,1.1))
S.model('steel_frame_shelves_03',11.98,9.6,0,-90,1.0,ground=True); Q=np.vstack([p.P for p in S.parts if p.mat.startswith('m:steel_frame_shelves_03')]); 
S.box((8.45,8.6,.95),(8.70,11.2,.98),'oak'); S.box((8.45,8.6,1.40),(8.70,11.2,1.43),'oak'); S.box((8.45,8.6,1.85),(8.70,11.2,1.88),'oak')
with S.at(8.48,0,0,-90) if False else S.at(0,0,0):
    for z in (.98,1.43,1.88):
        with S.at(8.69,8.62 if z!=1.43 else 9.3,z,90): books(S,0,1.75 if z!=1.43 else 1.8,.0+.02,0,hmax=.27,fill=R(.7,1))
S.model('Ukulele_01',8.62,11.55,.0,70,1.15,R3=rotz(80)@roty(-6)); S.model('cassette_player',8.58,10.75,.98,80,.9,only=['_body','_tape'],ground=True); S.model('ceramic_vase_04',8.58,10.95,1.43,0,.55,ground=True); S.model('watering_can_metal_01',8.58,8.85,1.43,70,.5,ground=True) 
S.model('wall_clock',9.4,7.8,2.0,180,.9,R3=rotz(180)) if False else None; picture(S,11.4,7.8,1.6,180,.9,.6,'art1',mount=.05,crooked=-.8)
rug(S,9.1,8.7,11.4,10.9,'rug_dark'); S.model('modern_arm_chair_01',11.35,8.55,.0,-140,1.0,ground=True); switch(S,(9.75,7.8,1.1),180,'office','Office lights'); socket(S,(11.8,12.0,.3),0,plug=True)
S.tube([(11.8,11.95,.29),(11.7,11.9,.02),(11.45,11.86,.35),(11.3,11.8,.75),(11.05,11.6,.75),(10.93,11.48,.752)],.002,'cable_w',6,smooth=6)
# ================================================================= SECOND BEDROOM
shell(S,'bedroom2',12.35,17.4,7.8,12.6,hS=[dB2],hN=[W2],hC=[SKY],wE='wall_blue')
jamb(*W2,12.6,1); glazing(*W2,12.81,[14.33,15.37])
x0,x1,y0,y1=SKY   # light shaft rising from the ceiling
for a,b in (((x0-.02,y0-.02,2.985),(x0,y1+.02,3.55)),((x1,y0-.02,2.985),(x1+.02,y1+.02,3.55)),((x0,y0-.02,2.985),(x1,y0,3.55)),((x0,y1,2.985),(x1,y1+.02,3.55))): S.box(a,b,'trim',bev=0,lm='a')
S.mark('sky',(14.75,10.25,3.5),0,w=3.5,h=3.0)
for a,b in (((x0-.06,y0-.06,2.985),(x1+.06,y0,3.0)),((x0-.06,y1,2.985),(x1+.06,y1+.06,3.0)),((x0-.06,y0,2.985),(x0,y1,3.0)),((x1,y0,2.985),(x1+.06,y1,3.0))): S.box(a,b,'trim',lm='v')
def bed(x,y,rz,w,d2,mats,duv,head='oak',dz=0):
    with S.at(x,y,0,rz):     # head at x=0, extends +x
        S.box((-.02,-w/2-.05,.12),(2.08,w/2+.05,.27),head,bev=.008); [S.box((a,b,0),(a+.05,b+.05,.12),'black_wood',lm='v') for a in (.1,1.9) for b in (-w/2+.05,w/2-.10)]
        S.pillow(2.04,w,.32,mats['sheet'],(1.02,0,.26 if dz==0 else .24),flat=1,pw=14,wr=.003,n=34); cloth(S,duv,mats['duvet'],0,0,.025+dz,0,.028)
        S.col((-.02,-w/2-.05,0),(2.08,w/2+.05,.60))
        P=[(-.45*w/1.8,.30,8,0),(.45*w/1.8,.30,-6,1),(-.40*w/1.8,.42,-10,2),(.42*w/1.8,.44,7,3)] if w>1.6 else [(-.3,.30,8,0),(.32,.31,-9,1)]
        for (yy,xx,r,k) in P:
            with S.at(xx-.05,yy,.60+dz+(.07 if k>1 else 0),R3=rotz(90+r)@rotx(24 if k<2 else 44)): S.pillow(.70 if k<2 else .52,.46 if k<2 else .46,.19,mats['pillow'] if k<2 else mats['pillow2'],(0,-.0,-.03),wr=.018,seed=70+k,n=34)
with S.at(17.36,10.2,0,180): 
    bed(0,0,0,1.4,2,dict(sheet='sheet',duvet='duvet_blue',pillow='sheet',pillow2='cush_linen'),'duvet2',dz=.02); S.box((-.02,-.85,.25),(.05,.85,1.15),'oak',bev=.01)
S.model('ClassicNightstand_01',17.15,9.05,0,-90,.8,ground=True) if False else S.model('side_table_01',17.1,9.1,0,90,.8,ground=True)
zn=float(np.vstack([p.P for p in S.parts if p.mat.startswith('m:side_table_01') and p.room=='bedroom2'])[:,2].max()); S.model('alarm_clock_01',17.0,9.05,zn,-60,.9,ground=True)
def tlamp(n,x,y,z,target,W=11,h=.42):
    with S.node(n,(x,y,z),t='lamp',label='Lamp',target=target):
        S.lathe([(0,0),(.065,0),(.07,.008),(.05,.02),(.075,.09),(.085,.14),(.06,.20),(.018,.235),(.012,.25),(.012,h-.13)],(x,y,z),'ceramic_g',40); S.lathe([(.15,h-.20),(.115,h),(.1135,h),(.1485,h-.20)],(x,y,z),'lampshade',44); S.lathe([(0,h-.14),(.022,h-.12),(.028,h-.09),(.018,h-.06),(0,h-.055)],(x,y,z),'bulb',18)
    S.light('POINT',(x,y,z+h-.09),W,(1,.70,.42),size=.04)
tlamp('lamp_b2',17.2,9.2,zn,'bedroom2_lamp')
S.model('wooden_display_shelves_01',12.55,10.9,0,90,1.0,ground=True); S.poly(S.rrect(12.42,8.75,13.0,10.05,.02),.72,.75,'oak'); [S.box((12.46,y,0),(12.96,y+.03,.72),'trim',lm='v') for y in (8.82,9.95)]; S.col((12.42,8.75,0),(13.0,10.05,.75))
S.model('classic_laptop',12.70,9.35,.75,90,.8,ground=True) if False else stack(S,12.68,9.1,.75,3); S.pick('Baseball','baseball_01',12.8,9.75,.75,0,ground=True,mass=.15); S.model('modern_arm_chair_01',13.45,9.35,0,-75,.92,ground=True); S.model('Ukulele_01',12.55,8.35,0,0,1,R3=rotz(90)@roty(-7)) if False else None
rug(S,13.5,8.9,16.2,11.4,'rug_cream'); S.model('chess_set',14.2,9.4,.014,20,.8,maxt=20000,ground=True); S.model('dutch_ship_large_01',12.62,10.9,1.32,90,.012,maxt=8000,ground=True) if False else None
picture(S,17.4,11.7,1.6,-90,.6,.6,'art3',crooked=1.2); S.box((16.9,11.95,.0),(17.38,12.58,.5),'cab') if False else None
curtain(S,'curtain_b2a',13.0,13.75,12.50,'linen_blue',z1=2.75,open_to='L',seed=8); curtain(S,'curtain_b2b',15.95,16.7,12.50,'linen_blue',z1=2.75,open_to='R',seed=9); S.tube([(12.85,12.50,2.76),(16.85,12.50,2.76)],.011,'brass',12)
for x,y in ((12.8,8.2),(16.95,8.2)): downlight(S,x,y,3.0,W=8)
switch(S,(15.45,7.8,1.1),180,'bedroom2','Bedroom lights'); switch(S,(15.57,7.8,1.1),180,'skytime','Skylight')
# ================================================================= PRIMARY BEDROOM
shell(S,'primary',17.55,23.15,0,7.65,hS=[WP],hN=[dBA,dCL],hW=[dPR],hE=[dOC],floor='carpet')
jamb(*WP,0,-1); glazing(*WP,-.12,[19.55,21.15]); cove(S,17.55,23.15,0,7.65,w=.55,W=20)
for x,y in ((18.4,6.6),(20.4,6.6),(22.4,6.6),(22.6,3.2)): downlight(S,x,y,2.78 if y>7.0 or x>22.6-.01 else 3.0,W=9)
curtain(S,'curtain_p1',17.62,18.45,.13,'linen_heavy',z1=2.77,open_to='L',seed=12); curtain(S,'curtain_p2',22.2,23.08,.13,'linen_heavy',z1=2.77,open_to='R',seed=13); curtain(S,'sheer_p1',18.45,19.7,.07,'sheer',z1=2.77,open_to='L',seed=14,amp=.03,folds=13); S.box((17.6,.05,2.765),(23.1,.17,2.78),'bronze',lm='v')
S.open+=[('primary','bath',((18.5,7.72,0),(19.4,7.72,0),(19.4,7.72,2.3),(18.5,7.72,2.3)),'bath_door'),('primary','closet',((21.5,7.72,0),(22.4,7.72,0),(22.4,7.72,2.3),(21.5,7.72,2.3)),'closet_door')]
D('bath_door',18.5,7.725,0,room2='bath',ang=100); D('closet_door',21.5,7.725,0,room2='closet',ang=100)
D('ocean_door',23.225,5.45,-90,w=1.1,h=2.45,portal='ocean',ang=108,label='Bedroom door',swing=-1,snd='creak'); S.mark('ocean',(23.225,4.90,0),-90,w=1.1,h=2.45)
# slatted headboard wall
S.box((17.55,.95,.0),(17.575,5.05,1.45),'walnut_dk',skip='xz'); 
for k in range(68): y=.96+k*.06; S.box((17.57,y,.02),(17.60,y+.032,1.43),'walnut',bev=.003,skip='x',lm='v')
S.box((17.55,.93,1.45),(17.63,5.07,1.47),'walnut'); S.light('AREA',(17.60,3.0,1.49),8,(1,.70,.42),size=.03,size2=4.0,dir=(.15,0,1))
with S.at(17.66,3.0,0,0): 
    bed(.06,0,0,1.8,2,dict(sheet='sheet',duvet='duvet_w',pillow='sheet',pillow2='cush_green'),'duvet',dz=.03)
    for k in range(4): 
        with S.at(.02,-.72+k*.48,.70,R3=rotz(90)@rotx(86)): S.pillow(.47,.66,.11,'velvet',(0,.02,-.05),flat=.7,pw=5,wr=.004,n=20,seed=90+k)
    cloth(S,'bench','knit_d',.06,0,.045)
for k,y in enumerate((1.60,4.40)):
    cab(S,f'night{k}',17.62,y-.27,90,.54,.42,.46,.08,[('D',.54,2)],mat='walnut',plinth=0) if False else cab(S,f'night{k}',18.04,y-.27,90,.54,.42,.38,.14,[('D',.54,2)],mat='walnut',plinth=0)
    S.box((17.62,y-.29,.52),(18.06,y+.29,.545),'marble_dk',bev=.003); S.col((17.62,y-.29,0),(18.06,y+.29,.545)); tlamp(f'lamp_p{k}',17.80,y-.10+k*.2,.545,'primary_lamp',W=13)
stack(S,17.9,1.72,.545,2); S.model('alarm_clock_01',17.92,4.33,.545,70,.8,ground=True)
with S.node('glass_p',(17.98,4.22,.545),t='pick',label='Glass',mass=.2): glass(S,17.98,4.22,.545)
with S.node('phone',(17.93,1.45,.545),t='pick',label='Phone',mass=.2): S.box((17.895,1.375,.545),(17.968,1.525,.553),'black_plastic',bev=.003); S.box((17.898,1.379,.5528),(17.965,1.521,.5533),'glass_blk',bev=0)
S.tube([(17.93,1.38,.549),(17.95,1.30,.552),(18.02,1.27,.548),(18.075,1.27,.52),(18.07,1.26,.2),(18.0,1.2,.02),(17.75,1.12,.01),(17.63,1.1,.28)],.0018,'cable_w',6,smooth=6); socket(S,(17.602,1.1,.3),90,plug=True)
rug(S,18.6,1.2,21.2,4.9,'rug_cream',z=.0)
S.pillow(.46,1.5,.12,'boucle',(20.25,3.0,.36),flat=1,pw=8,wr=.004,n=30); S.box((20.04,2.27,.32),(20.46,3.73,.37),'walnut',lm='v'); [S.tube([(a,b,.32),(a,b,0)],.013,'brass',10) for a in (20.08,20.42) for b in (2.35,3.65)]; S.col((20.02,2.25,0),(20.48,3.75,.48))
S.model('mid_century_lounge_chair',22.1,1.25,0,-140,1.0,ground=True); S.model('pachira_aquatica_01',22.75,.55,.30,0,.85,only=['bark_d','leaves_b'],ground=True,maxt=16000); planter(22.75,.55,.2,.36)
cab(S,'dresser',22.68,2.0,-90+0,2.0,.47,.70,0,[('D',.667,3),('D',.667,3),('D',.666,3)],mat='walnut') if False else cab(S,'dresser',22.68,4.05,-90,2.0,.47,.70,0,[('D',.667,3),('D',.667,3),('D',.666,3)],mat='walnut')
S.box((22.66,2.04,.80),(23.15,4.07,.825),'marble_dk',bev=.003); S.col((22.66,2.04,0),(23.15,4.07,.825))
with S.at(23.12,3.05,.825,-90): 
    w,h=1.1,1.1; S.mark('mirror_dresser',(0,-.028,.03),0,w=w,h=h,mirror=1); [S.box(a,b,'brass',lm='v') for a,b in (((-w/2-.012,-.035,.018),(-w/2,0,h+.042)),((w/2,-.035,.018),(w/2+.012,0,h+.042)),((-w/2,-.035,h+.03),(w/2,0,h+.042)),((-w/2,-.035,.018),(w/2,0,.03)))]
S.model('ceramic_vase_02',22.85,2.3,.825,0,.7,ground=True); S.model('standing_picture_frame_01',22.9,3.78,.825,-70,.8,ground=True); bowl(S,22.85,3.45,.825,.07,.035,'ceramic_g'); S.lathe([(.011,0),(.013,.002),(.011,.004)],(22.84,3.45,.838),'brass',20); S.model('brass_candleholders',22.88,2.62,.825,0,.8,only='holder_01')
cab(S,'ward',19.62,7.08,0,1.66,.55,2.4,0,[('L',.83,1),('R',.83,1)],mat='cab',shelves=1,label='Wardrobe')
for k in range(9): S.pillow(.34,.30,.05,['cloth_navy','cloth_white','cloth_sage','knit'][k%4],(19.9+(k%3)*.36,7.34,1.32+.05*(k//3)) if k<9 else (0,0,0),flat=1,pw=8,wr=.004,n=14,seed=k)
switch(S,(17.55,6.25,1.1),90,'primary','Bedroom lights'); switch(S,(17.61,4.95,.75),90,'primary_lamp','Bedside lamps'); switch(S,(17.55,6.13,1.1),90,'fan','Ceiling fan')
S.cyl((20.4,3.2,2.86),.06,.14,'black_metal',seg=30); S.cyl((20.4,3.2,2.55),.012,.33,'black_metal'); S.lathe([(0,0),(.09,0),(.11,.03),(.11,.09),(.05,.13),(0,.13)],(20.4,3.2,2.45),'black_metal',40); S.lathe([(0,-.035),(.06,-.03),(.082,-.005),(.082,0)],(20.4,3.2,2.45),'globe',32)
with S.node('fan',(20.4,3.2,2.5),t='fan',label='Ceiling fan'):
    for k in range(4):
        a=k*90
        with S.at(20.4,3.2,2.505,a): 
            S.surf(lambda U,V:(.10+U*.62,(-.5+V)*(.11+.05*np.sin(U*2.6)),.014*(V-.5)*2+.004*np.sin(V*3.14)),10,5,'walnut_dk',(.62,.14)); S.surf(lambda U,V:(.10+U*.62,(-.5+V)*(.11+.05*np.sin(U*2.6)),.014*(V-.5)*2+.004*np.sin(V*3.14)-.005),10,5,'walnut_dk',(.62,.14),flip=True)
# ================================================================= BATHROOM
TB=(19.05,11.62); BA=.86; BB=.40      # tub centre, semi-axes (outer)
shell(S,'bath',17.55,20.6,7.8,12.6,hS=[dBA],hN=[WB],floor='bath_floor',wall='bath_wall',skirt=None,hF=[(TB[0]-.70,TB[0]+.70,TB[1]-.27,TB[1]+.27)])
jamb(*WB,12.6,1,mat='trim'); glazing(*WB,12.81,[19.07])
for x,y in ((18.05,8.9),(19.3,8.6),(19.3,10.0),(18.4,11.5),(19.8,11.5)): downlight(S,x,y,3.0,W=8,col=(1,.84,.66))
def ell(a,b,n=56): return lambda U: (a*np.sign(np.cos(U))*np.abs(np.cos(U))**.86,b*np.sign(np.sin(U))*np.abs(np.sin(U))**.86)
def tub():
    with S.at(TB[0],TB[1],0):
        pr=[(.70,.0),(.74,.01),(.80,.12),(.88,.34),(.95,.50),(1.0,.575),(1.005,.59),(1.0,.60),(.97,.602),(.945,.595),(.925,.57),(.87,.40),(.80,.10),(.775,-.02)]; n=65
        def f(U,V): i=V*(len(pr)-1); r=np.interp(i,range(len(pr)),[p[0] for p in pr]); z=np.interp(i,range(len(pr)),[p[1] for p in pr]); c=ell(BA,BB)(U*2*np.pi); return c[0]*r,c[1]*r,z
        S.surf(f,n,len(pr)*2-1,'enamel',(4,1.4))
        # the shaft: sixteen metres of tiled well beneath a sixty centimetre tub
        def g(U,V): c=ell(BA*.775,BB*.775)(U*2*np.pi); k=1+.55*np.clip(V*16/1.6,0,1); return c[0]*k,c[1]*k*(1+.6*np.clip(V*16/1.6,0,1)),-.02-V*16
        S.surf(g,65,120,'tub_tile',(3.8,16),lm='v'); S.surf(lambda U,V:(ell(BA*1.3,BB*2)(U*2*np.pi)[0]*V,ell(BA*1.3,BB*2)(U*2*np.pi)[1]*V,-16.0+0*U),40,6,'tub_tile',(3,3))
        for z in (-1.6,-4.2,-7.2,-10.6,-14.4): S.light('POINT',(.55,.25,z),26,(.55,.85,1),size=.05); S.cyl((.80,.30,z),.05,.03,'led_cool',axis=(-1,-.4,0))
        S.mark('tub',(0,0,.50),0,w=BA*.905,h=BB*.905)
        for k in range(12):
            t=k/12*2*math.pi; a,b=BA*.9*math.cos(t),BB*.9*math.sin(t); 
        S.col((-BA,-BB,0),(BA,-BB+.09,.6)); S.col((-BA,BB-.09,0),(BA,BB,.6)); S.col((-BA,-BB,0),(-BA+.14,BB,.6)); S.col((BA-.14,-BB,0),(BA,BB,.6))
tub()
S.cyl((19.05,12.32,0),.022,.02,'brass'); S.tube([(19.05,12.32,0),(19.05,12.32,.95),(19.05,12.26,1.0),(19.05,12.08,.98),(19.05,12.06,.90)],.013,'brass',16,smooth=4)
with S.node('tub_tap',(19.05,12.32,.80),t='faucet',label='Bath tap',axis='z'): S.cyl((19.02,12.32,.80),.012,.06,'brass',axis=(1,0,0)); S.tube([(19.08,12.32,.80),(19.15,12.32,.80)],.006,'brass',10)
S.mark('tap_tub_tap',(19.05,12.06,.90)); S.marks['tap_tub_tap']['z0']=.5
S.box((18.55,11.17,.60),(18.72,12.07,.622),'walnut',bev=.004,lm='v'); S.model('rubber_duck_toy',18.62,11.4,.622,30,.5,ground=True); S.box((18.58,11.62,.622),(18.68,11.69,.648),'soap',bev=.012,lm='v')
with S.node('candle',(18.63,11.86,.622),t='candle',label='Candle'): S.lathe([(0,0),(.032,0),(.034,.003),(.034,.07),(.031,.07),(.031,.055),(0,.052)],(18.63,11.86,.622),'glassware',30); S.lathe([(0,.004),(.0305,.004),(.0305,.05),(0,.05)],(18.63,11.86,.622),'wax',24)
S.mark('candle',(18.63,11.86,.690))
# vanity
cab(S,'van',20.08,10.35,-90,1.95,.52,.42,.42,[('D',.65,2),('D',.65,2),('D',.65,2)],mat='walnut',plinth=0)
vx0,vx1,vy0,vy1=20.05,20.6,8.38,10.37; S.box((vx0,vy0,.84),(vx1,vy1,.87),'marble',bev=.003); S.col((vx0,vy0,.4),(vx1,vy1,.87))
for k,y in enumerate((8.88,9.87)):
    with S.at(20.31,y,.87): 
        def bs(U,V):
            pr=[(.90,0),(.97,.03),(1,.105),(1.0,.112),(.985,.114),(.965,.108),(.90,.045),(.6,.018),(0,.014)]; i=V*(len(pr)-1); r=np.interp(i,range(len(pr)),[p[0] for p in pr]); z=np.interp(i,range(len(pr)),[p[1] for p in pr]); c=ell(.18,.255)(U*2*np.pi); return c[0]*r,c[1]*r,z
        S.surf(bs,57,25,'ceramic',(1.4,.5)); S.cyl((0,0,.0145),.02,.003,'chrome',seg=26); S.mark(f'basin{k}',(0,0,.05),0,w=.17,h=.24)
    faucet(S,f'basin_tap{k}',20.6,y,1.12,-90,reach=.20,wall=True,label='Basin tap')
    S.marks[f'tap_basin_tap{k}']['z0']=.886
with S.at(20.6,9.375,0,-90): w,h=1.9,1.15; S.mark('mirror_bath',(0,-.032,1.28),0,w=w,h=h,mirror=1); S.box((-w/2+.02,-.03,1.30),(w/2-.02,0,1.28+h-.02),'black_metal',lm='v'); 
for z,s in ((1.27,-1),(2.45,1)): S.light('AREA',(20.58,9.375,z),6,(1,.86,.70),size=.02,size2=1.85,dir=(-.3,0,s))
S.lathe([(0,0),(.032,0),(.034,.003),(.034,.12),(.02,.135),(.012,.14),(.012,.16)],(20.33,9.32,.87),'amber_glass',30); S.tube([(20.33,9.32,1.03),(20.33,9.32,1.055),(20.29,9.32,1.055)],.004,'black_plastic',8); S.lathe([(0,0),(.034,0),(.036,.003),(.036,.10),(.033,.10),(.033,.01),(0,.008)],(20.35,9.46,.87),'ceramic_g',30)
for a,c in ((.2,'brush_a'),(2.4,'brush_b')): S.tube([(20.35,9.46,.88),(20.35+.03*math.cos(a),9.46+.03*math.sin(a),1.06)],.004,c,8); S.box((20.345+.03*math.cos(a),9.452+.03*math.sin(a),1.05),(20.357+.03*math.cos(a),9.464+.03*math.sin(a),1.075),'white',lm='v')
S.pillow(.30,.20,.06,'towel_w',(20.3,10.27,.87),flat=1,pw=8,wr=.004,n=16) if False else None
# shower enclosure on the W wall
sx,sy0,sy1=18.62,8.55,10.35
S.box((17.55,sy0,.0),(sx,sy1,.022),'marble_dk',bev=.002); S.box((17.95,8.6,.0215),(18.02,sy1-.05,.0235),'steel',lm='v'); 
S.box((17.55,sy0-.01,.022),(sx,sy0,2.2),'glass',bev=0,lm='v',norays=1); S.box((17.55,sy1,.022),(sx,sy1+.01,2.2),'glass',bev=0,lm='v',norays=1); S.box((sx-.01,sy0,.022),(sx,sy0+.85,2.2),'glass',bev=0,lm='v',norays=1); S.col((17.55,sy0-.02,0),(sx,sy0+.01,2.2)); S.col((17.55,sy1-.01,0),(sx,sy1+.02,2.2)); S.col((sx-.02,sy0,0),(sx+.01,sy0+.85,2.2))
with S.node('shower_door',(sx-.005,sy1,0),t='door',ang=-95,label='Shower door',snd='glassdoor'): S.box((sx-.01,sy0+.86,.03),(sx,sy1-.01,2.18),'glass',bev=0,norays=1); S.tube([(sx+.03,sy0+.93,.95),(sx+.03,sy0+.93,1.35)],.009,'brass',12); [S.cyl((sx,sy0+.93,q),.007,.03,'brass',axis=(1,0,0),seg=10) for q in (.99,1.31)]; [S.box((sx-.016,sy1-.06,q),(sx+.006,sy1,q+.07),'brass') for q in (.3,1.85)]; S.col((sx-.012,sy0+.86,.03),(sx+.004,sy1-.01,2.18))
S.tube([(17.56,9.45,2.25),(18.02,9.45,2.25)],.012,'brass',14); S.cyl((18.02,9.45,2.215),.14,.012,'brass',seg=44); S.cyl((18.02,9.45,2.225),.018,.03,'brass'); S.mark('shower',(18.02,9.45,2.21),0,r=.13); S.marks['shower']['z0']=.03
with S.node('shower_tap',(17.60,9.45,1.15),t='faucet',label='Shower',axis='x'): S.cyl((17.55,9.45,1.15),.045,.012,'brass',axis=(1,0,0)); S.cyl((17.562,9.45,1.15),.022,.05,'brass',axis=(1,0,0)); S.tube([(17.60,9.45,1.15),(17.605,9.45,1.07)],.006,'brass',10)
S.box((17.55,8.75,1.1),(17.66,9.1,1.115),'marble_dk',lm='v'); [S.lathe([(0,0),(.028,0),(.03,.003),(.03,.16),(.012,.18),(.012,.20)],(17.61,8.82+k*.085,1.115),['amber_glass','ceramic_g','amber_glass'][k],24) for k in range(3)]
def toilet(x,y,rz):
    with S.at(x,y,0,rz):   # back at y=0, faces -y
        pr=[(.62,.0),(.66,.05),(.70,.16),(.88,.30),(1,.385),(1,.40),(.97,.408),(.78,.405),(.70,.37),(.45,.25),(.15,.20),(0,.195)]
        def f(U,V): i=V*(len(pr)-1); r=np.interp(i,range(len(pr)),[p[0] for p in pr]); z=np.interp(i,range(len(pr)),[p[1] for p in pr]); t=U*2*np.pi; X=.185*np.cos(t); Y=.26*np.sin(t)+np.where(np.sin(t)>0,.0,0); return X*r,-.33+Y*r,z
        S.surf(f,49,24,'ceramic',(1.2,.7)); S.box((-.18,-.13,0),(.18,-.0,.41),'ceramic',bev=.03,lm='v',sub=.1)
        with S.node('toilet_lid',(0,-.10,.415),t='door',axis='x',ang=-82,label='Lid',snd='lid'): S.poly([(.19*math.cos(a),-.33+.27*math.sin(a)) if math.sin(a)<.75 else (.19*math.cos(a),-.33+.27*.75) for a in np.linspace(0,2*np.pi,44,endpoint=False)],.41,.432,'ceramic',bev=.006)
        S.box((-.12,-.012,1.02),(.12,.0,1.18),'brass',bev=.002,lm='v'); S.col((-.19,-.6,0),(.19,0,.43))
toilet(20.6,10.95,-90); S.cyl((20.6,10.62,.68),.012,.08,'brass',axis=(-1,0,0)); S.lathe([(.02,0),(.055,0),(.055,.1),(.02,.1)],(20.52,10.57,.68),'paper',26,axis=(0,1,0))
# towel rail
with S.at(17.55,8.15,0,90):
    [S.tube([(q,-.06,.75),(q,-.06,1.75)],.012,'brass',12) for q in (-.24,.24)]; [S.tube([(-.24,-.06,z),(.24,-.06,z)],.009,'brass',12) for z in np.linspace(.8,1.7,7)]; [S.cyl((q,0,z),.009,.06,'brass',axis=(0,-1,0)) for q in (-.24,.24) for z in (.8,1.7)]
    cloth(S,'towel','towel_w',0,-.06,1.715,90); cloth(S,'towel','towel_g',.02,-.06,1.265,90,sc=.9)
S.box((18.85,10.55,.0005),(19.75,11.05,.016),'bath_mat',bev=.006,lm='a',shell=1); S.mark('puddle',(19.15,9.75,.003),0,r=.36); S.model('potted_plant_02',20.25,12.25,0,0,1.1,ground=True); S.model('wicker_basket_02',17.85,11.0,0,20,.95,ground=True)
switch(S,(19.52,7.8,1.1),180,'bath','Bathroom lights')
# ================================================================= WALK-IN CLOSET
shell(S,'closet',20.75,23.15,7.8,12.6,hS=[dCL],floor='carpet',h=2.85)
for y in (8.7,10.2,11.7): downlight(S,21.95,y,2.85,W=9)
def bay(x,y0,y1,rz,kind,sd):
    w=y1-y0; d=.58
    with S.at(x,y1 if rz<0 else y0,0,rz):
        t=.02; V=dict(lm='v')
        S.box((0,.0,0),(t,d,2.6),'walnut',**V); S.box((w-t,0,0),(w,d,2.6),'walnut',**V); S.box((t,d-.012,0),(w-t,d,2.6),'walnut_dk',**V); S.box((t,0,2.58),(w-t,d,2.6),'walnut',**V); S.box((t,0,0),(w-t,d,.06),'walnut',**V); S.col((0,0,0),(t,d,2.6)); S.col((w-t,0,0),(w,d,2.6)); S.col((0,d-.03,0),(w,d,2.6)); S.box((t,0,2.2),(w-t,d-.012,2.22),'walnut',**V)
        S.light('AREA',(w/2,.05,2.19),3.4,(1,.78,.54),size=w-.1,size2=.012,dir=(0,.45,-1)); S.box((t+.01,.02,2.196),(w-t-.01,.032,2.2),'led_warm',bev=0,**V); g=np.random.default_rng(sd)
        if kind in('long','double'):
            rails=[(2.08,1.25)] if kind=='long' else [(2.08,.80),(1.08,.76)]
            for zr,L in rails:
                S.tube([(t,.30,zr),(w-t,.30,zr)],.0125,'brass',14); xx=t+.05
                while xx<w-t-.05: hanger(S,xx,.30,zr,str(g.choice(['cloth_navy','cloth_white','cloth_sage','cloth_sky','wool_coat','denim','cloth_black','cloth_sand','cloth_rust','silk'])),w=g.uniform(.40,.45),L=L*g.uniform(.72,.98),thick=g.uniform(.022,.04),rz=90+g.uniform(-6,6),seed=int(g.integers(1e6)),sleeve=g.uniform(.45,.58)); xx+=g.uniform(.052,.085)
                S.col((t,.06,zr-L),(w-t,.55,zr))
            if kind=='double': S.box((t,0,1.18),(w-t,d-.012,1.2),'walnut',**V)
            else:
                for k in range(int((w-.1)/.21)): shoe(S,.13+k*.21,.30,.065,R(-4,4),['leather_t','suede_n','leather_k','canvas_w'][k%4])
        if kind=='shelves':
            for k,z in enumerate((.42,.74,1.06,1.38,1.78)):
                S.box((t,0.01,z),(w-t,d-.012,z+.018),'walnut',**V)
                if k<3: 
                    for q in range(int((w-.08)/.115)): shoe(S,.10+q*.115,.27,z+.018,R(-3,3),['leather_t','leather_k','suede_n','canvas_w','cloth_rust'][(q//2+k)%5])
            for q in range(int((w-.08)/.36)):
                for m in range(4): S.pillow(.32,.30,.045,['knit','cloth_navy','cloth_sand','cloth_sage','cloth_white','cloth_black'][(m+q*2)%6],(.22+q*.36,.29,1.398+m*.043),flat=1,pw=9,wr=.004,n=14,seed=m*7+q)
            for q in range(int(w/.42)): bag(S,.24+q*.42,.28,1.798,['leather_t','leather_k','leather_r'][q%3],s=.9+.1*(q%2))
        for q in range(int(w/.46)): S.box((.05+q*.46,.10,2.22),(.05+q*.46+.40,.48,2.46),['box_linen','box_dark'][(q+sd)%2],bev=.004,**V); S.box((.05+q*.46+.16,.094,2.32),(.05+q*.46+.24,.10,2.36),'brass',**V)
def bag(S,x,y,z,m,s=1):
    with S.at(x,y,z,R(-8,8),s):
        S.surf(lambda U,V:((.15-.02*V)*np.sign(np.cos(U*6.2832))*np.abs(np.cos(U*6.2832))**.45,(.06-.025*V**2)*np.sign(np.sin(U*6.2832))*np.abs(np.sin(U*6.2832))**.45,V*.21),49,10,m,(.42,.21)); S.poly([((.15)*np.sign(math.cos(a))*abs(math.cos(a))**.45,.06*np.sign(math.sin(a))*abs(math.sin(a))**.45) for a in np.linspace(0,6.2832,40,endpoint=False)],0,.004,m); S.box((-.125,-.034,.2),(.125,.034,.212),m,bev=.004)
        [S.tube([(-.07,sg*.034,.17),(-.065,sg*.036,.27),(0,sg*.036,.32),(.065,sg*.036,.27),(.07,sg*.034,.17)],.0055,m,8,smooth=5) for sg in (-1,1)]; S.box((-.018,-.052,.13),(.018,-.046,.16),'brass',bev=.002)
bay(21.33,7.85,9.25,90,'double',3); bay(21.33,9.25,10.75,90,'long',5); bay(21.33,10.75,12.15,90,'double',8)
bay(22.57,7.85,9.05,-90,'shelves',2); bay(22.57,10.35,12.15,-90,'long',11)
# the wardrobe that isn't : y 9.05..10.35 on the E side
with S.at(22.57,10.35,0,-90):
    w=1.30; S.box((0,0,0),(.02,.58,2.6),'walnut',lm='v'); S.box((w-.02,0,0),(w,.58,2.6),'walnut',lm='v'); S.box((.02,0,2.38),(w-.02,.58,2.6),'walnut',lm='v'); S.col((0,0,0),(.03,.58,2.6)); S.col((w-.03,0,0),(w,.58,2.6)); S.col((0,0,2.38),(w,.58,2.6))
    S.mark('house',(w/2,.30,0),0,w=w-.04,h=2.38)
    for n,a,b,h in (('house_door_l',.022,w/2-.0015,.022),('house_door_r',w/2+.0015,w-.022,w-.022)):
        with S.node(n,(h,0,0),t='door',ang=-108 if h<.1 else 108,label='Wardrobe',snd='closet',portal='house',w=w,pair='house_door'):
            S.box((a,-.0,.01),(b,.022,2.375),'walnut',bev=.0015,sub=.3); px=b-.035 if h<.1 else a+.035; S.tube([(px,-.03,.95),(px,-.03,1.40)],.006,'brass',12); [S.cyl((px,0,q),.005,.03,'brass',axis=(0,-1,0),seg=8) for q in (1.0,1.35)]
with S.at(21.95,12.6,0,0): w,h=1.05,2.2; S.mark('mirror_closet',(0,-.022,.15),0,w=w,h=h,mirror=1); [S.box(a,b,'brass',lm='v') for a,b in (((-w/2-.015,-.03,.135),(-w/2,0,h+.165)),((w/2,-.03,.135),(w/2+.015,0,h+.165)),((-w/2,-.03,h+.15),(w/2,0,h+.165)),((-w/2,-.03,.135),(w/2,0,.15)))]
switch(S,(22.55,7.8,1.1),180,'closet','Wardrobe lights')
# ================================================================= BALCONY
S.room('balcony',box=(8.6,17.4,-2.45,-.3,0,3)); S.panel((8.6,-2.45,-.03),(1,0,0),(0,1,0),8.8,2.15,'deck',uvo=(0,0)); S.box((8.45,-2.62,-.35),(17.55,-2.45,.05),'concrete',bev=.01); S.box((8.45,-2.45,-.35),(8.6,-.3,.05),'concrete',bev=.01); S.box((17.4,-2.45,-.35),(17.55,-.3,.05),'concrete',bev=.01)
S.panel((17.4,-.3,0),(-1,0,0),(0,0,1),8.8,3.0,'concrete',holes=[(17.4-12.2,17.4-9.0,.0,2.7),(17.4-16.7,17.4-13.3,1.02,2.6)]) if False else S.panel((8.6,-.3,-.03),(1,0,0),(0,0,1),8.8,3.4,'concrete',holes=[(9.0-8.6,12.2-8.6,.0,2.73),(13.3-8.6,16.7-8.6,1.05,2.63)])
for k in range(4): a=8.62+k*2.195; S.box((a,-2.55,.06),(a+2.17,-2.538,1.05),'glass',bev=.001,lm='v',norays=1)
for y0,x in ((-2.45,8.52),(-2.45,17.48)): S.box((x-.006,-2.5,.06),(x+.006,-.32,1.05),'glass',bev=.001,lm='v',norays=1)
S.box((8.48,-2.58,1.05),(17.52,-2.51,1.085),'steel',bev=.004,lm='v'); [S.box((x-.035,-2.51,1.05),(x+.035,-.3,1.085),'steel',bev=.004,lm='v') for x in (8.52,17.48)]; S.col((8.4,-2.66,0),(17.6,-2.45,1.09)); S.col((8.4,-2.6,0),(8.6,-.3,1.09)); S.col((17.4,-2.6,0),(17.6,-.3,1.09))
S.model('outdoor_table_chair_set_01',14.6,-1.35,-.03,8,1.0,ground=True); S.model('potted_plant_01',9.0,-2.1,-.03,0,1.6,ground=True,maxt=22000); planter(16.9,-.75,.24,.45,'planter_dk'); S.model('shrub_04',16.9,-.75,.36,0,.30,ground=True,maxt=16000); S.model('garden_gloves_01',13.2,-.55,-.03,40,1,ground=True); S.model('watering_can_metal_01',9.35,-1.75,-.03,60,.8,ground=True); S.box((11.9,-.75,-.0299),(12.5,-.36,-.018),'mat_coir',bev=.003,lm='v')
S.light('AREA',(13,-.36,2.55),10,(1,.72,.45),size=5,size2=.05,dir=(0,-.4,-1)); S.box((8.45,-2.62,3.0),(17.55,-.3,3.25),'concrete',bev=.01,skip='')
# the loose nodes used by gameplay
S.mark('spawn',(2.05,11.6,0),180); S.mark('ac',(4.3,5.6,2.7)); S.mark('fridge_hum',(17.0,4.9,1.0))
BAKE=dict(lm=dict(living=2048,kitchen=1024,dining=1024),sun=dict(to=(-.50,-.62,.60),E=9,col=(1,.80,.58)),
 portals=[(.2,8.4,.03,2.84,-.15,-1),(9.0,12.2,.03,2.7,-.15,-1),(13.3,16.7,1.02,2.6,-.15,-1),(17.95,22.75,.03,2.84,-.15,-1),(9.1,11.6,.75,2.65,12.15,1),(13.3,16.4,.5,2.65,12.75,1),(18.1,20.05,.95,2.6,12.75,1)])
