#!/usr/bin/env python3
"""Synthesises every sound in the mod. Needs numpy and ffmpeg (with libvorbis)."""
import json
import math
import os
import subprocess
import sys

import numpy as np

RATE = 44100
ROOT = os.path.join(os.path.dirname(__file__), "../src/main/resources/assets/crumplezone")
rng = np.random.default_rng(11)


def write(name, x, peak=0.9, quality=3):
    x = np.asarray(x, float)
    x = x / (np.max(np.abs(x)) + 1e-9) * peak
    path = os.path.join(ROOT, "sounds", name + ".ogg")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    pcm = (x * 32767).astype("<i2").tobytes()
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact",
                    "-c:a", "libvorbis", "-q:a", str(quality), path], input=pcm, check=True)


def curve(n, points):
    """Gain for every bin of an n-sample spectrum, from (Hz, dB) points."""
    f = np.fft.rfftfreq(n, 1 / RATE)
    p = np.array(points, float)
    return 10 ** (np.interp(np.log2(np.maximum(f, 1)), np.log2(p[:, 0]), p[:, 1]) / 20)


def shape(x, points):
    """Circular filtering, so that loops stay loops."""
    return np.fft.irfft(np.fft.rfft(x) * curve(len(x), points), len(x))


def hiss(n):
    return rng.standard_normal(n)


def t(seconds):
    return np.arange(int(seconds * RATE)) / RATE


def crossfade(x, seconds):
    """Turns a longer take into a seamless loop."""
    k = int(seconds * RATE)
    w = np.sqrt(np.linspace(0, 1, k))
    out = x[:-k].copy()
    out[:k] = out[:k] * w + x[-k:] * w[::-1]
    return out


# --- engines ------------------------------------------------------------------------------------------------------
# firing angles are in crank degrees over the 720 degree cycle
VOICES = [
    # a small three-cylinder that means well
    dict(fire=[0, 240, 480], red=6700, pipe=[(30, -14), (90, 0), (190, 3), (420, 0), (900, -4), (2200, -12), (6000, -30), (16000, -50)], rasp=0.22, noise=0.10, uneven=0.10, drive=1.6),
    # four-cylinder saloon
    dict(fire=[0, 180, 360, 540], red=6600, pipe=[(30, -12), (80, 2), (160, 3), (380, -1), (800, -5), (2000, -14), (6000, -32), (16000, -50)], rasp=0.16, noise=0.09, uneven=0.07, drive=1.5),
    # flat-plane eight with a loud exhaust
    dict(fire=[0, 90, 180, 270, 360, 450, 540, 630], red=7700, pipe=[(30, -12), (110, 0), (260, 4), (620, 5), (1300, 1), (3000, -7), (7000, -20), (16000, -40)], rasp=0.42, noise=0.10, uneven=0.12, drive=2.6),
    # lazy cross-plane pickup
    dict(fire=[0, 90, 270, 360, 450, 540, 630, 715], red=5600, pipe=[(25, -8), (60, 5), (130, 5), (320, 0), (800, -6), (2000, -14), (6000, -30), (16000, -50)], rasp=0.24, noise=0.09, uneven=0.16, drive=2.0),
    # diesel van: hard knock, little top end
    dict(fire=[0, 180, 360, 540], red=4500, pipe=[(25, -8), (70, 3), (150, 2), (400, -3), (1100, -3), (2400, -5), (5000, -18), (16000, -44)], rasp=0.12, noise=0.16, uneven=0.10, drive=1.4, knock=0.55),
    # big burbling muscle eight
    dict(fire=[0, 90, 270, 360, 450, 540, 630, 712], red=6300, pipe=[(25, -6), (55, 6), (120, 7), (300, 3), (700, -1), (1600, -8), (5000, -24), (16000, -46)], rasp=0.34, noise=0.10, uneven=0.24, drive=2.9),
]
AT = [0.13, 0.32, 0.62, 1.0]


def engine(v, frac):
    rpm = v["red"] * frac
    cycle = 120.0 / rpm
    cycles = max(6, int(round(1.5 / cycle)))
    n = int(round(cycles * cycle * RATE))
    # Half the tricks here are irregularity: no two power strokes are quite alike.
    x = np.zeros(n)
    knock = np.zeros(n)
    puff = np.zeros(n)
    each = 1 + v["uneven"] * rng.standard_normal(len(v["fire"]))
    width = 0.0011 + 0.0012 * (1 - frac)
    k = np.arange(int(RATE * 0.05)) / RATE
    pulse = (k / width) * np.exp(1 - k / width) - 0.42 * (k / (width * 3.1)) * np.exp(1 - k / (width * 3.1))
    tick = np.exp(-k / 0.0016) * np.sin(2 * math.pi * 2350 * k) + 0.6 * np.exp(-k / 0.0011) * np.sin(2 * math.pi * 3900 * k)
    burst = np.exp(-k / 0.006)
    for c in range(cycles):
        for i, a in enumerate(v["fire"]):
            at = (c + a / 720.0) * cycle * RATE + rng.standard_normal() * 0.00010 * RATE * (1.4 - frac)
            g = each[i] * (1 + 0.10 * rng.standard_normal())
            idx = (int(at) + np.arange(len(k))) % n
            x[idx] += pulse * g
            knock[idx] += tick * g * (0.7 + 0.6 * rng.random())
            puff[idx] += burst * g
    x = x - x.mean()
    x /= np.std(x) + 1e-9
    blow = shape(hiss(n), [(60, -20), (300, -4), (1200, 0), (4000, -6), (14000, -24)])
    blow = blow / np.std(blow) * puff / (puff.mean() + 1e-9)
    y = x + v["noise"] * blow * (0.6 + frac)
    y = shape(y, v["pipe"])
    y /= np.std(y) + 1e-9
    y = np.tanh(y * v["drive"] * (0.45 + 0.35 * frac)) + v["rasp"] * frac * np.tanh(3.2 * y) * 0.5
    # Valve gear and intake on top.
    whirr = np.zeros(n)
    for h, g in ((len(v["fire"]) * 2, 0.5), (len(v["fire"]) * 3, 0.3), (23, 0.25)):
        whirr += g * np.sin(2 * math.pi * h * np.arange(n) * cycles / n + rng.random() * 6)
    y += 0.05 * whirr + v.get("knock", 0.10) * 0.5 * knock / (np.std(knock) + 1e-9) * (1.15 - 0.6 * frac)
    y = shape(y, [(20, -30), (38, 0), (9000, 0), (15000, -18), (20000, -40)])
    return y


def grains(seconds, count, make, lean=2.0):
    out = np.zeros(int(seconds * RATE))
    for _ in range(count):
        at = int(rng.random() ** lean * seconds * 0.8 * RATE)
        g = make()
        e = min(len(out), at + len(g))
        out[at:e] += g[:e - at]
    return out


def clank(low, high, decay, partials=9):
    """Struck sheet metal: a handful of unrelated tones that die at their own pace."""
    k = t(decay * 5)
    base = low * (high / low) ** rng.random()
    out = np.zeros(len(k))
    for i in range(partials):
        f = base * (1 + i * (0.55 + 0.75 * rng.random()))
        if f < 15000:
            out += np.sin(2 * math.pi * f * k * (1 - 0.02 * k / k[-1]) + rng.random() * 6) * np.exp(-k / (decay * (0.35 + rng.random()) / (1 + 0.35 * i))) / (1 + 0.5 * i)
    return out * rng.random()


def thud(f0, f1, decay, seconds):
    k = t(seconds)
    f = f1 + (f0 - f1) * np.exp(-k / 0.03)
    return np.sin(2 * math.pi * np.cumsum(f) / RATE) * np.exp(-k / decay)


def crunch(seconds, decay, points):
    k = t(seconds)
    rough = np.abs(shape(hiss(len(k)), [(1, 0), (40, 0), (120, -14), (600, -50), (20000, -90)]))
    rough /= rough.max()
    return shape(hiss(len(k)), points) * (0.25 + rough) * np.exp(-k / decay)


def norm(x):
    return x / (np.max(np.abs(x)) + 1e-9)


def add(*parts):
    n = max(len(p) for p, _ in parts)
    out = np.zeros(n)
    for p, g in parts:
        out[:len(p)] += norm(p) * g
    return out


def fade(x, seconds=0.02):
    k = int(seconds * RATE)
    x = x.copy()
    x[-k:] *= np.linspace(1, 0, k)
    return x


def shatter(seconds, count, low, high, lean):
    def shard():
        k = t(0.02 + 0.10 * rng.random())
        f = low * (high / low) ** rng.random()
        return rng.random() ** 2 * np.sin(2 * math.pi * f * k + rng.random() * 6) * np.exp(-k / (0.004 + 0.022 * rng.random()))
    return grains(seconds, count, shard, lean)


METAL = [(60, -10), (200, 0), (900, 2), (2500, 1), (6000, -6), (14000, -22)]


def build():
    sounds = {}

    def sound(event, files, distance=32, volume=1.0, subtitle=None):
        sounds[event] = {"sounds": [{"name": "crumplezone:" + f, "volume": volume, "attenuation_distance": distance} for f in files]}
        if subtitle:
            sounds[event]["subtitle"] = "subtitles.crumplezone." + subtitle

    for v, voice in enumerate(VOICES):
        for i, frac in enumerate(AT):
            write(f"engine/{v}_{i}", engine(voice, frac), 0.80)
            sound(f"engine.{v}.{i}", [f"engine/{v}_{i}"], 64, subtitle="engine")

    # Tyres: rubber sings at a few unstable pitches.
    n = int(2.6 * RATE)
    k = np.arange(n) / RATE
    wob = np.cumsum(shape(hiss(n), [(1, 0), (6, 0), (20, -30), (100, -80), (20000, -140)]))
    wob = (wob - np.linspace(wob[0], wob[-1], n))
    wob /= np.max(np.abs(wob))
    y = np.zeros(n)
    for f, g in ((690, 1.0), (930, 0.7), (1380, 0.5), (2070, 0.32), (2790, 0.2)):
        am = 0.6 + 0.4 * norm(shape(hiss(n), [(1, 0), (14, 0), (60, -40), (20000, -120)]))
        y += g * am * np.sin(2 * math.pi * f * k + 9 * wob * f / 690 + rng.random() * 6)
    y = np.tanh(y * 0.8) + 0.5 * norm(shape(hiss(n), [(100, -30), (600, -6), (1500, 0), (4000, -8), (12000, -30)]))
    write("skid", crossfade(y, 0.4), 0.8)
    sound("skid", ["skid"], 48, subtitle="skid")

    y = shape(hiss(int(2.4 * RATE)), [(30, -10), (90, 0), (240, -3), (800, -14), (3000, -26), (12000, -50)])
    write("roll", crossfade(y, 0.4), 0.8)
    sound("roll", ["roll"], 24)

    y = norm(shape(hiss(int(2.4 * RATE)), [(60, -16), (300, -5), (1500, 0), (5000, -4), (14000, -20)])) * 0.5
    y += norm(grains(2.4, 900, lambda: np.exp(-t(0.012) / (0.001 + 0.003 * rng.random())) * np.sin(2 * math.pi * (700 + 3600 * rng.random()) * t(0.012)) * rng.random() ** 2, 1.0)[:len(y)]) * 0.9
    write("gravel", crossfade(y, 0.4), 0.8)
    sound("gravel", ["gravel"], 32)

    n = int(3.4 * RATE)
    gust = 0.75 + 0.25 * norm(shape(hiss(n), [(1, 0), (3, -6), (12, -40), (20000, -140)]))
    y = shape(hiss(n), [(40, -14), (200, -2), (600, 0), (1500, -8), (5000, -20), (14000, -40)]) * gust
    write("wind", crossfade(y, 0.6), 0.8)
    sound("wind", ["wind"], 16)

    n = int(2.2 * RATE)
    y = norm(shape(hiss(n), [(200, -24), (900, -6), (2200, 0), (4200, 2), (8000, -5), (15000, -20)]))
    chatter = 0.35 + 0.65 * np.abs(norm(shape(hiss(n), [(1, 0), (45, 0), (130, -18), (20000, -120)])))
    k = np.arange(n) / RATE
    for f in (1130, 1790, 2630, 3370, 4710):
        y += 0.32 * np.sin(2 * math.pi * f * k + 14 * wob[:n] + rng.random() * 6)
    write("scrape", crossfade(y * chatter, 0.35), 0.8)
    sound("scrape", ["scrape"], 48, subtitle="scrape")

    n = int(1.0 * RATE)
    k = np.arange(n) / RATE
    y = np.zeros(n)
    for f in (400, 503):
        for h in range(1, 14):
            y += np.sin(2 * math.pi * f * h * k + 0.7 * h) / h ** 0.75 * (1 if f * h < 5000 else 0.2)
    write("horn", np.tanh(y * 0.7), 0.7)
    sound("horn", ["horn"], 72, subtitle="horn")

    for i in range(3):
        write(f"crash/small_{i}", fade(add((thud(210, 95, 0.05, 0.4), 0.7), (crunch(0.4, 0.05, METAL), 0.8), (grains(0.4, 7, lambda: clank(350, 1500, 0.05), 3), 0.7))), 0.8)
        write(f"crash/medium_{i}", fade(add((thud(150, 58, 0.11, 0.9), 1.0), (crunch(0.9, 0.12, METAL), 1.0), (grains(0.9, 26, lambda: clank(180, 1100, 0.10), 3), 0.9), (crunch(0.9, 0.3, [(300, -30), (2000, -4), (6000, 0), (14000, -14)]), 0.25))), 0.9)
        write(f"crash/big_{i}", fade(add((np.tanh(3 * thud(110, 36, 0.22, 2.4)), 1.0), (np.tanh(4 * norm(crunch(2.4, 0.20, METAL))), 1.0), (grains(2.4, 85, lambda: clank(110, 900, 0.16), 3.2), 1.0),
                                         (shatter(2.4, 150, 2600, 9500, 2.2), 0.35), (grains(2.4, 16, lambda: clank(500, 2200, 0.12), 1.0), 0.35)), 0.2), 0.95)
    sound("crash.small", [f"crash/small_{i}" for i in range(3)], 32, subtitle="crash")
    sound("crash.medium", [f"crash/medium_{i}" for i in range(3)], 64, subtitle="crash")
    sound("crash.big", [f"crash/big_{i}" for i in range(3)], 128, subtitle="crash")

    write("thump", fade(add((thud(140, 60, 0.07, 0.4), 1.0), (crunch(0.4, 0.03, [(60, 0), (500, -4), (2000, -20), (12000, -50)]), 0.5), (grains(0.4, 3, lambda: clank(240, 600, 0.05), 3), 0.25))), 0.85)
    sound("thump", ["thump"], 32, subtitle="thump")
    for i in range(3):
        write(f"glass_{i}", fade(add((crunch(1.5, 0.035, [(300, -20), (2000, 0), (7000, 2), (15000, -10)]), 0.8), (shatter(1.5, 260, 2300, 11000, 2.6), 1.0))), 0.8)
    sound("glass", [f"glass_{i}" for i in range(3)], 48, subtitle="glass")
    write("burst", fade(add((thud(190, 60, 0.05, 0.9), 1.0), (crunch(0.9, 0.02, [(100, 0), (3000, 0), (12000, -12)]), 1.0), (shape(hiss(int(0.9 * RATE)), [(300, -24), (2500, -4), (7000, 0), (15000, -12)]) * np.exp(-t(0.9) / 0.22), 0.35))), 0.95)
    sound("burst", ["burst"], 72, subtitle="burst")
    for i in range(2):
        write(f"tear_{i}", fade(add((crunch(1.1, 0.20, [(150, -10), (900, 0), (3000, 3), (7000, -4), (14000, -18)]), 1.0), (grains(1.1, 18, lambda: clank(260, 1500, 0.13), 1.6), 0.9))), 0.85)
    sound("tear", [f"tear_{i}" for i in range(2)], 48, subtitle="tear")
    for i in range(3):
        write(f"backfire_{i}", fade(add((np.tanh(3 * thud(260 + 40 * i, 80, 0.035, 0.35)), 1.0), (crunch(0.35, 0.02, [(80, 0), (1500, 0), (5000, -10), (14000, -30)]), 0.8))), 0.8)
    sound("backfire", [f"backfire_{i}" for i in range(3)], 64, subtitle="backfire")

    k = t(1.0)
    churn = np.sin(2 * math.pi * 11 * k) ** 2
    whine = sum(np.sin(2 * math.pi * f * k * (1 + 0.02 * churn)) * g for f, g in ((310, 1.0), (620, 0.6), (930, 0.45), (1550, 0.25)))
    y = whine * (0.45 + 0.55 * churn) + 0.8 * norm(shape(hiss(len(k)), [(80, -6), (500, 0), (2500, -8), (12000, -30)])) * churn
    y *= np.minimum(1, (1.0 - k) / 0.25)
    write("starter", y, 0.6)
    sound("starter", ["starter"], 24, subtitle="starter")
    k = t(0.7)
    f = 60 * np.exp(-k / 0.4)
    y = norm(shape(np.sign(np.sin(2 * math.pi * np.cumsum(f) / RATE)), [(30, 0), (150, 0), (500, -14), (3000, -40), (16000, -70)])) * np.exp(-k / 0.22)
    write("shutdown", fade(add((y, 1.0), (grains(0.7, 3, lambda: clank(300, 700, 0.03), 0.7), 0.25))), 0.6)
    sound("shutdown", ["shutdown"], 24)
    write("shift", fade(add((thud(320, 150, 0.018, 0.16), 0.8), (grains(0.16, 3, lambda: clank(800, 2200, 0.012), 2), 0.7))), 0.6)
    sound("shift", ["shift"], 12)
    write("door/open", fade(add((grains(0.35, 5, lambda: clank(700, 2100, 0.02), 2.5), 1.0), (thud(200, 110, 0.03, 0.35), 0.5))), 0.6)
    write("door/close", fade(add((thud(135, 62, 0.075, 0.5), 1.0), (crunch(0.5, 0.025, [(80, 0), (700, -2), (3000, -16), (12000, -40)]), 0.6), (grains(0.5, 5, lambda: clank(500, 1500, 0.03), 3.5), 0.4))), 0.8)
    sound("door.open", ["door/open"], 24, subtitle="door")
    sound("door.close", ["door/close"], 32, subtitle="door")
    out = np.zeros(int(0.85 * RATE))
    for i in range(13):
        g = clank(1300, 2100, 0.014, 5) + 0.6 * crunch(0.05, 0.004, [(500, -10), (3000, 0), (12000, -8)])[:1] * 0
        at = int((0.02 + 0.052 * i + (0.10 if i > 6 else 0)) * RATE)
        out[at:at + len(g)] += norm(g)[:max(0, len(out) - at)] * (0.7 + 0.3 * rng.random())
    write("ratchet", fade(out), 0.6)
    sound("ratchet", ["ratchet"], 24, subtitle="ratchet")
    k = t(0.9)
    write("spray", shape(hiss(len(k)), [(400, -30), (3000, -4), (8000, 0), (16000, -6)]) * np.minimum(1, k / 0.04) * np.minimum(1, (0.9 - k) / 0.25), 0.5)
    sound("spray", ["spray"], 16, subtitle="spray")
    write("hiss", crossfade(shape(hiss(int(2 * RATE)), [(500, -30), (4000, -2), (9000, 0), (16000, -8)]), 0.3), 0.5)
    sound("hiss", ["hiss"], 16)
    write("indicator", fade(clank(1700, 1750, 0.006, 4) + 0.001 * hiss(int(0.006 * 5 * RATE))[:int(0.006 * 5 * RATE)], 0.005), 0.4)
    sound("indicator", ["indicator"], 6)

    with open(os.path.join(ROOT, "sounds.json"), "w") as f:
        json.dump(sounds, f, indent=2)
        f.write("\n")


if __name__ == "__main__":
    build()
    total = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(os.path.join(ROOT, "sounds")) for f in fs)
    print("sounds written,", total // 1024, "KiB")
    sys.exit(0)
