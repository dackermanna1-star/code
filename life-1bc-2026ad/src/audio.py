"""Original 30-second score and foley, written for the cut. 120 BPM, 1 beat = 0.5 s, 60 beats.
Orchestral parts: a small MIDI score rendered with the FluidR3 GM soundfont. Everything else is synthesised here in numpy."""
import numpy as np, struct, subprocess, os, sys
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
HERE=os.path.dirname(os.path.abspath(__file__)); TMP=os.path.join(HERE,'..','aud'); os.makedirs(TMP,exist_ok=True)
SR=48000; DUR=30.; N=int(SR*DUR); BT=.5; rng=np.random.default_rng(11); SF='/usr/share/sounds/sf2/FluidR3_GM.sf2'
T=lambda d:np.arange(int(d*SR))/SR
hz=lambda m:440*2**((m-69)/12)
def flt(x,k,c,o=2): return sosfilt(butter(o,c,k,fs=SR,output='sos'),x)
bp=lambda x,a,b,o=2:flt(x,'band',[a,b],o); lp=lambda x,c,o=2:flt(x,'low',c,o); hp=lambda x,c,o=2:flt(x,'high',c,o)
noise=lambda d:rng.standard_normal(int(d*SR))
def sweep(x,c0,c1,kind='low',blocks=64,q=2):
    n=len(x); h=n//blocks+1; w=np.hanning(2*h); pad=np.concatenate([np.zeros(h),x,np.zeros(2*h)]); o=np.zeros(len(pad))
    for i in range(blocks+1):
        s=pad[i*h:i*h+2*h]
        if len(s)<2*h: break
        c=c0*(c1/c0)**(i/blocks); o[i*h:i*h+2*h]+=(sosfilt(butter(q,min(c,20000),kind,fs=SR,output='sos'),s) if kind!='band' else sosfilt(butter(q,[c*.7,min(c*1.45,21000)],'band',fs=SR,output='sos'),s))*w
    return o[h:h+n]
class Bus:
    def __init__(s): s.b=np.zeros((N+SR*6,2))
    def add(s,x,t,g=1.,pan=0.):
        """t in seconds"""
        i=int(round(t*SR))
        if i<0: x=x[-i:]; i=0
        n=min(len(x),len(s.b)-i)
        if n<=0: return
        if x.ndim==1: a=(pan+1)*np.pi/4; x=np.stack([x*np.cos(a),x*np.sin(a)],1)*1.2
        s.b[i:i+n]+=x[:n]*g
# ---------------- score
class Score:
    def __init__(s): s.ev=[]; s.ch={}; s.prog={}
    def c(s,p):
        if p not in s.ch: k=len(s.ch); k+=k>=9; s.ch[p]=k
        return s.ch[p]
    def n(s,p,b,note,d,v=90,pan=None):
        ch=9 if p=='drum' else s.c(p)
        for q in ([note] if np.isscalar(note) else note): s.ev+=[(b,1,ch,int(q),int(v)),(b+d,0,ch,int(q),0)]
    def exp(s,p,pts):
        """expression ride: [(beat,0..127)...] linear"""
        ch=s.c(p); b=np.arange(pts[0][0],pts[-1][0]+.01,.125); v=np.interp(b,*zip(*pts)); s.ev+=[(x,2,ch,11,int(y)) for x,y in zip(b,v)]
    def render(s,name,gain=.6):
        q=480; ev=sorted(s.ev,key=lambda e:(e[0],e[1]!=2,e[1])); d=bytearray(); last=0
        def vl(n):
            o=[n&127]; n>>=7
            while n: o.append(n&127|128); n>>=7
            return bytes(o[::-1])
        d+=vl(0)+b'\xff\x51\x03'+(500000).to_bytes(3,'big')
        for p,ch in s.ch.items(): d+=vl(0)+bytes([0xC0|ch,p])
        for b,k,ch,a,v in ev:
            t=max(0,int(round(b*q))); d+=vl(t-last)+(bytes([0x90|ch,a,v]) if k==1 else bytes([0x80|ch,a,0]) if k==0 else bytes([0xB0|ch,a,max(0,min(127,v))])); last=t
        d+=vl(0)+b'\xff\x2f\x00'; p=f'{TMP}/{name}'; open(p+'.mid','wb').write(b'MThd'+struct.pack('>IHHH',6,0,1,q)+b'MTrk'+struct.pack('>I',len(d))+bytes(d))
        subprocess.run(['fluidsynth','-ni','-q','-R','0','-C','0','-g',str(gain),'-r',str(SR),'-F',p+'.wav',SF,p+'.mid'],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); x=wavfile.read(p+'.wav')[1].astype(float)/32768; o=np.zeros((N+SR*6,2)); n=min(len(o),len(x)); o[:n]=x[:n]; return o
FL,HP,ST,TR,PZ,HN,TB,TU,TP,MT,TI,CH,BE,CE,PN,CB,VC,VN,AB,CL,GL,TK=73,46,48,44,45,60,57,58,56,59,47,52,14,8,0,43,42,40,32,71,9,116
D3,D4=50,62
def score():
    A,B,C_=Score(),Score(),Score()     # strings+choir / brass+wind / struck
    # --- dawn, 1 BC (0-12)
    for i,(b,n) in enumerate(((.5,69),(1,74),(1.5,76),(2,78))): B.n(FL,b,n,.6 if i<3 else 1.9,72+4*i)
    B.n(FL,3.5,76,.5,70); 
    for i,n in enumerate((50,57,62,66,69,74,76,78)): C_.n(HP,0+i*.25,n,2.5,60+3*i)
    A.exp(ST,[(0,20),(3,60),(4,100),(8,96),(11.5,127),(12,120)]); A.n(ST,0,[50,57,62,66],4,64); A.n(ST,4,[43,55,62,67,71,74],2,100); A.n(ST,6,[45,57,61,69,73,76],2,102); A.n(ST,8,[47,59,62,66,74,78],2,104); A.n(ST,10,[43,55,62,67,74,79],1,108); A.n(ST,11,[45,57,64,69,73,81],1,114)
    B.n(HN,4,[62,67],1,102); B.n(HN,5,[66,69],.5,100); B.n(HN,5.5,[67,71],.5,100); B.n(HN,6,[69,73],2,108)
    for i in range(16): C_.n(HP,8+i*.25,[59,62,66,71,74,78,83,78][i%8] if i<8 else [55,62,67,71,74,79,83,86][i%8],.6,70+2*i)
    C_.n(TI,9.6,38,.2,120); C_.n(TI,9.8,38,.2,120); C_.n(TI,10,43,1,127); [C_.n(TI,11+k*.125,45,.12,66+7*k) for k in range(8)]
    # --- 1066 (12-17)
    for k in range(20):
        b=12+k*.25; r=38 if b<14 else 34 if b<16 else 36; A.n(CB,b,r+12*(k%4==3),.18,112); A.n(VC,b,r+12+(7 if k%4==2 else 0),.18,108)
    for b in (12,12.75,13,13.25,13.5,13.75,14,14.75,15,15.5,15.75,16,16.25,16.5,16.75): C_.n(TK,b,48 if b%1 else 43,.4,120 if b%1==0 else 100); C_.n(TI,b,38 if b<14 else 46 if b<16 else 48,.3,108)
    B.n(HN,12,[50,57,62],1.4,122); B.n(TB,12,[38,45,50],1.4,122); B.n(HN,13.5,[57,64],.45,112); B.n(HN,14,[58,65],1.4,122); B.n(TB,14,[34,46,53],1.4,120); B.n(HN,15.5,[60,64],.45,114); B.n(HN,16,[60,67],.9,124); B.n(TB,16,[36,48,55],.9,122); B.n(TU,12,38,1.8,120); B.n(TU,14,34,1.8,120); B.n(TU,16,36,.9,120)
    A.n(ST,12,[62,69,74],1.9,96); A.n(ST,14,[62,65,70,74],1.9,100); A.n(ST,16,[60,67,72,76],1,112)
    # --- 1348 (17-21)
    A.exp(CH,[(17,60),(18.5,110),(20.5,84),(21,70),(21.2,100),(25,127),(27,120)]); A.n(CH,17,[38,50,57],2,104); A.n(CH,19,[37,49,56,61],1.7,104); A.exp(TR,[(17,40),(19,80),(20.9,30)]); A.n(TR,17,[74,75],3.6,58)
    # --- 1492 (21-27)
    A.exp(ST,[(12,110),(17,112),(20.9,30),(21,70),(23,118),(25,127),(27,122),(31.9,127),(37,112)]) ; A.n(ST,21,[46,58,62,65,70,74],2,102); A.n(ST,23,[48,60,64,67,72,76],2,108); A.n(ST,25,[50,57,62,66,74,78,81],2,118); A.n(CH,21,[58,62,65,70],2,86); A.n(CH,23,[60,64,67,72],2,92); A.n(CH,25,[62,66,69,74],2,104)
    for b,n,d in ((21,65,.5),(21.5,70,.5),(22,72,.5),(22.5,74,.5),(23,76,1),(24,72,.5),(24.5,76,.5),(25,78,1.2),(26.25,81,.75)): B.n(HN,b,[n-12,n],d*1.05,116); B.n(TP,b,n,d,84)
    for i in range(24): C_.n(HP,21+i*.25,([46,53,58,62,65,70,74,77] if i<8 else [48,55,60,64,67,72,76,79] if i<16 else [50,57,62,66,69,74,78,81])[i%8],.6,86)
    B.n(TU,21,34,1.9,104); B.n(TU,23,36,1.9,108); B.n(TU,25,38,1.9,112); [C_.n(TI,b,n,1,118) for b,n in((21,46),(23,48),(25,50),(26,45),(26.5,45))]
    # --- 1851 (27-32)
    for k in range(20):
        b=27+k*.25; r=43 if b<29 else 45 if b<30 else 39 if b<31 else 45; A.n(VC,b,[r,r+12,r+7,r+12][k%4],.16,120); A.n(CB,b,r-12,.16,116); A.n(VN,b,[r+24,r+27 if r!=45 else r+28,r+31,r+27 if r!=45 else r+28][k%4],.16,104)
    for b,c in ((27,[43,55,58,62]),(28.5,[43,55,62]),(29,[45,57,61,64]),(30,[39,55,58,63]),(31,[45,57,64,69]),(31.5,[45,61,67,73])): B.n(TB,b,c,.4,124); B.n(HN,b,[x+12 for x in c[1:]],.4,116)
    [C_.n('drum',27+k*.25,38,.1,60+(k%4==0)*40+k*2) for k in range(20)]; [C_.n(TI,31+k*.125,45,.12,70+7*k) for k in range(8)]
    # --- 1925 (32-37): swung
    for i,n in enumerate((38,42,45,47,43,47,45,49,50,45)): C_.n(AB,32+i*.5,n,.45,122)
    for k in range(5): C_.n('drum',32+k,51,.3,92); C_.n('drum',32+k+.67,51,.2,70); C_.n('drum',32.5+k,44,.1,74); C_.n('drum',32.5+k,40,.1,52)
    for b,c,d in ((32,[66,69,71,76],.6),(32.67,[66,69,71,76],.2),(33.5,[65,69,71,74],.4),(34,[65,69,71,76],.9),(35.17,[67,71,73,78],.3),(35.5,[69,73,76,79],.9),(36.5,[66,69,71,76],.4)): B.n(MT,b,c,d,112); C_.n(PN,b,[x-12 for x in c],d,78)
    for b,n,d in ((32.5,78,.17),(32.67,81,.33),(33,83,.6),(33.67,81,.3),(34,78,.17),(34.17,77,.17),(34.33,76,.5),(35,79,.17),(35.17,81,.33),(35.5,85,.5),(36,86,.6)): B.n(CL,b,n,d,96)
    # --- 1945 (37-40)
    A.n(CB,37.05,26,2.7,70); A.n(VN,37.3,69,1.2,58); A.n(VN,38.5,68,1.4,54)
    # --- launch (40-44)
    A.exp(TR,[(39.9,70),(43.9,127)]); A.n(TR,40,[46,58,65,70],2,104); A.n(TR,42,[48,60,67,72,76],1.95,118); A.n(ST,40,[58,65,70,74],2,96); A.n(ST,42,[60,67,72,76,84],1.95,116)
    for b,n,d in ((40.5,58,.5),(41,65,.5),(41.5,70,.5),(42,72,.5),(42.5,76,.5),(43,79,.95)): B.n(HN,b,[n-12,n],d,122); B.n(TP,b,n,d,100)
    B.n(TB,40,[34,46,53],1.9,112); B.n(TB,42,[36,48,55],1.9,122); [C_.n(TI,40+k*.125,46 if k<16 else 48,.12,40+2.6*k) for k in range(32)]; [C_.n('drum',42+k*.125,38,.1,40+5*k) for k in range(16)]
    # --- Moon (44-48)
    for b,n in ((44.5,78),(45,81),(45.5,85),(46,90),(46.5,86),(47,85),(47.5,88)): C_.n(CE,b,n,1.6,64)
    A.n(CH,44.2,[55,62,66,69],3.4,48); A.exp(CH,[(43.9,30),(45.5,60),(47,60),(48,120)])
    # --- 2026 (48-57)
    A.exp(ST,[(47.9,112),(54,124),(57,127),(57.4,84),(60,40)])
    P=[(48,2,[43,55,62,67,71,74]),(50,1,[45,57,64,69,73,76]),(51,1,[47,59,62,66,71,78]),(52,1,[42,57,62,66,74,81]),(53,1,[45,57,61,64,73,81]),(54,1.5,[43,55,62,71,79,83]),(55.5,1.5,[45,57,64,73,81,85]),(57,3,[38,50,57,62,66,74])]
    for b,d,c in P: v=122 if b<57 else 78; A.n(ST,b,c,d,v); A.n(CH,b,[x for x in c if 54<x<80],d,112 if b<57 else 52)
    for b,d,c in P[:-1]: B.n(TB,b,[c[0],c[1],c[2]],d*.95,118); B.n(TU,b,c[0]-(12 if c[0]>43 else 0),d*.95,118); C_.n(TI,b,c[0],.8,124)
    for b,n,d in ((48,74,.95),(49,78,.5),(49.5,79,.5),(50,76,.95),(51,78,.5),(51.5,81,.5),(52,81,.95),(53,83,.5),(53.5,85,.5),(54,86,1.45),(55.5,85,.75),(56.25,88,.7)): B.n(HN,b,[n-12,n],d,124); B.n(TP,b,[n-12,n],d,104)
    for k in range(24): b=48+k*.25; c=[p for p in P if p[0]<=b][-1][2]; A.n(VN,b,[c[3],c[4],c[5],c[4]][k%4]+12,.2,96)
    # --- the new seedling (57-60)
    for i,(b,n) in enumerate(((57.25,69),(57.5,74),(57.75,76),(58,78))): B.n(FL,b,n,.25 if i<3 else 1.9,74+3*i)
    for i,n in enumerate((38,50,57,62,66,69,74,78,81)): C_.n(HP,57+i*.125,n,2.6,84)
    C_.n(CE,59,90,1,54); C_.n(GL,57,86,2,50); return A.render('A',.55),B.render('B',.5),C_.render('C',.6)
# ---------------- foley
def boom(d=1.6,p=1.,dirt=.5): t=T(d); ph=2*np.pi*np.cumsum(34*p+86*np.exp(-t/.06))/SR; return np.tanh(2.2*np.sin(ph)*np.exp(-t/(.33*d)))+dirt*lp(noise(d),700)*np.exp(-t/.10)+.12*bp(noise(d),1200,7000)*np.exp(-t/.05)
def thud(d=.5,p=1.): t=T(d); ph=2*np.pi*np.cumsum(58*p+130*np.exp(-t/.018))/SR; return np.tanh(1.8*np.sin(ph)*np.exp(-t/.12))+.7*lp(noise(d),1800)*np.exp(-t/.022)
def rubble(d=2.,n=150): 
    x=np.zeros(int(d*SR)+SR)
    for _ in range(n): t0=d*rng.random()**2*.8; k=.03+.10*rng.random(); g=(1-t0/d)*(.3+rng.random()); c=300+2600*rng.random()**2; s=bp(noise(k),c*.6,c*1.6)*np.exp(-T(k)/(k*.25)); i=int(t0*SR); x[i:i+len(s)]+=s*g
    return x+lp(noise(d+1),260)*np.exp(-T(d+1)/(.35*d))*1.6
def whoosh(d,c0,c1,peak=.7,q=1): t=T(d)/d; e=np.where(t<peak,(t/peak)**2.2,((1-t)/(1-peak)).clip(0)**1.6); return sweep(noise(d),c0,c1,'band',q=q)*e
def bell(f0,d=3.5): t=T(d); return sum(g*np.sin(2*np.pi*f0*r*t+ph)*np.exp(-t/(d*k)) for r,g,k,ph in((.5,.7,.5,0),(1,1.,.35,1),(1.19,.8,.28,2),(1.5,.5,.2,0),(2,.75,.16,1),(2.51,.4,.10,0),(3.01,.3,.07,2),(4.1,.22,.045,1),(5.4,.15,.03,0)))+.2*hp(noise(d),3000)*np.exp(-t/.006)
def anvil(p=1.): d=1.1; t=T(d); return sum(g*np.sin(2*np.pi*f*p*t)*np.exp(-t/k) for f,g,k in((812,.6,.10),(1630,1,.26),(2741,.8,.20),(4183,.6,.13),(6120,.35,.07),(7900,.2,.05)))+.6*hp(noise(d),3500)*np.exp(-t/.006)+.7*thud(d)
def chuff(g=1.): d=.21; t=T(d); return bp(noise(d),240,3400,1)*np.minimum(t/.012,1)*np.exp(-t/.055)+.5*lp(noise(d),180)*np.exp(-t/.05)*2
def clunk(p=1.): d=.35; t=T(d); return .8*np.sin(2*np.pi*180*p*t)*np.exp(-t/.03)+hp(noise(d),2500)*np.exp(-t/.004)+.35*np.sin(2*np.pi*120*t)*np.exp(-t/.14)*(1+.6*np.sign(np.sin(2*np.pi*120*t)))*.5+.3*np.sin(2*np.pi*2300*p*t)*np.exp(-t/.05)
def splash(d=1.1): t=T(d); return bp(noise(d),500,7500,1)*np.minimum(t/.02,1)*np.exp(-t/.26)+.9*lp(noise(d),400)*np.exp(-t/.09)
def crackle(d,rate=38):
    x=np.zeros(int(d*SR)); 
    for _ in range(int(d*rate)): i=int(rng.random()*(len(x)-2500)); k=int(60+900*rng.random()**3); x[i:i+k]+=hp(rng.standard_normal(k+60),1500)[60:]*np.exp(-np.arange(k)/(k*.22))*rng.random()**2*1.6
    return x+.35*bp(noise(d),60,420,1)*(1+.5*lp(noise(d),7)*14).clip(0,2.2)
def birds(d,n):
    x=np.zeros((int(d*SR)+SR,2))
    for _ in range(n):
        t0=rng.random()*d; f0=2600+2600*rng.random(); pan=rng.random()*2-1; g=.35+.65*rng.random()
        for k in range(rng.integers(2,6)): dd=.05+.07*rng.random(); t=T(dd); fr=f0*(1+.22*np.sin(np.pi*t/dd*(1+rng.integers(0,2)))*rng.choice((-1,1))); s=np.sin(2*np.pi*np.cumsum(fr)/SR)*np.sin(np.pi*t/dd)**1.5*g; i=int((t0+k*(.09+.03*rng.random()))*SR); a=(pan+1)*np.pi/4; m=min(len(s),len(x)-i); x[i:i+m]+=np.stack([s*np.cos(a),s*np.sin(a)],1)[:m]
    return x
def wave(freqs,d,kind='saw',det=.004,v=5):
    o=np.zeros((int(d*SR),2)); t=T(d)
    for f in freqs:
        for k in range(v): q=(k-(v-1)/2)/max(1,(v-1)/2); s=2*((t*f*(1+det*q)+rng.random())%1)-1; a=(q*.8+1)*np.pi/4; o+=np.stack([s*np.cos(a),s*np.sin(a)],1)/v
    return o
def foley():
    dry,wet=Bus(),Bus(); both=lambda x,t,g=1.,p=0.,w=.5:(dry.add(x,t,g,p),wet.add(x,t,g*w,p))
    # 1 BC
    dry.add(birds(5.,17),.1,.05); w=np.stack([lp(noise(7),500),lp(noise(7),500)],1)*(.5+.5*np.sin(T(7)*1.1)[:,None]**2); dry.add(w*np.minimum(T(7)/.8,1)[:,None]*np.clip((6.6-T(7))/1.,0,1)[:,None],0,.10); both(whoosh(1.5,180,1700,.72),1.35,.30); both(boom(1.8,.9,.3),2.6,.34); 
    x=whoosh(.95,300,4200,.85); [both(whoosh(.62,500,3800,.5),4.+.5*k,.20,(-.5,.5,-.3,.3)[k%4]) for k in range(4)]; tk=lambda p:np.sin(2*np.pi*2600*p*T(.03))*np.exp(-T(.03)/.004)+.5*hp(noise(.03),4000)*np.exp(-T(.03)/.002); [dry.add(tk(1. if k%2 else 1.22),4+k*.125,.13,.4*(-1)**k) for k in range(15)]
    both(rubble(1.9,190),4.55,.62,-.35); both(boom(1.6,.8),4.62,.50,-.3); [both(thud(.5,1.+.08*i),4.8+.1*i,.85,.15+.2*i) for i in range(3)]; both(boom(1.4,.7,.7),5.0,.6)
    # 1066
    both(boom(1.8,1.,.7),6.,.95); [both(thud(.45,.85),t,.5,p) for t,p in((6.05,-.5),(6.15,0),(6.25,.4),(6.3,-.7),(6.55,.6),(7.02,-.2),(7.05,.3))]; [both(thud(.5,1.05+.07*i),6.5+.125*i,.9,.1+.14*i) for i in range(4)]; both(rubble(1.2,60),6.1,.22,-.3)
    w=bp(noise(2.6),260,1300,1)*(.35+.65*np.sin(T(2.6)*2.4)**2); dry.add(np.stack([w,np.roll(w,900)],1),6.,.13); dry.add(crackle(2.5,26),6.,.13,-.4); both(whoosh(.75,220,5200,.88),7.82,.75)
    # 1348
    both(boom(2.4,.72,1.),8.5,1.); both(crackle(2.,85),8.5,.40,-.2,.2); both(crackle(2.,60),8.5,.28,.5,.2); both(bell(hz(50)*1.0,4.),8.5,.44,-.1,.9); both(bell(hz(50)*.985,3.5),9.5,.36,.15,.9); [both(thud(.4,.62),8.75+k*.5+j,.50,0,.3) for k in range(4) for j in(0,.14)]
    # 1492
    both(whoosh(1.1,300,5200,.62),9.95,.55); w=bp(noise(4.4),180,2600,1)*(.30+.70*np.sin((T(4.4)+.2)*1.55)**2); w2=bp(noise(4.4),180,2600,1)*(.30+.70*np.sin((T(4.4)+.9)*1.55)**2); e=np.minimum(T(4.4)/.4,1)*np.clip((3.3-T(4.4))/.4,0,1); dry.add(np.stack([w*e,w2*e],1),10.4,.30); [both(splash(),11.66+.125*i,.42,.1+.15*i,.6) for i in range(4)]; [both(thud(.4,.8),11.66+.125*i,.42,.1+.15*i) for i in range(4)]
    for t0,p in((10.9,-.5),(12.6,.5),(13.0,.2)): t=T(.32); s=np.sin(2*np.pi*np.cumsum(1500+520*np.sin(np.pi*t/.32)-500*t)/SR); s=np.sign(s)*np.abs(s)**.6*np.sin(np.pi*t/.32); [both(bp(s,900,4200,1),t0+k*.36,.05,p,1.2) for k in range(2)]
    # 1851
    both(boom(1.3,1.1,.5),13.5,.7); [both(anvil(1+.06*i),13.75+.125*i,.42,-.2+.18*i,.6) for i in range(4)]; [both(anvil(.92 if k%2 else 1.05),14.5+.5*k,.20,.35*(-1)**k,.5) for k in range(3)]
    for k in range(10): both(chuff(),13.5+.25*k,(.35+.10*(k%2==0))*(.45+.085*k),lp_pan(k),.35)
    t=T(1.15); v=1+.004*np.sin(2*np.pi*5.5*t); wh=sum(np.sin(2*np.pi*np.cumsum(f*v*(1-.035*np.exp(-t/.05)))/SR) for f in(622,740,932,1244))*.25; wh=(wh+.18*bp(noise(1.15),900,5000,1))*np.minimum(t/.05,1)*np.clip((1.15-t)/.25,0,1); both(wh,14.72,.24,-.1,1.4); r=lp(noise(2.5),210)*(T(2.5)/2.5)**2.2; both(r,13.5,1.7,0,.2); both(whoosh(.75,260,6500,.93),15.32,.85); 
    # 1925
    both(boom(.9,1.3,.2),16.,.42); [both(clunk(1+.05*k),16.0+.125*k,.24,(-.7,.7)[k%2],.5) for k in range(6)]; [both(clunk(.8+.1*i),16.75+.25*i,.50,-.1+.2*i,.6) for i in range(4)]
    for i in range(22): t=T(1.); f=hz([86,90,93,98,102][i%5]); both(np.sin(2*np.pi*f*t+1.2*np.sin(2*np.pi*f*3.5*t)*np.exp(-t/.08))*np.exp(-t/.22),17.75+.022*i,.045,rng.random()*2-1,1.3)
    both(thud(.5,.9),17.75,.5); hum=np.sin(2*np.pi*120*T(1.8))+.4*np.sin(2*np.pi*240*T(1.8)); dry.add(hum*np.minimum(T(1.8)/.3,1),16.75,.018)
    # 1945: power cut, then a siren far off
    both(clunk(.45),18.5,.85,0,.8); t=T(.45); both(np.sin(2*np.pi*np.cumsum(118*np.exp(-t/.16))/SR)*np.exp(-t/.2),18.5,.35); t=T(1.6); fr=300+190*np.sin(np.pi*np.minimum(t/1.9,1)); s=sum(np.sin(2*np.pi*np.cumsum(fr*k)/SR)/k for k in(1,2,3)); wet.add(lp(s,900)*np.minimum(t/.6,1)*np.clip((1.6-t)/.3,0,1),18.5,.060,.5); [wet.add(lp(boom(1.7,.62,1.),240),t0,.75,p) for t0,p in((18.98,.4),(19.62,-.4))]
    # launch
    d=2.05; t=T(d); e=np.minimum(t/.10,1)*(.55+.45*np.minimum(t/1.3,1)); r=np.stack([lp(noise(d),320)*2.3+.55*bp(noise(d),300,2600,1) for _ in(0,1)],1); cr=(np.abs(lp(noise(d),42))*9).clip(0,2.4)[:,None]; r=np.tanh(1.3*r*(.45+.6*cr)); dry.add(r*e[:,None],20.,.62); wet.add(r*e[:,None],20.,.18); both(boom(2.2,.8,1.),20.,.95); both(boom(1.6,.6,1.),20.42,.6); both(whoosh(1.1,200,7000,.94),20.95,.5)
    # Moon: nothing but a sub, soft falls through the ground, a beep
    t=T(2.1); dry.add(np.sin(2*np.pi*36.7*t)*np.minimum(t/.3,1)*np.clip((2.1-t)/.3,0,1),22.,.13); [both(lp(thud(.6,.7),260),22.25+.25*i,.62,.05+.12*i,.25) for i in range(4)]
    for t0,f in((22.14,2525),(23.2,2475)): t=T(.22); dry.add(np.sin(2*np.pi*f*t)*np.minimum(t/.004,1)*np.minimum((.22-t)/.004,1).clip(0),t0,.030,.3)
    d=1.; t=T(d); u=sum(2*((np.cumsum(hz(m)*2**(t/d*1.0))/SR+rng.random())%1)-1 for m in(50,57,62,62.1)); both(sweep(u,250,9000)*(t/d)**2.2,23.,.16,0,.6); both(whoosh(1.,300,9000,.95),23.,.75)
    # 2026
    both(boom(2.2,1.,.8),24.,1.05); cr=hp(noise(2.6),4200)*np.exp(-T(2.6)/.6); both(cr,24.,.16,-.2); both(cr[::1],25.75,.12,.3); both(cr,27.,.12)
    K=lambda:np.tanh(2.*np.sin(2*np.pi*np.cumsum(46+150*np.exp(-T(.34)/.024))/SR)*np.exp(-T(.34)/.15))+.25*hp(noise(.34),3000)*np.exp(-T(.34)/.004)
    for b in(0,1,2,3,4,5): dry.add(K(),24+.5*b,.62)
    for b in(1,3,5): t=T(.3); both((bp(noise(.3),900,6000)*np.exp(-t/.075)+.6*np.sin(2*np.pi*190*t)*np.exp(-t/.05)),24+.5*b,.42,0,.5)
    for k in range(24): dry.add(hp(noise(.09),7800)*np.exp(-T(.09)/(.012 if k%4!=2 else .035)),24+.125*k,.10+.06*(k%4==2),.35*(-1)**k)
    for k in range(9): both(thud(.32,1.2+.05*k),24+.25*k,.24,((k*37)%17)/8.5-1,.5)
    [both(boom(1.0,1.1+.1*i,.6),25+.25*i,.50,-.35+.23*i) for i in range(4)]
    CD=[(24,1.,[43,55,62,67,71,74]),(25,.5,[45,57,64,69,73,76]),(25.5,.5,[47,59,62,66,71,78]),(26,.5,[42,57,62,66,74,81]),(26.5,.5,[45,57,61,64,73,81])]
    duck=np.ones(N+SR*6); 
    for b in range(6): i=int((24+.5*b)*SR); n=int(.26*SR); duck[i:i+n]=np.minimum(duck[i:i+n],.25+.75*np.linspace(0,1,n)**1.4)
    S=Bus()
    for t0,d,c in CD: s=wave([hz(m) for m in c[1:]],d+.02); s=np.stack([lp(s[:,k],5200) for k in(0,1)],1); s*=np.minimum(T(d+.02)/.004,1)[:len(s),None]*np.clip((d+.02-T(d+.02))/.02,0,1)[:len(s),None]; S.add(s,t0,.17); b_=np.tanh(1.6*lp(2*((T(d)*hz(c[0]-12 if c[0]>40 else c[0]))%1)-1,420)); S.add(b_*np.clip((d-T(d))/.02,0,1),t0,.34)
    dry.b+=S.b*duck[:,None]; wet.b+=S.b*duck[:,None]*.22
    for t0,p in((25.05,-.6),(25.3,-.1),(25.55,.6),(25.8,-.3),(26.05,.7),(26.2,-.8),(26.45,.2),(26.6,-.4)): both(lp(boom(.6,1.4,.6),900),t0+.05,.18,p,1.); c=crackle(.8,90)*np.exp(-T(.8)/.3); both(hp(c,2500),t0+.18,.16,p,.8)
    both(whoosh(.9,250,6000,.8),26.3,.45)
    # orbit
    both(boom(2.4,.8,.5),27.,.75)
    for i in range(26): t=T(.5); f0=hz([74,78,81,86,90,93][i%6]); both(np.sin(2*np.pi*np.cumsum(f0*(1+1.2*np.exp(-t/.03)))/SR)*np.exp(-t/.11),27.02+.028*i,.040,rng.random()*2-1,1.6)
    for t0 in(27.,27.5,28.): dry.add(K(),t0,.40)
    both(whoosh(.9,5200,220,.35),27.9,.35)
    # new seedling
    both(boom(1.6,.75,.2),28.5,.45); dry.add(birds(1.3,9),28.6,.055); w=np.stack([lp(noise(1.6),500),lp(noise(1.6),500)],1); dry.add(w*np.minimum(T(1.6)/.4,1)[:,None],28.4,.07); return dry.b,wet.b
def lp_pan(k): return -.25+.03*k
def reverb(x,d=2.8,bright=5200,pre=.018,seed=3):
    r=np.random.default_rng(seed); n=int(d*SR); t=np.arange(n)/SR; ir=np.stack([lp(r.standard_normal(n),bright)*np.exp(-t/(d*.17))+.6*lp(r.standard_normal(n),1400)*np.exp(-t/(d*.27)) for _ in(0,1)],1); ir[:int(.002*SR)]=0; ir=np.concatenate([np.zeros((int(pre*SR),2)),ir]); ir/=np.sqrt((ir**2).sum(0)); return np.stack([fftconvolve(hp(x[:,k],140),ir[:,k])[:len(x)] for k in(0,1)],1)
def limit(x,ceil=.86,look=.004,rel=.09):
    from scipy.ndimage import maximum_filter1d,uniform_filter1d
    p=np.abs(x).max(1); k=int(look*SR); g=np.minimum(1,ceil/np.maximum(maximum_filter1d(p,2*k+1),1e-9)); a=np.exp(-1/(rel*SR)); 
    from numba import njit
    @njit
    def f(g,a):
        o=g.copy(); y=1.
        for i in range(len(g)): y=min(g[i],1-(1-y)*a); o[i]=y
        return o
    return x*uniform_filter1d(f(g,a),k)[:,None]
def ride(pts): return np.interp(np.arange(N+SR*6)/SR,*zip(*pts))[:,None]
if __name__=='__main__':
    A,B,C_=score(); D,W=foley(); print('stems',*[round(float(np.sqrt((x[:N]**2).mean())),4) for x in(A,B,C_,D,W)])
    A=np.stack([hp(A[:,k],45) for k in(0,1)],1); orch=A*ride([(0,1.7),(8.4,1.9),(8.5,3.2),(10.4,3.),(10.5,1.9),(13.4,1.9),(13.6,3.3),(16,3.3),(18.5,3.4),(20,1.7),(24,1.9),(40,1.9)])+B*ride([(0,1.2),(13.5,1.35),(24,1.35),(40,1.35)])+C_*ride([(0,1.6),(13.5,2.2),(16,1.7),(20,2.4),(40,2.4)])
    gm=ride([(0,1.05),(4,1.),(16,1.),(18.45,1.05),(18.5,.0),(18.52,.95),(20,1.),(21.95,1.15),(22.,1.),(24,1.),(27,1.),(28.5,1.1),(30,1.)])
    fg=ride([(0,.9),(4.4,.62),(6,.62),(8.4,.72),(8.5,.42),(10.4,.45),(10.6,.95),(13.5,.8),(16,1.),(18.5,1.),(19.95,.9),(20,.66),(22,.66),(22.1,.62),(23.9,.8),(24,.66),(28.4,.7),(28.6,.8),(40,.8)]); D=D*fg; W=W*fg
    D=D-.45*np.stack([lp(D[:,k],62) for k in(0,1)],1)
    mix=orch*gm+D*.95+reverb(orch*gm,3.0)*.30+reverb(W,2.6,4200,seed=5)*.34
    # hard cuts to near-silence at the blackout and on the Moon: gate the reverb tails
    g=ride([(0,1),(18.49,1),(18.56,.55),(18.9,1),(21.97,1),(22.03,.35),(22.5,1),(40,1)]); mix*=g; mix=mix[:N]
    mid=mix.mean(1,keepdims=True); mix=mid+(mix-mid)*1.12; mix=np.stack([hp(mix[:,k],26) for k in(0,1)],1); mix+=.55*np.stack([hp(mix[:,k],4500) for k in(0,1)],1); mix/=np.percentile(np.abs(mix),99.7); mix=np.tanh(mix*.85)*.80; mix=limit(mix,.80)
    fo=np.ones(N); k=int(.5*SR); fo[-k:]=np.cos(np.linspace(0,np.pi/2,k))**1.2; mix*=fo[:,None]; mix[:96]*=np.linspace(0,1,96)[:,None]
    wavfile.write(f'{TMP}/life.wav',SR,(np.clip(mix,-1,1)*32767).astype(np.int16)); 
    for a in range(0,30,2): s=mix[a*SR:(a+2)*SR]; print(a,round(20*np.log10(np.sqrt((s**2).mean())+1e-9),1),end=' | ')
    print()
