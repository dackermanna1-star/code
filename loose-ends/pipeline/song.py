"""song.py file...: what is actually sung, when, plus tempo/energy: used to choose takes and cut picture to lyrics"""
import sys,soundfile as sf,numpy as np; R='/tmp/claude-0/s/580219458783/scratchpad'
from scipy.signal import resample_poly
from faster_whisper import WhisperModel
m=WhisperModel(R+'/models/whisper',device='cpu',compute_type='int8',cpu_threads=2)
for f in sys.argv[1:]:
    x,sr=sf.read(f'{R}/music/{f}.wav',dtype='float32'); y=x.mean(1); e=[20*np.log10(np.sqrt((y[i:i+sr*4]**2).mean())+1e-9) for i in range(0,len(y)-sr*2,sr*4)]
    print('==',f,round(len(y)/sr,1),'s peak',round(float(np.abs(x).max()),2),'dB/4s',' '.join(f'{v:.0f}' for v in e)); s,_=m.transcribe(resample_poly(y,1,3).astype('float32'),language='en',beam_size=5,condition_on_previous_text=False,word_timestamps=True,initial_prompt="Dishes in the sink, and the coffee's gone cold. A light left on in a house you sold. Pull the thread. Somebody's gotta tidy up the dead. Loose ends.")
    for q in s: print('  ',' '.join(f'{w.word.strip()}@{w.start:.1f}' for w in q.words))
