"""Packs the lightmapped rectangles into one page (skyline packer) and paints the page of grime that goes with it."""
import math, numpy as np
S_ = 4096
def layout(S, pad=8):
    for k in np.arange(1.12, .5, -.02):
        R = []
        for i, c in enumerate(S.charts): w, h = c.w * c.ppm * k, c.h * c.ppm * k; R.append((i, w, h))
        sky, ok, pos = [(0, 0, S_)], True, {}
        for i, w, h in sorted(R, key=lambda r: -max(r[1], r[2])):
            best = None
            for rot in (0, 1):
                W, H = (math.ceil(a / 4) * 4 + pad for a in ((h, w) if rot else (w, h)))
                for j, (x, y, l) in enumerate(sky):
                    if x + W > S_: continue
                    yy, q, rem = y, j, W
                    while rem > 0: yy = max(yy, sky[q][1]); rem -= sky[q][2]; q += 1
                    if yy + H <= S_ and (best is None or (yy + H, x) < best[0]): best = ((yy + H, x), x, yy, W, H, rot)
            if best is None: ok = False; break
            _, x, y, W, H, rot = best; pos[i] = (x + pad // 2, y + pad // 2, rot); out = []
            for (a, b, l) in sky:
                if a + l <= x or a >= x + W: out.append((a, b, l)); continue
                if a < x: out.append((a, b, x - a))
                if a + l > x + W: out.append((x + W, b, a + l - x - W))
            out.append((x, y + H, W)); out.sort(); sky = []
            for a, b, l in out:
                if sky and sky[-1][1] == b: sky[-1] = (sky[-1][0], b, sky[-1][2] + l)
                else: sky.append((a, b, l))
        if ok: break
    for i, c in enumerate(S.charts): c.x, c.y, c.rot = pos[i]; c.ppm = c.ppm * k; c.id = i
    print("atlas scale", round(float(k), 2))
def uv(c, a, b):   # page coordinates in [0, 1], y down
    px, py = (b, a) if c.rot else (a, b); return (c.x + np.asarray(px) * c.ppm) / S_, (c.y + np.asarray(py) * c.ppm) / S_
def vnoise(p, seed, oct=4, gain=.5):
    """value noise in 3-D world space so that grime runs across chart borders"""
    r = np.random.default_rng(seed); T = r.random((32, 32, 32), np.float32); o = np.zeros(p.shape[:-1], np.float32); a, t = 1., 0.
    for _ in range(oct):
        i = np.floor(p).astype(np.int32); f = (p - i).astype(np.float32); f = f * f * (3 - 2 * f); i &= 31; j = (i + 1) & 31; g = lambda x, y, z: T[x[..., 0], y[..., 1], z[..., 2]]
        c00, c10, c01, c11 = (g(A, B, C) * (1 - f[..., 0]) + g(D, B, C) * f[..., 0] for A, D, B, C in ((i, j, i, i), (i, j, j, i), (i, j, i, j), (i, j, j, j))); o += a * ((c00 * (1 - f[..., 1]) + c10 * f[..., 1]) * (1 - f[..., 2]) + (c01 * (1 - f[..., 1]) + c11 * f[..., 1]) * f[..., 2]); t += a; a *= gain; p = p * 2.03 + 7.1
    return o / t
def control(S, sub=2):
    """RGBA page: dirt, damp stain, standing wet, worn-through coat. Painted at 1/sub size."""
    import plan as P
    N = S_ // sub; out = np.zeros((N, N, 4), np.float32); out[..., 3] = .3; ss = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1)); B = np.array([[*b[:4], 9 if b[4] == "stair" else b[4], b[5]] for b in S.boxes if b[4] != "stair"], float); hx, hy = (P.HOLE[0] + P.HOLE[2] * 0 + P.HOLE[1]) / 2, (P.HOLE[2] + P.HOLE[3]) / 2; W = []
    for ws in P.WIN.values(): W += ws
    for c in S.charts:
        w, h = int(c.w * c.ppm / sub) + 1, int(c.h * c.ppm / sub) + 1; a, b = np.meshgrid((np.arange(w) + .5) * sub / c.ppm, (np.arange(h) + .5) * sub / c.ppm); X = (c.o + a[..., None] * c.u + b[..., None] * c.v).astype(np.float32); x, y, z = X[..., 0], X[..., 1], X[..., 2]; n1, n2, n3 = vnoise(X * .9, 1), vnoise(X * 3.1, 2), vnoise(X * 9., 3, 3); e = np.minimum(np.minimum(a, c.w - a), np.minimum(b, c.h - b)); zone = c.zone
        if c.kind == "wall":
            z0 = P.ZONES[zone][4]; H = z - z0; st = np.zeros_like(x); run = vnoise(np.stack([x * 5., y * 5., z * .22], -1), 5, 4); leak = vnoise(np.stack([x * .55, y * .55, z * 0 + 3.], -1), 6, 2); top = c.h - b
            st = ss(.50, .72, leak) * (.35 + .9 * run) * np.exp(-top / 2.6); st += ss(.52, .7, run) * np.exp(-top / .9) * .7 + ss(.55, .72, n1) * np.exp(-H / .45) * .7
            for hl in c.holes:    # water runs off the sills
                m = (a > hl[0] - .05) & (a < hl[2] + .05) & (b < hl[1]); st += m * ss(.46, .66, run) * np.exp(-(hl[1] - b) / .9) * .9
            d = .20 + .30 * np.exp(-H / .22) + .22 * np.exp(-e / .16) + .34 * (n1 - .5) + .22 * np.exp(-((H - 1.05) / .35) ** 2) * (zone in ("corr", "brk")); we = .10 + .55 * ss(.50, .70, n1) + .45 * np.clip(st, 0, 1) * n2 * 1.6 + .30 * np.exp(-H / .30) + .1 * (n2 - .5)
            we *= .30 + .95 * ss(.44, .62, vnoise(X * .34 + 2.5, 77, 2)); we -= .10 * ss(.5, .7, n3)
            if zone == "yard": d += .12; we = we * .5; st = st * 1.2
            wet = np.zeros_like(x)
        elif c.kind == "floor":
            q = np.full(x.shape, 9., np.float32)
            for bx in B:
                if bx[5] > (P.ZONES[zone][4] + .4) or bx[4] < P.ZONES[zone][4] + .1: continue
                if bx[2] < x.min() - 1 or bx[0] > x.max() + 1 or bx[3] < y.min() - 1 or bx[1] > y.max() + 1: continue
                q = np.minimum(q, np.hypot(np.maximum(np.maximum(bx[0] - x, x - bx[2]), 0), np.maximum(np.maximum(bx[1] - y, y - bx[3]), 0)))
            d = .30 + .42 * np.exp(-q / .16) + .20 * np.exp(-e / .3) + .55 * (n1 - .5) + .18 * (n2 - .5); st = ss(.52, .70, vnoise(X * .7, 9)) * .8; we = .12 + .75 * ss(.48, .72, vnoise(X * .55 + 9, 12)) + .25 * (n2 - .5); wet = np.zeros_like(x)
            if zone == "hall":
                r = np.hypot((x - 10.0) * .8, y + 13.1); wet = ss(.0, .16, 1.12 - r * .42 + (vnoise(X * 1.2, 14) - .5) * 1.7 - .30); wet = np.maximum(wet, ss(.62, .68, vnoise(X * .62 + 3, 21)) * ss(4.2, 1.2, np.hypot(x - 10.2, y + 10.4))); px = np.maximum(np.maximum(P.PIT[0] - x, x - P.PIT[2]), np.maximum(P.PIT[1] - y, y - P.PIT[3])); wet = np.maximum(wet, ss(.1, .3, .75 - px * .9 + (n1 - .5) * 1.4 - .35)); st += ss(4, 1, r) * .6; aisle = np.exp(-((x - 10.) / .8) ** 2) * (y > -12) + np.exp(-((y + 7.) / .8) ** 2) * (x > 9); d -= .16 * np.clip(aisle, 0, 1); wet = np.maximum(wet, ss(.56, .62, vnoise(X * .9 + 5, 33)) * ss(2.2, .4, -14.9 - y + 0 * x + 1.4 * 0 + np.hypot(x - 17.5, (y + 14.5) * .8)))
            if zone == "yard": wet = ss(.585, .63, vnoise(X * .42 + 11, 41, 3)); d -= .1; we = ss(.45, .7, n1)
            if zone == "corr": wet = ss(.585, .63, vnoise(X * .9 + 2, 52, 3)) * ss(3.4, 1.0, np.abs(x - 3.4)); d -= .14 * np.exp(-((y + 1.25) / .35) ** 2)
            if zone in ("brk", "off"): d -= .06
            if zone == "ele": st += ss(.45, .7, n1) * .5
        else:
            leak = ss(.52, .68, vnoise(X * .45, 61, 3)); ring = np.exp(-((vnoise(X * .45, 61, 3) - .56) / .012) ** 2); st = leak * .75 + ring * .6; d = .30 + .5 * (n1 - .5) + .2 * np.exp(-e / .3); we = .06 + .5 * leak * n2 * 1.8 + .3 * ss(.5, .7, n1) * ss(.45, .6, vnoise(X * .34 + 7.5, 78, 2)); wet = 0 * x
            if c.kind == "roof": st = ss(.45, .7, vnoise(np.stack([x * 2.2, y * .3, z * .3], -1), 63)) * .8; d = .42 + .5 * (n1 - .5); hq = np.maximum(np.maximum(P.HOLE[0] - x, x - P.HOLE[1]), np.maximum(P.HOLE[2] - y, y - P.HOLE[3])); st += np.exp(-np.maximum(hq, 0) / .5) * .6
        t = np.stack([d, st, wet + 0 * x, we], -1).clip(0, 1)
        if c.rot: t = t.transpose(1, 0, 2)
        X0, Y0 = int(c.x / sub), int(c.y / sub); t = np.pad(t, ((2, 3), (2, 3), (0, 0)), "edge"); X0 -= 2; Y0 -= 2; q = out[max(0, Y0):Y0 + t.shape[0], max(0, X0):X0 + t.shape[1]]; q[:] = t[max(0, -Y0):, max(0, -X0):][:q.shape[0], :q.shape[1]]
    return out
