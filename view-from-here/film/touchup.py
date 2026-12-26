"""Small repairs by hand (well, by code) to paintings the painter would not get right. Originals are kept in WORK/img/raw.

usage: DOC_WORK=... touchup.py [name ...]        run it after paint.py and depth.py, then depth.py once more
"""
import os, sys, cv2, numpy as np
W_ = os.environ["DOC_WORK"]; I = f"{W_}/img"; R = f"{I}/raw"; os.makedirs(R, exist_ok=True)
clamp = lambda x: np.clip(x, 0, 1); smooth = lambda x: (lambda u: u * u * (3 - 2 * u))(clamp(x))
def noise(h, w, sy, sx, seed): r = np.random.default_rng(seed); n = cv2.resize(r.random((int(h / sy) + 3, int(w / sx) + 3)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC); return n
def grid(i): h, w = i.shape[:2]; return np.mgrid[0:h, 0:w].astype(np.float32)

def far_forest(i, d, src, y0, y1, top, edge, mist, seed=1, haze=.55, size=1.0):
    """Lays a strip of another painting's forest (rows y0..y1, y0 = its horizon) from the horizon (top) down to a line of treetops (edge: x, y pairs). Near things stay in front."""
    h, w = i.shape[:2]; Y, X = grid(i); ex, ey = np.float32(edge).T; e = np.interp(np.arange(w), ex, ey); b = int(max(ey)) + 30; s = cv2.imread(f"{I}/{src}.png").astype(np.float32) / 255; s = cv2.resize(s, (w, int(s.shape[0] * w / s.shape[1]))); y0, y1 = int(y0 * s.shape[0]), int(y1 * s.shape[0])
    v = clamp((Y - top) / (b - top)); my = y0 + (y1 - y0) * v ** size; mx = (X - w * .5) * (.80 + .2 * v) + w * .5; f = cv2.remap(s, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_AREA, borderMode=cv2.BORDER_REFLECT)
    mist = np.float32(mist)[::-1]; k = clamp(haze * (1 - v) ** 1.5 + (noise(h, w, 24, 210, seed) - .5) * .30 * (1 - v) + .22 * smooth((Y - e + 34) / 34))[..., None]; f = f * (1 - k) + mist * k
    soft = 9; lump = (noise(h, w, 400, 17, seed + 1) - .5) * 14 + (noise(h, w, 400, 60, seed + 2) - .5) * 12; m = smooth((Y - top + 1.5) / 3) * (1 - smooth((Y - e - lump + soft) / (2 * soft))) * (1 - smooth((d - .17) / .05)); return i * (1 - m[..., None]) + f * m[..., None]

def specks(i, y0, y1, x0):
    """Puts out small lamps."""
    Y, X = grid(i); q = cv2.medianBlur((i * 255).astype(np.uint8), 13).astype(np.float32) / 255; m = (smooth((Y - y0) / 8) * (1 - smooth((Y - y1) / 14)) * smooth((X - x0) / 20))[..., None]; return i * (1 - m) + np.minimum(i, q + .035) * m

def clean_sky(i, m, s=22):
    """Replaces everything small in the sky by what surrounds it."""
    m = m.astype(np.float32); b = cv2.GaussianBlur(cv2.medianBlur((i * 255).astype(np.uint8), 41).astype(np.float32) / 255 * m[..., None], (0, 0), s) / np.maximum(cv2.GaussianBlur(m, (0, 0), s), 1e-3)[..., None]; a = cv2.GaussianBlur(cv2.erode(m, np.ones((9, 9), np.uint8)), (0, 0), 5)[..., None]; return i * (1 - a) + b * a

def dust(i, d, y1=285):
    """The first painting has a few specks in its sky, and every later one of the hill has inherited them."""
    Y, X = grid(i); q = cv2.medianBlur((i * 255).astype(np.uint8), 33).astype(np.float32) / 255; near = cv2.dilate((d > .04).astype(np.uint8), np.ones((31, 31), np.uint8)); a = cv2.GaussianBlur(i, (0, 0), 1.3); m = ((np.abs(a - q).max(2) > .020) & (near == 0) & (Y < y1)).astype(np.uint8)
    n, l, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(m, np.ones((5, 5), np.uint8))); ok = np.array([0] + [st[k, 4] < 700 and st[k, 2] < 34 for k in range(1, n)], np.float32); m = cv2.GaussianBlur(cv2.dilate(ok[l], np.ones((5, 5), np.uint8)), (0, 0), 1.6)[..., None]; return i * (1 - m) + q * m
def hill_1000(i, d): i = dust(i, d); return far_forest(i, d, "leaves", .195, .52, 289, [(560, 372), (735, 352), (955, 350), (990, 388), (1230, 380), (1350, 364), (1536, 345)], (.95, .87, .77), 3, .62)
def hill_10m(i, d): i = dust(i, d); return specks(far_forest(i, d, "f_canopy", .315, .62, 286, [(560, 366), (735, 356), (940, 364), (985, 318), (1255, 312), (1330, 298), (1536, 292)], (.66, .70, .70), 5, .45), 286, 372, 640)
def hill_lake(i, d):
    """The town on the far shore becomes a low wooded shore in the evening haze."""
    i = dust(i, d); h, w = i.shape[:2]; Y, X = grid(i); m = smooth((X - 690) / 50) * smooth((Y - 280) / 6) * (1 - smooth((Y - 332) / 7)); q = i.astype(np.float32)
    q = cv2.morphologyEx(q, cv2.MORPH_OPEN, np.ones((13, 25), np.uint8)); q = cv2.GaussianBlur(q, (0, 0), sigmaX=5, sigmaY=1.6); g = noise(h, w, 3.0, 4.5, 3) * .6 + noise(h, w, 6, 40, 4) * .4; q = q * (.90 + .20 * g)[..., None]; hz = np.float32([.62, .55, .47]); k = (.10 + .12 * noise(h, w, 30, 240, 6))[..., None]; q = q * (1 - k) + hz * k; return i * (1 - m[..., None]) + np.minimum(q, i + .02) * m[..., None]
def sea_orange(i, d):
    h, w = i.shape[:2]; Y, X = grid(i); hole = np.zeros((h, w), np.float32)
    for x, y, r in ((1021, 199, 118), (741, 334, 40), (999, 364, 40)): hole = np.maximum(hole, (np.hypot(X - x, Y - y) < r).astype(np.float32))
    sky = (Y < 603).astype(np.float32); k = sky * (1 - hole); b = cv2.GaussianBlur(i * k[..., None], (0, 0), 60) / np.maximum(cv2.GaussianBlur(k, (0, 0), 60), 1e-3)[..., None]; a = cv2.GaussianBlur(hole, (0, 0), 14)[..., None]; return clean_sky(i * (1 - a) + b * a, sky, 9)
def last_window(i, d):
    h, w = i.shape[:2]; Y, X = grid(i); warm = clamp((i[..., 2] - i[..., 0] - .055) / .06) * clamp((i[..., 2] - .16) / .08); warm[(np.abs(X - .55 * 0 - CX) < 16) & (np.abs(Y - CY) < 22)] = 0
    m = cv2.GaussianBlur(cv2.dilate(warm, np.ones((9, 9), np.uint8)), (0, 0), 2)[..., None]; g = i.min(2, keepdims=True) * np.float32([.42, .36, .32]); return (i * (1 - clamp(m)) + g * clamp(m)) * .92
def strata(i, x0, y0, x1, s=14):
    """Follows the layers of the rock from a point."""
    g = cv2.GaussianBlur(cv2.cvtColor(i.astype(np.float32), cv2.COLOR_BGR2GRAY), (0, 0), 1.2); gx, gy = cv2.Sobel(g, -1, 1, 0), cv2.Sobel(g, -1, 0, 1); k = (np.abs(gy) > np.abs(gx) * 1.6).astype(np.float32); f = lambda a: cv2.GaussianBlur(a, (0, 0), sigmaX=s * 5, sigmaY=s)
    xx, yy, xy = f(gx * gx * k), f(gy * gy * k), f(gx * gy * k); a = .5 * np.arctan2(2 * xy, xx - yy) + np.pi / 2; sl = np.tan(np.arctan(np.tan(a))); y = [float(y0)]
    for x in range(x0, x1): y.append(y[-1] + float(np.clip(sl[int(np.clip(y[-1], 0, i.shape[0] - 1)), x], -.05, .30)))
    return np.arange(x0, x1 + 1), cv2.GaussianBlur(np.float32(y)[None], (0, 0), 12, borderType=cv2.BORDER_REPLICATE)[0]
def cliff(i, d):
    h, w = i.shape[:2]; Y, X = grid(i); red = clamp((i[..., 2] - i[..., 1] * 1.55 - .02) / .06) * (np.abs(X - np.interp(Y, [222, 635], [775, 792])) < 16) * (Y > 218) * (Y < 645); m = cv2.GaussianBlur(cv2.dilate(red.astype(np.float32), np.ones((9, 11), np.uint8)), (0, 0), 2.2)[..., None]; m = clamp(m * 1.3)
    c = cv2.remap(i, X + 34, Y + 34 * .13, cv2.INTER_LINEAR); lo = lambda a, k: cv2.GaussianBlur(a * k, (0, 0), 16) / np.maximum(cv2.GaussianBlur(k, (0, 0), 16), 1e-3); keep = (1 - cv2.dilate(m[..., 0], np.ones((7, 7), np.uint8)))[..., None] * np.ones(3, np.float32); c = clamp(c + (lo(i, keep) - cv2.GaussianBlur(c, (0, 0), 16)) * .8); i = i * (1 - m) + c * m
    for x0, y0, x1, t0, t1, sd in ((0, 352, 958, 8.5, 5.2, 1), (966, 505, w - 1, 4.8, 3.4, 2)):
        xs, ys = strata(i, x0, y0, x1); r = np.random.default_rng(sd); n = len(xs); j = lambda a, s: cv2.GaussianBlur(r.normal(size=(1, n)).astype(np.float32), (0, 0), s)[0] * a * s ** .5 * 1.9; c0 = ys + j(.55, 7) + j(.8, 40); hw = np.interp(xs, [x0, x1], [t0, t1]) / 2 * clamp(1 + j(.16, 9) + j(.2, 30)); b = np.zeros((h, w), np.float32); b[:, x0:x1 + 1] = clamp(hw - np.abs(Y[:, x0:x1 + 1] - c0) + .5)
        L = cv2.cvtColor(i.astype(np.float32), cv2.COLOR_BGR2GRAY); t = noise(h, w, 2.2, 5, sd + 8); a = np.where(t > .5, 1.0, .82)[..., None]; col = np.float32([.10, .135, .36]) * (.45 + 1.0 * L[..., None]) * (.78 + .5 * t[..., None]) + (t[..., None] > .86) * np.float32([.10, .16, .10]); k = (b * .93)[..., None] * a; i = i * (1 - k) + col * k
        s = np.zeros((h, w), np.float32); s[:, x0:x1 + 1] = clamp(1 - (Y[:, x0:x1 + 1] - c0 - hw) / 15) * (Y[:, x0:x1 + 1] > c0) * clamp(noise(h, w, 400, 6, sd + 20)[:, x0:x1 + 1] * 2.4 - 1.1); i = i * (1 - .30 * s[..., None] * np.float32([1, .72, .35]))
    return i
def red_dwarf(i, d):
    """The star as the painter made it is nearly black: this gives it its light, deep red and darker towards the edge."""
    h, w = i.shape[:2]; Y, X = grid(i); cx, cy, r, hz = .5117 * w, .381 * h, .1225 * w, .604 * h; q = np.hypot(X - cx, Y - cy) / r; mu = np.sqrt(np.clip(1 - q ** 2, 0, 1)); disc = clamp((1 - q) * r / 1.6 + .5) * (Y < hz); g = noise(h, w, 9, 14, 4) * .5 + noise(h, w, 30, 46, 5) * .5
    red = np.float32([.035, .085, .62]); o = i * (1 - disc[..., None]) + (red * (.30 + .70 * mu ** .7)[..., None] * (.86 + .28 * g[..., None])) * disc[..., None]; halo = np.exp(-np.clip(q - 1, 0, 9) * 2.3) * (1 - disc); o = o + np.float32([.006, .012, .085]) * (halo * (Y < hz))[..., None]
    v = clamp((Y - hz) / (h - hz)); wid = r * (.86 + .25 * v); str_ = noise(h, w, 3.0, 90, 6) * .6 + noise(h, w, 6.5, 200, 7) * .4; path = np.exp(-((X - cx + (str_ - .5) * 60) / wid) ** 4) * (Y >= hz) * (1 - v) ** 1.25 * smooth((str_ - .30) / .4); return o * np.where(Y >= hz, 1 - .5 * path, 1)[..., None] + np.float32([.02, .045, .36]) * path[..., None]
CX, CY = 0, 0
TODO = dict(hill_now=dust, hill_100=dust, hill_lake=hill_lake, hill_1000=hill_1000, hill_10m=hill_10m, sea_orange=sea_orange, last_window=last_window, cliff=cliff, red_dwarf=red_dwarf)
if __name__ == "__main__":
    for n in sys.argv[1:] or TODO:
        if not os.path.exists(f"{R}/{n}.png"): os.replace(f"{I}/{n}.png", f"{R}/{n}.png")
        i = cv2.imread(f"{R}/{n}.png").astype(np.float32) / 255; dp = f"{R}/{n}_depth.png"
        if not os.path.exists(dp): cv2.imwrite(dp, cv2.imread(f"{W_}/depth/{n}.png", -1))
        d = cv2.imread(dp, -1).astype(np.float32) / 65535; h, w = i.shape[:2]; d = cv2.resize(d, (w, h))
        if n == "last_window": s = i[int(h * .55):int(h * .85), int(w * .4):int(w * .6), 2] - i[int(h * .55):int(h * .85), int(w * .4):int(w * .6), 0]; y, x = np.unravel_index(cv2.GaussianBlur(s, (0, 0), 6).argmax(), s.shape); CX, CY = x + int(w * .4), y + int(h * .55); print("the window", CX, CY)
        o = TODO[n](i, d); cv2.imwrite(f"{I}/{n}.png", (np.clip(o, 0, 1) * 255 + .5).astype(np.uint8)); print("touched up", n, flush=True)
