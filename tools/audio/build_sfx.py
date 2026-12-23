"""Trims, levels and packs the CC0 recordings (FSD50K ids in fsd50k_picks.txt) plus synthesised tones into assets/audio/sfx.bin + sfx.json.

    python build_sfx.py <raw wav dir> <out dir>
"""
import numpy as np, soundfile as sf, subprocess, json, os, sys, tempfile
from scipy.signal import butter, sosfilt, resample_poly, fftconvolve
from concurrent.futures import ThreadPoolExecutor
RAW, OUT = sys.argv[1:3]; SR = 44100; rng = np.random.default_rng(7)


def load(n, a=0, d=None, st=False):
    x, r = sf.read(f'{RAW}/{n}.wav', always_2d=True)
    if r != SR: g = np.gcd(r, SR); x = resample_poly(x, SR // g, r // g, axis=0)
    x = x[int(a * SR):] if d is None else x[int(a * SR):int((a + d) * SR)]
    return x if st and x.shape[1] == 2 else (np.repeat(x.mean(1, keepdims=True), 2, 1) if st else x.mean(1, keepdims=True))
def filt(x, lo=None, hi=None, o=2):
    if lo: x = sosfilt(butter(o, lo, 'hp', fs=SR, output='sos'), x, axis=0)
    if hi: x = sosfilt(butter(o, hi, 'lp', fs=SR, output='sos'), x, axis=0)
    return x
def level(x, rms=None, peak=.9):
    if rms is not None:
        w = int(.05 * SR); e = np.sqrt(np.convolve((x ** 2).mean(1), np.ones(w) / w, 'same')); x = x * 10 ** (rms / 20) / max(np.percentile(e, 95), 1e-7)
    m = np.abs(x).max(); return x * peak / m if (rms is None or m > peak) and m > 0 else x
def fade(x, a=.005, b=.02):
    x = x.copy(); n, m = int(a * SR), int(b * SR)
    if n: x[:n] *= np.linspace(0, 1, n)[:, None]
    if m: x[-m:] *= np.linspace(1, 0, m)[:, None] ** 1.5
    return x
def trim(x, db=-42):
    w = 256; e = np.sqrt((x[:len(x) // w * w] ** 2).mean(1).reshape(-1, w).mean(1)); k = np.where(e > e.max() * 10 ** (db / 20))[0]; return x[max(0, k[0] - 2) * w:(k[-1] + 3) * w]
def steps(n, count, dur=.32, lo=60, hi=None, a=0, d=None, gap=.28):
    x = filt(load(n, a, d), lo, hi); w = int(.01 * SR); e = np.sqrt(np.convolve((x[:, 0]) ** 2, np.ones(w) / w, 'same')); on = []; e2 = e.copy()
    while len(on) < count and e2.max() > e.max() * .15:
        i = int(e2.argmax()); s = i
        while s > 0 and e[s] > e[i] * .08 and i - s < .09 * SR: s -= 1
        on.append(s); e2[max(0, i - int(gap * SR)):i + int(gap * SR)] = 0
    r = []
    for s in on:
        y = x[s:s + int(dur * SR)]
        if len(y) > .12 * SR: r.append(fade(level(y), .002, dur * .55))
    return r
t = lambda d: np.arange(int(d * SR)) / SR
def noise(d): return rng.standard_normal((int(d * SR), 1))
def tone(f, d, a=1): return (a * np.sin(2 * np.pi * f * t(d)))[:, None]
def verb(x, T=1.4, wet=.3, lo=200, hi=5000):
    ir = filt(rng.standard_normal((int(T * SR), 1)) * np.exp(-5 * t(T) / T)[:, None], lo, hi); ir /= np.sqrt((ir ** 2).sum())
    y = np.concatenate([x, np.zeros((len(ir), x.shape[1]))]); w = np.stack([fftconvolve(x[:, c], ir[:, 0]) for c in range(x.shape[1])], 1)
    y[:len(w)] += w[:len(y)] * wet; return y

O = {}
def put(n, x, kbps=64): O[n] = (x, kbps)
# --- beds (looped at runtime with overlapping crossfades) ---
put('rain_light', fade(level(load('rain_light', 1.2, 20, True), -24), .01, .01), 80); put('rain_heavy', fade(level(load('rain_heavy2', 0, 10, True), -20), .01, .01), 80)
put('rain_roof', fade(level(load('rain_roof', 1, 17, True), -22), .01, .01), 80); put('rain_glass', fade(level(filt(load('rain_window', 0, 20, True), 90, 3000), -21), .01, .01), 64)
put('wind', fade(level(filt(load('wind', .3, 7.7, True), 50, 2600), -23), .01, .01), 64); put('crickets', fade(level(filt(load('crickets', 0, 22, True), 700), -25), .01, .01), 64)
put('traffic', fade(level(filt(load('traffic', 1, 21, True), 40, 2500), -26), .01, .01), 48); put('fridge', level(filt(load('fridge', 0, 20), 35, 3500), -23), 48); put('fan', level(filt(load('fan', 1.5, 16), 40, 4500), -24), 48)
put('coffee_bubble', level(load('coffee_machine', 5.8, 2.1), -18), 64); put('generator', level(load('generator', .5, 18), -16), 64)
put('car_idle', level(load('car_idle'), -16), 64); put('truck_idle', level(filt(load('truck', 2.2, 9.2), 25, 3500), -14), 64)
# electrical beds
h = sum(tone(120 * k, 6, a) for k, a in ((1, 1), (2, .5), (3, .35), (4, .3), (5, .12), (6, .2), (8, .12), (10, .1), (14, .06), (20, .04))); b = h * (1 + .12 * np.sin(2 * np.pi * .5 * t(6)))[:, None] + filt(noise(6), 3000, 9000) * .05 * (1 + np.sign(np.sin(2 * np.pi * 120 * t(6)))[:, None])
put('fluoro', level(b, -22), 48)
sq = np.tanh(3 * (tone(60, 6) + .6 * tone(180, 6) + .5 * tone(300, 6) + .4 * tone(420, 6))) * (1 + .5 * filt(noise(6), None, 9)); sq = sq / np.abs(sq).max() + filt(noise(6), 2500) * .06 * (np.abs(tone(60, 6)) > .8)
put('neon', level(filt(sq, 100, 6000), -20), 48)
# radio static
st = filt(noise(8), 300, 4200); cr = (rng.random((len(st), 1)) > .9996) * rng.standard_normal((len(st), 1)) * 14; am = 1 + .5 * filt(noise(8), None, 2) / .02 * .01
put('static', level(st * am + filt(cr, 400, 5000) + .15 * tone(1870, 8) * (filt(noise(8), None, 1.2) * 40).clip(0, 1), -20), 56)
# --- weather one-shots ---
for i, (n, a, d) in enumerate((('thunder_a', 4, 17), ('thunder_b', 0, 18), ('thunder_d', 4, 16), ('thunder_e', 0, 18))): put(f'thunder{i + 1}', fade(level(load(n, a, d, True)), .02, 3), 80)
put('thunder_close', fade(level(load('thunder_c', .9, 5, True), peak=.98), .003, 1.5), 96)
put('train', fade(verb(level(filt(load('train', 0, 11.2), 150, 2200), peak=.7), 3.2, .6), 1.5, 3), 64); put('train_rumble', fade(level(filt(load('train2', 0, 14), 30, 1200), -16), 2.5, 3), 56)
put('car_pass', fade(level(load('carpass', 0, 12, True), -18), 2, 3), 64); put('owl', fade(level(load('crickets_owl', 1.8, 3)), .1, .5), 56)
# --- store ---
put('register_open', fade(level(load('register3', .55, 1.4)), .003, .4)); put('register_ring', fade(level(load('register', 7.7, 2.1)), .003, .5)); put('drawer_close', fade(level(load('register2', 7.75, .9)), .003, .3))
for i in range(3): k = (tone(2100 + i * 90, .035) + .5 * noise(.035)) * np.exp(-90 * t(.035))[:, None]; put(f'key{i + 1}', level(filt(np.concatenate([k, np.zeros((900, 1))]), 500), peak=.5))
put('scan', fade(level(tone(1960, .11) + .25 * tone(3920, .11), peak=.5), .003, .01)); put('scan_error', fade(level(np.sign(tone(330, .28)) * .4, peak=.35), .003, .02))
put('chime', fade(level(verb(sum(np.pad((tone(f, 1.6) + .35 * tone(f * 2.76, 1.6) + .15 * tone(f * 5.4, 1.6)) * np.exp(-3.2 * t(1.6))[:, None], ((int(o * SR), int((.5 - o) * SR)), (0, 0))) for f, o in ((1174.7, 0), (932.3, .42))), 1.1, .25), peak=.6), .001, .6))
put('door_slide', fade(level(filt(load('slidedoor2', 1.7, 2.7), 80, 7000), peak=.6), .05, .5)); put('door_slide_close', fade(level(filt(load('slidedoor2', 7, 3.6), 80, 7000), peak=.6), .05, .4))
put('door_open', fade(level(load('door_spring', .4, 1.5)), .003, .4)); put('door_close', fade(level(load('door_metal', .9, 1.2)), .003, .5)); put('door_slam', fade(level(load('slam')), .003, .3)); put('door_creak', fade(level(load('creak2', 0, 2.5)), .05, .5))
put('door_wood', fade(level(load('door_wood', 1.4, 1.9)), .01, .4)); put('door_locked', fade(level(load('unlock', .6, .55)), .003, .15)); put('unlock', fade(level(load('unlock', .4, 2)), .003, .3)); put('hinge', fade(level(load('hinge', .3, 2.4)), .02, .5))
put('fridge_open', fade(level(load('fridge_door', 5.6, 1.3)), .005, .4)); put('fridge_close', fade(level(load('fridge_door', 13.5, 1.4)), .005, .4)); put('switch', fade(level(load('switch', .72, .22)), .001, .05))
put('phone_ring', fade(level(load('phone', 2.2, 2.2)), .005, .35)); bell = sum(tone(f, 2, a) for f, a in ((1330, 1), (1610, .9), (2660, .5), (3220, .4), (4100, .2))) * (.55 + .45 * np.sign(np.sin(2 * np.pi * 20 * t(2))))[:, None]
put('payphone_ring', fade(level(filt(bell, 500, 6500) + .1 * filt(noise(2), 2000, 6000), peak=.7), .004, .3)); put('pickup', fade(level(load('pickup')), .003, .1)); put('hangup', fade(level(load('hangup', .25, .75)), .003, .1))
put('dialtone', level(load('dialtone', 0, 3), -20), 48); put('busy', level(load('busy'), -20), 48); put('ringback', level(load('ringback', 0, 6), -22), 48)
for k, (lo, hi) in {'1': (697, 1209), '2': (697, 1336), '3': (697, 1477), '4': (770, 1209), '5': (770, 1336), '6': (770, 1477), '7': (852, 1209), '8': (852, 1336), '9': (852, 1477), '0': (941, 1336)}.items(): put('dtmf' + k, fade(level(tone(lo, .13) + tone(hi, .13), peak=.35), .004, .01), 48)
put('coin', fade(level(load('coin')), .001, .1)); put('coin_slot', fade(level(load('coins_machine')), .003, .1)); put('coins', fade(level(load('coin2', .33, .45)), .001, .1)); put('receipt', fade(level(load('printer', .1, 1.6)), .01, .1))
put('bag', fade(level(load('bag', .6, 1.6)), .02, .3)); put('bag2', fade(level(load('bag2', 7, 1.8)), .05, .4)); put('paper', fade(level(load('paper', .7, 1.1)), .02, .3)); put('page', fade(level(load('paper2', 1.4, 1)), .03, .3)); put('box_open', fade(level(load('cardboard', .1, 2.8)), .01, .3))
put('pour', fade(level(load('pour2', .1, 4.4), -14), .05, .5)); put('mw_open', fade(level(load('mw_open', 1.2, .9)), .003, .2)); put('mw_close', fade(level(load('mw_close', .1, .8)), .003, .2)); put('mw_run', level(load('mw_run', 3, 11), -20), 48); put('mw_ding', fade(level(load('mw_end')), .003, .2))
put('flush', fade(level(load('flush')), .003, .7)); put('faucet', fade(level(load('faucet', 1.5, 4.5), -18), .08, .6)); put('drip', fade(verb(level((tone(1150, .09) * np.linspace(.6, 1.6, int(.09 * SR))[:, None]) * np.exp(-45 * t(.09))[:, None], peak=.6), .9, .5), .001, .3)); put('spray', fade(level(load('spray', 1.3, .8)), .01, .2))
sw = filt(noise(1.1), 350, 2600) * (np.sin(np.pi * t(1.1) / 1.1) ** 1.5)[:, None]; put('mop1', fade(level(sw * (1 + .5 * filt(noise(1.1), None, 25) * 8), peak=.4), .05, .2)); put('mop2', fade(level(load('mop', 9.9, .9)), .03, .25)); put('mop_wring', fade(level(load('mop', 2.4, 2.2)), .05, .5))
put('wipe', fade(level(filt(noise(.5), 900, 5000) * (np.sin(np.pi * t(.5) / .5) ** 2)[:, None] + .3 * tone(840, .5) * (np.sin(np.pi * t(.5) / .5) ** 4)[:, None], peak=.35), .02, .1)); put('thud', fade(level(filt(load('thumps', 1.7, .75), None, 900)), .002, .3)); put('put_down', fade(level(filt(load('hangup', .45, .3), 80, 4000)), .002, .12)); put('stamp', fade(level(load('switch', 1.05, .2) + np.pad(filt(load('thumps', 1.7, .12), 60), ((0, int(.2 * SR) - int(.12 * SR)), (0, 0))) * .3), .001, .05))
put('generator_die', fade(level(load('generator', .5, 3) * np.linspace(1, .1, 3 * SR)[:, None], -16), .01, .6))
# --- forecourt ---
put('nozzle_in', fade(level(load('nozzle_in', .85, .75)), .003, .15)); put('nozzle_out', fade(level(load('nozzle_out', .6, 1.1)), .003, .2)); put('nozzle_click', fade(level(load('nozzle_in', 1.02, .16)), .001, .05))
fl = filt(noise(5), 90, 900) * .8 + filt(noise(5), 900, 3200) * .22; put('fuel_flow', level(fl * (1 + .25 * np.sin(2 * np.pi * 11 * t(5)))[:, None] + .35 * tone(118, 5) + .12 * tone(236, 5), -20), 48)
put('pump_tick', fade(level(load('nozzle_in', 1.02, .05), peak=.4), .001, .02)); put('car_start', fade(level(load('car_start', 0, 4.2)), .003, 1)); put('car_door', fade(level(load('car_door', 1.05, .8)), .003, .2)); put('car_door_close', fade(level(load('car_door2')), .001, .05)); put('airbrake', fade(level(load('airbrake', 0, 2.6)), .01, 1.4)); put('truck_horn', fade(verb(level(np.tanh(2 * (tone(185, 1.9) + tone(233, 1.9) + tone(277, 1.9))), peak=.6), 2.4, .5), .05, .8), 64)
# --- steps ---
for n, l in {'tile': steps('step_tile2', 5) + steps('step_tile3', 3, hi=5000), 'gravel': steps('step_gravel', 2, .34) + steps('step_gravel2', 2, .34), 'grass': steps('step_leaves', 2, .4) + steps('step_leaves2', 2, .4), 'wet': steps('step_puddle', 6, .34, a=0, d=9.6), 'concrete': steps('step_tile', 6, .3, hi=6000), 'drag': steps('dragstep', 4, .7, gap=.9)}.items():
    for i, x in enumerate(l): put(f'step_{n}{i + 1}', x, 48)
# --- horror ---
put('whisper', fade(verb(level(load('whisper', 1.1, 8, True), peak=.5), 2, .4), .8, 1.5), 64); put('whisper_near', fade(level(load('whisper2', 0, 5.2), peak=.6), .5, 1), 64)
put('breath_near', fade(level(filt(load('breath2', .5, 5), 120, 6000)), .2, .6), 64); put('knock', fade(verb(level(load('knock')), .8, .2), .002, .3)); put('glass_break', fade(level(load('glass', .1, 1.2)), .002, .4)); put('creak', fade(level(load('creak', 5.2, 3.2)), .05, .7)); put('gate', fade(verb(level(load('bigdoorcreak', 1.5, 3.3)), 2, .4), .1, 1), 64)
l = load('boylaugh', 1, 3.4); put('laugh_far', fade(verb(level(filt(l, 400, 3000), peak=.5), 3.2, 1.2), .05, 2), 56); put('metal_groan', fade(verb(level(filt(load('gate', 5, 4.5), 80, 1800)), 2.8, .6), .3, 1.5), 64)
mt = level(load('thumps', 1.65, .8)); put('metal_hit', fade(verb(mt, 1.8, .5, 80, 3500), .001, 1), 64)
d = 24; T = t(d); dr = sum(np.sin(2 * np.pi * f * T + 3 * np.sin(2 * np.pi * r * T)) * (.6 + .4 * np.sin(2 * np.pi * r2 * T + p)) * a for f, r, r2, p, a in ((36.7, .02, .05, 0, 1), (55, .031, .043, 1, .6), (58.3, .017, .061, 2, .5), (73.4, .023, .037, 4, .25), (110.4, .05, .029, 3, .12)))[:, None]
put('drone', fade(level(dr + filt(noise(d), 40, 160) * .8, -18), 2, 2), 56); hb = sum(np.pad(tone(48, .16) * np.exp(-22 * t(.16))[:, None], ((int(o * SR), int((.9 - o - .16) * SR)), (0, 0))) * g for o, g in ((0, 1), (.24, .7))); put('heartbeat', level(hb, peak=.9), 48)
ri = 5.5; T = t(ri); u = T / ri; sr = sum(np.sin(2 * np.pi * np.cumsum(f * (1 + .06 * u ** 2)) / SR + np.sin(2 * np.pi * 5.3 * T + f)) for f in (392, 415.3, 440, 466, 587, 622))[:, None]; put('riser', fade(level(verb(filt(sr, 200, 4500) * (u ** 2.4)[:, None] + filt(noise(ri), 1000, 6000) * (u ** 4)[:, None] * 2, 2, .5), peak=.6), .3, 1.6), 64)
s = 3.6; T = t(s); stg = (sum(np.sin(2 * np.pi * f * T + 2 * np.sin(2 * np.pi * 6.1 * T + f)) for f in (103.8, 146.8, 155.6, 207.7, 220, 311, 329.6, 466, 493.9)) * np.exp(-1.3 * T))[:, None] + filt(noise(s), 40, 300) * np.exp(-3 * T)[:, None] * 6; put('sting', fade(verb(level(stg, peak=.8), 2.6, .5), .004, 1.6), 64)
su = 2.8; T = t(su); put('sub_drop', fade(level(np.sin(2 * np.pi * np.cumsum(70 * np.exp(-.55 * T) + 18) / SR)[:, None] * np.exp(-.5 * T)[:, None]), .01, .8), 48); put('power_down', fade(level((np.sin(2 * np.pi * np.cumsum(120 * np.exp(-1.6 * t(2.2)) + 14) / SR) * np.exp(-1.1 * t(2.2)))[:, None] + .5 * np.pad(load('switch', .72, .2), ((0, int(2.2 * SR) - int(.2 * SR)), (0, 0)))), .001, .5), 48)
put('power_up', fade(level(np.sin(2 * np.pi * np.cumsum(20 + 100 * np.minimum(1, t(1.3) / .8) ** 2) / SR)[:, None] * np.minimum(1, t(1.3) * 3)[:, None] + .1 * h[:int(1.3 * SR)], peak=.5), .01, .3), 48); put('tinnitus', fade(level(tone(6350, 5) + .4 * tone(6361, 5), peak=.12), 1.2, 2.5), 48); put('zap', fade(level(filt(noise(.35), 1500) * (rng.random((int(.35 * SR), 1)) > .6) * np.exp(-9 * t(.35))[:, None] + np.sign(tone(120, .35)) * .3 * np.exp(-14 * t(.35))[:, None], peak=.6), .001, .05))


def enc(it):
    n, (x, k) = it; f = tempfile.mktemp('.wav'); sf.write(f, np.clip(x, -1, 1), SR)
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ar', '32000' if k <= 48 else '44100', '-c:a', 'libmp3lame', '-b:a', f'{k}k', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], capture_output=True, check=True).stdout; os.remove(f); return n, b, len(x) / SR
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); blob = bytearray(); idx = {}
    with ThreadPoolExecutor(4) as p:
        for n, b, d in p.map(enc, O.items()): idx[n] = [len(blob), len(b), round(d, 3)]; blob += b
    open(f'{OUT}/sfx.bin', 'wb').write(blob); json.dump(idx, open(f'{OUT}/sfx.json', 'w'), separators=(',', ':')); print(len(idx), 'sounds', round(len(blob) / 1e6, 2), 'MB', [n for n in idx if n.startswith('step')])
