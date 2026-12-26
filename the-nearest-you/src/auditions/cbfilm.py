"""Head start: whole film, voice A"""
import sys,time,os,torch,soundfile as sf; torch.set_num_threads(4); sys.path.insert(0,'/home/user/code/the-nearest-you/src'); from script import LINES,TOGETHER,spoken
from chatterbox.tts import ChatterboxTTS
O='/opt/work/takesA'; os.makedirs(O,exist_ok=True); L={i:t for i,t,_ in LINES}; m=ChatterboxTTS.from_local('/opt/models/chatterbox','cpu'); m.prepare_conditionals('/opt/work/aud2/v_nld_4.wav',exaggeration=.5)
for sd in map(int,sys.argv[1:]):
    for g in TOGETHER:
        f=f'{O}/{g[0]}_{sd}.wav'
        if os.path.exists(f): continue
        torch.manual_seed(sd*100+sum(map(ord,g[0]))); t=time.time(); w=m.generate(spoken(' '.join(L[i] for i in g)),exaggeration=.5,cfg_weight=.4,temperature=.8); sf.write(f,w[0].numpy(),m.sr); print('TAKE',g[0],sd,round(w.shape[1]/m.sr,1),round(time.time()-t),flush=True)
