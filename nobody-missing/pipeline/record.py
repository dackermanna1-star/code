"""Recording session: every line performed several times by its designed voice. usage: record.py takes [ids...]"""
import sys,os,json; sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/tools'); from higgs import *
sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/derry/t'); import importlib.util as iu
S='/tmp/claude-0/s/580219458783/scratchpad'; R=f'{S}/derry'
def mod(n,p): sp=iu.spec_from_file_location(n,p); m=iu.module_from_spec(sp); sp.loader.exec_module(m); return m
LN=mod('dl',f'{R}/t/lines.py'); C=mod('dc',f'{R}/t/cast.py').C; L,act,plain=LN.L,LN.act,LN.plain
import ast; o=open(f'{S}/tools/cast.py').read(); OLD=ast.literal_eval(o[o.index('C={')+2:o.index('\nm=Qwen')]); oldpick=json.load(open(f'{S}/voices/cast.json'))
K=int(sys.argv[1]); only=sys.argv[2:]; seed0=int(os.environ.get('VOICE_SEED','0')); pick=json.load(open(f'{R}/voices/cast.json')); os.makedirs(f'{R}/voices/takes',exist_ok=True); h=Higgs(); ref={}
C['double']=C['bobbie']; pick['double']=pick['bobbie']
def enc(p): w,sr=sf.read(p,dtype='float32'); return h.encode(w,sr)
for c,s in pick.items(): ref[c]=(enc(f"{R}/voices/cand/{'bobbie' if c=='double' else c}_{s}.wav"),C[c][1])
CHOR=['harold','barb','karen','doctor','timmy','denise']; 
for c in CHOR: ref['old_'+c]=(enc(f'{S}/voices/cand/{c}_{oldpick[c]}.wav'),OLD[c][1])
J=[]
for i,c,t in L:
    if c=='all': J+=[(f'{i}_{n}','old_'+q,'[F]'+t) for n,q in enumerate(CHOR)]
    else: J.append((i,c,t))
if os.environ.get('VOICE_PLAIN'):                                             # simpler direction for lines that keep going wrong
    import re; J=[(i,c,re.sub(r'\[(?!p\]|slow\]|fast\]|F\]|sad\]|con\])\w+\]','',t)) for i,c,t in J]
est=lambda t:int(len(plain(t).split())*.5*25+t.count('[p')*22+(45 if 'slow' in t else 0)+55)
todo=[(i,c,t,k) for i,c,t in J for k in range(seed0,seed0+(K if not i.startswith('x') else 1)) if (not only or i in only) and not os.path.exists(f'{R}/voices/takes/{i}__{k}.wav')]
todo.sort(key=lambda x:(x[3],-est(x[2]))); B=int(os.environ.get('VOICE_B','8')); print(len(todo),'takes',flush=True)
for a in range(0,len(todo),B):
    b=todo[a:a+B]; ws=h.gen([(act(t),*ref[c]) for i,c,t,k in b],max_new=max(est(t) for _,_,t,_ in b),seed=a+1000*b[0][3]+5,temperature=float(os.environ.get('VOICE_TEMP','.85')))
    for (i,c,t,k),w in zip(b,ws): sf.write(f'{R}/voices/takes/{i}__{k}.wav',w,24000)
print('SESSION DONE',flush=True)
