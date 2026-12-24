"""A dining room seen from its own ceiling. Everything is built upright and the finished room is turned over: the player walks on the plaster, the parquet hangs above."""
from furn import *
S=Scene('inverted'); W0,D0,H0=7.0,5.6,3.1; FLIP=rotx(180)
S.room('inv',box=(0,W0,0,D0,0,H0)); DOOR=(3.05,3.95,0,2.3)          # opening in the S wall, measured in the player's (final) frame
S.M=[(FLIP,np.array([0,D0,H0]))]                                       # author (x,y,z) -> final (x, D0-y, H0-z)
WIN1=(.9,2.5,.55,2.55); WIN2=(4.5,6.1,.55,2.55)
X,Y,Z=np.eye(3)
S.panel((0,0,0),X,Y,W0,D0,'h_parquet'); S.panel((0,D0,H0),X,-Y,W0,D0,'ceiling')
S.panel((W0,0,0),-X,Z,W0,H0,'i_wall',holes=[(W0-b,W0-a,c,d) for a,b,c,d in (WIN1,WIN2)]); S.panel((0,D0,0),X,Z,W0,H0,'i_wall',holes=[(DOOR[0],DOOR[1],H0-DOOR[3],H0)]); S.panel((0,0,0),Y,Z,D0,H0,'i_wall'); S.panel((W0,D0,0),-Y,Z,D0,H0,'i_wall')
crown(S,0,W0,0,D0,H0,s=.12); 
for a,b in (((0,0,0),(W0,.014,.14)),((0,D0-.014,0),(W0,D0,.14)),((0,.014,0),(.014,D0-.014,.14)),((W0-.014,.014,0),(W0,D0-.014,.14))): S.box(a,b,'trim',bev=.003)
for (a,b,c,d),n in ((WIN1,'iw1'),(WIN2,'iw2')):
    jamb(S,a,b,c,d,0,-1,'trim',.3); casement(S,a,b,c,d,-.2,[(a+b)/2],[(c+d)/2],'trim')
    for q0,q1 in (((a-.09,0,c-.02),(a,.02,d+.09)),((b,0,c-.02),(b+.09,.02,d+.09)),((a,0,d),(b,.02,d+.09)),((a-.12,0,c-.05),(b+.12,.05,c-.02))): S.box(q0,q1,'trim',bev=.003,lm='v')
    curtain(S,n+'a',a-.22,a+.10,.10,'linen_blue',z0=.02,z1=d+.24,ia=False,seed=int(a*10),folds=4,amp=.04); curtain(S,n+'b',b-.10,b+.22,.10,'linen_blue',z0=.02,z1=d+.24,ia=False,seed=int(b*10),folds=4,amp=.04); S.tube([(a-.3,.10,d+.26),(b+.3,.10,d+.26)],.013,'brass',12)
# door casing in the final frame hangs from the parquet side down to the plaster
a,b=DOOR[0],DOOR[1]; zt=H0-DOOR[3]
for q0,q1 in (((a-.07,D0-.016,zt-.07),(a,D0,H0)),((b,D0-.016,zt-.07),(b+.07,D0,H0)),((a,D0-.016,zt-.07),(b,D0,zt)),((a-.01,D0,zt),(a+.01,D0+.16,H0)),((b-.01,D0,zt),(b+.01,D0+.16,H0)),((a,D0,zt-.01),(b,D0+.16,zt+.01)),((a,D0,H0),(b,D0+.16,H0+.01))): S.box(q0,q1,'trim',bev=.002,lm='v')
# table under the chandelier
rug(S,1.7,1.35,5.3,4.05,'rug_ochre'); cx,cy=3.5,2.7
S.poly(S.rrect(cx-1.15,cy-.5,cx+1.15,cy+.5,.06),.72,.758,'walnut',bev=.006); [S.tube([(cx+a*1.0,cy+b*.36,.72),(cx+a*1.05,cy+b*.41,.016)],[.034,.02],'walnut_v',14) for a in (-1,1) for b in (-1,1)]; S.box((cx-1.0,cy-.36,.65),(cx+1.0,cy+.36,.72),'walnut_v',lm='v')
for k,(x,y,r) in enumerate(((cx-.62,cy-.72,180+4),(cx+.05,cy-.75,180-3),(cx+.68,cy-.70,186),(cx-.62,cy+.74,3),(cx+.04,cy+.70,-6),(cx+.66,cy+.80,9))): S.model('dining_chair_02',x,y,.014,r+0,1.0,ground=True,maxt=4500)
for x,y in ((cx-.62,cy-.3),(cx+.05,cy-.3),(cx+.68,cy-.3),(cx-.62,cy+.3),(cx+.04,cy+.3),(cx+.66,cy+.3)):
    plate(S,x,y,.758,.135); plate(S,x,y,.766,.095,'ceramic_g'); glass(S,x+.17,y+(.12 if y<cy else -.12),.758,'wine',.03)
    sg=1 if y<cy else -1; [S.box((x+q-.004,y-.09,.758),(x+q+.004,y+.09,.761),'steel',bev=.001) for q in (-.17,.155)]
S.model('brass_candleholders',cx,cy,.758,0,1.0,only='holder_01'); S.model('ceramic_vase_03',cx-.95,cy,.758,0,.9,ground=True); bowl(S,cx+.36,cy,.758,.13,.08,'ceramic_g'); [S.model('food_apple_01',cx+.36+.05*math.cos(q),cy+.05*math.sin(q),.80,q*40,1) for q in (0,2.1,4.2)]
# chandelier : hangs from the author ceiling, so it grows out of the player's floor
rosette(S,cx,cy,H0,.42); S.model('Chandelier_01',cx,cy,H0-.02,0,1.35,maxt=22000); S.light('POINT',(cx,cy,H0-.62),70,(1,.74,.47),size=.25); S.col((cx-.42,cy-.42,H0-1.05),(cx+.42,cy+.42,H0)); S.mark('chandelier',(cx,cy,H0-.7))
# around the walls
S.model('modern_wooden_cabinet',W0-.30,2.8,0,-90,.95,ground=True); zc=top(S,'modern_wooden_cabinet'); tlamp(S,'ilamp',W0-.30,1.95,zc,'inv_lamp',W=16); S.model('marble_bust_01',W0-.32,3.65,zc,-80,.8,ground=True); stack(S,W0-.3,2.75,zc,4); picture(S,W0,2.8,1.75,-90,1.0,.7,'art3',crooked=1.2)
S.model('modern_arm_chair_01',.75,4.6,0,140-180+90,.95,ground=True); S.model('pachira_aquatica_01',.55,.7,.30,0,.95,only=['bark_a','leaves_a'],ground=True,maxt=15000); planter(S,.55,.7,.2,.38); S.model('side_table_01',.45,3.75,0,90,.85,ground=True); zz=top(S,'side_table_01'); stack(S,.45,3.75,zz,2)
S.model('modern_arm_chair_01',6.3,.85,0,-150,.95,ground=True); picture(S,0,2.6,1.7,90,.7,.9,'art1',crooked=-1.6); switch(S,(2.8,D0,1.15),0,'inv','Lights')
with S.at(0,0,0): S.model('mantel_clock_01',W0-.33,3.2,zc,-90,1.0,ground=True)
S.mark('door',((a+b)/2,D0,H0),0,w=.9,h=2.3); S.mark('centre',(cx,cy,0))
BAKE=dict(lm=dict(inv=1536),sun=dict(to=(-.42,-.66,-.62),E=9,col=(1,.80,.58)),upside=1)
