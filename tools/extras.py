"""The found objects: a clogged pan, a lost phone, a marker, a smoke. Things you hold are modelled around their grip."""
import numpy as np, math, bpy, os
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from meshlib import *
import hands as HD, litter as LT
Z = np.array([0, 0, 1.]); Bv = lambda m: BVHTree.FromPolygons(m.v.tolist(), m.f.tolist())
def rr(p, w, h, r): q = np.abs(p[..., :2]) - np.array([w / 2 - r, h / 2 - r]); return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def fbm(p, f, seed, o=4):
    r = np.random.default_rng(seed); s = 0
    for i in range(o): k = r.normal(0, 1, 3) * f * 1.9 ** i; s = s + np.sin(p @ k + r.uniform(0, 6)) * np.sin(p @ np.roll(k, 1) * .83 + r.uniform(0, 6)) / 1.7 ** i
    return s * .5
def poly_rr(w, h, r, n=10): return np.array([(sx * (w/2 - r) + r * math.cos(a), sy * (h/2 - r) + r * math.sin(a)) for sx, sy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for a in np.radians(np.linspace(a0, a0 + 90, n))])
# ---------------------------------------------------------------- phone: 147.6 x 71.6 x 7.8 mm in a soft pink case, screen up (+z), long axis y
def phone():
    W, H, T = .0716, .1476, .0078; ms = []; cw, ch = .0334, .0344; cx, cy = -W/2 + .0040 + cw/2, H/2 - .0040 - ch/2        # camera island seen from the back is top-left: mirrored in x because we look from above
    cx = -cx
    def case(p):
        z = p[..., 2]; o = rr(p, W + .0032, H + .0032, .0128); o = smax(o, np.abs(z - .0004) - (T/2 + .0014), .0024); i = rr(p, W, H, .0112); i = smax(i, -(T/2) - z, .0014); d = smax(o, -i, .0006); q = p[..., :2] - np.array([cx, cy]); c = np.concatenate([q, p[..., 2:]], -1); hole = smax(rr(c, cw + .003, ch + .003, .0100), z + T/2 - .001, .0004); d = smax(d, -hole, .0008); lip = smax(np.abs(rr(c, cw + .0045, ch + .0045, .0108)) - .0009, np.abs(z + T/2 + .0014) - .0011, .0008); d = smin(d, lip, .0008)
        for y0, l, s in ((.0300, .010, -1), (.0135, .010, -1), (.0480, .0055, -1), (.0225, .016, 1)): d = smin(d, sd_box(p, (s * (W/2 + .0016), y0, 0), (.0008, l / 2, .0015), .0007), .0006)
        for x0, l in ((0, .0062), (-.0165, .0056), (.0165, .0056)): d = smax(d, -sd_box(p, (x0, -H/2, 0), (l, .004, .0024), .0022), .0005)
        return d
    c = mesh_sdf(case, (-.041, -.079, -.0075), (.041, .079, .0075), .00062, "phone_pink", 15000); c.mask[:, 0] = np.clip(.10 + .55 * np.exp(-((c.v[:, 2] + T/2) / .0016) ** 2) * (np.abs(c.v[:, 0]) > .034), 0, 1); c.mask[:, 3] = .22; ms.append(c)
    b = mesh_sdf(lambda p: smax(rr(p, W - .0004, H - .0004, .0110), np.abs(p[..., 2]) - (T/2 - .0002), .0011), (-.037, -.075, -.0045), (.037, .075, .0045), .0009, "stainless", 5000); b.rnd[:] = .5; ms.append(b)
    pg = poly_rr(W - .0022, H - .0022, .0100, 14); g = plate(pg, .0004, "screen").xf(None, (0, 0, T/2 - .0002)); g.uv[:] = np.c_[(g.v[:, 0] / (W - .0022) + .5) * .4609, .5 + g.v[:, 1] / (H - .0022)]; g.uv[:] = np.clip(g.uv, 0, 1); g.rnd[:] = 0; ms.append(g)
    ip = poly_rr(cw, ch, .0092, 12); isl = plate(ip, .0013, "phone_pink").xf(rot((0, 1, 0), math.pi), (cx, cy, -T/2 + .0002)); isl.mask[:, 0] = .15; ms.append(isl)
    for sx, sy in ((1, 1), (-1, -1)):
        o = np.array([cx + sx * .0075, cy + sy * .0078, -T/2 - .0011]); R = rot((0, 1, 0), math.pi); ms.append(lathe([(.0078, 0), (.0078, .0014), (.0072, .0018), (.0064, .0016), (.0062, .0010)], 40, "stainless").xf(R, o)); ms.append(lathe([(.0064, .0010), (.0040, .0013), (0, .0014)], 36, "glass_green").xf(R, o)); ms.append(lathe([(.0030, .00142), (.0022, .00150), (0, .0016)], 24, "glass_green").xf(R, o))
    o = np.array([cx - .0082, cy + .0082, -T/2 - .0011]); ms.append(lathe([(.0030, 0), (.0029, .0003), (0, .0004)], 20, "plastic_white").xf(rot((0, 1, 0), math.pi), o)); ms.append(box(.0092, .0012, .003, .0005, "rubber", 1, (0, -H/2 + .0002, 0)))
    return join(ms)
# ---------------------------------------------------------------- marker: tip at the origin, barrel along +z
def marker():
    nib = lathe([(.0005, 0), (.0016, .0010), (.0021, .0032), (.0022, .0060)], 18, "marker_ink"); m = [nib, lathe([(.0022, .0056), (.0034, .0060), (.0044, .0075), (.0050, .0140), (.0056, .0170), (.0076, .0195), (.0080, .0225)], 34, "plastic_black", rnd=.5)]; bar = lathe([(.0080, .0225), (.0083, .0232), (.0083, .1190), (.0083, .1240), (.0079, .1262), (.0062, .1275), (0, .1280)], 40, "screen", rnd=(1, 0, 0)); bar.uv[:] = np.c_[.4688 + .5273 * np.clip((bar.v[:, 2] - .0232) / .0958, 0, 1), .255 + .24 * bar.uv[:, 0]]; end = bar.v[:, 2] > .1192; bar.mat[end] = MAT["plastic_black"]; m.append(bar); r = join(m); r.mask[:, 0] = .12; r.mask[:, 3] = .25; return r
def cap():
    c = lathe([(.0086, 0), (.0090, .0006), (.0088, .040), (.0080, .0435), (.0062, .0448), (0, .0452)], 36, "plastic_black", rnd=.5); i = lathe([(0, .036), (.0070, .035), (.0072, .001), (.0086, 0)], 30, "plastic_black"); clip = box(.0030, .0016, .034, .0007, "plastic_black", 2, (0, .0108, .024)); j = box(.0030, .004, .003, .0007, "plastic_black", 1, (0, .0095, .040)); r = join([c, i, clip, j]); r.mask[:, 0] = .15; return r
# ---------------------------------------------------------------- cigarette along +x (filter end at 0)
def cig():
    n = 26; f = lathe([(0, .0005), (.0034, .0003), (.00385, 0), (.00392, .0004), (.00392, .0255), (.00394, .0268)], n, "cig_filter", sharp=(2,)); f.mat[f.v[:, 0]**2 + f.v[:, 1]**2 < .0036**2] = MAT["cig_paper"]; X = basis((0, 1, 0), (0, 0, 1), (1, 0, 0)); p = np.linspace(0, 1, 26); pp = lathe(np.c_[.0039 + .00004 * np.sin(p * 40), p * .057], n, "cig_paper"); a = np.linspace(0, 1, 16)
    def ash(q): d = sd_cap(q, (-.001, 0, 0), (.0085, 0, 0), .0033) + .0007 * fbm(q, 900, 5) + .0004 * fbm(q, 2300, 6); return smax(d, -.0016 - q[..., 0], .0004)
    e = mesh_sdf(ash, (-.003, -.0046, -.0046), (.0135, .0046, .0046), .00034, "ember", 5200); e.uv[:, 0] = np.clip((e.v[:, 0] + .0016) / .0134, 0, 1); return f.xf(X), pp.xf(X), e
def fly():
    b = [mesh_sdf(lambda p: smin(smin(sd_ell(p, (0, 0, 0), (.0011, .0014, .0010)), sd_ell(p, (0, -.0023, -.0001), (.0012, .0019, .0010)), .0002), sd_ell(p, (0, .0018, 0), (.0010, .0007, .0008)), .0001), (-.002, -.005, -.002), (.002, .003, .002), .0002, "fly", 700)]
    for s in (-1, 1):
        for y0, y1 in ((.0006, .0020), (0, -.0001), (-.0006, -.0026)): b.append(tube([(s*.0007, y0, -.0005), (s*.0019, (y0+y1)/2, .0001), (s*.0025, y1, -.0017)], .00010, 4, "fly", cap=False))
        t = np.linspace(0, TAU, 14, endpoint=False); w = np.c_[.0012 * np.sin(t), -.0022 + .0023 * np.cos(t)]; w = w @ np.array([[math.cos(.35*s), -math.sin(.35*s)], [math.sin(.35*s), math.cos(.35*s)]]); b.append(plate(w, .00004, "pet").xf(None, (s * .0009, .0002, .0010)))
    return join(b).xf(None, (0, 0, 0), 1.25)
# ---------------------------------------------------------------- hands
def held(glb, lighter, rng):
    H = HD.load(glb); sl = HD.sleeve(np.random.default_rng(3)); out = {}
    def bring(m, o, B): return m.xf(B.T, -B.T @ o)     # express a hand mesh in the frame of the thing it holds (origin o, axes = columns of B)
    ti = lambda T, n: HD.ftip(H, T, n)
    # writing: tripod grip. pen frame: tip at 0, barrel +z
    b = [(.80, .72, .28, .04), (.98, .95, .40, .02), (1.18, 1.25, .5, 0), (1.25, 1.3, .55, -.03)]; T = HD.joints(H, b, [0, 0, 0, .3, .3]); it, mt = ti(T, "index-finger"), ti(T, "middle-finger"); goal = it + np.array([-.007, .017, .004]); th = HD.thumb_to(H, b, goal, nrm(it - goal)); h, I = HD.pose(H, b, th); tt = I["tips"]["thumb"]; g = (it * .42 + mt * .22 + tt * .36) + np.array([-.004, 0, -.003]); web = HD.at(H, I["T"], "index-finger-phalanx-proximal", H["J"]["index-finger-phalanx-proximal"]) * .72 + HD.at(H, I["T"], "thumb-phalanx-proximal", H["J"]["thumb-phalanx-proximal"]) * .28 + np.array([.004, .010, 0]); z = nrm(web - g); x = nrm(np.cross([0, 0, 1.], z)); B = basis(x, np.cross(z, x), z); out["hand_pen"] = bring(join([h, sl]), g - z * .036, B)
    # smoking: between straight index and middle finger. frame: filter end 0, cigarette +x
    b = [(.42, .30, .12, .07), (.52, .36, .14, -.05), (.95, .95, .4, 0), (1.10, 1.1, .5, -.02)]; T = HD.joints(H, b, [0, 0, 0, .3, .3]); m_ = lambda T, n: HD.at(H, T, n + "-phalanx-distal", H["J"][n + "-phalanx-distal"]); th = HD.thumb_to(H, b, ti(T, "ring-finger") + np.array([-.012, .030, .012])); h, I = HD.pose(H, b, th); p = (m_(I["T"], "index-finger") + m_(I["T"], "middle-finger")) / 2; d = I["fr"]["index-finger"][1] + I["fr"]["middle-finger"][1]; nrm_ = nrm(I["fr"]["index-finger"][0] + I["fr"]["middle-finger"][0]); x = nrm(nrm_ * 1. + np.array([0, .10, 0])); y = nrm(np.cross(x, nrm(d))); B = basis(x, y, np.cross(x, y)); out["hand_cig"] = bring(join([h, sl]), p - x * .021 , B)
    # lighter in the fist, thumb on the wheel. frame: lighter model space (z up, x across)
    b = [(.62, 1.05, .45, .02), (.68, 1.10, .5, 0), (.78, 1.12, .5, 0), (.90, 1.10, .5, 0)]; T = HD.joints(H, b, [0, 0, 0, .3, .3]); pr = np.mean([HD.at(H, T, n + "-phalanx-intermediate", H["J"][n + "-phalanx-intermediate"]) for n in HD.F[:3]], 0); tp = np.mean([ti(T, n) for n in HD.F[:3]], 0); c = pr * .45 + tp * .55 + np.array([-.002, .006, 0]); up = np.array([0, 1., 0]); xa = nrm(np.array([-.1, 0, 1.])); ya = nrm(np.cross(up, xa)); B = basis(xa, ya, up); th = HD.thumb_to(H, b, c + B @ np.array([.014, .000, .034]), -up); h, I = HD.pose(H, b, th); out["hand_light"] = bring(join([h, sl]), c, B)
    # phone lying across the palm, thumb along its left edge
    b = [(.30, .42, .30, .03), (.32, .46, .34, 0), (.38, .50, .36, 0), (.46, .52, .36, 0)]; T = HD.joints(H, b, [0, 0, 0, .3, .3]); c = np.array([-.030, -.010, -.040]); n_ = nrm(np.array([-1., .02, -.16])); lng = nrm(np.array([-.13, .42, -.9]) - n_ * (np.array([-.13, .42, -.9]) @ n_)); B = basis(np.cross(lng, n_), lng, n_); th = HD.thumb_to(H, b, c + B @ np.array([-.036, .012, .009]), None); h, I = HD.pose(H, b, th); out["hand_phone"] = bring(join([h, sl]), c, B)
    return out
# ---------------------------------------------------------------- the pan nobody dares to flush. pan-local frame: x sideways, +y away from the wall, z up
def clog(pan, lib, plunger, rng):
    rim = .400; ctr = np.array([0, .452]); hw, fr, bk = .131, .180, .146; S = []
    ins = lambda x, y: np.sqrt((x / hw) ** 2 + ((y - .45) / np.where(y > .45, fr, bk)) ** 2)
    def log(p0, a, L_, r, k, z0, seed):
        q = np.random.default_rng(seed); n = 9; t = np.linspace(0, 1, n); th = a + np.cumsum(q.normal(0, .26, n)) + k * t; P = np.c_[np.cumsum(np.cos(th)), np.cumsum(np.sin(th))] * L_ / n; P = P - P.mean(0) + p0; rad = r * (np.minimum(1, .45 + 2.6 * np.minimum(t, 1 - t)) + q.normal(0, .05, n)); return np.c_[P, np.zeros(n)], rad, z0
    q0 = np.random.default_rng(8); logs = [log((x, y), a, l, r, k, z, i) for i, (x, y, a, l, r, k, z) in enumerate([(-.062, .385, .7, .19, .0225, .9, .398), (.058, .455, 1.8, .20, .0215, -.9, .402), (-.015, .555, -.2, .18, .0235, 1.0, .402), (.040, .355, 2.8, .15, .0185, 1.2, .398), (-.072, .490, 1.4, .17, .0205, -1.1, .402), (-.005, .455, .9, .19, .0225, 2.6, .436), (.040, .520, 2.4, .15, .0185, -1.6, .436), (-.045, .440, -.7, .14, .0190, 1.4, .440), (.030, .405, .3, .14, .0170, -2.0, .438), (.004, .470, 1.2, .13, .0180, 3.4, .470), (.010, .440, 2.6, .075, .0140, 2.0, .494), (.088, .390, 1.2, .09, .0145, .4, .398), (-.02, .332, .1, .11, .0150, .5, .396), (-.095, .555, 2.1, .09, .0150, .7, .400), (.075, .575, 2.5, .10, .0150, .5, .400)])]
    def segs(p, P, r, z0):
        d = np.full(p.shape[:-1], 9.); z = z0 + .004 * np.sin(np.arange(len(P)) * 1.3); Q = np.c_[P[:, :2], z]
        for i in range(len(P) - 1):
            pa, ba = p - Q[i], Q[i+1] - Q[i]; h = np.clip((pa @ ba) / (ba @ ba), 0, 1); d = smin(d, np.linalg.norm(pa - h[..., None] * ba, axis=-1) - (r[i] + (r[i+1] - r[i]) * h), .004)
        return d
    def heap(p):
        n1, n2 = fbm(p, 60, 11), fbm(p, 210, 12); x, y, z = p[..., 0], p[..., 1], p[..., 2]; g = np.exp(-((x / .078) ** 2 + ((y - .45) / .10) ** 2)); d = (z - (.374 + .064 * g + .010 * n1)) * .8
        for P, r, z0 in logs:
            cr = .0011 * np.sin((p @ np.array([1., .4, .3])) * 420 + n1 * 5) * np.maximum(0, n2 + .2)      # shallow transverse cracking
            d = smin(d, segs(p, P, r, z0) + .0016 * n2 + .0022 * n1 + cr, .0035)
        d = d + .0007 * fbm(p, 520, 13, 3); return smax(d, (ins(x, y) - .995) * .12, .004)
    m = mesh_sdf(heap, (-.137, .295, .350), (.137, .64, .520), .0025, "poop", 46000); m.f = m.f[~(m.v[m.f][:, :, 2] < .3535).all(1)]; w = fbm(m.v, 55, 21); m.mask[:, 3] = np.clip(w * .9 - .05, 0, .8); m.mask[:, 2] = np.clip(.30 + .8 * fbm(m.v, 70, 22) + (.392 - m.v[:, 2]) * 22, 0, 1) * .8; S.append(m)
    # brown water standing level with the seat rest, already over the lip
    t = np.linspace(0, TAU, 72, endpoint=False); R = [(1.075, .3990), (1.05, .4012), (1.0, .4006), (.9, .3995), (.5, .3985), (0, .3985)]; V = np.vstack([np.c_[np.cos(t) * hw * k, .45 + np.sin(t) * np.where(np.sin(t) > 0, fr, bk) * k, np.full(72, z)] for k, z in R]); w_ = M(V, grid(72, len(R), wrap_u=True), None, "sludge"); w_.f = w_.f if w_.n[:, 2].mean() > 0 else w_.f[:, ::-1]; w_.n = w_.n if w_.n[:, 2].mean() > 0 else -w_.n; w_.v[:, 2] -= .0085; S.append(w_)
    bv = Bv(pan); top = Bv(m)
    # runs down the outside, dried at the edges and still wet in the middle
    for i in range(34):
        a = rng.uniform(-.35, math.pi + .35); sa, ca = math.sin(a), math.cos(a); x0, y0 = ca * .19, .45 + sa * (.245 if sa > 0 else .16); L_ = rng.uniform(.05, .36) if rng.random() < .7 else .39; P, N = [], []; dr = np.array([-ca, -sa, 0.])
        for k in np.arange(1.0, 1.75, .05):    # across the flat of the rim first
            h = bv.ray_cast(Vector((ca * hw * k, .45 + sa * (fr if sa > 0 else bk) * k, .5)), Vector((0, 0, -1)), .13)
            if h[0] is not None and h[0][2] > .385: P.append(np.array(h[0])); N.append(np.array(h[1]))
        for z in np.arange(.390, .392 - L_, -.006):
            o = np.array([x0, y0, z]) - dr * .12 + np.array([-dr[1], dr[0], 0]) * (.003 * math.sin(z * 60 + i)); h = bv.ray_cast(Vector(o), Vector(dr), .4)
            if h[0] is None: break
            P.append(np.array(h[0])); N.append(np.array(h[1]))
        if len(P) < 6: continue
        P, N = np.array(P), np.array(N); wd = rng.uniform(.003, .0115) * (1 + .35 * np.sin(np.arange(len(P)) * .6 + i)); wd[-3:] *= [1.15, 1.35, .9]; Tn = nrm(np.gradient(P, axis=0)); Sd = nrm(np.cross(N, Tn)); u = np.linspace(-1, 1, 7); V = P[:, None] + Sd[:, None] * (u[None] * wd[:, None])[..., None] + N[:, None] * (np.maximum(0, 1 - u ** 2)[None] * np.minimum(wd[:, None], .006) * .34 - .0002)[..., None]; q = M(V.reshape(-1, 3), grid(7, len(P)), None, "sludge" if rng.random() < .6 else "poop"); fl = (q.n * np.repeat(N, 7, 0)).sum(1).mean() < 0
        if fl: q.f = q.f[:, ::-1]; q.n = -q.n
        q.mask[:, 3] = .25; q.mask[:, 2] = .5; S.append(q)
    # spatter: on the lip, the shelf, the cistern side, everywhere it should not be
    blob = lambda r: lathe([(0, r * .42), (r * .5, r * .38), (r * .85, r * .22), (r, 0)][::-1], 9, "poop")
    for i in range(150):
        a = rng.uniform(0, TAU); k = rng.normal(1.28, .14); x, y = math.cos(a) * hw * k, .45 + math.sin(a) * (fr if math.sin(a) > 0 else bk) * k; h = bv.ray_cast(Vector((x, y, .6)), Vector((0, 0, -1)), .4)
        if h[0] is None: continue
        n = np.array(h[1]); e = nrm(np.cross(n, [.3, .9, .1])); r = min(.0125, .0012 + rng.exponential(.0022)); q = blob(r).xf(basis(e, np.cross(n, e), n) @ rot(Z, rng.uniform(0, 6)), np.array(h[0]), (1, rng.uniform(.5, 1), .8)); q.mask[:] = (0, 0, rng.uniform(0, .8), rng.uniform(0, .5)); S.append(q)
    # paper: wads trodden into the heap, soaked through, brown where it wicked up
    def soak(q, amt=1.):
        n = fbm(q.v, 45, int(rng.integers(99))); n2 = fbm(q.v, 130, int(rng.integers(99))); low = np.exp(-np.maximum(0, q.v[:, 2] - .41) / .03); q.mat[q.mat == MAT["paper"]] = MAT["soiled"]; q.mask[:, 1] = np.clip((.30 + .8 * n) * amt + .6 * low, 0, 1); q.mask[:, 0] = .15; q.mask[:, 3] = np.clip((n2 * 1.6 + n * .8 + .10) * amt + .95 * low, 0, 1); q.mask[:, 2] = np.clip(low * .7 + n * .3, 0, .6); return q
    for x, y, dz, k, i in ((-.075, .36, .006, .95, 0), (.072, .54, .004, 1.0, 1), (-.02, .60, .006, .9, 2), (.085, .43, .002, .8, 3), (-.092, .47, .002, .8, 4), (.02, .39, .022, .85, 5), (-.045, .545, .026, .8, 6), (.050, .345, .0, .75, 7)):
        q = lib[i % len(lib)].copy(); q.v -= q.v.mean(0); q = q.xf(euler(*rng.uniform(0, 6, 3)), (0, 0, 0), k * np.array([1, 1, .62])); q.set(mat="paper", rnd=rng.random(3)); h = top.ray_cast(Vector((x * .92, y, .6)), Vector((0, 0, -1)), .4); z = h[2] and h[0][2] or .40; q.v += [x, y, z + dz + .004]; S.append(soak(q))
    for P, w in (([(-.03, .47, .447), (-.01, .55, .452), (.015, .615, .430), (.022, .672, .412), (.025, .700, .372), (.030, .702, .27), (.030, .690, .16), (.036, .70, .06), (.05, .74, .006), (.09, .82, .003), (.10, .93, .003)], .098), ([(.02, .44, .458), (.07, .45, .446), (.125, .455, .424), (.178, .46, .413), (.200, .462, .378), (.196, .465, .30), (.185, .470, .235)], .095)):
        q = LT.ribbon(P, w, "paper", rng, .0025); S.append(soak(q, .75))
    # what missed. a loose one on the tiles, one already stepped in
    g = []
    def turd(p0, a, L_, r, seed, flat=1.):
        P, rad, _ = log((0, 0), a, L_, r, .7, 0, seed); f = lambda p: segs(p * np.array([1, 1, 1 / flat]), P, rad, r * .86) + .0014 * fbm(p, 210, seed) + .0016 * fbm(p, 80, seed + 1); q = mesh_sdf(f, (-L_*.62, -L_*.62, 0.0004), (L_*.62, L_*.62, r * 2.3 * flat), .0021, "poop", 5000); q.mask[:, 3] = np.clip(fbm(q.v, 60, seed + 2), 0, .7); q.mask[:, 2] = np.clip(.2 + fbm(q.v, 90, seed + 3), 0, .7); return q.xf(None, (*p0, 0))
    g += [turd((-.17, .80), .5, .13, .0165, 31), turd((-.215, .755), 1.7, .07, .0135, 32), turd((.21, .93), 2.2, .12, .016, 33, .36)]
    for i in range(110): a, r0 = rng.uniform(0, TAU), abs(rng.normal(0, .23)); r = min(.012, .0010 + rng.exponential(.0020)); q = blob(r).xf(rot(Z, rng.uniform(0, 6)), (.02 + r0 * math.cos(a), .80 + r0 * .8 * math.sin(a), .0003), (1, rng.uniform(.5, 1), .7)); q.mask[:, 2] = rng.uniform(0, .7); g.append(q)
    for x, y, i in ((-.06, .86, 0), (.13, .80, 2), (.03, 1.03, 4), (-.25, .92, 5)): q = lib[i % len(lib)].copy().set(mat="paper", rnd=rng.random(3)); q = q.xf(rot(Z, rng.uniform(0, 6)), (x, y, 0), .85); S.append(soak(q, 1.05))
    return S + g
