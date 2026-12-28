#!/usr/bin/env python3
"""Stage 7b - lay out the road paint at the city's official sizes.

Where the 2024 aerial photo shows a line, a crosswalk or a stop bar (paint.py), it goes exactly there. Where trees, shade or an
elevated line hide the street, the same street one block on, OpenStreetMap and the official drawings (NYC DOT "Typical Pavement
Markings & Geometry", May 2024) decide, in that order. Every size below comes from those drawings.

Input   data/work/{props,paint,osm}.pkl      Output   data/work/props.pkl (its road marks replaced), data/work/lanes.pkl
Marks   (type, x0, y0, x1, y1, w, v), tile-local metres. type+64 = painted on a bridge deck instead of the ground.
 0 white line, w cm           1 dashed lane line, v = place in the 40 ft rhythm /255   2 double yellow     6 single yellow, w cm
 3 green lane, w dm           4 stop bar, w cm      5 arrow or word, w cm, v = which   7 short dotted line, w cm
10 crosswalk bars, w dm (depth along the street), v = slant*100+128   11 the same as two lines   12 vent grate   13 speed hump   14 red lane, w dm"""
import collections, pickle, sys, time, multiprocessing as mp
import numpy as np, shapely
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
import paint as A
from common import *
from dem import B4
X0, Y0 = B4[:2]; IN = .0254; FTm = .3048; LINE = 4*IN; DBL = 12*IN; DASH, PER = 10*FTm, 40*FTm; BAR, BARP = 12*IN, 3*FTm; STOPW = 24*IN; BACK = 10*FTm; PARK = 8*FTm; KERB = 18*IN
SYM = dict(S=0, R=1, L=2, SL=3, SR=4, LR=5, SLR=6, YIELD=7, STOP=8, ONLY=9, BUS=10, BIKE=11, CHEV=12, SCHOOL=13)
SIZE = {0: (8, 2.9), 1: (8, 5.3), 2: (8, 5.3), 3: (8, 6), 4: (8, 6), 5: (8, 6.6), 6: (8, 7), 7: (3, 8), 8: (8, 6), 9: (8, 6), 10: (8, 5), 11: (6, 3.34), 12: (3.4, 3.34), 13: (8, 8)}      # feet: height along the lane, width
G = A.G; t0 = time.time(); log = lambda *a: print(f'{time.time()-t0:5.0f}s', *a, flush=True)
SURF, HWY = {1}, {2, 3, 9, 13}
class Seg:
    """a street segment as a straight strip: s metres along, t metres right of the digitised direction"""
    def __init__(o, c):
        x, y = A.frame(c); m = A.NT//2; o.p = np.c_[x[:, m], y[:, m]]; o.nr = np.c_[x[:, -1]-x[:, m], y[:, -1]-y[:, m]]/A.HT; o.n = len(o.p)*A.DS; o.N = len(o.p)
    def w(o, s, t):
        s, t = np.broadcast_arrays(np.asarray(s, float), np.asarray(t, float)); q = np.clip(s/A.DS, 0, o.N-1.001); i = q.astype(int); f = (q-i)[..., None]; p = o.p[i]*(1-f)+o.p[np.minimum(i+1, o.N-1)]*f; r = o.nr[i]; u = np.stack([-r[..., 1], r[..., 0]], -1); e = (s-np.clip(s, 0, (o.N-1)*A.DS))[..., None]
        return p+u*e+r*t[..., None]
    def u(o, s): i = int(np.clip(s/A.DS, 0, o.N-1)); r = o.nr[i]; return np.array([-r[1], r[0]])
# ------------------------------------------------------------------------------------------------ what each street has
def prep():
    st = A.prep(); G['P'] = pickle.load(open(WORK/'paint.pkl', 'rb')); names = pickle.load(open(WORK/'props.pkl', 'rb'))['names']; G['names'] = names; O = pickle.load(open(WORK/'osm.pkl', 'rb')); log('loaded')
    def pts(f): a = [(lo, la) for lo, la, t in O['nodes'] if f(t)]; return np.c_[ll2xy([p[0] for p in a], [p[1] for p in a])]
    G['sig'] = cKDTree(pts(lambda t: t.get('highway') == 'traffic_signals' or t.get('crossing') == 'traffic_signals')); G['stop'] = pts(lambda t: t.get('highway') == 'stop'); G['stopt'] = cKDTree(G['stop'])
    xw = []; xk = []; tw = []
    for i, c, t in O['ways']:
        if t.get('footway') == 'crossing':
            k = t.get('crossing:markings', t.get('crossing'))
            if k in ('no', 'unmarked', None): continue
            xw.append(shapely.linestrings(np.c_[ll2xy(*np.array(c).T)])); xk.append(k)
        elif 'highway' in t and any(k.startswith('turn:lanes') for k in t): tw.append((np.c_[ll2xy(*np.array(c).T)], t))
    G['xw'], G['xk'], G['xt'], G['tw'] = np.array(xw, object), xk, shapely.STRtree(xw), tw; G['twt'] = shapely.STRtree([shapely.linestrings(c) for c, t in tw])
    g, d = geoms('transport', ['feat_code']); G['rail'] = shapely.STRtree(shapely.make_valid(g[np.isin(np.array(d['feat_code']), ['2320', '2340'])])); log('osm', len(xw), 'crossings', len(tw), 'ways with turn lanes')
    g, d = geoms('buslanes', ['lane_type', 'lane_color', 'direction']); k = [j for j, q in enumerate(g) if not q.is_empty]; G['bl'] = [(d['lane_type'][j], d['lane_color'][j] == 'Red', {'NB': (0, 1), 'SB': (0, -1), 'EB': (1, 0), 'WB': (-1, 0)}.get(d['direction'][j][:2], (0, 0))) for j in k]; G['blt'] = shapely.STRtree([g[j] for j in k])
    G['one'] = [i for i, s in enumerate(st) if s['rt'] in SURF | HWY and s['dir'] != 3 and not is_alley(names[s['name']])]; one = set(G['one']); nd = collections.defaultdict(list)
    for i in G['one']:
        c = st[i]['c']; L = float(np.hypot(*np.diff(c, axis=0).T).sum()); st[i]['L'] = L
        for e, q in ((0, c), (1, c[::-1])): v = q[min(1, len(q)-1)]-q[0]; nd[(round(q[0][0]), round(q[0][1]))].append((i, e, float(np.arctan2(v[1], v[0]))))
    G['nd'] = nd; ends(st); looks(st); return st
def is_alley(n): return any(k in n for k in ('ALLEY', 'DRIVEWAY', 'UNNAMED', 'PED ', 'PEDESTRIAN', ' PATH', 'BIKE', 'GREENWAY'))
def ends(st):
    """for both ends of every segment: is it a junction, what controls it, where is the crosswalk"""
    E = G['E'] = {}; nms = G['names']; nstop = 0
    for key, arms in G['nd'].items():
        p = np.array(key, float); sg = bool(G['sig'].query_ball_point(p, 21)); near = G['stopt'].query_ball_point(p, 30); surf = [a for a in arms if st[a[0]]['rt'] == 1]; on = {}
        for q in near:                                     # which approach the mapped stop sign stands on
            z = G['stop'][q]; b = None
            for i, e, a in surf:
                d = z-p; u = np.array([np.cos(a), np.sin(a)]); al, ac = d@u, abs(d@[-u[1], u[0]])
                if al > 1.5 and ac < 4 and (b is None or ac < b[0]): b = (ac, i, e)
            if b: on[b[1], b[2]] = 1
        for i, e, a in arms:
            s = st[i]; oth = [(j, f, b) for j, f, b in arms if (j, f) != (i, e)]; x = [(j, abs(np.sin(b-a)), np.cos(b-a)) for j, f, b in oth]; cross = [(j, q) for j, q, c in x if q > .42]; r = dict(j=0, ctl=0, kd=0., xw=None, dead=not oth)
            if s['rt'] != 1: cross = [(j, q) for j, q in cross if st[j]['rt'] == 1 and st[j]['lv'] == (13, 13) and s['lv'] == (13, 13)]      # an expressway or ramp that ends at a street corner
            if cross and (len(oth) > 1 or cross[0][1] > .8):
                r['j'] = 1; r['side'] = len(cross); r['kd'] = max((st[j]['w'] or 9)/2/max(q, .5) for j, q in cross)+.3; inc = s['dir'] == 0 or (s['dir'] == 1) == (e == 1); r['inc'] = inc
                P = G['P'].get(i) or {}; sb = [b for b in P.get(f's{e}', []) if b[0] > .5 and b[3] < 26 and b[1] in ((0,) if s['dir'] else (1 if e else -1,))]; vis = P.get('vis', 0) > .55
                if sg: r['ctl'] = 1
                elif (i, e) in on or near and not on: r['ctl'] = 2
                elif sb and sb[0][0] > (.62 if near else .72) and inc: r['ctl'] = 2; nstop += 1
                r['bar'] = sb[0] if sb and inc else None
            E[i, e] = r
    log('ends', len(E), 'junction approaches', sum(r['j'] for r in E.values()), 'signals', sum(r['ctl'] == 1 for r in E.values()), 'stops', sum(r['ctl'] == 2 for r in E.values()), 'stops read only from the photo', nstop)
def looks(st):
    """centre line and lane lines of every segment, the hidden ones filled from their neighbours"""
    P = G['P']; C = G['C'] = {}; V = {}
    for i in G['one']:
        s = st[i]; r = P.get(i) or {}; L = s['L']; q = np.linspace(.1, .9, 7); ln = shapely.linestrings(s['c']); pt = [ln.interpolate(k, normalized=True) for k in q]; el = np.mean([len(G['rail'].query(z, predicate='intersects')) > 0 for z in pt]) if s['rt'] == 1 else 0.
        vis = r.get('vis', 0.)*(el < .35) if 'lo' in r else 0.; w = r['hi']-r['lo'] if 'lo' in r else (s['w'] or 9.); own = vis > .5 and L > 24
        ya, yw = r.get('ya', 0.), r.get('yw', 0.); e = np.clip((ya-2.6)*.8+(yw-9)*.16, -3, 3)*min(1, L/45)*(vis if own or L <= 24 and vis > .5 else vis*.3) if 'ya' in r else 0.
        V[i] = e; C[i] = dict(el=float(el), vis=float(vis), w=w, own=own, e=float(e), wl=[])
    # neighbours: the same street carrying straight on
    NB = G['NB'] = collections.defaultdict(list)
    for arms in G['nd'].values():
        for i, e, a in arms:
            for j, f, b in arms:
                if j != i and st[i]['name'] == st[j]['name'] and np.cos(a-b) < -.75 and (st[i]['dir'] == 0) == (st[j]['dir'] == 0) and st[i]['rt'] == st[j]['rt']: NB[i].append((j, 1 if e != f else -1))
    def ring(i, n):                                        # neighbours up to n steps away, with their direction
        seen = {i: 1}; fr = [i]
        for k in range(n):
            nx = []
            for a in fr:
                for b, q in NB[a]:
                    if b not in seen: seen[b] = seen[a]*q; nx.append(b)
            fr = nx
        return [(j, q) for j, q in seen.items() if j != i]
    yes = 0
    for i in G['one']:
        s, c = st[i], C[i]
        if s['dir'] != 0 or s['rt'] != 1 and (P.get(i) or {}).get('div', 0) > .4: c['yellow'] = False; continue
        near = ring(i, 3); nb = np.average([V[j] for j, _ in near], weights=[st[j]['L'] for j, _ in near]) if near else 0.; pr = np.clip((c['w']-10.4)*.45, -1.4, 1.4)
        c['yellow'] = bool(c['e']+nb*(.6 if c['own'] else 1.3)+pr*(.45 if c['own'] else 1.) > 0) and (P.get(i) or {}).get('div', 0) < .5 and c['w'] > 6.4; yes += c['yellow']
    log('two-way streets', sum(st[i]['dir'] == 0 for i in G['one']), 'with a yellow centre line', yes)
    # white lines
    for i in G['one']:
        r, c, s = P.get(i) or {}, C[i], st[i]
        if 'lo' not in r or not c['own']: continue
        ym = float(np.median([a[1] for a in r['yl']])) if c['yellow'] and r.get('yl') else None; lo, hi = r['lo'], r['hi']; c['lo'], c['hi'] = lo, hi; c['yt'] = ym
        for t, sh, lng, con, a, b, ph, ps in r.get('wl', []):
            if ym is not None and abs(t-ym) < .75: continue
            if min(t-lo, hi-t) < (.5 if s['rt'] == 1 else .25): continue
            dash = (ps > .28 or con > 22 and .16 <= sh <= .42 and lng < .3 and b-a > .6*s['L']) and lng < .55 and sh < .5; solid = lng > .5 and sh > .4 or sh > .6
            if solid and (con < 12 and sh < .75 or b-a < 7): continue
            if solid: k = 0
            elif dash and min(t-lo, hi-t) > 2.7: k = 1
            else: continue
            c['wl'].append([t, k, ph if ps > .28 else None, a, b, sh, 1.])
        z = c['wl']; c['wl'] = [q for q in z if q[1] == 0 or not any(p is not q and abs(p[0]-q[0]) < 2.2 and (p[1] == 0 or p[5] > q[5]) for p in z)]      # one lane line per lane, never two side by side
    # weak or hidden lines that both the street before and after have
    add = {}
    for i in G['one']:
        c, s = C[i], st[i]; near = ring(i, 2 if c['own'] else 4); src = [(j, q) for j, q in near if C[j]['own'] and abs(C[j]['w']-c['w']) < 1.3]
        if not src: continue
        mid = lambda j: (C[j]['lo']+C[j]['hi'])/2; r = P.get(i) or {}; me = (r['lo']+r['hi'])/2 if 'lo' in r else 0.; vote = collections.Counter(); keep = {}
        for j, q in src[:6]:
            for t, k, *_ in C[j]['wl']: o = (t-mid(j))*q; b = round(o/.6); hit = next((z for z in keep if abs(keep[z][0]-o) < .6 and keep[z][1] == k), None); z = hit if hit is not None else (b, k); keep.setdefault(z, (o, k)); vote[z] += 1/min(6, len(src))
        o = []
        for z, v in vote.items():
            t = keep[z][0]+me; k = keep[z][1]
            if any(abs(q[0]-t) < .9 for q in c['wl']+o): continue
            if c['own']:
                hint = [q for q in r.get('wl', []) if abs(q[0]-t) < .5]
                if v < .5 or not hint or hint[0][1] < .15: continue
                h = hint[0]; o.append([h[0], k, h[6] if h[7] > .28 else None, 0, 1e9, h[1], .6])
            elif v >= .5: o.append([t, k, None, 0, 1e9, 0., .4])
        add[i] = o
    n = 0
    for i, o in add.items(): C[i]['wl'] += o; n += len(o)
    for i in G['one']: C[i]['wl'].sort(key=lambda q: q[0])
    log('white lines read', sum(len(C[i]['wl']) for i in G['one'])-n, 'filled from the next block', n)
# ------------------------------------------------------------------------------------------------ geometry, area by area
def path(r, yt, n):
    """the photographed centre line as a smooth t(s)"""
    y = np.array(r['yl']); s, t, e = y.T; g = e > 3.2
    if g.sum() < 8 or g.mean() < .25: return lambda q: np.full(np.shape(q), yt)
    s, t = s[g], t[g]; md = ndi.median_filter(t, 15, mode='nearest'); ok = np.abs(t-md) < .35; s, t = s[ok], ndi.gaussian_filter1d(t[ok], 5, mode='nearest')
    if len(s) < 6: return lambda q: np.full(np.shape(q), yt)
    if np.ptp(t) < .3: m = float(np.median(t)); c = np.polyfit(s, t, 1) if np.ptp(s) > n*.5 else (0., m); return lambda q: np.clip(np.polyval(c, q), t.min(), t.max())
    return lambda q: np.interp(q, s, t)
def lay(i, road, med, ox, oy):
    st = G['st']; s = st[i]; c = G['C'][i]; r = G['P'].get(i) or {}; S = Seg(s['c']); n = S.n; dk = 64 if s['lv'] != (13, 13) else 0; Q = A.Q; N = road.shape[0]; out = []; D = s['dir']; surf = s['rt'] == 1
    if n < 3: return out, None
    def at(M, w): a = ((w[..., 1]-oy)*Q).astype(int); b = ((w[..., 0]-ox)*Q).astype(int); ok = (a >= 0) & (a < N) & (b >= 0) & (b < N); return np.where(ok, M[np.clip(a, 0, N-1), np.clip(b, 0, N-1)], False)
    # kerbs: from the reader, else measured here
    TT = np.arange(-22, 22.01, .1); mm = len(TT)//2
    def runs(sf):
        """roadway stretches across the street along the slanted line sf(t)"""
        on = at(road, S.w(sf(TT), TT)); lab, k = ndi.label(on); return [(TT[a[0]], TT[a[-1]]) for a in (np.nonzero(lab == q)[0] for q in range(1, k+1)) if len(a) > 18], on
    if 'lo' in r: lo, hi = r['lo'], r['hi']
    else:
        z = [runs(lambda t, q=q: np.full(np.shape(t), q))[0] for q in np.linspace(n*.25, n*.75, 5)]; z = [min(k, key=lambda a: 0 if a[0] < 0 < a[1] else min(abs(a[0]), abs(a[1]))) for k in z if k]
        if not z: return out, None
        lo, hi = float(np.median([a[0] for a in z])), float(np.median([a[1] for a in z]))
    if surf and s['w'] and hi-lo > max(s['w']*1.55, s['w']+5) and not (D == 0 and s['w'] > 14): return out, None     # shares its roadway with a bigger street, which carries the paint
    if not surf and n > 40:                                # the city's centre line wanders across a highway's pavement: move it back over the middle, so paint and drivers follow the road
        def drift(q):
            m = min(runs(lambda t: np.full(np.shape(t), q))[0], key=lambda a: abs(a[0]-lo)+abs(a[1]-hi), default=None)
            if m is None: return np.nan
            a, b = m[0]-lo, m[1]-hi; v = (a+b)/2 if abs(a-b) < 1.2 else a if abs(a) < abs(b) else b
            return v if abs(v) < 4 else np.nan
        qs = np.linspace(3, n-3, max(5, int(n/6))); dv = np.array([drift(q) for q in qs]); ok = np.isfinite(dv)
        if ok.mean() > .5:
            dv = np.interp(qs, qs[ok], dv[ok]); dv = ndi.gaussian_filter1d(ndi.median_filter(dv, 5, mode='nearest'), 1.6, mode='nearest'); room = np.interp(np.minimum(qs, n-qs), [0, 30], [1.6, 3.6]); dv = np.clip(dv, -room, room)
            if np.abs(dv).max() > .3: z = np.r_[np.arange(0, n-2, 4.), n]; c2 = shapely.get_coordinates(shapely.linestrings(S.w(z, np.interp(z, qs, dv))).simplify(.05)); G.setdefault('bend', {})[i] = c2; S = Seg(c2); n = S.n
    W = hi-lo; mid = (lo+hi)/2; pk = s['pk']; div = r.get('div', 0.); pR, pL = (PARK if pk >= 1 else .3), (PARK if pk >= 2 else .3)
    if W < 3 or W > 40: return out, None
    yellow = c['yellow'] and D == 0; yt = c.get('yt'); yt = mid if yt is None or not lo+2.2 < yt < hi-2.2 else yt; yf = path(r, yt, n) if yellow and c['own'] and r.get('yl') else (lambda q: np.full(np.shape(q), yt)); cen = yt if yellow else mid
    # ---- both ends: crosswalk, stop bar, where the long lines stop
    lim = {}; bars = {}; zeb = {}
    for e in (0, 1):
        E = G['E'].get((i, e), dict(j=0, ctl=0, kd=0.)); lim[e] = lambda t, g=0.: np.zeros(np.shape(t))-.02
        if not E['j']: continue
        sg = -1 if e else 1; at_ = lambda d, e=e: d if e == 0 else n-d; x = r.get(f'x{e}'); far = min(30, n*.62); X = None
        good = x and c['el'] < .35 and x[0] > 15 and x[0] > 2.4*x[1] and 1.7 < x[5]-x[4] < 7.5 and x[4] < far and abs(x[2]) < 1.35 and .8 < x[3] < 1.1
        ow = None
        for z in G['xt'].query(shapely.linestrings(S.w(np.linspace(at_(0), at_(min(far, n)), 8), 0.)), predicate='intersects'):
            g = G['xw'][z]; l = shapely.get_coordinates(g); q = shapely.intersection(g, shapely.linestrings(S.w(np.linspace(at_(0), at_(min(far, n)), 8), 0.)))
            if q.is_empty or q.geom_type != 'Point': continue
            p = np.array([q.x, q.y]); a = S.w(at_(0), 0.); d = abs((p-a)@S.u(at_(1.))); v = l[-1]-l[0]; u = S.u(at_(d)); nr = np.array([u[1], -u[0]]); ds, dt = v@u*sg, v@nr
            if abs(dt) < 1 or abs(ds/dt) > 1.3: continue
            if ow is None or abs(d-E['kd']-2) < abs(ow[0]-E['kd']-2): ow = (float(d), float(ds/dt), G['xk'][z])
        if good: X = (max(x[4], 0), x[5], x[2], x[6], 11 if ow and ow[2] == 'lines' and x[0] < 22 else 10, x[0]); b = min(max(X[1]-X[0], 2.44), 5.2); m_ = (X[0]+X[1])/2; X = (m_-b/2, m_+b/2, *X[2:])
        elif ow: X = (ow[0]-1.6, ow[0]+1.6, ow[1], None, 11 if ow[2] == 'lines' else 10, 9.)
        elif E['ctl'] == 1 and n > 24 and c['vis'] < .5: X = (E['kd']+.6, E['kd']+3.65, 0., None, 10, 5.)
        k = 0.
        if X:
            a, b, k, ph, ty, sc = X; f = lambda t, d=(a+b)/2, k=k: at_(d+k*t); rr, _ = runs(f); m = min(rr, key=lambda q: 0 if q[0] <= cen <= q[1] else min(abs(q[0]-cen), abs(q[1]-cen)), default=None)
            if m and m[0] <= cen <= m[1]: m = (max(m[0], lo-2.4), min(m[1], hi+2.4))      # not round the corner into the next street
            if m and (m[0]-1 < cen < m[1]+1 or div > .3 and min(abs(m[0]-cen), abs(m[1]-cen)) < 6):
                use = [m]
                if D == 0:                                 # a divided avenue: carry on across the median
                    for q in sorted(rr, key=lambda q: abs(q[0]+q[1])):
                        if q[0] < m[1] and q[1] > m[0]: continue
                        z = use[0][0]-q[1] if q[1] <= use[0][0] else q[0]-use[-1][1]; g0, g1 = (q[1], use[0][0]) if q[1] <= use[0][0] else (use[-1][1], q[0])
                        if 0 <= z < 7 and at(med, S.w(f(np.linspace(g0, g1, 9)[1:-1]), np.linspace(g0, g1, 9)[1:-1])).mean() > .6: use = sorted(use+[q])
                for A_, B_ in use:
                    B_ = min(B_, A_+34); a1, b1 = A_+KERB*.8, B_-KERB*.8
                    if b1-a1 < 2: continue
                    if ph is not None: P_ = BARP; o = -ph/(2*np.pi)*x[3]; mt = (a1+b1)/2; c0 = o+round((mt-o)/x[3])*x[3]; j0 = np.ceil((a1+BAR/2-c0)/P_); st0 = c0+j0*P_-BAR/2; nb = int((b1-st0-BAR)//P_)+1
                    else: nb = int((b1-a1-BAR)//BARP)+1; st0 = (a1+b1)/2-((nb-1)*BARP+BAR)/2
                    if nb < 2: continue
                    en = st0+(nb-1)*BARP+BAR; q0, q1 = S.w(f(st0), st0), S.w(f(en), en); u = S.u(f(mid)); l = q1-q0; sk = np.arctan2(l[0]*u[1]-l[1]*u[0], l[0]*u[0]+l[1]*u[1]) if ty == 10 else np.pi/2
                    zeb.setdefault(e, []).append((ty | dk, *q0, *q1, (b-a), float(np.pi/2-abs(sk))*np.sign(sk) if ty == 10 else 0., sc, *u))
                bk = b
            else: X = None
        if not X: bk = max(E['kd'], .5) if E['kd'] < n*.6 else n*.3
        kc = np.clip(k, -1.3, 1.3); ctl = E['ctl'] and E.get('inc'); gap = BACK if X else 1.22; sb = E.get('bar'); d_ = None
        if ctl and n > 12:
            d_ = bk+gap; ks = kc
            if sb and bk+.6 < sb[3]+(sb[2]-kc)*cen*0 < bk+9.5: d_ = sb[3]; ks = sb[2] if abs(sb[2]) > .06 else 0.; ks = ks if abs(ks) > .03 or abs(kc) < .2 else ks
            if d_ > n*.7: d_ = None
        if d_ is not None:
            side = (1 if e else -1) if D == 0 else 0
            t0_, t1_ = (yf(at_(d_))+.2 if yellow else mid+.25, hi-pR) if side > 0 else (lo+pR if pk < 2 else lo+pL, (yf(at_(d_)) if yellow else mid)-.2-(0 if yellow else .05)) if side < 0 else ((lo+pL, hi-pR) if D == 1 else (lo+pR, hi-pL))
            t0_, t1_ = float(t0_), float(t1_)
            if t1_-t0_ > 1.6:
                fb = lambda t, d=d_, k=ks: at_(d+k*(t-(0 if sb and d == sb[3] else 0))); rr, _ = runs(fb); m = [(max(q[0]+.15, t0_), min(q[1]-.15, t1_)) for q in rr if min(q[1], t1_)-max(q[0], t0_) > 1.6]
                for a1, b1 in m: q0, q1 = S.w(fb(a1), a1), S.w(fb(b1), b1); out.append(('L', 4 | dk, np.array([q0, q1]), 61, 0.)); bars[e] = (d_, ks, a1, b1)
        base = (d_-STOPW/2-.0, ks) if d_ is not None else (bk+.7, kc) if X else (bk, 0.)
        if not X and not E['ctl'] and yellow and r.get('yl') and c['own']:             # the centre line may run straight past a side street
            yy = [q[2] for q in r['yl'] if (q[0] if e == 0 else n-q[0]) < E['kd']+1]
            if len(yy) > 3 and np.mean(yy) > (4.2 if E.get('side', 2) > 1 else 2.4): base = (0., 0.)
        lim[e] = lambda t, g=0., b=base: b[0]+b[1]*np.asarray(t, float)+g
    def cut(tf, ty, w, a=None, b=None, ph=None, solid=()):
        """one long line following t = tf(s), kept on the roadway, cut into clean pieces"""
        s0 = float(lim[0](tf(np.array([2.]))[0])); s1 = n-float(lim[1](tf(np.array([n-2.]))[0])); s0 = max(s0, a) if a is not None and a > s0+8 else s0; s1 = min(s1, b) if b is not None and b < s1-8 else s1
        if s1-s0 < 1.6: return
        q = np.arange(s0, s1+.01, .5); q[-1] = s1; t = tf(q); on = at(road, S.w(q, t)); on = ndi.binary_closing(np.r_[True, on, True], np.ones(3))[1:-1] if dk == 0 else ndi.binary_closing(np.r_[on[:1], on, on[-1:]], np.ones(25))[1:-1]; lab, k = ndi.label(on)
        for j in range(1, k+1):
            z = np.nonzero(lab == j)[0]
            if len(z) < 4: continue
            for a_, b_, ty_ in split(q[z[0]], q[z[-1]], ty, solid):
                if b_-a_ < .8: continue
                m = max(2, int((b_-a_)/2)+1); v = np.linspace(a_, b_, m); pt = S.w(v, tf(v)); g = shapely.get_coordinates(shapely.linestrings(pt).simplify(.025)); out.append(('L', ty_ | dk, g, round(w*100), (a_-(ph or 0.)) % PER if ty_ == 1 else 0.))
    def split(a, b, ty, solid):
        if ty != 1 or not solid: return [(a, b, ty)]
        o = []; a0, b0 = a, b
        if 0 in solid and b-a > 26: o.append((a, a+30*FTm, 0)); a0 = a+30*FTm
        if 1 in solid and b-a > 26: o.append((b-30*FTm, b, 0)); b0 = b-30*FTm
        return o+[(a0, b0, 1)]
    flat = lambda v: (lambda q: np.full(np.shape(q), v))
    room = n-float(lim[0](cen))-float(lim[1](cen))
    if G['E'].get((i, 0), {}).get('j') and G['E'].get((i, 1), {}).get('j') and room < 9:                # the short piece between the two halves of a wide crossing stays bare
        for e, z in zeb.items(): out += [('Z', *q, i) for q in z]
        return [q for q in out if q[0] == 'Z'], None
    lanes = None
    if surf:
        if yellow: cut(yf, 2, DBL)
        wl = [list(q) for q in c['wl'] if lo+.5 < q[0] < hi-.5]
        if yellow:                                         # a white line cannot sit on the yellow one where that swings over for a turn bay
            v = np.linspace(3, n-3, 40); yv = yf(v); wl = [q for q in wl if (np.abs(yv-q[0])[(v >= q[3]) & (v <= q[4])] < .7).mean() < .3] if n > 8 else wl
        # bike lanes: a pair of lines 4 to 7 ft apart, green where the photo is green
        bike = []; bk_ = s['bike'] in (1, 2, 5, 6, 8, 9, 11); gr = r.get('green') if c['own'] else None
        if bk_ or gr:
            so = [q for q in wl if q[1] == 0]
            for a, b in zip(so[:-1], so[1:]):
                if 1.15 < b[0]-a[0] < 2.5 and not (yellow and a[0] < yt < b[0]) and (not gr or a[0]-.6 < (gr[0]+gr[1])/2 < b[0]+.6): bike.append(((a[0]+b[0])/2, b[0]-a[0]))
            if not bike and gr and 1. < gr[1]-gr[0] < 5: bike.append(((gr[0]+gr[1])/2, max(1.52, min(gr[1]-gr[0]+.1, 3.4))))
            if not bike and not c['own'] and s['bike'] == 2 and W > 9: bike = [(hi-pR-.86, 1.52)]+([(lo+pL+.86, 1.52)] if D == 0 else [])
            if not bike and c['own'] and s['bike'] == 2:                                # one of the two lines read: the other is 5 ft further in
                for q in so:
                    if abs(hi-q[0]-PARK) < .9 and D != 2: bike.append((q[0]-.76, 1.52)); break
                    if abs(q[0]-lo-PARK) < .9 and D != 1: bike.append((q[0]+.76, 1.52)); break
            for t, w in bike:
                for z in (t-w/2, t+w/2):
                    if not any(abs(q[0]-z) < .45 for q in wl): wl.append([z, 0, None, 0, 1e9, 0, .5])
                if gr and gr[0]-.8 < t < gr[1]+.8: cut(flat(t), 3, w/10)
        wl.sort(key=lambda q: q[0])
        # no lane line in sight on a wide avenue that the city counts as four lanes or more: worn, not absent
        if not any(q[1] == 1 for q in wl) and not c['own'] and s['tl'] >= 4 and D == 0 and W > 15:
            for sg_, e_ in ((1, hi-pR), (-1, lo+pL)):
                if abs(e_-cen) > 5.6: wl.append([(cen+e_)/2, 1, None, 0, 1e9, 0, .3])
            wl.sort(key=lambda q: q[0])
        # ---- bus lanes the city publishes for this block (props.py) are laid from the photo's red band when there is one
        rd = r.get('red') if c['own'] else None
        bus = []
        for k in G['blt'].query(shapely.Point(*S.w(n/2, 0.)), predicate='dwithin', distance=5.):
            ty, red, dv = G['bl'][k]; e = S.u(n/2)@np.array(dv); sg_ = (1 if e > 0 else -1) if abs(e) > .15 else 1 if D != 2 else -1
            if any(b[0] == sg_ for b in bus) or W < 6.5: continue
            ed = hi if sg_ > 0 else lo; t = cen+sg_*1.9 if ty == 'Median' else ed-sg_*(1.75 if ty == 'Curbside' else PARK+1.75); w = 3.35
            if rd and 2.4 < rd[1]-rd[0] < 4.6 and abs((rd[0]+rd[1])/2-t) < 2.2: t, w, red = (rd[0]+rd[1])/2, rd[1]-rd[0], True
            if lo+1 < t < hi-1 and not (yellow and abs(t-yt) < w/2): bus.append((sg_, t, w, red, ty))
        if not bus and rd and 2.4 < rd[1]-rd[0] < 4.6: bus = [(1 if (rd[0]+rd[1])/2 > cen else -1, (rd[0]+rd[1])/2, rd[1]-rd[0], True, '')]
        for sg_, t, w, red, ty in bus:
            if red: cut(flat(t), 14, w/10)
            for z in (t-w/2, t+w/2):                       # an 8 in line on the side of the ordinary lanes
                if lo+2 < z < hi-2 and not (yellow and abs(z-yt) < .7):
                    wl = [q for q in wl if abs(q[0]-z) > .8]
                    if (z-t)*sg_ < 0 or ty == 'Offset': wl.append([z, 0, None, 0, 1e9, 0, 2.])
        wl = [q for q in wl if not any(abs(q[0]-b[1]) < b[2]/2-.5 for b in bus)]; wl.sort(key=lambda q: q[0])
        inb = lambda t: any(abs(t-b[0]) < b[1]/2-.2 for b in bike)
        for t, k, ph, a, b, sh, cf in wl:
            if inb(t): continue
            ap = (1 if t > cen else 0) if D == 0 else (1 if D == 1 else 0); cut(flat(t), k, 8*IN if cf == 2. else LINE, a, b, ph, {ap} if G['E'].get((i, ap), {}).get('ctl') else ())
        # lines that only exist on the last stretch: turn bays
        for e in (0, 1):
            if not c['own'] or n < 45 or e not in bars: continue
            for t, sh, lng, con, a, b, ph, ps in r.get(f'w{e}', []):
                if sh > .55 and lng > .7 and con > 14 and bars[e][2]+2.2 < t < bars[e][3]-2.2 and not any(abs(t-q[0]) < 1.3 for q in wl) and not (yellow and abs(t-yt) < 1.6): cut(flat(t), 0, 6*IN, a if e else None, None if e else b);
        # ---- driving lanes, for traffic
        ds = sorted(q[0] for q in wl if q[1] == 1 and not inb(q[0])); so = sorted(q[0] for q in wl if q[1] == 0)
        def side(a, b, right):                             # lane centres between the centre a and the kerb b
            sg_ = 1 if b > a else -1; w = abs(b-a); e_ = w-(pR if right else pL)
            for t, bw in bike:
                o = (t-a)*sg_
                if o > 2.4: e_ = min(e_, o-bw/2)
            for t in so:
                o = (t-a)*sg_
                if w-3.4 < o < w-1.6: e_ = min(e_, o)
            cu = [0.]+[o for o in ((t-a)*sg_ for t in ds) if 2.3 < o < e_-2.2]+[max(e_, 2.6)]; ln = []
            for p, q in zip(cu[:-1], cu[1:]): k = 2 if q-p > 6.3 and s['tl'] >= (4 if D == 0 else 2) else 1; ln += [p+(q-p)*(z+.5)/k for z in range(k)]
            return [a+sg_*o for o in ln]
        if D == 0: fw, bw = side(cen, hi, True), side(cen, lo, True); lanes = (fw, bw)
        else:
            x0, x1 = (lo, hi) if D == 1 else (hi, lo); sg_ = 1 if x1 > x0 else -1; o0 = pL if W > 6 else .2; a = x0+sg_*o0
            for t, bw_ in bike:
                if abs(t-x0) < 5: a = t+sg_*bw_/2
            ln = side(a, x1, True); lanes = (ln, []) if D == 1 else ([], ln)
        # ---- arrows and words
        def sym(code, e, d, t):                            # d metres behind the reference, read by traffic heading for end e
            h, w = (q*FTm for q in SIZE[SYM[code]]); s1 = d if e == 0 else n-d; s0 = d+h if e == 0 else n-d-h
            if not 0 < min(s0, s1) or max(s0, s1) > n: return False
            a, b = S.w(s0, t), S.w(s1, t)
            if not at(road, (a+b)/2): return False
            out.append(('S', 5 | dk, *a, *b, round(w*100), SYM[code])); return True
        for e in (0, 1):
            E = G['E'].get((i, e), {}); ln = lanes[0] if e else lanes[1]
            if e not in bars or not ln: continue
            d_, ks, a1, b1 = bars[e]; tl = turns(S, i, e, D)
            if tl and n > 28:
                L = ln if e else ln; L = sorted(ln, key=lambda t: t if e else -t)
                if len(tl) != len(L): w_ = (b1-a1)/len(tl); L = [a1+w_*(z+.5) for z in range(len(tl))] if e else [b1-w_*(z+.5) for z in range(len(tl))]; L = L if w_ > 2.3 else []
                for t, k in zip(L, tl):
                    if not k or any(abs(t-b[1]) < b[2]/2 for b in bus): continue
                    d = d_+ks*t+4.6
                    if sym(k, e, d, t) and k in ('L', 'R', 'LR') and n > 40 and len(tl) > 1: sym('ONLY', e, d+4.9, t)
            elif E.get('ctl') == 2 and c['own'] and f'b{e}' in r:
                ct, m_, sd = r[f'b{e}']; j = int((d_+ks*ct)/A.DS); f = lambda a, b: float(np.mean(m_[max(0, j+int(a/A.DS)):max(1, j+int(b/A.DS))])) if j+int(b/A.DS) < len(m_) else 0.
                if f(2.6, 6.2) > 13 and f(2.6, 6.2) > f(8., 14.)+8: sym('STOP', e, d_+ks*ct+BACK, min(ln, key=lambda t: abs(t-ct)))
        for sg_, t, w, red, ty in bus:
            q = 24.; fw = sg_ > 0
            while q < n-(26 if fw else 14):                # BUS, then ONLY as the driver reaches it
                for code, o in (('BUS', 0.), ('ONLY', 4.88)): a, b = S.w(q+o, t), S.w(q+o+8*FTm, t); a, b = (a, b) if fw else (b, a); out.append(('S', 5 | dk, *a, *b, 150, SYM[code] if fw else SYM['ONLY' if code == 'BUS' else 'BUS']))
                q += 61.
        # bike symbols: after every junction and along long blocks
        for t, w in bike:
            fw = D == 1 or D == 0 and t > cen; q = 11.
            while q < n-14: a, b = (S.w(q, t), S.w(q+6*FTm, t)); a, b = (a, b) if fw else (b, a); out.append(('S', 5 | dk, *a, *b, 102, SYM['BIKE'])); u = (b-a)/np.hypot(*(b-a)); out.append(('S', 5 | dk, *(b+u*1.2), *(b+u*2.44), 41*2, SYM['S'])); q += 76.
        if s['bike'] in (3, 10) and n > 30:
            for ln, fw in ((lanes[0], 1), (lanes[1], 0)):
                if not ln: continue
                t = max(ln) if fw else min(ln); q = 9. if fw else n-9.
                while 6 < q < n-8: a, b = S.w(q, t), S.w(q+(1.83 if fw else -1.83), t); u = (b-a)/1.83; out.append(('S', 5 | dk, *a, *b, 102, SYM['BIKE'])); out.append(('S', 5 | dk, *(b+u*.2), *(b+u*1.24), 102, SYM['CHEV'])); q += 76. if fw else -76.
    else:                                                  # expressways, bridges and ramps: yellow left edge, white right edge, lane lines
        wl = [q for q in c['wl'] if lo+.3 < q[0] < hi-.3]; so = [q[0] for q in wl if q[1] == 0]; L_, R_ = (lo, hi) if D != 2 else (hi, lo); sg_ = 1 if R_ > L_ else -1; sh = .45 if W < 7 else .6
        ed = lambda b, g: next((t for t in sorted(so, key=lambda t: abs(t-b)) if .25 < abs(t-b) < 4.2), b+g*sh); eR = ed(R_, -sg_); eL = ed(L_, sg_); eL = eL if abs(eR-eL) > 3 else L_+sg_*sh
        cut(flat(eR), 0, 6*IN); cut(flat(eL), 0 if D == 0 else 6, 6*IN); w = abs(eR-eL); ds = sorted(q[0] for q in wl if q[1] == 1 and min(abs(q[0]-eL), abs(q[0]-eR)) > 2.4); nl = max(1, round(w/3.6))
        if D == 0:
            if div < .4 and yellow: cut(yf, 2, DBL)
            nl = max(2, nl)
        if len(ds) < nl-1 and w > 6: ds = [min(eL, eR)+w/nl*(z+1) for z in range(nl-1)]; ph = 0.; ds = [t for t in ds if not (D == 0 and abs(t-cen) < 1.5)]
        for t in ds: ph = next((q[2] for q in wl if q[0] == t and q[2] is not None), 0.); cut(flat(t), 1, LINE, None, None, ph)
        cu = sorted([eL, eR]+ds+([cen] if D == 0 else [])); ln = [(a+b)/2 for a, b in zip(cu[:-1], cu[1:]) if b-a > 2.2]; lanes = ([t for t in ln if t > cen], [t for t in ln if t < cen]) if D == 0 else (ln, []) if D == 1 else ([], ln)
    for e, z in zeb.items(): out += [('Z', *q, i) for q in z]
    return out, lanes and (*lanes, tuple(float(bars[e][0]) if e in bars else 0. for e in (0, 1)))
TURN = {'left': 'L', 'right': 'R', 'through': 'S', 'left;through': 'SL', 'through;left': 'SL', 'right;through': 'SR', 'through;right': 'SR', 'left;right': 'LR', 'left;through;right': 'SLR', 'slight_right': 'R', 'slight_left': 'L', 'merge_to_left': '', 'merge_to_right': '', 'none': '', '': ''}
def turns(S, i, e, D):
    """what OpenStreetMap says is painted in each lane of this approach, left to right as the driver sees it"""
    n = S.n; q = S.w(n-min(14, n/2) if e else min(14, n/2), 0.); u = S.u(n-2 if e else 2.)*(1 if e else -1)
    for z in G['twt'].query(shapely.Point(*q), predicate='dwithin', distance=6.):
        c, t = G['tw'][z]; k = int(np.argmin([shapely.linestrings(c[j:j+2]).distance(shapely.Point(*q)) for j in range(len(c)-1)])); v = c[k+1]-c[k]; v = v/max(np.hypot(*v), 1e-6); d = v@u
        if abs(d) < .9: continue
        one = t.get('oneway') in ('yes', '1', 'true'); a = t.get('turn:lanes') if one and d > 0 else t.get('turn:lanes:forward') if d > 0 else t.get('turn:lanes:backward')
        if a: o = [TURN.get(p.strip(), '') for p in a.split('|')]; return o if any(o) else None
    return None
def job(c):
    from rasterio.features import rasterize; from rasterio.transform import from_origin
    ix = G['jl'][c]; CH, PAD, Q = A.CH, A.PAD, A.Q; ox, oy = c[0]*CH-PAD, c[1]*CH-PAD; N = int((CH+2*PAD)*Q); bx = shapely.box(ox, oy, ox+N/Q, oy+N/Q); tr = from_origin(ox, oy+N/Q, 1/Q, 1/Q)
    def ras(k): g = G['L'][k][G['T'][k].query(bx)]; return rasterize([(q, 1) for q in g if not q.is_empty], out_shape=(N, N), transform=tr, dtype='uint8')[::-1] > 0 if len(g) else np.zeros((N, N), bool)
    med = ras('median'); road = ras('road') & ~med; deck = road | ras('deckr'); o = {}; G['bend'] = {}
    for i in ix:
        try: o[i] = lay(i, road if G['st'][i]['lv'] == (13, 13) else deck, med, ox, oy)
        except Exception as e:
            import traceback; o[i] = ([], None); print('segment', i, repr(e), traceback.format_exc().splitlines()[-3].strip(), flush=True)
    return o, G['bend']
# ------------------------------------------------------------------------------------------------ into the tiles
def pieces(a, b):
    """cut a straight piece at the tile borders: (tile, start, end, metres from a)"""
    d = b-a; L = np.hypot(*d); c = [0., 1.]
    for k, o in ((0, X0), (1, Y0)):
        if abs(d[k]) > 1e-9:
            u, v = sorted(((a[k]-o)/TILE, (b[k]-o)/TILE)); c += [((m*TILE+o)-a[k])/d[k] for m in range(int(np.ceil(u)), int(np.floor(v))+1)]
    c = sorted(set(min(1., max(0., q)) for q in c))
    for p, q in zip(c[:-1], c[1:]):
        if (q-p)*L < .04: continue
        m = a+d*(p+q)/2; yield (int((m[0]-X0)//TILE), int((m[1]-Y0)//TILE)), a+d*p, a+d*q, p*L
CYCLE, WAVE = 60., 11.2                                    # seconds per signal cycle; metres a second (25 mph) that the green travels down an avenue
def phases(st):
    """when each signalled approach turns green: a place 0..127 in the cycle. The nodes of one wide crossing share a controller; along an avenue the
    greens follow each other at the speed limit. (The city does not publish its timings: the plan is ours, the way it works is the city's.)"""
    E, nd = G['E'], G['nd']; key = [k for k, a in nd.items() if any(E[i, e].get('ctl') == 1 for i, e, _ in a)]; id_ = {k: n for n, k in enumerate(key)}; up = list(range(len(key)))
    def f(a):
        while up[a] != a: up[a] = up[up[a]]; a = up[a]
        return a
    end = {(i, e): k for k in key for i, e, _ in nd[k]}
    for (i, e), k in end.items():
        o = end.get((i, 1-e))
        if o is not None and st[i]['L'] < 46: up[f(id_[k])] = f(id_[o])
    grp = collections.defaultdict(list)
    for k in key: grp[f(id_[k])].append(k)
    M = {}; by = collections.defaultdict(list)
    for g, ks in grp.items():
        arms = [(st[i]['w'] or 9)+(3 if st[i]['tl'] >= 4 else 0)+min(st[i]['L'], 60)/60 for k in ks for i, e, a in nd[k]]; al = [(i, e, a) for k in ks for i, e, a in nd[k]]; i, e, a = al[int(np.argmax([w if st[q[0]]['L'] > 30 else w*.3 for w, q in zip(arms, al)]))]; c = np.mean(ks, 0); M[g] = (c, a, st[i]['name']); d = st[i]['dir']; u = np.array([np.cos(a), np.sin(a)])*(1 if e == 0 else -1); by[st[i]['name']].append((c, u*(1 if d == 1 else -1 if d == 2 else 0)))
    ax = {}
    for n, v in by.items():
        C = np.array([c for c, _ in v]); u = np.linalg.svd(C-C.mean(0), full_matrices=False)[2][0] if len(C) > 1 else np.array([1., 0.]); q = float(np.sum([w for _, w in v], 0)@u); ax[n] = u if q >= 0 else -u
    PH = G['PH'] = {}; O = {}
    for g, (c, a, n) in M.items(): O[g] = (-(c@ax[n])/(WAVE*CYCLE)) % 1
    at = lambda g, b: int(round(((O[g]+(0 if abs(np.cos(b-M[g][1])) > .7 else .5)) % 1)*128)) & 127
    for k in key:
        g = f(id_[k])
        for i, e, a in nd[k]: PH[i, e] = at(g, a)
    G['pk'] = cKDTree(np.array(key, float)); G['pa'] = lambda j, b: at(f(j), b); log('signal controllers', len(grp), 'for', len(key), 'junctions')
def signs(st, R):
    """stop signs stand only on the approaches that have to stop: drop the others, add the missing"""
    pr = pickle.load(open(WORK/'props.pkl', 'rb')); E = G['E']; key = list(G['nd']); K = cKDTree(np.array(key, float)); have = set(); drop = add = 0
    for t, r in pr['tiles'].items():
        o = []; og = np.array([X0+t[0]*TILE, Y0+t[1]*TILE])
        for q in r['props']:
            p = np.array(q[1:3], float)+og
            if q[0] == 12:                                 # the lamps of a signal: its place in the cycle, and whether the arm is a long one
                j = G['pk'].query(p)[1]; o.append((*q[:4], (128 if q[4] > 135 else 0) | G['pa'](j, float(np.arctan2(-np.cos(q[3]), np.sin(q[3])))))); continue
            if q[0] != 13: o.append(q); continue
            tv = -np.array([np.cos(q[3]), np.sin(q[3])]); b = None
            for k in K.query_ball_point(p, 24):
                for i, e, a in G['nd'][key[k]]:
                    u = np.array([np.cos(a), np.sin(a)]); d = p-key[k]; al, ac = d@u, d@[u[1], -u[0]]*-1
                    if -(u@tv) < .9 or al < 1 or ac < 1: continue
                    w = abs(ac-(st[i]['w'] or 9)/2)+al*.1
                    if b is None or w < b[0]: b = (w, i, e)
            if b and E[b[1], b[2]].get('ctl') == 2 and (b[1], b[2]) not in have: have.add((b[1], b[2])); o.append(q)
            else: drop += 1
        r['props'] = o
    for (i, e), v in E.items():
        if v.get('ctl') != 2 or not v.get('inc') or (i, e) in have or i not in R or not R[i][1]: continue
        P = G['P'].get(i) or {}; S = Seg(st[i]['c']); hw = (st[i]['w'] or 9)/2; d = R[i][1][2][e] or v['kd']+3; d = min(d, S.n*.6); s_ = d if e == 0 else S.n-d; t_ = P.get('hi', hw)+.55 if e else P.get('lo', -hw)-.55; p = S.w(s_, t_); u = S.u(s_)*(1 if e else -1)
        t = (int((p[0]-X0)//TILE), int((p[1]-Y0)//TILE))
        if t in pr['tiles']: pr['tiles'][t]['props'].append((13, p[0]-X0-t[0]*TILE, p[1]-Y0-t[1]*TILE, float(np.arctan2(-u[1], -u[0])), 0)); add += 1
    log('stop signs kept', len(have), 'dropped', drop, 'added', add); pickle.dump(pr, open(WORK/'props.pkl', 'wb'))
def main():
    st = prep(); only = None; J = collections.defaultdict(list)
    if len(sys.argv) > 1 and ',' in sys.argv[1]: x, y, rad = map(float, sys.argv[1].split(',')); only = (x, y, rad)
    for i in G['one']:
        m = st[i]['c'].mean(0)
        if only and np.hypot(*(m-only[:2])) > only[2]: continue
        J[int(m[0]//A.CH), int(m[1]//A.CH)].append(i)
    G['jl'] = J; R = {}; bend = {}; log(len(J), 'areas')
    with mp.get_context('fork').Pool(4) as p:
        for o, b in p.imap_unordered(job, sorted(J, key=lambda c: -len(J[c]))): R.update(o); bend.update(b)
    log('laid', len(R), 'segments, centre line moved on', len(bend)); Z = []; T = collections.defaultdict(list); cn = collections.Counter()
    for i, (o, _) in R.items(): Z += [q[1:] for q in o if q[0] == 'Z']
    # the two halves of a crossing can both report the same crosswalk: keep the clearer one
    Z.sort(key=lambda z: -z[7]); C = np.array([((z[1]+z[3])/2, (z[2]+z[4])/2) for z in Z]).reshape(-1, 2); K = cKDTree(C) if len(Z) else None; dead = set()
    for k, z in enumerate(Z):
        if k in dead: continue
        a = np.arctan2(z[4]-z[2], z[3]-z[1])
        for j in K.query_ball_point(C[k], 5.):
            if j <= k or j in dead: continue
            q = Z[j]; b = np.arctan2(q[4]-q[2], q[3]-q[1]); d = C[j]-C[k]; ac = abs(d@[-np.sin(a), np.cos(a)])
            if abs(np.sin(a-b)) < .5 and ac < 3.4: dead.add(j)
    Z = [z for k, z in enumerate(Z) if k not in dead]; log('crosswalks', len(Z), 'doubles dropped', len(dead)); poly = []
    for ty, x0, y0, x1, y1, dp, sk, sc, ux, uy, i in Z:
        a, b, u = np.array([x0, y0]), np.array([x1, y1]), np.array([ux, uy])*dp/2; poly.append(shapely.Polygon([a-u, a+u, b+u, b-u])); L = np.hypot(*(b-a)); m = max(1, round(L/BARP)); d = (b-a)/L
        # whole bars per tile, so nothing is painted at another tile's height
        cu = [0]; kk = [(int(((a+d*(L*(q+.17)/m))[0]-X0)//TILE), int(((a+d*(L*(q+.17)/m))[1]-Y0)//TILE)) for q in range(m)]; cu += [q for q in range(1, m) if kk[q] != kk[q-1]]+[m]; per = L/(m-1+BAR/BARP) if m > 1 else L
        for p, q in zip(cu[:-1], cu[1:]): t = kk[p]; o = np.array([X0+t[0]*TILE, Y0+t[1]*TILE]); a_, b_ = a+d*per*p-o, a+d*min(L, per*(q-1)+BAR if q == m else per*q)-o; T[t].append((ty, *a_, *b_, min(255, dp*10), np.clip(sk*100+128, 0, 255)))
        cn['crosswalk']+=1
    tr = shapely.STRtree(poly) if poly else None; shapely.prepare(np.array(poly, object)) if poly else None
    main_ = [i for i in R if st[i]['rt'] in (2, 3) and st[i]['w']]; mp_ = np.array([shapely.linestrings(bend.get(i, st[i]['c'])).buffer(st[i]['w']/2-.1, cap_style='flat') for i in main_], object); mt = shapely.STRtree(mp_) if len(mp_) else None; shapely.prepare(mp_) if len(mp_) else None
    def offmain(g, i):                                     # a ramp's own lines stop where it joins the highway
        hit = [h for h in mt.query(shapely.linestrings(g), predicate='intersects') if st[main_[h]]['lv'] == st[i]['lv'] or set(st[main_[h]]['lv']) & set(st[i]['lv'])] if mt is not None else []
        yield from cutout(g, hit, mp_, 0.)
    def clip(g):                                           # long lines never run across a crosswalk
        yield from cutout(g, tr.query(shapely.linestrings(g), predicate='intersects') if tr is not None else [], poly, .25)
    def cutout(g, hit, poly, grow):
        if not len(hit): yield g, 0.; return
        cum = np.r_[0, np.cumsum(np.hypot(*np.diff(g, axis=0).T))]; l = cum[-1]; q = np.arange(0, l+.12, .12); q[-1] = l; p = np.c_[np.interp(q, cum, g[:, 0]), np.interp(q, cum, g[:, 1])]; f = np.ones(len(q), bool); pt = shapely.points(p)
        for h in hit: f &= ~shapely.contains(poly[h].buffer(grow) if grow else poly[h], pt)
        lab, k = ndi.label(f)
        for z in (np.nonzero(lab == j)[0] for j in range(1, k+1)):
            if q[z[-1]]-q[z[0]] < 1.2: continue
            a, b = q[z[0]], q[z[-1]]; mid = [g[j] for j in range(1, len(g)-1) if a+.05 < cum[j] < b-.05]; yield np.array([p[z[0]], *mid, p[z[-1]]]), a
    ln = collections.Counter()
    for i, (o, _) in R.items():
        for q in o:
            if q[0] == 'L':
                _, ty, g, w, ph = q
                for h, off in ([(b, u+v) for a, u in offmain(g, i) for b, v in clip(a)] if st[i]['rt'] == 9 and ty & 63 != 4 else clip(g) if ty & 63 != 4 else [(g, 0.)]):
                    cum = off+ph
                    for a, b in zip(h[:-1], h[1:]):
                        for t, p0, p1, z in pieces(a, b): og = [X0+t[0]*TILE, Y0+t[1]*TILE]; T[t].append((ty, *(p0-og), *(p1-og), min(255, w), ((cum+z) % PER)/PER*255.99//1)); ln[ty & 63] += np.hypot(*(p1-p0))
                        cum += np.hypot(*(b-a))
            elif q[0] == 'S':
                _, ty, x0, y0, x1, y1, w, v = q; t = (int(((x0+x1)/2-X0)//TILE), int(((y0+y1)/2-Y0)//TILE)); og = [X0+t[0]*TILE, Y0+t[1]*TILE]; T[t].append((ty, x0-og[0], y0-og[1], x1-og[0], y1-og[1], w, v)); cn[next(k for k, z in SYM.items() if z == v)] += 1
    names = {0: 'white line', 1: 'dashed lane line', 2: 'double yellow', 3: 'green lane', 4: 'stop bar', 6: 'single yellow', 14: 'red lane'}; log({names.get(k, k): f'{v/1000:.0f} km' for k, v in ln.items()}, dict(cn))
    lanes = {i: l for i, (_, l) in R.items() if l}; pickle.dump(lanes, open(WORK/('lanes_test.pkl' if only else 'lanes.pkl'), 'wb'))
    phases(st)
    if not only: signs(st, R)
    ctl = {k: (v['ctl'], G['PH'].get(k, 0)) for k, v in G['E'].items() if v.get('j')}; pickle.dump(ctl, open(WORK/'control.pkl', 'wb'))
    if only: pickle.dump(dict(T), open(WORK/'lay_test.pkl', 'wb')); log('test only', sum(map(len, T.values())), 'marks'); [log(i, st[i]['name'], len(c), 'moved up to', round(float(shapely.hausdorff_distance(shapely.linestrings(c), shapely.linestrings(st[i]['c']))), 2)) for i, c in list(bend.items())[:12]]; return
    pr = pickle.load(open(WORK/'props.pkl', 'rb')); k0 = k1 = 0
    for i, c in bend.items(): pr['st'][i]['c'] = c
    for t, r in pr['tiles'].items(): k0 += len(r['marks']); r['marks'] = [(*m[:6], 0) for m in r['marks'] if m[0] in (12, 13)]+T.pop(t, []); k1 += len(r['marks'])
    pickle.dump(pr, open(WORK/'props.pkl', 'wb')); log('marks', k0, '->', k1, 'outside the map', sum(map(len, T.values())))
if __name__ == '__main__': main()
