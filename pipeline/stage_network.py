"""Stage 4: road + rail network -> classified ways with solved deck elevations, cut into tiles.

usage: stage_network.py WORK
Ground-level ways follow the terrain at run time. Elevated ways (bridges, expressways,
viaducts) get an absolute elevation per vertex, taken from PLATEAU bridge models where
they exist and otherwise solved from terrain, OSM layers, clearances and maximum grades.
"""
import sys, os, json, math, heapq, pickle, collections
import numpy as np, shapely
from scipy import ndimage, sparse
from scipy.sparse.linalg import cg
sys.path.insert(0, os.path.dirname(__file__))
import records
from grid import *
WORK = sys.argv[1]
X0, Y0, X1, Y1 = TX0 * 1000, TY0 * 1000, TX1 * 1000, TY1 * 1000
CLS = dict(motorway=0, motorway_link=0, trunk=1, trunk_link=1, primary=2, primary_link=2, secondary=3, secondary_link=3, tertiary=4, tertiary_link=4,
           unclassified=5, residential=6, living_street=7, service=8, pedestrian=9, footway=10, path=10, cycleway=11, steps=12, track=13, busway=8, bridleway=10, road=5)
RAIL = dict(rail=20, subway=21, light_rail=22, monorail=23, tram=24, narrow_gauge=20)
D = np.load(f'{WORK}/dem.npy'); DS = ndimage.gaussian_filter(D, 3)


def dem(x, y, G=D):
    fx = np.clip((np.asarray(x) - X0) / STEP, 0, NX - 1.001); fy = np.clip((np.asarray(y) - Y0) / STEP, 0, NY - 1.001)
    i, j = fx.astype(int), fy.astype(int); u, v = fx - i, fy - j
    return (G[j, i] * (1 - u) + G[j, i + 1] * u) * (1 - v) + (G[j + 1, i] * (1 - u) + G[j + 1, i + 1] * u) * v


# Decks whose published height PLATEAU does not carry: axis start, axis end, half width, expressway level, other levels (m T.P.)
# Rainbow Bridge: 52 m clearance under the lower deck (Metropolitan Expressway / Port of Tokyo). Tokyo Gate Bridge: 54.6 m clearance, 87.8 m truss top.
SPANS = [((-6719, -40182), (-5858, -40511), 34, 60.5, 53.), ((-320, -42967), (-890, -43469), 30, 61., 61.)]


def num(s, d=0):
    try: return float(str(s).split(';')[0].split()[0].replace('m', ''))
    except Exception: return d


def load():
    W = []
    for theme, tab, key in (('roads', CLS, 'highway'), ('rail', RAIL, 'railway')):
        for oid, p, t, sh, parts in pickle.load(open(f'{WORK}/osm_{theme}.pkl', 'rb')):
            if t != 'L' or p.get(key) not in tab: continue
            tun = p.get('tunnel') not in (None, 'no', 'building_passage'); br = p.get('bridge') not in (None, 'no')
            if tun or p.get('indoor') == 'yes' or p.get('location') == 'underground': continue
            lay = int(num(p.get('layer'), 0)); lvl = num(p.get('level'), 0)
            if lay < 0 and not br: continue
            if lvl < 0 or (lvl > 0 and not br): continue
            xy = parts[0]; m = xy.mean(0)
            if not (X0 < m[0] < X1 and Y0 < m[1] < Y1): continue
            if p.get(key) == 'subway' and not br and lay <= 0 and 'electrified' not in p: pass
            c = tab[p[key]]
            el = br or (c == 0 and lay > 0)
            W.append(dict(c=c, link=p[key].endswith('_link'), xy=xy, el=el, lay=max(lay, 1) if el else 0, p=p))
    return W


def densify(xy, step):
    seg = np.hypot(*np.diff(xy, axis=0).T); n = np.maximum(1, np.ceil(seg / step).astype(int)); out = []
    for i, k in enumerate(n):
        t = np.arange(k)[:, None] / k; out.append(xy[i] * (1 - t) + xy[i + 1] * t)
    out.append(xy[-1:]); return np.concatenate(out)


def decks():
    """near-horizontal PLATEAU bridge surfaces: polygons + mean elevation"""
    P, Z = [], []
    for f in json.load(open(f'{WORK}/sel.json'))['brid']:
        for fn, nm, S in records.surf(f'{WORK}/raw/{f}'):
            for s in S:
                q = s.rings[0]
                if s.lod == 2 and s.kind == 'R' and len(q) >= 3:
                    p = shapely.Polygon(q[:, :2])
                    if p.is_valid and p.area > 1.0 and np.ptp(q[:, 2]) < 6: P.append(p); Z.append(q[:, 2].mean())
    return np.array(P, object), np.array(Z)


def main():
    W = load(); print('ways', len(W), 'elevated', sum(w['el'] for w in W), flush=True)
    for w in W: w['xy'] = np.round(densify(w['xy'], 10. if w['el'] else 25.), 3)
    # node table over all ways (shared OSM nodes have identical coordinates)
    A = np.concatenate([w['xy'] for w in W]); key = np.round(A * 100).astype(np.int64); key = key[:, 0] * 10 ** 9 + key[:, 1]
    u, inv = np.unique(key, return_inverse=True); first = np.full(len(u), -1); first[inv[::-1]] = np.arange(len(A))[::-1]; N = A[first]
    o = np.cumsum([0] + [len(w['xy']) for w in W])
    for i, w in enumerate(W): w['n'] = inv[o[i]:o[i + 1]]
    nEl = np.zeros(len(u), bool); nGr = np.zeros(len(u), bool); lay = np.zeros(len(u), int); mw = np.zeros(len(u), bool); rl = np.zeros(len(u), bool)
    deg = np.zeros(len(u), int)
    for w in W:
        n = w['n']; np.add.at(deg, n[1:], 1); np.add.at(deg, n[:-1], 1)
        if w['el']:
            nEl[n] = True; lay[n] = np.maximum(lay[n], w['lay'])
            if w['c'] == 0: mw[n] = True
            if w['c'] >= 20: rl[n] = True
        else: nGr[n] = True
    zg = dem(N[:, 0], N[:, 1]); fixed = nEl & nGr
    # --- elevated graph ---
    E = [(np.c_[w['n'][:-1], w['n'][1:]], w) for w in W if w['el']]
    ed = np.concatenate([e for e, _ in E]); L = np.hypot(*(N[ed[:, 0]] - N[ed[:, 1]]).T) + 1e-3
    grade = np.concatenate([np.full(len(e), .5 if w['c'] == 12 else .12 if 9 <= w['c'] <= 13 else .035 if w['c'] >= 20 else .07) for e, w in E])
    ids = np.flatnonzero(nEl); loc = np.full(len(u), -1); loc[ids] = np.arange(len(ids)); m = len(ids)
    a, b = loc[ed[:, 0]], loc[ed[:, 1]]
    adj = [[] for _ in range(m)]
    for i, j, l, g in zip(a, b, L, grade): adj[i].append((j, l * g)); adj[j].append((i, l * g))
    # harmonic base between the abutments
    w_ = 1 / L; fx = fixed[ids]
    lap = sparse.coo_matrix((np.r_[w_, w_, -w_, -w_], (np.r_[a, b, a, b], np.r_[a, b, b, a])), (m, m)).tocsr()
    eps = np.where(fx, 1e4, 1e-6); rhs = eps * zg[ids]
    base, info = cg(lap + sparse.diags(eps), rhs, x0=zg[ids].astype(float), rtol=1e-7, maxiter=4000, M=sparse.diags(1 / (lap.diagonal() + eps)))
    z = base.copy(); print('harmonic', info, flush=True)
    # expressways: OSM layer sets the storey height above smoothed ground
    H = np.array([0, 11, 18.5, 26, 34, 42, 50, 58.]); e_mw = mw[ids]
    gs = dem(N[ids, 0], N[ids, 1], DS); z[e_mw] = np.maximum(z[e_mw], gs[e_mw] + H[np.clip(lay[ids][e_mw], 0, 7)])
    span = np.zeros(m, bool); seeds0 = {}
    for p, q, hw, zm, zo in SPANS:
        p, q = np.array(p, float), np.array(q, float); L_ = np.hypot(*(q - p)); d_ = (q - p) / L_; r_ = N[ids] - p; t_ = r_ @ d_; o_ = r_[:, 0] * -d_[1] + r_[:, 1] * d_[0]
        k_ = np.flatnonzero((t_ > -2) & (t_ < L_ + 2) & (np.abs(o_) < hw)); k_ = k_[lay[ids][k_] > 1]; z[k_] = np.where(e_mw[k_], zm, zo); span[k_] = True; seeds0.update({int(i): float(z[i]) for i in k_}); print('span', p, len(k_), flush=True)
    # clearances where an elevated way crosses something lower
    segs, sl, sw = [], [], []
    for i, w in enumerate(W):
        if w['c'] in (10, 12, 13) and not w['el']: continue
        q = w['xy']; segs.append(np.stack([q[:-1], q[1:]], 1)); sl.append(np.full(len(q) - 1, w['lay'])); sw.append(np.full(len(q) - 1, i))
    segs, sl, sw = np.concatenate(segs), np.concatenate(sl), np.concatenate(sw); G = shapely.linestrings(segs)
    up = np.flatnonzero(sl > 0); tree = shapely.STRtree(G); qi, ti = tree.query(G[up], predicate='crosses'); hi, lo = up[qi], ti
    ok = sl[hi] > sl[lo]; hi, lo = hi[ok], lo[ok]
    start = np.concatenate([[0], np.cumsum([len(w['xy']) - 1 for w in W if not (w['c'] in (10, 12, 13) and not w['el'])])]); 
    wi = np.array([i for i, w in enumerate(W) if not (w['c'] in (10, 12, 13) and not w['el'])]); pos = np.searchsorted(start, hi, 'right') - 1
    seeds = dict(seeds0)
    for lev in range(1, 6):
        s_ = np.flatnonzero(sl[hi] == lev)
        for k in s_:
            wa = W[sw[hi[k]]]; off = hi[k] - start[pos[k]]; n0, n1 = loc[wa['n'][off]], loc[wa['n'][off + 1]]
            wb = W[sw[lo[k]]]
            if wb['el']:
                offb = lo[k] - start[np.searchsorted(start, lo[k], 'right') - 1]; zb = (z[loc[wb['n'][offb]]] + z[loc[wb['n'][offb + 1]]]) / 2
            else: c = segs[lo[k]].mean(0); zb = float(dem(c[0], c[1]))
            need = zb + (5.0 if wa['c'] in (9, 10, 11, 12) else 6.0) + (1.0 if wb['c'] >= 20 else 0)
            for q in (n0, n1):
                if need > z[q]: z[q] = need; seeds[q] = need
        # let raised points ramp down along their own way
        hp = [(-v, q) for q, v in seeds.items()]; heapq.heapify(hp)
        while hp:
            v, i = heapq.heappop(hp); v = -v
            if v < z[i] - 1e-6: continue
            for j, c in adj[i]:
                if v - c > z[j] and not fx[j]: z[j] = v - c; heapq.heappush(hp, (-(v - c), j))
    # surveyed decks win where the PLATEAU bridge model covers the way
    P, PZ = decks(); t2 = shapely.STRtree(P); qi, ti = t2.query(shapely.points(N[ids]), predicate='intersects')
    best = np.full(m, 1e9); val = np.full(m, np.nan)
    for i, t in zip(qi, ti):
        d = abs(PZ[t] - z[i])
        if d < best[i] and d < 9: best[i] = d; val[i] = PZ[t]
    have = ~np.isnan(val) & (~fx | (np.abs(val - zg[ids]) < 1.5)); print('surveyed deck nodes %d of %d, median |solved-surveyed| %.2f m' % (have.sum(), m, np.nanmedian(np.abs(val - z))), flush=True)
    zs = z.copy(); zs[have] = val[have]
    # descend to the street where a ramp meets it
    zs[span] = z[span]; have |= span
    U = np.full(m, 1e9); hp = [(float(zg[ids[i]]), int(i)) for i in np.flatnonzero(fx)]
    for v, i in hp: U[i] = v
    heapq.heapify(hp)
    while hp:
        v, i = heapq.heappop(hp)
        if v > U[i] + 1e-9: continue
        for j, c in adj[i]:
            c *= 1.25
            if v + c < U[j]: U[j] = v + c; heapq.heappush(hp, (v + c, j))
    zs = np.minimum(zs, U); anchor = np.where(fx, 1e3, np.where(span, 5., np.where(have, .02, .002))); tgt = np.where(fx, zg[ids], zs)
    zf, info = cg(lap + sparse.diags(anchor), anchor * tgt, x0=tgt.astype(float), rtol=1e-6, maxiter=3000, M=sparse.diags(1 / (lap.diagonal() + anchor)))
    zf = np.maximum(zf, zg[ids] + np.where(fx, 0, -.5)); zN = zg.copy(); zN[ids] = zf
    print('smoothed', info, 'max height above ground', float((zf - zg[ids]).max()), flush=True)
    # --- cut into per-tile runs; a segment belongs to the tile holding its midpoint ---
    T = collections.defaultdict(list)
    for w in W:
        q, n = w['xy'], w['n']; p = w['p']; mid = (q[1:] + q[:-1]) / 2; tt = np.floor(mid / 1000).astype(int); k = tt[:, 0] * 1000 + tt[:, 1]
        cut = np.r_[0, np.flatnonzero(np.diff(k)) + 1, len(k)]
        d = np.diff(q, axis=0); d /= np.hypot(*d.T)[:, None] + 1e-9; nm = np.zeros_like(q); nm[:-1] += d; nm[1:] += d; nm /= np.hypot(*nm.T)[:, None] + 1e-9
        lanes = int(num(p.get('lanes'), 0)); one = 1 if p.get('oneway') in ('yes', '1', 'true') else -1 if p.get('oneway') == '-1' else 0
        for s, e in zip(cut[:-1], cut[1:]):
            r = slice(s, e + 1)
            T[tuple(tt[s])].append(dict(c=w['c'], link=w['link'], el=w['el'], lay=w['lay'], xy=q[r], z=zN[n[r]] if w['el'] else None, t=nm[r], deg=np.minimum(deg[n[r]], 9), node=n[r],
                                        ends=(s == 0, e == len(k)), lanes=lanes, one=one, name=p.get('name', ''), ref=p.get('ref', ''), p={x: p[x] for x in ('width', 'sidewalk', 'surface', 'maxspeed', 'service', 'operator', 'colour', 'footway', 'junction', 'covered') if x in p}))
    os.makedirs(f'{WORK}/net', exist_ok=True); 
    for (tx, ty), v in T.items():
        if TX0 <= tx < TX1 and TY0 <= ty < TY1: pickle.dump(v, open(f'{WORK}/net/{tx}_{ty}.pkl', 'wb'), 4)
    print('tiles', len(T))


main()
