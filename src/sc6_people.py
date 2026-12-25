"""Other people: the village, the word for water, what you know and can't make, and what you carry."""
from world import *
from scenes import scene
from timeline import T
from icons import *
from sc4_day import ember, lit_person, organism
from sc5_week import smoke, daymark
import geo
V = dict(cloak=True, top=None, hair=True); _WHO = ("man", "woman", "elder", "woman", "man")

# ============================================================ the village
def house(c, x, y, w, h, wall, roof, door=0.0, ov=.13):
    c.drawRect(skia.Rect.MakeLTRB(x - w / 2, y - h * .46, x + w / 2, y), P(wall)); r = np.random.default_rng(int(x) % 97)
    for i in range(int(w / 26)): xx = x - w / 2 + 13 + i * 26; c.drawLine(xx, y - h * .46, xx, y, P(mix(wall, roof, .45), .7, 2.2))
    e = w * ov; q = skia.Path(); q.moveTo(x - w / 2 - e, y - h * .36); q.lineTo(x - w / 2 + e * .9, y - h); q.quadTo(x, y - h * 1.015, x + w / 2 - e * .9, y - h); q.lineTo(x + w / 2 + e, y - h * .36); q.quadTo(x, y - h * .39, x - w / 2 - e, y - h * .36); q.close(); c.drawPath(q, P(roof))
    for i in range(int(w / 7)): u = (i + .5) / int(w / 7); xx = lerp(x - w / 2 - e * .8, x + w / 2 + e * .8, u); c.drawLine(xx, y - h * .37 + r.uniform(-3, 7), xx + (x - xx) * .06, y - h * r.uniform(.46, .62), P(mix(roof, wall, .6), .45, 1.6))
    for s in (-1, 1): c.drawLine(x + s * (w / 2 - e * .5), y - h * 1.09, x + s * (w / 2 - e * 1.5), y - h * .94, P(roof, 1, 5))
    d = skia.Rect.MakeLTRB(x + w * .18, y - h * .36, x + w * .18 + 40, y); c.drawRect(d, P(mix(wall, (0, 0, 0), .55)))
    if door > 0: c.drawRect(d, P(mix(EMBER, GOLD, .35), door)); glow(c, x + w * .18 + 20, y - h * .15, 170, EMBER, .5 * door)
def village(c, p, t, a, cam=0.0, door=0.0, gy=812, sun=None, sm=1.0):
    L = land(); L.draw(c, p, cam=1700 + cam * .4, hor=620, t=t, sun=sun, sunr=52, near=False); L.strip(c, L.f3, p, .60, 1500, 250, .92, cam * .7, 1, .9); w1, r1 = mix(p["near"], p["far"], .46), mix(p["near"], p["far"], .30); w0, r0 = mix(p["near"], p["far"], .30), mix(p["near"], p["far"], .16); X = lambda x, z: x - cam * z
    c.drawRect(skia.Rect.MakeLTRB(-60, gy - 78, W + 60, H + 60), P(shader=lgrad((0, gy - 78), (0, H), [mix(p["near"], p["far"], .42), mix(p["near"], p["far"], .10)])))
    house(c, X(1690, .8), gy - 62, 340, 190, w1, r1, door * .7); house(c, X(980, .8), gy - 66, 300, 176, w1, r1, 0); smoke(c, X(980, .8), gy - 236, 420, t, .55 * sm, mix(p["fog"], (1, 1, 1), .4), 3, 30, 120, 4)
    house(c, X(1370, .9), gy - 26, 430, 250, w0, r0, door); smoke(c, X(1350, .9), gy - 268, 470, t + 3, .6 * sm, mix(p["fog"], (1, 1, 1), .4), 3, 34, 140, 4)
    for i in range(15): xx = X(590 + i * 21, .95); c.drawLine(xx, gy - 24, xx + 2, gy - 74 - 7 * math.sin(i * 1.9), P(r0, 1, 6))
    c.drawLine(X(580, .95), gy - 54, X(900, .95), gy - 58, P(r0, 1, 4)); return mix(p["near"], p["far"], .03)
_A = [(1200, 158, "stand", -1), (1262, 166, "stand", -1), (1330, 152, "stand", -1), (1132, 150, "stand", -1), (1410, 160, "stand", -1), (1480, 150, "stand", -1), (1066, 162, "stand", -1), (1552, 164, "stand", -1), (1628, 148, "stand", -1), (1700, 158, "stand", -1)]
@scene(T.s("v1") - .5, T.s("v2") + .15, 1.0, .6)
def arrival2(c, t):
    a, b = T.s("v1") - .5, T.s("v2") + .15; p = lpal("morning", "late", .55); k = seg(t, a, b); dg, ch, ev = T.w("v1", "dogs") - .25, T.w("v1", "children") - .35, T.w("v1", "everybody") - .5; gy = 812; z = lerp(1.0, 1.12, smooth(k))
    with xf(c, 960, 720, z, 0, px=940, py=720):
        dk = village(c, p, t, a, cam=-30 + 40 * k, sun=(410, 250)); x0, wk = arrive(460, t, dg + .55, 105, 176)
        for i, (x1, h) in enumerate(((640, 66), (705, 58), (590, 62))):
            u = outc(seg(t, dg + i * .16, dg + 1.25 + i * .2)); x = lerp(1400 + i * 60, x1, u)
            if t > dg + i * .16 - .1: hop = abs(math.sin(t * 11 + i)) * 9 * (1 - u) + (3 * abs(math.sin(t * 6 + i * 2)) if u > .95 else 0); sil(c, ("dog1", "wolf3", "dog2")[i], x, gy + 6 + i * 5 - hop, h * .92, dk)
        for i, (x1, h) in enumerate(((812, 100), (872, 88), (936, 112), (990, 94))):
            u = outq(seg(t, ch + i * .12, ch + 1.7 + i * .16)); 
            if t > ch + i * .12: x = lerp(x1 + 250, x1, u); person(c, x, gy + 4 + (i % 2) * 8, h, dk, S(t, ch + i * .12, ch + i * .12 + .35), pose="walk", gait_="walk_brisk", ph=gait(x1 - x, h, "walk_brisk") + i, pose2="stand", k2=smooth(seg(u, .82, 1)), face=-1, who="child", cloak=True, top=None)
        for i, (x1, h, ps, f) in enumerate(_A):
            t0 = ev + (i * 7 % 10) * .11; u = outq(seg(t, t0, t0 + 1.35)); 
            if t > t0: x = x1 + 110 * (1 - u); person(c, x, gy + 2 + (i % 3) * 7, h, mix(dk, p["far"], .05 * (i % 3)), S(t, t0, t0 + .35), pose="walk", ph=gait(x1 - x, h) + i, pose2="stand", k2=smooth(seg(u, .82, 1)), face=f, who=_WHO[i % 5], cloak=True, top=None)
        person(c, x0, gy + 6, 176, mix(p["near"], p["far"], .08), **wk)

# ============================================================ see what they see
def dressed(c, x, y, h, body, shirt, a=1.0, k=1.0):
    """Front view of you in your jacket."""
    J = person(c, x, y, h, body, a, pose="front", turn=-math.pi / 2, top=mix(body, shirt, k), form=.8, seed=0, rim=(mix(GOLD, INK, .5), .55)); return J
    human(c, x, y, h, body, a); c.save(); c.translate(x, y); c.scale(h, h); c.clipPath(body_path(), skia.ClipOp.kIntersect, True); c.drawPath(poly([(-.3, -.862), (-.035, -.862), (0, -.835), (.035, -.862), (.3, -.862), (.3, -.640), (.108, -.640), (.106, -.455), (-.106, -.455), (-.108, -.640), (-.3, -.640)], True), P(shirt, a * k)); c.restore()
def robed(c, x, y, h, col, a=1.0, who="man"):
    person(c, x, y, h, col, a, pose="front", turn=-math.pi / 2, top=None, cloak=True, who=who, form=.8, seed=0, rim=(INK, .16)); return
    human(c, x, y, h, col, a); c.save(); c.translate(x, y); c.scale(h, h); q = skia.Path(); q.moveTo(-.05, -.855); q.quadTo(-.13, -.84, -.135, -.76); q.lineTo(-.165, -.22); q.quadTo(0, -.19, .165, -.22); q.lineTo(.135, -.76); q.quadTo(.13, -.84, .05, -.855); q.close(); c.drawPath(q, P(col, a)); c.drawOval(skia.Rect.MakeLTRB(-.060, -1.012, .060, -.85), P(col, a)); c.drawLine(-.142, -.50, .142, -.50, P(mix(col, INK, .16), a, .010)); c.restore()
@scene(T.s("v2") - .35, T.s("v3") + .15, .7, .7)
def strange(c, t):
    a, b = T.s("v2") - .35, T.s("v3") + .15; tl, ha, te, co = T.w("v2", "taller") - .4, T.w("v2", "hands") - .7, T.w("v2", "teeth") - .8, T.w("v2", "colour") - .35; hot = S(t, co, co + .8); backdrop(c, lerp(1, .5, hot)); x, y, h = W / 2, 1000, 850; k = S(t, a, a + .9)
    for i, (xx, r) in enumerate(((330, .885), (560, .925), (1360, .905), (1590, .87))): robed(c, xx, y, h * r, who=_WHO[i], col=mix(mix((.105, .115, .125), (.066, .072, .080), S(t, ha - .2, ha + .4)), (.045, .05, .056), hot), a=k)
    glow(c, x, y - h * .66, 620, EMBER, .60 * hot * (1 + .05 * math.sin(t * 3))); sh = mix((.36, .38, .40), EMBER, hot); J = dressed(c, x, y, h, mix((.15, .165, .18), (.10, .11, .12), hot), sh, k); hx, hy = J["LeftHandFinger1"]
    q = S(t, tl, tl + .4) * (1 - S(t, co - .3, co + .4)); line(c, 200, y - h, 1720, y - h, INK, .8 * q, 1.6, outc(seg(t, tl, tl + 1.1)), dash=(9, 9)); [line(c, xx, y - h, xx, y - h * r - 6, EMBER, .95 * q, 2, outc(seg(t, tl + .4 + i * .1, tl + 1.0 + i * .1))) for i, (xx, r) in enumerate(((330, .885), (560, .925), (1360, .905), (1590, .87)))]
    def call(cx, cy, r, tx, t0, side, dy=0):
        u = outc(seg(t, t0, t0 + .7)); al = S(t, t0, t0 + .3) * (1 - S(t, co - .3, co + .4)); circle(c, cx, cy, r * u, INK, .95 * al, 1.8); ex = cx + side * 200; line(c, cx + side * r * (.72 if dy else 1), cy + (r * .72 if dy else 0), ex, cy + dy, INK, .8 * al, 1.5, outc(seg(t, t0 + .3, t0 + .8))); reveal(c, tx, ex + side * 16, cy + dy + 10, t, t0 + .4, co + .4, 32, 300, INK, 1, "l" if side > 0 else "r")
    call(max(hx, 2 * x - hx), hy, 44, "soft hands", ha, 1, 96); call(x, y - .905 * h, 30, "every tooth", te, -1)
    if t > te: al = S(t, te, te + .4) * (1 - S(t, co - .3, co + .4)); [c.drawRoundRect(skia.Rect.MakeLTRB(x - 16 + i * 5.4, y - .905 * h - 5, x - 16 + i * 5.4 + 4.4, y - .905 * h + 5), 1.6, 1.6, P(INK, al)) for i in range(6)]
    label(c, "a colour that doesn’t exist yet", x, 118, t, co + .2, b - .2, 22, EMBER, 1)

# ============================================================ the word for water
_BR = [("water", "English", 0, 1), ("Wasser", "German", 33, 0), ("vatten", "Swedish", 66, 0), ("voda", "Russian", 98, 0), ("vanduo", "Lithuanian", 131, 0), ("udán", "Sanskrit", 164, 0), ("wātar", "Hittite", 196, 0), ("hýdōr", "Greek", 229, 0), ("ujë", "Albanian", 262, 0), ("uisce", "Irish", 296, 0), ("unda", "Latin, a wave", 328, 0)]
def region(c, k, a=1.0, rot=22, tilt=47.5, R=2350):
    geo.globe_dots(c, W / 2, H / 2, R, rot, tilt, INK, .20 * a, 2.0, 1); geo.globe_coast(c, W / 2, H / 2, R, rot, tilt, INK, .40 * a, 1.4); geo.globe_rivers(c, W / 2, H / 2, R, rot, tilt, COLD, .55 * a, 1.5)
def at(lon, lat, rot=22, tilt=47.5, R=2350): x, y, z = geo.ortho([lon], [lat], rot, tilt); return W / 2 + float(x[0]) * R, H / 2 - float(y[0]) * R
@scene(T.s("v3") - .4, T.w("v3", "their") + .1, .7, .6)
def nolanguage(c, t):
    a, b = T.s("v3") - .4, T.w("v3", "their") + .1; backdrop(c, .7); he = T.w("v3", "spoken") - .5; mp = S(t, T.w("v3", "language") - .5, T.w("v3", "language") + .7)
    reveal(c, "“Hello?”", W / 2, 560, t, a + .5, T.w("v3", "english") - .15, 78, 200, INK, 1)
    for i, (w, cue) in enumerate((("English", "english"), ("Latin", "latin"), ("Greek", "greek"))):
        q = T.w("v3", cue) - .1; x = W / 2 + (i - 1) * 440; f = 1 - mp; reveal(c, w, x, 560, t, q, 1e9, 78, 200, INK, f); s = outc(seg(t, q + .55, q + 1.0)); line(c, x - tw(w, 78, 200) / 2 - 16, 536, x + tw(w, 78, 200) / 2 + 16, 536, EMBER, .95 * f, 2.6, s)
    if mp > 0:
        with layer(c, mp):
            z = lerp(1.12, 1.0, outc(seg(t, he - 2, b)))
            with xf(c, W / 2, H / 2, z, 0, px=W / 2, py=H / 2):
                region(c, 1); x, y = at(39.5, 47.6); u = S(t, he, he + 1.0); r = np.random.default_rng(5); label(c, "Black Sea", *at(33.8, 43.0), t, he - .6, b, 15, COLD, .9)
                for i in range(90): xx, yy = r.normal(0, 150), r.normal(0, 52); m = S(t, he + .8 * r.random(), he + 1.2 + .8 * r.random()); circle(c, x + xx + 6 * math.sin(t * .5 + i), y + yy, 2.8, EMBER, .9 * m)
                glow(c, x, y, 300, EMBER, .35 * u); label(c, "herders", x, y - 130, t, he + .4, b, 20, EMBER, 1)
                X, Y = at(9.7, 48.2); circle(c, X, Y, 6, INK); circle(c, X, Y, 16 + 14 * ((t * .7) % 1), INK, .7 * (1 - (t * .7) % 1), 1.6); label(c, "you", X, Y - 34, t, he - .4, b, 18, INK, .95)
@scene(T.w("v3", "their") - .3, T.s("v4") + .15, .6, .7)
def wordtree(c, t):
    a, b = T.w("v3", "their") - .3, T.s("v4") + .15; backdrop(c, .95); cx, cy = W / 2, H / 2; wo = T.w("v3", "wódr") - .15; fi = T.w("v3", "five") - .3; al = T.w("v3", "understand") - .8; k = seg(t, fi, al + .2); z = lerp(1.22, 1.0, smoother(seg(t, fi - .3, al)))
    with xf(c, cx, cy, z, 0, px=cx, py=cy):
        r = np.random.default_rng(3)
        for i, (w, lg, an, me) in enumerate(_BR):
            q = math.radians(an - 90 + 0); R1, R2 = 118, 372; kk = outc(seg(k, .03 * i, .55 + .03 * i)); ex, ey = cx + 1.42 * R2 * math.cos(q), cy + R2 * math.sin(q); sx, sy = cx + 1.65 * R1 * math.cos(q), cy + R1 * .82 * math.sin(q); mx, my = (sx + ex) / 2 + 40 * math.cos(q + 1.4), (sy + ey) / 2 + 40 * math.sin(q + 1.4)
            hot = me * S(t, al, al + .6); dim = 1 - (0 if me else .62) * S(t, al, al + .6); path = skia.Path(); path.moveTo(sx, sy); path.quadTo(mx, my, lerp(sx, ex, .86), lerp(sy, ey, .86)); draw_on(c, path, kk, mix(INK, EMBER, hot), (.45 + .5 * hot) * dim, 1.6 + 1.4 * hot)
            for j in range(3): u = (t * .22 + j / 3 + i * .09) % 1; m = skia.PathMeasure(path, False); ps, _ = m.getPosTan(m.getLength() * u); circle(c, ps.x(), ps.y(), 2.1, mix(INK, EMBER, .3 + .7 * hot), .8 * kk * dim * math.sin(u * math.pi)) if kk > .98 else None
            t0 = fi + (al - fi) * (.42 + .035 * i); hy = 0; reveal(c, w, ex, ey + 6, t, t0, 1e9, 48 if me else 38, 300, mix(INK, EMBER, hot), dim, track=.03); label(c, lg, ex, ey + 38, t, t0 + .15, 1e9, 13, INK, .6 * dim)
        dq = seg(t, a + .2, wo)
        if dq < 1: icon(c, "drop", cx, cy - 6 + 8 * math.sin(t * 1.6), .9, outc(seg(dq, 0, .5)), COLD, .95 * (1 - S(dq, .85, 1)), 2.4, fill=.22)
        g = S(t, wo, wo + 1.0); glow(c, cx, cy, 330, COLD, .30 * g); u = (t - wo) / 3.2
        for i in range(3): v = u - i * .28; circle(c, cx, cy - 8, 60 + 330 * v, COLD, .5 * (1 - v), 1.5) if 0 < v < 1 else None
        reveal(c, "*wódr̥".replace("r̥", "r"), cx, cy + 22, t, wo, 1e9, 104, 200, INK, 1, track=.04, stag=.09, dur=1.2); label(c, "“water” · c. 3000 BC", cx, cy + 74, t, wo + .8, 1e9, 15, INK, .65)
@scene(T.s("v4") - .35, T.s("v5") + .1, .7, .8)
def lostword(c, t):
    a, b = T.s("v4") - .35, T.s("v5") + .1; backdrop(c, .6); th = T.w("v4", "thousand") - .8; go = T.w("v4", "gone") - .6; ns = T.w("v4", "sentence") - .8; f = S(t, go - 1.6, go - .5)
    with layer(c, 1 - .82 * f):
        region(c, 1); x, y = at(39.5, 47.6); X, Y = at(9.7, 48.2); r = np.random.default_rng(5); [circle(c, x + r.normal(0, 150), y + r.normal(0, 52), 2.8, EMBER, .8) for _ in range(90)]; glow(c, x, y, 300, EMBER, .3); p = skia.Path(); p.moveTo(X, Y); p.quadTo((X + x) / 2, min(Y, y) - 330, x - 130, y - 20); draw_on(c, p, IO(t, th - .4, th + 1.0), INK, .95, 2, dash=(10, 9)); circle(c, X, Y, 6, INK); label(c, "you", X, Y + 44, t, a + .2, go - .6, 18, INK, .95); kk = outc(seg(t, th - .2, th + 1.1)); text(c, f"{int(round(2100 * kk, -2)):,} km", (X + x) / 2, min(Y, y) - 200, 58, 200, INK, S(t, th - .2, th + .3))
    if f > 0:                                               # speech that leaves no trace
        r = np.random.default_rng(11); cy = 540; d = S(t, ns, b - .5); n = 0
        for row in range(3):
            xx = 480 + 40 * row
            while xx < 1440 - 60 * row:
                w = r.uniform(26, 120); hh = r.uniform(.4, 1); q = r.random(); m = S(t, go - .8 + (xx - 480) / 960 * .9 + row * .2, go - .3 + (xx - 480) / 960 * .9 + row * .2) * (1 - S(d, q * .7, q * .7 + .3)); yy = cy - 90 + row * 90 - 26 * S(d, q * .7, q * .7 + .3)
                nb = max(2, int(w / 9)); [line(c, xx + j * 9, yy - 17 * hh * abs(math.sin(j * 1.3 + row + xx)), xx + j * 9, yy + 17 * hh * abs(math.sin(j * 1.3 + row + xx)), INK, .9 * m, 2.6) for j in range(nb)]; xx += w + 30

# ============================================================ empty hands
@scene(T.s("v5") - .4, T.s("o1") + .3, .9, 1.0)
def hands(c, t):
    a, b = T.s("v5") - .4, T.s("o1") + .3; p = lpal("morning", "late", .75); k = seg(t, a, b); ha, si = T.w("v5", "show") - .2, T.w("v5", "sit") - .1; gy = 812; z = lerp(1.32, 1.50, smooth(k))
    with xf(c, W / 2, 600, z, 0, px=820, py=730):
        dk = village(c, p, t, a, cam=6 * (t - a), sun=(655, 402)); [person(c, x1 - 40, gy + 2 + (i % 3) * 7, h, mix(dk, p["far"], .05 * (i % 3)), pose="stand", face=f, who=_WHO[i % 5], **V) for i, (x1, h, ps, f) in enumerate(_A)]; [person(c, x, gy + 8, h, dk, pose="stand", face=-1, who="child", **V) for x, h in ((922, 100), (980, 112))]; sil(c, "dog1", 806, gy + 8, 58, dk)
        sq = seg(t, si - .1, si + 1.0); y = gy + 6; col = mix(p["near"], p["far"], .08)
        if sq <= 0: person(c, 560, y, 176, col, pose="stand", pose2="hands", k2=smooth(seg(t, ha, ha + .9)), turn=.75 - .85 * smooth(seg(t, ha - .2, ha + .9)))
        else: person(c, 560, y, 176, col, pose="hands", pose2="sit", k2=smooth(sq), turn=-.10)

# ============================================================ night fire, what do you have to offer
@scene(T.s("o1") - .5, T.s("o2") + .1, 1.0, .7)
def offer(c, t):
    a, b = T.s("o1") - .5, T.s("o2") + .1; p = lpal("blue", "night", .35); k = seg(t, a, b); gy = 830; z = lerp(1.18, 1.26, smooth(k)); fx = 960
    with xf(c, fx, 740, z, 0, px=fx, py=740):
        village(c, p, t, a, cam=0, door=.55, sm=.4); r = np.random.default_rng(2); c.drawOval(skia.Rect.MakeLTRB(fx - 640, gy - 90, fx + 640, gy + 150), P(shader=rgrad((fx, gy + 20), 620, [((.62, .27, .10), .50), ((.40, .15, .07), .22), ((.2, .08, .04), 0)], [0, .4, 1]))); fire(c, fx, gy + 18, 84, t)
        for i, (x, h, f) in enumerate(((700, 158, 1), (610, 150, 1), (1120, 150, -1), (1330, 160, -1), (1410, 146, -1))): lit_person(c, x, gy + 26 + (x % 3) * 6, h * 1.35, fx, gy - 40, body=(.035, .035, .042), R=560, rim=2.4, pose="sit", face=f, cloak=True, who=_WHO[(i + 1) % 5])
        person(c, 1225, gy + 34, 230, (.10, .058, .050), pose="sit", face=-1, top=mix(EMBER, (.30, .08, .03), .55), light=(fx, gy - 40, 560, .8), form=.8)

# ============================================================ what you know
def atom(c, x, y, r, t, col, a): [(c.save(), c.translate(x, y), c.rotate(i * 60 + 12), c.drawOval(skia.Rect.MakeLTRB(-r, -r * .36, r, r * .36), P(col, a, 2)), circle(c, r * math.cos(t * 2.4 + i * 2), r * .36 * math.sin(t * 2.4 + i * 2), 4.4, col, a), c.restore()) for i in range(3)]; circle(c, x, y, 7, col, a)
def solar(c, x, y, r, t, col, a): circle(c, x, y, r * .26, GOLD, a); glow(c, x, y, r * .8, GOLD, .4 * a); circle(c, x, y, r, col, .8 * a, 1.8); an = t * 1.1; circle(c, x + r * math.cos(an), y + r * math.sin(an), 7, COLD, a)
def bolt(c, x, y, r, t, col, a): q = poly([(x + .16 * r, y - r), (x - .56 * r, y + .12 * r), (x - .04 * r, y + .12 * r), (x - .20 * r, y + r), (x + .56 * r, y - .22 * r), (x + .06 * r, y - .22 * r)], True); c.drawPath(q, P(col, a, 2.4)); c.drawPath(q, P(GOLD, a * .5 * max(0, math.sin(t * 7)) ** 6))
def newworld(c, x, y, r, t, col, a): circle(c, x, y, r, col, .55 * a, 1.5); geo.globe_dots(c, x, y, r, -84 + 10 * math.sin(t * .4), 8, col, .95 * a, 1.35, 1)
@scene(T.s("o2") - .4, T.s("o3") + .15, .7, .6)
def knows(c, t):
    a, b = T.s("o2") - .4, T.s("o3") + .15; backdrop(c, 1.0); cx, cy = W / 2, 470; k = S(t, a, a + 1.0); y, h = 1620, 1330; IT = [(solar, T.w("o2", "earth") - .2, 82), (atom, T.w("o2", "atoms") - .2, 74), (bolt, T.w("o2", "electricity") - .2, 66), (newworld, T.w("o2", "continents") - .7, 86)]; P_ = []
    ed = T.w("o2", "educated") - .3
    for i in range(3): u = (t * .16 + i / 3) % 1; circle(c, cx, cy - 40, 170 + 520 * u, INK, .10 * k * (1 - u), 1.4)
    for i, (fn, t0, r) in enumerate(IT):
        m = outc(seg(t, t0, t0 + .9))
        if m <= 0: continue
        an = (t - a) * .20 + i * math.pi / 2 + 2.7; X, Y = cx + 590 * math.cos(an), cy + 40 + 190 * math.sin(an); d = math.sin(an); P_.append((d, fn, X, Y, r * (1 + .16 * d) * m, m * (.72 + .28 * d)))
    c.drawOval(skia.Rect.MakeLTRB(cx - 590, cy - 150, cx + 590, cy + 230), P(INK, .14 * k, 1.3)); P_.sort(key=lambda q: q[0])
    for d, fn, X, Y, r, al in P_:
        if d < 0: fn(c, X, Y, r, t, INK, al)
    dressed(c, cx, y, h, (.10, .112, .125), mix(EMBER, (.3, .1, .05), .10), k); glow(c, cx, cy - 170, 330, GOLD, .22 * S(t, ed, ed + .8))
    for d, fn, X, Y, r, al in P_:
        if d >= 0: fn(c, X, Y, r, t, INK, al)

# ============================================================ what it takes to make one phone
def _deps():
    """A radial tree: 1 object, then everything needed to make it, and everything needed to make that."""
    r = np.random.default_rng(14); lv = [[(0.0, 2 * np.pi, 0)]]; out = [(0, 0, 0, 0, 0)]; idx = [0]
    for d, mean in enumerate((8, 5.2, 4.0, 3.3, 2.6)):
        nl, ni = [], []
        for (a0, a1, _), pi in zip(lv[-1], idx):
            n = max(1 if d < 4 else 0, int(r.poisson(mean))) if d else 8; ws = r.uniform(.6, 1.4, n) if n else []; ws = np.cumsum(np.concatenate([[0], ws])) / np.sum(ws) if n else []
            for j in range(n):
                b0, b1 = lerp(a0, a1, ws[j]), lerp(a0, a1, ws[j + 1]); th = (b0 + b1) / 2; R = (150, 285, 420, 560, 700)[d] * r.uniform(.90, 1.10); out.append((R * math.cos(th), R * math.sin(th), pi, d + 1, r.random())); nl.append((b0, b1, 0)); ni.append(len(out) - 1)
        lv.append(nl); idx = ni
    return np.array(out)
DEP = cached("deps", _deps)
def phone_line(c, x, y, h, a, k=1.0, sep=0.0):
    """Phone in isometric layers; sep pulls them apart."""
    w = h * .48
    for i, (nm, col) in enumerate((("battery", INK), ("board", INK), ("wire", INK), ("glass", INK))):
        dy = (1.5 - i) * sep * 120; c.save(); c.translate(x, y + dy); s = seg(sep, 0, .5); m = skia.Matrix(); m.setAll(lerp(1, .87, s), lerp(0, -.87, s), 0, lerp(0, .34, s), lerp(1, .34, s), 0, 0, 0, 1); c.concat(m); rr = skia.RRect.MakeRectXY(skia.Rect.MakeLTRB(-w / 2, -h / 2, w / 2, h / 2), w * .15, w * .15); c.drawRRect(rr, P((.05, .055, .065), (.80 if i < 3 else .25) * a * k)); c.drawRRect(rr, P(col, .95 * a * k, 2))
        if sep > .02:
            q = P(INK, .7 * a * s, 1.5)
            if i == 0: c.drawRect(skia.Rect.MakeLTRB(-w * .3, -h * .28, w * .3, h * .3), q)
            if i == 1: [c.drawRect(skia.Rect.MakeXYWH(-w * .36 + (j % 3) * w * .26, -h * .4 + (j // 3) * h * .2, w * .18, h * .12), q) for j in range(12)]
            if i == 2: pp = skia.Path(); [(pp.moveTo(-w * .4, -h * .42 + j * h * .07), pp.lineTo(w * .1 * ((j * 3) % 4 - 1), -h * .42 + j * h * .07), pp.lineTo(w * .4, -h * .39 + j * h * .07)) for j in range(13)]; c.drawPath(pp, P(EMBER, .9 * a * s, 1.5))
        c.restore()
@scene(T.s("o3") - .35, T.s("o4") + .1, .6, .7)
def cantbuild(c, t):
    a, b = T.s("o3") - .35, T.s("o4") + .1; backdrop(c, .8); ph, gl, wi, fu, nb, ow = T.w("o3", "phone") - .4, T.w("o3", "glass") - .3, T.w("o3", "wire") - .3, T.w("o3", "furnace") - .3, T.w("o3", "nobody") - .3, T.w("o3", "own") - .3; cx, cy = W / 2, H / 2; sep = IO(t, gl - .9, gl + .3); col = S(t, fu, fu + .9); k = S(t, ph, ph + .7)
    if col < 1: phone_line(c, cx, cy, lerp(430, 40, col), (1 - col), k, sep * (1 - col))
    for w, t0, i in (("glass", gl, 3), ("wire", wi, 2)): y = cy + (1.5 - i) * 120; al = (1 - S(t, fu - .1, fu + .3)); line(c, cx + 210, y, cx + 360, y, INK, .7 * al, 1.5, outc(seg(t, t0, t0 + .4))); reveal(c, w, cx + 378, y + 10, t, t0 + .1, 1e9, 34, 300, INK, al, "l")
    g = seg(t, fu + .2, b - .2)
    if g > 0:
        z = lerp(1.55, .74, smooth(g)); rot = math.degrees(.10 * (t - fu)); dep = g ** .8 * 6.4
        with xf(c, cx, cy, z, rot):
            for d in range(1, 6):
                kk = clamp(dep - d + .2); m = DEP[:, 3] == d
                if kk <= 0: continue
                path = skia.Path(); Q = DEP[m]; par = DEP[Q[:, 2].astype(int)]; q = np.clip((kk * 1.35 - Q[:, 4] * .35), 0, 1); q = 1 - (1 - q) ** 3; ex, ey = par[:, 0] + (Q[:, 0] - par[:, 0]) * q, par[:, 1] + (Q[:, 1] - par[:, 1]) * q
                for x0, y0, x1, y1, u in zip(par[:, 0], par[:, 1], ex, ey, q):
                    if u > 0: path.moveTo(float(x0), float(y0)); path.lineTo(float(x1), float(y1))
                c.drawPath(path, P(INK, (.60, .42, .30, .22, .16)[d - 1], (2.2, 1.7, 1.3, 1.0, .9)[d - 1] / z ** .5)); on = q > .97; hot = Q[:, 4] > .93; dots(c, np.stack([ex, ey], 1)[on & ~hot], (6, 4.2, 3.1, 2.4, 1.9)[d - 1], INK, .92); dots(c, np.stack([ex, ey], 1)[on & hot], (6, 4.6, 3.6, 3.0, 2.5)[d - 1], EMBER, 1)
        circle(c, cx, cy, 13, GOLD, S(g, 0, .1)); glow(c, cx, cy, 120, EMBER, .7 * S(g, 0, .1)); n = int((DEP[:, 3] <= dep - .4).sum())
    for i, (w, r_) in enumerate((("a furnace", 0),)): label(c, w, cx, cy - 215, t, fu + .1, fu + 1.3, 18, INK, .9)

# ============================================================ standing on it
_tr = np.random.default_rng(21); _TW = [(_tr.uniform(-34, 34), _tr.uniform(150, 290) * (1 + .35 * i / 520), _tr.random(), _tr.uniform(-1, 1)) for i in range(520)]
_TL = [(1958, "the microchip"), (1879, "electric light"), (1712, "the steam engine"), (1450, "the printing press"), (850, "gunpowder"), (628, "zero"), (105, "paper"), (-600, "coins"), (-1200, "iron"), (-1900, "the alphabet"), (-2600, "the great pyramid")]
@scene(T.s("o4") - .35, T.s("o5") + .1, .7, .6)
def tower(c, t):
    a, b = T.s("o4") - .35, T.s("o5") + .1; c.drawPaint(P((.022, .025, .031))); st, en = T.w("o4", "standing") - .3, T.e("o4") + .15; HT = 3120.0; z = math.exp(lerp(math.log(2.3), math.log(.272), smoother(seg(t, a + .5, st + .6)))); van = seg(t, en, en + 1.7); fall = smoother(seg(t, en + .5, en + 1.9)); gy = 1000
    top = lerp(600, gy - HT * .272, smoother(seg(t, a + .5, st + .6))); Y = lambda v: top + v * z; cx = W / 2 - 120 * smoother(seg(t, a + .5, st + .6)) * (1 - fall); c.drawRect(skia.Rect.MakeLTRB(0, max(gy, Y(HT)), W, H), P((.034, .038, .046), S(z, 1.0, .4) if False else 1 - seg(z, .27, .8)))
    line(c, 0, max(gy, Y(HT)), W, max(gy, Y(HT)), INK, .35 * (1 - seg(z, .27, .8)), 1.4)
    for i, (ox, w, q, d) in enumerate(_TW):
        y = Y(i * 6); 
        if y > H + 20 or y < -20: continue
        g = seg(van, (1 - i / 520) * .55, (1 - i / 520) * .55 + .45)
        if g >= 1: continue
        hot = q > .965; col = EMBER if hot else mix((.30, .33, .37), INK, .75 * q); xx = cx + (ox + d * 900 * g ** 1.7) * z; al = (1 - g) * (.95 if hot else .55 + .4 * q); line(c, xx - w / 2 * z, y + 60 * g * z * d, xx + w / 2 * z, y + 60 * g * z * d, col, al, max(.9, 4.1 * z))
    fy = lerp(top - 2 * z, gy, fall ** 2.0); hh = lerp(170 * z, 88, S(z, .6, .27) if False else 1 - seg(z, .272, 1.2)); hh = max(hh, 88); person(c, cx, fy, hh, (.30, .33, .36), pose="stand", top=EMBER); glow(c, cx, fy - hh * .6, hh * 1.6, EMBER, .35)
    for yr, n in _TL:
        v = (2025 - yr) / 5025 * HT; y = Y(v); al = S(y, 40, 120) * (1 - S(y, 960, 1000)) * (1 - S(van, 0, .25)) * (1 - S(z, 1.2, 2.1)) * (S(abs(Y((2025 - 1958) / 5025 * HT) - y), 20, 32) if yr == 1879 else 1); x0 = cx + 210 * z + 26
        if al > .01 : line(c, x0, y, x0 + 34, y, INK, .5 * al, 1.3); text(c, n, x0 + 48, y + 7, 21, 300, INK, .95 * al, "l", .02); text(c, f"{yr}" if yr > 0 else f"{-yr} BC", cx - 210 * z - 30, y + 6, 16, 400, INK, .55 * al, "r", .06)

# ============================================================ the exception
@scene(T.s("o5") - .35, T.s("o7") + .15, .8, .7)
def boil(c, t):
    a, b = T.s("o5") - .35, T.s("o7") + .15; backdrop(c, .85); s0, bo, wa = T.s("o6"), T.w("o6", "boil") - .3, T.w("o6", "wash") - .3; k = S(t, a + .2, a + 1.4); up = IO(t, bo - .5, bo + .4)
    ember(c, W / 2, lerp(540, 640, up), lerp(11, 6, up), t, k * (1 - S(up, .7, 1))); one = 1 - S(t, bo - .5, bo); [circle(c, W / 2, 540, 60 + 330 * ((t * .25 + i / 3) % 1), EMBER, .32 * k * one * (1 - (t * .25 + i / 3) % 1), 1.5) for i in range(3)]
    x1, x2, y = 610, 1310, 500; m = S(t, bo, bo + .4); icon(c, "pot", x1, y, 1.65, seg(t, bo, bo + 1.1), INK, .95 * m, 2.6)
    if m > 0:
        fire(c, x1, y + 262, 62, t, m, sparks=False); r = np.random.default_rng(4)
        for i in range(24): u = (t * r.uniform(.6, 1.2) + r.random()) % 1; xx = x1 + r.uniform(-92, 92) * (1 - .25 * u); circle(c, xx, lerp(y + 118, y - 46, u), 2 + 6 * u, INK, .75 * m * S(t, bo + .6, bo + 1.2) * S(u, 0, .1) * (1 - S(u, .85, 1)), 1.6)
        for i in range(3): smoke(c, x1 - 46 + i * 46, y - 96, 210, t * 1.4 + i * 2, .5 * S(t, bo + .8, bo + 1.6), INK, 2, 15, 16, 2)
    n = S(t, wa, wa + .4); icon(c, "hand", x2 - 98, y + 26, 1.30, seg(t, wa, wa + 1.0), INK, .95 * n, 2.4, rot=8, flip=True); icon(c, "hand", x2 + 98, y + 26, 1.30, seg(t, wa + .1, wa + 1.1), INK, .95 * n, 2.4, rot=-8)
    if n > 0:
        r = np.random.default_rng(7)
        for i in range(46): u = (t * r.uniform(.9, 1.4) + r.random()) % 1; xx = x2 + r.uniform(-190, 190); line(c, xx, lerp(y - 190, y + 190, u), xx, lerp(y - 190, y + 190, u) + 22, COLD, .85 * n * S(u, 0, .1) * (1 - S(u, .8, 1)), 2.2)
    reveal(c, "Boil the water.", x1, 890, t, bo + .1, b, 58, 200, INK, 1); reveal(c, "Wash your hands.", x2, 890, t, wa + .1, b, 58, 200, INK, 1)

@scene(T.s("o7") - .35, T.s("x1") + .1, .7, .8)
def germtheory(c, t):
    a, b = T.s("o7") - .35, T.s("x1") + .1; backdrop(c, .8); y = 560; xs, xe = 220, 1700; go, an, wd = T.w("o7", "four") - .4, T.w("o7", "prove") - .5, T.w("o7", "word") - .6; X = lambda yr: lerp(xs, xe, (yr + 3000) / 4866); k = E(t, a + .1, .9); u = smoother(seg(t, go, an + .7)); f = 1 - S(t, wd - .2, wd + .5)
    with layer(c, max(.0, .15 + .85 * f)):
        line(c, xs, y, xe, y, INK, .28, 1.5, k); [line(c, X(q), y - (16 if q % 1000 == 0 else 8), X(q), y + (16 if q % 1000 == 0 else 8), INK, .5 * S(t, a + .2 + (q + 3000) / 4866 * .8, a + .5 + (q + 3000) / 4866 * .8), 1.4) for q in range(-3000, 1867, 200)]
        yr = -3000 + 4866 * u; line(c, xs, y, X(yr), y, EMBER, 1, 3.6); circle(c, xs, y, 9, INK); label(c, "you know it", xs, y - 44, t, a + .5, 1e9, 18, INK, .9, "l"); x = X(yr); glow(c, x, y, 90, EMBER, .7); circle(c, x, y, 7, GOLD); text(c, f"{abs(int(yr))}{' BC' if yr < 0 else ''}", clamp(x, 330, 1560), y + 92, 60, 200, INK, k, "c", 0); label(c, "germ theory", xe, y - 44, t, an + .5, 1e9, 18, EMBER, 1, "r"); label(c, "Pasteur · Koch", xe, y - 74, t, an + .7, 1e9, 14, INK, .6, "r")
        n = int(u * 200); r = np.random.default_rng(9); [line(c, xs + (xe - xs) * i / 200, y - 150, xs + (xe - xs) * i / 200, y - 150 - 8 - 20 * r.random(), INK, .5, 1.6) for i in range(n)]; label(c, "200 generations", (xs + xe) / 2, y - 206, t, go + .8, 1e9, 16, INK, .6)
    q = 1 - f
    if q > 0: c.drawRoundRect(skia.Rect.MakeLTRB(W / 2 - 190, 330, W / 2 + 190, 520), 44, 44, P((.05, .056, .066), q)); c.drawRoundRect(skia.Rect.MakeLTRB(W / 2 - 190, 330, W / 2 + 190, 520), 44, 44, P(INK, .95 * q, 2.2)); c.drawPath(poly([(W / 2 - 60, 519), (W / 2 - 84, 570), (W / 2 - 16, 519)]), P((.05, .056, .066), q)); c.drawPath(poly([(W / 2 - 60, 521), (W / 2 - 84, 570), (W / 2 - 16, 521)]), P(INK, .95 * q, 2.2)); [circle(c, W / 2 - 60 + i * 60, 426, 9 + 2 * math.sin(t * 4 - i), INK, q * (.35 + .65 * max(0, math.sin(t * 3.4 - i * .9)))) for i in range(3)]

# ============================================================ what you brought
@scene(T.s("x1") - .4, T.s("x2") + .1, .8, .6)
def carry(c, t):
    a, b = T.s("x1") - .4, T.s("x2") + .1; backdrop(c, .9); x, y, h = W / 2, 1010, 900; k = S(t, a, a + .9); so = T.w("x1", "something") - .3; dressed(c, x, y, h, (.17, .185, .205), mix(EMBER, (0, 0, 0), .18), k); r = np.random.default_rng(8); m = S(t, so, so + 1.6)
    for i in range(420):
        bx, by = r.normal(0, .050), -.80 + abs(r.normal(0, .10)); ph = r.uniform(0, 6.28); u = (t * r.uniform(.06, .16) + r.random()) % 1; an = r.uniform(0, 6.28); d = 60 + 520 * u * r.random(); xx = x + bx * h + math.cos(an) * d * u + 8 * math.sin(t + ph); yy = y + by * h - 40 * u + math.sin(an) * d * u * .7 + 8 * math.cos(t * .9 + ph); circle(c, xx, yy, r.uniform(1.4, 3.6), mix((.95, .30, .22), GOLD, r.random() * .5), .85 * m * (1 - u) * S(u, 0, .1))
    glow(c, x, y - .78 * h, 420, (1, .28, .16), .28 * m)
_EP = [(-528, "measles", "c. 500 BC"), (541, "plague of Justinian", "541"), (1347, "the Black Death", "1347"), (1918, "influenza", "1918"), (2020, "covid-19", "2020")]
@scene(T.s("x2") - .35, T.s("x3") - .1, .7, .8)
def epidemics(c, t):
    a, b = T.s("x2") - .35, T.s("x3") - .1; backdrop(c, .6); ei, fv, bo, me, co = T.w("x2", "eight") - .3, T.w("x2", "five") - .3, T.w("x2", "body") - .3, T.w("x2", "measles") - .2, T.w("x2", "cold") - .3; f = S(t, fv - .1, fv + .7)
    if f < 1:                                               # one dot = one million people
        with layer(c, 1 - f):
            n = int(8000 * outq(seg(t, ei - .2, fv + .1))); i = np.arange(n); cols = 128; px = 460 + (i % cols) * 10.4; py = 200 + (i // cols) * 10.4; dots(c, np.stack([px, py], 1), 2.7, INK, .75); j = np.arange(14); dots(c, np.stack([190 + (j % 7) * 10.4, 200 + (j // 7) * 10.4], 1), 2.7, EMBER, S(t, a, a + .5)); text(c, "14 million", 190, 284, 27, 300, EMBER, S(t, a + .1, a + .6), "l"); label(c, "3000 BC", 190, 314, t, a + .2, 1e9, 14, INK, .6, "l"); text(c, "8 billion", 460, 906, 27, 300, INK, S(t, ei, ei + .5), "l"); label(c, "your world · one dot is a million people", 460, 936, t, ei + .1, 1e9, 14, INK, .6, "l")
    if f > 0:
        xs, xe, y = 250, 1690, 640; X = lambda yr: lerp(xs, xe, (yr + 3000) / 5025); line(c, xs, y, xe, y, INK, .4 * f, 1.6, outc(seg(t, fv, fv + 1.0))); d1 = 1 - .55 * S(t, co, co + .6)
        for i, (yr, n, ds) in enumerate(_EP):
            t0 = fv + .5 + i * .28; x = X(yr); u = outc(seg(t, t0, t0 + .8)); hot = (yr == -528) * S(t, me, me + .4) * (1 - S(t, co, co + .5)); R = (54, 46, 78, 58, 50)[i]
            for j in range(3): circle(c, x, y, R * u * (1 - j * .28), (.92, .30, .20), (.12 + .10 * j) * u * d1)
            circle(c, x, y, 5 * u, EMBER, d1); circle(c, x, y, (R + 14 + 5 * math.sin(t * 5)) , EMBER, hot, 2.4); yy = y - 110 - (62 if i in (3,) else 0) + (0 if i != 4 else 0); al = "c" if i < 4 else "l"
            line(c, x, y - R - 6, x, yy + 44, INK, .30 * u * d1, 1.2); reveal(c, n, x if i < 4 else x - 40, yy, t, t0 + .2, 1e9, 26, 300, INK, d1, al); label(c, ds, x if i < 4 else x - 40, yy + 26, t, t0 + .3, 1e9, 13, INK, .55 * d1, al)
        circle(c, xs, y, 8, INK, f); label(c, "3000 BC", xs, y + 92, t, fv + .3, 1e9, 15, INK, .7); label(c, "you", xe + 4, y + 92, t, fv + 1.6, 1e9, 15, EMBER, 1)
        q = ioc(seg(t, bo, bo + 1.9))                       # and back you go, carrying it
        if q > 0:
            p = skia.Path(); p.moveTo(xe, y + 16); p.cubicTo(xe - 200, y + 380, xs + 200, y + 380, xs, y + 16); draw_on(c, p, q, EMBER, .75, 2, dash=(8, 8)); m = skia.PathMeasure(p, False); r = np.random.default_rng(3)
            for i in range(60): v = clamp(q * 1.12 - .12 * r.random()); ps, _ = m.getPosTan(m.getLength() * v); circle(c, ps.x() + r.normal(0, 11), ps.y() + r.normal(0, 11), r.uniform(1.4, 3.2), (.98, .36, .20), .9 * S(q, 0, .06))
            z = S(q, .96, 1); glow(c, xs, y, 130, (1, .3, .16), .75 * z); circle(c, xs, y, 8, EMBER, z)
        label(c, "doesn’t exist yet", X(-528), y + 104, t, me + .5, co + .5, 17, EMBER, 1); u = (t * .8) % 1; z = S(t, co, co + .4); circle(c, xs, y, 14 + 80 * u, EMBER, (1 - u) * z, 2); label(c, "an ordinary cold", xs + 40, y - 42, t, co + .1, b, 18, EMBER, 1, "l")

# ============================================================ the version where it isn't you
_vr = np.random.default_rng(31); _VP = [(0.0, 0.0)]
while len(_VP) < 47:
    _an, _d = _vr.uniform(0, 6.28), 74 + 400 * _vr.random() ** .75; _q = (_d * math.cos(_an) * 1.25, _d * math.sin(_an) * .86)
    if min(math.hypot(_q[0] - w[0], _q[1] - w[1]) for w in _VP) > 56: _VP.append(_q)
_VP = np.array(_VP); _ED = [(i, j) for i in range(len(_VP)) for j in np.argsort(np.hypot(*(_VP - _VP[i]).T))[1:4] if i < j or i not in np.argsort(np.hypot(*(_VP - _VP[j]).T))[1:4]]
_TI = np.full(len(_VP), 9e9); _TI[0] = 0
for _ in range(60):
    for i, j in _ED:
        w = .5 + ((i * 7 + j * 13) % 10) / 10; _TI[j] = min(_TI[j], _TI[i] + w); _TI[i] = min(_TI[i], _TI[j] + w)
_TI = np.where(_TI > 1e6, _TI[_TI < 1e6].max(), _TI) / _TI[_TI < 1e6].max()
@scene(T.s("x3") - .35, T.s("l1") - .1, .8, 1.4)
def contagion(c, t):
    a, b = T.s("x3") - .35, T.s("l1") - .1; c.drawPaint(P((.020, .022, .027))); cx, cy = W / 2, H / 2; go = a + 1.1; en = T.e("x3") + .1; z = lerp(1.06, .86, smooth(seg(t, a, b))); T_ = lambda i: go + _TI[i] * (en - go); k = S(t, a, a + .8)
    with xf(c, cx, cy, z):
        for (i, j) in _ED:
            ti, tj = T_(i), T_(j); (i, j, ti, tj) = (i, j, ti, tj) if ti < tj else (j, i, tj, ti); (x0, y0), (x1, y1) = _VP[i], _VP[j]; line(c, x0, y0, x1, y1, INK, .16 * k * (1 - .8 * S(t, tj + .4, tj + 1.2)), 1.2); u = seg(t, tj - .55, tj); line(c, x0, y0, x1, y1, (1, .30, .15), .9 * (1 - S(t, tj + .1, tj + .8)), 2, u) if u > 0 else None
        for i, (x, y) in enumerate(_VP):
            ti = T_(i)
            if i == 0: continue
            s = S(t, ti - .1, ti + .15); d = S(t, ti + .35, ti + 1.25); circle(c, x, y, 9 * (1 - .25 * d), mix(mix(INK, (1, .32, .16), s), (.13, .14, .16), d), k); glow(c, x, y, 60, (1, .3, .15), .75 * s * (1 - d))
        glow(c, 0, 0, 120, EMBER, .65 * k); circle(c, 0, 0, 10, EMBER, k); circle(c, 0, 0, 24, EMBER, .5 * k, 1.5)
