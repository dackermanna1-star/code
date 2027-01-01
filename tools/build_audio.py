#!/usr/bin/env python3
"""Cuts CC0 Freesound field recordings into ambience beds, footstep sprites and one-shots. See assets/CREDITS.md."""
import sys,json,subprocess,numpy as np,tempfile,os
from scipy.signal import butter,sosfiltfilt
from concurrent.futures import ThreadPoolExecutor
SRC,OUT=sys.argv[1],sys.argv[2];SR=44100
def dec(n,ch=2):
    r=subprocess.run(['ffmpeg','-v','error','-i',f'{SRC}/{n}.mp3','-ac',str(ch),'-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout;return np.frombuffer(r,np.float32).reshape(-1,ch).copy()
def enc(a,name,kb):
    p=subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac',str(a.shape[1]),'-i','-','-b:a',f'{kb}k',f'{OUT}/{name}.mp3'],input=a.astype('<f4').tobytes(),capture_output=True)
    if p.returncode: print(p.stderr)
def hp(a,f): return sosfiltfilt(butter(2,f,'hp',fs=SR,output='sos'),a,axis=0)
def norm(a,db):
    a=a*10**(db/20)/(np.sqrt((a**2).mean())+1e-9); return np.tanh(a*1.05)/1.05
BEDS=dict(wind_open=('wind_open1',12,64,2,40,-24),wind_open_b=('wind_open2',45,64,2,40,-24),wind_grass=('wind_grass1',66,50,2,45,-24),reeds=('reeds1',6,54,1,90,-24),palm=('palm_wind',20,45,1,120,-24),wind_in=('wind_indoor',6,56,2,40,-26),
 rain_drops=('rain_dirt',60,55,2,150,-27),rain_light=('rain_light',10,60,2,120,-25),rain_heavy=('rain_heavy1',16,60,2,90,-22),rain_roof=('rain_heavy3',28,32,2,60,-23),drips=('drips2',4,44,1,250,-27),drips_soft=('drips1',6,42,1,250,-26),
 stream=('stream1',2,33,1,90,-23),brook=('stream2',5,62,1,120,-24),cascade=('stream3',26,40,1,80,-22),fire=('fire1',20,62,1,45,-27),fire_crackle=('fire3',2,24,1,120,-27),crickets=('crickets',22,60,2,300,-28))
def bed(k):
    n,t,d,ch,f,db=BEDS[k];a=dec(n,ch)[int(t*SR):int((t+d)*SR)];enc(norm(hp(a,f),db),k,104 if ch==2 else 72);return k,round(len(a)/SR,1)
STEPS=dict(dirt=['fs_dirt3','fs_dirt1','fs_dirt2'],gravel=['fs_gravel'],stone=['fs_stone1','fs_stone2'],mud=['fs_mud1','fs_mud2'],grass=['fs_grass'],water=['fs_water'])
def steps(k):
    out=[]
    for n in STEPS[k]:
        a=hp(dec(n,1),50)[:,0];w=int(.01*SR);e=np.sqrt(np.convolve(a**2,np.ones(w)/w,'same'))[::w//2];h=SR/(w//2)
        pk=[];thr=np.percentile(e,93)*.55;i=0
        while i<len(e):
            if e[i]>thr:
                j=i+int(.16*h);p=i+int(np.argmax(e[i:j+1]));pk.append(p);i=p+int(.36*h)
            else:i+=1
        for p in pk:
            b=p
            while b>0 and e[b]>.12*e[p] and p-b<.10*h:b-=1
            s=int(b*(w//2));L=int(.46*SR);seg=a[s:s+L]
            if len(seg)<L*.8:continue
            seg=seg/(np.sqrt(np.mean(seg[:int(.25*SR)]**2))+1e-9)*.11;fi=int(.004*SR);fo=int(.14*SR);seg[:fi]*=np.linspace(0,1,fi);seg[-fo:]*=np.linspace(1,0,fo)**2;out.append(np.tanh(seg))
    return k,out[:14]
with ThreadPoolExecutor(4) as ex:
    print(list(ex.map(bed,BEDS)));R=dict(ex.map(steps,STEPS))
meta={};buf=[];t=0
for k,v in R.items():
    meta[k]=[]
    for s in v: meta[k].append([round(t/SR,4),round(len(s)/SR,3)]);buf+=[s,np.zeros(int(.06*SR))];t+=len(s)+int(.06*SR)
print({k:len(v) for k,v in R.items()});enc(np.concatenate(buf)[:,None],'steps',96)
th=dec('thunder1',2);seg=[(0,20),(43,19),(76,22),(125,16),(146,28)];o=[];tm=[];t=0
for a,d in seg:
    s=hp(th[int(a*SR):int((a+d)*SR)],28);f=int(1.2*SR);s[:f]*=np.linspace(0,1,f)[:,None];s[-3*f:]*=np.linspace(1,0,3*f)[:,None];o.append(norm(s,-21));tm.append([round(t/SR,3),d]);t+=len(s)
enc(np.concatenate(o),'thunder',88)
fw=dec('fire2',1);o=[];wm=[];t=0
for a,d in [(16.9,.75),(17.6,.7),(18.2,.7),(18.85,.7),(28.4,.8),(32.2,.8)]:
    s=hp(fw[int(a*SR):int((a+d)*SR)],60);f=int(.12*SR);s[:f]*=np.linspace(0,1,f)[:,None];s[-f*2:]*=np.linspace(1,0,2*f)[:,None];o+=[norm(s,-20),np.zeros((2000,1))];wm.append([round(t/SR,3),d]);t+=len(s)+2000
enc(np.concatenate(o),'whoosh',72)
json.dump(dict(steps=meta,thunder=tm,whoosh=wm),open(f'{OUT}/audio.json','w'))
