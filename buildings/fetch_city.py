"""City facts for one tax block: addresses, class, year, size, height. All from NYC Open Data, no key needed.

  python fetch_city.py 3 5423 pilot_5423_city.json
"""
import json, math, sys, urllib.request, urllib.parse
from collections import defaultdict
FT = .3048006096
def q(ds, where, n=5000): return json.load(urllib.request.urlopen(f'https://data.cityofnewyork.us/resource/{ds}.json?' + urllib.parse.urlencode({'$where': where, '$limit': n}), timeout=60))
def main(boro, block, out):
    b0 = int(boro) * 10**9 + int(block) * 10**4; from pyproj import Transformer; from shapely.geometry import shape; from shapely.ops import transform
    foot = [f for f in q('5zhs-2jue', f"base_bbl between '{b0}' and '{b0 + 9999}'") if f.get('feature_code') in ('2100', '5110')]; bins = [f['bin'] for f in foot]; plu = {int(float(p['bbl'])): p for p in q('64uk-42ks', f"borocode='{boro}' and block='{block}'")}
    adr = defaultdict(list)
    for a in q('uf93-f8nk', 'bin in(' + ','.join(f"'{b}'" for b in bins) + ')'): adr[a['bin']].append((int(''.join(c for c in a['house_number'] if c.isdigit()) or 0), a['full_street_name'].title().replace(' Ave', ' Avenue').replace(' Pkwy', ' Parkway')))
    T = Transformer.from_crs(4326, 2263, always_xy=True).transform; R = {}      # tile = the 256 m square of the game that holds the middle of the outline
    for f in foot:
        g = transform(T, shape(f['the_geom'])); r = g.minimum_rotated_rectangle.exterior.coords
        w, d = sorted(math.dist(r[i], r[i + 1]) * FT for i in (0, 1)); bbl = int(f['base_bbl']); map_bbl = int(f.get('mappluto_bbl') or bbl); p = plu.get(map_bbl) or plu.get(bbl) or {}; A = sorted(set(adr.get(f['bin'], [])))
        names = [f'{n} {s}' for n, s in A]; filed = (p.get('address') or '').title(); main_ = filed if filed in names or not names else names[0]
        R[f['bin']] = dict(bbl=map_bbl, address=main_, also=[n for n in names if n != main_], filed_as=(p.get('address') or '').title(), kind='garage' if f['feature_code'] == '5110' else 'building', **{'class': p.get('bldgclass')}, year=int(f.get('construction_year') or 0) or None, floors=float(p['numfloors']) if p.get('numfloors') else None,
            tile='%d_%d' % (((g.centroid.x - 1e6) * FT + 9728) // 256, ((g.centroid.y - 180000) * FT + 13312) // 256), width_m=round(w, 2), depth_m=round(d, 2), area_m2=round(g.area * FT * FT, 1), height_m=round(float(f['height_roof']) * FT, 2) if f.get('height_roof') else None, ground_m=round(float(f['ground_elevation']) * FT, 2) if f.get('ground_elevation') else None, edited=(f.get('last_edited_date') or '')[:10])
    json.dump(dict(sorted(R.items())), open(out, 'w'), indent=0); print(len(R), 'buildings')
if __name__ == '__main__': main(*sys.argv[1:4])
