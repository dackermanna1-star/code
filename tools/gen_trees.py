#!/usr/bin/env python3
"""Grow the forest's tree variants.   python gen_trees.py <out_dir>

Space-colonisation skeletons inside clumped crown envelopes -> pipe-model radii -> tapered bark tubes
plus bent leaf-spray cards.  Crown occlusion is ray-marched through the foliage density and stored
per vertex.  Two LODs per variant; the renderer bakes impostors from LOD0 at start-up.
Writes trees.bin + trees.json (vertex streams are quantised, see `emit`).
"""
import sys, os, json, math
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, map_coordinates

OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
# h height, cb crown base, cr crown radius, tr trunk radius, row leaf-atlas row, cards LOD0/LOD1, cs card size
SPEC = [
    dict(name='oak_open',   seed=3,  h=17.5, cb=2.6, cr=7.6, tr=.46, row=0, bark=0, n0=1750, n1=430, cs=1.65, top=.55, clumps=46, up=.10, droop=.12),
    dict(name='oak_a',      seed=11, h=22.5, cb=7.5, cr=6.2, tr=.40, row=0, bark=0, n0=1450, n1=360, cs=1.75, top=.72, clumps=34, up=.22, droop=.06),
    dict(name='oak_b',      seed=23, h=20.0, cb=5.5, cr=6.8, tr=.43, row=0, bark=0, n0=1500, n1=380, cs=1.75, top=.62, clumps=38, up=.14, droop=.10),
    dict(name='beech_a',    seed=37, h=24.5, cb=8.0, cr=5.4, tr=.34, row=1, bark=1, n0=1500, n1=370, cs=1.65, top=.86, clumps=36, up=.30, droop=.10),
    dict(name='beech_b',    seed=41, h=20.5, cb=4.2, cr=5.0, tr=.29, row=1, bark=1, n0=1400, n1=350, cs=1.55, top=.84, clumps=36, up=.26, droop=.12),
    dict(name='young',      seed=59, h=11.5, cb=2.2, cr=2.9, tr=.13, row=2, bark=2, n0=800,  n1=210, cs=1.25, top=.86, clumps=24, up=.30, droop=.05),
    dict(name='shrub',      seed=67, h=4.2,  cb=.25, cr=2.2, tr=.045, row=2, bark=2, n0=480, n1=140, cs=1.05, top=.5, clumps=16, up=.15, droop=.05, stems=6),
]


def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def grow(S):
    r = np.random.default_rng(S['seed']); H, CB, CR = S['h'], S['cb'], S['cr']
    cy, ry = (H + CB) / 2, (H - CB) / 2
    # clumped envelope: foliage billows sitting on and in an egg-shaped crown
    cl, tries = [], 0
    while len(cl) < S['clumps'] and tries < 9000:
        tries += 1
        d = unit(r.normal(size=3)); k = r.random() ** (1 / 2.2) * .86
        p = d * k; yy = p[1]; w = (1 - .28 * yy) if yy > 0 else (1 + .12 * yy)
        c = np.array([p[0] * CR * w, cy + yy * ry, p[2] * CR * w]); rad = CR * r.uniform(.24, .42)
        if c[1] - rad * .55 < CB * .92: continue
        if all(np.linalg.norm(c - q) > .55 * (rad + s) for q, s in cl): cl.append((c, rad))
    pts = []
    for c, rad in cl:
        n = int(75 * (rad / 1.6) ** 2 + 26); q = unit(r.normal(size=(n, 3))) * (r.random((n, 1)) ** (1 / 2.6)) * rad; q[:, 1] *= .78; pts.append(c + q)
    A = np.concatenate(pts); A = A[A[:, 1] > CB * .8]
    step = .42 if H > 8 else .2
    P, par = [], []
    for s in range(S.get('stems', 1)):
        p = np.array([0., -.35, 0.]); d = np.array([0., 1., 0.])
        if S.get('stems'): a = s * 2.4 + r.random(); p = np.array([math.cos(a) * .12, -.1, math.sin(a) * .12]); d = unit(np.array([math.cos(a) * .55, 1, math.sin(a) * .55]))
        wob = r.normal(size=(3, 2)) * .034; th = H * S['top'] if not S.get('stems') else H * .45; prev = -1; k = 0
        while p[1] < th:
            P.append(p.copy()); par.append(prev); prev = len(P) - 1; k += 1
            t = p[1] / H; dd = d + np.array([sum(wob[i, 0] * math.sin((i + 1) * 2.3 * t * 2 + i) for i in range(3)), 0, sum(wob[i, 1] * math.cos((i + 1) * 2.1 * t * 2 + i) for i in range(3))]) * 2.2
            p = p + unit(dd) * step
    P = [np.asarray(q) for q in P]; ntr = len(P)
    di, dk = (7.5, .95) if H > 8 else (2.4, .42)
    dirs = {}
    for it in range(260):
        if len(A) == 0: break
        N = np.array(P); ok = N[:, 1] > min(CB * .72, H * .3); idx = np.where(ok)[0]
        if len(idx) == 0: idx = np.arange(len(N))
        d, i = cKDTree(N[idx]).query(A, distance_upper_bound=di * (3 if it < 4 else 1)); m = np.isfinite(d)
        if not m.any(): break
        i = idx[i[m]]; v = unit(A[m] - N[i]); acc = np.zeros((len(N), 3)); np.add.at(acc, i, v); act = np.unique(i); added = 0
        for a in act:
            g = acc[a]; ln = np.linalg.norm(g)
            if ln < 1e-3: continue
            pd = N[a] - N[par[a]] if par[a] >= 0 else np.array([0, 1., 0])
            g = unit(g / ln + unit(pd) * .55 + np.array([0, S['up'] - S['droop'] * min(1, np.hypot(N[a][0], N[a][2]) / CR), 0]) + r.normal(size=3) * .13)
            q = N[a] + g * step
            key = (a, tuple(np.round(g, 1)))
            if key in dirs: continue
            dirs[key] = 1; P.append(q); par.append(a); added += 1
        if not added: break
        d, _ = cKDTree(np.array(P)).query(A); A = A[d > dk]
    P = np.array(P); par = np.array(par); n = len(P)
    ch = [[] for _ in range(n)]
    for i, p in enumerate(par):
        if p >= 0: ch[p].append(i)
    ex = 2.35; tip = .0085 if H > 8 else .005; w = np.zeros(n)
    for i in range(n - 1, -1, -1): w[i] = max(tip ** ex, sum(w[c] for c in ch[i]) + (tip * .55) ** ex)
    R = w ** (1 / ex); base = [i for i in range(n) if par[i] < 0]
    f = S['tr'] / max(R[b] for b in base); R = tip + (R - tip) * f if f > 0 else R; R = np.maximum(R, tip)
    for _ in range(0 if S.get('stems') else 14):   # the trunk first, so it reads as one sweep
        P[1:ntr - 1] = P[1:ntr - 1] * .4 + (P[:ntr - 2] + P[2:ntr]) * .3
    for _ in range(3):   # relax kinks
        Q = P.copy()
        for i in range(ntr if not S.get('stems') else 0, n):
            if par[i] >= 0 and ch[i]: Q[i] = P[i] * .5 + (P[par[i]] + P[max(ch[i], key=lambda c: R[c])]) * .25
        P = Q
    depth = np.zeros(n)
    for i in range(n):
        if par[i] >= 0: depth[i] = depth[par[i]] + np.linalg.norm(P[i] - P[par[i]])
    return S, P, par, ch, R, depth, cl, r


class Mesh:
    def __init__(s): s.p, s.n, s.t, s.uv, s.ao, s.fx, s.ph, s.rnd, s.i = [], [], [], [], [], [], [], [], []; s.c = 0
    def add(s, p, n, t, uv, fx, ph, rnd, idx):
        k = len(p); s.p.append(p); s.n.append(n); s.t.append(t); s.uv.append(uv); s.fx.append(np.broadcast_to(fx, k)); s.ph.append(np.full(k, ph)); s.rnd.append(np.full(k, rnd)); s.i.append(idx + s.c); s.c += k
    def done(s):
        for k in ('p', 'n', 't', 'uv', 'fx', 'ph', 'rnd', 'i'): setattr(s, k, np.concatenate(getattr(s, k)))
        return s


def flex(S, P, depth): return np.clip(np.hypot(P[..., 0], P[..., 2]) / S['cr'], 0, 1) ** 1.3 * .75 + .25 * np.clip(P[..., 1] / S['h'], 0, 1) ** 2


def bark(T, rmin, lod):
    S, P, par, ch, R, depth, cl, _ = T; r = np.random.default_rng(S['seed'] + 5); M = Mesh(); used = np.zeros(len(P), bool)
    starts = [i for i in range(len(P)) if par[i] < 0]; stack = list(starts)
    while stack:
        s = stack.pop(); chain = [s]; used[s] = True
        while ch[chain[-1]]:
            c = sorted(ch[chain[-1]], key=lambda q: -R[q]); stack += [q for q in c[1:] if not used[q]]; chain.append(c[0]); used[c[0]] = True
        if par[s] >= 0: chain = [par[s]] + chain
        k = [j for j in range(len(chain)) if R[chain[j]] >= rmin or (j < 2 and R[chain[min(1, len(chain) - 1)]] >= rmin)]
        if len(k) < 2: continue
        chain = chain[:k[-1] + 1]; pts = P[chain]; rad = R[chain].copy()
        if par[s] >= 0: rad[0] = min(rad[0], rad[1] * 1.25)
        else: rad *= 1
        # drop nearly collinear rings
        keep = [0]; tol = (.018 if lod == 0 else .10) * (1 if rad[0] < .1 else 1.3)
        i = 0
        while i < len(pts) - 1:
            j = i + 1
            while j + 1 < len(pts) and j - i < (7 if lod == 0 else 14):
                a, b = pts[i], pts[j + 1]; q = pts[i + 1:j + 1]; t = np.clip(((q - a) @ (b - a)) / ((b - a) @ (b - a) + 1e-9), 0, 1)[:, None]
                if np.linalg.norm(q - a - (b - a) * t, axis=1).max() > tol + rad[i] * (.05 if lod == 0 else .12): break
                j += 1
            keep.append(j); i = j
        if par[s] < 0 and not S.get('stems') and lod == 0:  # extra rings for the root flare
            y0 = pts[0]; extra = [np.array([np.interp(y, pts[:, 1], pts[:, 0]), y, np.interp(y, pts[:, 1], pts[:, 2])]) for y in (-.35, -.05, .18, .42, .75, 1.3)]
            rest = [q for q in keep if pts[q][1] > 1.7]; pp = np.array(extra + [pts[q] for q in rest]); rr = np.array([rad[0]] * len(extra) + [rad[q] for q in rest])
        else: pp, rr = pts[keep], rad[keep]
        rm = rr.max(); K = (11 if rm > .25 else 8 if rm > .12 else 6 if rm > .05 else 4 if rm > .025 else 3) if lod == 0 else (6 if rm > .2 else 4 if rm > .1 else 3)
        tg = unit(np.gradient(pp, axis=0)); a = np.cross(tg[0], [0.31, 0.1, 0.94]); a = unit(a)
        rep = max(1, round(2 * math.pi * rm / .9)); L = 0; pv, nv, tv, uv = [], [], [], []
        ph0 = r.random() * 6.28
        for q in range(len(pp)):
            a = unit(a - tg[q] * (a @ tg[q])); b = np.cross(tg[q], a)
            if q: L += np.linalg.norm(pp[q] - pp[q - 1])
            an = np.linspace(0, 2 * math.pi, K + 1); dirv = np.cos(an)[:, None] * a + np.sin(an)[:, None] * b
            rad_q = np.full(K + 1, rr[q])
            if par[s] < 0 and not S.get('stems'):
                y = pp[q][1]; fl = math.exp(-max(y, 0) / .38) * (1.0 + .55 * np.sin(an * 4 + ph0) + .3 * np.sin(an * 3 + 1 + ph0)); rad_q = rad_q * (1 + np.maximum(fl, 0) * .95)
                rad_q = rad_q * (1 + .05 * np.sin(an * 3 + y * .5))
            pv.append(pp[q] + dirv * rad_q[:, None]); nv.append(dirv); tv.append(np.broadcast_to(tg[q], dirv.shape)); uv.append(np.stack([np.linspace(0, rep, K + 1), np.full(K + 1, L / 1.6)], 1))
        n = len(pp); g = np.arange(n * (K + 1)).reshape(n, K + 1); q0, q1, q2, q3 = g[:-1, :-1], g[:-1, 1:], g[1:, 1:], g[1:, :-1]
        idx = np.stack([q0, q2, q1, q0, q3, q2], -1).reshape(-1, 3)
        pv = np.concatenate(pv); M.add(pv, np.concatenate(nv), np.concatenate(tv), np.concatenate(uv), flex(S, pv, depth), r.random(), r.random(), idx)
    return M.done()


def leaves(T, count, lod):
    S, P, par, ch, R, depth, cl, _ = T; r = np.random.default_rng(S['seed'] + 9); M = Mesh()
    n = len(P); thin = np.array([par[i] >= 0 and R[i] < (.032 if S['h'] > 8 else .02) and P[i][1] > S['cb'] * .7 for i in range(n)]); idx = np.where(thin)[0]
    tips = np.array([len(ch[i]) == 0 for i in idx]); pr = np.where(tips, 3.2, 1.0); pr /= pr.sum()
    pick = r.choice(idx, size=count, p=pr, replace=count > len(idx)); C = np.array([c for c, _ in cl]); CRr = np.array([q for _, q in cl])
    ctr = np.array([0, S['cb'] + (S['h'] - S['cb']) * .42, 0]); size = S['cs'] * (1 if lod == 0 else 1.62)
    for i in pick:
        p = P[i] + r.normal(size=3) * .06 * S['cs']; d = unit(P[i] - P[par[i]]); out = unit((p - ctr) * np.array([1, .8, 1]))
        d = unit(d * .75 + out * .45 + r.normal(size=3) * .42 + np.array([0, .10, 0]))
        up = unit(np.array([0, 1., 0]) * .9 + out * .7 + r.normal(size=3) * .5); side = unit(np.cross(d, up)); up = np.cross(side, d)
        L = size * r.uniform(.72, 1.2); W = L * r.uniform(.92, 1.08); p = p - d * L * .12
        col = r.integers(0, 4); row = S['row'] if r.random() > .10 else 3
        ny = 2 if lod == 0 else 1; bend = -r.uniform(.05, .3) * L; fold = r.uniform(.0, .16) * W; pv, uv = [], []
        mir = r.random() < .5
        for j in range(ny + 1):
            t = j / ny
            for u in (0, 1): pv.append(p + d * L * t + side * W * (u - .5) + up * (bend * t * t - fold * (1 if lod == 0 else 0) * (1 if u else .2))); uv.append(((col + (1 - u if mir else u) * .992 + .004) / 4, 1 - (row + 1 - (t * .992 + .004)) / 4))
        pv = np.array(pv); k = np.argmin(np.linalg.norm(C - p, axis=1) / CRr); cn = unit(pv - C[k] + np.array([0, .25 * CRr[k], 0])); on = unit((pv - ctr) * np.array([1, .9, 1]))
        nv = unit(up * .55 + cn * .95 + on * .75); q = []
        for j in range(ny): a = j * 2; q += [(a, a + 1, a + 3), (a, a + 3, a + 2)]
        base = np.concatenate([flex(S, pv[j * 2:j * 2 + 2], None) for j in range(ny + 1)])
        M.add(pv, nv, np.broadcast_to(d, pv.shape), np.array(uv), base, r.random(), r.random(), np.array(q))
    return M.done()


def occlusion(S, meshes, lf):
    """sky visibility through the crown"""
    c = .5 if S['h'] > 8 else .25; lo = np.array([-S['cr'] * 1.5, -1, -S['cr'] * 1.5]); dim = (np.array([S['cr'] * 3, S['h'] + 3, S['cr'] * 3]) / c).astype(int) + 1
    D = np.zeros(dim); g = ((lf.p - lo) / c).astype(int); g = np.clip(g, 0, dim - 1); np.add.at(D, (g[:, 0], g[:, 1], g[:, 2]), 1.0); D = gaussian_filter(D, 1.0); D /= np.percentile(D[D > .02], 80)
    r = np.random.default_rng(1); dirs = unit(np.array([[math.cos(a) * math.cos(e), math.sin(e), math.sin(a) * math.cos(e)] for e, k in ((.15, 6), (.6, 6), (1.1, 4), (1.57, 1)) for a in np.arange(k) * 6.283 / k + e])); wt = np.array([.5] * 6 + [1.] * 6 + [1.2] * 4 + [1.3])
    for m in meshes:
        ao = np.zeros(len(m.p))
        for d, w in zip(dirs, wt):
            od = 0
            for s in range(1, 11): q = (m.p + d * c * s * 1.3 - lo) / c; od = od + map_coordinates(D, q.T, order=1, mode='constant')
            ao += w * np.exp(-.42 * od)
        m.ao = np.clip(ao / wt.sum(), 0, 1)


def make(S):
    T = grow(S); th = S['h'] > 8
    b0, b1 = bark(T, .021 if th else .010, 0), bark(T, .085 if S['h'] > 15 else .05 if th else .02, 1); l0, l1 = leaves(T, S['n0'], 0), leaves(T, S['n1'], 1)
    occlusion(S, (b0, b1, l0, l1), l0)
    return S, len(T[1]), dict(b0=b0, b1=b1, l0=l0, l1=l1)


if __name__ == '__main__':
    blob, meta = bytearray(), []
    with ProcessPoolExecutor(4) as ex: res = list(ex.map(make, SPEC))
    for S, nn, ms in res:
        e = dict(name=S['name'], h=S['h'], cr=S['cr'], cb=S['cb'], tr=S['tr'], bark=S['bark'], parts={})
        for k, m in ms.items():
            lo, hi = m.p.min(0), m.p.max(0); uvm = max(1., float(m.uv.max()))
            streams = [(((m.p - lo) / (hi - lo)) * 65535 + .5).astype('<u2'), (m.uv / uvm * 65535 + .5).astype('<u2'), np.round(np.concatenate([m.n, (m.ao * 2 - 1)[:, None]], 1) * 127).astype('i1'), np.round(np.concatenate([m.t, np.zeros((len(m.t), 1))], 1) * 127).astype('i1'),
                       np.round(np.stack([m.fx, m.ph, m.rnd, np.zeros(len(m.fx))], 1) * 255).astype('u1'), m.i.astype('<u2')]
            assert len(m.p) < 65536
            off = []
            for s in streams:
                while len(blob) % 4: blob.append(0)
                off.append(len(blob)); blob += s.tobytes()
            e['parts'][k] = dict(nv=len(m.p), ni=int(m.i.size), off=off, lo=lo.round(4).tolist(), hi=hi.round(4).tolist(), uv=uvm)
        meta.append(e); print(S['name'], 'nodes', nn, {k: (len(m.p), len(m.i)) for k, m in ms.items()}, 'ao %.2f' % ms['l0'].ao.mean())
    import gzip
    open(f'{OUT}/trees.bin', 'wb').write(gzip.compress(bytes(blob), 9)); json.dump(meta, open(f'{OUT}/trees.json', 'w'), separators=(',', ':')); print(len(blob), os.path.getsize(f'{OUT}/trees.bin'))
