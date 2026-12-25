"""Records the narration with Qwen3-TTS (runs on a CPU, slowly). The narrator is a synthetic voice designed from a written description; assets/voice/ holds the sample.
Each passage is spoken in one go: the voice continues from the sample while following a written direction and mood, and the result is cut into lines by forced alignment.
usage: [FILM=name] record.py TAKES_DIR TAKE [passage numbers]     needs: pip install qwen-tts torch torchaudio transformers soundfile"""
import torch,torchaudio,time,soundfile as sf,glob,sys,os,re,json,numpy as np
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0,ROOT+'/src'); import film; import narration as film_script; from narration import LINES,PASSAGES,say
from mood import VOICE,MOOD
torch.set_num_threads(int(os.environ.get('NT','4'))); D=sys.argv[1]; os.makedirs(D+'/takes',exist_ok=True); take=int(sys.argv[2]); RT=open(ROOT+'/assets/voice/narrator.txt').read().strip(); only=[int(x) for x in sys.argv[3].split(',')] if len(sys.argv)>3 else None; T={i:t for i,t,_ in LINES}
G=[(k,p) for k,p in enumerate(PASSAGES) if (only is None or k in only) and not all(os.path.exists(f'{D}/takes/{i}_t{take}.wav') for i in p)]
from qwen_tts import Qwen3TTSModel
from transformers import Wav2Vec2ForCTC,Wav2Vec2Processor
from huggingface_hub import snapshot_download
P=snapshot_download('Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign'); A='facebook/wav2vec2-base-960h'        # a folder on disk, so it also works offline
m=Qwen3TTSModel.from_pretrained(P,device_map='cpu',dtype=torch.bfloat16); pr2=Wav2Vec2Processor.from_pretrained(A); al=Wav2Vec2ForCTC.from_pretrained(A).eval(); V=pr2.tokenizer.get_vocab()
y,sr0=sf.read(ROOT+'/assets/voice/narrator.wav',dtype='float32'); code=m.model.speech_tokenizer.encode([y],sr=sr0).audio_codes[0]; print('ref',len(y)/sr0,code.shape,flush=True)
m.model.generate_speaker_prompt=lambda p:[None]*len(p['ref_code'])          # the design model has no speaker table: identity comes from the sample itself
clean=lambda w:re.sub(r"[^A-Z']","",w.upper().replace('Ö','O').replace('Ó','O')); rid=m._tokenize_texts([m._build_ref_text(RT+' ')])[0]
# the first line after the sample tends to be rushed, so the line before it is spoken too and then cut off
O=[l[0] for l in LINES]; lead=lambda g:[O[O.index(g[0])-1]]+g if os.environ.get('LEADIN','1')=='1' and O.index(g[0])>0 else list(g)
SLOW=getattr(film_script,"SLOW",{})                                    # lines that need written pauses to be spoken slowly enough
txt=lambda i:SLOW.get(i) or say(T[i])
def speak(texts,dirs,mx):
    n=len(texts); vp=dict(ref_code=[code]*n,icl_mode=[True]*n,x_vector_only_mode=[False]*n,ref_spk_embedding=[None]*n)
    c,_=m.model.generate(input_ids=m._tokenize_texts([m._build_assistant_text(t) for t in texts]),instruct_ids=[m._tokenize_texts([m._build_instruct_text(d)])[0] for d in dirs],ref_ids=[rid]*n,voice_clone_prompt=vp,languages=['English']*n,non_streaming_mode=os.environ.get('NS','1')=='1',**m._merge_generate_kwargs(max_new_tokens=mx))
    w,sr=m.model.speech_tokenizer.decode([{'audio_codes':torch.cat([code,q.to(code.device)],0)} for q in c]); return [np.asarray(x,np.float32)[int(len(code)/(len(code)+len(q))*len(x)):] for x,q in zip(w,c)],sr
B=int(os.environ.get('BS','7')); G.sort(key=lambda g:sum(len(T[i]) for i in g[1])); nb=-(-len(G)//B)
for bi in range(0,len(G),B):
    b=G[bi:bi+B]; b=[(k,lead(g),g) for k,g in b]; tx=['\n\n'.join(txt(i) for i in g) for _,g,_ in b]; torch.manual_seed(901*take+b[0][0]); t0=time.time()
    w,sr=speak(tx,[VOICE+' '+MOOD.get(k,'') for k,_,_ in b],int(12.5*(max(map(len,tx))/8.0+8)))
    for (pk,g,own_),x in zip(b,w):
        sf.write(f'{D}/takes/P{pk}_t{take}.wav',x,sr); y=torchaudio.functional.resample(torch.tensor(x),sr,16000)
        with torch.no_grad(): lp=al(pr2(y.numpy(),sampling_rate=16000,return_tensors='pt').input_values).logits.log_softmax(-1)
        tok=[];own=[]
        for i in g:
            for wd in T[i].split():
                if tok: tok.append(V['|']); own.append(None)
                for ch in clean(say(wd)): tok.append(V[ch]); own.append(i)
        try: a,s=torchaudio.functional.forced_align(lp,torch.tensor([tok]),blank=V['<pad>'])
        except Exception as e: print('ALIGN FAIL',pk,round(len(x)/sr,1),str(e)[:80],flush=True); continue
        sp=torchaudio.functional.merge_tokens(a[0],s[0].exp(),blank=V['<pad>']); q=len(y)/16000/lp.shape[1]
        bd={i:(min(p.start for p,o in zip(sp,own) if o==i)*q,max(p.end for p,o in zip(sp,own) if o==i)*q) for i in g}
        cut=[0.0]+[bd[g[k]][1]+min(.36,.5*max(0,bd[g[k+1]][0]-bd[g[k]][1])) for k in range(len(g)-1)]+[len(x)/sr]
        for k,i in enumerate(g):
            if i in own_: sf.write(f'{D}/takes/{i}_t{take}.wav',x[int(cut[k]*sr):int(cut[k+1]*sr)],sr)
        print('P',pk,'+'.join(g),round(len(x)/sr,1),'s gaps',[round(bd[g[k+1]][0]-bd[g[k]][1],2) for k in range(len(g)-1)],'conf',round(float(np.mean([p.score for p in sp])),2),flush=True)
    n=sum(len(x) for x in w)/sr; print(f'take {take} batch {bi//B+1}/{nb} {time.time()-t0:.0f}s for {n:.0f}s',flush=True)
print('DONE',take,flush=True)
