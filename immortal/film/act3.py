"""Three: now. The children, the trees that were counting, the station, and the sound."""
from shots import *; from shots import _xx, _yy; import shots
from rings import rings, at, RAD, N, ring, WOOD, BOG
import lake, json; from core import _specks
from act1 import ren, full, paper, _have
# ---- timetables
@functools.lru_cache(1)
def timetable():
    """One great sheet of departures. The places are left empty."""
    w, h = 5760, 3240; a = np.zeros((h, w), np.uint8); im = skia.Surface.MakeRasterDirect(skia.ImageInfo.Make(w, h, skia.kAlpha_8_ColorType, skia.kPremul_AlphaType), a, w); c = im.getCanvas(); p = skia.Paint(AntiAlias=True); r = np.random.default_rng(1914); f = font("type", 25); y = 40; row = 0
    p2 = skia.Paint(AntiAlias=True, Alphaf=.5)
    while y < h - 20:
        x = 60; m = r.integers(0, 60) + 60 * 4; c.drawLine(x, y + 4, x + r.uniform(150, 260), y + 4, p2)
        for k in range(29): c.drawString(f"{m // 60 % 24:02d}.{m % 60:02d}", x + 330 + k * 186, y, f, p); m += int(r.choice([12, 17, 23, 31, 47]))
        if row % 5 == 4: c.drawLine(60, y + 20, w - 60, y + 20, p2); y += 12
        y += 45; row += 1
    im.flushAndSubmit(); return a.astype(np.float32) / 255
@shot(start(54) - 1.2, 1.2, "dip")
def timetables(s):
    t = s.t; a = timetable(); tt = s.w(54, "timetables"); k = sss(t, .4, s.d - .2); z = math.exp(lerp(math.log(2.1), math.log(.3335), k)); cx = lerp(1500, 2880, k); cy = lerp(1180, 1620, k); M = np.float32([[1 / z, 0, cx - W / 2 / z], [0, 1 / z, cy - H / 2 / z]])
    src = a; g = cv2.warpAffine(cv2.GaussianBlur(a, (0, 0), max(.01, .42 / z)) if z < .8 else a, M, (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP); X = _xx / z + M[0, 2]; Y = _yy / z + M[1, 2]
    wave = (t - .3) * 9.0; row = np.floor((Y - 10) / 47.4); n = ((row * 7 + np.floor((X - 390) / 186) * 3) % 11) / 11; on = ssa(wave * 7.5 - (np.abs(row - 24) * 1.0 + n * 3) + 3, 0, 2.2); off = 1 - ss(t, tt + 1.4, tt + 1.7) * .0; lum = .72 * on * (1 + .5 * ss(k, .5, 1)); beat = 1 - .10 * (1 - ss((t % 1.0), 0, .25)); im = (g * lum * beat)[..., None] * np.array([.92, .92, .90], np.float32) + .010; im = im * (.35 + .65 * glow(W * .5, H * .5, 1000, 3)); return grade(im.astype(np.float32), "war") * (1 if t < s.d - 1.55 else 0)
# ---- now
@shot(start(55) - .35)
def zurich(s): return pic("zurich", s, "now", (1.0, 1.06), .06, (-14, 14), c=(.5, .5))
LANGS = ["Greek", "Latin", "Italian", "Occitan", "French", "Romansh", "German", "Yiddish", "Dutch", "Spanish", "Czech", "English"]
@shot(start(56) - .5, .5)
def phone(s):
    t = s.t; im = black() + np.array([.030, .034, .042], np.float32) * (.4 + .9 * glow(W * .5, H * .55, 900)); K = ink(); x0, y0, w_, h_ = W / 2 - 205, 96 + 8 * (1 - ss(t, 0, 1.4)), 410, 888; f = ss(t, 0, .8); R = skia.Rect.MakeXYWH; ex = s.w(56, "except") - .1; un = ex + .75
    K.path(skia.Path().addRoundRect(R(x0 - 60, y0 - 40, w_ + 120, h_ + 80), 90, 90), col=(150, 180, 220), a=.10 * f, blur=60, fill=True); K.path(skia.Path().addRoundRect(R(x0, y0, w_, h_), 58, 58), col=(9, 10, 12), a=f, fill=True); K.path(skia.Path().addRoundRect(R(x0, y0, w_, h_), 58, 58), 2.4, (108, 112, 120), .9 * f); K.path(skia.Path().addRoundRect(R(x0 + 145, y0 + 20, 120, 30), 15, 15), col=(0, 0, 0), a=f, fill=True)
    K.text("9:41" if False else "17:52", x0 + 52, y0 + 44, 20, (220, 222, 226), f, "sansm"); K.text("Translate", x0 + 36, y0 + 122, 34, (236, 238, 242), f, "sansm")
    c = K.c; c.save(); c.clipRect(R(x0 + 4, y0 + 146, w_ - 8, 440)); sp = s.w(56, "speaks"); sc = lerp(0, (len(LANGS) - 6) * 72, sss(t, sp - .5, ex - .1)); a2 = f * (1 - ss(t, ex, ex + .4))
    for i, L in enumerate(LANGS):
        yy = y0 + 200 + i * 72 - sc; q = ss(yy, y0 + 140, y0 + 200) * (1 - ss(yy, y0 + 520, y0 + 586)) * a2; K.text(L, x0 + 36, yy, 27, (214, 217, 222), q, "sans"); K.line(x0 + 36, yy + 26, x0 + w_ - 36, yy + 26, 1, (60, 63, 70), q); tk = ss(yy, y0 + 560, y0 + 480) * q; K.path(poly([(x0 + w_ - 62, yy - 9), (x0 + w_ - 53, yy), (x0 + w_ - 37, yy - 18)]), 2.6, (120, 190, 255), tk)
    c.restore(); a3 = ss(t, ex + .1, ex + .6); cy = y0 + 372; lv = a3 * (1 - ss(t, un + .2, un + .7))
    for i in range(33):                                                      # he says something to it
        h2 = 4 + 74 * abs(math.sin(i * .9 + t * 5.1) * math.sin(i * .37 - t * 3.3)) * math.exp(-((i - 16) / 9) ** 2) * lv; K.line(x0 + 45 + i * 10, cy - h2, x0 + 45 + i * 10, cy + h2, 4, (120, 190, 255), a3 * (1 - .75 * ss(t, un + .4, un + .9)))
    K.text("Language not recognised", x0 + w_ / 2, y0 + 540, 27, (236, 238, 242), ss(t, un + .5, un + 1.0), "sans", "c"); K.dot(x0 + w_ / 2, y0 + 760, 44, (120, 190, 255), .9 * f); K.path(skia.Path().addRoundRect(R(x0 + w_ / 2 - 9, y0 + 738, 18, 30), 9, 9), col=(9, 10, 12), a=f, fill=True); K.path(skia.Path().addArc(R(x0 + w_ / 2 - 16, y0 + 742, 32, 36), 0, 180), 3, (9, 10, 12), f); K.line(x0 + w_ / 2 + 0, y0 + 778, x0 + w_ / 2, y0 + 786, 3, (9, 10, 12), f)
    return K.over(im)
@shot(word(57, "isn't") - 1.0)
def children(s): im = pic("children", s, "now", (1.0, 1.07), .06, (-26, 26)); return im
_do = np.random.default_rng(77).permutation(1000); _half = np.zeros(1000, bool); _half[_do[:480]] = True; _few = np.zeros(1000, bool); _few[_do[[3, 101, 222, 340, 455]]] = True
@shot(word(57, "village") - .9, .8, "dip")
def dots(s):
    """A thousand children. Forty across, twenty-five down."""
    t = s.t; im = paper(); K = ink(); h1 = s.w(57, "half"); back = s.w(58, "walk") - .3; rng = np.random.default_rng(5).random(1000); xs = lambda i: W / 2 + (i % 40 - 19.5) * 33; ys = lambda i: 496 + (i // 40 - 12) * 33
    for i in range(1000):
        a = ss(t, .2 + rng[i] * .7, .9 + rng[i] * .7); off = _half[i] * ss(t, h1 - .1 + rng[i] * 1.6, h1 + .5 + rng[i] * 1.6); on = _half[i] * (not _few[i]) * ss(t, back + rng[(i * 7) % 1000] * 2.4, back + .7 + rng[(i * 7) % 1000] * 2.4); lit = a * (1 - off + on); K.dot(xs(i), ys(i), 7.2, (238, 226, 204), clamp(lit) * .92); K.path(skia.Path().addCircle(xs(i), ys(i), 6.6), 1.1, ASH, .38 * a * (1 - clamp(lit)))
    q = ss(t, h1 + .6, h1 + 1.5) * (1 - ss(t, back - .1, back + .5)); K.text("children who died before growing up", W / 2 - 654, 1000, 26, ASH, ss(t, .8, 1.8), "light"); K.text("about 1 in 2", W / 2 + 654, 1000, 26, BONE, q, "sans", "r"); K.text("Switzerland today: fewer than 1 in 100", W / 2 + 654, 1000, 26, BONE, ss(t, back + 2.2, back + 3.2), "sans", "r"); return K.over(im)
@shot(word(58, "greatest") - .9, .9)
def children2(s): im = pic("children", s, "now", (1.16, 1.07), .06, (30, -20), c=(.42, .56)); return im

# ---- the trees were counting
@shot(end(58) + 1.3, 1.6)
def lakenow(s): return grade(lake.lake(s.t + 20, "now", "now", chop=.6, clouds=.45, cam=(30 * (1 - s.k), 0, 1.02 + .06 * s.k), town=.0), "now")
POSTN = 118; PR = float(RAD[POSTN])
def post(px, cx, cy, **k): return rings(cx, cy, px, pal=BOG, rmax=PR, seed=3.0, **k)
@shot(word(59, "behind") - .6, 1.0)
def oak(s):
    t = s.t; im = post(lerp(3.35, 3.6, s.k), -14, 6, light=(W * lerp(.36, .44, s.k), H * .34), ssaa=1); im = grade(im, "now", 1.05); g = ssa(_xx - _yy * .5, 200 + 260 * s.k, 420 + 260 * s.k) * (1 - ssa(_xx - _yy * .5, 420 + 260 * s.k, 640 + 260 * s.k)); im += (g * .035)[..., None]; K = ink(); a = ss(t, s.w(59, "date") - .5, s.w(59, "date") + .5); K.line(W * .5 - 34, 1012, W * .5 + 34, 1012, 1.6, BONE, .6 * a); return K.over(im)
@shot(start(60) - .5, .9)
def count(s):
    t = s.t; k = sss(t, .3, s.d + .2); i = lerp(4, POSTN - 3, k); px = 24; im = post(px, at(i), 0, light=(W * .5, H * .5)); im = grade(im, "now", 1.1); K = ink(); c = at(i)
    for j in range(max(1, int(i) - 45), min(POSTN, int(i) + 46)):
        x = W / 2 + (at(j) - c) * px; f = ss(abs(x - W / 2), 940, 600) * ss(t, .5, 1.5); on = 1 if x < W / 2 + 4 else .28; K.line(x, 236, x, 236 - (26 if j % 10 == 0 else 14), 1.6, BONE, .9 * f * on)
        if j % 10 == 0: K.text(str(j), x, 192, 28, BONE, f * on, "light", "c")
    K.line(W / 2, 250, W / 2, H - 220, 1.2, BONE, .5 * ss(t, .5, 1.5)); return K.over(im)
@shot(start(61) - .5, .7)
def age(s):
    """The last ring of the post is the winter before he was born. Everything outside it is him."""
    t = s.t; b = s.w(61, "spring") - .3; e = s.w(61, "three") + .1; e2 = s.e(61); K = ink(); g = sss(t, b, e2 - .1); px0 = 24; q = ss(t, 0, b)
    if t < b:
        im = post(lerp(24, 15, q), lerp(at(POSTN - 3), at(POSTN) * .93, q), 0, light=(W * .5, H * .5), hot=POSTN - 1, hotw=.55 * ss(t, .6, 1.6), hotc=(.95, .93, .90)); im = grade(im, "now", 1.1); x = W / 2 + (at(POSTN) - lerp(at(POSTN - 3), at(POSTN) * .93, q)) * lerp(24, 15, q); a = ss(t, s.w(61, "winter") - .1, s.w(61, "winter") + .8) * (1 - ss(t, b - .5, b)); K.text("winter 1010 / 1009 BC", x + 70, H / 2 + 10, 40, BONE, a, "light"); return K.over(im)
    n = max(1.2, N * g ** 1.7); R = float(np.interp(n, np.arange(len(RAD)), RAD)); px = min(lerp(60, 455 / R, ss(g, 0, .12)), 455 / R * 1.0 if g > .12 else 60); px = 455 / (R + 26 * (1 - g)); im = rings(0, 0, px, light=(W * .5, H * .46), rmax=R, ssaa=2 if px < 1.2 else 1); im = grade(im, "now", 1.0) * ss(t, b, b + .5); a = ss(t, b + .8, b + 1.8); K.text(f"{int(round(n)):,}", W * .5 + 860, H / 2 + 22, 74, BONE, a, "light", "r"); return K.over(im)
@shot(start(62) - .8, .9)
def museum(s): return pic("museum", s, "now", (1.0, 1.09), .07, c=(.5, .52))
@shot(start(63) - 2.3, 1.6)
def case2(s): from act1 import bird; return bird("case2", 12, s)

# ---- arithmetic
@functools.lru_cache(1)
def tree():
    """Everyone who comes from one person, drawn as rings of births spreading out from the middle. Radius 1600 is three thousand years."""
    S_ = 3300; a = np.zeros((S_, S_), np.uint8); sf = skia.Surface.MakeRasterDirect(skia.ImageInfo.Make(S_, S_, skia.kAlpha_8_ColorType, skia.kPremul_AlphaType), a, S_); c = sf.getCanvas(); c.translate(S_ / 2, S_ / 2); r = np.random.default_rng(29); G = 15.0                     # one generation, about 28 years, is 15 px
    lev = [(r.uniform(0, 6.28), 6.28 / 1.0)]; g = 0; P = lambda th, q: (q * math.cos(th), q * math.sin(th))
    while g * G < 1600:
        nx = []; q0, q1 = g * G, (g + 1) * G; al = .95 if g < 6 else max(.30, .95 - .06 * (g - 6)); w = 2.6 if g < 4 else 1.9 if g < 8 else 1.25; p = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=w, StrokeCap=skia.Paint.kRound_Cap, Alphaf=al)
        full_ = len(lev) > 1500
        for th, sp in lev:
            k = 1 if full_ and r.random() < .86 else int(r.choice([1, 2, 3], p=[.22, .48, .30])) if g else 3
            if g > 5 and not full_ and r.random() < .07: k = 0
            if full_ and r.random() < .04: k = 0
            for j in range(k):
                t2 = th + sp * ((j + .5) / max(k, 1) - .5) * (.92 if g < 9 else 1.4) + r.normal(0, .25) * sp * .25; x0, y0 = P(th, q0); x1, y1 = P(t2, q1); mx, my = P(th, (q0 + q1) / 2); nx_, ny_ = P(t2, (q0 + q1) / 2); pa = skia.Path(); pa.moveTo(x0, y0); pa.cubicTo(mx, my, nx_, ny_, x1, y1); c.drawPath(pa, p)
                if g < 9: c.drawCircle(x1, y1, 2.8 if g < 4 else 2.0, skia.Paint(AntiAlias=True))
                nx.append((t2, sp / max(k, 1) * (1.25 if g < 9 else 1)))
        g += 1
        if len(nx) > 2600: nx = [nx[i] for i in sorted(r.choice(len(nx), 2600, replace=False))]
        if g > 9: nx = [(th, 6.28 / max(200, len(nx))) for th, _ in nx]
        nx.sort(key=lambda q: q[0] % 6.28319)
        if g > 1: th_ = np.array([q[0] % 6.28319 for q in nx]); ev = np.linspace(0, 6.28319, len(nx), endpoint=False); ev += np.mean(th_ - ev); w_ = min(.8, .22 * (g - 1)); nx = [(float(p * (1 - w_) + e * w_ + r.normal(0, .0012)), q[1]) for p, e, q in zip(th_, ev, nx)]
        lev = nx
    sf.flushAndSubmit(); return a.astype(np.float32) / 255
def treeview(px, reach, clay, K=None):
    """px: how large the drawing is shown. reach, clay: how many of its own pixels from the middle have been filled."""
    a = tree(); S_ = a.shape[0]; M = np.float32([[1 / px, 0, S_ / 2 - W / 2 / px], [0, 1 / px, S_ / 2 - H / 2 / px]]); b = _treeblur(round(max(0, .45 / px - .3), 1)) if px < .9 else a; g = cv2.warpAffine(b, M, (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP); d = np.sqrt((_xx - W / 2) ** 2 + (_yy - H / 2) ** 2) / px; n = slide(cloud(55, base=40), 0, 0) * 40; m = 1 - ssa(d + n - 20, reach - 26, reach + 4); edge = np.exp(-((d + n - 20 - reach + 14) / 22) ** 2); c = (1 - ssa(d + n - 20, clay - 40, clay + 10))[..., None]
    col = np.array([.92, .88, .80], np.float32) * (1 - c) + np.array([1.0, .47, .25], np.float32) * c; g = 1 - np.exp(-g * np.clip((d / 150) ** .95, 1.0, 9.0) * 1.15); return ((g * m * (.70 + .5 * edge))[..., None] * col).astype(np.float32)
@functools.lru_cache(4)
def _treeblur(s): return cv2.GaussianBlur(tree(), (0, 0), s) if s > .05 else tree()
Y1000 = 1000 / 3034 * 1600
@shot(start(64) - .9, 1.2, "dip")
def ancestor(s):
    t = s.t; w = s.w(64, "thousand"); now = s.w(64, "everyone"); three = s.w(65, "three") - .3; dg = s.w(66, "daughter") - .3; e = s.w(66, "sentence") + .4; pull = sss(t, three, three + 3.0); px = lerp(lerp(1.10, .80, sss(t, .5, now)), .294, pull); reach = lerp(20, Y1000, ss(t, s.w(64, "alive") - .3, now + .9) ** 1.35); reach = lerp(reach, 1600, sss(t, three + .3, three + 3.4)); clay = lerp(-60, 1700, ss(t, dg, e) ** 1.6) if t > dg else -60; im = paper() * .6 + treeview(px, reach, clay); K = ink()
    a = ss(t, w, w + 1.0) * (1 - ss(t, three - .8, three)); K.dot(W / 2, H / 2, 6, BONE, ss(t, .6, 1.4) * (1 - ss(t, dg, dg + .5))); K.dot(W / 2, H / 2, 6, CLAY, ss(t, dg, dg + .5)); r = Y1000 * px; K.path(skia.Path().addCircle(W / 2, H / 2, r), 1.3, BONE, .55 * a)
    K.text("one person, a thousand years ago", W / 2 + r * .74 + 40, 120, 27, BONE, a, "light"); K.line(W / 2 + 10, H / 2 - 10, W / 2 + r * .74 + 26, 128, 1.0, BONE, .6 * a); b = ss(t, now + .2, now + 1.1) * (1 - ss(t, three - .8, three)); K.text("everyone in Europe now", W / 2 + r * .72 + 60, H / 2 + r * .72 + 44, 27, BONE, b, "light"); K.line(W / 2 + r * .71, H / 2 + r * .71, W / 2 + r * .72 + 46, H / 2 + r * .72 + 34, 1.0, BONE, .6 * b)
    c = ss(t, three + 1.6, three + 2.6) * (1 - ss(t, dg, dg + .8)); r3 = Y1000 * px; K.path(skia.Path().addCircle(W / 2, H / 2, r3), 1.3, BONE, .8 * c, dash=(5, 7)); K.text("a thousand years", W / 2, H / 2 - r3 - 16, 24, BONE, 0 * c, "light", "c"); return K.over(im)
# ---- the station
@shot(start(67) - .7, 1.2)
def walk(s): im = pic("walk", s, "now", (1.0, 1.10), .08, c=(.5, .5)); return im
from inter import inter
@functools.lru_cache(8)
def _pos(n): return json.load(open(f"{WORK}/ren/crowd/{n:05d}.json"))
def people(f):
    fs = _have("crowd"); lo = max([q for q in fs if q <= f], default=fs[0]); hi = min([q for q in fs if q >= f], default=fs[-1]); u = 0 if hi == lo else (f - lo) / (hi - lo); A, B = _pos(lo), _pos(hi); return [tuple(lerp(p, q, u) for p, q in zip(a, b)) if a and b and abs(a[0] - b[0]) + abs(a[1] - b[1]) < 90 else None for a, b in zip(A, B)]
def slower(t):
    """The hall walks on for a moment, then time thickens around him."""
    u = clamp((t - .8) / 3.5); return min(t, .8) + 3.5 * (u - .6 * (u ** 3 - u ** 4 / 2)) + .4 * max(0, t - 4.3)
@shot(word(67, "looked", off=True) + .35)
def crowd(s):
    """He looks up. Later, a small light in the colour that is only hers, on every one of them."""
    t = s.t; f = slower(t) * FPS; im = full(inter("crowd", f)); l = im @ np.array([.30, .55, .15], np.float32); im = np.stack([l * 1.02, l * 1.0, l * .97], -1) * .86 + im * np.array([.10, .12, .16], np.float32); im = im.astype(np.float32); th = s.w(68, "there"); r = np.random.default_rng(8).random(900); P = people(f); dk = ss(t, th - 1.4, th + 3.2); im = im * (1 - .58 * dk); A = []
    for i, p in enumerate(P):
        if not p or i == 0: continue                         # everyone but him
        x, y, d, hx, hy = p[:5]
        if d < .6 or not (-80 < x < W + 80): continue
        t0 = th - .1 + min(d, 70) * .055 + r[i % 900] * 1.9; a = ss(t, t0, t0 + 1.6)
        if a > 0: h_ = 2850 / d; A.append((x, y + .02 * h_, h_, a * clamp(1.25 - d / 160, .5, 1) * (.92 + .08 * math.sin(t * 1.3 + i))))
    if A:
        A = np.array(A, np.float32); c = np.array([1.0, .44, .22], np.float32); _specks(im, A[:, 0], A[:, 1], np.clip(A[:, 2] * .26, 5, 70), A[:, 3] * .34, c); _specks(im, A[:, 0], A[:, 1], np.clip(A[:, 2] * .085, 2.4, 22), A[:, 3] * .75, np.array([1.0, .62, .38], np.float32))
    return im * ss(t, 0, .12) * (1 - ss(t, s.d - 1.2, s.d - .1))
# ---- where the tree had to stop
@shot(start(69) - 1.2, 1.6, "dip")
def oakwinter(s): im = pic("oakwinter", s, "winter", (1.0, 1.06), .04, c=(.5, .5)); return snow(im, s.t, 220, .4, 14, 40, 41)
@shot(word(69, "warm") - 1.1, 1.4)
def tropical(s): im = pic("tropical", s, "none", (1.0, 1.08), .06, (0, 0), (18, -18), sat=.75); return mist(im, s.t, .36, (.66, .74, .70), .1, 1, 8)
@shot(word(69, "open") - .7, 1.2)
def ringless(s): t = s.t; im = rings(300 + 6 * s.t, -40, 9, light=(W * .5, H * .5), plain=1.0); return grade(im, "none", .95)
@shot(start(70) - .9, 1.4, "dip")
def shape(s):
    """Hers opens and closes. His only goes on."""
    t = s.t; a, op, cl, m, le = s.w(70, "winters") - 1.5, s.w(70, "opened"), s.w(70, "closed"), s.w(70, "mine"), s.w(70, "length"); n = lerp(0, 61, sss(t, .5, cl - .1)); im = black() + np.array([.012, .013, .016], np.float32); sh = sss(t, m - .6, le + 2.8); K = ink(); cx = W / 2; cy = H / 2 - 20; R61 = float(RAD[61]); px = 300 / R61
    out = 1 - .72 * ss(t, m - .3, m + 1.2); f = shots_disc(n, px); im = im + f * out; c = ss(t, cl - .35, cl + 1.0); K.path(partial(rim(61, px, cx, cy), c), 9, CLAY, .30 * c * out, blur=6); K.path(partial(rim(61, px, cx, cy), c), 2.6, (240, 150, 105), c * lerp(.4, 1, out))
    if t > m - .3: x = lerp(cx - 960, W + 900, ss(t, m, s.d + 1.2)); y = cy + 392; K.line(-20, y, x, y, 7, BONE, .16, blur=6); K.line(-20, y, x, y, 2.4, BONE, .95); K.dot(x, y, 5, BONE, 1)
    return K.over(im)
def rim(i, px, cx, cy):
    """The outline of ring i, wobbles and all."""
    from rings import _vn; g = float(RAD[i]); o = []
    for th in np.linspace(-math.pi / 2, 1.5 * math.pi, 361):
        R = g; c, s_ = math.cos(th), math.sin(th); a_ = math.atan2(s_, c)
        for _ in range(12): w = 1 + .030 * math.sin(2 * a_ + .7) + .016 * math.sin(3 * a_ + 2.1) + .010 * math.sin(5 * a_ + 1.0) + .004 * math.sin(11 * a_ + R * .002) + .0016 * math.sin(31 * a_ + R * .004); X, Y = R * c, R * s_; R = (g - 2.2 * (_vn(X * .035 + 40, Y * .035) - .5) - .34 * (_vn(X * .21, Y * .21) - .5)) * w
        o.append((cx + R * c * px, cy + R * s_ * px))
    return poly(o)
def shots_disc(n, px):
    if n < .05: return black()
    f = rings(0, 20 / px, px, light=(W * .5, H * .46), rmax=float(np.interp(n, np.arange(len(RAD)), RAD))); g = f.mean(-1, keepdims=True); return (g ** .9 * np.array([1.62, .80, .46], np.float32) * 1.05).astype(np.float32)
# ---- the X-ray
@functools.lru_cache(1)
def volume():
    v = np.load(f"{WORK}/geo/xray.npz")["v"]; return v.astype(np.float32) / 255
@njit(parallel=True, cache=True, fastmath=True)
def _xr(v, out, rot, tilt, sc, h):
    nx, ny, nz = v.shape; H_, W_ = out.shape; cr, sr, ct, st = math.cos(rot), math.sin(rot), math.cos(tilt), math.sin(tilt)
    for j in prange(H_):
        for i in range(W_):
            u = (i - W_ / 2) / sc; w = -(j - H_ / 2) / sc; s = 0.0
            for k in range(-110, 111):
                d = k * .012; X = u * cr - d * sr; Y = u * sr + d * cr; Z = w * ct + Y * st; Y = Y * ct - w * st; a = (X + .03) / h + nx / 2; b = Y / h + ny / 2; c = (Z) / h + nz / 2
                if 0 <= a < nx - 1 and 0 <= b < ny - 1 and 0 <= c < nz - 1:
                    ia, ib, ic = int(a), int(b), int(c); fa, fb, fc = a - ia, b - ib, c - ic; q = 0.0
                    for da in (0, 1):
                        for db in (0, 1):
                            for dc in (0, 1): q += v[ia + da, ib + db, ic + dc] * (fa if da else 1 - fa) * (fb if db else 1 - fb) * (fc if dc else 1 - fc)
                    s += q
            out[j, i] = s * .012
@shot(start(71) - .9, 1.2, "dip")
def xray(s):
    t = s.t; o = np.empty((H // 2, W // 2), np.float32); z = lerp(300, 372, s.k); _xr(volume(), o, .16 * math.sin((t - 2) * .16), .04, z, 2.9 / 232); o = cv2.resize(o, (W, H), interpolation=cv2.INTER_CUBIC); v = 1 - np.exp(-np.maximum(o, 0) * 1.55); n = slide(cloud(99, base=14, octs=3), 0, 0); v = np.clip(v * (.93 + .14 * n) + .016, 0, 1); scan = ss(t, .3, 3.0); yy = _yy / H; m = 1 - ssa(yy, scan * 1.25 - .12, scan * 1.25); im = (v * m)[..., None] * np.array([.80, .92, 1.0], np.float32) + .006 * np.array([.8, 1, 1.4], np.float32); ln = np.exp(-((yy - scan * 1.25 + .06) / .006) ** 2) * (0 < scan < 1) * .18; im += ln[..., None] * np.array([.7, .9, 1], np.float32)
    return im.astype(np.float32) * (1 - ss(t, s.e(72) + 1.0, s.e(72) + 4.0))
@shot(end(72) + 4.2)
def dark(s): return black()
RATTLE = end(73) + 5.2
@shot(end(73) + 9.6)
def endcard(s):
    t = s.t; K = ink(); L = [("The man, the bird and its label are invented.", 0), ("The village, the dates and the history are not.", 1)]; o = 1 - ss(t, 6.6, 7.4)
    for q, i in L: K.text(q, W / 2, 506 + i * 58, 34, BONE, ss(t, .5 + i * 1.3, 1.6 + i * 1.3) * o, "light", "c")
    a = ss(t, 7.7, 8.7) * (1 - ss(t, s.d - 1.3, s.d - .2)); C = ["Lake village: Cortaillod-Est, Lake Neuchâtel, first oaks felled in the winter of 1010/1009 BC", "Engraving: Ferdinand Keller, The Lake Dwellings of Switzerland, 1866", "Stars: Yale Bright Star Catalogue, turned back three thousand years", "Several pictures were made with an image model. The voice is synthetic.", "Piano: FreePats project   ·   Cello: University of Iowa Electronic Music Studios"]
    for i, q in enumerate(C): K.text(q, W / 2, 440 + i * 50, 25, ASH if i else ASH, a, "light", "c")
    return K.over(black())
shots.TOTAL = end(73) + 9.6 + 14.5
