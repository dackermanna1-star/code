"""Sound effects synthesised for the show (all original). 48 kHz mono/stereo wav in derry/sfx."""
import numpy as np, soundfile as sf, os, sys
from scipy.signal import butter, sosfilt, fftconvolve
R='/tmp/claude-0/s/580219458783/scratchpad/derry/sfx'; SR=48000; rng=np.random.RandomState(11)
T=lambda d:np.arange(int(d*SR))/SR
def bp(x,lo,hi,o=2): return sosfilt(butter(o,[lo/(SR/2),min(hi,SR*.49)/(SR/2)],'band',output='sos'),x)
def lp(x,f,o=2): return sosfilt(butter(o,f/(SR/2),'low',output='sos'),x)
def hp(x,f,o=2): return sosfilt(butter(o,f/(SR/2),'high',output='sos'),x)
def S(g): g=list(g); n=min(map(len,g)); return sum(q[:n] for q in g)
nz=lambda d:rng.randn(int(d*SR))
def verb(x,d=1.6,mix=.3,bright=4000,pre=.01):
    h=nz(d)*np.exp(-T(d)*6.9/d); h=lp(h,bright); h/=np.sqrt((h**2).sum()); y=np.concatenate([x,np.zeros(int(d*SR))]); w=fftconvolve(y,h)[:len(y)]; w=np.roll(w,int(pre*SR)); return y*(1-mix)+w*mix
def out(n,x,pk=.8): x=np.asarray(x); x=x/np.abs(x).max()*pk; f=min(400,len(x)//8); x[:f]*=np.linspace(0,1,f)[(slice(None),)+(None,)*(x.ndim-1)]; x[-f:]*=np.linspace(1,0,f)[(slice(None),)+(None,)*(x.ndim-1)]; sf.write(f'{R}/{n}.wav',x,SR,subtype='PCM_16')
def ring(fs,ds,d,am=None): t=T(d); return sum((am[i] if am else 1/(i+1))*np.sin(2*np.pi*f*t+rng.rand()*6)*np.exp(-t/ds[i]) for i,f in enumerate(fs))
hz=lambda m:440*2**((m-69)/12)
MOTIF=[(69,1),(72,1),(74,2),(72,1),(69,1),(67,2),(69,1),(72,1),(76,2),(74,3)]            # the Derry tune: A C D C A G / A C E D
def whistle(notes,beat,oct=12,wob=1.,seed=1,breath=.05):
    r=np.random.RandomState(seed); L=sum(d for _,d in notes)*beat+.5; n=int(L*SR); f=np.zeros(n); a=np.zeros(n); p=0; prev=None
    for m,d in notes:
        k=int(d*beat*SR); F=hz(m+oct)*(1+r.randn()*.004*wob); g=np.full(k,F); 
        if prev: q=int(.055*SR); g[:q]=prev+(F-prev)*(np.linspace(0,1,q)**.7)
        t=np.arange(k)/SR; g*=1+.008*wob*np.sin(2*np.pi*5.4*t)*np.clip((t-.12)/.2,0,1); e=np.clip(t/.035,0,1)*np.clip((k/SR-t)/.05,0,1)*(.85+.15*r.rand()); f[p:p+k]=g; a[p:p+k]=e; p+=k; prev=F
    f[p:]=prev; ph=2*np.pi*np.cumsum(f)/SR; x=(np.sin(ph)+.05*np.sin(2*ph))*a; b=bp(r.randn(n),1200,5000)*a*breath*3; return x+b
def steps(n,gap,kind,seed=1,d=None):
    r=np.random.RandomState(seed); L=n*gap+.5; x=np.zeros(int(L*SR))
    for i in range(n):
        q=int((i*gap+r.rand()*.015)*SR); b=nz(.16)*np.exp(-T(.16)/(.018 if kind=='tile' else .03)); b=bp(b,*{'tile':(300,3200),'concrete':(180,2400),'wood':(120,1300),'gravel':(900,6500),'snow':(700,3800),'wet':(400,5000)}[kind]); th=np.sin(2*np.pi*(95 if kind!='wood' else 140)*T(.16))*np.exp(-T(.16)/.03); y=b*1.6+th*.7*(kind!='gravel'); 
        if i%2: y=y*.8
        k=int(.055*SR); y=np.concatenate([y,np.zeros(k)]); s=np.concatenate([np.zeros(k),bp(nz(.16),500,3500)*np.exp(-T(.16)/.02)*.25]); y=y+s[:len(y)]; x[q:q+len(y)]+=y[:len(x)-q]*(.8+.3*r.rand())
    return x
def bell(d=2.6): t=T(d); trem=(np.sin(2*np.pi*17*t)>-.2); trem=lp(trem.astype(float),200); y=ring([1240,1980,2710,3650,5200],[9]*5,d,[1,.8,.6,.4,.2])*trem; return y*np.clip((d-t)/.4,0,1)
def main(only=None):
    J={}
    J['whistle']=lambda:verb(whistle(MOTIF,.34),1.0,.16); J['whistle_far']=lambda:verb(lp(whistle(MOTIF,.36,seed=2),3200),3.6,.72,2500); J['whistle_soft']=lambda:verb(whistle(MOTIF,.4,seed=3,wob=1.4,breath=.09),.6,.12)
    J['chime']=lambda:verb(lp(S(np.pad(ring([hz(m),hz(m)*2.76,hz(m)*5.4],[.9,.3,.12],1.6,[1,.3,.1]),(int(i*.42*SR),int((3-i)*.42*SR))) for i,m in enumerate((69,72,76,74))),3400),1.4,.25)
    J['schoolbell']=lambda:verb(bell(),1.8,.3)
    J['phone']=lambda:verb(np.concatenate([bell(1.5)*.9,np.zeros(int(1.6*SR)),bell(1.5)*.9]),.7,.14)
    J['lockerslam']=lambda:verb(ring([143,212,287,391,530,742,1180],[.12,.16,.11,.09,.07,.06,.04],.7,[1,.9,.9,.8,.7,.5,.4])+bp(nz(.7),300,5000)*np.exp(-T(.7)/.025)*1.6,1.1,.25)
    J['lockeropen']=lambda:verb(np.concatenate([bp(nz(.06),1500,7000)*np.exp(-T(.06)/.008),ring([420,890,1330],[.05,.04,.03],.12)*.6,np.sin(2*np.pi*np.cumsum(620+140*np.sin(T(.5)*9)+40*lp(nz(.5),30))/SR)*.12*np.hanning(int(.5*SR))]),.8,.2)
    J['combo']=lambda:np.concatenate([np.pad(bp(nz(.02),2200,9000)*np.exp(-T(.02)/.003)*(.6+.4*rng.rand()),(0,int((.035+.03*rng.rand())*SR))) for _ in range(16)])
    J['paper']=lambda:bp(nz(.55),1800,11000)*np.abs(lp(nz(.55),26))**1.2*np.hanning(int(.55*SR))**.5
    J['papers_flutter']=lambda:bp(nz(3.2),1500,8000)*np.abs(lp(nz(3.2),9))*np.hanning(int(3.2*SR))
    J['pencil']=lambda:bp(nz(1.6),2300,7800)*np.abs(lp(nz(1.6),14))*(.4+.6*(np.sin(2*np.pi*6.2*T(1.6))>0))
    J['keys']=lambda:S(np.pad(ring([2900+900*rng.rand(),4300+1500*rng.rand(),6900+900*rng.rand()],[.07,.05,.03],.3),(int(q*SR),int((1.3-q)*SR))) for q in np.sort(rng.rand(22)*1.2))
    J['flash_click']=lambda:np.concatenate([bp(nz(.02),1500,8000)*np.exp(-T(.02)/.003),np.zeros(int(.03*SR)),bp(nz(.03),900,6000)*np.exp(-T(.03)/.005)*.8])
    J['tape_click']=lambda:verb(np.concatenate([ring([190,410,880],[.03,.02,.015],.09)+bp(nz(.09),600,5000)*np.exp(-T(.09)/.01)]),.5,.2)
    J['tape_run']=lambda:hp(nz(9),2500)*.05+bp(nz(9),90,240)*.12*(1+.4*np.sin(2*np.pi*3.1*T(9)))+.02*np.sin(2*np.pi*120*T(9))
    J['ice_crack']=lambda:verb(S(np.pad(np.sin(2*np.pi*np.cumsum(np.linspace(1500,180,int(.35*SR))**1.0)/SR)*np.exp(-T(.35)/(.03+.05*rng.rand()))*(.4+.6*rng.rand())+bp(nz(.35),800,9000)*np.exp(-T(.35)/.012),(int(q*SR),int((1.4-q)*SR))) for q in (0,.07,.19,.42,.5,.95,1.2)),2.4,.4)
    J['ice_break']=lambda:verb(np.pad(bp(nz(1.2),200,7000)*np.exp(-T(1.2)/.09)*2+ring([88,131,210],[.3,.2,.1],1.2),(0,0))+np.pad(lp(nz(1.0),900)*np.hanning(int(1.0*SR))*1.4,(int(.2*SR),0)),1.8,.3)
    J['underwater']=lambda:S([lp(nz(16),190)*2.2+lp(nz(16),60)*3,S(np.pad(np.sin(2*np.pi*np.cumsum(np.linspace(260,620,int(.09*SR)))/SR)*np.hanning(int(.09*SR))*.12,(int(q*SR),int((16-.09-q)*SR)+1))[:16*SR] for q in rng.rand(38)*15.5)])
    J['hum']=lambda:(lambda t:.5*np.sin(2*np.pi*120*t)+.25*np.sin(2*np.pi*240*t)+.12*np.sin(2*np.pi*600*t)*(1+.4*lp(nz(12),5)*8)+.03*bp(nz(12),2000,8000))(T(12))
    J['room']=lambda:lp(nz(14),420)*1.+lp(nz(14),90)*2
    J['warehouse']=lambda:(lambda t:verb(lp(nz(20),120)*2.6+.25*np.sin(2*np.pi*41.2*t)*(1+.4*np.sin(2*np.pi*.07*t))+.16*np.sin(2*np.pi*61.7*t+np.sin(2*np.pi*.11*t)*2)+.05*bp(nz(20),300,900),3,.4)[:20*SR])(T(20))
    J['drone_low']=lambda:(lambda t:verb(sum(a*np.sin(2*np.pi*f*t*(1+.0006*k)+1.3*np.sin(2*np.pi*(.05+.02*k)*t)) for k,(f,a) in enumerate(((55,1),(55.4,1),(82.4,.5),(110.3,.35),(116.5,.3),(164.8,.12)))) *(np.clip(t/5,0,1)*np.clip((22-t)/5,0,1)),3,.4))(T(22))
    J['strings_hi']=lambda:(lambda t:verb(sum(np.sign(np.sin(2*np.pi*f*t+2.*np.sin(2*np.pi*5.3*t+k)))*.0+sum(np.sin(2*np.pi*f*h*t+(1.1*np.sin(2*np.pi*5.1*t+k)))/h**1.4 for h in range(1,7)) for k,f in enumerate((880,932.3,1396.9)))*np.clip(t/7,0,1)**1.6*np.clip((12-t)/1.,0,1)+.0,2.6,.45,6000))(T(12))
    J['swell']=lambda:(lambda t:verb((lp(nz(5),700)*1.5+sum(np.sin(2*np.pi*f*t) for f in (65.4,69.3,98))*.6)*(t/5)**3,2.8,.4))(T(5))
    J['boom']=lambda:verb(np.sin(2*np.pi*np.cumsum(28+52*np.exp(-T(2.6)/.09))/SR)*np.exp(-T(2.6)/.6)*1.5+lp(nz(2.6),300)*np.exp(-T(2.6)/.06),3,.35,1200)
    J['heart']=lambda:S(np.pad(np.sin(2*np.pi*np.cumsum(38+40*np.exp(-T(.3)/.03))/SR)*np.exp(-T(.3)/.07)*a,(int(q*SR),int((9-q)*SR))) for k in range(9) for q,a in ((k*1.,1),(k*1.+.27,.65)))
    J['steps_tile']=lambda:verb(steps(12,.5,'tile'),1.4,.3); J['steps_concrete']=lambda:verb(steps(14,.62,'concrete',2),3.4,.45,2600); J['steps_slow']=lambda:verb(steps(14,.86,'concrete',5),3.6,.5,2400); J['steps_run']=lambda:verb(steps(26,.27,'concrete',3),2.6,.35); J['steps_gravel']=lambda:steps(10,.5,'gravel'); J['steps_wood']=lambda:verb(steps(7,.52,'wood'),.5,.12); J['steps_snow']=lambda:steps(8,.45,'snow',7); J['steps_wet']=lambda:steps(12,.42,'wet',8)
    J['brush']=lambda:np.concatenate([bp(nz(.5),900,6000)*np.hanning(int(.5*SR))*(.7+.3*(i%2)) for i in range(4)])
    J['fork']=lambda:verb(ring([2350,3900,5480,7100],[.22,.16,.1,.05],.6),.5,.1); J['plate']=lambda:verb(ring([1130,2240,3510,4870],[.14,.1,.07,.05],.5)+bp(nz(.5),400,3000)*np.exp(-T(.5)/.02),.5,.1)
    J['pot']=lambda:S([lp(nz(12),800)*.25,S(np.pad(np.sin(2*np.pi*np.cumsum(np.linspace(150+200*r1,330+300*r1,int(.05*SR)))/SR)*np.hanning(int(.05*SR))*.3,(int(q*SR),int((12-.05-q)*SR)+1))[:12*SR] for q,r1 in zip(rng.rand(120)*11.8,rng.rand(120)))])
    J['switch']=lambda:np.concatenate([bp(nz(.015),1000,6000)*np.exp(-T(.015)/.002),np.zeros(1000),ring([310,720],[.02,.012],.06)*.6]); J['lamp_buzz']=lambda:(lambda t:(np.sign(np.sin(2*np.pi*60*t))*.2+.5*np.sin(2*np.pi*120*t))*(rng.rand(len(t))*.2+.8)*(lp((rng.rand(len(t))>.5).astype(float),18)>.5))(T(1.2))
    J['wind']=lambda:(lambda t:bp(nz(16),180,900)*(.5+.5*lp(nz(16),.35)*60)+bp(nz(16),700,1400)*.25*(1+np.sin(2*np.pi*.13*t)))(T(16)); J['rain_car']=lambda:lp(nz(14),1400)*.5+bp(nz(14),1800,6000)*.25*np.abs(lp(nz(14),70))*9; J['rain_out']=lambda:hp(nz(14),900)*.35+bp(nz(14),300,2500)*.5
    J['car_in']=lambda:lp(nz(14),130)*3+(lambda t:.18*np.sin(2*np.pi*44*t+np.sin(2*np.pi*.4*t))+.1*np.sin(2*np.pi*88*t))(T(14)); J['wiper']=lambda:np.concatenate([bp(nz(.55),500,2600)*np.hanning(int(.55*SR)),np.zeros(int(.12*SR)),bp(nz(.55),400,2100)*np.hanning(int(.55*SR))*.8,np.zeros(int(.35*SR))])
    J['cereal']=lambda:np.concatenate([ring([1450,2900],[.1,.05],.25)+0*T(.25),lp(nz(.7),2600)*np.exp(-T(.7)/.15)*.9+bp(nz(.7),2500,9000)*np.abs(lp(nz(.7),40))*6*np.exp(-T(.7)/.25)]); J['crunch']=lambda:np.concatenate([bp(nz(.05),1200,8000)*np.exp(-T(.05)/.012)*(.5+rng.rand()) for _ in range(5)]); J['bus_hit']=lambda:verb(np.sin(2*np.pi*np.cumsum(40+90*np.exp(-T(.8)/.05))/SR)*np.exp(-T(.8)/.15)*1.6+bp(nz(.8),200,3500)*np.exp(-T(.8)/.05),1.2,.2)
    J['whine']=lambda:np.sin(2*np.pi*np.cumsum(900+260*np.sin(np.pi*T(.7)/.7))/SR)*np.hanning(int(.7*SR))*.6+np.sin(4*np.pi*np.cumsum(900+260*np.sin(np.pi*T(.7)/.7))/SR)*np.hanning(int(.7*SR))*.3; J['bandaid']=lambda:bp(nz(.35),1500,9000)*np.abs(lp(nz(.35),90))*np.hanning(int(.35*SR)); J['tick']=lambda:S(np.pad(bp(nz(.03),1800,7000)*np.exp(-T(.03)/.004)*(1 if i%2 else .7),(int(i*SR),int((10-i)*SR))) for i in range(10)); J['phone_drop']=lambda:verb(S(np.pad(ring([620,1480,2600],[.02,.015,.01],.12)+bp(nz(.12),900,6000)*np.exp(-T(.12)/.01),(int(q*SR),int((.8-q)*SR)))*a for q,a in ((0,1),(.19,.6),(.31,.35),(.38,.2))),2.6,.35)
    J['line_noise']=lambda:bp(nz(7),350,3000)*.12+.02*np.sin(2*np.pi*60*T(7)); J['breath']=lambda:np.concatenate([bp(nz(1.0),500,4200)*np.hanning(int(1.0*SR))*.8,np.zeros(int(.25*SR)),bp(nz(1.2),350,2600)*np.hanning(int(1.2*SR))])
    os.makedirs(R,exist_ok=True); k=0
    for n,f in J.items():
        if only and n not in only: continue
        out(n,f()); k+=1
    print(k,'sounds')
if __name__=='__main__': main(set(sys.argv[1:]))
