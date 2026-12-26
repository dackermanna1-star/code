"""Score and sound for THE MAN WHO ERASED HIMSELF.
One theme in E minor. It is whole at the start; every day he gets rid of something, and it loses notes in a fixed order,
until only the accompaniment is left at the grave. In the last act the people who met him give the notes back.
  python sound.py <part>      render one part to /opt/m/work/stems/<part>.npz
  python sound.py mix         balance under the untouched voice, master"""
import json, os, sys; from instruments import *; from times import P, E, at, END, TL, LEAD, W; from scipy.ndimage import uniform_filter1d
O = W + 'stems'; os.makedirs(O, exist_ok=True); SH = {n: (a, b) for n, a, b in json.load(open(W + 'shots.json'))}; R = np.random.default_rng(11)
class Bus:
    """Dry instruments, a shared hall, and things that need no room."""
    def __init__(s, a, b): s.a, s.b = a, b; s.dry, s.wet, s.raw = (Mix(b - a + 14) for _ in range(3))
    def pn(s, t, n, vel=.32, dur=6., p=0., wet=.55, felt=1.): t += R.normal(0, .010); x = pan(piano(n, vel, dur, felt), p + (m(n) - 60) * .012); s.dry.add(x, t - s.a, .62); s.wet.add(x, t - s.a, wet)
    def ce(s, t, n, dur=6., vel=.4, att=1.4, rel=2.6, p=.18, wet=.6, dark=1500, seed=0): x = pan(cello(n, dur, vel, att, rel, 'pp', dark, seed), p); s.dry.add(x, t - s.a, .55); s.wet.add(x, t - s.a, wet)
    def pd(s, t, ns, dur, vel=.30, att=5., rel=6., src='cello', dark=1100, seed=0, wet=.35): x = pad([m(n) for n in ns], dur, vel, att, rel, src, dark, seed); s.raw.add(x, t - s.a, .8); s.wet.add(x, t - s.a, wet)
    def ch(s, t, ns, vel=.3, dur=9, wet=.85, sp=.03): [s.pn(t + sp * i, n, vel * (1 if i == 0 else .82), dur, 0, wet) for i, n in enumerate(ns)]
    def fx(s, t, x, g=1., wet=0.): s.raw.add(x, t - s.a, g); s.wet.add(x, t - s.a, wet) if wet else None
    def done(s, rt=5.2, amt=.42):
        h = hall(rt, .45); w = s.wet.b; y = np.stack([fftconvolve(w[:, i], h[:, i])[:len(w)] for i in (0, 1)], 1).astype(np.float32); return hp(s.dry.b + s.raw.b + y * amt, 24)
# ------------------------------------------------------------------ the theme: eight bars of slow four
CH = [('E2', 'B2', 'F#3', 'G3'), ('C2', 'G2', 'E3', 'B3'), ('G2', 'D3', 'A3', 'B3'), ('F#2', 'D3', 'A3', 'D4'), ('A2', 'E3', 'B3', 'C4'), ('G2', 'E3', 'B3', 'D4'), ('C2', 'G2', 'D3', 'E3'), ('B1', 'F#2', 'E3', 'A3')]
ME = [[(0, 'B4'), (1.5, 'A4'), (2, 'G4'), (3, 'F#4')], [(0, 'G4'), (2, 'E4')], [(0, 'D5'), (1.5, 'B4'), (2, 'A4')], [(0, 'A4'), (3, 'F#4')], [(0, 'C5'), (1.5, 'B4'), (2, 'A4'), (3, 'G4')], [(0, 'B4'), (2, 'E4')], [(0, 'G4'), (1.5, 'F#4'), (2, 'E4'), (3, 'D4')], [(0, 'E4')]]
ORDER = [(0, 1), (4, 3), (2, 1), (6, 1), (3, 1), (0, 3), (4, 1), (1, 1), (6, 3), (5, 1), (2, 2), (4, 2), (0, 2), (6, 2), (3, 0), (1, 0), (5, 0), (6, 0), (2, 0), (4, 0), (7, 0), (0, 0)]        # the order in which he loses them
def theme(b, t, bars=range(8), bar=4.7, vel=.32, gone=0, left=True, right=True, wet=.55, lv=.74, ret=.03, tr=0, cel=0., p=0.):
    lost = set(ORDER[:gone]); q = bar / 4
    for k, i in enumerate(bars):
        q2 = q * (1 + ret * k / max(1, len(bars) - 1))
        if left:
            for j, o in enumerate((0, .5, 1., 1.5, 2., 2.5)): n = CH[i][(0, 1, 2, 3, 2, 1)[j]]; b.pn(t + o * q2 * 1.02, m(n) + tr, vel * lv * (.95, .60, .62, .72, .52, .45)[j], bar * 1.15, p - .14, wet)
        for j, (o, n) in enumerate(ME[i]):
            if right and (i, j) not in lost:
                b.pn(t + o * q2 + .012, m(n) + tr, vel * (1.14 if o == 0 else .90), bar * 1.05, p + .12, wet)
                if cel: nx = ME[i][j + 1][0] if j + 1 < len(ME[i]) else 4.; b.ce(t + o * q2 - .10, m(n) + tr - 12, (nx - o) * q2 + .3, cel * (1.05 if o == 0 else .9), .45, 1.3, .22, .7, 2100, seed=i * 5 + j)
        t += q2 * 4
    return t
# ------------------------------------------------------------------ made sounds
def noise(d, c=1): return np.random.default_rng(int(d * 1000) + int(c * 77)).normal(0, 1, (int(d * SR), 2)).astype(np.float32)
def slow(n, f, seed, lo=0., hi=1.):
    r = np.random.default_rng(seed); fs = 100; k = max(4, int(n / SR * f) + 4); N_ = max(8, int(n / SR * fs) + 2); y = np.interp(np.linspace(0, k - 1, N_), np.arange(k), r.random(k)); w = max(3, int(fs / f / 2)); h = np.hanning(w + 2)[1:-1]; y = np.convolve(np.pad(y, w, 'edge'), h / h.sum(), 'same')[w:-w]; return (lo + (hi - lo) * np.interp(np.arange(n) / SR, np.arange(N_) / fs, y)).astype(np.float32)
def air(d, a=140, b=900, g=.02, seed=1): x = bp(noise(d, seed), a, b, 1); return x * slow(len(x), .22, seed, .45, 1.)[:, None] * g
def wind(d, g=.03, seed=2):
    n = int(d * SR); y = np.zeros((n, 2), np.float32)
    for i, (a, b, k) in enumerate(((90, 320, 1.), (320, 900, .5), (900, 2600, .16))): z = bp(noise(d, seed * 5 + i), a, b, 1)[:n]; e = slow(n, .16 + .07 * i, seed * 3 + i) ** 1.7; y += z * np.stack([e, slow(n, .16 + .07 * i, seed * 3 + i + 40) ** 1.7], 1) * k
    return y * g
def sea(d, g=.05, near=.5, seed=1, period=8.2):
    """Waves on a flat beach: each one rises, breaks, and drags the water back through the sand."""
    n = int(d * SR); r = np.random.default_rng(seed); y = bp(noise(d, seed), 60, 420, 1)[:n] * slow(n, .12, seed, .5, 1.)[:, None] * .55; lo_, mi, hi = bp(noise(d, seed + 1), 120, 900, 1)[:n], bp(noise(d, seed + 2), 700, 3200, 1)[:n], bp(noise(d, seed + 3), 2600, 9000, 1)[:n]; t = np.arange(n) / SR; tw = -r.uniform(0, period)
    while tw < d:
        a = r.uniform(.6, 1.15); p = r.uniform(-.6, .6); u = t - tw; i0, i1 = max(0, int(tw * SR)), min(n, int((tw + period * 1.7) * SR)); s = slice(i0, i1); u = u[s]; up = 1 / (1 + np.exp(-(u - 1.7) / .28)); e1 = up * np.exp(-np.maximum(0, u - 2.0) / 1.5); e2 = up * np.exp(-np.maximum(0, u - 2.3) / 2.1); e3 = np.exp(-((u - 4.6) / 1.5) ** 2) + .5 * up * np.exp(-np.maximum(0, u - 2.4) / 1.2); L = np.array([np.cos((p + 1) * np.pi / 4), np.sin((p + 1) * np.pi / 4)]) * 1.4
        y[s] += (lo_[s] * e1[:, None] * .95 + mi[s] * e2[:, None] * (.25 + .5 * near) + hi[s] * e3[:, None] * .34 * near) * a * L; tw += period * r.uniform(.72, 1.2)
    return y * g
def hum(d, g=.02, seed=3): n = int(d * SR); t = np.arange(n) / SR; x = sum(k * np.sin(2 * np.pi * f * t + f) for f, k in ((49, .30), (98, .75), (147, .34), (196, .30), (294, .14), (392, .08))); return (st(x.astype(np.float32)) * .24 * slow(n, .5, seed, .85, 1.)[:, None] + bp(noise(d, seed), 1800, 8000, 1)[:n] * .16 + bp(noise(d, seed + 1), 200, 900, 1)[:n] * .12) * g
def town(d, g=.03, seed=4):
    n = int(d * SR); y = bp(noise(d, seed), 70, 380, 1)[:n] * slow(n, .1, seed, .4, 1.)[:, None] + bp(noise(d, seed + 1), 380, 1400, 1)[:n] * slow(n, .2, seed + 1, .05, .4)[:, None]; r = np.random.default_rng(seed); q = r.uniform(1, 5)
    while q < d - 1: L = r.uniform(4, 8); k = min(n - int(q * SR), int(L * SR)); u = np.linspace(0, 1, k); e = np.exp(-((u - .5) / .17) ** 2); pn_ = (np.clip((u - .5) / .3, -1, 1) * r.choice([-1, 1]) + 1) * np.pi / 4; y[int(q * SR):int(q * SR) + k] += bp(noise(L, r.integers(99)), 110, 900, 1)[:k] * (e * r.uniform(.4, .9))[:, None] * np.stack([np.cos(pn_), np.sin(pn_)], 1); q += r.uniform(5, 12)
    return y.astype(np.float32) * g
def engine(d, g=.04, f=27., road=.6, seed=5):
    n = int(d * SR); t = np.arange(n) / SR; ph = 2 * np.pi * np.cumsum(f * (1 + .05 * (slow(n, .25, seed) - .5))) / SR; x = sum(np.sin(ph * h + h * .7) / h ** 1.15 * (1.25 if h % 3 == 0 else .8) for h in range(1, 11)); return (lp(st(x.astype(np.float32)), 240, 2) * .36 + bp(noise(d, seed), 60, 520, 1)[:n] * road * slow(n, .4, seed + 1, .7, 1.)[:, None]) * g
def click(f=2300, g=.10, body=310): n = int(.12 * SR); t = np.arange(n) / SR; r = np.random.default_rng(int(f)); x = r.normal(0, 1, n) * np.exp(-t / .0016) * .8 + np.sin(2 * np.pi * f * t) * np.exp(-t / .004) * .4 + np.sin(2 * np.pi * body * t) * np.exp(-t / .016) * .5; return st(hp(st(x.astype(np.float32)), 90)[:, 0]) * g
def step(g=.12, f=66, seed=0, muff=420, sand=0.):
    n = int(.42 * SR); t = np.arange(n) / SR; r = np.random.default_rng(seed); f = f * r.uniform(.92, 1.08); x = np.sin(2 * np.pi * (f * t + 5 * (1 - np.exp(-t / .03)) * .3)) * np.exp(-t / .075) * (1 - sand) + .5 * r.normal(0, 1, n) * np.exp(-t / .013); h = int(r.uniform(.07, .10) * SR); y = x.copy(); y[h:] += .38 * x[:-h]; y = lp(st(y.astype(np.float32)), muff, 1)
    if sand: z = r.normal(0, 1, n) * (np.exp(-((t - .07) / .05) ** 2) + .7 * np.exp(-((t - .22) / .06) ** 2)); y += bp(st(z.astype(np.float32)), 500, 3600, 1) * sand * .5
    return y * g
def steps(b, t0, t1, dt=.60, g=.08, muff=420, sand=0., p=(0, 0), wet=.4):
    t, i = t0, 0
    while t < t1: u = (t - t0) / max(.1, t1 - t0); b.fx(t + R.normal(0, .012), pan(step(g * R.uniform(.8, 1.1), 64, i, muff, sand), p[0] + (p[1] - p[0]) * u + (.08 if i % 2 else -.08)), 1., wet); t += dt; i += 1
def thud(g=.2, f=48, dec=.16): n = int(.9 * SR); t = np.arange(n) / SR; x = np.sin(2 * np.pi * (f * t + 1.1 * (1 - np.exp(-t / .03)))) * np.exp(-t / dec) + np.random.default_rng(3).normal(0, 1, n) * np.exp(-t / .010) * .25; return lp(st(x.astype(np.float32)), 420, 1) * g
def metal(fs, dec, g, seed=0): n = int(1.4 * SR); t = np.arange(n) / SR; r = np.random.default_rng(seed); x = sum(r.uniform(.4, 1) * np.sin(2 * np.pi * f * r.uniform(.98, 1.02) * t + r.uniform(0, 6)) * np.exp(-t / (dec * r.uniform(.5, 1.2))) for f in fs); return st((x * (1 - np.exp(-t / .0008))).astype(np.float32)) * g / len(fs) ** .5
def keys(g=.05, n=7, spread=.7, seed=1):
    r = np.random.default_rng(seed); y = np.zeros((int((spread + 1.5) * SR), 2), np.float32)
    for i in range(n): x = pan(metal(r.uniform(2600, 7800, 6), .07, 1., int(r.integers(999))), r.uniform(-.3, .3)); k = int(r.uniform(0, spread) ** 1.2 * SR); y[k:k + len(x)] += x[:len(y) - k] * r.uniform(.3, 1)
    return y * g
def flap(g=.12): y = metal((420, 760, 1130, 1720, 2600), .10, 1., 4); z = metal((390, 720, 1210), .06, .6, 5); k = int(.16 * SR); y[k:] += z[:-k]; c = click(1500, .5, 230); y[:len(c)] += c; y[k:k + len(c)] += c * .6; return y * g
def swish(d=.7, a=500, b=5000, g=.05, seed=1, pk=.4, w=.18): x = bp(noise(d, seed), a, b, 1); u = np.linspace(0, 1, len(x)); return x * np.exp(-((u - pk) / w) ** 2)[:, None].astype(np.float32) * g
def tear(d=.9, g=.10, seed=1): n = int(d * SR); r = np.random.default_rng(seed); u = np.linspace(0, 1, n); imp = (r.random(n) < .010 + .02 * u) * r.normal(0, 1, n); x = np.convolve(imp, np.exp(-np.arange(180) / 26.), 'same') * 2.2 + r.normal(0, .25, n); return bp(st(x.astype(np.float32)), 700, 7500, 1) * (np.sin(np.pi * u ** .8) ** .6)[:, None].astype(np.float32) * g
def scratch(d, g=.02, seed=1):
    """A pen on card."""
    n = int(d * SR); x = bp(noise(d, seed), 1800, 6800, 1)[:n]; e = np.clip(slow(n, 5.2, seed) * 2.4 - .7, 0, 1) * (.6 + .4 * slow(n, 15, seed + 1)); return x * e[:, None] * g
def slide(d=1.6, g=.09, seed=1): x = bp(noise(d, seed), 90, 1100, 1); u = np.linspace(0, 1, len(x)); return x * (np.sin(np.pi * np.clip(u * 1.04, 0, 1)) ** .7 * slow(len(x), 9, seed, .55, 1.))[:, None].astype(np.float32) * g
def fadein(x, a=.8, b=.8): return fade(x, min(a, len(x) / SR / 2), min(b, len(x) / SR / 2))
# ------------------------------------------------------------------ a place for every shot
def amb(names, extra=None):
    a, b = SH[names[0]][0] - 1, SH[names[-1]][1] + 1.5; s = Bus(a, b); (extra(s) if extra else None); return a, s
def bed(s, name, fn, *q, pre=.5, post=.6, g=1., wet=0., **k): a, b = SH[name]; d = b - a + pre + post; s.fx(a - pre, fadein(fn(d, *q, **k), pre + .5, post + .5), g, wet)
def fx1():
    a, s = amb(['c1', 'drawer']); A = lambda n: SH[n][0]; B = lambda n: SH[n][1]
    for n in ('c1', 'c2', 'c3'): bed(s, n, hum, .040, pre=.05, post=.05); bed(s, n, town, .030, seed=len(n) + ord(n[1]))
    steps(s, A('c1') + 1.2, B('c1') - 1.5, .62, .055, 300, p=(-.3, .4)); steps(s, A('c2') + .6, B('c2') - .4, .62, .055, 300, p=(.4, -.3)); steps(s, A('c3') + .8, B('c3') - 1., .62, .055, 300, p=(-.3, .4)); [s.fx(A(n) - .03, click(1700, .045, 180), 1., .2) for n in ('c2', 'c3', 'monitors')]
    bed(s, 'monitors', hum, .055, seed=9); r = np.random.default_rng(2); [s.fx(q, click(r.uniform(1300, 2400), .022, 160), 1., .3) for q in np.arange(A('monitors') + 1, B('monitors') - 1, 1.37)]; bed(s, 'slices', hum, .040, seed=12); x = swish(3.2, 60, 900, .10, 5, .86, .12); s.fx(B('slices') - 2.9, x)
    bed(s, 'derry', town, .055, seed=21); s.fx(A('derry') + 1, fadein(engine(SH['derry'][1] - A('derry'), .035, 21., .3), 3, 3)); bed(s, 'nothing', air, 120, 500, .012, 7); bed(s, 'bus', engine, .085, 29., .8); bed(s, 'arrive', town, .040, seed=31); s.fx(A('arrive'), fadein(engine(5., .050, 24.), .3, 4)); steps(s, at(11, 'walks') - .6, E(11) + .6, .60, .05, 360)
    bed(s, 'key', air, 110, 600, .014, 9); s.fx(P(12) + .6, keys(.030, 6, .6, 3), 1., .4); s.fx(E(12) - .4, keys(.034, 8, .8, 5), 1., .4); s.fx(E(12) + .3, thud(.05, 90, .05), 1., .3)
    bed(s, 'register', air, 110, 500, .010, 10); n0, two, a0 = P(13) - .1, at(13, 'two'), P(14) + .6; s.fx(n0, scratch(max(.5, two - .5 - n0), .055, 1), 1., .15); s.fx(two + .1, scratch(.65, .060, 2), 1., .15); s.fx(a0, scratch(2.3, .055, 3), 1., .15); s.fx(a0 + 2.7, scratch(2.2, .055, 4), 1., .15)
    t = P(15) - .4; r = np.random.default_rng(4)
    while t < B('directory') - .4: s.fx(t, pan(click(r.uniform(2200, 3600), .012, 500), r.uniform(-.5, .5)), 1., .3); t += .16 if at(15, 'But') - .5 < t < at(15, 'But') + 1.8 else .55
    bed(s, 'four', air, 100, 420, .014, 13); s.fx(A('drawer') + .2, slide(2.2, .075, 3), 1., .3); s.fx(A('drawer') + 2.3, thud(.09, 70, .07), 1., .4); return a, s.done(3.2, .30)
def fx2():
    a, s = amb(['saturday', 'bags']); A = lambda n: SH[n][0]; B = lambda n: SH[n][1]; bed(s, 'saturday', town, .040, seed=41); bed(s, 'stamps', air, 200, 1100, .010, 17); [s.fx(at(18, w), swish(.35, 900, 6000, .022, i, .35), 1., .3) for i, w in enumerate(('buys', 'Eight', 'ten', 'airmail'))]; bed(s, 'inside', air, 90, 400, .026, 18); s.fx(A('inside') + .4, flap(.050), 1., .5); s.fx(B('inside') - 1.6, flap(.030), 1., .6); bed(s, 'indoors', hum, .034, seed=23, pre=.05, post=.05); bed(s, 'indoors', town, .018, seed=24); bed(s, 'outside', town, .048, seed=25); s.fx(B('outside') - 2.2, flap(.040), 1., .5)
    d = B('copy') - A('copy') + 1; n = int(d * SR); t = np.arange(n) / SR; w = lp(noise(d, 3), 1500, 1) * (.6 + .4 * np.sin(2 * np.pi * 3.1 * t))[:, None].astype(np.float32); s.fx(A('copy') - .3, fadein(w * .020 + hum(d, .034, 26), .6, .3)); s.fx(at(20, 'worked') - .1, swish(1.4, 300, 6500, .050, 8, .25, .16)); s.fx(A('static'), fadein(bp(noise(B('static') - A('static'), 4), 500, 7000, 1) * .020, .05, .6))
    bed(s, 'walks', town, .034, seed=27); bed(s, 'edge', hum, .034, seed=28); steps(s, A('edge') + .5, B('edge') - .5, .62, .050, 330, p=(-.5, .7)); bed(s, 'said', air, 120, 500, .011, 29); bed(s, 'blind', town, .046, seed=30); steps(s, A('blind') + 4, B('blind') - 1.5, .60, .035, 420, p=(.7, -.7)); s.fx(B('blind') - 2.6, thud(.07, 80, .06), 1., .4)
    bed(s, 'scanner', engine, .050, 24.5, .25, seed=31); d = B('scanner') - A('scanner'); s.fx(A('scanner'), fadein(st((np.sin(2 * np.pi * 123.5 * np.arange(int(d * SR)) / SR) * .5 + np.sin(2 * np.pi * 247 * np.arange(int(d * SR)) / SR) * .2).astype(np.float32)) * .010, 1, 1)); bed(s, 'bags', air, 100, 500, .014, 32); return a, s.done(3.4, .30)
def fx3():
    a, s = amb(['taxi', 'board']); A = lambda n: SH[n][0]; B = lambda n: SH[n][1]; car = lambda n, g, sd: bed(s, n, engine, g, 33., .9, seed=sd); s.fx(A('taxi') + .2, thud(.11, 62, .08), 1., .15); car('taxi', .065, 41); bed(s, 'drive', wind, .040, 42); car('drive', .022, 43); bed(s, 'mountain', wind, .060, 44); bed(s, 'mountain', sea, .035, .25, 45); r = at(30, 'rub'); s.fx(r - .3, fade(bp(noise(3.2, 6), 900, 4200, 1) * (np.abs(np.sin(2 * np.pi * 2.3 * np.arange(int(3.2 * SR)) / SR)) ** 1.5)[:, None].astype(np.float32) * .024, .2, .6))
    bed(s, 'looks', sea, .075, .6, 46); bed(s, 'looks', wind, .035, 47); s.fx(A('looks') + .1, thud(.10, 62, .08), 1., .2); bed(s, 'turnback', sea, .070, .7, 48); steps(s, A('turnback') + .3, B('turnback') - 1.4, .60, .040, 500, .8, wet=.1); car('note', .055, 49); s.fx(A('note') + 1.2, swish(.5, 1200, 7000, .030, 7), 1., .1)
    for n in ('closed', 'flat', 'restaurant', 'firstlook'): s.fx(A(n) + .05, click(1500, .075, 210), 1., .5); s.fx(A(n) + .08, thud(.05, 74, .05), 1., .5)
    bed(s, 'firstlook', sea, .050, .4, 50); bed(s, 'keyback', air, 110, 600, .016, 51); s.fx(at(34, 'hands') + .1, keys(.050, 9, .5, 8), 1., .4); s.fx(at(34, 'hands') + .7, thud(.06, 90, .05), 1., .3); bed(s, 'waits', town, .056, seed=52); bed(s, 'two', town, .044, seed=53); bed(s, 'missing', town, .034, seed=54); c = bp(noise(B('coffee') - A('coffee') + 1, 8), 250, 1500, 1); s.fx(A('coffee') - .4, fadein(c * slow(len(c), 3.5, 5, .3, 1.)[:, None] * .022, .5, .8)); s.fx(A('coffee') + .9, metal((2100, 3300, 4700, 6100), .09, .045, 7), 1., .4)
    tr = at(38, 'tears'); s.fx(tr - .05, tear(.95, .026, 1), 1., .15); s.fx(tr + 1.5, tear(.8, .020, 2), 1., .15); bed(s, 'behind', air, 80, 260, .016, 55); q = A('board') + .25; r = np.random.default_rng(7)
    while q < A('board') + 3.4: s.fx(q, pan(click(r.uniform(1100, 2100), .030 * (1 - .22 * (q - A('board'))), 420), r.uniform(-.6, .6)), 1., .3); q += r.uniform(.012, .05)
    bed(s, 'board', town, .044, seed=56); return a, s.done(3.0, .30)
def fx4():
    a, s = amb(['business', 'lastone']); A = lambda n: SH[n][0]; B = lambda n: SH[n][1]; bed(s, 'business', town, .044, seed=61); bed(s, 'business', engine, .050, 22., .3, seed=62); x = sea(B('hours') - A('hours') + 1.4, .080, .6, 63, 3.6); s.fx(A('hours') - .6, fadein(x, 1, 1)); t0 = A('sixteen') - .6; d = B('neverdark') - t0 + 1; s.fx(t0, fadein(sea(d, .070, .55, 64), 1.2, 1.5)); s.fx(t0, fadein(wind(d, .030, 65), 2, 2)); steps(s, A('sixteen') + .8, B('sixteen') - 1., .62, .045, 500, .8, p=(-.6, .6), wet=.1); steps(s, A('deliberately') + 1.5, B('deliberately') - 1.2, .92, .060, 520, .9, p=(-.1, .1), wet=.1); m0 = A('five_pm'); [s.fx(m0 + .3 + q, pan(metal((1900, 2850, 4200), .30, .012, int(q * 9)), .4), 1., .5) for q in (0, .8, 1.3, 2.0)]
    t0 = A('benchshot') - .6; s.fx(t0, fadein(sea(B('lastone') - t0 + 3, .082, .8, 66, 9.), 1.2, 3.)); s.fx(t0, fadein(wind(B('lastone') - t0 + 2, .022, 67), 2, 3)); return a, s.done(3.0, .20)
def fx5():
    a, s = amb(['fog', 'allthereis']); A = lambda n: SH[n][0]; B = lambda n: SH[n][1]; t0 = A('fog') - .5; s.fx(t0, fadein(lp(sea(B('folded') - t0 + 1, .085, .35, 71, 9.5), 1500, 1), 3., 1.5)); st_ = at(48, 'see') - .6; steps(s, st_ - 12, st_, .38, .030, 460, .7, p=(-.7, .0), wet=.4); bed(s, 'marble', sea, .055, 1., 72, 4.); bed(s, 'everywhere', air, 110, 420, .010, 73); bed(s, 'label', air, 1200, 5000, .004, 74); bed(s, 'inventory', hum, .018, seed=75)
    for w in ('hundred', 'tissues', 'Plasters', 'aspirin', 'soap'): s.fx(at(53, w) - .1, thud(.035, 130, .03), 1., .3); s.fx(at(53, w) - .1, click(1400, .018, 420), 1., .3)
    for w in ('wallet', 'glasses', 'stamps', 'bag', 'purple'): s.fx(at(54, w), swish(1.2, 1500, 7000, .015, len(w), .3, .22), 1., .5)
    d = B('drift') - A('drift') + 1.; n = int(d * SR); x = lp(noise(d, 76), 190, 2) * slow(n, .3, 77, .5, 1.)[:, None] * .12; r = np.random.default_rng(8)
    for q in np.sort(r.uniform(.5, d - 2, 16)): f0 = r.uniform(280, 640); k = int(.09 * SR); u = np.arange(k) / SR; z = pan(st((np.sin(2 * np.pi * (f0 * u + f0 * 3 * u * u)) * np.sin(np.pi * u / .09)).astype(np.float32)), r.uniform(-.6, .6)); i = int(q * SR); x[i:i + k] += z * .010
    s.fx(A('drift') - .4, fadein(x, 1.2, 1.5), 1., .4); b0 = SH['heart'][0]; stop = at(56, 'heart') + .25; on = at(56, 'But') - .1; q0 = b0 + np.ceil((on - b0) / 1.18) * 1.18
    for q in np.arange(q0, stop, 1.18): g = .24 * (1 - .4 * max(0, 1 - (stop - q) / 3)); s.fx(q + .31 * 1.18, thud(g, 44, .10), 1., .25); s.fx(q + .31 * 1.18 + .30, thud(g * .6, 52, .07), 1., .25)
    x = noise(1, 1) * 0; bed(s, 'heart', air, 60, 200, .012, 78); bed(s, 'reading', hum, .016, seed=79); [s.fx(q, swish(2.2, 300, 1400, .014, 3, .5, .25), 1., .3) for q in np.arange(A('reading') + 1, B('reading') - 2, 4.73)]
    d = B('blood') - A('blood') + 1; n = int(d * SR); t = np.arange(n) / SR; tn = at(58, 'found') - 1 - A('blood') + .4; sp = 1 - .93 * np.clip((t - tn + 1) / 3.6, 0, 1) ** 2 * (3 - 2 * np.clip((t - tn + 1) / 3.6, 0, 1)); ph = 2 * np.pi * np.cumsum(176 * sp) / SR; x = (np.sin(ph) + .5 * np.sin(2 * ph) + .22 * np.sin(3 * ph)) * sp ** .8; s.fx(A('blood') - .4, fadein(st(x.astype(np.float32)) * .016 + bp(noise(d, 9), 200, 1600, 1)[:n] * (sp ** 2 * .020)[:, None].astype(np.float32), .8, .8)); bed(s, 'aspirin', air, 100, 500, .012, 80)
    t0 = A('allthereis'); dd = B('allthereis') - t0 + 1; x = sea(dd, .075, .7, 81, 9.); s.fx(t0 - .3, fadein(x * np.linspace(.35, 1.15, len(x))[:, None].astype(np.float32), 2, 1.5)); s.fx(t0, fadein(wind(dd, .028, 82), 2, 2)); return a, s.done(3.4, .30)
def fx6():
    a, s = amb(['teeth', 'unmarked']); A = lambda n: SH[n][0]; B = lambda n: SH[n][1]; bed(s, 'teeth', air, 100, 500, .012, 91); bed(s, 'hoursofcare', hum, .024, seed=92); s.fx(A('hoursofcare') + .1, click(1700, .040, 260), 1., .4); s.fx(A('hoursofcare') + 3.6, metal((3100, 4800, 7200), .12, .010, 3), 1., .5); bed(s, 'chart', air, 300, 1600, .008, 93); bed(s, 'drawers', hum, .036, seed=94); s.fx(A('drawers') + .5, slide(1.2, .040, 5), 1., .7); s.fx(A('drawers') + 1.7, thud(.07, 74, .08), 1., .9); bed(s, 'nomatch', hum, .022, seed=95)
    r = np.random.default_rng(5); q = A('nomatch') + .4; e = at(63, 'nothing') - .1
    while q < e: s.fx(q, pan(click(r.uniform(2500, 3300), .012, 700), .4), 1., .3); q += .526
    d = B('press') - A('press') + .8; n = int(d * SR); t = np.arange(n) / SR; st0 = at(63, 'nobody') - .6 - A('press'); v = 1 - np.clip((t - st0 + 1.6) / 3.0, 0, 1) ** 2 * (3 - 2 * np.clip((t - st0 + 1.6) / 3.0, 0, 1)); ph = np.cumsum(2.6 * v) / SR; x = bp(noise(d, 6), 90, 1500, 1)[:n] * (v * (.5 + .5 * np.abs(np.sin(np.pi * ph)) ** 6))[:, None].astype(np.float32) * .055; k = np.flatnonzero(np.diff(np.floor(ph))); [s.fx(A('press') - .2 + i / SR, thud(.075, 66, .06), 1., .3) for i in k]; s.fx(A('press') - .2, fadein(x, .3, .4), 1., .2)
    bed(s, 'mortuary', hum, .050, seed=96); t0 = A('burial') - .3; s.fx(t0, fadein(wind(B('unmarked') - t0 + 1.5, .085, 97), 1.5, 2.5)); return a, s.done(3.8, .34)
def fx7():
    a, s = amb(['didit', 'calling']); A = lambda n: SH[n][0]; B = lambda n: SH[n][1]; t0 = A('didit') - .4; d = B('didit') - t0 + 1; s.fx(t0, fadein(sea(d, .070, .6, 101), 2, 1.6)); s.fx(t0, fadein(wind(d, .040, 102), 2, 1.6)); g0 = at(66, 'managed') - 1.6; steps(s, A('didit') + .4, g0 + 2.2, .51, .050, 500, .9, wet=.1); x = bp(noise(7., 5), 700, 6500, 1); u = np.arange(len(x)) / SR; s.fx(g0 + .2, x * (np.clip(u / 2.2, 0, 1) ** 1.5 * np.exp(-np.maximum(0, u - 2.6) / 1.3) * (.6 + .4 * slow(len(x), 7, 3)))[:, None].astype(np.float32) * .040, 1., .3)
    bed(s, 'known', air, 120, 600, .010, 103); q = at(69, 'would', 1) - .1; s.fx(q + .5, swish(2.6, 500, 6000, .055, 4, .5, .2), 1., .2); bed(s, 'column', air, 110, 500, .010, 104); s.fx(P(70) + .1, scratch(max(1., E(70) - 1.9 - P(70)), .022, 9)[::-1].copy(), 1., .2); bed(s, 'falling', air, 200, 1200, .009, 105); [s.fx(A('falling') + .6 + i * .55, swish(.5, 1500, 7000, .010, i, .4), 1., .4) for i in range(8)]
    dr = at(72, 'opened') - .3; t0 = A('letter') - .4; d = B('knew') - t0 + .6; s.fx(t0, fadein(air(d, 90, 420, .020, 106), 1, 1)); s.fx(t0, fadein(town(d, .014, 107), 1, 1)); s.fx(dr - .42, flap(.060), 1., .35); s.fx(dr + .30, metal((460, 820, 1300), .07, .030, 6), 1., .3); s.fx(dr + .80, swish(.35, 400, 4500, .055, 6, .25, .12), 1., .3); s.fx(dr + .80, thud(.030, 150, .025), 1., .3); w = at(72, 'person') - 1.5; steps(s, w, w + 1.9, .58, .070, 520, p=(-.6, -.2), wet=.35); [s.fx(q, click(2600, .008, 900), 1., .4) for q in np.arange(t0 + .6, B('letter') - .3, 1.)]; s.fx(A('knew') + .15, swish(.6, 900, 6000, .026, 9, .3), 1., .2)
    c0 = at(74, 'Perhaps', 1) - .5; e = E(74) + 1.; s.fx(c0 + .6, slide(max(1.5, e - c0 - .8), .070, 8), 1., .3); s.fx(e - .15, thud(.13, 58, .09), 1., .45); bed(s, 'promise', air, 90, 380, .013, 108); bed(s, 'lit', town, .030, seed=109); bed(s, 'lit', wind, .020, 110); bed(s, 'calling', air, 80, 360, .017, 111); [s.fx(q, pan(click(2100 if i % 2 else 1800, .014, 620), -.3), 1., .5) for i, q in enumerate(np.arange(A('calling') + .8, B('calling') - .6, 1.))]; return a, s.done(3.6, .32)
def fx8():
    a, s = amb(['quiet', 'left']); A = lambda n: SH[n][0]; B = lambda n: SH[n][1]; t0 = A('quiet') - .4; d = B('evening') - t0 + .8; s.fx(t0, fadein(sea(d, .070, .7, 121), .8, 1.)); bed(s, 'sawhimoff', wind, .080, 122); bed(s, 'onefile', air, 100, 420, .010, 123); bed(s, 'thirteen', air, 70, 260, .018, 124); r = np.random.default_rng(12); gn = at(79, 'got') - .1
    for i in range(13):
        t = A('thirteen') + r.uniform(.2, .8)
        while t < (B('thirteen') - .8 if i == 0 else gn + .4 + (12 - i) * .13): s.fx(t, pan(step(.010 if i else .018, 78, i, 520), (i - 6) * .13), 1., .5); t += .47
    t0 = A('left') - .5; d = END - t0; s.fx(t0, fadein(sea(d, .072, .6, 125, 9.), 2., 5.)); s.fx(t0, fadein(wind(d, .026, 126), 3, 5)); steps(s, A('left') + .8, E(81) + 6, .50, .045, 500, .9, p=(-.3, .8), wet=.1); return a, s.done(3.0, .20)
# ================================================================== the score
def m1():
    """Opening and Friday. The tune is still whole."""
    a, b = 0., P(18) - 1; s = Bus(a, b); s.pd(.4, ['E2', 'B2'], P(5) - 2, .17, 6, 6, dark=650); s.pn(.6, 'E2', .30, 10, wet=.9); s.pn(at(1, 'purple') - .1, 'B3', .22, 8); s.pn(E(1) + .15, 'E4', .18, 7); s.pn(E(2) + .3, 'F#4', .17, 7); s.pn(E(3) + .3, 'E4', .17, 7); s.pn(at(4, 'thirteen') - .05, 'C2', .30, 10, wet=.9); s.pn(at(4, 'thirteen'), 'G3', .20, 8); s.pn(E(4) + .8, 'B3', .18, 8)
    s.pd(P(5) - 1.2, ['C2', 'G2', 'D3'], P(6) - P(5) + 1, .22, 3, 4, dark=850); r = np.random.default_rng(3); q = P(5); sc = ['E4', 'B3', 'F#4', 'G4', 'D4', 'A4']
    while q < E(5): s.pn(q, sc[r.integers(6)], r.uniform(.10, .17), 4, r.uniform(-.6, .6), .8); q += r.uniform(.8, 1.7)
    s.pd(P(6) - 1, ['A1', 'E2', 'C3'], P(7) - P(6), .22, 3, 4, dark=850); s.ce(at(6, 'dead') - .3, 'A2', 6, .34, 1.6, 3); s.ce(at(6, 'dead') + 4.6, 'E3', max(3, P(7) - at(6, 'dead') - 4), .28, 2, 3, -.2); s.ch(P(7) - .1, ['B1', 'F#2', 'E3'], .28); s.pd(P(7) - .5, ['B1', 'F#2', 'E3'], E(7) - P(7) + 1.2, .22, 2, 2.5, dark=900)
    t = E(7) + 1.0; s.pd(t - .6, ['E2', 'B2', 'G3'], 10, .28, 1.5, 5, dark=1300); q = theme(s, t, [0, 1], 4.55, .42, cel=.36); s.ch(q, ['E2', 'B2', 'G3', 'B3'], .30, 10)
    s.pd(P(8) + 3, ['E2', 'B2'], P(9) - P(8) - 2, .15, 5, 5, dark=700); [s.pn(at(8, w) - .05, n, .18, 7) for w, n in (('Friday', 'G3'), ('camera', 'F#3'), ('black', 'E3'))]; s.pn(at(9, 'nothing') - .1, 'C2', .26, 10, wet=.9); s.pd(P(9) - .6, ['C2', 'G2'], P(10) - P(9), .14, 4, 5, dark=600); [s.pn(at(9, w, k) + .1, n, .15, 7, 0, .9) for w, k, n in (('flight', 0, 'B4'), ('ferry', 0, 'A4'), ('dream', 0, 'E4'), ('Already', 0, 'G4'))]
    theme(s, P(10) - .9, [0, 1, 2], 4.7, .30); s.ce(P(10), 'E3', 7, .24, 3, 4); s.ce(P(10) + 8, 'D3', 6, .24, 3, 5); theme(s, P(11) + .3, [3], 4.7, .24); s.pd(P(11) - 1, ['F#2', 'D3', 'A3'], P(12) - P(11) + 1, .16, 4, 5, dark=900); s.pn(at(11, 'full'), 'A2', .20, 7); s.pn(E(11) + .2, 'E3', .18, 7)
    s.pd(P(12) + 1, ['A2', 'E3'], P(13) - P(12) - 1, .14, 4, 4, dark=750); s.pn(at(12, 'cash'), 'C4', .16, 7); s.pn(at(12, 'June') + .3, 'B3', .16, 7); s.pn(E(13) + .2, 'E2', .26, 10, wet=.9); s.pn(E(13) + .24, 'B2', .20, 9, wet=.9); s.pn(E(14) + .5, 'F#4', .15, 8, wet=.9)
    s.pd(P(15) - .6, ['C2', 'G2', 'F#3'], P(16) - P(15), .18, 3, 5, dark=800); s.pn(at(15, 'four') - .05, 'C2', .30, 10, wet=.9); s.pn(at(15, 'four'), 'F#3', .22, 9, wet=.9); theme(s, P(16) + .2, [4, 5, 6], 4.75, .25, lv=.68); s.ce(P(16) + 2, 'A2', 9, .22, 3, 4); s.ch(P(17) - .2, ['B1', 'F#2', 'E3', 'A3'], .20); s.pn(at(17, 'he') + .1, 'E4', .16, 8); s.ch(E(17) + .9, ['E2', 'B2', 'F#3', 'G3'], .26, 9); return a, s.done(5.4, .45)
def m2():
    """Saturday. Four notes gone, then the thirteen walks."""
    a, b = P(18) - 4, P(29) - 2; s = Bus(a, b); theme(s, P(18) + .1, [0, 1, 2], 4.6, .26, gone=5); s.pd(P(18) - 1, ['E2', 'B2'], P(19) - P(18), .15, 3, 4, dark=750); s.pd(P(19) - .8, ['A2', 'E3', 'C4'], P(20) - P(19), .15, 3, 4, dark=900); [s.pn(at(19, 'nobody', k), n, .17, 7) for k, n in ((0, 'C4'), (1, 'B3'))]; s.pn(E(19) + .1, 'E3', .20, 8); s.pd(P(20) - .5, ['C2', 'G2'], P(22) - P(20) - 1, .16, 3, 4, dark=650); s.pn(at(20, 'gone') - .05, 'C2', .30, 10, wet=.9); s.pn(P(21) + .2, 'F#3', .20, 8, wet=.9); s.pn(P(21) + .25, 'B1', .26, 9, wet=.9)
    t0 = at(22, 'Out') - .4; t1 = P(23) - .8; full = ['E2', 'B2', 'E3', 'F#3', 'G3', 'B3', 'E4', 'B3', 'G3', 'F#3', 'E3', 'B2', 'E2']; dt = (t1 - t0) / 13                       # thirteen times out and back, and each time one note fewer
    for w in range(13):
        k = 13 - w; pat = full[:max(1, (k + 1) // 2)]
        for i, n in enumerate(pat): s.pn(t0 + w * dt + i * dt / max(7., len(pat) + .5), n, .24 - .004 * w, 3.4, (-.4 + .8 * i / 7), .6)
    s.pd(t0 - .5, ['E2', 'B2'], t1 - t0, .13, 3, 3, dark=600); s.pd(P(23) - .5, ['C2', 'G2', 'E3'], P(24) - P(23), .18, 3, 3, dark=850); s.ce(at(23, 'edge') - .4, 'E3', 6, .28, 1.8, 3); s.ce(at(23, 'step') - .3, 'D3', 5, .26, 1.5, 4); s.pn(P(24) + .3, 'A1', .24, 10, wet=.9); s.pn(at(24, 'show'), 'E3', .17, 8, wet=.9); s.pn(E(24) + .4, 'B1', .24, 10, wet=.9)
    s.pd(P(25) + 2, ['E2', 'B2', 'D3'], P(26) - P(25) - 1, .15, 4, 5, dark=750); theme(s, at(25, 'Most') + .1, [4, 5], 4.6, .20, gone=6); s.pn(P(26) + .2, 'F#3', .17, 8); s.pd(P(27) - .6, ['A1', 'E2', 'B2'], P(28) - P(27) + 1, .19, 4, 5, dark=700); [s.pn(at(27, w), n, .18, 8, 0, .85) for w, n in (('prescription', 'C4'), ('bank', 'B3'), ('photograph', 'A3'), ('key', 'G3'))]; s.ce(at(27, 'thing') - .5, 'E3', 7, .32, 2, 4); s.ce(at(27, 'thing') + .2, 'C3', 7, .26, 2.4, 4, -.25); s.ch(P(28) - .1, ['A1', 'E2', 'B2'], .26, 10); s.pn(E(28) + .3, 'E3', .20, 9, wet=.9); s.ch(E(28) + 2., ['G2', 'D3', 'A3', 'B3'], .24, 9); return a, s.done(5.2, .44)
def m3():
    """Sunday: in the major, and Monday until the bus."""
    a, b = P(29) - 5, P(41) - 1; s = Bus(a, b); q = theme(s, P(29) - .3, [2, 3], 4.5, .26, gone=8); s.pd(P(29) - 1, ['G2', 'D3'], P(30) - P(29) + 1, .16, 3, 4, dark=900); theme(s, P(30) + .3, [2, 3, 5], 4.7, .27, gone=8); s.ce(at(30, 'mountain') - .6, 'G3', 6, .28, 2.2, 4); s.ce(at(30, 'mountain') - .3, 'D3', 7, .26, 2.4, 4, -.25); s.pd(P(30) - .5, ['G2', 'D3', 'B3'], P(31) - P(30) + 1, .17, 4, 5, dark=1200)
    s.pd(P(31) - .5, ['C2', 'G2', 'E3'], P(32) - P(31), .17, 3, 5, dark=900); [s.pn(at(31, w), n, .17, 8) for w, n in (('gets', 'E4'), ('look', 'D4'), ("doesn't", 'B3'))]; s.pn(E(32) + .2, 'E3', .18, 8); s.ce(P(33) + .2, 'E3', 8, .26, 2.5, 4); s.ce(at(33, 'flat') - .4, 'D3', 4, .26, 1.4, 2.5); s.ce(at(33, 'restaurant') - .3, 'C3', 4, .28, 1.4, 2.5); s.ce(at(33, 'look') - .5, 'B2', 5, .34, 1.5, 4); s.ch(E(33) + .5, ['E2', 'B2', 'G3'], .30, 10); s.pn(E(33) + 2.6, 'B4', .18, 8, wet=.9)
    theme(s, P(34) + .2, [0], 4.7, .22, gone=11); s.pd(P(35) - .5, ['E2', 'B2'], P(37) - P(35), .15, 4, 5, dark=700); [s.pn(at(35, w), n, .18, 8) for w, n in (('three', 'E3'), ('doorway', 'G3'), ('several', 'F#3'))]; s.pn(at(35, 'three') + .5, 'B3', .17, 8); s.pn(at(35, 'three') + 1., 'E4', .17, 8); s.pn(at(36, 'two') - .05, 'E3', .20, 8); s.pn(at(36, 'two') + .45, 'B3', .18, 8)                # three notes, and then two
    s.pd(P(37) - .5, ['C2', 'G2', 'F#3'], P(38) - P(37), .19, 3, 4, dark=850); s.pn(at(37, 'None') - .05, 'C2', .28, 10, wet=.9); theme(s, P(38) + .4, [4], 4.7, .18, gone=11); s.pd(at(38, 'pieces') - .6, ['A2', 'E3'], P(39) - at(38, 'pieces'), .15, 3, 3, dark=850); s.ce(P(39) + .1, 'C3', 8, .30, 2.5, 4); s.ce(P(39) + .4, 'B3', 7, .22, 3, 4, -.3); s.ch(E(39) + .3, ['A1', 'E2', 'C3'], .24, 9); s.pn(at(40, 'business') - .05, 'E3', .20, 8); s.pn(at(40, 'business') + .5, 'B2', .18, 8); return a, s.done(5.4, .45)
def m4():
    """The long evening."""
    a, b = P(41) - 2.5, P(48) - 2; s = Bus(a, b); q = theme(s, P(41) - .4, [0, 1, 2], 4.4, .32, gone=11, cel=.22); s.pd(P(41) - 1.5, ['E2', 'B2', 'G3'], P(42) - P(41) + 1, .22, 3, 5, dark=1200); t = at(42, 'sixteen') + .2; r = np.random.default_rng(16); sc = [76, 71, 78, 79, 74, 83, 76, 81, 71, 78, 74, 79, 86, 76, 83, 71]; dt = (E(42) - t) / 16.5
    for i in range(16): s.pn(t + i * dt, sc[i], .17 + .03 * (i % 3 == 0), 4.5, (-.7 + 1.4 * i / 15), .85)                     # sixteen people, one note each
    s.pd(P(42) - .5, ['C2', 'G2', 'D3', 'E3'], at(42, 'making') - P(42), .21, 3, 5, dark=1100); s.pd(at(42, 'making') - .5, ['A1', 'E2', 'C3', 'B3'], E(42) - at(42, 'making') + 2, .24, 3, 5, dark=1300); s.ce(at(42, 'making'), 'E3', 6, .28, 2.5, 3); s.ce(at(42, 'spends') - .4, 'A2', 7, .34, 2, 4)
    s.pd(P(43) - .5, ['G2', 'D3'], P(44) - P(43), .15, 3, 5, dark=800); [s.pn(t_, n, .18, 8) for t_, n in ((at(43, 'four'), 'G3'), (at(43, 'five'), 'A3'), (at(43, 'half'), 'B3'))]; [s.pn(at(43, 'Stepping') + i * .92, n, .20, 4) for i, n in enumerate(('E3', 'D3', 'E3', 'D3', 'B2'))]
    t = P(44) - 1; L = P(46) - t; s.pd(t, ['E2', 'B2', 'F#3'], L, .20, 6, 7, dark=900); s.pd(t + 2, ['B4', 'E5'], L - 3, .085, 8, 7, src='piano', dark=3600, seed=5); s.ce(at(44, 'light') - .4, 'G3', 8, .26, 3, 5); s.ce(at(44, 'light') + 3.5, 'F#3', 7, .24, 3, 5, -.3); theme(s, P(45) - .2, [5], 5., .20, gone=15); s.pd(P(46) - .5, ['C2', 'G2'], E(47) - P(46) + 1, .17, 4, 6, dark=650); s.pn(at(46, 'edge') - .05, 'E4', .19, 9, wet=.9); s.pn(at(46, 'tide') + .1, 'B1', .26, 11, wet=.9); s.pn(P(47) + .2, 'E2', .30, 12, wet=.9); return a, s.done(6., .48)
def m5():
    """Tuesday. Nothing is left of the tune."""
    a, b = P(48) - 3, P(61) - 1; s = Bus(a, b); s.pd(P(48) - 2, ['E3', 'B3'], E(48) - P(48) + 1, .10, 8, 5, src='piano', dark=1600, seed=9); s.pn(at(48, 'somebody') - .1, 'E2', .26, 12, wet=.95); s.pn(at(49, 'marble') + .1, 'C2', .32, 12, wet=.95); s.pn(E(49) + .5, 'G2', .22, 11, wet=.95); s.ce(P(50) - .4, 'E3', max(4, E(50) - P(50) + 1), .22, 2.5, 4)
    [s.pn(at(51, w, k), n, .19, 7, p_, .8) for w, k, n, p_ in (('Shoes', 0, 'E3', -.4), ('leather', 0, 'G3', -.1), ('Key', 0, 'A3', -.6), ('Italy', 0, 'B3', .3))]; t = at(51, 'point') - .2; [s.pn(t + i * .09, n, .13, 5, -.8 + .18 * i, .9) for i, n in enumerate(('E4', 'B4', 'D4', 'F#5', 'G4', 'C5', 'A4', 'E5', 'B5'))]; s.pd(P(51) - .5, ['E2', 'B2'], P(52) - P(51) + 1, .15, 3, 4, dark=750); s.pn(E(52) - .3, 'F#3', .17, 9, wet=.9)
    s.pd(P(53) - .3, ['A2', 'E3'], P(54) - P(53), .13, 3, 4, dark=800); [s.pn(at(53, w), n, .18, 6, -.4 + .2 * i, .7) for i, (w, n) in enumerate((('hundred', 'E4'), ('tissues', 'D4'), ('Plasters', 'B3'), ('aspirin', 'C4'), ('soap', 'A3')))]; s.pd(P(54) - .3, ['C2', 'G2'], E(55) - P(54) + 1, .16, 3, 5, dark=700); [s.pn(at(54, w) + .1, n, .17, 8, 0, .95) for w, n in (('wallet', 'G3'), ('stamps', 'F#3'), ('purple', 'E3'))]
    t = P(55) - .3; s.pd(t, ['E1', 'B1', 'G2', 'D3'], P(56) - t + 2.5, .30, 3, 5, dark=600); s.pd(t, ['B3', 'F#4'], P(56) - t, .09, 4, 5, src='piano', dark=1800, seed=3); e = at(56, 'heart') + .3; s.pn(e + 1.0, 'E2', .28, 12, wet=.95); s.pd(e + .8, ['E2', 'B2'], P(57) - e + 1, .15, 3, 4, dark=700)
    t = P(57); L = E(57) + 1.5 - t
    for k, (n0, n1, n2, p) in enumerate((('G3', 'F#3', 'E3', -.45), ('E3', 'C3', 'B2', .45))): s.ce(t + .3, n0, L * .36, .30, 1.8, 2.4, p, seed=k); s.ce(t + L * .34, n1, L * .32, .33, 1.6, 2.4, p, seed=k + 3); s.ce(t + L * .64, n2, L * .32, .32, 1.8, 4, p, seed=k + 6)
    s.pd(t - .3, ['A1', 'E2'], L, .16, 3, 4, dark=650); s.pn(at(57, 'weeks') - .1, 'A1', .30, 11, wet=.95); s.pd(P(58) - .5, ['C2', 'F#3'], E(59) - P(58) + 1.2, .15, 3, 4, dark=850); s.pn(at(58, 'None') - .05, 'C2', .28, 10, wet=.95); s.pn(at(59, 'aspirin') + .2, 'E4', .16, 9, wet=.9)
    t = P(60) - 1.2; L = E(60) + 2 - t; s.pd(t, ['A1', 'E2', 'B2'], L * .55, .24, 4, 5, dark=900); s.pd(t + L * .45, ['E2', 'B2', 'G3'], L * .55, .24, 4, 6, dark=1000); [theme(s, t + 1.6, [4, 5, 6], (L - 2) / 3, .24, right=False)]; return a, s.done(6., .48)
def m6():
    """What they looked for. At the grave, the accompaniment alone."""
    a, b = P(61) - 3, P(66) - 1.; s = Bus(a, b); s.pd(P(61) - .6, ['E2', 'B2'], P(62) - P(61), .14, 3, 4, dark=750); s.pn(at(61, 'gold') - .05, 'B4', .20, 9, wet=.95); s.pn(at(61, 'gold') + .02, 'E3', .20, 9); [s.pn(at(61, w) + .1, n, .16, 8) for w, n in (('hours', 'G3'), ('Somewhere', 'F#3'))]; s.ch(P(62) - .1, ['C2', 'G2', 'D3', 'E3'], .22, 10); s.pd(P(62) - .3, ['C2', 'G2', 'E3'], P(63) - P(62), .18, 2.5, 4, dark=900)
    s.pd(P(63) - .4, ['A1', 'E2'], P(64) - P(63), .16, 3, 4, dark=700); [s.pn(at(63, w), n, .17, 6) for w, n in (('photograph', 'E4'), ('fingerprints', 'C4'), ('D', 'B3'))]; s.pn(at(63, 'nothing') - .05, 'A1', .26, 10, wet=.95); s.pn(at(63, 'nobody') - .05, 'E3', .19, 9, wet=.9)
    t = at(64, 'And') - .2; L = E(65) + 1.6 - t; n = max(3, round(L / 5.)); theme(s, t, [0, 1, 4, 6, 7][:n], L / n * .98, .34, right=False, lv=.95); s.ce(t + .5, 'E3', L * .45, .28, 3, 4); s.ce(t + L * .45, 'C3', L * .45, .30, 3, 5); s.pd(t - .5, ['E2', 'B2'], L, .20, 3, 5, dark=950); s.pn(E(65) + .4, 'E2', .28, 12, wet=.95); return a, s.done(6.2, .50)
def m7():
    """The notes come back, from the people who kept them."""
    a, b = P(66) - 3, P(77) - .5; s = Bus(a, b); s.pd(P(66) - 1.5, ['E2', 'B2'], E(67) - P(66) + 1.5, .16, 4, 5, dark=750); g0 = at(66, 'managed'); s.pd(g0 - 2, ['C3', 'G3', 'D4'], 6, .14, 2.5, 4, src='piano', dark=2600, seed=4); s.pn(at(67, 'did') + .15, 'G2', .28, 11, wet=.95); s.pn(at(67, 'did') + .2, 'D3', .22, 11, wet=.95)
    s.pd(P(68) - .5, ['C2', 'G2', 'E3'], E(68) - P(68) + 1, .17, 4, 5, dark=950); [s.pn(at(68, w, k) - .05, n, v, 9, p_, .9) for w, k, n, v, p_ in (('lunch', 0, 'B4', .24, .2), ('polite', 0, 'G4', .22, -.2), ('feet', 0, 'D5', .24, .3), ('There', 0, 'A4', .22, -.1), ('Sligo', 0, 'C5', .20, .2), ('minutes', 0, 'B4', .20, -.3), ('nine', 0, 'E4', .20, .2))]; theme(s, at(68, 'still') - .3, [5], 4.7, .26, gone=11); s.ce(at(68, 'There') - .3, 'C3', 8, .24, 3, 4)
    s.pd(P(69) - .3, ['A1', 'E2'], P(70) - P(69), .13, 3, 4, dark=700); s.pn(at(69, 'tourist'), 'E3', .17, 8); s.pn(at(69, 'would', 1), 'C3', .18, 8); s.pn(E(69) - .5, 'B2', .20, 9); theme(s, P(70) - .1, [0, 1], 4.4, .28, gone=8); s.ce(at(70, 'reason') - .4, 'E3', 6, .28, 2, 4); s.pd(P(70) - .4, ['E2', 'B2'], P(71) - P(70) + 1, .17, 3, 4, dark=900)
    s.pn(P(71) + .3, 'B4', .20, 8, wet=.9); s.pn(P(71) + 1.6, 'D5', .18, 8, wet=.9); s.pn(P(71) + 2.9, 'A4', .18, 8, wet=.9); theme(s, P(72) + .1, [2, 3, 4], 4.8, .27, gone=6); s.pd(P(72) - .5, ['G2', 'D3', 'A3'], P(73) - P(72) + 1, .18, 4, 5, dark=1100); s.ce(at(72, 'person') - .3, 'G3', 5, .26, 2, 3); s.ce(at(72, 'handwriting') - .3, 'E3', 6, .28, 2, 4)
    s.pd(P(73) - .3, ['C2', 'G2', 'D3'], P(75) - P(73), .18, 3, 5, dark=900); s.pn(E(73) + .2, 'E3', .20, 9); s.ce(at(74, 'Perhaps', 1) - .3, 'E3', 5, .28, 2, 3); s.ce(at(74, 'promise') - .8, 'B2', 5, .30, 1.6, 4); s.ch(P(75) - .1, ['A1', 'E2', 'B2', 'C3'], .26, 10); s.pn(at(75, 'us') - .05, 'B4', .22, 9, wet=.95); s.pn(at(75, 'us') + 1.6, 'E4', .18, 9, wet=.95); s.pd(P(75) - .5, ['A1', 'E2', 'C3'], P(76) - P(75), .18, 3, 5, dark=1000)
    theme(s, P(76) + .4, [0, 1, 4], 5.0, .24, gone=4, lv=.62); s.pd(at(76, 'somebody') - .5, ['C2', 'G2', 'E3', 'B3'], P(77) - at(76, 'somebody') + 1, .19, 4, 5, dark=1200); s.ce(at(76, 'calling') - .3, 'G3', 5, .28, 2, 4); return a, s.done(6., .48)
def m8():
    """The ending. All of it."""
    a, b = P(77) - 2, END; s = Bus(a, b); A = [at(77, 'That') if False else P(77), at(77, 'That', 1), at(77, 'That', 2), at(77, 'six') - .5]
    for t, c, n in zip(A, (('G2', 'D3', 'B3'), ('F#2', 'D3', 'A3'), ('E2', 'B2', 'G3'), ('C2', 'G2', 'E3')), ('D5', 'A4', 'B4', 'G4')): s.ch(t - .1, c, .26, 8); s.pn(t + .5, n, .24, 8, .1, .85)
    s.pd(P(77) - .8, ['G2', 'D3', 'B3'], A[3] - A[0], .19, 3, 4, dark=1300); s.pd(A[3] - .5, ['C2', 'G2', 'E3', 'B3'], P(78) - A[3] + .5, .24, 2.5, 5, dark=1400); s.ce(A[3], 'E3', 8, .32, 2, 4); s.ce(A[3] + .5, 'G3', 7, .24, 2.5, 4, -.3); s.pd(P(78) - .3, ['A1', 'E2', 'B2'], P(79) - P(78), .17, 3, 4, dark=800); s.pn(at(78, 'open') - .05, 'C4', .18, 8); s.pn(at(78, 'Sligo') - .05, 'B3', .18, 8); s.pn(at(78, 'one') - .05, 'E4', .22, 9, wet=.95)
    t0 = P(79) - .1; t1 = at(79, 'got') - .3; [s.pn(t0 + i * (t1 - t0) / 13, n, .20 - .003 * i, 3, (-.6 + .1 * i), .7) for i, n in enumerate(('E2', 'B2', 'E3', 'G3', 'B3', 'E4', 'G4', 'E4', 'B3', 'G3', 'E3', 'B2', 'E2'))]; s.pd(P(79) - .5, ['E2', 'B2'], P(80) - P(79), .16, 3, 4, dark=800); s.pn(E(79) - .2, 'C2', .28, 11, wet=.95)
    s.pd(P(80) - .4, ['C2', 'G2', 'D3', 'E3'], P(81) - P(80) + .6, .22, 2.5, 3, dark=1300); [s.pn(at(80, w, k) - .05, n, .24, 8, 0, .85) for w, k, n in (('walk', 0, 'E4'), ('voice', 0, 'G4'), ('hello', 0, 'B4'))]; s.ce(at(80, 'left') - .4, 'E3', 6, .34, 1.8, 4); s.pn(P(81) - .1, 'B1', .26, 9, wet=.95)
    t = E(81) + .9; L = END - t; bar = min(4.6, (L - 4.5) / 4.1); s.pd(t - .5, ['E2', 'B2', 'G3', 'B3'], L * .55, .30, 1.8, 6, dark=1600); s.pd(t + L * .45, ['G2', 'D3', 'B3'], L * .42, .28, 4, 6, dark=1500); q = theme(s, t, [0, 1, 2, 3], bar, .44, cel=.40, lv=.80); s.ch(q, ['E2', 'B2', 'G#3', 'B3', 'E4'], .34, 12); s.ce(q, 'E3', 3, .30, 1, 4); return a, s.done(6.6, .52)
PARTS = {f.__name__: f for f in (fx1, fx2, fx3, fx4, fx5, fx6, fx7, fx8, m1, m2, m3, m4, m5, m6, m7, m8)}
def pieces(N, L=30 * SR, pad=2 * SR):
    """The film in half-minute pieces, each with some sound on both sides, so that nothing needs the whole length in memory."""
    for i in range(0, N, L): j = min(N, i + L); p, q = max(0, i - pad), min(N, j + pad); yield i, j, p, q
def lufs(f):
    import subprocess, re
    r = subprocess.run(['ffmpeg', '-nostats', '-hide_banner', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr; r = r[r.rindex('Summary'):]; return tuple(float(re.search(k + r':\s+(-?[\d.]+)', r)[1]) for k in ('I', 'Peak', 'LRA'))
def smooth_(x, n): h = np.hanning(n + 2)[1:-1]; return np.convolve(np.pad(x, n, 'edge'), h / h.sum(), 'same')[n:-n]
def mix():
    """The voice is used exactly as recorded: only its level is set. The music sits under it and comes up in the pauses."""
    N = int(END * SR); HOP = 480; K = N // HOP; blk = lambda x: (x[:len(x) // HOP * HOP].astype(np.float64) ** 2).reshape(-1, HOP, *x.shape[1:]).mean(1); dB = lambda p: 10 * np.log10(p + 1e-12)
    vo, sr = sf.read(os.environ.get('VOICE', '/opt/a2/narration.wav'), dtype='float32'); vo = vo.mean(1) if vo.ndim > 1 else vo; vo = resample_poly(vo, SR // np.gcd(SR, sr), sr // np.gcd(SR, sr)).astype(np.float32) if sr != SR else vo; v = np.zeros(N, np.float32); i = int(LEAD * SR); n = min(len(vo), N - i); v[i:i + n] = vo[:n]; del vo
    sf.write(W + 'v.wav', v, SR, subtype='FLOAT'); v *= 10 ** ((-16.4 - 3.01 - lufs(W + 'v.wav')[0]) / 20); os.remove(W + 'v.wav')          # one channel measures 3 dB lower than the same voice in two
    e = np.sqrt(smooth_(blk(v), 10)); on = np.clip(smooth_((e > .010).astype(float), 120) * 1.6, 0, 1); wd = on > .6; off = ~(smooth_(on, 60) > .05); X = np.arange(N) / HOP - .5; pv = np.concatenate([blk(bp(st(v[p:q]), 100, 10000, 1)[i - p:j - p, 0]) for i, j, p, q in pieces(N)])[:K]; lv = dB(pv[wd].mean()); B = np.zeros((N, 2), np.float32); say = {}
    for kind, dk, tgt in (('m', 4.5, float(os.environ.get('MUS', 13.))), ('fx', 3.0, float(os.environ.get('FX', 21.)))):
        b = np.zeros((N, 2), np.float32)
        for p_ in PARTS:
            if p_.rstrip('0123456789') != kind: continue
            with np.load(f'{O}/{p_}.npz') as d: a = int(float(d['a']) * SR); x = d['x'].astype(np.float32)
            x = x[-a:] if a < 0 else x; a = max(a, 0); n = min(len(x), N - a); b[a:a + n] += x[:n]; del x
        pb = []; prev = None
        for i, j, p, q in pieces(N):                    # step out of the way of the words
            z = b[p:q].copy()
            if prev is not None: z[:i - p] = prev[-(i - p):]
            prev = b[max(0, j - 2 * SR):j].copy(); o = np.interp(X[i:j], np.arange(K), on).astype(np.float32)[:, None]; mid = bp(z, 300, 3400, 1)[i - p:j - p]; y = (z[i - p:j - p] - mid * .24 * o) * 10 ** (-dk * o / 20); b[i:j] = y; pb.append(blk(bp(y, 100, 10000, 1)).mean(1))
        pb = np.concatenate(pb)[:K]; g = lv - tgt - dB(pb[wd].mean()); q_ = np.clip(dB(smooth_(pv, 200)) - dB(smooth_(pb, 200)) - g - (tgt - 4), -9, 0) * on; q_ = smooth_(q_, 160) + g
        for i, j, p, q in pieces(N): B[i:j] += b[i:j] * (10 ** (np.interp(X[i:j], np.arange(K), q_) / 20)).astype(np.float32)[:, None]
        pq = pb * 10 ** (q_ / 10); say[kind] = (round(lv - dB(pq[wd].mean()), 1), round(lv - dB(pq[off].mean()), 1)); del b
    B += v[:, None]; sf.write(W + 'mix.wav', B, SR, subtype='FLOAT'); g = 10 ** ((-16. - lufs(W + 'mix.wav')[0]) / 20); pk = 10 ** (-1.6 / 20); w = 240; h = np.hanning(w); h /= h.sum(); least = 1.
    with sf.SoundFile(W + 'mix.wav', 'w', SR, 2, 'PCM_24') as f:
        for i, j, p, q in pieces(N):
            z = B[p:q] * g; a = np.abs(resample_poly(z, 4, 1, axis=0)).max(1).reshape(-1, 4).max(1); gr = np.minimum(1, pk / np.maximum(a, 1e-9)); k = -np.lib.stride_tricks.sliding_window_view(np.pad(-gr, (w, w), constant_values=-1), 2 * w + 1).max(-1); gr = fftconvolve(np.pad(k, w, mode='edge'), h, 'same')[w:-w][i - p:j - p]; least = min(least, gr.min()); y = z[i - p:j - p] * gr[:, None]; y *= np.clip((N - np.arange(i, j)) / (2. * SR), 0, 1)[:, None]; f.write(y)
    I, pkd, lra = lufs(W + 'mix.wav'); print('integrated', I, 'LUFS, true peak', pkd, 'dB, range', lra, 'LU, most limiting', round(20 * np.log10(least), 1), 'dB'); print('below the voice while he speaks: music', say['m'][0], 'dB, sounds', say['fx'][0], 'dB | in the pauses: music', say['m'][1], 'sounds', say['fx'][1])
if __name__ == '__main__':
    p = sys.argv[1]
    if p == 'mix': mix()
    else: a, x = PARTS[p](); np.savez(f'{O}/{p}.npz', a=a, x=x); r = lambda z: round(20 * np.log10(float(np.sqrt((z ** 2).mean())) + 1e-9), 1); print(p, round(a, 1), round(len(x) / SR, 1), 'rms dB', r(x), 'peak', round(20 * np.log10(np.abs(x).max()), 1), flush=True)
