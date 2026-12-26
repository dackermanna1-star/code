"""Instruments: an old upright piano, a cello cut into single notes, slow clouds made by stretching both, and a room."""
import os, re, glob, math, functools, numpy as np, soundfile as sf, librosa
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve
from numba import njit
WORK = os.environ.get("FILM_WORK", "/tmp/claude-0/s/257400448162/scratchpad"); SR = 48000; CACHE = f"{WORK}/smp/cache"; os.makedirs(CACHE, exist_ok=True)
NOTE = {n: i for i, n in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}
def midi(s):
    if not isinstance(s, str): return s
    m = re.match(r"([A-G])([#b]?)(-?\d)", s); return NOTE[m[1]] + (1 if m[2] == "#" else -1 if m[2] == "b" else 0) + 12 * (int(m[3]) + 1)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def filt(x, f, kind="low", order=2): return sosfilt(butter(order, f, kind, fs=SR, output="sos"), x, axis=0).astype(np.float32)
def fade(x, a, b):
    x = x.copy(); n, m = min(len(x), int(a * SR)), min(len(x), int(b * SR)); sh = (lambda q: q[:, None]) if x.ndim > 1 else (lambda q: q)
    if n: x[:n] *= sh(np.sin(np.linspace(0, np.pi / 2, n)) ** 2)
    if m: x[-m:] *= sh(np.cos(np.linspace(0, np.pi / 2, m)) ** 2)
    return x
def resample(x, r):
    """Play x r times faster."""
    n = int(len(x) / r); i = np.arange(n) * r; return np.interp(i, np.arange(len(x)), x).astype(np.float32) if x.ndim == 1 else np.column_stack([np.interp(i, np.arange(len(x)), x[:, c]) for c in range(x.shape[1])]).astype(np.float32)
# ---- piano
@functools.lru_cache(1)
def _pianos():
    d = {}
    for f in glob.glob(f"{WORK}/smp/upright/*/samples/*.wav"): m = re.match(r"([A-G]#?\d)v([HL])", os.path.basename(f)); d[midi(m[1]), m[2]] = f
    return d
@functools.lru_cache(80)
def _psample(k, v):
    x, sr = sf.read(_pianos()[k, v], dtype="float32", always_2d=True)
    if sr != SR: x = librosa.resample(x.T, orig_sr=sr, target_sr=SR).T
    a = np.abs(x).max(1); i = max(0, int(np.argmax(a > a.max() * .06)) - 90); x = x[i:i + SR * 14]; return (x / (np.sqrt(np.mean(x[:SR] ** 2)) * 9)).astype(np.float32)
@functools.lru_cache(400)
def piano(n, soft=.6, dur=9.0):
    """One note on a muffled old upright. soft 1: felt over the strings, 0: open."""
    n = midi(n); v = "L" if soft > .15 else "H"; ks = [k for k, q in _pianos() if q == v]; k = min(ks, key=lambda q: abs(q - n)); x = resample(_psample(k, v), 2 ** ((n - k) / 12)); x = x[:int(dur * SR)]; fc = 5200 - 3900 * soft + max(0, n - 60) * 34; x = filt(x, fc, "low", 1); x = filt(x, 55, "high"); return fade(x, .004 + .010 * soft, min(2.5, dur * .5))
# ---- cello
@functools.lru_cache(1)
def cellos():
    """Cuts the long recordings into notes, names each by listening to it, and remembers the result."""
    p = f"{CACHE}/cello.npy"
    if os.path.exists(p): return np.load(p, allow_pickle=True).item()
    d = {}
    for f in sorted(glob.glob(f"{WORK}/smp/cello/*.aiff")):
        dyn = "pp" if ".pp." in f else "mf"; x, sr = librosa.load(f, sr=SR, mono=True); r = librosa.feature.rms(y=x, frame_length=4096, hop_length=1024)[0]; th = max(r.max() * .035, np.percentile(r, 10) * 2.2); on = r > th; i = 0
        while i < len(on):
            if on[i]:
                j = i
                while j < len(on) and on[j:j + 8].any(): j += 1
                if (j - i) * 1024 / SR > 1.6:
                    y = x[max(0, (i - 2) * 1024):j * 1024]; m = y[len(y) // 4: len(y) * 3 // 4]; f0 = librosa.yin(m[:SR * 2], fmin=60, fmax=900, sr=SR, frame_length=8192); q = float(np.median(69 + 12 * np.log2(f0 / 440))); d.setdefault((round(q), dyn), []).append((q, y.astype(np.float32)))
                i = j
            else: i += 1
    o = {k: max(v, key=lambda q: len(q[1])) for k, v in d.items()}; np.save(p, o, allow_pickle=True); return o
@functools.lru_cache(120)
def _sustain(n, dyn, dur):
    c = cellos(); ks = [k for k, q in c if q == dyn]; k = min(ks, key=lambda q: abs(q - n) + (.3 if q > n else 0)); q, y = c[k, dyn]; y = resample(y, 2 ** ((n - q) / 12)); a = int(.12 * len(y)); b = int(.80 * len(y)); body = y[a:b]; need = int(dur * SR); xf = int(min(.9, len(body) / SR * .35) * SR); o = y[:b].copy(); r = np.random.default_rng(int(n * 10)); w = np.sin(np.linspace(0, np.pi / 2, xf)).astype(np.float32)
    while len(o) < need: s = int(r.uniform(0, .15) * len(body)); g = body[s:].copy(); g[:xf] *= w; o[-xf:] *= w[::-1]; o = np.concatenate([o[:-xf], o[-xf:] + g[:xf], g[xf:]])
    o = o[:need]; e = np.sqrt(np.convolve(o ** 2, np.ones(4801) / 4801, "same") + 1e-9); o = o / np.maximum(e, e.max() * .1) ** .7; return (o / (np.sqrt(np.mean(o ** 2)) * 8 + 1e-9)).astype(np.float32)
def cello(n, dur, dyn="pp", a=1.2, b=1.8, bright=1600, players=3, vib=0.0, seed=0):
    """A few cellos on one note, not quite together and not quite in tune."""
    n = midi(n); r = np.random.default_rng(seed + int(n * 7)); L = int(dur * SR); o = np.zeros((L, 2), np.float32)
    for i in range(players):
        y = _sustain(round(n), dyn, round(dur + .5, 1)); y = resample(y, 2 ** ((n - round(n) + r.normal(0, .05 if players > 1 else 0)) / 12)); y = np.roll(y, int(r.uniform(0, .5) * SR) * (players > 1))[:L]; y = np.pad(y, (0, L - len(y))); p = .5 + (r.uniform(-.38, .38) if players > 1 else 0); o[:, 0] += y * math.cos(p * math.pi / 2); o[:, 1] += y * math.sin(p * math.pi / 2)
    return fade(filt(o / math.sqrt(players), bright, "low", 1), a, b)
# ---- clouds
def stretch(x, dur, win=.35, seed=0):
    """Slow a sound down until only its colour is left."""
    if x.ndim == 1: x = np.column_stack([x, x])
    N = int(win * SR) // 2 * 2; w = np.hanning(N).astype(np.float32); hop = N // 4; n = int(dur * SR); o = np.zeros((n + N, 2), np.float32); r = np.random.default_rng(seed); src = np.linspace(0, max(1, len(x) - N - 1), max(1, n // hop))
    for i, s in enumerate(src):
        g = x[int(s):int(s) + N]
        if len(g) < N: g = np.pad(g, ((0, N - len(g)), (0, 0)))
        F = np.fft.rfft(g * w[:, None], axis=0); ph = np.exp(1j * r.uniform(0, 2 * np.pi, F.shape)); o[i * hop:i * hop + N] += np.fft.irfft(np.abs(F) * ph, axis=0).astype(np.float32) * w[:, None]
    o = o[:n]; return (o / (np.sqrt(np.mean(o ** 2)) * 8 + 1e-9)).astype(np.float32)
def cloudpad(notes, dur, src="cello", bright=2200, a=3, b=4, seed=0):
    s = sum((np.pad(q, ((0, SR * 5 - len(q)), (0, 0))) for q in ((cello(n, 5.0, "pp", .3, .3, 5000, 2, seed=seed + i) if src == "cello" else piano(n, .3, 5.0)[:SR * 5]) for i, n in enumerate(notes)))); return fade(filt(stretch(s, dur, .42, seed), bright, "low", 1), a, b)
def sub(n, dur, a=2, b=3, wob=.05):
    t = np.arange(int(dur * SR)) / SR; f = hz(midi(n)); y = np.sin(2 * np.pi * f * t + .3 * np.sin(2 * np.pi * wob * t)) + .28 * np.sin(4 * np.pi * f * t + 1) + .10 * np.sin(6 * np.pi * f * t + 2); y *= .8 + .2 * np.sin(2 * np.pi * wob * 1.3 * t + 1); return fade((np.column_stack([y, np.roll(y, 211)]) * .16).astype(np.float32), a, b)
def glass(n, dur=6.0, seed=0):
    """A rubbed glass, very quiet and high."""
    t = np.arange(int(dur * SR)) / SR; f = hz(midi(n)); r = np.random.default_rng(seed); y = sum(np.sin(2 * np.pi * f * k * t + r.uniform(0, 6) + .8 * np.sin(2 * np.pi * (4.1 + .3 * k) * t) * .15) * g for k, g in ((1, 1), (2.002, .22), (3.01, .10))); y *= np.exp(-t / dur * 2.2); return fade((np.column_stack([y, np.roll(y, 397)]) * .11).astype(np.float32), .18, dur * .5)
# ---- the room
@functools.lru_cache(4)
def ir(rt=4.2, pre=.025, dark=3200, seed=1):
    r = np.random.default_rng(seed); n = int(rt * 1.25 * SR); t = np.arange(n) / SR; o = np.zeros((n, 2), np.float32)
    for lo, hi, k in ((60, 300, 1.0), (300, 1200, 1.0), (1200, dark, .72), (dark, 9000, .40)): y = r.standard_normal((n, 2)).astype(np.float32); y = sosfilt(butter(2, (lo, hi), "band", fs=SR, output="sos"), y, axis=0); o += (y * np.exp(-6.9 * t / (rt * k))[:, None] * (1 if hi <= dark else .5)).astype(np.float32)
    o *= (1 - np.exp(-t / .03))[:, None]; o = np.pad(o, ((int(pre * SR), 0), (0, 0))); return (o / np.sqrt(np.sum(o ** 2) / 2)).astype(np.float32)
def room(x, wet=.35, **k):
    if x.ndim == 1: x = np.column_stack([x, x])
    if len(x) < 8 * SR: x = np.pad(x, ((0, int(k.get("rt", 4.2) * SR)), (0, 0)))
    I = ir(**k); y = fftconvolve(x, I, axes=0)[:len(x)]; return (x * (1 - wet * .5) + y * wet).astype(np.float32)
class Track:
    def __init__(s, dur): s.a = np.zeros((int(dur * SR) + SR, 2), np.float32)
    def add(s, x, t, g=1.0, pan=0.0):
        if x.ndim == 1: x = np.column_stack([x, x])
        i = int(t * SR)
        if i < 0: x = x[-i:]; i = 0
        n = min(len(x), len(s.a) - i)
        if n > 0: s.a[i:i + n, 0] += x[:n, 0] * g * min(1, 1 - pan); s.a[i:i + n, 1] += x[:n, 1] * g * min(1, 1 + pan)
if __name__ == "__main__":
    c = cellos(); print(sorted((k, v[0].__round__(2), round(len(v[1]) / SR, 1)) for k, v in c.items())); x = np.concatenate([piano("D4", .7), cello("D2", 6) + cello("A2", 6), cloudpad(["D3", "A3", "F4"], 10), glass("A5")]); sf.write(f"{WORK}/test.wav", room(x, .4) * 2, SR); print(np.abs(x).max())
