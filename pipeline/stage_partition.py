"""Stage 5: distribute road polygons, areas, lines, points, shops and address blocks to 1 km tiles.

usage: stage_partition.py WORK ISJ_CSV
"""
import sys, os, json, math, pickle, collections, csv, io
import numpy as np, shapely
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(__file__))
import records
from grid import *
WORK, ISJ = sys.argv[1], sys.argv[2]
MARGIN = 40


def tiles_of(x0, y0, x1, y1, m=MARGIN):
    for tx in range(max(TX0, math.floor((x0 - m) / 1000)), min(TX1 - 1, math.floor((x1 + m) / 1000)) + 1):
        for ty in range(max(TY0, math.floor((y0 - m) / 1000)), min(TY1 - 1, math.floor((y1 + m) / 1000)) + 1): yield tx, ty


def dump(theme, tag, T):
    for (tx, ty), v in T.items():
        d = f'{WORK}/{theme}/{tx}_{ty}'; os.makedirs(d, exist_ok=True); pickle.dump(v, open(f'{d}/{tag}.pkl', 'wb'), 4)


def tran(f):
    T = collections.defaultdict(list); code = f.split('_')[2]; n = 0
    for fn, name, S in records.surf(f'{WORK}/raw/{f}'):
        if fn in (1, 5): continue  # expressways are rebuilt as elevated decks
        for s in S:
            if s.lod not in (1, 2): continue
            r = [q[:, :2] for q in s.rings if len(q) >= 3]
            if not r: continue
            a, b = r[0].min(0), r[0].max(0); n += 1
            for t in tiles_of(*a, *b): T[t].append((s.lod, s.kind, s.fn, r))
    dump('tran', code, T); return n


GREEN = {('leisure', 'park'): 1, ('leisure', 'garden'): 10, ('landuse', 'grass'): 1, ('landuse', 'village_green'): 1, ('landuse', 'recreation_ground'): 1, ('landuse', 'meadow'): 1, ('natural', 'grassland'): 1,
         ('landuse', 'forest'): 2, ('natural', 'wood'): 2, ('landuse', 'cemetery'): 3, ('amenity', 'grave_yard'): 3, ('landuse', 'farmland'): 4, ('landuse', 'orchard'): 4, ('landuse', 'allotments'): 4, ('landuse', 'plant_nursery'): 4,
         ('leisure', 'pitch'): 5, ('leisure', 'playground'): 5, ('amenity', 'school'): 5, ('amenity', 'parking'): 6, ('leisure', 'golf_course'): 8, ('natural', 'sand'): 9, ('natural', 'beach'): 9, ('landuse', 'religious'): 10,
         ('landuse', 'railway'): 11, ('landuse', 'construction'): 12, ('landuse', 'brownfield'): 12, ('natural', 'scrub'): 13, ('natural', 'wetland'): 13, ('leisure', 'track'): 14, ('leisure', 'stadium'): 14, ('landuse', 'flowerbed'): 1,
         ('aeroway', 'runway'): 15, ('aeroway', 'taxiway'): 15, ('aeroway', 'apron'): 15, ('aeroway', 'aerodrome'): 1, ('leisure', 'swimming_pool'): 16, ('tourism', 'zoo'): 1, ('man_made', 'pier'): 17}


def areas(_):
    G = collections.defaultdict(list); Wt = collections.defaultdict(list); Pf = collections.defaultdict(list); sea = []
    for oid, p, t, sh, parts in pickle.load(open(f'{WORK}/osm_areas.pkl', 'rb')):
        if p.get('location') == 'underground' or p.get('tunnel') not in (None, 'no'): continue
        k = None
        if p.get('natural') == 'water' or p.get('waterway') in ('riverbank', 'dock'): k = 100
        else:
            for a in ('leisure', 'natural', 'amenity', 'aeroway', 'tourism', 'man_made', 'landuse'):
                if (a, p.get(a)) in GREEN: k = GREEN[(a, p[a])]; break
        if k is None: continue
        if k == 6 and p.get('parking') in ('underground', 'multi-storey', 'rooftop'): continue
        i = 0
        for n in sh:
            r = parts[i:i + n]; i += n; a, b = r[0].min(0), r[0].max(0)
            for q in tiles_of(*a, *b, 2): (Wt if k == 100 else G)[q].append((k, r, p.get('name', ''), p.get('sport', '')))
    L = pickle.load(open(f'{WORK}/osm_lines.pkl', 'rb')); coast = [x[4][0] for x in L if x[1].get('natural') == 'coastline']
    # Tokyo Bay: polygonise the coastline; OSM keeps water on the right of its direction
    B = shapely.box(TX0 * 1000, TY0 * 1000, TX1 * 1000, TY1 * 1000); cl = [shapely.LineString(c) for c in coast]
    U = shapely.unary_union([c.intersection(B) for c in cl] + [B.exterior]); faces = list(shapely.ops.polygonize(U)) if hasattr(shapely, 'ops') else list(shapely.get_parts(shapely.polygonize(list(U.geoms))))
    right = []
    for c in coast:
        for i in range(0, len(c) - 1, max(1, len(c) // 12)):
            d = c[i + 1] - c[i]; l = np.hypot(*d)
            if l > .5: m = (c[i] + c[i + 1]) / 2; right.append((m[0] + d[1] / l * .2, m[1] - d[0] / l * .2))
    R = shapely.STRtree(shapely.points(right)); left = 0
    for f in faces:
        shapely.prepare(f)
        if len(R.query(f, predicate='contains')):
            for tx, ty in tiles_of(*f.bounds, 0):
                q = f.intersection(shapely.box(tx * 1000 - 3, ty * 1000 - 3, tx * 1000 + 1003, ty * 1000 + 1003))
                for g in getattr(q, 'geoms', [q]):
                    if g.geom_type == 'Polygon' and g.area > 1: Wt[(tx, ty)].append((101, [np.asarray(g.exterior.coords)[:-1]] + [np.asarray(h.coords)[:-1] for h in g.interiors], '', '')); left += g.area
    dump('green', 'a', G); dump('water', 'a', Wt); return 'areas ok; sea km2 %.0f' % (left / 1e6)


def lines(_):
    T = collections.defaultdict(list); n = 0
    K = {'wall': 1, 'retaining_wall': 1, 'city_wall': 1, 'fence': 2, 'guard_rail': 3, 'hedge': 4, 'handrail': 2, 'cable_barrier': 3, 'jersey_barrier': 1, 'kerb': 0}
    for oid, p, t, sh, parts in pickle.load(open(f'{WORK}/osm_lines.pkl', 'rb')):
        k = K.get(p.get('barrier'), 0) or (10 if p.get('natural') == 'tree_row' else 11 if p.get('power') == 'line' else 0)
        if not k: continue
        for q in parts:
            m = np.floor((q[1:] + q[:-1]) / 2000).astype(int)
            for i in range(len(q) - 1): T[tuple(m[i])].append((k, q[i], q[i + 1], num(p.get('height')))); n += 1
    dump('lines', 'a', T); return f'line segments {n}'


def num(s):
    try: return float(str(s).split()[0].replace('m', ''))
    except Exception: return 0.


def pts(_):
    T = collections.defaultdict(list); n = 0
    for oid, p, t, sh, parts in pickle.load(open(f'{WORK}/osm_pts.pkl', 'rb')) + pickle.load(open(f'{WORK}/osm_poiareas.pkl', 'rb')):
        q = parts[0]
        if t == 'A':
            if not ('name' in p or p.get('amenity') in ('fuel', 'police', 'post_office', 'toilets', 'bicycle_parking')) or 'boundary' in p: continue
            if p.get('amenity') in ('parking',) and 'name' not in p: continue
        x, y = q.mean(0) if t == 'A' else q[0]
        T[(math.floor(x / 1000), math.floor(y / 1000))].append((t, x, y, p)); n += 1
    dump('pts', 'osm', T)
    F = collections.defaultdict(list); sel = json.load(open(f'{WORK}/sel.json')); m = 0
    for ty in ('frn', 'veg'):
        for f in sel[ty]:
            for r in records.frn(f'{WORK}/raw/{f}'): F[(math.floor(r.bx / 1000), math.floor(r.by / 1000))].append((ty,) + tuple(r)); m += 1
    dump('pts', 'plateau', F)
    A = collections.defaultdict(list); k = 0
    for r in csv.reader(io.open(ISJ, encoding='cp932')):
        if r[0] != '東京都' or r[12] == '1' or r[10] != '1': continue
        y, x = float(r[6]), float(r[7]); A[(math.floor(x / 1000), math.floor(y / 1000))].append((x, y, r[1], r[2], r[4])); k += 1
    dump('pts', 'addr', A); return f'osm points {n}, PLATEAU objects {m}, address blocks {k}'


def go(j): return j[0], globals()[j[0]](j[1])


if __name__ == '__main__':
    import shapely.ops
    sel = json.load(open(f'{WORK}/sel.json')); jobs = [('areas', 0), ('pts', 0), ('lines', 0)] + [('tran', f) for f in sorted(sel['tran'], key=lambda f: -os.path.getsize(f'{WORK}/raw/{f}'))]
    n = 0
    with Pool(4) as p:
        for k, r in p.imap_unordered(go, jobs):
            if k == 'tran': n += r
            else: print(k, r, flush=True)
    print('road polygons', n)
