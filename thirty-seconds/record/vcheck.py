"""vcheck.py TAKE [ids]: transcribe takes, score them against the script, align script words to audio times."""
import sys,glob,re,json,os,difflib,numpy as np,librosa,parselmouth
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,os.path.dirname(HERE)); OUT=os.environ.get("TAKES","takes"); os.makedirs(OUT,exist_ok=True)
from narration import BEATS
from faster_whisper import WhisperModel
take=sys.argv[1]; ids=sys.argv[2:]; W=WhisperModel(os.environ.get("ASR","distil-large-v3"),device="cpu",compute_type="int8",cpu_threads=int(os.environ.get("TH","2")))
NUM={"30":"thirty","2":"two","1":"one","3":"three","4":"four","5":"five","10":"ten","27":"twentyseven","29":"twentynine","28":"twentyeight","70":"seventy","50":"fifty","60":"sixty","100":"hundred","2880":"twothousandeighthundredandeighty","880":"eighthundredandeighty","200":"twohundred","25":"twentyfive","20":"twenty","9":"nine","18":"eighteen","28%":"twentyeightpercent"}
def nz(w): w=re.sub(r"[^\w']","",w.lower().replace("’","'")).replace("'",""); return NUM.get(w,w)
def do(i,text):
    p=f"{OUT}/{i}_{take}.wav"
    if not os.path.exists(p): return None
    x,sr=librosa.load(p,sr=16000); segs,_=W.transcribe(x,language="en",word_timestamps=True,beam_size=4,condition_on_previous_text=False,initial_prompt=None)
    hw=[(w.word.strip(),w.start,w.end) for s in segs for w in s.words]; sw=text.split(); a=[nz(w) for w in sw]; b=[nz(w[0]) for w in hw]
    sm=difflib.SequenceMatcher(None,a,b,autojunk=False); T=[None]*len(sw); bad=[]
    for tag,i0,i1,j0,j1 in sm.get_opcodes():
        if tag=="equal":
            for k in range(i1-i0): T[i0+k]=(hw[j0+k][1],hw[j0+k][2])
        else:
            if "".join(a[i0:i1])!="".join(b[j0:j1]): bad.append((" ".join(sw[i0:i1])," ".join(h[0] for h in hw[j0:j1])))
            if i1>i0 and j1>j0:
                t0,t1=hw[j0][1],hw[j1-1][2]; c=np.cumsum([0]+[len(q)+1 for q in a[i0:i1]]); c=c/c[-1]
                for k in range(i1-i0): T[i0+k]=(t0+(t1-t0)*c[k],t0+(t1-t0)*c[k+1])
    # fill gaps
    for k in range(len(T)):
        if T[k] is None: pv=T[k-1][1] if k else 0; nx=next((q[0] for q in T[k+1:] if q),len(x)/16000); T[k]=(pv,max(pv+.05,min(nx,pv+.4)))
    s=parselmouth.Sound(x,16000); f=s.to_pitch(0.01,60,300).selected_array['frequency']; f=f[f>0]; dur=len(x)/16000; sp=T[-1][1]-T[0][0]
    gaps=[T[k+1][0]-T[k][1] for k in range(len(T)-1)]
    return dict(id=i,dur=dur,words=[[w,round(t[0],3),round(t[1],3)] for w,t in zip(sw,T)],bad=bad,wpm=len(sw)/sp*60,f0=float(np.median(f)) if len(f) else 0,sd=float(np.std(12*np.log2(f/np.median(f)))) if len(f) else 0,maxgap=max(gaps) if gaps else 0,hear=" ".join(h[0] for h in hw))
if __name__=="__main__":
    out=[]
    for i,t,_ in BEATS:
        if ids and i not in ids: continue
        if not ids and os.path.exists(f"{OUT}/{i}_{take}.json"): continue
        r=do(i,t)
        if r is None: continue
        json.dump(r,open(f"{OUT}/{i}_{take}.json","w")); out.append(r); print(f"{i:4s} {r['dur']:5.1f}s {r['wpm']:4.0f}wpm f0 {r['f0']:4.0f} sd {r['sd']:3.1f} gap {r['maxgap']:.2f}",("BAD "+str(r['bad'])) if r['bad'] else "ok",flush=True)
    if out: print("words/min overall",round(sum(len(r['words']) for r in out)/sum(r['dur'] for r in out)*60),"total",round(sum(r['dur'] for r in out),1))
