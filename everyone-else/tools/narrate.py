"""python narrate2.py TAKE [ids] [seed] [--ref A2|final]   natural speed, full-precision decoder, short lines recorded with the line before them"""
import torch, soundfile as sf, time, sys, os, re
sys.path.insert(0,'/home/user/code/everyone-else'); from script import SCRIPT; from narrate import SP
from qwen_tts import Qwen3TTSModel, Qwen3TTSTokenizer
torch.set_num_threads(4)
G=["a06 a07","b06 b07","d02 d03","e01 e02","e03 e04","e11 e12","f07 f08","g11 g12","h06 h07","h08 h09"]; G=[g.split() for g in G]
def spoken(t):
    for k,v in SP.items(): t=t.replace(k,v)
    s=re.split(r'(?<=[.?!]) ',t); o=s[0]
    for i,x in enumerate(s[1:]): o+=('.. ' if i%2 and o.endswith('.') and not o.endswith('..') else ' ')+x      # every other full stop becomes a longer rest
    return o
def items():
    T={i:t for i,t,_ in SCRIPT}; second={g[1]:g[0] for g in G}; first={g[0]:g for g in G}; r=[]
    for i,t,_ in SCRIPT:
        if i in second: continue
        g=first.get(i,[i]); r.append(("+".join(g),"\n\n".join(spoken(T[k]) for k in g)))
    return r
def model():
    p="../models/Qwen3-TTS-12Hz-1.7B-Base"; m=Qwen3TTSModel.from_pretrained(p,device_map="cpu",dtype=torch.bfloat16,attn_implementation="sdpa"); m.model.load_speech_tokenizer(Qwen3TTSTokenizer.from_pretrained(p+"/speech_tokenizer",device_map="cpu",dtype=torch.float32))
    st=m.model.speech_tokenizer; dec=st.decode
    def one(L,*a,**k):
        o=[]
        for x in L: w,sr=dec([x],*a,**k); o.append(w[0])
        return o,sr
    st.decode=one; return m
PR={}
def prompt(m,r):
    if r not in PR: PR[r]=m.create_voice_clone_prompt(ref_audio=f"aud/ref_{r}.wav",ref_text=open(f"aud/ref_{r}.txt").read().strip(),x_vector_only_mode=False)[0]
    return PR[r]
def run(m,b,out,refs,seed):
    torch.manual_seed(seed); t=time.time(); n=len(b); mx=int(max(len(x[1]) for x in b)/10.5*12.5*1.45)+50
    w,sr=m.generate_voice_clone(text=[x[1] for x in b],language=["English"]*n,voice_clone_prompt=[prompt(m,r) for r in refs],max_new_tokens=mx,temperature=1.0,top_p=1.0,top_k=60,subtalker_temperature=.95,subtalker_top_p=1.0)
    for (i,_),x in zip(b,w): sf.write(f"{out}/{i}.wav",x,sr)
    print([x[0] for x in b],'audio %.0fs took %.0fs'%(sum(len(x) for x in w)/sr,time.time()-t),flush=True)
if __name__=='__main__':
    a=sys.argv[1:]; ref="A2"
    if '--ref' in a: i=a.index('--ref'); ref=a[i+1]; del a[i:i+2]
    out=f'takes/{a[0]}'; os.makedirs(out,exist_ok=True); only=a[1].split(',') if len(a)>1 and a[1]!='all' else None; seed=int(a[2]) if len(a)>2 else 31
    it=[x for x in items() if (not only or set(x[0].split('+'))&set(only)) and not os.path.exists(f"{out}/{x[0]}.wav")]; it.sort(key=lambda x:len(x[1])); m=model(); B=10
    for k in range(0,len(it),B): run(m,it[k:k+B],out,[ref]*len(it[k:k+B]),seed+k)
