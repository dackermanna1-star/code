"""python klein.py name...   FLUX.2 klein 4B (Apache-2.0), 4 steps, bf16 on AMX. Skips finished files."""
import sys,os,time,gc,torch
from diffusers import Flux2KleinPipeline
from prompts import P
torch.set_num_threads(4); M="../models/klein"; names=[n for n in (sys.argv[1:] or P) if not os.path.exists(n+".png")]; os.makedirs("emb",exist_ok=True)
need=[n for n in names if not os.path.exists(f"emb/{n}.pt")]
if need:
    p=Flux2KleinPipeline.from_pretrained(M,transformer=None,vae=None,torch_dtype=torch.bfloat16)
    with torch.no_grad():
        for n in need: t=time.time(); e=p.encode_prompt(prompt=P[n][2],device="cpu",max_sequence_length=256)[0]; torch.save(e.clone(),f"emb/{n}.pt"); print("emb",n,tuple(e.shape),"%.1fs"%(time.time()-t),flush=True)
    del p; gc.collect()
p=Flux2KleinPipeline.from_pretrained(M,text_encoder=None,tokenizer=None,torch_dtype=torch.bfloat16)
for n in names:
    t=time.time(); w,h=P[n][:2]
    im=p(prompt_embeds=torch.load(f"emb/{n}.pt"),width=w,height=h,num_inference_steps=4,guidance_scale=1.0,generator=torch.Generator().manual_seed(P[n][3] if len(P[n])>3 else 42)).images[0]; im.save("tmp.png"); os.replace("tmp.png",n+".png"); print(n,"%.0fs"%(time.time()-t),flush=True)
