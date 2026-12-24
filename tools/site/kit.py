"""Collector for everything outside the washroom: lightmapped surfaces, vertex-lit props, decals, movers, colliders."""
import sys, os, math, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import meshlib as K
from meshlib import *
import plan as P
from mats import MAT, T as MATT
K.MAT.clear(); K.MAT.update(MAT)
class Chart:
    """a flat lightmapped rectangle: origin, axes, size; `n` points at the viewer"""
    __slots__ = ("id", "zone", "o", "u", "v", "n", "w", "h", "ppm", "kind", "m", "x", "y", "rot", "holes", "tag")
    def __init__(s, zone, o, u, v, w, h, ppm, kind, tag): s.zone, s.o, s.u, s.v, s.w, s.h, s.ppm, s.kind, s.tag = zone, np.array(o, float), np.array(u, float), np.array(v, float), w, h, ppm, kind, tag; s.n = np.cross(s.u, s.v); s.m = None; s.holes = []
    def at(s, a, b, d=0.): return s.o + np.multiply.outer(np.asarray(a, float), s.u) + np.multiply.outer(np.asarray(b, float), s.v) + s.n * d
    def to(s, p): d = np.asarray(p, float) - s.o; return d @ s.u, d @ s.v
class Site:
    def __init__(s): s.charts, s.props, s.decs, s.dyn, s.boxes, s.kicks, s.glass, s.leaf, s.lamps, s.items, s.rng = [], {}, [], {}, [], [], [], [], [], [], np.random.default_rng(31)
    # ---- surfaces
    def chart(s, zone, o, u, v, w, h, mat, ppm=100, holes=(), kind="wall", step=.6, bands=(), tag="", fz=None):
        """rectangle with rectangular holes (a0, b0, a1, b1); `bands` = [(b0, b1, mat)] overrides by height"""
        c = Chart(zone, o, u, v, w, h, ppm, kind, tag); c.holes = list(holes); cut = lambda L, ex: np.unique(np.round(np.r_[np.concatenate([np.linspace(a, b, max(2, int(math.ceil((b - a) / step)) + 1)) for a, b in zip(L[:-1], L[1:])]), ex], 5))
        us = sorted({0, w, *[min(max(q, 0), w) for h_ in holes for q in (h_[0], h_[2])]}); vs = sorted({0, h, *[min(max(q, 0), h) for h_ in holes for q in (h_[1], h_[3])], *[q for b in bands for q in b[:2] if 0 < q < h]}); us, vs = cut(us, []), cut(vs, [])
        cu, cv = (us[:-1] + us[1:]) / 2, (vs[:-1] + vs[1:]) / 2; keep = np.ones((len(cv), len(cu)), bool)
        for a0, b0, a1, b1 in holes: keep &= ~((cu > a0) & (cu < a1) & (cv[:, None] > b0) & (cv[:, None] < b1))
        mt = np.full(len(cv), MAT[mat]);
        for b0, b1, m_ in bands: mt[(cv > b0) & (cv < b1)] = MAT[m_]
        V, F, MT = [], [], []; o_ = 0
        for m_ in np.unique(mt):
            k = keep & (mt == m_)[:, None]
            if not k.any(): continue
            a = np.arange(len(us) * len(vs)).reshape(len(vs), len(us)); q = np.stack([a[:-1, :-1], a[:-1, 1:], a[1:, 1:], a[1:, :-1]], -1)[k]; f = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); u_ = np.unique(f); mp = np.zeros(a.size, int); mp[u_] = np.arange(len(u_)); uu, vv = np.meshgrid(us, vs); V.append(np.c_[uu.ravel(), vv.ravel()][u_]); F.append(mp[f] + o_); MT.append(np.full(len(u_), m_)); o_ += len(u_)
        V = np.vstack(V); X = c.at(V[:, 0], V[:, 1]); 
        if fz is not None: X = fz(X)
        r = s.rng.random(3); c.m = M(X, np.vstack(F), np.tile(c.n, (len(V), 1)), np.concatenate(MT), rnd=r, uv=V); s.charts.append(c); return c
    def prop(s, zone, *ms): s.props.setdefault(zone, []).extend(m for m in ms if m is not None)
    def small(s, zone, *ms): s.props.setdefault(zone + "+", []).extend(m for m in ms if m is not None)     # litter: not drawn from far away
    def box(s, x0, y0, x1, y1, z1=9., z0=0.): s.boxes.append([round(float(q), 3) for q in (min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1), z1, z0)])
    def put(s, zone, m, at, yaw=0., col=True, small=False, k=1., grow=0., R=None):
        """stand a finished object somewhere; its footprint becomes a collider"""
        m = m.xf(R, (0, 0, 0), k) if R is not None or k != 1. else m; m = m.xf(rot((0, 0, 1), yaw), at); (s.small if small else s.prop)(zone, m)
        if col: lo, hi = m.v.min(0), m.v.max(0); s.box(lo[0] - grow, lo[1] - grow, hi[0] + grow, hi[1] + grow, hi[2], lo[2])
        return m
    def dec(s, zone, name, c, side="N", w=None, ro=0., lift=.0025, L=.25, op=1., dirt=.15, u=None, v=None, small=False, get=False, curl=0.):
        """flat picture `name` centred at c, on a wall facing that way ("N" = the wall north of you) or the floor "F" """
        W_, H_ = s.sizes[name]; k_ = (w or W_) / W_; W_, H_ = W_ * k_, H_ * k_; u_, v_ = dict(N=((1, 0, 0), (0, 0, 1)), S=((-1, 0, 0), (0, 0, 1)), W=((0, 1, 0), (0, 0, 1)), E=((0, -1, 0), (0, 0, 1)), F=((1, 0, 0), (0, 1, 0)))[side] if u is None else (u, v); u_, v_ = nrm(np.array(u_, float)), nrm(np.array(v_, float)); n = np.cross(u_, v_); a, b = math.cos(ro), math.sin(ro); u_, v_ = u_ * a + v_ * b, v_ * a - u_ * b
        nx, ny = max(2, int(W_ / L) + 2), max(2, int(H_ / L) + 2)
        if curl: nx, ny = max(nx, 8), max(ny, 8)
        x, y = np.meshgrid(np.linspace(-.5, .5, nx), np.linspace(-.5, .5, ny)); x, y = x.ravel(), y.ravel(); d = lift + curl * np.clip(np.abs(x - .1) + np.abs(y + .1) - .42, 0, 1) ** 2 * 1.6; X = np.array(c, float) + np.outer(x * W_, u_) + np.outer(y * H_, v_) + np.outer(d, n); p, px, py, pw, ph_ = s.at[name]; m = M(X, grid(nx, ny), np.tile(n, (len(X), 1)) if not curl else None, "decal", rnd=(p / 255, op, s.rng.random()), mask=(dirt, 0, 0, 0), uv=np.c_[(px + (x + .5) * pw) / 2048, (py + (.5 - y) * ph_) / 2048])
        if get: return m
        s.decs.append((zone + ("+" if small else ""), m)); return m
    def item(s, name, p, r=.12, **k): s.items.append(dict(name=name, p=[round(float(q), 3) for q in p], r=r, **k))
    def mover(s, name, m, p, zone, **info): s.dyn[name] = dict(m=m, p=np.array(p, float), zone=zone, info=info)
def tint(m, dirt=0, stain=0, wet=0, wear=0): m.mask[:] += [dirt, stain, wet, wear]; return m
def seg(m, L=.5):
    """split long edges so that light stored at vertices has somewhere to live"""
    for _ in range(9):
        v, f = m.v, m.f; e = np.stack([f, np.roll(f, -1, 1)], -1); l = np.linalg.norm(v[e[..., 0]] - v[e[..., 1]], axis=-1); k = l.argmax(1); lm = l[np.arange(len(f)), k]; todo = lm > L
        if not todo.any(): return m
        # split shared edges consistently: every edge that is some triangle's longest and too long gets a midpoint
        E = np.sort(e.reshape(-1, 2), 1); U, inv = np.unique(E, axis=0, return_inverse=True); inv = inv.reshape(-1, 3); mk = np.zeros(len(U), bool); mk[inv[np.arange(len(f)), k][todo]] = True
        idx = np.full(len(U), -1); idx[mk] = len(v) + np.arange(mk.sum()); A, B = U[mk, 0], U[mk, 1]; g = lambda a: np.concatenate([getattr(m, a), ((getattr(m, a)[A].astype(float) + getattr(m, a)[B]) / 2)]) if a not in ("mat",) else np.r_[m.mat, m.mat[A]]
        c = {a: g(a) for a in ("v", "n", "mat", "rnd", "mask", "uv", "tl")}; c["n"] = nrm(c["n"]); mid = idx[inv]; out = []
        for t in range(8):
            sel = ((mid[:, 0] >= 0) * 1 + (mid[:, 1] >= 0) * 2 + (mid[:, 2] >= 0) * 4) == t; a, b, d = f[sel].T; x, y, z = mid[sel].T
            q = {0: [(a, b, d)], 1: [(a, x, d), (x, b, d)], 2: [(a, b, y), (a, y, d)], 4: [(a, b, z), (z, b, d)], 3: [(a, x, d), (x, y, d), (x, b, y)], 6: [(a, b, z), (z, b, y), (z, y, d)], 5: [(a, x, z), (x, b, d), (x, d, z)], 7: [(a, x, z), (x, b, y), (z, y, d), (x, y, z)]}[t]; out += [np.stack(i, 1) for i in q if len(i[0])]
        m = M(c["v"], np.vstack(out), c["n"], c["mat"].astype(np.uint8), c["rnd"], c["mask"], c["uv"], c["tl"])
    return m
def slab(sx, sy, sz, mat, c=(0, 0, 0), **k):
    """plain box, twelve triangles: what thin steel needs"""
    V, N, F = [], [], []
    for ax in range(3):
        for s_ in (1, -1):
            n = np.zeros(3); n[ax] = s_; a, b = np.eye(3)[(ax + 1) % 3], np.eye(3)[(ax + 2) % 3]; q = [n + a * i + b * j for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; o_ = len(V); V += q; N += [n] * 4; F += [[o_, o_ + 1, o_ + 2], [o_, o_ + 2, o_ + 3]] if s_ > 0 else [[o_, o_ + 2, o_ + 1], [o_, o_ + 3, o_ + 2]]
    return M(np.array(V) * np.array([sx, sy, sz]) / 2 + np.array(c), F, N, mat, **k)
def bar(a, b, w, h, mat, bev=.001, up=(0, 0, 1), L=.6, sg=1, **k):
    """rectangular bar from a to b, w across, h along `up`"""
    a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; l = np.linalg.norm(d); d = d / l; up = np.asarray(up, float); s_ = nrm(np.cross(up, d)); u = np.cross(d, s_); m = box(l, w, h, bev, mat, sg, **k) if bev > .004 else slab(l, w, h, mat, **k); return seg(m.xf(basis(d, s_, u), (a + b) / 2), L)
def angle(a, b, s_, t, mat, up=(0, 0, 1), L=.6, **k):
    """steel angle section"""
    a, b = np.asarray(a, float), np.asarray(b, float); d = nrm(b - a); up = np.asarray(up, float); q = nrm(np.cross(up, d)); u = np.cross(d, q); return join([bar(a + u * 0, b, s_, t, mat, .001, up, L, 1, **k), bar(a + q * (s_ - t) / 2 + u * s_ / 2, b + q * (s_ - t) / 2 + u * s_ / 2, t, s_, mat, .001, up, L, 1, **k)])
def ibeam(a, b, w, h, mat, up=(0, 0, 1), tf=.012, tw=.008, L=.6, **k):
    a, b = np.asarray(a, float), np.asarray(b, float); d = nrm(b - a); up = np.asarray(up, float); q = nrm(np.cross(up, d)); u = np.cross(d, q); return join([bar(a + u * (h - tf) / 2, b + u * (h - tf) / 2, w, tf, mat, .002, up, L, 1, **k), bar(a - u * (h - tf) / 2, b - u * (h - tf) / 2, w, tf, mat, .002, up, L, 1, **k), bar(a, b, tw, h - tf * 2, mat, .001, up, L, 1, **k)])
def pipe(P_, r, mat, sg=12, br=.08, n=6, L=.5, **k):
    p = bend(P_, br, n); out = [p[0]]
    for a, b in zip(p[:-1], p[1:]): c = max(1, int(np.linalg.norm(b - a) / L)); out += [a + (b - a) * i / c for i in range(1, c + 1)]
    return tube(np.array(out), r, sg, mat, **k)
def cyl(r, h, mat, sg=20, bev=.004, **k): return lathe([(0, 0), (r - bev, 0), (r, bev), (r, h - bev), (r - bev, h), (0, h)], sg, mat, sharp=(), **k)
def bolt(r=.012, h=.008, mat="steelk"): return cyl(r, h, mat, 6, .001)
