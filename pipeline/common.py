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
    g = proj(g)
    # The portal exports building footprints through another datum step than the planimetric layers and the 3D model: measured
    # over 290,768 buildings the footprints land 0.915 m north and 0.121 m west of the surveyed roofs, which agree with the curbs.
    if name == 'buildings': g = shapely.set_coordinates(g, shapely.get_coordinates(g)+[.1213, -.9154])
    return g, d
def num(a, default=np.nan):
    o = np.empty(len(a)); 
    for i, s in enumerate(a):
        try: o[i] = float(s)
        except ValueError: o[i] = default
    return o

_LOW={'and','of','the','at','on','in','for','by','to','de','la','el','del','y','n'}; _UP={'nyc','usa','ps','is','ms','jhs','ymca','ywca','atm','bbq','llc','ii','iii','iv','nypd','fdny','ups','gnc','kfc','ihop','cvs','bmw','tv','pc','hq','us','ny','bk','dj','jp','abc','cb2','h&m','nycha','hra','dsny','mta','j&r','a&a','b&h','m&m','n&n','k&d','s&s','c&c'}
def title(s):
    """'MCDONALD'S  OF BROOKLYN' -> "McDonald's of Brooklyn" (str.title() capitalises after an apostrophe)"""
    if s!=s.upper() and s!=s.lower() and "'S" not in s: return s
    def w(m):
        t=m[0]; l=t.lower()
        if l in _UP or (len(l)<=3 and '&' in l): return t.upper()
        if m.start() and l in _LOW: return l
        if re.match(r"^mc[a-z]{3,}",l): return 'Mc'+l[2].upper()+l[3:]
        if re.match(r"^o'[a-z]{3,}",l): return "O'"+l[2].upper()+l[3:]
        return l[:1].upper()+l[1:]
    return re.sub(r"[^\s/(\-]+",w,s)
