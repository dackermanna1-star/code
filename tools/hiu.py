"""Shared geometry toolkit: mesh builder in runtime space (x right, y up, z towards the garden), pack IO, lightmap atlas."""
import json, struct, math, os
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def norm(v):
    v = np.asarray(v, float)
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


def smooth_normals(P, I, tol=1e-4, angle=None):
    P = np.asarray(P, float); T = np.asarray(I).reshape(-1, 3)
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    _, inv = np.unique(np.round(P / tol).astype(np.int64), axis=0, return_inverse=True)
    inv = inv.reshape(-1); acc = np.zeros((inv.max() + 1, 3))
    for k in range(3): np.add.at(acc, inv[T[:, k]], fn)
    return norm(acc)[inv]


def box_uv(P, N):
    a = np.abs(N); k = a.argmax(1); U = np.empty((len(P), 2))
    U[k == 0] = P[k == 0][:, [2, 1]]; U[k == 1] = P[k == 1][:, [0, 2]]; U[k == 2] = P[k == 2][:, [0, 1]]
    return U


def rot_y(P, a):
    c, s = math.cos(a), math.sin(a); P = np.asarray(P, float)
    return np.stack([P[..., 0] * c + P[..., 2] * s, P[..., 1], -P[..., 0] * s + P[..., 2] * c], -1)


class Atlas:
    """Shelf packer. Charts are requested in metres; texel density is solved so everything fits."""
    def __init__(self, size): self.size, self.charts = size, []
    def alloc(self, w, h, dens=1.0): self.charts.append([w, h, dens, 0, 0]); return len(self.charts) - 1
    def pack(self, pad=3):
        lo, hi = .005, 1.0
        for _ in range(26):
            mid = (lo + hi) / 2
            if self._try(mid, pad): hi = mid
            else: lo = mid
        assert self._try(hi, pad); self.texel = hi; self.pad = pad
    def _try(self, t, pad):
        x = y = shelf = 0; S = self.size
        for i in sorted(range(len(self.charts)), key=lambda i: -self.charts[i][1] * self.charts[i][2]):
            c = self.charts[i]; w = math.ceil(c[0] * c[2] / t) + 1 + 2 * pad; h = math.ceil(c[1] * c[2] / t) + 1 + 2 * pad
            if w > S: return False
            if x + w > S: x, y, shelf = 0, y + shelf, 0
            if y + h > S: return False
            c[3], c[4] = x, y; x += w; shelf = max(shelf, h)
        return True
    def uv(self, chart, L):
        c = self.charts[chart]; k = c[2] / self.texel
        return np.stack([(c[3] + self.pad + .5 + L[:, 0] * k) / self.size, (c[4] + self.pad + .5 + L[:, 1] * k) / self.size], -1)


class Builder:
    """Accumulates geometry in groups keyed by (part, room, material, kind). kind: L lightmap, V vertex-lit, P probe-lit."""
    def __init__(self, atlas=None):
        self.g, self.atlas, self.room, self.part, self.kind = {}, atlas, None, None, 'V'
        self.xf = None; self.seg = .4
    def emit(self, mat, P, N, U, I, C=None, chart=None, L=None, kind=None):
        P = np.asarray(P, float); N = np.asarray(N, float)
        if self.xf is not None:
            o, a, s = self.xf; P = rot_y(P * s, a) + np.asarray(o, float); N = rot_y(N, a)
        kind = kind or self.kind; k = (self.part, self.room, mat, kind)
        g = self.g.setdefault(k, dict(P=[], N=[], U=[], I=[], C=[], L=[], ch=[], n=0))
        n = len(P); g['P'].append(P); g['N'].append(N); g['U'].append(np.asarray(U, float)); g['I'].append(np.asarray(I, np.int64).ravel() + g['n'])
        g['C'].append(np.full((n, 3), 1.) if C is None else np.broadcast_to(np.asarray(C, float), (n, 3)))
        g['L'].append(np.zeros((n, 2)) if L is None else L); g['ch'].append(np.full(n, -1 if chart is None else chart)); g['n'] += n
    # ---- primitives
    def quad(self, mat, o, eu, ev, chart=None, lo=(0, 0), uvo=None, kind=None, flip=False, C=None, seg=None):
        """Rectangle o + u*eu + v*ev; normal = eu x ev."""
        o, eu, ev = (np.asarray(x, float) for x in (o, eu, ev)); lu, lv = np.linalg.norm(eu), np.linalg.norm(ev)
        if lu < 1e-6 or lv < 1e-6: return
        N = norm(np.cross(eu, ev)); s = seg or self.seg
        nu, nv = (1, 1) if chart is not None else (max(1, math.ceil(lu / s)), max(1, math.ceil(lv / s)))
        a, b = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing='ij'); a, b = a.ravel(), b.ravel()
        P = o + a[:, None] * eu + b[:, None] * ev; i = (np.arange(nu)[:, None] * (nv + 1) + np.arange(nv)).ravel()
        I = np.stack([i, i + nv + 1, i + nv + 2, i, i + nv + 2, i + 1], -1)
        U = box_uv(P, np.broadcast_to(N, P.shape)) if uvo is None else np.stack([uvo[0] + a * lu, uvo[1] + b * lv], -1)
        self.emit(mat, P, np.broadcast_to(N, P.shape), U, I, C, chart, None if chart is None else np.stack([lo[0] + a * lu, lo[1] + b * lv], -1), kind)
    def box(self, mat, mn, mx, b=.004, skip='', C=None, grain=None, seg=None, kind=None):
        """Chamfered box with soft edge normals. grain='x'|'y'|'z' runs the texture's V axis along that direction."""
        mn, mx = np.minimum(mn, mx).astype(float), np.maximum(mn, mx).astype(float); d = mx - mn; b = min(b, d.min() * .45); s = seg or self.seg
        off = np.random.rand(2) * 3 if grain else np.zeros(2); corner = {}; P, N, U, I = [], [], [], []; base = 0
        for ax in range(3):
            for sg in (-1, 1):
                if '-+'[(sg + 1) // 2] + 'xyz'[ax] in skip: continue
                u, v = [(1, 2), (2, 0), (0, 1)][ax]
                if sg < 0: u, v = v, u
                lu, lv = d[u] - 2 * b, d[v] - 2 * b; nu, nv = max(1, math.ceil(lu / s)), max(1, math.ceil(lv / s))
                a, c = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing='ij'); a, c = a.ravel(), c.ravel()
                Q = np.zeros((len(a), 3)); Q[:, ax] = mx[ax] if sg > 0 else mn[ax]; Q[:, u] = mn[u] + b + a * lu; Q[:, v] = mn[v] + b + c * lv
                n = np.zeros(3); n[ax] = sg; i = (np.arange(nu)[:, None] * (nv + 1) + np.arange(nv)).ravel()
                I.append(np.stack([i, i + nv + 1, i + nv + 2, i, i + nv + 2, i + 1], -1).ravel() + base)
                NN = np.broadcast_to(n, Q.shape); uv = box_uv(Q, NN)
                if grain:
                    g = 'xyz'.index(grain); o = [k for k in range(3) if k != ax]
                    va = g if g in o else o[1]; ua = [k for k in o if k != va][0]; uv = np.stack([Q[:, ua], Q[:, va]], -1) + off
                P.append(Q); N.append(NN); U.append(uv)
                for cu, cv, k in ((0, 0, 0), (0, 1, nv), (1, 0, nu * (nv + 1)), (1, 1, nu * (nv + 1) + nv)):
                    key = [0, 0, 0]; key[ax] = sg; key[u] = 1 if cu else -1; key[v] = 1 if cv else -1; corner[(ax, tuple(key))] = base + k
                base += len(Q)
        if b > 0 and not skip or b > .0015:
            tri = []
            for ax in range(3):          # edge strips between the two faces sharing an edge that runs along ax
                p, q = [(1, 2), (2, 0), (0, 1)][ax]
                for sp in (-1, 1):
                    for sq in (-1, 1):
                        ks = []
                        for e in (-1, 1):
                            k = [0, 0, 0]; k[ax] = e; k[p] = sp; k[q] = sq; ks.append(tuple(k))
                        c = [corner.get((p, ks[0])), corner.get((p, ks[1])), corner.get((q, ks[1])), corner.get((q, ks[0]))]
                        if None in c: continue
                        tri += [c[0], c[1], c[2], c[0], c[2], c[3]] if sp * sq > 0 else [c[0], c[2], c[1], c[0], c[3], c[2]]
            for k in [(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]:
                c = [corner.get((ax, k)) for ax in range(3)]
                if None in c: continue
                tri += c if k[0] * k[1] * k[2] > 0 else c[::-1]
            I.append(np.array(tri, int))
        if P: self.emit(mat, np.concatenate(P), np.concatenate(N), np.concatenate(U), np.concatenate(I).astype(int), C, kind=kind)
    def surf(self, mat, P, nu, nv, wrap=False, uvs=None, flip=False, C=None, kind=None, weld=True):
        """Grid surface, P shaped (nu,nv,3)."""
        P = np.asarray(P, float).reshape(nu, nv, 3); i = (np.arange(nu - 1)[:, None] * nv + np.arange(nv - 1)).ravel()
        I = np.stack([i, i + nv, i + nv + 1, i, i + nv + 1, i + 1], -1)
        if flip: I = I[:, ::-1]
        if uvs is None:
            du = np.concatenate([np.zeros((1, nv)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=-1), 0)]).mean(1); dv = np.concatenate([np.zeros((nu, 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=-1), 1)], 1).mean(0)
            uvs = np.stack(np.meshgrid(du, dv, indexing='ij'), -1)
        Q = P.reshape(-1, 3); self.emit(mat, Q, smooth_normals(Q, I), np.asarray(uvs).reshape(-1, 2), I, C, kind=kind)
    def lathe(self, mat, prof, c=(0, 0, 0), n=28, sx=1, sz=1, C=None, flip=False, kind=None, power=2.0):
        """Revolve [(r,y)...] about a vertical axis; power>2 gives a rounded-rectangle footprint."""
        t = np.linspace(0, 2 * math.pi, n + 1); ct, st = np.cos(t), np.sin(t); e = 2 / power
        cx, cz = np.sign(ct) * np.abs(ct) ** e, np.sign(st) * np.abs(st) ** e; pr = np.asarray(prof, float)
        P = np.stack([c[0] + cx[:, None] * pr[None, :, 0] * sx, np.broadcast_to(c[1] + pr[None, :, 1], (n + 1, len(pr))), c[2] + cz[:, None] * pr[None, :, 0] * sz], -1)
        self.surf(mat, P, n + 1, len(pr), C=C, flip=not flip, kind=kind)
    def tube(self, mat, path, r, n=8, C=None, kind=None, caps=False):
        p = np.asarray(path, float); r = np.broadcast_to(np.asarray(r, float), (len(p),)); d = norm(np.gradient(p, axis=0)); up = np.array([0, 1., 0]) if abs(d[0][1]) < .9 else np.array([1., 0, 0]); rows = []
        for i in range(len(p)):
            s = norm(np.cross(d[i], up)); up = norm(np.cross(s, d[i])); t = np.linspace(0, 2 * math.pi, n + 1); rows.append(p[i] + r[i] * (np.cos(t)[:, None] * s + np.sin(t)[:, None] * up))
        self.surf(mat, np.array(rows), len(p), n + 1, C=C, kind=kind)
        if caps:
            for e, sg in ((0, -1), (-1, 1)):
                Q = np.concatenate([rows[e][:-1], [p[e]]]); I = np.array([[j, (j + 1) % n, n] for j in range(n)]); I = I if sg > 0 else I[:, ::-1]; self.emit(mat, Q, np.broadcast_to(d[e] * sg, Q.shape), Q[:, :2], I, C, kind=kind)
    def cyl(self, mat, c, r, h, n=20, b=.004, C=None, kind=None): self.lathe(mat, [(0, 0), (r - b, 0), (r, b), (r, h - b), (r - b, h), (0, h)], c, n, C=C, kind=kind)
    def cushion(self, mat, c, size, r=.06, puff=.02, wr=.004, n=9, C=None, seed=0, tilt=0, flat_bottom=False):
        """Upholstered block: rounded box, inflated faces, low-frequency wrinkles."""
        rng = np.random.RandomState(seed + int(abs(c[0]) * 97 + abs(c[2]) * 31)); h = np.asarray(size, float) / 2; r = min(r, h.min() * .95); Ps, Is, Us, base = [], [], [], 0
        w = rng.rand(5, 3) * 9 + 3; ph = rng.rand(5) * 7
        for ax in range(3):
            for sg in (-1, 1):
                u, v = [(1, 2), (2, 0), (0, 1)][ax]
                if sg < 0: u, v = v, u
                t = np.sin(np.linspace(-1, 1, n) * math.pi / 2); a, b = np.meshgrid(t, t, indexing='ij'); Q = np.zeros((n * n, 3)); Q[:, ax] = sg; Q[:, u] = a.ravel(); Q[:, v] = b.ravel()
                X = Q * h; inner = np.clip(X, -(h - r), h - r); D = norm(X - inner + 1e-9 * Q); P = inner + D * r
                bulge = puff * ((1 - np.abs(P[:, u] / h[u]) ** 2.5) * (1 - np.abs(P[:, v] / h[v]) ** 2.5)).clip(0) * (0 if flat_bottom and ax == 1 and sg < 0 else 1)
                wv = sum(np.sin(P @ w[k] + ph[k]) for k in range(5)) / 5 * wr; P = P + D * (bulge + wv)[:, None]
                i = (np.arange(n - 1)[:, None] * n + np.arange(n - 1)).ravel(); Is.append(np.stack([i, i + n, i + n + 1, i, i + n + 1, i + 1], -1) + base); Ps.append(P); Us.append(P[:, [u, v]] + rng.rand(2)); base += n * n
        P, I = np.concatenate(Ps), np.concatenate(Is)
        N = smooth_normals(P, I, 1e-3)
        if tilt: ca, sa = math.cos(tilt), math.sin(tilt); R = np.array([[1, 0, 0], [0, ca, -sa], [0, sa, ca]]); P, N = P @ R.T, N @ R.T
        self.emit(mat, P + np.asarray(c, float), N, np.concatenate(Us), I, C)
    def groups(self):
        for k, g in self.g.items():
            r = {x: np.concatenate(g[x]) for x in 'PNUICL'}; r['ch'] = np.concatenate(g['ch'])
            if k[3] == 'L' and self.atlas:
                L = np.zeros((len(r['P']), 2))
                for c in np.unique(r['ch']): m = r['ch'] == c; L[m] = self.atlas.uv(c, r['L'][m])
                r['L'] = L
            yield k, r


def write_pack(path, header, prims):
    """prims: list of (meta dict, arrays dict P,N,U,I[,L,C,D0,D1])"""
    blob, off, out = [], 0, []
    def push(a):
        nonlocal off
        b = a.tobytes(); o = off; blob.append(b); off += len(b); p = -off % 4; blob.append(b'\0' * p); off += p; return o
    for meta, r in prims:
        P, U = r['P'], r['U']; mn, mx, um, ux = P.min(0), P.max(0), U.min(0), U.max(0); q = lambda v, a, b: np.round((v - a) / np.where(b - a == 0, 1, b - a) * 65535).astype('<u2'); big = len(P) > 65535
        e = dict(meta, nv=len(P), ni=len(r['I']), big=int(big), p=push(q(P, mn, mx)), n=push(np.round(norm(r['N']) * 127).astype('i1')), u=push(q(U, um, ux)), i=push(r['I'].astype('<u4' if big else '<u2')), mn=mn.round(5).tolist(), mx=mx.round(5).tolist(), um=um.round(5).tolist(), ux=ux.round(5).tolist())
        if 'L' in r and r.get('hasL'): e['l'] = push(np.round(r['L'].clip(0, 1) * 65535).astype('<u2'))
        if r.get('hasC'): e['c'] = push(np.round(r['C'].clip(0, 1) * 255).astype('u1'))
        for k in ('D0', 'D1'):
            if k in r: e[k.lower()] = push(r[k])
        out.append(e)
    js = json.dumps(dict(header, prims=out), separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    open(path, 'wb').write(b'HIU1' + struct.pack('<I', len(js)) + js + b''.join(blob)); return off


def read_pack(path):
    d = open(path, 'rb').read(); n = struct.unpack('<I', d[4:8])[0]; h = json.loads(d[8:8 + n]); B = d[8 + n:]
    def prim(e):
        g = lambda k, t, c, w: np.frombuffer(B, t, c * w, e[k]).reshape(c, w).astype(float); mn, mx, um, ux = (np.array(e[k]) for k in ('mn', 'mx', 'um', 'ux'))
        return dict(P=g('p', '<u2', e['nv'], 3) / 65535 * (mx - mn) + mn, N=g('n', 'i1', e['nv'], 3) / 127, U=g('u', '<u2', e['nv'], 2) / 65535 * (ux - um) + um, I=np.frombuffer(B, '<u4' if e['big'] else '<u2', e['ni'], e['i']).astype(np.int64), mat=e.get('mat'))
    return h, prim
