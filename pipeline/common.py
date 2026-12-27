"""Shared helpers: coordinate system, raw-table loading, geometry parsing.

World frame: metres, 1:1 with reality.  Origin = NY State Plane Long Island
(EPSG:2263) E 1 000 000 ft, N 180 000 ft, which lands in Crown Heights.
+x = east, +y = north (the renderer uses x east, y up, z = -north).
Heights are metres above NAVD88.
"""
import csv, gzip, io, sys, re
from pathlib import Path
import numpy as np, pyproj, shapely
csv.field_size_limit(1 << 30)
ROOT = Path(__file__).resolve().parent.parent
RAW, WORK, OUT = ROOT/'data'/'raw', ROOT/'data'/'work', ROOT/'web'/'data'
TILES = WORK/'tiles'          # loose region files; bundle.py packs them into web/data
WORK.mkdir(parents=True, exist_ok=True)
FT = 1200/3937                      # US survey foot
E0, N0 = 1_000_000.0, 180_000.0
TILE = 256.0
_ll2sp = pyproj.Transformer.from_crs(4326, 2263, always_xy=True)
_sp2ll = pyproj.Transformer.from_crs(2263, 4326, always_xy=True)
def ll2xy(lon, lat):
    e, n = _ll2sp.transform(np.asarray(lon, float), np.asarray(lat, float))
    return (np.asarray(e)-E0)*FT, (np.asarray(n)-N0)*FT
def xy2ll(x, y):
    return _sp2ll.transform(np.asarray(x)/FT+E0, np.asarray(y)/FT+N0)
def proj(g):
    """lon/lat shapely array -> local metres"""
    g = np.asarray(g, dtype=object); c = shapely.get_coordinates(g)
    x, y = ll2xy(c[:,0], c[:,1]); return shapely.set_coordinates(g.copy(), np.c_[x, y])
def load(name, cols=None):
    """raw paged csv -> dict of column -> list[str]"""
    out = None
    for p in sorted((RAW/name).glob('*.csv.gz')):
        with gzip.open(p, 'rt', newline='') as f:
            r = csv.reader(f); h = next(r)
            if out is None: out = {k: [] for k in h if cols is None or k in cols}
            ix = [(out[k], h.index(k)) for k in out]
            for row in r:
                for l, i in ix: l.append(row[i])
    return out
def geoms(name, cols=None, geom='the_geom'):
    d = load(name, None if cols is None else set(cols)|{geom}); g = shapely.from_wkt(np.array([s or 'POLYGON EMPTY' for s in d.pop(geom)], dtype=object))
    return proj(g), d
def num(a, default=np.nan):
    o = np.empty(len(a)); 
    for i, s in enumerate(a):
        try: o[i] = float(s)
        except ValueError: o[i] = default
    return o
