"""The first year: routine, one small thing, the quiet, and the man who really was the last."""
from kit import *
from kit import _sp

# ============================================================ the routine
@scene(T.s("m1") - .4, T.s("m2") + .1, .9, .8)
def routine(c, t):
    a, b = T.s("m1") - .4, T.s("m2") + .1; p = SKY["day"]; v = 118; x = v * (t - a); cam = 6 + x; al = S(t, a, a + .6)
    street(c, p, cam, sun=(1480, 250, .9, 34), hs=.80); gy = 912; sh = mix(p["near"], p["road"], .3)
    for i in range(26): xx = i * 210 + 140 * h1(i, 3) - cam; [c.drawLine(xx + j * 5, 896, xx + j * 5 + 6 * (h1(i, j) - .5) + 1.5 * math.sin(t * 1.3 + i), 896 - 12 - 16 * h1(i, j, 2), P((.40, .47, .34), .95, 2.2)) for j in range(5)] if -60 < xx < W + 60 else None
    for q, w_ in ((820, 34), (1010, 60)): c.drawOval(skia.Rect.MakeLTRB(q - w_, gy + 6, q + w_ + 20, gy + 18), P(p["near"], .28))
    person(c, 830, gy + 14, 236, mix(p["near"], (0, 0, 0), .30), pose="walk", ph=gait(x, 236)); dog(c, 1030, gy + 16, 84, (.20, .135, .10), pose="walk", ph=dgait(x, 84), wag=.6, look=.05)
    n = 31 + int(13 * seg(t, a, b)); text(c, "day", 120, 150, 30, 400, p["near"], .75 * al, "l"); text(c, str(n), 178, 150, 84, 200, p["near"], al, "l", 0)
    for i in range(n):
        g, k = divmod(i, 5); X = 122 + g * 58; 
        if k < 4: line(c, X + k * 9, 178, X + k * 9, 206, p["near"], .75 * al * (1 if i < n - 1 else S((t * 0 + 13 * seg(t, a, b)) % 1, 0, .4)), 2.6)
        else: line(c, X - 5, 203, X + 33, 181, p["near"], .75 * al, 2.6)
    for w, s_, X in (("water", "Find water", 0), ("food", "Find food", 1), ("Walk", "Walk the dog", 2)): reveal(c, s_, 1790, 130 + X * 52, t, T.w("m1", w) - .35, b - .2, 36, 300, p["near"], .95, "r")

# ============================================================ gasoline
@scene(T.s("m2") - .5, T.s("m3") + .1, .9, .9)
def gasoline(c, t):
    a, b = T.s("m2") - .5, T.s("m3") + .1; go = T.w("m2", "goes") - .2; fail = T.w("m2", "fail") - .5; ov = T.w("m2", "over") - .3; bi = T.w("m2", "bicycle") - 1.5; L = land(); mo = 0 if t < go else 14 * smooth(seg(t, go, ov + .4)); p = lpal("noon", "late", S(t, go, ov)); v0 = 430; tb = fail - .4; k = clamp((t - tb) / 3.2); jerk = (1 + .5 * math.sin(t * 11) * S(k, 0, .1) * (1 - S(k, .7, 1))); d = v0 * (min(t, tb) - a) + (v0 * 3.2 * (k - k * k / 2) if t > tb else 0); gy = 880; cb = smoother(seg(t, ov - .6, bi + 1.2)); cam = d - 760 + 520 * cb
    L.draw(c, p, cam=300 + cam * .34, hor=600, t=t, sun=(480, 250), near=False); n, f = p["near"], p["far"]; road = mix((.36, .37, .36), f, .25); c.drawRect(skia.Rect.MakeLTRB(0, gy - 26, W, H), P(mix(n, f, .30))); c.drawPath(smooth_path([(-20, gy - 22)] + [(i * 120, gy - 26 - 8 * h1(i + int(cam // 120) * 0, 3)) for i in range(17)] + [(W + 30, gy - 20), (W + 30, H), (-20, H)], True), P(mix(n, f, .28))); c.drawRect(skia.Rect.MakeLTRB(0, gy, W, gy + 74), P(road)); [c.drawRect(skia.Rect.MakeXYWH((i * 220 - cam) % 2420 - 240, gy + 35, 110, 5), P((.92, .90, .82), .7)) for i in range(11)]
    for i in range(9): X = (i * 420 - cam * 1.0) % 3780 - 300; c.drawRect(skia.Rect.MakeXYWH(X, gy - 58, 7, 56), P((.90, .88, .82))); c.drawRect(skia.Rect.MakeXYWH(X, gy - 48, 7, 12), P(EMBER))
    X = d - cam; bob = 2 * math.sin(t * 21) * (1 - k) + 5 * math.sin(t * 13) * S(k, 0, .15) * (1 - S(k, .6, 1)); car(c, X + 30, gy + 34 + bob * .4, 84, (.62, .30, .20), roll=d / 28, glass=(.16, .20, .21)); [circle(c, X - 170 - 60 * u, gy + 8 - 40 * u, 10 + 34 * u, (.25, .25, .25), .35 * (1 - u) * S(k, .02, .1) * (1 - S(k, .8, 1)), blur=6) for u in ((t * 1.3 + i / 5) % 1 for i in range(5))]
    if t > bi - 3.5: bx = X + 30 - 760 + 290 * (t - bi + 1.6); cyclist(c, bx, gy + 60, 118, (t * 290 / 118) / .62, mix(n, (0, 0, 0), .3)); dx = bx - 260; dog(c, dx, gy + 64, 74, (.20, .135, .10), pose="walk", ph=dgait(bx * 1.0, 74) * .62, wag=.5)
    jx, jy, jw, jh = 1560, 160, 150, 230; al = S(t, go - .5, go + .1) * (1 - S(t, bi - .4, bi + .3)); u = clamp(mo / 12)
    if al > 0:
        with layer(c, al): r_ = skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(jx, jy, jw, jh), 22, 22); c.save(); c.clipRRect(r_, True); c.drawRect(skia.Rect.MakeXYWH(jx, jy + 54, jw, jh), P(shader=lgrad((0, jy + 54), (0, jy + jh), [mix((1, .80, .34), (.32, .15, .07), u), mix((.95, .66, .20), (.16, .07, .04), u)]))); c.drawRect(skia.Rect.MakeXYWH(jx, jy + jh - 26 * u, jw, 30), P((.08, .04, .03), .9 * u)); c.restore(); c.drawRRect(r_, P(n, .9, 4)); c.drawRect(skia.Rect.MakeXYWH(jx + 34, jy - 24, jw - 68, 22), P(n)); c.drawRect(skia.Rect.MakeXYWH(jx + 16, jy + 20, 7, jh - 44), P((1, 1, 1), .35)); text(c, f"{mo:.0f}", jx - 40, jy + 130, 110, 200, n, 1, "r"); text(c, "months", jx - 42, jy + 170, 24, 400, n, .8, "r")

# ============================================================ solar
@scene(T.s("m3") - .5, T.w("m3", "So") - .1, .8, .8)
def solar(c, t):
    a, b = T.s("m3") - .5, T.w("m3", "So") - .1; L = land(); p = PAL["noon"]; L.draw(c, p, cam=5200, hor=690, t=t, sun=None, near=False); n, f = p["near"], p["far"]; yr = 50 * smooth(seg(t, T.w("m3", "lose") - .6, b - .1)); sx, sy = lerp(300, 1560, (yr / 50 * 5) % 1 if yr < 49.9 else .62), 0; sy = 330 - 190 * math.sin(math.pi * seg(sx, 200, 1660)); glow(c, sx, sy, 520, (1, .94, .74), .45); circle(c, sx, sy, 40, (1, .98, .88))
    c.drawPath(poly([(-60, 1200), (-60, 960), (760, 700), (1580, 960), (1580, 1200)], True), P(mix(n, f, .20))); c.drawPath(poly([(-60, 960), (760, 700), (1580, 960), (1580, 986), (760, 726), (-60, 986)], True), P(mix(n, (0, 0, 0), .2)))
    for i in range(5):
        for j in range(1): 
            x0 = 800 + i * 144; q = lambda x, up: (x, 712 + (x - 800) * .317 - up); c.drawPath(poly([q(x0, 2), q(x0 + 132, 2), q(x0 + 132, 22), q(x0, 22)], True), P(shader=lgrad((x0, 0), (x0 + 132, 0), [(.10, .20, .32), (.30, .50, .66), (.08, .16, .27)]))); c.drawPath(poly([q(x0, 2), q(x0 + 132, 2), q(x0 + 132, 22), q(x0, 22)], True), P((.85, .88, .88), .9, 2)); g = seg((sx - 300) / 1260, 0, 1); 
            if abs(i / 4 - g) < .3: c.drawPath(poly([q(x0, 2), q(x0 + 132, 2), q(x0 + 132, 22), q(x0, 22)], True), P((1, 1, .9), .6 * (1 - abs(i / 4 - g) / .3)))
    k = S(t, T.w("m3", "lose") - .7, T.w("m3", "lose")); text(c, f"{100 * .995 ** yr:.0f}%", 130, 250, 130, 200, n, k, "l", 0); text(c, f"after {yr:.0f} years" if yr >= 1.5 else "new", 136, 300, 30, 400, n, .8 * k, "l"); pts = [(136 + 420 * u, 470 - 110 * .995 ** (50 * u)) for u in np.linspace(0, max(.002, yr / 50), 40)]; line(c, 136, 470, 556, 470, n, .4 * k, 2); c.drawPath(poly(pts), P(n, k, 4)); circle(c, *pts[-1], 8, EMBER, k)

def livingroom(c, t, on=1.0):
    """Lamp, record player, armchair, window on a dark street"""
    c.drawPaint(P(shader=rgrad((1240, 380), 1250, [mix((.03, .035, .045), (.44, .29, .18), on), mix((.026, .030, .040), (.16, .115, .09), on), (.03, .028, .03)], [0, .5, 1]))); gy = 890; c.drawRect(skia.Rect.MakeLTRB(-100, gy, W + 100, H + 100), P(shader=lgrad((0, gy), (0, H), [mix((.03, .033, .04), (.20, .125, .08), on), (.035, .028, .025)]))); wx, wy, ww, wh = 240, 200, 330, 400; c.drawRect(skia.Rect.MakeXYWH(wx, wy, ww, wh), P(shader=lgrad((0, wy), (0, wy + wh), [(.015, .022, .04), (.04, .06, .09)]))); [circle(c, wx + h1(i, 1) * ww, wy + h1(i, 2) * wh * .7, .8 + 1.4 * h1(i, 3), INK, .3 + .6 * h1(i, 4)) for i in range(60)]; [c.drawRect(skia.Rect.MakeXYWH(wx + q, wy + wh - hh, w_, hh), P((.012, .016, .024))) for q, w_, hh in ((0, 80, 120), (76, 70, 170), (150, 90, 90), (236, 94, 140))]; f = mix((.07, .075, .085), (.34, .23, .15), on); c.drawRect(skia.Rect.MakeXYWH(wx, wy, ww, wh), P(f, 1, 13, cap=False)); c.drawLine(wx + ww / 2, wy, wx + ww / 2, wy + wh, P(f, 1, 8)); c.drawLine(wx, wy + 150, wx + ww, wy + 150, P(f, 1, 8)); return gy
def sofa(c, x, y, w):
    m = lgrad((x, 0), (x + w, 0), [(.20, .13, .10), (.50, .30, .19)]); d = lgrad((x, 0), (x + w, 0), [(.15, .10, .08), (.38, .23, .15)]); c.drawRoundRect(skia.Rect.MakeXYWH(x + 14, y - 236, w - 28, 190), 34, 34, P(shader=d)); [c.drawRoundRect(skia.Rect.MakeXYWH(x + 44 + i * (w - 88) / 2, y - 128, (w - 88) / 2 - 4, 58), 14, 14, P(shader=m)) for i in (0, 1)]; c.drawRoundRect(skia.Rect.MakeXYWH(x + 20, y - 78, w - 40, 62), 10, 10, P(shader=d)); [c.drawRoundRect(skia.Rect.MakeXYWH(q, y - 166, 58, 152), 24, 24, P(shader=m)) for q in (x, x + w - 58)]; [c.drawRect(skia.Rect.MakeXYWH(q, y - 18, 12, 18), P((.09, .06, .05))) for q in (x + 30, x + w - 42)]
def lampstand(c, x, gy, on, h=430): c.drawLine(x, gy, x, gy - h, P((.10, .07, .055), 1, 7)); c.drawRect(skia.Rect.MakeXYWH(x - 44, gy - 8, 88, 8), P((.10, .07, .055))); c.drawPath(poly([(x - 74, gy - h + 60), (x - 44, gy - h - 40), (x + 44, gy - h - 40), (x + 74, gy - h + 60)], True), P(mix((.16, .13, .11), (1, .82, .52), on))); glow(c, x, gy - h + 20, 620, GOLD, .50 * on)
@scene(T.w("m3", "So") - .7, T.s("m4") + .1, .8, .9)
def music(c, t):
    a, b = T.w("m3", "So") - .7, T.s("m4") + .1; mu = T.w("m3", "music") - .3; z = lerp(1.0, 1.08, smooth(seg(t, a, b)))
    with xf(c, W / 2, 620, z, 0, px=W / 2, py=620):
        gy = livingroom(c, t); lampstand(c, 1570, gy, 1); x = 1640; c.drawRect(skia.Rect.MakeXYWH(x, gy - 200, 250, 200), P((.13, .075, .05))); c.drawRect(skia.Rect.MakeXYWH(x + 6, gy - 236, 238, 36), P((.22, .13, .08))); c.save(); c.translate(x + 110, gy - 240); c.scale(1, .16); circle(c, 0, 0, 100, (.02, .02, .022)); [arc(c, 0, 0, r_, math.degrees(t * 3.5) % 360, 70, (1, .8, .5), .5, 2) for r_ in (40, 60, 80, 92)]; circle(c, 0, 0, 30, EMBER); c.restore(); c.drawLine(x + 226, gy - 262, x + 160, gy - 246, P((.8, .72, .6), 1, 4)); c.drawLine(x + 226, gy - 236, x + 226, gy - 264, P((.8, .72, .6), 1, 6))
        for i in range(3):
            pts = []
            for j in range(80): u = j / 79; pts.append((x + 100 - 1150 * u, gy - 330 - 90 * math.sin(u * 2.4) - i * 22 + (26 - 6 * i) * math.sin(u * 13 - t * 2.4 + i * .6) * math.sin(math.pi * u) * S(t, mu, mu + 1)))
            c.drawPath(smooth_path(pts), P(shader=lgrad((x + 100, 0), (x - 1050, 0), [(GOLD, 0), (GOLD, .55 * S(t, mu, mu + 1.2)), (EMBER, 0)], [0, .3, 1]), w=2.2))
        lt = (1570, gy - 400, 900, .85); sofa(c, 1010, gy + 18, 520); person(c, 960, gy + 44, 440, (.05, .04, .04), pose="sit", light=lt, face=1); dog(c, 690, gy + 50, 172, (.12, .08, .06), pose="sleep", face=1, light=lt)

# ============================================================ something small
_bp, _bj = body_path(), body_joints()
@scene(T.s("m4") - .4, T.s("m5") + 7.4, .9, .7)
def small(c, t):
    """Something big shrinks to a point, and the point is inside you. One in thirteen."""
    a = T.s("m4") - .4; b = T.s("m5") + 7.4; bg = T.w("m4", "big") - .3; sm = T.w("m4", "small") - .2; th = T.w("m5", "thirteen") - .5; c.drawPaint(P((.024, .027, .033))); k = smoother(seg(t, bg + .3, sm + .3)); R = lerp(620, 9, k); x0, y0 = W / 2, H / 2; ap = S(t, sm + .5, sm + 1.7); split = smoother(seg(t, th - 1.0, th + .5)); h = lerp(860, 400, split); 
    for i in range(13):
        d = i - 6; x = W / 2 + d * 142 * split; al = ap * (1 if d == 0 else S(split, .3, .9)); 
        if al <= .01: continue
        y = lerp(970, 760, split); human(c, x, y, h, INK if d else INK, .05 * al); human(c, x, y, h, INK, (.80 if d == 0 else .38) * al, w=2.0 if d == 0 else 1.6)
    ax, ay = W / 2 - h * .030, lerp(970, 760, split) - h * .555; X, Y = lerp(x0, ax, smooth(k)), lerp(y0, ay, smooth(k)); pr = 1 + .12 * math.sin(t * 5) * S(k, .9, 1)
    if k < 1: circle(c, X, Y, R, mix((.075, .085, .10), EMBER, S(k, .5, 1)), 1); circle(c, X, Y, R, INK, .55 * (1 - k), 2)
    if k > .6: glow(c, X, Y, 110 * lerp(1, .6, split), EMBER, .8 * S(k, .6, 1)); circle(c, X, Y, 9 * lerp(1, .62, split) * pr, EMBER, S(k, .9, 1)); u = (t * .7) % 1; circle(c, X, Y, 10 + 60 * u, EMBER, .7 * (1 - u) * S(k, .95, 1), 1.8)
    label(c, "one in thirteen", W / 2, 900, t, th, 1e9, 22, INK, .9)
def table(c, t, sg=1.0, lamp_=1.0, z=1.0):
    cx, gy = W / 2, 900; c.drawPath(poly([(cx - 70, 190), (cx + 70, 190), (cx + 470, gy + 40), (cx - 470, gy + 40)], True), P(shader=lgrad((0, 190), (0, gy), [((.86, .94, 1), .22 * lamp_), ((.86, .94, 1), .02)]))); c.drawOval(skia.Rect.MakeLTRB(cx - 520, gy - 16, cx + 520, gy + 76), P(shader=rgrad((cx, gy + 30), 520, [((.6, .72, .78), .26 * lamp_), ((.6, .72, .78), 0)]))); c.drawLine(cx, -20, cx, 160, P((.20, .23, .26), 1, 7)); c.drawPath(poly([(cx - 80, 190), (cx - 40, 150), (cx + 40, 150), (cx + 80, 190)], True), P((.24, .27, .31))); c.drawOval(skia.Rect.MakeLTRB(cx - 74, 180, cx + 74, 200), P(mix((.2, .22, .25), (.97, 1, 1), lamp_))); glow(c, cx, 192, 240, (.8, .92, 1), .5 * lamp_)
    ty = 690; c.drawRoundRect(skia.Rect.MakeXYWH(cx - 330, ty, 660, 26), 8, 8, P((.36, .42, .46))); c.drawRect(skia.Rect.MakeXYWH(cx - 34, ty + 26, 68, gy - ty - 14), P((.18, .21, .24))); c.drawRect(skia.Rect.MakeXYWH(cx - 130, gy + 6, 260, 14), P((.22, .25, .28)))
    c.save(); c.translate(cx + 262, ty - 40); c.rotate(-90); bpth = body_path(); c.restore()
    col = (.085, .10, .115); q = smooth_path([(cx - 300, ty), (cx - 296, ty - 40), (cx - 262, ty - 62), (cx - 232, ty - 56), (cx - 212, ty - 36), (cx - 188, ty - 46), (cx - 120, ty - 84), (cx - 20, ty - 78), (cx + 60, ty - 66), (cx + 160, ty - 58), (cx + 262, ty - 44), (cx + 282, ty - 78), (cx + 306, ty - 74), (cx + 304, ty)], True); c.drawPath(q, P(shader=lgrad((0, ty - 90), (0, ty), [(.46, .56, .60), (.16, .21, .24)]))); c.drawPath(smooth_path([(cx - 300, ty - 4), (cx - 300, ty - 44), (cx - 270, ty - 64), (cx - 236, ty - 58), (cx - 216, ty - 30), (cx - 222, ty - 4)], True), P((.30, .235, .20))); glow(c, cx - 30, ty - 74, 70, EMBER, .7); circle(c, cx - 30, ty - 76, 5, EMBER)
@scene(T.s("m5") + 6.9, T.s("m7") + .1, .7, .9)
def surgery(c, t):
    a, b = T.s("m5") + 6.9, T.s("m7") + .1; two = T.w("m6", "two") - .3; hr = T.w("m5", "hour") - .5; c.drawPaint(P((.022, .026, .032))); gone = S(t, two + .9, two + 1.9); z = lerp(1.0, 1.10, smooth(seg(t, a, b)))
    with xf(c, W / 2, 640, z, 0, px=W / 2, py=640):
        table(c, t); al = 1 - gone; m = .02 * math.sin(t * 2.3)
        if al > .01: person(c, W / 2 + 120, 912, 460, (.10, .15, .17), al, pose="stand", pose2="hands", k2=1, face=-1, h1_=(.25, .10 + m), h2_=(.23, .11 - m), top=(.20, .33, .36), hem=1.0, light=(W / 2, 260, 900, .20), rim=((.8, .92, 1), .5), gaze=-.22)
        if gone > .01: ghost(c, W / 2 + 120, 912, 460, .8 * gone * (1 - .75 * S(t, two + 2.2, b)), who="you", pose="stand", face=-1)
    k = S(t, hr - .8, hr - .2) * (1 - S(t, two - .6, two)); x, y = 330, 420
    if k > 0:
        q = seg(t, hr - .4, hr + 1.2)
        for i in range(60): e = math.radians(-90 + i * 6); on = i / 60 < q; r1 = 118 + (20 if i % 5 == 0 else 12); c.drawLine(x + 118 * math.cos(e), y + 118 * math.sin(e), x + r1 * math.cos(e), y + r1 * math.sin(e), P(mix(INK, EMBER, on), (.3 + .7 * on) * k, 2.4))
        text(c, "1 hour", x, y + 12, 36, 300, INK, k)

# ============================================================ a tooth, a nail, a staircase
_TOOTH = "M-46,-60 C-74,-52 -72,-6 -58,18 C-48,40 -50,86 -32,88 C-16,88 -18,34 0,34 C18,34 16,88 32,88 C50,86 48,40 58,18 C72,-6 74,-52 46,-60 C24,-66 14,-52 0,-52 C-14,-52 -24,-66 -46,-60 Z"
@scene(T.s("m7") - .4, T.s("s1") - .2, .8, .9)
def list_(c, t):
    a, b = T.s("m7") - .4, T.s("s1") - .2; bd = T.w("m7", "Almost") + .3; c.drawPaint(P((.024, .027, .034))); out = S(t, bd, bd + .8); ks = [T.w("m7", w) - .25 for w in ("tooth", "nail", "staircase")]
    if out < 1:
        with layer(c, 1 - out):
            for (x, q) in zip((480, 960, 1440), ks):
                k = seg(t, q, q + 1.1); u = (t * .6) % 1
                if k <= 0: continue
                if x == 480: 
                    with xf(c, x, 520, 1.5): draw_on(c, _sp(_TOOTH), k, INK, 1, 2.2); circle(c, 20, -10, 13 * outc(k), EMBER, .95); circle(c, 20, -10, 13 + 40 * u, EMBER, .6 * (1 - u) * k, 1.6)
                elif x == 960:
                    with xf(c, x, 500, 1.5): draw_on(c, poly([(-120, 90), (120, 90), (120, 112), (-120, 112)], True), k, INK, 1, 2.2); draw_on(c, poly([(-9, 90), (0, -86), (9, 90)]), S(k, .2, 1), EMBER, 1, 3); circle(c, 0, -86, 14 + 40 * u, EMBER, .6 * (1 - u) * k, 1.6)
                else:
                    with xf(c, x, 520, 1.5): draw_on(c, poly([(-110, -80), (-50, -80), (-50, -30), (10, -30), (10, 20), (70, 20), (70, 70), (130, 70)]), k, INK, 1, 2.6); [circle(c, -80 + 60 * i + 22, -84 + 50 * i, 9 * S(k, .5, 1), COLD, .9) for i in range(4)]; [circle(c, -36 + 60 * i, -30 + 50 * i + 40 * ((t * .9 + i * .3) % 1), 3, COLD, k * (1 - (t * .9 + i * .3) % 1)) for i in range(3)]
            for x, s_, q in zip((480, 960, 1440), ("a bad tooth", "a rusty nail", "a wet staircase"), ks): label(c, s_, x, 770, t, q + .2, 1e9, 20, INK, .85)
    if out > 0:
        with layer(c, out):
            off = T.w("m7", "somebody") - .4; bw, bh, nx, ny = 620, 830, 6, 9; x0, y0 = W / 2 - bw / 2, 150; z = lerp(1.0, 1.05, seg(t, bd, b))
            with xf(c, W / 2, H / 2, z, 0, px=W / 2, py=H / 2):
                c.drawRect(skia.Rect.MakeXYWH(x0, y0, bw, bh + 200), P((.060, .066, .080))); c.drawRect(skia.Rect.MakeXYWH(x0 - 10, y0 - 14, bw + 20, 18), P((.085, .092, .11)))
                for i in range(nx):
                    for j in range(ny):
                        you = (i, j) == (2, 5); q = off + 1.2 + 2.0 * h1(i, j, 2); on = 1 if you else (1 - S(t, q, q + .12)); X, Y = x0 + 44 + i * 94, y0 + 40 + j * 88; col = mix((.040, .046, .058), GOLD if not you else mix(GOLD, EMBER, .5), on * (.55 + .45 * h1(i, j) if not you else 1)); c.drawRect(skia.Rect.MakeXYWH(X, Y, 62, 56), P(col)); 
                        if on > .3 and h1(i, j, 7) < .6 or you: c.save(); c.clipRect(skia.Rect.MakeXYWH(X, Y, 62, 56)); person(c, X + 18 + 26 * h1(i, j, 5), Y + 104, 92, mix((.05, .04, .04), col, 1 - on), 1, who="you" if you else ("mman", "mwoman")[int(h1(i, j, 6) * 2)], top=None if not you else (.30, .09, .03), form=0, face=1 if h1(i, j, 8) < .5 else -1); c.restore()
                        if you: glow(c, X + 31, Y + 28, 150, EMBER, .5 * S(t, off + 1.5, off + 3.5))

# ============================================================ the quiet
@scene(T.s("s1") - .5, T.s("s2") + .1, .9, .9)
def quiet(c, t):
    a, b = T.s("s1") - .5, T.s("s2") + .1; c.drawPaint(P((.016, .018, .022))); trace(c, t, 800, 60, flat(.0), 0, W, 200, INK, .55, 1.6); z = lerp(1, 1.05, seg(t, a, b)); st = 760
    with xf(c, W / 2, 800, z, 0, px=W / 2, py=800): person(c, 930, 800, 330, (.055, .06, .07), pose="sit", rim=((.6, .7, .85), .35), top=mix(EMBER, (0, 0, 0), .20)); dog(c, 1180, 800, 128, (.055, .05, .05), pose="lie", face=-1)

# ============================================================ Selkirk
def sea(c, y0, y1, t, top, bot, amp=5, n=7, col=(1, 1, 1), a=.12):
    c.drawRect(skia.Rect.MakeLTRB(-200, y0, W + 200, y1), P(shader=lgrad((0, y0), (0, y1), [top, bot])))
    for i in range(60): u = h1(i, 1) ** 1.6; y = y0 + 6 + (y1 - y0) * u; w = 30 + 190 * u; x = (h1(i, 2) * 2400 + t * (6 + 22 * u)) % 2400 - 240; c.drawLine(x, y, x + w * (.6 + .4 * math.sin(t * .9 + i)), y, P(col, a * (.5 + .5 * math.sin(t * 1.1 + i * 2)), 1.2 + 2.2 * u))
def ship(c, x, y, s, col, a=1.0, t=0.0):
    with xf(c, x, y + 2 * math.sin(t * .8) * s, s, 1.2 * math.sin(t * .6)), layer(c, a):
        c.drawPath(svg_path("M-74,0 L-86,-20 L-60,-18 L58,-18 L92,-26 L70,0 Q0,12 -74,0 Z"), P(col)); [c.drawLine(q, -16, q, -h_, P(col, 1, 2.6)) for q, h_ in ((-42, 122), (6, 140), (48, 112))]; c.drawLine(84, -24, 122, -44, P(col, 1, 2.4))
        for q, h_, w_ in ((-42, 122, 26), (6, 140, 32), (48, 112, 24)):
            for k_, (y0, y1) in enumerate(((.96, .72), (.68, .30))): w1 = w_ * (.66 if k_ == 0 else 1); c.drawPath(svg_path(f"M{q-w1},{-h_*y0} L{q+w1},{-h_*y0} Q{q+w1+7},{-h_*(y0+y1)/2} {q+w1*1.12},{-h_*y1} L{q-w1*1.12},{-h_*y1} Q{q-w1+5},{-h_*(y0+y1)/2} {q-w1},{-h_*y0} Z"), P(mix(col, INK, .45), .95))
@scene(T.s("s2") - .5, T.w("s2", "hardly") - 1.1, 1.0, .7)
def selkirk(c, t):
    a, b = T.s("s2") - .5, T.w("s2", "hardly") - 1.1; lf = T.w("s2", "left") - .3; al4 = T.w("s2", "four") - .7; fd = T.w("s2", "ship") - .5; yr = 4.4 * smooth(seg(t, al4, fd)); L = land(); p = lpal("late", "dawn", .3); hor = 600; z = lerp(1.0, 1.07, seg(t, a, b)); n, f = p["near"], p["far"]
    with xf(c, W / 2, 640, z, 0, px=W / 2, py=640):
        c.drawRect(skia.Rect.MakeLTRB(-200, -200, W + 200, hor + 4), P(shader=lgrad((0, 0), (0, hor), [p["top"], p["mid"], p["low"]], [0, .55, 1]))); glow(c, 520, hor - 60, 800, (1, .80, .5), .15); circle(c, 520, hor - 60, 44, (1, .95, .82)); sea(c, hor, H + 200, t, mix(p["mid"], f, .4), mix(n, f, .45)); sx = lerp(900, 330, smooth(seg(t, lf - .8, al4 + .5))); ss = lerp(.95, .20, smooth(seg(t, lf - .8, al4 + .5))); ship(c, sx, hor + 26 * ss, ss, mix(n, f, lerp(.25, .75, seg(t, lf - .8, al4))), 1 - S(t, al4 - .3, al4 + .6), t); k2 = S(t, fd - .4, fd + .8); ship(c, lerp(160, 470, smooth(seg(t, fd - .4, b + .6))), hor + 24, lerp(.35, .72, smooth(seg(t, fd - .4, b + .6))), mix(n, f, .35), k2, t)
        q = [(1100, hor + 60), (1240, 470), (1330, 420), (1420, 250), (1500, 200), (1560, 270), (1660, 150), (1760, 230), (1880, 90), (2000, 160), (2200, 180), (2200, 1300), (1100, 1300)]; c.drawPath(smooth_path(q, True), P(shader=lgrad((0, 120), (0, 760), [mix(n, f, .55), mix(n, f, .28)]))); c.drawPath(smooth_path([(560, 1300), (700, 880), (980, 760), (1240, 700), (1560, 600), (2200, 520), (2200, 1300)], True), P(mix(n, f, .10))); [tree_(c, 1330 + i * 92 + 30 * h1(i), 690 - i * 34, 90 + 50 * h1(i, 2), mix(n, f, .04), t + i) for i in range(7)]
        person(c, 1010, 772, 150, mix(n, (0, 0, 0), .3), who="man", face=-1, pose="stand", cloak=True, top=mix((.50, .38, .26), n, .35), hem=.7)
    k = S(t, al4 - .2, al4 + .4); text(c, "1704", 120, 170, 90, 200, n, S(t, a + .5, a + 1.1), "l", 0); yy, mm = int(yr), int((yr % 1) * 12); text(c, f"{yy} years, {mm} months", 124, 222, 30, 400, n, .85 * k, "l")
def tree_(c, x, y, h, col, t): c.drawLine(x, y + 10, x + 4 * math.sin(t), y - h * .6, P(col, 1, 5)); [circle(c, x + (h1(x, i) - .5) * h * .8 + 3 * math.sin(t + i), y - h * (.55 + .4 * h1(i, x)), h * (.20 + .12 * h1(x, i, 2)), col) for i in range(7)]
_Q = ["“… we could scarce understand him,", "for he seem’d to speak his words by halves.”"]
@scene(T.w("s2", "hardly") - 1.6, T.s("s3") + .1, .8, .8)
def halves(c, t):
    a, b = T.w("s2", "hardly") - 1.6, T.s("s3") + .1; cut = T.w("s2", "halves") - 2.0; backdrop(c, .8); size = 60
    for j, s in enumerate(_Q):
        xs, wd = layout(s, size, 300, .02)[:2] if False else (None, None); x = W / 2 - tw(s, size, 300, .02) / 2; pos = 0
        for wi, w in enumerate(s.split(" ")):
            x0 = x + tw(s[:pos], size, 300, .02) + (tw(" ", size, 300, .02) * 0); core = w.strip("“”…,.’"); n = len(w); keep = max(1, math.ceil(n / 2)) if len(core) > 1 else n; q = a + .4 + j * 1.0 + wi * .10; k = S(t, q, q + .6); d = cut + (j * 7 + wi) * .09; g = S(t, d, d + .5)
            text(c, w[:keep], x0, 500 + j * 96, size, 300, INK, k, "l", .02); text(c, w[keep:], x0 + tw(w[:keep], size, 300, .02), 500 + j * 96 + 26 * inc(g), size, 300, mix(INK, EMBER, .7 * S(g, 0, .3)), k * (1 - g), "l", .02) if w[keep:] else None; pos += n + 1
    label(c, "Captain Woodes Rogers, 1712", W / 2, 720, t, a + 2.2, 1e9, 19, INK, .6)

# ============================================================ Slocum
def swell(x, t, k): return 34 * k * math.sin(x * .0042 + t * 1.5) + 17 * k * math.sin(x * .0105 - t * 2.1 + 1) + 6 * k * math.sin(x * .027 + t * 3.3)
@scene(T.s("s3") - .5, T.s("s4") + .1, 1.0, .9)
def slocum(c, t):
    a, b = T.s("s3") - .5, T.s("s4") + .1; m = T.w("s3", "man") - .5; pn = T.w("s3", "Pinta") - .4; z = lerp(1.0, 1.55, smoother(seg(t, T.w("s3", "sick") - .5, m + 1.6))); fl = max(0, math.sin(t * 1.7) * math.sin(t * 2.9 + 1)) ** 14 + .7 * (abs((t - a) % 7.3 - 5.1) < .09); bx = 960; by = 690 + swell(bx, t, 1.5) * .8; ang = math.degrees(math.atan((swell(bx + 90, t, 1.5) - swell(bx - 90, t, 1.5)) / 180)) * .85
    c.drawRect(skia.Rect.MakeWH(W, H), P(shader=lgrad((0, 0), (0, 760), [mix((.028, .036, .050), (.5, .58, .66), .30 * fl), mix((.075, .095, .115), (.6, .68, .74), .35 * fl)])))
    with xf(c, W / 2, 600, z, 0, px=lerp(W / 2, 880, seg(z, 1, 1.55)), py=lerp(600, 620, seg(z, 1, 1.55))):
        for i in range(9): c.drawPath(smooth_path([(x, 120 + i * 26 + 40 * math.sin(x * .003 + i * 1.3 + t * .16 * (1 + .1 * i)) - 200) for x in range(-300, 2300, 130)] + [(2300, -400), (-300, -400)], True), P((.045, .055, .070), .20))
        for d, (y, k, cl) in enumerate(((640, .7, (.085, .11, .13)), (690, 1.0, (.065, .088, .105)))): c.drawPath(poly([(-300, 1400)] + [(x, y + swell(x * (1.3 - .2 * d) + 400 * d, t * (.8 + .1 * d), k)) for x in range(-300, 2300, 22)] + [(2300, 1400)], True), P(mix(cl, (.4, .48, .52), .3 * fl)))
        with xf(c, bx, by, 1.75, ang):
            dk = (.035, .038, .045); hull = "M-150,-14 C-120,-20 60,-24 136,-40 L176,-52 C160,-10 120,34 60,40 L-110,40 C-136,30 -148,10 -150,-14 Z"; c.drawPath(_sp(hull), P((.15, .165, .18))); c.drawPath(_sp("M-150,-14 C-120,-20 60,-24 136,-40 L176,-52 L172,-40 L136,-30 C60,-14 -120,-10 -149,-4 Z"), P((.36, .37, .36))); c.drawLine(30, -24, 38, -300, P(dk, 1, 7)); c.drawLine(172, -50, 250, -74, P(dk, 1, 5)); c.drawLine(36, -292, 250, -74, P(dk, 1, 1.4)); c.drawLine(37, -296, -146, -18, P(dk, 1, 1.2)); c.drawPath(_sp("M34,-150 L-90,-70 L-96,-60 L30,-46 Z"), P((.44, .45, .43))); c.drawPath(_sp("M44,-196 Q112,-130 184,-66 L52,-54 Z"), P((.40, .41, .40))); c.drawRect(skia.Rect.MakeXYWH(-40, -46, 60, 26), P((.10, .11, .125))); c.drawRect(skia.Rect.MakeXYWH(-34, -40, 16, 18), P((1, .74, .40), .85)); glow(c, -26, -32, 60, GOLD, .5)
            wx, wy = -104, -34; circle(c, wx, wy, 15, (.20, .15, .11), 1, 3); [c.drawLine(wx, wy, wx + 21 * math.cos(q + .6 * math.sin(t)), wy + 21 * math.sin(q + .6 * math.sin(t)), P((.20, .15, .11), 1, 2.2)) for q in np.arange(8) * math.pi / 4]
            k = S(t, m, m + 1.6); g = .80 + .20 * math.sin(t * 2.3); glow(c, -122, -58, 95, (.55, .80, .90), .55 * k * g)
            if k > 0:
                J = person(c, -122, -13, 78, mix((.16, .24, .29), (.35, .5, .58), .35), .86 * k * g, who="man", pose="hands", face=1, top=(.34, .50, .58), h1_=(.20, .12), h2_=(.18, .14), hem=.5, rim=((.75, .93, 1), .8)); hx_, hy_ = J["Head"]; c.drawPath(smooth_path([(hx_ - 8, hy_ - 3), (hx_ - 7, hy_ - 13), (hx_ + 3, hy_ - 15), (hx_ + 9, hy_ - 5)], True), P((.70, .26, .20), .9 * k * g))
            person(c, -52, -10, 62, (.05, .05, .06), pose="sit", face=-1, who="mman", top=(.24, .22, .20))
        c.drawPath(poly([(-300, 1400)] + [(x, 742 + swell(x * 1.1 + 900, t * 1.05, 1.5)) for x in range(-300, 2300, 22)] + [(2300, 1400)], True), P(shader=lgrad((0, 700), (0, 1100), [mix((.050, .070, .086), (.4, .48, .52), .25 * fl), (.018, .025, .033)]))); c.drawPath(poly([(x, 742 + swell(x * 1.1 + 900, t * 1.05, 1.5)) for x in range(-300, 2300, 22)]), P((.6, .72, .76), .28, 2))
        for i in range(170): u = (t * 2.1 + h1(i, 1)) % 1; x = h1(i, 2) * 2400 - 100 - 330 * u; y = -120 + 1250 * u; c.drawLine(x, y, x - 13, y + 46, P((.75, .83, .88), .13 + .1 * h1(i, 3), 1.2))
    text(c, "1895", 120, 170, 90, 200, INK, S(t, a + .5, a + 1.1) * (1 - S(t, m - 1, m)), "l", 0); reveal(c, "“I am one of Columbus’s crew … I am the pilot of the Pinta come to aid you.”", W / 2, 990, t, pn - 1.0, b - .3, 38, 300, INK, .95); label(c, "Joshua Slocum, Sailing Alone Around the World", W / 2, 1032, t, pn + .4, b - .3, 15, INK, .6)

@scene(T.s("s4") - .5, T.s("t1") - .2, .9, 1.0)
def company(c, t):
    """The other chairs fill up, slowly."""
    a, b = T.s("s4") - .5, T.s("t1") - .2; iv = T.w("s4", "invent") - .5; z = lerp(1.08, 1.0, smooth(seg(t, a, b)))
    with xf(c, W / 2, 620, z, 0, px=W / 2, py=620):
        gy = livingroom(c, t, .55); cx = 1010; c.drawLine(cx, -100, cx, 330, P((.09, .07, .06), 1, 3)); c.drawPath(poly([(cx - 90, 380), (cx - 34, 326), (cx + 34, 326), (cx + 90, 380)], True), P((.30, .16, .09))); circle(c, cx, 384, 16, (1, .88, .6)); glow(c, cx, 390, 640, GOLD, .55); ty = gy - 150; lt = (cx, 400, 800, .75)
        for i, (x, w, f, h_) in enumerate(((cx - 440, "mwoman", 1, 400), (cx - 190, "mman", 1, 420), (cx + 70, "woman", -1, 395), (cx + 470, "mman", -1, 415))): k = S(t, iv + i * .7, iv + 1.3 + i * .7); ghost(c, x, gy + 20, h_, .62 * k * (.85 + .15 * math.sin(t * 1.7 + i * 2)), who=w, face=f, col=(1, .86, .66))
        person(c, cx + 280, gy + 30, 420, (.05, .042, .042), face=-1, pose="stand", light=lt); c.drawRect(skia.Rect.MakeXYWH(cx - 360, ty, 720, 18), P((.34, .19, .11))); [c.drawRect(skia.Rect.MakeXYWH(cx + q, ty + 18, 14, gy + 20 - ty), P((.17, .10, .065))) for q in (-330, 316)]; [(c.drawRoundRect(skia.Rect.MakeXYWH(cx + q, ty - 34, 30, 34), 5, 5, P((.60, .50, .38))), steam(c, cx + q + 15, ty - 36, 80, t + q, .5 if q == 200 else 0, 12)) for q in (-260, -120, 40, 200)]; dog(c, cx + 520, gy + 54, 150, (.10, .07, .055), pose="lie", face=-1, light=lt)

# ============================================================ the last one
@scene(T.s("t1") - .4, T.s("t3") + .1, 1.2, .9)
def somebody(c, t):
    a, b = T.s("t1") - .4, T.s("t3") + .1; sh = T.w("t2", "Somebody") - .1; c.drawPaint(P((.012, .014, .017))); x, y = lerp(W / 2, 620, smoother(seg(t, sh - 1.2, sh + .6))), H / 2; glow(c, x, y, 190, EMBER, .7); circle(c, x, y, 7, mix(EMBER, GOLD, .3)); k = S(t, sh, sh + 1.0); G_ = (.55, .86, .52); glow(c, 1300, y, 190, G_, .6 * k); circle(c, 1300, y, 7, mix(G_, (1, 1, 1), .4), k)
_fr = np.random.default_rng(14); _FN = 5200; _FXY = np.stack([_fr.uniform(-60, W + 60, _FN), _fr.uniform(-60, H + 60, _FN)], 1); _fs = _fr.random((_FN, 3))
def canopy(c, t, keep, zoom=1.0, cx=W / 2, cy=H / 2):
    """Forest from above. keep: 0..1 for each tree"""
    c.drawPaint(P((.36, .31, .22))); q = np.random.default_rng(3); [c.drawRect(skia.Rect.MakeXYWH(q.uniform(-50, W), q.uniform(-50, H), q.uniform(120, 420), q.uniform(90, 300)), P(mix((.42, .37, .25), (.31, .29, .19), q.random()), .5)) for _ in range(26)]
    o = np.argsort(_FXY[:, 1]); 
    for lay in range(3):
        for tone in range(4):
            s = (np.floor(_fs[:, 1] * 4) == tone) & (keep > .02); r_ = (17 + 15 * _fs[s, 0]) * keep[s] * (1, .80, .46)[lay]; X, Y = _FXY[s, 0] - (0, 2, 6)[lay], _FXY[s, 1] - (-5, 2, 7)[lay]; path = skia.Path(); [path.addCircle(float(x), float(y), float(r)) for x, y, r in zip(X, Y, r_)]; base = ((.075, .165, .105), (.095, .195, .115), (.12, .215, .125), (.085, .18, .135))[tone]; c.drawPath(path, P(mix((.03, .07, .05), base, 1) if lay == 1 else (.022, .055, .040) if lay == 0 else mix(base, (.35, .46, .25), .30), .95 if lay < 2 else .55))
_KD = np.hypot((_FXY[:, 0] - 1030) / 1.25, _FXY[:, 1] - 560) + 34 * np.sin(np.arctan2(_FXY[:, 1] - 560, _FXY[:, 0] - 1030) * 5) 
@scene(T.s("t3") - .5, T.s("t4") + .1, 1.0, .8)
def tanaru(c, t):
    a, b = T.s("t3") - .5, T.s("t4") + .1; kl = T.w("t3", "killed") - .6; on = T.w("t3", "one") - .5; cut = smooth(seg(t, kl - .6, on + .6)); edge = lerp(1500, 330, cut ** .8); keep = np.clip((edge + 90 * (_fs[:, 2] - .5) - _KD) / 26, 0, 1); z = lerp(1.0, 1.10, seg(t, a, b))
    with xf(c, 1030, 560, z, 0, px=1030, py=560):
        canopy(c, t, keep); r = np.random.default_rng(12); n = 26
        for i in range(n): e = r.uniform(0, 6.28); d = 250 * math.sqrt(r.random()); x, y = 1030 + 1.2 * d * math.cos(e), 560 + .85 * d * math.sin(e); off = kl + (on - kl) * (r.permutation(n)[0] * 0 + (i + 1) / n); k = 1 if i == n - 1 else 1 - S(t, off - .5, off); 
        r = np.random.default_rng(12)
        for i in range(n):
            e = r.uniform(0, 6.28); d = 250 * math.sqrt(r.random()); x, y = (1030 + 1.2 * d * math.cos(e), 560 + .85 * d * math.sin(e)) if i < n - 1 else (1030, 560); off = kl + (on - kl) * (i + 1) / n; k = S(t, a + .6, a + 1.4) * (1 if i == n - 1 else 1 - S(t, off - .5, off)); glow(c, x, y, 60, GOLD, .65 * k); circle(c, x, y, 4.6, (1, .90, .66), k)
    c.drawRect(skia.Rect.MakeWH(W, H), P(shader=rgrad((1030, 560), 1150, [((0, 0, 0), .05), ((0, 0, 0), .55)]))); label(c, "Rondônia, Brazil", 110, 980, t, a + .8, 1e9, 20, INK, .95, "l"); yy = T.w("t3", "nineties") - .7; text(c, f"{lerp(1970, 1996, smooth(seg(t, kl - .4, yy + .3))):.0f}", 106, 930, 90, 200, INK, S(t, kl - .5, kl), "l", 0)
def hut(c, x, y, s, col, a=1.0, lit=0.0):
    with xf(c, x, y, s), layer(c, a): c.drawPath(svg_path("M-52,0 C-50,-40 -30,-66 0,-72 C30,-66 50,-40 52,0 Z"), P(col)); [c.drawLine(q * .2, -70, q, 0, P(mix(col, (0, 0, 0), .35), .8, 1.8)) for q in (-46, -34, -22, -10, 10, 22, 34, 46)]; c.drawPath(svg_path("M-13,0 L-11,-34 Q0,-42 11,-34 L13,0 Z"), P(mix((.03, .025, .02), GOLD, lit)))
@scene(T.s("t4") - .5, T.w("t4", "And") + .1, .9, .7)
def houses(c, t):
    a, b = T.s("t4") - .5, T.w("t4", "And") + .1; tw0 = T.w("t4", "twenty-six") - .9; bl = T.w("t4", "built") - .3; c.drawPaint(P(shader=rgrad((960, 460), 1300, [(.055, .085, .070), (.018, .028, .026)]))); n = 53; k = seg(t, tw0, T.w("t4", "houses") + .6); y = 1996 + 26 * smooth(k); text(c, f"{y:.0f}", W / 2, 160, 90, 200, INK, S(t, tw0 - .3, tw0 + .3)); line(c, 460, 210, 1460, 210, INK, .22, 2); line(c, 460, 210, 1460, 210, GOLD, .9, 3, smooth(k)); 
    for i in range(n): r, q = divmod(i, 11); m = 11 if r < 4 else 9; x = W / 2 + (q - (m - 1) / 2) * 134; yy = 390 + r * 138; u = outc(seg(smooth(k) * (n + 4) - i, 0, 3)); hut(c, x, yy, .78 * lerp(.7, 1, u), mix((.36, .30, .20), (.50, .42, .28), h1(i, 3)), u, .55 if i == n - 1 and k >= 1 else 0)
@scene(T.w("t4", "And") - .5, T.s("t5") + .1, .7, .8)
def hole(c, t):
    a, b = T.w("t4", "And") - .5, T.s("t5") + .1; dg = T.w("t4", "dug") - .8; k = smooth(seg(t, dg, dg + 2.6)); c.drawPaint(P((.018, .028, .026))); z = lerp(1.0, 1.05, seg(t, a, b)); gy, cx = 480, W / 2
    with xf(c, cx, 560, z, 0, px=cx, py=560):
        treeline_(c, gy, t); c.drawRect(skia.Rect.MakeLTRB(-200, gy, W + 200, H + 200), P(shader=lgrad((0, gy), (0, H), [(.20, .125, .080), (.075, .048, .036)]))); [circle(c, h1(i, 1) * W, gy + 30 + h1(i, 2) * 620, 2 + 6 * h1(i, 3), (.30, .20, .13), .5) for i in range(170)]; sc = 4.4; c.drawPath(svg_path(f"M{cx-250},{gy+4} C{cx-240},{gy-190} {cx-130},{gy-300} {cx},{gy-324} C{cx+130},{gy-300} {cx+240},{gy-190} {cx+250},{gy+4} Z"), P((.052, .046, .036))); q = svg_path(f"M{cx-250},{gy+4} C{cx-240},{gy-190} {cx-130},{gy-300} {cx},{gy-324} C{cx+130},{gy-300} {cx+240},{gy-190} {cx+250},{gy+4}"); c.drawPath(q, P((.46, .37, .24), 1, 22)); [c.drawLine(cx + (e - .5) * 520, gy - 300 * math.cos((e - .5) * 2.7) - 6, cx + (e - .5) * 560, gy - 300 * math.cos((e - .5) * 2.7) + 30, P((.58, .48, .31), .8, 3)) for e in np.linspace(.04, .96, 46)]
        d = 410 * k; hw = 34; c.drawRect(skia.Rect.MakeXYWH(cx - hw, gy - 1, 2 * hw, d + 1), P(shader=lgrad((0, gy), (0, gy + 420), [(.035, .025, .02), (.008, .006, .006)]))); line(c, cx - hw, gy, cx - hw, gy + d, (.46, .32, .20), .8, 2.4); line(c, cx + hw, gy, cx + hw, gy + d, (.46, .32, .20), .8, 2.4); line(c, cx + 120, gy, cx + 120, gy + d, INK, .5 * S(k, .5, 1), 1.6); [line(c, cx + 112, gy + e, cx + 128, gy + e, INK, .5 * S(k, .5, 1), 1.6) for e in (0, d)]; text(c, "≈ 2 m", cx + 144, gy + d / 2 + 8, 26, 400, INK, S(k, .7, 1), "l"); person(c, cx + 150, gy + 2, 178, (.09, .07, .055), who="bare" if False else "man", pose="stand", face=-1, top=(.16, .115, .08), rim=((1, .8, .5), .2)) if False else None; text(c, "?", cx, gy - 110, 90, 200, INK, .8 * S(t, dg + 2.4, dg + 3.2))
def treeline_(c, gy, t, col=(.045, .085, .065), n=26, far=True):
    for d in ((1, 0) if far else (0,)):
        for i in range(n): x = -80 + i * (W + 160) / n + 60 * (h1(i, d, 3) - .5); h = (300 + 230 * h1(i, d, 4)) * (1.25 if d else 1); cl = mix(col, (.10, .17, .14), .45 * d); c.drawRect(skia.Rect.MakeXYWH(x - 4, gy - h * .8, 8, h * .8), P(mix(cl, (0, 0, 0), .4))); [circle(c, x + (h1(i, j, d) - .5) * 190 + 3 * math.sin(t * .7 + i), gy - h * (.58 + .46 * h1(j, i, d)), 30 + 46 * h1(j, i, d + 5), mix(cl, (.16, .26, .16), .35 * h1(i, j, 9))) for j in range(12)]

@scene(T.s("t5") - .5, T.s("t6") + .1, .9, .9)
def distance(c, t):
    a, b = T.s("t5") - .5, T.s("t6") + .1; no = T.w("t5", "didn't") - .4; lv = T.w("t5", "tools") - .8; bk = T.w("t5", "guarded") - .2; gy = 890; c.drawPaint(P(shader=lgrad((0, 0), (0, gy), [(.42, .55, .52), (.70, .76, .62)]))); g = (.10, .17, .13)
    for d in (2, 1): [circle(c, -60 + i * 78 + 40 * h1(i, d), gy - (330 + 90 * d) * (.75 + .4 * h1(i, d, 2)), 70 + 50 * h1(i, d, 3), mix(g, (.56, .66, .56), .30 * d)) for i in range(27)]; c.drawRect(skia.Rect.MakeLTRB(0, gy - 330 - 60 * d, W, gy), P(mix(g, (.56, .66, .56), .30 * d)))
    treeline_(c, gy, t, (.085, .15, .115), 15, False); c.drawRect(skia.Rect.MakeLTRB(-100, gy, W + 100, H), P((.075, .115, .085))); hut(c, 1500, gy + 6, 2.1, (.33, .285, .20), 1, .12); [circle(c, 1500 + 14 * math.sin(u * 6 + t), gy - 158 - 230 * u, 8 + 26 * u, (.85, .88, .84), .22 * (1 - u), blur=5) for u in ((t * .13 + i / 9) % 1 for i in range(9))]
    x0, x1 = 660, 250; w = 105; ob = bk + .3; X = lambda k: lerp(x0 - 170 * k, x1 - 150 * k, 0) ; 
    for k, who in enumerate(("mman", "mwoman")):
        xs = x0 - 170 * k; go = lv + 1.6 + .25 * k
        if t < go: x, kw = arrive(xs, t, no - .2 + .2 * k, w, 300); person(c, x, gy + 40, 300, (.06, .075, .07), who=who, top=((.36, .40, .30), (.42, .36, .26))[k], hem=1.0, **kw)
        else: d = w * (t - go); person(c, xs - d, gy + 40, 300, (.06, .075, .07), who=who, top=((.36, .40, .30), (.42, .36, .26))[k], pose="walk", ph=gait(d, 300), face=-1) if xs - d > -100 else None
    k = S(t, lv, lv + .5)                                        # an axe, a machete, seeds
    with layer(c, k): x, y = 790, gy + 40; c.drawLine(x, y - 6, x + 104, y - 16, P((.42, .28, .16), 1, 9)); c.drawPath(poly([(x + 92, y - 40), (x + 124, y - 46), (x + 124, y - 2), (x + 94, y - 8)], True), P((.62, .66, .68))); c.drawPath(smooth_path([(x + 160, y), (x + 154, y - 44), (x + 176, y - 58), (x + 204, y - 56), (x + 222, y - 42), (x + 218, y)], True), P((.70, .58, .38))); c.drawLine(x + 170, y - 52, x + 210, y - 52, P((.45, .33, .2), 1, 4)); [circle(c, x + 236 + 13 * i, y - 4 - 5 * (i % 2), 4, (.86, .72, .36)) for i in range(4)]
    q = S(t, bk, bk + 1.4); [c.drawLine(1080, gy + 60 - i * 26, 1080, gy + 60 - i * 26 - 13, P(INK, .9 * S(q * 40 - i, 0, 2), 3)) for i in range(38)]; label(c, "protected land", 1108, 150, t, bk + .7, 1e9, 18, INK, .95, "l"); c.drawRect(skia.Rect.MakeWH(W, H), P(shader=lgrad((0, 0), (0, H), [((1, .95, .8), .08), ((0, .04, .03), .25)])))

def feather(c, x, y, s, rot, col, a=1.0): 
    with xf(c, x, y, s, rot): c.drawPath(_sp("M0,-50 C15,-30 15,18 3,44 L0,64 L-3,44 C-15,18 -15,-30 0,-50 Z"), P(shader=lgrad((0, -50), (0, 50), [col, mix(col, (1, .82, .3), .45)]), a=a)); c.drawLine(0, -40, 0, 64, P(mix(col, (0, 0, 0), .45), a, 1.6))
_MAC = [(.10, .36, .78), (.12, .52, .84), (.95, .70, .14), (.86, .18, .14), (.10, .44, .60)]
@scene(T.s("t6") - .5, T.s("t7") + .1, 1.1, 1.2)
def hammock(c, t):
    a, b = T.s("t6") - .5, T.s("t7") + .1; ft = T.w("t6", "feathers") - 1.0; c.drawPaint(P(shader=rgrad((1240, 300), 1250, [(.36, .27, .16), (.12, .088, .060), (.030, .024, .020)], [0, .42, 1]))); z = lerp(1.0, 1.07, smooth(seg(t, a, b))); cx = W / 2
    with xf(c, cx, 560, z, 0, px=cx, py=560):
        for i in range(34): u = i / 33; x = lerp(-60, W + 60, u); c.drawLine(x, -80, x + 26 * math.sin(i * 1.7), H + 80, P((.075, .056, .040), .75, 5 + 9 * h1(i))); 
        for i in range(12): c.drawLine(-60, 40 + i * 92, W + 60, 28 + i * 92 + 20 * math.sin(i), P((.05, .038, .028), .55, 3))
        [c.drawPath(poly([(1180 + i * 74, -80), (1196 + i * 74, -80), (780 + i * 96, H + 80), (740 + i * 96, H + 80)], True), P((1, .86, .58), .050)) for i in range(5)]; sw = 5 * math.sin(t * .8); c.drawRect(skia.Rect.MakeXYWH(330, -60, 26, H + 120), P((.055, .04, .03))); c.drawRect(skia.Rect.MakeXYWH(1564, -60, 26, H + 120), P((.055, .04, .03))); top = [(343, 380), (560, 556 + sw), (960, 664 + sw), (1360, 556 + sw), (1577, 380)]; bot = [(1577, 384), (1370, 610 + sw), (960, 752 + sw), (550, 610 + sw), (343, 384)]; c.drawPath(smooth_path(top + bot, True), P(shader=lgrad((0, 520), (0, 760), [(.66, .55, .38), (.30, .23, .155)]))); [c.drawPath(smooth_path([(lerp(p_[0], q_[0], u), lerp(p_[1], q_[1], u)) for p_, q_ in zip(top, bot[::-1])]), P((.20, .15, .10), .55, 2)) for u in (.2, .4, .6, .8)]
        r = np.random.default_rng(5); n = 46
        for i in range(n):
            u = r.uniform(.24, .76); x = lerp(343, 1577, u); y = 380 + 290 * math.sin(math.pi * u) ** .9 + sw + r.uniform(-8, 26); q = ft + 2.6 * i / n * 1.0; k = seg(t, q, q + 1.7); rr = r.uniform(-75, 75); sx = r.uniform(-60, 60); s_ = r.uniform(.62, 1.0); col = _MAC[r.integers(0, 5)]
            if k > 0: e = 1 - outc(k); feather(c, x + sx * e + 40 * math.sin(k * 7 + i) * e, y - 420 * e, s_, rr + 80 * math.sin(k * 6 + i) * e, col, S(k, 0, .25))
        [circle(c, (h1(i, 1) * W + 20 * math.sin(t * .3 + i)), (h1(i, 2) * H + t * 6) % H, 1 + 1.4 * h1(i, 3), (1, .9, .65), .35) for i in range(60)]
    label(c, "August 2022", W / 2, 1010, t, a + .8, b - .5, 21, INK, .85)

@scene(T.s("t7") - .7, T.e("t7") + 2.2, 1.3, 1.2)
def anordinaryday(c, t):
    """One light goes out in a dark forest. All the others are busy."""
    a, b = T.s("t7") - .7, T.e("t7") + 2.2; en = T.w("t7", "end") - .4; bs = T.w("t7", "busy") - 1.6; k = smoother(seg(t, en - 1.5, bs + .8)); R = lerp(3000, 440, k); lo, la = lerp(-62.5, -66, k), lerp(-11.8, -4, k); rot = lo + 5 * seg(t, bs, b); c.drawPaint(P((.010, .012, .016))); cx, cy = W / 2, H / 2; dim = S(k, .1, .6); earth(c, cx, cy, R, rot, la, 1, .06); j = 1 + .25 * np.sin(t * 6 + np.arange(len(NB)) * 1.9); citylights(c, cx, cy, R, rot, la, j * dim, 1.0); x, y, z_ = place(-62.5, -11.8, cx, cy, R, rot, la); g = 1 - S(t, en, en + 1.6); G_ = (.62, .92, .58); glow(c, x, y, lerp(210, 70, k), G_, .75 * g); circle(c, x, y, lerp(7, 3.4, k), mix(G_, (1, 1, 1), .5), g); u = seg(t, en + .3, en + 2.3); circle(c, x, y, 8 + 120 * outc(u), G_, .5 * (1 - u) * (u > 0), 1.5)
@scene(T.e("t7") + 1.8, T.s("q1") - .2, .7, .7)
def card_looking(c, t): t0 = T.e("t7") + 1.9; card(c, t, t0, T.s("q1") - .2, "IS ANYBODY THERE", flat(.0), (.2, 1.4, 2.6, 3.8))
