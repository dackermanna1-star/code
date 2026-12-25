"""The loophole: a universe that is a sheet, and what somebody beside it would know of us."""
from dims import *
_g = np.random.default_rng(21); _GX = [(_g.uniform(120, 1800), _g.uniform(90, 990), _g.uniform(14, 58), _g.uniform(.25, .9), _g.uniform(0, 180), int(_g.integers(0, 3))) for _ in range(46)]; _ST = _g.uniform(0, 1, (900, 2)) * [W, H]
def _galaxies(c, t, a=1.):
    dots(c, _ST, 1.3, INK, .34 * a)
    for x, y, r, fl, ro, k in _GX:
        col = (GOLD, COLD, INK)[k]
        with xf(c, x, y, 1, ro, sy=fl): c.drawCircle(0, 0, r, P(shader=rgrad((0, 0), r, [(mix(col, (1, 1, 1), .4), .85 * a), (col, .28 * a), (col, 0)], [0, .30, 1])))
        if r > 34: [dots(c, [(x + (q * r) * (math.cos(q * 5 + s_ + ro) * math.cos(math.radians(ro)) - fl * math.sin(q * 5 + s_ + ro) * math.sin(math.radians(ro))), y + (q * r) * (math.cos(q * 5 + s_ + ro) * math.sin(math.radians(ro)) + fl * math.sin(q * 5 + s_ + ro) * math.cos(math.radians(ro)))) for q in np.linspace(.2, 1, 14)], 1.6, col, .55 * a) for s_ in (0, math.pi)]
@scene(T.s("f1") - .6, T.s("f4") + .1, .9, .9)
def brane(c, t):
    a, b = T.s("f1") - .6, T.s("f4") + .1; sh = T.w("f2", "sheet") - 1.6; fl = T.w("f2", "floating") - .2; st = T.w("f2", "stuck", 0) - .3; li = T.w("f2", "light") - .4; nb_ = T.w("f3", "Nobody") - .2; ro = T.w("f3", "rule") - .6; backdrop(c, .6); tl = smoother(seg(t, sh, sh + 2.2)); drift = .10 * math.sin((t - a) * .7) * tl; cam = Cam(lerp(90, 24, tl), lerp(0, 26, tl) + 1.1 * max(0, t - sh), lerp(15, 23, tl), (0, 1.0 * tl, 0)); k = S(t, a + .2, a + 1.6); k2 = S(t, fl, fl + 1.2); ghost_ = .55 + .45 * math.sin(max(0, t - nb_) * 2.2) if t > nb_ else 1
    ghost_ = lerp(ghost_, 1, S(t, ro, ro + .8))
    with sheet(c, cam, drift): c.drawRect(skia.Rect.MakeWH(W, H), P((.05, .062, .082), .9 * k)); c.save(); c.clipRect(skia.Rect.MakeWH(W, H), skia.ClipOp.kIntersect, True); _galaxies(c, t, k); c.restore(); c.drawRect(skia.Rect.MakeWH(W, H), P(INK, .75 * tl, 4))
    q = S(t, li, li + .8) * (1 - S(t, nb_ - .3, nb_ + .8))
    if q > 0:
        for i in range(9): u = ((t - li) * .32 + h1(i)) % 1; x0, z0 = -7.2 + 14.4 * u, -3.8 + 7.6 * h1(i, 3); path3(c, cam, [(x0 - v, drift + .16 * abs(math.sin((x0 - v) * 5 + i)), z0) for v in np.linspace(0, 1.7, 26) if x0 - v > -7.9], GOLD, .9 * q * math.sin(math.pi * u), 3)
    p = S(t, st - .4, st + .4) * (1 - S(t, li, li + .8))
    if p > 0: X, Y, Z = cam.pt(.2, drift, .3); person(c, X, Y, 150, (.09, .10, .12), p, pose="stand", seed=3, rim=(INK, .35)); c.drawOval(skia.Rect.MakeLTRB(X - 52, Y - 13, X + 52, Y + 13), P(EMBER, .8 * p, 2.4))
    if k2 > 0:
        with sheet(c, cam, 3.0 - drift): c.drawRect(skia.Rect.MakeWH(W, H), P((.10, .07, .05), .22 * k2 * ghost_)); [c.drawLine(x, 0, x, H, P(EMBER, .13 * k2 * ghost_, 2)) for x in range(0, W + 1, 160)]; [c.drawLine(0, y, W, y, P(EMBER, .13 * k2 * ghost_, 2)) for y in range(0, H + 1, 180)]
        X, Y, _ = cam([flat(x, y, 3.0 - drift) for x, y in ((0, 0), (W, 0), (W, H), (0, H))]); c.drawPath(poly(list(zip(X.tolist(), Y.tolist())), True), P(EMBER, .85 * k2 * ghost_, 2.4))
_BL = [(1330, 330, 120), (1250, 430, 90), (1420, 420, 96), (1330, 520, 128), (1230, 590, 70), (1450, 560, 66), (1340, 660, 104), (1270, 760, 60), (1410, 770, 64)]
@scene(T.s("f4") - .5, T.s("f5") + .1, .9, .9)
def besideyou(c, t):
    a, b = T.s("f4") - .5, T.s("f5") + .1; nx = T.w("f4", "next") - .6; lt = T.w("f4", "Less") - .3; dr = T.w("f4", "direction") - .3; tl = smoother(seg(t, nx - .8, nx + 1.6)); backdrop(c, .7); cam = Cam(lerp(90, 31, tl), lerp(0, 30, tl), lerp(15, 25, tl), (0, 1.0 * tl, 0), cx=W / 2 - 90 * tl); gap = 2.3; k = S(t, nx, nx + 1.4)
    with sheet(c, cam):
        c.save(); c.clipRect(skia.Rect.MakeWH(W, H), skia.ClipOp.kIntersect, True); livingroom(c, t); sofa(c, 700, 905, 640); lampstand(c, 640, 905, 1); person(c, 1010, 905, 470, (.09, .06, .05), pose="stand", seed=3, turn=lerp(.5, -.7, S(t, dr, dr + 1.6)), light=(640, 480, 700, .6)); c.restore(); c.drawRect(skia.Rect.MakeWH(W, H), P(INK, .8 * tl, 4))
    if k > 0:
        with sheet(c, cam, gap):
            c.drawRect(skia.Rect.MakeWH(W, H), P((.07, .10, .12), .30 * k)); c.save(); c.clipRect(skia.Rect.MakeWH(W, H), skia.ClipOp.kIntersect, True); [c.drawCircle(x - 300 + 22 * math.sin(t * .8 + i), y + 40 + 18 * math.cos(t * .7 + i * 2), r * (1 + .08 * math.sin(t * 1.2 + i)), P(shader=rgrad((x - 300 - r * .2, y + 40 - r * .3), r * 1.35, [((.55, .72, .80), .75 * k), ((.18, .28, .35), .55 * k), ((.10, .16, .2), 0)], [0, .55, 1]))) for i, (x, y, r) in enumerate(_BL)]; c.restore(); c.drawRect(skia.Rect.MakeWH(W, H), P(COLD, .9 * k, 4))
        q = S(t, lt, lt + .7); X0, Y0, _ = cam.pt(*flat(W, 0, 0)); X1, Y1, _ = cam.pt(*flat(W, 0, gap)); line(c, X0 + 34, Y0, X1 + 34, Y1, EMBER, q, 3, q); text(c, "less than a hair", X0 + 62, (Y0 + Y1) / 2 + 10, 32, 300, EMBER, q, "l")
@scene(T.s("f5") - .5, T.s("f7") + .1, .9, .9)
def lightsout(c, t):
    """Every city, every sunset, every face."""
    a, b = T.s("f5") - .5, T.s("f7") + .1; ci, su, fa, al = T.w("f6", "city") - .5, T.w("f6", "sunset") - .4, T.w("f6", "face") - .4, T.w("f6", "All") - .2; c.drawPaint(P((.010, .012, .015))); w, h, g = 520, 700, 46; x0 = (W - 3 * w - 2 * g) / 2; y0 = 190; dk = T.w("f6", "dark") - .4
    for i, tt in enumerate((ci, su, fa)):
        k = S(t, a + .3 + .25 * i, a + 1.3 + .25 * i); off = S(t, tt + .55, tt + 1.25); x = x0 + i * (w + g); r = skia.Rect.MakeXYWH(x, y0, w, h); hot = max(0, 1 - abs(t - tt - .3) / .5)
        c.save(); c.clipRRect(skia.RRect.MakeRectXY(r, 8, 8), skia.ClipOp.kIntersect, True)
        if k * (1 - off) > .004:
            with layer(c, k * (1 - off)):
                if i == 0: c.save(); c.translate(x - 300, y0 - 178); street(c, SKY["night"], 700, lit=lambda d, n, p, q: .95 if h1(d, n, p, q) < .55 else .0, gy=790, t=t); c.restore()
                elif i == 1: c.drawRect(r, P(shader=lgrad((0, y0), (0, y0 + h * .74), [(.17, .13, .26), (.66, .28, .24), (1, .66, .30)]))); sy = y0 + h * .58 + 26 * smooth(seg(t, a, tt + 1)); glow(c, x + w / 2, sy, 420, (1, .55, .25), .55); circle(c, x + w / 2, sy, 70, (1, .86, .58)); c.drawRect(skia.Rect.MakeLTRB(x, y0 + h * .74, x + w, y0 + h), P(shader=lgrad((0, y0 + h * .74), (0, y0 + h), [(.62, .28, .20), (.10, .06, .10)]))); [c.drawLine(x + w / 2 - 80 * h1(j) - 10, y0 + h * .75 + j * 12, x + w / 2 + 80 * h1(j, 4) + 10, y0 + h * .75 + j * 12, P((1, .78, .46), .75 * (1 - j / 15), 3)) for j in range(14)]
                else: c.drawRect(r, P(shader=rgrad((x + w * .95, y0 + h * .25), 760, [(.62, .42, .28), (.20, .135, .11), (.07, .055, .055)], [0, .5, 1]))); person(c, x + w / 2 - 30, y0 + 2170, 2060, (.055, .045, .042), pose="front", turn=-.10 + .10 * math.sin(t * .5), top=mix(EMBER, (.2, .06, .02), .55), skin=(.17, .105, .08), light=(x + w + 160, y0 + 120, 760, .95), seed=1, rim=((1, .72, .46), .8))
        c.restore(); c.drawRRect(skia.RRect.MakeRectXY(r, 8, 8), P(INK, (.22 + .5 * hot) * k * (1 - .8 * S(t, dk, dk + 1)), 2))
# ---------------------------------------------------------------- weight
def _well(x, z, x0, z0, d, w): return -d / np.sqrt(1 + ((x - x0) ** 2 + (z - z0) ** 2) / (w * w))
@scene(T.s("f7") - .6, T.e("f9") + 1.1, .9, 1.1)
def heaviness(c, t):
    """Nothing but weight: the Earth, a mountain, and you."""
    a, b = T.s("f7") - .6, T.e("f9") + 1.1; yw = T.w("f7", "weight") - .5; ea = T.w("f8", "Earth") - .5; mo = T.w("f8", "mountain") - .5; yo = T.w("f8", "you'd") - .4; up = T.w("f8", "gets") - .3; mv = T.w("f8", "moves") - .3; ly = T.w("f8", "lies") - .3; le = T.w("f9", "leaning") - .9; ls = T.w("f9", "listening") - .3; c.drawPaint(P((.010, .012, .016)))
    qe = S(t, ea - .2, ea + 1.6) * (1 - S(t, mo - .3, mo + 1.2)); qm = S(t, mo, mo + 1.4) * (1 - S(t, yo - .4, yo + 1.2)); qy = max(S(t, yw - .8, yw + .6) * (1 - S(t, ea - .4, ea + .6)), S(t, yo, yo + 1.4)); go = smooth(seg(t, mv - .4, ly)) ; px, pz = 3.4 * math.sin(go * 2 * math.pi) * (.6 + .4 * math.cos(go * 6.283 * 2)), 1.7 * math.sin(go * 4 * math.pi) * .8; dp = lerp(.42, .62, S(t, up, up + .8) * (1 - S(t, ly, ly + 1.2))) if t > yo else .62; wd = lerp(.72, .46, S(t, up, up + .8) * (1 - S(t, ly, ly + 1.2))) if t > yo else .5; ln = smoother(seg(t, le, ls + .8))
    cam = Cam(lerp(33, 26, ln), 8 * math.sin((t - a) * .10), lerp(14, 15.5, ln), (0, lerp(.1, 1.0, ln), 0), f=1750, cy=H / 2 + 40); X = np.linspace(-9.5, 9.5, 190); rows = np.linspace(6.8, -5.2, 50); hum = .012 * np.sin(X * 3 + t * .9); kin = S(t, a, a + 1.6)
    if qy > .01: gx, gy_, _ = cam.pt(px, -dp * .75 * qy, pz)
    for zr in rows:
        y = hum + qe * _well(X, zr, .0, .4, 4.2, 2.6) + qm * (_well(X, zr, -.6, .6, .85, .95) + _well(X, zr, .9, 1.2, .45, .6)) + qy * _well(X, zr, px, pz, dp, wd); x_, y_, _ = cam(np.stack([X, y, np.full_like(X, zr)], 1)); al = kin * clamp(1 - (zr + 5.2) / 15, .25, 1); d = np.abs(y - hum); pa = poly(np.stack([x_, y_], 1)); pf = skia.Path(pa); pf.lineTo(float(x_[-1]), H + 60); pf.lineTo(float(x_[0]), H + 60); pf.close(); c.drawPath(pf, P((.010, .012, .016))); c.drawPath(pa, P(INK, .62 * al, 1.8))
        if qy > .02 and abs(zr - pz) < 1.7: m = np.abs(X - px) < 1.8; hot = math.exp(-((zr - pz) / .75) ** 2) * qy; c.drawPath(poly(np.stack([x_[m], y_[m]], 1)), P(shader=rgrad((gx, gy_), 1.35 * cam.f / cam.d, [(EMBER, hot), (EMBER, 0)]), w=2.8))
    if qy > .01: glow(c, gx, gy_, 170, EMBER, .5 * qy)
    if ln > 0:
        for zr in rows[::1]: y = 3.9 + hum * 2 - ln * 2.55 / (1 + ((X - px) ** 2 + (zr - pz) ** 2) / 2.6) - .05 * ln * math.sin(t * 1.5); x_, y_, _ = cam(np.stack([X, y, np.full_like(X, zr)], 1)); c.drawPath(poly(np.stack([x_, y_], 1)), P(COLD, .42 * S(ln, 0, .4) * clamp(1 - (zr + 5.2) / 15, .25, 1), 1.5))
        X1, Y1, _ = cam.pt(px, 3.9 - ln * 2.55, pz); glow(c, X1, Y1, 260, COLD, .45 * ln)
    def name(w, x, y, col, k_, hw):                      # a soft dark patch keeps the lines from running through the letters
        if k_ > .01: c.drawOval(skia.Rect.MakeXYWH(x - hw, y - 34, 2 * hw, 48), P((.010, .012, .016), .95 * k_, blur=13)); text(c, w, x, y, 38, 300, col, k_)
    name("the Earth", W / 2, 970, INK, .9 * S(t, ea + .1, ea + .8) * (1 - S(t, mo - .5, mo)), 110); name("a mountain", W / 2, 970, INK, .9 * S(t, mo + .1, mo + .7) * (1 - S(t, yo - .2, yo + .4)), 130)
    q = S(t, yo + .6, yo + 1.4) * (1 - S(t, mv + 1, mv + 2)); name("you", gx, gy_ + 120, EMBER, q, 52) if q > 0 else None
