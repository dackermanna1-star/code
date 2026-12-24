"""The house inside the wardrobe: an old country house with its own weather. x east, y north; the wardrobe opens through the west wall of the living room."""
from furn import *
S=Scene('house'); H0=2.75
ENT=(2.0,3.26,0,2.38)                                       # wardrobe opening in the W wall (y range)
WL1=(1.0,2.5,.75,2.25); WL2=(3.3,4.8,.75,2.25); WK=(6.7,8.7,1.05,2.2); WB1=(1.1,2.7,.75,2.2); WB2=(7.0,8.6,.75,2.2); WBA=(4.6,5.4,1.25,2.2)
dLH=(2.3,3.3,0,2.15); dKL=(3.0,4.1,0,2.2); dB1=(1.6,2.5,0,2.1); dBA=(4.55,5.4,0,2.1); dB2=(6.9,7.8,0,2.1); dKH=(6.9,7.8,0,2.15)
def win(x0,x1,z0,z1,y,s,c,name,open_=.55):
    jamb(S,x0,x1,z0,z1,y,s,'h_wall',.34,'h_beam'); casement(S,x0,x1,z0,z1,y+s*.26,[(x0+x1)/2],[(z0+z1)/2+.12],'h_wains'); w=(x1-x0)
    with S.at(0,y-s*.09,0): S.tube([(x0-.2,0,z1+.12),(x1+.2,0,z1+.12)],.012,'brass',10); curtain(S,name+'a',x0-.18,x0+w*.16,0,c,z0=.05 if z0<.9 else z0-.12,z1=z1+.1,open_to='L',seed=int(x0*7)); curtain(S,name+'b',x1-w*.16,x1+.18,0,c,z0=.05 if z0<.9 else z0-.12,z1=z1+.1,open_to='R',seed=int(x0*9)+1)
def beams(x0,x1,y0,y1,n,ax='y'):
    for k in range(n):
        t=(k+.5)/n
        if ax=='y': x=x0+(x1-x0)*t; S.box((x-.07,y0,H0-.16),(x+.07,y1,H0+.01),'h_beam',bev=.006,lm='v',sub=.6)
        else: y=y0+(y1-y0)*t; S.box((x0,y-.07,H0-.16),(x1,y+.07,H0+.01),'h_beam',bev=.006,lm='v',sub=.6)
def pendant(x,y,L=.7,W=26):
    S.tube([(x,y,H0),(x,y,H0-L)],.003,'cable_b',6); S.lathe([(.02,.10),(.03,.08),(.17,-.02),(.172,-.03),(.165,-.028),(.028,.07),(0,.075)],(x,y,H0-L),'enamel',40); S.lathe([(0,.05),(.02,.03),(.032,-.005),(.02,-.035),(0,-.042)],(x,y,H0-L),'bulb',18); S.light('POINT',(x,y,H0-L-.05),W,(1,.72,.45),size=.05)
# ---------------------------------------------------------------- living
shell(S,'living',0,5.6,0,5.2,h=H0,floor='h_parquet',wall='h_paper',ceil='h_wall',hS=[WL1,WL2],hN=[dLH],hW=[ENT],hE=[(3.0,4.1,0,2.2)],skirt='h_wains')
beams(0,5.6,0,5.2,5); win(*WL1,0,-1,'linen_gold','hc1'); win(*WL2,0,-1,'linen_gold','hc2'); S.mark('entry',(0,2.63,0),90,w=1.26,h=2.38)
for a,b in (((-.02,1.93,0),(.03,2.0,2.46)),((-.02,3.26,0),(.03,3.33,2.46)),((-.02,1.93,2.38),(.03,3.33,2.46))): S.box(a,b,'h_beam',bev=.004,lm='v')
# fireplace on the N wall, right part
fx=4.45; S.box((fx-.78,4.78,0),(fx-.42,5.2,1.18),'h_brick',lm='a',bev=.004); S.box((fx+.42,4.78,0),(fx+.78,5.2,1.18),'h_brick',lm='a',bev=.004); S.box((fx-.42,4.78,.80),(fx+.42,5.2,1.18),'h_brick',lm='a',bev=.004); S.box((fx-.50,4.86,1.26),(fx+.50,5.2,H0),'h_brick',lm='a',bev=.004); S.box((fx-.88,4.70,1.18),(fx+.88,5.2,1.26),'h_beam',bev=.008,sub=.2); S.box((fx-.8,4.25,0),(fx+.8,4.78,.035),'h_stone',lm='a',bev=.006); S.col((fx-.8,4.74,0),(fx+.8,5.2,H0)); S.col((fx-.8,4.25,0),(fx+.8,4.8,.035))
for a,b in (((fx-.42,5.12,0),(fx+.42,5.19,.8)),((fx-.421,4.8,0),(fx-.40,5.15,.8)),((fx+.40,4.8,0),(fx+.421,5.15,.8)),((fx-.42,4.8,.0),(fx+.42,5.15,.045))): S.box(a,b,'soot',lm='v',bev=0)
for k,(a,b,c,r) in enumerate(((-.2,-.05,.09,.055),(.16,.04,.09,.05),(-.02,.0,.18,.05))): S.tube([(fx+a-.17,4.97+b,c),(fx+a+.17,4.99-b,c+.02)],r,'log',14)
S.lathe([(0,.03),(.16,.015),(.24,0)],(fx,4.98,.045),'ember',26); S.mark('fire',(fx,4.96,.12),0); S.light('POINT',(fx,4.90,.30),55,(1,.42,.14),size=.12); S.light('POINT',(fx,4.6,.32),12,(1,.45,.16),size=.2)
S.tube([(fx-.36,4.77,.05),(fx-.36,4.77,.10)],.01,'black_metal',8); 
S.model('mantel_clock_01',fx,4.93,1.26,0,1.25,ground=True); S.model('brass_vase_01',fx-.6,4.95,1.26,0,.7,ground=True); S.model('ceramic_vase_01',fx+.62,4.95,1.26,0,.62,ground=True); picture(S,fx,4.86,1.98,0,.72,.54,'art2',frame='brass',crooked=-1.1)
S.model('Sofa_01',2.35,2.55,0,0,1.18,ground=True); S.model('GreenChair_01',4.0,2.35,0,-150+180,1,ground=True) if False else S.model('GreenChair_01',3.55,3.75,0,-52+180,1.0,ground=True); S.model('Rockingchair_01',5.0,3.35,-.1,-140+180,1.0)
rug(S,1.3,.95,4.7,3.25,'rug_red'); S.model('modern_coffee_table_01',2.5,1.35,.014,90,1.0,ground=True) if False else S.model('WoodenTable_01',2.4,1.5,.014,0,.72,ground=True); zt=top(S,'WoodenTable_01'); S.model('tea_set_01',2.45,1.5,zt,12,.8,ground=True,maxt=9000)
S.pick('Oil lamp','vintage_oil_lamp',2.0,1.42,zt,0,.55,mass=.8,ground=True); stack(S,2.95,1.42,zt,2)
S.model('vintage_grandfather_clock_01',.5,4.85,0,20,1.0,ground=True); S.mark('clock',(.5,4.85,1.6)); S.model('wooden_bookshelf_worn',.32,.95,0,90,1.0,ground=True)
for z in (.12,.55,1.0,1.42): books(S,-.5,.42,0,0) if False else None
with S.at(.42,.33,0,90):
    for z in (.135,.60,1.06,1.52): books(S,.08,1.1,.02,z,hmax=.27,fill=.86)
S.model('Television_01',5.2,.55,.55,-40+180,1.0,ground=True); S.model('small_wooden_table_01',5.2,.55,0,-40+180,1.0,ground=True); pendant(2.6,2.4,.62,30)
picture(S,.0,4.05,1.55,90,.42,.56,'art1',frame='brass',crooked=2.2); picture(S,.0,1.45-.0,1.72,90,.34,.26,'art3',frame='h_beam',crooked=-1.5); switch(S,(2.1,5.2,1.15),0,'living','Living room lights')
S.model('wicker_basket_01',3.35,4.75,0,10,1.5,ground=True)
for k in range(3): S.tube([(3.2+.02*k,4.70+.05*k,.10+.05*k),(3.52+.02*k,4.74+.03*k,.11+.05*k)],.04,'log',12)
S.open+=[('living','hall',((2.3,5.27,0),(3.3,5.27,0),(3.3,5.27,2.15),(2.3,5.27,2.15)),None),('living','kitchen',((5.67,3.0,0),(5.67,4.1,0),(5.67,4.1,2.2),(5.67,3.0,2.2)),None)]
for a,b in (((2.3-.02,5.18,0),(2.3+.02,5.37,2.17)),((3.28,5.18,0),(3.32,5.37,2.17)),((2.28,5.18,2.13),(3.32,5.37,2.17)),((5.58,2.98,0),(5.77,3.02,2.22)),((5.58,4.08,0),(5.77,4.12,2.22)),((5.58,2.98,2.18),(5.77,4.12,2.22))): S.box(a,b,'h_beam',bev=.004,lm='v')
# ---------------------------------------------------------------- kitchen
shell(S,'kitchen',5.75,9.6,0,5.2,h=H0,floor='h_tile',wall='h_wall',ceil='h_wall',hS=[WK],hW=[(3.0,4.1,0,2.2)],hN=[dKH],skirt='h_wains'); beams(5.75,9.6,0,5.2,4); win(*WK,0,-1,'linen_gold','hk',.4)
cab(S,'hka',6.0,.60,180-180+0,3.0,.58,.86,0,[('L',.6),('D',.6,3),('L',.6),('R',.6),('D',.6,3)],mat='h_wains',inside='oak',pull='brass') if False else None
with S.at(9.0,.62,0,180): cab(S,'hka',0,0,0,3.0,.58,.86,0,[('L',.6),('D',.6,3),('L',.6),('R',.6),('D',.6,3)],mat='h_wains',inside='oak',pull='brass',label='Cupboard')
S.box((5.96,.01,.86),(7.35,.65,.90),'oak',lm='a',bev=.004); S.box((7.95,.01,.86),(9.04,.65,.90),'oak',lm='a',bev=.004); S.box((7.35,.01,.86),(7.95,.12,.90),'oak',lm='v',bev=.002); S.box((7.35,.58,.86),(7.95,.65,.90),'oak',lm='v',bev=.002); S.col((5.96,.0,.86),(9.04,.65,.90))
for a,b in (((7.35,.12,.70),(7.95,.13,.905)),((7.35,.57,.70),(7.95,.62,.905)),((7.35,.12,.70),(7.38,.6,.905)),((7.92,.12,.70),(7.95,.6,.905)),((7.35,.12,.68),(7.95,.6,.70))): S.box(a,b,'enamel',bev=.004,lm='v')
faucet(S,'house_tap',7.65,.09,.90,180,reach=.2,rise=.26,label='Kitchen tap'); S.mark('sink',(7.65,.35,.70),0,w=.5,h=.4)
S.panel((9.6,0,.9),(0,1,0),(0,0,1),2.0,1.0,'h_tilew',col=False) if False else S.box((5.76,.001,.90),(9.59,.008,1.03),'h_tilew',lm='v',bev=0)
S.model('electric_stove',9.28,1.35,0,-90,1.05,ground=True); S.model('pot_enamel_01',9.3,1.25,.905,30,.9,ground=True); S.model('vintage_electric_kettle',9.32,1.55,.905,100,.9,ground=True); S.model('brass_pan_01',8.5,.3,.90,40,1.1,ground=True)
S.box((8.98,1.0,1.75),(9.6,1.72,1.80),'brass',bev=.004); S.surf(lambda U,V:(9.0+U*.6+V*.18*(U<.5)*0,1.02+V*0+.68*V,1.80+.0*U),4,4,'brass',(1,1)) if False else S.lathe([(.36,0),(.30,.10),(.12,.45),(.12,.97)],(9.29,1.36,1.80),'brass',4)
S.model('painted_wooden_cabinet',9.3,3.0,0,-90,1.15,ground=True); zc=top(S,'painted_wooden_cabinet'); S.model('jug_01',9.3,2.7,zc,0,1.0,ground=True); S.model('russian_food_cans_01',9.32,3.2,zc,-80,1.0,ground=True); S.model('wicker_basket_02',9.3,3.45,zc,0,.8,ground=True)
S.model('dining_table',7.35,3.0,0,90,.92,ground=True); zd=top(S,'dining_table')
for k,(x,y,r) in enumerate(((6.62,2.65,-84),(6.60,3.40,-97),(8.12,2.6,90),(8.10,3.42,80),(7.3,4.45,176))): 
    with S.node(f'hchair_{k}',(x,y,0),t='move',label='Chair',mass=5): S.model('painted_wooden_chair_01',x,y,0,r+180 if k<4 else r-180+0,1.0,ground=True)
S.model('carrot_cake',7.35,2.8,zd,10,.9,ground=True); S.pick('Pear','food_pears_asian_01',7.2,3.3,zd,0,1,mass=.2,ground=True); [plate(S,x,y,zd,.12) for x,y in ((7.05,2.62),(7.68,2.58),(7.66,3.42))]
with S.node('hcup',(7.62,2.95,zd),t='pick',label='Cup of tea',mass=.25,fill='coffee'): mug(S,7.62,2.95,zd,'enamel',rz=70)
pendant(7.35,3.0,.85,30); S.model('wall_clock',9.59,4.3,1.8,-90,1.5); switch(S,(5.75,2.8,1.15),90,'kitchen','Kitchen lights')
S.model('vintage_cabinet_01',6.35,4.6,0,0,.01,ground=True) if False else None; S.model('wooden_ladder',6.15,4.6,0,25,1.0,ground=True); S.model('potted_plant_04',8.85,.22,1.05,0,1.0,ground=True); S.model('potted_plant_02',6.3,.25,.90,0,.8,ground=True)
S.open+=[('kitchen','hall',((6.9,5.27,0),(7.8,5.27,0),(7.8,5.27,2.15),(6.9,5.27,2.15)),None)]
for a,b in (((6.88,5.18,0),(6.92,5.37,2.17)),((7.78,5.18,0),(7.82,5.37,2.17)),((6.88,5.18,2.13),(7.82,5.37,2.17))): S.box(a,b,'h_beam',bev=.004,lm='v')
# ---------------------------------------------------------------- hall
shell(S,'hall',0,9.6,5.35,6.65,h=2.6,floor='h_floor',wall='h_paper2',ceil='h_wall',hS=[dLH,dKH],hN=[dB1,dBA,dB2],hE=[(5.65,6.35,.9,2.1)],skirt='h_wains'); rug(S,1.0,5.62,8.8,6.38,'rug_ochre')
for x in (1.2,4.6,8.3): S.lathe([(.02,0),(.09,-.01),(.10,-.02),(.0,-.022)],(x,6.0,2.6),'brass',30); S.lathe([(.09,-.02),(.13,-.09),(.10,-.17),(0,-.19)],(x,6.0,2.6),'globe',34); S.light('POINT',(x,6.0,2.30),14,(1,.74,.48),size=.1)
S.model('ClassicConsole_01',5.95,6.50,0,0,.62,ground=True) if False else S.model('ClassicConsole_01',3.55,5.52,0,180,.72,ground=True); zcs=top(S,'ClassicConsole_01'); S.model('ornate_mirror_01',3.55,5.36,1.62,180,1.35); S.model('anthurium_botany_01',3.55,5.5,zcs,0,.5,only='_b',ground=True); [picture(S,x,6.65,1.55+.05*(k%2),0,w,h,m,frame='h_beam',crooked=c) for k,(x,w,h,m,c) in enumerate(((.8,.4,.5,'art1',1.2),(3.2,.5,.38,'art2',-2),(3.9,.3,.4,'art3',1.8),(6.2,.44,.56,'art1',-1.1),(8.7,.6,.45,'art2',.9)))]
S.model('vintage_suitcase',8.9,5.62,0,180,.8,only='02',ground=True) if False else S.model('vintage_suitcase',9.0,5.6,0,170,.8,ground=True)
jamb(S,5.65,6.35,.9,2.1,0,1,'h_wall') if False else None
with S.at(9.6,6.0,0,-90): jamb(S,-.35,.35,.9,2.1,0,1,'h_wall',.34,'h_beam'); casement(S,-.35,.35,.9,2.1,.26,[0],[1.5],'h_wains')
door(S,'hb1',1.6,6.725,0,w=.9,h=2.1,mat='h_wains',frame='h_beam',room2='bed1',label='Bedroom door',snd='creak',ang=98); door(S,'hba',4.55,6.725,0,w=.85,h=2.1,mat='h_wains',frame='h_beam',room2='bath',label='Bathroom door',ang=95); door(S,'hb2',6.9,6.725,0,w=.9,h=2.1,mat='h_wains',frame='h_beam',room2='bed2',label='Bedroom door',snd='creak',ang=98)
for r,(a,b,c,d),n in (('bed1',dB1,'hb1'),('bath',dBA,'hba'),('bed2',dB2,'hb2')): S.open.append(('hall',r,((a,6.725,0),(b,6.725,0),(b,6.725,d),(a,6.725,d)),n))
switch(S,(2.1,5.35,1.15),180,'hall','Hall lights')
# ---------------------------------------------------------------- bedroom 1
shell(S,'bed1',0,3.9,6.8,10.6,h=H0,floor='h_floor',wall='h_paper2',ceil='h_wall',hS=[dB1],hN=[WB1],skirt='h_wains'); beams(0,3.9,6.8,10.6,4,'x'); win(*WB1,10.6,1,'linen_gold','hw1')
bed(S,.12,8.75,0,1.5,duvet='quilt',duv='duvet2',pillow2='cush_rust',head='h_beam',dz=.02); S.box((.03,7.95,.2),(.11,9.55,1.2),'h_beam',bev=.02,lm='v'); S.model('ClassicNightstand_01',.32,7.55,0,90,.95,ground=True); zn=top(S,'ClassicNightstand_01','bed1'); tlamp(S,'hl1',.30,7.52,zn,'bed1_lamp',W=13); stack(S,.38,7.66,zn,2) if False else None
S.model('GothicCabinet_01',3.35,9.4,0,-90,.72,ground=True); rug(S,.9,7.4,3.0,9.9,'rug_ochre'); S.model('Ottoman_01',2.6,8.7,.014,90,.9,ground=True); cloth(S,'throw','knit',2.6-.2,8.75,.13,90,sc=.7) if False else None; S.model('painted_wooden_chair_01',3.45,7.6,0,40,1,ground=True); picture(S,.0,8.75,1.75,90,.6,.45,'art2',frame='brass',crooked=1.4)
pendant(2.0,8.7,.55,16); switch(S,(2.7,6.8,1.15),180,'bed1','Bedroom lights')
# ---------------------------------------------------------------- bathroom
shell(S,'bath',4.05,6.0,6.8,10.6,h=H0,floor='h_tile',wall='h_wall',ceil='h_wall',hS=[dBA],hN=[WBA],skirt=None)
for a,b in (((4.05,6.8,0),(4.062,10.6,1.2)),((5.988,6.8,0),(6.0,10.6,1.2)),((4.06,10.588,0),(5.99,10.6,1.2))): S.box(a,b,'h_tilew',lm='a',bev=0)
S.box((4.05,6.8,1.2),(4.075,10.6,1.225),'h_beam',lm='v'); S.box((5.975,6.8,1.2),(6.0,10.6,1.225),'h_beam',lm='v'); jamb(S,*WBA,10.6,1,'h_wall',.34,'h_beam'); casement(S,*WBA,10.86,[5.0],[1.75],'h_wains')
def tubf(U,V):
    pr=[(.02,.16),(.7,.17),(.86,.25),(.96,.45),(1.0,.60),(1.03,.615),(1.03,.625),(.98,.62),(.93,.52),(.84,.32),(.66,.215),(.0,.205)]; i=V*(len(pr)-1); r=np.interp(i,range(len(pr)),[p[0] for p in pr]); z=np.interp(i,range(len(pr)),[p[1] for p in pr]); a=U*2*np.pi; return .37*np.sign(np.cos(a))*np.abs(np.cos(a))**.8*r,.80*np.sign(np.sin(a))*np.abs(np.sin(a))**.8*r,z
with S.at(4.52,9.55,0): S.surf(tubf,64,30,'enamel',(3,1)); [S.tube([(a*.24,b*.55,.2),(a*.29,b*.6,.1),(a*.27,b*.58,.0)],[.03,.025,.035],'brass',10) for a in (-1,1) for b in (-1,1)]; S.col((-.4,-.82,0),(.4,.82,.62)); S.mark('htub',(0,0,.21),0,w=.60,h=1.4); S.surf(lambda U,V:(.345*np.sign(np.cos(U*6.2832))*np.abs(np.cos(U*6.2832))**.8*V,.745*np.sign(np.sin(U*6.2832))*np.abs(np.sin(U*6.2832))**.8*V,.50+0*V),49,2,'water_still',(1,1))
toilet(S,6.0,9.6,-90,'hlid'); S.box((5.56,7.75,.62),(6.0,8.35,.78),'ceramic',bev=.03,lm='v',sub=.12); S.lathe([(.17,.0),(.15,-.03),(.10,-.09),(0,-.10)],(5.77,8.05,.785),'enamel',36); S.lathe([(.06,0),(.05,.3),(.07,.62)],(5.85,8.05,0),'ceramic',30); faucet(S,'hbt',5.95,8.05,.78,-90,reach=.13,rise=.16,label='Tap'); S.col((5.56,7.75,0),(6,8.35,.78)); S.mark('hmirror',(5.985,8.05,1.18),-90,w=.5,h=.7); S.box((5.985,7.79,1.17),(6.0,8.31,1.90),'brass',lm='v'); S.box((5.98,7.80,1.18),(5.986,8.30,1.89),'chrome',lm='v')
cloth(S,'towel','towel_g',4.12,7.6,1.35,0,sc=.9); S.tube([(4.10,7.3,1.36),(4.10,7.9,1.36)],.01,'brass',10); pendant(5.0,8.4,.4,14); rug(S,4.95,9.0,5.5,9.9,'bath_mat'); S.model('shrub_03',5.0,10.72,1.25,0,.6,only='_a') if False else None; switch(S,(5.6,6.8,1.15),180,'bath','Bathroom lights')
# ---------------------------------------------------------------- bedroom 2 (a child's room)
shell(S,'bed2',6.15,9.6,6.8,10.6,h=H0,floor='h_floor',wall='h_wall',ceil='h_wall',hS=[dB2],hN=[WB2],skirt='h_wains'); beams(6.15,9.6,6.8,10.6,4,'x'); win(*WB2,10.6,1,'linen_blue','hw2')
S.model('old_bed_frame',9.05,8.9,0,180,1.0,ground=True,maxt=14000); S.pillow(.86,1.86,.20,'sheet',(9.05,8.9,.44),flat=1,pw=12,wr=.003,n=26); S.pillow(.95,1.45,.10,'duvet_blue',(9.05,8.68,.59),wr=.02,n=36,pw=7,seed=8,flat=.3)
with S.at(9.05,9.62,.66,R3=rotx(-22)): S.pillow(.62,.40,.15,'cush_linen',wr=.016,seed=5,n=26)
S.model('treasure_chest',8.7,7.25,0,180,.85,ground=True,maxt=12000); S.model('drawer_cabinet',6.42,9.55,0,90,.72,ground=True); zz2=top(S,'drawer_cabinet'); S.model('horse_statue_01',6.42,9.4,zz2,60,.8,ground=True); rug(S,6.9,7.7,8.4,9.7,'rug_red'); S.pick('Football','football',7.6,8.2,.014,0,1.0,mass=.4,ground=True); S.pick('Toy duck','rubber_duck_toy',7.9,9.0,.014,30,.35,mass=.1,ground=True); S.model('Ukulele_01',6.32,8.0,.02,0,1,R3=rotz(90)@roty(6)) if False else S.model('boombox',6.5,8.2,0,75,1,ground=True); S.model('dutch_ship_large_01',8.6,10.72,.80,90,.012,maxt=9000,ground=True) if False else None
pendant(7.8,8.6,.55,16); switch(S,(8.0,6.8,1.15),180,'bed2','Bedroom lights'); picture(S,9.6,8.9,1.7,-90,.5,.5,'art3',frame='h_wains',crooked=-1)
BAKE=dict(lm=dict(living=1024,hall=1024),sun=dict(to=(-.50,-.62,.60),E=9,col=(1,.80,.58)),portals=[(*WL1,-.34,-1),(*WL2,-.34,-1),(*WK,-.34,-1),(*WB1,10.94,1),(*WB2,10.94,1),(*WBA,10.94,1)])
