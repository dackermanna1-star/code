"""Two: Rome and after, the silver, the wives, Basel, the sky, the train, and what is left in a head."""
from shots import *; from shots import _xx, _yy; from rings import rings, at, RAD, N, ring, WOOD, BOG, INV, _vn
import maps, lake, sky as skies
from maps import Map, HOME, CITY
from act1 import ren, full, paper, _have
BUILT = {}
# ---- Rome
@functools.lru_cache(1)
def network():
    """Roads with the distance from Rome at which each begins, so they light outwards, and an order in which they go dark."""
    R = maps.roads(); L = {}; d = {"Roma": 0.0}; ln = lambda q: float(np.sum(np.hypot(np.diff(q[:, 0]) * .7, np.diff(q[:, 1]))))
    for _ in range(40):
        for a, b, q in R:
            l = ln(np.asarray(q, float))
            for u, v in ((a, b), (b, a)):
                if u in d and d[u] + l < d.get(v, 1e9): d[v] = d[u] + l
    o = []; r = np.random.default_rng(3)
    for a, b, q in R:
        q = np.asarray(q, float)
        if d.get(b, 1e9) < d.get(a, 1e9): a, b, q = b, a, q[::-1]
        da = d.get(a, 30); lat = q[:, 1].mean(); lon = q[:, 0].mean(); go = .9 * (lat - 41.9) / 13 + .35 * abs(lon - 13) / 20 + r.uniform(0, .35); o.append((a, b, q, da, da + ln(q), go))
    g = sorted(x[5] for x in o); return [(a, b, q, u, v, 1 - g.index(go) / len(o)) for a, b, q, u, v, go in o], d
def empire(t, reach, dark, cam, K, warm=1.0):
    net, d = network(); m = Map(*cam); mx_ = max(v for *_, v, _ in net); lit = []; act = {}
    for a, b, q, u, v, g in net:
        on = clamp((reach * mx_ - u) / (v - u)); al = 1 - ss(dark, g - .04, g + .02)
        for c, x in ((a, u), (b, v)):
            if reach * mx_ >= x: act[c] = max(act.get(c, 0), al * ss(reach * mx_, x, x + .05 * mx_))      # each town comes up like a lamp
    if reach * mx_ >= 0: act["Roma"] = max(act.get("Roma", 0), (1 - ss(dark, .97, 1.08)) * ss(reach, 0, .05))
    for c, al in act.items():
        if al > .02: lit.append((*CITY[c], 190 if c == "Roma" else 120, al))
    im = m.base(m.light(lit, t) * warm, dim=.26)
    for a, b, q, u, v, g in net:
        on = clamp((reach * mx_ - u) / (v - u)); al = 1 - ss(dark, g - .04, g + .02)
        if on <= 0 or al <= 0: continue
        p = poly([m.xy(*z) for z in q]); p = partial(p, on) if on < 1 else p; K.path(p, 5, (255, 206, 130), .20 * al, blur=4); K.path(p, 1.7, (250, 226, 184), .92 * al)
    for c, al in act.items():
        x, y = m.xy(*CITY[c]); K.dot(x, y, 3.4 if c != "Roma" else 5, (255, 236, 200), al)
    return m, im, act
@shot(start(23) - .9, 1.2, "dip")
def rome(s):
    t = s.t; K = ink(); w = s.w(23, "rome"); k = ss(t, 0, s.d); m, im, act = empire(t, ss(t, w - .1, s.d - .4) * 1.06 if t > w - .1 else -1, 0, (lerp(10.6, 8.6, k), lerp(43.2, 44.6, k), lerp(74, 47, k)), K); x, y = m.xy(*CITY["Roma"]); a = ss(t, w, w + .9); K.text("ROMA", x + 16, y + 34, 30, (250, 230, 195), a, "caps", track=5)
    x, y = m.xy(*CITY["Aventicum"]); a = ss(t, s.w(23, "stay") - .4, s.w(23, "stay") + .6); K.text("AVENTICVM", x - 18, y + 34, 28, (250, 230, 195), a, "caps", "r", track=5); return grade(K.over(im), "rome")
@shot(start(24) - .4, .9)
def street1(s): im = pic("street1", s, "rome", (1.0, 1.08), .025, (-7, 7), c=(.5, .5)); return motes(im, s.t, 70, .18, 4, (1, .9, .7))
@shot(word(24, "floors", off=True) - .1)
def walnut(s): im = pic("walnut", s, "rome", (1.0, 1.10), .06, (0, 0), (10, -16), c=(.5, .6)); return motes(im, s.t, 90, .24, 6, (1, .92, .7))
@shot(start(25) - 1.0, 1.4, "dip")
def fall(s):
    t = s.t; K = ink(); e = s.e(25); _, im, _ = empire(t + 30, 1.05, lerp(.0, 1.10, clamp((t - .9) / (s.d - 1.4)) ** 1.15), (lerp(8.6, 9.2, s.k), lerp(44.6, 43.6, s.k), lerp(47, 55, s.k)), K); return grade(K.over(im), "rome")
@shot(start(26) - .5, .9)
def street2(s): im = pic("street2", s, "dark", (1.02, 1.09), .03, (7, -7), c=(.5, .5)); return mist(im, s.t, .30, (.62, .66, .66), .2, 1.0, 6)
@shot(word(26, "pipe") - .5, .5)
def goats(s): im = pic("goats", s, "dark", (1.09, 1.02), .05, (-14, 14)); return mist(im, s.t + 50, .32, (.62, .66, .66), .2, 1.0, 7)
@shot(word(26, "winter") - .6, .7)
def window(s): im = pic("window", s, "winter", (1.0, 1.10), .07, c=(.5, .45)); return snow(im, s.t, 160, .34, 26, 34, 12)

# ---- silver
PLACES = [(7.55, 47.45), (4.6, 46.9), (9.6, 45.7), (12.1, 43.4), (2.1, 47.9), (6.4, 49.8), (10.9, 47.9), (14.6, 47.2), (0.6, 44.6), (13.2, 50.3), (5.4, 43.9)]
def cathedral(K, x, y, z, k, col=BONE):
    """The ground plan of a Gothic cathedral, drawn wall by wall."""
    P = lambda *q: poly([(x + u * z, y + v * z) for u, v in q]); L = []
    for v in (-1, 1): L += [P((-9, 2.9 * v), (1.4, 2.9 * v), (1.4, 5.2 * v), (4.6, 5.2 * v), (4.6, 2.9 * v), (6.4, 2.9 * v))]
    L += [P((-9, -2.9), (-9, 2.9))]; an = np.linspace(-math.pi / 2, math.pi / 2, 40); L.append(P(*[(6.4 + 2.9 * math.cos(q), 2.9 * math.sin(q)) for q in an])); L.append(P(*[(6.4 + 1.4 * math.cos(q), 1.4 * math.sin(q)) for q in an]))
    for q in np.linspace(-1.15, 1.15, 5): L.append(P(*[(6.4 + 2.9 * math.cos(q) + .85 * math.cos(q + w), 2.9 * math.sin(q) + .85 * math.sin(q + w)) for w in np.linspace(-1.4, 1.4, 16)]))
    for i, p in enumerate(L): K.path(partial(p, ss(k, .04 * i, .04 * i + .5)), 2.2, col, .9)
    c = [(-9 + 1.3 * i, 1.35 * v) for i in range(9) for v in (-1, 1)] + [(1.4, 1.35), (1.4, -1.35), (4.6, 1.35), (4.6, -1.35)] + [(5.7, 1.4), (5.7, -1.4)]
    for i, (u, v) in enumerate(c): K.dot(x + u * z, y + v * z, .16 * z * ss(k, .3 + .02 * i, .5 + .02 * i), col, .9)
    for i in range(9):                                                       # the vaults
        if i < 8: a = ss(k, .5 + .03 * i, .8 + .02 * i) * .32; u0, u1 = -9 + 1.3 * i, -9 + 1.3 * (i + 1); [K.line(x + p * z, y + q * z, x + r * z, y + w * z, 1.0, col, a) for p, q, r, w in ((u0, -1.35, u1, 1.35), (u0, 1.35, u1, -1.35), (u0, 1.35, u1, 2.9), (u0, 2.9, u1, 1.35), (u0, -1.35, u1, -2.9), (u0, -2.9, u1, -1.35))]
@shot(start(27) - .9, 1.0, "dip")
def silver(s):
    t = s.t; b, e2 = s.w(28, "buried"), s.w(28, "two"); ca = s.w(28, "one") - .2; k = sss(t, ca, s.w(28, "cathedral") + 1.0); x0, y0 = PLACES[0]; m = Map(lerp(8.0, x0, k), lerp(46.9, y0, k), math.exp(lerp(math.log(92), math.log(1500), k)) * (1 + .05 * s.k)); im = m.base(np.zeros((H, W), np.float32) + .25, dim=.34 - .1 * k); im *= lerp(.3, 1, ss(t, .5, 3.0)); K = ink(); cool = (206, 214, 224)
    for i, p in enumerate(PLACES):
        x, y = m.xy(*p); a = ss(t, b + .0 + i * .17, b + .35 + i * .17); f = i in (4, 7) and t > e2 - .4; q = ss(t, e2 - .35, e2 + .5) if i in (4, 7) else 0; al = a * (1 - .0 * k); r = 11 + 26 * (1 - a) * (a > 0)
        if a <= 0 or abs(x) > 4000 or abs(y) > 4000: continue
        K.path(skia.Path().addCircle(x, y, r), 1.8, cool, al)
        if i not in (4, 7) or q < 1: K.line(x - 5, y - 5, x + 5, y + 5, 1.6, cool, al * (1 - q)); K.line(x - 5, y + 5, x + 5, y - 5, 1.6, cool, al * (1 - q))
        if q: K.dot(x, y, 7 * q, cool, q); K.dot(x, y, 22, cool, .35 * q, blur=12)
    x, y = m.xy(x0, y0); c = s.w(28, "cathedral"); kk = ss(t, c - .6, s.d - .7)
    if kk: cathedral(K, x - 1.2 * 46, y, lerp(38, 46, s.k), kk)
    return grade(K.over(im), "dark")

# ---- four gods
@shot(start(29) - .4, .6)
def spring(s): im = pic("spring", s, "bronze", (1.0, 1.05), .05); return mist(im, s.t, .22, (.55, .62, .60), .3, 1, 6)
@shot(word(29, "bull") - .35)
def bull(s): im = pic("bull", s, "rome", (1.05, 1.0), .05, (14, -14)); return im * flick(s.t, .12)
@shot(word(29, "several") - .15)
def emperor(s): return pic("emperor", s, "dark", (1.0, 1.05), .05, (-12, 12))
@shot(word(29, "carpenter") - .5)
def cross(s): im = pic("cross", s, "dark", (1.0, 1.07), .05, c=(.5, .45)); return motes(im, s.t, 90, .26)

# ---- nine times
@shot(start(30) - .8, 1.0, "dip")
def nine(s): from act1 import bird; return grade(bird("rings9", 13, s), "dark", sat=1.4)
@shot(word(30, "other") - .5, .8)
def things(s): im = pic("things", s, "dark", (1.0, 1.10), .06, c=(.5, .55)); return motes(im, s.t, 90, .24)
@shot(start(31) - 1.0, 1.4, "dip")
def grief(s):
    """The dark disc never changes. The light around it is what there is of him."""
    t = s.t; a, b = s.w(31, "smaller"), s.w(31, "smaller", 1); R0 = 196; k = ss(t, .6, s.w(31, "same") + .4) * 0; q = sss(t, s.w(31, "you") - .8, s.d - .6); R = lerp(452, 201, q); cx, cy = W / 2, H / 2; d = np.sqrt((_xx - cx) ** 2 + (_yy - cy) ** 2); n = slide(cloud(71, base=110, octs=6), t * 2.2, t * .8, 1.2)
    disc = 1 - ssa(d, R - 1.5, R + 1.5); hole = ssa(d, R0 - 1.5, R0 + 1.5); lum = (.76 + .20 * n) * (1 - .35 * (d / R).clip(0, 1) ** 5); halo = np.exp(-np.maximum(d - R, 0) / lerp(60, 110, q)) * (.30 + .10 * q) * ssa(d, R0 - 1, R0 + 1); im = (disc * lum * hole + halo * (1 - disc))[..., None] * np.array([1.0, .93, .82], np.float32) * .80; im *= ss(t, 0, 1.8); return im.astype(np.float32) * (1 - ss(t, s.d - .9, s.d) * .0)

# ---- two hundred years
def numeral(y): return "".join(["", "M", "MM"][y // 1000] + ["", "C", "CC", "CCC", "CD", "D", "DC", "DCC", "DCCC", "CM"][y // 100 % 10] + ["", "X", "XX", "XXX", "XL", "L", "LX", "LXX", "LXXX", "XC"][y // 10 % 10] + ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"][y % 10])
@shot(start(32) - .9, 1.2, "dip")
def nobody(s):
    t = s.t; a, b = s.w(32, "about") - .4, s.d - 1.6; i = lerp(2147, 2357, sss(t, a, b) * .92 + .08 * clamp(t / s.d)); px = 25; im = rings(at(i), 0, px, light=(W * .5, H * .5), pal=BOG, ssaa=1); im = grade(im, "winter", .85); K = ink(); c = at(i)
    for j in range(int(i) - 48, int(i) + 49):                                # where a name would go
        if j % 6 == 0 and j < 2355:
            x = W / 2 + (at(j + .5) - c) * px; q = j // 6; up = 1 if q % 2 else -1; h_ = (150, 235, 320)[(q // 2) % 3]; f = ss(abs(x - W / 2), 940, 640) * ss(t, .4, 1.6); y1 = H / 2 - up * h_; w_ = 74 + (q * 37) % 60; K.line(x, H / 2, x, y1, 1.2, BONE, .6 * f); K.line(x, y1, x + w_, y1, 1.6, BONE, .85 * f); K.dot(x, H / 2, 3, BONE, .9 * f)
    return K.over(im)

# ---- Basel
@shot(start(33) - 2.4, 1.6)
def year1349(s):
    t = s.t; im = rings(at(2357), 0, lerp(25, 46, s.k), light=(W * .5, H * .5), pal=BOG, hot=2357, hotw=.5 * ss(t, .2, 1.2), hotc=(.95, .93, .90)); im = grade(im, "winter", .7); K = ink(); a = ss(t, .8, 1.8); K.rise("M · CCC · XLIX", W / 2 + 64, 300, ss(t, .7, 2.0), 66, f="black"); return K.over(im)
@shot(start(33) + .5, 1.0)
def basel(s): im = pic("basel", s, "winter", (1.0, 1.09), .06, (-22, 22), c=(.5, .45)); im = mist(im, s.t, .30, (.62, .66, .72), .3, 1, 7); return snow(im, s.t, 330, .42, 24, 48)
@shot(start(34) - .5)
def well(s): im = pic("well", s, "winter", (1.0, 1.07), .06, c=(.5, .55)); return snow(im, s.t, 260, .42, 14, 42, 21)
@shot(start(35) - .6, 1.0)
def island(s): im = pic("island", s, "winter", (1.04, 1.12), .05, (20, -20), c=(.5, .55)); im = mist(im, s.t, .34, (.58, .62, .68), .25, .95, 8); return snow(im, s.t, 240, .36, 34, 46, 22)
@shot(start(36) - .8, .8)
def tools(s): return pic("tools", s, "winter", (1.0, 1.08), .05, (0, 0), (12, -12), c=(.5, .5), gain=.95)
@shot(start(37) - .7, .9)
def house(s): im = pic("house", s, "winter", (1.0, 1.10), .05, c=(.5, .52), gain=.92); im = snow(im, s.t, 520, .55, 10, 40, 23); return im
@shot(end(37) + 3.0)
def nothing(s): return black()
@shot(end(37) + 5.6)
def scar(s):
    t = s.t; im = rings(at(2357) + lerp(-1.2, .8, s.k), lerp(-2.0, 1.0, s.k), lerp(30, 54, sss(s.k)), light=(W * lerp(.34, .56, s.k), H * .5), pal=BOG, scar=2357); return grade(im, "winter", .92) * ss(t, 0, 2.4)
@shot(start(39) - .9, 1.0, "dip")
def pit(s): im = pic("pit", s, "winter", (1.0, 1.08), .06, (-18, 18), c=(.5, .55), gain=.95); return mist(im, s.t, .30, (.60, .58, .56), .3, 1, 6)
NAMES = "Agnes,Heinrich,Else,Cuntz,Greda,Johannes,Verena,Burkart,Ennelin,Walther,Katherina,Rudolf,Metzi,Ulrich,Margaretha,Peter,Clara,Hugo,Anna,Dietrich,Gisela,Werner,Mechthild,Niklaus,Adelheid,Jakob,Elsbeth,Konrad,Bertha,Claus,Ita,Hartmann,Guta,Lienhart,Sophia,Otto,Beli,Wernli,Judenta,Hemma".split(",")
@shot(word(39, "names") - 1.5, .9)
def names(s):
    t = s.t; im = black() + np.array([.012, .013, .017], np.float32); K = ink(); r = np.random.default_rng(12); w = s.w(39, "names"); order = r.permutation(35)
    for j in range(35):
        c, q = j % 5, j // 5; x = 330 + c * 315 + r.uniform(-22, 22); y = 196 + q * 122; o = int(np.where(order == j)[0][0]); t0 = w - .3 + o * (s.d - w - 1.6) / 35; lost = (o * 13) % 6 == 5; k = ss(t, t0, t0 + .9); a = ss(t, .2, 1.4) * .10 + k * (.0 if lost else .84)
        if lost: K.line(x - 60, y - 10, x + 60, y - 10, 1.4, ASH, .30 * k)      # not all of them could answer
        else: K.text(NAMES[j], x, y, 44, (236, 226, 206), a, "black", "c")
    return K.over(im * 1.0)

# ---- the sky moves
@shot(start(40) - 1.6, 2.2, "dip")
def stars(s):
    t = s.t; b = s.w(40, "boy"); tr = lerp(0, 70, sss(t, s.w(40, "moves") - .5, s.d + 3)) + 2; im, _ = skies.sky(-1008, 20 + tr, tr, W * .5, H * .44, 24, 1.0); im = im * ss(t, 0, 2.5); v = _yy; ridge = lake_ridge(); im = im * (1 - ridge[..., None]) + ridge[..., None] * np.array([.004, .006, .010], np.float32); K = ink(); a = ss(t, s.w(40, "dark") - .5, s.w(40, "dark") + .8) * (1 - ss(t, s.d - 1.4, s.d - .4))
    K.path(skia.Path().addCircle(W * .5, H * .44, 34 + 3 * math.sin(t)), 1.3, BONE, .75 * a); return K.over(im)
@functools.lru_cache(1)
def lake_ridge():
    x = np.arange(W); r = np.random.default_rng(2); h_ = 960 + sum(a * np.sin(x / b + c) for a, b, c in ((26, 310, 1), (14, 122, 2), (6, 47, .5))); t_ = np.zeros(W)
    for _ in range(260): c = r.uniform(0, W); hh = r.uniform(10, 38); t_ = np.maximum(t_, hh * np.clip(1 - np.abs(x - c) / (hh * .22), 0, 1))
    return cv2.GaussianBlur((_yy > (h_ - t_)[None]).astype(np.float32), (0, 0), .8)
@shot(start(41) - .7, 1.6)
def polaris(s):
    t = s.t; k = sss(t, .6, s.w(41, "down") + .8); y = lerp(-1008, 2026, k); tr = lerp(70, 26, ss(t, 0, 2.5)) ; im, (x, yy, d) = skies.sky(y, 90 + 9 * t, 7, W * .5, H * .44, 24, .9); ridge = lake_ridge(); im = im * (1 - ridge[..., None]) + ridge[..., None] * np.array([.004, .006, .010], np.float32); im += glow(x, yy, 30) * np.array([.7, .78, 1.0], np.float32) * .55 + glow(x, yy, 7) * .9; K = ink(); a = ss(t, .5, 1.5); K.path(skia.Path().addCircle(W * .5, H * .44, 34), 1.3, BONE, .75 * a); K.text("Polaris", x + 26, yy + 9, 26, BONE, a * .9 * (1 - ss(k, .86, .97)), "garamondi"); K.text("the still point of the sky", W * .5, H * .44 - 58, 24, ASH, a * .9, "garamondi", "c"); return K.over(im) * (1 - ss(t, s.d - .8, s.d) * .0)

# ---- faster than a horse
@shot(start(42) - 1.0, 1.2, "dip")
def rider(s): im = pic("rider", s, "winter", (1.12, 1.03), .05, (24, -24), c=(.5, .55)); im = mist(im, s.t, .28, (.70, .72, .74), .3, 1, 9); return snow(im, s.t, 160, .3, 46, 40, 31)
@shot(start(43) - .5)
def rails(s): t = s.t; k = ss(t, 0, s.d); im = pic("rails", s, "steam", (1.0, 1.16), .10, c=(.5, .50)); im = mist(im, t, .5, (.80, .77, .70), .05, 1, 40, 5, 1.4); K = ink(); K.rise("Zürich, August 1847", 118, 150, ss(t, .7, 2.2), 38, f="bodoni", col=(52, 46, 38), a=1 - ss(t, s.d - .7, s.d - .1)); return K.over(im)
def _hills(seed, base, amp, L, x0, w=W + 8, step=8):
    X = np.arange(-8, w, step) + x0; r = np.random.default_rng(seed); y = np.zeros(len(X))
    for k in range(5): y += amp * .55 ** k * np.sin(X / (L * .52 ** k) + r.uniform(0, 6.28))
    return base - y
def _strip(K, seed, base, amp, L, x0, col):
    y = _hills(seed, base, amp, L, x0); p = skia.Path(); p.moveTo(-8, H); [p.lineTo(-8 + 8 * i, float(v)) for i, v in enumerate(y)]; p.lineTo(W + 8, H); p.close(); K.path(p, col=col, a=1, fill=True)
VILL = [("Altstetten", "Heinrich"), ("Schlieren", "Jakob"), ("Dietikon", "Melchior")]
@shot(word(43, "less") - .8, .5)
def train(s):
    t = s.t; tw0 = s.w(43, "passed"); T3 = [tw0 + .25, lerp(tw0, s.w(43, "names"), .55) + .2, s.w(43, "names") + .15]; v = 520 * ss(t, -2, 2.5); X = 520 * (t + .0); B = np.zeros((H, W, 3), np.float32); g = (_yy / H)[..., None]; B += np.array([.80, .74, .62], np.float32) * (1 - g * .35); K = ink(); shake = 1.6 * math.sin(t * 23) + 1.1 * math.sin(t * 37 + 1)
    _strip(K, 1, 520, 46, 620, X * .05, (186, 176, 154)); _strip(K, 2, 590, 40, 420, X * .13, (160, 152, 134)); B = K.over(B); B = cv2.GaussianBlur(B, (0, 0), 3); K = ink(); _strip(K, 3, 668, 20, 380, X * .42, (118, 113, 100))
    lab = []
    for i, tv in enumerate(T3):
        x = W * .50 + (tv + .75 - t) * 520 * .42 * 2.0; r = np.random.default_rng(40 + i)
        if -700 < x < W + 700:
            y0 = 690
            for q in range(9): u = (q - 4) * 74 + r.uniform(-16, 16); w_, h_ = r.uniform(58, 86), r.uniform(40, 62); c = (96, 91, 81) if q % 2 else (88, 84, 75); K.path(poly([(x + u - w_ / 2, y0 + 30), (x + u - w_ / 2, y0 - h_ * .5), (x + u, y0 - h_ * 1.25), (x + u + w_ / 2, y0 - h_ * .5), (x + u + w_ / 2, y0 + 30)]), col=c, fill=True)
            K.path(poly([(x - 17, y0 + 20), (x - 17, y0 - 128), (x, y0 - 236 - 14 * i), (x + 17, y0 - 128), (x + 17, y0 + 20)]), col=(82, 78, 70), fill=True); lab.append((i, x, y0 - 236 - 14 * i))
    B = K.over(B); B = cv2.blur(B, (9, 1)); K = ink(); _strip(K, 4, 800, 16, 300, X * 1.1, (84, 80, 70)); r = np.random.default_rng(9)
    for i in range(60):
        x = (i * 173 + r.uniform(-60, 60) - X * 1.5) % 5200 - 400; h_ = r.uniform(70, 190); K.path(skia.Path().addOval(skia.Rect.MakeLTRB(x - h_ * .3, 800 - h_, x + h_ * .3, 815)), col=(66, 63, 55), fill=True)
    F = K.over(np.zeros((H, W, 3), np.float32) - 1); m = (F[..., :1] >= 0).astype(np.float32); F = cv2.blur(np.maximum(F, 0), (41, 1)); m = cv2.blur(m, (41, 1))[..., None]; B = B * (1 - m) + F; near = ((np.floor((_xx + X * 5.2) / 1500) * 1500 - X * 5.2 + 1500 - _xx) < 40).astype(np.float32); near = cv2.blur(near, (181, 1))[..., None] * .5; B = B * (1 - near) + near * .12
    K = ink()
    for i, x, y in lab:
        a = ss(x, W * .80, W * .66) * (1 - ss(x, W * .36, W * .24)); K.line(x, y - 14, x, y - 74, 1.3, (52, 46, 38), a); K.text(VILL[i][0], x, y - 128, 40, (46, 40, 33), a, "bodoni", "c"); K.text(VILL[i][1], x, y - 90, 28, (92, 82, 66), a, "garamondi", "c")
    B = K.over(B); wx = .5 * (1 - np.clip((np.abs(_xx - W / 2) - 770) / 1, 0, 1)); d = np.maximum(np.abs(_xx - W / 2) - 690, 0) ** 2 + np.maximum(np.abs(_yy - 500 - shake) - 330, 0) ** 2; win = 1 - ssa(np.sqrt(d), 78, 82); rim = np.exp(-((np.sqrt(d) - 92) / 9) ** 2) * .10 * (1 - win); wood = (.030 + .018 * slide(cloud(81, base=70), 0, 0)) ; fr = wood[..., None] * np.array([1.0, .78, .58], np.float32) + rim[..., None] * np.array([1.0, .85, .62], np.float32); refl = glow(W * .70, 430, 300) * .05
    im = B * win[..., None] * (1 + 0) + fr * (1 - win[..., None]) + refl * win[..., None]; return grade(im.astype(np.float32), "steam") * ss(t, 0, .3)

# ---- the lakes fell
@shot(start(44) - .6, 1.2)
def mud(s):
    im = grade(lake.lake(s.t + 9, "mud", "white", chop=.35, clouds=.5, cam=(-30 + 60 * s.k, 0, 1.03 + .10 * s.k)), "steam", sat=.8); K = ink(); K.rise("1854", 118, 150, ss(s.t, 1.0, 2.2), 38, f="bodoni", col=(52, 46, 38), a=1 - ss(s.t, 5.5, 6.8)); return K.over(im)
@shot(start(45) - .6, 1.0)
def plate(s):
    """The frontispiece of 1866, seen the way he stood in front of it: closer, and closer, and then nothing comes."""
    t = s.t; c = s.p(46); im0 = Still.get("keller1866", sharp=.2) if False else keller(); k = sss(t, 0, s.d); z = lerp(.92, 1.62, k); w_ = im0.shape[1] / z; cxp, cyp = lerp(.5, .43, k) * im0.shape[1], lerp(.53, .55, k) * im0.shape[0]; h_ = w_ * H / W; M = np.float32([[w_ / W, 0, cxp - w_ / 2], [0, w_ / W, cyp - h_ / 2]]); im = cv2.warpAffine(im0, M, (W, H), flags=cv2.INTER_AREA | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE); g = np.array([.80, .755, .66], np.float32) * (.93 + .07 * slide(cloud(90, base=8), 0, 0)[..., None])
    n = slide(cloud(91, base=60, octs=6), 0, 0); q = ss(t, c - 1.2, s.d - .8); mk = ssa(q * 1.5 - n, -.02, .40)[..., None]; im = im * (1 - mk) + g * mk * .93; im *= (.45 + .45 * glow(W * .5, H * .5, 1150, 3)); return grade(im.astype(np.float32), "steam") * ss(t, 0, .4)
@functools.lru_cache(1)
def keller():
    im = load("keller1866"); im = im[:int(im.shape[0] * .965)]; s = 2600 / im.shape[1]; return cv2.resize(im, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)

# ---- a head is only the size of a head
@njit(parallel=True, cache=True, fastmath=True)
def _head(out, RADS, cx, cy, R, now, span):
    """A disc that cannot grow: the newest years come in at the rim and press the old ones into the dark in the middle."""
    from_ = 0
    for y in prange(out.shape[0]):
        for x in range(out.shape[1]):
            X, Y = x - cx, y - cy; th = math.atan2(Y, X); r = math.sqrt(X * X + Y * Y) * (1 + .018 * math.sin(th + .7) + .010 * math.sin(3 * th + 1) + .006 * math.sin(5 * th)); u = r / R
            if u < 1:
                age = span * .56 * (1 / max(u, .012) ** 1.6 - 1); q = now - age; n = int(max(q, 0)); f = q - math.floor(q); w_ = RADS[n % 3000 + 1] - RADS[n % 3000]; dens = span * .56 * 1.6 / max(u, .012) ** 2.6 / R
                e = math.exp(-((1 - f) / .30) ** 2) + .35 * math.exp(-(f / .22) ** 2); v = .84 - .62 * e + .16 * (w_ - 1) * (1 - e) + .05 * (_vn(th * 260, q * 3.0) - .5); s_ = min(max((dens - .16) / .55, 0.0), 1.0); v = v * (1 - s_) + .60 * s_; lit = math.exp(-(age / (span * 1.05)) ** 1.25); L = (.035 + .95 * lit) * v * min(1.0, (1 - u) * R / 1.5)
                out[y, x, 0] = L * .98; out[y, x, 1] = L * .77; out[y, x, 2] = L * .54
@shot(start(47) - .9, 1.2, "dip")
def head(s):
    t = s.t; im = black() + np.array([.012, .013, .016], np.float32); p = s.w(47, "pouring") - 1.2; now = 500 + 14 * t + 1100 * sss(t, s.w(47, "one") - .4, s.d + 1.5); _head(im, RAD, W / 2, H / 2, lerp(388, 404, s.k), float(now), 80.0); return grade(im * ss(t, 0, 1.5), "none")
@shot(start(48) - .5, .9)
def codex(s): im = pic("codex", s, "steam", (1.0, 1.14), .05, (0, 0), (0, 0), c=(.5, .5)); return im * flick(s.t, .07)
@shot(start(49) - .8, 1.4)
def fading(s):
    """The village from the beginning. It goes, one house at a time, and the water stays."""
    t = s.t; a, b = s.w(49, "remember") - 1.0, s.d - 1.6; n = slide(cloud(17, base=60), 0, 0); houses = [130, 385, 610, 850, 1105, 1300]; f = np.ones((H, W), np.float32); order = [2, 5, 0, 3, 1, 4]
    seg = np.digitize(_xx + (n - .5) * 60, [262, 500, 735, 985, 1215, 1420]); m = np.zeros((H, W), np.float32)
    for i in range(7):
        j = order.index(i) if i < 6 else 6; t0 = lerp(a, b - 1.4, j / 6); m = np.where(seg == i, 1 - ss(t, t0, t0 + 2.2), m)
    m = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 38); return grade(lake.lake(t + 60, "village", lake.blend("dawn", "white", ss(t, 0, s.d)), chop=.45, clouds=.5, smoke=0, fade=m, cam=(-34, 0, 1.0 + .05 * s.k)), "bronze", sat=lerp(1, .25, ss(t, a, s.d)))
@shot(start(50) - .8, 1.2, "dip")
def eighty(s):
    t = s.t; w = s.w(50, "eighty"); k = ss(t, w - .9, w + .9); px = lerp(.150, .168, s.k); im = rings(0, 0, px, light=(W * .5, H * .5), rmax=float(RAD[N]), lit=(lerp(-1, N - 80, k), 1e9), dim=lerp(1.0, .10, k), ssaa=2); im = grade(im, "none", lerp(.95, 1.25, k)) * ss(t, 0, 1.2); K = ink(); return K.over(im)
# ---- the sentence
@shot(start(51) - .9, 1.6, "dip")
def dark_water(s): return grade(lake.lake(s.t + 90, None, "night", chop=.7, clouds=0, cam=(0, -40 * s.k, 1.05)), "winter", gain=lerp(.9, .35, ss(s.t, s.w(51, "sentence") - 1, s.d)))
SENT = [("ΘΥΓΑΤΗΡ ΗΝ ΜΟΙ", "ΟΥΚ ΕΔΥΝΑΤΟ ΚΑΘΕΥΔΕΙΝ", "ΟΡΝΙΝ ΑΥΤΗΙ ΕΠΟΙΗΣΑ", "greek", 52), ("FILIA MIHI ERAT", "DORMIRE NON POTERAT", "AVEM EI FECI", "caps", 46), ("Ih habeta eina tohter", "Siu ni mahta slafan", "Ih mahhota iru einan fogal", "uncial", 46), ("Ich hate eine tohter", "Si enmohte niht slafen", "Ich machete ir einen vogel", "black", 60), ("J’avois une fille", "Elle ne pouvoit dormir", "Je lui fis un oiseau", "caslon", 48), ("Ich hatte eine Tochter", "Sie konnte nicht schlafen", "Ich machte ihr einen Vogel", "type", 46), ("I had a daughter", "She couldn’t sleep", "I made her a bird", "light", 50)]
@shot(start(52) - 1.0, 1.0, "dip")
def sentence(s):
    t = s.t; im = black() + np.array([.012, .013, .016], np.float32); K = ink(); e = s.e(52) + .5; n = len(SENT); t0 = .8; dt = (e - t0) / (n - 1); i = min(n - 1, max(0, int((t - t0) / dt))) if t < e else n - 1; f = (t - t0) / dt - i if i < n - 1 else 9; nm = s.w(53, "name"); g = s.w(53, "century")
    def put(j, a, blur=0):
        l0, l1, l2, fo, z = SENT[j]; gw = lerp(210, 0, clamp((j - 1.0) / 3.2)); w0 = tw(l0, fo, z); y = 430; dots = "." if fo not in ("greek", "caps") else ""; x = W / 2 - (w0 + (gw + 26 if gw > 4 else 0)) / 2; K.text(l0 + (dots if gw < 4 else ","[:1] if dots else ""), x, y, z, BONE, a, fo, blur=blur)
        if gw > 4: x1 = x + w0 + 26; K.text({0: "", 1: ""}.get(j, ""), x1, y, z, CLAY, a, fo); K.path(skia.Path().addRoundRect(skia.Rect.MakeLTRB(x1, y - z * .62, x1 + gw, y + z * .10), 5, 5), col=CLAY, a=.55 * a * (gw / 210), blur=lerp(15, 5, gw / 210), fill=True)
        K.text(l1 + dots, W / 2, y + 100, z, BONE, a, fo, "c", blur=blur); K.text(l2 + dots, W / 2, y + 200, z, BONE, a, fo, "c", blur=blur)
    if i < n - 1:
        q = ss(f, .72, 1.0); put(i, ss(t, 0, .8) * (1 - q), q * 6); put(i + 1, q, (1 - q) * 6)
    else:
        op = ss(t, nm - .3, nm + .9); l0, l1, l2, fo, z = SENT[-1]; out = 1 - ss(t, s.d - 2.6, s.d - .9); w0 = tw(l0, fo, z); gap = 250 * op; x = W / 2 - (w0 + gap) / 2; K.text(l0 + ("," if op > .5 else "."), x, 430, z, BONE, out, fo); K.text(".", x + w0 + gap - 0, 430, z, BONE, op * out, fo) if op > .5 else None
        if op: K.line(x + w0 + 26, 436, x + w0 + 26 + (gap - 40) * op, 436, 1.6, CLAY, .9 * op * out)
        K.text(l1 + ".", W / 2, 530, z, BONE, out, fo, "c"); K.text(l2 + ".", W / 2, 630, z, BONE, out, fo, "c")
    return K.over(im)
