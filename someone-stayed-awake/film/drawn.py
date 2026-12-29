"""The drawn scenes: marks, lines of time, the old sky, the falling glass, the turning field, and the last hundred thousand nights."""
from real import *

def dim(f, a): f *= 1 - a; return f
def slab(f, x, y, w, h, col, a=1.0, r=0):
    m = np.clip(np.minimum(np.minimum(XX - x, x + w - XX), np.minimum(YY - y, y + h - YY)) + .5, 0, 1); return over(f, col, m, a)
def dashed(f, pts, color=BONE, a=1.0, w=1.2, on=9, off=8):
    pts = np.asarray(pts, np.float32); s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(pts, axis=0).T))]); L_ = s[-1]; k = 0.0
    while k < L_: q = np.interp([k, min(k + on, L_)], s, pts[:, 0]), np.interp([k, min(k + on, L_)], s, pts[:, 1]); polyline(f, np.stack(q, 1), color, a, w); k += on + off
    return f

# ------------------------------------------------------------------ the sign
def marks(t, d, q, bg):
    k = .80 * ramp(t, 0, 1.2); f = bg * np.float32([1 - k, 1 - k * 1.05, 1 - k * 1.07]); a = ramp(t, q("p8", "filled") - .5, q("p8", "filled") + .2); e = ramp(t, q("p8", "empty") - .4, q("p8", "empty") + .8); out = 1 - ramp(t, d - 1.3, d - .4); x = lerp(W / 2, W / 2 - 330, smoother((t - q("p8", "empty") + .9) / 1.3)); y = H / 2 - 30
    glow(f, x, y, 120, AMBER, .10 * a * out); disc(f, x, y, 46 * (.8 + .2 * a), AMBER, a * out, 1.2); text(f, "found", x, y + 118, 34, "serif", BONE, ramp(t, q("p8", "found") - .2, q("p8", "found") + .5) * out, anchor="c")
    if e: ring(f, W / 2 + 330, y, 45, BONE, out, 2.6, -math.pi / 2, -math.pi / 2 + 2 * math.pi * e + .001); text(f, "guessed", W / 2 + 330, y + 118, 34, "serif", BONE, ramp(t, q("p8", "guessing") - .2, q("p8", "guessing") + .4) * out, anchor="c")
    return f

# ------------------------------------------------------------------ a line of time, now on the right
TX0, TX1, TSPAN = 200, 1720, 820e3
def tx(years): return TX1 - (TX1 - TX0) * years / TSPAN
def tline(f, y, a, k=1.0, you=0.0, now=1.0):
    if a <= 0: return f
    polyline(f, [(lerp(TX1, TX0, k), y), (TX1, y)], BONE, .75 * a, 1.7); point(f, TX1, y, BONE, a * now, 2.6); text(f, "now", TX1, y + 44, 24, "sans", (.74, .735, .71), a * now, anchor="c")
    if you: point(f, tx(780e3), y, AMBER, a * you, 4.4); text(f, "you", tx(780e3), y + 46, 28, "serif", AMBER, a * you, anchor="c"); text(f, "780,000 years ago", tx(780e3), y - 30, 22, "sans", (.80, .79, .76), a * you, anchor="c")
    return f
def fireline(t, d, q, bg):
    k0 = q("p10", "oldest") - .3; a = ramp(t, k0, k0 + .8) * (1 - ramp(t, q("p10", "You", 1) - .8 if False else d - 1.6, d - .7)); f = bg * (1 - .55 * a * smarr((YY / H - .45) / .3)[..., None]); y = 812; tline(f, y, a, smoother((t - k0) / 1.4), ramp(t, q("p10", "twice") - 1.1, q("p10", "twice") - .4)); k = ramp(t, q("p10", "four") - .4, q("p10", "four") + .3) * a
    if k: disc(f, tx(400e3), y, 7.2, AMBER, k); text(f, "the oldest good evidence of lighting a fire", tx(400e3), y - 64, 25, "sans", (.92, .91, .88), k, anchor="c"); text(f, "Barnham, England, 400,000 years ago", tx(400e3), y - 32, 21, "sans", (.68, .675, .65), k, anchor="c")
    return f
def handline(f, t, q, a=1.0):
    y = 880; k0 = q("p14", "sixty") - .3 if a else 0; a = a * ramp(t, k0, k0 + .8); f *= 1 - .62 * a * smarr((YY / H - .62) / .2)[..., None]; tline(f, y, a, smoother((t - k0) / 1.2), ramp(t, q("p14", "than") - .3, q("p14", "than") + .3)); k = ramp(t, k0 + .5, k0 + 1.1) * a; disc(f, tx(68e3), y, 7.2, AMBER, k); text(f, "the oldest painting", tx(68e3) - 6, y - 32, 24, "sans", (.92, .91, .88), k, anchor="c"); return f

# ------------------------------------------------------------------ the old sky
PLOUGH = ["Alkaid", "Mizar", "Alioth", "Megrez", "Phecda", "Merak", "Dubhe"]; ORION = [("Betelgeuse", "Bellatrix"), ("Bellatrix", "Mintaka"), ("Mintaka", "Alnilam"), ("Alnilam", "Alnitak"), ("Alnitak", "Betelgeuse"), ("Mintaka", "Rigel"), ("Rigel", "Saiph"), ("Saiph", "Alnitak"), ("Betelgeuse", "Meissa"), ("Meissa", "Bellatrix")]
def where(n, years=-780000): return starfield(years)[0][index()[n]].astype(float)
def slerp(a, b, u): a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); w = math.acos(np.clip(a @ b, -1, 1)); return (np.sin((1 - u) * w) * a + np.sin(u * w) * b) / math.sin(w) if w > 1e-5 else a
def oldsky(t, d, q):
    pl = sum(where(n) for n in PLOUGH); pl /= np.linalg.norm(pl); si = where("Sirius"); al = where("Alnilam"); ori = where("Alnilam") * .8 + where("Betelgeuse") * .35 + where("Rigel") * .2; ori /= np.linalg.norm(ori)
    ts, to = q("p11", "Sirius"), q("p11", "Orion"); u1, u2 = smoother((t - ts + 2.1) / 2.6), smoother((t - to + 2.6) / 2.9); c = slerp(slerp(pl, si, u1), ori, u2); F = lerp(lerp(930, 1250, u1), 1700, u2) * (1 + .012 * t / 10); M = lookat(c, roll=lerp(lerp(-14, 6, u1), -8, u2) + .35 * t); f = heavens(M, F, t=t, gain=1.45, skylight=.020); dk = lambda s: (.80, .84, .90) if s else BONE
    P = lambda n, y=-780000: (lambda r: (r[0][0], r[1][0], r[2][0]))(project(M, F, where(n, y)))
    a = window(t, q("p11", "Plough") - .2, ts - 1.4, .5, .7)
    if a:
        s = [P(n) for n in PLOUGH]; k = (t - q("p11", "Plough") + .1) / 1.7
        for i in range(6): (s[i][2] > .1 and s[i + 1][2] > .1) and path_reveal(f, [s[i][:2], s[i + 1][:2]], clamp(k * 6 - i), (.75, .82, .95), .75 * a, 1.5)
        [ring(f, x, y, 13, (.75, .82, .95), .7 * a, 1.2) for x, y, z in s if z > .1]
        # what it looks like now, small
        M0 = lookat(sum(where(n, 0) for n in PLOUGH), roll=0); s0 = [project(M0, 520, where(n, 0)) for n in PLOUGH]; z0 = [(sx[0] - W / 2 + 270, sy[0] - H / 2 + 880) for sx, sy, _ in s0]; b = a * ramp(t, q("p11", "pieces") - .2, q("p11", "pieces") + .5); polyline(f, z0 + [z0[3]], (.70, .72, .76), .6 * b, 1.2); [disc(f, *p, 3.0, BONE, b) for p in z0]; text(f, "the Plough, now", 270, 985, 22, "sans", (.70, .70, .69), b, anchor="c")
    a = window(t, ts - .3, to - 1.2, .5, .6)
    if a: x, y, z = P("Sirius"); ring(f, x, y, 26, (.75, .82, .95), .85 * a, 1.4); text(f, "Sirius", x + 44, y + 9, 27, "sans", BONE, a)
    a = ramp(t, to - .3, to + .4)
    if a:
        k = (t - to + .2) / 1.8; g = window(t, q("p11", "crooked") - .5, d - 1, .7, 1.2)
        for i, (m, n) in enumerate(ORION): p0, p1 = P(m), P(n); path_reveal(f, [p0[:2], p1[:2]], clamp(k * 5 - i * .5), (.80, .86, .97), .75 * (1 - ramp(t, d - 2.2, d - .8)), 1.6)
        if g: [dashed(f, [P(m, 0)[:2], P(n, 0)[:2]], (.93, .70, .42), .55 * g, 1.2) for m, n in ORION]; x, y, _ = P("Betelgeuse", 0); text(f, "Orion, now", x - 26, y - 20, 23, "sans", AMBER, .9 * g, anchor="r")
    return mark(f, "The real stars, moved back 780,000 years along their paths", window(t, 1.2, ts - 1.6, .7, .7) if False else window(t, to + 1.4, d - .8, .7, .7), True)

# ------------------------------------------------------------------ the idea that lasted
def axeline(t, d, q, axes):
    """The same shape, again and again, for a million and a half years."""
    f = black(); k0, y = q("p22", "went") - .3, 850; sp = 1.95e6; X = lambda yr: 1720 - 1520 * yr / sp; a = ramp(t, k0, k0 + .8) * (1 - ramp(t, d - 1.4, d - .4)); run = clamp((t - k0) / (q("p22", "half") + .7 - k0)); yr = lerp(1.76e6, .2e6, smooth(run)); n = len(axes); u = run * 25; i = int(u); im = axes[(i * 7) % n]; h, w = im.shape[:2]; k = 660 / h; z = cover(im, 1.0, out=(int(w * k), 660)); x0 = int(W / 2 - z.shape[1] / 2); big = 1 - .0 * a; f[70:730, x0:x0 + z.shape[1]] += z * big * (1 - ramp(t, d - 1.2, d - .2))
    if a:
        polyline(f, [(X(sp), y), (X(0), y)], BONE, .5 * a, 1.5); polyline(f, [(X(1.76e6), y), (X(yr), y)], AMBER, a, 4.0); [(polyline(f, [(X(v), y - 9), (X(v), y + 9)], BONE, .6 * a, 1.3), text(f, s, X(v), y + 46, 22, "sans", (.70, .695, .67), a, anchor="c")) for v, s in ((1.5e6, "1.5 million years ago"), (1e6, "a million"), (.5e6, "500,000"), (0, "now"))]
        point(f, X(780e3), y, AMBER, a * ramp(yr, 780e3 + 1, 780e3 - 2e5) if False else a * float(yr < 780e3), 4.5); text(f, "you", X(780e3), y - 26, 26, "serif", AMBER, a * float(yr < 780e3), anchor="c")
    return f

# ------------------------------------------------------------------ the glass
BOL = (15.0, 106.3)
@functools.lru_cache(1)
def strewn():
    r = np.random.default_rng(8); P = []           # where the glass has been found: south-east Asia, the Philippines, Indonesia, Australia, the sea floor round them, and as far as Antarctica
    for la, lo, sla, slo, n in ((15, 105, 3.5, 3.5, 420), (13, 122, 4, 2.5, 150), (22, 110, 2, 3, 90), (0, 108, 4, 6, 170), (-7, 112, 2, 7, 140), (-27, 127, 6, 10, 520), (-10, 90, 8, 10, 190), (-25, 80, 9, 12, 90), (5, 135, 8, 8, 60), (-33, 60, 5, 8, 30), (-72, 162, 1.5, 4, 40)): P.append(np.stack([r.normal(la, sla, n), r.normal(lo, slo, n)], 1))
    P = np.concatenate(P); d = np.hypot(P[:, 0] - BOL[0], (P[:, 1] - BOL[1]) * np.cos(np.radians(P[:, 0]))); return P, d, r.random(len(P))
def onglobe(la, lo, cx, cy, R, lon, lat):
    a, b = np.radians(la), np.radians(np.asarray(lo) - lon); p = math.radians(lat); x, y, z = np.cos(a) * np.sin(b), np.sin(a), np.cos(a) * np.cos(b); return cx + R * x, cy - R * (y * math.cos(p) - z * math.sin(p)), y * math.sin(p) + z * math.cos(p)
def glass(t, d, q):
    f = black(); stars(9000, 6).draw(f, .8, .1, a=.45); th = q("p31", "comes") + .1; R = lerp(560, 600, t / d); cx, cy = W / 2, H / 2 + 60; lon, lat = 112 + .5 * t, 2; globe(f, "earth_day.jpg", cx, cy, R, lon=lon, lat=lat, sun=(-.62, .30, .55), cloud="earth_clouds.jpg", cshift=t * .0002, atm=.020, gain=.80); f = grade(f, sat=.72); x, y, _ = onglobe(*BOL, cx, cy, R, lon, lat); u = t - th
    if -1.2 < u < 0: k = (u + 1.2) / 1.2; e = k ** 2.2; p = np.array([x + 760 * (1 - e), y - 620 * (1 - e)]); g = np.array([x + 760 * (1 - max(0, e - .10)), y - 620 * (1 - max(0, e - .10))]); polyline(f, [g, p], (1, .82, .6), .9, 2.4, .8); point(f, *p, (1, .92, .8), 1, 2.4 + 2 * k)
    if u >= 0:
        fl = math.exp(-u * 1.6); glow(f, x, y, 26 + 60 * min(u, 1.4), (1, .80, .55), 1.6 * fl); glow(f, x, y, 7, (1, .55, .25), 1.2 * math.exp(-u * .35)); f += .35 * math.exp(-u * 5); P, dist, rr = strewn(); v = clamp((t - q("p31", "across") + .5) / 3.2); px, py, pz = onglobe(P[:, 0], P[:, 1], cx, cy, R, lon, lat); land = 1.15 * v * 85; ok = (pz > .02); s = np.clip((land - dist) / 6 + .5, 0, 1) * ok * (.35 + .65 * rr) * clamp(v * 5); splat(f, px, py, (s * .95).astype(np.float32), 1.25, (1.0, .72, .34)); front = np.exp(-((dist - land) / 5) ** 2) * ok * (1 - v); splat(f, px, py - 18 * (1 - v), (front * 1.2 * clamp(v * 4 - .15)).astype(np.float32), 1.8, (1, .86, .60))
    return mark(f, "Glass from the impact, found across a tenth of the Earth", window(t, q("p31", "tenth") - .4, d - .5, .6, .6), True, sub="788,000 years ago. The crater is still being argued about.")

# ------------------------------------------------------------------ the field turns over
def fieldlines(f, cx, cy, R, tilt, mess, a, col=(.62, .74, .92)):
    """Dipole field lines round the Earth; in the middle of a reversal they get weak and tangled."""
    r = np.random.default_rng(4); ph = r.random((40, 4)) * 6.28; n = 0
    for L_ in (1.5, 2.1, 3.0, 4.4):
        for sg in (-1, 1):
            th = np.linspace(math.asin(math.sqrt(1 / L_)), math.pi - math.asin(math.sqrt(1 / L_)), 90); rr = L_ * np.sin(th) ** 2; w = mess * (.5 * np.sin(3 * th + ph[n, 0]) + .35 * np.sin(5 * th + ph[n, 1])); x, y = sg * rr * np.sin(th + w * .5) * (1 + .3 * w), rr * np.cos(th + w * .5); c, s = math.cos(tilt), math.sin(tilt); polyline(f, np.stack([cx + R * (x * c - y * s), cy - R * (x * s + y * c)], 1), col, a * (1 - .45 * mess) * (1.1 - .16 * L_), 1.5, .25); n += 1
def flip(t, d, q):
    f = black(); stars(9000, 6).draw(f, 1.1, .2, a=.4); k0 = q("p33", "turning"); u = clamp((t - k0 + 1.2) / 4.6); tilt = math.radians(8) + math.pi * smoother(u); mess = math.sin(math.pi * u) ** 1.0; cx = lerp(W / 2, W / 2 - 330, smoother((t - q("p33", "compass") + .9) / 1.4)); cy = H / 2; fieldlines(f, cx, cy, 190, tilt, mess, .95 * ramp(t, .2, 1.2)); globe(f, "earth_day.jpg", cx, cy, 190, lon=36 + .6 * t, lat=14, sun=(-.5, .3, .75), cloud="earth_clouds.jpg", atm=.02, gain=.85); f = grade(f, sat=.75); b = ramp(t, q("p33", "compass") - .3, q("p33", "compass") + .5)
    if b:       # a compass that cannot make up its mind
        x, y, r_ = 1370, H / 2, 150; ring(f, x, y, r_, BONE, .8 * b, 1.6); [polyline(f, [(x + (r_ - 12) * math.sin(k * math.pi / 8), y - (r_ - 12) * math.cos(k * math.pi / 8)), (x + r_ * math.sin(k * math.pi / 8), y - r_ * math.cos(k * math.pi / 8))], BONE, .6 * b, 1.3) for k in range(16)]; g = t * .9; an = 2.6 + 1.1 * math.sin(g * 1.3) + .9 * math.sin(g * 2.9 + 1) + .35 * math.sin(g * 6.1); dx, dy = math.sin(an), -math.cos(an); nx, ny = -dy, dx
        for s, col in ((1, AMBER), (-1, (.72, .72, .70))): p = np.array([[x + s * dx * 118, y + s * dy * 118], [x + nx * 13, y + ny * 13], [x - nx * 13, y - ny * 13]], np.float32); m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [np.round(p * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); over(f, col, m.astype(np.float32) / 255, b * .95)
        disc(f, x, y, 5, BONE, b)
    return f

# ------------------------------------------------------------------ what they talked about
def talk(f, t, q, d):
    """Over the firelit circle: five small lights, four of them stories."""
    a = ramp(t, q("p38", "day") - .3, q("p38", "day") + .4) * (1 - ramp(t, d - 1.2, d - .3)); f *= 1 - .35 * a * (1 - smarr((YY / H - .16) / .20))[..., None]; n = ramp(t, q("p38", "dark") - .4, q("p38", "dark") + .4); y = 232; x0 = W / 2 - 4 * 62 / 2
    if a * (1 - n) > .01: text(f, "by day", W / 2, y - 74, 30, "serif", BONE, a * (1 - n), anchor="c"); text(f, "plans", W / 2 - 40, y, 34, "sans", (.90, .89, .86), a * (1 - n) * ramp(t, q("p38", "plans") - .2, q("p38", "plans") + .3), anchor="r"); text(f, "complaints", W / 2 + 40, y, 34, "sans", (.90, .89, .86), a * (1 - n) * ramp(t, q("p38", "complaining") - .2, q("p38", "complaining") + .3))
    if n:
        text(f, "after dark", W / 2, y - 74, 30, "serif", BONE, a * n, anchor="c"); k = t - q("p38", "four") + .1
        for i in range(5):
            x = x0 + i * 62; on = ramp(k, .16 * i, .16 * i + .3) * (i < 4); ring(f, x, y - 10, 13, BONE, a * n * .7, 1.5)
            if on: disc(f, x, y - 10, 13, AMBER, a * on * (.9 + .1 * math.sin(t * 7 + i * 2))); glow(f, x, y - 10, 30, AMBER, .22 * a * on)
        text(f, "stories", W / 2, y + 48, 27, "sans", AMBER, a * ramp(t, q("p38", "stories") - .3, q("p38", "stories") + .3), anchor="c")
    return mark(f, "The Ju/\u2019hoansi, Botswana and Namibia, 1974", a * ramp(t, q("p38", "day") + .2, q("p38", "day") + 1), True, y=H - 60)
def quote(f, t, q, d):
    a = ramp(t, q("p40", "government") - 1.2, q("p40", "government") - .2) * (1 - ramp(t, d - 1.6, d - .5)); f = f * (1 - .55 * a)
    for i, s in enumerate(("\u201cOur old people long ago had a government,", "and it was an ember from the fire where we last lived,", "which we used to light the fire", "at the new place we were going.\u201d")): text(f, s, W / 2, 410 + i * 64, 44, "serif", BONE, a * ramp(t, q("p40", "government") - .9 + .8 * i, q("p40", "government") + .2 + .8 * i), anchor="c", blur=2.5 * (1 - ramp(t, q("p40", "government") - .9 + .8 * i, q("p40", "government") + .4 + .8 * i)))
    a_ = a * ramp(t, q("p40", "carried") - .2, q("p40", "carried") + .8); c_ = (.72, .715, .69); F_ = font("sans", 48); w1, w2, g_ = F_.getlength("Di//xao ") / 2, F_.getlength("Oma, 1998") / 2, 20.0; x_, y_ = W / 2 - (w1 + g_ + w2) / 2, 410 + 4 * 64 + 26
    text(f, "Di//xao", x_, y_, 24, "sans", c_, a_); text(f, "Oma, 1998", x_ + w1 + g_, y_, 24, "sans", c_, a_)          # the click in his name is not in the typeface, so it is drawn
    if a_ > 0: m_ = x_ + w1 + 11.5; polyline(f, [(m_, y_ - 18), (m_, y_ + 2)], c_, a_, 1.7); [polyline(f, [(m_ - 4.6, y_ - z), (m_ + 4.6, y_ - z)], c_, a_, 1.6) for z in (11.0, 6.0)]
    return f

# ------------------------------------------------------------------ thirteen hundred
@functools.lru_cache(1)
def few():
    r = np.random.default_rng(12); n = 1280; c = r.normal(0, 1, (46, 2)) * (.42, .26); k = r.integers(0, 46, n); p = c[k] + r.normal(0, .035, (n, 2)); m = r.normal(0, 1, (60000, 2)) * (.62, .40); return p, r.random(n), m, r.random(60000)
def thirteen(t, d, q):
    f = black(); p, s, m, sm_ = few(); e = q("p44", "either"); z = lerp(760, 900, t / d) * (1 + 16 * smoother((t - e - 1.2) / (d - e + 1.5)) ** 2); tx_, ty_ = p[7]; g = smoother((t - e - .6) / 3.0); X = lambda P: (W / 2 + z * (P[:, 0] - tx_ * g) * 1.15, H / 2 - 20 + z * (P[:, 1] - ty_ * g) * 1.1); a0 = ramp(t, q("p44", "everybody") - .8, q("p44", "everybody") + 1.4); x, y = X(p); fl = .75 + .25 * np.sin(t * (2 + 5 * s) + s * 40); o = window(t, q("p44", "Others") - .2, e + .6, .8, 1.4)
    if o: mx, my = X(m); splat(f, mx, my, (o * .30 * (.3 + .7 * sm_)).astype(np.float32), .9, (.85, .62, .42))
    pop = np.clip((t - q("p44", "everybody") + .8 - 1.6 * s) / .5, 0, 1); pop[7] = ramp(t, .9, 2.4); one = pop[7] * (1 - ramp(t, q("p44", "everybody") - .4, q("p44", "everybody") + 1.2)); r_ = 1.35 * (1 + 2.2 * g); point(f, float(x[7]), float(y[7]), AMBER, one, 3.6) if one > 0 else None; splat(f, x, y, (pop * fl * .95 * (1 - .30 * g)).astype(np.float32), r_, (1.0, .70, .36)); splat(f, x, y, (pop * fl * .06 * (1 - .6 * g * (1 - g) * 2)).astype(np.float32), r_ * 5, (1.0, .50, .20)); k = window(t, q("p44", "thirteen") - .3, q("p44", "Others") + .4, .6, .6); text(f, "1,280", W / 2, 190, 92, "serif2", BONE, k, anchor="c", track=10); text(f, "people with children to come", W / 2, 236, 25, "sans", (.74, .735, .71), k, anchor="c"); mark(f, "One estimate, from the genes of people alive today. It is disputed.", window(t, q("p44", "thirteen") + .6, e, .6, .6), False); return f

# ------------------------------------------------------------------ every night since
def nights(t, d, q):
    """Thirty thousand generations as thirty thousand small fires on a dark plain, and the flight over them from yours to ours."""
    f = black(); n = 29000; r = np.random.default_rng(5); z0 = np.sort(r.random(n)) * 150; sp = 7.5 * (.35 + .65 * np.sin(np.pi * np.clip(z0 / 150, 0, 1)) ** .7); x0 = r.normal(0, 1, n) * sp + 3.5 * np.sin(z0 * .05); u = smoother((t + .2) / (d - .3)); cz = lerp(-3.2, 148.5, u ** 1.15); cx = 3.5 * math.sin((cz + 7) * .05); hgt = 1.35 - .35 * u; Z = z0 - cz; ok = (Z > .35) & (Z < 46); Z = Z[ok]; X = x0[ok] - cx; s_ = r.random(n)[ok]; pit = .16; F_ = 1150; y = H / 2 + F_ * (hgt / Z - pit); x = W / 2 + F_ * X / Z; k = 1 / Z; fl = .72 + .28 * np.sin(t * (4 + 6 * s_) + s_ * 50); fade = np.clip((46 - Z) / 16, 0, 1) * np.clip((Z - .35) / .5, 0, 1); a = np.clip(3.4 * k, .16, 1.3) * fl * fade; sz = np.clip(10 * k, .80, 12); splat(f, x, y, a.astype(np.float32), sz, (1.0, .70, .36)); nr = k > .16; splat(f, x[nr], y[nr] + sz[nr] * 1.2, (a[nr] * .11).astype(np.float32), np.clip(sz[nr] * 5, 3, 46), (1.0, .42, .14)); g = heavens(lookat(eq(4.5 + .1 * u, 8), roll=-20), 1000, t=t, gain=1.0, skylight=.008) * np.clip((H / 2 - F_ * pit - 6 - YY) / 40, 0, 1)[..., None] * .8; return f + g
def one_light(t, d, kind):
    """a nurse, a ship, a child that won't settle: one light, and everything else dark"""
    f = black(); f += np.float32([.010, .013, .020])
    if kind == "ward":
        x0, y0, w, h = 300, 210, 78, 104; r = np.random.default_rng(4)
        slab(f, 230, 150, 1460, 930, (.020, .024, .033))
        for j in range(6):
            for i in range(12):
                x, y = x0 + i * 112, y0 + j * 146; on = (i, j) == (7, 3); c = np.float32((.98, .80, .52)) * (.95 + .02 * math.sin(t * 1.1)) if on else np.float32((.030, .037, .052)) * r.uniform(.7, 1.35); slab(f, x, y, w, h, c); on and slab(f, x + w * .5 - 1, y, 2, h, (.5, .38, .22))
                if on: m = np.exp(-(((XX - (x + 24 + 26 * smooth(t / 3))) / 11) ** 2 + ((YY - (y + 58)) / 34) ** 2) ** 2) * (XX > x) * (XX < x + w) * (YY > y) * (YY < y + h); f *= 1 - .72 * m[..., None]
        glow(f, x0 + 7 * 112 + w / 2, y0 + 3 * 146 + h / 2, 120, (1, .72, .4), .10)
    if kind == "ship":
        hz = 560; f[:hz] += (np.linspace(.0, .018, hz)[:, None, None] * np.float32([.6, .8, 1.2])).astype(np.float32); f[hz:] = np.float32([.006, .009, .014]); stars(9000, 21).draw(f, .4, .3, a=.5, mask=lambda x, y: y < hz - 6); x = 1130 + 5 * t; point(f, x, hz - 20, (1, .82, .55), 1, 2.6); point(f, x - 26, hz - 9, (1, .7, .4), .7, 1.4); y = YY - hz; n = drift(5, t * 26, t * 40, .22, 6, 4, stretch=5.0); g = np.exp(-((XX - x) / (5 + .10 * np.maximum(y, 0))) ** 2) * (y > 1) * np.exp(-np.maximum(y, 0) / 210); f += (smarr((n - .42) / .25) * g * .75)[..., None] * np.float32([1, .72, .40]); sw = smarr((drift(8, t * 10, t * 16, .8, 4, 4, stretch=5) - .5) / .4) * np.clip(y / 420, 0, 1); f += (sw * .02)[..., None] * np.float32([.6, .8, 1.1])
    if kind == "room":
        slab(f, 700, 250, 520, 620, (.045, .036, .030)); g = np.exp(-(((XX - 1010) / 330) ** 2 + ((YY - 640) / 300) ** 2)) * (.92 + .03 * math.sin(t * 1.3)); f += g[..., None] * np.float32([.62, .38, .18]) * ((XX > 700) & (XX < 1220) & (YY > 250) & (YY < 870))[..., None]; [slab(f, x, 250, 7, 620, (.012, .012, .014)) for x in (956,)]; slab(f, 700, 540, 520, 6, (.012, .012, .014)); sw = 6 * math.sin(t * 1.9)
        px = 960 + 120 * math.sin(t * .7 - .9); m = np.maximum(np.exp(-(((XX - px) / 50) ** 2 + ((YY - 452) / 60) ** 2) ** 2), np.exp(-(((XX - px + 6) / 96) ** 2 + ((YY - 745) / 235) ** 2) ** 3)); m = np.maximum(m, np.exp(-(((XX - px - 62) / 62) ** 2 + ((YY - 590) / 44) ** 2) ** 2)); m = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 9); m = m * ((XX > 700) & (XX < 1220) & (YY > 250) & (YY < 870)); f = f * (1 - .80 * m[..., None])
    return f

# ------------------------------------------------------------------ what was left
@functools.lru_cache(1)
def hearth(): z = np.load(f"{ROOT}/pic/hearth.npz"); return tuple(z[k].astype(np.float32) / 255 for k in ("ink", "red", "heat"))
def crumbs(t, d, q):
    """The excavated floor, every stone in its place (the site's own plan), and the heat where the burnt crumbs lay thickest."""
    ink, red, heat = hearth(); u = smoother(t / d); P = lambda m: np.clip(cover(m, lerp(1.06, 2.3, u), lerp(.5, .84, u), lerp(.5, .80, u)), 0, 1); i, r, h = P(ink), P(red), P(heat); on = ramp(t, q("p45", "burnt") - .3, q("p45", "burnt") + 2.2); k = flick(t, 5, .20); n = .55 + .9 * drift(11, t * 7, -t * 11, .30, 5, 5); e = (h ** 1.25) * on * k; f = i[..., None] * np.float32([.60, .59, .565]) * (1 - .35 * e[..., None]) + r[..., None] * np.float32([.55, .16, .10]); g = e * n; f = f + g[..., None] * np.float32([.95, .30, .06]) * .85 + (g ** 3)[..., None] * np.float32([.6, .42, .12]) + (i * e)[..., None] * np.float32([.5, .30, .10]); return motes(f, t, 40, .55 * on, (1, .55, .2), (1.0, 2.6), 9, -42, 24, 6)

# ------------------------------------------------------------------ the elephant: Falconer's plates of 1846
@functools.lru_cache(8)
def bone(name):
    """An engraved skull cut from its page: tone, alpha, and a little roundness from the distance to its own edge."""
    a = np.load(f"{ROOT}/pic/{name}.npy"); k = 1500 / max(a.shape[:2]); a = cv2.resize(a, None, fx=k, fy=k, interpolation=cv2.INTER_AREA).astype(np.float32) / 255; g, m = a[..., 0].copy(), a[..., 1].copy()
    n, lab, st, _ = cv2.connectedComponentsWithStats((cv2.GaussianBlur(np.where(m > .5, g, 0), (0, 0), 2.5) > .955).astype(np.uint8)); out = cv2.dilate((m < .3).astype(np.uint8), np.ones((9, 9), np.uint8)); edge = set(np.unique(lab[out > 0])); big = np.isin(lab, [i for i in range(1, n) if st[i, 4] > 260 and i in edge]); m *= 1 - cv2.GaussianBlur(cv2.dilate(big.astype(np.uint8), np.ones((9, 9), np.uint8)).astype(np.float32), (0, 0), 1.2)
    b = cv2.morphologyEx((m > .5).astype(np.uint8), cv2.MORPH_OPEN, np.ones((15, 15), np.uint8)); n, lab, st, _ = cv2.connectedComponentsWithStats(b); m *= cv2.GaussianBlur((lab == 1 + int(np.argmax(st[1:, 4]))).astype(np.float32), (0, 0), 1.6); p = 40; ys, xs = np.where(m > .4); c = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; g, m = (cv2.copyMakeBorder(v[c], p, p, p, p, cv2.BORDER_CONSTANT, value=0) for v in (g, m)); dist = cv2.distanceTransform((m > .5).astype(np.uint8), cv2.DIST_L2, 5); return g, m, .30 + .70 * smarr(cv2.GaussianBlur(dist, (0, 0), 9) / 95)
@functools.lru_cache(8)
def thing(name):
    """a scanned stone or trunk, toned like the engraving"""
    a = cv2.imread(f"{ROOT}/pic/o_{name}.png", cv2.IMREAD_UNCHANGED).astype(np.float32) / 65535; g = np.clip((a[..., :3] @ np.float32([.2, .5, .3])) / np.maximum(a[..., 3], .02), 0, 1); hi = np.percentile(g[a[..., 3] > .5], 97); g = np.clip(g / hi, 0, 1) ** .8; ys, xs = np.where(a[..., 3] > .1); c = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; pad = lambda v: cv2.copyMakeBorder(v[c], 6, 6, 6, 6, cv2.BORDER_CONSTANT, value=0); return pad(g), pad(a[..., 3])
def put(f, g, m, x, y, w, ang=0.0, a=1.0, lit=None, col=(1.0, .93, .82), piv=(.5, .5), sq=1.0):
    """lay a cut-out on the frame, turned about its pivot"""
    if a <= 0: return f
    h_, w_ = g.shape; k = w / w_; c, s = math.cos(math.radians(ang)) * k, math.sin(math.radians(ang)) * k; M = np.float32([[c, s * sq, x - c * piv[0] * w_ - s * sq * piv[1] * h_], [-s, c * sq, y + s * piv[0] * w_ - c * sq * piv[1] * h_]]); A = cv2.warpAffine(m, M, (W, H), flags=cv2.INTER_AREA if k < 1 else cv2.INTER_LINEAR)[..., None] * a; G = cv2.warpAffine(g, M, (W, H), flags=cv2.INTER_AREA if k < 1 else cv2.INTER_LINEAR); G = G if lit is None else G * lit; return f * (1 - A) + G[..., None] * np.float32(col) * A
def lamp(x, y, r=760, lo=.10): return (lo + (1.12 - lo) * np.exp(-(((XX - x) / r) ** 2 + ((YY - y) / (r * .8)) ** 2))).astype(np.float32)
def under(f, t, on, lift, lit, zoom, cx, cy, shake=0.0):
    """what lay beneath it: the core, the boulder, the length of oak"""
    P = lambda x, y: ((x - cx) * zoom + W / 2 + shake, (y - cy) * zoom + H / 2); g, m = thing("boulder"); f = put(f, g, m, *P(1230, 812), 300 * zoom, -4, on[1], lit, (.74, .74, .76)); g, m = thing("log"); f = put(f, g, m, *P(1230, 716), 1080 * zoom, 13 - 15 * lift, on[2], lit, (.84, .74, .60), (.42, .62)); g, m = thing("core"); return put(f, g, m, *P(742, 846), 190 * zoom, 8, on[0], lit, (.66, .67, .70))
def skull(t, d, q):
    ts, tu = q("p24", "skull"), q("p24", "underneath"); on = [ramp(t, q("p24", w, n) - .25, q("p24", w, n) + .45) for w, n in (("stone", 0), ("boulder", 0), ("oak", 0))]; v = smoother((t - tu + 1.6) / 2.6); z = lerp(1.62 - .05 * t / d, .99, v); cy = lerp(330, 478, v); tl = q("p24", "levers"); lift = smoother((t - tl) / 1.6) * .55 + .45 * smoother((t - q("p24", "turning") + .2) / 1.4)
    lit = lamp(lerp(560, 1120, smooth(t / d)), lerp(360, 420, v), 800); f = black(); f = under(f, t, on, lift, lit, z, 960, cy); g, m, r = bone("sk_front"); a = ramp(t, ts - .9, ts + .5); f = put(f, g ** 1.2 * r, m, (900 - 960) * z + W / 2, (760 - cy) * z + H / 2 - 16 * lift * z, 860 * z, -3.4 * lift, a, lit, piv=(.42, .97))
    for (x, y, s), o, w in zip(((610, 960, "basalt core"), (1160, 985, "boulder"), (1560, 520, "oak"), ), on, "abc"): f = mark(f, s, o * (1 - ramp(t, d - 1.0, d - .4)), True, x, y, 24)
    k = window(t, tl - .3, d - .4, .6, .6)
    if k: mark(f, "levers", k, False, 1560, 556, 24)
    return mark(f, "Straight-tusked elephant, engraved in 1846. Another animal, the same kind.", window(t, ts + .6, tu + .2, .6, .6), True)
def turned(f, t, th, x, y, w, lit, a=1.0):
    """the skull rolled back through th degrees: from the face to the underside with its teeth"""
    (g0, m0, r0), (g1, m1, r1) = bone("sk_front"), bone("sk_under"); u = clamp(th / 90); s = smooth(u); hh = lerp(w * .97, w * .80, s) / 2; hw = w / 2; X = ((XX - x) / hw).astype(np.float32); Y = ((YY - y) / hh).astype(np.float32); ph = np.degrees(np.arcsin(np.clip(-Y, -1, 1))) - th; ins = (np.abs(Y) < 1) & (np.abs(X) < 1.1)
    go = smooth((u - .06) / .26); Xa = X * (1 - .42 * go * smarr((-ph - 6) / 46)); dome = smarr((1.02 - np.abs(X) - .75 * go * np.clip((-Y - .45) / .55, 0, 1) ** 2.4) / .05)     # going over, the snout draws in and the crown rounds off, so it stays one solid thing
    def tex(g, m, r, c, X=X): h_, w_ = g.shape; mx = (.5 + X * .5) * w_; my = (.5 - .5 * np.sin(np.radians(np.clip(ph - c, -90, 90)))) * h_; o = cv2.BORDER_CONSTANT; return tuple(cv2.remap(v, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_LINEAR, borderMode=o) for v in (g ** 1.2 * r, m))
    A, B_ = tex(g0, m0, r0, 0, Xa), tex(g1, m1, r1, -90); w0 = np.clip(np.cos(np.radians(ph)), 0, 1) ** 2 * (1 - s) + 1e-5 * (u < .5); w1 = np.clip(np.cos(np.radians(ph + 90)), 0, 1) ** 2 * s + 1e-5 * (u >= .5); k = w1 / (w0 + w1 + 1e-9); k = smarr((k - .5) * 1.6 + .5); b1 = B_[1] * smooth((u - .10) / .30) * smarr((1 - np.abs(Y)) / .05); e0 = 1 - smooth((u - .15) / .25) * (1 - smarr((1 - np.abs(Y)) / .08)); a0 = A[1] * e0 * (dome if go > 0 else 1) * (1 - smooth((u - .76) / .14)); al = (a0 * (1 - k) + b1 * k) * ins * a; c = (A[0] * A[1] * (1 - k) + B_[0] * B_[1] * k) / np.maximum(A[1] * (1 - k) + B_[1] * k, 1e-3); return f * (1 - al[..., None]) + (c * lit * al)[..., None] * np.float32([1.0, .93, .82])
def push(t, d, q):
    """They strain, it rocks and falls back, and on the word it goes over."""
    tn = q("p25", "now", 1); th = 0.0
    for t0, w_, k in ((q("p25", "log") - .1, 1.2, 3.0), (q("p25", "tusks") - .1, 1.3, 4.0), (q("p25", "push") - .1, 1.6, 6.5)): u = (t - t0) / w_; th += k * (math.sin(math.pi * clamp(u)) ** 1.5) * (1 + .05 * math.sin(t * 43)) if 0 < u < 1 else 0
    th += 7 * ramp(t, tn - 1.1, tn - .1) * (t < tn); u = clamp((t - tn) / 1.05)
    if t >= tn: th = 7 + 83 * (u ** 2.1 if u < 1 else 1); s_ = t - tn - 1.05; th -= 5.5 * math.exp(-3.2 * s_) * abs(math.sin(7.5 * s_)) if s_ > 0 else 0
    s_ = t - tn - 1.05; hit = math.exp(-6 * s_) if s_ > 0 else 0; sh = 9 * hit * math.sin(60 * s_); lit = lamp(lerp(1080, 700, smooth(t / d)), 400, 800 + 120 * hit); z = lerp(.99, 1.10, smooth((t - .2) / d)); k = clamp(th / 90); f = black(); L_ = min(1.0, .55 + th / 14); f = under(f, t, [1, 1, 1], L_ + .15 * hit, lit, z, 960, 484, sh); P = lambda x, y: ((x - 960) * z + W / 2 + sh, (y - 484) * z + H / 2); at = lambda k: P(956 - 90 * k, 344 + 120 * k - 60 * math.sin(math.pi * k)); x, y = at(k)
    if t >= tn and 0 < u < 1: ths = [7 + 83 * clamp(u - j / 100.8) ** 2.1 for j in range(4)]; f = sum(turned(f, t, h_, *at(clamp(h_ / 90)), 860 * z, lit) for h_ in ths) / 4          # it goes over fast, so it smears as it would on film
    else: f = turned(f, t, th, x, y, 860 * z, lit)
    if s_ > 0:
        a = .55 * math.exp(-s_ / 2.6) * ramp(s_, 0, .12); r = 1 - math.exp(-s_ / .9); n = drift(21, t * 26, -t * 9, .8, 4, 6); m = np.exp(-(((XX - x) / (520 + 620 * r)) ** 4 + ((YY - 880 + 130 * r) / (90 + 190 * r)) ** 2)) * np.clip(n * 1.7 - .35, 0, 1); f = f + (m * a * lit)[..., None] * np.float32([.62, .52, .40]); f = motes(f, t, 170, .8 * math.exp(-s_ / 3.5), (.95, .85, .68), (1.0, 3.2), 24, 30, 40, 8)
    return f

# ------------------------------------------------------------------ the mud that remembers
@functools.lru_cache(1)
def grains():
    r = np.random.default_rng(12); n = 5200; return dict(x=r.random(n) * (W + 200) - 100, k=np.sort(r.random(n)), j=r.normal(0, 1, n), s=r.random(n), w=r.random(n))
def mud(t, d, q):
    """Every grain is a small magnet. It turns to the field while it sinks, and then the mud closes over it."""
    g = grains(); tb, ts = 900, 330; end = q("p33", "here"); u = clamp((t + 1.5) / (end + .5)); top = lerp(930, ts, u ** .92); ky = lerp(1100, ts, g["k"]); wob = lambda k: 180 * (1 - smarr((k - .50) / .13)) + 46 * np.sin(k * 90) * np.exp(-((k - .565) / .05) ** 2); land = g["k"]; now = np.interp(top, [ts, 1100], [1, 0]); set_ = land <= now; fall = np.clip((land - now) / .10, 0, 1); y = np.where(set_, ky, ky - 30 - fall * 640); live_ = set_ | (land - now < .10); yaw = wob(np.where(set_, land, now)) + g["j"] * np.where(set_, 9, 9 + 40 * fall); x = g["x"] + np.where(set_, 0, 26 * np.sin(t * (.5 + g["s"]) + g["w"] * 6.28) * fall ** .5)
    n = drift(31, 0, 0, 1.0, 3, 6, stretch=5.0); ed = top + 7 * np.sin(XX * .011 + 1.0) + 9 * (n - .5); m = smarr((YY - ed) / 5); f = black(); f += (np.exp(-((ed - YY) / 420).clip(0, 9)) * (1 - m) * .055)[..., None] * np.float32([.5, .8, 1.0]); s = .5 + .5 * np.sin((YY + 34 * n + 8 * np.sin(XX * .006)) * .115); body = (.085 + .070 * n + .040 * s) * (1 - .55 * smarr((YY - 380) / 700)); f = f * (1 - m[..., None]) + (body * m)[..., None] * np.float32([1.0, .80, .60])
    big = np.zeros((H, W, 3), np.uint8); a = np.radians(yaw); L_ = np.where(g["w"] > .93, 13, 8.5); dx, dy = np.sin(a) * L_, -np.cos(a) * L_; br = 1.25 * (.35 + .65 * g["s"]) * np.where(set_, .95, .55 * (1 - fall) + .10); up = np.cos(a)[:, None]; col = np.where(up > 0, np.float32([1.0, .72, .36]) * up + np.float32([.72, .72, .74]) * (1 - up), np.float32([.45, .62, .86]) * -up + np.float32([.72, .72, .74]) * (1 + up)) * br[:, None] * 200
    for i in np.where(live_ & (y > -20) & (y < H + 20))[0]: p, e = (int((x[i] - dx[i]) * 16), int((y[i] - dy[i]) * 16)), (int((x[i] + dx[i]) * 16), int((y[i] + dy[i]) * 16)); c = tuple(int(v) for v in col[i]); cv2.line(big, p, e, c, 1, cv2.LINE_AA, 4); cv2.circle(big, e, 30, c, -1, cv2.LINE_AA, 4)
    f = np.maximum(f, big.astype(np.float32) / 255 * .92); k = ramp(t, q("p33", "how") - .4, q("p33", "how") + .5) * (1 - ramp(t, d - 1.3, d - .5)); yb, yy = 1100 + (ts - 1100) * .565, 1100 + (ts - 1100) * .70
    if k: f *= 1 - .45 * k * np.clip(1.2 - np.hypot((XX - 1560) / 420, (YY - 600) / 220), 0, 1)[..., None]; dashed(f, [(0, yb), (W, yb)], BONE, .55 * k, 1.4); mark(f, "the field turns over", k, True, 1430, int(yb) + 40, 25); h_ = ramp(t, end - .5, end + .3) * (1 - ramp(t, d - 1.3, d - .5)); polyline(f, [(0, yy), (W, yy)], AMBER, .9 * h_, 1.8, .35); mark(f, "the camps by the lake", h_, True, 1430, int(yy) - 18, 25)
    return f

# ------------------------------------------------------------------ what can see you
EYES = [  # seconds after the last word, how long, x, y, gap, size, colour, tilt
    (.3, 5.8, 1330, 470, 11, 2.1, (.62, 1.0, .55), 3), (1.3, 5.2, 520, 455, 8, 1.7, (.70, 1.0, .62), -4), (1.9, 2.0, 575, 462, 8, 1.6, (.70, 1.0, .62), 2), (2.4, 4.6, 1600, 505, 17, 2.9, (.95, .86, .42), -3), (3.0, 1.7, 905, 440, 5, 1.2, (.8, .95, .7), 0), (3.7, 3.4, 250, 520, 15, 2.7, (.60, 1.0, .56), 5), (4.2, 4.2, 1010, 590, 44, 6.4, (1.0, .84, .38), -2)]
def eyes(t, d, q):
    e0 = q("p35", "end.") - .2; f = black(); k = flick(t, 2, .22); n = drift(5, 0, 0, 1.0, 5, 6, stretch=3.0); g = smarr((YY - 660) / 460) * (.35 + 1.0 * n) * np.exp(-((XX - 960) / 1150) ** 2) * (1 - ramp(t, e0 - .5, e0 + 4) * .35); f += (g * .105 * k)[..., None] * np.float32([1.0, .46, .17])
    for i, (t0, ln, x, y, gap, r, c, tilt) in enumerate(EYES):
        u = t - e0 - t0
        if u < 0 or u > ln: continue
        a = ramp(u, 0, .5) * (1 - ramp(u, ln - .16, ln)); bl = 1.0
        for b0 in ((1.45, 3.55) if ln > 3 else (.9,)): v = abs(u - b0 - .13 * i) / .10; bl = min(bl, smooth(v))
        ox = 9 * math.sin(u * .55 + i) * (r / 3); oy = 2.0 * math.sin(u * 1.1 + 2 * i) * (r / 3); turn = .5 + .5 * smooth(u / .9)
        for s in (-1, 1):
            w = 1.0 if s * (1 if i % 2 else -1) > 0 else smooth((u - .22) / .4); ex, ey = x + ox + s * gap * turn, y + oy + s * gap * math.sin(math.radians(tilt)); p = a * w * (.9 + .1 * k); m = np.exp(-(((XX - ex) / r) ** 2 + ((YY - ey) / max(r * .92 * bl, .12)) ** 2) ** 1.6) * p * (.25 + .75 * bl); f += m[..., None] * np.float32(c) * 1.05; f += (m ** 3)[..., None] * .35; glow(f, ex, ey, r * 4.5, c, .10 * p * bl)
    return f

# ------------------------------------------------------------------ the one watching this
def cuts(t):
    """light from a small screen: it holds, and jumps when the picture changes"""
    r = np.random.default_rng(77); e = np.cumsum(r.uniform(1.1, 3.6, 40)); i = int(np.searchsorted(e, t + 3)); r = np.random.default_rng(900 + i); return r.uniform(.55, 1.0) * (1 + .03 * math.sin(t * 2.1)), lerp(np.array([.55, .74, 1.0]), np.array([.92, .93, 1.0]), r.random())
def screen(t, d, q, stage):
    """The same back, eight hundred thousand years on; and what lights it is no longer a fire."""
    L, person = stage; k, c = cuts(t); g = np.clip((L @ L3) * 9.0, 0, 1.2) ** .85; ys, xs = np.nonzero(person[::8, ::8] > .5); px, py = float(np.mean(xs)) * 8, float(np.mean(ys)) * 8; r = np.hypot(XX - px, (YY - py + 40) * 1.05); air = .150 * np.exp(-(r / 430) ** 2) + .035 * np.exp(-(r / 900) ** 2); table = .05 * np.exp(-((XX - px) / 620) ** 2) * np.clip((YY - H * .80) / 200, 0, 1); f = air + table; f = f * (1 - person) + g * person * 1.1; return f[..., None] * np.float32(c) * k

# ------------------------------------------------------------------ breakfast, and what is left of it
@functools.lru_cache(1)
def fish40(): r = np.random.default_rng(40); n = 40000; a = r.random(n); return dict(x=r.random(n) * (W + 240) - 120, y=r.random(n) * (H + 240) - 120, s=np.clip(r.gamma(3.0, .33, n), .35, 3.2), p=r.random(n), q=r.random(n), o=np.argsort(np.argsort(a)) / n)
def teeth(t, d, q):
    """Forty thousand pieces of fish were dug up here, nearly all of them teeth: one speck for each. Then the warmth goes through them."""
    g = fish40(); f = black(); z = lerp(1.0, 1.10, smooth(t / d)); k = np.clip((t - g["o"] * 2.4) / .5, 0, 1); x, y = (g["x"] - W / 2) * z + W / 2 + 5 * np.sin(t * .3 + g["p"] * 6), (g["y"] - H / 2) * z + H / 2; tw = q("p18", "warmed") - .3; tc = q("p18", "Cooked"); h = np.clip((t - tw - 1.6 * np.hypot((x - 960) / 1200, (y - 1150) / 900)) / 1.8, 0, 1) * (.75 + .25 * np.sin(t * 3 + g["q"] * 9)); a = (.17 + .60 * g["p"] ** 2) * k * (1 + .9 * h); c0, c1 = np.float32([.93, .88, .78]), np.float32([1.0, .56, .20]); C = c0 * (1 - h[:, None]) + c1 * h[:, None] * 1.25; splat(f, x, y, (a * 1.5).astype(np.float32), (g["s"] * .85).astype(np.float32), C.astype(np.float32)); e = float(np.mean(h)); f += (np.exp(-((H + 60 - YY) / 520).clip(0, 9)) * .10 * e * flick(t, 6))[..., None] * np.float32([1.0, .40, .12]); return f

# ------------------------------------------------------------------ every tooth but one
def jaw(t, d, q):
    """Two rows of teeth, as a dentist draws them. All but one go out, and the places close."""
    f = black(); t0 = q("p30", "Somebody") - .2; tl = q("p30", "lost"); th = q("p30", "healed") - .5; r = np.random.default_rng(3); keep = 21; order = [i for i in r.permutation(32) if i != keep]; z = lerp(1.0, 1.09, smooth(t / d)); a_in = ramp(t, t0, t0 + 1.4); out = 1 - ramp(t, d - 1.6, d - .4); heal = smoother((t - th) / 3.2)
    for i in range(32):
        up_ = i < 16; j = i % 16; u = (j - 7.5) / 7.5; an = u * 1.36; R_ = 1 + .16 * abs(u) ** 2; x, y = 250 * math.sin(an) * R_, 205 * (1 - math.cos(an)) * 1.35; x, y = W / 2 + x * z, (H / 2 - 36 - (205 - y) * 1.0 * z - 40 if up_ else H / 2 + 36 + (205 - y) * z + 0); m = abs(j - 7.5); w = (23 if m > 5 else 19 if m > 3 else 14.5) * z; k = order.index(i) / 31 if i != keep else 9; g = ramp(t, tl + .1 + k * 1.5, tl + .45 + k * 1.5) if i != keep else 0; a = a_in * out
        if i == keep: glow(f, x, y, w * 3.4, AMBER, .16 * a * ramp(t, tl + 1.2, tl + 2.4)); disc(f, x, y, w, tuple(lerp(np.array(BONE), np.array(AMBER), ramp(t, tl + 1.2, tl + 2.4))), a, 1.0)
        else: disc(f, x, y, w, BONE, .86 * a * (1 - g), 1.0); w2 = w * (1 - .92 * heal * (.75 + .25 * r.random())); ring(f, x, y, max(w2, 1.0), BONE, .55 * a * g * (1 - .85 * heal), 1.4)
    return mark(f, "Dmanisi, Georgia, about 1.8 million years ago. One tooth left, and the bone grown smooth.", window(t, th, d - .5, .7, .6), True)

# ------------------------------------------------------------------ glass from the sky
@functools.lru_cache(1)
def shards(): z = np.load(f"{ROOT}/pic/tektites.npz"); return [np.clip(z[k].astype(np.float32) / 255, 0, 1) for k in z.files]
def tektites(t, d, q):
    """The glass itself, turning slowly in the dark: photographs of pieces from the layer it fell in."""
    f = black(); P = [(430, 330, 330, 6), (960, 700, 400, -5), (1500, 360, 350, 4), (300, 800, 270, -7), (1560, 800, 300, 6), (930, 250, 250, -4), (1230, 420, 170, 9), (650, 560, 190, -9)]
    for i, (s, (x, y, w, v)) in enumerate(zip(shards(), P)): c = np.clip(s[..., 2::-1] * 1.55, 0, 1) ** .92; edge = s[..., 3]; l = c @ L3; dep = w / 400; f = put(f, l, edge, x + 14 * (t - d / 2) * (.3 - dep), y - 9 * (t - d / 2) * dep, w * (1 + .02 * t), (i * 40) % 25 - 12 + v * (t - d / 2) * .55, ramp(t, .1 * i, .1 * i + .9), lamp(960 + 500 * math.sin(t * .35), 420, 900, .35), (1.0, .95, .86))
    return mark(f, "Glass from the impact, 788,000 years old, south-east Asia", window(t, .8, d - .4, .6, .5), True)
def dark(t, d, q):
    """Nothing to show. One fire, far away and out of focus."""
    f = black(); k = flick(t, 9, .22) * ramp(t, .4, 3.0); x, y = 960 + 6 * t, 640; glow(f, x, y, 34, (1, .52, .18), .55 * k); disc(f, x, y, 21, (1, .55, .22), .34 * k, 7.0); glow(f, x, y, 260, (1, .32, .08), .045 * k); return f

# ------------------------------------------------------------------ the outline of a hand, being made
@functools.lru_cache(1)
def handmask():
    """A left hand laid flat on the rock: a palm and five fingers, joined softly."""
    s = 2; xx, yy = XX[::s, ::s], YY[::s, ::s]
    def cap(x0, y0, x1, y1, r0, r1): dx, dy = x1 - x0, y1 - y0; h = np.clip(((xx - x0) * dx + (yy - y0) * dy) / (dx * dx + dy * dy), 0, 1); return np.hypot(xx - x0 - h * dx, yy - y0 - h * dy) - (r0 + (r1 - r0) * h)
    def su(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
    X, Y = 930, 560; P = [(-74, -40, -128, -232, 25, 17), (-22, -62, -40, -296, 27, 18), (32, -58, 44, -270, 26, 18), (80, -28, 122, -196, 23, 15), (-88, 70, -226, -34, 31, 21)]; d = su(cap(X - 26, Y + 20, X + 30, Y + 34, 88, 82), cap(X - 6, Y + 90, X + 24, Y + 760, 62, 84), 60)
    for x0, y0, x1, y1, a, b in P: d = su(d, cap(X + x0, Y + y0, X + (x0 + x1) / 2 * 1.02, Y + (y0 + y1) / 2, a, (a + b) / 2 + 1), 16); d = su(d, cap(X + (x0 + x1) / 2 * 1.02, Y + (y0 + y1) / 2, X + x1, Y + y1, (a + b) / 2 + 1, b), 10)
    return cv2.resize(d.astype(np.float32), (W, H), interpolation=cv2.INTER_LINEAR)
@functools.lru_cache(1)
def rock():
    d = cv2.imread(f"{ROOT}/ph/a/t/{ROCK}/Diffuse.jpg")[..., ::-1].astype(np.float32) / 255; h, w = d.shape[:2]; d = cv2.resize(d, (W, int(h * W / w)), interpolation=cv2.INTER_AREA); d = np.tile(d, (2, 1, 1))[:H]; l = (d @ L3)[..., None]; return np.clip((l + (d - l) * .35) * np.float32([1.02, .97, .90]) * .62 / float(l.mean()) * .62, 0, 1)
ROCK = "damp_sand"
@functools.lru_cache(1)
def spray(): r = np.random.default_rng(67); n = 26000; a = r.random(n) * 6.283; p = np.abs(r.normal(0, 1, n)); return dict(x=930 + np.cos(a) * p * 330 + r.normal(0, 20, n), y=470 + np.sin(a) * p * 300, s=np.clip(r.gamma(2.0, .55, n), .4, 5), k=r.random(n))
def stencil(t, d, q):
    """Ochre, blown over a hand. Then the hand goes away, and the outline stays."""
    t1 = q("p14", "outline") - .9; puffs = (t1, t1 + .75, t1 + 1.5); sd = handmask(); g = spray(); rk = rock(); lit = lamp(930 + 40 * math.sin(t * .7), 470, 760, .10) * (1 + .10 * (flick(t, 4) - 1) * 4); u = smooth((t - t1 - 2.2) / 1.1); hand = (1 - u) * ramp(t, -1, .2); M = np.zeros((H, W, 3), np.float32); age_ = np.zeros(len(g["x"]), np.float32)
    for i, p in enumerate(puffs): sel = (g["k"] >= i / 3) & (g["k"] < (i + 1) / 3); age_[sel] = np.clip((t - p - .25 * (g["k"][sel] * 3 - i)) / .12, 0, 1)
    ix = np.clip(g["x"], 0, W - 1).astype(int), np.clip(g["y"], 0, H - 1).astype(int); keep = np.clip((sd[ix[1], ix[0]] + 5) / 7, 0, 1); splat(M, g["x"], g["y"], (age_ * keep * .95).astype(np.float32), (g["s"] * 1.15).astype(np.float32), (1, 1, 1)); tot = sum(ramp(t, p, p + .4) for p in puffs) / 3; n = drift(41, 0, 0, .7, 5, 6); cloud = np.exp(-(((XX - 930) / 430) ** 2 + ((YY - 470) / 390) ** 2)) * (.65 + .8 * n) * tot * smarr((sd + 3) / 11); m = 1 - np.exp(-1.5 * M[..., 0] - 1.65 * cloud); wall = rk * (1 - .80 * m[..., None] * (1 - np.float32([.60, .20, .11]) / .8)); f = wall * lit[..., None] * 1.55
    if hand > 0: off = 60 * u; hs = np.clip(-cv2.warpAffine(sd, np.float32([[1, 0, -off * .4], [0, 1, off]]), (W, H), borderValue=99) / 2.5, 0, 1) * hand; sh = cv2.GaussianBlur(hs, (0, 0), 14 + 30 * u); f = f * (1 - .65 * sh[..., None]); f = f * (1 - hs[..., None]) + hs[..., None] * f * .10
    for p in puffs:
        v = t - p
        if 0 < v < 1.4: f = f + (np.exp(-(((XX - 930) / (190 + 240 * v)) ** 2 + ((YY - 480) / (170 + 210 * v)) ** 2)) * np.clip(1.5 * drift(int(p * 7) % 90, t * 40, -t * 22, .6, 4, 6) - .3, 0, 1) * .55 * math.exp(-2.6 * v) * ramp(v, 0, .08) * lit)[..., None] * np.float32([.72, .30, .17])
    return handline(cover(f, 1.0 + .05 * smooth(t / d)), t, q)

# ------------------------------------------------------------------ the cave in Spain, cut open
@functools.lru_cache(1)
def section(): z = np.load(f"{ROOT}/pic/dolina.npz"); k = .62; return tuple(cv2.resize(z[n], None, fx=k, fy=k, interpolation=cv2.INTER_AREA).astype(np.float32) / 255 for n in ("ink", "dots"))
def dolina(t, d, q):
    i, o = section(); u = smoother(t / d); P = lambda m: np.clip(cover(m, lerp(1.25, 2.35, u), lerp(.56, .66, u), lerp(.32, .575, u)), 0, 1); a, b = P(i), P(o); on = ramp(t, .6, 2.2); f = a[..., None] * np.float32([.50, .49, .47]); f = f * (1 - b[..., None]) + b[..., None] * np.float32([1.0, .78, .42]) * (.35 + .6 * on); f += cv2.GaussianBlur(b, (0, 0), 7)[..., None] * np.float32([1.0, .5, .16]) * .5 * on; return f * (.25 + .75 * np.exp(-(((XX - 960) / 1000) ** 2 + ((YY - 540) / 640) ** 2) ** 2))[..., None]
