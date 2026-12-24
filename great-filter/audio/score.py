"""Original score and sound design for The Great Filter.

Everything is synthesised here: no samples. 120 BPM, so a beat is half a second and a
bar is two; the picture is cut on the same grid. Event times that come from the picture
(rain, letters, colonisation hops, lane crashes) are read from events.json.
"""
import json, os, sys
from functools import lru_cache
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile

SR, DUR = 48000, 120.0
N = int(SR * (DUR + 4))
HERE = os.path.dirname(os.path.abspath(__file__))
EV = json.load(open(os.path.join(HERE, "events.json")))
rng = np.random.default_rng(1996)
bus = {k: np.zeros((N, 2), np.float32) for k in ("drums", "bass", "music", "fx", "send", "echo")}
kicks = []

hz = lambda m: 440.0 * 2 ** ((m - 69) / 12)
T = lambda d: np.arange(int(SR * d), dtype=np.float32) / SR
def filt(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output="sos"), x, axis=0).astype(np.float32)
def fade(x, a=0.004, r=0.01):
    x = x.copy(); na, nr = max(1, int(a * SR)), max(1, int(r * SR)); na, nr = min(na, len(x)), min(nr, len(x))
    sh = (slice(None),) + (None,) * (x.ndim - 1)
    x[:na] *= np.linspace(0, 1, na, dtype=np.float32)[sh]; x[-nr:] *= np.linspace(1, 0, nr, dtype=np.float32)[sh]; return x
# Mix automation, applied per event: quiet scenes stay quiet, the harmony rides up under full drums.
AUTO = {"music": [(0, 0.55), (4, 1.0), (12, 1.6), (18, 1.2), (20, 1.0), (24, 1.35), (28, 0.36), (34, 1.0), (41, 1.25), (46, 1.5), (48, 2.0), (66, 1.8), (75, 0.40), (80, 0.9), (86, 1.2), (88, 1.45), (96, 1.6), (104, 0.62), (108.8, 1.1), (112, 0.42)],
        "fx": [(0, 0.42), (4, 1.0), (28.2, 0.6), (32.7, 1.0), (76, 0.45), (80, 1.0), (111.99, 0.42), (117.3, 0.42)]}
def auto(name, t):
    g = 1.0
    for a, v in AUTO.get(name, ()):
        if t >= a - 1e-6: g = v
    return g
def put(name, t, x, g=1.0, pan=0.0, send=0.0, echo=0.0):
    g = g * auto(name, t)
    i = int(round(t * SR)); 
    if i < 0: x = x[-i:]; i = 0
    x = x[: max(0, N - i)]
    if not len(x): return
    if x.ndim == 1: a = (pan + 1) * np.pi / 4; x = np.stack([x * np.cos(a), x * np.sin(a)], 1) * 1.2
    x = x * g; bus[name][i:i + len(x)] += x
    if send: bus["send"][i:i + len(x)] += x * send
    if echo: bus["echo"][i:i + len(x)] += x * echo

# ------------------------------------------------------------------ voices
def saw(f, d, ph=0.0):
    inc = np.broadcast_to(np.asarray(f, np.float64) / SR, (int(SR * d),)); p = (np.cumsum(inc) + ph) % 1.0; y = 2 * p - 1
    a = p < inc; q = p[a] / inc[a]; y[a] -= q + q - q * q - 1; b = p > 1 - inc; q = (p[b] - 1) / inc[b]; y[b] -= q * q + q + q + 1
    return y.astype(np.float32)
def pad(notes, t, d, g=0.1, b0=0.2, b1=0.2, att=0.5, rel=0.8, send=0.5, voices=5, name="music"):
    L = np.zeros((int(SR * (d + rel)), 2), np.float32)
    for m in notes:
        for v in range(voices):
            det = (v - (voices - 1) / 2) * 0.075; s = saw(hz(m + det), d + rel, rng.random()); a = (np.clip((v / max(1, voices - 1)) * 1.7 - 0.85 , -1, 1) + 1) * np.pi / 4
            L[:, 0] += s * np.cos(a); L[:, 1] += s * np.sin(a)
    L /= np.sqrt(len(notes) * voices); dark, brt = filt(L, "low", 420), filt(filt(L, "low", 5200), "high", 180)
    k = np.linspace(b0, b1, len(L), dtype=np.float32)[:, None]; y = dark * (1 - 0.4 * k) * 1.5 + brt * k; put(name, t, fade(y, att, rel), g, send=send)
@lru_cache(None)
def _pluck(m, br, d):
    t = T(d); f = hz(m); y = np.zeros_like(t)
    for k in range(1, 15):
        if f * k > 15000: break
        y += np.sin(2 * np.pi * f * k * t + k) / k ** (1.5 - 0.6 * br) * np.exp(-t * (3.2 + k * (3.4 - 2.4 * br)))
    return fade(y, 0.002, 0.02) * 0.6
def pluck(m, t, g=0.2, br=0.5, pan=0.0, send=0.25, echo=0.2, d=0.9): put("music", t, _pluck(m, round(br, 1), d), g, pan, send, echo)
@lru_cache(None)
def _bell(m, d):
    t = T(d); f = hz(m); return fade(sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * q) for r, a, q in ((1, 1, 1.6), (2.0, 0.35, 2.6), (2.76, 0.22, 4.5), (5.4, 0.10, 8))).astype(np.float32), 0.002, 0.1) * 0.55
def bell(m, t, g=0.15, pan=0.0, send=0.6, echo=0.3, d=2.4, name="music"): put(name, t, _bell(m, d), g, pan, send, echo)
def piano(ms, t, g=0.2, d=3.5):
    for i, m in enumerate(ms):
        x = T(d); f = hz(m); y = sum(np.sin(2 * np.pi * f * k * np.sqrt(1 + 0.0004 * k * k) * x + k * 0.7) / k ** 1.75 * np.exp(-x * (0.7 + 0.45 * k)) for k in range(1, 10)).astype(np.float32)
        y[: int(0.02 * SR)] += filt(rng.standard_normal(int(0.02 * SR)).astype(np.float32), "low", 900) * np.linspace(0.12, 0, int(0.02 * SR)); put("music", t + i * 0.018, fade(y, 0.004, 0.4), g, (i - len(ms) / 2) * 0.15, 0.55)
def ping(t, m=86, g=0.3):  # the star
    x = T(3.4); y = (np.sin(2 * np.pi * hz(m) * x) * np.exp(-x * 2.1) + 0.4 * np.sin(2 * np.pi * hz(m - 12) * x) * np.exp(-x * 1.6) + 0.12 * np.sin(2 * np.pi * hz(m + 12) * x) * np.exp(-x * 5)).astype(np.float32); put("fx", t, fade(y, 0.003, 0.3), g, 0, 0.85, 0.5)
def bassn(m, t, d, g=0.3, br=0.35):
    x = T(d); f = hz(m); y = np.sin(2 * np.pi * f * x) * 0.9 + 0.3 * np.sin(4 * np.pi * f * x); s = saw(f, d) + saw(f * 1.006, d, 0.3); y = np.tanh((y + br * filt(s, "low", 300 + 900 * br)) * 1.3); put("bass", t, fade(y.astype(np.float32), 0.004, 0.03), g)

# ------------------------------------------------------------------ drums and hits
_n = rng.standard_normal(SR * 8).astype(np.float32)
def _k(): x = T(0.5); f = 46 + 150 * np.exp(-x / 0.026); y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x / 0.16); y[:200] += _n[:200] * np.linspace(0.5, 0, 200); return fade(np.tanh(y * 1.7).astype(np.float32), 0.0005, 0.05)
KICK = _k()
def _c():
    x = T(0.34); e = np.exp(-x / 0.075) * 0.7
    for o in (0, 0.011, 0.023): i = int(o * SR); e[i:] += np.exp(-x[: len(x) - i] / 0.006)
    return fade(filt(_n[: len(x)], "band", [900, 5200]) * e.astype(np.float32), 0.0005, 0.03)
CLAP = _c()
HAT = fade(filt(_n[: int(0.09 * SR)], "high", 8200) * np.exp(-T(0.09) / 0.018), 0.0005, 0.01); OPEN = fade(filt(_n[: int(0.26 * SR)], "high", 7200) * np.exp(-T(0.26) / 0.075), 0.0005, 0.02)
SNARE = fade((np.sin(2 * np.pi * 188 * T(0.2)) * np.exp(-T(0.2) / 0.05) * 0.6 + filt(_n[: int(0.2 * SR)], "high", 1500) * np.exp(-T(0.2) / 0.06) * 0.5).astype(np.float32), 0.0005, 0.02)
def kick(t, g=0.62, duck=True): put("drums", t, KICK, g); duck and kicks.append((t, min(1, g / 0.62)))
def clap(t, g=0.32): put("drums", t, CLAP, g, 0.05, 0.25)
def hat(t, g=0.11, o=False): put("drums", t, OPEN if o else HAT, g, 0.25, 0.04)
def snare(t, g=0.3): put("drums", t, SNARE, g, -0.05, 0.2)
def tom(m, t, g=0.4): x = T(0.5); f = hz(m) * (1 + 0.9 * np.exp(-x / 0.03)); put("drums", t, fade(np.tanh(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x / 0.14) * 1.4).astype(np.float32), 0.001, 0.05), g, 0, 0.3)
def crash(t, g=0.2, d=2.6): x = T(d); a = np.stack([filt(_n[i: i + len(x)], "high", 4300) for i in (0, 90000)], 1); put("drums", t, fade(a * np.exp(-x / 0.6)[:, None].astype(np.float32), 0.001, 0.2), g, send=0.3)
def impact(t, g=0.6, d=2.2): x = T(d); f = 34 + 62 * np.exp(-x / 0.12); y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x / 0.55) + filt(_n[: len(x)], "low", 700) * np.exp(-x / 0.09) * 0.9; put("fx", t, fade(np.tanh(y * 1.5).astype(np.float32), 0.001, 0.2), g, 0, 0.3)
BANDS = [180, 340, 640, 1200, 2300, 4400, 8200]
_bk = [filt(np.stack([_n, np.roll(_n, 40000)], 1), "band", [f * 0.72, min(f * 1.4, 15000)]) for f in BANDS]
def sweep(t, d, lo, hi, env, g=0.2, send=0.2, curve=1.0):  # noise whose centre glides between bands lo..hi
    n = int(d * SR); x = np.linspace(0, 1, n, dtype=np.float32); c = lo + (hi - lo) * x ** curve; o = int(rng.integers(0, SR)); y = sum(b[o:o + n] * np.exp(-((c - i) ** 2) / 0.7)[:, None] for i, b in enumerate(_bk)); put("fx", t, fade(y * env(x)[:, None].astype(np.float32), 0.003, 0.01), g, send=send)
def riser(t, d, g=0.22, tone=50): sweep(t, d, 0.5, 6, lambda x: x ** 2.2, g, 0.25); x = T(d); f = hz(tone) * 2 ** ((x / d) ** 1.6 * 1.0); y = filt(saw(f, d) + saw(f * 1.008, d, 0.4), "low", 2400) * (x / d) ** 2; put("fx", t, fade(y.astype(np.float32), 0.02, 0.01), g * 0.3, 0, 0.4)
def whoosh(t, d=0.5, g=0.2, lo=1.0, hi=4.5, peak=0.6): sweep(t - d * peak, d, lo, hi, lambda x: np.where(x < peak, (x / peak) ** 2.4, ((1 - x) / (1 - peak)) ** 1.8), g, 0.3)
def fall(t, d, g=0.25, tone=62): sweep(t, d, 5.5, 0.3, lambda x: (1 - x) ** 1.3, g, 0.4); x = T(d); f = hz(tone) * 2 ** (-2.6 * (x / d) ** 0.8); put("fx", t, fade((filt(saw(f, d) + saw(f * 1.5, d, 0.2), "low", 1500) * (1 - x / d) ** 1.2).astype(np.float32), 0.003, 0.02), g * 0.7, 0, 0.4)
def braam(m, t, d=1.0, g=0.5):
    x = T(d); y = sum(saw(hz(m + o + dt), d, rng.random()) * a for o, a in ((0, 1), (12, 0.8), (19, 0.45), (24, 0.35)) for dt in (-0.09, 0.0, 0.1)); lo, hi = filt(y, "low", 260), filt(y, "low", 2600); e = np.exp(-((x - 0.09) / (0.28 * d + 0.12)) ** 2); y = np.tanh((lo + hi * e) * 0.42) * np.minimum(1, (d - x) / (0.35 * d)); put("bass", t, fade(y.astype(np.float32), 0.004, 0.05), g, send=0.22)
def blip(f0, f1, t, d=0.12, g=0.15, pan=0.0, send=0.25): x = T(d); f = f0 * (f1 / f0) ** (x / d); put("fx", t, fade((np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x / (d * 0.45))).astype(np.float32), 0.002, 0.01), g, pan, send)
def tick(t, g=0.12, f=2600, pan=0.0): x = T(0.03); put("fx", t, fade((np.sin(2 * np.pi * f * x) * np.exp(-x / 0.004) + filt(_n[: len(x)], "high", 3000) * np.exp(-x / 0.002) * 0.4).astype(np.float32), 0.0003, 0.004), g, pan, 0.12)
def clang(t, g=0.25, m=50, pan=0.0): x = T(1.3); f = hz(m); y = sum(np.sin(2 * np.pi * f * r * x + r) * np.exp(-x * q) * a for r, q, a in ((1, 5, 1), (2.41, 6, 0.7), (3.87, 8, 0.6), (5.13, 10, 0.45), (7.9, 15, 0.3))); put("fx", t, fade(np.tanh(y * 0.8).astype(np.float32), 0.001, 0.1), g, pan, 0.4)

PENTA = [62, 65, 67, 69, 72, 74, 77, 79, 81, 84, 86, 89]
CH = {"Dm": [50, 57, 62, 65], "Bb": [46, 53, 58, 62], "F": [53, 57, 60, 65], "C": [48, 55, 60, 64], "Gm": [55, 58, 62, 67], "A": [45, 52, 57, 62], "D": [50, 57, 62, 66], "Bm": [47, 54, 59, 62], "G": [43, 50, 55, 59], "Amaj": [45, 52, 57, 61]}
ROOT = {k: (v[0] - 12 if v[0] > 46 else v[0] - 0 if v[0] < 41 else v[0] - 12) for k, v in CH.items()}
def arp(ch, t, bars_s, step, g, br, up=12, send=0.2, echo=0.25, pat=(0, 2, 1, 3, 2, 4, 3, 5)):
    n = CH[ch] + [CH[ch][1] + 12, CH[ch][2] + 12]; k = int(round(bars_s / step))
    for i in range(k): q = i / k; pluck(n[pat[i % len(pat)]] + up, t + i * step, (g(q) if callable(g) else g) * (1.15 if i % 4 == 0 else 0.85), br(q) if callable(br) else br, 0.45 * np.sin(i * 1.3), send, echo, 0.7)
def groove(t0, t1, hats=True, claps=True, g=1.0):
    b = t0
    while b < t1 - 1e-6:
        kick(b, 0.6 * g); n = round((b - t0) / 0.5)
        if claps and n % 2 == 1: clap(b, 0.30 * g)
        if hats: hat(b + 0.25, 0.13 * g, True); hat(b + 0.125, 0.06 * g); hat(b + 0.375, 0.07 * g)
        b += 0.5
def bline(ch, t, d, g=0.3, br=0.4, pat=(0, 0, 12, 0, 0, 7, 12, 0)):
    for i in range(int(round(d / 0.25))): bassn(ROOT[ch] + pat[i % 8], t + i * 0.25, 0.22, g, br)
def roll(t, d, g0, g1, div=0.125):
    s = t
    while s < t + d - 1e-6: q = (s - t) / d; snare(s, g0 + (g1 - g0) * q ** 1.5); s += div if q < 0.6 else div / 2

# ================================================================== the film
def act1():
    pad([38, 45], 0, 11.5, 0.10, 0.0, 0.06, 2.5, 1)
    for t in (0.5, 2, 3): ping(t, 86 if t != 3 else 81)
    # 0:04 zoom: sixteen beats, each one a push
    for i in range(16):
        t = 4 + i * 0.5; kick(t, 0.18 + 0.024 * i); whoosh(t + 0.24, 0.42, 0.05 + 0.007 * i, 1.5, 4.8, 0.55)
    for ch, t, d in (("Dm", 4, 2), ("Dm", 6, 2), ("Bb", 8, 2), ("C", 10, 2)): q0 = (t - 4) / 8; arp(ch, t, d, 0.125, lambda q, q0=q0: 0.055 + 0.10 * (q0 + q / 4), lambda q, q0=q0: 0.1 + 0.7 * (q0 + q / 4), 12); pad(CH[ch], t, d, 0.05 + 0.05 * q0, q0 * 0.3, q0 * 0.3 + 0.12, 0.3, 0.6)
    for i in range(0, 158, 1): tick(4.2 + i * 0.05, 0.012 + 0.00022 * i, 1900 + 14 * i, 0.3 * np.sin(i))
    riser(9.6, 2.4, 0.22, 50); roll(11, 1, 0.05, 0.22)
    for t, ch, g in ((12, "F", 1), (14, "C", 0.85), (16, "Dm", 0.95), (18, "Bb", 0.5)):
        pad(CH[ch] + [CH[ch][2] + 12], t, 2, 0.17 * (g if t < 18 else 0.7), 0.6 if t < 18 else 0.2, 0.35 if t < 18 else 0.1, 0.02, 0.7); bassn(ROOT[ch], t, 1.9, 0.30 * g, 0.3)
        if t < 18: impact(t, 0.55 * g); crash(t, 0.17 * g); kick(t, 0.7); clap(t + 1, 0.26); kick(t + 1.25, 0.4); arp(ch, t, 2, 0.125, 0.085, 0.6, 12); whoosh(t, 0.7, 0.16)
        for i in range(10):
            if t in (14, 16): tick(t + 0.02 + 0.55 * (i / 10) ** 1.8, 0.07, 1500 + 120 * i)
    for m, t in ((69, 12), (72, 12.5), (77, 13), (76, 14), (72, 14.5), (67, 15), (69, 16), (65, 16.5), (62, 17), (65, 18), (69, 19)): bell(m + 12, t, 0.10, 0.2)
    whoosh(18.6, 0.8, 0.14, 3, 1); bell(74, 18.55, 0.16)
    # 0:20 colonisation
    for i, t in enumerate((20.5, 21, 21.5, 22)): ping(t, (74, 77, 81, 86)[i], 0.13)
    for d, t in ((h[1], h[0]) for h in EV["hops"]):
        if t < 27.9: bell(PENTA[int(min(11, d * 8.5))] + (12 if d > 0.8 else 0), t, 0.085 / (1 + max(0, t - 22.5) * 0.55), np.sin(d * 40) * 0.8, 0.35, 0.1, 0.8)
    for i, ch in enumerate(("Dm", "Bb", "F", "C")):
        t = 20 + 2 * i; pad(CH[ch] + ([CH[ch][3] + 12] if i > 1 else []), t, 2, 0.10 + 0.03 * i, 0.08 + 0.2 * i, 0.25 + 0.22 * i, 0.15, 0.5 if i < 3 else 0.01); bassn(ROOT[ch], t, 1.95, 0.18 + 0.04 * i, 0.15 + 0.12 * i)
        if i: arp(ch, t, 2, 0.125, 0.05 + 0.028 * i, 0.3 + 0.17 * i, 12)
    for i in range(8): kick(24 + i * 0.5, 0.4 + 0.03 * i); hat(24.25 + i * 0.5, 0.08 + 0.008 * i, True)
    for i in range(3): clap(24.5 + i, 0.2 + 0.04 * i)
    riser(24, 4, 0.30, 50); roll(26, 2, 0.06, 0.34)

def act2():
    # 0:28 the lights go out
    impact(28, 0.65, 3); fall(28, 1.1, 0.30, 62); pad([26, 38], 28.2, 5.2, 0.075, 0.0, 0.0, 0.8, 1.0, 0.3); ping(28.25, 81, 0.24)
    piano([50, 57, 62], 29, 0.20); piano([53, 60, 64], 30, 0.22); ping(30.4, 86, 0.10); piano([57, 65], 31, 0.13); piano([55, 62], 32, 0.13)
    x = T(0.6); put("fx", 32.75, fade((np.sin(2 * np.pi * np.cumsum(900 * 2 ** (-2.2 * x / 0.6)) / SR) * 0.5).astype(np.float32), 0.05, 0.05), 0.13, 0, 0.4); sweep(33.32, 0.68, 1, 6.5, lambda q: q ** 1.5, 0.20, 0.5); blip(200, 3200, 33.32, 0.62, 0.06)
    # 0:34 rain on the wire
    impact(34, 0.4)
    for t, x_, r in EV["rain"]:
        dens = max(1.0, (t - 35.4) * 32); pluck(PENTA[int(x_ * 11.99) if 0 <= x_ < 1 else 0] + (0 if r > 9 else 12), t, (0.30 if r > 10 else 0.20 / np.sqrt(dens)), 0.6 if r > 10 else 0.8, 1.6 * (x_ - 0.5) if 0 <= x_ <= 1 else 0, 0.25, 0.1 if r > 10 else 0, 0.6)
    for i in range(7): kick(34 + i * 0.5, 0.28 + 0.05 * i)
    for i in range(27): bassn(26 + (12 if i % 2 else 0), 34 + i * 0.125, 0.115, 0.08 + 0.008 * i, 0.1 + 0.02 * i)
    pad([50, 51 + 6, 62], 34, 3.4, 0.12, 0.05, 0.55, 1.2, 0.02); riser(35, 2.4, 0.32, 50); roll(36, 1.4, 0.08, 0.36)
    sweep(37.55, 0.45, 3, 6.4, lambda q: q ** 3, 0.24, 0.0)
    # 0:38 drop
    for t, m in ((38, 26), (38.5, 29), (39, 31)): braam(m, t, 0.52, 0.62); kick(t, 0.8); snare(t, 0.35); impact(t, 0.6 if t == 38 else 0.32, 1.6); crash(t, 0.24 if t == 38 else 0.14, 1.4)
    for i, m in enumerate((26, 29, 31, 33, 36, 38)): t = 39.5 + i * 0.25; braam(m, t, 0.24, 0.46); kick(t, 0.6); hat(t + 0.125, 0.14, True); (clap(t, 0.32) if i % 2 else snare(t, 0.22)); pluck(m + 36, t, 0.2, 0.9)
    fall(40.86, 0.45, 0.26, 74); impact(41.12, 0.45)
    # 0:41 lock-up
    for t, x_, y in EV["letters"]: bell(PENTA[int(np.clip(x_, 0, 0.99) * 12)] + 12, t, 0.03, (x_ - 0.5) * 1.6, 0.4, 0.0, 0.7)
    prog = (("Dm", 41, 1), ("Bb", 42, 2), ("F", 44, 1), ("C", 45, 1))
    for ch, t, d in prog: pad(CH[ch] + [CH[ch][3] + 12], t, d, 0.15, 0.35, 0.55, 0.05, 0.5); bline(ch, t, d, 0.27, 0.45); arp(ch, t, d, 0.125, 0.075, 0.7, 12)
    groove(41, 45.5); crash(42.8, 0.2); bell(86, 42.8, 0.18); whoosh(42.8, 0.8, 0.14, 2, 6)
    for i, m in enumerate((74, 81, 77, 76, 74, 84, 81)): bell(m, 42 + i * 0.5, 0.15, 0, 0.5, 0.4); pluck(m, 42 + i * 0.5, 0.13, 0.9)
    whoosh(45.75, 0.8, 0.18, 4.5, 1)
    # 0:46 nine beads
    for i, m in enumerate((62, 64, 65, 67, 69, 70, 72, 74, 76)): t = 46.05 + i * 0.125; pluck(m + 12, t, 0.24, 0.7, -0.7 + i * 0.17); tick(t, 0.09, 1500 + 160 * i)
    pad([45, 52, 57, 62, 64], 46, 2, 0.10, 0.1, 0.6, 0.3, 0.05); riser(46.6, 1.4, 0.26, 57); roll(47, 1, 0.08, 0.32); whoosh(47.75, 0.6, 0.18, 1.5, 5)

STEP = ("Dm", "F", "Bb", "C", "Gm", "Bb", "F", "C", "A")
def act3():
    for i, ch in enumerate(STEP):
        t = 48 + 2 * i; q = i / 8; thin = i >= 7
        pad(CH[ch] + [CH[ch][2] + 12], t, 2, 0.13 if not thin else 0.16, 0.3 + 0.2 * q, 0.45 + 0.2 * q, 0.04, 0.35)
        if not thin: groove(t, t + 2); bline(ch, t, 2, 0.28, 0.4 + 0.02 * i); arp(ch, t, 2, 0.125, 0.07, 0.6 + 0.04 * i, 12)
        crash(t, 0.13, 1.5); impact(t, 0.26, 1.0)
        if i < 6: whoosh(t + 2, 0.7, 0.20, 1.2, 5, 0.85)
        bell(CH[ch][3] + 12 + (12 if i % 2 else 0), t, 0.14)
    # each step has its own foley
    for k, m in ((0.5, 86), (1.0, 89)): ping(48 + k, m, 0.10)
    for i in range(10): blip(300 + 60 * i, 360 + 60 * i, 50.05 + i * 0.06, 0.07, 0.07, -0.8 + i * 0.16)
    blip(420, 1500, 50.8, 0.28, 0.14, -0.4); blip(420, 1500, 50.9, 0.28, 0.14, 0.4)
    for t in (52.0, 52.5, 53.0, 53.06): blip(240, 820, t, 0.10, 0.20, np.sin(t * 9) * 0.5)
    sweep(54.2, 0.6, 1, 3.5, lambda x: np.sin(np.pi * x) ** 2, 0.16); blip(520, 110, 54.82, 0.2, 0.30)
    for i, t in enumerate((55.0, 55.12, 55.2, 55.28)): blip(300 + 90 * i, 900 + 160 * i, t, 0.09, 0.17, -0.3 + 0.2 * i)
    whoosh(56.25, 0.5, 0.18, 2, 4); blip(700, 250, 56.3, 0.15, 0.16)
    for i in range(9): tick(56.62 + i * 0.045, 0.13, 1200 + 260 * (i % 3), -0.5 + i * 0.12)
    for i in range(8): 
        for j in range(min(6, 2 ** i)): blip(330 * 1.12 ** i, 900 * 1.1 ** i, 58 + i * 0.1 + j * 0.013, 0.07, 0.17 / (1 + j * 0.4), rng.uniform(-0.7, 0.7))
    whoosh(58.95, 0.45, 0.14, 1, 4); blip(900, 300, 59.25, 0.25, 0.12)
    clang(60.0, 0.22, 74); tick(60.02, 0.25, 900)
    for i in range(6): tick(60.5 + i * 0.08, 0.10, 700)
    for i in range(12): tick(61 + i * 0.04, 0.10, 2100 if i % 2 else 1700)
    blip(400, 3600, 61.5, 0.3, 0.12); bell(93, 61.5, 0.10)
    kick(62, 0.6); bassn(ROOT["C"], 62, 1.9, 0.26, 0.25); arp("C", 62, 2, 0.25, 0.08, 0.5, 24)
    for i in range(5): blip(1650, 1650, 62.5 + i * 0.125, 0.05, 0.05, 0.5)
    whoosh(63.8, 0.7, 0.15, 4, 1.2)
    bassn(ROOT["A"], 64, 1.4, 0.28, 0.4); kick(64, 0.6)
    for i in range(40): bell(PENTA[i % 12] + 12 * (i // 14), 64.05 + 1.1 * (i / 40) ** 0.8, 0.045, np.sin(i * 2.1) * 0.8, 0.4, 0.1, 0.9)
    sweep(64, 1.15, 1.5, 6, lambda x: x ** 1.2, 0.14); fall(65.3, 0.6, 0.18, 69)
    for i in range(9): tick(65.12 + i * 0.05, 0.10, 3300 - 200 * i, rng.uniform(-0.8, 0.8))

def act4():
    impact(66, 0.7); crash(66, 0.25); braam(26, 66, 1.9, 0.5); kick(66, 0.8)
    for i, m in enumerate((38, 41, 43, 45, 48, 50, 53, 55)): tom(m, 66 + i * 0.155, 0.42); pluck(m + 24, 66 + i * 0.155, 0.18, 0.8, -0.6 + 0.17 * i)
    riser(67, 1, 0.24, 57); roll(67.25, 0.75, 0.08, 0.3)
    line = (38, 36, 34, 33, 31, 29, 28, 26); chord = ("Dm", "F", "Bb", "A", "Gm", "F", "C", "Dm")
    for i in range(8):
        t = 68 + i; q = i / 7; fg = 1 - 0.55 * q
        whoosh(t, 0.8, 0.30 * (1 - 0.3 * q), 1, 5, 0.55); impact(t, 0.46 * fg + 0.1, 1.3); kick(t, 0.75); braam(line[i], t, 0.9, 0.30 * fg)
        if i < 7: kick(t + 0.5, 0.5 * (1 - 0.6 * q)); pad(CH[chord[i]], t, 1, 0.12 * fg, 0.5 * (1 - q), 0.3 * (1 - q), 0.02, 0.3)
        if i < 5: clap(t + 0.5, 0.28 * fg); arp(chord[i], t, 1, 0.125, 0.085 * fg, 0.75 - 0.4 * q, 12)
        if i < 4: [hat(t + 0.25 * k + 0.125, 0.12 * fg, k % 2 == 1) for k in range(4)]
        if i < 6: [bassn(line[i] + (12 if k == 2 else 0), t + 0.25 * k, 0.22, 0.24 * fg, 0.4) for k in range(4)]
        for k in range(int(26 * 0.55 ** i)): blip(500 + 1800 * rng.random(), 300, t - 0.55 + rng.random() * 0.5, 0.05, 0.07, rng.uniform(-0.9, 0.9), 0.15)
    pad([26, 38, 45], 75, 6.8, 0.085, 0.06, 0.02, 0.6, 0.6); ping(76.2, 81, 0.22)
    piano([50, 57, 64], 76.4, 0.20); piano([46, 57, 62], 77.4, 0.22); piano([45, 60], 78.6, 0.13); ping(79, 86, 0.10)
    # 1:20 the clock
    for i in range(12): tick(80 + i * 0.5, 0.16, 1700 if i % 2 else 2300, 0.25 * (-1) ** i)
    pad([38, 45, 52], 80, 6.2, 0.10, 0.05, 0.4, 0.8, 0.1)
    for t, x_ in EV["swing"]: r = x_ > 960; whoosh(t + 0.05, 0.4, 0.22, 1.5, 4.5, 0.4); tom(38 if r else 45, t + 0.04, 0.6); kick(t + 0.04, 0.5); bassn(26 if r else 33, t + 0.04, 0.24, 0.34, 0.5); pluck(62 if r else 69, t + 0.04, 0.24, 0.8, 0.5 if r else -0.5)
    riser(86, 1.86, 0.32, 50); pad([38, 39, 45, 57], 86.2, 1.62, 0.15, 0.1, 0.9, 0.5, 0.02)
    for i in range(26): tom(38 + i * 0.35, 86.25 + i * 0.0625, 0.05 + 0.012 * i)

def act5():
    # 1:28 behind us: the only major key in the film
    for i, ch in enumerate(("D", "Amaj", "Bm", "G")):
        t = 88 + 2 * i; pad(CH[ch] + [CH[ch][2] + 12, CH[ch][3] + 12], t, 2, 0.19, 0.75, 0.9, 0.02, 0.4 if i < 3 else 0.02); bline(ch, t, 2, 0.29, 0.5); arp(ch, t, 2, 0.125, 0.10, 0.9, 12); groove(t, t + 2)
    impact(88, 0.75); crash(88, 0.28); whoosh(88.05, 0.7, 0.28, 5, 1.5, 0.2); crash(92, 0.24); impact(92, 0.45); whoosh(92, 0.8, 0.22, 1, 6, 0.8)
    for i, m in enumerate((74, 81, 78, 76, 73, 81, 78, 76, 74, 83, 81, 78, 79, 78, 76, 74)): bell(m, 88 + i * 0.5, 0.17, 0, 0.45, 0.35); pluck(m, 88 + i * 0.5, 0.16, 1.0); pluck(m + 12, 88 + i * 0.5, 0.06, 1.0)
    # 1:36 ahead of us
    impact(96, 0.8, 3); braam(26, 96, 2.6, 0.62); crash(96, 0.2); braam(27, 98, 1.8, 0.40); braam(26, 100, 1.8, 0.42); braam(24, 102, 1.8, 0.46)
    pad([38, 39, 45], 96, 7.98, 0.11, 0.05, 0.5, 0.2, 0.01)
    for i in range(8): 
        g = 0.55 + 0.035 * i; kick(96 + i, g); kick(96.22 + i, g * 0.62)
        if i >= 6: kick(96.5 + i, g); kick(96.72 + i, g * 0.6)
    for k, (t, y) in enumerate(EV["lanes"]): clang(t, 0.26, 57 - int(y * 10), 0.35); impact(t, 0.26, 0.9); snare(t, 0.16); sweep(t, 0.35, 5, 1.5, lambda x: (1 - x) ** 2, 0.12)
    for i in range(32): bassn(26 + (12 if i % 4 == 2 else 0), 100 + i * 0.125, 0.11, 0.10 + 0.007 * i, 0.15 + 0.02 * i)
    riser(100, 4, 0.34, 50); roll(102.5, 1.5, 0.05, 0.32)

def act6():
    # 1:44 Mars
    impact(104, 0.4); pad([38, 45, 53, 64], 104, 4.4, 0.12, 0.05, 0.12, 0.05, 1.0)
    for m, t in ((77, 104.25), (76, 104.75), (69, 105.25), (72, 105.75), (76, 106.25)): bell(m, t, 0.13, 0.15)
    blip(300, 1300, 106.5, 0.14, 0.26, 0.4); whoosh(106.5, 0.4, 0.12, 2, 5)
    for i in range(9): blip(700 + 260 * np.sin(i * 2.3), 1000 + 420 * np.sin(i * 1.7 + 1), 106.8 + i * 0.16, 0.09, 0.09, 0.45)
    piano([46, 53, 57], 106.65, 0.20); whoosh(108.5, 0.8, 0.14, 4, 1)
    for i in range(9): tick(108.7 + i * 0.045, 0.08, 1400 + 150 * i, -0.6 + 0.15 * i)
    pad([38, 44, 50], 108.8, 3.1, 0.13, 0.05, 0.75, 0.6, 0.02)
    for i, t in enumerate((109, 109.5, 110, 110.5)): impact(t, 0.5, 1.2); clang(t, 0.22, 45 + 3 * i, -0.4 + 0.3 * i); kick(t, 0.65); bassn(26 + i, t, 0.4, 0.34, 0.6); whoosh(t + 0.08, 0.36, 0.16, 1.5, 4.5, 0.4)
    kick(111, 0.5); kick(111.22, 0.32); kick(111.5, 0.55); riser(110.5, 1.48, 0.22, 50)
    # 1:52 quiet, and the first note again
    for t, m in ((112.05, 86), (114, 81), (116, 86), (118, 81)): ping(t, m, 0.28)
    pad([38, 45, 57, 64], 112.1, 3.6, 0.085, 0.05, 0.16, 1.2, 1.0); pad([34, 46, 57, 62], 115.7, 2.3, 0.085, 0.14, 0.1, 0.8, 0.9)
    piano([62, 69, 76], 112.7, 0.13); piano([58, 65, 69], 115.7, 0.15); piano([62, 64], 117, 0.09)
    pad([26, 38, 39], 117.4, 2.3, 0.16, 0.0, 0.5, 1.6, 0.15, 0.3); sweep(117.6, 2.1, 0.2, 2.6, lambda x: x ** 2, 0.12)

def master():
    n = N; t = np.arange(n) / SR
    duck = np.ones(n, np.float32)
    for k, g in kicks: i = int(k * SR); m = int(0.4 * SR); s = slice(i, min(n, i + m)); x = np.arange(s.stop - s.start) / SR; duck[s] = np.minimum(duck[s], 1 - 0.62 * g * np.exp(-x / 0.10))
    out = np.zeros((n, 2), np.float32); d3 = int(0.375 * SR); e = filt(filt(bus["echo"], "low", 3800), "high", 300); tap = e.copy(); wet = np.zeros_like(e)
    for i in range(6): tap = np.roll(tap[:, ::-1], d3, 0) * 0.52; tap[:d3] = 0; wet += tap
    L = int(3.4 * SR); x = np.arange(L) / SR; ir = rng.standard_normal((L, 2)).astype(np.float32); hi = filt(ir, "low", 6500) * np.exp(-x / 0.42)[:, None]; lo = filt(ir, "low", 1800) * np.exp(-x / 0.95)[:, None]; ir = filt((hi + 1.6 * lo).astype(np.float32), "high", 190); ir[: int(0.012 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum(0))
    snd = bus["send"] + wet * 0.35; rev = np.stack([fftconvolve(snd[:, c], ir[:, c])[:n] for c in (0, 1)], 1).astype(np.float32)
    dk = duck[:, None]
    out = bus["drums"] + bus["fx"] + filt(bus["bass"], "high", 28) * (0.35 + 0.65 * dk) + (bus["music"] + wet * 0.5) * dk + rev * 0.42 * (0.4 + 0.6 * dk)
    # silences are instruments too: the held breath before each drop, and the final fade
    gate = np.ones(n, np.float32)
    def hush(a, b, lvl, fo=0.05, fi=0.004): gate[(t >= a) & (t < b)] = lvl; m = (t >= a) & (t < a + fo); gate[m] = 1 - (1 - lvl) * ((t[m] - a) / fo); m = (t >= b - fi) & (t < b); gate[m] = lvl + (1 - lvl) * ((t[m] - b + fi) / fi)
    hush(37.4, 38.0, 0.34); hush(87.88, 88.0, 0.05, 0.03); hush(103.98, 104.0, 0.2, 0.01)
    f = np.clip((119.95 - t) / 0.6, 0, 1); gate *= f.astype(np.float32); out *= gate[:, None]
    out = filt(out[: int(DUR * SR)], "high", 31, 4); out = np.tanh(out * 1.05) / 1.05
    return out

if __name__ == "__main__":
    for a in (act1, act2, act3, act4, act5, act6): a()
    y = master(); pk = np.abs(y).max(); print("peak", pk)
    for a in range(0, 120, 4): s = y[a * SR:(a + 4) * SR]; print(f"{a:3d}s rms {20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-9):6.1f} dB  peak {np.abs(s).max():.2f}", "#" * int(max(0, 50 + 20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-9))))
    dst = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "../build/score_raw.wav"); os.makedirs(os.path.dirname(os.path.abspath(dst)), exist_ok=True); wavfile.write(dst, SR, (y / pk * 0.98).astype(np.float32))
