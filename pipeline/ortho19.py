#!/usr/bin/env python3
"""Stage 1d - sharper 2024 orthoimagery (0.23 m/px) along every street, used to read the real road paint."""
import pickle, time, urllib.request, urllib.error, math, concurrent.futures as cf
import numpy as np
from common import *
U = 'https://tiles.arcgis.com/tiles/yG5s3afENB5iO9fj/arcgis/rest/services/NYC_Orthos_2024/MapServer/tile/{z}/{y}/{x}'
Z = 19
def get(j):
    x, y = j; p = RAW/'ortho'/str(Z)/str(x)/f'{y}.jpg'
    if p.exists(): return 0
    for i in range(5):
        try: b = urllib.request.urlopen(U.format(z=Z, x=x, y=y), timeout=40).read(); break
        except urllib.error.HTTPError as e:
            if e.code == 404: return 0
            time.sleep(1+i)
        except Exception: time.sleep(1+i)
    else: return -1
    p.parent.mkdir(parents=True, exist_ok=True); p.write_bytes(b); return len(b)
def tf(x, y):
    lon, lat = xy2ll(x, y); n = 2**Z; return (lon+180)/360*n, (1-np.arcsinh(np.tan(np.radians(lat)))/np.pi)/2*n
def main():
    st = pickle.load(open(WORK/'props.pkl', 'rb'))['st']; have = {(int(p.parent.name), int(p.stem)) for p in (RAW/'ortho'/'18').glob('*/*.jpg')}; P = []
    for s in st:
        if s['rt'] not in (1, 2, 3, 9, 13): continue
        c = s['c']; g = np.hypot(*np.diff(c, axis=0).T); L = g.sum(); cum = np.r_[0, np.cumsum(g)]
        if L < 1: continue
        q = np.r_[np.arange(0, L, 12), L]; x = np.interp(q, cum, c[:, 0]); y = np.interp(q, cum, c[:, 1]); dx, dy = np.gradient(x), np.gradient(y); l = np.maximum(np.hypot(dx, dy), 1e-6); w = (s['w'] or 9)/2+3
        for o in (-w, 0, w): P.append(np.c_[x-dy/l*o, y+dx/l*o])
    P = np.concatenate(P); X, Y = tf(P[:, 0], P[:, 1]); J = {(int(a), int(b)) for a, b in zip(X, Y)}; J = sorted(j for j in J if (j[0] >> 1, j[1] >> 1) in have); print(len(J), 'tiles', flush=True); t = time.time(); tot = bad = 0
    with cf.ThreadPoolExecutor(32) as ex:
        for i, n in enumerate(ex.map(get, J)):
            tot += max(n, 0); bad += n < 0
            if i % 5000 == 0: print(i, f'{tot/1e6:.0f}MB {time.time()-t:.0f}s bad={bad}', flush=True)
    print('done', f'{tot/1e6:.0f}MB {time.time()-t:.0f}s bad={bad}')
if __name__ == '__main__': main()
