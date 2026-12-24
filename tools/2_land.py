"""Water, land cover classes and the final (water-carved) 8 m height grid."""
import numpy as np, pickle, json, shapely
from shapely.geometry import Polygon, LineString, box, Point, MultiPolygon
from shapely.ops import polygonize, unary_union
from shapely import transform
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter
from geo import *
H = np.load(RAW+'/dem8.npy'); NZ, NX = H.shape
roads, nodes, land, rail, poi = pickle.load(open(RAW+'/osm.pkl', 'rb'))
T = lambda g: transform(g, lambda a: np.c_[(a[:, 0]-LON0)*MX, -(a[:, 1]-LAT0)*MZ])
BB = box(-HX-200, -HZ-200, HX+200, HZ+200)
SS = 4                                   # supersample for smooth shores (2 m)
def mask(polys):
    im = Image.new('L', (NX*SS, NZ*SS), 0); d = ImageDraw.Draw(im)
    for p in polys:
        for q in (p.geoms if hasattr(p, 'geoms') else [p]):
            if q.geom_type != 'Polygon': continue
            f = lambda r: [((x+HX)/8*SS+SS/2, (z+HZ)/8*SS+SS/2) for x, z in r.coords]
            d.polygon(f(q.exterior), fill=255)
            for h in q.interiors: d.polygon(f(h), fill=0)
    return np.asarray(im)
down = lambda m: m.reshape(NZ, SS, NX, SS).mean((1, 3))/255
P = {}
for k, d, g in land:
    if k != 'coast': P.setdefault(k, []).append((d, T(g).buffer(0).intersection(BB)))
# --- sea from coastline
coast = [LineString([xz(a, b) for _, a, b in g]) for k, d, g in land if k == 'coast' and len(g) > 1]
ln = unary_union([c.intersection(BB) for c in coast]+[BB.exterior])
cells = list(polygonize(ln))
sea = []
for c in cells:                          # OSM: land is on the left of the way, water on the right
    v = 0
    for l in coast:
        n = len(l.coords)
        for i in range(0, n-1, max(1, n//40)):
            (x0, z0), (x1, z1) = l.coords[i], l.coords[i+1]; L = np.hypot(x1-x0, z1-z0)
            if L < .5: continue
            mx, mz = (x0+x1)/2, (z0+z1)/2; rx, rz = -(z1-z0)/L, (x1-x0)/L      # right-hand side with z south
            if c.contains(Point(mx+rx, mz+rz)): v += 1
            if c.contains(Point(mx-rx, mz-rz)): v -= 1
    if v > 0: sea.append(c)
print('sea cells', [round(s.area/1e6, 2) for s in sea])
SEA = 0.8; waters = [(SEA, sea)]
for d, g in P.get('water', []):
    if g.area < 4000: continue
    n = d.get('name', '')
    if 'Duwamish' in n: waters[0][1].append(g); continue
    if any(s in n for s in ('Lake Union', 'Washington', 'Portage', 'Montlake', 'Salmon')) or (n=='' and g.area > 50000): waters.append((5.2, [g])); continue
    a = down(mask([g])) > .9
    if a.sum() < 6: continue
    waters.append((float(np.percentile(H[a], 15)), [g]))
cls = np.zeros((NZ, NX), np.uint8); lev = np.zeros((NZ, NX), np.float32)
C = dict(yard=0, park=1, forest=2, water=3, commercial=4, industrial=5, beach=6, parking=7, pitch=8, rail=9, pier=10, downtown=11, multi=12)
# zoning drives the urban fabric
Z = json.load(open(RAW+'/sdot/zoning.json')); zg = {}
def zc(z):
    if z in ('DOC1', 'DOC2', 'DMC', 'DRC', 'DMR', 'DH1', 'DH2', 'PMM', 'PSM', 'IDM', 'IDR', 'SM', 'MPC'): return 11
    if z[:2] in ('NC', 'C1', 'C2', 'HR', 'MI'): return 4
    if z[:2] in ('LR', 'MR'): return 12
    if z in ('MML', 'IC', 'II', 'IB', 'UX', 'IG1', 'IG2') or z.startswith('I'): return 5
    return 0
for a, g in Z:
    if not g: continue
    for r in g['rings']: zg.setdefault(zc(a['ZONELUT'] or ''), []).append(Polygon([xz(*p[:2]) for p in r]).buffer(0))
def paint(polys, c, th=.5): cls[down(mask(polys)) >= th] = c
for c in (12, 4, 11, 5): paint(zg.get(c, []), c)
G = lambda k: [g for _, g in P.get(k, [])]
paint(G('railway'), 9); paint(G('park')+G('grass')+G('cemetery')+G('golf_course')+G('recreation_ground')+G('garden')+G('playground'), 1)
paint(G('wood')+G('forest')+G('scrub'), 2); paint(G('parking'), 7); paint(G('pitch'), 8); paint(G('beach'), 6)
H = np.where(np.isfinite(H) & (H > -5), H, 0)
wet = np.zeros((NZ, NX), bool)
piers = mask(G('pier')) > 127
for y, gs in waters:
    big = (mask(gs) > 127) & ~piers
    if not big.any(): continue
    di = distance_transform_edt(big)*2; do = distance_transform_edt(~big)*2
    s = (do-di).reshape(NZ, SS, NX, SS).mean((1, 3))           # signed distance to shore, metres (+ land)
    near = s < 24
    inside = s < 0
    H = np.where(inside, y - np.minimum(6, .25 + .35*-s), np.where(near, np.maximum(H, y + np.minimum(1.4, .12 + .35*s)), H))
    cls[(s < 0)] = 3; lev[s < 14] = y; wet |= s < 14
pm = down(piers.astype(np.uint8)*255) >= .4
H[pm] = np.where(cls[pm] == 3, lev[pm]+2.6, np.maximum(H[pm], lev[pm]+2.6)); cls[pm] = 10
np.save(RAW+'/h8.npy', H.astype(np.float32)); np.save(RAW+'/cls.npy', cls); np.save(RAW+'/lev.npy', lev)
pal = np.array([[150,190,120],[90,170,80],[40,110,60],[70,120,190],[210,180,160],[170,160,180],[230,220,160],[150,150,150],[120,200,110],[110,90,80],[160,130,100],[200,120,110],[190,200,140]], np.uint8)
gy, gx = np.gradient(H, 8); s = np.clip(.85+(-gx-gy), .4, 1.1)[..., None]
Image.fromarray(np.clip(pal[cls]*s, 0, 255).astype(np.uint8)[::2, ::2]).save(RAW+'/../land.png')
print({k: int((cls == v).sum()) for k, v in C.items()}, [round(w[0], 1) for w in waters])
