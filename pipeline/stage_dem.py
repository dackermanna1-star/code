"""Stage 2: GSI DEM5A laser survey (DEM10B fallback) -> 10 m terrain grid + water levels.

usage: stage_dem.py WORK DL
"""
import sys, os, math, numpy as np
from multiprocessing import Pool
from PIL import Image
from pyproj import Transformer
from scipy import ndimage
sys.path.insert(0, os.path.dirname(__file__))
from grid import *
WORK, DL = sys.argv[1], sys.argv[2]
P = f'{WORK}/dem.npy'


def dec(p):
    try: a = np.asarray(Image.open(p).convert('RGB')).astype(np.int32)
    except Exception: return None
    v = a[..., 0] * 65536 + a[..., 1] * 256 + a[..., 2]
    h = np.where(v < 2 ** 23, v * .01, (v - 2 ** 24) * .01).astype(np.float32)
    h[v == 2 ** 23] = np.nan
    return h


def look(z, d, lon, lat, cache):
    n = 2 ** z * 256
    gx = (lon + 180) / 360 * n - .5; gy = (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n - .5
    x0, y0 = np.floor(gx).astype(np.int64), np.floor(gy).astype(np.int64); fx, fy = gx - x0, gy - y0
    acc = np.zeros(len(lon)); w = np.zeros(len(lon))
    for dx, dy, ww in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)):
        X, Y = x0 + dx, y0 + dy; k = (X >> 8) * 1000000 + (Y >> 8); v = np.full(len(lon), np.nan, np.float32)
        for q in np.unique(k):
            a, b = divmod(int(q), 1000000)
            if (z, a, b) not in cache: cache[(z, a, b)] = dec(f'{DL}/{d}/{a}_{b}.png')
            im = cache[(z, a, b)]
            if im is not None: m = k == q; v[m] = im[Y[m] & 255, X[m] & 255]
        ok = ~np.isnan(v); acc[ok] += v[ok] * ww[ok]; w[ok] += ww[ok]
    return np.where(w > .3, acc / np.maximum(w, 1e-6), np.nan)


def row(ty):
    inv = Transformer.from_crs(6677, 4326, always_xy=True); cache = {}
    ys = np.arange((ty - TY0) * 100, (ty - TY0) * 100 + 100 + (ty == TY1 - 1))
    H = np.full((len(ys), NX), np.nan, np.float32)
    for x0 in range(0, NX, 800):
        xs = np.arange(x0, min(NX, x0 + 800)); X, Y = np.meshgrid(xs, ys)
        lon, lat = inv.transform(X.ravel() * 10. + TX0 * 1000, Y.ravel() * 10. + TY0 * 1000)
        a = look(15, 'dem5', lon, lat, cache); m = np.isnan(a)
        H[:, xs[0]:xs[-1] + 1] = a.reshape(X.shape)
        if len(cache) > 400: cache.clear()
    return ty, H


def row10(ty):
    inv = Transformer.from_crs(6677, 4326, always_xy=True); cache = {}
    ys = np.arange((ty - TY0) * 100, (ty - TY0) * 100 + 100 + (ty == TY1 - 1), 1)
    X, Y = np.meshgrid(np.arange(NX), ys)
    lon, lat = inv.transform(X.ravel() * 10. + TX0 * 1000, Y.ravel() * 10. + TY0 * 1000)
    return ty, look(14, 'dem10', lon, lat, cache).reshape(X.shape).astype(np.float32)


if __name__ == '__main__':
    H = np.empty((NY, NX), np.float32); H10 = np.empty((NY, NX), np.float32)
    with Pool(4) as p:
        for ty, h in p.imap_unordered(row, range(TY0, TY1)): o = (ty - TY0) * 100; H[o:o + len(h)] = h
        for ty, h in p.imap_unordered(row10, range(TY0, TY1)): o = (ty - TY0) * 100; H10[o:o + len(h)] = h
    miss = np.isnan(H); print('5 m laser coverage %.1f%%' % (100 * (1 - miss.mean())))
    np.save(f'{WORK}/dem_miss.npy', miss)
    # DEM10 has no survey over water either; blend it only where the 5 m survey is absent
    use10 = miss & ~np.isnan(H10); H[use10] = H10[use10]
    still = np.isnan(H)
    d, (iy, ix) = ndimage.distance_transform_edt(still, return_indices=True)
    F = H[iy, ix]; F = np.where(still, F * np.exp(-d / 8), F)
    S = ndimage.gaussian_filter(F, 2.0); H = np.where(miss, S, F).astype(np.float32)
    np.save(P, H); print('dem', H.shape, float(H.min()), float(H.max()))
