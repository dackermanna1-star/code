"""Listen back: transcribe every take, score words/pace/voice match, align script words to time."""
import re, json, sys, glob, os, difflib, numpy as np, soundfile as sf
from scipy.signal import resample_poly
_w=None
def wm(name="small.en"):
    global _w
    if _w is None:
        from faster_whisper import WhisperModel
        _w=WhisperModel(name,device="cpu",compute_type="int8",cpu_threads=4)
    return _w
NUM={"8":"eight","40":"forty","840":"eight forty","2900":"twenty nine hundred","29":"twenty nine","215":"two fifteen","11":"eleven","30":"thirty","60":"sixty","80":"eighty","100":"hundred","14":"fourteen","3":"three","4":"four","6":"six","9":"nine","800":"eight hundred","8000000":"eight million","1":"one","5":"five","2":"two","10":"ten"}
def norm(w):
    w=w.lower().replace("’","'").replace("$",""); w=re.sub(r"[^a-z0-9' ]","",w.replace("-"," ").replace(":","")).strip()
    return NUM.get(w,w)
def read16(p):
    a,sr=sf.read(p,dtype="float32"); a=a if a.ndim==1 else a.mean(1); return resample_poly(a,1,sr//16000) if sr%16000==0 else resample_poly(a,160,sr//100)
def listen(path,script):
    a=read16(path); segs,_=wm().transcribe(a,language="en",word_timestamps=True,beam_size=3,condition_on_previous_text=False,initial_prompt="Um, okay. So, like, you know.")
    hw=[(norm(w.word),w.start,w.end) for s in segs for w in s.words]; hw=[(p,s,e) for w,s,e in hw for p in w.split()]
    sw=[]; own=[]
    for i,w in enumerate(script.split()):
        for p in norm(w).split(): sw.append(p); own.append(i)
    sm=difflib.SequenceMatcher(None,sw,[h[0] for h in hw],autojunk=False); T=[None]*len(script.split()); ok=0
    for tag,i1,i2,j1,j2 in sm.get_opcodes():
        if tag=="equal":
            ok+=i2-i1
            for k in range(i2-i1):
                o=own[i1+k]; h=hw[j1+k]; T[o]=[h[1],h[2]] if T[o] is None else [T[o][0],h[2]]
        elif tag=="replace":
            for k in range(i2-i1):
                h=hw[j1+min(j2-j1-1,int(k*(j2-j1)/(i2-i1)))]; o=own[i1+k]; T[o]=T[o] or [h[1],h[2]]
    dur=len(a)/16000; known=[(i,t) for i,t in enumerate(T) if t]
    for i in range(len(T)):
        if T[i] is None:
            pv=[t for k,t in known if k<i]; nx=[t for k,t in known if k>i]; s=pv[-1][1] if pv else 0; e=nx[0][0] if nx else dur; T[i]=[s,max(s,e)]
    err=1-ok/max(1,len(sw)); extra=max(0,len(hw)-len(sw))
    return dict(err=round(err,3),extra=extra,dur=dur,wpm=round(len(sw)/dur*60),heard=" ".join(h[0] for h in hw),words=T)
def f0(path):
    import librosa
    a=read16(path); f,v,_=librosa.pyin(a,fmin=90,fmax=450,sr=16000,frame_length=1024); f=f[~np.isnan(f)]
    return (float(np.median(f)),float(np.std(12*np.log2(f/np.median(f))))) if len(f) else (0,0)
