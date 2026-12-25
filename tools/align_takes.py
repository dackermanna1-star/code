"""Forced alignment of the spoken text to each take -> word start/end times. Run inside TAKES_DIR: [FILM=name] align_takes.py TAKE -> align_tN.json"""
import sys,glob,json,re,os,torch,torchaudio,soundfile as sf,numpy as np
sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/src'); import film; from narration import LINES,SAY,say
from transformers import Wav2Vec2ForCTC,Wav2Vec2Processor
torch.set_num_threads(int(os.environ.get('NT','1')))
P='facebook/wav2vec2-base-960h'
pr=Wav2Vec2Processor.from_pretrained(P); m=Wav2Vec2ForCTC.from_pretrained(P).eval(); V=pr.tokenizer.get_vocab()
take=sys.argv[1]; out=f'align_t{take}.json'; R=json.load(open(out)) if os.path.exists(out) else {}
clean=lambda w:re.sub(r"[^A-Z']","",w.upper().replace('Ö','O').replace('Ó','O'))
for i,t,_ in LINES:
    f=f'takes/{i}_t{take}.wav'
    if i in R or not os.path.exists(f): continue
    y,sr=sf.read(f,dtype='float32'); y=torchaudio.functional.resample(torch.tensor(y),sr,16000)
    with torch.no_grad(): lp=m(pr(y.numpy(),sampling_rate=16000,return_tensors='pt').input_values).logits.log_softmax(-1)
    ws=t.split(); sp=[clean(say(w)) for w in ws]; tok=[]; own=[]
    for k,s in enumerate(sp):
        if tok: tok.append(V['|']); own.append(-1)
        for ch in s: tok.append(V[ch]); own.append(k)
    a,s_=torchaudio.functional.forced_align(lp,torch.tensor([tok]),blank=V['<pad>']); sp_=torchaudio.functional.merge_tokens(a[0],s_[0].exp(),blank=V['<pad>'])
    q=len(y)/16000/lp.shape[1]; W=[]
    for k,w in enumerate(ws):
        z=[p for p,o in zip(sp_,own) if o==k]; W.append([w,round(z[0].start*q,3),round(z[-1].end*q+.02,3),round(float(np.mean([p.score for p in z])),2)] if z else [w,None,None,0])
    R[i]=W; json.dump(R,open(out,'w'))
print('aligned',len(R)); low=[(i,w[0],w[1],w[3]) for i,W in R.items() for w in W if w[3]<.45]; print(len(low),low[:40])
