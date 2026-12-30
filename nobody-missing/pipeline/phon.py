"""Phoneme-accurate lip sync: espeak phonemes force-aligned with a phoneme recogniser, blended with coarticulation into continuous mouth curves (one value per frame, on ones)."""
import sys, json, re, os, numpy as np, soundfile as sf
R='/tmp/claude-0/s/580219458783/scratchpad'; FPS=24; KEYS=('open','w','rnd','tu','tl','tg','press','jaw')
#            open   w    rnd  tu   tl   tg  press jaw
V=dict(sil=(0,.96,0,0,0,0,0,0),mbp=(0,.95,.05,0,0,0,1,0),fv=(.13,.98,0,1,0,0,0,.08),th=(.24,1,0,.8,.2,1,0,.2),s=(.21,1.08,0,1,1,0,0,.1),sh=(.29,.95,.5,.9,.9,0,0,.18),td=(.25,1.02,0,.9,.2,.6,0,.18),l=(.33,1.02,0,.6,0,1,0,.3),k=(.3,1,0,.5,.1,.2,0,.3),r=(.25,.95,.5,.4,.1,.2,0,.2),w=(.15,.85,1,0,0,0,0,.12),
 uu=(.27,.88,.92,0,0,.1,0,.25),oh=(.5,.92,.75,.1,0,.1,0,.5),aw=(.68,.95,.45,.2,0,.1,0,.7),ah=(.9,1.02,.05,.45,.1,.15,0,.95),uh=(.52,1.0,.05,.4,0,.15,0,.5),sch=(.36,1,.05,.4,0,.1,0,.3),ae=(.82,1.14,0,.7,.2,.2,0,.85),eh=(.56,1.1,0,.7,.2,.3,0,.55),ih=(.43,1.1,0,.8,.2,.3,0,.3),ee=(.4,1.2,0,.95,.3,.3,0,.2))
M={**{c:'mbp' for c in 'mbp'},**{c:'fv' for c in 'fv'},'θ':'th','ð':'th','s':'s','z':'s','ʃ':'sh','ʒ':'sh','tʃ':'sh','dʒ':'sh','t':'td','d':'td','n':'td','ɾ':'td','ʔ':'k','l':'l','əl':'l','k':'k','ɡ':'k','ŋ':'k','h':'k','x':'k','j':'ee','ɹ':'r','ɚ':'r','ɜː':'r','w':'w','uː':'uu','ʊ':'uu','oʊ':('oh','w'),'oː':'oh','oːɹ':('oh','r'),'ɔː':'aw','ɔ':'aw','ɔːɹ':('oh','r'),'ɑː':'ah','ɑːɹ':('ah','r'),'ɑ':'ah','ʌ':'uh','ɐ':'sch','ə':'sch','æ':'ae','ɛ':'eh','eɪ':('eh','ee'),'ɛɹ':('eh','r'),'ɪ':'ih','ᵻ':'ih','iː':'ee','i':'ee','iə':('ee','sch'),'ɪɹ':('ih','r'),'ʊɹ':('uu','r'),'aɪ':('ah','ee'),'aɪɚ':('ah','r'),'aɪə':('ah','sch'),'aʊ':('ah','w'),'ɔɪ':('oh','ee')}
_b=None
def phones(text):
    global _b
    if _b is None:
        import espeakng_loader; from phonemizer.backend.espeak.wrapper import EspeakWrapper as W; W.set_library(espeakng_loader.get_library_path()); W.set_data_path(espeakng_loader.get_data_path()); from phonemizer.backend import EspeakBackend; _b=EspeakBackend('en-us',with_stress=True,preserve_punctuation=False,words_mismatch='ignore')
    from phonemizer.separator import Separator
    o=[]
    for wd in _b.phonemize([text],separator=Separator(phone=' ',word=' | '),strip=False)[0].split('|'):
        for p in wd.split(): st='ˈ' in p; p=p.replace('ˈ','').replace('ˌ',''); p and o.append((p,st))
    return o
class Aligner:
    def __init__(s):
        import torch; from transformers import Wav2Vec2ForCTC; d=f'{R}/models/phon'; s.t=torch; s.m=Wav2Vec2ForCTC.from_pretrained(d).eval(); s.v=json.load(open(d+'/vocab.json'))
    def ids(s,p):
        if p in s.v: return [s.v[p]]
        q={'ɾ':'ɾ','oːɹ':'oːɹ','əl':'əl'}.get(p,p); o=[]; i=0
        while i<len(q):
            for n in (3,2,1):
                if q[i:i+n] in s.v: o.append(s.v[q[i:i+n]]); i+=n; break
            else: i+=1
        return o
    def align(s,x,sr,text):
        import torchaudio; t=s.t; y=torchaudio.functional.resample(t.tensor(x,dtype=t.float32),sr,16000); y=(y-y.mean())/(y.std()+1e-6)
        with t.inference_mode(): em=t.log_softmax(s.m(y[None]).logits[0],-1)[None]
        P=phones(text); tg=[]; own=[]
        for k,(p,st) in enumerate(P):
            for q in s.ids(p): tg.append(q); own.append(k)
        al,sc=torchaudio.functional.forced_align(em,t.tensor([tg]),blank=0); sp=torchaudio.functional.merge_tokens(al[0],sc[0].exp()); r=len(x)/sr/em.shape[1]; o={}
        for z,k in zip(sp,own): a,b,c=o.get(k,(9e9,0,0)); o[k]=(min(a,z.start*r),max(b,z.end*r),max(c,float(z.score)))
        return [(P[k][0],P[k][1],*o[k]) for k in sorted(o)]
def curves(x,sr,seq):
    d=len(x)/sr; SR=240; n=int(d*SR)+1; h=int(sr*.02); e=np.array([np.sqrt((x[max(0,int(i*sr/SR)-h):int(i*sr/SR)+h]**2).mean()+1e-10) for i in range(n)]); e=e/(np.percentile(e,95)+1e-9)
    X=np.tile(np.array(V['sil'],float),(n,1)); B=[]
    for j,(p,st,a,b,c) in enumerate(seq):
        nx=seq[j+1][2] if j+1<len(seq) else d; k=M.get(p) or M.get(p[:1],'sch'); k=k if isinstance(k,tuple) else (k,); cons=k[0] in('mbp','fv','th','s','sh','td','l','k','r','w') and len(k)==1; end=min(nx,max(b,a+.05)+(.09 if cons else .24)); a0=a-(.03 if cons else .015)
        for m,q in enumerate(k): u0=a0+(end-a0)*m/len(k); u1=a0+(end-a0)*(m+1)/len(k); X[max(0,int(u0*SR)):max(0,int(u1*SR))]=V[q]
        if st: B.append(round((a+min(b,a+.1))/2,3))
    q=np.clip((e-.035)/.07,0,1)[:,None]; sil=np.array(V['sil'],float); lip=X[:,6:7]; X=np.where(lip>.5,X,sil+(X-sil)*q); X[:,[0,7]]*=np.clip(.62+.5*e,.5,1.18)[:,None]
    g=np.exp(-.5*(np.arange(-24,25)/(.021*SR))**2); g/=g.sum(); Y=np.stack([np.convolve(np.pad(X[:,i],24,'edge'),g,'valid') for i in range(8)],1)
    top=np.percentile(Y[:,0][q[:,0]>.5],92) if (q>.5).any() else 1; k=float(np.clip(.8/max(top,.05),1,1.75)); Y[:,0]=np.where(Y[:,0]*k>.85,.85+(Y[:,0]*k-.85)*.4,Y[:,0]*k); Y[:,7]=np.minimum(Y[:,7]*(1+(k-1)*.7),1.1)   # quiet lines still get a cartoon-sized mouth
    for j,(p,st,a,b,c) in enumerate(seq):                                    # lips must really meet on m, b, p
        if p in('m','b','p'): t=np.arange(n)/SR; w=np.exp(-.5*((t-(a+b)/2)/.028)**2); Y[:,0]*=1-w; Y[:,7]*=1-w*.8; Y[:,6]=np.maximum(Y[:,6],w)
    F=int(np.ceil(d*FPS)); I=np.clip(((np.arange(F)/FPS+.03)*SR).astype(int),0,n-1); env=np.array([e[min(int(i/FPS*SR),n-1)] for i in range(F)]); return Y[I],env,B
if __name__=='__main__':
    import importlib; sys.path.insert(0,f'{R}/derry/t'); from lines import L,plain
    A=Aligner(); D={}; P=f'{R}/derry/voices/lip.json'; D=json.load(open(P)) if os.path.exists(P) else {}; only=set(sys.argv[1:])
    for i,c,t in L:
        f=f'{R}/derry/voices/final/{i}.wav'
        if not os.path.exists(f) or (only and i not in only): continue
        x,sr=sf.read(f,dtype='float32'); s=A.align(x,sr,plain(t)); Y,e,B=curves(x,sr,s); D[i]=dict(dur=round(len(x)/sr,3),m=[[round(float(v),2) for v in r] for r in Y],env=[round(float(v),2) for v in e],beats=B,seq=[(p,round(a,2),round(b,2)) for p,st,a,b,c in s])
    json.dump(D,open(P,'w')); print(len(D),'lines',round(sum(d['dur'] for d in D.values()),1),'s')
