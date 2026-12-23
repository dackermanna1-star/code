"""Patch-based mesh builder. Coordinates are three.js style: x along 7 Av tracks (north +), y up, z east.
quad(o, r, d): o = top-left corner seen from the front, r = right edge, d = down edge. Texture V runs along d."""
import numpy as np, json, gzip, math, base64
A = lambda *v: np.array(v, np.float64)
nrm = lambda v: v / max(np.linalg.norm(v), 1e-12)
# material layers: index, tile size in metres, mean albedo (linear) for the bake
MAT = {n: i for i, n in enumerate('floor wtile tactile cream concrete trackbed paint rust mezz stair rubber plastic galv rail body bench tie'.split())}
TILE = dict(floor=1.8288, wtile=1.2192, tactile=.6096, cream=2.4, concrete=3., trackbed=2.4, paint=1.5, rust=1.2, mezz=1.8288, stair=1.2, rubber=1., plastic=1.2, galv=1., rail=1., body=2.4, bench=1.4, tie=1.4)
ALB = dict(floor=(.085, .083, .078), wtile=(.52, .50, .44), tactile=(.40, .23, .03), cream=(.42, .37, .26), concrete=(.055, .05, .042), trackbed=(.03, .025, .02), paint=(.70, .70, .70), rust=(.035, .015, .008), mezz=(.17, .16, .14), stair=(.05, .046, .042), rubber=(.018, .017, .017), plastic=(.75, .75, .75), galv=(.14, .13, .10), rail=(.30, .28, .25), body=(.27, .26, .23), bench=(.09, .035, .012), tie=(.015, .011, .008))
SIGN, DECAL = 32, 48
srgb = lambda c: tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)
HEX = lambda h: tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))
GREEN, BLACK, CREAM, RED, YEL, WHITE, SOOT, DKGR = HEX('#245c36'), HEX('#1b1b1a'), HEX('#b9ae8c'), HEX('#7c1f1a'), HEX('#c9981f'), HEX('#c9c7bc'), HEX('#2b2825'), HEX('#3c3f40')

class Geo:
    grow = 0.
    def __init__(s, signs=None, decals=None):
        s.signs, s.decals = signs or {}, decals or {}; s.parts = []; s.patches = []; s.tf = np.eye(4); s.chunk = 'x'; s.page = 'A'; s.dens = 18.; s.nolm = False; s.lights = []; s.last = -1
        s.rng = np.random.default_rng(1234); s.S = 2048
    # --- raw patch: P (m,n,3) grid, N same or None, sizes in metres
    def patch(s, P, N, size, mat, tint=(1, 1, 1), emi=0., aux=0, dens=None, uv=None, uvo=None, lm=None, layer=None, smooth_idx=None):
        P = np.asarray(P, np.float64); m, n = P.shape[:2]
        t, r = np.mgrid[0:m, 0:n].astype(np.float64); r /= max(n - 1, 1); t /= max(m - 1, 1)
        if uv is None:
            uu, vv = r * size[0], t * size[1]
            if uvo is not None: uu, vv = uu + uvo[0], vv + uvo[1]
        else: uu, vv = uv
        T = TILE.get(mat, 1.)
        if uv is None or uvo is not None: uu = uu - math.floor(uu.min() / T) * T; vv = vv - math.floor(vv.min() / T) * T
        if lm is None:
            d = dens or s.dens; pid = len(s.patches); s.patches.append([s.page, max(2, int(math.ceil(size[0] * d)) + 1), max(2, int(math.ceil(size[1] * d)) + 1), 0, 0, 0]); L = np.stack([r, t], -1); s.last = pid
        else: pid, L = lm
        R, o = s.tf[:3, :3], s.tf[:3, 3]; det = np.linalg.det(R)
        W = P @ R.T + o; Nn = np.asarray(N, np.float64) @ R.T; Nn = Nn / np.maximum(np.linalg.norm(Nn, axis=-1, keepdims=True), 1e-9); Nn = np.broadcast_to(Nn, W.shape)
        i = np.arange(m * n).reshape(m, n); a, b, c, e = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel()
        idx = np.stack([a, e, c, a, c, b], 1) if det > 0 else np.stack([a, c, e, a, b, c], 1)
        k = m * n; ly = layer if layer is not None else MAT[mat]
        s.parts.append(dict(chunk=s.chunk, page=s.page, P=W.reshape(k, 3), N=Nn.reshape(k, 3), uv=np.stack([uu, vv], -1).reshape(k, 2), lm=np.broadcast_to(L, (m, n, 2)).reshape(k, 2), pid=pid, col=tint, emi=emi, layer=ly, aux=aux, idx=idx.reshape(-1), mat=mat)); return pid
    def quad(s, o, r, d, mat, tint=(1, 1, 1), emi=0., aux=0, dens=None, uv=None, lm=None, world=True, layer=None, rot=False, nu=1, nv=1):
        o, r, d = map(lambda v: np.asarray(v, np.float64), (o, r, d)); lr, ld = np.linalg.norm(r), np.linalg.norm(d); tt, rr = np.mgrid[0:nv + 1, 0:nu + 1]
        P = o + r * (rr / nu)[..., None] + d * (tt / nv)[..., None]; N = nrm(np.cross(d, r)); off = None
        if s.grow: P = P + nrm(r) * s.grow * (2 * rr / nu - 1)[..., None] + nrm(d) * s.grow * (2 * tt / nv - 1)[..., None]
        if uv is not None:
            u0, v0, u1, v1 = uv; uvg = (u0 + (u1 - u0) * rr / nu, v0 + (v1 - v0) * tt / nv)
        elif rot: uvg = ((ld * tt / nv) + (o @ nrm(d)), (lr * rr / nu) + (o @ nrm(r))); off = 1
        else: uvg = None; off = (o @ nrm(r), o @ nrm(d)) if world else (s.rng.uniform(0, 9), s.rng.uniform(0, 9))
        return s.patch(P, N, (lr, ld), mat, tint, emi, aux, dens, uvg, off, lm, layer)
    def rects(s, x0, x1, z0, z1, holes):
        out = [(x0, x1, z0, z1)]
        for hx0, hx1, hz0, hz1 in holes:
            nx = []
            for a, b, c, d in out:
                if hx0 >= b or hx1 <= a or hz0 >= d or hz1 <= c: nx.append((a, b, c, d)); continue
                if hx0 > a: nx.append((a, hx0, c, d))
                if hx1 < b: nx.append((hx1, b, c, d))
                m0, m1 = max(a, hx0), min(b, hx1)
                if hz0 > c: nx.append((m0, m1, c, hz0))
                if hz1 < d: nx.append((m0, m1, hz1, d))
            out = nx
        for r in out: s.grow = .0012; yield r; s.grow = 0.       # abutting panels overlap a hair, or their T-junctions sparkle

    def floor(s, x0, x1, z0, z1, y, mat, holes=(), up=True, **k):
        ids = []
        for a, b, c, d in s.rects(x0, x1, z0, z1, holes):
            if b - a < 1e-4 or d - c < 1e-4: continue
            ids.append((s.quad((a, y, c), (b - a, 0, 0), (0, 0, d - c), mat, **k) if up else s.quad((a, y, d), (b - a, 0, 0), (0, 0, c - d), mat, **k), (a, b, c, d)))
        return ids
    # box faces: x X y Y z Z (lower = min side)
    def box(s, a, b, mat, tint=(1, 1, 1), skip='', bev=0., dens=None, emi=0., aux=0, world=True, top=None, rot=''):
        a, b = np.minimum(a, b).astype(float), np.maximum(a, b).astype(float); (x0, y0, z0), (x1, y1, z1) = a, b; q = bev; dx, dy, dz = b - a - 2 * q; ids = {}
        F = {'Z': ((x0 + q, y1 - q, z1), (dx, 0, 0), (0, -dy, 0)), 'z': ((x1 - q, y1 - q, z0), (-dx, 0, 0), (0, -dy, 0)), 'X': ((x1, y1 - q, z1 - q), (0, 0, -dz), (0, -dy, 0)), 'x': ((x0, y1 - q, z0 + q), (0, 0, dz), (0, -dy, 0)),
             'Y': ((x0 + q, y1, z0 + q), (dx, 0, 0), (0, 0, dz)), 'y': ((x0 + q, y0, z1 - q), (dx, 0, 0), (0, 0, -dz))}
        for f, (o, r, d) in F.items():
            if f in skip: continue
            m, t = (top if f == 'Y' and top else (mat, tint)); ids[f] = s.quad(o, r, d, m, t, emi, aux, dens, world=world, rot=f in rot)
        if q > 0: s._bevel(a, b, q, mat, tint, ids, aux)
        return ids
    def _bevel(s, a, b, q, mat, tint, ids, aux):
        ax = {'x': (0, 0), 'X': (0, 1), 'y': (1, 0), 'Y': (1, 1), 'z': (2, 0), 'Z': (2, 1)}; lo, hi = a, b
        for f, g in ('xy', 'xY', 'Xy', 'XY', 'xz', 'xZ', 'Xz', 'XZ', 'yz', 'yZ', 'Yz', 'YZ'):
            if f not in ids or g not in ids: continue
            (i, u), (j, v) = ax[f], ax[g]; k = 3 - i - j; c = np.zeros((2, 2, 3)); c[..., i] = [[hi[i] if u else lo[i]] * 2, [(hi[i] - q) if u else (lo[i] + q)] * 2]; c[..., j] = [[(hi[j] - q) if v else (lo[j] + q)] * 2, [hi[j] if v else lo[j]] * 2]; c[:, 0, k] = lo[k] + q; c[:, 1, k] = hi[k] - q
            n = np.zeros(3); n[i] = 1 if u else -1; n[j] = 1 if v else -1; cr = np.cross(c[1, 0] - c[0, 0], c[0, 1] - c[0, 0])
            if cr @ n < 0: c = c[:, ::-1]
            pid = ids[f]; s.patch(c, nrm(n), (hi[k] - lo[k], q), mat, tint, aux=aux, lm=s.borrow(pid, c), uvo=(s.rng.uniform(0, 3), 0))
    def borrow(s, pid, P, off=0.):
        """lightmap coords of points P projected on an existing quad patch (in current tf space)"""
        src = next(p for p in reversed(s.parts) if p['pid'] == pid and len(p['P']) >= 4) if not hasattr(s, '_pc') or pid not in s._pc else s._pc[pid]
        if not hasattr(s, '_pc'): s._pc = {}
        s._pc[pid] = src; Q, L = src['P'], src['lm']; o = Q[0]; i1 = np.argmin(np.abs(L - [1, 0]).sum(1)); i2 = np.argmin(np.abs(L - [0, 1]).sum(1)); r, d = Q[i1] - o, Q[i2] - o
        W = np.asarray(P) @ s.tf[:3, :3].T + s.tf[:3, 3] - o; return pid, np.clip(np.stack([W @ r / (r @ r), W @ d / (d @ d)], -1), 0, 1)
    def tube(s, pts, r, seg, mat, tint=(1, 1, 1), dens=None, lm=None, caps=False, aux=0, emi=0.):
        pts = np.asarray(pts, np.float64); n = len(pts); T = np.gradient(pts, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); up = A(0, 1, 0) if abs(T[0][1]) < .9 else A(1, 0, 0); U = nrm(np.cross(up, T[0])); G, Nn = [], []; L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]); a = np.linspace(0, 2 * np.pi, seg + 1)
        rr = np.broadcast_to(r, n)
        for i in range(n):
            U = nrm(U - T[i] * (U @ T[i])); V = np.cross(T[i], U); ring = np.cos(a)[:, None] * U + np.sin(a)[:, None] * V; Nn.append(ring); G.append(pts[i] + ring * rr[i])
        G, Nn = np.array(G).transpose(1, 0, 2), np.array(Nn).transpose(1, 0, 2); rv = float(np.mean(rr)); uu = np.broadcast_to(L, (seg + 1, n)).copy(); vv = np.broadcast_to((a * rv)[:, None], (seg + 1, n)).copy()
        k = dict(lm=lm(G) if callable(lm) else lm) if lm is not None else {}
        pid = s.patch(G, Nn, (L[-1], 2 * np.pi * rv), mat, tint, emi, aux, dens, (uu, vv), 1, **k)
        if caps:
            for e, sg in ((0, -1), (-1, 1)):
                c = pts[e]; ring = G[:, e]; gg = np.stack([np.broadcast_to(c, ring.shape), ring] if sg > 0 else [ring, np.broadcast_to(c, ring.shape)]); s.patch(gg, T[e] * sg, (rv, rv), mat, tint, emi, aux, lm=(pid, np.full((2, seg + 1, 2), [0. if e == 0 else 1., .5])))
        return pid
    def lathe(s, prof, c, seg, mat, tint=(1, 1, 1), dens=None, lm=None, axis='y', aux=0, uv=None, layer=None, arc=2 * np.pi, a0=0., flat=False, emi=0.):
        """prof: [(r, h)...] bottom to top"""
        prof = np.asarray(prof, np.float64); a = np.linspace(0, arc, seg + 1) + a0; dr = np.gradient(prof[:, 0]); dh = np.gradient(prof[:, 1]); l = np.hypot(dr, dh) + 1e-9; nr, nh = dh / l, -dr / l; L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(prof, axis=0).T))])
        def B(r, h):
            v = np.stack([r[:, None] * np.sin(a), np.broadcast_to(h[:, None], (len(r), seg + 1)), r[:, None] * np.cos(a)], -1)
            return v if axis == 'y' else v[..., [1, 0, 2]] * [1, 1, -1] if axis == 'x' else v[..., [0, 2, 1]] * [1, -1, 1]
        G = B(prof[:, 0], prof[:, 1])[::-1] + np.asarray(c); N = B(nr, nh)[::-1]; R = prof[:, 0].max(); k = dict(lm=lm(G) if callable(lm) else lm) if lm is not None else {}
        if uv is not None: u0, v0, u1, v1 = uv; rr, tt = np.meshgrid(np.linspace(0, 1, seg + 1), 1 - L[::-1] / L[-1]); k.update(uv=(u0 + (u1 - u0) * rr, v0 + (v1 - v0) * tt))
        return s.patch(G, N, (arc * R, L[-1]), mat, tint, emi, aux, dens, layer=layer, **k)
    def extrude(s, prof, x0, x1, mat, tint=(1, 1, 1), dens=None, closed=True, lm=None, aux=0, caps=False, smooth=False, axis='x', emi=0.):
        """2D profile (z, y) listed clockwise seen from +x looking toward -x ... extruded along x; flat shaded strips sharing one lightmap patch"""
        p = np.asarray(prof, np.float64); p = np.vstack([p, p[:1]]) if closed else p; seg = np.diff(p, axis=0); l = np.linalg.norm(seg, axis=1); L = np.concatenate([[0], np.cumsum(l)]); tot = L[-1]; first = None
        for i in range(len(seg)):
            if l[i] < 1e-6: continue
            G = np.array([[(x0, p[i][1], p[i][0]), (x1, p[i][1], p[i][0])], [(x0, p[i + 1][1], p[i + 1][0]), (x1, p[i + 1][1], p[i + 1][0])]]); n = nrm(np.cross(G[1, 0] - G[0, 0], G[0, 1] - G[0, 0]))
            t0, t1 = L[i] / tot, L[i + 1] / tot
            if lm is not None: q = lm(G) if callable(lm) else lm
            elif first is None: pid = len(s.patches); d = dens or s.dens; s.patches.append([s.page, max(2, int(math.ceil(abs(x1 - x0) * d)) + 1), max(2, int(math.ceil(tot * d)) + 1), 0, 0, 0]); first = pid; q = (pid, np.array([[[0, t0], [1, t0]], [[0, t1], [1, t1]]], float))
            else: q = (first, np.array([[[0, t0], [1, t0]], [[0, t1], [1, t1]]], float))
            N = n
            if smooth:
                pr = nrm(np.cross(A(0, *(p[i] - p[i - 1] if i else seg[0])[::-1]), A(1, 0, 0))); nx = nrm(np.cross(A(0, *(seg[i + 1] if i + 1 < len(seg) else seg[i])[::-1]), A(1, 0, 0))); N = np.array([[nrm(pr + n)] * 2, [nrm(nx + n)] * 2])
            s.patch(G, N, (abs(x1 - x0), l[i]), mat, tint, emi, aux, uvo=(x0, L[i]), lm=q)
        return first
    def poly(s, pts, n, mat, tint=(1, 1, 1), lm=None, dens=None, apex=None):
        """convex cap polygon as fan of degenerate quads"""
        P = np.asarray(pts, float); c = P.mean(0) if apex is None else np.asarray(apex, float); ring = np.vstack([P, P[:1]]); G = np.stack([np.broadcast_to(c, ring.shape), ring]); cr = sum(np.cross(ring[i] - c, ring[i + 1] - c) for i in range(len(P)))
        if cr @ np.asarray(n, float) < 0: G = G[:, ::-1]
        e = np.ptp(P, axis=0).max(); return s.patch(G, nrm(np.asarray(n, float)), (e, e), mat, tint, dens=dens or 4, lm=lm)
    def sign(s, name, o, r, d, emi=0., aux=0, dens=None, lm=None, flipu=False, tint=(1, 1, 1), crop=None):
        q = s.signs[name]; u = list(q['u']); 
        if crop: w, h = u[2] - u[0], u[3] - u[1]; u = [u[0] + w * crop[0], u[1] + h * crop[1], u[0] + w * crop[2], u[1] + h * crop[3]]
        if flipu: u[0], u[2] = u[2], u[0]
        return s.quad(o, r, d, 'sign', tint, emi, aux, dens, uv=[x * 8 for x in u], lm=lm, layer=SIGN + q['p'])
    def decal(s, name, c, r, d, pid, tint=(1, 1, 1), lift=.0025, aux=0):
        """centred decal on patch pid. r,d = half extents vectors"""
        q = s.decals[name]; c, r, d = map(lambda v: np.asarray(v, float), (c, r, d)); n = nrm(np.cross(d, r)); o = c - r - d + n * lift; ch = s.chunk; s.chunk = ch + ':d'
        P = np.array([[o, o + 2 * r], [o + 2 * d, o + 2 * r + 2 * d]]); s.quad(o, 2 * r, 2 * d, 'decal', tint, 0, aux, uv=[x * 8 for x in q['u']], lm=s.borrow(pid, P), layer=DECAL + q['p']); s.chunk = ch
    # --- atlas packing
    def pack(s, pages):
        """pages: {group: [page indices]}, each 2048 square"""
        S = s.S; info = {}
        for grp, pg in pages.items():
            ids = [i for i, p in enumerate(s.patches) if p[0] == grp]
            if not ids: continue
            base = [(s.patches[i][1], s.patches[i][2]) for i in ids]; lo, hi = .2, 2.5; best = None
            def attempt(k):
                dim = []
                for w, h in base:
                    w2, h2 = max(2, int(round((w - 1) * k)) + 1), max(2, int(round((h - 1) * k)) + 1); rot = h2 > w2; dim.append((h2, w2, 1) if rot else (w2, h2, 0))
                order = sorted(range(len(ids)), key=lambda j: (-dim[j][1], -dim[j][0])); res = [None] * len(ids); shelves = [[] for _ in pg]; yy = [0] * len(pg)
                for j in order:
                    w, h, rot = dim[j]; w += 2; h += 2
                    if w > S or h > S: return None
                    ok = False
                    for q in range(len(pg)):
                        for sh in shelves[q]:
                            if sh[2] >= h and sh[1] + w <= S and (sh[2] <= h * 1.6 or sh[2] <= h + 3): res[j] = (q, sh[1] + 1, sh[0] + 1, dim[j]); sh[1] += w; ok = True; break
                        if ok: break
                        if yy[q] + h <= S: shelves[q].append([yy[q], w, h]); res[j] = (q, 1, yy[q] + 1, dim[j]); yy[q] += h; ok = True; break
                    if not ok: return None
                return res
            for _ in range(9):
                k = (lo + hi) / 2; r = attempt(k)
                if r: best, lo = (k, r), k
                else: hi = k
            for i, (q, x, y, (w, h, rot)) in zip(ids, best[1]): s.patches[i] = [grp, w, h, x, y, pg[q], rot]
            info[grp] = (len(ids), round(best[0], 3))
        return info
    def lmuv(s, p):
        g, w, h, x, y, pg, rot = s.patches[p['pid']]; L = p['lm'][:, ::-1] if rot else p['lm']; return np.stack([(x + .5 + L[:, 0] * (w - 1)) / s.S, (y + .5 + L[:, 1] * (h - 1)) / s.S], 1), pg
    def merged(s):
        out = {}
        for p in s.parts: out.setdefault(p['chunk'], []).append(p)
        return out
    def export(s, path, only=None):
        """binary: one gz blob, JSON manifest"""
        man = []; blob = bytearray()
        for name, ps in sorted(s.merged().items()):
            if only and not only(name): continue
            P = np.concatenate([p['P'] for p in ps]); lo, hi = P.min(0), P.max(0); c = np.round((lo + hi) / 2 * 64) / 64; step = 2. ** math.ceil(math.log2(max(np.abs(P - c).max(), .5) / 32000)); n = len(P)
            pos = np.round((P - c) / step).astype('<i2'); N = np.concatenate([p['N'] for p in ps]); uv = np.concatenate([p['uv'] for p in ps]); lm, pg = zip(*[s.lmuv(p) for p in ps]) if not s.nolm else ([np.zeros((len(p['P']), 2)) for p in ps], [0] * len(ps)); cnt = [len(p['P']) for p in ps]
            col = np.repeat(np.array([[*p['col'], min(p['emi'] / 20., 1)] for p in ps]), cnt, 0); mat = np.repeat(np.array([[p['layer'], q, p['aux'], 0] for p, q in zip(ps, pg)]), cnt, 0); off = np.cumsum([0] + cnt[:-1]); idx = np.concatenate([p['idx'] + o for p, o in zip(ps, off)]).astype('<u4')
            us = 2000 if np.abs(uv).max() < 16.3 else 1000; assert np.abs(uv).max() * us < 32700, (name, np.abs(uv).max())
            arr = [np.hstack([pos, np.zeros((n, 1), '<i2')]).astype('<i2'), np.round(np.hstack([N, np.zeros((n, 1))]) * 127).astype('i1'), np.round(uv * us).astype('<i2'), np.round(np.concatenate(lm) * 65535).astype('<u2'), np.round(np.clip(col, 0, 1) * 255).astype('u1'), mat.astype('u1'), idx if n > 65535 else idx.astype('<u2')]
            e = dict(n=name, v=n, i=len(idx), c=[float(x) for x in c], s=step, u=us, lo=[round(float(x), 3) for x in lo], hi=[round(float(x), 3) for x in hi], o=[])
            for a in arr:
                while len(blob) % 4: blob.append(0)
                e['o'].append(len(blob)); blob += a.tobytes()
            man.append(e)
        h = json.dumps(man).encode(); h += b' ' * (-len(h) % 4); raw = len(h).to_bytes(4, 'little') + h + bytes(blob)
        b = base64.b64encode(gzip.compress(raw, 9)); open(path, 'wb').write(b'\n'.join(b[i:i + 4096] for i in range(0, len(b), 4096)))    # text, so any static host serves it inline
        return len(man), sum(m['v'] for m in man), sum(m['i'] for m in man) // 3, len(raw)
