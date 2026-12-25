"""Cold open: a lit window, five thousand rings, the title, and a problem of geography."""
from world import *
from scenes import scene
from timeline import T
import geo

# ============================================================ 1. the window
_r = np.random.default_rng(2)
_CITY = []
for depth, n in ((.42, 26), (.62, 20), (1.0, 11)):
    x = -2600
    while x < 2600:
        w = _r.uniform(230, 430) if depth == 1 else _r.uniform(160, 330); h = _r.uniform(900, 2100) * (1.0 if depth == 1 else 1.15)
        if not (depth == 1 and -780 < x + w / 2 < 780): _CITY.append((depth, x, w, h, int(_r.integers(1e6))))
        x += w + _r.uniform(20, 150)
GX, GY = 150, 205                                       # window pitch
def _win_on(i, j, seed): return (math.sin(i * 12.9898 + j * 78.233 + seed) * 43758.5453) % 1

def _bust(c, x, y, s, col, a=1.0, t=0):
    b = 1.2 * math.sin(t * 1.1)
    c.drawOval(skia.Rect.MakeLTRB(x - 9 * s, y - 34 * s + b * .3, x + 9 * s, y - 11 * s + b * .3), P(col, a))
    q = skia.Path(); q.moveTo(x - 25 * s, y + 40 * s); q.cubicTo(x - 25 * s, y + 6 * s, x - 18 * s, y - 2 * s + b * .5, x - 5 * s, y - 5 * s + b * .5); q.lineTo(x - 4 * s, y - 14 * s)
    q.lineTo(x + 4 * s, y - 14 * s); q.lineTo(x + 5 * s, y - 5 * s + b * .5); q.cubicTo(x + 18 * s, y - 2 * s + b * .5, x + 25 * s, y + 6 * s, x + 25 * s, y + 40 * s); q.close(); c.drawPath(q, P(col, a))

def window(c, x, y, w, h, on=1.0, main=False, t=0, glint=-1, seed=0):
    r = skia.Rect.MakeXYWH(x - w / 2, y - h / 2, w, h)
    if on > .01:
        col = mix(GOLD, EMBER, .35 + .5 * seed)
        if main:
            c.drawRect(r, P(shader=rgrad((x + w * .1, y - h * .18), h * .85, [((1, .80, .48), on), ((.95, .50, .20), on), ((.52, .20, .08), on)], [0, .55, 1])))
        else: c.drawRect(r, P(mix((.05, .055, .065), col, .30 + .42 * seed), on))
    else: c.drawRect(r, P((.047, .052, .062)))
    if main:
        c.save(); c.clipRect(r, True)
        # lamp, table edge, someone at home
        if on > .02:
            c.drawLine(x + w * .28, y - h * .5, x + w * .28, y - h * .30, P((.25, .09, .03), on, .9))
            q = poly([(x + w * .18, y - h * .235), (x + w * .24, y - h * .30), (x + w * .32, y - h * .30), (x + w * .38, y - h * .235)], True); c.drawPath(q, P((1, .93, .74), on))
            glow(c, x + w * .28, y - h * .22, h * .42, (1, .85, .55), .5 * on)
            _bust(c, x - w * .10, y + h * .24, h / 130, (.11, .045, .025), on, t)
            c.drawRect(skia.Rect.MakeLTRB(x - w / 2, y + h * .43, x + w / 2, y + h / 2), P((.085, .035, .02), on))
        if 0 <= glint <= 1:
            gx = x - w * 1.3 + glint * w * 2.6
            c.drawPath(poly([(gx, y + h), (gx + w * .34, y - h), (gx + w * .56, y - h), (gx + w * .22, y + h)], True), P((1, 1, 1), .20 * math.sin(glint * 3.14159)))
            c.drawPath(poly([(gx + w * .30, y + h), (gx + w * .64, y - h), (gx + w * .70, y - h), (gx + w * .36, y + h)], True), P((1, 1, 1), .14 * math.sin(glint * 3.14159)))
        c.restore()
        f = P((.07, .075, .088), 1, 2.6, cap=False)
        c.drawRect(r, f); c.drawLine(x, y - h / 2, x, y + h / 2, P((.07, .075, .088), 1, 1.8, cap=False)); c.drawLine(x - w / 2, y - h * .14, x + w / 2, y - h * .14, P((.07, .075, .088), 1, 1.8, cap=False))

@scene(0, T.s("r1") - .15, 0, .01)
def opening(c, t):
    c.drawPaint(P((.016, .018, .022)))
    a = S(t, 1.0, 4.2)
    t1, t2, t3 = T.w("c2", "water") - .4, T.s("c3") - .3, T.s("c4")
    # camera: hold on the pane, then draw back to a city
    z = lerp(6.0, 5.2, S(t, 0, T.s("c2"))); z = lerp(z, 1.18, IO(t, t1, t1 + 3.4)); z = lerp(z, .60, IO(t, t2, t2 + 5.5))
    cy = lerp(0, 175, IO(t, t1, t1 + 3.4)); cy = lerp(cy, -210, IO(t, t2, t2 + 5.0))
    offx = lerp(-150 / 6, 0, IO(t, t1, t1 + 3.0)) if t < t1 + 3 else 0
    offx += lerp(0, 34, IO(t, T.w("c2", "word") - 1.2, T.w("c2", "word") + .5)) * (1 - IO(t, t1, t1 + 2.2))
    gone = lambda s: S(t, t2 + 1.4 + 5.4 * s, t2 + 1.9 + 5.4 * s)          # each light has its moment to go out
    off_main = S(t, T.w("c4", "away") - .1, T.w("c4", "away") + .35)
    diss = S(t, t3 + .2, t3 + 2.4)
    c.save(); c.translate(W / 2, H / 2); 
    for depth in (.42, .62, 1.0):
        zz = z * lerp(depth, 1, clamp((z - 1.2) / 3)) if depth < 1 else z
        c.save(); c.scale(zz, zz); c.translate(-offx, -cy * (depth if depth < 1 else 1))
        shade = {.42: (.030, .034, .043), .62: (.034, .038, .048), 1.0: (.040, .044, .055)}[depth]
        if z < 3:
            for (d, x, w, h, sd) in _CITY:
                if d != depth: continue
                aa = (1 - diss) * S(3 - z, 0, 1.2)
                c.drawRect(skia.Rect.MakeLTRB(x, 1150 - h, x + w, 2600), P(shade, aa))
                nx = int(w // 62)
                for i in range(nx):
                    for j in range(int(min(h - 60, 1500) // 86)):
                        q = _win_on(i, j, sd % 97)
                        if q < .34:
                            on = 1 - gone((q * 7.77 + sd * .137) % 1)
                            if on > .01: c.drawRect(skia.Rect.MakeXYWH(x + 26 + i * 62, 1150 - h + 46 + j * 86, 24, 36), P(mix(shade, mix(GOLD, EMBER, (q * 31) % 1), .55 + .3 * ((q * 57) % 1)), aa * on))
        if depth == 1.0:
            aa = 1 - diss
            c.drawRect(skia.Rect.MakeLTRB(-690, -1330, 690, 2600), P((.043, .047, .058), aa))
            c.drawRect(skia.Rect.MakeLTRB(-690, -1330, 690, -1318), P((.075, .080, .095), aa))
            for i in range(-4, 5):
                for j in range(-6, 5):
                    if (i, j) == (0, 0): continue
                    if abs(i * GX - offx) * z > 1150 or abs(j * GY - cy) * z > 760: continue
                    q = _win_on(i, j, 5.2); on = (1 - gone((q * 3.33) % 1)) if q < .46 else 0
                    with layer(c, aa) if aa < 1 else xf(c): window(c, i * GX, j * GY, 74, 108, on * S(3.4 - z, 0, 1.4), seed=(q * 13) % 1)
            # water main
            wk = IO(t, t1 + .6, t1 + 4.0); wa = (1 - S(t, t2 + 2.2, t2 + 4.0)) * .95
            if wk > 0 and wa > 0:
                pts = skia.Path(); pts.moveTo(52, 30); pts.lineTo(75, 30); pts.lineTo(75, 560); pts.lineTo(-1500, 560)
                pts2 = skia.Path(); pts2.moveTo(-2200, 560); pts2.lineTo(75, 560); pts2.lineTo(75, 30); pts2.lineTo(50, 30)
                draw_on(c, pts2, 1, COLD, wa, 2.6, start=1 - wk)
                for i in range(18):
                    u = ((t * .16 + i / 18) % 1)
                    if u > 1 - wk:
                        m = skia.PathMeasure(pts2, False).getPosTan(u * 2828) if False else None
                        L = u * (2275 + 530 + 25); px, py = (-2200 + L, 560) if L < 2275 else (75, 560 - (L - 2275)) if L < 2805 else (75 - (L - 2805), 30)
                        c.drawCircle(px, py, 4.4, P((.75, .90, .97), wa))
                c.drawLine(-3000, 496, 3000, 496, P((.13, .15, .18), wa * wk, 2))
            on = 1 - off_main
            fl = 1 if t > 3 else (.0 if t < 1.2 else .35 + .65 * S(t, 1.2, 1.25) * (1 if (t < 1.42 or t > 1.62) else .2))
            glow(c, 0, 0, 330, EMBER, .26 * on * a)
            window(c, 0, 0, 74, 108, on * a * fl if t < 3 else on, True, t, seg(t, T.w("c2", "glass") - .1, T.w("c2", "glass") + 1.5))
        c.restore()
    c.restore()
    if t < 4.2: c.drawPaint(P((.010, .011, .013), 1 - a))
    # etymology
    w0 = T.w("c2", "word"); w1 = t1 + .55
    if w0 < t < w1 + 1:
        x = 1120
        reveal(c, "window", x, 520, t, w0 + .25, w1, 92, 300, INK, align="l")
        label(c, "Old Norse", x + 4, 590, t, w0 + .75, w1, 17, align="l")
        reveal(c, "vindauga", x + 150, 592, t, w0 + .9, w1, 30, 400, GOLD, align="l")
        reveal(c, "“wind-eye”", x + 290, 592, t, w0 + 1.1, w1, 30, 300, INK, .75, align="l")

# ============================================================ 2. the rings
_NR = 520
_rk = np.random.default_rng(9)
_TH = np.linspace(0, 2 * np.pi, 145)
_amp = _rk.normal(0, 1, (6, 2)); _wide = _rk.random(_NR)
def _ring(i):
    q = np.zeros_like(_TH)
    for k in range(6):
        ph = _amp[k, 0] * 3 + i * .045 * (1 + .2 * k) + _amp[k, 1]
        q += (.016 / (k + 1) ** .7) * np.sin((k + 1) * _TH + ph)
    return 1 + q
_STOPS = [("r1", 1926, "no antibiotics"), ("r2", 1526, "no germs"), ("r3", 26, "no paper west of China"), ("r4", -975, "no coins"), ("r5", -1975, "no chickens"), ("r6", -3000, "")]
_DEP = [0, 1.7, 3.4, 5.5, 7.6, 9.7, 12.4]
def _depth(t):
    d = _DEP[0] + .10 * (t - T.s("r1"))
    for k, (i, y, _) in enumerate(_STOPS):
        a = T.s(i) - .55; du = 1.7 if i != "r6" else 3.2
        d += (_DEP[k + 1] - _DEP[k]) * IO(t, a, a + du)
    return d
def _year(t):
    y = 2026
    for i, yy, _ in _STOPS:
        a = T.s(i) - .55; y = lerp(y, yy, IO(t, a, a + (1.5 if i != "r6" else 3.0)))
    return y
def yearstr(y):
    y = int(round(y)); return f"{y}" if y >= 1000 else f"AD {max(1, y)}" if y > 0 else f"{-y + (1 if y == 0 else 0)} BC"

def icon_pill(c, k):
    with xf(c, 0, 0, 1, -38):
        r = skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(-88, -34, 176, 68), 34, 34); p = skia.Path(); p.addRRect(r)
        draw_on(c, p, k, INK, 1, 3); line(c, 0, -34, 0, 34, INK, 1, 3, S(k, .5, .9))
        c.save(); c.clipRRect(r, True); c.drawRect(skia.Rect.MakeLTRB(0, -40, 100, 40), P(EMBER, .85 * S(k, .5, 1))); c.restore()
        c.drawLine(-62, -14, -30, -14, P(INK, .6 * S(k, .7, 1), 4))
def icon_germ(c, k, t):
    pts = [(math.cos(a) * (72 + 7 * math.sin(3 * a + t * 1.6) + 5 * math.sin(5 * a - t)), math.sin(a) * (58 + 6 * math.sin(4 * a - t * 1.2))) for a in np.linspace(0, 6.283, 28)[:-1]]
    p = smooth_path(pts, True); draw_on(c, p, k, INK, 1, 3); c.drawPath(p, P(EMBER, .20 * k))
    for i in range(18):
        a = i / 18 * 6.283; x, y = math.cos(a) * 74, math.sin(a) * 60; q = a + .35 * math.sin(t * 5 + i)
        line(c, x, y, x + math.cos(q) * 24 * k, y + math.sin(q) * 24 * k, INK, .8 * k, 2.4)
    circle(c, 18, 6, 17, EMBER, .9 * k); circle(c, -24, -16, 8, INK, .7 * k); circle(c, -18, 22, 5, INK, .7 * k)
def icon_paper(c, k):
    p = poly([(-58, -84), (28, -84), (62, -50), (62, 84), (-58, 84)], True); draw_on(c, p, k, INK, 1, 3)
    draw_on(c, poly([(28, -84), (28, -50), (62, -50)]), S(k, .6, 1), INK, 1, 3)
    for i in range(5): line(c, -36, -22 + i * 22, 38 - (24 if i == 4 else 0), -22 + i * 22, INK, .55, 3, S(k, .4 + i * .1, .6 + i * .1))
def icon_coin(c, k, t):
    a = math.cos(t * 1.5); w = 80 * max(.08, abs(a))
    c.drawOval(skia.Rect.MakeLTRB(-w, -80, w, 80), P(GOLD, .16 * k)); c.drawOval(skia.Rect.MakeLTRB(-w, -80, w, 80), P(INK, k, 3)); c.drawOval(skia.Rect.MakeLTRB(-w * .8, -64, w * .8, 64), P(INK, .5 * k, 2))
    with xf(c, 0, 0, abs(a) + .02, 0, 1):
        p = smooth_path([(10, 44), (12, 24), (30, 22), (28, 8), (38, 2), (28, -12), (26, -34), (0, -46), (-26, -30), (-26, 0), (-14, 20), (-22, 46)]); c.drawPath(p, P(INK, .85 * k))
_ICON_DOT = [None]

@scene(T.s("r1") - .15, T.s("r7") + .55, .25, .5)
def rings(c, t):
    c.drawPaint(P((.030, .030, .034)))
    d = _depth(t); end = S(t, T.s("r6") + .3, T.s("r6") + 3.0)
    cx, cy = W / 2, H / 2 - 40
    c.save(); c.translate(cx, cy); c.rotate(d * 5.5)
    dl = .062
    i0 = max(0, int((d - 1.45) / dl)); i1 = int((d + 3.8) / dl)
    for i in range(i0, i1):
        r = 1150 * math.exp((d - i * dl) * 1.0) * math.exp(-1.45)
        if r < 6 or r > 1500: continue
        if i * dl > 12.4 + 1.9: continue                 # the pith
        wd = _wide[i % _NR]; a = (.13 + .42 * wd ** 2.0) * S(r, 6, 190) * (1 - S(r, 1050, 1500))
        rr = _ring(i) * r; pts = np.stack([rr * np.cos(_TH), rr * np.sin(_TH)], 1)
        col = mix((.72, .52, .36), INK, wd)
        c.drawPath(poly(pts, True), P(col, a, .8 + 3.4 * wd ** 3 + r * .0011))
    c.restore()
    # quiet well for the objects
    c.drawCircle(cx, cy, 520, P(shader=rgrad((cx, cy), 520, [((.030, .030, .034), .96), ((.030, .030, .034), .86), ((.030, .030, .034), 0)], [0, .42, 1])))
    for k, (i, y, lab) in enumerate(_STOPS[:-1]):
        a, b = T.s(i), T.s(_STOPS[k + 1][0]) - .55
        if a - .1 < t < b + .6:
            kk = outq(seg(t, a + .1, a + 1.2)); out = S(t, b - .15, b + .3); sc = 1 + out * .9
            if i == "r5": out = float(t > T.w("r5", "no") + .25); sc = 1                # simply not there
            with layer(c, 1 - out), xf(c, cx, cy - 30, sc * 1.12):
                if i == "r1": icon_pill(c, kk)
                elif i == "r2": icon_germ(c, kk, t)
                elif i == "r3": icon_paper(c, kk)
                elif i == "r4": icon_coin(c, kk, t - a)
                else: sil(c, "chicken2", 0, 92, 190 * lerp(.92, 1, kk), INK, kk)
            tl = {"r1": "antibiotics", "r2": "germ", "r3": "paper", "r4": "no", "r5": "no"}[i]
            label(c, lab, cx, cy + 300, t, T.w(i, tl) - .1, b + .15, 21, a=.8)
    # counter
    ya = S(t, T.s("r1") - .1, T.s("r1") + .5); fin = S(t, T.w("r6", "stop") - .1, T.w("r6", "stop") + 1.2)
    text(c, yearstr(_year(t)), cx, lerp(cy + 238, cy + 238, fin), 84, 200, INK, ya * (1 - S(t, T.s("r7") - .9, T.s("r7") - .1)), track=.08)
    # the pith becomes an ember
    if end > 0:
        glow(c, cx, cy, 60 + 130 * end, EMBER, .75 * end); circle(c, cx, cy, 5 + 7 * end + 1.2 * math.sin(t * 3) * end, GOLD, end)

# ============================================================ 3. arrival + title
@scene(T.s("r7") - .1, T.s("g1") - .35, 1.4, 1.5)
def arrival(c, t):
    t0 = T.s("r7"); L = land(); b = T.s("g1")
    p = lpal("dawn", "morning", S(t, t0 + 2, b)); pull = outc(seg(t, t0 - .1, b + 2)); z = lerp(1.42, 1.0, pull)
    with xf(c, W / 2, 640, z, 0, px=W / 2, py=640):
        L.draw(c, p, cam=260 + 95 * (t - t0) * .32, hor=lerp(700, 660, pull), river=True, t=t, sun=(960, lerp(505, 392, S(t, t0 - 1, b))), sunr=lerp(30, 44, pull), lift=lerp(60, 0, pull))
        birds(c, t - t0, 1220, 330, 9, mix(p["near"], p["far"], .35), .6)
        person(c, 1080, lerp(796, 792, pull), 62, mix(p["near"], p["far"], .10), pose="stand", breath=t)
    tt = T.e("r7") + 1.0
    if t > tt:
        k = outq(seg(t, tt, tt + 3.2)); reveal(c, "3000 BC", W / 2, 300, t, tt, b - .5, 176, 200, INK, 1, track=.30 - .04 * k, stag=.16, dur=2.2, rise=.10, fo=1.2)

# ============================================================ 4. geography
_seed = np.random.default_rng(31)
_N = 420
_zz = _seed.uniform(-1, 1, _N); _RLAT = np.degrees(np.arcsin(_zz)); _RLON = _seed.uniform(-180, 180, _N)
@scene(T.s("g1") - .5, T.s("g3") - .1, .9, .6)
def globe(c, t):
    backdrop(c, 1.0); t0, t1 = T.s("g1") - .5, T.s("g3")
    R = lerp(330, 372, outc(seg(t, t0, t1))); cx, cy = 760, 540; rot = -40 + (t - t0) * 7.5; tilt = 18
    k = outc(seg(t, t0 + .2, t0 + 2.2))
    c.drawCircle(cx, cy, R * 1.45, P(shader=rgrad((cx, cy), R * 1.45, [(COLD, 0), (COLD, 0), (COLD, .13), (COLD, 0)], [0, .62, .69, 1])))
    c.drawCircle(cx, cy, R, P(shader=rgrad((cx - R * .35, cy - R * .4), R * 1.6, [((.085, .11, .13), k), ((.040, .050, .062), k)])))
    geo.globe_dots(c, cx, cy, R, rot, tilt, INK, .80 * k, 1.9, k)
    circle(c, cx, cy, R, INK, .35 * k, 1.4)
    # random drops
    a = T.w("g2", "dropped") - .2; n = _N * seg(t, a, T.e("g2") + .3) ** 1.25; sea = lnd = 0
    land_ = geo.is_land(_RLON, _RLAT)
    for i in range(int(n)):
        born = a + (T.e("g2") + .3 - a) * (i / _N) ** (1 / 1.25); u = t - born
        if land_[i]: lnd += 1
        else: sea += 1
        x, y, z = geo.ortho(_RLON[i], _RLAT[i], rot, tilt)
        if z < .02: continue
        px, py = cx + x * R, cy - y * R; col = EMBER if land_[i] else COLD; drop = outc(seg(u, 0, .35)); al = drop * S(z, .02, .3)
        circle(c, px, py, 3.1 if land_[i] else 2.4, col, al * (.95 if land_[i] else .62))
        if u < 1.1: circle(c, px, py, 3 + 26 * outc(u / 1.1), col, .7 * (1 - u / 1.1) * al, 1.3)
    if n > 0:
        x0 = 1290; tot = max(1, sea + lnd); f = lerp(sea / tot, .71, S(t, a + 1.5, T.e("g2"))) if tot > 6 else .71
        aa = S(t, a, a + .8)
        text(c, f"{f*100:.0f}%", x0, 500, 150, 200, INK, aa, "l", .0); label(c, "ocean", x0 + 8, 548, t, a + .2, 1e9, 20, COLD, .95, "l")
        text(c, f"{100-round(f*100):.0f}%", x0, 676, 62, 300, EMBER, aa, "l", .0); label(c, "land", x0 + 4, 712, t, a + .5, 1e9, 18, EMBER, .9, "l")
        line(c, x0 + 4, 590, x0 + 404, 590, (.16, .18, .2), aa, 3); line(c, x0 + 4, 590, x0 + 4 + 400 * f, 590, COLD, aa, 3); line(c, x0 + 14 + 400 * f, 590, x0 + 404, 590, EMBER, aa, 3)

@scene(T.s("g3") - .5, T.s("g5") - .1, .6, .8)
def emptiness(c, t):
    backdrop(c, .8); t0 = T.s("g3"); zoom = lerp(1.0, 1.05, seg(t, t0, T.e("g4"))); 
    ice, des, mou = [S(t, T.w("g3", w) - .15, T.w("g3", w) + .7) for w in ("ice", "desert", "mountain")]
    people = S(t, T.w("g4", "fourteen") - 1.0, T.w("g4", "fourteen") + 1.5); cmp_ = IO(t, T.w("g4", "Istanbul") - 1.0, T.w("g4", "Istanbul") + .5)
    with xf(c, lerp(W / 2, 830, cmp_), lerp(545, 520, cmp_), zoom * lerp(1, .84, cmp_), 0, px=W / 2, py=545):
        geo.map_dots(c, INK, dict(ice=(COLD, ice), desert=((.86, .66, .38), des), mountain=((.80, .74, .72), mou)), dim=S(t, T.w("g3", "empty") - .6, T.w("g3", "empty") + .8))
        geo.people_dots(c, people, t)
    for w, col, x, k in (("ice", COLD, 640, ice), ("desert", (.86, .66, .38), 960, des), ("mountain", (.80, .74, .72), 1280, mou)):
        q = T.w("g3", w); label(c, w, x, 1000, t, q - .1, T.s("g4") - .1, 20, col, .95)
    a = T.w("g4", "fourteen") - .3
    if t > a:
        x = lerp(W / 2, 830, cmp_); n = 14 * outc(seg(t, a, a + 1.9))
        text(c, f"{n:.0f} million", x, 985, 58, 300, INK, S(t, a, a + .6)); label(c, "Earth, 3000 BC", x, 1022, t, a + .4, 1e9, 17)
    b = T.w("g4", "Istanbul") - .3
    if t > b:
        rr = np.random.default_rng(5); m = 157; k = seg(t, b, b + 1.8)
        for i in range(int(m * k)):
            q = i + .5; rad = 6.0 * math.sqrt(q); th = q * 2.39996; circle(c, 1690 + rad * math.cos(th), 560 + rad * math.sin(th), 2.7, EMBER, .95)
        glow(c, 1690, 560, 190, EMBER, .22 * k); n = 15.7 * outc(k)
        text(c, f"{n:.1f} million", 1690, 985, 44, 300, INK, S(t, b, b + .6)); label(c, "Istanbul, today", 1690, 1022, t, b + .3, 1e9, 17)
        label(c, "1 dot = 100,000 people", 1690, 690, t, b + 1.0, 1e9, 14, a=.45)

@scene(T.s("g5") - .5, T.s("g6") + .3, .8, .8)
def descend(c, t):
    """A globe turning until Europe faces us, then a fall toward the Danube."""
    backdrop(c, .9); a, b = T.s("g5") - .5, T.s("g6") + .3; k = IO(t, a, b - .2); q = ioc(seg(t, a + 1.2, b))
    R = 330 * math.exp(q * 2.35); rot = lerp(-70, 9.9, k); tilt = lerp(12, 48.1, k); cx, cy = W / 2, H / 2
    c.drawCircle(cx, cy, min(4000, R * 1.45), P(shader=rgrad((cx, cy), R * 1.45, [(COLD, 0), (COLD, 0), (COLD, .13), (COLD, 0)], [0, .62, .69, 1])))
    c.drawCircle(cx, cy, R, P(shader=rgrad((cx - R * .2, cy - R * .2), R * 1.4, [(.075, .095, .11), (.040, .050, .062)])))
    geo.globe_dots(c, cx, cy, R, rot, tilt, INK, .55 * (1 - .7 * q), 1.9 + q * 2.6, 1); geo.globe_coast(c, cx, cy, R, rot, tilt, INK, .55 * q, 1.4)
    geo.globe_rivers(c, cx, cy, R, rot, tilt, COLD, .9 * S(t, T.w("g5", "river") - .5, T.w("g5", "river") + .4), 2.2)
    circle(c, cx, cy, R, INK, .3 * (1 - q), 1.4); u = (t * .8) % 1
    circle(c, cx, cy, 5, EMBER, S(k, .5, .8)); circle(c, cx, cy, 5 + 46 * u, EMBER, (1 - u) * .7 * S(k, .5, .8), 1.6); glow(c, cx, cy, 90, EMBER, .4 * S(k, .5, .8))
    for i, w in enumerate(("solid", "mild", "river")):
        s = ("solid ground", "mild climate", "a river")[i]; q0 = T.w("g5", w) - .15; reveal(c, s, 200, 860 + i * 44, t, q0, b - .3, 30, 300, INK, .92, "l")

@scene(T.s("g6") - .3, T.w("g6", "clear") + .2, .8, 1.0)
def valley(c, t):
    """Real elevation data, drawn as ridgelines."""
    a, b = T.s("g6") - .3, T.w("g6", "clear") + .2; k = seg(t, a, b)
    c.drawPaint(P(BG)); ux, uy = geo.ridgelines(c, k, t)
    al = pulse(t, a + .5, b - .3); label(c, "the Alps", 960, 210, t, T.w("g6", "Alps") - .2, b - .2, 20, INK, .85); label(c, "Danube", ux + 210, uy + 78, t, T.w("g6", "Danube") - .2, b - .2, 20, COLD, 1)
    label(c, "48.2° N   9.7° E", 960, 1010, t, a + 1.4, b - .2, 16, INK, .5)

@scene(T.w("g6", "clear") - .4, T.s("w1") + .2, 1.0, .9)
def morning(c, t):
    a, b = T.w("g6", "clear") - .4, T.s("w1") + .2; k = seg(t, a, b); L = land(); p = PAL["morning"]
    with xf(c, W / 2, 640, 1.06 + .03 * k, 0, px=W / 2, py=640):
        L.draw(c, p, cam=900 + 170 * k, river=True, t=t, sun=(1330, 300 - 18 * k)); birds(c, t - a, 560, 380, 8, mix(p["near"], p["far"], .4), .55)
        person(c, 860 - 60 * k, 782, 66, mix(p["near"], p["far"], .1), pose="stand")
    reveal(c, "3000 BC", 150, 170, t, a + .8, b - .3, 54, 200, INK, .95, "l", track=.16); label(c, "late May · the upper Danube", 152, 208, t, a + 1.2, b - .3, 17, INK, .75, "l")
