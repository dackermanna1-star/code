"""One dimension up: what they would see of us, and what we would see of them."""
from dims import *
@scene(T.e("b9") + .7, T.s("c2") + .3, .7, .8)
def oneup(c, t):
    """A point, a line, a square, a cube, and the next one."""
    a = T.e("b9") + .7; up = T.w("c1", "up") - .35; backdrop(c, .85); xs = [330, 640, 960, 1290, 1620]; y = 440; k4 = seg(t, up + .2, up + 2.2); mv = smoother(seg(t, up, up + 1.5))
    for i in range(5):
        k = smooth(seg(t, a + .5 + i * .85, a + 1.7 + i * .85)) if i < 4 else smooth(k4)
        if k <= 0: continue
        ext = [clamp(k * 1.3) if j < i else 0 for j in range(4)]; tesseract(c, xs[i], y, (40, 76, 70, 62, 62)[i], (t - a) * (1 if i > 2 else .0) + (.9 if i > 2 else 0), clamp(k * 1.4), tuple(max(.0001, e) for e in ext), 2.6, wcol=i == 4) if i else None
        if i == 0: glow(c, xs[0], y, 60, EMBER, .7 * k); circle(c, xs[0], y, 6, INK, k)
        text(c, str(i), xs[i], 690, 58, 200, EMBER if i == 4 else INK, k)
        if i > 0: line(c, xs[i - 1] + 95, y, xs[i] - 105, y, INK, .20 * k, 1.6, dash=(3, 9))
    q = S(t, a + 3.6, a + 4.5)
    for j, s_ in enumerate(("the drawing", "somebody looking")): x = lerp(xs[2 + j], xs[3 + j], mv); yy = 740; col = (INK, GOLD)[j]; c.drawPath(poly([(x - 9, yy + 14), (x, yy), (x + 9, yy + 14)], True), P(col, q)); text(c, s_, x, yy + 56, 27, 400, col, .9 * q)
@scene(T.s("c2") - .2, T.s("c3") + .1, .8, .8)
def wearethedrawing(c, t):
    a = T.s("c2") - .2; b = T.s("c3") + .1; dr = T.w("c2", "drawing") - 1.3; k = smoother(seg(t, dr, dr + 2.2)); backdrop(c, .8); cam = Cam(lerp(90, 34, k), lerp(0, -24, k), lerp(15, 21, k), (0, .2 * k, 0))
    with sheet(c, cam):
        c.save(); c.clipRect(skia.Rect.MakeWH(W, H), skia.ClipOp.kIntersect, True); c.drawPaint(P(shader=lgrad((0, 0), (0, H), [(.20, .27, .31), (.44, .47, .44)]))); c.drawRect(skia.Rect.MakeLTRB(0, 850, W, H), P((.13, .16, .17))); [c.drawRect(skia.Rect.MakeXYWH(x, 850 - h, w, h), P((.17, .22, .25))) for x, w, h in ((0, 210, 520), (230, 170, 380), (420, 130, 460), (1360, 190, 430), (1570, 130, 330), (1720, 210, 560))]; [c.drawRect(skia.Rect.MakeXYWH(x, y, 26, 36), P((1, .80, .48), .8)) for x, y in ((40, 380), (100, 380), (40, 460), (270, 520), (460, 440), (520, 520), (1400, 470), (1470, 550), (1770, 340), (1830, 420), (1620, 570))]; glow(c, 960, 520, 700, GOLD, .25)
        person(c, 960, 930, 640, (.05, .06, .07), pose="stand", seed=3, rim=((1, .9, .75), .25)); c.restore()
    edge(c, cam, 0, INK, .85 * k, 3)
# ---------------------------------------------------------------- the whole house at once
_LO, _HI = (-4.4, 0, -2.4), (4.4, 5.2, 2.4)
_FUR = [  # room, low corner, high corner, colour
    (0, (-4.2, 0, .9), (-2.0, .85, 2.2), COLD), (0, (-3.6, .0, -1.2), (-2.4, .42, -.4), GOLD), (0, (-4.3, .9, -1.8), (-4.2, 1.9, -.3), COLD),
    (1, (-1.3, 0, 1.5), (1.3, .9, 2.3), GOLD), (1, (-.7, 0, -.8), (.7, .72, .4), INK), (1, (1.0, 0, 1.5), (1.4, 1.9, 2.3), COLD), (1, (-1.35, 1.35, 1.8), (.4, 2.0, 2.3), INK),
    (2, (1.9, 0, 1.4), (4.2, .5, 2.2), EMBER), (2, (3.7, 0, -2.0), (4.3, 1.7, -.6), INK),
    (3, (-4.2, 2.6, .4), (-2.2, 3.15, 2.2), EMBER), (3, (-4.2, 2.6, -2.2), (-3.4, 4.5, -1.4), INK),
    (4, (-1.1, 2.6, .8), (.9, 3.15, 2.2), COLD), (5, (1.9, 2.6, 1.0), (3.6, 3.2, 2.0), COLD), (5, (3.6, 2.6, -2.0), (4.2, 3.5, -1.2), INK)]
_CH = (-.3, 2.6, -2.1, 1.1, 4.0, -1.4)                                                            # a chest of drawers upstairs
_rg = np.random.default_rng(8); _THINGS = [(q, _rg.uniform(.10, .90), _rg.uniform(.2, .8), _rg.uniform(.055, .10), int(_rg.integers(0, 4))) for q in range(4) for _ in range(9)]
_in = lambda lo, hi, m: _rg.uniform(*sorted((lo + min(m, (hi - lo) * .4), hi - min(m, (hi - lo) * .4))))
_SHELF = [(_in(f[1][0], f[2][0], .12), _in(f[1][1], f[2][1], .10), _in(f[1][2], f[2][2], .10), _rg.uniform(.05, .09), int(_rg.integers(0, 4))) for f in _FUR if f[2][1] - f[1][1] > .7 for _ in range(7)]
_PAL = (EMBER, GOLD, COLD, INK)
@scene(T.s("c3") - .5, T.s("c4") + .1, .9, .8)
def wholehouse(c, t):
    a, b = T.s("c3") - .5, T.s("c4") + .1; dr = T.w("c3", "door") - .3; wl = T.w("c3", "walls") - .3; sf = T.w("c3", "safes") - .3; sk = T.w("c3", "skin") - .3; al = T.w("c3", "whole") - .4; rm = T.w("c3", "Every", 0) - .2; dw = T.w("c3", "Every", 1) - .2; ins = T.w("c3", "inside") - 1.0; backdrop(c, .9); z = smoother(seg(t, ins, ins + 2.6)); ctr = np.array([.4, 3.35, -1.75]); cam = Cam(lerp(17, 30, z), lerp(-38, 24, smooth(seg(t, a, b))), lerp(15.5, 5.2, z), tuple(np.array([0, 2.7, 0]) * (1 - z) + ctr * z), f=1650, cy=H / 2 + 20); k = seg(t, a + .2, a + 1.5); solid = .15 * (1 - S(t, wl, wl + 1.0)); f = 1 - .55 * z
    X, Y, Z = cam([(x, 0, z_) for x in np.linspace(-9, 9, 19) for z_ in np.linspace(-6, 6, 13)]); dots(c, np.stack([X, Y], 1), 1.6, INK, .16 * k * f)
    if solid > .003: box3(c, cam, _LO, _HI, INK, 0, 1, solid)
    for i, (r, lo, hi, col) in enumerate(_FUR): q = S(t, al + r * .16, al + r * .16 + .6); hot = max(0, 1 - abs(t - (rm + .15 + r * .13)) / .5); box3(c, cam, lo, hi, mix(INK, col, .7), (.15 * k + .55 * q + .3 * hot) * f, 1.5 + hot, (.05 * q + .10 * hot) * f)
    for x0, x1 in ((-4.4, -1.6), (-1.6, 1.7), (1.7, 4.4)):
        for y0 in (0, 2.6): box3(c, cam, (x0, y0, -2.4), (x1, y0 + 2.6, 2.4), INK, .20 * k * f, 1.3)
    box3(c, cam, _LO, _HI, INK, .80 * k * f, 2.4); [path3(c, cam, [(-4.7, 5.2, z_), (0, 7.0, z_), (4.7, 5.2, z_)], INK, .8 * k * f, 2.4) for z_ in (-2.4, 2.4)]; seg3(c, cam, (0, 7.0, -2.4), (0, 7.0, 2.4), INK, .8 * k * f, 2.4)
    hd = pulse(t, dr, wl + .4, .3, .8); D_ = [(-.55, 0, -2.41), (-.55, 2.0, -2.41), (.35, 2.0, -2.41), (.35, 0, -2.41)]; path3(c, cam, D_, mix(INK, EMBER, hd), (.6 + .4 * hd) * k * f, 2 + 3 * hd, True)
    hs = pulse(t, sf, sk + .5, .3, .9); lo, hi = (3.55, 1.0, .3), (4.35, 1.8, 1.1); box3(c, cam, lo, hi, mix(INK, GOLD, .4 + .6 * hs), (.35 + .65 * hs) * k * f, 1.6 + 2 * hs, .08 * hs); [cube3(c, cam, (3.95 + dx, 1.12 + dy, .7 + dz), .08, GOLD, k * (.3 + .7 * max(hs, S(t, al, al + 1))) * f) for dx, dy, dz in ((-.15, 0, 0), (.08, 0, .1), (0, .17, 0), (.18, 0, -.15))]
    for g, pose, hh, col, wh in (((-1.2, 0, -1.2), "stand", 1.72, EMBER, "you"), ((2.9, 0, -.4), "stand", 1.80, (.36, .50, .58), "you"), ((-2.7, 2.6, -.9), "stand", 1.05, (.46, .40, .34), "child")):
        x, y, zz = cam.pt(*g); px = hh * cam.f / zz
        if z < .9: person(c, x, y, px, (.10, .11, .13), (1 - z) * k, pose=pose, top=col, who=wh, face=-1 if g[0] > 0 else 1, seed=5, rim=(INK, .3)); hk = max(pulse(t, sk, al + .6, .3, .6), S(t, al, al + .8) * .8) * (1 - z); heart(c, x, y - px * .735, px * .030, t + g[0], hk) if hk > .02 else None
    q = S(t, al + .5, al + 1.4); [cube3(c, cam, (x, y, zz), s, _PAL[j], q * (.75 * (1 - z)) * f) for x, y, zz, s, j in _SHELF] if q * (1 - z) > .02 else None
    x0, y0, z0, x1, y1, z1 = _CH; box3(c, cam, _CH[:3], _CH[3:], INK, (.35 + .6 * max(z, S(t, dw, dw + .5))) * k, 1.6 + 1.6 * z, .03); h = (y1 - y0) / 4
    for j in range(4):
        l = S(t, dw + .12 * j, dw + .12 * j + .5); ya = y0 + h * (3 - j); box3(c, cam, (x0 + .05, ya + .04, z0 + .03), (x1 - .05, ya + h - .04, z1 - .03), mix(INK, EMBER, .5 * (1 - z)), (.2 + .7 * l) * k, 1.4 + z, .05 * l)
        for q_, u, v, s, m in _THINGS:
            if q_ == j: cube3(c, cam, (x0 + .1 + u * (x1 - x0 - .2), ya + .06 + s * .8, z0 + .08 + v * (z1 - z0 - .16)), s * .8, _PAL[m], l * (.35 + .65 * z))
# ---------------------------------------------------------------- every side at once
@scene(T.s("c4") - .5, T.s("c5") + .1, .8, .8)
def everyside(c, t):
    a, b = T.s("c4") - .5, T.s("c5") + .1; fc = T.w("c4", "face") - .4; bk = T.w("c4", "back") - .3; hb = T.w("c4", "heart") - .3; al = T.w("c4", "same") - .5; one = T.w("c4", "one") - .3; backdrop(c, 1.0); g = smoother(seg(t, al, one + 1.2)); gy, h = 990, 740; V = [(-math.pi / 2, fc), (-math.pi / 4, fc + .9), (0., bk - .5), (math.pi / 4, bk - .15), (math.pi / 2, bk + .2)]
    c.drawOval(skia.Rect.MakeLTRB(260, gy - 30, 1660, gy + 50), P(shader=rgrad((960, gy + 10), 700, [((.5, .56, .62), .14), ((.5, .56, .62), 0)])))
    for i in (0, 4, 1, 3, 2) if g > 0 else range(5):
        tn, t0 = V[i]; k = S(t, t0, t0 + .7); x = lerp(260 + 350 * i, 960 + (i - 2) * 46, g); person(c, x, gy, h, (.10, .11, .125), k * lerp(1, .52, g), pose="front", top=mix(EMBER, (.8, .3, .1), .15), turn=tn, seed=2, rim=((.7, .82, 1), .45)); q = S(t, hb, hb + .5) * k * lerp(1, .5, g)
        if q > .01: heart(c, x + 14 * math.sin(-tn) * (1 if i < 3 else 1), gy - h * .745, 17, t, q)
    q = S(t, one - .6, one + .8)
    if q > 0: [c.drawLine(960, 70, 960 + dx, gy - h * f_, P(GOLD, .22 * q, 1.4)) for dx in (-150, -75, 0, 75, 150) for f_ in (.98, .55)]; glow(c, 960, 70, 120, GOLD, .6 * q); circle(c, 960, 70, 7, GOLD, q)
# ---------------------------------------------------------------- a slice
@scene(T.s("c5") - .5, T.s("c6") + .1, .8, .8)
def aslice(c, t):
    a, b = T.s("c5") - .5, T.s("c6") + .1; rc = T.w("c5", "reached") - .3; sl = T.w("c5", "slice") - .3; backdrop(c, .9); k = S(t, a + .1, a + 1); tip = lerp(2.4, -.80, smoother(seg(t, a + .4, rc + .3))) + .22 * math.sin(max(0, t - rc - .3) * 1.7); r = .62; cut = math.sqrt(max(0, r * r - max(0, tip + r) ** 2)) if tip > -r else r; cam = Cam(27, 24, 33, (0, 0, 0), cx=520, cy=560); finger(c, cam, 960, 540, tip, r, k, "below")
    with sheet(c, cam): c.drawRect(skia.Rect.MakeWH(W, H), P((.075, .085, .105), .90 * k)); c.drawRect(skia.Rect.MakeWH(W, H), P(INK, .6 * k, 5)); square(c, 560, 640, 70, -20 * S(t, rc, rc + .5), k); R = cut * PX; circle(c, 960, 540, R, (.86, .56, .43), k); circle(c, 960, 540, R, (1, .84, .74), k, 5) if R > 1 else None
    finger(c, cam, 960, 540, tip, r, k * (1 - .74 * S(t, sl - .7, sl + .3)), "above"); k2 = S(t, rc - .2, rc + .7); cm = Cam(20, 28, 20, (0, 1.6, 0), cx=1420, cy=560, f=1900); box3(c, cm, (-2.6, 0, -2.2), (2.6, 3.4, 2.2), INK, .55 * k2, 2); X, Y, Z = cm.pt(.9, 1.9, 0); x, y, z = cm.pt(-1.3, 0, .2); person(c, x, y, 1.75 * cm.f / z, (.09, .10, .12), k2, pose="stand", turn=.1, seed=4, rim=(INK, .3), gaze=.10); ball(c, X, Y, cut / r * 66, k2)
    if k2 > 0: u = np.linspace(0, 1, 40); q = [(X + 40 + 330 * (1 - v) ** 1.0 * 1, Y - 34 - 300 * (1 - v) ** 1.6) for v in u]; pa = smooth_path(q); draw_on(c, pa, k2, EMBER, .75, 3, dash=(3, 11)); text(c, "?", X + 392, Y - 340, 50, 300, EMBER, k2)
    text(c, "a circle", 520, 930, 34, 300, INK, .9 * S(t, rc + .2, rc + 1)); text(c, "a sphere", 1420, 930, 34, 300, INK, .9 * S(t, sl, sl + .7)); line(c, 960, 330, 960, 790, INK, .18 * k, 1.5)
@scene(T.s("c6") - .5, T.s("c7") + .1, .8, .8)
def fingertips(c, t):
    a, b = T.s("c6") - .5, T.s("c7") + .1; kt = T.w("c6", "sphere") - .5; fv = T.w("c6", "Five") - .5; ft = T.w("c6", "Fingertips") - .2; sw = T.w("c6", "swell") - .3; bg = T.w("c6", "bigger") + .2; sh = T.w("c6", "shrink") - .3; no = T.w("c6", "nothing") + .3; z = lerp(1.0, 1.12, smooth(seg(t, a, b))); K = [(a, -.3), (kt, -.17), (kt + 1.4, -.02), (fv, .02), (ft, .50), (sw, .62), (bg, 2.05), (sh, 2.15), (no, -.20), (b, -.3)]; w0 = -.3
    for (ta, va), (tb, vb) in zip(K, K[1:]):
        if ta <= t <= tb: w0 = lerp(va, vb, smooth(seg(t, ta, tb)))
    with xf(c, W / 2, 430, z, 0, px=W / 2, py=430): kitchen(c, t); c.drawRect(skia.Rect.MakeLTRB(-200, -200, W + 200, H + 200), P((.03, .04, .06), .30)); person(c, 470, 1190, 900, (.055, .06, .07), pose="stand", turn=.95, seed=6, gaze=.04, rim=((.9, .95, 1), .30)); slice4(c, 1050, 400, 760, w0 + .02 * math.sin(t * 1.3), 1, turn=.30 * math.sin(t * .35), tilt=.18) if w0 > -.19 else None
# ---------------------------------------------------------------- without opening anything
def _coin(c, cam, p, r, spin, col, a=1.):
    n = np.linspace(0, 2 * math.pi, 40, endpoint=False); ca, sa = math.cos(spin), math.sin(spin)
    for d, cl in ((.07, mix(col, (0, 0, 0), .5)), (0, col)): X, Y, _ = cam([(p[0] + r * math.cos(q) * ca - d * sa, p[1] + r * math.sin(q), p[2] + r * math.cos(q) * sa + d * ca) for q in n]); pa = poly(list(zip(X.tolist(), Y.tolist())), True); c.drawPath(pa, P(cl, a))
    path3(c, cam, [(p[0] + r * .74 * math.cos(q) * ca, p[1] + r * .74 * math.sin(q), p[2] + r * .74 * math.cos(q) * sa) for q in n], mix(col, (0, 0, 0), .4), a, 2.4, True)
def _out(t, t0, d): """moving out through the fourth direction: position 0..1, and how far off our space""" ; u = seg(t, t0, t0 + d); return smoother(clamp(u * 1.5 - .25)), math.sin(math.pi * u) ** .6
@scene(T.s("c7") - .5, T.s("c8") + .1, .8, .8)
def takeout(c, t):
    a, b = T.s("c7") - .5, T.s("c8") + .1; co = T.w("c7", "coin") - .2; ap = T.w("c7", "appendix") - 1.6; nv = T.w("c7", "never") - .6; backdrop(c, .95); sh = smoother(seg(t, ap - .5, ap + .7))
    if sh < 1:
        cam = Cam(20, -28 + 7 * (t - a), 12, (0, 1, 0), cx=W / 2 - 1500 * sh, cy=560, f=1700); k = S(t, a, a + .9); mv, w = _out(t, co, 2.6); p = (lerp(-1.2, 2.5, mv), lerp(.62, .95, mv) + .5 * w, 0); box3(c, cam, (-2.4, 0, -1.2), (0, 1.9, 1.2), INK, .9 * k, 3, .055); [path3(c, cam, q, INK, .5 * k, 2) for q in ([(-2.4, 1.9, 0), (0, 1.9, 0)], [(-1.35, 1.9, -1.2), (-1.35, 1.9, 1.2)], [(-1.05, 1.9, -1.2), (-1.05, 1.9, 1.2)])]; X, Y, _ = cam.pt(*p); glow(c, X, Y, 190, EMBER, .7 * w * k); _coin(c, cam, p, .46 * (1 + .22 * w), t * 1.6, mix(GOLD, EMBER, w), k * (1 - .45 * w))
    if sh > 0:
        x, h, gy = W / 2 + 1300 * (1 - sh), 1500, 1500; z = 1 + .10 * seg(t, ap, b)
        with xf(c, x, 600, z, 0, px=x, py=600):
            human(c, x, gy, h, (.10, .13, .16), 1, shader=lgrad((0, -.85), (0, -.35), [(.16, .21, .25), (.06, .075, .09)])); human(c, x, gy, h, COLD, .75, w=3); Jn = body_joints(); by = gy - h * .565; heart(c, x + 34, gy - h * .745, 30, t, .65)
            g = [(x - 74, by + 40), (x - 84, by - 30), (x - 70, by - 76), (x - 20, by - 88), (x + 40, by - 84), (x + 78, by - 60), (x + 80, by + 10), (x + 60, by + 58), (x + 14, by + 74)]; c.drawPath(smooth_path(g), P((.50, .40, .38), .75, 24)); c.drawPath(smooth_path([(x - 44, by - 40), (x + 40, by - 34), (x + 30, by - 4), (x - 40, by - 8), (x - 34, by + 24), (x + 36, by + 22)]), P((.42, .34, .33), .6, 17)); mv, w = _out(t, ap + .7, 2.8); X, Y = lerp(x - 66, x - 470, mv), lerp(by + 62, by - 60, mv) - 60 * w; s = (1 + 1.5 * mv) * (1 + .15 * w); glow(c, X, Y + 14, 130 * s, EMBER if w > .1 else (1, .3, .2), (.30 + .5 * w)); c.drawPath(smooth_path([(X, Y), (X - 7 * s, Y + 12 * s), (X - 3 * s, Y + 26 * s), (X + 6 * s, Y + 34 * s)]), P(mix((.95, .36, .28), EMBER, w), 1 - .4 * w, 11 * s))
# ---------------------------------------------------------------- mirror image
_SG = (("EXIT", (.12, .42, .30), 1500, 270, 1.0), ("PHARMACY", (.55, .16, .14), 1500, 500, .72), ("OPEN", (.16, .28, .44), 1500, 720, .95))
@scene(T.s("c8") - .5, T.s("c9") + .1, .8, .8)
def mirrored(c, t):
    a, b = T.s("c8") - .5, T.s("c9") + .1; pk = T.w("c8", "picked") - .2; tv = T.w("c8", "turned") - .2; bk = T.w("c8", "back") - .1; hr = T.w("c8", "heart") - .3; rt = T.w("c8", "right"); sg = T.w("c8", "sign") - .5; bw = T.w("c8", "backwards") - .3; backdrop(c, 1.0); lift = smoother(seg(t, pk, pk + 1)) * (1 - smoother(seg(t, bk - .3, bk + .7))); th = math.pi * smoother(seg(t, tv, bk + .1)); w = math.sin(th); sx = math.cos(th); mv = smoother(seg(t, sg - .4, sg + .7)); x = lerp(960, 620, mv); gy, h = 1000, 800
    c.drawOval(skia.Rect.MakeLTRB(x - 260, gy - 24, x + 260, gy + 36), P((0, 0, 0), .5 * (1 - .5 * lift), blur=16)); glow(c, x, gy - h * .5 - 130 * lift, 620, EMBER, .28 * w)
    if abs(sx) > .012:
        with xf(c, x, gy - 130 * lift, sx * (1 + .10 * w), 0, sy=1 + .10 * w): person(c, 0, 0, h, mix((.10, .11, .125), EMBER, .35 * w), 1 - .35 * w, pose="front", turn=-math.pi / 2, seed=2, rim=(mix((.7, .82, 1), EMBER, w), .45 + .4 * w)); c.drawRoundRect(skia.Rect.MakeXYWH(-112, -h * .462, 22, 10), 3, 3, P((.75, .78, .8))); heart(c, 21, -h * .745, 19, t, .95)
    q = pulse(t, hr, sg, .4, .5)
    if q > 0: hx = x - 21 if t > tv + .5 else x + 21; line(c, hx - 34, gy - h * .745, hx - 210, gy - h * .745 - 40, INK, .8 * q, 1.6, S(t, hr, hr + .6)); text(c, "on the right", hx - 222, gy - h * .745 - 32, 30, 300, INK, q, "r")
    for i, (s_, col, X, Y, z) in enumerate(_SG):
        k = S(t, sg + .16 * i, sg + .16 * i + .5); f = math.cos(math.pi * smoother(seg(t, bw - .5 + .15 * i, bw + .4 + .15 * i)))
        if k > 0 and abs(f) > .01:
            wd = tw(s_, 88, 500, .06) + 90
            with xf(c, X - 160, Y, f * z, 0, sy=z): c.drawRoundRect(skia.Rect.MakeXYWH(-wd / 2, -78, wd, 156), 14, 14, P(col, k)); c.drawRoundRect(skia.Rect.MakeXYWH(-wd / 2 + 9, -69, wd - 18, 138), 9, 9, P(INK, .8 * k, 3)); text(c, s_, 0, 32, 88, 500, INK, k, track=.06)
# ---------------------------------------------------------------- nothing fits
def _mol(c, x, y, s, rot, mir=1, a=1., dim=1.):
    """a carbon with four different neighbours, drawn flat: three arms and one towards us"""
    A = [(-90, EMBER, 1.0), (30, COLD, .84), (150, GOLD, .70)]
    for an, col, r in A: q = math.radians(an if mir > 0 else 180 - an) + rot; X, Y = x + s * math.cos(q), y + s * math.sin(q); c.drawLine(x, y, X, Y, P(INK, .8 * a, s * .10))
    for an, col, r in A: q = math.radians(an if mir > 0 else 180 - an) + rot; X, Y = x + s * math.cos(q), y + s * math.sin(q); c.drawCircle(X, Y, s * .30 * r, P(shader=rgrad((X - s * .1, Y - s * .1), s * .42, [mix(col, (1, 1, 1), .35), mix(col, (0, 0, 0), .45)]), a=a))
    c.drawCircle(x, y, s * .22, P(shader=rgrad((x - s * .07, y - s * .07), s * .3, [(.62, .64, .68), (.16, .17, .19)]), a=a))
def _lock(c, x, y, s, mir=1, a=1., rot=0.):
    c.drawCircle(x, y, s * 1.55, P((.10, .12, .145), a)); c.drawCircle(x, y, s * 1.55, P(INK, .5 * a, 2)); 
    for an, col, r in [(-90, EMBER, 1.0), (30, COLD, .84), (150, GOLD, .70)]: q = math.radians(an if mir > 0 else 180 - an) + rot; X, Y = x + s * math.cos(q), y + s * math.sin(q); c.drawLine(x, y, X, Y, P((.03, .035, .042), a, s * .24)); circle(c, X, Y, s * .36 * r, (.03, .035, .042), a); circle(c, X, Y, s * .36 * r, col, .8 * a, 2.4)
    circle(c, x, y, s * .28, (.03, .035, .042), a)
_GR = [(260 + 200 * i, 250 + 195 * j) for j in range(4) for i in range(8)]
@scene(T.s("c9") - .5, T.e("c9") + 1.8, .8, 1.2)
def nothingfits(c, t):
    a, b = T.s("c9") - .5, T.e("c9") + 1.8; ml = T.w("c9", "molecules") - .4; lh = T.w("c9", "left-handed") - .3; so = T.w("c9", "so") - .4; nw = T.w("c9", "Now") - .3; nt = T.w("c9", "nothing") - 1.0; backdrop(c, .9); k = S(t, ml - .8, ml + .2); fl = smoother(seg(t, nw - .3, nw + .5)); g = smoother(seg(t, nt, nt + 1.0))
    if k < 1: u = 1 - k; q = S(t, a + .2, a + .9) * u; circle(c, 960, 560, 230, (.80, .79, .75), q); circle(c, 960, 560, 165, (.70, .69, .66), q, 3); [circle(c, 960 + 92 * math.cos(i * .95) * (i % 3 + 1) / 3, 560 + 92 * math.sin(i * .95) * (i % 3 + 1) / 3, 30 - 3 * (i % 4), ((.72, .30, .16), (.44, .52, .26), (.90, .72, .40), (.60, .22, .14))[i % 4], q) for i in range(12)]; [c.drawLine(x, 400, x, 720, P((.62, .64, .66), q, 11)) for x in (650, 1270)]; [c.drawLine(650 + d, 385, 650 + d, 460, P((.62, .64, .66), q, 5)) for d in (-15, -5, 5, 15)]
    if k > 0 and g < 1:
        q = k * (1 - g); X = 960; lk = S(t, so - .2, so + .7); hl = 1 - S(t, so - .3, so + .5)
        for s_, x, mir in (("left-handed", 610, 1), ("right-handed", 1310, -1)):
            if hl > 0: _mol(c, x, 500, 150, .10 * math.sin(t * 1.1) * mir, mir, q * hl); text(c, s_, x, 790, 36, 300, INK, q * hl * S(t, lh + (mir < 0) * .9, lh + .6 + (mir < 0) * .9))
        if hl > 0: line(c, 960, 260, 960, 760, INK, .4 * q * hl, 2, dash=(4, 10))
        if lk > 0:
            f = math.cos(math.pi * fl); mir = 1 if f > 0 else -1; dn = smoother(seg(t, so + .3, so + 1.3)) * (1 - S(t, nw - .2, nw + .1)); u = max(0, t - nw - .3); tr = abs(math.sin(u * 2.1)) * .30 * (u > 0); y = lerp(560 - 330, 560, max(dn, tr)); r = u * 1.5 * (u > 0); glow(c, X, 560, 420, GOLD, .5 * dn * (dn > .97)); glow(c, X, 560, 420, RED, .4 * (tr > .22))
            with xf(c, X, 560, f if abs(f) > .02 else .02, 0, sy=1): _lock(c, 0, 0, 150, 1, q * lk)
            text(c, "you", X, 880, 36, 300, INK, q * lk); text(c, "food", X + 280, 300, 36, 300, INK, q * lk * (1 - .5 * dn)); _mol(c, X, y, 150, r, 1, q * lk)
    if g > 0:
        for i, (x, y) in enumerate(_GR): q = S(t, nt + .3 + .03 * i, nt + .9 + .03 * i) * (1 - .75 * S(t, b - 2.4 + .02 * i, b - 1.2 + .02 * i)); _lock(c, x, y, 46, -1, q * .8); _mol(c, x, y - 16 - 5 * abs(math.sin(t * 2 + i)), 46, t * (1.1 + .5 * h1(i)) * (1 if i % 2 else -1), 1, q)
