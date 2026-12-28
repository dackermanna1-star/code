"""Puts the narrator on top of music and atmosphere. DOC_WORK=... mix.py -> WORK/mix.wav and a table of levels.

The narrator is used exactly as his script delivers him: no effects, no change of speed or tone, one fixed level. Only the music moves.
"""
import importlib.util, json, math, os
import numpy as np, soundfile as sf
from scipy import signal
HERE = os.path.dirname(os.path.abspath(__file__)); sp = importlib.util.spec_from_file_location("mx", HERE + "/../../documentary/audio/mix.py"); X = importlib.util.module_from_spec(sp); sp.loader.exec_module(X)
WORK = os.environ["DOC_WORK"]; SR = 48000; TL = json.load(open(f"{WORK}/timeline.json")); db, todb = X.db, X.todb; TARGET, PEAK = -16.0, -1.5; UNDER = float(os.environ.get("UNDER", 15.0)); DUCK = 6.0; FLOOR = -34.5
v = sf.read(f"{WORK}/voice.wav", dtype="float32")[0].T; m = sf.read(f"{WORK}/music.wav", dtype="float32")[0].T; x = sf.read(f"{WORK}/sfx.wav", dtype="float32")[0].T; n = min(v.shape[1], m.shape[1], x.shape[1]); v, m, x = v[:, :n], m[:, :n], x[:, :n]; B = list(TL["beats"].items())
rms = lambda z, i, j: 10 * math.log10(max(float((z[:, i:j] ** 2).mean()), 1e-12)); g0 = 10 ** ((-20.0 - np.median([rms(v, int(b["start"] * SR), int(b["end"] * SR)) for _, b in B])) / 20); v = v * np.float32(g0)
a = np.clip((todb(X.follow(v.mean(0), .08, .9)) + 44) / 14, 0, 1); a = np.clip(signal.filtfilt(np.ones(180) / 180, 1, a), 0, 1); bed = m * np.float32(db(float(os.environ.get("MUSIC", 0)))) + x * np.float32(db(float(os.environ.get("FX", 0))))
# a slow hand on the fader: under each passage the bed sits UNDER dB below him, wherever the music happens to be
want = []; 
for k, b in B: i, j = int(b["start"] * SR), int(b["end"] * SR); want.append((b["start"], b["end"], np.clip(rms(v, i, j) - UNDER + DUCK - rms(bed, i, j), -9, 7)))
kt, kv = [0.0], [want[0][2]]
for s, e, g in want: kt += [s + .5, max(s + .6, e - .5)]; kv += [g, g]
ride = np.interp(np.arange(n // 48 + 1) * .001, kt, kv); ride = signal.filtfilt(np.ones(1500) / 1500, 1, ride); g = np.interp(np.arange(n), np.arange(len(ride)) * 48, ride).astype(np.float32); bed *= db(g).astype(np.float32); bed *= X.up(db(-DUCK * a), n)
# and in the pauses it never sinks to nothing, except when the talk stops and it is only the dark and you
st = 10 * np.log10(np.maximum(signal.fftconvolve((bed ** 2).mean(0)[: n // 48 * 48].reshape(-1, 48).mean(1), np.hanning(1400) / np.hanning(1400).sum(), "same"), 1e-12)); up_ = np.clip(FLOOR - st, 0, 9)
t_ = np.arange(len(up_)) * .001; hush = [(TL["beats"][a_]["end"] + 1.0, TL["beats"][b_]["start"]) for a_, b_ in (("p42", "p43"), ("p41", "p42"))]; [up_.__setitem__((t_ > h0) & (t_ < h1), 0) for h0, h1 in hush]; up_ = signal.filtfilt(np.ones(900) / 900, 1, up_); bed *= X.up(db(up_), n)
y = v + bed; g = TARGET - X.loudness(y); y *= np.float32(db(g)); y = X.limit(y, PEAK); f = int(.03 * SR); y[:, :f] *= np.linspace(0, 1, f, dtype=np.float32); y[:, -SR:] *= np.linspace(1, 0, SR, dtype=np.float32); sf.write(f"{WORK}/mix.wav", y.T, SR, subtype="PCM_24")
print(f"integrated {X.loudness(y):.1f} LUFS, true peak {float(todb(X.true_peak(y).max())):.2f} dBTP, {n / SR / 60:.2f} min"); rows = []
for q, (k, b) in enumerate(B): i, j = int(b["start"] * SR), int(b["end"] * SR); z = int((B[q + 1][1]["start"] if q + 1 < len(B) else TL["story_end"]) * SR); rows.append((k, rms(v, i, j) + g, rms(bed, i, j) + g, rms(bed, j, z) + g))
print("passage  voice   under   in the pause after"); print("\n".join("   ".join(f"{k:5s}{p:6.1f}{q:7.1f}{r:7.1f}" for k, p, q, r in rows[i:i + 4]) for i in range(0, len(rows), 4))); d = np.array([r[1] - r[2] for r in rows]); print(f"voice over bed: median {np.median(d):.1f} dB, min {d.min():.1f}, max {d.max():.1f}; bed in pauses vs under speech: median {np.median([r[3] - r[2] for r in rows]):+.1f} dB")
