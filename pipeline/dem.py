#!/usr/bin/env python3
"""Stage 1b - USGS 3DEP 1 m bare-earth lidar DEM -> terrain grids in the world frame.
  dem4.npy   4 m grid over the Brooklyn window (float32, metres NAVD88)
  dem32.npy 32 m grid over the whole visible context
Grid sample (j,i) sits at x = X0 + i*step, y = Y0 + j*step."""
import numpy as np, rasterio, pyproj
from concurrent.futures import ThreadPoolExecutor
from scipy import ndimage as ndi
from common import *
B4  = (-9728, -13312, 11264, 9728)       # x0,y0,x1,y1  multiples of 256
B32 = (-16384, -16384, 18432, 18432)
_t = pyproj.Transformer.from_crs(2263, 26918, always_xy=True)
TILES = sorted((RAW/'dem').glob('*.tif'))
def sample(b, step, lvl):
    xs = np.arange(b[0], b[2]+step, step); ys = np.arange(b[1], b[3]+step, step)
    out = np.full((len(ys), len(xs)), np.nan, np.float32)
    def rd(p):
        with rasterio.open(p) as r:
            a = r.read(1, out_shape=(r.height//lvl, r.width//lvl), resampling=rasterio.enums.Resampling.average, masked=True).filled(np.nan)
            return a, r.bounds
    with ThreadPoolExecutor(4) as ex: src = list(ex.map(rd, TILES))
    def band(j0):
        Y = ys[j0:j0+64]; X, YY = np.meshgrid(xs, Y); e, n = _t.transform(X/FT+E0, YY/FT+N0); o = out[j0:j0+64]
        for a, bb in src:
            r = (bb.right-bb.left)/a.shape[1]; c = (e-bb.left)/r-.5; q = (bb.top-n)/r-.5
            m = (c > 0) & (c < a.shape[1]-1) & (q > 0) & (q < a.shape[0]-1) & np.isnan(o)
            if m.any(): o[m] = ndi.map_coordinates(a, [q[m], c[m]], order=1)
    with ThreadPoolExecutor(4) as ex: list(ex.map(band, range(0, len(ys), 64)))
    return out
if __name__ == '__main__':
    a = sample(B4, 4, 2); print('dem4', a.shape, 'nan', np.isnan(a).mean(), np.nanmin(a), np.nanmax(a)); np.save(WORK/'dem4.npy', a)
    a = sample(B32, 32, 16); print('dem32', a.shape, 'nan', np.isnan(a).mean(), np.nanmin(a), np.nanmax(a)); np.save(WORK/'dem32.npy', a)
