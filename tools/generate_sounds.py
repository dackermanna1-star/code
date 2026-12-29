#!/usr/bin/env python3
"""Synthesises every sound of the mod from noise and damped oscillators. No recordings are used.

Usage: python3 tools/generate_sounds.py [output directory]
Needs numpy and an ffmpeg binary with libvorbis.

Loops are built from noise that is shaped in the frequency domain over the full length of the loop, and events are
added with wrap-around, so the end of a loop continues seamlessly into its beginning.
"""
import subprocess
import sys
from pathlib import Path

import numpy as np

RATE = 32000
LOOP_SECONDS = 10.0


def shaped_noise(rng, seconds, points):
    """Periodic noise whose magnitude spectrum is interpolated through (Hz, dB) points."""
    n = int(RATE * seconds)
    freqs = np.fft.rfftfreq(n, 1.0 / RATE)
    hz, db = zip(*points)
    log_f = np.log10(np.maximum(freqs, 1.0))
    gain = 10.0 ** (np.interp(log_f, np.log10(np.maximum(hz, 1.0)), db) / 20.0)
    gain[0] = 0.0
    spectrum = gain * np.exp(2j * np.pi * rng.random(len(freqs)))
    out = np.fft.irfft(spectrum, n)
    return out / np.sqrt(np.mean(out ** 2))


def slow_curve(rng, seconds, max_hz, low, high):
    """Periodic random modulation between low and high."""
    n = int(RATE * seconds)
    t = np.arange(n) / n
    curve = np.zeros(n)
    for k in range(1, max(2, int(max_hz * seconds)) + 1):
        curve += np.cos(2 * np.pi * (k * t + rng.random())) / np.sqrt(k)
    curve = (curve - curve.min()) / (curve.max() - curve.min())
    return low + (high - low) * curve


def scatter(rng, target, per_second, make_event, wrap=True):
    """Adds randomly timed events. Events crossing the end of a loop continue at its start."""
    n = len(target)
    for _ in range(rng.poisson(per_second * n / RATE)):
        event = make_event()
        start = rng.integers(n)
        if wrap:
            np.add.at(target, (start + np.arange(len(event))) % n, event)
        else:
            stop = min(n, start + len(event))
            target[start:stop] += event[: stop - start]
    return target


def tap(rng, low_hz, high_hz, decay_ms, level):
    """One drop on something soft: a very short band-limited noise burst."""
    n = int(RATE * decay_ms * 6 / 1000)
    t = np.arange(n) / RATE
    centre = np.exp(rng.uniform(np.log(low_hz), np.log(high_hz)))
    body = np.sin(2 * np.pi * centre * t + rng.random() * 6.28) + 0.8 * rng.standard_normal(n)
    kernel = np.hanning(max(3, int(RATE / centre / 2)))
    body = np.convolve(body, kernel / kernel.sum(), mode="same")
    return level * rng.lognormal(0.0, 0.7) * body * np.exp(-t * 1000 / decay_ms) * np.minimum(t * 4000, 1.0)


def ping(rng, low_hz, high_hz, decay_ms, level, partials=(1.0, 2.71, 5.15)):
    """One drop on something stiff such as glass or metal: a few inharmonic decaying modes."""
    n = int(RATE * decay_ms * 6 / 1000)
    t = np.arange(n) / RATE
    base = np.exp(rng.uniform(np.log(low_hz), np.log(high_hz)))
    out = np.zeros(n)
    for index, ratio in enumerate(partials):
        if base * ratio < RATE * 0.45:
            out += np.sin(2 * np.pi * base * ratio * t) * np.exp(-t * 1000 / decay_ms * (1 + index)) / (1 + index)
    return level * rng.lognormal(0.0, 0.8) * out * np.minimum(t * 5000, 1.0)


def bubble(rng, low_hz, high_hz, decay_ms, level):
    """One drop on water. The sound comes from the trapped air bubble, whose pitch rises as it nears the surface."""
    n = int(RATE * decay_ms * 7 / 1000)
    t = np.arange(n) / RATE
    f0 = np.exp(rng.uniform(np.log(low_hz), np.log(high_hz)))
    rise = rng.uniform(0.0, 9.0)
    phase = 2 * np.pi * f0 * (t + rise * t * t / 2)
    return level * rng.lognormal(0.0, 0.6) * np.sin(phase) * np.exp(-t * 1000 / decay_ms) * np.minimum(t * 3000, 1.0)


def stereo(make):
    """Two independent channels with a shared component, wide but still stable in the middle."""
    shared, left, right = make(0), make(1), make(2)
    return np.stack([0.5 * shared + 0.85 * left, 0.5 * shared + 0.85 * right])


def rain_ground(seed):
    def make(channel):
        rng = np.random.default_rng([seed, channel])
        bed = shaped_noise(rng, LOOP_SECONDS, [(60, -34), (250, -16), (900, -6), (2500, 0), (6000, -4), (12000, -14), (16000, -24)])
        bed *= slow_curve(rng, LOOP_SECONDS, 0.8, 0.85, 1.1)
        return scatter(rng, bed * 0.7, 420, lambda: tap(rng, 900, 4500, 2.2, 0.8))
    return stereo(make)


def rain_leaves(seed):
    def make(channel):
        rng = np.random.default_rng([seed, channel])
        bed = shaped_noise(rng, LOOP_SECONDS, [(100, -36), (500, -12), (1600, 0), (4000, -6), (9000, -18), (16000, -34)]) * 0.42
        bed *= slow_curve(rng, LOOP_SECONDS, 1.4, 0.75, 1.15)
        scatter(rng, bed, 260, lambda: tap(rng, 500, 2200, 4.5, 1.7))
        return scatter(rng, bed, 14, lambda: tap(rng, 260, 700, 9.0, 2.4))
    return stereo(make)


def rain_stone(seed):
    def make(channel):
        rng = np.random.default_rng([seed, channel])
        bed = shaped_noise(rng, LOOP_SECONDS, [(100, -40), (700, -16), (3000, -2), (6500, 0), (11000, -6), (16000, -16)]) * 0.6
        scatter(rng, bed, 520, lambda: tap(rng, 2200, 7500, 1.1, 1.8))
        return scatter(rng, bed, 40, lambda: bubble(rng, 1800, 5200, 3.5, 0.5))
    return stereo(make)


def rain_glass(seed):
    def make(channel):
        rng = np.random.default_rng([seed, channel])
        bed = shaped_noise(rng, LOOP_SECONDS, [(150, -36), (900, -14), (3500, 0), (8000, -6), (16000, -22)]) * 0.3
        scatter(rng, bed, 190, lambda: ping(rng, 1300, 3900, 5.0, 0.55))
        return scatter(rng, bed, 200, lambda: tap(rng, 1800, 6000, 1.4, 1.1))
    return stereo(make)


def rain_water(seed):
    def make(channel):
        rng = np.random.default_rng([seed, channel])
        bed = shaped_noise(rng, LOOP_SECONDS, [(100, -34), (600, -10), (2200, -2), (9000, -1), (14000, -10), (16000, -18)]) * 0.45
        scatter(rng, bed, 230, lambda: bubble(rng, 1500, 6800, 4.0, 0.55))
        return scatter(rng, bed, 18, lambda: bubble(rng, 520, 1500, 13.0, 0.8))
    return stereo(make)


def rain_roof(seed):
    def make(channel):
        rng = np.random.default_rng([seed, channel])
        bed = shaped_noise(rng, LOOP_SECONDS, [(50, -20), (160, -4), (420, 0), (900, -9), (2200, -24), (6000, -44), (16000, -60)]) * 0.62
        bed *= slow_curve(rng, LOOP_SECONDS, 0.7, 0.8, 1.1)
        return scatter(rng, bed, 170, lambda: tap(rng, 180, 620, 9.0, 1.7))
    return stereo(make)


def wind_soft(seed):
    def make(channel):
        rng = np.random.default_rng([seed, channel])
        low = shaped_noise(rng, LOOP_SECONDS, [(30, -14), (110, 0), (320, -5), (900, -17), (3000, -36), (16000, -64)])
        air = shaped_noise(rng, LOOP_SECONDS, [(200, -30), (900, -4), (1800, 0), (4000, -14), (16000, -50)])
        gust = slow_curve(rng, LOOP_SECONDS, 0.5, 0.35, 1.0)
        return low * gust + 0.22 * air * gust ** 2
    return stereo(make)


def wind_strong(seed):
    def make(channel):
        rng = np.random.default_rng([seed, channel])
        roar = shaped_noise(rng, LOOP_SECONDS, [(30, -8), (90, 0), (260, -3), (700, -12), (2500, -28), (16000, -60)])
        out = roar * slow_curve(rng, LOOP_SECONDS, 0.7, 0.5, 1.0)
        # Edges whistle at narrow bands whose loudness follows the gusts.
        for centre in (310, 430, 610, 860):
            band = shaped_noise(rng, LOOP_SECONDS, [(centre * 0.7, -60), (centre * 0.94, -8), (centre, 0), (centre * 1.06, -8), (centre * 1.4, -60)])
            out += 0.30 * band * slow_curve(rng, LOOP_SECONDS, 0.6, 0.0, 1.0) ** 2.5
        return out
    return stereo(make)


def wind_leaves(seed):
    def make(channel):
        rng = np.random.default_rng([seed, channel])
        hiss = shaped_noise(rng, LOOP_SECONDS, [(300, -40), (1400, -12), (3600, 0), (7000, -3), (12000, -12), (16000, -22)])
        gust = slow_curve(rng, LOOP_SECONDS, 0.6, 0.12, 1.0)
        flutter = slow_curve(rng, LOOP_SECONDS, 14.0, 0.55, 1.0)
        out = hiss * gust * flutter
        leaves = scatter(rng, np.zeros_like(out), 320, lambda: tap(rng, 1800, 6500, 5.0, 0.9))
        return out + leaves * gust ** 1.5
    return stereo(make)


def thunder(seed, seconds, crack, brightness_hz, attack):
    """A long, irregular rumble. Close strikes start with a tearing crack from the nearest parts of the channel."""
    rng = np.random.default_rng(seed)
    n = int(RATE * seconds)
    t = np.arange(n) / RATE
    out = np.zeros(n)
    # Sound from different parts of the channel arrives one after another as overlapping claps.
    for _ in range(int(rng.integers(9, 15))):
        start = rng.exponential(seconds * 0.18)
        if start > seconds * 0.8:
            continue
        cutoff = brightness_hz * np.exp(-start * 0.45) * rng.uniform(0.6, 1.3)
        clap = shaped_noise(rng, seconds, [(18, -10), (45, 0), (cutoff, -6), (cutoff * 3, -26), (cutoff * 9, -58), (16000, -90)])
        age = np.maximum(t - start, 0.0)
        envelope = (1 - np.exp(-age / attack)) * np.exp(-age / rng.uniform(0.35, 1.3)) * (t >= start)
        out += clap * envelope * rng.uniform(0.35, 1.0) * np.exp(-start * 0.28)
    if crack > 0:
        snap = np.zeros(n)
        for _ in range(26):
            at = int(RATE * min(rng.exponential(0.09), 0.5))
            length = int(RATE * rng.uniform(0.004, 0.03))
            burst = rng.standard_normal(length) * np.exp(-np.arange(length) / (length * 0.25))
            snap[at:at + length] += burst * rng.uniform(0.3, 1.0)
        out += crack * snap * 1.6
    fade = np.minimum((seconds - t) / (seconds * 0.35), 1.0)
    return (out * fade)[None, :]


def drip(seed):
    rng = np.random.default_rng(seed)
    n = int(RATE * 0.22)
    out = np.zeros(n)
    for delay, low, high, decay, level in ((0.0, 850, 1500, 15.0, 1.0), (rng.uniform(0.012, 0.045), 1700, 3000, 7.0, 0.4)):
        event = bubble(rng, low, high, decay, 1.0)
        event *= level / np.abs(event).max()
        start = int(delay * RATE)
        out[start:start + len(event)] += event[: n - start]
    return out[None, :]


def write(path, audio, rms=None, peak=0.89):
    """Loops are matched in loudness, one-shots in peak level. Peaks are rounded off instead of clipped."""
    if rms is not None:
        audio = audio * (rms / np.sqrt(np.mean(audio ** 2)))
        audio = np.where(np.abs(audio) > 0.6, np.sign(audio) * (0.6 + 0.35 * np.tanh((np.abs(audio) - 0.6) / 0.35)), audio)
    else:
        audio = np.tanh(audio / np.abs(audio).max() * 1.6)
        audio = audio / np.abs(audio).max() * peak
    path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", str(audio.shape[0]), "-i", "pipe:0",
                    "-c:a", "libvorbis", "-q:a", "3", "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", str(path)],
                   input=audio.T.astype("<f4").tobytes(), check=True)


def main():
    default = Path(__file__).resolve().parent.parent / "src/client/resources/assets/stratus/sounds"
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else default
    loops = {
        "rain/ground": (rain_ground, 0.13), "rain/leaves": (rain_leaves, 0.12), "rain/stone": (rain_stone, 0.12), "rain/glass": (rain_glass, 0.11),
        "rain/water": (rain_water, 0.12), "rain/roof": (rain_roof, 0.15), "wind/soft": (wind_soft, 0.16), "wind/strong": (wind_strong, 0.18),
        "wind/leaves": (wind_leaves, 0.12),
    }
    for index, (name, (make, rms)) in enumerate(loops.items()):
        write(out / f"{name}.ogg", make(100 + index), rms=rms)
    for index in range(2):
        write(out / f"thunder/near{index + 1}.ogg", thunder(200 + index, 7.0, 1.0, 420, 0.012))
        write(out / f"thunder/mid{index + 1}.ogg", thunder(210 + index, 8.0, 0.0, 210, 0.05), peak=0.85)
        write(out / f"thunder/far{index + 1}.ogg", thunder(220 + index, 9.0, 0.0, 95, 0.22), peak=0.8)
    for index in range(4):
        write(out / f"drip/drip{index + 1}.ogg", drip(300 + index), peak=0.7)


if __name__ == "__main__":
    main()
