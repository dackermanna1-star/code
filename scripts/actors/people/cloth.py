"""ctypes wrapper for cloth.c"""
import ctypes as C, os, subprocess, hashlib
import numpy as np
WORK = os.environ.get('PEOPLE_WORK', '/tmp/claude-0/s/130987482949/scratchpad/people/work'); os.makedirs(WORK, exist_ok=True)
_d = os.path.dirname(os.path.abspath(__file__)); _so = os.path.join(WORK, 'cloth.so')
if not os.path.exists(_so) or os.path.getmtime(_so) < os.path.getmtime(f'{_d}/cloth.c'):
    subprocess.check_call(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', '-shared', '-fPIC', f'{_d}/cloth.c', '-o', _so, '-lm'])
L = C.CDLL(_so); _f = np.float32


def _p(a): return a.ctypes.data_as(C.c_void_p)


def edges(tris):
    """unique edges and opposite-vertex pairs across interior edges"""
    e = np.sort(np.concatenate([tris[:, [0, 1]], tris[:, [1, 2]], tris[:, [2, 0]]]), 1); o = np.concatenate([tris[:, 2], tris[:, 0], tris[:, 1]])
    k = e[:, 0].astype(np.int64) << 32 | e[:, 1]; s = np.argsort(k, kind='stable'); k, e, o = k[s], e[s], o[s]
    first = np.r_[True, k[1:] != k[:-1]]; same = np.nonzero(k[1:] == k[:-1])[0]
    bp = np.stack([o[same], o[same + 1]], 1); return e[first], bp[bp[:, 0] != bp[:, 1]], e[same]


class Cloth:
    """x: start positions; rest edge lengths are supplied by rest_e / rest_b (functions of the flat pattern)."""
    def __init__(s, x, tris, rest3, thick=.004, bend=2e-6, stretch=0., seed=0):
        """rest3: per-triangle-corner flat pattern coordinates (nt,3,2), so each panel has its own plane"""
        s.x = np.ascontiguousarray(x, _f).copy(); s.v = np.zeros_like(s.x); s.t = np.asarray(tris, np.int32); n = len(x); s.n = n
        e, b, be = edges(s.t); s.e, s.b = e, b
        # rest length of an edge = mean over the triangles that hold it
        acc = {}; r = np.asarray(rest3, float)
        T = s.t; E3 = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); D = np.concatenate([r[:, 0] - r[:, 1], r[:, 1] - r[:, 2], r[:, 2] - r[:, 0]])
        k = np.sort(E3, 1); key = k[:, 0].astype(np.int64) * n + k[:, 1]; ln = np.linalg.norm(D, axis=1); uk, inv = np.unique(key, return_inverse=True)
        m = np.bincount(inv, ln) / np.bincount(inv); lk = dict(zip(uk.tolist(), m.tolist()))
        s.re = np.array([lk[int(a) * n + int(c)] for a, c in e])
        # bend: flat distance of opposite vertices computed from the two triangles unfolded about the shared edge
        ek = {}
        for (a, c), L_ in zip(e.tolist(), s.re.tolist()): ek[(a, c)] = L_
        g = lambda p, q: np.array([ek[(a, c) if a < c else (c, a)] for a, c in zip(p.tolist(), q.tolist())])
        ll = g(be[:, 0], be[:, 1]); o1, o2 = b[:, 0], b[:, 1]
        a1, b1, a2, b2 = g(be[:, 0], o1), g(be[:, 1], o1), g(be[:, 0], o2), g(be[:, 1], o2)
        x1 = (a1**2 - b1**2 + ll**2) / (2 * ll); y1 = np.sqrt(np.maximum(a1**2 - x1**2, 0)); x2 = (a2**2 - b2**2 + ll**2) / (2 * ll); y2 = np.sqrt(np.maximum(a2**2 - x2**2, 0))
        s.rb = np.hypot(x1 - x2, y1 + y2)
        s.im = np.ones(n, _f); s.thick = np.full(n, thick, _f); s.cling = np.full(n, 9., _f); s.clingk = np.full(n, .02, _f); s.fric = np.ones(n, _f)
        s.bend = bend; s.stretch = stretch; s.perm = np.random.RandomState(seed).permutation(len(e) + len(b))
        s.mix = None
    def tack(s, q, n, r=.022, share=.35, comp=2e-6, seed=0):
        """after settling: loose stitches between overlapping turns of one cloth, so wraps keep their lap while walking. q = flat coords, n = normals"""
        from scipy.spatial import cKDTree
        x = s.x.astype(float); d, j = cKDTree(x).query(x, k=24, distance_upper_bound=r); i = np.arange(len(x))[:, None].repeat(24, 1); ok = np.isfinite(d); i, j, d = i[ok], j[ok], d[ok]; k = (np.linalg.norm(q[i] - q[j], axis=1) > .12) & ((n[i] * n[j]).sum(1) > .4) ; i, j, d = i[k], j[k], d[k]
        o = np.lexsort((d, i)); i, j, d = i[o], j[o], d[o]; f = np.r_[True, i[1:] != i[:-1]] if len(i) else np.zeros(0, bool); i, j, d = i[f], j[f], d[f]; cnt = np.bincount(j, minlength=s.n); m = np.random.RandomState(seed).rand(len(i)) < share; i, j, d = i[m], j[m], d[m]
        s.tk = (np.stack([i, j], 1), d, comp); return len(i)
    def run(s, body, btris, pins=None, pintgt=None, pinc=0., grow=0, dt=1 / 30., sub=16, grav=9.8, damp=1.5, mu=.4, selfr=.008, selfon=True, keep=False, ground=.004):
        """body: (nf, nb, 3); pins: vertex ids with targets (nf, np, 3)"""
        tk, rk, ck = getattr(s, 'tk', (np.zeros((0, 2), int), np.zeros(0), 0.)); ne_, nb_, nk_ = len(s.e), len(s.b), len(tk); pm = s.perm if not nk_ else np.random.RandomState(1).permutation(ne_ + nb_ + nk_)
        B = np.ascontiguousarray(body, _f); nf = len(B); E = np.concatenate([s.e, s.b, tk]).astype(np.int32)[pm]
        L1 = np.concatenate([s.re, s.rb, rk]).astype(_f)[pm]
        if grow > 0:
            d = s.x[E[:, 0]] - s.x[E[:, 1]]; L0 = np.linalg.norm(d, axis=1).astype(_f)
        else: L0 = L1
        cmp_ = np.zeros((len(E), 2), _f); cmp_[:, 0] = np.concatenate([np.full(len(s.e), s.stretch), np.full(len(s.b), s.bend) if np.ndim(s.bend) == 0 else s.bend, np.full(nk_, ck)])[pm]
        cmp_[:, 1] = np.concatenate([np.zeros(len(s.e)), np.ones(len(s.b)), np.zeros(nk_)])[pm]
        E = np.ascontiguousarray(E); L0 = np.ascontiguousarray(L0); L1 = np.ascontiguousarray(L1)
        pins = np.zeros(0, np.int32) if pins is None else np.asarray(pins, np.int32); P = np.zeros((nf, 0, 3), _f) if pintgt is None else np.ascontiguousarray(pintgt, _f)
        pc = np.full(len(pins), pinc, _f) if np.ndim(pinc) == 0 else np.ascontiguousarray(pinc, _f)
        bt = np.ascontiguousarray(btris, np.int32); out = np.zeros((nf, s.n, 3), _f) if keep else None
        hk = hashlib.sha1(open(f'{_d}/cloth.c', 'rb').read())
        for a in (s.x, s.v, s.im, E, L0, L1, cmp_, B[0], B[len(B) // 2], B[-1], B.sum(1), bt, pins, P, pc, s.thick, s.cling, s.clingk, s.fric, np.array([grow, dt, sub, grav, damp, mu, selfr, selfon, keep, ground, nf], float)): hk.update(np.ascontiguousarray(a).tobytes())
        cf = os.path.join(WORK, 'cache', hk.hexdigest() + '.npz')
        if os.path.exists(cf): z = np.load(cf); s.x[:] = z['x']; s.v[:] = z['v']; return z['out'] if keep else s.x
        F = C.c_float; r = L.cloth_sim(s.n, _p(s.x), _p(s.v), _p(s.im), len(E), _p(E), _p(L0), _p(L1), F(grow), _p(cmp_), B.shape[1], len(bt), _p(bt), nf, _p(B),
                        len(pins), _p(pins), _p(P), _p(pc), _p(s.thick), _p(s.cling), _p(s.clingk), F(dt), sub, F(grav), F(damp), F(mu), F(selfr), int(selfon), _p(s.fric), F(ground), _p(out) if keep else None)
        if r: raise RuntimeError(f'cloth blew up at frame {r}')
        os.makedirs(os.path.dirname(cf), exist_ok=True); np.savez(cf, x=s.x, v=s.v, **(dict(out=out) if keep else {}))
        return out if keep else s.x


def ao(v, t, q, n, nd=96, res=768, bias=.004, seed=1, D=None):
    """sky-weighted ambient visibility: directions over the sphere, upper hemisphere brighter than the lower"""
    i = np.arange(nd) + .5; ph = np.arccos(1 - 2 * i / nd); th = np.pi * (1 + 5**.5) * i
    if D is None: D = np.stack([np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)], 1)
    D = np.ascontiguousarray(D, _f); nd = len(D)
    v, q, n = (np.ascontiguousarray(a, _f) for a in (v, q, n)); t = np.ascontiguousarray(t, np.int32); o = np.zeros(len(q), _f)
    L.ao(len(v), _p(v), len(t), _p(t), len(q), _p(q), _p(n), nd, _p(D), res, C.c_float(bias), _p(o)); return o


def raster(uv, attr, res, img=None, mask=None):
    """uv: (nt,3,2), attr: (nt,3,na)"""
    uv = np.ascontiguousarray(uv, _f); attr = np.ascontiguousarray(attr, _f); na = attr.shape[2]
    if img is None: img = np.zeros((res, res, na), _f); mask = np.zeros((res, res), np.int32)
    L.raster(len(uv), _p(uv), _p(attr), na, res, _p(img), _p(mask)); return img, mask
