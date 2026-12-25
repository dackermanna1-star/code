"""Mixes narration, music and effects: music dips under the voice and opens up in the gaps. Writes build/mix.wav (48 kHz, 24 bit)."""
import os, sys, json, subprocess, numpy as np, soundfile as sf, pyloudnorm as pyln, numba as nb
from scipy import signal
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + "/src"); from film import HOME, BUILD as B; SR = 48000
NF = B + "/narration.flac"
if not os.path.exists(NF): subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", HOME + "/audio/narration.m4a", NF], check=True)     # a fresh checkout only has the compact copy
v = sf.read(NF, dtype="float32", always_2d=True)[0]; m = sf.read(B + "/music.wav", dtype="float32")[0]; x = sf.read(B + "/sfx.wav", dtype="float32")[0]; TL = json.load(open(HOME + "/audio/timeline.json"))
N = int(TL["_dur"] * SR); fit = lambda a: (a[:N] if len(a) >= N else np.vstack([a, np.zeros((N - len(a), 2), np.float32)])); v, m, x = map(fit, (v, m, x)); met = pyln.Meter(SR); db = lambda q: 10 ** (q / 20)
MUSIC, SFX = float(os.environ.get("MUSIC", "-19.5")), float(os.environ.get("SFX", "0"))
lm, lx = met.integrated_loudness(m.astype(float)), met.integrated_loudness(x.astype(float)); print(f"in: voice {met.integrated_loudness(v.astype(float)):.1f}  music {lm:.1f}  sfx {lx:.1f}")
m = m * db(MUSIC - lm); x = x * db(-31.0 + SFX - lx)
@nb.njit(cache=True)
def follow(t, up, dn):
    y = np.empty_like(t); s = 0.0
    for i in range(len(t)): s += (t[i] - s) * (up if t[i] > s else dn); y[i] = s
    return y
k = 48; e = np.sqrt(np.convolve((v ** 2).mean(1), np.ones(960) / 960, "same"))[::k]; on = np.clip((20 * np.log10(e + 1e-6) + 42) / 14, 0, 1); from scipy.ndimage import maximum_filter1d
on = maximum_filter1d(on, 500, origin=0); d = follow(on, 1 - np.exp(-1 / 140), 1 - np.exp(-1 / 900)); d = np.interp(np.arange(N), np.arange(len(d)) * k, d).astype(np.float32)[:, None]
b, a = signal.iirpeak(2100, .8, SR); pres = signal.lfilter(b, a, m, axis=0).astype(np.float32); m = (m - pres * .45 * d) * db(-6.5 * d); x = x * db(-3.5 * d)
# lines where the bed still crowds the voice get an extra dip
rms = lambda z: 20 * np.log10(np.sqrt((z ** 2).mean()) + 1e-9); bt = signal.butter(4, [300, 4000], "band", fs=SR, output="sos"); vb = signal.sosfilt(bt, v, axis=0); FLOOR = 11.0
def margins(bed):
    bb = signal.sosfilt(bt, bed, axis=0); return {i: rms(vb[int(l["start"] * SR):int(l["end"] * SR)]) - rms(bb[int(l["start"] * SR):int(l["end"] * SR)]) for i, l in TL.items() if i != "_dur"}
sn = margins(m + x); ex = np.zeros(N // k + 1, np.float32)
for i, q in sn.items():
    if q < FLOOR: ex[int(TL[i]["start"] * 1000) - 250:int(TL[i]["end"] * 1000) + 150] = min(12, FLOOR - q)
ex = follow(ex.astype(float), 1 - np.exp(-1 / 220), 1 - np.exp(-1 / 700)); ex = np.interp(np.arange(N), np.arange(len(ex)) * k, ex).astype(np.float32)[:, None]; m = m * db(-ex); x = x * db(-ex * .8)
y = v + m + x
a_, b_ = B + "/_pre.wav", B + "/mix.wav"; sf.write(a_, y, SR, subtype="FLOAT"); L = met.integrated_loudness(y.astype(float)); g = -12.7 - L; print(f"pre-master {L:.1f} LUFS, gain {g:.1f} dB")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", a_, "-af", f"volume={g:.2f}dB,acompressor=threshold=-14dB:ratio=1.5:attack=25:release=250:knee=8:makeup=1,aresample=192000,alimiter=limit=0.84:attack=4:release=80:level=0,aresample=48000", "-c:a", "pcm_s24le", b_], check=True); os.remove(a_)
o = sf.read(b_, dtype="float32")[0]; tp = max(abs(signal.resample_poly(o[i:i + SR * 60], 4, 1, axis=0)).max() for i in range(0, len(o), SR * 60)); print(f"master {met.integrated_loudness(o.astype(float)):.1f} LUFS  true peak {20*np.log10(tp):.2f} dBTP  length {len(o)/SR:.2f}s (timeline {TL['_dur']:.2f}s)")
sn = margins(m + x); print("voice over bed (300-4000 Hz), median", round(float(np.median(list(sn.values()))), 1), "dB; lowest", [(i, round(float(q), 1)) for i, q in sorted(sn.items(), key=lambda z: z[1])[:8]])
