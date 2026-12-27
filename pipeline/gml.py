#!/usr/bin/env python3
"""Stage 1a - NYC 3D Building Model (CityGML, 2014 aerial survey) -> compact roof polygons.
Keeps every RoofSurface ring in 3D; walls are re-derived later.   gml.py DA18 DA19 ..."""
import sys, re, zipfile, time
import numpy as np
from common import *
RX = re.compile(rb'<bldg:RoofSurface.*?</bldg:RoofSurface>', re.S)
PL = re.compile(rb'<gml:(exterior|interior)>.*?<gml:posList[^>]*>([^<]+)<', re.S)
ID = re.compile(rb'name="(BIN|DOITT_ID)">\s*<gen:value>(\d+)')
def run(da):
    t = time.time(); f = zipfile.ZipFile(RAW/'gml'/'DA_WISE_GML.zip').open(f'DA_WISE_GMLs/{da}_3D_Buildings_Merged.gml')
    bins, doitt, bo, ro, inner, xyz = [], [], [0], [0], [], []; n = 0; tail = b''
    while True:
        chunk = f.read(1 << 24); buf = tail + chunk
        parts = re.split(rb'</(?:core:)?cityObjectMember>', buf)
        tail = parts.pop() if chunk else b''
        for b in parts:
            ids = dict(ID.findall(b[:max(b.find(b'RoofSurface'), 1200)]))
            if not ids: continue
            k = 0
            for r in RX.findall(b):
                for kind, s in PL.findall(r):
                    a = np.fromstring(s.decode(), sep=' ').reshape(-1, 3)[:-1]
                    if len(a) < 3: continue
                    n += len(a); xyz.append(a); ro.append(n); inner.append(kind == b'interior'); k += 1
            if k: bins.append(int(ids.get(b'BIN', 0))); doitt.append(int(ids.get(b'DOITT_ID', 0))); bo.append(len(ro)-1)
        if not chunk: break
    c = np.concatenate(xyz); c[:,0] -= E0; c[:,1] -= N0; c *= FT
    np.savez(WORK/f'gml_{da}.npz', bin=np.array(bins), doitt=np.array(doitt), bo=np.array(bo), ro=np.array(ro), inner=np.array(inner), xyz=c.astype(np.float32))
    print(da, len(bins), 'buildings', len(ro)-1, 'roof rings', n, 'verts', f'{time.time()-t:.0f}s', flush=True)
if __name__ == '__main__': 
    import warnings; warnings.simplefilter('ignore')
    for da in sys.argv[1:]: run(da)
