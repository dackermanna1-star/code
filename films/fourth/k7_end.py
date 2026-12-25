"""Silence, and the flat world that really is being watched."""
from dims import *
import scenes as _SC, engine as _E
@scene(T.e("f9") + .8, T.s("g2") + .1, .9, .9)
def saynothing(c, t):
    """A street at night. Nobody looks up."""
    a, b = T.e("f9") + .8, T.s("g2") + .1; g1 = T.s("g1"); z = lerp(1.0, 1.08, smooth(seg(t, a, b)))
    with xf(c, W / 2, 700, z, 0, px=W / 2, py=700):
        street(c, SKY["night"], 1500, lit=lambda d, n, i, j: .9 if h1(d, n, i, j) < .30 else 0, gy=850, t=t, lamps=1.0); k = smooth(seg(t, a + 1.6, a + 4.6))
        for i, (x, y, s, w1, d) in enumerate(((520, 250, 520, .60, 0), (1420, 210, 420, .30, .9), (980, 330, 260, .05, 1.8))): q = smooth(seg(t, a + 1.4 + d, a + 3.8 + d)); slice4(c, x + 16 * math.sin(t * .3 + i), y + 10 * math.cos(t * .4 + i * 2), s, lerp(-.17, w1, q), S(q, 0, .1) * .85, turn=.25 * math.sin(t * .3 + i)) if q > 0 else None
        for i, (x0, v, h, col, sd) in enumerate(((300, 62, 210, EMBER, 1), (1500, -54, 204, (.30, .36, .42), 2), (1120, 48, 200, (.34, .26, .22), 3))): x = x0 + v * (t - a); person(c, x, 940 + 8 * i, h, (.030, .034, .042), pose="walk", ph=gait(v * (t - a), h) + i, face=1 if v > 0 else -1, top=mix(col, (.03, .03, .04), .35), seed=sd, rim=((1, .8, .5), .35))
_rz = np.random.default_rng(14); _CV = [(_rz.uniform(90, 1830), _rz.uniform(80, 1000)) for _ in range(150)]; _CV = [q for q in _CV if math.hypot(q[0] - 960, (q[1] - 540)) > 300 and not (740 < q[0] < 1190 and 820 < q[1] < 960)]; _LK = [(i, j) for i in range(len(_CV)) for j in range(i) if math.hypot(_CV[i][0] - _CV[j][0], _CV[i][1] - _CV[j][1]) < 150]
@scene(T.s("g2") - .5, T.s("g3") + .1, .9, .8)
def zoo(c, t):
    a, b = T.s("g2") - .5, T.s("g3") + .1; jb = T.w("g2", "astronomer") - .2; kn = T.w("g2", "know") - .6; le = T.w("g2", "leave") - .5; zo = T.w("g2", "zoo") - .4; backdrop(c, .8); k = S(t, a + .2, a + 1.4); g = S(t, kn - 1.0, kn + .8); ring_ = smooth(seg(t, le, le + 1.6)); earth(c, 960, 540, 118, -30 + 5 * (t - a), 18, k, .30, .2); z = 1 + .05 * seg(t, a, b)
    with xf(c, 960, 540, z, 0, px=960, py=540):
        if g > 0:
            for i, j in _LK:
                d = h1(i, j); q = S(t, kn - 1 + 1.6 * d, kn + 1.6 * d); (x0, y0), (x1, y1) = _CV[i], _CV[j]; line(c, x0, y0, x1, y1, COLD, .34 * q, 1.4, q); u = (t * .5 + d * 7) % 1; circle(c, lerp(x0, x1, u), lerp(y0, y1, u), 2.4, GOLD, .8 * q * math.sin(math.pi * u))
            for i, (x, y) in enumerate(_CV): q = S(t, kn - 1.4 + 1.5 * h1(i), kn - .8 + 1.5 * h1(i)); circle(c, x, y, 4 + 2 * h1(i, 2), COLD, q); glow(c, x, y, 34, COLD, .35 * q)
            n = S(t, kn + .4, kn + 1.6) * (1 - S(t, le - .2, le + .6)); [line(c, x, y, lerp(x, 960, .55), lerp(y, 540, .55), GOLD, .16 * n, 1.3) for x, y in _CV[::3]] if n > 0 else None
        arc(c, 960, 540, 262, -90, 360 * ring_, GOLD, .85, 2.4) if ring_ > 0 else None
    q = pulse(t, jb, zo - .3, .6, .5); text(c, "John A. Ball, 1973", 960, 900, 32, 300, INK, q); reveal(c, "the zoo hypothesis", 960, 900, t, zo, b - .1, 46, 300, GOLD, 1, track=.05)
@scene(T.s("g3") - .5, T.s("g5") + .1, .8, .8)
def nothingthere(c, t):
    a, b = T.s("g3") - .5, T.s("g5") + .1; hd = T.w("g3", "found") - .6; ex = T.w("g3", "exactly") - .6; nb_ = T.w("g4", "nobody") - .5; backdrop(c, .9)
    for x, tt, lab, t2 in ((600, a + .3, "they’re hiding", hd), (1320, T.s("g4") - .3, "nobody’s there", nb_)):
        k = S(t, tt, tt + .7); r = skia.Rect.MakeXYWH(x - 290, 270, 580, 440); c.drawRect(r, P((.008, .009, .011), k)); c.drawRect(r, P(INK, .7 * k, 2.4)); r_ = np.random.default_rng(3); p = r_.uniform(0, 1, (70, 2)) * [560, 420] + [x - 280, 280]; dots(c, p, 1.4, INK, .55 * k); text(c, lab, x, 790, 36, 300, INK, S(t, t2, t2 + .6)); u = ((t * .16) % 1); xx = x - 290 + 580 * u; c.drawLine(xx, 272, xx, 708, P(COLD, .30 * k, 2))
    text(c, "=", 960, 505, 70, 200, GOLD, S(t, nb_ + .3, nb_ + 1))
@scene(T.s("g5") - .5, T.s("h1") + .1, .9, 1.0)
def talktoadrawing(c, t):
    """Somebody in a gallery, and a drawing."""
    a, b = T.s("g5") - .5, T.s("h1") + .1; dr = T.w("g5", "drawing") - .2; c.drawPaint(P(shader=rgrad((960, 380), 1250, [(.30, .29, .28), (.115, .115, .12), (.035, .036, .042)], [0, .5, 1]))); c.drawRect(skia.Rect.MakeLTRB(-10, 930, W + 10, H + 10), P(shader=lgrad((0, 930), (0, H), [(.125, .105, .09), (.04, .036, .036)]))); z = lerp(1, 1.12, smoother(seg(t, a, b)))
    with xf(c, W / 2, 470, z, 0, px=W / 2, py=470):
        x, y, w, h = 610, 170, 700, 470; c.drawRect(skia.Rect.MakeXYWH(x - 14, y - 4, w + 40, h + 44), P((0, 0, 0), .55, blur=20)); c.drawRect(skia.Rect.MakeXYWH(x - 26, y - 26, w + 52, h + 52), P((.17, .115, .07))); c.drawRect(skia.Rect.MakeXYWH(x - 26, y - 26, w + 52, h + 52), P((.40, .28, .17), 1, 3)); c.drawRect(skia.Rect.MakeXYWH(x, y, w, h), P((.86, .83, .76))); c.save(); c.clipRect(skia.Rect.MakeXYWH(x, y, w, h), skia.ClipOp.kIntersect, True)
        with xf(c, x + w / 2 - 20, y + h / 2 + 6, .60, 0, px=960, py=535): house2(c, t, 1, 1, 1, .8, col=(.13, .12, .12)); sq = 1 - S(t, dr, dr + 1); square(c, 1130 + 40 * math.sin(t * 1.1) * sq, 380, 40, 0, 1)
        c.restore(); person(c, 960, 1085, 640, (.045, .045, .055), pose="stand", turn=math.pi / 2 - .12, seed=5, top=mix(EMBER, (.05, .02, .02), .25), rim=((1, .95, .85), .30), light=(960, 300, 700, .20))
# ---------------------------------------------------------------- the flat world
_ZF = [(300, 0), (0, 0)]
def _hill(c, t, cut=0., face=0., wave=0., up=1.):
    """The picture the film ends on: two houses, a dog, somebody under the stars. cut: the walls go away."""
    night_sky(c, 72 + .10 * t, 34, 820, az=205, lat=47, mw=.9, t=t, cy=600); gy = 850; hl = smooth_path([(-60, gy + 40), (300, gy + 4), (760, gy + 10), (1240, gy - 34), (1620, gy - 4), (W + 60, gy + 26)]); p = skia.Path(hl); p.lineTo(W + 60, H + 60); p.lineTo(-60, H + 60); p.close(); warm = (1.0, .74, .42)
    for x, w, h, sd in ((170, 330, 210, 1), (575, 250, 170, 2)):
        y = gy + 12; wall = (.050, .050, .058); roof = (.030, .032, .040); r = skia.Rect.MakeLTRB(x, y - h, x + w, y); c.drawRect(r, P(wall)); c.drawPath(poly([(x - 26, y - h + 3), (x + w / 2, y - h - 118), (x + w + 26, y - h + 3)], True), P(roof)); [c.drawRect(skia.Rect.MakeXYWH(x + w * f_ - 22, y - h * .72, 44, 56), P(warm, .85 * (1 - cut))) for f_ in (.24, .74)]; c.drawRect(skia.Rect.MakeXYWH(x + w * .5 - 21, y - 88, 42, 88), P((.10, .07, .055), 1 - cut)); [glow(c, x + w * f_, y - h * .55, 130, GOLD, .28 * (1 - cut)) for f_ in (.24, .74)]
        if cut > 0:
            c.drawRect(skia.Rect.MakeLTRB(x + 7, y - h + 7, x + w - 7, y - 5), P(shader=rgrad((x + w / 2, y - h + 20), w * .75, [(.95, .66, .36), (.46, .27, .15), (.20, .115, .075)], [0, .5, 1]), a=cut)); c.drawRect(skia.Rect.MakeLTRB(x + w * .60, y - h + 7, x + w * .60 + 6, y - 5), P(wall, cut)); c.drawRect(skia.Rect.MakeXYWH(x + w * .16, y - 44, 84, 7), P((.12, .075, .05), cut)); [c.drawRect(skia.Rect.MakeXYWH(x + w * .16 + q, y - 40, 6, 34), P((.12, .075, .05), cut)) for q in (6, 72)]
            person(c, x + w * .47, y - 6, 116, (.07, .05, .045), cut, pose="stand", top=((.34, .42, .48), (.48, .34, .26))[sd - 1], face=-1, seed=sd * 3); person(c, x + w * .82, y - 6, (78, 112)[sd - 1], (.07, .05, .045), cut, pose="stand", top=((.62, .48, .30), (.36, .42, .34))[sd - 1], who="child" if sd == 1 else "you", face=1, seed=sd * 5, gaze=.1)
    c.drawPath(p, P(shader=lgrad((0, gy), (0, H), [(.030, .036, .042), (.012, .015, .019)]))); px, py = 1270, gy - 16; k = clamp(face); w2 = .5 + .5 * math.sin(t * 7.2); up_ = dict(gaze=lerp(.46 * up, .03, k)); fr = -math.pi / 2; rim = ((.62, .76, 1), .55)
    dog(c, 1130, gy - 8, 74, (.040, .036, .036), pose="sit", face=1, look=.45 * (1 - k), wag=.6 * k, form=.6)
    if wave > .01:
        q = _E._POSES; q["_w"] = {**q["wave1"], "wrists": tuple(tuple(lerp(a_, b_, w2) for a_, b_ in zip(p_, r_)) for p_, r_ in zip(q["wave1"]["wrists"], q["wave2"]["wrists"]))}; person(c, px, py + 14, 196, (.045, .046, .055), pose="front", pose2="_w", k2=smoother(wave), turn=fr, top=EMBER, skin=(.40, .27, .20), rim=rim, seed=2, gaze=.03)
    else: person(c, px, py + 14, 196, (.045, .046, .055), pose="stand", pose2="front", k2=smoother(k), turn=lerp(.55, fr, smoother(k)), top=EMBER, skin=mix((.10, .085, .08), (.40, .27, .20), k), rim=rim, seed=2, **up_)
@scene(T.s("h1") - .6, T.s("h5") + .2, 1.2, .9)
def flatworld(c, t):
    a, b = T.s("h1") - .6, T.s("h5") + .2; wi, he, ho, dg, sk = T.w("h2", "width") - .3, T.w("h2", "height") - .3, T.w("h2", "houses") - .3, T.w("h2", "dogs") - .3, T.w("h2", "look") - .3; ls = T.s("h3"); wl = T.w("h3", "wall") - .7; dr = T.w("h3", "direction") - .5; yo = T.s("h4"); q = smoother(seg(t, dr, yo + .5)); q2 = smoother(seg(t, yo - .4, b)); z = lerp(1.16, 1.0, smooth(seg(t, a, wi)))
    c.drawPaint(P((.006, .007, .009))); s = lerp(1.0, .54, q) * lerp(1, .93, q2)
    if q > 0: glow(c, W / 2, H / 2, 1250 * s, (.35, .45, .62), .22 * q)
    with xf(c, W / 2, H / 2, s, 0, px=W / 2, py=H / 2):
        c.save(); c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeWH(W, H), 26 * q, 26 * q), skia.ClipOp.kIntersect, True)
        with xf(c, W / 2, H / 2, z, 0, px=W / 2 + 60 * (z - 1), py=H / 2 + 200 * (z - 1)):
            _hill(c, t, cut=S(t, wl, wl + 1.3)); m = pulse(t, wi, T.s("h2") + 60, .5, .5) * (1 - S(t, ho + .8, ho + 1.8))
            if m > 0: k1, k2 = S(t, wi, wi + .6), S(t, he, he + .6); line(c, 1270 - 52 * k1, 880, 1270 + 52 * k1, 880, GOLD, m, 3); [line(c, 1270 + s_ * 52, 870, 1270 + s_ * 52, 890, GOLD, m * k1, 3) for s_ in (-1, 1)]; line(c, 1366, 848, 1366, 848 - 196 * k2, GOLD, m, 3) if k2 > 0 else None; [line(c, 1356, Y, 1376, Y, GOLD, m * k2, 3) for Y in (848, 652)]
        c.restore()
    if q > .2: r = skia.Rect.MakeXYWH(W / 2 - W * s / 2, H / 2 - H * s / 2, W * s, H * s); c.drawRRect(skia.RRect.MakeRectXY(r, 26 * s, 26 * s), P((.16, .175, .20), S(q, .2, .7), 5)); c.drawRRect(skia.RRect.MakeRectXY(r.makeOutset(13, 13), 26 * s + 13, 26 * s + 13), P((.075, .083, .098), S(q, .2, .7), 20))
_EARLIER = (("touch", .42), ("fingertips", .47), ("wholehouse", .62), ("beingwatched", .72), ("sealedcord", .90), ("mirrored", .30), ("heaviness", .97), ("besideyou", .80), ("privacy", .62))
@scene(T.s("h5") - .7, T.s("h6") + .2, .9, .9)
def allalong(c, t):
    """Every world you have looked into, since the first minute."""
    a, b = T.s("h5") - .7, T.s("h6") + .2; c.drawPaint(P((.006, .007, .009))); by = {s["name"]: s for s in _SC.SCENES}; z = lerp(1.10, 1.0, smooth(seg(t, a, b))); w = 530; h = w * 9 / 16; g = 34
    with xf(c, W / 2, H / 2, z, 0, px=W / 2, py=H / 2):
        for i, (n, u) in enumerate(_EARLIER):
            k = S(t, a + .2 + .16 * i, a + .8 + .16 * i); x = W / 2 + (i % 3 - 1) * (w + g) - w / 2; y = H / 2 + (i // 3 - 1) * (h + g) - h / 2
            if k <= 0 or n not in by: continue
            s = by[n]; tt = s["a"] + (s["b"] - s["a"]) * u + (t - a) * .8; q = _E.CLOCK[0]; _E.CLOCK[0] = tt; c.save(); r = skia.Rect.MakeXYWH(x, y, w, h); c.clipRRect(skia.RRect.MakeRectXY(r, 7, 7), skia.ClipOp.kIntersect, True); c.translate(x, y); c.scale(w / W, w / W); m = c.getSaveCount(); s["fn"](c, tt); c.restoreToCount(m); c.restore(); _E.CLOCK[0] = q; c.drawRect(r, P((.006, .007, .009), 1 - k * .92)); c.drawRRect(skia.RRect.MakeRectXY(r, 7, 7), P((.20, .22, .25), k, 2))
_EN = T.dur - 1.4
@scene(T.s("h6") - .6, T.e("h7") + 6.2, 1.0, 1.6)
def wave(c, t):
    a, b = T.s("h6") - .6, T.e("h7") + 6.2; lk = T.w("h7", "looks") - .5; wv = T.w("h7", "wave") - .1; z = lerp(1.0, 2.55, smoother(seg(t, a + .8, wv + .6))); face = seg(t, lk, lk + 1.3); wvk = seg(t, wv + 1.1, wv + 1.9) * (1 - seg(t, wv + 4.0, wv + 4.9)); nb_ = T.w("h6", "nobody") - .3
    with xf(c, lerp(W / 2, W / 2, 1), H / 2, z, 0, px=lerp(W / 2, 1265, smoother(seg(t, a + .8, wv + .6))), py=lerp(H / 2, 742, smoother(seg(t, a + .8, wv + .6)))): _hill(c, t, cut=1 - S(t, a + .3, a + 1.6), face=face, wave=wvk, up=1)
_CRED = [("Narration", "AI-generated synthetic voice (Qwen3-TTS)"), ("Music and sound", "original, made for this film · piano samples, FreePats (CC0)"), ("After", "“Flatland”, Edwin A. Abbott, 1884"), ("Four dimensions", "every shape, slice and knot is computed, not drawn · orbits follow an inverse-cube law"), ("Human figures", "MakeHuman body model (CC0) · motion data mocap.cs.cmu.edu, funded by NSF EIA-0196217"), ("Stars and maps", "HYG catalogue · NASA Deep Star Maps 2020 · Natural Earth"), ("Real, and not", "the mathematics and the measurements are real · the visitors are imagined")]
@scene(T.e("h7") + 5.4, T.dur, 1.4, .02)
def credits(c, t):
    a = T.e("h7") + 5.4; out = 1 - S(t, _EN - .2, T.dur - .15); c.drawPaint(P((.010, .012, .016))); tesseract(c, 1480, 540, 165, t - a + 3, out * S(t, a + .5, a + 2.2), w=2.6); reveal(c, "The Fourth Direction", 150, 240, t, a + 1.0, _EN, 74, 200, INK, 1, "l", track=.03, stag=.04, dur=1.2)
    for i, (k_, v) in enumerate(_CRED): yy = 350 + i * 76; label(c, k_, 153, yy, t, a + 1.9 + i * .12, _EN, 14, INK, .55, "l"); reveal(c, v, 152, yy + 29, t, a + 2.0 + i * .12, _EN, 19, 400, INK, .92, "l", stag=.005)
