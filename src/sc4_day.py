"""The first day: the river, ten organisms, the choice, fire, the man in the ice, and the real sky of 3000 BC."""
from world import *
from scenes import scene
from timeline import T
from sc2_world import card
from icons import *
import stars as sk
import geo

# ============================================================ thirsty; the factory that isn't there
def factory(c, x, y, s, k, a):
    """Dashed outline of a building that will not exist for 4,800 years."""
    if a <= .003: return
    c.save(); c.translate(x, y); c.scale(s, s); D = (9, 8)
    draw_on(c, poly([(-190, 0), (-190, -78), (-140, -112), (-140, -78), (-90, -112), (-90, -78), (-40, -112), (-40, -78), (96, -78), (96, 0)]), k, INK, a, 2.2 / s, dash=D)
    for i, (xx, h, w) in enumerate(((4, 210, 15), (50, 246, 16), (128, 180, 14))): draw_on(c, poly([(xx - w, -78 if i < 2 else 0), (xx - w * .72, -h), (xx + w * .72, -h), (xx + w, -78 if i < 2 else 0)]), seg(k, .2 + .1 * i, .9), INK, a, 2.2 / s, dash=D)
    for i in range(5): draw_on(c, poly([(-172 + i * 36, -22), (-172 + i * 36, -46), (-154 + i * 36, -46), (-154 + i * 36, -22), (-172 + i * 36, -22)]), seg(k, .5, 1), INK, a * .7, 1.8 / s, dash=(5, 5))
    c.restore()
@scene(T.s("d1") - .45, T.s("d3") + .2, .7, .5)
def river(c, t):
    a, b = T.s("d1") - .45, T.s("d3") + .2; k = seg(t, a, b); L = land(); p = lpal("noon", "late", .45); z = lerp(1.0, 1.09, smooth(k)); f1, f2 = T.w("d2", "factory") - .35, T.w("d2", "factory", 1) - .35
    with xf(c, W / 2, 640, z, 0, px=1010, py=650):
        L.draw(c, p, cam=2620 + 10 * (t - a), river=2520, t=t, sun=(520, 250), sunr=44); birds(c, t - a, 300, 330, 5, mix(p["near"], p["far"], .4), .5)
        hz = 646; ev = S(t, f2 + .1, f2 + .9); u = clamp((t - f1) / 1.5); factory(c, 1330, hz, .86, ioc(u), .95 * (1 - ev) * S(t, f1, f1 + .3))
        r = np.random.default_rng(5)
        for i in range(70):                                 # it blows away as dust
            if ev <= 0 or ev >= 1: break
            x, y = 1330 + r.uniform(-170, 120), hz - r.uniform(0, 200) ** 1.0 * r.random(); q = ev * r.uniform(.6, 1.4); circle(c, x + 130 * q * r.uniform(.4, 1.4), y - 40 * q * r.random(), 1.7, INK, .7 * math.sin(min(1, q) * math.pi))
        if t > f1: 
            sm = S(t, f1 + .7, f1 + 1.6) * (1 - ev)
            for i, (xx, h) in enumerate(((1333, 184), (1373, 215), (1440, 158))):
                for j in range(4): q = ((t * .33 + j / 4 + i * .13) % 1); circle(c, xx + 70 * q + 10, hz - h - 60 * q, 9 + 22 * q, INK, .45 * sm * (1 - q) * S(q, 0, .15), 1.6, dash=(6, 6))
        x = lerp(560, 700, smooth(seg(t, a, a + 4.2))); person(c, x, 800, 84, mix(p["near"], p["far"], .12), pose="walk" if t < a + 4.0 else "stand", ph=t * 4.4)
    label(c, "14:00", 150, 160, t, a + .5, T.s("d2") - .1, 20, p["near"], .8, "l")

# ============================================================ upstream
_SRC = [("deer", -1000, "deer"), ("beavers", -2050, "beaver"), ("cattle", -3050, "cow"), ("people", -4150, "people")]
def _upcam(t):
    keys = [(T.s("d3") - .3, 0)] + [(T.w("d3", w) + .15, x + 60) for w, x, _ in _SRC] + [(T.w("d3", "people") + 1.15, _SRC[-1][1] + 40), (T.w("d3", "ill") + .1, 60)]
    if t <= keys[0][0]: return 0.0
    for (t0, x0), (t1, x1) in zip(keys[:-1], keys[1:]):
        if t < t1: return lerp(x0, x1, smooth(seg(t, t0, t1)))
    return keys[-1][1]
_dr = np.random.default_rng(17); _DRIFT = [(_dr.integers(0, 4), _dr.random(), _dr.uniform(.0, 1), _dr.uniform(3.2, 6.5), _dr.uniform(0, 6.28)) for _ in range(260)]
@scene(T.s("d3") - .3, T.w("d3", "ten") + .15, .5, .5)
def upstream(c, t):
    a, b = T.s("d3") - .3, T.w("d3", "ten") + .15; L = land(); p = lpal("noon", "late", .75); cx = _upcam(t); cam = 5200 + cx; wl = 748
    L.draw(c, p, cam=cam * .55, hor=600, t=t, sun=(960, 300), sunr=50, near=False); dk = mix(p["near"], p["far"], .10)
    X = lambda x, z=1.0: W / 2 + (x - cx) * z
    put(c, L.f3 and L.g1, -cam * 1.0, wl - 128, 1.0, lgrad((0, wl - 80), (0, wl + 60), [mix(p["near"], p["far"], .32), mix(p["near"], p["far"], .16)]), below=False)
    # the river, side on
    c.drawRect(skia.Rect.MakeLTRB(0, wl, W, H), P(shader=lgrad((0, wl), (0, H), [mix(p["low"], p["sun"], .15), mix(p["mid"], p["low"], .25), mix(p["top"], p["near"], .55)], [0, .32, 1])))
    r = np.random.default_rng(9)
    for i in range(150):
        q = r.random() ** 1.4; yy = wl + 6 + 250 * q; ln = r.uniform(20, 120) * (.5 + q); xx = (r.uniform(0, W + 400) + 190 * (.6 + q) * t - cx * (1 + .15 * q)) % (W + 400) - 200; line(c, xx, yy, xx + ln, yy, p["sun"], .30 * r.random(), 1 + 1.6 * q)
    line(c, 0, wl, W, wl, p["near"], .35, 2)
    # sources
    for (w, sx, kind) in _SRC:
        x = X(sx); 
        if not -500 < x < W + 500: continue
        y = wl - 18
        if kind == "deer": sil(c, "deer1", x - 90, y - 14, 178, dk); sil(c, "roe1", x + 120, y - 4, 108, dk, flip=True); sil(c, "roe2", x + 230, y - 22, 96, dk)
        if kind == "beaver": 
            sil(c, "beaver", x + 40, y + 10, 74, dk); q = np.random.default_rng(4)
            for i in range(26): u = q.uniform(-1, 1); y0 = y + 22 - (1 - u * u) * 70 * q.random(); c.save(); c.translate(x - 190 + u * 130, y0); c.rotate(q.uniform(-32, 32)); c.drawLine(-46, 0, 46, 0, P(mix(dk, p["far"], .12 * q.random()), 1, q.uniform(5, 10))); c.restore()
        if kind == "cow": sil(c, "cow1", x - 120, y - 6, 132, dk); sil(c, "cow1", x + 90, y - 16, 124, dk, flip=True); sil(c, "cow1", x + 290, y - 22, 116, dk)
        if kind == "people":
            person(c, x - 60, y, 158, dk, pose="kneel", cloak=True, top=None, hair=True); person(c, x + 40, y - 8, 164, dk, pose="stand", cloak=True, top=None, hair=True, face=-1); person(c, x + 130, y - 4, 104, dk, pose="walk", ph=t * 5, top=None, cloak=True)
            q = skia.Path(); q.moveTo(x - 420, y - 60); q.lineTo(x - 330, y - 196); q.lineTo(x - 170, y - 196); q.lineTo(x - 90, y - 60); q.close(); c.drawPath(q, P(mix(dk, p["far"], .10))); c.drawRect(skia.Rect.MakeLTRB(x - 392, y - 66, x - 116, y + 6), P(mix(dk, p["far"], .06)))
        tt = T.w("d3", w) - .05; label(c, w, x + (40 if kind != "beaver" else -20), wl - 260, t, tt, b, 22, p["near"], .9)
    if X(0) < W + 300: person(c, X(0), wl - 6, 168, dk, pose="stand" if t < T.w("d3", "ill") - .2 else "kneel", face=-1)
    # what they leave behind drifts down to you
    end = T.w("d3", "ill") + .6
    for (s, u0, q, sp, ph) in _DRIFT:
        sx = _SRC[s][1]; t0 = T.w("d3", _SRC[s][0]) + .2 + u0 * 4.0; dist = -40 - sx; trav = max(1.2, (end + .9 * q) - t0); m = seg(t, t0, t0 + trav)
        if m <= 0: continue
        x = X(sx + 60 * (q - .5) + dist * m ** 1.35); y = wl + 26 + 150 * q + 9 * math.sin(t * 2.2 + ph)
        if -20 < x < W + 20: al = S(m, 0, .02); circle(c, x, y, 11 + 4 * q, EMBER, .20 * al, blur=5); circle(c, x, y, 3.8 + 2.0 * q, (.86, .30, .08), al)

# ============================================================ ten
_bg = np.random.default_rng(3); _TEN = [(math.cos(i * 2.399) * (.18 + .62 * math.sqrt((i + .5) / 10)), math.sin(i * 2.399) * (.18 + .62 * math.sqrt((i + .5) / 10)), _bg.uniform(0, 6.28)) for i in range(10)]
def organism(c, x, y, s, rot, col=EMBER, a=1.0, ph=0.0):
    """A small rod with a tail."""
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); q = skia.Path(); q.moveTo(-1, 0)
    for i in range(1, 15): q.lineTo(-1 - i * .16, .26 * math.sin(i * .8 - ph) * (i / 14) ** .5)
    c.drawPath(q, P(col, a * .6, .10)); c.drawLine(-.62, 0, .62, 0, P(col, a, .92)); c.drawCircle(.30, -.12, .16, P(mix(col, (1, 1, 1), .55), a * .8)); c.restore()
@scene(T.w("d3", "ten") - .35, T.s("d5") + .15, .5, .6)
def ten(c, t):
    a, b = T.w("d3", "ten") - .35, T.s("d5") + .15; c.drawPaint(P((.024, .027, .032))); cx, cy = W / 2, H / 2; q4 = T.s("d4"); R = lerp(390, 352, outc(seg(t, a, a + 1.6))) * (1 + .05 * S(t, q4 - .2, b)); k = S(t, a, a + .7)
    c.drawCircle(cx, cy, R, P(shader=rgrad((cx - 60, cy - 90), R * 1.35, [mix(COLD, (1, 1, 1), .10), mix(COLD, BG, .45), mix(COLD, BG, .84)], [0, .55, 1]), a=k * .62)); circle(c, cx, cy, R, INK, .55 * k, 1.8); arc(c, cx, cy, R - 20, 200, 62, INK, .35 * k, 3)
    for i, (x, y, ph) in enumerate(_TEN):
        q = a + .35 + i * .10; m = outc(seg(t, q, q + .7)); X = cx + (x * R * .92) + 13 * math.sin(t * .9 + ph) + 5 * math.sin(t * 2.1 + ph * 2); Y = cy + y * R * .92 + 12 * math.cos(t * .8 + ph * 1.7); rot = math.degrees(ph) + 26 * math.sin(t * .6 + ph)
        u = seg(t, q4 - .05 + i * .055, q4 + 1.0 + i * .055); 
        if 0 < u < 1: circle(c, X, Y, 16 + 46 * outc(u), EMBER, .8 * (1 - u), 2)
        glow(c, X, Y, 64, EMBER, .55 * m); organism(c, X, Y, 13 * m, rot, EMBER, m, t * 13 + ph)
    n = int(clamp((t - a - .3) / 1.0) * 10); text(c, f"{n}", cx + R + 80, cy + 28, 150, 200, INK, k * S(t, a + .3, a + .8), "l", 0); label(c, "organisms can be enough", cx + R + 86, cy + 74, t, a + .8, b - .1, 18, INK, .7, "l")
    label(c, "Shigella · Giardia", cx - R - 80, cy + 6, t, q4 + .5, b - .1, 18, INK, .6, "r")

# ============================================================ drink / don't
@scene(T.s("d5") - .3, T.s("d6") + .1, .6, .5)
def choice(c, t):
    a, b = T.s("d5") - .3, T.s("d6") + .1; backdrop(c, .8); x0, dx = 330, 235; X = lambda d: x0 + 150 + d * dx; yt, yb, ym = 372, 680, 526
    s1, s2 = T.w("d5", "drink") - .2, T.w("d5", "sick") - 1.2; s3, s4 = T.w("d5", "dont") - .2, T.w("d5", "three") - .1; k0 = E(t, a + .2, 1.2)
    for d in range(0, 6): 
        al = S(t, a + .5 + d * .1, a + 1.1 + d * .1); line(c, X(d), 250, X(d), 806, INK, .10 * al, 1.2); text(c, "now" if d == 0 else f"day {d}", X(d), 850, 20, 400, INK, .55 * al, track=.08)
    line(c, 120, ym, X(0) - 60, ym, INK, .95, 3.2, k0); circle(c, X(0) - 60, ym, 8 * S(t, a + .9, a + 1.4), EMBER); glow(c, X(0) - 60, ym, 70, EMBER, .5 * S(t, a + .9, a + 1.4))
    # drink: survives, but the middle is uncertain
    x_ = X(0) - 60; p = skia.Path(); p.moveTo(x_, ym); p.cubicTo(x_ + 90, ym, x_ + 50, yt, X(.45), yt); p.lineTo(X(1.8), yt); draw_on(c, p, IO(t, s1, s1 + 1.1), INK, .95, 3.2)
    kk = seg(t, s2, s2 + 1.7); n = 240; pts = [(X(1.8 + 1.7 * i / n), yt + 34 * math.sin(i / n * math.pi) ** 1.2 * math.sin(i * .30 - t * 7)) for i in range(int(n * smooth(kk)) + 1)]
    if len(pts) > 2: c.drawPath(poly(pts), P(EMBER, 1, 3.2)); glow(c, pts[-1][0], pts[-1][1], 50, EMBER, .6 * (1 - S(kk, .9, 1)))
    line(c, X(3.5), yt, W - 60, yt, INK, .9 * S(t, s2 + 1.6, s2 + 1.9), 3.2, outc(seg(t, s2 + 1.6, s2 + 2.8)), dash=(3, 13))
    reveal(c, "Drink", X(.45), yt - 34, t, s1 + .4, b, 44, 300, INK, 1, "l"); label(c, "sick, maybe", X(2.65), yt - 62, t, s2 + .5, b, 19, EMBER, 1)
    # don't
    p = skia.Path(); p.moveTo(x_, ym); p.cubicTo(x_ + 90, ym, x_ + 50, yb, X(.45), yb); k3 = IO(t, s3, s3 + .9); draw_on(c, p, k3, INK, .95, 3.2); e = ioc(seg(t, s3 + .7, s4 + .25)); xe = lerp(X(.45), X(3), e)
    if e > 0:
        for i in range(60):
            u0, u1 = i / 60, (i + 1) / 60
            if u0 < e: line(c, lerp(X(.45), X(3), u0), yb, lerp(X(.45), X(3), min(u1, e)), yb, mix(INK, (.34, .37, .40), u0), .95, lerp(3.2, 1.4, u0))
    reveal(c, "Don’t", X(.45), yb + 66, t, s3 + .3, b, 44, 300, INK, 1, "l"); u = seg(t, s4, s4 + .9)
    if u > 0: circle(c, X(3), yb, 11 * outc(u), BG); circle(c, X(3), yb, 11 * outc(u), INK, .95, 2.6); circle(c, X(3), yb, 11 + 60 * outc(u), INK, .6 * (1 - u), 1.6); label(c, "dead", X(3) + 30, yb + 7, t, s4 + .15, b, 19, INK, .9, "l")

# ============================================================ everybody drinks
def lake(c, p, wl, cam, t, sun=None, sunr=46, k=1.0, st=None, stv=None):
    """Valley above its own reflection."""
    L = land(); L.draw(c, p, cam=cam, hor=wl - 2, t=t, sun=sun, sunr=sunr, near=False, meadow=False, stars=st); c.save(); c.clipRect(skia.Rect.MakeLTRB(0, wl, W, H)); c.save(); c.translate(0, 2 * wl); c.scale(1, -1)
    L.draw(c, p, cam=cam, hor=wl - 2, t=t, sun=sun, sunr=sunr, near=False, meadow=False, stars=stv); c.restore()
    c.drawRect(skia.Rect.MakeLTRB(0, wl, W, H), P(shader=lgrad((0, wl), (0, H), [(mix(p["top"], p["near"], .35), .26), (mix(p["top"], p["near"], .5), .72)]))); r = np.random.default_rng(2)
    for i in range(230):
        q = r.random() ** 1.7; yy = wl + 3 + (H - wl) * q; ln = (10 + 170 * q) * r.uniform(.4, 1.2); xx = (r.uniform(-200, W + 200) + 18 * t * (.3 + q)) % (W + 400) - 200; al = max(0, math.sin(t * r.uniform(.5, 1.3) + r.uniform(0, 6.28))) * r.random(); near = math.exp(-abs(xx - (sun[0] if sun else 960)) / 260)
        line(c, xx - ln / 2, yy, xx + ln / 2, yy, mix(p["low"], p["sun"], near), al * (.16 + .50 * near), .8 + 2.2 * q)
    line(c, 0, wl, W, wl, mix(p["low"], (1, 1, 1), .2), .35, 1.4); c.restore()
@scene(T.s("d6") - .4, T.s("d7") + .2, .6, .7)
def drinks(c, t):
    a, b = T.s("d6") - .4, T.s("d7") + .2; k = seg(t, a, b); p = lpal("late", "dusk", .22); z = lerp(1.0, 1.10, smooth(k)); wl = 600; dk = mix(p["near"], p["far"], .06); hx, hy = 938, 792
    with xf(c, 940, 640, z, 0, px=940, py=640):
        lake(c, p, wl, 3300, t, sun=(1290, 430), sunr=50); t0 = T.w("d6", "drinks") - .35
        for i in range(6):
            u = (t - t0 - i * .62) / 3.6
            if 0 < u < 1: rr = 26 + 620 * u ** .8; c.drawOval(skia.Rect.MakeLTRB(hx - rr, hy - rr * .20, hx + rr, hy + rr * .20), P(mix(p["low"], (1, 1, 1), .35), .75 * (1 - u) ** 1.5, 2.4 * (1 - u) + .7))
        bank = smooth_path([(-40, 716), (180, 724), (420, 742), (640, 764), (800, 786), (872, 806), (820, 850), (600, 930), (300, 1010), (-40, 1120)], True); c.drawPath(bank, P(dk))
        put(c, land().g2, -2100, 520, .62, lgrad((0, 700), (0, 900), [dk, dk]), a=0) if False else None
        r = np.random.default_rng(6)
        for i in range(150): x = r.uniform(-20, 800); y = np.interp(x, [-40, 420, 800], [718, 744, 788]) + 4; h_ = r.uniform(10, 54) * (1.2 - x / 1000); bb = r.normal(0, 9) + 3 * math.sin(t * 1.3 + x * .02); q = skia.Path(); q.moveTo(x, y); q.quadTo(x + bb * .2, y - h_ * .6, x + bb, y - h_); c.drawPath(q, P(dk, 1, 2))
        person(c, 812, 786, 330, dk, pose="drink")
        for i in range(5):                                  # drops
            u = ((t - t0) * 1.1 + i * .23) % 1
            if t > t0 + .3: circle(c, hx - 6 + i * 5, lerp(720, hy, u * u), 2.4, mix(p["sun"], (1, 1, 1), .3), .8 * (1 - u))

# ============================================================ a pot, a fire, a triangle
@scene(T.s("d7") - .35, T.s("d9") + .1, .6, .6)
def triangle(c, t):
    a, b = T.s("d7") - .35, T.s("d9") + .1; backdrop(c, .95); cx = W / 2; po, no = T.w("d7", "pot") - .35, T.w("d7", "dont") - .15; fi = T.w("d7", "fire") - .75; ex = T.w("d8", "fuel") - .9
    hp = T.w("d7", "help") - .35; wa = S(t, a, a + .5) * (1 - S(t, po - .7, po)); ho = S(t, hp - .4, hp + .5)
    if wa > 0:
        circle(c, cx, 540, 210, mix(COLD, EMBER, .55 * ho), .16 * wa); circle(c, cx, 540, 210, INK, .7 * wa, 1.8); rr = np.random.default_rng(9)
        for i in range(34): u = (t * rr.uniform(.7, 1.5) + rr.random()) % 1; xx = rr.uniform(-150, 150); hh = math.sqrt(210 ** 2 - xx * xx); circle(c, cx + xx + 5 * math.sin(t * 5 + i), 540 + hh - 2 * hh * u, 2 + 7 * u, INK, .5 * wa * ho * S(u, 0, .1) * (1 - S(u, .9, 1)), 1.5)
        for i, (x, y, ph) in enumerate(_TEN): q = S(t, hp - .1 + i * .05, hp + .35 + i * .05); X, Y = cx + x * 190 + 8 * math.sin(t * .9 + ph), 540 + y * 190 + 8 * math.cos(t * .8 + ph); glow(c, X, Y, 46, EMBER, .5 * wa * (1 - q)); organism(c, X, Y, 9, math.degrees(ph), mix(EMBER, (.30, .32, .34), q), wa * (1 - .5 * q), ph + t * 13 * (1 - q))
        label(c, "100 °C", cx, 820, t, hp - .2, po - .2, 20, INK, .8)
    ap = 1 - S(t, no + .15, no + 1.75); D = (10, 9); icon(c, "pot", 700, 540 + 30 * (1 - ap), 1.9, seg(t, po, po + 1.5), INK, .95 * ap, 2.6, dash=D)
    label(c, "a pot", 700, 760, t, po + .5, no + .9, 20, INK, .7); r = np.random.default_rng(3)
    if 0 < ap < 1:
        for i in range(44): an = r.uniform(0, 6.28); q = 1 - ap; circle(c, 700 + math.cos(an) * 130 * (1 + q * r.random()), 560 + math.sin(an) * 130 * (1 + .8 * q * r.random()) + 60 * q * q, 2.4, INK, .8 * ap)
    mv = IO(t, ex - .3, ex + .9); fx, fy, fs = lerp(1220, cx - 160, mv), lerp(540, 578, mv), lerp(1.55, .92, mv); icon(c, "flame", fx, fy, fs, seg(t, fi, fi + 1.4), INK, .95, 2.6, dash=D); label(c, "a fire", 1220, 760, t, fi + .5, ex - .1, 20, INK, .7)
    # the explanation
    R = 268; V = [(cx - 160 + R * math.cos(math.radians(q)), 560 + R * math.sin(math.radians(q))) for q in (-90, 150, 30)]; cu = [T.w("d8", w) - .15 for w in ("fuel", "oxygen", "heat")]
    for i in range(3): (x0, y0), (x1, y1) = V[i], V[(i + 1) % 3]; g = .16; line(c, lerp(x0, x1, g), lerp(y0, y1, g), lerp(x0, x1, 1 - g), lerp(y0, y1, 1 - g), INK, .55, 1.8, outc(seg(t, cu[i] + .1, cu[i] + .9)))
    for i, w in enumerate(("fuel", "oxygen", "heat")):
        x, y = V[i]; q = outq(seg(t, cu[i], cu[i] + .6)); circle(c, x, y, 30 * q, INK, .9, 2); circle(c, x, y, 9 * q, INK, .9); label(c, w, x, y - 56 if i == 0 else y + 74, t, cu[i] + .05, 1e9, 24, INK, .95)
    # a thermometer that does not care
    ta = S(t, cu[0] - .3, cu[0] + .5); gx, y0, y1 = 1400, 270, 800; w0 = T.w("d8", "warmer") - .3; jit = .04 * math.sin(t * 3)
    c.drawRoundRect(skia.Rect.MakeLTRB(gx - 13, y0, gx + 13, y1), 13, 13, P(INK, .8 * ta, 2)); circle(c, gx, y1 + 18, 30, BG, ta); circle(c, gx, y1 + 18, 30, INK, .8 * ta, 2); circle(c, gx, y1 + 18, 20, COLD, ta); yy = lerp(y1, y0, .17); line(c, gx, y1 + 10, gx, yy, COLD, ta, 12)
    for i in range(11): yk = lerp(y1 - 20, y0 + 20, i / 10); line(c, gx + 24, yk, gx + (44 if i % 5 == 0 else 34), yk, INK, .5 * ta, 1.5)
    text(c, "11 °C", gx + 74, yy + 14, 58, 200, INK, ta, "l", 0); label(c, "still", gx + 78, yy + 54, t, w0, 1e9, 20, COLD, 1, "l")

# ============================================================ four hundred degrees
def _curve(u, T_, seed=0, n=300):
    return None
@scene(T.s("d9") - .35, T.s("d10") + .1, .6, .7)
def drill(c, t):
    a, b = T.s("d9") - .35, T.s("d10") + .1; backdrop(c, .95, .3); d4 = T.w("d9", "four") - .2; ex = T.w("d9", "someone") - .1; yo = T.w("d9", "damp") - 1.1; mi = T.w("d9", "minute") - .1
    # the drill
    x, y = 430, 742; k = S(t, a, a + .8); spd = 9 if t < yo else 6.2; osc = math.sin(t * spd); hy = lerp(300, 470, (t * .34) % 1)
    c.drawRoundRect(skia.Rect.MakeLTRB(x - 220, y, x + 220, y + 46), 10, 10, P((.13, .14, .155), k)); c.drawRoundRect(skia.Rect.MakeLTRB(x - 220, y, x + 220, y + 46), 10, 10, P(INK, .75 * k, 2)); line(c, x, y + 4, x, 210, INK, .95 * k, 15); line(c, x, y + 4, x, 210, (.10, .11, .125), k, 11)
    for i in range(7): yy = 230 + i * 74 + 10 * osc; line(c, x - 5, yy + 6 * osc, x + 5, yy - 6 * osc, INK, .5 * k, 1.6)
    for s in (-1, 1):                                       # two palms
        px = x + s * 24; c.save(); c.translate(px, hy + s * osc * 34); c.rotate(s * -6); c.drawRoundRect(skia.Rect.MakeLTRB(-16, -62, 16, 62), 15, 15, P((.10, .11, .125), k)); c.drawRoundRect(skia.Rect.MakeLTRB(-16, -62, 16, 62), 15, 15, P(INK, .9 * k, 2.2)); [line(c, s * 16, -34 + j * 17, s * 4, -34 + j * 17, INK, .55 * k, 1.5) for j in range(4)]; c.restore()
        arc(c, x, 176, 40, 200 if s < 0 else 340, 60 * s * (.4 + .6 * abs(osc)), INK, .5 * k, 2)
    # dust
    amt = seg(t, T.w("d9", "dust") - .8, d4 + 3) * (1 if t < yo else .55); r = np.random.default_rng(8); n = int(170 * amt)
    for i in range(n): u = r.normal(0, 1); xx = x + 66 + u * 26; yy = y - 2 - max(0, (1 - abs(u) / 2.2)) * 34 * r.random(); circle(c, xx, yy, r.uniform(1.6, 3.4), mix((.42, .30, .21), (.20, .15, .12), r.random()), 1)
    # temperature against time
    X0, X1, Y0, Y1 = 860, 1770, 800, 220; fx = lambda s_: lerp(X0, X1, s_ / 180); fy = lambda v: lerp(Y0, Y1, v / 470); ka = E(t, a + .4, 1.1); line(c, X0, Y0, X1, Y0, INK, .6, 1.8, ka); line(c, X0, Y0, X0, Y1, INK, .6, 1.8, ka)
    for m in (1, 2, 3): text(c, f"{m} min", fx(m * 60), Y0 + 40, 19, 400, INK, .6 * S(t, a + 1.0, a + 1.6), track=.04); line(c, fx(m * 60), Y0, fx(m * 60), Y0 + 9, INK, .6 * ka, 1.6)
    k4 = outc(seg(t, d4, d4 + 1.1)); line(c, X0, fy(400), X1, fy(400), EMBER, .95, 2, k4, dash=(10, 9)); reveal(c, "400 °C", X0 + 18, fy(400) - 20, t, d4 + .1, 1e9, 46, 200, EMBER, 1, "l", 0)
    u = seg(t, ex + .2, mi + .5); s_ = np.linspace(0, 88 * u, 160); v = 15 + 420 * (1 - np.exp(-s_ / 34)) * (1 + .0 * s_) + 5 * np.sin(s_ * .9); hit = S(t, mi + .3, mi + .7)
    if u > 0: c.drawPath(poly(zip([fx(q) for q in s_], [fy(q) for q in v])), P(mix(INK, GOLD, hit), 1 - .45 * S(t, yo, yo + .6), 3.2)); q = (fx(s_[-1]), fy(v[-1])); glow(c, *q, 50 + 110 * hit, EMBER, .35 + .5 * hit); circle(c, *q, 5 + 5 * hit, GOLD); label(c, "someone who grew up doing this", fx(88) + 24, fy(v[-1]) - 26 if hit > 0 else -99, t, mi + .2, 1e9, 17, INK, .8, "l", track=.14)
    u = seg(t, yo + .5, b - .4)
    if u > 0:                                               # you
        s_ = np.linspace(0, 178 * u, 420); ph = (s_ % 44) / 44; top = np.array([150, 188, 171, 128, 90])[np.minimum(4, (s_ // 44).astype(int))]; v = 15 + top * np.where(ph < .72, 1 - np.exp(-ph * 3.0), (1 - np.exp(-2.16)) * np.exp(-(ph - .72) * 13)) + 4 * np.sin(s_ * 1.3)
        c.drawPath(poly(zip([fx(q) for q in s_], [fy(q) for q in v])), P(COLD, 1, 3.2)); circle(c, fx(s_[-1]), fy(v[-1]), 6, COLD); label(c, "you", fx(178) - 20, fy(236), t, yo + 1.0, 1e9, 20, COLD, 1, "r")
    # what you have
    for i, (w, ic, tx) in enumerate((("damp", "log", "damp wood"), ("blisters", "hand", "two blisters"), ("video", "vid", "a memory of a video"))):
        q = T.w("d9", w) - .35; x = 980 + i * 330; y = 946; m = seg(t, q, q + .9)
        if m <= 0: continue
        al = S(m, 0, .4)
        if ic == "vid":
            c.drawRoundRect(skia.Rect.MakeLTRB(x - 96, y - 30, x - 24, y + 22), 8, 8, P(INK, .85 * al, 2)); arc(c, x - 60, y - 4, 13, (t * 300) % 360, 250, EMBER, al, 3)
        else: icon(c, ic, x - 62, y - 4, .34, m, INK, .9 * al, 2)
        if ic == "hand": circle(c, x - 66, y + 8, 4, EMBER, al); circle(c, x - 57, y + 1, 4, EMBER, al)
        if ic == "log": [circle(c, x - 74 + j * 16, y + 14 + 12 * ((t * .8 + j * .3) % 1), 2.2, COLD, al * (1 - (t * .8 + j * .3) % 1)) for j in range(3)]
        text(c, tx, x - 8, y + 4, 21, 400, INK, .85 * al, "l", track=.03)

# ============================================================ the man in the ice
def oetzi(c, x, y, h, col, t, a=1.0, walk=True, rim=None):
    """Cloaked traveller with a pack frame, bow stave and hat."""
    c.drawLine(x - .30 * h, y - 1.06 * h, x + .12 * h, y - .18 * h, P(col, a, .026 * h)); person(c, x, y, h, col, a, "walk" if walk else "stand", t * 3.6, 1, None, True, hair=True)
    q = skia.Path(); q.addRoundRect(skia.Rect.MakeLTRB(x - .22 * h, y - .84 * h, x - .07 * h, y - .46 * h), .05 * h, .05 * h); c.drawPath(q, P(col, a)); q = skia.Path(); q.moveTo(x - .058 * h, y - .955 * h); q.quadTo(x + .015 * h, y - 1.10 * h, x + .086 * h, y - .945 * h); q.close(); c.drawPath(q, P(col, a))
_ck = np.random.default_rng(19); _CRACK = []
for i in range(26):
    an = _ck.uniform(0, 6.28); pts = [(960 + math.cos(an) * _ck.uniform(60, 700), 640 + math.sin(an) * _ck.uniform(40, 420))]
    for j in range(5): an += _ck.normal(0, .5); pts.append((pts[-1][0] + math.cos(an) * _ck.uniform(40, 150), pts[-1][1] + math.sin(an) * _ck.uniform(30, 110)))
    _CRACK.append((poly(pts), _ck.random()))
@scene(T.s("d10") - .35, T.w("d11", "exactly") + .1, .8, .6)
def iceman(c, t):
    a, b = T.s("d10") - .35, T.w("d11", "exactly") + .1; k = seg(t, a, b); fz = T.w("d11", "frozen") - .5; f = S(t, fz, fz + 1.3); p = lpal("snow", "blue", .10 + .10 * f); L = land(); tt = min(t, fz + .9) - .5 * 0; hor = 760
    sky(c, p, hor); wx = 42 * (tt - a); sc = 1.35
    fogy = lgrad((0, 60), (0, 700), [mix(p["far"], p["low"], .10), mix(p["far"], p["low"], .70)]); put(c, L.al, -640 - wx * .3, 40, sc * .95, fogy); put(c, L.fa, -640 - wx * .3, 40, sc * .95, lgrad((0, 60), (0, 660), [(mix(p["facet"], (1, 1, 1), .5), .95), (p["low"], .05)]))
    L.strip(c, L.h1, p, .30, -300, 560, 1.05, wx, 1.4, .8); g = smooth_path([(-60, 868), (300, 842), (700, 852), (1050, 822), (1500, 790), (1990, 730), (1990, 1140), (-60, 1140)], True); c.drawPath(g, P(shader=lgrad((0, 740), (0, H), [(.90, .93, .94), (.60, .68, .73)])))
    gy = float(np.interp(780 + wx * .55, [700, 1050, 1500], [852, 822, 790])); oetzi(c, 780 + wx * .55, gy + 6, 262, (.055, .075, .09), tt, walk=t < fz + .9)
    for i in range(1, 9): xx = 780 + wx * .55 - 40 - i * 62; circle(c, xx, float(np.interp(xx, [-60, 300, 700, 1050], [868, 842, 852, 822])) + 10 + 5 * (i % 2), 5, (.48, .56, .62), .8 * S(wx, 0, 40)) if xx > -10 else None
    r = np.random.default_rng(1)
    for i in range(240): z = r.uniform(.4, 1.6); sp = r.uniform(120, 260) * z; xx = (r.uniform(0, W + 200) - sp * 1.2 * tt) % (W + 200) - 100; yy = (r.uniform(0, H) + sp * .55 * tt) % H; circle(c, xx, yy, 1.5 * z, (1, 1, 1), .75)
    if f > 0:                                               # everything stops, under ice
        c.drawPaint(P(mix(COLD, (.03, .06, .09), .45), .62 * f)); [draw_on(c, q, outc(seg(t, fz + .1 + .6 * u, fz + 1.0 + .7 * u)), (1, 1, 1), .34 * f, 1.5) for q, u in _CRACK]
        for i in range(3): x = 200 + i * 640; c.drawPath(poly([(x, 0), (x + 170, 0), (x - 330, H), (x - 500, H)], True), P((1, 1, 1), .045 * f))
    q = T.w("d11", "Ötzi") - .3; col = (.05, .07, .09) if f < .5 else INK; reveal(c, "Ötzi", 150, 214, t, q, b, 112, 200, col, 1, "l", .03, stag=.07); label(c, "about 3200 BC", 158, 262, t, q + .6, b, 20, col, .8, "l"); label(c, "Ötztal Alps · 3,210 m", 158, 298, t, T.w("d11", "mountains") - .3, b, 20, col, .8, "l")

_KIT = [("bow", 330, 500, 2.35, 0, "a bow, unfinished"), ("quiver", 560, 520, 1.62, 0, "quiver · 14 arrows"), ("axe", 850, 520, 1.72, 0, "copper axe"), ("dagger", 1090, 540, 1.18, 0, "flint dagger"), ("pouch", 1330, 440, 1.12, 0, "belt pouch"), ("box", 1610, 520, 1.42, 0, "birch-bark box")]
@scene(T.w("d11", "exactly") - .3, T.w("d12", "small") + .45, .6, .5)
def kit(c, t):
    a, b = T.w("d11", "exactly") - .3, T.w("d12", "small") + .45; backdrop(c, .9); q0 = T.s("d12") - .1; po, fu = T.w("d12", "pouch") - .3, T.w("d12", "fungus") - .4; ca = T.w("d12", "spark") - .2; bx = T.w("d12", "small") - .4
    foc = S(t, po, po + .6); z = 1 + .55 * IO(t, po, po + 1.4) * (1 - .0) ; z2 = IO(t, bx, bx + 1.0); px, py = lerp(960, 1330, IO(t, po, po + 1.4)), lerp(540, 470, IO(t, po, po + 1.4)); px = lerp(px, 1610, z2)
    with xf(c, W / 2, H / 2, z, 0, px=lerp(960, px, .85), py=lerp(540, py, .8)):
        line(c, 180, 820, 1740, 820, INK, .22, 1.2, E(t, a + .1, 1.6))
        for i, (n, x, y, s, rot, tx) in enumerate(_KIT):
            q = a + .15 + i * .22; dim = 1 - .78 * foc if n != "pouch" else 1 - .7 * z2
            if n == "box": dim = lerp(1 - .78 * foc, 1, z2)
            icon(c, n, x, y, s, seg(t, q, q + 1.5), INK, .95 * dim, 2.2, rot=rot); label(c, tx, x, 866, t, q + .5, 1e9, 13, INK, .75 * dim, track=.14); line(c, x, 812, x, 828, INK, .4 * dim * S(t, q, q + .5), 1.4)
        k = seg(t, fu, fu + 1.0); al = 1 - .7 * z2
        if k > 0:
            c.drawPath(poly([(1330, 500), (1290, 600), (1370, 600)]), P(INK, 0)); line(c, 1330, 512, 1330, 566, INK, .4 * al, 1.4, outc(k)); icon(c, "fungus", 1330, 640, .92, k, GOLD, al, 2.2); label(c, "tinder fungus", 1330, 716, t, fu + .3, 1e9, 13, GOLD, al, track=.14)
            r = np.random.default_rng(2); u = seg(t, ca, ca + 1.1)
            for i in range(26):
                an = r.uniform(-2.6, -.5); q = clamp(u * r.uniform(.9, 1.6)); L_ = 90 * r.uniform(.4, 1); 
                if 0 < q < 1: circle(c, 1330 + math.cos(an) * L_ * outc(q), 626 + math.sin(an) * L_ * outc(q) + 50 * q * q, 2.2 * (1 - q) + .5, GOLD, 1 - q)
            g = S(t, ca + .1, ca + .6) * al; glow(c, 1330, 628, 90 + 10 * math.sin(t * 9), EMBER, .8 * g); circle(c, 1330, 628, 5, GOLD, g)

def ember(c, x, y, r, t, a=1.0):
    """The one recurring light."""
    f = 1 + .07 * math.sin(t * 7.3) + .05 * math.sin(t * 13.1); glow(c, x, y, r * 15 * f, EMBER, .42 * a); glow(c, x, y, r * 5.5 * f, EMBER, .75 * a); circle(c, x, y, r, mix(EMBER, GOLD, .35), a); circle(c, x - r * .12, y - r * .1, r * .55, (1, .90, .70), a)
@scene(T.w("d12", "small") - .1, T.s("d13") + .3, .6, .9)
def birchbox(c, t):
    a, b = T.w("d12", "small") - .1, T.s("d13") + .3; k = seg(t, a, b); em, lf = T.w("d12", "embers") - .3, T.w("d12", "wrapped") - .3; go = T.w("d12", "never") - .3; c.drawPaint(P((.024, .023, .025))); lit = S(t, em, em + 1.4) * (1 - .30 * S(t, lf + .3, lf + 1.9)) + .35 * S(t, go, go + 1.4)
    z = lerp(1.0, 1.05, outc(seg(t, a, em))) * lerp(1, 1.75, smoother(seg(t, go - .2, b))); cx, cy = W / 2, 560
    with xf(c, cx, cy, z, 0, px=cx, py=cy - 6 * S(t, go, b)):
        glow(c, cx, cy + 30, 760, EMBER, .30 * lit); bw, y0, y1 = 262, 250, 830; inside = (.055, .042, .038)
        # open cylinder, seen as a section
        c.drawPath(poly([(cx - bw, y0), (cx + bw, y0), (cx + bw * .93, y1), (cx - bw * .93, y1)], True), P(shader=rgrad((cx, cy + 40), 420, [(mix(inside, EMBER, .34 * lit)), inside]))); r = np.random.default_rng(5)
        bark = [mix((.78, .74, .67), (.10, .09, .09), .55 - .30 * lit), mix((.46, .33, .24), (.06, .05, .05), .45 - .25 * lit)]
        for s in (-1, 1):
            q = poly([(cx + s * bw, y0), (cx + s * (bw + 34), y0), (cx + s * (bw * .93 + 34), y1), (cx + s * bw * .93, y1)], True); c.drawPath(q, P(shader=lgrad((cx + s * (bw + 34), 0), (cx + s * bw * .93, 0), bark)))
            for i in range(26): yy = r.uniform(y0 + 10, y1 - 10); w_ = r.uniform(5, 17); xo = cx + s * (bw * .97 + 20 + r.uniform(-8, 8)); line(c, xo - w_ / 2, yy, xo + w_ / 2, yy, (.12, .09, .08), .55, 1.8)
        c.drawOval(skia.Rect.MakeLTRB(cx - bw * .93 - 34, y1 - 36, cx + bw * .93 + 34, y1 + 36), P(bark[1])); c.drawOval(skia.Rect.MakeLTRB(cx - bw - 34, y0 - 46, cx + bw + 34, y0 + 46), P(mix(bark[0], bark[1], .3), 1, 11))
        # leaves folding in, back row first
        c.save(); c.clipPath(poly([(cx - bw, -400), (cx + bw, -400), (cx + bw, y0), (cx + bw * .93, y1 + 20), (cx - bw * .93, y1 + 20), (cx - bw, y0)], True), skia.ClipOp.kIntersect, True)
        def lv(i, x, y, s, rot, d, fr):
            m = 1 - (1 - seg(t, lf + d, lf + d + 1.25)) ** 3
            if m <= 0: return
            ox, oy = (x - cx) * 2.1, -430 + abs(x - cx) * .2; near = math.exp(-((x - cx) ** 2 + (y - cy - 40) ** 2) / 60000); base = mix((.14, .23, .13), (.32, .44, .19), .3 + .7 * near * lit); col = mix(base, (.95, .52, .18), .42 * near * lit)
            mapleleaf(c, lerp(cx + ox, x, m), lerp(y + oy, y, m), s, rot + (1 - m) * 130 * (1 if i % 2 else -1), col, S(m, 0, .25) * fr)
        for i, (x, y, s, rot, d) in enumerate(((cx - 118, cy + 26, 178, -52, .0), (cx + 126, cy + 40, 176, 50, .12), (cx - 40, cy + 132, 176, 188, .24), (cx + 60, cy - 66, 158, 12, .36))): lv(i, x, y, s, rot, d, 1)
        ek = S(t, em, em + .9); r = np.random.default_rng(3)
        glow(c, cx, cy + 46, 170, EMBER, .9 * ek); circle(c, cx, cy + 44, 66, (1, .50, .16), ek, blur=16)
        for i in range(15):                                 # charcoal, dark crust over a glowing core
            an = i * 2.399; rd = 74 * math.sqrt((i + .4) / 15); x, y, s = rd * math.cos(an) * 1.12, rd * math.sin(an) * .82, r.uniform(15, 25); pu = .70 + .30 * math.sin(t * r.uniform(1.4, 2.8) + i * 1.9); hot = ek * pu * (1 - rd / 130)
            q = poly([(cx + x + math.cos(j * 1.047 + i) * s * r.uniform(.60, 1.25), cy + 40 + y + math.sin(j * 1.047 + i) * s * r.uniform(.55, 1.1)) for j in range(6)], True); c.drawPath(q, P(shader=rgrad((cx + x - s * .2, cy + 40 + y - s * .3), s * 1.25, [mix((.075, .06, .058), (.42, .13, .06), hot), mix((.06, .05, .05), (.80, .28, .09), hot), mix((.05, .04, .04), (1, .62, .26), hot)], [0, .62, 1])))
            c.drawPath(q, P(mix((.06, .05, .05), (1, .66, .30), hot), .9 * ek, 1.6))
        glow(c, cx, cy + 40, 330 * (1 + .05 * math.sin(t * 5)), EMBER, .62 * ek * (1 + .3 * S(t, go, b)))
        for i, (x, y, s, rot, d) in enumerate(((cx - 138, cy + 160, 158, -30, .55), (cx + 142, cy + 166, 158, 28, .68), (cx + 4, cy + 214, 128, 6, .80))): lv(i + 5, x, y, s, rot, d, .97)
        c.restore()
        for i in range(16): u = (t * .22 + i / 16) % 1; circle(c, cx + 60 * math.sin(i * 2.4) + 26 * math.sin(t + i) * u, cy + 20 - 330 * u, 1.9 * (1 - u) + .4, GOLD, .9 * ek * (1 - u))
    label(c, "birch-bark ember carrier · Norway maple", cx, 1000, t, lf + .9, go + .2, 16, INK, .6)

# ============================================================ somebody taught him
def lit_person(c, x, y, h, lx, ly, k=1.0, body=(.050, .040, .040), R=620, rim=4.0, **kw):
    """A figure lit from one side by a small warm light: gradient across the body, thin bright rim facing the light."""
    d = max(1, math.hypot(lx - x, ly - (y - h * .5))); dx, dy = (lx - x) / d * rim, (ly - y + h * .5) / d * rim; kw.setdefault("top", None); box = skia.Rect.MakeLTRB(x - h, y - 1.3 * h, x + h, y + .2 * h)
    for ox, oy, stops in ((dx, dy, [((1, .62, .30), 1), (mix(body, EMBER, .75), 1), (mix(body, EMBER, .18), 1), (body, 1)]), (0, 0, [(mix(body, (.80, .36, .15), .80), 1), (mix(body, (.62, .27, .13), .52), 1), (mix(body, (.5, .2, .1), .16), 1), (body, 1)])):
        c.saveLayer(box, None); person(c, x + ox, y + oy, h, (1, 1, 1), **kw); c.drawRect(box, P(a=k, shader=rgrad((lx, ly), R, stops, [0, .28, .62, 1]), blend=skia.BlendMode.kSrcIn)); c.restore()
@scene(T.s("d13") - .5, T.s("n1") + .4, 1.0, 1.1)
def taught(c, t):
    a, b = T.s("d13") - .5, T.s("n1") + .4; c.drawPaint(P((.020, .020, .023))); g = T.w("d13", "somebody") - .5; m = smoother(seg(t, g, g + 2.1)); x, y = lerp(922, 1038, m), 588 - 30 * math.sin(m * math.pi) + 32 * m; z = lerp(1, 1.09, smooth(seg(t, a, b)))
    with xf(c, W / 2, 620, z, 0, px=W / 2, py=620):
        c.drawOval(skia.Rect.MakeLTRB(250, 760, 1670, 930), P(shader=rgrad((x, 844), 640, [((.26, .13, .08), .85), ((.12, .07, .05), .4), ((.03, .02, .02), 0)], [0, .4, 1]))); glow(c, x, y, 620, EMBER, .24)
        r1, r2 = lerp(.29, .24, S(m, .6, 1)), lerp(.20, .29, S(m, 0, .4)); lit_person(c, 722, 850, 540, x, y, pose="kneel", cloak=True, hair=True, h1_=(r1, .10), h2_=(r1 - .02, .115)); lit_person(c, 1200, 850, 440, x, y, pose="kneel", cloak=True, hair=True, face=-1, h1_=(r2, .10), h2_=(r2 - .02, .115)); ember(c, x, y, 13, t)
        r = np.random.default_rng(7)
        for i in range(22): u = (t * r.uniform(.15, .32) + r.random()) % 1; circle(c, x + r.uniform(-16, 16) + 40 * math.sin(u * 4 + i) * u, y - 300 * u, 1.8 * (1 - u) + .3, GOLD, .8 * (1 - u))

# ============================================================ the night
def _alt0(hor, f): return math.degrees(2 * math.atan((hor - H / 2) / (2 * f)))
@scene(T.s("n1") - .5, T.s("n3") + .2, 1.1, .9)
def nightsky(c, t):
    a, b = T.s("n1") - .5, T.s("n3") + .2; g = T.w("n1", "goes") ; L = land(); dn = S(t, a, g + 2.4); nk = S(t, g + 1.4, T.w("n1", "looks") + .8); up = smoother(seg(t, g + .8, T.e("n1") + 1.8)); hor = lerp(640, 968, up)
    p = lpal(lpal("dusk", "blue", dn), "night", nk); f = 640; lst = lerp(186, 216, smooth(seg(t, a, T.e("n1") + 1.5))) + .42 * max(0, t - T.e("n1") - 1.0); v = sk.View(lst, _alt0(hor, f), f, az=172 + 6 * seg(t, a, b)); em = S(t, g + 1.0, T.e("n1") + .4)
    def st(cc): sk.milky(cc, v, S(t, g + 2.8, T.e("n1") + 1.8), .82); sk.field(cc, v, 1, t, 6.5, em, 1.05)
    q = dict(p); q["sunglow"] = lerp(p["sunglow"], .1, dn); L.draw(c, p, cam=2600, hor=hor, river=2500, t=t, sun=(1240, hor + lerp(-96, 76, ease := smooth(seg(t, a, g + 1.6)))) if t < g + 1.8 else None, sunr=54, stars=st, near=False, mist=1 - nk)
    # foreground hill with one small figure
    gy = lerp(842, 980, up); dk = mix(p["near"], p["far"], .10); hill = smooth_path([(-60, gy + 60), (300, gy + 24), (700, gy), (1000, gy + 8), (1500, gy + 50), (1990, gy + 88), (1990, 1200), (-60, 1200)], True); c.drawPath(hill, P(mix(p["near"], p["far"], .06)))
    sh = S(t, T.w("n2", "shadow") - .8, T.w("n2", "shadow") + .4); c.save(); c.clipPath(hill, skia.ClipOp.kIntersect, True); c.drawPaint(P(shader=lgrad((0, gy), (0, gy + 120), [(COLD, .13 * sh), (COLD, .02 * sh)])))
    c.translate(820, gy + 3); c.skew(-.55, 0); c.scale(1, -.62); person(c, 0, 0, 96, (0, 0, 0), .55 * sh, top=None); c.restore(); person(c, 820, gy + 5, 96, mix(dk, (0, 0, 0), .3), top=mix(EMBER, p["near"], lerp(.2, .72, nk)))
    label(c, "the night sky of 3000 BC, as computed", W - 90, 80, t, T.e("n1") + .6, T.s("n3") - .1, 15, INK, .75, "r")

F, C0 = 830, 48.0
def _north(c, t, lst, alt=48.4, f=F, dim=1.0, figs=0.0, cy=H / 2, man=1.0, cx=W / 2):
    c.drawPaint(P(shader=lgrad((0, 0), (0, H), [hexc("#03050b"), hexc("#070d18"), hexc("#111f30")], [0, .6, 1]))); v = sk.View(lst, alt, f, cx=cx, cy=cy); return v
def _ground(c, t, y=1036, man=True, x=960, h=86, a=1.0):
    r = smooth_path([(-60, y + 44), (260, y + 14), (620, y - 4), (960, y), (1350, y + 22), (1700, y + 12), (1990, y + 40), (1990, 1300), (-60, 1300)], True); L = land(); put(c, L.f2, -300, y - 200, .62, lgrad((0, y - 200), (0, y + 60), [hexc("#070c13"), hexc("#070c13")]), a=a); c.drawPath(r, P((.010, .013, .019), a))
    if man: person(c, x, y + 4, h, (.014, .017, .024), a, top=mix(EMBER, (0, 0, 0), .50))
_L0 = 214.0
@scene(T.s("n3") - .5, T.s("n4") + .15, 1.0, .0)
def dipper(c, t):
    a, b = T.s("n3") - .5, T.s("n4") + .15; v = _north(c, t, _L0); cs = T.w("n3", "constellations") - .3; dp = T.w("n3", "dipper") - .8; po = T.w("n3", "follow") - .1; ns = T.w("n3", "north") - .2; wait = T.w("n3", "wait") - .3
    sk.milky(c, v, .55); sk.field(c, v, 1, t, 6.3); fk = E(t, cs, 1.8); sk.figures(c, v, fk, INK, .34 * (1 - S(t, dp, dp + .8)) * S(t, cs, cs + .4), 1.3)
    dim = 1 - .55 * S(t, wait, wait + 1.0); sk.chain(c, v, sk.DIPPER[:4] + [sk.DIPPER[0]], seg(t, dp + .6, dp + 1.5), INK, .9 * dim, 1.8); sk.chain(c, v, sk.DIPPER[3:], seg(t, dp, dp + .8), INK, .9 * dim, 1.8)
    m, d, n = [sk.at(v, h)[:2] for h in (sk.DIPPER[1], sk.DIPPER[0], sk.POLARIS)]; k = ioc(seg(t, po, ns + .35)); line(c, d[0] + (n[0] - d[0]) * .05, d[1] + (n[1] - d[1]) * .05, n[0] - (n[0] - d[0]) * .05, n[1] - (n[1] - d[1]) * .05, EMBER, .95 * dim, 2, k, dash=(9, 9)); q = S(t, ns, ns + .6)
    glow(c, *n, 90, EMBER, .7 * q); circle(c, *n, 5.5, GOLD, q); circle(c, *n, 26 + 8 * (1 - q), EMBER, .9 * q, 1.8); x, y = sk.at(v, sk.DIPPER[4])[:2]; label(c, "the Big Dipper", x + 30, y - 40, t, dp + .5, wait + .6, 17, INK, .8, "l"); label(c, "Polaris", n[0] + 44, n[1] + 7, t, ns + .1, b, 18, EMBER, 1, "l"); _ground(c, t)

@scene(T.s("n4") - .15, T.s("n5") + .2, .0, .8)
def moves(c, t):
    a, b = T.s("n4") - .15, T.s("n5") + .2; go = a + .1; sw = 118 * smooth(seg(t, go, b + .5)); l1 = _L0 + sw; v = _north(c, t, l1); at = lambda l: sk.View(l, 48.4, F); sk.milky(c, v, .55 * (1 - S(sw, 2, 24))); sk.trails(c, at, _L0, l1, .8 * S(sw, .5, 8)); sk.field(c, v, 1, t, 6.3 - 2.0 * S(sw, 0, 20))
    pts = [sk.at(at(l), sk.POLARIS)[:2] for l in np.linspace(_L0, l1, 60)]; c.drawPath(poly(pts), P(EMBER, .25, 9)); c.drawPath(poly(pts), P(EMBER, 1, 3)); n = pts[-1]; glow(c, *n, 100, EMBER, .75); circle(c, *n, 6, GOLD); circle(c, *n, 26, EMBER, .9, 1.8); circle(c, *pts[0], 26, INK, .4 * S(sw, 2, 10), 1.4, dash=(5, 6)); label(c, "Polaris", n[0] + 44, n[1] + 7, t, a - 3, b, 18, EMBER, 1, "l"); _ground(c, t)

# ============================================================ the wobble
def _ecl(lam, bet): l, b = math.radians(lam), math.radians(bet); return np.array([math.cos(b) * math.cos(l), math.cos(b) * math.sin(l), math.sin(b)])
_VE = None
@scene(T.s("n5") - .4, T.w("n5", "faint") + .3, .8, .7)
def wobble(c, t):
    global _VE
    a, b = T.s("n5") - .4, T.w("n5", "faint") + .3; backdrop(c, .7, .5, .62); az = math.radians(123); el = math.radians(17); cx, cy, R = W / 2, 742, 236
    ri = np.array([-math.sin(az), math.cos(az), 0]); fw = np.array([math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el)]); upv = np.cross(fw, ri); pr = lambda v: (cx + float(v @ ri) * R, cy - float(v @ upv) * R)
    t26 = T.w("n5", "twenty-six") - .5; t3 = T.w("n5", "three") - .5; r = np.random.default_rng(4)
    for i in range(170): circle(c, r.uniform(0, W), r.uniform(0, H), r.uniform(.6, 1.5), INK, r.uniform(.08, .45))
    # pole longitude: 90 today, +69.8 in 3000 BC. Spin like a top first, then one full turn, then settle.
    spin = 330 * smooth(seg(t, a, t26 + .2)); full = 360 * smooth(seg(t, t26 + .2, t3 - .3)); back = 69.8 * smooth(seg(t, t3 - .1, t3 + 1.3)); lam = 90 - 330 + spin - full + back; ax = _ecl(lam, 66.56); yr = 2000 + (full - back) / 360 * 25772
    if _VE is None: lo, la = np.radians(geo.FIB); _VE = np.stack([np.cos(la) * np.cos(lo), np.cos(la) * np.sin(lo), np.sin(la)], 1)[::2]
    zc = ax; xc = np.cross([0, 0, 1.0], zc); xc /= np.linalg.norm(xc); yc = np.cross(zc, xc); s = math.radians(t * 34); B = np.stack([xc * math.cos(s) + yc * math.sin(s), -xc * math.sin(s) + yc * math.cos(s), zc]); v = _VE @ B; z = v @ fw; px, py = cx + v @ ri * R, cy - v @ upv * R
    c.drawCircle(cx, cy, R, P(shader=rgrad((cx - 90, cy - 110), R * 1.5, [(.125, .15, .18), (.05, .062, .078), (.03, .034, .042)], [0, .6, 1]))); circle(c, cx, cy, R, INK, .30, 1.4)
    for lo, hi, m in ((.02, .3, .4), (.3, .65, .75), (.65, 1.1, 1.0)): q = (z >= lo) & (z < hi); dots(c, np.stack([px[q], py[q]], 1), 1.75, INK, .75 * m)
    eq = [(cx + float(w @ ri) * R, cy - float(w @ upv) * R, float(w @ fw)) for w in (math.cos(q) * B[0] + math.sin(q) * B[1] for q in np.linspace(0, 2 * np.pi, 90))]; path = skia.Path(); pen = False
    for x, y, zz in eq:
        if zz < 0: pen = False; continue
        (path.lineTo if pen else path.moveTo)(x, y); pen = True
    c.drawPath(path, P(COLD, .45, 1.4))
    # axis, and the circle its tip draws on the sky
    K = 2.62; tip = pr(ax * K); top = pr(ax * 1.0); vis = float(ax @ fw) > 0; line(c, *(top if vis else pr(ax * 1.02)), *tip, INK, .95, 2.4); bt = pr(-ax * 1.35); bs = pr(-ax * 1.0); line(c, *bs, *bt, INK, .45, 2); ring = lambda l: pr(_ecl(l, 66.56) * K)
    q = S(t, a + .5, t26); circ = poly([ring(l) for l in np.linspace(0, 360, 121)], True); c.drawPath(circ, P(INK, .22 * q, 1.4)); line(c, *pr(np.array([0, 0, 1.0]) * 1.0), *pr(np.array([0, 0, 1.0]) * K * .917), INK, .16, 1.2, dash=(4, 7))
    if t < t26 + .2: tr = [ring(lam - i * 1.5) for i in range(60)]; [line(c, *tr[i], *tr[i + 1], EMBER, (1 - i / 60) * .9 * S(spin, 2, 40), 2.6) for i in range(59)]
    else: c.drawPath(poly([ring(l) for l in np.linspace(90, 90 - full, max(2, int(full / 3) + 2))]), P(EMBER, .9 * (1 - .75 * S(t, t3 - .3, t3 + .3)), 2.6)); 
    if back > .2: c.drawPath(poly([ring(l) for l in np.linspace(90, 90 + back, 40)]), P(EMBER, 1, 4))
    ember(c, *tip, 6, t, .9); y0 = S(t, t26, t26 + .5); st = 90
    for (n, l, sub, dx, al, tt) in (("Polaris", 88.6, "today", -30, "r", t26 + .1), ("Thuban", 157.4, "3000 BC", 30 , "l", t3 + .7), ("Vega", 285.3, "around the year 14,000", 0, "c", t26 + 1.5)):
        x, y = ring(l); k = S(t, tt, tt + .5); hot = n == "Thuban"; circle(c, x, y, (6.5 if hot else 5) * k, EMBER if hot else INK, k); 
        (x_, y_, al_) = (x + 26, y + 6, "l") if x > cx else (x - 26, y + 6, "r"); 
        if n == "Vega": y_ = y - 20
        if n == "Vega" and abs(x - cx) < 200: x_, al_ = x, "c"; y_ = y - 40
        reveal(c, n, x_, y_, t, tt, 1e9, 32, 300, EMBER if hot else INK, 1, al_); label(c, sub, x_, y_ + 26, t, tt + .2, 1e9, 14, INK, .6, al_)
    ya = pulse(t, t26 + .2, b, .5, .5); sw = S(t, t3 - .35, t3 + .1); text(c, f"{full / 360 * 26:.0f},000 years" if full > 14 else "0 years", 150, 900, 74, 200, INK, ya * (1 - sw), "l", 0); label(c, "one turn", 154, 944, t, t26 + .4, t3, 16, INK, .6, "l")
    yy = 2000 - int(round(back / 69.8 * 5000)); text(c, f"{yy:,} AD" if yy > 0 else f"{-yy:,} BC" if yy < 0 else "1 BC", 150, 900, 74, 200, mix(INK, EMBER, S(back, 60, 69)), ya * S(t, t3 + .1, t3 + .5), "l", 0)

@scene(T.w("n5", "faint") - .3, T.s("n6") + .1, .8, .8)
def draco(c, t):
    a, b = T.w("n5", "faint") - .3, T.s("n6") + .1; lst = _L0 + 118 + 3 * seg(t, a, b); z = lerp(1.18, 1.30, smooth(seg(t, a, b))); v = sk.View(lst, C0, 830 * z, cy=H / 2 - 20); c.drawPaint(P(shader=lgrad((0, 0), (0, H), [hexc("#03050b"), hexc("#070d18"), hexc("#0d1826")], [0, .6, 1]))); sk.milky(c, v, .5); sk.field(c, v, 1, t, 6.4)
    dr = T.w("n5", "constellation") - .3; sk.chain(c, v, sk.DRACO, seg(t, dr, dr + 2.0), INK, .75, 1.8, gap=12); x, y, _ = sk.at(v, sk.THUBAN); q = S(t, a + .4, a + 1.1); glow(c, x, y, 110, EMBER, .75 * q); circle(c, x, y, 5.5, GOLD, q); circle(c, x, y, 28 + 20 * (1 - q), EMBER, .9 * q, 1.8); reveal(c, "Thuban", x + 50, y + 11, t, T.w("n5", "thuban") - .25, 1e9, 38, 300, EMBER, 1, "l"); hx, hy, _ = sk.at(v, sk.DRACO[-4]); label(c, "Draco, the dragon", x - 330, y + 170, t, dr + 1.5, 1e9, 17, INK, .75)

@scene(T.s("n6") - .5, T.e("n6") + 3.9, 1.0, 1.3)
def lostnorth(c, t):
    a, b = T.s("n6") - .5, T.e("n6") + 3.9; l0 = _L0 + 121; k = seg(t, a, b); l1 = l0 + 1 + 96 * k ** 1.15; z = lerp(1.0, 1.05, smooth(k)); alt = 40.0
    c.drawPaint(P(shader=lgrad((0, 0), (0, H), [hexc("#04060d"), hexc("#081020"), hexc("#152a3d")], [0, .6, 1]))); at = lambda l: sk.View(l, alt, 760 * z); sk.trails(c, at, l0, l1, 1.0, 5.2); v = at(l1); sk.field(c, v, 1, t, 5.0); x, y, _ = sk.at(v, sk.THUBAN); glow(c, x, y, 90, EMBER, .65); circle(c, x, y, 4.6, GOLD); _ground(c, t, 1000, True, 960, 104)

@scene(T.e("n6") + 3.4, T.s("k1") - .3, .6, .5)
def card_week(c, t): card(c, t, T.e("n6") + 3.4, T.s("k1") - .3, "THE FIRST WEEK", 168, sub="if you’re lucky")
