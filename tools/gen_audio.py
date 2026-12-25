#!/usr/bin/env python3
"""Synthesises every FULL STOP sound effect from scratch (no samples).

Each impact is built the way a film sound designer layers one:
transient click -> body thump -> crack -> sub drop -> debris -> outdoor echo.

usage: python3 tools/gen_audio.py            (needs numpy, scipy, ffmpeg)
"""
import json, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 44100
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "src/client/resources/assets/fullstop/sounds")
rng = np.random.default_rng(1)


def seed(n):
    global rng
    rng = np.random.default_rng(n)


# ------------------------------------------------------------------ helpers
def T(d): return np.arange(int(d * SR)) / SR
def noise(d): return rng.standard_normal(int(d * SR))


def bp(x, lo, hi, order=2):
    return signal.sosfilt(signal.butter(order, [lo, min(hi, SR / 2 - 100)], "band", fs=SR, output="sos"), x)


def lp(x, f, order=2): return signal.sosfilt(signal.butter(order, f, "low", fs=SR, output="sos"), x)
def hp(x, f, order=2): return signal.sosfilt(signal.butter(order, f, "high", fs=SR, output="sos"), x)
def env(t, a, d, p=1.0): return np.clip(t / max(a, 1e-5), 0, 1) * np.exp(-np.maximum(t - a, 0) / d) ** p


def norm(x, peak=1.0):
    m = np.max(np.abs(x)) + 1e-9
    return x / m * peak


def sat(x, drive): return np.tanh(x * drive) / np.tanh(drive)


def brown(d):
    x = np.cumsum(noise(d))
    x = hp(x, 18)
    return norm(x)


def sweep(d, f0, f1, tau, phase=0.0):
    """exponential pitch drop f0 -> f1 with time constant tau"""
    t = T(d)
    f = f1 + (f0 - f1) * np.exp(-t / tau)
    return np.sin(2 * np.pi * np.cumsum(f) / SR + phase)


def mix(d, *layers):
    out = np.zeros(int(d * SR))
    for at, gain, x in layers:
        i = int(at * SR)
        n = min(len(x), len(out) - i)
        if n > 0:
            out[i:i + n] += gain * x[:n]
    return out


def moving_bp(x, f0, f1, q=1.2, curve=1.0, block=256):
    """noise through a band-pass whose centre glides: the core of every whoosh"""
    n = len(x)
    out = np.zeros(n + block)
    win = np.hanning(block * 2)
    for i in range(0, n - block * 2, block):
        k = (i / n) ** curve
        f = f0 * (f1 / f0) ** k
        lo, hi = f / (1 + 0.5 / q), min(f * (1 + 0.5 / q), SR / 2 - 200)
        sos = signal.butter(1, [lo, hi], "band", fs=SR, output="sos")
        pre = max(0, i - 512)
        seg = signal.sosfilt(sos, x[pre:i + block * 2])[i - pre:]
        out[i:i + block * 2] += (seg * win)[:len(out[i:i + block * 2])]
    return out[:n]


def rocks(d, density, lo=300, hi=3800, decay=0.35, size=1.0):
    """granular rubble: hundreds of tiny resonant knocks thinning out over time"""
    out = np.zeros(int(d * SR))
    count = int(density * d)
    times = rng.exponential(decay * d, count)
    for at in times[times < d - 0.06]:
        f = np.exp(rng.uniform(np.log(lo), np.log(hi)))
        ln = rng.uniform(0.004, 0.03) * size * (900 / f) ** 0.35
        t = T(ln * 5)
        g = np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * np.exp(-t / ln)
        g += 0.6 * rng.standard_normal(len(t)) * np.exp(-t / (ln * 0.4))
        g *= rng.uniform(0.15, 1.0) ** 2 * np.exp(-at / (decay * d * 1.6))
        i = int(at * SR)
        m = min(len(g), len(out) - i)
        out[i:i + m] += g[:m]
    return norm(bp(out, lo * 0.6, min(hi * 1.6, 16000)))


def reverb(x, size=1.0, wet=0.3, tail=2.0, echoes=(), dark=1.0):
    """frequency-dependent decay IR plus discrete far-field echoes"""
    n = int(tail * SR)
    t = np.arange(n) / SR
    bands = [(30, 220, 0.9), (220, 900, 0.62), (900, 3200, 0.33 / dark), (3200, 11000, 0.13 / dark)]
    ir = np.zeros(n)
    for lo, hi, tau in bands:
        ir += bp(rng.standard_normal(n), lo, hi) * np.exp(-t / (tau * size * 0.55))
    ir *= np.clip(t / 0.012, 0, 1)
    ir /= np.sqrt(np.sum(ir ** 2)) + 1e-9
    y = np.pad(signal.fftconvolve(x, ir), (0, 1))
    dry = np.pad(x, (0, n))
    y = y / (np.max(np.abs(y)) + 1e-9) * np.max(np.abs(x))
    out = dry * (1 - wet * 0.35) + y * wet
    for delay, gain, cut in echoes:
        i = int(delay * SR)
        e = lp(np.concatenate([x, np.zeros(n)]), cut)
        smear = rng.standard_normal(int(0.05 * SR)) * np.exp(-T(0.05) / 0.015)
        e = signal.fftconvolve(e, smear / np.sqrt(np.sum(smear ** 2)))[:len(out)]
        out[i:] += gain * e[:len(out) - i]
    return out


def master(x, loud=1.6, peak=0.94, fade=0.08, lowcut=22):
    """transient-safe glue: soft-clip limiter, dc block, fades"""
    x = hp(x, lowcut)
    x = norm(x)
    x = sat(x, loud)
    # trim silence at the end
    e = np.abs(x)
    last = np.nonzero(e > 0.0012)[0]
    if len(last):
        x = x[:min(len(x), last[-1] + int(0.02 * SR))]
    f = min(int(fade * SR), len(x) // 3)
    x[-f:] *= np.linspace(1, 0, f) ** 1.5
    return norm(x, peak)


def loopable(x, cross=0.5):
    n = int(cross * SR)
    a, b = x[:n], x[-n:]
    w = np.linspace(0, 1, n)
    body = x[n:-n]
    seam = b * np.cos(w * np.pi / 2) + a * np.sin(w * np.pi / 2)
    return np.concatenate([seam, body])


# ----------------------------------------------------------------- building blocks
def click(d=0.012, lo=1800, hi=9000):
    t = T(d)
    return norm(bp(noise(d), lo, hi) * np.exp(-t / (d * 0.22)))


def thump(f0=170, f1=48, tau=0.035, decay=0.13, d=0.6, drive=2.5):
    t = T(d)
    return norm(sat(sweep(d, f0, f1, tau) * env(t, 0.0015, decay), drive))


def crack(d=0.25, bright=1.0):
    """bone-dry knuckle crack: a few modal resonances excited by noise"""
    t = T(d)
    ex = noise(d) * np.exp(-t / 0.006)
    y = np.zeros_like(t)
    for f, tau, g in [(620, .03, 1), (1140, .022, .9), (1900, .016, .8), (2900 * bright, .011, .7), (4700 * bright, .007, .5)]:
        f *= rng.uniform(0.93, 1.07)
        r = np.exp(-1 / (tau * SR))
        a = [1, -2 * r * np.cos(2 * np.pi * f / SR), r * r]
        y += g * norm(signal.lfilter([1 - r], a, ex))
    return norm(y + 0.7 * norm(bp(noise(d), 1500, 8000) * np.exp(-t / 0.012)))


def sub(f0=75, f1=26, tau=0.25, decay=0.7, d=2.5, drive=1.8):
    t = T(d)
    x = sweep(d, f0, f1, tau) + 0.35 * sweep(d, f0 * 2, f1 * 2, tau * .7, 1.0)
    return norm(sat(x * env(t, 0.004, decay), drive))


def blast(d=2.0, cut0=6000, cut1=140, tau=0.12, decay=0.4):
    """explosion body: noise whose low-pass collapses as the pressure drops"""
    n = noise(d)
    t = T(d)
    out = np.zeros_like(n)
    cuts = [cut1, 260, 520, 1100, 2400, 5200, 9500]
    for i, c in enumerate(cuts):
        if c > cut0 * 1.3: break
        g = np.exp(-t / (tau * (cuts[0] / c) ** 0.55 * 3.2))
        lo = 25 if i == 0 else cuts[i - 1]
        out += bp(n, lo, c) * g / np.sqrt(max(c - lo, 50) / 200)
    flutter = 1 + 0.35 * lp(rng.standard_normal(len(t)), 14) * 12
    return norm(out * env(t, 0.002, decay) * np.clip(flutter, 0.3, 1.8))


def whoosh(d=0.5, f0=300, f1=2200, peak=0.6, q=1.0, sharp=3.0):
    t = T(d) / d
    e = np.where(t < peak, (t / peak) ** sharp, ((1 - t) / (1 - peak)) ** (sharp * 0.6))
    x = moving_bp(noise(d), f0, f1, q)
    y = x * e
    air = hp(noise(d), 5000) * e ** 2 * 0.12
    return norm(norm(y) + air)


# --------------------------------------------------------------------- sounds
def punch_light(i):
    seed(100 + i)
    x = mix(0.7, (0, .7, click()), (0, 1.0, thump(210 - 15 * i, 62, .025, .07, .3)), (0.001, .55, crack(.2, 1.1)),
            (0.002, .35, blast(.4, 5000, 160, .03, .08)))
    return master(reverb(x, .5, .16, .5), 1.9)


def punch_heavy(i):
    seed(120 + i)
    x = mix(1.5, (0, .9, click(.016, 1500, 10000)), (0, 1.1, thump(190 - 12 * i, 44, .04, .16, .7, 3.5)), (0.001, .8, crack(.3)),
            (0.003, .85, blast(1.0, 9000, 130, .06, .2)), (0.006, .8, sub(85, 32, .12, .3, 1.2)), (0.05, .14, rocks(1.0, 90, 500, 4200, .25)))
    return master(reverb(x, 1.0, .3, 1.4, [(.19, .12, 1200)]), 2.4)


def period_release():
    seed(140)
    pre = whoosh(.16, 400, 5200, .95, 1.0, 2.5)
    x = mix(5.2, (0, .35, pre), (.14, 1.0, click(.02, 1000, 12000)), (.14, 1.2, thump(230, 36, .06, .34, 1.4, 5)), (.141, .9, crack(.35)),
            (.142, 1.25, blast(3.4, 11000, 110, .16, .85)), (.15, 1.3, sub(95, 24, .35, 1.25, 4.2, 2.4)),
            (.23, .55, thump(120, 34, .07, .4, 1.4, 4)), (.24, .5, blast(2.6, 4000, 120, .14, .7)),
            (.35, .30, rocks(4.4, 120, 180, 3200, .30, 1.6)), (.3, .42, lp(brown(4.6), 95) * env(T(4.6), .2, 1.6)))
    return master(reverb(x, 2.2, .42, 3.0, [(.41, .24, 900), (.83, .15, 520), (1.37, .09, 320)]), 3.2, fade=.7)


def shockwave():
    seed(150)
    d = 3.0
    x = mix(d, (0, .8, blast(2.4, 6000, 130, .1, .5)), (0, 1.0, sub(70, 25, .3, .8, 2.6)), (.02, .7, whoosh(1.5, 1800, 130, .06, .8, 1.2)))
    return master(reverb(x, 1.8, .4, 2.0, [(.33, .2, 700), (.7, .1, 400)]), 2.4, fade=.5)


def crater():
    seed(160)
    x = mix(4.6, (0, 1, click(.02, 900, 9000)), (0, 1.3, thump(150, 32, .07, .4, 1.4, 5)), (0, 1.1, blast(3, 8000, 110, .14, .7)),
            (.004, 1.2, sub(80, 22, .35, 1.1, 3.6, 2.4)), (.08, .62, rocks(4.2, 210, 140, 3000, .28, 2.0)),
            (.5, .3, rocks(3.8, 60, 90, 900, .35, 3.0)), (.1, .5, lp(brown(4.2), 120) * env(T(4.2), .1, 1.3)))
    return master(reverb(x, 1.9, .36, 2.6, [(.36, .2, 800), (.8, .12, 450)]), 3.0, fade=.6)


def whooshes(i):
    seed(170 + i)
    d = [.32, .38, .28][i]
    return master(reverb(whoosh(d, 260 + 60 * i, 2600 - 300 * i, .55, 1.1, 2.4), .4, .12, .3), 1.2, .8)


def barrage(i):
    seed(180 + i)
    x = mix(.42, (0, .5, whoosh(.09, 900, 3800, .85, 1, 2)), (.055, .8, click(.009)), (.055, 1.1, thump(230 - 14 * i, 68, .02, .055, .2, 3)),
            (.056, .5, crack(.12, 1.15)), (.057, .6, blast(.3, 7000, 170, .025, .07)))
    return master(reverb(x, .5, .14, .35), 2.3)


def dot_blast(i):
    seed(190 + i)
    k = i
    x = mix(2.6 + k * .5, (0, .9, click(.016)), (0, 1.2, thump(200 - 26 * k, 48 - 6 * k, .05, .22 + .06 * k, 1.0, 4)),
            (0, 1.1, blast(2.0 + k * .4, 9000, 130, .09 + .03 * k, .4 + .13 * k)), (.003, 1.1, sub(90 - 10 * k, 30 - 2 * k, .2, .55 + .2 * k, 2.2)),
            (.06, .35, rocks(2.2, 110, 220, 3600, .25, 1.4)))
    return master(reverb(x, 1.4 + .3 * k, .34, 1.8, [(.3, .16, 900), (.62, .09, 500)]), 2.7, fade=.4)


def dash(i):
    seed(200 + i)
    x = mix(1.5, (0, 1.0, whoosh(.5, 5200, 240, .12, 1.4, 1.6)), (.0, .8, click(.01, 2500, 12000)), (.01, .7, thump(260, 60, .03, .08, .3)),
            (.02, .7, blast(.9, 5000, 150, .05, .16)), (.03, .4, sub(110, 40, .1, .25, .9)))
    return master(reverb(x, 1.1, .3, 1.2, [(.22, .12, 1600)]), 1.9)


def dash_cut():
    seed(210)
    d = 1.6
    t = T(d)
    ring = sum(g * np.sin(2 * np.pi * f * t * (1 - .01 * t)) * np.exp(-t / tau) for f, g, tau in
               [(2217, .5, .22), (3323, .42, .18), (4981, .3, .13), (7101, .2, .09), (9277, .12, .06)])
    x = mix(d, (0, .55, norm(ring * np.clip(t / .003, 0, 1))), (0, .7, whoosh(.22, 7800, 1900, .1, 2.2, 1.6)), (.01, .6, thump(160, 50, .03, .12, .5)),
            (0, .5, click(.008, 4000, 14000)))
    return master(reverb(x, 1.2, .32, 1.4), 1.5, .85)


def leap():
    seed(220)
    x = mix(2.6, (0, .8, click(.014)), (0, 1.1, thump(160, 40, .05, .2, .9, 4)), (0, .9, blast(1.6, 6000, 130, .08, .3)), (.03, .8, whoosh(1.1, 320, 2600, .25, .9, 1.4)),
            (.04, .3, rocks(1.8, 100, 300, 3600, .22)), (0, .8, sub(75, 30, .2, .4, 1.4)))
    return master(reverb(x, 1.2, .28, 1.4, [(.27, .12, 1000)]), 2.3, fade=.3)


def land():
    seed(225)
    x = mix(2.0, (0, .7, click(.014)), (0, 1.2, thump(130, 38, .05, .18, .8, 4)), (0, .8, blast(1.2, 3500, 130, .06, .22)), (.03, .5, rocks(1.7, 120, 220, 3000, .2, 1.4)))
    return master(reverb(x, .9, .24, 1.0), 2.2, fade=.3)


def charge_loop():
    """A pressure hum you feel more than hear. Pitched up in game as the charge builds."""
    seed(230)
    d = 5.0
    t = T(d)
    f = 55.0
    x = np.zeros_like(t)
    for h, g in [(1, 1), (2, .7), (3, .42), (4, .3), (5, .2), (7, .13), (9, .08)]:
        for det in (-.35, 0, .35):
            x += g * np.sin(2 * np.pi * (f * h + det * h) * t + rng.uniform(0, 6))
    trem = 1 + .22 * np.sin(2 * np.pi * 9 * t) + .1 * np.sin(2 * np.pi * 14.2 * t)
    air = bp(noise(d), 500, 2400) * (1 + .5 * np.sin(2 * np.pi * 9 * t + 1))
    arcs = np.zeros_like(t)
    for _ in range(46):
        i = int(rng.uniform(0, d - .06) * SR)
        g = noise(.05) * np.exp(-T(.05) / rng.uniform(.002, .012))
        arcs[i:i + len(g)] += bp(g, 2500, 11000) * rng.uniform(.2, 1)
    y = norm(lp(x * trem, 1400)) * .8 + norm(air) * .16 + norm(arcs) * .32 + norm(lp(brown(d), 70)) * .4
    return norm(loopable(sat(norm(y), 1.5), .6), .8)


def charge_level(i):
    seed(240 + i)
    d = 1.3
    t = T(d)
    base = [392, 523.25, 783.99][i]
    x = sum(g * np.sin(2 * np.pi * base * r * t) * np.exp(-t / tau) for r, g, tau in [(1, 1, .28), (2.003, .5, .2), (2.76, .35, .12), (5.4, .2, .06)])
    x = mix(d, (0, .7, norm(x)), (0, .75, thump(110 + 20 * i, 42, .05, .16, .6)), (0, .3, whoosh(.3, 500, 6000, .4, 1, 2)))
    return master(reverb(x, 1.2, .35, 1.2), 1.4, .85)


def wind_loop():
    seed(250)
    d = 6.0
    t = T(d)
    lfo = lambda f, p: .5 + .5 * np.sin(2 * np.pi * f * t + p)
    x = norm(bp(noise(d), 160, 620)) * (.5 + .5 * lfo(.5, 0)) + norm(bp(noise(d), 700, 1700)) * .5 * (.35 + .65 * lfo(1.0, 2)) + norm(hp(noise(d), 4200)) * .1
    x += .5 * norm(lp(brown(d), 110)) * (.6 + .4 * lfo(3, 1))
    return norm(loopable(x, .8), .85)


def sonic_boom():
    seed(260)
    # the pressure N-wave: two cracks ~90ms apart
    x = mix(3.6, (0, 1, click(.012, 800, 9000)), (0, 1.1, thump(140, 38, .04, .2, .9, 5)), (0, 1.0, blast(2.2, 7000, 110, .08, .4)),
            (.09, .85, click(.012, 700, 7000)), (.09, 1.0, thump(120, 34, .05, .25, 1.0, 5)), (.09, .85, blast(2.4, 5000, 110, .1, .5)), (.1, .9, sub(65, 24, .3, .8, 2.6)))
    return master(reverb(x, 2.4, .45, 2.8, [(.5, .26, 700), (1.05, .15, 380)]), 2.6, fade=.6)


def deflect(i):
    seed(270 + i)
    d = .7
    t = T(d)
    x = sum(g * np.sin(2 * np.pi * f * (1 + .03 * i) * t) * np.exp(-t / tau) for f, g, tau in [(1480, .6, .09), (2630, .8, .07), (4120, .5, .05), (6350, .3, .03)])
    x = mix(d, (0, .8, norm(x)), (0, .6, click(.006, 3000, 13000)), (0, .45, thump(240, 90, .02, .05, .2)))
    return master(reverb(x, .7, .22, .7), 1.4, .8)


def comma_stop():
    seed(280)
    # everything is sucked backwards into silence, then one enormous tick
    rise = whoosh(.75, 160, 4200, .97, .9, 3.5) + .5 * norm(sweep(.75, 40, 40, 1) * np.linspace(0, 1, int(.75 * SR)) ** 3)
    t = T(2.2)
    tick = norm(sum(g * np.sin(2 * np.pi * f * t) * np.exp(-t / tau) for f, g, tau in [(1050, 1, .02), (2480, .8, .012), (3900, .5, .008), (310, .7, .05)]))
    drone = norm(lp(sweep(3.6, 92, 41, .5) + .5 * sweep(3.6, 138, 61.5, .5), 400)) * env(T(3.6), .01, 1.3)
    x = mix(4.6, (0, .85, norm(rise)), (.75, 1.0, tick), (.75, .8, thump(100, 32, .1, .5, 1.4, 3)), (.76, .6, drone), (1.5, .3, tick), (2.25, .16, tick))
    return master(reverb(x, 3.0, .5, 2.4, dark=.7), 1.8, fade=.8)


def comma_loop():
    seed(285)
    d = 5.0
    t = T(d)
    x = norm(lp(brown(d), 90)) * .55
    for f in (82.4, 123.5, 164.8, 247.2):
        x += .16 * np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * (.7 + .3 * np.sin(2 * np.pi * .4 * t + f))
    x += .1 * norm(bp(noise(d), 2500, 6000)) * (.4 + .6 * np.sin(2 * np.pi * .2 * t) ** 2)
    body = loopable(x, 1.0)
    for k in range(4):
        i = int((k + .05) * SR)
        tt = T(.12)
        g = sum(a * np.sin(2 * np.pi * f * tt) * np.exp(-tt / tau) for f, a, tau in [(1050 if k % 2 == 0 else 880, .5, .014), (2480, .35, .008)])
        body[i:i + len(g)] += g
    return norm(body, .75)


def comma_resume():
    seed(290)
    x = mix(2.6, (0, .9, whoosh(.45, 3800, 180, .08, .9, 1.4)), (0, .9, click(.012)), (0, 1.0, thump(170, 38, .06, .25, 1.0, 4)), (0, .8, blast(1.6, 6000, 130, .08, .35)),
            (0, .6, norm(sweep(.5, 60, 420, .2)) * env(T(.5), .01, .12)))
    return master(reverb(x, 1.6, .36, 1.8, [(.3, .14, 900)]), 2.2, fade=.4)


def story_windup():
    seed(300)
    d = 3.9
    t = T(d)
    k = t / d
    # shepard-like rise + heartbeat + collapsing silence
    x = np.zeros_like(t)
    for o in range(5):
        f = 32.7 * 2 ** o * 2 ** (k * 1.6)
        g = np.exp(-((o + k * 1.6 - 2.4) ** 2) / 2.2)
        x += g * np.sin(2 * np.pi * np.cumsum(f) / SR)
        x += .5 * g * signal.sawtooth(2 * np.pi * np.cumsum(f * 1.004) / SR)
    x = norm(lp(x, 2600)) * (.12 + .88 * k ** 2.2)
    air = norm(moving_bp(noise(d), 220, 6500, .9, 1.3)) * k ** 3
    beat = np.zeros_like(t)
    at, gap = .1, .78
    while at < d - .3:
        for off, g in ((0, 1.0), (.16, .6)):
            b = thump(85, 38, .05, .1, .35, 2.5) * g
            i = int((at + off) * SR)
            m = min(len(b), len(beat) - i)
            if m > 0: beat[i:i + m] += b[:m]
        at += gap
        gap *= .82
    rumble = norm(lp(brown(d), 85)) * k ** 1.5
    y = x * .62 + air * .4 + norm(beat) * .75 + rumble * .55 + rocks(d, 40, 300, 3500, 1.5) * .12 * k
    cut = int((d - .16) * SR)          # a breath of nothing before the hit
    y[cut:] *= np.exp(-np.arange(len(y) - cut) / (SR * .012))
    return norm(sat(norm(y), 1.7), .9)


def story_release():
    seed(310)
    x = mix(8.5, (0, 1, click(.025, 700, 12000)), (0, 1.4, thump(260, 30, .08, .55, 2.0, 7)), (0, 1.0, crack(.4)), (0, 1.4, blast(6, 12000, 100, .26, 1.5)),
            (.004, 1.6, sub(110, 21, .5, 2.2, 7.0, 3.0)), (.12, .8, thump(110, 28, .1, .6, 2.0, 5)), (.13, .8, blast(5, 5000, 105, .24, 1.3)),
            (.31, .55, thump(90, 26, .12, .7, 2.0, 5)), (.2, .6, whoosh(3.4, 2400, 90, .05, .7, 1.0)), (.4, .42, rocks(7.4, 130, 120, 2800, .3, 2.2)),
            (.2, .7, lp(brown(8), 85) * env(T(8), .3, 2.6)))
    return master(reverb(x, 3.2, .48, 4.0, [(.55, .3, 800), (1.15, .2, 460), (1.95, .13, 300), (2.9, .08, 220)]), 3.6, fade=1.4)


def transform(on=True):
    seed(320 if on else 321)
    d = 2.4
    t = T(d)
    chord = [130.8, 196.0, 293.7, 440.0, 587.3] if on else [293.7, 220.0, 146.8, 110.0]
    x = np.zeros_like(t)
    for i, f in enumerate(chord):
        at = .05 + i * .07
        e = np.clip((t - at) / .02, 0, 1) * np.exp(-np.maximum(t - at, 0) / .6)
        x += e * (np.sin(2 * np.pi * f * t) + .4 * np.sin(4 * np.pi * f * t + .3) + .18 * np.sin(6 * np.pi * f * t))
    cloth = sum(np.roll(np.pad(norm(bp(noise(.09), 900, 6000) * np.hanning(int(.09 * SR))), (0, len(t) - int(.09 * SR))), int(a * SR)) * g
                for a, g in [(.02, .6), (.13, .8), (.26, .6), (.41, .9)])
    w = whoosh(.9, 220 if on else 3200, 3800 if on else 200, .75 if on else .2, .9, 2)
    x = mix(d + .4, (0, .5, norm(x)), (0, .4, cloth), (0, .7, w), (.68 if on else 0, .95, thump(150, 38, .06, .28, 1.1, 4)), (.68 if on else 0, .5, blast(1.2, 5000, 140, .07, .25)))
    return master(reverb(x, 1.8, .36, 1.8), 1.8, fade=.5)


def roar(i):
    seed(330 + i)
    d = 2.8
    t = T(d)
    base = 52 - 7 * i
    f = base * (1 + .35 * np.exp(-((t - .5) / .4) ** 2)) * (1 + .03 * lp(rng.standard_normal(len(t)), 9) * 20)
    ph = 2 * np.pi * np.cumsum(f) / SR
    glottal = signal.sawtooth(ph) + .7 * signal.sawtooth(ph * .5 + 1) + .5 * signal.sawtooth(ph * 1.503)
    glottal *= 1 + .6 * np.sin(2 * np.pi * 23 * t + 3 * np.sin(2 * np.pi * 3 * t))
    breath = noise(d) * (.35 + .3 * np.abs(np.sin(ph * .5)))
    ex = norm(glottal) + norm(breath) * .6
    y = np.zeros_like(t)
    for fc, bw, g in [(210, 90, 1), (480, 140, .9), (930, 220, .6), (1900, 500, .3), (3300, 900, .16)]:
        y += g * norm(bp(ex, fc - bw / 2, fc + bw / 2, 1))
    e = np.clip(t / .18, 0, 1) * np.clip((d - t) / 1.1, 0, 1) ** 1.3
    y = sat(norm(y) * 1.2, 2.8) * e + .5 * norm(lp(brown(d), 80)) * e
    return master(reverb(y, 2.4, .42, 2.4, [(.42, .18, 700)]), 2.2, fade=.6)


def boss_step(i):
    seed(340 + i)
    x = mix(1.6, (0, 1.2, thump(100 - 8 * i, 30, .06, .22, .9, 4)), (0, .6, blast(1.0, 1800, 110, .06, .2)), (.01, .8, sub(60, 26, .2, .35, 1.2)), (.03, .4, rocks(1.4, 90, 160, 1900, .2, 1.8)))
    return master(reverb(x, 1.1, .24, 1.0), 2.2, fade=.3)


def boss_death():
    seed(350)
    d = 5.5
    crackle = rocks(3.0, 180, 200, 4200, 1.2, 1.5)
    t = T(3.0)
    r = roar(1)[:int(3.0 * SR)]
    r = np.pad(r, (0, max(0, int(3.0 * SR) - len(r))))
    x = mix(d + 1, (0, .6, r * np.linspace(1, .2, len(r))), (0, .5, crackle * (t / 3) ** 1.2), (0, .5, whoosh(2.95, 140, 5200, .97, .8, 3)),
            (2.95, 1.4, thump(200, 28, .08, .5, 1.8, 6)), (2.95, 1.4, blast(3.2, 11000, 105, .2, 1.0)), (2.95, 1.4, sub(95, 22, .45, 1.6, 3.4, 2.6)), (3.05, .5, rocks(3.2, 170, 150, 3400, .3, 1.8)))
    return master(reverb(x, 2.6, .42, 3.0, [(.52, .18, 600)]), 2.8, fade=1.0)


def type_key(i):
    seed(360 + i)
    d = .16
    t = T(d)
    x = mix(d, (0, .8, click(.005, 2200, 9000)), (.001, .7, norm(np.sin(2 * np.pi * (340 + 40 * i) * t) * np.exp(-t / .012))), (.045, .3, click(.004, 1500, 6000)))
    return master(reverb(x, .25, .1, .12), 1.4, .7)


def ready():
    seed(370)
    d = .8
    t = T(d)
    x = sum(g * np.sin(2 * np.pi * f * t) * np.exp(-t / tau) for f, g, tau in [(880, .7, .16), (1318.5, .5, .2), (2637, .14, .08)])
    return master(reverb(norm(x * np.clip(t / .004, 0, 1)), .9, .28, .8), 1.1, .55)


def denied():
    seed(371)
    t = T(.22)
    x = (np.sin(2 * np.pi * 130 * t) + .5 * np.sin(2 * np.pi * 196 * t)) * np.exp(-t / .05)
    return master(mix(.3, (0, .8, x), (0, .4, click(.006, 900, 4000)), (.07, .6, x)), 1.4, .55)


# name -> (generator, sounds.json options)
S = {}


def add(event, fns, subtitle, dist=16, stream=False, vol=1.0):
    S[event] = dict(fns=fns, subtitle=subtitle, dist=dist, stream=stream, vol=vol)


add("punch.light", [lambda i=i: punch_light(i) for i in range(3)], "Jab lands", 24)
add("punch.heavy", [lambda i=i: punch_heavy(i) for i in range(3)], "One punch lands", 64)
add("period.charge", [charge_loop], "Pressure builds", 24)
add("period.level", [lambda i=i: charge_level(i) for i in range(3)], "Pressure peaks", 32)
add("period.release", [period_release], "Air tears open", 160)
add("shockwave", [shockwave], "Shockwave passes", 128)
add("crater", [crater], "Ground gives way", 128)
add("whoosh", [lambda i=i: whooshes(i) for i in range(3)], "Air rushes", 24)
add("ellipsis.hit", [lambda i=i: barrage(i) for i in range(4)], "Fists blur", 32)
add("ellipsis.dot1", [lambda: dot_blast(0)], "First dot", 96)
add("ellipsis.dot2", [lambda: dot_blast(1)], "Second dot", 112)
add("ellipsis.dot3", [lambda: dot_blast(2)], "Third dot", 128)
add("dash", [lambda i=i: dash(i) for i in range(2)], "Someone vanishes", 48)
add("dash.cut", [dash_cut], "Line is drawn", 48)
add("leap", [leap], "Ground kicks back", 64)
add("land", [land], "Heavy landing", 48)
add("wind", [wind_loop], "Wind howls", 16)
add("sonic_boom", [sonic_boom], "Sonic boom", 160)
add("deflect", [lambda i=i: deflect(i) for i in range(2)], "Attack does nothing", 24)
add("comma.stop", [comma_stop], "Time holds its breath", 64)
add("comma.loop", [comma_loop], "Stillness", 16)
add("comma.resume", [comma_resume], "Time exhales", 64)
add("story.windup", [story_windup], "The sentence is ending", 96)
add("story.release", [story_release], "End of story", 256)
add("transform", [lambda: transform(True)], "Suit writes itself", 32)
add("revert", [lambda: transform(False)], "Suit unravels", 24)
add("boss.roar", [lambda i=i: roar(i) for i in range(2)], "Run-On bellows", 96)
add("boss.step", [lambda i=i: boss_step(i) for i in range(2)], "Run-On stomps", 48)
add("boss.death", [boss_death], "Run-On is finally finished", 160)
add("ui.type", [lambda i=i: type_key(i) for i in range(3)], None)
add("ui.ready", [ready], None)
add("ui.denied", [denied], None)


def write(path, x):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
        wavfile.write(f.name, SR, (np.clip(x, -1, 1) * 32767).astype(np.int16))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f.name, "-ac", "1", "-c:a", "libvorbis", "-q:a", "5",
                    "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", path], check=True)
    os.unlink(f.name)


def main():
    only = sys.argv[1:]
    index, jobs = {}, []
    for event, o in S.items():
        names = []
        for i, fn in enumerate(o["fns"]):
            name = event.replace(".", "/") + (str(i + 1) if len(o["fns"]) > 1 else "")
            names.append(name)
            if not only or any(event.startswith(p) for p in only):
                jobs.append((name, fn()))
        e = {"sounds": [{"name": "fullstop:" + n, "attenuation_distance": o["dist"], "volume": o["vol"]} for n in names]}
        if o["subtitle"]:
            e["subtitle"] = "subtitles.fullstop." + event
        index[event] = e
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(lambda j: write(os.path.join(OUT, j[0] + ".ogg"), j[1]), jobs))
    with open(os.path.join(OUT, "..", "sounds.json"), "w") as f:
        json.dump(index, f, indent="\t")
        f.write("\n")
    for n, x in jobs:
        rms = 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)
        print(f"{n:22s} {len(x) / SR:5.2f}s peak {np.max(np.abs(x)):.2f} rms {rms:6.1f} dB")


if __name__ == "__main__":
    main()
