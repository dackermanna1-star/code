"""Getting old, everybody who ever lived, and the voice in the room."""
from kit import *
from kit import _sp, _xyz
from g6_alone import _YOU
import os, json
from film import HOME, BUILD
import engine as _E

# ============================================================ old
@scene(T.s("e1") - .5, T.s("e2") + .1, 1.2, 1.0)
def old(c, t):
    """Many years later: white hair, a stick, and a different dog."""
    a, b = T.s("e1") - .5, T.s("e2") + .1; L = land(); p = lpal("late", "dawn", .25); v = 46; x = v * (t - a); L.draw(c, p, cam=900 + x * .3, hor=640, t=t, sun=(1400, 400), near=False); n, f = p["near"], p["far"]; gy = 890
    c.drawPath(smooth_path([(-60, gy + 6), (420, gy - 10), (960, gy + 4), (1500, gy - 8), (1990, gy + 6), (1990, 1300), (-60, 1300)], True), P(mix(n, f, .10))); q = np.random.default_rng(4)
    for i in range(150): X = (q.uniform(0, 2300) - x) % 2300 - 150; h_ = q.uniform(14, 52); Y = gy + q.uniform(-6, 24); c.drawLine(X, Y, X + 7 * math.sin(t * 1.2 + X * .01) + 5, Y - h_, P(mix(n, f, q.uniform(.02, .22)), .95, 2.2))
    P0 = 760; rim = ((1, .78, .48), .75); J = person(c, P0, gy + 16, 300, mix(n, (0, 0, 0), .35), pose="walk", ph=gait(x, 300), gait_="walk", lean=.07, gaze=.02, top=mix(EMBER, (.45, .28, .20), .45), hairc=(.80, .79, .76), rim=rim); hx, hy = J["LeftHand"]; sx = P0 + 74 + 30 * math.sin(gait(x, 300)); c.drawLine(hx, hy - 4, sx, gy + 14, P((.26, .17, .11), 1, 5)); dog(c, 1010, gy + 18, 92, (.52, .39, .25), pose="walk", ph=dgait(x, 92), wag=.5, look=.05)

# ============================================================ everybody who has ever been born
_sr = np.random.default_rng(17); _SN = 15000; _SU, _SV, _SW, _SJ = _sr.random(_SN), _sr.normal(0, 1, _SN), _sr.random(_SN), _sr.random(_SN) ** 2
@scene(T.s("e2") - .5, T.w("e2", "Somebody", 1) - .2, .9, .9)
def everyone(c, t):
    a, b = T.s("e2") - .5, T.w("e2", "Somebody", 1) - .2; n1 = T.w("e2", "hundred") - .6; al = T.w("e2", "time") - .3; c.drawPaint(P((.014, .016, .021))); k = smoother(seg(t, a, n1 + 2.6)); hd = lerp(-.05, 1.42, k); u = (_SU * 1.12 + .018 * (t - a) * (.6 + .8 * _SW)) % 1.12; s = u + .30 * _SJ < hd; u = u[s]; w = 150 * (np.sin(np.pi * np.clip(u, 0, 1)) ** .6 * .85 + .15) * (1 - np.clip((u - .72) / .28, 0, 1) ** 1.6) + 2; X = -40 + 1640 * u; Y = 560 + 60 * np.sin(u * 5.2 + .4) * (1 - u) + _SV[s] * w * .62; Y += 7 * np.sin(t * .8 + X * .01 + _SW[s] * 6); W_ = _SW[s]
    for lo, hi, r, a_ in ((0, .55, 1.5, .42), (.55, .85, 2.2, .62), (.85, .97, 3.0, .85), (.97, 1, 4.4, 1)): q = (W_ >= lo) & (W_ < hi) & (u < 1); dots(c, np.stack([X[q], Y[q]], 1), r, mix((.75, .78, .82), GOLD, .45 * hi), a_)
    e = S(t, al, al + 1.2); ex, ey = 1600, 560; glow(c, ex, ey, 170, EMBER, .85 * e); circle(c, ex, ey, 7, mix(EMBER, GOLD, .3), e); text(c, "117,000,000,000", 120, 230, 100, 200, INK, S(t, n1, n1 + .8), "l", 0); label(c, "people ever born", 126, 280, t, n1 + .3, 1e9, 19, INK, .8, "l")

@scene(T.w("e2", "Somebody", 1) - .8, T.s("e3") + .1, .9, .9)
def gosleep(c, t):
    """Two people in the dark. One of them heard something."""
    a, b = T.w("e2", "Somebody", 1) - .8, T.s("e3") + .1; no = T.w("e2", "noise") - .3; go = T.w("e2", "Go") - .2; back = S(t, go + .2, go + 1.5); c.drawPaint(P(shader=rgrad((560, 360), 1300, [(.085, .11, .155), (.040, .052, .075), (.016, .020, .030)], [0, .5, 1]))); z = lerp(1.0, 1.06, seg(t, a, b)); gy = 900
    with xf(c, W / 2, 620, z, 0, px=W / 2, py=620):
        wx, wy, ww, wh = 300, 170, 360, 400; c.drawRect(skia.Rect.MakeXYWH(wx, wy, ww, wh), P(shader=lgrad((0, wy), (0, wy + wh), [(.10, .15, .25), (.24, .32, .42)]))); circle(c, wx + 250, wy + 96, 30, (.90, .93, .95)); glow(c, wx + 250, wy + 96, 260, (.6, .75, .95), .5); br = 14 * math.sin(t * 1.1) + 26 * math.sin(t * 9) * math.exp(-max(0, t - no) * 1.4) * (t > no); c.save(); c.clipRect(skia.Rect.MakeXYWH(wx, wy, ww, wh)); c.drawPath(smooth_path([(wx - 20, wy + 330), (wx + 90, wy + 250 + br * .4), (wx + 190, wy + 200 + br), (wx + 300, wy + 190 + br * 1.3)]), P((.045, .06, .085), 1, 9)); [circle(c, wx + 80 + i * 27, wy + 262 - i * 9 + br * i / 8 - 14 * h1(i), 11 + 6 * h1(i, 2), (.045, .06, .085)) for i in range(9)]; c.restore(); f = (.12, .145, .19); c.drawRect(skia.Rect.MakeXYWH(wx, wy, ww, wh), P(f, 1, 13, cap=False)); c.drawLine(wx + ww / 2, wy, wx + ww / 2, wy + wh, P(f, 1, 8)); c.drawPath(poly([(wx + 40, gy), (wx + ww + 30, gy), (wx + ww + 420, 1090), (wx + 260, 1090)], True), P((.55, .70, .92), .07)); c.drawRect(skia.Rect.MakeLTRB(-200, gy, W + 200, 1300), P((.030, .037, .052)))
        bx, bw, by = 700, 900, 690; wood = (.105, .085, .085); c.drawRoundRect(skia.Rect.MakeXYWH(bx + bw - 14, by - 190, 36, 400), 8, 8, P(wood)); c.drawRoundRect(skia.Rect.MakeXYWH(bx - 22, by + 20, 30, 190), 8, 8, P(wood)); c.drawRect(skia.Rect.MakeXYWH(bx, by + 98, bw, 60), P(wood)); c.drawRoundRect(skia.Rect.MakeXYWH(bx, by + 36, bw, 74), 16, 16, P((.33, .37, .44)))
        for i, (dx, col) in enumerate(((0, (.20, .165, .16)), (-26, (.155, .13, .135)))): c.drawRoundRect(skia.Rect.MakeXYWH(bx + bw - 230 + dx, by - 16 - 20 * i, 190, 60), 28, 28, P(mix((.44, .49, .57), (.26, .30, .37), i)))
        up = S(t, no + .1, no + .9) * (1 - back); k = S(t, go - .9, go + .1); hp = 720; hx, hy = bx + 512, by - 20
        def abed(x, y, ang, waist, **kw):
            """Someone in bed: (x, y) is the hips, ang how far they lie back (90: flat). Below the waist they are under the blanket."""
            c.save(); c.translate(x, y); c.rotate(ang)
            c.clipRect(skia.Rect.MakeLTRB(-600, -900, 600, waist))
            person(c, 0, hp * .53, hp, face=-1, form=.7, rim=((.55, .72, .95), .30), **kw); c.restore()
        abed(hx - 6, hy - 36, 88, -26, col=(.07, .08, .10), top=(.20, .24, .30), skin=(.165, .135, .13), pose="stand", pose2="bedreach", k2=k * (1 - S(t, go + .1, go + .95)), who="mman", seed=2.0)      # the one who was asleep, and a hand on a back
        c.drawPath(smooth_path([(bx + 14, by + 44), (bx + 40, by - 66), (bx + 100, by - 92), (bx + 300, by - 96 + 4 * math.sin(t * 1.4 + 1)), (bx + 500, by - 124 + 5 * math.sin(t * 1.4 + 1)), (bx + 640, by - 98), (bx + 690, by - 40), (bx + 700, by + 44)], True), P(shader=lgrad((0, by - 100), (0, by + 20), [(.235, .29, .38), (.12, .15, .21)])))
        abed(hx, hy, lerp(85, 13, up), 26, col=(.12, .11, .13), top=(.42, .24, .17), skin=(.185, .14, .13), pose="stand", who="mwoman", seed=1.0, gaze=.10 * up)            # the one who sat up
        q = smooth_path([(bx + 10, by + 42), (bx + 40, by - 6), (bx + 190, by - 26 + 4 * math.sin(t * 1.4)), (bx + 420, by - 50 + 5 * math.sin(t * 1.4)), (bx + 640, by - 48), (bx + 716, by - 14), (bx + 722, by + 44)], True)
        c.drawPath(q, P(shader=lgrad((0, by - 60), (0, by + 60), [(.30, .37, .48), (.16, .20, .275)]))); [c.drawPath(smooth_path([(bx + 80 + i * 130, by - 14 - 5 * i), (bx + 130 + i * 126, by + 8), (bx + 120 + i * 132, by + 40)]), P((.12, .155, .22), .7, 3)) for i in range(5)]
    ns = T.w("e2", "it's") - .3; reveal(c, "“It’s nothing.", 960, 210, t, ns, b - .2, 46, 300, INK, .95, "l"); reveal(c, "Go back to sleep.”", 960, 272, t, go - .1, b - .2, 46, 300, INK, .95, "l")

# ============================================================ the last copy
def _headpts():
    h = 2300; w_, h_ = 900, 900; sf = skia.Surface.MakeRasterN32Premul(w_, h_); k = sf.getCanvas(); q = CLOCKSAVE(); person(k, 420, h + 90, h, (1, 1, 1), pose="stand", face=1, turn=0.0, top=None, form=0, seed=1.0); _E.CLOCK[0] = q; a = sf.makeImageSnapshot().toarray()[..., 3].copy()
    for q in ([(-9, 330), (322, 330), (318, 372), (306, 424), (284, 468), (256, 512), (232, 560), (-9, 560)], [(900, 372), (489, 372), (497, 420), (512, 462), (536, 506), (572, 560), (900, 560)]): cv2.fillPoly(a, [np.array(q, np.int32)], 0)      # no hood, no collar: a neck running into the shoulders
    a = (cv2.GaussianBlur(a, (0, 0), 4.5) > 127).astype(np.uint8)
    cs = sorted(cv2.findContours(a, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=len)[-1][:, 0]; d = cv2.distanceTransform(a, cv2.DIST_L2, 5); r = np.random.default_rng(9); P_ = []; 
    ys, xs = np.nonzero(d > 13); o = r.permutation(len(ys)); g = np.zeros(a.shape, bool)
    for i in o[:60000]:
        y, x = ys[i], xs[i]
        if y > 818 or g[y, x]: continue
        P_.append((x, y)); g[max(0, y - 9):y + 10, max(0, x - 9):x + 10] = True
    return np.concatenate([[[len(cs), len(P_)]], cs, np.array(P_)]).astype(np.float32)
_HP = cached("gone_head4", _headpts); _nc = int(_HP[0, 0]); _HC, _HD = _HP[1:1 + _nc], _HP[1 + _nc:]
_HOLES = [(350, 190, 40), (478, 176, 34), (420, 290, 46), (318, 322, 30), (518, 306, 26), (404, 398, 28), (440, 540, 42), (560, 668, 38), (330, 640, 34)]
@scene(T.s("e3") - .5, T.s("e4") + .1, .9, .9)
def lastcopy(c, t):
    a, b = T.s("e3") - .5, T.s("e4") + .1; q = [T.w("e3", w) - .3 for w in ("song", "recipe", "joke")]; ho = T.w("e3", "holes") - 1.0; c.drawPaint(P((.018, .020, .026))); z = lerp(1.06, 1.12, seg(t, a, b)); fi = seg(t, a + .2, q[2] + 1.0); r_ = np.random.default_rng(2); od = r_.random(len(_HD)); ty = (np.arange(len(_HD)) * .618) % 1
    with xf(c, W / 2, 560, z, 0, px=430, py=470):
        ys = _HC[:, 1]; path = smooth_path([tuple(v) for v in _HC[::5]], True); c.save(); c.clipRect(skia.Rect.MakeLTRB(-400, -200, 1400, 830)); c.drawPath(path, P((.050, .056, .070))); c.drawPath(path, P(INK, .5, 1.8)); c.restore(); X = _HD.copy(); X[:, 0] += 1.8 * np.sin(t * .9 + od * 40); X[:, 1] += 1.8 * np.cos(t * .8 + od * 50); al = np.clip((fi - od * .92) / .06, 0, 1); hole = np.ones(len(X))
        for i, (hx, hy, hr) in enumerate(_HOLES): g = smooth(seg(t, ho + i * .16, ho + 1.2 + i * .16)); d = np.hypot(X[:, 0] - hx, X[:, 1] - hy); hole *= np.clip((d - hr * g) / 9, 0, 1) if g > 0 else 1; dd = np.maximum(d, 1); ps = np.clip(1 - d / (hr * 1.6), 0, 1) * g * 9; X[:, 0] += (X[:, 0] - hx) / dd * ps; X[:, 1] += (X[:, 1] - hy) / dd * ps
        al = al * hole; cols = (GOLD, EMBER, COLD)
        for k in range(3):
            m = (np.floor(ty * 3) == k) & (al > .5); hot = pulse(t, q[k], q[k] + 1.1, .25, .8); dots(c, X[m], 3.0 + 1.6 * hot, mix(mix((.62, .64, .68), cols[k], .35), cols[k], hot), .62 + .38 * hot)
    for w, s_, x, k in (("song", "every song", 230, 0), ("recipe", "every recipe", 230, 1), ("joke", "every joke", 230, 2)): reveal(c, s_, x, 420 + k * 72, t, q[k], b - .3, 40, 300, (GOLD, EMBER, COLD)[k], .95, "l")

# ============================================================ something left on
def radio(c, x, y, s, t, on=1.0, talk=0.0):
    with xf(c, x, y, s): 
        c.drawLine(118, -178, 236, -390, P((.52, .50, .47), 1, 4)); c.drawRoundRect(skia.Rect.MakeXYWH(-200, -190, 400, 190), 22, 22, P(shader=lgrad((-200, 0), (200, 0), [(.30, .17, .10), (.42, .235, .13), (.23, .13, .085)]))); c.drawRoundRect(skia.Rect.MakeXYWH(-184, -174, 368, 158), 12, 12, P((.085, .070, .062))); cx, cy = -92, -95; circle(c, cx, cy, 68, (.045, .038, .036)); [circle(c, cx, cy, r, (.32, .26, .20), .75, 2) for r in (16, 28, 40, 52, 63)]; circle(c, cx, cy, 12 + 5 * talk, (.36, .28, .21)); [circle(c, cx, cy, 70 + 60 * ((t * .8 + i / 3) % 1), GOLD, .55 * talk * (1 - (t * .8 + i / 3) % 1), 2) for i in range(3)]
        c.drawRoundRect(skia.Rect.MakeXYWH(2, -158, 162, 58), 6, 6, P(mix((.12, .10, .08), (1, .74, .36), .95 * on))); glow(c, 83, -129, 190, GOLD, .55 * on); [c.drawLine(14 + i * 11.6, -150, 14 + i * 11.6, -138 + 6 * (i % 4 == 0), P((.20, .10, .05), .9, 1.6)) for i in range(13)]; c.drawLine(106, -154, 106, -104, P((.80, .16, .08), 1, 3)); [(circle(c, q, -56, 22, (.40, .33, .26)), c.drawLine(q, -56, q + 12, -70, P((.10, .08, .07), 1, 3))) for q in (38, 126)]
def _env():
    """Loudness of the narration, 100 times a second (empty until it has been recorded)"""
    import subprocess, soundfile as sf
    for f in (BUILD + "/narration.flac", HOME + "/audio/narration.m4a"):
        if os.path.exists(f):
            y = np.frombuffer(subprocess.run(["ffmpeg", "-loglevel", "error", "-i", f, "-ac", "1", "-ar", "8000", "-f", "s16le", "-"], capture_output=True, check=True).stdout, np.int16).astype(np.float32) / 32768; n = len(y) // 80; return np.sqrt((y[:n * 80].reshape(n, 80) ** 2).mean(1)) / .16
    return None
@functools.lru_cache(1)
def _vo():
    v = _env()
    if v is not None: return v
    v = np.zeros(int(T.dur * 100) + 10); r = np.random.default_rng(1)
    for i in ("e4", "e5", "e6", "e7", "e8", "e9", "e10", "e11"):
        for w_, a_, b_ in T.d[i]["words"]: n = int((b_ - a_) * 100); v[int(a_ * 100):int(a_ * 100) + n] = np.sin(np.linspace(0, math.pi, n)) * r.uniform(.5, 1)
    return v
def voice(tt): v = _vo(); i = np.clip((np.asarray(tt) * 100).astype(int), 0, len(v) - 1); return np.clip(v[i], 0, 1.25)
@scene(T.s("e4") - .5, T.s("e7") - .7, 1.0, 1.1)
def lefton(c, t):
    a, b = T.s("e4") - .5, T.s("e7") - .7; ra = T.w("e4", "radio") - .5; kn = T.s("e5") - .2; six = T.s("e6"); on = S(t, ra, ra + .5); z = lerp(1.0, 1.34, smoother(seg(t, kn, six + 2.4))); fl = .97 + .03 * math.sin(t * 13)
    q = (z - 1) / .34; Z = lerp(1.0, 2.1, q); px, py = 1180, 690
    with xf(c, lerp(px, 1080, q), lerp(py, 600, q), Z, 0, px=px, py=py):
        gy = livingroom(c, t, .10 + .10 * on); lt = (1250, 660, 640, .95 * on * fl); tx, tw_, ty = 1090, 330, 722; [c.drawRect(skia.Rect.MakeXYWH(tx + v_, ty + 12, 11, gy + 22 - ty), P((.10, .070, .055))) for v_ in (18, tw_ - 29)]; c.drawRoundRect(skia.Rect.MakeXYWH(tx, ty, tw_, 15), 3, 3, P(shader=rgrad((1256, ty), 260, [mix((.12, .09, .07), (.58, .34, .17), on), (.13, .09, .07)]))); tk = float(voice(t)) if t > six - .1 else .35 * (.5 + .5 * math.sin(t * 5)); radio(c, 1250, ty, .46, t, on * fl, clamp(tk) * on); glow(c, 1250, ty - 60, 420, GOLD, .22 * on)
        person(c, 860, gy + 34, 430, (.045, .038, .040), pose="sit", light=lt, hairc=(.42, .40, .38)); dog(c, 610, gy + 40, 160, (.20, .145, .095), pose="lie", face=1, light=lt, look=.12 * on)
@scene(T.s("e7") - 1.1, T.s("e8") + .1, 1.0, .5)
def machine(c, t):
    """The voice you are hearing, drawn as it speaks."""
    a, b = T.s("e7") - 1.1, T.s("e8") + .1; c.drawPaint(P((.014, .016, .020))); n = 150; cx = W / 2; x = np.arange(-n, n + 1); tt = t - np.abs(x) * .022; v = voice(tt) * np.exp(-(np.abs(x) / 120.) ** 2) * (.72 + .28 * np.sin(np.abs(x) * 1.7) ** 2); m = S(t, T.w("e7", "machine") - 1.2, T.w("e7", "machine")); path = skia.Path()
    for xi, h in zip(x, v): h = max(1.2, h * 210); path.moveTo(cx + xi * 5.6, H / 2 - h); path.lineTo(cx + xi * 5.6, H / 2 + h)
    glow(c, cx, H / 2, 560, EMBER, .20 * float(voice(t))); c.drawPath(path, P(shader=lgrad((cx - n * 5.6, 0), (cx + n * 5.6, 0), [(EMBER, .0), (mix(INK, EMBER, .35 + .5 * m), .95), (EMBER, 0)]), w=2.8)); label(c, "AI-generated voice", cx, 880, t, T.w("e7", "machine") - .2, b - .3, 21, INK, .85); label(c, "narrated by Qwen3-TTS", cx, 916, t, T.w("e7", "machine") + .3, b - .3, 15, INK, .5)

# ============================================================ listen
_EN = T.dur - 1.4
@scene(T.s("e8") - .1, T.s("e10") + .1, .5, 1.0)
def listen(c, t):
    a, b = T.s("e8") - .1, T.s("e10") + .1; ls = T.s("e9"); tr, ft = T.w("e9", "traffic") - .3, T.w("e9", "footsteps") - .3; c.drawPaint(P((.014, .016, .020))); x = np.arange(0, W + 1, 3); v0 = lambda tt: np.where(tt < T.e("e8") + .2, 0, np.clip((tt - ls + .2) / 2.0, 0, 1) * .10 + np.clip((tt - tr) / 1.6, 0, 1) * .45 + np.clip((tt - ft - 1) / 4, 0, 1) * .35)
    trace(c, t, H / 2, 210, v0, 0, W, 260, INK, .9, 2.2, [ft + .5 + i * .52 for i in range(18)], 260); q = voice(t) * (1 - S(t, T.e("e8") - .2, T.e("e8") + .5))
    if q > .01: glow(c, W - 6, H / 2, 200, EMBER, .5 * float(q))

@scene(T.s("e10") - .6, T.dur, 1.3, .02)
def stillhere(c, t):
    """All the lights are still on."""
    a = T.s("e10") - .6; th = T.w("e10", "They're") - .4; e = T.e("e11"); k = smooth(seg(t, a, th + 3.0)); c.drawPaint(P((.010, .012, .017))); q = smoother(seg(t, e + 4.5, e + 9.0)); R = lerp(lerp(560, 470, S(t, a, e + 3)), 610, q); cx, cy = lerp(W / 2, 1620, q), lerp(H / 2, 600, q); rot = 9 - 3.2 * (t - a); tilt = 30; out = 1 - S(t, _EN - .2, T.dur - .15); d = np.degrees(np.arccos(np.clip(_NVV @ _y0, -1, 1))); on = np.clip((k * 215 - d) / 9, 0, 1) * (1 + .12 * np.sin(t * 5 + _tw)); earth(c, cx, cy, R, rot, tilt, out, .05); citylights(c, cx, cy, R, rot, tilt, on, out); x, y, z = place(*_YOU, cx, cy, R, rot, tilt); f = (1 - S(t, th + .5, th + 3)) * (z > 0); glow(c, x, y, 130, EMBER, .9 * f); circle(c, x, y, 4.5, mix(EMBER, GOLD, .4), f)
    t2 = e + 7.6; reveal(c, "Everyone’s Gone", 150, 300, t, t2, _EN, 84, 200, INK, 1, "l", track=.04, stag=.05, dur=1.3)
    for i, (k_, v) in enumerate(_CRED): yy = 400 + i * 64; label(c, k_, 153, yy, t, t2 + 1.2 + i * .12, _EN, 14, INK, .55, "l"); reveal(c, v, 152, yy + 27, t, t2 + 1.3 + i * .12, _EN, 19, 400, INK, .92, "l", stag=.005)
from kit import _NV as _NVV
_y0 = _xyz(np.array([_YOU[0]]), np.array([_YOU[1]]))[0]; _tw = np.arange(len(NB)) * 1.9
_CRED = [("Narration", "AI-generated synthetic voice (Qwen3-TTS)"), ("Music and sound", "original, made for this film · piano samples, FreePats (CC0)"), ("City lights", "town data from GeoNames, CC BY 4.0 · brightness is modelled"), ("Maps, power plants and stars", "Natural Earth · Wikidata · HYG catalogue · NASA Deep Star Maps 2020"), ("Human figures", "MakeHuman body model (CC0) · motion data mocap.cs.cmu.edu, funded by NSF EIA-0196217"), ("Animals", "silhouettes from PhyloPic · the dog was drawn for this film"), ("Animal sounds", "bark by Broadbeer (public domain) · wolves, National Park Service")]
