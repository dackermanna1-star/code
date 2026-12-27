"""Stage 6: bake one compact binary tile per square kilometre.

usage: stage_tiles.py WORK [tx ty | --all]
"""
import sys, os, json, math, pickle, glob, collections, time, traceback
import numpy as np, shapely
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(__file__))
from grid import *; from enc import *
from poi_kinds import classify, I as PK
WORK = sys.argv[1]
D = np.load(f'{WORK}/dem.npy', mmap_mode='r'); WL = np.load(f'{WORK}/wlev.npy', mmap_mode='r')
PAL = np.load(f'{WORK}/palette.npy').astype(np.float32)
USE = {411: 1, 412: 2, 413: 3, 414: 4, 415: 13, 401: 5, 402: 6, 403: 7, 404: 8, 421: 9, 422: 10, 431: 11, 441: 12, 452: 14, 453: 14, 451: 14, 454: 14}
FIRE = {1001: 1, 1002: 2, 1003: 3}
DEFL = {0: 2, 1: 4, 2: 4, 3: 2, 4: 2, 5: 2, 6: 1, 7: 1, 8: 1, 9: 1, 10: 1, 11: 1, 12: 1, 13: 1}     # default lanes
DEFW = {0: 9, 1: 22, 2: 18, 3: 14, 4: 9, 5: 5.5, 6: 5, 7: 4.5, 8: 3.6, 9: 5, 10: 2, 11: 2.5, 12: 2, 13: 2.5}


def dem(x, y, tx, ty, G):  # G: (103,103) block starting at tile origin - 10 m
    fx = np.clip((x - tx * 1000) / 10 + 1, 0, G.shape[1] - 1.001); fy = np.clip((y - ty * 1000) / 10 + 1, 0, G.shape[0] - 1.001); i, j = fx.astype(int), fy.astype(int); u, v = fx - i, fy - j
    return (G[j, i] * (1 - u) + G[j, i + 1] * u) * (1 - v) + (G[j + 1, i] * (1 - u) + G[j + 1, i + 1] * u) * v


def polys(g):
    if g is None or g.is_empty: return []
    out = []
    for q in shapely.get_parts(g):
        if q.geom_type == 'Polygon' and q.area > .5: out.append([np.asarray(q.exterior.coords)[:-1]] + [np.asarray(h.coords)[:-1] for h in q.interiors if shapely.Polygon(h).area > .8])
        elif q.geom_type in ('MultiPolygon', 'GeometryCollection'): out += polys(q)
    return out


def mk(r):
    try:
        p = shapely.Polygon(r[0], [h for h in r[1:] if len(h) >= 3]); return p if p.is_valid else p.buffer(0)
    except Exception: return None


def rays(P, N, segs, maxd):
    """distance from points P along N to the nearest boundary segment"""
    d = np.full(len(P), maxd)
    if not len(segs) or not len(P): return d
    t = shapely.STRtree(shapely.linestrings(segs)); q, s = t.query(shapely.linestrings(np.stack([P, P + N * maxd], 1)), predicate='intersects')
    a, b = segs[s, 0], segs[s, 1]; e = b - a; r = N[q]; den = r[:, 0] * e[:, 1] - r[:, 1] * e[:, 0]; w = a - P[q]
    with np.errstate(all='ignore'): t_ = (w[:, 0] * e[:, 1] - w[:, 1] * e[:, 0]) / den
    ok = np.isfinite(t_) & (t_ >= 0); np.minimum.at(d, q[ok], t_[ok]); return d


def bseg(g):
    S = []
    for p in polys(g):
        for r in p: S.append(np.stack([r, np.roll(r, -1, 0)], 1))
    return np.concatenate(S) if S else np.zeros((0, 2, 2))


def buf(xy, w, flat=True): return shapely.buffer(shapely.LineString(xy), w, cap_style='flat' if flat else 'round', quad_segs=3)


def load(d):
    gone = {(f, i) for f, i in json.load(open(f'{WORK}/{d}/drop.json'))} if os.path.exists(f'{WORK}/{d}/drop.json') else ()  # replaced by newer.pkl (stage 1c)
    return [r for f in sorted(glob.glob(f'{WORK}/{d}/*.pkl')) for i, r in enumerate(pickle.load(open(f, 'rb'))) if (os.path.basename(f), i) not in gone]


def measure(W, S, maxd=28.):
    """per-vertex left/right free width of ways inside the surface bounded by segments S"""
    M, N, idx = [], [], []
    for k, w in enumerate(W):
        q = w['xy']; d = np.diff(q, axis=0); l = np.hypot(*d.T) + 1e-9; d /= l[:, None]; M.append((q[1:] + q[:-1]) / 2); N.append(np.c_[-d[:, 1], d[:, 0]]); idx.append(len(d))
    if not M: return
    M_, N_ = np.concatenate(M), np.concatenate(N); l, r = rays(M_, N_, S, maxd), rays(M_, -N_, S, maxd); o = 0
    for w, n in zip(W, idx): w['l'], w['r'] = l[o:o + n], r[o:o + n]; o += n


def vert(a): return np.r_[a[0], (a[1:] + a[:-1]) / 2, a[-1]]


def bake(tx, ty):
    ox, oy = tx * 1000, ty * 1000; T = Tile(); st = collections.Counter(); names = {}
    def nm(s):
        s = (s or '').replace('\n', ' ').strip()[:40]
        return names.setdefault(s, len(names)) if s else -1
    nm(' .')
    gy, gx = (ty - TY0) * 100, (tx - TX0) * 100
    G = np.pad(np.asarray(D[max(0, gy - 1):gy + 102, max(0, gx - 1):gx + 102]), ((1 if gy == 0 else 0, 0), (1 if gx == 0 else 0, 0)), 'edge'); G = np.pad(G, ((0, 103 - G.shape[0]), (0, 103 - G.shape[1])), 'edge')
    H = np.round(G[1:102, 1:102] * 10).astype(np.int64); d = np.diff(np.diff(np.pad(H, ((1, 0), (1, 0))), axis=0), axis=1); T.add(1, svar(d), 101)
    box = shapely.box(ox, oy, ox + 1000, oy + 1000); bigbox = shapely.box(ox - 3, oy - 3, ox + 1003, oy + 1003); mbox = shapely.box(ox - 45, oy - 45, ox + 1045, oy + 1045)
    # ---------------------------------------------------------------- water
    Wp = []
    for k, r, name, _ in load(f'water/{tx}_{ty}'):
        g = mk(r)
        if g is not None and not g.is_empty: Wp.append(g)
    water = shapely.unary_union(Wp).intersection(bigbox) if Wp else None
    if water is not None and not water.is_empty:
        T.add(2, svar(np.diff(np.round(np.asarray(WL[(ty - TY0) * 10:(ty - TY0) * 10 + 11, (tx - TX0) * 10:(tx - TX0) * 10 + 11]) * 10).astype(np.int64).ravel(), prepend=0)), 11)
        L = polys(water.simplify(.4)); T.add(33, rings(L, ox, oy), len(L)); st['water_m2'] += int(water.intersection(box).area)
    # ---------------------------------------------------------------- buildings
    B = load(f'b/{tx}_{ty}')
    if B:
        cx, cy = np.array([b['box'][0] - ox for b in B]), np.array([b['box'][1] - oy for b in B]); cell = np.clip(cx // 250, 0, 3).astype(int) + 4 * np.clip(cy // 250, 0, 3).astype(int)
        imp = np.array([max(b['h'], math.sqrt(b['area']) * .45) for b in B]); order = np.lexsort((-imp, cell)); B = [B[i] for i in order]; cell = cell[order]
        T.add(10, np.bincount(cell, minlength=16).astype('<u2').tobytes(), len(B)); st['buildings'] += len(B)
        nv, xy, h, use, sto, rc, rt, l2, he, bn = [], [], [], [], [], [], [], [], [], []; pv = np.zeros(2, np.int64)
        cols = np.array([b['col'] or (150, 150, 148) for b in B], np.float32); ci = np.argmin(((cols[:, None] - PAL[None]) ** 2).sum(-1), 1)
        for i, b in enumerate(B):
            r = np.round((b['ring'] - (ox, oy)) * 10).astype(np.int64); r = r[np.r_[True, (np.diff(r, axis=0) != 0).any(1)]]
            if len(r) > 250: r = np.round((np.asarray(shapely.Polygon(b['ring']).simplify(.6).exterior.coords)[:-1] - (ox, oy)) * 10).astype(np.int64)[:250]
            b['q'] = r; nv.append(len(r)); xy.append(np.diff(np.vstack([pv, r]), axis=0)); pv = r[0]; xy[-1] = xy[-1]
            u = USE.get(b['use'], 0); u = 15 if b['cls'] in (3003, 3004) else u; f = FIRE.get(b['fire'], 0)
            use.append(u | f << 4); sto.append(min(b['sto'], 255)); h.append(int(round(b['h'] * 10)))
            wood = f == 3 or (f in (0, 2) and u in (1, 3, 13)); seed = (r[0, 0] * 73856093 ^ r[0, 1] * 19349663) & 1023; _, _, hx, hy, _ = b['box']; t = 0
            if b['hero']: t = 5; st['hero'] += 1
            elif b['roof']: t = 4; st['lod2'] += 1
            elif u != 15 and b['h'] < 11.5 and len(r) <= 8 and hy > 1.6 and b['area'] > .8 * 4 * hx * hy and b['area'] < 420 and (wood or b['h'] < 8):
                # probabilities measured on the 205k surveyed LOD2 roofs (see verify.py)
                p = 700 if wood else 330; t = 0 if seed >= p else (2 if seed % 7 < 3 else 1)
                if t == 1 and seed % 11 == 0: t = 3
            rt.append(t)
            if t == 4:
                a = [len(b['roof'])]; p0 = r[0]
                for q in b['roof']:
                    z = np.round(q[:, 2] * 10).astype(np.int64); sl = z.max() - z.min() > 2; v = np.round((q[:, :2] - (ox, oy)) * 10).astype(np.int64); a.append(len(v) * 2 + sl)
                    a += zz(np.diff(np.vstack([p0, v]), axis=0)).ravel().tolist(); p0 = v[-1]; a += zz(np.diff(z, prepend=0)).tolist() if sl else [int(zz(np.round(z.mean())))]
                l2.append(uvar(a))
            elif t == 5:
                a = [len(b['hero'])]; p0 = np.array([*r[0], 0])
                for k, q in b['hero']:
                    v = np.c_[np.round((q[:, :2] - (ox, oy)) * 10), np.round(q[:, 2] * 10)].astype(np.int64); a.append(len(v) * 4 + {'R': 0, 'W': 1}.get(k, 2)); a += zz(np.diff(np.vstack([p0, v]), axis=0)).ravel().tolist(); p0 = v[-1]
                he.append(uvar(a))
            if b['name']: bn += [i, nm(b['name'])]
        # xy stream: first vertex relative to the previous building's first vertex, rest relative to the previous vertex
        T.add(11, bytes(nv), len(B)); T.add(12, svar(np.concatenate(xy)), sum(nv)); T.add(13, uvar(h), len(B)); T.add(14, bytes(use), len(B)); T.add(15, bytes(sto), len(B)); T.add(16, ci.astype(np.uint8).tobytes(), len(B)); T.add(17, bytes(rt), len(B))
        T.add(18, b''.join(l2), len(l2)); T.add(19, b''.join(he), len(he)); T.add(20, uvar(bn), len(bn) // 2)
    # ---------------------------------------------------------------- road surfaces
    tr = load(f'tran/{tx}_{ty}'); l1 = [g for g in (mk(r) for lod, k, fn, r in tr if lod == 1) if g is not None]; U = shapely.unary_union(l1).intersection(mbox) if l1 else shapely.Polygon()
    walk2 = [g for g in (mk(r) for lod, k, fn, r in tr if lod == 2 and (2000 <= fn <= 2030 or k == 'A' and 3000 <= fn < 3100)) if g is not None]; all2 = [g for g in (mk(r) for lod, k, fn, r in tr if lod == 2) if g is not None]
    S2 = shapely.unary_union(walk2).intersection(mbox) if walk2 else shapely.Polygon(); A2 = shapely.unary_union(all2) if all2 else shapely.Polygon(); U = shapely.union(U, shapely.intersection(A2, mbox))
    net = pickle.load(open(f'{WORK}/net/{tx}_{ty}.pkl', 'rb')) if os.path.exists(f'{WORK}/net/{tx}_{ty}.pkl') else []; net = [w for w in net if len(w['xy']) > 1]
    road = [w for w in net if w['c'] <= 13 and not w['el']]; car = [w for w in road if w['c'] <= 8]; foot = [w for w in road if w['c'] > 8]; elv = [w for w in net if w['el'] and w['c'] <= 13]; rail = [w for w in net if w['c'] >= 20]
    # ways that PLATEAU does not cover (driveways, park paths) get a buffered surface
    extra = []
    for w in car:
        wd = float(w['p'].get('width', 0) or 0) if str(w['p'].get('width', '')).replace('.', '', 1).isdigit() else 0; w['dw'] = wd if 1.5 < wd < 60 else DEFW[w['c']] * (.55 if w['one'] and w['c'] < 5 else 1)
        extra.append(buf(w['xy'], (w['dw'] if w['c'] > 7 or U.is_empty else min(w['dw'], 3.4)) / 2, False))
    U = shapely.unary_union([U] + extra).intersection(mbox) if extra else U
    measure(car, bseg(U)); C, Z = [], []
    for w in car:
        W = w['l'] + w['r']; ok = W < 50; med = float(np.median(W[ok])) if ok.any() else w['dw']; w['W'] = med; lanes = w['lanes'] or (DEFL[w['c']] if not (w['one'] and w['c'] < 5) else 2)
        need = lanes * 3.15 + .7; w['ln'] = lanes; sw = w['c'] <= 6 and med > need + 2.6 and (med > 9.5 or w['c'] <= 4 or w['p'].get('sidewalk') in ('both', 'left', 'right')) and w['p'].get('sidewalk') not in ('no', 'none')
        dual = bool(w['one'] and w['c'] <= 4); mid = (w['xy'][1:] + w['xy'][:-1]) / 2
        if not dual:
            s = (w['l'] - w['r']) / 2; s = np.where(ok & (W < 1.6 * med), s, 0); s = np.clip(s, -6, 6) if len(s) < 3 else np.clip(np.convolve(np.pad(s, 1, 'edge'), [.25, .5, .25], 'valid'), -6, 6); sv = vert(s); t = w['t']; w['adj'] = w['xy'] + np.c_[-t[:, 1], t[:, 0]] * sv[:, None]
        else: w['adj'] = w['xy']
        w['sw'] = sw
        if sw: hc = need / 2 if not dual else need / 2 + .3; C.append(buf(w['adj'], hc)); Z.append(buf(w['adj'], min(med / 2 + 3, hc + 8)))
        else: C.append(buf(w['adj'], med / 2 + .6))
    CU = shapely.unary_union(C) if C else shapely.Polygon()
    Sd = (shapely.unary_union(Z).intersection(U).difference(CU).difference(A2)) if Z else shapely.Polygon(); Sd = Sd.buffer(-.55, quad_segs=2).buffer(.55, quad_segs=2)
    S = shapely.union(Sd, S2); S = shapely.unary_union([g for g in shapely.get_parts(S) if g.area > 5]) if not S.is_empty else S; K = U.difference(S); measure(car, bseg(K))
    for w in car:
        for a, sgn in (('l', 1), ('r', -1)): pass
        W = w['l'] + w['r']; dual = bool(w['one'] and w['c'] <= 4); ok = W < 44; med = float(np.median(W[ok])) if ok.any() else w['dw']
        if not dual:
            s = np.where(ok & (W < 1.5 * med), (w['l'] - w['r']) / 2, 0); s = np.clip(s, -6, 6); sv = vert(s); t = w['t']; w['adj'] = w['xy'] + np.c_[-t[:, 1], t[:, 0]] * sv[:, None]; hv = vert(np.where(ok & (W < 1.5 * med), W, med)) / 2
        else: hv = np.full(len(w['xy']), min(max(med / 2, 2.6), w['ln'] * 3.25 / 2 + .5))
        w['h'] = np.clip(hv, 1, 25)
    Up, Sp = polys(U.intersection(bigbox).simplify(.12)), polys(S.intersection(bigbox).simplify(.12)); T.add(30, rings(Up, ox, oy), len(Up)); T.add(31, rings(Sp, ox, oy), len(Sp)); st['road_m2'] += int(U.intersection(box).area); st['sidewalk_m2'] += int(S.intersection(box).area)
    # ---------------------------------------------------------------- vegetation, plots, plazas
    GR = collections.defaultdict(list); parks = []
    for k, r, name, sport in load(f'green/{tx}_{ty}'):
        g = mk(r)
        if g is None or g.is_empty: continue
        g = g.intersection(bigbox)
        if g.is_empty: continue
        if k == 5 and sport in ('soccer', 'baseball', 'tennis') and g.area > 4000 and 'grass' in name: k = 1
        GR[k].append(g)
        if name and g.centroid.within(box) and g.area > 1500: parks.append((g.centroid.x, g.centroid.y, name))
    out = []; cnt = 0
    for k in sorted(GR):
        L = polys(shapely.unary_union(GR[k]).simplify(.5))
        if L: out.append(uvar([k, len(L)]) + rings(L, ox, oy)); cnt += 1; st[f'green{k}_m2'] += int(sum(g.intersection(box).area for g in GR[k]))
    T.add(32, b''.join(out), cnt)
    paths = [buf(w['xy'], {9: 2.6, 10: 1.0, 11: 1.3, 12: 1.2, 13: 1.4}[w['c']], False) for w in foot]
    if paths: L = polys(shapely.unary_union(paths).difference(U).intersection(bigbox).simplify(.25)); T.add(34, rings(L, ox, oy), len(L))
    # ---------------------------------------------------------------- ways
    def ways(L):
        o = []
        for w in L:
            q = np.round((w.get('adj', w['xy']) - (ox, oy)) * 10).astype(np.int64); f = (w['one'] & 3) | (w['link'] << 2) | (w['el'] << 3) | (bool(w.get('sw')) << 4) | (w['ends'][0] << 5) | (w['ends'][1] << 6)
            o += [w['c'], f, w.get('ln', w['lanes'] or DEFL.get(w['c'], 1)), w['lay'], nm(w['name']) + 1, len(q)] + zz(np.diff(np.vstack([[0, 0], q]), axis=0)).ravel().tolist()
            if w['c'] <= 8 and not w['el']: o += np.round(w['h'] * 10).astype(int).tolist()
            o += np.minimum(w['deg'], 9).tolist()
            if w['el']: o += zz(np.diff(np.round(w['z'] * 10).astype(np.int64), prepend=0)).tolist()
        return uvar(o)
    L = car + foot + elv; T.add(40, ways(L), len(L)); T.add(41, ways(rail), len(rail)); st['road_km'] += sum(float(np.hypot(*np.diff(w['xy'], axis=0).T).sum()) for w in car + elv) / 1000; st['rail_km'] += sum(float(np.hypot(*np.diff(w['xy'], axis=0).T).sum()) for w in rail) / 1000
    pf = []
    for t_, x, y, p in []: pass
    for oid, sh, r in PLAT.get((tx, ty), []):
        g = mk(r)
        if g is None or g.is_empty: continue
        c = g.centroid; zb = None; best = 25.
        for w in rail:
            d_ = np.hypot(*(w['xy'] - (c.x, c.y)).T); i = int(np.argmin(d_))
            if d_[i] < best: best = d_[i]; zb = float(w['z'][i]) if w['el'] else None
        L = polys(g.simplify(.2))
        if L: pf.append(uvar([0 if zb is None else 1, int(zz(round((zb or 0) * 10))), len(L)]) + rings(L, ox, oy))
    T.add(43, b''.join(pf), len(pf))
    # barriers and power lines
    ln = load(f'lines/{tx}_{ty}'); ob = []; P = []
    for k, a, b, h in ln:
        if k == 10:
            n = max(1, int(np.hypot(*(b - a)) // 8)); P += [(1, *(a + (b - a) * (i + .5) / n), 0, 0) for i in range(n)]
        else: qa, qb = np.round((a - (ox, oy)) * 10).astype(int), np.round((b - (ox, oy)) * 10).astype(int); ob += [k, int(min(h * 10, 250))] + zz(np.r_[qa, qb - qa]).tolist()
    T.add(42, uvar(ob), len(ob) // 6)
    # ---------------------------------------------------------------- points on the network
    node = collections.defaultdict(list)
    for w in car:
        for i, q in enumerate(w['xy']): node[(round(q[0] * 20), round(q[1] * 20))].append((w, i))
    def find(x, y):
        a, b = round(x * 20), round(y * 20)
        for i in (0, -1, 1):
            for j in (0, -1, 1):
                if (a + i, b + j) in node: return node[(a + i, b + j)]
        return []
    yb = lambda a: int(round(a / (2 * math.pi) * 256)) & 255
    recs = load(f'pts/{tx}_{ty}') if os.path.isdir(f'{WORK}/pts/{tx}_{ty}') else []; osm = [r for r in recs if r[0] in ('P', 'A')]; pl = [r for r in recs if r[0] in ('frn', 'veg')]; ad = [r for r in recs if not isinstance(r[0], str)]
    pois = []; near = collections.defaultdict(list)
    for t_, x, y, p in osm:
        hw = p.get('highway'); am = p.get('amenity')
        if hw in ('traffic_signals', 'crossing', 'stop'):
            at = find(x, y)
            if hw == 'crossing' and p.get('crossing') in ('no', 'unmarked'): continue
            if hw != 'crossing':
                for w, i in at:
                    if w['c'] > 7: continue
                    arms = [(j, s) for j, s in ((i + 1, 1), (i - 1, -1)) if 0 <= j < len(w['xy'])]
                    if hw == 'stop':  # keep the arm that leads to the nearer junction
                        dr = p.get('direction', p.get('stop:direction')); arms = [a for a in arms if a[1] == (1 if dr != 'backward' else -1)][:1]
                    for j, s in arms:
                        v = w['adj'][j] - w['adj'][i]; P.append((2 if hw != 'stop' else 4, *w['adj'][i], math.atan2(v[1], v[0]), int(min(255, w['h'][i] * 10))))
            if (hw == 'crossing' or 'crossing' in p) and at:
                w, i = max(at, key=lambda a: a[0]['h'][a[1]]); t = w['t'][i]; P.append((3, *w['adj'][i], math.atan2(t[1], t[0]), int(min(255, w['h'][i] * 10))))
            continue
        k = None; e = 0
        if p.get('natural') == 'tree': k = 1; e = int(min(250, 10 * num(p.get('height'))))
        elif am == 'vending_machine' and p.get('vending', 'drinks').split(';')[0] in ('drinks', 'cigarettes', 'food', 'coffee', 'ice_cream', 'water'): k = 5
        elif p.get('power') == 'pole' or p.get('man_made') == 'utility_pole': k = 6
        elif hw == 'street_lamp': k = 7
        elif hw == 'bus_stop': k = 8; e = 0
        elif am == 'post_box': k = 9
        elif am == 'telephone': k = 10
        elif am == 'bench': k = 11
        elif p.get('emergency') == 'fire_hydrant': k = 12
        elif p.get('man_made') == 'manhole': k = 13
        elif p.get('railway') == 'subway_entrance': k = 14
        elif p.get('barrier') == 'bollard': k = 17
        elif p.get('man_made') == 'torii' or p.get('historic') == 'torii': k = 18
        elif p.get('tourism') == 'artwork' or p.get('historic') in ('memorial', 'monument', 'statue'): k = 19
        elif am == 'clock': k = 20
        elif p.get('man_made') == 'street_cabinet': k = 26
        elif p.get('power') == 'tower': k = 27
        elif p.get('man_made') in ('chimney', 'tower', 'mast', 'communications_tower') and num(p.get('height')) != 0: k = 29 if p['man_made'] == 'chimney' else 38; e = int(min(255, num(p.get('height')) / 2))
        elif p.get('railway') == 'level_crossing': k = 30
        elif am == 'bicycle_parking': k = 31
        elif am == 'drinking_water': k = 32
        elif am == 'waste_basket': k = 33
        elif am == 'toilets' and 'name' not in p: k = 15
        if k: P.append((k, x, y, 0, e))
        if p.get('railway') == 'station': pois.append((x, y, PK['station'], 0, p.get('name', '') + '駅' * (not p.get('name', '').endswith('駅')))); continue
        c = classify(p)
        if c is not None and ('name' in p or c in (PK['police'], PK['fuel'])):
            lv = p.get('level', ''); lv = int(num(lv.split(';')[0].split('-')[0] if not lv.startswith('-') else -1)) if lv else 99
            if t_ == 'A' and c == PK['parking']: continue
            pois.append((x, y, c, lv, p.get('name:ja') or p.get('name') or ('KOBAN 交番' if c == PK['police'] else 'ガソリン')))
    FM = {4840: 6, 5610: 13, 5620: 13, 5630: 13, 8160: 11, 8020: 12, 4120: 21, 3110: 22, 3130: 23, 3140: 23, 3120: 23, 9001: 25, 8010: 8, 8030: 9, 8040: 10, 8080: 5, 5100: 26, 5200: 26, 4020: 14, 4810: 28}
    for r in pl:
        if r[0] == 'veg':
            h_ = r[9] - r[8]
            if h_ > 1.6 and r[11] < 16: P.append((1, r[4], r[5], 0, int(min(250, h_ * 10))))
            continue
        _, cls, fn, lod, bx, by, mx, my, z0, z1, yaw, lu, lv_ = r; hh = z1 - z0; k = FM.get(fn, 0); e = int(min(250, hh * 10))
        if fn == 4200: k = 7 if hh > 2.5 else 0
        elif fn in (4800, 4820): k = 7 if hh > 5 and lu > 1.2 else 28 if hh > 2.4 else 0
        elif fn == 4900: k = 35
        elif fn in (2000, 4100) and .35 < hh < 2 and lu > .8: k = 24; e = int(min(250, lu * 5))
        elif fn == 4100: k = 17 if hh > .3 else 0
        if k in (22, 23): e = int(min(250, (z1 - float(dem(np.array([bx]), np.array([by]), tx, ty, G)[0])) * 10)) if z1 > -50 else 30
        if k: P.append((k, mx if k == 24 else bx, my if k == 24 else by, yaw, e))
    P = [q for q in P if ox <= q[1] < ox + 1000 and oy <= q[2] < oy + 1000]; by = collections.defaultdict(list)
    for q in P: by[q[0]].append(q)
    o = []
    for k in sorted(by):
        L = by[k]; a = np.array([(q[1] - ox, q[2] - oy) for q in L]); a = np.round(a * 10).astype(np.int64); s = np.lexsort((a[:, 0], a[:, 1] // 625)); a = a[s]; keep = np.r_[True, (np.diff(a, axis=0) != 0).any(1)] if k not in (2, 4) else np.ones(len(a), bool); s = s[keep]; a = a[keep]
        o.append(uvar([k, len(a)]) + svar(np.diff(np.vstack([[0, 0], a]), axis=0)) + bytes(yb(L[i][3]) for i in s) + bytes(int(max(0, min(255, L[i][4]))) for i in s)); st[f'pt{k}'] += len(a)
    T.add(50, b''.join(o), len(o))
    # ---------------------------------------------------------------- shops -> facades
    pois = [q for q in pois if ox <= q[0] < ox + 1000 and oy <= q[1] < oy + 1000]
    if B and pois:
        gp = np.array([mk([b['q'] / 10. + (ox, oy)]) for b in B], object); tree = shapely.STRtree(gp); pp = shapely.points([(q[0], q[1]) for q in pois]); bi = np.full(len(pois), -1)
        a, b = tree.query(pp, predicate='intersects'); bi[a] = b; mi = np.flatnonzero(bi < 0)
        if len(mi): a, b = tree.query_nearest(pp[mi], max_distance=9, all_matches=False); bi[mi[a]] = b
        cs = bseg(U); ct = shapely.STRtree(shapely.linestrings(cs)) if len(cs) else None; o = []; loose = []
        for i, q in enumerate(pois):
            if bi[i] < 0: loose.append(q); continue
            r = B[bi[i]]['q'] / 10. + (ox, oy); e = np.roll(r, -1, 0) - r; l = np.hypot(*e.T) + 1e-9; n = np.c_[e[:, 1], -e[:, 0]] / l[:, None]; m = r + e / 2
            tt = np.clip(((np.array(q[:2]) - r) * e).sum(1) / l ** 2, .12, .88); c = r + e * tt[:, None]; dp = np.hypot(*(c - q[:2]).T); f = c + n * .4
            dr = rays(f, n, cs, 14.) if ct is not None else np.full(len(r), 14.); inside = shapely.contains_xy(U, f[:, 0], f[:, 1]); dr = np.where(inside, 0, dr); sc = dp + dr * 1.6 + np.where(l < 2, 8, 0); j = int(np.argmin(sc)); o.append((bi[i], j, int(tt[j] * 255), q[2], min(q[3], 200) if q[3] >= 0 else 201, nm(q[4]) + 1))
        if o:
            o.sort(); st['shops'] += len(o); a = np.array(o); a[:, 0] = np.diff(a[:, 0], prepend=0); T.add(51, uvar(a), len(o))
        if loose: T.add(52, uvar([v for q in loose for v in (int((q[0] - ox) * 10), int((q[1] - oy) * 10), q[2], nm(q[4]) + 1)]), len(loose)); st['loose_poi'] += len(loose)
    elif pois: T.add(52, uvar([v for q in pois for v in (int((q[0] - ox) * 10), int((q[1] - oy) * 10), q[2], nm(q[4]) + 1)]), len(pois)); st['loose_poi'] += len(pois)
    if ad: o = [v for x, y, ward, town, num_ in ad for v in (int((x - ox) * 10), int((y - oy) * 10), nm(ward + ' ' + town), int(num_) if num_.isdigit() else 0)]; T.add(53, uvar(o), len(ad)); st['address_plates'] += len(ad)
    if parks: T.add(54, uvar([v for x, y, n in parks for v in (int((x - ox) * 10), int((y - oy) * 10), nm(n))]), len(parks))
    T.add(60, '\n'.join(names).encode(), len(names)); data = T.pack(); st['bytes'] = len(data); os.makedirs(f'{WORK}/tiles', exist_ok=True); open(f'{WORK}/tiles/{tx}_{ty}.bin', 'wb').write(data)
    sky = [(b['box'], b['h'], int(ci[i]), use[i]) for i, b in enumerate(B)] if B else []; pickle.dump(dict(sky=sky, U=Up, S=Sp, G={k: polys(shapely.unary_union(v)) for k, v in GR.items()}, W=polys(water) if water is not None else [], el=[(w['xy'], DEFW.get(w['c'], 8) * (.55 if w['one'] and w['c'] else 1), w['c']) for w in elv + rail], ft=[(w['xy'], w['c']) for w in foot], st=st, sizes=T.sizes()), open(f'{WORK}/tiles/{tx}_{ty}.meta', 'wb'), 4)
    return st


def num(s):
    try: return float(str(s).split()[0].replace('m', ''))
    except Exception: return 0.


PLAT = collections.defaultdict(list)


def plat():
    for oid, p, t, sh, parts in pickle.load(open(f'{WORK}/osm_rail.pkl', 'rb')):
        if t == 'A' and (p.get('railway') == 'platform' or p.get('public_transport') == 'platform') and p.get('tunnel') in (None, 'no') and num(p.get('layer')) >= 0 and p.get('location') != 'underground':
            c = parts[0].mean(0); PLAT[(math.floor(c[0] / 1000), math.floor(c[1] / 1000))].append((oid, sh, parts[:sh[0]]))


def go(a):
    try: return a, bake(*a)
    except Exception: return a, traceback.format_exc()


if __name__ == '__main__':
    plat()
    if not sys.argv[2].startswith('--'):
        for k in range(2, len(sys.argv), 2): t = time.time(); r = bake(int(sys.argv[k]), int(sys.argv[k + 1])); print(sys.argv[k:k + 2], '%.1fs' % (time.time() - t), dict(r)); print('  compressed bytes by section', pickle.load(open(f'{WORK}/tiles/{sys.argv[k]}_{sys.argv[k + 1]}.meta', 'rb'))['sizes'])
        sys.exit()
    jobs = sorted({tuple(map(int, d.split('_'))) for d in os.listdir(f'{WORK}/b')} | {tuple(map(int, d.split('_'))) for d in os.listdir(f'{WORK}/tran')} | {tuple(map(int, d.split('_'))) for d in os.listdir(f'{WORK}/water')}, key=lambda t: -sum(e.stat().st_size for e in os.scandir(f'{WORK}/b/{t[0]}_{t[1]}')) if os.path.isdir(f'{WORK}/b/{t[0]}_{t[1]}') else 0)
    jobs = [j for j in jobs if TX0 <= j[0] < TX1 and TY0 <= j[1] < TY1]
    if '--newer' in sys.argv: jobs = [tuple(t) for t in json.load(open(f'{WORK}/newer_tiles.json'))]
    if '--missing' in sys.argv: jobs = [j for j in jobs if not os.path.exists(f'{WORK}/tiles/{j[0]}_{j[1]}.bin')]
    tot = collections.Counter(); bad = 0; t0 = time.time()
    with Pool(4) as p:
        for i, (a, r) in enumerate(p.imap_unordered(go, jobs)):
            if isinstance(r, str): bad += 1; print('FAIL', a, r[-600:], flush=True)
            else: tot += r
            if i % 200 == 199: print(i + 1, '/', len(jobs), 'fail', bad, '%.0fs' % (time.time() - t0), 'MB %.1f' % (tot['bytes'] / 1e6), 'buildings', tot['buildings'], flush=True)
    print('done', len(jobs), 'fail', bad, '%.0fs' % (time.time() - t0), json.dumps(tot))
