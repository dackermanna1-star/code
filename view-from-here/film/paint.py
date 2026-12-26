"""Paints the film's pictures with FLUX.2 klein 4B (Apache-2.0), four steps, on a CPU. Finished pictures are kept.

usage: DOC_WORK=... paint.py [name ...]        name -> WORK/img/name.png; name@12 tries the picture with seed 12; a picture may be painted "after" another one, which keeps its composition
"""
import gc, os, sys, time, hashlib, torch
from PIL import Image
from diffusers import Flux2KleinPipeline
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from pictures import P, STYLE, SKIP
WORK = os.environ["DOC_WORK"]; M = f"{WORK}/models/klein"; I, E = f"{WORK}/img", f"{WORK}/emb"; os.makedirs(I, exist_ok=True); os.makedirs(E, exist_ok=True); torch.set_num_threads(4)
key = lambda n: hashlib.md5((P[n.split("@")[0]]["p"] + STYLE).encode()).hexdigest()[:10]
names = [n for n in (sys.argv[1:] or [n for n in P if n not in SKIP]) if not os.path.exists(f"{I}/{n}.png")]; need = [n for n in names if not os.path.exists(f"{E}/{key(n)}.pt")]
if need:
    p = Flux2KleinPipeline.from_pretrained(M, transformer=None, vae=None, torch_dtype=torch.bfloat16)
    with torch.no_grad():
        for n in need: torch.save(p.encode_prompt(prompt=P[n.split("@")[0]]["p"] + STYLE, device="cpu", max_sequence_length=256)[0].clone(), f"{E}/{key(n)}.pt")
    print("prompts read", len(need), flush=True); del p; gc.collect()
if names:
    p = Flux2KleinPipeline.from_pretrained(M, text_encoder=None, tokenizer=None, torch_dtype=torch.bfloat16); p.set_progress_bar_config(disable=True)
    for n in names:
        q = P[n.split("@")[0]]; q = {**q, "seed": int(n.split("@")[1])} if "@" in n else q; t = time.time(); w, h = q.get("size", (1536, 864)); a = {}
        if "after" in q: a["image"] = [Image.open(f"{I}/{q['after']}.png").convert("RGB")]
        im = p(prompt_embeds=torch.load(f"{E}/{key(n)}.pt"), width=w, height=h, num_inference_steps=4, guidance_scale=1.0, generator=torch.Generator().manual_seed(q.get("seed", 7)), **a).images[0]
        im.save(f"{I}/{n}.tmp.png"); os.replace(f"{I}/{n}.tmp.png", f"{I}/{n}.png"); print("PAINTED", n, im.size, round(time.time() - t), "s", flush=True)
print("PAINT DONE", flush=True)
