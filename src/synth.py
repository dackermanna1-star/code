"""Instruments, ambience and reverb, all generated here except the sampled piano and recorder (CC0, FreePats)."""
import numpy as np, numba as nb, math, os, re, glob, functools, soundfile as sf
from scipy import signal
SR = 48000
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SMP = os.path.join(ROOT, "assets", "samples")
hz = lambda m: 440.0 * 2 ** ((m - 69) / 12)

@nb.njit(fastmath=True, cache=True)
def _saws(fr, pl, pr, ph, n, sr, vib, vr, out):
    """Detuned band-limited saws (polyBLEP), summed to stereo."""
    for k in range(len(fr)):
        p = ph[k]; inc0 = fr[k] / sr; lfo = ph[k] * 6.28; dl = 6.2831853 * vr[k] / sr
        for i in range(n):
            lfo += dl; inc = inc0 * (1 + vib * math.sin(lfo)); p += inc
            if p >= 1: p -= 1
            v = 2 * p - 1
            if p < inc: q = p / inc; v -= q + q - q * q - 1
            elif p > 1 - inc: q = (p - 1) / inc; v -= q * q + q + q + 1
            out[i, 0] += v * pl[k]; out[i, 1] += v * pr[k]
@nb.njit(fastmath=True, cache=True)
def _svf(x, fc, res, sr, mode):
    """Two-pole state-variable filter with per-sample cutoff, in place on stereo. mode 0 low, 1 band, 2 high."""
    for c in range(x.shape[1]):
        a = 0.0; b = 0.0; k = 1 / res; g = a1 = a2 = a3 = 0.0
        for i in range(x.shape[0]):
            if i & 15 == 0: g = math.tan(3.14159265 * min(.45, fc[i] / sr)); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2
            v3 = x[i, c] - b; v1 = a1 * a + a2 * v3; v2 = b + a2 * a + a3 * v3; a = 2 * v1 - a; b = 2 * v2 - b
            x[i, c] = v2 if mode == 0 else v1 * k if mode == 1 else x[i, c] - k * v1 - v2
def svf(x, fc, res=.707, mode=0):
    fc = np.full(len(x), float(fc)) if np.isscalar(fc) else np.asarray(fc, float); _svf(x, fc, res, SR, mode); return x

def env(n, atk, rel, curve=1.0):
    e = np.ones(n, np.float32); a, r = min(n, int(atk * SR)), min(n, int(rel * SR))
    if a: e[:a] *= (np.sin(np.linspace(0, np.pi / 2, a)) ** 2) ** curve
    if r: e[-r:] *= (np.cos(np.linspace(0, np.pi / 2, r)) ** 2) ** curve
    return e
_sd = [100]
def rng(): _sd[0] += 1; return np.random.default_rng(_sd[0])
def slow(n, rate, lo, hi, r=None):
    """Smooth random control signal."""
    r = r or rng(); m = max(4, int(n / SR * rate) + 4); return np.interp(np.arange(n), np.linspace(0, n, m), r.uniform(lo, hi, m)).astype(np.float32)
def noise(n, r=None, ch=2): return (r or rng()).normal(0, .3, (n, ch)).astype(np.float64)
def pink(n, ch=2, r=None):
    b, a = [0.049922035, -0.095993537, 0.050612699, -0.004408786], [1, -2.494956002, 2.017265875, -0.522189400]; return signal.lfilter(b, a, noise(n, r, ch), axis=0) * 6

# ------------------------------------------------------------------ instruments
def pad(notes, dur, bright=900, atk=3.0, rel=4.0, voices=5, det=.0045, sweep=0.0, res=.75, vib=.0012):
    """Warm analogue-style pad."""
    n = int(dur * SR); out = np.zeros((n, 2)); r = rng(); fr, pl, pr = [], [], []
    for j, m in enumerate(notes):
        for v in range(voices): fr.append(hz(m) * (1 + det * r.normal(0, .6))); p = r.uniform(.1, .9); g = 1 / math.sqrt(voices * len(notes)) * (1.15 if m < 48 else 1.0) * (.8 if m > 66 else 1); pl.append(g * math.cos(p * math.pi / 2)); pr.append(g * math.sin(p * math.pi / 2))
    _saws(np.array(fr), np.array(pl), np.array(pr), r.random(len(fr)), n, SR, vib, r.uniform(.1, .35, len(fr)) * 1.0, out)
    fc = bright * slow(n, .22, .75, 1.3, r) * (1 + sweep * np.linspace(0, 1, n)); svf(out, fc, res); svf(out, fc * 1.6, .6); return out * env(n, atk, rel)[:, None] * .30
def strings(notes, dur, bright=2200, atk=1.2, rel=2.0): return pad(notes, dur, bright, atk, rel, 7, .0038, 0, .7, .0032)
def air(notes, dur, atk=3.0, rel=4.0, q=60):
    """Breath-like tones: noise through very narrow resonators."""
    n = int(dur * SR); out = np.zeros((n, 2)); r = rng()
    for m in notes:
        for h, g in ((1, 1), (2, .35), (3, .12)): x = noise(n, r); svf(x, hz(m) * h * (1 + .002 * r.normal()), q, 1); out += x * g * slow(n, .6, .4, 1.2, r)[:, None]
    return out * env(n, atk, rel)[:, None] * 8 / math.sqrt(len(notes))
def sub(m, dur, atk=.8, rel=2.0, h=.18):
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(m); x = np.sin(2 * np.pi * f * t) + h * np.sin(4 * np.pi * f * t) + h * .4 * np.sin(6 * np.pi * f * t); return np.repeat((x * env(n, atk, rel))[:, None], 2, 1) * .30
def pluck(m, dur=1.6, bright=3.5, pan=.5, dec=.35):
    n = int(dur * SR); out = np.zeros((n, 2)); r = rng(); p = pan * math.pi / 2; _saws(np.array([hz(m) * .9985, hz(m) * 1.0015, hz(m) * .5]), np.array([.5, .5, .25]) * math.cos(p), np.array([.5, .5, .25]) * math.sin(p), r.random(3), n, SR, 0, np.ones(3), out); t = np.arange(n) / SR; svf(out, hz(m) * (1.1 + bright * np.exp(-t / .07)), .9); return out * (np.exp(-t / dec) * np.minimum(1, t / .004))[:, None] * env(n, 0, .05)[:, None] * .35
def bell(m, dur=5.0, pan=.5, g=1.0):
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(m); r = rng(); x = sum(a * np.sin(2 * np.pi * f * k * t + r.uniform(0, 6)) * np.exp(-t / d) for k, a, d in ((1, 1, 1.9), (2.0, .42, 1.3), (3.01, .20, .8), (4.17, .13, .5), (5.43, .08, .35), (6.79, .05, .22))) * np.minimum(1, t / .003); p = pan * math.pi / 2; return np.stack([x * math.cos(p), x * math.sin(p)], 1) * env(n, 0, .3)[:, None] * .16 * g
def boom(dur=5.0, f0=96, f1=36, g=1.0):
    n = int(dur * SR); t = np.arange(n) / SR; f = f1 + (f0 - f1) * np.exp(-t / .09); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 1.15) + .28 * np.sin(2 * np.pi * np.cumsum(f * 1.5) / SR) * np.exp(-t / .5); y = noise(n); svf(y, 160 + 900 * np.exp(-t / .05), .7); return (np.repeat(np.tanh(x * 1.5)[:, None], 2, 1) * .62 + y * np.exp(-t / .22)[:, None] * .9) * g * env(n, .002, .5)[:, None]
def tick(f=3200, g=1.0, dec=.012, pan=.5):
    n = int(.25 * SR); t = np.arange(n) / SR; x = noise(n, None, 1)[:, 0] * np.exp(-t / dec) + .7 * np.sin(2 * np.pi * f * .5 * t) * np.exp(-t / (dec * .8)); b, a = signal.butter(2, [f * .5 / (SR / 2), min(.95, f * 1.8 / (SR / 2))], "band"); x = signal.lfilter(b, a, x); p = pan * math.pi / 2; return np.stack([x * math.cos(p), x * math.sin(p)], 1) * .8 * g
def drop(f=620, g=1.0, pan=.5):
    n = int(.5 * SR); t = np.arange(n) / SR; ff = f * (1 + 1.5 * np.minimum(1, t / .055) ** 2); x = np.sin(2 * np.pi * np.cumsum(ff) / SR) * np.exp(-t / .045) * np.minimum(1, t / .002); p = pan * math.pi / 2; return np.stack([x * math.cos(p), x * math.sin(p)], 1) * .5 * g
def whoosh(dur=1.6, lo=250, hi=2600, g=1.0, peak=.6, res=1.4):
    n = int(dur * SR); u = np.linspace(0, 1, n); shp = np.where(u < peak, (u / peak) ** 2.2, ((1 - u) / (1 - peak)) ** 1.6); x = noise(n); svf(x, lo + (hi - lo) * shp, res, 1); pan = u; x[:, 0] *= np.cos(pan * np.pi / 2) * .7 + .4; x[:, 1] *= np.sin(pan * np.pi / 2) * .7 + .4; return x * shp[:, None] * .55 * g
def riser(dur, m=50, g=1.0):
    n = int(dur * SR); u = np.linspace(0, 1, n); x = noise(n); svf(x, 200 + 5200 * u ** 2.4, 1.8, 1); y = np.zeros((n, 2)); f = hz(m) * 2 ** (u ** 1.6)
    for d in (-.004, 0, .005): p = 2 * np.pi * np.cumsum(f * (1 + d)) / SR; y[:, 0] += np.sin(p + d * 900); y[:, 1] += np.sin(p + d * 1700)
    return (x * .55 + y * .10) * (u ** 2.4)[:, None] * g * env(n, .05, .02)[:, None]
def heart(g=1.0):
    n = int(1.1 * SR); out = np.zeros((n, 2))
    for t0, a in ((0, 1), (.27, .72)): m = int(.45 * SR); t = np.arange(m) / SR; x = np.sin(2 * np.pi * np.cumsum(44 + 52 * np.exp(-t / .03)) / SR) * np.exp(-t / .10) * a; i = int(t0 * SR); out[i:i + m] += x[:, None]
    return out * .8 * g
def drum(f=70, g=1.0, dec=.32, skin=.5):
    n = int(1.6 * SR); t = np.arange(n) / SR; x = np.sin(2 * np.pi * np.cumsum(f * (1 + .55 * np.exp(-t / .035))) / SR) * np.exp(-t / dec) + .35 * np.sin(2 * np.pi * f * 1.59 * t) * np.exp(-t / (dec * .5)); y = noise(n); svf(y, 1100, .8); return (np.repeat(x[:, None], 2, 1) * .7 + y * skin * np.exp(-t / .03)[:, None]) * g

@functools.lru_cache(None)
def _sample(path):
    y, sr = sf.read(path, dtype="float32", always_2d=True); y = y if y.shape[1] == 2 else np.repeat(y, 2, 1)
    return signal.resample_poly(y, SR, sr, axis=0).astype(np.float32) if sr != SR else y
_NN = {n: i for i, n in enumerate(("C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"))}
@functools.lru_cache(None)
def _map(folder, layer, shift=0):
    out = {}
    for f in glob.glob(f"{SMP}/{folder}/*{layer}.flac"): b = os.path.basename(f)[:-5]; nm = b[:2] if b[1] == "#" else b[0]; out[_NN[nm] + 12 * (int(b[len(nm)]) + 1) + shift] = f
    return out
@functools.lru_cache(None)
def _loops():
    """loop points from the sample map: file name -> (start, end)"""
    out, cur = {}, {}
    for ln in open(f"{SMP}/piano/map.sfz"):
        for k, v in re.findall(r"(\w+)=(\S+)", ln): cur[k] = v
        if "sample" in cur and "loop_end" in cur and "loop_start" in cur: out[os.path.basename(cur["sample"])] = (int(cur["loop_start"]), int(cur["loop_end"])); cur = {}
    return out
@functools.lru_cache(None)
def _long(path, dur=14.0):
    """Piano samples are short and looped: extend them, and keep the natural decay going."""
    y = _sample(path); lp = _loops().get(os.path.basename(path))
    if not lp: return y
    info = sf.info(path).samplerate; a, b = [int(q * SR / info) for q in lp]; b = min(b, len(y)); seg_ = y[a:b]; L = len(seg_); xf = min(2400, L // 4); r1, r2 = np.sqrt((y[int(.15 * SR):int(.35 * SR)] ** 2).mean()), np.sqrt((y[b - int(.2 * SR):b] ** 2).mean()); T = b / SR - .35; rate = float(np.clip(math.log(max(1.05, r1 / max(r2, 1e-6))) / max(T, .2), .28, 1.5)); n = int(dur * SR); out = np.zeros((n, 2), np.float32); out[:b] = y[:b][:n]; p = b - xf; w = np.linspace(0, 1, xf)[:, None]; loop = seg_ * np.exp(rate * np.arange(L) / SR)[:, None]     # flatten the loop, then decay it again
    g0 = np.exp(-rate * (np.arange(n) - a) / SR)[:, None]
    while p + L < n: out[p:p + xf] = out[p:p + xf] * (1 - w) + loop[:xf] * g0[p:p + xf] * w; out[p + xf:p + L] = loop[xf:] * g0[p + xf:p + L]; p += L - xf
    return out[:p]
def _play(folder, layer, m, dur, shift=0):
    mp = _map(folder, layer, shift); k = min(mp, key=lambda q: abs(q - m)); y = _long(mp[k]) if folder == "piano" else _sample(mp[k]); ra = 2 ** ((m - k) / 12); n = min(int(dur * SR), int((len(y) - 2) / ra)); x = np.arange(n) * ra; i = x.astype(np.int64); f = (x - i)[:, None]; return (y[i] * (1 - f) + y[i + 1] * f).astype(np.float64)
def piano(m, vel=.5, dur=6.0, felt=1.0):
    """Upright piano, played softly and darkened like felt."""
    y = _play("piano", "vL", m, dur + .5); fc = (700 + 5200 * vel ** 1.3) * (1 + max(0, m - 60) / 36) / (1 + .5 * felt); svf(y, fc, .6); return y * env(len(y), .004, .5)[:, None] * vel ** 1.1 * 3.0
def recorder(m, dur, vel=.5):
    y = _play("recorder", "_01", m, dur + .3, 0); n = len(y); svf(y, 2600, .6); return y * env(n, .07, .28)[:, None] * vel * 1.6

# ------------------------------------------------------------------ ambience
def wind(dur, g=1.0, lo=220, hi=900, howl=.25):
    n = int(dur * SR); x = pink(n); svf(x, slow(n, .35, lo, hi), .7); x *= slow(n, .30, .35, 1.0)[:, None]; y = noise(n); svf(y, slow(n, .25, 380, 760), 14, 1); return (x + y * howl * slow(n, .22, 0, 1)[:, None] ** 2) * .55 * g
def birds(dur, g=1.0, rate=.55, r=None):
    n = int(dur * SR); out = np.zeros((n, 2)); r = r or rng(); t0 = r.uniform(0, 1.5); sp = [(r.uniform(2500, 5200), r.uniform(.05, .13), int(r.integers(2, 7)), r.uniform(-.25, .30), r.uniform(.12, .88), r.uniform(.4, 1), r.uniform(0, 40)) for _ in range(5)]
    while t0 < dur - 1.2:
        f, ln, k, sw, pan, am, trill = sp[r.integers(0, 5)]; t = t0
        for j in range(k):
            m = int(ln * SR * r.uniform(.85, 1.15)); u = np.linspace(0, 1, m); ff = f * (1 + sw * (u if j % 2 else 1 - u) + .025 * np.sin(2 * np.pi * trill * u * ln * 4)); x = np.sin(2 * np.pi * np.cumsum(ff) / SR) * np.sin(np.pi * u) ** 1.4 * am * r.uniform(.6, 1); i = int(t * SR)
            if i + m < n: out[i:i + m, 0] += x * math.cos(pan * 1.57); out[i:i + m, 1] += x * math.sin(pan * 1.57)
            t += ln * r.uniform(1.25, 1.7)
        t0 = t + r.exponential(1 / rate) + .2
    return out * .10 * g
def river(dur, g=1.0, calm=1.0):
    n = int(dur * SR); r = rng(); x = pink(n, 2, r); svf(x, slow(n, 1.5, 900, 1900, r), .6); b, a = signal.butter(1, 260 / (SR / 2), "high"); x = signal.lfilter(b, a, x, axis=0) * .42
    for _ in range(int(dur * 26)):
        f = r.uniform(320, 1500); m = int(r.uniform(.02, .07) * SR); i = int(r.uniform(0, n - m - 1)); t = np.arange(m) / SR; y = np.sin(2 * np.pi * f * (t + 3.2 * t * t)) * np.exp(-t / (m / SR / 4)) * r.uniform(.02, .10); p = r.uniform(.1, .9) * 1.57; x[i:i + m, 0] += y * math.cos(p); x[i:i + m, 1] += y * math.sin(p)
    return x * .55 * g
def flames(dur, g=1.0):
    n = int(dur * SR); r = rng(); x = pink(n, 2, r); svf(x, slow(n, 3, 130, 330, r), .7); x *= slow(n, 4, .5, 1.1, r)[:, None] * .8; t0 = 0.0
    while t0 < dur - .2:
        t0 += r.exponential(.10) if r.random() < .8 else r.exponential(.5); m = int(r.uniform(.004, .03) * SR); i = int(t0 * SR)
        if i + m >= n: break
        y = r.normal(0, 1, m) * np.exp(-np.arange(m) / (m / 5)); f = r.uniform(900, 6500); b, a = signal.butter(1, [f * .6 / 24000, min(.95, f * 1.5 / 24000)], "band"); y = signal.lfilter(b, a, y) * r.uniform(.05, .5) ** 1.6; p = r.uniform(.2, .8) * 1.57; x[i:i + m, 0] += y * math.cos(p); x[i:i + m, 1] += y * math.sin(p)
    return x * .55 * g
def crickets(dur, g=1.0):
    n = int(dur * SR); out = np.zeros((n, 2)); r = rng(); t = np.arange(n) / SR
    for f, rate, pan, a in ((4350, 2.1, .2, 1), (4720, 1.7, .78, .8), (3980, 2.6, .55, .5)): ph = (t * rate + r.random()) % 1; am = np.where(ph < .32, np.sin(np.pi * ph / .32) * (.5 + .5 * np.sin(2 * np.pi * 31 * t)), 0); x = np.sin(2 * np.pi * f * t) * am * a * slow(n, .15, .3, 1, r); out[:, 0] += x * math.cos(pan * 1.57); out[:, 1] += x * math.sin(pan * 1.57)
    return out * .030 * g
def owl(g=1.0, f=385, pan=.7):
    out = np.zeros((int(3.2 * SR), 2))
    for t0, d, a in ((0, .42, .8), (.75, .16, .5), (1.0, .16, .5), (1.28, .75, 1)): m = int(d * SR); u = np.linspace(0, 1, m); x = np.sin(2 * np.pi * np.cumsum(f * (1 + .03 * np.sin(np.pi * u))) / SR) * np.sin(np.pi * u) ** .8 * a; i = int(t0 * SR); out[i:i + m, 0] += x * math.cos(pan * 1.57); out[i:i + m, 1] += x * math.sin(pan * 1.57)
    return out * .10 * g
def rain(dur, g=1.0):
    n = int(dur * SR); r = rng(); x = noise(n, r); b, a = signal.butter(1, [900 / 24000, 7500 / 24000], "band"); x = signal.lfilter(b, a, x, axis=0) * .30 * slow(n, .4, .75, 1.1, r)[:, None]; y = pink(n, 2, r); svf(y, 420, .7); x += y * .30
    for _ in range(int(dur * 34)):
        m = int(.03 * SR); i = int(r.uniform(0, n - m - 1)); t = np.arange(m) / SR; q = np.sin(2 * np.pi * r.uniform(900, 3400) * t) * np.exp(-t / .004) * r.uniform(.02, .12); p = r.uniform(0, 1) * 1.57; x[i:i + m, 0] += q * math.cos(p); x[i:i + m, 1] += q * math.sin(p)
    return x * .6 * g
def hum(dur):
    """Everything a room does: mains, a fridge, distant traffic."""
    n = int(dur * SR); t = np.arange(n) / SR; r = rng(); x = sum(a * np.sin(2 * np.pi * f * t + r.uniform(0, 6)) for f, a in ((50, .5), (100, .62), (150, .30), (200, .22), (300, .16), (400, .07), (600, .05), (1200, .012))); x = np.stack([x, x * .92 + .1 * np.sin(2 * np.pi * 100.4 * t)], 1) * .22; y = pink(n, 2, r); svf(y, slow(n, .6, 260, 620, r), .6); z = noise(n, r); svf(z, 5200, .5, 1); return x + y * .62 + z * .035

def reverb_ir(dur=5.0, seed=3, dark=.55):
    r = np.random.default_rng(seed); n = int(dur * SR); t = np.arange(n) / SR; out = np.zeros((n, 2))
    for lo, hi, rt, g in ((60, 250, 1.0, .55), (250, 900, .95, .75), (900, 2800, .70, .70), (2800, 9000, .36, dark)): b, a = signal.butter(2, [lo / 24000, hi / 24000], "band"); out += signal.lfilter(b, a, r.normal(0, 1, (n, 2)), axis=0) * np.exp(-6.9 * t / (dur * rt))[:, None] * g
    out *= np.minimum(1, t / .035)[:, None] ** .7
    for _ in range(9): i = int(r.uniform(.011, .085) * SR); out[i, int(r.integers(0, 2))] += r.uniform(-1, 1) * 3.0
    return out / np.sqrt((out ** 2).sum(0))
def convolve(x, ir): return np.stack([signal.oaconvolve(x[:, c], ir[:, c])[:len(x)] for c in (0, 1)], 1)
