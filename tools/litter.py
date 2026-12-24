"""Crumpled paper, tissue, butts, cans, wrappers. Paper is a small cloth simulation (position based) in a shrinking cage."""
import numpy as np, math, numba as nb
from meshlib import *

@nb.njit(cache=True)
def _sim(p, q, con, rest, R0, R1, steps, floor, sep, seed, flat_axis):
    n = len(p); np.random.seed(seed); H = 1024
    for it in range(steps):
        a = it / steps; R = R0 + (R1 - R0) * min(1., a * 1.25)
        for i in range(n):
            for k in range(3): v = (p[i, k] - q[i, k]) * .90; q[i, k] = p[i, k]; p[i, k] += v
            p[i, 2] -= .00006
        for sub in range(10):
            for c in range(len(con)):
                i, j = con[c]; d = p[j] - p[i]; l = math.sqrt(d[0]**2 + d[1]**2 + d[2]**2) + 1e-9; k = (l - rest[c, 0]) / l * .5 * rest[c, 1]; p[i] += d * k; p[j] -= d * k
            for i in range(n):
                r = math.sqrt(p[i, 0]**2 + p[i, 1]**2 + (p[i, 2] * flat_axis)**2)
                if r > R: s = 1 - (1 - R / r) * .5; p[i] *= s
        if it % 2 == 0:  # particle self-collision through a hash grid
            head = np.full(H, -1, np.int64); nxt = np.full(n, -1, np.int64); cell = np.floor(p / sep).astype(np.int64)
            for i in range(n): h = (cell[i, 0]*73856093 ^ cell[i, 1]*19349663 ^ cell[i, 2]*83492791) % H; nxt[i] = head[h]; head[h] = i
            for i in range(n):
                for x in range(-1, 2):
                    for y in range(-1, 2):
                        for z in range(-1, 2):
                            h = ((cell[i, 0]+x)*73856093 ^ (cell[i, 1]+y)*19349663 ^ (cell[i, 2]+z)*83492791) % H; j = head[h]
                            while j >= 0:
                                if j > i:
                                    d = p[j] - p[i]; l2 = d[0]**2 + d[1]**2 + d[2]**2
                                    if 1e-14 < l2 < sep * sep: l = math.sqrt(l2); k = (l - sep) / l * .35; p[i] += d * k; p[j] -= d * k
                                j = nxt[j]
    return p

def sheet(w, h, n, rng, R1, steps=260, flat_axis=1., mat="towel", up=1):
    """simulate a w x h sheet squeezed into radius R1; returns a dense creased mesh resting on z=0"""
    nx = n; ny = max(6, int(n * h / w)); u, v = np.meshgrid(np.linspace(-w/2, w/2, nx), np.linspace(-h/2, h/2, ny)); k = rng.normal(0, 1, (6, 2)) * 22
    z = sum(np.sin(u * a + v * b + i) for i, (a, b) in enumerate(k)) * .004; p = np.c_[u.ravel(), v.ravel(), z.ravel()] + rng.normal(0, .0004, (nx * ny, 3)); I = np.arange(nx * ny).reshape(ny, nx); con = []; dx = w / (nx - 1)
    for a, b, s in ((I[:, :-1], I[:, 1:], 1.), (I[:-1], I[1:], 1.), (I[:-1, :-1], I[1:, 1:], .8), (I[:-1, 1:], I[1:, :-1], .8), (I[:, :-2], I[:, 2:], .07), (I[:-2], I[2:], .07)): con.append((np.c_[a.ravel(), b.ravel()], s))
    c = np.vstack([a for a, _ in con]); st = np.concatenate([np.full(len(a), s) for a, s in con]); rest = np.c_[np.linalg.norm(p[c[:, 0]] - p[c[:, 1]], axis=1), st]; r = _sim(p.copy(), p.copy(), c, rest, math.hypot(w, h) * .52, R1, steps, 0., dx * .8, int(rng.integers(1e9)), flat_axis)
    r = r @ euler(*rng.uniform(0, TAU, 3)).T if flat_axis == 1 else r; r[:, 2] -= np.quantile(r[:, 2], .02); r[:, 2] = np.where(r[:, 2] < 0, r[:, 2] * .12, r[:, 2]) + .0012
    f = grid(nx, ny); m = M(r, f, None, mat); e = np.linalg.norm(r[c[:4*nx*ny//2, 0]] - r[c[:4*nx*ny//2, 1]], axis=1); m = flat(m, 32); m.uv[:] = 0; m.rnd[:] = rng.random(3); m.mask[:, 0] = rng.uniform(.05, .5); return m

def ribbon(P, w, mat="paper", rng=None, wave=.002):
    """toilet paper strip following a 3-D path, curling at the edges"""
    P = spline(P, max(30, len(P) * 14)); T = nrm(np.gradient(P, axis=0)); up = np.array([0, 0, 1.]); S = nrm(np.cross(up, T)); n = 7; t = np.linspace(-.5, .5, n); a = rng.uniform(0, 6, 4); s = np.arange(len(P)) * .35
    V = P[:, None] + S[:, None] * (t * w)[None, :, None] + np.array([0, 0, 1.]) * (wave * (np.sin(s[:, None] * 1.3 + t[None] * 5 + a[0]) + .7 * np.sin(s[:, None] * .6 - t[None] * 8 + a[1]) + 1.7) + .006 * np.abs(t[None] * 2) ** 3 * (1 + np.sin(s * .5 + a[2]))[:, None])[..., None]
    m = M(V.reshape(-1, 3), grid(n, len(P)), None, mat, rnd=rng.random(3), mask=(rng.uniform(.05, .35), 0, 0, 0)); m.f = m.f if m.n[:, 2].mean() > 0 else m.f[:, ::-1]; m.n = m.n if m.n[:, 2].mean() > 0 else -m.n; return m

def butt(rng):
    L = rng.uniform(.026, .042); b = rng.normal(0, .5); r = .0039; P = [(0, 0, 0), (L*.4, 0, 0), (L, L * .35 * b, 0)]; P = spline(np.array(P, float), 12); sq = 1 - .45 * np.exp(-((np.linspace(0, 1, 12) - .75) / .2) ** 2) * rng.random(); m = tube(P, r * sq, 9, "cig_paper"); x = m.v[:, 0]; fl = .021 / L
    m.mat[x < .021] = MAT["cig_filter"]; m.mat[x > L * .93] = MAT["ash"]; m.v[:, 2] = m.v[:, 2] * rng.uniform(.6, 1) + r * .8; m.rnd[:] = rng.random(3); m.mask[:, 0] = rng.uniform(.1, .6); return m
def can(rng, layer, cell, crush=.5):
    pr = [(0, .006), (.020, .004), (.0235, 0), (.027, .004), (.0325, .012), (.033, .02)] + [(.033, z) for z in np.linspace(.024, .103, 16)] + [(.0325, .106), (.0275, .1145), (.0265, .1165), (.0258, .1155), (.0250, .1125), (0, .1125)]
    m = lathe(pr, 36, "tex"); z = m.v[:, 2]; bd = (z > .012) & (z < .1055); u0, v0, u1, v1 = cell; m.uv[:, 0] = u0 + (m.uv[:, 0] * .999) * (u1 - u0); m.uv[:, 1] = v0 + np.clip((z - .012) / .094, 0, 1) * (v1 - v0); m.rnd[:, 0] = layer / 255.; m.mat[~bd] = MAT["stainless"]; m.rnd[~bd] = rng.random(3)
    if crush:
        a = rng.uniform(0, TAU); d = np.array([math.cos(a), math.sin(a)]); s = m.v[:, :2] @ d / .033; k = crush * np.exp(-((z - rng.uniform(.045, .07)) / .026) ** 2); m.v[:, :2] -= np.outer(k * np.maximum(s, -.1) * .036, d); q = np.arctan2(m.v[:, 1], m.v[:, 0]); m.v[:, :2] *= (1 + .05 * k * np.sin(q * 5 + z * 160))[:, None]; m.v[:, 0] += crush * .012 * np.sin(z * 30); m.n = vnormals(m.v, m.f); m = M(m.v, m.f, m.n, m.mat, m.rnd, m.mask, m.uv, m.tl)
    m.mask[:, 0] = .25; m.mask[:, 3] = .5; return m
def cup(rng, layer, cell, crush=.3):
    pr = [(.026, .004), (.0265, 0), (.028, .001), (.041, .092), (.0425, .094), (.0425, .0965), (.0405, .096), (.0275, .006), (0, .006)]; m = lathe(pr, 36, "tex"); z = m.v[:, 2]; u0, v0, u1, v1 = cell; o = (m.n[:, 0]*m.v[:, 0] + m.n[:, 1]*m.v[:, 1]) > 0; m.uv[:, 0] = u0 + m.uv[:, 0]*(u1-u0); m.uv[:, 1] = v0 + np.clip(z/.094, 0, 1)*(v1-v0); m.rnd[:, 0] = layer/255.; m.mat[~o] = MAT["paper"]; m.rnd[~o] = .5; m.mask[~o, 1] = .6
    a = rng.uniform(0, TAU); d = np.array([math.cos(a), math.sin(a)]); m.v[:, :2] -= np.outer(crush * (m.v[:, :2] @ d) * (z / .095), d); m.n = vnormals(m.v, m.f); m.mask[:, 0] = .2; return m
def pet(rng):
    pr = [(0, .012), (.018, .006), (.024, 0), (.030, .004), (.0325, .018)] + [(.0325 + .0012 * math.sin(z * 520) * (.03 < z < .13), z) for z in np.linspace(.022, .135, 40)] + [(.030, .15), (.020, .172), (.0135, .186), (.0132, .192), (.016, .194), (.016, .1965), (.0132, .198), (.0132, .205)]
    m = lathe(pr, 30, "pet"); z = m.v[:, 2]; k = .75 * np.exp(-((z - .08) / .04) ** 2); q = np.arctan2(m.v[:, 1], m.v[:, 0]); m.v[:, 0] *= 1 - k * .7; m.v[:, :2] *= (1 + .10 * k * np.sin(q * 3 + z * 90))[:, None]; m.v[:, 0] += .012 * np.sin(z * 22); m.n = vnormals(m.v, m.f); c = lathe([(0, .0215), (.0146, .0215), (.0152, .021), (.0152, .006), (.0148, .0055)][::-1], 30, "plastic_white").xf(None, (.012 * math.sin(.19*22), 0, .185)); return join([m, c])
def shard(rng, s=.03, mat="tile_white", h=.0075):
    n = rng.integers(3, 6); a = np.sort(rng.uniform(0, TAU, n)); q = np.c_[np.cos(a), np.sin(a)] * s * rng.uniform(.5, 1.1, n)[:, None]
    if abs(np.sum(q[:, 0]*np.roll(q[:, 1], -1)-np.roll(q[:, 0], -1)*q[:, 1])) < s*s*.35: a = np.linspace(0, TAU, 4)[:-1]; q = np.c_[np.cos(a), np.sin(a)] * s * .7
    m = plate(q, h, "biscuit"); m.mat[m.n[:, 2] > .9] = MAT[mat]; m.rnd[:] = rng.random(3); m.mask[:, 0] = .3; return m if rng.random() < .75 else m.xf(rot((1, 0, 0), math.pi), (0, 0, h))
def hair(rng, L=.09):
    t = np.linspace(0, 1, 16); a = np.cumsum(rng.normal(0, .35, 16)) + rng.uniform(0, 6); P = np.c_[np.cumsum(np.cos(a)), np.cumsum(np.sin(a)), np.zeros(16)] * L / 16; P[:, 2] = .0006; return tube(P, .00011, 3, "rubber", cap=False)
def wrapper(rng, layer, cell):
    m = sheet(rng.uniform(.07, .13), rng.uniform(.05, .09), 22, rng, rng.uniform(.035, .06), 160, 1.8, "tex"); g = cell; nx = 22; return m
