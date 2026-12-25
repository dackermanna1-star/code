"""Music and sound design for THE LONG QUIET, rendered from the same timeline as the picture.

usage: DOC_WORK=... python score.py        -> WORK/music.wav (score) and WORK/sfx.wav (sound design), 48 kHz stereo float

Pads are PADsynth-style: each note is one long loop built in the frequency domain, every harmonic smeared into a narrow
band with random phase, which sounds like many players rather than one oscillator. The piano is Alexander Holm's
Salamander Grand (CC BY 3.0), softest layers only, darkened to sit under a voice.
"""
import functools, glob, json, math, os, re, sys
import numpy as np, soundfile as sf
from scipy import signal
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + "/../video")
from shared import RADIO, PULSAR, PEN_LEAD, pulse_amp
WORK = os.environ.get("DOC_WORK", "work"); SR = 48000
TL = json.load(open(f"{WORK}/timeline.json")); B = TL["beats"]; CH = {c["key"]: c for c in TL["chapters"]}
N = int((TL["total"] + .5) * SR); rng = np.random.default_rng(11)

# ------------------------------------------------------------------ clock
def key(s): return re.sub(r"[^a-z0-9]", "", s.lower()).replace("z", "s").replace("metre", "meter").replace("catalogue", "catalog")
def b(i, off=0.0): return B[i]["start"] + off
def e(i, off=0.0): return B[i]["end"] + off
def w(i, word, off=0.0, n=0):
    h = [s for x, s, z in B[i]["words"] if key(x).startswith(key(word))]
    if h: return h[min(n, len(h) - 1)] + off
    k = [key(x) for x in B[i]["text"].split()]; j = next((j for j, x in enumerate(k) if x.startswith(key(word))), 0); return B[i]["start"] + (B[i]["end"] - B[i]["start"]) * j / len(k) + off
def has(i): return i in B

# ------------------------------------------------------------------ buses
bus = {k: np.zeros((2, N), np.float32) for k in ("dry", "wet", "fxdry", "fxwet")}
def put(name, t, x, g=1.0):
    i = int(t * SR); x = np.atleast_2d(x); x = np.repeat(x, 2, 0) if x.shape[0] == 1 else x
    if i < 0: x = x[:, -i:]; i = 0
    n = min(x.shape[1], N - i)
    if n > 0: bus[name][:, i:i + n] += (x[:, :n] * g).astype(np.float32)
def db(x): return 10 ** (x / 20)
def pan(x, p): a = (p + 1) * math.pi / 4; return np.stack([x * math.cos(a), x * math.sin(a)]) * 1.0
def env(n, a, r):
    t = np.arange(n) / SR; d = n / SR; q = np.clip(t / max(a, 1e-3), 0, 1); z = np.clip((d - t) / max(r, 1e-3), 0, 1); return ((q * q * (3 - 2 * q)) * (z * z * (3 - 2 * z))).astype(np.float32)
def slow(n, period, lo, hi, seed=0):
    """Smooth random control signal."""
    r = np.random.default_rng(seed); k = int(n / SR / period) + 4; return np.interp(np.arange(n) / SR / period, np.arange(k), signal.savgol_filter(r.uniform(lo, hi, k + 4), 3, 1)[:k]).astype(np.float32)
def filt(x, kind, f, order=2): return signal.sosfilt(signal.butter(order, f, kind, fs=SR, output="sos"), x).astype(np.float32)

# ------------------------------------------------------------------ pads
L = 1 << 19
TIM = {   # slope, brightness corner, bandwidth in cents, formants
    "low": (1.15, 260, 14, ()), "warm": (1.45, 850, 26, ()), "choir": (1.25, 1500, 34, ((520, 90, 2.2), (980, 130, 1.4), (2500, 300, .5))), "glass": (2.1, 3200, 9, ()), "bow": (1.05, 1700, 20, ((430, 160, 1.0), (1250, 260, .8)))}
@functools.lru_cache(400)
def tone(m, tim):
    p, fc, bw, form = TIM[tim]; f0 = 440 * 2 ** ((m - 69) / 12); F = np.zeros(L // 2 + 1, np.float64); fr = np.arange(L // 2 + 1) * SR / L; r = np.random.default_rng(int(m * 7 + sum(map(ord, tim))))
    for n in range(1, 60):
        f = f0 * n * (1 + .00004 * n * n)
        if f > 9000: break
        a = n ** -p / (1 + (f / fc) ** 2) * (1 + sum(g * math.exp(-((f - c) / q) ** 2) for c, q, g in form))
        if tim == "glass" and n not in (1, 2, 3, 5): continue
        s = max(.35, f * (2 ** (bw / 1200) - 1) * (n ** -.25)); i0, i1 = int(max(0, (f - 5 * s)) * L / SR), int((f + 5 * s) * L / SR) + 2; F[i0:i1] += a * np.exp(-.5 * ((fr[i0:i1] - f) / s) ** 2) / math.sqrt(s)
    out = np.stack([np.fft.irfft(F * np.exp(1j * r.uniform(0, 2 * math.pi, len(F)))) for _ in range(2)]); return (out / np.sqrt((out ** 2).mean()) * .1).astype(np.float32)

def pad(t0, t1, notes, tim="warm", g=-20.0, a=5.0, r=7.0, wet=.75, seed=0):
    n = int((t1 - t0) * SR)
    if n < SR: return
    ev = env(n, min(a, (t1 - t0) * .45), min(r, (t1 - t0) * .5)); x = np.zeros((2, n), np.float32)
    for j, m in enumerate(notes):
        q = tone(m, tim); o = (seed * 7919 + j * 104729 + int(t0 * 1000)) % L; idx = (np.arange(n) + o) % L; lev = slow(n, 5.5 + j, .55, 1.0, seed * 31 + j + int(t0)); x += q[:, idx] * lev * (1.0 if m < 60 else .72)
    x *= ev * db(g) / math.sqrt(len(notes)) * 3.2; put("dry", t0, x, 1 - wet * .6); put("wet", t0, x, wet)

# ------------------------------------------------------------------ piano
NOTE = {"C": 0, "D#": 3, "F#": 6, "A": 9}
@functools.lru_cache(1)
def keys():
    d = {}
    for v in (3, 5, 8):
        for p in glob.glob(f"{WORK}/piano/v{v}/package/audio/*.ogg"):
            m = re.match(r"([A-G]#?)(\d)v\d", os.path.basename(p)); d[(v, NOTE[m[1]] + 12 * (int(m[2]) + 1))] = p
    return d
@functools.lru_cache(256)
def note(m, v):
    k = min((q for q in keys() if q[0] == v), key=lambda q: abs(q[1] - m)); x, sr = sf.read(keys()[k], dtype="float32"); assert sr == SR; x = x.T; rate = 2 ** ((m - k[1]) / 12); n = int(x.shape[1] / rate); idx = np.arange(n) * rate; y = np.stack([np.interp(idx, np.arange(x.shape[1]), c) for c in x]).astype(np.float32); f = min(SR // 2, n // 3); y[:, -f:] *= np.linspace(1, 0, f) ** 2; return y / max(np.abs(y).max(), 1e-6)
def piano(t, m, vel=.5, g=0.0, wet=.55, dark=2100, p=0.0):
    """Softest layer, low-passed like felt; level and brightness follow velocity."""
    y = note(m, 3 if vel < .62 else 5); y = filt(y, "lowpass", dark * (.65 + .8 * vel), 2); y = filt(y, "highpass", 45, 1); lv = db(-22 + 16 * (vel - .5) + g) * (1.25 if m < 45 else 1.0); lr = np.array([[math.cos((p + 1) * math.pi / 4)], [math.sin((p + 1) * math.pi / 4)]]) * 1.414; t += rng.normal(0, .012); put("dry", t, y * lr, lv * (1 - wet * .35)); put("wet", t, y * lr, lv * wet * 1.25)
def phrase(t, seq, g=0.0, sp=1.0, **k):
    for i, (o, m, v) in enumerate(seq): piano(t + o * sp, m, v + rng.normal(0, .02), g, p=(m - 62) / 60, **k)
def toll(t, m=26, g=-15.0, long=1.0):
    """A deep resonant tone: the piano's bottom string, an octave down, mostly reverb."""
    y = note(m + 12, 8); n = int(y.shape[1] * 2 * long); idx = np.arange(n) / 2.0 / long * 1.0; idx = np.clip(np.arange(n) * .5, 0, y.shape[1] - 1); y = np.stack([np.interp(idx, np.arange(y.shape[1]), c) for c in y]).astype(np.float32); y = filt(filt(y, "lowpass", 620, 2), "highpass", 42, 2) * env(y.shape[1], .02, 3.0); put("dry", t, y, db(g) * .55); put("wet", t, y, db(g) * .95)
def swell(t_end, m, g=-26.0, dur=5.0):
    """A reversed, blurred piano note that leans gently into t_end. Used instead of risers."""
    y = note(m, 5)[:, :int(dur * SR)][:, ::-1]; n = y.shape[1]; y = filt(y, "lowpass", 1100, 2) * (np.linspace(0, 1, n) ** 1.5).astype(np.float32); y[:, -2400:] *= np.linspace(1, 0, 2400).astype(np.float32); put("wet", t_end - n / SR, y, db(g) * 1.3); put("dry", t_end - n / SR, y, db(g) * .3)

# ------------------------------------------------------------------ noise-based ambience
def noise(n, seed, color=1.0):
    """Coloured stereo noise, made in blocks with crossfades."""
    M = 1 << 20; r = np.random.default_rng(seed); f = np.fft.rfftfreq(M, 1 / SR); f[0] = 1; X = [np.fft.irfft((r.normal(size=len(f)) + 1j * r.normal(size=len(f))) * f ** (-color / 2) * (f > 18)) for _ in range(2)]; x = np.stack(X); x /= np.sqrt((x ** 2).mean()); return x[:, np.arange(n) % M].astype(np.float32) * .1
def bed(t0, t1, lo, hi, g, a=2.0, r=2.0, seed=1, color=1.0, gust=(4.0, .4, 1.0), wet=.2, name="fx"):
    n = int((t1 - t0) * SR)
    if n < SR // 4: return
    x = filt(filt(noise(n, seed, color), "highpass", lo, 2), "lowpass", hi, 2); x /= np.sqrt((x ** 2).mean()) / .1; x *= env(n, a, r) * slow(n, gust[0], gust[1], gust[2], seed + 5) * db(g); put(name + "dry", t0, x, 1 - wet * .5); put(name + "wet", t0, x, wet)

def pulse(t, l, f=640.0, g=-26.0, wet=.35, p=0.0):
    n = int(l * SR); q = np.arange(n) / SR; x = (np.sin(2 * math.pi * f * q) + .22 * np.sin(2 * math.pi * f * 1.5 * q)) * (1 + .35 * np.sin(2 * math.pi * 31 * q)); x = x * env(n, .012, .02) * .1; x = pan(x, p) * 1.414; put("fxdry", t, x, db(g) * (1 - wet)); put("fxwet", t, x, db(g) * wet)
def thump(t, g, f=58.0, d=.16, click=.25):
    n = int(.5 * SR); q = np.arange(n) / SR; x = np.sin(2 * math.pi * (f * q + 26 * .03 * (1 - np.exp(-q / .03)))) * np.exp(-q / d * 2.2) * .5; c = rng.normal(0, 1, n) * np.exp(-q / .004) * click; x = (x + filt(c, "bandpass", (700, 3200), 1)) * env(n, .001, .1); put("fxdry", t, x, db(g)); put("fxwet", t, x, db(g) * .35)

# ================================================================== the score
A = [(0, 69, .50), (1.7, 74, .46), (3.1, 72, .42), (5.3, 64, .48)]           # the motif: A, D, C, and down to E
A2 = [(0, 65, .46), (1.6, 69, .42), (3.4, 64, .44), (5.6, 62, .46)]
A3 = [(0, 69, .42), (2.0, 74, .40), (4.2, 76, .36)]                           # the same question, not answered
LOW = lambda m: [(0, m, .55), (.04, m + 12, .38)]
Dm9, Bb7, Gm9, FA, Cs, Asus, EbD = [38, 45, 53, 60, 64], [34, 41, 50, 57, 62], [31, 43, 50, 57, 65], [33, 45, 53, 60, 65], [36, 43, 52, 60, 67], [33, 45, 52, 57, 62], [38, 46, 51, 55, 62]
D5, D5h = [38, 45, 50, 57], [50, 57, 62, 69]

def chain(t0, t1, chords, tim="warm", g=-21.0, ov=6.0, **k):
    """Chords spread evenly over a stretch, overlapping while they change."""
    d = (t1 - t0) / len(chords)
    for i, c in enumerate(chords): pad(t0 + i * d - (ov / 2 if i else 0), t0 + (i + 1) * d + (ov / 2 if i < len(chords) - 1 else 0), c, tim, g, a=ov if i else 4.5, r=ov + 1, seed=i + int(t0), **k)

def compose():
    # -------- cold open
    pad(0.2, b("open5", 1.0), [38, 45], "low", -21, a=9, r=5); pad(b("open2"), b("open4", 5), [57, 62], "glass", -32, a=6, r=6); chain(b("open4", 1), b("open5", -.2), [[50, 57, 60], [50, 55, 58]], "warm", -27); swell(b("open1", -.1), 62, -30)
    phrase(e("open1", .5), [(0, 62, .4), (1.3, 69, .34)]); phrase(e("open3", .2), [(0, 57, .4), (1.1, 64, .34)])
    q = w("open6", "earth"); pad(q - .2, e("open7", 1), Bb7, "warm", -20.5, a=3.5, r=6); pad(q + .3, e("open7"), [62, 65, 69], "choir", -31, a=5, r=6); phrase(q + .45, LOW(34)); phrase(q + 1.4, [(0, 69, .5), (1.7, 74, .46), (3.4, 72, .42)]); phrase(w("open7", "looking", -.4), [(0, 65, .38), (2.4, 64, .38)]); chain(e("open7", -3), e("open8", 1), [Gm9, [38, 45, 52, 57]], "warm", -24)
    z = e("open9"); toll(z + 2.7, 26, -15); pad(z + 2.4, z + 11, D5 + [64], "warm", -19, a=3, r=6); pad(z + 3, z + 11, D5h, "choir", -29, a=4, r=6); phrase(z + 3.4, A[:3] + [(5.0, 64, .46)])
    # -------- arithmetic: patient, almost mechanical
    c = CH["arith"]; pad(b("arith1", -.5), b("arith2", -1), [38, 45, 52], "low", -23, a=3); chain(b("arith2"), b("arith4", -1), [Gm9, Dm9], "warm", -25); phrase(w("arith2", "everybody", .75), [(0, 62, .46), (1.3, 69, .4), (3.2, 68, .36)]); phrase(e("arith3", .3), LOW(38))
    chain(b("arith4"), b("arith7"), [[38, 45, 50, 57], [36, 43, 52, 57], [34, 41, 50, 57]], "warm", -23)
    for i, o in enumerate((0, 3.1, 6.2, 9.3, 12.4)): piano(w("arith4", "slowly") + o, (62, 69, 64, 69, 60)[i], .36)
    phrase(e("arith6", .25), [(0, 57, .42), (.75, 57, .3), (1.5, 57, .24), (2.25, 57, .18)]); chain(b("arith7", 1), e("arith8", -1), [Bb7, FA], "warm", -22); pad(b("arith7", 1), e("arith8", -2), [65, 69, 72], "choir", -32, a=8, r=5); phrase(w("arith8", "litter", .9), [(0, 65, .4), (1.4, 64, .34)])   # then nothing, under "there's nothing"
    # -------- visitors: dust
    toll(CH["visit"]["start"] + .2, 28, -19); chain(b("visit1", -.5), b("visit3"), [Dm9, [36, 43, 52, 57, 62]], "warm", -23); chain(b("visit3"), e("visit4", 1), [[38, 45, 50, 53], [31, 43, 50, 55]], "bow", -27); phrase(e("visit2", .3), [(0, 62, .38), (1.2, 60, .34)]); phrase(e("visit4", .4), LOW(33)); chain(b("visit6", 1), b("visit7"), [[43, 50, 58, 62], [41, 48, 57, 60]], "warm", -26); phrase(e("visit6", .35), [(0, 65, .42), (1.2, 67, .38), (2.6, 62, .4)])
    chain(b("visit7", 2), b("visit9"), [Gm9, [38, 45, 53, 60]], "warm", -23); phrase(e("visit8", .2), [(0, 57, .4), (1.4, 64, .35)]); pad(b("visit9"), e("visit10"), [38, 50, 57, 64], "glass", -27, a=6, r=5); pad(b("visit9"), b("visit11"), [26, 38], "low", -23, a=6, r=3); phrase(e("visit11", .5), A2, wet=.7)
    # -------- a lit window: the warmest chapter
    toll(CH["window"]["start"] + .2, 29, -20); chain(b("window1", -.5), b("window3"), [FA, Bb7], "warm", -23); phrase(e("window2", .4), [(0, 72, .4), (1.4, 69, .36), (2.7, 65, .36)]); chain(b("window3"), b("window7"), [Bb7, FA, Gm9], "warm", -21); pad(w("window3", "lamp", -2), e("window3", 6), [65, 69, 72, 76], "choir", -28, a=4, r=6); phrase(w("window3", "window", .6), [(0, 53, .5), (.05, 65, .42), (1.5, 72, .42), (3.0, 69, .38)])
    chain(b("window7"), b("window9", -1), [[34, 41, 53, 57, 60], Dm9], "warm", -23); phrase(e("window7", .3), [(0, 69, .4), (1.2, 65, .34)]); phrase(e("window8", .3), [(0, 64, .38), (1.6, 62, .34)]); pad(b("window9", 1), e("window9", 3.2), [26, 38, 39], "low", -21, a=5, r=2.5)
    # -------- underfoot: a semitone out of true
    toll(CH["under"]["start"] + .2, 27, -19); chain(b("under1", -.5), b("under3"), [D5, EbD, D5], "warm", -24); phrase(e("under1", .3), [(0, 62, .38), (1.3, 63, .32)]); chain(b("under3"), b("under5"), [[38, 45, 51, 57], [36, 43, 51, 55]], "bow", -28); phrase(e("under3", .2), LOW(38)); chain(b("under5"), b("under6"), [EbD, [38, 45, 51, 58]], "warm", -23); phrase(e("under5", .3), [(0, 70, .36), (1.3, 69, .34)]); chain(b("under6"), e("under6", 1), [[38, 45], [38, 46, 51]], "low", -22); pad(w("under6", "suspect", -1), b("under7"), [62, 63, 69], "glass", -30, a=4, r=4); phrase(e("under6", .5), [(0, 63, .42), (1.9, 62, .38)]); pad(b("under7"), w("under7", "remember"), [38, 45, 53], "warm", -26, a=2, r=1.4)
    # -------- the narrow places
    toll(CH["narrow"]["start"] + .2, 26, -19); pad(b("narrow1"), b("narrow3"), [43, 50, 57], "warm", -26, a=5); chain(b("narrow3"), b("narrow6"), [Gm9, [39, 46, 53, 58, 62], [36, 43, 51, 58]], "warm", -22); phrase(w("narrow3", "accident", .7), [(0, 67, .44), (1.4, 65, .38), (3.2, 62, .4)]); phrase(e("narrow4", .3), [(0, 58, .38), (1.2, 62, .32)]); pad(w("narrow6", "under", -.6), b("narrow7"), [31, 38, 43], "low", -19, a=5, r=4); pad(w("narrow6", "minds", -1), b("narrow7", 1), [62, 67, 74], "choir", -31, a=5, r=4); phrase(e("narrow6", .3), [(0, 74, .34), (1.7, 70, .3)], wet=.85)
    chain(b("narrow7"), b("narrow9"), [[31, 43, 50, 58], [33, 45, 52, 58], [38, 45, 50, 57]], "warm", -22); phrase(w("narrow7", "called", 1.4), LOW(31)); phrase(e("narrow8", .3), [(0, 57, .42), (.04, 45, .4)]); chain(b("narrow9"), e("narrow9", 1.8), [[34, 41, 50, 58], [33, 45, 49, 57], D5], "warm", -23); phrase(e("narrow9", .4), [(0, 64, .4), (1.5, 62, .38)])
    # -------- paper in the desert: nothing under the light
    pad(b("paper1"), w("paper1", "light", -.4), [38, 45], "low", -23, a=4, r=1.6); pad(w("paper1", "let"), b("paper2"), [38, 45, 53], "warm", -26, a=4, r=4); phrase(e("paper2", .3), LOW(34)); chain(b("paper3"), b("paper4"), [Bb7, Dm9], "warm", -23); phrase(e("paper3", .5), [(0, 69, .44), (1.6, 65, .4)]); chain(b("paper4", 2), e("paper4", .6), [D5, [38, 45, 50, 56], [38, 45, 51, 57]], "bow", -26); phrase(e("paper5", .3), LOW(38)) if has("paper5") else None
    chain(b("paper6"), b("paper8", 1), [Bb7, FA, Gm9, Dm9], "warm", -22); pad(b("paper7"), e("paper8", 2), [65, 69, 74], "choir", -30, a=8, r=6); phrase(e("paper6", 1.0), [(0, 60, .36), (1.4, 65, .34)]); phrase(e("paper7", .45), A[:2]); phrase(w("paper8", "out", .5), [(0, 72, .36)]); phrase(e("paper8", .35), [(0, 64, .44), (.05, 40, .4)]); pad(b("paper8"), e("paper8", 3.6), [40, 47, 52], "low", -23, a=3, r=3)
    # -------- grains of sand: open fifths, wide
    toll(CH["sand"]["start"] + .2, 26, -19); chain(b("sand1", -.5), b("sand3"), [[38, 45, 52, 57, 64], [43, 50, 57, 62]], "warm", -22); pad(b("sand1"), b("sand2", 6), [69, 74, 76], "choir", -31, a=5, r=6); phrase(e("sand2", .3), [(0, 62, .4), (1.5, 69, .34)]); pad(b("sand3"), b("sand4"), [38, 45], "low", -23, a=5); chain(b("sand4"), b("sand5", 1), [[38, 45, 52, 57, 64]], "warm", -20); phrase(w("sand4", "dark", .7), [(0, 69, .46), (1.6, 76, .4), (3.4, 74, .36)]); chain(b("sand5", 2), b("sand7"), [Gm9, Asus, [34, 41, 52, 57]], "warm", -24)
    phrase(w("sand6", "send"), [(0, 74, .5)], wet=.9); phrase(e("sand6", .15), [(0, 62, .44), (.9, 50, .3)], wet=.9); chain(b("sand7"), e("sand7", 1.8), [[33, 45, 52, 57, 64]], "warm", -21); phrase(w("sand7", "itself", .3), [(0, 69, .36)]); phrase(e("sand7", .2), [(0, 64, .4), (1.4, 57, .36)])
    # -------- a small amount of water
    toll(CH["tub"]["start"] + .2, 29, -21); pad(b("tub1"), w("tub2", "strong"), [33, 45, 52], "low", -24, a=4, r=3); chain(w("tub2", "astronomer", -1), b("tub4"), [[41, 48, 57, 64], [40, 47, 55, 62]], "warm", -24); phrase(e("tub2", .3), [(0, 72, .42), (1.3, 71, .36), (2.7, 64, .36)]); chain(b("tub4"), b("tub6"), [[33, 45, 52, 60], [41, 48, 57, 60], [38, 45, 53, 57]], "warm", -23); phrase(e("tub4", .3), [(0, 60, .4), (1.5, 64, .34)]); chain(b("tub6"), w("tub7", "empty", -.4), [[33, 45, 52, 60], [38, 45, 53, 60], [41, 48, 52, 57], [40, 47, 55, 59]], "warm", -23.5); phrase(e("tub5", .4), LOW(33)); phrase(e("tub6", .3), [(0, 64, .42), (1.6, 60, .36)])
    # -------- the catalogue: cold, few thirds
    toll(CH["catalogue"]["start"] + .2, 28, -19); pad(b("cat1"), b("cat2", 2), [40, 47, 52], "low", -22, a=4); pad(b("cat3"), b("cat4", 3), [52, 57, 59, 64], "glass", -27, a=4, r=5); phrase(e("cat3", .3), [(0, 64, .38), (1.3, 59, .32)]); chain(b("cat4"), b("cat6"), [[40, 45, 52, 59], [38, 45, 52, 57], [36, 43, 52, 59]], "warm", -23); phrase(e("cat4", .4), LOW(40)); chain(b("cat6"), e("cat6", 2.5), [[33, 45, 52, 59], [40, 47, 54, 57]], "warm", -24); phrase(e("cat6", .4), [(0, 71, .4), (1.5, 69, .36), (3.2, 64, .36)]); chain(b("cat8", 2), e("cat8", 3), [[40, 47, 52], [40, 47, 53, 57]], "warm", -22); pad(w("cat8", "same", -2), e("cat8", 3), [64, 69, 71, 76], "choir", -30, a=5, r=4); phrase(e("cat8", .5), [(0, 76, .36), (1.9, 71, .34)], wet=.85)
    # -------- the control: everything comes back, then is taken away
    toll(CH["control"]["start"] + .2, 26, -17); pad(b("ctrl1"), e("ctrl1", 2), [38, 45], "low", -22, a=5, r=3); phrase(e("ctrl1", .4), [(0, 57, .4), (1.4, 62, .36)]); chain(b("ctrl2"), b("ctrl4"), [Bb7, FA, Cs, Dm9], "warm", -21); pad(w("ctrl2", "Europa"), e("ctrl2", 4), [65, 69, 74, 77], "choir", -29, a=4, r=6); phrase(e("ctrl2", .2), [(0, 69, .44), (1.5, 74, .42)]); phrase(e("ctrl3", .5), LOW(38))
    chain(b("ctrl4"), b("ctrl5", -.4), [Bb7, FA, Gm9, [33, 45, 52, 57, 60]], "warm", -20.5); pad(b("ctrl4", 3), b("ctrl5"), [62, 65, 69, 72], "choir", -28.5, a=8, r=4); phrase(w("ctrl4", "small"), [(0, 72, .38), (2.0, 69, .34), (4.2, 65, .34)]); phrase(e("ctrl4", .3), [(0, 64, .4)])          # silence falls before "We had never met anyone"
    phrase(e("ctrl5", .7), [(0, 62, .46), (.05, 38, .46), (1.9, 69, .38)], wet=.8); pad(e("ctrl5", .6), e("ctrl6", -.2), [38, 45, 50], "low", -23, a=4, r=2.2)
    pad(b("ctrl7", 1), e("ctrl8", 1.2), [38, 45, 52, 57], "warm", -23, a=6, r=5); pad(b("ctrl8", -2), e("ctrl8", 7), [62, 69, 76], "choir", -30, a=5, r=7); phrase(e("ctrl8", .9), A[:3] + [(5.6, 64, .4), (5.65, 40, .34)], wet=.8)
    z = TL["story_end"]; chain(z - .5, TL["total"] - .4, [Bb7, D5 + [64]], "warm", -22); phrase(z + 1.5, [(0, 65, .42), (1.7, 69, .4), (3.4, 64, .4), (6.0, 62, .42), (9.0, 57, .34), (9.05, 38, .34)])

# ================================================================== sound design
def design():
    g0 = -47; bed(0, TL["total"], 60, 5200, g0, 3, 3, seed=90, color=1.2, gust=(9, .8, 1.0), wet=0)                        # room tone, so silence is never digital
    t = w("open5", "radio"); bed(b("open5", -.6), b("open6", .3), 900, 5200, -39, .8, .5, seed=2, color=.4, gust=(1.2, .7, 1))
    for s, l in RADIO:
        if t + s < b("open6"): pulse(t + s, l, 640, -21)
    bed(b("arith2", -.6), w("arith2", "Enrico", .4), 160, 900, -33, 2, 1.8, seed=3, gust=(2.2, .25, 1.0)); bed(b("window3", -.4), e("window3", 2), 300, 1800, -43, 3, 2, seed=4, gust=(3, .5, 1)); bed(b("visit7", -.6), b("visit9", -.4), 150, 800, -37, 2, 2, seed=5, gust=(2.8, .2, 1.0))
    # ants: a dry, tiny crackle
    for t0, t1, dens, g in ((b("under2", 6), b("under3"), 5, -47), (b("under3"), b("under4"), 11, -43), (b("under6"), e("under6", 1), 7, -45)):
        for _ in range(int((t1 - t0) * dens)):
            s = rng.uniform(t0, t1); n = int(.012 * SR); x = filt(rng.normal(0, 1, n), "bandpass", (2200, 7800), 1) * np.exp(-np.arange(n) / SR / rng.uniform(.0008, .003)); put("fxdry", s, pan(x, rng.uniform(-.8, .8)), db(g + rng.uniform(-8, 4)) * 1.6)
    for k in range(9):          # the motorway, heard from below
        s = w("under4", "motorways", -.4) + k * 1.15 + rng.uniform(-.2, .2); n = int(3.2 * SR); q = np.linspace(-1, 1, n); x = filt(noise(n, 40 + k, 1.3)[0], "lowpass", 520, 2) * np.exp(-(q / .33) ** 2); d = 1 if k % 2 else -1; a = (d * q * .8 + 1) * math.pi / 4
        if s < b("under5"): put("fxdry", s - 1.6, np.stack([x * np.cos(a), x * np.sin(a)]), db(-30) * 3)
    bed(b("under5", -.5), w("under5", "something", .4), 90, 2600, -44, .6, 1.5, seed=7, gust=(.25, .6, 1)); bed(b("under7", -.4), w("under7", "remember"), 90, 2600, -43, .5, .05, seed=8, gust=(.25, .6, 1))          # old film
    # under the ice
    t0, t1 = w("narrow6", "under", -.6), b("narrow7", .4); bed(t0, t1, 30, 240, -27, 3, 2.5, seed=9, color=1.6, gust=(3, .5, 1), wet=.5)
    for o, f, l in ((2.0, 210, 2.8), (6.2, 160, 3.6), (9.4, 250, 2.2)):
        n = int(l * SR); q = np.arange(n) / SR; x = np.sin(2 * math.pi * np.cumsum(f * (1 - .32 * (q / l) ** .6) + 5 * np.sin(q * 9)) / SR) * env(n, .5, l * .6) * .1
        if t0 + o + l < t1 + 1: put("fxwet", t0 + o, pan(x, rng.uniform(-.6, .6)), db(-24) * 2)
    # Trinity: wind; then light, in silence; and only later the sound
    q = w("paper1", "light", -.12); bed(b("paper1", -.6), q, 170, 1000, -32, 2, .02, seed=10, gust=(2.0, .25, 1.0)); z = w("paper1", "blast", -.1); n = int(9 * SR); s = np.arange(n) / SR; x = noise(n, 12, 2.0); x = filt(x, "lowpass", 130, 2); x = x / np.abs(x).max() * (1 - np.exp(-s / .05)) * np.exp(-s / 2.3) * (1 + .35 * np.sin(s * 5.1) * np.exp(-s / 2)); put("fxdry", z, x, db(-13.5)); put("fxwet", z, x, db(-19)); thump(z, -17, 34, .5, .0)
    for k in range(16): s = w("paper1", "let", .4) + rng.uniform(0, 2.8); n = int(rng.uniform(.03, .09) * SR); x = filt(rng.normal(0, 1, n), "bandpass", (1500, 6500), 1) * env(n, .008, .02); put("fxdry", s, pan(x, rng.uniform(-.5, .7)), db(-46) * 1.5)
    # a match
    q = w("paper6", "match", .15); n = int(1.5 * SR); s = np.arange(n) / SR; x = filt(rng.normal(0, 1, n), "bandpass", (1100, 7000), 1) * (np.exp(-((s - .09) / .06) ** 2) * .8 + np.clip(s / .15, 0, 1) * np.exp(-s / .38) * .55) * (1 + .5 * rng.normal(0, 1, n) * (rng.random(n) < .02)); put("fxdry", q - .1, x, db(-36) * 2); put("fxwet", q - .1, x, db(-44) * 2); bed(q + .3, b("paper7"), 300, 2400, -46, .5, 1.2, seed=13, gust=(.12, .3, 1))
    # the same receiver as in the opening, with nothing in it
    bed(b("sand8", -.6), CH["tub"]["start"] - .4, 900, 5200, -39, 1.4, 1.2, seed=2, color=.4, gust=(1.2, .7, 1)); bed(b("tub1", -.4), w("tub2", "strong", 5), 500, 3400, -42, 1, 2, seed=14, color=.6, gust=(1.4, .7, 1))
    q = w("tub2", "strong", -.2); n = int(6.0 * SR); s = np.arange(n) / SR; x = np.sin(2 * math.pi * 1420 * s) * np.exp(-((s - 2.6) / 1.05) ** 2) * .1; put("fxdry", q, x, db(-27)); put("fxwet", q, x, db(-31))
    q = w("tub5", "go", .3); pulse(q, .5, 480, -25, .5, .35)
    q = w("tub7", "empty", .5); bed(b("tub7", -.6), q, 250, 1700, -40, 2, .02, seed=15, gust=(3, .6, 1)); n = int(.03 * SR); x = filt(rng.normal(0, 1, n), "bandpass", (900, 4200), 1) * np.exp(-np.arange(n) / SR / .003); put("fxdry", q, pan(x, .25), db(-24)); put("fxdry", q + .035, pan(x, .25), db(-31))          # a light switch
    # the pulsar
    t0 = b("cat2", -.6) + PEN_LEAD; k = np.arange(0, 60); am = pulse_amp(k)
    for i, a in zip(k, am):
        s = t0 + i * PULSAR; fade = 1 - np.clip((s - b("cat3", -.2)) / 5.0, 0, 1)
        if fade > 0: thump(s, -20 + 6 * math.log2(max(a, .2)) * .8 + 20 * math.log10(max(fade, .02)), 62, .13, .20)
    # Galileo's carrier, until it stops
    t0, t1 = b("ctrl3", .4), w("ctrl3", "destroyed", .12); n = int((t1 - t0) * SR); s = np.arange(n) / SR; x = np.sin(2 * math.pi * (930 * s + 1.6 * np.sin(s * .7))) * env(n, 4, .012) * slow(n, .8, .75, 1, 3) * .1; put("fxdry", t0, x, db(-32)); put("fxwet", t0, x, db(-38))
    # something passing
    for t0, t1, d in ((w("window9", "sent", -.2), e("window9", 3.0), 1), (e("ctrl6", .3), b("ctrl7", -.6), -1)):
        n = int((t1 - t0) * SR); q = np.linspace(-1, 1, n); s = np.arange(n) / SR; x = (np.sin(2 * math.pi * 41 * s) + .6 * np.sin(2 * math.pi * 54.6 * s + 1) + .4 * np.sin(2 * math.pi * 82.5 * s)) * .1 + filt(noise(n, 17, 1.5)[0], "lowpass", 260, 2) * .5; x = x * np.exp(-(q / .52) ** 2) * env(n, 1, 1); a = (d * q * .85 + 1) * math.pi / 4; put("fxdry", t0, np.stack([x * np.cos(a), x * np.sin(a)]), db(-13.5)); put("fxwet", t0, x, db(-24))
    # and the signal, still going out; further and further away
    t0 = w("ctrl7", "signal", -.2); t1 = e("ctrl8", 6.2); s0 = 0
    while t0 + s0 < t1:
        for s, l in RADIO:
            tt = t0 + s0 + s; k = np.clip((tt - t0) / (t1 - t0), 0, 1)
            if tt < t1: pulse(tt, l, 640, -23 - 17 * k ** 1.3, .35 + .55 * k)
        s0 += 10.4

# ================================================================== space
def reverb_ir(T=7.5, seed=5):
    n = int(T * 1.15 * SR); r = np.random.default_rng(seed); t = np.arange(n) / SR; out = np.zeros((2, n), np.float32); bands = ((40, 250, 1.0, .85), (250, 900, .92, 1.0), (900, 2600, .62, .70), (2600, 7000, .34, .35))
    for c in range(2):
        for lo, hi, k, g in bands: out[c] += filt(r.normal(0, 1, n), "bandpass", (lo, hi), 1) * np.exp(-6.91 * t / (T * k)).astype(np.float32) * g
    out *= (1 - np.exp(-t / .045)).astype(np.float32); pre = int(.028 * SR); out = np.concatenate([np.zeros((2, pre), np.float32), out], 1); return out / np.sqrt((out ** 2).sum(1, keepdims=True))
def space(x, T, seed): ir = reverb_ir(T, seed); return np.stack([signal.oaconvolve(x[c], ir[c])[:N] for c in range(2)]).astype(np.float32)

if __name__ == "__main__":
    import time; t = time.time(); compose(); print("score", round(time.time() - t, 1), flush=True); design(); print("design", round(time.time() - t, 1), flush=True)
    m = bus["dry"] + space(bus["wet"], 7.5, 5) * .85; bus["dry"] = bus["wet"] = None; m = np.stack([filt(c, "highpass", 28, 2) for c in m]); sf.write(f"{WORK}/music.wav", m.T, SR, subtype="FLOAT"); del m
    x = bus["fxdry"] + space(bus["fxwet"], 4.5, 8) * .8; sf.write(f"{WORK}/sfx.wav", x.T, SR, subtype="FLOAT"); print("done", round(time.time() - t, 1))
