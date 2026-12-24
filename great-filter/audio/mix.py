"""The soundtrack: one human voice, one real band, and real recordings. Nothing in here makes
a sound of its own. The only operations are cut, level, EQ, pan, tape speed, and convolution
with impulse responses that were recorded in real rooms.

  python3 audio/mix.py            builds build/score_raw.wav from audio/src
  ORIG=<dir> python3 audio/mix.py reads the untrimmed downloads instead and notes what is used,
                                  so that audio/pack.py can trim them
"""
import json, os, sys, subprocess, numpy as np
from scipy.signal import oaconvolve, resample_poly
from fractions import Fraction
from voice import SR, DUR, HERE, read, hp, lp, db, follow, voice, lines
N = int(DUR * SR); ORIG = os.environ.get('ORIG'); E = json.load(open(os.path.join(HERE, 'events.json')))
META = json.load(open(os.path.join(HERE, 'sources.json'))); USED = {}
MUSIC = {'mars': '1. Mars.ogg', 'venus': '2. Venus.ogg', 'jupiter': '4. Jupiter.ogg', 'uranus': '6. Uranus.ogg'}
cache = {}

def clip(key, a, b):
    """seconds a..b of a recording, stereo, timed as in the original file"""
    key = str(key); USED.setdefault(key, []).append([round(a, 3), round(b, 3)])
    if ORIG: tag, off, p = key, 0.0, f'{ORIG}/music/planets/{MUSIC[key]}' if key in MUSIC else f'{ORIG}/clips/{key}.wav'
    else: i, off = next((i, k[0]) for i, k in enumerate(META[key]['kept']) if k[0] <= max(0, a) + 1e-6 and a < k[1]); tag = f'{key}-{i}'; p = f'{HERE}/src/{tag}.flac'
    if tag not in cache: cache[tag] = read(p, SR, 2)
    x = cache[tag]; i, n = int(round((a - off) * SR)), int(round((b - a) * SR)); y = np.zeros((2, n)); j = max(0, -i); s = x[:, max(0, i):max(0, i + n)]; y[:, j:j + s.shape[1]] = s; return y
def rms(x, w=0.05):
    m = np.abs(x).mean(0) ** 2 if x.ndim == 1 else (x ** 2).mean(0); n = int(w * SR); k = max(1, len(m) // n); return np.sqrt(m[:k * n].reshape(k, -1).mean(1)) if len(m) >= n else np.array([np.sqrt(m.mean())])
def fade(x, i, o):
    x = x.copy(); n = x.shape[1]; a, b = min(n, max(1, int(i * SR))), min(n, max(1, int(o * SR)))
    x[:, :a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2; x[:, n - b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2; return x
def tame(x, top): a = np.abs(x); k = 0.6 * top; return np.where(a > k, np.sign(x) * (k + (top - k) * np.tanh((a - k) / (top - k))), x)  # a soft limiter for single clicks
def speed(x, r): f = Fraction(1 / r).limit_denominator(60); return resample_poly(x, f.numerator, f.denominator, axis=1)
def curve(pts, n=N): t = np.arange(n) / SR; return db(np.interp(t, [p[0] for p in pts], [p[1] for p in pts]))

BUS = {k: np.zeros((2, N + 12 * SR)) for k in ('fx', 'bed', 'music')}; SEND = {k: np.zeros((2, N)) for k in ('stair', 'tunnel')}
def put(bus, x, at):
    i = int(round(at * SR)); j = 0
    if i < 0: j, i = -i, 0
    n = min(x.shape[1] - j, bus.shape[1] - i)
    if n > 0: bus[:, i:i + n] += x[:, j:j + n]
def hit(key, on, at, lv, ln=1.2, pre=0.03, pan=0.0, r=1.0, f=None, rev=None, wet=-10, out=None, bus='fx', lo=None):
    """one event: the attack at `on` seconds in the recording lands at `at` in the film, at `lv` dB"""
    x = clip(key, on - pre, on + ln)
    if r != 1: x = speed(x, r)
    if f: x = hp(x, f)
    if lo: x = lp(x, lo)
    x = fade(x, min(0.004, pre / 2 + 1e-3), out or min(0.5 * ln, 0.4)); x = tame(x * (db(lv) / max(1e-6, rms(x).max())), db(lv + 11))
    if pan: m = x.mean(0) * 0.75; x = x * 0.25 + np.stack([m * np.cos((pan + 1) * np.pi / 4), m * np.sin((pan + 1) * np.pi / 4)]) * 1.25
    lead = pre / r
    if pre <= 0.05: # line up on the true attack: where the hit first reaches 60% of its opening peak
        e = np.abs(x[:, :int((lead + 0.12) * SR)]).max(0); n = 96; e = e[:len(e) // n * n].reshape(-1, n).max(1); lead = np.argmax(e >= 0.6 * e.max()) * n / SR
    put(BUS[bus], x, at - lead)
    if rev: put(SEND[rev], x * db(wet), at - lead)
def bed(key, a, at, to, lv, pts=None, f=None, lo=None, i=0.5, o=0.5, rev=None, wet=-10, bus='bed', r=1.0):
    """a stretch of real ambience from `at` to `to`; pts are (time, dB) moves on top of lv"""
    x = clip(key, a, a + (to - at) * r)
    if r != 1: x = speed(x, r)
    if f: x = hp(x, f)
    if lo: x = lp(x, lo)
    x = tame(x * (db(lv) / max(1e-6, np.sqrt((x ** 2).mean()))), db(lv + 15)); x = fade(x, i, o)
    if pts: t = at + np.arange(x.shape[1]) / SR; x *= db(np.interp(t, [p[0] for p in pts], [p[1] for p in pts]))
    put(BUS[bus], x, at)
    if rev: put(SEND[rev], x * db(wet), at)

# ---------------------------------------------------------------- music: Holst, The Planets
def cue(key, src, at, to, pts, i=0.02, o=0.02, tail=None):
    x = fade(clip(key, src, src + to - at), i, o); t = at + np.arange(x.shape[1]) / SR; x *= db(np.interp(t, [p[0] for p in pts], [p[1] for p in pts])); put(BUS['music'], x, at)
    if tail is not None: n = int(0.7 * SR); y = x[:, -n:].copy(); y *= np.linspace(0, 1, n) ** 2; put(SEND['tunnel'], y * db(tail), to - 0.7)
cue('jupiter', 2.0, 4.70, 30.33, [(4.7, 5), (9.3, 7), (13, 7), (24, 5), (30, 4.5)], i=1.2, tail=2)                # bustle; the tutti lands on "spread"
cue('mars', 285.0, 39.86, 44.57, [(39.9, -6), (41, 1), (44.5, 5)], i=0.6, tail=-2)                                  # tightens, then is cut off mid-breath
cue('mars', 289.80, 47.89, 57.30, [(47.9, 3.5), (51.7, 3), (52.5, 0), (57, -1)], i=0.004, o=0.05, tail=-8)          # the slam
cue('uranus', 199.93, 57.23, 84.42, [(57.2, -1), (70, 0), (79.9, -1.5), (81, 1.5), (84.0, 1.5), (84.4, 5)], i=0.01, tail=2)         # the march; its loudest chord is the explosion
cue('mars', 44.9, 84.9, 92.74, [(84.9, 5), (88, 7), (92.7, 7)], i=0.5, o=0.03, tail=-4)                             # the 5/4 ostinato
cue('jupiter', 282.74, 92.70, 103.42, [(92.7, 5), (97.4, 6), (97.6, 5), (102.9, 5.5), (103.4, 9)], i=0.02, tail=0)             # the hymn
cue('mars', 463.74, 103.32, 112.62, [(103.3, 1), (107, 0), (110.2, 2), (112.6, 1.5)], i=0.01, o=0.12, tail=-6)       # the last page of Mars
cue('venus', 490.2, 112.95, 120.0, [(113, 8), (114, 13), (117, 13), (119, 12)], i=1.0, o=0.6)                       # its last bars

# ---------------------------------------------------------------- effects and places
c, T, st, W, F = E['cosmos'], E['title'], E['steps'], E['walls'], E['fates']; A = st['AT']
rng = np.random.default_rng(4)                       # only ever chooses which real take plays
SW = [(75536, .06), (75540, .11), (75541, .08), (75543, .09)]
def swish(at, lv, k=0, pan=0.0, r=1.0): key, on = SW[k % 4]; hit(key, on + 0.02, at, lv, ln=0.24, pre=0.07, f=350, pan=pan, r=r, out=0.12)
def whip(at, lv, k=0, pan=0.0, r=1.0): hit(254871, [1.04, 2.62, 4.27][k % 3], at, lv, ln=0.35, pre=0.2, f=200, pan=pan, r=r)
def pop(at, lv, r=1.0, k=1, pan=0.0, rev=None): hit(212974, [.51, 1.82, 2.96, 4.08, 5.28][k % 5], at, lv, ln=0.2, pre=0.01, r=r, pan=pan, rev=rev, wet=-12)

# 0:00 a match, a planet, a very small hello
hit(181570, .14, c['BORN'], -13, ln=1.1, pre=.08, rev='tunnel', wet=-9); bed(363092, 1.0, .7, 9.6, -43, f=400, i=.8, o=.5)
swish(c['PROOF'] + .08, -31, 1); pop(c['PROOF'] + .2, -25, .8); pop(c['HELLO'], -20, 1.25, 1); hit(64182, .17, 7.82, -30, ln=.12, pre=.02, f=150)
hit(345955, .09, c['HERE'], -31, ln=.9, pre=.02, f=700, rev='stair', wet=-6)
# 0:09 out through eleven powers of ten: a counting machine and a lot of wind
bed(171510, 2.1, c['ZA'], c['ZB'], -29, [(9.3, -5), (13.1, 3)], f=300, i=.15, o=.02); bed(113173, 3.2, c['ZA'] - .2, c['ZB'] + .25, -24, [(9.1, -14), (12.9, 2), (13.3, -10)], f=120, i=.4, o=.25)
for k in range(8): swish(c['ZA'] + (k + .5) * (c['ZB'] - c['ZA']) / 8, -29 + k * .7, k, pan=(-.5, .5)[k % 2])
hit(182050, .97, c['ZB'], -17, ln=2.6, pre=.02, lo=500, out=1.6); hit(136413, .01, c['ZB'], -14, ln=.8, pre=.005); hit(396467, 1.82, c['ZB'] + .02, -23, ln=.5, f=200)
hit(396467, .54, c['AGE'], -21, ln=.7, f=150); hit(332661, .02, c['AGE'], -20, ln=.4, pre=.01); whip(17.6, -27, 0, -.3); whip(19.8, -26, 1, .3)
# 0:20 one lit match becomes a galaxy full of people
hit(149106, .06, c['T0'], -19, ln=.8, pre=.03, pan=-.35, rev='stair', wet=-12)
bed(164473, 5.6, c['T0'] + .1, 26.6, -33, [(20.4, -6), (24, 3), (26.6, 2)], f=250, i=.3); bed(363092, 8.0, 20.5, c['DARK'], -36, [(20.5, -6), (27, 3), (30, 3)], f=300, i=.6, o=.015)
bed(260123, 4.0, 22.0, c['DARK'], -28, [(22, -14), (27, -3), (29.4, -3), (30.3, 6)], f=180, i=1, o=.015, rev='tunnel', wet=-16); bed(344573, 12.0, 23.0, c['DARK'], -33, [(23, -10), (28, 0)], f=90, i=1, o=.015)
bed(406511, 1.8, 24.6, c['DARK'], -35, [(24.6, -8), (28, -2), (29.6, 0), (30.3, 6)], f=250, i=1, o=.015); bed(221567, .6, 26.4, c['DARK'], -28, [(26.4, -12), (29.4, -4), (30.3, 7)], f=200, i=1, o=.015, rev='tunnel', wet=-14)
hit(91558, .37, 28.0, -29, ln=1.6, pre=.1, f=300, pan=.5, out=.6, rev='tunnel', wet=-6)
# 0:30 somebody throws the switch
hit(406197, .32, c['DARK'], -12, ln=2.0, pre=.02, rev='tunnel', wet=-3); hit(332667, .15, c['DARK'], -15, ln=.3)
bed(113173, 0.2, 30.9, 41.0, -46, f=90, i=1.5, o=1.5); bed(102953, .9, 31.2, 41.2, -45, f=250, i=1.0, o=1.0, rev='tunnel', wet=-8)
for k, at in enumerate([32.1, 33.0, 33.9]): hit(166318, .31, at, -25 - 2 * k, ln=.3, pre=.02, rev='tunnel', wet=2)
hit(396467, .17, c['NOBODY'], -21, ln=.45, pre=.02, f=150); bed(320061, 3.0, c['NOBODY'] + .45, 36.45, -37, f=1500, i=.25, o=.4)
swish(c['ASK'] - .3, -26, 2, pan=.3); swish(c['ASK'] + .4, -28, 0, pan=-.3); swish(c['ASK'] + .8, -28, 3); pop(c['ASK'] + 1.02, -24, .75)
swish(c['DROP'] + .2, -25, 1); hit(336586, .21, c['STRETCH'] + .27, -24, ln=.7, pre=.05, f=500, rev='stair', wet=-10); hit(124430, 3.94, c['END'] - .02, -19, ln=1.8, pre=.02, r=.8, rev='tunnel', wet=-9)
# 0:40 a few hard drops, then hail on a tin roof, then nothing
big = [r for r in E['rain'] if r[2] > 10 and r[0] < 42.7][:7]
for k, (at, x, r) in enumerate(big): hit(389692, [1.49, 4.76, 5.95, 2.56, 5.41][k % 5], at, -19, ln=.35, pre=.01, r=.55 + .1 * (k % 3), pan=(x - .5) * 1.2, rev='tunnel', wet=-6); hit(332661, .02, at, -24, ln=.35, pre=.01, pan=(x - .5))
cut = T['FZ']; bed(316891, 1.2, 41.5, cut, -29, [(41.5, -12), (43, 0), (44.5, 4)], f=200, i=.5, o=.012); bed(232288, 1.0, 42.0, cut, -25, [(42, -14), (43.4, -2), (44.5, 4)], f=250, i=.5, o=.012)
bed(194904, .1, 42.4, cut, -20, [(42.4, -16), (43.6, -4), (44.5, 3)], f=100, i=.4, o=.012, rev='stair', wet=-12)
bed(113173, 5.0, cut, T['SL'], -50, f=90, i=.5, o=.02); hit(166318, .31, 47.35, -29, ln=.3, pre=.02, rev='tunnel', wet=3)
# 0:48 the title: every word is a door closing
b = T['beats']; hit(160612, .1, b[0], -7, ln=1.7, pre=.012, rev='tunnel', wet=-10); hit(347853, 1.02, b[0], -13, ln=2.6, pre=.02, out=1.2); hit(136413, .01, b[0], -9, ln=.8, pre=.005)
hit(48980, .125, b[1], -11, ln=.42, pre=.02, rev='tunnel', wet=-12); hit(332661, .02, b[1], -13, ln=.4, pre=.01); hit(83507, 5.49, b[2], -10, ln=1.0, pre=.02, rev='tunnel', wet=-10); hit(99907, .01, b[2], -13, ln=1.2, pre=.005)
hit(151121, .31, b[3], -14, ln=.8, pre=.02, pan=-.3); hit(103998, .08, b[4], -15, ln=.25, pre=.01, pan=.3); hit(103998, .76, b[5], -15, ln=.25, pre=.01, pan=-.3); hit(339369, .38, b[6], -12, ln=.5, pre=.02, rev='tunnel', wet=-12)
whip(T['LK'] - .1, -18, 2); bed(245674, .6, T['LK'] - .1, T['SOLID'] + .05, -21, f=300, i=.15, o=.05); bed(398497, 0.0, T['LK'], T['SOLID'] + .1, -27, f=400, i=.1, o=.08)
hit(386108, .08, T['SOLID'], -17, ln=2.0, pre=.01, rev='stair', wet=-12); hit(108617, .05, T['SOLID'], -11, ln=.25, pre=.02); hit(171505, .012, T['SOLID'], -12, ln=.5, pre=.008)
bed(232288, 6.0, T['LK'], T['NINE'] - .6, -39, f=400, i=.5, o=.5); bed(138049, 4.2, 54.08, 54.72, -29, f=200, i=.02, o=.05); whip(T['NINE'] - .25, -25, 1)
for k, at in enumerate(T['beads']): pop(at, -22, .8 * 2 ** (k / 12 * 1.5), k, pan=-.5 + k / 8)
# 0:57 nine steps
for k in range(1, 9): (whip if k % 2 else swish)(A[k] - .12, -21, k)
whip(A[0] - .12, -19, 0); hit(363092, .11, A[0] + .02, -20, ln=1.6, pre=.02, lo=6000, out=.8); hit(149106, .06, A[0] + .04, -22, ln=.6); hit(345955, .09, A[0] + .6, -30, ln=.8, f=700)
bed(395280, 2.2, A[1], A[2] - .2, -26, f=150, i=.1, o=.3); hit(10419, .34, A[1] + 1.25, -20, ln=.45, pre=.25, f=300); hit(398501, .08, A[1] + 1.3, -26, ln=.5, f=400)
hit(148972, .19, A[2] + .05, -20, ln=.4, pre=.1); hit(148972, .19, A[2] + .42, -17, ln=.4, pre=.1, r=.8, pan=-.3); hit(148972, .19, A[2] + .82, -17, ln=.4, pre=.1, r=1.2, pan=.3); hit(64182, .17, A[2] + .84, -22, ln=.12, pre=.1)
bed(411761, 8.4, A[3], A[4] - .1, -30, f=150, i=.1, o=.2); hit(418853, 1.94, A[3] + .7, -14, ln=.5, pre=.12, f=80); pop(A[3] + .96, -21, .7)
hit(332667, .15, A[4] + .1, -22, ln=.25); hit(256508, 3.15, A[4] + .55, -17, ln=.75, pre=.12, f=200, out=.2); hit(217503, 2.62, A[4] + .85, -21, ln=.6, f=200)
for k in range(8): pop(A[5] + .02 + k * .072, -24 + k * .6, .7 + .14 * k, k, pan=(-.4, .4)[k % 2])
hit(411761, 9.01, A[5] + .85, -19, ln=.6, pre=.1, f=200)
tl = st['TOOL']; hit(389692, 1.49, tl[0] + .12, -17, ln=.4, pre=.01, r=.6); hit(389692, 4.76, tl[0] + .55, -17, ln=.4, pre=.01, r=.65); hit(389692, 5.95, tl[0] + .86, -18, ln=.3, pre=.01, r=.6)
hit(214065, 4.5, tl[1], -19, ln=1.05, pre=.05, f=120, out=.2); hit(256808, 1.52, tl[2], -20, ln=1.08, pre=.2, f=90, out=.15); hit(171510, 3.5, tl[2], -25, ln=1.0, f=300)
hit(187772, 10.83, tl[3] + .05, -13, ln=2.6, pre=.24, out=1.4, rev='tunnel', wet=-10); hit(396240, .77, tl[3], -25, ln=.8, pre=.05, f=500)
bed(344573, 3.4, A[7], 78.2, -33, f=90, i=.2, o=1.2); bed(260123, 7.0, A[7], 78.0, -34, f=200, i=.2, o=1.0); bed(406511, 3.2, A[7] + .3, 77.2, -34, f=300, i=.3, o=.8); pop(A[7] + 1.0, -24, 1.1)
bed('nasa_sts82', 17.3, st['LIFTOFF'] - .05, A[8] + 3.55, -17, [(75.8, 0), (76.6, 1), (77.6, -9), (79.2, -9), (81.0, 3)], f=45, i=.12, o=.05)
bed(164473, 5.6, 78.0, st['BANG'], -34, [(78, -6), (81, 4)], f=300, i=.5, o=.03); bed(135447, 2.2, 79.0, st['BANG'], -25, [(79, -14), (81, 2)], f=150, i=.8, o=.03)
B = st['BANG']; hit(161343, .08, B, -7, ln=.72, pre=.03, rev='tunnel', wet=-5); hit(332661, .02, B, -9, ln=.4, pre=.01); hit(354023, .63, B + .01, -11, ln=3.3, pre=.02, out=1.8); hit(117616, .05, B, -12, ln=3.3, pre=.02, out=.4)
bed(117617, 6.2, B + .45, A[9], -23, [(81, 1), (83.9, 0), (84.35, 5)], i=.2, o=.015, rev='tunnel', wet=-14); bed(221567, 1.0, B + .3, A[9], -24, [(81, 0), (83.9, 0), (84.35, 6)], f=200, i=.7, o=.015, rev='stair', wet=-14); bed(346685, 13.0, B + .2, A[9], -26, [(81, 0), (83.9, 0), (84.35, 6)], f=200, i=.8, o=.015)
# 1:24 a corridor of doors, and a crowd that thins at every one of them
for k in range(8): hit([151121, 406197, 48980, 83507][k % 4], [.31, .32, .1, 5.46][k % 4], W['OPEN'] + .16 + k * .198, -16 - 1.9 * k, ln=.5, pre=.02, lo=9000 - 900 * k, rev='tunnel', wet=-9 + 1.4 * k, pan=(-.35, .35)[k % 2])
wl = W['WALLS']; pts = [(W['OPEN'], 0), (wl[0], 0)] + [p for k in range(1, 8) for p in ((wl[k] - .03, -4.2 * (k - 1)), (wl[k] + .06, -4.2 * k))]
bed(266191, 4.2, W['OPEN'] + .1, wl[7] + .1, -26, pts, f=150, i=.6, o=.1)
TEAR = [(102422, .43), (10419, .34), (10420, .36), (10422, 4.25), (10423, .53), (10422, 7.42), (10423, 2.24), (10420, .59)]
for k in range(8): hit(*TEAR[k], wl[k], -17, ln=.35, pre=.12, f=250, pan=(.4, -.4)[k % 2]); swish(wl[k] + .02, -21, k, pan=(-.6, .6)[k % 2]); hit(332661, .02, wl[k], -20 + .4 * k, ln=.35, pre=.01)
# 1:32 the wall drops in ahead of us, then slides past
hit(117280, .22, W['SIDE'] + .1, -27, ln=.2, pre=.01, f=300); s0, s1 = W['SWING']; hit(83507, 5.46, s0 + .1, -9, ln=1.4, pre=.03, rev='tunnel', wet=-8); hit(332661, .02, s0 + .1, -11, ln=.4, pre=.01); whip(s0, -20, 0, .5)
hit(340633, 2.11, s1 + .1, -15, ln=1.0, pre=.35, f=60, pan=.2, out=.4); whip(s1 + .08, -17, 1, -.2); hit(406197, .32, s1 + .36, -14, ln=1.0, pre=.02, pan=-.5, rev='tunnel', wet=-10)
# 1:37 behind us: a party. then the morning after
o0, o1 = F['BLOOM'], F['OPENS']; hit(117616, .64, o0 + .02, -17, ln=2.6, pre=.03, out=.8); bed(221567, 1.2, o0, F['AHEAD'], -25, [(97.4, 2), (98.6, -4), (100.3, 0), (102.9, -2), (103.4, 5)], f=200, i=.05, o=.015, rev='stair', wet=-14)
bed(346685, 11.6, o0 + .1, F['AHEAD'], -28, f=200, i=.3, o=.015); bed(414710, .4, o0 + .6, F['AHEAD'], -31, f=600, i=.8, o=.015); hit(117616, 2.06, o1, -17, ln=3.1, pre=.03, out=.3); whip(o1 - .05, -19, 2); hit(117617, 7.88, 101.6, -23, ln=1.7, pre=.03, out=.3)
# 1:43 ahead of us: a heartbeat, a train at the end of its line, and everyone who was in front
hit(151121, .31, F['AHEAD'] + .02, -13, ln=1.6, pre=.02, rev='tunnel', wet=-5); at = F['AHEAD'] + .92
while at < F['CRASH'] - .3: hit(238929, 6.15, at, -19 + 4 * (at - 103) / 9, ln=.62, pre=.06, lo=900, out=.2); at += .92
bed(341271, 7.0, 105.6, F['CRASH'], -31, [(105.6, -10), (107.4, 0), (110, 0), (112.3, 5)], f=70, i=1.0, o=.012, rev='tunnel', wet=-14); bed(244931, 8.6, 109.9, F['CRASH'], -33, [(109.9, -10), (112.3, 5)], f=500, i=.8, o=.012, rev='tunnel', wet=-12)
HIT = [(174747, .63, 1.4), (406197, .32, .9), (141563, .2, 1.2), (346299, 3.64, 1.3), (174747, .99, 1.1), (83507, 5.46, 1.0)]
for k, (at, y) in enumerate(sorted(E['lanes'])): key, on, ln = HIT[k % 6]; hit(key, on, at, -19 + .15 * k, ln=ln, pre=.02, f=90, pan=.45, rev='tunnel', wet=-10); hit(332661, .02, at, -17, ln=.35, pre=.01, pan=.35)
x = F['CRASH']; hit(346299, 3.64, x, -6, ln=2.4, pre=.03, out=1.6, rev='tunnel', wet=-6); hit(161342, .06, x, -9, ln=.9, pre=.02, rev='tunnel', wet=-6); hit(160612, .1, x, -9, ln=1.3, pre=.012, out=.8)
# 1:53 dark. one more match. a breath
hit(181570, .14, F['RELIT'], -14, ln=1.1, pre=.08, rev='tunnel', wet=-8); bed(363092, 3.0, F['RELIT'] + .2, F['OUT'], -44, f=400, i=.8, o=.02); bed(424871, 1.0, 114.2, 119.9, -48, f=1200, i=2, o=.4)
hit(242867, .31, F['OUT'], -15, ln=.4, pre=.07, f=60, rev='tunnel', wet=-7)

# ---------------------------------------------------------------- rooms: recorded, not computed
def room(key, a, b, k):
    ir = fade(clip(key, a, b), .001, .3); ir = hp(ir, 140); ir /= np.sqrt((ir ** 2).sum(1).mean()); return np.stack([oaconvolve(SEND[k][ch], ir[ch])[:N + 12 * SR] for ch in (0, 1)])
for key, a, b, k in ((160134, 0.0, 6.1, 'tunnel'), (160137, 0.0, 3.9, 'stair')): y = room(key, a, b, k); BUS['fx'][:, :y.shape[1]] += y

# ---------------------------------------------------------------- the mix
v = voice(); env = follow(np.concatenate([v[int(.12 * SR):], np.zeros(int(.12 * SR))]), .03, .38); k = np.clip((20 * np.log10(env + 1e-9) + 42) / 18, 0, 1); k = k * k * (3 - 2 * k)
def duck(x, mid, rest): m = hp(lp(x, 4800), 260); return m * db(-mid * k) + (x - m) * db(-rest * k)
mus, fx, bd = (BUS[q][:, :N] for q in ('music', 'fx', 'bed')); mix = {'voice': np.stack([v, v]), 'music': duck(mus, 12, 6), 'fx': duck(fx, 7, 3), 'bed': duck(bd, 11, 7)}
out = sum(mix.values()); out = hp(out, 24); n = int(.12 * SR); out[:, -n:] *= np.linspace(1, 0, n) ** 2
if __name__ == '__main__':
    from scipy.io import wavfile
    B = os.path.join(HERE, '../build'); os.makedirs(B, exist_ok=True); wavfile.write(f'{B}/score_raw.wav', SR, out.T.astype(np.float32))
    if '--stems' in sys.argv:
        for q, s in mix.items(): wavfile.write(f'{B}/stem_{q}.wav', SR, s.T.astype(np.float32))
    if ORIG: json.dump(USED, open(f'{B}/used.json', 'w'))
    print('peak dB', round(20 * np.log10(np.abs(out).max()), 1), 'recordings used', len(USED))
