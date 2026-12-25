"""Instruments for the score: a small sampler over VSCO-2-CE (CC0), a few synthesised textures, one long reverb.
Everything is 48 kHz float stereo."""
import glob, math, os, re, sys
import numpy as np, soundfile as sf
from scipy import signal
SR = 48000
LIB = os.environ.get("VSCO", "/tmp/claude-0/s/304211223395/scratchpad/samples/v")
N = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
def midi(s):
    if not isinstance(s, str): return s
    m = re.match(r"([A-G])([#b]?)(-?\d)$", s); return N[m[1]] + {"#": 1, "b": -1, "": 0}[m[2]] + 12 * (int(m[3]) + 1)
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
_cache = {}

def load(p):
    x, sr = sf.read(p, dtype="float32", always_2d=True)
    if x.shape[1] == 1: x = np.repeat(x, 2, 1)
    x = x[:, :2]
    if sr != SR: x = signal.resample_poly(x, SR, sr, axis=0).astype("float32")
    e = np.abs(x).max(1); pk = e.max() + 1e-9; on = np.argmax(e > pk * .02); return x[max(0, on - 200):] 

def f0(x, lo, hi):
    """autocorrelation pitch within [lo, hi] Hz, from the sustained part"""
    m = x.mean(1); a = int(.12 * SR); seg = m[a:a + int(.7 * SR)]
    if len(seg) < 4000: seg = m
    n = 1 << 17; sp = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), n)) ** 2; ac = np.fft.irfft(sp ** .6); l0, l1 = int(SR / hi), int(SR / lo) + 2; k = l0 + np.argmax(ac[l0:l1])
    a_, b_, c_ = ac[k - 1], ac[k], ac[k + 1]; d = .5 * (a_ - c_) / (a_ - 2 * b_ + c_ + 1e-12); return SR / (k + d)

class Inst:
    """nearest-sample playback with true pitch measured from each recording"""
    def __init__(s, pat, rx, octave=0, layers=None, gain=1.0):
        s.m = {}; s.gain = gain
        for p in sorted(glob.glob(f"{LIB}/{pat}/*.wav")):
            q = re.search(rx, os.path.basename(p))
            if not q: continue
            lay = q.groupdict().get("l") or "x"; s.m.setdefault(lay, []).append((midi(q["n"]) + 12 * octave, p))
        assert s.m, pat
    def note(s, m, layer=None):
        m = midi(m); L = s.m[layer or sorted(s.m)[0]]; best = min(L, key=lambda q: abs(q[0] - m)); nm, p = best
        if p not in _cache:
            x = load(p); f = f0(x, hz(nm - 1.6), hz(nm + 1.6)); true = 69 + 12 * math.log2(f / 440); 
            if abs(true - nm) > 1.4 or nm > 93: true = nm
            seg = x[int(.05 * SR):int(1.6 * SR)]; _cache[p] = (x / (np.sqrt((seg ** 2).mean()) + 1e-9) * .1, true)
        x, true = _cache[p]; r = 2 ** ((m - true) / 12); n = int(len(x) / r) - 2; i = np.arange(n) * r; k = i.astype(int); fr = (i - k)[:, None].astype("float32"); return (x[k] * (1 - fr) + x[k + 1] * fr) * s.gain

def env(n, a, r, curve=1.0):
    e = np.ones(n, "float32"); A, R_ = min(n, int(a * SR)), min(n, int(r * SR))
    if A: e[:A] = np.sin(np.linspace(0, math.pi / 2, A)) ** (2 * curve)
    if R_: e[-R_:] *= np.cos(np.linspace(0, math.pi / 2, R_)) ** 2
    return e[:, None]

def sustain(x, dur, a=.4, r=1.5, loop=(.35, .85)):
    """stretch a bowed or blown note to any length by crossfading its middle against itself"""
    n = int(dur * SR); L = len(x)
    if L >= n: y = x[:n].copy()
    else:
        i0, i1 = int(loop[0] * L), int(loop[1] * L); seg = i1 - i0; xf = int(seg * .45); y = np.zeros((n + seg, 2), "float32"); y[:i1] = x[:i1]; pos = i1 - xf; w = np.sin(np.linspace(0, math.pi / 2, xf))[:, None].astype("float32")
        while pos < n:
            y[pos:pos + xf] = y[pos:pos + xf] * w[::-1] + x[i0:i0 + xf] * w; e = min(len(y), pos + seg); y[pos + xf:e] = x[i0 + xf:i0 + e - pos]; pos += seg - xf
        y = y[:n]
    return y * env(n, a, r)

def lowpass(x, f, order=2): return signal.sosfilt(signal.butter(order, min(f, SR * .45), "low", fs=SR, output="sos"), x, axis=0).astype("float32")
def highpass(x, f, order=2): return signal.sosfilt(signal.butter(order, f, "high", fs=SR, output="sos"), x, axis=0).astype("float32")
def bandpass(x, a, b, order=2): return signal.sosfilt(signal.butter(order, [a, b], "band", fs=SR, output="sos"), x, axis=0).astype("float32")
def noise(n, seed=0, colour=1.0):
    r = np.random.default_rng(seed); f = np.fft.rfftfreq(n, 1 / SR); f[0] = f[1] if n > 2 else 1; out = []
    for _ in range(2): sp = np.fft.rfft(r.standard_normal(n)) / np.maximum(f, 20) ** (colour / 2); y = np.fft.irfft(sp, n); out.append(y / (np.sqrt((y ** 2).mean()) + 1e-12))
    return np.stack(out, 1).astype("float32") * .1
def pan(x, p): a = (p + 1) * math.pi / 4; return x * np.array([math.cos(a), math.sin(a)], "float32") * 1.414

def pad(m, dur, a=4.0, r=5.0, bright=900, seed=0, voices=5, det=.09):
    """soft detuned partials, slowly breathing"""
    n = int(dur * SR); t = np.arange(n) / SR; rng = np.random.default_rng(seed + int(midi(m) * 7)); y = np.zeros((n, 2)); f = hz(midi(m))
    for v in range(voices):
        fv = f * 2 ** (rng.uniform(-det, det) / 12); ph = 2 * math.pi * (fv * t + .0016 * fv * np.sin(2 * math.pi * rng.uniform(.05, .16) * t + rng.uniform(0, 6)) / .6); s = np.zeros(n)
        for h in range(1, 9):
            if f * h > 9000: break
            s += np.sin(ph * h + rng.uniform(0, 6)) / h ** 1.5 / (1 + (f * h / bright) ** 2)
        s *= 1 + .35 * np.sin(2 * math.pi * rng.uniform(.04, .11) * t + rng.uniform(0, 6)); y += pan(s[:, None].repeat(2, 1), rng.uniform(-.8, .8))
    return (y / voices * .22).astype("float32") * env(n, a, r)

def bell(m, dur=6, seed=0, k=1.0):
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(midi(m)); y = sum(a * np.sin(2 * math.pi * f * h * t + i) * np.exp(-t * d * k) for i, (h, a, d) in enumerate(((1, 1, .8), (2.0, .35, 1.5), (3.01, .16, 2.6), (5.4, .05, 5.0)))); return (y[:, None].repeat(2, 1) * .16).astype("float32") * env(n, .006, .5)

def ir(sec=6.5, dark=2600, seed=5, pre=.028):
    """a big quiet room: noise whose highs die first"""
    n = int(sec * SR); rng = np.random.default_rng(seed); t = np.arange(n) / SR; out = np.zeros((n, 2))
    for lo, hi, d in ((60, 250, .95), (250, 800, 1.0), (800, 2200, .78), (2200, 5000, .48), (5000, 11000, .26)):
        x = rng.standard_normal((n, 2)); x = signal.sosfilt(signal.butter(2, [lo, hi], "band", fs=SR, output="sos"), x, axis=0); g = 1.0 if hi < dark else (dark / hi) ** 1.1; out += g * x * np.exp(-6.9 * t / (sec * d))[:, None]
    out *= (1 - np.exp(-t / .02))[:, None]; out = np.vstack([np.zeros((int(pre * SR), 2)), out]); return (out / np.sqrt((out ** 2).sum(0).mean())).astype("float32")
def reverb(x, h): return signal.oaconvolve(x, h, axes=0)[:len(x)].astype("float32")

class Bus:
    def __init__(s, sec): s.n = int(sec * SR); s.x = np.zeros((s.n, 2), "float32")
    def add(s, y, t, g=1.0, p=0.0):
        i = int(t * SR); 
        if i < 0: y = y[-i:]; i = 0
        e = min(s.n, i + len(y))
        if e > i: s.x[i:e] += pan(y[:e - i], p) * g

def piano(): return Inst("Keys_Upright_Nr1", r"UR1_(?P<n>[A-G]#?\d)_(?P<l>pp|mf|f)_RR1")
def cello(): return Inst("Strings_Cello_Section_susvib", r"susvib_(?P<n>[A-G]#?\d)_(?P<l>v\d)_1", octave=1)
def viola(): return Inst("Strings_Viola_Section_susvib", r"susvib_(?P<n>[A-G]#?\d)_(?P<l>v\d)_1", octave=1)
def violins(): return Inst("Strings_Violin_Section_susVib", r"susVib_(?P<n>[A-G]#?\d)_(?P<l>v\d)", octave=1)
def bass(): return Inst("Strings_Solo_Contrabass_SusVib", r"SusVib_(?P<n>[A-G]#?\d)_(?P<l>v\d)", octave=1)
def violin(): return Inst("Strings_Solo_Violin_Arco_Vib", r"ArcoVib_(?P<n>[A-G]#?\d)_(?P<l>[pf])")
def harp(): return Inst("Strings_Harp", r"KSHarp_(?P<n>[A-G]#?\d)_")
def clarinet(): return Inst("Woodwinds_Clarinet_susLong", r"susLong_(?P<n>[A-G]#?\d)_(?P<l>v\d)", octave=1)
def flute(): return Inst("Woodwinds_Flute_susNV", r"susNV_(?P<n>[A-G]#?\d)_(?P<l>v\d)", octave=1)
def horn(): return Inst("Brass_F_Horn_sus", r"sus_(?P<n>[A-G]#?\d)_(?P<l>v\d)", octave=1)
def glock(): return Inst("Percussion_Glock", r"medium_(?P<n>[A-G]#?\d)", octave=1)

if __name__ == "__main__":            # what octave are the files really in?
    for nm in ("piano", "cello", "viola", "violins", "bass", "violin", "harp", "clarinet", "flute", "horn", "glock"):
        I = globals()[nm](); L = I.m[sorted(I.m)[0]]; out = []
        for m, p in L[::max(1, len(L) // 5)]:
            x = load(p); seg = x.mean(1)[int(.15 * SR):int(1.0 * SR)]; sp = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), 1 << 17)); f = np.arange(len(sp)) * SR / (1 << 17); h = np.zeros(len(sp))
            best = max(((sum(np.log(1e-6 + sp[max(0, int((hz(q) * k * .985) / SR * (1 << 17))):int((hz(q) * k * 1.015) / SR * (1 << 17)) + 2].max() / sp.max()) for k in range(1, 6)), q) for q in range(20, 108)))[1]; out.append(f"{os.path.basename(p)[-22:-4]}:{m}->{best}")
        print(nm, sorted(I.m), out)
