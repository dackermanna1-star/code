"""The loudest sound in history: an upright short about Krakatoa, 1883."""
from shorts import *
import engine as _E
KRA, ROD, BOS, DUB = (105.42, -6.10), (63.42, -19.71), (-71.06, 42.36), (-6.26, 53.35)
RED, SAND, LEAF = (.93, .22, .16), (.95, .82, .54), (.22, .56, .30)
w_ = lambda i, q, n=0, d=0.0: w(i, q, n) + d

# ------------------------------------------------------------------- things
_E._POSES["ears"] = dict(hip=(0, .925, 0), feet=((.12, .085, 0), (-.12, .085, 0)), toes=(0, 0), wrists=((.16, 1.59, .04), (-.16, 1.59, .04)), elbows=((1, -1.0, .3), (-1, -1.0, .3)), curl=.12, shrug=.06)
_E._POSES["cup"] = dict(hip=(0, .925, 0), feet=((.12, .085, 0), (-.12, .085, 0)), toes=(0, 0), wrists=((.245, .845, .04), (-.17, 1.585, .05)), elbows=((.7, .1, -1), (-1, -1.0, .4)), curl=.25)
def hero(c, x, y, h, pose="front", turn=-1.25, **k): return person(c, x, y, h, DARK, pose=pose, turn=turn, top=(1.0, .42, .10), skin=SKINC, seed=2, form=.75, **k)
def palm(c, x, y, h, t, lean=.18, sd=0):
    sw = .02 * math.sin(t * 1.4 + sd); tx, ty = x + h * (lean + sw), y - h; c.drawPath(smooth_path([(x, y), (x + h * lean * .25, y - h * .5), (tx, ty)]), P((.42, .28, .17), 1, h * .055))
    for a_ in (-172, -145, -112, -70, -38, -8): r = math.radians(a_ + 3 * math.sin(t * 1.7 + a_ + sd)); L_ = h * .52; ex, ey = tx + L_ * math.cos(r), ty + L_ * math.sin(r) * .55 + L_ * .30; mx, my = tx + L_ * .55 * math.cos(r), ty + L_ * .7 * math.sin(r); q = skia.Path(); q.moveTo(tx, ty); q.quadTo(mx, my - h * .05, ex, ey); q.quadTo(mx, my + h * .07, tx, ty); c.drawPath(q, P(mix(LEAF, (.10, .34, .22), h1(a_, sd))))
def leaf(c, x, y, an, col): c.save(); c.translate(x, y); c.rotate(an); c.drawOval(skia.Rect.MakeLTRB(.02, -.07, .50, .07), P(col)); c.restore()
def islet(c, x, y, r, t, trees=True):
    p = smooth_path([(x - r * 1.42, y + r * .30), (x - r * .9, y - r * .03), (x - r * .3, y - r * .16), (x + r * .4, y - r * .15), (x + r * .95, y - r * .02), (x + r * 1.42, y + r * .30)]); p.lineTo(x + r * 1.42, y + r * .8); p.lineTo(x - r * 1.42, y + r * .8); p.close(); c.drawPath(p, P(shader=lgrad((0, y - r * .16), (0, y + r * .3), [SAND, (.78, .60, .36)])))
    if trees: palm(c, x + r * .62, y - r * .08, r * 1.05, t, .20, 1); palm(c, x + r * .78, y - r * .04, r * .74, t, .34, 4)
def daysky(c, hor, top=(.10, .42, .72), low=(.72, .92, .95)): c.drawPaint(P(shader=lgrad((0, 0), (0, hor), [top, mix(top, low, .6), low])))
def clouds(c, t, y0=200, dy=170, n=5, a=.5, sd=0):
    for i in range(n): x = (h1(i, 1 + sd) * 1400 + (12 + 8 * h1(i, 5)) * t) % 1400 - 200; y = y0 + dy * i; q = .8 + .9 * h1(i, 2 + sd); [c.drawOval(skia.Rect.MakeXYWH(x + dx * q, y + dy_ * q, a_ * q, b_ * q), P(WHITE, a, blur=14)) for dx, dy_, a_, b_ in ((0, 0, 250, 50), (50, -34, 130, 74), (126, -18, 100, 54))]
def ship(c, x, y, h, t, roll=0.0, col=(.16, .12, .12), sail=(.92, .88, .80), torn=0.0, dashed=0.0):
    """A three-masted ship, about 1880; (x, y): the middle of its waterline, h: up to the masthead"""
    with xf(c, x, y, h / 100, roll):
        hull = smooth_path([(-66, -13), (-30, -9), (20, -9), (56, -13), (74, -17), (60, 6), (-52, 6)], True)
        if dashed: pe = lambda: skia.DashPathEffect.Make([5, 4], t * 14 % 9); q = P(WHITE, dashed, 2.6); q.setPathEffect(pe()); c.drawPath(hull, q)
        else: c.drawPath(hull, P(col)); c.drawLine(-60, -8, 62, -10.5, P(sail, .8, 1.4)); c.drawLine(66, -15, 94, -25, P(col, 1, 1.6))
        for j, (mx, mh) in enumerate(((-38, 78), (0, 100), (36, 88))):
            if not dashed: c.drawLine(mx, -8, mx, -mh, P(col, 1, 1.7))
            for k, (y0, y1, ww) in enumerate(((.14, .40, 19), (.43, .66, 15), (.69, .88, 11))):
                f = 1.6 * math.sin(t * 5 + j + k) * (1 + 3 * torn); a_, b_ = -mh * y1, -mh * y0; bl = 6 + f + 5 * torn; p = skia.Path(); p.moveTo(mx - ww, a_); p.lineTo(mx + ww, a_); p.quadTo(mx + ww + bl, (a_ + b_) / 2, mx + ww * 1.08, b_ - (torn * 9 * h1(j, k))); p.quadTo(mx + bl * .5, b_ + 3 - torn * 14 * h1(k, j, 2), mx - ww * 1.08, b_ - torn * 8 * h1(j, k, 3)); p.quadTo(mx - ww + bl * .5, (a_ + b_) / 2, mx - ww, a_); p.close()
                if dashed: q = P(WHITE, dashed, 2.4); q.setPathEffect(pe()); c.drawPath(p, q)
                else: c.drawPath(p, P(shader=lgrad((mx - ww, 0), (mx + ww, 0), [mix(sail, col, .30), sail, mix(sail, col, .12)])))
def puffs(c, x, y, h, t, wd=1.0, n=130, light=(.62, .52, .50), dark=(.13, .09, .11), fire=.9, speed=.16, cap=.45, k=1.0, sd=0):
    """A boiling column of ash. k: how far it has risen (0..1)"""
    if k <= 0: return
    L_ = []
    for i in range(n): u = (h1(i, 1 + sd) + t * speed) % 1; L_.append((u, i))
    for u, i in sorted(L_, reverse=True):
        if u > k: continue
        q = u ** .72; sp = .045 + .10 * u + cap * max(0, (u - .62) / .38) ** 1.3; X = x + (h1(i, 2 + sd) - .5) * 2 * sp * h * wd + 6 * math.sin(t * 1.3 + i); Y = y - h * q * (1 - .10 * abs(h1(i, 2 + sd) - .5) * u); r = h * (.030 + .072 * u * (.6 + .8 * h1(i, 3 + sd))) * wd ** .5; a = min(1, u * 12, (1 - u) * 7, (k - u) * 14 + .3)
        if a <= .02: continue
        g = clamp(fire * (1 - u * 2.1)); lt = mix(light, (1.0, .55, .18), g); dk = mix(dark, (.62, .10, .05), g); c.drawCircle(X, Y, r, P(shader=rgrad((X - r * .35, Y - r * .45), r * 1.5, [(lt, a), (mix(lt, dk, .55), a), (dk, a)], [0, .45, 1])))
def bolt(c, x, y, h, t, sd, col=(.86, .90, 1)):
    f = int(t * 9 + sd * 3); 
    if h1(f, sd, 7) < .80: return
    pts = [(x, y)]; [pts.append((pts[-1][0] + (h1(f, j, sd) - .5) * h * .34, pts[-1][1] + h * .13)) for j in range(7)]; glow(c, x, y + h * .4, h * .8, col, .35); c.drawPath(poly(pts), P(col, 1, 5)); c.drawPath(poly(pts), P(WHITE, 1, 2))
def cone(c, x, y, h, wd, t, col=(.20, .13, .15), lava=1.0, sd=0):
    R_ = [(x - wd, y + 10), (x - wd * .62, y - h * .22), (x - wd * .33, y - h * .60), (x - wd * .13, y - h), (x - wd * .05, y - h * .955), (x + wd * .06, y - h * .965), (x + wd * .14, y - h), (x + wd * .30, y - h * .64), (x + wd * .60, y - h * .26), (x + wd, y + 10)]; p = poly(R_, True); c.drawPath(p, P(shader=lgrad((x - wd * .6, 0), (x + wd * .7, 0), [mix(col, WHITE, .16), col, mix(col, (0, 0, 0), .55)]))); c.save(); c.clipPath(p, doAntiAlias=True)
    for i in range(16): u = -1 + 2 * (i + .5) / 16; c.drawPath(smooth_path([(x + wd * .12 * u, y - h), (x + wd * (.30 * u + .03 * math.sin(i * 2)), y - h * .55), (x + wd * .95 * u, y + 10)]), P(mix(col, (0, 0, 0), .5) if i % 2 else mix(col, WHITE, .10), .45, h * .018))
    if lava:
        for i in range(5): u = -.55 + 1.1 * h1(i, sd + 1); q = smooth_path([(x + wd * .10 * u, y - h), (x + wd * (.16 * u + .05 * math.sin(i * 3)), y - h * .72), (x + wd * (.36 * u), y - h * (.40 - .2 * h1(i, 9)))]); c.drawPath(q, P((1, .38, .10), .9 * lava, h * .020, blur=h * .012)); c.drawPath(q, P((1, .80, .36), .9 * lava, h * .008))
    c.restore(); glow(c, x, y - h * 1.0, h * .8, (1, .45, .14), .9 * lava)
def bombs(c, x, y, h, t, n=16, col=(1, .62, .22)):
    for i in range(n):
        T_ = 1.3 + h1(i, 4); d = (t + h1(i, 5) * T_) % T_; vx = (h1(i, 6) - .5) * h * 1.5; X, Y = x + vx * d, y - h * (1.0 + .8 * h1(i, 7)) * d + h * .95 * d * d
        if Y < y + h: [circle(c, X - vx * .03 * j, Y + h * .02 * j, h * .011 * (1 - j * .22), col, .9 - .24 * j) for j in range(4)]
def rings(c, x, y, t, r1, col=WHITE, a=.8, n=3, period=1.1, w0=7, sy=1.0):
    for j in range(n):
        u = (t / period + j / n) % 1; r = r1 * u
        c.drawOval(skia.Rect.MakeLTRB(x - r, y - r * sy, x + r, y + r * sy), P(col, a * (1 - u) ** 1.2 * min(1, u * 8), w0 * (1 - .4 * u)))
def pinme(c, x, y, z, label=None, col=EMBER, k=1.0, dy=-34, size=44):
    if z > 0 and k > 0: glow(c, x, y, 60, col, .7 * k); circle(c, x, y, 13 * outq(k), col); circle(c, x, y, 6 * outq(k), WHITE); big(c, label, x, y + dy, size, k, WHITE, 600, .02) if label else None
def gc(p, q, n=60):
    """Points along the shortest way over the globe"""
    v = [np.array([math.cos(math.radians(b)) * math.cos(math.radians(a)), math.cos(math.radians(b)) * math.sin(math.radians(a)), math.sin(math.radians(b))]) for a, b in (p, q)]; om = math.acos(float(v[0] @ v[1])); u = np.linspace(0, 1, n)[:, None]; m = (np.sin((1 - u) * om) * v[0] + np.sin(u * om) * v[1]) / math.sin(om); return np.degrees(np.arctan2(m[:, 1], m[:, 0])), np.degrees(np.arcsin(m[:, 2]))
def ringon(c, lon, lat, ang, G, col, a, wd):
    """A circle of sound on the globe, ang radians from its source. G = cx, cy, R, rot, tilt"""
    la, lo = math.radians(lat), math.radians(lon); b = np.linspace(0, 2 * np.pi, 181); sl = np.sin(la) * np.cos(ang) + np.cos(la) * np.sin(ang) * np.cos(b); L2 = np.arcsin(np.clip(sl, -1, 1)); O2 = lo + np.arctan2(np.sin(b) * np.sin(ang) * np.cos(la), np.cos(ang) - np.sin(la) * sl); x, y, z = geo.ortho(np.degrees(O2), np.degrees(L2), G[3], G[4]); X, Y = G[0] + x * G[2], G[1] - y * G[2]; pen = False; p = skia.Path()
    for q, r, f in zip(X, Y, z):
        if f < 0: pen = False; continue
        (p.lineTo if pen else p.moveTo)(float(q), float(r)); pen = True
    c.drawPath(p, P(col, a * .5, wd * 3, blur=wd * 1.6)); c.drawPath(p, P(col, a, wd))
def night(c): c.drawPaint(P((.008, .012, .024)))
def quake(c, t, t0, amp=16, dec=3.0):
    if t > t0: q = amp * math.exp(-(t - t0) * dec); c.translate(q * math.sin(t * 61), q * math.cos(t * 47))

# ===================================================================== shots
A2 = s("a2") - .06
@shot(-1, A2, 0)
def cannons(c, t):
    """Somebody on a tiny island, hands over their ears"""
    hor = 1130; can = w("a1", "cannons"); daysky(c, hor); clouds(c, t, 560, 130, 4, .55); circle(c, 170, 720, 60, (1, .96, .82)); glow(c, 170, 720, 330, (1, .88, .6), .5)
    rings(c, 1130, hor - 30, t + .8, 1500, WHITE, .95, 5, 1.7, 13); glow(c, 1130, hor - 20, 520, (1, .72, .35), .45); water(c, hor, t, (.14, .62, .70), (.02, .26, .40), 1, .5, crest=.4); islet(c, 470, 1330, 430, t); water(c, 1420, t, (.16, .66, .72), (.02, .24, .38), 1, .8, sd=2); sh = 3.5 * math.sin(t * 50) * math.exp(-((t * 1.4) % 1) * 5); hero(c, 430 + sh, 1290, 560, "ears", -1.15, gaze=-.05)
    big(c, "THE LOUDEST SOUND", W / 2, 330, 90, .6 + t * 3, WHITE, 600, 0); big(c, "IN HISTORY", W / 2, 452, 124, .6 + t * 3, SUN, 600, 0)

A3 = s("a3") - .06
@shot(A2, A3)
def island(c, t):
    """1883, a cop, a tiny island: the view pulls out until the island is a dot in the Indian Ocean"""
    a, b = A2, A3; ti = w("a2", "tiny"); k = smoother(seg(t, ti - .55, w("a2", "ocean") + .15)); z = math.exp(lerp(math.log(150), math.log(470 / 6.371e6), k)); R = z * 6.371e6; cx, cy = W / 2, 850; g = 1 - seg(math.log(R), math.log(3200), math.log(16000))
    if g < 1:
        topsea(c, z * 2.4, cx, cy, t); c.drawPaint(P(shader=rgrad((cx, cy), 1250, [((0, 0, 0), 0), ((0, .02, .05), .5)]))); q = z * 5.4 / 3
        if q > .4:
            with xf(c, cx, cy, q):
                sh = [(math.cos(i * math.pi / 6) * (1.90 + .12 * math.sin(i * 2.3)), math.sin(i * math.pi / 6) * (1.72 + .10 * math.cos(i * 1.7))) for i in range(12)]; [c.drawPath(smooth_path([(x * f, y * f) for x, y in sh], True), P(col, al)) for f, col, al in ((1.36 + .03 * math.sin(t * 2), (.35, .88, .86), .35), (1.18, (.55, .95, .90), .55), (1.0, SAND, 1), (.62, (.36, .64, .32), .9))]
                for i, (x, y) in enumerate(((-.9, -.75), (.95, -.62), (-1.0, .55), (.85, .85), (0, -1.1))): c.drawCircle(x + .10, y + .14, .30, P((.05, .16, .10), .35)); [leaf(c, x, y, j * 51.4 + i * 20 + 3 * math.sin(t + i), mix(LEAF, (.12, .40, .24), j % 2)) for j in range(7)]
            hero(c, cx, cy + q * .80, q * 1.72, "front", -math.pi / 2 + .2, gaze=.3)
    else: night(c); space(c, t)
    if g > 0:
        with layer(c, smooth(g * 1.3)): night(c); space(c, t); globe(c, cx, cy, R, ROD[0] + 9 * (1 - k), ROD[1]); 
    if k > .26: pin(c, cx, cy, t, S(k, .26, .40))
    big(c, "1883", W / 2, 400, 210, seg(t, w("a2", "1883") - .05, w("a2", "1883") + .25) * (1 - S(t, ti - .7, ti - .55)), SUN, 600, .02); co = w("a2", "cop"); u = seg(t, co - .05, co + .3) * (1 - S(t, ti - .7, ti - .5))
    if u > 0:
        with xf(c, 800, 650, outq(u) * 1.45, 8 * math.sin(t * 2)): r_ = [(math.cos(-math.pi / 2 + i * math.pi / 6) * (120 if i % 2 == 0 else 74), math.sin(-math.pi / 2 + i * math.pi / 6) * (120 if i % 2 == 0 else 74)) for i in range(12)]; c.drawPath(poly(r_, True), P((0, 0, 0), .4, 20, blur=14)); c.drawPath(poly(r_, True), P(SUN, 1, 14)); c.drawPath(poly(r_, True), P(SUN)); circle(c, 0, 0, 62, (.80, .52, .12), 1, 6); text(c, "COP", 0, 19, 54, 600, (.30, .17, .03), 1)

B1 = s("b1") - .06
@shot(A3, B1)
def spyglass(c, t):
    """Through a telescope: a ship that isn't there"""
    a = A3; no = w("a3", "There's") - .05; sp = w("a3", "ship"); c.drawPaint(P((.010, .014, .022))); cx, cy, r = W / 2, 800, 455; ox = 150 * math.sin((t - a) * 1.25) - 40; oy = 14 * math.sin(t * 2.3)
    c.save(); p = skia.Path(); p.addCircle(cx, cy, r); c.clipPath(p, doAntiAlias=True); c.translate(ox * .6, oy); c.save(); c.translate(0, -200); daysky(c, 1130, (.12, .46, .76)); c.restore(); clouds(c, t * 3, 470, 110, 3, .6, 3); u = seg(t, sp - .15, sp + .15) * (1 - S(t, no + .05, no + .4))
    if u > 0: ship(c, cx - ox * .6, 905, 250, t, 2 * math.sin(t * 1.6), dashed=u)
    water(c, 905, t, (.14, .60, .70), (.02, .28, .42), 1, .55, depth=420); c.restore()
    c.drawCircle(cx, cy, r, P(shader=rgrad((cx, cy), r, [((0, 0, 0), 0), ((0, 0, 0), 0), ((0, 0, 0), .75)], [0, .72, 1]))); circle(c, cx, cy, r + 14, (.72, .52, .24), 1, 30); circle(c, cx, cy, r + 32, (.40, .27, .11), 1, 8); circle(c, cx, cy, r - 2, (.30, .20, .08), 1, 6); [c.drawLine(cx + dx * (r - 60), cy + dy * (r - 60), cx + dx * (r - 14), cy + dy * (r - 14), P(WHITE, .5, 3)) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))]
    big(c, "NO SHIP", W / 2, 270, 140, seg(t, w("a3", "no") - .05, w("a3", "no") + .25), SUN, 600, .02)

B2 = s("b2") - .06; VO = w("b1", "That", 1) - .05; TH = w("b1", "Three") - .10
@shot(B1, VO)
def notcannons(c, t):
    a = B1; k = seg(t, w("b1", "cannons") - .1, w("b1", "cannons") + .15); c.drawPaint(P(shader=rgrad((W / 2, 820), 900, [(.98, .66, .26), (.86, .36, .14)]))); f = max(0, 1 - (t - a) * 2.2); x, y = 470 - 60 * f, 960; c.drawOval(skia.Rect.MakeLTRB(150, 1120, 930, 1190), P((.35, .10, .05), .45, blur=14))
    with xf(c, x, y, 3.1): c.save(); c.rotate(-12); c.drawPath(smooth_path([(-86, -28), (-60, -36), (60, -27), (112, -25), (116, -29), (124, -29), (124, 13), (116, 13), (112, 9), (60, 11), (-60, 20), (-86, 12)], True), P(shader=lgrad((0, -36), (0, 20), [(.34, .36, .42), (.12, .13, .17), (.05, .05, .07)]))); circle(c, -96, -8, 10, (.10, .11, .14)); [c.drawLine(X, -35, X, 19, P((.42, .44, .50), .8, 4, cap=False)) for X in (-52, -6, 48)]; c.restore(); c.drawPath(smooth_path([(-130, 62), (-60, 22), (10, 8), (24, 20), (-40, 48), (-118, 74)], True), P((.42, .22, .10))); circle(c, 0, 26, 45, (.36, .18, .08), 1, 11); circle(c, 0, 26, 10, (.26, .13, .06)); [c.drawLine(0, 26, 42 * math.cos(i * math.pi / 4), 26 + 42 * math.sin(i * math.pi / 4), P((.36, .18, .08), 1, 6)) for i in range(8)]
    for i in range(26): u = clamp((t - a) * 1.5 + .12) ** .6; an = (h1(i, 1) - .5) * 1.1 - .21; X, Y = x + 390 + 430 * u * h1(i, 2) * math.cos(an), y - 115 + 430 * u * h1(i, 2) * math.sin(an) - 60 * u; r_ = (30 + 90 * h1(i, 3)) * (.5 + u); c.drawCircle(X, Y, r_, P(shader=rgrad((X - r_ * .3, Y - r_ * .4), r_ * 1.4, [(WHITE, .85), ((.80, .74, .72), .85)])))
    if k > 0: q = 1 + .5 * (1 - outq(k)); [c.drawLine(W / 2 - s_ * 330 * q, 520, W / 2 + s_ * 330 * q * (2 * outq(seg(k, .0 + .3 * i, .6 + .3 * i)) - 1), 520 + 640 * outq(seg(k, .3 * i, .6 + .3 * i)), P(col, 1, wd)) for i, s_ in enumerate((1, -1)) for col, wd in ((WHITE, 66), (RED, 44)) if k > .3 * i]
def erupt(c, t, x, sea, h, wd, ph, k=1.0, big_=False):
    puffs(c, x, sea - h * .93, ph, t, 1.25 if big_ else 1.0, 190, k=k, cap=.55 if big_ else .40); bolt(c, x - ph * .10, sea - h - ph * .62, ph * .42, t, 1); bolt(c, x + ph * .12, sea - h - ph * .72, ph * .40, t, 2); bombs(c, x, sea - h, h * 1.3, t); cone(c, x, sea, h, wd, t)
@shot(VO, TH, .16)
def volcano(c, t):
    a = VO; quake(c, t, a, 26, 1.6); sea = 1180; c.drawPaint(P(shader=lgrad((0, 0), (0, sea), [(.10, .07, .16), (.42, .16, .24), (.96, .46, .20)]))); glow(c, W / 2, 760, 900, (1, .42, .14), .6); k = clamp(.35 + (t - a) * 1.1); erupt(c, t, W / 2, sea + 10, 430, 560, 900, k); rr = (t - a) * 1500; circle(c, W / 2, sea - 420, rr, WHITE, .8 * max(0, 1 - (t - a) * .9), 16)
    water(c, sea, t, (.62, .24, .20), (.06, .04, .10), 1, .6, crest=.4); glow(c, W / 2, sea + 60, 520, (1, .5, .2), .35); big(c, "VOLCANO", W / 2, 330, 170, seg(t, w("b1", "volcano") - .05, w("b1", "volcano") + .2), WHITE, 600, .02)
@shot(TH, B2)
def far(c, t):
    a, b = TH, B2; night(c); space(c, t); mi = w("b1", "miles"); k = smoother(seg(t, a + .05, mi + .35)); G = (W / 2, 830, lerp(560, 640, S(t, a, b)), 84, -10); globe(c, *G); kx, ky, _ = place(*KRA, *G); rx, ry, _ = place(*ROD, *G); lo, la = gc(KRA, ROD); X, Y, _ = place_many(lo, la, G); n = max(2, int(60 * k))
    c.drawPath(poly(list(zip(X[:n], Y[:n]))), P(SUN, 1, 9)); [ringon(c, *KRA, .02 + .70 * u, G, WHITE, .75 * (1 - u), 5) for u in ((t * .7 + j / 3) % 1 for j in range(3))]; glow(c, kx, ky, 130, (1, .5, .2), .9); pinme(c, kx, ky, 1, "VOLCANO", RED, seg(t, a, a + .25)); pinme(c, rx, ry, 1, "YOU", EMBER, seg(t, mi - .25, mi), dy=66); big(c, f"{int(3000 * k):,} MILES", W / 2, 292, 134, 1, SUN, 600, 0)
def place_many(lo, la, G): x, y, z = geo.ortho(lo, la, G[3], G[4]); return G[0] + x * G[2], G[1] - y * G[2], z

B3 = s("b3") - .06
@shot(B2, B3)
def boston(c, t):
    a, b = B2, B3; night(c); space(c, t); bo, he, ir = w("b2", "Boston"), w("b2", "something"), w("b2", "Ireland"); G = (W / 2, 850, lerp(900, 960, S(t, a, b)), -39, 44); globe(c, *G); bx, by, _ = place(*BOS, *G); dx, dy, _ = place(*DUB, *G)
    for j in range(5): u = ((t - he) * .62 - j * .20); ringon(c, *DUB, .02 + .72 * u, G, SUN, .9 * (1 - u) ** .8, 7) if 0 < u < 1 else None
    if t > he: q = outc(seg(t, he, he + .4)); glow(c, dx, dy, 330 * q, (1, .5, .2), .9); puffs(c, dx, dy + 6, 250 * q, t, 1.1, 60, speed=.5, cap=.35)
    hero(c, bx, by + 14, 215, "ears" if t > he + .55 else "front", .1, gaze=.1); pinme(c, dx, dy, 1, None, RED, seg(t, he - .2, he)); big(c, "BOSTON", bx + 20, by + 82, 62, seg(t, bo - .05, bo + .2), WHITE); big(c, "IRELAND", dx - 60, dy + 82, 62, seg(t, ir - .05, ir + .2), SUN)

C1 = s("c1") - .06
@shot(B3, C1)
def fourhours(c, t):
    a, b = B3, C1; fo = w("b3", "four"); ho = w("b3", "hours"); k = smoother(seg(t, a + .15, ho + .30)); c.drawPaint(P(shader=lgrad((0, 0), (0, H), [(.09, .20, .42), (.03, .07, .17)]))); cx, cy, r = W / 2, 660, 300
    c.drawCircle(cx, cy + 14, r + 20, P((0, 0, 0), .4, blur=24)); circle(c, cx, cy, r + 18, (.80, .58, .26)); circle(c, cx, cy, r, (.97, .94, .87)); sw = 120 * k; c.drawArc(skia.Rect.MakeLTRB(cx - r + 26, cy - r + 26, cx + r - 26, cy + r - 26), -90 - 60, sw, True, P(EMBER, .45))
    for i in range(60): an = i * math.pi / 30; q = 34 if i % 5 == 0 else 14; c.drawLine(cx + (r - 20) * math.sin(an), cy - (r - 20) * math.cos(an), cx + (r - 20 - q) * math.sin(an), cy - (r - 20 - q) * math.cos(an), P((.14, .12, .12), 1, 9 if i % 5 == 0 else 4))
    hh = (10 + 4 * k) / 12 * 2 * math.pi; mm = 4 * k * 2 * math.pi; c.drawLine(cx, cy, cx + 150 * math.sin(hh), cy - 150 * math.cos(hh), P((.12, .10, .11), 1, 20)); c.drawLine(cx, cy, cx + 230 * math.sin(mm), cy - 230 * math.cos(mm), P((.12, .10, .11), 1, 11)); circle(c, cx, cy, 17, EMBER)
    y = 1190; x0, x1 = 150, 930; c.drawLine(x0, y, x1, y, P(WHITE, .25, 6)); x = lerp(x0 + 60, x1 - 40, k); c.drawLine(x0, y, x, y, P(SUN, 1, 8)); [c.drawArc(skia.Rect.MakeLTRB(x - q - 20, y - q, x + q - 20, y + q), -52, 104, False, P(SUN, .95 - .22 * j, 8)) for j, q in enumerate((90, 66, 42, 20))]; cone(c, x0, y + 8, 90, 105, t); puffs(c, x0, y - 74, 150, t, 1, 40, speed=.5); hero(c, x1, y + 10, 175, "front" if k < .97 else "ears", -1.9)
    big(c, f"{int(4 * k + .02)} HOURS", W / 2, 292, 150, 1, SUN, 600, 0)

C2 = s("c2") - .06
@shot(C1, C2, .14)
def krakatoa(c, t):
    a, b = C1, C2; nm = w("c1", "Krakatoa"); lo = w("c1", "loudest"); quake(c, t, nm, 18, 1.2); quake(c, t, lo, 26, 1.5); sea = 1230; c.drawPaint(P(shader=lgrad((0, 0), (0, sea), [(.03, .05, .13), (.16, .16, .32), (.70, .34, .30), (1.0, .62, .32)], [0, .45, .85, 1]))); space(c, t, .5); z = lerp(1.0, 1.10, S(t, a, b))
    with xf(c, W / 2, sea, z, 0, px=W / 2, py=sea):
        glow(c, W / 2, sea - 130, 640, (1, .45, .15), .8); erupt(c, t, W / 2, sea + 8, 190, 330, 900, 1, True)
        for t0 in (nm, lo, lo + .9):
            d = t - t0
            if 0 < d < 1.6: q = 1250 * d ** .8; c.drawArc(skia.Rect.MakeLTRB(W / 2 - q, sea - q, W / 2 + q, sea + q), 180, 180, False, P(WHITE, .8 * (1 - d / 1.6), 20, blur=3))
    water(c, sea, t, (.60, .28, .24), (.05, .04, .11), 1, .5, crest=.4); big(c, "KRAKATOA", W / 2, 300, 170, seg(t, nm - .05, nm + .2), WHITE, 600, .02); big(c, "LOUDEST SOUND EVER RECORDED", W / 2, 372, 52, seg(t, lo - .05, lo + .2), SUN, 600, .03)

C3 = s("c3") - .06; CW = s("c2w") - .06
@shot(C2, CW)
def sailors(c, t):
    a, b = C2, CW; hit_ = w("c2", "sailors") - .15; sea = 1150; quake(c, t, hit_, 24, 1.6); c.drawPaint(P(shader=lgrad((0, 0), (0, sea), [(.12, .10, .20), (.44, .22, .28), (.98, .58, .30)]))); puffs(c, 880, sea - 40, 560, t, 1.0, 110, k=1); cone(c, 880, sea + 6, 74, 130, t); d = t - hit_; z = 1.0 + .06 * S(t, a, b)
    q = (t - a) / max(.1, hit_ - a) * 560 if d < 0 else 560 + 1100 * d; circle(c, 880, sea - 40, q, WHITE, .85 * (1 if d < 0 else max(0, 1 - d * .9)), 16)
    ro = 2.5 * math.sin(t * 1.4) - (11 * math.exp(-d * 1.3) * math.cos(d * 4) if d > 0 else 0); ship(c, 410, sea + 60, 640, t, ro, (.15, .10, .11), (.93, .87, .78), torn=S(d, 0, .4))
    with xf(c, 410, sea + 60, 1, ro): [person(c, x, -62 + dy, 118, (.05, .06, .09), pose="ears" if d > .05 + .06 * i else "front", turn=-1.0 - .4 * i % 1, top=q_, skin=SKINC, seed=i, form=.6, who="you") for i, (x, dy, q_) in enumerate(((-290, -20, (.18, .34, .60)), (-120, 2, (.86, .84, .78)), (110, 2, (.18, .34, .60)), (270, -14, (.74, .22, .18))))]
    water(c, sea + 62, t, (.46, .22, .28), (.05, .05, .14), .95, 1.0, crest=.5); big(c, "40 MILES AWAY", W / 2, 300, 114, seg(t, w("c2", "miles") - .15, w("c2", "miles") + .1), SUN, 600, 0)

LOG = ("My last thoughts are", "with my dear wife.", "", "I am convinced that", "the Day of Judgement", "has come.")                     # his own words, from the ship's log
@shot(CW, C3)
def logbook(c, t):
    """The captain writes in his log by lamplight"""
    a, b = CW, C3; c.drawPaint(P(shader=rgrad((300, 520), 1500, [(.30, .15, .07), (.10, .05, .035), (.02, .012, .012)], [0, .55, 1]))); [c.drawLine(-60, y, W + 60, y + 26, P((0, 0, 0), .35, 6)) for y in range(140, 1900, 210)]; fl = .88 + .12 * math.sin(t * 9) * math.sin(t * 5.3); ro = 1.6 * math.sin(t * .9)
    with xf(c, W / 2, 830, 1.0, -3 + ro * .4, px=W / 2, py=830):
        c.drawRoundRect(skia.Rect.MakeLTRB(118, 462, 988, 1262), 14, 14, P((0, 0, 0), .6, blur=30)); c.drawRoundRect(skia.Rect.MakeLTRB(104, 452, 976, 1240), 16, 16, P((.28, .13, .08))); c.drawRoundRect(skia.Rect.MakeLTRB(124, 466, 956, 1226), 8, 8, P(shader=rgrad((330, 560), 1000, [(.98, .92, .76), (.90, .79, .58), (.66, .50, .32)], [0, .6, 1]))); [c.drawLine(150, 606 + 98 * i, 930, 606 + 98 * i, P((.45, .32, .22), .35, 2)) for i in range(6)]; c.drawLine(196, 470, 196, 1222, P((.72, .24, .18), .45, 3))
        n = sum(map(len, LOG)); k = n * seg(t, a + .15, w("c2w", "Judgment") + .1); pen = (222, 590)
        for i, ln in enumerate(LOG):
            m = int(clamp(k, 0, len(ln))); k -= len(ln)
            if m > 0: c.save(); c.translate(222, 592 + 98 * i); c.skew(-.20, 0); text(c, ln[:m], 0, 0, 70, 500, (.13, .10, .20), 1, "l", .01); c.restore(); pen = (222 + layout(ln[:m], 70, 500, .01, "jost")[2] + 8, 588 + 98 * i)
        x, y = pen; x += 5 * math.sin(t * 23); y += 7 * math.sin(t * 17) - 4; c.drawPath(poly([(x + 14, y + 26), (x + 200, y - 170), (x + 214, y - 160)], True), P((0, 0, 0), .35, blur=9)); c.drawPath(poly([(x, y), (x + 14, y - 34), (x + 28, y - 24)], True), P((.75, .62, .34))); c.drawPath(smooth_path([(x + 14, y - 28), (x + 90, y - 150), (x + 200, y - 290), (x + 252, y - 330), (x + 236, y - 240), (x + 140, y - 110)], True), P(shader=lgrad((x, y), (x + 230, y - 300), [(.90, .88, .82), (1, .99, .95)]))); c.drawLine(x + 18, y - 32, x + 238, y - 318, P((.55, .48, .38), 1, 4))
    glow(c, 60, 380, 560, (1, .62, .24), .20 * fl); big(c, "FROM HIS LOGBOOK", W / 2, 330, 88, min(1, seg(t, a, a + .25)), SUN, 600, .02)

D1 = s("d1") - .06
def engine_(c, x, y, r, t):
    circle(c, x, y, r + 34, (.80, .83, .88)); c.drawCircle(x, y, r + 34, P(shader=lgrad((x - r, y - r), (x + r, y + r), [(.96, .97, .99), (.62, .66, .73), (.36, .39, .46)]))); circle(c, x, y, r + 4, (.10, .11, .14)); n = 22
    for i in range(n): an = i * 2 * math.pi / n + t * 7; c.drawPath(smooth_path([(x + r * .24 * math.cos(an), y + r * .24 * math.sin(an)), (x + r * .65 * math.cos(an + .10), y + r * .65 * math.sin(an + .10)), (x + r * .98 * math.cos(an + .30), y + r * .98 * math.sin(an + .30))]), P((.50, .54, .62), .85, r * .085))
    c.drawCircle(x, y, r, P(shader=rgrad((x, y), r, [((0, 0, 0), 0), ((0, 0, 0), .55)]))); circle(c, x, y, r * .25, (.22, .24, .29)); c.drawArc(skia.Rect.MakeLTRB(x - r * .15, y - r * .15, x + r * .15, y + r * .15), math.degrees(t * 7) % 360, 250, False, P(WHITE, .9, r * .035))
@shot(C3, D1)
def meter(c, t):
    a, b = C3, D1; je = w("c3", "jet"); lo = w("c3", "louder"); c.drawPaint(P(shader=lgrad((0, 0), (0, H), [(.10, .12, .24), (.03, .04, .10)]))); y0 = 1200; f = 4.7; k1 = outc(seg(t, je - .5, je + .1)); k0 = smoother(seg(t, w("c3", "hundred") - .1, lo + .2)); sh = 5 * math.sin(t * 70) * (t > je - .4)
    for i, (x, v, k, col) in enumerate(((270, 172, k0, SUN), (800, 150, k1, (.62, .72, .86)))):
        hh = (v - 60) * f * k; jit = (4 * math.sin(t * 40 + i)) * (k > .95); c.drawRoundRect(skia.Rect.MakeLTRB(x - 95, y0 - (190 - 60) * f, x + 95, y0), 18, 18, P(WHITE, .07)); n = 26
        for j in range(n):
            y = y0 - (j + .5) / n * 130 * f
            if y > y0 - hh - jit: c.drawRoundRect(skia.Rect.MakeLTRB(x - 82, y - 9, x + 82, y + 9), 6, 6, P(mix(col, RED, clamp((j - 15) / 7))))
        if k > .02: big(c, f"{int(v * k)}", x, y0 - hh - 30, 104, 1, WHITE, 600, 0); text(c, "decibels", x, y0 - hh + 2 if False else y0 + 44, 34, 500, WHITE, .75)
    u = outq(seg(t, je - .5, je - .1))
    if u > 0: engine_(c, 800 + sh + 500 * (1 - u), 330, 128, t); hero(c, 612 + sh, 470, 250, "ears", -1.7) if u > .5 else None
    cone(c, 270, 440, 120, 170, t); puffs(c, 270, 330, 200, t, 1, 70, speed=.4, cap=.4); big(c, "100 MILES AWAY", 275, 520, 50, seg(t, w("c3", "miles") - .2, w("c3", "miles")), SUN, 600, 0); big(c, "RIGHT NEXT TO IT", 805, 546, 50, seg(t, je - .1, je + .2), WHITE, 600, 0)

E1 = s("e1") - .06
@shot(D1, E1)
def around(c, t):
    """The pressure wave, going round and round"""
    a, b = D1, E1; night(c); space(c, t); st = w("d1", "shockwave") - .2; en = w("d1", "times") + .25; laps = 3.4 * smooth(seg(t, st, en)) ** .92; G = (W / 2, 820, lerp(430, 470, S(t, a, b)), KRA[0] - 30 + 26 * (t - a), -6 + 10 * math.sin((t - a) * .5)); globe(c, *G)
    x, y, z = place(*KRA, *G)
    if z > 0: glow(c, x, y, 150, (1, .5, .2), .9); circle(c, x, y, 12, RED)
    for j in range(7):
        q = laps * 2 * math.pi - j * .085
        if q > 0: m = q % (2 * math.pi); m = m if m < math.pi else 2 * math.pi - m; ringon(c, *KRA, clamp(m, .01, 3.13), G, SUN if j == 0 else WHITE, (1 - j / 7) * .95, 10 if j == 0 else 5)
    k = int(min(3, laps)); big(c, "AROUND THE EARTH", W / 2, 236, 66, seg(t, w("d1", "around") - .1, w("d1", "around") + .2), WHITE, 600, .06)
    for i in range(1, 4):
        if laps >= i: big(c, f"{i}x" if i < 3 else "3x+", 270 * i, 360, 116, seg(laps, i, i + .25), SUN if i == k else WHITE, 600, 0)

E2 = s("e2") - .06; MO = w("e1", "More") - .06
_LT = np.random.default_rng(6).random((364, 4)); _LT = _LT[np.argsort(_LT[:, 1])]
@shot(E1, E2, .02)
def lost(c, t):
    """A quiet coast; then one light on the water for every hundred people"""
    a, b = E1, E2; gi = w("e1", "giant") - .2
    if t < MO:
        hor = 1010; c.drawPaint(P(shader=lgrad((0, 0), (0, hor), [(.03, .05, .10), (.09, .14, .22), (.24, .28, .34)]))); k = smoother(seg(t, gi, MO + .5)); hh = 520 * k; pts = [(x, hor - hh * (.80 + .20 * math.sin(x * .004 + 1.0) + .05 * math.sin(x * .02 + t * 3))) for x in range(-90, W + 120, 30)]; p = smooth_path(pts); q = skia.Path(p); q.lineTo(W + 100, 1400); q.lineTo(-100, 1400); q.close(); c.drawPath(q, P(shader=lgrad((0, hor - hh), (0, hor + 60), [(.17, .34, .42), (.03, .09, .14)])))
        if k > .02: c.drawPath(p, P((.85, .93, .96), .9 * min(1, k * 3), 5 + 9 * k)); [c.drawPath(smooth_path([(x, hor - hh * .82), (x + 14, hor - hh * .5), (x + 6, hor)]), P((.55, .72, .78), .25 * k, 5)) for x in range(20, W, 74)]
        c.drawPath(smooth_path([(-90, 1120), (200, 1085), (560, 1096), (900, 1075), (W + 90, 1110), (W + 90, 2000), (-90, 2000)], True), P(shader=lgrad((0, 1080), (0, 1500), [(.10, .11, .12), (.03, .035, .05)])))
        for i, (x, y, u) in enumerate(((170, 1105, 1.0), (380, 1094, .8), (640, 1100, 1.05), (860, 1088, .85))): c.drawRect(skia.Rect.MakeXYWH(x - 56 * u, y - 70 * u, 112 * u, 74 * u), P((.045, .05, .06))); c.drawPath(poly([(x - 76 * u, y - 66 * u), (x, y - 130 * u), (x + 76 * u, y - 66 * u)], True), P((.03, .034, .042))); c.drawRect(skia.Rect.MakeXYWH(x - 15 * u, y - 46 * u, 30 * u, 30 * u), P((1, .76, .36))); glow(c, x, y - 32 * u, 120 * u, (1, .66, .28), .45)
        palm(c, 500, 1100, 190, t, .10, 2); palm(c, 980, 1090, 230, t, -.16, 5)
    else:
        c.drawPaint(P(shader=lgrad((0, 0), (0, H), [(.010, .016, .032), (.016, .040, .065), (.008, .018, .032)]))); n = int(364 * smooth(seg(t, MO, w("e1", "people") + .1)))
        order = np.argsort(_LT[:, 3])[:n]; keep = set(order.tolist())
        for i, (u, v, f, _) in enumerate(_LT):
            if i not in keep: continue
            sc = .35 + 1.0 * v; x = 50 + 980 * u + 10 * sc * math.sin(t * .5 + i); y = 480 + 1330 * v ** 1.15 + 5 * sc * math.sin(t * 1.1 + i * 2); fl = .85 + .15 * math.sin(t * 7 + i * 3); glow(c, x, y, 62 * sc, (1, .60, .24), .55 * fl); c.drawOval(skia.Rect.MakeLTRB(x - 13 * sc, y + 9 * sc, x + 13 * sc, y + 13 * sc), P((1, .62, .28), .35)); c.drawRoundRect(skia.Rect.MakeXYWH(x - 7 * sc, y - 9 * sc, 14 * sc, 16 * sc), 3 * sc, 3 * sc, P((1, .82, .48)))
        k = seg(t, w("e1", "thirty-six") - .1, w("e1", "thirty-six") + .35); big(c, "36,000+", W / 2, 330, 190, k, WHITE, 600, 0); big(c, "one light = 100 people", W / 2, 410, 42, seg(t, w("e1", "people") - .2, w("e1", "people") + .1), (.95, .84, .66), 500, .04)

F1 = s("f1") - .06
_KI = [(-.55, 2.2), (.35, 2.0), (1.0, 1.2), (1.15, .2), (.95, -.9), (1.25, -1.8), (.75, -2.6), (-.15, -2.75), (-.85, -2.1), (-1.0, -1.1), (-.85, 0), (-1.05, 1.2)]
@shot(E2, F1)
def gone(c, t):
    """The island from above, before and after"""
    a, b = E2, F1; go = w("e2", "gone") - .12; topsea(c, 34, W / 2, 850, t * .4); c.drawPaint(P(shader=rgrad((W / 2, 850), 1150, [((0, 0, 0), 0), ((0, .02, .05), .55)]))); k = S(t, go, go + .55); cx, cy, q = W / 2, 840, 148; P_ = lambda f=1: smooth_path([(cx + x * q * f, cy - y * q * f) for x, y in _KI], True); cut = skia.Path(); cut.addPath(smooth_path([(cx - 500, cy + 175), (cx - 60, cy + 90), (cx + 70, cy + 130), (cx + 500, cy + 60), (cx + 500, cy + 700), (cx - 500, cy + 700)], True))
    def isle(cl, al):
        c.save(); c.clipPath(cut, cl, True); [c.drawPath(P_(f), P(col, a_ * al)) for f, col, a_ in ((1.10, (.40, .90, .86), .5), (1.0, (.30, .50, .28), 1), (.80, (.24, .43, .24), 1))]; [(c.drawCircle(cx + x * q, cy - y * q, r * q, P(shader=rgrad((cx + x * q - r * 40, cy - y * q - r * 50), r * q, [((.52, .44, .38), al), ((.32, .26, .24), al), ((.24, .43, .24), 0)], [0, .55, 1]))), circle(c, cx + x * q, cy - y * q, r * q * .16, (.12, .08, .08), al), glow(c, cx + x * q, cy - y * q, r * q * .5, (1, .45, .15), .6 * al)) for x, y, r in ((0, -1.75, .95), (.10, -.1, .70), (-.15, 1.2, .62))]; c.restore()
    isle(skia.ClipOp.kIntersect, 1)
    if k < 1: isle(skia.ClipOp.kDifference, 1 - k)
    if k > 0:
        q_ = _E.P(WHITE, .9 * k, 6); q_.setPathEffect(skia.DashPathEffect.Make([20, 16], t * 20)); c.save(); c.clipPath(cut, skia.ClipOp.kDifference, True); c.drawPath(P_(), q_); c.drawPath(P_(.96), P((.01, .06, .14), .55 * k, blur=20)); c.restore(); d = t - go
        [circle(c, cx, cy - 120, 700 * u, WHITE, .7 * (1 - u), 12) for u in (d * .9, d * .9 - .25) if 0 < u < 1]
    big(c, "KRAKATOA, 1883", W / 2, 300, 88, min(seg(t, a, a + .3), 1 - seg(t, go - .05, go)), WHITE, 600, .02); big(c, "OVER 70% GONE", W / 2, 300, 108, seg(t, go, go + .25), SUN, 600, 0)

G1 = s("g1") - .06; SM = w("f1", "something") - .1
@shot(F1, G1)
def child(c, t):
    """Forty-four years later, in the same spot"""
    a, b = F1, G1; sea = 1130; nw = w("f2", "new"); er = w("f2", "erupts"); sk = S(t, a, SM + 1.5); c.drawPaint(P(shader=lgrad((0, 0), (0, sea), [mix((.12, .24, .44), (.18, .50, .78), sk), mix((.92, .62, .46), (.70, .90, .94), sk)]))); clouds(c, t, 500, 120, 4, .5, 2); circle(c, 860, 760, 58, (1, .95, .80)); glow(c, 860, 760, 340, (1, .84, .54), .55)
    k = smoother(seg(t, SM + .1, nw + .5)); h = 330 * k; grow = 1 + .12 * S(t, nw + .5, b); f = max(0, 1 - abs(t - er - .5) / 1.2)
    if t > SM - .1: puffs(c, W / 2, sea - h * grow * .95 + 10, lerp(220, 390, k) + 200 * S(t, er - .15, er + .3), t, 1.0, 100, light=mix((.98, .98, .98), (.70, .62, .60), S(t, er - .2, er + .3)), dark=mix((.62, .70, .74), (.22, .17, .18), S(t, er - .2, er + .3)), fire=.8 * S(t, er - .15, er + .2), speed=.26, cap=.25, k=clamp((t - SM) * 1.2))
    if t > er - .1: bombs(c, W / 2, sea - h * grow, 330, t, 12)
    if k > .01: cone(c, W / 2, sea + 14, h * grow, 420 * (.35 + .65 * k) * grow, t, (.26, .20, .21), S(t, er - .2, er + .1), 3)
    [circle(c, W / 2 + (h1(i, 1) - .5) * 620 * (.4 + .6 * k), sea + 10 - 26 * ((t * 1.6 + h1(i, 2)) % 1), 5 + 13 * h1(i, 3), WHITE, .8 * (1 - (t * 1.6 + h1(i, 2)) % 1)) for i in range(60)] if SM - .4 < t < nw + .8 else None
    quake(c, t, SM, 9, 1.5); water(c, sea, t, (.14, .58, .68), (.02, .24, .38), 1, .7, crest=.6); yr = 1883 + 44 * smoother(seg(t, w("f1", "forty-four") - .1, w("f1", "later") + .2)); ch = w("f2", "Child"); u = 1 - seg(t, ch - .2, ch - .05); big(c, f"{yr:.0f}", W / 2, 340, 200, u if u < 1 else 1, SUN, 600, 0)
    big(c, "CHILD OF", W / 2, 250, 96, seg(t, ch - .05, ch + .2), WHITE, 600, .02); big(c, "KRAKATOA", W / 2, 366, 132, seg(t, ch + .15, ch + .4), SUN, 600, .02)

@shot(G1, T.dur + 1)
def bye(c, t):
    a = G1; hor = 1130; li, fo, he = w("g1", "Like"), w("g1", "follow"), w("g1", "hear"); daysky(c, hor); clouds(c, t, 330, 170, 4, .5); water(c, hor, t, (.14, .62, .70), (.02, .26, .40), 1, .5, crest=.4); islet(c, 470, 1330, 430, t); water(c, 1420, t, (.16, .66, .72), (.02, .24, .38), 1, .8, sd=2); k = S(t, he - .5, he - .1); hero(c, 430, 1290, 560, "front", -1.15, pose2="cup", k2=k, gaze=.02)
    for i, (t0, x) in enumerate(((li, 360), (fo, 720))):
        q = seg(t, t0 - .08, t0 + .24)
        if q <= 0: continue
        z = 1.25 * outq(q) * (1 + .28 * math.sin(math.pi * seg(t, t0 + .02, t0 + .30))) * (1 + .03 * math.sin(t * 5 + i))
        with xf(c, x, 430, z):
            c.drawCircle(0, 8, 98, P((0, 0, 0), .35, blur=14)); circle(c, 0, 0, 96, (RED, SUN)[i])
            if i == 0: p = skia.Path(); p.moveTo(0, 50); p.cubicTo(-86, -8, -46, -66, 0, -24); p.cubicTo(46, -66, 86, -8, 0, 50); c.drawPath(p, P(WHITE))
            else: c.drawLine(-42, 0, 42, 0, P((.12, .10, .06), 1, 18)); c.drawLine(0, -42, 0, 42, P((.12, .10, .06), 1, 18))
        big(c, ("LIKE", "FOLLOW")[i], x, 630, 60, q, WHITE, 600, .02)
    u = seg(t, he - .15, he + .15)
    if u > 0:
        with xf(c, 770, 830, outq(u), 3 * math.sin(t * 3)): c.drawRoundRect(skia.Rect.MakeLTRB(-190, -92, 190, 72), 46, 46, P(WHITE)); c.drawPath(poly([(-120, 50), (-196, 128), (-50, 66)], True), P(WHITE)); text(c, "WHAT?", 0, 22, 92, 600, (.10, .10, .14), 1, "c", .01)
