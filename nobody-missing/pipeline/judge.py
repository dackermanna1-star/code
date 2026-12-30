"""Pick the best take per line: words correct, sensible length, clean start and end; then trim, level and align."""
import sys,os,re,json,glob,difflib,numpy as np,soundfile as sf; sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/derry/t')
from lines import L,plain; from faster_whisper import WhisperModel; from scipy.signal import resample_poly
S='/tmp/claude-0/s/580219458783/scratchpad'; R=f'{S}/derry'; P=f'{R}/voices/asr.json'; A=json.load(open(P)) if os.path.exists(P) else {}; m=None
NUM={'40':'forty','911':'nine one one','9':'nine','7':'seven','2':'two','31':'thirty one','558':'five fifty eight','1958':'nineteen fifty eight','60':'sixty','10':'ten','6':'six','1':'one'}
def N(s):
    s=re.sub(r'(\d):(\d\d)',r'\1\2',s.lower()).replace('-',' ').replace('mm hm','mmhm'); w=[NUM.get(x,x) for x in re.sub(r'[^a-z0-9 ]','',s).split()]; s=' '.join(w)
    for a,b in (('mister','mr'),('okay','ok'),('memay','memmay'),('mammay','memmay'),('meme','memmay'),('yeah','yuh'),('yep','yuh'),('yup','yuh'),('horns','horn is'),('laser','laser')): s=s.replace(a,b)
    return s
def trim(x,sr,th=-42,pad=.025):
    n=int(sr*.01); e=np.array([np.sqrt((x[i:i+n]**2).mean()+1e-12) for i in range(0,len(x)-n,n)]); k=np.where(20*np.log10(e/e.max()+1e-9)>th)[0]; return x[max(0,int((k[0]*.01-pad)*sr)):min(len(x),int(((k[-1]+1)*.01+pad*2.4)*sr))]
def main():
    global m; J=[]
    for i,c,t in L: J+=[(f'{i}_{n}',c,t) for n in range(6)] if c=='all' else [(i,c,t)]
    D={}; bad=[]; os.makedirs(f'{R}/voices/final',exist_ok=True)
    for i,c,t in J:
        best=None
        for f in sorted(glob.glob(f'{R}/voices/takes/{i}__*.wav')):
            k=os.path.basename(f)[:-4]; x=None
            if k not in A:
                if m is None: m=WhisperModel(f'{S}/models/whisper',device='cpu',compute_type='int8',cpu_threads=4)
                x,sr=sf.read(f,dtype='float32'); s,_=m.transcribe(resample_poly(x,2,3).astype('float32'),language='en',beam_size=1,condition_on_previous_text=False,initial_prompt='Bobbie, Gus, Connie, Roberta Tibbetts, Pelletier, Coach Leavitt, Mr. Thibodeau, Kyle, Derry, Memmay.'); A[k]=[' '.join(q.text for q in s).strip(),len(x)/sr,float(np.abs(x).max())]
            txt,d,pk=A[k]; w=plain(t).split(); r=difflib.SequenceMatcher(None,N(plain(t)),N(txt)).ratio(); ex=len(w)*.4+.5+t.count('[p')*.6+(.5 if 'slow' in t else 0); sc=r-max(0,d-ex*1.7)*.1-max(0,ex*.45-d)*.3-(.5 if pk<.02 else 0)
            if best is None or sc>best[0]: best=(sc,k,r,txt,d)
        if not best: bad.append((i,'NO TAKE')); continue
        D[i]=[best[1],round(best[2],2),best[3],round(best[4],2)]; x,sr=sf.read(f'{R}/voices/takes/{best[1]}.wav',dtype='float32'); x=trim(x-x.mean(),sr); r=np.sqrt((x[np.abs(x)>.02*np.abs(x).max()]**2).mean()); x=x*(.13/r); x=np.clip(np.tanh(x*1.05)/1.05,-.97,.97); q=int(sr*.008); x[:q]*=np.linspace(0,1,q); x[-q:]*=np.linspace(1,0,q); sf.write(f'{R}/voices/final/{i}.wav',x,sr)
        if best[0]<.84: bad.append((i,round(best[0],2),plain(t)[:56],'->',best[3][:64],round(best[4],1)))
    json.dump(A,open(P,'w')); json.dump(D,open(f'{R}/voices/picks.json','w')); open(f'{R}/voices/weak.txt','w').write(' '.join(b[0] for b in bad)); print(len(D),'picked;',len(bad),'weak'); [print(*b) for b in bad]
main()
