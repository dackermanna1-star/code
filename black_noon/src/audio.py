"""BLACK NOON - original score and sound design, synthesised from nothing in numpy and cut to the picture (events.json).
   audio.py stem drums|tonal|sfx   -> work/stem_<name>.npy        audio.py mix -> work/mix.wav"""
import numpy as np, json, os, sys, math
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve
WORK = os.environ.get('BN_WORK', '/tmp/claude-0/s/174764344655/scratchpad/work'); SR = 48000; EVT = json.load(open(f'{WORK}/events.json')); ST = {k[:2]: v['start'] for k, v in EVT.items()}; TOTAL = max(v['start'] + v['dur'] for v in EVT.values()); N = int(TOTAL * SR) + SR
R = np.random.default_rng(7); n_ = lambda d: int(d * SR); tt = lambda d: np.arange(n_(d)) / SR
def lp(x, f, o=2): return sosfilt(butter(o, min(f, SR * .45) / (SR / 2), 'low', output='sos'), x, axis=-1)
def hp(x, f, o=2): return sosfilt(butter(o, f / (SR / 2), 'high', output='sos'), x, axis=-1)
def bp(x, a, b, o=2): return sosfilt(butter(o, [a / (SR / 2), min(b, SR * .45) / (SR / 2)], 'band', output='sos'), x, axis=-1)
def noise(d): return R.normal(0, 1, n_(d)).astype(np.float32)
def sweep(f): return 2 * math.pi * np.cumsum(f) / SR
def env(d, a=.005, r=.05, c=0.0):
    t = tt(d); e = np.minimum(1, t / max(a, 1e-4)) * np.minimum(1, np.maximum(0, d - t) / max(r, 1e-4)); return e * np.exp(-t * c)
def swell(x, lo, hi, e):
    """Brightness envelope: crossfade a dark and a bright copy."""
    return lp(x, lo) * (1 - e) + lp(x, hi) * e
class Bus:
    def __init__(s): s.b = np.zeros((2, N), np.float32); s.w = np.zeros((2, N), np.float32)
    def add(s, x, t, g=1.0, pan=0.0, wet=.25):
        x = np.asarray(x, np.float32); i = int(t * SR); 
        if x.ndim == 1: a = (pan + 1) * math.pi / 4; x = np.stack([x * math.cos(a) * 1.414, x * math.sin(a) * 1.414])
        if i < 0: x = x[:, -i:]; i = 0
        m = min(x.shape[1], N - i)
        if m > 0: s.b[:, i:i + m] += x[:, :m] * g; s.w[:, i:i + m] += x[:, :m] * g * wet
def ir(d, dark, seed):
    r = np.random.default_rng(seed); t = tt(d); x = r.normal(0, 1, (2, len(t))) * np.exp(-t * 6.0 / d) * np.minimum(1, t / .012); x = lp(x, dark) + .25 * lp(x, dark * 3) * np.exp(-t * 14 / d); return (x / np.sqrt((x ** 2).sum(1, keepdims=True))).astype(np.float32)
def verb(w, d=3.4, dark=3200, seed=3): h = ir(d, dark, seed); return np.stack([fftconvolve(w[c], h[c])[:N] for c in (0, 1)]).astype(np.float32)
def midi(m): return 440 * 2 ** ((m - 69) / 12)
def saw(f, d, ph=0.0):
    """Band-limited (polyBLEP) saw; f scalar or array."""
    dt = np.broadcast_to(np.asarray(f, float), n_(d)) / SR; p = (ph + np.cumsum(dt)) % 1; y = 2 * p - 1; a = p < dt; b = p > 1 - dt; q = p[a] / dt[a]; y[a] -= q + q - q * q - 1; q = (p[b] - 1) / dt[b]; y[b] -= q * q + q + q + 1; return y
def stack(f, d, v=5, det=.006, vib=0.0, rate=5.2):
    out = np.zeros((2, n_(d))); t = tt(d)
    for i in range(v): k = (i / (v - 1) * 2 - 1) if v > 1 else 0; ff = f * (1 + det * k + vib * np.sin(2 * math.pi * rate * (1 + .07 * k) * t + i * 1.9) * np.minimum(1, t / .6)); x = saw(ff, d, R.random()); a = (k * .8 + 1) * math.pi / 4; out[0] += x * math.cos(a); out[1] += x * math.sin(a)
    return out / math.sqrt(v)
# ------------------------------------------------ musical grid: whole beats between the cuts that matter
SEC = [('intro', 0.0, 15.0, 60), ('aftermath', 15.0, 18.583, 70), ('walk', 18.583, 26.583, 120), ('shade', 26.583, 34.063, 60), ('army', 34.063, 49.64, 132), ('moon', 49.64, 61.875, 132), ('jets', 61.875, 73.2, 144), ('hang', 73.2, 77.54, 72), ('dogfight', 77.54, 94.917, 144), ('charge', 94.917, 96.667, 144), ('corona', 96.667, 99.917, 144), ('raise', 99.917, 102.067, 72), ('hand', 102.067, 110.917, 144), ('fall', 110.917, 121.125, 144), ('rise', 121.125, 127.10, 80), ('sun', 127.10, 132.54, 60), ('dial', 132.54, 138.958, 92), ('still', 138.958, 144.958, 60), ('orbit', 144.958, 152.958, 60), ('final', 152.958, 156.92, 60), ('title', 158.2, 163.9, 60)]
GRID = {n: (a, b, (b - a) / max(1, round((b - a) / (60 / q)))) for n, a, b, q in SEC}; beats = lambda n: int(round((GRID[n][1] - GRID[n][0]) / GRID[n][2]))
# ================================================================ DRUMS
def taiko(f=62, d=1.3, hard=1.0): t = tt(d); return np.tanh((np.sin(sweep(f * (1 + 1.5 * np.exp(-t * 38)))) * np.exp(-t * 4.6) * 1.2 + lp(noise(d), 900) * np.exp(-t * 46) * 2.2 * hard + bp(noise(d), 180, 420) * np.exp(-t * 16) * .9) * 1.3)
def tom(f=120, d=.7): t = tt(d); return np.tanh(np.sin(sweep(f * (1 + .7 * np.exp(-t * 45)))) * np.exp(-t * 9) + lp(noise(d), 2600) * np.exp(-t * 70) * 1.1)
def clack(d=.18): t = tt(d); return bp(noise(d), 1500, 5200) * np.exp(-t * 55) * 1.6
def anvil(f=410, d=1.4): t = tt(d); return sum(np.sin(2 * math.pi * f * r * t + i) * np.exp(-t * (3.5 + i * 1.6)) / (1 + i * .5) for i, r in enumerate((1, 1.47, 2.09, 2.56, 3.39, 4.61, 5.87))) * .5 + hp(noise(d), 4000) * np.exp(-t * 60) * .5
def boom(d=4.5, f=54): t = tt(d); return np.tanh((np.sin(sweep(f * (.52 + .48 * np.exp(-t * 2.6)) + 90 * np.exp(-t * 42))) * np.exp(-t * 1.25) * 1.5 + lp(noise(d), 260) * np.exp(-t * 3.2) * 2.0 + lp(noise(d), 1800) * np.exp(-t * 22) * 1.1) * 1.2)
def cym(d=3.0): t = tt(d); return hp(noise(d), 5200) * np.exp(-t * 1.9) * .5 + bp(noise(d), 2600, 6500) * np.exp(-t * 3) * .35
def drums():
    B = Bus(); TK = [taiko(58), taiko(64), taiko(70)]; TM = [tom(105), tom(128), tom(96), tom(150)]; CL = [clack() for _ in range(3)]; AN = [anvil(410), anvil(365)]; BO = boom(); CY = cym(); hit = lambda x, t, g, p=0., w=.3: B.add(x, t, g, p, w)
    def pat(name, big, small, cl=None, an=None, lvl=1.0, ramp=(1, 1), sub=4):
        a, b, bt = GRID[name]; n = beats(name) * sub
        for i in range(n):
            t = a + i * bt / sub; g = lvl * (ramp[0] + (ramp[1] - ramp[0]) * i / n); h = R.uniform(.88, 1.06); j = R.normal(0, .003)
            if big[i % len(big)] != '.': hit(TK[i % 3], t + j, .62 * g * h * int(big[i % len(big)]) / 9, 0, .28)
            if small[i % len(small)] != '.': hit(TM[(i * 7) % 4], t + j, .34 * g * h * int(small[i % len(small)]) / 9, .55 * math.sin(i * 2.3), .25)
            if cl and cl[i % len(cl)] != '.': hit(CL[i % 3], t + j, .26 * g * h * int(cl[i % len(cl)]) / 9, .4 * math.cos(i * 1.7), .22)
            if an and an[i % len(an)] != '.': hit(AN[(i // 16) % 2], t, .24 * g * int(an[i % len(an)]) / 9, .25, .5)
    pat('walk', '9...............7.......5.......', '................................', None, None, .8, (.7, 1.0)); pat('army', '9.....7...7.....9.....7...8.5.7.', '..4.4...5.4.4.4...4.4...5.4.6.6.', '....6.......6.......6.......6.5.', '................7...............', .85, (.75, 1.0))
    pat('moon', '9.........7.....9.......7...7...', '....4...5.....4.....4...5...5.5.', None, '9...............................', .8); pat('jets', '9..7..7.9...7...9..7..7.9.7.7.8.', '5.4.6.4.5.4.6.4.5.4.6.4.5.4.6.66', '....7.......7.......7.......7.77', '9...............................', .95, (.7, 1.05))
    pat('dogfight', '9..7..7.9..7..7.9..7..7.9.7.8.8.', '546454645464546454645464546466.6', '....8.......8.......8.......8.88', '9...............7...............', 1.05); pat('charge', '9...9...9.9.9999', '5555666677778888', None, None, .95, (.4, 1.15)); pat('corona', '9.......7.......', '....5...5.5.5.6.', '........8.......', None, .85)
    pat('hand', '9..7..7.9..7..7.9..7..7.9.7.8.8.', '546454645464546454645464546466.6', '....8.......8.......8.......8.88', '9...............7...............', 1.08); pat('fall', '9..9..9.9..9..9.9..9..9.9.9.9.9.', '646464646464646464646464666666.6', '....8...8...8...8...8...8...8.88', '9.......7.......9.......7...7...', 1.12, (.95, 1.18)); pat('dial', '9.....8.9...8...9.....8.9.8.8.9.', '..5...5...5...5...5...5.5.5.5.5.', '........9...............9.......', '9...............9...............', 1.15)
    for t, g in ((15.0, 1.15), (34.063, 1.05), (49.64, 1.0), (61.875, .8), (77.54, 1.05), (84.46, .8), (88.92, .8), (89.93, .7), (96.667, 1.3), (102.067, 1.25), (106.33, .8), (111.42, .9), (114.46, 1.2), (115.71, .9), (127.10, 1.25), (132.54, 1.25), (135.75, .9), (158.2, 1.2)): hit(BO, t, .95 * g, 0, .4); hit(CY, t, .30 * g, -.2, .5)
    for t in (72.9, 94.6, 99.6, 126.6): r = cym(1.7)[::-1] * np.linspace(0, 1, n_(1.7)) ** 2; hit(r, t - 1.55, .5, .1, .4)
    for i in range(3): t = 138.958 + .9 + i * 1.9; hit(taiko(48, 1.2, .2), t, .42, 0, .5); hit(taiko(44, 1.2, .15), t + .27, .30, 0, .5)          # a heartbeat, his
    return B.b + verb(B.w, 2.8, 2600, 5) * 1.0
# ================================================================ TONAL: strings, brass, choir, bells, low drones
def formant(x, v='ah'):
    F = {'ah': ((720, 1.0, 130), (1150, .55, 150), (2650, .22, 260), (3300, .12, 300)), 'oo': ((330, 1.0, 90), (780, .35, 110), (2300, .06, 220)), 'oh': ((480, 1.0, 110), (880, .5, 120), (2500, .12, 250))}[v]; return sum(bp(x, f - w, f + w, 1) * g for f, g, w in F) * 1.6 + lp(x, 260) * .10
def choir(ms, d, v='ah', a=.8, r=1.2, breath=.05): x = sum(stack(midi(m), d, 6, .009, .0055, 5.0 + .12 * i) for i, m in enumerate(ms)) / math.sqrt(len(ms)); x = formant(x, v) + bp(np.stack([noise(d), noise(d)]), 900, 5000, 1) * breath; return x * env(d, a, r)
def brass(m, d, a=.09, lo=260, hi=3200, r=.18, v=4): x = stack(midi(m), d, v, .0045); t = tt(d); e = np.clip(np.minimum(t / a, 1) * (.55 + .45 * np.exp(-t * 2.2)), 0, 1); return np.tanh(swell(x, lo, hi, e) * 1.5) * env(d, .02, r)
def braam(d=3.2, m=26): x = sum(stack(midi(m + k), d, 6, .008) * g for k, g in ((0, 1.0), (12, .8), (7, .45), (19, .35), (24, .3))); t = tt(d); e = np.minimum(t / .06, 1) * np.exp(-t * 1.1); return np.tanh(swell(x, 180, 2400, e) * 2.2) * env(d, .012, .6, .7)
def pluck(m, d=.17, br=2600): x = stack(midi(m), d, 5, .007); t = tt(d); return lp(x, br) * np.minimum(1, t / .006) * np.exp(-t * 11) + bp(noise(d), 2500, 6000) * np.exp(-t * 90) * .10
def pad(ms, d, cut=900, a=1.2, r=1.5): return lp(sum(stack(midi(m), d, 6, .007, .002) for m in ms) / math.sqrt(len(ms)), cut) * env(d, a, r)
def bell(f, d=7.0): t = tt(d); return sum(np.sin(2 * math.pi * f * r * t * (1 + .0006 * i) + i) * g * np.exp(-t * k) for i, (r, g, k) in enumerate(((.5, .8, .45), (1, 1, .6), (1.19, .7, .8), (1.5, .45, 1.1), (2, .6, 1.2), (2.52, .3, 1.8), (3.01, .25, 2.4), (4.1, .18, 3.4), (5.4, .1, 5)))) * np.minimum(1, t / .002) + hp(noise(d), 3000) * np.exp(-t * 80) * .3
def tonal():
    B = Bus(); add = B.add
    # intro: a clock, a low fifth, a far choir
    add(pad((26, 38), 15.2, 240, 3, .3), 0, .55, 0, .3); add(choir((50, 57), 8.0, 'oo', 3, 2), 1.5, .20, 0, .9); add(choir((51, 58), 5.6, 'oo', 1.5, .6), 9.2, .24, 0, .9); add(pad((62, 63), 4.9, 1400, 3.5, .05), 10.1, .11, 0, .6)
    for i in range(9): add(brass(38, .5, .2, 160, 700, .2), 11.6 + i * .378, .10 + .02 * i, 0, .4)
    add(braam(3.6), 15.0, .62, 0, .4); add(choir((38, 45, 50, 51), 3.4, 'oh', .05, 2.2), 15.0, .22, 0, .8)
    OST = {'d': (50, 50, 51, 50, 53, 50, 51, 48), 'b': (46, 46, 53, 46, 51, 46, 50, 46), 'g': (43, 50, 51, 50, 55, 50, 53, 50), 'e': (51, 51, 58, 51, 55, 51, 53, 51), 'a': (45, 52, 53, 52, 57, 52, 56, 52)}; RT = {'d': 26, 'b': 34, 'g': 31, 'e': 27, 'a': 33}; CH = {'d': (50, 57, 62, 65), 'b': (46, 53, 62, 65), 'g': (43, 55, 62, 70), 'e': (51, 58, 63, 67), 'a': (45, 57, 61, 64)}; C = {}
    def P(m, d, br): k = (m, round(d, 3), br); C.setdefault(k, pluck(m, d, br)); return C[k]
    def run(name, prog, lvl=1.0, octs=(0,), br=2200, rate=4, ch=0., vow='ah', br_g=0., ramp=(1, 1), bars=4):
        a, b, bt = GRID[name]; nb = beats(name)
        for i in range(nb * rate): c = prog[(i // (rate * bars)) % len(prog)]; g = lvl * (ramp[0] + (ramp[1] - ramp[0]) * i / (nb * rate)); [add(P(OST[c][i % 8] + o, .20, br), a + i * bt / rate, .17 * g * (1.25 if i % 4 == 0 else .85), .35 * (-1) ** i, .22) for o in octs]
        for j in range(math.ceil(nb / bars)):
            c = prog[j % len(prog)]; t = a + j * bars * bt; d = min(bars * bt, b - t); g = lvl * (ramp[0] + (ramp[1] - ramp[0]) * j / max(1, nb / bars))
            if d < .15: continue
            add(pad((RT[c], RT[c] + 12), d + .15, 420, .03, .15), t, .34 * g, 0, .15)
            if ch: add(choir(CH[c], d + .5, vow, .10, .5), t, ch * g, 0, .7)
            if br_g: [add(brass(m, d * .96, .12, 300, 2600), t, br_g * g, p, .35) for m, p in ((RT[c] + 12, 0), (CH[c][1] - 12 if CH[c][1] > 56 else CH[c][1], -.3), (CH[c][2] - 12, .3))]
    def line(name, notes, g, off=0.0, oct_=0):
        a, _, bt = GRID[name]; q = a + off * bt
        for m, l in notes:
            if m: x = brass(m + oct_, l * bt * 1.02, .06, 380, 3800, .12, 5) + .7 * brass(m + oct_ - 12, l * bt * 1.02, .06, 300, 2600, .12, 4); add(x, q, g, 0, .45)
            q += l * bt
    run('walk', 'ddeb', .75, (0,), 1500, 2, 0, 'oh', 0, (.6, 1.0)); add(choir((50, 51, 57), 4.0, 'oh', 1.6, 1.2), 22.6, .16, 0, .9)
    # shade: the band is cut dead; glass, breath and one held semitone
    add(pad((26,), 7.4, 160, .4, .1), 26.75, .50, 0, .2); add(pad((74, 75, 81), 6.9, 5000, 1.4, .1), 27.2, .070, 0, .9); add(choir((62, 63), 6.4, 'oo', 1.5, .1), 27.6, .11, 0, 1.0); add(braam(1.9), 34.063, .60, 0, .4)
    run('army', 'ddebddga', .95, (0, 12), 2300, 4, 0, 'ah', .10, (.75, 1.05)); line('army', [(50, 2), (51, 1), (50, 1), (57, 3), (56, 1), (50, 2), (53, 1), (51, 1), (50, 4)], .16, 8); line('army', [(50, 2), (51, 1), (53, 1), (57, 2), (58, 2)], .18, 24)
    add(braam(4.0), 49.64, .66, 0, .45); run('moon', 'debg', .85, (0,), 1700, 2, .24, 'oh', .13); run('jets', 'dbge', 1.0, (0, 12), 2800, 4, .10, 'ah', .12, (.7, 1.0)); line('jets', [(62, 3), (63, 1), (57, 4), (58, 2), (57, 2), (51, 2), (53, 2), (50, 6)], .17, 4)
    add(pad((26,), 4.3, 170, .3, .05), 73.25, .52, 0, .2); add(pad((74, 75, 82), 4.2, 5200, .8, .05), 73.3, .075, 0, .9); add(choir((57, 62, 63), 4.1, 'oo', 1.0, .05), 73.4, .12, 0, 1.0); add(braam(2.2), 77.54, .62, 0, .4)
    run('dogfight', 'dbgedbga', 1.05, (0, 12), 3000, 4, .22, 'ah', .15); line('dogfight', [(62, 3), (63, 1), (57, 4), (58, 2), (57, 2), (51, 2), (53, 2), (50, 4), (62, 2), (65, 2), (63, 3), (62, 1), (57, 2), (58, 2), (61, 4)], .20, 4)
    a, b, bt = GRID['charge']; [add(brass(50 + (i // 2), .22, .02, 500, 4200, .05), a + i * (b - a) / 16, .10 + .015 * i, 0, .3) for i in range(16)]; add(braam(3.4), 96.667, .72, 0, .5); add(choir((50, 57, 62, 65, 69), 3.3, 'ah', .03, 1.2), 96.667, .42, 0, .8); run('corona', 'db', .8, (0,), 2400, 4, 0, 'ah', .10)
    add(pad((26, 38), 2.2, 240, .3, .05), 99.917, .45, 0, .2); add(choir((57, 62, 64), 2.2, 'oo', .8, .05), 99.95, .26, 0, 1.0); add(braam(4.2), 102.067, .74, 0, .45)
    run('hand', 'dbga', 1.08, (0, 12), 3100, 4, .34, 'ah', .18); line('hand', [(62, 3), (63, 1), (57, 4), (65, 3), (63, 1), (62, 4), (57, 2), (58, 2), (61, 3)], .22, 0); run('fall', 'dbgedbaa', 1.12, (0, 12), 3400, 4, .40, 'ah', .20, (.95, 1.15)); line('fall', [(62, 3), (63, 1), (65, 4), (67, 3), (65, 1), (63, 4), (62, 3), (63, 1), (61, 4)], .24, 0)
    # the rise: everything climbs, then the lights go out
    a, b, bt = GRID['rise']; d = b - a; t = tt(d); g = (t / d) ** 1.6
    for k, m in enumerate((38, 45, 50, 57, 62)): f = midi(m) * 2 ** (np.minimum(t / d, 1) * 7 / 12); x = np.stack([saw(f * (1 + .004 * s), d, R.random()) for s in (-1, 1)]); add(lp(x, 2600) * g * np.minimum(1, (d - t) / .02), a, .13, 0, .5)
    add(choir((50, 57, 62), 6.0, 'oh', 2.5, .06), a, .26, 0, .9); add(choir((62, 69, 74), 3.6, 'ah', 2.4, .06), a + 2.35, .26, 0, .9)
    for i in range(12): add(bell(98, 6.0), 127.10 + .5 + i * .905, .15 * (1 if i < 6 else .75) + .02 * (i == 0), .15 * (-1) ** i, .6)            # twelve strokes: midnight, noon
    add(pad((26, 38), 5.6, 260, 1.0, .1), 127.3, .55, 0, .25); add(choir((38, 50, 57), 4.4, 'oh', 1.6, .3), 128.2, .34, 0, .9); add(choir((62, 65, 69, 74), 3.6, 'ah', 1.9, .2), 129.0, .40, 0, .9); add(sum(brass(m, 3.4, 1.8, 200, 3000, .1) for m in (38, 45, 50)), 129.2, .16, 0, .5)
    add(braam(4.6), 132.54, .78, 0, .5); run('dial', 'dbea', 1.05, (0,), 2400, 2, .56, 'ah', .24, (1, 1.1), 2.5 if False else 2); line('dial', [(62, 1.5), (63, .5), (65, 2), (67, 1.5), (65, .5), (69, 3), (68, 1)], .24)
    add(pad((26,), 6.2, 150, .8, .8), 138.95, .50, 0, .3); add(pad((74, 81, 86), 6.4, 6000, 2.0, 1.0), 139.0, .050, 0, 1.0); add(choir((50, 57), 5.4, 'oo', 2.0, 1.4), 139.6, .24, 0, 1.0)
    # orbit: a lament, one voice at a time going out
    for t, ms, d in ((144.96, (50, 57, 62, 65), 2.3), (146.96, (46, 53, 62, 65), 2.3), (148.96, (43, 55, 58, 62), 2.3), (150.96, (45, 52, 57), 2.2)): add(choir(ms, d, 'ah', .35, .7), t, .36, 0, 1.0); add(pad([m - 12 for m in ms[:2]], d, 420, .3, .6), t, .30, 0, .4)
    for t, m, d in ((145.0, 74, 1.4), (146.3, 72, .7), (146.96, 70, 1.5), (148.4, 69, .6), (148.96, 67, 1.3), (150.2, 65, .8), (150.96, 64, 2.2)): x = stack(midi(m), d + .3, 3, .004, .006, 5.6); add(lp(x, 2300) * env(d + .3, .16, .3), t, .10, -.15, .8)
    add(pad((26, 38), 4.0, 200, 1.4, .02), 152.95, .46, 0, .25); add(choir((50, 51), 3.9, 'oo', 1.4, .02), 153.0, .20, 0, .9); add(braam(5.4, 26), 158.2, .70, 0, .5); add(choir((38, 45, 50, 57, 62), 5.2, 'ah', .06, 3.6), 158.2, .40, 0, .9); add(bell(98, 5.6), 158.2, .20, 0, .6); add(bell(98, 5.0), 160.56, .10, 0, .7)
    return B.b + verb(B.w, 3.8, 3400, 8) * 1.15
# ================================================================ SOUND DESIGN
def expl(size, d=None, crack=1.0):
    d = d or 2.2 + size * 1.6; t = tt(d); body = lp(noise(d), 2200) * np.exp(-t * (7 - 3 * size)) * 1.4 + lp(noise(d), 420) * np.exp(-t * (3.2 - 1.6 * size)) * 2.6 + np.sin(sweep(34 + 60 * np.exp(-t * 7))) * np.exp(-t * (3 - 1.4 * size)) * 1.3; deb = np.zeros_like(t); k = int(40 * d); i = R.integers(int(.12 * SR), len(t) - 900, k)
    for j in i: deb[j:j + 700] += R.normal(0, 1, 700) * np.exp(-np.arange(700) / 90) * R.random() ** 3
    return np.tanh((body + hp(noise(d), 1800) * np.exp(-t * 40) * 1.5 * crack + bp(deb, 900, 6000) * np.exp(-t * 1.6) * .9) * 1.1)
def whoosh(d, pk, f0=500, f1=2600, w=.18, q=.5): t = tt(d); e = 1 / (1 + ((t - pk) / w) ** 2); c = np.where(t < pk, 1.0, 1 / (1 + (t - pk) * 2.2)); x = noise(d); return (bp(x, f0, f1) * e + lp(x, f0) * e * q + bp(x, f1, f1 * 2.4) * e ** 2 * .6 * c) * 1.2
def flyby(d, pk, w=.22):
    t = tt(d); u = (t - pk) / w; e = 1 / (1 + u * u) ** .75; v = 1 - .38 * np.tanh(u * .9); x = noise(d); p = np.interp(np.cumsum(v) % (len(x) - 1), np.arange(len(x)), x); w1 = np.sin(sweep(1900 * v)) * .10 + np.sin(sweep(2870 * v)) * .06; return np.tanh((bp(p, 160, 1500) * 1.6 + bp(p, 1500, 5200) * e * .8 + lp(p, 160) * 1.8 + w1) * e * 1.7)
def suck(d): return whoosh(d, d, 300, 5000, d * .22, .8) * np.linspace(0, 1, n_(d)) ** 2
def blink(B, t, g=1.0, p=0.): B.add(suck(.32), t - .32, .55 * g, p, .3); d = 1.1; q = tt(d); B.add(np.tanh(np.sin(sweep(46 + 190 * np.exp(-q * 30))) * np.exp(-q * 6) * 1.6 + hp(noise(d), 2500) * np.exp(-q * 38) * .9 + np.sin(2 * math.pi * 2230 * q) * np.exp(-q * 11) * .16 + np.sin(2 * math.pi * 3390 * q) * np.exp(-q * 14) * .10), t, .62 * g, p, .45)
def shing(d=2.4, f=900): t = tt(d); return sum(np.sin(2 * math.pi * f * r * t + r) * np.exp(-t * (1.3 + .5 * i)) / (1 + .5 * i) for i, r in enumerate((1, 2.31, 3.17, 4.77, 6.13, 7.9))) * np.minimum(1, t / .01) * .35 + bp(noise(d), 3500, 11000) * np.exp(-t * 6) * .6
def rumble(d, f=90, a=.4, r=1.0): return np.stack([lp(noise(d), f, 3), lp(noise(d), f, 3)]) * env(d, a, r) * 5
def wind(d, f0, f1, a=.5, r=.4, flut=.35): t = tt(d); c = np.linspace(0, 1, len(t)); m = 1 + flut * np.sin(2 * math.pi * .7 * t + 1) * np.sin(2 * math.pi * 1.9 * t); lo = np.stack([bp(noise(d), f0, f0 * 3), bp(noise(d), f0, f0 * 3)]); hi = np.stack([bp(noise(d), f1, f1 * 3), bp(noise(d), f1, f1 * 3)]); return (lo * (1 - c) + hi * c) * m * env(d, a, r)
def rotor(d, f=10.5): t = tt(d); ph = (t * f) % 1; e = np.exp(-ph * 9); return lp(noise(d), 700) * e * 2.2 + np.sin(2 * math.pi * 62 * t) * e * .9 + bp(noise(d), 900, 2600) * (.12 + .25 * e)
def engine(d, f=31): t = tt(d); return np.tanh((lp(noise(d), 210) * 3 * (1 + .5 * np.sin(2 * math.pi * f * t)) + saw(f * 1.0, d) * .35 + saw(f * 2.02, d) * .2)) * .7 + bp(noise(d), 1800, 4200) * (np.sin(2 * math.pi * 7.3 * t) > .55) * .10
def siren(d, lo=620, hi=1180, r=.32): t = tt(d); return np.tanh(np.sin(sweep(lo + (hi - lo) * (.5 - .5 * np.cos(2 * math.pi * r * t)))) * 1.4) * .5
def shot_(d=.35): t = tt(d); return np.tanh((hp(noise(d), 700) * np.exp(-t * 70) * 1.8 + lp(noise(d), 900) * np.exp(-t * 26) * 2.0 + np.sin(sweep(70 + 160 * np.exp(-t * 60))) * np.exp(-t * 22)) * 1.2)
def groan(d, f=70): t = tt(d); m = f * (1 + .25 * np.sin(2 * math.pi * .37 * t) + .5 * np.interp(t, np.linspace(0, d, 14), R.random(14) - .3)); x = saw(m, d) * (.4 + .6 * np.interp(t, np.linspace(0, d, 22), R.random(22)) ** 2); return sum(bp(x, c * .94, c * 1.06, 1) for c in (310, 545, 890, 1430, 2210)) * 2.2
def step(): d = .45; t = tt(d); return lp(noise(d), 1500) * np.exp(-t * 42) * .9 + bp(noise(d), 2200, 6000) * np.exp(-np.abs(t - .03) * 70) * .35 + np.sin(sweep(60 + 60 * np.exp(-t * 50))) * np.exp(-t * 20) * .7
def tick(f=2600): d = .12; t = tt(d); return (np.sin(2 * math.pi * f * t) * np.exp(-t * 95) + np.sin(2 * math.pi * f * 1.73 * t) * np.exp(-t * 130) * .6 + hp(noise(d), 3000) * np.exp(-t * 220) * .5) * .7
def ping(f, d=.9): t = tt(d); return (np.sin(2 * math.pi * f * t) + .4 * np.sin(2 * math.pi * f * 2.76 * t) * np.exp(-t * 9)) * np.exp(-t * 6) * np.minimum(1, t / .002)
def moon(d): t = tt(d); return (np.sin(sweep(41 + 3 * np.sin(2 * math.pi * .31 * t))) + .8 * np.sin(sweep(43.7 + 2 * np.sin(2 * math.pi * .23 * t + 1))) + .35 * np.sin(sweep(82 + 9 * np.sin(2 * math.pi * 3.1 * t)))) * .55 + bp(noise(d), 120, 380) * (1 + .7 * np.sin(2 * math.pi * 2.1 * t)) * .7
def sfx():
    B = Bus(); add = B.add; EX = {s: [expl(s) for _ in range(3)] for s in (.15, .45, .8)}
    # every explosion that the picture shows, at its exact frame
    LV = {'09': .75, '12': .62, '14': .72, '15': .55, '20': .85, '22': .8, '23': .55, '24': .60, '25': .40, '26': .42, '27': .55, '28': .42}
    for k, v in EVT.items():
        if k[:2] not in LV: continue
        last = -9
        for i, (kind, t0, pos, size) in enumerate(sorted(v['ev'], key=lambda e: e[1])):
            if kind == 'dust' or t0 - last < .045: continue
            last = t0; s = .15 if size < 16 else (.45 if size < 60 else .8); far = min(1, abs(pos[1]) / 900 if k[:2] in ('25', '28') else 0); x = EX[s][i % 3]; add(lp(x, 900) if far > .5 else x, v['start'] + max(0, t0), LV[k[:2]] * R.uniform(.8, 1.05) * (1 - .4 * far), float(np.clip(R.normal(0, .4), -.8, .8)), .32)
    # 01-04 the quiet city
    add(np.stack([bp(noise(12.0), 120, 700), bp(noise(12.0), 120, 700)]) * env(12, 1.5, 3), 0, .10, 0, .2); add(lp(siren(7.0, 640, 1000, .22), 900) * env(7, 1.5, 2), 1.2, .022, -.6, .9); [add(tick(2600 if i % 2 else 2150), .55 + i * 1.0, .20, .1 * (-1) ** i, .5) for i in range(11)]
    add(wind(3.7, 160, 260, .3, .3), 5.4, .20, 0, .2); add(shing(2.2, 1240), ST['03'] + 1.10, .30, 0, .7); add(expl(.15, 1.2, .2), ST['03'] + 1.13, .35, 0, .4); add(suck(.9), ST['03'] + .22, .35, 0, .4); add(wind(3.45, 300, 1500, .1, .03, .2), ST['04'] - .02, .50, 0, .1); add(np.sin(sweep(np.linspace(900, 240, n_(3.3)))) * np.linspace(0, 1, n_(3.3)) ** 3 * .5, ST['04'] + .1, .22, 0, .3)
    for q in (.45, .71, .97, 1.23, 1.49, 1.75): [add(ping(R.uniform(2400, 6200), .5), ST['04'] + q + R.random() * .22, .05, R.uniform(-.8, .8), .4) for _ in range(9)]; add(hp(noise(.4), 3500) * np.exp(-tt(.4) * 14), ST['04'] + q, .13, R.uniform(-.7, .7), .3)
    t5 = ST['05'] + .42; add(expl(1.0, 5.0), t5, 1.25, 0, .5); add(rumble(3.6, 80, .02, 2.8), t5, .60, 0, .2); add(np.exp(-tt(1.6) * 2.4) * np.sin(2 * math.pi * 3150 * tt(1.6)), t5 + .10, .035, 0, .3)
    add(np.stack([lp(noise(12), 1500), lp(noise(12), 1500)]) * (1 + .4 * np.sin(2 * math.pi * 1.3 * tt(12))) * env(12, 2, 2), ST['05'] + 2, .085, 0, .2); [add(step(), ST['06'] + .05 + i * .58, .50, .12 * (-1) ** i, .45) for i in range(9)]                 # fires, footsteps
    for j, (o, g, p) in enumerate(((0, .10, -.5), (.9, .08, .45), (1.7, .06, .1))): add(siren(7.0, 600 + 30 * j, 1150 + 40 * j, .42 + .05 * j) * env(7, .6, .25), ST['06'] + 2.4 + o * .6, g, p, .4)
    SH = [shot_() for _ in range(5)]; q = ST['07'] + .5
    while q < ST['08'] + .95: add(SH[R.integers(5)], q, R.uniform(.22, .42), R.uniform(-.6, .6), .35); q += R.exponential(.055)
    # 08 the shade: sound itself is stopped
    t8 = ST['08']; add(suck(.6), t8 + .25, .7, 0, .3); d = 1.6; add(np.sin(sweep(520 * np.exp(-tt(d) * 2.6) + 30)) * np.exp(-tt(d) * 1.6), t8 + .78, .55, 0, .5); add(moon(5.8) * env(5.8, .6, .3), t8 + 1.0, .20, 0, .3)
    for i in range(90): add(ping(R.choice((1174, 1244, 1760, 2349, 2489, 3520)) * R.uniform(.995, 1.005), 1.0), t8 + .62 + 1.9 * (i / 90), .030, R.uniform(-.9, .9), .8)
    for i in range(3): add(step(), t8 + 3.3 + i * .62, .34, 0, .5)
    add(ping(2349, 2.6), t8 + 5.95, .24, 0, .9); add(ping(3520, 2.0), t8 + 5.98, .10, .1, .9); add(suck(.55), ST['09'] - .07, .8, 0, .3); add(expl(.8, 3.6), ST['09'] + .48, 1.05, 0, .45); [add(whoosh(.7, .12, 1500, 6000, .05), ST['09'] + .5 + .012 * i, .10, R.uniform(-.8, .8), .2) for i in range(12)]
    # 10-15 the army
    e = engine(6.4) * env(6.4, .25, .15); add(e, ST['10'] - .1, .42, 0, .15); add(engine(6.4, 27) * env(6.4, .4, .2), ST['10'], .26, .5, .15); add(rotor(4.4) * np.linspace(.25, 1, n_(4.4)) * env(4.4, .3, .3), ST['10'], .32, 0, .25); add(rotor(4.4, 11.3) * np.linspace(.2, .8, n_(4.4)) * env(4.4, .5, .3), ST['10'], .20, -.5, .25)
    for i, tf in enumerate((.42, .95, 1.42)): add(expl(.45, 2.8, 2.2), ST['11'] + tf, (1.0, .7, .7)[i], (-.15, .6, .35)[i], .4); add(whoosh(.8, .10, 900, 5000, .06), ST['11'] + tf + .05, .35, 0, .3)
    for i in range(16): add(whoosh(.9, .55, 700, 3800, .10), ST['12'] - .2 + i * .115, .20, R.uniform(-.8, .8), .2)
    add(moon(3.6) * env(3.6, .8, .5), ST['12'] + 2.4, .22, 0, .3); add(np.stack([lp(noise(3.6), 900)] * 2) * env(3.6, .3, .6), ST['12'] + 2.2, .10, 0, .3); add(rotor(2.2, 11) * env(2.2, 1.2, .2), ST['12'] + 4.0, .10, .4, .5)
    tm = ST['13'] + 1.35; add(suck(1.1), tm - 1.1, .75, 0, .4); add(np.tanh(moon(8.2) * 1.6) * env(8.2, .08, 1.2), tm, .50, 0, .3); add(rumble(7.2, 110, .5, 1.4), tm + .2, .55, 0, .2); add(groan(3.6, 62) * env(3.6, .4, .4), tm + .4, .28, -.3, .5); add(groan(3.6, 88) * env(3.6, .6, .4), tm + .9, .20, .4, .5); [add(tom(R.uniform(150, 420), .5) if False else expl(.15, 1.2, .8), tm + .7 + R.random() * 2.9, .16, R.uniform(-.8, .8), .4) for _ in range(16)]
    add(rotor(3.6, 12.5) * env(3.6, .1, .4), ST['14'], .34, .2, .3); add(groan(3.6, 54) * env(3.6, .3, .5), ST['14'] + .1, .22, 0, .5); add(rumble(4.0, 100, .3, .8), ST['14'], .50, 0, .2)
    add(rumble(5.0, 130, .3, .7), ST['15'] + .3, .85, 0, .25); add(groan(2.4, 48) * env(2.4, .1, .6), ST['15'] + .5, .34, 0, .5); add(expl(1.0, 4.6), ST['15'] + 2.55, 1.05, 0, .45); add(np.stack([bp(noise(2.3), 300, 2400), bp(noise(2.3), 300, 2400)]) * env(2.3, .7, .2), ST['15'] + 2.4, .40, 0, .2); [add(ping(R.uniform(2200, 6000), .5), ST['15'] + .5 + R.random() * 3, .035, R.uniform(-.8, .8), .4) for _ in range(40)]
    # 16-23 the sky
    [add(flyby(4.4, 2.5 + .22 * i, .5), ST['16'] - .1, .38 - .04 * i, (-.7, .5, 0, .7)[i], .25) for i in range(4)]; add(rumble(4.2, 140, .5, .3), ST['16'], .30, 0, .1)
    for s_, d in (('17', 3.21), ('21', 3.2)): add(np.stack([lp(noise(d), 520), lp(noise(d), 520)]) * 1.6 * env(d, .02, .02) + np.sin(2 * math.pi * 118 * tt(d)) * .14, ST[s_], .38, 0, .05)
    q = .35
    while q < 1.9: add(np.sin(2 * math.pi * 1450 * tt(.05)) * env(.05, .003, .01), ST['17'] + q, .10, 0, .05); q += max(.055, .30 * (1 - (q - .35) / 1.65))
    add(np.sign(np.sin(2 * math.pi * 1450 * tt(1.25))) * .3 * env(1.25, .005, .01), ST['17'] + 1.92, .11, 0, .05); add(flyby(3.6, 1.0, .7), ST['18'] - .1, .30, .5, .2)
    for i in range(20): add(whoosh(1.7, .16, 600, 4200, .16, .9), ST['18'] + .33 + .085 * i, .30, .75 * (-1) ** i * R.random(), .25)
    t9 = ST['19']; [add(whoosh(1.0, .62, 700, 4600, .13, .8), t9 - .05 + i * .075, .26, R.uniform(-.9, .3), .2) for i in range(15)]; add(np.sin(sweep(620 * np.exp(-tt(1.5) * 2.8) + 28)) * np.exp(-tt(1.5) * 1.7), t9 + 1.0, .60, 0, .5); add(moon(4.4) * env(4.4, .5, .1), t9 + 1.1, .22, 0, .3)
    [add(ping(R.choice((1174, 1244, 1760, 2349, 2489)) * R.uniform(.995, 1.005), 1.4), t9 + .4 + i * .045, .045, R.uniform(-.8, .4), .8) for i in range(28)]; add(ping(2349, 2.6), t9 + 4.35, .26, .1, .9); add(groan(.9, 140) * env(.9, .1, .1), t9 + 4.5, .22, -.2, .4); add(expl(.8, 3.0), t9 + 5.25, .85, 0, .4); [add(whoosh(1.4, .12, 700, 4600, .16, .9), t9 + 5.25 + .02 * (i % 6), .20, R.uniform(-.8, .8), .25) for i in range(14)]
    [add(flyby(2.4, 1.2, .35), ST['20'] + .7 + i * .35, .22, (-.6, .5, .2)[i], .3) for i in range(3)]; blink(B, ST['21'] + 1.0, 1.2); add(np.sign(np.sin(2 * math.pi * (820 + 330 * (np.sin(2 * math.pi * 3.2 * tt(2.1)) > 0)) * tt(2.1))) * .3 * env(2.1, .005, .01), ST['21'] + 1.08, .09, 0, .05); add(suck(.45), ST['21'] + 2.3, .7, 0, .2); add(expl(.45, 2.6, 2), ST['21'] + 2.75, .95, 0, .3); add(hp(noise(.8), 2600) * np.exp(-tt(.8) * 7), ST['21'] + 2.75, .30, 0, .2)
    t2 = ST['22']; add(np.tanh(np.stack([bp(noise(4.1), 140, 1900), bp(noise(4.1), 140, 1900)]) * 2) * env(4.1, .02, .05), t2, .30, 0, .15); [blink(B, t2 + x, .95, p) for x, p in ((.75, -.3), (1.6, .3), (2.45, 0))]; [add(shot_(.12), t2 + .22 + i * .055, .16, .1, .2) for i in range(40)]; add(flyby(2.4, 1.0, .3), t2 + 1.4, .32, .4, .3)
    t3 = ST['23']; [add(suck(.7), t3 + .1 + .3 * i, .45, (-.6, .6, 0)[i], .4) for i in range(3)]; add(np.tanh(moon(5.1) * 1.7) * env(5.1, .5, .4), t3 + .1, .48, 0, .3); [add(flyby(2.2, 1.5, .28), t3 + .1 + .42 * i, .24, R.uniform(-.8, .8), .3) for i in range(8)]; add(groan(4.4, 76) * env(4.4, .6, .5), t3 + .5, .22, 0, .5)
    # 24-28 escalation
    t4 = ST['24']; add(suck(1.45), t4 + .28, .95, 0, .3); add(expl(1.0, 5.5), t4 + 1.75, 1.30, 0, .5); add(np.tanh(np.stack([bp(noise(3.6), 200, 3200), bp(noise(3.6), 200, 3200)]) * 1.6) * env(3.6, .02, 1.6, .9), t4 + 1.75, .55, 0, .35); add(shing(3.0, 640), t4 + 1.75, .22, 0, .7); [add(shot_(.12), t4 + .05 + i * .04, .10, R.uniform(-.9, .9), .3) for i in range(40)]
    t5 = ST['25']; add(shing(2.4, 420) * np.linspace(0, 1, n_(2.4)) ** 1.5, t5 + .3, .42, 0, .8); add(moon(2.2) * env(2.2, .5, .05), t5 + .1, .25, 0, .3); add(shing(3.6, 520), t5 + 2.12, .62, 0, .8); add(expl(1.0, 5.0), t5 + 2.15, 1.0, 0, .5); d = 3.0; w = whoosh(d, 1.3, 160, 2200, .9, 1.4); p = np.linspace(-1, 1, len(w)); add(np.stack([w * np.sqrt((1 - p) / 2), w * np.sqrt((1 + p) / 2)]), t5 + 2.1, .75, 0, .3); add(rumble(4.6, 110, .5, 1.0), t5 + 2.8, .85, 0, .2); add(groan(3.2, 44) * env(3.2, .5, .6), t5 + 3.2, .26, 0, .5)
    t6 = ST['26']; add(flyby(5.0, 2.3, 1.4), t6 - .1, .50, 0, .2); add(wind(4.6, 500, 1500, .05, .05), t6, .32, 0, .1); add(rumble(4.6, 120, .1, .2), t6, .60, 0, .2); [add(tom(R.uniform(140, 300), .4), t6 + i * .14, .10, R.uniform(-.9, .9), .3) for i in range(32)]
    t7 = ST['27']; add(expl(.8, 3.5), t7 + .5, .95, 0, .4); add(groan(3.6, 40) * env(3.6, .2, .3), t7 + .55, .62, .15, .6); add(groan(3.4, 57) * env(3.4, .5, .3), t7 + .8, .40, -.2, .6); add(whoosh(3.2, 2.9, 90, 900, .8, 1.5), t7 + .55, .6, 0, .2); add(expl(1.0, 5.0), t7 + 3.55, 1.35, 0, .5); add(rumble(3.0, 100, .02, 1.4), t7 + 3.5, .8, 0, .2); [add(anvil(R.uniform(160, 380), 1.2), t7 + 3.5 + R.random() * .7, .20, R.uniform(-.7, .7), .5) for _ in range(9)]
    add(rumble(5.6, 90, .6, .4), ST['28'], 1.0, 0, .2); add(suck(1.4), ST['28'] + 4.1, .5, 0, .3)
    # 29-35 noon
    d = 5.9; t = tt(d); add(np.stack([bp(noise(d), 200, 6000), bp(noise(d), 200, 6000)]) * (t / d) ** 2.4 * np.minimum(1, (d - t) / .02), ST['29'], .50, 0, .3); add(np.sin(sweep(70 * 2 ** (t / d * 3.2))) * (t / d) ** 2 * np.minimum(1, (d - t) / .02), ST['29'], .20, 0, .3); add(wind(4.4, 200, 600, .4, .2), ST['29'], .22, 0, .2)
    t0 = ST['30'] + 1.58; d = 2.6; add(np.sin(sweep(130 * np.exp(-tt(d) * 1.9) + 22)) * np.exp(-tt(d) * 1.2), t0, .85, 0, .4); [add(lp(expl(.15, .7, 2.0), 1600), t0 + .10 + i * .17, .30 * .86 ** i, R.uniform(-.7, .7), .7) for i in range(9)]; add(moon(5.6) * env(5.6, 1.5, .2), t0 + .2, .42, 0, .3)       # the grid dies block by block
    t1 = ST['31']; bt = GRID['dial'][2]; [add(tick(1100 if i % 2 else 820), t1 + i * bt / 2, .42, .3 * (-1) ** i, .6) for i in range(int(6.4 / bt * 2))]; [add(lp(anvil(95, 1.6), 1400), t1 + i * bt, .34, 0, .5) for i in range(int(6.4 / bt))]; add(rumble(6.4, 120, .8, .6), t1 + .3, .75, 0, .2); add(shing(3.4, 330), t1 + .6, .38, -.3, .8); d = 5.4; w = np.stack([bp(noise(d), 700, 5200), bp(noise(d), 700, 5200)]) * env(d, 1.6, 1.0); p = np.linspace(-.9, .9, n_(d)); add(np.stack([w[0] * np.sqrt((1 - p) / 2), w[1] * np.sqrt((1 + p) / 2)]), t1 + .9, .28, 0, .5)
    [add(step(), ST['32'] + .10 + i * .61, .55, .1 * (-1) ** i, .9) for i in range(10)]; [add(ping((1174, 1760, 1396, 2349)[i % 4], 2.0), ST['32'] + .12 + i * .61, .035, .2 * (-1) ** i, 1.0) for i in range(10)]; add(wind(6.0, 90, 110, 1, 1, .1), ST['32'], .16, 0, .4)
    add(rumble(8.0, 55, 1.0, 1.0), ST['33'], .35, 0, .1); add(lp(expl(.8, 4.0), 260), ST['33'] + .5, .7, 0, .5); d = 5.6; add(lp(whoosh(d, 2.7, 60, 420, 1.9, 1.0), 700), ST['33'] + 1.8, .50, 0, .5); [add(ping(2600 * .985 ** i * R.uniform(.98, 1.02), .5), ST['33'] + 2.1 + 5.0 * (i / 60) ** 1.1, .026, R.uniform(-.8, .8), .8) for i in range(60)]                                     # lights going out
    [add(tick(2600 if i % 2 else 2150), ST['34'] + .15 + i * 1.0, .34, .08 * (-1) ** i, .5) for i in range(4)]; add(wind(3.9, 120, 160, .5, .02, .2), ST['34'], .15, 0, .2); add(shing(.55, 1240)[::-1] * np.linspace(0, 1, n_(.55)), ST['34'] + 3.38, .40, 0, 0)
    return B.b + verb(B.w, 2.6, 4200, 11) * .95
# ================================================================ MIX
def mix():
    D, T, S = [np.load(f'{WORK}/stem_{k}.npy') for k in ('drums', 'tonal', 'sfx')]; e = lp(np.abs(S).max(0), 6, 1); duck = 1 / (1 + 1.1 * np.clip(e, 0, 1.2)); t = np.arange(N) / SR; g = np.ones(N)
    m = D * .86 + T * 1.0 * duck + S * .92; cut = 156.92; k = np.clip((t - cut) / .035, 0, 1) * (t < 158.15); m *= 1 - k                                       # his hand closes: total silence
    m = hp(m, 28) * .40; m = m - .22 * lp(m, 85, 1) + .75 * hp(m, 2600, 1); c = np.maximum(lp(np.sqrt((m ** 2).mean(0)), 2, 1), 1e-4); G = np.clip((.13 / c) ** .30, .62, 1.7); G[c < .006] = 1.4; G = lp(G, 1.5, 1); m = m * G; a = np.abs(m); m = np.where(a > .62, np.sign(m) * (.62 + .36 * np.tanh((a - .62) / .36)), m); f = np.minimum(1, t / .4) * np.clip((TOTAL - t) / 1.2, 0, 1); m = m * f; m = m[:, :int(TOTAL * SR)]; m = lp(m, 17500, 4)
    from scipy.signal import resample_poly; from scipy.ndimage import minimum_filter1d, uniform_filter1d                       # look-ahead true-peak limiter (4x oversampled detection)
    pk = np.zeros(m.shape[1])
    for c_ in m: pk = np.maximum(pk, np.abs(resample_poly(c_, 4, 1))[:m.shape[1] * 4].reshape(-1, 4).max(1))
    gr = np.minimum(1, .86 / np.maximum(pk, 1e-6)); gr = uniform_filter1d(minimum_filter1d(gr, 385), 193); m = m * gr
    import wave; w = wave.open(f'{WORK}/mix.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(m.T, -1, 1) * 32767).astype('<i2').tobytes()); w.close(); r = [round(20 * math.log10(np.sqrt((m[:, int(a * SR):int(min(b, TOTAL) * SR)] ** 2).mean()) + 1e-9), 1) for _, a, b, _ in SEC]; print({n: x for (n, *_), x in zip(SEC, r)}, 'gap', round(20 * math.log10(np.abs(m[:, int(157.0 * SR):int(158.1 * SR)]).max() + 1e-9), 1))
if __name__ == '__main__':
    if sys.argv[1] == 'mix': mix()
    else:
        for k in sys.argv[2:]: R = np.random.default_rng({'drums': 1, 'tonal': 2, 'sfx': 3}[k]); x = dict(drums=drums, tonal=tonal, sfx=sfx)[k](); np.save(f'{WORK}/stem_{k}.npy', x.astype(np.float32)); print(k, x.shape, 'peak', round(float(np.abs(x).max()), 2), flush=True)
