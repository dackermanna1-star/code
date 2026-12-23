"""render.py SCENE outdir W H SPP frames...   (frames: list, a-b ranges, or t=seconds)"""
import sys,os,time,importlib; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *; import lib
sc,out,W,H,spp=sys.argv[1],sys.argv[2],*map(int,sys.argv[3:6]); fr=[]
for a in sys.argv[6:]:
    if a.startswith('t='): fr.append(round(float(a[2:])*FPS))
    elif '-' in a: x,y=a.split('-'); fr+=range(int(x),int(y)+1)
    else: fr.append(int(a))
S=lib.reset(W,H,spp); m=importlib.import_module('s_'+sc); os.makedirs(out,exist_ok=True); t=time.time()
m.S=S
todo=[f for f in fr if not os.path.exists(f'{out}/{f:04d}.exr')]
if not todo: sys.exit()
m.build(min(todo),max(todo)); c=camera(min(todo),max(todo),m.cam); fogall(); mblur(getattr(m,'BLUR',True),getattr(m,'SHUTTER',.5))
if hasattr(m,'post'): m.post(min(todo),max(todo))
print('BUILD',sc,round(time.time()-t,1),flush=True)
for f in todo:
    t=time.time(); S.frame_set(f); S.cycles.seed=f; S.render.filepath=f'{out}/tmp_{f:04d}'; bpy.ops.render.render(write_still=True); os.replace(f'{out}/tmp_{f:04d}.exr',f'{out}/{f:04d}.exr'); print('F',f,round(time.time()-t,1),flush=True)
