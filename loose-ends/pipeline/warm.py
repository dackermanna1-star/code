"""read files into page cache with many parallel readers (restored disks are slow one-at-a-time)"""
import sys,os,time; from concurrent.futures import ThreadPoolExecutor
B=16<<20; J=[(f,o) for f in sys.argv[1:] for o in range(0,os.path.getsize(f),B)]; t=time.time()
def rd(j):
    d=os.open(j[0],os.O_RDONLY); n=len(os.pread(d,B,j[1])); os.close(d); return n
with ThreadPoolExecutor(48) as p: n=sum(p.map(rd,J))
print(round(n/1e9,1),'GB in',round(time.time()-t),'s')
