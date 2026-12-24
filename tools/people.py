"""Builds every person: people.py <out dir> [name…].  Output per person: <name>.bin (quantised, skinned, 3 levels of detail), atlas colour + normal WebP; then `pack` merges them.
env NPC = source data dir, MOPT = dir holding node_modules/meshoptimizer"""
import sys, os, json, struct, subprocess, numpy as np, cv2
import bpy
from PIL import Image
from scipy.spatial import cKDTree
from scipy.interpolate import LinearNDInterpolator
import human as h, garments as g
from human import Part
from roster import ROSTER
A, NA = 1024, 512
KIND = dict(skin=0, cloth=1, denim=2, leather=3, nylon=4, hair=5, brow=6, lash=6, eye=7, plastic=8, hivis=9, fur=10, metal=11)
lum = lambda c: c @ np.array([.2627, .678, .0593])
s2l = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
l2s = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 1e-9, None) ** (1 / 2.4) - .055)
def load(t):
    if isinstance(t, np.ndarray): return t
    im = cv2.imread(t, cv2.IMREAD_UNCHANGED)
    if im is None: raise IOError(t)
    if im.dtype == np.uint16: im = np.uint8(im >> 8)
    if im.ndim == 2: im = np.dstack([im] * 3)
    if im.shape[2] == 4: im = im[..., [2, 1, 0, 3]]
    else: im = im[..., ::-1]
    m = max(im.shape[:2]); return cv2.resize(im, None, fx=2048 / m, fy=2048 / m, interpolation=cv2.INTER_AREA) if m > 2048 else im
def recolour(im, tint, keep=0., con=.9, gain=1.):
    c = s2l(im[..., :3].astype(np.float32) / 255); L = lum(c); m = np.median(L[im[..., 3] > 60]) if im.shape[2] == 4 and (im[..., 3] > 60).any() else np.median(L[L > .002]) if (L > .002).any() else .1
    r = np.array(tint, np.float32) * (np.clip(L / max(m, .004), 0, 2.6) ** con)[..., None]; o = im.copy(); o[..., :3] = np.clip(l2s(c * keep * gain + r * (1 - keep)), 0, 1) * 255; return o

# ---------------------------------------------------------------- layering: remove what is covered, tuck in what pokes through
def ease(q, p, at, gap, reach, lim):
    """lift the vertices of q (those in the mask at) so they lie at least gap outside p, and spread the lift so nothing creases"""
    from mathutils.bvhtree import BVHTree
    t = BVHTree.FromPolygons(p.V.tolist(), [[v for v, _ in f] for f in p.F]); on = g.normals(p.V, p.F); need = np.zeros(len(q.V)); dr = np.zeros((len(q.V), 3))
    for v in np.where(at)[0]:
        c, n, f, d = t.find_nearest(q.V[v].tolist(), reach)
        if c is None: continue
        c = np.array(c); fn = on[[a for a, _ in p.F[f]]].mean(0); fn /= max(np.linalg.norm(fn), 1e-6); s = (q.V[v] - c) @ fn
        if d * d - s * s < .012 ** 2 and s > .01 - reach: need[v] = max(0, gap - s); dr[v] = fn
    if need.max() <= 0: return
    E = np.array([(f[a][0], f[a - 1][0]) for f in q.F for a in range(len(f))]); E = np.vstack([E, E[:, ::-1]]); n = np.bincount(E[:, 0], minlength=len(q.V)).clip(1); m = need.copy(); far = np.abs(dr).sum(1) == 0; dr[far] = g.normals(q.V, q.F)[far]
    for _ in range(28 if q.kind == 'hair' else 10): m = np.maximum(need, np.bincount(E[:, 0], m[E[:, 1]], len(q.V)) / n * (.99 if q.kind == 'hair' else .97))
    for _ in range(3): dr = np.stack([np.bincount(E[:, 0], dr[E[:, 1], k], len(q.V)) / n for k in range(3)], 1) * .5 + dr * .5
    dr /= np.linalg.norm(dr, axis=1, keepdims=True).clip(1e-6); q.V = q.V + dr * m[:, None] * lim[:, None]
def layer(parts, skin, yc, ny):
    from mathutils.bvhtree import BVHTree
    gar = [p for p in parts if p.kind in ('cloth', 'denim', 'leather', 'nylon', 'hivis') and not p.k.get('bag')]; low = lambda p: p.V[:, 1].min() < .35 and p.V[:, 1].max() < yc - .28 and not p.k.get('shoe'); tee = lambda p: 'tucked' in p.name and 'untucked' not in p.name; tight = any('tight' in p.name for p in gar if low(p)); [q.k.__setitem__('tuck', True) for q in gar if q.k.get('shoe') and tight]; gar.sort(key=lambda p: 0 if tee(p) else 1 if low(p) else .5 if p.k.get('shoe') and not p.k.get('tuck') else 2)
    up = [q for q in gar if not low(q) and not tee(q) and not q.k.get('shoe') and not q.k.get('small') and q.kind != 'hivis']      # dyed differently when the same person turns up twice: 1 coat, 2 trousers, 3 scarf and hat
    if up: up[-1].k['slot'] = 1
    for q in parts:
        if q.name == 'hoodroll' or 'hood' in q.name and q.k.get('bag'): q.k['slot'] = 1
        elif q in gar and low(q) and q.kind != 'leather': q.k['slot'] = 2
        elif q.k.get('small') and q.kind == 'cloth' and not q.k.get('bag'): q.k['slot'] = 3
    for q in gar:                                                                              # an untucked hem hangs over the waistband instead of cutting through it
        if low(q) or tee(q) or q.k.get('shoe') or q.k.get('small'): continue
        for p in gar:
            if not low(p) or p.k.get('shoe') or 'skirt' in p.name: continue
            top = p.V[:, 1].max(); ease(q, p, (q.V[:, 1] < top + .01) & (q.V[:, 1] > top - .30) & (np.abs(q.V[:, 0]) < .30), .009, .05, (q.V[:, 1] < top + .10) & (np.abs(q.V[:, 0]) < .32))
    for i, p in enumerate([skin] + gar):
        out = gar if p is skin else gar[i:]
        if not out: continue
        used = np.zeros(len(p.V), bool); used[[v for _, f in p.F for v, _ in f] if p.F and isinstance(p.F[0], tuple) else [v for f in p.F for v, _ in f]] = True; hid = np.zeros(len(p.V), bool); nr = g.normals(p.V, p.F)
        for q in out:
            if q.k.get('small'):                                                              # hats cover scalp; scarves just rest against whatever is there
                if p is skin and q.k.get('hat'):
                    t = BVHTree.FromPolygons(q.V.tolist(), [[v for v, _ in f] for f in q.F]); b = g.border(q.F, len(q.V)); bk = cKDTree(q.V[b]) if b.any() else None; c = np.array([0, q.V[:, 1].mean() - .03, q.V[:, 2].mean()])
                    for v in np.where(used & (p.V[:, 1] > q.V[:, 1].min() + .015))[0]:
                        d = p.V[v] - c; d /= np.linalg.norm(d); r = t.ray_cast((p.V[v] - d * .004).tolist(), d.tolist(), .08)[0]
                        if r is not None and (bk is None or bk.query(np.array(r))[0] > .018): hid[v] = True
                continue
            t = BVHTree.FromPolygons(q.V.tolist(), [[v for v, _ in f] for f in q.F]); b = g.border(q.F, len(q.V)); bk = cKDTree(q.V[b]) if b.any() else None; on = g.normals(q.V, q.F); lo, hi = q.V.min(0) - .03, q.V.max(0) + .03
            for v in np.where(used & ((p.V > lo) & (p.V < hi)).all(1))[0]:
                sk = p is skin
                if sk and p.V[v][1] > ny: continue
                if not sk and p.V[v][1] > yc and abs(p.V[v][0]) < (.055 if tee(p) else .085 if 'sweater' in p.name else .15): continue                                        # hoods and collars stay out over the coat
                c, n, f, d = t.find_nearest(p.V[v].tolist(), .10)
                if c is None: continue
                c = np.array(c); fn = on[[a for a, _ in q.F[f]]].mean(0); fn /= max(np.linalg.norm(fn), 1e-6); s = (p.V[v] - c) @ fn; e = bk.query(c)[0] if bk is not None else 1.
                if d * d - s * s > (.012 if sk else .03) ** 2: continue                              # nearest point is an edge, not the cloth in front
                if fn @ nr[v] < (.15 if sk else -.6) or e < .012 or s > (.024 if sk else .085) or sk and d > .05 and fn @ nr[v] < .5: continue
                dp = .010 if sk else .013 if e < .04 else .018
                if s > -dp: p.V[v] = c - fn * dp
                if e > (.020 if sk else .034): hid[v] = True
            if p is not skin and not low(q):                                                                          # anything still outside the layer above it was never meant to show
                for v in np.where(used & ~hid & ((p.V > lo) & (p.V < hi)).all(1))[0]:
                    if p.V[v][1] > yc and abs(p.V[v][0]) < (.055 if tee(p) else .085 if 'sweater' in p.name else .15): continue
                    r = t.ray_cast((p.V[v] + nr[v] * .001).tolist(), (-nr[v]).tolist(), .035)
                    if r[0] is not None and on[[a for a, _ in q.F[r[2]]]].mean(0) @ nr[v] > .2 and (bk is None or bk.query(np.array(r[0]))[0] > .016): hid[v] = True
            if p is skin and not q.k.get('small'):                                                                    # loose clothes: anything whose outward ray meets cloth is covered
                for v in np.where(used & ~hid & (p.V[:, 1] < yc + .01) & ((p.V > lo - .1) & (p.V < hi + .1)).all(1))[0]:
                    r = t.ray_cast((p.V[v] + nr[v] * .001).tolist(), nr[v].tolist(), .16)
                    if r[0] is not None and (bk is None or bk.query(np.array(r[0]))[0] > .022): hid[v] = True
            if p is not skin and tee(p) and low(q): hid |= (p.V[:, 1] < q.V[:, 1].max() - .035) & (np.abs(p.V[:, 0]) < .27)
            if low(p) and q.k.get('tuck'): hid |= p.V[:, 1] < q.V[:, 1].max() - .016
            if p is not skin and not low(q) and not q.k.get('shoe') and any(w in q.name for w in ('coat', 'cardigan', 'suit')):      # no scraps of sweater sticking out of a coat's cuffs
                for sg in (1, -1):
                    ax = np.array([sg * .62, -.76, .12]); ax /= np.linalg.norm(ax); far = lambda V: (V[:, 0] * sg > .30); 
                    if far(q.V).any() and far(p.V).any(): to = np.percentile((q.V[far(q.V)] @ ax), 99.5); pt = p.V @ ax; hid |= far(p.V) & (pt > to - .006) & (pt < to + .06)
            if p is not skin and 'hem' in q.k and p.V[:, 1].max() > yc - .14: hid |= (p.V[:, 1] < q.k['hem'] + .015) & (np.abs(p.V[:, 0]) < .27)
        if p is skin and gar:                                                              # keep whatever you could see by looking down into an open collar
            o = np.cumsum([0] + [len(q.V) for q in gar]); t = BVHTree.FromPolygons(np.vstack([q.V for q in gar]).tolist(), [[v + k for v, _ in f] for q, k in zip(gar, o) for f in q.F]); ds = [np.array([np.sin(a) * np.cos(b), np.sin(b), np.cos(a) * np.cos(b)]) for b in (.15, .6, 1.05) for a in np.linspace(0, 2 * np.pi, 10, endpoint=False)]
            for v in np.where(hid & (p.V[:, 1] > yc - .16) & (np.abs(p.V[:, 0]) < .20))[0]:
                if any(d @ nr[v] > .12 and t.ray_cast((p.V[v] + nr[v] * .002).tolist(), d.tolist(), .45)[0] is None for d in ds): hid[v] = False
        p.F = [f for f in p.F if not all(hid[v] for v, _ in f)]
    for q in parts:                                                                            # long hair falls over the shoulders of whatever is worn
        if q.kind != 'hair' or not q.F or q.V[:, 1].min() > yc + .02: continue
        for p in gar:
            if low(p) or p.k.get('shoe') or p.k.get('small') or not p.F: continue
            if 'hooded' in p.name: b = (q.V[:, 1] < yc + .05) & (q.V[:, 2] < p.V[:, 2].mean() + .08); q.F = [f for f in q.F if not any(b[v] for v, _ in f)]      # worn inside the hood
            for _ in range(2): m = q.V[:, 1] < yc + .04; ease(q, p, m, .013 if p.kind == 'nylon' else .010, .07, m)

# ---------------------------------------------------------------- skin
def uvmap(ctx, val, n=512):
    """a per-body-vertex value painted into skin UV space"""
    W, J = ctx['W'], ctx['J']; T = h.base()[1]; hd = W[:, J['head']] + W[:, J['neck_01']] > .3; s = {}
    for gn, f in h.base()[2]:
        if gn == 'body' and all(hd[v] for v, _ in f):
            for v, t in f:
                if T[t][0] > .62 and .14 < T[t][1] < .84: s[t] = v
    k = np.array(sorted(s)); y, x = np.mgrid[0:n, 0:n]; f = LinearNDInterpolator(T[k], val[[s[t] for t in k]], fill_value=0.); return cv2.resize(np.float32(f((x + .5) / n, 1 - (y + .5) / n)), (2048, 2048), interpolation=cv2.INTER_CUBIC)
def beardmask(ctx, full=1.):
    V, H, J, G = ctx['V'], ctx['H'], ctx['J'], h.groups(); m = V[523] * [0, 1, 1]; e = H[-1]; jw = (ctx['raw'][G['joint-jaw']].mean(0) - [0, ctx['f0'], 0]) * .1; d = V - m; x = np.abs(V[:, 0]); hd = ctx['W'][:, J['head']] + ctx['W'][:, J['neck_01']] > .4
    S = lambda a, b, t: np.clip((t - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((t - a) / (b - a), 0, 1)); side = np.clip((m[2] - .040 - V[:, 2]) / .060, 0, 1) ** 1.6; topl = m[1] + .013 + side * (e[1] - m[1] - .026) - .012 * np.sin(np.pi * np.clip(x / .06, 0, 1)) * (1 - side)
    b = S(0, .016, topl - V[:, 1]) * S(e[2] - .098, e[2] - .080, V[:, 2]) * S(m[1] - .080 + side * .055, m[1] - .052 + side * .055, V[:, 1]); lip = np.hypot(d[:, 0] / .029, (d[:, 1] + .001) / .0115); b *= S(.85, 1.25, lip); mo = S(1.0, 1.3, lip) * S(.036, .024, x) * S(.0, .004, d[:, 1]) * S(.021, .014, d[:, 1]); chin = S(.034, .020, x) * S(.0, -.012, d[:, 1])
    f = V[:, 2] > m[2] - .12; return hd * f * b, hd * f * mo, hd * f * chin * b
def skin(ctx, sp, part):
    r = np.random.default_rng(sp['seed'] + 7); im = load(part.tex)[..., :3].astype(np.float32) / 255; c = s2l(im); H, J, V = ctx['H'], ctx['J'], ctx['V']; e = H[-1]; G = h.groups(); m = V[523] * [0, 1, 1]; x = np.abs(V[:, 0]); male = sp['body']['gender'] > .5; old = max(0, sp['body']['age'] - .55) * 2
    if sp.get('tone') is not None: c = c * np.array(sp['tone'], np.float32)
    n1, n2, n3 = (cv2.resize(g.noise(1024, s, sp['seed'] + i, 5), (2048, 2048)) for i, s in enumerate((6, 30, 160))); L = lum(c); dark = float(np.median(L)) < .18
    c *= (1 + (.10 if dark else .07) * (n1 - .5) * 2 + .10 * (n2 - .5) * 2 + .13 * (n3 - .5) * 2)[..., None]                                  # uneven, porous skin
    bl = np.exp(-(((x - .048) / .022) ** 2 + ((V[:, 1] - e[1] + .035) / .02) ** 2)) * (V[:, 2] > e[2] - .04); no = np.exp(-((V[:, 0] / .017) ** 2 + ((V[:, 1] - e[1] + .038) / .016) ** 2)) * (V[:, 2] > e[2]); ue = np.exp(-(((x - .032) / .017) ** 2 + ((V[:, 1] - e[1] + .017) / .008) ** 2)) * (V[:, 2] > e[2] - .03); li = np.exp(-np.clip(np.hypot(V[:, 0] / .026, (V[:, 1] - m[1]) / .0105), 0, 4) ** 6) * (V[:, 2] > m[2] - .03)
    red = uvmap(ctx, bl * sp.get('blush', .5) * .6 + no * .30); c *= 1 - np.clip(red, 0, 1)[..., None] * np.array([.02, .20, .17] if not dark else [.0, .10, .10]) * (.7 + .6 * n2[..., None]); u = np.clip(uvmap(ctx, ue), 0, 1); c *= 1 - (u * (.22 + .3 * old))[..., None] * np.array([.55, .85, .7]); lp = np.clip(uvmap(ctx, li), 0, 1)[..., None]
    if sp.get('lip') is not None: c = c * (1 - lp * .62) + lp * .62 * np.array(sp['lip'], np.float32) * .8 * (.75 + .5 * n2[..., None])
    else: c *= 1 - lp * np.array([.05, .16, .13])
    if sp.get('frec'): f = np.clip((n3 - .60) * 7, 0, 1) * np.clip(uvmap(ctx, np.exp(-((x / .055) ** 2 + ((V[:, 1] - e[1] + .03) / .03) ** 2)) * (V[:, 2] > e[2] - .05)), 0, 1); c *= 1 - (f * sp['frec'])[..., None] * np.array([.25, .5, .6])
    hc = np.array(sp.get('hairc', (.02, .015, .012)), np.float32); st = cv2.GaussianBlur(np.random.default_rng(5).random((2048, 2048)).astype(np.float32), (0, 0), .9); st = np.clip((st - .5) * 4 + .5, 0, 1) * .55 + .45; bd = sp.get('beard'); ctx['beard'] = None
    if male or bd:
        B, M, Ch = beardmask(ctx); k = {None: .16 * B + .16 * M, 'stubble': .62 * np.maximum(B, M), 'short': np.maximum(B, M), 'full': np.maximum(B, M), 'moustache': np.maximum(M, .2 * B), 'goatee': np.maximum(np.maximum(M, Ch), .25 * B)}[bd]; q = np.clip(uvmap(ctx, k), 0, 1); q = np.clip(q * 1.25 - .18 * n2, 0, 1) * ((.55 + .45 * st) * .92 if bd not in (None, 'stubble') else (.35 + .65 * st) * .8); c = c * (1 - q[..., None]) + hc * q[..., None]; ctx['beard'] = {None: None, 'stubble': None}.get(bd, k)
    if sp.get('crop'): s = np.clip((g.scalp(ctx) - (.0005 if sp.get('crop') else .004)) / (.010 if sp.get('crop') else .007), 0, 1); s = s * s * (3 - 2 * s); ctx['scalp'] = s; q = np.clip(uvmap(ctx, s) * 1.25 - .25 * n2, 0, 1) * (.86 if sp.get('crop') else 1.); c = c * (1 - (q * (.66 + .34 * st))[..., None]) + hc * (q * (.66 + .34 * st))[..., None]
    part.tex = np.uint8(np.clip(l2s(c), 0, 1) * 255)

# ---------------------------------------------------------------- atlas
def islands(p):
    par = {}
    def f(a):
        while par.setdefault(a, a) != a: par[a] = par[par[a]]; a = par[a]
        return a
    for q in p.F:
        r = f(q[0][1])
        for _, t in q[1:]: par[f(t)] = r
    G = {}
    for i, q in enumerate(p.F): G.setdefault(f(q[0][1]), []).append(i)
    R = []
    for ix in G.values(): t = p.T[[t for i in ix for _, t in p.F[i]]]; R.append([t.min(0), t.max(0), ix])
    L, H_, X = np.array([r[0] for r in R]), np.array([r[1] for r in R]), [r[2] for r in R]; ar = lambda l, h: np.prod(np.maximum(h - l, 0) + 1e-6, axis=-1)
    def join(i, js):
        nonlocal L, H_, X
        L[i] = np.minimum(L[i], L[js].min(0)); H_[i] = np.maximum(H_[i], H_[js].max(0))
        for j in js: X[i] = X[i] + X[j]
        k = np.setdiff1d(np.arange(len(X)), js); L, H_, X = L[k], H_[k], [X[q] for q in k]
    ch = True
    while ch and len(X) > 1:                                                             # merge islands whose boxes overlap (mirrored or nested)
        ch = False; o = np.argsort(-ar(L, H_)); L, H_, X = L[o], H_[o], [X[q] for q in o]; i = 0
        while i < len(X) - 1:
            ov = ar(np.maximum(L[i], L[i + 1:]), np.minimum(H_[i], H_[i + 1:])) * (np.minimum(H_[i], H_[i + 1:]) > np.maximum(L[i], L[i + 1:])).all(1); js = np.where(ov > .25 * ar(L[i + 1:], H_[i + 1:]))[0] + i + 1
            if len(js): join(i, js); ch = True
            i += 1
    while len(X) > 22:                                                                  # scraps join whichever neighbour grows least
        A_ = ar(L, H_); i = int(np.argmin(A_)); g_ = ar(np.minimum(L, L[i]), np.maximum(H_, H_[i])) - A_; g_[i] = 1e9; j = int(np.argmin(g_)); join(j, np.array([i]))
    R = [[l, k, x] for l, k, x in zip(L, H_, X)]
    return R
def pack(sz):
    """MaxRects (best short side) into A x A, returns positions or None"""
    if sum(w * hh for w, hh in sz) > A * A: return None
    fr = np.array([[0, 0, A, A]]); P = [None] * len(sz)
    for i in sorted(range(len(sz)), key=lambda i: -max(sz[i]) * 4096 - min(sz[i])):
        w, hh = sz[i]; dw, dh = fr[:, 2] - w, fr[:, 3] - hh; sc = np.where((dw >= 0) & (dh >= 0), np.minimum(dw, dh) * 4096 + np.maximum(dw, dh), 1 << 40); k = int(np.argmin(sc))
        if sc[k] >= 1 << 40: return None
        x, y = int(fr[k, 0]), int(fr[k, 1]); P[i] = (x, y); X0, Y0, X1, Y1 = fr[:, 0], fr[:, 1], fr[:, 0] + fr[:, 2], fr[:, 1] + fr[:, 3]; ov = (x < X1) & (x + w > X0) & (y < Y1) & (y + hh > Y0); o = fr[ov]; n = [fr[~ov]]
        for c in (np.c_[o[:, 0], o[:, 1], x - o[:, 0], o[:, 3]], np.c_[np.full(len(o), x + w), o[:, 1], o[:, 0] + o[:, 2] - x - w, o[:, 3]], np.c_[o[:, 0], o[:, 1], o[:, 2], y - o[:, 1]], np.c_[o[:, 0], np.full(len(o), y + hh), o[:, 2], o[:, 1] + o[:, 3] - y - hh]): n.append(c[(c[:, 2] > 3) & (c[:, 3] > 3)])
        fr = np.unique(np.vstack(n), axis=0); a, b = fr[:, None], fr[None]; ins = (a[..., 0] >= b[..., 0]) & (a[..., 1] >= b[..., 1]) & (a[..., 0] + a[..., 2] <= b[..., 0] + b[..., 2]) & (a[..., 1] + a[..., 3] <= b[..., 1] + b[..., 3]); np.fill_diagonal(ins, False); fr = fr[~ins.any(1)]
        if not len(fr): fr = np.array([[0, 0, 0, 0]])
    return P
def gapfill(im, p, fl):
    """extend each texture island outward, so simplified triangles that cut a corner never show the blank between islands"""
    h_, w_ = im.shape[:2]; k = min(1., 1024 / max(h_, w_)); h, w = max(8, int(h_ * k)), max(8, int(w_ * k)); m = np.ones((h, w), np.uint8)
    for f in p.F:
        t = p.T[[b for _, b in f]]; o = np.floor(t.mean(0)); t = t - o
        if (t < -.01).any() or (t > 1.01).any(): return im
        t = t.copy(); t[:, 1] = t[:, 1] if fl else 1 - t[:, 1]; cv2.fillPoly(m, [np.int32(np.round(t * [w, h] * 16))], 0, cv2.LINE_8, 4)
    if (m.mean() < .02 or m.mean() > .98) and not p.k.get('gaps'): return im
    if p.k.get('gaps') == 'white': m |= cv2.dilate(cv2.resize(np.uint8(im[..., :3].min(2) > 236), (w, h), interpolation=cv2.INTER_NEAREST), np.ones((3, 3), np.uint8))
    elif p.k.get('gaps'): m |= cv2.resize(np.uint8(im[..., :3].max(2) < 40), (w, h), interpolation=cv2.INTER_NEAREST)
    m = cv2.dilate(m, np.ones((3, 3), np.uint8)) if m.mean() < .9 else m; _, lab = cv2.distanceTransformWithLabels(m, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); y, x = np.where(m == 0); L = np.zeros((lab.max() + 1, 2), np.float32); L[lab[y, x]] = np.c_[x, y]; q = L[lab]; q = cv2.resize(q, (w_, h_), interpolation=cv2.INTER_NEAREST); M = cv2.resize(m, (w_, h_), interpolation=cv2.INTER_NEAREST) > 0; o = im.copy(); ys, xs = np.int32(np.clip((q[..., 1] + .5) * h_ / h, 0, h_ - 1)), np.int32(np.clip((q[..., 0] + .5) * w_ / w, 0, w_ - 1)); o[M] = im[ys[M], xs[M]]; return o
def atlas(parts, imp):
    """bake all part textures into one square; writes p.AT (per face corner atlas uv)"""
    C = np.zeros((A, A, 4), np.uint8); C[..., :3] = 90; C[..., 3] = 255; N = np.zeros((NA, NA, 3), np.uint8); N[:] = (128, 128, 255); R = []
    for p in parts:
        p.AT = {}
        if p.kind == 'fur': continue
        I = islands(p); src = load(p.tex) if p.tex is not None else np.full((16, 16, 3), 128, np.uint8); src = gapfill(src, p, p.k.get('flip')) if p.kind in ('cloth', 'denim', 'leather', 'nylon', 'hivis') and min(src.shape[:2]) > 32 else src; H_, W_ = src.shape[:2]
        for lo, hi, ix in I:
            a3 = a2 = 0.
            for i in ix:
                q = p.F[i]; v = p.V[[a for a, _ in q]]; t = p.T[[b for _, b in q]]; a3 += np.linalg.norm(np.cross(v[2] - v[0], v[-1] - v[1])) / 2; d1, d2 = t[2] - t[0], t[-1] - t[1]; a2 += abs(d1[0] * d2[1] - d1[1] * d2[0]) / 2
            d = np.sqrt(a3 / max(a2, 1e-9)); e = np.maximum(hi - lo, 1e-4); R.append([p, src, lo, e, ix, np.array([d, d]) * imp(p, lo, hi, p.V[p.F[ix[0]][0][0]], ix), np.array([W_, H_])])
    a, b, best = 40., 3000., None
    for _ in range(18):
        s = (a + b) / 2; sz = [tuple(int(np.ceil(np.clip(min(r[3][k] * r[5][k] * s, r[3][k] * r[6][k]), 3, A - 6))) + 4 for k in (0, 1)) for r in R]; P = pack(sz)
        if P: a = s; best = (sz, P)
        else: b = s
    for r, (w, hh), (x, y) in zip(R, *best):
        p, src, lo, e, ix, _, _ = r; w0, h0 = w - 4, hh - 4; fl = p.k.get('flip')
        def samp(im, w0, h0, pad):
            H_, W_ = im.shape[:2]; f = max(e[0] * W_ / w0, e[1] * H_ / h0)
            if f > 1.3: im = cv2.resize(im, (max(1, int(W_ / f)), max(1, int(H_ / f))), interpolation=cv2.INTER_AREA); H_, W_ = im.shape[:2]
            u = lo[0] + (np.arange(-pad, w0 + pad) + .5) / w0 * e[0]; v = lo[1] + e[1] - (np.arange(-pad, h0 + pad) + .5) / h0 * e[1]; v = v if fl else 1 - v; X, Y = np.meshgrid(np.float32((u % 1) * W_ - .5), np.float32((v % 1) * H_ - .5)); return cv2.remap(im, X, Y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
        q = samp(src, w0, h0, 2); C[y:y + hh, x:x + w, :q.shape[2]] = q
        if q.shape[2] == 4 and p.kind not in ('hair', 'brow', 'lash') and not p.k.get('alpha'): C[y:y + hh, x:x + w, 3] = 255
        if p.nrm is not None:
            nm = load(p.nrm)[..., :3]; k = A // NA; q = samp(nm, max(1, w0 // k), max(1, h0 // k), 1); yy, xx = y // k, x // k; q = q[:NA - yy, :NA - xx]; N[yy:yy + q.shape[0], xx:xx + q.shape[1]] = q
        for i in ix: p.AT[i] = [((x + 2 + (p.T[t][0] - lo[0]) / e[0] * w0) / A, (y + 2 + (lo[1] + e[1] - p.T[t][1]) / e[1] * h0) / A) for _, t in p.F[i]]
    al = C[..., 3] < 250                                                                 # bleed colour under transparent hair texels
    if al.any(): bg = cv2.inpaint(C[..., :3].copy(), np.uint8((C[..., 3] < 24) * 255), 3, cv2.INPAINT_TELEA) if False else C[..., :3]; C[..., :3] = bg
    return C, N, best

# ---------------------------------------------------------------- one person
BUD = dict(skin=(4300, 1100, 260), cloth=(6800, 1900, 520), hair=(6400, 1300, 260), shoe=(1300, 300, 60), eye=(172, 60, 0), brow=(190, 60, 0), lash=(150, 0, 0), small=(620, 140, 20), fur=(4200, 900, 160))
def build(sp, out, mopt):
    from mathutils.bvhtree import BVHTree
    name = sp['name']; ctx = h.person(sp); parts = ctx['parts']; sk = parts[0]; J, H, W = ctx['J'], ctx['H'], ctx['W']
    for p in parts: p.F = [f for _, f in p.F] if p.F and isinstance(p.F[0], tuple) and isinstance(p.F[0][0], str) else p.F
    for f in sp.get('make', []): f(ctx, parts)
    skin(ctx, sp, sk)
    for p in parts:                                                                    # colour
        if p.kind in ('hair', 'brow') and p.tex is not None: im = load(p.tex); p.tex = recolour(im, sp.get('hairc', (.02, .015, .012)) if p.tint is None else p.tint, p.k.get('keep', .0), p.k.get('con', .75))
        elif p.kind == 'eye' or p is sk: pass
        elif p.tint is not None: p.tex = recolour(load(p.tex) if p.tex is not None else np.full((16, 16, 3), 128, np.uint8), p.tint, p.k.get('keep', 0.), p.k.get('con', .9))
        if p.k.get('dirt'): im = load(p.tex).copy(); d = g.noise(512, 5, sp['seed'], 5); d = cv2.resize(d, im.shape[1::-1]); im[..., :3] = im[..., :3] * (1 - p.k['dirt'] * d[..., None] * [.45, .55, .65]); p.tex = im
        if p.k.get('mat'): p.kind = p.k['mat']
    layer(parts, sk, H[J['clavicle_l']][1] - .02, H[J['neck_01']][1] + .012)
    bd = sp.get('beard'); hc = sp.get('hairc', (.02, .015, .012)); ex = []
    if ctx.get('beard') is not None and bd in ('short', 'full', 'moustache', 'goatee'): L = dict(short=.007, full=.030, moustache=.006, goatee=.009)[bd]; q = g.shells(ctx, ctx['beard'], L, 9 if bd == 'full' else 6, hc, 'beard', sp['seed'], droop=.35 if bd == 'full' else .1); q.kind = 'fur'; q.fs = (1750. if bd == 'full' else 2000., 1.); ex.append(q)
    if sp.get('crop'):
        L, sc = sp['crop']; q = g.shells(ctx, ctx['scalp'], L, 5 if L < .012 else 11, hc, 'crop', sp['seed']); q.kind = 'fur'; q.fs = (sc * 2.6, 0.); ex.append(q)
    hat = [p for p in parts if p.k.get('hat')]
    if hat:                                                                            # hair and fur do not come through hats
        t = BVHTree.FromPolygons(np.vstack([p.V for p in hat]).tolist(), [[v + o for v, _ in f] for p, o in zip(hat, np.cumsum([0] + [len(p.V) for p in hat])) for f in p.F]); c = H[J['head']] + [0, .10, .01]; ly = min(p.V[:, 1].min() for p in hat)
        for p in [p for p in parts if p.kind == 'hair'] + ex:
            hid = np.zeros(len(p.V), bool)
            for i, v in enumerate(p.V):
                d = v - c; l = np.linalg.norm(d); q = t.ray_cast(c.tolist(), (d / l).tolist(), .4)
                if q[0] is not None:
                    r = q[3]
                    if r < l + .004:
                        if v[1] > ly + .012: hid[i] = True
                        else: p.V[i] = c + d / l * (r - .006)
                    elif v[1] > ly + .02: hid[i] = True
            p.F = [f for f in p.F if not all(hid[v] for v, _ in f)]
    for p in parts:
        if p.kind == 'lash': p.F = [f for f in p.F if p.V[[v for v, _ in f]][:, 1].mean() > H[-1][1] - .0035]      # the lower lashes only ever read as eyeliner
    parts += ex; parts = [p for p in parts if p.F]
    # ---- atlas
    e = H[-1]
    sb = BVHTree.FromPolygons(sk.V.tolist(), [[v for v, _ in f] for f in sk.F]); sph = np.random.default_rng(3).normal(size=(10, 3)); sph /= np.linalg.norm(sph, axis=1, keepdims=True)
    def inside(p, ix):
        k = n = 0
        for i in ix[::max(1, len(ix) // 24)]:
            q = p.V[[v for v, _ in p.F[i]]]; c = q.mean(0); m = np.cross(q[2] - q[0], q[-1] - q[1]); m /= max(np.linalg.norm(m), 1e-9); n += 1; k += all(sb.ray_cast((c + m * .0015).tolist(), (d if d @ m > 0 else -d).tolist(), .2)[0] is not None for d in sph)
        return k > .7 * n
    def imp(p, lo, hi, v, ix):
        if p is sk and v[1] > H[J['neck_01']][1] and inside(p, ix): return .04
        if p is sk: return 2.5 if lo[0] > .6 and hi[1] - lo[1] > .3 else 1.5 if v[1] < H[J['lowerarm_l']][1] and abs(v[0]) > .3 else .8
        return dict(eye=2.2, hair=1.7, brow=2., lash=1.2).get(p.kind, p.k.get('imp', 1.))
    face = [p for p in parts if p is sk][0]; fr = []; bk = []; hd = W[:, J['head']] > .5                          # give the front of the face its own, denser island
    for f in face.F: v = sk.V[[a for a, _ in f]].mean(0); (fr if hd[f[0][0]] and v[2] > e[2] - .052 and v[1] < e[1] + .062 else bk).append(f)
    FP = Part('face', sk.V, sk.T, fr, sk.W, sk.tex, None, 'skin', imp=1.); FP.B = sk.B; sk.F = bk; parts.insert(0, FP); im0 = imp; imp = lambda p, lo, hi, v, ix: (.04 if inside(p, ix) else 6.) if p is FP else (2.4 if p is sk and lo[0] > .6 and hi[1] - lo[1] > .2 else im0(p, lo, hi, v, ix)); parts = [p for p in parts if p.F]; C, N, _ = atlas(parts, imp)
    # ---- flatten to indexed vertices
    allv = [p for p in parts if p.kind not in ('fur', 'hair', 'brow', 'lash') and p.name != 'scarf']; o = np.cumsum([0] + [len(p.V) for p in allv]); occ = BVHTree.FromPolygons(np.vstack([p.V for p in allv]).tolist(), [[v + k for v, _ in f] for p, k in zip(allv, o) for f in p.F]); rng = np.random.default_rng(1); M = []; snrm = g.normals(sk.V, sk.F + FP.F)
    for pi, p in enumerate(parts):
        nr = snrm if p in (sk, FP) else g.normals(p.V, p.F); key = {}
        if p.kind == 'hair':
            c = H[J['head']] + [0, .085, .005]; ra = p.V - c; ra[:, 1] *= np.where(ra[:, 1] < 0, .15, 1.); ra /= np.maximum(np.linalg.norm(ra, axis=1, keepdims=True), 1e-6); nr = nr * np.where((nr * ra).sum(1) < 0, -1, 1)[:, None]; T_ = cKDTree(p.V); bl = np.array([nr[j].mean(0) for j in T_.query_ball_point(p.V, .022)]); nr = nr * .35 + bl * .9 + ra * .45; nr /= np.maximum(np.linalg.norm(nr, axis=1, keepdims=True), 1e-9)
        ix = []; pos, no, uv, src = [], [], [], []; fur = p.kind == 'fur'
        for fi, f in enumerate(p.F):
            c = []
            for ci, (v, t) in enumerate(f):
                a = (p.T[t][0] % 1, p.T[t][1] % 1) if fur else p.AT[fi][ci]; k = (v, round(a[0] * 8192), round(a[1] * 8192))
                if k not in key: key[k] = len(pos); pos.append(p.V[v]); no.append(nr[v]); uv.append(a); src.append((v, int(p.T[t][0]) if fur else 0))
                c.append(key[k])
            for j in range(1, len(c) - 1): ix += [c[0], c[j], c[j + 1]]
        kn = p.kind; b = BUD.get('skin' if p is sk or p is FP else kn if kn in ('hair', 'eye', 'brow', 'lash', 'fur') else 'shoe' if p.k.get('shoe') else 'small' if p.k.get('small') else 'cloth')
        M.append(dict(p=p, pos=np.array(pos, np.float32), no=np.array(no, np.float32), uv=np.array(uv, np.float32), src=np.array(src), ix=np.array(ix, np.uint32), bud=list(b), kn=kn))
    for kn, tot in (('cloth', BUD['cloth']), ('fur', BUD['fur']), ('hair', BUD['hair'])):                          # share budgets between parts of a kind by size
        s = [m for m in M if m['bud'] == list(tot)]; w = np.array([len(m['ix']) ** .5 for m in s]); w = w / w.sum() if len(s) else w
        for m, q in zip(s, w): m['bud'] = [t * q * (1 + .22 * (len(s) - 1)) for t in tot]
    f_ = next(m for m in M if m['p'] is FP); f_['bud'] = [4200, 800, 130]; s_ = next((m for m in M if m['p'] is sk), None)
    if s_: s_['bud'] = [min(3000, 400 + len(s_['ix']) / 3 * .42), min(800, 100 + len(s_['ix']) / 3 * .12), 150]
    hd, bl, off = [], [], 0
    for m in M:
        at = np.c_[m['no'], m['uv']].astype(np.float32); o = []
        for a in (m['pos'], at, m['ix']): o.append(off); b = a.tobytes(); bl.append(b); off += len(b)
        fur = m['kn'] == 'fur'; hd.append(dict(nv=len(m['pos']), ni=len(m['ix']), o=o, lod=[[b, e] for b, e in zip(m['bud'], (.045, .09, .3) if m['kn'] != 'hair' else (.05, .2, .5))], wn=.5 if m['p'] is not FP else .8, wu=.02 if fur else .6, perm=m['kn'] != 'eye', sloppy=m['kn'] in ('hair',)))
    J_ = json.dumps(hd).encode(); t = f'{out}/{name}'; open(t + '.in', 'wb').write(struct.pack('<I', len(J_)) + J_ + b'\0' * ((4 - len(J_) % 4) % 4) + b''.join(bl)); subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'simp.mjs'), mopt, t + '.in', t + '.out'], check=True); b = open(t + '.out', 'rb').read(); n = struct.unpack('<I', b[:4])[0]; R = json.loads(b[4:4 + n]); b = b[4 + n:]; os.remove(t + '.in'); os.remove(t + '.out')
    # ---- final buffers
    P_, N_, U_, B_, W_, BL, MO, KD, AO = ([] for _ in range(9)); LI = [[[], []] for _ in range(3)]; base = 0; order = sorted(range(len(M)), key=lambda i: M[i]['kn'] in ('hair', 'brow', 'lash', 'fur')); tint = []
    for i in order:
        m, p = M[i], M[i]['p']; L = [np.frombuffer(b, np.uint32, c, o) for o, c in R[i]]; us = np.unique(np.concatenate(L)) if len(L) else []; mp = np.full(len(m['pos']), -1); mp[us] = np.arange(len(us)) + base; v = m['src'][us, 0]; w = p.W[v]; s = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, s, 1); ww /= np.maximum(ww.sum(1, keepdims=True), 1e-6)
        q = np.floor(ww * 255 + .5); q[:, 0] += 255 - q.sum(1); P_.append(m['pos'][us]); nn = m['no'][us].copy(); N_.append(nn); U_.append(m['uv'][us]); B_.append(s); W_.append(q); fur = m['kn'] == 'fur'; z = np.zeros((len(us), 4)); mo = np.zeros((len(us), 4))
        if p.B: z[:, :3] = p.B['blink'][v] / .012 * 127; mo[:, :3] = p.B['talk'][v] / .016 * 127
        if fur: n = p.k['layers']; k = m['src'][us, 0] // (len(p.V) // n); z[:, 3] = (k + .6) / n * 127; msk = p.k['shell']['mask']; ids = np.unique([a for f in h.base()[2] if f[0] == 'body' and any(msk[v] > .02 for v, _ in f[1]) for a, _ in f[1]]); mo[:, 3] = np.clip(msk[ids][m['src'][us, 0] % len(ids)], 0, 1) * 127
        BL.append(np.clip(z, -127, 127)); MO.append(np.clip(mo, -127, 127)); slot = p.k.get('slot', 0); KD.append(np.full(len(us), KIND[m['kn']] + 16 * slot))
        a = np.ones(len(us)); dr = rng.normal(size=(26, 3)); dr /= np.linalg.norm(dr, axis=1, keepdims=True)
        for j, (x, nn1) in enumerate(zip(m['pos'][us], nn)):
            if m['kn'] in ('eye', 'lash'): a[j] = .8; continue
            hit = tot = 0.
            for d in dr:
                d = d if d @ nn1 > 0 else -d; c_ = d @ nn1; tot += c_; r = occ.ray_cast((x + nn1 * .004).tolist(), d.tolist(), .28)
                if r[0] is not None: hit += c_ * (1 - r[3] / .28) ** .6
            a[j] = 1 - hit / tot
        if p.B and m['kn'] == 'skin': k = np.clip(np.linalg.norm(p.B['blink'][v], axis=1) / .004, 0, 1); a = np.maximum(a, .74 * k)          # eyelids are folded away at rest
        AO.append(a); al = m['kn'] in ('hair', 'brow', 'lash', 'fur')
        for k in range(3): LI[k][al].append(mp[L[k]])
        base += len(us)
    P_, N_, U_, B_, W_, BL, MO, KD, AO = (np.concatenate(x) for x in (P_, N_, U_, B_, W_, BL, MO, KD, AO)); lo, hi = P_.min(0), P_.max(0); c = (lo + hi) / 2; sc = float((hi - lo).max() / 2 / 32700); nv = len(P_); I, rng_ = [], []
    for k in range(3):
        for a in (0, 1): z = np.concatenate(LI[k][a]) if LI[k][a] else np.zeros(0, int); rng_.append(len(z)); I.append(z)
    ps = np.zeros((nv, 4), np.int16); ps[:, :3] = np.round((P_ - c) / sc); ps[:, 3] = KD; nn = np.zeros((nv, 4), np.int8); nn[:, :3] = np.round(N_ / np.maximum(np.linalg.norm(N_, axis=1, keepdims=True), 1e-6) * 127); nn[:, 3] = np.round(np.clip(AO, 0, 1) * 127); uv = np.uint16(np.clip(U_, 0, 1) * 65535); bufs = [ps, nn, uv, np.uint8(B_), np.uint8(np.clip(W_, 0, 255)), np.int8(BL), np.int8(MO), np.concatenate(I).astype(np.uint16)]; assert nv < 65536
    # ---- canonical frames for the motion data: rotation taking each rest bone to a T-pose
    sole = float(P_[P_[:, 1] < .12][:, 1].min()); fsc = [p.fs for p in parts if p.kind == 'fur']
    man = dict(n=name, c=c.round(5).tolist(), s=sc, nv=nv, li=rng_, H=H.round(5).tolist(), sole=round(sole, 4), h=round(float(hi[1] - sole), 3), hairc=list(hc), fur=fsc, **{k: v for k, v in sp.items() if k in ('style', 'shoe', 'tags', 'sex', 'voice')}, pal=pals(ctx)); J_ = json.dumps(man).encode(); J_ += b' ' * ((8 - (len(J_) + 4) % 8) % 8); B = b''.join(x.tobytes() + b'\0' * ((4 - x.nbytes % 4) % 4) for x in bufs)
    open(t + '.bin', 'wb').write(struct.pack('<I', len(J_)) + J_ + B); Image.fromarray(C).save(t + '_c.webp', quality=84, method=6, alpha_quality=80, exact=True); Image.fromarray(N).save(t + '_n.webp', quality=80, method=6)
    print(name, ' '.join(f"{M[i]['p'].name[:14]}:{R[i][0][1] // 3}" for i in range(len(M))) if os.environ.get('V') else '', 'v', nv, 'tris', [sum(rng_[2 * k:2 * k + 2]) // 3 for k in range(3)], 'KB', len(B) // 1024, os.path.getsize(t + '_c.webp') // 1024, os.path.getsize(t + '_n.webp') // 1024, 'h', man['h'], flush=True); return man
def pals(ctx):
    """palm normals and finger hinge axes in rest pose"""
    H, J = ctx['H'], ctx['J']; o = {}
    for s in 'lr': a = H[J[f'index_01_{s}']] - H[J[f'hand_{s}']]; b = H[J[f'pinky_01_{s}']] - H[J[f'hand_{s}']]; n = np.cross(a, b) * (-1 if s == 'l' else 1); o[s] = (n / np.linalg.norm(n)).round(4).tolist()
    return o
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); want = sys.argv[2:]
    for sp in ROSTER:
        if not want or sp['name'] in want: build(sp, out, os.environ['MOPT'])
