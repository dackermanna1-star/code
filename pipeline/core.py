"""Geometry core: a small numpy mesh builder shared by every generator.

World space here is Blender-style (x east, y north, z up, metres); export.py flips to three.js.
Every vertex carries: position, normal, tile-uv in METRES, wall-atlas uv, material layer, tint, snow.
"""
import numpy as np

# ---- texture array layers -------------------------------------------------------------------
LAYERS = ['pebble', 'concrete', 'plaster', 'silicate', 'redbrick', 'mosaic', 'peelpaint', 'paintmetal',
          'rust', 'corrpaint', 'corrzinc', 'woodgrey', 'woodpaint', 'bark', 'birch', 'snow', 'snowpack',
          'snowdirt', 'asphalt', 'slush', 'smooth', 'stained', 'bitumen']
M = {n: i for i, n in enumerate(LAYERS)}

Z = np.array([0., 0., 1.])


def unit(v):
    v = np.asarray(v, float)
    return v / max(np.linalg.norm(v), 1e-12)


class Frame:
    """Local frame: s along, d outwards, z up. U = Z x N so (s, z) quads wind CCW from outside."""

    def __init__(self, origin, normal=(0, -1, 0)):
        self.o = np.asarray(origin, float)
        self.n = unit(normal)
        self.u = np.cross(Z, self.n)

    def p(self, s, d, z):
        s, d, z = np.broadcast_arrays(np.asarray(s, float), np.asarray(d, float), np.asarray(z, float))
        return self.o + s[..., None] * self.u + d[..., None] * self.n + z[..., None] * Z

    def v(self, s, d, z):
        return s * self.u + d * self.n + z * Z

    def at(self, s, d=0, z=0, turn=0.0):
        """Child frame at a local point, rotated `turn` radians about z."""
        c, k = np.cos(turn), np.sin(turn)
        n = self.n * c + self.u * k
        return Frame(self.p(s, d, z), n)


WORLD = Frame((0, 0, 0), (0, -1, 0))  # s=x, d=-y


def world(x, y, z=0, ang=0.0):
    """Frame at a world point whose u axis points along angle `ang` (radians, from +x)."""
    f = Frame((x, y, z), (np.sin(ang), -np.cos(ang), 0))
    return f


def col(c):
    """'#rrggbb' or (r,g,b) 0..1 sRGB-ish tint; 0.5 is neutral for tintable layers."""
    if isinstance(c, str):
        c = c.lstrip('#')
        return np.array([int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    return np.asarray(c, float)


class Mesh:
    """Accumulates triangles. `kind` routes to a runtime shader: solid | wall | glass | decal | glow."""

    def __init__(self, name):
        self.name = name
        self.V, self.N, self.T, self.T2, self.A, self.S, self.I, self.X = [], [], [], [], [], [], [], []
        self.n = 0

    def add(self, v, n, t, i, mat='smooth', tint=(.5, .5, .5), snow=0.0, t2=None, x=None):
        v = np.asarray(v, np.float64).reshape(-1, 3)
        k = len(v)
        if k == 0:
            return
        n = np.broadcast_to(np.asarray(n, float), (k, 3))
        t = np.broadcast_to(np.asarray(t, float), (k, 2))
        a = np.empty((k, 4))
        a[:, 0] = M[mat] if isinstance(mat, str) else mat
        a[:, 1:] = col(tint) if isinstance(tint, str) else np.asarray(tint, float)
        self.V.append(v); self.N.append(np.array(n)); self.T.append(np.array(t)); self.A.append(a)
        self.T2.append(np.full((k, 2), -1.0) if t2 is None else np.asarray(t2, float).reshape(-1, 2))
        self.S.append(np.broadcast_to(np.asarray(snow, float), (k,)).copy())
        self.X.append(np.zeros((k, 4)) if x is None else np.broadcast_to(np.asarray(x, float), (k, 4)).copy())
        self.I.append(np.asarray(i, np.int64).reshape(-1, 3) + self.n)
        self.n += k

    def done(self):
        if not self.V:
            return None
        return dict(name=self.name, v=np.concatenate(self.V), n=np.concatenate(self.N), t=np.concatenate(self.T),
                    t2=np.concatenate(self.T2), a=np.concatenate(self.A), s=np.concatenate(self.S),
                    x=np.concatenate(self.X), i=np.concatenate(self.I))

    # -- primitives ----------------------------------------------------------------------------
    def quad(self, p, mat='smooth', tint=(.5, .5, .5), snow=0, sub=None, uvo=None, rot=False, x=None, uv=None, two=False):
        """p: 4 corners CCW. uv in metres along edges. sub: max edge length for lighting."""
        p = np.asarray(p, float)
        e1, e2 = p[1] - p[0], p[3] - p[0]
        l1, l2 = np.linalg.norm(e1), np.linalg.norm(e2)
        nn = unit(np.cross(p[1] - p[0], p[2] - p[0]) + np.cross(p[2] - p[0], p[3] - p[0]))
        na = nb = 1
        if sub:
            na, nb = max(1, int(np.ceil(l1 / sub))), max(1, int(np.ceil(l2 / sub)))
        a, b = np.meshgrid(np.linspace(0, 1, na + 1), np.linspace(0, 1, nb + 1))
        a, b = a.ravel()[:, None], b.ravel()[:, None]
        v = p[0] * (1 - a) * (1 - b) + p[1] * a * (1 - b) + p[2] * a * b + p[3] * (1 - a) * b
        if uv is not None:
            uv = np.asarray(uv, float)
            t = uv[0] * (1 - a) * (1 - b) + uv[1] * a * (1 - b) + uv[2] * a * b + uv[3] * (1 - a) * b
        else:
            t = np.hstack([a * l1, b * l2])
            if rot:
                t = t[:, ::-1]
            if uvo is not None:
                t = t + np.asarray(uvo)
        j, i = np.meshgrid(np.arange(nb), np.arange(na), indexing='ij')
        q = (j * (na + 1) + i).ravel()
        f = np.stack([np.stack([q, q + 1, q + na + 2], 1), np.stack([q, q + na + 2, q + na + 1], 1)], 1).reshape(-1, 3)
        self.add(v, nn, t, f, mat, tint, snow, x=x)
        if two:
            self.add(v - nn * .002, -nn, t, f[:, ::-1], mat, tint, snow, x=x)

    def box(self, F, s0, s1, d0, d1, z0, z1, mat='smooth', tint=(.5, .5, .5), snow=0, sub=None, faces='lrfbtu',
            rot=False, uvo=(0, 0)):
        """faces: l(-s) r(+s) f(+d, front) b(-d) t(op) u(nder)."""
        P = F.p
        k = dict(mat=mat, tint=tint, snow=snow, sub=sub, rot=rot, uvo=uvo)
        if 'f' in faces: self.quad([P(s0, d1, z0), P(s1, d1, z0), P(s1, d1, z1), P(s0, d1, z1)], **k)
        if 'b' in faces: self.quad([P(s1, d0, z0), P(s0, d0, z0), P(s0, d0, z1), P(s1, d0, z1)], **k)
        if 'r' in faces: self.quad([P(s1, d1, z0), P(s1, d0, z0), P(s1, d0, z1), P(s1, d1, z1)], **k)
        if 'l' in faces: self.quad([P(s0, d0, z0), P(s0, d1, z0), P(s0, d1, z1), P(s0, d0, z1)], **k)
        if 't' in faces: self.quad([P(s0, d1, z1), P(s1, d1, z1), P(s1, d0, z1), P(s0, d0, z1)], **k)
        if 'u' in faces: self.quad([P(s0, d0, z0), P(s1, d0, z0), P(s1, d1, z0), P(s0, d1, z0)], **k)

    def bbox(self, F, s0, s1, d0, d1, z0, z1, r=.01, mat='smooth', tint=(.5, .5, .5), snow=0, rot=False, uvo=(0, 0), tilt=None):
        """Chamfered box: 24 verts; face normals at the corners make the chamfer shade round."""
        r = min(r, (s1 - s0) * .45, (d1 - d0) * .45, (z1 - z0) * .45)
        lo, hi = np.array([s0, d0, z0], float), np.array([s1, d1, z1], float)
        sg = np.array([[x, y, w] for x in (0, 1) for y in (0, 1) for w in (0, 1)])
        V, N, T = [], [], []
        idx = {}
        for c, g in enumerate(sg):
            for ax in range(3):
                q = np.where(g, hi - r, lo + r)
                q[ax] = hi[ax] if g[ax] else lo[ax]
                nn = np.zeros(3); nn[ax] = 1 if g[ax] else -1
                idx[(c, ax)] = len(V)
                V.append(q); N.append(nn)
                o = [(1, 2), (0, 2), (0, 1)][ax]
                uv = (q - lo)[list(o)]
                T.append(uv[::-1] if rot else uv)
        V, N, T = np.array(V), np.array(N), np.array(T) + np.asarray(uvo)
        tri = []

        def face(ids):
            ids = list(ids)
            pv = V[ids]
            nn = np.cross(pv[1] - pv[0], pv[2] - pv[0])
            if np.dot(nn, N[ids].sum(0)) < 0:
                ids = ids[::-1]
            for k in range(1, len(ids) - 1):
                tri.append([ids[0], ids[k], ids[k + 1]])

        ci = lambda g: g[0] * 4 + g[1] * 2 + g[2]
        for ax in range(3):
            o = [a for a in range(3) if a != ax]
            for e in (0, 1):
                L = []
                for a, b in ((0, 0), (1, 0), (1, 1), (0, 1)):
                    g = [0, 0, 0]; g[ax] = e; g[o[0]] = a; g[o[1]] = b
                    L.append(idx[(ci(g), ax)])
                face(L)
            for a in (0, 1):
                for b in (0, 1):
                    g0 = [0, 0, 0]; g1 = [0, 0, 0]
                    g0[o[0]] = g1[o[0]] = a; g0[o[1]] = g1[o[1]] = b; g1[ax] = 1
                    face([idx[(ci(g0), o[0])], idx[(ci(g1), o[0])], idx[(ci(g1), o[1])], idx[(ci(g0), o[1])]])
        for c in range(8):
            face([idx[(c, 0)], idx[(c, 1)], idx[(c, 2)]])
        W = F.p(V[:, 0], V[:, 1], V[:, 2])
        NW = N[:, :1] * F.u + N[:, 1:2] * F.n + N[:, 2:] * Z
        # (s, d, z) -> world is left-handed (u x n = -z), so flip winding
        self.add(W, NW, T, np.array(tri)[:, ::-1], mat, tint, snow)

    def tube(self, pts, r, n=8, mat='paintmetal', tint=(.5, .5, .5), snow=0, caps=True, close=False, uvs=1.0):
        """Smooth swept tube with parallel transport. r: scalar or per-point."""
        P = np.asarray(pts, float)
        m = len(P)
        r = np.broadcast_to(np.asarray(r, float), (m,))
        d = np.gradient(P, axis=0) if not close else (np.roll(P, -1, 0) - np.roll(P, 1, 0))
        d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
        a = np.cross(d[0], Z if abs(d[0][2]) < .9 else np.array([1., 0, 0])); a = unit(a)
        R = np.empty((m, 2, 3))
        for k in range(m):
            a = unit(a - d[k] * np.dot(a, d[k]))
            R[k, 0], R[k, 1] = a, np.cross(d[k], a)
        th = np.linspace(0, 2 * np.pi, n + 1)
        c, s = np.cos(th), np.sin(th)
        nn = c[None, :, None] * R[:, None, 0] + s[None, :, None] * R[:, None, 1]
        V = P[:, None] + nn * r[:, None, None]
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
        T = np.stack(np.broadcast_arrays(th[None] * max(r.mean(), .005) * uvs, L[:, None] * uvs), -1)
        ms = m if close else m - 1
        k, j = np.meshgrid(np.arange(ms), np.arange(n), indexing='ij')
        q0 = k * (n + 1) + j; q1 = ((k + 1) % m) * (n + 1) + j
        f = np.stack([np.stack([q0, q0 + 1, q1 + 1], -1), np.stack([q0, q1 + 1, q1], -1)], 2).reshape(-1, 3)
        self.add(V.reshape(-1, 3), nn.reshape(-1, 3), T.reshape(-1, 2), f, mat, tint, snow)
        if caps and not close:
            for k, sg in ((0, -1), (m - 1, 1)):
                v = np.vstack([P[k], V[k, :-1]])
                tri = np.array([[0, 1 + j, 1 + (j + 1) % n] for j in range(n)])
                self.add(v, sg * d[k], (v - P[k])[:, :2], tri if sg > 0 else tri[:, ::-1], mat, tint, snow)

    def rod(self, a, b, r=.02, n=8, **k):
        self.tube([a, b], r, n, **k)

    def lathe(self, F, prof, n=20, mat='smooth', tint=(.5, .5, .5), snow=0, smooth=True):
        """prof: [(radius, z)...] bottom->top on the outside."""
        prof = np.asarray(prof, float)
        th = np.linspace(0, 2 * np.pi, n + 1)
        for k in range(len(prof) - 1):
            (r0, z0), (r1, z1) = prof[k], prof[k + 1]
            nr, nz = (z1 - z0), -(r1 - r0)
            l = max(np.hypot(nr, nz), 1e-9); nr, nz = nr / l, nz / l
            v0 = F.p(r0 * np.cos(th), r0 * np.sin(th), z0); v1 = F.p(r1 * np.cos(th), r1 * np.sin(th), z1)
            nn = np.cos(th)[:, None] * F.u * nr + np.sin(th)[:, None] * F.n * nr + nz * Z
            t0 = np.stack([th * max(r0, r1), np.full(n + 1, z0)], 1); t1 = np.stack([th * max(r0, r1), np.full(n + 1, z1 + (z1 == z0) * abs(r1 - r0))], 1)
            j = np.arange(n)
            # u x n = -z: reversed order gives outward faces
            f = np.concatenate([np.stack([j, j + n + 2, j + 1], 1), np.stack([j, j + n + 1, j + n + 2], 1)])
            self.add(np.vstack([v0, v1]), np.vstack([nn, nn]), np.vstack([t0, t1]), f, mat, tint, snow)

    def grid(self, P, mat='snow', tint=(.5, .5, .5), snow=0, flip=False, uv=None, two=False):
        """P: (m, n, 3) surface with smooth normals."""
        P = np.asarray(P, float)
        m, n = P.shape[:2]
        du = np.gradient(P, axis=1); dv = np.gradient(P, axis=0)
        nn = np.cross(du, dv); nn /= np.maximum(np.linalg.norm(nn, axis=2, keepdims=True), 1e-12)
        if flip: nn = -nn
        j, i = np.meshgrid(np.arange(m - 1), np.arange(n - 1), indexing='ij')
        q = (j * n + i).ravel()
        f = np.stack([np.stack([q, q + 1, q + n + 1], 1), np.stack([q, q + n + 1, q + n], 1)], 1).reshape(-1, 3)
        if flip: f = f[:, ::-1]
        t = P.reshape(-1, 3)[:, :2] if uv is None else np.asarray(uv).reshape(-1, 2)
        self.add(P.reshape(-1, 3), nn.reshape(-1, 3), t, f, mat, tint, snow)
        if two:
            self.add(P.reshape(-1, 3) - nn.reshape(-1, 3) * .002, -nn.reshape(-1, 3), t, f[:, ::-1], mat, tint, snow)

    def pillow(self, F, s0, s1, d0, d1, z, h, rng, res=.12, p=3.2, over=.015, rough=.18, slump=0.0, tint=(.5, .5, .5)):
        """A cap of settled snow on a rectangle: rounded shoulders, uneven top, slight overhang."""
        L, W = s1 - s0, d1 - d0
        ns = int(np.clip(np.ceil(L / res), 3, 60)) + 3; nd = int(np.clip(np.ceil(W / res), 2, 40)) + 3
        # concentrate samples at the shoulders
        e = lambda n: np.concatenate([[0], .5 - .5 * np.cos(np.linspace(.18, np.pi - .18, n - 2)), [1]])
        a, b = np.meshgrid(e(ns), e(nd))
        ph = rng.uniform(0, 6.28, 6)
        wob = (np.sin(a * L * 2.1 + ph[0]) * np.cos(b * W * 3.3 + ph[1]) + .6 * np.sin(a * L * 5.3 + ph[2] + b * 4) +
               .4 * np.sin(a * L * 11 + ph[3]) * np.cos(b * W * 9 + ph[4])) / 2
        m = min(L, W)
        ex = np.minimum(np.minimum(a, 1 - a) * L, np.minimum(b, 1 - b) * W)
        R = np.clip(min(h * 1.1, m * .48), .004, None)
        q = np.clip(ex / R, 0, 1)
        prof = (1 - (1 - q) ** p) ** (1 / p)
        H = h * prof * (1 + rough * wob) * (1 - slump * b)
        # bulge: shoulders swell past the support edge
        bul = over * np.sin(np.clip(prof, 0, 1) * np.pi)
        sx = s0 + a * L + np.where(a < .5, -1, 1) * bul * (np.minimum(a, 1 - a) * L < R)
        dx = d0 + b * W + np.where(b < .5, -1, 1) * bul * (np.minimum(b, 1 - b) * W < R)
        P = F.p(sx, dx, z + H)
        self.grid(P, 'snow', tint, 0, flip=True)


def spline(pts, n=24):
    """Catmull-Rom through points."""
    P = np.asarray(pts, float)
    Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    m = len(P) - 1
    for t in np.linspace(0, m, n):
        k = min(int(t), m - 1); u = t - k
        a, b, c, d = Q[k], Q[k + 1], Q[k + 2], Q[k + 3]
        out.append(.5 * ((2 * b) + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return np.array(out)


def sag(a, b, drop, n=14):
    a, b = np.asarray(a, float), np.asarray(b, float)
    t = np.linspace(0, 1, n)[:, None]
    return a * (1 - t) + b * t - np.array([0, 0, 1]) * (4 * drop * t * (1 - t))


# ---- wall planes share one atlas for baked light + painted weathering ------------------------
class Atlas:
    """Planes are registered first and packed once at the end; uv arrays are filled in place."""

    def __init__(self, size=2048, ppm=24.0, pad=4):
        self.size, self.ppm, self.pad = size, ppm, pad
        self.planes, self.todo = [], []

    def plane(self, F, s0, s1, z0, z1, name='', ppm=None):
        ppm = ppm or self.ppm
        pl = dict(F=F, s0=s0, s1=s1, z0=z0, z1=z1, w=int(np.ceil((s1 - s0) * ppm)), h=int(np.ceil((z1 - z0) * ppm)), ppm=ppm, name=name)
        self.planes.append(pl)
        return pl

    def uv(self, pl, s, z):
        out = np.zeros((len(s), 2))
        self.todo.append((out, pl, np.array(s, float), np.array(z, float)))
        return out

    def pack(self):
        free = [(0, 0, self.size, self.size)]                      # MaxRects, best-short-side-fit
        for q in sorted(self.planes, key=lambda q: -max(q['w'], q['h'])):
            w, h = q['w'] + self.pad * 2, q['h'] + self.pad * 2
            fit = [(min(f[2] - w, f[3] - h), max(f[2] - w, f[3] - h), f) for f in free if f[2] >= w and f[3] >= h]
            if not fit: raise RuntimeError('atlas full at ' + q['name'])
            x, y = min(fit)[2][:2]; q.update(x=x + self.pad, y=y + self.pad); nf = []
            for fx, fy, fw, fh in free:
                if x >= fx + fw or x + w <= fx or y >= fy + fh or y + h <= fy: nf.append((fx, fy, fw, fh)); continue
                if x > fx: nf.append((fx, fy, x - fx, fh))
                if x + w < fx + fw: nf.append((x + w, fy, fx + fw - x - w, fh))
                if y > fy: nf.append((fx, fy, fw, y - fy))
                if y + h < fy + fh: nf.append((fx, y + h, fw, fy + fh - y - h))
            nf = list(set(nf))
            free = [f for f in nf if not any(g != f and g[0] <= f[0] and g[1] <= f[1] and g[0] + g[2] >= f[0] + f[2] and g[1] + g[3] >= f[1] + f[3] for g in nf)]
        for out, q, s, z in self.todo:
            out[:, 0] = (q['x'] + (s - q['s0']) * q['ppm']) / self.size
            out[:, 1] = (q['y'] + (z - q['z0']) * q['ppm']) / self.size
        return sum(q['w'] * q['h'] for q in self.planes) / self.size ** 2


def wall(mesh, atlas, pl, holes, mat, tint=(.5, .5, .5), d=0.0, bands=None, grid_s=(), grid_z=()):
    """Planar wall with rectangular holes. holes: (s0,s1,z0,z1). bands: [(z0,z1,mat,tint)] overrides by height."""
    F = pl['F']; pl['holes'] = [tuple(h[:4]) for h in holes]; pl['bands'] = [(b[0], b[1]) for b in bands or []]; pl['mat'] = mat
    S = {round(pl['s0'], 4), round(pl['s1'], 4)} | {round(v, 4) for v in grid_s}
    H = {round(pl['z0'], 4), round(pl['z1'], 4)} | {round(v, 4) for v in grid_z}
    for h in holes:
        S |= {round(h[0], 4), round(h[1], 4)}; H |= {round(h[2], 4), round(h[3], 4)}
    for b in bands or []:
        H |= {round(b[0], 4), round(b[1], 4)}
    S = np.array(sorted(v for v in S if pl['s0'] - 1e-6 <= v <= pl['s1'] + 1e-6))
    H = np.array(sorted(v for v in H if pl['z0'] - 1e-6 <= v <= pl['z1'] + 1e-6))
    ho = np.array(holes) if len(holes) else np.zeros((0, 4))
    for zi in range(len(H) - 1):
        zc = (H[zi] + H[zi + 1]) / 2
        mm, tt = mat, tint
        for b in bands or []:
            if b[0] <= zc <= b[1]: mm, tt = b[2], b[3]
        row = ho[(ho[:, 2] < zc) & (ho[:, 3] > zc)]
        for si in range(len(S) - 1):
            sc = (S[si] + S[si + 1]) / 2
            if ((row[:, 0] < sc) & (row[:, 1] > sc)).any():
                continue
            s = np.array([S[si], S[si + 1], S[si + 1], S[si]]); z = np.array([H[zi], H[zi], H[zi + 1], H[zi + 1]])
            mesh.add(F.p(s, d, z), F.n, np.stack([s, z], 1), [[0, 1, 2], [0, 2, 3]], mm, tt, 0, t2=atlas.uv(pl, s, z))
