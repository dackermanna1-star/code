import subprocess,numpy as np,re,difflib,sys
from faster_whisper import WhisperModel
S="/tmp/claude-0/s/257400448162/scratchpad/"; F=S+"out/What If You Were Immortal (master).mp4"
a=np.frombuffer(subprocess.run(["ffmpeg","-v","error","-i",F,"-map","0:a","-ac","1","-ar","16000","-f","f32le","-"],capture_output=True).stdout,np.float32)
m=WhisperModel(sys.argv[1],device="cpu",compute_type="int8",cpu_threads=2); W=[]
for s in m.transcribe(a,language="en",word_timestamps=True,condition_on_previous_text=False,vad_filter=True)[0]:
    W+=[(w.word,w.start) for w in s.words]; print(f"{s.start:.0f}",flush=True)
norm=lambda x: re.sub(r"[^a-z0-9]","",x.lower())
subs=open("/home/user/code/immortal/immortal.srt").read(); C=[]
for b in subs.strip().split("\n\n"):
    l=b.split("\n"); h,mi,sec=l[1].split(" --> ")[0].replace(",",".").split(":"); t=int(h)*3600+int(mi)*60+float(sec); [C.append((norm(w),t)) for w in " ".join(l[2:]).split() if norm(w)]
A=[norm(w) for w,_ in W]; B=[c for c,_ in C]; sm=difflib.SequenceMatcher(None,A,B,autojunk=False); print("RESULT script words found in the film",round(sum(x.size for x in sm.get_matching_blocks())/len(B),3),"of",len(B))
first={}; [first.setdefault(t,i) for i,(c,t) in enumerate(C)]; off=[]
for x in sm.get_matching_blocks():
    for k in range(x.size):
        if first.get(C[x.b+k][1])==x.b+k: off.append(W[x.a+k][1]-C[x.b+k][1])
off=np.array(off); print("RESULT subtitle start against the voice: median",round(float(np.median(off)),2),"s, 95% within",round(float(np.percentile(np.abs(off-np.median(off)),95)),2),"s,",len(off),"cues")
for tag,i1,i2,j1,j2 in sm.get_opcodes():
    if tag!="equal": print("DIFF",round(C[min(j1,len(C)-1)][1]),"film:"," ".join(A[i1:i2])," script:"," ".join(B[j1:j2]))
