"""Everything sewn onto the jacket: lapels, collar, belt with buckle, zips with pullers, snaps, straps, felled seams. Each part: verts, quads, uv (metres along / across), material name."""
import pickle, collections; from cloth import *; from jacket import SH, EL, WR, HEM
class Surf:
    def __init__(s, v, q):
        c = v.mean(0); n = fnorm(v, q)
        if ((v - c) * n).sum() < 0: q = [list(a)[::-1] for a in q]
        s.v, s.q, s.t = v, q, tri(q); s.b = bvh(v, s.t); s.n = vnorm(v, s.t)
    def at(s, p): h = s.b.find_nearest(Vector(p)); f = s.t[h[2]]; w = bary(np.array(h[0]), s.v[f]); return np.array(h[0]), nrm(w @ s.n[f])
def bary(p, T): a, b, c = T; m = np.stack([b - a, c - a], 1); w, *_ = np.linalg.lstsq(m, p - a, rcond=None); u, v = np.clip(w, 0, 1); return np.array([1 - u - v, u, v])
def loop(q, v):
    c = collections.Counter(tuple(sorted(e)) for a in q for e in zip(a, list(a[1:]) + [a[0]])); adj = collections.defaultdict(list)
    for (a, b), n in c.items():
        if n == 1: adj[a].append(b); adj[b].append(a)
    L, seen = [], set()
    for s in adj:
        if s in seen: continue
        p = [s]; seen.add(s); x = s
        while True:
            y = [k for k in adj[x] if k not in seen]
            if not y: break
            x = y[0]; seen.add(x); p.append(x)
        L.append(p)
    return sorted(L, key=len, reverse=True)
def resample(P, n):
    P = np.asarray(P); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = np.linspace(0, s[-1], n); return np.stack([np.interp(t, s, P[:, k]) for k in range(3)], 1), t
def sm1(P, k=3):
    for _ in range(k): P = np.vstack([P[:1], P[1:-1] * .5 + (P[:-2] + P[2:]) * .25, P[-1:]])
    return P
def slab(G, th, uv=None, wrap=False):
    """a sheet of points (a, b, 3) made into a piece of leather with rounded edges"""
    a, b, _ = G.shape; du = np.gradient(G, axis=0); dv = np.gradient(G, axis=1); N = nrm(np.cross(du, dv)); R = []; U = []
    if uv is None: s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G[:, b // 2], axis=0), axis=1))]; w = np.concatenate([np.zeros((a, 1)), np.cumsum(np.linalg.norm(np.diff(G, axis=1), axis=2), 1)], 1); uv = np.stack([np.repeat(s[:, None], b, 1), w], -1)
    top = G + N * th * .5; bot = G - N * th * .5; e0 = G[:, :1] - nrm(dv[:, :1]) * th * .55; e1 = G[:, -1:] + nrm(dv[:, -1:]) * th * .55; ring = np.concatenate([top, e1, bot[:, ::-1], e0], 1); ur = np.concatenate([uv, uv[:, -1:], uv[:, ::-1], uv[:, :1]], 1); k = ring.shape[1]; v = ring.reshape(-1, 3); U = ur.reshape(-1, 2)
    f = [[i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j] for i in range(a - 1) for j in range(k)]
    for i, fl in ((0, 1), (a - 1, 0)):
        for j in range(b - 1): q = [i * k + j, i * k + j + 1, i * k + (2 * b - 1 - j) - 1 + 1 - 0, i * k + (2 * b - j) - 0]; q = [i * k + j, i * k + j + 1, i * k + 2 * b - 1 - j, i * k + 2 * b - j]; f.append(q if fl else q[::-1])
    v = np.asarray(v); m = fnorm(v, f)[:b].mean(0) @ N[0].mean(0); return v, ([q[::-1] for q in f] if m < 0 else f), U
def ribbon(S, P, w, lift=.0006, n=None, m=5, crown=.0004, taper=0):
    """a strip lying on the surface along a path"""
    P, s = resample(P, n or max(4, int(np.linalg.norm(np.diff(P, axis=0), axis=1).sum() / .008))); T = nrm(np.gradient(P, axis=0)); G = np.zeros((len(P), m, 3)); U = np.zeros((len(P), m, 2)); NN = []
    for i in range(len(P)):
        p, N = S.at(P[i]); NN.append(N); d = nrm(np.cross(N, T[i])); ww = w * (1 if not taper else min(1, .25 + i / taper, .25 + (len(P) - 1 - i) / taper))
        for j, x in enumerate(np.linspace(-1, 1, m)): c, N2 = S.at(p + d * x * ww / 2); G[i, j] = c + N2 * (lift + crown * (1 - x * x) if abs(x) < .99 else -.0004); U[i, j] = (s[i], (x * .5 + .5) * w)
    a, b, _ = G.shape; f = [[i * b + j, i * b + j + 1, (i + 1) * b + j + 1, (i + 1) * b + j] for i in range(a - 1) for j in range(b - 1)]; v = G.reshape(-1, 3); m_ = (fnorm(v, f) * np.repeat(np.array(NN), b, 0)).sum(); return v, ([q[::-1] for q in f] if m_ < 0 else f), U.reshape(-1, 2)
def lathe(prof, k=14):
    a = np.linspace(0, 2 * np.pi, k, endpoint=False); v = np.vstack([np.c_[r * np.cos(a), r * np.sin(a), np.full(k, z)] for r, z in prof]); f = [[i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j] for i in range(len(prof) - 1) for j in range(k)]; return v, f
def place(v, p, N, T): z = nrm(N); x = nrm(T - z * (T @ z)); return p + v @ np.stack([x, np.cross(z, x), z])
def snap(p, N, r=.0054): v, f = lathe([(r, -.0005), (r, .0009), (r * .92, .0016), (r * .6, .0024), (r * .25, .0028), (.0001, .0028)]); return place(v, p, N, np.array([.3, .2, .9])), f, v[:, :2] * 0, 'metal'
def boxr(sx, sy, sz, r=.0006):
    o = bpy.data.meshes.new('b'); import bmesh; b = bmesh.new(); bmesh.ops.create_cube(b, size=1.); [setattr(v, 'co', Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))) for v in b.verts]; bmesh.ops.bevel(b, geom=b.edges[:], offset=r, segments=2, affect='EDGES', profile=.6); b.to_mesh(o); v = np.array([p.co for p in o.vertices]); f = [list(p.vertices) for p in o.polygons]; b.free(); return v, f
def puller(p, N, T, L=.022):     # slider body and a hanging tab
    out = []; v, f = boxr(.0085, .0062, .0030); out.append((place(v, p + N * .0016, N, T), f, v[:, :2] * 0, 'metal')); v, f = boxr(.0030, .0034, .0022); out.append((place(v, p + N * .0036, N, T), f, v[:, :2] * 0, 'metal'))
    th = np.linspace(0, 2 * np.pi, 21)[:-1]; k = 7; D = np.array([0, 0, -1.]); D = nrm(D - N * (D @ N)); c = p + N * .0042 + D * (L * .5); X = nrm(np.cross(N, D)); ring = [c + D * (np.sign(np.sin(t)) * abs(np.sin(t)) ** .55 * L * .5) + X * (np.sign(np.cos(t)) * abs(np.cos(t)) ** .55 * .0036) for t in th]; V = []
    for i, q in enumerate(ring):
        t = nrm(ring[(i + 1) % 20] - ring[i - 1]); a = nrm(np.cross(t, N)); 
        for j in range(k): ph = 2 * np.pi * j / k; V.append(q + a * np.cos(ph) * .0011 + N * np.sin(ph) * .0008)
    out.append((np.array(V), [[i * k + j, ((i + 1) % 20) * k + j, ((i + 1) % 20) * k + (j + 1) % k, i * k + (j + 1) % k] for i in range(20) for j in range(k)], np.zeros((len(V), 2)), 'metal')); return out
def build(v, q):
    S = Surf(v, q); P = []; L = loop(q, v)[0]; e = v[L]
    # order the big loop: start at the left hem corner in front
    i0 = int(np.argmin(np.linalg.norm(e - [.15, .086, HEM], axis=1))); L = L[i0:] + L[:i0]; e = v[L]
    if e[3, 2] < e[0, 2] + .005: L = [L[0]] + L[1:][::-1]; e = v[L]
    nk = [int(np.argmin(np.linalg.norm(e - np.array([.045, s * .062, 1.456]), axis=1))) for s in (1, -1)]; h2 = int(np.argmin(np.linalg.norm(e - [.15, -.086, HEM], axis=1))); fl, neck, fr, hem = e[:nk[0] + 1], e[nk[0]:nk[1] + 1], e[nk[1]:h2 + 1], np.vstack([e[h2:], e[:1]]); fl, neck, fr, hem = [sm1(a, 6) for a in (fl, neck, fr, hem)]; info = dict(fl=fl, neck=neck, fr=fr, hem=hem)
    for s, ed in ((1, fl), (-1, fr[::-1])):
        # front band and its zip
        E, t = resample(ed, 60); y = np.array([0, s, 0]); inn = []
        for p in E: c, N = S.at(p); inn.append(c + nrm(y - N * (y @ N)) * .010)
        P.append((*ribbon(S, np.array(inn), .017, .0010, 60), 'seam')); 
        zi = np.array([S.at(p)[0] + nrm(y - S.at(p)[1] * (y @ S.at(p)[1])) * .0012 for p in E]); P.append((*ribbon(S, zi, .0085, .0021, 90, 5, .0004), 'zip'))
        if s > 0: c, N = S.at(zi[3]); P += puller(c + N * .002, N, nrm(E[4] - E[2]))
        # lapel: turned back from the break line, widest under the collar notch
        R, t = resample(ed[ed[:, 2] > 1.205], 30); u = t / t[-1]; w = np.interp(u, [0, .12, .4, .72, .86, .93, 1], [.004, .022, .052, .078, .084, .062, .050]); m = 12; G = np.zeros((30, m, 3))
        for i, p in enumerate(R):
            c, N = S.at(p); d = nrm(y + np.array([-.15, 0, -.10 + .30 * u[i]])); x = c - y * .002; G[i, 0] = x + N * .0015
            for j in range(1, m): c, N = S.at(G[i, j - 1] - N * .003 + nrm(d - N * (d @ N)) * w[i] / (m - 1)); f = j / (m - 1); G[i, j] = c + N * (.0042 + .0050 * np.sin(np.pi * min(1, f * 1.6)) * (1 - f) + .0016 * f * np.sin(u[i] * 5 + s))
        G = np.stack([sm1(G[:, j], 2) for j in range(m)], 1); G = np.stack([sm1(G[i], 1) for i in range(30)], 0); P.append((*slab(G, .0026), 'leather')); info.setdefault('lapel', []).append(G)
        for i, j in ((24, m - 2), (4, 2) if 0 else (24, m - 2)): du, dv = G[i + 1, j] - G[i - 1, j], G[i, j + 1] - G[i, j - 1]; N = nrm(np.cross(du, dv)); N = N * np.sign(N @ S.at(G[i, j])[1]); P.append(snap(G[i, j] + N * .0013, N)); break
        # slanted hip pocket and sleeve zip
        a = np.array([.128, s * .112, 1.215]); b = np.array([.085, s * .142, 1.150]); pth = np.array([S.at(a + (b - a) * k)[0] for k in np.linspace(0, 1, 12)]); P.append((*ribbon(S, pth, .021, .0008, 16, 5, .0005), 'seam')); P.append((*ribbon(S, pth, .0085, .0019, 24, 5, .0004), 'zip')); c, N = S.at(pth[1]); P += puller(c + N * .002, N, nrm(pth[2] - pth[0]))
        m1 = np.array([1, s, 1]); ax = nrm(WR - EL); out = nrm(np.array([-.45, .75, .35]) - ax * (np.array([-.45, .75, .35]) @ ax)); pth = np.array([S.at((EL + ax * q_ + out * .06) * m1)[0] for q_ in np.linspace(.115, np.linalg.norm(WR - EL) * .945, 16)]); P.append((*ribbon(S, pth, .021, .0008, 18, 5, .0005), 'seam')); P.append((*ribbon(S, pth, .0085, .0019, 30, 5, .0004), 'zip')); c, N = S.at(pth[2]); P += puller(c + N * .002, N, nrm(pth[3] - pth[1]), .019)
        # shoulder strap
        a = np.array([-.012, s * .158, 1.43]); b = np.array([-.010, s * .082, 1.47]); pp = [S.at(a + (b - a) * k + [0, 0, .02]) for k in np.linspace(0, 1, 14)]; T = nrm(b - a); G = np.zeros((14, 7, 3))
        for i, (c, N) in enumerate(pp):
            d = nrm(np.cross(N, T)); wd = .017 * (1 if i > 1 else (.55, .9)[i])
            for j, x in enumerate(np.linspace(-1, 1, 7)): c2, N2 = S.at(c + d * x * wd); G[i, j] = c2 + N2 * (.0030 + .0025 * np.sin(np.pi * i / 13))
        P.append((*slab(G, .0024), 'leather')); c, N = pp[2]; P.append(snap(c + N * .0052, N, .0048))
        # seams: armhole, side, sleeve
        ang = np.linspace(0, 2 * np.pi, 40); cen = np.array([.012, s * .152, 1.375]); ax2 = nrm(np.array([0, s * .86, .42])); e1 = np.array([1., 0, 0]); e2 = nrm(np.cross(ax2, e1)); pr = []
        for k in ang: h = S.b.ray_cast(Vector(cen), Vector(e1 * np.cos(k) + e2 * np.sin(k)), .16); pr.append(np.array(h[0]) if h[0] is not None else None)
        pr = [p for p in pr if p is not None]; 
        if len(pr) > 8: P.append((*ribbon(S, sm1(np.array(pr), 4), .010, .0005, 70, 5, .0007), 'seam'))
        la = np.linalg.norm(WR - EL); pth = [S.at((SH + (EL - SH) * k + np.array([-.075, .02, 0])) * m1)[0] for k in np.linspace(.12, 1, 14)] + [S.at((EL + ax * la * k + np.array([-.07, .015, -.02])) * m1)[0] for k in np.linspace(.1, .5, 6)]; P.append((*ribbon(S, sm1(np.array(pth), 5), .009, .0005, 50, 5, .0005), 'seam'))
        pth = [S.at(np.array([-.09, s * np.interp(z, [1.10, 1.36], [.070, .098]), z]))[0] for z in np.linspace(1.135, 1.362, 24)]; P.append((*ribbon(S, sm1(np.array(pth), 3), .009, .0005, 40, 5, .0005), 'seam'))
    # yoke across the back
    pth = [S.at(np.array([-.10, y, 1.362]))[0] for y in np.linspace(-.150, .150, 40)]; P.append((*ribbon(S, sm1(np.array(pth), 3), .009, .0005, 60, 5, .0005), 'seam'))
    # cuffs' bound edge
    # belt
    H, t = resample(hem, 120); G = np.zeros((120, 6, 3)); 
    for i, p in enumerate(H):
        for j in range(6): c, N = S.at(p + [0, 0, -.004 + .0066 * j]); c[2] = p[2] - .004 + .0066 * j; N[2] *= .2; N = nrm(N); G[i, j] = c + N * (.0040 + .0008 * np.sin(np.pi * j / 5))
    G = np.stack([sm1(G[:, j], 5) for j in range(6)], 1); P.append((*slab(G, .0030), 'leather')); info['belt'] = G
    def fr_(i): c = G[i].mean(0); T = nrm(G[i + 1].mean(0) - G[i - 1].mean(0)); U = nrm(G[i, -1] - G[i, 0]); return c, T, U, nrm(np.cross(T, U)) * np.sign(np.cross(T, U) @ (c - [.03, 0, c[2]]))
    for i in (14, 40, 60, 80, 106):      # loops
        c, T, U, N = fr_(i); g = np.array([[c + N * (.0028 + .001 * np.cos(x * 1.2)) + U * y_ + T * x * .0045 for x in (-1, 0, 1)] for y_ in np.linspace(-.021, .021, 7)]); P.append((*slab(g, .0018), 'leather'))
    i = 113; c, T, U, N = fr_(i); k = 8; V, f = [], []; ring = [(-.017, -.0205), (.017, -.0205), (.017, .0205), (-.017, .0205)]; pts = []
    for a in range(4):
        A_, B_ = np.array(ring[a]), np.array(ring[(a + 1) % 4])
        for s_ in np.linspace(.12, .88, 5): pts.append(A_ + (B_ - A_) * s_)
    n = len(pts)
    for a in range(n):
        p = pts[a]; d = nrm(np.array(pts[(a + 1) % n]) - np.array(pts[a - 1])); o = np.array([d[1], -d[0]])
        for j in range(k): ph = 2 * np.pi * j / k; w2 = p + o * np.cos(ph) * .0026; V.append(c + T * w2[0] + U * w2[1] + N * (.0052 + np.sin(ph) * .0019))
    f = [[a * k + j, ((a + 1) % n) * k + j, ((a + 1) % n) * k + (j + 1) % k, a * k + (j + 1) % k] for a in range(n) for j in range(k)]; P.append((np.array(V), f, np.zeros((len(V), 2)), 'metal')); vb, fb = boxr(.034, .0032, .0026); P.append((place(vb, c + N * .0072 + T * .002, N, T), fb, vb[:, :2] * 0, 'metal'))
    for i in (92, 97, 102): c, T, U, N = fr_(i); P.append(snap(c + N * .0022, N, .0028))     # eyelets
    # collar: stands at the back of the neck, folds over, ends in two points
    K, t = resample(neck, 64); K = sm1(K, 6); T = nrm(np.gradient(K, axis=0)); G = np.zeros((64, 15, 3)); cen = np.array([-.004, 0, 0]); 
    for i, p in enumerate(K):
        a = min(i, 63 - i) / 31.5; o = p - cen; o[2] = 0; o = nrm(o); st = .024 + .010 * sm(.15, .7, a); fall = .050 + .010 * sm(.3, 0, a); lean = np.interp(a, [0, .3, 1], [.55, .30, .10]); up = nrm(np.array([0, 0, 1.]) + o * lean * .8); prof = []
        base = p + o * .001 - [0, 0, .004]
        for x in np.linspace(0, 1, 5): prof.append(base + up * st * x - o * .004 * np.sin(x * np.pi * .5))
        top_ = prof[-1]; rr = .0048
        for x in (.6, 1.2, 1.9): prof.append(top_ + up * rr * np.sin(x) * .9 + o * rr * (1 - np.cos(x)))
        q = prof[-1]; dn = nrm(o * (.42 + .35 * (1 - a)) - np.array([0, 0, 1.]))
        for x in np.linspace(.14, 1, 7): prof.append(q + dn * fall * x)
        G[i] = prof
    for j in range(8, 15):       # the fall rests on the shoulders
        for i in range(64):
            c, N = S.at(G[i, j]); d = (G[i, j] - c) @ N; need = .0058 + .002 * (14 - j) / 6
            if d < need: G[i, j] = c + N * need
    for i in (0, 1, 2, 61, 62, 63): k = (3 - min(i, 63 - i)) / 3; G[i, 8:] += (np.array([.030, 0, -.004]) * k)[None] * np.linspace(0, 1, 7)[:, None]
    G = np.stack([sm1(G[:, j], 3) for j in range(15)], 1); P.append((*slab(G, .0026), 'leather')); info['collar'] = G
    for i in (3, 60): j = 12; N = nrm(np.cross(G[i + 1, j] - G[i - 1, j], G[i, j + 1] - G[i, j - 1])); N *= np.sign(N @ S.at(G[i, j])[1]); P.append(snap(G[i, j] + N * .0013, N))
    return P, info
if __name__ == '__main__':
    import sys, time; t = time.time(); w, q, *_ = pickle.load(open(sys.argv[1], 'rb')); P, info = build(np.asarray(w), q); print('parts', len(P), 'verts', sum(len(p[0]) for p in P), 'quads', sum(len(p[1]) for p in P), round(time.time() - t, 1)); g = collections.defaultdict(lambda: [[], [], 0])
    for v, f, u, m in P: a = g[m]; a[0].append(v); a[1] += [[i + a[2] for i in x] for x in f]; a[2] += len(v)
    pickle.dump({'parts': P, 'info': info, **{m: (np.vstack(a[0]), a[1]) for m, a in g.items()}}, open('../trim.pkl', 'wb'))
