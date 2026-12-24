"""What the cupboard in the kitchen really holds. One six metre module of brick passage (repeated by the runtime) plus the cupboard mouth and the far door."""
from furn import *
S=Scene('tunnel'); W=1.5; H0=2.25; L=6.0
def f(U,V):  # arched brick section, normal inwards; V along +y, U across
    pr=[(-W/2,0)]+[(-W/2,1.45*k/5) for k in range(1,6)]+[(-W/2*math.cos(a),1.45+.80*math.sin(a)) for a in np.linspace(0,math.pi,17)[1:-1]]+[(W/2,1.45*(5-k)/5) for k in range(0,6)]; return pr
pr=f(0,0); n=len(pr); s=np.r_[0,np.cumsum([math.dist(pr[i],pr[i+1]) for i in range(n-1)])]
def arch(y0,y1,seg,mat='t_brick',wob=.006):
    P=lambda U,V:(np.interp(U*(n-1),range(n),[p[0] for p in pr])+wob*np.sin(V*31+U*17)*(V>0)*(V<1),y0+V*(y1-y0),np.interp(U*(n-1),range(n),[p[1] for p in pr])+wob*np.sin(V*23+U*9)*(V>0)*(V<1)); S.surf(P,n,seg,mat,(s[-1],y1-y0),flip=True,uvo=(0,0))
S.room('mouth',box=(-W/2,W/2,0,2.0,0,H0))
# cupboard carcass that forgot to stop
S.box((-.40,.02,0),(-.375,1.0,2.38),'walnut',lm='v'); S.box((.375,.02,0),(.40,1.0,2.38),'walnut',lm='v'); S.box((-.40,.02,2.33),(.40,1.0,2.36),'walnut',lm='v'); S.box((-.40,.02,-.02),(.40,1.02,0),'walnut',lm='v'); S.col((-.42,0,0),(-.375,1.0,2.4)); S.col((.375,0,0),(.42,1.0,2.4))
for z in (1.52,1.86): 
    for sg in (-1,1): S.box((sg*.375,.06,z),(sg*.26,.9,z+.018),'walnut',lm='v')
for z,sg in ((1.878,-1),(1.878,1),(1.538,1)):
    for k in range(4): S.lathe([(0,0),(.036,0),(.038,.005),(.038,.10),(.032,.12),(0,.125)],(sg*.318,.16+k*.18,z),['labels','ceramic_g','amber_glass','glassware'][k%4] if k%4!=0 else 'ceramic',22)
S.box((-W/2-.1,.98,0),(-.40,1.06,H0+.2),'t_brick',lm='v'); S.box((.40,.98,0),(W/2+.1,1.06,H0+.2),'t_brick',lm='v'); S.box((-.40,.98,2.33),(.40,1.06,H0+.3),'t_brick',lm='v')
arch(1.06,2.0,3); S.panel((-W/2,1.02,0),(1,0,0),(0,1,0),W,.98,'t_floor'); S.mark('mouth',(0,0,0),0,w=.75,h=2.3); S.col((-W/2-.1,0,-.1),(W/2+.1,2.0,0)); S.light('POINT',(0,1.7,2.05),5,(1,.66,.36),size=.04)
S.room('tun',box=(-W/2,W/2,2.0,2.0+L,0,H0)); arch(2.0,2.0+L,14); S.panel((-W/2,2.0,0),(1,0,0),(0,1,0),W,L,'t_floor'); S.col((-W/2-.1,2,-.1),(W/2+.1,2+L,0))
yl=2+L/2; S.lathe([(.035,0),(.045,-.01),(.045,-.03),(.03,-.04)],(0,yl,H0),'black_metal',20); S.lathe([(0,-.04),(.028,-.055),(.034,-.09),(.022,-.125),(0,-.13)],(0,yl,H0),'bulb',18); [S.tube([(.03*math.cos(a),yl+.03*math.sin(a),H0-.04),(.048*math.cos(a),yl+.048*math.sin(a),H0-.09),(.03*math.cos(a),yl+.03*math.sin(a),H0-.14),(0,yl,H0-.15)],.0022,'black_metal',5,smooth=3) for a in np.arange(5)*2*math.pi/5]; S.light('POINT',(0,yl,H0-.20),17,(1,.66,.36),size=.04)
S.tube([(.10,2.0,2.235),(.12,3.4,2.23),(.09,yl,2.235),(.11,6.6,2.23),(.10,2+L,2.235)],.009,'cable_b',7,smooth=4); S.tube([(-.60,2.0,1.78),(-.60,2+L,1.78)],.028,'bronze',12); [S.box((-.66,y-.012,1.745),(-.60,y+.012,1.81),'black_metal',lm='v') for y in (2.8,4.8,6.8)]
S.mark('puddle_t',(.28,4.1,.002),0,r=.45); S.model('rock_09',-.6,3.3,0,20,1.2,ground=True) if False else None
S.room('tend',box=(-W/2,W/2,0,2.4,0,H0)); 
with S.at(20,0,0):   # far end, authored aside and placed by the runtime
    arch(0,2.2,5); S.panel((-W/2,0,0),(1,0,0),(0,1,0),W,2.2,'t_floor'); S.col((-W/2-.1,0,-.1),(W/2+.1,2.3,0)); S.panel((-W/2,2.2,0),(1,0,0),(0,0,1),W,H0+.1,'t_brick',holes=[(W/2-.45,W/2+.45,0,2.05)]); door(S,'tunnel_exit',-.45,2.275,0,w=.9,h=2.05,mat='t_wood',frame='h_beam',label='Door',snd='creak',ang=95,swing=1,portal='exit'); S.light('POINT',(0,1.2,2.0),9,(1,.72,.45),size=.04); S.lathe([(0,-.04),(.028,-.055),(.034,-.09),(.022,-.125),(0,-.13)],(0,1.2,H0),'bulb',18); S.mark('exit',(0,2.275,0),0,w=.9,h=2.05); S.model('small_plastic_torch',.5,1.6,0,40,1,ground=True)
S.rooms['tend']['box']=(20-W/2,20+W/2,0,2.3,0,H0)
S.open+=[('mouth','tun',((-W/2,2,0),(W/2,2,0),(W/2,2,H0),(-W/2,2,H0)),None)]
BAKE=dict(lm=dict(mouth=256,tun=256,tend=256),nosky=1)
