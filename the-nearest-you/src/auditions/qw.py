import torch,time,sys,soundfile as sf; torch.set_num_threads(4); sys.path.insert(0,'/home/user/code/the-nearest-you/src'); from script import LINES,spoken
from qwen_tts import Qwen3TTSModel
D={"talk":"Male, early fifties, deep warm voice with a slight natural rasp and a light Dutch accent. He is not reading: he is quietly telling one friend something that has stayed with him for years, late at night. Conversational, with uneven natural rhythm, words that run together, small hesitations, audible soft breaths, pitch that rises and falls with what he means. Never an announcer.",
"rough":"Male, late fifties, low, soft, slightly hoarse voice, gentle Irish accent. Intimate and unguarded, thinking aloud, close to the microphone. Speaks at an ordinary conversational pace, some words almost thrown away, others lingered on because he means them. Tired, kind, a little amused."}
L={i:t for i,t,_ in LINES}; m=Qwen3TTSModel.from_pretrained("/opt/models/Qwen3-TTS-12Hz-1.7B-VoiceDesign",device_map="cpu",dtype=torch.bfloat16); x=spoken(' '.join(L[i] for i in ('k09','k10','k11')))
for k in sys.argv[1:]:
    n,s=k.split(':'); torch.manual_seed(int(s)); a=time.time(); w,sr=m.generate_voice_design(text=x,language="English",instruct=D[n]); sf.write(f'aud2/qw_{n}_{s}.wav',w[0],sr); print('OK',n,s,round(len(w[0])/sr,1),round(time.time()-a),flush=True)
