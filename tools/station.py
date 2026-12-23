"""Times Sq-42 St: 7 Av line (1 2 3) platforms, upper mezzanine, 41 St lower mezzanine, Flushing line (7) platform, tunnels.
Arch pieces are authored once and mirrored about the station axes at run time; signs, litter and other text-bearing things are unique."""
import sys, json, math, numpy as np
from geo import *
BAY = 4.572; SUB = BAY / 3; HALF = 17.5 * BAY; CH = 5 * BAY
YM, YL, YF = 4.42, -4.60, -9.10                       # upper mezz, lower mezz, Flushing platform
EDGE0, EDGE1, WALL = 3.38, 10.62, 13.75; TX, TL = 1.95, 12.05; CR = (4.95, 9.05); S0, S1 = 5.55, 8.45   # 7 Av half section
FEDGE, FTR, FWALL, FC, FS = 4.10, 5.53, 7.25, 2.35, 2.0; FHALF = 80.01
def trim(parts, l0, l1, lo, hi):
    """the ceiling pipe and cable would run on through a stairwell: end them inside the last beam before it (vertices only, so the lightmap layout holds)"""
    for q in parts:
        P = q['P']; pipe = q['mat'] == 'paint'
        if q['mat'] not in ('paint', 'plastic') or np.ptp(P[:, 0]) < 20 or np.abs(P[:, 2] - (6.4 if pipe else 5.9)).max() > .05: continue
        if pipe:
            a, b = P[:, 0] < (l0 + l1) / 2, P[:, 0] > (l0 + l1) / 2; fa, fb = (lo - l0) / (l1 - l0), (hi - l0) / (l1 - l0)
            for key in ('P', 'uv', 'lm'): v = np.array(q[key], float); u, w = v[a].copy(), v[b].copy(); v[a] = u + (w - u) * fa; v[b] = u + (w - u) * fb; q[key] = v
        else: T = q['idx'].reshape(-1, 3); x = P[T, 0]; q['idx'] = T[(x.max(1) < hi + .01) & (x.min(1) > lo - .01)].reshape(-1)
def build(tex):
    g = Geo(json.load(open(f'{tex}/signs.json')), json.load(open(f'{tex}/decals.json'))); rng = np.random.default_rng(42); col = dict(floors=[], ramps=[], block=[]); poi = []
    G = lambda *c: tuple(c)
    # ------------------------------------------------------------------ helpers
    def bar(p0, p1, w, h, mat, tint=(1, 1, 1), up=(0, 1, 0), dens=None, skip=''):
        p0, p1 = np.asarray(p0, float), np.asarray(p1, float); T = p1 - p0; L = np.linalg.norm(T); T /= L; U = np.asarray(up, float); U = nrm(U - T * (U @ T)); S = np.cross(T, U); old = g.tf.copy(); m = np.eye(4); m[:3, 0] = T; m[:3, 1] = U; m[:3, 2] = S; m[:3, 3] = p0; g.tf = old @ m; r = g.box((0, -h / 2, -w / 2), (L, h / 2, w / 2), mat, tint, skip=skip, dens=dens, world=False); g.tf = old; return r
    TUBES = [((1., .985, .93), 14.), ((.97, 1., .955), 13.), ((1., .955, .86), 13.), ((.94, .985, 1.), 14.)]; FLICK = set()
    def fixture(l, y, t, dead=False, flick=0, width=.16, tone=None):
        g.box((l - .625, y, t - width / 2), (l + .625, y + .085, t + width / 2), 'paint', HEX('#b7b3a4'), dens=6, bev=.008); c, e = TUBES[tone if tone is not None else rng.choice(4, p=[.48, .30, .14, .08])]; e *= rng.uniform(.82, 1.05)
        if dead: c, e = (.55, .53, .48), 0.
        w = width * .42; prof = [(t - w, y), (t - w, y - .012), (t - w * .6, y - .032), (t + w * .6, y - .032), (t + w, y - .012), (t + w, y)][::-1]
        g.extrude(prof, l - .6, l + .6, 'plastic', c, closed=False, emi=e, dens=5, smooth=True, aux=flick)
        for q in (-1, 1): g.box((l + q * .6 - .012, y - .034, t - w - .004), (l + q * .6 + .012, y, t + w + .004), 'paint', HEX('#8d8a7e'), dens=4, skip='Y')
        if not dead: g.lights.append((l, y - .03, t, c, e, flick, 1.2, g.tf.copy()))
    def riv(P, n, lm, r=.013, mat='paint', tint=GREEN):
        n = nrm(np.asarray(n, float)); a = A(0, 1, 0) if abs(n[1]) < .9 else A(1, 0, 0); u = np.cross(a, n); u /= np.linalg.norm(u); v = np.cross(n, u); k = np.linspace(0, 2 * np.pi, 7); rg = np.cos(k)[:, None] * u + np.sin(k)[:, None] * v
        for p in P: p = np.asarray(p, float); R = np.stack([np.broadcast_to(p + n * r * .72, rg.shape), p + rg * r * .72 + n * r * .5, p + rg * r]); N = np.stack([np.broadcast_to(n, rg.shape), nrm(n) + rg * .9, rg + n * .35]); g.patch(R, N, (r, r), mat, tint, uvo=(rng.uniform(0, 1.4), 0), lm=g.borrow(lm, R))
    def hcol(l, t, y0, y1, w, d, tint, base=True, rivets=0, dens=20, basey=None, tilt=0):
        f = .022; ids = []
        for q in (-1, 1): b = g.box((l + q * d / 2 - (f if q > 0 else 0), y0, t - w / 2), (l + q * d / 2 + (0 if q > 0 else f), y1, t + w / 2), 'paint', tint, skip='yY', dens=dens, bev=.003); ids.append(b['X' if q > 0 else 'x'])
        web = g.box((l - d / 2 + f, y0, t - .012), (l + d / 2 - f, y1, t + .012), 'paint', tint, skip='xXyY', dens=dens)
        if base:   # flared riveted gusset base
            h = .42; bt = YEL if basey else tint
            for q, i in ((-1, 0), (1, 1)):
                xx = l + q * (d / 2 + .012); P = np.array([[(xx, y0 + h, t + w / 2 * q), (xx, y0 + h, t - w / 2 * q)], [(xx + q * .05, y0, t + (w / 2 + .055) * q), (xx + q * .05, y0, t - (w / 2 + .055) * q)]])
                g.patch(P, nrm(A(q, .08, 0)), (w, h), 'paint', bt, dens=dens, uvo=(rng.uniform(0, 1), rng.uniform(0, 1))); pid = g.last
                for zq in (-1, 1):
                    zz = t + zq * (w / 2 + .004); P = np.array([[(l + q * (d / 2 + .012), y0 + h, zz), (l + q * (d / 2 - .06), y0 + h, zz)], [(l + q * (d / 2 + .062), y0, zz + zq * .05), (l + q * (d / 2 - .06), y0, zz + zq * .05)]]); P = P[:, ::-1] if q * zq > 0 else P; g.patch(P, nrm(A(0, .1, zq)), (.1, h), 'paint', bt, dens=dens)
                riv([(xx + q * (.05 * (1 - k / h) + .004), y0 + k, t + zq * w * .38) for k in (.07, .17, .27, .37) for zq in (-1, 1)], (q, .1, 0), pid, tint=bt)
            for zq in (-1, 1): g.box((l - d / 2, y0, t + zq * .012), (l + d / 2, y0 + .16, t + zq * (w / 2 + .04)), 'paint', bt, skip='y', dens=dens, bev=.006)
        if rivets:
            for q, i in ((-1, 0), (1, 1)): riv([(l + q * d / 2, y, t + zq * w * .38) for y in np.arange(y0 + .5, y1 - .05, rivets) for zq in (-1, 1)], (q, 0, 0), ids[i], tint=tint)
        else:
            for q, i in ((-1, 0), (1, 1)): riv([(l + q * d / 2, y1 - k, t + zq * w * .38) for k in (.08, .2, .32) for zq in (-1, 1)], (q, 0, 0), ids[i], tint=tint)
        return ids
    RAILP = [(-.034, .168), (.034, .168), (.0355, .145), (.030, .132), (.009, .122), (.008, .04), (.020, .028), (.069, .014), (.069, 0), (-.069, 0), (-.069, .014), (-.020, .028), (-.008, .04), (-.009, .122), (-.030, .132), (-.0355, .145)]
    def track(l0, l1, tc, third, detail=True, ends=True):
        """third: +1/-1 side of third rail"""
        y = -1.285; W = 1.43; D = 9; a = g.quad((l0, y, tc - W), (l1 - l0, 0, 0), (0, 0, W - .42), 'trackbed', dens=D); b = g.quad((l0, y, tc + .42), (l1 - l0, 0, 0), (0, 0, W - .42), 'trackbed', dens=D)
        c = g.quad((l0, y - .22, tc - .42), (l1 - l0, 0, 0), (0, 0, .84), 'trackbed', tint=(.8, .78, .74), dens=D); g.quad((l0, y, tc - .42), (l1 - l0, 0, 0), (0, -.22, 0), 'concrete', dens=6); g.quad((l1, y, tc + .42), (l0 - l1, 0, 0), (0, -.22, 0), 'concrete', dens=6)
        for q, pid in ((-1, a), (1, b)):
            rc = tc + q * .7525; g.extrude([(rc + u, v - 1.268) for u, v in RAILP], l0, l1, 'rust', closed=True, dens=5, smooth=False); rp = g.last
            g.quad((l0, -1.0995, rc - .027), (l1 - l0, 0, 0), (0, 0, .054), 'rail', tint=(.95, .95, .97), dens=5, rot=True)
            if not detail: continue
            n = int(round((l1 - l0) / .6096))
            for i in range(n):
                l = l0 + (i + .5) * .6096 + rng.normal(0, .006); w = .115; t0, t1 = (tc + q * .44, tc + q * 1.16); B = lambda P: g.borrow(pid, P)
                def bx(a_, b_, mat, tint=(1, 1, 1), skip='y'):
                    a_, b_ = np.minimum(a_, b_), np.maximum(a_, b_)
                    for f, (o, r, d) in {'Z': ((a_[0], b_[1], b_[2]), (b_[0] - a_[0], 0, 0), (0, a_[1] - b_[1], 0)), 'z': ((b_[0], b_[1], a_[2]), (a_[0] - b_[0], 0, 0), (0, a_[1] - b_[1], 0)), 'X': ((b_[0], b_[1], b_[2]), (0, 0, a_[2] - b_[2]), (0, a_[1] - b_[1], 0)), 'x': ((a_[0], b_[1], a_[2]), (0, 0, b_[2] - a_[2]), (0, a_[1] - b_[1], 0)), 'Y': ((a_[0], b_[1], a_[2]), (b_[0] - a_[0], 0, 0), (0, 0, b_[2] - a_[2]))}.items():
                        if f in skip: continue
                        P = np.array([[o, np.add(o, r)], [np.add(o, d), np.add(np.add(o, r), d)]], float); g.quad(o, r, d, mat, tint, lm=B(P), rot=mat == 'tie')
                bx((l - w, y, t0), (l + w, y + .012 + rng.uniform(0, .012), t1), 'tie', skip='y' + ('Z' if q < 0 else 'z')); bx((l - .09, y + .01, rc - .17), (l + .09, y + .027, rc + .17), 'rust', skip='yxX')
                for k in (-1, 1): bx((l - .035, y + .02, rc + k * .06), (l + .035, y + .055, rc + k * .115), 'rust', (.8, .8, .8))
        # third rail, insulators, protection board
        z3 = tc + third * 1.30; g.extrude([(z3 + u * 1.1, v * .8 - 1.12) for u, v in RAILP], l0, l1, 'rust', dens=4); g.quad((l0, -.983, z3 - .03), (l1 - l0, 0, 0), (0, 0, .06), 'rail', dens=4, rot=True)
        o = z3 + third * .02; g.box((l0, -.875, o - .15), (l1, -.845, o + .15), 'tie', tint=(4.2, 3.6, 2.6) if False else (1, 1, 1), dens=5)
        g.box((l0, -.90, o - .152), (l1, -.80, o - .128) if third > 0 else (l1, -.80, o + .152), 'tie', dens=4) if False else None
        for l in np.arange(l0 + 1.2, l1, 2.286):
            g.box((l - .04, -1.285, z3 + third * .12), (l + .04, -.86, z3 + third * .155), 'rust', dens=3); g.box((l - .06, -1.285, z3 - .06), (l + .06, -1.12, z3 + .06), 'concrete', tint=(1, .9, .8), dens=3)
        return a, b, c
    def arches(l0, l1, t0, t1, y, tint, rise=.17, mat='concrete', dens=8, n=6, beam=True, bw=.17, bd=.22, btint=SOOT, step=SUB):
        k = int(round((l1 - l0) / step)); m = k * n; l = np.linspace(l0, l1, m + 1); ph = (np.arange(m + 1) % n) / n * np.pi; yy = y + rise * np.sin(ph) ** .75; dy = np.gradient(yy, l); P = np.array([[(a, b, t1) for a, b in zip(l, yy)], [(a, b, t0) for a, b in zip(l, yy)]]); N = np.stack([dy, -np.ones(m + 1), 0 * l], -1); g.patch(P, np.stack([N, N]), (l1 - l0, t1 - t0), mat, tint, dens=dens, uvo=(l0, t0))
        if beam:
            for i in range(k):
                c = l0 + i * step
                if abs(c - l0) < 1e-6 and l0 < -HALF + .1: continue
                g.box((c - bw / 2, y - bd, t0), (c + bw / 2, y - bd + .022, t1), 'paint', btint, skip='zZ', dens=dens); g.box((c - .012, y - bd + .02, t0), (c + .012, y + .03, t1), 'paint', btint, skip='yYzZ', dens=dens)
    def wall(l0, l1, tw, frz, plq, tile=True, ytop=3.42, y0=-1.285):
        L = l1 - l0; q = lambda yt, yb, mat, t=tw, **k: g.quad((l1, yt, t), (-L, 0, 0), (0, yb - yt, 0), mat, **k); n = int(round(L / SUB)); ids = {}
        if tile:
            ids['tile'] = q(1.98, -.18, 'wtile', dens=14); q(2.30, 1.98, 'cream', tint=(.75, .72, .66), t=tw + .01, dens=6); ids['top'] = q(ytop + .1, 2.30, 'concrete', dens=6); ids['low'] = q(-.50, y0, 'concrete', dens=8); q(-.18, -.50, 'concrete', t=tw + .005, dens=6)
            for i in range(n):
                a = l0 + i * SUB; g.sign(frz, (a + SUB, 2.29, tw - .012), (-SUB, 0, 0), (0, -.30, 0), dens=10); g.sign('hazard', (a + SUB, -.19, tw - .02), (-SUB, 0, 0), (0, -.30, 0), dens=8)
                if i % 3 == 1: g.sign(plq, (a + SUB / 2 + .235, 2.375, tw - .03), (-.47, 0, 0), (0, -.47, 0), dens=10); g.box((a + SUB / 2 - .25, 1.89, tw - .028), (a + SUB / 2 + .25, 2.39, tw), 'cream', skip='Z', dens=5)
        else: ids['top'] = q(ytop + .1, y0, 'concrete', dens=7)
        for i in range(n):
            a = l0 + i * SUB; g.box((a - .09, y0, tw - .21), (a + .09, ytop + .05, tw - .19), 'paint', BLACK if tile else SOOT, skip='yY', dens=8); g.box((a - .011, y0, tw - .19), (a + .011, ytop + .05, tw), 'paint', BLACK if tile else SOOT, skip='yYzZ', dens=7)
            if tile and l0 > -500: bar((a, 2.42, tw - .16), (a, 3.18, tw - .95), .07, .07, 'paint', BLACK, dens=5)
        # negative return + signal cables on brackets
        for k, (yy, r) in enumerate(((-.62, .026), (-.70, .022), (-.77, .03), (-.85, .022))):
            pts = [(l0 + i * L / 30, yy + .012 * math.sin(i * 1.7 + k) - .015 * abs(math.sin(i * math.pi * n / 30)), tw - .23) for i in range(31)]; pts[0] = (l0, yy, tw - .23); pts[-1] = (l1, yy, tw - .23); g.tube(pts, r, 6, 'plastic', HEX('#24211e'), dens=4)
        return ids
    def stairs(l0, y0, sg, n, rise, run, t0, t1, inner=(), rails='both', stringer=GREEN, soff=True, closeT=(1, 1), dens=14, ret=False):
        """n risers starting at l0 going sg along l, up. t0..t1 width"""
        for i in range(n):
            y = y0 + i * rise; l = l0 + sg * i * run
            r = (l, y + rise, t0 if sg < 0 else t1); sgn = 1 if sg < 0 else -1
            # riser faces -sg
            if sg > 0: g.quad((l, y + rise, t0), (0, 0, t1 - t0), (0, -rise, 0), 'stair', tint=(1.25, 1.2, 1.1), dens=dens)
            else: g.quad((l, y + rise, t1), (0, 0, t0 - t1), (0, -rise, 0), 'stair', tint=(1.25, 1.2, 1.1), dens=dens)
            if i < n - 1:
                a, b = sorted((l - sg * .025, l + sg * run)); g.quad((a, y + rise, t0), (b - a, 0, 0), (0, 0, t1 - t0), 'stair', dens=dens); tp = g.last
                e = l - sg * .025; yel = i in (0, n - 2); 
                if sg > 0: g.quad((e, y + rise, t0), (0, 0, t1 - t0), (0, -.035, 0), 'stair', tint=(1.5, 1.45, 1.4), lm=g.borrow(tp, np.array([[(e, y, t0), (e, y, t1)], [(e, y, t0), (e, y, t1)]])))
                else: g.quad((e, y + rise, t1), (0, 0, t0 - t1), (0, -.035, 0), 'stair', tint=(1.5, 1.45, 1.4), lm=g.borrow(tp, np.array([[(e, y, t1), (e, y, t0)], [(e, y, t1), (e, y, t0)]])))
                c0, c1 = sorted((e, e + sg * .05)); P = np.array([[(c0, y + rise + .001, t0), (c1, y + rise + .001, t0)], [(c0, y + rise + .001, t1), (c1, y + rise + .001, t1)]]); g.quad(P[0, 0], P[0, 1] - P[0, 0], P[1, 0] - P[0, 0], 'paint', YEL if yel else HEX('#3a3834'), lm=g.borrow(tp, P))
        le, ye = l0 + sg * (n - 1) * run, y0 + n * rise; sl = nrm(A(le - l0, ye - rise - y0, 0)); 
        for t, cl in ((t0 - .035, closeT[0]), (t1 + .035, closeT[1])):
            if cl: bar((l0 - sg * .1, y0 + .06, t), (le + sg * .02, ye - .02, t), .06, .36, 'paint', stringer, dens=10)
        if soff:
            o = A(l0, y0 - .02, t1 if sg > 0 else t0); g.quad(A(le, ye - .32, t1 if sg > 0 else t0), A(0, 0, (t0 - t1) * (1 if sg > 0 else -1)), A(l0 - le, y0 - ye + .12, 0), 'cream', dens=9)
        # stainless rails
        def hr(t, off=0.):
            for h in (.90, .55):
                p = [(l0 - sg * .42, y0 + h + .02, t), (l0 - sg * .08, y0 + h + .05, t), (l0 + sg * .06, y0 + h + .12, t), (le - sg * .1, ye + h - .06, t), (le + sg * .10, ye + h, t), (le + sg * .42, ye + h, t)]; g.tube(p, .021, 8, 'rail', dens=9, caps=True)
            for k in np.linspace(0, n - 1, 6): l = l0 + sg * k * run; y = y0 + (k + .5) * rise; g.tube([(l, y, t), (l, y + .95, t)], .019, 7, 'rail', dens=7)
            for l, y in ((l0 - sg * .42, y0), (le + sg * .42, ye)): g.tube([(l, y, t), (l, y + .92, t)], .021, 8, 'rail', dens=9)
        for t in ([t0 + .09, t1 - .09] if rails == 'both' else [t1 - .09] if rails == 'hi' else []) + list(inner): hr(t)
        return le, ye
    def railing(pts, y, h=1.07, n=5, post=1.2, panel=False):
        """horizontal-bar stainless railing along polyline of (l,t)"""
        for (l0, t0), (l1, t1) in zip(pts[:-1], pts[1:]):
            L = math.hypot(l1 - l0, t1 - t0); k = max(1, int(round(L / post)))
            for i in range(n): yy = y + h - i * (h - .16) / (n - 1); g.tube([(l0, yy, t0), (l1, yy, t1)], .024 if i == 0 else .017, 8, 'rail', dens=9)
            for i in range(k + 1): f = i / k; l, t = l0 + (l1 - l0) * f, t0 + (t1 - t0) * f; g.tube([(l, y, t), (l, y + h, t)], .024, 8, 'rail', dens=9); g.lathe([(.055, 0), (.055, .008), (.03, .012)], (l, y, t), 10, 'rail', dens=6)
    def tilebox(a, b, skip='', cap=True): return g.box(a, b, 'wtile', skip=skip + ('Y' if cap else ''), dens=14)
    def parapet(l0, l1, t0, t1, y, open_, cap=.11, h=.98):
        """tiled curb wall around a stair opening with stainless rail; open_ is the side left open: 'l' or 'L' """
        w = .14
        for a, b in (((l0, t0 - w), (l1, t0)), ((l0, t1), (l1, t1 + w))): g.box((a[0], y, a[1]), (b[0], y + h, b[1]), 'wtile', dens=14, skip='yY'); g.box((a[0] - .015, y + h, a[1] - .015), (b[0] + .015, y + h + .045, b[1] + .015), 'mezz', dens=10, bev=.008); g.tube([(a[0] + .1, y + h + .16, (a[1] + b[1]) / 2), (b[0] - .1, y + h + .16, (a[1] + b[1]) / 2)], .021, 8, 'rail', dens=8, caps=True)
        e = l0 if open_ == 'L' else l1; a, b = (e - w, e) if open_ == 'L' else (e, e + w); g.box((a, y, t0 - w), (b, y + h, t1 + w), 'wtile', dens=14, skip='yY'); g.box((a - .015, y + h, t0 - w - .015), (b + .015, y + h + .045, t1 + w + .015), 'mezz', dens=10, bev=.008); g.tube([((a + b) / 2, y + h + .16, t0), ((a + b) / 2, y + h + .16, t1)], .021, 8, 'rail', dens=8, caps=True)
    def bench(l, t, face, L=1.83, y=0.):
        """slatted wooden platform bench, back toward -face, long axis across the platform (face=+-1 along l) """
        old = g.tf.copy(); m = np.eye(4); m[:3, 0] = (0, 0, -face); m[:3, 2] = (face, 0, 0); m[:3, 3] = (l, y, t); g.tf = old @ m; W = lambda a, b, **k: g.box(a, b, 'bench', bev=.006, dens=16, world=False, tint=tuple(np.array((1., 1., 1.)) * rng.uniform(.8, 1.1)), **k)
        for i in range(4): W((-L / 2, .43 - i * .006, -.02 + i * .105), (L / 2, .465 - i * .006, .078 + i * .105))
        for i in range(3): W((-L / 2, .54 + i * .125, -.055 - i * .018), (L / 2, .645 + i * .125, -.02 - i * .018))
        for x in np.linspace(-L / 2 + .02, L / 2 - .02, 4): W((x - .022, 0, -.06), (x + .022, .43, -.01)); W((x - .022, 0, .33), (x + .022, .42, .385)); W((x - .022, .36, -.06), (x + .022, .425, .385)); W((x - .022, .43, -.1), (x + .022, .90, -.055)); W((x - .024, .64, -.06), (x + .024, .685, .36)); W((x - .02, .43, .31), (x + .02, .64, .35))
        g.tf = old; a = np.array([[l + face * -.12, y, t - L / 2], [l + face * .42, y + .95, t + L / 2]]); return a
    def can(l, t, y=0.):
        pr = [(.255, 0), (.262, .02), (.262, .06), (.272, .07), (.272, .74), (.285, .75), (.285, .80), (.272, .81)]; g.lathe(pr, (l, y, t), 28, 'paint', HEX('#131312'), dens=16); g.lathe([(.272, .81), (.275, .90), (.262, .98), (.225, 1.045), (.16, 1.075), (.155, 1.06), (.15, .97)], (l, y, t), 28, 'paint', HEX('#161615'), dens=16)
        g.lathe([(.0, .93), (.15, .93)], (l, y, t), 14, 'plastic', HEX('#0c0c0c'), dens=5)
    def pipes(l0, l1, specs, hang=None):
        for y, t, r, m, c in specs:
            g.tube([(l0, y, t), (l1, y, t)], r, 10 if r > .03 else 7, m, c, dens=6)
            if r > .045: [g.lathe([(r, -.05), (r + .014, -.045), (r + .014, .045), (r, .05)], (l, y, t), 10, m, c, axis='x', dens=4) for l in np.arange(l0 + 1.1, l1, 3.048)]
        for l in np.arange(l0 + SUB / 2, l1, SUB): ys = [s[0] for s in specs]; ts = [s[1] for s in specs]; g.box((l - .02, max(ys) + .055, min(ts) - .05), (l + .02, max(ys) + .085, max(ts) + .05), 'galv', dens=4)
    Yq = lambda x0, x1, y: g
    # ================================================================== 7 AV HALF  (local = world; z>0 primary)
    UP = [(5 * SUB, 1), (-21 * SUB, 1)]; UN, URI, URU = 26, YM / 26, .3048; DN0 = -11 * SUB; DNN, DRI = 28, 4.6 / 28; holesC = [(l + SUB, l + 25 * URU, S0, S1) for l, _ in UP]; holeF = (DN0, DN0 + 3 * SUB, S0, S1)
    fl7 = []; cwalls = {}; tb7 = []; tbF = []; mzf = []
    for c in range(7):
        l0 = -HALF + c * CH; l1 = l0 + CH; g.chunk = f'S:{c}'; g.page = 'S'; g.dens = 16; N = 15; sub = [l0 + i * SUB for i in range(N)]
        tb7.append((l0, l1, track(l0, l1, TX, -1), track(l0, l1, TL, 1))); cwalls[c] = wall(l0, l1, WALL, 'frieze', 'pT')
        # centre line curb + 5 ft columns
        g.quad((l0, -1.02, 0), (CH, 0, 0), (0, 0, .30), 'concrete', dens=8); g.quad((l0, -1.02, .30), (CH, 0, 0), (0, -.27, 0), 'concrete', dens=6)
        for l in sub: hcol(l + SUB / 2, 0, -1.02, 3.24, .22, .24, BLACK, base=False, dens=8)
        # platform: tactile edge, tile field, nosing, undercut
        for e, s_ in ((EDGE0, 1), (EDGE1, -1)):
            a, b = sorted((e + s_ * .02, e + s_ * .6296)); g.quad((l0, .004, a), (CH, 0, 0), (0, 0, b - a), 'tactile', dens=22)
            (g.quad((l0, 0, e), (CH, 0, 0), (0, 0, .02), 'concrete', dens=4) if s_ > 0 else g.quad((l0, 0, e - .02), (CH, 0, 0), (0, 0, .02), 'concrete', dens=4))
            if s_ > 0: g.quad((l1, 0, e), (-CH, 0, 0), (0, -.24, 0), 'concrete', tint=(1.5, 1.3, .8), dens=9); g.quad((l0, -.24, e + .42), (CH, 0, 0), (0, 0, -.42), 'concrete', dens=4); g.quad((l1, -.24, e + .42), (-CH, 0, 0), (0, -1.05, 0), 'concrete', dens=6)
            else: g.quad((l0, 0, e), (CH, 0, 0), (0, -.24, 0), 'concrete', tint=(1.5, 1.3, .8), dens=9); g.quad((l0, -.24, e), (CH, 0, 0), (0, 0, -.42), 'concrete', dens=4); g.quad((l0, -.24, e - .42), (CH, 0, 0), (0, -1.05, 0), 'concrete', dens=6)
            t0, t1 = sorted((e, TX + 1.43 if s_ > 0 else TL - 1.43)); 
        fl7 += g.floor(l0, l1, EDGE0 + .6296, EDGE1 - .6296, 0, 'floor', [holeF], dens=26)
        # roof over tracks: jack arches on steel; platform bay: encased beams
        arches(l0, l1, 0, 3.9, 3.42, (.55, .53, .5)); arches(l0, l1, 10.1, WALL, 3.42, (.55, .53, .5))
        for a, b, cc, d in g.rects(l0, l1, 3.9, 10.1, [(h[0], h[1], h[2], h[3]) for h in holesC]): g.quad((a, 3.42, d), (b - a, 0, 0), (0, 0, cc - d), 'cream', tint=(.84, .8, .72), dens=11)
        for l in sub:
            hl = any(h[0] - .01 < l < h[1] + .01 for h in holesC); edge = any(abs(l - h[0]) < .02 or abs(l - h[1]) < .16 for h in holesC)
            segs = [(3.9, 10.1)] if not hl else [(3.9, S0), (S1, 10.1)]
            for a, b in segs: g.box((l - .15, 3.02, a), (l + .15, 3.42, b), 'cream', tint=(.95, .92, .85), skip='YzZ' if not hl else 'Y', bev=.018, dens=11)
        for t in CR: g.box((l0, 2.78, t - .23), (l1, 3.10, t + .23), 'cream', skip='xX', bev=.02, dens=13)
        for i, l in enumerate(sub):
            m = l + SUB / 2; k = c * 15 + i
            for t, o in ((CR[0] + .36, 0), (CR[1] - .36, 1)):
                h = (k * 7 + o * 5) % 53; fixture(m, 2.80, t, dead=h == 9, flick=1 if (k, o) in ((61, 0), (22, 1), (88, 1)) else 0); g.box((m - .3, 2.88, t - .02), (m - .26, 3.42, t + .02), 'galv', skip='yY', dens=3); g.box((m + .26, 2.88, t - .02), (m + .3, 3.42, t + .02), 'galv', skip='yY', dens=3)
            for t, o in ((EDGE0 - .22, 2), (EDGE1 + .22, 3)):
                h = (k * 11 + o * 3) % 47; fixture(m, 2.70, t + (-.10 if o == 2 else .10), dead=h == 7, width=.13)
        for t, o in ((EDGE0 - .22, 1), (EDGE1 + .22, -1)): g.box((l0, 2.64, t - .02), (l1, 3.08, t + .02), 'paint', HEX('#c4c4bf'), skip='xX', dens=10); g.box((l0, 3.06, min(t, t - o * .24)), (l1, 3.09, max(t, t - o * .24)), 'paint', HEX('#8b8a84'), skip='xX', dens=5); [g.box((l + SUB / 2 - .02, 3.08, t - .02), (l + SUB / 2 + .02, 3.42, t + .02), 'galv', skip='yY', dens=3) for l in sub]
        for i in range(5):
            l = l0 + i * BAY + 1e-9
            for t in CR: hcol(l + BAY / 2, t, 0, 2.78, .40, .36, GREEN, basey=(i + c) % 3 == 0)
        pipes(l0, l1, [(3.24, 10.32, .062, 'paint', RED), (3.29, 10.52, .03, 'galv', (1, 1, 1)), (3.29, 10.60, .022, 'galv', (1, .95, .9)), (3.29, 10.67, .022, 'galv', (.8, .8, .8))]); pipes(l0, l1, [(3.30, 3.72, .024, 'galv', (1, 1, 1)), (3.30, 3.65, .024, 'galv', (.85, .85, .85)), (3.30, 3.57, .03, 'galv', (1, .92, .85))])
        k0 = len(g.parts)
        g.tube([(l0, 3.36, 6.4), (l1, 3.36, 6.4)], .017, 6, 'paint', CREAM, dens=4) if c != 4 else None
        # loose cable sagging between bays
        for t in (5.9, 11.4): g.tube([(l0 + i * CH / 45, 3.0 + (0 if t < 9 else .18) - .10 * math.sin((i % 9) / 9 * math.pi), t + .01 * (i % 2)) for i in range(46)], .009, 5, 'plastic', HEX('#1a1816'), dens=3) if c not in (2, 4) else None
        if c in (2, 3): trim(g.parts[k0:], l0, l1, *((-4.5 * BAY, l1) if c == 2 else (l0, 1.5 * BAY)))
    # platform end bulkheads
    for q, c in ((-1, 0), (1, 6)):
        g.chunk = f'S:{c}'; l = q * HALF
        o, r = ((l, 3.42, 10.1), (0, 0, -6.2)) if q > 0 else ((l, 3.42, 3.9), (0, 0, 6.2)); 
        (g.quad((l, 3.42, 3.9), (0, 0, 6.2), (0, -3.42, 0), 'concrete', tint=(1.6, 1.55, 1.4), dens=10) if q > 0 else g.quad((l, 3.42, 10.1), (0, 0, -6.2), (0, -3.42, 0), 'concrete', tint=(1.6, 1.55, 1.4), dens=10))
        for a, b in ((EDGE0 + .05, 3.9), (10.1, EDGE1 - .05)): railing([(l - q * .06, a), (l - q * .06, b)], 0, n=4)
        g.box((l - q * .05, 0, 6.5), (l, 2.05, 7.5), 'paint', HEX('#59615c'), dens=12, bev=.01)
    # up stairs, wells, under-stair closets
    for l, sg in UP:
        c = int((l + HALF) // CH); g.chunk = f'S:{c}'; g.dens = 14; le, ye = stairs(l, 0, 1, UN, URI, URU, S0, S1, inner=[7.0]); cut = l + 1.0
        for t, f in ((S0 - .02, -1), (S1 + .02, 1)):
            P = np.array([[(cut, .42, t), (le, YM - .45 - .55, t)], [(cut, 0, t), (le, 0, t)]]); P = P if f > 0 else P[:, ::-1]; uv = (P[..., 0] * f, -P[..., 1]); g.patch(P, (0, 0, f), (le - cut, 3.2), 'wtile', dens=14, uv=uv, uvo=1)
        g.quad((le, 3.42, S1 + .02), (0, 0, -(S1 - S0) - .04), (0, -3.42, 0), 'wtile', dens=14); g.box((le, 0, 6.3), (le + .05, 2.1, 7.4), 'paint', GREEN, skip='x', dens=16, bev=.008); g.box((le + .05, .98, 6.42), (le + .10, 1.02, 6.50), 'rail', dens=8)
        h0, h1 = l + SUB, le; dy = YM - 3.02
        g.quad((h0, YM, S0), (h1 - h0, 0, 0), (0, -dy, 0), 'wtile', dens=12); g.quad((h1, YM, S1), (h0 - h1, 0, 0), (0, -dy, 0), 'wtile', dens=12); g.quad((h0, YM, S1), (0, 0, S0 - S1), (0, -dy, 0), 'wtile', dens=12); g.quad((h0, 3.02, S1), (.16, 0, 0), (0, 0, S0 - S1), 'cream', dens=8) if False else None
        col['ramps'].append((l, le, S0, S1, 0., ye, 'S')); col['block'] += [(l + .9, le + .1, 0, 2.6, S0 - .06, S0 + .02, 'S'), (l + .9, le + .1, 0, 2.6, S1 - .02, S1 + .06, 'S'), (le - .1, le + .12, 0, 3.0, S0, S1, 'S')]
    # stair down to 41 St mezzanine
    g.chunk = 'S:2'; le = DN0 + (DNN - 1) * URU; stairs(le, YL, -1, DNN, DRI, URU, S0, S1, inner=[7.0], soff=False, closeT=(0, 0)); w0, w1 = DN0, le; g.chunk = 'M:low'; g.page = 'M'
    for t, f in ((S0, 1), (S1, -1)):
        P = np.array([[(w0, 0, t), (w0 + 3 * SUB, 0, t), (w1, 0, t)], [(w0, YL, t), (w0 + 3 * SUB, YL, t), (w1, YL, t)]]); P = P if f > 0 else P[:, ::-1]; g.patch(P, (0, 0, f), (w1 - w0, -YL), 'wtile', dens=13, uv=(P[..., 0] * f, -P[..., 1]), uvo=1)
    h1 = w0 + 3 * SUB; g.quad((w1, -1.95, S1), (0, 0, S0 - S1), (h1 - w1, 1.65, 0), 'cream', dens=10); g.quad((h1, 0, S0), (0, 0, S1 - S0), (0, -.31, 0), 'wtile', dens=10)
    g.chunk = 'S:2'; g.page = 'S'; railing([(w0 + .02, S0 - .06), (h1 + .06, S0 - .06), (h1 + .06, S1 + .06), (w0 + .02, S1 + .06)], 0); col['block'] += [(w0, h1 + .1, -.2, 1.2, S0 - .1, S0, 'S'), (w0, h1 + .1, -.2, 1.2, S1, S1 + .1, 'S'), (h1, h1 + .1, -.2, 1.2, S0, S1, 'S')]; col['ramps'].append((w0, le, S0, S1, 0., YL, 'S'))
    g.box((w0 - .0, 0.0, S0 - .1), (h1 + .1, .10, S0), 'concrete', dens=8, skip='y', tint=(1.6, 1.5, 1.4)); g.box((w0, 0, S1), (h1 + .1, .10, S1 + .1), 'concrete', dens=8, skip='y', tint=(1.6, 1.5, 1.4)); g.box((h1, 0, S0), (h1 + .1, .10, S1), 'concrete', dens=8, skip='y', tint=(1.6, 1.5, 1.4))
    B = []
    for c, l, t, f in ((2, h1 + .32, 6.05, 1), (2, h1 + .32, 7.95, 1), (5, 40.2, 7.0, 1), (5, 39.75, 7.0, -1), (0, -61.2, 7.0, 1), (0, -61.65, 7.0, -1), (3, 1.1, 7.0, -1), (3, 1.55, 7.0, 1)): g.chunk = f'S:{int((l + HALF) // CH)}'; B.append(bench(l, t, f))
    for c, l, t in ((0, -57.5, 9.05), (1, -36.6, 4.95), (2, -20.6, 9.05), (3, 4.2, 9.05), (4, 20.6, 4.95), (5, 34.2, 9.05), (6, 61.7, 4.95)): l = round((l - BAY / 2 + HALF) / BAY) * BAY - HALF + BAY / 2 + .58; g.chunk = f'S:{int((l + HALF) // CH)}'; can(l, t); col['block'].append((l - .3, l + .3, 0, 1.1, t - .3, t + .3, 'S'))
    for a in B: lo, hi = a.min(0), a.max(0); col['block'].append((lo[0], hi[0], 0, .95, lo[2], hi[2], 'S'))
    for c in range(35):
        l = -HALF + c * BAY + BAY / 2
        for t in CR: col['block'].append((l - .19, l + .19, 0, 2.8, t - .21, t + .21, 'S'))
    col['floors'].append((-HALF + .3, HALF - .3, EDGE0 + .02, EDGE1 - .02, 0., 'S', [holeF]))
    # ================================================================== UPPER MEZZANINE (z>=0 half)
    g.page = 'M'; g.dens = 15; ML = 8 * BAY; MW = 10.97; MC = YM + 2.88; FX = 14 * SUB; mh = holesC
    def mch(l): return f'M:{min(3, int((l + ML) // (4 * BAY)))}'
    for c in range(4):
        l0 = -ML + c * 4 * BAY; l1 = l0 + 4 * BAY; g.chunk = f'M:{c}'; mzf += g.floor(l0, l1, 0, MW, YM, 'mezz', mh, dens=17)
        g.quad((l0, MC, MW), (l1 - l0, 0, 0), (0, 0, -MW), 'cream', dens=9)
        g.quad((l1, YM + .16, MW), (l0 - l1, 0, 0), (0, -.16, 0), 'mezz', tint=(.35, .33, .3), dens=8); g.quad((l1, YM + 2.25, MW), (l0 - l1, 0, 0), (0, -2.09, 0), 'wtile', dens=15); g.quad((l1, MC, MW), (l0 - l1, 0, 0), (0, -(MC - YM - 2.55), 0), 'wtile', dens=10)
        for i in range(12): g.sign('frieze', (l0 + (i + 1) * SUB, YM + 2.55, MW - .004), (-SUB, 0, 0), (0, -.30, 0), dens=10)
        for i in range(8): l = l0 + i * BAY / 2 + (0 if i or c else .0); g.box((l - .16, MC - .34, 0), (l + .16, MC, MW), 'cream', skip='YzZ', bev=.015, dens=9) if i or c else None
        for i in range(12):
            m = l0 + (i + .5) * SUB
            for t, o in ((2.45, 0), (7.0, 1)):
                h = (c * 12 + i) * 5 + o * 3; fixture(m, MC - .44, t, dead=h % 41 == 11, flick=1 if (c, i, o) == (1, 7, 0) else 0, tone=2 if (c == 3 and o == 0 and i > 6) else None); [g.box((m + q * .28 - .02, MC - .36, t - .02), (m + q * .28 + .02, MC, t + .02), 'galv', skip='yY', dens=3) for q in (-1, 1)]
        for i in range(4):
            l = l0 + i * BAY + BAY / 2
            for t in CR:
                g.box((l - .25, YM, t - .25), (l + .25, YM + .16, t + .25), 'mezz', tint=(.35, .33, .3), skip='yY', dens=12); g.box((l - .25, YM + .16, t - .25), (l + .25, MC - .02, t + .25), 'wtile', skip='yY', dens=15, bev=.012); col['block'].append((l - .26, l + .26, YM, MC, t - .26, t + .26, 'M'))
        pipes(l0, l1, [(MC - .10, 10.55, .05, 'paint', RED), (MC - .08, 10.72, .022, 'galv', (1, 1, 1)), (MC - .08, 10.79, .022, 'galv', (.9, .9, .9))])
    for h in mh: g.chunk = mch(h[0]); parapet(h[0], h[1], S0, S1, YM, 'L'); col['block'] += [(h[0] - .14, h[1], YM, YM + 1.2, S0 - .14, S0, 'M'), (h[0] - .14, h[1], YM, YM + 1.2, S1, S1 + .14, 'M'), (h[0] - .14, h[0], YM, YM + 1.2, S0, S1, 'M')]
    def shutter(l, t0, t1, y0, y1, f):
        n = int((y1 - y0) / .075); g.box((l - .06, y1 - .05, t0 - .02), (l + .06, y1 + .28, t1 + .02), 'galv', dens=8)
        P = []; 
        for i in range(n * 4 + 1): a = i / 4 * np.pi * 2; P.append((l + f * .018 * math.sin(a), y1 - i / (4 * n) * (y1 - y0)))
        a, b = (t0, t1) if f < 0 else (t1, t0); G_ = np.array([[(x, y, a), (x, y, b)] for x, y in P]); k = np.arange(len(P)) / 4 * 2 * np.pi; N = np.array([[(f, f * .018 * math.cos(q) * 2 * np.pi / .075 * f, 0)] * 2 for q in k]); g.patch(G_, N, (t1 - t0, y1 - y0), 'galv', tint=(1.1, 1.1, 1.1), dens=12, uvo=(0, 0))
        for t in (t0 + .02, t1 - .02): g.box((l - .05, y0, t - .035), (l + .05, y1, t + .035), 'galv', dens=8, skip='yY')
    # end walls: south end with shutter to 40 St, north end with street stairs
    g.chunk = 'M:0'; x = -ML
    def endwall(x, f, openings, y0=YM, top=MC, tmax=MW):
        for a, b, cc, d in g.rects(0, tmax, y0, top, openings):      # a..b in t, c..d in y
            (g.quad((x, d, b), (0, 0, a - b), (0, cc - d, 0), 'wtile', dens=14) if f > 0 else g.quad((x, d, a), (0, 0, b - a), (0, cc - d, 0), 'wtile', dens=14))
    endwall(x, 1, [(1.2, 4.2, YM, YM + 2.3)]); shutter(x - .1, 1.2, 4.2, YM, YM + 2.3, 1); g.quad((x, YM + 2.3, 1.2), (0, 0, 3.0), (-.15, 0, 0), 'wtile', dens=6)
    g.chunk = 'M:3'; x = ML; SN = 26; endwall(x, -1, [(S0, S1, YM, YM + 2.45)]); sl = x + 25 * URU; stairs(x, YM, 1, SN, .17, URU, S0, S1, inner=[7.0], soff=False, closeT=(0, 0)); ys = YM + SN * .17
    for t, f in ((S0, 1), (S1, -1)):
        P = np.array([[(x, YM + 2.45, t), (sl, ys + 2.6, t), (sl + 2.4, ys + 2.6, t)], [(x, YM, t), (sl, YM, t), (sl + 2.4, YM, t)]]); P = P if f > 0 else P[:, ::-1]; g.patch(P, (0, 0, f), (10, 5), 'wtile', dens=12, uv=(P[..., 0] * f, -P[..., 1]), uvo=1)
    g.quad((sl, ys + 2.6, S1), (0, 0, S0 - S1), (x - sl, YM + 2.45 - ys - 2.6, 0), 'cream', dens=9); g.quad((sl, ys + 2.6, S1), (2.4, 0, 0), (0, 0, S0 - S1), 'cream', dens=9); g.quad((sl, ys, S0), (2.4, 0, 0), (0, 0, S1 - S0), 'stair', dens=14)
    for k in (2, 5): g.tf = np.eye(4); fixture_y = YM + 2.45 + (ys + .15 - YM) * k / 7; g.box((x + k * 1.0 - .6, fixture_y - .10, 6.9), (x + k * 1.0 + .6, fixture_y - .06, 7.1), 'paint', WHITE, dens=5) if False else None
    fixture(sl + 1.2, ys + 2.5, 7.0, tone=2); fixture(sl + 1.2, ys + 2.5, 6.0, tone=2); gx = sl + 2.3      # folding gate and the street beyond
    for i in range(23): t = S0 + .06 + i * (S1 - S0 - .12) / 22; g.box((gx - .015, ys, t - .011), (gx + .015, ys + 2.5, t + .011), 'paint', HEX('#20211f'), dens=5, skip='yY')
    for i in range(22):
        t = S0 + .06 + i * (S1 - S0 - .12) / 22; w = (S1 - S0 - .12) / 22
        for j in range(7): bar((gx, ys + .15 + j * .34, t + (0 if (i + j) % 2 else w)), (gx, ys + .15 + (j + 1) * .34, t + (w if (i + j) % 2 else 0)), .014, .005, 'paint', HEX('#20211f'), dens=3, up=(1, 0, 0))
    for o, w, h, yy, cc, e in ((5.6, .9, .5, 1.6, (1, .25, .15), 5), (6.7, 1.1, .8, 1.35, (.25, .5, 1), 4), (7.95, .4, 1.5, .8, (1, .8, .45), 5), (6.2, .35, .35, .6, (1, .95, .8), 6)): g.quad((gx + 3.6, ys + yy + h, o), (0, 0, w), (0, -h, 0), 'plastic', cc, emi=e, dens=3)
    g.quad((gx + 4, ys + 3, S0 - 2), (0, 0, 7), (0, -3.2, 0), 'concrete', tint=(.4, .45, .6), dens=2); g.quad((gx - .1, ys - .02, S0 - 2), (4.2, 0, 0), (0, 0, 7), 'concrete', dens=3)
    col['ramps'].append((x, sl, S0, S1, YM, ys, 'M')); col['floors'] += [(sl - .1, gx - .35, S0 + .3, S1 - .3, ys, 'M', []), (-ML + .3, ML - .3, 0, MW - .32, YM, 'M', [(h[0], h[1], h[2], h[3]) for h in mh]), (ML - .5, ML + .15, S0 + .3, S1 - .3, YM, 'M', [])]
    # fare line
    g.chunk = 'M:3'; TS = [1.95 + .86 * k for k in range(7)]
    for t in TS:
        g.box((FX - .62, YM, t - .13), (FX + .62, YM + .12, t + .13), 'rail', tint=(.6, .6, .6), dens=12, bev=.01, skip='y'); g.box((FX - .60, YM + .12, t - .12), (FX + .60, YM + .92, t + .12), 'body', tint=(1.15, 1.15, 1.15), dens=16, bev=.012, skip='y'); g.box((FX - .62, YM + .92, t - .135), (FX + .62, YM + 1.0, t + .135), 'rail', dens=14, bev=.02)
        g.box((FX - .10, YM + .72, t - .19), (FX + .12, YM + .9, t - .12), 'rail', dens=12, bev=.02, skip='Z'); g.quad((FX + .2, YM + 1.0015, t - .09), (.02, 0, 0), (0, 0, .18), 'plastic', HEX('#111111'), dens=8)
        g.box((FX + .28, YM + .93, t + .02), (FX + .50, YM + 1.18, t + .12), 'plastic', HEX('#0d0e11'), dens=16, bev=.012, skip='y'); col['block'].append((FX - .62, FX + .62, YM, YM + 1.05, t - .14, t + .14, 'M'))
    def fence(l, t0, t1, y, h=1.9):
        for yy in (.08, h * .52, h): g.box((l - .02, y + yy - .02, t0), (l + .02, y + yy + .02, t1), 'rail', dens=8, skip='zZ')
        for t in np.arange(t0 + .04, t1, .11): g.tube([(l, y + .08, t), (l, y + h, t)], .008, 5, 'rail', dens=5)
        for t in (t0, t1): g.box((l - .03, y, t - .03), (l + .03, y + h + .03, t + .03), 'rail', dens=10, skip='y')
    fence(FX, 7.42, 8.55, YM); fence(FX, 9.31, MW - .02, YM); g.box((FX - .03, YM + 1.0, 7.5), (FX + .06, YM + 1.10, 8.45), 'paint', RED, dens=12, bev=.01); col['block'] += [(FX - .05, FX + .05, YM, YM + 2, 7.2, MW, 'M')]
    # agent booth straddling the axis (half)
    b0, b1, bt = FX + 3.2, FX + 6.4, 1.45; g.box((b0, YM, 0), (b1, YM + 1.02, bt), 'body', skip='yYz', dens=15, bev=.01); g.box((b0 - .03, YM + 1.02, 0), (b1 + .03, YM + 1.08, bt + .03), 'rail', skip='z', dens=10, bev=.008); g.box((b0, YM + 2.15, 0), (b1, YM + 2.5, bt), 'paint', HEX('#17326b'), skip='yz', dens=12, bev=.01); g.box((b0 + .1, YM + 1.05, 0), (b1 - .1, YM + 1.08, bt - .1), 'plastic', HEX('#6b675c'), skip='yz', dens=8)
    for l, t in ((b0 + .03, bt - .03), (b1 - .03, bt - .03), ((b0 + b1) / 2, bt - .03)): g.box((l - .03, YM + 1.08, t - .03), (l + .03, YM + 2.15, t + .03), 'rail', skip='yY', dens=9)
    g.quad((b0 + .02, YM + 2.15, bt - .02), (b1 - b0 - .04, 0, 0), (0, 0, -bt), 'cream', dens=6) if False else None; g.box((b0 + 1.2, YM + 1.08, .3), (b0 + 1.7, YM + 1.45, .34), 'plastic', HEX('#1a1b1d'), dens=9, bev=.006); g.box((b0 + 2.3, YM + 1.08, .5), (b0 + 2.5, YM + 1.2, .75), 'plastic', HEX('#b8b3a2'), dens=8)
    g.quad((b0 + .5, YM + 2.14, .55), (2.2, 0, 0), (0, 0, -.35), 'plastic', (1, .97, .88), emi=7, dens=4); g.quad((b0, YM + 2.15, bt), (b1 - b0, 0, 0), (0, 0, -bt), 'cream', dens=5); col['block'].append((b0, b1, YM, YM + 2.5, 0, bt, 'M'))
    OV = [(27.2 + k * .95) for k in range(4)]                                      # vending machines on the east/west wall
    for l in OV: g.box((l - .40, YM, MW - .55), (l + .40, YM + 1.92, MW), 'body', skip='yZ', dens=16, bev=.015); g.box((l - .37, YM + 1.60, MW - .57), (l + .37, YM + 1.85, MW - .54), 'plastic', HEX('#101216'), skip='Z', dens=12); col['block'].append((l - .41, l + .41, YM, YM + 2, MW - .56, MW, 'M'))
    # ================================================================== LOWER MEZZANINE + 41 ST PASSAGES (z>=0 half)
    Xle = le; X0, X1, LW, LC = le, 3.5 * SUB, 8 * SUB, -1.95; FN, FRI, FRU = 27, 4.5 / 27, .3048; FL0 = 1.5 * SUB; FH1 = FL0 + 4.72; hf = (-2.05, 2.05, FL0, FH1); g.chunk = 'M:low'; PZ = 20 * SUB; PX = 2.1
    lwf = g.floor(X0, X1, 0, LW, YL, 'mezz', [hf], dens=17); g.quad((X0, LC, LW), (X1 - X0, 0, 0), (0, 0, -LW), 'cream', dens=10)
    for t in np.arange(SUB, LW, 2 * SUB): g.box((X0, LC - .22, t - .14), (X1, LC, t + .14), 'cream', skip='YxX', bev=.014, dens=9)
    def wl(o, r, h, **k): g.quad((o[0], o[1] + h, o[2]), r, (0, -h, 0), 'wtile', dens=15, **k)
    H = LC - YL; wl((X1, YL, 0), (0, 0, LW), H); wl((X0, YL, S0), (0, 0, -S0), H); wl((X0, YL, LW), (0, 0, S1 - LW), H); g.quad((X0, LC, S0), (0, 0, S1 - S0), (0, -.02, 0), 'wtile', dens=4); wl((X1, YL, LW), (PX - X1, 0, 0), H); wl((-PX, YL, LW), (X0 + PX, 0, 0), H); PH = 2.35; g.quad((PX, LC, LW), (-2 * PX, 0, 0), (0, YL + PH - LC, 0), 'wtile', dens=10)
    g.quad((-PX, YL, LW), (2 * PX, 0, 0), (0, 0, PZ - LW), 'mezz', dens=16); g.quad((-PX, YL + PH, PZ), (2 * PX, 0, 0), (0, 0, LW - PZ), 'cream', dens=9); wl((PX, YL, LW), (0, 0, PZ - LW), PH); wl((-PX, YL, PZ), (0, 0, LW - PZ), PH)
    old = g.tf.copy(); g.tf = np.array([[0, 0, 1, 0], [0, 1, 0, 0], [1, 0, 0, 0], [0, 0, 0, 1.]]); shutter(PZ, -PX, PX, YL, YL + PH - .15, -1); g.tf = old
    g.tf = np.array([[0, 0, 1, 0], [0, 1, 0, 0], [1, 0, 0, 0], [0, 0, 0, 1.]])
    for i in range(8):
        for t, o in ((-5.4, 0), (3.6, 1)): fixture((i + .5) * SUB, LC - .33, t, dead=(i, o) == (6, 1))
    for i in range(6): fixture(LW + (i * 2 + 1) * SUB, YL + PH - .13, 0, dead=i == 3, flick=1 if i == 4 else 0, tone=2 if i % 2 else 0)
    g.tf = old
    for s_ in (-1, 1): g.box((s_ * PX - (.0 if s_ < 0 else .02), YL, LW), (s_ * PX + (.02 if s_ < 0 else 0), YL + .15, PZ), 'mezz', tint=(.35, .33, .3), dens=8, skip='yzZ')
    parap = [(-2.05 - .14, -2.05), (2.05, 2.05 + .14)]
    for a, b in parap: g.box((a, YL, FL0), (b, YL + .98, FH1), 'wtile', dens=14, skip='yY'); g.box((a - .015, YL + .98, FL0 - .015), (b + .015, YL + 1.025, FH1 + .15), 'mezz', dens=10, bev=.008); g.tube([((a + b) / 2, YL + 1.14, FL0 + .1), ((a + b) / 2, YL + 1.14, FH1)], .021, 8, 'rail', dens=8, caps=True); col['block'].append((a, b, YL, YL + 1.2, FL0, FH1, 'M'))
    g.box((-2.19, YL, FH1), (2.19, YL + .98, FH1 + .14), 'wtile', dens=14, skip='yY'); g.box((-2.2, YL + .98, FH1 - .015), (2.2, YL + 1.025, FH1 + .155), 'mezz', dens=10, bev=.008); col['block'].append((-2.19, 2.19, YL, YL + 1.2, FH1, FH1 + .14, 'M'))
    for l in (X0, X1): pass
    for q in (-2.05, 2.05): (g.quad((q, YL, FH1 if q < 0 else FL0), (0, 0, (FH1 - FL0) * (-1 if q < 0 else 1)), (0, -.65, 0), 'wtile', dens=10))
    g.quad((2.05, YL, FH1), (-4.1, 0, 0), (0, -.65, 0), 'wtile', dens=10); col['floors'] += [(X0 - .02, X1 - .32, 0, LW - .32, YL, 'M', [hf]), (-PX + .32, PX - .32, LW - .4, PZ - .45, YL, 'M', [])]; col['block'] += [(X0 - .1, X0 + .02, YL, LC, -1, S0, 'M'), (X0 - .1, X0 + .02, YL, LC, S1, LW, 'M')]
    # ================================================================== FLUSHING QUARTER: local (l,y,t) -> world (t, y+YF, l)
    F = np.array([[0, 0, 1, 0], [0, 1, 0, YF], [1, 0, 0, 0], [0, 0, 0, 1.]]); g.page = 'F'; g.tf = F; HC = 3.85; fst = FL0
    g.dens = 14; NF = 53; LF = NF * SUB; chl = [(0, 15), (15, 30), (30, 45), (45, 53)]; fw = {}; ffl = []
    for c, (a, b) in enumerate(chl):
        l0, l1 = a * SUB, b * SUB; g.chunk = f'F:{c}'; g.tf = F; n = b - a; tbF.append((l0, l1, track(l0, l1, FTR, 1))); fw[c] = wall(l0, l1, FWALL, 'frieze', 'pTS', ytop=HC); L = l1 - l0
        g.quad((l0, .004, FEDGE - .6296), (L, 0, 0), (0, 0, .6096), 'tactile', dens=20); g.quad((l0, 0, FEDGE - .02), (L, 0, 0), (0, 0, .02), 'concrete', dens=4); g.quad((l0, 0, FEDGE), (L, 0, 0), (0, -.24, 0), 'concrete', tint=(1.5, 1.3, .8), dens=9); g.quad((l0, -.24, FEDGE), (L, 0, 0), (0, 0, -.4), 'concrete', dens=4); g.quad((l0, -.24, FEDGE - .4), (L, 0, 0), (0, -1.05, 0), 'concrete', dens=6)
        ffl += g.floor(l0, l1, 0, FEDGE - .6296, 0, 'floor', [], dens=22)
        arches(l0, l1, 0, FWALL, HC, (.6, .57, .52), dens=9, btint=HEX('#23382a') if False else SOOT, bd=.30, bw=.2) if c else [arches(l0, l1, 2.05, FWALL, HC, (.6, .57, .52), dens=9, bd=.30, bw=.2), arches(l0, 1 * SUB, 0, 2.05, HC, (.6, .57, .52), dens=8, bd=.30), arches(5 * SUB, l1, 0, 2.05, HC, (.6, .57, .52), dens=8, bd=.30)]
        g.box((l0, HC - .62, FC - .15), (l1, HC - .30, FC + .15), 'paint', GREEN, skip='xX', dens=12, bev=.01)
        for i in range(a, b):
            m = (i + .5) * SUB; fixture(m, 2.86, 3.05, dead=i % 23 == 13, flick=1 if i == 21 else 0); [g.box((m + q * .28 - .02, 2.94, 3.03), (m + q * .28 + .02, HC, 3.07), 'galv', skip='yY', dens=3) for q in (-1, 1)]; fixture(m, 2.70, FEDGE + .32, width=.13, dead=i % 29 == 6)
            if i % 2 == 0 and i > 8: fixture(m, 3.08, .55, tone=0); [g.box((m + q * .28 - .02, 3.16, .53), (m + q * .28 + .02, HC, .57), 'galv', skip='yY', dens=3) for q in (-1, 1)]
        t = FEDGE + .22; g.box((l0, 2.72, t - .02), (l1, 3.10, t + .02), 'paint', HEX('#c4c4bf'), skip='xX', dens=10); g.box((l0, 2.64, t - .022), (l1, 2.72, t + .022), 'paint', HEX('#28527e'), skip='xX', dens=8); g.box((l0, 3.08, t), (l1, 3.11, t + .24), 'paint', HEX('#8b8a84'), skip='xX', dens=5); [g.box(((i + .5) * SUB - .02, 3.1, t - .02), ((i + .5) * SUB + .02, HC, t + .02), 'galv', skip='yY', dens=3) for i in range(a, b)]
        for i in range(int(a / 3), math.ceil(b / 3)):
            l = i * BAY + BAY / 2
            if l < l1: hcol(l, FC, 0, HC - .62, .40, .38, GREEN, basey=i % 4 == 1, rivets=.15, dens=17); bar((l + .12, HC - 1.25, FC), (l + .75, HC - .55, FC), .09, .09, 'paint', GREEN, dens=8); bar((l - .12, HC - 1.25, FC), (l - .75, HC - .55, FC), .09, .09, 'paint', GREEN, dens=8); g.tf = np.eye(4); col['block'].append((FC - .21, FC + .21, YF, YF + 3, l - .2, l + .2, 'F')); g.tf = F
        pipes(l0, l1, [(3.42, 3.42 + k * .062, .021 if k % 3 else .028, 'galv', (1 - .06 * (k % 4),) * 3) for k in range(9)]); pipes(l0, l1, [(3.30, 1.55, .066, 'paint', RED), (3.38, 1.35, .028, 'galv', (1, .95, .88)), (3.38, 1.27, .022, 'galv', (.8, .8, .8))]) if c else None
    g.chunk = 'F:3'; g.quad((LF, HC, 0), (0, 0, FEDGE - .4), (0, -HC, 0), 'concrete', tint=(1.6, 1.55, 1.4), dens=10); railing([(LF - .06, FEDGE - .5), (LF - .06, FEDGE - .03)], 0, n=4); g.box((LF - .05, 0, 0), (LF, 2.05, .5), 'paint', HEX('#59615c'), dens=10)
    g.chunk = 'F:0'; e0 = FL0 + (FN - 1) * FRU; stairs(e0, 0, -1, FN, FRI, FRU, 0, FS, inner=[.045], rails='hi', dens=14, closeT=(0, 1)); cut = e0 - 1.0
    P = np.array([[(FL0, 4.5 - .45 - .55, FS + .02), (cut, .42, FS + .02)], [(FL0, 0, FS + .02), (cut, 0, FS + .02)]]); g.patch(P, (0, 0, 1), (e0 - FL0, 3.2), 'wtile', dens=14, uv=(P[..., 0], -P[..., 1]), uvo=1); g.quad((FL0, HC, 0), (0, 0, FS + .02), (0, -HC, 0), 'wtile', dens=13); g.box((FL0 - .05, 0, .35), (FL0, 2.1, 1.35), 'paint', GREEN, skip='X', dens=14, bev=.008)
    for l, t in ((21.6, .0), (48.1, .0)): old = g.tf.copy(); g.chunk = f'F:{1 if l < 46 else 2}'; a = bench(l + .3, 0.95, 1); a2 = bench(l - .16, .95, -1); g.tf = old; col['block'].append((0, 1.9, YF, YF + 1, l - .6, l + .75, 'F'))
    for l in (12.4, 35.3, 62.7): l = round((l - BAY / 2) / BAY) * BAY + BAY / 2 + .6; g.chunk = f'F:{min(3, int(l // (15 * SUB)))}'; can(l, FC); col['block'].append((FC - .3, FC + .3, YF, YF + 1.1, l - .3, l + .3, 'F'))
    g.tf = np.eye(4); col['ramps'].append((0, FS + .05, FL0, e0, YL, YF, 'Fz')); col['floors'].append((0, FEDGE - .02, 0, LF - .3, YF, 'F', [])); col['block'] += [(FS - .02, FS + .06, YF, YF + 2.6, FL0, e0 - .9, 'F'), (0, FS, YF, YF + 3, FL0 - .06, FL0 + .1, 'F')]
    # ================================================================== TUNNEL MODULES (22.86 m, instanced)
    g.page = 'T'; g.chunk = 'T7'; g.dens = 8; l0, l1 = 0, CH; g.tf = np.eye(4); track(l0, l1, TX, -1, detail=True); track(l0, l1, TL, 1, detail=True); wall(l0, l1, WALL, '', '', tile=False); g.quad((l0, -1.02, 0), (CH, 0, 0), (0, 0, .30), 'concrete'); g.quad((l0, -1.02, .30), (CH, 0, 0), (0, -.27, 0), 'concrete'); [hcol((i + .5) * SUB, 0, -1.02, 3.24, .22, .24, SOOT, base=False, dens=6) for i in range(15)]
    g.quad((l1, 3.5, 3.6), (-CH, 0, 0), (0, -4.8, 0), 'concrete', dens=8); g.quad((l0, 3.5, 10.4), (CH, 0, 0), (0, -4.8, 0), 'concrete', dens=8); arches(l0, l1, 0, 3.6, 3.42, (.5, .48, .45), dens=6); arches(l0, l1, 10.4, WALL, 3.42, (.5, .48, .45), dens=6)
    def bulb(l, y, t, n, c=(1, .82, .55), e=16.): g.box((l - .06, y - .06, t - (.05 if n < 0 else 0)), (l + .06, y + .06, t + (.05 if n > 0 else 0)), 'galv', dens=5); g.lathe([(.0, -.055), (.03, -.05), (.042, -.02), (.042, .02), (.03, .05), (0, .055)], (l, y - .11, t + n * .06), 10, 'plastic', c, emi=e, dens=4); g.lights.append((l, y - .11, t + n * .06, c, e * .3, 0, .1, g.tf.copy()))
    bulb(4.6, 1.9, 3.6, -1); bulb(16.1, 1.9, 3.6, -1); bulb(9.2, 1.9, 10.4, 1); bulb(20.5, 1.9, 10.4, 1); g.box((12.3, 1.2, WALL - .3), (12.5, 1.6, WALL - .19), 'paint', HEX('#23407a'), dens=8); g.lathe([(0, 0), (.04, .01), (.045, .08), (.02, .11), (0, .115)], (12.4, 1.62, WALL - .24), 10, 'plastic', (.15, .35, 1.), emi=10, dens=4); g.lights.append((12.4, 1.7, WALL - .3, (.15, .35, 1.), 3., 0, .1, np.eye(4)))
    g.chunk = 'TF'; g.tf = F; track(l0, l1, FTR, 1, detail=True); wall(l0, l1, FWALL, '', '', tile=False); arches(l0, l1, 3.9, FWALL, 3.42, (.5, .48, .45), dens=6); g.quad((l0, 3.5, 3.9), (CH, 0, 0), (0, -4.8, 0), 'concrete', dens=8); bulb(6.0, 1.9, 3.9, 1); bulb(17.5, 1.9, 3.9, 1); g.tf = np.eye(4)
    return g, col, dict(tb7=tb7, tbF=tbF, mzf=mzf, lwf=lwf, le=le, shutter=shutter, fl7=fl7, ffl=ffl, cwalls=cwalls, fw=fw, mh=mh, OV=OV, TS=TS, FX=FX, MW=MW, MC=MC, ML=ML, DN=(DN0, h1), X0=X0, X1=X1, LW=LW, PZ=PZ, PX=PX, LC=LC, b=(b0, b1, bt), LF=LF, UP=UP, rng=rng, F=F, sl=sl, ys=ys, bar=bar, railing=railing, F0=F, FL0=FL0, FH1=FH1, e0=e0, CH=CH)
def check(g):
    from collections import Counter; bad = Counter()
    for p in g.parts:
        t = p['idx'].reshape(-1, 3); P = p['P']; n = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]]); l = np.linalg.norm(n, axis=1); k = l > 1e-10
        if k.any() and (np.einsum('ij,ij->i', n[k] / l[k, None], p['N'][t[k, 0]]) < -.2).mean() > .3: bad[(p['chunk'], p['mat'])] += 1
    return bad
if __name__ == '__main__':
    import time; t = time.time(); g, col, info = build(sys.argv[1]); print('parts', len(g.parts), 'patches', len(g.patches), 'verts', sum(len(p['P']) for p in g.parts), 'tris', sum(len(p['idx']) for p in g.parts) // 3, 'lights', len(g.lights), round(time.time() - t, 1), 's')
    from collections import Counter; c = Counter()
    for p in g.parts: c[p['chunk']] += len(p['P'])
    print(c); print('reversed', check(g))
