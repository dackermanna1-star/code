"""Original score and sound design for Everyone's Gone.
Two ideas: the hum of other people, which is there from the first second and stops; and a call, two falling notes that go unanswered until the last minute."""
import os, sys; os.environ.setdefault("FILM", "gone"); sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "src")); import film
from compose import *; from compose import run
import compose, synth
CH.update(E=[40, 47, 56, 59, 64], Cmaj=[36, 48, 55, 59, 64], Gb=[47, 50, 55, 62, 67], Ds=[38, 50, 57, 62, 66], Emlow=[28, 40, 47, 52, 59], hollow=[40, 47, 52, 59], B=[35, 47, 54, 59, 63], Am7=[45, 52, 55, 60, 64])
TH = [(0, 67), (1, 64, .85), (4, 67), (5, 64, .85), (6, 66, .8), (7, 67, .95), (8, 71, 1.05), (11, 69, .9), (12, 67, .8), (13, 64, .8)]
LHB = [(0, 40, .8), (2, 47, .5), (4, 36, .8), (6, 43, .5), (8, 43, .75), (10, 50, .5), (12, 38, .75), (14, 45, .5)]
def tune(t, beat=.70, vel=.36, g=-7, bellg=.25, lh=True, up=0, seed=1): pno(t, [(b, m + up, *v) for b, m, *v in TH], beat, vel, g, .55, bellg, seed=seed); pno(t, LHB, beat, vel * .9, g - 1, .5, seed=seed + 1) if lh else None
def call(t, g=-8, vel=.36, up=0, beat=.55, bellg=.3, seed=3): pno(t, [(0, 67 + up), (1, 64 + up, .8)], beat, vel, g, .8, bellg, seed=seed)
def voice_call(t, g=-9, up=12, n=1, gap=2.4):                                                  # the same two notes, blown, with the echo of an empty street
    for k in range(n):
        for i, (d, q) in enumerate(((0, 1), (.62, .42), (1.27, .20), (1.95, .09))): [M.add(t + k * gap + d + j * .36, recorder(m + up, .34 + .2 * j, .5) * q, db(g), .7) for j, m in enumerate((67, 64))]
def _smp(f): return synth._sample(os.path.join(synth.SMP, f))
def bark(t, p=1.0, pan=.5, g=-14, far=.6, send=.6):
    y = _smp("bark.flac")[:, 0]; n = int(len(y) / p); y = np.interp(np.arange(n) * p, np.arange(len(y)), y); y = signal.sosfilt(signal.butter(2, max(500, 5200 * (1 - far)), fs=SR, output="sos"), y); a = pan * math.pi / 2; X.add(t, np.stack([y * math.cos(a), y * math.sin(a)], 1), db(g), send, 1 - .55 * far)
def step(t, g=-15, f=58): X.add(t, drum(f, 1, .10, .16) * .8 + np.pad(drum(f * 1.7, .3, .05, .3), ((0, 0), (0, 0))), db(g), .35)
def traffic(dur, g=1.0):
    n = int(dur * SR); x = pink(n); svf(x, slow(n, .5, 180, 420), .7); r = rng(); t0 = 0
    while t0 < dur - 4: y = whoosh(3.6, 120, 520, .35, .5, .8); i = int(t0 * SR); k = min(len(y), n - i); x[i:i + k] += y[:k]; t0 += r.exponential(2.2) + .5
    return x * .6 * g
def tone(f, dur, a=.02, r=.03, h=0.0): n = int(dur * SR); t = np.arange(n) / SR; x = np.sin(2 * np.pi * f * t) + h * np.sign(np.sin(2 * np.pi * f * t)); return np.repeat((x * env(n, a, r))[:, None], 2, 1) * .2
def pan2(y, p): return y * np.array([math.cos(p * math.pi / 2), math.sin(p * math.pi / 2)]) * 1.3
def powerdown(dur=2.2, f=100): n = int(dur * SR); u = np.linspace(0, 1, n); ff = f * (1 - .82 * u ** 1.4); p = 2 * np.pi * np.cumsum(ff) / SR; x = (np.sin(p) + .5 * np.sin(2 * p) + .25 * np.sin(4 * p) + .12 * np.sin(7 * p)) * (1 - u) ** 1.3; return np.repeat((x * env(n, .01, .1))[:, None], 2, 1) * .22
def thunder(dur=6.0): n = int(dur * SR); x = noise(n); t = np.arange(n) / SR; svf(x, 60 + 900 * np.exp(-t / .25) + 120 * np.exp(-t / 1.5), .7); return x * (np.exp(-t / 1.7) * np.minimum(1, t / .02) * slow(n, 3, .4, 1.2))[:, None] * 1.6
def waves(dur): n = int(dur * SR); x = pink(n); svf(x, slow(n, .3, 500, 1500), .6); t = np.arange(n) / SR; return x * (.35 + .65 * np.maximum(0, np.sin(2 * np.pi * t / 7.3)) ** 1.5)[:, None] * .5
def static(dur): n = int(dur * SR); x = noise(n); svf(x, slow(n, 2, 1400, 3200), .9, 1); return x * slow(n, 3, .4, 1.1)[:, None] * .5
def card(t0, t1, steps, chord="Emlow"):
    hit(t0 + .45, -5, 28); M.add(t0 + .2, pad(CH[chord], t1 - t0 + 1.0, 560, .6, 2.4), db(-10), .6); [step(t0 + .9 + s_, -13) for s_ in steps]; call(t0 + 1.7, -8, .40)
def lofi(y): z = signal.sosfilt(signal.butter(2, [240, 3400], "band", fs=SR, output="sos"), y, axis=0); return z * 1.5

def p00():
    """the hum, and the silence after it"""
    z0 = s("c5"); gone = e("c6") - .55; c3 = s("c3")
    y = hum(z0 + 2.2); t = np.arange(len(y)) / SR; lv = np.interp(t, [0, 2.5, c3 + 4, w("c3", "half") + .5, z0, z0 + 1.9], [0, 1, 1, .45, .40, 0])[:, None]; X.add(0, y * lv, db(-12), .06); y = traffic(z0 + 2.0); X.add(0, y * np.interp(np.arange(len(y)) / SR, [0, 3, w("c2", "Engines"), c3 + 3, w("c3", "half"), z0, z0 + 1.6], [0, .4, 1, 1, .4, .3, 0])[:, None], db(-15), .12)
    fx(w("c2", "Elevators") + .1, bell(84, 1.6), -22, .5); [step(w("c2", "Footsteps") + .1 + i * .52, -12, 62 - 3 * (i % 2)) for i in range(12)]; r = np.random.default_rng(3); a, b = w("c2", "Eight"), c3; [step(a + (b - a) * u, -21 - 6 * r.random(), r.uniform(46, 80)) for u in np.sort(r.random(46) ** .7)]
    prog(w("c2", "Eight") - .2, z0, ["Em", "Cmaj", "G", "Ds", "Em", "Cmaj"], -13, 720, 3, 2.6, airy=.25); tune(c3 + 1.6, .78, .30, -10, .2)
    a = s("c6") - .4; amb(birds, a, gone, -17, .8, .02, .3, rate=.6); amb(traffic, a, gone, -20, .8, .02); fx(gone, tick(700, 1, .03), -14, .5); st = s("c7"); hit(e("c7") + 1.2, -4, 28); tt = e("c7") + 1.2; prog(tt, s("r1") - .3, ["Em", "Cmaj"], -8, 1100, 1.2, 3.0, airy=.5); M.add(tt, strings([52, 59, 64, 67], 6.4, 2000, 1.6, 2.6), db(-16), .6); call(tt + .9, -5, .46, 0, .75, .5); call(tt + 4.2, -8, .34, 0, .75, .4)
def p01():
    """rules"""
    a, b, z = s("r1"), s("r2"), s("r3"); prog(a, z, ["Em", "Am7"], -14, 560, 1.6, 2.4); k = w("r2", "kettle") - 1.2; amb(static, k - 1.5, z + .2, -25, 1.8, .8); n = 2.6; y = np.concatenate([tone(1800 + 260 * u, .1, .0, .0) * u for u in np.linspace(0, 1, 26)]); t_ = np.arange(int(3.2 * SR)) / SR; f = 1500 + 520 * np.minimum(1, t_ / 2.2); x = np.sin(2 * np.pi * np.cumsum(f * (1 + .004 * np.sin(2 * np.pi * 11 * t_))) / SR) * np.minimum(1, t_ / 2.4) ** 2 * np.minimum(1, (3.2 - t_) / .5); fx(k + .6, np.repeat(x[:, None], 2, 1) * .10, -13, .35)
    prog(z, e("r3") + 1.0, ["Cmaj", "G"], -12, 700, 1.2, 2.2, airy=.3); t0 = e("r3") + 1.0; card(t0, s("h1"), (0, .62, 1.22, 1.85, 2.5, 3.1)); amb(hum, t0, s("h1") + .2, -24, .5, .5)
def p02():
    """alarms, cars, trains"""
    a, zn = s("h1"), w("h2", "And", 1) - .5; r = np.random.default_rng(8)
    for j in range(16):
        t0 = a + .1 + (0 if j == 0 else .35 + 2.4 * r.random() ** .8); f = [1960, 1480, 2200, 1760, 2640][j % 5]; p = .5 if j == 0 else r.random(); st = w("h2", "stop") - .9 + 1.3 * r.random(); per = r.uniform(.92, 1.08); t = t0
        while t < st: [fx(t + i * .115, pan2(tone(f, .062, .002, .01, .25), p), (-20 if j == 0 else -27 - 4 * r.random()), .25) for i in range(4 if j % 2 == 0 else 2)]; t += per
    prog(w("h2", "stop"), s("h3"), ["Em", "Cmaj"], -13, 640, 1.8, 2.2, airy=.3); [fx(w("h2", "west") + .2 + k * .62, pan2(tone(1960, .05, .002, .01, .2), .75 - .11 * k), -25 - k * 1.3, .5) for k in range(7)]
    a, b, c_ = s("h3"), s("h4"), s("h5"); fx(a - .2, whoosh(3.4, 140, 900, 1, .45, .8), -13); amb(traffic, a - .2, b, -15, .4, 2.6); ostinato(a, b + 1, [52, None, 59, None, 55, None, 59, None], .22, -20, 2.2, (1, 2)); t = b
    k0 = w("h4", "brake") - .2; tt = b - .3; d = .16
    while tt < c_ - .4: fx(tt, drum(88, .5, .05, .5), -19, .2); fx(tt + .09, drum(80, .4, .05, .5), -20, .2); tt += .62 if tt < k0 else .62 * (1 + 1.6 * (tt - k0))
    amb(wind, b - .3, c_, -17, .8, 1.6, lo=160, hi=420, howl=0); fx(k0, whoosh(2.6, 900, 3400, .5, .25, 3), -24, .4); prog(b, c_, ["Am7", "Em"], -13, 700, 1.2, 2.4); fx(w("h4", "lets") + .6, tick(1100, 1, .02), -14)
def p03():
    """the sky"""
    a, b, c_, d = s("h5"), s("h6"), s("h7"), s("h8"); prog(a, c_, ["Cmaj", "G", "Ds", "Em"], -9.5, 1000, 1.6, 2.6, airy=.6); amb(wind, a, d, -23, 1.5, 2, lo=200, hi=600, howl=.1); y = pink(int((c_ - a) * SR)); svf(y, 190, .7); X.add(a, y * env(len(y), 3, 3)[:, None], db(-17), .1); ostinato(b, c_, [64, None, 71, None, 67, None, 71, None], .21, -21, 2.6, (2, 1.5)); tune(b + .6, .66, .30, -11, .3, lh=False)
    vis = w("h7", "Athens", 1) - .3; prog(c_, vis, ["Em", "Am7", "Em"], -12, 560, 1.4, 2.0); fx(w("h7", "lost") - .2, whoosh(2.4, 300, 2600, .8, .2), -19, .5); amb(static, w("h7", "passed") - .5, vis, -33, 1, 1); ostinato(vis, d - .4, [64, 67, 71, 66, 64, 67, 72, 66], .26, -17, 2.2, (1, 2.6)); prog(vis, d, ["hollow", "Cmaj", "hollow", "Am7"], -12, 520, 1.6, 3); [fx(q, tone(480, .22, .01, .08), -27, .8) for q in np.arange(w("h7", "circled"), d - .6, 1.55)]
    prog(d, s("y1") + .2, ["Em", "Cmaj"], -11, 640, 1.8, 3, airy=.7); call(w("h8", "century") + .3, -8, .32)
def p04():
    """nobody answers"""
    a, b, c_ = s("y1"), s("y2"), s("y3"); amb(hum, a - .3, c_ - .4, -21, .8, 1.2); prog(a, b, ["Am7", "Em"], -14, 560, 1.2, 2.2); ri = w("y2", "rings") - .5; q = b + .4
    for i in range(6):
        t = q + i * 2.4
        if t < c_ - 1.2: y = tone(425, 1.0, .02, .05); fx(t, signal.sosfilt(signal.butter(2, [300, 2800], "band", fs=SR, output="sos"), y, axis=0), -17 if t < ri + 2 else -22, .15)
    prog(b, c_, ["Cmaj", "Am7", "Em"], -14, 560, 1.4, 2.4); pno(w("y2", "mother"), [(0, 64), (1.6, 67), (3.2, 71)], .72, .26, -11, .6, .2)
    sh = w("y3", "shout") - .1; amb(wind, c_ - .3, s("p1"), -21, 1, 2, lo=200, hi=520, howl=.12); voice_call(sh + .35, -7, 0); voice_call(w("y3", "carries") + .5, -9, 0); t0 = e("y3") + 1.0; card(t0, s("p1"), (0, .6, 1.2, 1.8, 2.9))
def p05():
    """the grid"""
    a, b, c_, d = s("p1"), s("p3"), w("p4", "The"), s("p5"); amb(hum, a, d, -21, 1, 1.5); bed = pink(int((b - a) * SR)); svf(bed, 130, .8); X.add(a, bed * env(len(bed), 1, 1.2)[:, None], db(-17), .1); el = w("p1", "Don't"); fx(el - .1, bell(79, 1.8), -17, .5); fx(el + .25, bell(75, 1.8), -18, .5); hit(e("p1") + .1, -7, 28); fx(e("p1") + .1, drum(150, .8, .08, 1), -12, .5); fx(w("p2", "go") + .3, powerdown(1.8, 120), -13, .4); prog(a, b, ["hollow"], -14, 480, 1.4, 2.4)
    ostinato(b, c_ + 1.0, [52, 59, 64, 59, 55, 59, 64, 59], .20, -17, 2.8, (1.5, 1.2)); ostinato(b + .1, c_, [76, None, 71, None, 79, None, 71, None], .20, -22, 3.2, (2, .8)); prog(b, c_, ["Em", "Cmaj", "Am7", "Ds"], -11.5, 820, 1.4, 1.8, airy=.2); pw = w("p4", "power")
    for i in range(9): t = pw + .2 + (d - pw - .8) * (i / 9) ** .8; fx(t, tick(620, 1, .03), -13 - .3 * i, .5); fx(t, drum(64 - 2 * i, .8, .16, .3), -13, .4); fx(t, powerdown(1.5, 150 - 9 * i), -21, .4)
    prog(c_, d, ["hollow", "Am7"], -13, 520, .8, 2.2); g = w("p5", "guess") - .2; ticks(np.arange(d + .5, s("p6") - .5, .5), -22, 2600); prog(d, s("p6"), ["Am7", "B"], -13, 600, 1.2, 1.8); low(g, s("p6"), 35, -16)
def p06():
    """dark, and then the stars"""
    a, b, c_ = s("p6"), s("p7"), s("p8"); dk = w("p6", "dark") - .1; amb(hum, a - .3, dk + .4, -16, .3, .5); fx(dk, powerdown(3.2, 100), -8, .5); hit(dk, -5, 28); r = np.random.default_rng(5); [fx(t, powerdown(1.2 + r.random(), r.uniform(70, 190)), -22 - 4 * r.random(), .6) for t in np.sort(r.uniform(dk + .8, b + 1.5, 13))]; [fx(t, tick(900, 1, .02, r.random()), -20, .5) for t in r.uniform(dk + .8, b + 1.5, 15)]
    prog(dk + .3, b, ["Emlow"], -12, 420, 1.5, 2.6); so = w("p7", "So") - .3; prog(b, so, ["Em"], -14, 520, 1, 1.8); prog(so, c_, ["Cmaj", "G"], -11.5, 800, 1.2, 2.4, airy=.5); amb(river, so, c_, -24, 1, 1.4); pno(so + .4, [(0, 71), (1, 67, .8), (3, 72, .9), (4, 67, .8), (6, 69), (7, 64, .7)], .60, .26, -10, .7, .5)
    st = w("p8", "there") - .2; prog(c_, st, ["Am7"], -13, 560, 1, 1.6); amb(crickets, c_, s("p9"), -24, 1.5, 1.5); prog(st, s("p9") + .3, ["Cmaj", "Ds"], -6.5, 1300, 1.0, 3.4, airy=.8, sweep=.3); M.add(st, strings([60, 64, 67, 71], 5.0, 2300, 1.2, 2.6), db(-14), .7); [fx(st + .2 + 3.4 * r.random() ** 1.3, bell(r.choice([83, 86, 88, 91, 95]), 3, r.random()), -27, .8) for _ in range(16)]
    a, mw = s("p9"), w("p10", "Milky") - .3; eq = w("p9", "earthquake") - .1; y = pink(int(2.6 * SR)); svf(y, 75, .9); fx(eq - .2, y * env(len(y), .3, 1.6)[:, None], -6, .2); prog(a, mw, ["Em", "Am7", "Em"], -13.5, 560, 1.6, 2); ph = w("p9", "called") - .1; [fx(ph + i * .3, tone(425, .16, .01, .03), -24, .4) for i in range(5)]
    end = e("p10") + 2.3; prog(mw, end, ["G", "Cmaj", "Gb"], -5.5, 1400, .8, 3.2, airy=.9, sweep=.3); M.add(mw, strings([59, 62, 67, 71], end - mw, 2500, .9, 2.8), db(-13), .7); pno(mw + .2, [(0, 71, 1.1), (1, 67), (2, 74, 1.1), (3, 71), (5, 69, .9), (6, 67, .9)], .60, .44, -6, .7, .5); card(e("p10") + 2.2, s("w1"), (0, .58, 1.16, 1.74, 2.6, 3.2))
def p07():
    """practical"""
    a, b, c_, d, f = s("w1"), s("w3"), s("w4"), s("w5"), s("w6"); pat = [55, None, 62, 59, None, 62, 67, None]; ostinato(a, b, pat, .19, -15.5, 3.4, (.3, 1), dec=.18); ostinato(a + .8, b, [43, None, None, None, 50, None, None, None], .19, -14, 2, (.3, 1), dec=.3); co = w("w2", "cough"); y = river(max(1.2, co - s("w2") - 1)); fx(s("w2") + .6, y * env(len(y), .3, .2)[:, None], -18, .15); [fx(co + q, drum(95, .7, .06, 1.2), -13, .3) for q in (0, .22, .36, .8)]; [fx(co + .3 + q, drop(700 + 90 * i, 1, .5), -17, .5) for i, q in enumerate((0, .5, 1.3, 2.4, 3.8))]
    wh = w("w3", "water", 1) - .2; prog(b, c_, ["Cmaj", "G"], -12, 800, 1.2, 2.2, airy=.3); fx(wh, river(2.4) * env(int(2.4 * SR), .5, .8)[:, None], -19, .3); pno(wh, [(0, 67), (.5, 71), (1, 74), (2, 79, .8)], .5, .36, -8, .6, .4)
    pat2 = [55, 62, 59, 62, 52, 62, 59, 62, 48, 60, 55, 60, 50, 57, 54, 57]; ostinato(c_, f - .1, pat2, .185, -15, 3.2, (.6, .05), dec=.2); prog(c_, f - .1, ["G", "Em", "Cmaj", "Ds"] * 2, -14, 760, .8, 1.0); pno(c_ + .74, [(0, 74), (1, 71, .8), (1.5, 72, .8), (2, 74), (3, 79), (5, 78, .8), (6, 74, .8), (8, 76), (9, 72, .8), (9.5, 74, .8), (10, 76), (11, 72)], .74, .32, -10, .4, .3); ff = w("w4", "fifty-five") - .6; ticks([ff + .032 * i for i in range(55)], -24, 2700)
    fr = w("w6", "fridges") - .3; fx(f - .05, tick(700, 1, .03), -12); n = int((s("w7") - fr) * SR); t = np.arange(n) / SR; [fx(fr + .1, pan2(np.repeat((np.sin(2 * np.pi * np.cumsum(fq + 22 * slow(n, 2.5, -1, 1)) / SR) + .5 * np.sin(4 * np.pi * np.cumsum(fq + 22 * slow(n, 2.5, -1, 1)) / SR))[:, None] * (env(n, .3, .6) * slow(n, 1.6, 0, 1) ** 2)[:, None], 2, 1) * .12, p), -13, .2) for fq, p in ((185, .2), (214, .8), (160, .55))]; M.add(fr, pad([28, 34, 40], 2.2, 380, .2, 1.4), db(-12), .4)
def p08():
    """water below, reactors"""
    a, b, c_, d, f = s("w7"), s("w8"), w("w9", "When"), s("w11"), s("d1"); amb(river, a, b, -20, 1.2, 1.4); prog(a, b, ["Em", "Am7", "hollow"], -12, 560, 1.4, 2.0); dr = w("w7", "drown") - .4; fx(dr, whoosh(2.4, 90, 700, 1, .7, .8), -10, .5); low(dr, b, 28, -13); [step(a + 1.0 + i * .52, -19, 90) for i in range(int((dr - a - 1.2) / .52))]
    r = np.random.default_rng(4); prog(b, c_, ["hollow", "Am7"], -13, 520, 1, 1.8); t = b + .6
    while t < d: u = (t - b) / (d - b); fx(t, tick(4200, 1, .004, r.random()), -25 + 5 * u, .15); t += r.exponential(.42 * (1 - .82 * u)) + .012
    y = traffic(d - c_); X.add(c_, y * env(len(y), 1, 1)[:, None], db(-24), .1); [fx(q, drum(52, .8, .12, .2), -17, .3) for q in np.arange(c_, d - 1, .42)]; prog(c_, s("w10"), ["Em", "B"], -12, 560, 1.2, 1.8); prog(s("w10"), d, ["Am7", "B"], -11, 620, 1.0, 1.8, sweep=.3); low(s("w10"), d, 35, -14); ml = w("w10", "melt") - .2; fx(ml, whoosh(2.0, 100, 900, 1, .3), -13, .5); [fx(ml - 1.6 + i * .8, heart(.8), -14, .2) for i in range(4)]
    amb(wind, d - .2, f + .5, -13, 1.2, 1.8, lo=260, hi=900, howl=.35); prog(d, f - .4, ["Em"], -12, 520, 1, 2.6)
def p09():
    """dogs"""
    a, b, c_, d = s("d1"), s("d3"), s("d4"), s("d5"); r = np.random.default_rng(21); amb(wind, a, d, -28, 1, 2, lo=200, hi=420, howl=.1)
    dogs = [(.86, .2, .72, -17), (1.18, .8, .80, -19), (.74, .6, .88, -20), (1.42, .35, .85, -21), (1.0, .9, .93, -23), (1.25, .08, .93, -23)]
    for i, (p, pn, far, g) in enumerate(dogs):
        t = w("d1", "hear") + .9 + 1.4 * i * (i > 0) * .8
        while t < c_ + 3.0:
            for k in range(int(r.integers(1, 5))): bark(t + k * r.uniform(.34, .48), p * r.uniform(.96, 1.05), pn, g - (0 if t > b - .8 or t < s("d2") + 1.5 else 3), far, .75)
            t += r.uniform(2.6, 5.6)
    wt = w("d3", "waiting") - .4; prog(b, wt, ["Em", "Am7"], -14, 520, 1.4, 2); prog(wt, d - .2, ["Cmaj", "Em", "Am7", "B"], -11.5, 700, 1.4, 2.8, airy=.3); pno(wt + .3, [(0, 67), (1, 64, .8), (4, 67, .9), (5, 64, .7)], .72, .30, -8, .7, .3); amb(rain, c_ - .2, d - .3, -27, 1.2, 1.2) if False else None
    op = w("d5", "open"); end = e("d5") + 3.7; [bark(op - 1.1 + q, .92, .58, -15, .55, .4) for q in (0, .42)]; fx(op - .1, tick(520, 1, .05), -11, .4); fx(op, whoosh(.9, 160, 700, 1, .4), -17); [fx(op + 1.45 + i * .085, tick(1700, 1, .006, .6 - .02 * i), -21, .2) for i in range(12)]; prog(op, end, ["G", "Cmaj", "Gb"], -7, 1200, .7, 3.0, airy=.5); M.add(op + .1, strings([59, 62, 67, 71], end - op, 2200, 1.0, 2.6), db(-14), .6); pno(op + .5, [(0, 67), (1, 71), (2, 74, 1.1), (4, 72), (5, 71), (6, 67, .9), (8, 69, .8), (9, 71, .9)], .58, .42, -6, .6, .5)
    card(end - .1, s("m1"), (0, .60, 1.2, 1.8, 2.4, 3.0, .27, .46, .87, 1.06, 1.47, 1.66, 2.07, 2.26, 2.67, 2.86))
def p10():
    """routine, stale gasoline, a record player, and something small"""
    a, b, c_ = s("m1"), s("m2"), s("m3"); walk = [55, 59, 62, 59, 57, 60, 64, 60]; bi = w("m2", "bicycle") - 1.4; fl = w("m2", "fail") - .5; ostinato(a, fl, walk, .24, -16, 3.0, (1, 1.2)); prog(a, fl, ["G", "Am7", "Cmaj", "Ds"], -12, 820, 1.4, 2, airy=.25); amb(birds, a, b, -24, 1, 1, .3, rate=.5); [step(a + .3 + i * .5, -22, 95) for i in range(int((b - a - .4) / .5))]
    n = int((fl + 3.0 - b) * SR); t = np.arange(n) / SR; k = np.clip((t - (fl - b)) / 3.0, 0, 1); f = 66 * (1 - .75 * k) * (1 + .10 * np.sin(2 * np.pi * 3.7 * t) * (k > 0)); p = 2 * np.pi * np.cumsum(f) / SR; eng = (np.sin(p) + .6 * np.sin(2 * p + .4) + .35 * np.sin(3 * p) + .2 * np.sin(5 * p)) * (1 - k) ** .6 * (1 - .7 * (np.sin(2 * np.pi * 2.9 * t) > .3) * (k > .02)); fx(b - .2, np.repeat((eng * env(n, .8, .2))[:, None], 2, 1) * .12, -13, .1)
    prog(fl + 1.4, c_, ["Em", "Cmaj"], -13, 640, 1.2, 2); [fx(q, tick(5200, 1, .003, .5 + .3 * math.sin(q)), -27, .1) for q in np.arange(bi, c_, .085)]; so = w("m3", "So") - .2; mu = w("m3", "music") - .4; prog(c_, so + .4, ["G", "Cmaj"], -10, 1050, 1.2, 2, airy=.5)
    z = s("m4") + .15; L_ = z - so; n = int((L_ + 6) * SR); rec = np.zeros((n, 2)); beat = .56                                                          # a waltz on an old record
    def put(tt, y, g): i = int(tt * SR); k_ = min(len(y), n - i); rec[i:i + k_] += y[:k_] * g if k_ > 0 else 0
    bars = [(43, 59, 62), (48, 60, 64), (50, 60, 66), (43, 59, 62), (52, 59, 64), (48, 60, 64), (50, 57, 66), (43, 59, 62)]; mel = [(0, 71), (2, 74), (3, 76), (5, 72), (6, 74), (8, 69), (9, 71), (12, 67), (14, 71), (15, 76), (17, 79), (18, 78), (20, 74), (21, 79)]; t0 = max(.3, mu - so - 6 * beat)
    for i in range(int((L_ - t0) / (3 * beat)) + 1): x_ = bars[i % 8]; put(t0 + i * 3 * beat, piano(x_[0], .42, 3), .9); [put(t0 + (i * 3 + q) * beat, piano(m, .28, 1.2), .7) for q in (1, 2) for m in x_[1:]]
    [put(t0 + q * beat, piano(m, .46, 3), 1.0) for q, m in mel if t0 + q * beat < L_]
    rec = lofi(rec[:int(L_ * SR)]); r = np.random.default_rng(6); crk = np.zeros(len(rec)); ix = r.integers(0, len(rec) - 60, int(L_ * 16)); crk[ix] = r.normal(0, .10, len(ix)); crk = signal.lfilter([1], [1, -.72], crk); rec += crk[:, None] * .5; rec *= env(len(rec), .5, .02)[:, None]; M.add(so, rec, db(-7), .25); fx(z, whoosh(.5, 900, 3200, 1, .3, 3), -15, .2)      # the needle comes off
    a, b, c_, d = s("m4"), s("m5"), s("m6"), s("m7"); sm = w("m4", "small") - .2; low(a, b, 28, -14); [fx(q, heart(.9), -11, .2) for q in np.arange(sm, b + 1, 1.05)]; M.add(sm + .2, bell(88, 3), db(-15), .7); prog(b, c_, ["Em", "Am7"], -14, 520, 1.4, 2); [fx(q, tone(990, .075, .004, .02), -25, .3) for q in np.arange(b + 7.2, w("m6", "two") + .9, .98)]
    tw = w("m6", "two"); pno(tw + .1, [(0, 67), (1, 64, .85)], .62, .40, -7, .9, .4); prog(tw, d, ["Emlow"], -13, 460, .8, 2); [pno(w("m7", q) - .1, [(0, m, .8)], .5, .34, -10, .7, .4) for q, m in (("tooth", 71), ("nail", 67), ("staircase", 64))]; prog(w("m7", "Almost"), s("s1") - .3, ["Am7", "Em"], -12.5, 620, 1.2, 2.8, airy=.2)
def p11():
    """the quiet"""
    a, b, c_, d, z = s("s1"), s("s2"), s("s3"), s("s4"), s("t1"); fx(a + .3, tone(6100, b - a - .5, 1.2, 1.0), -45, .1); amb(waves, b - .5, c_ - .5, -15, 1.8, 2.0); amb(wind, b, c_, -26, 1.5, 2, lo=200, hi=500, howl=.1); prog(b, w("s2", "hardly"), ["Em", "G", "Am7", "Em"], -13, 620, 2, 2.4); M.add(w("s2", "alone"), recorder(76, 1.3, .4), db(-15), .8); M.add(w("s2", "alone") + 1.3, recorder(74, .7, .35), db(-15), .8); M.add(w("s2", "alone") + 2.0, recorder(71, 2.0, .35), db(-15), .8)
    ha = w("s2", "halves") - .2; pno(w("s2", "hardly"), [(0, 67), (1, 64), (3, 67, .8), (6, 67, .6)], .7, .32, -9, .8, .3); prog(w("s2", "hardly"), c_, ["Am7", "hollow"], -13, 540, 1.2, 2.4)
    amb(rain, c_ - .4, d - .2, -16, 1.4, 1.6); amb(wind, c_ - .3, d, -14, 1.2, 1.8, lo=260, hi=900, howl=.5); amb(waves, c_, d, -14, 1, 1.5); [fx(c_ + q, thunder(), g, .5) for q, g in ((2.0, -11), (9.6, -13), (17.0, -17))]; m = w("s3", "man") - .3; prog(c_, m, ["Em", "B"], -12, 520, 1.4, 1.2); M.add(m, air([64, 71, 76], d - m, 1.5, 2.5), db(-14), .8); prog(m, d, ["hollow", "Cmaj", "Am7"], -13, 560, 1.4, 2.4)
    iv = w("s4", "invent") - .4; prog(d, z - .8, ["Am7", "Cmaj"], -12, 640, 1.4, 3.0, airy=.3); [M.add(iv + i * .7, air([q], 4.2, 1.2, 2.4), db(-14), .8) for i, q in enumerate((64, 67, 71, 74))]; voice_call(iv + 1.0, -17, 0)
def p12():
    """the last one"""
    a, sm, b, c_, d, f, g_ = s("t1"), w("t2", "Somebody"), s("t3"), s("t4"), s("t5"), s("t6"), s("t7"); prog(a, sm - .3, ["Emlow"], -15, 420, 2, 2.6); M.add(sm, sub(40, 3.4, .05, 2.6), db(-11), .3); fx(sm, bell(76, 4), -16, .8)
    amb(birds, b, f, -22, 2, 2, .5, rate=.35); amb(crickets, b, g_, -26, 2, 2); amb(wind, b, g_, -28, 2, 2, lo=200, hi=420, howl=0); prog(b, c_, ["Em", "Am7", "Em"], -12.5, 560, 2, 2.6); kl = w("t3", "killed") - .4; low(kl, c_, 28, -13); r = np.random.default_rng(3); on = w("t3", "one") - .4; [fx(kl + (on - kl) * i / 25, tick(1500, 1, .014, r.random()), -25, .6) for i in range(25)]
    def solo(t, ns, g=-13): 
        for m, dd in ns: M.add(t, recorder(m, dd * 1.05, .42), db(g), .75); t += dd
    solo(on + .3, [(71, 1.2), (69, .6), (67, .8), (64, 2.2)]); prog(c_, d, ["Cmaj", "G", "Am7", "Em"], -13, 620, 1.6, 2.6); hs = w("t4", "built") - .2; ticks([hs + i * .05 for i in range(53)], -27, 1500); solo(w("t4", "deep") + .4, [(64, .9), (67, .9), (66, .5), (64, 2.4)])
    prog(d, f, ["G", "Cmaj", "Em", "Am7"], -12, 700, 1.6, 2.6, airy=.3); fe = w("t6", "feathers") - .8; prog(f, g_ - .3, ["Em", "Cmaj", "Am7"], -12, 600, 1.8, 3.2); M.add(fe, strings([60, 64, 67, 71], g_ - fe, 1700, 2.0, 3.0), db(-16), .7); solo(fe + .4, [(76, 1.3), (74, .7), (71, 1.0), (69, .8), (67, .8), (64, 2.8)], -12)
    en = w("t7", "end") - .4; prog(g_, en, ["Em"], -13, 520, 1.6, 2.4); fx(en, bell(76, 6), -13, .9); hit(en + .1, -12); bz = w("t7", "busy") - 1.4; amb(hum, bz, e("t7") + 2.0, -22, 2, 1.6); amb(traffic, bz, e("t7") + 2.0, -23, 2, 1.6); prog(en + .4, e("t7") + 2, ["hollow"], -13, 520, 2, 2.4); card(e("t7") + 1.9, s("q1"), (.2, 1.4, 2.6, 3.8), "hollow")
def p13():
    """is anybody there"""
    a, b, c_, d, f, g_ = s("q1"), s("q3"), s("q4"), s("q5"), s("q7"), s("f1"); prog(a, b, ["Em", "Cmaj"], -12.5, 620, 1.6, 2.2, airy=.3); on = w("q2", "one") - .3; [fx(t, bell(88 - 2 * (i % 3), 1.2, .2 + .6 * ((i * .618) % 1)), -26, .6) for i, t in enumerate(np.arange(on, w("q2", "random") + .3, .30))]; [fx(q, tone(740, .9, .01, .8), -25, .8) for q in (a + .6, a + 3.2)]
    ostinato(b, d - .6, [52, 59, 64, 67, 66, 64, 59, 64], .22, -17.5, 2.8, (1.5, 2)); prog(b, d, ["Am7", "Em", "Cmaj", "B", "Em"], -12, 720, 1.4, 2.4); en = w("q4", "years"); ticks(np.concatenate([np.linspace(w("q4", "day"), en + .3, 70)]), -29, 2300)
    amb(flames, d, f, -27, 1.5, 2); bf = w("q6", "bonfire") - .4; prog(d, bf, ["G", "Cmaj"], -11.5, 760, 1.8, 2.4, airy=.5); tune(s("q6") - .2, .72, .30, -10, .4, lh=False); fx(bf, whoosh(1.4, 120, 900, 1, .35, .8), -13, .4); amb(flames, bf, g_ - .4, -11, .8, 1.8); amb(crickets, f, g_, -25, 1, 1.5); prog(bf, g_ - .3, ["Cmaj", "G", "Ds", "Em"], -9.5, 960, 1.2, 3, airy=.5); voice_call(e("q7") + .2, -12, 0)
def p14():
    """meanwhile"""
    a, b, c_, d, z = s("f1"), s("f2"), s("f3"), s("f4"), s("f5"); wi, bu, su, fi, gr, bs, br = [w("f2", q) for q in ("winter", "bursts", "summer", "fires", "grass", "bushes", "birch")]; prog(a, b, ["Em", "G"], -12, 700, 1.6, 2.2, airy=.3); amb(wind, wi - .6, su, -15, 1, 1, lo=300, hi=1100, howl=.4); [fx(bu + q, tick(2600 - 500 * i, 1, .02, .6), -12, .5) for i, q in enumerate((0, .06, .11))]; y = river(1.8); fx(bu + .1, y * env(len(y), .05, .8)[:, None], -14, .2); amb(flames, su, gr + .4, -11, .6, 1.2)
    ostinato(b, c_, [52, 59, 64, 59, 55, 59, 67, 59], .20, -17, 2.8, (2, 1.5), swell=lambda u: .4 + .7 * u); prog(b, gr - .4, ["Em", "Am7"], -12, 720, 1.4, 2); prog(gr - .4, c_, ["G", "Cmaj", "Gb"], -7.5, 1200, 1.2, 2.8, airy=.6, sweep=.4); M.add(gr, strings([59, 62, 67, 71], c_ - gr + .5, 2300, 1.6, 2.4), db(-14), .7); amb(birds, gr + .4, c_, -16, 1.5, 1.2, .4, rate=1.0); ostinato(gr, c_, [79, 74, 71, 74, 76, 72, 67, 72], .20, -21, 3, (1.5, 1.5))
    y = _smp("wolves.flac"); wo = w("f3", "wolves") - .4; k = min(len(y), int((d - wo + 1.0) * SR)); fx(wo - 1.2, y[:k] * env(k, .8, 2.2)[:, None], -11, .55); prog(c_, d, ["Em", "Am7", "Cmaj"], -12.5, 600, 1.4, 2.4); amb(wind, c_, d, -24, 1, 1.5, lo=240, hi=700, howl=.2)
    ln = w("f4", "One") - .5; amb(flames, d, z - .3, -20, 1, 1.5); amb(crickets, d, z, -27, 1, 1.5); prog(d, ln, ["Cmaj"], -12, 720, 1.4, 1.8, airy=.4); prog(ln, z + .2, ["Ds", "G"], -7.5, 1250, .8, 3.4, airy=.9, sweep=.3); fx(ln, whoosh(max(2.5, z - ln - .6), 200, 1500, 1, .55, .9), -15, .7); [fx(ln + .3 + i * .23, bell([91, 88, 86, 83, 79][i % 5], 3, .15 + .045 * i), -23, .9) for i in range(15)]
    lt, yo = w("f5", "last") - .2, w("f5", "yours") - .2; prog(z, yo, ["Em", "Am7", "hollow"], -13, 500, 1.6, 2.6); r = np.random.default_rng(9); [fx(t, tick(900, 1, .02, r.random()), -21, .6) for t in np.sort(r.uniform(z, lt, 12))]; fx(w("f5", "streetlight"), powerdown(1.8, 100), -14, .6); amb(flames, w("f5", "light"), s("e1") - .4, -20, 2, 1.4); prog(yo, s("e1") - .2, ["Cmaj"], -10, 760, .8, 3, airy=.5); call(yo + .4, -6, .36, 0, .7, .5)
def p15():
    """old, and everybody"""
    a, b, sb, c_, d = s("e1"), s("e2"), w("e2", "Somebody", 1) - .4, s("e3"), s("e4"); prog(a, b, ["G", "Em"], -11, 700, 1.6, 2.4, airy=.3); pno(a + .4, [(0, 67), (1, 64, .8), (3, 66, .7), (4, 67, .8)], .84, .28, -9, .7, .3); amb(wind, a, b, -26, 1, 1.5, lo=200, hi=500, howl=.1)
    prog(b, sb, ["Cmaj", "G", "Ds", "Em"], -8.5, 1000, 1.8, 2.4, airy=.6, sweep=.3); M.add(b + 1, strings([60, 64, 67, 72], sb - b, 2000, 2.2, 2.2), db(-15), .7); ns = w("e2", "noise") - .2; [fx(ns + q, tick(1300, 1, .02, .25), g, .3) for q, g in ((0, -14), (.16, -18), (.42, -16))]; amb(wind, sb, c_, -27, .8, 1.5, lo=240, hi=620, howl=.3)
    nt = w("e2", "it's"); prog(sb, nt, ["Am7"], -14, 500, .8, 1.6); prog(nt - .1, c_, ["G", "Cmaj"], -9.5, 860, .9, 3, airy=.4); [M.add(nt + .5 + q * .52, bell(m, 3.2, .5), db(-17), .6) for q, m in ((0, 79), (1, 76), (2, 79), (3, 76), (4, 78), (5, 79), (6, 83), (8, 79))]
    prog(c_, d, ["Em", "Cmaj", "Am7", "hollow"], -11, 680, 1.6, 2.8, airy=.3); [pno(w("e3", q) - .1, m, .22, .34, -9, .6, .4) for q, m in (("song", [(0, 67), (1, 71), (2, 74), (3, 79)]), ("recipe", [(0, 64), (1, 67), (2, 72), (3, 76)]), ("joke", [(0, 66), (1, 69), (2, 74), (3, 78)]))]; ho = w("e3", "holes"); [M.add(ho - .6 + i * .22, bell([79, 76, 74, 71, 67, 64][i % 6], 2, .3 + .07 * i), db(-22 - i), .8) for i in range(7)]
    ra, z = w("e4", "radio") - .4, s("e7"); fx(ra, tick(800, 1, .03), -12, .2); amb(static, ra + .05, s("e6") + .4, -29, .1, 1.6); prog(d, s("e6") + .3, ["Em", "Am7", "Em"], -14, 520, 1.4, 3.0); amb(hum, ra, z - .6, -29, .2, 1.4); low(z, s("e8") - .3, 40, -21, 1.5, 1.2)
def p16():
    """listen"""
    a, ls, tr, ft, b = e("e8"), s("e9"), w("e9", "traffic") - .3, w("e9", "footsteps") - .3, s("e10"); end = DUR; oh = e("e11")
    y = hum(end - a); t = np.arange(len(y)) / SR; X.add(a, y * np.interp(t, [0, ls - a, tr - a + 1, b - a, oh - a, oh - a + 8, end - a - 3, end - a], [0, .15, .7, 1, 1, .45, .35, 0])[:, None], db(-13), .06); y = traffic(end - ls); t = np.arange(len(y)) / SR; X.add(ls, y * np.interp(t, [0, tr - ls, tr - ls + 1.5, b - ls, oh - ls, oh - ls + 9, end - ls - 3, end - ls], [0, .1, 1, 1, .9, .35, .25, 0])[:, None], db(-12), .12); [step(ft + .5 + i * .52, -9 - .25 * i, 62 - 3 * (i % 2)) for i in range(18)]
    amb(birds, b, oh + 8, -21, 2, 4, .4, rate=.6); th = w("e10", "They're") - .4; prog(b - .2, th, ["Am7"], -12, 700, 1.2, 1.6, airy=.3); prog(th, oh + 3.4, ["G", "Cmaj", "Gb"], -5, 1400, 1.0, 3.6, airy=.8, sweep=.3); M.add(th + .2, strings([59, 62, 67, 71, 74], oh + 3 - th, 2500, 1.4, 3), db(-12), .7)
    q = oh + .5; call(q, -4, .46, 0, .62, .4); [M.add(q + 1.7 + j * .42, recorder(m, .5 + .5 * j, .5), db(-10), .6) for j, m in enumerate((79, 76))]; call(q + 3.3, -5, .42, 4, .62, .4); [M.add(q + 4.9 + j * .42, recorder(m, .5 + .6 * j, .5), db(-11), .6) for j, m in enumerate((83, 79))]                                # somebody answers
    c0 = oh + 6.8; prog(c0, end - 1.8, ["G", "Em", "Cmaj", "Ds", "G"], -9, 860, 1.6, 3.2, airy=.4); tune(c0 + .6, .72, .36, -6.5, .35, seed=9); [M.add(c0 + .6 + b_ * .72, recorder(m, .9 if m != 79 else 1.4, .36), db(-15), .7) for b_, m in ((2, 79), (3, 76), (9, 74), (10, 71), (14.2, 79), (15.2, 76))]
PARTS = [p00, p01, p02, p03, p04, p05, p06, p07, p08, p09, p10, p11, p12, p13, p14, p15, p16]
if __name__ == "__main__": run(PARTS)
