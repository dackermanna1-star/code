import json,os
def add(pri,name,prompt,out,w,h,seed=0,refs=(),steps=4):
    if os.path.exists(out): return
    tmp=f"queue/.{name}.tmp"; json.dump(dict(prompt=prompt,out=out,w=w,h=h,seed=seed,refs=list(refs),steps=steps),open(tmp,"w")); os.replace(tmp,f"queue/{pri}_{name}.json")
