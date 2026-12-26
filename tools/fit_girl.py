"""Lays the 3D girl over the reference pictures and moulds her until the outlines agree.
usage: fit_girl.py <mesh.npz> <ref_dir> <out_dir> [iters]    (mesh: FIT=mesh.npz build_character.py girl ...)
Gauss-Newton on camera, pose and proportions; residuals are signed distances of every visible part at the traced outlines."""
import sys, os, json, time, numpy as np, cv2, numba as nb
from multiprocessing import Pool
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'dev')]
import girl_shape as G, ref_trace as T
D = np.pi / 180
LAB = ['bg', 'jeansF', 'ankleF', 'cuffF', 'shoeF', 'jeansN', 'ankleN', 'cuffN', 'shoeN', 'handF', 'body', 'pony', 'skin', 'hair', 'armN', 'handN']; LI = {k: i for i, k in enumerate(LAB)}
GROUPS = dict(all=LAB[1:], hair=['hair'], pony=['pony'], head=['hair', 'skin'], jacket=['body', 'armN'], arm=['armN'], handN=['handN'], handF=['handF'], legN=['jeansN'], legF=['jeansF'], legs=['jeansN', 'jeansF'], cuffN=['cuffN'], cuffF=['cuffF'], shoeN=['shoeN'], shoeF=['shoeF'], upper=['body', 'armN', 'hair', 'skin', 'pony'], ankN=['ankleN'], ankF=['ankleF'])
WG = dict(all=1.6, hair=1.2, pony=.5, head=1., jacket=1.2, arm=1., handN=.8, handF=.5, legN=1., legF=1., legs=1., cuffN=.7, cuffF=.7, shoeN=.8, shoeF=.8, upper=.8, ankN=.3, ankF=.3)
SS = {0: 1.5, 1: 3.}       # working resolution per reference pixel
CO = float(os.environ.get('CO', 1))   # coarse factor
@nb.njit(cache=True, fastmath=True)
def raster(p, f, W, H):
    Z = np.full((H, W), 1e9, np.float32); I = np.full((H, W), -1, np.int32)
    for t in range(len(f)):
        a, b, c = f[t]; x0, y0, z0 = p[a]; x1, y1, z1 = p[b]; x2, y2, z2 = p[c]; dn = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(dn) < 1e-9: continue
        lx = max(int(np.ceil(min(x0, x1, x2) - .5)), 0); hx = min(int(np.floor(max(x0, x1, x2) - .5)), W - 1); ly = max(int(np.ceil(min(y0, y1, y2) - .5)), 0); hy = min(int(np.floor(max(y0, y1, y2) - .5)), H - 1)
        for y in range(ly, hy + 1):
            for x in range(lx, hx + 1):
                X = x + .5; Y = y + .5; u = ((X - x0) * (y2 - y0) - (x2 - x0) * (Y - y0)) / dn; w = ((x1 - x0) * (Y - y0) - (X - x0) * (y1 - y0)) / dn
                if u < 0 or w < 0 or u + w > 1: continue
                z = z0 + (z1 - z0) * u + (z2 - z0) * w
                if z < Z[y, x]: Z[y, x] = z; I[y, x] = t
    return I
# ------------------------------------------------------------------ pose
def rx(a): c, s = np.cos(a * D), np.sin(a * D); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def ry(a): c, s = np.cos(a * D), np.sin(a * D); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(a): c, s = np.cos(a * D), np.sin(a * D); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
# name: (initial, prior width)
POSE = dict(yaw=(0, 25), lean=(0, 10), roll=(0, 5), bx=(14, 14), by=(0, 14), bz=(0, 8), nx=(10, 14), ny=(0, 12), nz=(0, 6), hx=(-14, 16), hy=(0, 20), hz=(0, 7), pn1=(-30, 45), pn2=(0, 30))
for s in 'NF': POSE |= {'af' + s: (0, 40), 'ab' + s: (9, 9), 'at' + s: (0, 25), 'el' + s: (22, 22), 'cz' + s: (0, 8), 'cy' + s: (0, 8), 'hfx' + s: (4, 22), 'hfz' + s: (0, 16), 'hfy' + s: (0, 30), 'cu' + s: (4, 4), 'th' + s: (0, 9), 'lf' + s: (18, 28), 'lb' + s: (3, 6), 'lt' + s: (4, 12), 'kn' + s: (26, 26), 'an' + s: (0, 14), 'fy' + s: (4, 14)}
CAM = dict(s=(1, .12), tx=(0, 40), ty=(0, 40), pitch=(9, 7), ld=(np.log(5.), .35))
PK, CK, SK = list(POSE), list(CAM), list(G.SHAPE)
def pose_mats(q, near):
    """local rotations by bone name. near: which body side faces the camera"""
    M = {'hips': ry(q['yaw']) @ rx(q['lean']) @ rz(q['roll'])}; b = lambda k: rz(q['bz'] * k) @ ry(q['by'] * k) @ rx(q['bx'] * k)
    M['spine1'], M['spine2'], M['chest'] = b(.34), b(.36), b(.30); M['neck'] = rz(q['nz']) @ ry(q['ny']) @ rx(q['nx']); M['head'] = rz(q['hz']) @ ry(q['hy']) @ rx(q['hx']); M['pony0'] = rx(q['pn1']); M['pony1'] = rx(q['pn2']); M['pony2'] = rx(q['pn2'] * .6)
    for s in 'NF':
        S = near if s == 'N' else ('R' if near == 'L' else 'L'); m = 1 if S == 'L' else -1; g = lambda k: q[k + s]; B = rz(-45 * m)
        M['clav' + S] = rz(g('cz') * m) @ ry(g('cy') * m); M['uarm' + S] = rx(-g('af')) @ rz(g('ab') * m) @ ry(g('at') * m) @ B; M['farm' + S] = B.T @ rx(-g('el')) @ B; M['hand' + S] = B.T @ ry(g('hfy') * m) @ rz(g('hfz') * m) @ rx(-g('hfx')) @ B
        F = B.T @ rz(-g('cu') * m) @ B; M['fngA' + S] = F; M['fngB' + S] = F; M['thmb' + S] = B.T @ rx(g('th')) @ B
        M['thigh' + S] = rz(g('lb') * m) @ rx(-g('lf')) @ ry(g('lt') * m); M['shin' + S] = rx(g('kn')); M['foot' + S] = ry(g('fy') * m) @ rx(g('lf') - g('kn') - q['lean'] - g('an'))   # flat on the floor unless an says otherwise
    return M
class Body:
    def __init__(s, path):
        d = np.load(path, allow_pickle=True); s.v, s.f, s.wi, s.ww, s.part, s.side = d['v'], d['f'].astype(np.int32), d['wi'], d['ww'], d['part'].astype(str), d['side']
        s.bones = [[b[0], int(b[1]), np.array(b[2:5], float), np.array(b[5:8], float)] for b in d['bones']]; s.names = [b[0] for b in s.bones]
        dom = np.array(s.names)[s.wi[np.arange(len(s.v)), s.ww.argmax(1)]]; s.ft = s.f[:, 0]; ft = s.f[:, 0]; s.lab = {}
        for near in 'LR':
            L = np.zeros(len(s.f), np.uint8)
            cen = s.v[s.f].mean(1); sho = next(b[2] for b in s.bones if b[0] == 'uarmL'); q_ = cen * np.where(cen[:, :1] < 0, [-1, 1, 1], 1) - sho; along = np.where(q_ @ np.array([.7071, .7071, 0]) > -.075, q_ @ np.array([.7071, -.7071, 0]) + 2.2 * (cen[:, 2] + .008) ** 2, -1.)
            for i, (pt, dm, x) in enumerate(zip(s.part[ft], dom[ft], cen[:, 0])):
                S = 'L' if x > 0 else 'R'; nf = 'N' if S == near else 'F'
                L[i] = LI[dict(skinHead='skin', hair='pony' if dm.startswith('pony') else 'hair', skinHand='hand' + nf, collar='body', jacket='armN' if along[i] > .006 and nf == 'N' else 'body', tee='body', jeans='jeans' + nf, cuff='cuff' + nf, skinAnkle='ankle' + nf, sole='shoe' + nf, shoe='shoe' + nf)[pt]]
            s.lab[near] = L
    memo = (None, None)
    def shape(s, S, pull=()):
        k = (tuple(S.values()), len(pull))
        if s.memo[0] != k: s.memo = (k, G.apply(s.v, s.wi, s.ww, s.part, s.bones, dict(shape=S, pull=pull)))
        return s.memo[1]
    def skin(s, vs, J, M):
        R, Q = [None] * len(s.names), [None] * len(s.names)
        for i, b in enumerate(s.bones):
            L = M.get(b[0], np.eye(3))
            if b[1] < 0: R[i], Q[i] = L, J[i]
            else: R[i] = R[b[1]] @ L; Q[i] = Q[b[1]] + R[b[1]] @ (J[i] - J[b[1]])
        R, Q = np.array(R), np.array(Q); out = np.zeros_like(vs)
        for k in range(4): b = s.wi[:, k]; out += s.ww[:, k, None] * (np.einsum('nij,nj->ni', R[b], vs - J[b]) + Q[b])
        return out, R, Q
def project(P, c, base, SSx):
    pit = c['pitch'] * D; d = np.exp(c['ld']); q = P - np.array([0, .75, 0]); cs, sn = np.cos(pit), np.sin(pit); y = q[:, 1] * cs - q[:, 2] * sn; z = q[:, 1] * sn + q[:, 2] * cs; zc = d - z; k = base['s'] * c['s'] * d / zc
    return np.stack([(base['x'] + c['tx'] + k * q[:, 0]) * SSx, (base['y'] + c['ty'] - k * y) * SSx, zc], 1)
class View:
    def __init__(s, i, ref, near):
        s.i, s.near, s.ref, s.ss = i, near, ref, SS[i] * CO; x0, y0, x1, y1 = ref['box']; s.W, s.H = int((x1 - x0) * s.ss), int((y1 - y0) * s.ss); s.o = np.array([x0, y0]); L = np.zeros((s.H * 4, s.W * 4), np.uint8)
        for n, p in ref['parts']: cv2.fillPoly(L, [np.round((np.array(p) - s.o) * s.ss * 4).astype(np.int32)], LI[n])
        s.L = L[2::4, 2::4]; s.ig = np.zeros((s.H, s.W), np.uint8)
        for p in ref['ignore']: cv2.fillPoly(s.ig, [np.round((np.array(p) - s.o) * s.ss).astype(np.int32)], 1)
        s.ig = cv2.dilate(s.ig, np.ones((3, 3), np.uint8)); s.pts, s.sd = {}, {}
        for g, ls in GROUPS.items():
            m = np.isin(s.L, [LI[l] for l in ls]).astype(np.uint8)
            if not m.any(): continue
            sd = sdf(m); st = max(1, int(round(2 * s.ss / 1.5))); near_ = (np.abs(sd) < .8) ; ys, xs = np.where(near_ & (s.ig == 0)); k = np.zeros(len(ys), bool); k[::max(1, int(len(ys) / 160))] = True
            gy, gx = np.mgrid[2:s.H:int(7 * s.ss), 2:s.W:int(7 * s.ss)]; gm = (np.abs(sd[gy, gx]) < 14 * s.ss) & (s.ig[gy, gx] == 0); s.pts[g] = np.r_[np.c_[ys[k], xs[k]], np.c_[gy[gm], gx[gm]]]; s.sd[g] = np.clip(sd[s.pts[g][:, 0], s.pts[g][:, 1]], -12 * s.ss, 12 * s.ss)
        h = y1 - y0; s.base = dict(s=(557 / 1.45 if i == 0 else 216 / 1.45), x=(503 if i == 0 else 650) - x0, y=(850 if i == 0 else 746) - y0)
    def render(s, B, vs, J, q, c):
        P, R, Q = B.skin(vs, J, pose_mats(q, s.near)); lo = {}; s.R = R; 
        for nf in 'NF': S = s.near if nf == 'N' else ('R' if s.near == 'L' else 'L'); lo[nf] = P[(B.part == 'sole') & (B.side == (1 if S == 'L' else -1))][:, 1].min()
        g = min(lo.values()); P = P - [0, g, 0]; p = project(P, c, s.base, s.ss); I = raster(p.astype(np.float32), B.f, s.W, s.H); s.I, s.P, s.p = I, P, p
        return np.where(I >= 0, B.lab[s.near][np.maximum(I, 0)], 0).astype(np.uint8), lo['N'] - lo['F']
    def resid(s, L):
        o = []
        for g, pt in s.pts.items():
            m = LUT[g][L]; w = WG[g] / np.sqrt(len(pt)) / s.ss
            if not m.any(): o.append(np.full(len(pt), 12 * s.ss * w)); continue
            sd = np.clip(sdf(m)[pt[:, 0], pt[:, 1]], -12 * s.ss, 12 * s.ss); r = sd - s.sd[g]; o.append(r * w)
        return np.concatenate(o)
LUT = {g: np.isin(np.arange(len(LAB)), [LI[l] for l in ls]).astype(np.uint8) for g, ls in GROUPS.items()}
def sdf(m):
    a = cv2.distanceTransform(m, cv2.DIST_L2, 3); b = cv2.distanceTransform(1 - m, cv2.DIST_L2, 3); return np.where(m > 0, -(a - .5), b - .5)
# ------------------------------------------------------------------ parameters
def unpack(x):
    n, k = len(PK), len(CK); o = []
    for v in range(2): a = x[v * (n + k):(v + 1) * (n + k)]; o.append((dict(zip(PK, a[:n])), dict(zip(CK, a[n:]))))
    return o, dict(zip(SK, x[2 * (n + k):]))
def start():
    x, sig = [], []
    for v in range(2):
        q0 = {k: a for k, (a, _) in POSE.items()}; sg = {k: b for k, (_, b) in POSE.items()}
        if v == 0: q0 |= dict(yaw=62, hy=14, bx=16, nx=16, hx=-18, afN=-14, elN=26, afF=10, elF=34, abN=12, lfN=16, knN=32, lfF=26, knF=36, hfyN=20)
        else: q0 |= dict(yaw=-102, hy=8, bx=18, nx=14, hx=-18, afN=4, elN=30, afF=-20, elF=30, lfN=30, knN=36, lfF=8, knF=30, hfyN=10)
        x += [q0[k] for k in PK] + [CAM[k][0] for k in CK]; sig += [sg[k] for k in PK] + [CAM[k][1] for k in CK]
    return np.array(x + [0.] * len(SK), float), np.array(sig + [G.SHAPE[k] for k in SK], float)
def full(x, parts=(0, 1)):
    vw, S = unpack(x); vs, J = BODY.shape(S, PULL); o = []
    for v in parts: L, df = VIEWS[v].render(BODY, vs, J, *vw[v]); o.append(np.r_[VIEWS[v].resid(L), df * 60])
    return o
def _job(a):
    x, i, h, parts = a; y = x.copy(); y[i] += h; r1 = full(y, parts); y[i] -= 2 * h; r0 = full(y, parts); return [(p - m) / (2 * h) for p, m in zip(r1, r0)]
def solve(x, x0, sig, iters, pool, log=True, wp=.10, tmax=60):
    t0 = time.time()
    n = len(PK) + len(CK); lam = .3; r = full(x); pr = lambda x: wp * (x - x0) / sig; cost = lambda r, x: sum((a * a).sum() for a in r) + (pr(x) ** 2).sum(); c = cost(r, x)
    for it in range(iters):
        jobs = [(x, i, sig[i] * .06, (0,) if i < n else (1,) if i < 2 * n else (0, 1)) for i in range(len(x))]; res = pool.map(_job, jobs, chunksize=4); J = [np.zeros((len(r[0]), len(x))), np.zeros((len(r[1]), len(x)))]
        for (a, i, h, ps), g in zip(jobs, res):
            for v, col in zip(ps, g): J[v][:, i] = col
        JJ = np.concatenate(J) * sig; rr = np.concatenate(r); w = 1 / np.sqrt(1 + (rr / .12) ** 2); JW = JJ * w[:, None]; Hs = JW.T @ JW + np.eye(len(x)) * wp ** 2; gs = JW.T @ (rr * w) + wp * pr(x); ok = False
        for _ in range(5):
            dx = -np.linalg.solve(Hs + lam * np.diag(np.diag(Hs) + 1e-4), gs); x1 = x + np.clip(dx, -.7, .7) * sig; r1 = full(x1); c1 = cost(r1, x1)
            if c1 < c: x, r, ok = x1, r1, True; dc = c - c1; c = c1; lam = max(lam * .35, 1e-3); break
            lam *= 4
        if log and it % 3 == 0: print(f'  it {it} cost {c:.4f} lam {lam:.3g}', flush=True)
        if not ok or dc < 3e-4 * c or time.time() - t0 > tmax: print('  stop', it, round(c, 3), 'ok' if ok else 'stuck'); break
    return x, c
# ------------------------------------------------------------------ moulding: push the surface onto the traced outline
SOFT = dict(hair=(['hair'], .036, 0), pony=(['hair'], .026, 1), skin=(['skinHead'], .034, 1), body=(['jacket', 'tee', 'collar'], .046, 1), armN=(['jacket', 'collar'], .040, 1), jeansN=(['jeans'], .038, 1), jeansF=(['jeans'], .038, 1), cuffN=(['cuff'], .030, 1), cuffF=(['cuff'], .030, 1), shoeN=(['shoe', 'sole'], .034, 1), shoeF=(['shoe', 'sole'], .034, 1), handN=(['skinHand'], .026, 1), handF=(['skinHand'], .026, 1))
KEEP = {(LI['hair'], LI['skin'])} | {(LI[a], LI[b]) for a in ('body', 'armN') for b in ('jeansN', 'jeansF')}      # inner borders worth moving; otherwise only true outlines
def mould(x, step=.75, maxpx=9):
    vw, S = unpack(x); vs, J = BODY.shape(S, PULL); pts = {}
    for v in VIEWS:
        q, c = vw[v.i]; L, _ = v.render(BODY, vs, J, q, c); Z = np.where(v.I >= 0, v.p[BODY.f[np.maximum(v.I, 0)], 2].mean(-1), 1e6); pit = c['pitch'] * D; up = np.array([0, np.cos(pit), -np.sin(pit)]); k = v.base['s'] * c['s'] * np.exp(c['ld']); lim = maxpx * v.ss * (1 if v.i == 0 else .45)
        for lb, (ps, sg, mir) in SOFT.items():
            m, rf = (L == LI[lb]), (v.L == LI[lb])
            if m.sum() < 30 or rf.sum() < 30: continue
            sd = cv2.GaussianBlur(sdf(rf.astype(np.uint8)).astype(np.float32), (0, 0), 1.); gy, gx = np.gradient(sd); e = edge(m); ys, xs = np.where(e & (v.ig == 0)); H, W = L.shape; own = []
            for y, xx in zip(ys, xs):
                ok = 0
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    a, b = min(max(y + dy, 0), H - 1), min(max(xx + dx, 0), W - 1)
                    if L[a, b] != LI[lb] and (L[a, b] == 0 or (LI[lb], L[a, b]) in KEEP) and Z[a, b] > Z[y, xx] + .004: ok = 1
                own.append(ok)
            own = np.array(own, bool); ys, xs = ys[own], xs[own]; d = sd[ys, xs]; g = np.stack([gx[ys, xs], gy[ys, xs]], 1); gn = np.sqrt((g * g).sum(1)) + 1e-6; use = (np.abs(d) < lim) & (gn > .5); ys, xs, d, g = ys[use], xs[use], d[use], (g / gn[:, None])[use]; st = max(1, len(ys) // 45)
            for y, xx, dd, gg in zip(ys[::st], xs[::st], d[::st], g[::st]):
                t = v.I[y, xx]; vi = BODY.f[t]; cc = vs[vi].mean(0); mv = -dd * gg / (v.ss * k / Z[y, xx]); w3 = np.array([1., 0, 0]) * mv[0] - up * mv[1]; Rb = sum(BODY.ww[vi[0], j] * v.R[BODY.wi[vi[0], j]] for j in range(4)); db = Rb.T @ w3 * step
                pts.setdefault((tuple(ps), sg), []).append((cc, db))
                if mir: pts[(tuple(ps), sg)].append((cc * [-1, 1, 1], db * [-1, 1, 1]))
    for (ps, sg), l in pts.items():
        if len(l) < 4: continue
        PULL.append(dict(parts=list(ps), s=sg, c=[[round(float(a), 4) for a in c] for c, _ in l], d=[[round(float(a), 5) for a in d] for _, d in l]))
# ------------------------------------------------------------------ measuring and drawing
def report(x, out, tag):
    vw, S = unpack(x); vs, J = BODY.shape(S, PULL); R = {}
    for v in VIEWS:
        L, _ = v.render(BODY, vs, J, *vw[v.i]); v.L1 = L; a, b = (v.L > 0) & (v.ig == 0), (L > 0) & (v.ig == 0); d = {'silhouette': (a & b).sum() / (a | b).sum()}
        far = cv2.dilate(v.ig, np.ones((7, 7), np.uint8)) == 0; ea, eb = edge(a) & far, edge(b) & far; da, db = cv2.distanceTransform((~ea).astype(np.uint8), cv2.DIST_L2, 5), cv2.distanceTransform((~eb).astype(np.uint8), cv2.DIST_L2, 5); d['px'] = (da[eb].mean() + db[ea].mean()) / 2 / v.ss; d['px95'] = max(np.percentile(da[eb], 95), np.percentile(db[ea], 95)) / v.ss
        for nm, ls in dict(hair=['hair'], pony=['pony'], skin=['skin'], jacket=['body', 'armN'], jeans=['jeansN', 'jeansF'], cuffs=['cuffN', 'cuffF'], shoes=['shoeN', 'shoeF'], hands=['handN', 'handF']).items(): A, B_ = np.isin(v.L, [LI[l] for l in ls]), np.isin(L, [LI[l] for l in ls]); d[nm] = (A & B_).sum() / max(1, (A | B_).sum())
        R[f'ref{v.i + 1}'] = {k: round(float(z), 3) for k, z in d.items()}
        x0, y0, x1, y1 = v.ref['box']; im = cv2.imread(os.path.join(REFS, v.ref['img']))[y0:y1, x0:x1]; z = 3 if v.i == 0 else 7; big = cv2.resize(im, None, fx=z, fy=z, interpolation=cv2.INTER_CUBIC); big = (255 * (big / 255.) ** .55).astype(np.uint8)
        COL = np.array([[30, 30, 30], [90, 60, 45], [150, 180, 215], [150, 130, 105], [70, 70, 70], [120, 80, 60], [160, 190, 225], [170, 150, 125], [100, 100, 100], [160, 190, 225], [160, 115, 75], [45, 80, 170], [180, 205, 235], [55, 95, 200], [190, 140, 95], [175, 205, 240]], np.uint8)
        def draw(img, lab, c, t):
            up = cv2.resize(lab, (img.shape[1], img.shape[0]), interpolation=cv2.INTER_NEAREST)
            for l in range(1, len(LAB)):
                m = (up == l).astype(np.uint8)
                if m.any(): cv2.drawContours(img, cv2.findContours(m, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)[0], -1, c, t)
        ov = big.copy(); draw(ov, v.L, (80, 255, 80), 1); draw(ov, L, (60, 60, 255), 1); flat = COL[cv2.resize(L, (big.shape[1], big.shape[0]), interpolation=cv2.INTER_NEAREST)]; df = np.zeros_like(big); A, B_ = (cv2.resize(m.astype(np.uint8), (big.shape[1], big.shape[0]), interpolation=cv2.INTER_NEAREST) for m in (v.L > 0, L > 0)); df[(A > 0) & (B_ > 0)] = (150, 150, 150); df[(A > 0) & (B_ == 0)] = (80, 255, 80); df[(A == 0) & (B_ > 0)] = (60, 60, 255); v.sheet = np.concatenate([big, ov, flat, df], 1)
    h = max(v.sheet.shape[0] for v in VIEWS); cv2.imwrite(os.path.join(out, f'{tag}.png'), np.concatenate([cv2.copyMakeBorder(v.sheet, 0, h - v.sheet.shape[0], 0, 8, cv2.BORDER_CONSTANT) for v in VIEWS], 1)); return R
def edge(m): m = m.astype(np.uint8); return (m - cv2.erode(m, np.ones((3, 3), np.uint8))) > 0
if __name__ == '__main__':
    mesh, REFS, OUT = sys.argv[1:4]; IT = int(sys.argv[4]) if len(sys.argv) > 4 else 24; T0 = time.time(); BODY = Body(mesh); VIEWS = [View(0, T.R1, 'R'), View(1, T.R2, 'L')]; PULL = []; x0, sig = start(); st = os.path.join(OUT, 'state.json'); x = x0.copy()
    if os.path.exists(st) and 'fresh' not in sys.argv:
        j = json.load(open(st)); m = dict(zip(j['k'], j['x'])); ks = [f'{v}.{k}' for v in (0, 1) for k in PK + CK] + SK; x = np.array([m.get(k, a) for k, a in zip(ks, x0)])
    if 'reset' in sys.argv:
        ks = [f'{v}.{k}' for v in (0, 1) for k in PK + CK] + SK
        for i, k in enumerate(ks):
            if k.split('.')[-1] in ('pn1', 'pn2') or k.split('.')[-1][:2] in ('hf', 'cu', 'th') or k in ('foot', 'footH', 'pony', 'hand'): x[i] = x0[i]
    mj = os.path.join(OUT, 'mold.json')
    if 'keep' in sys.argv and os.path.exists(mj): PULL[:] = json.load(open(mj))['pull']
    cv2.setNumThreads(1); full(x); print('ready', round(time.time() - T0, 1)); t = time.time(); full(x); print('eval ms', round((time.time() - t) * 1000)); print(json.dumps(report(x, OUT, 'before'))); TM = float(os.environ.get('TM', 50)); rounds = int(os.environ.get('MOULD', 0))
    if rounds:      # moulding rounds: push the outline, then let pose and camera settle (proportions frozen)
        for r_ in range(rounds):
            mould(x)
            if r_ % 2 == 1 and time.time() - T0 < TM:
                BODY.memo = (None, None); sg = sig.copy(); sg[-len(SK):] = 1e-6
                with Pool(4) as pool: x, c = solve(x, x0, sg, 2, pool, log=False, wp=.05)
            R = report(x, OUT, 'fit'); print('round', r_, {k: (R[k]['silhouette'], R[k]['px'], R[k]['px95']) for k in R}, flush=True)
    else:
        with Pool(4) as pool: x, c = solve(x, x0, sig, IT, pool, tmax=TM)
    R = report(x, OUT, 'fit'); print(json.dumps(R)); vw, S = unpack(x); ks = [f'{v}.{k}' for v in (0, 1) for k in PK + CK] + SK
    json.dump(dict(k=ks, x=[round(float(a), 5) for a in x]), open(st, 'w')); json.dump(dict(shape={k: round(float(a), 4) for k, a in S.items()}, pull=PULL), open(mj, 'w')); print({k: round(float(a), 3) for k, a in S.items()}); print('time', round(time.time() - T0, 1))
