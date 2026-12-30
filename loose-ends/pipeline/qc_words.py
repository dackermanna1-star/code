"""transcribe the finished mix scene by scene and score how much of each scripted line is understood"""
import sys,re,json,numpy as np,subprocess; R='/tmp/claude-0/s/580219458783/scratchpad'; sys.path.insert(0,R+'/tools'); import episode; from kit import *; from lines import plain
from faster_whisper import WhisperModel
k,n=int(sys.argv[1]),int(sys.argv[2]); m=WhisperModel(R+'/models/whisper',device='cpu',compute_type='int8',cpu_threads=1)
T=0; st=[]
for s in ALL: st.append((s,T)); T+=s.frames/24
raw=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',R+'/out/final.m4a','-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout,np.float32)
G={}
for s,t in st: 
    if s.caps: G.setdefault(s.name[:2],[]).append((s,t))
W=lambda q:re.sub(r"[^a-z0-9 ]",'',q.lower().replace('-',' ')).split(); out=[]
B=[]                                                                             # blocks of ~25 s
for g,v in G.items():
    cur=[]
    for s,t in v:
        if cur and t-cur[0][1]>24: B.append(cur); cur=[]
        cur.append((s,t))
    B.append(cur)
for b in B[k::n]:
    a=max(0,b[0][1]-.2); e=b[-1][1]+b[-1][0].frames/24; q,_=m.transcribe(raw[int(a*16000):int(e*16000)].copy(),language='en',beam_size=2,condition_on_previous_text=False); h=W(' '.join(z.text for z in q)); hs=set(h)
    for s,t in b:
        for (x,y,i) in s.caps:
            w=W(plain(IDX[i][1])); r=sum(z in hs for z in w)/max(1,len(w)); out.append((round(r,2),i,s.name,round(t+x,1),plain(IDX[i][1])))
json.dump(out,open(f'{R}/out/words_{k}.json','w'))
