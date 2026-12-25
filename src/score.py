"""Original score and sound design, composed against the narration cues. Writes build/music.wav and build/sfx.wav (48 kHz stereo)."""
import sys, synth; from synth import *; from timeline import T
OUTD = os.path.join(ROOT, "build"); os.makedirs(OUTD, exist_ok=True); s, e, w = T.s, T.e, T.w; DUR = T.dur; N = int((DUR + 1) * SR)
class Bus:
    def __init__(b): b.d = np.zeros((N, 2), np.float32); b.r = np.zeros((N, 2), np.float32)
    def add(b, t, y, g=1.0, send=.3, dry=1.0):
        i = int(t * SR); j = 0
        if i < 0: j = -i; i = 0
        n = min(len(y) - j, N - i)
        if n <= 0: return
        z = (y[j:j + n] * g).astype(np.float32); b.d[i:i + n] += z * dry
        if send: b.r[i:i + n] += z * send
M, X = Bus(), Bus(); db = lambda q: 10 ** (q / 20)
CH = dict(Dm=[38, 45, 53, 57, 64], Bb=[34, 46, 53, 57, 62], F=[41, 48, 53, 60, 67], C=[36, 48, 55, 62, 64], Gm=[43, 50, 58, 62, 69], Am=[45, 52, 60, 64, 67], A=[33, 45, 52, 59, 62], Eb=[39, 46, 55, 58, 65], Dlow=[26, 38, 45, 50, 57], D=[38, 45, 54, 57, 64], G=[43, 50, 59, 62, 69], Bm=[35, 47, 54, 59, 66], Asus=[45, 52, 57, 62, 64], Em=[40, 47, 55, 59, 66], Dsus=[38, 45, 50, 57, 62], Bbl=[34, 41, 50, 57], cold=[38, 45, 51, 57], tense=[37, 44, 50, 57])

def prog(t0, t1, chords, g=-10, bright=800, atk=2.5, rel=4.0, send=.5, kind=pad, sweep=0, lap=1.5, up=0, airy=0.0, low=True):
    """Chords spread evenly over a stretch of time, overlapping."""
    n = len(chords); L = (t1 - t0) / n
    for i, c in enumerate(chords):
        nt = [q + up for q in (CH[c] if isinstance(c, str) else c)]; nt = nt if low else [q for q in nt if q > 47]; d = L + lap + rel
        kw = dict(sweep=sweep) if kind is pad else {}
        M.add(t0 + i * L - (0 if i == 0 else lap * .5), kind(nt, d, bright, atk if i == 0 else min(atk, lap + .6), rel, **kw), db(g), send)
        if airy: M.add(t0 + i * L, air([nt[-1] + 12, nt[-2] + 12], d, atk, rel), db(g) * airy, .7)
def pno(t, notes, beat=.62, vel=.42, g=-7, send=.45, bellg=.0, felt=1.0, seed=1):
    """notes: (beat position, midi or list, velocity scale)"""
    r = np.random.default_rng(seed)
    for q in notes:
        b, m, v = q if len(q) == 3 else (*q, 1.0); tt = t + b * beat + r.normal(0, .009)
        for j, k in enumerate(m if isinstance(m, (list, tuple)) else [m]):
            M.add(tt + j * .012, piano(k, float(np.clip(vel * v * r.uniform(.92, 1.08), .05, 1)), 9, felt), db(g), send)
            if bellg and k > 60: M.add(tt, bell(k, 4.5, r.uniform(.3, .7)), db(g) * bellg * v, .6)
# the ember theme: a small rising figure that keeps getting handed on
TH1 = [(0, 69), (1, 74, 1.05), (2, 72, .9), (3, 69, .85), (4, 65, .95), (5, 67, .9), (6, 69, 1), (9, 64, .75)]
TH2 = [(0, 69), (1, 74, 1.05), (2, 76, 1.0), (3, 77, 1.1), (4, 76, .95), (5, 72, .9), (6, 74, 1)]
LH = lambda a, b, c, d: [(0, a, .8), (0, a + 12, .6), (4, b, .8), (4, b + 12, .55), (8, c, .75), (8, c + 12, .55), (12, d, .75), (12, d + 12, .5)]
def theme(t, beat=.66, vel=.40, g=-7, bellg=.35, lh=True, two=False, tr=0, seed=1):
    a = [(b, m + tr, *v) for b, m, *v in TH1]; pno(t, a, beat, vel, g, .5, bellg, seed=seed)
    if two: pno(t + 12 * beat, [(b, m + tr, *v) for b, m, *v in TH2], beat, vel, g, .5, bellg, seed=seed + 1)
    if lh: pno(t, [(0, 50 + tr, .8), (2, 57 + tr, .55), (4, 46 + tr, .8), (6, 53 + tr, .55), (8, 48 + tr, .75), (10, 55 + tr, .5)], beat, vel, g - 1, .5, seed=seed + 2)
def ostinato(t0, t1, pat, step=.24, g=-17, bright=3.0, fade=(2, 2), send=.35, dec=.30, swell=None):
    t = t0; i = 0; r = np.random.default_rng(5)
    while t < t1:
        m = pat[i % len(pat)]; a = min(1, (t - t0) / max(.01, fade[0]), (t1 - t) / max(.01, fade[1])); u = (t - t0) / (t1 - t0); a *= swell(u) if swell else 1
        if m is not None and a > .01: M.add(t + r.normal(0, .004), pluck(m, 1.2, bright * (.7 + .5 * u), .5 + .34 * math.sin(i * 1.7), dec), db(g) * a * r.uniform(.85, 1.05), send)
        t += step; i += 1
def low(t0, t1, m, g=-13, atk=2, rel=3): M.add(t0, sub(m, t1 - t0, atk, rel), db(g), .12)
def hit(t, g=-5, m=None):
    M.add(t, boom(), db(g), .5)
    if m: M.add(t, sub(m, 6, .02, 4), db(g - 6), .2)
def amb(kind, t0, t1, g=-12, fi=1.5, fo=1.5, send=.10, **k): y = kind(max(.8, t1 - t0), **k); M_ = env(len(y), min(fi, (t1 - t0) / 2), min(fo, (t1 - t0) / 2))[:, None]; X.add(t0, y * M_, db(g), send)
def fx(t, y, g=-10, send=.35): X.add(t, y, db(g), send)
def ticks(ts, g=-20, f=3200, send=.3): [fx(t, tick(f * (1 + .06 * (i % 3)), 1, .010, .35 + .3 * ((i * .618) % 1)), g, send) for i, t in enumerate(ts)]

def chapter(t0, t1, lit):
    hit(t0 + .45, -4, 26); M.add(t0 + .2, pad(CH["Dlow"], t1 - t0 + 1.2, 620, .6, 2.6), db(-9), .6); n = 26 if lit < 100 else 60; ticks([t0 + .15 + 1.35 * i / n for i in range(n)], -30, 3400, .4); pno(t0 + .95, [(0, 62, 1), (1, 69, .8), (2.2, 74, .9)], .62, .40, -8, .7, .5)
    if lit > 1: ticks([t0 + .9 + (1.3 if lit < 100 else 2.2) * i / min(lit, 60) for i in range(min(lit, 60))], -25, 2200, .3)

def part00():
    """cold open"""
    c1, c4e = s("c1"), e("c4"); prog(.2, w("c4", "away"), ["F", "Dm", "Bb", "C", "F", "Dm"], -12, 760, 3.5, 1.2, airy=.25); theme(1.4, .74, .34, -8, .3); theme(s("c2") + 2.0, .74, .30, -10, .25, two=True, seed=4)
    amb(wind, 0, c4e, -30, 2, .5, lo=180, hi=420, howl=0); fx(1.2, tick(2100, 1, .02), -16); fx(1.62, tick(2300, 1, .02), -18); fx(w("c2", "glass") - .1, bell(93, 2.2), -20, .6); fx(w("c2", "word"), whoosh(1.0, 300, 1800), -24)
    y = river(5.2); fx(w("c2", "water") - .2, y * env(len(y), 1.0, 1.6)[:, None], -15, .1)
    r = np.random.default_rng(3); t2 = s("c3") - .3; [fx(t2 + 1.4 + 5.4 * q, tick(1500 + 1400 * r.random(), 1, .008, r.random()), -25, .4) for q in np.linspace(0, 1, 26)]
    fx(w("c4", "away") - .05, tick(900, 1, .03), -9, .5); fx(w("c4", "away") - .02, boom(3.5, 70, 32), -13, .5)

def part01():
    """rewind"""
    for i, (k, m) in enumerate(zip(("r1", "r2", "r3", "r4", "r5", "r6"), (62, 60, 58, 57, 55, 50))):
        t = s(k); M.add(t - .1, pad([m - 12, m - 5, m, m + 7], (T.s("r7") - t if k == "r6" else s(f"r{i+2}") - t) + 1.2, 520 + 60 * i, .7, 1.4), db(-12), .5); fx(t - .55, whoosh(1.1, 200, 1500 + 200 * i, 1, .55), -20, .4); pno(t, [(0, m + 12, 1), (.5, m + 19, .6)], .5, .32, -10, .6, .3)
    ostinato(s("r1"), w("r6", "we") - .1, [50, 62, 57, 62, 53, 62, 57, 62], .19, -19, 2.4, (3, .05), swell=lambda u: .35 + .75 * u); r0 = s("r5") + .8; fx(r0, riser(w("r6", "we") - r0, 45), -14, .3)
    st = w("r6", "we"); hit(st + .55, -4, 26); y0 = e("r7"); amb(wind, st + .6, y0 + 4, -20, 1.2, 3, lo=250, hi=700); amb(birds, s("r7") - .5, y0 + 2.0, -13, 1, 2, .5, rate=.45)
    # title
    tt = y0 + 1.6; hit(tt + .35, -3, 26); prog(tt, s("g1") - .4, ["Dm", "Bb"], -7, 1150, 1.2, 3.0, airy=.5); M.add(tt, strings([50, 57, 62, 69], 6.8, 2200, 1.6, 2.6), db(-15), .6); pno(tt + .5, [(0, 74, 1), (1, 77, .9), (2, 76, .9), (3, 69, 1)], .95, .46, -6, .6, .5)

def part02():
    """geography"""
    g = s("g1"); prog(g - .2, e("g2") + 1.0, ["Dm", "Gm", "Bb"], -15, 640, 2, 3); ostinato(g, e("g4"), [62, None, 69, None, 65, None, 72, None], .30, -22, 2.2, (3, 3)); sp = w("g2", "already") - .5; fx(sp + .4, drop(420, 1.4), -8, .8); M.add(sp + .3, sub(31, 4, .05, 3), db(-10), .2); fx(sp + .3, boom(3, 60, 30), -16, .6)
    prog(s("g3"), e("g4") + .6, ["Dm", "F", "C", "Bb"], -15, 620, 2, 3); [ticks([w("g3", k) - .05], -17, 1800) for k in ("ice", "desert", "mountain", "empty")]; r = np.random.default_rng(8); f0 = w("g4", "fourteen") - .6; ticks([f0 + 2.6 * q ** .8 for q in np.linspace(0, 1, 44)], -29, 2800, .4)
    v = s("g5"); prog(v - .3, e("g6") + 1.6, ["F", "C", "Dm", "Bb", "F"], -11, 900, 2.4, 3.5, airy=.35); theme(v + 1.0, .70, .36, -9, .35, two=True, seed=9); fx(v - .1, whoosh(3.4, 120, 900, 1, .5), -18); amb(river, w("g5", "river") - .4, s("g6") + 6, -21, 1, 3); amb(birds, w("g6", "clear") - 2.5, s("w1") + .6, -13, 2.5, 1.5, .5, rate=.7); amb(wind, v, s("w1"), -27, 2, 2)

def part03():
    """elsewhere"""
    a = s("w1"); prog(a - .2, s("w2") + .2, ["Dm"], -14, 600, 1.2, 2); [fx(a + .1 + i * .28, tick(2400 + 200 * i, 1, .012, .3 + .13 * i), -19, .5) for i in range(4)]
    a, b = s("w2"), e("w3") + .4; hj = [62, 65, 69, 70, 69, 65, 62, 57]; ostinato(a, b, [hj[i % 8] if i % 3 != 2 else None for i in range(24)], .27, -20, 2.6, (2, 2)); prog(a, b, [[38, 45, 50, 57], [38, 46, 50, 58], [38, 45, 50, 57], [36, 43, 55, 58]], -14, 620, 2, 3); [fx(a + .8 + i * 1.62, drum(74, .7, .24), -19, .4) for i in range(int((b - a - 1) / 1.62))]
    ticks([w("w3", "marks") + .05 + i * .33 for i in range(9)], -15, 1300, .3); ticks([w("w3", "receipts") - .1], -13, 2600)
    a, b = s("w4"), s("w5"); prog(a - .3, b, ["Gm", "Eb"], -11, 980, 1.6, 2.5); pno(a + .3, [(0, 67), (1, 70), (2, 74), (4, 72), (5, 70), (7, 67)], .62, .32, -11, .6, .3); amb(river, a, b, -24, 1, 1); M.add(a + 2, recorder(74, 1.8, .22), db(-15), .9); M.add(a + 4.0, recorder(70, 2.0, .20), db(-15), .9)
    a, b = s("w5"), s("w6"); prog(a - .2, b, ["Dm", "C"], -13, 620, 1.4, 2.2); amb(wind, a, b, -21, 1, 1, lo=260, hi=800); r = np.random.default_rng(4); [fx(a + .5 + i * .42 + r.normal(0, .05), tick(700 + 300 * r.random(), 1, .03, r.random()), -17, .3) for i in range(int((b - a - 1) / .42))]
    a, b = s("w6"), s("w7"); prog(a - .4, b + .4, ["cold", "Bb"], -9, 760, 2.5, 3.5, airy=.8); amb(wind, a - .3, b + .5, -11, 1.2, 1.5, lo=200, hi=620, howl=.8); M.add(w("w6", "mammoths") - .1, sub(26, 5, .6, 3), db(-8), .4); M.add(w("w6", "mammoths"), strings([38, 45, 50], 5, 700, 1.6, 2.6), db(-12), .8)
    a = s("w7"); prog(a - .2, e("w7") + 1.2, ["Bb", "Dm"], -12, 700, .8, 2.0); amb(birds, a, e("w7") + 1.4, -15, .6, .8, .5)
    chapter(e("w7") + 1.1, s("h1") - .2, 1)

def part04():
    """the first hour: silence, then a hum you never noticed"""
    a = s("h1"); amb(wind, a + .6, w("h2", "spent") - .5, -37, 1.5, .8, lo=200, hi=500, howl=0); up, cut = w("h2", "spent") - .4, w("h2", "stopped") - .02; y = hum(cut - up); y *= (np.linspace(0, 1, len(y)) ** 1.5)[:, None]; y[-96:] *= np.linspace(1, 0, 96)[:, None]; X.add(up, y, db(-11), 0)
    a, b = s("h3"), s("h4"); amb(wind, a - .8, b + .2, -19, 1.8, 1, lo=260, hi=820); amb(birds, a - .3, b, -12, 1.5, 1, .8, rate=.8); prog(a + 1.0, b + .6, [[38, 45, 52, 57], [34, 41, 53, 57]], -13, 520, 3, 2.5, airy=.7); r = np.random.default_rng(6); [fx(a + .4 + i * .68, tick(420 + 160 * r.random(), 1, .05, .5), -25, .2) for i in range(int((b - a) / .68))]
    a, b = s("h4"), e("h6") + .9; fx(w("h4", "phone") - .1, bell(86, 1.2), -20, .3); fx(w("h4", "phone") + .02, bell(91, 1.2), -20, .3); prog(a + .4, b, ["Dm", "Bb", "Gm", "A"], -15, 560, 2, 2.5); ostinato(a + 1, b, [74, None, None, 69, None, None, 72, None], .28, -24, 2, (2, 2)); fx(w("h5", "wrong") - .05, tick(700, 1, .05), -12, .4); fx(w("h6", "rock") - .35, whoosh(1.0, 200, 1200, 1, .7), -20); fx(w("h6", "rock") + .1, drum(110, .8, .10, .8), -13, .3)
    a, b = s("h7"), s("h9"); prog(a - .2, b, ["F", "C", "Dm", "Bb", "Gm"], -14, 660, 2, 2.5); ostinato(a, w("h8", "cloudy") - .4, [65, 72, 69, 72, 67, 72, 69, 72], .25, -21, 2.6, (2, 1.5)); q = w("h8", "cloudy") - .4; ostinato(q, b, [62, 68, 65, 70, 63, 69], .25, -21, 2.0, (1, 1.5)); amb(birds, a, w("h8", "cloudy"), -19, 1, 1.5, .5); amb(wind, q, b, -24, 1, 1)
    a = s("h9"); prog(a - .2, s("h10"), ["Dm"], -14, 520, 1, 2); [M.add(w("h9", k) - .02, sub(38 - i * 2, 2.6, .02, 2), db(-9), .3) for i, k in enumerate(("kill", "order"))]
    a, b = s("h10"), s("h12"); pul = lambda t0, t1, step, gg: [fx(t0 + i * step, heart(), gg, .25) for i in range(int((t1 - t0) / step))]; pul(a - .1, b, 1.5, -13); prog(a, b + .3, ["Dm", "tense", "Dm", "Gm", "A"], -14, 560, 2, 2)
    for i, k in enumerate(("minutes", "hours", "days", "weeks")): t = w("h10", k) - .45; fx(t - .3, whoosh(.8, 200, 1300), -23); pno(t + .25, [(0, [50 - i * 2 + 12, 57 - i * 2 + 12], 1)], .5, .36, -9, .5, .3); M.add(t + .2, sub(38 - 2 * i, 2.2, .02, 1.6), db(-12), .2)
    a, b = s("h12"), s("h14"); fx(a + .1, whoosh(2.4, 90, 700, 1, .6), -9, .5); prog(a + .1, b + .2, ["Dm", "Bbl", "cold"], -9, 640, 1.6, 2.5, airy=.6); amb(wind, a, b, -17, 1, 1, lo=200, hi=560, howl=.6); amb(crickets, a + 2.5, b, -14, 2, 1.5); fx(w("h13", "five") + .3, owl(), -14, .9)
    a, b = s("h14"), s("h15"); stop = w("h14", "stops"); prog(a, stop, ["cold", "tense"], -12, 520, 1.5, .8); t, st_ = a, 1.02
    while t < stop - .2: u = (t - a) / (stop - a); fx(t, heart(1 - .35 * u), -9, .25); t += .95 + .75 * u
    shv = [w("h14", "thirty-five") - .2 + i * .085 for i in range(int((stop - .2 - w("h14", "thirty-five")) / .085))]; ticks(shv, -34, 1700, .1); prog(stop + .1, b + .2, [[50, 57, 64]], -15, 480, 1.4, 2, airy=.9)
    a, b = s("h15"), e("h16"); prog(a - .2, b + 1.4, ["Bb", "F", "Dm", "C", "Bb"], -13, 700, 1.6, 2.2); theme(a + 1.2, .72, .34, -9, .3, seed=14); amb(crickets, a, b + 1.2, -17, 1, 1); r = np.random.default_rng(9)
    for i in range(70): t = lerp_(w("h15", "leaves") - .4, s("h16"), r.random()); y = noise(int(.16 * SR)); svf(y, r.uniform(1800, 4200), .9, 1); fx(t, y * env(len(y), .05, .10)[:, None], -21 + r.uniform(-4, 2), .15)
    chapter(e("h16") + 1.3, s("d1") - .3, 24)

def part05():
    """the first day"""
    a, b = s("d1"), s("d3"); amb(river, a - .6, b + .3, -13, 1.2, .8); amb(birds, a, b, -14, 1, 1, .5); prog(a - .2, b, ["F", "Dm", "Bb", "C"], -13, 760, 1.6, 2.4); fx(w("d2", "factory") - .3, whoosh(1.4, 150, 900), -20); [fx(w("d2", "factory") - .1 + i * .52, drum(60, .8, .16, .9), -20, .6) for i in range(4)]; fx(w("d2", "factory", 1) - .1, whoosh(1.6, 300, 3000, 1, .3), -17, .6)
    a, b = s("d3"), w("d3", "ten"); amb(river, a, b, -12, .6, .6); ostinato(a, b, [62, 69, 65, 69, 64, 69, 65, 69], .20, -19, 2.6, (1.5, .3), swell=lambda u: .5 + .7 * u); prog(a, b, ["Dm", "Gm", "Bb", "tense"], -14, 700, 1.4, 1.2); [fx(w("d3", k) - .1, drop(380 + 90 * i, 1), -13, .5) for i, k in enumerate(("deer", "beavers", "cattle", "people"))]
    a = w("d3", "ten") - .35; b = s("d5"); [fx(a + .35 + i * .10, drop(520 + 60 * i, 1, .25 + .05 * i), -14, .6) for i in range(10)]; low(a, b + .4, 33, -11, .6, 1.2); [fx(s("d4") + i * .055, bell(74 + (i * 5) % 12, 1.4, .2 + .06 * i), -23, .7) for i in range(10)]; hit(s("d4") - .02, -9)
    a, b = s("d5"), s("d6"); prog(a, b, ["Dm", "A"], -14, 560, 1.2, 1.4); [fx(a + i * .5, tick(2500 if i % 2 else 1900, 1, .010), -22, .3) for i in range(int((b - a - .4) / .5))]; fx(w("d5", "three") - .05, drum(58, 1, .4), -11, .5)
    a, b = s("d6"), s("d7"); prog(a - .2, b + .3, [[34, 46, 53, 58, 62, 65], "F"], -8, 980, .9, 2.4, airy=.4); amb(river, a - .3, b, -15, .5, 1); [fx(w("d6", "drinks") - .2 + i * .33, drop(480 + 120 * (i % 3), 1, .5), -13, .6) for i in range(9)]; pno(a + .1, [(0, 65), (1, 69), (2, 74, 1.1), (4, 72)], .66, .38, -8, .6, .4)
    a, b = s("d7"), s("d9"); prog(a, b, ["Gm", "Dm", "Bb", "C", "Dm"], -15, 600, 1.4, 2); [M.add(w("d8", k) - .02, bell(m, 3), db(-15), .6) for k, m in (("fuel", 74), ("oxygen", 77), ("heat", 81))]; fx(w("d7", "dont") + .1, whoosh(.9, 300, 2600, 1, .25), -20); fx(w("d8", "warmer") + .1, tick(600, 1, .05), -14, .4); ostinato(a + 2, b, [57, None, 62, None, 65, None], .32, -25, 2, (2, 2))
    a, b = s("d9"), s("d10"); r = np.random.default_rng(21); t = a
    while t < b - .6:                                       # wood turning on wood
        spd = .335 if t < w("d9", "damp") - 1 else .47; y = noise(int(spd * .92 * SR)); svf(y, 900 + 500 * r.random(), 1.6, 1); fx(t, y * (np.sin(np.linspace(0, np.pi, len(y))) ** 1.4)[:, None], -21, .12); t += spd
    prog(a, b, ["Dm", "tense", "Gm", "A", "Dm"], -15, 540, 1.2, 1.6); [fx(a + .3 + i * .67, drum(64 if i % 4 else 52, .8, .15, .4), -17, .3) for i in range(int((w("d9", "damp") - a - 1) / .67))]; q = w("d9", "minute") - .1; fx(q, flames(2.6) * env(int(2.6 * SR), .3, 1.4)[:, None], -8, .3); fx(w("d9", "four"), bell(69, 3), -20, .6); fx(w("d9", "video") + .1, bell(79, .7), -24, .3)
    a, b = s("d10"), w("d11", "exactly"); fz = w("d11", "frozen") - .4; amb(wind, a - .5, fz + .5, -13, 1.2, .3, lo=260, hi=760, howl=.7); prog(a - .2, fz, ["Dm", "Bb", "F"], -11, 760, 2, 1.4, airy=.4); M.add(a + .4, recorder(69, 1.6, .24), db(-13), 1.0); M.add(a + 2.0, recorder(72, 1.2, .22), db(-13), 1.0); M.add(a + 3.2, recorder(74, 2.6, .24), db(-13), 1.0); fx(fz + .05, tick(1500, 1, .10), -8, .8); [fx(fz + .1 + i * .09, tick(2600 + 500 * (i % 4), 1, .03, (i * .37) % 1), -19, .8) for i in range(12)]; prog(fz + .1, b + .8, [[50, 57, 64, 69]], -14, 620, .8, 1.6, airy=1.0)
    a, b = w("d11", "exactly"), w("d12", "small"); prog(a, b, ["Dm", "Gm", "F"], -14, 660, 1.2, 2); [fx(a - .1 + i * .22, tick(2000 + 180 * i, 1, .014, .15 + .14 * i), -17, .5) for i in range(6)]; sk = w("d12", "spark"); [fx(sk - .1 + i * .06, tick(3600 + 300 * (i % 3), 1, .012, .4 + .05 * i), -14, .4) for i in range(4)]; fx(sk, flames(1.8) * env(int(1.8 * SR), .1, 1.2)[:, None], -13, .3)
    a, b = w("d12", "small"), s("n1"); em = w("d12", "embers"); prog(a, em, ["Bb"], -14, 560, 1, 1.4); prog(em - .1, s("d13"), ["F", "C", "Dm", "Bb"], -9, 1000, 1.4, 2.4, airy=.4); amb(flames, em - .1, b - .4, -15, 1, 2); prog(s("d13"), b - .2, ["F", "C", "Bb"], -10, 900, 1, 3.4); theme(s("d13") + .4, .70, .38, -7, .4, seed=22)

def part06():
    """the night sky"""
    a, b = s("n1"), s("n3"); sk = w("n1", "goes"); prog(a - .3, sk + 2.2, ["Dm"], -14, 520, 1.6, 2.4); amb(crickets, sk + 1, s("n5"), -15, 3, 3); fx(e("n1") + .2, owl(1, 370, .25), -15, 1.0)
    prog(sk + 1.8, b + .2, ["Bb", "F", "C", "Gm", "Dm"], -6.5, 1250, 3.0, 3.6, airy=.7, sweep=.3); M.add(sk + 2.4, strings([65, 69, 74, 77], b - sk - 1.6, 2600, 3.2, 3), db(-15), .8); low(sk + 1.8, b + .5, 34, -12, 2.5, 3); r = np.random.default_rng(5); [M.add(sk + 1.6 + 7.5 * q, bell([74, 77, 81, 84, 86, 89][i % 6], 4, r.random()), db(-22), .9) for i, q in enumerate(np.linspace(0, 1, 22))]
    a, b = s("n3"), s("n4"); prog(a, w("n3", "wait") + .2, ["F", "C", "Dm", "Bb"], -11, 900, 1.6, 2.4, airy=.4); pno(a + 1.5, [(0, 69), (1, 72), (2, 77), (3, 76), (5, 72), (6, 74), (8, 69)], .66, .34, -9, .7, .4); [fx(w("n3", "dipper") - .7 + i * .16, bell([74, 76, 77, 81, 84, 86, 88][i], 2.5, .3 + .05 * i), -21, .8) for i in range(7)]; fx(w("n3", "north"), bell(81, 5), -13, .9)
    a, b = s("n4"), s("n5"); hit(a - .02, -8, 25); M.add(a - .1, pad([37, 44, 49, 56], b - a + 1.4, 700, .5, 1.6), db(-8), .7); fx(a, whoosh(2.6, 150, 1300, 1, .5), -14, .6); y = strings([73, 74], b - a + .8, 1800, 1.2, 1.4); M.add(a, y, db(-20), .8)
    a, b = s("n5"), s("n6"); ostinato(a, b, [50, 57, 62, 65, 69, 65, 62, 57], .235, -17, 2.8, (1.5, 2.5)); prog(a, b, ["Dm", "Bb", "Gm", "A", "Dm"], -12, 760, 1.4, 2.4, airy=.3); fx(w("n5", "thuban") - .05, bell(74, 5), -12, .9); M.add(w("n5", "thuban"), sub(38, 4, .1, 3), db(-12), .3)
    a, b = s("n6"), e("n6"); prog(a - .2, b + 3.8, ["Bb", "Gm", "cold"], -7, 900, 1.4, 3.6, airy=.7); low(a, b + 3.8, 34, -11); pno(a + .3, [(0, 65, .8), (3, 62, .8), (6, 58, .9)], .72, .36, -8, .8, .4); hit(w("n6", "north") - .02, -7, 26); amb(wind, a, b + 4, -21, 2, 2, lo=180, hi=460, howl=.5); M.add(w("n6", "north") + .1, strings([50, 57, 62, 65], 5.4, 1500, 1.4, 2.8), db(-13), .8)
    chapter(e("n6") + 3.4, s("k1") - .3, 168)

def part07():
    """the first week"""
    a, b = s("k1"), s("k3"); cr = w("k2", "cramp"); prog(a, b, ["Dm", "tense", "cold", "Gm", "tense"], -13, 520, 1.8, 2.2); [fx(t, drum(48, 1.1, .5, .15), -9, .5) for t in (cr - .1, cr + .95)]; t = a + .5
    while t < b - .5: fx(t, heart(.8), -15, .25); t += 1.12
    r = np.random.default_rng(4); [fx(a + .8 + (w("k2", "losing") + 1 - a - .8) * (1 - (1 - q) ** 1.0) ** .55, drop(r.uniform(300, 900), 1, r.random()), -27, .5) for q in np.linspace(0, 1, 70)]; ostinato(w("k2", "replace") - .5, b, [57, 58, 62, 61], .30, -20, 2, (.8, 1))
    a, b = s("k3"), s("k4"); amb(rain, a - .7, b + .5, -7, 1.6, 1.2, .08); prog(a - .3, b + .2, ["Bb", "Gm", "Dm"], -12, 620, 1.8, 2.8); pno(a + .2, [(0, [58, 65], 1), (2, 69, .8), (3, 70, .8), (4, [55, 62], .9), (6, 69, .8), (7, 67, .7), (8, [50, 57], .9), (10, 65, .8)], .80, .36, -6, .7, .2)
    a, b = s("k4"), s("k5"); amb(birds, a, w("k4", "late"), -15, 1, 1, .5); amb(river, a, w("k4", "late"), -23, 1, 1); prog(a, b, ["F", "Dm", "Gm", "Bb", "C"], -14, 640, 1.6, 2.2); ostinato(w("k4", "late") - .4, b, [62, None, 65, None, 69, None, 67, None], .27, -22, 2.2, (1, 2)); ticks([w("k4", "surrounded") - .3 + i * .13 for i in range(8)], -20, 2600); fx(w("k4", "cant") - .1, whoosh(.8, 300, 2000, 1, .25), -20)
    a, b = s("k5"), s("k6"); sl = w("k5", "slow"); amb(wind, a - .3, b + .5, -14, 1, 1, lo=190, hi=560, howl=.7); prog(a, b, [[38, 45, 51, 57], [37, 44, 50, 56], [36, 43, 50, 55]], -11, 560, 1.4, 2.4, airy=.5); [M.add(w("k5", q) - .02, piano(m, .34, 6), db(-8), .8) for q, m in (("slow", 57), ("cold", 56), ("clumsy", 55))]; t = a + .3
    while t < b: fx(t, tick(330, 1, .06), -21, .15); t += .62 if t < sl else 1.05
    a, b = s("k6"), s("s3"); sm = w("k6", "smoke") - .8; amb(wind, a, b, -23, 1, 1.5); amb(birds, a, w("s2", "dangerous") - .5, -20, 2, 1.5, .8, rate=.35); prog(a, sm + .2, ["Dm"], -15, 500, 1.2, 1.6); M.add(sm + .3, strings([62, 69, 74], w("s2", "dangerous") - sm, 1700, 3, 2.4), db(-14), .8); prog(sm + .3, w("s2", "dangerous") - .3, ["Bb", "F", "C"], -10, 820, 2, 2, airy=.5)
    q = w("s2", "dangerous") - .5; prog(q, b + .2, [[33, 40, 50, 53, 57], "tense"], -9, 620, 1, 2.2); low(q, b, 33, -10, .6, 1.4); [fx(q + .2 + i * 1.3, drum(50, 1, .5, .2), -11, .5) for i in range(int((b - q) / 1.3))]
    a, b = s("s3"), s("s4"); prog(a, b, ["cold", [38, 45, 51, 58], "tense", [38, 44, 50, 57]], -12, 520, 1.2, 1.8, airy=.8); xr = w("s3", "xray") - .7; y = whoosh(1.9, 500, 3800, 1, .8, 5); fx(xr, y, -16, .5); [fx(xr + i * .2, bell(98, .5), -30, .4) for i in range(9)]; fx(w("s3", "arrowhead") - .2, bell(62, 5), -9, .9); fx(w("s3", "arrowhead") - .2, tick(1100, 1, .05), -12, .7); y = whoosh(.45, 700, 4200, 1, .85); fx(w("s3", "shot") - .42, y, -10, .4); fx(w("s3", "shot"), drum(62, 1.2, .3, .7), -7, .5); t = w("s3", "bled"); i = 0
    while t < b - .3: fx(t, heart(.9 - .1 * i), -11, .3); t += 1.0 + .22 * i; i += 1
    a, b = s("s4"), s("v1"); hit(a + .1, -7, 26); prog(a - .1, b + .1, [[26, 38, 45, 50, 53]], -8, 600, .8, 1.6); amb(wind, a, b, -20, .5, .8, howl=.6); amb(flames, a, b, -28, .5, .8)

def part08():
    """people"""
    a, b = s("v1"), s("v2"); amb(wind, a - .4, b, -25, 1, 1); amb(birds, a, b, -21, 1, 1, .6); prog(a - .2, b, ["Dm", "Gm", "A"], -12, 640, 1.4, 1.6); beats = [0, .5, 1.0, 1.25, 2.0, 2.5, 3, 3.25]; t = a - .2; bar = 0
    while t < b - .4: [fx(t + q * .62, drum(58 if j in (0, 4) else 82, .9 * min(1, .4 + .15 * bar), .2, .5), -13, .4) for j, q in enumerate(beats) if t + q * .62 < b - .2]; t += 4 * .62; bar += 1
    a, b = s("v2"), s("v3"); co = w("v2", "colour"); prog(a, co, ["Dm", "Bb", "Gm"], -14, 560, 1.4, 1.2); [fx(w("v2", k) - .3, tick(2200, 1, .014), -18, .5) for k in ("taller", "hands", "teeth")]; fx(co - 1.1, riser(1.1, 50), -16, .3); prog(co - .05, b, [[38, 50, 57, 62, 66, 69]], -7, 1500, .25, 1.8, airy=.6); hit(co - .02, -9)
    a, b = s("v3"), s("v5"); prog(a, w("v3", "their"), ["Dm", "Gm", "Bb", "F"], -13, 600, 1.6, 2); [fx(w("v3", k) + .55, whoosh(.4, 500, 2600, 1, .5), -22, .3) for k in ("english", "latin", "greek")]; wo = w("v3", "wódr"); fx(wo - .05, drop(430, 1.6), -5, .9); M.add(wo, bell(69, 6), db(-10), .9); prog(wo - .1, s("v4"), ["F", "C", "Bb", "F"], -9, 1000, .8, 2, airy=.6); fi = w("v3", "five"); ostinato(fi, s("v4"), [65, 69, 72, 76, 77, 76, 72, 69], .18, -18, 3, (1, 1.4)); [M.add(fi + 1.1 + i * .13, bell([77, 81, 84, 79, 76, 88, 72, 74, 81, 86, 89][i], 3, (i * .37) % 1), db(-20), .8) for i in range(11)]
    prog(s("v4"), b, ["Dm", "Gm", "cold"], -13, 560, 1.4, 2.4, airy=.5); go = w("v4", "gone"); r = np.random.default_rng(2); y = pink(int(2.4 * SR)); svf(y, slow(len(y), 9, 300, 1500), 3, 1); fx(go - .7, y * (slow(len(y), 9, 0, 1) ** 2)[:, None] * env(len(y), .3, 1.4)[:, None], -16, .9)
    a, b = s("v5"), s("o1"); prog(a - .2, b + .2, ["Bb", "F", "C", "F"], -9, 860, 1.4, 3, airy=.4); amb(wind, a, b, -25, 1, 1); theme(w("v5", "show") - .5, .72, .36, -8, .35, seed=31)
    a, b = s("o1"), s("o3"); amb(flames, a - .6, s("o2") + .2, -10, 1, .8); amb(crickets, a - .3, s("o2"), -18, 1, .8); prog(a, b, ["Dm", "Bb", "F", "C", "Dm"], -13, 700, 1.4, 2); ostinato(s("o2"), b, [62, 69, 74, 69, 65, 69, 72, 69], .22, -20, 2.8, (1.5, 1)); [M.add(w("o2", k) - .1, bell(m, 3), db(-16), .7) for k, m in (("earth", 74), ("atoms", 77), ("electricity", 81), ("continents", 84))]
    a, b = s("o3"), s("o4"); fu = w("o3", "furnace"); prog(a, fu, ["Gm", "Dm"], -14, 560, 1.4, 1.2); [fx(w("o3", k) - .1, tick(1700, 1, .02), -15, .5) for k in ("glass", "wire", "furnace")]; prog(fu, b, ["Dm", "Bb", "Gm", "A"], -10, 900, .8, 1.8, sweep=.5); ostinato(fu, b, [50, 62, 57, 65, 62, 69, 57, 74], .16, -16, 3, (.6, 1.6), swell=lambda u: .4 + .8 * u); r = np.random.default_rng(7); [fx(fu + .2 + (b - fu - .6) * q ** .6, tick(2400 + 2200 * r.random(), 1, .006, r.random()), -29, .4) for q in np.linspace(0, 1, 90)]
    a, b = s("o4"), s("o5"); en = e("o4") + .15; prog(a, en, ["Bb", "F", "C", "Dm"], -8, 900, 1, .9, sweep=.5, airy=.4); low(a, en, 34, -12, 1, .5); M.add(a + 1, strings([62, 69, 74], en - a - .6, 2200, 2.4, .7), db(-14), .7); fx(en, whoosh(2.2, 200, 2600, 1, .25), -10, .7); fx(en + 1.8, drum(46, 1.2, .5, .3), -9, .6); y = pad([50, 57], 3, 420, 1.2, 1.4); M.add(en + 1.0, y, db(-17), .8)
    a, b = s("o5"), s("o7"); prog(a, s("o6") - .2, ["Dm", "Bb"], -15, 540, 1.2, 1.6, airy=.4); M.add(s("o6") - .05, pad(CH["F"] + [72], b - s("o6") + .8, 1100, .5, 1.6), db(-8), .6); pno(s("o6"), [(0, [53, 65, 69], 1)], .6, .42, -6, .7, .5); pno(w("o6", "wash"), [(0, [55, 67, 72], 1)], .6, .42, -6, .7, .5); y = river(b - s("o6") + .2, 1); fx(s("o6"), y * env(len(y), .5, .6)[:, None], -21, .2)
    a, b = s("o7"), s("x1"); go = w("o7", "four"); prog(a, b, ["F", "C", "Dm", "Gm"], -13, 700, 1.2, 2); ticks(go + np.cumsum(np.concatenate([np.linspace(.16, .03, 40), np.linspace(.03, .16, 30)])) * (w("o7", "prove") - go + .3) / 5.3, -23, 2600); fx(w("o7", "prove") + .1, bell(81, 4), -15, .8); [fx(w("o7", "word") + i * .55, tick(900 + i * 80, 1, .03), -20, .5) for i in range(4)]
    a, b = s("x1"), s("x3"); prog(a, w("x2", "measles"), ["Dm", "tense", "Gm", "cold"], -11, 600, 1.6, 1.8, airy=.3); low(a, b, 26, -13); fv, bo = w("x2", "five"), w("x2", "body"); ticks([w("x2", "eight") - .4 + i * .04 for i in range(int((fv - w("x2", "eight") + .2) / .04))], -33, 3600, .3); [fx(fv + .5 + i * .28, drum(66 - 4 * i, 1, .3, .3), -13, .5) for i in range(5)]; fx(bo - .3, whoosh(2.1, 200, 1900, 1, .85), -13, .5); fx(bo + 1.7, boom(3, 70, 34), -13, .5); prog(w("x2", "measles"), b, ["cold", "tense"], -10, 520, 1, 1.4, airy=.6); fx(w("x2", "cold"), heart(), -9, .3)
    a, b = s("x3"), e("x3"); go = a + .75; y = strings([74, 75], b - go + .5, 2000, 2.0, .06); M.add(go, y, db(-15), .4); M.add(a, pad([38, 45, 50], b - a + .35, 480, 1.0, .06), db(-12), .3); from_t = np.linspace(0, 1, 46); [fx(go + (b + .1 - go) * q, tick(1500 - 900 * q, 1, .02, (i * .618) % 1), -19, .4) for i, q in enumerate(from_t)]; fx(b + .12, boom(4.5, 60, 30), -12, .6)     # then nothing

def part09():
    """if you're lucky"""
    a, b = s("l1"), w("l2", "seventh"); pno(a - .1, [(0, 69, .8), (1, 74, .9), (2, 72, .8), (3, 69, .8)], .80, .30, -6, .8, .2); prog(s("l2") - .2, b, ["Dm", "Bb", "F", "C"], -14, 600, 1.6, 2); [fx(w("l2", k, n) - .15, tick(1500, 1, .03), -18, .6) for k, n in (("take", 0), ("take", 1), ("coughed", 0), ("axe", 0))]
    a = w("l2", "seventh") - .7; b = s("a1"); amb(flames, a, s("a2"), -8, 1.4, 1.5); amb(crickets, a, s("a1"), -18, 1.5, 1.5); prog(a, b, ["F", "C", "Dm", "Bb", "F"], -9, 960, 1.6, 3, airy=.4); theme(a + 1.2, .74, .40, -6, .4, two=True, seed=41)
    a, b = s("a1"), s("a2"); prog(a, b + .2, ["Dm", "Bb"], -13, 620, 1.2, 2, airy=.6)
    a, b = s("a2"), s("a3"); [M.add(w("a2", k) - .1, bell(m, 3.5), db(-13), .8) for k, m in (("two", 69), ("four", 72), ("eight", 76))]; ev = w("a2", "every"); ostinato(ev, b, [62, 65, 69, 74, 72, 69, 65, 69], .17, -17, 3, (1, 1.6), swell=lambda u: .4 + .8 * u); prog(a, b, ["Dm", "F", "C", "Gm", "Bb"], -12, 780, 1.4, 2, sweep=.4)
    a, b = s("a3"), s("a4"); prog(a, b, ["F", "C", "Dm", "Bb"], -11, 860, 1.2, 2.2, airy=.3); ostinato(a, b, [65, 72, 69, 76, 72, 77, 69, 72], .19, -19, 3, (1, 1.6))
    a, b = s("a4"), s("a6"); prog(a, w("a4", "point"), ["Dm", "Gm", "Bb"], -13, 680, 1.4, 1.8); q = w("a4", "point"); hit(q, -11); prog(q, b, ["F", "Am", "Dm", "Bb", "C", "F"], -9, 1000, 1, 2.4, airy=.4); an = w("a4", "ancestor"); M.add(an, strings([65, 69, 72, 77], 6, 2400, 1.2, 2.6), db(-14), .7); fx(w("a4", "died"), whoosh(1.2, 200, 1100, 1, .3), -19, .6); ostinato(s("a5"), b, [65, None, 69, None, 72, None, 69, None], .26, -21, 2.4, (1, 2)); fx(w("a5", "lands") + .1, bell(77, 5), -11, .9)
    a, b = s("a6"), s("a7"); gm = w("a6", "grandmother"); prog(a, gm - .1, ["Bb"], -11, 760, 1, 1.6); prog(gm - .1, b + .2, ["D", "G", "D"], -6.5, 1300, 1, 2.8, airy=.6); M.add(gm, strings([62, 66, 69, 74], b - gm + .6, 2600, 1.4, 2.2), db(-13), .7); pno(gm, [(0, 69), (1, 74, 1.1), (2, 76), (3, 78, 1.1), (5, 74), (6, 76)], .62, .42, -6, .7, .5); th = w("a6", "two"); ticks([gm + (th + 1.8 - gm) * smooth_(q) for q in np.linspace(0, 1, 100)], -29, 2700, .4)
    a, b = s("a7"), s("e1"); amb(flames, a - .3, b - .3, -8, .8, 1.4); amb(crickets, a, b - .4, -17, .8, 1.2); fx(w("a7", "cough") + .75, owl(1, 372, .8), -13, .9)     # the joke needs quiet

def part10():
    """ending"""
    a, b = s("e1"), s("e3"); prog(a, b, ["Dm", "Bb"], -13, 560, 1.2, 2.2); fx(w("e2", "few") - .2, whoosh(1.0, 200, 1200), -22); ticks([w("e2", "few") - .3 + i * .04 for i in range(30)], -27, 2200); ticks([w("e2", "week") - .4 + i * .03 for i in range(40)], -28, 2500); pno(a, [(0, 62, .8), (2, 65, .8)], .8, .32, -9, .8, .3)
    a, m1, m2, z = s("e3"), s("e3") + (e("e4") - s("e3")) * .5, s("e4"), s("e5"); prog(a, m1, ["F", "C", "Dm", "Bb"], -12, 760, 1.6, 2.4, airy=.3); prog(m1, m2, ["F", "Am", "Dm", "Bb"], -9, 1000, 1.4, 2.4, airy=.4, sweep=.2); prog(m2, z - .2, ["D", "Bm", "G", "Asus", "D"], -5.5, 1500, 1.2, 3.2, airy=.6, sweep=.2)
    theme(a + .6, .72, .32, -8, .3, two=True, seed=51); theme(m1 + .2, .66, .38, -7, .4, two=True, seed=53); ostinato(m1, z - .6, [62, 69, 65, 69, 74, 69, 65, 69], .19, -20, 2.8, (4, 2.5), swell=lambda u: .4 + .8 * u) if False else ostinato(m1, m2, [65, 72, 69, 72, 77, 72, 69, 72], .20, -20, 2.8, (4, 1)); ostinato(m2, z - .3, [62, 69, 66, 69, 74, 69, 66, 69], .20, -17.5, 3.2, (.5, 2.4)); M.add(m1, strings([60, 65, 69], m2 - m1 + 1, 2000, 3, 2), db(-15), .7); M.add(m2, strings([62, 66, 69, 74, 78], z - m2 + .6, 2900, 1.6, 3), db(-10.5), .7); low(m2, z, 38, -11, 1, 2.6); hit(m2 - .02, -10); pno(m2 + .2, [(0, 74), (1, 78, 1.1), (2, 81, 1.1), (3, 78), (4, 76), (5, 74), (6, 76), (8, 78, 1.1), (9, 74), (10, 69)], .56, .50, -6, .7, .5, .6)
    q = np.array([1.0]); amb(flames, a, z, -22, 2, 2); r = np.random.default_rng(12)
    a, b = z, s("e6"); prog(a - .1, b + .1, ["G", "D"], -12, 760, 1, 2.2, airy=.4); fx(w("e5", "glass") - .1, bell(93, 2.2), -20, .7); pno(a + .3, [(0, 74), (1, 78), (2, 76), (4, 74)], .72, .32, -9, .8, .4); y = river(b - w("e5", "water") + .8); fx(w("e5", "water") - .2, y * env(len(y), .8, .9)[:, None], -17, .1)
    a, b = s("e6"), DUR; prog(a - .1, a + 9.5, ["Bm", "G", "D"], -8, 1000, 1.4, 5, airy=.6); M.add(w("e6", "you"), strings([62, 66, 69, 74], 8, 2200, 2, 5), db(-15), .8); pno(w("e6", "you") + .3, [(0, 69), (1, 74, 1.05), (2, 76), (3, 78, 1.1), (6, 74, .9), (7, 76, .8), (8, 69, .8)], .78, .42, -5, .8, .5); amb(flames, a, e("e6") + 8, -17, 1, 4)
    c0 = e("e6") + 9.2; prog(c0 - .6, b - 2.4, ["Dsus", "D"], -10, 700, 2, 3.4, airy=.4); pno(c0, [(0, 62, .9), (1, 69, .8), (2, 74, .9), (4, 73, .7), (5, 69, .7), (8, [50, 57, 62], .8)], .84, .34, -6, .8, .4)

PARTS = [part00, part01, part02, part03, part04, part05, part06, part07, part08, part09, part10]
lerp_ = lambda a, b, t: a + (b - a) * t
smooth_ = lambda q: q * q * (3 - 2 * q)

def _job(k):
    """Render one part on its own bus and return only the stretch it touches."""
    import time; t0 = time.time(); synth._sd[0] = 100 + 5000 * k
    for b in (M, X): b.d[:] = 0; b.r[:] = 0
    PARTS[k](); out = []
    for b in (M, X):
        for y in (b.d, b.r): nz = np.flatnonzero(np.abs(y).max(1) > 0); i, j = (int(nz[0]), int(nz[-1]) + 1) if len(nz) else (0, 0); out.append((i, y[i:j].copy()))
    return k, time.time() - t0, out
if __name__ == "__main__":
    import time, multiprocessing as mp; t0 = time.time(); acc = [np.zeros((N, 2), np.float32) for _ in range(4)]; order = sorted(range(len(PARTS)), key=lambda k: -k)
    with mp.get_context("fork").Pool(int(os.environ.get("J", "4"))) as pool:
        for k, dt, out in pool.imap_unordered(_job, order):
            for a, (i, y) in zip(acc, out): a[i:i + len(y)] += y
            print(f"part {k:2d} {dt:5.1f}s", flush=True)
    M.d, M.r, X.d, X.r = acc; irs = reverb_ir(5.2, 3)
    for nm, b, g in (("music", M, .85), ("sfx", X, .60)):
        y = b.d + convolve(b.r, irs) * g; y = signal.sosfilt(signal.butter(2, 28 / 24000, "high", output="sos"), y, axis=0).astype(np.float32); print(nm, "peak", round(float(abs(y).max()), 3), "rms", round(float(np.sqrt((y ** 2).mean())), 4), "nan", bool(np.isnan(y).any()), flush=True); sf.write(f"{OUTD}/{nm}.wav", y, SR, subtype="FLOAT")
    print("done", round(time.time() - t0), "s")
