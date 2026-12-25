"""Looking for one other person, and what the world does meanwhile."""
from kit import *
from kit import _sp
from g3_dark import darkness, darkcity, _HYD
from g5_year import livingroom

_YOU = (9.0, 47.6)
def slerp(a, b, u): d = math.acos(max(-1, min(1, float(a @ b)))) or 1e-6; u = np.asarray(u)[:, None]; return (np.sin((1 - u) * d) * a + np.sin(u * d) * b) / math.sin(d)
from kit import _xyz
def gc(c, A, B, cx, cy, R, rot, tilt, k, col, a=1.0, w=2.4, lift=.0, dash=None):
    u = np.linspace(0, 1, 90); v = slerp(A, B, u) * (1 + lift * np.sin(np.pi * u))[:, None] @ rotm(rot, tilt).T; n = max(2, int(90 * k)); X, Y, Z = cx + v[:n, 0] * R, cy - v[:n, 1] * R, v[:n, 2]
    for back in (True, False):
        path = skia.Path(); pen = False
        for x, y, z in zip(X.tolist(), Y.tolist(), Z.tolist()):
            if (z < 0) != back and not (back is False and z >= 0): pen = False; continue
            (path.lineTo if pen else path.moveTo)(x, y); pen = True
        p = P(col, a * (.22 if back else 1), w); (p.setPathEffect(skia.DashPathEffect.Make([5, 9], 0)) if back else None); c.drawPath(path, p)
def _pts():
    r = np.random.default_rng(23); i = r.permutation(len(geo.FIB[0]))[:900]; lo, la = geo.FIB[0][i], geo.FIB[1][i]; k = la > -56; return np.stack([lo[k], la[k]], 1)
_RP = _pts(); _far = None
def _pick():
    y = _xyz(np.array([_YOU[0]]), np.array([_YOU[1]]))[0]; d = np.degrees(np.arccos(np.clip(_xyz(_RP[:, 0], _RP[:, 1]) @ y, -1, 1))); s = np.nonzero((np.abs(d - 90) < 2.5) & (_RP[:, 0] < -30) & (_RP[:, 1] < 12))[0]; return _RP[s[0]] if len(s) else np.array([-60., -20.])
_OT = _pick()
@scene(T.s("q1") - .6, T.s("q4") + .1, 1.0, .8)
def twodots(c, t):
    a, b = T.s("q1") - .6, T.s("q4") + .1; how = T.w("q1", "How") - .3; one = T.w("q2", "one") - .3; rnd = T.w("q2", "random") + .3; av = T.w("q3", "average") - .3; km = T.w("q3", "ten") - .3; qt = T.w("q3", "quarter") - .4; c.drawPaint(P((.012, .014, .019))); R = lerp(400, 440, seg(t, a, b)); cx, cy = lerp(W / 2, 1180, smoother(seg(t, av - 1.2, av + .8))), 540; m = smoother(seg(t, av - .8, km + .6)); rot = lerp(9 + 2.2 * (t - a), -22, m); tilt = lerp(30, 18, m); earth(c, cx, cy, R, rot, tilt, 1, .16); y0 = _xyz(np.array([_YOU[0]]), np.array([_YOU[1]]))[0]
    x, y, z = place(*_YOU, cx, cy, R, rot, tilt); glow(c, x, y, 120, EMBER, .75); circle(c, x, y, 6, mix(EMBER, GOLD, .3)); u = (t * .5) % 1; circle(c, x, y, 6 + 60 * u, EMBER, .6 * (1 - u), 1.6)
    if t > one:
        i = int((t - one) / .30); P_ = _RP[(i * 37) % len(_RP)] if t < rnd else _OT; age = ((t - one) / .30) % 1 if t < rnd else 1; X, Y, Z = place(P_[0], P_[1], cx, cy, R, rot, tilt); al = (1 if Z > 0 else .35); circle(c, X, Y, 6, INK, al, 0 if Z > 0 else 2); glow(c, X, Y, 80, INK, .5 * al); circle(c, X, Y, 6 + 36 * age, INK, .5 * al * (1 - age), 1.5)
        if t < rnd: [circle(c, *place(*_RP[(j * 37) % len(_RP)], cx, cy, R, rot, tilt)[:2], 2.4, INK, .30 * (place(*_RP[(j * 37) % len(_RP)], cx, cy, R, rot, tilt)[2] > 0) * max(0, 1 - (i - j) / 22)) for j in range(max(0, i - 22), i)]
        k = smoother(seg(t, km - .5, km + 1.5)); B_ = _xyz(np.array([_OT[0]]), np.array([_OT[1]]))[0]; gc(c, y0, B_, cx, cy, R, rot, tilt, k, EMBER, 1, 3) if k > .01 else None
        n = 10000 * k; text(c, f"{round(n, -1):,.0f} km", 130, 520, 100, 200, INK, S(t, km - .5, km), "l", 0); label(c, "average distance", 136, 566, t, km, 1e9, 18, align="l")
        q = S(t, qt, qt + .5)
        if q > 0: xx, yy = 190, 700; circle(c, xx, yy, 52, INK, .35 * q, 2); arc(c, xx, yy, 52, -90, 90 * q, EMBER, 1, 5); text(c, "a quarter of the way around", xx + 80, yy + 8, 24, 400, INK, .85 * q, "l")

_mx, _my = geo.flat(geo.FD[0], geo.FD[1]); _md = np.degrees(np.arccos(np.clip(_xyz(geo.FD[0], geo.FD[1]) @ _xyz(np.array([_YOU[0]]), np.array([_YOU[1]]))[0], -1, 1))) + 5 * np.sin(geo.FD[0] * .3) + 4 * np.random.default_rng(2).random(len(_mx)); _mo = np.argsort(np.argsort(_md)) / len(_md)
@scene(T.s("q4") - .5, T.s("q5") + .1, .8, .8)
def search(c, t):
    a, b = T.s("q4") - .5, T.s("q5") + .1; backdrop(c, .7); go = T.w("q4", "day") - .4; en = T.w("q4", "years") + .3; k = seg(t, go, en) ** 1.4; pts = np.stack([_mx, _my], 1); dots(c, pts, 3.0, INK, .15); s = _mo < k; dots(c, pts[s], 3.0, INK, .55); f = (_mo >= k - .006) & (_mo < k + .003); dots(c, pts[f], 4.4, EMBER, 1); x, y = geo.flat(np.array([_YOU[0]]), np.array([_YOU[1]])); glow(c, float(x[0]), float(y[0]), 60, EMBER, .7); circle(c, float(x[0]), float(y[0]), 5, EMBER)
    yr = 4080 * k; text(c, f"{yr:,.0f}", W / 2, 985, 92, 200, INK, S(t, go - .3, go + .3), "c", 0); label(c, "years of searching, 100 km² a day", W / 2, 1026, t, go, 1e9, 18)

# ============================================================ a candle
def flame(c, x, y, h, t, a=1.0):
    w = h * .30; s = 2.2 * math.sin(t * 7.1) + 1.4 * math.sin(t * 12.7); hh = h * (1 + .05 * math.sin(t * 9.3)); q = lambda k, o=0: smooth_path([(x, y), (x - w * k, y - hh * .22), (x - w * .75 * k + s * .3, y - hh * .52), (x + s, y - hh * k ** .5), (x + w * .75 * k + s * .3, y - hh * .52), (x + w * k, y - hh * .22)], True); glow(c, x, y - hh * .5, h * 6, EMBER, .42 * a); glow(c, x, y - hh * .5, h * 2.2, GOLD, .55 * a); c.drawPath(q(1), P(EMBER, .92 * a, blur=max(.4, h * .02))); c.drawPath(q(.62), P(GOLD, a, blur=max(.3, h * .015))); c.drawPath(q(.34), P((1, .97, .86), a))
@scene(T.s("q5") - .5, T.s("q7") + .1, .9, .9)
def candle(c, t):
    a, b = T.s("q5") - .5, T.s("q7") + .1; go = T.w("q6", "see") - .3; km = T.w("q6", "two") - .4; bf = T.w("q6", "bonfire") - .4; k = smoother(seg(t, go, km + 1.6)); z = math.exp(-k * math.log(210)); c.drawPaint(P(shader=lgrad((0, 0), (0, H), [(.008, .011, .019), (.020, .026, .038)]))); hy = 660; L = land()
    v = S(k, .35, 1); 
    if v > 0:
        with layer(c, v): r = np.random.default_rng(6); [circle(c, r.uniform(0, W), r.uniform(0, 640) ** 1 , r.uniform(.6, 1.7), INK, r.uniform(.15, .75)) for _ in range(240)]; [c.drawPath(smooth_path([(x, y0 + am * math.sin(x * .004 + p_) + am * .4 * math.sin(x * .011 + p_ * 2)) for x in range(-100, 2100, 100)] + [(2100, 1300), (-100, 1300)], True), P(cl)) for y0, am, p_, cl in ((560, 46, 1.2, (.022, .030, .043)), (690, 30, 3.0, (.013, .018, .027)), (860, 34, 5.1, (.007, .010, .016)))]
    x, y = W / 2, lerp(600, 688, S(k, .2, .9)); sc = max(z, .012)
    if z > .02:
        with xf(c, x, y, z): 
            hd = 1 - S(k, .0, .55); glow(c, 0, -60, 900, EMBER, .26); c.drawRect(skia.Rect.MakeXYWH(-34, 0, 68, 330), P(shader=lgrad((-34, 0), (34, 0), [(.70, .58, .44), (.96, .86, .68), (.52, .40, .30)]))); c.drawOval(skia.Rect.MakeXYWH(-34, -9, 68, 18), P((1, .92, .74))); c.drawLine(0, -2, 1, -26, P((.08, .06, .05), 1, 4)); flame(c, 1, -14, 140, t); c.drawOval(skia.Rect.MakeXYWH(-120, 318, 240, 34), P((.20, .15, .12)))
    else: glow(c, x, y, 34, GOLD, .62 * (1 - .0)); circle(c, x, y, 1.9, (1, .92, .74))
    if t > bf - .2: u = S(t, bf, bf + 1.2); X, Y = 1520, 556; glow(c, X, Y, 210, EMBER, .75 * u); fire(c, X, Y + 4, 30, t, u); label(c, "bonfire", X, Y - 74, t, bf + .5, 1e9, 18, EMBER, .95)
    al = S(t, km - .2, km + .4); text(c, "2.6 km", x, 786, 54, 200, INK, al, "c"); label(c, "candle", x, 640, t, km, 1e9, 18, INK, .8)

# ============================================================ every night
def hillfire(c, t, lst, day=0.0, fz=1.0, trail=0.0, man=True, dogp="sit", hor=760, az=0, dim=1.0, extra=None):
    q = stars.LATO; stars.LATO = 47.0; f = 620; al0 = math.degrees(2 * math.atan((hor - H / 2) / (2 * f))); v = stars.View(lst, al0, f, az=az); stars.LATO = q; tp = [mix(hexc("#03050b"), hexc("#5d8794"), day), mix(hexc("#08101c"), hexc("#a5c0ba"), day), mix(hexc("#15233a"), hexc("#efdcb4"), day)]; c.drawPaint(P(shader=lgrad((0, 0), (0, hor + 40), tp)))
    if day < .6: stars.milky(c, v, .9 * (1 - day / .6) * dim, 1.0); stars.field(c, v, (1 - day / .6), t, 6.3, 1, 1.05)
    if extra: extra(v)
    n = mix((.010, .014, .021), (.10, .165, .165), day); L = land(); put(c, L.f2, -500, hor - 176, .62, lgrad((0, hor - 200), (0, hor + 60), [mix(n, tp[2], .35), mix(n, tp[2], .22)])); c.drawPath(smooth_path([(-60, 1010), (300, 930), (700, 868), (1000, 856), (1320, 872), (1650, 938), (1990, 1000), (1990, 1300), (-60, 1300)], True), P(n)); fx, fy = 1010, 868
    glow(c, fx, fy - 40, 620, EMBER, .34 * fz * (1 - .6 * day)); c.drawOval(skia.Rect.MakeLTRB(fx - 430, fy - 20, fx + 430, fy + 90), P(shader=rgrad((fx, fy + 24), 430, [((.62, .27, .10), .62 * fz * (1 - .7 * day)), ((.4, .16, .07), 0)])))
    lt = (fx, fy - 60, 620, .95 * fz * (1 - .5 * day)); 
    if man: person(c, 760, fy + 30, 270, mix((.045, .040, .042), n, .3), pose="sit", light=lt); dog(c, 1240, fy + 34, 104, mix((.075, .055, .045), n, .3), pose=dogp, face=-1, light=lt)
    [c.drawLine(fx + x0, fy + 8, fx + x1, fy + y1, P((.13, .085, .06), 1, 13)) for x0, x1, y1 in ((-62, 40, -26), (60, -38, -22), (-20, 24, -44))]; fire(c, fx, fy - 4, 150, t, fz) if fz > .02 else None; return v
@scene(T.s("q7") - .5, T.s("f1") - .3, 1.0, 1.2)
def everynight(c, t):
    a, b = T.s("q7") - .5, T.s("f1") - .3; ev = T.w("q7", "Every") - .2; u = max(0, t - ev); ph = u / 2.0; dy = max(0, math.sin(2 * math.pi * (ph - .08))) ** 1.2 * (u > 0) if ph < 2.55 else 0; hillfire(c, t, 200 + 3 * (t - a) + 360 * ph * .30, .92 * dy, 1 - S(dy, .1, .55), man=True, dogp="sit"); m = int(max(0, ph - .3)) + 1

# ============================================================ meanwhile
def birch(c, x, y, h, k, seed, t, col=1.0, leafc=None):
    """k: how far it has grown"""
    if k <= .01: return
    H_ = h * k; b = (h1(seed, 1) - .5) * .16; wd = .036 * H_ + 2; tp = (x + b * H_ + 4 * math.sin(t * .8 + seed), y - H_); g = P(shader=lgrad((x - wd, 0), (x + wd, 0), [(.93, .92, .87), (.80, .81, .78), (.52, .56, .56)]))
    c.drawPath(poly([(x - wd / 2, y), (x + b * H_ * .45 - wd * .36, y - H_ * .5), tp, (x + b * H_ * .45 + wd * .36, y - H_ * .5), (x + wd / 2, y)], True), g); [c.drawRect(skia.Rect.MakeXYWH(x + b * H_ * u * .9 - wd * .4 + wd * .5 * h1(seed, i), y - H_ * u, wd * (.25 + .35 * h1(seed, i, 3)) * (1 - u * .6), max(1.2, H_ * .008)), P((.13, .14, .14), .8)) for i, u in enumerate(np.linspace(.05, .72, 13))]
    q = np.random.default_rng(seed); lc = leafc or (.52, .64, .34); path = [skia.Path(), skia.Path(), skia.Path()]
    for i in range(int(90 * min(1, k * 1.2))): u = q.uniform(.34, 1.02); r = (.24 * math.sin(math.pi * min(1, (u - .30) / .78)) + .03) * H_; e = q.uniform(-1, 1); path[i % 3].addCircle(x + b * H_ * u + e * r + 2.5 * math.sin(t * 1.4 + i), y - H_ * u + q.uniform(-.03, .05) * H_ + abs(e) * r * .35, H_ * q.uniform(.012, .034))
    [c.drawPath(p, P(mix(lc, w, m), .88)) for p, w, m in zip(path, ((0, .1, .05), (1, 1, .6), (.2, .3, .1)), (.28, .16, .10))]
def bush(c, x, y, s, k, seed, col, t):
    if k > .01: [circle(c, x + (h1(seed, i) - .5) * 1.7 * s * k + 1.5 * math.sin(t + i), y - s * k * .75 * h1(i, seed), s * k * (.24 + .20 * h1(i, seed, 3)), mix(col, (.75, .80, .5), .30 * h1(seed, i, 6)), .97) for i in range(9)]
def tufts(c, x, y, n, k, seed, col, t, h=30):
    p = skia.Path(); [(p.moveTo(x + (j - n / 2) * 4.2, y), p.quadTo(x + (j - n / 2) * 4.2, y - h * k * .6, x + (j - n / 2) * 4.2 + 14 * (h1(seed, j) - .5) + 2.4 * math.sin(t * 1.3 + j + seed), y - h * k * (.5 + .5 * h1(j, seed)))) for j in range(n)]; c.drawPath(p, P(col, .95, 2.4)) if k > .01 else None
@scene(T.s("f1") - .6, T.s("f3") + .1, 1.0, .9)
def nature(c, t):
    a, b = T.s("f1") - .6, T.s("f3") + .1; wi, bu = T.w("f2", "winter") - .7, T.w("f2", "bursts") - .2; su = T.w("f2", "summer") - .8; fi = T.w("f2", "fires") - .5; gr, bs, bi = T.w("f2", "grass") - 1.6, T.w("f2", "bushes") - .6, T.w("f2", "birch") - .7; sn = S(t, wi - .3, wi + 1.0) * (1 - S(t, su - .5, su + .5)); fr = S(t, fi - .3, fi + .5) * (1 - S(t, gr + .3, gr + 1.4)); cl = S(t, gr, gr + 1.4)
    p = smix(smix("day", "grey", sn), "dusk", .55 * fr); z = lerp(1.0, 1.08, seg(t, a, b)); g1, g2, g3 = outc(seg(t, gr, gr + 2.2)), outc(seg(t, bs, bs + 2.2)), outc(seg(t, bi, bi + 3.0)); G_ = (.38, .48, .28)
    with xf(c, W / 2, 820, z, 0, px=W / 2, py=820):
        def back():
            if fr > 0:
                for i, x in enumerate((420, 700, 1290)): glow(c, x, 620, 420, (1, .42, .12), .40 * fr * (1 + .1 * math.sin(t * 5 + i))); [circle(c, x + 60 * math.sin(j + t * .4) * u + 240 * u * u, 560 - 560 * u, 46 + 150 * u, (.11, .085, .085), .23 * fr * (1 - u), blur=22) for j, u in ((j, (t * .11 + j / 11 + i * .3) % 1) for j in range(11))]
        street(c, p, 3520, snow=sn, skyfn=back, hs=.82, sun=None if sn > .3 or fr > .3 else (1500, 260, .8 * (1 - sn) * (1 - fr), 34)); gy = 850
        for i in range(24): x = 40 + i * 82 + 40 * h1(i, 2); [circle(c, x + (h1(i, j) - .5) * 90, gy - 40 - 560 * g3 * h1(j, i) * (.4 + .6 * h1(i, 9)), 9 + 15 * h1(i, j, 3), mix(G_, (.20, .30, .18), h1(j, i, 4)), .85 * S(g2, .3, 1)) for j in range(int(9 * g2 + 9 * g3 * (h1(i, 7) > .45)))] if h1(i, 5) > .45 else None      # ivy
        if sn > 0: k = S(t, bu, bu + .3) * sn; X, Y = 1212, 566; c.drawRect(skia.Rect.MakeXYWH(X - 66, Y - 8, 160, 10), P(p["near"], .9 * S(t, wi - .3, wi + .3) * (1 - S(t, su - .5, su + .5)))); [c.drawPath(poly([(X - 60 + i * 13, Y), (X - 50 + i * 13, Y), (X - 55 + i * 13, Y + (60 + 190 * h1(i, 3)) * seg(t, bu, bu + 1.6))], True), P((.80, .90, .94), .9 * k)) for i in range(11)]; [circle(c, X + (h1(i, 1) - .5) * 40 + 150 * (h1(i, 2) - .3) * u, Y - 90 * u + 330 * u * u, 4 * (1 - u) + 1, (.90, .96, 1), k * (1 - S(t, bu + 1.6, bu + 2.2))) for i, u in ((i, (t * 1.3 + h1(i, 4)) % 1) for i in range(60))]
        [car(c, x, 944, 90, mix(p["near"], q, .55), face=f_, flat_=1) for x, q, f_ in ((330, (.55, .55, .52), 1), (1600, (.55, .24, .17), -1))]; [c.drawOval(skia.Rect.MakeLTRB(x - 150, 804, x + 130, 836), P((.95, .97, .97), sn)) for x in ()]
        for x0, y0 in ((180, 975), (560, 1010), (900, 960), (1240, 1006), (1480, 1050)): pts = [(x0 + i * 34, y0 + 16 * math.sin(i * 1.7 + x0)) for i in range(7)]; c.drawPath(smooth_path(pts), P(mix(p["road"], (0, 0, 0), .55), .8 * S(t, wi, gr), 3.4)); [tufts(c, x_, y_ + 2, 7, g1, int(x_), mix(G_, (.62, .66, .36), h1(x_)), t, 34) for x_, y_ in pts]
        [tufts(c, x, y, 9, g1, i, mix(G_, (.66, .66, .38), h1(i, 1)), t, 40 + 26 * h1(i)) for i, (x, y) in enumerate([(h1(i, 3) * 2000 - 40, 893 + 176 * h1(i, 4)) for i in range(70)])]
        for i, (x, y, s) in enumerate(((120, 900, 80), (470, 985, 90), (760, 896, 70), (1090, 1000, 86), (1380, 900, 84), (1790, 960, 110), (1000, 1060, 120), (250, 1070, 130))): bush(c, x, y, s, g2 * (1 - 0 * i), i, (.24, .34, .20), t)
        for i, (x, y, h) in enumerate(sorted(((610, 900, 420), (1170, 905, 500), (1430, 940, 470), (210, 925, 460), (860, 985, 610), (1720, 1010, 650), (420, 1040, 640)), key=lambda q: q[1])): birch(c, x, y, h, outc(seg(t, bi + i * .16, bi + 2.8 + i * .16)), i + 3, t)
        if sn > 0: [circle(c, (h1(i, 1) * 2100 + 30 * math.sin(t + i) - 60 * t) % 2100 - 90, (h1(i, 2) * 1200 + t * (90 + 90 * h1(i, 3))) % 1200 - 60, 1.6 + 2.6 * h1(i, 3), (1, 1, 1), .85 * sn) for i in range(190)]
    ys = 0 if t < gr else 1; label(c, "the first winter", 120, 120, t, wi + .1, su - .3, 21, p["near"], .95, "l"); label(c, "the first summer", 120, 120, t, su + .1, gr - .2, 21, INK if fr > .4 else p["near"], .95, "l"); yy = lerp(2, 25, smooth(seg(t, gr + .4, bi + 3))); text(c, f"year {yy:.0f}", 120, 130, 56, 200, p["near"], S(t, gr + .3, gr + .8), "l")

# ============================================================ wolves
_WG = [(0, 1.0), (1, .92), (2, 1.06), (3, .96), (0, .9), (2, 1.0), (1, 1.02)]
@scene(T.s("f3") - .6, T.s("f4") + .1, 1.0, .9)
def wolves(c, t):
    a, b = T.s("f3") - .6, T.s("f4") + .1; sv = T.w("f3", "seven") - .4; p = smix("grey", "dusk", .16); bar = S(t, sv - 1.2, sv - .4); z = lerp(1.0, 1.06, seg(t, a, b)); gy = 850
    with xf(c, W / 2, 640, z, 0, px=W / 2, py=640):
        c.drawRect(skia.Rect.MakeLTRB(-300, -300, W + 300, H + 300), P(shader=lgrad((0, 0), (0, gy), [p["top"], p["mid"], p["low"]]))); fc = mix(p["near"], p["far"], .62); fx, fy, fr = 1420, 470, 250; [c.drawLine(fx, fy, fx + s * 150, gy, P(fc, 1, 10)) for s in (-1, 1)]; circle(c, fx, fy, fr, fc, 1, 7); circle(c, fx, fy, fr - 26, fc, 1, 3)
        for i in range(16): e = i * math.pi / 8 + .1; c.drawLine(fx, fy, fx + fr * math.cos(e), fy + fr * math.sin(e), P(fc, 1, 3)); X, Y = fx + fr * math.cos(e), fy + fr * math.sin(e); c.drawPath(smooth_path([(X - 21, Y + 8), (X - 16, Y + 34), (X + 16, Y + 34), (X + 21, Y + 8)], True), P(mix(fc, (.80, .62, .28), .55))); c.drawLine(X, Y, X, Y + 10, P(fc, 1, 3))
        for x, w, h, m in ((80, 330, 470, .50), (450, 260, 380, .58), (760, 330, 300, .66)):
            cl = mix(p["near"], p["far"], m); c.drawRect(skia.Rect.MakeXYWH(x, gy - h, w, h), P(cl)); q = skia.Path(); [q.addRect(skia.Rect.MakeXYWH(x + 20 + i * 38, gy - h + 24 + j * 46, 22, 27)) for i in range(int((w - 30) // 38)) for j in range(int((h - 40) // 46))]; c.drawPath(q, P(mix(cl, p["near"], .45)))
        c.drawRect(skia.Rect.MakeLTRB(-300, gy - 340, W + 300, gy + 4), P(shader=lgrad((0, gy - 340), (0, gy), [(p["low"], 0), (p["low"], .5)]))); [birch(c, x, gy + 10, h_, 1, s_, t, 1, (.66, .55, .30)) for x, h_, s_ in ((30, 420, 2), (420, 360, 5), (1130, 400, 8), (1240, 330, 11), (1750, 480, 14), (1860, 400, 17))]
        c.drawPath(smooth_path([(-80, gy + 6), (400, gy - 6), (1000, gy + 8), (1600, gy - 4), (2000, gy + 6), (2000, 1400), (-80, 1400)], True), P(shader=lgrad((0, gy), (0, H), [(.88, .90, .90), (.62, .68, .72)])))
        for i, (k, s) in enumerate(_WG): x = -170 - i * 215 - 60 * h1(i, 3) + 150 * (t - a - .4); y = gy + 60 + 44 * h1(i, 2); wolf(c, x, y, 118 * s, t, i, mix(p["near"], (.60, .57, .53), .36 + .34 * h1(i, 5)), 150)
    if bar > 0:
        with layer(c, bar): c.drawRoundRect(skia.Rect.MakeXYWH(110, 110, 660, 262), 6, 6, P((.10, .13, .14), .86)); text(c, "nature reserves nearby", 146, 160, 24, 400, INK, .8, "l"); sil(c, "wolf1", 186, 226, 46, INK, .75); text(c, "Chernobyl", 146, 284, 24, 400, EMBER, 1, "l"); [sil(c, "wolf1", 186 + i * 82, 350, 46, EMBER, S(t, sv - .2 + i * .14, sv + .1 + i * .14)) for i in range(7)]
def wolf(c, x, y, h, t, i, col, v):
    if -300 < x < W + 300: c.drawOval(skia.Rect.MakeLTRB(x - h * .75, y - 5, x + h * .75, y + 9), P((.30, .36, .42), .30)); dog(c, x, y, h, col, pose="walk", ph=dgait(v * t, h) + i * 1.9, look=-.24, form=.7)

# ============================================================ the Space Station
@scene(T.s("f4") - .6, T.s("f5") + .1, 1.1, 1.0)
def station(c, t):
    a, b = T.s("f4") - .6, T.s("f5") + .1; ln = T.w("f4", "One") - .5; k = seg(t, ln, b - .7); X = lambda u: -140 + 2200 * u; Y = lambda u: 520 - 330 * math.sin(math.pi * (.12 + .70 * u)); hillfire(c, t, 250 + .3 * (t - a), 0, .85, hor=790, dogp="stand")
    if k > 0:
        hd = k; n = 90; col = (1, .88, .66)
        for f in range(9):
            o = f * .012 * S(k, .15, 1) * (1 + f * .25); d = (h1(f, 2) - .5) * 60 * S(k, .2, 1); br = 1 - .09 * f; u1 = hd - o; 
            if u1 <= 0: continue
            L_ = (.26 if f == 0 else .10 + .08 * h1(f, 5)); us = np.linspace(max(0, u1 - L_), u1, 26); [c.drawLine(X(p_), Y(p_) + d * p_, X(q_), Y(q_) + d * q_, P(mix(EMBER, col, j / 25), (j / 25) ** 1.7 * br * (.95 if f == 0 else .7), (1 + 4.5 * (j / 25)) * (1 if f == 0 else .5), cap=False)) for j, (p_, q_) in enumerate(zip(us[:-1], us[1:]))]; glow(c, X(u1), Y(u1) + d * u1, 120 if f == 0 else 36, col, .9 * br); circle(c, X(u1), Y(u1) + d * u1, 4.6 if f == 0 else 2.2, (1, .98, .92), br)

@scene(T.s("f5") - .6, T.s("e1") - .3, 1.1, 1.2)
def lastlight(c, t):
    a, b = T.s("f5") - .6, T.s("e1") - .3; s0 = T.w("f5", "streetlight") - .3; yo = T.w("f5", "yours") - .5; c.drawPaint(P((.010, .012, .017))); R = lerp(470, 510, seg(t, a, b)); rot = -30 + 3.4 * (t - a); tilt = 34; earth(c, W / 2, H / 2, R, rot, tilt, 1, .05); off = a + .8 + (s0 + .7 - a - .8) * (.25 + .75 * _hh ** .6); on = np.where(_HYD, 1 - np.clip((t - off) / .2, 0, 1), 0); citylights(c, W / 2, H / 2, R, rot, tilt, on, gain=4.5) if t < s0 + 1.2 else None
    x, y, z = place(*_YOU, W / 2, H / 2, R, rot, tilt); k = S(t, a + .3, a + 1.2); pu = S(t, yo, yo + 1); f = 1 + .06 * math.sin(t * 7.3); glow(c, x, y, (70 + 120 * pu) * f, EMBER, .9 * k); circle(c, x, y, 3.4 + 2.2 * pu, mix(EMBER, GOLD, .4), k); circle(c, x, y, 2.0 + pu, (1, .93, .78), k)
_hh = np.random.default_rng(3).random(len(NB)); _hh = np.modf(np.abs(np.sin((np.round(NLON / 4) * 13.7 + np.round(NLAT / 4) * 51.3)) * 4375.5))[0]
