"""Walls, floors, roof, steelwork, windows and doors of the works."""
from kit import *
from plan import *
import earcut_ as EC
SIDE = dict(N=lambda z: ((z[0], z[3]), (1, 0)), S=lambda z: ((z[2], z[1]), (-1, 0)), W=lambda z: ((z[0], z[1]), (0, 1)), E=lambda z: ((z[2], z[3]), (0, -1)))
def wall(S, zone, side, mat, ppm=90, holes=(), z0=None, z1=None, bands=(), a0=None, a1=None, tag="", at=None):
    """holes in world units: (a0, z0, a1, z1) with a along x or y"""
    Z = ZONES[zone]; (ox, oy), (ux, uy) = SIDE[side](Z); z0 = Z[4] if z0 is None else z0; z1 = Z[5] if z1 is None else z1; L = (Z[2] - Z[0]) if ux else (Z[3] - Z[1]); st, sg = (ox, ux) if ux else (oy, uy); lo, hi = (0, L)
    if a0 is not None: q = sorted(((a0 - st) * sg, (a1 - st) * sg)); lo, hi = q
    if at is not None: ox, oy = (ox, at) if ux else (at, oy)
    o_ = (ox + ux * lo, oy + uy * lo, z0); H = []
    for h in holes: q = sorted(((h[0] - st) * sg - lo, (h[2] - st) * sg - lo)); H.append((q[0], h[1] - z0, q[1], h[3] - z0))
    return S.chart(zone, o_, (ux, uy, 0), (0, 0, 1), hi - lo, z1 - z0, mat, ppm, H, bands=[(b0 - z0, b1 - z0, m) for b0, b1, m in bands], tag=tag or f"{zone}{side}")
def reveal(S, zone, axis, a0, z0, a1, z1, w0, w1, mat, sill=None):
    """the four faces inside an opening; wall runs along `axis`, its thickness from w0 to w1"""
    V = lambda a, w, z: (a, w, z) if axis == "x" else (w, a, z); q = []
    def quad(p, m, n):
        v = np.array(p, float); nn = np.cross(v[1] - v[0], v[2] - v[0]); f = [[0, 1, 2], [0, 2, 3]] if nn @ np.array(n) > 0 else [[0, 2, 1], [0, 3, 2]]; q.append(seg(M(v, f, np.tile(np.array(n, float), (4, 1)), m, rnd=S.rng.random(3), mask=(.35, .25, 0, .3)), .35))
    quad([V(a0, w0, z0), V(a0, w1, z0), V(a0, w1, z1), V(a0, w0, z1)], mat, V(1, 0, 0)); quad([V(a1, w0, z0), V(a1, w1, z0), V(a1, w1, z1), V(a1, w0, z1)], mat, V(-1, 0, 0)); quad([V(a0, w0, z1), V(a1, w0, z1), V(a1, w1, z1), V(a0, w1, z1)], mat, (0, 0, -1))
    if z0 > .01 or sill: quad([V(a0, w0, z0), V(a1, w0, z0), V(a1, w1, z0), V(a0, w1, z0)], sill or mat, (0, 0, 1))
    S.prop(zone, *q)
def shard_hole(rng, w, h, big):
    """outline of what a stone leaves of a pane: star-shaped hole"""
    cx, cy = w * rng.uniform(.3, .7), h * rng.uniform(.3, .7); n = rng.integers(9, 15); a = np.sort(rng.random(n)) * TAU; r = np.where(np.arange(n) % 2 == 0, 1., rng.uniform(.45, .8, n)) * rng.uniform(.55, 1.15, n) * min(w, h) * big; p = np.c_[cx + np.cos(a) * r * (w / min(w, h)) ** .7, cy + np.sin(a) * r * (h / min(w, h)) ** .7]; m = .006; p[:, 0] = np.clip(p[:, 0], m, w - m); p[:, 1] = np.clip(p[:, 1], m, h - m); return p
def window(S, zone, axis, w_at, a0, z0, a1, z1, nc, nr, gone, inward, mat="white_p", bar_=.030, paint=False, swing=True):
    """steel glazing bars and single panes, each pane with its own fate"""
    rng = S.rng; V = lambda a, z, d=0.: np.array((a, w_at + d * inward, z) if axis == "x" else (w_at + d * inward, a, z), float); dn = V(0, 0, 1) - V(0, 0, 0); wear = dict(mask=(.35, .55, 0, .75)); bars = []
    A = np.linspace(a0, a1, nc + 1); Z = np.linspace(z0, z1, nr + 1); e = .045
    for i, a in enumerate(A): t = e if i in (0, nc) else bar_; k = (t / 2 if i == 0 else -t / 2 if i == nc else 0); bars.append(bar(V(a + k, z0), V(a + k, z1), t if i in (0, nc) else .012, .045 if i in (0, nc) else .034, mat, .002, up=dn, L=.45, rnd=rng.random(3), **wear)); 
    for i, a in enumerate(A[1:-1]): bars.append(bar(V(a, z0, .016), V(a, z1, .016), bar_, .006, mat, .001, up=dn, L=.45, rnd=rng.random(3), **wear))
    for j, z in enumerate(Z): t = e if j in (0, nr) else .012; k = (t / 2 if j == 0 else -t / 2 if j == nr else 0); bars.append(bar(V(a0, z + k), V(a1, z + k), t, .045 if j in (0, nr) else .034, mat, .002, up=dn, L=.45, rnd=rng.random(3), **wear))
    for z in Z[1:-1]: bars.append(bar(V(a0, z, .016), V(a1, z, .016), bar_, .006, mat, .001, up=dn, L=.45, rnd=rng.random(3), **wear))
    if nc >= 5 and nr >= 3 and swing:    # an opening light in the middle: heavier frame, stay and handle
        i0, i1, j0, j1 = nc // 2 - 1, nc // 2 + 1, nr - 2, nr - 1
        for p, q in ((V(A[i0], Z[j0], .03), V(A[i1], Z[j0], .03)), (V(A[i0], Z[j1], .03), V(A[i1], Z[j1], .03)), (V(A[i0], Z[j0], .03), V(A[i0], Z[j1], .03)), (V(A[i1], Z[j0], .03), V(A[i1], Z[j1], .03))): bars.append(bar(p, q, .04, .02, mat, .002, up=dn, L=.45, rnd=rng.random(3), **wear))
        bars.append(bar(V((A[i0] + A[i1]) / 2, Z[j0] - .02, .04), V((A[i0] + A[i1]) / 2, Z[j0] - .02, .20), .012, .006, "steelk", .001, L=.4, mask=(.4, .5, 0, .6)))
    S.prop(zone, *bars); floor_ = []
    for i in range(nc):
        for j in range(nr):
            x0, x1, y0, y1 = A[i] + .006, A[i + 1] - .006, Z[j] + .006, Z[j + 1] - .006; w, h = x1 - x0, y1 - y0; r = rng.random(); low = 1.25 if z0 < 2.5 else .8; st = .15 + .2 * rng.random()
            if r < gone * .45 * low:
                if rng.random() < .75:      # teeth of glass left in the putty
                    for _ in range(rng.integers(2, 5)):
                        c = rng.integers(4); t = rng.uniform(.03, .13); p = [np.array([(0, 0), (t * rng.uniform(.5, 2), 0), (0, t * rng.uniform(.5, 2))]), np.array([(w, 0), (w, t * rng.uniform(.5, 2)), (w - t * rng.uniform(.5, 2), 0)]), np.array([(w, h), (w - t * rng.uniform(.5, 2), h), (w, h - t * rng.uniform(.5, 2))]), np.array([(0, h), (0, h - t * rng.uniform(.5, 2)), (t * rng.uniform(.5, 2), h)])][c]; p = np.clip(p, 0, [w, h]); S.glass.append(pane(V, x0, y0, p, [], inward, axis, st, rng, zone))
                floor_.append((x0 + w / 2, j)); continue
            box_ = np.array([(0, 0), (w, 0), (w, h), (0, h)]); hs = []
            if r < gone * low: hs = [shard_hole(rng, w, h, rng.uniform(.22, .42))]; floor_.append((x0 + w / 2, j))
            S.glass.append(pane(V, x0, y0, box_, hs, inward, axis, st, rng, zone, crack=1. if hs or rng.random() < .10 else 0., boarded=0))
    return floor_
def pane(V, x0, y0, poly, hs, inward, axis, st, rng, zone, crack=0., boarded=0):
    P_, t = EC.tri(poly, hs); X = np.array([V(x0 + a, y0 + b) for a, b in P_]); n = V(0, 0, 1) - V(0, 0, 0); f = t; nn = np.cross(X[f[0, 1]] - X[f[0, 0]], X[f[0, 2]] - X[f[0, 0]]); f = f if nn @ n > 0 else f[:, ::-1]; w, h = np.ptp(poly, 0) if len(poly) > 3 else (1, 1)
    m = M(X, f, np.tile(n, (len(X), 1)), "glasswin", rnd=(rng.random(), crack, 0), mask=(rng.uniform(.25, 1), 0, 0, 0), uv=P_ / max(poly.max(), .01)); return zone, m
def shards(S, zone, x, y, n, spread, z=0.):
    out = []; r = S.rng
    for _ in range(n):
        a, d = r.random() * TAU, abs(r.normal()) * spread; s_ = r.uniform(.012, .075) * (1.4 if r.random() < .15 else 1); k = r.integers(3, 6); t = np.sort(r.random(k)) * TAU; p = np.c_[np.cos(t), np.sin(t)] * s_ * r.uniform(.5, 1, (k, 1))
        if abs(np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])) < 2e-5: continue
        out.append(plate(p, .003, "glasswin", rnd=(r.random(), 1, 0), mask=(r.uniform(.2, .7), 0, 0, 0)).xf(euler(r.normal() * .06, r.normal() * .06, 0), (x + np.cos(a) * d, y + np.sin(a) * d, z + .003 + r.random() * .004)))
    if out: S.small(zone, *out)
def build(S):
    rng = S.rng; E = lambda k, wl: [(d["a"][0], d["z"][0], d["a"][1], d["z"][1]) for n, d in DOORS.items() if d["wall"] == wl and (k is None or n in k)]; Wn = lambda k: [(w[0], w[1], w[2], w[3]) for w in WIN[k]]
    dado = lambda t, m="brick_green": [(-1, t, m)]
    # ---- hall
    wall(S, "hall", "N", "brick_cream", 80, E(["hallA"], "yN") + Wn("yNh"), 0, EAVE, dado(1.5)); wall(S, "hall", "S", "brick_cream", 80, E(None, "yS") + Wn("yS"), 0, EAVE, dado(1.5))
    wall(S, "hall", "E", "brick_cream", 84, Wn("xE"), 0, RIDGE, dado(1.5)); wall(S, "hall", "W", "brick_cream", 80, E(None, "xH") + Wn("xH") + Wn("xHo"), 0, RIDGE, dado(1.5))
    S.chart("hall", (2.4, -15, 0), (1, 0, 0), (0, 1, 0), 20, 12.5, "floor", 104, [(PIT[0] - 2.4, PIT[1] + 15, PIT[2] - 2.4, PIT[3] + 15)], "floor", .5, tag="hallF")
    sl = math.hypot(6.25, RIDGE - EAVE); dy, dz = 6.25 / sl, (RIDGE - EAVE) / sl; vy = lambda y: (abs(y - YR)) / dy
    for sg, tag in ((1, "roofN"), (-1, "roofS")):
        hs = []
        for x0, x1, y0, y1 in SKY + [HOLE]:
            if (y0 > YR) != (sg > 0): continue
            q = sorted((vy(y0), vy(y1))); hs.append(((22.4 - x1, q[0], 22.4 - x0, q[1]) if sg > 0 else (x0 - 2.4, q[0], x1 - 2.4, q[1])))
        S.chart("hall", (22.4 if sg > 0 else 2.4, YR, RIDGE), (-sg, 0, 0), (0, sg * dy, -dz), 20, sl + .0, "roofsheet", 44, hs, "roof", 1., tag=tag)
    # ---- corridor
    wall(S, "corr", "N", "plas_cream", 96, E(["wash"], "y0") + Wn("y0"), 0, 2.85, [(-1, 1.32, "plas_green")]); wall(S, "corr", "S", "plas_cream", 96, E(["hallA", "brk"], "yN"), 0, 2.85, [(-1, 1.32, "plas_green")]); wall(S, "corr", "W", "plas_cream", 96, E(["staff"], "xW"), 0, 2.85, [(-1, 1.32, "plas_green")]); wall(S, "corr", "E", "plas_cream", 96, E(["fire"], "xF"), 0, 2.85, [(-1, 1.32, "plas_green")])
    S.chart("corr", (-4, -2.35, 0), (1, 0, 0), (0, 1, 0), 15, 2.2, "ftile", 110, (), "floor", .5, tag="corrF"); S.chart("corr", (11, -2.35, 2.85), (-1, 0, 0), (0, 1, 0), 15, 2.2, "slab", 36, [(11 - x1, y0 + 2.35, 11 - x0, y1 + 2.35) for x0, x1, y0, y1, _ in CSKY], "ceil", 1., tag="corrC")
    for x0, x1, y0, y1, _ in CSKY:   # roof light: concrete upstand, rusted angle round the top
        q = [((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))]; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        for (a, b), (c, d) in q: n = np.array([cx - (a + c) / 2, cy - (b + d) / 2, 0.]); n /= np.linalg.norm(n); v = np.array([(a, b, 2.85), (c, d, 2.85), (c, d, 3.22), (a, b, 3.22)], float); nn = np.cross(v[1] - v[0], v[2] - v[0]); S.prop("corr", seg(M(v, [[0, 1, 2], [0, 2, 3]] if nn @ n > 0 else [[0, 2, 1], [0, 3, 2]], np.tile(n, (4, 1)), "plas_cream", rnd=rng.random(3), mask=(.4, .6, 0, .5)), .3), bar((a, b, 3.21), (c, d, 3.21), .05, .05, "steelk", .002, L=.3, rnd=rng.random(3), mask=(.5, .8, 0, .7)))
    # ---- break room, office, stores, switch room
    for zn, mat, ddo, fl, c1 in (("brk", "plas_mag", "plas_blue", "lino", 2.85), ("off", "plas_white", None, "carpet", 5.6), ("sto", "brick_white", "brick_green", "floor", 2.85), ("ele", "brick_white", "brick_white", "floor2", 2.85)):
        Z = ZONES[zn]; b = [(Z[4] - 1, Z[4] + 1.2, ddo)] if ddo else []; pp = 92 if zn != "ele" else 70
        wall(S, zn, "N", mat, pp, E(["brk"], "yN") if zn == "brk" else [], z1=c1, bands=b); wall(S, zn, "S", mat, pp, [], z1=c1, bands=b); wall(S, zn, "W", mat, pp, Wn("xWb") if zn == "brk" else Wn("xWo") if zn == "off" else Wn("xWs") if zn == "sto" else [], z1=c1, bands=b)
        wall(S, zn, "E", mat, pp, E([zn], "xH") + (Wn("xHo") if zn == "off" else []), z1=c1, bands=b)
        S.chart(zn, (Z[0], Z[1], Z[4]), (1, 0, 0), (0, 1, 0), Z[2] - Z[0], Z[3] - Z[1], fl, 104 if zn != "ele" else 80, (), "floor", .5, tag=zn + "F"); S.chart(zn, (Z[2], Z[1], c1), (-1, 0, 0), (0, 1, 0), Z[2] - Z[0], Z[3] - Z[1], "slab" if zn != "off" else "plas_white", 40, (), "ceil", 1., tag=zn + "C")
    # ---- outside
    S.chart("yard", (4.4, -25.4, -.06), (1, 0, 0), (0, 1, 0), 18, 10.1, "road", 84, (), "floor", .6, tag="yardF")
    wall(S, "yard", "N", "brick", 70, [(d[0], -.06, d[2], d[3]) for d in E(None, "yS")] + Wn("yS"), -.06, EAVE + .5, tag="yardN"); wall(S, "yard", "W", "brick", 64, [], -.06, 2.9, tag="yardW"); wall(S, "yard", "E", "brick", 64, [], -.06, 2.9, tag="yardE")
    for x in (4.4, 22.4): S.prop("yard", *[bar((x + (-.12 if x < 9 else .12), y, 2.93), (x + (-.12 if x < 9 else .12), y + 1.2, 2.93), .34, .07, "slab", .01, mask=(.6, .5, 0, .2)) for y in np.arange(-25.4, -15.4, 1.215)]); S.box(x - (1 if x < 9 else 0), -26, x + (0 if x < 9 else 1), -15.3, 9)
    # reveals
    for n, d in DOORS.items():
        a0, a1 = d["a"]; z0, z1 = d["z"]; w = d["wall"]; ax = "x" if w[0] == "y" else "y"; w0, w1 = {"y0": (-.15, 0), "yN": (-2.5, -2.35), "xW": (-4.3, -4), "xF": (11, 11.3), "xH": (2.2, 2.4), "yS": (-15.3, -15)}[w]; reveal(S, {"wash": "corr", "hallA": "corr", "brk": "brk", "staff": "corr", "fire": "corr", "off": "off", "sto": "sto", "ele": "ele", "dock": "hall"}[n], ax, a0, z0, a1, z1, w0, w1, "plas_cream" if w in ("y0", "yN", "xW", "xF") else "brick_cream")
        if z0 == 0 and n != "dock": q = (a0, w0, a1, w1) if ax == "x" else (w0, a0, w1, a1); S.prop("corr" if w[0] == "y" else "hall", seg(M([(q[0], q[1], 0), (q[2], q[1], 0), (q[2], q[3], 0), (q[0], q[3], 0)], [[0, 1, 2], [0, 2, 3]], np.tile([0, 0, 1.], (4, 1)), "steelk" if n == "hallA" else "floor", mask=(.5, .3, 0, .5)), .4))
    S.prop("hall", seg(M([(16.4, -15.3, 0), (19.8, -15.3, 0), (19.8, -15, 0), (16.4, -15, 0)], [[0, 1, 2], [0, 2, 3]], np.tile([0, 0, 1.], (4, 1)), "floor", mask=(.5, .3, 0, .4)), .4), bar((16.4, -15.32, -.03), (19.8, -15.32, -.03), .04, .06, "iron", .004, mask=(.3, .3, 0, .8)))
    # windows
    fl = []
    for x in WIN["yS"]: reveal(S, "hall", "x", x[0], x[1], x[2], x[3], -15.3, -15, "brick_cream", "slab"); fl += [(a, -14.75, "hall") for a, _ in window(S, "hall", "x", -15.18, x[0], x[1], x[2], x[3], x[4], x[5], x[6], 1, "gmach2")]
    for x in WIN["yNh"]: reveal(S, "hall", "x", x[0], x[1], x[2], x[3], -2.5, -2.2, "brick_cream", "slab"); fl += [(a, -2.8, "hall") for a, _ in window(S, "hall", "x", -2.32, x[0], x[1], x[2], x[3], x[4], x[5], x[6], -1, "gmach2")]
    for x in WIN["xE"]: reveal(S, "hall", "y", x[0], x[1], x[2], x[3], 22.4, 22.7, "brick_cream", "slab"); fl += [(22.1, a, "hall") for a, _ in window(S, "hall", "y", 22.58, x[0], x[1], x[2], x[3], x[4], x[5], x[6], -1, "gmach2")]
    for x in WIN["xH"]: reveal(S, "hall", "y", x[0], x[1], x[2], x[3], 2.1, 2.4, "brick_cream", "slab"); fl += [(2.7, a, "hall") for a, _ in window(S, "hall", "y", 2.22, x[0], x[1], x[2], x[3], x[4], x[5], x[6], 1, "gmach2")]
    for x in WIN["xWb"]: reveal(S, "brk", "y", x[0], x[1], x[2], x[3], -4.3, -4, "plas_mag", "table"); fl += [(-3.75, a, "brk") for a, _ in window(S, "brk", "y", -4.18, x[0], x[1], x[2], x[3], x[4], x[5], x[6], 1)]
    for x in WIN["xWs"]: reveal(S, "sto", "y", x[0], x[1], x[2], x[3], -4.3, -4, "brick_white", "slab"); fl += [(-3.75, a, "sto") for a, _ in window(S, "sto", "y", -4.18, x[0], x[1], x[2], x[3], x[4], x[5], x[6], 1)]
    for x in WIN["xWo"]: reveal(S, "off", "y", x[0], x[1], x[2], x[3], -4.3, -4, "plas_white", "table"); fl += [(-3.75, a, "off") for a, _ in window(S, "off", "y", -4.18, x[0], x[1], x[2], x[3], x[4], x[5], x[6], 1)]
    for x in WIN["xHo"]: reveal(S, "off", "y", x[0], x[1], x[2], x[3], 2.2, 2.4, "plas_white", "table"); fl += [(2.0, a, "off") for a, _ in window(S, "off", "y", 2.33, x[0], x[1], x[2], x[3], x[4], x[5], x[6], -1)]
    for x in WIN["y0"]: reveal(S, "corr", "x", x[0], x[1], x[2], x[3], -.15, .15, "plas_cream", "slab"); fl += [(a, -.35, "corr") for a, _ in window(S, "corr", "x", .02, x[0], x[1], x[2], x[3], x[4], x[5], x[6], -1)]
    for x, y, zn in fl: shards(S, zn, x, y, rng.integers(5, 12), .32, 3.0 if zn == "off" else 0.)
    steel(S, dy, dz); ceilings(S); doors(S)
    # solid walls for the walker
    T_ = 1.0
    def along(axis, w0, w1, lo, hi, gaps, z0=0, z1=9):
        q = [lo] + [x for g in sorted(gaps) for x in g] + [hi]
        for a, b in zip(q[::2], q[1::2]): (S.box(a, w0, b, w1, z1, z0) if axis == "x" else S.box(w0, a, w1, b, z1, z0))
    along("x", -.15, 0, -5, 0, []); along("x", -.15, 0, 0, 12, [(.75, 1.70)]); S.box(.75, -.15, 1.7, 0, 9, 2.08); along("x", -2.5, -2.35, -5, 24, [(-1.7, -.8), (9.0, 10.7)], 0, 2.9); along("x", -2.5, -2.35, -5, 24, [], 2.9, 9); S.box(9, -2.5, 10.7, -2.35, 9, 2.3); S.box(-1.7, -2.5, -.8, -2.35, 9, 2.05)
    S.box(-5, -16, -4, 1); S.box(11, -2.5, 12, 1); S.box(22.4, -16, 23.4, -2); along("x", -15.3, -15, -5, 23, [(16.4, 19.8)]); S.box(16.4, -15.3, 19.8, -15, 9, 3.6); along("y", 2.2, 2.4, -16, -2.4, [(-14.2, -13.3), (-11.6, -8.2)], 0, 2.9); along("y", 2.2, 2.4, -16, -2.4, [(-3.85, -2.95)], 2.9, 9); S.box(-5, -7.75, 2.3, -7.6); S.box(-5, -12.15, 2.3, -12.0); S.box(4.4, -26.4, 22.4, -25.4)
    x0, y0, x1, y1 = PIT; S.box(x0 - .06, y0 - .06, x1 + .06, y1 + .06, .5)
def steel(S, dy, dz):
    r = lambda: S.rng.random(3); k = dict(mask=(.35, .35, 0, .55)); P_ = []
    ry = lambda y, d=0: roofz(y) - d
    for x in [2.55] + TRUSS + [22.25]:
        end = x in (2.55, 22.25); z0 = 5.05
        if not end:
            for y in (-2.70, -14.80): P_.append(ibeam((x, y, 0), (x, y, 5.30), .16, .20, "gmach2", up=(0, 1, 0), rnd=r(), **k)); P_.append(box(.34, .34, .02, .002, "gmach2", 1, (x, y, .01), rnd=r(), **k)); P_ += [bolt(.016, .03, "iron").xf(None, (x + a, y + b, .02)) for a in (-.13, .13) for b in (-.13, .13)]; S.box(x - .1, y - .12, x + .1, y + .12, 6)
        for sg in (1, -1):    # rafters, tie, webs
            e = np.array([x, YR + sg * 6.05, ry(YR + 6.05, .22)]); t = np.array([x, YR, RIDGE - .22]); P_.append(ibeam(t, e, .10, .14, "gmach2", rnd=r(), L=.7, **k))
            if end: continue
            for i, (a, b) in enumerate([((.0, z0), (.0, None)), ((2.0, z0), (2.0, None)), ((4.0, z0), (4.0, None)), ((2.0, z0), (0.0, None)), ((4.0, z0), (2.0, None)), ((5.9, z0), (4.0, None))]):
                if a[0] == 0 and b[0] == 0 and sg < 0: continue
                p, q = np.array([x, YR + sg * a[0], a[1]]), np.array([x, YR + sg * b[0], ry(YR + b[0], .28)]); P_.append(angle(p, q, .055, .006, "gmach2", up=(1, 0, 0), rnd=r(), L=.8, **k))
            for a in (0, 2., 4.): P_.append(slab(.012, .30, .22, "gmach2", (x, YR + sg * a, z0 + .02), rnd=r(), **k)); 
        if not end: P_.append(bar((x, -14.7, z0), (x, -2.8, z0), .11, .012, "gmach2", .001, L=.8, rnd=r(), **k)); P_.append(bar((x, -14.7, z0 - .04), (x, -2.8, z0 - .04), .012, .07, "gmach2", .001, L=.8, rnd=r(), **k))
    for sg in (1, -1):
        for d in (.25, 1.5, 2.8, 4.1, 5.4, 6.1): y = YR + sg * d; P_.append(bar((2.4, y, ry(y, .085)), (22.4, y, ry(y, .085)), .05, .12, "gmach2", .003, up=(0, sg * dz, dy), L=.9, rnd=r(), **k))
    # wind bracing between two frames, wall plate, gutters
    for y0, y1 in ((-14.9, -8.8), (-8.7, -2.6)): P_.append(pipe([(12.4, y0, ry(y0, .2)), (17.4, y1, ry(y1, .2))], .010, "gmach2", 6, rnd=r(), L=1., **k)); P_.append(pipe([(17.4, y0, ry(y0, .2)), (12.4, y1, ry(y1, .2))], .010, "gmach2", 6, rnd=r(), L=1., **k))
    # crane: two rails on brackets, a bridge across, hoist hangs from it
    for y in (-3.02, -14.48):
        P_.append(ibeam((7.4, y, 4.55), (22.3, y, 4.55), .14, .24, "crane_y", rnd=r(), L=.8, **k)); P_.append(bar((7.4, y, 4.69), (22.3, y, 4.69), .04, .03, "iron", .003, L=.9, rnd=r(), **k))
        for x in TRUSS: P_.append(box(.16, .36, .16, .004, "gmach2", 1, (x, y + (.10 if y > -5 else -.10), 4.35), rnd=r(), **k))
        for x in (7.44, 22.2): P_.append(box(.08, .16, .22, .004, "red_p", 1, (x, y, 4.80), rnd=r(), **k))
    S.prop("hall", *P_)
    # gallery and stairs
    G = []; x0, y0, x1, y1, z = GAL; k = dict(mask=(.45, .3, 0, .7))
    for x in (x0 + .04, x1 - .05): G.append(bar((x, y0, z - .11), (x, y1, z - .11), .07, .16, "gmach2", .004, rnd=r(), **k))
    for y in np.arange(y0 + .1, y1, .8): G.append(bar((x0, y, z - .09), (x1, y, z - .09), .05, .10, "gmach2", .003, rnd=r(), **k))
    for y in (y0 + .10, -5.0): G.append(ibeam((x1 - .06, y, 0), (x1 - .06, y, z - .2), .10, .12, "gmach2", rnd=r(), **k)); S.box(x1 - .13, y - .08, x1 + .02, y + .08, 2.8); G.append(box(.24, .24, .015, .002, "gmach2", 1, (x1 - .06, y, .008), rnd=r(), **k))
    n = 10; ys = np.linspace(y0, y1, n + 1)
    for a, b in zip(ys[:-1], ys[1:]): G.append(seg(slab(x1 - x0 - .02, b - a - .006, .008, "chequer", ((x0 + x1) / 2, (a + b) / 2, z - .004), rnd=r(), mask=(.45, .3, 0, .5)), .45))
    sx0, sy0, sx1, sy1, nr = STAIR; run = (sx1 - sx0) / nr; rise = z / nr
    for i in range(nr - 1): xx, zz = sx0 + run * (i + .5), z - rise * (i + 1); G.append(seg(slab(run + .02, sy1 - sy0 - .09, .006, "chequer", (xx, (sy0 + sy1) / 2, zz - .003), rnd=r(), mask=(.45, .3, 0, .6)), .4)); G.append(bar((xx + run / 2, sy0 + .05, zz - .02), (xx + run / 2, sy1 - .05, zz - .02), .006, .04, "chequer", .001, L=.4, rnd=r(), **k))
    for y in (sy0 + .02, sy1 - .02): G.append(bar((sx0 - .05, y, z - .10), (sx1 + .05, y, .06 - .02), .012, .24, "gmach2", .002, rnd=r(), **k))
    # handrails: tube posts, two rails; one span is bent, one is missing
    def rail(pts, posts, bent=None):
        for h in (.52, 1.02): G.append(pipe([np.array(p) + (0, 0, h) for p in pts], .021, "yellow_p" if h > 1 else "gmach2", 10, .06, rnd=r(), **k))
        for p in posts: G.append(pipe([p, np.array(p) + (0, 0, 1.02)], .018, "gmach2", 8, rnd=r(), **k)); G.append(slab(.07, .07, .008, "gmach2", np.array(p) + (0, 0, .004), rnd=r(), **k))
    e = .05; rail([(x0 + .1, y0 + e, z), (x1 - e, y0 + e, z), (x1 - e, sy0 - .02, z)], [(x0 + .1, y0 + e, z), (x1 - e, y0 + e, z), (x1 - e, y0 + 1.35, z), (x1 - e, y0 + 2.65, z), (x1 - e, sy0 - .02, z)])
    rail([(sx0 + .05, sy0, z), (sx1, sy0, .1)], [(sx0 + run * (i + .5), sy0, z - rise * (i + 1)) for i in (1, 5, 9, 13)]); rail([(sx0 + .3, sy1, z - .1), (sx1, sy1, .1)], [(sx0 + run * (i + .5), sy1, z - rise * (i + 1)) for i in (5, 9, 13)])
    S.box(x0, y0 - .02, x1, y0 + .08, z + 1.05, 2.6); S.box(x1 - .09, y0, x1, sy0, z + 1.05, 2.6)
    S.prop("hall", *G); S.boxes.append([sx0, sy0 - .03, sx1, sy0 + .03, "stair", 0]); S.boxes.append([sx0, sy1 - .03, sx1, sy1 + .03, "stair", 0])
    S.box(sx0 - .2, sy0, sx0, sy1, 2.6, 0)   # low headroom under the flight: its own underside, in steps, so that it never stops anyone on top of it
    for a in np.arange(sx0, sx0 + 2.2, .275): S.box(a, sy0, a + .275, sy1, 3 * (sx1 - a - .275) / (sx1 - sx0) - .3, 0)
def ceilings(S):
    """suspended mineral tiles: some down, some hanging, some stained"""
    rng = S.rng
    for zn, x0, y0, nx, ny, z, p in (("corr", -4.0, -2.35, 25, 4, 2.60, .22), ("brk", -4.0, -7.6, 11, 9, 2.60, .14)):
        w, h = (.6, .55) if zn == "corr" else (.5636, .5667); T_ = []; k = dict(mask=(.3, .25, 0, .25))
        for i in range(nx + 1): T_.append(bar((x0 + i * w, y0, z), (x0 + i * w, y0 + ny * h, z), .024, .03, "white_p", .001, L=.6, rnd=rng.random(3), **k))
        for j in range(ny + 1): T_.append(bar((x0, y0 + j * h, z), (x0 + nx * w, y0 + j * h, z), .024, .028, "white_p", .001, L=.6, rnd=rng.random(3), **k))
        damp = [(rng.uniform(x0, x0 + nx * w), rng.uniform(y0, y0 + ny * h), rng.uniform(.5, 1.3)) for _ in range(5 if zn == "corr" else 3)]
        for i in range(nx):
            for j in range(ny):
                c = np.array([x0 + (i + .5) * w, y0 + (j + .5) * h]); wet = max([math.exp(-((c[0] - a) ** 2 + (c[1] - b) ** 2) / r_ ** 2) for a, b, r_ in damp]); u = rng.random(); lost = u < p + wet * .5; lit = zn == "corr" and any(c[0] > a - .2 and c[0] < b + .2 and c[1] > e - .2 and c[1] < f + .2 for a, b, e, f, _ in CSKY); lost |= lit; u = min(u, p * .35 + .01) if lit and u < p * .35 else u
                if i % 6 == 2 and j in ((1, 2) if zn == "corr" else (3, 5)): continue        # light fittings
                t = slab(w - .026, h - .026, .015, "ctile", rnd=rng.random(3), mask=(.15 + .3 * rng.random(), min(1, wet * 1.1 + (rng.random() < .12) * .6), 0, .1)); t = seg(t, .32)
                if not lost: S.prop(zn, t.xf(euler(rng.normal() * .003, rng.normal() * .003, 0), (*c, z + .012)))
                elif u < p * .35:   # hanging by one edge
                    a = rng.uniform(.5, 1.3); s_ = rng.choice([-1, 1]); S.prop(zn, t.xf(None, (0, s_ * (h / 2), 0)).xf(rot((1, 0, 0), s_ * -a), (0, -s_ * h / 2, 0)).xf(None, (*c, z)))
                elif rng.random() < .45: # on the floor, broken
                    cut_ = rng.uniform(.35, .75); 
                    for q in ((-w / 2, -w / 2 + w * cut_), (-w / 2 + w * cut_ + .01, w / 2)): S.small(zn, box(q[1] - q[0], h - .03, .015, .003, "ctile", 1, rnd=rng.random(3), mask=(.5, wet, 0, .4)).xf(euler(rng.normal() * .04, rng.normal() * .04, rng.normal() * .5), (c[0] + (q[0] + q[1]) / 2 + rng.normal() * .05, np.clip(c[1] + rng.normal() * .1, y0 + .3, y0 + ny * h - .3), .016 + .01 * rng.random())))
        S.prop(zn, *T_)
def leaf(w, h, t, mat, rng, wired=None, kick=True, dents=2):
    """a door leaf hung at x = 0, running to +x, thickness centred on y = 0. `wired` = (x0, z0, x1, z1) vision panel"""
    k = dict(rnd=rng.random(3), mask=(.35, .25, 0, .45)); o_ = []
    if wired:
        a, b, c, d = wired; parts = [(0, 0, w, b), (0, d, w, h), (0, b, a, d), (c, b, w, d)]
        for p in parts: o_.append(box(p[2] - p[0], t, p[3] - p[1], .002, mat, 1, ((p[0] + p[2]) / 2, 0, (p[1] + p[3]) / 2), **k))
        for s_ in (-1, 1):
            for p, q in (((a, b), (c, b)), ((c, b), (c, d)), ((c, d), (a, d)), ((a, d), (a, b))): o_.append(bar((p[0], s_ * t / 2, p[1]), (q[0], s_ * t / 2, q[1]), .022, .014, "white_p", .002, up=(0, 1, 0), mask=(.3, .3, 0, .4)))
    else: o_.append(box(w, t, h, .002, mat, 1, (w / 2, 0, h / 2), **k))
    if kick:
        for s_ in (-1, 1): o_.append(box(w - .04, .0015, .26, .0005, "stainless", 1, (w / 2, s_ * (t / 2 + .001), .16), rnd=rng.random(3), mask=(.5, .3, 0, .5)))
    return [seg(x, .3) for x in o_]
def lever(s_, t, x, z):
    q = [box(.045, .008, .17, .003, "chrome", 1, (x, s_ * (t / 2 + .004), z), mask=(.4, .3, 0, .5)), tube(bend([(x, s_ * t / 2, z + .03), (x, s_ * (t / 2 + .05), z + .03), (x - .11, s_ * (t / 2 + .05), z + .03)], .015, 5), .009, 10, "chrome", mask=(.4, .3, 0, .4)), cyl(.008, .003, "bake_black", 10).xf(rot((1, 0, 0), s_ * -math.pi / 2), (x, s_ * (t / 2 + .008), z - .04))]; return q
def doors(S):
    rng = S.rng; R = lambda x, y, zn, a, **i: dict(p=(x, y, 0 if zn != "off" else 3.0), angle=a, **i)
    def reg(name, parts, x, y, z, a, zone, w, lo, hi, drag, **kw):   # leaf built along +x; runtime convention: direction = (sin a, -cos a), so x+ is a = 90 deg
        m = join(parts).xf(rot((0, 0, 1), -math.pi / 2)); S.mover(name, m, (x, y, z), zone, angle=a, w=w, min=lo, max=hi, drag=drag, door=1, **kw)
    h2 = math.pi / 2
    # washroom door: the same bent steel leaf seen from the corridor side
    L = leaf(.93, 2.05, .040, "door_steel", rng, kick=True); L += lever(-1, .04, .86, 1.0) + [box(.30, .0015, .30, .0005, "stainless", 1, (.47, -.0215, 1.12), mask=(.4, .3, 0, .4))]; L += [cyl(.012, .09, "steelk", 10).xf(None, (-.004, -.012, z)) for z in (.18, .98, 1.78)]
    reg("dwash", L, .765, -.022, .012, h2, "corr", .93, h2 - 1.72, h2, 1.6, k="steel")
    # double swing doors with wired glass
    for n, x, a, flip in (("dhallA", 9.02, h2, 1), ("dhallB", 10.68, -h2, -1)):
        L = leaf(.82, 2.26, .042, "gmach", rng, (.24, 1.25, .60, 1.85)); g = pane(lambda a_, z, d=0.: np.array((a_, d, z)), .24, 1.25, np.array([(0, 0), (.36, 0), (.36, .6), (0, .6)]), [] if flip > 0 else [shard_hole(rng, .36, .6, .3)], 1, "x", .2, rng, "corr", crack=float(flip < 0))[1]; g.rnd[:, 2] = 1.; L.append(g); L += [box(.035, .05, .30, .01, "bake_black", 1, (.70, s_ * .045, 1.05), mask=(.4, .2, 0, .5)) for s_ in (-1, 1)]
        reg(n, L, x, -2.425, .015, a + (0.42 if flip > 0 else 0), "corr", .82, a - 1.62, a + 1.62, .9, k="swing", home=a)
    L = leaf(.88, 2.02, .040, "door_b", rng, (.30, 1.2, .58, 1.75), kick=True) + lever(-1, .04, .81, 1.0) + lever(1, .04, .81, 1.0); reg("dbrk", L, -1.69, -2.48, .012, h2 - 1.25, "brk", .88, h2 - 1.9, h2, 1.4, k="wood")
    L = leaf(.88, 2.02, .040, "door_b", rng, (.12, .95, .76, 1.85), kick=False) + lever(-1, .04, .81, 1.0) + lever(1, .04, .81, 1.0); reg("doff", L, 2.22, -3.84, 3.012, math.pi + 1.15, "off", .88, math.pi, math.pi + 1.7, 1.4, k="wood")
    L = leaf(.88, 2.02, .045, "cab_grey", rng) + lever(-1, .045, .81, 1.0) + lever(1, .045, .81, 1.0) + [box(.26, .002, .26, .0005, "yellow_p", 1, (.44, -.024, 1.5), mask=(.3, .3, 0, .4))]; reg("dele", L, 2.225, -13.32, .012, -.85, "ele", .88, -1.75, 0, 1.8, k="steel")
    # exterior doors that no longer open: staff entrance boarded over, fire exit chained
    fx = [x.xf(rot((0, 0, 1), math.pi / 2)) for x in leaf(.88, 2.03, .045, "gmach", rng, (.2, 1.1, .68, 1.7))]; S.prop("corr", *[x.xf(None, (-4.16, -1.74, .01)) for x in fx]); [S.prop("corr", tint(bar((-3.985 + rng.uniform(0, .012), -2.02 + rng.uniform(-.05, .05), z), (-3.985 + rng.uniform(0, .012), -.62 + rng.uniform(-.05, .05), z + rng.normal() * .06), .025, .19, "timber", .003, up=(0, 0, 1), rnd=rng.random(3)), .4, .2, 0, .1)) for z in (.35, .78, 1.22, 1.64)]
    for s_ in (0, 1): S.prop("corr", *[x.xf(rot((0, 0, 1), math.pi / 2 if s_ == 0 else -math.pi / 2)).xf(None, (11.10, -1.94 if s_ == 0 else -.66, .015)) for x in leaf(.63, 2.05, .045, "red_p", rng)])
    S.prop("corr", *[pipe([(11.06, y0, 1.02), (11.0, y0, 1.02), (11.0, y1, 1.02), (11.06, y1, 1.02)], .014, "steelk", 10, .02, mask=(.3, .3, 0, .5)) for y0, y1 in ((-1.88, -1.36), (-1.24, -.72))])
    # roller shutter: slatted curtain in guides, stuck two thirds up; the chain works
    G = [bar((x, -14.96, 0), (x, -14.96, 3.62), .09, .07, "gmach2", .004, up=(0, 1, 0), mask=(.4, .4, 0, .6)) for x in (16.36, 19.84)] + [seg(cyl(.17, 3.5, "gmach2", 20).xf(rot((0, 1, 0), math.pi / 2), (16.35, -14.78, 3.80)), .7), box(.10, .42, .46, .004, "gmach2", 1, (16.31, -14.8, 3.80), mask=(.4, .3, 0, .5)), box(.10, .42, .46, .004, "gmach2", 1, (19.89, -14.8, 3.80), mask=(.4, .3, 0, .5))]; S.prop("hall", *G)
    n = 38; pr = [(-.012, 0), (.006, .012), (.014, .045), (.006, .078), (-.012, .09)]; sl = []
    for i in range(n): z = i * .0945; v = np.array([(x, -d, z + h) for x in np.linspace(16.38, 19.82, 7) for d, h in pr]); f = grid(5, 7); sl.append(M(v, f, None, "cab_grey", rnd=(.4 + .2 * rng.random(), rng.random(), rng.random()), mask=(.35, .35, 0, .45)))
    sl.append(bar((16.38, -.0, -.02), (19.82, 0, -.02), .05, .06, "iron", .004)); m = join(sl); m.v[:, 1] += 0; nn = m.n[:, 1].mean(); m = join([m, M(m.v, m.f[:, ::-1], -m.n, m.mat, m.rnd, m.mask, m.uv)]); S.mover("shutter", m, (0, -14.96, 2.35), "hall", slide=1, lo=.02, hi=3.45, z=2.35)
