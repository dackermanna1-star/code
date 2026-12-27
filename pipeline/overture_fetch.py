"""Building footprints from Overture Maps for the area of the grid. usage: overture_fetch.py WORK [RELEASE]"""
import sys, re, urllib.request, duckdb
WORK = sys.argv[1]; REL = sys.argv[2] if len(sys.argv) > 2 else '2026-12-16.0'; B = 'https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/'; P = f'release/{REL}/theme=buildings/type=building/'
x = urllib.request.urlopen(B + '?list-type=2&prefix=' + P.replace('=', '%3D').replace('/', '%2F')).read().decode(); U = [B + k.replace('=', '%3D') for k in re.findall(r'<Key>([^<]+)</Key>', x) if k.endswith('.parquet')]
c = duckdb.connect(); c.execute(f"SET home_directory='{WORK}'; INSTALL httpfs; LOAD httpfs; INSTALL spatial; LOAD spatial")
c.execute(f"COPY (SELECT id, height, num_floors, subtype, class, names.primary AS name, sources[1].dataset AS src, ST_AsWKB(geometry) AS wkb FROM read_parquet({U}) WHERE bbox.xmin>138.93 AND bbox.xmax<140.0 AND bbox.ymin>35.47 AND bbox.ymax<35.92) TO '{WORK}/overture.parquet' (FORMAT parquet)")
print(c.execute(f"select src, count(*) from '{WORK}/overture.parquet' group by 1").fetchall())
