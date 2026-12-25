"""The first hour: silence, forest, a phone, circles, the rule of threes, cold, leaves."""
from world import *
from scenes import scene
from timeline import T
from sc2_world import card

# ================================================================= the quiet
@scene(T.s("h1") - .4, T.s("h3") + .2, .5, .6)
def quiet(c, t):
    c.drawPaint(P((.022, .024, .029))); a = T.s("h1") - .4; y = H / 2
    up, cut = T.w("h2", "spent") - .3, T.w("h2", "stopped") - .02
    amp = S(t, up, cut - 1.2) * (1 if t < cut else math.exp(-(t - cut) * 26)); k = IO(t, a, a + 1.6)
    xs = np.linspace(0, W, 760); u = xs / W; env = np.sin(np.pi * u) ** .7
    if amp > .004:
        r = np.random.default_rng(int(t * 30)); base = r.normal(0, 1, len(xs))
        for j, (hz, am, al, col) in enumerate(((3, 74, .30, COLD), (7, 58, .34, INK), (17, 48, .5, INK), (41, 36, .85, INK))):
            q = np.sin(xs / W * hz * 2 * np.pi * 2 + t * (3 + 2.3 * j)) * np.sin(xs / W * hz * 1.31 * np.pi + t * 1.9 + j) + .24 * base * (j + 1) / 3
            c.drawPath(poly(zip(xs, y + q * am * amp * env)), P(col, al, 1.7))
    else: line(c, W / 2 - W / 2 * k, y, W / 2 + W / 2 * k, y, INK, .85, 1.8)
    # what the hum was made of
    e1, e2 = T.w("h2", "engines") - .15, T.w("h2", "hum") - .15
    for i, (s, x, yy) in enumerate((("traffic", 330, 330), ("a refrigerator", 1490, 320), ("ventilation", 610, 770), ("mains hum · 50 Hz", 1270, 780), ("a plane, somewhere", 960, 250))):
        q = up + .3 + i * .42; aa = S(t, q, q + .5) * (1 if t < cut else 0)
        if aa > 0: label(c, s, x, yy, t, q, 1e9, 18, INK, .70); line(c, x, yy + (18 if yy < y else -32), x, y + (-120 if yy < y else 120), INK, .22 * aa, 1.2, outc(seg(t, q, q + .6)))
    # the flat line is the horizon

# ================================================================ the forest
_fr = np.random.default_rng(77); _TRK = []
for i in range(230):
    x = _fr.uniform(-24, 24)
    if abs(x) < 1.15: x = math.copysign(1.15 + _fr.random(), x)
    _TRK.append((x, _fr.uniform(0, 34), _fr.uniform(.16, .46), _fr.uniform(-.03, .03), int(_fr.integers(1e6))))
@scene(T.s("h3") - .4, T.s("h4") + .1, .8, .6)
def forest(c, t):
    a, b = T.s("h3") - .4, T.s("h4") + .1; k = seg(t, a, b); fogc = mix((.47, .60, .55), (.30, .42, .39), k); dark = (.030, .055, .052); hor = 560; fwd = 5.2 * (t - a) * (.55 + .45 * S(k, 0, .4))
    c.drawPaint(P(shader=lgrad((0, 0), (0, H), [mix(fogc, dark, .45), fogc, mix(fogc, dark, .35)], [0, .52, 1]))); c.drawCircle(W / 2, hor - 60, 760, P(shader=rgrad((W / 2, hor - 60), 760, [((.90, .93, .80), .55 * (1 - .55 * k)), ((.8, .88, .78), .18), ((.8, .88, .78), 0)], [0, .4, 1])))
    f = 900; Z = 34.0; L = []
    for (x, z, w, ln, sd) in _TRK:
        zz = (z - fwd) % Z + .55; L.append((zz, x, w, ln, sd))
    L.sort(reverse=True); drew = False; fz = 7.2
    for (zz, x, w, ln, sd) in L:
        if not drew and zz < fz:
            drew = True; px, py = W / 2 + 14 * math.sin(t * .3), hor + 1.5 / fz * f; person(c, px, py + 6, 1.72 / fz * f, mix(dark, fogc, .22), pose="walk", ph=t * 5.0, turn=1.18)
        g = (zz / Z) ** .62; near = S(zz, .55, 1.7); col = mix(dark, fogc, clamp(g * 1.12)); X = W / 2 + x / zz * f; ww = w / zz * f; gy = hor + 1.55 / zz * f
        if X < -ww - 300 or X > W + ww + 300 or near <= .01: continue
        p = skia.Path(); tx = X + ln * 900 / zz; p.moveTo(X - ww * .5, gy + 20); p.quadTo(X - ww * .34, gy - 90 / zz * 2, X - ww * .30 + (tx - X) * .4, 0); p.lineTo(X + ww * .30 + (tx - X) * .4, -20); p.quadTo(X + ww * .34, gy - 90 / zz * 2, X + ww * .56, gy + 20); p.close()
        c.drawPath(p, P(shader=lgrad((0, 0), (0, max(1, gy)), [(mix(col, dark, .25), near), (col, near), (mix(col, fogc, .22), near)], [0, .6, 1])))
        r = np.random.default_rng(sd)
        for j in range(5):                                 # bare lower branches
            yy = hor - r.uniform(.5, 5.2) / zz * f; s_ = 1 if r.random() < .5 else -1; Ln = r.uniform(.5, 1.7) / zz * f
            if yy > -40 and ww > 2.2: q = skia.Path(); q.moveTo(X, yy); q.quadTo(X + s_ * Ln * .5, yy + Ln * .02, X + s_ * Ln, yy - Ln * r.uniform(-.12, .30)); c.drawPath(q, P(col, near, max(.8, ww * .10)))
        if ww > 1.5:                                       # undergrowth at the foot
            for j in range(3):
                o = r.uniform(-1.2, 1.2) / zz * f; hh = r.uniform(.10, .34) / zz * f; q = skia.Path()
                for m in range(-4, 5): q.moveTo(X + o - hh * .10, gy + 6); q.quadTo(X + o + m * hh * .16, gy - hh * (1.15 - abs(m) * .09), X + o + m * hh * .42, gy - hh * (1.0 - abs(m) * .17)); q.lineTo(X + o + hh * .10, gy + 6)
                c.drawPath(q, P(col, near))
    for i in range(5):                                     # light shafts
        x = 300 + i * 330 + 40 * math.sin(t * .13 + i); w = 60 + 34 * math.sin(i * 2.1); c.drawPath(poly([(x, -20), (x + w, -20), (x + w - 330, H), (x - 330 - w * .6, H)], True), P(shader=lgrad((0, 0), (0, 900), [((.92, .95, .80), .10 * (1 - k * .6)), ((.92, .95, .80), 0)])))
    motes(c, t, 46, (.95, .97, .86), .5, 3, 1.0, 1.0, 2.2); c.drawPaint(P((.02, .035, .033), .42 * S(k, .55, 1)))

# ================================================================= the phone
@scene(T.s("h4") - .4, T.s("h7") + .1, .7, .7)
def phone(c, t):
    a, b = T.s("h4") - .4, T.s("h7") + .1; backdrop(c, 1.1); cx = W / 2; k = E(t, a + .3, 1.6); cy = lerp(H + 420, H / 2 + 6, k)
    dead = T.w("h6", "tomorrow"); off = S(t, T.w("h6", "be") - .3, T.w("h6", "be")); morph = IO(t, T.w("h6", "be") + .05, T.w("h6", "rock") + .5); w, h = 236, 492
    c.translate(cx, H / 2); c.scale(1.28, 1.28); c.translate(-cx, -H / 2)
    # searching
    ts = T.w("h5", "works"); srch = pulse(t, ts, T.w("h5", "holding") + .4, .5, 1.0)
    if srch > 0:
        for i in range(7):
            u = ((t - ts) * .24 + i / 7) % 1; circle(c, cx, cy, 200 + 1000 * u, INK, .34 * (1 - u) * srch * S(u, 0, .08), 1.5)
        q = T.w("h5", "towers"); ta = pulse(t, ts + .2, q + 1.4, .5, .8); x, y = 480, 730
        for s_ in (-1, 1): line(c, x + s_ * 62, y, x + s_ * 8, y - 330, INK, .75 * ta, 1.8, 1, (9, 9))
        for i in range(5): yy = y - 40 - i * 62; ww = 62 - (y - yy) / 330 * 54; line(c, x - ww, yy, x + ww * .82, yy - 50, INK, .5 * ta, 1.4, 1, (7, 8)); line(c, x + ww, yy, x - ww * .82, yy - 50, INK, .5 * ta, 1.4, 1, (7, 8))
        label(c, "no towers", x, y + 40, t, q - .1, q + 2.2, 17)
        q = T.w("h5", "satellites"); sa = pulse(t, ts + .4, q + 1.4, .5, .8); arc(c, cx, 1400, 1150, 214, 112, INK, .30 * sa, 1.4); th = math.radians(299 + 1.6 * (t - ts) * .5); x, y = cx + 1150 * math.cos(th), 1400 + 1150 * math.sin(th)
        with xf(c, x, y, 1, 28), layer(c, .9 * sa):
            for r_ in ((-14, -20, 14, 20), (-84, -13, -22, 13), (22, -13, 84, 13)): p = skia.Path(); p.addRect(skia.Rect.MakeLTRB(*r_)); draw_on(c, p, 1, INK, 1, 1.7, dash=(6, 5))
        label(c, "no satellites", x - 10, y + 78, t, q - .1, q + 2.2, 17)
    ex = skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(cx - w / 2, cy - h / 2, w, h), 38, 38)
    if morph < 1:
        with layer(c, 1 - S(morph, .25, .8)):
            glow(c, cx, cy, 520, COLD, .26 * (1 - off)); c.drawRRect(ex, P((.055, .06, .07))); c.drawRRect(ex, P(INK, .85, 2.4))
            scr = skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(cx - w / 2 + 9, cy - h / 2 + 9, w - 18, h - 18), 30, 30); c.drawRRect(scr, P(shader=lgrad((0, cy - h / 2), (0, cy + h / 2), [((.15, .23, .28), 1 - off), ((.27, .30, .32), 1 - off), ((.42, .30, .24), 1 - off)])))
            with layer(c, 1 - off):
                wr = S(t, T.w("h5", "wrong") - .25, T.w("h5", "wrong") + .2); text(c, "14:07", cx, cy - 96, 74, 300, mix(INK, EMBER, wr), 1, track=.0); text(c, "Thursday", cx, cy - 62, 19, 400, INK, .8)
                if wr > 0: text(c, "off by 5,025 years", cx, cy - 26, 17, 400, EMBER, wr)
                text(c, "No service", cx - w / 2 + 28, cy - h / 2 + 40, 14, 500, INK, .9, "l"); bt = lerp(61, 1, seg(t, T.s("h6") - .2, T.w("h6", "be") - .3) ** .8); bx = cx + w / 2 - 62
                p = skia.Path(); p.addRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(bx, cy - h / 2 + 28, 28, 14), 4, 4)); draw_on(c, p, 1, INK, .85, 1.4); c.drawRect(skia.Rect.MakeXYWH(bx + 2.5, cy - h / 2 + 30.5, 23 * bt / 100, 9), P(EMBER if bt < 20 else INK)); text(c, f"{bt:.0f}", bx - 8, cy - h / 2 + 40, 13, 500, INK, .9, "r")
                c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(cx - 42, cy + h / 2 - 24, 84, 4), 2, 2), P(INK, .7))
    if morph > 0:                                           # a very smooth rock
        n = 72; pts = []
        for i in range(n):
            q = i / n * 2 * np.pi; cs, sn = math.cos(q), math.sin(q); e = 5.0; rr = (abs(cs / (w / 2)) ** e + abs(sn / (h / 2)) ** e) ** (-1 / e); rk = 1 / math.sqrt((cs / 252) ** 2 + (sn / 158) ** 2) * (1 + .045 * math.sin(2 * q + .7) + .03 * math.sin(3 * q + 2)); rr = lerp(rr, rk, morph); pts.append((cx + rr * cs, cy + rr * sn + 10 * morph))
        p = smooth_path(pts, True); ra = S(morph, .1, .6); c.drawOval(skia.Rect.MakeLTRB(cx - 270, cy + 130, cx + 270, cy + 200), P((0, 0, 0), .5 * ra, blur=18))
        c.drawPath(p, P(shader=rgrad((cx - 90, cy - 110), 430, [((.56, .57, .55), ra), ((.34, .355, .35), ra), ((.13, .14, .145), ra)], [0, .5, 1]))); c.save(); c.clipPath(p, True); r = np.random.default_rng(3)
        for i in range(90): c.drawCircle(cx + r.uniform(-260, 260), cy + r.uniform(-170, 170), r.uniform(.8, 3), P((.08, .08, .08) if i % 3 else (.9, .9, .86), ra * r.uniform(.08, .3)))
        q = smooth_path([(cx - 250, cy + 40), (cx - 60, cy - 10), (cx + 120, cy + 30), (cx + 270, cy - 30)]); c.drawPath(q, P((.85, .85, .8), .13 * ra, 5)); c.restore()

# =================================================================== walking
@scene(T.s("h7") - .4, T.s("h8") + .2, .7, .6)
def walking(c, t):
    a = T.s("h7") - .4; L = land(); p = PAL["noon"]; L.draw(c, p, cam=1500 + 62 * (t - a), river=False, t=t, sun=(1420, 210)); birds(c, t - a, 420, 300, 6, mix(p["near"], p["far"], .4), .5); person(c, 900, 792, 74, mix(p["near"], p["far"], .1), pose="walk", ph=gait(62 * (t - a), 74))

# ================================================================ in circles
def _path(seed, n, drift, bias):
    r = np.random.default_rng(seed); h = -math.pi / 2; x = y = 0.0; b = 0.0; out = []
    for i in range(n): b = b * .992 + r.normal(0, drift); h += b + bias; x += math.cos(h) * 2.0; y += math.sin(h) * 2.0; out.append((x, y))
    return np.array(out)
_CLOUD = _path(63, 1500, .0022, .0042); _q = np.random.default_rng(12); _tr = np.random.default_rng(6)
_CLOUD = (_CLOUD - (_CLOUD.max(0) + _CLOUD.min(0)) / 2); _CLOUD *= 600 / max(np.ptp(_CLOUD[:, 1]), np.ptp(_CLOUD[:, 0]) * .9)
_SUN = np.array([(15 * math.sin(i / 170) + 4 * math.sin(i / 53 + 1), 330 - i * .66) for i in range(1000)])
_TREES = [(_tr.uniform(40, W - 40), _tr.uniform(30, H - 30), _tr.uniform(9, 25), _tr.random()) for _ in range(560)]
def _near(p, x, y): return np.min((p[::12, 0] - x) ** 2 + (p[::12, 1] - y) ** 2)
_TREES = [q for q in _TREES if min(_near(_SUN + (520, 550), q[0], q[1]), _near(_CLOUD + (1390, 540), q[0], q[1])) > (q[2] + 10) ** 2 and abs(q[0] - W / 2) > q[2] + 14]
@scene(T.s("h8") - .3, T.s("h9") + .1, .7, .7)
def circles(c, t):
    a, b = T.s("h8") - .3, T.s("h9") + .1; c.drawPaint(P((.040, .058, .053))); s1, s2 = T.w("h8", "sun") - .3, T.w("h8", "cloudy") - .3
    k1 = smooth(seg(t, T.w("h8", "walk") - .2, s2 - .2)); k2 = seg(t, s2, b - .5) ** .85; L_, R_ = 1 - .72 * S(t, s2 - .2, s2 + .6), .28 + .72 * S(t, s2 - .2, s2 + .6)
    for (x, y, r, q) in _TREES:
        lit = L_ if x < W / 2 else R_ * .82; kk = outc(seg(t, a + .1 + q * .8, a + 1.0 + q * .8)); col = mix((.045, .075, .066), (.10, .175, .145), .35 + .65 * q)
        c.drawCircle(x + 5, y + 7, r * kk, P((.018, .028, .027), .7)); c.drawCircle(x, y, r * kk, P(mix((.04, .06, .055), col, lit))); c.drawCircle(x - r * .22, y - r * .24, r * .56 * kk, P(mix(col, (.30, .42, .34), .35), .55 * lit))
    line(c, W / 2, 70, W / 2, H - 70, INK, .20, 1.2, outc(seg(t, a + .4, a + 1.6)))
    for pth, ox, oy, k, al in ((_SUN, 520, 550, k1, L_), (_CLOUD, 1390, 540, k2, 1)):
        n = max(2, int(len(pth) * k)); P_ = pth[:n:4] + (ox, oy); p = poly(P_); c.drawPath(p, P(EMBER, .22 * al, 11)); c.drawPath(p, P(EMBER, al, 3.2)); x, y = P_[-1]
        circle(c, pth[0][0] + ox, pth[0][1] + oy, 6, INK, .8 * al, 2); 
        if k > .002: glow(c, x, y, 60, EMBER, .6 * al); circle(c, x, y, 7.5, GOLD, al)
    with layer(c, L_): 
        circle(c, 150, 150, 21, GOLD); [line(c, 150 + 31 * math.cos(i * .785 + t * .15), 150 + 31 * math.sin(i * .785 + t * .15), 150 + 42 * math.cos(i * .785 + t * .15), 150 + 42 * math.sin(i * .785 + t * .15), GOLD, 1, 2.4) for i in range(8)]
        label(c, "sun", 212, 157, t, a + .7, 1e9, 19, INK, .9, "l")
    with layer(c, R_):
        p = skia.Path(); [p.addCircle(x, y, r) for x, y, r in ((1070, 158, 17), (1092, 145, 23), (1117, 156, 18))]; p.addRect(skia.Rect.MakeLTRB(1070, 158, 1117, 175)); c.drawPath(p, P((.62, .67, .68))); label(c, "cloud", 1156, 157, t, a + .9, 1e9, 19, INK, .9, "l")
    # places where the path meets itself
    if k2 > .3:
        pts = _CLOUD[::8]; n = int(len(pts) * k2); cnt = 0
        for i in range(0, n, 1):
            d = np.hypot(*(pts[:max(0, i - 40)] - pts[i]).T) if i > 45 else np.array([9e9])
            if d.min() < 4.2 and cnt < 14:
                u = seg(t, s2 + (b - .5 - s2) * (i / len(pts)) ** (1 / .85), s2 + (b - .5 - s2) * (i / len(pts)) ** (1 / .85) + .8); circle(c, pts[i][0] + 1390, pts[i][1] + 540, 9 + 15 * outc(u), INK, .55 * (1 - u) + .0, 2); cnt += 1
    label(c, "Souman et al. 2009", W - 60, H - 46, t, a + 1.4, b - .3, 14, INK, .5, "r")

# ================================================================ sit down
@scene(T.s("h9") - .3, T.s("h10") + .1, .7, .6)
def sitdown(c, t):
    a, b = T.s("h9") - .3, T.s("h10") + .1; k = seg(t, a, b); L = land(); p = lpal("noon", "late", .35); z = lerp(1.30, 1.55, smooth(k)); sd = smooth(seg(t, T.w("h9", "sit") - .25, T.w("h9", "sit") + .95))
    with xf(c, W / 2, 620, z, 0, px=930, py=690):
        L.draw(c, p, cam=1880, river=False, t=t, sun=(1205, 385)); person(c, 900, 792, 74, mix(p["near"], p["far"], .1), pose="stand", pose2="sit", k2=sd)

# ============================================================ rule of threes
_TH3 = [("minutes", "air", 330, 62, "minutes"), ("hours", "shelter", 660, 100, "hours"), ("days", "water", 1060, 148, "days"), ("weeks", "food", 1540, 206, "weeks")]
@scene(T.s("h10") - .3, T.s("h12") + 1.0, .6, .0)
def threes(c, t):
    a = T.s("h10") - .3; backdrop(c, .9); cy = 500; hu = T.w("h11", "hunger") - .2; la = T.w("h11", "last") - .2; ni = T.s("h12") - .1; line(c, 120, cy, 1800, cy, INK, .16 * (1 - S(t, ni, ni + .5)), 1.2, outc(seg(t, a + .3, a + 2.5)))
    grow = ioc(seg(t, ni + .15, ni + 1.25))
    for i, (u, w, x, r, cue) in enumerate(_TH3):
        q = T.w("h10", cue) - .55; k = outq(seg(t, q, q + 1.1))
        if k <= 0: continue
        hot = S(t, hu, hu + .4) * (1 - S(t, ni, ni + .4)) if i == 3 else S(t, ni, ni + .2) if i == 1 else 0; dim = (S(t, hu, hu + .4) * .55 if i != 3 else 0) * (1 - S(t, ni, ni + .3)) + S(t, ni, ni + .4) * (0 if i == 1 else 1)
        with layer(c, 1 - clamp(dim)):
            rr = r * k * (1 + (.04 * math.sin(t * 2) if hot else 0))
            if i == 1 and grow > 0: rr = lerp(rr, 1500, grow ** 2.2)
            c.drawCircle(x, cy, rr, P(mix((.055, .062, .074), mix(EMBER, (.88, .44, .29), grow), hot * (.92 if i == 1 else .55)))); circle(c, x, cy, rr, mix(INK, EMBER, hot), .85, 2)
            if grow < .25:
                ta = k * (1 - S(grow, 0, .2)); text(c, "3", x, cy + r * .20, r * .98, 200, INK, ta); text(c, u, x, cy + r * .20 + max(17, r * .24), max(15, r * .17), 400, INK, .85 * ta, track=.06); label(c, w, x, cy + r + 52, t, T.w("h10", w) - .15, 1e9, 22, mix(INK, EMBER, hot), .95 * ta)
    u = pulse(t, hu + .1, ni - .1); label(c, "what you’d worry about first", 1540, 214, t, hu + .1, la + .1, 17, EMBER, .95); label(c, "last", 1540, 236, t, la, ni, 24, EMBER, 1)

@scene(T.s("h12") + .45, T.s("h14") + .2, .55, .8)
def nightfall(c, t):
    a, b = T.s("h12") + .45, T.s("h14") + .2; k = seg(t, a, b); L = land(); p = lpal("dusk", "blue", S(k, .12, .92)); z = lerp(1.16, 1.0, outc(k))
    with xf(c, W / 2, 640, z, 0, px=W / 2, py=640):
        L.draw(c, p, cam=2600 + 22 * (t - a), river=2500, t=t, sun=(1180, lerp(470, 640, k ** .8)), sunr=54); person(c, 900, 792, 78, mix(p["near"], p["far"], .10), pose="stand", top=mix(EMBER, p["near"], .55 * k))
    q = T.w("h13", "five") - .5; n = lerp(17, 5, outc(seg(t, a, q + .8))); text(c, f"{n:.0f} °C", 150, 230, 108, 200, mix(GOLD, COLD, S(n, 14, 5) if False else 1 - seg(n, 5, 15)), S(t, a + .8, a + 1.6) * (1 - S(t, b - .9, b - .3)), "l", 0); label(c, "a night in May", 156, 274, t, a + 1.2, b - .4, 18, INK, .7, "l")

# ================================================================== the body
@scene(T.s("h14") - .2, T.s("h15") + .2, .8, .7)
def body(c, t):
    a, b = T.s("h14") - .2, T.s("h15") + .2; w37, w35, w32 = T.w("h14", "thirty-seven"), T.w("h14", "thirty-five"), T.w("h14", "thirty-two"); stop = T.w("h14", "stops")
    backdrop(c, 1.0, .36); T_ = 37 - 2 * IO(t, w35 - 1.3, w35 + .3) - 3 * IO(t, w32 - 1.7, w32 + .3); T_ -= .5 * S(t, stop, b); q = (37 - T_) / 5.5
    sh = S(37 - T_, .8, 2.0) * (1 - S(t, stop - .3, stop + .25)); jx = sh * 5 * math.sin(t * 61) * (0.6 + .4 * math.sin(t * 23)); x, y, h = 660 + jx, 990, 880; k = S(t, a + .1, a + 1.3)
    lx, ly = 0, -.70; R = lerp(1.05, .17, q ** .8); cold = mix((.17, .25, .33), (.10, .155, .215), q); hot = lerp(1, .85, q)
    shd = skia.GradientShader.MakeRadial((lx, ly), R, [I32((.93, .70, .38), hot), I32((.93, .45, .18), hot), I32((.62, .19, .14), 1), I32(cold)], [0, .34, .68, 1.0]); glow(c, x, y - h * .66, 560 * (1 - .55 * q), EMBER, .30 * (1 - .6 * q) * k); human(c, x, y, h, INK, k, shader=shd)
    # gauge
    gx, y0, y1 = 1130, 250, 850; f = lambda v: lerp(y1, y0, (v - 28) / 10); line(c, gx, y0, gx, y1, INK, .30 * k, 1.6)
    for v in range(28, 39): m = v in (37, 35, 32); line(c, gx - (16 if m else 7), f(v), gx, f(v), INK, (.9 if m else .35) * k, 1.6)
    circle(c, gx, f(T_), 8, mix(EMBER, COLD, q), k); glow(c, gx, f(T_), 70, mix(EMBER, COLD, q), .45 * k); text(c, f"{T_:.1f}°", gx + 60, f(T_) + 44, 128, 200, mix(INK, COLD, q * .8), k, "l", 0)
    label(c, "normal", gx + 66, f(37) - 84, t, w37 - .2, w35 - 1.4, 18, align="l"); label(c, "hypothermia", gx + 66, f(T_) + 88, t, T.w("h14", "hypothermia") - .3, w32 - 1.2, 20, COLD, 1, "l"); label(c, "the shivering stops", gx + 66, f(T_) + 88, t, stop - .3, b - .3, 20, COLD, 1, "l")

# ==================================================================== leaves
_lv = np.random.default_rng(41); _LV = []
for i in range(1150):
    u = _lv.normal(0, .40)
    while abs(u) > 1: u = _lv.normal(0, .40)
    top = (1 - abs(u) ** 1.9) ** .9; v = _lv.random() ** .72 * top; _LV.append((u, v, _lv.uniform(0, 360), _lv.uniform(13, 27), _lv.random(), _lv.uniform(-1, 1)))
_LV.sort(key=lambda q: q[1] + _lv.normal(0, .10)); _LC = [hexc(h) for h in ("#5a3a22", "#7a4a26", "#8f5a2b", "#6b4a2c", "#a2662f", "#4a3322", "#74532f")]
def leaf(c, x, y, s, rot, col, a=1):
    c.save(); c.translate(x, y); c.rotate(rot); q = skia.Path(); q.moveTo(-s, 0); q.quadTo(-s * .1, -s * .62, s, 0); q.quadTo(-s * .1, s * .62, -s, 0); c.drawPath(q, P(col, a)); c.drawLine(-s, 0, s * .7, 0, P(mix(col, (0, 0, 0), .45), a * .7, 1.1)); c.restore()
@scene(T.s("h15") - .3, T.e("h16") + 1.5, .8, .9)
def leaves(c, t):
    a, b = T.s("h15") - .3, T.e("h16") + 1.5; L = land(); go = T.w("h15", "leaves") - .7; k = seg(t, go, T.s("h16") - .1); p = lpal("blue", "night", .25 + .35 * seg(t, a, b)); gy = 850; cx = W / 2
    sky(c, p, 700); r = np.random.default_rng(3); [c.drawCircle(r.uniform(0, W), r.uniform(0, 480), r.uniform(.6, 1.5), P(INK, r.uniform(.1, .6) * (.7 + .3 * math.sin(t * 2 + i)))) for i in range(90)]
    L.strip(c, L.f2, p, .45, 700, 470, .9, 8 * (t - a), 1); L.strip(c, L.f3, p, .80, 2600, 250, .92, 16 * (t - a), 1, .6); c.drawRect(skia.Rect.MakeLTRB(0, gy - 26, W, H), P(shader=lgrad((0, gy - 26), (0, H), [mix(p["near"], p["far"], .20), p["near"]])))
    for i, (w, cue) in enumerate((("hunting", "hunting"), ("exploring", "exploring"), ("making fire", "making"))):
        q = T.w("h15", cue) - .15; x = cx + (i - 1) * 330; reveal(c, w, x, 300, t, q, go + .3, 40, 300, INK, .95); ww = tw(w, 40) / 2 + 14; line(c, x - ww, 288, x + ww, 288, EMBER, (1 - S(t, go - .3, go + .3)), 2.4, outc(seg(t, q + .45, q + .85)))
    ins = T.w("h15", "inside") - .6; HW, HH = 330, 232; person(c, cx - 52 if t >= ins - .1 else cx - 480, gy + 2, 285, (.15, .19, .24), pose="curl" if t >= ins - .1 else "kneel", top=mix(EMBER, (0, 0, 0), .18), a=S(t, ins - .1, ins + .3) if t >= ins - .1 else (1 - S(t, ins - .6, ins - .15)) * S(t, go - .8, go))
    if t > ins: glow(c, cx, gy - 80, 270, EMBER, .24 * S(t, ins, ins + 1.2))
    n = len(_LV)
    for i, (u, v, rot, s, q, d) in enumerate(_LV):
        born = i / n * .86; m = seg(k, born, born + .13)
        if m <= 0: continue
        x1, y1 = cx + u * HW, gy - v * HH; e = 1 - (1 - m) ** 2; y = lerp(y1 - 480 - 120 * q, y1, e); x = x1 + (1 - e) * (150 * d + 60 * math.sin(t * 2.4 + i)); see = 1 - .80 * S(t, ins + .1, ins + 1.0) * math.exp(-((u + .02) ** 2 / .085 + (v - .30) ** 2 / .11)); leaf(c, x, y, s, rot + (1 - e) * 260 * d, mix(_LC[int(q * 7) % 7], p["near"], .30), S(m, 0, .2) * see)
    q = T.w("h15", "deep") - .1; al = pulse(t, q, T.s("h16") + .5); 
    if al > 0: line(c, cx + 400, gy - 4, cx + 400, gy - 4 - 222, INK, .8 * al, 1.8, outc(seg(t, q, q + .8))); line(c, cx + 390, gy - 4, cx + 410, gy - 4, INK, .8 * al); line(c, cx + 390, gy - 226, cx + 410, gy - 226, INK, .8 * al * S(t, q + .5, q + .8)); label(c, "an arm’s length", cx + 430, gy - 108, t, q + .4, T.s("h16") + .6, 18, align="l")
    c.drawRect(skia.Rect.MakeLTRB(0, gy + 40, W, H), P(shader=lgrad((0, gy + 40), (0, H), [(p["near"], 0), (p["near"], 1)])))

@scene(T.e("h16") + 1.3, T.s("d1") - .3, .5, .5)
def card_day(c, t): card(c, t, T.e("h16") + 1.3, T.s("d1") - .3, "THE FIRST DAY", 24)
