"""References for verify.mjs: OpenStreetMap buildings that carry a height tag of 60 m or more.
usage: stage_refs.py WORK OUT.json     [[name, E, N, height], ...]   E, N = a point inside the outline"""
import sys, json, duckdb, numpy as np, shapely
from pyproj import Transformer
WORK, OUT = sys.argv[1:3]
R = duckdb.connect().execute(f"select name, height, wkb from '{WORK}/overture.parquet' where src='OpenStreetMap' and height>=60").fetchall()
T = Transformer.from_crs(4326, 6677, always_xy=True); o = []
for n, h, w in R:
    p = shapely.from_wkb(bytes(w)).representative_point(); e, N = T.transform(p.x, p.y)
    if -82000 < e < 14000 and -58000 < N < -10000: o.append([n or '', round(e, 1), round(N, 1), h])
json.dump(o, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':')); print(len(o), 'reference heights')
