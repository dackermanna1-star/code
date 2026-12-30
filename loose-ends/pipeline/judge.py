"""Pick the best take of each line: ASR match first, then performance energy."""
import sys,os,re,json,glob,difflib,shutil,numpy as np,soundfile as sf; sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/tools')
from lines import L,plain; from faster_whisper import WhisperModel
R='/tmp/claude-0/s/580219458783/scratchpad'; P=f'{R}/voices/asr.json'; A=json.load(open(P)) if os.path.exists(P) else {}
m=None; n=lambda s:re.sub(r'[^a-z0-9 ]','',s.lower().replace('-',' ')).split()
FIX={'coe feen':'cofeen','cofine':'cofeen','co feen':'cofeen','coffeen':'cofeen','missus':'mrs','mister':'mr'}
def N(s):
    s=' '.join(n(s))
    for a,b in FIX.items(): s=s.replace(a,b)
    return s
os.makedirs(f'{R}/voices/pick',exist_ok=True); bad=[]; D=json.load(open(f'{R}/voices/picks.json')) if os.path.exists(f'{R}/voices/picks.json') else {}
for i,c,t in L:
    best=None
    for f in sorted(glob.glob(f'{R}/voices/takes/{i}_*.wav')):
        k=os.path.basename(f)[:-4]
        if k not in A:
            if m is None: m=WhisperModel(f'{R}/models/whisper',device='cpu',compute_type='int8',cpu_threads=4)
            x,sr=sf.read(f,dtype='float32'); from scipy.signal import resample_poly; s,_=m.transcribe(resample_poly(x,2,3).astype('float32'),language='en',beam_size=1,condition_on_previous_text=False,initial_prompt='Wendell, Denise, Gary, Craig, Barb, Harold, Karen, Coffin.')
            A[k]=[' '.join(q.text for q in s).strip(),len(x)/sr,float(np.abs(x).max())]
        txt,d,pk=A[k]; r=difflib.SequenceMatcher(None,N(plain(t)),N(txt)).ratio(); w=len(plain(t).split()); 
        over=max(0,d-(w*.62+2.2+t.count('[p')*1.1))*.12; sc=r-over-(0.5 if pk<.02 else 0)
        if best is None or sc>best[0]: best=(sc,k,r,txt,d)
    if best:
        D[i]=[best[1],round(best[2],2),best[3],round(best[4],2)]; shutil.copy(f'{R}/voices/takes/{best[1]}.wav',f'{R}/voices/pick/{i}.wav')
        if best[0]<.82: bad.append((i,round(best[0],2),plain(t)[:50],'->',best[3][:60],round(best[4],1)))
json.dump(A,open(P,'w')); json.dump(D,open(f'{R}/voices/picks.json','w')); open(f'{R}/voices/weak.txt','w').write(' '.join(b[0] for b in bad)); print(len(D),'picked;',len(bad),'weak'); [print(*b) for b in bad]
