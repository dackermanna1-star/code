"""Original 20-second track, synthesised from scratch. 120 BPM, 1 beat = 0.5 s, 40 beats.
Harmony is the "royal road" (IV-V-iii-vi) in C. Every sound effect is placed on the same beat grid as the picture."""
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
SR = 48000; N = SR * 20; BT = .5
rng = np.random.default_rng(7)
def T(d): return np.arange(int(d * SR)) / SR
def f(m): return 440 * 2 ** ((m - 69) / 12)
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
def lp(x, c, o=2): return sosfilt(butter(o, c, 'low', fs=SR, output='sos'), x)
def hp(x, c, o=2): return sosfilt(butter(o, c, 'high', fs=SR, output='sos'), x)
def noise(d): return rng.standard_normal(int(d * SR))
class Bus:
    def __init__(s): s.b = np.zeros((N + SR * 4, 2))
    def add(s, x, beat, g=1., pan=0.):
        i = int(round(beat * BT * SR))
        if i < 0: x = x[-i:]; i = 0
        n = min(len(x), len(s.b) - i)
        if n <= 0: return
        if x.ndim == 1:
            a = (pan + 1) * np.pi / 4; x = np.stack([x * np.cos(a), x * np.sin(a)], 1) * 1.2
        s.b[i:i + n] += x[:n] * g
drum, bass, mus, fx, wet = Bus(), Bus(), Bus(), Bus(), Bus()
def saw(fr, d, det=0.): t = T(d); return 2 * ((t * fr * (1 + det) + rng.random()) % 1) - 1
def sq(fr, d, w=.5): t = T(d); return np.where((t * fr) % 1 < w, 1., -1.)
def env(n, a=.003, d=.2, s=0., r=.02):
    t = np.arange(n) / SR; e = np.minimum(t / a, 1) * (s + (1 - s) * np.exp(-np.maximum(t - a, 0) / d))
    k = int(r * SR); e[-k:] *= np.linspace(1, 0, k); return e
def sweepf(x, c0, c1, blocks=48):
    """time-varying low-pass by overlapping blocks"""
    n = len(x); out = np.zeros(n); h = n // blocks + 1; w = np.hanning(2 * h)
    pad = np.concatenate([np.zeros(h), x, np.zeros(2 * h)]); o = np.zeros(len(pad))
    for i in range(blocks + 1):
        s = pad[i * h:i * h + 2 * h]
        if len(s) < 2 * h: break
        c = c0 * (c1 / c0) ** (i / blocks); o[i * h:i * h + 2 * h] += sosfilt(butter(2, min(c, 20000), 'low', fs=SR, output='sos'), s) * w
    return o[h:h + n]
# ---- drums
def kick(d=.34, p=1.):
    t = T(d); ph = 2 * np.pi * np.cumsum(47 * p + 135 * np.exp(-t / .028)) / SR
    return np.tanh(1.7 * np.sin(ph) * np.exp(-t / .13)) + .25 * hp(noise(d), 3000) * np.exp(-t / .004)
def clap():
    d = .28; t = T(d); e = sum(np.where(t >= k, np.exp(-(t - k) / .009), 0) for k in (0, .011, .022)) * .6 + np.where(t >= .03, np.exp(-(t - .03) / .07), 0)
    return bp(noise(d), 900, 5200) * e
def hat(d=.05): t = T(max(d * 4, .06)); return hp(noise(max(d * 4, .06)), 7800) * np.exp(-t / d)
def tick(p=1.): # indicator relay
    d = .03; t = T(d); return (np.sin(2 * np.pi * 2350 * p * t) + .6 * np.sin(2 * np.pi * 3900 * p * t)) * np.exp(-t / .004)
def boom(d=1.1, p=1.):
    t = T(d); ph = 2 * np.pi * np.cumsum(38 * p + 90 * np.exp(-t / .07)) / SR
    return np.tanh(2 * np.sin(ph) * np.exp(-t / .3)) + .5 * lp(noise(d), 900) * np.exp(-t / .06) + .16 * bp(noise(d), 1500, 9000) * np.exp(-t / .12)
def crash(d=1.8): t = T(d); return hp(noise(d), 4200) * np.exp(-t / .42)
KP = {0: 46, 1: 46}
# ---- harmony: 2 beats per chord
F, Gc, Em, Am, C = [53, 57, 60, 64], [55, 59, 62, 65], [52, 55, 59, 62], [57, 60, 64, 67], [48, 55, 59, 64]
prog = [(4, F), (6, Gc), (8, Em), (10, Am), (12, F), (14, Gc), (16, Em), (18, Am), (20, F), (22, Gc), (32, F), (34, Gc), (36, Em), (37, Am), (38, C)]
def chord_at(b):
    c = prog[0][1]
    for s, k in prog:
        if b >= s: c = k
    return c
def stab(ch, d=.2, br=1., oct=12):
    n = int(d * SR); x = np.zeros(n)
    for m in ch + [ch[0] + 12]:
        for det in (-.004, .0035): x += saw(f(m + oct), d, det)[:n]
        x += .5 * sq(f(m + oct), d, .3)[:n]
    x = sweepf(x, 6500 * br, 900 * br, 12); return x * env(n, .002, d * .5, .0, .02) * .09
# section flags
groove = lambda b: 4 <= b < 24 or 32 <= b < 38
for k in np.arange(0, 40, 1.):
    if groove(k): drum.add(kick(), k, .95)
    if groove(k) and k % 2 == 1: c = clap(); drum.add(c, k, .52); wet.add(c, k, .16)
for s in range(160):
    b = s / 4
    if not (4 <= b < 24 or 24 <= b < 28 or 32 <= b < 38): continue
    v = [.10, .055, .0, .07][s % 4]
    if v and b < 24 or b >= 32: drum.add(hat(.018), b, v * 1.3, .25 * (-1) ** s)
    if s % 4 == 2 and groove(b): drum.add(hat(.075), b, .17, .1)
    if s % 8 in (3, 6): drum.add(tick(1 if s % 16 < 8 else .8), b, .16, -.35 if s % 16 < 8 else .35)
for b in (7.5, 7.75, 13.5, 13.75, 23.25, 23.5, 23.75): drum.add(clap(), b, .3)
# bass: octave bounce, syncopated
bp_ = [(0, 0), (.75, 0), (1, 12), (1.5, 0), (1.75, 10)]
def bnote(m, d=.2):
    n = int(d * SR); x = .7 * saw(f(m), d) + .5 * sq(f(m), d, .5) + .9 * np.sin(2 * np.pi * f(m) * T(d)); x = sweepf(x, 1900, 260, 10); return np.tanh(x * 2.2) * env(n, .003, .16, .35, .02) * .36
for b0 in list(np.arange(4, 24, 2.)) + [32., 34., 36.]:
    r = chord_at(b0)[0] - 12
    for o, i in bp_:
        rr = chord_at(b0 + o)[0] - 12; bass.add(bnote(rr + i, .2 if o != 1.5 else .11), b0 + o, .8)
# chord stabs
for b0 in list(np.arange(4, 24, 2.)) + [32., 34., 36.]:
    for o, d, g in ((.5, .16, .9), (.75, .11, .6), (1.5, .2, 1.)):
        s = stab(chord_at(b0 + o), d); mus.add(np.stack([s, np.roll(s, 330)], 1), b0 + o, .85 * g); wet.add(s, b0 + o, .22 * g)
# hook
def pluck(m, d=.24, br=1.):
    t = T(d); x = np.sin(2 * np.pi * f(m) * t + 2.2 * br * np.exp(-t / .05) * np.sin(2 * np.pi * f(m) * 2 * t)) + .35 * sq(f(m), d, .25) * np.exp(-t / .04); return x * env(len(t), .002, .12, 0, .02) * .3
hook = [(0, 76), (.5, 79), (.75, 81), (1.25, 79), (1.5, 76), (2, 74), (2.5, 76), (2.75, 79), (3.25, 74), (3.5, 72)]
for b0 in (8, 12, 16, 20, 32):
    for o, m in hook:
        if b0 + o >= 24 and b0 < 24: continue
        p = pluck(m, .24, 1.3 if b0 == 32 else 1); mus.add(p, b0 + o, .55, .18 * (-1) ** int(o * 4)); wet.add(p, b0 + o, .3)
        if b0 == 32: mus.add(pluck(m + 12, .2), b0 + o, .22, -.3)
# pad: wide saws that breathe against the kick
pad = Bus()
for b0 in list(np.arange(4, 24, 2.)) + [32., 34., 36., 37.]:
    L = 1. if b0 >= 36 else 2.; d = L * BT + .03
    for ci, m in enumerate(chord_at(b0)):
        for side, det in ((-.8, -.005), (.8, .005), (0, .0015)):
            x = saw(f(m + 12), d, det); x = lp(x, 2600 if b0 < 32 else 4200); t = T(d); pad.add(x[:len(t)] * np.minimum(t / .02, 1) * np.minimum((d - t) / .03, 1) * .055, b0, 1., side)
# ---- build 24-28 / 28-30
for i in range(8): # wheel match-cuts: ratchet + rising stab
    b = 24 + i * .25; fx.add(bp(noise(.05), 1800, 7000) * np.exp(-T(.05) / .008), b, .55, (-1) ** i * .3); drum.add(kick(.16, 1 + i * .05), b, .62)
    s = stab([57 + [0, 2, 3, 5, 7, 8, 10, 12][i]], .11, 1.2); mus.add(s, b, 1.6); wet.add(s, b, .5)
for i, m in enumerate([60, 64, 67, 71, 72, 76, 79, 83]): # each outline is a held note, stacking into a chord
    b = 26 + i * .21; d = (29.3 - b) * BT; t = T(d); x = sum(np.sin(2 * np.pi * f(m) * (1 + e) * t) for e in (-.0015, .0015)) * .5 + .25 * saw(f(m), d) * .4
    x = lp(x, 3800) * np.minimum(t / .01, 1) * (.35 + .65 * np.exp(-t / .25)) * np.minimum((d - t) / .05, 1); mus.add(x, b, .15, -.6 + i * .17); wet.add(x, b, .1)
    p = pluck(m + 12, .3); fx.add(p, b, .38, -.6 + i * .17); wet.add(p, b, .3)
for k in (28, 28.75, 29.25): drum.add(kick(), k, .8)
d = .68 * BT + .1; t = T(d); x = np.sin(2 * np.pi * np.cumsum(1500 * (40 / 1500) ** (t / d)) / SR) * .4 + bp(noise(d), 300, 5000) * .3; fx.add(x * np.minimum(t / .05, 1) * np.minimum((d - t) / .02, 1), 29.2, .5) # everything flattens
# ---- 30-32 lights
fx.add(boom(.5, 1.5) * .5, 30, .5); d = 1.5 * BT; t = T(d)
hum = (np.sin(2 * np.pi * 98 * t) + .5 * np.sin(2 * np.pi * 196 * t) + .22 * np.sin(2 * np.pi * 392 * t)) * np.minimum(t / .08, 1) * np.minimum((d - t) / .05, 1); fx.add(hum, 30, .10)
zap = lambda p=1.: hp(noise(.16), 2500) * np.exp(-T(.16) / .02) * .5 + np.sin(2 * np.pi * 1318 * p * T(.16)) * np.exp(-T(.16) / .05) * .5
fx.add(zap(), 30.02, .5); wet.add(zap(), 30.02, .5)
for b, p in ((30.9, .8), (31, 1), (31.18, .8), (31.3, 1)): fx.add(tick(p), b, .9); fx.add(zap(1.5), b, .16 if p < 1 else .35); wet.add(tick(p), b, .5)
def riser(d, lo, hi, nz=.6):
    t = T(d); k = t / d; x = bp(noise(d), 300, 12000) * nz * k ** 2; x = x + .3 * np.sin(2 * np.pi * np.cumsum(lo * (hi / lo) ** k) / SR) * k ** 2; return x * np.minimum((d - t) / .008, 1)
def whoosh(d, up=True, lo=350, hi=6500):
    t = T(d); k = t / d; e = np.sin(np.pi * k ** (1.7 if up else .6)) ** 2; x = noise(d); return sweepf(x, lo if up else hi, hi if up else lo, 24) * e
fx.add(riser(.55 * BT + .12, 90, 1400), 31.21, .8)
# ---- 0-4 intro slams
for i, (b, m) in enumerate(((0, F), (1, Gc), (2, Am), (3, Gc))):
    fx.add(boom(.6, 1.15), b, .75); s = stab([x + (12 if i == 3 else 0) for x in m], .34, 1.4); mus.add(np.stack([s, np.roll(s, 400)], 1), b, 1.65); wet.add(s, b, .9)
    drum.add(clap(), b, .4)
    for k in range(7): fx.add(tick(.55 + .05 * k), b + .1 + k * .045, .16, -.5 + k * .16)
    if i: fx.add(whoosh(.16), b - .32, .22)
for b in (3.5, 3.625, 3.75, 3.875): drum.add(clap(), b, .22 + (b - 3.5) * .5)
d = .7 * BT; t = T(d); fx.add(lp(noise(d), 260) * np.sin(np.pi * t / d) * 1.6, 2, .7, .4) # the zero rolls in
fx.add(whoosh(.3), 3.4, .42)
# ---- 4-8 SQUARE: wood-block letters, tile rattle, thunk
fx.add(boom(.7), 4, .7)
def block(m): t = T(.09); return (sq(f(m), .09, .5) * .4 + np.sin(2 * np.pi * f(m) * t)) * np.exp(-t / .018)
for i, m in enumerate([60, 62, 64, 67, 69, 72]): fx.add(block(m), 4.16 + i * .125, .4, -.5 + i * .2); wet.add(block(m), 4.16 + i * .125, .15)
for i in range(26): fx.add(tick(.35 + .5 * rng.random()), 4.05 + i * .036, .10, .6 - i * .05)
for i in range(6): fx.add(block(72 + [0, 2, 4, 7, 9, 12][i]), 6.02 + i * .09, .2, -.5 + i * .2); fx.add(block(84 - [0, 3, 5, 8, 10, 12][i]), 7.02 + i * .05, .2, .5 - i * .2)
fx.add(whoosh(.24), 7.55, .4)
# ---- 8-11 ROUNDER: seven bouncing balls
def boing(m, g=1.): t = T(.16); fr = f(m) * (1 + .35 * np.exp(-t / .03)); return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t / .05) * g
for i, m in enumerate([60, 64, 67, 69, 72, 76, 79]):
    b = 7.86 + i * .07 + .36; fx.add(boing(m), b, .42, -.6 + i * .2); fx.add(boing(m + 12), b + .46, .18, -.6 + i * .2); wet.add(boing(m), b, .2); fx.add(boing(m + 12), 10.03 + i * .06, .2, -.6 + i * .2)
d = .5 * BT; t = T(d); fx.add(np.sin(2 * np.pi * np.cumsum(180 * 7 ** ((t / d) ** 2)) / SR) * (t / d) ** 1.5 * .5 + whoosh(d) * .5, 10.5, .5) # smear
# ---- 11-14 WIDER: each push opens the stereo field
for i, b in enumerate((11, 12, 13)):
    d = .4; t = T(d); w = [.15, .55, 1.][i]; m = [48, 55, 60][i]; e = np.minimum(t / .02, 1) * np.exp(-t / .12); a = sweepf(saw(f(m), d, -.006) + saw(f(m + 7), d, .004), 300, 4200, 10) * e; c = sweepf(saw(f(m), d, .006) + saw(f(m + 7), d, -.004), 300, 4200, 10) * e
    fx.add(np.stack([a + (1 - w) * c, c + (1 - w) * a], 1), b, .24); fx.add(boom(.4, 1.3), b, .4)
fx.add(whoosh(.14), 13.7, .5); fx.add(boom(.25, 1.6), 14, .5)
# ---- 14-16 BESTSELLER: cash register, then the crowd multiplies
def bell(m, d=.7): t = T(d); return sum(a * np.sin(2 * np.pi * f(m) * r * t) * np.exp(-t / (d * k)) for r, a, k in ((1, 1, .4), (2.76, .5, .2), (5.4, .3, .1))) * .5
for b, m in ((14.5, 93), (14.62, 98)): fx.add(bell(m), b, .32, .2); wet.add(bell(m), b, .2)
fx.add(bp(noise(.08), 2000, 9000) * np.exp(-T(.08) / .015), 14.42, .5)
for b, n in ((14.5, 4), (15, 8), (15.5, 14)):
    fx.add(whoosh(.13, False), b, .3)
    for k in range(n): fx.add(block(72 + [0, 4, 7, 12][k % 4] + (b - 14.5) * 7), b + .02 + k * .4 / n, .13, rng.uniform(-.8, .8))
fx.add(whoosh(.18), 15.7, .5)
# ---- 16-18 TALLER: spring, then slide whistle
d = .5; t = T(d); fx.add(np.sin(2 * np.pi * np.cumsum(170 + 260 * t / d + 60 * np.sin(2 * np.pi * 17 * t) * np.exp(-t / .2)) / SR) * np.exp(-t / .22), 16.02, .28)
d = .42; t = T(d); fx.add(np.sin(2 * np.pi * np.cumsum(420 * 3.4 ** (1 - np.exp(-t / .13)) + 12 * np.sin(2 * np.pi * 8 * t)) / SR) * np.minimum(t / .02, 1) * np.exp(-t / .2), 16.98, .26); fx.add(boom(.4, 1.2), 17, .35)
fx.add(whoosh(.2), 17.62, .32)
# ---- 18-20 GREENER: pops and sparkle
for i in range(7): fx.add(boing(76 + [0, 2, 4, 7, 9, 12, 14][i], .8), 18.6 + i * .07, .22, -.6 + i * .2)
for i in range(16): p = bell(96 + [0, 2, 4, 7, 9][rng.integers(5)], .25); b = 18.3 + i * .1; fx.add(p, b, .06, rng.uniform(-.8, .8)); wet.add(p, b, .08)
# ---- 20-22 SHARPER: blades
def shing(d=.8): t = T(d); return (sum(np.sin(2 * np.pi * q * t + rng.random() * 6) for q in (3120, 4370, 5230, 6890, 8110)) * .12 * np.exp(-t / .16) + hp(noise(d), 6000) * np.exp(-t / .05) * .6) * np.minimum(t / .004, 1)
for b, g, p in ((20, .5, -.4), (20.1, .3, .4), (21, .38, .3)): s = shing(); fx.add(s, b, g, p); wet.add(s, b, g * .5)
fx.add(boom(.5), 20, .5); fx.add(whoosh(.35), 20.75, .12)
d = .26; t = T(d); fx.add(np.sin(2 * np.pi * np.cumsum(900 * .12 ** (t / d)) / SR) * np.sin(np.pi * t / d), 21.75, .3) # drop
# ---- 22-24 LOWER: three stomps, each deeper
for b, p in ((22.25, 1.25), (22.75, 1.05), (23.25, .85)):
    fx.add(boom(.9, p), b, .62); d = .2; t = T(d); fx.add(np.sin(2 * np.pi * np.cumsum(320 * p * np.exp(-t / .08) + 60) / SR) * np.exp(-t / .07), b, .3); fx.add(bp(noise(.2), 200, 1800) * np.exp(-T(.2) / .05), b, .35)
fx.add(riser(.27, 200, 1200, .5), 23.46, .5)
# ---- 32 drop
fx.add(boom(1.6, .95), 32, 1.15); c = crash(); fx.add(np.stack([c, np.roll(c, 900)], 1), 32, .26); wet.add(c, 32, .12)
d = .3; t = T(d); scr = sum(np.sin(2 * np.pi * np.cumsum(q * (1 - .12 * t / d) + 40 * lp(noise(d), 60)[:len(t)]) / SR) for q in (1180, 1630, 2210)) * .1 + bp(noise(d), 1200, 3200) * .25; fx.add(scr * np.sin(np.pi * t / d) ** .7, 32.12, .26, -.2) # tyres
for i in range(9): fx.add(block(60 + i * 2), [32.35, 32.4, 32.45, 32.7, 32.72, 32.95, 32.97, 32.99, 33.0][i], .14, -.6 + i * .15)
for i in range(6): fx.add(boom(.22, 1.6 + i * .1), 33.66 + i * .035, .16, -.5 + i * .2)
fx.add(whoosh(.35), 33.9, .1)
# ---- 36-38 the family: nine notes up the scale
fx.add(whoosh(.2, False), 36, .3)
for i, m in enumerate([72, 74, 76, 79, 81, 84, 86, 88, 91]): b = 36.12 + i * .115; p = pluck(m, .3, 1.4); fx.add(p, b, .5, -.6 + .6 * (i % 3)); wet.add(p, b, .3); fx.add(block(m - 12), b, .2)
fx.add(boom(.3, 1.5), 37.34, .3); fx.add(whoosh(.28), 37.55, .42)
# ---- 38 CAMRY, 39 beep-beep
fx.add(boom(1.5), 38, .85)
for i in range(5): fx.add(boom(.3, 1.3 + i * .12), 38.12 + i * .06, .32, -.5 + i * .25)
s = stab(C + [67, 71], .9, 1.3); mus.add(np.stack([s, np.roll(s, 500)], 1), 38, 1.25); wet.add(s, 38, .7); bass.add(bnote(36, .7), 38, 1.1); c = crash(1.2); fx.add(np.stack([c, np.roll(c, 700)], 1), 38, .16)
for i, m in enumerate([72, 76, 79, 83, 84, 88, 91, 95, 96]): p = pluck(m, .25); fx.add(p, 38.55 + i * .045, .3, -.7 + i * .17); wet.add(p, 38.55 + i * .045, .25)
def horn(d): # classic major-third car horn, G + B
    t = T(d); x = sum(np.tanh(2.2 * np.sin(2 * np.pi * q * t) + .7 * np.sin(4 * np.pi * q * t)) for q in (f(67), f(71))); return bp(x, 280, 4200) * np.minimum(t / .008, 1) * np.minimum((d - t) / .015, 1)
for b, d in ((39, .085), (39.25, .15)): fx.add(horn(d), b, .34); wet.add(horn(d), b, .3); drum.add(kick(.2), b, .5)
# ---- mix
def pump(depth): # duck to the kick
    g = np.ones(N + SR * 4); t = np.arange(int(.32 * SR)) / SR; shape = 1 - depth * np.exp(-t / .09)
    for k in np.arange(0, 40, 1.):
        if groove(k): i = int(k * BT * SR); g[i:i + len(t)] = np.minimum(g[i:i + len(t)], shape)
    return g[:, None]
ir_t = T(1.1); ir = np.stack([hp(noise(1.1), 350) * np.exp(-ir_t / .24), hp(noise(1.1), 350) * np.exp(-ir_t / .24)], 1); ir /= np.sqrt((ir ** 2).sum(0))
rv = np.stack([fftconvolve(wet.b[:, c], ir[:, c])[:len(wet.b)] for c in (0, 1)], 1)
mix = drum.b * .60 + bass.b * .62 * pump(.75) + mus.b * 1.75 * pump(.5) + pad.b * 1.5 * pump(.92) + hp(fx.b.T, 45).T * .74 + rv * 1.15 * pump(.4)
# presence lift so it translates to small speakers
mix = mix + .55 * np.stack([bp(mix[:, c], 700, 5200, 1) for c in (0, 1)], 1)
i0, i1 = int(29.88 * BT * SR), int(30 * BT * SR); mix[i0:i1] *= np.linspace(1, .0, i1 - i0)[:, None] ** 2 # hard hush before the lights
mix = sosfilt(butter(2, 28, 'high', fs=SR, output='sos'), mix, axis=0)[:N]
mix = mix / np.percentile(np.abs(mix), 99.7) * .95; mix = np.tanh(mix * 1.0); mix *= .86 / np.abs(mix).max()
k = int(.12 * SR); mix[-k:] *= np.linspace(1, 0, k)[:, None]
wavfile.write('track.wav', SR, (mix * 32767).astype(np.int16)); print('ok', mix.shape, 'rms per 2s', [round(float(np.sqrt((mix[i:i + SR] ** 2).mean())), 3) for i in range(0, N, SR)])
import sys
if len(sys.argv) > 1:
    for nme, x in (('drum', drum.b * .60), ('bass', bass.b * .62 * pump(.75)), ('mus', mus.b * 1.75 * pump(.5)), ('pad', pad.b * 1.5 * pump(.92)), ('fx', fx.b * .74), ('rv', rv * 1.15)):
        print(nme, [round(float(np.sqrt((x[i:i + SR] ** 2).mean())), 3) for i in range(0, N, SR)])
    # band balance of the master, dB relative to total
    m = mix.mean(1); P = np.abs(np.fft.rfft(m)) ** 2; fr = np.fft.rfftfreq(len(m), 1 / SR)
    for lo, hi in ((28, 80), (80, 200), (200, 500), (500, 1500), (1500, 4000), (4000, 9000), (9000, 20000)): print(lo, hi, round(10 * np.log10(P[(fr >= lo) & (fr < hi)].sum() / P.sum()), 1))
