"""Snow surface: a 2 cm heightfield sculpted from layout, plus surface splat and footstep map."""
import numpy as np, cv2, os, sys, time
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as gf
from layout import *
from core import spline

OUT = os.environ.get('BUILD', '/tmp/claude-0/s/219663119348/scratchpad/build')
rng = np.random.default_rng(7)


def px(x, y): return (np.asarray(x) - GX0) / PX, (np.asarray(y) - GY0) / PX


def noise(cell, seed, octaves=1, gain=.5):
    r = np.random.default_rng(seed); out = np.zeros((GH, GW), np.float32); a = 1.0; tot = 0
    for _ in range(octaves):
        g = r.standard_normal((int((GY1 - GY0) / cell) + 4, int((GX1 - GX0) / cell) + 4)).astype(np.float32)
        M = np.float32([[PX / cell, 0, 1.3], [0, PX / cell, 1.7]])
        out += a * cv2.warpAffine(g, M, (GW, GH), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REFLECT)
        tot += a * a; a *= gain; cell *= .5
    return out / np.sqrt(tot) * 1.25


def line_mask(pts, w, n=160):
    P = spline(pts, n); q = np.stack(px(P[:, 0], P[:, 1]), 1)
    m = np.zeros((GH, GW), np.uint8)
    cv2.polylines(m, [np.round(q * 16).astype(np.int32)], False, 255, max(1, int(round(w / PX))), cv2.LINE_AA, 4)
    return m


def trail_mask(pts, w, seed):
    P = spline(pts, 90); r = np.random.default_rng(seed); m = np.zeros((GH, GW), np.uint8); t = np.linspace(0, 1, 90)
    ww = w * (1 + .25 * np.interp(t, np.linspace(0, 1, 12), r.normal(0, 1, 12))) * np.interp(t, [0, .55, 1], [1.1, 1, .25])
    for a, b, q in zip(P[:-1], P[1:], ww):
        cv2.line(m, tuple(np.round(np.array(px(*a)) * 16).astype(int)), tuple(np.round(np.array(px(*b)) * 16).astype(int)), 255, max(2, int(q / PX)), cv2.LINE_AA, 4)
    return m


def rect_mask(x0, x1, y0, y1):
    m = np.zeros((GH, GW), np.uint8); a, b = px(x0, y0); c, d = px(x1, y1)
    cv2.rectangle(m, (int(a), int(b)), (int(c), int(d)), 255, -1); return m


def dist(mask): return edt(mask < 128).astype(np.float32) * PX - edt(mask >= 128).astype(np.float32) * PX
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


t0 = time.time()
road = line_mask(ROAD, ROAD_W, 400); road = np.maximum(road, rect_mask(*POCKET))
paths = np.zeros_like(road)
for p, w, tr in PATHS: paths = np.maximum(paths, line_mask(p, w))
pad = rect_mask(*STOREPAD)
dR, dP, dS = dist(road), dist(paths), dist(pad)
n_big, n_mid, n_small, n_tiny = noise(4.5, 1, 3), noise(1.3, 2, 3), noise(.32, 3, 3), noise(.09, 4, 2)

# --- undisturbed snow cover
H = .12 + .33 + .045 * n_big + .016 * n_mid + .004 * n_small
# wind scallops
H += .008 * np.sin((np.arange(GW)[None] * PX * 3.1 + np.arange(GH)[:, None] * PX * 1.2) + 1.6 * n_mid) * ss(-.3, 1, n_big)
dirt = np.zeros_like(H); packed = np.zeros_like(H); ice = np.zeros_like(H); bare = np.zeros_like(H)

# --- paths: compacted, humped, polished
k = ss(.22, -.13, np.minimum(dP, dS) + .06 * n_mid + .025 * n_small)
hp = .12 + .055 + .012 * n_mid + .007 * n_small + .004 * n_tiny
H = H * (1 - k) + hp * k
packed = np.maximum(packed, k); dirt = np.maximum(dirt, k * (.34 + .16 * n_mid))
ice = np.maximum(ice, k * ss(.75, 1.7, noise(1.1, 11, 2)))
# crumbled lip beside the paths (shovelled)
lip = np.exp(-((np.minimum(dP, dS) - .34) / .2) ** 2) * ss(.15, .6, dR)
H += lip * (.075 + .05 * np.maximum(n_small, -.6) + .03 * n_mid)

# --- road
kr = ss(.12, -.10, dR + .07 * n_mid + .03 * n_small)
hr = .042 + .013 * n_mid + .008 * n_small
H = H * (1 - kr) + hr * kr
packed = np.maximum(packed * (1 - kr), kr); dirt = dirt * (1 - kr) + kr * (.42 + .16 * n_mid)

# flattened standing room at the bins and entrance benches
k = np.maximum(cv2.GaussianBlur(rect_mask(18.3, 20.6, -26.2, -21.1), (0, 0), 14), np.max([cv2.GaussianBlur(rect_mask(x - .55, x + .55, y - .9, y + .7), (0, 0), 12) for x, y, _ in BENCHES], axis=0)).astype(np.float32) / 255
H = H * (1 - k) + (.14 + .02 * n_mid + .012 * n_small) * k; packed = np.maximum(packed, k * .85); dirt = np.maximum(dirt, k * .4)

# ploughed banks: chunky ridges on road edges, broken where people and cars cross
cross = np.zeros_like(road)
for p, w, tr in PATHS[1:]: cross = np.maximum(cross, line_mask(p, w + .5))
for p, w, tr in TRAILS: cross = np.maximum(cross, line_mask(p, w + .3))
cross = np.maximum(cross, rect_mask(18.2, 21.0, -26.5, -20.9))
for x, y, _ in BENCHES: cross = np.maximum(cross, rect_mask(x - .6, x + .6, y - 1.0, y + .6))
open_ = 1 - ss(.5, 0, dist(cross))
Y, X = np.meshgrid(np.arange(GH) * PX + GY0, np.arange(GW) * PX + GX0, indexing='ij'); X = X.astype(np.float32); Y = Y.astype(np.float32)
south = ss(12.0, 11.0, Y); inner = ss(23.5, 22.5, X)
amp = (.20 + .62 * np.clip(south * inner, 0, 1) * (1 - ss(1.8, 2.4, X) * ss(19.9, 19.3, X) * ss(4.0, 5.0, Y) * .55)) * open_ * ss(.0, .5, dP)
chunk = cv2.GaussianBlur(np.maximum(noise(.24, 21, 2), noise(.17, 22, 2)), (0, 0), 1.2)
bank = np.exp(-((dR - .52) / .42) ** 2) * (.72 + .30 * noise(1.9, 23, 2)).clip(.2, 1.5)
bh = np.minimum(amp * bank, .74)
H = np.maximum(H, H * (1 - ss(.05, .3, bh)) + (.05 + bh * (1 + .24 * np.clip(chunk, -.6, 1.5)) + .25 * ss(.3, 1.3, dR)) * ss(.05, .3, bh))
dirt = np.maximum(dirt, .46 * ss(.1, .45, bh) * ss(.62, .0, dR) * (.7 + .35 * n_small))

# --- tyre ruts
def ruts(pts, depth, seed, gauge=1.42, tw=.19, slip=0):
    global H, dirt, ice, bare
    P = spline(pts, 500); d = np.gradient(P, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); nn = np.stack([-d[:, 1], d[:, 0]], 1)
    r = np.random.default_rng(seed); off = np.interp(np.linspace(0, 1, 500), np.linspace(0, 1, 9), r.normal(0, .12, 9))[:, None]
    for sg in (-1, 1):
        q = P + nn * (sg * gauge / 2 + off)
        m = np.zeros((GH, GW), np.uint8); a = np.stack(px(q[:, 0], q[:, 1]), 1)
        cv2.polylines(m, [np.round(a * 16).astype(np.int32)], False, 255, max(1, int(tw / PX)), cv2.LINE_AA, 4)
        mf = cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), 1.3); wide = cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), 5)
        # herringbone tread, in track coordinates
        s = np.cumsum(np.r_[0, np.linalg.norm(np.diff(q, axis=0), axis=1)])
        tr = np.zeros((GH, GW), np.float32)
        for u in np.arange(0, s[-1], .075):
            j = np.searchsorted(s, u); j = min(j, 499); c = q[j]
            if not (GX0 < c[0] < GX1 and GY0 < c[1] < GY1): continue
            for e in (-1, 1):
                e0 = c + nn[j] * 0; e1 = c + nn[j] * e * tw * .47 + d[j] * .05
                A = np.array([px(*e0), px(*e1)]); cv2.line(tr, *[tuple(np.round(v * 16).astype(int)) for v in A], 1.0, 1, cv2.LINE_AA, 4)
        H += -depth * mf + .45 * depth * np.clip(wide * 1.5 - mf, 0, 1) + .006 * tr * mf
        dirt = np.maximum(dirt, mf * (.5 + .2 * n_small)); bare = np.maximum(bare, mf * (.16 + .62 * ss(.2, 1.9, noise(2.8, seed + 50, 2) + .45 * noise(.5, seed + 70, 2))))

mainr = ROAD
for i, (o, dp) in enumerate([(-.9, .026), (-.5, .02), (-1.25, .018), (.6, .016)]):
    P = spline(ROAD, 60); d = np.gradient(P, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); nn = np.stack([-d[:, 1], d[:, 0]], 1)
    ruts((P - nn * (-o) * 1.0)[::4], dp, 100 + i)
for i, (x, y, hd, mdl, _, sd) in enumerate(CARS):
    if POCKET[2] < y < POCKET[3]:
        ruts([(x, y - 1.5), (x, y + 1.5), (x + .25, y + 3.6), (x - 1.6 * (1 if i % 2 else -1), y + 5.4), (x - 5 * (1 if i % 2 else -1), 13.0)], .022, 200 + i)
ruts([(15.3, 6.0), (15.3, 9), (15.0, 11.4), (12.5, 13.1), (7, 13.5)], .03, 260)
ruts([(15.6, 5.8), (15.5, 9), (16.1, 11.6), (18.5, 13), (21, 11.8)], .028, 261)
H = np.where(kr > .5, np.maximum(H, .002 + .002 * n_tiny), H)

# --- car shelters: bare-ish patch under each car, windrow where the plough went round it
under = np.zeros_like(H)
for x, y, hd, mdl, _, sd in CARS:
    L, W = CAR_LEN[mdl], 1.66; c, s = np.cos(np.radians(hd)), np.sin(np.radians(hd))
    u = (X - x) * c + (Y - y) * s; v = -(X - x) * s + (Y - y) * c
    d = np.maximum(np.abs(u) - L / 2, np.abs(v) - W / 2)
    k = ss(.10, -.22, d + .05 * n_mid); H = H * (1 - k) + (.018 + .006 * n_small) * k; under = np.maximum(under, k)
    H += np.exp(-((d - .24) / .17) ** 2) * (.055 + .04 * n_mid + .025 * np.maximum(chunk, 0))
    packed *= 1 - k * .6; dirt = np.maximum(dirt, k * .8); bare = np.maximum(bare, k * .8)

# --- around trunks, posts and walls
for x, y, sp, sc, v, yaw in TREES:
    r = np.hypot(X - x, Y - y); R = .2 * sc
    H += -.20 * np.exp(-((r - R) / .22).clip(0) ** 2) + .05 * np.exp(-((r - .62) / .25) ** 2)
for x, y, sc, yaw in FIRS:
    r = np.hypot(X - x, Y - y); H += -.16 * np.exp(-(r / (1.0 * sc)) ** 2) + .07 * np.exp(-((r - 1.7 * sc) / .4) ** 2)
for l in LAMPS:
    r = np.hypot(X - l['p'][0], Y - l['p'][1]); H += -.10 * np.exp(-((r - .15) / .15).clip(0) ** 2) + .05 * np.exp(-((r - .5) / .2) ** 2)
wallm = np.zeros_like(road)
for a in (rect_mask(-30, 26, 21, 26), rect_mask(28, 32, -26, 14), rect_mask(-32, -28, -26, 6), rect_mask(-18, 18, -26, -21),
          rect_mask(STORE['x0'], STORE['x1'], STORE['y0'], STORE['y1']), rect_mask(TP['x0'], TP['x1'], GY0, TP['y1'])): wallm = np.maximum(wallm, a)
dW = dist(wallm)
fl = ss(.1, 1.0, dW + .1 * n_mid)                      # thin cover on the blind strip against the walls
H = np.where(H > .2, .17 + (H - .17) * (.30 + .70 * fl), H)
H += .10 * np.exp(-((dW - 1.0) / .28) ** 2) * ss(.3, 1.5, np.minimum(dP, dR)) * (.6 + .7 * np.maximum(noise(.5, 31, 2), -.4))  # roof-slide ridge
bare = np.maximum(bare, ss(.5, .0, dW + .12 * n_mid) * .55 * (dP > .2)); dirt = np.maximum(dirt, ss(.7, 0, dW) * .45)
# heating-main manhole: melted to wet asphalt
MH = (-7.9, 12.1); r = np.hypot(X - MH[0], Y - MH[1]) + .12 * n_mid
k = ss(1.15, .55, r); H = H * (1 - k) + .004 * k; bare = np.maximum(bare, k); ice = np.maximum(ice, k * .9); dirt = np.maximum(dirt, k * .5)
MH2 = (-18.6, 2.6); r = np.hypot(X - MH2[0], Y - MH2[1]) + .10 * n_mid
k = ss(1.0, .5, r); H = H * (1 - k) + .13 * k; bare = np.maximum(bare, k * .9); ice = np.maximum(ice, k * .5)

# snow does not stand in cliffs: relax everything steeper than its angle of repose, unevenly
S = (1.15 + .35 * ss(-1, 1.2, n_small)) * PX
for it in range(34):
    for a, b, q in ((1, 0, 1), (-1, 0, 1), (0, 1, 1), (0, -1, 1), (1, 1, 1.414), (-1, 1, 1.414), (1, -1, 1.414), (-1, -1, 1.414))[(0 if it % 2 else 4):(4 if it % 2 else 8)]:
        g = np.roll(H, (a, b), (0, 1)); H = np.minimum(H, g + S * q)
keep = H.copy(); H = cv2.GaussianBlur(H, (0, 0), 1.6); H += .4 * (keep - H)

# --- prints
def boot(L=.305, W=.115):
    n = 26; u, v = np.meshgrid(np.linspace(-1.25, 1.25, int(L * 1.25 / PX) | 1), np.linspace(-1.5, 1.5, int(W * 1.5 / PX) | 1))
    wv = np.where(u > 0, .98 - .20 * np.abs(u - .45), .70 + .14 * (u < -.45)) * (1 - .25 * np.exp(-((u + .12) / .22) ** 2))
    d = np.maximum(np.abs(v) / wv, np.abs(u)); m = ss(1.12, .86, d)
    return m.astype(np.float32), u, v
def stamp(x, y, ang, depth, rim, floor=None, scale=1.0, soft=.0):
    """Press one boot sole into H along `ang`."""
    global H, packed
    R = int(.24 * scale / PX) + 2; cx, cy = px(x, y); ix, iy = int(round(cx)), int(round(cy))
    if ix < R + 1 or iy < R + 1 or ix > GW - R - 2 or iy > GH - R - 2: return
    gy, gx = np.mgrid[-R:R + 1, -R:R + 1].astype(np.float32); gx = (gx + ix - cx) * PX; gy = (gy + iy - cy) * PX
    c, s = np.cos(ang), np.sin(ang); u = (gx * c + gy * s) / (.152 * scale); v = (-gx * s + gy * c) / (.056 * scale)
    wv = np.where(u > 0, 1.0 - .22 * np.abs(u - .45), .74) * (1 - .26 * np.exp(-((u + .1) / .2) ** 2))
    d = np.sqrt((v / wv) ** 2 + np.maximum(np.abs(u) - .55, 0) ** 2 * 4.9)
    m = ss(1.12 + soft, .84 - soft, d); rm = np.exp(-((d - 1.45) / .33) ** 2)
    sl = (slice(iy - R, iy + R + 1), slice(ix - R, ix + R + 1)); h = H[sl]
    tread = .0028 * np.sign(np.sin(u * 15 + np.abs(v) * 2.2)) * (d < .8)
    base = np.median(h); tgt = base - depth + .012 * u * np.sign(depth) + tread * min(1, depth / .02)
    if floor is not None: tgt = np.maximum(tgt, floor)
    H[sl] = np.where(m > 0, h * (1 - m) + np.minimum(h, tgt) * m, h) + rim * rm * (1 + .6 * n_small[sl])
    packed[sl] = np.maximum(packed[sl], m * min(.75, depth * 9))

def walk(pts, depth, seed, jit=.1, step=.66, rim=.012, floor=None, side=.11, soft=.0, scale=None, rev=False):
    r = np.random.default_rng(seed); P = spline(pts, 200); P = P[::-1] if rev else P
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; k = 0; u = r.uniform(0, .5); sc = scale or r.uniform(.86, 1.06)
    drift = np.interp(s, np.linspace(0, s[-1], 6), r.normal(0, jit, 6))
    while u < s[-1]:
        x = np.interp(u, s, P[:, 0]); y = np.interp(u, s, P[:, 1]); x2 = np.interp(u + .2, s, P[:, 0]); y2 = np.interp(u + .2, s, P[:, 1]); a = np.arctan2(y2 - y, x2 - x)
        o = np.interp(u, s, drift) + (side if k % 2 else -side) + r.normal(0, .015)
        stamp(x - np.sin(a) * o, y + np.cos(a) * o, a + (-.12 if k % 2 else .12) + r.normal(0, .07), depth * r.uniform(.75, 1.2), rim * r.uniform(.5, 1.3), floor, sc, soft)
        u += step * r.uniform(.9, 1.1) * (.8 + .2 * sc); k += 1

for i, (p, w, n) in enumerate(TRAILS):          # trenches: trodden down then re-printed
    d = dist(trail_mask(p, w, i)); k = ss(.17, -.15, d + .07 * n_mid + .03 * n_small) * min(1, .45 + n * .045)
    H = H * (1 - k) + np.minimum(H, .12 + .36 - min(.27, .11 + n * .013) + .02 * n_mid + .012 * n_small) * k
    H += np.exp(-((d - .17) / .10) ** 2) * (.030 + .03 * np.maximum(n_small, 0)); packed = np.maximum(packed, k * .7); dirt = np.maximum(dirt, k * .10)
    for q in range(n + 2): walk(p, .045, 1000 + i * 50 + q, jit=w * .28, rim=.008, floor=.15, rev=q % 2)
for i, p in enumerate(LONE): walk(p, .20, 2000 + i, jit=.05, rim=.02, floor=.15, step=.62, soft=.1)
# children all over the playground: trampled first, then printed
pc = ((PLAY[0] + PLAY[1]) / 2, (PLAY[2] + PLAY[3]) / 2); q = np.sqrt(((X - pc[0]) / 8.4) ** 2 + ((Y - pc[1]) / 6.0) ** 2) + .16 * n_mid + .10 * n_big
k = ss(1.02, .55, q) * .62; H = H * (1 - k) + (.275 + .022 * n_mid + .016 * n_small) * k; packed = np.maximum(packed, k * .5); dirt = np.maximum(dirt, k * .10)
r = np.random.default_rng(99)
def into(a):
    q = (a - np.array(pc)) / [8.6, 6.1]; l = np.hypot(*q); return np.array(pc) + (q * (r.uniform(.45, .96) / l) if l > 1 else q) * [8.6, 6.1]
for i in range(150):
    t = r.uniform(0, 6.28); a = np.array(pc) + np.array([np.cos(t) * 8.6, np.sin(t) * 6.1]) * np.sqrt(r.random()) * .97; pts = [a]; th = r.uniform(0, 6.28)
    for _ in range(3): th += r.normal(0, .8); a = into(a + np.array([np.cos(th), np.sin(th)]) * r.uniform(1.0, 2.6)); pts.append(a)
    walk(pts, .062, 3000 + i, jit=.08, step=.48, rim=.014, floor=.14, scale=r.uniform(.66, 1.05), soft=r.uniform(0, .25))
for i, (p, w, tr) in enumerate(PATHS):           # shallow prints on packed snow
    for q in range(int(7 * tr)): walk(p, .009, 4000 + i * 20 + q, jit=w * .24, rim=.002, rev=q % 2)
for q in range(16):
    a = r.uniform(-28, 20); walk([(a, 11.2 + r.uniform(0, 3.5)), (a + r.uniform(4, 9), 11.2 + r.uniform(0, 3.5)), (a + r.uniform(10, 16), 11.5 + r.uniform(0, 3))], .009, 4600 + q, rim=.003)
for x, _ in ENT1:
    for q in range(7): walk([(x + r.uniform(-.6, .6), 17), (x + r.uniform(-.8, .8), 15), (x + r.uniform(-3, 3), 12.5)], .012, 4700 + q + int(x), rim=.004)
# a dog, off lead
def paw(x, y, dp):
    cx, cy = px(x, y); ix, iy = int(cx), int(cy)
    if 6 < ix < GW - 6 and 6 < iy < GH - 6:
        g = np.exp(-(((np.mgrid[-4:5, -4:5]) ** 2).sum(0)) / 3.2).astype(np.float32); H[iy - 4:iy + 5, ix - 4:ix + 5] -= g * dp
for pts in ([(-19, 9.2), (-14, 7.6), (-9.6, 8.8), (-4, 8.1), (-1.5, 9.8)], [(18.6, -10.4), (14, -10.3), (9.8, -10.9), (5, -9.9), (-3.5, -11.2), (-11.4, -11.9)], [(-25, 5), (-22, 7.8), (-19, 7.2), (-17, 4.5), (-20, 2)]):
    P = spline(pts, 300); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    for j, u in enumerate(np.arange(0, s[-1], .24)):
        x, y = np.interp(u, s, P[:, 0]), np.interp(u, s, P[:, 1]); o = .06 if j % 2 else -.06; paw(x + o + r.normal(0, .02), y - o + r.normal(0, .02), .10)
# fallen clumps from branches
for _ in range(900):
    t = TREES[r.integers(len(TREES))]; a = r.uniform(0, 6.28); q = abs(r.normal(0, 1.6)); x, y = t[0] + np.cos(a) * q, t[1] + np.sin(a) * q
    cx, cy = px(x, y); ix, iy = int(cx), int(cy)
    if 12 < ix < GW - 12 and 12 < iy < GH - 12:
        g = np.exp(-(((np.mgrid[-9:10, -9:10]) ** 2).sum(0)) / r.uniform(3, 18)).astype(np.float32); H[iy - 9:iy + 10, ix - 9:ix + 10] += g * r.choice([-.035, -.02, .018])

H = np.where(wallm > 128, np.minimum(H, .1), H)
H = gf(H, .55)                                       # snow never holds a razor edge at this scale
# --- splat cleanup
slope = np.hypot(*np.gradient(cv2.GaussianBlur(H, (0, 0), 1.5), PX)); loose = ss(.35, .9, slope)
dirt = np.clip(dirt + .10 * n_small * (dirt > .05), 0, 1); sand = ss(.3, 1.4, noise(2.2, 61, 3)) * np.maximum(ss(.1, -.2, dP), ss(0, -.3, dR) * .7)
dirt = np.clip(dirt + .22 * sand, 0, 1); bare = np.clip(bare * (kr + (1 - kr) * .8), 0, 1)
ice = np.clip(np.maximum(ice, kr * ss(1.0, 1.9, noise(1.5, 71, 2)) * .95), 0, 1)
packed = np.clip(packed * (1 - .35 * loose), 0, 1)
surf = np.zeros((GH, GW), np.uint8)                  # 0 powder 1 packed 2 slush 3 ice 4 asphalt
surf[packed > .5] = 1; surf[(dirt > .55) & (packed > .4)] = 2; surf[bare > .55] = 4; surf[(ice > .6)] = 3
os.makedirs(OUT, exist_ok=True)
sp = np.stack([packed, dirt, ice, bare], -1)
np.savez(OUT + '/ground.npz', H=H.astype(np.float32), splat=cv2.resize(sp, (GW // 2, GH // 2), interpolation=cv2.INTER_AREA).astype(np.float32),
         surf=surf[::5, ::5])
print('ground', H.min(), H.max(), 'sec', round(time.time() - t0, 1))
# preview: lit from low west
gyy, gxx = np.gradient(H, PX); L = np.clip(.55 + .5 * gxx - .35 * gyy, 0, 1)
c = np.stack([L * (1 - .45 * bare - .2 * dirt), L * (1 - .45 * bare - .28 * dirt), L * (1 - .4 * bare - .4 * dirt)], -1)
cv2.imwrite(OUT + '/ground_full.png', (c[::-1, :, ::-1] * 255).astype(np.uint8)); cv2.imwrite(OUT + '/ground_prev.jpg', cv2.resize((c[::-1, :, ::-1] * 255).astype(np.uint8), (1600, 1300), interpolation=cv2.INTER_AREA))
x0, y0 = px(-12, 4); q = c[int(y0) - 450:int(y0) + 150, int(x0) - 100:int(x0) + 800]; cv2.imwrite(OUT + '/ground_crop.jpg', (q[::-1, :, ::-1] * 255).astype(np.uint8))
