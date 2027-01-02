"""Fast clay preview rasteriser (orthographic contact sheets)."""
import numpy as np, numba as nb
from PIL import Image

@nb.njit(fastmath=True, cache=True)
def _z(X, F, H, W, zb, ib, ba, bb):
    for t in range(F.shape[0]):
        a, b, c = X[F[t, 0]], X[F[t, 1]], X[F[t, 2]]
        d = (b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if abs(d) < 1e-12: continue
        x0 = max(0, int(min(a[0], b[0], c[0]))); x1 = min(W-1, int(max(a[0], b[0], c[0]))+1); y0 = max(0, int(min(a[1], b[1], c[1]))); y1 = min(H-1, int(max(a[1], b[1], c[1]))+1)
        for j in range(y0, y1+1):
            for i in range(x0, x1+1):
                u = ((i-a[0])*(c[1]-a[1])-(c[0]-a[0])*(j-a[1]))/d; v = ((b[0]-a[0])*(j-a[1])-(i-a[0])*(b[1]-a[1]))/d
                if u < 0 or v < 0 or u+v > 1: continue
                z = a[2]+u*(b[2]-a[2])+v*(c[2]-a[2])
                if z > zb[j, i]: zb[j, i] = z; ib[j, i] = t; ba[j, i] = u; bb[j, i] = v

def view(V, F, N, az, el, scale, size, ctr, col=None):
    """az: 0 = from +X (animal's left side, nose to the right when az=0 mirrored), degrees. Returns RGB array."""
    a, e = np.radians(az), np.radians(el)
    f = np.array([np.cos(e)*np.cos(a), np.sin(e), np.cos(e)*np.sin(a)])     # towards camera
    r = np.cross([0, 1, 0], f) if abs(el) < 89 else np.array([-np.sin(a), 0, np.cos(a)])*-1; r = r/np.linalg.norm(r); u = np.cross(f, r)
    W, H = size; Q = V-np.asarray(ctr); X = np.stack([W/2+Q@r*scale, H/2-Q@u*scale, Q@f], 1)
    zb = np.full((H, W), -1e9); ib = np.full((H, W), -1, np.int64); ba = np.zeros((H, W)); bb = np.zeros((H, W)); _z(X, F, H, W, zb, ib, ba, bb)
    m = ib >= 0; img = np.ones((H, W, 3))*0.92; t = F[ib[m]]; w = np.stack([1-ba[m]-bb[m], ba[m], bb[m]], 1)
    n = (N[t]*w[..., None]).sum(1); n /= np.linalg.norm(n, axis=1)[:, None]
    L = r*-0.45+u*0.75+f*0.5; L /= np.linalg.norm(L); d = np.clip(n@L, 0, 1)*0.75+0.25*(n@u*0.5+0.5)
    c = np.array([0.78, 0.74, 0.68]) if col is None else (col[t]*w[..., None]).sum(1); img[m] = np.clip(c*d[:, None]*1.15, 0, 1)**(1/1.6); return img

def mirror(V, F, N):
    return np.r_[V, V*[-1, 1, 1]], np.r_[F, F[:, ::-1]+len(V)], np.r_[N, N*[-1, 1, 1]]

def sheet(V, F, N, path, scale, views, cols=2):
    rows = []; cur = []
    for (az, el, size, ctr, sc) in views:
        cur.append(view(V, F, N, az, el, scale*sc, size, ctr))
        if len(cur) == cols: rows.append(np.concatenate(cur, 1)); cur = []
    if cur: rows.append(np.concatenate(cur, 1))
    w = max(r.shape[1] for r in rows); rows = [np.pad(r, ((0, 0), (0, w-r.shape[1]), (0, 0)), constant_values=1) for r in rows]
    Image.fromarray((np.concatenate(rows, 0)*255).astype(np.uint8)).save(path)
