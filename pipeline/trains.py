#!/usr/bin/env python3
"""Stage 9 - long open-air running lines for the moving trains -> web/data/tracks.json (metres, one point per ~14 m)"""
import pickle, json; from collections import defaultdict; import numpy as np; from common import *
R=pickle.load(open(WORK/'rail.pkl','rb')); segs=[p for v in R['tracks'].values() for k,p,n in v if len(p)>1]; key=lambda p:(round(p[0]*4),round(p[1]*4)); E=defaultdict(list)
for i,s in enumerate(segs): E[key(s[0])].append((i,0)); E[key(s[-1])].append((i,1))
used=set(); out=[]
def grow(ch):
    while True:
        a,b=np.array(ch[-2][:2]),np.array(ch[-1][:2]); u=(b-a)/max(np.hypot(*(b-a)),1e-6); best=None
        for i,e in E[key(ch[-1])]:
            if i in used: continue
            s=segs[i] if e==0 else segs[i][::-1]; v=np.array(s[1][:2])-np.array(s[0][:2]); c=float(v@u)/max(np.hypot(*v),1e-6)
            if c>.9 and (best is None or c>best[0]): best=(c,i,s)
        if best is None: return ch
        used.add(best[1]); ch=ch+list(best[2][1:])
for i in sorted(range(len(segs)),key=lambda i:-len(segs[i])):
    if i in used: continue
    used.add(i); ch=grow(list(segs[i])); ch=grow(ch[::-1]); p=np.array(ch); d=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,:2],axis=0).T))]
    if d[-1]<900: continue
    q=np.linspace(0,d[-1],int(d[-1]/14)+1); out.append(np.c_[[np.interp(q,d,p[:,k]) for k in range(3)]].T)
out.sort(key=lambda p:-len(p)); print(len(out),'lines',round(sum(len(p) for p in out)*14/1000),'km'); (OUT/'tracks.json').write_text(json.dumps([np.round(p*10).astype(int).ravel().tolist() for p in out],separators=(',',':'))); print((OUT/'tracks.json').stat().st_size)
