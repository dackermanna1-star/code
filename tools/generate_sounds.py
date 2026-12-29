#!/usr/bin/env python3
"""Synthesises every sound in the mod from scratch and writes sounds.json.

Nothing here is sampled. Hard materials are modal: a struck object is a sum of decaying inharmonic modes excited by a
very short noise burst, plus the crackle of the contact breaking up. Granular materials are thousands of tiny filtered
grains. Collapses and debris showers are built by scattering those individual impacts over time, so they contain the
same materials the player sees.

Usage: python3 tools/generate_sounds.py [output resources dir]
Requires numpy, scipy and an ffmpeg with libvorbis.
"""
import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from scipy.signal import butter, lfilter, sosfilt, sosfiltfilt

SR = 44100
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', 'src/main/resources')
ROOT = os.path.join(OUT, 'assets/upheaval')


# --- building blocks -------------------------------------------------------------------------------------------------

def rng_for(name):
    seed = 2166136261
    for ch in name.encode():
        seed = (seed ^ ch) * 16777619 & 0xFFFFFFFF
    return np.random.default_rng(seed)


def silence(seconds):
    return np.zeros(int(seconds * SR))


def noise(r, seconds):
    return r.standard_normal(int(seconds * SR))


def band(x, lo, hi, order=2):
    nyq = SR / 2
    lo = max(lo, 12) / nyq
    hi = min(hi, nyq * 0.95) / nyq
    return sosfilt(butter(order, [lo, hi], 'band', output='sos'), x)


def low(x, f, order=2):
    return sosfilt(butter(order, min(f, SR * 0.47) / (SR / 2), output='sos'), x)


def high(x, f, order=2):
    return sosfilt(butter(order, f / (SR / 2), 'high', output='sos'), x)


def tilt(x, a=0.97):
    """Leaky integrator: turns white noise into something close to brown."""
    y = lfilter([1 - a], [1, -a], x)
    return y / (np.std(y) + 1e-9)


def decay(n, tau, attack=0.0008):
    t = np.arange(n) / SR
    return np.exp(-t / tau) * np.minimum(t / attack, 1)


def add(dst, src, at, gain=1.0):
    i = int(at * SR)
    if i >= len(dst):
        return
    n = min(len(src), len(dst) - i)
    dst[i:i + n] += src[:n] * gain


def smooth_random(r, seconds, rate):
    """Slow random curve in 0..1, for modulating rumbles so that they never sound like a loop."""
    k = max(int(seconds * rate) + 3, 4)
    pts = r.random(k)
    t = np.linspace(0, k - 1.001, int(seconds * SR))
    i = t.astype(int)
    f = t - i
    f = f * f * (3 - 2 * f)
    return pts[i] * (1 - f) + pts[np.minimum(i + 1, k - 1)] * f


def soft_clip(x, drive=1.0):
    return np.tanh(x * drive) / np.tanh(drive)


def small_speakers(x):
    """
    Laptop speakers reproduce next to nothing below 100 Hz. Overtones of the deep part make its weight audible there, since
    the ear fills in the missing fundamental, and headphones still get most of the original.
    """
    # Zero-phase, so that taking the deep part away again really removes it.
    deep = sosfiltfilt(butter(3, 95 / (SR / 2), output='sos'), x)
    total = np.std(x)
    share = np.var(deep) / (total ** 2 + 1e-12)
    keep = 0.42
    if share <= keep:
        return x
    u = deep / (np.std(deep) + 1e-9)
    shaped = band(np.tanh(u * 1.6) + 0.35 * np.tanh(u * 0.8) ** 2, 105, 900)
    shaped /= np.std(shaped) + 1e-9
    return x - deep * (1 - np.sqrt(keep / share)) + shaped * total * np.sqrt(share - keep)


def finish(x, peak=0.89, fade=0.03, translate=True):
    x = high(x, 22, 1)
    if translate:
        x = small_speakers(x)
    n = min(int(fade * SR), len(x) // 3)
    x[-n:] *= np.linspace(1, 0, n) ** 1.5
    return x / (np.max(np.abs(x)) + 1e-9) * peak


# --- single impacts --------------------------------------------------------------------------------------------------

def modal(r, base, count, spread, tau, bright, seconds):
    """Sum of decaying inharmonic modes. Higher modes die faster, as they do in real solids."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    f = base
    for k in range(count):
        ft = f * r.uniform(0.96, 1.04)
        if ft > SR * 0.42:
            break
        amp = r.uniform(0.4, 1.0) * bright ** k
        tk = tau * r.uniform(0.6, 1.2) / (1 + k * 0.55)
        out += amp * np.sin(2 * np.pi * ft * t + r.uniform(0, 6.28)) * np.exp(-t / tk)
        f *= r.uniform(1.18, 1 + spread)
    return out


def stone_hit(r, size):
    """size 0 = pebble, 1 = boulder."""
    sec = 0.10 + 0.75 * size
    n = int(sec * SR)
    base = 2600 * (1 - size) ** 2.2 + 105
    ring = modal(r, base * r.uniform(0.85, 1.2), 9, 0.75, 0.010 + 0.034 * size, 0.80, sec)
    click = band(noise(r, sec), 900 + 1700 * (1 - size), 9000) * decay(n, 0.0025 + 0.004 * size)
    out = ring + click * (0.9 - 0.45 * size)
    if size > 0.3:
        thump_f = 95 - 48 * size
        t = np.arange(n) / SR
        thump = np.sin(2 * np.pi * (thump_f * t + 22 * 0.02 * (1 - np.exp(-t / 0.02)))) * decay(n, 0.05 + 0.13 * size)
        crush = band(noise(r, sec), 130, 1500) * decay(n, 0.03 + 0.07 * size)
        out = out * 0.8 + thump * 1.75 * size + crush * 1.35
        for _ in range(int(4 + 12 * size)):
            add(out, stone_hit(r, r.uniform(0, 0.22)), abs(r.normal(0.05, 0.09)) * (0.5 + size), r.uniform(0.05, 0.22))
    return out


def gravel_hit(r, size):
    sec = 0.22 + 0.55 * size
    out = silence(sec)
    for _ in range(int(16 + 90 * size)):
        g = stone_hit(r, r.uniform(0, 0.16))
        add(out, g, min(abs(r.exponential(0.035 + 0.09 * size)), sec - 0.05), r.uniform(0.08, 0.6))
    n = len(out)
    return out + band(noise(r, sec), 500, 5200) * decay(n, 0.04 + 0.08 * size) * 0.35


def dirt_hit(r, size):
    """Dull and quick: soil absorbs nearly everything above a kilohertz."""
    sec = 0.20 + 0.45 * size
    n = int(sec * SR)
    t = np.arange(n) / SR
    f = 130 - 70 * size
    thud = np.sin(2 * np.pi * (f * t + f * 0.018 * (1 - np.exp(-t / 0.015)))) * decay(n, 0.028 + 0.06 * size, 0.002)
    body = band(noise(r, sec), 90, 720 - 250 * size) * decay(n, 0.022 + 0.045 * size, 0.0015)
    out = thud * 1.5 + body * 1.6
    for _ in range(int(10 + 40 * size)):
        g = band(noise(r, 0.012), r.uniform(500, 1200), r.uniform(1800, 3800)) * decay(int(0.012 * SR), 0.003)
        add(out, g, abs(r.normal(0.03, 0.10)) * (0.6 + size), r.uniform(0.05, 0.28))
    return out


def sand_hit(r, size):
    sec = 0.30 + 0.6 * size
    n = int(sec * SR)
    hiss = band(noise(r, sec), 1300, 7800, 1) * decay(n, 0.05 + 0.11 * size, 0.006)
    puff = band(noise(r, sec), 80, 420) * decay(n, 0.035 + 0.04 * size, 0.003)
    grain = (r.random(n) < 0.05) * r.standard_normal(n)
    return hiss * 0.55 * (0.6 + 0.8 * smooth_random(r, sec, 40)[:n]) + puff * 1.3 + high(grain, 2500) * decay(n, 0.09) * 0.6


def wood_hit(r, size):
    sec = 0.16 + 0.55 * size
    n = int(sec * SR)
    base = 780 * (1 - size) ** 1.6 + 92
    ring = modal(r, base * r.uniform(0.85, 1.2), 7, 0.95, 0.024 + 0.06 * size, 0.62, sec)
    knock = band(noise(r, sec), 250, 2600) * decay(n, 0.004 + 0.006 * size)
    out = ring + knock * 0.8
    if size > 0.4:
        for _ in range(int(3 + 9 * size)):
            add(out, wood_snap(r, r.uniform(0, 0.3)), r.uniform(0.0, 0.25), r.uniform(0.08, 0.3))
        out += band(noise(r, sec), 60, 240) * decay(n, 0.09) * 1.2
    return out


def wood_snap(r, size):
    """Fibres letting go: a dense cluster of clicks with a short woody body."""
    sec = 0.10 + 0.5 * size
    out = silence(sec)
    for _ in range(int(3 + 26 * size)):
        c = band(noise(r, 0.02), r.uniform(700, 1600), r.uniform(3000, 7500)) * decay(int(0.02 * SR), r.uniform(0.001, 0.005))
        add(out, c, abs(r.exponential(0.02 + 0.07 * size)), r.uniform(0.2, 1.0))
    add(out, modal(r, r.uniform(240, 420) * (1.2 - 0.6 * size), 5, 0.8, 0.03 + 0.03 * size, 0.6, sec), 0, 0.9)
    return out


def metal_hit(r, size):
    sec = 0.55 + 1.5 * size
    n = int(sec * SR)
    base = 1150 * (1 - size) ** 1.5 + 130
    ring = modal(r, base * r.uniform(0.9, 1.15), 16, 0.42, 0.14 + 0.32 * size, 0.88, sec)
    beat = modal(r, base * r.uniform(1.006, 1.02), 6, 0.42, 0.18 + 0.3 * size, 0.8, sec)
    clang = band(noise(r, sec), 1500, 9500) * decay(n, 0.006)
    return ring + 0.5 * beat + clang * 1.5 + band(noise(r, sec), 70, 300) * decay(n, 0.05) * size * 2


def glass_hit(r, size):
    sec = 0.28 + 0.9 * size
    out = silence(sec)
    n = len(out)
    if size > 0.4:
        out += high(noise(r, sec), 2600) * decay(n, 0.02) * 1.3
    for _ in range(int(3 + 60 * size)):
        tink = modal(r, r.uniform(2300, 6200), 5, 0.6, r.uniform(0.012, 0.05), 0.75, 0.16)
        add(out, tink, abs(r.exponential(0.02 + 0.17 * size)), r.uniform(0.1, 0.55) * (1 if size < 0.4 else 0.7))
    return out


def foliage_hit(r, size):
    sec = 0.35 + 0.9 * size
    n = int(sec * SR)
    env = smooth_random(r, sec, 26)[:n] ** 2 * decay(n, 0.12 + 0.28 * size, 0.02)
    out = band(noise(r, sec), 1900, 9500, 1) * env * 1.6
    for _ in range(int(8 + 45 * size)):
        c = high(noise(r, 0.008), 2200) * decay(int(0.008 * SR), 0.0018)
        add(out, c, r.uniform(0, sec * 0.7) ** 1.3, r.uniform(0.08, 0.5))
    if size > 0.5:
        for _ in range(9):
            add(out, wood_snap(r, r.uniform(0.0, 0.25)), r.uniform(0, 0.5), r.uniform(0.1, 0.4))
    return out


def stone_crack(r):
    sec = r.uniform(0.35, 0.75)
    out = silence(sec)
    at = 0.0
    for _ in range(r.integers(2, 6)):
        c = high(noise(r, 0.09), 700) * decay(int(0.09 * SR), r.uniform(0.003, 0.012), 0.0003)
        add(out, c, at, r.uniform(0.5, 1.0))
        add(out, modal(r, r.uniform(160, 380), 8, 0.7, 0.03, 0.8, 0.25), at, r.uniform(0.3, 0.7))
        at += abs(r.exponential(0.07))
    n = len(out)
    return out + band(noise(r, sec), 45, 180) * decay(n, 0.12) * 1.6


def stick_slip(r, seconds, f0, f1, lo, hi, rough):
    """Friction groan: irregular pulse train through a few resonances."""
    n = int(seconds * SR)
    rate = f0 + (f1 - f0) * smooth_random(r, seconds, 3)[:n]
    rate *= 1 + rough * r.standard_normal(n).cumsum() / np.sqrt(n)
    phase = np.cumsum(np.maximum(rate, 5) / SR)
    pulses = np.diff(np.floor(phase), prepend=0) * r.uniform(0.4, 1.0, n)
    out = np.zeros(n)
    for _ in range(5):
        c = r.uniform(lo, hi)
        out += band(pulses, c * 0.93, c * 1.07, 1) * r.uniform(0.4, 1)
    env = np.sin(np.pi * np.linspace(0, 1, n) ** r.uniform(0.6, 1.4)) * (0.35 + 0.65 * smooth_random(r, seconds, 7)[:n])
    return out / (np.std(out) + 1e-9) * env


# --- scattered events ------------------------------------------------------------------------------------------------

BANK = {}


def bank(name, make, sizes):
    if name not in BANK:
        r = rng_for('bank/' + name)
        BANK[name] = [finish(make(r, s)) for s in sizes for _ in range(6)]
    return BANK[name]


def scatter(r, seconds, sounds, count, shape, g_lo, g_hi, tone=(400, 14000)):
    """Drops `count` impacts at times drawn from `shape` (a callable mapping uniform 0..1 to seconds)."""
    out = silence(seconds)
    for _ in range(count):
        s = sounds[r.integers(len(sounds))]
        step = r.uniform(0.75, 1.35)
        idx = np.arange(0, len(s) - 1, step)
        s = np.interp(idx, np.arange(len(s)), s)
        add(out, s, shape(r.random()), r.uniform(g_lo, g_hi) ** 1.6)
    return out


def rumble(r, seconds, lo, hi, rate):
    x = band(tilt(noise(r, seconds), 0.99), lo, hi)
    return x / (np.std(x) + 1e-9) * (0.25 + 0.75 * smooth_random(r, seconds, rate))


def stones():
    return bank('stone', stone_hit, [0.02, 0.1, 0.2, 0.35, 0.5])


def big_stones():
    return bank('bigstone', stone_hit, [0.55, 0.7, 0.85])


def dirts():
    return bank('dirt', dirt_hit, [0.02, 0.15, 0.4])


def woods():
    return bank('wood', wood_hit, [0.05, 0.2, 0.45, 0.7])


def debris_rain(r, kind):
    sec = 3.6
    shape = lambda u: 0.05 + 3.0 * u ** 1.7
    if kind == 'stone':
        out = scatter(r, sec, stones(), 230, shape, 0.05, 0.75)
        return out + scatter(r, sec, dirts(), 60, shape, 0.05, 0.5)
    if kind == 'wood':
        return scatter(r, sec, woods(), 90, shape, 0.05, 0.8) + scatter(r, sec, stones()[:12], 60, shape, 0.03, 0.2)
    out = scatter(r, sec, dirts(), 320, shape, 0.05, 0.8)
    n = len(out)
    return out + band(noise(r, sec), 1200, 6000, 1) * decay(n, 0.9, 0.2) * 0.12


def slide(r):
    sec = r.uniform(2.6, 3.6)
    n = int(sec * SR)
    env = np.sin(np.pi * np.linspace(0, 1, n) ** 0.6) ** 1.2 * (0.4 + 0.6 * smooth_random(r, sec, 9)[:n])
    bed = band(noise(r, sec), 350, 4200, 1) * env * 0.35 + rumble(r, sec, 40, 170, 6)[:n] * env * 0.35
    return bed + scatter(r, sec, stones(), 170, lambda u: sec * 0.85 * u, 0.05, 0.6)


def roll(r):
    """One grinding turn of a boulder. The engine triggers these by angular speed, so there is no loop to notice."""
    sec = r.uniform(0.45, 0.7)
    n = int(sec * SR)
    env = np.sin(np.pi * np.linspace(0, 1, n)) ** 0.8 * (0.3 + 0.7 * smooth_random(r, sec, 22)[:n])
    out = rumble(r, sec, 45, 210, 14)[:n] * env * 0.8 + band(noise(r, sec), 300, 2300) * env * 0.5
    return out + scatter(r, sec, stones()[:18], 14, lambda u: u * sec * 0.7, 0.05, 0.4)


def collapse(r):
    sec = r.uniform(4.4, 5.4)
    n = int(sec * SR)
    t = np.linspace(0, 1, n)
    env = np.minimum(t / 0.06, 1) * (1 - t) ** 1.3
    out = rumble(r, sec, 26, 90, 5)[:n] * env * 0.8
    out += rumble(r, sec, 80, 480, 9)[:n] * env * 0.55
    front = lambda u: 0.05 + sec * 0.7 * u ** 1.5
    out += scatter(r, sec, big_stones(), 26, front, 0.35, 0.95) * 0.9
    out += scatter(r, sec, stones(), 190, front, 0.08, 0.6) * 0.55
    out += band(noise(r, sec), 700, 5200, 1) * env ** 1.5 * 0.10
    return soft_clip(out / np.std(out) * 0.30, 1.4)


def explosion_near(r):
    """Crack, overpressure, fireball roar, then the ground answering."""
    sec = 4.2
    n = int(sec * SR)
    t = np.arange(n) / SR
    crack = noise(r, sec) * decay(n, 0.006, 0.0002) * 2.2
    sweep = 34 + 95 * np.exp(-t / 0.045)
    punch = np.sin(2 * np.pi * np.cumsum(sweep) / SR) * decay(n, 0.22, 0.001) * 2.6
    roar = band(tilt(noise(r, sec), 0.95), 60, 1900) * decay(n, 0.30, 0.004) * 1.5
    tail = rumble(r, sec, 26, 210, 8)[:n] * decay(n, 1.1, 0.03) * 0.7
    air = band(noise(r, sec), 900, 6500, 1) * decay(n, 0.13, 0.002) * 0.7
    out = crack + punch + roar + tail + air
    # Slap-back off terrain: irregular, darker each time.
    for k in range(1, 6):
        d = 0.09 * k * r.uniform(0.8, 1.4)
        add(out, low(out[:int(1.2 * SR)].copy(), 1900 / k), d, 0.20 / k)
    return soft_clip(out * 0.55, 2.2)


def explosion_far(r):
    """What is left of a blast after a few hundred metres of air: no highs, smeared arrival, rolling echoes."""
    sec = 6.0
    n = int(sec * SR)
    out = band(tilt(noise(r, sec), 0.98), 28, 260) * decay(n, 0.55, 0.05) * 1.7
    for k in range(9):
        d = 0.25 + k * r.uniform(0.18, 0.5)
        m = int(1.4 * SR)
        e = band(tilt(noise(r, 1.4), 0.98), 28, 230 - 15 * k) * decay(m, 0.35, 0.12)
        add(out, e, d, r.uniform(0.25, 0.75) * 0.80 ** k)
    return soft_clip(out / np.max(np.abs(out)) * 0.9, 1.3)


def explosion_sub(r):
    sec = 2.6
    n = int(sec * SR)
    t = np.arange(n) / SR
    f = 26 + 30 * np.exp(-t / 0.12)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * decay(n, 0.55, 0.006) + rumble(r, sec, 20, 60, 6)[:n] * decay(n, 0.7, 0.05) * 0.4


def dust_wash(r):
    sec = r.uniform(1.8, 2.8)
    n = int(sec * SR)
    env = np.linspace(0, 1, n) ** 0.35 * decay(n, 0.6, 0.14)
    return band(noise(r, sec), 180, 2600, 1) * env * (0.5 + 0.5 * smooth_random(r, sec, 6)[:n])


def trickle(r, kind):
    sec = r.uniform(2.4, 3.6)
    src = {'stone': stones()[:12], 'dirt': dirts()[:9], 'wood': woods()[:8]}[kind]
    count = {'stone': 38, 'dirt': 60, 'wood': 16}[kind]
    return scatter(r, sec, src, count, lambda u: sec * 0.9 * u ** 1.4, 0.04, 0.6)


def splash(r):
    sec = r.uniform(0.9, 1.5)
    n = int(sec * SR)
    out = band(noise(r, sec), 350, 5200, 1) * decay(n, 0.16, 0.008) + band(noise(r, sec), 60, 300) * decay(n, 0.08) * 1.6
    for _ in range(45):
        m = int(0.05 * SR)
        t = np.arange(m) / SR
        f = r.uniform(500, 1900)
        add(out, np.sin(2 * np.pi * (f * t + f * 5 * t * t)) * decay(m, 0.012, 0.002), 0.08 + abs(r.normal(0, 0.35)), r.uniform(0.05, 0.22))
    return out


# --- catalogue -------------------------------------------------------------------------------------------------------
# event name -> (variants, audible range in blocks, generator)

def sized(make, lo, hi):
    return lambda r: make(r, r.uniform(lo, hi))


SOUNDS = {
    'impact.stone.small': (8, 20, sized(stone_hit, 0.0, 0.16)),
    'impact.stone.medium': (7, 36, sized(stone_hit, 0.3, 0.5)),
    'impact.stone.large': (6, 80, sized(stone_hit, 0.72, 1.0)),
    'impact.gravel.small': (5, 20, sized(gravel_hit, 0.0, 0.25)),
    'impact.gravel.large': (4, 48, sized(gravel_hit, 0.6, 1.0)),
    'impact.dirt.small': (6, 18, sized(dirt_hit, 0.0, 0.2)),
    'impact.dirt.large': (5, 56, sized(dirt_hit, 0.65, 1.0)),
    'impact.sand.small': (4, 16, sized(sand_hit, 0.0, 0.2)),
    'impact.sand.large': (3, 40, sized(sand_hit, 0.6, 1.0)),
    'impact.wood.small': (6, 22, sized(wood_hit, 0.0, 0.2)),
    'impact.wood.medium': (5, 36, sized(wood_hit, 0.3, 0.55)),
    'impact.wood.large': (5, 72, sized(wood_hit, 0.7, 1.0)),
    'impact.metal.small': (5, 28, sized(metal_hit, 0.0, 0.2)),
    'impact.metal.large': (4, 80, sized(metal_hit, 0.6, 1.0)),
    'impact.glass.small': (6, 20, sized(glass_hit, 0.0, 0.2)),
    'impact.glass.large': (4, 48, sized(glass_hit, 0.6, 1.0)),
    'impact.foliage.small': (4, 16, sized(foliage_hit, 0.0, 0.25)),
    'impact.foliage.large': (4, 48, sized(foliage_hit, 0.7, 1.0)),
    'crack.stone': (6, 56, stone_crack),
    'crack.wood': (6, 48, sized(wood_snap, 0.5, 1.0)),
    'stress.stone': (4, 40, lambda r: stick_slip(r, r.uniform(1.2, 2.2), 14, 38, 70, 420, 0.5)),
    'stress.wood': (5, 40, lambda r: stick_slip(r, r.uniform(0.8, 1.8), 45, 130, 260, 1500, 0.4)),
    'stress.metal': (4, 56, lambda r: stick_slip(r, r.uniform(1.4, 2.6), 60, 190, 180, 1300, 0.3)),
    'debris.roll': (6, 40, roll),
    'debris.slide': (4, 64, slide),
    'debris.rain.stone': (3, 56, lambda r: debris_rain(r, 'stone')),
    'debris.rain.dirt': (3, 48, lambda r: debris_rain(r, 'dirt')),
    'debris.rain.wood': (3, 52, lambda r: debris_rain(r, 'wood')),
    'debris.settle.stone': (4, 32, lambda r: trickle(r, 'stone')),
    'debris.settle.dirt': (3, 28, lambda r: trickle(r, 'dirt')),
    'debris.settle.wood': (3, 32, lambda r: trickle(r, 'wood')),
    'collapse': (4, 128, collapse),
    'explosion.near': (4, 112, explosion_near),
    'explosion.far': (4, 320, explosion_far),
    'explosion.sub': (3, 160, explosion_sub),
    'dust.wash': (4, 48, dust_wash),
    'water.splash': (4, 48, splash),
}

SUBTITLES = {
    'impact.stone': 'Rock hits', 'impact.gravel': 'Gravel scatters', 'impact.dirt': 'Earth thuds', 'impact.sand': 'Sand falls',
    'impact.wood': 'Timber hits', 'impact.metal': 'Metal clangs', 'impact.glass': 'Glass shatters', 'impact.foliage': 'Foliage rustles',
    'crack.stone': 'Rock cracks', 'crack.wood': 'Timber snaps', 'stress.stone': 'Masonry grinds', 'stress.wood': 'Timber creaks',
    'stress.metal': 'Metal groans', 'debris.roll': 'Boulder rolls', 'debris.slide': 'Rubble slides', 'debris.rain': 'Debris rains down',
    'debris.settle': 'Debris settles', 'collapse': 'Structure collapses', 'explosion': 'Explosion', 'dust.wash': 'Dust billows',
    'water.splash': 'Water erupts',
}


def subtitle_key(event):
    for k in SUBTITLES:
        if event.startswith(k):
            return k
    raise KeyError(event)


def render(job):
    event, v = job
    variants, _, make = SOUNDS[event]
    path = event.replace('.', '/') + str(v + 1)
    pcm = finish(np.asarray(make(rng_for(f'{event}/{v}')), dtype=float), translate=event != 'explosion.sub')
    file = os.path.join(ROOT, 'sounds', path + '.ogg')
    os.makedirs(os.path.dirname(file), exist_ok=True)
    data = (np.clip(pcm, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1',
                    '-c:a', 'libvorbis', '-q:a', '3', '-fflags', '+bitexact', '-flags:a', '+bitexact', file], input=data, check=True)
    return event, path, len(pcm) / SR


def main():
    # Fill the shared banks first so worker order cannot change the result.
    stones(), big_stones(), dirts(), woods()
    jobs = [(e, v) for e, (n, _, _) in SOUNDS.items() for v in range(n)]
    with ThreadPoolExecutor(4) as pool:
        done = list(pool.map(render, jobs))
    table = {}
    for event, path, _ in done:
        entry = table.setdefault(event, {'subtitle': 'subtitles.upheaval.' + subtitle_key(event), 'sounds': []})
        entry['sounds'].append({'name': 'upheaval:' + path, 'attenuation_distance': SOUNDS[event][1]})
    with open(os.path.join(ROOT, 'sounds.json'), 'w') as f:
        json.dump(table, f, indent=2)
        f.write('\n')
    with open(os.path.join(os.path.dirname(__file__), 'subtitles.json'), 'w') as f:
        json.dump({'subtitles.upheaval.' + k: v for k, v in SUBTITLES.items()}, f, indent=2)
        f.write('\n')
    print(f'{len(done)} files, {sum(d for _, _, d in done):.0f} s of audio')


if __name__ == '__main__':
    main()
