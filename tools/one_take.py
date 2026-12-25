"""Turns one whole recording into the narration track of a short: trims the ends, sets the level, and leaves the voice alone (no stretching, splicing or heavy effects).
usage: FILM=name one_take.py TAKES_DIR SEED   -> build/NAME/narration.flac, films/NAME/audio/narration.m4a and timeline.json"""
import sys,os,json,subprocess,numpy as np,soundfile as sf,pyloudnorm as pyln
from scipy import signal
sys.path.insert(0,os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'src')); from film import HOME,BUILD; from narration import LINES; from timeline import LEAD
D,k=sys.argv[1:3]; SR=48000; W=json.load(open(f'{D}/take_{k}.json')); y,sr=sf.read(f'{D}/take_{k}.wav',dtype='float32'); y=signal.resample_poly(y,SR//np.gcd(SR,sr),sr//np.gcd(SR,sr)).astype(np.float32)
a=max(0,W[0][2]-LEAD); off=LEAD-(W[0][2]-a)-a; end=min(len(y)/SR,W[-1][3]+.32); y=y[int(a*SR):int(end*SR)].copy(); f=int(.02*SR); y[:f]*=np.linspace(0,1,f); f=int(.06*SR); y[-f:]*=np.cos(np.linspace(0,np.pi/2,f))**2; y=np.concatenate([np.zeros(int(max(0,a+off)*SR),np.float32),y])
y=signal.sosfilt(signal.butter(2,70,'high',fs=SR,output='sos'),y); y=y*10**((-17.5-pyln.Meter(SR).integrated_loudness(y))/20); pk=abs(y).max(); y=np.where(abs(y)>.8,np.sign(y)*(.8+.15*np.tanh((abs(y)-.8)/.15)),y)
T={}
for i,w,s,e,_ in W: T.setdefault(i,dict(words=[]))['words'].append([w,round(s+off,3),round(e+off,3)])
for l in T.values(): l['start'],l['end']=l['words'][0][1],l['words'][-1][2]
T['_dur']=round(max(l['end'] for l in T.values())+LINES[-1][2],3); n=int(T['_dur']*SR); y=np.pad(y,(0,max(0,n-len(y))))[:n]
sf.write(BUILD+'/narration.flac',np.repeat(y[:,None],2,1),SR,subtype='PCM_24'); subprocess.run(['ffmpeg','-y','-loglevel','error','-i',BUILD+'/narration.flac','-c:a','aac','-b:a','128k',HOME+'/audio/narration.m4a'],check=True); json.dump(T,open(HOME+'/audio/timeline.json','w'))
print(f"take {k}: {T['_dur']}s, highest peak before softening {pk:.2f}; pauses",[round(b[2]-c[3],2) for c,b in zip(W,W[1:]) if b[2]-c[3]>.35])
