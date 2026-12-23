from kit import *
import lib,s_g
T0,T1=18.5,20.
BEAMS=[(-30,120,-.35,.9,0.),(-8,150,.25,-1.1,1.7),(24,130,.45,.8,3.1),(48,160,-.2,-.7,4.4),(4,110,.0,1.3,5.6)]
def beam_dir(k,t): x,y,a,s,p=BEAMS[k]; w=a+.42*math.sin(s*(t-18.5)*1.5+p); v=Vector((math.sin(w),-.18+.1*math.sin(p+t),math.cos(w))).normalized(); return v
def cam(t):
    u=prog(t,18.5,20); return dict(pos=(lerp(1.2,-.6,u),lerp(-17.2,-16.0,u),lerp(1.8,1.55,u)),tgt=(lerp(4.4,3.6,u),10,lerp(5.8,7.0,u)),lens=24,fstop=8,focus=26)
def build(f0,f1):
    set_fog(D=.0075,k=.045,amb=(.030,.040,.062),sun=(.055,.070,.10),g=3,sundir=(0,1,.1),base=0); sky('kloppenheim_07_puresky',.10,3,sun_az=10,tint=(.7,.85,1.25),sat=.35,fogk=.8); sun(28,32,.55,(.62,.76,1),1.2)
    s_g.street(f0,f1); s_g.facade_rows(f0,f1,[emis('off',(0,0,0),0)],dark=True); a=list(asset('street_lamp_01').values())[0]
    for x,y in s_g.LAMPS: inst(a,(x,y,.12),(0,0,0),1.12)
    m=pbr('concrete_wall_008',.3,tint=(.80,.84,.92),sat=.4,bump=1.); D,_=digits('1945','saira-stencil-one-400',5.3,1.3,.04,m,gap=.05)
    for i,(o,x) in enumerate(D): link(o); o.location=(x+9.6,11,0)
    k=area((-9,2,13),(7,11,3),(1,1),1,(.75,.86,1)); bakeval(k.data,f0,f1,lambda t:1500+5200*math.exp(-((t-18.98)/.16)**2)+5200*math.exp(-((t-19.62)/.16)**2),'energy',k.data)
