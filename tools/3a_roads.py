"""OSM + SDOT -> road graph with solved elevations, junction trims, sidewalks, signals, curb cuts."""
import numpy as np, pickle, json, shapely, collections, math, time, re
from shapely import STRtree
from scipy.sparse import coo_matrix, diags
from geo import *
t0 = time.time(); tick = lambda *a: print(f'{time.time()-t0:5.1f}s', *a, flush=True)
H = np.load(RAW+'/h8.npy'); dem0 = np.load(RAW+'/dem8.npy'); cls = np.load(RAW+'/cls.npy')
def samp(A, x, z):
    u = np.clip((np.asarray(x)+HX)/8, 0, A.shape[1]-1.001); v = np.clip((np.asarray(z)+HZ)/8, 0, A.shape[0]-1.001)
    i = u.astype(int); j = v.astype(int); fu = u-i; fv = v-j
    return (A[j, i]*(1-fu)+A[j, i+1]*fu)*(1-fv)+(A[j+1, i]*(1-fu)+A[j+1, i+1]*fu)*fv
roads, onodes, *_ = pickle.load(open(RAW+'/osm.pkl', 'rb'))
KC = dict(motorway=0, motorway_link=1, trunk_link=1, trunk=2, primary=3, secondary=4, tertiary=5, primary_link=5, secondary_link=5, tertiary_link=5,
          residential=6, unclassified=6, living_street=6, service=7, pedestrian=10)
def kind(d):
    k = KC[d['highway']]
    if k == 7:
        s = d.get('service')
        if s in ('driveway', 'slipway', 'spur'): return 8
        if s in ('parking_aisle', 'drive-through'): return 9
    return k
W = []; XY = {}
for wid, d, g in roads:
    if d.get('ref') == 'WA 99' and d.get('tunnel') == 'yes' or d.get('name') == 'State Route 99 Tunnel' or d.get('name') == 'Mount Baker Ridge Tunnel': continue
    k = kind(d)
    if d.get('area') == 'yes' or d.get('parking') in ('multi-storey', 'underground') or d.get('indoor') == 'yes': continue
    if k >= 7 and (d.get('tunnel') or d.get('covered') == 'yes' or d.get('bridge') or d.get('layer', '0') not in ('0', '1')): continue
    if k == 10 and (d.get('tunnel') or d.get('bridge') or 'name' not in d): continue
    ids = []
    for ref, lo, la in g:
        if ref not in XY: XY[ref] = xz(lo, la)
        if not ids or ids[-1] != ref: ids.append(ref)
    if len(ids) < 2: continue
    W.append([k, d, ids])
# collapse small residential traffic circles into one node
circ = {}; remap = {}; W2 = []
for k, d, ids in W:
    if d.get('junction') in ('roundabout', 'circular') and 3 <= k <= 7:
        P = np.array([XY[i] for i in ids]); per = np.hypot(*np.diff(P, axis=0).T).sum()
        if per < 90 and ids[0] == ids[-1]:
            c = P[:-1].mean(0); nid = -len(circ)-1; circ[nid] = max(1.6, np.hypot(*(P[:-1]-c).T).mean()-2.6); XY[nid] = tuple(c)
            for i in ids: remap[i] = nid
            continue
    W2.append([k, d, ids])
W = []
for k, d, ids in W2:
    o = []
    for i in ids:
        i = remap.get(i, i)
        if not o or o[-1] != i: o.append(i)
    if len(o) > 1: W.append((k, d, o))
tick('ways', len(W), 'circles', len(circ))
inside = lambda p: abs(p[0]) < HX-4 and abs(p[1]) < HZ-4
main = lambda k: k < 7
use = collections.Counter()
for k, d, ids in W:
    if main(k):
        for n, i in enumerate(ids): use[i] += 1 if n in (0, len(ids)-1) else 2
junc = {i for i, c in use.items() if c > 2 or c == 1}
ends = {i for k, d, ids in W if main(k) for i in (ids[0], ids[-1])}
E = []                                      # edges: dict
def rdp(P, eps):
    keep = np.zeros(len(P), bool); keep[[0, -1]] = True; st = [(0, len(P)-1)]
    while st:
        a, b = st.pop()
        if b-a < 2: continue
        d = P[b]-P[a]; L = np.hypot(*d)
        q = P[a+1:b]-P[a]
        D = np.abs(q[:, 0]*d[1]-q[:, 1]*d[0])/L if L > 1e-6 else np.hypot(*q.T)
        i = D.argmax()
        if D[i] > eps: i += a+1; keep[i] = True; st += [(a, i), (i, b)]
    return P[keep]
def add(k, d, ids):
    P = np.array([XY[i] for i in ids])
    ok = [inside(p) for p in P]
    if not all(ok):
        i0 = next((i for i, o in enumerate(ok) if o), None)
        if i0 is None: return
        i1 = i0
        while i1+1 < len(ok) and ok[i1+1]: i1 += 1
        ids = ids[i0:i1+1]; P = P[i0:i1+1]
        if len(ids) < 2: return
    E.append(dict(k=k, d=d, a=ids[0], b=ids[-1], ids=ids, P=P))
for k, d, ids in W:
    if main(k):
        s = 0
        for n in range(1, len(ids)):
            if n == len(ids)-1 or ids[n] in junc or ids[n] in ends:
                add(k, d, ids[s:n+1]); s = n
    else: add(k, d, ids)
# merge degree-2 chains with equal attributes (keeps segments block-long)
key = lambda e: (e['k'], e['d'].get('name'), e['d'].get('lanes'), e['d'].get('oneway'), e['d'].get('bridge'), e['d'].get('tunnel'), e['d'].get('layer'))
inc = collections.defaultdict(list)
for i, e in enumerate(E):
    if main(e['k']): inc[e['a']].append(i); inc[e['b']].append(i)
dead = set()
for n in list(inc):
    l = inc[n]
    if len(l) != 2 or l[0] == l[1] or n in circ: continue
    i, j = l; A, B = E[i], E[j]
    if key(A) != key(B) or A['a'] == A['b'] or B['a'] == B['b']: continue
    if A['b'] == n and B['a'] == n: pass
    elif B['b'] == n and A['a'] == n: i, j = j, i; A, B = B, A
    elif A['d'].get('oneway') == 'yes': continue
    elif A['b'] == n and B['b'] == n: B = dict(B, a=B['b'], b=B['a'], ids=B['ids'][::-1], P=B['P'][::-1])
    else: A = dict(A, a=A['b'], b=A['a'], ids=A['ids'][::-1], P=A['P'][::-1])
    E[i] = dict(A, b=B['b'], ids=A['ids']+B['ids'][1:], P=np.vstack([A['P'], B['P'][1:]])); dead.add(j)
    E[j] = None
    for m in (B['b'],): inc[m] = [i if q == j else q for q in inc[m]]
    inc[n] = []
E = [e for e in E if e]
tick('edges', len(E), 'main', sum(main(e['k']) for e in E))
# --- polyline cleanup + resample
for e in E:
    P = rdp(e['P'], .25 if main(e['k']) else .4); mx = 14 if main(e['k']) else 18
    out = [P[0]]
    for q in P[1:]:
        L = np.hypot(*(q-out[-1])); n = max(1, math.ceil(L/mx)); p0 = out[-1]
        for i in range(1, n+1): out.append(p0+(q-p0)*i/n)
    e['P'] = np.array(out); s = np.r_[0, np.cumsum(np.hypot(*np.diff(e['P'], axis=0).T))]; e['s'] = s; e['L'] = s[-1]
E = [e for e in E if e['L'] > .8]
# --- street data: curb-to-curb width, block number, sidewalks
SD = json.load(open(RAW+'/sdot/streets.json')); WK = json.load(open(RAW+'/sdot/walks.json'))
sg, sa = [], []
for a, g in SD:
    if not g: continue
    for p in g['paths']:
        if len(p) > 1: sg.append(shapely.LineString([xz(*q[:2]) for q in p])); sa.append(a)
walk = collections.defaultdict(dict)
for a, g in WK: walk[a['SEGKEY']][a['SIDE']] = (a['SW_WIDTH']*.0254, (a['FILLERWID'] or 0)*.0254)
tr = STRtree(sg); M = [e for e in E if main(e['k'])]
lines = [shapely.LineString(e['P']) for e in M]
qi, qs = tr.query(lines, predicate='dwithin', distance=14)
cand = collections.defaultdict(list)
for a, b in zip(qi, qs): cand[a].append(b)
VEC = dict(N=(0, -1), S=(0, 1), E=(1, 0), W=(-1, 0)); 
def side(s):
    v = np.zeros(2)
    for c in (s or ''): v += VEC.get(c, (0, 0))
    return v
def num(v, d=None):
    m = re.match(r'[\d.]+', v or ''); return float(m[0]) if m else d
nm = 0
DW = {0: 0, 1: 0, 2: 0, 3: 15, 4: 13.4, 5: 11.6, 6: 7.6, 10: 5}
for i, e in enumerate(M):
    d, k = e['d'], e['k']; one = d.get('oneway') in ('yes', '-1', '1') or d.get('junction') == 'roundabout' or k in (0, 1)
    if d.get('oneway') == '-1':
        e['P'] = e['P'][::-1]; e['ids'] = e['ids'][::-1]; e['a'], e['b'] = e['b'], e['a']; e['s'] = e['L']-e['s'][::-1]
    lanes = num(d.get('lanes')); best = None; m = lines[i].interpolate(.5, normalized=True)
    u = np.array(lines[i].interpolate(.6, normalized=True).coords[0])-np.array(lines[i].interpolate(.4, normalized=True).coords[0]); u /= np.hypot(*u)+1e-9
    if d.get('oneway') == '-1': u = -u
    for j in cand[i]:
        g = sg[j]; D = g.distance(m)
        if D > 13: continue
        q = g.project(m); p0, p1 = np.array(g.interpolate(max(0, q-5)).coords[0]), np.array(g.interpolate(min(g.length, q+5)).coords[0])
        w = p1-p0; w /= np.hypot(*w)+1e-9
        if abs(w@u) < .9: continue
        if best is None or D < best[0]: best = (D, sa[j])
    e['one'] = one; bw = None; e['blk'] = 0; e['spd'] = num(d.get('maxspeed'), {0: 60, 1: 35, 2: 40, 3: 30, 4: 25, 5: 25}.get(k, 20)); sw = {}
    if best and k >= 2:
        nm += 1; a = best[1]; bw = (a['SURFACEWIDTH'] or 0)*FT; e['blk'] = int(a['BLOCKNBR'] or 0)
        for s, v in walk.get(a['COMPKEY'], {}).items():
            c = side(s); sg_ = c@np.array([-u[1], u[0]])            # + = right of travel (z south)
            sw['R' if sg_ > 0 else 'L'] = v
    if lanes is None: lanes = 1 if one and k != 6 else 2
    if k <= 2: w = lanes*3.6+(3.2 if k == 0 else 2.0 if k == 1 else 1.4)
    else:
        lo, hi = lanes*2.9, lanes*3.3+(5.2 if not one else 4.6)
        w = np.clip(bw, max(5.5, lo), hi) if bw and bw > 4 else min(DW[k], hi) if not one else lanes*3.3+(2.2 if k > 3 else .6)
    if d.get('junction') in ('roundabout', 'circular'): w = max(4.5, lanes*3.6)
    e['w'] = float(w); mid = e['P'][len(e['P'])//2]; e['cls'] = c = int(cls[int((mid[1]+HZ)/8), int((mid[0]+HX)/8)])
    brid = bool(d.get('bridge')) and d.get('bridge') != 'no'; tun = d.get('tunnel') in ('yes', 'building_passage')
    e['br'] = brid; e['tu'] = tun
    osw = d.get('sidewalk') or ('both' if d.get('sidewalk:both') not in (None, 'no') else None)
    for s in 'LR':
        v = sw.get(s)
        if v is None:
            if k <= 2 or d.get('junction'): v = (0, 0)
            elif best and best[1]['COMPKEY'] in walk or (osw in ('no', 'none')): v = (0, 0)
            elif osw in ('left', 'right') and osw[0].upper() != s: v = (0, 0)
            elif c == 5 and k == 6: v = (0, 0)
            else: v = (1.8, 1.5 if c in (0, 1, 2, 12) else 0)
        if k <= 1: v = (0, 0)
        if brid: v = (max(1.5, v[0]) if v[0] else 0, 0)
        e['sw'+s], e['pl'+s] = min(v[0], 5.5), min(v[1], 4.5)
        if c == 11 and e['sw'+s] > 0: e['sw'+s] = min(6., e['sw'+s]+e['pl'+s]); e['pl'+s] = 0   # downtown: full-width paving
        if e['sw'+s] and not brid and e['pl'+s] < .5: e['pl'+s] = 0
    lf = num(d.get('lanes:forward')); lb = num(d.get('lanes:backward'))
    if one: lf, lb = lanes, 0
    elif lf is None and lb is None: lf = math.ceil(lanes/2); lb = max(1, lanes-lf) if lanes > 1 else 1; 
    elif lb is None: lb = max(1, lanes-lf)
    elif lf is None: lf = max(1, lanes-lb)
    e['ctr'] = 1 if not one and (lanes % 2 == 1 and lanes > 1 or 'both_ways' in ' '.join(d.keys())) else 0
    if e['ctr']: lf = lb = (lanes-1)//2 or 1
    e['lf'], e['lb'] = int(min(7, lf)), int(min(7, lb))
    travel = (e['lf']+e['lb']+e['ctr'])*3.2; spare = e['w']-travel
    res = k == 6 and not one and e['lf']+e['lb'] == 2 and e['w'] < 11
    e['pk'] = 0 if k <= 2 or brid or tun or (k == 3 and spare < 2) else 3 if (res and e['w'] > 6.4) or spare > 3.8 else 2 if spare > 1.7 else 0
    if c == 5 and k == 6 and e['w'] > 6: e['pk'] = 3
    e['bike'] = 1 if any(d.get(q) in ('lane', 'track') for q in ('cycleway', 'cycleway:right', 'cycleway:both')) and spare > 1.2 else 0
for e in E:
    if not main(e['k']):
        d = e['d']; k = e['k']; e.update(one=d.get('oneway') == 'yes', blk=0, spd=10, w=num(d.get('width'), {7: 4.6, 8: 3.2, 9: 5.6, 10: 5}[k]), br=False, tu=False, swL=0, swR=0, plL=0, plR=0, lf=1, lb=0, ctr=0, pk=0, bike=0)
        e['w'] = float(np.clip(e['w'], 2.6, 9)); mid = e['P'][len(e['P'])//2]; e['cls'] = int(cls[int((mid[1]+HZ)/8), int((mid[0]+HX)/8)])
tick('matched to city data', nm, '/', len(M))
# --- keep sidewalks out of buildings
import duckdb
wk = [bytes(r[0]) for r in duckdb.connect().execute(f"select geom from '{RAW}/ovt_b.parquet'").fetchall()]
B = shapely.transform(shapely.from_wkb(np.array(wk, dtype=object)), lambda a: np.c_[(a[:, 0]-LON0)*MX, -(a[:, 1]-LAT0)*MZ])
btr = STRtree(B); pts = []; ref = []
for i, e in enumerate(M):
    if e['br'] or e['tu'] or e['k'] < 2: continue
    for f in (.2, .35, .5, .65, .8):
        pts.append(np.array([np.interp(f*e['L'], e['s'], e['P'][:, c]) for c in (0, 1)])); ref.append((i, f))
pts = np.array(pts); (ii, jj) = btr.query(shapely.points(pts), predicate='dwithin', distance=16)
room = {}
for a, b in zip(ii, jj):
    i, f = ref[a]; e = M[i]; p = pts[a]; q = np.array(shapely.shortest_line(shapely.Point(p), B[b]).coords[1]); v = q-p; D = np.hypot(*v)
    n = min(len(e['P'])-2, np.searchsorted(e['s'], f*e['L'])-1); u = e['P'][n+1]-e['P'][n]; s = 'R' if (-u[1]*v[0]+u[0]*v[1]) > 0 else 'L'
    room[(i, s)] = min(room.get((i, s), 99), D)
sh = 0
for (i, s), D in room.items():
    e = M[i]
    if D < 3: continue                       # building over the road (arch), ignore
    need = e['w']/2+e['pl'+s]+e['sw'+s]
    if D < need+.1:
        sh += 1; over = need+.1-D; c = min(over, e['pl'+s]); e['pl'+s] -= c; over -= c; c = min(over, max(0, e['sw'+s]-1.2)); e['sw'+s] -= c; over -= c
        if over > 0 and e['w'] > 6.5: e['w'] = max(6., e['w']-2*over)
tick('sidewalks squeezed', sh)
# --- signals, stops, crossings
nd = {}                                      # node id -> index
for e in E:
    for n in (e['a'], e['b']): nd.setdefault(n, len(nd))
NN = len(nd); npos = np.zeros((NN, 2))
for n, i in nd.items(): npos[i] = XY[n]
inc = [[] for _ in range(NN)]
for i, e in enumerate(E):
    e['a'], e['b'] = nd[e['a']], nd[e['b']]
    if main(e['k']): inc[e['a']].append((i, 0)); inc[e['b']].append((i, 1))
cr = np.zeros(NN)
for n, r in circ.items():
    if n in nd: cr[nd[n]] = r
from scipy.spatial import cKDTree
J = [i for i in range(NN) if len(inc[i]) >= 3]; jt = cKDTree(npos[J])
sig = np.zeros(NN, bool); mk = {}
for nid, (p, d) in onodes.items():
    h = d.get('highway'); q = xz(*p)
    if h == 'traffic_signals' and d.get('traffic_signals') != 'ramp_meter':
        D, j = jt.query(q, 3)
        for a, b in zip(D, j):
            if a < 28 and (a == D[0] or a < 20): sig[J[b]] = True
for nid, (p, d) in onodes.items():
    if d.get('highway') == 'crossing' and d.get('crossing') not in (None, 'unmarked', 'no') or d.get('crossing:markings') not in (None, 'no'):
        mk[nid] = xz(*p)
mt = cKDTree(np.array(list(mk.values()))); st = [(xz(*p), d) for p, d in onodes.values() if d.get('highway') == 'stop']; stt = cKDTree(np.array([s[0] for s in st]))
for e in M:
    for s, n in (('a', e['a']), ('b', e['b'])): e['sig'+s] = bool(sig[n]); e['stop'+s] = e['x'+s] = False
    if len(e['P']) < 2: continue
    ln = shapely.LineString(e['P'])
    for s in 'ab':
        if len(inc[e[s]]) < 3: continue
        for j in stt.query_ball_point(npos[e[s]], 26):
            q = shapely.Point(st[j][0])
            if ln.distance(q) < 2.5 and (st[j][1].get('direction') != ('forward' if s == 'a' else 'backward')): e['stop'+s] = True
        if e['sig'+s]: e['x'+s] = e['k'] >= 3 or e['k'] == 1
        else: e['x'+s] = any(ln.distance(shapely.Point(mt.data[j])) < 2 for j in mt.query_ball_point(npos[e[s]], 22))
    if e['siga']: e['stopa'] = False
    if e['sigb']: e['stopb'] = False
tick('signals', int(sig.sum()), 'stops', sum(e['stopa']+e['stopb'] for e in M), 'crosswalks', sum(e['xa']+e['xb'] for e in M))
# unsignalled junction of minor with major: minor stops
for n in range(NN):
    if sig[n] or len(inc[n]) < 3 or cr[n]: continue
    ks = [E[i]['k'] for i, _ in inc[n]]
    if min(ks) <= 1: continue
    for i, s in inc[n]:
        e = E[i]
        if e['k'] > min(ks) and min(ks) <= 5 and not (e['one'] and s == 0): e['stop'+'ab'[s]] = True
# --- trims
def dirout(e, s, r=9):
    q = min(r, e['L']*.6); q = q if s == 0 else e['L']-q; p = np.array([np.interp(q, e['s'], e['P'][:, c]) for c in (0, 1)])
    v = p-e['P'][0 if s == 0 else -1]; return v/(np.hypot(*v)+1e-9)
for e in E: e['t'] = [0., 0.]
for n in range(NN):
    L = inc[n]
    if len(L) < 3: continue
    D = [(math.atan2(*dirout(E[i], s)[::-1]), i, s) for i, s in L]; D.sort(); m = len(D)
    hwy = min(E[i]['k'] for _, i, _ in D) <= 1
    T = [0.]*m
    for q in range(m):
        a, b = D[q], D[(q+1) % m]; th = (b[0]-a[0]) % (2*math.pi)
        if m == 1 or th < 1e-3 or th > math.pi-.06: continue
        wa, wb = E[a[1]]['w']/2, E[b[1]]['w']/2; sn, cs = math.sin(th), math.cos(th)
        if th < math.radians(24): 
            if hwy: continue
            ta = tb = min(22, (wa+wb)/max(sn, .2)*.6)
        else:
            rc = 0 if hwy else min(5.5, 2.6+.18*(wa+wb)); c = rc*min(1.6, math.tan((math.pi-th)/2))
            ta, tb = (wb+wa*cs)/sn+c, (wa+wb*cs)/sn+c
        T[q] = max(T[q], min(26, ta)); T[(q+1) % m] = max(T[(q+1) % m], min(26, tb))
    for (_, i, s), t in zip(D, T): E[i]['t'][s] = max(t, cr[n]+3.2 if cr[n] else 0)
for e in M:
    a, b = e['t']; mxs = e['L']*.96
    if a+b > mxs: f = mxs/(a+b); e['t'] = [a*f, b*f]
tick('trims')
# --- elevation solve
off = 0
vid = {}
def V(key):
    if key not in vid: vid[key] = len(vid)
    return vid[key]
for i, e in enumerate(E):
    n = len(e['P']); e['v'] = np.array([V(('n', e['a']))]+[V((i, j)) for j in range(1, n-1)]+[V(('n', e['b']))])
# service ends touching a street mid-block: tie to it later
NV = len(vid); dem = np.zeros(NV); wt = np.zeros(NV); cnt = np.zeros(NV); free = np.zeros(NV, bool); solid = np.zeros(NV, bool)
Ds = H.copy()
for e in E:
    y = samp(Ds, e['P'][:, 0], e['P'][:, 1]); dem[e['v']] = y
    f = e['br'] or e['tu']
    if f: free[e['v'][1:-1]] = True
    else: solid[e['v']] = True
free |= ~solid
wt = np.where(free, 1e-4, 1.)
rw, cl, vl = [], [], []; rhs = []; nr = 0
def row(ix, co, r=0.):
    global nr
    for a, b in zip(ix, co): rw.append(nr); cl.append(a); vl.append(b)
    rhs.append(r); nr += 1
def bend(v0, v1, v2, h1, h2, lam):
    h1, h2 = max(h1, 2), max(h2, 2); s = lam*min(h1, h2); row((v0, v1, v2), (s/h1, -s/h1-s/h2, s/h2))
LAM = {0: 9, 1: 6, 2: 7, 3: 3.5, 4: 3, 5: 2.5, 6: 1.8, 7: 1, 8: .6, 9: 1.2, 10: 1}
for e in E:
    v, s = e['v'], e['s']; lam = LAM[e['k']]*(3 if e['br'] or e['tu'] else 1)
    for j in range(1, len(v)-1): bend(v[j-1], v[j], v[j+1], s[j]-s[j-1], s[j+1]-s[j], lam)
for n in range(NN):
    L = inc[n]; ds = [dirout(E[i], s) for i, s in L]; done = set()
    pr = sorted((ds[a]@ds[b], a, b) for a in range(len(L)) for b in range(a))
    for c, a, b in pr:
        if c > -.8: break
        ea, sa_ = E[L[a][0]], L[a][1]; eb, sb = E[L[b][0]], L[b][1]
        va, vb = (ea['v'], eb['v']); lam = max(LAM[ea['k']], LAM[eb['k']]) if ea['k'] <= 2 or ea['br'] or eb['br'] else 1.5
        i1, i2 = (1, 0) if sa_ == 0 else (-2, -1); j1 = 1 if sb == 0 else -2
        bend(va[i1], va[i2], vb[j1], abs(ea['s'][i1]-ea['s'][i2]), abs(eb['s'][j1]-eb['s'][0 if sb == 0 else -1]), lam)
# grade separation between crossing roads
SL = []; SR = []
for i, e in enumerate(E):
    if e['k'] >= 8: continue
    for j in range(len(e['P'])-1): SL.append(shapely.LineString(e['P'][j:j+2])); SR.append((i, j))
stre = STRtree(SL); a, b = stre.query(SL, predicate='crosses')
lay = lambda e: (int(num(e['d'].get('layer', '').lstrip('-'), 0))*(-1 if e['d'].get('layer', '').startswith('-') else 1)) or (1 if e['br'] else -1 if e['tu'] else 0)
pairs = []
for x, y in zip(a, b):
    if x >= y: continue
    (i, j), (k, l) = SR[x], SR[y]
    if i == k or len({E[i]['a'], E[i]['b']} & {E[k]['a'], E[k]['b']}): continue
    A, B2 = E[i], E[k]; la, lb_ = lay(A), lay(B2)
    if la == lb_: continue
    if la < lb_: i, j, k, l = k, l, i, j; A, B2 = B2, A
    p = SL[x].intersection(SL[y])
    if p.geom_type != 'Point': continue
    f = np.hypot(p.x-A['P'][j][0], p.y-A['P'][j][1])/max(.1, A['s'][j+1]-A['s'][j]); g = np.hypot(p.x-B2['P'][l][0], p.y-B2['P'][l][1])/max(.1, B2['s'][l+1]-B2['s'][l])
    pairs.append((A['v'][j], A['v'][j+1], f, B2['v'][l], B2['v'][l+1], g))
tick('unknowns', NV, 'grade separations', len(pairs))
pickle.dump({k: globals()[k] for k in 'E inc npos NN sig cr circ nd vid NV rw cl vl rhs nr wt dem pairs'.split()}, open(RAW+'/net_a.pkl', 'wb')); tick('stage a saved')
