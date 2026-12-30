"""Recording session: every line performed several times by its designed voice. usage: record.py takes [ids...]"""
import sys,os,json,ast,time; sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/tools')
from higgs import *; from lines import L,act,plain
R='/tmp/claude-0/s/580219458783/scratchpad'; K=int(sys.argv[1]); only=sys.argv[2:]; seed0=int(os.environ.get('SEED','0'))
src=open(f'{R}/tools/cast.py').read(); C=ast.literal_eval(src[src.index('C={')+2:src.index('\nm=Qwen')]); pick=json.load(open(f'{R}/voices/cast.json'))
os.makedirs(f'{R}/voices/takes',exist_ok=True); h=Higgs()
ref={}
for c,s in pick.items():
    w,sr=sf.read(f'{R}/voices/cand/{c}_{s}.wav',dtype='float32'); ref[c]=(h.encode(w,sr),C[c][1])
est=lambda t:int(len(plain(t).split())*.5*25+t.count('[p')*22+(45 if 'slow' in t else 0)+(40 if '[laugh]' in t or '[cry]' in t or '[scream]' in t or '[burp]' in t else 0)+55)
todo=[(i,c,t,k) for i,c,t in L for k in range(seed0,seed0+K) if (not only or i in only) and not os.path.exists(f'{R}/voices/takes/{i}_{k}.wav')]
todo.sort(key=lambda x:(x[3],-est(x[2]))); B=int(os.environ.get('B','8')); print(len(todo),'takes',flush=True)
for a in range(0,len(todo),B):
    b=todo[a:a+B]
    ws=h.gen([(act(t),*ref[c]) for i,c,t,k in b],max_new=max(est(t) for _,_,t,_ in b),seed=a+1000*b[0][3],temperature=.85)
    for (i,c,t,k),w in zip(b,ws): sf.write(f'{R}/voices/takes/{i}_{k}.wav',w,24000)
print('SESSION DONE',flush=True)
