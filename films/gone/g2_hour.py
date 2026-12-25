"""The first hour: everything that runs by itself, for a while."""
from kit import *

# ============================================================ alarm clocks
_7S = {0: "abcdef", 1: "bc", 2: "abged", 3: "abgcd", 4: "fgbc", 5: "afgcd", 6: "afgedc", 7: "abc", 8: "abcdefg", 9: "abcdfg"}
def digit(c, n, x, y, h, col, a=1.0):
    w = h * .52; t_ = h * .095; g = t_ * .16; m = h / 2; seg_ = dict(a=(0, 0, w, 0), b=(w, 0, w, m), c=(w, m, w, h), d=(0, h, w, h), e=(0, m, 0, h), f=(0, 0, 0, m), g=(0, m, w, m)); c.save(); c.translate(x, y); c.skew(-.09, 0)
    for k, (x0, y0, x1, y1) in seg_.items():
        on = k in _7S[n]; p = P(col, a if on else a * .055, t_, cap=False); d = t_ * .62
        if x0 == x1: c.drawLine(x0, y0 + d, x1, y1 - d, p); [c.drawPath(poly([(x0 - t_ / 2, q), (x0 + t_ / 2, q), (x0, q + s * t_ / 2)], True), P(col, a if on else a * .055)) for q, s in ((y0 + d, -1), (y1 - d, 1))]
        else: c.drawLine(x0 + d, y0, x1 - d, y1, p); [c.drawPath(poly([(q, y0 - t_ / 2), (q, y0 + t_ / 2), (q + s * t_ / 2, y0)], True), P(col, a if on else a * .055)) for q, s in ((x0 + d, -1), (x1 - d, 1))]
    c.restore()
def clockface(c, cx, cy, h, hh, mm, col, a=1.0, blink=1.0):
    w = h * .52; s = h * .72; x = cx - s * 2 - h * .10
    for i, n in enumerate((hh // 10, hh % 10, mm // 10, mm % 10)):
        if i == 0 and n == 0: continue
        digit(c, n, x + i * s + (h * .24 if i > 1 else 0), cy - h / 2, h, col, a)
    [circle(c, x + 2 * s + h * .02 + (h * .02 if q < 0 else 0), cy + q * h * .18, h * .05, col, a * blink) for q in (-1, 1)]
def bedroom(c, x, y, s, t, ring, seed=0, a=1.0):
    """A bed, a clock, nobody."""
    with xf(c, x, y, s):
        w, h = 300, 190; c.drawRect(skia.Rect.MakeXYWH(-w / 2, -h / 2, w, h), P(shader=lgrad((0, -h / 2), (0, h / 2), [(.060, .070, .092), (.040, .046, .060)]))); g = mix((.105, .12, .15), (.15, .13, .13), h1(seed, 2)); c.drawRect(skia.Rect.MakeXYWH(-128, 36, 186, 34), P(g)); c.drawRect(skia.Rect.MakeXYWH(-136, -4, 9, 88), P((.10, .10, .115))); c.drawRect(skia.Rect.MakeXYWH(54, 26, 8, 58), P((.10, .10, .115)))
        c.drawPath(smooth_path([(-122, 38), (-120, 20), (-84, 18), (-80, 38)], True), P((.24, .26, .30))); q = h1(seed, 4); p = poly([(-30 + 30 * q, 33), (56, 33), (60, 62), (-52 + 30 * q, 64)], True); c.drawPath(poly([(-30 + 30 * q, 33), (-8 + 30 * q, 27), (8 + 30 * q, 62), (-52 + 30 * q, 64)], True), P((.30, .32, .36))); c.drawPath(p, P(mix((.18, .21, .26), (.26, .20, .19), h1(seed, 6))))
        c.drawRect(skia.Rect.MakeXYWH(80, 34, 46, 50), P((.085, .088, .10))); c.drawRoundRect(skia.Rect.MakeXYWH(86, 18, 34, 16), 2, 2, P((.02, .02, .025))); c.save(); c.translate(103, 26); c.scale(.10, .10); clockface(c, 0, 0, 90, 6, 30, mix((.5, .16, .10), EMBER, ring), .55 + .45 * ring); c.restore()
        if ring > .01:
            glow(c, 103, 26, 150, EMBER, .42 * ring); j = math.sin(t * 60) * ring
            for i in range(3): u = (t * 1.5 + i / 3) % 1; circle(c, 103 + j, 26, 14 + 74 * u, EMBER, .8 * (1 - u) * ring, 1.6)
        c.drawRect(skia.Rect.MakeXYWH(-w / 2, 84, w, 11), P((.030, .034, .044)))
@scene(T.s("h1") - .4, T.w("h2", "stop") + 1.0, .7, .7)
def alarms(c, t):
    a = T.s("h1") - .4; r = T.w("h1", "alarm") - .15; q = T.s("h2") - .5; sp = T.w("h2", "stop") - .2; c.drawPaint(P((.016, .017, .022))); on = t >= r; z = smoother(seg(t, q, q + 2.4)); ring = S(t, r, r + .15) * (1 - S(t, T.e("h1") + .9, T.e("h1") + 1.0) * 0)
    if z < 1:
        with xf(c, W / 2, H / 2, 1 / (1 + 11 * z), 0, px=W / 2 , py=H / 2), layer(c, 1 - S(z, .35, .8)):
            j = math.sin(t * 58) * 4 * ring; glow(c, W / 2, H / 2, 900, EMBER, .10 + .14 * ring); clockface(c, W / 2 + j, H / 2, 300, 6, 30 if on else 29, EMBER, .72 + .28 * ring, 1 if (t * 1) % 1 < .5 else .25)
            for i in range(4): u = ((t - r) * .9 + i / 4) % 1; circle(c, W / 2, H / 2, 420 + 760 * u, EMBER, .5 * (1 - u) * S(t, r, r + .5), 2)
    if z > .2:
        with xf(c, W / 2, H / 2, lerp(3.4, 1.0, smooth(seg(z, .2, 1))) * lerp(1.06, 1, seg(t, q, sp + 2)), 0, px=W / 2, py=H / 2), layer(c, S(z, .3, .75)):
            for i in range(6):
                for k in range(5): sd = i * 7 + k * 31; off = sp - 1.4 + 2.2 * h1(sd, 9); bedroom(c, 160 + i * 320, 108 + k * 216, 1, t + h1(sd, 1) * 3, S(t, q + 1.9 * h1(sd, 3) * (abs(i - 2.5) + abs(k - 2)) / 4.5, q + .5 + 1.9 * h1(sd, 3) * (abs(i - 2.5) + abs(k - 2)) / 4.5) * (1 - S(t, off, off + .25)), sd)

_fx, _fy = geo.flat(geo.FD[0], geo.FD[1])
@scene(T.w("h2", "And", 1) - .7, T.s("h3") + .1, .8, .6)
def tzones(c, t):
    a = T.w("h2", "And", 1) - .7; b = T.s("h3"); backdrop(c, .7); again = T.w("h2", "again") - .3; h0 = 1 + 1.2 * S(t, T.w("h2", "zone") - .8, T.w("h2", "zone") - .1); hr = h0 + 1.6 * max(0, t - T.w("h2", "west") - .3) ** 1.35; z = lerp(1.04, 1.0, seg(t, a, b)); L0 = 37.5 - 15 * hr
    with xf(c, W / 2, H / 2, z, 0, px=W / 2, py=H / 2 + 20):
        lon = geo.FD[0]; d = (lon - L0 + 7.5 + 540) % 360 - 180; band = np.exp(-(np.maximum(0, np.abs(d) - 6.5) / 2.0) ** 2); tail = np.where(d > 0, np.exp(-d / 26), 0) * .55; v = np.minimum(np.maximum(band, tail), .99); day = np.where((d > 0) & (d < 170), .16, 0); pts = np.stack([_fx, _fy], 1)
        dots(c, pts, 3.0, INK, .15); s = day > .1; dots(c, pts[s], 3.0, INK, .16)
        for lo in np.arange(.1, 1.0, .15): s = (v >= lo) & (v < lo + .15); dots(c, pts[s], 3.0 + 1.0 * lo, EMBER, lo + .15)
        ph = (t * 2.4) % 1; s = band > .8; q = pts[s][::5]
        for i, (x, y) in enumerate(q): u = (ph + h1(i, 1)) % 1; circle(c, x, y, 3 + 17 * u, EMBER, .55 * (1 - u), 1.2)
        for m in range(-180, 180, 15): x0, y0 = geo.flat(np.full(30, float(m)), np.linspace(-56, 82, 30)); c.drawPath(poly(np.stack([x0, y0], 1)), P(INK, .10, 1))
    lx = float(geo.flat(np.array([((L0 - 7.5 + 540) % 360) - 180]), np.array([84.0]))[0][0]); text(c, "6:30", clamp(lx, 130, W - 130), 74, 38, 400, EMBER, S(t, a + .5, a + 1))
    label(c, "alarm clocks, one time zone at a time", W / 2, 1024, t, a + .8, b - .2, 17)

# ============================================================ cars
def topcar(c, x, y, rot, s, col, a=1.0):
    with xf(c, x, y, s, rot):
        c.drawRoundRect(skia.Rect.MakeXYWH(-50, -20, 104, 46), 14, 14, P((0, 0, 0), .35 * a, blur=6)); c.drawRoundRect(skia.Rect.MakeXYWH(-52, -23, 104, 46), 15, 15, P(col, a)); g = mix(col, (.05, .07, .09), .72); c.drawRoundRect(skia.Rect.MakeXYWH(-30, -18, 58, 36), 9, 9, P(g, a)); c.drawRoundRect(skia.Rect.MakeXYWH(-16, -17, 27, 34), 5, 5, P(mix(col, (1, 1, 1), .10), a)); [c.drawRoundRect(skia.Rect.MakeXYWH(46, q, 5, 9), 2, 2, P((1, .95, .8), a)) for q in (-19, 10)]; [c.drawRoundRect(skia.Rect.MakeXYWH(-52, q, 4, 10), 2, 2, P((.75, .16, .12), a)) for q in (-20, 10)]
_CC = [(.80, .78, .73), (.20, .23, .27), (.50, .20, .16), (.36, .43, .47), (.12, .13, .15), (.66, .62, .55), (.24, .33, .33)]
@scene(T.s("h3") - .4, T.s("h4") + .15, .6, .7)
def cars(c, t):
    a, b = T.s("h3") - .4, T.s("h4") + .15; go = T.w("h3", "few") - .2; v0 = 760; te = t - a; tg = go - a; dec = 2.1; travelled = v0 * te if t < go else v0 * tg + v0 * dec * (1 - math.exp(-(t - go) / dec)); sp = 1.0 if t < go else math.exp(-(t - go) / dec); rot = -14; road = (.155, .165, .18)
    c.drawPaint(P((.30, .35, .31))); cam = travelled * .55
    with xf(c, W / 2, H / 2, 1.02, rot, px=0, py=0):
        r = np.random.default_rng(4)
        for i in range(80): x = (r.uniform(0, 4200) - cam) % 4200 - 2100; y = r.uniform(330, 900) * (1 if i % 2 else -1); q = r.uniform(18, 60); circle(c, x + 10, y + 12, q, (.16, .20, .18), .55); circle(c, x, y, q, mix((.25, .33, .28), (.40, .44, .32), r.random()), 1); circle(c, x - q * .2, y - q * .25, q * .6, (.45, .50, .38), .35)
        c.drawRect(skia.Rect.MakeLTRB(-1700, -270, 1700, 270), P(road)); c.drawRect(skia.Rect.MakeLTRB(-1700, -9, 1700, 9), P((.40, .43, .43)))
        for y in (-256, 256): c.drawRect(skia.Rect.MakeLTRB(-1700, y - 2.5, 1700, y + 2.5), P((.85, .84, .78), .8))
        for y in (-172, -90, 90, 172):
            for i in range(26): x = (i * 150 - cam) % 3900 - 1950; c.drawRect(skia.Rect.MakeXYWH(x, y - 2, 64, 4), P((.85, .84, .78), .7))
        lanes = [-213, -131, -50]; dr = 1 - sp
        for i in range(9):
            ln = i % 3; col = _CC[i % 7]; x = (i * 397 + 240 * h1(i, 3)) % 3300 - 1650 + (travelled - cam) * lerp(.94, 1.06, h1(i, 5)); x = (x + 1900) % 3800 - 1900; dy = 0; ro = 0
            if i == 4 or i == 7: e = smooth(seg(t, go + .2, go + 3.2)); dy = (62 if i == 4 else -46) * e; ro = (3.4 if i == 4 else -3) * math.sin(math.pi * min(1, e * 1.0)) 
            for k in range(3): c.drawRect(skia.Rect.MakeXYWH(x - 60 - 150 * sp, 50 + 0 - lanes[ln] - 50 + dy - 16 + k * 14, 150 * sp, 3), P(INK, .16 * sp))
            topcar(c, x, -lanes[ln] + dy, ro, 1.12, col)
        for i in range(8):
            ln = i % 3; x = 1650 - ((i * 431 + 210 * h1(i, 8)) % 3300) - (travelled * 1.0 + cam) * lerp(.95, 1.05, h1(i, 6)); x = (x + 1900) % 3800 - 1900; topcar(c, x, lanes[ln], 180, 1.12, _CC[(i * 3 + 1) % 7])
    c.drawRect(skia.Rect.MakeWH(W, H), P(shader=lgrad((0, 0), (W, H), [((1, .86, .62), .16), ((.1, .2, .3), .18)])))
    text(c, f"{110 * sp:.0f}", W - 210, 930, 110, 200, INK, S(t, a + .4, a + 1), "r"); text(c, "km/h", W - 192, 930, 28, 400, INK, .7 * S(t, a + .4, a + 1), "l")

# ============================================================ trains
@scene(T.s("h4") - .4, T.s("h5") + .4, .7, .8)
def trains(c, t):
    a, b = T.s("h4") - .4, T.s("h5") + .4; go = T.w("h4", "brake") - .5; lets = T.w("h4", "lets") - .2; v0 = 620; tb = 3.4; u = clamp((t - go) / tb); sp = 1 - u; tr = v0 * (min(t, go) - a) + (v0 * tb * (u - u * u / 2) if t > go else 0); L = land(); p = PAL["morning"]; z = lerp(1.0, 1.05, seg(t, a, b)); gy = 742
    with xf(c, W / 2, 600, z, 0, px=W / 2, py=600):
        L.draw(c, p, cam=600 + tr * .30, hor=560, river=False, t=t, sun=(1420, 300), near=False); n, f = p["near"], p["far"]; stone = mix(n, f, .38)
        for i in range(-1, 9):
            x = (i * 300 - tr * .9) % 2700 - 360; c.drawRect(skia.Rect.MakeXYWH(x, gy, 46, 400), P(shader=lgrad((0, gy), (0, H + 40), [stone, mix(stone, f, .6)]))); q = skia.Path(); q.moveTo(x + 46, gy + 30); q.lineTo(x + 46, gy + 170); q.cubicTo(x + 46, gy + 20, x + 300, gy + 20, x + 300, gy + 170); q.lineTo(x + 300, gy + 30); q.close(); c.drawPath(q, P(stone))
        c.drawRect(skia.Rect.MakeLTRB(-100, gy - 4, W + 100, gy + 40), P(stone)); c.drawRect(skia.Rect.MakeLTRB(-100, gy - 10, W + 100, gy - 2), P(mix(n, f, .15)))
        for i in range(12): x = (i * 260 - tr * .9) % 3120 - 300; c.drawRect(skia.Rect.MakeXYWH(x, gy - 170, 5, 164), P(mix(n, f, .25))); c.drawRect(skia.Rect.MakeXYWH(x, gy - 166, 60, 4), P(mix(n, f, .25)))
        c.drawRect(skia.Rect.MakeLTRB(-100, gy - 151, W + 100, gy - 149), P(mix(n, f, .25)))
        hx = lerp(1180, 1520, smooth(seg(t, a, go))) + 60 * smooth(u); wh, bd = (.90, .89, .84), gy - 14
        for k in range(5):
            x1 = hx - k * 392 - (140 if k else 0); x0 = x1 - 384 - (0 if k else 140); q = skia.Path()
            if k == 0: q.moveTo(x0, bd); q.lineTo(x0, bd - 104); q.lineTo(x1 - 210, bd - 104); q.cubicTo(x1 - 90, bd - 100, x1 - 30, bd - 46, x1, bd - 22); q.lineTo(x1 - 4, bd); q.close()
            else: q.addRect(skia.Rect.MakeLTRB(x0, bd - 104, x1, bd))
            c.drawPath(q, P(shader=lgrad((0, bd - 104), (0, bd), [wh, mix(wh, f, .45)]))); c.save(); c.clipPath(q, True); c.drawRect(skia.Rect.MakeLTRB(x0, bd - 34, x1, bd - 22), P(EMBER)); c.restore(); m = 8 if k else 7
            for i in range(m): c.drawRoundRect(skia.Rect.MakeXYWH(x0 + 22 + i * 44, bd - 84, 34, 32), 5, 5, P((.13, .19, .22)))
            if k == 0: c.drawPath(poly([(x1 - 176, bd - 86), (x1 - 128, bd - 78), (x1 - 86, bd - 54), (x1 - 176, bd - 54)], True), P((.13, .19, .22)))
            for i in (.14, .24, .76, .86): circle(c, x0 + (x1 - x0) * i, bd + 2, 11, (.10, .11, .12)); (circle(c, x0 + (x1 - x0) * i, bd + 6, 24, EMBER, .0) if u <= 0 else [circle(c, x0 + (x1 - x0) * i - 26 * h1(int(t * 30), i, k, j), bd + 8 - 10 * h1(int(t * 30), j, i, k), 2, GOLD, .9 * sp) for j in range(5)])
        if sp > .05: [c.drawRect(skia.Rect.MakeXYWH((h1(i, 2) * 2600 - tr * 2.4) % 2600 - 300, bd - 120 + h1(i, 4) * 110, 200 * sp, 2), P((1, 1, 1), .25 * sp)) for i in range(10)]
    text(c, f"{250 * sp:.0f}", 340, 960, 110, 200, p["near"], S(t, a + .4, a + 1), "r"); text(c, "km/h", 358, 960, 28, 400, p["near"], .8 * S(t, a + .4, a + 1), "l")
    # the pedal
    al = S(t, lets - 2.2, lets - 1.6) * (1 - S(t, go + 1.2, go + 1.8)); up = S(t, lets, lets + .5)
    if al > 0:
        with layer(c, al):
            x, y = 330, 250; circle(c, x, y, 118, (.05, .07, .08), .82); circle(c, x, y, 118, INK, .8, 2); line(c, x - 70, y + 52, x + 70, y + 52, INK, .8, 3); with_ = lerp(-7, -28, up)
            with xf(c, x - 58, y + 46, 1, with_): c.drawRoundRect(skia.Rect.MakeXYWH(0, -9, 118, 12), 5, 5, P(mix(INK, EMBER, up)))
            f = 1 - up
            if f > 0:
                with xf(c, x + 6, y + 14 - 40 * up, 1, -7): c.drawPath(smooth_path([(-60, 14), (-58, -8), (-30, -16), (-24, -66), (12, -66), (14, -10), (56, 0), (64, 14)], True), P(INK, .9 * f))
            for i in range(2): q = (t * 1.6 + i / 2) % 1; circle(c, x, y, 118 + 50 * q, EMBER, (1 - q) * up, 2)
            text(c, "dead man’s switch", x, y + 162, 25, 400, p["near"], .95)

# ============================================================ the sky
_BIG = np.nonzero(NPOP > 1.3e6)[0]
def _routes():
    r = np.random.default_rng(17); n = 3400; w = (NB[_BIG] ** 1.0); w = w / w.sum(); A = r.choice(_BIG, n * 5, p=w); B = r.choice(_BIG, n * 5, p=w); d = np.degrees(np.arccos(np.clip((_NV[A] * _NV[B]).sum(1), -1, 1))); k = (d > 4) & (d < 118) & (r.random(n * 5) < np.exp(-d / 38) + .06); A, B, d = A[k][:n], B[k][:n], d[k][:n]; q = r.random((len(A), 4)); return np.concatenate([_NV[A], _NV[B], d[:, None], q], 1).astype(np.float32)
from kit import _NV
_RT = cached("gone_routes", _routes)
def planes(c, cx, cy, R, rot, tilt, t, alive=None, a=1.0, straight=0.0, tail=2.4, col=INK, r=1.7):
    """Aircraft on great circles between big cities"""
    A, B, d, q = _RT[:, :3], _RT[:, 3:6], np.radians(_RT[:, 6]), _RT[:, 7:]; M = rotm(rot, tilt); u0 = (q[:, 0] + t * .0135 / np.maximum(d, .15)) % 1.0
    def pos(u): s = np.sin(d); return ((np.sin((1 - u) * d) / s)[:, None] * A + (np.sin(u * d) / s)[:, None] * B) @ M.T
    p = pos(u0); g = pos(np.maximum(0, u0 - np.radians(tail) / d)); v = (p[:, 2] > .03) * (1.0 if alive is None else alive); X, Y = cx + p[:, 0] * R, cy - p[:, 1] * R; GX, GY = cx + g[:, 0] * R, cy - g[:, 1] * R; v = v * (X > -20) * (X < W + 20) * (Y > -20) * (Y < H + 20)
    for lo in (.05, .35, .7):
        s = (v > lo) & (v <= lo + .35); path = skia.Path(); [(path.moveTo(x0, y0), path.lineTo(x1, y1)) for x0, y0, x1, y1 in zip(GX[s].tolist(), GY[s].tolist(), X[s].tolist(), Y[s].tolist())]; c.drawPath(path, P(col, a * .30 * (lo + .3), 1.1)); dots(c, np.stack([X[s], Y[s]], 1), r, mix(col, (1, 1, 1), .4), a * (lo + .3))
def dayearth(c, cx, cy, R, rot, tilt, k=1.0, land_=.62):
    c.drawCircle(cx, cy, R * 1.35, P(shader=rgrad((cx, cy), R * 1.35, [(COLD, 0), (COLD, 0), (COLD, .24 * k), (COLD, 0)], [0, .72, .742, 1]))); c.drawCircle(cx, cy, R, P(shader=rgrad((cx - R * .35, cy - R * .4), R * 1.7, [((.105, .15, .18), k), ((.045, .062, .078), k), ((.02, .027, .036), k)]))); geo.globe_dots(c, cx, cy, R, rot, tilt, (.55, .66, .66), land_ * k, 1.7 * max(1, R / 420) ** .5)
@scene(T.s("h5") - .5, T.s("h6") - .1, .8, .5)
def lookup(c, t):
    """From the street to the thin white lines above it."""
    a, b = T.s("h5") - .5, T.s("h6") - .1; k = smoother(seg(t, a, a + 2.2)); p = SKY["day"]; dy = 620 * k; c.drawRect(skia.Rect.MakeWH(W, H), P(shader=lgrad((0, -620 + dy), (0, 850 + dy), [mix(p["top"], (.25, .40, .47), .6), p["top"], p["mid"], p["low"]], [0, .42, .72, 1])))
    for i, (x0, y0, dx, dy_, sp) in enumerate(((300, 330, 1.0, -.22, 74), (1500, 150, -1.0, -.12, 88), (760, 640, 1.0, -.42, 60), (1250, 560, -.8, -.55, 66), (150, 90, 1, .10, 82), (1780, 760, -1, -.30, 70))):
        q = sp * (t - a) + 150 * i % 260 + 160; x, y = x0 + dx * q, y0 + dy_ * q - 620 + dy + 100; L_ = 700; n = 26
        for j in range(n): u = j / n; e = 1 - u; wd = 2 + 15 * u; c.drawLine(x - dx * L_ * u, y - dy_ * L_ * u, x - dx * L_ * (u + 1.15 / n), y - dy_ * L_ * (u + 1.15 / n), P((1, 1, 1), .55 * e ** 1.3 * S(u, .02, .09), wd, cap=False))
        an = math.degrees(math.atan2(dy_, dx)); 
        with xf(c, x, y, .9, an): c.drawPath(_plane(), P((.95, .97, .97)))
    c.save(); c.translate(0, dy); street_only = SKY["day"]; c.restore()
    if k < 1: c.save(); c.translate(0, dy * 1.32); street(c, p, 3300, hs=.72, bare=True); c.restore()
@functools.lru_cache(None)
def _plane(): return svg_path("M26,0 C24,-2.4 18,-2.8 10,-2.8 L4,-2.8 L-8,-20 L-12,-20 L-5,-2.6 L-16,-2.4 L-21,-8 L-24,-8 L-21,0 L-24,8 L-21,8 L-16,2.4 L-5,2.6 L-12,20 L-8,20 L4,2.8 L10,2.8 C18,2.8 24,2.4 26,0 Z")
@scene(T.s("h6") - .6, T.s("h7") + .1, .8, .6)
def sky(c, t):
    a, b = T.s("h6") - .6, T.s("h7") + .1; backdrop(c, .6); k = seg(t, a, b); R = lerp(455, 520, smooth(k)); rot = -45 + 4.2 * (t - a); ax = T.w("h6", "ten") - .3; dayearth(c, 1130, 540, R, rot, 34, S(t, a, a + 1)); al = np.clip((t - a - .4 - 2.2 * _RT[:, 8]) / .5, 0, 1); planes(c, 1130, 540, R, rot, 34, t, al)
    n = 12600 * outc(seg(t, ax, ax + 1.6)); text(c, f"{round(n, -2):,.0f}", 130, 520, 108, 200, INK, S(t, ax, ax + .5), "l", .01); label(c, "aircraft in the air, right now", 136, 566, t, ax + .4, 1e9, 18, align="l"); f = T.w("h6", "flying", 0) - .3; g = T.w("h6", "straight") - .3
    reveal(c, "on autopilot", 134, 650, t, f, 1e9, 34, 300, EMBER, 1, "l"); u = S(t, g, g + 1.2)
    if u > 0: line(c, 136, 720, 520, 720, INK, .35 * u, 1.4, 1, (4, 9)); 
    if u > 0:
        with xf(c, 136 + 384 * outc(seg(t, g, g + 5)), 720, 1.0, 0): c.drawPath(_plane(), P(INK, u))

# ============================================================ 2005
def _track():
    p = [(33.63, 34.88), (32.6, 35.15), (30.9, 35.75), (29.0, 36.45), (27.2, 37.0), (25.6, 37.42), (24.62, 37.72)]; q = []
    for i in range(10):
        for th in np.linspace(0, 2 * np.pi, 34, endpoint=False): s, co = math.sin(th), math.cos(th); x = .115 * co + .16 * np.sign(s) * min(1, abs(s) * 3) * 0; q.append((24.42 + .22 * co + .012 * math.sin(i * 2.1), 37.60 + .085 * s + .03 * co + .010 * math.cos(i * 1.7)))
    a = np.array(p); u = np.linspace(0, len(a) - 1, 260); a = np.stack([np.interp(u, np.arange(len(a)), a[:, k]) for k in (0, 1)], 1); return np.concatenate([a, np.array(q)])
_TK = _track(); _TKN = 260
@scene(T.s("h7") - .5, T.s("h8") + .1, .9, .9)
def athens(c, t):
    a, b = T.s("h7") - .5, T.s("h8") + .1; backdrop(c, .55); f0 = T.w("h7", "airliner") - .6; cp = T.w("h7", "circled") - .5; k = smoother(seg(t, cp - 2.2, cp + 1.6)); R = lerp(6100, 17500, k); lo, la = lerp(28.6, 24.42, k), lerp(36.4, 37.62, k); cx, cy = lerp(W / 2 + 70, W / 2 + 190, k), H / 2
    c.drawRect(skia.Rect.MakeWH(W, H), P((.055, .080, .098))); x, y, z = geo.ortho(_CL[:, 0], _CL[:, 1], lo, la); px, py = cx + x * R, cy - y * R; path = skia.Path()
    for s, e in _CS:
        X, Y = px[s:e], py[s:e]
        if X.max() < -200 or X.min() > W + 200 or Y.max() < -200 or Y.min() > H + 200 or z[s:e].min() < .3: continue
        path.addPoly([skia.Point(*v) for v in zip(X.tolist(), Y.tolist())], True)
    path.setFillType(skia.PathFillType.kWinding); c.drawPath(path, P((.135, .155, .165))); c.drawPath(path, P((.42, .52, .56), .7, 1.2))
    pr = lerp(0, _TKN, smooth(seg(t, f0, cp - .3))) if t < cp - .3 else _TKN + (len(_TK) - _TKN - 1) * seg(t, cp - .3, b + .6) ** .9; X, Y, _ = geo.ortho(_TK[:, 0], _TK[:, 1], lo, la); P_ = np.stack([cx + X * R, cy - Y * R], 1); n = int(pr); 
    if n > 1: c.drawPath(poly(P_[:min(n, _TKN) + 1]), P(EMBER, .85, 2.0)); s = max(_TKN, n - 110); (c.drawPath(poly(P_[_TKN:n + 1]), P(EMBER, .30, 1.5)), c.drawPath(poly(P_[s:n + 1]), P(EMBER, .9, 2))) if n > _TKN + 1 else None
    if t > f0: q = P_[n] + (P_[min(n + 1, len(P_) - 1)] - P_[n]) * (pr - n); d = P_[min(n + 2, len(P_) - 1)] - P_[max(0, n - 1)]; glow(c, q[0], q[1], 90, EMBER, .45); w_ = T.w("h7", "waiting") - .3; [circle(c, q[0], q[1], 20 + 210 * ((t * .55 + i / 3) % 1), INK, .5 * (1 - (t * .55 + i / 3) % 1) * S(t, w_, w_ + .5), 1.5) for i in range(3)]
    if t > f0:
        with xf(c, q[0], q[1], 1.15, math.degrees(math.atan2(d[1], d[0]))): c.drawPath(_plane(), P((1, .95, .88)))
    for nm, lon, lat, w, dy in (("Athens", 23.94, 37.94, "Athens", -26), ("Larnaca", 33.63, 34.88, "airliner", 44)): xx, yy, _ = geo.ortho(lon, lat, lo, la); xx, yy = cx + float(xx) * R, cy - float(yy) * R; circle(c, xx, yy, 6, INK, .9 * S(t, T.w("h7", w) - .4, T.w("h7", w))); label(c, nm, xx, yy + dy, t, T.w("h7", w) - .3, 1e9, 19, INK, .95)
    label(c, "14 August 2005", 110, 960, t, a + .5, 1e9, 20, INK, .8, "l"); mn = 70 * seg(t, T.w("h7", "circled") - .3, b - .8); text(c, f"{mn:.0f} min", 108, 900, 84, 200, EMBER, S(t, T.w("h7", "circled") - .4, T.w("h7", "circled") + .2), "l", 0)
def _loadcoast():
    P0 = [q for q in geo._polys("50m_land.json")]; L = [np.asarray(r[0], float) for r in P0]; L = [l for l in L if l[:, 0].max() > 15 and l[:, 0].min() < 42 and l[:, 1].max() > 28 and l[:, 1].min() < 45]; return L
def _near():
    L = _loadcoast(); out = []
    for l in L:
        if len(l) > 4000: l = l[(np.abs(l[:, 0] - 28) < 34) & (np.abs(l[:, 1] - 37) < 24)]
        out.append(l)
    return out
_cl = _near(); _CL = np.concatenate(_cl); _i = np.cumsum([0] + [len(l) for l in _cl]); _CS = list(zip(_i[:-1], _i[1:]))

@scene(T.s("h8") - .5, T.s("y1") + .1, .9, .9)
def emptysky(c, t):
    a, b = T.s("h8") - .5, T.s("y1") + .1; backdrop(c, .6); go = a + .7; em = T.w("h8", "empty") + .5; hr = 24 * seg(t, go, em + .3); R = 520; rot = -20 + 6 * (t - a) + 20 * seg(t, go, em); fuel = .6 + 15.5 * _RT[:, 9] ** 1.6 * (.35 + .65 * np.minimum(1, _RT[:, 6] / 70)); al = np.clip((fuel - hr) / .35, 0, 1); dayearth(c, 1130, 540, R, rot, 30, 1); planes(c, 1130, 540, R, rot, 30, t, al); fade = np.clip((hr - fuel) / 1.4, 0, 1); s = (fade > 0) & (fade < 1)
    n = 12600 * al.mean(); text(c, f"{round(n, -2) if n > 200 else round(n):,.0f}", 130, 520, 108, 200, mix(INK, COLD, seg(hr, 0, 16)), 1, "l", .01); label(c, "still in the air", 136, 566, t, a + .2, 1e9, 18, align="l"); text(c, f"+{hr:.0f} h", 134, 660, 40, 300, EMBER, S(t, go - .2, go + .3), "l")

# ============================================================ you
@scene(T.s("y1") - .5, T.s("y2") + .1, .9, .8)
def inkitchen(c, t):
    a, b = T.s("y1") - .5, T.s("y2") + .1; k = seg(t, a, b)
    with xf(c, W / 2, 600, lerp(1.10, 1.16, smooth(k)), 0, px=900, py=620):
        kitchen(c, t, .3); x, wk = arrive(880, t, a + 2.3, 88, 560); person(c, x, 1010, 560, (.075, .085, .09), rim=((1, .90, .70), .45), face=1, **wk)

_WHO = [("Mum", 760, 250, 0), ("Sam", 1180, 190, 1), ("Priya", 1560, 330, 1), ("Leo", 1130, 470, 1), ("Home", 1500, 640, 2)]
@scene(T.s("y2") - .4, T.w("y2", "The", 1) - .1, .7, .6)
def calls(c, t):
    a = T.s("y2") - .4; b = T.w("y2", "The", 1) - .1; c.drawPaint(P((.030, .034, .042))); glow(c, 380, 560, 900, (.30, .42, .50), .20); tw_ = [T.w("y2", "mother") - .3, T.w("y2", "friends") - .4, T.w("y2", "number") - .3]; rg = T.w("y2", "rings") - .3; kx, ky = 420, 520
    J = person(c, 360, 1010, 620, (.055, .06, .07), pose="stand", pose2="hands", k2=1, h1_=(.19, -.09), h2_=(.17, -.09), top=mix(EMBER, (.05, .05, .06), .35), light=(470, 560, 420, .30), gaze=-.10); kx, ky = np.mean([J["LeftHand"], J["RightHand"]], 0) + [44, -40]; c.save(); c.translate(kx, ky); c.rotate(-62); c.drawRoundRect(skia.Rect.MakeXYWH(-34, -5, 68, 9), 4, 4, P((.10, .11, .12))); c.drawRoundRect(skia.Rect.MakeXYWH(-30, -7, 60, 3), 1, 1, P((.75, .88, .95))); c.restore(); glow(c, kx, ky, 260, (.60, .78, .88), .42)
    for i, (n, x, y, g) in enumerate(_WHO):
        s = tw_[g] + (i - 1) * .35 * (g == 1); k = S(t, s, s + .7)
        if k <= 0: continue
        d = math.hypot(x - kx, y - ky); ux, uy = (x - kx) / d, (y - ky) / d; line(c, kx + ux * 60, ky + uy * 60, x - ux * 62, y - uy * 62, INK, .28 * k, 1.4, k, (3, 9)); r = 50; circle(c, x, y, r, (.075, .085, .10), k); circle(c, x, y, r, INK, .75 * k, 2); text(c, n, x, y + 8, 26, 400, INK, k)
        for j in range(3): u = (t * .55 - j * .12 - i * .13) % 1; circle(c, x, y, r + 70 * u, EMBER, .75 * (1 - u) * S(u, 0, .1) * k * (.45 + .55 * S(t, rg, rg + .3)), 1.8)
        for j in range(3): u = (t * .7 + j / 3) % 1; circle(c, kx + ux * (60 + (d - 122) * u), ky + uy * (60 + (d - 122) * u), 3, EMBER, k * math.sin(u * math.pi))
        label(c, "no answer", x, y + 92, t, s + 1.6, 1e9, 14, INK, .55)

@scene(T.w("y2", "The", 1) - .6, T.s("y3") + .1, .7, .7)
def exchange(c, t):
    """The call goes all the way through. Every machine does its part."""
    a, b = T.w("y2", "The", 1) - .6, T.s("y3") + .1; c.drawPaint(P((.030, .034, .042))); an = T.w("y2", "answer", 0) - .5; st = [(300, "you"), (740, "mast"), (1180, "exchange"), (1620, "phone")]; y = 520; z = lerp(1.0, 1.04, seg(t, a, b))
    with xf(c, W / 2, H / 2, z, 0, px=W / 2, py=H / 2):
        for i in range(3): x0, x1 = st[i][0] + 96, st[i + 1][0] - 96; k = S(t, a + .3 + i * .4, a + .9 + i * .4); line(c, x0, y, x1, y, INK, .35, 1.6, k, (3, 9)); [circle(c, x0 + (x1 - x0) * ((t * .8 + j / 4 - i * .1) % 1), y, 3.6, EMBER, k * math.sin(math.pi * ((t * .8 + j / 4 - i * .1) % 1))) for j in range(4)]
        k = [S(t, a + .1 + i * .4, a + .8 + i * .4) for i in range(4)]; x = st[0][0]; person(c, x, y + 120, 230, (.42, .44, .46), k[0], pose="stand"); x = st[1][0]
        for s in (-1, 1): line(c, x + s * 46, y + 110, x + s * 6, y - 110, INK, .85 * k[1], 2.4)
        for j in range(5): q = j / 5; w0, w1 = 46 - 40 * q, 46 - 40 * (q + .2); y0, y1 = y + 110 - 220 * q, y + 110 - 220 * (q + .2); line(c, x - w0, y0, x + w1, y1, INK, .55 * k[1], 1.5); line(c, x + w0, y0, x - w1, y1, INK, .55 * k[1], 1.5)
        for j in range(3): u = (t * .9 + j / 3) % 1; [arc(c, x, y - 114, 18 + 60 * u, a0, 70, EMBER, .8 * (1 - u) * k[1], 2) for a0 in (-35, 145)]
        x = st[2][0]
        for j in range(3):
            xx = x - 66 + j * 46; c.drawRoundRect(skia.Rect.MakeXYWH(xx, y - 92, 40, 196), 4, 4, P(INK, .80 * k[2], 2)); 
            for m in range(11): on = h1(j, m, int(t * 5 + 3 * h1(j, m))) > .4; c.drawRect(skia.Rect.MakeXYWH(xx + 7, y - 82 + m * 17, 14, 4), P(INK, .30 * k[2])); circle(c, xx + 31, y - 80 + m * 17, 2.6, MOSS if on and h1(j, m) > .3 else EMBER, (.95 if on else .2) * k[2])
        x = st[3][0]; j = math.sin(t * 70) * 2.2 * (1 if (t * .55) % 1 < .5 else 0); c.drawRect(skia.Rect.MakeLTRB(x - 120, y + 96, x + 120, y + 104), P(INK, .6 * k[3])); [line(c, x + q, y + 104, x + q, y + 190, INK, .6 * k[3], 4) for q in (-100, 100)]; c.drawRoundRect(skia.Rect.MakeXYWH(x - 46 + j, y + 84, 92, 11), 5, 5, P(INK, k[3])); glow(c, x, y + 80, 150, (.7, .85, .95), .55 * k[3])
        for m in range(3): u = (t * .55 + m * .14) % 1; arc(c, x, y + 84, 40 + 110 * u, 205, 130, EMBER, .8 * (1 - u) * k[3], 2.2)
        ghost(c, x + 78, y + 196, 330, .75 * S(t, an, an + .8), who="mwoman", face=-1)
    for i, n in enumerate(("you", "mast", "exchange", "her phone")): label(c, n, st[i][0], 812, t, a + .4 + i * .4, 1e9, 17, INK, .7)

@scene(T.s("y3") - .4, T.e("y3") + 1.2, .9, .8)
def shout(c, t):
    a, b = T.s("y3") - .4, T.e("y3") + 1.2; p = SKY["day"]; sh = T.w("y3", "shout") - .1; fa = T.w("y3", "far") - 1.2; z = lerp(1.65, 1.0, smoother(seg(t, sh + .2, b))); x, wk = arrive(960, t, sh - .4, 84, 176)
    with xf(c, W / 2, lerp(760, 720, seg(z, 1.65, 1)), z, 0, px=960, py=lerp(820, 720, seg(z, 1.65, 1))):
        street(c, p, 4300, sun=(330, 300, .8, 34), hs=.86); car(c, 380, 944, 92, mix(p["near"], p["far"], .35)); car(c, 1600, 944, 92, (.52, .30, .24), face=-1); person(c, x, 912, 176, mix(p["near"], (0, 0, 0), .3), gaze=.10 * S(t, sh - .3, sh), **wk)
        for j, t0 in enumerate((sh, sh + 1.9, fa + .9)):
            for i in range(4):
                u = t - t0 - i * .16; r = 700 * u
                if u > 0: arc(c, 975, 762, 24 + r, 180, 180, (1, 1, 1), .62 * math.exp(-u * .95), 2.4); arc(c, 975, 762, 24 + r, 0, 28, (1, 1, 1), .5 * math.exp(-u * .95), 2.2); arc(c, 975, 762, 24 + r, 152, 28, (1, 1, 1), .5 * math.exp(-u * .95), 2.2)
@scene(T.e("y3") + .9, T.s("p1") - .2, .6, .6)
def card_night(c, t): t0 = T.e("y3") + 1.0; card(c, t, t0, T.s("p1") - .2, "THE FIRST NIGHT", lambda tt: np.clip(.20 - .035 * (tt - t0), .03, .2), (0, .6, 1.2, 1.8, 2.9))
