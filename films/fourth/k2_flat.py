"""Flatland: a square, his house, and somebody's finger."""
from dims import *
def _edges(c, a=.6): c.drawRect(skia.Rect.MakeXYWH(1, 1, W - 2, H - 2), P(INK, a, 3))
@scene(T.s("b1") - .4, T.s("b3") + .1, .9, .8)
def meet(c, t):
    a, b = T.s("b1") - .4, T.s("b3") + .1; sq = T.w("b2", "square") - .4; sh = T.w("b2", "sheet") - 1.6; lf = T.w("b2", "left") - .3; up = T.w("b2", "up") - .3; al = T.w("b2", "that's") - .2; backdrop(c, .7); tl = smoother(seg(t, sh, sh + 1.8)) * (1 - smoother(seg(t, lf - .9, lf + .2))); cam = Cam(lerp(90, 40, tl), -16 * tl, lerp(15, 19, tl)); k = S(t, a + .3, a + 1.6); X = W / 2 + 430 * math.sin(max(0, t - lf) * 2.4) * (1 - S(t, up - .1, up + .3)) * (t > lf); Y = H / 2 + 260 * math.sin(max(0, t - up) * 2.4) * (1 - S(t, al + .8, al + 1.4)) * (t > up)
    with sheet(c, cam): paper(c, k, .09); _edges(c, .7 * tl); line(c, 300, H / 2, 1620, H / 2, INK, .35 * S(t, lf, lf + .4) * (1 - S(t, up, up + .4)), 2, dash=(8, 12)); line(c, W / 2, 180, W / 2, 900, INK, .35 * S(t, up, up + .4), 2, dash=(8, 12)); q = outc(seg(t, sq, sq + .9)); square(c, X, Y, 64 * q, 90 * (1 - q), q, t=t) if q > 0 else circle(c, W / 2, H / 2, 6, EMBER, k)
@scene(T.s("b3") - .5, T.s("b4") + .1, .8, .8)
def abbott(c, t):
    a, b = T.s("b3") - .5, T.s("b4") + .1; backdrop(c, .8, tint=(.10, .085, .07)); z = lerp(1.0, 1.06, seg(t, a, b)); q = S(t, T.w("b3", "1884") - .4, T.w("b3", "1884") + .3)
    with xf(c, W / 2, H / 2, z, -2.5, px=W / 2, py=H / 2):
        x, y, w, h = 700, 130, 520, 800; glow(c, W / 2, H / 2, 700, GOLD, .10); c.drawRect(skia.Rect.MakeXYWH(x + 16, y + 18, w, h), P((0, 0, 0), .5, blur=18)); c.drawRect(skia.Rect.MakeXYWH(x, y, w, h), P(shader=lgrad((x, y), (x + w, y + h), [(.86, .80, .67), (.74, .66, .52)]))); d = (.17, .12, .09); c.drawRect(skia.Rect.MakeXYWH(x + 26, y + 26, w - 52, h - 52), P(d, .7, 2.4)); text(c, "FLATLAND", W / 2, y + 150, 66, 400, d, 1, "c", .10); text(c, "A Romance of Many Dimensions", W / 2, y + 200, 24, 400, d, .9); r = lambda i: (W / 2 - 150 + 100 * i, y + 390)
        for i, n in enumerate((3, 4, 5, 6)): X, Y = r(i); c.drawPath(poly([(X + 38 * math.cos(-math.pi / 2 + (j + .5 * (n == 4)) * 2 * math.pi / n), Y + 38 * math.sin(-math.pi / 2 + (j + .5 * (n == 4)) * 2 * math.pi / n)) for j in range(n)], True), P(EMBER if n == 4 else d, 1, 0 if n == 4 else 3))
        text(c, "Edwin A. Abbott", W / 2, y + 590, 32, 400, d, 1); text(c, "LONDON", W / 2, y + 690, 19, 400, d, .8, track=.2); text(c, "1884", W / 2, y + 728, 30, 400, d, q)
def _route(t, a, b):
    p = [(300, 960), (735, 960), (735, 700), (820, 640), (820, 440), (1000, 430), (1130, 380)]; u = smooth(seg(t, a, b)) * (len(p) - 1); i = min(int(u), len(p) - 2); return lerp(p[i][0], p[i + 1][0], u - i), lerp(p[i][1], p[i + 1][1], u - i)
@scene(T.s("b4") - .5, T.s("b7") + .1, .8, .7)
def privacy(c, t):
    a, b = T.s("b4") - .5, T.s("b7") + .1; ho = T.w("b4", "wall") - .5; go = T.w("b4", "goes") - .5; dr = T.w("b4", "closes") - .1; rm = T.w("b5", "every") - .3; cu = T.w("b5", "cupboards") - .7; ins = T.w("b5", "inside") - .4; di = T.w("b6", "direction") - 1.2; tl = smoother(seg(t, di - .9, di + 2.4)); backdrop(c, .7); cam = Cam(lerp(90, 27, tl), 20 * tl, lerp(15, 20, tl), (0, .8 * tl, 0)); x, y = _route(t, go, dr - .1); fc = smooth(seg(t, ins - .3, ins + .8)) * (1 - tl); zz = lerp(1, 1.9, fc)
    with sheet(c, cam):
        paper(c, 1, .07); _edges(c, .7 * tl)
        with xf(c, lerp(W / 2, 1000, fc * .4), lerp(H / 2, 460, fc * .4), zz, 0, px=lerp(W / 2, 1130, fc), py=lerp(H / 2, 380, fc)): house2(c, t, seg(t, ho - .4, ho + 1.6), S(t, dr - .1, dr + .3), seg(t, cu, cu + 1.3), S(t, rm, rm + .8)); square(c, x, y, 34, 0, 1, S(t, ins, ins + .7), t)
    if tl > .1:                                                                                  # an eye above the sheet, and what it takes in
        ex, ey, _ = cam.pt(1.6, 5.2, .4); q = S(tl, .5, 1); [c.drawLine(ex, ey, *cam.pt(*flat(X, Y))[:2], P(GOLD, .30 * q, 1.4)) for X, Y in ((560, 210), (1360, 210), (1360, 860), (560, 860), (1130, 380))]; X, Y, _ = cam([flat(*p) for p in ((560, 210), (1360, 210), (1360, 860), (560, 860))]); c.drawPath(poly([(ex, ey)] + [(float(X[i]), float(Y[i])) for i in (3, 2, 1)], True), P(GOLD, .05 * q)); e = 74; bl = 1 - .9 * (abs((t * .31) % 1 - .5) < .02); c.drawPath(smooth_path([(ex - e, ey), (ex, ey - e * .5 * bl), (ex + e, ey), (ex, ey + e * .5 * bl)], True), P((.94, .92, .88), q)); circle(c, ex, ey, 25 * bl, (.22, .36, .42), q); circle(c, ex, ey, 11 * bl, (.03, .03, .04), q)
@scene(T.s("b7") - .5, T.s("b9") + .1, .7, .8)
def touch(c, t):
    """The same finger, from above and from inside the room."""
    a, b = T.s("b7") - .5, T.s("b9") + .1; tc = T.w("b7", "finger") - .3; se = T.w("b8", "circle") - .9; gr = T.w("b8", "grows") - .2; hg = T.w("b8", "hangs"); sk = T.w("b8", "shrinks") - .2; gn = T.w("b8", "gone") - .1; mv = smoother(seg(t, se - 1.6, se - .1)); backdrop(c, .7); cam = Cam(lerp(30, 90, mv), 18 * (1 - mv), lerp(19, 15, mv), (0, .8 * (1 - mv), 0)); fx_, fy_ = 1210, 300; tip = lerp(3.2, -.62, smooth(seg(t, tc - 1.1, tc + .9))); r1 = .42; cut = math.sqrt(max(0, r1 * r1 - max(0, tip + r1) ** 2)) if tip > -r1 else r1; zoom = lerp(1, 2.1, mv)
    if mv < 1: finger(c, cam, fx_, fy_, tip, r1, (1 - S(mv, .2, .7)) * .5, "below")
    ins = t > se - .4; R = cut * PX if not ins else 50 * min(outc(seg(t, se + .1, gr + 1.0)) * (.35 + .65 * S(t, gr, gr + 1)), 1 - inc(seg(t, sk, gn))); wob_ = lambda e: 1 + (.05 * math.sin(3 * e + t * 2) + .03 * math.sin(5 * e - t * 3)) * (ins and 1)
    with sheet(c, cam):
        paper(c, .93, .07); _edges(c, .7 * (1 - mv))
        with xf(c, lerp(W / 2, W / 2, mv), lerp(H / 2, H / 2 + 10, mv), zoom, 0, px=lerp(W / 2, 1150, mv), py=lerp(H / 2, 372, mv)):
            house2(c, t, 1, 1, 1, .5); sx = 1080 - 26 * S(t, gr, gr + .6) * mv; square(c, sx, 420, 34, -28 * S(t, se, se + .5) * mv, 1, 0, t)
            if R > .5: pa = smooth_path([(fx_ + R * wob_(e) * math.cos(e), fy_ + R * wob_(e) * math.sin(e)) for e in np.linspace(0, 2 * math.pi, 28, endpoint=False)], True); glow(c, fx_, fy_, R * 3.4, (.95, .62, .48), .4); c.drawPath(pa, P((.86, .56, .43))); c.drawPath(pa, P((1, .84, .74), 1, 3))
            if t > gn: u = seg(t, gn, gn + 1.2); circle(c, fx_, fy_, 4 + 70 * outc(u), INK, .6 * (1 - u), 1.6)
    if mv < 1: finger(c, cam, fx_, fy_, tip, r1, 1 - S(mv, .2, .7), "above")
_r = np.random.default_rng(31); _TW = [(_r.uniform(160, 1760), _r.uniform(150, 930), int(_r.integers(3, 7)), _r.uniform(24, 40), _r.uniform(0, 360)) for _ in range(46)]; _TW = [q for q in _TW if math.hypot(q[0] - 960, q[1] - 540) > 190 and not (900 < q[0] < 1290 and 250 < q[1] < 560)]
@scene(T.s("b9") - .4, T.e("b9") + 1.0, .8, .8)
def nobodybelieves(c, t):
    a, b = T.s("b9") - .4, T.e("b9") + 1.0; no = T.w("b9", "nobody") - .3; backdrop(c, .6); paper(c, 1, .07); aw = smooth(seg(t, no, b))
    for i, (x, y, n, r, ro) in enumerate(_TW):
        d = math.hypot(x - 960, y - 540); q = 1 + aw * .35 * (300 / d + .3); X, Y = 960 + (x - 960) * q, 540 + (y - 540) * q; tw_ = math.degrees(math.atan2(540 - y, 960 - x)); an = lerp(tw_, tw_ + 180, smooth(seg(t, no + .4 * h1(i), no + 1 + .4 * h1(i)))); col = (COLD, INK, GOLD)[i % 3]
        with xf(c, X, Y, 1, an): c.drawPath(poly([(r * math.cos(j * 2 * math.pi / n), r * math.sin(j * 2 * math.pi / n)) for j in range(n)], True), P(mix(col, (.05, .06, .075), .45), .95)); circle(c, r * .5, 0, 5, (.95, .95, .92))
    square(c, 960, 540, 44, 4 * math.sin(t * 5), 1, 0, t); k = S(t, a + .4, a + 1) * (1 - .6 * aw); c.drawRoundRect(skia.Rect.MakeXYWH(1010, 350, 190, 130), 24, 24, P(INK, .9 * k, 3)); u = (t * .8) % 1; circle(c, 1105, 415, 40 * math.sin(math.pi * u), (.95, .66, .52), k)
