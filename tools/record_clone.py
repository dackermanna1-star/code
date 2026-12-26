"""Records a short's whole script in one go with the second narrator, a synthetic voice (assets/voice/narrator2.*), and finds the time of every word.
Nothing is stretched, spliced or re-spaced: the take is used as he read it. usage: FILM=name record_clone.py TAKES_DIR SEED [SEED ...]   -> take_SEED.wav, take_SEED.json
CALM=1 keeps his voice but not the quick delivery of the sample: about a quarter slower. narration.READ, if there is one, marks where he takes his time.
needs: pip install qwen-tts torch torchaudio transformers soundfile"""
import sys,os,re,json,time,torch,torchaudio,numpy as np,soundfile as sf
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0,ROOT+'/src'); import film; import narration; from narration import LINES,say; READ=getattr(narration,'READ',{})
from qwen_tts import Qwen3TTSModel
from transformers import Wav2Vec2ForCTC,Wav2Vec2Processor
from huggingface_hub import snapshot_download
D=sys.argv[1]; torch.set_num_threads(int(os.environ.get('NT','4')))
def split(t): return re.split(r'(?<=[.?!])(?<!\.\.)\s+',t)
TEXT='\n\n'.join(x for l in LINES for x in split(say(READ.get(l[0],l[1]))))                        # an empty line wherever he should pause
m=Qwen3TTSModel.from_pretrained(snapshot_download('Qwen/Qwen3-TTS-12Hz-1.7B-Base'),device_map='cpu',dtype=torch.bfloat16)
voice=m.create_voice_clone_prompt(ref_audio=sf.read(ROOT+'/assets/voice/narrator2.wav'),ref_text=open(ROOT+'/assets/voice/narrator2.txt').read().strip(),x_vector_only_mode=bool(int(os.environ.get('CALM','0'))))
A='facebook/wav2vec2-base-960h'; pr=Wav2Vec2Processor.from_pretrained(A); al=Wav2Vec2ForCTC.from_pretrained(A).eval(); V=pr.tokenizer.get_vocab(); clean=lambda w:re.sub(r"[^A-Z']","",w.upper())
for seed in map(int,sys.argv[2:]):
    t0=time.time(); torch.manual_seed(seed); w,sr=m.generate_voice_clone(text=TEXT,language='English',voice_clone_prompt=voice,max_new_tokens=int(12.5*(len(TEXT)/9+15))); x=np.asarray(w[0],np.float32); sf.write(f'{D}/take_{seed}.wav',x,sr)
    y=torchaudio.functional.resample(torch.tensor(x),sr,16000); tok=[]; own=[]; W=[]
    with torch.no_grad(): lp=al(pr(y.numpy(),sampling_rate=16000,return_tensors='pt').input_values).logits.log_softmax(-1)
    for i,t,_ in LINES:
        for wd in t.split():
            if tok: tok.append(V['|']); own.append(-1)
            for ch in clean(say(wd)): tok.append(V[ch]); own.append(len(W))
            W.append([i,wd])
    a,s=torchaudio.functional.forced_align(lp,torch.tensor([tok]),blank=V['<pad>']); sp=torchaudio.functional.merge_tokens(a[0],s[0].exp(),blank=V['<pad>']); q=len(y)/16000/lp.shape[1]; R=[]
    for k,(i,wd) in enumerate(W): z=[p for p,o in zip(sp,own) if o==k]; R.append([i,wd,round(z[0].start*q,3),round(z[-1].end*q,3),round(float(np.mean([p.score for p in z])),2)])
    json.dump(R,open(f'{D}/take_{seed}.json','w')); print(f'seed {seed}: {len(x)/sr:.1f}s of sound in {time.time()-t0:.0f}s; last word ends {R[-1][3]}; mean confidence {np.mean([r[4] for r in R]):.2f}',flush=True)
print('DONE',flush=True)
