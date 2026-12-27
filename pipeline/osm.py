#!/usr/bin/env python3
"""Stage 1d - pull the layers we need out of the OpenStreetMap extract (ODbL)."""
import osmium, pickle, time, sys
from common import *
W,S,E,N = -74.06,40.53,-73.775,40.822
KEEP_NODE = ('shop','amenity','highway','railway','craft','office','tourism','leisure','man_made','natural','historic','attraction','emergency','barrier','public_transport','healthcare','club')
KEEP_WAY = ('railway','bridge','man_made','leisure','natural','waterway','attraction','aeroway','barrier','amenity','highway','landuse','roller_coaster','tourism','historic','public_transport','power','shop')
class H(osmium.SimpleHandler):
    def __init__(s): super().__init__(); s.n=[]; s.w=[]; s.b=[]
    def node(s, n):
        if not n.tags: return
        if any(k in n.tags for k in KEEP_NODE) or 'addr:housenumber' in n.tags and 'name' in n.tags:
            o=n.location
            if W<o.lon<E and S<o.lat<N: s.n.append((o.lon,o.lat,dict(n.tags)))
    def way(s, w):
        t=w.tags; b='building' in t or 'building:part' in t
        if not b and not any(k in t for k in KEEP_WAY): return
        try: c=[(p.lon,p.lat) for p in w.nodes]
        except osmium.InvalidLocationError: return
        if not (W<c[0][0]<E and S<c[0][1]<N): return
        (s.b if b else s.w).append((w.id,c,dict(t)))
t0=time.time(); h=H(); h.apply_file(str(RAW/'osm'/'NewYork.osm.pbf'), locations=True)
pickle.dump({'nodes':h.n,'ways':h.w}, open(WORK/'osm.pkl','wb')); pickle.dump(h.b, open(WORK/'osm_bldg.pkl','wb'))
print(len(h.n),len(h.w),len(h.b),f'{time.time()-t0:.0f}s')
