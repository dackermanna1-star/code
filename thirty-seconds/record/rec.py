"""rec.py TAKE SEED [ids...]: record beats in the narrator's voice, in batches of similar length, into $TAKES.
REF=record/narrator_slower.flac gives a slower reading. Batches of 16 need about 7.5 GB of memory."""
import sys,time,glob,os,torch,soundfile as sf
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,os.path.dirname(HERE)); OUT=os.environ.get("TAKES","takes"); os.makedirs(OUT,exist_ok=True)
from narration import BEATS
from qwen_tts import Qwen3TTSModel
BS=int(os.environ.get("BS","8")); take,seed=sys.argv[1],int(sys.argv[2]); ids=sys.argv[3:]
T=open(f"{HERE}/narrator.txt").read().strip()
torch.set_num_threads(4)
m=Qwen3TTSModel.from_pretrained(os.environ.get("TTS","Qwen/Qwen3-TTS-12Hz-1.7B-Base"),device_map="cpu",dtype=torch.bfloat16)
p=m.create_voice_clone_prompt(ref_audio=os.environ.get("REF",f"{HERE}/narrator.flac"),ref_text=T)
REFN=int(p[0].ref_code.shape[0]); CTX=25; dec=m.model.speech_tokenizer.decode; import numpy as np; CLK=[0.0]
def lean(items,*a,**k):
    # the library re-synthesises the whole reference in front of every line; two seconds of context is enough
    t=time.time(); out=[]
    for it in items:
        c=it["audio_codes"][REFN-CTX:]; w,sr=dec([{"audio_codes":c}]); w=np.asarray(w[0]); spf=len(w)/c.shape[0]; out.append(np.concatenate([np.zeros(int(round((REFN-CTX)*spf)),w.dtype),w]))
    CLK[0]=time.time()-t; return out,sr
m.model.speech_tokenizer.decode=lean
todo=[(i,t) for i,t,_ in BEATS if (not ids or i in ids) and not os.path.exists(f"{OUT}/{i}_{take}.wav")]
todo.sort(key=lambda q:len(q[1]))
if os.environ.get('LIMIT'): todo=todo[:int(os.environ['LIMIT'])]
torch.manual_seed(seed)
for k in range(0,len(todo),BS):
    b=todo[k:k+BS]; t=time.time()
    w,sr=m.generate_voice_clone(text=[q[1] for q in b],language=["English"]*len(b),voice_clone_prompt=p,max_new_tokens=int(12.5*(max(len(q[1].split()) for q in b)*.60+4)))
    tot=0
    for (i,_),x in zip(b,w): sf.write(f"{OUT}/{i}_{take}.wav",x,sr); tot+=len(x)/sr
    print([q[0] for q in b],"audio",round(tot,1),"rtf",round((time.time()-t)/tot,2),"decode s",round(CLK[0]),"rss GB",round(int(open("/proc/self/statm").read().split()[1])*4096/1e9,1),flush=True)
