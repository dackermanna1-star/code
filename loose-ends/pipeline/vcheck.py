"""objective check of voice candidates: pitch, brightness, pace"""
import glob,os,numpy as np,soundfile as sf,sys
for f in sorted(glob.glob(sys.argv[1])):
    x,sr=sf.read(f,dtype='float32'); n=int(sr*.04); h=int(sr*.02); P=[];C=[]
    for i in range(0,len(x)-n,h):
        w=x[i:i+n]; e=np.sqrt((w**2).mean())
        if e<.02: continue
        w=w-w.mean(); a=np.correlate(w,w,'full')[n-1:]; lo,hi=int(sr/500),int(sr/55); k=lo+a[lo:hi].argmax()
        if a[k]>.45*a[0]: P.append(sr/k)
        s=np.abs(np.fft.rfft(w*np.hanning(n))); C.append((s*np.fft.rfftfreq(n,1/sr)).sum()/s.sum())
    P=np.array(P); print(f"{os.path.basename(f):16s} f0 med {np.median(P):5.0f}  range {np.percentile(P,10):4.0f}-{np.percentile(P,90):4.0f}  bright {np.mean(C):5.0f}  dur {len(x)/sr:.1f}")
