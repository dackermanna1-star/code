"""Cycles output -> game textures: denoised sqrt-encoded lightmaps (webp), half-float probe volumes with buried probes filled in, and scales.
usage: process_bake.py <bakedir> <repo> [world.json rooms used to find buried probes]"""
import sys, json, numpy as np, os
from PIL import Image
from scipy.ndimage import uniform_filter, gaussian_filter
B, REPO = sys.argv[1:3]; W = json.load(open(f'{REPO}/assets/world/world.json')); meta = {}
def denoise(a, r=2, eps=.02):  # guided filter on itself in a perceptual space: keeps shadow edges, removes fireflies and grain
    g = np.sqrt(np.maximum(a, 0)); l = g.mean(2, keepdims=True); s = (2 * r + 1, 2 * r + 1, 1); f = lambda x: uniform_filter(x, s, mode='nearest')
    m = f(l); v = f(l * l) - m * m; e = eps * (m + .05) ** 2; k = v / (v + e); mg = f(g); cov = f(l * g) - m * mg; A = cov / (v + e); b = mg - A * m; return np.maximum(f(A) * l + f(b), 0) ** 2
for n in ('int_A', 'int_B', 'ext_A', 'ext_B'):
    p = f'{B}/{n}.npy'
    if not os.path.exists(p): print('missing', n); continue
    a = np.load(p).astype(np.float32); valid = a.sum(2, keepdims=True) > 1e-5; a = denoise(a, 2, .03 if n[0] == 'i' else .05); s = float(np.percentile(a[valid[..., 0]], 99.9)) * 1.15 if valid.any() else 1; s = max(s, .02); e = np.sqrt(np.clip(a / s, 0, 1)); e = e + (np.random.default_rng(1).random(e.shape) - .5) / 255
    Image.fromarray((np.clip(e[::-1], 0, 1) * 255 + .5).astype(np.uint8)).save(f'{REPO}/assets/world/{n}.webp', quality=88, method=5); meta[n] = round(s, 4); print(n, 'scale', s, os.path.getsize(f'{REPO}/assets/world/{n}.webp') // 1024, 'KB')
GR = [dict(o=(-11.0, 0.0, .35), d=(1.0, 1.0, .95), n=(20, 16, 3)), dict(o=(-27, -34, .4), d=(3.0, 3.0, 1.9), n=(19, 21, 3))]; N = sum(int(np.prod(g['n'])) for g in GR) * 6; C = int(np.ceil(np.sqrt(N))); blob = b''
rooms = [(r[1], -r[4], r[3], -r[2]) for r in W['rooms']]; inside = lambda x, y, m: any(x0 + m <= x <= x1 - m and y0 + m <= y <= y1 - m for x0, y0, x1, y1 in rooms)
def solid(x, y, z): return any(c[0] - .02 < x < c[3] + .02 and -c[5] - .02 < y < -c[2] + .02 and c[1] - .02 < z < c[4] + .02 for c in W['cols'])
for grp in 'AB':
    a = np.load(f'{B}/probes_{grp}.npy').astype(np.float32); T = 4; q = a.reshape(C, T, C, T, 3)[:, 1:3, :, 1:3].mean((1, 3)).reshape(C * C, 3)[:N]; off = 0
    for gi, g in enumerate(GR):
        nx, ny, nz = g['n']; m = nx * ny * nz; v = q[off * 6:(off + m) * 6].reshape(nz, ny, nx, 6, 3); off += m; ok = np.zeros((nz, ny, nx), bool)
        for k in range(nz):
            for j in range(ny):
                for i in range(nx): x, y, z = (g['o'][t] + (i, j, k)[t] * g['d'][t] for t in range(3)); ins = inside(x, y, .1 if gi == 0 else -.25); ok[k, j, i] = (ins if gi == 0 else not ins) and not solid(x, y, z)
        v = np.where(ok[..., None, None], v, 0)
        for _ in range(6):  # grow valid neighbours into walls and furniture so interpolation near them stays sane
            w = np.zeros(ok.shape, np.float32); s = np.zeros_like(v)
            for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1), (2, 1), (2, -1)):
                o2 = np.roll(ok, d, ax); v2 = np.roll(v, d, ax); sl = [slice(None)] * 3; sl[ax] = 0 if d > 0 else -1; o2[tuple(sl)] = False; wt = .35 if ax == 0 and gi == 0 else 1; w += o2 * wt; s += v2 * o2[..., None, None] * wt
            new = ~ok & (w > 0); v = np.where(new[..., None, None], s / np.maximum(w, 1e-5)[..., None, None], v); ok = ok | new
        t = np.zeros((nz * 6, ny, nx, 4), np.float16); t[..., 3] = 1
        for f in range(6): t[f * nz:(f + 1) * nz, ..., :3] = v[:, :, :, f]
        blob += t.tobytes(); print('probes', grp, gi, 'mean', v.mean())
open(f'{REPO}/assets/world/probes.bin', 'wb').write(blob); meta['grids'] = [dict(o=g['o'], d=g['d'], n=g['n']) for g in GR]; json.dump(meta, open(f'{REPO}/assets/world/bake.json', 'w')); print(meta)
