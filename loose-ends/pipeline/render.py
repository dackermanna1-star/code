"""render.py [--scale .5] [--n 4] [--force] [shot-prefix ...]  -> out/{full|half}/{shot}.mp4 ; render.py mix ; render.py join"""
import sys,os; sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/tools')
import episode; from kit import *; import multiprocessing as mp, argparse, subprocess, time
ap=argparse.ArgumentParser(); ap.add_argument('what',nargs='*'); ap.add_argument('--scale',type=float,default=1.); ap.add_argument('--n',type=int,default=4); ap.add_argument('--force',action='store_true'); ap.add_argument('--limit',type=float,default=1e9); a=ap.parse_args()
D=f'{R}/out/{"full" if a.scale==1 else "half"}'; os.makedirs(D,exist_ok=True)
def srt():
    from lines import plain; o=[]; T=0; k=0; f=lambda t:f'{int(t//3600):02d}:{int(t//60%60):02d}:{int(t%60):02d},{int(t%1*1000):03d}'
    N=dict(wendell='WENDELL',denise='DENISE',gary='GARY',craig='CRAIG',barb='BARB',harold='HAROLD',karen='KAREN',timmy='TIMMY',doctor='DOCTOR',coffin='COFFIN')
    for s in ALL:
        for (x,y,i) in s.caps:
            t=plain(IDX[i][1]).replace('Coe-feen','Cofeen').replace('Coe-feen','Cofeen'); k+=1; o.append(f'{k}\n{f(T+x)} --> {f(T+max(y,x+.7))}\n{t}\n')
        T+=s.frames/24
    open(f'{R}/out/loose_ends.srt','w').write('\n'.join(o))
if 'mix' in a.what:
    from mix import mix; t0=time.time(); st,tot=mix(ALL,f'{R}/out/mix.wav',stems=True); srt(); print('mixed',round(tot,1),'s in',round(time.time()-t0)); sys.exit()
if 'join' in a.what:
    open(f'{D}/list.txt','w').write(''.join(f"file '{D}/{s.name}.mp4'\n" for s in ALL)); miss=[s.name for s in ALL if not os.path.exists(f'{D}/{s.name}.mp4')]
    if miss: print('missing',miss); sys.exit(1)
    n=subprocess.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',f'{D}/list.txt','-c','copy',f'{D}/video.mp4']); print('joined',n.returncode); sys.exit()
pre=[w for w in a.what]; J=[]
for i,s in enumerate(ALL):
    if pre and not any(s.name.startswith(p) for p in pre): continue
    o=f'{D}/{s.name}.mp4'
    if os.path.exists(o) and not a.force: continue
    J.append((i,0,s.frames,a.scale,o))
J.sort(key=lambda j:-j[2]); t0=time.time(); print(len(J),'shots',sum(j[2] for j in J),'frames',flush=True); bad=0
def go(j):
    try: _seg(j); return ALL[j[0]].name,None
    except Exception as e: return ALL[j[0]].name,repr(e)
from show import _seg
with mp.Pool(a.n,maxtasksperchild=12) as p:
    for k,(n,e) in enumerate(p.imap_unordered(go,J)):
        if e: bad+=1; print('FAIL',n,e,flush=True)
        elif k%10==0: print(k+1,n,f'{time.time()-t0:.0f}s',flush=True)
print('RENDER DONE',len(J)-bad,'ok',bad,'bad',f'{time.time()-t0:.0f}s',flush=True)
