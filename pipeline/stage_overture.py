"""Stage 1b: fill municipalities that PLATEAU does not cover with Overture footprints (OSM + ML-traced).
usage: stage_overture.py WORK DL     Heights are used where tagged, otherwise estimated from floors, class and area."""
import sys, os, math, glob, pickle, collections
import numpy as np, shapely, duckdb
from multiprocessing import Pool
from scipy import ndimage
from pyproj import Transformer
sys.path.insert(0, os.path.dirname(__file__)); from grid import *
WORK, DL = sys.argv[1], sys.argv[2]
CL = dict(house=411, detached=411, residential=411, terrace=411, semidetached_house=411, apartments=412, dormitory=412, commercial=402, retail=402, supermarket=402, office=401, hotel=403, industrial=441, warehouse=431, factory=441, school=422, university=422, hospital=422, kindergarten=422, public=421, government=421, civic=421, garage=431, garages=431, roof=454, shed=451, temple=422, shrine=422, train_station=402)


def cov(f): return [b['box'][:2] for b in pickle.load(open(f, 'rb'))]


def part(a):
    import stage_buildings as sb
    k, rows = a; tx, ty = k; old = [b['ring'] for f in glob.glob(f'{WORK}/b/{tx}_{ty}/*.pkl') if not f.endswith('overture.pkl') for b in pickle.load(open(f, 'rb'))]
    g = np.array([r[0] for r in rows], object)
    if old: t = shapely.STRtree([shapely.Polygon(r) for r in old]); hit = np.zeros(len(g), bool); hit[t.query(g, predicate='intersects')[0]] = True
    else: hit = np.zeros(len(g), bool)
    out, P = [], []
    for (p, h, fl, cl, nm, gap), x in zip(rows, hit):
        if x or p.area < (45 if gap else 8): continue        # gap: an empty plot inside the surveyed area, e.g. sites PLATEAU leaves out
        if p.geom_type != 'Polygon': p = max(p.geoms, key=lambda q: q.area)
        p = p.simplify(.25); r = np.asarray(p.exterior.coords)[:-1]
        if len(r) < 3: continue
        if sb.ring_area(r) < 0: r = r[::-1]
        e = np.asarray(p.minimum_rotated_rectangle.exterior.coords)[:4]
        if len(e) < 4: continue
        a1, a2 = e[1] - e[0], e[2] - e[1]; l1, l2 = np.hypot(*a1), np.hypot(*a2)
        if l1 < l2: a1, l1, l2 = a2, l2, l1
        s = (int(r[0, 0] * 10) * 73856093 ^ int(r[0, 1] * 10) * 19349663) & 1023; A = p.area; use = CL.get(cl, 0); f = int(fl) if fl and fl == fl else 0
        if not (h and h == h and h > 2): h = f * 3.1 if f else 3 if use in (454, 451) else (5.6 + s % 5 * .8 if A < 160 else 7 + s % 7 if A < 600 else 8 + s % 6)
        if not use and A < 170: use = 411
        c = e.mean(0); an = math.atan2(a1[1], a1[0]); out.append(dict(ring=r, box=(c[0], c[1], l1 / 2, l2 / 2, an), h=float(h), lod1=0., z0=0., use=use, cls=0, fire=1003 if A < 170 and h < 10 else 0, sto=f, name=nm or '', area=float(A), addr='', roof=None, hero=None))
        u = np.linspace(-.6, .6, 3); U, V = np.meshgrid(u * l1 / 2, u * l2 / 2); P.append(np.c_[c[0] + (U * math.cos(an) - V * math.sin(an)).ravel(), c[1] + (U * math.sin(an) + V * math.cos(an)).ravel()])
    if not out: return 0
    import warnings; warnings.simplefilter('ignore'); q = np.concatenate(P); col = np.nanmedian(sb.sample(q[:, 0], q[:, 1]).reshape(len(out), 9, 3), 1)
    for r, m in zip(out, col): r['col'] = None if np.isnan(m[0]) else tuple(int(v) for v in m)
    os.makedirs(f'{WORK}/b/{tx}_{ty}', exist_ok=True); pickle.dump(out, open(f'{WORK}/b/{tx}_{ty}/overture.pkl', 'wb'), 4); return len(out)


if __name__ == '__main__':
    fs = [f for f in glob.glob(f'{WORK}/b/*/*.pkl') if not f.endswith('overture.pkl')]
    with Pool(4) as p: C = np.array([c for L in p.imap_unordered(cov, fs, 16) for c in L])
    G = np.zeros(((TY1 - TY0) * 10, (TX1 - TX0) * 10), bool); i = ((C[:, 0] - TX0 * 1000) // 100).astype(int); j = ((C[:, 1] - TY0 * 1000) // 100).astype(int); ok = (i >= 0) & (i < G.shape[1]) & (j >= 0) & (j < G.shape[0]); G[j[ok], i[ok]] = True
    inner = ndimage.binary_erosion(ndimage.binary_closing(G, iterations=4), iterations=2)      # surveyed interior: PLATEAU is authoritative
    R = duckdb.connect().execute(f"select wkb, height, num_floors, class, name from '{WORK}/overture.parquet'").fetchnumpy(); g = shapely.from_wkb([bytes(w) for w in R['wkb']]); T = Transformer.from_crs(4326, 6677, always_xy=True); xy = shapely.get_coordinates(g); g = shapely.set_coordinates(g, np.stack(T.transform(xy[:, 0], xy[:, 1]), 1)); c = shapely.centroid(g); x, y = shapely.get_x(c), shapely.get_y(c)
    ok = (x >= TX0 * 1000) & (x < TX1 * 1000) & (y >= TY0 * 1000) & (y < TY1 * 1000); i, j = ((x - TX0 * 1000) // 100).astype(int), ((y - TY0 * 1000) // 100).astype(int); gap = np.zeros(len(ok), bool); gap[ok] = inner[j[ok], i[ok]]; n = np.flatnonzero(ok); T_ = collections.defaultdict(list); m = lambda a, k: None if np.ma.is_masked(a[k]) else a[k]
    for k in n: T_[(math.floor(x[k] / 1000), math.floor(y[k] / 1000))].append((g[k], m(R['height'], k), m(R['num_floors'], k), m(R['class'], k), m(R['name'], k), gap[k]))
    print('candidates', len(n), 'in surveyed area', int(gap.sum()), 'tiles', len(T_), flush=True)
    with Pool(4) as p: print('added', sum(p.imap_unordered(part, sorted(T_.items(), key=lambda t: -len(t[1])), 2)))
