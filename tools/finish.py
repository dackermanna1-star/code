"""Last pass over the finished geometry. Moves vertices and lightmap references only, so the atlas layout never changes."""
import numpy as np
from collections import defaultdict
from geo import DECAL

def planar(g, keep):
    """axis-aligned flat parts -> {(zone, axis, sign): [(plane, lo2, hi2, part index)]}"""
    out = defaultdict(list)
    for i, p in enumerate(g.parts):
        if not keep(p): continue
        P = p['P']; f = np.ptp(P, 0) < 1e-6
        if f.sum() != 1: continue
        ax = int(np.argmax(f)); n = p['N'][0][ax]
        if abs(n) > .999: q = np.delete(P, ax, 1); out[p['chunk'][:2] if p['chunk'][0] == 'T' else p['chunk'][0], ax, int(np.sign(n))].append((P[0, ax], q.min(0), q.max(0), i))
    return out

def settle(g, keep=lambda p: p['layer'] < DECAL and p['mat'] != 'glass', lift=.0016):
    """two flat faces in one plane flicker against each other: whichever was built later is meant to be on top, so raise it a hair"""
    moved = 0
    for (_, ax, sg), v in planar(g, keep).items():
        v.sort(key=lambda t: t[0]); c = np.array([t[0] for t in v]); lo, hi = np.array([t[1] for t in v]), np.array([t[2] for t in v]); ix = np.array([t[3] for t in v]); up = np.zeros(len(v))
        for k in np.argsort(ix):
            a, b = np.searchsorted(c, c[k] - .0008), np.searchsorted(c, c[k] + .0008); s = np.arange(a, b); s = s[ix[s] < ix[k]]
            if not len(s): continue
            w = np.minimum(hi[s], hi[k]) - np.maximum(lo[s], lo[k]); s = s[(w > .012).all(1)]; me = g.parts[ix[k]]
            s = [j for j in s if (g.parts[ix[j]]['layer'], g.parts[ix[j]]['col']) != (me['layer'], me['col'])]
            if s: up[k] = max(up[j] for j in s) + lift; P = me['P'].copy(); P[:, ax] += sg * up[k]; me['P'] = P; moved += 1
    return moved

def relight(g):
    """stickers and tags lie flush on a surface, so their own texels bake black: read the light of whatever they are stuck to"""
    F = [(i, p) for i, p in enumerate(g.parts) if p['layer'] < DECAL and p['mat'] != 'glass' and np.abs((p['P'] - p['P'][0]) @ p['N'][0]).max() < 1e-4]
    lo, hi, N, O, ix = np.array([p['P'].min(0) for _, p in F]), np.array([p['P'].max(0) for _, p in F]), np.array([p['N'][0] for _, p in F]), np.array([p['P'][0] for _, p in F]), np.array([i for i, _ in F]); uni = np.array([p['chunk'][0] == 'U' for _, p in F]); done = miss = 0
    for p in g.parts:
        if p['layer'] != DECAL + 1 or g.patches[p['pid']][0] != 'X': continue
        c, best = p['P'].mean(0), None
        for m, sel in ((np.array([np.sign(c[0]) if c[1] < -5.6 else 1, 1, np.sign(c[2])]), ~uni), (np.ones(3), uni)):
            m = np.where(m == 0, 1, m); q, n = c * m, p['N'][0] * m; d = np.abs(((q - O) * N).sum(1)); k = np.where(sel & (N @ n > .98) & (d < .03) & ((q > lo - .012) & (q < hi + .012)).all(1))[0]
            for j in k:
                if best is None or (round(d[j], 3), -ix[j]) < best[0]: best = ((round(d[j], 3), -ix[j]), ix[j], m)
        if best is None: miss += 1; continue
        s, m = g.parts[best[1]], best[2]; A = np.c_[s['P'], np.ones(len(s['P']))]; M = np.linalg.lstsq(A, s['lm'], rcond=None)[0]; p['lm'] = np.clip(np.c_[p['P'] * m, np.ones(len(p['P']))] @ M, 0, 1); p['pid'] = s['pid']; done += 1
    return done, miss
