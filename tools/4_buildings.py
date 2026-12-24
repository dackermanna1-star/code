"""Overture footprints -> game archetypes, house rectangles, frontage wall, block-true addresses."""
import numpy as np, pickle, shapely, duckdb, collections, math, time, json
from shapely import STRtree
from geo import *
t0 = time.time(); tick = lambda *a: print(f'{time.time()-t0:5.1f}s', *a, flush=True)
rng = np.random.default_rng(206)
cls = np.load(RAW+'/cls.npy'); net = pickle.load(open(RAW+'/net.pkl', 'rb')); E = net['E']; names = net['names']
R = duckdb.connect().execute(f"select id,height,num_floors,min_height,class,subtype,has_parts,name,geom from '{RAW}/ovt_b.parquet'").fetchall()
T = lambda g: shapely.transform(g, lambda a: np.c_[(a[:, 0]-LON0)*MX, -(a[:, 1]-LAT0)*MZ])
geo = T(shapely.from_wkb(np.array([bytes(r[8]) for r in R], dtype=object)))
geo = shapely.simplify(shapely.make_valid(geo), .3); tick('load', len(R))
zt = {}
poi = pickle.load(open(RAW+'/osm.pkl', 'rb'))[4]
ppts = shapely.points(np.array([xz(*p) for p, _ in poi])); shop = np.array([('shop' in d) or d.get('amenity') in ('cafe', 'restaurant', 'bar', 'fast_food', 'pub', 'bank', 'pharmacy') for _, d in poi]); hot = np.array([d.get('tourism') == 'hotel' for _, d in poi]); fuel = np.array([d.get('amenity') == 'fuel' for _, d in poi])
bt = STRtree(geo); a, b = bt.query(ppts, predicate='dwithin', distance=2); npoi = collections.Counter(b[shop[a]]); hotel = set(b[hot[a]])
# archetypes
A = dict(house=0, garage=1, townhouse=2, lowapt=3, midapt=4, tower=5, office=6, skyscraper=7, retail=8, warehouse=9, civic=10, church=11, brick=12, hotel=13, roof=14, houseboat=15)
MAIN = [e for e in E if e['k'] < 7 and e['k'] >= 2 and not e['br'] and not e['tu']]
ln = [shapely.LineString(e['P']) for e in MAIN]; et = STRtree(ln); idx = [i for i, e in enumerate(E) if e['k'] < 7 and e['k'] >= 2 and not e['br'] and not e['tu']]
named = np.array([bool(names[e['name']]) for e in MAIN])
out = []; skip = collections.Counter()
polys = []
for i, (r, g) in enumerate(zip(R, geo)):
    if g.geom_type != 'Polygon':
        gs = [q for q in getattr(g, 'geoms', []) if q.geom_type == 'Polygon']
        if not gs: skip['geom'] += 1; continue
        g = max(gs, key=lambda q: q.area)
    c = g.centroid; ar = g.area
    if ar < 9: skip['tiny'] += 1; continue
    if abs(c.x) > HX-20 or abs(c.y) > HZ-20: skip['out'] += 1; continue
    polys.append((i, g, c.x, c.y, ar))
cx = np.array([p[2] for p in polys]); cz = np.array([p[3] for p in polys]); C = cls[((cz+HZ)/8).astype(int), ((cx+HX)/8).astype(int)]
cen = shapely.points(np.c_[cx, cz]); 
# nearest named street to each footprint
gi, ei = et.query(np.array([p[1] for p in polys], dtype=object), predicate='dwithin', distance=60)
D = shapely.distance(np.array([p[1] for p in polys], dtype=object)[gi], np.array(ln, dtype=object)[ei]); D = D+np.where(named[ei], 0, 25)
o = np.lexsort((D, gi)); gi, ei, D = gi[o], ei[o], D[o]; first = np.r_[True, gi[1:] != gi[:-1]]; near = dict(zip(gi[first], zip(ei[first], D[first])))
tick('frontage')
def rects(g):
    """main rectangle + up to 2 wings in the footprint's dominant frame"""
    P = np.array(g.exterior.coords)[:-1]; d = np.diff(np.vstack([P, P[:1]]), axis=0); L = np.hypot(*d.T); an = np.arctan2(d[:, 1], d[:, 0])
    th = math.atan2((L*np.sin(4*an)).sum(), (L*np.cos(4*an)).sum())/4
    c, s = math.cos(th), math.sin(th); Q = np.c_[P[:, 0]*c+P[:, 1]*s, -P[:, 0]*s+P[:, 1]*c]
    def uniq(v):
        v = np.sort(v); o = [v[0]]
        for x in v[1:]:
            if x-o[-1] > .7: o.append(x)
        o[-1] = v[-1]; return np.array(o)
    u, v = uniq(Q[:, 0]), uniq(Q[:, 1])
    if len(u) < 2 or len(v) < 2 or len(u) > 14 or len(v) > 14: return None
    mu, mv = (u[1:]+u[:-1])/2, (v[1:]+v[:-1])/2; U, V = np.meshgrid(mu, mv)
    from matplotlib.path import Path
    ins = Path(Q).contains_points(np.c_[U.ravel(), V.ravel()]).reshape(U.shape)
    out = []; left = ins.copy()
    for n in range(3):
        best = (0, None)
        for a in range(len(mv)):
            ok = np.ones(len(mu), bool)
            for b in range(a, len(mv)):
                ok &= ins[b] if n else left[b]
                j = 0
                while j < len(mu):
                    if ok[j]:
                        k = j
                        while k+1 < len(mu) and ok[k+1]: k += 1
                        cells = left[a:b+1, j:k+1]; w, h = u[k+1]-u[j], v[b+1]-v[a]
                        ga = (cells*np.outer(np.diff(v)[a:b+1], np.diff(u)[j:k+1])).sum(); sc = ga*(1 if n == 0 else .5+.5*ga/(w*h))
                        if min(w, h) > (2.8 if n == 0 else 1.2) and sc > best[0]: best = (sc, (a, b, j, k))
                        j = k+1
                    else: j += 1
        if best[1] is None or best[0] < (4 if n else 0): break
        a, b, j, k = best[1]; left[a:b+1, j:k+1] = False
        x0, x1, y0, y1 = u[j], u[k+1], v[a], v[b+1]; mx, my = (x0+x1)/2, (y0+y1)/2; out.append((mx*c-my*s, mx*s+my*c, x1-x0, y1-y0))
    return (th, out) if out else None
cnt = collections.Counter(); byedge = collections.defaultdict(list)
for n, (i, g, x, z, ar) in enumerate(polys):
    id_, h, nf, mh, kl, st, hp, nm, _ = R[i]; c = C[n]
    if (mh or 0) > 3 or c == 3 and kl != 'houseboat' and ar < 400 and st is None and h is None: skip['raised'] += 1; continue
    h = float(h) if h else (nf*3.4 if nf else 0); s = shapely.minimum_rotated_rectangle(g); q = np.array(s.exterior.coords); w1, w2 = sorted((np.hypot(*(q[1]-q[0])), np.hypot(*(q[2]-q[1])))); fill = ar/max(1, s.area)
    k = None; np_ = npoi.get(i, 0)
    if kl in ('roof', 'carport', 'shelter', 'canopy'): k = 'roof'
    elif kl in ('garage', 'garages', 'shed') or ar < 46 and kl not in ('houseboat', 'kiosk'): k = 'garage'
    elif kl == 'houseboat' or c == 3: k = 'houseboat' if ar < 400 else 'warehouse'
    elif i in hotel: k = 'hotel'
    elif kl in ('church', 'cathedral', 'chapel', 'temple', 'mosque', 'synagogue') or st == 'religious': k = 'church'
    elif st in ('education', 'medical', 'civic') and ar > 250: k = 'civic'
    elif st == 'industrial' or c in (5, 9, 10) and np_ == 0 and ar > 140: k = 'warehouse' if h < 16 else 'office'
    elif c in (0, 1, 2, 7) and ar < 420 and kl not in ('apartments', 'retail', 'commercial') and np_ == 0: k = 'house'
    elif c == 12 and ar < 330 and kl != 'apartments' and np_ == 0: k = 'townhouse' if (h > 8.4 and w1 < 11 and fill > .8 and rng.random() < .65) or kl in ('terrace', 'semidetached_house') else 'house'
    elif c == 11:
        if h > 62: k = 'skyscraper' if ar > 1300 or rng.random() < .4 else 'tower'
        elif h > 26: k = rng.choice(['tower', 'office', 'midapt'], p=[.35, .4, .25]) if kl != 'apartments' else 'tower'
        elif kl == 'apartments': k = 'midapt'
        elif h > 11: k = rng.choice(['brick', 'office', 'midapt'], p=[.45, .3, .25])
        else: k = 'retail' if ar > 60 else 'garage'
    elif c == 4:
        if h > 30: k = 'tower'
        elif kl == 'apartments' or h > 10.5 and ar > 260: k = 'midapt' if np_ or h > 12.5 else 'lowapt'
        elif ar < 230 and np_ == 0 and kl != 'retail': k = 'house'
        else: k = 'retail'
    else:
        if h > 28: k = 'tower'
        elif np_ or kl in ('retail', 'commercial'): k = 'retail' if h < 9 else 'midapt'
        elif c in (0, 1, 2, 7, 8) and ar < 520: k = 'house'
        else: k = 'lowapt' if h < 12 else 'midapt'
    if not h: h = dict(house=6.2, garage=3, townhouse=9.6, lowapt=9.3, midapt=15.5, retail=5.4, warehouse=8, office=14, brick=13, church=10, civic=9, roof=4.2, houseboat=6).get(k, 12)*rng.uniform(.88, 1.14)
    lo, hi = dict(house=(4.6, 10.5), garage=(2.6, 4.2), townhouse=(8, 12.5), roof=(3.2, 7), houseboat=(4, 8), retail=(4.2, 14), lowapt=(6, 14)).get(k, (4.5, 300)); h = float(np.clip(h, lo, hi))
    rc = None
    if k in ('house', 'garage', 'houseboat', 'church'):
        rc = rects(g)
        if rc is None: 
            u = q[1]-q[0]; rc = (math.atan2(u[1], u[0]), [(*np.array(s.centroid.coords[0]), np.hypot(*u), np.hypot(*(q[2]-q[1])))])
    P = np.array(shapely.geometry.polygon.orient(g, 1.0).exterior.coords)[:-1]
    if len(P) > 60: P = np.array(shapely.simplify(g, 1.2).exterior.coords)[:-1]
    b = dict(k=A[k], h=h, x=x, z=z, ar=ar, P=P, rc=rc, poi=min(np_, 7), cls=int(c), nf=nf or 0, parts=bool(hp), id=id_, name=nm, ed=-1, num=0, wall=0)
    if n in near:
        ei_, d = near[n]; e = MAIN[ei_]; b['ed'] = idx[ei_]; L = ln[ei_]; pr = L.project(shapely.Point(x, z)); p = np.array(L.interpolate(pr).coords[0])
        j = min(len(e['P'])-2, max(0, np.searchsorted(e['s'], pr)-1)); u = e['P'][j+1]-e['P'][j]; u /= np.hypot(*u); out_ = p-np.array([x, z]); right = (-u[1]*(x-p[0])+u[0]*(z-p[1])) > 0
        b['s'] = pr; b['right'] = bool(right); toward = np.array([u[1], -u[0]]) if right else np.array([-u[1], u[0]]); b['to'] = toward
        d_ = np.roll(P, -1, axis=0)-P; Lw = np.hypot(*d_.T); nrm = np.c_[d_[:, 1], -d_[:, 0]]/np.maximum(Lw, 1e-6)[:, None]; mid = P+d_/2
        near_ = -((mid-p)@-toward); sc = np.minimum(Lw, 14)*np.maximum(0, nrm@toward-.35)+.9*near_; b['wall'] = int(sc.argmax())
        if k != 'garage': byedge[b['ed']].append(b)
    out.append(b); cnt[k] += 1
tick(cnt.most_common(), dict(skip))
# --- house numbers: true hundred-block, invented digits, parity by side, monotonic along the street
AV = lambda n: any(w in n for w in ('Avenue', 'Way', 'Place', 'Drive', 'Boulevard'))
for ei_, L in byedge.items():
    e = E[ei_]; P = e['P']; u = P[-1]-P[0]; L.sort(key=lambda b: b['s']); nm = names[e['name']]; mid = P[len(P)//2]
    vert = abs(u[1]) > abs(u[0]); blk = e['blk']
    if not blk: blk = 100*max(1, int(abs(mid[1]+(-0))//105) if vert else int(abs(mid[0]-300)//105))
    north = mid[1] < 0; inc = (u[1] < 0) == north if vert else (u[0] > 0) == (mid[0] > -300)       # numbers grow away from the centre
    for side in (True, False):
        S = [b for b in L if b['right'] == side]; m = len(S)
        for r, b in enumerate(S):
            f = (r+.5)/m; f = f if inc else 1-f; par = 1 if side == inc else 0
            b['num'] = int(blk+2*round((4+f*88)/2)+par)
        seen = set()
        for b in S:
            while b['num'] in seen: b['num'] += 2
            seen.add(b['num'])
pickle.dump(out, open(RAW+'/bld.pkl', 'wb')); tick('done', len(out), 'no street', sum(b['ed'] < 0 for b in out), 'pts', sum(len(b['P']) for b in out))
