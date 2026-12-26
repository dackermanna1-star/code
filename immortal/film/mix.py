"""Voice, music and sounds into one: the music sits about 14 dB under him while he speaks and comes up when he stops. -16 LUFS, peaks under -1 dB."""
from instruments import *; import pyloudnorm as pl; from cue import start, end, LEAD, N_P; from score import TOTAL
n = int(TOTAL * SR); m = pl.Meter(SR)
def get(p): x, sr = sf.read(p, dtype="float32", always_2d=True); x = x if sr == SR else librosa.resample(x.T, orig_sr=sr, target_sr=SR).T; x = np.column_stack([x[:, 0], x[:, -1]]) if x.shape[1] > 1 else np.repeat(x, 2, 1); return x
V = np.zeros((n, 2), np.float32); v = get(f"{WORK}/narrator-a2/narration.wav"); i = int(LEAD * SR); V[i:i + len(v)] = v[:n - i]
M = get(f"{WORK}/music.wav")[:n]; F = get(f"{WORK}/foley.wav")[:n]; M = np.pad(M, ((0, n - len(M)), (0, 0))); F = np.pad(F, ((0, n - len(F)), (0, 0)))
act = np.zeros(n, np.float32)                                 # where he speaks, passage by passage
for p in range(1, N_P + 1): a, b = int((start(p) - .30) * SR), int((end(p) + .25) * SR); act[a:b] = 1
k = np.exp(-np.arange(int(.9 * SR)) / SR / .28); k /= k.sum(); act = np.maximum(fftconvolve(act, k)[:n], 0); act = np.minimum(1, sosfiltfilt(butter(1, 1.6, fs=SR, output="sos"), act)).astype(np.float32)
say = np.concatenate([V[int(start(p) * SR):int(end(p) * SR)] for p in range(1, N_P + 1)]); lv = m.integrated_loudness(say)
gap = np.concatenate([M[int((end(p) + .5) * SR):int((start(p + 1) - .3) * SR)] for p in range(1, N_P) if start(p + 1) - end(p) > 2]); under = np.concatenate([M[int(start(p) * SR):int(end(p) * SR)] for p in range(1, N_P + 1)]); lu = m.integrated_loudness(under)
base = lv - 14 - lu; lift = 7.0                               # dB under him, and how much it rises without him
g = 10 ** ((base + lift * (1 - act)) / 20); fl = 10 ** ((lv - 15.5 - m.integrated_loudness(F)) / 20); fg = fl * 10 ** (3.0 * (1 - act) / 20)
mu = M * g[:, None]
def limit(x, top):
    e = np.abs(x).max(1); w = int(.004 * SR); from scipy.ndimage import maximum_filter1d, uniform_filter1d; e = maximum_filter1d(e, 2 * w + 1); r = np.minimum(1, top / np.maximum(e, 1e-9)); return x * uniform_filter1d(r, 2 * w + 1)[:, None].astype(np.float32)
rt = end(N_P) + 5.2; fg[int((rt - .3) * SR):int((rt + 4) * SR)] *= 10 ** (4 / 20)                    # the last sound of the film, small but not lost
air = np.random.default_rng(12).normal(0, 1, (n, 2)).astype(np.float32); air = sosfiltfilt(butter(1, [90, 900], "band", fs=SR, output="sos"), air, axis=0).astype(np.float32); air *= 10 ** ((lv - 46) / 20) / air.std()       # the quietest rooms still have air in them
mu = limit(mu, 10 ** (-5 / 20)); X = V + air + mu + F * fg[:, None]; X = X * 10 ** ((-16 - m.integrated_loudness(X)) / 20); X = limit(X, 10 ** (-1.6 / 20)); X = X * 10 ** ((-16 - m.integrated_loudness(X)) / 20); X = limit(X, 10 ** (-1.6 / 20)); X[-int(.4 * SR):] *= np.linspace(1, 0, int(.4 * SR))[:, None]
print(f"voice {lv:.1f} LUFS, music under him {lu + base:.1f}, mix {m.integrated_loudness(X):.2f} LUFS, peak {20 * np.log10(np.abs(X).max()):.2f} dB, {n / SR / 60:.2f} min"); sf.write(f"{WORK}/mix.wav", X, SR, subtype="PCM_24"); np.savez_compressed(f"{WORK}/mixparts.npz", act=act[::480])
