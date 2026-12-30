"""hear.py file [t0 t1]: transcribe a finished mix, i.e. is the dialogue intelligible?"""
import sys,soundfile as sf,subprocess; R='/tmp/claude-0/s/580219458783/scratchpad'
a=sys.argv; cut=['-ss',a[2],'-to',a[3]] if len(a)>3 else []; o=f'{R}/probe/hear.wav'
subprocess.run(['ffmpeg','-v','error','-y',*cut,'-i',a[1],'-ar','16000','-ac','1',o],check=True)
from faster_whisper import WhisperModel
x,_=sf.read(o,dtype='float32'); m=WhisperModel(R+'/models/whisper',device='cpu',compute_type='int8',cpu_threads=2); s,_=m.transcribe(x,language='en',beam_size=1,condition_on_previous_text=False)
for q in s: print(f'{q.start:6.1f} {q.text.strip()}')
