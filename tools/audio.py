"""Cuts every sound in the station from real recordings.  audio.py <repo>/assets/audio <sources>
<sources>/ia/<archive.org id>.flac : radio aporee field recordings (public domain, CC BY 3.0)
<sources>/f/<freesound id>.wav     : FSD50K clips (CC0, CC BY 3.0)
Nothing is synthesised. Clips are trimmed, filtered, denoised where a phone microphone needs it, levelled and looped."""
import sys, subprocess, numpy as np, scipy.signal as sg
OUT, SRC = sys.argv[1], sys.argv[2]; ONLY = set(sys.argv[3:]); SR = 44100; PAD = .12
A = lambda i: f'{SRC}/ia/aporee_{i}.flac'; F = lambda i: f'{SRC}/f/{i}.wav'
T42, EMPTY, KING, DRAIN, DEEP, PABT, RIDE = map(A, '46717_53061 48073_54680 62767_72211 66538_76938 66327_76692 66597_77004 63740_73420'.split())

def load(f, t=0, d=None, ch=1, af=None):
    c = ['ffmpeg', '-v', 'error', '-ss', str(t)] + (['-t', str(d)] if d else []) + ['-i', f, '-ac', str(ch), '-ar', str(SR)] + (['-af', af] if af else []) + ['-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(c, capture_output=True, check=True).stdout, np.float32).reshape(-1, ch).T.astype(float)
def band(x, lo=None, hi=None, n=2):
    if lo: x = sg.sosfiltfilt(sg.butter(n, lo, 'high', fs=SR, output='sos'), x)
    if hi: x = sg.sosfiltfilt(sg.butter(n, hi, 'low', fs=SR, output='sos'), x)
    return x
def fade(x, a=.01, b=.05):
    n = x.shape[1]; w = np.ones(n); i, o = int(a * SR), int(b * SR)
    if i: w[:i] = np.sin(np.linspace(0, np.pi / 2, i)) ** 2
    if o: w[-o:] *= np.cos(np.linspace(0, np.pi / 2, o)) ** 2
    return x * w
def level(x, db, top=.89, q=95):
    """set the loud parts to `db` RMS, then ease peaks under `top`"""
    n = int(.05 * SR); m = x.mean(0) if len(x) > 1 else x[0]; r = np.sqrt(np.maximum(sg.oaconvolve(m ** 2, np.ones(n) / n, 'same'), 0))[::n // 2]; x = x * 10 ** (db / 20) / max(np.percentile(r, q), 1e-6); p = np.abs(x).max()
    return np.where(np.abs(x) > top * .7, np.sign(x) * (top * .7 + top * .3 * np.tanh((np.abs(x) - top * .7) / (top * .3))), x) if p > top * .7 else x
def even(x, tc=1.5, amt=.8):
    """ride the gain so a loop does not pulse"""
    n = int(tc * SR); m = x.mean(0) if len(x) > 1 else x[0]; e = np.sqrt(np.maximum(sg.fftconvolve(np.pad(m ** 2, n // 2, 'reflect'), np.hanning(n) / np.hanning(n).sum(), 'same')[n // 2:n // 2 + x.shape[1]], 1e-12)); return x * (np.median(e) / e) ** amt
def loop(x, L, X=1.2):
    """L seconds that wrap without a seam (equal power), plus PAD of wrapped audio at either end for the encoder"""
    n, k = int(L * SR), int(X * SR); assert x.shape[1] >= n + k, (x.shape[1] / SR, L, X); w = np.linspace(0, np.pi / 2, k); y = x[:, :n].copy(); y[:, :k] = y[:, :k] * np.sin(w) + x[:, n:n + k] * np.cos(w); p = int(PAD * SR); return np.concatenate([y[:, -p:], y, y[:, :p]], 1)
def denoise(x, noise, amt=.85, floor=.10):
    """spectral gate against a noise-only stretch, for phone recordings of the PA"""
    f = lambda a: sg.stft(a, SR, nperseg=2048, noverlap=1536)[2]; X = f(x[0]); N = np.sqrt((np.abs(f(noise[0])) ** 2).mean(1, keepdims=True)); M = np.abs(X); g = np.clip(1 - amt * (1.7 * N / np.maximum(M, 1e-9)) ** 1.5, floor, 1); g = sg.medfilt2d(g, (3, 5)); y = sg.istft(X * g, SR, nperseg=2048, noverlap=1536)[1]; return y[None, :x.shape[1]]
def save(name, x, k=96, sr=SR):
    p = f'{OUT}/{name}.mp3'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(len(x)), '-i', '-', '-ar', str(sr), '-b:a', f'{k}k', '-map_metadata', '-1', p], input=x.T.astype(np.float32).tobytes(), check=True); print(f'{name:10s} {x.shape[1] / SR:5.1f}s ch{len(x)} peak {np.abs(x).max():.2f}', flush=True)
def steps(name, picks, n=12, d=.34, hp=60, lp=None, k=96, db=-19):
    """find the individual footfalls and lay them out in fixed slots"""
    S = []
    for f, a, b in picks:
        x = band(load(f, a, b - a if b else None), hp, lp); e = np.abs(sg.hilbert(band(x, 120)[0])); w = int(.006 * SR); e = np.convolve(e, np.ones(w) / w, 'same'); pk, _ = sg.find_peaks(e, height=np.percentile(e, 99.5) * .28, distance=int(.30 * SR))
        for j in pk:
            i = max(0, j - int(.05 * SR)); q = e[i:j + 1]; on = i + int(np.argmax(q > .12 * e[j])) - int(.004 * SR); s = x[:, max(on, 0):max(on, 0) + int((d - .03) * SR)]
            if s.shape[1] == int((d - .03) * SR): S.append((e[j] / (np.median(e) + 1e-9), s))
    S = [s for _, s in sorted(S, key=lambda a: -a[0])[:n]]; assert len(S) >= 4, (name, len(S)); S = [S[i % len(S)] for i in range(n)]
    save(name, np.concatenate([np.zeros((1, int(PAD * SR)))] + [np.concatenate([fade(level(s, db + (-1) ** i * .7, .85, 99), .002, .09), np.zeros((1, int(.03 * SR)))], 1) for i, s in enumerate(S)] + [np.zeros((1, int(PAD * SR)))], 1), k)

J = {}
def job(f): J[f.__name__] = f; return f
@job
def beds():
    save('bed', loop(level(even(band(load(EMPTY, 3, 38, 2), 28), 3, .6), -27), 36), 112)                       # Chambers St, almost nobody there
    save('bedm', loop(level(even(band(load(DEEP, 124, 38, 2), 40, 9000), 2.5, .7), -28), 34), 96)              # passage and hall at 191 St
    save('fan', loop(level(band(load(F(118767), 1, 12.5), 45), -23), 11), 80); save('shaft', loop(level(even(band(load(F(164309), .9, 5), 35), .8), -23), 3.5, 1), 72)
    x = load(F(262510), 8.0, 1.9); save('buzz', loop(level(even(band(x, 90, 9000), .3), -24), 1.0, .6), 80)     # gymnasium lamp ballasts
    save('leak', loop(level(even(band(load(DRAIN, 5, 30), 160), 2, .5), -24), 26), 80)                         # water in the track drain, 57 St
@job
def rolling():
    save('rollf', loop(level(even(band(load(KING, 22.5, 14), 28), 2, .9), -15), 11.5), 128)                    # express running through at speed
    save('rolls', loop(level(even(band(load(F(160529), 7.6, 8), 28), 1.2, .9), -17), 6.5), 112)                # the same thing nearly stopped
    save('inf', loop(level(even(band(load(RIDE, 27.5, 14.5, 2), 28), 2, .8), -17), 12.5), 128)                 # aboard the 2/3 below 42 St, binaural
    save('ins', loop(level(even(band(load(RIDE, 82, 10.5, 2), 28), 2, .8), -20), 8.5), 112); save('idle', loop(level(even(band(load(RIDE, 73.6, 5.2, 2), 30), 1, .9), -25), 4, 1), 96)
    save('hum', loop(level(even(band(load(EMPTY, 119, 5), 45), .8, .9), -26), 3.5, 1), 80)                     # standing train heard from the platform
@job
def motion():
    save('regen', fade(level(band(load(T42, 106.45, 13.7), 32), -17), 1.4, .8), 128); save('inverter', fade(level(band(load(T42, 83.4, 11.5), 32), -18), .5, 3), 128)   # a train braking, and one pulling out, at 42 St
    save('arrive', fade(level(band(load(F(160529), 0, 13.5), 30), -15), 1.2, 2.5), 128);
    for i, (a, b) in enumerate([(1.2, 6.6), (8.0, 7.2)]): save(f'squeal{i}', fade(level(band(load(F(187313), a, b), 380), -20), .5, 1.6), 112)
    save('air', fade(level(band(load(F(162737)), 180), -20), .02, .3), 96); save('air2', fade(level(band(load(F(100642), 3.35, 1.6), 260), -20), .06, .5), 96)
    save('dooropen', fade(level(band(load(F(160518), 2.66, 1.15), 70), -16, q=90), .006, .3), 112); x = load(F(187310), 4.24, 1.1); save('doorclose', fade(level(band(x, 70), -16, q=90), .02, .3), 112)
    save('dooropen_i', fade(level(band(load(RIDE, 61.55, 1.1, 2), 60), -17, q=90), .02, .3), 112); save('doorclose_i', fade(level(band(load(RIDE, 79.15, 1.2, 2), 60), -17, q=90), .02, .35), 112)
    save('farrumble', fade(level(band(load(KING, 44, 26), 26, 420), -20), 4, 6), 80); save('farsqueal', fade(level(band(load(F(187313), 3, 11), 500, 3800), -24), 1.5, 3), 72)
@job
def speech():
    x = load(F(194782)); n = load(F(194782), 3.3, 1.7); y = denoise(band(x, 170), band(n, 170)); save('clear', fade(level(y[:, int(.72 * SR):int(3.35 * SR)], -19), .05, .15), 96)       # the real door announcement
    x = load(F(194785)); n = load(F(194785), 0, .28); y = denoise(band(x, 200), band(n, 200), .8); save('chime', fade(level(y[:, int(.27 * SR):int(1.36 * SR)], -20), .01, .2), 96)
    x = load(F(187315)); y = denoise(band(x, 140), band(load(F(187315), 5.2, 1.2), 140), .6, .2); save('clear2', fade(level(y[:, int(2.72 * SR):int(5.2 * SR)], -19), .05, .15), 96)
    save('here_d2', fade(level(band(load(RIDE, 63.1, 10.4, 2), 150), -20), .3, .5), 112); save('next_d2', fade(level(band(load(RIDE, 143.0, 9.9, 2), 150), -20), .3, .5), 112)            # aboard a Brooklyn-bound 2/3
    save('cond', fade(level(band(load(F(160531), 4.6, 4.7), 180), -20), .15, .3), 96); save('cond2', fade(level(band(load(F(160517), .6, 2.0), 180), -20), .15, .3), 96)                   # a conductor on the microphone
    N = A('62757_72198'); save('pa0', fade(level(band(load(N, 98.4, 22.8), 170), -20), .3, .5), 96); save('pa1', fade(level(denoise(band(load(F(194783)), 180), band(load(F(194783), 22.2, .7), 180), .6, .25), -20), .2, .4), 96)
    save('pa2', fade(level(band(load(A('66566_76972'), 125.2, 11.5), 220), -21), .4, .8), 96)
    C = A('55823_63795'); save('voices0', fade(level(band(load(C, 60, 14), 170, 5000), -23), 2, 3), 80); save('voices1', fade(level(band(load(C, 150, 14), 170, 5000), -23), 2, 3), 80); save('voices2', fade(level(band(load(F(187308)), 200, 6000), -23), .4, 1), 80)
@job
def feet():
    steps('foot_c', [(F(219673), 0, None), (F(431902), .8, None)]); steps('foot_t', [(F(138058), 2.6, None)], hp=70, lp=9000); steps('foot_s', [(F(18169), 0, 3.2), (F(217947), 0, None)], hp=70)
    steps('foot_m', [(F(138058), 2.6, None)], hp=50, lp=2600); steps('foot_h', [(F(151208), 0, None)], hp=110); steps('foot_h2', [(F(424600), .4, None)], hp=110); steps('foot_b', [(F(68688), 0, 6.9)], hp=45); steps('foot_f', [(F(138093), 1.6, None)], hp=70)
@job
def small():
    x = band(load(F(121546)), 250); e = np.abs(x[0]); pk, _ = sg.find_peaks(e, height=.05, distance=SR); D = [x[:, max(0, p - int(.02 * SR)):p + int(.45 * SR)] for p in pk[:6]]; save('drip', np.concatenate([np.zeros((1, int(PAD * SR)))] + [np.concatenate([fade(level(d, -26, q=99), .004, .2), np.zeros((1, int(.5 * SR) - d.shape[1]))], 1) for d in D] + [np.zeros((1, int(PAD * SR)))], 1), 96)
    save('can', fade(level(band(load(F(93144), 1.8, 2.0), 160), -20), .02, .4), 96); save('cup', fade(level(band(load(F(93144), 0, .7), 260, 7000), -24), .02, .3), 80); save('paper', fade(level(band(load(F(344433), .4, 1.2), 200), -24), .05, .4), 80)
    save('tap', fade(level(band(load(F(100637), .74, .42), 500), -22), .004, .06), 96); save('turn', fade(level(band(load(F(100637), 1.98, .85), 90), -17), .01, .2), 112)              # a MetroCard swipe and the turnstile after it
    save('gate', fade(level(band(load(F(219587), 0, 2.7), 55), -17), .003, .6), 112); save('clang', fade(level(band(load(F(369088)), 70), -18), .003, .2), 96); save('squeak', fade(level(band(load(F(143125), 6.85, .32), 900), -26), .01, .05), 80)
    save('cloth', fade(level(band(load(F(208689), 9.9, .55), 250, 9000), -26), .08, .25), 80); save('clank', fade(level(band(load(F(339369), .3, 4), 45, 1500), -20), .003, 1.4), 80)
    save('bag', fade(level(band(load(F(149818), 25.3, .7), 250), -24), .05, .2), 80); save('bag2', fade(level(band(load(F(137247), 2.0, .8), 250), -25), .1, .3), 80); save('snore', fade(level(band(load(F(149978), 0, 9), 90, 5000), -24), .3, .6), 80)
    save('cough0', fade(level(band(load(F(393733)), 90), -18, q=98), .01, .2), 80); save('cough1', fade(level(band(load(F(164341), 0, 3), 90), -19, q=97), .02, .3), 80); save('cough2', fade(level(band(load(F(218306), 0, 3.2), 120), -19, q=97), .02, .3), 80); save('throat', fade(level(band(load(F(125403), 0, 2.4), 90), -20, q=97), .02, .3), 80)
for n, f in J.items():
    if not ONLY or n in ONLY: f()
