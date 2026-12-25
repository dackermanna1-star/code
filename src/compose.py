"""The orchestra: buses, chords, piano, ambience and the renderer. Every film's score.py is composed with these. Writes music.wav and sfx.wav (48 kHz stereo)."""
import os, sys, synth; from synth import *; from film import BUILD; from timeline import T
OUTD = BUILD; s, e, w = T.s, T.e, T.w; DUR = T.dur; N = int((DUR + 1) * SR)
class Bus:
    def __init__(b): b.d = np.zeros((N, 2), np.float32); b.r = np.zeros((N, 2), np.float32)
    def add(b, t, y, g=1.0, send=.3, dry=1.0):
        i = int(t * SR); j = 0
        if i < 0: j = -i; i = 0
        n = min(len(y) - j, N - i)
        if n <= 0: return
        z = (y[j:j + n] * g).astype(np.float32); b.d[i:i + n] += z * dry
        if send: b.r[i:i + n] += z * send
M, X = Bus(), Bus(); db = lambda q: 10 ** (q / 20)
CH = dict(Dm=[38, 45, 53, 57, 64], Bb=[34, 46, 53, 57, 62], F=[41, 48, 53, 60, 67], C=[36, 48, 55, 62, 64], Gm=[43, 50, 58, 62, 69], Am=[45, 52, 60, 64, 67], A=[33, 45, 52, 59, 62], Eb=[39, 46, 55, 58, 65], Dlow=[26, 38, 45, 50, 57], D=[38, 45, 54, 57, 64], G=[43, 50, 59, 62, 69], Bm=[35, 47, 54, 59, 66], Asus=[45, 52, 57, 62, 64], Em=[40, 47, 55, 59, 66], Dsus=[38, 45, 50, 57, 62], Bbl=[34, 41, 50, 57], cold=[38, 45, 51, 57], tense=[37, 44, 50, 57])

def prog(t0, t1, chords, g=-10, bright=800, atk=2.5, rel=4.0, send=.5, kind=pad, sweep=0, lap=1.5, up=0, airy=0.0, low=True):
    """Chords spread evenly over a stretch of time, overlapping."""
    n = len(chords); L = (t1 - t0) / n
    for i, c in enumerate(chords):
        nt = [q + up for q in (CH[c] if isinstance(c, str) else c)]; nt = nt if low else [q for q in nt if q > 47]; d = L + lap + rel
        kw = dict(sweep=sweep) if kind is pad else {}
        M.add(t0 + i * L - (0 if i == 0 else lap * .5), kind(nt, d, bright, atk if i == 0 else min(atk, lap + .6), rel, **kw), db(g), send)
        if airy: M.add(t0 + i * L, air([nt[-1] + 12, nt[-2] + 12], d, atk, rel), db(g) * airy, .7)
def pno(t, notes, beat=.62, vel=.42, g=-7, send=.45, bellg=.0, felt=1.0, seed=1):
    """notes: (beat position, midi or list, velocity scale)"""
    r = np.random.default_rng(seed)
    for q in notes:
        b, m, v = q if len(q) == 3 else (*q, 1.0); tt = t + b * beat + r.normal(0, .009)
        for j, k in enumerate(m if isinstance(m, (list, tuple)) else [m]):
            M.add(tt + j * .012, piano(k, float(np.clip(vel * v * r.uniform(.92, 1.08), .05, 1)), 9, felt), db(g), send)
            if bellg and k > 60: M.add(tt, bell(k, 4.5, r.uniform(.3, .7)), db(g) * bellg * v, .6)
# the ember theme: a small rising figure that keeps getting handed on
TH1 = [(0, 69), (1, 74, 1.05), (2, 72, .9), (3, 69, .85), (4, 65, .95), (5, 67, .9), (6, 69, 1), (9, 64, .75)]
TH2 = [(0, 69), (1, 74, 1.05), (2, 76, 1.0), (3, 77, 1.1), (4, 76, .95), (5, 72, .9), (6, 74, 1)]
LH = lambda a, b, c, d: [(0, a, .8), (0, a + 12, .6), (4, b, .8), (4, b + 12, .55), (8, c, .75), (8, c + 12, .55), (12, d, .75), (12, d + 12, .5)]
def theme(t, beat=.66, vel=.40, g=-7, bellg=.35, lh=True, two=False, tr=0, seed=1):
    a = [(b, m + tr, *v) for b, m, *v in TH1]; pno(t, a, beat, vel, g, .5, bellg, seed=seed)
    if two: pno(t + 12 * beat, [(b, m + tr, *v) for b, m, *v in TH2], beat, vel, g, .5, bellg, seed=seed + 1)
    if lh: pno(t, [(0, 50 + tr, .8), (2, 57 + tr, .55), (4, 46 + tr, .8), (6, 53 + tr, .55), (8, 48 + tr, .75), (10, 55 + tr, .5)], beat, vel, g - 1, .5, seed=seed + 2)
def ostinato(t0, t1, pat, step=.24, g=-17, bright=3.0, fade=(2, 2), send=.35, dec=.30, swell=None):
    t = t0; i = 0; r = np.random.default_rng(5)
    while t < t1:
        m = pat[i % len(pat)]; a = min(1, (t - t0) / max(.01, fade[0]), (t1 - t) / max(.01, fade[1])); u = (t - t0) / (t1 - t0); a *= swell(u) if swell else 1
        if m is not None and a > .01: M.add(t + r.normal(0, .004), pluck(m, 1.2, bright * (.7 + .5 * u), .5 + .34 * math.sin(i * 1.7), dec), db(g) * a * r.uniform(.85, 1.05), send)
        t += step; i += 1
def low(t0, t1, m, g=-13, atk=2, rel=3): M.add(t0, sub(m, t1 - t0, atk, rel), db(g), .12)
def hit(t, g=-5, m=None):
    M.add(t, boom(), db(g), .5)
    if m: M.add(t, sub(m, 6, .02, 4), db(g - 6), .2)
def amb(kind, t0, t1, g=-12, fi=1.5, fo=1.5, send=.10, **k): y = kind(max(.8, t1 - t0), **k); M_ = env(len(y), min(fi, (t1 - t0) / 2), min(fo, (t1 - t0) / 2))[:, None]; X.add(t0, y * M_, db(g), send)
def fx(t, y, g=-10, send=.35): X.add(t, y, db(g), send)
def ticks(ts, g=-20, f=3200, send=.3): [fx(t, tick(f * (1 + .06 * (i % 3)), 1, .010, .35 + .3 * ((i * .618) % 1)), g, send) for i, t in enumerate(ts)]

PARTS = []
lerp_ = lambda a, b, t: a + (b - a) * t
smooth_ = lambda q: q * q * (3 - 2 * q)

def _job(k):
    """Render one part on its own bus and return only the stretch it touches."""
    import time; t0 = time.time(); synth._sd[0] = 100 + 5000 * k
    for b in (M, X): b.d[:] = 0; b.r[:] = 0
    PARTS[k](); out = []
    for b in (M, X):
        for y in (b.d, b.r): nz = np.flatnonzero(np.abs(y).max(1) > 0); i, j = (int(nz[0]), int(nz[-1]) + 1) if len(nz) else (0, 0); out.append((i, y[i:j].copy()))
    return k, time.time() - t0, out
def run(parts):
    global PARTS; PARTS = parts
    import time, multiprocessing as mp; t0 = time.time(); acc = [np.zeros((N, 2), np.float32) for _ in range(4)]; order = sorted(range(len(PARTS)), key=lambda k: -k)
    with mp.get_context("fork").Pool(int(os.environ.get("J", "4"))) as pool:
        for k, dt, out in pool.imap_unordered(_job, order):
            for a, (i, y) in zip(acc, out): a[i:i + len(y)] += y
            print(f"part {k:2d} {dt:5.1f}s", flush=True)
    M.d, M.r, X.d, X.r = acc; irs = reverb_ir(5.2, 3)
    for nm, b, g in (("music", M, .85), ("sfx", X, .60)):
        y = b.d + convolve(b.r, irs) * g; y = signal.sosfilt(signal.butter(2, 28 / 24000, "high", output="sos"), y, axis=0).astype(np.float32); print(nm, "peak", round(float(abs(y).max()), 3), "rms", round(float(np.sqrt((y ** 2).mean())), 4), "nan", bool(np.isnan(y).any()), flush=True); sf.write(f"{OUTD}/{nm}.wav", y, SR, subtype="FLOAT")
    print("done", round(time.time() - t0), "s")
