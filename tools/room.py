"""The shell: every tile is a real, slightly tilted, bevelled piece; some are cracked, snapped or gone."""
import numpy as np, math
from shapely.geometry import Polygon, LineString, box as sbox
from shapely.ops import split
from meshlib import *
import layout as L

class Panel:
    def __init__(s, name, o=None, u=None, v=None):
        p = L.BY[name] if name != "FL" else dict(o=(0, 0, 0), u=(1, 0, 0), v=(0, 1, 0), w=L.RX, h=L.RY); s.name = name; s.o = np.array(o if o is not None else p["o"], float); s.u = np.array(u if u is not None else p["u"], float); s.v = np.array(v if v is not None else p["v"], float); s.n = np.cross(s.u, s.v); s.w, s.h = p["w"], p["h"]
        s.page = 4 if name == "FL" else L.ATLAS[name]["page"]; s.parts = []
    def atlas(s, u, v):
        if s.name == "FL": return np.c_[u / L.RX, v / L.RY]
        a, b, _ = L.atlas_uv(s.name, np.clip(u, -.004, s.w + .004), np.clip(v, -.004, s.h + .004)); return np.c_[a, b]
    def add(s, uvh, nl, f, mat, rnd=0, mask=0, tl=None):
        """uvh: local (u,v,height off the wall); nl: local normals"""
        uvh, nl = np.asarray(uvh, float).reshape(-1, 3), np.asarray(nl, float).reshape(-1, 3); B = np.stack([s.u, s.v, s.n]); s.parts.append(M(s.o + uvh @ B, f, nrm(nl) @ B, mat, rnd, mask, s.atlas(uvh[:, 0], uvh[:, 1]), tl))
    def quad(s, u0, v0, u1, v1, h, mat, **k):
        s.add([(u0, v0, h), (u1, v0, h), (u1, v1, h), (u0, v1, h)], [(0, 0, 1)] * 4, [(0, 1, 2), (0, 2, 3)], mat, tl=np.array([(0, u1-u0, 0, v1-v0), (u1-u0, 0, 0, v1-v0), (u1-u0, 0, v1-v0, 0), (0, u1-u0, v1-v0, 0)]), **k)
    def solid(s, m, h=0):
        """a generic mesh already in (u,v,height) space, painted through the panel atlas"""
        s.add(m.v + [0, 0, h], m.n, m.f, m.mat, m.rnd, m.mask)
    def mesh(s): return join(s.parts)

def cells(rect, tw, th, ou=0., ov=0., stagger=0.):
    u0, v0, u1, v1 = rect; out = []; j0 = math.floor((v0 - ov) / th); j = j0
    while ov + j * th < v1 - 1e-6:
        off = ou + (stagger * tw if j % 2 else 0); i = math.floor((u0 - off) / tw)
        while off + i * tw < u1 - 1e-6:
            a = (max(u0, off + i * tw), max(v0, ov + j * th), min(u1, off + (i+1) * tw), min(v1, ov + (j+1) * th))
            if a[2] - a[0] > .012 and a[3] - a[1] > .012: out.append(a)
            i += 1
        j += 1
    return np.array(out)
def subtract(c, holes):
    """axis-aligned rect minus rects -> rects"""
    for h in holes:
        n = []
        for a in c:
            if h[0] >= a[2] - 1e-6 or h[2] <= a[0] + 1e-6 or h[1] >= a[3] - 1e-6 or h[3] <= a[1] + 1e-6: n.append(a); continue
            if a[0] < h[0]: n.append((a[0], a[1], h[0], a[3]))
            if a[2] > h[2]: n.append((h[2], a[1], a[2], a[3]))
            l, r = max(a[0], h[0]), min(a[2], h[2])
            if a[1] < h[1]: n.append((l, a[1], r, h[1]))
            if a[3] > h[3]: n.append((l, h[3], r, a[3]))
        c = [a for a in n if a[2] - a[0] > .006 and a[3] - a[1] > .006]
    return np.array(c).reshape(-1, 4)

def jag(a, b, rng, amp=.05, n=11):
    a, b = np.array(a), np.array(b); t = np.linspace(-.05, 1.05, n)[:, None]; d = b - a; nn = np.array([-d[1], d[0]]); o = np.cumsum(rng.normal(0, amp * .45, n)); o -= np.linspace(o[0], o[-1], n); o += rng.normal(0, amp * .16, n); return LineString(a + d * t + nn * o[:, None])

def tiles(P, rect, tw, th, mat, rng, gap=.0028, bev=.0016, holes=(), miss=0., snap=0., crack=0., tilt=.004, lift=.0004, ou=0., ov=0., stagger=0., gone=(), grout="grout", gd=.0014, hit=None, dirt=0.):
    C = subtract([tuple(a) for a in cells(rect, tw, th, ou, ov, stagger)], holes); plain = []; gc = []
    for a in C:
        cx, cy = (a[0]+a[2])/2, (a[1]+a[3])/2; k = 1.0 if hit is None else hit(cx, cy); r = rng.random()
        m = any(g[0] < cx < g[2] and g[1] < cy < g[3] for g in gone) or r < miss * k; big = (a[2]-a[0]) > tw * .5 and (a[3]-a[1]) > th * .5
        if m: pit(P, a, rng, None if rng.random() < .55 or not big else snapped(a, gap, rng, keep_small=True), mat, bev)
        elif big and r < (miss + snap) * k: pit(P, a, rng, snapped(a, gap, rng), mat, bev)
        elif big and r < (miss + snap + crack) * k: gc.append(a); pieces(P, cracked(a, gap, rng), a, gap, mat, bev, rng, tilt * 2.2)
        else: gc.append(a); plain.append(a)
    if len(gc): g = np.array(gc); n = len(g); P.add(np.stack([np.c_[g[:, i], g[:, j], np.full(n, -gd)] for i, j in ((0, 1), (2, 1), (2, 3), (0, 3))], 1), np.tile([0, 0, 1.], (n * 4, 1)), (np.arange(n)[:, None, None] * 4 + np.array([[0, 1, 2], [0, 2, 3]])).reshape(-1, 3), grout, rnd=np.repeat(rng.random((n, 3)), 4, 0))
    if len(plain):
        g = np.array(plain); n = len(g); g = g + np.array([1, 1, -1, -1]) * gap / 2; R = np.repeat(rng.random((n, 3)), 12, 0); V, N, T = [], [], []; tx, ty = rng.normal(0, tilt, n), rng.normal(0, tilt, n); dz = rng.normal(0, lift, n); c = np.c_[(g[:, 0]+g[:, 2])/2, (g[:, 1]+g[:, 3])/2]
        S = np.array([(0, 1), (2, 1), (2, 3), (0, 3)]); sg = np.array([(-1, -1), (1, -1), (1, 1), (-1, 1.)])
        for ins, z, nz in ((0, -.0045, .15), (bev * .28, -bev * .42, .85), (bev * 1.25, 0, 40)):
            for (i, j), q in zip(S, sg):
                x, y = g[:, i] - q[0] * ins, g[:, j] - q[1] * ins; V.append(np.c_[x, y, z + dz + (x - c[:, 0]) * tx + (y - c[:, 1]) * ty]); N.append(np.c_[np.full(n, q[0]) - tx * nz, np.full(n, q[1]) - ty * nz, np.full(n, nz)] if nz < 9 else np.c_[-tx, -ty, np.ones(n)]); T.append(np.c_[x - g[:, 0], g[:, 2] - x, y - g[:, 1], g[:, 3] - y])
        st = lambda A: np.stack(A, 1).reshape(n * 12, -1); q = []
        for r in (0, 4):
            for e in range(4): a, b = r + e, r + (e + 1) % 4; q += [(a, b, b + 4), (a, b + 4, a + 4)]
        q += [(8, 9, 10), (8, 10, 11)]; P.add(st(V), st(N), (np.arange(n)[:, None, None] * 12 + np.array(q)).reshape(-1, 3), mat, rnd=R, tl=st(T))

def snapped(a, gap, rng, keep_small=False):
    b = sbox(a[0]+gap/2, a[1]+gap/2, a[2]-gap/2, a[3]-gap/2); w, h = a[2]-a[0], a[3]-a[1]; k = rng.integers(4); f1, f2 = rng.uniform(.25, .9, 2) if not keep_small else rng.uniform(.2, .45, 2)
    p = [((a[0] + w*f1, a[1]), (a[0], a[1] + h*f2)), ((a[2] - w*f1, a[1]), (a[2], a[1] + h*f2)), ((a[0] + w*f1, a[3]), (a[0], a[3] - h*f2)), ((a[2] - w*f1, a[3]), (a[2], a[3] - h*f2))][k]
    g = [q for q in split(b, jag(*p, rng, .09)).geoms if q.geom_type == "Polygon"]; g.sort(key=lambda q: q.area); return g[:1] if keep_small else g[-1:]
def cracked(a, gap, rng):
    b = sbox(a[0]+gap/2, a[1]+gap/2, a[2]-gap/2, a[3]-gap/2); w, h = a[2]-a[0], a[3]-a[1]; g = [b]
    for _ in range(rng.integers(1, 4)):
        c = np.array([a[0] + w * rng.uniform(.25, .75), a[1] + h * rng.uniform(.25, .75)]); t = rng.uniform(0, math.pi); d = np.array([math.cos(t), math.sin(t)]) * max(w, h); l = jag(c - d, c + d, rng, .035, 25).buffer(rng.uniform(.00012, .0004)); n = []
        for q in g: r = q.difference(l); n += list(r.geoms) if hasattr(r, "geoms") else [r]
        g = [q for q in n if q.area > 4e-6]
    return g
def pieces(P, polys, a, gap, mat, bev, rng, tilt=.006, h0=0.):
    r = rng.random(3); x0, y0, x1, y1 = a[0]+gap/2, a[1]+gap/2, a[2]-gap/2, a[3]-gap/2
    for q in polys or []:
        if q.is_empty or q.area < 4e-6: continue
        q = np.array(q.exterior.coords)[:-1]; ar = np.sum(q[:, 0]*np.roll(q[:, 1], -1) - np.roll(q[:, 0], -1)*q[:, 1]); q = q if ar > 0 else q[::-1]; n = len(q); b = bev * 1.25; c = q.mean(0); tx, ty = rng.normal(0, tilt, 2); H = lambda p: (p[:, 0]-c[0])*tx + (p[:, 1]-c[1])*ty + rng.normal(0, .0003) * 0 + h0
        i = np.c_[np.clip(q[:, 0], x0 + b, x1 - b), np.clip(q[:, 1], y0 + b, y1 - b)]; mv = np.linalg.norm(i - q, axis=1) > 1e-6; t = earcut.triangulate_float64(i, np.array([n], np.uint32)).reshape(-1, 3).astype(int)
        if not len(t): continue
        A, B = i[t[:, 1]]-i[t[:, 0]], i[t[:, 2]]-i[t[:, 0]]; t = np.where((A[:, 0]*B[:, 1]-A[:, 1]*B[:, 0] < 0)[:, None], t[:, ::-1], t); N0 = np.array([-tx, -ty, 1.]); tl = lambda p: np.c_[p[:, 0]-x0, x1-p[:, 0], p[:, 1]-y0, y1-p[:, 1]].clip(0)
        P.add(np.c_[i, H(i)], np.tile(N0, (n, 1)), t, mat, rnd=r, tl=tl(i)); d = q - i; o = np.c_[d / np.maximum(np.linalg.norm(d, axis=1), 1e-9)[:, None], np.where(mv, .7, 9)]
        P.add(np.r_[np.c_[q, H(q) - np.where(mv, bev * .6, 0)], np.c_[i, H(i)]], np.r_[o, np.tile(N0, (n, 1))], grid(n, 2, wrap_u=True), mat, rnd=r, tl=np.r_[tl(q), tl(i)])
        e = np.roll(q, -1, 0) - q; en = nrm(np.c_[e[:, 1], -e[:, 0]]); vn = nrm(en + np.roll(en, 1, 0)); z = H(q) - np.where(mv, bev * .6, .0006 * 0); P.add(np.r_[np.c_[q, z - .0085], np.c_[q, z]], np.tile(np.c_[vn, np.zeros(n)], (2, 1)), grid(n, 2, wrap_u=True), "biscuit", rnd=r)
def pit(P, a, rng, keep, mat, bev, gap=.0028):
    """bare bed where a tile fell off: notched-trowel adhesive ridges, crumbs, square sides"""
    n = 15; u, v = np.meshgrid(np.linspace(a[0], a[2], n), np.linspace(a[1], a[3], n)); t = rng.choice([0, math.pi/2, rng.uniform(0, 3)]); s = u * math.cos(t) + v * math.sin(t); r1 = rng.random((5, 5)); import cv2
    low = cv2.resize(r1.astype(np.float32), (n, n), interpolation=cv2.INTER_CUBIC); h = -.0092 + .0011 * np.sin(s * TAU / .0125) * (low > .35) + .0028 * (low - .5) + rng.normal(0, .00035, (n, n)); du = np.gradient(h, axis=1) / ((a[2]-a[0]) / (n-1)); dv = np.gradient(h, axis=0) / ((a[3]-a[1]) / (n-1))
    P.add(np.c_[u.ravel(), v.ravel(), h.ravel()], np.c_[-du.ravel(), -dv.ravel(), np.ones(n*n)], grid(n, n), "mortar", rnd=rng.random(3), mask=(.55, 0, 0, 0)); g = -.0014
    for p, q, nn in (((a[0], a[1]), (a[2], a[1]), (0, 1, 0)), ((a[2], a[1]), (a[2], a[3]), (-1, 0, 0)), ((a[2], a[3]), (a[0], a[3]), (0, -1, 0)), ((a[0], a[3]), (a[0], a[1]), (1, 0, 0))): P.add([(*p, -.011), (*q, -.011), (*q, g), (*p, g)], [nn] * 4, [(0, 2, 1), (0, 3, 2)], "mortar", mask=(.7, 0, 0, 0))
    if keep: pieces(P, keep, a, gap, mat, bev, rng, .004)

def mosaic(rect_uv, frame, rng, s=.0258, gap=.0022, miss=.02, holes=None, mat="mosaic", seg_bev=.0011, thick=.0035):
    """25 mm glass mosaic laid on any plane: frame=(o,u,v). Returned as a prop (lit per vertex)."""
    o, U, V = [np.array(a, float) for a in frame]; N = np.cross(U, V); u0, v0, u1, v1 = rect_uv; nu, nv = max(1, round((u1-u0)/s)), max(1, round((v1-v0)/s)); su, sv = (u1-u0)/nu, (v1-v0)/nv; i, j = np.meshgrid(range(nu), range(nv)); i, j = i.ravel(), j.ravel(); cu, cv = u0 + (i + .5) * su, v0 + (j + .5) * sv
    ok = rng.random(len(cu)) > miss * (1 + 3 * (np.sin(cu * 3.1) * np.sin(cu * 7.7 + 1) > .55)); 
    if holes is not None: inn = holes(cu, cv); ok &= ~inn
    cu, cv = cu[ok], cv[ok]; n = len(cu); q = np.array([(-1, -1), (1, -1), (1, 1), (-1, 1.)]); vs, ns = [], []; tx, ty = rng.normal(0, .012, n), rng.normal(0, .012, n); dz = rng.normal(0, .00025, n)
    for ins, z, nz in ((0, 0, .5), (seg_bev, thick, 40)):
        for c in q: x, y = cu + c[0] * ((su-gap)/2 - ins), cv + c[1] * ((sv-gap)/2 - ins); vs.append(o + np.outer(x, U) + np.outer(y, V) + np.outer(z + (dz + (x-cu)*tx + (y-cv)*ty) * (z > 0), N)); a = np.c_[np.full(n, c[0]), np.full(n, c[1]), np.full(n, nz)] if nz < 9 else np.c_[-tx, -ty, np.ones(n)]; ns.append(nrm(a) @ np.stack([U, V, N]))
    f = [(e, (e+1) % 4, (e+1) % 4 + 4) for e in range(4)] + [(e, (e+1) % 4 + 4, e + 4) for e in range(4)] + [(4, 5, 6), (4, 6, 7)]; r = np.repeat(rng.random((n, 3)), 8, 0); m = M(np.stack(vs, 1).reshape(-1, 3), (np.arange(n)[:, None, None]*8 + np.array(f)).reshape(-1, 3), np.stack(ns, 1).reshape(-1, 3), mat, r)
    # bed: per-cell quads so light can vary along it
    gu, gv = np.meshgrid(np.linspace(u0, u1, max(2, (nu if holes else nu // 2) + 1)), np.linspace(v0, v1, max(2, (nv if holes else nv // 2) + 1))); w = gu.shape; b = M(o + np.outer(gu.ravel(), U) + np.outer(gv.ravel(), V) + N * (thick - .0014), grid(w[1], w[0]), np.tile(N, (gu.size, 1)), "grout", rnd=.3)
    if holes is not None: c = b.v - o; b.f = b.f[~holes(c @ U, c @ V, True)[b.f].any(1)]
    return join([m, b])

def shell(rng):
    """returns {panel: Panel}, [prop meshes]"""
    X, PR = {}, []; T, BZ = .15, 1.98; wear = dict(miss=.012, snap=.018, crack=.05); G = lambda n: X.setdefault(n, Panel(n))
    low = lambda u, v: 1.8 * math.exp(-v / .5) + .6
    def upper(P, u0, u1, z0=2.062): P.quad(u0, z0, u1, P.h, -.003, "plaster", rnd=(rng.random(), .5, .5))
    band = lambda P, u0, u1, z=1.982: PR.append(mosaic((u0, z, u1, z + .078), (P.o - P.n * .0035, P.u, P.v), rng, miss=.03))
    P = G("L"); my = (.98, 5.38); mz = (1.14, 1.90); tiles(P, (0, 0, P.w, BZ), T, T, "tile_white", rng, ov=-.03, hit=low, holes=[(L.COUNTER_Y[0] + .01, .70, L.COUNTER_Y[1], L.COUNTER_Z)], **wear); band(P, 0, P.w); upper(P, 0, P.w)
    P = G("B"); a = L.SX; tiles(P, (0, 0, a, BZ), T, T, "tile_white", rng, ov=-.03, ou=.06, hit=low, **wear); band(P, 0, a); upper(P, 0, a); s = a + L.PT; tiles(P, (s, 0, P.w, 2.06), T, T, "tile_white", rng, ov=-.03, miss=.05, snap=.05, crack=.10, hit=low, gone=[(3.75, .85, 4.25, 1.25), (4.05, .55, 4.4, .95)]); upper(P, s, P.w, 2.06); P.quad(a, L.PH, s, P.h, -.003, "plaster")
    P = G("F"); x1, x0 = L.RX - L.ENTR[0], L.RX - L.ENTR[1]; H = L.ENTR[2]; tiles(P, (0, 0, P.w, BZ), T, T, "tile_white", rng, ov=-.03, ou=.03, hit=low, holes=[(x0 - .05, 0, x1 + .05, H + .05)], gone=[(3.95, .3, 4.3, .62)], **wear); band(P, 0, x0 - .05); band(P, x1 + .05, P.w); upper(P, 0, x0 - .05); upper(P, x1 + .05, P.w); P.quad(x0 - .05, H + .05, x1 + .05, P.h, -.003, "plaster")
    P = G("R"); tiles(P, (0, 0, 1.1, 2.06), T, T, "tile_white", rng, ov=-.03, miss=.04, snap=.05, crack=.1, hit=low, gone=[(.0, .5, .22, 1.0)]); upper(P, 0, 1.1, 2.06)
    # photo 1 back wall: cream 200x230 tile, two tiles torn out round the feed pipe
    u = 2.4; hole = (u + .62, .84, u + 1.10, 1.062); tiles(P, (u, 0, u + 1.1, 2.12), .2, .23, "tile_cream", rng, gap=.0045, bev=.002, ov=-.09, ou=u + .02, crack=.06, snap=.01, holes=[hole], hit=low); upper(P, u, u + 1.1, 2.12); torn(P, hole, rng)
    # photo 3 back wall: ochre painted joinery
    joinery(P, 1.2, rng); 
    for a, b in ((1.1, 1.2), (2.3, 2.4), (3.5, 3.6)): P.quad(a, L.PH, b, P.h, -.003, "plaster")
    tiles(P, (3.6, 0, P.w, BZ), T, T, "tile_white", rng, ov=-.03, hit=low, miss=.02, snap=.03, crack=.06); band(P, 3.6, P.w); upper(P, 3.6, P.w)
    P = G("PE"); tiles(P, (0, 0, P.w, L.PH - .08), T, T, "tile_white", rng, ov=-.03, hit=low, **wear); band(P, 0, P.w, L.PH - .079)
    top = L.PH + .0035
    for nm, flip in (("PF", 1), ("PI", 0)):
        P = G(nm); H = [((L.RY - b, L.RY - a) if flip else (a - 2.0, b - 2.0)) for a, b in L.DOORS]; H = [(a, 0, b, 3) for a, b in H]
        if flip: tiles(P, (0, 0, P.w, L.PH - .08), T, T, "tile_white", rng, ov=-.03, ou=.045, hit=low, holes=H, **wear); r = sorted([0] + [x for h in H for x in (h[0], h[2])] + [P.w]); [band(P, r[i], r[i+1], L.PH - .079) for i in range(0, len(r), 2)]
        else:   # inside faces of the piers, tile varies per cubicle
            for i, (a, b) in enumerate(L.STALLS):
                q = (a - 2.0, 0, b - 2.0, L.PH)
                if i == 0: tiles(P, q, .2, .23, "tile_cream", rng, gap=.0045, bev=.002, ov=-.09, holes=H, crack=.05)
                elif i == 1: tiles(P, (q[0], .86, q[2], q[3]), .2, .2, "tile_star", rng, gap=.0015, bev=.0008, ov=.86, holes=H); tiles(P, (q[0], 0, q[2], .86), T, T, "tile_black", rng, ov=-.04, holes=H, crack=.05)
                else: tiles(P, q, T, T, "tile_white", rng, ov=-.03, holes=H, miss=.03, snap=.04, crack=.08)
    for i, (a, b) in enumerate(L.STALLS):
        for sd in "LR":
            nm = f"S{i+1}{sd}"
            if nm not in L.BY: continue
            P = G(nm); w = P.w
            if i == 0: tiles(P, (0, 0, w, L.PH), .2, .23, "tile_cream", rng, gap=.0045, bev=.002, ov=-.09, ou=.05, crack=.06, snap=.012, miss=.004, hit=low)
            elif i == 1: tiles(P, (0, .86, w, L.PH), .2, .2, "tile_star", rng, gap=.0015, bev=.0008, ov=.86, crack=.03, tilt=.002); tiles(P, (0, 0, w, .86), T, T, "tile_black", rng, ov=-.04, crack=.06, snap=.015, hit=low)
            else: tiles(P, (0, 0, w, L.PH), T, T, "tile_white", rng, ov=-.03, miss=.06, snap=.06, crack=.10, hit=low, gone=[(.55, .4, .9, .95)])
    # partition caps
    for y in (2.0, 3.2, 4.4): PR.append(mosaic((0, 0, L.RX - L.SX, L.PT), ((L.SX, y, L.PH), (1, 0, 0), (0, 1, 0)), rng, miss=.04))
    r = [2.1, L.DOORS[0][0], L.DOORS[0][1], 3.2, 3.3, L.DOORS[1][0], L.DOORS[1][1], 4.4, 4.5, L.DOORS[2][0], L.DOORS[2][1], 5.6]
    for i in range(0, 12, 2): PR.append(mosaic((0, 0, L.PT, r[i+1] - r[i]), ((L.SX, r[i], L.PH), (1, 0, 0), (0, 1, 0)), rng, miss=.05))
    for a, b in L.DOORS:   # jambs: painted steel channel
        for y, s in ((a, 1), (b, -1)): PR.append(box(L.PT + .012, .003, L.PH, .001, "beam", 1, (L.SX + L.PT/2, y + s * .0015, L.PH/2), rnd=.4, mask=(.35, .1, 0, .5)))
    # floor
    F = G("FL"); s1, s2, s3 = L.STALLS; x = L.SX + L.PT; fl = dict(miss=.006, snap=.012, crack=.07); fh = lambda u, v: 1.0; dr = (1.62, 2.92, 1.82, 3.12)
    tiles(F, (0, 0, L.SX, L.RY), .2, .2, "tile_floor", rng, gap=.004, bev=.0012, tilt=.0028, lift=.0006, ou=.02, ov=-.08, holes=[(1.62, 2.92, 1.82, 3.12)], gone=[(2.0, 3.9, 2.3, 4.1), (.5, 5.2, .7, 5.45)], **fl); F.quad(*dr, -.004, "mortar", mask=(.8, 0, 0, 0))
    tiles(F, (L.SX, 0, L.RX, 2.0), .2, .2, "tile_floor", rng, gap=.004, bev=.0012, tilt=.0028, lift=.0006, ou=.02, ov=-.08, **fl); tiles(F, (x, s3[0], L.RX, s3[1]), .2, .2, "tile_floor", rng, gap=.004, bev=.0012, tilt=.004, ou=.02, ov=-.08, miss=.05, snap=.06, crack=.15)
    tiles(F, (x, s1[0], L.RX, s1[1]), .31, .205, "tile_brown", rng, gap=.0055, bev=.0014, tilt=.003, stagger=.5, ou=.1, ov=2.05, crack=.08, snap=.01); F.quad(x, s2[0], L.RX, s2[1], .001, "vinyl")
    for a, b in L.DOORS: F.quad(L.SX, a, x, b, .0015, "mortar", rnd=.4, mask=(.4, 0, 0, 0))
    # vinyl coved skirting in S2, dark junk line at every wall foot
    for y, s in ((s2[0], 1), (s2[1], -1)): PR.append(plate([(0, 0), (.05, 0), (.018, .012), (.006, .03), (.004, .10), (0, .10)], L.RX - x, "vinyl").xf(basis((0, s, 0), (0, 0, 1), (s, 0, 0)), (x if s > 0 else L.RX, y, 0)))
    return X, PR

def torn(P, h, rng):
    """photo 1: crumbling yellow mortar with a dark mouth where the feed pipe comes through"""
    import cv2; n, m = 90, 46; u, v = np.meshgrid(np.linspace(h[0], h[2], n), np.linspace(h[1], h[3], m)); a = lambda c, s: cv2.resize(rng.random((c, c * 2)).astype(np.float32), (n, m), interpolation=cv2.INTER_CUBIC) * s
    nz = a(3, .5) + a(7, .28) + a(15, .14) + a(30, .08); cu, cv_ = h[0] + (h[2]-h[0]) * .50, h[1] + (h[3]-h[1]) * .30; d = np.hypot((u - cu) / 1.35, v - cv_); e = np.minimum(np.minimum(u - h[0], h[2] - u), np.minimum(v - h[1], h[3] - v)); z = -.004 - .012 * nz * np.clip(e / .02, .3, 1) - .055 * np.exp(-(d / (.036 + .02 * nz)) ** 4); du = np.gradient(z, axis=1) / (u[0, 1]-u[0, 0]); dv = np.gradient(z, axis=0) / (v[1, 0]-v[0, 0])
    P.add(np.c_[u.ravel(), v.ravel(), z.ravel()], np.c_[-du.ravel(), -dv.ravel(), np.ones(u.size)], grid(n, m), "crumble", rnd=rng.random(3), mask=np.c_[np.clip(np.exp(-(d / .055) ** 2) * 1.1, 0, 1).ravel(), np.zeros((u.size, 3))])
def joinery(P, u, rng):
    """photo 3: ochre boxed-in pipework with a planted frame"""
    w = 1.1; r = lambda: (rng.random(), .5, .5); P.quad(u, 0, u + w, .985, 0, "ochre", rnd=r()); P.quad(u, .9885, u + w, P.h, 0, "ochre", rnd=r()); P.quad(u, .985, u + w, .9885, -.004, "ochre", mask=(1, 0, 0, 0))
    for v0, h in ((.62, .0015),): P.solid(box(.62, .0025, .003, .0008, "ochre", 1).xf(None, (u + .5, .635, 0)))
    f = (u + .13, 1.03, u + .95, 1.66); t = .042; prof = np.array([(0, 0), (0, .012), (.006, .018), (.020, .020), (.026, .014), (.036, .012), (t, .006), (t, 0)])
    for (a, b) in (((f[0], f[1]), (f[2], f[1])), ((f[2], f[1]), (f[2], f[3])), ((f[2], f[3]), (f[0], f[3])), ((f[0], f[3]), (f[0], f[1]))):   # mitred moulding
        a, b = np.array(a), np.array(b); d = (b - a) / np.linalg.norm(b - a); i = np.array([-d[1], d[0]]); A = np.array([np.r_[a + d * p[0] + i * p[0], p[1]] for p in prof]); B = np.array([np.r_[b - d * p[0] + i * p[0], p[1]] for p in prof]); k = len(prof); m = M(np.r_[A, B], [q for j in range(k-1) for q in ((j, k+j, j+1), (j+1, k+j, k+j+1))], None, "ochre"); m.f = m.f if (m.n[:, 2].sum() > 0) else m.f[:, ::-1]; P.solid(flat(M(m.v, m.f, None, "ochre"), 25))
    for uu, vv in ((.16, 1.06), (.92, 1.06), (.16, 1.63), (.92, 1.63), (.54, 1.05), (.54, 1.64)): P.solid(lathe([(0, .0005), (.0045, .0005), (.0045, .0012), (.003, .0022), (0, .0025)][::-1][::-1], 12, "ochre").xf(None, (u + uu, vv, .018)))
    P.solid(box(1.1, .012, .10, .003, "ochre").xf(basis((1, 0, 0), (0, 0, 1), (0, -1, 0)).T @ np.eye(3), (u + .55, .05, .006)) if False else box(1.1, .10, .014, .004, "ochre").xf(None, (u + .55, .05, .004)))
