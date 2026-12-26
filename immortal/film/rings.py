"""The timeline of the film: the end grain of one oak, a ring for every year of his life."""
from core import *
N = 3034; BIRTH = -1008                                     # astronomical year of 1009 BC
year = lambda i: BIRTH + i                                  # ring number -> astronomical year
ring = lambda y: y - BIRTH
_r = np.random.default_rng(1009); _w = np.zeros(N + 400); _a = 0.0
for _i in range(N + 400): _a = .62 * _a + _r.normal(0, .30); _w[_i] = math.exp(_a) * (1 + .5 * math.exp(-_i / 40)) * (1 + .22 * math.sin(_i / 23.0) + .18 * math.sin(_i / 131.0))
_w = np.clip(_w, .32, 2.6); _w *= 1.0 / _w[:N].mean(); RAD = np.concatenate([[0], np.cumsum(_w)]).astype(np.float32)     # radius of the end of each ring; mean ring width is 1
INV = np.interp(np.arange(0, int(RAD[-1]) * 4) / 4, RAD, np.arange(len(RAD))).astype(np.float32)                            # radius*4 -> ring number
@njit(cache=True, fastmath=True)
def _h(i, j):
    n = (i * 374761393 + j * 668265263) & 0xffffffff; n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffff) / 65535.0
@njit(cache=True, fastmath=True)
def _vn(x, y):
    a, b = math.floor(x), math.floor(y); u, v = x - a, y - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); a = int(a); b = int(b)
    return (_h(a, b) * (1 - u) + _h(a + 1, b) * u) * (1 - v) + (_h(a, b + 1) * (1 - u) + _h(a + 1, b + 1) * u) * v
@njit(parallel=True, cache=True, fastmath=True)
def _rings(out, RADS, INVS, cx, cy, px, lx, ly, pal, hot, hotw, hotc, lit0, lit1, dim, scar, plain, rmax, seed):
    """cx,cy: point of the wood in the middle of the frame (ring widths from the pith). px: screen pixels per ring width."""
    h, w = out.shape[:2]; n4 = len(INVS)
    for y in prange(h):
        for x in range(w):
            X = cx + (x - w / 2) / px; Y = cy + (y - h / 2) / px; R = math.sqrt(X * X + Y * Y) + 1e-6; th = math.atan2(Y, X)
            wob = 1 + .030 * math.sin(2 * th + .7) + .016 * math.sin(3 * th + 2.1) + .010 * math.sin(5 * th + 1.0) + .004 * math.sin(11 * th + R * .002) + .0016 * math.sin(31 * th + R * .004)
            r = R / wob + 2.2 * (_vn(X * .035 + 40, Y * .035) - .5) + .34 * (_vn(X * .21, Y * .21) - .5) + .07 * (_vn(X * 1.7, Y * 1.7) - .5)
            if r < 0: r = 0.0
            k = r * 4
            if k >= n4 - 2: k = n4 - 2.001
            i = int(k); f = k - i; q = INVS[i] * (1 - f) + INVS[i + 1] * f; n = int(q); f = q - n                  # n: which year, f: 0 spring .. 1 winter
            wd = RADS[n + 1] - RADS[n]; pr = px * wd                                                              # pixels this ring takes up
            vis = min(max((pr - 1.6) / 5.0, 0.0), 1.0); arc = r * th; tone = .5 + (.42 * (_h(n, 5) - .5) * (.45 + .55 * vis) + .22 * (_vn(n * .11, 3.0) - .5) + .34 * (_vn(n * .019, 9.0) - .5)) * (1 - plain)
            v = .52 + .16 * (tone - .5) * 2; hgt = 0.0
            if vis > 0 and plain < 1:
                ew = min(.42 / max(wd, .5), .6); e = 1 - min(max((f - ew * .7) / (ew * .6 + 1e-3), 0.0), 1.0); late = min(max((f - .55) / .4, 0.0), 1.0)
                edge = math.exp(-((1 - f) * wd / .045) ** 2) if pr > 6 else math.exp(-((1 - f) * wd * px / 1.1) ** 2) * .8
                v += vis * (1 - plain) * (.10 * e - .17 * late - .26 * edge)
                if pr > 9:                                                                                        # the open vessels that oak lays down every spring
                    cs = .16; ca = arc / cs; rr = (f * wd) / cs; best = 9.0; ii = int(math.floor(ca)); jj = int(math.floor(rr))
                    for dj in (-1, 0, 1):
                        for di in (-1, 0, 1):
                            a, b = ii + di, jj + dj
                            if b < 0: continue
                            den = .92 if b * cs < ew * wd * .55 else .10; s = n * 7919
                            if _h(a + s, b * 13 + 1) < den:
                                ox = a + .22 + .56 * _h(a + s, b * 13 + 2); oy = b + .22 + .56 * _h(a + s, b * 13 + 3); rad = (.24 + .20 * _h(a + s, b * 13 + 4)) * (1 if b * cs < ew * wd * .55 else .5); d = math.sqrt((ca - ox) ** 2 + ((rr - oy) * 1.0) ** 2) / rad
                                if d < best: best = d
                    pf = min(max((pr - 9) / 22, 0.0), 1.0) * (1 - plain); hole = min(max((1.15 - best) / .35, 0.0), 1.0); v -= .42 * hole * pf; hgt -= hole * pf
                fine = _vn(arc * 34, r * 34) - .5; v += .05 * fine * min(pr / 60, 1.0)
            v -= (.055 * (1 - plain)) * (1 - vis) * (math.sin(q * .9) * .3 + 1) * .5
            ra = th * 260 / 6.28318; ia = math.floor(ra); ray = _h(int(ia), 77); fr = ra - ia - .5; aw = abs(fr) * 6.28318 / 260 * r * px                        # rays: pale lines from the heart to the bark
            if ray > .35 and r > 6 * _h(int(ia), 78) * 60: v += .085 * ray * math.exp(-(aw / (1.0 + .09 * px)) ** 2) * (1 - .5 * plain)
            ck = th * 7 / 6.28318 + .035 * math.sin(r * .0021) + (.9 * (_vn(r * .05, 3.0) - .5) + .5 * (_vn(r * .4, 8.0) - .5)) / (r + 60); ic = math.floor(ck); hc = _h(int(ic), 31); fc = abs(ck - ic - .2 - .6 * _h(int(ic), 32)) * 6.28318 / 7 * r                          # drying cracks
            if hc > .42:
                op = (.12 + .0045 * r * hc) * min(max((r - 200 * _h(int(ic), 33)) / 300, 0.0), 1.0); c = min(max((op + .35 / px - fc) / (.5 / px + .05), 0.0), 1.0); v *= 1 - .88 * c; hgt -= c
            v += .10 * (_vn(X * .021 + seed, Y * .021) - .5) + .05 * (_vn(X * .13, Y * .13 + seed) - .5)
            gx = _vn(X * 2.2 + .15, Y * 2.2) - _vn(X * 2.2 - .15, Y * 2.2); v += .10 * gx * min(px / 20, 1.0)
            if scar >= 0:                                                                                         # one winter that never healed over
                ds = (q - scar); da = th * r
                if -1.5 < ds < 30: s = math.exp(-(da / (17 + ds * .1)) ** 4) * (1 if ds < 1 else math.exp(-(ds - 1) / 7)); v = v * (1 - .93 * s) 
            dx = (x - lx) / w; dy = (y - ly) / w; L = math.exp(-(dx * dx + dy * dy * 1.5) * 6.5) * 1.18 + .035
            if q < lit0 or q > lit1:
                o = min(abs(q - lit0) if q < lit0 else abs(q - lit1), 1.0); L *= 1 - (1 - dim) * o
            edg = min(max((rmax - r) * px / 3, 0.0), 1.0); bark = 1.0
            if rmax - r < 26: bark = .42 + .20 * _vn(th * 180, r * .5) 
            v = max((v - .10) * 1.12, .012) * L; g = 0.0
            if hotw > 0: g = math.exp(-((q - hot - .5) / hotw) ** 2 * (1 if hotw > .6 else 1))
            for c in range(3):
                z = pal[0, c] + (pal[1, c] - pal[0, c]) * v ** .85; z *= bark; z = z * (1 - .75 * g) + hotc[c] * g * (.35 + .8 * v); out[y, x, c] = z * edg
WOOD = np.array([[.008, .007, .008], [.98, .72, .48]], np.float32); BOG = np.array([[.006, .007, .008], [.62, .55, .47]], np.float32)
def rings(cx, cy, px, light=(W * .5, H * .42), pal=WOOD, hot=-1, hotw=0.0, hotc=(1.0, .50, .25), lit=(-1, 1e9), dim=.12, scar=-1, plain=0.0, rmax=1e9, seed=0.0, ssaa=1):
    s = ssaa; o = np.empty((H * s, W * s, 3), np.float32); _rings(o, RAD, INV, float(cx), float(cy), float(px * s), float(light[0] * s), float(light[1] * s), pal, float(hot), float(hotw), np.array(hotc, np.float32), float(lit[0]), float(lit[1]), float(dim), float(scar), float(plain), float(rmax), float(seed))
    if s > 1: o = cv2.resize(o, (W, H), interpolation=cv2.INTER_AREA)
    k = min(1.0, px / 14); o += (o - np.roll(o, (1, 2), (0, 1))) * (.55 * k); return np.maximum(o, 0, out=o)      # a low light across the cut, so every vessel has an edge
@functools.lru_cache(20000)
def at(i):
    """Distance from the pith to ring i, straight to the right."""
    g = float(np.interp(i, np.arange(len(RAD)), RAD)); R = g + 1e-3
    for _ in range(14): w = 1 + .030 * math.sin(.7) + .016 * math.sin(2.1) + .010 * math.sin(1.0) + .004 * math.sin(R * .002) + .0016 * math.sin(R * .004); R = (g - 2.2 * (_vn(R * .035 + 40, 0.0) - .5) - .34 * (_vn(R * .21, 0.0) - .5)) * w
    return R
