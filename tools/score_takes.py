"""Listens to every line of a take: does a recogniser hear the right words, how lively is the pitch, how clean is the sound. Run inside TAKES_DIR: [FILM=name] [SH=k/n] score_takes.py TAKE -> score_tN.json"""
import sys,glob,json,os,re,difflib; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/src'); import film
import numpy as np,librosa,parselmouth,torch
from faster_whisper import WhisperModel
from speechmos import dnsmos
from narration import LINES, say
NT=int(os.environ.get('NT','2')); torch.set_num_threads(NT)
wm=WhisperModel('small.en',compute_type='int8',cpu_threads=NT)
take=sys.argv[1]; K,N=map(int,os.environ.get('SH','0/1').split('/')); T={l[0]:l[1] for n,l in enumerate(LINES) if n%N==K}; out='score_t%s.json'%take if N==1 else '_sc%s_%d.json'%(take,K); R=json.load(open(out)) if os.path.exists(out) else {}
n=lambda s:re.sub(r"[^a-z0-9 ]","",s.lower().replace('-',' ').replace('ö','o').replace('ó','o')).split()
for i in T:
    f=f'takes/{i}_t{take}.wav'
    if i in R or not os.path.exists(f): continue
    y,sr=librosa.load(f,sr=16000); p=parselmouth.Sound(f).to_pitch(pitch_floor=100,pitch_ceiling=500).selected_array['frequency']; p=p[p>0]; st=12*np.log2(p/np.median(p))
    s,_=wm.transcribe(y.astype('float32'),word_timestamps=True,beam_size=5,condition_on_previous_text=False); W=[(w.word.strip(),w.start,w.end) for x in s for w in x.words]; txt=' '.join(w[0] for w in W)
    d=dnsmos.run(y/max(1e-3,abs(y).max())*.8,16000); a,b=n(say(T[i])),n(txt); sm=difflib.SequenceMatcher(None,a,b,autojunk=False); miss=[(' '.join(a[i1:i2]),' '.join(b[j1:j2])) for tg,i1,i2,j1,j2 in sm.get_opcodes() if tg!='equal']
    R[i]=dict(dur=len(y)/16000,f0=float(np.median(p)),sd=float(st.std()),ovr=float(d['ovrl_mos']),sig=float(d['sig_mos']),p808=float(d['p808_mos']),wpm=len(a)/(len(y)/16000)*60,miss=miss,txt=txt,words=W,peak=float(abs(y).max()),rms=float(np.sqrt((y**2).mean())))
    json.dump(R,open(out,'w'))
print('scored',len(R))
for i,r in R.items():
    if r['miss'] or r['p808']<3.6 or not 105<r['wpm']<185: print(i,f"{r['dur']:.1f}s f0 {r['f0']:.0f} sd {r['sd']:.1f} p808 {r['p808']:.2f} ovr {r['ovr']:.2f} wpm {r['wpm']:.0f}",r['miss'])
