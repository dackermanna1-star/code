import numpy as np, subprocess, glob, sys, os, json
SR=44100
def rd(f,ch=1):
    r=subprocess.run(['ffmpeg','-v','error','-i',f,'-ac',str(ch),'-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout; return np.frombuffer(r,np.float32).copy()
def env(x,w=256): n=len(x)//w; return np.sqrt((x[:n*w].reshape(n,w)**2).mean(1)+1e-12)
def onsets(x,th=.12,gap=.12,w=256):
    e=env(x,w); e/=e.max()+1e-9; o=[]; last=-9
    for i in range(1,len(e)):
        t=i*w/SR
        if e[i]>th and e[i]>2.2*e[max(0,i-3)] and t-last>gap: o.append((round(t,2),round(float(e[i:i+8].max()),2))); last=t
    return o
def cent(x): s=np.abs(np.fft.rfft(x[:SR*4]*np.hanning(min(len(x),SR*4)))); f=np.fft.rfftfreq(min(len(x),SR*4),1/SR); return int((s*f).sum()/s.sum())
if __name__=='__main__':
    B='snd/fflib/Prepared SFX Library/'
    for f in [B+'1911/A_42P.wav',B+'1911/A_34P.wav',B+'Walther PPQ/X_39P.wav',B+'Bersa/F_47P.wav','snd/handgun-reload-sound-effect/reload.wav','snd/gun-reload-sounds/gunreload1.wav','snd/equipment-clicks-ii/equipmentclicks.wav','snd/gun-reload-sounds/shotguncock_0.wav','snd/2-gun-reloads/gun_reload_-_starninjas/gun_reload.1.ogg','snd/metal-footsteps-on-concrete/metal_steps_48k24b/metal_steps_01.wav']: x=rd(f); print(os.path.basename(f),round(len(x)/SR,2),onsets(x)[:26])
    print('--z'); 
    for f in sorted(glob.glob('snd/zombies-sound-pack/zombies/zombies/*.wav')+glob.glob('snd/undead-moans/*/*.ogg')+glob.glob('snd/zombie-noises*/*/*.ogg')+glob.glob('snd/zombie-pain/*.wav')+glob.glob('snd/80-cc0-c*/*/*')):
        if '80-' in f and not any(k in f for k in('grunt','roar','scream','die','attack','hurt','breath','cough','human','eat')): continue
        x=rd(f); e=env(x); print(os.path.basename(f)[:-4],round(len(x)/SR,1),cent(x),round(float(e.max()),2),end=' | ')
    print(); 
    for f in glob.glob('snd/hungry*/*')+glob.glob('snd/zombie-moans/*.ogg')+glob.glob('snd/monster-snarls/*'): x=rd(f); print(os.path.basename(f),round(len(x)/SR,1),onsets(x,.15,.7)[:16])
