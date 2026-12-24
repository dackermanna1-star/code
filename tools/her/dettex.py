"""Tiling close-up detail (512, 4 layers): leather grain, skin, thread, satin. RG normal, B height, A wear."""
import numpy as np, cv2; from scipy.spatial import cKDTree
N = 512; rng = np.random.default_rng(5); Y, X = np.mgrid[:N, :N]; Pq = np.stack([X.ravel(), Y.ravel()], 1) + .5
def cells(n, jit=1., k=3):
    p = rng.random((n, 2)) * N if jit >= 1 else None; g = int(np.sqrt(n)); a = (np.stack(np.meshgrid(np.arange(g), np.arange(g)), -1).reshape(-1, 2) + .5 + rng.uniform(-.5, .5, (g * g, 2)) * jit) * N / g; t = np.vstack([a + [i * N, j * N] for i in (-1, 0, 1) for j in (-1, 0, 1)]); d, i = cKDTree(t).query(Pq, k=k); return d.reshape(N, N, k) * g / N, (i % len(a)).reshape(N, N, k)
def noise(s, seed=0): r = np.random.default_rng(seed).normal(0, 1, (N, N)); f = np.fft.fft2(r); k = np.hypot(*np.meshgrid(np.fft.fftfreq(N), np.fft.fftfreq(N))); o = np.real(np.fft.ifft2(f * np.exp(-(k * s) ** 2 * 8))); return (o - o.mean()) / o.std()
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def pack(h, amp, wear): h = h - h.mean(); gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * amp; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * amp; n = np.stack([-gx, -gy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); hh = ss(np.percentile(h, 1), np.percentile(h, 99), h) if 0 else np.clip((h - np.percentile(h, 1)) / (np.percentile(h, 99) - np.percentile(h, 1)), 0, 1); return np.dstack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, hh, np.clip(wear, 0, 1)])
L = []
d, i = cells(1500, .95); e = d[..., 1] - d[..., 0]; v = rng.random(1600)[i[..., 0] % 1600]; peb = ss(0, .34, e) * (.75 + .5 * v); d2, _ = cells(180, 1.); cr = 1 - ss(0, .10, d2[..., 1] - d2[..., 0] + .03 * noise(9, 3)); L.append(pack(__import__('scipy.ndimage').ndimage.gaussian_filter(peb, 1.1, mode='wrap') - .55 * cr * ss(-.3, 1., noise(60, 4)) + .10 * noise(14, 5), 1.6, .5 + .25 * noise(50, 6)))
d, i = cells(2600, 1.); e = d[..., 1] - d[..., 0]; L.append(pack(ss(0, .5, e) * .7 - .8 * np.exp(-(d[..., 0] / .16) ** 2) * (rng.random(2700)[i[..., 0] % 2700] > .55) + .18 * noise(10, 7), 1.1, .5 + .25 * noise(40, 8)))
th = 32; u, w = X / N * th, Y / N * th; loop = np.abs(np.sin(np.pi * (u + .35 * np.sin(2 * np.pi * w)))) ** .7 * (.7 + .3 * np.cos(2 * np.pi * w * 2)); L.append(pack(loop + .20 * noise(2.2, 9) + .16 * noise(26, 10), .8, .5 + .25 * noise(30, 11)))
tw = np.abs(np.sin(np.pi * (X + Y) / N * 40)) ** .8; L.append(pack(tw * .6 + .15 * noise(4, 12) + .2 * noise(60, 13), .5, .5 + .25 * noise(40, 14)))
for k, a in enumerate(L): cv2.imwrite(f'../her_det_{k}.png', np.round(np.clip(a, 0, 1)[..., [2, 1, 0, 3]] * 255).astype(np.uint8)); print(k, a.mean((0, 1)).round(2), a.std((0, 1)).round(2))
