"""First-person hands and arms. The CC0 MakeHuman hand is closed joint by joint until the skin meets the real object
(steering-wheel rim, box, phone), so fingers actually rest on what they hold. Writes game/data/hands.bin"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from people import *
from scipy.optimize import minimize
from mathutils.bvhtree import BVHTree
from mathutils import Vector
SD = '.L'; V = V0+target('caucasian-male-young')
wr = bh(V, 'wrist'+SD); K1 = [bh(V, f'finger{i}-1{SD}') for i in range(2, 6)]
fd = K1[1]-wr; fd /= np.linalg.norm(fd); ac = K1[0]-K1[3]; ac -= fd*(ac@fd); ac /= np.linalg.norm(ac); up = np.cross(-fd, ac)      # x thumb, y back of hand, -z fingers
if up[1] < 0: raise SystemExit('frame flipped')
Fr = np.array([ac, up, -fd]); X0 = (V-wr)@Fr.T*.1; J = lambda b, e='head': (jp(V, rig['bones'][b][e])-wr)@Fr.T*.1
HB = [b for b in rig['bones'] if b.endswith(SD) and (b.startswith(('finger', 'metacarpal', 'wrist', 'lowerarm')))]
head = {b: J(b) for b in HB}; tail = {b: J(b, 'tail') for b in HB}; order = []
def add(b):
    p = rig['bones'][b]['parent']
    if p in HB and p not in order: add(p)
    if b not in order: order.append(b)
for b in HB: add(b)
hi = BONES.index('handL'); fi = BONES.index('foreL'); FC = np.array([X0[f].mean(0) for f in G['body']])
F = [f for f, c in zip(G['body'], FC) if (WM[f][:, hi].mean() > .3 or (WM[f][:, fi].mean() > .4 and c[2] < .055)) and c[2] < .06 and abs(c[0]) < .15 and c[2] > -.3]
ids = used(F); re_ = np.full(NV, -1); re_[ids] = np.arange(len(ids)); X0 = X0[ids]; z_ = X0[:, 2]; k_ = np.clip(z_/.058, 0, 1); X0 = np.where((z_ > 0)[:, None], np.c_[X0[:, 0]*np.sqrt(np.maximum(1-k_**2*.97, 0)), X0[:, 1]*np.sqrt(np.maximum(1-k_**2*.97, 0)), .030*np.sin(k_*np.pi/2)], X0); F = [[int(re_[i]) for i in f] for f in F]
WB = {b: np.zeros(len(ids)) for b in HB}; tot = np.zeros(len(ids))
for b, l in W.items():
    for i, w in l:
        if re_[i] >= 0:
            if b in WB: WB[b][re_[i]] += w
            tot[re_[i]] += w
WB['lowerarm02'+SD if 'lowerarm02'+SD in WB else 'wrist'+SD] += np.maximum(0, 1-sum(WB.values())); s_ = sum(WB.values())
for b in WB: WB[b] = WB[b]/np.maximum(s_, 1e-9)
fdir = {f: (lambda d: d/np.linalg.norm(d))(tail[f'finger{f}-3{SD}']-head[f'finger{f}-1{SD}']) for f in range(1, 6)}
fax = {}
for f in range(2, 6): a = np.array([1., 0, 0])-fdir[f]*fdir[f][0]; fax[f] = a/np.linalg.norm(a)
flexd = np.array([-.62, -.78, 0]); a = np.cross(fdir[1], flexd); tax = a/np.linalg.norm(a); tab = np.cross(tax, fdir[1])            # thumb flexion and abduction axes
def fk(q):
    """q: {finger: (mcp, pip, dip, spread)}, thumb: (abd, flex, twist, mcp, ip)"""
    M = {}
    for b in order:
        n = b.split('.')[0]; L = np.eye(3)
        if n.startswith('finger'):
            f, j = int(n[6]), int(n[8])
            if f == 1:
                t = q[1]; L = rot(tax, t[1])@rot(tab, t[0])@rot(fdir[1], t[2]) if j == 1 else rot(tax, t[3] if j == 2 else t[4])
            else:
                c = q[f]; L = rot(fax[f], -c[j-1])
                if j == 1: L = rot(np.array([0, 1., 0]), c[3])@L
        p = rig['bones'][b]['parent']
        if p in M: Rp, hp, rp = M[p]; M[b] = (Rp@L, Rp@(head[b]-rp)+hp, head[b])
        else: M[b] = (L, head[b], head[b])
    return M
def skin(q):
    M = fk(q); P = np.zeros_like(X0)
    for b in HB: R_, h, r = M[b]; w = WB[b]; k = w > 0; P[k] += w[k, None]*((X0[k]-r)@R_.T+h)
    return P, M
seg = {(f, j): np.where(WB[f'finger{f}-{j}{SD}'] > .55)[0] for f in range(1, 6) for j in (1, 2, 3)}
palm = np.where(sum(WB[b] for b in HB if b.startswith(('metacarpal', 'wrist'))) > .7)[0]; palm = palm[X0[palm][:, 1] < 0]
# ---- things to hold, as signed distances in hand space
def sd_box(c, B, h, r=0):
    def f(P): q = np.abs((P-c)@B.T)-(h-r); return np.linalg.norm(np.maximum(q, 0), axis=1)+np.minimum(q.max(1), 0)-r
    return f
def sd_torus(c, n, R, r):
    def f(P): d = P-c; z = d@n; rad = np.linalg.norm(d-np.outer(z, n), axis=1); return np.hypot(rad-R, z)-r
    return f
def close(q, sdf, lim, press=.0009, fingers=(2, 3, 4, 5), ratio=(1, 1.25, .75)):
    """all joints curl together; a segment that touches stops every joint above it while the ones beyond keep closing"""
    q = dict(q); on = {f: 0 for f in fingers}; c = {f: list(q[f]) for f in fingers}
    for _ in range(140):
        for f in fingers:
            for j in range(on[f], 3): c[f][j] = min(lim[j], c[f][j]+.016*ratio[j])
            q[f] = tuple(c[f])
        P = skin(q)[0]
        for f in fingers:
            for j in (3, 2, 1):
                if on[f] < j and sdf(P[seg[(f, j)]]).min() < -press: on[f] = j; break
    return q
def thumb(q, sdf, tgt, x0, dirn=None, reg=.0006, lim=((-1., 1.), (-.95, 1.1), (-.8, .8), (-.3, .6), (-.2, .55))):
    v = np.concatenate([seg[(1, k)] for k in (1, 2, 3)]); lo, hi_ = np.array(lim).T
    def cost(a):
        b = np.clip(a, lo, hi_); P, M = skin({**q, 1: tuple(b)}); R_, h, r = M['finger1-3'+SD]; tip = R_@(tail['finger1-3'+SD]-r)+h; e = ((tip-tgt)**2).sum()*1e2+((a-b)**2).sum()+reg*(b**2).sum()
        e += 60*(np.minimum(0, sdf(P[v])+.0005)**2).sum()+4*max(0, sdf(P[seg[(1, 3)]]).min()-.0003)**2*1e2
        if dirn is not None: d = R_@(tail['finger1-3'+SD]-head['finger1-3'+SD]); d /= np.linalg.norm(d); e += .004*(1-d@dirn)
        return e
    best = min((minimize(cost, np.array(x)+0., method='Nelder-Mead', options=dict(maxiter=700, xatol=1e-3, fatol=1e-9)) for x in x0), key=lambda r: r.fun); return {**q, 1: tuple(np.clip(best.x, lo, hi_))}, best.fun
Q0 = {1: (0, 0, 0, 0, 0), **{f: (0, 0, 0, (3.4-f)*-.02) for f in range(2, 6)}}
def seat(mk, y0, y1):
    """slide the object up toward the palm until the skin presses on it"""
    P = skin(Q0)[0][palm]
    for y in np.arange(y0, y1, .0005):
        if mk(y)(P).min() < -.0016: return y-.0005
    return y1
# ---- finished geometry: subdivide, shade by how much sky each point sees, tint knuckles, pads and nails
def finish(q, obj=None, sdf=None):
    P, M = skin(q); me = bpy.data.meshes.new('m'); me.from_pydata([tuple(p) for p in P], [], F); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o); m = o.modifiers.new('s', 'SUBSURF'); m.levels = 1; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = .5; o.modifiers.new('t', 'TRIANGULATE')
    dg = bpy.context.evaluated_depsgraph_get(); e = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); n = len(e.vertices); X = np.zeros(n*3); e.vertices.foreach_get('co', X); X = X.reshape(-1, 3); N = np.zeros(n*3); e.vertices.foreach_get('normal', N); N = N.reshape(-1, 3); I = np.zeros(len(e.polygons)*3, int); e.polygons.foreach_get('vertices', I); I = I.reshape(-1, 3); bpy.data.objects.remove(o)
    if sdf:                                        # nothing may poke through what it touches
        for _ in range(4):
            d = sdf(X); bad = np.where(d < .0002)[0]
            if not len(bad): break
            g_ = np.stack([(sdf(X[bad]+e_)-sdf(X[bad]-e_))/2e-5 for e_ in np.eye(3)*1e-5], 1); X[bad] += g_*(.0003-d[bad])[:, None]
    from scipy.spatial import cKDTree
    d, k = cKDTree(P).query(X, k=3); w = 1/np.maximum(d, 1e-6); w /= w.sum(1, keepdims=True); rest = (X0[k]*w[..., None]).sum(1); Wn = {b: (WB[b][k]*w).sum(1) for b in HB}
    vs, fs = [Vector(p) for p in X], [tuple(int(i) for i in t) for t in I]
    if obj: b = len(vs); vs += [Vector(p) for p in obj[0]]; fs += [tuple(i+b for i in t) for t in obj[1]]
    bv = BVHTree.FromPolygons(vs, fs); rg = np.random.default_rng(1); D = rg.normal(size=(56, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); ao = np.zeros(n)
    for i in range(n):
        s = 0; nn = N[i]; p = Vector(X[i]+nn*.0008)
        for d_ in D:
            v = d_+nn*1.02; h = bv.ray_cast(p, Vector(v/np.linalg.norm(v)), .05); s += 1 if h[0] is None else min(1, h[3]/.05)**1.5
        ao[i] = s/len(D)
    ao = .30+.70*np.clip(ao*1.08, 0, 1); T = np.ones((n, 3)); K = np.zeros(n)
    dors = np.clip(rest_n(rest), -1, 1)
    for f in range(1, 6):
        for j in (1, 2, 3):
            h = head[f'finger{f}-{j}{SD}']; r2 = ((rest-h)**2).sum(1); g_ = np.exp(-r2/(.0095 if j > 1 else .013)**2); T *= 1-g_[:, None]*np.array([.02, .15, .17])*(1 if f > 1 else .7)
        t = tail[f'finger{f}-3{SD}']; g_ = np.exp(-((rest-t)**2).sum(1)/.012**2); T *= 1-g_[:, None]*np.array([-.03, .10, .11])
    T *= ao[:, None]**np.array([.85, 1.05, 1.1]); return dict(P=X, N=N, I=I, K=K, T=T, rest=rest, W=Wn)
_n0 = normals(X0, F)
def rest_n(R_):
    from scipy.spatial import cKDTree
    return _n0[cKDTree(X0).query(R_)[1]][:, 1]
def tubemesh(c, n, R, r, a0, a1, u, m=40, k=14):
    w = np.cross(n, u); vs, fs = [], []
    for i in range(m+1):
        t = a0+(a1-a0)*i/m; d = u*np.cos(t)+w*np.sin(t)
        for j in range(k): p = 2*np.pi*j/k; vs.append(c+d*(R+r*np.cos(p))+n*r*np.sin(p))
    for i in range(m):
        for j in range(k): a, b = i*k+j, i*k+(j+1) % k; fs += [(a, b, b+k), (a, b+k, a+k)]
    return vs, fs
def boxmesh(c, B, h):
    vs = [c+B.T@(np.array([x, y, z])*h) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]; fs = [(0, 1, 3), (0, 3, 2), (4, 6, 7), (4, 7, 5), (0, 4, 5), (0, 5, 1), (2, 3, 7), (2, 7, 6), (0, 2, 6), (0, 6, 4), (1, 5, 7), (1, 7, 3)]; return vs, fs
# ---- the poses
def pose_wheel():
    R, r = .183, .0155; ob = np.radians(7); ax = np.array([np.cos(ob), 0, np.sin(ob)]); inw = np.array([0, -1., 0]); n = np.cross(ax, inw)*-1; n = n if n[2] > 0 else -n          # rim runs along ax, wheel centre lies under the palm, n faces the driver
    zc = -.088; mk = lambda y: sd_torus(np.array([.004, y, zc])+inw*R, n, R, r); y = seat(mk, -.07, -.005); C = np.array([.004, y, zc]); s = mk(y); q = close(Q0, s, (1.35, 1.75, 1.1))
    d = np.array([0, -.12, .99]); d /= np.linalg.norm(d); a = .088/R; cen = C+inw*R; radial = -inw*np.cos(a)+ax*np.sin(a); tg = cen+radial*(R+(r+.0075)*(-d[1])*-1)+n*(r+.0075)*d[2]
    q, e = thumb(q, s, tg, [(0, 0, 0, 0, 0), (.3, .2, 0, .1, .1), (-.3, .4, .3, .1, .1), (-.4, .1, -.3, 0, 0)], ax); print('wheel y', round(y, 4), 'fit', round(e, 6), {k: np.round(v, 2).tolist() for k, v in q.items()}); return q, dict(c=C.tolist(), ax=ax.tolist(), n=n.tolist()), tubemesh(cen, n, R, r, -.7, .7, -inw), s
def pose_box():
    y = seat(lambda y: sd_box(np.array([0, y-.1, -.1]), np.eye(3), np.array([.3, .1, .3])), -.06, -.002); th = np.radians(38); Bx = np.array([[np.cos(th), 0, np.sin(th)], [0, 1, 0], [-np.sin(th), 0, np.cos(th)]])  # rows: box side normal (outward, toward the thumb), up-from-palm, depth
    edge = np.array([.030, y, -.045]); c = edge-Bx[0]*.2-np.array([0, .2, 0]); s = sd_box(c, Bx, np.array([.2, .2, .4]), .002); q = close(Q0, s, (.22, .30, .22)); tg = edge+Bx[0]*.0085+np.array([0, -.050, 0])-Bx[2]*.012
    q, e = thumb(q, s, tg, [(0, .3, 0, .1, .1), (.5, .6, .3, .1, 0), (.2, .8, -.4, 0, .1), (-.4, .6, .4, .1, .1), (.7, .2, 0, 0, 0)], np.array([0, -1., 0]), lim=((-1.2, 1.2), (-.6, 1.4), (-1.2, 1.2), (-.2, .5), (-.25, .3))); print('box y', round(y, 4), 'fit', round(e, 6), {k: np.round(v, 2).tolist() for k, v in q.items()}); return q, dict(edge=edge.tolist(), side=Bx[0].tolist(), dep=Bx[2].tolist()), boxmesh(c, Bx, np.array([.2, .2, .4])), s
def pose_phone():
    h = np.array([.0380, .0784, .0048]); th = np.radians(47); f = np.array([0, 0, -1.]); x = np.array([1., 0, 0]); U = np.cos(th)*f+np.sin(th)*x; Rg = np.sin(th)*f-np.cos(th)*x; Nn = np.array([0, -1., 0]); B = np.array([Rg, U, Nn])
    base = f*.090+x*.010+U*.034+Rg*.007; mk = lambda y: sd_box(base+np.array([0, y, 0]), B, h, .0035); y = seat(mk, -.05, -.002)-.002; c = base+np.array([0, y, 0]); ph = mk(y); glass = sd_box(c+Nn*.0155, B, np.array([.0335, .0784, .012]), .002); s = lambda P: np.minimum(ph(P), glass(P)); q0 = {**Q0, **{f: (-.34, -.10, -.06, Q0[f][3]) for f in (2, 3, 4, 5)}}; q = close(q0, s, (.75, 1.5, .9), ratio=(.6, 1.3, .8)); tg = c-Rg*(.038+.0055)+U*.004+Nn*.004
    q, e = thumb(q, s, tg, [(0, .3, 0, .1, .1), (.4, .3, .3, .1, 0), (-.4, .5, .4, .1, .1), (.2, .7, -.3, .2, .2)], U, lim=((-1., 1.), (-.9, 1.), (-.6, .6), (-.2, .5), (-.1, .45))); print('phone y', round(y, 4), 'fit', round(e, 6), {k: np.round(v, 2).tolist() for k, v in q.items()}); return q, dict(c=c.tolist(), B=B.tolist()), boxmesh(c, B, h), s
def pose_free():
    P = {}; P['point'] = {1: (-.25, .75, .3, .45, .5), 2: (.10, .16, .08, .02), 3: (1.15, 1.45, .75, 0), 4: (1.25, 1.5, .8, -.02), 5: (1.3, 1.45, .8, -.05)}; P['flat'] = {1: (.12, .05, 0, .05, .02), 2: (.02, .08, .05, -.05), 3: (.0, .07, .05, -.01), 4: (.02, .09, .05, .03), 5: (.05, .12, .06, .09)}; P['fist'] = {1: (-.35, .85, .3, .55, .55), 2: (1.3, 1.6, .75, -.01), 3: (1.35, 1.62, .8, 0), 4: (1.38, 1.62, .8, .0), 5: (1.4, 1.55, .8, -.02)}
    far = lambda X: np.full(len(X), 1.)
    for k, w in (('point', (3,)), ('fist', (2, 3))):                       # thumb folds across the curled fingers
        M = fk(P[k]); j = lambda f, i: M[f'finger{f}-{i}'+SD][1]; mid = np.mean([(j(f, 2)+j(f, 3))/2 for f in w], 0); body = [(j(f, 2), j(f, 3)) for f in (2, 3, 4) if k == 'fist' or f > 2]
        def cap(X, body=body):
            d = np.full(len(X), 9.)
            for a, b in body: ab = b-a; t = np.clip(((X-a)@ab)/(ab@ab), 0, 1); d = np.minimum(d, np.linalg.norm(X-a-t[:, None]*ab, axis=1)-.0092)
            return d
        P[k], e = thumb(P[k], cap, mid+np.array([.002, -.0175, .004]), [(-.4, .8, .2, .3, .4), (0, .9, 0, .2, .3), (-.8, .5, -.2, .4, .4), (.3, .9, .4, .3, .2)], np.array([-1., 0, .2]), reg=.0003, lim=((-1.2, 1.2), (-.4, 1.4), (-.9, .9), (-.1, .8), (-.1, .8))); print(k, round(e, 5), np.round(P[k][1], 2))
    return P
# ---- jacket sleeves: cuff, forearm, upper arm, all pointing +z away from the hand
def sleeve(L, prof, cuff, seed, n=30, m=44):
    rg = np.random.default_rng(seed); vs, T = [], []; ph = rg.uniform(0, 6, 9)
    for i in range(m+1):
        z = L*i/m; rx, ry = [np.interp(z/L, prof[0], prof[k]) for k in (1, 2)]; env = np.clip((z-(.045 if cuff else 0))/.03, 0, 1)
        for k in range(n):
            a = 2*np.pi*k/n; fold = np.sin(z*82+2.6*np.sin(a+ph[0])+ph[1])*.55+np.sin(z*137-3.1*np.sin(a*1+ph[2])+ph[3])*.45+.6*np.sin(a*3+z*46+ph[4]); amt = env*(.0012+.0010*np.sin(z/L*3.14)+.0017*np.exp(-((z/L-(.96 if cuff else .04))/.10)**2)); d = fold*amt; rib = 0
            if cuff and z < .042: rib = .0007*np.cos(a*n/2)+(.0016 if z > .003 else -.001)
            vs.append([np.cos(a)*(rx+d+rib), np.sin(a)*(ry+d+rib), z]); T.append((1+.55*np.clip(fold, -1, .6)*env*.32)*(.80 if cuff and z < .042 else 1))
    fs = [[i*n+k, i*n+(k+1) % n, (i+1)*n+(k+1) % n, (i+1)*n+k] for i in range(m) for k in range(n)]; vs = np.array(vs); T = np.array(T)
    def cap(i0, z, sgn, dep):
        nonlocal vs, T, fs; b = i0; c = vs[b:b+n].mean(0)
        for q in (1, 2, 3): t = q/3*np.pi/2; ring = c+(vs[b:b+n]-c)*np.cos(t)*[1, 1, 0]+[0, 0, sgn*dep*np.sin(t)]; o = len(vs); vs = np.vstack([vs, ring]); T = np.r_[T, np.ones(n)]; p = i0 if q == 1 else o-n; fs += [[p+k, p+(k+1) % n, o+(k+1) % n, o+k][::1 if sgn > 0 else -1] for k in range(n)]
    if cuff:                                       # turn the hem inward so there is thickness and a dark inside
        o = len(vs); c = vs[:n].mean(0); vs = np.vstack([vs, c+(vs[:n]-c)*.90+[0, 0, .001], c+(vs[:n]-c)*.86+[0, 0, .03]]); T = np.r_[T, np.ones(n)*.45, np.ones(n)*.10]; fs += [[(k+1) % n, k, o+k, o+(k+1) % n] for k in range(n)]+[[o+(k+1) % n, o+k, o+n+k, o+n+(k+1) % n] for k in range(n)]
    else: cap(0, 0, -1, .045)
    cap(m*n, L, 1, .045); N = normals(vs, fs); I = np.array([t for f in fs for t in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))]); 
    if (N[5*n]@np.array([1, 0, 0])) < 0: N = -N; I = I[:, ::-1]
    return dict(P=vs, N=N, I=I, K=np.ones(len(vs)), T=np.repeat(T[:, None], 3, 1))
def write(D, M):
    ar = collections.defaultdict(list); nv = ni = 0
    for k, d in D.items():
        lo = d['P'].min(0); s = np.maximum(d['P'].max(0)-lo, 1e-5); n = len(d['P']); ar['P'].append(np.round((d['P']-lo)/s*65535).astype(np.uint16)); ar['N'].append(np.round(d['N']*127).astype(np.int8)); ar['K'].append(np.asarray(d['K']).astype(np.uint8)); ar['I'].append(np.asarray(d['I']).ravel().astype(np.uint16)); ar['T'].append(np.clip(d['T']*170, 0, 255).astype(np.uint8)); M.setdefault(k, {}).update(v=[nv, n], i=[ni, np.asarray(d['I']).size], lo=lo.round(5).tolist(), s=s.round(5).tolist()); nv += n; ni += np.asarray(d['I']).size
    head_ = dict(meta=M, arrays={}); body = b''
    for k in 'PNKIT': a = np.concatenate(ar[k]); a = np.ascontiguousarray(a.T if a.ndim > 1 else a); body += b'\0'*((-len(body)) % 8); head_['arrays'][k] = [a.dtype.name, len(body), a.size]; body += a.tobytes()
    return head_, body
if __name__ == '__main__':
    print('rest thumb tip', tail['finger1-3'+SD].round(3), 'mcp', head['finger1-2'+SD].round(3), 'cmc', head['finger1-1'+SD].round(3), 'index mcp', head['finger2-1'+SD].round(3), 'tip', tail['finger2-3'+SD].round(3), 'ax', tax.round(2), tab.round(2), fdir[1].round(2))
    bpy.ops.wm.read_factory_settings(use_empty=True); D, M = {}, {}
    for k, fn in (('wheel', pose_wheel), ('box', pose_box), ('phone', pose_phone)): q, m, ob, sd = fn(); D[k] = finish(q, ob, sd); M[k] = m
    for k, q in pose_free().items(): D[k] = finish(q); m = fk(q); R_, h, r = m['finger2-3'+SD]; M[k] = dict(tip=(R_@(tail['finger2-3'+SD]-r)+h).tolist(), kn=np.mean([m[f'finger{f}-1{SD}'][1] for f in (2, 3)], 0).tolist())
    D['fore'] = sleeve(.262, ([0, .16, .2, .5, .85, 1], [.0345, .036, .043, .049, .055, .055], [.030, .0315, .038, .046, .054, .055]), True, 4); D['upper'] = sleeve(.30, ([0, .2, .6, 1], [.055, .057, .062, .068], [.055, .058, .064, .070]), False, 9)
    head_, body = write(D, M); print({k: (len(d['P']), len(d['I'])) for k, d in D.items()}); np.savez('/tmp/claude-0/s/802124868758/scratchpad/hands_dbg.npz', **{f'{k}_{a}': d[a] for k, d in D.items() for a in ('P', 'N', 'I', 'T')})
    j = json.dumps(head_).encode(); j += b' '*((-4-len(j)) % 8); open(OUT+'/hands.bin', 'wb').write(gzip.compress(struct.pack('<I', len(j))+j+body, 9)); print(os.path.getsize(OUT+'/hands.bin'))
