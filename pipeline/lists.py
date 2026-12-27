"""Download lists. usage: lists.py catalog DL > codes | lists.py gml WORK DL | lists.py tiles WORK DL
gml:   WORK/urls_all.txt (Tokyo) and WORK/urls_ext.txt (PLATEAU cities next to Tokyo inside the grid): "type mesh url"
tiles: curl config files for GSI elevation and photograph tiles"""
import sys, os, json, math, glob
sys.path.insert(0, os.path.dirname(__file__)); from grid import *
TOKYO = [str(c) for c in [*range(13101, 13124), *range(13201, 13230), 13303, 13305, 13307, 13308]]
mesh = lambda m: (int(m[:2]) / 1.5 + int(m[4]) / 12 + int(m[6]) / 120, int(m[2:4]) + 100 + int(m[5]) / 8 + int(m[7]) / 80)


def files(DL, c):
    p = f'{DL}/cg/{c}.json'; d = json.load(open(p)) if os.path.exists(p) else {}
    return d['cities'][0]['files'] if d.get('cities') else {}


if sys.argv[1] == 'catalog':          # municipalities of Tokyo and its three neighbours
    d = json.load(open(f'{sys.argv[2]}/catalog.json')); print('\n'.join(sorted({str(x.get('city_code') or '') for x in d.get('datasets', []) if str(x.get('city_code') or '')[:2] in ('11', '12', '13', '14')} | set(TOKYO))))
elif sys.argv[1] == 'gml':
    from pyproj import Transformer
    W, DL = sys.argv[2:4]; T = Transformer.from_crs(4326, 6677, always_xy=True)
    with open(f'{W}/urls_all.txt', 'w') as f:
        for c in TOKYO:
            for t in ('bldg', 'tran', 'frn', 'veg', 'brid'):
                for x in files(DL, c).get(t, []): print(t, x['code'], x['url'], file=f)
    with open(f'{W}/urls_ext.txt', 'w') as f:
        for p in sorted(glob.glob(f'{DL}/cg/*.json')):
            c = os.path.basename(p)[:-5]
            if c.startswith('13'): continue
            for t in ('bldg', 'tran'):
                for x in files(DL, c).get(t, []):
                    if len(x['code']) != 8 or not x['code'].isdigit(): continue
                    la, lo = mesh(x['code']); e, n = T.transform(lo + 1 / 160, la + 1 / 240)
                    if TX0 * 1000 - 600 < e < TX1 * 1000 + 600 and TY0 * 1000 - 600 < n < TY1 * 1000 + 600: print(t, x['code'], x['url'], file=f)
else:
    W, DL = sys.argv[2:4]; G = 'https://cyberjapandata.gsi.go.jp/xyz/'
    def at(lon, lat, z): n = 2 ** z; return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    def box(b, z): x0, y0 = at(b[0], b[3], z); x1, y1 = at(b[2], b[1], z); return [(x, y) for x in range(int(x0), int(x1) + 1) for y in range(int(y0), int(y1) + 1)]
    def cfg(name, kind, ext, z, tiles): open(f'{W}/{name}.cfg', 'w').write(''.join(f'url = "{G}{kind}/{z}/{x}/{y}.{ext}"\noutput = "{DL}/{name}/{x}_{y}.{ext}"\n' for x, y in tiles)); print(name, len(tiles))
    cfg('dem5', 'dem5a_png', 'png', 15, box((138.93, 35.48, 139.94, 35.92), 15)); cfg('dem10', 'dem_png', 'png', 14, box((138.9, 35.4, 140.1, 36.0), 14)); cfg('demz9', 'dem_png', 'png', 9, box((138.0, 34.6, 141.0, 36.9), 9))
    need = set()
    for u in ('urls_all.txt', 'urls_ext.txt'):
        for l in open(f'{W}/{u}'):
            t, c, _ = l.split()
            if t == 'bldg' and len(c) == 8: la, lo = mesh(c); need.update(box((lo, la, lo + 1 / 80, la + 1 / 120), 16))
    cfg('photo16', 'seamlessphoto', 'jpg', 16, sorted(need))
