"""Sampled piano (Upright Piano KW, CC0) and cello (University of Iowa MIS), stretched pads, a hall."""
import numpy as np, soundfile as sf, glob, re, os, functools
from scipy.signal import butter, sosfilt, sosfiltfilt, resample_poly, fftconvolve
SR = 48000; S = '/opt/assets/samples/'
NN = {'C': 0, 'Db': 1, 'C#': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'Ab': 8, 'G#': 8, 'A': 9, 'Bb': 10, 'A#': 10, 'B': 11}
def m(n):
    if not isinstance(n, str): return int(n) if n == int(n) else float(n)
    q = re.match(r'([A-G][#b]?)(-?\d)', n); return NN[q[1]] + 12 * (int(q[2]) + 1)
def hz(n): return 440. * 2 ** ((m(n) - 69) / 12)
def lp(x, f, o=2): return sosfilt(butter(o, min(f, SR * .45), 'low', fs=SR, output='sos'), x, axis=0).astype(np.float32)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x, axis=0).astype(np.float32)
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x, axis=0).astype(np.float32)
def shift(x, r):
    """Resample by ratio r (r>1 = higher) with band-limited-enough cubic interpolation."""
    n = int(len(x) / r); t = np.arange(n) * r; i = np.clip(t.astype(int), 1, len(x) - 3); f = (t - i)[:, None].astype(np.float32); a, b, c, d = x[i - 1], x[i], x[i + 1], x[i + 2]
    return (b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))).astype(np.float32)
def fade(x, a, b):
    x = x.copy(); na, nb = min(int(a * SR), len(x)), min(int(b * SR), len(x))
    if na: x[:na] *= (.5 - .5 * np.cos(np.linspace(0, np.pi, na)))[:, None]
    if nb: x[-nb:] *= (.5 + .5 * np.cos(np.linspace(0, np.pi, nb)))[:, None]
    return x
def st(x): return np.stack([x, x], 1) if x.ndim == 1 else x
def pan(x, p):  # -1..1, constant power, keeps stereo image
    a = (p + 1) * np.pi / 4; return x * np.array([np.cos(a), np.sin(a)], np.float32) * 1.414

@functools.lru_cache(None)
def _piano():
    d = glob.glob(S + 'up/*/samples')[0]; o = {}
    for f in glob.glob(d + '/*.wav'):
        q = re.match(r'([A-G]#?)(\d)v([HL])', os.path.basename(f))
        x, sr = sf.read(f, dtype='float32', always_2d=True); x = x if x.shape[1] == 2 else np.repeat(x, 2, 1)
        if sr != SR: x = shift(x, sr / SR)
        o[(NN[q[1]] + 12 * (int(q[2]) + 1), q[3])] = x
    return o
def piano(n, vel=.5, dur=7., felt=1., rel=1.2):
    """A soft, close note. felt darkens it; vel changes both level and colour."""
    P = _piano(); n = m(n); lay = 'L' if vel < .8 else 'H'; k = min((a for a in P if a[1] == lay), key=lambda a: abs(a[0] - n)); x = P[k]; nd = int((dur + rel) * SR * 2 ** ((n - k[0]) / 12)) + 8
    y = shift(x[:nd], 2 ** ((n - k[0]) / 12)); pk = np.abs(y[:SR]).max() + 1e-6; y = y / pk
    if felt: fc = 500 + 2600 * vel + max(0, n - 60) * 28; y = lp(y, fc, 1) * .75 + lp(y, fc * .6, 2) * .45
    y = fade(y, .004 * felt + .0015, rel); return y * (.10 + .9 * vel ** 1.4) * .5

def _pitch(x):
    """Fundamental of a steady note, by autocorrelation, as a MIDI number."""
    y = lp(st(x.mean(1)), 1200)[:, 0][::4]; c = len(y) // 2; y = y[max(0, c - 6000):c + 6000]; y = y - y.mean(); n = 2 * len(y); f = np.fft.rfft(y, n); r = np.fft.irfft(np.abs(f) ** 2)[:len(y) // 2]; r = r / (np.arange(len(y), len(y) - len(r), -1) / len(y)); lo, hi = int(12000 / 900), int(12000 / 55); q = r[lo:hi]; pk = [i for i in range(1, len(q) - 1) if q[i] > q[i - 1] and q[i] >= q[i + 1] and q[i] > .86 * q.max()]; k = (pk[0] if pk else int(q.argmax())) + lo
    d = (r[k - 1] - r[k + 1]) / (2 * (r[k - 1] - 2 * r[k] + r[k + 1]) + 1e-12); d = float(np.clip(np.nan_to_num(d), -1, 1)); return 69 + 12 * np.log2(12000 / (k + d) / 440)
@functools.lru_cache(None)
def _cello(dyn='pp'):
    """Cut the long chromatic recordings into notes: find sounding stretches, then name each by its measured pitch."""
    o = {}; q0 = {}
    for f in sorted(glob.glob(S + f'cello/Cello.arco.{dyn}.*.stereo.aif')):
        q = re.search(r'sul(.)\.([A-G]b?\d)([A-G]b?\d)', f); a, b = m(q[2]), m(q[3]); x, sr = sf.read(f, dtype='float32', always_2d=True); x = resample_poly(x, SR, sr, axis=0).astype(np.float32) if sr != SR else x; e = np.sqrt(np.convolve((x.mean(1) ** 2), np.ones(4800) / 4800, 'same'))[::480]
        for th in (.03, .05, .08, .12, .18, .26):
            on = np.r_[0, e > e.max() * th, 0]; d = np.flatnonzero(np.diff(on.astype(int))).reshape(-1, 2)
            for p, r in d:
                if r - p < 130 or r - p > 1500: continue
                z = x[p * 480:r * 480]; n = _pitch(z); k = round(n)
                if a <= k <= b and abs(n - k) < .4 and (k not in o or len(z) > len(o[k]) * 1.05) and (k not in q0 or q0[k] == f): z = shift(z, 2 ** ((k - n) / 12)); o[k] = z; q0[k] = f
    return o
def cello(n, dur=8., vel=.5, att=1.2, rel=2.5, dyn='pp', dark=1700, seed=0, voices=2):
    """Sustained by overlapping grains taken from the steady part of a real bow stroke."""
    C = _cello(dyn); n = m(n); r = np.random.default_rng(int(seed * 977 + n * 13)); N = int((dur + rel) * SR); out = np.zeros((N, 2), np.float32)
    for v in range(voices):
        k = min(C, key=lambda a: (abs(a - n) + (.6 if v % 2 else 0) * (a == round(n)), a)); x = shift(C[k], 2 ** ((n - k + r.normal(0, .045)) / 12)); a, b = int(len(x) * .22), int(len(x) * .80); body = x[a:b]; body = body / (np.sqrt((body ** 2).mean()) + 1e-6) * .1
        g = min(int(1.1 * SR), len(body) - 200); h = g // 2; w = np.hanning(g).astype(np.float32)[:, None]; t = -int(r.integers(0, h))
        while t < N:
            p = r.integers(0, len(body) - g); s0, s1 = max(0, t), min(N, t + g)
            if s1 > s0: out[s0:s1] += (body[p:p + g] * w)[s0 - t:s1 - t] * (1 + .18 * r.normal())
            t += h
    out = lp(out / voices, dark, 1); return fade(out, att, rel) * vel * 1.4

def stretch(x, factor=12., win=.35, seed=0):
    """Paulstretch: turns a single piano or cello note into a slow, breathing cloud."""
    r = np.random.default_rng(seed); n = int(win * SR) // 2 * 2; h = n // 2; w = (1 - np.linspace(-1, 1, n) ** 2) ** 1.25; pos = 0.; step = h / factor; F = int((len(x) - n) / step); out = np.zeros((F * h + n, 2), np.float32)
    for i in range(F):
        s = x[int(pos):int(pos) + n] * w[:, None]; f = np.abs(np.fft.rfft(s, axis=0)); ph = r.uniform(0, 2 * np.pi, f.shape); ph[:, 1] = ph[:, 0] + r.normal(0, .9, len(f)); out[i * h:i * h + n] += np.fft.irfft(f * np.exp(1j * ph), n, axis=0).astype(np.float32) * w[:, None].astype(np.float32); pos += step
    return out
@functools.lru_cache(None)
def pad_note(n, src='cello', seed=0):
    n = m(n)
    if src == 'cello': C = _cello('pp'); k = min(C, key=lambda a: abs(a - n)); x = shift(C[k], 2 ** ((n - k) / 12)); x = x[int(len(x) * .2):int(len(x) * .8)]
    else: x = piano(n, .7, 5.0, felt=.6)[int(.25 * SR):int(4.5 * SR)]; x = x * np.linspace(.35, 1.5, len(x))[:, None].astype(np.float32)
    y = stretch(x[:int(3.0 * SR)], 14, .42, seed + int(n)); return (y / (np.sqrt((y ** 2).mean()) + 1e-9) * .1).astype(np.float32)
def pad(ns, dur=20., vel=.5, att=5., rel=6., src='cello', dark=1400, seed=0):
    N = int((dur + rel) * SR); out = np.zeros((N, 2), np.float32)
    for i, n in enumerate(ns):
        y = pad_note(n, src, seed); reps = int(np.ceil(N / len(y))) + 1; o = np.zeros((N, 2), np.float32); xf = SR; t = -int((i * .37 % 1) * SR * 6)
        while t < N:
            z = fade(y, xf / SR, xf / SR); a, b = max(0, t), min(N, t + len(z))
            if b > a: o[a:b] += z[a - t:b - t]
            t += len(z) - xf
        out += pan(o, ((i % 3) - 1) * .35) * (1. / max(1, len(ns)) ** .6)
    return fade(lp(out, dark, 1), att, rel) * vel

@functools.lru_cache(None)
def hall(rt=5.0, bright=.5, pre=.032, seed=1):
    r = np.random.default_rng(seed); n = int(rt * 1.15 * SR); t = np.arange(n) / SR; ir = np.zeros((n, 2), np.float32)
    for (a, b, k) in ((40, 220, 1.12), (220, 700, 1.0), (700, 2200, .78), (2200, 5500, .5 * (.6 + bright)), (5500, 12000, .26 * (.6 + bright))):
        z = bp(r.normal(0, 1, (n, 2)).astype(np.float32), a, b); ir += z * np.exp(-6.91 * t / (rt * k))[:, None].astype(np.float32) * (1 if a < 2200 else .55)
    ir *= (1 - np.exp(-t / .045))[:, None].astype(np.float32); p = int(pre * SR); ir = np.concatenate([np.zeros((p, 2), np.float32), ir]); return ir / np.sqrt((ir ** 2).sum(0)).mean()
def wet(x, rt=5.0, amt=.35, bright=.5): 
    h = hall(rt, bright); y = np.stack([fftconvolve(x[:, i], h[:, i]) for i in (0, 1)], 1).astype(np.float32); d = np.concatenate([x, np.zeros((len(y) - len(x), 2), np.float32)]); return d * (1 - amt * .4) + y * amt

class Mix:
    def __init__(s, dur): s.b = np.zeros((int(dur * SR) + SR * 12, 2), np.float32)
    def add(s, x, t, g=1.):
        i = int(t * SR)
        if i < 0: x = x[-i:]; i = 0
        n = min(len(x), len(s.b) - i)
        if n > 0: s.b[i:i + n] += st(x[:n]) * g
