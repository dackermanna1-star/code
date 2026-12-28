"""Street records for the whole borough -> web/data/street/{graf.json,dine.json}, and street detail switched on in every tile.

graf.json  where graffiti was reported to 311 since 2022, base64 of: 'GRF1', u32 n, then x[n] y[n] (u16, 0.4 m steps from the south-west corner of tile 0,0), count[n] (u8)
dine.json  outdoor dining licensed by the city (Dining Out NYC): [x, y, 1 = in the roadway, 0 = on the sidewalk]
Fetch first:  graffiti = 311 requests (erm2-nwe9), dining = Dining Out NYC Locations (fpeh-f7ci).   Run after street.py:  ../.venv/bin/python streetall.py
"""
import base64, json, struct, urllib.parse, urllib.request
from common import *
from dem import B4
X0, Y0 = B4[:2]; NYC = 'https://data.cityofnewyork.us/resource/'; ST = OUT/'street'
def get(name, ds, **q):
    d = RAW/name; d.mkdir(exist_ok=True); fs = sorted(d.glob('*.json'))
    if not fs:
        with urllib.request.urlopen(NYC+ds+'.json?'+urllib.parse.urlencode({'$'+k: v for k, v in q.items()}), timeout=180) as r: (d/'0.json').write_bytes(r.read()); fs = [d/'0.json']
    return [r for f in fs for r in json.loads(f.read_text())]
g = get('graffiti', 'erm2-nwe9', select='latitude,longitude,count(*) as n', where="complaint_type='Graffiti' AND borough='BROOKLYN' AND created_date>'2022-01-01' AND latitude IS NOT NULL", group='latitude,longitude', order='latitude,longitude', limit=60000)
x, y = ll2xy([float(r['longitude']) for r in g], [float(r['latitude']) for r in g]); n = np.array([min(255, int(r['n'])) for r in g])
qx, qy = np.round((x-X0)/.4), np.round((y-Y0)/.4); ok = (qx >= 0) & (qy >= 0) & (qx < 65536) & (qy < 65536); o = np.lexsort((qy[ok]//640, qx[ok]//640))
(ST/'graf.json').write_text(json.dumps({'grf1': base64.b64encode(b'GRF1'+struct.pack('<I', ok.sum())+b''.join(a[ok][o].astype(t).tobytes() for a, t in ((qx, '<u2'), (qy, '<u2'), (n, 'u1')))).decode()}, separators=(',', ':')))
d = [r for r in get('dining', 'fpeh-f7ci', where="upper(borough)='BROOKLYN'", limit=5000) if r.get('latitude') and r.get('license_status') == 'Issued']
dx, dy = ll2xy([float(r['longitude']) for r in d], [float(r['latitude']) for r in d]); (ST/'dine.json').write_text(json.dumps([[round(float(a), 1), round(float(b), 1), int(r['license_type'] == 'Roadway')] for a, b, r in zip(dx, dy, d)], separators=(',', ':')))
idx = json.loads((ST/'index.json').read_text()); idx.update(all=1, graf=1, dine=1); (ST/'index.json').write_text(json.dumps(idx, separators=(',', ':')))
print(ok.sum(), 'graffiti addresses,', n[ok].sum(), 'reports;', len(d), 'dining licences;', sum(p.stat().st_size for p in ST.iterdir()) >> 10, 'KB')
