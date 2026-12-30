"""Batched CPU inference for Higgs TTS 3 (Qwen3-4B backbone + 8-codebook delay pattern)."""
import torch, json, time, sys, os, numpy as np, soundfile as sf
from safetensors import safe_open
from transformers import Qwen3Config, Qwen3Model, AutoTokenizer, DynamicCache
from transformers.models.higgs_audio_v2_tokenizer import HiggsAudioV2TokenizerConfig, HiggsAudioV2TokenizerModel
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import fastcpu as fc
ROOT='/tmp/claude-0/s/580219458783/scratchpad/models/higgs'
BOC,EOC,N,V=1024,1025,8,1026
P='tied.embedding.modality_embeddings.0.'
class Higgs:
    def __init__(s):
        t0=time.time()
        cfg=json.load(open(f'{ROOT}/config.json'))['text_config']; cfg['vocab_size']=8
        c=Qwen3Config(**{k:v for k,v in cfg.items() if not k.startswith('_')}); c._attn_implementation='sdpa'
        with torch.device('meta'): s.m=Qwen3Model(c)
        sd={}; cod={}
        with safe_open(f'{ROOT}/model.safetensors','pt') as f:
            for k in f.keys():
                if k.startswith('body.'): sd[k[5:]]=f.get_tensor(k)
                elif k==P+'embedding.weight': s.aemb=f.get_tensor(k)
                elif k.startswith(P+'model.'): cod[k[len(P)+6:]]=f.get_tensor(k).float()
                elif k=='tied.embedding.text_embedding.weight': s.temb=f.get_tensor(k)
                elif k=='tied.head.modality_heads.0.weight': s.ahead=f.get_tensor(k)
        sd['embed_tokens.weight']=torch.zeros(8,2560,dtype=torch.bfloat16)
        s.m.load_state_dict(sd,assign=True,strict=True)
        s.m.rotary_emb=type(s.m.rotary_emb)(c)
        s.m.eval(); s.dt=torch.bfloat16
        if not fc.AMX: print('int8 layers',fc.int8(s.m),flush=True); s.dt=torch.float32; sd=None; s.aemb=s.aemb.float(); s.ahead=s.ahead.float()
        s.codec=HiggsAudioV2TokenizerModel(HiggsAudioV2TokenizerConfig(acoustic_model_config={'codebook_dim':8,'codebook_size':1024,'decoder_hidden_size':1024,'downsampling_ratios':[8,5,4,2,3],'encoder_hidden_size':64,'hidden_size':256,'hop_length':960,'model_type':'dac','n_codebooks':9,'sampling_rate':16000,'upsampling_ratios':[8,5,4,2,3]})).eval()
        r=s.codec.load_state_dict(cod,strict=False)
        print('codec missing',r.missing_keys[:6],len(r.missing_keys),'unexpected',r.unexpected_keys[:6],len(r.unexpected_keys))
        s.tok=AutoTokenizer.from_pretrained(ROOT); a=s.tok.get_added_vocab(); s.a=a
        s.off=torch.arange(N)*V
        print('loaded',round(time.time()-t0,1),'s',flush=True)
    def emb_audio(s,codes): return torch.nn.functional.embedding(codes+s.off,s.aemb).sum(-2)
    @torch.inference_mode()
    def encode(s,wav,sr):
        import torchaudio
        w=torch.as_tensor(wav,dtype=torch.float32)
        if w.ndim>1: w=w.mean(-1)
        w=torchaudio.functional.resample(w,sr,24000)
        c=s.codec.encode(w[None,None],return_dict=False)
        if isinstance(c,tuple): c=c[0]
        return c.reshape(-1,c.shape[-1])[:N].T.long()
    def delay(s,c):
        T=c.shape[0]; d=torch.full((T+N-1,N),EOC)
        for i in range(N): d[:i,i]=BOC; d[i:i+T,i]=c[:,i]
        return d
    def prompt(s,text,ref=None,ref_text=None):
        E=lambda ids: torch.nn.functional.embedding(torch.tensor(ids),s.temb).to(s.dt)
        enc=lambda t:s.tok.encode(t,add_special_tokens=False)
        parts=[E([s.a['<|tts|>']])]
        if ref is not None:
            if ref_text: parts.append(E([s.a['<|ref_text|>']]+enc(ref_text)))
            parts+= [E([s.a['<|ref_audio|>']]), s.emb_audio(s.delay(ref))]
        parts.append(E([s.a['<|text|>']]+enc(text)+[s.a['<|audio|>']]))
        return torch.cat(parts)
    @torch.inference_mode()
    def gen(s,items,temperature=0.8,top_k=50,max_new=500,seed=0,verbose=True):
        """items: list of (text, ref_codes|None, ref_text|None). returns list of wavs"""
        g=torch.Generator().manual_seed(seed); t0=time.time()
        pr=[s.prompt(*i) for i in items]; B=len(pr); L=max(p.shape[0] for p in pr)
        x=torch.zeros(B,L,2560,dtype=s.dt); mask=torch.zeros(B,L+max_new+1,dtype=torch.long)
        for i,p in enumerate(pr): x[i,L-len(p):]=p; mask[i,L-len(p):]=1
        plen=torch.tensor([len(p) for p in pr]); pos=(mask[:,:L].cumsum(-1)-1).clamp(min=0)
        cache=DynamicCache()
        delay=torch.zeros(B,dtype=torch.long); rem=torch.full((B,),-1); done=torch.zeros(B,dtype=torch.bool)
        out=[[] for _ in range(B)]; q=torch.arange(N)
        for step in range(max_new):
            h=s.m(inputs_embeds=x,attention_mask=mask[:,:L+step],position_ids=pos,past_key_values=cache,use_cache=True).last_hidden_state[:,-1]
            lg=torch.nn.functional.linear(h,s.ahead).float().view(B,N,V)
            active=q[None]<(delay+1).clamp(max=N)[:,None]
            lg[:,:,BOC]=-1e9; lg[:,1:,EOC]=-1e9
            lg[:,:,:]=lg/temperature
            if top_k:
                kth=lg.topk(top_k,-1).values[...,-1:]; lg=lg.masked_fill(lg<kth,-1e9)
            c=torch.multinomial(lg.softmax(-1).view(-1,V),1,generator=g).view(B,N)
            c=torch.where(active,c,torch.full_like(c,BOC))
            for b in range(B):
                if done[b]: c[b]=EOC; continue
                if rem[b]>=0:
                    k=N-int(rem[b]); c[b,:k]=EOC; rem[b]-=1
                    if rem[b]<=0: done[b]=True
                elif c[b,0]==EOC: rem[b]=N-1
                out[b].append(c[b].clone())
                if delay[b]<N-1: delay[b]+=1
            if done.all(): break
            x=s.emb_audio(c)[:,None]; pos=(plen+step)[:,None]; mask[:,L+step]=1
        t1=time.time(); wavs=[]
        for o in out:
            d=torch.stack(o); T=d.shape[0]-(N-1)
            if T<2: wavs.append(np.zeros(2400,dtype='float32')); continue
            codes=torch.stack([d[i:i+T,i] for i in range(N)])
            bad=(codes>=1024).any(0); 
            if bad.any(): codes=codes[:,:int(bad.nonzero()[0])]
            if codes.shape[1]<2: wavs.append(np.zeros(2400,dtype='float32')); continue
            a=s.codec.decode(codes[None]); a=getattr(a,'audio_values',a); a=a[0] if isinstance(a,tuple) else a
            wavs.append(a.reshape(-1).numpy())
        tot=sum(len(w) for w in wavs)/24000
        if verbose: print(f'batch {B}: {step+1} steps {t1-t0:.1f}s, codec {time.time()-t1:.1f}s, audio {tot:.1f}s, RTF {(time.time()-t0)/max(tot,.1):.2f}',flush=True)
        return wavs
