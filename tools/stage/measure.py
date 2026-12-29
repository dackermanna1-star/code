"""Turn a sound stage recording into numbers and pictures.

    python3 measure.py OUTPUT_DIR [--sheet]

Prints level, stereo balance, tone and (for impulses) decay time per recorded segment. With --sheet
it also writes spectrograms of every segment to OUTPUT_DIR/sheet_N.png.
"""
import json
import os
import sys

import numpy as np
from scipy import signal

HEADER = 44


def read(path):
    with open(path, "rb") as fh:
        raw = fh.read()
    at = raw.index(b"data") + 8
    n = (len(raw) - at) // 4 * 4
    return at, np.frombuffer(raw[at:at + n], "<i2").reshape(-1, 2).astype(np.float64) / 32768


def db(power):
    return 10 * np.log10(max(power, 1e-12))


def band(x, sr, lo, hi):
    sos = signal.butter(4, [lo, min(hi, sr * 0.48)], "bandpass", fs=sr, output="sos")
    return signal.sosfilt(sos, x)


def decay_time(x, sr):
    """RT60 by Schroeder integration between -5 and -25 dB, median over the shots in the segment."""
    env = np.convolve(x ** 2, np.ones(sr // 200) / (sr // 200), "same")
    peaks, _ = signal.find_peaks(env, height=env.max() * 0.1, distance=int(sr * 1.8))
    times = []
    for p in peaks:
        tail = x[p:p + int(sr * 2.4)] ** 2
        floor = np.median(tail[-sr // 5:])
        curve = np.cumsum((tail - floor)[::-1])[::-1]
        curve = 10 * np.log10(np.maximum(curve / curve[0], 1e-9))
        a, b = np.argmax(curve < -5), np.argmax(curve < -25)
        if b > a:
            times.append(3 * (b - a) / sr)
    return float(np.median(times)) if times else float("nan")


def clarity(x, sr):
    """C80: energy in the first 80 ms against everything after it. Lower means more audible room."""
    env = np.convolve(x ** 2, np.ones(sr // 200) / (sr // 200), "same")
    peaks, _ = signal.find_peaks(env, height=env.max() * 0.1, distance=int(sr * 1.8))
    ratios = [np.sum(x[p:p + int(0.08 * sr)] ** 2) / max(np.sum(x[p + int(0.08 * sr):p + int(sr * 2.2)] ** 2), 1e-12) for p in peaks]
    return db(np.median(ratios)) if ratios else float("nan")


def main(folder, sheet):
    with open(os.path.join(folder, "stage.json")) as fh:
        segments = json.load(fh)
    offset, x = read(os.path.join(folder, "stage.wav"))
    sr = 44100
    print(f"{'segment':36} {'rms dB':>7} {'peak':>6} {'L-R dB':>7} {'<500':>6} {'0.5-2k':>6} {'2-6k':>6} {'>6k':>6}  {'RT60':>5} {'C80':>5}  ms/tick")
    clips = []
    for s in segments:
        a = max(0, (s["start"] - offset) // 4)
        b = (s["end"] - offset) // 4
        y = x[a:b]
        if len(y) < sr // 4:
            print(f"{s['name']:36} too short")
            continue
        clips.append((s["name"], y))
        mono = y.mean(axis=1)
        l, r = (db(np.mean(y[:, c] ** 2)) for c in (0, 1))
        bands = [db(np.mean(band(mono, sr, lo, hi) ** 2)) for lo, hi in ((40, 500), (500, 2000), (2000, 6000), (6000, 18000))]
        rt = f"{decay_time(mono, sr):5.2f} {clarity(mono, sr):5.1f}" if s["name"].startswith("impulse") else " " * 11
        print(f"{s['name']:36} {db(np.mean(y ** 2)):7.1f} {db(np.max(np.abs(y)) ** 2):6.1f} {l - r:7.1f} " + " ".join(f"{v:6.1f}" for v in bands) + f"  {rt}  {s['tickMillis']:.0f}")
    if sheet:
        draw(folder, clips, sr)


def draw(folder, clips, sr, rows=6):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    for page in range(0, len(clips), rows):
        part = clips[page:page + rows]
        fig, axes = plt.subplots(len(part), 1, figsize=(13, 2.2 * len(part)), squeeze=False)
        for ax, (name, y) in zip(axes[:, 0], part):
            f, t, s = signal.spectrogram(y.mean(axis=1), sr, nperseg=1024, noverlap=512)
            ax.pcolormesh(t, f / 1000, 10 * np.log10(s + 1e-14), vmin=-125, vmax=-55, cmap="magma", shading="auto")
            ax.set_ylim(0, 14)
            ax.set_title(name, fontsize=9, loc="left")
        fig.tight_layout()
        fig.savefig(os.path.join(folder, f"sheet_{page // rows}.png"), dpi=70)
        plt.close(fig)


if __name__ == "__main__":
    main(sys.argv[1], "--sheet" in sys.argv)
