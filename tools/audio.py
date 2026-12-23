"""Synthesises every sound in the station.  audio.py <repo>/assets/audio [tts_dir]
Noise shaping, modal resonators and inverter tones in numpy; announcements use public-domain Piper voices."""
import sys, os, subprocess, numpy as np
from scipy import signal as sg
OUT = sys.argv[1]; TTS = sys.argv[2] if len(sys.argv) > 2 else None; os.makedirs(OUT, exist_ok=True); SR = 44100; R = np.random.default_rng(7); PAD = .12
T = lambda d: np.arange(int(d * SR)) / SR
def band(x, lo, hi, o=2): return sg.sosfilt(sg.butter(o, [lo, hi], 'band', fs=SR, output='sos'), x, axis=0)
def lp(x, f, o=2): return sg.sosfilt(sg.butter(o, f, 'low', fs=SR, output='sos'), x, axis=0)
def hp(x, f, o=2): return sg.sosfilt(sg.butter(o, f, 'high', fs=SR, output='sos'), x, axis=0)
wn = lambda d: R.normal(size=int(d * SR))
def pink(d): n = int(d * SR); f = np.fft.rfft(R.normal(size=n)); k = np.maximum(np.arange(len(f)), 1); x = np.fft.irfft(f / np.sqrt(k), n); return x / x.std()
def brown(d, lo=20): n = int(d * SR); f = np.fft.rfft(R.normal(size=n)); k = np.maximum(np.arange(len(f)) * SR / n, lo); x = np.fft.irfft(f / k, n); return x / x.std()
def slow(d, rate, lo=0., hi=1.):            # periodic random modulation (loops cleanly)
    n = int(d * SR); m = max(3, int(d * rate)); p = R.random(m); x = np.interp(np.arange(n) / n * m, np.arange(m + 1), np.append(p, p[0])); k = int(SR / rate / 2) | 1; w = np.hanning(k); x = sg.fftconvolve(np.concatenate([x[-k:], x, x[:k]]), w / w.sum(), 'same')[k:-k]; x = (x - x.min()) / (np.ptp(x) + 1e-9); return lo + (hi - lo) * x
def circ(fn, d):                            # filter with wrap-around so loops have no seam
    def f(x, *a): y = np.concatenate([x, x, x]); return fn(y, *a)[len(x):2 * len(x)]
    return f
cb, cl, ch = circ(band, 0), circ(lp, 0), circ(hp, 0)
def env(n, a, d, p=1.): t = np.arange(n) / SR; return np.minimum(t / max(a, 1e-4), 1) * np.exp(-np.maximum(t - a, 0) / d) ** p
def modes(d, fs, ds, amps): t = T(d); return sum(a * np.sin(2 * np.pi * f * t + R.random() * 6) * np.exp(-t / q) for f, q, a in zip(fs, ds, amps))
def save(name, x, loop=False, k=96, pk=.8, sr=None):
    x = np.asarray(x, float); x = x - x.mean(0); x = x / max(np.abs(x).max(), 1e-9) * pk
    if loop: p = int(PAD * SR); x = np.concatenate([x[-p:], x, x[:p]])
    ch_ = 1 if x.ndim == 1 else 2; pcm = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', str(ch_), '-i', '-', '-b:a', f'{k}k', *(['-ar', str(sr)] if sr else []), f'{OUT}/{name}.mp3'], input=pcm, check=True)
def st(a, b): return np.stack([a, b], 1)
# ---------------------------------------------------------------- beds
def bed(d=16):
    def one(): return cl(brown(d), 160) * .8 * slow(d, .5, .7, 1.) + cb(pink(d), 180, 900) * .10 * slow(d, .3, .5, 1.) + cb(pink(d), 1500, 6000) * .012
    t = T(d); hum = sum(a * np.sin(2 * np.pi * round(f * d) / d * t + p) for f, a, p in ((60, .10, 0), (120, .16, 1), (180, .03, 2), (240, .05, .4), (360, .02, 2))); return st(one() + hum * .5, one() + hum * .5)
save('bed', bed(), True, 112)
def fan(d=8): t = T(d); w = lambda f: round(f * d) / d; tone = sum(a * np.sin(2 * np.pi * w(f) * t + p) for f, a, p in ((29, .3, 0), (58, .35, 1), (87, .2, 2), (116, .12, .3), (174, .08, .8), (348, .03, 2))) * (1 + .15 * np.sin(2 * np.pi * w(.9) * t)); return tone * .7 + cb(pink(d), 120, 1400) * .42 * (1 + .12 * np.sin(2 * np.pi * w(29) * t)) + cb(pink(d), 1400, 5000) * .08
save('fan', fan(), True, 80)
def buzz(d=4): t = T(d); x = sum((1 / k ** 1.05) * np.sin(2 * np.pi * 120 * k * t + R.random() * 6) * (1 if k % 2 else .7) for k in range(1, 40)); x = cb(x, 300, 7000) * (1 + .1 * np.sin(2 * np.pi * .5 * t)); return x + cb(wn(d), 3000, 9000) * .03
save('buzz', buzz(), True, 80)
# ---------------------------------------------------------------- rolling stock
def roll(d=8):
    t = T(d); a = cl(brown(d, 30), 110) * 1.0 * slow(d, 3, .7, 1.); b = cb(pink(d), 110, 420) * .55 * slow(d, 5, .6, 1.); c = cb(pink(d), 500, 2400) * .20 * slow(d, 7, .5, 1.); x = a + b + c; hit = np.zeros(len(t))
    for i in range(int(d / 1.0)):                                                      # truck pairs over a joint
        for q in (0, .085, .36, .445): j = int((i * 1.0 + .2 + q) * SR); n = int(.16 * SR); e = np.exp(-np.arange(n) / SR / .03); s = lp(wn(.16), 700) * e * 6 + np.sin(2 * np.pi * 74 * np.arange(n) / SR) * e * 1.4; hit[j:j + n] += s[:max(0, min(n, len(hit) - j))]
    return x + hit * .42
save('roll', roll(), True, 112)
def whine(d=4):                            # gear mesh of the older DC-motor cars, pitched by speed at run time
    t = T(d); w = lambda f: round(f * d) / d; x = 0
    for f, a in ((172, .5), (344, .42), (516, .30), (688, .24), (1032, .13), (1376, .08), (1720, .04)): x = x + a * np.sin(2 * np.pi * w(f) * t + .8 * np.sin(2 * np.pi * w(5.5) * t + f) + R.random() * 6)
    return x * (1 + .2 * np.sin(2 * np.pi * w(11) * t)) + cb(pink(d), 200, 1300) * .22
save('whine', whine(), True, 80)
def inverter():                            # traction inverter stepping through carrier frequencies as the train starts
    d = 9.; t = T(d); base = 233.; steps = [(0, .95, base), (.95, 1.9, base * 2 ** (10 / 12)), (1.9, 3.1, base * 2 ** (9 / 12))]; f = np.zeros(len(t)); amp = np.zeros(len(t))
    for a, b, q in steps: m = (t >= a) & (t < b); f[m] = q; amp[m] = 1
    m = t >= 3.1; f[m] = base * 2 ** (9 / 12) + (t[m] - 3.1) * 62; amp[m] = np.exp(-(t[m] - 3.1) / 2.6) * .7; amp = sg.fftconvolve(amp, np.hanning(1800) / np.hanning(1800).sum(), 'same'); ph = 2 * np.pi * np.cumsum(f) / SR; x = 0
    for k, a in ((1, .55), (2, .8), (3, .35), (4, .5), (5, .16), (6, .22), (8, .12), (10, .06)): x = x + a * np.sin(ph * k + .12 * k * np.sin(2 * np.pi * 27 * t))
    mot = np.sin(2 * np.pi * np.cumsum(20 + t * 34) / SR) * np.minimum(t / 2, 1) * .5; return lp(x * amp, 5200) + mot + band(pink(d), 150, 900) * .12 * np.minimum(t / 3, 1)
save('inverter', inverter() * np.minimum(1, (9 - T(9.)) / 1.5), k=96)
def regen(): d = 7.; t = T(d); f = 1450 * np.exp(-t / 5.2); ph = 2 * np.pi * np.cumsum(f) / SR; return (np.sin(ph) * .5 + np.sin(ph * 2) * .28 + np.sin(ph * .5) * .4) * np.minimum(t / .8, 1) * np.clip((d - t) / 1.4, 0, 1) + band(pink(d), 200, 1500) * .15 * np.clip((d - t) / 1, 0, 1)
save('regen', regen(), k=80)
def squeal(seed):
    r = np.random.default_rng(seed); d = 6.2; t = T(d); x = 0; f0 = r.uniform(2350, 2900)
    for k, a in ((1, 1.), (1.503, .42), (2.02, .55), (2.71, .2), (3.02, .22)):
        g = np.clip(slow(d, 2.2, -.35, 1.), 0, 1); wob = np.cumsum(f0 * k * (1 + .006 * np.sin(2 * np.pi * r.uniform(4, 7) * t) - .030 * t / d + .004 * slow(d, 12, -1, 1))) / SR; x = x + a * g * np.sin(2 * np.pi * wob + r.random() * 6)
    e = np.minimum(t / 1.3, 1) ** 1.5 * np.clip((d - t) / .9, 0, 1); return x * e + band(wn(d), 1800, 6500) * .13 * e + band(pink(d), 250, 1100) * .3 * e
save('squeal0', squeal(1), k=96); save('squeal1', squeal(5), k=96)
def hiss(d, dec, lo=900, hi=9000): n = int(d * SR); return band(wn(d), lo, hi) * env(n, .012, dec)
save('air', np.concatenate([hiss(.5, .10), hiss(1.7, .42) * .8]) + np.pad(modes(.3, [92, 140], [.05, .04], [1.4, .8]), (0, int(1.9 * SR))), k=80)
def door(close):
    d = 2.1 if close else 1.9; t = T(d); mv = np.clip(t / .15, 0, 1) * np.clip((1.45 - t) / .1, 0, 1); x = band(pink(d), 140, 900) * mv * .30 * slow(d, 14, .5, 1.) + band(wn(d), 1200, 4200) * mv * .05 + .10 * np.sin(2 * np.pi * np.cumsum(170 + 40 * np.sin(t * 3)) / SR) * mv
    def th(at, k): n = int(.35 * SR); j = int(at * SR); s = modes(.35, [71, 118, 203, 418, 890, 1530], [.06, .05, .04, .03, .018, .01], [1.2, 1., .7, .4, .25, .12]) + lp(wn(.35), 2600) * env(n, .001, .012) * .9; x[j:j + n] += k * s[:len(x) - j]
    th(.02, .35); th(1.45, 1.0 if close else .7); (th(1.56, .4) if close else None); return x
save('dooropen', door(False), k=80); save('doorclose', door(True), k=80)
def bell(f, d): t = T(d); return sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * q) for k, a, q in ((1, 1., 2.1), (2, .28, 3.4), (3, .12, 5.), (4.02, .05, 8.))) * np.minimum(t / .004, 1)
c = np.zeros(int(2.2 * SR)); a = bell(659.3, 2.2); b = bell(523.3, 1.72); c += a * np.where(T(2.2) > .48, np.exp(-(T(2.2) - .48) * 5), 1); c[int(.48 * SR):int(.48 * SR) + len(b)] += b[:len(c) - int(.48 * SR)]; save('chime', band(c, 250, 6500, 1), k=96)
d = 13.; t = T(d); e = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.6; far = lp(brown(d, 28), 150) * e + band(pink(d), 120, 480) * .22 * e ** 2 * slow(d, 4, .5, 1.) + band(pink(d), 600, 1400) * .03 * e ** 3; save('farrumble', st(far, np.roll(far, 700)), k=80)
x = squeal(9)[: int(5 * SR)]; ir = wn(3.2) * np.exp(-T(3.2) / .75); x = sg.fftconvolve(np.pad(x, (0, int(3 * SR))), ir); save('farsqueal', band(x, 500, 2600)[: int(7.5 * SR)] * np.clip((7.5 - T(7.5)) / 2, 0, 1), k=80)
# ---------------------------------------------------------------- feet
def foot(kind, i):
    r = np.random.default_rng(100 * 'ctsm'.index(kind) + i); d = .34; n = int(d * SR); t = T(d); heel = lp(r.normal(size=n), r.uniform(1500, 2600) if kind != 't' else r.uniform(2600, 3900)) * env(n, .0008, r.uniform(.006, .010)); body = sum(a * np.sin(2 * np.pi * f * r.uniform(.94, 1.06) * t) * np.exp(-t / q) for f, q, a in {'c': ((86, .022, .9), (148, .016, .6), (260, .010, .3)), 't': ((98, .016, .7), (210, .011, .5), (520, .006, .3), (1240, .004, .16)), 's': ((78, .028, .9), (133, .022, .7), (312, .016, .4), (871, .012, .15)), 'm': ((62, .045, 1.1), (117, .035, .9), (188, .026, .5), (402, .014, .2))}[kind])
    dl = int(r.uniform(.075, .105) * SR); toe = np.zeros(n); q = band(r.normal(size=n), 500, 3600) * env(n, .008, .020); toe[dl:] = q[:n - dl]; grit = band(r.normal(size=n), 2500, 8500) * env(n, .004, .035) * (r.random(n) < .06) * 5; return heel * 1.5 + body * .75 + toe * r.uniform(.22, .38) + grit * {'c': .35, 't': .12, 's': .22, 'm': .1}[kind]
for k, m in (('c', 6), ('t', 6), ('s', 5), ('m', 5)): save(f'foot_{k}', np.concatenate([foot(k, i) / np.abs(foot(k, i)).max() for i in range(m)]), k=112)
# ---------------------------------------------------------------- small stuff
def drip(i): r = np.random.default_rng(i + 40); d = .5; t = T(d); f0 = r.uniform(820, 1500); f = f0 * (1 + .9 * np.clip(t / .05, 0, 1) ** 2); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .022) + .5 * np.sin(2 * np.pi * np.cumsum(f * 1.9) / SR) * np.exp(-t / .010); y = np.zeros(len(t)); j = int(.045 * SR); y[j:] = x[:-j] * .7; return x * .5 + y + hp(r.normal(size=len(t)), 3000) * np.exp(-t / .003) * .35
save('drip', np.concatenate([drip(i) for i in range(6)]), k=80)
def tin(seed, hits): r = np.random.default_rng(seed); d = .8; x = np.zeros(int(d * SR)); fs = np.array([1180, 1930, 2760, 3480, 4720, 6150]) * r.uniform(.93, 1.08); [np.add.at(x, np.arange(j, len(x)), (a * sum(k * np.sin(2 * np.pi * f * np.arange(len(x) - j) / SR + r.random() * 6) * np.exp(-np.arange(len(x) - j) / SR / q) for f, k, q in zip(fs, (.5, .8, 1, .7, .5, .3), (.05, .04, .035, .025, .018, .012))) + a * .5 * r.normal(size=len(x) - j) * np.exp(-np.arange(len(x) - j) / SR / .002))) for j, a in ((int(h * SR), g) for h, g in hits)]; return x
save('can', np.concatenate([tin(1, ((0, 1), (.09, .4), (.17, .3), (.24, .2), (.33, .12))), tin(2, ((0, .8), (.13, .5), (.21, .2), (.40, .15)))]), k=80)
n = int(.4 * SR); save('cup', band(wn(.4), 300, 2600) * (env(n, .002, .02) + np.roll(env(n, .002, .015), int(.11 * SR)) * .5) + modes(.4, [240, 410, 730], [.02, .016, .01], [1, .8, .5]), k=64)
n = int(1.3 * SR); save('paper', band(wn(1.3), 1800, 9500) * (slow(1.3, 26, -.6, 1.).clip(0) ** 2) * env(n, .1, .5), k=80)
def turn(): d = .75; t = T(d); x = np.zeros(len(t)); [x.__setitem__(slice(j, None), x[j:] + a * (modes(d, [128, 236, 515, 1120, 2140, 3270], [.035, .03, .03, .022, .014, .008], [1., .9, .7, .5, .35, .2])[:len(t) - j] + (hp(wn(d), 1500) * np.exp(-t / .004))[:len(t) - j] * .6)) for j, a in ((0, .35), (int(.11 * SR), .25), (int(.19 * SR), .25), (int(.30 * SR), 1.), (int(.37 * SR), .45))]; return x
save('turn', turn(), k=96)
t = T(.32); save('tap', (np.sin(2 * np.pi * 1046.5 * t) * (t < .11) + np.sin(2 * np.pi * 1568 * t) * (t >= .11) * np.exp(-(t - .11) / .09 * (t > .11))) * np.minimum(t / .003, 1), k=64)
t = T(1.5); save('gate', sum(np.sin(2 * np.pi * np.cumsum(f * (1 + .10 * np.sin(2 * np.pi * 1.1 * t) + .02 * slow(1.5, 30, -1, 1))) / SR) * a for f, a in ((410, .5), (822, .7), (1290, .4), (2075, .25))) * slow(1.5, 18, 0, 1.) * np.sin(np.pi * t / 1.5) + band(wn(1.5), 300, 2000) * .1 * np.sin(np.pi * t / 1.5), k=64)
save('clang', modes(1.4, [146, 311, 618, 1090, 1740, 2630, 3900], [.25, .22, .30, .24, .16, .10, .05], [.9, .8, .8, .6, .4, .25, .15]) + lp(wn(1.4), 3000) * np.exp(-T(1.4) / .008), k=80)
t = T(.5); save('squeak', sum(np.sin(2 * np.pi * np.cumsum(3900 + 1500 * np.sin(np.pi * np.clip((t - a) / .07, 0, 1))) / SR) * np.sin(np.pi * np.clip((t - a) / .07, 0, 1)) for a in (0, .11, .20)), k=80)
save('cloth', band(pink(.5), 400, 3000) * np.sin(np.pi * T(.5) / .5) ** 2 * slow(.5, 20, .4, 1.), k=64)
save('clank', sg.fftconvolve(modes(.6, [188, 402, 760, 1333], [.12, .1, .08, .05], [1, .8, .6, .3]), wn(2.4) * np.exp(-T(2.4) / .5))[: int(2.8 * SR)] * np.clip((2.8 - T(2.8)) / .6, 0, 1), k=64)
# ---------------------------------------------------------------- speech
if TTS:
    import wave, tempfile
    def say(v, text, ls=1.05):
        f = tempfile.mktemp('.wav'); subprocess.run([f'{TTS}/v/bin/python', '-m', 'piper', '-m', f'{TTS}/en_US-{v}.onnx', '-f', f, '--length-scale', str(ls), '--sentence-silence', '.35'], input=text.encode(), check=True, stderr=subprocess.DEVNULL); w = wave.open(f); x = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(float) / 32768; r = w.getframerate(); os.unlink(f); return sg.resample_poly(x, SR // 100, r // 100) if r % 100 == 0 else sg.resample(x, int(len(x) * SR / r))
    def pa(x, lo=330, hi=3300, drive=2.4): x = x / np.abs(x).max(); x = band(x, lo, hi, 2); x = np.tanh(x * drive) / drive; pre = band(R.normal(size=len(x)), 500, 3000) * .004; return x + pre
    F, M, N_ = 'ljspeech-high', 'bryce-medium', 'norman-medium'; num = {'1': 'one', '2': 'two', '7': 'seven'}
    for i, (d, l) in {'u1': ('up town', 'local, one'), 'u2': ('up town', 'express, two'), 'd1': ('down town', 'local, one'), 'd2': ('down town', 'express, two'), 'q7': ('Flushing bound', 'local, seven'), 'h7': ('Hudson Yards bound', 'local, seven')}.items(): save(f'ann_{i}', pa(say(F if i[0] != 'd' else M, f"There is {'a' if i != 'u1' and i != 'u2' else 'an'} {d}, {l} train, approaching the station. Please stand away from the platform edge.", 1.08)), k=64, sr=24000)
    on = lambda x: pa(x, 200, 6000, 1.5)
    save('here_b', on(say(F, 'This is, Times Square, Forty Second street. Transfer is available to the A, C, E, N, Q, R, W, S, and seven trains. Connection is available to the Port Authority Bus Terminal.', 1.0)), k=64, sr=24000)
    save('here_7', on(say(F, 'This is, Times Square, Forty Second street. Transfer is available to the one, two, three, A, C, E, N, Q, R, W, and S trains.', 1.0)), k=64, sr=24000)
    save('here_a', pa(say(N_, 'Forty Second street, Times Square. Forty second. Transfer here for the two, the three, and the seven. Watch your step getting off.', .98), 350, 2900, 4.), k=64, sr=24000)
    save('next_b', on(say(F, 'The next stop is, Times Square, Forty Second street.', 1.0)), k=64, sr=24000); save('next_a', pa(say(N_, 'Times Square, Forty second street, is next. Forty second is next.', 1.), 350, 2900, 4.), k=64, sr=24000)
    save('clear', on(say(M, 'Stand clear of the closing doors, please.', 1.02)), k=64, sr=24000); save('clear_a', pa(say(N_, 'Stand clear of the closing doors.', .95), 350, 2900, 4.), k=64, sr=24000)
    save('pa0', pa(say(F, 'Attention, passengers. Please do not lean over the platform edge. If you drop something on the tracks, leave it, and tell a transit employee or police officer.', 1.08)), k=64, sr=24000)
    save('pa1', pa(say(M, 'Good evening. Due to overnight track maintenance, some down town two and three trains will run local, after midnight. Please listen for announcements, and allow extra travel time.', 1.06)), k=64, sr=24000)
    # people somewhere else in the station: overlapping talk, smeared until no words survive
    L = [say(v, s, r) for v, s, r in ((M, 'No I told him we were going to be late, he said he would wait upstairs by the clock.', .95), (F, 'Is this the right way? I think the exit is over there, no, the other side.', .92), (N_, 'So then she calls me back and I am standing there, right, with the two bags.', .9), (F, 'That was so good. I cannot believe that last song.', .95))]
    for j in range(2):
        d = 9.; y = np.zeros(int(d * SR)); o = np.random.default_rng(j)
        for x in L: x = x / np.abs(x).max(); x = sg.resample(x, int(len(x) * o.uniform(.9, 1.12))); a = int(o.uniform(0, 3.5) * SR); m = min(len(x), len(y) - a); y[a:a + m] += x[:m] * o.uniform(.5, 1)
        y = sg.fftconvolve(y, wn(2.6) * np.exp(-T(2.6) / .55))[:len(y)]; save(f'voices{j}', band(y, 180, 1300) * np.sin(np.pi * T(d) / d) ** .7, k=64, sr=24000)
print(len(os.listdir(OUT)), 'files', sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)) // 1024, 'KB')
