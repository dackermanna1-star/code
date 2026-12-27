"""Stage 1: PLATEAU building records -> cleaned, deduplicated buildings per 1 km tile.

usage: stage_buildings.py WORK DL [limit]
Every building keeps its surveyed roof-edge footprint, measured height, storeys,
usage, fire class and (where it exists) its surveyed LOD2 roof. Roof colour is
sampled from the GSI seamless aerial photo at the building's own position.
"""
import sys, os, json, math, pickle, collections
import numpy as np, shapely
from multiprocessing import Pool
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
import records
from pyproj import Transformer

WORK, DL = sys.argv[1], sys.argv[2]
OUT = f'{WORK}/b'
inv = Transformer.from_crs(6677, 4326, always_xy=True)
_img = collections.OrderedDict()


def photo(x, y):
    k = (x, y)
    if k not in _img:
        p = f'{DL}/photo16/{x}_{y}.jpg'
        try: _img[k] = np.asarray(Image.open(p).convert('RGB'))
        except Exception: _img[k] = None
        if len(_img) > 60: _img.popitem(last=False)
    return _img[k]


def sample(px, py):
    """RGB (nan where missing) of the z16 aerial mosaic at EPSG:6677 points"""
    lon, lat = inv.transform(px, py)
    n = 2 ** 16 * 256
    gx = ((lon + 180) / 360 * n).astype(np.int64)
    gy = ((1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n).astype(np.int64)
    out = np.full((len(px), 3), np.nan, np.float32)
    tx, ty = gx >> 8, gy >> 8
    for k in np.unique(tx * 100000 + ty):
        a, b = divmod(int(k), 100000); m = (tx == a) & (ty == b); im = photo(a, b)
        if im is not None: out[m] = im[gy[m] & 255, gx[m] & 255]
    return out


def ring_area(p):
    x, y = p[:, 0], p[:, 1]
    return (np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1))) / 2


def keyhole(ext, holes):
    """merge holes into the outer ring so every footprint is a single ring"""
    ring = ext
    for h in holes:
        d = ((ring[:, None, :] - h[None, :, :]) ** 2).sum(-1)
        i, j = np.unravel_index(np.argmin(d), d.shape)
        ring = np.concatenate([ring[:i + 1], h[j:], h[:j + 1], ring[i:]])
    return ring


def simp(p, tol):
    """drop near-collinear vertices of a 3D ring"""
    keep = np.ones(len(p), bool)
    for _ in range(3):
        q = p[keep]
        if len(q) <= 4: break
        a, b, c = np.roll(q, 1, 0), q, np.roll(q, -1, 0)
        ac = c - a; L = np.linalg.norm(ac, axis=1) + 1e-9
        d = np.linalg.norm(np.cross(ac, b - a), axis=1) / L
        rm = d < tol; rm[1:] &= ~rm[:-1]
        if rm[0] and rm[-1]: rm[-1] = False
        if not rm.any() or (~rm).sum() < 3: break
        idx = np.flatnonzero(keep); keep[idx[rm]] = False
    return p[keep]


def normal(p):
    n = np.zeros(3); q = np.roll(p, -1, 0)
    n[0] = ((p[:, 1] - q[:, 1]) * (p[:, 2] + q[:, 2])).sum()
    n[1] = ((p[:, 2] - q[:, 2]) * (p[:, 0] + q[:, 0])).sum()
    n[2] = ((p[:, 0] - q[:, 0]) * (p[:, 1] + q[:, 1])).sum()
    return n / 2  # length = area


def work(args):
    code, files = args
    seen, B = set(), []
    for f in files:
        for b in records.bldg(f'{WORK}/raw/{f}'):
            r = b.rings[0]
            k = (round(r[:, 0].mean() * 2), round(r[:, 1].mean() * 2))
            if k in seen: continue
            seen.add(k); B.append(b)
    if not B: return collections.Counter()
    st = collections.Counter(files=1)
    n = [len(b.rings[0]) for b in B]
    xy = np.concatenate([b.rings[0][:, :2] for b in B])
    g = shapely.polygons(shapely.linearrings(xy, indices=np.repeat(np.arange(len(B)), n)))
    bad = ~shapely.is_valid(g)
    if bad.any(): g[bad] = shapely.buffer(g[bad], 0)
    g = shapely.simplify(g, 0.12, preserve_topology=True)
    env = shapely.oriented_envelope(g); area = shapely.area(g); cen = shapely.centroid(g)
    cx, cy = shapely.get_x(cen), shapely.get_y(cen)
    # roof colour: median over an inner 5x5 grid of the oriented box, kept if inside
    recs, SP, SI = [], [], []
    for i, b in enumerate(B):
        if area[i] < 3 or g[i].is_empty: st['tiny'] += 1; continue
        p = g[i]
        if p.geom_type != 'Polygon': p = max(p.geoms, key=lambda q: q.area)
        ext = np.asarray(p.exterior.coords)[:-1]
        if ring_area(ext) < 0: ext = ext[::-1]
        holes = []
        if len(b.rings) > 1:
            for h in b.rings[1:]:
                h = h[:, :2]
                if abs(ring_area(h)) > 6: holes.append(h if ring_area(h) < 0 else h[::-1])
            if holes: ext = keyhole(ext, holes)
        eb = np.asarray(env[i].exterior.coords)[:4] if env[i].geom_type == 'Polygon' else ext[:4]
        if len(eb) < 4: st['degenerate'] += 1; continue
        e1, e2 = eb[1] - eb[0], eb[2] - eb[1]; l1, l2 = np.hypot(*e1), np.hypot(*e2)
        if l1 < l2: e1, l1, l2 = e2, l2, l1
        ang = math.atan2(e1[1], e1[0]); c0 = eb.mean(0)
        h = b.mh if b.mh > 0.5 else (b.z1 - b.z0 if b.z1 - b.z0 > 0.5 else (b.storeys * 3.1 if 0 < b.storeys < 80 else 3.5))
        lod1 = b.z1 - b.z0
        sto = b.storeys if 0 < b.storeys < 100 else 0
        rec = dict(ring=ext, box=(c0[0], c0[1], l1 / 2, l2 / 2, ang), h=float(h), lod1=float(lod1), z0=float(b.z0), use=b.usage,
                   cls=b.cls, fire=b.fire, sto=sto, name=b.name, area=float(area[i]), addr=b.addr, roof=None, hero=None)
        # --- surveyed LOD2 roof ---
        if b.polys:
            R = []; tallest = 0; slant = 0.
            for k, rr in b.polys:
                q = rr[0]
                if len(q) < 3: continue
                nn = normal(q); A = np.linalg.norm(nn)
                if k == 'R' and abs(nn[2]) > 1.2: R.append((simp(q, 0.15), [w for w in rr[1:] if abs(ring_area(w[:, :2])) > 4])); tallest = max(tallest, q[:, 2].max())
                elif k == 'W' and A > 15 and abs(nn[2]) / A > 0.08: slant += A
            if R:
                base = b.z0 if b.z0 > -50 and lod1 > 0 else min(q[:, 2].min() for _, rr in b.polys for q in rr[:1])
                hero = h > 25 and (slant > 120) or (h > 75)
                if hero:
                    H = []
                    for k, rr in b.polys:
                        q = rr[0]
                        if k == 'G' or len(q) < 3: continue
                        A = np.linalg.norm(normal(q))
                        if A < (2.0 if k != 'I' else 6.0): continue
                        q = simp(q, 0.2)
                        if len(rr) > 1:  # keep wall/roof openings as keyholes
                            for w in rr[1:]:
                                if np.linalg.norm(normal(w)) > 6:
                                    d = ((q[:, None, :] - w[None, :, :]) ** 2).sum(-1); a, c = np.unravel_index(np.argmin(d), d.shape)
                                    q = np.concatenate([q[:a + 1], w[c:], w[:c + 1], q[a:]])
                        H.append((k, q - [0, 0, base]))
                    if len(H) < 6000: rec['hero'] = H
                    st['hero'] += 1; st['heropolys'] += len(H)
                else:
                    rec['roof'] = [(np.vstack([q]) if not w else np.concatenate([q] + []), 0) for q, w in R]
                    rec['roof'] = [q - [0, 0, base] for q, _ in rec['roof']]
                    st['lod2'] += 1; st['lod2polys'] += len(R)
                rec['h'] = max(rec['h'], float(tallest - base)) if tallest - base < 700 else rec['h']
        c, s = math.cos(ang), math.sin(ang); u = np.linspace(-.6, .6, 5)
        U, V = np.meshgrid(u * l1 / 2, u * l2 / 2)
        SP.append(np.c_[c0[0] + (U * c - V * s).ravel(), c0[1] + (U * s + V * c).ravel()]); recs.append(rec)
        st['n'] += 1; st['verts'] += len(ext); st['hole'] += bool(holes)
    if recs:
        P = np.concatenate(SP); col = sample(P[:, 0], P[:, 1]).reshape(len(recs), 25, 3)
        with np.errstate(all='ignore'):
            import warnings; warnings.simplefilter('ignore'); med = np.nanmedian(col, 1)
        tiles = collections.defaultdict(list)
        for r, m in zip(recs, med):
            r['col'] = None if np.isnan(m[0]) else tuple(int(v) for v in m); st['nocol'] += r['col'] is None
            tiles[(math.floor(r['box'][0] / 1000), math.floor(r['box'][1] / 1000))].append(r)
        for (tx, ty), L in tiles.items():
            d = f'{OUT}/{tx}_{ty}'; os.makedirs(d, exist_ok=True)
            pickle.dump(L, open(f'{d}/{code}.pkl', 'wb'), 4)
    return st


if __name__ == '__main__':
    by = collections.defaultdict(list)
    for f in os.listdir(f'{WORK}/raw'):
        if f.startswith('bldg_') and f.endswith('.bin'):
            _, ward, code = f.split('_')[:3]; by[code].append((os.path.getsize(f'{WORK}/raw/{f}'), f))
    jobs = []
    for c, v in by.items():
        u = {s: f for s, f in v}; jobs.append((c, [f for _, f in sorted(u.items(), reverse=True)]))
    jobs.sort(key=lambda j: -os.path.getsize(f'{WORK}/raw/{j[1][0]}'))
    if len(sys.argv) > 3: jobs = [j for j in jobs if j[0].startswith(sys.argv[3])]
    tot = collections.Counter()
    with Pool(4) as P:
        for i, s in enumerate(P.imap_unordered(work, jobs)):
            tot += s
            if i % 200 == 0: print(i, len(jobs), dict(tot), flush=True)
    print('done', dict(tot)); json.dump(dict(tot), open(f'{WORK}/buildings_stats.json', 'w'))
