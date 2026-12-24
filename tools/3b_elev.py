"""Stage b: solve road elevations (smooth profiles, bridges, grade separation), junction planes, curb cuts."""
import numpy as np, pickle, shapely, collections, math, time, re
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import splu
from geo import *
t0 = time.time(); tick = lambda *a: print(f'{time.time()-t0:5.1f}s', *a, flush=True)
globals().update(pickle.load(open(RAW+'/net_a.pkl', 'rb'))); main = lambda k: k < 7
def num(v, d=None):
    m = re.match(r'[\d.]+', v or ''); return float(m[0]) if m else d
lay = lambda e: (int(num(e['d'].get('layer', '').lstrip('-'), 0))*(-1 if e['d'].get('layer', '').startswith('-') else 1)) or (1 if e['br'] else -1 if e['tu'] else 0)
def dirout(e, s, r=9):
    q = min(r, e['L']*.6); q = q if s == 0 else e['L']-q; p = np.array([np.interp(q, e['s'], e['P'][:, c]) for c in (0, 1)])
    v = p-e['P'][0 if s == 0 else -1]; return v/(np.hypot(*v)+1e-9)
M = [e for e in E if main(e['k'])]
def solve(act):
    R, C, X, Y = list(rw), list(cl), list(vl), list(rhs); n = nr
    for a0, a1, f, b0, b1, g in act:
        s = 3.; R += [n]*4; C += [a0, a1, b0, b1]; X += [s*(1-f), s*f, -s*(1-g), -s*g]; Y.append(s*6.3); n += 1
    A = coo_matrix((X, (R, C)), shape=(n, NV)).tocsr(); N = (A.T@A+diags(wt)).tocsc()
    # N is SPD: skip pivoting, otherwise fill-in explodes
    return splu(N, permc_spec='MMD_AT_PLUS_A', diag_pivot_thresh=0., options=dict(SymmetricMode=True)).solve(A.T@np.array(Y)+wt*dem)
Y = solve([]); act = []
for it in range(3):
    on = {id(p) for p in act}; act = [p for p in pairs if id(p) in on or (Y[p[0]]*(1-p[2])+Y[p[1]]*p[2])-(Y[p[3]]*(1-p[5])+Y[p[4]]*p[5]) < 5.6]; Y = solve(act); tick('solve', it, len(act))
# bridges over water must clear it
# --- junction planes
G = np.zeros((NN, 2)); ny = np.zeros(NN)
for n in range(NN):
    if ('n', n) in vid: ny[n] = Y[vid[('n', n)]]
    L = inc[n]
    if len(L) < 3: continue
    A = []; r = []
    kmin = min(E[i]['k'] for i, _ in L)
    for i, s in L:
        e = E[i]; q = min(14, e['L']); q0 = q if s == 0 else e['L']-q; yy = np.interp(q0, e['s'], Y[e['v']]); w = 4. if e['k'] == kmin else 1.
        A.append(dirout(e, s)*w); r.append((yy-ny[n])/q*w)
    A = np.array(A); g = np.linalg.solve(A.T@A+np.eye(2)*.05, A.T@np.array(r)); m = np.hypot(*g); cap = .09 if kmin <= 2 else .05
    G[n] = g*min(1, cap/m) if m > 0 else 0
for e in E:
    P, s = e['P'], e['s']; y = Y[e['v']].copy()
    if main(e['k']):
        t = e['t']
        for sd, n in ((0, e['a']), (1, e['b'])):
            if len(inc[n]) < 3: continue
            q = s if sd == 0 else e['L']-s; pl = ny[n]+(P-npos[n])@G[n]
            pt = np.array([np.interp(t[sd] if sd == 0 else e['L']-t[sd], s, P[:, c]) for c in (0, 1)]); yt = np.interp(t[sd] if sd == 0 else e['L']-t[sd], s, y)
            dl = ny[n]+(pt-npos[n])@G[n]-yt; fl = min(26, max(6, (e['L']-t[0]-t[1])*.5)); inn = q <= t[sd]+.01
            y = np.where(inn, pl, y+dl*np.clip(1-(q-t[sd])/fl, 0, 1))
    e['y'] = y
gr = np.concatenate([np.abs(np.diff(e['y'])/np.maximum(.5, np.diff(e['s']))) for e in M]); tick('grade pct 50/90/99/max', *(round(float(v)*100, 1) for v in (*np.percentile(gr, [50, 90, 99]), gr.max())))
# --- service roads: snap ends to the street, record curb cuts
at = {}
for i, e in enumerate(E):
    if main(e['k']):
        for j, idn in enumerate(e['ids']): at.setdefault(idn, []).append(i)
ML = shapely.STRtree([shapely.LineString(e['P']) for e in M]); Mi = [i for i, e in enumerate(E) if main(e['k'])]
cuts = collections.defaultdict(list)
for e in E:
    if main(e['k']) or e['k'] == 10: continue
    e['att'] = [-1, -1]
    for s in (0, 1):
        idn = e['ids'][0 if s == 0 else -1]
        for i in at.get(idn, [])[:1]:
            m = E[i]; p = e['P'][0 if s == 0 else -1]; g = shapely.LineString(m['P']); q = g.project(shapely.Point(p)); d = dirout(e, s, 6)
            j = min(len(m['P'])-2, max(0, np.searchsorted(m['s'], q)-1)); u = m['P'][j+1]-m['P'][j]; sd = 'R' if (-u[1]*d[0]+u[0]*d[1]) > 0 else 'L'
            e['att'][s] = i; cuts[i].append((sd == 'R', q, e['w']/2+.6)); yy = np.interp(q, m['s'], m['y']); k = e['s'] if s == 0 else e['L']-e['s']
            e['t'][s] = min(e['L']*.8, m['w']/2/max(.35, abs(u@np.array([-d[1], d[0]]))/np.hypot(*u)))
            e['y'] = e['y']+(yy+.1-e['y'][0 if s == 0 else -1])*np.clip(1-np.maximum(0, k-m['w']/2)/14, 0, 1)
names = sorted({e['d'].get('name') or e['d'].get('ref', '').split(';')[0] for e in E}); ni = {n: i for i, n in enumerate(names)}
for e in E: e['name'] = ni[e['d'].get('name') or e['d'].get('ref', '').split(';')[0]]
pickle.dump(dict(E=[{k: v for k, v in e.items() if k not in ('d', 'ids', 'v')}|dict(layer=lay(e)) for e in E], npos=npos, ny=ny, G=G, sig=sig, cr=cr, names=names, cuts=dict(cuts), deg=[len(i) for i in inc]), open(RAW+'/net.pkl', 'wb'))
tick('done', len(E), 'edges', NN, 'nodes', len(names), 'names', sum(len(e['P']) for e in E), 'pts', 'cuts', sum(map(len, cuts.values())))
