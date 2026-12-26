"""Reads finished pieces and reports brightness jumps and repeated or stuttering frames away from cuts."""
import sys,os,subprocess,glob,numpy as np
S="/tmp/claude-0/s/257400448162/scratchpad/"; done=S+"flicker_done.txt"; D=set(open(done).read().split()) if os.path.exists(done) else set()
sys.path.insert(0,'/home/user/code/immortal/film'); os.chdir('/home/user/code/immortal/film'); import film; film.build(); import shots
E=[(s.a-(s.x/2 if s.x else .1)-.1, s.a+(s.x/2 if s.x else .1)+.1) for s in shots.SHOTS]
def near(t): return any(a<=t<=b for a,b in E)
def name(t): return [s.name for s in shots.SHOTS if s.a<=t][-1]
for f in sorted(glob.glob(S+"pieces/??????.mp4")):
    b=os.path.basename(f)[:6]
    if b in D: continue
    r=subprocess.run(["ffmpeg","-v","error","-threads","1","-i",f,"-vf","scale=160:90:flags=area,format=gray","-f","rawvideo","-"],capture_output=True).stdout; a=np.frombuffer(r,np.uint8).reshape(-1,90,160).astype(np.float32); m=a.mean((1,2)); d=np.abs(np.diff(a,axis=0)).mean((1,2)); n0=int(b)
    dd=np.abs(np.diff(m,2)); dd=np.append(dd,0); bad=[]
    for i in range(1,len(d)-1):
        t=(n0+i+1)/24; ref=np.median(d[max(0,i-6):i+7])
        if not near(t) and (d[i]>4*ref+.8 or dd[i]>1.2): bad.append(f"{t:.2f}s {name(t)} change {d[i]:.2f} (usual {ref:.2f})")
    print(b,name(n0/24),f"{len(a)} frames, brightness {m.min():.0f}-{m.max():.0f}", "; ".join(bad[:5]) or "steady"); open(done,"a").write(b+"\n")
