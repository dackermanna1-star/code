"""Lip-sync: trim+level each take, force-align letters to audio, emit per-frame visemes and envelopes."""
import torch,torchaudio,json,os,re,sys,numpy as np,soundfile as sf
sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/tools')
from lines import L,plain
R='/tmp/claude-0/s/580219458783/scratchpad'; FPS=24
b=torchaudio.pipelines.WAV2VEC2_ASR_BASE_960H; m=b.get_model().eval(); lab={c:i for i,c in enumerate(b.get_labels())}
V={**{c:'open' for c in 'AH'},**{c:'small' for c in 'ELNTDSZCKGXJR'},**{c:'teeth' for c in 'IYFV'},**{c:'round' for c in 'OUWQ'},**{c:'closed' for c in 'MBP'}}
def trim(x,sr,th=-44,pad=.03):
    n=int(sr*.01); e=np.array([np.sqrt((x[i:i+n]**2).mean()+1e-12) for i in range(0,len(x)-n,n)]); db=20*np.log10(e/e.max()+1e-9)
    k=np.where(db>th)[0]; a=max(0,int((k[0]*.01-pad)*sr)); z=min(len(x),int(((k[-1]+1)*.01+pad*2)*sr)); return x[a:z]
def viseme(x,sr,text):
    env=np.array([np.sqrt((x[int(i*sr/FPS):int((i+1)*sr/FPS)]**2).mean()+1e-12) for i in range(int(np.ceil(len(x)/sr*FPS)))])
    ref=np.percentile(env,92)+1e-9; env=np.clip(env/ref,0,1.3); k=np.array([.2,.6,.2]); senv=np.convolve(np.convolve(env,k,'same'),np.ones(5)/5,'same')
    n=len(env); vis=['closed']*n
    words=re.sub(r"[^A-Z' ]",'',text.upper().replace('-',' ')).split(); chars='|'.join(words)
    ok=False
    if chars:
        with torch.inference_mode(): em=torch.log_softmax(m(torchaudio.functional.resample(torch.tensor(x,dtype=torch.float32),sr,16000)[None])[0],-1)
        tg=torch.tensor([[lab[c] for c in chars if c in lab]])
        try:
            al,sc=torchaudio.functional.forced_align(em,tg,blank=0); sp=torchaudio.functional.merge_tokens(al[0],sc[0].exp()); r=len(x)/sr/em.shape[1]; labs=b.get_labels(); ok=True
            T=[(t.start*r,t.end*r,labs[t.token]) for t in sp]
            for j,(s,e,c) in enumerate(T):
                if c not in V: continue
                nx=T[j+1][0] if j+1<len(T) else e+.12; e2=min(max(e,nx),s+.22)
                for f in range(int(s*FPS),min(n,int(np.ceil(e2*FPS)))): vis[f]=V[c]
        except Exception as ex: print('align fail',text[:30],ex)
    if not ok:
        for f in range(n): vis[f]='wide' if env[f]>.5 else 'open' if env[f]>.2 else 'closed'
    for f in range(n):
        if env[f]<.07: vis[f]='closed'
        elif vis[f]=='open' and env[f]>.75: vis[f]='wide'
        elif vis[f]=='closed' and env[f]>.8: vis[f]='small'
    for f in range(0,n-1,2): vis[f+1]=vis[f]            # on twos
    return vis,[round(float(v),3) for v in env],[round(float(v),3) for v in senv]
def process(i,text,src,dst):
    x,sr=sf.read(src,dtype='float32'); x=x if x.ndim==1 else x.mean(1); x=trim(x-x.mean(),sr)
    r=np.sqrt((x[np.abs(x)>.02*np.abs(x).max()]**2).mean()); x=x*(.13/r); x=np.tanh(x*1.05)/1.05*.98; x=np.clip(x,-.97,.97)
    f=int(sr*.008); x[:f]*=np.linspace(0,1,f); x[-f:]*=np.linspace(1,0,f); sf.write(dst,x,sr)
    v,e,s=viseme(x,sr,text); return dict(dur=len(x)/sr,vis=v,env=e,senv=s)
if __name__=='__main__':
    os.makedirs(f'{R}/voices/final',exist_ok=True); P=f'{R}/voices/lip.json'; D=json.load(open(P)) if os.path.exists(P) else {}
    only=set(sys.argv[1:])
    for i,c,t in L:
        s=f'{R}/voices/pick/{i}.wav'
        if not os.path.exists(s) or (only and i not in only): continue
        D[i]=process(i,plain(t),s,f'{R}/voices/final/{i}.wav')
    json.dump(D,open(P,'w')); print(len(D),'lines',round(sum(d['dur'] for d in D.values()),1),'s speech')
