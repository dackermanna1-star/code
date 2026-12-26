"""Chatterbox auditions: name ref exaggeration cfg temperature seed"""
import sys,time,torch,soundfile as sf; torch.set_num_threads(int(4)); sys.path.insert(0,'/home/user/code/the-nearest-you/src'); from script import LINES,spoken
from chatterbox.tts import ChatterboxTTS
L={i:t for i,t,_ in LINES}; m=ChatterboxTTS.from_local('/opt/models/chatterbox','cpu')
for a in sys.argv[1:]:
    n,ref,ex,cf,te,sd,ids=a.split(':'); torch.manual_seed(int(sd)); t=time.time(); w=m.generate(spoken(' '.join(L[i] for i in ids.split('+'))),audio_prompt_path=f'/opt/work/aud2/{ref}.wav',exaggeration=float(ex),cfg_weight=float(cf),temperature=float(te)); sf.write(f'/opt/work/aud2/cb_{n}_{sd}.wav',w[0].numpy(),m.sr); print('OK',n,sd,round(w.shape[1]/m.sr,1),round(time.time()-t),flush=True)
