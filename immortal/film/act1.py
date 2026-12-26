"""One: a bird, a village, a man who stays thirty-eight."""
from shots import *; from rings import rings, at, RAD, N, ring, WOOD, BOG
import maps, lake; from shots import _xx, _yy
from maps import Map, HOME
ren = lambda shot, t: load_ren(shot, int(t * FPS))
@functools.lru_cache(4)
def load_ren(shot, n):
    d = f"{WORK}/ren/{shot}"; fs = _have(shot); n = min(fs, key=lambda q: abs(q - n)); return (cv2.imread(f"{d}/{n:05d}.png", cv2.IMREAD_COLOR)[..., ::-1] / np.float32(255)).astype(np.float32)
@functools.lru_cache(20)
def _have(shot): return tuple(int(f[:5]) for f in sorted(os.listdir(f"{WORK}/ren/{shot}")) if f.endswith(".png"))
def full(im): return im if im.shape[:2] == (H, W) else cv2.resize(im, (W, H), interpolation=cv2.INTER_CUBIC)

def bird(shot, D, s):
    from inter import inter; return full(inter(shot, s.k * D * FPS)).copy()
# ---- the museum
@shot(0)
def case(s): return bird("case", 14, s) * ss(s.t, .3, 4.5)
@shot(start(2) - .5)
def label(s): return bird("label", 9, s)
@shot(end(3) + 1.0)
def eye(s): return bird("eye", 6.5, s) * (1 - ss(s.t, s.d - .12, s.d))

# ---- title: the first ring
@shot(end(4) + .9)
def title(s):
    t = s.t; im = rings(0, 0, lerp(150, 118, ss(t, 1.2, s.d)), light=(W * .5, H * lerp(.30, .46, s.k)), ssaa=1); im *= ss(t, 1.2, 6.5) * .55; K = ink(); m = glow(W / 2, H / 2, 520, 3.2); im *= .22 + .78 * m if t > 0 else 1
    a = ss(t, 2.6, 4.2) * (1 - ss(t, s.d - 3.1, s.d - 1.7)); im *= 1 - .72 * a
    K.rise("WHAT IF YOU WERE IMMORTAL?", W / 2, H / 2 + 13, ss(t, 2.6, 5.4), 38, f="light", align="c", track=13, a=1 - ss(t, s.d - 3.1, s.d - 1.7)); return K.over(im)
@shot(start(5) - .8)
def first_ring(s):
    t = s.t; k = sss(s.k); px = lerp(118, 46, k); im = rings(lerp(0, 1.5, k), 0, px, light=(W * lerp(.5, .42, k), H * .46), hot=0, hotw=0, lit=(-1, lerp(.6, 2.6, ss(t, s.w(5, "winter"), s.d))), dim=.16); im *= .80 + .2 * ss(t, 0, 2); K = ink()
    w = s.w(5, "winter"); x = W / 2 + (0 - lerp(0, 1.5, k)) * px; y = H / 2; a = ss(t, w - .2, w + 1.0) * (1 - ss(t, s.d - 1.2, s.d - .2)); r = float(RAD[1]) * px * 1.02
    if a: K.line(x + r * .72, y - r * .72, x + r * .72 + 150, y - r * .72 - 150, 1.2, a=.8 * a); K.line(x + r * .72 + 150, y - r * .72 - 150, x + r * .72 + 150 + 60 * a, y - r * .72 - 150, 1.2, a=.8 * a); K.text("the winter before", x + r * .72 + 226, y - r * .72 - 142, 25, a=a, f="light")
    return K.over(im)

# ---- the village
@shot(start(6) - .9, 1.8)
def village(s):
    t = s.t; k = ss(t, s.w(6, "night") - 2.6, s.w(6, "underneath") + .5); sk = lake.blend("dawn", "night", k); z = 1.0 + .10 * s.k; return grade(lake.lake(t + 3, "village", sk, chop=lerp(.55, .8, k), clouds=.5 * (1 - k), smoke=.9 - .4 * k, cam=(-34 * (1 - s.k), 0, z)), "bronze")
@shot(start(7) - .7, 1.4)
def small_world(s):
    t = s.t; k = sss(t, .2, s.d - .2); p = math.exp(lerp(math.log(880), math.log(150), k)); m = Map(lerp(6.95, 7.25, k), lerp(46.93, 46.72, k), p); lit = m.light([(*HOME, 16 * (1 + .03 * math.sin(t)), ss(t, 0, 1.5))], t); im = m.base(lit, dim=lerp(.50, .42, k)); x, y = m.xy(*HOME); im += glow(x, y, 26) * np.array([1.0, .62, .28], np.float32) * .55 * flick(t); K = ink()
    a = ss(t, .8, 2.2); K.dot(x, y, 3.2, (255, 226, 180), a); u = s.w(7, "hundred"); r = 12.5 * p / 76.0; n = 200
    return grade(K.over(im), "bronze")

# ---- the newest the world had ever been
@shot(start(8) - .5, 1.0)
def bronze(s):
    im = pic("bronze", s, "bronze", (1.0, 1.07), .05, (0, 14), c=(.5, .55)); m = glow(W * .5, H * .62, 800); f = flick(s.t, .10); im *= (1 - .55 * m) + .55 * m * f; return motes(im, s.t, 70, .55, 8, (1.0, .55, .20), 60)
@shot(word(8, "bronze") - .35)
def blade(s): im = pic("blade", s, "bronze", (1.12, 1.04), .05, (20, -20)); g = ssa((_xx + _yy * .35), -500 + 3000 * s.k, 300 + 3000 * s.k) * (1 - ssa((_xx + _yy * .35), 300 + 3000 * s.k, 1000 + 3000 * s.k)); return im * (.62 + .60 * g[..., None])


# ---- the age chart
X0, Y0, SX, SY = 330, 868, 14.6, 7.9
cx_ = lambda yr: X0 + yr * SX
cy_ = lambda age: Y0 - age * SY
def _others():
    r = np.random.default_rng(6); o = []
    for i in range(30):
        b = r.uniform(-62, 58); L = r.choice([r.uniform(1, 7), r.uniform(28, 66)], p=[.36, .64]); o.append((b, L))
    return o
OTHERS = _others()
def chart(K, x, a=1.0, wife=0.0, kid=0.0, me=1.0, ticks=(), fan=1.0):
    """x: his age now. Apparent age against years; everyone climbs, he stops."""
    K.line(X0, Y0, X0 + 90 * SX, Y0, 1.0, SMOKE, .55 * a)
    for b, L in OTHERS:
        t0, t1 = max(b, 0), min(b + L, x)
        if t1 > t0:
            K.line(cx_(t0), cy_(t0 - b), cx_(t1), cy_(t1 - b), 1.4, ASH, .42 * a * fan)
            if b + L <= x: K.dot(cx_(b + L), cy_(L), 2.6, ASH, .55 * a * fan)
    wb, wl = 2.0, 59.0
    if wife > 0 and x > wb:
        t1 = min(wb + wl, x); K.line(cx_(wb), cy_(0), cx_(t1), cy_(t1 - wb), 2.0, BONE, .55 * a * wife)
        if x >= wb + wl: K.dot(cx_(wb + wl), cy_(wl), 4, BONE, .8 * a * wife)
    if kid > 0 and x > 24:
        t1 = min(24 + 61, x); K.line(cx_(24), cy_(0), cx_(t1), cy_(t1 - 24), 7, CLAY, .20 * a * kid, blur=5); K.line(cx_(24), cy_(0), cx_(t1), cy_(t1 - 24), 2.6, CLAY, a * kid)
        if x < 85: K.dot(cx_(t1), cy_(t1 - 24), 5, CLAY, a * kid)
        else: K.dot(cx_(85), cy_(61), 6.5, CLAY, a * kid)
    p = [(cx_(0), cy_(0)), (cx_(min(x, 36)), cy_(min(x, 36)))]
    if x > 36: p += [(cx_(36 + q), cy_(36 + 2 * (1 - math.exp(-q / 2)))) for q in np.linspace(0, x - 36, 24)[1:]]
    K.path(poly(p), 8, BONE, .16 * a * me, blur=6); K.path(poly(p), 2.8, BONE, a * me); K.dot(p[-1][0], p[-1][1], 5.5, BONE, a * me); K.dot(p[-1][0], p[-1][1], 16, BONE, .25 * a * me, blur=9)
    for q, k in ticks:
        if k > 0: K.line(cx_(q), Y0, cx_(q), Y0 + 10, 1.2, ASH, .8 * k * a); K.text(str(q), cx_(q), Y0 + 46, 27, ASH, k * a, "light", "c"); K.line(cx_(q), Y0 - 6, cx_(q), cy_(38) + 14, 1.0, ASH, .22 * k * a)
    return p[-1]
def paper(): im = black(); im += np.array([.020, .022, .026], np.float32) * (.55 + .8 * glow(W * .5, H * .5, 900)); return im
@shot(start(9) - 1.6, 1.0, "dip")
def compliment(s):
    t = s.t; ks = [(-9, 0), (0, 0), (s.w(9, "compliment"), 37.5), (s.w(10, "forty"), 40), (s.w(10, "fifty"), 50), (s.w(10, "sixty"), 60), (s.d, 64)]; ks = [(0, 2)] + ks[2:]; x = float(np.interp(t, [q[0] for q in ks], [q[1] for q in ks]))
    K = ink(); tk = [(v, ss(t, s.w(10, w) - .15, s.w(10, w) + .6)) for v, w in ((40, "forty"), (50, "fifty"), (60, "sixty"))]; h = chart(K, x, ss(t, 0, 1.4), ticks=tk)
    a = ss(t, .8, 1.8) * (1 - ss(t, s.d - 1.0, s.d - .3)); K.text("how old a man looks", X0, cy_(90) + 4, 26, ASH, .85 * a, "light"); K.text("years since he was born", X0 + 90 * SX, Y0 + 46, 26, ASH, .85 * a, "light", "r"); return K.over(paper())
@shot(start(11) - .5, .9)
def ice(s): im = pic("ice", s, "winter", (1.0, 1.08), .04, (0, 0), (10, -14), c=(.5, .62)); return snow(im, s.t, 380, .5, 50, 60)
@shot(start(12) - .7, 1.2)
def shore(s): im = pic("shore", s, "winter", (1.08, 1.02), .07, (34, -34)); im = mist(im, s.t, .22, (.72, .76, .80), .25, .9, 6); return snow(im, s.t + 20, 420, .55, 60, 66, 9)
@shot(start(13) - .9, 1.2, "dip")
def older(s):
    t = s.t; o = s.w(13, "older"); x = float(np.interp(t, [0, 1.2, o + .25, s.d], [52, 54, 62.0, 78])); K = ink(); chart(K, x, ss(t, 0, 1.0), kid=ss(t, .5, 1.6), fan=.55, wife=.9)
    a = ss(t, .9, 1.9); K.text("my daughter", cx_(24), Y0 + 46, 27, CLAY, a, "light", "c"); K.text("me", cx_(0), Y0 + 46, 27, BONE, a, "light", "c"); K.text("my wife", cx_(61) + 14, cy_(59) + 6, 27, ASH, a * ss(x, 60, 62), "light"); q = ss(t, o + .1, o + .5) * (1 - ss(t, o + .5, o + 2.6)); r = 14 + 60 * eo(t, o + .1, o + 2.4)
    if q: K.path(skia.Path().addCircle(cx_(62), cy_(38), r), 1.6, CLAY, q)
    return K.over(paper())
@shot(start(14) - .6, 1.2, "dip")
def hands(s): im = pic("hands", s, "bronze", (1.0, 1.10), .05, (0, 10), c=(.5, .55)); f = flick(s.t, .16) * (1 - .55 * ss(s.t, s.w(14, "mind"), s.d)); return im * f
# ---- the bird goes into the water
@shot(start(15) - 1.0, 1.8)
def posts(s): t = s.t; return grade(lake.lake(t + 40, "posts", "grey", chop=.35, clouds=.6, cam=(24 * (1 - s.k), 0, 1.0 + .13 * s.k)), "bronze")
@shot(word(15, "sink") - 1.1, .8)
def sink(s):
    t = s.t; from inter import inter; fg = inter("sink", s.k * 8 * FPS); a = fg[..., 3:]; c = fg[..., :3]
    v = _yy / H; bg = np.stack([.020 + .060 * (1 - v) ** 2, .055 + .125 * (1 - v) ** 1.6, .070 + .135 * (1 - v) ** 1.5], -1); n = slide(cloud(41, base=120), t * 5, 30 * math.sin(t * .1), 1.0)[..., None]; sh = np.exp(-((_xx - W * .5 - 260 * (slide(cloud(42, base=60), t * 14, 0, 1.6)[:1] * 2 - 1)) / 420) ** 2)[..., None] * (1 - v[..., None]) ** 1.3; bg = bg * (.65 + .7 * n) + sh * np.array([.05, .10, .10], np.float32); dk = 1 - .75 * ss(t, 2.5, s.d - .4)
    im = (bg * (1 - a) + c * (1 - .0)) .astype(np.float32) * dk; im = motes(im, t, 150, .25, 11, (.5, .75, .72), -9); return grade(im, "bronze") * (1 - ss(t, s.d - 1.0, s.d))

# ---- a question
@shot(start(16) - .7, .8, "dip")
def lane(s): im = pic("lane", s, "bronze", (1.0, 1.09), .08, (-16, 16), c=(.5, .5)); return mist(im, s.t, .25, (.60, .62, .62), .2, 1.0, 7)
STOPS = [(HOME, 12), ((8.55, 47.3), 15), ((9.9, 45.3), 13), ((11.3, 44.1), 12), ((12.0, 42.4), 15), ((14.9, 40.5), 12), ((19.9, 39.6), 14), ((23.0, 38.4), 15), ((25.4, 37.0), 11), ((27.6, 37.9), 14), ((28.2, 36.3), 12), ((30.2, 31.3), 15)]
@shot(start(17) - .8, 1.4)
def rule(s):
    t = s.t; tw_, tf, th = s.w(17, "twelve"), s.w(17, "fifteen"), s.w(17, "leave"); hop = [th - .1] + [th + 1.25 + i * (s.d - th - 2.3) / 10 for i in range(10)]; prog = sum(ss(t, h, h + (1.6 if i == 0 else .55)) for i, h in enumerate(hop)); prog = min(prog, len(STOPS) - 1.001)
    i = int(prog); f = prog - i; P = [q for q, _ in STOPS]; q = [lerp(P[i][j], P[i + 1][j], f) for j in (0, 1)]; z = ss(prog, .3, 9); m = Map(lerp(q[0] + .35, 18.6, z ** 2.6), lerp(q[1] - .05, 39.3, z ** 2.6), math.exp(lerp(math.log(330), math.log(47), z)))
    lit = m.light([(*p, lerp(26, 120, z), ss(prog, j - .4, j + .1)) for j, p in enumerate(P)], t); im = m.base(lit * .8, dim=.40); K = ink(); sc = lerp(1, .52, z)
    for j, (p, n) in enumerate(STOPS):
        x, y = m.xy(*p); c = 0 if j > prog + .02 else 99
        if j == 0: c = np.interp(t, [tw_ - .5, tw_ + 1.7, tf - .2, tf + .9], [0, 12, 12, 15]) if t < th else 15
        elif c: c = n * ss(prog, j - .05, j + .6)
        for u in range(int(c + .999)):
            a = clamp(c - u); K.path(skia.Path().addCircle(x, y, (7 + u * 6.4) * sc), 1.5 * max(.7, sc), BONE, a * (.85 - .03 * u) * (1 if j >= i else .7))
        if c: K.dot(x, y, 3.4 * max(.7, sc), BONE, 1)
        if j < i or (j == i and f > 0):
            x2, y2 = m.xy(*P[j + 1]); e = 1 if j < i else f; K.line(x, y, lerp(x, x2, e), lerp(y, y2, e), 1.6, BONE, .9)
    return grade(K.over(im), "bronze")
@shot(word(18, 'harbours') - 1.5, .6)
def harbour(s): return mist(pic("harbour", s, "bronze", (1.02, 1.08), .06, (26, -26)), s.t, .30, (.70, .70, .68), .2, .95, 8)
@shot(word(18, "armies") + .1)
def camp(s): im = pic("camp", s, "bronze", (1.10, 1.04), .04, (0, 0), (-10, 10)); return motes(im * flick(s.t, .05), s.t, 40, .5, 9, (1, .55, .2), 40)
@shot(word(18, "large") - .1)
def scaffold(s): return pic("scaffold", s, "bronze", (1.0, 1.07), .07, (0, 0), (40, -40))
@shot(word(18, "kings") - .3, .6)
def door(s): im = pic("door", s, "bronze", (1.0, 1.10), .06, c=(.5, .55)); return motes(im, s.t, 80, .22)
@shot(start(19) - .5, .8)
def workshop(s): im = pic("workshop", s, "bronze", (1.0, 1.12), .07, (-20, 26), c=(.58, .45)); return motes(im, s.t, 130, .3)

# ---- water
WORDS = [("ὕδωρ", "greek", 46, 236, 205), ("VTVR", "caps", 30, 232, 318), ("AQVA", "caps", 37, 250, 82), ("wato", "uncial", 32, 330, 262), ("wazzar", "uncial", 34, 338, 148), ("wazzer", "black", 38, 344, 20), ("ewe", "black", 40, 352, 338), ("acqua", "garamond", 40, 440, 232), ("aua", "garamond", 38, 446, 300), ("agua", "garamondi", 38, 452, 62), ("water", "caslon", 32, 452, 118), ("eau", "bodoni", 40, 548, 178), ("Wasser", "type", 32, 556, 2), ("water", "light", 32, 560, 322)]
@shot(start(20) - .9, 1.0, "dip")
def talking(s):
    t = s.t; im = paper() * .8; K = ink(); t1, t2 = s.p(21), s.e(21); cx, cy = W / 2, H / 2 - 6
    for i in range(7):                                                       # rings spread from a place where nothing is written
        r = ((t * 34 + i * 100) % 700); a = ss(r, 20, 160) * (1 - ss(r, 330, 700)) * .34 * ss(t, .3, 2); K.path(skia.Path().addCircle(cx, cy, r), 1.3, ASH, a)
    sq = .80; R = max(r for *_, r, _ in WORDS)
    for i, (w, f, z, r, an) in enumerate(WORDS):
        a0 = lerp(t1 + .3, t2 - 1.6, i / (len(WORDS) - 1)); a = ss(t, a0, a0 + 1.5) * (1 - .75 * ss(t, s.w(22, "last") - 1.0, s.w(22, "last") + 1.0)); g = math.radians(an + t * .55); K.text(w, cx + r * 1.28 * math.cos(g), cy + r * sq * math.sin(g) + z * .3, z, BONE, .92 * a, f, "c", blur=(1 - ss(t, a0, a0 + 1.5)) * 5)
    return K.over(im)
@shot(start(22) + .9, 2.2)
def ferry(s): im = pic("ferry", s, "dark", (1.0, 1.08), .06, (-24, 24), c=(.5, .5), sat=1.2); im = mist(im, s.t, .42, (.60, .63, .66), .15, 1.0, 9); return im * (1 - .9 * ss(s.t, s.w(22, "never", 0), s.d - .3))
