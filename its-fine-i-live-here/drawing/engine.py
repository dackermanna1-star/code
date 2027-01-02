"""Local FLUX.2-klein engine: cached prompt embeddings, then transformer+VAE only."""
import os, hashlib, time, torch, numpy as np
from PIL import Image
torch.set_num_threads(4)
M="/root/nyc/m/klein"; EMB="/root/nyc/emb"; os.makedirs(EMB,exist_ok=True)
def key(p): return os.path.join(EMB,hashlib.sha1(p.encode()).hexdigest()[:20]+".pt")
def encode(prompts, maxlen=512):
    todo=[p for p in dict.fromkeys(prompts) if not os.path.exists(key(p))]
    if not todo: return
    from diffusers import Flux2KleinPipeline
    pipe=Flux2KleinPipeline.from_pretrained(M,transformer=None,vae=None,torch_dtype=torch.bfloat16)
    with torch.inference_mode():
        for p in todo:
            t=time.time(); e,_=pipe.encode_prompt(p,device="cpu",max_sequence_length=maxlen)
            torch.save(e.clone(),key(p)); print("enc %.1fs"%(time.time()-t),p[:60],flush=True)
    del pipe; import gc; gc.collect()
_pipe=None
def pipe():
    global _pipe
    if _pipe is None:
        from diffusers import Flux2KleinPipeline
        _pipe=Flux2KleinPipeline.from_pretrained(M,text_encoder=None,tokenizer=None,torch_dtype=torch.bfloat16)
        _pipe.set_progress_bar_config(disable=True)
    return _pipe
def gen(prompt,out,w,h,seed=0,refs=None,steps=4):
    t=time.time(); e=torch.load(key(prompt))
    with torch.inference_mode():
        im=pipe()(image=refs,prompt_embeds=e,width=w,height=h,num_inference_steps=steps,guidance_scale=1.0,
                  generator=torch.Generator("cpu").manual_seed(seed)).images[0]
    os.makedirs(os.path.dirname(out),exist_ok=True); im.save(out); print("gen %.1fs %s %dx%d s%d refs%d"%(time.time()-t,out,w,h,seed,len(refs or [])),flush=True); return im
