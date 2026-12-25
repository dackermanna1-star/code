"""A sound that never stopped, and the morning it does."""
from kit import *
from kit import _NZ

# ============================================================ 1. the hum
def _amp0(tt): return np.clip((tt - .8) / 2.5, 0, 1) * .55
_FL = [("Engines", 1), ("Elevators", 2), ("Footsteps", 3)]
@scene(0, T.w("c2", "Eight") - .15, 0, .9)
def hum(c, t):
    c.drawPaint(P((.020, .022, .027))); a = T.s("c2") - .5; q = IO(t, a, a + 1.6); trace(c, t, lerp(H / 2, 1000, q), lerp(150, 42, q), _amp0, 0, W, 210, INK, .85 * S(t, .8, 2.2) * lerp(1, .5, q), 1.9)
    if t < a: return
    k = outc(seg(t, a, a + 2.0)); cx, y0, y1, bw, fl = 1180, 190, 900, 560, 118; al = S(t, a, a + .9); wall = (.10, .11, .13); body = (.052, .057, .068)
    en, el, fo = [T.w("c2", w) for w in ("Engines", "Elevators", "Footsteps")]
    with xf(c, 1210, 905, lerp(1.32, 1.16, k), 0, px=cx, py=y1), layer(c, al):
        c.drawRect(skia.Rect.MakeLTRB(cx - bw / 2, y0, cx + bw / 2, y1), P(body)); n = 6; sx = cx + 70
        for i in range(n):
            yy = y1 - i * fl; [c.drawRect(skia.Rect.MakeLTRB(cx - bw / 2 + 10 + j * 0, yy - fl + 8, sx - 42, yy - 4), P(mix((.13, .105, .085), (.27, .17, .10), h1(i, 5)))) for j in (0,)]; c.drawRect(skia.Rect.MakeLTRB(sx + 42, yy - fl + 8, cx + bw / 2 - 10, yy - 4), P(mix((.12, .115, .12), (.24, .17, .12), h1(i, 8))))
            for x_ in (cx - 170, cx + 200): c.drawLine(x_, yy - fl + 8, x_, yy - fl + 26, P((.3, .24, .18), 1, 1.4)); glow(c, x_, yy - fl + 34, 120, GOLD, .24 + .22 * h1(i, x_)); circle(c, x_, yy - fl + 30, 5, (1, .86, .6), .9)
        c.drawRect(skia.Rect.MakeLTRB(sx - 32, y0 + 8, sx + 32, y1 - 4), P((.028, .031, .038))); u = (t * .16) % 2; ly = lerp(0, n - 1, smoother(u if u < 1 else 2 - u)); Y = y1 - ly * fl - 6; c.drawLine(sx, y0 + 8, sx, Y - 96, P(INK, .35, 1.6)); hot = S(t, el - .1, el + .25) * (1 - .6 * S(t, fo - .1, fo + .3)); c.drawRect(skia.Rect.MakeLTRB(sx - 27, Y - 98, sx + 27, Y), P(mix((.30, .27, .22), GOLD, .55 * hot))); person(c, sx - 2, Y - 2, 76, (.05, .05, .06), who="mwoman", top=None, pose="stand")
        for i, (who, sp, x0, x1, kk) in enumerate((("man", 26, -235, -60, 1), ("woman", 22, -240, 0, 3), ("child", 34, 130, 250, 2), ("mman", 24, 130, 255, 4))): d = x1 - x0; u = (t * sp + i * 90) % (2 * d); x = cx + (x0 + u if u < d else x1 - (u - d)); person(c, x, y1 - kk * fl - 5, 84 if who != "child" else 58, (.05, .05, .06), who=who, top=(.24, .26, .29) if who != "child" else (.34, .24, .20), pose="walk", ph=gait(x, 84), face=1 if u < d else -1, hem=.9)
        fx = cx - 210 + 150 * abs(((t - fo) * .23) % 2 - 1); 
        yy = y1 - 5 * fl - 5; st = (t * 1.9) % 1; hf = S(t, fo - .2, fo + .2); person(c, fx, yy, 88, (.05, .05, .06), who="mman", top=(.42, .30, .22), pose="walk", ph=gait(fx, 88), face=-1 if ((t - fo) * .23) % 2 < 1 else 1); circle(c, fx, yy + 2, 10 + 60 * st, EMBER, .7 * (1 - st) * hf, 1.6)
        c.drawRect(skia.Rect.MakeLTRB(-60, y1, W + 60, y1 + 5), P((.15, .16, .18)))
        for i in range(7): sp = (190, -150)[i % 2]; x = (i * 420 + t * sp) % 2700 - 380; car(c, x, y1 + (24 if i % 2 else 46), 44, mix((.12, .13, .15), (.24, .20, .18), h1(i, 2)), 1, 1 if sp > 0 else -1, light=.9, roll=t * 5, kind="van" if i % 3 == 2 else "car")
    for (w, i), tt in zip(_FL, (en, el, fo)): reveal(c, w, 190, 420 + i * 62, t, tt - .1, 1e9, 44, 300, INK, .95 if t < tt + 1.8 else .7, "l")

@scene(T.w("c2", "Eight") - .9, T.s("c3") + .1, .8, .7)
def eight(c, t):
    a = T.w("c2", "Eight") - .9; c.drawPaint(P(NIGHT)); k = outc(seg(t, a, a + 5)); R = lerp(1500, 400, k); rot = 5 + 9 * (t - a) + 40 * k; earth(c, W / 2, 500, R, rot, 22, 1, .05); j = .75 + .25 * np.sin(t * 9 + np.arange(len(NB)) * 2.4); citylights(c, W / 2, 500, R, rot, 22, j)
    n = 8.2e9 * outq(seg(t, a + .7, a + 2.4)); text(c, f"{n/1e9:.1f} billion", W / 2, 1010, 46, 300, INK, S(t, a + .7, a + 1.3))

# ============================================================ 2. the spring of 2020
_WK = 16
def _lock(w): return 1.0 if w < 9.6 else lerp(1, .46, S(w, 9.6, 11.4)) if w < 15 else .46
@scene(T.s("c3") - .3, T.s("c5") + .2, .7, .6)
def seismic(c, t):
    """One row for each week of early 2020: loud in the day, quiet at night, then quieter all day."""
    a, b = T.s("c3") - .3, T.s("c5") + .2; backdrop(c, .7); x0, x1, y0, dy = 430, 1560, 175, 47; fade = T.w("c3", "fade"); half = T.w("c3", "half"); hold = T.s("c4"); z = lerp(1.03, 1.0, outc(seg(t, a, b)))
    with xf(c, W / 2, 540, z, 0, px=W / 2, py=540):
        X = np.linspace(x0, x1, 1500); day = (X - x0) / (x1 - x0) * 7; hour = (day % 1) * 24; work = np.exp(-((hour - 13) / 4.6) ** 2 * .9) * np.where(day > 5, .55, 1); mo = {0: "Jan", 5: "Feb", 9: "Mar", 13: "Apr"}
        for w in range(_WK):
            q = seg(t, a + .2 + w * (fade + .3 - a) / _WK, a + 1.5 + w * (fade + .3 - a) / _WK); y = y0 + w * dy
            if q <= 0: continue
            quiet = S(t, hold - .2, hold + .6) * (w >= 10); v = _NZ[(np.arange(1500) * 3 + w * 4517) % len(_NZ)] * (.10 + .90 * work) * _lock(w) * 34 * (1 - .75 * quiet * 0); n = max(2, int(len(X) * outc(q))); c.drawPath(poly(np.stack([X[:n], y - v[:n]], 1)), P(mix(INK, COLD, S(w, 9, 11.5)), .82, 1.25))
            if w in mo: text(c, mo[w], x0 - 40, y + 7, 21, 400, INK, .6 * q, "r")
        for d, n in enumerate("Mon Tue Wed Thu Fri Sat Sun".split()): text(c, n, x0 + (d + .5) / 7 * (x1 - x0), y0 - 46, 17, 400, INK, .45 * S(t, a + .3 + d * .06, a + .9 + d * .06), track=.12)
        text(c, "2020", x0 - 170, y0 + 8, 34, 300, INK, .9 * S(t, a + .2, a + .8), "r")
        k = S(t, half - .7, half); yb = y0 + 13 * dy; line(c, x1 + 40, y0 + 10 * dy, x1 + 40, y0 + 15 * dy, COLD, k, 2, 1); reveal(c, "−50%", x1 + 66, yb - 10, t, half - .6, 1e9, 54, 300, COLD, 1, "l"); label(c, "in some places", x1 + 68, yb + 24, t, half - .3, 1e9, 14, COLD, .8, "l", track=.10)
    label(c, "vibration of the ground, one line per week", W / 2, 1010, t, a + 1.0, b - .3, 17)

# ============================================================ 3. zero
def _az(tt): z = T.w("c5", "zero"); return .62 * np.clip(1 - (tt - z + .15) / 1.1, 0, 1) ** 1.5
@scene(T.s("c5") - .3, T.w("c6", "One") + .05, .6, .5)
def zero(c, t):
    a = T.s("c5") - .3; z = T.w("c5", "zero"); c.drawPaint(P((.020, .022, .027))); trace(c, t, H / 2, 190, _az, 0, W, 330, INK, .9 * S(t, a, a + .5), 2.0)
    for w, x in (("war", 620), ("virus", 960), ("explanation", 1300)): q = T.w("c6", w) - .35; reveal(c, {"war": "No war", "virus": "No virus", "explanation": "No explanation"}[w], x, 690, t, q, T.w("c6", "One") - .2, 38, 300, INK, .9)

_r = np.random.default_rng(6); _N8 = 8200
def _crowd():
    cols, rows = 121, 68; i = np.arange(_N8); x = (i % cols - (cols - 1) / 2) * 14.7; y = (i // cols - (rows - 1) / 2) * 14.1; return np.stack([W / 2 + x + _r.uniform(-2.6, 2.6, _N8), H / 2 - 20 + y + _r.uniform(-2.6, 2.6, _N8)], 1)
_CR = _crowd(); _me = 40 * 121 + 66
@scene(T.w("c6", "One") - .4, T.s("c7") + 2.0, .6, 1.0)
def vanish(c, t):
    """Every dot is a million people."""
    a = T.w("c6", "One") - .4; g = T.w("c6", "gone") - .25; ex = T.s("c7"); c.drawPaint(P((.018, .020, .025))); u = smoother(seg(t, ex - .6, ex + 1.5)); z = lerp(1.0, 5.5, u); mx, my = _CR[_me]
    d = np.hypot(_CR[:, 0] - mx, _CR[:, 1] - my); off = g + (1 - np.exp(-(d.max() - d) / 420)) * .9 + .25 * _r0; k = np.clip((t - off) / .28, 0, 1); k[_me] = 0; n = np.clip((t - a - .2 - _CR[:, 0] / W * .9) / .4, 0, 1)
    c.save(); c.translate(lerp(mx, W / 2, u) - mx * z, lerp(my, 866, u) - my * z); c.scale(z, z)
    al = n * (1 - k); [dots(c, _CR[(al > lo) & (al <= lo + .25)], 2.5, INK, (lo + .125) * .95) for lo in (.01, .25, .5)]; dots(c, _CR[al > .75], 2.5, INK, .92); f = k * (1 - np.clip((t - off - .28) / .35, 0, 1)); s = (f > .05); dots(c, _CR[s] - np.stack([0 * k[s], 9 * k[s]], 1), 1.6, COLD, .35)
    m = S(t, ex - .2, ex + .3); circle(c, mx, my, 2.5, mix(INK, EMBER, m), 1); glow(c, mx, my, 30, EMBER, .7 * m); c.restore()
    label(c, "1 dot = 1 million people", W / 2, 1030, t, a + .5, g, 16)
_r0 = np.random.default_rng(8).random(_N8)

# ============================================================ title
_tt = T.e("c7") + 1.7
@scene(T.s("c7") + 1.0, T.s("r1") - .15, 1.2, .9)
def title(c, t):
    """From above the rooftops: one figure in the middle of the road."""
    a, b = T.s("c7") + 1.0, T.s("r1") - .15; k = outc(seg(t, a, b)); p = smix("dusk", "day", .80); z = lerp(1.22, 1.0, k)
    with xf(c, W / 2, 720, z, 0, px=W / 2, py=720):
        street(c, p, 1240 + 20 * (t - a), sun=(960, lerp(560, 520, k), .9, 38), hs=.50); person(c, 960, 948, 150, mix(p["near"], p["far"], .02), pose="stand"); car(c, 330, 944, 82, mix(p["near"], p["far"], .30)); car(c, 1560, 1012, 86, mix(p["near"], (.5, .24, .18), .5), face=-1)
        c.drawOval(skia.Rect.MakeLTRB(890, 944, 1040, 956), P(p["near"], .35))
    c.drawRect(skia.Rect.MakeWH(W, 620), P(shader=lgrad((0, 0), (0, 620), [((.10, .16, .19), .50), ((.10, .16, .19), 0)])))
    reveal(c, "EVERYONE’S GONE", W / 2, 350, t, _tt, b - .4, 138, 200, INK, 1, track=.20 - .03 * k, stag=.09, dur=2.0, rise=.10, fo=1.0)

# ============================================================ rules
@scene(T.s("r1") - .4, T.s("r3") + .1, .9, .8)
def kettle(c, t):
    """A kitchen, a minute after."""
    a, b = T.s("r1") - .4, T.s("r3") + .1; k = seg(t, a, b); wall = (.60, .59, .54); z = lerp(1.0, 1.14, smooth(k)); st = T.w("r2", "kettle") - .6
    with xf(c, 1080, 640, z, 0, px=lerp(W / 2, 1060, smooth(k)), py=600):
        kitchen(c, t, S(t, st, st + 1))

@scene(T.s("r3") - .5, T.e("r3") + 1.3, .8, .8)
def outlines(c, t):
    """Where people were standing."""
    a, b = T.s("r3") - .5, T.e("r3") + 1.3; p = SKY["day"]; o = T.w("r3", "only") - .3; k = seg(t, a, b)
    with xf(c, W / 2, 800, lerp(1.24, 1.16, k), 0, px=W / 2, py=860):
        street(c, p, 2330, sun=(430, 330, .8, 34)); r = np.random.default_rng(3)
        for i in range(15): x = 170 + i * 118 + r.uniform(-24, 24); off = o + r.uniform(0, 2.0); al = S(t, a + .1, a + .7) * (1 - S(t, off, off + .5)); ghost(c, x, 884 + r.uniform(-6, 12), r.uniform(150, 172), .95 * al, who=("mman", "mwoman", "man", "woman")[i % 4] if i != 5 else "child", pose="walk" if r.random() < .6 else "stand", face=1 if r.random() < .5 else -1, ph=round(r.uniform(0, 6), 1)) if al > .01 else None
@scene(T.e("r3") + .9, T.s("h1") - .2, .6, .6)
def card_hour(c, t): card(c, t, T.e("r3") + 1.0, T.s("h1") - .2, "THE FIRST HOUR", lambda tt: np.clip(.55 - .10 * (tt - T.e("r3") - 1), .12, .55), (0, .62, 1.22, 1.85, 2.5, 3.1))
