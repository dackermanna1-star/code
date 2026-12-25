"""Everything you hear that isn't a voice or an instrument. Synthesised, quiet, and tied to the picture.
Sounds from the vision are band-limited and wet; the same sounds arrive dry when they really happen."""
import json, math, random, sys
from synth import *
from score import B, E, Wd, END, LIB, BT
R = np.random.default_rng(2); dry, wet = Bus(END + 1), Bus(END + 1)
def T_(n): return np.arange(int(n * SR)) / SR
def st(y): return np.repeat(np.asarray(y, "float32")[:, None], 2, 1)
def nrm(y, r=.1): return y * (r / (np.sqrt((y ** 2).mean()) + 1e-9))
def pk(y, p=.5): return y * (p / (np.abs(y).max() + 1e-9))
def put(y, t, g=1.0, p=0.0, send=.25, vision=False):
    if vision: y = bandpass(y, 350, 2400); g *= .9; send = .95
    dry.add(y, t, g * (1 - .75 * send if vision else 1), p); wet.add(y, t, g * send, p * .5)
def samp(p, a=.6, lp=None, hp=None, L=None):
    y = pk(load(f"{LIB}/{p}"), a); y = lowpass(y, lp) if lp else y; y = highpass(y, hp) if hp else y; return y[:int(L * SR)] * env(min(len(y), int(L * SR)), 0, .1) if L else y
def fade(y, a, r): return y * env(len(y), a, r)

def tick(k=0): y = np.exp(-T_(.09) * 90) * (np.sin(2 * np.pi * (1900 - 260 * k) * T_(.09)) + .5 * np.sin(2 * np.pi * (3270 - 300 * k) * T_(.09))) + np.exp(-T_(.09) * 420) * R.standard_normal(len(T_(.09))) * .5; return st(pk(y, .4))
def click(f=2400, d=160): t = T_(.07); return st(pk(np.exp(-t * d) * np.sin(2 * np.pi * f * t) + np.exp(-t * 700) * R.standard_normal(len(t)) * .8, .5))
def switch(): y = np.zeros((int(.14 * SR), 2), "float32"); a, b = click(1700, 210), click(900, 120); y[:len(a)] += a; i = int(.028 * SR); y[i:i + len(b)] += b[:len(y) - i] * .8; return y
def buzz(d=1.2): t = T_(d); a = .55 + .45 * np.sign(np.sin(2 * np.pi * 27 * t)); y = signal.sawtooth(2 * np.pi * 158 * t) * .5 + np.sin(2 * np.pi * 158 * t) + .4 * np.sin(2 * np.pi * 316 * t); y = y * a + .25 * R.standard_normal(len(t)) * a; return fade(lowpass(highpass(st(pk(y, .5)), 90), 1900), .02, .06)
def shatter():
    t = T_(2.6); y = np.zeros((len(t), 2)); r = random.Random(5)
    for i in range(150):
        d = 0 if i < 34 else abs(r.gauss(0, .34)) + .02; f = r.uniform(1700, 11500); a = r.uniform(.2, 1) * (1 if i < 34 else .42 * math.exp(-d * 1.6)) * (3000 / f) ** .35; k = r.uniform(9, 46); n = int(d * SR); s = t[:len(t) - n]; q = a * np.exp(-s * k) * np.sin(2 * np.pi * f * s + r.uniform(0, 6)); p = r.uniform(-.7, .7); y[n:, 0] += q * (1 - p) / 2; y[n:, 1] += q * (1 + p) / 2
    y += (np.exp(-t * 55) * R.standard_normal(len(t)) * 4)[:, None]; th = np.exp(-t * 30) * np.sin(2 * np.pi * 96 * t) * 6; return highpass((y + th[:, None]).astype("float32"), 55)
def phone_bell(d=3.0):          # an old bell telephone: two strokes and a gap
    t = T_(d); y = np.zeros(len(t))
    for g0 in np.arange(0, d, 3.0):
        for s in (0, .6):
            for k in range(int(.40 * 25)):
                n = int((g0 + s + k / 25) * SR); q = t[:max(0, len(t) - n)]
                if len(q): b = 1 if k % 2 else 0; y[n:] += np.exp(-q * 7) * (np.sin(2 * np.pi * (1180 + 260 * b) * q) + .5 * np.sin(2 * np.pi * (2960 + 640 * b) * q) + .22 * np.sin(2 * np.pi * (4870 + 300 * b) * q))
    return st(pk(y, .5))
def water(d): t = T_(d); y = noise(len(t), 8, .6); a = 1 + .25 * lowpass(noise(len(t), 9, 0), 9) / .02; return bandpass(y * a, 500, 5200) * env(len(t), .8, .25)
def scribble(d, seed=1): n = int(d * SR); y = bandpass(noise(n, seed, .3), 1800, 6500); t = T_(d)[:n]; r = np.random.default_rng(seed); m = np.clip(np.sin(2 * np.pi * (5.2 + r.uniform(-.8, .8)) * t + 1.6 * np.sin(2 * np.pi * 1.3 * t + r.uniform(0, 6))), 0, 1) ** .7; return y * m[:, None].astype("float32") * env(n, .03, .05)
def bark(): t = T_(.24); f = 520 * np.exp(-t * 3.4) + 130 * np.exp(-((t - .05) / .03) ** 2); ph = 2 * np.pi * np.cumsum(f) / SR; y = sum(np.sin(ph * h) / h ** .8 for h in range(1, 9)); y = y + .7 * R.standard_normal(len(t)); y = y * np.sin(np.pi * np.clip(t / .24, 0, 1)) ** .5 * np.exp(-t * 6); return lowpass(st(pk(y, .5)), 1500)
def keys(): t = T_(.9); y = np.zeros(len(t)); r = random.Random(8); [y.__iadd__(np.where(t >= d, np.exp(-np.maximum(t - d, 0) * r.uniform(14, 40)) * np.sin(2 * np.pi * r.uniform(2600, 7800) * (t - d)), 0) * r.uniform(.3, 1) * math.exp(-d * 3)) for d in [abs(r.gauss(0, .16)) for _ in range(26)]]; return st(pk(y, .4))
def thud(f=70, d=14, n_=.4): t = T_(.6); return lowpass(st(pk(np.exp(-t * d) * np.sin(2 * np.pi * f * t * (1 + .5 * np.exp(-t * 40))) + n_ * np.exp(-t * 60) * R.standard_normal(len(t)), .6)), 700)
def knock(): t = T_(.22); return lowpass(st(pk(np.exp(-t * 38) * (np.sin(2 * np.pi * 178 * t) + .7 * np.sin(2 * np.pi * 312 * t) + .4 * np.sin(2 * np.pi * 540 * t)) + .5 * np.exp(-t * 180) * R.standard_normal(len(t)), .6)), 2600)
def road(d): n = int(d * SR); y = lowpass(noise(n, 21, 1.6), 420) * 1.2 + bandpass(noise(n, 22, .8), 500, 1500) * .16; t = np.arange(n) / SR; return (y * (1 + .12 * np.sin(2 * np.pi * .13 * t))[:, None]).astype("float32")
def whoosh(d=2.2, f=900, seed=3): n = int(d * SR); u = np.linspace(0, 1, n); return (lowpass(noise(n, seed, 1.1), f) * (np.sin(np.pi * u ** .8) ** 2)[:, None]).astype("float32")
def alarm(d=2.6): t = T_(d); y = np.where((t * 2.5) % 1 < .55, np.sin(2 * np.pi * 988 * t) + .5 * np.sin(2 * np.pi * 1319 * t), 0); return lowpass(fade(st(pk(y, .3)), .01, .3), 3000)
def step(seed=0): t = T_(.16); r = np.random.default_rng(seed); return lowpass(st(pk(np.exp(-t * 45) * np.sin(2 * np.pi * (88 + 9 * (seed % 3)) * t) + .55 * np.exp(-t * 70) * r.standard_normal(len(t)), .5)), 1500)
def rain(d): n = int(d * SR); y = bandpass(noise(n, 31, .9), 900, 7000) * .55 + bandpass(noise(n, 32, 1.4), 200, 900) * .4; r = np.random.default_rng(6); im = np.zeros((n, 2), "float32"); k = r.integers(0, n, int(d * 34)); im[k, r.integers(0, 2, len(k))] = r.uniform(.2, 1, len(k)); return y + bandpass(im, 1500, 6000) * 2.0
def hum(d, f=50, g=1.0): t = T_(d); y = sum(a * np.sin(2 * np.pi * f * h * t + h) for h, a in ((1, .5), (2, 1), (3, .22), (4, .35), (6, .10))) * (1 + .06 * np.sin(2 * np.pi * .21 * t)); return st(y * .05 * g)
def breath(inhale=True, d=1.7, seed=0): n = int(d * SR); u = np.linspace(0, 1, n); e = np.sin(np.pi * u ** (.75 if inhale else .55)) ** 1.6; y = bandpass(noise(n, 40 + seed, .5), 420 if inhale else 260, 2600 if inhale else 1500); return (y * e[:, None]).astype("float32")
def bird(seed): r = random.Random(seed); y = []; [y.append(np.concatenate([np.sin(2 * np.pi * np.cumsum(np.linspace(a := r.uniform(2700, 4200), a * r.uniform(.75, 1.3), n := int(r.uniform(.05, .13) * SR))) / SR) * np.sin(np.pi * np.linspace(0, 1, n)) ** 1.2, np.zeros(int(r.uniform(.03, .12) * SR))])) for _ in range(r.randint(2, 5))]; return st(np.concatenate(y) * .3)
def crackle(d): n = int(d * SR); r = np.random.default_rng(12); x = np.zeros((n, 2), "float32"); k = r.integers(0, n, int(d * 22)); x[k] = (r.uniform(.1, 1, len(k)) ** 3)[:, None]; return bandpass(x, 700, 6500) * 2.4 + highpass(noise(n, 13, .4), 1500) * .05
def murmur(d, seed=0):         # a room full of people: many copies of nobody in particular
    n = int(d * SR); y = np.zeros((n, 2), "float32"); r = np.random.default_rng(seed); t = np.arange(n) / SR
    for i in range(14): c = r.uniform(280, 900); s = bandpass(noise(n, 60 + i + seed, 1), c * .8, c * 1.25); sy = np.clip(np.sin(2 * np.pi * r.uniform(2.6, 4.4) * t + r.uniform(0, 6)) + .6 * np.sin(2 * np.pi * r.uniform(.2, .6) * t + r.uniform(0, 6)), 0, None); y += pan(s * sy[:, None].astype("float32"), r.uniform(-.9, .9)) * .3
    return lowpass(y, 1100)

def build():
    c1 = B("c1"); HIT = c1 + 31.0
    # the first kitchen
    put(fade(hum(HIT + 5.5, 50, .85) + lowpass(noise(int((HIT + 5.5) * SR), 1, 1.5), 500) * .10, 2.5, 3.5), 0, .34, send=.1)
    for k in range(0, 30): put(tick(k % 2), c1 + k, .05 + .055 * (k / 30) ** 1.5, .35, .30)
    for s in (20.4, 23.0, 25.6, 28.2): put(buzz(), c1 + s, .21, .05, .2); put(fade(bandpass(noise(int(1.2 * SR), int(s), .4), 2600, 7000), .1, .1), c1 + s, .035, .15, .3)
    put(pk(shatter(), .9), HIT, .62, .12, .42); put(thud(42, 5, 0), HIT, .5, 0, .3)
    put(whoosh(5, 700), B("c5") - 1.5, .5, 0, .8)
    # the sink
    q0, q1 = B("d1") - 1.5, B("d2") + 3.2; put(water(q1 - q0), q0, .15, -.2, .15); put(switch(), q1 - .05, .10, -.2, .2); [put(bird(i), B("d1") + 1 + i * 2.7, .035, -.5, .7) for i in range(6)]
    put(phone_bell(3.0), Wd("d2", "phone") + .1, .30, .3, vision=True); put(phone_bell(min(6.0, B("d4") - Wd("d3", "rings") - .4)), Wd("d3", "rings"), .15, .35, .30)
    e3 = Wd("d4", "third")
    for i, q in enumerate((B("d4") + .7, e3 + .5, e3 - .3, e3 - 1.0)): q = max(q, B("d4")); put(bell(81, 1.6, k=3), q, .10, -.4 + i * .25, vision=True); put(bell(81, 1.6, k=3), q + .8, .10, -.4 + i * .25, .5)
    for q, d in ((B("d5") + 3.2, 1.2), (B("d6") - .1, 1.0), (Wd("d6", "kettle") - .1, 1.0), (Wd("d6", "green"), 1.0), (B("d7") - .5, 1.0), (B("d7") + .4, .6), (B("d7") + 1.2, 1.0), (B("d7") + 2.2, 1.1)): put(scribble(d, int(q * 10) % 97), q, .085, -.35, .12)
    put(bark(), Wd("d6", "barks"), .10, .7, .8); put(bark(), Wd("d6", "barks") + .36, .10, .7, .8); ck = Wd("d6", "clicks"); put(fade(bandpass(noise(int(2.6 * SR), 5, .8), 300, 2600), 1.6, .25), ck - 2.45, .11, .35, .3); put(switch(), ck, .20, .35, .25); put(keys(), Wd("d6", "drops") + .42, .16, .4, .4)
    for i in range(30): put(tick(0), B("d8") + 1.35 * (1 - (1 - (i + 1) / 31) ** .5), .045, -.4 + .8 * i / 30, .5)
    # physics
    put(whoosh(4.5, 1300, 4), B("p1") + 1.9, .28, .4, .8); q = Wd("p5", "catch") + .2; [put(thud(105, 30, .5), q + 1.30 + k * 3.4, .16, .3, .2) for k in range(3) if q + 1.3 + k * 3.4 < B("p6") - .3]
    q = Wd("p6", "turning"); [put(click(1500, 200), q - .3 + 2.4 * (i / 26) ** .8, .05, -.5 + i / 26, .35) for i in range(26)]
    # the test
    lm = B("t6") - .6; put(fade(hum(E("t8") - lm, 100, .5), 1.5, 1.5), lm, .22, 0, .2); a = B("t7"); [put(switch(), q, .20, 0, .3) for q in (a + .9, Wd("t7", "sees", 1) + .9)]
    bq = Wd("t11", "billiard") - .3; [put(st(pk(np.exp(-T_(.12) * 60) * np.sin(2 * np.pi * 2350 * T_(.12)) + np.exp(-T_(.12) * 90) * np.sin(2 * np.pi * 3900 * T_(.12)), .5)), bq + 7.2 * k + 7.2 * 3.0 / 6.4, .13, .1, .4) for k in range(4) if bq + 7.2 * k + 3.4 < E("t12") + .5]
    rl = B("t13") - .4
    for a0, a1, g in ((rl, B("t14") - .2, .13), (B("f1") - 1.5, B("f4") - .3, .10)):
        put(fade(lowpass(noise(int((a1 - a0) * SR), 15, 1.6), 300), 1.2, 1.2), a0, g * 2.2, 0, .2); t = a0 + .4
        while t < a1 - .5: put(thud(120, 40, .5), t, g, -.1, .35); put(thud(110, 40, .5), t + .17, g * .7, .1, .35); t += 1.19
    k = Wd("t16", "knocked"); [put(knock(), k + .02 + i * .21, .34, .55, .5) for i in range(3)]
    # powers
    put(click(1000, 90), B("w2") + .5, .22, -.5, .2); put(samp("Percussion_Glock/glock_medium_G4.wav", .4, L=2), Wd("w2", "lift") + .15, .13, 0, .5); u = Wd("w2", "rains"); put(whoosh(.5, 2500, 8), Wd("w2", "umbrella") + .1, .35, .5, .2); put(fade(rain(max(3, E("w2") + 2.4 - u)), .6, 1.4), u, .16, .4, .2)
    put(fade(murmur(E("w3") - B("w3") + 1.0, 3), 1, 1), B("w3") - .4, .16, 0, .4); put(fade(murmur(B("w6") - B("w4"), 9), 2, 1.5), B("w4") - .4, .12, 0, .8); [put(thud(84, 22, .7), q, .24, 0, .5) for q in (Wd("w4", "wouldnt") - .28, Wd("w5", "sees") - .1)]
    r0, r1 = B("w7") + .3, B("w10") + 2.6; put(fade(road(r1 - r0), 3.5, 3.4), r0, .34, 0, .1); hz0, hz1 = B("w10") + 1.0, E("w11") + 3.2; t = math.ceil(hz0 * 5.2 / (2 * math.pi)) * 2 * math.pi / 5.2; P = 2 * math.pi / 5.2
    while t < hz1: put(click(1350, 170), t, .10, -.1, .12); put(click(980, 190), t + P / 2, .075, -.1, .12); t += P
    for dl, p in ((3.2, .3), (5.0, -.2), (6.6, .4), (8.4, 0), (10.0, .3)): put(whoosh(3.6, 520, int(dl * 10)), B("w10") - .5 + dl - .6, .30, p, .3)
    put(fade(lowpass(noise(int((hz1 - r1 + 3) * SR), 77, 1.7), 260), 2, 2), r1 - 2, .30, 0, .2)
    # limits
    s = Wd("l4", "close"); [put(thud(58 + 5 * i, 9, .7), q, .26 - .02 * i, (-1) ** i * .5, .85) for i, q in enumerate((s, s + .8, s + 1.6, Wd("l5", "closes"), Wd("l5", "gate"), Wd("l5", "sound") + .9))]
    q = Wd("l8", "phone"); [put(alarm(2.4), q + .06 * i, .055, p, .5) for i, p in enumerate((-.7, -.2, .3, .8))]; put(fade(lowpass(noise(int(9 * SR), 55, 2.0), 60), 4, 4), q + 1.5, .9, 0, .1)
    [put(bandpass(whoosh(.35, 6000, i), 900, 5000), B("l11") + 1.0 + i / 1.75, .10, (-1) ** i * .3, .15) for i in range(int((E("l11") - B("l11") - .8) * 1.75))]
    put(phone_bell(3.0), Wd("l13", "turn"), .10, .4, .30)
    # relay, and being alone
    put(whoosh(6.5, 1500, 6), Wd("r8", "never") - 2.6, .7, 0, .5); y0, y1 = B("y1") - 1.4, B("y2") + .2; put(fade(rain(y1 - y0), 1.8, 1.4), y0, .13, 0, .15)
    t = y0 - .2 + .34; k = 0
    while t < y1 - .4: put(step(k), t, .13, -.12 + .05 * (-1) ** k, .3); t += 1 / (2 * .74); k += 1
    put(fade(murmur(B("y5") - B("y4") + .6, 5), 1.2, 1.0), B("y4") - .4, .15, 0, .4)
    n0, n1 = B("y9") - .4, B("y13") - .4; put(fade(hum(n1 - n0, 50, 1.0) + highpass(hum(n1 - n0, 100, .6), 280), 2.5, 1.6), n0, .30, 0, .2)
    for w_ in ("step", "wait", "kindly", "all"): put(scribble(.5, len(w_)), Wd("y13", w_) + 1.3, .13, .1, .2)
    # the table
    q0, q1 = B("q1") - .8, B("q6") + 1.2; t = q0 + .5
    while t < q1: put(tick(int(t) % 2), t, .030, .45, .45); t += 1.0
    [put(bandpass(whoosh(.6, 6000, 5 + i), 1200, 6000), q, .13, .5, .15) for i, q in enumerate((B("q1") + 3.0, B("q5") + 4.0))]; put(samp("VSCO_1_Percussion_varMetal_various/Fing_Cymb.wav", .3, lp=5000, L=.5), B("q2") + .4, .03, -.5, .3)
    # the room: breathing that keeps the picture's time, 4.4 s a breath, and stops when it stops
    stop = Wd("h5", "twentynine") + 25.5; h0 = B("h1") - 1.6; P = 4.4; k = math.ceil((h0 + P / 4) / P); vs = Wd("h2", "stops")
    while k * P - P / 4 < min(stop, B("f1") - 3.0):
        t = k * P - P / 4; late = max(0, min(1, (t - stop + 13) / 13)); put(breath(True, 1.75, k % 5), t, .17 * (1 - .45 * late), .25, .22); put(breath(False, 2.1, k % 4 + 7), t + 2.0, .13 * (1 - .35 * late), .25, .22); k += 1
    put(fade(lowpass(noise(int((B("f1") - h0) * SR), 88, 1.6), 400), 3, 5), h0, .055, 0, .1)
    # after
    for w_, p in (("truth", -.5), ("choice", .5)): put(switch(), Wd("f5", w_) - .35, .11, p, .5)
    put(fade(hum(E("f5") - Wd("f5", "truth") + 1.5, 100, .35), 1, 1.5), Wd("f5", "truth"), .16, 0, .2); a = B("e2") - .4; b = Wd("e2", "half"); put(thud(60, 30, .8), a + .5, .12, .2, .2); put(fade(crackle(b - a + 1.0), .6, 1.0), a + .5, .30, 0, .1); put(fade(murmur(B("e3") - Wd("e2", "everyone") + 1.0, 14), 1.4, 1.6), Wd("e2", "everyone") - .4, .15, 0, .5)
    g = Wd("e3", "good"); r = random.Random(3); [put(bird(20 + i), g + .8 + r.uniform(0, B("e5") - g + 2), .05 * r.uniform(.4, 1), r.uniform(-.8, .8), .7) for i in range(20)]
    q = Wd("e4", "catch"); put(whoosh(.5, 1800, 6), q - 1.75, .16, -.4, .2); put(thud(130, 34, .8), q + .03, .30, .25, .25)
    # the last kitchen: thirty ticks, one light
    z = B("z1"); put(fade(hum(32.2, 50, .85) + lowpass(noise(int(32.2 * SR), 1, 1.5), 500) * .10, 3, .25), z - 2.6, .34, 0, .1); [put(tick(k % 2), z + k, .080 - .02 * k / 30, .35, .30) for k in range(0, 30)]; put(switch(), z + 29.40, .32, .05, .25)
    w = reverb(highpass(wet.x, 140), ir(3.2, 3200, 9, .012)); y = dry.x + w * .55; n = int(END * SR); y = y[:n]; y[-int(.05 * SR):] *= np.linspace(1, 0, int(.05 * SR))[:, None]; sf.write("build/foley.wav", y, SR, subtype="FLOAT"); print("foley", round(n / SR, 2), "peak", round(float(np.abs(y).max()), 2))
if __name__ == "__main__": build()
