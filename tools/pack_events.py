#!/usr/bin/env python3
"""Cut, layer and master the impact sounds.   pack_events.py <raw/fs> <assets>

Everything here starts as a field or studio recording: nothing is synthesised. Slowing a recording down makes its source
sound bigger; layering a sharp near blast over a long distant one gives a bang both its crack and its tail.
Sources (all CC0 or US-government public domain), named by freesound.org sound id or NPS file name:
  187767 cannon, US DoD (qubodup)      854478 120 mm mortar, US Army (qubodup)   nri-cannon cannon at Fort McHenry (NPS)
  438536 blasts, 438693 distant explosions, 675609 bombardment, 675740 volcano explosion, 438683 avalanche/rockslide,
  675736 landslide, 438343 + 486263 tree falls, 483287 + 486269 rumbles, 479299 blasts of air, 486275 thunderclap (craigsmith)
  388257 firework salutes (contramundum)   399656 thunder (bajko)   nri-Thunder thunder at Yellowstone (NPS)
  869103 falling pine (ozymandias37)   381645 boulders (AlanCat)   504626 body fall (leonelmail)   210867 fall in dirt (FocusBay)
  770095 footsteps on moss (Vrymaa)    514224 exhausted breathing (skyfarmer)
Raw files are saved as <id>.mp3 from each sound page (freesound.org/s/<id>/) and nps.gov/subjects/sound/gallery.htm.
"""
import subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
SR = 44100; S, D = sys.argv[1:3]; cache = {}

def load(k):
    if k not in cache:
        cache[k] = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'quiet', '-i', f'{S}/{k}.mp3', '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).reshape(-1, 2)
    return cache[k]
def band(x, hp, lp):  # zero-phase, 12 dB/octave
    n = len(x) + SR // 2; f = np.fft.rfftfreq(n, 1 / SR); h = np.ones_like(f)
    if hp: h *= 1 / (1 + (hp / np.maximum(f, 1e-3)) ** 4) ** .5
    if lp: h *= 1 / (1 + (f / lp) ** 4) ** .5
    return np.fft.irfft(np.fft.rfft(x, n, axis=0) * h[:, None], n, axis=0)[:len(x)]
def cut(k, at, dur, rate=1, g=1, delay=0, hp=35, lp=0, fin=.002, fout=.35):
    x = load(k)[int(at * SR):int((at + dur) * SR)].astype(np.float64); x = x / (np.abs(x).max() + 1e-9); n = int(len(x) / rate)
    y = np.stack([np.interp(np.arange(n) * rate, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1); y = band(y, hp, lp)
    t = np.arange(n) / SR; y *= (np.minimum(1, t / fin) * np.minimum(1, (n / SR - t) / (fout * n / SR)) ** 1.5)[:, None]
    return np.concatenate([np.zeros((int(delay * SR), 2)), y * g])
def mix(*ls):
    o = np.zeros((max(map(len, ls)), 2))
    for x in ls: o[:len(x)] += x
    return o
def master(x, drive=2., low=1.6, dec=0, floor=.1):
    """Lift 120-900 Hz, which every speaker can play, then a soft ceiling. The ceiling flattens the natural decay, so dec
    (seconds) puts it back: a bang is the difference between its first moment and what follows."""
    x = x + (low - 1) * band(x, 120, 900); x = np.tanh(x / np.abs(x).max() * drive)
    if dec: x = x * (floor + (1 - floor) * np.exp(-np.maximum(0, np.arange(len(x)) / SR - .06) / dec))[:, None]
    return x / np.abs(x).max() * .94
def loop(x, m=1.5):  # equal-power seam, so the end runs into the start
    k = int(m * SR); t = np.linspace(0, np.pi / 2, k)[:, None]; y = x[:-k].copy(); y[:k] = y[:k] * np.sin(t) + x[-k:] * np.cos(t); return y

C = {
    'blast': lambda: master(mix(cut('187767', .10, 5.9, .60), cut('399656', .10, 8.5, .78, .95), cut('675740', 7.3, 8.6, .80, .95, .03), cut('438536', 33.15, 3.6, .48, .8), cut('486275', .76, 6.4, .66, .8, .10)), 3.4, dec=2.0, floor=.12),
    'heavy0': lambda: master(mix(cut('438536', 56.25, 2.35, .58), cut('187767', .10, 4, .78, .9), cut('438693', 5.9, 6, .92, .7)), 2.8, dec=.62, floor=.045),
    'heavy1': lambda: master(mix(cut('438536', 71.9, 2.4, .50), cut('675609', 13.5, 2.8, .62, .9), cut('438693', 34.35, 5.6, .85, .8)), 2.8, dec=.62, floor=.045),
    'heavy2': lambda: master(mix(cut('187767', 6.3, 3.1, .70), cut('438536', 79.95, 2.4, .66, .9), cut('675609', 17.75, 2.3, .66, .7)), 2.8, dec=.62, floor=.045),
    'heavy3': lambda: master(mix(cut('854478', .0, 1.75, .52), cut('438536', 48.6, 2.4, .56, .95), cut('438693', 14.05, 4.8, .86, .8)), 2.6, dec=.62, floor=.045),
    'small0': lambda: master(mix(cut('438536', 40.8, 2.4, .92), cut('187767', .10, 1.8, 1.05, .6)), 2.4, dec=.34, floor=.03),
    'small1': lambda: master(mix(cut('388257', 8.52, 2.2, .72), cut('438536', 25.1, 2.3, .85, .8)), 2.4, dec=.34, floor=.03),
    'small2': lambda: master(mix(cut('nri-cannon', .12, 2.4, .92), cut('438536', 64.25, 2.4, .78, .8)), 2.4, dec=.34, floor=.03),
    'small3': lambda: master(mix(cut('675609', 10.65, 1.9, .84), cut('854478', 0, 1.75, .82, .8)), 2.4, dec=.34, floor=.03),
    'far0': lambda: master(mix(cut('438693', 14.05, 4.9, .88), cut('675609', 2.05, 2.4, .60, .7, .02, lp=1100)), 2.4, 2.4, dec=1.0, floor=.05),
    'far1': lambda: master(mix(cut('438693', 34.35, 5.6, .92), cut('675609', 33.75, 2.3, .55, .7, .03, lp=900)), 2.4, 2.4, dec=1.0, floor=.05),
    'far2': lambda: master(mix(cut('438693', 81.35, 6, .95), cut('486275', .76, 6, .8, .6, .02, lp=1000)), 2.4, 2.4, dec=1.0, floor=.05),
    'far3': lambda: master(mix(cut('nri-Thunder', 4.6, 8, 1, lp=1200), cut('438693', 28.8, 5.4, .9, .8)), 2.2, 2.4, dec=1.0, floor=.05),
    # falling earth and rock. The top is rolled off: heavy pieces on soft ground, no ticking pebbles
    'rocks0': lambda: master(cut('438683', 1.7, 6.6, .74, hp=60, lp=3200, fin=.25, fout=.6), 1.8, dec=1.8, floor=.04),
    'rocks1': lambda: master(cut('675736', 10.6, 6.2, .70, hp=60, lp=3200, fin=.3, fout=.6), 1.8, dec=1.8, floor=.04),
    'rocks2': lambda: master(mix(cut('381645', .25, 2.8, .55, hp=50, lp=2600, fout=.5), cut('675736', 17.9, 4, .72, .5, hp=60, lp=2600, fin=.2, fout=.7)), 1.8, dec=1.6, floor=.04),
    'dirt0': lambda: master(cut('675736', 17.9, 2.6, .85, hp=70, lp=2800, fin=.06, fout=.85), 1.6, dec=.8, floor=.03),
    'dirt1': lambda: master(cut('438683', 13.0, 2.6, .82, hp=70, lp=2800, fin=.06, fout=.85), 1.6, dec=.8, floor=.03),
    'tree0': lambda: master(cut('438343', 29.7, 4.5, .78, hp=150, lp=4500, fin=.05), 1.8),
    'tree1': lambda: master(cut('869103', 6.55, 3.6, .74, hp=45, lp=4500, fin=.03, fout=.5), 2.4),
    'tree2': lambda: master(cut('486263', 10.6, 3.5, .78, hp=60, lp=4500, fin=.05), 1.8),
    'gale': lambda: master(cut('479299', .75, 6.2, .62, hp=60, lp=6000, fin=.03, fout=.6), 1.8, dec=2.6, floor=.05),
    'fall0': lambda: master(cut('504626', .48, 1.1, .92, hp=40, lp=5000), 1.8), 'fall1': lambda: master(cut('210867', .66, 2.3, .90, hp=40, lp=5000), 1.8),
    'steps': lambda: master(mix(*[cut('770095', a - .06, .42, 1, 1, i * .5, hp=110, lp=6500, fin=.02, fout=.4) for i, a in enumerate((2.40, 2.90, 3.40, 3.85, 4.30, 4.80, 7.75, 9.25))]), 1.1, 1),
    'l_breath': lambda: master(loop(cut('514224', 29.05, 6.1, 1, hp=260, lp=7000, fin=.01, fout=.001), .3), 1.2, 1),
    'l_quake': lambda: master(loop(mix(cut('486269', 87, 21, .9, fout=.001), cut('483287', 1.5, 21, .9, .9, fout=.001)), 2.5), 2.4, 2.2),
    'l_slide': lambda: master(loop(mix(cut('675736', 3, 20, .85, hp=50, lp=3600, fout=.001), cut('438683', 2, 20, .85, .8, hp=50, lp=3600, fout=.001)), 2.5), 1.8),
}
def make(k):
    x = C[k](); mono = k in ('steps', 'l_breath', 'fall0', 'fall1'); a = ['-ac', '1', '-b:a', '64k'] if mono else ['-b:a', '112k']
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', *a, f'{D}/e_{k}.mp3'], input=x.astype(np.float32).tobytes(), check=True); return k, len(x) / SR
if __name__ == '__main__':
    with ThreadPoolExecutor(4) as p: r = list(p.map(make, C))
    print(len(r), 'clips,', round(sum(d for _, d in r)), 's')
