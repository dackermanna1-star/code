"""Voice treatment and final mix. DOC_WORK=... python mix.py  -> WORK/mix.wav, plus a table of levels per beat."""
import json, math, os, sys
import numpy as np, soundfile as sf
from scipy import signal
from scipy.ndimage import maximum_filter1d, uniform_filter1d
WORK = os.environ.get("DOC_WORK", "work"); SR = 48000; TL = json.load(open(f"{WORK}/timeline.json"))
TARGET, PEAK = -16.0, -1.5              # LUFS integrated, dBTP
DUCK, DUCKFX = 5.0, 3.0                 # dB the beds give way under speech
db = lambda x: 10 ** (np.asarray(x) / 20); todb = lambda x: 20 * np.log10(np.maximum(x, 1e-9))

def biquad(x, kind, f, g=0.0, q=.8):
    A = 10 ** (g / 40); w = 2 * math.pi * f / SR; c, s = math.cos(w), math.sin(w); al = s / (2 * q)
    if kind == "bell": b, a = [1 + al * A, -2 * c, 1 - al * A], [1 + al / A, -2 * c, 1 - al / A]
    elif kind == "low": r = 2 * math.sqrt(A) * al; b, a = [A * ((A + 1) - (A - 1) * c + r), 2 * A * ((A - 1) - (A + 1) * c), A * ((A + 1) - (A - 1) * c - r)], [(A + 1) + (A - 1) * c + r, -2 * ((A - 1) + (A + 1) * c), (A + 1) + (A - 1) * c - r]
    else: r = 2 * math.sqrt(A) * al; b, a = [A * ((A + 1) + (A - 1) * c + r), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - r)], [(A + 1) - (A - 1) * c + r, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - r]
    return signal.lfilter(np.array(b) / a[0], np.array(a) / a[0], x).astype(np.float32)

def follow(x, att, rel, hop=48):
    """Peak-ish envelope at 1 kHz with separate attack and release, interpolated back to audio rate."""
    n = len(x) // hop; e = np.sqrt((x[:n * hop].reshape(n, hop) ** 2).mean(1)); a, r = math.exp(-hop / SR / att), math.exp(-hop / SR / rel); o = np.empty(n); y = 0.0
    for i, v in enumerate(e): k = a if v > y else r; y = k * y + (1 - k) * v; o[i] = y
    return o
def up(c, n, hop=48): return np.interp(np.arange(n), np.arange(len(c)) * hop + hop / 2, c).astype(np.float32)

def voice():
    v, sr = sf.read(f"{WORK}/voice.wav", dtype="float32"); assert sr == SR; lv = []
    for k, b in TL["beats"].items():            # even out separate takes, but only most of the way
        i, j = int(b["start"] * SR), int(b["end"] * SR); x = v[i:j]; r = np.sqrt(uniform_filter1d(x ** 2, 4800)); lv.append((k, i, j, todb(np.sqrt((x[r > r.max() * .15] ** 2).mean())) if r.max() > 1e-4 else -99.))
    lv = [l for l in lv if l[3] > -90]; med = np.median([l[3] for l in lv]); [v.__setitem__(slice(i, j), v[i:j] * db(np.clip((med - l) * .8, -5, 5))) for k, i, j, l in lv]; v *= db(-23 - med)
    v = signal.sosfilt(signal.butter(3, 72, "highpass", fs=SR, output="sos"), v).astype(np.float32); v = biquad(v, "low", 170, 1.6, .7); v = biquad(v, "bell", 330, -2.0, 1.0); v = biquad(v, "bell", 3100, 1.4, .8); v = biquad(v, "high", 9500, -1.5, .7)
    s = signal.sosfilt(signal.butter(2, (5200, 9500), "bandpass", fs=SR, output="sos"), v).astype(np.float32); es, ev = follow(s, .001, .05), follow(v, .005, .10); g = np.clip(todb(es) - todb(ev) + 9, 0, 6) * (ev > db(-50)); v = v - s * up(1 - db(-g), len(v))       # sibilance only
    c = follow(v, .012, .20); over = np.maximum(todb(c) + 25, 0); v = v * up(db(-over * (1 - 1 / 2.2)), len(v)) * db(3.0)
    r = np.random.default_rng(3); n = int(.30 * SR); t = np.arange(n) / SR; ir = signal.sosfilt(signal.butter(1, (250, 4200), "bandpass", fs=SR, output="sos"), r.normal(0, 1, (2, n)) * np.exp(-t / .055) * (t > .006), axis=1); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True))
    return v, np.stack([v + signal.oaconvolve(v, ir[k])[:len(v)] * db(-23) for k in (0, 1)]).astype(np.float32)            # a small, dry room

def loudness(x):
    """Integrated loudness, ITU-R BS.1770, in blocks so a twenty-minute film fits in memory."""
    S1 = ([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585]); S2 = ([1, -2, 1], [1, -1.99004745483398, .99007225036621]); h = SR // 10; n = x.shape[1] // h; p = np.zeros(n)
    for c in x:
        z1, z2 = np.zeros(2), np.zeros(2)
        for i in range(0, n, 600): y, z1 = signal.lfilter(*S1, c[i * h:min(n, i + 600) * h], zi=z1); y, z2 = signal.lfilter(*S2, y, zi=z2); p[i:i + len(y) // h] += (y.reshape(-1, h) ** 2).mean(1)
    b = np.convolve(p, np.ones(4) / 4, "valid"); L = -.691 + 10 * np.log10(np.maximum(b, 1e-12)); g = b[L > -70]; g = g[-.691 + 10 * np.log10(g) > -.691 + 10 * np.log10(g.mean()) - 10]; return float(-.691 + 10 * np.log10(g.mean()))

def true_peak(x, up_=4):
    """Per-sample oversampled peak envelope (max of both channels)."""
    n = x.shape[1]; o = np.zeros(n, np.float32); B_, pad = SR * 10, 256
    for i in range(0, n, B_):
        a, z = max(0, i - pad), min(n, i + B_ + pad); y = np.abs(signal.resample_poly(x[:, a:z], up_, 1, axis=1)).max(0)[:(z - a) * up_].reshape(-1, up_).max(1); j = min(n, i + B_); o[i:j] = y[i - a:j - a]
    return o

def limit(x, peak):
    g = np.minimum(1, db(peak - .4) / np.maximum(true_peak(x), 1e-9)).astype(np.float32); g = -maximum_filter1d(-g, 481); g = uniform_filter1d(g, 241); x *= g; return x

if __name__ == "__main__":
    dry, v = voice(); m = sf.read(f"{WORK}/music.wav", dtype="float32")[0].T; x = sf.read(f"{WORK}/sfx.wav", dtype="float32")[0].T; n = min(v.shape[1], m.shape[1], x.shape[1]); v, m, x, dry = v[:, :n], m[:, :n], x[:, :n], dry[:n]
    a = np.clip((todb(follow(dry, .06, .7)) + 46) / 14, 0, 1); a = signal.filtfilt(np.ones(120) / 120, 1, a); m = m * up(db(-DUCK * a), n); x = x * up(db(-DUCKFX * a), n); m *= np.float32(db(float(os.environ.get("MUSIC", -7)))); m += x * np.float32(db(float(os.environ.get("FX", -2)))); bed = m; del x
    y = v + bed; g = TARGET - loudness(y); y *= np.float32(db(g)); y = limit(y, PEAK); f = int(.02 * SR); y[:, :f] *= np.linspace(0, 1, f, dtype=np.float32); sf.write(f"{WORK}/mix.wav", y.T, SR, subtype="PCM_24")
    print(f"gain {g:+.1f} dB  integrated {loudness(y):.1f} LUFS  true peak {float(todb(true_peak(y).max())):.2f} dBTP  length {n/SR/60:.2f} min"); del y
    L = lambda z, i, j: 10 * math.log10(max(float((z[:, i:j] ** 2).mean()), 1e-12)) if j > i else -99.; rows = []; ks = list(TL["beats"].items())
    for q, (k, b) in enumerate(ks): i, j = int(b["start"] * SR), int(b["end"] * SR); z = int((ks[q + 1][1]["start"] if q + 1 < len(ks) else TL["story_end"]) * SR); rows.append((k, L(v, i, j) + g, L(bed, i, j) + g, L(bed, j, z) + g))
    print("beat   voice  bed-under  bed-in-pause  (dB rms)"); print("\n".join("   ".join(f"{k:9s}{a_:6.1f}{b_:7.1f}{c_:7.1f}" for k, a_, b_, c_ in rows[i:i + 4]) for i in range(0, len(rows), 4))); d = np.array([(r[1] - r[2]) for r in rows]); print(f"voice over bed: median {np.median(d):.1f} dB, min {d.min():.1f} ({rows[int(d.argmin())][0]}), max {d.max():.1f} ({rows[int(d.argmax())][0]})")
