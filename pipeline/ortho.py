#!/usr/bin/env python3
"""Stage 1c - NYC 2024 orthoimagery tiles (0.45 m/px in Brooklyn, 3.6 m/px for the context)."""
import math, sys, time, urllib.request, concurrent.futures as cf
import numpy as np
from common import *
U = 'https://tiles.arcgis.com/tiles/yG5s3afENB5iO9fj/arcgis/rest/services/NYC_Orthos_2024/MapServer/tile/{z}/{y}/{x}'
def tnum(lat, lon, z): n = 2**z; return int((lon+180)/360*n), int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n)
def get(j):
    z, x, y = j; p = RAW/'ortho'/str(z)/str(x)/f'{y}.jpg'
    if p.exists(): return 0
    for i in range(5):
        try:
            b = urllib.request.urlopen(U.format(z=z, x=x, y=y), timeout=40).read(); break
        except urllib.error.HTTPError as e:
            if e.code == 404: return 0
            time.sleep(1+i)
        except Exception: time.sleep(1+i)
    else: return -1
    p.parent.mkdir(parents=True, exist_ok=True); p.write_bytes(b); return len(b)
def main():
    # z18: only tiles touching a Brooklyn building cell
    b = np.concatenate([np.load(WORK/f'gml_{d}.npz')['xyz'][:, :2] for d in ('DA18','DA19','DA20')])
    c = np.unique(np.floor(b/100).astype(int), axis=0)
    c = {(i+a, j+d) for i, j in c for a in (-1,0,1) for d in (-1,0,1)}; c = np.array(sorted(c))*100+50.
    lon, lat = xy2ll(c[:,0], c[:,1]); jobs = {(18,)+tnum(a, o, 18) for a, o in zip(lat, lon)}
    x0, y1 = tnum(40.822, -74.06, 15); x1, y0 = tnum(40.53, -73.775, 15)
    jobs |= {(15, x, y) for x in range(x0, x1+1) for y in range(y1, y0+1)}
    print(len(jobs), 'tiles', flush=True); t = time.time(); tot = bad = 0
    with cf.ThreadPoolExecutor(64) as ex:
        for i, n in enumerate(ex.map(get, sorted(jobs))):
            tot += max(n, 0); bad += n < 0
            if i % 2000 == 0: print(i, f'{tot/1e6:.0f}MB {time.time()-t:.0f}s bad={bad}', flush=True)
    print('done', f'{tot/1e6:.0f}MB {time.time()-t:.0f}s bad={bad}')
main()
