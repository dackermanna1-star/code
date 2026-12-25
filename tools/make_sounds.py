"""Synthesises every sound in the mod and writes sounds.json. Needs numpy and soundfile."""
import json
import os

import numpy as np
import soundfile

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../src/main/resources/assets/crumplezone")
RATE = 44100
rng = np.random.default_rng(1987)
events = {}


def save(name, audio, peak=0.9, reach=48, variants=None, subtitle=None, event=None):
    audio = np.asarray(audio, float)
    audio = audio - audio.mean()
    audio = audio / np.abs(audio).max() * peak
    path = os.path.join(ROOT, "sounds", name + ".ogg")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    # Written in slices: the encoder overflows its stack on long single writes.
    with soundfile.SoundFile(path, "w", RATE, 1, format="OGG", subtype="VORBIS") as f:
        for i in range(0, len(audio), 4096):
            f.write(audio[i:i + 4096])
    event = event or name.replace("/", ".")
    entry = events.setdefault(event, {"sounds": []})
    entry["sounds"].append({"name": "crumplezone:" + name, "attenuation_distance": reach})
    if subtitle:
        entry["subtitle"] = "subtitles.crumplezone." + subtitle


def shaped(n, curve):
    """Endless noise with a given spectrum; the ends meet because it is made in the frequency domain."""
    f = np.fft.rfftfreq(n, 1 / RATE)
    s = curve(np.maximum(f, 1)) * np.exp(2j * np.pi * rng.random(len(f)))
    s[0] = 0
    out = np.fft.irfft(s, n)
    return out / np.std(out)


def ring(audio, response):
    """Convolves around the loop, so that tails run into the start."""
    n = len(audio)
    r = np.zeros(n)
    for i in range(0, len(response), n):
        part = response[i:i + n]
        r[:len(part)] += part
    return np.fft.irfft(np.fft.rfft(audio) * np.fft.rfft(r), n)


def equalise(audio, curve):
    f = np.fft.rfftfreq(len(audio), 1 / RATE)
    return np.fft.irfft(np.fft.rfft(audio) * curve(np.maximum(f, 1)), len(audio))


def low(cut, order=2):
    return lambda f: 1 / np.sqrt(1 + (f / cut) ** (2 * order))


def high(cut, order=2):
    return lambda f: 1 / np.sqrt(1 + (cut / f) ** (2 * order))


def band(centre, width):
    return lambda f: np.exp(-(np.log2(f / centre) / width) ** 2)


def modes(length, partials):
    t = np.arange(int(length * RATE)) / RATE
    out = np.zeros(len(t))
    for freq, amp, decay in partials:
        out += amp * np.sin(2 * np.pi * freq * t + rng.random() * 6.28) * np.exp(-t / decay)
    return out


# ---- Engines ------------------------------------------------------------------------------------------------------

def engine(rpm, firing, pipes, brightness, growl, load):
    """firing: crank angle (0 to 720), exhaust bank and strength of each cylinder."""
    per_cycle = int(round(RATE * 120 / rpm))
    cycles = max(8, int(round(1.5 * rpm / 120)))
    n = per_cycle * cycles
    banks = [np.zeros(n), np.zeros(n)]
    hiss = np.zeros(n)
    width = (0.0013 if load else 0.0021) * (2400 / rpm) ** 0.35
    pulse_t = np.arange(int(width * 7 * RATE)) / RATE
    pulse = (pulse_t / width) * np.exp(1 - pulse_t / width) - 0.45 * np.exp(-((pulse_t - width * 3.4) / (width * 1.1)) ** 2)
    quirks = rng.normal(0, 1, len(firing))
    for c in range(cycles):
        for k, (angle, bank, strength) in enumerate(firing):
            wander = rng.normal(0, 0.0045 if load else 0.010)
            at = int((c + angle / 720 + quirks[k] * 0.0012 + wander) * per_cycle)
            amp = strength * (1 + quirks[k] * 0.07 + rng.normal(0, 0.05 if load else 0.14))
            idx = (at + np.arange(len(pulse))) % n
            banks[bank][idx] += pulse * amp
            hiss[idx] += np.exp(-pulse_t / (width * 2)) * amp
    out = np.zeros(n)
    for bank, wave in enumerate(banks):
        if not wave.any():
            continue
        t = np.arange(int(0.16 * RATE)) / RATE
        response = np.zeros(len(t))
        response[0] = 1.0
        for freq, amp, decay in pipes:
            response += amp * 0.05 * np.sin(2 * np.pi * freq * (1 + 0.03 * bank) * t) * np.exp(-t / decay)
        out += ring(wave, response)
    out /= np.std(out)
    breath = shaped(n, lambda f: band(900, 1.7)(f)) * (hiss / hiss.max()) ** 0.7
    rattle = shaped(n, lambda f: band(3200, 0.8)(f)) * (0.4 + 0.6 * hiss / hiss.max())
    out = out + breath * (0.32 if load else 0.18) + rattle * 0.05
    out = np.tanh(out * (0.95 * growl if load else 0.5 * growl))
    cut = brightness * (1.0 if load else 0.45) * (0.7 + 0.3 * rpm / 5200)
    out = equalise(out, lambda f: low(cut, 1)(f) * high(38, 2)(f))
    t = np.arange(n) / n
    # Gears and belts, at whole numbers of turns so that the loop closes.
    whine = np.sin(2 * np.pi * t * cycles * 2 * 17) * 0.02 + np.sin(2 * np.pi * t * cycles * 2 * 23) * 0.015
    out = out / np.std(out) + whine * 4 * (rpm / 5200)
    return np.tanh(out * 0.42)


I4 = [(0, 0, 1), (180, 0, 0.93), (360, 0, 1.04), (540, 0, 0.96)]
# A cross-plane V8 fires each bank unevenly, which is where the burble comes from.
V8 = [(i * 90, b, s) for i, (b, s) in enumerate([(0, 1), (1, 0.94), (1, 1.1), (0, 0.9), (1, 1.02), (0, 1.12), (0, 0.92), (1, 1)])]
V10 = [(i * 72, i % 2, 1 + 0.04 * (-1) ** (i // 2)) for i in range(10)]
ENGINES = {
    "i4": (I4, [(118, 1.0, 0.030), (236, 0.8, 0.022), (410, 0.7, 0.015), (760, 0.5, 0.010), (1330, 0.3, 0.006)], 3000, 1.0),
    "v8": (V8, [(62, 1.5, 0.045), (124, 1.2, 0.034), (212, 0.8, 0.022), (395, 0.6, 0.014), (840, 0.35, 0.008)], 2400, 1.35),
    "v10": (V10, [(140, 0.8, 0.026), (330, 1.0, 0.018), (690, 1.0, 0.012), (1450, 0.8, 0.007), (2600, 0.5, 0.004)], 6200, 1.25),
}

for name, (firing, pipes, brightness, growl) in ENGINES.items():
    for speed, rpm in (("low", 1100), ("mid", 2400), ("high", 5200)):
        for load in (True, False):
            folder = name if load else name + "_off"
            save(f"engine/{folder}/{speed}", engine(rpm, firing, pipes, brightness, growl, load), 0.8 if load else 0.62, 72)


# ---- Around the engine --------------------------------------------------------------------------------------------

def starter():
    n = int(1.15 * RATE)
    t = np.arange(n) / RATE
    crank = 7.5 + 2 * np.minimum(t / 0.6, 1)
    phase = np.cumsum(crank) / RATE
    churn = 0.55 + 0.45 * np.sin(2 * np.pi * phase) ** 2
    whirr = sum(np.sin(2 * np.pi * phase * k + k) / (1 + abs(k - 38) * 0.2) for k in (19, 38, 57, 76))
    gears = whirr * churn + shaped(n, band(1500, 1.0)) * 0.45 * churn
    gears *= np.minimum(t / 0.02, 1) * np.clip((0.74 - t) / 0.06, 0, 1)
    catch = np.zeros(n)
    at = 0.66
    gap = 0.075
    while at < 1.1:
        i = int(at * RATE)
        k = np.arange(min(n - i, 2600))
        catch[i:i + len(k)] += np.exp(-k / 420) * np.sin(2 * np.pi * 95 * k / RATE) * min(1.4, 0.6 + (at - 0.66) * 5)
        at += gap
        gap = max(0.022, gap * 0.82)
    roar = catch * 3.4 + shaped(n, band(260, 1.2)) * np.clip((t - 0.66) * 5, 0, 1) * 0.55
    roar *= np.clip((1.13 - t) / 0.28, 0, 1)
    return gears * 0.5 + roar


save("engine/starter", starter(), 0.7, 32, subtitle="starter")
n = int(1.2 * RATE)
t = np.arange(n) / n
save("engine/turbo", shaped(n, band(3400, 0.05)) * 0.7 + shaped(n, band(6800, 0.05)) * 0.2 + shaped(n, band(2500, 0.8)) * 0.35, 0.6, 32)
n = int(0.55 * RATE)
t = np.arange(n) / RATE
save("engine/blow_off", (shaped(n, band(4200, 0.8)) + shaped(n, band(1700, 0.4)) * 0.5) * np.minimum(t / 0.012, 1) * np.exp(-t / 0.11) * (1 + 0.5 * np.sin(2 * np.pi * 34 * t)), 0.7, 32)
for i in range(3):
    n = int(0.4 * RATE)
    t = np.arange(n) / RATE
    bang = np.sin(2 * np.pi * (150 - 90 * t / 0.4) * t) * np.exp(-t / 0.035) * 1.4 + shaped(n, low(2600)) * np.exp(-t / 0.028) + shaped(n, band(500, 1)) * np.exp(-t / 0.09) * 0.4
    save(f"engine/backfire{i + 1}", np.tanh(bang * 1.8), 0.85, 64, event="engine.backfire", subtitle="backfire")


# ---- Tyres, wind, bodywork ----------------------------------------------------------------------------------------

n = 2 * RATE
t = np.arange(n) / n


def slow(strength, *turns):
    """A gentle wobble that comes round to where it started."""
    return 1 + strength * sum(np.sin(2 * np.pi * (k * t + rng.random())) for k in turns) / len(turns)


howl = sum(np.sin(2 * np.pi * np.cumsum(f * (1 + 0.006 * (slow(1, 3, 7, 11, 19) - 1))) / RATE + rng.random() * 6) * a for f, a in ((842, 1), (1263, 0.75), (1705, 0.5), (2570, 0.28)))
howl = howl * np.clip(shaped(n, low(60)) * 0.25 + 0.75, 0, 2)
edge = int(0.12 * RATE)
fade = np.linspace(0, 1, edge)
howl[:edge] = howl[:edge] * np.sqrt(fade) + np.roll(howl, 0)[-edge:] * np.sqrt(1 - fade)
skid = howl[:-edge] * 0.55 + shaped(n, band(1150, 0.55))[:-edge] * 0.75 + shaped(n, band(2600, 0.8))[:-edge] * 0.25
save("tyre/skid", np.tanh(skid * 0.6), 0.8, 56, subtitle="skid")
save("tyre/roll", (shaped(n, band(190, 1.1)) + shaped(n, band(820, 0.7)) * 0.4) * slow(0.12, 5, 9, 13), 0.7, 32)
clicks = np.zeros(n)
for _ in range(1500):
    clicks[rng.integers(n)] += rng.exponential(1) * rng.choice([-1, 1])
gravel = ring(clicks, modes(0.02, [(1900, 1, 0.0025), (3300, 0.8, 0.0018), (700, 0.9, 0.004), (5200, 0.5, 0.001)]))
save("tyre/gravel", gravel / np.std(gravel) * 0.7 + shaped(n, band(420, 1.0)) * 0.6 * slow(0.3, 4, 7, 15), 0.8, 40)
save("wind", (shaped(n, band(330, 1.3)) + shaped(n, band(1200, 0.7)) * 0.35) * slow(0.35, 1, 2, 3, 5), 0.6, 24)

n2 = int(0.9 * RATE)
t2 = np.arange(n2) / RATE
save("tyre/burst", np.tanh((shaped(n2, low(3500)) * np.exp(-t2 / 0.018) * 2 + np.sin(2 * np.pi * 75 * t2) * np.exp(-t2 / 0.06) + shaped(n2, band(3800, 1)) * np.exp(-t2 / 0.2) * 0.35) * 1.6), 0.95, 64, subtitle="burst")


def metal(length, lowest, count, decay):
    """Sheet metal rings at crowded, unrelated pitches."""
    freqs = lowest * np.cumprod(1 + rng.random(count) * 0.22)
    return modes(length, [(f, rng.random() * (lowest / f) ** 0.35, decay * (lowest / f) ** 0.6 * (0.6 + rng.random())) for f in freqs if f < 12000])


def crash(length, hits, spread, lowest, thump, debris):
    n = int(length * RATE)
    t = np.arange(n) / RATE
    out = np.zeros(n)
    for _ in range(hits):
        at = int(min(length * 0.6, rng.exponential(spread)) * RATE)
        plate = metal(0.55, lowest * (0.7 + rng.random() * 1.6), 26, 0.075)
        plate = plate * (1 - np.exp(-np.arange(len(plate)) / 60))
        m = min(len(plate), n - at)
        out[at:at + m] += plate[:m] * (0.35 + rng.random()) * np.exp(-at / RATE / (spread * 3))
    crunch = shaped(n, band(1100, 1.5)) * np.exp(-t / (spread * 1.5)) * (0.4 + np.abs(shaped(n, low(90))) * 0.8)
    boom = (np.sin(2 * np.pi * (72 - 24 * np.minimum(t / 0.2, 1)) * t) * np.exp(-t / 0.10) * 2.2 + shaped(n, low(140)) * np.exp(-t / 0.09)) * thump
    out = out / np.std(out) * 0.62 + crunch * 1.1 + boom
    for _ in range(debris):
        at = int((0.12 + rng.random() ** 0.7 * (length - 0.35)) * RATE)
        bit = metal(0.18, 1500 + rng.random() * 3500, 7, 0.022)
        m = min(len(bit), n - at)
        out[at:at + m] += bit[:m] * rng.random() * 0.55 * (1 - at / n)
    out *= np.minimum(t / 0.0015, 1) * np.clip((length - t) / (length * 0.25), 0, 1)
    return np.tanh(out * 0.75)


for i in range(3):
    save(f"crash/light{i + 1}", crash(0.5, 3, 0.018, 420, 0.35, 1), 0.7, 40, event="crash.light", subtitle="crash")
    save(f"crash/medium{i + 1}", crash(1.1, 10, 0.05, 260, 0.9, 7), 0.85, 72, event="crash.medium", subtitle="crash")
    save(f"crash/heavy{i + 1}", crash(2.1, 26, 0.095, 170, 1.7, 20), 0.98, 128, event="crash.heavy", subtitle="crash")

for i in range(2):
    n3 = int(1.5 * RATE)
    t3 = np.arange(n3) / RATE
    glass = shaped(n3, band(5200, 0.7)) * np.exp(-t3 / 0.035) * 1.6
    for _ in range(95):
        at = int(min(1.2, rng.exponential(0.22)) * RATE)
        f = 2300 + rng.random() * 6500
        ping = modes(0.14, [(f, 1, 0.022), (f * 1.52, 0.6, 0.014), (f * 2.23, 0.3, 0.008)])
        m = min(len(ping), n3 - at)
        glass[at:at + m] += ping[:m] * rng.random() * np.exp(-at / RATE / 0.5) * 0.8
    save(f"crash/glass{i + 1}", glass * np.clip((1.5 - t3) / 0.3, 0, 1), 0.8, 48, event="crash.glass", subtitle="glass")
    n4 = int(0.75 * RATE)
    t4 = np.arange(n4) / RATE
    groan = np.cumsum(230 + 260 * np.abs(shaped(n4, low(9))) + 120 * t4) / RATE
    tear = sum(np.sin(2 * np.pi * groan * k) / k**0.8 for k in (1, 2.02, 3.05, 4.9, 7.1)) * (0.4 + np.abs(shaped(n4, low(40)))) + shaped(n4, band(2300, 0.9)) * 0.7
    save(f"crash/tear{i + 1}", np.tanh(tear * 0.7) * np.minimum(t4 / 0.01, 1) * np.exp(-t4 / 0.25), 0.8, 48, event="crash.tear", subtitle="tear")

rough = shaped(n, high(300, 1)) * (0.45 + np.abs(shaped(n, low(55))))
plate = metal(0.12, 640, 24, 0.022)
scrape = ring(rough, plate)
save("crash/scrape", np.tanh(scrape / np.std(scrape) * 0.6 + shaped(n, band(2400, 0.8)) * 0.35 * slow(0.4, 7, 11, 23)), 0.8, 48, subtitle="scrape")

n5 = RATE
t5 = np.arange(n5) / RATE
horn = sum(np.sin(2 * np.pi * f * k * t5 + k) * a for f in (392, 494) for k, a in ((1, 0.6), (2, 1), (3, 0.8), (4, 0.5), (5, 0.35), (6, 0.2), (8, 0.1)))
save("horn", np.tanh(horn * 0.45), 0.8, 96, subtitle="horn")
n6 = int(0.06 * RATE)
t6 = np.arange(n6) / RATE
save("indicator", modes(0.06, [(2100, 1, 0.004), (3600, 0.7, 0.003), (900, 0.6, 0.006)]) + shaped(n6, high(2000)) * np.exp(-t6 / 0.001), 0.5, 8)
snaps = np.zeros(n)
for _ in range(60):
    snaps[rng.integers(n)] += rng.exponential(1)
crackle = ring(snaps, modes(0.03, [(1700, 1, 0.003), (2900, 0.8, 0.002), (800, 0.8, 0.005)]))
save("fire", shaped(n, band(170, 1.2)) * slow(0.4, 3, 5, 8, 13) + crackle / np.std(crackle) * 0.35 + shaped(n, band(900, 1.0)) * 0.25 * slow(0.5, 6, 10, 17), 0.8, 40, subtitle="fire")

with open(os.path.join(ROOT, "sounds.json"), "w") as f:
    json.dump(events, f, indent=2)
    f.write("\n")
print(len(events), "events")
