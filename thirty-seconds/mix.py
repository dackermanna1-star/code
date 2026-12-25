"""Voice, score and foley -> build/mix.wav. The score leans back whenever the voice speaks.
While the film watches itself (p8), the soundtrack from thirty seconds later is let in, faintly."""
import glob, json, math, sys
import numpy as np, soundfile as sf, pyloudnorm as pyln
from scipy import signal
from synth import SR, bandpass, highpass, lowpass, reverb, ir
TL = json.load(open("build/timeline.json")); BT = TL["beats"]; END = TL["duration"]; n = int(round(END * SR)); M = pyln.Meter(SR)
db = lambda x: 10 ** (x / 20)
def bell_eq(*a): return _bell(*a).astype('float32')
LIFT = 2.5                     # how far forward the score sits, over cuegain.json
def st(x): return np.repeat(x[:, None], 2, 1) if x.ndim == 1 else x
def follow(x, a, r):           # envelope follower, control rate 200 Hz
    k = SR // 200; e = np.abs(x[:len(x) // k * k]).reshape(-1, k).max(1); y = np.zeros(len(e)); v = 0.0; ca, cr = math.exp(-1 / (200 * a)), math.exp(-1 / (200 * r))
    for i, q in enumerate(e): c = ca if q > v else cr; v = c * v + (1 - c) * q; y[i] = v
    return np.interp(np.arange(len(x)), np.arange(len(y)) * k + k / 2, y)
def comp(x, thr, ratio, a=.008, r=.16): e = 20 * np.log10(follow(x.mean(1) if x.ndim > 1 else x, a, r) + 1e-6); g = np.where(e > thr, -(e - thr) * (1 - 1 / ratio), 0); return x * (db(g)[:, None] if x.ndim > 1 else db(g))
def _bell(x, f, g, q):       # one peaking band
    A = db(g / 2); w = 2 * math.pi * f / SR; al = math.sin(w) / (2 * q); b = [1 + al * A, -2 * math.cos(w), 1 - al * A]; a = [1 + al / A, -2 * math.cos(w), 1 - al / A]; return signal.lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=0)

def truepeak(x, B=1 << 20, o=256):   # inter-sample peaks, a block at a time to keep the whole film out of memory at 4x
    out = np.zeros(len(x), "float32")
    for i in range(0, len(x), B):
        a, b = max(0, i - o), min(len(x), i + B + o); y = np.abs(signal.resample_poly(x[a:b], 4, 1, axis=0)).max(1).reshape(-1, 4).max(1); out[i:i + B] = y[i - a:i - a + min(B, len(x) - i)]
    return out

def voice():
    v = np.zeros(n)
    for i, b in BT.items():
        x, sr = sf.read(f"build/voice/{i}.wav"); assert sr == SR and x.ndim == 1; s = int(round(b["start"] * SR)); e = min(n, s + len(x)); v[s:e] += x[:e - s]
    v = highpass(v[:, None], 65)[:, 0]; v = bell_eq(v, 240, -1.5, .9); v = bell_eq(v, 3200, 1.0, .8); v = comp(v, -24, 1.9); v *= db(-17.0 - M.integrated_loudness(v)); s = st(v); rm = reverb(highpass(s.astype("float32"), 200), ir(.55, 3800, 21, .009)); return (s + rm * .055).astype('float32'), v

def main():
    vs, v = voice(); act = follow(v, .05, .30); talk = np.clip(act / db(-30), 0, 1); k = SR // 200; tk = talk[::k]; b, a = signal.butter(1, 1.5, fs=200); tk = signal.filtfilt(b, a, tk); talk = np.clip(np.interp(np.arange(n), np.arange(len(tk)) * k, tk), 0, 1)
    mus = np.zeros((n, 2), "float32")
    G = json.load(open("cuegain.json"))
    for p in sorted(glob.glob("build/cues/*.wav")):
        x, _ = sf.read(p, dtype="float32"); nm = p.split("/")[-1][:-4]; t0 = int(json.load(open(p[:-4] + ".json"))["t0"] * SR); lv = M.integrated_loudness(x); x = x * db(G.get(nm, -25.0) + LIFT - lv)
        if t0 < 0: x, t0 = x[-t0:], 0
        e = min(n, t0 + len(x)); mus[t0:e] += x[:e - t0]
    talk = talk.astype('float32'); dip = bell_eq(mus, 2300, -4.5, .6); dip -= mus; dip *= talk[:, None]; mus += dip; del dip; mus *= db(-5.5 * talk)[:, None].astype('float32')
    fol, _ = sf.read("build/foley.wav", dtype="float32"); fol = fol[:n]; fol *= db(-2.5 * talk)[:, None]
    out = (vs + mus + fol).astype('float32')
    # thirty seconds from now
    a0, a1 = BT["p8"]["start"] - .4, BT["t1"]["start"] - 1.1; i0, i1 = int(a0 * SR), int((a1 + 1.2) * SR); h = int(30 * SR); q = slice(i0 + h, i1 + h); z = (vs[q] + mus[q] * 1.2 + fol[q]).astype("float32"); z = bandpass(z, 380, 2300); z = z * .55 + reverb(z, ir(2.6, 2200, 33)) * .42; u = np.arange(len(z)) / SR; g = np.clip(u / 2.2, 0, 1) ** 1.5 * np.clip((len(z) / SR - u) / 1.3, 0, 1); g *= db(-7 - 7.5 * talk[i0:i1]); out[i0:i1] += z * g[:, None]
    out *= np.float32(db(-15.0 - M.integrated_loudness(out))); lim = db(-1.6); pkv = truepeak(out); need = np.minimum(1, lim / np.maximum(pkv, 1e-9)); w = int(.004 * SR); from scipy.ndimage import minimum_filter1d, uniform_filter1d; g = uniform_filter1d(minimum_filter1d(need, 2 * w + 1), w); out *= g[:, None].astype('float32'); out[-int(.02 * SR):] *= np.linspace(1, 0, int(.02 * SR), dtype='float32')[:, None]
    sf.write("build/mix.wav", out.astype("float32"), SR, subtype="PCM_24"); sf.write("build/stem_voice.wav", vs, SR); sf.write("build/stem_music.wav", mus, SR); sf.write("build/stem_foley.wav", fol, SR)
    print("LUFS", round(M.integrated_loudness(out), 2), "peak dB", round(20 * math.log10(np.abs(out).max()), 2), "| voice", round(M.integrated_loudness(vs), 1), "music", round(M.integrated_loudness(mus), 1), "foley", round(M.integrated_loudness(fol), 1), "| max gain reduction dB", round(-20 * math.log10(g.min()), 1))
if __name__ == "__main__": main()
