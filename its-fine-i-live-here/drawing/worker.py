"""Persistent art worker: runs queue/*.json in name order, skips finished outputs."""
import engine as E, glob, json, os, time, gc, traceback
from PIL import Image
os.makedirs("queue",exist_ok=True); os.makedirs("queue/done",exist_ok=True)
def ref(r):
    path,box=(r if isinstance(r,list) else (r,None)); im=Image.open(path).convert("RGB")
    if box: im=im.crop(tuple(box[:4])); 
    if box and len(box)>4: im=im.resize((box[4],box[5]),Image.LANCZOS)
    return im
idle=0
while True:
    if os.path.exists("queue/STOP"): print("stopped on request",flush=True); break
    js=sorted(glob.glob("queue/*.json"))
    if not js:
        idle+=1; time.sleep(1); continue
    idle=0
    jobs=[(f,json.load(open(f))) for f in js]
    need=[j["prompt"] for f,j in jobs if not os.path.exists(E.key(j["prompt"]))]
    if need:
        E._pipe=None; gc.collect(); E.encode(need)
    f,j=next(((f,j) for f,j in jobs if all(os.path.exists(r[0] if isinstance(r,list) else r) for r in j.get("refs",[]))),jobs[0])
    try:
        if not os.path.exists(j["out"]): E.gen(j["prompt"],j["out"],j["w"],j["h"],j.get("seed",0),[ref(r) for r in j.get("refs",[])] or None,j.get("steps",4))
    except Exception: traceback.print_exc(); print("FAILED",f,flush=True)
    os.replace(f,"queue/done/"+os.path.basename(f))
