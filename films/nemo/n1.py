"""The loneliest place on Earth: an upright short. Every shot is a hard cut on the narration, with word-by-word captions on top."""
from kit import *
import scenes as _S, engine as _E
NEMO = (-123.393, -48.876); RAD = 2688 / 6371                                     # the point, and the angle to the nearest land
ISLES = (("Ducie Island", -124.79, -24.68), ("Motu Nui", -109.45, -27.20), ("Maher Island", -126.40, -72.98))
SKINC, DARK, WHITE = (.66, .45, .34), (.07, .08, .11), (1, 1, 1); SUN = (1.0, .80, .36); TEAL = (.10, .52, .62); DEEP = (.012, .055, .105)
s, e, w = T.s, T.e, T.w

# ------------------------------------------------------------------ captions
_SW = {"sixteen hundred": "1,600", "two hundred and fifty": "250"}
def _caps():
    out = []
    for i, l in T.d.items():
        if i == "_dur": continue
        W_ = [list(q) for q in l["words"]]
        for k, v in _SW.items():
            ks = k.split()
            for j in range(len(W_) - len(ks) + 1):
                if [q[0].lower() for q in W_[j:j + len(ks)]] == ks: W_[j:j + len(ks)] = [[v, W_[j][1], W_[j + len(ks) - 1][2]]]; break
        cur = []
        for q in W_:
            if cur and (len(" ".join(z[0] for z in cur + [q])) > 17 or cur[-1][0][-1] in ".,?!"): out.append(cur); cur = []
            cur.append(q)
        out.append(cur)
    return out
CAPS = _caps()
def captions(c, t, y=1370, size=92):
    for n, g in enumerate(CAPS):
        a = g[0][1] - .05; nx = CAPS[n + 1][0][1] - .05 if n + 1 < len(CAPS) else 1e9; b = min(nx, g[-1][2] + .45)
        if not a <= t < b: continue
        ws = [q[0].strip(".,").upper() for q in g]; sp = size * .27; wd = [tw(q, size, 600, .0) for q in ws]; tot = sum(wd) + sp * (len(ws) - 1); f = min(1, 960 / tot); k = f * lerp(.86, 1, outq(seg(t, a, a + .16)))
        with xf(c, W / 2, y, k):
            x = -tot / 2
            for q, z, d in zip(g, ws, wd):
                on = t >= q[1] - .04; hot = on and t < q[2] + .10
                g_, xs, _ = layout(z, size, 600, .0); bl = skia.TextBlob.MakeFromPosTextH(z, [x + v for v in xs], 0, font(size, 600)); c.drawTextBlob(bl, 0, 6, P((0, 0, 0), .55, 20, blur=9)); c.drawTextBlob(bl, 0, 0, P((0, 0, 0), .95, 13)); c.drawTextBlob(bl, 0, 0, P(SUN if hot else WHITE, 1)); x += d + sp

def shot(a, b, punch=.07):
    def deco(fn):
        def run_(c, t):
            z = 1 + punch * (1 - outq(seg(t, a, a + .45)))
            with xf(c, W / 2, H / 2, z, 0, px=W / 2, py=H / 2): fn(c, t)
            captions(c, t)
        run_.__name__ = fn.__name__; _S.SCENES.append(dict(name=fn.__name__, a=a, b=b, fi=0, fo=0, fn=run_)); return fn
    return deco
def big(c, tx, x, y, size, k, col=WHITE, w_=600, track=.02, align="c"):
    """A word that pops in"""
    if k <= 0: return
    q = outq(k); text(c, tx, x, y + 5, size, w_, (0, 0, 0), .6 * q, align, track, blur=10); text(c, tx, x, y + (1 - q) * size * .4, size, w_, col, clamp(k * 3), align, track)

# --------------------------------------------------------------------- water
def _sea():
    n = 1024; r = np.random.default_rng(4); fx, fy = np.meshgrid(np.fft.fftfreq(n) * n, np.fft.fftfreq(n) * n); k = np.hypot(fx * .75, fy * 1.5) + 1e-3
    def band(lo, hi, p): X = np.fft.fft2(r.normal(0, 1, (n, n))); y = np.fft.ifft2(X * k ** -p * (1 / (1 + (lo / k) ** 6)) * np.exp(-(k / hi) ** 2)).real; return (y / y.std()).astype(np.float32)
    big_, mid = band(5, 40, 1.2), band(12, 130, 1.1); rid = np.clip(1 - np.abs(mid) * 2.2, 0, 1) ** 2.2; v = .42 + .13 * big_ + .06 * mid; o = np.empty((n, n, 4), np.float32); a_, b_ = np.array((.010, .13, .25)), np.array((.05, .42, .54))
    for i in range(3): o[..., i] = np.clip(a_[i] + (b_[i] - a_[i]) * v + rid * (.05 + .10 * np.clip(big_, 0, 2)) * (.7, .95, 1)[i], 0, 1)
    o[..., 3] = 1; return o
_SEA = cached("nemo_sea", _sea); _SEAI = None
def topsea(c, z, cx, cy, t):
    """The sea from straight above. z: pixels per metre; it can zoom for ever because two sizes of the same waves take over from one another."""
    global _SEAI
    if _SEAI is None: _SEAI = np_image((_SEA * 255 + .5).astype(np.uint8))
    l = math.log2(z / 60); f = l - math.floor(l); f = 1 - f
    A, B_ = 2 ** (1 - f), 2 ** (-f)
    for sc, al in ((A * 1.2, 1.0), (B_ * 1.2, f)):
        m = skia.Matrix(); m.setScale(sc, sc); m.postTranslate(cx + 9 * math.sin(t * .8) * sc, cy + 14 * t * sc); c.drawPaint(P(shader=_SEAI.makeShader(skia.TileMode.kRepeat, skia.TileMode.kRepeat, skia.SamplingOptions(skia.FilterMode.kLinear), m), a=al))
def wave_y(x, t, amp=1.0, sd=0): return amp * (13 * math.sin(x * .0085 + t * 1.5 + sd) + 7 * math.sin(x * .021 - t * 2.1 + sd * 2) + 3 * math.sin(x * .047 + t * 3.0))
def water(c, y, t, top=(.10, .50, .60), bot=(.012, .10, .18), a=.80, amp=1.0, depth=900, sd=0, crest=.7):
    pts = [(x, y + wave_y(x, t, amp, sd)) for x in range(-90, W + 100, 18)]; p = smooth_path(pts); q = skia.Path(p); q.lineTo(W + 90, y + 5200); q.lineTo(-90, y + 5200); q.close()
    c.drawPath(q, P(shader=lgrad((0, y - 20), (0, y + depth), [(top, a), (bot, min(1, a + .15))]))); c.drawPath(p, P((.80, .96, 1), crest, 4))
_E._POSES["float"] = dict(hip=(0, .925, 0), feet=((.20, .10, 0), (-.23, .10, 0)), toes=(.9, .9), wrists=((.66, 1.36, .02), (-.66, 1.40, .02)), elbows=((.2, -1, -.2), (-.2, -1, -.2)), curl=.2)
_E._POSES["tread"] = dict(hip=(0, .925, 0), feet=((.13, .12, .10), (-.13, .16, -.16)), toes=(.7, .7), wrists=((.52, 1.13, .14), (-.52, 1.13, .14)), elbows=((.6, -1, -.4), (-.6, -1, -.4)), curl=.2)
def swimmer(c, x, y, h, t, gaze=.35, night=0.0, wave=0.0, turn=-1.25):
    """Someone afloat: y is the waterline"""
    q = _E._POSES; b = q["tread"]; sw = .07 * math.sin(t * 3.1); q["_tr"] = {**b, "wrists": ((.52 + sw, 1.13, .14 + sw), (-.52 - sw, 1.13, .14 - sw)), "feet": ((.13, .12, .10 + 2 * sw), (-.13, .16, -.16 - 2 * sw))}; kw = {}
    if wave > 0: z = .5 + .5 * math.sin(t * 9); kw = dict(pose2="_wv", k2=smoother(wave)); q["_wv"] = {**q["_tr"], "wrists": ((.52, 1.13, .14), (-(.36 + .22 * z), 1.72 - .06 * z, .16)), "elbows": ((.6, -1, -.4), (-1, -.7, -.1))}
    d = 1 - .62 * night; person(c, x, y + .72 * h, h, tuple(v * d for v in DARK), pose="_tr", turn=turn, top=tuple(v * (1 - .35 * night) for v in (1.0, .42, .10)), skin=tuple(v * d for v in SKINC), gaze=gaze, seed=2, form=.7, rim=((.55, .75, 1.0), .5 * night) if night else None, **kw)

# --------------------------------------------------------------------- globe
_LAND = cv2.GaussianBlur(geo.M[0].astype(np.float32) / 255, (0, 0), .8); _ICE = cv2.GaussianBlur((geo.M[1].astype(np.float32) / 255) * (geo.M[0] > 127), (0, 0), 1.0); _DES = cv2.GaussianBlur(geo.M[2].astype(np.float32) / 255, (0, 0), 9)
_SEAV = cv2.GaussianBlur(np.random.default_rng(2).normal(0, 1, _LAND.shape).astype(np.float32), (0, 0), 14); _SEAV /= _SEAV.std()
def globe(c, cx, cy, R, rot, tilt, a=1.0):
    c.drawCircle(cx, cy, R * 1.25, P(shader=rgrad((cx, cy), R * 1.25, [((.30, .70, 1), 0), ((.30, .70, 1), 0), ((.35, .75, 1), .55 * a), ((.30, .70, 1), 0)], [0, .785, .805, 1])))
    s_ = OUT(); x0, x1, y0, y1 = max(0, cx - R - 2), min(W, cx + R + 2), max(0, cy - R - 2), min(H, cy + R + 2)
    if x1 <= x0 or y1 <= y0: return
    ww, hh = max(2, int((x1 - x0) * s_)), max(2, int((y1 - y0) * s_)); X, Y = np.meshgrid((np.linspace(x0, x1, ww, dtype=np.float32) - cx) / R, -(np.linspace(y0, y1, hh, dtype=np.float32) - cy) / R); r2 = X * X + Y * Y; Z = np.sqrt(np.maximum(0, 1 - r2)); tl = math.radians(tilt)
    y_ = Y * math.cos(tl) + Z * math.sin(tl); z_ = -Y * math.sin(tl) + Z * math.cos(tl); lat = np.arcsin(np.clip(y_, -1, 1)); lon = np.arctan2(X, z_) + math.radians(rot); mx = (((lon / (2 * np.pi) + .5) % 1) * 2880).astype(np.float32); my = ((.5 - lat / np.pi) * 1440).astype(np.float32)
    g = lambda m: cv2.remap(m, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    ld, ic, de, sv = g(_LAND), g(_ICE), g(_DES), g(_SEAV); lit = np.clip(.40 + .75 * (Z * .75 - X * .35 + Y * .45), .10, 1.15); o = np.empty((hh, ww, 4), np.float32); al = np.clip((1 - np.sqrt(r2)) * R * s_ + .5, 0, 1) * a
    for i in range(3): sea = (.035, .24, .42)[i] + sv * (.006, .020, .026)[i]; l = (.24, .46, .25)[i] * (1 - de) + (.74, .60, .36)[i] * de; l = l * (1 - ic) + (.90, .95, 1)[i] * ic; o[..., i] = np.clip((sea * (1 - ld) + l * ld) * lit + (.10, .22, .30)[i] * (1 - Z) ** 3, 0, 1) * al
    o[..., 3] = al; c.drawImageRect(np_image(o), skia.Rect.MakeLTRB(x0, y0, x1, y1), LIN, skia.Paint())
_ST = np.random.default_rng(8).random((420, 4))
def space(c, t, a=1.0, dy=0.0):
    for q in range(3): m = _ST[q::3]; dots(c, np.stack([m[:, 0] * W, (m[:, 1] * H * 1.05 + dy * (.5 + .25 * q)) % (H * 1.05)], 1), (1.1, 1.7, 2.6)[q], (.88, .93, 1), a * (.45, .65, .9)[q])
def pin(c, x, y, t, k=1.0, r=11):
    for j in range(2): u = (t * .9 + j * .5) % 1; circle(c, x, y, r + 78 * u, EMBER, .8 * (1 - u) ** 1.5 * k, 5)
    glow(c, x, y, r * 6, EMBER, .8 * k); circle(c, x, y, r, EMBER, k); circle(c, x, y, r * .5, WHITE, k)

# --------------------------------------------------------------------- machines
def iss(c, x, y, sc, rot=0.0, heat=0.0, t=0.0, crew=False, broke=0.0):
    """The Space Station, about 109 units wide"""
    M_ = lambda q: mix(q, (1.0, .50, .16), .75 * heat); wh, gr = M_((.90, .92, .94)), M_((.55, .60, .66))
    with xf(c, x, y, sc, rot):
        for sd in (-1, 1):
            c.save()
            if broke: c.translate(sd * 26 * broke, -16 * broke); c.rotate(sd * 34 * broke)
            c.drawRect(skia.Rect.MakeLTRB(min(0, sd * 50), -1.6, max(0, sd * 50), 1.6), P(gr))
            for k_, X in enumerate((26, 34, 42, 50)):
                for u in (-1, 1):
                    r_ = skia.Rect.MakeLTRB(sd * X - 3.2, min(u * 3, u * 30), sd * X + 3.2, max(u * 3, u * 30)); c.drawRect(r_, P(shader=lgrad((0, u * 3), (0, u * 30), [M_((.80, .50, .16)), M_((.98, .72, .30)), M_((.66, .38, .13))]))); [c.drawLine(sd * X - 3.2, u * (3 + 2.7 * j), sd * X + 3.2, u * (3 + 2.7 * j), P((.22, .12, .05), .55, .35, cap=False)) for j in range(11)]; c.drawLine(sd * X, u * 3, sd * X, u * 30, P((.22, .12, .05), .7, .5, cap=False))
            [c.drawRect(skia.Rect.MakeXYWH(sd * 14 - 2.6 + j * 6 * sd, 2, 5, 15), P(wh)) for j in range(2)]; c.restore()
        for X, Y, w_, h_ in ((-3.6, -24, 7.2, 13), (-3.8, -10, 7.6, 11), (-3.8, 2, 7.6, 12), (-3.4, 15, 6.8, 13), (-15, 15.5, 11, 6.2), (4, 15.5, 12, 6.2), (-2.4, 28.5, 4.8, 7)):
            q = skia.Rect.MakeXYWH(X, Y, w_, h_); hz = w_ > h_; c.drawRoundRect(q, 1.6, 1.6, P(shader=lgrad((X, Y), (X, Y + h_) if hz else (X + w_, Y), [mix(wh, (0, 0, 0), .12), wh, mix(wh, (0, 0, 0), .5)], [0, .35, 1]))); [c.drawLine(X + (.6 if not hz else w_ * j / 3), Y + (h_ * j / 3 if not hz else .6), X + (w_ - .6 if not hz else w_ * j / 3), Y + (h_ * j / 3 if not hz else h_ - .6), P((.2, .22, .26), .45, .35, cap=False)) for j in (1, 2)]
        if crew:
            for j, (X, Y) in enumerate(((0, -17.5), (0, 8), (0, 21), (10, 18.6))): glow(c, X, Y, 6, SUN, .8); circle(c, X, Y, 2.0, SUN); circle(c, X, Y + .1, .75, (.12, .09, .07)); c.drawArc(skia.Rect.MakeLTRB(X - 1.3, Y + .9, X + 1.3, Y + 3.0), 180, 180, True, P((.12, .09, .07)))
def cargo(c, x, y, sc, rot=0.0, body=(.60, .72, .74), pan_=(.20, .36, .46), kind=0, one=False):
    """A cargo ship: two solar wings, a round nose and an engine; or a capsule; or a piece of a station"""
    dk = mix(body, (0, 0, 0), .55); sh = lambda x0, x1: lgrad((x0, 0), (x1, 0), [mix(body, (1, 1, 1), .10), body, dk], [0, .35, 1])
    with xf(c, x, y, sc, rot):
        if kind == 1: c.drawPath(poly([(-9, -20), (9, -20), (21, 14), (-21, 14)], True), P(shader=sh(-20, 20))); c.drawOval(skia.Rect.MakeLTRB(-21, 9, 21, 20), P(dk)); [circle(c, X, -4, 3.4, (.02, .06, .09)) for X in (-6, 6)]; c.drawRect(skia.Rect.MakeLTRB(-6, -25, 6, -20), P(dk)); return
        for sd in ((-1,) if one else (-1, 1)):
            c.drawRect(skia.Rect.MakeLTRB(min(sd * 9, sd * 46), -5, max(sd * 9, sd * 46), 9), P(pan_)); [c.drawLine(sd * (9 + 6.2 * j), -5, sd * (9 + 6.2 * j), 9, P(mix(pan_, WHITE, .35), .7, .7, cap=False)) for j in range(7)]; c.drawLine(sd * 9, 2, sd * 46, 2, P(mix(pan_, WHITE, .35), .7, .7, cap=False))
        L_ = 40 if kind == 2 else 22; c.drawRoundRect(skia.Rect.MakeLTRB(-10, -L_ + 4, 10, L_), 3, 3, P(shader=sh(-10, 10))); c.drawCircle(0, -L_ - 3, 11, P(shader=sh(-11, 11))); c.drawRect(skia.Rect.MakeLTRB(-3, -L_ - 19, 3, -L_ - 12), P(dk)); c.drawPath(poly([(-6, L_), (6, L_), (9, L_ + 7), (-9, L_ + 7)], True), P(dk)); [c.drawLine(-10, Y, 10, Y, P(dk, .8, 1, cap=False)) for Y in (-L_ * .4, L_ * .3)]; circle(c, 0, -L_ - 3, 3, (.02, .06, .09))
def bubbles(c, t, n=40, a=.5, up=120, seed=0):
    for i in range(n): r = 2 + 7 * h1(i, 3 + seed) ** 2; circle(c, W * h1(i, 1 + seed) + 14 * math.sin(t * 2 + i), H - (h1(i, 2 + seed) * H + t * up * (.5 + h1(i, 4))) % (H + 40), r, (.75, .95, 1), a * (.4 + .6 * h1(i, 5)), 2)
_BED = [(-.42, .62, 1.7, -24, 0), (.10, .30, 1.1, 16, 1), (.55, .72, 2.1, 28, 2), (.36, .10, .9, -38, 0), (.86, .36, 1.3, -14, 1), (-.10, .92, 2.3, 64, 0), (1.18, .80, 2.2, -30, 0), (1.42, .22, 1.1, 20, 2), (1.72, .60, 1.8, 12, 1), (2.02, .92, 2.4, -58, 2), (2.05, .28, 1.2, 34, 0), (-.72, .24, 1.1, 30, 2), (2.42, .55, 1.7, 22, 0), (.72, .02, .7, 20, 1), (1.12, .04, .75, -30, 0), (1.62, .0, .7, 40, 2), (.02, .0, .7, -20, 2)]
def seabed(c, y, t, cam=0.0, lift=1.0, clear=False):
    """The graveyard: rows of wrecks, far ones first"""
    far, near = (.045, .17, .23), (.02, .075, .11)
    for j, (dy, m) in enumerate(((-60, .0), (40, .3), (190, .65))):
        yy = y + dy; cl = tuple(v * lift for v in mix(far, near, m)); pr = .55 + .45 * m
        pts = [(x, yy + 26 * math.sin((x + cam * pr) * .006 + j * 2) + 12 * math.sin((x + cam * pr) * .017 + j)) for x in range(-90, W + 120, 30)]; p = smooth_path(pts); p.lineTo(W + 200, yy + 1500); p.lineTo(-200, yy + 1500); p.close(); c.drawPath(p, P(shader=lgrad((0, yy - 20), (0, yy + 260), [tuple(v * 1.55 for v in cl), cl])))
        for x, d, sc, r_, kd in sorted(_BED, key=lambda q: q[1]):
            if not (j / 3 <= d < (j + 1) / 3 or (j == 2 and d >= .66)): continue
            X = x * W - cam * (.55 + .45 * d); S_ = sc * 3.0
            if clear and d > .3 and .15 < x < 1.0: continue
            if -260 < X < W + 260: q = clamp(.45 + .75 * d) * lift; Y = yy + 26 * math.sin((X + cam * pr) * .006 + j * 2) - 8 * S_ + 40; glow(c, X, Y, 90 * S_ / 2, (.20, .70, .85), .16 * lift); cargo(c, X, Y, S_, r_, tuple(v * q for v in (.62, .84, .88)), tuple(v * q for v in (.18, .42, .56)), kd, one=h1(x, d) > .6); c.drawOval(skia.Rect.MakeLTRB(X - 26 * S_, Y + 15 * S_, X + 26 * S_, Y + 27 * S_), P(tuple(v * 1.35 for v in cl), 1, blur=12))
    [circle(c, (h1(i, 1) * W * 1.2 - cam * .8 * h1(i, 2) + 20 * t * (h1(i, 3) - .5)) % W, y - 900 + (h1(i, 2) * 1300 + 16 * t) % 1300, 1.4 + 2.2 * h1(i, 4), (.7, .95, 1), .45 * lift) for i in range(70)]

# ===================================================================== shots
A2 = s("a2") - .06
@shot(-1, A2, 0)
def hook(c, t):
    k = smoother(seg(t, .30, A2 - .15)); z = math.exp(lerp(math.log(400), math.log(470 / 6.371e6), k)); R = z * 6.371e6; cx, cy = W / 2, lerp(960, 830, k); g = 1 - seg(math.log(R), math.log(3200), math.log(16000))
    if g < 1: topsea(c, z, cx, cy, t); c.drawPaint(P(shader=rgrad((cx, cy), 1250, [((0, 0, 0), 0), ((0, .02, .05), .5)])))
    else: c.drawPaint(P((.008, .012, .024))); space(c, t)
    if g > 0:
        with layer(c, smooth(g * 1.3)):
            c.drawPaint(P((.008, .012, .024))); space(c, t); globe(c, cx, cy, R, NEMO[0] + 4 * (1 - k), NEMO[1])
    h = 1.72 * z
    if h > 5:
        r_ = 5 * math.sin(t * 1.3) - 14; c.save(); c.translate(cx, cy); c.rotate(r_); rp = [(1.0 + .5 * ((t * .45 + j / 3) % 1), 1 - (t * .45 + j / 3) % 1) for j in range(3)]; [c.drawOval(skia.Rect.MakeLTRB(-h * .50 * q, -h * .60 * q, h * .50 * q, h * .60 * q), P((.75, .95, 1), .28 * v * v, 5)) for q, v in rp]; c.drawOval(skia.Rect.MakeLTRB(-h * .36, -h * .46, h * .44, h * .56), P((0, .05, .10), .35, blur=max(1, h * .05)))
        person(c, 0, h * .52, h, DARK, pose="float", turn=-math.pi / 2, top=(1.0, .42, .10), skin=SKINC, seed=2, form=.8, gaze=0); c.restore()
    pk = seg(k, .35, .5)
    if pk > 0: pin(c, cx, cy, t, pk)
    o = 1 - S(t, A2 - .3, A2 - .1); big(c, "THE LONELIEST", W / 2, 330, 112, .6 + t * 3, WHITE, 600, 0); big(c, "PLACE ON EARTH", W / 2, 446, 112, .6 + t * 3, SUN, 600, 0)

B1 = s("b1") - .06
@shot(A2, B1)
def rise(c, t):
    a, b = A2, B1; g = w("a2", "closest") - .25; sp = w("a2", "space"); k = smoother(seg(t, g, sp + .1)); CAM = 4300 * k; sea = 1080; Y = lambda alt: sea - alt + CAM
    top = Y(4600); c.drawPaint(P(shader=lgrad((0, top), (0, Y(0)), [(.004, .006, .016), (.006, .012, .035), (.03, .11, .27), (.16, .44, .70), (.62, .84, .92)], [0, .28, .52, .80, 1]))); space(c, t, S(k, .5, .85), 500 * k)
    for i in range(9):
        y = Y(420 + 210 * i * 1.1) ; x = (h1(i, 1) * 1300 - 100 + 14 * t) % 1300 - 110
        if i != 1 and -200 < y < H + 200: q = 1.0 + 1.1 * h1(i, 2); [c.drawOval(skia.Rect.MakeXYWH(x + dx * q, y + dy * q, ww * q, hh * q), P(WHITE, .34, blur=16)) for dx, dy, ww, hh in ((0, 0, 260, 60), (50, -36, 130, 80), (130, -20, 110, 60))]
    if Y(0) < H + 700:
        circle(c, 850, Y(620), 74, (1, .95, .80), .95); glow(c, 850, Y(620), 420, (1, .85, .55), .55); water(c, Y(6) - 26, t * .8, (.16, .58, .68), (.03, .24, .36), 1, .5, sd=2, crest=.25); bob = 12 * math.sin(t * 2.1); swimmer(c, W / 2, Y(0) + bob, 620, t, lerp(.1, .55, S(t, a + .2, g))); water(c, Y(0), t, a=.70)
    u = S(k, .55, 1)
    if u > 0:
        y = lerp(-500, 800, outc(seg(k, .55, 1))) ; globe(c, W / 2, 2560 + 900 * (1 - u), 1150, NEMO[0], NEMO[1] + 10); iss(c, W / 2, y + 8 * math.sin(t * 1.4), 8.6, -9 + 2.0 * math.sin(t * .7), 0, t, True); big(c, "THE CLOSEST PEOPLE", W / 2, 370, 74, seg(t, sp - .1, sp + .25), SUN)

B2 = s("b2") - .06
@shot(B1, B2)
def nemo(c, t):
    a, b = B1, B2; c.drawPaint(P((.008, .012, .024))); space(c, t); nm = w("b1", "Nemo"); pa = w("b1", "Pacific"); k = outc(seg(t, a, nm + .25)); R = lerp(400, 500, S(t, a, b)); cx, cy = W / 2, 830; rot = lerp(-10, NEMO[0] - 6, k) - 3 * (t - nm) * (t > nm); tilt = lerp(-8, -34, k); globe(c, cx, cy, R, rot, tilt); x, y, z = place(*NEMO, cx, cy, R, rot, tilt)
    q = seg(t, nm - .18, nm + .02); pin(c, x, y - 700 * (1 - inc(q)) if q < 1 else y, t, 1 if q > 0 else 0, 15)
    big(c, "POINT NEMO", W / 2, 268, 128, seg(t, nm - .05, nm + .3), SUN, 600, .02); u = seg(t, pa - .1, pa + .3)
    if u > 0: xx, yy, _ = place(-140, 6, cx, cy, R, rot, tilt); big(c, "PACIFIC OCEAN", cx - 10, yy, 46, u, (.75, .93, 1), 500, .22)

B3 = s("b3") - .06
@shot(B2, B3)
def around(c, t):
    a, b = B2, B3; c.drawPaint(P((.008, .012, .024))); an, si = w("b2", "any"), w("b2", "sixteen"); R = lerp(560, 1010, smoother(seg(t, a, si - .2))); cx, cy = W / 2, 820; globe(c, cx, cy, R, NEMO[0], NEMO[1]); r = math.sin(RAD) * R; k = smooth(seg(t, a + .35, si)); n = 12
    for i in range(n): th = i * 2 * math.pi / n + .26; q = r * k; c.drawLine(cx, cy, cx + q * math.cos(th), cy + q * math.sin(th), P(WHITE, .45, 3)); X, Y = cx + q * math.cos(th), cy + q * math.sin(th); circle(c, X, Y, 9, EMBER, 1 - .7 * S(t, si, si + .5))
    circle(c, cx, cy, r * k, SUN, .9, 5); c.drawCircle(cx, cy, r * k, P(SUN, .10))
    for i, (nm, lo, la) in enumerate(ISLES):
        x, y, z = place(lo, la, cx, cy, R, *NEMO); u = seg(t, si - .15 + .14 * i, si + .2 + .14 * i)
        if u > 0: circle(c, x, y, 12 * outq(u), (.55, .95, .55)); circle(c, x, y, 12 + 40 * u, (.55, .95, .55), .8 * (1 - u), 4); text(c, nm, x + (0, 22, 26)[i], y + (-30, -30, -26)[i], 34, 500, WHITE, u, "c" if i == 0 else "l")
    pin(c, cx, cy, t, 1, 14); u = seg(t, a + .35, si + .35)
    if u > 0: big(c, f"{int(1670 * smooth(u)):,} MILES", W / 2, 262, 124, 1, SUN, 600, 0); big(c, "TO THE CLOSEST LAND", W / 2, 334, 46, seg(t, si, si + .3), WHITE, 500, .10)

B4 = s("b4") - .06
@shot(B3, B4)
def up(c, t):
    a, b = B3, B4; c.drawPaint(P(shader=lgrad((0, 0), (0, 1230), [(.004, .006, .016), (.008, .02, .06), (.05, .20, .42), (.40, .72, .86)], [0, .36, .68, 1]))); space(c, t, .7); tw_ = w("b3", "two"); k = smoother(seg(t, w("b3", "flies") - .2, tw_ + .35)); sea = 1215; top = 620
    y = lerp(sea - 60, top + 170, k); x = 330; c.drawLine(x, sea - 60, x, y, P(SUN, 1, 6)); [c.drawLine(x - 18, q, x + 18, q, P(SUN, 1, 6)) for q in (sea - 60, y)]
    X = lerp(-420, W / 2 - 10, outc(seg(t, a, a + 1.2))) + 16 * (t - a); iss(c, X, 560, 7.4, -7, 0, t, True); glow(c, 540, sea - 40, 200, EMBER, .18); swimmer(c, 640, sea + 8 * math.sin(t * 2), 260, t, .6); water(c, sea, t, a=.78, amp=.7); big(c, f"{int(250 * k)} MILES", 372, lerp(sea - 110, 960, S(k, 0, .5)), 104, 1 if k > 0 else 0, SUN, 600, 0, "l"); big(c, "STRAIGHT UP", 376, 1022, 46, seg(t, tw_ + .2, tw_ + .5), WHITE, 500, .1, "l")

C1 = s("c1") - .06
@shot(B4, C1)
def compare(c, t):
    a, b = B4, C1; c.drawPaint(P(shader=lgrad((0, 0), (0, H), [(.006, .010, .024), (.012, .035, .085)]))); space(c, t, .7); cl, an = w("b4", "closer"), w("b4", "anybody"); m = .47; R = 3959 * m; cx, gy = W / 2, 1090; cy = gy + R * math.cos(RAD / 2); pt = lambda th, r: (cx + r * math.sin(th), cy - r * math.cos(th)); th0, th1 = -RAD / 2, RAD / 2
    c.drawCircle(cx, cy, R + 46, P(shader=rgrad((cx, cy), R + 46, [((.3, .7, 1), 0), ((.35, .75, 1), .45), ((.3, .7, 1), 0)], [R / (R + 46) - .004, R / (R + 46), 1]))); c.drawCircle(cx, cy, R, P(shader=lgrad((0, gy - 60), (0, gy + 500), [(.07, .42, .56), (.015, .11, .20)])))
    x0, y0 = pt(th0, R); x1, y1 = pt(th1, R); fly = seg(t, a, w("b4", "head") + .1); th = lerp(-.62, th0, outc(fly)); xi, yi = pt(th, R + 250 * m); k2 = smoother(seg(t, an - .5, an + .35)); k1 = smoother(seg(t, w("b4", "over") - .1, w("b4", "head") + .15))
    if k2 > 0: pts = [pt(lerp(th0, th1, k2 * j / 40), R + 12) for j in range(41)]; c.drawPath(poly(pts), P(WHITE, .95, 9))
    if k1 > 0: c.drawLine(x0, y0 - 12, *pt(th0, lerp(R + 12, R + 250 * m, k1)), P(SUN, 1, 9))
    c.save(); c.translate(x1, y1 + 6); c.rotate(math.degrees(th1)); c.drawPath(smooth_path([(-74, 10), (-40, -14), (10, -22), (60, -10), (84, 10)], True), P((.93, .80, .50))); c.drawPath(smooth_path([(6, -14), (12, -60), (0, -112)]), P((.42, .28, .16), 1, 9)); [c.drawPath(smooth_path([(0, -112), (dx * .55, -132 + abs(dx) * .1), (dx, -96 + abs(dx) * .25)]), P((.30, .66, .32), 1, 12)) for dx in (-62, -34, 34, 62)]; person(c, -30, -12, 78, DARK, top=(.45, .75, .95), skin=SKINC, who="man", turn=-1.4, seed=1); c.restore()
    c.save(); c.clipRect(skia.Rect.MakeLTRB(x0 - 120, y0 - 200, x0 + 120, y0 + 6)); swimmer(c, x0, y0 + 2, 150, t, .6); c.restore(); iss(c, xi, yi, 2.1, math.degrees(th), 0, t, True)
    f = 860 / 1670
    for j, (nm, v, k, col, y) in enumerate((("TO THE ASTRONAUTS", 250, k1, SUN, 330), ("TO THE CLOSEST LAND", 1670, k2, WHITE, 560))):
        if k > 0: text(c, nm, 110, y, 42, 500, col, clamp(k * 4), "l", .08); c.drawRoundRect(skia.Rect.MakeXYWH(110, y + 28, max(12, v * f * k), 46), 10, 10, P(col)); text(c, f"{int(v * k):,} miles", 110 + (v * f * k + 24 if j == 0 else 0), y + (68 if j == 0 else 136), 54, 600, col, clamp(k * 4), "l", 0)

C3 = s("c3") - .06
@shot(C1, C3)
def dive(c, t):
    a, b = C1, C3; lk = w("c1", "Look") - .05; gr = w("c2", "graveyard"); sh = w("c2", "spaceships"); k = smoother(seg(t, lk, gr + .1)); BED = 5000; cam = lerp(0, BED - 1020 + 760, k); Y = lambda d: 760 + d - cam; d0 = cam
    c.drawPaint(P(shader=lgrad((0, Y(0)), (0, Y(BED)), [(.12, .56, .66), (.035, .27, .40), (.014, .10, .18), (.010, .045, .085)], [0, .22, .55, 1])))
    if Y(0) > -200:
        c.drawRect(skia.Rect.MakeLTRB(-90, -900, W + 90, Y(0) + 20), P(shader=lgrad((0, Y(-800)), (0, Y(0)), [(.20, .50, .74), (.70, .88, .94)]))); water(c, Y(0), t, (.14, .58, .68), (.03, .26, .38), .9, 1, 1100)
    if Y(700) > -300: swimmer(c, W / 2, Y(0) + 12 * math.sin(t * 2), 640, t, lerp(.1, -.55, S(t, lk - .2, lk + .25))); water(c, Y(0), t, (.14, .58, .68), (.03, .26, .38), .30, 1, 1100)
    for i in range(6): x = 100 + 190 * i + 30 * math.sin(t * .5 + i); L_ = 1500; c.drawPath(poly([(x, Y(0)), (x + 60, Y(0)), (x + 250, Y(L_)), (x + 20, Y(L_))], True), P(shader=lgrad((0, Y(0)), (0, Y(L_)), [((.7, .97, 1), .15), ((.7, .97, 1), 0)]), blur=12))
    v = seg(t, lk, gr); [c.drawLine(X, y_, X, y_ + 60 + 240 * math.sin(math.pi * v), P((.75, .97, 1), .35 * math.sin(math.pi * v), 3)) for X, y_ in ((W * h1(i, 1), (h1(i, 2) * 2300 - cam * (.7 + .6 * h1(i, 3))) % 2300 - 320) for i in range(34))] if 0 < v < 1 else None
    bubbles(c, t, 30, .5 * (1 - S(k, .5, .9)))
    if Y(BED) < H + 500: l = lerp(.55, 1.25, S(t, gr - .1, gr + .25)) * lerp(1, 1.12, S(t, sh, sh + .2)); seabed(c, Y(BED), t, 60 * (t - gr), l, True); c.drawPath(poly([(W / 2 - 60, -100), (W / 2 + 60, -100), (W + 60, 1300), (-60, 1300)], True), P(shader=lgrad((0, 0), (0, 1300), [((.5, .92, 1), .14), ((.5, .92, 1), .02)]), blur=40)); hero(c, W / 2 + 10 - 20 * (t - gr), Y(BED) - 170, t, l)
    if t > sh - .1: big(c, "SPACESHIP", W / 2, 330, 108, seg(t, sh - .05, sh + .25), WHITE, 600, .04); big(c, "GRAVEYARD", W / 2, 446, 108, seg(t, sh + .03, sh + .33), SUN, 600, .04)
def hero(c, x, y, t, l): glow(c, x, y, 420, (.25, .80, .95), .22 * l); cargo(c, x, y, 7.6, 17, tuple(min(1, v * l) for v in (.60, .80, .84)), tuple(v * l for v in (.17, .40, .54)), 0); c.drawOval(skia.Rect.MakeLTRB(x - 330, y + 135, x + 230, y + 330), P(tuple(v * l for v in (.040, .160, .215)), 1, blur=24))

C4 = s("c4") - .06
def fall(t, t0, t1, x0, x1, y0, y1): u = seg(t, t0, t1); return lerp(x0, x1, u), lerp(y0, y1, u ** 1.25), u
@shot(C3, C4)
def crash(c, t):
    a, b = C3, C4; sea = 1120; cr = w("c3", "crash"); no = w("c3", "nobody"); sk = 9 * math.exp(-max(0, t - cr) * 4) * (t > cr); c.translate(sk * math.sin(t * 60), sk * math.cos(t * 47)); c.drawPaint(P(shader=lgrad((0, 0), (0, sea), [(.03, .03, .10), (.16, .09, .26), (.62, .22, .28), (1.0, .58, .30)], [0, .4, .78, 1]))); space(c, t, .55); [c.drawOval(skia.Rect.MakeXYWH(-200 + 400 * i, 880 + 46 * (i % 3), 520, 38), P((.36, .12, .24), .5, blur=14)) for i in range(4)]
    water(c, sea - 14, t * .7, (.70, .34, .36), (.10, .09, .20), 1, .4, sd=3, crest=.3)
    F = [(a - .5, cr + .06, 1010, 560, 60, sea, 3.6, 0), (cr + .1, cr + 1.1, 880, 250, 130, sea - 8, 2.0, 1), (cr + .5, cr + 1.6, 1040, 850, -60, sea - 5, 2.3, 2), (no - .1, no + .8, 700, 420, -80, sea - 6, 1.8, 0)]
    for t0, t1, x0, x1, y0, y1, sc, kd in F:
        x, y, u = fall(t, t0, t1, x0, x1, y0, y1)
        if 0 < u < 1:
            for j in range(34): v = max(0, u - .011 * j * 1.2); X, Y = lerp(x0, x1, v), lerp(y0, y1, v ** 1.25); q = 1 - j / 34; circle(c, X + 7 * j * .3 * math.sin(j * 2 + t * 20), Y, sc * (3 + 9 * q), mix((.55, .16, .12), (1, .72, .30), q), .50 * q)
            an = math.degrees(math.atan2(y1 - y0, x1 - x0)) + 90; glow(c, x, y, 90 * sc, (1, .55, .20), .8); cargo(c, x, y, sc, an + 180, (.95, .70, .50), (.60, .30, .20), kd); glow(c, x, y + 10 * sc, 40 * sc, (1, .85, .5), .8)
        d = t - t1
        if 0 < d < 2.2:
            for j in range(70): vx = (h1(j, sc) - .5) * 330 * sc / 2; vy = -(260 + 560 * h1(j, 3)) * (sc / 2.6) ** .7; X, Y = x1 + vx * d, y1 + vy * d + 760 * d * d; circle(c, X, Y, sc * (.9 + 2.2 * h1(j, 5)), (1, .93, .88), .9 * (Y < y1 + 20))
            h_ = 300 * sc / 3 * math.sin(min(1, d / .9) * math.pi) if d < .9 else 0
            if h_ > 4: [c.drawPath(smooth_path([(x1 + q * 9 * sc - 9 * sc, y1 + 6), (x1 + q * 13 * sc - 4 * sc, y1 - h_ * v * .55), (x1 + q * 19 * sc, y1 - h_ * v), (x1 + q * 13 * sc + 5 * sc, y1 - h_ * v * .5), (x1 + q * 9 * sc + 9 * sc, y1 + 6)]), P((1, .90, .84), .62, blur=5)) for q, v in ((-3, .42), (-2, .70), (-1, .86), (0, 1.1), (1, .92), (2, .64), (3, .38))]
            [c.drawOval(skia.Rect.MakeLTRB(x1 - q * 60 * sc, y1 + 22 - q * 9 * sc, x1 + q * 60 * sc, y1 + 22 + q * 9 * sc), P((1, .88, .82), .7 * (1 - d / 2.2), 4)) for q in (d * 1.2, d * .7)]
    water(c, sea + 70, t, (.46, .20, .30), (.05, .05, .13), .85, .8, sd=1, crest=.35); u = seg(t, no - .1, no + .2)
    if u > 0: big(c, "PEOPLE HERE: 0", W / 2, 400, 118, u, WHITE, 600, 0)

D1 = s("d1") - .06
@shot(C4, D1)
def bed(c, t):
    a, b = C4, D1; c.drawPaint(P(shader=lgrad((0, 0), (0, H), [(.018, .12, .20), (.012, .065, .115), (.008, .035, .06)], [0, .5, 1]))); hu, mo = w("c4", "hundreds"), w("c4", "More"); dk = pulse(t, w("c4", "dark") - .12, mo + .1, .18, .4); l = 1.2 * (1 - .72 * dk); cam = 190 * (t - a); seabed(c, 900, t, cam + 120, l); bubbles(c, t, 14, .3, 60, 7)
    if dk > 0: x = W / 2 + 330 * math.sin((t - mo) * 1.2); glow(c, x, 900, 420, (.4, .9, 1), .20 * dk)
    big(c, "HUNDREDS", W / 2, 400, 138, min(seg(t, hu - .05, hu + .2), 1 - seg(t, w("c4", "dark") - .25, w("c4", "dark") - .1)), SUN, 600, .02)
    u = smoother(seg(t, mo - .05, w("c4", "deep") + .1))
    if u > 0: x = 150; y1 = lerp(240, 1010, u); c.drawLine(x - 60, 240, x + 60, 240, P((.7, .95, 1), 1, 6)); c.drawLine(x, 240, x, y1, P(SUN, 1, 6)); c.drawPath(poly([(x - 18, y1 - 22), (x, y1 + 4), (x + 18, y1 - 22)]), P(SUN, 1, 6)); text(c, "surface", x + 78, 252, 38, 500, (.7, .95, 1), 1, "l"); big(c, "2+ MILES", x + 40, 640, 116, seg(t, mo, mo + .3), SUN, 600, 0, "l"); big(c, "DOWN", x + 44, 712, 56, seg(t, mo + .1, mo + .4), WHITE, 500, .1, "l")

D2 = s("d2") - .06
@shot(D1, D2)
def deorbit(c, t):
    a, b = D1, D2; c.drawPaint(P(shader=lgrad((0, 0), (0, 1240), [(.004, .006, .018), (.02, .03, .09), (.10, .10, .24), (.40, .20, .30)], [0, .4, .75, 1]))); space(c, t); st = w("d1", "station"); u = seg(t, a, b); x, y = lerp(760, 450, u), lerp(500, 1010, u ** 1.4); ht = S(t, a + .4, st + .7); br = smooth(seg(t, w("d1", "here") - .2, b)); water(c, 1200, t * .7, (.32, .20, .32), (.03, .04, .11), 1, .6, crest=.3)
    for j in range(46): v = max(0, u - .008 * j); X, Y = lerp(760, 450, v), lerp(500, 1010, v ** 1.4); q = 1 - j / 46; circle(c, X + (j * 2.4) * math.sin(j * 2.3), Y - j * 9 * ht, 12 + 70 * q, mix((.60, .16, .10), (1, .66, .26), q), .16 * q * ht, blur=8)
    glow(c, x, y, 620, (1, .48, .16), .75 * ht); iss(c, x, y, 7.4 - 1.2 * u, -14 - 16 * u, ht, t, False, br); glow(c, x, y + 60, 230, (1, .82, .5), .75 * ht)
    for j in range(int(26 * br)): d = br * (.3 + h1(j, 1)); circle(c, x + (h1(j, 2) - .5) * 620 * d, y - 330 * d * h1(j, 3) + 60, 3 + 6 * h1(j, 4), (1, .80, .42), .9)
    glow(c, x, 1215, 380 * ht, (1, .5, .2), .35 * ht); big(c, "THE PLAN", W / 2, 268, 60, seg(t, st - .1, st + .2), WHITE, 500, .10); big(c, "2030 OR LATER", W / 2, 378, 108, seg(t, st, st + .3), SUN, 600, 0)

@shot(D2, T.dur + 1)
def night(c, t):
    a = D2; al, cm, lk, fo = w("d2", "alone"), w("d3", "comments"), w("d3", "like"), w("d3", "follow"); k = smoother(seg(t, a, al + .3)); sea = 1170; night_sky(c, 205 + .5 * (t - a), 46, 620, lat=-48.9, mw=1.1, st=1, t=t, gain=1.7, boost=1.7, cy=700, top=("#050a1c", "#0a1a38", "#17405f")); wv = min(S(t, fo - .1, fo + .3), 1)
    with xf(c, W / 2, sea, lerp(1.9, 1.0, k), 0, px=W / 2, py=sea):
        water(c, sea - 12, t * .7, (.10, .30, .42), (.02, .08, .16), 1, .4, sd=2, crest=.3); glow(c, W / 2, sea - 40, 260, (.45, .75, 1), .14); swimmer(c, W / 2, sea + 7 * math.sin(t * 1.9), 330, t, lerp(.45, .05, S(t, s("d3") - .2, s("d3") + .3)), .30, wv); water(c, sea, t, (.09, .28, .40), (.015, .07, .14), .80, .7, crest=.5)
    u = min(seg(t, w("d2", "would") - .05, w("d2", "would") + .25), 1 - seg(t, s("d3") - .2, s("d3") - .05)); big(c, "COULD YOU?", W / 2, 420, 132, u, SUN, 600, .02)
    for i, (t0, x) in enumerate(((cm, 300), (lk, 540), (fo, 780))):
        q = seg(t, t0 - .08, t0 + .24)
        if q <= 0: continue
        z = outq(q) * (1 + .28 * math.sin(math.pi * seg(t, t0 + .02, t0 + .30))) * (1 + .03 * math.sin(t * 5 + i)); y = 560
        with xf(c, x, y, z):
            c.drawCircle(0, 8, 98, P((0, 0, 0), .4, blur=14)); circle(c, 0, 0, 96, (WHITE, (.95, .22, .28), SUN)[i])
            if i == 0: c.drawRoundRect(skia.Rect.MakeLTRB(-50, -44, 50, 26), 20, 20, P((.08, .20, .36))); c.drawPath(poly([(-28, 20), (-34, 54), (4, 22)], True), P((.08, .20, .36))); [circle(c, X, -9, 7, WHITE) for X in (-24, 0, 24)]
            if i == 1: p = skia.Path(); p.moveTo(0, 50); p.cubicTo(-86, -8, -46, -66, 0, -24); p.cubicTo(46, -66, 86, -8, 0, 50); c.drawPath(p, P(WHITE))
            if i == 2: c.drawLine(-42, 0, 42, 0, P((.12, .10, .06), 1, 18)); c.drawLine(0, -42, 0, 42, P((.12, .10, .06), 1, 18))
        text(c, ("comment", "like", "follow")[i], x, y + 152, 44, 600, WHITE, q, "c", .02)
    [circle(c, 540 + 110 * math.sin(i * 2.2 + t), 540 - 330 * v, 0) or heart_(c, 540 + 120 * (h1(i, 2) - .5) + 24 * math.sin(4 * t + i), 480 - 330 * v, .34 * (1 - v * .4), 1 - v) for i, v in ((i, (t - lk - .22 * i) / 1.5) for i in range(9)) if 0 < v < 1]
def heart_(c, x, y, z, a):
    with xf(c, x, y, z): p = skia.Path(); p.moveTo(0, 50); p.cubicTo(-86, -8, -46, -66, 0, -24); p.cubicTo(46, -66, 86, -8, 0, 50); c.drawPath(p, P((1, .30, .36), a))
