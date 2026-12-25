"""Three directions, and the idea of one more."""
from dims import *
_G = np.array([(i, j, k) for i in range(-6, 7) for j in range(-4, 5) for k in range(-5, 8)], float)
def _ax(c, cam, A, k, col, lab, a=1.):
    if k <= 0: return
    B = np.array(A, float) * outc(k); seg3(c, cam, (0, 0, 0), B, col, a, 4); x, y, z = cam.pt(*B); x0, y0, _ = cam.pt(*(B * .93)); d = math.atan2(y - y0, x - x0); c.drawPath(poly([(x + 15 * math.cos(d), y + 15 * math.sin(d)), (x + 11 * math.cos(d + 2.3), y + 11 * math.sin(d + 2.3)), (x + 11 * math.cos(d - 2.3), y + 11 * math.sin(d - 2.3))], True), P(col, a * S(k, .5, 1))); tx, ty, _ = cam.pt(*(np.array(A, float) * 1.16)); text(c, lab, tx, ty + 8, 32, 300, col, a * S(k, .5, 1))
@scene(0, T.s("a5") - .3, 0, .9)
def threeways(c, t):
    b = T.s("a5") - .3; c.drawPaint(P(BG)); u, l, h = T.w("a1", "up") - .2, T.w("a2", "left") - .2, T.w("a2", "ahead") - .25; mx = T.w("a3", "mixture") - 1.6; no = T.w("a3", "isn't") - .3; m4 = T.w("a4", "more") - .5; cl = T.w("a4", "closer") - .3; al = min(1, seg(t, .3, 1.6)); cam = Cam(lerp(16, 26, smoother(seg(t, h, mx + 3))), lerp(0, 34, smoother(seg(t, h - .3, mx + 1))) + 26 * (1 - math.exp(-max(0, t - mx) / 9)), lerp(13, 15.5, S(t, mx, mx + 4)), (0, .3, 0))
    g = S(t, mx, mx + 2.2) * (1 - .55 * S(t, m4 - .5, m4 + 1))
    if g > 0:
        r = np.abs(_G).sum(1); v = np.clip((t - mx) * 7 - r, 0, 1); X, Y, Z = cam(_G * 1.25)
        for q in range(5): lo = 9 + q * 3.0; s = (Z >= lo) & (Z < lo + 3.0) & (v > .3); dots(c, np.stack([X[s], Y[s]], 1), 3.4 - .5 * q, INK, g * (.62 - .11 * q))
        p = _path(t - mx); path3(c, cam, p, EMBER, .9 * g, 3) if t > mx + .6 else None
    f = 1 - .5 * S(t, no + 1.6, no + 2.6); _ax(c, cam, (0, 3.0, 0), seg(t, u, u + .9), INK, "up", f); _ax(c, cam, (-3.6, 0, 0), seg(t, l, l + .9), INK, "left", f); _ax(c, cam, (0, 0, 4.4), seg(t, h, h + .9), INK, "ahead", f)
    if t > m4:
        k = seg(t, m4, m4 + 1.4); q = (t - m4) * .9; sh = 1.2 * smooth(k); off = np.array([math.cos(q) * sh, .8 * math.sin(q * 1.3) * sh, math.sin(q) * sh]); X, Y, Z = cam(_G * 1.25 * .82 + off); s = np.abs(_G).max(1) < 4; dots(c, np.stack([X[s], Y[s]], 1), 2.6, EMBER, .42 * smooth(k)); B = np.array([math.cos(q * 1.7) * 3, 1.6 * math.sin(q * 1.2), 3 * math.sin(q * 1.7)]) * smooth(k); path3(c, cam, [(0, 0, 0), tuple(B)], EMBER, .95, 5); x, y, _ = cam.pt(*(B * 1.15)); text(c, "?", x, y + 14, 44, 300, EMBER, smooth(k))
    x, y, _ = cam.pt(0, 0, 0); glow(c, x, y, 130, EMBER, .7 * al); circle(c, x, y, 9, mix(EMBER, GOLD, .3), al)
def _path(u): n = int(clamp(u * 16, 2, 150)); q = np.linspace(0, n / 16, n); return np.stack([2.4 * np.sin(q * .9) + .9 * np.sin(q * 2.1), 1.5 * np.sin(q * 1.3 + 0) * np.cos(q * .4), 2.2 * np.sin(q * .7) + .9 * np.sin(q * 1.9)], 1) * np.minimum(1, q / 4.5)[:, None]
@scene(T.s("a5") - .8, T.e("a6") + 1.4, .9, .9)
def beingwatched(c, t):
    a, b = T.s("a5") - .8, T.e("a6") + 1.4; st = T.w("a5", "standing") - 1.0; lk = T.w("a6", "Looking") - .3; z = lerp(1.0, 1.14, smooth(seg(t, a, b))); c.drawPaint(P((.018, .020, .026))); gy = 880
    with xf(c, W / 2, 620, z, 0, px=W / 2, py=620):
        c.drawPath(poly([(760, -40), (1160, -40), (1420, gy + 60), (500, gy + 60)], True), P(shader=lgrad((0, 0), (0, gy), [((.8, .88, 1), .10), ((.8, .88, 1), .0)]), blur=26)); c.drawOval(skia.Rect.MakeLTRB(480, gy - 24, 1440, gy + 84), P(shader=rgrad((960, gy + 30), 480, [((.5, .58, .66), .24), ((.5, .58, .66), 0)]))); person(c, 960, gy + 24, 470, (.045, .045, .055), pose="stand", light=(960, 60, 1100, .16), gaze=.05 + .16 * S(t, lk + .2, lk + 1.6), rim=((.75, .85, 1), .35)); k = smoother(seg(t, st, lk + 1.4))
        if k > 0: slice4(c, 1250, 380, 560, lerp(-.17, .62, k) + .03 * math.sin(t * 1.4), S(k, 0, .06), turn=.25 * math.sin(t * .5))
@scene(T.e("a6") + .8, T.s("b1") - .2, 1.0, 1.0)
def title(c, t):
    a = T.e("a6") + .8; b = T.s("b1") - .2; backdrop(c, .9); k = S(t, a, a + 2); tesseract(c, W / 2, 400, lerp(120, 140, seg(t, a, b)), t - a + 1, k * .95, w=2.8); reveal(c, "THE FOURTH", W / 2, 866, t, a + 1.0, b - .1, 30, 400, INK, .8, track=.42, stag=.03); reveal(c, "DIRECTION", W / 2, 960, t, a + 1.3, b - .1, 88, 300, INK, 1, track=.26, stag=.06, dur=1.5)
