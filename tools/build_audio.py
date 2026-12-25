"""Builds the sound set from CC0 recordings. usage: build_audio.py <npm_dir> <out>"""
import sys, subprocess, os, json, numpy as np, concurrent.futures as cf
N, O = sys.argv[1:3]; SR = 44100
A = N + '/com.mavrodiev.asset-library/package/Sounds/'; B = N + '/game-sound-effects/package/public/sounds/'
def rd(f, a=0, d=None):
    c = ['ffmpeg', '-v', 'error', '-ss', str(a)] + (['-t', str(d)] if d else []) + ['-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(c, capture_output=True, check=True).stdout, '<f4').astype(np.float64)
def wr(n, x, br=80, sr=SR):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-ar', str(sr), '-b:a', f'{br}k', f'{O}/{n}.mp3'], input=x.astype('<f4').tobytes(), check=True)
def flt(x, lo=None, hi=None, sl=1.0):
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-9; g = np.ones_like(f)
    if lo: g *= 1 / np.sqrt(1 + (lo / f) ** (4 * sl))
    if hi: g *= 1 / np.sqrt(1 + (f / hi) ** (4 * sl))
    return np.fft.irfft(F * g, len(x))
def rms(x, t): return x * (t / (np.sqrt((x ** 2).mean()) + 1e-9))
def pk(x, t=.9): return x * t / (np.abs(x).max() + 1e-9)
def rate(x, r): n = int(len(x) / r); return np.interp(np.arange(n) * r, np.arange(len(x)), x)
def loop(x, L=22, xf=2.5):   # equal-power crossfaded loop, then .3 s of wrap-around so loopStart/End never hits codec padding
    n, k = int(L * SR), int(xf * SR)
    if len(x) < n + k: n = len(x) - k
    if n < k: k = max(256, len(x) // 5); n = len(x) - k
    y = x[:n].copy(); t = np.linspace(0, np.pi / 2, k); y[:k] = x[:k] * np.sin(t) + x[n:n + k] * np.cos(t); return np.concatenate([y, y[:int(.3 * SR)]]), n / SR
def trim(x, th=.01, tail=.03):
    e = np.abs(x) > th * np.abs(x).max(); i = np.argmax(e); j = len(x) - np.argmax(e[::-1]); y = x[max(0, i - 60):j + int(tail * SR)].copy(); k = min(len(y), int(.02 * SR)); y[-k:] *= np.linspace(1, 0, k); return y
def stretch(x, f, win=.35, seed=1):   # phase-randomised extreme time stretch: turns a real recording into a pad
    r = np.random.default_rng(seed); w = int(win * SR) // 2 * 2; h = w // 2; W = (1 - np.linspace(-1, 1, w) ** 2) ** 1.25; o = np.zeros(int(len(x) * f) + w); p = 0.; i = 0
    while i + w < len(o) and p + w < len(x):
        s = x[int(p):int(p) + w] * W; F = np.fft.rfft(s); o[i:i + w] += np.fft.irfft(np.abs(F) * np.exp(1j * r.uniform(0, 2 * np.pi, len(F)))) * W; i += h; p += h / f
    return o[:i]
S = A + 'Soundscape/'; E = A + 'Effects/'; meta = {}
def L(n, f, a=0, d=26, t=.09, lo=None, hi=None, r=1, len_=20, br=72): 
    x = rd(f, a, d); x = rate(x, r) if r != 1 else x; x = flt(x, lo, hi); y, l = loop(x, len_); wr(n, rms(y, t), br); return n, round(l, 4)
jobs = [
 lambda: L('wind', S + 'Bed/Bed-Wind.ogg', lo=60), lambda: L('gust', E + 'Weather/Wind-Gust-Corridor.ogg', lo=70), lambda: L('howl', E + 'Weather/Wind-Gust-Corridor.ogg', r=.55, lo=90, hi=900, t=.08),
 lambda: L('rain', S + 'Mid/Mid-Rain-Steady-Close.ogg', a=4, lo=120, t=.08), lambda: L('rainin', S + 'Mid/Mid-Rain-Indoor-Cabin-Roof.ogg', a=4, lo=80, hi=3500, t=.08), lambda: L('stream', S + 'Bed/Bed-Stream.ogg', a=2, lo=90, t=.08), lambda: L('torrent', S + 'Bed/Bed-Stream.ogg', a=8, r=.5, lo=45, t=.11),
 lambda: L('drips', S + 'Details/Detail-Drip.ogg', a=0, lo=200, t=.03), lambda: L('neon', S + 'Details/Detail-Neon-Hum.ogg', a=1, len_=8, d=12, t=.05), lambda: L('tube', S + 'Details/Detail-Tube-Buzz.ogg', a=1, len_=8, d=12, t=.05), lambda: L('buzz', S + 'Bed/Bed-Room-Tone-Electrical-Buzz.ogg', a=2, len_=12, d=16, t=.05),
 lambda: L('vent', S + 'Mid/Mid-Ventilation-Hum.ogg', a=2, t=.09), lambda: L('machine', S + 'Mid/Mid-Ventilation-Hum.ogg', a=6, r=.5, hi=700, t=.13), lambda: L('train', S + 'Mid/Mid-Train-Rumble-Loop.ogg', t=.13, lo=30), lambda: L('rumble', S + 'Mid/Mid-Train-Rumble-Loop.ogg', r=.5, hi=240, t=.13, lo=24), lambda: L('room', S + 'Bed/Bed-Room-Tone.ogg', a=2, t=.035), lambda: L('storm', S + 'Bed/Bed-Storm-Rain-Thunder.ogg', a=5, d=34, len_=28, lo=30, hi=1500, t=.09),
 lambda: L('under', S + 'Bed/Bed-Stream.ogg', a=3, r=.36, hi=420, lo=35, t=.12), lambda: L('gen', B + 'freesound/generator-1.mp3', t=.10, len_=6, lo=40), lambda: L('flicker', S + 'Details/Detail-Tube-Flicker.ogg', len_=9, d=12, t=.04), lambda: L('murmur', B + 'opengameart/crowd-1.mp3', r=.8, hi=520, lo=110, t=.05, len_=8),
]
def pad(n, f, st, a=0, d=4, r=1, lo=None, hi=None, t=.07, seed=1):
    x = rate(rd(f, a, d), r); y = flt(stretch(x, st, seed=seed), lo, hi); z, l = loop(y, 26, 4); wr(n, rms(z, t), 72); return n, round(l, 4)
jobs += [lambda: pad('pad_low', E + 'Moments/Bell-Tibetan-Bowl.ogg', 14, r=.42, lo=38, hi=420, t=.08), lambda: pad('pad_metal', E + 'Doors/Door-Creak-Short.ogg', 60, d=2, r=.30, lo=50, hi=900, t=.06, seed=4), lambda: pad('pad_air', E + 'Train/Train-Horn-Locomotive.ogg', 10, d=5, r=.33, lo=45, hi=800, t=.06, seed=6), lambda: pad('pad_end', E + 'Moments/Bell-Tibetan-Bowl.ogg', 16, r=.63, lo=70, hi=1500, t=.07, seed=9)]
def one(n, f, a=0, d=None, r=1, lo=None, hi=None, p=.85, br=80, tr=1, mx=None):
    x = rd(f, a, d); x = trim(x) if tr else x
    if mx: x = x[:int(mx * SR)].copy(); k = min(int(min(.25, mx / 3) * SR), len(x) // 2); x[-k:] *= np.linspace(1, 0, k) ** 1.5
    x = rate(x, r) if r != 1 else x; wr(n, pk(flt(x, lo, hi) if lo or hi else x, p), br)
I = B + 'impact-sounds/'; R = B + 'rpg-audio/'; OG = B + 'opengameart/'; FS = B + 'freesound/'
for i in range(5):
    jobs += [lambda i=i: one(f'st_conc{i}', I + f'footstep_concrete_00{i}.mp3', hi=5200), lambda i=i: one(f'st_wood{i}', I + f'footstep_wood_00{i}.mp3', hi=4500), lambda i=i: one(f'st_dirt{i}', I + f'footstep_snow_00{i}.mp3', r=.9, hi=5000), lambda i=i: one(f'st_metal{i}', I + f'impactMetal_light_00{i}.mp3', r=.62, hi=3200, mx=.5), lambda i=i: one(f'st_soft{i}', I + f'footstep_carpet_00{i}.mp3'),
             lambda i=i: one(f'mh{i}', I + f'impactMetal_heavy_00{i}.mp3', r=.8), lambda i=i: one(f'wh{i}', I + f'impactWood_heavy_00{i}.mp3', r=.85), lambda i=i: one(f'sf{i}', I + f'impactSoft_heavy_00{i}.mp3', r=.9), lambda i=i: one(f'pl{i}', I + f'impactPlate_heavy_00{i}.mp3', r=.7), lambda i=i: one(f'gl{i}', I + f'impactGlass_heavy_00{i}.mp3')]
for i in range(1, 5):
    jobs += [lambda i=i: one(f'cl{i}', R + f'cloth{i}.mp3', p=.6), lambda i=i: one(f'ch{i}', OG + f'chain-{i}.mp3'), lambda i=i: one(f'dr{i}', FS + f'drip-{i}.mp3', p=.7), lambda i=i: one(f'sp{i}', OG + f'splash-{i}.mp3', r=.8), lambda i=i: one(f'bub{i}', OG + f'bubbles-{i}.mp3', r=.8, p=.6, mx=1.2), lambda i=i: one(f'gate{i}', FS + f'gate-{i}.mp3', mx=5), lambda i=i: one(f'slam{i}', OG + f'ground_slam-{i}.mp3', r=.7, hi=2500), lambda i=i: one(f'hiss{i}', OG + f'hiss-{i}.mp3', mx=2.5)]
for i in range(1, 4): jobs += [lambda i=i: one(f'cr{i}', R + f'creak{i}.mp3', r=.7), lambda i=i: one(f'gasp{i}', FS + f'gasp-{i}.mp3', r=1.05, p=.6), lambda i=i: one(f'br{i}', OG + f'breath-{i}.mp3', r=1.1, p=.5)]
jobs += [lambda: one('lever', OG + 'lever-1.mp3'), lambda: one('lever2', OG + 'lever-2.mp3'), lambda: one('breaker', E + 'Interior/Switch-Breaker-Heavy.ogg', mx=2.5), lambda: one('hall', E + 'Interior/Light-On-Hall-Heavy.ogg', mx=4), lambda: one('slamdoor', E + 'Doors/Door-Metal-Slam.ogg', mx=5), lambda: one('door', E + 'Doors/Door-Wood-Open-Close.ogg', mx=3), lambda: one('creakdoor', E + 'Doors/Door-Creak-Short.ogg', r=.8), lambda: one('spark', E + 'Interior/Spark-Zap-Short.ogg'), lambda: one('boom', E + 'Moments/Boom-Low-Distant.ogg', mx=7), lambda: one('crash', E + 'Impacts/Rubble-Debris-Crash.ogg', mx=5), lambda: one('metalhit', E + 'Impacts/Metal-Hit.ogg', mx=4), lambda: one('crack', E + 'Impacts/Wood-Crack.ogg', mx=2), lambda: one('glassbreak', E + 'Impacts/Glass-Break-Bottle.ogg', mx=3), lambda: one('dirt', E + 'Impacts/Thud-Heavy-Dirt.ogg', mx=2), lambda: one('horn', E + 'Train/Train-Horn-Locomotive.ogg', r=.55, hi=2200, mx=7), lambda: one('pass', E + 'Train/Train-Pass-By-Close.ogg', r=.8, mx=14, lo=30), lambda: one('thunder', E + 'Weather/Thunder-Distant-Rumble.ogg', mx=10), lambda: one('siren', OG + 'siren-1.mp3', r=.62, hi=1800, mx=6), lambda: one('alarmbell', OG + 'alarm-1.mp3', r=.7, hi=2400, mx=5), lambda: one('swell', E + 'Moments/Riser-Cymbal-Swell.ogg', r=.6, hi=3000, mx=7), lambda: one('swim', OG + 'swim-1.mp3', r=.85, mx=2.5, p=.6), lambda: one('heart', OG + 'heartbeat-1.mp3', mx=2.5), lambda: one('car', OG + 'car_start-1.mp3', r=.7, mx=4), lambda: one('wrench', OG + 'wrench-1.mp3', r=.8), lambda: one('flickon', E + 'Interior/Light-Tube-Flicker-On.ogg', mx=3), lambda: one('dog', OG + 'dog-1.mp3', r=.8, hi=1600, mx=3)]
def go(j):
    try: return j()
    except Exception as e: print('FAIL', e, getattr(e, 'stderr', '')); return None
with cf.ThreadPoolExecutor(4) as ex:
    for r in ex.map(go, jobs):
        if r: meta[r[0]] = r[1]
json.dump(dict(loops=meta, all=sorted(f[:-4] for f in os.listdir(O) if f.endswith('.mp3'))), open(O + '/index.json', 'w')); print(len(os.listdir(O)), meta)
