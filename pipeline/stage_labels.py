"""Stage 9: names for the map, search and address plate.

usage: stage_labels.py WORK ISJ_CSV OUT/labels.json
stations [name, english, E, N, lines]   (OpenStreetMap railway=station/halt/tram_stop, merged within 400 m)
chome    {ward: [[name, E, N], ...]}    (MLIT block-level location reference, mean of the blocks)
parks    [name, english, E, N]          (OpenStreetMap leisure=park/garden/stadium... over 2 ha, attractions)
"""
import sys, json, csv, io, collections, math
from pyproj import Transformer
WORK, ISJ, OUT = sys.argv[1:4]
T = Transformer.from_crs(4326, 6677, always_xy=True)
X0, X1, Y0, Y1 = -82000, 14000, -58000, -10000
inside = lambda e, n: X0 < e < X1 and Y0 < n < Y1

st = []
for l in open(f'{WORK}/osm/pts.jsonl', 'rb'):
    if b'"railway"' not in l: continue
    d = json.loads(l.lstrip(b'\x1e')); p = d['properties']
    if p.get('railway') not in ('station', 'halt', 'tram_stop') or not p.get('name') or p.get('disused') == 'yes': continue
    e, n = T.transform(*d['geometry']['coordinates'][:2])
    if inside(e, n): st.append([p['name'].removesuffix('駅'), p.get('name:en', '').replace(' Station', ''), e, n, p['railway'] == 'tram_stop'])
seen, S = collections.defaultdict(list), []
for s in st:
    for q in seen[s[0]]:
        if math.dist(q[2:4], s[2:4]) < 700:
            q[4] += 0 if s[4] else 1; q[1] = q[1] or s[1]
            break
    else:
        q = [s[0], s[1], round(s[2]), round(s[3]), 0 if s[4] else 1]; seen[s[0]].append(q); S.append(q)
S.sort(key=lambda s: -s[4])

A = collections.defaultdict(lambda: [0, 0, 0])
for r in csv.reader(io.open(ISJ, encoding='cp932')):
    if r[0] != '東京都' or r[12] == '1' or r[10] != '1': continue
    a = A[(r[1], r[2])]; a[0] += float(r[7]); a[1] += float(r[6]); a[2] += 1  # plane rectangular zone IX metres
C = collections.defaultdict(list)
for (w, t), (x, y, k) in A.items():
    e, n = x / k, y / k
    if inside(e, n): C[w].append([t, round(e), round(n)])

P = {}
def ring_area(r): return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(r, r[1:] + r[:1]))) / 2
for f in ('areas', 'poiareas'):
    for l in open(f'{WORK}/osm/{f}.jsonl', 'rb'):
        if b'"name"' not in l or not (b'"leisure"' in l or b'"tourism"' in l or b'"historic"' in l or b'"amenity"' in l): continue
        d = json.loads(l.lstrip(b'\x1e')); p = d['properties']; g = d['geometry']
        ok = p.get('leisure') in ('park', 'garden', 'stadium', 'nature_reserve', 'golf_course') or p.get('tourism') in ('attraction', 'museum', 'zoo', 'theme_park', 'aquarium') or p.get('amenity') in ('university', 'hospital')
        if not ok or g['type'] not in ('Polygon', 'MultiPolygon'): continue
        r = g['coordinates'][0] if g['type'] == 'Polygon' else max((q[0] for q in g['coordinates']), key=len)
        q = [T.transform(*c[:2]) for c in r]; a = ring_area(q); e = sum(c[0] for c in q) / len(q); n = sum(c[1] for c in q) / len(q)
        if a < (3000 if p.get('tourism') else 20000) or not inside(e, n): continue
        k = p['name']
        if k not in P or P[k][4] < a: P[k] = [k, p.get('name:en', ''), round(e), round(n), round(a)]
json.dump({'stations': S, 'chome': C, 'parks': sorted(P.values(), key=lambda q: -q[4])}, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
print('stations', len(S), 'with english', sum(1 for s in S if s[1]), 'chome', sum(map(len, C.values())), 'wards', len(C), 'parks', len(P))
