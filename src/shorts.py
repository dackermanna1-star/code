"""What the upright shorts share: hard cuts, word-by-word captions, the sea, a full-colour globe, spacecraft."""
from kit import *
import scenes as _S, engine as _E, narration as _N
SKINC, DARK, WHITE = (.66, .45, .34), (.07, .08, .11), (1, 1, 1); SUN = (1.0, .80, .36); TEAL = (.10, .52, .62); DEEP = (.012, .055, .105)
s, e, w = T.s, T.e, T.w

# ------------------------------------------------------------------ captions
_SW = getattr(_N, "SWAP", {})                                                     # spoken number -> what the caption shows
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

