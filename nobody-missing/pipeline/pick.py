"""Choose the best designed voice per character: says the words, right pitch for the part, natural pace, clean signal. -> voices/cast.json"""
import sys,os,re,json,glob,difflib,math,numpy as np,soundfile as sf; S='/tmp/claude-0/s/580219458783/scratchpad'; R=f'{S}/derry'; sys.path.insert(0,f'{R}/t')
from cast import C; from faster_whisper import WhisperModel; from scipy.signal import resample_poly
F0=dict(bobbie=(188,2.9),gus=(92,1.9),connie=(268,3.9),mom=(196,2.8),thib=(112,2.2),coach=(150,3.2),kyle=(150,2.4),ames=(178,2.4),pa=(190,2.5))
def f0(x,sr):
    n=int(.04*sr); o=[]; g=np.abs(x).max()
    for i in range(0,len(x)-2*n,int(.02*sr)):
        w=x[i:i+n*2]; w=w-w.mean()
        if np.abs(w).max()<.12*g: continue
        a=np.fft.irfft(np.abs(np.fft.rfft(w*np.hanning(len(w)),4*len(w)))**2)[:len(w)]; lo,hi=int(sr/420),int(sr/65); k=lo+int(a[lo:hi].argmax()); a[k]/a[0]>.45 and o.append(sr/k)
    return (float(np.median(o)),float(np.percentile(np.log2(o),85)-np.percentile(np.log2(o),15)),len(o)) if o else (0,0,0)
m=WhisperModel(f'{S}/models/whisper',device='cpu',compute_type='int8',cpu_threads=3); N=lambda s:re.sub(r'[^a-z ]','',s.lower().replace('-',' ')).split(); P={}
for c in C:
    best=None
    for f in sorted(glob.glob(f'{R}/voices/cand/{c}_*.wav')):
        x,sr=sf.read(f,dtype='float32'); x=x if x.ndim==1 else x.mean(1); y=resample_poly(x,16000,sr).astype('float32'); seg,_=m.transcribe(y,language='en',beam_size=1); txt=' '.join(q.text for q in seg); r=difflib.SequenceMatcher(None,N(C[c][1]),N(txt)).ratio(); p,rg,n=f0(y,16000); e=np.sqrt(np.convolve(y**2,np.ones(400)/400,'same')); act=(e>.04*e.max()).mean()*len(y)/16000; rate=len(N(C[c][1]))/max(act,.1); tp,tr=F0[c]
        clip=float((np.abs(x)>.985).mean()); sc=r*1.4-1.1*abs(math.log2(max(p,40)/tp))-.35*abs(math.log2(rate/tr))-20*clip+.25*min(rg,.5); k=int(f[:-4].split('_')[-1]); print(f'{c:7s} {k} score {sc:.2f} words {r:.2f} pitch {p:.0f} range {rg:.2f} rate {rate:.1f}/s dur {len(x)/sr:.1f}',flush=True)
        if best is None or sc>best[0]: best=(sc,k)
    if best: P[c]=best[1]
json.dump(P,open(f'{R}/voices/cast.json','w')); print(P)
