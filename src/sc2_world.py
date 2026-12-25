"""What else is out there: Uruk, a receipt, Egypt, a ditch, and mammoths."""
from world import *
from scenes import scene
from timeline import T
import geo

# =============================================================== chapter cards
def card(c, t, t0, t1, title, lit, sub=None):
    """A ring of 168 ticks: one for every hour of a week."""
    backdrop(c, .9); cx, cy, R = W / 2, H / 2, 268; k = seg(t, t0 + .1, t0 + 1.5); out = S(t, t1 - .8, t1)
    fill = lerp(0, lit, outc(seg(t, t0 + .7, t0 + 1.0 + (.5 if lit == 1 else 1.4 if lit < 100 else 2.4))))
    for i in range(168):
        day = i // 24; a = math.radians(-90 + (i + .5) / 168 * 360 + (day - 3) * 0); kk = outc(seg(k * 168 - i * .55, 0, 40)); on = clamp(fill - i)
        L = lerp(13, 24, on) * kk + (6 if i % 24 == 0 else 0) * kk; x, y = math.cos(a), math.sin(a)
        c.drawLine(cx + x * R, cy + y * R, cx + x * (R + L), cy + y * (R + L), P(mix(INK, EMBER, on), lerp(.26, 1, on) * kk * (1 - out), lerp(1.5, 3.0, on)))
    if lit < 100:
        a = math.radians(-90 + fill / 168 * 180); glow(c, cx + math.cos(a) * (R + 12), cy + math.sin(a) * (R + 12), 60 + lit * 3, EMBER, .42 * S(t, t0 + .9, t0 + 1.8) * (1 - out))
    words = title.split(" "); reveal(c, " ".join(words[:-1]), cx, cy - 34, t, t0 + .7, t1 - .1, 28, 400, INK, .75, track=.34, stag=.03); reveal(c, words[-1], cx, cy + 46, t, t0 + .95, t1 - .1, 74, 300, INK, 1, track=.26, stag=.06, dur=1.4)
    if sub: reveal(c, sub, cx, cy + 104, t, t0 + 2.3, t1 - .1, 24, 300, EMBER, .95, track=.06, stag=.03)

# ================================================================= map of four
_PLACES = [("Uruk", 45.6, 31.3, 26, 0), ("Egypt", 31.2, 29.8, -20, 1), ("Britain", -1.8, 51.2, -20, 1), ("Wrangel Island", 179.0, 71.2, -20, 1)]
@scene(T.s("w1") - .4, T.s("w2") + .1, .7, .5)
def elsewhere(c, t):
    a, b = T.s("w1") - .4, T.s("w2") + .1; k = seg(t, a, b); backdrop(c, .8)
    x0, y0 = map(float, geo.flat(np.array([9.7]), np.array([48.2])).T[0] if False else [v[0] for v in geo.flat(np.array([9.7]), np.array([48.2]))]); z = lerp(1.18, 1.0, outc(k))
    with xf(c, W / 2, 540, z, 0, px=W / 2 + 60 * (1 - k), py=540):
        geo.map_dots(c, INK, {}, dim=1.0, a=1.15); u = (t * .8) % 1
        for i, (n, lo, la, dy, r) in enumerate(_PLACES):
            q = a + .5 + i * .28; X, Y = [float(v[0]) for v in geo.flat(np.array([lo]), np.array([la]))]
            p = skia.Path(); p.moveTo(x0, y0); p.quadTo((x0 + X) / 2, min(y0, Y) - abs(X - x0) * .20 - 20, X, Y); draw_on(c, p, IO(t, q, q + 1.0), INK, .5, 1.4)
            circle(c, X, Y, 7 * E(t, q + .7, .6), INK, .95, 1.8); label(c, n, X + (18 if r == 0 else -14 if n != "Britain" else -16), Y + (30 if r == 0 else -16), t, q + .7, b, 14, INK, .85, "l" if r == 0 else "r")
        glow(c, x0, y0, 60, EMBER, .5); circle(c, x0, y0, 5, EMBER); circle(c, x0, y0, 5 + 34 * u, EMBER, (1 - u) * .7, 1.5)

# ======================================================================== Uruk
def _city():
    r = np.random.default_rng(8); B = []; A, Bb = 13.5, 10.0
    def inside(x, y, m=1.0): return (x / (A * m)) ** 2 + (y / (Bb * m)) ** 2 < 1
    for gx in np.arange(-13, 13.1, 1.12):
        for gy in np.arange(-10, 10.1, 1.12):
            x, y = gx + r.normal(0, .10), gy + r.normal(0, .10)
            if not inside(x, y, .90): continue
            if (abs(x + 3.4) < 3.0 and abs(y + 1.2) < 2.5) or (abs(x - 3.7) < 2.4 and abs(y - 1.0) < 2.0): continue
            if abs(x - .28 * y) < .38 or abs(y - 3.6 + .1 * x) < .34 or abs(y + 5.0) < .30: continue
            if r.random() < .07: continue
            w, d, h = r.uniform(.84, 1.10), r.uniform(.84, 1.10), r.choice([.34, .42, .52, .78], p=[.4, .3, .2, .1]) * r.uniform(.9, 1.15)
            B.append((x, y, w, d, 0, h, r.uniform(-.05, .05)))
            if r.random() < .22: B.append((x + r.uniform(-.12, .12), y + r.uniform(-.12, .12), w * .45, d * .45, h, h + .26, r.uniform(-.05, .05)))
    # temple terraces
    for s_, h0, h1 in ((5.2, 0, .55), (4.4, .55, 1.05), (3.5, 1.05, 1.5)): B.append((-3.4, -1.2, s_, s_ * .82, h0, h1, .10))
    B.append((-3.4, -1.2, 2.2, 1.25, 1.5, 2.25, .34)); B.append((3.7, 1.0, 4.0, 3.2, 0, .5, .08)); B.append((3.2, .7, 2.3, 1.2, .5, 1.2, .24)); B.append((4.9, 1.7, 1.0, 1.4, .5, 1.05, .18))
    n = 74                                                # the wall
    for i in range(n):
        a = i / n * 2 * np.pi; B.append((A * math.cos(a), Bb * math.sin(a), .98 if i % 3 else 1.2, .98 if i % 3 else 1.2, 0, .72 if i % 3 else 1.05, .02))
    return np.array(B)
CITY = _city()
_lr = np.random.default_rng(14); LIGHTS = [(CITY[i][0] + _lr.uniform(-.7, .7), CITY[i][1] + _lr.uniform(-.7, .7), .1, _lr.uniform(0, 6.28), _lr.random()) for i in _lr.choice(len(CITY) - 78, 170)]
class Cam:
    def __init__(s, yaw, pitch, dist, f=1500, cx=W / 2, cy=H / 2, tx=0, ty=0):
        s.cy_, s.sy = math.cos(yaw), math.sin(yaw); s.cp, s.sp = math.cos(pitch), math.sin(pitch); s.d, s.f, s.cx, s.cy, s.tx, s.ty = dist, f, cx, cy, tx, ty
    def __call__(s, x, y, z=0):
        x, y = x - s.tx, y - s.ty; X = x * s.cy_ - y * s.sy; Y = x * s.sy + y * s.cy_
        depth = s.d - Y * s.cp - z * s.sp if False else s.d + Y * s.cp - z * s.sp
        return s.cx + X / depth * s.f, s.cy - (Y * s.sp + z * s.cp) / depth * s.f, depth
def box(c, cam, b, base, light=1.0, fog=0, fogc=BG):
    x, y, w, d, z0, z1, tone = b; hx, hy = w / 2, d / 2; C_ = [(x - hx, y - hy), (x + hx, y - hy), (x + hx, y + hy), (x - hx, y + hy)]
    tp = [cam(*q, z1) for q in C_]; bt = [cam(*q, z0) for q in C_]; col = tuple(clamp(v + tone * (1.2 if i == 0 else 1)) for i, v in enumerate(base))
    for i in range(4):
        j = (i + 1) % 4; ax, ay, bx, by = tp[i][0], tp[i][1], tp[j][0], tp[j][1]
        if ax - bx > -.01: continue                        # back faces
        sh = {0: .52, 1: .30, 2: .30, 3: .74}[i] * light
        c.drawPath(poly([tp[i][:2], tp[j][:2], bt[j][:2], bt[i][:2]], True), P(mix(tuple(v * sh for v in col), fogc, fog)))
    c.drawPath(poly([q[:2] for q in tp], True), P(mix(tuple(v * light for v in col), fogc, fog)))

@scene(T.s("w2") - .4, T.s("w3") + .2, .6, .6)
def uruk(c, t):
    a, b = T.s("w2") - .4, T.s("w3") + .2; k = seg(t, a, b); e = outc(k)
    c.drawPaint(P(shader=lgrad((0, 0), (0, H), [(.050, .058, .085), (.105, .085, .085), (.060, .052, .055)], [0, .35, 1])))
    cam = Cam(lerp(.55, .18, e), lerp(.52, .70, e), lerp(17, 31, e), 1420, W / 2 + 40, H / 2 + lerp(60, 30, e), lerp(-2.2, 0, e), lerp(-1.0, 0, e))
    g = [cam(q[0], q[1]) for q in ((-60, -40), (60, -40), (60, 45), (-60, 45))]
    if min(q[2] for q in g) > 3: c.drawPath(poly([q[:2] for q in g], True), P((.155, .118, .098)))     # points behind the camera would turn the shape inside out
    r = np.random.default_rng(5)
    for i in range(130):                                   # fields along the canals
        fx, fy = r.uniform(-34, 34), r.uniform(-24, 26); fw, fd = r.uniform(1.4, 3.6), r.uniform(.8, 2.0)
        if (fx / 16.5) ** 2 + (fy / 12.8) ** 2 < 1 or abs(fx + 19 + 2.2 * math.sin(fy * .22)) < 3.2: continue
        fq = [cam(fx + sx * fw / 2, fy + sy * fd / 2) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; fc = mix((.215, .19, .115), (.15, .195, .125), r.random())
        if min(q[2] for q in fq) > 5: c.drawPath(poly([q[:2] for q in fq], True), P(fc, .95))
    L, R_ = [], []
    for yy in np.linspace(-34, 40, 34): 
        x = -19 - 2.2 * math.sin(yy * .22); p0, p1 = cam(x - 1.7, yy), cam(x + 1.7, yy)
        if min(p0[2], p1[2]) > 5: L.append(p0[:2]); R_.append(p1[:2])
    c.drawPath(smooth_path(L + R_[::-1], True), P(shader=lgrad((0, 200), (0, 1000), [(.62, .42, .32), (.20, .25, .32)])))
    order = np.argsort([-cam(q[0], q[1], q[4])[2] for q in CITY]); d0 = cam(0, 0)[2]
    for i in order:
        q = CITY[i]; dz = cam(q[0], q[1])[2]; box(c, cam, q, (.62, .49, .38), .92, fog=clamp((dz - d0) * .020 + .10, 0, .55), fogc=(.13, .10, .105))
    pop = S(t, T.w("w2", "forty") - .3, T.w("w2", "forty") + 2.4)
    for (x, y, z, ph, o) in LIGHTS:
        q = S(pop, o * .8, o * .8 + .2)
        if q > 0:
            X, Y, D = cam(x, y, z + .35); fl = .75 + .25 * math.sin(t * 5 + ph); glow(c, X, Y, 620 / D * 1.25, EMBER, .55 * q * fl); circle(c, X, Y, 46 / D, GOLD, q)
    X, Y, D = cam(-3.4, -1.2, 2.3); u = min(1, pop + .3); glow(c, X, Y, 5200 / D, GOLD, .20 * u)
    c.drawRect(skia.Rect.MakeLTRB(0, 0, W, 420), P(shader=lgrad((0, 0), (0, 420), [((.045, .05, .075), .9), ((.05, .05, .07), 0)])))
    reveal(c, "Uruk", 150, 200, t, T.w("w2", "Uruk") - .1, b - .3, 96, 200, INK, 1, "l", track=.10, stag=.07, dur=1.3); label(c, "southern Iraq", 156, 246, t, T.w("w2", "Uruk") + .5, b - .3, 18, align="l")
    n = 40000 * outc(seg(t, T.w("w2", "forty") - .1, T.w("w2", "forty") + 1.9))
    if n: text(c, f"{n:,.0f}", W - 150, 200, 64, 200, GOLD, S(t, T.w("w2", "forty") - .1, T.w("w2", "forty") + .5) * (1 - S(t, b - .9, b - .3)), "r", .04); label(c, "people", W - 152, 246, t, T.w("w2", "forty") + .4, b - .3, 18, align="r")

# =================================================================== a receipt
def _press(c, path, k, w=None):
    """An impression in clay: dark body, lit lower-right lip."""
    if k <= 0: return
    c.save(); c.translate(1.8, 2.2); c.drawPath(path, P((.93, .76, .58), .55 * k, w or 0)); c.restore(); c.drawPath(path, P((.27, .165, .105), .95 * k, w or 0))
def sg_barley(x, y, s):
    p = skia.Path(); p.moveTo(x, y + 46 * s); p.lineTo(x, y - 46 * s)
    for i in range(5): yy = y - 40 * s + i * 13 * s; p.moveTo(x, yy + 12 * s); p.lineTo(x - 16 * s, yy); p.moveTo(x, yy + 12 * s); p.lineTo(x + 16 * s, yy)
    return p
def sg_jar(x, y, s):
    p = skia.Path(); p.moveTo(x - 12 * s, y - 38 * s); p.lineTo(x + 12 * s, y - 38 * s); p.moveTo(x - 9 * s, y - 38 * s); p.lineTo(x - 9 * s, y - 24 * s); p.lineTo(x - 26 * s, y - 4 * s); p.lineTo(x, y + 42 * s); p.lineTo(x + 26 * s, y - 4 * s); p.lineTo(x + 9 * s, y - 24 * s); p.lineTo(x + 9 * s, y - 38 * s)
    p.moveTo(x - 18 * s, y + 6 * s); p.lineTo(x + 18 * s, y + 6 * s); return p
def sg_star(x, y, s):
    p = skia.Path()
    for i in range(4): a = i * math.pi / 4; p.moveTo(x - 26 * s * math.cos(a), y - 26 * s * math.sin(a)); p.lineTo(x + 26 * s * math.cos(a), y + 26 * s * math.sin(a))
    return p
def sg_box(x, y, s):
    p = skia.Path(); p.addRect(skia.Rect.MakeLTRB(x - 30 * s, y - 22 * s, x + 30 * s, y + 22 * s)); p.moveTo(x - 30 * s, y); p.lineTo(x + 30 * s, y); p.moveTo(x - 10 * s, y - 22 * s); p.lineTo(x - 10 * s, y + 22 * s); return p
@scene(T.s("w3") - .3, T.s("w4") + .1, .6, .6)
def tablet(c, t):
    a, b = T.s("w3") - .3, T.s("w4") + .1; k = seg(t, a, b); backdrop(c, 1.1, .36, .5, (.12, .085, .065)); mv = IO(t, T.w("w3", "this") - .9, T.w("w3", "this") + .6)
    x0, y0 = lerp(W / 2, 640, mv), H / 2 + 6; sc = lerp(1.16, 1.0, outc(k)); w, h = 640, 470
    t0 = T.w("w3", "pressing") - .2; items = []
    for i in range(5): p = skia.Path(); p.addCircle(-232 + i * 54, -150, 19); items.append((p, None))
    for i in range(3): p = skia.Path(); p.addOval(skia.Rect.MakeXYWH(74 + i * 46, -172, 24, 46)); items.append((p, None))
    items += [(sg_barley(-215, -22, 1.05), 5), (sg_jar(-110, -22, 1.05), 5)]
    for i in range(6): p = skia.Path(); p.addOval(skia.Rect.MakeXYWH(18 + (i % 3) * 44, -58 + (i // 3) * 46, 20, 36)); items.append((p, None))
    items += [(sg_star(222, -22, 1.0), 5), (sg_box(-200, 142, 1.05), 5), (sg_barley(-80, 142, .82), 5)]
    p = skia.Path(); p.addCircle(24, 142, 30); items.append((p, None)); items.append((sg_star(128, 142, .82), 5)); p = skia.Path(); p.addOval(skia.Rect.MakeXYWH(198, 112, 30, 60)); items.append((p, None))
    with xf(c, x0, y0, sc, lerp(-5, -3, k)):
        body = smooth_path([(-w * .47, -h * .44), (-w * .2, -h * .505), (w * .2, -h * .50), (w * .475, -h * .43), (w * .505, 0), (w * .47, h * .44), (w * .15, h * .51), (-w * .22, h * .50), (-w * .48, h * .43), (-w * .51, 0)], True)
        c.save(); c.translate(16, 24); c.drawPath(body, P((0, 0, 0), .55, blur=26)); c.restore()
        c.drawPath(body, P(shader=rgrad((-w * .30, -h * .42), w * 1.05, [(.80, .61, .45), (.62, .44, .31), (.34, .225, .155)], [0, .5, 1])))
        c.save(); c.clipPath(body, True); r = np.random.default_rng(3)
        for i in range(240): c.drawCircle(r.uniform(-w / 2, w / 2), r.uniform(-h / 2, h / 2), r.uniform(.6, 2.6), P((.25, .15, .1) if i % 2 else (.95, .78, .6), r.uniform(.05, .20)))
        g = S(t, a + .2, a + 1.4)
        for q in ((-320, -88, 320, -88), (-320, 72, 320, 72), (-22, -88, -22, 72)): p = poly([(q[0], q[1]), (q[2], q[3])]); _press(c, p, g, 4)
        c.restore()
        for i, (p, wd) in enumerate(items):
            q = t0 + i * (T.w("w3", "beer") + .3 - t0) / len(items); u = seg(t, q, q + .16)
            if u > 0: _press(c, p, u, wd)
            if 0 < t - q < .5: bb = p.getBounds(); circle(c, bb.centerX(), bb.centerY(), 30 + 46 * outc((t - q) / .5), (1, .9, .75), .35 * (1 - (t - q) / .5), 1.6)
    # the same thing, as you would recognise it
    rx, ry = 1200, 330; q = T.w("w3", "so") - .1
    label(c, "Uruk, c. 3100 BC", rx, ry - 54, t, T.w("w3", "this") + .2, b, 18, align="l")
    rows = [("barley", "29,086 measures"), ("period", "37 months"), ("signed", "Kushim")]
    for i, (l, v) in enumerate(rows):
        s = q + i * .42; yy = ry + 40 + i * 66; reveal(c, l, rx, yy, t, s, b, 34, 300, INK, .72, "l"); reveal(c, v, rx + 510, yy, t, s + .2, b, 34, 400, INK, 1, "r")
        x1 = rx + tw(l, 34) + 22; x2 = rx + 510 - tw(v, 34, 400) - 20; line(c, x1, yy - 8, x2, yy - 8, INK, .32, 2, outc(seg(t, s + .1, s + .7)), (1, 8))
    s = T.w("w3", "receipts") - .1; line(c, rx, ry + 214, rx + 510, ry + 214, INK, .5, 1.5, outc(seg(t, s - .5, s + .3))); reveal(c, "possibly the oldest name ever written down", rx, ry + 262, t, s + .4, b, 25, 300, EMBER, .95, "l", stag=.014)

# ======================================================================= Egypt
@scene(T.s("w4") - .3, T.s("w5") + .1, .6, .6)
def egypt(c, t):
    a, b = T.s("w4") - .3, T.s("w5") + .1; k = seg(t, a, b); hor = 700
    c.drawPaint(P(shader=lgrad((0, 0), (0, hor), [(.205, .115, .115), (.62, .30, .19), (.96, .62, .34)], [0, .55, 1])))
    sx, sy = W / 2, lerp(500, 540, k); c.drawCircle(sx, sy, 900, P(shader=rgrad((sx, sy), 900, [((1, .72, .42), .42), ((1, .66, .38), .16), ((1, .7, .4), 0)], [.25, .5, 1]))); circle(c, sx, sy, 232, (.935, .70, .40))
    # two crowns become one
    cr = T.w("w4", "kings") - .3; un = T.w("w4", "united"); ca = pulse(t, cr, T.w("w4", "Pyramid") - .4, .6, .6)
    if ca > 0:
        d = lerp(150, 0, IO(t, un - .7, un + .5)); cc = (.36, .13, .09)
        with layer(c, ca):
            white = smooth_path([(-52, 60), (-58, 0), (-46, -60), (-26, -110), (-16, -140), (0, -154), (16, -140), (24, -110), (42, -60), (52, 0), (50, 60)]); white.lineTo(-52, 60)
            with xf(c, sx - d, sy - 6, .95): c.drawPath(white, P((1, .965, .90) if d > 2 else (1, .965, .90)))
            red = skia.Path(); red.moveTo(-70, 78); red.lineTo(-62, 10); red.lineTo(46, 10); red.lineTo(58, -118); red.lineTo(84, -122); red.lineTo(74, 78); red.close()
            with xf(c, sx + d, sy + 26, .95):
                c.drawPath(red, P((.66, .16, .10))); q = smooth_path([(40, 6), (6, -30), (-26, -62), (-46, -58), (-46, -40), (-34, -38)]); draw_on(c, q, 1, (.66, .16, .10), 1, 6)
    # not yet
    py = T.w("w4", "Pyramid") - .4; pk = IO(t, py, py + 1.6); pa = 1 - S(t, b - 1.3, b - .4)
    if pk > 0:
        bx, bw, ht = W / 2 + 20, 520, 330; pp = poly([(bx - bw, hor + 4), (bx - 40, hor - ht), (bx + bw, hor + 4)]); draw_on(c, pp, pk, (1, .95, .85), .95 * pa, 2.6, dash=(14, 11))
        draw_on(c, poly([(bx - 40, hor - ht), (bx + 150, hor + 4)]), S(pk, .4, 1), (1, .95, .85), .55 * pa, 2, dash=(8, 10))
        label(c, "c. 2560 BC", bx - 40, hor - ht - 34, t, py + 1.0, b - .4, 20, (1, .95, .85), .95)
    r1 = noise1(4, 1920, [(2, 20), (5, 8)]); c.drawPath(poly([(0, H)] + [(x, hor + r1[x]) for x in range(0, 1920, 12)] + [(W, hor), (W, H)], True), P(shader=lgrad((0, hor), (0, hor + 120), [(.52, .24, .155), (.40, .175, .125)])))
    # the river
    c.drawRect(skia.Rect.MakeLTRB(0, 772, W, 930), P(shader=lgrad((0, 772), (0, 930), [(.93, .58, .33), (.55, .27, .20)])))
    r = np.random.default_rng(6)
    for i in range(120):
        q = r.random(); yy = 776 + 150 * q; x = W / 2 + r.normal(0, 200 + 120 * q) + 10 * math.sin(t + i); al = .75 * max(0, math.sin(t * r.uniform(.8, 1.7) + i)); c.drawLine(x - 14 - 40 * q, yy, x + 14 + 40 * q, yy, P((1, .88, .62), al, 2 + 1.5 * q))
    dk = (.135, .062, .055); bx = lerp(520, 660, k); q = smooth_path([(bx - 120, 826), (bx - 88, 858), (bx, 866), (bx + 88, 858), (bx + 120, 822), (bx + 92, 846), (bx, 852), (bx - 92, 846)], True); c.drawPath(q, P(dk)); person(c, bx - 58, 858, 74, dk, top=None, who="man", turn=0); person(c, bx + 40, 858, 66, dk, pose="sit", top=None, who="woman"); line(c, bx - 46, 800, bx - 78, 900, dk, 1, 3)
    r2 = noise1(9, 1920, [(1, 26), (4, 9)]); c.drawPath(poly([(0, H + 10)] + [(x, 936 + r2[x]) for x in range(0, 1920, 12)] + [(W, 936), (W, H + 10)], True), P(dk))
    for i, (x, h) in enumerate(((180, 330), (258, 250), (1650, 290), (1740, 380), (1816, 240))):
        y = 948 + r2[x]; bend = 14 * (1 if i % 2 else -1); st = smooth_path([(x, y), (x + bend, y - h * .5), (x + bend * .6, y - h)]); c.drawPath(st, P(dk, 1, 10))
        for j in range(11):
            an = math.radians(-180 + j * 18) + .05 * math.sin(t * .9 + i + j); L = h * .34 + 20; tx, ty = x + bend * .6, y - h; ex, ey = tx + math.cos(an) * L, ty + math.sin(an) * L * .55 + L * .30
            f = skia.Path(); f.moveTo(tx, ty); f.quadTo((tx + ex) / 2, (ty + ey) / 2 - L * .32, ex, ey); f.quadTo((tx + ex) / 2, (ty + ey) / 2 - L * .16, tx, ty + 6); c.drawPath(f, P(dk))
    label(c, "Egypt · First Dynasty", 150, 150, t, a + .7, b - .4, 19, (1, .93, .82), .85, "l")

# ===================================================================== a ditch
def antler(c, x, y, s, k, col=INK, a=1.0):
    main = smooth_path([(x, y), (x + 18 * s, y - 70 * s), (x + 60 * s, y - 150 * s), (x + 74 * s, y - 230 * s), (x + 50 * s, y - 300 * s)])
    draw_on(c, main, k, col, a, 13 * s)
    for (q, x1, y1, x2, y2) in ((.10, 10, -34, 84, -66), (.35, 30, -96, 118, -128), (.62, 70, -196, 142, -226), (.80, 68, -258, 104, -318)):
        draw_on(c, smooth_path([(x + x1 * s, y + y1 * s), (x + (x1 * .4 + x2 * .6) * s, y + (y1 * .75 + y2 * .25) * s), (x + x2 * s, y + y2 * s)]), S(k, q, min(1, q + .35)), col, a, 9 * s)
@scene(T.s("w5") - .3, T.s("w6") + .1, .6, .7)
def ditch(c, t):
    a, b = T.s("w5") - .3, T.s("w6") + .1; k = seg(t, a, b); e = smooth(k)
    c.drawPaint(P(shader=lgrad((0, 0), (0, H), [(.16, .205, .19), (.115, .155, .135), (.055, .080, .072)]))); cam = Cam(lerp(-.5, .15, e), lerp(1.05, .50, e), lerp(150, 116, smoother(k)), 1500, W / 2, H / 2 + lerp(10, 60, e))
    def ring(r, z=0, n=120, gap=.10): return [cam(r * math.cos(q), r * math.sin(q), z)[:2] for q in np.linspace(gap + .8, 2 * np.pi - gap + .8, n)]
    def band(r0, r1, col, al=1.0, z0=0, z1=0, kk=1.0):
        A, B = ring(r0, z0), ring(r1, z1); n = max(2, int(len(A) * kk)); c.drawPath(poly(A[:n] + B[:n][::-1], True), P(col, al))
    r = np.random.default_rng(4)
    for i in range(420): q, d = r.uniform(0, 6.28), 14 + 120 * math.sqrt(r.random()); X, Y, D = cam(d * math.cos(q), d * math.sin(q)); c.drawLine(X, Y, X + r.uniform(-2, 2), Y - 700 / D * r.uniform(.4, 1), P((.30, .38, .32), .35, 1.3))
    dk = lerp(.55, 1, outc(k)); band(52.5, 58, (.045, .062, .058), 1, 0, 0, dk); band(55.2, 58, (.60, .62, .57), .55, 0, 0, dk); band(46, 51.5, (.70, .72, .66), 1, 0, 0, dk); band(48.7, 51.5, (.90, .90, .84), 1, 1.4, 0, dk)
    for i in range(26):                                   # the diggers
        q = .92 + i / 26 * (2 * np.pi - .2) * dk; X, Y, D = cam(56 * math.cos(q), 56 * math.sin(q)); h = 1.75 / D * 1500 * 1.7
        person(c, X, Y, h, (.030, .040, .038), pose="kneel" if i % 3 else "stand", top=None, who="man", turn=0, face=1 if i % 2 else -1, lean=.18 * math.sin(t * 3 + i) if i % 3 else 0)
    # the stones, not yet
    g0 = T.w("w5", "stones") - .2; ga = pulse(t, g0, b - .1, 1.0, .9)
    if ga > 0:
        n = 30; R = 15; pc = (.93, .95, .90)
        for i in range(n):
            q = i / n * 2 * np.pi; ap = S(t, g0 + i * .022, g0 + i * .022 + .6) * ga; ql, qr = q - .062, q + .062
            pts = [cam(R * math.cos(v), R * math.sin(v), z)[:2] for v, z in ((ql, 0), (ql, 6.2), (qr, 6.2), (qr, 0))]; draw_on(c, poly(pts), 1, pc, .75 * ap, 1.5, dash=(5, 4))
            p2 = [cam(R * math.cos(v), R * math.sin(v), 7.2)[:2] for v in (q, q + 2 * np.pi / n)]; draw_on(c, poly(p2), 1, pc, .45 * ap, 1.4, dash=(5, 4))
        for i in range(5):
            q = -1.3 + i * .66; 
            for s_ in (-.17, .17): pts = [cam(8 * math.cos(q + s_ + v), 8 * math.sin(q + s_ + v), z)[:2] for v, z in ((-.09, 0), (-.09, 9.4), (.09, 9.4), (.09, 0))]; draw_on(c, poly(pts), 1, pc, .75 * ga, 1.6, dash=(6, 4))
            p2 = [cam(8 * math.cos(q + v), 8 * math.sin(q + v), z)[:2] for v, z in ((-.27, 9.4), (-.27, 11.0), (.27, 11.0), (.27, 9.4))]; draw_on(c, poly(p2, True), 1, pc, .75 * ga, 1.6, dash=(6, 4))
        label(c, "c. 2500 BC", W / 2, 300, t, g0 + .9, b - .2, 19, (.95, .96, .92), .9)
    an = T.w("w5", "antlers") - .5; aa = 1 - S(t, b - .8, b - .2); antler(c, 1600, 500, .95, outc(seg(t, an, an + 1.5)), (.93, .92, .86), .95 * aa); label(c, "antler pick", 1660, 560, t, an + .8, b - .3, 16)
    label(c, "southern England", 150, 150, t, a + .7, b - .4, 19, INK, .85, "l")

# ==================================================================== mammoths
@scene(T.s("w6") - .4, T.s("w7") + .1, .8, .7)
def mammoths(c, t):
    a, b = T.s("w6") - .4, T.s("w7") + .1; k = seg(t, a, b)
    c.drawPaint(P(shader=lgrad((0, 0), (0, H), [(.60, .685, .715), (.80, .845, .85), (.885, .905, .90), (.80, .84, .845)], [0, .45, .62, 1]))); disc(c, 1380, 250, 40, dict(sun=(1, 1, .98), sunglow=.55))
    fogc = (.865, .892, .89); al = .30 + .70 * S(t, T.w("w6", "island") - .5, T.w("w6", "mammoths") + .4)
    L = land()
    with xf(c, 0, 0, 1): put(c, L.h1, 300 - 14 * t, 470, .9, lgrad((0, 500), (0, 720), [mix(fogc, (.55, .64, .68), .42), fogc]))
    H_ = [(1500, 742, 118, "mammoth3", .74, 0), (1240, 762, 150, "mammoth2", .62, 0), (460, 780, 172, "mammoth3", .55, 1), (720, 824, 262, "mammoth2", .34, 0), (1090, 884, 390, "mammoth2", .08, 0), (1330, 878, 196, "mammoth3", .16, 0)]
    for i, (x, y, h, n, f, fl) in enumerate(H_):
        par = 1 - f; X = x - (k - .5) * 210 * par - 20; Y = y + 1.6 * math.sin(t * .9 + i); col = mix((.13, .165, .185), fogc, 1 - (1 - f) * al)
        sil(c, n, X, Y, h, col, 1, flip=bool(fl), shader=lgrad((0, -1), (0, 0), [col, mix(col, fogc, .55)], [.35, 1]))
        c.drawOval(skia.Rect.MakeLTRB(X - h * .8, Y - h * .05, X + h * .8, Y + h * .10), P(fogc, .85, blur=h * .05))
    c.drawRect(skia.Rect.MakeLTRB(0, 780, W, H), P(shader=lgrad((0, 780), (0, H), [(fogc, 0), ((.93, .945, .94), .75)])))
    r = np.random.default_rng(2)
    for n, sp, rr, aa in ((240, 190, 1.7, .75), (130, 360, 2.9, .8), (46, 680, 6.5, .42)):
        x = (r.uniform(0, W + 200, n) - sp * t * r.uniform(.8, 1.2, n)) % (W + 200) - 100; y = (r.uniform(0, H, n) + sp * .28 * t * r.uniform(.8, 1.3, n) + 26 * np.sin(t * .8 + r.uniform(0, 6.28, n))) % H
        dots(c, np.stack([x, y], 1), rr, (1, 1, 1), aa)
    label(c, "Wrangel Island · 71° N", 150, 150, t, a + .8, b - .3, 19, (.12, .16, .18), .8, "l")

# ================================================================== you're here
@scene(T.s("w7") - .4, T.e("w7") + 1.3, .8, .8)
def here(c, t):
    a, b = T.s("w7") - .4, T.e("w7") + 1.3; k = seg(t, a, b); L = land(); p = PAL["morning"]; z = lerp(1.0, 1.16, smooth(k)); fx, fy = 760, 786
    with xf(c, lerp(W / 2, W / 2, k), lerp(640, 600, k), z, 0, px=lerp(W / 2, fx + 120, k), py=640):
        L.draw(c, p, cam=2300 + 60 * k, river=False, t=t, sun=(620, 262)); person(c, fx, fy, 60, mix(p["near"], p["far"], .1))
        q = T.w("w7", "here") - .1
        if t > q: u = seg(t, q, q + 1.6); circle(c, fx, fy - 34, 44 + 70 * outc(u), (1, 1, 1), .8 * (1 - u), 2); line(c, fx, fy - 82, fx, fy - 170, (1, 1, 1), .85, 1.8, outc(seg(t, q, q + .5))); label(c, "you", fx, fy - 186, t, q + .2, b - .2, 19, (1, 1, 1), .95)

@scene(T.e("w7") + 1.1, T.s("h1") - .2, .5, .5)
def card_hour(c, t): card(c, t, T.e("w7") + 1.1, T.s("h1") - .2, "THE FIRST HOUR", 1)
