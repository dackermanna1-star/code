import sys; sys.path.insert(0,'py'); from aud import *
from scipy.signal import butter,sosfilt,fftconvolve
rng=np.random.default_rng(3); B='snd/fflib/Prepared SFX Library/'; S={}
def seg(x,a,b): return x[int(a*SR):int(b*SR)].copy()
def fade(x,i=.003,o=.05): 
    x=x.copy(); n=min(int(i*SR),len(x)//3); m=min(int(o*SR),len(x)//2); x[:n]*=np.linspace(0,1,n); x[-m:]*=np.linspace(1,0,m)**1.5; return x
def nz(x,p=.9): return x/(np.abs(x).max()+1e-9)*p
def f(x,t,fc): return sosfilt(butter(2,fc,t,fs=SR,output='sos'),x)
def rate(x,r): i=np.arange(0,len(x)-1,r); return np.interp(i,np.arange(len(x)),x)
def trim(x,th=.02): e=np.abs(x)>th*np.abs(x).max(); i=np.where(e)[0]; return x[max(0,i[0]-200):i[-1]+400]
def put(k,x,p=.9): S.setdefault(k,[]).append(nz(x,p).astype(np.float32))
def noise(d): return rng.normal(size=int(d*SR))
def mix(*a): n=max(map(len,a)); y=np.zeros(n); [y.__setitem__(slice(0,len(q)),y[:len(q)]+q) for q in a]; return y
def T(d): return np.arange(int(d*SR))/SR
# pistol
for fn,ts in ((B+'1911/A_42P.wav',[.94,5.0]),(B+'Walther PPQ/X_39P.wav',[1.4,6.44])):
    x=rd(fn)
    for t in ts:
        s=seg(x,t-.012,t+1.1); s=nz(s); s=np.tanh(s*2.6); t_=T(1.1); low=np.sin(2*np.pi*(46*t_+34*(1-np.exp(-t_*30))/30*1.6))*np.exp(-t_*16); s=mix(s*.8,f(low,'low',220)*.9); put('pistol',fade(s*np.exp(-T(len(s)/SR)[:len(s)]*2.2),.0005,.4),.97)
x=rd('snd/equipment-clicks-ii/equipmentclicks.wav'); put('dry',fade(seg(x,3.9,4.05)),.5); put('switch',fade(seg(x,.12,.3)),.6); put('click',fade(seg(x,2.04,2.2)),.5); put('equip',fade(seg(x,2.3,2.75)),.6); put('equip',fade(seg(x,1.1,1.5)),.5)
x=rd('snd/handgun-reload-sound-effect/reload.wav'); put('magout',fade(seg(x,.08,.42)),.6); put('magin',fade(seg(x,1.0,1.16)),.8); put('slide',fade(seg(x,1.14,1.58)),.8); x=rd('snd/gun-reload-sounds/gunreload1.wav'); put('rack',fade(seg(x,1.22,1.57)),.8)
for i,c in enumerate(('clink1_0','clink2','clink3')): x=rd(f'snd/metal-impact-sounds/{c}.wav'); put('shell',fade(f(rate(trim(x),1.7+.2*i),'high',2200)),.35)
# melee
Q='snd/impact/qubodupImpact/qubodupImpact/qubodupImpact'; Q=glob.glob('snd/impact/**/qubodupImpactMeat01.flac',recursive=True)[0][:-11]; M=[rd(Q+k+'.flac') for k in('Meat01','Meat02','Wood','Stone','Metal')]
sq=[rd(p) for p in sorted(glob.glob('snd/squish*/squish*.mp3'))]; BF=lambda k:[rd(p) for p in sorted(glob.glob(f'snd/75*/*/bfh1_{k}_*.ogg'))]; wb,wh,mh,mf,gb,gf_,hit,rf,rb=[BF(k) for k in('wood_breaking','wood_hit','metal_hit','metal_falling','glass_breaking','glass_falling','hit','rock_falling','rock_breaking')]
for i in range(4): put('flesh',fade(mix(trim(M[i%2]),trim(sq[i%len(sq)])*.7,f(trim(wb[i%len(wb)]),'low',2600)*.35*(i%2))),.95)
for i in range(3): put('bone',fade(mix(trim(M[i%2]),f(trim(wb[i%len(wb)]),'high',500)[:int(.28*SR)]*.8,trim(sq[(i+3)%len(sq)])*.8)),.97)
for i in range(3): put('gore',fade(mix(trim(sq[i%len(sq)]),rate(trim(sq[(i+2)%len(sq)]),.8)*.8)),.85)
for i in range(4): t_=T(.32); n=noise(.32); a=np.exp(-((t_-.13)/.06)**2); fc=500+1500*np.exp(-((t_-.14)/.05)**2); y=np.zeros_like(n); lp=0;bp=0
for i in range(3):
    d=.30+.05*i; t_=T(d); n=noise(d); c=d*.45; y=np.zeros(len(t_)); lo=0.;b_=0.; fc=300+(1500-200*i)*np.exp(-((t_-c)/.055)**2); g=2*np.sin(np.pi*fc/SR)
    for k in range(len(t_)): lo+=g[k]*b_; hi=n[k]-lo-.55*b_; b_+=g[k]*hi; y[k]=b_
    put('whoosh',fade(y*np.exp(-((t_-c)/.085)**2),.01,.05),.5)
for x in wh[:3]: put('hitwood',fade(trim(x)),.8)
for x in mh[:4]: put('hitmetal',fade(trim(x)),.7)
for x in rb[:2]+[M[3]]: put('hitwall',fade(trim(x)[:int(.5*SR)]),.8)
for x in gb[:5]: put('glass',fade(trim(x)[:int(1.6*SR)]),.85)
for x in gf_[:3]: put('glassbits',fade(trim(x)[:int(.8*SR)]),.5)
for x in mf[:4]: put('metalfall',fade(trim(x)[:int(1.8*SR)]),.7)
for x in hit[:5]: put('thud',fade(f(trim(x),'low',1800)[:int(.5*SR)]),.8)
for x in BF('falling')[:4]: put('bodyfall',fade(mix(f(trim(x),'low',900)[:int(.7*SR)],trim(M[0])*.6)),.85)
# steps
lth=[rd(p) for p in sorted(glob.glob('snd/footsteps-leather*/*/*/step_lth*'))]; clo=[rd(p) for p in sorted(glob.glob('snd/footsteps-leather*/*/*/step_cloth*'))]; met=[rd(p) for p in sorted(glob.glob('snd/footsteps-leather*/*/*/step_metal*'))]; f0=[rd(p) for p in sorted(glob.glob('snd/footsteps-0/*'))]
for i in range(5): h=noise(.05)*np.exp(-T(.05)*90); put('step_tile',fade(mix(trim(f0[i]),f(h,'high',1800)*.10*np.abs(f0[i]).max()*3)),.6)
for x in clo: put('step_carpet',fade(f(trim(x),'low',1500)),.45)
for x in lth[:5]: put('step_concrete',fade(trim(x)),.6)
for x in met: put('step_metal',fade(trim(x)),.6)
for i,x in enumerate(gf_[:3]+rf[:2]): put('step_glass',fade(mix(trim(x)[:int(.28*SR)],trim(f0[i])*.7)),.6)
for i in range(3): d=.26; e=np.exp(-((T(d)-.1)/.05)**2); put('step_drag',fade(f(f(noise(d)*e*(1+.8*rng.random(int(d*SR)//200+1).repeat(200)[:int(d*SR)]),'high',350),'low',2600)),.4)
for i in range(3): d=.3; t_=T(d); e=sum(np.exp(-((t_-c)/.018)**2)*rng.uniform(.3,1) for c in rng.uniform(.03,.25,5)); put('cloth',fade(f(noise(d)*e,'band',[900,5200])),.35)
# voices
def split(p,ts,d,k,pk=.85,r=1.): 
    x=rd(p); [put(k,fade(rate(seg(x,max(0,t-.04),t+d),r),.01,.12),pk) for t in ts]
split('snd/hungry-ghoul/hungry-ghoul_0.ogg',[2.36,5.93,7.41,9.47,16.16],1.5,'z_idle'); split(glob.glob('snd/zombie-moans/*.ogg')[0],[.39,4.66,9.44],1.9,'z_idle')
zp=sorted(glob.glob('snd/zombies-sound-pack/**/zombie-*.wav',recursive=True),key=lambda p:int(p.split('-')[-1][:-4])); zi=[(p,trim(rd(p),.03)) for p in zp if '__MACOSX' not in p]; zi=[(p,x,cent(x),len(x)/SR) for p,x in zi]
zi.sort(key=lambda q:q[2]); print([(os.path.basename(p)[7:-4],c,round(d,1)) for p,x,c,d in zi])
for p,x,c,d in zi[:7]: put('z_idle',fade(x[:int(2.6*SR)],.01,.2),.8)
for p,x,c,d in zi[-8:]: put('z_alert',fade(x[:int(2.0*SR)],.005,.15),.9)
split('snd/monster-snarls/monster-snarl-attack.ogg',[.13,2.37,7.02,11.46,13.59,15.13],.85,'z_attack',.95); split('snd/monster-snarls/monster-snarl-5.ogg',[2.75,4.91,13.09],.8,'z_attack',.95); split('snd/monster-snarls/monsters-snarls-3_0.ogg',[6.29,13.84,14.56],.9,'z_alert',.95)
C='snd/80-cc0-c*/*/'; g1=lambda k:trim(rd(glob.glob(C+k+'.ogg')[0]))
for k in('grunt_06','grunt_07','hurt_03','troll_03','grunt_04'): put('z_pain',fade(rate(g1(k),.88)),.85)
x=rd('snd/zombie-pain/zombie_pain.wav'); put('z_pain',fade(trim(x)[:int(1.4*SR)],.005,.2),.85)
for k in('die_01','die_02','die_03','roar_02'): put('z_death',fade(rate(g1(k),.8),.005,.15),.85)
for p in sorted(glob.glob('snd/undead-moans/**/*.ogg',recursive=True))[:4]: put('z_death',fade(trim(rd(p))[:int(2*SR)],.005,.2),.8)
for k in('scream_01','scream_02','howl'): a=g1(k); put('z_scream',fade(mix(rate(a,.82),rate(a,.62)*.6),.005,.2),.95)
x=rd('snd/horror-scream1/scream_horror1_0.mp3'); put('far_scream',fade(f(trim(x)[:int(4*SR)],'low',1900),.05,1.5),.6)
for k in('eat_01','eat_02','eat_04','burble_01'): put('z_eat',fade(g1(k)),.6)
for k in('hurt_05','hurt_01','ooh'): put('p_hurt',fade(rate(g1(k),1.0)),.8)
# breath synth
for i in range(4):
    d=.55; t_=T(d); inh=i%2; e=np.sin(np.pi*np.clip(t_/d,0,1))**1.6; y=f(noise(d),'band',[500 if inh else 320,2600 if inh else 1500])*e; put('breath',fade(y,.05,.1),.35)
t_=T(.5); put('heart',fade(np.sin(2*np.pi*52*t_)*np.exp(-t_*22)+np.r_[np.zeros(int(.16*SR)),(np.sin(2*np.pi*44*t_)*np.exp(-t_*20))[:len(t_)-int(.16*SR)]]*.7),.9)
# doors/shutter/generator
def rattle(d,r): t_=T(d); y=f(noise(d),'band',[300,3800])*(.4+.6*(np.sin(2*np.pi*r*t_)>.2)); return y
for d in(1.9,): y=rattle(d,17); y=mix(y*np.linspace(.6,1,len(y)),*[np.r_[np.zeros(int(rng.uniform(0,1.5)*SR)),trim(mh[i%len(mh)])*.5] for i in range(5)]); put('shutter',fade(y,.05,.12),.7)
t_=T(.9); cr=sum(np.sin(2*np.pi*np.cumsum(180*k*(1+.35*np.sin(6*t_)+.2*np.sin(23*t_)))/SR+rng.uniform(0,6))/k for k in range(1,9))*(.5+.5*np.sign(np.sin(2*np.pi*np.cumsum(38+20*np.sin(5*t_))/SR))); put('creak',fade(f(cr,'band',[260,3000])*np.sin(np.pi*t_/.9)**.6,.04,.2),.35)
for i in range(3): t_=T(2.6); fb=[70,95,54][i]; y=sum(np.sin(2*np.pi*np.cumsum(fb*m*(1+.02*np.sin(2.1*t_+i)))/SR)*np.exp(-t_*(1.2+m*.25))/m**.7 for m in(1,2.76,5.4,8.9)); put('groan',fade(mix(y,trim(mf[i])*.15),.12,.6),.6)
put('door',fade(mix(trim(wh[0]),trim(mh[0])*.4)),.7); put('doorbang',fade(mix(trim(M[2]),f(trim(mh[1%len(mh)]),'low',1400)*.8)),.95); put('doorbang',fade(mix(trim(M[3]),f(trim(mh[2%len(mh)]),'low',1200)*.8)),.95)
t_=T(3); gen=sum(np.sin(2*np.pi*29*m*t_+m)/m**.9 for m in range(1,14)); gen=gen*(1+.25*np.sin(2*np.pi*14.5*t_))+f(noise(3),'band',[400,2400])*.9; put('gen_loop',gen,.5)
t_=T(2); put('hum_loop',sum(np.sin(2*np.pi*60*m*t_)*a for m,a in((1,.5),(2,1),(3,.3),(4,.6),(6,.3),(8,.2)))+f(noise(2),'high',5000)*.05,.25)
# ambience loops
def loop(x,d,x0=0,xf=3):
    n=int(d*SR); c=int(xf*SR); a=x[int(x0*SR):int(x0*SR)+n+c].copy(); w=np.linspace(0,1,c); a[:c]=a[:c]*np.sqrt(w)+a[n:n+c]*np.sqrt(1-w); return a[:n]
at=sorted(glob.glob('snd/4-atmos*/**/*.flac',recursive=True)); print([ (os.path.basename(p),round(len(rd(p))/SR,1)) for p in at])
for p in at[:2]: x=rd(p); L=min(24,len(x)/SR-4); put('drone_loop',loop(x,L),.6)
d=26; w=noise(d+4); lfo=np.interp(np.arange(len(w)),np.linspace(0,len(w),40),rng.uniform(.25,1,40)); y=np.zeros(len(w)); lo=b_=0.; fc=260+520*lfo; g=2*np.sin(np.pi*fc/SR)
for k in range(len(w)): lo+=g[k]*b_; hi=w[k]-lo-.35*b_; b_+=g[k]*hi; y[k]=b_
put('wind_loop',loop(f(y,'high',120)*lfo,d),.6)
x=rd('snd/zombie-news-in-radio/radio_news_zombies.mp3'); put('radio',fade(f(f(x[:int(34*SR)],'high',350),'low',3200),.5,1.5),.6)
OUT='/home/user/code/assets/audio/'; os.makedirs(OUT,exist_ok=True); from concurrent.futures import ThreadPoolExecutor
def enc(a):
    k,i,x=a; br='64k' if k in('pistol','glass','drone_loop','wind_loop') else '48k'
    if k.endswith('_loop'): pass
    r=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-b:a',br,'-ar','44100' if br=='64k' else '32000','-f','mp3','-'],input=x.astype(np.float32).tobytes(),capture_output=True); return k,i,len(x)/SR,r.stdout
with ThreadPoolExecutor(4) as e: R=list(e.map(enc,[(k,i,x) for k,v in S.items() for i,x in enumerate(v)]))
idx={};o=0;buf=b''
for k,i,d,b in R: idx.setdefault(k,[]).append([o,len(b),round(d,4)]); o+=len(b); buf+=b
open(OUT+'sfx.bin','wb').write(buf); json.dump(idx,open(OUT+'sfx.json','w'),separators=(',',':')); print({k:len(v) for k,v in idx.items()},len(buf)//1024,'KB')
