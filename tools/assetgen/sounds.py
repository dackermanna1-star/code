"""Synthesises the ambient sounds: filtered noise for wind, struck resonances for metal, swept tones for animals.

Run on its own (`python3 tools/assetgen/sounds.py`); needs numpy and ffmpeg. Loops are built from noise whose spectrum is
shaped on a circular buffer, so they repeat without a seam.
"""
import json
import subprocess
from pathlib import Path

import numpy as np

RATE = 32000
ROOT = Path(__file__).resolve().parents[2] / "src/main/resources/assets/hearthwild"
OUT = ROOT / "sounds/ambient"


def noise(rng, seconds, shape):
    """Circular noise with amplitude spectrum shape(f in Hz)."""
    n = int(RATE * seconds)
    f = np.fft.rfftfreq(n, 1 / RATE)
    spec = shape(np.maximum(f, 1.0)) * np.exp(2j * np.pi * rng.random(len(f)))
    spec[0] = 0
    x = np.fft.irfft(spec, n)
    return x / np.sqrt(np.mean(x * x))


def band(f, lo, hi, order=2):
    return 1 / np.sqrt((1 + (lo / f) ** (2 * order)) * (1 + (f / hi) ** (2 * order)))


def swell(rng, seconds, rate, depth):
    """Slow circular gain curve between 1 - depth and 1."""
    x = noise(rng, seconds, lambda f: np.where(f < rate, 1.0, 0.0) + np.where(f < 1.01, 0.4, 0))
    x = (x - x.min()) / (x.max() - x.min())
    return 1 - depth + depth * x


def save(name, x, peak, loop=False):
    if not loop:
        fade = min(len(x) // 4, RATE // 100)
        x[:fade] *= np.linspace(0, 1, fade)
        x[-fade:] *= np.linspace(1, 0, fade)
    x = x / np.max(np.abs(x)) * peak
    OUT.mkdir(parents=True, exist_ok=True)
    pcm = (x * 32767).astype("<i2").tobytes()
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-c:a", "libvorbis", "-q:a", "3",
                    "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", str(OUT / f"{name}.ogg")], input=pcm, check=True)


def leaves(rng):
    n = 11
    body = noise(rng, n, lambda f: band(f, 500, 3200) * f ** -0.35) * swell(rng, n, 1.2, 0.65)
    # Single leaves touching: a sparse crackle, brighter than the rush behind it.
    grain = np.zeros(RATE * n)
    for at in rng.integers(0, len(grain), 2600):
        m = rng.integers(60, 340)
        g = rng.standard_normal(m) * np.exp(-np.arange(m) / (m * 0.22)) * rng.random() ** 2
        grain[np.arange(at, at + m) % len(grain)] += g
    f = np.fft.rfftfreq(len(grain), 1 / RATE)
    grain = np.fft.irfft(np.fft.rfft(grain) * band(np.maximum(f, 1), 1800, 7000), len(grain))
    return body + 1.6 * grain / np.sqrt(np.mean(grain ** 2)) * swell(rng, n, 1.5, 0.7) * 0.5


def wind(rng):
    n = 14
    x = noise(rng, n, lambda f: band(f, 70, 420) * f ** -0.6) * swell(rng, n, 0.7, 0.6)
    for c in (310, 470, 640):
        x += 0.22 * noise(rng, n, lambda f: np.exp(-((f - c) / (c * 0.035)) ** 2)) * swell(rng, n, 0.9, 1.0) ** 2
    return x


def hollow(rng):
    n = 13
    x = noise(rng, n, lambda f: band(f, 40, 160, 3) * f ** -0.5) * swell(rng, n, 0.5, 0.5)
    for c, a in ((58, 0.5), (87, 0.35), (131, 0.2)):
        x += a * noise(rng, n, lambda f: np.exp(-((f - c) / 1.4) ** 2)) * swell(rng, n, 0.4, 0.9)
    return x


def crickets(rng):
    n = 12
    t = np.arange(RATE * n) / RATE
    x = np.zeros_like(t)
    for _ in range(7):
        pitch = rng.uniform(3900, 4900)
        chirps = round(rng.uniform(1.6, 2.6) * n) / n
        pulses = 3 + rng.integers(0, 2)
        phase = (t * chirps + rng.random()) % 1
        k = phase / chirps * 34
        env = np.where(k < pulses, np.sin(np.pi * (k % 1)) ** 2, 0)
        x += np.sin(2 * np.pi * round(pitch * n) / n * t) * env * rng.uniform(0.25, 1) ** 2
    return x + 0.01 * noise(rng, n, lambda f: band(f, 2500, 6000))


def bird(rng, kind):
    parts = []
    def note(f0, f1, dur, wobble=0.0, rate=30, curve=1.0):
        s = np.arange(int(RATE * dur)) / (RATE * dur)
        f = f0 + (f1 - f0) * s ** curve + wobble * np.sin(2 * np.pi * rate * dur * s)
        p = 2 * np.pi * np.cumsum(f) / RATE
        parts.append((np.sin(p) + 0.12 * np.sin(2 * p)) * np.sin(np.pi * s) ** 0.6)
    def rest(d):
        parts.append(np.zeros(int(RATE * d)))
    if kind == 0:  # two clear whistles, falling
        for _ in range(2):
            note(4300, 4150, 0.22); rest(0.05); note(3350, 3250, 0.32); rest(0.28)
    elif kind == 1:  # quick rising chatter
        for i in range(7):
            note(3000 + 130 * i, 4700 + 90 * i, 0.055, curve=0.6); rest(0.045)
        note(5200, 3600, 0.16)
    elif kind == 2:  # long trill
        note(3700, 3500, 0.9, wobble=420, rate=24)
    elif kind == 3:  # phrase of a thrush
        for f0, f1, d in ((2300, 2900, 0.14), (3100, 2500, 0.12), (2500, 2500, 0.2), (3600, 4200, 0.08), (4200, 3300, 0.1)):
            note(f0, f1, d, wobble=60, rate=40); rest(rng.uniform(0.04, 0.11))
    else:  # soft coo
        for d in (0.3, 0.5, 0.32):
            note(520, 470, d, wobble=8, rate=18); rest(0.12)
    x = np.concatenate(parts)
    return echo(x, 0.11, 0.22)


def echo(x, delay, gain):
    d = int(RATE * delay)
    y = np.concatenate([x, np.zeros(d * 4)])
    for k in range(1, 4):
        y[d * k:d * k + len(x)] += x * gain ** k
    return y


def frog(rng, kind):
    out = []
    for _ in range(2 + kind):
        dur = 0.16 + 0.05 * kind
        s = np.arange(int(RATE * dur)) / RATE
        pulse = 0.5 + 0.5 * np.sign(np.sin(2 * np.pi * (46 + 9 * kind) * s))
        tone = np.sin(2 * np.pi * (430 + 120 * kind) * s * (1 + 0.6 * s)) + 0.5 * np.sin(2 * np.pi * (1240 + 210 * kind) * s)
        out += [tone * pulse * np.sin(np.pi * s / dur) ** 0.5, np.zeros(int(RATE * (0.14 + 0.05 * rng.random())))]
    return np.concatenate(out)


def creak(rng, kind):
    dur = (1.5, 2.3, 1.1)[kind]
    n = int(RATE * dur)
    t = np.arange(n) / RATE
    # Stick and slip: irregular clicks that excite a few inharmonic plate modes.
    x = np.zeros(n)
    at = 0.0
    while at < dur - 0.05:
        x[int(at * RATE)] += rng.uniform(0.4, 1) * np.sin(np.pi * at / dur)
        at += rng.uniform(0.008, 0.03) * (1.6 if kind == 1 else 1) * (1 + 0.8 * np.sin(5 * at + kind))
    base = (210, 118, 340)[kind]
    y = np.zeros(n)
    for m, a in ((1, 1), (1.72, 0.7), (2.41, 0.5), (3.89, 0.35), (5.13, 0.2)):
        k = np.exp(-t[:RATE // 3] * (9 + 5 * m)) * np.sin(2 * np.pi * base * m * t[:RATE // 3])
        y += a * np.fft.irfft(np.fft.rfft(x, 2 * n) * np.fft.rfft(k, 2 * n), 2 * n)[:n]
    return echo(y * np.sin(np.pi * t / dur) ** 0.5, 0.17, 0.35)


def drip(rng, kind):
    s = np.arange(int(RATE * 0.12)) / RATE
    f = (900, 1250, 700)[kind]
    x = np.sin(2 * np.pi * (f * s + f * 5 * s ** 2)) * np.exp(-s * 45)
    return echo(np.concatenate([x, np.zeros(RATE // 5)]), 0.13, 0.42)


def main():
    rng = np.random.default_rng(20411)
    index = {}
    def event(name, files, stream=False):
        index[f"ambient.{name}"] = {"subtitle": f"subtitles.hearthwild.{name}",
                                    "sounds": [{"name": f"hearthwild:ambient/{f}", "stream": True} if stream else f"hearthwild:ambient/{f}" for f in files]}
    for name, make, peak in (("leaves", leaves, 0.55), ("wind", wind, 0.6), ("hollow", hollow, 0.6), ("crickets", crickets, 0.4)):
        save(name, make(rng), peak, loop=True)
        event(name, [name], True)
    for name, make, n, peak in (("bird", bird, 5, 0.5), ("frog", frog, 3, 0.5), ("creak", creak, 3, 0.5), ("drip", drip, 3, 0.5)):
        for k in range(n):
            save(f"{name}{k}", make(rng, k), peak)
        event(name, [f"{name}{k}" for k in range(n)])
    (ROOT / "sounds.json").write_text(json.dumps(index, indent=1) + "\n")


if __name__ == "__main__":
    main()
