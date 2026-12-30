"""Art department: batch runner for FLUX.2-klein-4B on CPU (bf16/AMX). usage: klein.py jobs.json outdir [shard/total]"""
import torch, json, sys, os, time, hashlib, gc
from PIL import Image
from diffusers import Flux2KleinPipeline, Flux2Transformer2DModel, AutoencoderKLFlux2, FlowMatchEulerDiscreteScheduler
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import fastcpu as fc
FAST=not fc.AMX
ROOT='/tmp/claude-0/s/580219458783/scratchpad'; M=f'{ROOT}/models/klein'; CACHE=f'{ROOT}/cache/emb'; os.makedirs(CACHE,exist_ok=True)
jobs=json.load(open(sys.argv[1])); out=sys.argv[2]; os.makedirs(out,exist_ok=True)
torch.set_num_threads(int(os.environ.get('THREADS','4')))
jobs=[j for j in jobs if not os.path.exists(f"{out}/{j['id']}.png")]
key=lambda p: f"{CACHE}/{hashlib.md5(p.encode()).hexdigest()}.pt"
todo=sorted({j['prompt'] for j in jobs if not os.path.exists(key(j['prompt']))})
if todo:
    t=time.time()
    from transformers import AutoTokenizer, Qwen3ForCausalLM
    tok=AutoTokenizer.from_pretrained(f'{M}/tokenizer'); te=Qwen3ForCausalLM.from_pretrained(f'{M}/text_encoder',dtype=torch.bfloat16)
    if FAST: print('text encoder float32 layers',fc.exact(te),flush=True)
    pipe=Flux2KleinPipeline(scheduler=None,vae=None,text_encoder=te,tokenizer=tok,transformer=None)
    with torch.inference_mode():
        for p in todo:
            e,_=pipe.encode_prompt(prompt=p,device='cpu',max_sequence_length=int(os.environ.get('SEQ','256')))
            torch.save(e.to(torch.bfloat16).clone(),key(p))
    del te,pipe; gc.collect(); print(f'encoded {len(todo)} prompts {time.time()-t:.0f}s',flush=True)
if not jobs: print('nothing to do'); sys.exit()
t=time.time()
tr=Flux2Transformer2DModel.from_pretrained(f'{M}/transformer',torch_dtype=torch.bfloat16); vae=AutoencoderKLFlux2.from_pretrained(f'{M}/vae',torch_dtype=torch.bfloat16)
if FAST: print('int8 layers',fc.int8(tr,tuple(os.environ.get('SKIP','x_embedder,context_embedder,time_guidance,modulation,norm_out,proj_out').split(','))),flush=True); vae=vae.float(); gc.collect()
sch=FlowMatchEulerDiscreteScheduler.from_pretrained(f'{M}/scheduler')
pipe=Flux2KleinPipeline(scheduler=sch,vae=vae,text_encoder=None,tokenizer=None,transformer=tr); pipe.set_progress_bar_config(disable=True)
print(f'loaded {time.time()-t:.0f}s, {len(jobs)} jobs',flush=True)
for j in jobs:
    t=time.time()
    refs=[Image.open(r if os.path.isabs(r) else f'{out}/{r}').convert('RGB') for r in j.get('refs',[])]
    if j.get('refsize') and refs: refs=[r.resize((j['refsize'],int(j['refsize']*r.height/r.width))) for r in refs]
    with torch.inference_mode():
        im=pipe(image=refs or None,prompt_embeds=torch.load(key(j['prompt'])).to(torch.float32 if FAST else torch.bfloat16),height=j.get('h',768),width=j.get('w',768),num_inference_steps=j.get('steps',4),guidance_scale=1.0,generator=torch.Generator().manual_seed(j.get('seed',0))).images[0]
    im.save(f"{out}/{j['id']}.tmp.png"); os.rename(f"{out}/{j['id']}.tmp.png",f"{out}/{j['id']}.png")
    print(f"{j['id']} {im.size} {time.time()-t:.0f}s",flush=True)
