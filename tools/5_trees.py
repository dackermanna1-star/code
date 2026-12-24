"""City lidar crowns + SDOT street trees -> tree points off roads and out of buildings."""
import numpy as np, json, pickle, shapely, time
from scipy.spatial import cKDTree
from shapely import STRtree
from geo import *
t0 = time.time(); rng = np.random.default_rng(7)
C = json.load(open(RAW+'/trees/crowns.json')); S = json.load(open(RAW+'/trees/sdot.json')); cls = np.load(RAW+'/cls.npy'); net = pickle.load(open(RAW+'/net.pkl', 'rb'))
cx = np.array([xz(c[0], c[1]) for c in C]); ch = np.array([c[2] for c in C])*FT; cr = np.array([c[3] for c in C])*FT; con = np.array([c[4] == 'Coniferous' for c in C])
S = [s for s in S if s[2]]; sx = np.array([xz(s[0], s[1]) for s in S])
CON = {'Thuja', 'Pinus', 'Pseudotsuga', 'Cedrus', 'Picea', 'Abies', 'Tsuga', 'Chamaecyparis', 'Sequoia', 'Sequoiadendron', 'Metasequoia', 'Calocedrus', 'Cupressus', 'Cryptomeria'}
SP = {'Prunus': 2, 'Malus': 2, 'Pyrus': 2, 'Crataegus': 2, 'Amelanchier': 2, 'Cornus': 2, 'Magnolia': 2, 'Betula': 3, 'Populus': 3}      # 0 broad, 1 conifer, 2 small blossom/ornamental, 3 birch
sp = np.array([1 if s[2] in CON else SP.get(s[2], 0) for s in S]); diam = np.array([(s[3] or 4) for s in S], float)
d, j = cKDTree(cx).query(sx); h = np.where((d < 5) & (ch[j] < 45), ch[j], np.clip(3+diam*.55, 3.5, 22)); r = np.where(d < 5, np.minimum(cr[j], 6.5), np.clip(1.2+diam*.17, 1.2, 6))
used = np.zeros(len(cx), bool); used[j[d < 5]] = True
keep = ~used; d2, _ = cKDTree(sx).query(cx[keep]); k2 = np.where(keep)[0][d2 > 3.2]
X = np.vstack([sx, cx[k2]]); Hh = np.r_[h, ch[k2]]; Rr = np.r_[r, cr[k2]]; K = np.r_[sp, np.where(con[k2], 1, 0)]; street = np.r_[np.ones(len(sx), bool), np.zeros(len(k2), bool)]
ok = (np.abs(X[:, 0]) < HX-4) & (np.abs(X[:, 1]) < HZ-4); cc = cls[np.clip(((X[:, 1]+HZ)/8).astype(int), 0, 2048), np.clip(((X[:, 0]+HX)/8).astype(int), 0, 1280)]; ok &= cc != 3
P = shapely.points(X)
B = np.array([shapely.Polygon(b['P']) for b in pickle.load(open(RAW+'/bld.pkl', 'rb'))], dtype=object); a, _ = STRtree(B).query(P, predicate='dwithin', distance=.5); ok[a] = False
print('buildings', time.time()-t0)
E = net['E']; ln = [shapely.LineString(e['P']) for e in E]; hw = np.array([e['w']/2+.45 for e in E]); a, b = STRtree(ln).query(P, predicate='dwithin', distance=16)
D = shapely.distance(P[a], np.array(ln, dtype=object)[b]); bad = D < hw[b]
# lidar crowns centred over a carriageway belong to a trunk in the planting strip: move the small ones out, drop the rest
mv = 0
for i, e in zip(a[bad], b[bad]):
    if not ok[i]: continue
    L = ln[e]; q = np.array(L.interpolate(L.project(P[i])).coords[0]); v = X[i]-q; m = np.hypot(*v)
    pl = min(E[e]['plL'], E[e]['plR'])
    if m > hw[e]*.45 and pl > .9: X[i] = q+v/m*(hw[e]-.45+pl/2); mv += 1
    else: ok[i] = False
X, Hh, Rr, K, street = X[ok], Hh[ok], Rr[ok], K[ok], street[ok]
np.savez(RAW+'/trees.npz', X=X, h=Hh, r=Rr, k=K, st=street); print(len(X), 'moved', mv, np.bincount(K), time.time()-t0)
