"""is every line audible over everything else? where are the dead spots? any clipping?"""
import sys,numpy as np,soundfile as sf; R='/tmp/claude-0/s/580219458783/scratchpad'; sys.path.insert(0,R+'/tools'); import episode; from kit import *
x,sr=sf.read(R+'/out/mix.wav',dtype='float32'); v,_=sf.read(R+'/out/mix_v.wav',dtype='float32'); n=min(len(x),len(v)); x,v=x[:n].mean(1),v[:n].mean(1); print('peak',abs(x).max(),'clipped',int((abs(x)>.999).sum()))
b=lambda y:y
from scipy.signal import butter,sosfilt
S=butter(2,(300,5000),'band',fs=sr,output='sos'); xb,vb=sosfilt(S,x),sosfilt(S,v); T=0; low=[]; lv=[]
for s in ALL:
    for (a,e,i) in s.caps:
        A,E=int((T+a)*sr),int((T+e)*sr); q=vb[A:E]; w=xb[A:E]
        if len(q)<sr*.1: continue
        g=float((q*w).sum()/((q*q).sum()+1e-9)); r=w-g*q; snr=10*np.log10(((g*q)**2).mean()/((r**2).mean()+1e-12)+1e-9); lv.append((20*np.log10(np.sqrt(((g*q)**2).mean())+1e-9),i,s.name))
        if snr<9: low.append((round(snr,1),i,s.name,round(T+a,1)))
    T+=s.frames/24
print('hard to hear:',sorted(low)); L=sorted(lv); print('quietest lines',[(round(a),i,s) for a,i,s in L[:10]]); print('loudest',[(round(a),i,s) for a,i,s in L[-6:]]); print('median',round(L[len(L)//2][0],1))
h=sr//2; e=np.array([20*np.log10(np.sqrt((x[i:i+h]**2).mean())+1e-9) for i in range(0,n-h,h)]); i=0
while i<len(e):
    j=i
    while j<len(e) and e[j]<-48: j+=1
    if j-i>=4: print('near silence',i/2,'-',j/2)
    i=max(j,i+1)
