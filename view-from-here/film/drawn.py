"""Drawn scenes: everything in the film that is a line, a dot or a diagram. f = scene(t, d, q): t seconds into the shot, d its length, q(passage, word) a cue in the shot's own time."""
from stage import *
from stage import _pp
CORAL, TEAL, VIOLET, RUST = (.96, .45, .36), (.25, .78, .72), (.62, .46, .92), (.85, .36, .12)
rnd = np.random.default_rng


# ------------------------------------------------------------------ things that grow: every stroke knows when it is born
class Growth:
    """segs: rows of x0, y0, x1, y1, width, t0, t1 (frame pixels, seconds). mask(t) is the drawing so far, anti-aliased."""
    def __init__(s, segs, ss=2):
        s.T = np.full((H * ss, W * ss), 1e9, np.float32); s.ss = ss
        for x0, y0, x1, y1, w, a, b in segs:
            n = max(1, int(math.hypot(x1 - x0, y1 - y0) / 6))
            for i in range(n):
                p, q = i / n, (i + 1) / n; cv2.line(s.T, (int((x0 + (x1 - x0) * p) * ss), int((y0 + (y1 - y0) * p) * ss)), (int((x0 + (x1 - x0) * q) * ss), int((y0 + (y1 - y0) * q) * ss)), float(a + (b - a) * p), max(1, int(round(w * ss))))
    def mask(s, t, soft=.18): m = np.clip((t - s.T) / soft, 0, 1); return cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA)
def ink(f, m, col=BONE, a=1.0, g=0.0, gs=6):
    over(f, col, np.clip(m, 0, 1), a)
    if g: f += cv2.GaussianBlur(m, (0, 0), gs)[..., None] * np.float32(col) * g * a
    return f


# ------------------------------------------------------------------ 1. the hill, as a drawing that turns into a picture
# strokes traced over the painting hill_now, in its own 1536 x 864 pixels
FARBANK = [(690, 345), (742, 350), (792, 372), (745, 396), (692, 425), (682, 450), (720, 475), (800, 500), (900, 525), (1000, 545), (1150, 575), (1300, 605), (1536, 650)]
NEARBANK = [(330, 470), (480, 495), (600, 520), (700, 545), (850, 570), (930, 600), (1100, 640), (1250, 690), (1400, 725), (1536, 755)]
HILLTOP = [(0, 575), (95, 580), (250, 590), (400, 610), (560, 625), (700, 640), (800, 664), (900, 682), (1050, 700), (1200, 735), (1350, 762), (1536, 790)]
SEAT = 430
BENCH = [[(252, 592), (598, 660), (600, 697), (256, 628), (252, 592)], [(254, 610), (599, 678)], [(322, 652), (617, 715), (560, 765), (322, 698), (322, 652)], [(322, 668), (597, 733)], [(322, 683), (578, 750)], [(290, 604), (290, 640), (299, 752), (321, 748), (312, 612)], [(505, 645), (506, 690), (502, 820), (529, 822), (526, 652)], [(529, 800), (584, 757)]]
BLOCKS = [(915, 450, 70, 40), (1035, 465, 75, 50), (1122, 478, 92, 50), (1188, 495, 98, 60), (1268, 508, 112, 66), (1370, 530, 148, 78), (875, 395, 85, 20), (962, 393, 126, 38), (1042, 402, 184, 28), (1176, 420, 142, 34), (1320, 442, 84, 22), (1428, 436, 108, 42), (1272, 376, 138, 42), (1402, 380, 134, 56), (755, 418, 60, 40), (838, 420, 118, 50)]
def _curve(p, n=90): p = np.array(p, float); k = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))]); u = np.linspace(0, k[-1], n); from scipy.interpolate import PchipInterpolator as C_; return np.stack([C_(k, p[:, 0])(u), C_(k, p[:, 1])(u)], 1)
@functools.lru_cache(1)
def _pen():
    """Six drawings, each with its strokes born from zero onwards."""
    r = rnd(6); out = {k: [] for k in ("hill", "river", "bench", "tree", "city")}
    def stroke(k, p, t0, dur, w=1.3): p = np.array(p, float) * 1.25; n = len(p) - 1; l = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))]); [out[k].append((*p[i], *p[i + 1], w, t0 + dur * l[i] / l[-1], t0 + dur * l[i + 1] / l[-1])) for i in range(n)]
    c_ = _curve(HILLTOP, 180); stroke("hill", c_[c_[:, 0] >= SEAT], 0, 2.0, 1.7); stroke("hill", c_[c_[:, 0] <= SEAT + 9][::-1], 0, 1.1, 1.7)       # both ways from the place where the bench will be
    for i in range(330):                      # grass
        x = r.uniform(0, 1536); y0 = np.interp(x, *np.array(HILLTOP).T); y = y0 + (864 - y0) * r.random() ** 1.5; h = 5 + 20 * (y - y0) / (864 - y0); b = r.normal(.18, .3); stroke("hill", [(x, y), (x + b * h * .4, y - h * .6), (x + b * h, y - h)], .4 + 1.9 * abs(x - SEAT) / 1106 + r.uniform(0, .5), .25, .9)
    stroke("river", _curve(FARBANK), 0, 1.5, 1.4); stroke("river", _curve(NEARBANK), .35, 1.5, 1.2)
    for i in range(26): x = r.uniform(700, 1500); y = lerp(np.interp(x, *np.array(FARBANK[6:]).T), np.interp(x, *np.array(NEARBANK).T), r.uniform(.2, .85)); l = r.uniform(14, 60); stroke("river", [(x, y), (x + l, y + l * .10)], 1.0 + r.random(), .4, .8)
    for i, p in enumerate(BENCH): stroke("bench", p, .12 * i, .55, 1.6)
    stroke("tree", _curve([(80, 652), (104, 560), (92, 470), (60, 380), (0, 300)], 30), 0, .9, 1.7); stroke("tree", _curve([(198, 640), (182, 540), (206, 450), (268, 385), (330, 340)], 30), .05, .9, 1.7); stroke("tree", _curve([(150, 640), (146, 540), (150, 440), (150, 330)], 20), .2, .9, 1.0)
    tips = []
    def limb(x, y, a, l, w, t0, dep):
        n = 5; st = l / n
        for i in range(n): a += r.normal(0, .10); x1, y1 = x + math.cos(a) * st, y - math.sin(a) * st; stroke("tree", [(x, y), (x1, y1)], t0, st / 330, max(.8, w * (1 - .4 * i / n))); x, y, t0 = x1, y1, t0 + st / 330
        if dep == 0: tips.append((x, y, t0)); return
        for j in range(3): limb(x, y, a + (j - 1) * r.uniform(.35, .7) + r.normal(0, .1), l * r.uniform(.62, .84), w * .66, t0, dep - 1)
    for x, y, a, l in ((262, 390, .55, 105), (200, 440, 1.0, 120), (150, 330, 1.5, 90), (95, 470, 2.0, 120), (300, 360, .12, 110), (150, 420, 1.25, 110)): limb(x, y, a, l, 2.6, .8, 3)
    for x, y, t0 in tips:
        for _ in range(9): u, v, a = x + r.normal(0, 17), y + r.normal(0, 15), r.uniform(0, 6.28); stroke("tree", [(u, v), (u + 4 * math.cos(a), v + 4 * math.sin(a)), (u + 6 * math.cos(a + .5), v + 6 * math.sin(a + .5))], t0 + r.uniform(.1, .9), .15, 1.0)
    stroke("city", [(690, 291), (1536, 286)], 0, 1.3, 1.0)
    for i, (x, y, w, h) in enumerate(BLOCKS): t0 = .25 + 1.2 * (x - 740) / 800; k = w * .16; stroke("city", [(x, y + h), (x, y), (x + w, y + h * .10), (x + w, y + h * 1.12), (x, y + h)], t0, .6, 1.2); stroke("city", [(x, y), (x + k, y - 4), (x + w + k * .6, y + h * .10 - 4), (x + w, y + h * .10)], t0 + .4, .3, .9)
    for x, y, w in ((830, 350, 9), (914, 368, 8), (858, 372, 5)): stroke("city", [(x - w, y + 62), (x - w, y + 30), (x, y), (x + w, y + 30), (x + w, y + 62)], .7, .7, 1.2)
    for i in range(190):
        y = 296 + 92 * r.random() ** 1.3; x = r.uniform(740 + (y - 296) * .7, 1530); s = .35 + (y - 296) / 92; w, h = r.uniform(8, 26) * s, r.uniform(5, 13) * s; stroke("city", [(x, y + h), (x, y), (x + w, y + 1), (x + w, y + h + 1)], .3 + 1.3 * (x - 740) / 800 + r.uniform(0, .4), .25, .8)
    return {k: Growth(v) for k, v in out.items()}
def drawing(t, c):
    G_ = _pen(); m = np.zeros((H, W), np.float32); tree = None
    for k in ("city", "river", "hill", "tree", "bench"):
        if t < c[k]: continue
        g = G_[k].mask(t - c[k], .22); m = np.maximum(m, g)
    return m
def open_hill(t, d, q):
    c = dict(hill=q("p1", "hill") - .3, river=q("p1", "river") - .3, bench=q("p1", "bench") - .3, tree=q("p1", "tree") - .6, city=q("p1", "city") - .5); f = black(); L = lights("hill_now"); ev = ramp(t, q("p1", "evening") - .6, q("p1", "evening") + 2.5); m = drawing(t, c)
    if ev > 0: f += grade(L.lit(np.zeros(L.n)), .62, 1.25, .75) * (ev * .30)
    ink(f, m, BONE, .88 - .22 * ev, .10, 3); w0 = q("p1", "windows") + .2; r = np.argsort(L.order); k = np.clip((t - w0 - .30 * r ** .78) / .5, 0, 1); own = (L.lab > 0) * np.concatenate([[0], k])[L.lab]; own = cv2.GaussianBlur(own.astype(np.float32), (0, 0), .8); ink(f, own, (1, .74, .40), 1.0, .9, 7); return this_evening(f, t, c)
def this_evening(f, t, c):
    """The film's one small light, alone in the dark before the first word; the hill is drawn out from under it."""
    a = ramp(t, .3, 1.8) * (1 - ramp(t, c["bench"] + .3, c["bench"] + 1.7)) * (1 + .07 * math.sin(t * 1.9) + .04 * math.sin(t * 4.3))
    if a > 0: x, y = SEAT * 1.25, float(np.interp(SEAT, *np.array(HILLTOP).T)) * 1.25; glow(f, x, y, 60, AMBER, .10 * a); point(f, x, y, AMBER, a, 3.2)
    return f
def evening(t, d, q, bright=1.0, start=.10, rate=26, zoom0=1.0, zoom1=1.09):
    """The painting itself, with windows still coming on."""
    L = lights("hill_now"); P = paint("hill_now"); r = np.argsort(L.order); n0 = L.n * start; k = np.clip((n0 + t * rate - r) / 8, 0, 1) * (1 + .05 * np.sin(t * 1.3 + r)); pic = L.lit(np.clip(k, 0, 1.05)); u = smooth(t / d); keep = P.im; P.im, w0 = pic.astype(np.float32), P.w; P.w = W
    try: f, dd = P.view(dx=26 * u, dy=6 * u, zoom=lerp(zoom0, zoom1, u), push=.05 * u, cx=.42, cy=.55, ripple=ripples(t, band(420, 960, 60, 480, 1920) * smarr((.55 - P.D) / .2), 1.5))
    finally: P.im, P.w = keep, w0
    return grade(f, bright), dd

# ------------------------------------------------------------------ 3. the picture comes apart: it is only points, placed by a machine
def points(t, d, q, name="hill_now"):
    P = paint(name); s = 5; im = cv2.resize(P.im, (W // s, H // s), interpolation=cv2.INTER_AREA); z = cv2.resize(P.d, (W // s, H // s), interpolation=cv2.INTER_AREA); h, w = z.shape; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); u = smoother(t / (d * .8)); a = .46 * u
    X, Y, Z = (xx - w / 2) / w * 16, (h / 2 - yy) / w * 16, 7 - z * 9 * u; X, Y = X * (1 + (Z - 7) * -.0 * u), Y; r = rnd(3).random((3, h, w)) - .5; X = X + r[0] * .22 * u; Y = Y + r[1] * .22 * u; Z = Z + r[2] * .9 * u; c_, s_ = math.cos(a), math.sin(a); Xr, Zr = X * c_ + (Z - 4) * s_, -X * s_ + (Z - 4) * c_ + 16.6 + 3 * u; F = W / 16 * 19.6 / 1.0
    x, y = W / 2 + F * Xr / Zr * 1.0, H / 2 - F * (Y + .4 * u) / Zr; f = black(); al = lerp(1.0, .62, u); c = np.clip(im.reshape(-1, 3) * (1 + .7 * u), 0, 1.3); splat(f, x.ravel().astype(np.float32), y.ravel().astype(np.float32), np.full(w * h, lerp(.30, .95, ramp(u, 0, .45)) * al, np.float32), np.full(w * h, lerp(3.2, 1.0, ramp(u, 0, .45)), np.float32), c.astype(np.float32)); return f

LINES = [(393.4, .8), (396.8, .8), (410.2, .5), (434.0, .55), (430.8, .4), (438.4, .3), (486.1, .7), (516.7, .5), (517.3, .5), (518.4, .55), (527.0, .35), (589.0, .7), (589.6, .7), (616.2, .2), (656.3, .85), (686.7, .8), (422.7, .4), (466.8, .25), (495.8, .25)]
def wavergb(l):
    r = np.exp(-((l - 622) / 62) ** 2) + .38 * np.exp(-((l - 425) / 24) ** 2); g = np.exp(-((l - 548) / 50) ** 2) * .82 + .04; b = np.exp(-((l - 455) / 38) ** 2) * .92 + .03; e = np.clip((l - 372) / 40, 0, 1) * np.clip((730 - l) / 60, 0, 1); return np.stack([r, g * .92, b * 1.05], -1) * e[..., None]
def starlight(t, d, q):
    """One star, and its light spread out into colours with the dark lines that tell its age."""
    f = black(); stars(9000, 14).draw(f, .3 + t * .004, .2, a=.7, t=t); u = smoother((t - .5) / 1.8); cx, y = W / 2, H / 2; w = 1300 * u; glow(f, cx, y, 26 * (1 - .7 * u), (1, .95, .86), .9 * (1 - u)); glow(f, cx, y, 5, (1, .97, .9), 1.3 * (1 - u))
    if u > .01:
        x = (XX[0] - cx) / max(w, 1) + .5; l = 385 + x * 325; c = wavergb(l) * ((x > 0) & (x < 1))[:, None]; k = np.ones(W, np.float32)
        for l0, dp in LINES: k *= 1 - dp * np.exp(-((l - l0) / .42) ** 2) * ramp(t, 1.4, 2.6)
        hh = lerp(3, 74, u); m = np.clip((hh - np.abs(YY - y)) / 1.5, 0, 1); f += (m[..., None] * (c * k[:, None])[None] * .85).astype(np.float32); f += (np.exp(-((YY - y) / (hh * 2.2)) ** 2)[..., None] * (c * k[:, None])[None] * .10).astype(np.float32)
    return f
def thursday(t, d, q):
    """The far end is sharp; next week is a blur."""
    f = black(); y = 560; a = ramp(t, .2, 1.4); polyline(f, [(220, y), (220 + 1480 * smoother(t / 2.2), y)], BONE, .6 * a, 1.1); point(f, 220, y, AMBER, a, 3); k = ramp(t, q("p4", "end") - .4, q("p4", "end") + .8); polyline(f, [(1700, y - 26 * k), (1700, y)], BONE, k, 1.3); text(f, "the end of the world", 1700, y - 48, 34, "serif", BONE, k, anchor="r")
    j = ramp(t, q("p4", "Thursday") - .5, q("p4", "Thursday") + .5); m = np.exp(-((XX - 262) / 20) ** 2) * np.clip((26 - np.abs(YY - y + 13)) / 14, 0, 1); f += (m * .5 * j)[..., None] * np.float32(AMBER); text(f, "next Thursday", 262, y + 66, 34, "serif", AMBER, j, anchor="l", blur=5.5 - 1.5 * j); return f

# ------------------------------------------------------------------ 6. everyone alive, one dot for a million people
def everyone(t, d, q):
    cols, rows = 128, 64; n = cols * rows; r = rnd(7); born = r.permutation(n) / n; life = np.clip(np.where(r.random(n) < .5, r.beta(2.2, 2.4, n), r.random(n)), 0, .985); a0, a1 = q("p6", "nearly") - .5, q("p6", "gone") + .5; yr = clamp((t - a0) / (a1 - a0)) * 100; x = 250 + (W - 500) * (np.arange(n) % cols + .5) / cols; y = 176 + 640 * (np.arange(n) // cols + .5) / rows
    out = np.clip((yr / 100 - life) / .02, 0, 1); new = np.clip((yr / 100 - life - .03 - .10 * born) / .04, 0, 1); on = np.clip((t * 1.4 - born * 1.2) / .4, 0, 1); f = black(); A = (np.float32(AMBER) * 1.15)[None] * ((1 - out) * on)[:, None] + (np.float32(COLD) * .85)[None] * new[:, None]; splat(f, x.astype(np.float32), y.astype(np.float32), np.full(n, 1.25, np.float32), np.full(n, 1.75, np.float32), A.astype(np.float32))
    al = ramp(t, .5, 1.5) * (1 - ramp(t, d - 1, d)); text(f, f"{2026 + int(round(yr))}", 250, 908, 44, "serif2", BONE, al, track=10); text(f, "one dot is a million people", W - 250, 908, 24, "sans", (.72, .715, .69), al, anchor="r"); text(f, "alive this evening", W - 250, 872, 24, "sans", AMBER, al * (1 - yr / 130), anchor="r"); return f

def triptych(t, d, q):
    """Three cities, side by side. Which one is up to us."""
    f = black(); w, g, y0, y1 = 560, 24, 120, 960; x = (W - 3 * w - 2 * g) // 2
    for i, (n, word) in enumerate((("city_tall", "taller"), ("city_green", "greener"), ("city_drowned", "halfway"))):
        s = q("p7", word) - .5 if i else -.3; k = smoother((t - s) / 1.5)
        if k <= 0: continue
        P = paint(n); a = t - s; v, _ = P.view(dx=-10 + a * 2.6, zoom=1.12 + .006 * a, push=.05); v = grade(v, .98, 1.05); hh = int((y1 - y0) * k); X = x + i * (w + g); cx = [900, 960, 960][i]; yb = [y1, y0 + hh, y1][i]; f[yb - hh:yb, X:X + w] = v[yb - hh:yb, cx - w // 2:cx + w // 2] * ramp(k, 0, .4)
    k = q("p7", "depends") if True else 0; dim = 1 - .55 * ramp(t, k - .3, k + 1.5); return f * dim

# ------------------------------------------------------------------ 9. frost, 10. a root and a rusting bar
@functools.lru_cache(1)
def _frost():
    r = rnd(4); S = []
    def fern(x, y, a, l, w, t0, dep):
        n = 9 if dep else 16; st = l / n; v = 300 if dep == 0 else 210
        for i in range(n):
            a += r.normal(0, .035); x1, y1 = x + math.cos(a) * st, y - math.sin(a) * st; t1 = t0 + st / v; S.append((x, y, x1, y1, max(.6, w * (1 - .6 * i / n)), t0, t1)); x, y, t0 = x1, y1, t1
            if dep < 2 and i > 0:
                for sg in (-1, 1): fern(x, y, a + sg * (1.05 + r.normal(0, .06)), l * (.36 if dep == 0 else .30) * (1.1 - .8 * i / n) * r.uniform(.8, 1.2), w * .6, t0, dep + 1)
    for k in range(13): fern(r.uniform(-60, W + 60), H + 10, 1.57 + r.normal(0, .42), r.uniform(560, 1150), 1.9, r.uniform(0, 1.0), 0)
    for k in range(4): fern(W * (k % 2) + (-20 if k % 2 == 0 else 20), r.uniform(200, 800), (0.35 if k % 2 == 0 else 2.8) + r.normal(0, .2), r.uniform(420, 760), 1.7, r.uniform(.3, 1.3), 0)
    return Growth(S)
def frost(t, d, q):
    f = black(); f += (np.exp(-(((XX - 1250) / 900) ** 2 + ((YY - 300) / 620) ** 2)) * .10)[..., None] * np.float32([.45, .62, .85]); m = _frost().mask(t * .62 + .2, .3); ink(f, m, (.80, .90, 1.0), .82, .55, 9); return motes(f, t, 60, .35, (.8, .9, 1), (1, 2.4), 6, 14, 10, 9)

@functools.lru_cache(1)
def _root():
    r = rnd(11); S = []
    def go(x, y, a, l, w, t0, dep):
        n = 14 if dep == 0 else 8; st = l / n
        for i in range(n):
            tgt = 1.5708 if dep == 0 else a; a += (tgt - a) * .25 + r.normal(0, .16 if dep else .10); x1, y1 = x + math.cos(a) * st, y + math.sin(a) * st; t1 = t0 + st / (130 if dep == 0 else 95); y1 = max(y1, 492 if y > 480 else y1); S.append((x, y, x1, y1, max(.8, w * (1 - .65 * i / n)), t0, t1)); x, y, t0 = x1, y1, t1
            if dep < 3 and i > 1 and (i % 2 == 0 or dep): 
                if r.random() < .85: go(x, y, a + r.choice([-1, 1]) * r.uniform(.5, 1.1), l * r.uniform(.28, .45), w * .5, t0, dep + 1)
    go(960, 470, 1.5708, 560, 7.5, 1.0, 0); go(955, 482, 2.75, 300, 4, .6, 1); go(965, 482, .42, 320, 4, .7, 1); return Growth(S)
@functools.lru_cache(1)
def _sapling():
    r = rnd(2); S = []; tips = []
    def go(x, y, a, l, w, t0, dep):
        n = 6; st = l / n
        for i in range(n): a += r.normal(0, .05); x1, y1 = x + math.cos(a) * st, y - math.sin(a) * st; S.append((x, y, x1, y1, max(.8, w * (1 - .6 * i / n)), t0, t0 + st / 120)); x, y, t0 = x1, y1, t0 + st / 120; tips.append((x, y, t0)) if dep and i > 1 else None; (go(x, y, a + r.choice([-1, 1]) * r.uniform(.4, .75), l * .42, w * .5, t0, dep + 1) if dep < 2 and i > 1 else None)
    go(960, 468, 1.5708, 330, 4.5, .2, 0); return Growth(S), tips
def rootcrack(t, d, q):
    """Section through a pavement. The root waits for rain, and leans."""
    f = black(); lean = smoother((t - q("p10", "leans") + .5) / 2.2); f += (np.clip((470 - YY) / 470, 0, 1) ** 1.5 * .035)[..., None] * np.float32([.5, .7, .9]); n = drift(51, 0, 0, .10, 8, 3); wet = ramp(t, q("p10", "rain") - .6, q("p10", "rain") + .8)
    for sg in (-1, 1):                    # two slabs that are pushed apart
        an = sg * lean * .075; gap = 7 + lean * 34; c, s = math.cos(an), math.sin(an); x0 = 960 + sg * gap; P = np.array([(0, 0), (sg * 720, 0), (sg * 720, 150), (0, 150)], float); P = P @ np.array([[c, s], [-s, c]]) + (x0, 478 - abs(lean) * 14); m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [np.round(P * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); m = m.astype(np.float32) / 255; f *= (1 - m)[..., None]; f += (m * (.10 + .10 * n + .03 * wet))[..., None] * np.float32([1, .98, .94]); polyline(f, np.vstack([P, P[:1]]), BONE, .55, 1.1)
    y = 640 + 14 * drift(52, 0, 0, .5, 4, 2)[600]; polyline(f, np.stack([np.arange(W), y], 1)[::6], BONE, .22, 1); ink(f, _root().mask(t), (.93, .82, .66), .95, .25, 5); G_, tips = _sapling(); ink(f, G_.mask(t), (.93, .92, .87), .95); r = _pp(len(tips) * 2, 8)
    for i, (x, y, t0) in enumerate(tips * 2): g = ramp(t, t0 + .3 + r[i, 4], t0 + 1.3 + r[i, 4]); disc(f, x + 13 * (r[i, 0] - .5) + 1.6 * math.sin(t * 1.6 + i), y + 13 * (r[i, 1] - .5), (2.2 + 3.0 * r[i, 3]) * g + .01, (.52 + .10 * r[i, 2], .66, .28), .9 * g, 1.0)
    return rain(f, t, .30 * wet, 150)

@functools.lru_cache(1)
def _cracks():
    r = rnd(23); S = []
    def go(x, y, a, l, w, t0, dep):
        n = 12; st = l / n
        for i in range(n):
            a += r.normal(0, .22); x1, y1 = x + math.cos(a) * st, y + math.sin(a) * st; S.append((x, y, x1, y1, max(.8, w * (1 - .7 * i / n)), t0, t0 + st / 420)); x, y, t0 = x1, y1, t0 + st / 420
            if dep < 2 and r.random() < .22: go(x, y, a + r.choice([-1, 1]) * r.uniform(.4, .9), l * .4, w * .6, t0, dep + 1)
    for k in range(9): a = k * .698 + r.normal(0, .15); go(960 + 128 * math.cos(a), 540 + 128 * math.sin(a), a, r.uniform(420, 760), 3.4, 1.9 + r.uniform(0, 1.3), 0)
    return Growth(S)
def rebar(t, d, q):
    """A steel bar inside concrete, end on. Rust takes up more room than steel."""
    n = drift(61, 0, 0, .16, 8, 5); g = drift(62, 0, 0, .7, 4, 5); R = np.hypot(XX - 960, YY - 540); z = 1 + .03 * t / d; k = ramp(t, .2, 3.2); f = np.repeat((.085 + .10 * n + .06 * g)[..., None], 3, 2) * np.float32([1, .97, .92]); stn = _pp(150, 5)
    for i in range(150): disc(f, stn[i, 0] * W, stn[i, 1] * H, 5 + 26 * stn[i, 2] ** 2, tuple((.10 + .16 * stn[i, 3]) * c for c in (1, .97, .93)), .8, 1.5)
    f *= np.clip(1.15 - R / 1150, .1, 1)[..., None]; m = _cracks().mask(t); ink(f, m, (.006, .005, .005), .95); f += cv2.GaussianBlur(np.roll(m, 2, 0), (0, 0), 1)[..., None] * .05
    r1 = 86 + 46 * k + 5 * (n - .5); ru = np.clip((r1 - R) / 2, 0, 1); c = np.float32(RUST) * (.35 + .75 * n)[..., None]; f = f * (1 - ru[..., None]) + c * ru[..., None]; r0 = 84 - 22 * k; st = np.clip((r0 - R) / 2, 0, 1)[..., None]; f = f * (1 - st) + st * (np.float32([.42, .43, .45]) * (.55 + .5 * np.clip((XX - YY - 420 + 80) / 240, 0, 1) + .15 * n)[..., None]); return f * ramp(t, 0, .6)

# ------------------------------------------------------------------ 15. the Plough, with the real motions of its stars
PLOUGH = [("Dubhe", 165.932, 61.751, -134.11, -34.70, 1.79), ("Merak", 165.460, 56.382, 81.43, 33.49, 2.37), ("Phecda", 178.458, 53.695, 107.68, 11.01, 2.44), ("Megrez", 183.857, 57.033, 104.11, 7.30, 3.31), ("Alioth", 193.507, 55.960, 111.91, -8.24, 1.77), ("Mizar", 200.981, 54.925, 119.01, -25.97, 2.27), ("Alkaid", 206.885, 49.313, -121.17, -14.91, 1.86)]
def _pl(years):
    out = []
    for _, ra, de, pr, pd, m in PLOUGH: de1 = de + pd * years / 3.6e6; ra1 = ra + pr * years / 3.6e6 / math.cos(math.radians(de)); a, b, a0, b0 = math.radians(ra1), math.radians(de1), math.radians(186), math.radians(56); c = math.sin(b0) * math.sin(b) + math.cos(b0) * math.cos(b) * math.cos(a - a0); out.append((-math.cos(b) * math.sin(a - a0) / c, (math.cos(b0) * math.sin(b) - math.sin(b0) * math.cos(b) * math.cos(a - a0)) / c))
    p = np.array(out); an = math.radians(6); p = p @ np.array([[math.cos(an), -math.sin(an)], [math.sin(an), math.cos(an)]]); return np.stack([930 - p[:, 0] * -2150, 470 - p[:, 1] * 2150], 1)
def ridge(f, t, seed=5, y0=905, amp=44, col=(.004, .006, .010)):
    """A dark line of trees along the foot of the picture."""
    r = rnd(seed); x = np.arange(W); y = y0 + amp * np.interp(x, np.arange(0, W + 240, 240), r.normal(0, 1, W // 240 + 1 + (W % 240 > 0))[:len(np.arange(0, W + 240, 240))]); c = np.zeros(W)
    for i in range(210):
        cx, h, w = r.uniform(0, W), r.uniform(24, 92), r.uniform(7, 17); c = np.maximum(c, h * np.clip(1 - np.abs(x - cx) / w, 0, 1) * (.86 + .14 * np.sign(np.sin(np.abs(x - cx) * 1.9))))
    m = np.clip(YY - (y - c)[None], 0, 1)[..., None]; f *= 1 - m; f += m * np.float32(col); return f
def plough(t, d, q):
    f = black(); f += (np.clip((YY - 260) / 700, 0, 1) ** 2 * .055)[..., None] * np.float32([.35, .55, .95]); u = smoother((t - q("p15", "stars") - .4) / (q("p15", "bent") + 1.6 - q("p15", "stars"))); stars(12000, 23).draw(f, .8 + .010 * u, .35, a=.75, t=t); a, p = _pl(0), _pl(1e5 * u); al = ramp(t, q("p15", "Plough") - 2.2, q("p15", "Plough") - .6)
    for i, j in ((0, 1), (1, 2), (2, 3), (3, 0), (3, 4), (4, 5), (5, 6)):
        if u > .03: polyline(f, [a[i], a[j]], COLD, .26 * al * ramp(u, 0, .3), 1.0)
        polyline(f, [p[i], p[j]], BONE, .50 * al, 1.1)
    for i in range(7):
        polyline(f, [a[i], p[i]], AMBER, .5 * al * ramp(u, .02, .2), 1.0); g = 10 ** (-.4 * (PLOUGH[i][5] - 1.8)); glow(f, *p[i], 11, (.85, .92, 1), .26 * g); glow(f, *p[i], 3.0, (.95, .98, 1), 1.0 * g ** .5)
    ridge(f, t); text(f, "the Plough", 1500, 220, 30, "serif", BONE, al * ramp(t, 3, 4) * .9, anchor="l"); text(f, "this evening" if u < .02 else f"{int(round(u * 1000)) * 100:,} years later", 1500, 262, 24, "sans", (.78, .775, .75), al * ramp(t, 3, 4), anchor="l"); return f

# ------------------------------------------------------------------ 21. the tree of life, cut back, and coming again
@functools.lru_cache(1)
def _life():
    r = rnd(31); S = {"old": [], "dead": [], "new": []}; tips = []; T1, T2 = 3.4, 5.0
    def go(x, y, a, l, w, t0, dep, kind, D):
        n = 5; st = l / n; v = 175 if kind != "new" else 150
        for i in range(n): a += r.normal(0, .055) + (1.5708 - a) * .012; x1, y1 = x + math.cos(a) * st, y - math.sin(a) * st; S[kind].append((x, y, x1, y1, max(.7, w * (1 - .25 * i / n)), t0, t0 + st / v)); x, y, t0 = x1, y1, t0 + st / v
        if dep == 0:
            if kind == "new": tips.append((x, y, t0, r.integers(0, 4), r.random()))
            return
        m = 2 if r.random() < (.72 if kind != "new" else .5) else 3
        for j in range(m):
            k = kind
            if kind == "old" and D == 2 and r.random() < .80: k = "dead"
            go(x, y, a + (j - (m - 1) / 2) * r.uniform(.42, .72) + r.normal(0, .08), l * r.uniform(.72, .90), w * .70, t0, dep - 1, k, D - 1 if D > 0 else D)
    x0 = 960
    def trunk(sg): go(x0, 1030, 1.5708 + sg, 172, 8, .0, 5, "old", 5)
    trunk(-.34); trunk(.34); ends = [(s[2], s[3], math.atan2(s[1] - s[3], s[2] - s[0])) for s in S["old"] if s[3] < 700]; free = [(x, y, a) for x, y, a in ends if not any(abs(q[0] - x) + abs(q[1] - y) < 1 for q in S["old"])]; free.sort(); pick = free[::max(1, len(free) // 13)][:14]
    for x, y, a in pick: go(x, y, a, 50, 2.4, T2 + r.uniform(0, .8), 5, "new", -1)
    # shift births of the old wood so that it is already grown when the shot starts
    mk = lambda k, off: Growth([(a, b, c, e, w, t0 * .8 + off, t1 * .8 + off) for a, b, c, e, w, t0, t1 in S[k]]); return mk("old", -1.2), mk("dead", -1.2), Growth(S["new"]), tips
def treeoflife(t, d, q):
    o, x, n, tips = _life(); cut = q("p21", "extinction") - .6; heal = q("p21", "heals") - 2.2; s = 5.0 - heal; f = black(); k = ramp(t, cut, cut + 1.6); ink(f, o.mask(t), (.80, .78, .72), .85); mx = x.mask(t); fall = smooth((t - cut - .4) / 2.6)
    if k < 1 or fall < 1: M = np.float32([[1, 0, 0], [0, 1, 70 * fall ** 2]]); mm = cv2.warpAffine(mx, M, (W, H)) if fall > 0 else mx; over(f, tuple(lerp(np.float32((.80, .78, .72)), np.float32((.55, .20, .12)), k)), mm * (1 - drift(33, 0, 0, .3, 5, 4) * 0), (1 - fall) * .85)
    ink(f, n.mask(t + s), (.86, .90, .76), .9, .25, 6); C = (CORAL, TEAL, AMBER, VIOLET)
    for x_, y_, t0, c, r_ in tips:
        g = ramp(t + s, t0, t0 + .9)
        if g > 0: disc(f, x_, y_, (1.6 + 2.4 * r_) * g + .01, C[c], .9 * g, 1.0); (glow(f, x_, y_, 9, C[c], .16 * g) if r_ > .8 else None)
    return f

# ------------------------------------------------------------------ 23. as far ahead as the dinosaurs are behind
def mirror(t, d, q):
    f = black(); y, R, cx = 700, 520, 960; a = ramp(t, 0, 1); k1 = smoother((t - q("p23", "ahead") + .6) / 1.8); k2 = smoother((t - q("p23", "dinosaurs") + .9) / 1.6); polyline(f, [(cx - R - 160, y), (cx + R + 160, y)], BONE, .5 * a, 1.1)
    for sg, k, l, sub in ((1, k1, "here", "+100 million years"), (-1, k2, "the dinosaurs", "\u2212100 million years")):
        if k <= 0: continue
        th = np.linspace(math.pi, math.pi - math.pi * k, 90); x = cx + sg * (R / 2 + R / 2 * np.cos(th)); path = np.stack([x, y - R * .40 * np.sin(th)], 1); polyline(f, path, BONE, .85, 1.3, .3); point(f, *path[-1], BONE, .9, 2.4); e = ramp(k, .8, 1); text(f, l, cx + sg * R, y + 52, 30, "serif", BONE, e, anchor="c"); text(f, sub, cx + sg * R, y + 86, 24, "sans", (.78, .775, .75), e, anchor="c")
    point(f, cx, y, AMBER, a, 3.4); text(f, "this evening", cx, y + 52, 24, "sans", AMBER, a, anchor="c"); return f

# ------------------------------------------------------------------ 28. the Moon leaves
def shadowcone(t, d, q):
    """Side view, not to scale. The Moon's shadow is a cone. As the Moon moves off, its tip lifts away from the ground."""
    f = black(); y = 540; ex, er, mr = 1480, 150, 40; u = smoother((t - q("p28", "Moon") - .3) / (d - 1.5)); mx = lerp(1010, 730, u); tip = mx + 420 + 0 * u; tip = lerp(ex - er + 10, ex - er - 118, u); al = ramp(t, 0, 1.2); stars(6000, 3).draw(f, .1, .3, a=.45, t=t)
    m = np.zeros((H, W), np.uint8); P = np.array([(mx, y - mr), (tip, y), (mx, y + mr)]); cv2.fillPoly(m, [np.round(P * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); over(f, (.10, .12, .16), m.astype(np.float32) / 255, .9 * al)
    for sg in (-1, 1): polyline(f, [(-10, y + sg * 330 * 1.0), (mx, y + sg * mr), (tip, y)], AMBER, .42 * al, 1.0)
    for cx, r, tone in ((mx, mr, .62), (ex, er, .30)):
        R = np.hypot(XX - cx, YY - y) / r; z = np.sqrt(np.clip(1 - R * R, 0, 1)); li = np.clip(-(XX - cx) / r * .92 + z * .30, 0, 1); n = drift(71 if r > 60 else 72, cx, 0, .22 if r > 60 else .08, 5, 5); col = np.float32([.80, .79, .76]) if r < 60 else np.float32([.42, .60, .80]) * (1 - (n > .56)[..., None] * np.float32([.1, .35, .62])); c = np.clip((1 - R) * r + .5, 0, 1)[..., None]; f = f * (1 - c) + c * (li * (.55 + .6 * n))[..., None] * col * al
    g = ramp(t, 1.5, 2.6); polyline(f, [(mx, y + 86), (ex - er, y + 86)], BONE, .5 * g, 1.0); polyline(f, [(mx, y + 78), (mx, y + 94)], BONE, .6 * g, 1.0); polyline(f, [(ex - er, y + 78), (ex - er, y + 94)], BONE, .6 * g, 1.0); text(f, "+ 3.8 cm a year", (mx + ex - er) / 2, y + 134, 32, "serif", BONE, g, anchor="c"); return f * ramp(t, 0, .6)

@functools.lru_cache(2)
def _corona():
    a = np.arctan2(YY - 0, XX - W / 2); return None
def eclipse_disc(f, cx, cy, rs, rm, off, bright=1.0, ring=False):
    """Sun (radius rs) with the Moon (rm) at distance off along the diagonal; corona only shows when it is covered."""
    x, y = XX - cx, YY - cy; R = np.hypot(x, y); mx, my = cx + off * .93, cy + off * .36; RM = np.hypot(XX - mx, YY - my); sun = np.clip(rs - R + .5, 0, 1); moon = np.clip(rm - RM + .5, 0, 1); vis = float((sun * (1 - moon)).sum() / max(1, sun.sum())); th = np.arctan2(y, x); T = cloudtex(81, 6, 5); k = ((th / 6.2832 + .5) * 1023).astype(np.int32) % 1024; s1 = T[200][k] * .6 + T[(120 + np.clip(R * .25, 0, 400)).astype(np.int32) % 1024, k] * .4
    cor = np.exp(-np.clip(R - rs, 0, None) / (rs * (.30 + .75 * s1))) * (.40 + .85 * s1) * (R > rs * .9); tot = clamp(1 - vis * 14); f += (cor * tot * .95 * bright)[..., None] * np.float32([.92, .95, 1.0]); f += (np.exp(-(R / (rs * 3.6)) ** 2) * .10 * bright * tot)[..., None] * np.float32([.7, .8, 1]); f *= (1 - moon * clamp(tot + ring * 1.0))[..., None]
    lit = sun * (1 - moon); f += lit[..., None] * np.float32([1.0, .93, .80]) * 1.25 * bright; b = cv2.resize(cv2.GaussianBlur(cv2.resize(lit, (W // 4, H // 4), interpolation=cv2.INTER_AREA), (0, 0), 11), (W, H)); b2 = cv2.resize(cv2.GaussianBlur(cv2.resize(lit, (W // 8, H // 8), interpolation=cv2.INTER_AREA), (0, 0), 24), (W, H)); f += (b * 1.1 + b2 * 2.0)[..., None] * np.float32([1, .84, .60]) * bright; return f

# ------------------------------------------------------------------ 30. the last grass
@functools.lru_cache(1)
def _blades(): r = rnd(12); return np.c_[r.uniform(-80, W + 80, 420), r.uniform(120, 520, 420) * r.uniform(.5, 1, 420), r.normal(0, .22, 420), r.uniform(1.6, 5.0, 420), r.uniform(0, 6.28, 420), r.random(420)]
def lastgrass(t, d, q):
    f = np.ones((H, W, 3), np.float32) * np.float32([.86, .70, .46]); f *= (.60 + .40 * np.clip(YY / H * 1.2, 0, 1))[..., None]; R = np.hypot(XX - 1180, YY - 470); f += (np.exp(-(R / 640) ** 2) * .38)[..., None] * np.float32([1, .86, .62]); f += np.clip((236 - R) / 3, 0, 1)[..., None] * np.float32([.42, .40, .34]); f = f * (1 - .22 * drift(91, t * 34, 0, 1.4, 3, 5, stretch=3)[..., None] * np.float32([.8, 1, 1.2])); th = 1 - .82 * smooth((t - 1.0) / (d - 1.2)); m = np.zeros((H, W), np.uint8); s = np.linspace(0, 1, 9)
    for x, h, le, w, ph, al in _blades():
        if al > th: continue
        k = clamp((th - al) * 9); b = le + .30 + .15 * math.sin(t * 1.5 + ph + x * .004) + .06 * math.sin(t * 3.7 + ph * 2) + (1 - k) * 1.1; hh = h * (.4 + .6 * k); cx = x + b * hh * s ** 2; cy = H + 20 - hh * s * np.sqrt(np.clip(1 - (b * s * .6) ** 2, .1, 1)); ww = w * (1 - s) + .5; L_, R_ = np.stack([cx - ww, cy], 1), np.stack([cx + ww, cy], 1)[::-1]; cv2.fillPoly(m, [np.round(np.vstack([L_, R_]) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    m = np.maximum(m.astype(np.float32) / 255, smarr((YY - (1032 + 10 * np.sin(XX * .006) + 6 * np.sin(XX * .021))) / 2)); over(f, (.10, .066, .035), m, 1); return motes(f, t, 90, .30, (1, .9, .7), (1, 3), 90, -4, 30, 6)

# ------------------------------------------------------------------ 34. the last living things
def cells(t, d, q):
    """A few glowing cells in the dark. They divide, and drift, and then there are fewer, and then there are none."""
    f = black(); r = _pp(30, 15); n = 26; w2, h2 = W // 3, H // 3; yy, xx = np.mgrid[0:h2, 0:w2].astype(np.float32) * 3; F = np.zeros((h2, w2), np.float32); C = np.zeros((h2, w2, 3), np.float32); end = q("p34", "goes") - .2
    for i in range(n):
        off = end - 2.2 + 4.6 * (i / n) ** .8 if i < n - 1 else end + 3.4; a = ramp(t, -.5 + r[i, 4], .8 + r[i, 4]) * (1 - ramp(t, off, off + 1.1))
        if a <= 0: continue
        x = W * (.5 + (r[i, 0] - .5) * (.86 if i < n - 1 else .06)) + 26 * math.sin(t * .22 + r[i, 3] * 6); y = H * (.5 + (r[i, 1] - .5) * (.80 if i < n - 1 else .06)) + 20 * math.cos(t * .19 + r[i, 5] * 6); R = (26 + 44 * r[i, 2]); sp = R * .95 * smooth((t - r[i, 5] * 7) / 4); an = r[i, 3] * 6
        for sg in (-1, 1): D = ((xx - x - sg * sp * math.cos(an)) ** 2 + (yy - y - sg * sp * math.sin(an)) ** 2) / (R * R); g = np.exp(-D * 1.1) * a; F += g; C += g[..., None] * np.float32([TEAL, (.95, .62, .25), VIOLET, TEAL][i % 4])
    c = C / (F[..., None] + 1e-4); rim = np.exp(-((F - .42) / .10) ** 2); core = smarr((F - .42) / .5); q_ = c * (rim * .75 + core * .30)[..., None] + c * np.clip(F, 0, 1)[..., None] ** 1.6 * .10; f += cv2.resize(q_.astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC); return motes(f, t, 70, .25, (.5, .8, .8), (1, 2.4), 4, -3, 14, 8)

# ------------------------------------------------------------------ 37. the inner planets
def swallow(t, d, q):
    """Orbits from above, sizes of the planets not to scale."""
    f = black(); cx, cy = 960, 560; ti = [q("p37", "Mercury") + .3, q("p37", "Venus") + .3, q("p37", "doesn't") + .1]; O = [150, 280, 388]; ks = [0, ti[0], ti[1], ti[2], ti[2] + 2.5]; rs = np.interp(t, ks, [96, 158, 288, 398, 470]) if t < 1e9 else 0; stars(8000, 6).draw(f, .2, .1, a=.5, t=t)
    for i, (r, n, per) in enumerate(((O[0], "Mercury", 2.6), (O[1], "Venus", 5.2), (O[2], "Earth", 8.0))):
        gone = ramp(t, ti[i] - .3, ti[i] + .5); ring(f, cx, cy, r, BONE, .34 * (1 - gone) * ramp(t, 0, 1), 1.0); a = t / per * 6.2832 + [1, 2.6, 5.2][i]; x, y = cx + r * math.cos(a), cy - r * math.sin(a)
        if gone < 1: c = AMBER if i == 2 else BONE; point(f, x, y, c, 1 - gone, 3.4 if i == 2 else 2.4); text(f, n, cx + (r + 20 + 30 * abs(math.cos(a))) * math.cos(a), cy - (r + 30) * math.sin(a) + 8, 24, "sans", c, (1 - gone) * .9 * ramp(t, .5, 1.4), anchor="c")       # always outside its orbit, or the Sun covers it
    R = np.hypot(XX - cx, YY - cy); n = drift(95, t * 5, t * 3, .32, 5, 5) * .6 + drift(96, -t * 7, t * 2, .14, 6, 4) * .4; rr = rs + 5 * (n - .5); m = np.clip((rr - R) / 1.6, 0, 1); mu = np.sqrt(np.clip(1 - (R / rs) ** 2, 0, 1)); c = np.float32([1.0, .36, .12]) * (.42 + .75 * mu)[..., None] * (.62 + .62 * n)[..., None]; f = f * (1 - m[..., None]) + c * m[..., None]; f += (np.exp(-np.clip(R - rs, 0, None) / 70) * .40 * (1 - m))[..., None] * np.float32([1, .30, .10]); return f * ramp(t, 0, .8)

# ------------------------------------------------------------------ 41. the last stars
def laststars(t, d, q):
    n = 150; r = _pp(n, 44); f = black(); end = q("p41", "goes") + .2; o = np.argsort(r[:, 4]); rank = np.empty(n); rank[o] = np.arange(n) / (n - 1); off = np.where(rank >= 1, end, -.5 + (end - 1.6) * rank ** .55); a = 1 - smarr((t - off) / 1.1); a[o[-1]] = 1 - ramp(t, end, end + 2.0); x, y = r[:, 0] * W, r[:, 1] * H; i = o[-1]; x[i], y[i] = 1130, 470
    for j in range(n):
        if a[j] > .01: b = .35 + .65 * r[j, 2] ** 2 if j != i else 1.0; glow(f, x[j], y[j], 3 + 7 * b, (1, .26, .10), .30 * a[j] * b); glow(f, x[j], y[j], 1.6, (1, .50, .28), a[j] * b)
    return f

# ------------------------------------------------------------------ 43. one long line
def longline(t, d, q):
    """All of time as one line. The part with any light in it is the first point, and it is drawn far too large."""
    f = black(); y = 540; k = smoother((t - .2) / (d * .55)); x0 = lerp(330, 330, k); polyline(f, [(x0, y), (x0 + 2200 * k, y)], (.60, .595, .57), .75, 1.0); s = q("p43", "part") if True else 0; g = .8 + .2 * math.sin(t * 2.4); b = ramp(t, 0, .6); glow(f, x0, y, 30, AMBER, .20 * b * g); glow(f, x0, y, 7, (1, .85, .6), .8 * b); disc(f, x0, y, 2.2, (1, .95, .85), b); e = q("p43", "flash") - .4
    a = ramp(t, s - .3, s + .8); text(f, "everything that ever shone", x0 - 6, y + 62, 30, "serif", AMBER, a, anchor="l"); text(f, "the rest", 1610, y + 62, 30, "serif", DIM, ramp(t, s + 1.4, s + 2.6), anchor="r"); return f
def spark(t, d, q, names=()):
    """Into the first point of the line, where all the pictures are."""
    f = black(); u = smoother(t / d); n = len(names); z = math.exp(lerp(math.log(.018), math.log(1.0), u)); cols = 9; w, h, g = 300, 169, 14; rows = -(-n // cols); X0, Y0 = lerp(330, 960, ramp(u, 0, .7)), 540
    for i, nm in enumerate(names):
        T_ = _thumb(nm); c, r = i % cols, i // cols; tx, ty = (c - (cols - 1) / 2) * (w + g), (r - (rows - 1) / 2) * (h + g); ww, hh = w * z, h * z; x, y = X0 + tx * z - ww / 2, Y0 + ty * z - hh / 2
        if ww < 2 or x > W or y > H or x + ww < 0 or y + hh < 0: continue
        M = np.float32([[ww / 300, 0, x - int(x)], [0, hh / 169, y - int(y)]]); W2, H2 = int(ww) + 2, int(hh) + 2; im = cv2.warpAffine(T_, M, (W2, H2), flags=cv2.INTER_AREA if z < .6 else cv2.INTER_LINEAR); x0, y0 = int(x), int(y); a0, b0, a1, b1 = max(0, x0), max(0, y0), min(W, x0 + W2), min(H, y0 + H2)
        if a1 > a0 and b1 > b0: f[b0:b1, a0:a1] = np.maximum(f[b0:b1, a0:a1], im[b0 - y0:b1 - y0, a0 - x0:a1 - x0] * (.45 + .55 * u))
    glow(f, X0, Y0, 40 + 340 * u, (1, .84, .58), .55 * (1 - u) ** 1.5 + .1 * (1 - u)); return f
@functools.lru_cache(90)
def _thumb(n): return cv2.resize(paint.__wrapped__(n).im, (300, 169), interpolation=cv2.INTER_AREA)
