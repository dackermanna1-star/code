"""How you would find out: look for something that leaks."""
from dims import *
@scene(T.e("d7") + .8, T.s("e3") + .1, .8, .8)
def looking(c, t):
    """Lines of force from one mass. In a flat world they have to stay in the sheet; with one more direction, some of them leave."""
    a = T.e("d7") + .8; e1 = T.s("e1"); lk = T.w("e2", "leaks") - .5; backdrop(c, .85); tl = smoother(seg(t, e1 - 1.0, e1 + 2.4)); cam = Cam(lerp(90, 27, tl), 22 * tl + .8 * (t - a) * tl, lerp(15, 21.5, tl), (0, .7 * tl, 0)); X, Y, _ = cam.pt(0, 0, 0)
    with sheet(c, cam): paper(c, S(t, a, a + 1) * tl, .07); c.drawRect(skia.Rect.MakeXYWH(1, 1, W - 2, H - 2), P(INK, .7 * tl, 3))
    k = seg(t, a + .3, a + 3.2); L = S(t, lk, lk + 1.6)
    for i in range(36):
        an = i * math.pi / 18; r = 3.9 * outc(clamp(k * 1.5 - .3 * h1(i))); lf = L if i % 3 == 0 else 0; n = 26; q = np.linspace(.12, 1, n) * r; h = lf * 2.9 * (q / 3.9) ** 1.7; p = np.stack([q * math.cos(an), h, q * math.sin(an)], 1); ph = (t * .42 + h1(i, 2)) % 1; path3(c, cam, p, mix(INK, EMBER, lf), .30 + .5 * lf, 2.0 + lf); j = int(ph * (n - 1)); x, y, _ = cam.pt(*p[j]); circle(c, x, y, 3.6, mix(INK, EMBER, lf), .9 * math.sin(math.pi * ph) * k)
    glow(c, X, Y, 200, GOLD, .7 * S(t, a + .2, a + 1)); circle(c, X, Y, 15, GOLD, S(t, a + .2, a + 1))
@scene(T.s("e3") - .5, T.s("e4") + .1, .8, .8)
def spreading(c, t):
    a, b = T.s("e3") - .5, T.s("e4") + .1; tw_ = T.w("e3", "twice") - .4; f4 = T.w("e3", "four") - .4; mo = T.w("e3", "more") - .5; e8 = T.w("e3", "eight") - .5; backdrop(c, .85); mv = smoother(seg(t, mo - .3, mo + 1.0)); cam = Cam(16, lerp(-34, -22, smooth(seg(t, a, b))), 15, (0, 0, 0), cx=W / 2, cy=500, f=1650); x0, x1, x2 = -4.7, -.9, 2.9; s = 1.02; src = (x0, 0, 0); k = seg(t, a + .2, tw_ + .2); k2 = S(t, tw_, tw_ + .9)
    def tile(x, i, j, h, col, al, w=2.2, z=0): V = [(x, i * h - (h if i > 0 else 0) + dy * h, j * h - (h if j > 0 else 0) + dz * h) for dy, dz in ((0, 0), (1, 0), (1, 1), (0, 1))]; X, Y, _ = cam(V); p = poly(list(zip(X.tolist(), Y.tolist())), True); c.drawPath(p, P(col, al * .26)); c.drawPath(p, P(col, al, w))
    for dy in (-1, 1):
        for dz in (-1, 1): e = smooth(k) * .5 + .5 * k2; seg3(c, cam, src, (lerp(x0, x2, e), dy * s * e, dz * s * e), GOLD, .55, 1.6)
    x, y, _ = cam.pt(*src); glow(c, x, y, 170, GOLD, .8 * S(k, 0, .3)); circle(c, x, y, 11, GOLD, S(k, 0, .3)); q1 = S(t, a + 1.2, a + 1.9); h = s / 2
    V = [(x1, dy * h, dz * h) for dy, dz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; X, Y, _ = cam(V); p = poly(list(zip(X.tolist(), Y.tolist())), True); c.drawPath(p, P(GOLD, .55 * q1)); c.drawPath(p, P(GOLD, q1, 2.4))
    for i in (-1, 1):
        for j in (-1, 1):
            q = S(t, f4 - .5 + .12 * (i + 1.5 + (j + 1) * .5), f4 + .1 + .12 * (i + 1.5 + (j + 1) * .5)); y0, z0 = (-s if i < 0 else 0), (-s if j < 0 else 0); X, Y, _ = cam([(x2, y0 + dy * s, z0 + dz * s) for dy, dz in ((0, 0), (1, 0), (1, 1), (0, 1))]); p = poly(list(zip(X.tolist(), Y.tolist())), True); c.drawPath(p, P(INK, .16 * q)); c.drawPath(p, P(INK, .9 * q, 2.2)); d8 = smoother(seg(t, e8 - .7 + .10 * (i + j + 2), e8 + .2 + .10 * (i + j + 2)))
            if d8 > 0: [box3(c, cam, (x2 + .05 + m * s * d8, y0 + .04, z0 + .04), (x2 + (m + 1) * s * d8 - .02, y0 + s - .04, z0 + s - .04), EMBER, .85 * d8, 1.8, .07 * d8) for m in (0, 1)]
    for s_, x, tt, z_, col in (("1", x1, a + 1.5, 64, GOLD), ("¼", x2, f4 + .3, 84, INK)): X, Y, _ = cam.pt(x, -1.75, 0); text(c, s_, X + (0 if x == x1 else -40), Y + 40, z_, 300, col, S(t, tt, tt + .6) * (1 - (0 if x == x1 else .65 * S(t, e8, e8 + .6))))
    X, Y, _ = cam.pt(x2, -1.75, 0); text(c, "⅛", X + 130, Y + 40, 96, 300, EMBER, S(t, e8 + .2, e8 + .8)); text(c, "the same pull, spread over more room", W / 2, 985, 24, 400, INK, .55 * S(t, tw_, tw_ + .8))
def _orb(v, tau): q = v * v - 1; r2 = np.maximum(1 + q * tau * tau, 1e-4); return np.sqrt(r2), np.cumsum(v / np.maximum(r2, .004)) * (tau[1] - tau[0])             # exact: an inverse-cube pull and a sideways speed v (1 would be a perfect circle)
_TAU = np.linspace(0, 13, 2600); _IN, _OU = _orb(.985, _TAU), _orb(1.017, _TAU)
@scene(T.s("e4") - .5, T.s("e5") + .1, .8, .9)
def noorbits(c, t):
    a, b = T.s("e4") - .5, T.s("e5") + .1; gv = T.w("e4", "gravity") - .4; fl = T.w("e4", "fall") - .5; dr = T.w("e4", "drift") - .5; at = T.w("e4", "atoms") - .8; backdrop(c, .8); g = smoother(seg(t, at - .4, at + .5)); cx, cy, R = W / 2, 540, 250; k = S(t, a + .1, a + .9) * (1 - g)
    if g < 1:
        for tr, t0, t1, col in ((_IN, a, dr - .1, EMBER), (_OU, dr - .1, at + 1.5, COLD)):
            first = tr is _IN
            if not t0 <= t < t1 + .7 * first: continue
            ka = k * (1 - S(t, t1 - .1, t1 + .6) if first else S(t, t0 + .1, t0 + .8)); u = (t - gv) * 5.80 / max(1.5, fl + 1.7 - gv) if first else (t - t0) * 3.9; pre = first and t < gv; pre_a = -(gv - t) * 2.4 if pre else 0; n = int(clamp(u / 13 * 2600, 0, 2599)); r, th = tr; off = 1.2 if first else 3.9; R_ = R * (1 if first else 1.0); end = first and r[n] < .16
            circle(c, cx, cy, R, INK, .22 * k, 1.6, dash=(4, 10)) if first == (t < t1) else None; s0 = max(0, n - 900); X, Y = cx + R_ * r * np.cos(th + off), cy + R_ * r * np.sin(th + off); c.drawPath(poly(np.stack([X[s0:n + 1:4], Y[s0:n + 1:4]], 1)), P(col, .75 * ka, 2.6)) if n > 8 else None; x, y = (cx + R * math.cos(off + pre_a), cy + R * math.sin(off + pre_a)) if pre else (float(X[n]), float(Y[n]))
            if not end: c.drawCircle(x, y, 17, P(shader=rgrad((x - (x - cx) * .02 - 5, y - 5), 24, [(.52, .72, .82), (.10, .18, .26)]), a=ka))
            else: tb = t - (gv + float(np.argmax(r < .16)) / 200 * max(1.5, fl + 1.7 - gv) / 5.80); glow(c, cx, cy, 420, GOLD, .8 * math.exp(-max(0, tb) * 2.2) * S(tb, 0, .16) * ka)
        glow(c, cx, cy, 330, GOLD, .75 * k); circle(c, cx, cy, 46, mix(GOLD, (1, 1, .9), .3), k)
    if g > 0:
        for j in range(6):
            for i in range(11):
                x, y = 160 + i * 160, 115 + j * 170; d0 = at + .35 + .10 * i + .22 * h1(i, j); u = seg(t, d0, d0 + 1.5); q = g * (1 - .82 * S(u, .9, 1)); circle(c, x, y, 7, GOLD, q)
                for m in range(3):
                    r = (30 + 13 * m) * math.sqrt(max(0, 1 - u * u)); ph = t * (3.4 - .7 * m) + m * 2 + i + j + 5 * u * u; circle(c, x, y, r, INK, .20 * q, 1.2) if r > 9 else None
                    if r > 9: circle(c, x + r * math.cos(ph), y + r * math.sin(ph), 4, COLD, q)
                if 0 < u < 1.0 and u > .9: glow(c, x, y, 60, EMBER, (1 - abs(u - .95) / .05) * .8 * g)
@scene(T.s("e5") - .5, T.s("e6") + .1, .8, .8)
def hairgap(c, t):
    """Eöt-Wash: two plates with holes in them, one hanging, one turning, 52 thousandths of a millimetre apart."""
    a, b = T.s("e5") - .5, T.s("e6") + .1; se = T.w("e5", "Seattle") - .4; gp = T.w("e5", "gap") - .4; hr = T.w("e5", "hair") - .6; pf = T.w("e5", "perfectly") - .5; backdrop(c, .9); z = smoother(seg(t, gp - .6, gp + 1.2)); k = S(t, a + .4, a + 1.6)
    if z < 1:
        with layer(c, (1 - z) * k), xf(c, W / 2, 560, lerp(1, 3.6, z ** 1.5), 0, px=W / 2, py=560):
            cam = Cam(24, 0, 12, (0, 0, 0), cx=W / 2, cy=560, f=1500); tw1 = .05 * math.sin(t * 2.0); seg3(c, cam, (0, .6, 0), (0, 5, 0), INK, .8, 2)
            for h, ro, col, th in ((-.42, t * .5, COLD, .34), (.14, tw1, GOLD, .34)):
                n = np.linspace(0, 2 * math.pi, 90, endpoint=False); rim = lambda yy: np.stack([2.3 * np.cos(n), np.full(90, yy), 2.3 * np.sin(n)], 1); X, Y, _ = cam(rim(h)); X2, Y2, _ = cam(rim(h + th)); o = np.r_[np.stack([X, Y], 1), np.stack([X2, Y2], 1)].astype(np.float32); hu = cv2.convexHull(o)[:, 0]; c.drawPath(poly(hu.tolist(), True), P(mix(col, (0, 0, 0), .68))); c.drawPath(poly(list(zip(X2.tolist(), Y2.tolist())), True), P(mix(col, (0, 0, 0), .42))); c.drawPath(poly(list(zip(X2.tolist(), Y2.tolist())), True), P(col, 1, 2))
                for i in range(10): q = ro + i * math.pi / 5; path3(c, cam, [(1.72 * math.cos(q) + .30 * math.cos(m), h + th, 1.72 * math.sin(q) + .30 * math.sin(m)) for m in np.linspace(0, 6.283, 22)], (.03, .035, .042), 1, 0, True); path3(c, cam, [(1.72 * math.cos(q) + .30 * math.cos(m), h + th, 1.72 * math.sin(q) + .30 * math.sin(m)) for m in np.linspace(0, 6.283, 22)], col, .8, 1.6, True)
            seg3(c, cam, (0, .48, 0), (0, 5, 0), INK, .8, 2.4)
    if z > 0:
        um = 6.4; g = 52 * um; y0 = 560 - g / 2; q = z * S(z, .3, 1); c.drawRect(skia.Rect.MakeLTRB(-10, -10, W + 10, y0), P(shader=lgrad((0, 0), (0, y0), [(.10, .085, .06), (.30, .235, .13)]), a=q)); c.drawRect(skia.Rect.MakeLTRB(-10, y0 + g, W + 10, H + 10), P(shader=lgrad((0, y0 + g), (0, H), [(.15, .215, .245), (.05, .07, .085)]), a=q)); line(c, 0, y0, W, y0, GOLD, q, 2.4); line(c, 0, y0 + g, W, y0 + g, COLD, q, 2.4)
        for i in range(9): x = 300 + i * 165; ph = (t * .55 + i * .13) % 1; [line(c, x, lerp(y0, y0 + g, clamp(ph + d)), x, lerp(y0, y0 + g, clamp(ph + d + .10)), EMBER, .55 * q * S(t, gp, gp + 1) * (1 - abs(ph * 2 - 1)), 2) for d in (0,)] if x < 1330 else None
        line(c, 180, y0 + 8, 180, y0 + g - 8, INK, .9 * q, 2); [c.drawPath(poly([(180 - 9, Y + s_ * 14), (180, Y), (180 + 9, Y + s_ * 14)]), P(INK, .9 * q, 2)) for Y, s_ in ((y0 + 6, 1), (y0 + g - 6, -1))]; text(c, "0.05 mm", 212, 572, 40, 300, INK, q, "l"); kh = S(t, hr, hr + .7); r = 35 * um * 1.0; hx = lerp(2300, 1560, outc(seg(t, hr, hr + .9))); c.drawCircle(hx, 560, r, P(shader=rgrad((hx - 60, 480), r * 1.5, [(.34, .22, .15), (.13, .08, .06)]), a=kh * .97)); circle(c, hx, 560, r, (.62, .42, .30), kh, 3); [circle(c, hx, 560, r * m, (.55, .38, .28), .25 * kh, 2) for m in (.32, .55, .80)]; text(c, "a human hair", hx, 572, 34, 300, INK, kh)
    label(c, "University of Washington, Seattle", 150, 150, t, se, gp + .2, 22, INK, .8, "l", track=.06)
@scene(T.s("e6") - .5, T.s("e7") + .1, .8, .8)
def twostars(c, t):
    a, b = T.s("e6") - .5, T.s("e7") + .1; co = T.w("e6", "collide") - .1; di = T.w("e6", "hundred") - .4; an = T.w("e6", "If") - .2; fa = T.w("e6", "faint") - 1.0; mv = smoother(seg(t, di - .3, di + 1.4)); night = lerp(1, .55, mv); c.drawPaint(P((.012, .015, .022))); r = np.random.default_rng(6)
    P2 = r.uniform(0, 1, (420, 3)); dots(c, np.stack([P2[:, 0] * W, P2[:, 1] * H], 1)[P2[:, 2] > .6], 1.5, INK, .50 * night); dots(c, np.stack([P2[:, 0] * W, P2[:, 1] * H], 1)[P2[:, 2] <= .6], 1.0, INK, .32 * night); cx, cy = lerp(W / 2, 330, mv), lerp(540, 400, mv); sc = lerp(1, .42, mv); tau = max(0, co - t); rr = 190 * (tau / max(1, co - a)) ** .38 * sc; ph = -34 * (tau / max(1, co - a)) ** .62
    for i in range(16):
        te = co + .15 - i * .36; R = (t - te) * 430 * sc
        if te < t and R > 0 and te > a - 3: circle(c, cx, cy, R, COLD, .42 * math.exp(-R / (900 * sc)) * (1 - .6 * mv) * lerp(.4, 1, seg(te, a - 2, co)), lerp(1.4, 3.4, seg(te, a, co)))
    if t < co:
        for s_ in (0, math.pi): X, Y = cx + rr * math.cos(ph + s_), cy + rr * math.sin(ph + s_) * .62; glow(c, X, Y, 150 * sc, (.7, .85, 1), .6); circle(c, X, Y, 17 * sc, (.90, .96, 1))
    else: u = t - co; glow(c, cx, cy, (900 * outc(u * 1.4) + 160) * sc, (1, .85, .62), clamp(1.25 * math.exp(-u * .9) + .32)); circle(c, cx, cy, (16 + 30 * outc(u)) * sc, (1, .93, .80), 1)
    ex, ey = 1620, 400
    if mv > 0:
        x0, x1 = cx + 60, ex - 90; line(c, x0, cy, x1, cy, INK, .5 * mv, 1.8, mv, dash=(2, 9)); tw_ = np.linspace(0, 1, 260); hd = clamp((t - di) / max(1, fa - di)); xx = x0 + (x1 - x0) * tw_; env = np.exp(-((tw_ - hd) / .05) ** 2); c.drawPath(poly(np.stack([xx, cy - 38 * env * np.sin((tw_ - hd) * 190)], 1)), P(COLD, .95 * mv * (hd < 1) , 2.6)); earth(c, ex, ey, 62, -60 + 6 * (t - a), 20, mv, .3); text(c, "130 million light-years", (x0 + x1) / 2, cy + 74, 34, 300, INK, .95 * mv)
        def wave(y, amp, col, q, lab, dash=False): n = np.linspace(0, 1, 600); f = np.clip(n * 1.18, 0, 1); s_ = np.where(n < .86, (f ** 2.4) * np.sin(2 * math.pi * (6 * n + 34 * n ** 4)), .9 * np.exp(-(n - .86) * 60) * np.sin(2 * math.pi * (6 * n + 34 * n ** 4))); m = int(600 * q); c.drawPath(poly(np.stack([620 + 900 * n[:max(2, m)], y - amp * s_[:max(2, m)]], 1)), P(col, 1, 2.6)) if q > .01 else None; text(c, lab, 590, y + 10, 26, 400, col, S(q, 0, .3), "r")
        wave(720, 72, INK, smooth(seg(t, an + .3, an + 1.9)), "what reached us"); wave(890, 20, EMBER, smooth(seg(t, an + 1.6, an + 3.2)), "if it had leaked")
@scene(T.s("e7") - .5, T.e("e7") + 1.7, .8, .9)
def onlythree(c, t):
    """The picture from the start: three directions, and an arrow that isn't there."""
    a = T.s("e7") - .5; td = T.w("e7", "Three") - .3; ev = T.w("e7", "Every") - .3; backdrop(c, .8); cam = Cam(26, 34 + 5 * (t - a), 15.5, (0, .3, 0)); f = 1 - S(t, a + .5, td); B = np.array([1.9, -1.9, -2.2]) * f; path3(c, cam, [(0, 0, 0), tuple(B)], EMBER, .9 * f, 5) if f > .01 else None
    for A, lab, i in (((0, 3.0, 0), "up", 0), ((-3.6, 0, 0), "left", 1), ((0, 0, 4.4), "ahead", 2)): k = outc(seg(t, td + .22 * i, td + .8 + .22 * i)); al = .28 + .72 * k; hot = max(0, 1 - abs(t - ev - .2) / .5); seg3(c, cam, (0, 0, 0), A, mix(INK, GOLD, hot), al, 3 + 1.6 * k + 2 * hot); x, y, _ = cam.pt(*(np.array(A) * 1.14)); text(c, lab, x, y + 8, 32, 300, INK, al)
    x, y, _ = cam.pt(0, 0, 0); glow(c, x, y, 130, EMBER, .7); circle(c, x, y, 9, mix(EMBER, GOLD, .3))
