"""One-off data: an aerial city, the Kyushu relief map, galaxies cut out of the Hubble Ultra Deep Field,
an electron detection record, and two almost identical weathers."""
import numpy as np, cv2, sys, math, time
from numba import njit, prange
O = '/opt/work/pre/'

@njit(cache=True)
def hsh(a, b, c):
    h = (a * 374761393 + b * 668265263 + c * 2147483647 + 1013) & 0xFFFFFFFF; h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF; return ((h ^ (h >> 16)) & 0xFFFFFF) / 16777216.

@njit(cache=True)
def bld(u, v, d, BW, BH, LW, rw):
    """height-ish brightness of a building at local coordinates, 0 = none, -1 = road"""
    bx = math.floor(u / BW); by = math.floor(v / BH); fx = u - bx * BW; fy = v - by * BH; r = rw * (2.1 if bx % 5 == 0 else 1); s = rw * (1.8 if by % 6 == 0 else 1)
    if fx < r or fy < s: return -1.
    if hsh(int(bx), int(by), d + 5) < .05: return -2.
    lx = math.floor((fx - r) / LW); ly = math.floor((fy - s) / (LW * 1.25)); gx = (fx - r) - lx * LW; gy = (fy - s) - ly * LW * 1.25; k = int(bx * 97 + lx); q = int(by * 89 + ly)
    if hsh(k, q, d) < .14: return 0.
    i0 = .08 + .16 * hsh(k, q, d + 1); i1 = .08 + .18 * hsh(k, q, d + 2); j0 = .08 + .15 * hsh(k, q, d + 3); j1 = .08 + .22 * hsh(k, q, d + 4); a = gx / LW; b = gy / (LW * 1.25)
    if a > i0 and a < 1 - i1 and b > j0 and b < 1 - j1:
        c = .22 + .25 * hsh(k, q, d + 6); ridge = (b - j0) / (1 - j1 - j0) if hsh(k, q, d + 7) < .5 else (a - i0) / (1 - i1 - i0); return c * (1.14 if ridge < .5 else .86)
    return 0.

@njit(cache=True, parallel=True)
def city_px(n, C, noise, riv):
    out = np.zeros((n, n), np.float32)
    for y in prange(n):
        for x in range(n):
            b = 1e18; d = 0
            for i in range(C.shape[0]):
                q = (x - C[i, 0]) ** 2 + (y - C[i, 1]) ** 2 + noise[y, x] * 2.2e5
                if q < b: b = q; d = i
            t = C[d, 2]; c, s = math.cos(t), math.sin(t); u = x * c + y * s + 9000; v = -x * s + y * c + 9000; BW, BH, LW, rw = C[d, 3], C[d, 4], C[d, 5], C[d, 6]
            w = bld(u, v, d, BW, BH, LW, rw); g = .235 + .07 * (noise[y, x] - .5)
            if w == -1.: col = .335
            elif w == -2.: col = .19 + .10 * noise[(y * 5) % n, (x * 5) % n]
            elif w > 0: col = w
            else:
                sh = 4.0 if LW < 30 else 9.; x2, y2 = x - sh, y - sh * .8; w2 = bld(x2 * c + y2 * s + 9000, -x2 * s + y2 * c + 9000, d, BW, BH, LW, rw); col = .10 if w2 > 0 else g
            r = riv[y]; dist = abs(x - r) - 62 - 9 * math.sin(y * .004)
            if dist < 0:
                br = (y % 610) < 15 or 1540 < y < 1556; col = .52 if br else .115 + .015 * noise[y, x]
            elif dist < 9: col = .33
            tr = abs((x * .42 + y - 3050) + 120 * math.sin(x * .0011)); 
            if tr < 13: col = .34 if (int(tr) % 6) < 3 else .22
            out[y, x] = col
    return out

def city():
    from engine import field
    n = 4600; r = np.random.default_rng(11); k = 26; C = np.zeros((k, 7)); C[:, 0] = r.uniform(0, n, k); C[:, 1] = r.uniform(0, n, k); C[:, 2] = r.normal(.18, .16, k); C[:, 3] = r.uniform(62, 98, k); C[:, 4] = r.uniform(58, 120, k); C[:, 5] = r.uniform(8.5, 13, k); C[:, 6] = r.uniform(3, 5, k)
    for i in (3, 9): C[i, 3:] = (260, 330, 74, 9)
    C[3, :2] = (2560, 2150); C[9, :2] = (3600, 900)
    N = cv2.resize(field(1024, 3.2, 3), (n, n), interpolation=cv2.INTER_CUBIC); y = np.arange(n); riv = 1750 + 330 * np.sin(y * .00125 + .6) + 70 * np.sin(y * .0041)
    im = city_px(n, C, N, riv.astype(np.float64)); im = cv2.GaussianBlur(im, (0, 0), .8); im = im * (.82 + .36 * cv2.resize(field(512, 2.6, 8), (n, n), interpolation=cv2.INTER_CUBIC)); np.save(O + 'city.npy', im.astype(np.float16)); cv2.imwrite(O + 'city.jpg', np.clip(im[:2400, :2400] * 255 * 1.4, 0, 255))

def kyushu():
    H = np.load('/opt/assets/geo/kyushu.npy'); H = np.clip(H, -200, 2000).astype(np.float32); land = (H > .5).astype(np.uint8); land = cv2.morphologyEx(land, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); L = cv2.GaussianBlur(land.astype(np.float32), (0, 0), .9)
    h = cv2.GaussianBlur(np.maximum(H, 0), (0, 0), 1.1); px = 64.; gx = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3) / 8 / px; gy = cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3) / 8 / px; ex = 2.3
    nx, ny, nz = -gx * ex, -gy * ex, 1.; l = np.sqrt(nx * nx + ny * ny + 1); sun = np.array([-.55, -.50, .67]); sh = np.clip((nx * sun[0] + ny * sun[1] + nz * sun[2]) / l, 0, 1)
    ao = np.clip((h - cv2.GaussianBlur(h, (0, 0), 14)) / 260, -1, 1); base = .060 + .22 * sh ** 1.6 + .035 * ao + .05 * np.clip(h / 1500, 0, 1)
    d = cv2.distanceTransform(1 - land, cv2.DIST_L2, 5); sea = .017 + .030 * np.exp(-d / 26) + .012 * np.exp(-d / 150); im = base * L + sea * (1 - L); edge = np.exp(-((d - 1.0) / 1.2) ** 2) * (1 - land) * .16; im = im + edge
    rgb = np.stack([im * 1.0, im * 1.02, im * 1.06], -1); np.save(O + 'kyushu.npy', rgb.astype(np.float16)); cv2.imwrite(O + 'kyushu.jpg', np.clip(rgb[..., ::-1] * 255 * 2.4, 0, 255)[::2, ::2])

def galaxies():
    im = cv2.imread('/opt/assets/space/hudf.jpg').astype(np.float32)[..., ::-1] / 255; im = im[200:-200, 200:-200]; g = im.max(-1); bg = np.median(im[::7, ::7].reshape(-1, 3), 0); im = np.clip(im - bg - .018, 0, 1); s = cv2.GaussianBlur(g, (0, 0), 2.0)
    n, lab, st, ce = cv2.connectedComponentsWithStats((s > float(np.median(g[::7, ::7])) + .075).astype(np.uint8)); S = []
    for i in range(1, n):
        x, y, w, h, a = st[i]
        if a < 60 or max(w, h) > 420: continue
        c = ce[i]; R = int(max(w, h) * .8 + 8); x0, y0 = int(c[0]) - R, int(c[1]) - R
        if x0 < 0 or y0 < 0 or x0 + 2 * R > im.shape[1] or y0 + 2 * R > im.shape[0]: continue
        p = im[y0:y0 + 2 * R, x0:x0 + 2 * R].copy(); q = cv2.dilate((lab[y0:y0 + 2 * R, x0:x0 + 2 * R] == i).astype(np.float32), np.ones((7, 7))); q = cv2.GaussianBlur(q, (0, 0), max(1.5, R * .10)); r = np.hypot(*np.mgrid[-R:R, -R:R]) / R; p *= (q * np.clip((1 - r) * 4, 0, 1))[..., None]; S.append((a, p))
    S.sort(key=lambda t: -t[0]); S = S[:1400]; print('galaxies', len(S), [s[1].shape[0] for s in S[:5]]); np.save(O + 'gal.npy', np.array([s[1].astype(np.float16) for s in S], dtype=object), allow_pickle=True)

def electrons():
    """Detections drawn from the real two-slit probability: cos^2 fringes under a sinc^2 envelope."""
    r = np.random.default_rng(4); N = 60000; X = []
    while len(X) < N:
        x = r.uniform(-1, 1, 200000); p = np.cos(np.pi * x * 7.5) ** 2 * np.sinc(x * 1.55) ** 2; X += list(x[r.random(x.size) < p])
    x = np.array(X[:N]); y = np.clip(r.normal(0, .42, N), -1, 1) * .999; y = r.uniform(-1, 1, N); np.save(O + 'electrons.npy', np.stack([x, y], 1).astype(np.float32))

_T, _U = np.float32(1 / 3), np.float32(2 / 3)
def weather0(): weather(only=0)
def weather1(): weather(only=1)
def weather(n=448, frames=440, sub=7, only=None):
    """2-D turbulence, run twice. The second run starts with one extra eddy, too small to see, in one place."""
    import scipy.fft as F
    k = np.fft.fftfreq(n, 1 / n); kx, ky = np.meshgrid(k[:n // 2 + 1], k); k2 = kx ** 2 + ky ** 2; k2i = np.where(k2 > 0, 1 / np.maximum(k2, 1), 0).astype(np.float32); kx, ky, k2 = (z.astype(np.float32) for z in (kx, ky, k2)); de = (np.abs(kx) < n / 3) & (np.abs(ky) < n / 3); r = np.random.default_rng(8)
    a = np.exp(-((np.sqrt(k2) - 7) / 3.) ** 2) * np.exp(2j * np.pi * r.random(k2.shape)); w0 = F.irfft2(a, (n, n)); w0 = w0 / w0.std() * 6.5; dt = np.float32(.0030); nu = 1.0e-7; out = []; f = lambda z: F.rfft2(z, workers=1); fi = lambda z: F.irfft2(z, (n, n), workers=1)
    yy, xx = np.mgrid[0:n, 0:n]; bump = np.exp(-((xx - n * .37) ** 2 + (yy - n * .52) ** 2) / 30.) * 7.0
    for run in range(2) if only is None else [only]:
        w = f((w0 + (bump if run else 0)).astype(np.float32)); fr = np.zeros((frames, n, n), np.uint8); q0 = np.clip(.5 + .22 * w0 / 6.5 + .25 * np.sin(xx / n * 6.283 * 3) * np.sin(yy / n * 6.283 * 2), 0, 1); q = f(q0.astype(np.float32))
        def rhs(w, q):
            psi = w * k2i; u = fi(1j * ky * psi); v = fi(-1j * kx * psi); A = -f(u * fi(1j * kx * w) + v * fi(1j * ky * w)) * de; B = -f(u * fi(1j * kx * q) + v * fi(1j * ky * q)) * de; return A, B
        damp = np.exp(-nu * k2 ** 2 * dt).astype(np.float32); damq = np.exp(-5e-8 * k2 ** 2 * dt).astype(np.float32)
        for i in range(frames):
            for _ in range(sub if i else 1):      # third-order Runge-Kutta, then a little viscosity
                a, b = rhs(w, q); w1, q1 = w + dt * a, q + dt * b; a, b = rhs(w1, q1); w2, q2 = .75 * w + .25 * (w1 + dt * a), .75 * q + .25 * (q1 + dt * b); a, b = rhs(w2, q2); w = (w * _T + _U * (w2 + dt * a)) * damp; q = (q * _T + _U * (q2 + dt * b)) * damq
            fr[i] = np.clip(fi(q), 0, 1) * 255
        out.append(fr); print('run', run, flush=True)
    if only is not None: np.save(O + f'weather{only}.npy', out[0]); return
    A = np.stack(out); np.save(O + 'weather.npy', A); print([round(float(np.abs(A[0, i].astype(float) - A[1, i]).mean()), 2) for i in range(0, frames, 70)])

if __name__ == '__main__':
    for f in sys.argv[1:]: t = time.time(); globals()[f](); print(f, round(time.time() - t, 1), 's', flush=True)
