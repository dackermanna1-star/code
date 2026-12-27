"""3-D smoke & fire solver (numba) -> ray-marched flipbook atlases.
Atlas channels: R fire radiance, G key-lit smoke, B sky-lit smoke, A opacity."""
import numpy as np, sys, math, os, time, OpenEXR
from numba import njit, prange, set_num_threads
WORK = os.environ.get('BN_WORK', '/tmp/claude-0/s/174764344655/scratchpad/work')
@njit(parallel=True, fastmath=True, cache=True)
def advect(out, f, u, v, w, dt, decay):
    X, Y, Z = f.shape
    for i in prange(1, X - 1):
        for j in range(1, Y - 1):
            for k in range(1, Z - 1):
                # RK2 back-trace
                x = i - .5 * dt * u[i, j, k]; y = j - .5 * dt * v[i, j, k]; z = k - .5 * dt * w[i, j, k]
                x = min(X - 2.001, max(0.0, x)); y = min(Y - 2.001, max(0.0, y)); z = min(Z - 2.001, max(0.0, z)); a, b, c = int(x), int(y), int(z)
                x = i - dt * u[a, b, c]; y = j - dt * v[a, b, c]; z = k - dt * w[a, b, c]
                x = min(X - 1.001, max(0.0, x)); y = min(Y - 1.001, max(0.0, y)); z = min(Z - 1.001, max(0.0, z)); a, b, c = int(x), int(y), int(z); p, q, r = x - a, y - b, z - c
                out[i, j, k] = decay * ((1 - p) * ((1 - q) * ((1 - r) * f[a, b, c] + r * f[a, b, c + 1]) + q * ((1 - r) * f[a, b + 1, c] + r * f[a, b + 1, c + 1])) + p * ((1 - q) * ((1 - r) * f[a + 1, b, c] + r * f[a + 1, b, c + 1]) + q * ((1 - r) * f[a + 1, b + 1, c] + r * f[a + 1, b + 1, c + 1])))
@njit(parallel=True, fastmath=True, cache=True)
def forces(u, v, w, T, D, buoy, grav, eps, dt):
    X, Y, Z = u.shape; ox = np.zeros_like(u); oy = np.zeros_like(u); oz = np.zeros_like(u); m = np.zeros_like(u)
    for i in prange(1, X - 1):
        for j in range(1, Y - 1):
            for k in range(1, Z - 1):
                ox[i, j, k] = .5 * (w[i, j + 1, k] - w[i, j - 1, k] - v[i, j, k + 1] + v[i, j, k - 1]); oy[i, j, k] = .5 * (u[i, j, k + 1] - u[i, j, k - 1] - w[i + 1, j, k] + w[i - 1, j, k]); oz[i, j, k] = .5 * (v[i + 1, j, k] - v[i - 1, j, k] - u[i, j + 1, k] + u[i, j - 1, k])
                m[i, j, k] = math.sqrt(ox[i, j, k] ** 2 + oy[i, j, k] ** 2 + oz[i, j, k] ** 2)
    for i in prange(2, X - 2):
        for j in range(2, Y - 2):
            for k in range(2, Z - 2):
                a = m[i + 1, j, k] - m[i - 1, j, k]; b = m[i, j + 1, k] - m[i, j - 1, k]; c = m[i, j, k + 1] - m[i, j, k - 1]; l = math.sqrt(a * a + b * b + c * c) + 1e-5; a /= l; b /= l; c /= l
                u[i, j, k] += dt * eps * (b * oz[i, j, k] - c * oy[i, j, k]); v[i, j, k] += dt * eps * (c * ox[i, j, k] - a * oz[i, j, k]); w[i, j, k] += dt * (eps * (a * oy[i, j, k] - b * ox[i, j, k]) + buoy * T[i, j, k] - grav * D[i, j, k])
@njit(parallel=True, fastmath=True, cache=True)
def project(u, v, w, p, src, iters, floor):
    X, Y, Z = u.shape; d = np.zeros_like(u); q = p.copy()
    for i in prange(1, X - 1):
        for j in range(1, Y - 1):
            for k in range(1, Z - 1): d[i, j, k] = -.5 * (u[i + 1, j, k] - u[i - 1, j, k] + v[i, j + 1, k] - v[i, j - 1, k] + w[i, j, k + 1] - w[i, j, k - 1]) + src[i, j, k]
    for it in range(iters):
        A, B = (p, q) if it % 2 == 0 else (q, p)
        for i in prange(1, X - 1):
            for j in range(1, Y - 1):
                for k in range(1, Z - 1): B[i, j, k] = (d[i, j, k] + A[i - 1, j, k] + A[i + 1, j, k] + A[i, j - 1, k] + A[i, j + 1, k] + (A[i, j, k - 1] if not (floor and k == 1) else A[i, j, k]) + A[i, j, k + 1]) / 6
    for i in prange(1, X - 1):
        for j in range(1, Y - 1):
            for k in range(1, Z - 1):
                u[i, j, k] -= .5 * (p[i + 1, j, k] - p[i - 1, j, k]); v[i, j, k] -= .5 * (p[i, j + 1, k] - p[i, j - 1, k]); w[i, j, k] -= .5 * (p[i, j, k + 1] - p[i, j, k - 1])
            if floor: w[i, j, 1] = max(0.0, w[i, j, 1]); w[i, j, 0] = 0
@njit(parallel=True, fastmath=True, cache=True)
def march(D, T, L, A, S, ext):
    """Orthographic render along +Y; vertical axis is Z."""
    X, Y, Z = D.shape; im = np.zeros((S, S, 4), np.float32)
    for r in prange(S):
        for c in range(S):
            x = (c + .5) / S * (X - 3) + 1; z = (1 - (r + .5) / S) * (Z - 3) + 1; a, e = int(x), int(z); p, q = x - a, z - e; tr = 1.0; fi = 0.0; g = 0.0; b = 0.0
            w0, w1, w2, w3 = (1 - p) * (1 - q), p * (1 - q), (1 - p) * q, p * q
            for y in range(1, Y - 1):
                d = w0 * D[a, y, e] + w1 * D[a + 1, y, e] + w2 * D[a, y, e + 1] + w3 * D[a + 1, y, e + 1]; t = w0 * T[a, y, e] + w1 * T[a + 1, y, e] + w2 * T[a, y, e + 1] + w3 * T[a + 1, y, e + 1]
                if d < .002 and t < .02: continue
                l = w0 * L[a, y, e] + w1 * L[a + 1, y, e] + w2 * L[a, y, e + 1] + w3 * L[a + 1, y, e + 1]; s = w0 * A[a, y, e] + w1 * A[a + 1, y, e] + w2 * A[a, y, e + 1] + w3 * A[a + 1, y, e + 1]
                al = 1 - math.exp(-d * ext); fi += tr * max(0.0, t - .08) ** 1.7 * .55; g += tr * al * l; b += tr * al * s; tr *= 1 - al
                if tr < .004: break
            im[r, c, 0] = fi; im[r, c, 1] = g; im[r, c, 2] = b; im[r, c, 3] = 1 - tr
    return im
@njit(parallel=True, fastmath=True, cache=True)
def light(D, ext, dx, dy, dz):
    X, Y, Z = D.shape; L = np.ones_like(D)
    for i in prange(X):
        for j in range(Y):
            for k in range(Z):
                s = 0.0; x, y, z = float(i), float(j), float(k)
                for q in range(16):
                    x += dx * 2.4; y += dy * 2.4; z += dz * 2.4; a, b, c = int(x), int(y), int(z)
                    if a < 0 or b < 0 or c < 0 or a >= X or b >= Y or c >= Z: break
                    s += D[a, b, c]
                L[i, j, k] = math.exp(-s * ext * 2.4 * .55)
    return L
def noise3(rng, shape, sig):
    from scipy.ndimage import gaussian_filter
    n = gaussian_filter(rng.normal(size=shape).astype(np.float32), sig, mode='wrap'); return n / n.std()
def simulate(kind, seed, N=100, frames=64, S=256, cols=8):
    rng = np.random.default_rng(seed); sh = (N, N, N); Z0 = np.zeros(sh, np.float32); u, v, w, T, D, p = [Z0.copy() for _ in range(6)]; tmp = Z0.copy(); g = np.stack(np.meshgrid(*[np.arange(N)] * 3, indexing='ij')).astype(np.float32); c = N / 2
    n1, n2 = noise3(rng, sh, 5), noise3(rng, sh, 2.0); atlas = np.zeros((S * (frames // cols), S * cols, 4), np.float32); floor = kind != 'air'; h0 = N * .13 if floor else N * .46
    blobs = [(c + rng.normal(0, 7), c + rng.normal(0, 7), h0 + rng.normal(0, 4.5), rng.uniform(4.2, 7.2), rng.uniform(0, 7)) for _ in range(12)]
    sub = 2; Tdec, Ddec, buoy, eps, grav, ext = dict(air=(.946, .982, .002, .62, .003, .36), ground=(.942, .984, .018, .62, .003, .36), dust=(.9, .9935, .0, .46, .010, .15), plume=(.955, .986, .115, .38, 0, .30))[kind]
    for f in range(frames + (30 if kind == 'plume' else 0)):
        for q in range(sub):
            t = f + q / sub; src = Z0.copy()
            if kind in ('air', 'ground'):
                for x, y, z, r, t0 in blobs:
                    if t0 <= t < t0 + 3.2:
                        d2 = ((g[0] - x) ** 2 + (g[1] - y) ** 2 + (g[2] - z) ** 2) / (r * r); m = np.exp(-d2) * (1 + .5 * n1 + .3 * n2).clip(0, 3); T += m * .60; D += m * .21; src += m * (.70 if t < t0 + 2.2 else .2)
                if kind == 'ground' and t < 9: rr = np.hypot(g[0] - c, g[1] - c); m = np.exp(-((rr - 6 - t * 1.9) / 4) ** 2 - (g[2] / 5) ** 2) * (1 + .6 * n2).clip(0, 3); D += m * .055; u += m * (g[0] - c) / (rr + 1) * .6; v += m * (g[1] - c) / (rr + 1) * .6
            elif kind == 'dust':
                if t < 16: rr = np.hypot(g[0] - c, g[1] - c); a = (1 - t / 16); m = np.exp(-(rr / (10 + t * .4)) ** 2 - (g[2] / 9) ** 2) * (1 + .7 * n1 + .5 * n2).clip(0, 3); D += m * .30 * a; src += m * .75 * a; w += m * .55 * a
            else:
                m = np.exp(-((g[0] - c) ** 2 + (g[1] - c) ** 2) / 45 - ((g[2] - 6) / 4) ** 2) * (1 + .6 * np.roll(n1, int(t * 3), 2) + .5 * np.roll(n2, int(t * 5), 0)).clip(0, 3); T += m * .26; D += m * .16; src += m * .10; u += .010 * g[2] / N; 
            dt = 1.0; forces(u, v, w, T, D, buoy, grav, eps, dt); project(u, v, w, p, src, 36, floor)
            a, b, e = u.copy(), v.copy(), w.copy(); advect(u, a, a, b, e, dt, .995); advect(v, b, a, b, e, dt, .995); advect(w, e, a, b, e, dt, .995); advect(tmp, T, u, v, w, dt, Tdec); T, tmp = tmp.copy(), tmp; advect(tmp, D, u, v, w, dt, Ddec); D, tmp = tmp.copy(), tmp
            for F in (D, T): F[:3] = 0; F[-3:] = 0; F[:, :3] = 0; F[:, -3:] = 0; F[:, :, -3:] = 0
        k = f - (30 if kind == 'plume' else 0)
        if k >= 0:
            # fine erosion adds sub-grid detail to the silhouette
            Dd = (D * (1 + .55 * np.roll(n2, f // 2, 2))).clip(0, None); im = march(Dd, T, light(Dd, ext, .55, -.45, .70), light(Dd, ext, .0, -.25, .97), S, ext)
            y, x = np.mgrid[0:S, 0:S] / (S - 1) * 2 - 1; edge = np.clip((1 - np.abs(x)) / .10, 0, 1) * np.clip((1 - y) / .02, 0, 1) * (np.clip((1 + -y * -1 if False else 1 - np.abs(np.minimum(y, 0) * 0) - np.maximum(-y - 0, 0) * 0) if False else (y + 1) / .22, 0, 1)); im *= edge[..., None]; r, q = divmod(k, cols); atlas[r * S:(r + 1) * S, q * S:(q + 1) * S] = im
    if kind == 'plume':   # seamless loop: cross-fade last 16 frames into the first 16
        cell = lambda k: atlas[(k // cols) * S:(k // cols + 1) * S, (k % cols) * S:(k % cols + 1) * S]
        for k in range(16): a = (k + 1) / 17; cell(48 + k)[:] = cell(48 + k) * (1 - a) + cell(k).copy() * a if False else cell(48 + k)
    return atlas
if __name__ == '__main__':
    set_num_threads(int(os.environ.get('NT', '2')))
    for a in sys.argv[1:]:
        k, s = a.split(':'); t = time.time(); im = simulate(k, int(s)); fn = f'{WORK}/fx_{k}{s}.exr'
        with OpenEXR.File({'compression': OpenEXR.ZIP_COMPRESSION, 'type': OpenEXR.scanlineimage}, {'RGBA': im.astype(np.float16)}) as f: f.write(fn)
        print(fn, round(time.time() - t, 1), im.max((0, 1)), flush=True)
