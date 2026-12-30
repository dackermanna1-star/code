"""Final mix: dialogue with character processing and rooms, foley, ambience, ducked score."""
import numpy as np, soundfile as sf, os, subprocess, functools, glob, hashlib
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly
R = '/tmp/claude-0/s/580219458783/scratchpad'; SR = 48000
os.makedirs(f'{R}/cache/aud', exist_ok=True)
CHAR = {'doctor': dict(semi=-2.2, hp=60), 'gary': dict(semi=1.2, hp=110, close=1), 'wendell': dict(semi=-1.0, hp=120), 'craig': dict(semi=-.6, hp=60, hall=1), 'denise': dict(semi=-.4, hp=90), 'barb': dict(hp=140), 'harold': dict(hp=110), 'coffin': dict(semi=-2.0, hp=110), 'karen': dict(hp=140), 'timmy': dict(semi=1.5, hp=150)}
ROOM = {'hospital': (.35, .10), 'office': (.3, .10), 'basement': (1.5, .22), 'car': (.12, .10), 'out': (.25, .03), 'kitchen': (.45, .12), 'chapel': (1.1, .16), 'morgue': (2.2, .26), 'tv': (.2, .05), 'void': (3.0, .35), 'dry': (.1, 0)}
def ff(src, dst, af=None, ch=2):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src] + (['-af', af] if af else []) + ['-ar', str(SR), '-ac', str(ch), '-c:a', 'pcm_f32le', dst], check=True)
@functools.lru_cache(maxsize=400)
def load(src, af=None, ch=2):
    k = hashlib.md5(f'{src}{os.path.getmtime(src)}{af}{ch}'.encode()).hexdigest(); d = f'{R}/cache/aud/{k}.wav'
    if not os.path.exists(d): ff(src, d, af, ch)
    x, _ = sf.read(d, dtype='float32', always_2d=True); return x
def filt(x, kind, f, o=2): return sosfilt(butter(o, f, kind, fs=SR, output='sos'), x, axis=0).astype(np.float32)
@functools.lru_cache(maxsize=16)
def ir(rt, seed=1):
    n = int(SR * rt * 1.2); t = np.arange(n) / SR; g = np.random.RandomState(seed).randn(n, 2) * np.exp(-6.9 * t / rt)[:, None]; g[:int(.004 * SR)] *= .1
    g = filt(filt(g.astype(np.float32), 'low', 5200), 'high', 180); return g / np.sqrt((g ** 2).sum(0)).max()
def verb(x, rt, wet): return x if wet <= 0 else np.vstack([x, np.zeros((int(SR * rt), 2), np.float32)]) + np.stack([fftconvolve(x[:, c], ir(rt)[:, c])[:len(x) + int(SR * rt)] if len(x) else x[:, c] for c in (0, 1)], 1).astype(np.float32) * wet
def voice(i, char, fx, room):
    c = CHAR.get(char, {}); af = f'highpass=f={c.get("hp", 90)}'
    s = c.get('semi', 0) + {'demon': -5, 'low': -2.5, 'tiny': 4}.get(fx, 0)
    if s: af = f'rubberband=pitch={2 ** (s / 12):.5f}:formant=shifted:pitchq=quality,' + af
    af += ',equalizer=f=3200:t=q:w=1.1:g=2.5,acompressor=threshold=-20dB:ratio=3:attack=6:release=90:makeup=2'
    x = load(f'{R}/voices/final/{i}.wav', af).copy()
    if fx == 'demon':
        lo = load(f'{R}/voices/final/{i}.wav', f'rubberband=pitch={2 ** (-12 / 12):.5f}:formant=shifted,highpass=f=50'); n = min(len(x), len(lo)); x[:n] = np.tanh((x[:n] + lo[:n] * .9) * 1.6) * .75
    if fx == 'muffle': x = filt(x, 'low', 520, 3) * 2.0
    if fx == 'belly': x = filt(filt(x, 'low', 700, 2), 'high', 120) * 1.8
    if fx == 'tv': x = np.tanh(filt(filt(x, 'high', 260), 'low', 4600) * 2.2) * .62
    if fx == 'dist': x = filt(x, 'high', 400) * .5
    if fx == 'whispers': y = np.zeros((len(x) + SR // 2, 2), np.float32); rng = np.random.RandomState(4); [y.__setitem__(slice(o, o + len(x)), y[o:o + len(x)] + x * np.float32([p, 1 - p]) * .5) for o, p in zip(rng.randint(0, SR // 3, 9), rng.rand(9))]; x = y * 1.3
    k = np.abs(x).max(1) > .02; r = np.sqrt((x[k] ** 2).mean()) if k.any() else .1; x = x * float(np.clip((.115 / r) ** .6, .6, 2.2)); pk = np.abs(x).max(); x = np.tanh(x * 1.15) / 1.15 if pk > .7 else x   # ride the fader: whispers up, screams down a little
    rt, w = ROOM.get(room, (.2, .04)); w = w * (1.6 if c.get('hall') else .5 if c.get('close') else 1)
    return verb(x, rt, w)
def sfxfile(n):
    for e in ('wav', 'mp3'):
        for d in ('sfx/raw', 'sfx/made', 'voices/final'):
            p = f'{R}/{d}/{n}.{e}'
            if os.path.exists(p): return p
    raise FileNotFoundError(n)
def lead_trim(x):
    e = np.abs(x).max(1); m = e.max(); k = np.argmax(e > .06 * m); return x[max(0, k - 120):]
def mix(shots, out, stems=False):
    starts = []; t = 0
    for s in shots: starts.append(t); t += s.frames / 24.
    N = int((t + 1) * SR); V, S, M, A = [np.zeros((N, 2), np.float32) for _ in range(4)]
    def add(B, x, at, g=1., pan=0.):
        a = int(at * SR);
        if a < 0: x = x[-a:]; a = 0
        n = min(len(x), N - a)
        if n > 0: B[a:a + n] += x[:n] * g * np.float32([min(1, 1 - pan), min(1, 1 + pan)])
    from lines import IDX
    mus = []
    for s, st in zip(shots, starts):
        for (k, dt, n, vol, o) in s.audio:
            if k == 'v': add(V, voice(n, IDX[n][0], o, s.room), st + dt, vol)
            elif k == 's':
                af = None if o['rate'] == 1 else f'asetrate={int(SR * o["rate"])},aresample={SR}'
                p = sfxfile(n); src = p
                if af: x = load(p, f'aresample={SR},' + af)
                else: x = load(p)
                x = lead_trim(x) if not o['start'] else x[int(o['start'] * SR):]
                x = x / max(.05, np.abs(x[:SR * 6]).max()) * .8
                if o['cut']: x = x[:int(o['cut'] * SR)].copy(); f = int(min(o['fade'] or .06, o['cut']) * SR); x[-f:] *= np.linspace(1, 0, f)[:, None]
                rt, w = ROOM.get(s.room, (.2, .04)); add(S, verb(x, rt, w * .8), st + dt, vol, o['pan'])
            elif k == 'm': mus.append(('m', st + dt, n, vol, o))
            elif k == 'x': mus.append(('x', st + dt, None, 0, o))
            elif k == 'a':
                x = load(sfxfile(n)); L = int(s.frames / 24 * SR); x = x / max(.02, np.sqrt((x ** 2).mean())) * .05; h = len(x); f = min(int(.3 * SR), h // 4)
                y = np.zeros((L + h, 2), np.float32); p = 0; w = np.ones((h, 1), np.float32); w[:f, 0] = np.sqrt(np.linspace(0, 1, f)); w[-f:, 0] = np.sqrt(np.linspace(1, 0, f))
                while p < L: y[p:p + h] += x * w; p += h - f
                y = y[:L]; e = min(int(.04 * SR), L // 2); y[:e] *= np.linspace(0, 1, e)[:, None]; y[-e:] *= np.linspace(1, 0, e)[:, None]; add(A, y, st, vol)
    mus.sort(key=lambda q: q[1])
    for j, (k, at, n, vol, o) in enumerate(mus):
        if k != 'm' or not os.path.exists(f'{R}/music/{n}.wav'): continue
        nx = next((q for q in mus[j + 1:] if q[1] > at + 1e-4 or q[0] == 'x'), None); x = load(f'{R}/music/{n}.wav')[int(o['start'] * SR):]; x = x / max(.02, np.sqrt((x ** 2).mean())) * .16
        end = (nx[1] + (nx[4].get('fade', .25) if nx[0] == 'x' else .25)) if nx else t; L = int((end - at) * SR)
        if L > len(x): r = int(np.ceil(L / len(x))); x = np.tile(x, (r, 1))
        x = x[:L].copy(); fo = int((nx[4].get('fade', .25) if nx and nx[0] == 'x' else .25) * SR); fo = min(fo, L); fi = min(int(o['fin'] * SR), L); x[-fo:] *= np.linspace(1, 0, fo)[:, None]
        if fi: x[:fi] *= np.linspace(0, 1, fi)[:, None]
        add(M, x, at, vol)
    e = np.abs(V).max(1); h = 480; ee = e[:len(e) // h * h].reshape(-1, h).max(1); g = np.zeros_like(ee); v = 0.
    for q in range(len(ee)): tg = min(1, ee[q] / .12); v += (tg - v) * (.5 if tg > v else .035); g[q] = v
    d = np.interp(np.arange(N), np.arange(len(g)) * h, 1 - g).astype(np.float32)[:, None]
    X = V * 1.22 + S * .74 * (.62 + .38 * d) + M * (.26 + .74 * d) + A * (.35 + .55 * d); X = np.tanh(X * 1.05) / 1.05
    sf.write(out, X[:int(t * SR)], SR)
    if stems: sf.write(out.replace('.wav', '_v.wav'), V, SR)
    return starts, t
