"""Stage 3: OpenStreetMap themes -> projected arrays (roads, rail, areas, lines, points).

usage: stage_osm.py WORK   (expects WORK/osm/*.jsonl from osmium export)
"""
import sys, json, pickle, numpy as np
from multiprocessing import Pool
from pyproj import Transformer
WORK = sys.argv[1]
T = Transformer.from_crs(4326, 6677, always_xy=True)
KEEP = {
    'roads': 'highway name name:en ref lanes lanes:forward lanes:backward oneway bridge tunnel layer width sidewalk maxspeed surface access service junction covered area footway level indoor motorroad embankment cutting turn:lanes busway lit'.split(),
    'rail': 'railway name name:en ref operator bridge tunnel layer service usage gauge electrified colour public_transport train subway level covered embankment cutting tracks'.split(),
    'areas': 'natural landuse leisure amenity aeroway man_made water waterway name name:en place tourism sport surface intermittent building layer level tunnel location covered parking leaf_type religion bridge'.split(),
    'lines': 'barrier natural waterway power name material height layer tunnel man_made aeroway width leaf_type'.split(),
    'pts': None, 'poiareas': None}
DROP = ('addr:', 'source', 'note', 'KSJ2', 'ref:', 'contact:', 'payment:', 'opening', 'website', 'phone', 'wikidata', 'wikipedia', 'operator:', 'check_date', 'description', 'brand:', 'survey', 'yh:', 'gnis', 'image', 'fixme', 'created', 'ISJ', 'fuel:', 'currency:')


def chunk(a):
    name, lo, hi = a; keep = KEEP[name]; out = []
    with open(f'{WORK}/osm/{name}.jsonl', 'rb') as f:
        f.seek(lo)
        if lo: f.readline()
        while f.tell() <= hi:
            l = f.readline()
            if not l: break
            d = json.loads(l.lstrip(b'\x1e')); p = d['properties']; g = d['geometry']
            p = {k: v for k, v in p.items() if k in keep} if keep else {k: v for k, v in p.items() if not k.startswith(DROP)}
            t = g['type']; c = g['coordinates']
            if t == 'Point': parts = [[c]]
            elif t == 'LineString': parts = [c]
            elif t == 'Polygon': parts = c; t = 'MP'
            elif t == 'MultiPolygon': parts = [r for q in c for r in q]
            else: continue
            shape = [len(q) for q in c] if t == 'MultiPolygon' else ([len(c)] if t == 'MP' else 0)
            out.append((d.get('id'), p, 'P' if t == 'Point' else 'L' if t == 'LineString' else 'A', shape, [len(r) for r in parts], np.array([v[:2] for r in parts for v in r])))
    if out:
        a = np.concatenate([o[5] for o in out]); x, y = T.transform(a[:, 0], a[:, 1]); a = np.c_[x, y]
        i = 0
        for k, o in enumerate(out):
            n = len(o[5]); parts = np.split(a[i:i + n], np.cumsum(o[4])[:-1]); i += n; out[k] = (o[0], o[1], o[2], o[3], parts)
    return name, lo, out


if __name__ == '__main__':
    import os
    jobs = []
    for n in KEEP:
        s = os.path.getsize(f'{WORK}/osm/{n}.jsonl'); c = 24_000_000
        jobs += [(n, lo, min(s, lo + c) - (0 if lo + c >= s else 0)) for lo in range(0, s, c)]
    # [lo,hi] windows: a line belongs to the window in which it starts
    res = {n: [] for n in KEEP}
    with Pool(4) as p:
        for n, lo, o in p.imap_unordered(chunk, jobs): res[n].append((lo, o))
    for n, v in res.items():
        L = [x for _, o in sorted(v, key=lambda t: t[0]) for x in o]
        seen, U = set(), []
        for x in L:
            if x[0] in seen: continue
            seen.add(x[0]); U.append(x)
        pickle.dump(U, open(f'{WORK}/osm_{n}.pkl', 'wb'), 4); print(n, len(U), flush=True)
