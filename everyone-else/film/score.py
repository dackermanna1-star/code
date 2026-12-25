"""Original score and sound design for EVERYONE ELSE, plus the first bars of Beethoven's Op. 27 No. 2.
The main theme is a five-note phrase. At the end of the film it is played with its last note missing."""
import sys, os, json, math, re, numpy as np, soundfile as sf, librosa, functools
from scipy.signal import oaconvolve, butter, sosfilt, sosfiltfilt, resample_poly
WORK = os.environ.get("FILM_WORK", "/home/user/work"); SR = 48000; P2 = SR // 2
rng = np.random.default_rng(77)
db = lambda x: 10 ** (x / 20)
class Bus:
    def __init__(s, n): s.x = np.zeros((n, 2), np.float32)
    def add(s, y, t, g=1.0, pan=0.0):
        if y.ndim == 1: a = (pan + 1) * math.pi / 4; y = np.column_stack([y * math.cos(a), y * math.sin(a)]) * 1.2
        i = int(t * SR); j = max(0, -i); i = max(0, i); k = min(len(s.x) - i, len(y) - j)
        if k > 0: s.x[i:i + k] += (y[j:j + k] * g).astype(np.float32)
def filt(x, f, kind="low", o=2): return sosfilt(butter(o, f, kind, fs=SR, output="sos"), x, axis=0)
def ir(sec, damp, seed, pre=.02):
    r = np.random.default_rng(seed); n = int(sec * SR); t = np.arange(n) / SR; o = np.zeros((n + int(pre * SR), 2), np.float32)
    for c in range(2):
        z = r.normal(0, 1, n); hi = filt(z, damp, "low", 1); lo = filt(z, 500, "low", 1); y = hi * np.exp(-6.9 * t / (sec * .55)) + lo * 1.6 * np.exp(-6.9 * t / sec); y *= 1 - np.exp(-t / .012); o[int(pre * SR):, c] = y
    return o / np.sqrt((o ** 2).sum(0, keepdims=True))
def verb(x, I): return np.column_stack([oaconvolve(x[:, c], I[:, c])[:len(x)] for c in (0, 1)]).astype(np.float32)

# ---------------------------------------------------------------- piano (Salamander Grand, CC BY 3.0)
NAMES = {"C": 0, "D#": 3, "F#": 6, "A": 9}
SAMP = sorted((12 * (int(k[-1]) + 1) + NAMES[k[:-1]], k) for k in [n + str(o) for n in NAMES for o in range(0, 7)] if os.path.exists(f"{WORK}/piano/v4_{k}.ogg"))
@functools.lru_cache(400)
def smp(k, v): y, sr = sf.read(f"{WORK}/piano/v{v}_{k}.ogg", dtype="float32"); y = y if y.ndim == 2 else np.column_stack([y, y]); on = np.argmax(np.abs(y).max(1) > .01 * np.abs(y).max()); return y[max(0, on - 60):], sr
def note(m, vel, dur, rel=.9):
    """m may be fractional (used for the 19-tone music of the other world)."""
    km, k = min(SAMP, key=lambda q: abs(q[0] - m)); lay = 2 if vel < .28 else 4 if vel < .48 else 6 if vel < .70 else 9; y, sr = smp(k, lay); n = min(len(y), int((dur + rel) * SR * 1.2)); r = 2 ** ((m - km) / 12) * sr / SR; N = int(min((len(y) - 2) / r, (dur + rel) * SR)); ix = np.arange(N) * r; i = ix.astype(int); f = (ix - i)[:, None].astype(np.float32); z = y[i] * (1 - f) + y[i + 1] * f; e = np.ones(N, np.float32); a = int(dur * SR)
    if N > a: e[a:] = np.exp(-np.arange(N - a) / (rel * SR / 5))
    e[-200:] *= np.linspace(1, 0, min(200, N)); ref = {2: .10, 4: .19, 6: .30, 9: .5}[lay]; return z * e[:, None] * (vel / max(ref, .05)) * .55
# ---------------------------------------------------------------- pads
def pad(freqs, dur, bright=1.0, att=3.5, rel=5.0, seed=0, breath=.25):
    r = np.random.default_rng(seed); n = int((dur + rel) * P2); t = np.arange(n, dtype=np.float32) / P2; L = np.zeros(n, np.float32); R = np.zeros(n, np.float32)
    for q, f in enumerate(freqs):
        for v in range(3):
            det = 2 ** (r.normal(0, 4.5) / 1200); pan = r.uniform(-.8, .8); lf = .75 + .25 * np.sin(6.283 * (r.uniform(.04, .13) * t + r.random())); vib = 6.283 * f * det * t + .35 * np.sin(6.283 * (r.uniform(.15, .3) * t + r.random())); s = np.zeros(n, np.float32)
            for h in range(1, 8):
                if f * h > 4200: break
                s += np.sin(h * vib + r.uniform(0, 6.28)) * (h ** (-1.55 - .5 * (1 - bright))) * (.8 + .2 * np.sin(6.283 * (r.uniform(.05, .2) * t + r.random())))
            s *= lf * (180 / max(f, 90)) ** .35; L += s * (1 - pan) * .5; R += s * (1 + pan) * .5
    e = np.minimum(1, t / att) ** 1.5 * np.where(t > dur, np.cos(np.clip((t - dur) / rel, 0, 1) * math.pi / 2) ** 2, 1); air = r.normal(0, 1, (n, 2)).astype(np.float32); so = butter(2, [500, 2600], "band", fs=P2, output="sos"); air = sosfilt(so, air, axis=0) * breath * .35
    y = (np.column_stack([L, R]) / (len(freqs) * 2.2) + air * .12) * e[:, None]; return resample_poly(y, 2, 1, axis=0).astype(np.float32) * .30
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def sub(f, dur, att=2, rel=3): n = int((dur + rel) * SR); t = np.arange(n) / SR; e = np.minimum(1, t / att) * np.where(t > dur, np.clip(1 - (t - dur) / rel, 0, 1), 1); return ((np.sin(6.283 * f * t) + .28 * np.sin(12.566 * f * t + .4) + .08 * np.sin(18.85 * f * t)) * e * (.85 + .15 * np.sin(6.283 * .07 * t))).astype(np.float32) * .16
# ---------------------------------------------------------------- effects
def wind(dur, seed=1, lo=170, hi=900, howl=.5):
    r = np.random.default_rng(seed); n = int(dur * SR); t = np.arange(n) / SR; o = []
    for c in range(2):
        z = r.normal(0, 1, n); a = sosfilt(butter(2, [lo, hi], "band", fs=SR, output="sos"), z); g = np.interp(t, np.arange(0, dur + 3, 1.3), .45 + .55 * r.random(len(np.arange(0, dur + 3, 1.3))) ** 1.5); h = sosfilt(butter(2, [430, 520], "band", fs=SR, output="sos"), z) * np.interp(t, np.arange(0, dur + 4, 2.1), r.random(len(np.arange(0, dur + 4, 2.1))) ** 3) * 2.6 * howl; o.append((a * g + h))
    y = np.column_stack(o); f = int(min(2.5, dur / 3) * SR); y[:f] *= np.linspace(0, 1, f)[:, None]; y[-f:] *= np.linspace(1, 0, f)[:, None]; return (y * .055).astype(np.float32)
def paper(seed):   # the soft sound of a print or a tag being put down
    r = np.random.default_rng(seed); n = int(.16 * SR); t = np.arange(n) / SR; z = r.normal(0, 1, n); a = sosfilt(butter(2, [700, 3800], "band", fs=SR, output="sos"), z) * np.exp(-t / .016) + .35 * sosfilt(butter(2, [1500, 6000], "band", fs=SR, output="sos"), z) * np.exp(-np.maximum(0, t - .03) / .02) * (t > .03); b = np.sin(6.283 * (92 * t - 60 * t * t)) * np.exp(-t / .035) * .9; return ((a * .30 + b * .5) * np.minimum(1, t / .0015)).astype(np.float32)
def boom(f0=58, f1=31, d=3.2): t = np.arange(int(d * SR)) / SR; f = f1 + (f0 - f1) * np.exp(-t / .12); return (.36 * np.sin(6.283 * np.cumsum(f) / SR) * np.exp(-t / .75) * np.minimum(1, t / .02)).astype(np.float32)
def tick(hi=True): t = np.arange(int(.05 * SR)) / SR; r = np.random.default_rng(3); return ((np.sin(6.283 * (2350 if hi else 1850) * t) * np.exp(-t / .004) + r.normal(0, .5, len(t)) * np.exp(-t / .0012)) * .5).astype(np.float32)
def dialtone(d): t = np.arange(int(d * SR)) / SR; y = np.sin(6.283 * 350 * t) + np.sin(6.283 * 440 * t); y = sosfilt(butter(2, [320, 2800], "band", fs=SR, output="sos"), np.tanh(y * .8)); e = np.minimum(1, t / .012) * np.clip((d - t) / .02, 0, 1); return (y * e * .25).astype(np.float32)
def fire(d, seed): r = np.random.default_rng(seed); n = int(d * SR); y = sosfilt(butter(1, 420, "low", fs=SR, output="sos"), r.normal(0, 1, n)) * .05; k = r.integers(0, n - 900, int(d * 9)); [y.__setitem__(slice(i, i + 400), y[i:i + 400] + r.normal(0, 1, 400) * np.exp(-np.arange(400) / r.uniform(12, 60)) * r.uniform(.05, .35)) for i in k]; f = int(1.5 * SR); y[:f] *= np.linspace(0, 1, f); y[-f:] *= np.linspace(1, 0, f); return y.astype(np.float32)
def drip(seed): r = np.random.default_rng(seed); t = np.arange(int(.12 * SR)) / SR; f = r.uniform(900, 1700); return (np.sin(6.283 * (f * t + 900 * t * t)) * np.exp(-t / .018) * .4).astype(np.float32)
def steps(d, seed, rate=1.78): 
    r = np.random.default_rng(seed); y = np.zeros(int(d * SR), np.float32); t = .3
    while t < d - .4: n = int(.17 * SR); q = np.arange(n) / SR; z = sosfilt(butter(2, [900, 5200], "band", fs=SR, output="sos"), r.normal(0, 1, n)) * (np.exp(-((q - .035) / .022) ** 2) + .6 * np.exp(-((q - .095) / .03) ** 2)) * r.uniform(.6, 1); i = int(t * SR); y[i:i + n] += z * .16; t += 1 / rate * r.uniform(.94, 1.06)
    return y

# ---------------------------------------------------------------- Beethoven, from the score
def kern():
    """Durations, pitches and voices of the opening, read from the Humdrum edition."""
    out = []; pos = 0; act = []; base = {"c": 0, "d": 2, "e": 4, "f": 5, "g": 7, "a": 9, "b": 11}
    dur = lambda s: 4 / int(re.search(r"\d+", s).group()) * (1.5 if "." in s else 1) if re.search(r"\d", s) else 0
    for ln in open(f"{WORK}/data/moon.krn"):
        ln = ln.rstrip("\n")
        if not ln or ln[0] in "!*=" or ln.startswith("**"): 
            if ln.startswith("*") and ("*^" in ln or "*v" in ln): pass
            continue
        tk = ln.split("\t")[:-1]; ds = []
        for c, cell in enumerate(tk):
            if cell == ".": continue
            for s in cell.split(" "):
                d = dur(s)
                if d == 0: continue
                ds.append(d); m = re.search(r"([a-gA-G]+)([#n-]*)", s)
                if "r" in s or not m: continue
                l = m.group(1); mid = 12 * (4 + len(l) if l[0].islower() else 4 - len(l)) + base[l[0].lower()] + (12 if False else 0); mid += m.group(2).count("#") - m.group(2).count("-"); tie = "]" in s or "_" in s; out.append([pos, d, mid + (0 if l[0].islower() else 0), tie])
        act = [[p, d] for p, d in act if p + d > pos + 1e-6] + [[pos, d] for d in ds]; pos = min(p + d for p, d in act) if act else pos
    return out
def moonlight(start, bar5, stop):
    K = [q for q in kern() if q[0] < 90]; MEL0 = 4 * 4 + 3; bps = (bar5 - start) / MEL0; ev = []; r = np.random.default_rng(6)
    for pos, d, m, tie in K:
        if tie: continue
        t = start + pos * bps + r.normal(0, .008) + (.018 if m >= 68 and pos >= MEL0 else 0); 
        if t < stop: ev.append([t, d * bps, int(m), .20 + r.uniform(-.02, .02) if d < .5 else (.36 if m > 60 else .27)])
    return ev, bps

THEME = [(0, 68), (1.15, 64), (2.3, 63), (3.45, 59), (5.0, 61)]                # G# E D# B  C#  (the last note comes home)
def theme(B, t, v=.42, st=1.0, n=5, oct=0, tune=None, low=True):
    for i, (dt, m) in enumerate(THEME[:n]):
        q = m + 12 * oct; q = tune(q) if tune else q; B.add(note(q, v * (1 if i % 2 == 0 else .88), 6.5, 2.5), t + dt * st, 1.0); 
        if low and i in (0, 3): B.add(note(tune(q - 24) if tune else (49 if i == 0 else 47) + 0, v * .62, 7, 3), t + dt * st + .02, .9)
edo19 = lambda m: 61 + round((m - 61) * 19 / 12) * 12 / 19 + .0
CH = dict(Csm9=[37, 49, 56, 63, 64, 71], A9=[33, 45, 52, 59, 61, 64], E=[40, 47, 56, 59, 66, 68], Fsm=[42, 49, 57, 61, 64, 68], B=[35, 47, 54, 59, 63, 66], Gsm=[44, 51, 56, 59, 63, 70], Dmaj=[38, 45, 54, 57, 61, 64], Csus=[37, 44, 49, 54, 56, 61], low=[25, 37, 44], lowD=[26, 38, 45])

def render(TL, total, events=(), out=None):
    n = int(total * SR); PN, PD, FX, DRY = Bus(n), Bus(n), Bus(n), Bus(n); seg = TL["seg"]; S = lambda i: seg[i]["start"]; E = lambda i: seg[i]["end"]; W = lambda i, w, k=0: ([x[1] for x in seg[i]["words"] if re.sub(r"[^a-z0-9]", "", x[0].lower()).startswith(w)] or [S(i)] * 9)[k]
    def chords(t0, t1, seq, g=1.0, bright=.6, step=11.5, tune=None, subs=True, breath=.25):
        t = t0; k = 0
        while t < t1 - 1.5:
            d = min(step, t1 - t); c = CH[seq[k % len(seq)]]; f = [hz(tune(m) if tune else m) for m in c[1:]]; PD.add(pad(f, d, bright, min(3.8, d * .4), 5.0, int(t * 10), breath), t, g)
            if subs: PD.add(sub(hz(c[0] if c[0] > 30 else c[0] + 12), d), t, g * .9)
            t += step; k += 1
    def ost(t0, t1, seq, v=.2, step=11.5, rate=.46, tune=None, grow=0.0, oct=0):
        t = t0; i = 0
        while t < t1:
            c = CH[seq[int((t - t0) / step) % len(seq)]]; u = (t - t0) / max(1, t1 - t0); pat = [2, 4, 3, 5, 4, 3]; m = c[pat[i % 6] % len(c)] + 12 * oct; m = tune(m) if tune else m; vv = v * (1 + grow * u) * (1.12 if i % 6 == 0 else .92) * rng.uniform(.88, 1.1) * min(1, (t - t0) / 4 + .3) * min(1, (t1 - t) / 3 + .2); PN.add(note(m, vv, rate * 3.2, 1.2), t + rng.normal(0, .006), .85, rng.uniform(-.3, .3)); t += rate; i += 1
    def sparse(t0, t1, seq, v=.27, step=11.5, gap=(2.4, 4.6), tune=None, oct=1):
        t = t0 + rng.uniform(.4, 1.6)
        while t < t1 - 1:
            c = CH[seq[int((t - t0) / step) % len(seq)]]; m = rng.choice(c[2:]) + 12 * (rng.random() < .45) * oct; PN.add(note(tune(m) if tune else int(m), v * rng.uniform(.8, 1.15), 5, 2), t, 1, rng.uniform(-.35, .35))
            if rng.random() < .3: m2 = rng.choice(c[2:]) + 12; PN.add(note(tune(m2) if tune else int(m2), v * .75, 5, 2), t + rng.uniform(.35, .7), 1, rng.uniform(-.35, .35))
            t += rng.uniform(*gap)
    CH_ = 4.3; chap = lambda i, k=.15: (FX.add(boom(), S(i) - CH_ + .55, .50 * 1), PN.add(note(37, .34, 6, 3), S(i) - CH_ + .55), PN.add(note(49, .22, 6, 3), S(i) - CH_ + .57))
    # --- cold open
    FX.add(wind(E("a05") + 3.0, 1), 0, 1.0); PD.add(sub(hz(37), 12, 5), .5, .8); PN.add(note(61, .26, 7, 3), 2.6); PN.add(note(68, .22, 7, 3), 4.0); chords(E("a01") - 1, S("a05") - 1.0, ["Csm9", "A9", "E", "Fsm"], .62, .35); sparse(S("a02"), S("a05") - 2, ["Csm9", "A9", "E", "Fsm"], .25)
    FX.add(steps(S("a04") - S("a03") + 3.6, 4), S("a03") - .2, .34); w = W("a07", "isaac"); PD.add(pad([hz(m) for m in (37, 49, 56, 63)], 1.5, .4, 1.2, 2, 5), S("a06") - .4, .5); chords(S("a06"), S("a07") - 1.4, ["low"], .7, .3, 9)
    FX.add(boom(64, 34, 4), w, .75); [PN.add(note(m, .5 if m < 50 else .36, 8, 4), w + .02 * i) for i, m in enumerate((25, 37, 49, 56, 63, 68))]; chords(w, S("a09") - 1, ["Csm9", "A9"], .72, .5, 13); FX.add(wind(S("b01") - S("a08") - 6, 5), S("a08") - 1, .85); sparse(S("a08") + 2, S("a09"), ["Csm9", "A9"], .24); chords(S("a09") - .5, E("a10") + 2, ["lowD", "low"], .95, .35, 8)
    T0 = E("a10") + 1.2; TT = S("b01") - .35 - T0; chords(T0 + 1.0, S("b01") + 3, ["Csm9", "A9"], 1.25, .9, TT * .55); theme(PN, T0 + TT * .5 - .9, .52, .92); FX.add(boom(60, 30, 4), T0 + TT * .5 + .7, .85)
    # --- I
    A = ["E", "B", "Csm9", "A9"]; chords(S("b01") + 2, S("b06") - .5, A, .55, .55); ost(S("b02") - .2, S("b05") + 1, A, .185); 
    t1 = W("b05", "hundred"); t = S("b05") + .5
    while t < t1 + .5: FX.add(tick(), t, .10); t += .085 + .16 * max(0, (t - t1 + 1.8) / 2) ** 2
    tq = W("b05", "inevitable"); [PN.add(note(m, .32, 7, 3), tq + .35) for m in (45, 57, 61, 68)]; chords(S("b06") - .5, S("b07"), ["Fsm", "A9", "Csm9"], .6, .4); sparse(S("b06"), S("b07") - 1, ["Fsm", "A9", "Csm9"], .25); PN.add(note(64, .3, 5, 3), E("b07") + .25); PN.add(note(71, .26, 5, 3), E("b07") + .75); chords(S("b07"), W("b08", "lights") - .1, ["E", "A9"], .62, .6, 9)
    ost(S("b08"), W("b08", "lights") - .3, ["E", "A9"], .17, 9); PD.add(sub(hz(37), 3.5, .3, 3), W("b08", "lights"), 1.0); FX.add(boom(50, 28, 3), W("b08", "lights"), .6); chords(S("b09") - .4, S("b11") - .5, ["Csm9", "Fsm", "B", "E"], .55, .5); ost(S("b09"), S("b11") - 1, ["Csm9", "Fsm", "B", "E"], .185); chords(S("b11") - .5, E("b12") + 2.0, ["A9", "Gsm"], .7, .4, 12); sparse(S("b11") + 1, E("b12"), ["A9", "Gsm"], .24); chap("c01")
    # --- II
    Q = ["A9", "Dmaj", "Fsm", "E"]; chords(S("c01") - .4, S("c04") - .6, Q, .58, .5); sparse(S("c01"), S("c03"), Q, .27, gap=(1.8, 3.4)); ost(S("c02"), S("c04") - 1, Q, .15, rate=.52); FX.add(wind(E("c04") - S("c04") + 4, 9, 220, 1200), S("c04") - .6, 1.1); PD.add(sub(hz(37), E("c04") - S("c04"), 2, 1.2), S("c04"), .7); PN.add(note(49, .3, 7, 3), W("c04", "fell") + .7); PN.add(note(52, .26, 7, 3), W("c04", "seventeen") + .3)
    chords(S("c05"), E("c05") - .4, ["A9", "Fsm"], .5, .35, 9); FX.add(tick(False), E("c05") + 1.15, .3); DRY.add(filt(dialtone(3.3), 2200), E("c05") + 1.25, .11, .1); FX.add(tick(False), E("c05") + 4.55, .3)
    R = ["Fsm", "A9", "E", "B"]; chords(S("c06") - .2, E("c11") + 2.4, R, .60, .5); sparse(S("c06"), S("c07"), R, .25); ost(S("c07"), S("c10") - .5, R, .185, grow=.35); ost(S("c10") + 1, S("c11") - .5, R, .16); sparse(S("c11"), E("c11") + 1, R, .25); chap("d01")
    # --- III: Beethoven, then nothing
    m0 = E("d01") + .55; stop = E("d06") + 1.0; ev, bps = moonlight(m0, E("d04") + 1.05, stop); MN = Bus(n)
    for t, d, m, v in ev: MN.add(note(m, v * 1.02, min(d * 1.7, stop - t), .10 if t + d > stop - .4 else 1.3), t)
    k = int(stop * SR); f = int(.09 * SR); MN.x[k - f:k] *= np.linspace(1, 0, f)[:, None]; MN.x[k:] = 0; json.dump(dict(notes=ev, start=m0, stop=stop), open(f"{WORK}/moon_notes.json", "w"))
    PD.add(sub(hz(25 + 12), E("d07") - S("d07") + 3, 4, 3), S("d07"), .32); chap("e01")
    # --- IV
    t = S("e01") + .2
    while t < E("e04") + .5: FX.add(tick(int(t) % 2 == 0), t, .10); t += 1.0
    PD.add(sub(hz(37), E("e04") - S("e01"), 3, 3), S("e01"), .75); chords(S("e03") + 2, E("e04") + 1, ["lowD", "Csus"], .55, .35, 9); FX.add(wind(E("e05") - S("e05") + 3, 12), S("e05") - .8, .95); FX.add(steps(E("e05") - S("e05"), 5), S("e05"), .30); chords(S("e05"), S("e07"), ["Csm9", "Dmaj"], .5, .35); t = S("e06") + .1
    while t < E("e06") + 1: FX.add(tick(int(t) % 2 == 0), t, .12); t += 1.0
    U = ["Csm9", "A9", "Fsm", "Gsm"]; e9 = E("e09"); chords(S("e07"), e9 + .6, U, .80, .75, 9.2); ost(S("e07"), e9 + .3, U, .16, 9.2, .46, grow=.9); ost(S("e08"), e9 + .3, U, .11, 9.2, .345, grow=1.2, oct=1); ost(S("e09") - 1, e9 + .3, U, .13, 9.2, .69, grow=.8, oct=-1); [FX.add(boom(52, 30, 3), S("e08") + i * 4.6, .32 + .07 * i) for i in range(int((e9 - S("e08")) / 4.6))]
    chords(S("e10") + .3, S("e11"), ["low"], .8, .3, 14); sparse(S("e10") + 2, S("e11"), ["Csus"], .2); chords(S("e11"), S("e12"), ["A9", "B"], .75, .6, 6.5); te = S("e12"); chords(te + .1, S("f01") - 1.5, ["Csm9", "A9"], 1.45, 1.0, 7); theme(PN, te + .45, .6, .95); theme(PN, te + .47, .34, .95, oct=1, low=False); FX.add(boom(62, 29, 4), te + .45, .95); chap("f01")
    # --- V
    chords(S("f01"), S("f05") - 1, ["low", "lowD", "Csus"], .85, .3, 12); sparse(S("f02"), S("f04"), ["Csus"], .2, gap=(3, 6)); FX.add(wind(E("f04") - S("f03") + 5, 15, 120, 600), S("f03") - 1, 1.0); PN.add(note(37, .36, 8, 4), S("f04") + .1); chords(S("f05") - .5, S("f06"), ["Csm9", "Fsm"], .55, .4, 10); PD.add(sub(hz(25 + 12), S("f09") - S("f06"), 6, 4), S("f06"), .85); PD.add(pad([hz(m) for m in (37, 44, 51)], S("f08") - S("f06"), .15, 8, 5, 91, .5), S("f06"), .55)
    t = S("f06") + 1
    while t < S("f09") + 4: FX.add(drip(int(t * 100)), t, .30, rng.uniform(-.8, .8)); t += rng.uniform(1.6, 4.2)
    b = W("f06", "rings") - .5; FX.add(fire(E("f09") - b - 3, 6), b, .34); PN.add(note(56, .24, 7, 3), E("f08") + .6); PN.add(note(63, .22, 7, 3), E("f08") + 1.7); chords(S("f09"), S("g01") - 2.2, ["Csm9", "A9", "Csm9"], .82, .55, 11); theme(PN, E("f10") + .5, .44, 1.0, n=4); chap("g01")
    # --- VI: the other world is tuned to nineteen notes in the octave
    G = ["A9", "E", "Fsm", "B", "Csm9"]; chords(S("g01") - .5, S("g07a"), G, .72, .85, 12, edo19, breath=.45); sparse(S("g01"), S("g04"), G, .24, 12, (2, 4), edo19); [PN.add(note(edo19(m), .22, 6, 3), S("g05") + 1.0 + i * .55, 1, -.5 + i * .16) for i, m in enumerate((80, 76, 73, 71, 68, 64, 61))]; ost(S("g06") - .2, S("g07a") - .5, G, .15, 12, .52, edo19)
    chords(S("g07a") - .2, S("g07d"), ["E", "A9", "Fsm"], .56, .5); ost(S("g07a"), S("g07d") - .5, ["E", "A9", "Fsm"], .16); chords(S("g07d"), S("g10"), G, .82, .85, 11, edo19, breath=.45); ost(S("g07d"), S("g08") - .6, G, .16, 11, .46, edo19); sparse(S("g08"), S("g10"), G, .24, 11, (2, 4), edo19); chords(S("g10"), E("g12") + 1.5, ["Csm9", "low"], .72, .5, 12, edo19); theme(PN, E("g12") + .5, .38, 1.05, tune=edo19)
    # --- VII
    FX.add(wind(S("h02") - S("h01") + 3, 21), S("h01") - 1.4, .9); PN.add(note(49, .28, 7, 3), S("h01") + .1); chords(S("h02"), S("h04"), ["low", "Csus"], .72, .3, 12); sparse(S("h02") + 1, S("h04"), ["Csus"], .22, gap=(3, 5)); chords(S("h04"), W("h05", "feels"), ["Fsm", "Csm9", "A9"], .72, .5, 10); sparse(S("h04"), W("h05", "feels"), ["Fsm", "Csm9", "A9"], .24, 10); tw = W("h05", "world"); chords(W("h05", "feels"), S("h06") - .2, ["E", "A9"], 1.2, .95, 6); [PN.add(note(m, .42, 8, 4), tw + .1 + i * .03) for i, m in enumerate((40, 52, 59, 64, 71))]
    FX.add(wind(E("h09") - S("h06") + 6, 23), S("h06") - 1.0, 1.0); PN.add(note(68, .28, 6, 3), S("h06") - .3); sparse(S("h06") + 2, S("h08") - 1, ["Csm9", "A9"], .25, 9); chords(S("h06"), S("h08") - .6, ["Csm9", "A9"], .52, .4, 9); [PN.add(note(m, .34, 8, 4), E("h07") + .35 + i * .03) for i, m in enumerate((37, 49, 56, 64))]; PD.add(sub(hz(37), E("h09") - S("h08") + 1, 3, 2.5), S("h08"), .85)
    t = S("h09") + .1; k = 0
    while t < E("h09") + 3.2: FX.add(boom(70, 44, .5), t, .34 * min(1, (E("h09") + 3.6 - t) / 2)); FX.add(boom(64, 40, .5), t + .20, .22 * min(1, (E("h09") + 3.6 - t) / 2)); t += .62; k += 1
    theme(PN, E("h10") + .9, .44, 1.0, n=4); cr = E("h10") + 5.8                                       # and the last note never comes
    chords(cr + .3, cr + 15.5, ["A9", "E", "Fsm", "B"], .85, .6, 5.2); ost(cr + .2, cr + 14.0, ["A9", "E", "Fsm", "B"], .20, 5.2); PD.add(sub(hz(37), 4.5, 1.5, 3), cr + 15.4, .6); PN.add(note(61, .30, 7, 4), cr + 18.2); PN.add(note(49, .26, 7, 4), cr + 18.22)
    for i, (t, kind) in enumerate(events): FX.add(paper(i % 40), t - .01, {"print": .30, "tag": .20}.get(kind, .2), rng.uniform(-.25, .25))
    # --- mix
    I1, I2, I3 = ir(5.2, 3200, 1), ir(7.5, 2100, 2, .035), ir(3.0, 4200, 3); pn = filt(PN.x, 6500, "low", 1) + verb(PN.x, I2) * .62; mn = filt(MN.x, 7500, "low", 1) + verb(MN.x, I1) * .40; pd = PD.x + verb(filt(PD.x, 140, "high"), I2) * .55; fx = FX.x + verb(FX.x, I1) * .35 + DRY.x
    return pn, mn, pd, fx
def lufs(x): 
    from subprocess import run; sf.write("/tmp/_l.wav", x, SR); r = run(["ffmpeg", "-hide_banner", "-i", "/tmp/_l.wav", "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr; return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", r)[-1])
def mix(TL, total, events=(), dst=f"{WORK}/mix.wav"):
    n = int(total * SR); vo = np.zeros(n, np.float32)
    for t, p in TL["clips"]: y, _ = sf.read(p, dtype="float32"); i = int(t * SR); vo[i:i + len(y)] += y[:n - i]
    pn, mn, pd, fx = render(TL, total, events); act = np.abs(vo) > .006; e = np.convolve(act[::480].astype(np.float32), np.ones(45) / 45, "same") > .04; g = np.zeros(len(e), np.float32); v = 0
    for i, a in enumerate(e): v += ((1.0 if a else 0.0) - v) * (.045 if a else .0085); g[i] = v
    duck = np.interp(np.arange(n), np.arange(len(g)) * 480, g).astype(np.float32)[:, None]; room = ir(.5, 5000, 9, .008); vs = np.column_stack([vo, vo]); vs = vs + verb(vs, room) * .035
    lv = lufs(np.column_stack([vo, vo])); vs *= db(-17.5 - lv); mus = pn * .95 + pd * 1.05; lm = lufs(mus); G = db(-25.0 - lm); print("voice", lv, "music", lm)
    m = mus * G * (1 - duck * (1 - db(-7.5))) + mn * db(-22.5 - lufs(mn[int((TL['seg']['d02']['start']) * SR):int(TL['seg']['d06']['end'] * SR)])) * (1 - duck * (1 - db(-6.0))) + fx * G * 1.25 * (1 - duck * (1 - db(-3.5)))
    y = vs + m; f = int(3.0 * SR); y[-f:] *= np.linspace(1, 0, f)[:, None] ** 1.5; sf.write(dst, y, SR, subtype="FLOAT"); sf.write(dst.replace("mix", "music_only"), m, SR, subtype="PCM_16"); return y
