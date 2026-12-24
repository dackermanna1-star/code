"""Pack the city into gzip'd typed-array containers the game streams (game/data/*.bin)."""
import numpy as np, pickle, json, gzip, struct, os, collections, shapely, duckdb
from geo import *
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'game', 'data'); os.makedirs(OUT, exist_ok=True)
def save(name, arrs, meta={}):
    head = dict(meta=meta, arrays={}); off = 0; body = []
    for k, a in arrs.items():
        a = np.ascontiguousarray(a); pad = (-off) % 8; body.append(b'\0'*pad); off += pad
        head['arrays'][k] = [a.dtype.name, off, a.size]; body.append(a.tobytes()); off += a.nbytes
    j = json.dumps(head, separators=(',', ':')).encode(); j += b' '*((-(len(j)+4)) % 8)
    raw = struct.pack('<I', len(j))+j+b''.join(body); z = gzip.compress(raw, 9, mtime=0); open(f'{OUT}/{name}.bin', 'wb').write(z); print(name, len(raw)//1024, 'KB ->', len(z)//1024, 'KB')
q = lambda v, s, t: np.clip(np.round(np.asarray(v, float)*s), np.iinfo(t).min, np.iinfo(t).max).astype(t)
# ---- terrain
H = np.load(RAW+'/h8.npy'); cls = np.load(RAW+'/cls.npy'); lev = np.load(RAW+'/lev.npy')
h = q(H+10, 20, np.uint16).astype(np.int32); hd = np.diff(h, axis=1, prepend=0); hd[:, 0] = np.diff(h[:, 0], prepend=0)
lv = sorted(set(np.round(lev[lev > 0], 2).tolist())); L = np.zeros(lev.shape, np.uint8)
for i, v in enumerate(lv): L[np.abs(lev-v) < .02] = i+1
save('terrain', dict(h=hd.astype(np.int16), cls=cls, lev=L), dict(w=H.shape[1], d=H.shape[0], levels=lv))
# ---- roads
N = pickle.load(open(RAW+'/net.pkl', 'rb')); E = N['E']; mainE = [e['k'] < 7 for e in E]
used = sorted({n for e, m in zip(E, mainE) if m for n in (e['a'], e['b'])}); re = {n: i for i, n in enumerate(used)}
FL = ('one', 'br', 'tu', 'siga', 'sigb', 'stopa', 'stopb', 'xa', 'xb', 'ctr', 'bike'); a = collections.defaultdict(list)
for e, m in zip(E, mainE):
    a['a'].append(re[e['a']] if m else -1); a['b'].append(re[e['b']] if m else -1); a['f'].append(sum(1 << i for i, k in enumerate(FL) if e.get(k)))
    a['P0'].append(e['P'][0]); a['n'].append(len(e['P'])); D = np.diff(np.c_[np.round(e['P']*100), np.round((e['y']+50)*100)], axis=0); a['D'].append(D)
    a['y0'].append(e['y'][0]); at = e.get('att', (-1, -1)); a['at0'].append(at[0]); a['at1'].append(at[1])
g = lambda k: [e[k] for e in E]
P0 = np.round(np.array(a['P0'])*100)
cu = [(i, r, s, w) for i, l in sorted(N['cuts'].items()) for r, s, w in l]
save('roads', dict(nx=np.float32(N['npos'][used, 0]), nz=np.float32(N['npos'][used, 1]), ny=np.float32(N['ny'][used]), ngx=q(N['G'][used, 0], 1000, np.int8), ngz=q(N['G'][used, 1], 1000, np.int8), nsig=N['sig'][used].astype(np.uint8), ncr=q(N['cr'][used], 10, np.uint8),
    a=np.int32(a['a']), b=np.int32(a['b']), k=np.uint8(g('k')), f=np.uint16(a['f']), w=q(g('w'), 100, np.uint16), swL=q(g('swL'), 10, np.uint8), swR=q(g('swR'), 10, np.uint8), plL=q(g('plL'), 10, np.uint8), plR=q(g('plR'), 10, np.uint8),
    lf=np.uint8(g('lf')), lb=np.uint8(g('lb')), pk=np.uint8(g('pk')), spd=np.uint8(g('spd')), name=np.uint16(g('name')), blk=np.uint16(g('blk')), cls=np.uint8(g('cls')), lay=np.int8(g('layer')), t0=q([e['t'][0] for e in E], 100, np.uint16), t1=q([e['t'][1] for e in E], 100, np.uint16),
    at0=np.int32(a['at0']), at1=np.int32(a['at1']), n=np.uint16(a['n']), x0=np.int32(P0[:, 0]), z0=np.int32(P0[:, 1]), y0=q(np.array(a['y0'])+50, 100, np.uint16), d=np.vstack(a['D']).astype(np.int16),
    ce=np.uint32([c[0] for c in cu]), cr=np.uint8([c[1] for c in cu]), cs=q([c[2] for c in cu], 10, np.uint16), cw=q([c[3] for c in cu], 10, np.uint8)), dict(names=N['names']))
# ---- buildings
TS = 256; TX, TZ = 2*HX//TS, 2*HZ//TS
B = pickle.load(open(RAW+'/bld.pkl', 'rb')); byid = {b['id']: b for b in B if b['parts']}
R = duckdb.connect().execute(f"select building_id,height,min_height,num_floors,geom from '{RAW}/ovt_p.parquet'").fetchall(); parts = collections.defaultdict(list)
for bid, ht, mh, nf, gm in R:
    if bid not in byid: continue
    ht = ht or (nf*3.6 if nf else None)
    if not ht: continue
    g = shapely.transform(shapely.from_wkb(bytes(gm)), lambda p: np.c_[(p[:, 0]-LON0)*MX, -(p[:, 1]-LAT0)*MZ]); g = shapely.simplify(g, .3)
    if g.geom_type != 'Polygon' or g.area < 6: continue
    parts[bid].append((ht, mh or 0, g))
ex = 0
for bid, ps in parts.items():
    b = byid[bid]; ground = [h for h, m, _ in ps if m < 1]
    if len(ps) < 2: b['h'] = max(b['h'], ps[0][0]) if ps[0][1] < 1 else b['h']; continue
    top = max(h for h, _, _ in ps); b['h'] = min([b['h'], *ground]) if ground else b['h']; b['h'] = max(3.5, b['h'])
    for h, m, g in ps:
        if h <= b['h']+.5: continue
        P = np.array(shapely.geometry.polygon.orient(g, 1.0).exterior.coords)[:-1]
        if len(P) > 60: P = np.array(shapely.simplify(g, 1.5).exterior.coords)[:-1]
        c = g.centroid; k = b['k']
        if top > 62 and k not in (5, 6, 7): k = 5
        B.append(dict(b, k=k, h=h, x=c.x, z=c.y, P=P, rc=None, ed=-1, num=0, wall=0, poi=0, parts=False, min=max(m, 0), part=1)); ex += 1
print('parts', ex)
tile = lambda x, z: np.clip(((np.asarray(z)+HZ)//TS), 0, TZ-1).astype(int)*TX+np.clip(((np.asarray(x)+HX)//TS), 0, TX-1).astype(int)
bt = tile([b['x'] for b in B], [b['z'] for b in B]); o = np.lexsort(([b['x'] for b in B], bt)); B = [B[i] for i in o]; bt = bt[o]
r = collections.defaultdict(list); rec, pol = [], []
for b, t in zip(B, bt):
    ox, oz = (t % TX)*TS-HX, (t//TX)*TS-HZ
    if b['rc'] is not None: th, rs = b['rc']; r['nr'].append(len(rs)); r['th'].append(th); rec += [(x-b['x'], z-b['z'], w, d) for x, z, w, d in rs]; r['np'].append(0)
    else: r['nr'].append(0); r['th'].append(0); r['np'].append(len(b['P'])); pol.append(b['P']-(b['x'], b['z']))
    r['x'].append(b['x']-ox); r['z'].append(b['z']-oz); r['f'].append(min(7, b['poi'])|(b['cls'] << 3)|(128 if b.get('part') else 0))
    r['s'].append(b.get('s', 0)); r['w'].append(min(255, b['wall'])|0); r['rt'].append(b.get('right', False))
K = lambda k: [b[k] for b in B]
rec = np.array(rec); pol = np.vstack(pol)
save('buildings', dict(t=np.searchsorted(bt, np.arange(TX*TZ+1)).astype(np.uint32), k=np.uint8(K('k')), h=q(K('h'), 10, np.uint16), m=q([b.get('min', 0) for b in B], 10, np.uint16), x=q(r['x'], 100, np.uint16), z=q(r['z'], 100, np.uint16), f=np.uint8(r['f']),
    ed=np.int32(K('ed')), num=np.uint16(K('num')), s=q(r['s'], 10, np.uint16), wall=np.uint8(r['w']), rt=np.uint8(r['rt']), nr=np.uint8(r['nr']), np=np.uint8(r['np']), th=q(r['th'], 10000, np.int16), r=q(rec, 100, np.int16), p=q(pol, 100, np.int16)))
# ---- trees
T = np.load(RAW+'/trees.npz'); X = T['X']; tt = tile(X[:, 0], X[:, 1]); o = np.lexsort((X[:, 0], tt)); X, tt = X[o], tt[o]; ox, oz = (tt % TX)*TS-HX, (tt//TX)*TS-HZ
save('trees', dict(t=np.searchsorted(tt, np.arange(TX*TZ+1)).astype(np.uint32), x=q(X[:, 0]-ox, 20, np.uint16), z=q(X[:, 1]-oz, 20, np.uint16), h=q(T['h'][o], 4, np.uint8), r=q(T['r'][o], 10, np.uint8), k=(T['k'][o]|(T['st'][o].astype(int) << 4)).astype(np.uint8)))
# ---- rail + monorail + bus stops
roads, onodes, land, rail, poi = pickle.load(open(RAW+'/osm.pkl', 'rb')); rt, rn, rp = [], [], []
for d, g in rail:
    if d.get('tunnel') or d.get('service') in ('yard', 'siding', 'spur'): continue
    P = np.array([xz(a, b) for _, a, b in g]); P = P[(np.abs(P[:, 0]) < HX) & (np.abs(P[:, 1]) < HZ)]
    if len(P) < 2: continue
    P = np.array(shapely.simplify(shapely.LineString(P), .3).coords); rt.append(dict(rail=0, light_rail=1, monorail=2, tram=3)[d['railway']]+(8 if d.get('bridge') else 0)); rn.append(len(P)); rp.append(P)
bs = np.array([xz(*p) for p, d in onodes.values() if d.get('highway') == 'bus_stop'])
save('extras', dict(rt=np.uint8(rt), rn=np.uint16(rn), rp=np.float32(np.vstack(rp)), bus=np.float32(bs)))
