#!/usr/bin/env python3
"""Synthesises every recording of the mod and encodes it as mono Ogg Vorbis (mono is required for positional audio).

Explosions are built the way they reach a listener: an N-wave (pressure jump, linear decay, suction), turbulent noise
whose spectrum darkens with time and distance, and a train of late arrivals from terrain and air layers that makes
the far field roll. Needs numpy, scipy and ffmpeg.
"""
import json
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 44100
ASSETS = Path(__file__).parent.parent / "src/client/resources/assets/criticality"


def t_axis(sec):
    return np.arange(int(sec * SR)) / SR


def noise(rng, sec, color=0.0):
    """Gaussian noise with a 1/f^color power spectrum."""
    n = int(sec * SR)
    spec = np.fft.rfft(rng.normal(size=n))
    f = np.fft.rfftfreq(n, 1 / SR)
    spec *= np.maximum(f, 12.0) ** (-color / 2)
    out = np.fft.irfft(spec, n)
    return out / out.std()


def shaped(x, cutoff, slope=12.0, low=18.0):
    """Time varying low pass: `cutoff` maps seconds to Hz, `slope` is in dB per octave."""
    f, t, z = signal.stft(x, SR, nperseg=2048, noverlap=1536)
    fc = np.maximum(np.array([cutoff(v) for v in t]), 20.0)[None, :]
    order = slope / 6.02
    gain = 1.0 / np.sqrt(1.0 + (f[:, None] / fc) ** (2 * order))
    gain *= 1.0 / np.sqrt(1.0 + (low / np.maximum(f[:, None], 1.0)) ** 6)
    return signal.istft(z * gain, SR, nperseg=2048, noverlap=1536)[1][: len(x)]


def band(x, lo, hi, order=2):
    return signal.sosfilt(signal.butter(order, [lo, hi], "bandpass", fs=SR, output="sos"), x)


def low(x, hz, order=4):
    return signal.sosfilt(signal.butter(order, hz, "lowpass", fs=SR, output="sos"), x)


def high(x, hz, order=2):
    return signal.sosfilt(signal.butter(order, hz, "highpass", fs=SR, output="sos"), x)


def unit(x):
    return x / (np.abs(x).max() + 1e-12)


def n_wave(sec, positive, tail=3.0):
    """Friedlander waveform: instantaneous overpressure, then a longer and weaker suction phase."""
    t = t_axis(sec)
    w = (1 - t / positive) * np.exp(-t / positive * 0.9)
    return w * np.exp(-np.maximum(t - positive * tail, 0) / positive)


def wander(rng, sec, rate, depth):
    """Slow random loudness modulation, in linear gain around 1."""
    k = max(int(sec * rate) + 4, 4)
    pts = rng.normal(size=k)
    x = np.linspace(0, k - 1, int(sec * SR))
    from scipy.interpolate import CubicSpline
    return np.exp(CubicSpline(np.arange(k), pts)(x) * depth)


def rolls(rng, sec, count, start, spread, width):
    """Late arrivals: a sum of overlapping swells, denser and stronger early on."""
    t = t_axis(sec)
    env = np.zeros_like(t)
    for _ in range(count):
        at = start + rng.exponential(spread)
        a = np.exp(-(at - start) / (spread * 1.6)) * rng.uniform(0.35, 1.0)
        rise = width * rng.uniform(0.25, 0.7)
        fall = width * rng.uniform(1.0, 3.0)
        d = t - at
        env += a * np.where(d < 0, np.exp(-(d / rise) ** 2), np.exp(-d / fall))
    return env / env.max()


def reverb(rng, x, sec, darkness, mix):
    """Open terrain: sparse early slaps followed by a dark diffuse tail."""
    n = int(sec * SR)
    ir = rng.normal(size=n) * np.exp(-np.arange(n) / SR * 6.9 / sec)
    ir = shaped(ir, lambda v: darkness * np.exp(-v / sec * 2.2) + 90)
    for _ in range(7):
        k = int(rng.uniform(0.06, 0.6) * SR)
        ir[k:k + 60] += rng.uniform(-1, 1) * np.hanning(120)[60:] * np.abs(ir).max() * 3
    wet = signal.fftconvolve(x, ir)[: len(x)]
    return x + wet * (np.abs(x).max() / (np.abs(wet).max() + 1e-9)) * mix


def saturate(x, drive):
    """Air and ears both compress; this gives density without digital clipping."""
    return np.tanh(unit(x) * drive) / np.tanh(drive)


def translate(x, bass_gain=0.55, body_gain=1.9):
    """Makes heavy recordings work on laptop speakers, which play almost nothing below 120 Hz: tames the lowest octaves
    and adds their harmonics, from which the ear reconstructs the missing fundamental."""
    bass = signal.sosfiltfilt(signal.butter(2, 85, "lowpass", fs=SR, output="sos"), x)
    harmonics = band(np.tanh(unit(bass) * 3.5 + 0.5), 110, 520)
    harmonics *= bass.std() / (harmonics.std() + 1e-9)
    return bass * bass_gain + (x - bass) * body_gain + harmonics * 0.55


def fades(x, fade_in=0.0, fade_out=0.05):
    a, b = int(fade_in * SR), int(fade_out * SR)
    x = x.copy()
    if a:
        x[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    if b:
        x[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    return x


# ---------------------------------------------------------------- blast

def blast_tactical(rng):
    sec = 5.5; t = t_axis(sec)
    crack = n_wave(sec, 0.012) * 1.0 + high(noise(rng, sec), 1500) * np.exp(-t / 0.018) * 0.30
    thump = np.sin(2 * np.pi * (34 * t + 30 * 0.10 * (1 - np.exp(-t / 0.10)))) * np.exp(-t / 0.42) * 0.9
    body = shaped(noise(rng, sec, 0.8), lambda v: 5200 * np.exp(-v / 0.22) + 380 * np.exp(-v / 1.6) + 70)
    body = unit(body * (np.exp(-t / 0.34) + 0.22 * np.exp(-t / 1.5)) * wander(rng, sec, 7, 0.22))
    tail = unit(shaped(noise(rng, sec, 1.4), lambda v: 420 * np.exp(-v / 2.0) + 70) * rolls(rng, sec, 9, 0.5, 0.9, 0.16)) * 0.34
    return saturate(reverb(rng, crack + thump + body * 1.1 + tail, 2.6, 1500, 0.20), 1.9)


def blast_near(rng):
    sec = 10.0; t = t_axis(sec)
    crack = n_wave(sec, 0.045) * 1.1 + high(noise(rng, sec), 900) * np.exp(-t / 0.05) * 0.38
    sweep = np.sin(2 * np.pi * (24 * t + 46 * 0.16 * (1 - np.exp(-t / 0.16)))) * np.exp(-t / 1.1) * 1.0
    body = shaped(noise(rng, sec, 0.9), lambda v: 7200 * np.exp(-v / 0.30) + 900 * np.exp(-v / 2.2) + 80)
    body = unit(body * (np.exp(-t / 0.75) + 0.34 * np.exp(-t / 3.0)) * wander(rng, sec, 9, 0.26))
    grit = unit(band(noise(rng, sec), 300, 2600) * np.maximum(wander(rng, sec, 40, 0.7) - 0.9, 0) * np.exp(-t / 1.3)) * 0.30
    tail = unit(shaped(noise(rng, sec, 1.6), lambda v: 520 * np.exp(-v / 3.2) + 60) * rolls(rng, sec, 16, 0.9, 1.9, 0.30)) * 0.55
    return saturate(reverb(rng, crack + sweep + body * 1.25 + grit + tail, 4.2, 1300, 0.24), 2.3)


def blast_mid(rng):
    sec = 12.0; t = t_axis(sec)
    front = n_wave(sec, 0.10) * 0.9
    sweep = np.sin(2 * np.pi * (21 * t + 26 * 0.22 * (1 - np.exp(-t / 0.22)))) * np.exp(-t / 1.6)
    body = shaped(noise(rng, sec, 1.1), lambda v: 1900 * np.exp(-v / 0.40) + 420 * np.exp(-v / 3.0) + 62)
    body = unit(body * (np.exp(-t / 1.1) + 0.42 * np.exp(-t / 3.8)) * wander(rng, sec, 6, 0.30))
    tail = unit(shaped(noise(rng, sec, 1.8), lambda v: 330 * np.exp(-v / 4.0) + 55) * rolls(rng, sec, 20, 1.0, 2.6, 0.42)) * 0.75
    return saturate(reverb(rng, front + sweep * 0.9 + body * 1.2 + tail, 5.5, 700, 0.30), 2.0)


def blast_far(rng):
    sec = 15.0; t = t_axis(sec)
    onset = 1 - np.exp(-t / 0.16)
    body = shaped(noise(rng, sec, 1.6), lambda v: 420 * np.exp(-v / 1.6) + 150 * np.exp(-v / 6) + 45)
    body = unit(body * onset * (np.exp(-t / 1.8) + 0.45 * np.exp(-t / 5)) * wander(rng, sec, 4, 0.36))
    tail = unit(shaped(noise(rng, sec, 2.0), lambda v: 210 * np.exp(-v / 6) + 48) * rolls(rng, sec, 24, 0.7, 3.6, 0.55))
    sub = np.sin(2 * np.pi * (19 * t + 9 * 0.5 * (1 - np.exp(-t / 0.5)))) * onset * np.exp(-t / 2.4) * 0.5
    return saturate(body + tail * 0.95 + sub, 1.6)


def blast_megaton(rng):
    sec = 19.0; t = t_axis(sec)
    front = n_wave(sec, 0.30) * 1.0 + low(noise(rng, sec), 1200) * np.exp(-t / 0.10) * 0.45
    # Three overlapping pressure pulses: fireball, reflected wave, second pulse.
    pulses = sum(np.where(t > d, np.sin(2 * np.pi * (f * (t - d) + 16 * 0.4 * (1 - np.exp(-(np.maximum(t - d, 0)) / 0.4)))) * np.exp(-np.maximum(t - d, 0) / k), 0) * a
                 for d, f, k, a in ((0.0, 19, 2.2, 1.0), (0.62, 23, 1.6, 0.6), (1.5, 17, 3.2, 0.7)))
    body = shaped(noise(rng, sec, 1.1), lambda v: 4200 * np.exp(-v / 0.55) + 620 * np.exp(-v / 4.5) + 58)
    body = unit(body * (np.exp(-t / 1.9) + 0.55 * np.exp(-t / 6.5)) * wander(rng, sec, 6, 0.34))
    tail = unit(shaped(noise(rng, sec, 1.9), lambda v: 360 * np.exp(-v / 6) + 48) * rolls(rng, sec, 30, 1.2, 4.2, 0.60)) * 0.9
    return saturate(reverb(rng, front + pulses * 0.8 + body * 1.3 + tail, 7.5, 800, 0.32), 2.5)


def blast_sub(rng):
    sec = 7.0; t = t_axis(sec)
    phase = 2 * np.pi * np.cumsum(22 + 34 * np.exp(-t / 0.5)) / SR
    x = np.sin(phase) * np.exp(-t / 1.9) + 0.32 * np.sin(phase * 2 + 0.6) * np.exp(-t / 1.0)
    return saturate(x * (1 - np.exp(-t / 0.012)) + low(noise(rng, sec, 1.5), 70) * np.exp(-t / 2.0) * 0.18, 1.8)


def rumble(rng):
    sec = 24.0; t = t_axis(sec)
    x = shaped(noise(rng, sec, 1.9), lambda v: 190 * np.exp(-v / 14) + 55)
    env = rolls(rng, sec, 34, 1.5, 6.0, 0.9) + 0.35 * np.exp(-t / 9)
    grain = band(noise(rng, sec), 120, 480) * np.maximum(wander(rng, sec, 14, 0.8) - 1.2, 0) * np.exp(-t / 8) * 0.03
    return fades(saturate(unit(x * env * wander(rng, sec, 3, 0.25)) + grain, 1.5), 1.2, 5.0)


def echo(rng):
    sec = 7.5; t = t_axis(sec)
    x = shaped(noise(rng, sec, 1.7), lambda v: 360 * np.exp(-v / 1.8) + 60)
    env = (1 - np.exp(-t / 0.12)) * (rolls(rng, sec, 8, 0.25, 1.1, 0.34) + 0.25 * np.exp(-t / 1.6))
    return fades(saturate(x * env, 1.4), 0.03, 1.8)


def flash(rng):
    """Heat pulse searing nearby surfaces: a dry hiss with crackles, no pitch."""
    sec = 2.4; t = t_axis(sec)
    x = band(noise(rng, sec), 1800, 9000) * np.exp(-t / 0.5) * 0.32
    for _ in range(90):
        k = int(min(rng.exponential(0.5), sec - 0.1) * SR)
        m = int(rng.uniform(0.001, 0.006) * SR)
        x[k:k + m] += high(rng.normal(size=m + 64), 1200)[64:] * np.exp(-np.linspace(0, 5, m)) * rng.uniform(0.2, 1.0)
    return fades(saturate(x, 1.2), 0.02, 0.6)


# ---------------------------------------------------------------- shock

def shock_arrival(rng):
    sec = 2.8; t = t_axis(sec)
    crack = n_wave(sec, 0.022) * 1.2 + high(noise(rng, sec), 2000) * np.exp(-t / 0.012) * 0.5
    slam = np.sin(2 * np.pi * (38 * t + 60 * 0.05 * (1 - np.exp(-t / 0.05)))) * np.exp(-t / 0.26)
    gust = unit(shaped(noise(rng, sec, 0.7), lambda v: 3600 * np.exp(-v / 0.35) + 300) * np.exp(-t / 0.45) * wander(rng, sec, 18, 0.3)) * 0.7
    rattle = unit(band(noise(rng, sec), 700, 5200) * np.maximum(wander(rng, sec, 55, 0.9) - 1.2, 0) * np.exp(-t / 0.55)) * 0.22
    return fades(saturate(crack + slam + gust + rattle, 2.0), 0, 0.5)


def shock_wind(rng):
    sec = 7.0; t = t_axis(sec)
    env = (1 - np.exp(-t / 0.10)) * np.exp(-t / 1.9) * wander(rng, sec, 5, 0.38)
    x = shaped(noise(rng, sec, 0.9), lambda v: 2600 * np.exp(-v / 1.5) + 260, low=60) * env
    howl = sum(band(noise(rng, sec), f * 0.93, f * 1.07, 1) * wander(rng, sec, 3, 0.7) for f in (210, 340, 520)) * env
    return fades(saturate(unit(x) + unit(howl) * 0.42, 1.5), 0.01, 1.6)


def suction(rng):
    sec = 5.0; t = t_axis(sec)
    env = np.exp(-((t - 2.6) / 1.05) ** 2) * wander(rng, sec, 6, 0.25)
    x = shaped(noise(rng, sec, 1.0), lambda v: 260 + 1500 * np.exp(-((v - 2.9) / 0.9) ** 2), low=50) * env
    return fades(saturate(x, 1.3), 0.4, 1.2)


def ground_wave(rng):
    sec = 6.0; t = t_axis(sec)
    env = (1 - np.exp(-t / 0.35)) * np.exp(-t / 1.8) * wander(rng, sec, 8, 0.3)
    x = low(noise(rng, sec, 1.6), 85) * env
    clatter = band(noise(rng, sec), 200, 900) * np.maximum(wander(rng, sec, 28, 0.8) - 1.3, 0) * np.exp(-t / 1.6)
    return fades(saturate(unit(x) + unit(clatter) * 0.12, 1.7), 0.1, 1.5)


# ---------------------------------------------------------------- aftermath

def debris(rng):
    """Stones, planks and gravel coming back down: modal impacts, each with a couple of bounces."""
    sec = 6.5
    x = np.zeros(int(sec * SR))
    for _ in range(75):
        at = min(rng.gamma(2.2, 0.85), sec - 0.7)
        kind = rng.random()
        size = rng.uniform(0.2, 1.0) ** 1.6
        for b in range(rng.integers(1, 4)):
            k = int((at + b * 0.11 * (1 + size) * rng.uniform(0.7, 1.2)) * SR)
            m = min(int(0.35 * SR), len(x) - k)
            if m < 100:
                break
            tt = np.arange(m) / SR
            hit = np.zeros(m)
            if kind < 0.65:  # stone
                for f in rng.uniform(280, 2300, 4) * (1.3 - 0.8 * size):
                    hit += np.sin(2 * np.pi * f * tt + rng.uniform(0, 6)) * np.exp(-tt * rng.uniform(55, 150)) * 0.4
                hit += np.sin(2 * np.pi * (60 + 60 * (1 - size)) * tt) * np.exp(-tt * 28) * size
            else:  # timber and sheet metal
                for f in rng.uniform(170, 900, 4):
                    hit += np.sin(2 * np.pi * f * tt + rng.uniform(0, 6)) * np.exp(-tt * rng.uniform(18, 60)) * 0.3
            hit += rng.normal(size=m) * np.exp(-tt * 260) * 0.7
            x[k:k + m] += hit * size * 0.55 ** b
    t = t_axis(sec)
    gravel = band(noise(rng, sec), 900, 6500) * np.maximum(wander(rng, sec, 60, 0.9) - 1.0, 0) * np.exp(-((t - 1.6) / 1.5) ** 2)
    return fades(saturate(reverb(rng, unit(x) + unit(gravel) * 0.20, 1.2, 2400, 0.12), 1.6), 0.01, 0.7)


def fire_bed(rng):
    sec = 14.0
    roar = shaped(noise(rng, sec, 1.3), lambda v: 420, low=40) * wander(rng, sec, 3, 0.30)
    air = band(noise(rng, sec), 900, 4200) * wander(rng, sec, 6, 0.35) * 0.05
    x = unit(roar) * 0.55 + air
    for _ in range(int(sec * 22)):  # sap pockets bursting
        k = int(rng.uniform(0, sec - 0.05) * SR)
        m = int(rng.uniform(0.0008, 0.010) * SR) + 8
        x[k:k + m] += rng.normal(size=m) * np.exp(-np.linspace(0, 6, m)) * rng.pareto(2.6) * 0.22
    return fades(saturate(np.clip(x, -1.6, 1.6), 1.2), 3.0, 3.0)


def wind_bed(rng):
    sec = 16.0
    env = wander(rng, sec, 0.6, 0.45)
    x = shaped(noise(rng, sec, 1.4), lambda v: 520, low=50) * env
    whistle = sum(band(noise(rng, sec), f * 0.96, f * 1.04, 1) * wander(rng, sec, 0.9, 0.9) * a for f, a in ((330, 0.5), (470, 0.35), (760, 0.2)))
    return fades(saturate(unit(x) + unit(whistle * env) * 0.16, 1.1), 3.5, 3.5)


def tinnitus(rng):
    sec = 9.0; t = t_axis(sec)
    env = np.exp(-t / 2.6) * (1 - np.exp(-t / 0.05))
    x = (np.sin(2 * np.pi * 5230 * t) + 0.45 * np.sin(2 * np.pi * 6120 * t + 0.4) + 0.3 * np.sin(2 * np.pi * 3890 * t)) * env
    return fades(unit(x + band(noise(rng, sec), 5000, 7000) * env * 0.05) * 0.5, 0.05, 2.0)


# ---------------------------------------------------------------- devices

def click(at, sec, f, decay, rng):
    t = t_axis(sec) - at
    return np.where(t > 0, (np.sin(2 * np.pi * f * t) * 0.6 + rng.normal(size=len(t)) * 0.5 * np.exp(-np.maximum(t, 0) * 900)) * np.exp(-np.maximum(t, 0) * decay), 0)


def arm(rng):
    sec = 1.6; t = t_axis(sec)
    x = click(0.0, sec, 420, 60, rng) * 1.2 + click(0.13, sec, 260, 45, rng) * 0.9 + click(0.22, sec, 900, 120, rng) * 0.5
    servo = signal.sawtooth(2 * np.pi * np.cumsum(90 + 150 * np.clip((t - 0.28) / 0.5, 0, 1)) / SR) * np.where((t > 0.28) & (t < 0.92), 0.10, 0)
    tone = np.where(t > 0.98, np.sin(2 * np.pi * 1760 * t) * np.exp(-np.maximum(t - 0.98, 0) * 7), 0) * 0.35
    return fades(unit(low(x + low(servo, 1400) + tone, 9000, 2)) * 0.8, 0, 0.1)


def beep(rng):
    sec = 0.30; t = t_axis(sec)
    tone = np.sin(2 * np.pi * 1975 * t) + 0.22 * np.sin(2 * np.pi * 3950 * t) + 0.08 * np.sin(2 * np.pi * 5925 * t)
    return fades(unit(tone * np.minimum(t / 0.003, 1) * np.where(t < 0.09, 1, np.exp(-(t - 0.09) * 40))) * 0.6, 0, 0.03)


def fall(rng):
    sec = 16.0; t = t_axis(sec)
    f = 1150 * np.exp(-t / 14.0) + 6 * np.sin(2 * np.pi * 5.1 * t)
    whistle = np.sin(2 * np.pi * np.cumsum(f) / SR) * wander(rng, sec, 12, 0.12)
    whistle += 0.35 * np.sin(4 * np.pi * np.cumsum(f) / SR)
    air = shaped(noise(rng, sec, 0.8), lambda v: 1400 + 160 * v, low=120) * wander(rng, sec, 8, 0.2)
    return fades(unit(unit(whistle) * 0.42 + unit(air) * 0.6) * 0.8 * np.clip(0.25 + t / 6, 0, 1), 0.4, 0.8)


def detonator_click(rng):
    sec = 0.35
    x = click(0.0, sec, 1500, 170, rng) + click(0.055, sec, 620, 90, rng) * 1.2 + click(0.12, sec, 2100, 260, rng) * 0.35
    return fades(unit(x) * 0.8, 0, 0.05)


# name: (generator, variants, target loudness in dB RMS of the loudest 400 ms, subtitle)
SOUNDS = {
    "blast.tactical": (blast_tactical, 2, -7.0, "blast"),
    "blast.near": (blast_near, 2, -6.0, "blast"),
    "blast.mid": (blast_mid, 2, -6.5, "blast"),
    "blast.far": (blast_far, 2, -8.0, "distant_blast"),
    "blast.megaton": (blast_megaton, 2, -5.5, "blast"),
    "blast.sub": (blast_sub, 1, -9.0, None),
    "blast.rumble": (rumble, 2, -10.0, "rumble"),
    "blast.echo": (echo, 3, -11.0, None),
    "blast.flash": (flash, 1, -20.0, None),
    "shock.arrival": (shock_arrival, 3, -6.5, "shock"),
    "shock.wind": (shock_wind, 2, -10.0, "blast_wind"),
    "shock.suction": (suction, 1, -11.0, None),
    "shock.ground": (ground_wave, 2, -9.0, "ground_wave"),
    "aftermath.debris": (debris, 4, -15.0, "debris"),
    "aftermath.fire": (fire_bed, 2, -16.0, "fires"),
    "aftermath.wind": (wind_bed, 2, -16.0, None),
    "aftermath.tinnitus": (tinnitus, 1, -18.0, None),
    "device.arm": (arm, 1, -14.0, "device_arm"),
    "device.beep": (beep, 1, -13.0, "device_beep"),
    "device.fall": (fall, 1, -13.0, "device_fall"),
    "device.detonator": (detonator_click, 1, -16.0, "detonator"),
}


HEAVY = {"blast.tactical", "blast.near", "blast.mid", "blast.far", "blast.megaton", "blast.rumble", "blast.echo", "shock.arrival", "shock.ground"}


def loudest(x, sec=0.4):
    n = min(int(sec * SR), len(x))
    p = np.convolve(x ** 2, np.ones(n) / n, "valid") if len(x) < SR else signal.fftconvolve(x ** 2, np.ones(n) / n, "valid")
    return 10 * np.log10(max(p.max(), 1e-12))


def master(x, target):
    """Trims to the target loudness and catches the few remaining peaks with a look-ahead limiter at -1.2 dBFS."""
    x = high(x, 16) * 10 ** ((target - loudest(high(x, 16))) / 20)
    ceiling = 10 ** (-1.2 / 20)
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    peak = maximum_filter1d(np.abs(x), 441)
    gain = uniform_filter1d(np.minimum(1.0, ceiling / np.maximum(peak, 1e-9)), 441)
    return np.clip(x * gain, -ceiling, ceiling)


def render(job):
    name, index = job
    make, variants, target, _ = SOUNDS[name]
    rng = np.random.default_rng(sum(map(ord, name)) * 31 + index * 977)
    raw = make(rng)
    if name in HEAVY:
        raw = translate(raw)
    x = master(fades(raw, 0.0, 0.02 if name.startswith("device") else 0.6), target)
    out = ASSETS / "sounds" / name.split(".")[0] / f"{name.split('.')[1]}{index + 1 if variants > 1 else ''}.ogg"
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "x.wav"
        wavfile.write(wav, SR, (x * 32767).astype(np.int16))
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav, "-c:a", "libvorbis", "-q:a", "4", "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", out], check=True)
        back = subprocess.run(["ffmpeg", "-v", "error", "-i", out, "-f", "f32le", "-ac", "1", "-"], check=True, capture_output=True).stdout
    decoded = np.frombuffer(back, np.float32)
    return name, index, len(x) / SR, loudest(decoded), float(np.abs(decoded).max()), float(abs(decoded[-1])), out.stat().st_size


def main():
    only = sys.argv[1:]
    jobs = [(n, i) for n, s in SOUNDS.items() for i in range(s[1]) if not only or n in only]
    with ThreadPoolExecutor(4) as pool:
        rows = list(pool.map(render, jobs))
    clipped = 0
    for name, i, sec, rms, peak, end, size in rows:
        clipped += peak >= 1.0
        print(f"{name:20s} #{i + 1} {sec:5.1f}s  loud {rms:6.1f} dB  peak {peak:.3f}  end {end:.4f}  {size // 1024:4d} KiB")
    print(f"total {sum(r[6] for r in rows) / 1048576:.2f} MiB, {clipped} clipped")
    if not only:
        sounds = {}
        for name, (_, variants, _, subtitle) in SOUNDS.items():
            folder, base = name.split(".")
            files = [f"criticality:{folder}/{base}{i + 1 if variants > 1 else ''}" for i in range(variants)]
            entry = {"sounds": files}
            if subtitle:
                entry["subtitle"] = f"subtitles.criticality.{subtitle}"
            sounds[name] = entry
        (ASSETS / "sounds.json").write_text(json.dumps(sounds, indent=2) + "\n")


if __name__ == "__main__":
    main()
