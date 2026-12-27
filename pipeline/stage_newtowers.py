"""Stage 1c: towers finished after the PLATEAU survey.
usage: stage_newtowers.py WORK     Writes WORK/b/X_Y/newer.pkl (buildings to add) and drop.json (indices replaced, per source file).
Rule: OpenStreetMap records a building of 60 m or more, and the survey shows less than half of that at the same point."""
import sys, os, glob, json, math, pickle, collections
import numpy as np, shapely, duckdb
from pyproj import Transformer
sys.path.insert(0, os.path.dirname(__file__)); from grid import *
from stage_overture import CL
import stage_buildings as sb
WORK = sys.argv[1]; T = Transformer.from_crs(4326, 6677, always_xy=True)
R = duckdb.connect().execute(f"select wkb, height, num_floors, class, name from '{WORK}/overture.parquet' where src='OpenStreetMap' and height>=60").fetchall(); J = collections.defaultdict(list)
for w, h, fl, cl, nm in R:
    g = shapely.from_wkb(bytes(w)); g = g if g.geom_type == 'Polygon' else max(g.geoms, key=lambda q: q.area); g = shapely.transform(g, lambda c: np.stack(T.transform(c[:, 0], c[:, 1]), 1)); p = g.representative_point(); c = g.minimum_rotated_rectangle.centroid
    if TX0 * 1000 <= c.x < TX1 * 1000 and TY0 * 1000 <= c.y < TY1 * 1000: J[(math.floor(c.x / 1000), math.floor(c.y / 1000))].append((g, p, h, fl, cl, nm))
for f in glob.glob(f'{WORK}/b/*/newer.pkl') + glob.glob(f'{WORK}/b/*/drop.json'): os.remove(f)
tiles, added = [], 0
for (tx, ty), L in sorted(J.items()):
    near = {}
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for f in glob.glob(f'{WORK}/b/{tx + a}_{ty + b}/*.pkl'): near[f] = pickle.load(open(f, 'rb'))
    if not near: continue
    keys = [(f, i) for f, B in near.items() for i in range(len(B))]; P = np.array([shapely.Polygon(near[f][i]['ring']) for f, i in keys], object); H = np.array([near[f][i]['h'] for f, i in keys]); tree = shapely.STRtree(P); drop = collections.defaultdict(list); out = []
    for g, p, h, fl, cl, nm in sorted(L, key=lambda q: -q[0].area * q[2]):
        hit = tree.query(p, predicate='within'); top = H[hit].max() if len(hit) else 0
        tall = tree.query(g, predicate='intersects'); over = max([H[k] for k in tall if shapely.area(shapely.intersection(P[k], g)) > .25 * g.area], default=0)
        if max(top, over) >= .5 * h or g.area < 200 or any(shapely.area(shapely.intersection(q, g)) > .2 * g.area for q in out and [shapely.Polygon(o['ring']) for o in out]): continue
        for k in tall:
            if shapely.area(shapely.intersection(P[k], g)) > .5 * P[k].area: drop[os.path.dirname(keys[k][0]) + '/drop.json'].append([os.path.basename(keys[k][0]), keys[k][1]])
        g = g.simplify(.25); r = np.asarray(g.exterior.coords)[:-1]; r = r[::-1] if sb.ring_area(r) < 0 else r; e = np.asarray(g.minimum_rotated_rectangle.exterior.coords)[:4]; a1, a2 = e[1] - e[0], e[2] - e[1]; l1, l2 = np.hypot(*a1), np.hypot(*a2)
        if l1 < l2: a1, l1, l2 = a2, l2, l1
        c = e.mean(0); out.append(dict(ring=r, box=(c[0], c[1], l1 / 2, l2 / 2, math.atan2(a1[1], a1[0])), h=float(h), lod1=0., z0=0., use=CL.get(cl, 412 if fl and h / fl < 3.6 else 401), cls=0, fire=0, sto=int(fl) if fl else 0, name=nm or '', area=float(g.area), addr='', roof=None, hero=None, col=(168, 168, 166)))
    if out: pickle.dump(out, open(f'{WORK}/b/{tx}_{ty}/newer.pkl', 'wb'), 4); tiles.append((tx, ty)); added += len(out); print(tx, ty, [(o['name'], o['h']) for o in out])
    for f, L2 in drop.items():
        old = json.load(open(f)) if os.path.exists(f) else []; json.dump(old + L2, open(f, 'w')); d = os.path.basename(os.path.dirname(f)).split('_'); tiles.append((int(d[0]), int(d[1])))
json.dump(sorted(set(tiles)), open(f'{WORK}/newer_tiles.json', 'w')); print('added', added, 'tiles to bake', len(set(tiles)))
