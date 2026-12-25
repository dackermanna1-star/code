"""The first week: what ten organisms become, rain, hunger in a green valley, and a line of smoke."""
from world import *
from scenes import scene
from timeline import T
from icons import *
from sc4_day import ember, organism, lake
import sc4_day as d4

def daymark(c, n, t, t0, t1, x=150, y=170, col=INK):
    """Small ring of the week, filled to the current day."""
    a = S(t, t0, t0 + .7) * (1 - S(t, t1 - .6, t1))
    if a <= 0: return
    k = outc(seg(t, t0, t0 + 1.4))
    for i in range(7): on = i < n; arc(c, x, y, 30, -90 + i * 51.43 + 4, 43.4 * k, EMBER if on else col, a * (1 if on else .25), 3.2 if on else 1.6, False)
    text(c, str(n), x, y + 10, 27, 400, col, a); text(c, f"DAY {n}", x + 52, y + 7, 17, 400, col, .75 * a, "l", .22)

# ============================================================ ten becomes many
def _germs():
    """Doubling cloud inside the body outline, in body units; order = when it appears."""
    s = skia.Surface(420, 1000); cc = s.getCanvas(); cc.clear(0); cc.translate(210, 1000); cc.scale(1000, 1000); cc.drawPath(body_path(), WHITE); m = s.toarray()[..., 3] > 120
    r = np.random.default_rng(5); pts = [(r.normal(0, .028), -.545 + r.normal(0, .030)) for _ in range(10)]
    while len(pts) < 2600:
        p = pts[r.integers(0, len(pts))]; sc = .012 + .022 * (len(pts) / 2600); q = (p[0] + r.normal(0, sc), p[1] + r.normal(0, sc * 1.25)); X, Y = int(q[0] * 1000 + 210), int(1000 + q[1] * 1000)
        if 4 < X < 415 and 4 < Y < 995 and m[Y, X] and m[Y, X - 4] and m[Y, X + 4]: pts.append(q)
    return np.array(pts)
GERM = cached("germs2", _germs)
@scene(T.s("k1") - .45, T.w("k2", "replace") - .5, .8, .6)
def sickness(c, t):
    a, b = T.s("k1") - .45, T.w("k2", "replace") - .5; backdrop(c, 1.0); cr = T.w("k2", "cramp") - .15; lo = T.w("k2", "losing") - .2; k = S(t, a + .1, a + 1.2); mv = IO(t, lo - .5, lo + .8); x, y, h = lerp(W / 2, 700, mv), 1006, 900
    pu = math.exp(-max(0, t - cr) * 2.6) if t > cr else 0; pu += math.exp(-max(0, t - cr - 1.05) * 2.6) if t > cr + 1.05 else 0; z = 1 - .012 * pu
    with xf(c, x, y - h * .5, z, 0, px=x, py=y - h * .5):
        human(c, x, y, h, (.115, .135, .155), k); human(c, x, y, h, INK, .45 * k, w=1.6)
        # water in the body: about 60 %, falling
        wa = S(t, lo - .3, lo + .5); lv = lerp(.60, .47, smooth(seg(t, lo, b)));
        if wa > 0:
            c.save(); c.translate(x, y); c.scale(h, h); c.clipPath(body_path(), skia.ClipOp.kIntersect, True); ys = -lv; q = skia.Path(); q.moveTo(-.3, .05)
            for i in range(41): xx = -.3 + .6 * i / 40; q.lineTo(xx, ys + .006 * math.sin(xx * 26 + t * 3.2) + .004 * math.sin(xx * 47 - t * 2.3))
            q.lineTo(.3, .05); q.close(); c.drawPath(q, P(COLD, .42 * wa)); c.restore()
        n = int(lerp(10, 2600, seg(t, a + .8, lo + 1.2) ** 3.6)); G = GERM[:n]; j = np.stack([np.sin(t * 1.6 + np.arange(n)), np.cos(t * 1.4 + np.arange(n) * 1.7)], 1) * 2.0; pts = G * h + (x, y) + j; al = k * (1 - .25 * wa)
        dots(c, pts, 5.4, EMBER, .16 * al); dots(c, pts, 2.7 if n > 200 else 3.6, EMBER, al)
        glow(c, x, y - h * .545, 300 * (1 + .25 * pu), (1, .30, .10), (.14 + .55 * pu) * k)
        for i in range(3):
            for t0 in (cr, cr + 1.05): u = seg(t, t0 + i * .13, t0 + i * .13 + 1.0); circle(c, x, y - h * .545, 40 + 190 * outc(u), EMBER, .7 * (1 - u) * (1 if u > 0 else 0), 2)
    daymark(c, 3, t, a + .4, lo + 9)
    if wa > 0:
        gx = 1130; f = lambda v: lerp(860, 260, v / .7); line(c, gx, f(0), gx, f(.7), INK, .3 * wa, 1.6)
        for i in range(8): line(c, gx - (14 if i % 2 == 0 else 8), f(i * .1), gx, f(i * .1), INK, .5 * wa, 1.5)
        line(c, gx, f(0), gx, f(lv), COLD, .9 * wa, 4); circle(c, gx, f(lv), 7, COLD, wa); text(c, f"{lv*100:.0f}%", gx + 46, f(lv) + 30, 96, 200, INK, wa, "l", 0); label(c, "water", gx + 52, f(lv) + 68, t, lo + .1, b, 19, COLD, 1, "l")
        r = np.random.default_rng(3)
        for i in range(30): u = (t * r.uniform(.30, .55) + r.random()) % 1; xx = x + r.normal(0, 90); circle(c, xx, y - h * lerp(.52, .10, u * u), 2.6, mix(COLD, (1, 1, 1), .3), .7 * wa * (1 - u) * S(u, 0, .1))

@scene(T.w("k2", "replace") - .7, T.s("k3") + .1, .6, .7)
def loop(c, t):
    a, b = T.w("k2", "replace") - .7, T.s("k3") + .1; backdrop(c, .9); cx, cy, R = W / 2, 530, 250; N = [("drop", "the river", -90), ("eye", "you, sick", 30), ("bowl", "thirst", 150)]
    k = seg(t, a + .1, a + 2.2); sp = max(0, t - a - .6) * 118
    for i, (ic, tx, an) in enumerate(N):
        q = math.radians(an); x, y = cx + R * math.cos(q), cy + R * math.sin(q); kk = outc(seg(t, a + .15 + i * .32, a + .9 + i * .32)); arc(c, cx, cy, R, an + 19, 82 * outc(seg(t, a + .35 + i * .32, a + 1.2 + i * .32)), INK, .8, 2.2)
        e = math.radians(an + 101); ex, ey = cx + R * math.cos(e), cy + R * math.sin(e); ta = e + math.pi / 2; kk2 = S(t, a + 1.1 + i * .32, a + 1.4 + i * .32); [line(c, ex, ey, ex - 15 * math.cos(ta + s * .5), ey - 15 * math.sin(ta + s * .5), INK, .8 * kk2, 2.2) for s in (-1, 1)]
        circle(c, x, y, 56 * kk, INK, .30, 1.4); label(c, tx, x, y + 96 if i else y - 82, t, a + .4 + i * .32, b, 19, INK, .85)
        if i == 0: icon(c, "drop", x, y - 2, .30, kk, COLD, 1, 2.4, fill=.35)
        elif i == 1: circle(c, x, y - 20, 9 * kk, INK); q_ = skia.Path(); q_.moveTo(x - 20, y + 28); q_.quadTo(x - 20, y - 4, x, y - 4); q_.quadTo(x + 20, y - 4, x + 20, y + 28); q_.close(); c.drawPath(q_, P(INK, kk)); circle(c, x, y + 12, 6, EMBER, kk)
        else: icon(c, "drop", x, y - 2, .30, kk, INK, .9, 2.2, dash=(6, 5))
    for j in range(6):
        an = math.radians(-90 + sp - j * 5); al = S(t, a + .6, a + 1.0) * (1 - j / 6); x, y = cx + R * math.cos(an), cy + R * math.sin(an); circle(c, x, y, 7 - j * .8, EMBER, al); (glow(c, x, y, 70, EMBER, .7 * al) if j == 0 else None)

# ============================================================ rain
@scene(T.s("k3") - .4, T.s("k4") + .2, 1.0, .8)
def rain(c, t):
    a, b = T.s("k3") - .4, T.s("k4") + .2; k = seg(t, a, b); L = land(); p = PAL["rain"]; z = lerp(1.0, 1.08, smooth(k)); gy = 858
    with xf(c, 900, 760, z, 0, px=900, py=760):
        L.draw(c, p, cam=3400 + 6 * (t - a), hor=610, t=t, near=False, meadow=False); L.strip(c, L.f3, p, .72, 900, 236, 1.05, 3400 + 14 * (t - a), 1, 1.0)
        c.drawRect(skia.Rect.MakeLTRB(-60, gy - 34, W + 60, H + 90), P(shader=lgrad((0, gy - 34), (0, H), [mix(p["near"], p["far"], .30), mix(p["near"], p["far"], .05)]))); dk = mix(p["near"], p["far"], .04)
        # lean-to
        c.drawLine(1120, gy + 6, 1120, gy - 236, P(dk, 1, 13)); c.drawLine(1132, gy - 226, 700, gy + 6, P(dk, 1, 12)); r = np.random.default_rng(4)
        for i in range(24): u = i / 24; x0, y0 = lerp(1132, 706, u), lerp(gy - 230, gy, u); c.drawLine(x0, y0 - 6, x0 - 58 + r.uniform(-14, 14), y0 + 44 + r.uniform(-8, 20), P(mix(dk, p["far"], .10 * r.random()), 1, 10))
        person(c, 930, gy + 6, 270, mix(dk, p["far"], .42), pose="curl", top=mix(EMBER, p["near"], .25), lean=.12 + .015 * math.sin(t * 1.9)); 
        for i in range(46): x = r.uniform(300, 1600); ph = (t * 1.5 + r.random()) % 1; yy = gy + r.uniform(18, 150); rr = 4 + 24 * ph; c.drawOval(skia.Rect.MakeLTRB(x - rr, yy - rr * .22, x + rr, yy + rr * .22), P(p["fog"], .45 * (1 - ph), 1.3))
    r = np.random.default_rng(8)
    for z_, n, al in ((.55, 150, .22), (.85, 110, .32), (1.35, 60, .42)):
        q = skia.Path()
        for i in range(n): sp = 1500 * z_; y = (r.uniform(0, H + 200) + sp * t) % (H + 200) - 100; x = (r.uniform(0, W + 300) - sp * .13 * t) % (W + 300) - 150; ln = 46 * z_; q.moveTo(x, y); q.lineTo(x - ln * .13, y + ln)
        c.drawPath(q, P((.78, .85, .88), al, 1.0 * z_ + .4))
    daymark(c, 4, t, a + .6, b - .2)

# ============================================================ food you can't see
_FOOD = [("nettles", 330, 812, "l"), ("wild garlic", 560, 716, "l"), ("cattail roots", 1010, 742, "l"), ("crayfish", 1248, 800, "l"), ("snails", 760, 880, "l"), ("birds’ eggs", 1530, 520, "l"), ("burdock", 1600, 880, "l"), ("trout", 1130, 690, "l")]
@scene(T.s("k4") - .4, T.w("k4", "late") - .15, .8, .6)
def unseen(c, t):
    a, b = T.s("k4") - .4, T.w("k4", "late") - .15; L = land(); p = PAL["noon"]; k = seg(t, a, b); off = T.w("k4", "cant") - .2
    with xf(c, W / 2, 640, lerp(1.0, 1.06, k), 0, px=W / 2, py=640): L.draw(c, p, cam=5200 + 8 * (t - a), river=5080, t=t, sun=(420, 200)); x, wk = arrive(900, t, off + .3, 60, 84); person(c, x, 800, 84, mix(p["near"], p["far"], .1), **wk)
    c.drawPaint(P(p["near"], .34 * S(t, a + .3, a + 1.0)))
    for i, (w, x, y, al) in enumerate(_FOOD):
        q = T.w("k4", "surrounded") - .3 + i * .13; g = 1 - S(t, off + i * .05, off + .3 + i * .05); m = outc(seg(t, q, q + .5)); circle(c, x, y, 13 * m, (1, 1, 1), .95 * g, 1.8); circle(c, x, y, 3.5 * m, (1, 1, 1), g); line(c, x + 13, y, x + 60, y, (1, 1, 1), .8 * g, 1.5, m); text(c, w, x + 72, y + 7, 21, 400, (1, 1, 1), .95 * g * m, "l", .03)

_CAL = [("nettles, leaves, roots", 3.2, 6.2, 0, MOSS), ("wild strawberries", 6.1, 7.6, 1, RED), ("bilberries", 7.1, 9.0, 2, COLD), ("raspberries", 7.0, 8.7, 3, RED), ("blackberries", 8.2, 9.9, 1, COLD), ("hazelnuts", 8.9, 10.6, 2, GOLD), ("acorns", 9.2, 11.4, 3, GOLD), ("crab apples", 9.0, 11.0, 0, RED)]
@scene(T.w("k4", "late") - .5, T.s("k5") + .15, .6, .6)
def calendar(c, t):
    a, b = T.w("k4", "late") - .5, T.s("k5") + .15; backdrop(c, .95); cx, cy = 820, 540; an = lambda m: -90 + (m - 1) * 30; k = E(t, a + .1, 1.4); be, nu = T.w("k4", "berries") - .4, T.w("k4", "nuts") - .4
    for i, m in enumerate("JFMAMJJASOND"): q = math.radians(an(i + 1.5)); text(c, m, cx + 436 * math.cos(q), cy + 436 * math.sin(q) + 8, 24, 400, INK, .7 * S(t, a + .2 + i * .05, a + .7 + i * .05)); q = math.radians(an(i + 1)); line(c, cx + 150 * math.cos(q), cy + 150 * math.sin(q), cx + 404 * math.cos(q), cy + 404 * math.sin(q), INK, .12 * k, 1.2)
    circle(c, cx, cy, 404, INK, .35 * k, 1.4); now = 5.85; swp = lerp(1, now, ioc(seg(t, a + .2, a + 1.6))); q = math.radians(an(swp))
    for i, (n, m0, m1, ring, col) in enumerate(_CAL):
        t0 = a + 1.0 if i == 0 else nu + (i - 5) * .22 if n in ("hazelnuts", "acorns") else be + i * .22; kk = outc(seg(t, t0, t0 + .9)); R = 190 + ring * 56; dim = .55 if i == 0 else 1
        if kk <= 0: continue
        arc(c, cx, cy, R, an(m0), (m1 - m0) * 30 * kk, mix(col, INK, .10), dim, 17, True); qq = math.radians(an(m1) + 5); 
        lx, ly, al = cx + R * math.cos(qq), cy + R * math.sin(qq), "l"
        text(c, n, 1330, 330 + i * 52, 23, 400, INK, .9 * kk * dim, "l", .02); circle(c, 1306, 322 + i * 52, 6.5, mix(col, INK, .10), kk * dim)
    line(c, cx, cy, cx + 404 * math.cos(q), cy + 404 * math.sin(q), EMBER, 1, 2.6); glow(c, cx + 404 * math.cos(q), cy + 404 * math.sin(q), 80, EMBER, .7); circle(c, cx + 404 * math.cos(q), cy + 404 * math.sin(q), 8, GOLD); circle(c, cx, cy, 5, EMBER); label(c, "you are here", 1330, 262, t, a + 1.4, 1e9, 19, EMBER, 1, "l"); label(c, "approximate · Central Europe", cx, 1040, t, a + 1.0, 1e9, 13, INK, .4)

# ============================================================ slow, cold, clumsy
@scene(T.s("k5") - .4, T.s("k6") + .3, .8, .8)
def fading(c, t):
    a, b = T.s("k5") - .4, T.s("k6") + .3; L = land(); p = lpal("rain", "snow", .30); k = seg(t, a, b); sl = T.w("k5", "slow") - .2; bad = T.w("k5", "bad") - .3; f = S(t, sl, sl + 1.2); u = t - a; dist = 92 * min(u, sl - a) + 50 * max(0, t - sl); sway = f * 1.3 * math.sin(t * .9); dv = f * (9 + 7 * math.sin(t * .8))
    def world(cc): L.draw(cc, p, cam=900 + dist * 1.0, hor=640, t=t, near=True, grass_near=False); person(cc, 900, 806 + 3 * f * math.sin(t * 2.3), 190, mix(p["near"], p["far"], .06), pose="walk", ph=gait(92 * min(u, sl - a), 190) + gait(50 * max(0, t - sl), 190, "walk_sad"), pose2="walk_sad", k2=.95 * f, lean=.05 * f * math.sin(t * 1.7), top=mix(EMBER, p["near"], .16))
    with xf(c, 900, 700, 1.10 + .10 * k, sway, px=900, py=700):
        world(c)
        if f > .02:
            with layer(c, .34 * f): c.translate(dv, -dv * .2); world(c)
    L.strip(c, L.f3, p, .97, 300, 120, 1.7, 900 + dist * 2.4, 1, .1)
    for i, w in enumerate(("slow", "cold", "clumsy")): q = T.w("k5", w) - .1; reveal(c, w, 560 + i * 400, 250, t, q, b - .3, 62, 200, p["near"], .92, track=.05)
    x0 = 610; ka = S(t, a + .4, a + 1.2) * (1 - S(t, sl - .7, sl - .1)); line(c, x0, 236, x0 + 700, 236, p["near"], .25 * ka, 12); line(c, x0, 236, x0 + 700 * .82, 236, p["near"], .9 * ka, 12, outc(seg(t, a + .5, a + 1.7))); label(c, "stored energy: weeks", x0, 204, t, a + .7, sl - .1, 18, p["near"], .9, "l")

# ============================================================ smoke
def smoke(c, x, y, h, t, a=1.0, col=(.86, .88, .88), w0=4, w1=60, bend=170, n=5):
    """A thin column that leans and frays as it climbs."""
    if a <= .003: return
    for j in range(n):
        L_, R_ = [], []; o = (j - (n - 1) / 2) / n
        for i in range(56):
            u = i / 55; yy = y - h * u; sw = bend * u ** 2.0 + (4 + 46 * u ** 1.5) * math.sin(u * 7.5 - t * .85 + j * .5) * u + 15 * u * math.sin(u * 17 - t * 1.5 + j); w = lerp(w0, w1, u ** 1.4) * (.30 + .22 * math.sin(u * 9 + j * 2.1 - t * .6)); xx = x + sw + o * lerp(w0, w1, u ** 1.4) * 1.5; L_.append((xx - w, yy)); R_.append((xx + w, yy))
        c.drawPath(smooth_path(L_ + R_[::-1], True), P(shader=lgrad((0, y), (0, y - h), [(col, .50 * a), (col, .34 * a), (col, .13 * a), (col, 0)], [0, .3, .7, 1]), blur=2.5))
@scene(T.s("k6") - .5, T.s("s3") + .25, .9, .9)
def smokeline(c, t):
    a, b = T.s("k6") - .5, T.s("s3") + .25; L = land(); sm = T.w("k6", "smoke") - .8; k = seg(t, a, b); dg = S(t, T.w("s2", "dangerous") - .7, T.w("s2", "dangerous") + 1.6); sv = S(t, T.w("s2", "save") - .4, T.w("s2", "save") + .8) * (1 - dg); p = lpal(lpal("dawn", "morning", .15 * k), "dusk", .55 * dg); z = lerp(1.0, 1.0, k) * lerp(1, 1.38, IO(t, sm + .3, T.w("s2", "people") + 1.2)) * lerp(1, 1.10, smooth(seg(t, T.w("s2", "people"), b))); sx, sy = 1270, 566
    with xf(c, lerp(W / 2, W / 2 + 60, seg(z, 1, 1.4)), 600, z, 0, px=lerp(W / 2, sx - 80, seg(z, 1, 1.45)), py=600):
        def st(cc): pass
        L.draw(c, p, cam=1500 + 6 * (t - a), t=t, sun=(560 + 150 * smooth(k), 372), sunr=46, near=False, mist=1.4); kk = seg(t, sm, sm + 3.0)
        c.save(); c.clipRect(skia.Rect.MakeLTRB(0, sy - 470 * smooth(kk) - 2, W, sy + 4)); smoke(c, sx, sy, 470, t, 1.0, mix((.97, .97, .95), (.24, .16, .18), dg * .7), 1.8, 19, 90, 3); c.restore()
        if kk > 0: glow(c, sx, sy, 90, EMBER, (.35 + .4 * sv) * S(kk, 0, .4) + .3 * dg)
        ds = T.w("s1", "kilometres") - .5; al = S(t, ds, ds + .5) * (1 - S(t, T.s("s2") - .2, T.s("s2") + .4))
        L.strip(c, L.g1, p, .80, 0, 700, 1.1, 1500 + 12 * (t - a), .62, .8); x, wk = arrive(800, t, T.w("k6", "you") + .2, 72, 118); person(c, x, 830, 118, mix(p["near"], p["far"], .10), **wk); line(c, 826, 742, 826 + (sx - 826) * outc(seg(t, ds, ds + 1.1)), 742 + (sy + 14 - 742) * outc(seg(t, ds, ds + 1.1)), (1, 1, 1), .85 * al, 1.8, dash=(8, 8)); text(c, "≈ 3 km", 1030, 700, 25, 400, (1, 1, 1), al, "l", .04)
        u = (t * .5) % 1
        for q, col, o in ((sv, GOLD, 0), (dg, (1, .30, .16), .5)): circle(c, sx, sy - 6, 24 + 90 * ((u + o) % 1), col, q * (1 - (u + o) % 1), 2)
    daymark(c, 5, t, a + .5, T.s("s2"), col=p["near"])

# ============================================================ the X-ray
def skeleton(c, x, y, h, col, a=1.0):
    c.save(); c.translate(x, y); c.scale(h, h); p = lambda w, al=1.0: P(col, a * al, w)
    def sym(pts, close=True):                                # right half as cubic segments, mirrored
        q = skia.Path(); q.moveTo(*pts[0]); r = pts[1:]
        for k in range(0, len(r), 3): q.cubicTo(*r[k], *r[k + 1], *r[k + 2])
        b = [(-u, v) for u, v in pts[::-1]]; q.lineTo(*b[0])
        for k in range(1, len(b), 3): q.cubicTo(*b[k], *b[k + 1], *b[k + 2])
        if close: q.close()
        return q
    dark = (.03, .055, .075); sk = sym([(0, -.992), (.024, -.992), (.0415, -.977), (.0415, -.952), (.0415, -.944), (.037, -.938), (.0365, -.931), (.0395, -.928), (.0385, -.917), (.034, -.914), (.029, -.911), (.026, -.905), (.0245, -.899), (.018, -.897), (.009, -.896), (0, -.896)])
    jaw = sym([(0, -.872), (.013, -.872), (.0165, -.876), (.0225, -.884), (.028, -.890), (.032, -.899), (.0335, -.921), (.031, -.921), (.029, -.915), (.028, -.907), (.0245, -.897), (.018, -.8915), (0, -.8915)])
    for q in (sk, jaw): c.drawPath(q, P(col, a * .42)); c.drawPath(q, p(.0030))
    for s in (-1, 1):
        q = skia.Path(); q.moveTo(s * .0065, -.941); q.cubicTo(s * .008, -.951, s * .024, -.953, s * .0275, -.944); q.cubicTo(s * .029, -.934, s * .022, -.927, s * .0155, -.928); q.cubicTo(s * .009, -.929, s * .006, -.934, s * .0065, -.941); q.close(); c.drawPath(q, P(dark, a)); c.drawPath(q, p(.0014, .7))
        q = skia.Path(); q.moveTo(s * .0385, -.930); q.quadTo(s * .030, -.921, s * .017, -.918); c.drawPath(q, p(.0018, .55))
    q = sym([(0, -.930), (.003, -.929), (.0062, -.917), (.0058, -.913), (.004, -.911), (.002, -.912), (0, -.9135)]); c.drawPath(q, P(dark, a)); c.drawPath(q, p(.0012, .6))
    for k in range(-4, 5): c.drawLine(k * .0042, -.9015 + abs(k) * .0003, k * .0042, -.8885 + abs(k) * .0002, P(dark, a * .8, .0011))
    c.drawLine(-.0185, -.8945, .0185, -.8945, P(dark, a, .0013))
    for i in range(22): yy = -.866 + i * .0182; w = .008 + .006 * (i / 22); c.drawLine(-w, yy, w, yy, p(.0085, .85))
    for i in range(10):
        yy = -.815 + i * .0225; w = .047 + .026 * math.sin(min(1, (i + 1.5) / 7) * math.pi / 2) - .007 * max(0, i - 7); dr = .030 + .006 * i
        for s in (-1, 1): q = skia.Path(); q.moveTo(s * .010, yy); q.cubicTo(s * w * .8, yy - .014, s * w * 1.16, yy + dr * .5, s * w * .88, yy + dr); q.quadTo(s * w * .5, yy + dr * 1.45, s * .018, yy + dr * 1.1 if i < 7 else yy + dr * 1.5); c.drawPath(q, p(.0042, .8))
    for s in (-1, 1):
        q = skia.Path(); q.moveTo(s * .010, -.822); q.quadTo(s * .06, -.846, s * .108, -.822); c.drawPath(q, p(.0062)); c.drawPath(poly([(s * .060, -.812), (s * .110, -.806), (s * .078, -.715)], True), p(.0036, .7))
        B = body_joints(); n = "Left" if (B["LeftArm"][0] > 0) == (s > 0) else "Right"; sh_, el, wr, hd, hip, kn, an = (B[n + q] for q in ("Arm", "ForeArm", "Hand", "HandFinger1", "UpLeg", "Leg", "Foot"))
        def bone(A, C, w, o0=0.0, o1=0.0, t0=.03, t1=.97): c.drawLine(lerp(A[0], C[0], t0) + s * o0, lerp(A[1], C[1], t0), lerp(A[0], C[0], t1) + s * o1, lerp(A[1], C[1], t1), p(w, .8))
        bone(sh_, el, .0115); bone(el, wr, .0058, -.006, -.005); bone(el, wr, .0058, .006, .005); bone(hip, kn, .015, .010, 0, .02, .94); bone(kn, an, .0100, -.003, -.002, .06, .97); bone(kn, an, .0048, .013, .009, .08, .97)
        ux, uy = hd[0] - wr[0], hd[1] - wr[1]; ln = math.hypot(ux, uy); ux, uy = ux / ln, uy / ln
        for f in range(4):
            q0, q1 = (f - 1.5) * .0052, (f - 1.5) * .0078
            for a0, a1, w in ((.006, .040, .0033), (.043, .061 + .004 * (f in (1, 2)), .0030), (.066 + .004 * (f in (1, 2)), .078 + .005 * (f in (1, 2)), .0026)): o0, o1 = lerp(q0, q1, a0 / .08), lerp(q0, q1, a1 / .08); c.drawLine(wr[0] + ux * a0 - uy * o0, wr[1] + uy * a0 + ux * o0, wr[0] + ux * a1 - uy * o1, wr[1] + uy * a1 + ux * o1, p(w, .75))
        c.drawCircle(kn[0], kn[1], .0115, p(.004)); q = skia.Path(); q.moveTo(s * .008, -.520); q.cubicTo(s * .09, -.575, s * .096, -.50, s * .052, -.492); q.quadTo(s * .03, -.455, s * .008, -.462); c.drawPath(q, p(.0055, .85)); c.drawLine(an[0], an[1] + .004, an[0] + s * .012, -.012, p(.008, .8))
    c.restore()
@scene(T.s("s3") - .3, T.s("s4") + .1, .8, .7)
def xray(c, t):
    a, b = T.s("s3") - .3, T.s("s4") + .1; c.drawPaint(P((.018, .024, .032))); xr = T.w("s3", "xray") - .7; ar = T.w("s3", "arrowhead") - .25; sh = T.w("s3", "shot") - .15; bl = T.w("s3", "bled") - .2; froz = T.w("s3", "freeze"); x, y, h = W / 2, 1030, 960; z = lerp(1, 2.7, smoother(seg(t, xr + 1.2, ar + .5))); z = lerp(z, 1.0, smoother(seg(t, bl - .3, b - .3))); ax, ay = x + .083 * h, y - .775 * h; fx, fy = lerp(x, ax, seg(z, 1, 2.7)), lerp(H / 2, ay + 24, seg(z, 1, 2.7)); X = lerp(.05, -.02, 0)
    k = S(t, a + .1, a + 1.3); sc = smooth(seg(t, xr, xr + 1.6)); sy = lerp(y + 20, y - h - 20, sc); XR = (.62, .84, .95)
    with xf(c, W / 2, H / 2, z, 0, px=fx, py=fy):
        ice = 1 - S(t, xr, xr + 1.4); human(c, x, y, h, mix((.09, .13, .165), (.05, .09, .12), 1 - ice), k); human(c, x, y, h, XR, .34 * k, w=1.5)
        if ice > .02: r = np.random.default_rng(2); [circle(c, r.uniform(0, W), r.uniform(0, H), r.uniform(1, 2.6), (1, 1, 1), .22 * k * ice) for _ in range(90)]; [draw_on(c, q, 1, (1, 1, 1), .13 * ice * k, 1.2) for q, _ in d4._CRACK[:14]]
        if sc > 0:
            c.save(); c.clipRect(skia.Rect.MakeLTRB(0, sy, W, H)); human(c, x, y, h, XR, .10); skeleton(c, x, y, h, XR, .95); c.restore()
            if sc < 1: line(c, x - 330, sy, x + 330, sy, (.85, .96, 1), .95, 2.4); c.drawRect(skia.Rect.MakeLTRB(x - 330, sy, x + 330, sy + 110), P(shader=lgrad((0, sy), (0, sy + 110), [(XR, .28), (XR, 0)])))
        q = S(t, ar, ar + .4)
        if q > 0:                                           # flint, point up and inward
            blood = S(t, bl, b - .5); r = np.random.default_rng(6); c.save(); c.translate(x, y); c.scale(h, h); c.clipPath(body_path(), skia.ClipOp.kIntersect, True); c.scale(1 / h, 1 / h); c.translate(-x, -y); c.drawCircle(ax, ay, 40 + 640 * blood, P(shader=rgrad((ax, ay), 40 + 640 * blood, [((.86, .16, .08), .78 * S(t, bl, bl + .5)), ((.7, .10, .06), .55 * S(t, bl, bl + .5)), ((.5, .06, .04), 0)], [0, .5, 1]))); c.restore()
            glow(c, ax, ay, 74 + 8 * math.sin(t * 5), EMBER, .75 * q); c.save(); c.translate(ax, ay); c.rotate(24); c.scale(1.25, 1.25); q_ = skia.Path(); q_.moveTo(0, -17); q_.quadTo(5.6, -5, 7.4, 8); q_.quadTo(0, 2.6, -7.4, 8); q_.quadTo(-5.6, -5, 0, -17); q_.close(); c.drawPath(q_, P(mix(EMBER, GOLD, .5), q)); c.drawPath(q_, P((1, .93, .78), q, .8)); [c.drawLine(x0, y0, x1, y1, P((.45, .16, .05), .8 * q, .6)) for x0, y0, x1, y1 in ((0, -15, 0, 3), (0, -9, 4, -4), (0, -9, -4, -4), (0, -3, 5.4, 3), (0, -3, -5.4, 3))]; c.restore()
            u = seg(t, ar, ar + 1.0); circle(c, ax, ay, 14 + 60 * outc(u), EMBER, (1 - u) * .9, 1.3)
    al = pulse(t, ar + .3, bl, .4, .5); line(c, W / 2 + 70, H / 2 - 40, W / 2 + 330, H / 2 - 190, INK, .8 * al, 1.6, outc(seg(t, ar + .2, ar + .8))); label(c, "flint arrowhead, 2 cm", W / 2 + 344, H / 2 - 186, t, ar + .5, bl, 20, INK, .95, "l"); label(c, "found by X-ray, 2001", W / 2 + 344, H / 2 - 152, t, ar + .8, bl, 15, INK, .55, "l"); label(c, "Ötzi · found 1991", 150, 120, t, a + .6, xr + 1.4, 18, INK, .6, "l")
@scene(T.s("s4") - .4, T.s("v1") - .1, .9, .8)
def aroundhere(c, t):
    a, b = T.s("s4") - .4, T.s("v1") - .1; L = land(); k = seg(t, a, b); p = lpal("dusk", "blue", .22); z = lerp(1.32, 1.46, smooth(k)); sx, sy = 1270, 566
    with xf(c, 1080, 600, z, 0, px=1180, py=600): L.draw(c, p, cam=1560, t=t, near=False, mist=1.2, sun=None); smoke(c, sx, sy, 470, t, .9, (.22, .15, .19), 1.8, 21, 90, 3); glow(c, sx, sy, 130, EMBER, .85); circle(c, sx, sy - 2, 3.5, GOLD); L.strip(c, L.g1, p, .85, 0, 706, 1.1, 1560, .62, .8); person(c, 940, 822, 118, mix(p["near"], p["far"], .06), top=mix(EMBER, p["near"], .35))
