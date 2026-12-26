import librosa,numpy as np,json,soundfile as sf
import sys
d,sr=librosa.load(sys.argv[1],sr=22050); v,_=librosa.load(sys.argv[2],sr=22050); f,_=librosa.load(sys.argv[3],sr=22050) # instrumental, vocals, full mix
FPS=60; n=int(len(f)/sr*FPS)+1; hop=147; k=sr/hop/FPS # 150 fps
def band(y,lo,hi):
    S=np.abs(librosa.stft(y,n_fft=1024,hop_length=hop)); fr=librosa.fft_frequencies(sr=sr,n_fft=1024); return np.sqrt((S[(fr>=lo)&(fr<hi)]**2).sum(0))
def norm(x): return np.clip(x/np.percentile(x,98),0,1)
def rs(x): return np.interp(np.arange(n)/FPS,np.arange(len(x))*hop/sr,x)
low,mid,hi=norm(band(d,20,130)),norm(band(d,300,3000)),norm(band(d,5000,11000)); vo=norm(band(v,150,4000))
def smooth(x,a,r):
    y=np.zeros_like(x);e=0
    for i,q in enumerate(x): e=q if q>e else e*r; y[i]=e
    return y
def onsets(x,th,gap):
    dx=np.maximum(0,x-np.concatenate([[0]*4,x[:-4]])); out=[]
    for i in range(1,len(dx)-1):
        if dx[i]>th and dx[i]>=dx[i-1] and dx[i]>=dx[i+1] and (not out or i-out[-1][0]>gap): out.append((i,dx[i]))
    return [round(i*hop/sr-.012,3) for i,_ in out]
kick=onsets(low,.3,18); hat=onsets(hi,.25,8)
sn=norm(band(d,1500,8000)); snare=onsets(sn,.38,25)
json.dump(dict(fps=FPS,bpm=170.95,phase=.114,dur=len(f)/sr,low=[round(float(x),2) for x in rs(smooth(low,1,.96))],mid=[round(float(x),2) for x in rs(mid)],hi=[round(float(x),2) for x in rs(smooth(hi,1,.93))],vox=[round(float(x),2) for x in rs(smooth(vo,1,.95))],kick=kick,snare=snare,hat=hat),open(sys.argv[4],'w'))
