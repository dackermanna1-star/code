"""Real ground. Elevation tiles -> (1) the view from the village across Lake Neuchatel to the Alps, (2) a relief map of Europe."""
import numpy as np, cv2, os, math, sys, subprocess, concurrent.futures as cf
from numba import njit, prange
WORK = os.environ.get("FILM_WORK", "/tmp/claude-0/s/257400448162/scratchpad"); TD = f"{WORK}/data/tiles"; os.makedirs(TD, exist_ok=True)
def tile(z, x, y):
    p = f"{TD}/{z}_{x}_{y}.png"
    if not os.path.exists(p): subprocess.run(["curl", "-fsS", "--retry", "4", "-o", p, f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"], check=True)
    i = cv2.imread(p)[..., ::-1].astype(np.float32); return i[..., 0] * 256 + i[..., 1] + i[..., 2] / 256 - 32768
def mosaic(z, x0, x1, y0, y1):
    with cf.ThreadPoolExecutor(12) as ex: q = {(x, y): ex.submit(tile, z, x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)}
    return np.vstack([np.hstack([q[(x, y)].result() for x in range(x0, x1 + 1)]) for y in range(y0, y1 + 1)])
mx = lambda lon, z: (lon + 180) / 360 * 2 ** z * 256
my = lambda lat, z: (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * 2 ** z * 256
@njit(parallel=True, cache=True, fastmath=True)
def _pano(E, px, py, mpp, eye, az0, az1, w, h, up, exag, maxd):
    """For every pixel above the waterline: distance (km) of what is seen there, and the slope it has."""
    D = np.zeros((h, w), np.float32); SX = np.zeros((h, w), np.float32); SY = np.zeros((h, w), np.float32); Z = np.zeros((h, w), np.float32); ppr = w / (az1 - az0)
    for i in prange(w):
        a = az0 + (i + .5) / w * (az1 - az0); sx, sy = math.sin(a), -math.cos(a); top = 0; d = 900.0
        while d < maxd:
            u = px + sx * d / mpp; v = py + sy * d / mpp; a0, b0 = int(u), int(v)
            if a0 < 1 or b0 < 1 or a0 >= E.shape[1] - 2 or b0 >= E.shape[0] - 2: break
            fu, fv = u - a0, v - b0; e = (E[b0, a0] * (1 - fu) + E[b0, a0 + 1] * fu) * (1 - fv) + (E[b0 + 1, a0] * (1 - fu) + E[b0 + 1, a0 + 1] * fu) * fv
            ang = (e - eye - d * d / (2 * 6371000.0) * .87) / d; yy = int(ang * ppr * exag)
            if yy > top:
                gx = (E[b0, a0 + 1] - E[b0, a0 - 1]) / (2 * mpp); gy = (E[b0 + 1, a0] - E[b0 - 1, a0]) / (2 * mpp)
                for k in range(top, min(yy, h)): D[h - 1 - k, i] = d / 1000; SX[h - 1 - k, i] = gx; SY[h - 1 - k, i] = gy; Z[h - 1 - k, i] = e
                top = min(yy, h)
            d += max(25.0, d * .0011)
    return D, SX, SY, Z
def village_view():
    z = 11; lat, lon = 46.9405, 6.8560; X, Y = mx(lon, z), my(lat, z); mpp = 156543.03 * math.cos(math.radians(46.7)) / 2 ** z; R = int(150000 / mpp / 256) + 1; x0, y0 = int(X / 256), int(Y / 256); E = mosaic(z, x0 - 2, x0 + R, y0 - 2, y0 + R); px, py = X - (x0 - 2) * 256, Y - (y0 - 2) * 256; print(E.shape, "mpp", mpp, "ground", E[int(py), int(px)])
    c = 138; f = 44; D, SX, SY, Z = _pano(E, px, py, mpp, 432.0, math.radians(c - f / 2), math.radians(c + f / 2), 2304, 460, 0, 2.6, 150000.0); np.savez_compressed(f"{WORK}/data/view.npz", D=D.astype(np.float16), SX=SX.astype(np.float16), SY=SY.astype(np.float16), Z=Z.astype(np.float16)); im = np.where(D > 0, np.clip(1 - np.log(D + 1) / 5.2, 0, 1) * .7 + .1 + np.clip(-SX * .5 - SY * .3, -.1, .3), .9); cv2.imwrite(f"{WORK}/view.png", (np.clip(im, 0, 1) * 255).astype(np.uint8)); print(D.max(), Z.max())
def europe():
    z = 6; x0, x1, y0, y1 = 28, 41, 18, 27; E = mosaic(z, x0, x1, y0, y1); np.savez_compressed(f"{WORK}/data/europe.npz", E=E.astype(np.int16), o=np.array([x0 * 256, y0 * 256, z])); print("europe", E.shape)
if __name__ == "__main__": village_view(); europe()
