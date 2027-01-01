"""Cut, level and pack the field recordings into a few sprites. usage: sounds.py <unpacked dir> <raw dir>"""
import sys, os, json, glob, subprocess, numpy as np
X, R = sys.argv[1] + '/', sys.argv[2] + '/'; OUT = '/home/user/code/assets/audio/'; SR = 44100


def load(f):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True); return np.frombuffer(p.stdout, np.float32).copy()


def trim(a, th=.012):
    m = np.abs(a).max() + 1e-9; k = np.nonzero(np.abs(a) > m * th)[0]; a = a[max(0, k[0] - 200):k[-1] + 1200]; n = min(len(a) // 4, 220); a[:n] *= np.linspace(0, 1, n); q = min(len(a) // 3, 1800); a[-q:] *= np.linspace(1, 0, q) ** 2; return a


def level(a, rms=None, peak=.7):
    if rms: w = np.sqrt(np.convolve(a * a, np.ones(2000) / 2000, 'same')).max(); a = a * rms / max(w, 1e-6)
    return a * min(1, peak / (np.abs(a).max() + 1e-9)) if rms else a * peak / (np.abs(a).max() + 1e-9)


def mp3(a, n, br): os.makedirs(OUT, exist_ok=True); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', br, OUT + n], input=a.astype(np.float32).tobytes(), check=True)


def g(p, a=None, b=None): return sorted(glob.glob(X + p))[a:b]


S = '41-snow-shoe-steps/Corsica_S-Snow_Shoes/'; G = '42-snow-and-gravel-footsteps/Corsica_S-Walking_in_Snow/Corsica_S-Walking_on_snow_covered_'; W = '100-cc0-metal-and-wood-sfx/'
SETS = dict(
    powder=(g(S + '*.flac', 0, 16), .16), packed=(g('4-dry-snow-steps/*/*.flac') + g(G + 'gravel_[01]*.flac', 0, 13), .15), slush=(g('9-wet-snow-steps/*/*.flac'), .14), ice=(g(G + 'gravel_and_ice_*.flac', 0, 14), .14), stone=(g('fantozzis*/*/flac/*Stone*.flac'), .13),
    door=(g('4-door-closes/*.ogg') + g('door-open*/*/flac/*Close0[1-5].flac'), None), dog=([R + 'dog-barking-mono/dog_barking_mono.wav'] + g('dog-sounds/Dog/Dog Bark*.wav'), None), crow=([R + 'crow-caw/crow_caw.wav', R + 'crow/crow.ogg'], None),
    metal=(g(W + 'metal_hit_0*.ogg') + g(W + 'metal_slam*.ogg') + g(W + 'metal_sheet_0[1-3].ogg'), None), squeak=(g(W + 'wood_squeak*.ogg') + g(W + 'metal_spring*.ogg'), None), crack=(g(W + 'wood_cracking*.ogg'), None))
T = {}; buf = [np.zeros(4000)]; n = 4000
for k, (fs, rms) in SETS.items():
    L = []
    for f in fs:
        a = level(trim(load(f)), rms); L.append([round(n / SR, 4), round(len(a) / SR, 4)]); buf += [a, np.zeros(3600)]; n += len(a) + 3600
    T[k] = L; print(k, len(L), round(sum(x[1] for x in L), 1))
h = trim(load(R + 'creaky-door-hinge-spooky/creaky_door_hinge.wav')); e = np.sqrt(np.convolve(h * h, np.ones(2200) / 2200, 'same')); c = []; on = False
for i in range(0, len(h), 441):
    if e[i] > e.max() * .16 and not on: on, a = True, i
    if on and (e[i] < e.max() * .08 or i - a > SR * .9): on = False; c += [(a, i)] if i - a > 4000 else []
for a, b in c[:8]: q = level(trim(h[a:b].copy())); T['squeak'].append([round(n / SR, 4), round(len(q) / SR, 4)]); buf += [q, np.zeros(3600)]; n += len(q) + 3600
mp3(np.concatenate(buf), 'bits.mp3', '112k')
for f, o, br in ((R + 'mild-wind-background-noise/wind%20background%20noise%202.wav', 'wind.mp3', '80k'), (R + 'low-rumbling/low-rumbling-176033.mp3', 'rumble.mp3', '48k'), (R + 'short-wind-sound/short%20wind%20sound.wav', 'gust.mp3', '80k')):
    a = load(f); a = a / (np.sqrt((a * a).mean()) + 1e-9) * .11; a = np.clip(a, -.95, .95); k = min(len(a) // 4, SR * 2); w = np.linspace(0, 1, k) ** .5; b = a[:-k].copy(); b[:k] = b[:k] * w + a[-k:] * w[::-1]; mp3(b, o, br); T[o[:-4]] = round(len(b) / SR, 3)
json.dump(T, open(OUT + 'audio.json', 'w'), separators=(',', ':'))
