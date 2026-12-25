#!/usr/bin/env python3
"""Synthesises every ArcadeCraft sound effect from scratch and writes OGG files plus sounds.json.

Requires numpy and an ffmpeg build with libvorbis. Output is mono so Minecraft can position it.
"""
import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np

RATE = 44100
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "main", "resources", "assets", "arcadecraft")
rng = np.random.default_rng(20)


# --- synthesis primitives -------------------------------------------------------------------------

def t(seconds):
    return np.arange(int(RATE * seconds)) / RATE


def sweep(seconds, start, end, shape="sine", curve=1.0, duty=0.5):
    """Oscillator gliding from start to end Hz."""
    x = np.linspace(0, 1, int(RATE * seconds), endpoint=False) ** curve
    phase = np.cumsum(start * (end / start) ** x) / RATE
    frac = phase % 1.0
    if shape == "square":
        return np.where(frac < duty, 1.0, -1.0)
    if shape == "triangle":
        return 4 * np.abs(frac - 0.5) - 1
    if shape == "saw":
        return 2 * frac - 1
    return np.sin(2 * np.pi * phase)


def tone(seconds, freq, shape="sine", duty=0.5):
    return sweep(seconds, freq, freq, shape, duty=duty)


def noise(seconds):
    return rng.uniform(-1, 1, int(RATE * seconds))


def filtered(signal, low=None, high=None):
    """Zero-phase FFT filter with soft edges."""
    spectrum = np.fft.rfft(signal)
    freqs = np.fft.rfftfreq(len(signal), 1 / RATE)
    if low:
        spectrum *= 1 / (1 + (low / np.maximum(freqs, 1)) ** 4)
    if high:
        spectrum *= 1 / (1 + (freqs / high) ** 4)
    return np.fft.irfft(spectrum, len(signal))


def decay(signal, rate, attack=0.002):
    x = np.arange(len(signal)) / RATE
    return signal * np.exp(-x * rate) * np.minimum(1, x / attack)


def fade(signal, attack=0.005, release=0.02):
    n = len(signal)
    x = np.arange(n) / RATE
    return signal * np.minimum(1, x / attack) * np.minimum(1, (n / RATE - x) / release)


def mix(*parts):
    """Each part is (offset seconds, gain, signal)."""
    length = max(int(o * RATE) + len(s) for o, _, s in parts)
    out = np.zeros(length)
    for offset, gain, signal in parts:
        start = int(offset * RATE)
        out[start:start + len(signal)] += gain * signal
    return out


def room(signal, amount=0.18, delay=0.031, repeats=4):
    """Tiny multi-tap reverb that takes the digital edge off."""
    parts = [(0, 1.0, signal)]
    for i in range(1, repeats + 1):
        parts.append((delay * i * (1 + 0.13 * i), amount * 0.6 ** (i - 1), filtered(signal, high=5200 / i)))
    return mix(*parts)


def crush(signal, bits=5, hold=3):
    """Lo-fi chip character for the cabinet games."""
    held = np.repeat(signal[::hold], hold)[:len(signal)]
    steps = 2 ** (bits - 1)
    return np.round(held * steps) / steps


def bell(freq, seconds=0.9, bright=1.0):
    parts = [(1.0, 1.0, 5), (2.0, 0.5 * bright, 7), (3.01, 0.32 * bright, 9), (4.17, 0.2 * bright, 13), (5.43, 0.12 * bright, 18)]
    return sum(g * decay(tone(seconds, freq * r), d) for r, g, d in parts)


def chip(notes, step, shape="square", duty=0.25, rate=9, gate=1.6):
    parts = []
    for i, freq in enumerate(notes):
        if freq:
            parts.append((i * step, 1.0, fade(decay(tone(step * gate, freq, shape, duty), rate))))
    return mix(*parts)


NOTE = {name: 440 * 2 ** ((i - 9) / 12) for i, name in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}


def n(name, octave=4):
    return NOTE[name] * 2 ** (octave - 4)


def thump(freq=90, seconds=0.3, punch=2.5, rate=16):
    return decay(sweep(seconds, freq * punch, freq, curve=0.35), rate, 0.001)


# --- the sound set --------------------------------------------------------------------------------

def rubber_squeak(base, seconds=0.24):
    x = t(seconds)
    bend = base * (1 + 0.55 * np.sin(np.pi * np.minimum(1, x / seconds * 1.15)))
    phase = np.cumsum(bend) / RATE
    body = np.sin(2 * np.pi * phase) + 0.45 * np.sin(4 * np.pi * phase) + 0.25 * np.sin(6 * np.pi * phase)
    return fade(body, 0.012, 0.07) + 0.12 * fade(filtered(noise(seconds), 2500, 7000), 0.01, 0.08)


def ball_bounce(pitch):
    ring = decay(tone(0.28, 210 * pitch), 22) + 0.5 * decay(tone(0.28, 388 * pitch), 30)
    return room(mix((0, 1.0, thump(82 * pitch, 0.28, 2.2, 18)), (0, 0.45, ring), (0, 0.35, decay(filtered(noise(0.05), 300, 2600), 90))), 0.22)


def mole_bonk(pitch):
    return mix((0, 0.9, thump(130 * pitch, 0.2, 3.0, 20)), (0, 0.6, decay(filtered(noise(0.06), 500, 3500), 70)),
               (0.02, 0.5, rubber_squeak(620 * pitch, 0.2)))


def explosion(seconds=0.55, high=1800):
    body = filtered(noise(seconds), 40, high)
    return decay(body, 7) + 0.8 * thump(58, seconds, 3, 9)


def ticket_chatter():
    parts = []
    for i in range(3):
        parts.append((i * 0.028, 1.0, decay(filtered(noise(0.03), 1800, 8000), 160) + 0.4 * decay(tone(0.03, 940), 130)))
    return mix(*parts)


def motor():
    seconds = 1.0
    x = t(seconds)
    wobble = 1 + 0.02 * np.sin(2 * np.pi * 6 * x)
    phase = np.cumsum(96 * wobble) / RATE
    hum = 0.6 * np.sin(2 * np.pi * phase) + 0.35 * np.sin(4 * np.pi * phase) + 0.2 * (2 * ((phase * 3) % 1) - 1)
    gears = filtered(noise(seconds), 900, 3200) * (0.55 + 0.45 * np.sign(np.sin(2 * np.pi * 48 * x)))
    loop = filtered(hum, 60, 1400) + 0.25 * gears
    # Cross-fade the ends so the loop is seamless.
    k = int(0.05 * RATE)
    ramp = np.linspace(0, 1, k)
    head = loop[:k] * ramp + loop[-k:] * (1 - ramp)
    return np.concatenate([head, loop[k:-k]])


def servo(start, end, seconds):
    return fade(0.6 * sweep(seconds, start, end, "saw") + 0.4 * sweep(seconds, start * 2.02, end * 2.02, "triangle"), 0.02, 0.05)


def metal(freqs, rate, seconds=0.5):
    return sum(decay(tone(seconds, f), rate * (1 + 0.25 * i)) / (1 + 0.5 * i) for i, f in enumerate(freqs))


SOUNDS = {
    # shared
    "coin_insert": (["Coin inserted"], lambda: room(mix((0, 0.8, bell(1760, 0.4, 0.8)), (0.07, 1.0, bell(2349, 0.7, 0.9)), (0.0, 0.4, decay(filtered(noise(0.05), 3000, 9000), 90))))),
    "button_click": (["Button clicks"], lambda: mix((0, 1.0, decay(filtered(noise(0.03), 900, 5200), 170)), (0, 0.6, decay(tone(0.05, 310), 90)), (0.045, 0.45, decay(filtered(noise(0.02), 1500, 6000), 220)))),
    "denied": (["Machine buzzes"], lambda: fade(filtered(mix((0, 1, tone(0.13, 150, "square")), (0.17, 1, tone(0.2, 120, "square"))), high=2200))),
    "game_start": (["Game starts"], lambda: room(chip([n("C", 5), n("E", 5), n("G", 5), n("C", 6), n("G", 5), n("C", 6)], 0.085))),
    "countdown": (["Countdown beeps"], lambda: room(fade(decay(tone(0.22, 660, "square", 0.3), 9)), 0.12)),
    "countdown_go": (["Countdown ends"], lambda: room(fade(decay(tone(0.5, 1320, "square", 0.3), 5)), 0.15)),
    "time_up": (["Buzzer sounds"], lambda: room(fade(filtered(tone(0.9, 233, "saw") + tone(0.9, 311, "saw") + 0.7 * tone(0.9, 185, "square"), high=2600), 0.01, 0.12))),
    "fanfare": (["Fanfare plays"], lambda: room(mix(*[(i * 0.12, 1.0, decay(tone(0.5 if i < 5 else 1.1, f, "triangle") + 0.35 * tone(0.5 if i < 5 else 1.1, f * 2, "square", 0.25), 5 if i < 5 else 3)) for i, f in enumerate([n("G", 4), n("C", 5), n("E", 5), n("G", 5), n("E", 5), n("C", 6)])], (0.6, 0.6, decay(tone(1.1, n("E", 5), "triangle"), 3)), (0.6, 0.6, decay(tone(1.1, n("G", 5), "triangle"), 3))), 0.25)),
    "ticket_print": (["Ticket prints"], ticket_chatter),
    "ticket_tear": (["Tickets torn off"], lambda: fade(filtered(noise(0.26), 1400, 9000) * np.linspace(0.4, 1, int(RATE * 0.26)) * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 70 * t(0.26)))), 0.004, 0.05)),
    # cabinet
    "cabinet_move": (["Menu blips"], lambda: crush(fade(decay(tone(0.07, 880, "square", 0.25), 25)))),
    "cabinet_select": (["Menu confirms"], lambda: crush(chip([n("E", 5), n("B", 5)], 0.06, rate=12))),
    "cabinet_shoot": (["Laser fires"], lambda: crush(decay(sweep(0.16, 1900, 320, "square", 0.6, 0.3), 14))),
    "cabinet_explode": (["Enemy explodes"], lambda: crush(decay(filtered(noise(0.32), 60, 3200), 11) + 0.5 * thump(70, 0.32, 3, 12), 5, 6)),
    "cabinet_hit": (["Hull rings"], lambda: crush(decay(sweep(0.12, 520, 240, "square"), 20))),
    "cabinet_player_hit": (["Player hit"], lambda: crush(mix((0, 1, decay(sweep(0.6, 700, 60, "saw", 0.7), 5)), (0, 0.8, decay(filtered(noise(0.6), 80, 2500), 6))), 5, 4)),
    "cabinet_power_up": (["Power-up collected"], lambda: crush(chip([n("C", 5), n("E", 5), n("G", 5), n("B", 5), n("D", 6)], 0.045, rate=10), 6)),
    "cabinet_level_up": (["Level cleared"], lambda: crush(chip([n("G", 4), n("C", 5), n("E", 5), n("G", 5), n("C", 6), n("E", 6)], 0.075, rate=7), 6)),
    "cabinet_bounce": (["Ball bounces"], lambda: crush(decay(tone(0.07, 440, "square", 0.4), 30))),
    "cabinet_brick": (["Brick breaks"], lambda: crush(decay(tone(0.1, 740, "square", 0.25), 22) + 0.35 * decay(filtered(noise(0.1), 1500, 7000), 45))),
    "cabinet_eat": (["Creeper munches"], lambda: crush(mix((0, 1, decay(sweep(0.07, 300, 620, "square"), 14)), (0.07, 1, decay(sweep(0.09, 420, 900, "square"), 14))))),
    "cabinet_jump": (["Cart jumps"], lambda: crush(decay(sweep(0.2, 260, 780, "square", 0.7, 0.35), 9))),
    "cabinet_coin": (["Gem collected"], lambda: crush(mix((0, 1, decay(tone(0.06, n("B", 5), "square", 0.3), 10)), (0.05, 1, decay(tone(0.22, n("E", 6), "square", 0.3), 10))), 6)),
    "cabinet_bonus": (["Bonus appears"], lambda: crush(chip([n("A", 5), n("E", 6), n("A", 5), n("E", 6)], 0.05, rate=8), 6)),
    "cabinet_game_over": (["Game over"], lambda: crush(chip([n("G", 4), n("F#", 4), n("F", 4), n("E", 4), 0, n("C", 3)], 0.15, "square", 0.4, 4, 1.4), 6)),
    # whack-a-mole
    "mole_pop": (["Mole pops up"], lambda: mix((0, 1, decay(sweep(0.09, 240, 720, "sine", 0.6), 14)), (0, 0.3, decay(filtered(noise(0.04), 600, 3000), 90)))),
    "mole_hit": (["Mole bonked"], [lambda: mole_bonk(1.0), lambda: mole_bonk(1.12), lambda: mole_bonk(0.9)]),
    "mole_gold": (["Golden mole bonked"], lambda: room(mix((0, 0.8, mole_bonk(1.2)), (0.05, 0.7, bell(n("E", 6), 0.8)), (0.11, 0.7, bell(n("B", 6), 0.8))))),
    "mole_clang": (["Helmet clangs"], lambda: room(mix((0, 1, metal([523, 1187, 1893, 2740], 14, 0.45)), (0, 0.5, decay(filtered(noise(0.03), 1500, 8000), 120))))),
    "mole_bomb": (["Creeper bursts"], lambda: room(mix((0, 1.0, explosion(0.6)), (0.0, 0.3, decay(filtered(noise(0.35), 3000, 9000), 8))))),
    "mallet_miss": (["Mallet thuds"], lambda: mix((0, 1, thump(74, 0.2, 2, 24)), (0, 0.4, decay(filtered(noise(0.05), 200, 1500), 80)))),
    "mallet_swing": (["Mallet swings"], lambda: fade(filtered(noise(0.14), 500, 2600) * np.sin(np.pi * np.linspace(0, 1, int(RATE * 0.14))) ** 2, 0.02, 0.04)),
    # basketball
    "ball_pickup": (["Ball picked up"], lambda: decay(filtered(noise(0.08), 300, 1800), 45) + 0.5 * thump(120, 0.08, 1.5, 40)),
    "ball_throw": (["Ball thrown"], lambda: fade(filtered(noise(0.2), 250, 1700) * np.sin(np.pi * np.linspace(0, 1, int(RATE * 0.2)) ** 0.7), 0.01, 0.05)),
    "ball_bounce": (["Ball bounces"], [lambda: ball_bounce(1.0), lambda: ball_bounce(1.08), lambda: ball_bounce(0.94)]),
    "ball_rim": (["Rim rattles"], lambda: room(mix((0, 1, metal([392, 611, 988, 1571], 9, 0.6)), (0, 0.5, thump(150, 0.12, 2, 35))))),
    "ball_board": (["Backboard thuds"], lambda: room(mix((0, 1, thump(118, 0.25, 1.8, 20)), (0, 0.4, metal([231, 487, 890], 24, 0.25))))),
    "hoop_score": (["Basket scored"], lambda: room(mix((0, 0.5, decay(filtered(noise(0.25), 1800, 7000), 13)), (0.05, 0.8, chip([n("C", 5), n("G", 5)], 0.08, "triangle", rate=8))))),
    "hoop_swish": (["Swish!"], lambda: room(mix((0, 0.9, fade(filtered(noise(0.38), 1600, 8500) * np.exp(-t(0.38) * 7), 0.03, 0.1)), (0.08, 0.8, chip([n("E", 5), n("G", 5), n("C", 6)], 0.07, "triangle", rate=7))))),
    "hoop_streak": (["Lane catches fire"], lambda: room(mix((0, 0.8, decay(sweep(0.7, 180, 1200, "saw", 1.4), 3)), (0, 0.6, fade(filtered(noise(0.8), 200, 2400), 0.2, 0.3)), (0.35, 0.8, chip([n("G", 5), n("C", 6), n("E", 6)], 0.07, "square", 0.25, 6))))),
    # claw
    "claw_motor": (["Claw motor hums"], motor),
    "claw_drop": (["Claw lowers"], lambda: servo(420, 210, 0.45)),
    "claw_grab": (["Claw closes"], lambda: mix((0, 0.7, servo(240, 420, 0.3)), (0.28, 1.0, metal([680, 1430, 2210], 28, 0.2)))),
    "claw_slip": (["Prize slips"], lambda: mix((0, 0.8, decay(sweep(0.35, 900, 260, "triangle", 0.8), 6)), (0, 0.4, decay(filtered(noise(0.2), 1500, 5000), 20)))),
    "claw_release": (["Claw opens"], lambda: mix((0, 1.0, metal([540, 1210, 1980], 30, 0.18)), (0.02, 0.5, servo(380, 250, 0.2)))),
    "prize_thud": (["Prize lands"], lambda: mix((0, 1, thump(105, 0.18, 1.8, 26)), (0, 0.5, decay(filtered(noise(0.08), 200, 1600), 50)))),
    "prize_won": (["Prize won"], lambda: room(mix(*[(i * 0.09, 0.8, bell(f, 0.9)) for i, f in enumerate([n("C", 6), n("E", 6), n("G", 6), n("C", 7), n("G", 6), n("C", 7)])], (0, 0.5, chip([n("C", 4), n("G", 4), n("C", 5), n("E", 5)], 0.13, "triangle", rate=5))), 0.25)),
    # redemption and prizes
    "tickets_insert": (["Tickets fed in"], lambda: mix(*[(i * 0.045, 0.7 + 0.05 * i, ticket_chatter()) for i in range(7)], (0.34, 0.8, bell(1568, 0.5)))),
    "redeem": (["Prize dispensed"], lambda: room(mix((0, 0.6, servo(200, 340, 0.3)), (0.3, 0.9, thump(95, 0.25, 2, 18)), (0.38, 0.9, bell(n("G", 5), 0.7)), (0.48, 0.9, bell(n("C", 6), 0.9))))),
    "plush_squeak": (["Plush squeaks"], [lambda: rubber_squeak(780), lambda: rubber_squeak(900), lambda: rubber_squeak(690)]),
    "attract": (["Arcade jingles"], [
        lambda: 0.7 * room(chip([n("C", 5), n("G", 5), n("E", 5), n("G", 5), n("A", 5), n("G", 5), n("E", 5), n("C", 5)], 0.12, "square", 0.25, 8)),
        lambda: 0.7 * room(chip([n("A", 4), n("C", 5), n("E", 5), n("A", 5), n("G", 5), n("E", 5), n("D", 5), n("E", 5)], 0.12, "square", 0.25, 8)),
        lambda: 0.7 * room(chip([n("F", 5), n("D", 5), n("A#", 4), n("D", 5), n("F", 5), n("A#", 5), 0, n("A#", 5)], 0.12, "square", 0.25, 8)),
    ]),
}

# Long-range or quiet sounds get their own attenuation distance.
ATTENUATION = {"fanfare": 24, "prize_won": 24, "time_up": 24, "attract": 14, "claw_motor": 10, "mallet_swing": 8}


def write(name, signal):
    signal = signal - np.mean(signal)
    peak = np.max(np.abs(signal))
    pcm = (signal / peak * 0.82 * 32767).astype("<i2").tobytes()
    path = os.path.join(ROOT, "sounds", name + ".ogg")
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-",
                    "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", "-c:a", "libvorbis", "-q:a", "4", path],
                   input=pcm, check=True)


def main():
    os.makedirs(os.path.join(ROOT, "sounds"), exist_ok=True)
    index = {}
    subtitles = {}
    jobs = []
    for name, ((caption,), makers) in SOUNDS.items():
        makers = makers if isinstance(makers, list) else [makers]
        files = [name if len(makers) == 1 else f"{name}{i + 1}" for i in range(len(makers))]
        jobs += [(file, maker()) for file, maker in zip(files, makers)]
        entries = []
        for file in files:
            entry = {"name": f"arcadecraft:{file}"}
            if name in ATTENUATION:
                entry["attenuation_distance"] = ATTENUATION[name]
            entries.append(entry)
        index[name] = {"subtitle": f"subtitles.arcadecraft.{name}", "sounds": entries}
        subtitles[f"subtitles.arcadecraft.{name}"] = caption
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(lambda job: write(*job), jobs))
    with open(os.path.join(ROOT, "sounds.json"), "w") as file:
        json.dump(index, file, indent=2)
        file.write("\n")
    lang_path = os.path.join(ROOT, "lang", "en_us.json")
    lang = json.load(open(lang_path)) if os.path.exists(lang_path) else {}
    lang = {k: v for k, v in lang.items() if not k.startswith("subtitles.")}
    lang.update(subtitles)
    os.makedirs(os.path.dirname(lang_path), exist_ok=True)
    with open(lang_path, "w") as file:
        json.dump(lang, file, indent=2)
        file.write("\n")
    print(f"wrote {len(jobs)} sound files, {len(index)} events")


if __name__ == "__main__":
    sys.exit(main())
