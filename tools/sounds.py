#!/usr/bin/env python3
"""Cuts, cleans, layers and masters the field recordings into the game's sound bank.

    python tools/sounds.py <folder with the source recordings, named by Freesound id> [key ...]

Every source is a CC0 recording from Freesound (list with authors in CREDITS.md). Nothing here is generated: takes are
sliced at their real onsets, hiss is gated, heavy hits get a second real recording underneath for weight, and the result
is levelled and packed into a few MP3 blobs plus src/audio/bank.json (blob, start, length of every take).
Needs numpy, scipy, soundfile and ffmpeg."""
import glob, json, os, re, subprocess, sys
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
import numpy as np, soundfile as sf
from math import gcd
from scipy.signal import butter, sosfilt, sosfiltfilt, resample_poly, resample
from scipy.ndimage import maximum_filter1d, uniform_filter1d

SR = 44100; DIR = sys.argv[1]; ONLY = set(sys.argv[2:]); ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); used = set(); cache = {}
db = lambda d: 10 ** (d / 20)

def src(i):
    """Loudest channel of a recording at 44.1 kHz."""
    if i in cache: return cache[i]
    used.add(i); p = (glob.glob(f'{DIR}/{i}.*') or [f'missing {i}'])[0]; x, sr = sf.read(p, always_2d=True); x = x[:, int((x ** 2).sum(0).argmax())].astype(np.float64)
    if sr != SR: g = gcd(sr, SR); x = resample_poly(x, SR // g, sr // g)
    x = sosfiltfilt(butter(2, 22, 'hp', fs=SR, output='sos'), x - x.mean()); cache[i] = x / (np.abs(x).max() + 1e-9); return cache[i]
def air(x, f, d): return x + hp(x, f, 1) * (db(d) - 1)                            # presence shelf
def decay(x, t): return x * np.exp(-np.arange(len(x)) / SR / t)
def punch(x, th=.33, far=.05):
    """Drops shuffling before the first real contact, so that sound and picture meet."""
    e = env(x, 88); k = int(np.nonzero(e > e.max() * th)[0][0])
    if k * 88 < far * SR: return x
    j = k
    while j > 0 and e[j - 1] > e[k] * .2 and k - j < 12: j -= 1
    return fade(x[max(0, j * 88 - 60):], .0015, .03)
def env(x, w=132): n = max(1, len(x) // w); return np.sqrt((x[:n * w].reshape(n, w) ** 2).mean(1) + 1e-14)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'hp', fs=SR, output='sos'), x)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'lp', fs=SR, output='sos'), x)
def rate(x, r): return resample(x, max(8, int(len(x) / r)))                     # slower = bigger
def fade(x, a=.0015, b=.04):
    x = x.copy(); n = min(len(x) // 2, int(a * SR)); m = min(len(x) // 2, int(b * SR))
    if n: x[:n] *= np.linspace(0, 1, n)
    if m: x[-m:] *= np.linspace(1, 0, m) ** 1.5
    return x
def clean(x, ref=None, k=1.5, floor=.06):
    """Spectral gate; the noise print is the quietest tenth of the recording itself."""
    N, H = 1024, 256; w = np.hanning(N + 1)[:-1]; pad = np.pad(x, (N, N + H)); F = np.lib.stride_tricks.sliding_window_view(pad, N)[::H] * w; X = np.fft.rfft(F)
    r = np.pad(x if ref is None else ref, (N, N)); R = np.abs(np.fft.rfft(np.lib.stride_tricks.sliding_window_view(r, N)[::H * 2] * w)); e = R.sum(1); q = R[e <= np.quantile(e, .12)]; n = np.sqrt((q ** 2).mean(0)) + 1e-9
    G = np.clip(1 - (k * n / (np.abs(X) + 1e-9)) ** 2, 0, 1) ** .5; G = np.maximum(floor, uniform_filter1d(uniform_filter1d(G, 5, 1), 3, 0)); Y = np.fft.irfft(X * G, N) * w; o = np.zeros(len(pad)); s = np.zeros(len(pad))
    for j in range(len(Y)): o[j * H:j * H + N] += Y[j]; s[j * H:j * H + N] += w * w
    return (o / np.maximum(s, 1e-3))[N:N + len(x)]
def onset(x, t, back=.08, fwd=.10):
    """Exact start of the hit near t."""
    a = max(0, int((t - back) * SR)); e = env(x[a:int((t + fwd) * SR)], 44); pk = e.argmax(); th = e[pk] * .14; j = pk
    while j > 0 and e[j - 1] > th: j -= 1
    return max(0, a + j * 44 - 90)
def tail(x, d=-46):
    """Cut where the sound has died away."""
    e = env(x, 441); m = e.max() * db(d); k = np.nonzero(e > m)[0]; return x[:min(len(x), (k[-1] + 3) * 441)] if len(k) else x
def ev(i, t, dur, cl=0, r=1, b=.05): x = src(i); a = onset(x, t); y = x[a:a + int(dur * SR)]; y = clean(y, x, cl) if cl else y; y = fade(tail(y), b=b); return rate(y, r) if r != 1 else y
def whole(i, a=0, b=None, cl=0, r=1, fb=.05): x = src(i); y = x[int(a * SR):None if b is None else int(b * SR)]; y = clean(y, x, cl) if cl else y; y = fade(tail(y), .003, fb); return rate(y, r) if r != 1 else y
def best(i, n, dur, gap=.25, cl=0, quiet=.35, r=1, lo=-20, a=0, z=1e9, b=.05):
    """The n strongest well separated hits of a recording."""
    x = src(i); e = env(x, 220); pk = np.abs(x).max(); c = []
    for j in np.argsort(-e):
        t = j * 220 / SR
        if e[j] < pk * db(lo) or len(c) >= n: break
        if t < a or t > z or any(abs(t - u) < gap for u in c): continue
        p = e[max(0, j - 30):max(1, j - 9)]
        if len(p) and p.max() > quiet * e[j]: continue
        c.append(t)
    return [ev(i, t, dur, cl, r, b) for t in sorted(c)]
def lay(*L):
    """Mix layers (signal, gain[, delay]); each is levelled by its own peak first."""
    L = [(l[0] / (np.abs(l[0]).max() + 1e-9), l[1], int((l[2] if len(l) > 2 else 0) * SR)) for l in L if len(l[0])]; o = np.zeros(max(len(x) + d for x, _, d in L))
    for x, g, d in L: o[d:d + len(x)] += x * g
    return o
def limit(x, c=.96): g = np.minimum(1, c / np.maximum(maximum_filter1d(np.abs(x), 133), 1e-9)); return x * uniform_filter1d(np.minimum(g, 1), 89) if g.min() < 1 else x
def loud(x, w=2205): y = hp(x, 70, 1); return 10 * np.log10(max(uniform_filter1d(y * y, min(w, len(y) or 1)).max(), 1e-12))
def master(x, lv, dr=1.0):
    x = x / (np.abs(x).max() + 1e-9); x = np.tanh(x * dr) / np.tanh(dr) if dr > 0 else x; x = x * db(lv - loud(x)); x = np.where(np.abs(x) > .7, np.sign(x) * (.7 + .3 * np.tanh((np.abs(x) - .7) / .3)), x); return np.clip(limit(x), -.985, .985)
def loop(x, L, X=.6):
    """Equal power crossfade of the end into the start; 60 ms of wrap on both sides so that no codec edge is audible."""
    n, m = int(L * SR), int(X * SR); x = x[:n + m]; n = len(x) - m; w = np.sin(np.linspace(0, np.pi / 2, m)); y = x[:n].copy(); y[:m] = x[:m] * w + x[n:n + m] * w[::-1]; k = int(.06 * SR); return np.concatenate([y[-k:], y, y[:k]])
def even(x, w=1.2, a=.7): e = np.sqrt(uniform_filter1d(x * x, int(w * SR)) + 1e-9); return x * (np.median(e) / e) ** a      # steadier level for loops

# ---- real low end ---------------------------------------------------------------------------------------------------------
SUB = lambda i=0, r=1, d=.9: fade(rate(whole([569409, 569408, 569407, 569410, 369109, 369079, 369096, 369115][i % 8], 0, 2.5), r)[:int(d * SR)], .001, .25)
CRK = lambda i=0: fade(hp([ev(148836, .45, .22), ev(569309, .13, .25), ev(67470, .0, .3), ev(159706, .23, .2)][i % 4], 900), .0005, .12)
STONE = [569500, 569501, 569502, 569503, 569504, 569505, 569506, 569507, 569508, 569509, 569510]; GRAVEL = [569734, 569735, 569736, 569737, 569739, 569740, 569741, 569742, 569744, 569745, 569746]
WIN = [173557, 173558, 173559, 173560, 173576, 173577, 173579, 173580, 173581, 173585, 173592, 173593, 173594, 173595, 173600, 173601, 173602, 173604, 173605, 173606, 173607, 173608, 173609, 173610, 173611, 173613, 173614, 173619, 173621, 173623]

B = {}; LV = {}
def take(key, lv=-11, dr=1.0, blob='hit'):
    def f(fn): B[key] = (fn, lv, dr, blob); return fn
    return f
# ---- stone -----------------------------------------------------------------------------------------------------------------
@take('stone_s', -13)
def _(): return [ev(504389, .02, .4), ev(504388, .02, .4)] + [hp(ev(i, .05, .35), 90) for i in (544387, 544389, 544390, 544392)] + best(576103, 3, .22, .12) + best(569735, 2, .25, .15) + [rate(x, 1.25) for x in best(475283, 4, .3, .3)]
@take('stone_m', -11, 1.3)
def _(): return [fade(tail(whole(i), -40), .0015, .1) for i in STONE] + [lay((a, 1), (SUB(k, 1.5, .25), .35)) for k, a in enumerate(best(475283, 5, .5, .3))]
@take('stone_l', -9, 1.8)
def _():
    a = [ev(452579, .15, 1.2), ev(483404, .74, .9, 1), ev(483404, 6.9, .9, 1), ev(321478, .45, .5), *[ev(438323, t, 1.1, 1.6) for t in (1.58, 7.35, 8.69, 13.29, 26.31, 29.23)]]; s = [rate(whole(i), .82) for i in (569497, 569498, 569499, 569507, 569509, 569510)]
    return [air(lay((x, 1), (s[k % 6], .85), (SUB(k, 1.3, .6), .5)), 1800, 5) for k, x in enumerate(a)]
@take('slab', -7, 2.2, 'big')
def _():
    d = [ev(554148, .03, 2.6), ev(554148, 8.02, 2.6), whole(567249, 0, 3.6), ev(550342, 15.29, 3.4), ev(560510, 3.02, 2.6), ev(560510, 8.04, 2.6), whole(540913, .95, 2.5)]; h = [ev(438323, t, 1.2, 1.6, .7) for t in (8.69, 13.29, 7.35, 1.58)]
    return [lay((air(rate(x, .84), 1500, 5), 1), (air(h[k % 4], 1500, 5), .9), (rate(whole(STONE[k]), .68), .9), (SUB(k, .72, 1.6), .7), (ev(569499, .05, 1.5, 0, .8), .6, .07)) for k, x in enumerate(d)]
@take('rubble', -13, 1.2)
def _(): return [ev(550342, .43, 2.6), ev(550342, 5.08, 3), ev(550342, 10.27, 3), ev(554148, 1, 1.6), ev(554148, 4.63, 2), whole(521956, 0, 3.6), whole(521955, 0, 2.8, 1), whole(569746, .2, 2.6), whole(569745, .3, 3.2), whole(569737, 1.1, 3.8), whole(576103), whole(576106, 0, 3)]
@take('dustfall', -17)
def _(): return [whole(i, 0, 3.4, .8) for i in (569734, 569739, 569741, 569742, 569736)]
@take('crack', -10, 1.6)
def _():
    w = [ev(164472, .17, .4, 0, .62), ev(144890, 1.1, .6, 0, .55), ev(354095, .15, .9, 0, .6), ev(567053, .06, .9, 0, .7)]; b = [ev(i, t, .5) for i, t in ((522400, .02), (522401, .04), (522403, .11))]
    return [lay((rate(whole(STONE[k]), .68), 1), (w[k % 4], .8), (hp(b[k % 3], 120), .6), (SUB(k + 4, 1.3, .4), .3)) for k in range(9)]
@take('sledge', -7.5, 2.0, 'near')
def _():
    s = best(88650, 11, .8, .5, 1.2, lo=-26); d = [whole(i) for i in (569497, 569498, 569499, 569500, 569503, 569504, 569507, 569509, 569510, 569505, 569508)]
    return [air(lay((hp(x, 70), 1), (d[k], .95, .003), (SUB(k, 1.35, .4), .45)), 1800, 6) for k, x in enumerate(s)]
@take('plaster', -13)
def _(): return [air(ev(452560, t, .5, 1, 1.05), 1500, 6) for t in (2.73, 5.06, 14.69, 21.77, 26.02, 45.87)]
@take('plaster_b', -12, 1.3)
def _():
    p = [ev(452560, t, .7, 1, .9) for t in (.28, 12.3, 17.35, 62.28, 64.92, 29.29)]; g = [521955, 569744, 569739, 569746, 521956, 569734]
    return [lay((x, .9), (lp(whole(g[k], 0, 1.7), 7000), .7, .03), (whole(STONE[k + 2]), .3)) for k, x in enumerate(p)]
@take('earth', -12)
def _(): return [ev(483405, .02, .7), ev(483405, .4, .6), ev(452579, 2.18, .8), lay((ev(483405, .02, .7), .8), (ev(569744, .13, .8), .5))]
# ---- wood ------------------------------------------------------------------------------------------------------------------
@take('wood_s', -14)
def _(): return [whole(i, 0, .8) for i in (568419, 568420, 569715, 569718, 569710, 569716)] + best(568409, 1, .4) + best(537435, 2, .4, .2) + best(537434, 1, .4)
@take('wood_m', -12, 1.2)
def _(): return [whole(i) for i in (569706, 569707, 569709, 569711, 569712, 569713, 569714, 569717, 569719, 569720, 569721)] + [whole(568416, .2), whole(568417, .15), whole(349266, .33)]
@take('wood_l', -9.5, 1.7)
def _():
    a = [ev(438309, 6.24, 1, 1.3), ev(438309, 18.9, 1, 1.3), ev(438310, 23.75, .9, 1.3), ev(438310, 31.03, .9, 1.3), ev(438310, 38.31, 1, 1.3), whole(568421, .2), ev(349267, .5, .9), ev(434146, .05, .6)]; b = [569712, 569707, 569719, 569711, 569713, 569717, 569720, 569709]
    return [air(lay((x, 1), (rate(punch(whole(b[k])), .82), .8), (SUB(k, 1.5, .35), .35)), 1500, 5) for k, x in enumerate(a)]
@take('wbreak_s', -12, 1.3)
def _(): return [whole(i) for i in (569458, 569459, 569460, 569461, 569462, 569463)] + [ev(164472, .17, .4), ev(144890, 1.1, .5)] + best(540230, 3, .35, .5, .8) + [ev(567053, .06, .9)]
@take('wbreak_l', -9.5, 1.7)
def _():
    o = [ev(481936, t, 1, 1.4) for t in (13.57, 31.37, 52.95, 37.61)] + [ev(481881, 4.96, 1, 1.2), ev(438331, 8.49, 1, 1.3), ev(438331, 2.85, 1, 1.3), ev(438322, .45, 1.6, 1.3), ev(66772, .06, 1.3)]; m = [whole(i) for i in (569686, 569687, 569688, 569689, 569690, 569692, 569693, 569694, 569691)]
    return [lay((x, .85), (m[k], .95), (SUB(k + 4, 1.5, .3), .35)) for k, x in enumerate(o)]
@take('creak', -16)
def _(): return [whole(590150), whole(483356, 1.6, 4, 1), whole(483356, 5.3, 8, 1), whole(483356, 8.2, 11, 1), whole(438351, 2.8, 5.4, 1.4), whole(438355, 1.4, 4.2, 1.4), whole(475332, 3.2, 4.6), whole(504059), whole(504082)]
@take('scrape', -15)
def _(): return [whole(i) for i in (569696, 569698, 569704, 569701)] + [whole(95001), whole(578487, .5, 2)]
# ---- glass, ceramic -----------------------------------------------------------------------------------------------------------
@take('glass_s', -15)
def _(): return [punch(whole(521344)), punch(whole(521347)), punch(whole(521348))] + best(521343, 3, .5, .3) + [ev(447669, .08, .5), ev(173592, 2.31, .5), ev(173602, 1.77, .5), ev(173576, 1.03, .4)]
@take('glass_b', -10.5, 1.3, 'near')
def _(): return [ev(i, .05, 2.2, b=.25) for i in (173557, 173558, 173559, 173560, 173576, 173579, 173585, 173594, 173601, 173605, 173608, 173613, 173621, 173623)] + [whole(522311, .05, 2), whole(587927)]
@take('glass_l', -8.5, 1.6, 'near')
def _():
    h = [ev(487139, 8.58, 1.2, 1.2), ev(487139, 12.66, 1.2, 1.2), ev(438324, 9.82, .8, 1.2), ev(613311, .03, 1.8), ev(531733, 1.13, 2.6)]; w = [(173560, 173595), (173600, 173613), (173559, 173621), (173558, 173614), (173623, 173619)]
    return [lay((x, .8), (ev(w[k][0], .03, 3, 0, .9, .4), .9), (ev(w[k][1], .03, 3.2, 0, .95, .4), .7, .09), (SUB(k + 4, 1.5, .25), .3)) for k, x in enumerate(h)]
@take('ceram_s', -15)
def _(): return [ev(565639, .03, .4), ev(565639, .35, .6), ev(454848, .28, .5), *[ev(i, t, .35, 0, 1.2) for i, t in ((565641, .05), (128259, .01), (471153, .29))]] + best(378923, 2, .4, .4) + best(626215, 2, .4, .4)
@take('ceram_b', -10.5, 1.3)
def _(): return [whole(565642), whole(565641), whole(565640), whole(128257), whole(128259), ev(164857, .38, 1.4), ev(194682, .42, 1.8), ev(194683, .19, 1.8), ev(471153, .29, 1.6), ev(632337, 1.19, 1.3)] + best(186363, 3, 1.3, .9)
# ---- metal -----------------------------------------------------------------------------------------------------------------
@take('metal_s', -14)
def _(): return [whole(478675, 0, .9), whole(478676, 0, .8), whole(478677, 0, .9), ev(426847, .69, .8), ev(426847, 4.02, .8), ev(426848, 9.75, .8)] + best(524320, 3, .7, .5) + best(104373, 3, .5, .3)
@take('metal_m', -11.5, 1.3)
def _(): return [ev(426849, 3.69, 1.5), ev(426849, 18.12, 1.5), ev(426849, 10.95, 1.5), ev(452582, 5.88, 1.2), ev(452582, 19.52, 1.2), ev(245714, .2, 1.8), ev(369633, .86, 1.6), ev(104352, .54, 1.6), ev(340583, 1.95, .9), ev(340583, 3.96, .9), ev(438327, 3.6, 1.2, 1.2)]
@take('metal_l', -8.5, 1.9)
def _():
    a = [(570007, 3), (570008, 3), (570010, 3), (570006, 2.5), (569555, 2.5)]; b = [ev(340632, .25, 1.4), ev(519000, .14, 1.6), ev(475221, .02, 1.1), ev(245714, .2, 1.8, 0, .8), ev(487143, 9.15, 2.2, 1.3)]; c = [ev(426849, 3.69, 1.5, 0, .7), ev(104352, .54, 1.6, 0, .8), ev(522508, .02, 1.5, 0, .7), ev(452582, 5.88, 1.2, 0, .7), ev(522509, .04, 1.5, 0, .7)]
    return [air(lay((hp(ev(i, .05, d, b=.5), 110), .55), (b[k], 1), (c[k], .8, .006), (SUB(k, 1, .5), .2)), 1200, 6) for k, (i, d) in enumerate(a)] + [lay((ev(487143, 16.61, 2.6, 1.3), 1), (c[1], .6), (c[0], .5, .2), (SUB(1, .9, .7), .5))]
@take('tin', -13)
def _(): return best(340494, 4, .6, .3) + best(476121, 3, .9, 1) + best(522925, 2, .8, .6)
@take('groan', -14, 1.3, 'big')
def _(): return [whole(543675, 0, 3, 0, .62), whole(455322, 0, 2.6, 0, .55), whole(455322, 2.4, 5.6, 0, .62), whole(489442, 2, 5.5, 1, .62), whole(489442, 14, 17, 1, .6), whole(438356, 3, 7, 1.4, .7), whole(476123, 30, 32.6, 1, .55)]
# ---- soft things ---------------------------------------------------------------------------------------------------------------
@take('plastic', -14)
def _(): return best(523287, 3, .5, .5) + best(475209, 4, .4, .4) + best(570688, 4, .6, .5)
@take('cloth', -14)
def _(): return best(486394, 3, .5, .6) + best(486395, 2, .5, .6) + best(486396, 2, .5, .6) + best(523293, 2, .4, .6)
@take('paper', -17)
def _(): return [whole(389465, 0, 1.2), whole(390877, 0, 1.2), whole(398897, 0, 1), whole(378397, 0, 1.2)]
# ---- explosions ------------------------------------------------------------------------------------------------------------------
@take('boom', -4.5, 2.6, 'big')
def _():
    near = ev(530162, 0, 4.6, b=1.5); top = hp(near, 1300); O = [(483286, 8.82, 4.2), (438526, 4.3, 5), (483286, 16.1, 5), (438516, 24.82, 4.6), (483286, 28.88, 4.8)]; xt = [.02, 3.02, 8.04]
    o = [lay((near, 1), (ev(182431, 0, 2.4, 0, .75), .8), (CRK(0), .7), (SUB(0, .55, 2.2), .7))]
    for k, (i, t, d) in enumerate(O): o.append(air(lay((ev(i, t, d, 1.3, .92, 1.2), 1), (top, .8), (CRK(k + 1), .9), (ev(560510, xt[k % 3], 1.4, 0, .8), .8), (SUB(k, .5, 2.4), .55)), 1400, 7))
    return [decay(x, 1.7) for x in o]
@take('boom_far', -8, 1.5, 'big')
def _(): return [decay(x, 1.9) for x in (lp(ev(530163, 0, 5, b=2), 2600), ev(438538, 47.98, 5, 1.2, 1, 2), ev(438693, 78.71, 5, 1.2, 1, 2), lp(ev(268556, .01, 4, b=1), 2200), ev(438538, 36.77, 5, 1.2, 1, 2))]
@take('boom_deb', -12, 1.3, 'big')
def _(): return [whole(530163, 1.1, 8, 0, 1, 1.5), whole(550342, 15.2, 21.5, 0, .9, 1.5), ev(438527, 8.54, 4, 1.2, 1, 1), lay((whole(554148, 4, 7.5), 1), (whole(567249), .8, .6), (whole(569737), .5, .3)), lay((whole(569735), .7), (whole(521956), .8, .2), (whole(550342, 5, 9), .8, .5))]
# ---- guns, tools -------------------------------------------------------------------------------------------------------------------
@take('shot', -5.5, 2.4, 'near')
def _():
    a = [(438567, 29.45), (438567, 33.83), (438567, 13.47), (438576, 35.14), (438567, 4.95)]; n = [ev(522285, .01, 2.4, b=.8), ev(522282, .01, 1.8, b=.8), ev(522284, .02, 1.8, b=.8), ev(522484, .02, 1.6, b=.8), ev(569309, .13, 1.4, b=.5)]
    return [lay((n[k], 1), (ev(i, t, 1.8, 1.3, 1, .7), .7), (CRK(k), .7), (ev(159706, .23, 1.5), .45)) for k, (i, t) in enumerate(a)]
@take('pump', -12)
def _(): return [whole(613801), whole(522485, .3, 1.4), whole(522492, .25, 1.4)]
@take('shell', -17)
def _(): return [punch(whole(620929, 0, 1.2), .3), punch(whole(522294, 0, 1.2), .3), punch(whole(522295, 0, 1.2), .3), punch(whole(522513, 0, 1.2), .3)]
@take('load', -14)
def _(): return [ev(522283, 1.82, .6), ev(522288, .5, .7), ev(522286, 2.36, .7)]
@take('swing', -19)
def _(): return [hp(whole(i, 0, .8), 160, 3) for i in (485246, 485245, 485244, 485247, 485248, 485249, 485250)]
@take('molotov', -9, 1.4, 'near')
def _():
    g = [ev(401619, .05, 1.4), ev(164542, .8, 1.4), ev(531733, 1.13, 1.6)]; f = [ev(586496, .07, 2.6), ev(181579, .11, 3.2, b=1), ev(586496, 1.08, 2.4)]
    return [lay((g[k], 1.1), (hp(f[k], 60), .75, .07), (ev(547855, .89, 1.1), .3, .05)) for k in range(3)]
@take('ignite', -14)
def _(): return [hp(ev(547855, .89, 1.1), 60), hp(ev(586496, 1.08, 2), 60), hp(ev(181579, .11, 2.4, b=1), 60)]
@take('pellet', -11, 1.3)
def _(): return [air(hp(ev(i, t, .7), 90), 1500, 4) for i, t in ((522400, .02), (522401, .04), (522403, .11), (522547, .05), (522550, .06))]
@take('ping', -14)
def _(): return [ev(522506, .03, .9), ev(522507, .09, .8), ev(522508, .02, .9), ev(522509, .04, .9)]
@take('beep', -18)
def _(): x = src(369880); a = int(.02 * SR); return [fade(x[onset(x, .3, .3, .5):][:int(.09 * SR)], .002, .01)]
@take('pin', -17)
def _(): return [ev(475195, t, .4) for t in (3.02, 5.03, 8.02)]
@take('match', -18)
def _(): return [whole(423809, 0, 1.6), whole(423811, 0, 1.6), whole(398448, 0, 1.4)]
@take('spark', -13)
def _(): return [whole(499690, 16.5, 17.6), whole(499690, 2, 3.2), whole(393066, 6.2, 7.2), whole(393066, 9.6, 10.6), whole(499690, 30, 31), whole(499690, 44, 45)]
@take('click', -18)
def _(): return [hp(ev(383843, t, .35), 120) for t in (5.9, 11.46, 15.13)] + [hp(ev(249931, .71, .3), 120), hp(ev(518809, .25, .35), 120)]
@take('latch', -15)
def _(): return [whole(480894, 0, .5), whole(523619, 0, .6), ev(438443, 7.57, .6, 1.3)]
@take('slam', -9, 1.6)
def _(): return [air(lay((ev(522922, .15, 1.6), 1), (ev(438443, 5.95, 1.2, 1.3), .6)), 1000, 4), ev(438443, 5.95, 1.4, 1.3), ev(438443, .56, 1.4, 1.3), lay((ev(48980, .05, 1.5), .8), (ev(438443, .56, 1, 1.3), .7))]
@take('hinge', -18)
def _(): return [whole(451818, 10.9, 12.8, 1), whole(451818, 14.4, 16.2, 1), whole(451818, 20.4, 22, 1), whole(504059), whole(455322, 2.6, 4.6)]
@take('bell', -14)
def _(): return [whole(167620, 0, 2.4, 1)]
# ---- steps --------------------------------------------------------------------------------------------------------------------
@take('step_hard', -16)
def _(): return best(476112, 9, .32, .6, quiet=.5)
@take('step_tile', -16)
def _(): return [air(x, 2000, 5) for x in best(475603, 8, .3, .4, quiet=.6)]
@take('step_grass', -19)
def _(): return [lp(whole(i), 3200) for i in (504244, 504305, 504378, 504327, 504329, 504309)]
@take('step_wood', -16)
def _(): return best(475602, 6, .34, .6, quiet=.5) + best(523288, 4, .34, .6, quiet=.5)
@take('step_rubble', -14)
def _():
    h = best(476112, 7, .3, .6, quiet=.5); g = [whole(i) for i in (504244, 504305, 504378, 504327, 504329, 504309)]; d = [whole(i, a, a + .5) for i, a in ((569734, .5), (569739, .6), (569744, .1), (569746, .3), (569745, .8), (569742, .3))]
    return [lay((g[k % 6], 1), (rate(d[(k * 5) % 6], 1 - .03 * k), .4, .02), (h[k % 7], .35)) for k in range(9)]
@take('step_glass', -14)
def _(): return best(576448, 8, .45, .6, quiet=.7)
@take('step_metal', -15)
def _(): return [ev(570009, .05, .6), *best(561043, 3, .5, .8, quiet=.6)]
@take('step_soft', -17)
def _(): return best(486396, 4, .3, .6, quiet=.6, r=1.2) + best(486395, 3, .3, .6, quiet=.6, r=1.2)
# ---- loops ----------------------------------------------------------------------------------------------------------------------
@take('~fire', -22, .8, 'loop')
def _(): a = even(clean(src(418274)[:int(16 * SR)], src(418274), .7)); b = even(clean(src(483318)[int(4 * SR):int(20 * SR)], src(483318), .5)); return [loop(air(hp(lay((a, 1), (b, .7)), 110, 1), 1000, 5), 13)]
@take('~blaze', -20, 1, 'loop')
def _(): a = even(src(387924)[int(8.5 * SR):int(19.5 * SR)]); b = even(clean(src(483318)[int(34 * SR):int(45 * SR)], src(483318), .5)); c = even(src(410404)[:len(a)]); return [loop(air(hp(lay((a, 1), (b, .9), (hp(c, 1500), .6)), 90, 1), 900, 7), 10)]
@take('~avalanche', -14, 1.6, 'loop')
def _():
    L = int(11.5 * SR); o = np.zeros(L); rng = np.random.default_rng(4); S = [whole(i) for i in STONE + [569497, 569498, 569499]] + [whole(i) for i in GRAVEL] + [ev(554148, .03, 2), ev(554148, 8.02, 2), whole(567249), whole(521956), ev(550342, 15.29, 4), whole(540913)]
    for k in range(190):       # a real pile of overlapping stone recordings, no two at the same speed
        x = S[int(rng.integers(len(S)))]; x = rate(x / np.abs(x).max(), float(rng.uniform(.5, 1.15))); a = int(rng.integers(L)); m = min(len(x), L - a); g = rng.uniform(.25, 1); o[a:a + m] += x[:m] * g; r = len(x) - m; o[:max(0, r)] += x[m:][:L] * g if r > 0 else 0
    low = clean(src(438681)[int(9 * SR):int(9 * SR) + L], src(438681), .6); return [loop(lay((even(o, .5, .6), 1), (even(low), .8)), 10.5)]
@take('~rumble', -16, 1.6, 'loop')
def _(): a = src(546997); a = a[:int(12 * SR)]; b = clean(src(438688)[int(112 * SR):int(112 * SR) + len(a)], src(438688), .6); return [loop(lay((even(a), 1), (even(b), 1)), min(10.5, len(a) / SR - .8))]
@take('~wind', -24, .8, 'loop')
def _(): a = even(hp(src(182904)[int(1 * SR):int(19 * SR)], 80), 3, .35); return [loop(a, min(16, len(a) / SR - 1.2), 1)]
@take('~draft', -24, .8, 'loop')
def _(): a = even(hp(src(464730)[int(20 * SR):int(33 * SR)], 110), 3, .3); return [loop(a, 11, 1)]
@take('~night', -30, .8, 'loop')
def _(): a = even(src(344573)[:int(20 * SR)], 2, .5); return [loop(a, min(17, len(a) / SR - 1.2), 1)]
@take('~spray', -18, 1, 'loop')
def _(): return [loop(even(hp(src(383713)[int(8.2 * SR):int(15 * SR)], 1100), .5, .9), 5.4)]
@take('~hose', -18, 1, 'loop')
def _(): return [loop(even(src(383713)[int(3.6 * SR):int(13 * SR)], .8, .8), 7.5)]
@take('~hum', -28, .8, 'loop')
def _(): return [loop(even(src(433860)[int(2 * SR):int(10 * SR)], 1, .8), 6)]
@take('~buzz', -22, .8, 'loop')
def _(): return [loop(even(src(495710)[int(3 * SR):int(8 * SR)], 1, .8), 4)]
@take('~drill', -13, 1.5, 'loop')
def _(): return [loop(even(src(340517)[int(.5 * SR):int(2.7 * SR)], .25, .8), 1.8, .25)]
@take('~drill2', -14, 1.5, 'loop')
def _(): return [loop(even(src(340518)[int(.6 * SR):int(3.1 * SR)], .25, .8), 2, .3)]
@take('~drag_stone', -16, 1.2, 'loop')
def _(): return [loop(even(src(578489)[int(1.5 * SR):int(8.5 * SR)], .5, .7), 5.5)]
@take('~drag_wood', -18, 1.2, 'loop')
def _(): a = np.concatenate([fade(tail(src(i)), .05, .05) for i in (569696, 569703, 569702, 569701, 569695, 569697)]); return [loop(even(a, .3, .8), min(4, len(a) / SR - .5), .3)]
@take('~drag_metal', -18, 1.2, 'loop')
def _(): return [loop(even(src(340608)[int(.3 * SR):int(3.4 * SR)], .4, .8), 2.5, .4)]
@take('~alarm', -16, 1, 'loop')
def _(): return [loop(even(src(185474)[int(1 * SR):int(13 * SR)], 2, .4), 10)]

# ---- rooms: measured impulse responses, two different measurements of the same kind of space as left and right ------------------------
def rir(i, L, r=1, f0=60):
    x = src(i); x = hp(x, f0); p = int(np.abs(x).argmax()); x = x[max(0, p + int(.0012 * SR)):][:int(L * SR)]; x = rate(x, r) if r != 1 else x; return fade(np.pad(x, (0, max(0, int(L * SR) - len(x))))[:int(L * SR)], .0008, L * .35)
def sweep(i, L):
    """Stairwell sweep recordings: divide by the original sweep to get the response of the stairwell itself."""
    x, e = src(i), src(174085); n = 1 << int(np.ceil(np.log2(len(x) + len(e)))); E = np.fft.rfft(e, n); X = np.fft.rfft(x, n); h = np.fft.irfft(X * np.conj(E) / (np.abs(E) ** 2 + np.abs(E).max() ** 2 * 1e-5), n); p = int(np.abs(h).argmax()); h = np.roll(h, -p)[int(.0012 * SR):][:int(L * SR)]; return fade(hp(h, 70), .0008, L * .4)
def rooms():
    U = lambda x: x / (np.sqrt((x ** 2).sum()) + 1e-9); mixd = lambda a, b, g: U(a) + U(b) * g
    return {'small': (rir(585742, .7), rir(192337, .7)), 'room': (rir(585743, .9), rir(394652, .9)), 'bare': (mixd(rir(585740, 1.3), rir(252847, 1.3), .7), mixd(rir(394652, 1.3, .85), rir(252846, 1.3), .7)), 'stair': (sweep(174083, 2.6), sweep(174082, 2.6)), 'out': (mixd(rir(558822, 2.8), rir(568095, 2.8, 1, 150), .35), mixd(rir(558823, 2.8), rir(568095, 2.8, .93, 150), .35))}

PUNCH = re.compile('^(stone|wood|wbreak|slab|crack|sledge|plaster|glass_s|ceram|metal|tin|plastic|cloth|slam|latch|step|shell|pump)')
def render(key):
    fn, lv, dr, blob = B[key]; T = [x for x in fn() if len(x) > 800]; T = [punch(x, .6 if key in ('wbreak_l', 'wood_m') else .33) for x in T] if PUNCH.match(key) else T; return key, [master(x, lv + (6 if key[0] == '~' else 0), dr).astype(np.float32) for x in T], used

if __name__ == '__main__':
    os.makedirs(f'{ROOT}/assets/sounds', exist_ok=True); tmp = os.environ.get('TMPDIR', '/tmp'); blobs = {}; idx = {}; keys = [k for k in B if not ONLY or k in ONLY]
    with ProcessPoolExecutor(4) as ex: R = {k: (T, u) for k, T, u in ex.map(render, sorted(keys, key=lambda k: k not in ('~avalanche', '~rumble', 'boom', 'glass_l')))}
    for key in keys:
        T, u = R[key]; used |= u; blob = B[key][3]; print(f'{key:12} {len(T):3} takes {sum(map(len, T)) / SR:6.1f} s  peak {max(np.abs(t).max() for t in T):.2f}  loud {np.mean([loud(t) for t in T]):.1f} dB', flush=True)
        y = blobs.setdefault(blob, [np.zeros(int(.3 * SR))]); pos = sum(map(len, y)); idx[key] = []
        for t in T: idx[key].append([blob, round(pos / SR, 5), round(len(t) / SR, 5)]); g = np.zeros(int(.05 * SR)); y += [t, g]; pos += len(t) + len(g)
    if ONLY: sys.exit()
    n = np.arange(int(.006 * SR)) / SR; mark = np.sin(2 * np.pi * 2500 * n) * np.hanning(len(n)) * .8
    def pack(b, y, q):
        y = np.concatenate([y, np.zeros((int(.2 * SR),) + y.shape[1:])]); a = int(.1 * SR); y[a:a + len(mark)] = mark if y.ndim == 1 else mark[:, None]      # locates the start whatever delay a decoder adds
        sf.write(f'{tmp}/{b}.wav', y.astype(np.float32), SR, subtype='FLOAT'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{tmp}/{b}.wav', '-c:a', 'libmp3lame', '-q:a', str(q), '-map_metadata', '-1', f'{ROOT}/assets/sounds/{b}.mp3'], check=True)
        return f"{b} {len(y) / SR:.1f} s {os.path.getsize(f'{ROOT}/assets/sounds/{b}.mp3') / 1e6:.2f} MB"
    Y = [np.zeros((int(.3 * SR), 2))]; pos = len(Y[0]); idx['@'] = {}
    for k, (l, r) in rooms().items():
        h = np.stack([l / np.sqrt((l ** 2).sum()), r / np.sqrt((r ** 2).sum())], 1); h *= .8 / np.abs(h).max(); idx['@'][k] = ['ir', round(pos / SR, 5), round(len(h) / SR, 5)]; Y += [h, np.zeros((int(.05 * SR), 2))]; pos += len(h) + int(.05 * SR)
    Q = {'hit': 6, 'near': 5, 'big': 7, 'loop': 7}
    with ThreadPoolExecutor(5) as ex: [print(l) for l in ex.map(lambda a: pack(*a), [(b, np.concatenate(y), Q[b]) for b, y in blobs.items()] + [('ir', np.concatenate(Y), 3)])]
    json.dump(idx, open(f'{ROOT}/src/audio/bank.json', 'w'), separators=(',', ':')); json.dump(sorted(used), open(f'{tmp}/used.json', 'w')); print(len(used), 'sources,', sum(len(v) for k, v in idx.items() if k != '@'), 'takes')
