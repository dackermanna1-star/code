#!/usr/bin/env python3
"""Tileable 64^3 RG8 noise volume (R: billowy Perlin-Worley base, G: Worley detail).  gen_noise.py <assets>"""
import sys, gzip, numpy as np
from scipy.spatial import cKDTree
N = 64; g = (np.stack(np.meshgrid(*[np.arange(N)] * 3, indexing='ij'), -1).reshape(-1, 3) + .5) / N; r = np.random.default_rng(7)
def worley(k):
    c = np.stack(np.meshgrid(*[np.arange(k)] * 3, indexing='ij'), -1).reshape(-1, 3); p = (c + r.random(c.shape)) / k
    d, _ = cKDTree(p % 1, boxsize=1).query(g % 1); return np.clip(1 - d * k / 1.05, 0, 1).reshape(N, N, N)
def perlin(k):
    G = r.normal(size=(k, k, k, 3)); G /= np.linalg.norm(G, axis=-1, keepdims=True); q = g * k; i = np.floor(q).astype(int); f = q - i; u = f ** 3 * (f * (f * 6 - 15) + 10); o = 0
    for c in np.ndindex(2, 2, 2): c = np.array(c); w = np.prod(np.where(c, u, 1 - u), 1); j = (i + c) % k; o = o + w * np.einsum('ij,ij->i', G[j[:, 0], j[:, 1], j[:, 2]], f - c)
    return o.reshape(N, N, N)
P = sum(perlin(k) * a for k, a in ((3, 1), (6, .5), (12, .25), (24, .12))); P = np.clip(P / (P.std() * 5) + .5, 0, 1)
W = worley(3) * .6 + worley(7) * .27 + worley(14) * .13; W = (W - W.min()) / np.ptp(W); D = worley(6) * .55 + worley(12) * .3 + worley(24) * .15; D = (D - D.min()) / np.ptp(D)
R = np.clip((P - (W * .55 - .55)) / (1.55 - W * .0) , 0, 1); R = P * .5 + W * .5; R = np.clip((R - np.percentile(R, .5)) / (np.percentile(R, 99.5) - np.percentile(R, .5)), 0, 1)
v = (np.stack([R, D], -1) * 255 + .5).astype(np.uint8); open(sys.argv[1] + '/noise3d.bin', 'wb').write(gzip.compress(v.tobytes(), 9)); print(v.shape, v.mean((0, 1, 2)))
