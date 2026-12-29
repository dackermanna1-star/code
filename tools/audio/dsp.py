"""Small, dependency-light DSP toolkit used by the asset recipes (numpy + scipy)."""
import os
import subprocess

import numpy as np
from scipy import signal
from scipy.ndimage import uniform_filter1d

SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.environ.get("TERRAPHONIC_RAW", os.path.join(HERE, "cache"))
OUT = os.path.normpath(os.path.join(HERE, "../../src/main/resources/assets/terraphonic/sounds"))


# ---- io -------------------------------------------------------------------------------------
_used = []          # sources read since the last save()
PROVENANCE = {}     # stem -> list of cache-relative source names, or ["synthesis"]


def write_provenance(name):
    """Persist what went into each rendered file; merged into CREDITS.md by build_sounds_json.py."""
    import json
    path = os.path.join(HERE, f"provenance_{name}.json")
    old = json.load(open(path)) if os.path.exists(path) else {}
    old.update(PROVENANCE)
    json.dump(dict(sorted(old.items())), open(path, "w"), indent=1)


def load(name, start=0.0, dur=None, mono=True, channel=None):
    """Decode any source in the cache (nps/… or ia/…) to float64 at 44.1 kHz.

    mono=True averages the channels; channel=0/1 picks one instead, which avoids comb filtering
    for spaced-pair recordings. Returns shape (n,) or (n, 2).

    ffmpeg spreads a mono file over two channels at -3 dB each, so mono sources arrive 3 dB low.
    The recipes were tuned with that and make up for it with MONO_TRIM; change both or neither.
    """
    path = name if os.path.isabs(name) else os.path.join(CACHE, name)
    if not os.path.isabs(name) and name not in _used:
        _used.append(name)
    cmd = ["ffmpeg", "-v", "error", "-ss", str(start)]
    if dur:
        cmd += ["-t", str(dur)]
    cmd += ["-i", path, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"]
    x = np.frombuffer(subprocess.run(cmd, stdout=subprocess.PIPE, check=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
    if channel is not None:
        return x[:, channel].copy()
    return x.mean(axis=1) if mono else x.copy()


def save(stem, x, quality=4, sources=None):
    """Write OGG Vorbis to the mod's asset folder; `stem` as produced by families.paths().

    Provenance defaults to every source loaded since the previous save; pass `sources` when one
    load feeds several files. An empty list means the sound is synthesised.
    """
    PROVENANCE[stem] = list(_used if sources is None else sources) or ["synthesis"]
    _used.clear()
    path = os.path.join(OUT, stem + ".ogg")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    ch = 1 if x.ndim == 1 else 2
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", str(ch), "-ar", str(SR), "-i", "-",
                    "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact",
                    "-c:a", "libvorbis", "-q:a", str(quality), path],
                   input=x.astype(np.float32).tobytes(), check=True)
    return path


# ---- measurement ----------------------------------------------------------------------------
def db(v):
    return 20 * np.log10(np.maximum(v, 1e-12))


def undb(v):
    return 10 ** (v / 20)


def env(x, win=0.02):
    """Short-term RMS envelope, same length as x (mono)."""
    m = x if x.ndim == 1 else np.sqrt((x ** 2).mean(axis=1))
    return np.sqrt(np.maximum(uniform_filter1d(m ** 2, max(1, int(win * SR))), 0))


def loudness(x):
    """Approximate programme loudness: 90th percentile of 400 ms RMS after a gentle K-like weighting.

    Clips shorter than 400 ms use their full energy spread over at least 100 ms.
    """
    m = x if x.ndim == 1 else np.sqrt((x ** 2).mean(axis=1)) * np.sign(x[:, 0] + 1e-15)
    if x.ndim == 2:
        m = x.mean(axis=1) if np.std(x.mean(axis=1)) > 0.3 * np.std(x) else x[:, 0]
    sos = signal.butter(2, 60, "highpass", fs=SR, output="sos")
    w = signal.sosfilt(sos, m)
    b, a = signal.butter(1, 1800, "highpass", fs=SR)
    w = w + 0.6 * signal.lfilter(b, a, w)
    n = min(int(0.4 * SR), max(len(w), int(0.1 * SR)))
    if len(w) <= n:
        return float(db(np.sqrt((w ** 2).sum() / n)))
    c = np.cumsum(np.concatenate([[0], w ** 2]))
    r = np.sqrt((c[n:] - c[:-n]) / n)[:: max(1, n // 8)]
    return float(db(np.percentile(r, 90)))


# ---- shaping --------------------------------------------------------------------------------
def hp(x, f, order=2):
    return signal.sosfiltfilt(signal.butter(order, f, "highpass", fs=SR, output="sos"), x, axis=0)


def lp(x, f, order=2):
    return signal.sosfiltfilt(signal.butter(order, f, "lowpass", fs=SR, output="sos"), x, axis=0)


def bp(x, lo, hi, order=2):
    return signal.sosfiltfilt(signal.butter(order, [lo, hi], "bandpass", fs=SR, output="sos"), x, axis=0)


def shelf(x, f, gain_db, kind="high"):
    """First-order-ish shelving EQ built from a complementary split."""
    low = lp(x, f, 1)
    g = undb(gain_db)
    return low + (x - low) * g if kind == "high" else low * g + (x - low)


def fade(x, a=0.005, b=0.02):
    x = x.copy()
    na, nb = min(int(a * SR), len(x) // 2), min(int(b * SR), len(x) // 2)
    shape = (lambda w: w) if x.ndim == 1 else (lambda w: w[:, None])
    if na:
        x[:na] *= shape(np.sin(np.linspace(0, np.pi / 2, na)) ** 2)
    if nb:
        x[-nb:] *= shape(np.cos(np.linspace(0, np.pi / 2, nb)) ** 2)
    return x


def resample(x, ratio):
    """Play back `ratio` times slower (>1 lowers pitch and lengthens)."""
    up, down = int(round(ratio * 1000)), 1000
    g = np.gcd(up, down)
    return signal.resample_poly(x, up // g, down // g, axis=0)


def denoise(x, amount_db=14, noise=None, floor_pct=15, smooth=3):
    """Spectral gate. The noise profile is `noise` (a clip) or, per bin, a low percentile of x."""
    if x.ndim == 2:
        return np.stack([denoise(x[:, c], amount_db, None if noise is None else noise[:, c], floor_pct, smooth) for c in range(2)], 1)
    n, h = 2048, 512
    if len(x) < n:
        return x
    f, t, Z = signal.stft(x, SR, nperseg=n, noverlap=n - h)
    mag = np.abs(Z)
    if noise is not None and len(noise) >= n:
        prof = np.sqrt((np.abs(signal.stft(noise, SR, nperseg=n, noverlap=n - h)[2]) ** 2).mean(axis=1))
    else:
        prof = np.percentile(mag, floor_pct, axis=1) * 1.6
    snr = mag / np.maximum(prof[:, None], 1e-12)
    gain = np.clip((snr ** 2 - 2.0) / np.maximum(snr ** 2, 1e-9) * 1.6, undb(-amount_db), 1)
    gain = uniform_filter1d(uniform_filter1d(gain, smooth, axis=0), smooth, axis=1)
    y = signal.istft(Z * gain, SR, nperseg=n, noverlap=n - h)[1]
    return np.pad(y, (0, max(0, len(x) - len(y))))[: len(x)]


def level(x, target, peak=-1.5):
    """Scale to the target loudness; if that would exceed the peak ceiling, soft-limit transients."""
    y = x * undb(target - loudness(x))
    ceil = undb(peak)
    p = np.abs(y).max()
    if p > ceil:
        e = np.abs(y) if y.ndim == 1 else np.abs(y).max(axis=1)
        w = int(0.003 * SR)
        from scipy.ndimage import maximum_filter1d
        g = np.minimum(1, ceil / np.maximum(uniform_filter1d(maximum_filter1d(e, 2 * w + 1), w), 1e-9))
        y = y * (g if y.ndim == 1 else g[:, None])
        y = np.clip(y, -ceil, ceil)
    return y


def flatten(x, amount=0.7, win=2.0):
    """Reduce slow level drift (gusts, handling) so a loop has no obvious repeating swell."""
    e = env(x, win)
    ref = np.median(e)
    g = (ref / np.maximum(e, ref * 0.1)) ** amount
    return x * (g if x.ndim == 1 else g[:, None])


def make_loop(x, xfade=1.5):
    """Equal-power crossfade of the tail onto the head; returns a seamless loop, xfade s shorter."""
    n = int(xfade * SR)
    assert len(x) > 3 * n, "clip too short for this crossfade"
    a, b = x[:n], x[-n:]
    t = np.linspace(0, np.pi / 2, n)
    fi, fo = np.sin(t), np.cos(t)
    if x.ndim == 2:
        fi, fo = fi[:, None], fo[:, None]
    return np.concatenate([a * fi + b * fo, x[n:-n]])


# ---- segmentation ---------------------------------------------------------------------------
def steadiest(x, dur, step=0.5, lo=80, hi=9000):
    """Start time of the most even stretch of length dur (no knocks, voices, planes)."""
    m = x if x.ndim == 1 else x.mean(axis=1)
    e = db(env(bp(m, lo, hi), 0.05))[:: int(0.05 * SR)]
    n = int(dur / 0.05)
    best, at = 1e9, 0.0
    for i in range(0, max(1, len(e) - n), int(step / 0.05)):
        w = e[i:i + n]
        score = np.percentile(w, 99) - np.percentile(w, 5) + 0.5 * np.abs(np.diff(w)).mean() * 10
        if score < best:
            best, at = score, i * 0.05
    return at, best


def onsets(x, thresh_db=12, min_gap=0.12, win=0.01, floor_win=0.6):
    """Times where the envelope rises thresh_db above its local floor."""
    e = db(env(x, win))
    hop = int(0.002 * SR)
    e = e[::hop]
    k = int(floor_win / 0.002)
    from scipy.ndimage import percentile_filter
    floor = percentile_filter(e, 20, size=k)
    hot = e > floor + thresh_db
    out, last = [], -1e9
    for i in np.flatnonzero(hot[1:] & ~hot[:-1]):
        t = i * 0.002
        if t - last >= min_gap:
            out.append(t)
            last = t
    return out


def events(x, thresh_db=12, min_dur=0.05, max_dur=4.0, join=0.12, pad=(0.01, 0.06), win=0.02):
    """(start, end, peak_db) of regions that stand clear of the noise floor, loudest first."""
    e = db(env(x, win))
    floor = np.percentile(e, 25)
    hop = int(0.005 * SR)
    hot = e[::hop] > floor + thresh_db
    idx = np.flatnonzero(np.diff(np.concatenate([[0], hot.astype(int), [0]])))
    seg = [[a * 0.005, b * 0.005] for a, b in zip(idx[::2], idx[1::2])]
    merged = []
    for s in seg:
        if merged and s[0] - merged[-1][1] < join:
            merged[-1][1] = s[1]
        else:
            merged.append(s)
    out = []
    for a, b in merged:
        if min_dur <= b - a <= max_dur:
            i, j = int(a * SR), int(b * SR)
            out.append((max(0, a - pad[0]), b + pad[1], float(e[i:j].max())))
    return sorted(out, key=lambda s: -s[2])


def cut(x, a, b):
    return x[max(0, int(a * SR)):int(b * SR)].copy()


# ---- synthesis helpers ----------------------------------------------------------------------
def noise(sec, seed, color=0.0):
    """Gaussian noise with a 1/f^color power spectrum (0 white, 1 pink, 2 brown), unit RMS."""
    n = int(sec * SR)
    rng = np.random.default_rng(seed)
    X = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / SR)
    f[0] = f[1]
    y = np.fft.irfft(X / f ** (color / 2), n)
    return y / y.std()


def spectrogram_png(path, clips, fmax=12000, width=5, height=1.7, cols=4):
    """Contact sheet of (title, samples) spectrograms, for eyeballing sources and results."""
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    rows = (len(clips) + cols - 1) // cols
    fig, ax = plt.subplots(rows, cols, figsize=(width * cols, height * rows), squeeze=False)
    for a in ax.flat:
        a.axis("off")
    for a, (title, x) in zip(ax.flat, clips):
        m = x if x.ndim == 1 else x.mean(axis=1)
        nfft = 1024 if len(m) > 4096 else 256
        f, t, S = signal.spectrogram(m, SR, nperseg=nfft, noverlap=nfft // 2)
        k = f <= fmax
        D = 10 * np.log10(S[k] + 1e-14)
        a.imshow(D, origin="lower", aspect="auto", extent=[0, len(m) / SR, 0, fmax / 1000], vmin=D.max() - 75, vmax=D.max(), cmap="magma")
        a.axis("on")
        a.set_title(title, fontsize=7, pad=2)
        a.tick_params(labelsize=5)
    fig.tight_layout(pad=0.4)
    fig.savefig(path, dpi=80)
    plt.close(fig)
