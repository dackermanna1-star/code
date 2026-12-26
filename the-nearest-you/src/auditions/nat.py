"""How spoken does it sound? Pace while talking, melody (semitones), stretched syllables, loudness movement, words understood."""
import sys,re,numpy as np,parselmouth,librosa,os
from faster_whisper import WhisperModel
def syl(w): w=re.sub('[^a-z]','',w.lower()); n=len(re.findall('[aeiouy]+',w)); n-=(w.endswith('e') and n>1 and not w.endswith('le')); return max(1,n)
def meas(f,m):
    y,sr=librosa.load(f,sr=None); z=librosa.resample(y,orig_sr=sr,target_sr=16000); s,_=m.transcribe(z,word_timestamps=True,language='en'); W=[w for q in s for w in q.words]; dur=W[-1].end-W[0].start
    gaps=[b.start-a.end for a,b in zip(W,W[1:])]; pau=[g for g in gaps if g>.18]; talk=dur-sum(pau); ns=sum(syl(w.word) for w in W)
    snd=parselmouth.Sound(y.astype(float),sr); p=snd.to_pitch(None,55,350).selected_array['frequency']; v=p[p>0]; md=np.median(v); st=12*np.log2(v/md); st=st[abs(st)<14]
    # melody inside phrases: spread of pitch in each 1.5 s window
    n=150; loc=[np.std(12*np.log2(q[q>0]/md)) for q in (p[i:i+n] for i in range(0,len(p)-n,75)) if (q>0).sum()>50]
    d=np.array([(w.end-w.start)/syl(w.word) for w in W[:-1]]); I=snd.to_intensity(60).values[0]; I=I[I>I.max()-30]; h=snd.to_harmonicity().values; h=h[h>-100]
    return dict(sec=round(len(y)/sr,1),wpm=round(60*len(W)/dur),syls=round(ns/talk,2),f0=round(float(md)),sd=round(float(st.std()),2),rng=round(float(np.percentile(st,95)-np.percentile(st,5)),1),loc=round(float(np.mean(loc)),2),slow=round(float(np.percentile(d,90)),2),npau=len(pau),pau=round(float(np.mean(pau)),2) if pau else 0,dyn=round(float(I.std()),1),hnr=round(float(h.mean()),1),txt=' '.join(w.word.strip() for w in W))
if __name__=='__main__':
    m=WhisperModel('small.en',device='cpu',compute_type='int8',cpu_threads=2)
    for f in sys.argv[1:]:
        r=meas(f,m); t=r.pop('txt'); print(os.path.basename(f)[:-4].ljust(10),' '.join(f'{k} {v}' for k,v in r.items())); print('    ',t) if os.environ.get('TXT') else None
