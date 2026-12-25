"""The first week: water, tins, the subway, the reactors, and the dogs."""
from kit import *

# ============================================================ the tap
@scene(T.s("w1") - .4, T.s("w3") + .1, .7, .8)
def tap(c, t):
    a, b = T.s("w1") - .4, T.s("w3") + .1; go = T.w("w2", "water") - .5; co = T.w("w2", "cough") - .25; st = T.w("w2", "stop") - .1; c.drawPaint(P(shader=rgrad((760, 380), 1400, [(.135, .16, .18), (.05, .058, .068)]))); z = lerp(1.0, 1.08, smooth(seg(t, a, b)))
    with xf(c, W / 2, H / 2, z, 0, px=W / 2, py=H / 2):
        for i in range(-1, 12):
            for j in range(-1, 7): c.drawRect(skia.Rect.MakeXYWH(i * 190 + 3, j * 190 - 40, 184, 184), P(INK, .012 + .012 * h1(i, j)))
        fl = S(t, go, go + .3) * (1 - S(t, st, st + .12)); pr = 1 if t < co else clamp(.55 + .8 * math.sin(t * 13) * math.sin(t * 5.3) - .5 * seg(t, co, st)); w = 46 * fl * (1 if t < co else pr); x, y0, y1 = 1000, 470, 1010; met = lambda k: (.62 * k + .08, .68 * k + .09, .72 * k + .10)
        c.drawRect(skia.Rect.MakeLTRB(-60, y1 - 20, W + 60, H + 60), P((.075, .085, .095))); c.drawOval(skia.Rect.MakeLTRB(x - 420, y1 - 34, x + 420, y1 + 44), P((.028, .034, .040)))
        if w > .5:
            q = [(x - w / 2 * (1 - .22 * u) + 3 * math.sin(u * 9 - t * 19) * (.3 + (t > co) * 1.6) * u, lerp(y0, y1, u)) for u in np.linspace(0, 1, 26)]; r = [(x + w / 2 * (1 - .22 * u) + 3 * math.sin(u * 8 - t * 17 + 1) * (.3 + (t > co) * 1.6) * u, lerp(y0, y1, u)) for u in np.linspace(0, 1, 26)]; c.drawPath(smooth_path(q + r[::-1], True), P(shader=lgrad((x - w / 2, 0), (x + w / 2, 0), [((.55, .74, .80), .55), ((.92, .98, 1), .85), ((.50, .70, .78), .5), ((.80, .92, .96), .6)], [0, .3, .6, 1]))); [c.drawOval(skia.Rect.MakeLTRB(x - 40 - 300 * u, y1 - 6 - 22 * u, x + 40 + 300 * u, y1 + 12 + 24 * u), P((.6, .78, .84), .5 * (1 - u) * fl, 2)) for u in ((t * 1.4 + i / 4) % 1 for i in range(4))]
        for i in range(16):
            u = (t * 2.2 + h1(i, 1)) % 1; k = fl * (1 if t < co else 1.4 * pr); circle(c, x + (h1(i, 2) - .5) * 260 * u, y1 - 60 * math.sin(u * math.pi) * h1(i, 3) * 1.6, 3.2 * (1 - u) + .8, (.8, .92, .96), .7 * k * (1 - u))
        for t0 in (st + .5, st + 1.35, st + 2.5):                       # the last drops
            u = t - t0
            if 0 < u < .75: yy = y0 + 4 + 980 * u * u; (circle(c, x, yy, 7, (.8, .92, .96), .95), c.drawPath(poly([(x - 5, yy - 4), (x, yy - 22), (x + 5, yy - 4)], True), P((.8, .92, .96), .95))) if yy < y1 else [c.drawOval(skia.Rect.MakeLTRB(x - 300 * v, y1 + 4 - 26 * v, x + 300 * v, y1 + 4 + 26 * v), P((.7, .85, .9), .6 * (1 - v / .3), 2)) for v in (clamp((u - .735) * 3 + .02, 0, .3),)]
        sp = skia.Path(); sp.moveTo(560, 1000); sp.lineTo(560, 420); sp.cubicTo(560, 170, 1000, 170, 1000, 420); sp.lineTo(1000, 466); c.drawPath(sp, P(met(.30), 1, 74, cap=False)); c.drawPath(sp, P(met(.62), 1, 58, cap=False)); 
        sp2 = skia.Path(); sp2.addPath(sp); c.save(); c.translate(-13, -8); c.drawPath(sp2, P(met(1.18), .75, 13, cap=False)); c.restore(); c.drawRect(skia.Rect.MakeXYWH(956, 446, 88, 30), P(shader=lgrad((956, 0), (1044, 0), [met(.5), met(1.1), met(.35)]))); c.drawRoundRect(skia.Rect.MakeXYWH(480, 960, 160, 60), 8, 8, P(shader=lgrad((480, 0), (640, 0), [met(.5), met(1.0), met(.3)]))); c.drawRoundRect(skia.Rect.MakeXYWH(380, 640, 150, 30), 15, 15, P(shader=lgrad((0, 640), (0, 670), [met(1.0), met(.4)])))
    gx, gy, k = 1560, 420, S(t, go - .1, go + .6); p_ = 1 if t < co - 1.4 else lerp(1, .32, S(t, co - 1.4, co)) * 1 if t < co else lerp(.32, 0, seg(t, co, st + .2)) + .05 * pr * fl
    arc(c, gx, gy, 118, 140, 260, INK, .28 * k, 7); arc(c, gx, gy, 118, 140, 260 * p_ * k, mix(EMBER, COLD, clamp(p_ * 1.4)), k, 7); e = math.radians(140 + 260 * p_); line(c, gx, gy, gx + 92 * math.cos(e), gy + 92 * math.sin(e), INK, .95 * k, 3); circle(c, gx, gy, 7, INK, k); label(c, "pressure", gx, gy + 118, t, go + .1, 1e9, 18, INK, .7)

# ============================================================ the water heater
@scene(T.s("w3") - .5, T.s("w4") + .1, .8, .8)
def heater(c, t):
    a, b = T.s("w3") - .5, T.s("w4") + .1; c.drawPaint(P((.024, .027, .034))); wh = T.w("w3", "water", 1) - .4; k = seg(t, a, b); z = lerp(1.0, 1.42, smoother(seg(t, wh - 1.2, wh + 1.6))); wall, room = (.10, .11, .13), (.062, .070, .085); x0, x1, g = 420, 1500, 930; f = 300
    with xf(c, lerp(W / 2, W / 2 + 40, seg(z, 1, 1.42)), H / 2, z, 0, px=lerp(W / 2, 1290, seg(z, 1, 1.42)), py=lerp(H / 2, 740, seg(z, 1, 1.42))):
        c.drawPath(poly([(x0 - 60, g - 2 * f), (960, g - 2 * f - 230), (x1 + 60, g - 2 * f)], True), P(wall)); c.drawRect(skia.Rect.MakeLTRB(x0, g - 2 * f, x1, g + 16), P(wall)); c.drawRect(skia.Rect.MakeLTRB(-200, g + 10, W + 200, H + 200), P((.040, .044, .052)))
        rooms = [(x0 + 16, g - 2 * f + 16, 930, g - f - 8), (946, g - 2 * f + 16, x1 - 16, g - f - 8), (x0 + 16, g - f + 8, 1130, g), (1146, g - f + 8, x1 - 16, g)]; [c.drawRect(skia.Rect.MakeLTRB(*q), P(shader=lgrad((0, q[1]), (0, q[3]), [mix(room, (.12, .15, .19), .5), room]))) for q in rooms]
        n = (.15, .17, .20); c.drawRect(skia.Rect.MakeXYWH(480, g - f - 58, 300, 34), P(n)); c.drawRect(skia.Rect.MakeXYWH(470, g - f - 100, 12, 92), P(n)); c.drawRect(skia.Rect.MakeXYWH(490, g - f - 74, 60, 18), P((.22, .24, .28))); c.drawRoundRect(skia.Rect.MakeXYWH(1090, g - f - 72, 260, 64), 22, 22, P(n)); c.drawRect(skia.Rect.MakeXYWH(1390, g - f - 150, 8, 142), P(n)); c.drawRect(skia.Rect.MakeXYWH(1356, g - f - 152, 42, 7), P(n))      # bed, bath
        c.drawRect(skia.Rect.MakeXYWH(500, g - 96, 330, 96), P(n)); c.drawRect(skia.Rect.MakeXYWH(490, g - 104, 350, 10), P((.24, .26, .29))); c.drawRect(skia.Rect.MakeXYWH(900, g - 210, 100, 210), P(n)); c.drawPath(smooth_path([(640, g - 104), (640, g - 150), (676, g - 156), (680, g - 130)]), P((.30, .33, .37), 1, 6))
        hx, hw, hh = 1290, 128, 236; al = S(t, wh, wh + .8); pip = [(hx - 30, g - hh, hx - 30, g - f - 30), (hx + 30, g - hh, hx + 30, g - f + 24), (hx - 30, g - f - 30, 1130, g - f - 30), (hx + 30, g - f + 24, 700, g - f + 24)]
        [line(c, *q, mix((.22, .24, .28), COLD if i % 2 == 0 else EMBER, .45 * al), 1, 7) for i, q in enumerate(pip)]; glow(c, hx, g - 120, 330, COLD, .42 * al); r = skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(hx - hw / 2, g - hh - 8, hw, hh), 30, 22); c.drawRRect(r, P(mix((.20, .22, .26), (.12, .16, .20), al))); c.save(); c.clipRRect(r, True); lv = g - 8 - (hh - 20) * outc(seg(t, wh, wh + 1.6)); q = [(hx - hw, H)] + [(hx - hw + i * 8, lv + 3 * math.sin(i * .5 + t * 3)) for i in range(34)] + [(hx + hw, H)]; c.drawPath(poly(q, True), P(shader=lgrad((0, g - hh), (0, g), [(.50, .76, .84), (.20, .42, .52)]))); [circle(c, hx + (h1(i) - .5) * 100, g - 20 - ((t * 26 * (1 + h1(i, 2)) + 200 * h1(i, 3)) % 200), 2.6, (.8, .95, 1), .5 * al) for i in range(12)]; c.restore(); c.drawRRect(r, P(INK, .5 + .45 * al, 2.4)); c.drawRect(skia.Rect.MakeXYWH(hx - hw / 2 - 26, g - 34, 28, 8), P((.6, .55, .4))); c.drawRect(skia.Rect.MakeXYWH(hx - 40, g - 8, 80, 8), P((.2, .22, .26)))
        x, wk = arrive(1192, t, wh + .4, 90, 176); 
        if t < wh + .1 or True: person(c, x if x > 1000 else x, g, 176, (.045, .05, .06), light=(hx - 20, g - 120, 420, .55 * al), top=mix(EMBER, (.2, .1, .06), .35 * (1 - al)), **wk)
        tw0 = T.w("w3", "tank") - .2; text(c, "≈ 150 litres", hx + hw / 2 + 24, g - 110, 23, 400, INK, S(t, wh + .9, wh + 1.5), "l")

# ============================================================ the supermarket
_TIN = [hexc(q) for q in ("#b5482f", "#d9b26a", "#5f7f86", "#8a9a73", "#c9bfa9", "#7a4a3a", "#3f5560", "#d48a4a")]
def shelf(c, x, y, w, seed, dim=1.0, taken=0.0):
    """One bay: five shelves of tins, jars and boxes"""
    c.drawRect(skia.Rect.MakeXYWH(x, y - 560, w, 560), P(mix((0, 0, 0), (.115, .125, .14), dim))); c.drawRect(skia.Rect.MakeXYWH(x - 5, y - 575, 10, 575), P(mix((0, 0, 0), (.24, .26, .28), dim))); paths = {}; lids = skia.Path()
    for j in range(5):
        yy = y - 14 - j * 110; kind = h1(seed, j, 3); xx = x + 14
        while xx < x + w - 26:
            q = h1(seed, j, xx); k = int(h1(seed, j, int((xx - x) // 110)) * 8) % 8
            if kind < .55: ww, hh, rows = 27, 36, 2
            elif kind < .8: ww, hh, rows = 24, 62, 1
            else: ww, hh, rows = 40, 74, 1
            if h1(seed, j, xx, 7) > taken:
                for m in range(rows): paths.setdefault(k, skia.Path()).addRect(skia.Rect.MakeXYWH(xx, yy - hh * (m + 1) + 2 * m, ww - 3, hh - 3)); lids.addRect(skia.Rect.MakeXYWH(xx, yy - hh * (m + 1) + 2 * m, ww - 3, 3)); lids.addRect(skia.Rect.MakeXYWH(xx, yy - hh * m - 6 + 2 * m, ww - 3, 3)) if rows == 2 else None
            xx += ww + 1.5
        c.drawRect(skia.Rect.MakeXYWH(x, yy, w, 8), P(mix((0, 0, 0), (.32, .34, .36), dim)))
    for k, p in paths.items(): c.drawPath(p, P(mix((0, 0, 0), _TIN[k], .74 * dim)))
    c.drawPath(lids, P(mix((0, 0, 0), (.85, .84, .80), dim), .55))
def trolley(c, x, y, s, col, ph=0, face=1):
    c.save(); c.translate(x, y); c.scale(s * face, s); w = P(col, 1, 3.2); p = poly([(-46, -92), (-34, -44), (40, -48), (52, -86)], True); c.drawPath(p, P(col, .22)); c.drawPath(p, w); [c.drawLine(lerp(-46, 52, u), lerp(-92, -86, u), lerp(-34, 40, u), lerp(-44, -48, u), P(col, .8, 1.4)) for u in np.linspace(.1, .9, 8)]; [c.drawLine(lerp(-46, -34, u), lerp(-92, -44, u), lerp(52, 40, u), lerp(-86, -48, u), P(col, .8, 1.4)) for u in (.33, .66)]; c.drawLine(-46, -92, -70, -104, w); c.drawLine(-34, -44, -30, -18, w); c.drawLine(-32, -18, 42, -18, w); c.drawLine(40, -48, 42, -18, w); [circle(c, q, -8, 7.5, col, 1, 3) for q in (-28, 38)]
    for i, k in enumerate((0, 4, 1, 6, 2)): c.drawRect(skia.Rect.MakeXYWH(-30 + i * 14, -74 - 6 * (i % 2), 13, 26), P(_TIN[k]))
    c.restore()
@scene(T.s("w4") - .5, T.s("w6") + .1, .9, .5)
def market(c, t):
    a, b = T.s("w4") - .5, T.s("w6") + .1; al = T.w("w4", "alive") - .2; en = T.w("w4", "years") + .3; w5 = T.s("w5") - .3; yr = 55 * seg(t, al - 1.6, en) ** 1.05; z = lerp(1.0, .085, ioc(seg(t, w5, b - .3))); v = 128; x = v * (t - a); gy = 905; c.drawPaint(P((.020, .023, .028))); cam = x - 640
    if z > .28:
        with layer(c, S(z, .28, .5)), xf(c, W / 2, 600, z, 0, px=W / 2, py=600):
            c.drawRect(skia.Rect.MakeLTRB(-2600, 60, W + 2600, gy + 60), P(shader=lgrad((0, 60), (0, gy), [(.085, .095, .105), (.055, .062, .070)]))); i0 = int(cam // 420) - 1
            for i in range(i0 - (6 if z < 1 else 0), i0 + 8 + (6 if z < 1 else 0)): shelf(c, i * 420 - cam, gy, 420, i, lerp(.86, .55, abs((i * 420 - cam + 210 - 700) / 1400)))
            c.drawRect(skia.Rect.MakeLTRB(-2600, gy, W + 2600, H + 700), P(shader=lgrad((0, gy), (0, H), [(.15, .16, .165), (.05, .055, .06)]))); 
            for i in range(-3, 9): xx = i * 420 - (cam % 420); c.drawRect(skia.Rect.MakeXYWH(xx + 60, 128, 300, 12), P((.95, .92, .80), .10)); 
            c.drawRect(skia.Rect.MakeLTRB(-2600, 60, W + 2600, H + 700), P(shader=rgrad((760, 520), 1500, [((1, .88, .66), .10), ((0, 0, 0), .05), ((0, 0, 0), .60)], [0, .4, 1]))); trolley(c, 790, gy + 46, 1.35, (.66, .70, .72)); person(c, 648, gy + 48, 330, (.055, .06, .07), pose="walk", ph=gait(x, 330))
            with layer(c, .10): c.save(); c.translate(0, 2 * (gy + 50)); c.scale(1, -1); trolley(c, 790, gy + 46, 1.35, (.66, .70, .72)); c.restore()
    if z < .75:
        s = z / .085; k = S(z, .55, .30) if False else 1 - S(z, .30, .52)
        with layer(c, k), xf(c, W / 2, H / 2, max(s, .9), 0, px=W / 2, py=H / 2): 
            for i in range(-5, 6):
                for j in range(-3, 4): shop(c, W / 2 + i * 190, H / 2 + j * 160, .9, (i, j) == (0, 0))
    ya = S(t, al - 1.6, al - 1.0) * (1 - S(t, w5 + .1, w5 + .6))
    if ya > 0: text(c, f"{yr:.0f}", 1700, 230, 170, 200, INK, ya, "r", 0); text(c, "years", 1716, 230, 40, 300, INK, .85 * ya, "l")
def shop(c, x, y, s, you=False):
    with xf(c, x, y, s): c.drawRect(skia.Rect.MakeXYWH(-72, -38, 144, 80), P((.14, .155, .17))); c.drawRect(skia.Rect.MakeXYWH(-78, -52, 156, 20), P(EMBER if you else (.36, .40, .42))); [c.drawRect(skia.Rect.MakeXYWH(-64 + i * 34, -22, 28, 56), P((.92, .80, .55) if you else (.26, .30, .33))) for i in range(4)]; c.drawRect(skia.Rect.MakeXYWH(-90, 42, 180, 3), P(INK, .22)); text(c, "FOOD", 0, -37, 13, 500, (.05, .05, .06) if you else INK, .9, track=.3)

@scene(T.s("w6") - .15, T.s("w7") + .1, .4, .8)
def fridge(c, t):
    """Just don't."""
    a, b = T.s("w6") - .15, T.s("w7") + .1; op = T.w("w6", "fridges") - .1; k = seg(t, a, b); c.drawPaint(P(shader=rgrad((960, 420), 1300, [(.125, .14, .145), (.035, .040, .045)]))); g = (.55, .72, .26); q = S(t, op, op + .9); x, y, w, h = 1010, 900, 330, 700
    with xf(c, W / 2, 600, lerp(1.0, 1.09, smooth(k)), 0, px=W / 2, py=600):
        c.drawRect(skia.Rect.MakeLTRB(-200, y, W + 200, H + 200), P((.055, .062, .066))); glow(c, x + w / 2, y - 330, 720, g, .20 * q); c.drawRoundRect(skia.Rect.MakeXYWH(x, y - h, w, h), 20, 20, P(shader=lgrad((x, 0), (x + w, 0), [(.80, .80, .76), (.62, .64, .62)]))); j = 2.2 * math.sin(t * 31) * q; 
        for yy, hh in ((y - h + 8, 210), (y - h + 226, 466)): c.drawRoundRect(skia.Rect.MakeXYWH(x + 8 + j, yy, w - 16, hh), 14, 14, P((.76, .77, .73))); c.drawRoundRect(skia.Rect.MakeXYWH(x + 30 + j, yy + 26, 12, min(130, hh - 60)), 6, 6, P((.40, .42, .42)))
        for yy in (y - h + 222,): c.drawRect(skia.Rect.MakeXYWH(x + 6, yy - 1, w - 12, 5), P(g, .95 * q)); glow(c, x + w / 2, yy, 200, g, .10 * q)
        c.drawRect(skia.Rect.MakeXYWH(x + 6, y - h + 228, 4, 460), P(g, .9 * q))
        for i in range(5):
            u = (t * .16 + i / 5) % 1; xx = x + 40 + i * 62; pts = [(xx + 20 * math.sin(v * 7 + t * 1.6 + i), y - h - 10 - 210 * v * (.4 + u)) for v in np.linspace(0, 1, 20)]; c.drawPath(smooth_path(pts), P(g, .30 * q * math.sin(u * math.pi), 9, blur=5))
        for i in range(9): e = t * (3.1 + h1(i)) + i * 2; circle(c, x + w / 2 + (150 + 70 * h1(i, 2)) * math.cos(e * .83 + i), y - 470 + (150 + 90 * h1(i, 4)) * math.sin(e * 1.21 + 2 * i), 3.4, (.04, .05, .04), .95 * q)
        px, wk = arrive(800, t, a + .9, 120, 470); bk = 130 * smoother(seg(t, op + .3, op + 1.3)); person(c, px - bk, y + 44, 470, (.045, .05, .055), light=(x, y - 300, 620, .0), lean=-.10 * q, **wk) if bk <= 0 or True else None
        for i, (nx, ny) in enumerate(((560, 420),)): pass

# ============================================================ under New York
@scene(T.s("w7") - .5, T.s("w8") + .1, .9, .8)
def subway(c, t):
    a, b = T.s("w7") - .5, T.s("w8") + .1; wo = T.w("w7", "Without") - .2; dy = T.w("w7", "days") - .4; c.drawPaint(P((.030, .034, .042))); gy = 330; ng = T.w("w7", "thirteen") - .3; rise = smooth(seg(t, wo, b - .3)); z = lerp(1.05, 1.0, outc(seg(t, a, a + 6)))
    with xf(c, W / 2, H / 2, z, 0, px=W / 2, py=H / 2):
        c.drawRect(skia.Rect.MakeLTRB(-100, -100, W + 100, gy), P(shader=lgrad((0, 0), (0, gy), [(.045, .055, .07), (.11, .13, .15)]))); r = np.random.default_rng(8); x = -80
        while x < W + 100: w = r.uniform(90, 210); h = r.uniform(120, 420); c.drawRect(skia.Rect.MakeXYWH(x, gy - h, w - 4, h), P(mix((.060, .070, .084), (.10, .115, .13), r.random()))); x += w
        for i in range(60): u = (t * 1.5 + h1(i, 1)) % 1; xx = h1(i, 2) * W; c.drawLine(xx - 10 * u, -30 + 360 * u, xx - 10 * u - 5, -30 + 360 * u + 26, P(INK, .10, 1.2))
        c.drawRect(skia.Rect.MakeLTRB(-100, gy, W + 100, H + 200), P(shader=lgrad((0, gy), (0, H), [(.125, .105, .092), (.050, .044, .042)]))); c.drawRect(skia.Rect.MakeLTRB(-100, gy, W + 100, gy + 14), P((.17, .175, .18))); [circle(c, h1(i, 5) * W, gy + 30 + h1(i, 6) * 700, 2 + 5 * h1(i, 7), (.19, .16, .14), .5) for i in range(150)]
        ty, by = 500, 900; tun = skia.RRect.MakeRectXY(skia.Rect.MakeLTRB(-300, ty, W + 300, by), 60, 60); c.drawRRect(tun, P(mix((.17, .175, .18), (0, 0, 0), .25))); inn = skia.Rect.MakeLTRB(-300, ty + 18, W + 300, by - 14); c.drawRect(inn, P(shader=lgrad((0, ty), (0, by), [(.058, .064, .074), (.034, .038, .046)]))); lit = 1 - S(t, wo - .1, wo + .1)
        c.save(); c.clipRect(inn)
        for i in range(-1, 9): xx = i * 260 + 60; c.drawRect(skia.Rect.MakeXYWH(xx, ty, 20, by - ty), P((.088, .095, .108))); c.drawRect(skia.Rect.MakeXYWH(xx + 90, ty + 34, 90, 6), P((1, .93, .78), .85 * lit)); glow(c, xx + 135, ty + 38, 170, (1, .85, .6), .26 * lit)
        for i in range(-2, 60): c.drawRect(skia.Rect.MakeXYWH(i * 36, by - 142 + 26, 34, 24), P((.62, .62, .56) if i % 9 else (.55, .30, .20), .16 + .10 * lit)) if i < 27 else None
        c.drawRect(skia.Rect.MakeLTRB(-300, by - 118, 960, by), P((.105, .112, .125))); c.drawRect(skia.Rect.MakeLTRB(-300, by - 118, 960, by - 110), P((.86, .68, .25), .75)); c.drawRect(skia.Rect.MakeLTRB(960, by - 34, W + 300, by - 28), P((.36, .38, .41)))
        tx = 1010; c.drawRoundRect(skia.Rect.MakeXYWH(tx, by - 292, 1400, 246), 16, 16, P(shader=lgrad((0, by - 292), (0, by - 46), [(.50, .53, .55), (.28, .30, .33)]))); [c.drawRect(skia.Rect.MakeXYWH(tx, q, 1400, 5), P((.20, .22, .25))) for q in (by - 120, by - 104)]; [c.drawRoundRect(skia.Rect.MakeXYWH(tx + 60 + i * 150, by - 246, 104, 84), 8, 8, P(mix((.07, .085, .10), (.95, .82, .56), .80 * lit))) for i in range(8)]; [circle(c, tx + 130 + i * 90 + (i // 2) * 160, by - 38, 24, (.14, .15, .17)) for i in range(8)]; circle(c, tx + 34, by - 200, 15, (.75, .30, .18))
        lv = lerp(by - 24, ty + 58, rise); pts = [(-300, H)] + [(-300 + i * 20, lv + 4 * math.sin(i * .35 + t * 1.8) + 3 * math.sin(i * .13 - t * 1.1)) for i in range(130)] + [(W + 300, H)]; pa = poly(pts, True); c.drawPath(pa, P(shader=lgrad((0, lv), (0, by), [((.24, .46, .54), .66), ((.06, .15, .20), .90)]))); c.drawPath(poly(pts[1:-1]), P((.72, .90, .95), .65, 2)); c.restore()
        for i, xx in enumerate((250, 660)):                              # pumps
            on = lit; sp = t * 9 if t < wo else wo * 9 + 9 * .8 * (1 - math.exp(-(t - wo) / .8)); c.drawLine(xx, by - 10, xx, gy, P((.36, .40, .43), 1, 15)); c.drawLine(xx, by - 10, xx, gy, P(mix((.18, .24, .28), COLD, .75 * on), 1, 8)); yy = 440; circle(c, xx, yy, 44, (.10, .115, .13)); circle(c, xx, yy, 44, INK, .85, 3); [c.drawLine(xx, yy, xx + 32 * math.cos(sp + q * 1.571), yy + 32 * math.sin(sp + q * 1.571), P(mix((.45, .3, .25), INK, on), 1, 5)) for q in range(4)]
            for j in range(9): u = (t * .8 + j / 9) % 1; circle(c, xx, lerp(by - 20, gy + 6, u), 3, (.85, .96, 1), .85 * on)
    n = 13e6 * outc(seg(t, ng, ng + 1.4)); al = S(t, ng, ng + .5) * (1 - S(t, wo + .2, wo + .8)); text(c, f"{round(n, -5):,.0f}", 1790, 112, 72, 200, INK, al, "r"); text(c, "gallons a day", 1790, 150, 22, 400, INK, .7 * al, "r"); al = S(t, wo + .7, wo + 1.2); text(c, f"day {1 + 4 * rise:.0f}", 1790, 128, 78, 200, EMBER, al, "r")

# ============================================================ the reactors
_np = np.array([v for v in NPP]); _nx, _ny = geo.flat(_np[:, 0], _np[:, 1])
@scene(T.s("w8") - .5, T.w("w9", "When") + .1, .8, .7)
def plants(c, t):
    a, b = T.s("w8") - .5, T.w("w9", "When") + .1; backdrop(c, .7); f = T.w("w9", "four") - 1.1; z = lerp(1.05, 1.0, seg(t, a, b))
    with xf(c, W / 2, H / 2, z, 0, px=W / 2, py=H / 2 + 20):
        dots(c, np.stack(geo.flat(geo.FD[0], geo.FD[1]), 1), 3.0, INK, .17); o = np.argsort(np.hypot(_nx - 1000, _ny - 330))
        for r_, i in enumerate(o):
            q = f + 2.0 * r_ / len(o); k = S(t, q, q + .3)
            if k > 0: x, y = float(_nx[i]), float(_ny[i]); glow(c, x, y, 40, EMBER, .16 * k); circle(c, x, y, 4.6, EMBER, k); u = clamp((t - q) / .9); circle(c, x, y, 5 + 32 * u, EMBER, .7 * (1 - u) * k, 1.6)
    text(c, f"{437 * outc(seg(t, f, f + 2.2)):.0f}", W / 2, 990, 84, 200, INK, S(t, f, f + .4)); label(c, "reactors in operation", W / 2, 1028, t, f + .3, 1e9, 18)
def tower(c, x, y, s, col, a=1.0, st=0.0, t=0.0):
    p = skia.Path(); p.moveTo(x - 150 * s, y); p.cubicTo(x - 105 * s, y - 150 * s, x - 86 * s, y - 250 * s, x - 104 * s, y - 380 * s); p.lineTo(x + 104 * s, y - 380 * s); p.cubicTo(x + 86 * s, y - 250 * s, x + 105 * s, y - 150 * s, x + 150 * s, y); p.close(); c.drawPath(p, P(shader=lgrad((x - 150 * s, 0), (x + 150 * s, 0), [mix(col, (1, 1, 1), .16), col, mix(col, (0, 0, 0), .35)]), a=a)); c.drawOval(skia.Rect.MakeLTRB(x - 104 * s, y - 392 * s, x + 104 * s, y - 368 * s), P(mix(col, (0, 0, 0), .5), a))
    if st > .01: [circle(c, x + 60 * s * math.sin(i * 1.7 + t * .3) * u + 190 * s * u * u, y - 390 * s - 420 * s * u, (60 + 150 * u) * s, (.80, .83, .85), .10 * st * (1 - u) * S(u, 0, .1), blur=22 * s) for i, u in ((i, (t * .07 + i / 16) % 1) for i in range(16))]
@scene(T.w("w9", "When") - .5, T.s("w11") + .1, .8, .8)
def cooling(c, t):
    """Fuel, water, diesel: seven days."""
    a, b = T.w("w9", "When") - .5, T.s("w11") + .1; di = T.w("w9", "diesel") - .4; sv = T.w("w9", "seven") - .3; bo = T.w("w10", "boil") - .6; me = T.w("w10", "melt") - .3; t1 = T.s("w10") - .1; day = 7 * smooth(seg(t, sv + .2, t1)); L_ = 1 - .80 * smooth(seg(t, t1, me + .4)); on = 1 - S(t, t1 - .1, t1 + .1); heat = S(t, t1 + .2, me); c.drawPaint(P(shader=lgrad((0, 0), (0, H), [(.030, .036, .048), (.060, .062, .070)]))); g = 900; tower(c, 250, g, 1.25, (.13, .145, .165), 1, .0, t); tower(c, 560, g, .92, (.105, .118, .138), 1, 0, t); z = lerp(1.0, 1.06, seg(t, a, b))
    with xf(c, W / 2, H / 2, z, 0, px=1000, py=H / 2 + 60):
        c.drawRect(skia.Rect.MakeLTRB(-200, g, W + 200, H + 200), P((.036, .040, .047))); x, w = 1010, 440; p = skia.Path(); p.moveTo(x - w / 2, g); p.lineTo(x - w / 2, g - 420); p.arcTo(skia.Rect.MakeLTRB(x - w / 2, g - 640, x + w / 2, g - 200), 180, 180, False); p.lineTo(x + w / 2, g); p.close(); c.drawPath(p, P((.17, .185, .205))); q = skia.Path(); q.moveTo(x - w / 2 + 26, g - 4); q.lineTo(x - w / 2 + 26, g - 420); q.arcTo(skia.Rect.MakeLTRB(x - w / 2 + 26, g - 614, x + w / 2 - 26, g - 226), 180, 180, False); q.lineTo(x + w / 2 - 26, g - 4); q.close(); c.drawPath(q, P((.042, .050, .062)))
        v = skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x - 100, g - 440, 200, 400), 96, 90); c.drawRRect(v, P((.10, .115, .135))); c.save(); c.clipRRect(v, True); lv = g - 50 - 330 * L_; pts = [(x - 120, H)] + [(x - 120 + i * 8, lv + (2 + 5 * heat) * math.sin(i * .8 + t * (3 + 9 * heat))) for i in range(31)] + [(x + 120, H)]; c.drawPath(poly(pts, True), P(shader=lgrad((0, lv), (0, g), [mix((.36, .64, .76), (.85, .55, .35), .5 * heat), mix((.12, .30, .42), (.55, .22, .10), .6 * heat)])))
        for i in range(34): u = (t * (.5 + .7 * h1(i, 1)) + h1(i, 2)) % 1; circle(c, x + (h1(i, 3) - .5) * 150, lerp(g - 60, lv, u), 2 + 6 * h1(i, 4) * u, (.95, .97, 1), .6 * heat * (L_ > .22))
        hot = S(t, bo, me + .5)
        for i in range(9): xx = x - 60 + i * 15; c.drawRect(skia.Rect.MakeXYWH(xx - 4, g - 236, 8, 180), P(mix(mix((.72, .70, .60), EMBER, hot * .9), GOLD, .5 * hot))); 
        glow(c, x, g - 150, 330, EMBER, (.10 + .85 * hot)); c.restore(); c.drawRRect(v, P(INK, .75, 2.6)); [steam(c, x + q_, g - 440, 150, t, 1.6 * heat, 40) for q_ in (-40, 40)]
        k = S(t, di - .2, di + .5); gx = 1560; 
        pipe = poly([(x + 100, g - 120), (1300, g - 120), (1300, g - 70), (gx - 100, g - 70)]); c.drawPath(pipe, P((.30, .34, .38), 1, 15, cap=False)); c.drawPath(pipe, P(mix((.10, .12, .14), COLD, .75 * on * k), 1, 8, cap=False)); m = skia.PathMeasure(pipe, False); Ln = m.getLength(); [circle(c, *(lambda s_: (s_.x(), s_.y()))(m.getPosTan(Ln * (1 - (t * .5 + j / 10) % 1))[0]), 3.2, (.9, .97, 1), .9 * on * k) for j in range(10)]
        with layer(c, .25 + .75 * k):
            jx = 1.6 * math.sin(t * 50) * on; c.drawRoundRect(skia.Rect.MakeXYWH(gx - 100 + jx, g - 126, 214, 122), 8, 8, P(mix((.22, .24, .26), (.62, .40, .16), on))); [c.drawRect(skia.Rect.MakeXYWH(gx - 84 + jx + i * 17, g - 106, 8, 60), P((.05, .055, .06), .7)) for i in range(7)]; c.drawRect(skia.Rect.MakeXYWH(gx + 60 + jx, g - 170, 16, 46), P((.25, .27, .30))); [circle(c, gx + 68 + 26 * u + 10 * math.sin(u * 5 + i), g - 176 - 110 * u, 8 + 24 * u, (.42, .42, .42), .28 * on * (1 - u), blur=5) for i, u in ((i, (t * .6 + i / 6) % 1) for i in range(6))]; tk = skia.Rect.MakeXYWH(gx + 150, g - 210, 110, 206); c.drawRoundRect(tk, 10, 10, P((.12, .135, .15))); fr = 1 - day / 7; c.save(); c.clipRRect(skia.RRect.MakeRectXY(tk, 10, 10), True); c.drawRect(skia.Rect.MakeLTRB(gx + 150, g - 4 - 206 * fr, gx + 260, g), P(shader=lgrad((0, g - 210), (0, g), [(.95, .66, .28), (.60, .32, .10)]))); c.restore(); c.drawRoundRect(tk, 10, 10, P(INK, .75, 2.4)); c.drawLine(gx + 114, g - 40, gx + 150, g - 40, P((.35, .38, .40), 1, 8))
        text(c, "diesel", gx + 80, g + 44, 24, 400, INK, .8 * k); text(c, "fuel", x, g + 44, 24, 400, INK, .8 * S(t, a + .4, a + 1))
        for i in range(7): xx = gx - 92 + i * 52; r_ = skia.Rect.MakeXYWH(xx, g - 330, 42, 42); s_ = S(t, sv - .3 + i * .05, sv + .1 + i * .05); c.drawRoundRect(r_, 6, 6, P(INK, .5 * s_, 1.8)); c.drawRoundRect(r_, 6, 6, P(GOLD, .95 * s_ * clamp(i + 1 - day))) 
        text(c, "7 days", gx + 80, g - 356, 34, 300, INK, S(t, sv, sv + .4))

@scene(T.s("w11") - .6, T.s("d1") - .2, .8, .9)
def wind(c, t):
    """Which way the wind blows."""
    a, b = T.s("w11") - .6, T.s("d1") - .2; c.drawRect(skia.Rect.MakeWH(W, H), P((.028, .034, .042))); x, y = 760, 560; wv = T.w("w11", "wind") - .8; an = lerp(-.30, .42, smoother(seg(t, wv, wv + 2.0))) + .05 * math.sin(t * .8); r = np.random.default_rng(3); z = lerp(1.08, 1, seg(t, a, b))
    with xf(c, W / 2, H / 2, z, 0, px=W / 2, py=H / 2):
        for i in range(10): cx, cy = r.uniform(0, W), r.uniform(0, H); [c.drawPath(smooth_path([(cx + (50 + 46 * j) * (1 + .22 * math.sin(3 * e + i)) * math.cos(e) * 1.5, cy + (50 + 46 * j) * (1 + .22 * math.sin(2 * e + i)) * math.sin(e)) for e in np.linspace(0, 2 * math.pi, 22, endpoint=False)], True), P(INK, .055, 1.3)) for j in range(6)]
        riv = smooth_path([(-60, 300), (300, 380), (620, 640), (900, 700), (1300, 640), (1700, 820), (2000, 860)]); c.drawPath(riv, P((.11, .17, .20), 1, 22)); [c.drawPath(smooth_path(q), P((.17, .19, .21), 1, 5)) for q in ([(200, 1200), (560, 800), (760, 560), (900, 300), (1300, -60)], [(-60, 800), (500, 860), (1100, 820), (2000, 420)])]
        m = 1200; seed = np.random.default_rng(9); u = (seed.random(m) + t * .06) % 1; v = seed.normal(0, 1, m); L_ = 1250 * u; sp = 22 + 200 * u ** 1.15; px = x + L_ * math.cos(an) - v * sp * math.sin(an); py = y + L_ * math.sin(an) + v * sp * math.cos(an); e = (1 - u) * S(t, a + .5, a + 1.8); [dots(c, np.stack([px[s], py[s]], 1), 2.0 + 3.6 * q, mix(EMBER, (.5, .24, .16), q), .60 * (1 - q)) for q, s in ((q_, (e > .05) & (u >= q_) & (u < q_ + .2)) for q_ in (0, .2, .4, .6))]
        glow(c, x, y, 220, EMBER, .5); 
        for i in range(3): e_ = math.radians(-90 + i * 120 + 0); p = skia.Path(); p.moveTo(x, y); p.arcTo(skia.Rect.MakeLTRB(x - 26, y - 26, x + 26, y + 26), -120 + i * 120, 60, False); p.close(); c.drawPath(p, P(EMBER))
        circle(c, x, y, 6, (.03, .035, .04)); circle(c, x, y, 34, EMBER, 1, 2.4)
        lv = T.w("w11", "leave") - .3; k = smooth(seg(t, lv, b + 1)); q0 = (560, 700); qx, qy = lerp(q0[0], 150, k), lerp(q0[1], 940, k); line(c, q0[0], q0[1], qx, qy, INK, .75, 2, 1, (4, 9)); glow(c, qx, qy, 70, INK, .5); circle(c, qx, qy, 8, INK); text(c, "you", qx + 20, qy + 6, 24, 400, INK, .95, "l")
    ax, ay = 1660, 210; k = S(t, wv, wv + .6); circle(c, ax, ay, 92, INK, .5 * k, 1.8); 
    with xf(c, ax, ay, 1, math.degrees(an)): c.drawPath(poly([(74, 0), (30, -20), (38, 0), (30, 20)], True), P(EMBER, k)); line(c, -70, 0, 40, 0, EMBER, k, 3.2)
    text(c, "N", ax, ay - 106, 22, 500, INK, .8 * k); label(c, "wind", ax, ay + 128, t, wv + .1, 1e9, 17)

# ============================================================ the dogs
def flat_(c, x, y, w, h, seed, t, dogk=1.0, light=0.0, look_=0.0, bark=0.0, open_=0.0):
    """A hallway door seen from the side: outside on the left, a dog waiting on the right."""
@scene(T.s("d1") - .4, T.s("d3") + .1, 1.0, .9)
def barking(c, t):
    a, b = T.s("d1") - .4, T.s("d3") + .1; dg = T.w("d2", "dogs") - .1; p = SKY["night"]; z = lerp(1.12, 1.0, smooth(seg(t, a, b)))
    with xf(c, W / 2, 700, z, 0, px=W / 2, py=700):
        c.drawRect(skia.Rect.MakeLTRB(-300, -300, W + 300, H + 300), P((.010, .014, .021))); street(c, dict(p, near=(.028, .036, .050), far=(.060, .078, .105), glass=(.050, .066, .090)), 5200, lamps=0.0, skyfn=lambda: night_sky(c, 300 + .3 * t, 55, 560, 190, 42, .55, .8, t, top=None), rows=(2, 1, 0)); r = np.random.default_rng(2)
        for i in range(46):
            x, y = 40 + r.random() * (W - 80), 250 + r.random() * 500; q = r.integers(0, 6) * .9 + r.random() * 1.4; first = a + 1.0 + (i / 46) * (T.s("d3") + 1 - a - 1.0) * .9; pr = 1.7 + r.random() * 1.4
            if t > first:
                u = ((t - first) % pr) / .85
                if u < 1: kk = (1 - u) * (.55 + .45 * (t > dg)); circle(c, x, y, 5 + 58 * outc(u), EMBER, .75 * kk, 2); circle(c, x, y, 4, EMBER, kk)
        person(c, 960, 902, 170, (.018, .022, .030), top=mix(EMBER, (0, 0, 0), .25), rim=((.5, .62, .8), .25), gaze=.12)
def hall(c, x, y, w, h, seed, t, dogpose="sit", light=.5, op=0.0, bk=0.0, whole=True, wag=0.0, dogx=0.0):
    """One home behind its front door, cut open: the dog is just inside."""
    c.drawRect(skia.Rect.MakeXYWH(x, y - h, w, h), P(shader=rgrad((x + w * .62, y - h * .5), w * .8, [mix((.075, .078, .09), (.46, .32, .19), light), mix((.030, .032, .040), (.13, .10, .085), light)]))); wall = (.022, .025, .032); c.drawRect(skia.Rect.MakeXYWH(x - 4, y - h - 10, w + 8, 12), P(wall)); c.drawRect(skia.Rect.MakeXYWH(x - 4, y - 3, w + 8, 14), P(wall)); c.drawRect(skia.Rect.MakeXYWH(x + w - 5, y - h, 12, h), P(wall)); q = h1(seed, 1)
    if q < .5: c.drawRect(skia.Rect.MakeXYWH(x + w * .70, y - h * .82, w * .16, h * .22), P((.10, .09, .085))); 
    else: c.drawRect(skia.Rect.MakeXYWH(x + w * .60, y - h * .74, w * .30, 5), P((.10, .09, .085))); [c.drawRect(skia.Rect.MakeXYWH(x + w * (.63 + .08 * i), y - h * .74, 3, h * (.24 + .08 * h1(seed, i))), P((.10, .09, .085))) for i in range(3)]
    c.drawRect(skia.Rect.MakeXYWH(x - 7, y - h, 14, h * .10), P(wall)); dh = h * .90; c.save(); c.translate(x, y); c.scale(max(.10, op), 1); c.drawRect(skia.Rect.MakeXYWH(-7 / max(.1, max(op, .1)) * .1 * 10 if False else -7, -dh, 14 + 150 * op, dh), P((.42, .22, .13) if op > 0 else (.20, .13, .095))); c.restore()
    dog(c, x + w * .42 + dogx, y - 4, h * .34 * lerp(.72, 1.12, h1(seed, 4)), mix((.05, .042, .040), (.16, .10, .07), h1(seed, 6) * light), pose=dogpose, face=-1, wag=wag, light=(x + w * .65, y - h * .7, 300, .35 * light), look=.16 * h1(seed, 9) + .16 * bk)
@scene(T.s("d3") - .5, T.s("d4") + .1, .9, .8)
def waiting(c, t):
    a, b = T.s("d3") - .5, T.s("d4") + .1; bh = T.w("d3", "behind") - .7; c.drawPaint(P((.018, .021, .027))); k = smooth(seg(t, a, b)); al = S(t, bh, bh + .9)
    if al < 1:
        with layer(c, 1 - al):                                        # a billion of them
            backdrop(c, .7); f = T.w("d3", "billion") - .5; n = 1000; i = np.arange(n); X = W / 2 + (i % 50 - 24.5) * 32; Y = 300 + (i // 50) * 27; m = T.w("d3", "Most") - .2; ow = (_rdog < .22); s = i < n * outc(seg(t, f - .3, f + 1.3)); mm = S(t, m, m + .8)
            dots(c, np.stack([X, Y], 1)[s & ~ow], 5.2, INK, lerp(.75, .32, mm)); dots(c, np.stack([X, Y], 1)[s & ow], 5.2, mix(INK, EMBER, mm), lerp(.75, 1, mm)); label(c, "1 dot = 1 million dogs", W / 2, 930, t, f, 1e9, 18); reveal(c, "with a home", W / 2, 230, t, m + .9, 1e9, 32, 300, EMBER)
    if al > 0:
        with layer(c, al):
            cam = lerp(0, 330, seg(t, bh, b))
            with xf(c, W / 2, H / 2, 1.0, 0, px=W / 2, py=H / 2):
                for j in range(2):
                    for i in range(5): sd = i + 10 * j; hall(c, 90 + i * 480 - cam + 120 * j, 500 + 430 * j, 400, 330, sd, t, ("sit", "stand", "lie", "sit", "stand")[(i + j * 2) % 5], .32 + .42 * h1(sd, 3), bk=.6 * abs(math.sin(t * 2 + sd)) * (h1(sd, 5) > .5), wag=.0)
_rdog = np.random.default_rng(5).random(1000)
def door(c, x, y, w, h, op=0.0, col=(.16, .15, .15), a=1.0):
    c.drawRect(skia.Rect.MakeXYWH(x - w / 2, y - h, w, h), P(mix((.012, .013, .017), (1, .74, .42), .92 * op), a))
    if op > .02: glow(c, x, y - h / 2, h * 1.1, GOLD, .28 * op * a)
    q = w * (1 - .78 * op); c.drawPath(poly([(x - w / 2, y - h), (x - w / 2 + q, y - h - 0 + h * .05 * op), (x - w / 2 + q, y - h * .05 * op), (x - w / 2, y)], True), P(mix(col, (0, 0, 0), .35 * op), a)); [c.drawRect(skia.Rect.MakeXYWH(x - w / 2 + q * .18, y - h * yy, q * .64, h * .30), P(mix(col, (0, 0, 0), .28), a)) for yy in (.92, .46)] if op < .5 else None; circle(c, x - w / 2 + q * .88, y - h * .48, w * .035, GOLD, .8 * a)
@scene(T.s("d4") - .5, T.s("d5") + .15, .8, .7)
def doors(c, t):
    a, b = T.s("d4") - .5, T.s("d5") + .15; wk = T.w("d4", "week") - 1.0; en = T.w("d4", "enough") - .4; c.drawPaint(P((.024, .027, .034))); z = lerp(1.35, .20, smoother(seg(t, a + .3, b - .8))); nx, ny = 23, 13; r = np.random.default_rng(7); O = r.random((ny * 2 + 1, nx * 2 + 1)); px, py = W / 2, H / 2 + 70
    with xf(c, W / 2, H / 2, z, 0, px=px, py=py):
        vx, vy = W / 2 / z, H / 2 / z
        for j in range(-ny, ny + 1):
            for i in range(-nx, nx + 1):
                x, y = px + i * 190, py + 170 + j * 330
                if abs(x - px) > vx + 120 or abs(y - 150 - py) > vy + 220: continue
                q = O[j + ny, i + nx]; d = math.hypot(i, j); o = S(t, a + .6 + d * .30 + q * 2, a + 1.0 + d * .30 + q * 2) * (q < .035) if (i, j) != (0, 0) else 0
                if z > .34 or o > 0: door(c, x, y, 108, 226, o, mix((.13, .14, .16), (.24, .17, .14), h1(i, j)))
                else: c.drawRect(skia.Rect.MakeXYWH(x - 54, y - 226, 108, 226), P(mix((.13, .14, .16), (.24, .17, .14), h1(i, j))))
            y = py + 170 + j * 330
            if abs(y - py) < vy + 60: c.drawRect(skia.Rect.MakeLTRB(px - vx - 50, y, px + vx + 50, y + 8 / max(z, .4)), P((.050, .055, .066)))
        person(c, px + 96, py + 172, 172, (.05, .055, .065), face=-1, pose="stand", light=(px, py, 300, .1))

# ============================================================ one of them
_md = T.s("d5") - .25
@scene(_md, T.e("d5") + 4.0, .6, 1.1)
def oneopen(c, t):
    """The door, the dog, and then the two of you."""
    a, b = _md, T.e("d5") + 4.0; op = T.w("d5", "open") - .15; o = outc(seg(t, op, op + .9)); c.drawPaint(P((.020, .023, .030))); z = lerp(1.0, 1.13, smooth(seg(t, a, b))); gy = 880; x0 = 980; L_ = .15 + .85 * o; run = op + 1.35; hit = run + 1.05
    with xf(c, W / 2, 700, z, 0, px=960, py=740):
        c.drawRect(skia.Rect.MakeLTRB(-300, gy, W + 300, H + 300), P(shader=lgrad((0, gy), (0, H), [(.050, .052, .060), (.020, .022, .027)]))); w, h = 760, 470; c.drawRect(skia.Rect.MakeXYWH(x0, gy - h, w, h), P(shader=rgrad((x0 + 400, gy - 330), 560, [mix((.05, .05, .06), (.72, .46, .23), L_), mix((.03, .032, .04), (.20, .135, .095), L_)]))); wl = (.035, .038, .048); c.drawRect(skia.Rect.MakeXYWH(x0 - 10, gy - h - 60, w + 40, 62), P(wl)); c.drawRect(skia.Rect.MakeXYWH(x0 + w, gy - h, 30, h), P(wl)); c.drawRect(skia.Rect.MakeXYWH(x0 - 10, gy - h, 20, h - 400), P(wl)); c.drawRect(skia.Rect.MakeXYWH(x0 + 30, gy - 3, 170, 5), P((.45, .28, .18)))
        c.drawLine(x0 + 400, gy - h, x0 + 400, gy - h + 60, P((.10, .07, .05), 1, 2)); circle(c, x0 + 400, gy - h + 70, 12, mix((.15, .12, .10), (1, .88, .62), L_)); glow(c, x0 + 400, gy - h + 70, 330, GOLD, .5 * L_); c.drawRect(skia.Rect.MakeXYWH(x0 + 560, gy - 300, 130, 5), P((.12, .085, .06))); [c.drawPath(smooth_path([(x0 + 580 + i * 34, gy - 298), (x0 + 570 + i * 34, gy - 220), (x0 + 596 + i * 34, gy - 170 + 14 * i), (x0 + 600 + i * 34, gy - 298)], True), P((.14, .10, .075))) for i in range(3)]
        c.drawPath(poly([(x0, gy - 400), (x0, gy), (x0 - 760, gy)], True), P(shader=lgrad((x0, 0), (x0 - 700, 0), [((1, .66, .34), .17 * o), ((1, .66, .34), 0)]), blur=6)); c.drawOval(skia.Rect.MakeLTRB(x0 - 640, gy - 12, x0 + 240, gy + 74), P(shader=rgrad((x0 - 90, gy + 28), 440, [((1, .62, .30), .34 * o), ((1, .62, .30), 0)])))
        dw = 150 * o; c.drawPath(poly([(x0 - 6, gy - 400), (x0 + 6 + dw, gy - 400 + 26 * o), (x0 + 6 + dw, gy - 0 + 20 * o), (x0 - 6, gy)], True), P((.38, .19, .11)))
        kn = smoother(seg(t, op + .7, op + 1.8)); yx = 690; lt = (x0 + 330, gy - 330, 900, .75 * o + .05); J = person(c, yx, gy + 16, 430, (.05, .05, .06), pose="stand", pose2="kneel", k2=kn, light=lt, h1_=(.24, .02), h2_=(.22, -.05))
        u = seg(t, run, hit); dx = lerp(x0 + 215, yx + 176, smooth(u)); gph = dgait(-(dx - x0), 178); run_ = S(u, 0, .12) * (1 - S(u, .88, 1)); 
        if t < run: dog(c, dx, gy + 6, 178, (.075, .055, .045), pose="sit", pose2="stand", k2=S(t, op + .35, op + .95), face=-1, wag=S(t, op + .5, op + 1), light=lt, look=.18, form=.6)
        else: dog(c, dx, gy + lerp(6, 14, u), 178, (.075, .055, .045), pose="stand", pose2="walk", k2=run_, ph=dgait(x0 + 215 - dx, 178), face=-1, wag=1.0, light=lt, look=.20 + .10 * math.sin(t * 5) * S(t, hit, hit + .3), form=.6)
@scene(T.e("d5") + 3.5, T.s("m1") - .2, .6, .6)
def card_year(c, t): t0 = T.e("d5") + 3.6; card(c, t, t0, T.s("m1") - .2, "THE FIRST YEAR", flat(.012), (0, .60, 1.2, 1.8, 2.4, 3.0, .27, .46, .87, 1.06, 1.47, 1.66, 2.07, 2.26, 2.67, 2.86))
