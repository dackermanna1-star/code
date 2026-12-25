"""If you're lucky: a bowl, two hundred grandmothers, and five thousand years of handing things over."""
from world import *
from scenes import scene
from timeline import T
from icons import *
from sc1_open import window
from sc4_day import ember, lit_person
from sc5_week import smoke, daymark
from sc6_people import house, V
import geo

# ============================================================ four things that didn't happen
def flake(c, x, y, r, col, a, k=1.0):
    for i in range(6):
        q = math.radians(i * 60); line(c, x, y, x + r * math.cos(q), y + r * math.sin(q), col, a, 2.4, k)
        for s in (-1, 1): m = .62; e = q + s * .9; line(c, x + r * m * math.cos(q), y + r * m * math.sin(q), x + r * m * math.cos(q) + r * .28 * math.cos(e), y + r * m * math.sin(q) + r * .28 * math.sin(e), col, a, 2.2, seg(k, .5, 1))
@scene(T.s("l1") - .5, T.w("l2", "seventh") - .5, 1.0, .7)
def lucky(c, t):
    a, b = T.s("l1") - .5, T.w("l2", "seventh") - .5; backdrop(c, .7); y = 620; X = [420, 780, 1140, 1500]; cu = [T.w("l2", "take") - .35, T.w("l2", "take", 1) - .35, T.w("l2", "coughed") - .2, T.w("l2", "axe") - .2]; k = S(t, a + .5, a + 2.0); st = T.s("l2") - .2
    xs = [150] + [x + 90 for x in X]; ts = [st] + [q + .45 for q in cu]; x = xs[0]
    for i in range(4): x = lerp(x, xs[i + 1], smooth(seg(t, ts[i], ts[i + 1]))) if t > ts[i] else x
    x = x + 420 * inc(seg(t, ts[-1] + .1, b)); line(c, 150, y, x, y, EMBER, .75 * S(t, st, st + .3), 2.4); line(c, 150, y, W - 60, y, INK, .13 * S(t, st - .4, st + .4), 1.3)
    for i, nm in enumerate(("cold", "water", "cough", "axe")):
        q = seg(t, ts[i] - .1, ts[i] + .7) if i else seg(t, st, st + .8); gone = S(t, cu[i] + .15, cu[i] + .75); xx, yy = X[i], 440; al = lerp(.95, .18, gone); col = mix(COLD if i < 2 else INK, (.4, .42, .45), gone)
        if q <= 0: continue
        if nm == "cold": flake(c, xx, yy, 78, col, al, outc(q))
        elif nm == "water": icon(c, "drop", xx, yy, .85, q, col, al, 2.4)
        elif nm == "cough": circle(c, xx - 44, yy, 34 * outc(q), col, al, 2.4); [arc(c, xx - 20, yy + 6, 34 + j * 26, -34, 68 * outc(seg(q, .3 + j * .15, .7 + j * .15)), col, al * (.9 - .2 * j), 2.4) for j in range(3)]
        else: icon(c, "axe", xx + 20, yy, .92, q, col, al, 2.4)
        line(c, xx, y - 11, xx, y + 11, INK, .5 * outc(q), 1.6)
    ember(c, x, y, 9 + 5 * (1 - S(t, st, st + .6)), t, k)

# ============================================================ the seventh day
def seated(c, x, y, h, fx, fy, t, bowl=0.0, face=1, you=False, **kw):
    if you: person(c, x, y, h, (.10, .058, .050), pose="sit", face=face, top=mix(EMBER, (.30, .08, .03), .55), light=(fx, fy, 760, .75), form=.8, **kw)
    else: lit_person(c, x, y, h, fx, fy, body=(.050, .040, .042), R=760, rim=4.5, pose="sit", face=face, cloak=True, hair=True, **kw)
def nightfire(c, t, k, wide=1.0):
    c.drawPaint(P(shader=lgrad((0, 0), (0, H), [hexc("#04060b"), hexc("#0a111b"), hexc("#121a22")], [0, .5, 1]))); r = np.random.default_rng(4); [circle(c, r.uniform(0, W), r.uniform(0, 520), r.uniform(.6, 1.7), INK, r.uniform(.1, .7) * (.75 + .25 * math.sin(t * 2 + i))) for i in range(130)]; L = land(); put(c, L.f3, -900, 250, .95, lgrad((0, 300), (0, 860), [hexc("#070b11"), hexc("#0b1016")])); house(c, 1560, 800, 560, 330, hexc("#0d1118"), hexc("#090c12"), .75); house(c, 300, 790, 420, 250, hexc("#0c1016"), hexc("#090c12"), 0)
    c.drawRect(skia.Rect.MakeLTRB(-60, 780, W + 60, H + 60), P(shader=lgrad((0, 780), (0, H), [hexc("#0d1117"), hexc("#06080b")]))); c.drawOval(skia.Rect.MakeLTRB(60, 740, 1860, 1120), P(shader=rgrad((960, 900), 900, [((.66, .29, .11), .62), ((.42, .16, .07), .26), ((.2, .08, .04), 0)], [0, .42, 1])))
@scene(T.w("l2", "seventh") - .8, T.s("l3") + .35, .9, .7)
def fireside(c, t):
    a, b = T.w("l2", "seventh") - .8, T.s("l3") + .35; k = seg(t, a, b); g = T.w("l2", "hands") - .3; m = smoother(seg(t, g, g + 1.5)); z = lerp(1.0, 1.13, smooth(k)); fx, fy = 960, 800
    with xf(c, 960, 700, z, 0, px=960, py=700):
        nightfire(c, t, k); gy = 938; seated(c, 420, gy - 24, 300, fx, fy, t, face=1); seated(c, 1540, gy - 26, 270, fx, fy, t, face=-1); fire(c, fx, gy - 40, 122, t)
        bx, by = lerp(966, 1040, S(m, 0, .5)) + 107 * S(m, .5, 1), lerp(757, 790, m) - 8 * math.sin(m * math.pi); r1, r2 = lerp(.21, .335, S(m, 0, .5)) - .09 * S(m, .75, 1), lerp(.24, .33, S(m, .25, .6))
        lit_person(c, 806, gy + 32, 430, fx, fy, body=(.050, .040, .042), R=700, rim=4.5, pose="kneel", face=1, cloak=True, hair=True, h1_=(r1, .115), h2_=(r1 - .02, .13)); seated(c, 1300, gy + 34, 430, fx, fy, t, face=-1, you=True, h1_=(r2, .01), h2_=(r2 - .02, .03)); bowl(c, bx, by, 50, t, .9)
    daymark(c, 7, t, a + .6, b - .3)

def bowl(c, x, y, r, t, a=1.0, lit=1.0):
    """Clay bowl, warm on the fire side."""
    q = skia.Path(); q.moveTo(x - r, y); q.cubicTo(x - r * .96, y + r * .72, x - r * .42, y + r * .92, x, y + r * .92); q.cubicTo(x + r * .42, y + r * .92, x + r * .96, y + r * .72, x + r, y); q.close(); c.drawPath(q, P(shader=lgrad((x - r, 0), (x + r, 0), [(.86, .40, .18), (.42, .19, .11), (.15, .085, .07)], [0, .45, 1]), a=a)); c.drawOval(skia.Rect.MakeLTRB(x - r, y - r * .20, x + r, y + r * .20), P((.95, .56, .30), a)); c.drawOval(skia.Rect.MakeLTRB(x - r * .92, y - r * .155, x + r * .92, y + r * .165), P((.24, .13, .085), a)); c.drawOval(skia.Rect.MakeLTRB(x - r * .80, y - r * .10, x + r * .80, y + r * .15), P((.80, .58, .32), a))
@scene(T.s("l3") - .3, T.s("a1") + .1, .8, .9)
def wheat(c, t):
    a, b = T.s("l3") - .3, T.s("a1") + .1; k = seg(t, a, b); c.drawPaint(P((.030, .024, .024))); z = lerp(1.0, 1.09, smooth(k)); cx, cy, r = W / 2, 560, 430
    with xf(c, cx, 600, z, 0, px=cx, py=600):
        fl = 1 + .06 * math.sin(t * 5.3) + .04 * math.sin(t * 9.7); glow(c, 140, 520, 900, EMBER, .34 * fl); glow(c, cx, cy + 20, 760, EMBER, .14); c.drawOval(skia.Rect.MakeLTRB(cx - 520, cy + 330, cx + 620, cy + 470), P((.010, .008, .008), .8, blur=26)); bowl(c, cx, cy, r, t)
        for i in range(7): yy = cy + 150 + i * 26; ww = r * math.cos(math.asin(min(.98, (yy - cy) / (r * .95)))) * .97; arc(c, cx, yy - 60, ww, 12, 156, (.12, .06, .045), .20, 2) if False else None
        rr = np.random.default_rng(12); c.save(); e = skia.Path(); e.addOval(skia.Rect.MakeLTRB(cx - r * .83, cy - r * .125, cx + r * .83, cy + r * .165)); c.clipPath(e, skia.ClipOp.kIntersect, True); G = []
        for i in range(900): u, v = rr.uniform(-1, 1), rr.uniform(-1, 1); G.append((v, u, rr.uniform(0, 180), rr.random(), rr.random())) if u * u + v * v < 1 else None
        for v, u, rot, q, burnt in sorted(G): x, y = cx + u * r * .80, cy + 8 + v * r * .135; s = lerp(8.5, 13.5, (v + 1) / 2); base = mix((.78, .55, .29), (.97, .78, .47), q); base = mix(base, (.13, .08, .06), .85 if burnt > .93 else 0); lit = lerp(1.05, .55, (u + 1) / 2) * fl; c.save(); c.translate(x, y); c.scale(1, .55); c.rotate(rot); c.drawOval(skia.Rect.MakeLTRB(-s, -s * .52, s, s * .52), P(tuple(min(1, w * lit) for w in base))); c.drawLine(-s * .7, 0, s * .7, 0, P((.35, .20, .10), .6, 1.3)); c.restore()
        c.restore()
        for i in range(6): smoke(c, cx - 210 + i * 84, cy - 10, 470, t * .8 + i * 1.7, .32, (1, .86, .72), 7, 44, 60 + 14 * i, 3)
@scene(T.s("a1") - .4, T.s("a2") + .15, .9, .8)
def woman(c, t):
    a, b = T.s("a1") - .4, T.s("a2") + .15; k = seg(t, a, b); fx, fy = 1390, 760; z = lerp(1.0, 1.10, smooth(k)); st = T.w("a1", "strange") - .3
    with xf(c, 760, 560, z, 0, px=760, py=560):
        c.drawPaint(P((.022, .021, .025))); glow(c, 1700, 900, 1250, EMBER, .42); c.drawOval(skia.Rect.MakeLTRB(-100, 880, 2100, 1300), P(shader=rgrad((1500, 1050), 1000, [((.55, .23, .09), .6), ((.2, .08, .04), 0)]))); fl = 1 + .05 * math.sin(t * 6.1)
        lit_person(c, 700, 1130, 960, 1420, 700, body=(.060, .044, .044), R=1650 * fl, rim=6, pose="kneel", face=1, cloak=True, hair=True, h1_=(.245, .12), h2_=(.225, .135)); bowl(c, 1016, 716, 96, t); [smoke(c, 976 + i * 40, 700, 270, t + i, .30, (1, .85, .7), 3, 20, 30, 2) for i in range(3)]
        q = S(t, st, st + 1.0); y0 = 520
        for i in range(5): u = ((t - st) * .22 + i / 5) % 1; circle(c, 792, 470, 80 + 760 * u, GOLD, .26 * q * (1 - u), 1.5)

# ============================================================ two, four, eight
@scene(T.s("a2") - .35, T.s("a3") + .1, .7, .7)
def doubling(c, t):
    a, b = T.s("a2") - .35, T.s("a3") + .1; backdrop(c, .8, .5, .9); cx, cy = 660, 990; cu = [a + .1, T.w("a2", "parents") - .4, T.w("a2", "grandparents") - .7, T.w("a2", "greatgrandparents") - .6]; ev = T.w("a2", "every") - .2; mo = T.w("a2", "more") - .4
    def born(n): return cu[n] if n < 4 else lerp(ev, mo - .4, ((n - 4) / 7) ** .85)
    R = lambda n: 90 + 57 * n if n else 0
    pos = {}
    for n in range(0, 12):
        m = 2 ** n; th = math.pi * (np.arange(m) + .5) / m if n else np.array([math.pi / 2]); pos[n] = np.stack([cx - R(n) * np.cos(th), cy - R(n) * np.sin(th)], 1)
    for n in range(11, 0, -1):
        k = outc(seg(t, born(n), born(n) + .8))
        if k <= 0: continue
        A, B = pos[n], np.repeat(pos[n - 1], 2, axis=0); Q = B + (A - B) * k; path = skia.Path(); [(path.moveTo(float(p[0]), float(p[1])), path.lineTo(float(q[0]), float(q[1]))) for p, q in zip(B, Q)]; c.drawPath(path, P(INK, (.55 if n < 5 else .30 if n < 8 else .16) * k, 1.8 if n < 4 else 1.2 if n < 8 else .8)); dots(c, Q, (10, 9, 8, 6.4, 5.2, 4.2, 3.4, 2.8, 2.3, 1.9, 1.6, 1.4)[n], mix(INK, GOLD, .2), k)
    k = outc(seg(t, cu[0], cu[0] + .7)); glow(c, cx, cy, 80, EMBER, .7 * k); circle(c, cx, cy, 12, EMBER, k)
    n = 0
    for i in range(1, 4): n = i if t > cu[i] + .15 else n
    if t > ev: n = 3 + 34 * smooth(seg(t, ev + .1, mo + 1.0))
    n = int(n); v = 2 ** n if n else 1; al = S(t, cu[1], cu[1] + .4); s_ = f"{v:,}"; text(c, s_, 1810, 340, 86 if n < 34 else 66, 200, INK, al, "r", 0); label(c, "ancestors", 1810, 384, t, cu[1], 1e9, 18, INK, .7, "r"); text(c, f"{n} generation{'s' if n > 1 else ''}", 1810, 236, 30, 300, INK, .8 * al, "r", .03)
    q = S(t, mo + .2, mo + .8); line(c, 1330, 440, 1810, 440, EMBER, .9 * q, 1.6, outc(seg(t, mo + .2, mo + 1.0))); text(c, "about 117 billion", 1810, 500, 38, 300, EMBER, q, "r"); label(c, "people who have ever lived", 1810, 536, t, mo + .4, 1e9, 16, EMBER, .9, "r")

# ============================================================ the lines cross
def _ped():
    r = np.random.default_rng(23); rows, cols = 13, 22; par = np.zeros((rows, cols, 2), int)
    for g in range(rows - 1):
        for i in range(cols):
            p = np.clip(np.round(r.normal(i, 2.6, 2)), 0, cols - 1).astype(int)
            if p[0] == p[1]: p[1] = p[1] + 1 if p[1] < cols - 1 else p[1] - 1
            par[g, i] = p
    return par
PED = _ped()
def _trace(i0):
    lv = [np.zeros(22)]; lv[0][i0] = 1
    for g in range(12):
        n = np.zeros(22); [np.add.at(n, PED[g, i], lv[-1][i]) for i in range(22) if lv[-1][i] > 0]; lv.append(n)
    return lv
TA, TB = _trace(7), _trace(15)
@scene(T.s("a3") - .35, T.s("a4") + .1, .7, .7)
def crossing(c, t):
    a, b = T.s("a3") - .35, T.s("a4") + .1; backdrop(c, .8); X = lambda i: 300 + i * 63; Y = lambda g: 960 - g * 72; k = E(t, a + .1, 1.2); sa = T.w("a3", "same") - .3; el = T.w("a3", "everybody") - .4; pr = seg(t, a + .5, sa + 1.4) * 12.6; pb = seg(t, el, el + 1.7) * 12.6
    for g in range(13): dots(c, [(X(i), Y(g)) for i in range(22)], 3.2, INK, .22 * k)
    for lv, prog, col in ((TB, pb, COLD), (TA, pr, EMBER)):
        for g in range(12):
            q = clamp(prog - g)
            if q <= 0: break
            path = skia.Path()
            for i in range(22):
                if lv[g][i] > 0:
                    for p in PED[g, i]: x0, y0, x1, y1 = X(i), Y(g), X(p), Y(g + 1); path.moveTo(x0, y0); path.cubicTo(x0, y0 - 36 * q, lerp(x0, x1, q), lerp(y0, y1, q) + 36 * q, lerp(x0, x1, q), lerp(y0, y1, q))
            c.drawPath(path, P(col, lerp(.80, .38, g / 12), lerp(2.6, 1.3, g / 12)))
        for g in range(13):
            q = S(prog, g - .15, g + .15)
            for i in range(22):
                if lv[g][i] > 0 and q > 0: circle(c, X(i), Y(g), (4.2 + 1.5 * min(5, math.log2(lv[g][i] + 1))) * q if lv is TA else 5 * q, col, 1)
    u = seg(t, sa, sa + 1.2)
    for g in range(13):
        for i in range(22):
            both = TA[g][i] > 0 and TB[g][i] > 0 and pb > g; many = TA[g][i] >= 3 and pr > g
            if both: circle(c, X(i), Y(g), 9, GOLD, S(pb, g, g + .5)); 
            elif many and 0 < u < 1: circle(c, X(i), Y(g), 10 + 26 * outc(u), INK, .8 * (1 - u), 1.6)
    label(c, "you", X(7), Y(0) + 48, t, a + .4, 1e9, 18, EMBER, 1); label(c, "anyone else", X(15), Y(0) + 48, t, el, 1e9, 18, COLD, 1); label(c, "today", 190, Y(0) + 6, t, a + .6, 1e9, 14, INK, .5); label(c, "the past", 190, Y(12) + 6, t, a + .8, 1e9, 14, INK, .5)

# ============================================================ two groups (an actual simulation)
def _wf():
    r = np.random.default_rng(6); N, G = 96, 40; par = np.zeros((G, N, 2), int); full = (1 << N) - 1
    for g in range(G):
        for i in range(N): p = np.round(r.normal(i, 7.5, 2)).astype(int) % N; p[1] = (p[1] + 1) % N if p[0] == p[1] else p[1]; par[g, i] = p
    masks = [[1 << i for i in range(N)]]
    for g in range(G):
        m = [0] * N
        for i in range(N):
            for p in par[g, i]: m[p] |= masks[-1][i]
        masks.append(m)
    frac = np.array([[bin(q).count("1") / N for q in m] for m in masks]); return np.concatenate([frac.reshape(-1), par.reshape(-1)]).astype(np.float32)
_w = cached("wf2", _wf); WF, WP = _w[:41 * 96].reshape(41, 96), _w[41 * 96:].reshape(40, 96, 2).astype(int); IAP = next(g for g in range(41) if np.all((WF[g] == 0) | (WF[g] == 1)))
@scene(T.s("a4") - .35, T.s("a5") + .15, .7, .7)
def model(c, t):
    a, b = T.s("a4") - .35, T.s("a5") + .15; backdrop(c, .6); go, pt = T.w("a4", "back") - .8, T.w("a4", "point") - .4; di, an = T.w("a4", "died") - .5, T.w("a4", "ancestor") - .5; G = 40; X = lambda i: 258 + i * 14.8; Y = lambda g: 960 - g * 20.6; pr = lerp(0, G, smooth(seg(t, go, pt + .6))) if t > go else 0; r0 = 1.0 if t > go - .05 else 0.0; hd = S(t, di, di + .5); ha = S(t, an, an + .5)
    # the whole world first, then its people line up as today's generation
    ga = S(t, a + .15, a + 1.3) * (1 - S(t, go - 1.1, go + .3)); th = T.w("a4", "three") - .2
    if ga > 0: gy, gr = 470, 330 * (1 + .03 * seg(t, a, go)); rot = -20 + 16 * (t - a); glow(c, W / 2, gy, gr * 1.5, COLD, .10 * ga); circle(c, W / 2, gy, gr, INK, .22 * ga, 1.4); geo.globe_dots(c, W / 2, gy, gr, rot, 18, INK, .55 * ga, 1.9, 1)
    if go - 2.0 < t <= go - .05:
        r = np.random.default_rng(12)
        for i in range(96):
            an_, rr, dl = r.uniform(0, 6.28), 320 * math.sqrt(r.random()), r.uniform(0, .75); q = ioc(seg(t, go - 1.95 + dl, go - 1.95 + dl + 1.1)); x0, y0 = W / 2 + rr * math.cos(an_), 470 + rr * math.sin(an_); circle(c, lerp(x0, X(i), q), lerp(y0, Y(0), q ** 1.35), 3.2, mix(EMBER, INK, q), .95 * S(t, go - 1.95 + dl * .4, go - 1.6 + dl * .4))
    for g in range(G):
        q = clamp(pr - g)
        if q <= 0: break
        path = skia.Path()
        for i in range(0, 96):
            if WF[g][i] <= 0: continue
            for p in WP[g, i]:
                if abs(p - i) < 40: path.moveTo(X(i), Y(g)); path.lineTo(lerp(X(i), X(p), q), lerp(Y(g), Y(g + 1), q))
        c.drawPath(path, P(mix(INK, EMBER, S(g, IAP - 9, IAP)), .11 + .05 * ha, .9))
    for g in range(G + 1):
        q = S(pr, g - .6, g) if g else r0
        if q <= 0: break
        f = WF[g]; ys = Y(g); ex, al_, md = f == 0, f == 1, (f > 0) & (f < 1); xs = np.array([X(i) for i in range(96)]); past = g >= IAP
        dots(c, [(x, ys) for x in xs[md]], 3.0, mix(INK, EMBER, clamp(g / IAP) * .7), q * .85 * (1 - .4 * max(hd, ha))) if md.any() else None
        if al_.any(): dots(c, [(x, ys) for x in xs[al_]], 3.4 + .9 * ha, EMBER, q * (1 - .55 * hd * (1 - ha)))
        if ex.any(): dots(c, [(x, ys) for x in xs[ex]], 3.0 + 1.0 * hd * (1 - ha), mix((.30, .33, .37), (.86, .88, .9), hd * (1 - ha)), q * lerp(.8, .35, ha))
    yI = Y(IAP) + 10; k = S(t, pt, pt + .6); line(c, 210, yI, 1712, yI, INK, .9 * k, 1.8, outc(seg(t, pt, pt + 1.0)), dash=(9, 8)); label(c, "today", 200, Y(0) + 6, t, go - .5, 1e9, 15, INK, .6, "r"); label(c, "past", 200, Y(40) + 6, t, go + 1, 1e9, 15, INK, .6, "r"); label(c, "Rohde, Olson & Chang, Nature 2004", 960, 1034, t, T.w("a4", "three") - .2, go + 1.5, 15, INK, .6); label(c, "a small simulation of the same idea · 96 people, 40 generations", 960, 1034, t, go + 1.7, 1e9, 14, INK, .45)
    label(c, "line died out", 1744, Y(38) + 6, t, di, 1e9, 14, INK, .95, "l", track=.1) if False else None

@scene(T.s("a5") - .35, T.s("a6") + .15, .7, .7)
def span(c, t):
    a, b = T.s("a5") - .35, T.s("a6") + .15; backdrop(c, .8); xs, xe, y = 200, 1720, 600; X = lambda yr: lerp(xs, xe, (yr + 6000) / 8025); k = E(t, a + .1, 1.0); f, g, h = T.w("a5", "five") - .4, T.w("a5", "two") - .4, T.w("a5", "lands") - .5; line(c, xs, y, xe, y, INK, .35, 1.6, k)
    for yr in range(-6000, 2001, 1000): q = S(t, a + .2 + (yr + 6000) / 8000 * .7, a + .6 + (yr + 6000) / 8000 * .7); line(c, X(yr), y, X(yr), y + 14, INK, .5 * q, 1.5); text(c, "today" if yr == 2000 else f"{-yr} BC" if yr < 0 else "1 AD" if yr == 0 else f"{yr}", X(yr), y + 46, 18, 400, INK, .55 * q)
    x0, x1 = X(-5353), lerp(X(-5353), X(-2158), smooth(seg(t, f + .5, g + .8))); q = S(t, f, f + .4)
    if q > 0: c.drawRect(skia.Rect.MakeLTRB(x0, y - 74, x1, y), P(shader=lgrad((0, y - 74), (0, y), [(EMBER, .10 * q), (EMBER, .42 * q)]))); line(c, x0, y - 96, x0, y, EMBER, q, 2); line(c, x1, y - 96, x1, y, EMBER, q, 2)
    label(c, "5353 BC", x0, y - 116, t, f, 1e9, 18, EMBER, 1); label(c, "2158 BC", X(-2158), y - 116, t, g + .4, 1e9, 18, EMBER, 1); u = S(t, h, h + .5); x = X(-3000); glow(c, x, y, 130, GOLD, .7 * u); circle(c, x, y, 8, GOLD, u); line(c, x, y, x, lerp(y, 300, outc(seg(t, h, h + .9))), GOLD, .95 * u, 2.2); reveal(c, "3000 BC", x, 270, t, h + .3, 1e9, 76, 200, INK, 1); label(c, "you are here", x, 178, t, h + .8, 1e9, 18, GOLD, 1); label(c, "when everyone was either nobody’s ancestor, or everybody’s", W / 2, 780, t, a + 1.0, 1e9, 17, INK, .55)

# ============================================================ two hundred generations
@scene(T.s("a6") - .35, T.s("a7") + .1, .8, .7)
def grandmother(c, t):
    a, b = T.s("a6") - .35, T.s("a7") + .1; backdrop(c, .9); cx, cy = W / 2, H / 2; gm = T.w("a6", "grandmother") - .4; th = T.w("a6", "two") - .3; N = 200; z = lerp(2.6, 1.0, smoother(seg(t, gm - .3, th + 1.4))); pr = lerp(0, N, smooth(seg(t, gm + .1, th + 1.9))); P_ = []
    for i in range(N + 1): s = (i / N) ** .62; an = s * 2 * math.pi * 4.6 - 1.2; R = 62 + 400 * s; P_.append((cx + R * 1.32 * math.cos(an), cy + R * math.sin(an)))
    with xf(c, cx, cy, z, 0, px=cx, py=cy):
        n = int(pr); c.drawPath(poly(P_[1:max(3, n + 1)]), P(EMBER, .34 * S(pr, 1, 4), 1.4)); [circle(c, x, y, 3.6 if i % 10 else 5.4, mix(EMBER, GOLD, i / N), .95 * S(pr, i - 1, i)) for i, (x, y) in enumerate(P_[:n + 1]) if i not in (0, N)]
        glow(c, cx, cy + 6, 170, EMBER, .42); person(c, cx, cy + 34, 74, (.94, .62, .38), pose="hands", cloak=True, top=None, hair=True, reach=-.1); k = S(t, th + 1.6, th + 2.2); x, y = P_[N]; glow(c, x, y - 20, 130, EMBER, .5 * k); person(c, x, y + 20, 60, (.35, .38, .42), k, top=EMBER, face=-1)
        if n < N: ember(c, *P_[min(N, n)], 5, t, S(pr, .3, 2))
    text(c, f"{n}", 1770, 930, 96, 200, INK, S(pr, 1, 6), "r", 0); label(c, "generations", 1770, 972, t, gm + .3, 1e9, 18, INK, .7, "r")
@scene(T.s("a7") - .4, T.s("e1") - .15, .8, 1.3)
def nocough(c, t):
    a, b = T.s("a7") - .4, T.s("e1") - .15; k = seg(t, a, b); z = lerp(1.30, 1.42, smooth(k)); fx, fy = 960, 800; gy = 938
    with xf(c, 960, 640, z, 0, px=1010, py=770):
        nightfire(c, t, k); seated(c, 420, gy - 24, 300, fx, fy, t, face=1); fire(c, fx, gy - 46, 150, t); lit_person(c, 728, gy + 32, 430, fx, fy, body=(.050, .040, .042), R=700, rim=4.5, pose="kneel", face=1, cloak=True, hair=True); seated(c, 1300, gy + 34, 430, fx, fy, t, face=-1, you=True, h1_=(.20, .00), h2_=(.18, .02)); bowl(c, 1168, 786, 50, t)

# ============================================================ so how long
@scene(T.s("e1") - .3, T.s("e3") + .3, 1.0, .9)
def howlong(c, t):
    a, b = T.s("e1") - .3, T.s("e3") + .3; backdrop(c, .85); cx, cy, R = W / 2, 500, 292; fe, we = T.w("e2", "few") - .3, T.w("e2", "week") - .4; k = seg(t, a + .1, a + 1.5); fill = 76 * outc(seg(t, fe, fe + 1.2)) + 92 * smooth(seg(t, we, we + 1.3))
    for i in range(168):
        an = math.radians(-90 + (i + .5) / 168 * 360); kk = outc(seg(k * 168 - i * .55, 0, 40)); on = clamp(fill - i); un = i >= 76; f = on * ((.42 + .22 * math.sin(t * 5 + i * .7)) if un else 1); L_ = lerp(14, 27, on) * kk + (6 if i % 24 == 0 else 0) * kk; x, y = math.cos(an), math.sin(an); c.drawLine(cx + x * R, cy + y * R, cx + x * (R + L_), cy + y * (R + L_), P(mix(INK, EMBER, on), max(.24 * (1 - on), f) * kk, lerp(1.5, 3.2, on)))
        if i % 24 == 0: text(c, str(i // 24 + 1), cx + x * (R + 62), cy + y * (R + 62) + 7, 19, 400, INK, .5 * kk)
    person(c, cx, cy + 96, 190, (.20, .22, .245), S(t, a + .3, a + 1.3), top=EMBER); label(c, "a few days", cx, 930, t, fe + .3, we + .1, 24, EMBER, 1); label(c, "a week, if you’re lucky", cx, 930, t, we + .3, 1e9, 24, EMBER, 1)

# ============================================================ it was always somebody, handing something, to somebody else
SP, NP = 262, 31; _hr = np.random.default_rng(44); _HH = [_hr.uniform(300, 350) for _ in range(NP + 1)]
def _era(i): return i / NP
_e3, _e4 = T.s("e3") - .3, T.e("e4") + 2.0
def _prog(t):
    """How far along the chain the ember is (in people)."""
    t0 = T.w("e3", "carried") - .4; return lerp(0, NP - 1.62, (seg(t, t0, _e4 - .4) ** 1.38))      # stops with the ember held out to you; the last scene completes the hand-off 
def _skyline(c, sh, lift, t):
    """Everything people built, in order, as one continuous silhouette. sh: horizontal offset."""
    gy = 800; near = (.036, .043, .056); far = (.052, .062, .080)
    X = lambda x: x - sh; vis = lambda x, w=700: -w < X(x) < W + w
    def rect(x, y, w, h, col=near, a=1): c.drawRect(skia.Rect.MakeLTRB(X(x), gy - y - h, X(x) + w, gy - y + 30), P(col, a))
    def tri(x0, x1, y0, h, col=near, tip=None): m = tip if tip is not None else (x0 + x1) / 2; c.drawPath(poly([(X(x0), gy - y0), (X(m), gy - y0 - h), (X(x1), gy - y0)], True), P(col))
    lamp = lambda x, y, w, h, a=.8: c.drawRect(skia.Rect.MakeXYWH(X(x), gy - y - h, w, h), P(mix(EMBER, GOLD, .4), a))
    if vis(500): house(c, X(330), gy, 340, 190, near, mix(near, far, .4), .7); house(c, X(760), gy, 280, 160, near, mix(near, far, .4), 0); smoke(c, X(320), gy - 200, 330, t, .20, (.6, .65, .7), 3, 22, 70, 3)
    if vis(1360, 900): tri(1080, 1720, 0, 330, far); tri(1470, 1960, 0, 235, far)
    if vis(1500, 900): [(rect(1180 + i * 118, 0, 26, 128), rect(1240 + i * 118, 0, 26, 128) if i % 2 == 0 else None) for i in range(5)]; [rect(1172 + i * 236, 128, 104, 20) for i in range(3)]
    if vis(2150, 900):                                       # temple
        rect(1900, 0, 560, 26); [rect(1930 + i * 66, 26, 30, 170) for i in range(8)]; rect(1912, 196, 536, 26); tri(1900, 2460, 222, 88); [rect(1912 + i * 66 + 48, 26, 18, 168, (.09, .055, .045)) for i in range(8)]
    if vis(2750, 900):                                       # aqueduct, then a church
        for i in range(5): x = 2520 + i * 92; rect(x, 0, 22, 150); c.drawArc(skia.Rect.MakeLTRB(X(x + 22), gy - 196, X(x + 92), gy - 104), 180, 180, False, P(near, 1, 14))
        rect(2510, 150, 500, 40)
    if vis(3300, 900):
        rect(3150, 0, 330, 180); tri(3130, 3500, 180, 120); rect(3080, 0, 96, 330); tri(3070, 3186, 330, 190); [(rect(3215 + i * 60, 50, 22, 82, mix(EMBER, GOLD, .2), .55)) for i in range(4)]; lamp(3118, 250, 18, 42, .6); rect(3500, 0, 170, 120); tri(3488, 3682, 120, 74); lamp(3560, 40, 20, 28); rect(3690, 0, 130, 150); tri(3680, 3830, 150, 90); lamp(3738, 66, 18, 28)
    if vis(3980, 900):                                       # windmill
        x, y = 3980, 230; c.drawPath(poly([(X(x - 56), gy), (X(x - 34), gy - y), (X(x + 34), gy - y), (X(x + 56), gy)], True), P(near)); tri(x - 40, x + 40, y, 48); [c.drawLine(X(x), gy - y - 12, X(x) + 150 * math.cos(t * .5 + i * math.pi / 2), gy - y - 12 + 150 * math.sin(t * .5 + i * math.pi / 2), P(near, 1, 13, cap=False)) for i in range(4)]
    if vis(4500, 1000):                                      # factories
        c.drawPath(poly([(X(4200), gy)] + [(X(4200 + i * 78 + (78 if j else 0)), gy - (170 if not j else 122)) for i in range(6) for j in (0, 1)] + [(X(4668), gy)], True), P(near)); [lamp(4222 + i * 52, 40, 26, 40, .62) for i in range(8)]
        for i, (x, h) in enumerate(((4300, 390), (4420, 450), (4560, 360))): c.drawPath(poly([(X(x - 19), gy), (X(x - 12), gy - h), (X(x + 12), gy - h), (X(x + 19), gy)], True), P(near)); smoke(c, X(x), gy - h, 330, t * 1.2 + i * 2, .34, (.34, .36, .40), 9, 60, 190, 4)
    if vis(5000, 900):                                       # pylons
        for i in range(3):
            x = 4800 + i * 210; h = 330; c.drawPath(poly([(X(x - 34), gy), (X(x - 6), gy - h), (X(x + 6), gy - h), (X(x + 34), gy)]), P(near, 1, 5)); [c.drawLine(X(x - 52 + j * 10), gy - h + 34 + j * 44, X(x + 52 - j * 10), gy - h + 34 + j * 44, P(near, 1, 5)) for j in range(3)]; [c.drawLine(X(x - 26 + j * 5), gy - j * 62, X(x + 21 - j * 5), gy - (j + 1) * 62, P(near, 1, 3)) for j in range(5)]
            if i < 2: [c.drawPath(smooth_path([(X(x + s * 50), gy - h + 34), (X(x + s * 50 + 105), gy - h + 74), (X(x + s * 50 + 210), gy - h + 34)]), P(near, 1, 2.2)) for s in (-1, 1)]
    r = np.random.default_rng(15); x = 5260
    while x < 8000:                                          # towers, windows lit
        w, h = r.uniform(110, 210), r.uniform(260, 720) * lerp(.55, 1, clamp((x - 5260) / 900)); sd = int(r.integers(1e6))
        if vis(x, 400):
            rect(x, 0, w, h, mix(near, far, .4 * (sd % 3) / 2)); q = np.random.default_rng(sd); pts = {0: [], 1: []}
            for i in range(int(w // 24)):
                for j in range(int((h - 30) // 30)):
                    if q.random() < .42: pts[int(q.random() < .4)].append((X(x) + 10 + i * 24, gy - h + 16 + j * 30))
            for m, col in ((0, mix(EMBER, GOLD, .35)), (1, GOLD)):
                path = skia.Path(); [path.addRect(skia.Rect.MakeXYWH(px, py, 10, 15)) for px, py in pts[m]]; c.drawPath(path, P(col, .60))
        x += w + r.uniform(8, 40)
@scene(_e3, T.s("e5") + .1, 1.1, .8)
def handed(c, t): chain_shot(c, t, _prog(t))
def chain_shot(c, t, pg, z=1.0, you_k=0.0, dark=0.0):
    i0 = int(pg); u = pg - i0; pas = smoother(seg(u, .55, .82)); ex = i0 * SP + (lerp(-84, 84, smooth(seg(u, .02, .36))) if i0 else 84) * (1 - pas) + (SP - 84) * pas; cam = pg * SP + lerp(130, 0, you_k); yr = pg / (NP - 1); X = lambda x: W / 2 + x - cam; gy = 912
    top, low = mix(hexc("#05070d"), hexc("#0a0f1b"), yr), mix(hexc("#101a26"), hexc("#26283a"), yr); c.drawPaint(P(shader=lgrad((0, 0), (0, 820), [top, mix(top, low, .5), low], [0, .55, 1]))); r = np.random.default_rng(4); n = int(210 * (1 - .82 * yr)); sr = [(r.uniform(0, W), r.uniform(0, 560), r.uniform(.6, 1.7), r.uniform(.15, .8)) for _ in range(210)][:n]; [circle(c, x, y, q, INK, w) for x, y, q, w in sr]
    if dark < 1:
        with layer(c, 1 - dark) if dark > 0 else xf(c): _skyline(c, .71 * cam * (5900 / (.71 * NP * SP)) - 330, 0, t)
    c.drawRect(skia.Rect.MakeLTRB(-60, 800, W + 60, H + 60), P(shader=lgrad((0, 800), (0, H), [mix((.035, .040, .052), (.02, .021, .026), dark), (.014, .016, .021)]))); hx = X(ex); k = 1.0; hy = gy - 214 - 26 * math.sin(pas * math.pi)
    c.drawOval(skia.Rect.MakeLTRB(hx - 560, gy - 70, hx + 560, gy + 110), P(shader=rgrad((hx, gy + 10), 560, [((.50, .22, .09), .60), ((.3, .12, .05), .25), ((.2, .08, .04), 0)], [0, .4, 1])))
    J = {}
    for i in range(max(0, i0 - 5), min(NP, i0 + 6)):
        v = pg - i; h = _HH[i]; e = i / (NP - 1); x = X(i * SP); you = i == NP - 1; al = 1 - dark if not you and dark > 0 else 1        # v: -1 the ember is on its way, 0 it is here, 1 it has been passed on
        if al <= .01: continue
        hold = S(v, -.86, -.50) * (1 - S(v, .80, 1.35)) if i else 1 - S(v, .80, 1.35); ext = S(v, -.76, -.46) * (1 - S(v, -.08, .16)) + S(v, .30, .56) * (1 - S(v, .82, 1.15)); face = 1 if i == 0 else lerp(-1, 1, smooth(seg(v, .02, .36)))
        q = lerp(.20, .335, ext); kw = dict(pose="stand", pose2="hands", k2=hold, face=face, h1_=(q, .085), h2_=(q - .012, .092))
        if you: J[i] = person(c, x, gy + 6, h, mix((.05, .045, .05), (.10, .062, .055), clamp(1.4 - abs(hx - x) / 420)), al, top=mix(EMBER, (.12, .05, .03), clamp(abs(hx - x) / 900) * .5 + .40), light=(hx, hy, 470, .95), form=.8, **kw)
        else: J[i] = lit_person(c, x, gy + 6, h, hx, hy, k=al, body=(.040, .040, .050), R=470, rim=3.4, cloak=e < .62, who=("man", "woman", "elder", "woman")[i % 4] if e < .62 else ("mman", "mwoman")[i % 2], **kw)
    palm = lambda i: np.mean([J[i][n] for n in ("LeftHandFinger1", "RightHandFinger1", "LeftHand", "RightHand")], 0) - [0, 13] if J.get(i) else np.array([hx, hy])
    hx, hy = palm(i0) * (1 - pas) + palm(i0 + 1) * pas - [0, 9 * math.sin(pas * math.pi)]
    ember(c, hx, hy, 9, t); return hx, hy

# ============================================================ the window again
@scene(T.s("e5") - .35, T.s("e6") + .1, .9, .9)
def again(c, t):
    a, b = T.s("e5") - .35, T.s("e6") + .1; c.drawPaint(P((.043, .047, .058))); wo, wa = T.w("e5", "word") - .25, T.w("e5", "water") - .3; z = lerp(6.4, 5.5, smooth(seg(t, a, b)))
    c.save(); c.translate(W / 2 - 330, H / 2 - 10); c.scale(z, z); glow(c, 0, 0, 330, EMBER, .26); [window(c, i * 150, j * 205, 74, 108, .8 * ((i * 7 + j * 3) % 4 == 1), seed=.4) for i in (-1, 0, 1, 2) for j in (-1, 0, 1) if (i, j) != (0, 0) and i > 0 and False]; window(c, 0, 0, 74, 108, 1, True, t, seg(t, T.w("e5", "glass") - .1, T.w("e5", "glass") + 1.4)); c.restore()
    reveal(c, "window", 1130, 520, t, wo, 1e9, 92, 300, INK, align="l"); k = ioc(seg(t, wa, wa + 1.8)); p = skia.Path(); p.moveTo(-40, 960); p.lineTo(1560, 960); p.quadTo(1600, 960, 1600, 920); p.lineTo(1600, 740); p.quadTo(1600, 700, 1560, 700); p.lineTo(1520, 700); p.quadTo(1492, 700, 1492, 728); p.lineTo(1492, 744); draw_on(c, p, k, COLD, .95, 3)
    m = skia.PathMeasure(p, False); Ln = m.getLength()
    for i in range(26):
        u = (t * .22 + i / 26) % 1
        if u < k: ps, _ = m.getPosTan(Ln * u); circle(c, ps.x(), ps.y(), 4.6, (.78, .92, .98), .95)
    f = S(t, wa + 1.6, wa + 2.0)
    for i in range(6): u = (t * 1.6 + i / 6) % 1; circle(c, 1492, 752 + 150 * u * u, 4, (.78, .92, .98), .9 * f * (1 - u))

# ============================================================ to you
_CRED = [("Narration", "synthetic voice, AI-generated (Qwen3-TTS)"), ("Music and sound", "original, made for this film · piano and recorder samples, FreePats (CC0)"), ("Sky", "HYG star catalogue · NASA Deep Star Maps 2020"), ("Maps and terrain", "Natural Earth · Mapzen terrain tiles"), ("Animal silhouettes", "PhyloPic · cow by Ivan Iofrida, CC BY 4.0"), ("Ancestry model", "Rohde, Olson & Chang, Nature 431, 2004"), ("Human figures", "MakeHuman body model (CC0) · motion capture from mocap.cs.cmu.edu, funded by NSF EIA-0196217"), ("Walking in circles", "Souman et al., Current Biology 19, 2009")]
@scene(T.s("e6") - .5, T.dur, 1.0, .02)
def toyou(c, t):
    a = T.s("e6") - .5; y_ = T.w("e6", "you") - .2; e = T.e("e6"); pg = NP - 2 + lerp(.40, .995, smooth(seg(t, a, y_ + 1.2))); dark = S(t, e + .8, e + 4.6); z = lerp(1.0, 1.34, smoother(seg(t, a, e + 6))); out = S(t, e + 5.6, e + 8.2)
    c.save()
    if out >= 1: c.clipRect(skia.Rect.MakeEmpty())
    with xf(c, W / 2, 690, z, 0, px=W / 2, py=690): hx, hy = chain_shot(c, t, pg, you_k=smooth(seg(t, a, y_ + 1.5)), dark=dark)
    c.restore()
    if out < 1:
        c.drawPaint(P((.012, .013, .016), out))
    else: c.drawPaint(P((.012, .013, .016)))
    x, y = W / 2 + (hx - W / 2) * z, 690 + (hy - 690) * z; q = smoother(seg(t, e + 6.0, e + 9.0)); ex, ey = lerp(x, W / 2, q), lerp(y, 420, q)
    if out > 0: ember(c, ex, ey, 9 * z * (1 - .35 * q), t, out * (1 - S(t, T.dur - 2.2, T.dur - .5)))
    t2 = e + 9.2; en = T.dur - 1.6; reveal(c, "3000 BC", W / 2, 560, t, t2, en, 92, 200, INK, 1, track=.12, stag=.07, dur=1.4)
    for i, (k, v) in enumerate(_CRED): yy = 690 + i * 34; reveal(c, k, W / 2 - 22, yy, t, t2 + 1.4 + i * .10, en, 18, 400, INK, .50, "r", stag=.006); reveal(c, v, W / 2 + 22, yy, t, t2 + 1.4 + i * .10, en, 18, 400, INK, .88, "l", stag=.006)
