#!/usr/bin/env python3
"""Stage 1e - USGS lidar (NY_NewYorkCity, Entwine point tiles) -> 1 m surface model.
  dsm1.npy  uint16, highest return per 1 m cell, (z+20 m)*100, 0 = no data   (grid of dem.B4)"""
import json, sys, time, io, threading, queue, urllib.request, multiprocessing as mp, concurrent.futures as cf
import numpy as np, laspy, pyproj, numba as nb
from common import *
from dem import B4
U = 'https://s3-us-west-2.amazonaws.com/usgs-lidar-public/NY_NewYorkCity/'
X0,Y0,X1,Y1 = B4; W,H = X1-X0, Y1-Y0; NB = 4; DMAX = 8
R = 6378137.0
def get(p):
    for i in range(6):
        try: return urllib.request.urlopen(U+p, timeout=60).read()
        except Exception as e: err=e; time.sleep(.6*(i+1))
    raise err
def merc(x,y):
    lon,lat = xy2ll(x,y); return np.radians(lon)*R, np.log(np.tan(np.pi/4+np.radians(lat)/2))*R
def hierarchy():
    f = WORK/'ept_nodes.json'
    if f.exists(): return json.loads(f.read_text())
    ept = json.loads(get('ept.json')); b = ept['bounds']; S = b[3]-b[0]
    mx,my = merc(np.array([X0,X1,X0,X1]), np.array([Y0,Y0,Y1,Y1])); wx0,wx1,wy0,wy1 = mx.min(),mx.max(),my.min(),my.max()
    def hit(k):
        d,x,y,z = map(int,k.split('-')); s=S/2**d; return b[0]+x*s<wx1 and b[0]+(x+1)*s>wx0 and b[1]+y*s<wy1 and b[1]+(y+1)*s>wy0
    nodes={}; todo=['0-0-0-0']
    with cf.ThreadPoolExecutor(32) as ex:
        while todo:
            nxt=[]
            for h in ex.map(lambda k: json.loads(get(f'ept-hierarchy/{k}.json')), todo):
                for k,n in h.items():
                    if int(k.split('-')[0])>DMAX or not hit(k): continue
                    if n==-1: nxt.append(k)
                    elif n>0: nodes[k]=n
            todo=nxt
    f.write_text(json.dumps({'b':b,'n':nodes})); return {'b':b,'n':nodes}
@nb.njit(cache=True, nogil=True)
def put(o, ix, iy, z, y0, y1):
    for k in range(len(z)):
        i, j = ix[k], iy[k]
        if 0 <= i < o.shape[1] and y0 <= j < y1 and z[k] > o[j-y0,i]: o[j-y0,i] = z[k]
def band(a):
    q, y0, y1, keys = a; o = np.zeros((y1-y0, W), np.uint16); tr = pyproj.Transformer.from_crs(3857, 2263, always_xy=True); t=time.time()
    lk = threading.Lock()
    def one(k):
        las = laspy.read(io.BytesIO(get(f'ept-data/{k}.laz'))); m = (las.classification!=7)&(las.classification!=18)
        # affine fit of the reprojection per node: < 2 cm error over a node this small, 20x faster
        x,y,z = np.asarray(las.x)[m],np.asarray(las.y)[m],np.asarray(las.z)[m]
        if not len(x): return
        if int(k[0]) < 5: e,n = tr.transform(x,y)
        else:
            cx,cy=x.mean(),y.mean(); sx=np.array([0,200,0,-200,0,150,-150,150,-150.]); sy=np.array([0,0,200,0,-200,150,150,-150,-150.])
            ce,cn=tr.transform(cx+sx,cy+sy); s=max(np.ptp(x),np.ptp(y))/400+1e-6; ce,cn=tr.transform(cx+sx*s,cy+sy*s)
            A=np.c_[np.ones(9),sx*s,sy*s,sx*sy*s*s]; ke,kn=np.linalg.lstsq(A,ce,rcond=None)[0],np.linalg.lstsq(A,cn,rcond=None)[0]; dx,dy=x-cx,y-cy
            e=ke[0]+ke[1]*dx+ke[2]*dy+ke[3]*dx*dy; n=kn[0]+kn[1]*dx+kn[2]*dy+kn[3]*dx*dy
        ix=np.floor((e-E0)*FT-X0).astype(np.int32); iy=np.floor((n-N0)*FT-Y0).astype(np.int32)
        zz=np.clip((z+20)*100,1,65535).astype(np.uint16)
        with lk: put(o,ix,iy,zz,y0,y1)
    with cf.ThreadPoolExecutor(12) as ex:
        for i,_ in enumerate(ex.map(one, keys)):
            if i%400==0: print(f'band{q} {i}/{len(keys)} {time.time()-t:.0f}s',flush=True)
    np.save(WORK/f'dsm_b{q}.npy', o); return q
if __name__ == '__main__':
    h=hierarchy(); b,n=h['b'],h['n']; S=b[3]-b[0]
    from collections import Counter
    c=Counter()
    for k,v in n.items(): c[int(k[0])]+=v
    print(len(n),'nodes',sum(n.values())/1e6,'M points',dict(c),flush=True)
    if len(sys.argv)>1: sys.exit()
    # keep nodes near buildings/land (4 m DEM valid & above the water)
    dem=np.load(WORK/'dem4.npy'); ok=np.nan_to_num(dem,nan=-9)>-0.6
    jobs=[(q,H*q//NB,H*(q+1)//NB,[]) for q in range(NB)]
    tr=pyproj.Transformer.from_crs(3857,2263,always_xy=True)
    for k in n:
        d,x,y,z=map(int,k.split('-')); s=S/2**d; ex,ny=tr.transform([b[0]+x*s,b[0]+(x+1)*s],[b[1]+y*s,b[1]+(y+1)*s])
        x0,x1=(np.array(ex)-E0)*FT-X0; y0,y1=(np.array(ny)-N0)*FT-Y0
        sub=ok[max(0,int(y0//4)-3):max(0,int(y1//4)+4), max(0,int(x0//4)-3):max(0,int(x1//4)+4)]
        if not sub.any(): continue
        for J in jobs:
            if y1+8>J[1] and y0-8<J[2]: J[3].append(k)
    print([len(J[3]) for J in jobs],flush=True)
    with mp.Pool(NB) as p: p.map(band,jobs)
    np.save(WORK/'dsm1.npy',np.concatenate([np.load(WORK/f'dsm_b{q}.npy') for q in range(NB)]))
    for q in range(NB): (WORK/f'dsm_b{q}.npy').unlink()
    print('done')
