"""Synthesises every sound effect. Requires ffmpeg with libvorbis on the PATH."""
from __future__ import annotations

import math
import os
import subprocess
from concurrent.futures import ProcessPoolExecutor

import numpy as np

from common import ASSETS, write_json

RATE = 44100


def silence(seconds):
    return np.zeros(int(seconds * RATE))


def time(seconds):
    return np.arange(int(seconds * RATE)) / RATE


def add(track, sound, at, gain=1.0):
    start = int(at * RATE)
    end = min(start + len(sound), len(track))
    if end > start:
        track[start:end] += sound[: end - start] * gain
    return track


def band(rng, seconds, low, high):
    """Noise limited to a frequency band; periodic over its length, so it loops without a click."""
    n = int(seconds * RATE)
    spectrum = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / RATE)
    shape = 1 / (1 + (low / np.maximum(f, 1)) ** 6) / (1 + (f / high) ** 6)
    out = np.fft.irfft(spectrum * shape, n)
    return out / np.abs(out).max()


def struck(freq, seconds, partials, decay):
    t = time(seconds)
    out = sum(a * np.sin(math.tau * freq * r * t + i) * np.exp(-t * decay * (1 + 0.55 * i)) for i, (r, a) in enumerate(partials))
    return out * np.minimum(t * 3000, 1)


COIN = [(1, 1), (1.51, 0.7), (2.32, 0.55), (3.17, 0.42), (4.06, 0.25)]
BELL = [(0.5, 0.25), (1, 1), (2.0, 0.5), (2.76, 0.35), (4.1, 0.16), (5.4, 0.1)]


def clink(freq, seconds=0.35, decay=17):
    rng = np.random.default_rng(int(freq))
    out = struck(freq, seconds, COIN, decay)
    n = int(0.004 * RATE)
    out[:n] += band(rng, 0.004, 3000, 14000) * 0.8 * np.linspace(1, 0, n)
    return out


def coin_drop(i):
    out = silence(0.5)
    base = (3150, 3650, 2820, 4050)[i]
    add(out, clink(base), 0)
    add(out, clink(base * 1.13, 0.2, 30), 0.055 + 0.01 * i, 0.45)
    add(out, clink(base * 0.94, 0.15, 40), 0.10 + 0.01 * i, 0.25)
    return out


def coin_insert():
    rng = np.random.default_rng(5)
    out = silence(0.7)
    t = time(0.16)
    add(out, band(rng, 0.16, 2200, 9000) * np.sin(t / 0.16 * math.pi) ** 2, 0, 0.35)
    add(out, clink(3400, 0.25, 26), 0.13, 0.8)
    add(out, clink(2500, 0.3, 20), 0.24, 0.6)
    add(out, struck(180, 0.12, [(1, 1), (2.3, 0.5)], 40), 0.26, 0.7)
    add(out, clink(2900, 0.3, 20), 0.36, 0.35)
    return out


def payout():
    rng = np.random.default_rng(6)
    out = silence(2.0)
    at = 0.0
    while at < 1.55:
        add(out, clink(rng.uniform(2500, 4600), 0.35, rng.uniform(13, 24)), at, rng.uniform(0.4, 1) * (1 - 0.35 * at))
        at += rng.uniform(0.018, 0.075)
    return out


def button():
    rng = np.random.default_rng(7)
    out = silence(0.12)
    add(out, band(rng, 0.01, 1200, 7000) * np.linspace(1, 0, int(0.01 * RATE)), 0)
    add(out, struck(620, 0.06, [(1, 1), (2.7, 0.4)], 90), 0, 0.7)
    add(out, band(rng, 0.008, 1500, 9000) * np.linspace(1, 0, int(0.008 * RATE)), 0.055, 0.45)
    return out


def denied():
    t = time(0.32)
    wave = sum(np.sin(math.tau * 132 * k * t) / k for k in (1, 3, 5, 7)) + sum(np.sin(math.tau * 139 * k * t) / k for k in (1, 3, 5))
    gate = ((t < 0.12) | (t > 0.17)).astype(float)
    return wave * np.convolve(gate, np.ones(200) / 200, "same") * np.exp(-t * 3)


def lever():
    rng = np.random.default_rng(8)
    out = silence(0.75)
    for i in range(7):
        add(out, struck(900 + i * 45, 0.05, [(1, 1), (2.4, 0.6), (3.9, 0.4)], 80), 0.02 + i * 0.033, 0.35 + i * 0.05)
    add(out, struck(95, 0.3, [(1, 1), (1.7, 0.6), (3.1, 0.35)], 18), 0.27, 1.3)
    add(out, band(rng, 0.05, 400, 4000) * np.linspace(1, 0, int(0.05 * RATE)) ** 2, 0.27, 0.8)
    t = time(0.35)
    add(out, np.sin(math.tau * (240 * t + 260 * t * t)) * np.exp(-t * 9) * np.sin(math.tau * 31 * t) ** 2, 0.36, 0.35)
    return out


def reel_loop():
    rng = np.random.default_rng(9)
    seconds = 1.0
    t = time(seconds)
    out = band(rng, seconds, 120, 900) * 0.28 + np.sin(math.tau * 88 * t) * 0.16 + np.sin(math.tau * 176 * t) * 0.09
    for i in range(24):
        tick = struck(1500 + (i % 3) * 170, 0.03, [(1, 1), (2.2, 0.6)], 130)
        out += np.roll(np.pad(tick, (0, len(out) - len(tick))), int(i / 24 * len(out))) * 0.42
    return out


def reel_stop(i):
    rng = np.random.default_rng(20 + i)
    out = silence(0.3)
    add(out, struck(128 + 14 * i, 0.25, [(1, 1), (1.9, 0.6), (3.2, 0.3)], 24), 0, 1.0)
    add(out, band(rng, 0.03, 700, 5000) * np.linspace(1, 0, int(0.03 * RATE)) ** 2, 0, 0.7)
    add(out, struck(1250 + 120 * i, 0.08, [(1, 1), (2.6, 0.5)], 55), 0.012, 0.3)
    return out


def note(semitones):
    return 523.25 * 2 ** (semitones / 12)


def melody(length, notes, decay=6.0, sparkle=0.0, seed=1):
    rng = np.random.default_rng(seed)
    out = silence(length)
    for at, semitones, gain in notes:
        add(out, struck(note(semitones), min(1.4, length - at), BELL, decay), at, gain)
    for _ in range(int(sparkle * length)):
        at = rng.uniform(0.1, length - 0.35)
        add(out, clink(rng.uniform(3500, 6200), 0.3, 22), at, rng.uniform(0.05, 0.16))
    return out


def win_small():
    return melody(1.2, [(0, 0, 0.8), (0.09, 4, 0.8), (0.18, 7, 0.85), (0.27, 12, 1.0)], 6)


def win_big():
    line = [0, 4, 7, 12, 7, 12, 16, 12, 16, 19, 24]
    notes = [(i * 0.11, s, 0.8) for i, s in enumerate(line)] + [(1.32, s, 0.7) for s in (12, 16, 19, 24)]
    return melody(2.8, notes, 4.2, 14, 2)


def jackpot():
    notes = []
    for bar, chord in enumerate(((0, 4, 7, 12), (5, 9, 12, 17), (7, 11, 14, 19), (12, 16, 19, 24))):
        for i in range(8):
            notes.append((bar * 0.72 + i * 0.09, chord[i % 4] + (12 if i > 3 else 0), 0.6))
        notes += [(bar * 0.72, s - 12, 0.45) for s in chord[:3]]
    notes += [(2.95, s, 0.65) for s in (0, 12, 16, 19, 24)] + [(3.2 + i * 0.075, 24 + (i % 2) * 4, 0.42 * (1 - i / 26)) for i in range(22)]
    out = melody(5.6, notes, 3.4, 34, 3)
    return out


def bell_call():
    return melody(1.3, [(0, 9, 0.9), (0.28, 9, 0.9)], 5)


def chip(i):
    rng = np.random.default_rng(30 + i)
    out = silence(0.16)
    for at, gain in ((0, 1.0), (0.028 + 0.008 * i, 0.5), (0.052 + 0.01 * i, 0.22)):
        add(out, struck(2050 + 230 * i, 0.05, [(1, 1), (1.62, 0.7), (2.9, 0.35)], 110), at, gain)
        add(out, band(rng, 0.006, 1500, 8000) * np.linspace(1, 0, int(0.006 * RATE)), at, gain * 0.5)
    return out


def ball_loop():
    rng = np.random.default_rng(40)
    t = time(1.5)
    roll = band(rng, 1.5, 500, 3200) * (0.7 + 0.3 * np.sin(math.tau * 2 * t)) + band(rng, 1.5, 90, 350) * 0.5
    return roll


def ball_bounce(i):
    out = silence(0.18)
    base = (1700, 2050, 1450)[i]
    add(out, struck(base, 0.12, [(1, 1), (2.1, 0.55), (3.4, 0.4)], 60), 0)
    add(out, struck(310 + 40 * i, 0.1, [(1, 1), (1.8, 0.4)], 45), 0, 0.6)
    return out


def pusher_loop():
    rng = np.random.default_rng(41)
    t = time(2.0)
    hum = sum(np.sin(math.tau * f * t + p) * a for f, p, a in ((50, 0, 0.5), (100, 1, 0.42), (150, 2, 0.2), (300, 0.5, 0.1), (450, 0.2, 0.05)))
    return hum * (0.85 + 0.15 * np.sin(math.tau * 6 * t)) + band(rng, 2.0, 200, 1100) * 0.16


def prize():
    return melody(1.5, [(i * 0.06, s, 0.6) for i, s in enumerate((12, 16, 19, 24, 28, 31))], 5, 10, 4)


SOUNDS = {
    "coin_insert": (coin_insert, 1, "Coin inserted"),
    "coin_drop": (coin_drop, 4, "Coin clinks"),
    "payout": (payout, 1, "Coins pour out"),
    "button": (button, 1, "Button clicks"),
    "denied": (denied, 1, "Machine buzzes"),
    "lever": (lever, 1, "Slot lever pulled"),
    "reel_spin": (reel_loop, 1, "Reels spin"),
    "reel_stop": (reel_stop, 2, "Reel stops"),
    "win_small": (win_small, 1, "Winning chime"),
    "win_big": (win_big, 1, "Big win"),
    "jackpot": (jackpot, 1, "Jackpot!"),
    "chip_place": (chip, 2, "Chip placed"),
    "no_more_bets": (bell_call, 1, "No more bets"),
    "ball_roll": (ball_loop, 1, "Roulette ball rolls"),
    "ball_bounce": (ball_bounce, 3, "Roulette ball bounces"),
    "pusher_motor": (pusher_loop, 1, "Coin pusher hums"),
    "prize": (prize, 1, "Prize collected"),
}
LOOPS = {"reel_spin", "ball_roll", "pusher_motor"}


def render(name, index):
    function, count, _ = SOUNDS[name]
    data = function(index) if count > 1 else function()
    if name not in LOOPS:
        fade = min(int(0.02 * RATE), len(data))
        data[-fade:] *= np.linspace(1, 0, fade)
    data = data / np.abs(data).max() * 0.86
    file = f"{name}_{index + 1}" if count > 1 else name
    target = ASSETS / f"sounds/{file}.ogg"
    target.parent.mkdir(parents=True, exist_ok=True)
    pcm = (data * 32767).astype("<i2").tobytes()
    # bitexact output keeps regenerated files identical between runs.
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-c:a", "libvorbis", "-q:a", "4",
                    "-fflags", "+bitexact", "-flags:a", "+bitexact", str(target)], input=pcm, check=True)
    return file


def generate():
    jobs = [(name, i) for name, (_, count, _) in SOUNDS.items() for i in range(count)]
    with ProcessPoolExecutor(max_workers=min(os.cpu_count() or 1, 4)) as pool:
        list(pool.map(render, *zip(*jobs)))
    index = {}
    for name, (_, count, _) in SOUNDS.items():
        files = [f"casinocraft:{name}_{i + 1}" for i in range(count)] if count > 1 else [f"casinocraft:{name}"]
        index[name] = {"subtitle": f"subtitles.casinocraft.{name}", "sounds": files}
    write_json(ASSETS / "sounds.json", index)


if __name__ == "__main__":
    generate()
