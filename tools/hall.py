"""The hallway that does not end. Authored in the apartment's own coordinates (y 6.15..7.65, running towards -x) so that it can replace the west half of the real one without a seam."""
from furn import *
S=Scene('hall'); Y0,Y1=6.15,7.65; Z,X=np.array([0,0,1.]),np.array([1.,0,0]); Y=np.array([0,1.,0]); C=.9
def corridor(name,x0,x1,h,hS=(),hN=(),no='',ceil=True,wall='wall'):
    shell(S,name,x0,x1,Y0,Y1,h=h,hS=hS,hN=hN,no='WE'+no,cuts=C,wall=wall); 
def runner(x0,x1): S.box((x0,6.42,.0004),(x1,7.38,.010),'runner',bev=.003,lm='a',uvo=(0,0),shell=1,sub=C)
def frames(x,h,side='N',w=.9):
    y=(Y1,Y1+.15) if side=='N' else (Y0-.15,Y0)
# ---- A: looks exactly like home
DA=(6.6,7.5,0,2.3); DB=(4.1,5.0,0,2.3); DU=(.1,1.0,0,2.3)
corridor('a',-2.0,8.2,2.7,hN=[DA,DB],hS=[DU]); runner(-2.0,8.2)
for x in (6.0,3.7,1.3,-1.1): downlight(S,x,6.9,2.7,W=11,spot=88)
door(S,'h_back',6.6,7.725,0,ang=100,label='Laundry door'); door(S,'h_brick',4.1,7.725,0,ang=100,label='Store door'); door(S,'h_inv',.1,6.075,0,ang=100,swing=-1,label='Door',snd='creak')
S.box((4.05,7.86,-.02),(5.05,7.90,2.36),'t_brick',lm='a',bev=0); S.col((4.0,7.85,0),(5.1,7.95,2.4)); S.box((4.08,7.78,-.02),(4.1,7.88,2.34),'trim',lm='v'); S.box((5.0,7.78,-.02),(5.02,7.88,2.34),'trim',lm='v'); S.box((4.08,7.78,2.30),(5.02,7.88,2.33),'trim',lm='v')
picture(S,7.2,6.15,1.55,180,.6,.6,'art3',crooked=.6,mount=.05); picture(S,4.9,6.15,1.55,180,.5,.75,'art2',crooked=-.8,mount=.05); picture(S,2.4,7.65,1.55,0,.9,.6,'art1',crooked=2.4,mount=.05); picture(S,-1.0,6.15,1.55,180,.5,.75,'art2',crooked=-3.0,mount=.05)
S.mark('h_back',(7.05,7.725,0),0,w=.9,h=2.3); S.mark('h_inv',(.55,6.075,0),180,w=.9,h=2.3); S.mark('seam',(8.2,6.9,0),90,w=1.5,h=2.7)
# ---- B: the ceiling leaves
HB=11.0; ST=(-6.6,-5.4,0,2.3); SX=(-11.6,-10.4,0,2.3); DL=(-9.2,-8.3,0,2.3)
corridor('b',-14.0,-2.0,HB,hN=[ST],hS=[SX,DL]); runner(-14.0,-2.0)
S.panel((-2.0,Y1,2.7),-Y,Z,1.5,HB-2.7,'wall') ; S.panel((-14.0,Y0,2.7),Y,Z,1.5,HB-2.7,'wall')
for x in (-4.4,-8.0,-11.8):   # wall lamps climbing out of sight
    for k in range(4):
        z=1.95+k*2.5; y,s=((Y1,1) if (k%2==0) else (Y0,-1)); S.box((x-.05,min(y,y-s*.02),z-.09),(x+.05,max(y,y-s*.02),z+.09),'brass',bev=.004,lm='v'); S.lathe([(0,-.06),(.045,-.05),(.055,.02),(.05,.07),(0,.075)],(x,y-s*.09,z),'globe',26); S.light('POINT',(x,y-s*.16,z),15,(1,.74,.48),size=.06)
for x,z,w,h,m,s,c in ((-3.2,1.6,.5,.75,'art2',0,1.2),(-7.3,1.7,.6,.6,'art3',0,-2.2),(-3.4,4.2,.9,.6,'art1',1,3),(-9.4,4.6,.5,.75,'art2',1,-4),(-6.0,5.6,.9,.6,'art1',0,6),(-12.6,3.6,.6,.6,'art3',1,2),(-10.4,7.0,.5,.75,'art2',0,-7),(-4.6,8.2,.6,.6,'art3',1,9)): picture(S,x,Y1 if s==0 else Y0,z,0 if s==0 else 180,w,h,m,crooked=c,mount=.05)
for x,z in ((-12.4,2.9),(-5.0,6.1)):   # doors nobody can reach
    with S.at(x,Y0-.02 if z>5 else Y1+.02,z,180 if z>5 else 0): S.box((-.45,-.03,0),(.45,.0,2.2),'door',bev=.003,lm='v'); [S.box(a,b,'trim',bev=.002,lm='v') for a,b in (((-.53,-.036,0),(-.45,0,2.28)),((.45,-.036,0),(.53,0,2.28)),((-.45,-.036,2.2),(.45,0,2.28)))]; lever(S,.38,1.02,-1)
door(S,'h_linen',-9.2,6.075,0,ang=100,swing=-1,label='Cupboard'); S.mark('h_land',(-8.75,6.075,0),180,w=.9,h=2.3)
S.box((-9.3,5.30,0),(-9.2,6.0,2.5),'white',lm='v'); S.box((-8.3,5.30,0),(-8.2,6.0,2.5),'white',lm='v'); S.box((-9.2,5.30,0),(-8.3,5.36,2.5),'white',lm='a'); S.box((-9.2,5.3,2.42),(-8.3,6.0,2.5),'white',lm='v'); S.box((-9.2,5.3,-.02),(-8.3,6.0,0),'oak_floor',lm='v'); S.col((-9.3,5.2,0),(-8.2,5.98,2.5))
for k,z in enumerate((.35,.75,1.15,1.55,1.95)): S.box((-9.2,5.36,z),(-8.3,5.9,z+.02),'cab_in',lm='v'); [S.pillow(.38,.42,.055,['towel_w','towel_g','sheet','duvet_blue','cush_linen'][(k+q)%5],(-8.98+q*.42,5.64,z+.05+m*.052),flat=1,pw=9,wr=.004,n=14,seed=k*9+q*3+m) for q in range(2) for m in range(4 if k<4 else 2)]
# ---- the staircase that climbs to the floor it left
S.room('st',box=(-6.6,-5.4,7.65,12.6,0,5.4)); n=14; r=2.66/n; t=.27; y0=7.95
S.panel((-6.6,7.65,0),X,Y,1.2,.3+.001,'oak_floor',uvo=(-6.6,7.65)); 
for k in range(n): S.box((-6.6,y0+k*t,r*k),(-5.4,y0+(k+1)*t+.02,r*(k+1)),'oak_floor',lm='a',bev=.004,uvo=(0,k*.31),skip='Yz'); S.box((-6.35,y0+k*t-.004,r*(k+1)),(-5.65,y0+(k+1)*t-.005,r*(k+1)+.012),'runner',bev=.004,lm='v',uvo=(0,k*.3)); S.box((-6.35,y0+k*t-.010,r*k+.012),(-5.65,y0+k*t,r*(k+1)+.012),'runner',bev=.002,lm='v')
yT=y0+n*t; zT=2.66; S.col((-6.6,y0,-.4),(-5.4,y0+.01,0)); S.panel((-6.6,yT,zT),X,Y,1.2,12.6-yT,'oak_floor',uvo=(-6.6,yT))
with S.at(0,(y0+yT)/2-.03,zT/2+r*.35,R3=rotx(math.degrees(math.atan2(zT,yT-y0)))): S.col((-6.6,-math.hypot(zT,yT-y0)/2,-.1),(-5.4,math.hypot(zT,yT-y0)/2,0))
S.panel((-6.6,7.65,0),Y,Z,12.6-7.65,zT+2.7,'wall'); S.panel((-5.4,12.6,0),-Y,Z,12.6-7.65,zT+2.7,'wall'); S.panel((-6.6,12.6,zT+2.7),X,-Y,1.2,12.6-7.65,'ceiling'); S.panel((-6.6,12.6,zT),X,Z,1.2,2.7,'wall',holes=[(0,1.2,0,2.3)]); S.panel((-5.4,7.66,2.3),-X,Z,1.2,3.1,'wall',col=False)
[S.box((x,Y1,0),(x+.02 if x<-6 else x,Y1+.15,2.3),'trim',lm='v') for x in ()]; S.tube([(-6.55,7.9,.92),(-6.55,yT,zT+.92),(-6.55,12.5,zT+.92)],.02,'walnut',14); [S.tube([(-6.6,y,z-.0),(-6.55,y,z)],.008,'brass',8) for y,z in ((8.3,.92+.35/1.0*0+ (8.3-7.9)*zT/(yT-7.9)),(10.0,.92+(10.0-7.9)*zT/(yT-7.9)),(11.4,.92+(11.4-7.9)*zT/(yT-7.9)))]
downlight(S,-6.0,9.2,zT+2.7,W=16,spot=100); downlight(S,-6.0,11.9,zT+2.7,W=12,spot=100); picture(S,-5.4,10.0,2.9,-90,.5,.75,'art2',crooked=2)
S.mark('st_top',(-6.0,12.6,zT),0,w=1.2,h=2.3); S.mark('st_out',(-11.0,Y0,0),180,w=1.2,h=2.3)
for side,ax in ((Y1,ST),(Y0,SX)):
    for q in (ax[0]-.05,ax[1]): S.box((q,side-.012 if side>7 else side,0),(q+.05,side if side>7 else side+.012,2.35),'trim',bev=.002,lm='v')
    S.box((ax[0],side-.012 if side>7 else side,2.3),(ax[1],side if side>7 else side+.012,2.35),'trim',bev=.002,lm='v')
# ---- P: the repeating part (12 m)
EX=(-18.4,-17.5,0,2.3); LK=(-24.2,-23.3,0,2.3)
corridor('p',-26.0,-14.0,2.7,hN=[EX],hS=[LK]); runner(-26.0,-14.0)
for x in (-15.2,-17.6,-20.0,-22.4,-24.8): downlight(S,x,6.9,2.7,W=11,spot=88)
door(S,'h_exit',-18.4,7.725,0,ang=100,label='Door'); S.mark('h_exit',(-17.95,7.725,0),0,w=.9,h=2.3); door(S,'h_exit2',-24.2,6.075,0,ang=100,swing=-1,label='Door'); S.mark('h_exit2',(-23.75,6.075,0),180,w=.9,h=2.3)
picture(S,-15.8,6.15,1.55,180,.5,.75,'art2',crooked=.8,mount=.05); picture(S,-20.8,7.65,1.55,0,.9,.6,'art1',crooked=-.9,mount=.05); picture(S,-19.6,6.15,1.55,180,.6,.6,'art3',crooked=1.1,mount=.05)
# ---- the end that keeps its distance (authored aside at x=40)
S.room('end',box=(40,41.2,Y0,Y1,0,2.7)); S.panel((40,Y0,0),Y,Z,1.5,2.7,'wall',holes=[(.35,1.15,.95,2.2)]); S.poly([(40.0,6.42),(40.34,6.42),(40.34,7.38),(40.0,7.38)],.74,.78,'marble_dk',bev=.003); [S.tube([(40.28,y,0),(40.28,y,.74)],.012,'brass',12) for y in (6.5,7.3)]
with S.at(40,6.9,0,90): jamb(S,-.4,.4,.95,2.2,0,1,'trim',.2); casement(S,-.4,.4,.95,2.2,.12,[0],[1.6],'trim')
S.model('ceramic_vase_01',40.18,6.6,.78,0,.72,ground=True); tlamp(S,'h_lamp',40.17,7.1,.78,'end_lamp',W=16)
S.panel((40,Y0,0),X,Y,2.2,1.5,'oak_floor',uvo=(0,Y0)); S.panel((40,Y1,2.7),X,-Y,2.2,1.5,'ceiling'); S.panel((42.2,Y0,0),-X,Z,2.2,2.7,'wall') ; S.panel((40,Y1,0),X,Z,2.2,2.7,'wall')
# ---- upside-down wing, reached through h_inv: corridor along -y, turned over
S.room('inv',box=(-.2,1.3,-4.0,6.0,0,2.7)); S.M=[(rotx(180),np.array([0,2.0,2.7]))]   # author y -> 2-y : span -4..6
S.panel((-.2,-4.0,0),X,Y,1.5,10,'oak_floor',uvrot=1); S.panel((-.2,6.0,2.7),X,-Y,1.5,10,'ceiling'); S.panel((1.3,-4.0,0),-X,Z,1.5,2.7,'wall',holes=[(.30,1.20,.4,2.7)]); S.panel((-.2,6.0,0),X,Z,1.5,2.7,'wall'); S.panel((-.2,-4,0),Y,Z,10,2.7,'wall_olive'); S.panel((1.3,6,0),-Y,Z,10,2.7,'wall_olive')
for a,b in (((-.2,-4,0),(-.187,6,.09)),((1.287,-4,0),(1.3,6,.09)),((-.187,5.987,0),(1.287,6,.09))): S.box(a,b,'skirt',bev=.002)
S.box((.07,-3.4,.0004),(1.03,5.0,.010),'runner',bev=.003,lm='a',uvo=(0,0),shell=1); [downlight(S,.55,y,2.7,W=11,spot=88) for y in (-2.6,-.2,2.2,4.6)]
S.model('ClassicConsole_01',.55,5.72,0,0,.72,ground=True); zc=top(S,'ClassicConsole_01'); S.model('anthurium_botany_01',.35,5.75,zc,0,.5,only='_a',ground=True); picture(S,.55,6.0,1.75,0,.6,.6,'art3',crooked=2); picture(S,-.2,-.9,1.55,90,.9,.6,'art1',crooked=-1.4,mount=.05); picture(S,1.3,1.4,1.55,-90,.5,.75,'art2',crooked=2,mount=.05); S.model('painted_wooden_chair_01',1.02,3.3,.012,-96,1,ground=True); S.model('Ottoman_01',.1,.6,.012,90,.6,ground=True) if False else None
for x,rz in ((-.2,90),(1.3,-90)):
    with S.at(x,2.9 if x<0 else -2.0,0,rz): S.box((-.45,-.03,0),(.45,.0,2.2),'door',bev=.003,lm='v'); [S.box(a,b,'trim',bev=.002,lm='v') for a,b in (((-.53,-.036,0),(-.45,0,2.28)),((.45,-.036,0),(.53,0,2.28)),((-.45,-.036,2.2),(.45,0,2.28)))]; lever(S,.38,1.02,-1)
S.M=[(np.eye(3),np.zeros(3))]
for x in (.08,1.0): S.box((x,5.98,0),(x+.02,6.02,2.3),'trim',lm='v')
# light-tight continuation beyond both open ends, baked but never exported
for a,b in ((8.2,13.4),(-31.2,-26.0)):
    shell(S,'_aux',a,b,Y0,Y1,h=2.7,no='WE'); [downlight(S,x,6.9,2.7,W=11,spot=88) for x in np.arange(a+.4+(.0 if a>0 else 0),b,2.4)]
q=lambda x0,x1,y,h:((x0,y,0),(x1,y,0),(x1,y,h),(x0,y,h)); qx=lambda x,h:((x,Y0,0),(x,Y1,0),(x,Y1,h),(x,Y0,h))
S.open+=[('a','b',qx(-2,2.7),None),('b','p',qx(-14,2.7),None),('b','st',q(-6.6,-5.4,7.7,2.3),None),('a','inv',q(.1,1.0,6.05,2.3),'h_inv')]
BAKE=dict(lm=dict(a=1024,b=1024,p=1024,end=256,inv=768,st=512),nosky=1)
