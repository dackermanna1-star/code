#!/usr/bin/env python3
"""Cuts, shapes and packs the recordings into a few long MP3 sheets plus a table of where everything is.
   python3 -I tools/make_audio.py <dl dir> <original game's asset dir>
   Every sheet starts with a click at 0.1 s: the game finds it after decoding and so knows the decoder's delay."""
import sys, os, glob, json, subprocess, re
import numpy as np
from scipy.signal import resample_poly, butter, sosfilt, sosfiltfilt
from concurrent.futures import ThreadPoolExecutor
DL, ORIG = sys.argv[1], sys.argv[2]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT, PRIV = ROOT + '/assets/audio', ROOT + '/assets/private'
OGA, FA, SR = DL + '/oga/', DL + '/firearm/Prepared SFX Library/', 44100
rng = np.random.default_rng(7)
_c = {}
def rd(p, ch=1):
    k = (p, ch)
    if k in _c: return _c[k]
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True)
    x = np.frombuffer(r.stdout, np.float32).astype(np.float64).reshape(-1, ch)
    if len(x) == 0: raise SystemExit('empty: ' + p)
    _c[k] = x if ch > 1 else x[:, 0]; return _c[k]
_ix = {}
def find(pack, name):
    if pack not in _ix:
        _ix[pack] = {}
        for r, _, ff in os.walk(OGA + pack):
            if '__MACOSX' in r: continue
            for f in ff:
                if f.startswith('._') or not f.lower().endswith(('.wav', '.ogg', '.mp3', '.flac')): continue
                b = f
                while re.search(r'\.(wav|ogg|mp3|flac)$', b, re.I): b = b.rsplit('.', 1)[0]
                _ix[pack].setdefault(b, r + '/' + f)
    q = _ix[pack]
    if name in q: return q[name]
    if 'sfx100v2_' + name in q: return q['sfx100v2_' + name]
    c = [k for k in q if k.endswith('_' + name) or k.endswith('-' + name)]
    if len(c) == 1: return q[c[0]]
    raise SystemExit(f'no {name} in {pack}: {sorted(q)[:30]}')
BF, MW, S1, S2, WA, DO, LO, TW = '75-cc0-breaking-falling-hit-sfx', '100-cc0-metal-and-wood-sfx', '100-cc0-sfx', '100-cc0-sfx-2', '40-cc0-water-splash-slime-sfx', 'door-open-door-close-set', '30-cc0-sfx-loops', '40-wet-towel-clubpoundhitattack-sounds'
M2, WD, IM, CR, C2, ME, MB, MX, MU = 'mechanical-sounds', '35-wooden-crackshitsdestructions', 'metal-impact-sounds', '80-cc0-creature-sfx', '80-cc0-creture-sfx-2', 'metal-footsteps-on-concrete', 'monster-or-beast-sounds', '202-more-sound-effects', '25-cc0-mud-sfx'
def g(pack, name, a=0, d=None): x = rd(find(pack, name)); i = int(a * SR); return x[i:i + int(d * SR)] if d else x[i:]
def K(n): return rd(ORIG + '/sfx/' + n + '.mp3')
def filt(x, lo=None, hi=None, o=2):
    if lo: x = sosfilt(butter(o, lo, 'hp', fs=SR, output='sos'), x, axis=0)
    if hi: x = sosfilt(butter(o, min(hi, SR * 0.49), 'lp', fs=SR, output='sos'), x, axis=0)
    return x
def shelf(x, f, db, high=False):
    b = sosfiltfilt(butter(1, f, 'lp', fs=SR, output='sos'), x, axis=0); k = 10 ** (db / 20); return b + (x - b) * k if high else b * k + (x - b)
def pitch(x, r):
    if abs(r - 1) < 1e-3: return x
    n = int(len(x) / r); t = np.arange(n) * r; i = np.clip(t.astype(int), 0, len(x) - 2); f = t - i
    if x.ndim > 1: f = f[:, None]
    return x[i] * (1 - f) + x[i + 1] * f
def trim(x, db=-42, pre=0.002, post=0.02):
    m = np.abs(x) if x.ndim == 1 else np.abs(x).max(1); w = np.where(m > m.max() * 10 ** (db / 20))[0]; return x[max(0, w[0] - int(pre * SR)):min(len(x), w[-1] + int(post * SR))]
def fade(x, i=0.001, o=0.02):
    x = x.copy(); a, b = max(1, int(i * SR)), max(1, min(len(x) - 1, int(o * SR))); r = np.linspace(0, 1, a); q = np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    if x.ndim > 1: r, q = r[:, None], q[:, None]
    x[:a] *= r; x[-b:] *= q; return x
def loud(x, win=0.05):
    m = x if x.ndim == 1 else x.mean(1); k = max(8, int(win * SR)); e = np.convolve(m * m, np.ones(k) / k, 'same'); return np.sqrt(e.max())
def norm(x, db=-13, pk=0.97, win=0.05): x = x * (10 ** (db / 20) / (loud(x, win) + 1e-9)); m = np.abs(x).max(); return x if m <= pk else np.tanh(x / m * 1.4) / np.tanh(1.4) * pk if m < pk * 2.2 else np.tanh(x * 1.0) * pk
def env(n, t60): return 10 ** (-3 * np.arange(n) / SR / t60)
def mix(*L):
    n = max(int(t * SR) + len(x) for x, t, k in L); o = np.zeros(n)
    for x, t, k in L: i = int(t * SR); o[i:i + len(x)] += x * k
    return o
def std(x, db=-13, lo=45, hi=None, d=None, tr=-42, o=0.03, win=0.05):
    x = trim(filt(x, lo, hi), tr); x = x[:int(d * SR)] if d else x; return fade(norm(x, db, win=win), 0.0008, min(o, len(x) / SR * 0.5))
def noise(n): return rng.standard_normal(n)

# ---------------------------------------------------------------- guns
GUN = {'ppq': ('Walther PPQ/X_39P', 'Walther PPQ/X_31P'), 'm1911': ('1911/A_42P', '1911/A_34P'), 'gustav': ('Carl Gustav M45/G_31P', 'Carl Gustav M45/G_20P'), 'ppsh': ('PPSh/P_30P', 'PPSh/P_16P'), 'nova': ('Nova/O_21P', 'Nova/O_17P'), 'mossberg': ('Mossberg/N_30P', 'Mossberg/N_26P'), 'ak': ('AK-47/C_28P', 'AK-47/C_31P'), 'ar': ('AR-15/D_32P', 'AR-15/D_24P'), 's1917': ('1917/B_24P', '1917/B_16P'), 'tikka': ('Tikka/W_29P', 'Tikka/W_24P'), 'sav': ('Savage 10 .300 Blackout/T_27P', 'Savage 10 .300 Blackout/T_17P'), 'sw': ('Smith & Wesson 642/V_27P', 'Smith & Wesson 642/V_22P')}
#        thump Hz, its level, its length, drive, body length
SHAPE = {'ppq': (150, .50, .055, 2.3, .42), 'm1911': (128, .62, .065, 2.2, .46), 'gustav': (135, .50, .055, 2.4, .40), 'ppsh': (142, .46, .050, 2.4, .36), 'nova': (88, .95, .110, 1.9, .70), 'mossberg': (92, .90, .105, 1.9, .62), 'ak': (108, .74, .080, 2.3, .55), 'ar': (122, .66, .070, 2.3, .52), 's1917': (82, .95, .120, 1.8, .80), 'tikka': (80, 1.0, .125, 1.8, .85), 'sav': (96, .8, .09, 2.0, .6), 'sw': (138, .56, .06, 2.2, .45)}
def shots(x):
    m = np.abs(x).max(1); k = int(SR * 0.002); e = m[:len(m) // k * k].reshape(-1, k).max(1); o = []; last = -9999
    for i in range(1, len(e)):
        if e[i] > 0.6 and e[i] > 4 * max(1e-4, np.median(e[max(0, i - 12):i])) and (i - last) * 0.002 > 0.8:
            a = max(0, (i - 4) * k); w = m[a:(i + 6) * k]; o.append(a + int(np.argmax(w > 0.10 * w.max()))); last = i
    return o
def gunshot(x, a, sh, near):
    f, lv, le, dr, body = sh; n = int(SR * (body if near else body + 0.45)); w = x[max(0, a - 44):a - 44 + n].copy(); w = np.pad(w, ((0, max(0, n - len(w))), (0, 0))); w = filt(w, 38); w /= np.abs(w).max(); t = np.arange(n) / SR
    k = dr if near else dr * 0.75; w = np.tanh(w * k * 1.5) / np.tanh(k * 1.5); w = shelf(w, 3200, 1.5 if near else 0, True)
    ph = 2 * np.pi * np.cumsum(f * (0.42 + 0.58 * np.exp(-t / (le * 0.45)))) / SR; th = np.sin(ph) * np.exp(-t / le) * lv * np.minimum(1, t / 0.0012)
    if near: w = w + th[:, None] * 0.75; w *= (0.12 + 0.88 * np.exp(-np.maximum(0, t - 0.05) / (body * 0.22)))[:, None]
    else: w = w + th[:, None] * 0.25; w *= np.exp(-np.maximum(0, t - 0.12) / (body * 0.55))[:, None]
    w = np.tanh(w * 1.15); return fade(w / np.abs(w).max() * 0.96, 0.0002, 0.08)
near, far = {}, {}
for k, (p, q) in GUN.items():
    x = rd(FA + p + '.wav', 2); near[k] = [gunshot(x, a, SHAPE[k], True) for a in shots(x)[:4]]
    x = rd(FA + q + '.wav', 2); far[k] = [gunshot(x, a, SHAPE[k], False).mean(1) for a in shots(x)[:3]]
def hush(x, f, body, puff):  # through a suppressor: gas and iron, no crack
    m = x.mean(1); n = int(SR * body); m = m[:n]; t = np.arange(n) / SR; b = filt(m, 70, f, 3); b /= np.abs(b).max(); p = filt(noise(n), 900, 5200) * np.exp(-t / 0.016) * np.minimum(1, t / 0.0006); p /= np.abs(p).max(); w = np.tanh(b * np.exp(-t / (body * 0.20)) * 1.5) * 0.8 + p * puff; return fade(w / np.abs(w).max() * 0.92, 0.0004, 0.05)
for nm, src, f, b, pf in (('hushp', 'ppq', 1500, .22, .55), ('hushr', 'ar', 1700, .26, .60), ('hushg', 'nova', 1100, .34, .45), ('hushs', 'sav', 1250, .36, .5)): near[nm] = [np.stack([w, w], 1) for w in (hush(s, f * (1 + 0.06 * i), b, pf) for i, s in enumerate((near[src] * 2)[:4]))]

# ---------------------------------------------------------------- hands on the guns
L1, L2 = (lambda: g(M2, 'lightclunk1', .09, .28)), (lambda: g(M2, 'lightclunk2', .0, .28))
CL1, CL2, SB = (lambda: g('gun-reload-sound-effects', 'clipload1', .07)), (lambda: g('gun-reload-sound-effects', 'clipload2', .06)), (lambda: g('gun-reload-sound-effects', 'singlebullet1', .12))
G1 = lambda a, d: g('2-gun-reloads', 'gun_reload.1', a, d); G2 = lambda a, d: g('2-gun-reloads', 'gun_reload.2', a, d)
MI1, MI2 = (lambda: g('metal-interactions', 'metal_interaction1', 0, .34)), (lambda: g('metal-interactions', 'metal_interaction2', .02, .24)); BP1, BP2 = (lambda: g('metal-interactions', 'metal_button_press1', 0, .30)), (lambda: g('metal-interactions', 'metal_button_press2', 0, .32))
ME2, ME1, CK, SQ1, SQ2 = (lambda a, d: g(M2, 'mechanical2', a, d)), (lambda: g(M2, 'mechanical1', .31, .30)), (lambda: g(M2, 'clank1', .16, .24)), (lambda: g(M2, 'squeakyclick1', .08, .30)), (lambda: g(M2, 'squeakyclick2', .07, .28))
u = lambda x: trim(x / np.abs(x).max(), -38)
def hands(p, w):  # p pitch of the iron, w weight 0..1
    q = lambda x, r=1.0: u(pitch(x, p * r)); low = lambda x: u(filt(pitch(x, p * 0.62), 60, 900)); return {
        'magout': [mix((q(L1()), 0, .55), (q(SQ1(), .95), .015, .5), (low(CK()), .01, .3 * w)), mix((q(ME2(.05, .17)), 0, .6), (q(L1(), 1.1), .03, .5), (low(L2()), .02, .35 * w))],
        'magin': [mix((q(CL1()), 0, .9), (q(MI2(), .9), .012, .5), (low(BP2()), .0, .6 * w)), mix((q(CL1(), 1.08), .0, .8), (q(CL2(), .8), .022, .45), (low(CK()), .004, .6 * w)), mix((q(G1(.26, .30)), 0, .8), (q(CL1(), .92), .008, .6), (low(BP2()), 0, .5 * w))],
        'tap': [mix((q(CL1(), .84), 0, .8), (low(CK()), 0, .8)), mix((q(L2(), .9), 0, .7), (low(BP2()), 0, .8))],
        'back': [mix((q(ME2(.22, .20)), 0, .8), (q(MI1(), 1.0), .02, .5)), mix((q(G2(.70, .20)), 0, .9), (q(SQ2(), 1.05), .0, .5)), mix((q(MI1(), 1.06), 0, .8), (q(L1(), .9), .03, .4))],
        'fwd': [mix((q(ME2(.42, .19)), 0, .85), (q(CL2(), .72), .006, .5), (low(CK()), .002, .8 * w)), mix((q(G2(1.08, .26)), 0, .9), (q(CL2(), .8), .010, .4), (low(BP2()), .0, .7 * w)), mix((q(ME1(), .9), 0, .8), (q(CL2(), .9), .004, .5), (low(CK()), .0, .6 * w))],
        'dry': [q(CL2(), 1.15)[:int(.10 * SR)], q(g(M2, 'typewriter'), 1.0)]}
FAM = {'p': (1.22, .35), 's': (1.08, .5), 'r': (.95, .8), 'g': (.84, 1.0), 'b': (.90, .9)}
foley = {}
def put(n, L): foley.setdefault(n, []).extend(L)
for f, (p, w) in FAM.items():
    for a, L in hands(p, w).items(): put(f'{a}_{f}', [std(x, -15, 60, None, .34, -36) for x in L])
put('cycle', [std(pitch(CL2(), r), -17, 700, None, .07, -30, .02) for r in (.95, 1.05, 1.12, .88)]); put('cyclel', [std(pitch(CK(), r), -17, 400, None, .11, -30, .03) for r in (.8, .9, .72)])
put('shell', [std(mix((u(pitch(SB(), r)), 0, .7), (u(pitch(CL1(), r * 1.05)), .045, .8)), -16, 80, None, .26) for r in (.86, .94, 1.0, .80)])
put('bolth', [std(mix((u(pitch(SQ1(), r)), 0, .7), (u(pitch(L1(), r)), .02, .6)), -16, 80, None, .28) for r in (.92, .84)]); put('hat', [std(pitch(g(M2, 'typewriter'), r), -18, 300, None, .06) for r in (1.2, 1.35, 1.1)]); put('switch', [std(g(S1, n), -17, 120, None, .16) for n in ('switch_01', 'switch_02')] + [std(g(S2, n), -17, 120, None, .16) for n in ('switch_01', 'switch_02')])
cl = [('footsteps-leather-cloth-armor', f'step_lth{i}') for i in (1, 2, 4)] + [('footsteps-leather-cloth-armor', f'step_cloth{i}') for i in (1, 2, 3, 4)]
put('cloth', [std(shelf(g(*c), 1800, 5, True), -20, 140, None, .26) for c in cl]); put('gear', [std(mix((u(shelf(g(*cl[i % 7]), 1500, 6, True)), 0, .8), (u(pitch(g(S2, 'items_01' if i & 1 else 'items_02', .05, .3), .8)), .02, .22)), -21, 160, None, .30) for i in range(5)])
put('velcro', [std(g(MX, f'Velcro_0{i}'), -20, 300, 9000, .55) for i in (1, 2, 3)]); put('pin', [std(mix((u(pitch(g(IM, 'clink3'), 1.5)), 0, .7), (u(pitch(CL2(), 1.2)), .05, .5)), -18, 700, None, .24)]); put('spoon', [std(pitch(g(IM, 'clink2'), 1.35), -20, 900, None, .2)])

# ---------------------------------------------------------------- brass on the floor: struck little tubes
def brass(f0, d, n=4):
    o = []
    for i in range(n):
        L = int(SR * 0.62); t = np.arange(L) / SR; x = np.zeros(L); t0 = 0.0; amp = 1.0; gap = rng.uniform(.10, .16)
        for b in range(4):
            j = int(t0 * SR); m = L - j; tt = t[:m]; s = np.zeros(m); ff = f0 * rng.uniform(.96, 1.05)
            for r, a, q in ((1, .8, .8), (1.31, .5, .6), (1.62, .7, .7), (2.18, .45, .45), (2.71, .55, .42), (3.4, .4, .3), (3.93, .34, .26), (5.2, .25, .2)): s += a * np.sin(2 * np.pi * ff * r * tt * (1 + rng.uniform(-.004, .004)) + rng.uniform(0, 6)) * np.exp(-tt / (d * q))
            c = filt(noise(m), 2500) * np.exp(-tt / 0.0016) * 1.2; x[j:] += amp * (s * np.minimum(1, tt / 0.0003) + c); t0 += gap; gap *= rng.uniform(.5, .72); amp *= rng.uniform(.32, .55)
            if t0 > .5: break
        o.append(std(x, -20, 600, None, .60, -46, .05, .02))
    return o
put('brass', brass(3900, .045, 6)); put('brassr', brass(3050, .06, 6)); put('hull', [std(mix((u(pitch(g(S1, 'plop_02'), 1.5)), 0, .4), (u(pitch(g(S2, 'misc_30'), 1.25 + i * .08)), .0, .8), (u(pitch(g(S2, 'misc_30'), 1.5)), .11 + .02 * i, .3)), -20, 250, 5200, .34) for i in range(4)])

# ---------------------------------------------------------------- boots
for i in range(5):
    put('st_carpet', [std(shelf(mix((u(K(f'footstep_carpet_00{i}')), 0, .9), (u(filt(g('jump-landing-sound', 'jumpland'), 50, 260)), .004, .30)), 2500, -3, True), -18, 55, None, .34)])
    put('st_wood', [std(mix((u(K(f'footstep_wood_00{i}')), 0, .9), (u(g(S2, f'footstep_wood_0{i % 4 + 1}')), .003, .35)), -17, 50, None, .32)])
for i in range(8): put('st_hard', [std(mix((u(K(f'footstep_concrete_00{i % 5}')), .004, .65), (u(g(ME, f'metal_steps_{i * 3 + 1:02d}')), 0, .55)), -17, 60, None, .28)]); put('st_tile', [std(shelf(mix((u(g(ME, f'metal_steps_{i * 3 + 2:02d}')), 0, .9), (u(pitch(K(f'footstep_concrete_00{(i * 2) % 5}'), 1.16)), .005, .4)), 2200, 4, True), -17, 90, None, .24)])
for i in range(3): put('st_wet', [std(g(S2, f'footstep_wet_0{i + 1}'), -17, 80, None, .40)])
put('st_wet', [std(g(MU, n), -17, 80, None, .42) for n in ('mud_01', 'mud_09', 'mud_16')]); put('st_wade', [std(g(WA, n), -16, 60, None, .8) for n in ('splash_02', 'splash_12', 'splash_13', 'splash_14', 'splash_15', 'splash_06')]); put('st_metal', [std(mix((u(g('footsteps-leather-cloth-armor', n)), 0, .5), (u(pitch(g(IM, m), r)), 0, .55)), -17, 60, None, .42) for n, m, r in (('step_metal', 'thud2', .8), ('step_metal (2)', 'thud3', .9), ('step_metal (3)', 'thud2', .95), ('step_metal (4)', 'thud3', .74))])
put('land', [std(mix((u(g('jump-landing-sound', 'jumpland')), 0, .9), (u(K(f'footstep_carpet_00{i}')), .0, .5), (u(g(*cl[i])), .02, .4)), -14, 40, None, .42) for i in range(3)]); put('slide', [std(shelf(mix(*[(u(K(f'footstep_carpet_00{j}')), .055 * j + .02 * i, .7 - .06 * j) for j in range(5)], *[(u(g(*cl[j])), .06 * j, .5) for j in range(4)]), 2000, 3, True), -17, 90, None, .62) for i in range(2)])

# ---------------------------------------------------------------- what bullets do
def dec(x, tau, hold=.10): t = np.arange(len(x)) / SR; return x * np.exp(-np.maximum(0, t - hold) / tau)
def hits(n, L, db=-14, lo=50, hi=None, d=.42, pit=(1,), tau=None): put(n, [std(dec(trim(pitch(g(*q) if isinstance(q, tuple) else q, r), -36), tau) if tau else pitch(g(*q) if isinstance(q, tuple) else q, r), db, lo, hi, d) for q in L for r in pit])
crumb = [(BF, 'bfh1_rock_falling_04'), (BF, 'bfh1_rock_falling_08'), (BF, 'bfh1_rock_falling_07'), (BF, 'bfh1_rock_falling_05'), (BF, 'bfh1_rock_falling_09'), (S2, 'stones_01'), (S2, 'stones_02')]
def bul(crk, body, tail, kc=.8, kb=.7, kt=.45, r=1.0): return mix((u(pitch(g(*crk), r)), 0, kc), (u(pitch(g(*body), r * .8)), 0, kb), (u(g(*tail)), .025, kt))
hits('b_concrete', [bul((BF, c), (BF, b), t) for c, b, t in (('bfh1_rock_hit_01', 'bfh1_hit_08', crumb[0]), ('bfh1_hit_05', 'bfh1_hit_01', crumb[1]), ('bfh1_hit_09', 'bfh1_hit_08', crumb[2]), ('bfh1_rock_hit_01', 'bfh1_hit_03', crumb[3]), ('bfh1_hit_13', 'bfh1_hit_01', crumb[5]), ('bfh1_hit_05', 'bfh1_hit_03', crumb[6]))], d=.5)
hits('b_gypsum', [bul((BF, c), (BF, b), t, .5, .9, .5) for c, b, t in (('bfh1_hit_04', 'bfh1_hit_06', crumb[1]), ('bfh1_hit_03', 'bfh1_hit_08', crumb[0]), ('bfh1_wood_breaking_04', 'bfh1_hit_06', crumb[6]), ('bfh1_hit_01', 'bfh1_misc_03', crumb[2]), ('bfh1_hit_04', 'bfh1_hit_08', crumb[4]))], d=.46, hi=9000)
hits('b_wood', [mix((u(g(BF, a)), 0, .8), (u(g(MW, b)), 0, .7), (u(g(MW, c)), .03, .35)) for a, b, c in (('bfh1_wood_breaking_01', 'wood_hit_04', 'wood_cracking_03'), ('bfh1_wood_breaking_02', 'wood_hit_01', 'wood_cracking_01'), ('bfh1_wood_breaking_04', 'wood_hammer_02', 'wood_falling_03'), ('bfh1_wood_breaking_03', 'wood_hit_08', 'wood_cracking_04'), ('bfh1_wood_breaking_01', 'wood_hit_07', 'wood_cracking_02'))], d=.40)
hits('b_metal', [mix((u(g(BF, a)), 0, .7), (u(g(*b)), 0, .7)) for a, b in (('bfh1_metal_hit_01', (MW, 'metal_hit_02')), ('bfh1_metal_hit_06', (MW, 'metal_hit_04')), ('bfh1_metal_hit_03', (MW, 'metal_hit_05')), ('bfh1_metal_hit_02', (S1, 'metal_11')), ('bfh1_metal_falling_03', (MW, 'metal_hit_01')), ('bfh1_metal_hit_04', (S1, 'metal_02')))], d=.55, lo=90)
hits('b_glass', [(BF, 'bfh1_glass_hit_01'), (BF, 'bfh1_glass_hit_02'), (S1, 'glass_01'), (S1, 'glass_03'), (S2, 'glass_04')], d=.4, lo=200); hits('b_soft', [mix((u(filt(K(f'impactSoft_heavy_00{i}'), 60, 2400)), 0, .9), (u(g(BF, 'bfh1_hit_07')), 0, .3)) for i in range(4)], -15, d=.3); hits('b_tile', [mix((u(g(*a)), 0, .8), (u(g(*b)), .02, .55)) for a, b in (((S1, 'dishes_04'), crumb[3]), ((S1, 'dishes_02'), crumb[4]), ((BF, 'bfh1_hit_05'), (S1, 'dishes_01')), ((BF, 'bfh1_rock_hit_01'), (S1, 'dishes_03')))], d=.55, lo=120)
hits('b_plastic', [(BF, 'bfh1_misc_05'), (S2, 'misc_30'), (S2, 'wood_04'), (BF, 'bfh1_hit_10')], d=.3); hits('b_water', [(WA, 'splash_01'), (WA, 'splash_03'), (WA, 'splash_08')], d=.6); put('splash', [std(mix((u(g(WA, a)), 0, .9), (u(pitch(g(WA, b), .62)), .01, .8)), -13, 40, None, 1.3) for a, b in (('splash_04', 'splash_01'), ('splash_05', 'splash_03'), ('splash_07', 'splash_08'), ('splash_09', 'splash_10'))]); put('bubble', [std(pitch(g(WA, f'bubble_0{i}'), r), -18, 60, 3200, 1.0) for i, r in ((1, .7), (2, .75), (3, .65))]); put('gasp', [std(g('breathing-tired', 'breathing_tired', 0, 1.1), -15, 160, None, 1.1)])
flesh = [mix((u(g(TW, f'wet_towel_on_body-{i:02d}')), 0, .75), (u(K(f'impactPunch_heavy_00{i % 5}')), 0, .7), (u(g(WA, s)), .012, .55)) for i, s in ((1, 'slime_01'), (4, 'slime_07'), (5, 'slime_11'), (9, 'slime_02'), (10, 'slime_12'), (13, 'slime_01'), (14, 'slime_07'))]
hits('flesh', flesh, -14, d=.36); hits('skull', [mix((u(g(BF, 'bfh1_wood_breaking_02')), 0, .55), (u(pitch(g(S1, 'dishes_02'), .7)), 0, .25), (u(g(TW, f'wet_towel_on_body-{i:02d}')), 0, .8), (u(g(WA, 'slime_04')), .02, .6)) for i in (3, 6, 12)], -13, d=.42); hits('vest', [mix((u(pitch(g(IM, 'thud2'), r)), 0, .8), (u(K('impactPunch_heavy_001')), 0, .6), (u(g(BF, 'bfh1_hit_05')), 0, .4)) for r in (1.0, 1.15, .9)], -14, d=.32); hits('helmet', [mix((u(pitch(g(IM, 'bing1'), r)), 0, .8), (u(g(BF, 'bfh1_metal_hit_01')), 0, .7)) for r in (1.25, 1.45, 1.1)], -13, d=.5, lo=200)
SP = '8-wet-squish-slurp-impacts'; hits('gore', [(SP, f'impactsplat0{i}') for i in (1, 2, 3, 4, 5, 6, 7, 8)], -14, d=.8, tau=.2); hits('punch', [mix((u(K(f'impactPunch_heavy_00{i}')), 0, .9), (u(g(TW, f'wet_towel_on_body-0{i + 1}')), 0, .4)) for i in range(5)], -13, d=.36); hits('fall', [mix((u(filt(K(f'impactSoft_heavy_00{i}'), 40, 1500)), 0, .9), (u(g('jump-landing-sound', 'jumpland')), .01, .7), (u(g(*cl[i])), .03, .4), (u(g(BF, 'bfh1_wood_hit_03')), .09, .35)) for i in range(5)], -13, lo=36, d=.6); hits('drip', [(WA, 'slime_12'), (S1, 'plop_01'), (S1, 'plop_02'), (WA, 'splash_09'), (WA, 'splash_10')], -20, d=.25)

# ---------------------------------------------------------------- things knocking into things
hits('p_wood', [(MW, 'wood_hit_01'), (MW, 'wood_hit_04'), (MW, 'wood_hit_08'), (MW, 'wood_falling_03'), (MW, 'wood_falling_04'), (MW, 'wood_slam_02'), (MW, 'wood_misc_04'), (BF, 'bfh1_wood_falling_02')], -16, d=.5); hits('p_metal', [(S1, 'metal_06'), (BF, 'bfh1_metal_hit_04'), (BF, 'bfh1_metal_hit_05'), (BF, 'bfh1_metal_falling_02'), (MW, 'metal_sheet_01'), (MW, 'metal_sheet_05'), (IM, 'thud3'), (BF, 'bfh1_metal_hit_02')], -16, d=.6)
hits('p_drum', [(S1, 'metal_01'), (S1, 'metal_04'), (S1, 'metal_07'), (S1, 'metal_10'), (S1, 'gong_02')], -15, d=.9); hits('p_card', [(S1, 'paper_02'), (S1, 'slam_04'), (BF, 'bfh1_hit_07'), (S1, 'door_close_04'), (BF, 'bfh1_misc_03')], -18, d=.36, hi=5000); hits('p_plastic', [(S2, 'misc_01'), (S2, 'misc_04'), (S2, 'misc_30'), (BF, 'bfh1_misc_05'), (S1, 'other_05'), (S1, 'hit_02')], -17, d=.4); hits('p_soft', [(BF, 'bfh1_hit_07'), (S2, 'wood_hit_01'), (BF, 'bfh1_wood_hit_02'), (S1, 'other_07')], -17, d=.36, hi=2200)
hits('p_glass', [(BF, 'bfh1_glass_hit_01'), (S1, 'glass_02'), (S2, 'glass_01'), (S1, 'dishes_01')], -18, d=.4); hits('p_ceramic', [(S1, 'dishes_01'), (S1, 'dishes_02'), (S1, 'dishes_04'), (S2, 'glass_06')], -17, d=.5); hits('p_stone', [(BF, 'bfh1_rock_hit_01'), (BF, 'bfh1_hit_01'), (BF, 'bfh1_rock_falling_02'), (S2, 'stones_03')], -16, d=.45); hits('scrape', [(MW, 'wood_misc_09'), (MW, 'misc_07'), (MW, 'wood_misc_07'), (MW, 'wood_falling_05')], -20, d=.7)
hits('squeak', [(M2, 'squeakyclick1')], -18, d=.4); hits('duck', [(CR, 'cute_04'), (CR, 'cute_05')], -17, d=.5); hits('ball', [(S2, 'hit_02'), (S1, 'hit_04')], -16, d=.4); hits('frag', [mix((u(g(IM, 'clink1_0')), 0, .7), (u(g(IM, 'thud3')), 0, .6)), (IM, 'thud2'), (BF, 'bfh1_metal_hit_06')], -16, d=.4)
hits('x_wood', [mix((u(g(WD, a)), 0, .8), (u(g(BF, b)), 0, .5), (u(g(WD, c)), .04, .5)) for a, b, c in (('impactwood02', 'bfh1_wood_breaking_03', 'crack01'), ('impactwood07', 'bfh1_breaking_02', 'crack04'), ('impactwood13', 'bfh1_wood_breaking_01', 'crack07'), ('impactwood21', 'bfh1_breaking_03', 'crack10'))], -12, d=.95, tau=.17); hits('x_glass', [mix((u(g(BF, a)), 0, .8), (u(g(BF, b)), .10, .5)) for a, b in (('bfh1_glass_breaking_01', 'bfh1_glass_falling_02'), ('bfh1_glass_breaking_03', 'bfh1_glass_falling_04'), ('bfh1_glass_breaking_06', 'bfh1_glass_falling_01'))] + [('glass-break', 'glass_breaking')], -13, d=1.25, lo=120)
hits('x_metal', [(BF, 'bfh1_metal_falling_01'), (MW, 'metal_falling_01'), (S1, 'metal_12'), (MW, 'metal_falling_02')], -13, d=1.5); hits('x_ceramic', [mix((u(g(BF, 'bfh1_breaking_01')), 0, .8), (u(g(S1, a)), .02, .6)) for a in ('dishes_01', 'dishes_03')], -13, d=.9); hits('x_card', [(S1, 'paper_04'), (S1, 'paper_01'), (S1, 'paper_03')], -17, d=.6); hits('x_plastic', [(BF, 'bfh1_breaking_02'), (BF, 'bfh1_breaking_03'), (S2, 'misc_33')], -14, d=.6)
hits('x_wall', [mix((u(g(BF, a)), 0, .7), (u(g(BF, b)), .02, .6), (u(g(WD, c)), 0, .6), (u(filt(g('jump-landing-sound', 'jumpland'), 30, 200)), 0, .7)) for a, b, c in (('bfh1_rock_breaking_01', 'bfh1_rock_falling_01', 'impactwood05'), ('bfh1_rock_breaking_02', 'bfh1_rock_falling_03', 'impactwood11'), ('bfh1_rock_breaking_03', 'bfh1_rock_falling_01', 'impactwood18'))], -11, d=1.25, lo=34, tau=.26); hits('crumble', [(BF, 'bfh1_rock_falling_03'), (BF, 'bfh1_rock_falling_01'), (BF, 'bfh1_rock_breaking_02'), (S2, 'stones_01')], -18, d=1.0, tau=.3)
hits('tile_fall', [mix((u(g(S1, 'paper_02')), 0, .4), (u(g(BF, 'bfh1_hit_06')), .0, .8), (u(g(BF, c)), .05, .45)) for c in ('bfh1_rock_falling_01', 'bfh1_rock_falling_03')], -15, d=.8); hits('lamp_pop', [mix((u(pitch(g(BF, a), 1.15)), 0, .8), (u(g(S1, 'shot_02')), 0, .6), (u(g(BF, 'bfh1_glass_falling_03')), .16, .4)) for a in ('bfh1_glass_breaking_02', 'bfh1_glass_breaking_05')], -13, d=1.0, lo=150)
def zap(n, d):
    L = int(d * SR); t = np.arange(L) / SR; x = np.zeros(L)
    for i in range(n): j = int(rng.uniform(0, d * .8) * SR) if i else 0; m = min(L - j, int(rng.uniform(.004, .03) * SR)); x[j:j + m] += filt(noise(m + 200), 1800)[200:] * np.exp(-np.arange(m) / m * 4) * rng.uniform(.3, 1) * np.sign(np.sin(2 * np.pi * 120 * t[:m] + .3) + .2)
    return x
put('zap', [std(zap(9, .34), -17, 900, None, .34), std(zap(14, .5), -17, 900, None, .5), std(zap(6, .22), -17, 900, None, .22)]); put('kick', [std(mix((u(g(S1, a)), 0, .8), (u(K(f'impactPunch_heavy_00{i}')), 0, .7), (u(g(WD, 'impactwood09')), 0, .4)), -12, 40, None, .5) for i, a in enumerate(('door_close_03', 'slam_02', 'slam_04'))])
hits('whoosh', [filt(noise(int(.30 * SR)), 250, 1500) * np.sin(np.linspace(0, np.pi, int(.30 * SR))) ** 3 * (1 + .0 * i) for i in range(1)] + [pitch(filt(noise(int(.26 * SR)), 400, 2400) * np.sin(np.linspace(0, np.pi, int(.26 * SR))) ** 3, r) for r in (.8, 1.1, 1.3)], -19, d=.3, lo=120)

# ---------------------------------------------------------------- bullets going past
def crack(i): L = int(.16 * SR); t = np.arange(L) / SR; n = int(.0011 * SR); w = np.zeros(L); w[:n] = np.linspace(1, -1, n); w = w + filt(noise(L), 2600) * np.exp(-t / .004) * .5 + filt(noise(L), 700, 5000) * np.exp(-t / (.022 + .006 * i)) * .22; return w
put('crack', [std(crack(i), -13, 300, None, .16, -50, .04, .01) for i in range(4)])
def whiz(i, d=.26): L = int(d * SR); t = np.linspace(-1, 1, L); f = (2100 + 350 * i) * (1 - .32 * np.tanh(t * 3.2)); ph = np.cumsum(f) / SR * 2 * np.pi; n = filt(noise(L), 1500, 7000); return (n * .7 + np.sin(ph + .8 * np.sin(ph * .13)) * .22 * filt(noise(L), 20, 400) * 6) * np.exp(-(t * 3.0) ** 2)
put('whiz', [std(whiz(i), -18, 700, None, .26) for i in range(5)])
def rico(i):
    d = .5 + .1 * i; L = int(d * SR); t = np.arange(L) / SR; j = filt(noise(L), 6, 140); j /= np.abs(j).max(); f = (3500 - 320 * i) * np.exp(-t * (2.0 + .35 * i)) * (1 + .05 * j) + 180 * np.sin(2 * np.pi * (31 + 6 * i) * t) * np.exp(-t * 5); ph = np.cumsum(f) / SR * 2 * np.pi; fl = .55 + .45 * np.abs(np.sin(2 * np.pi * (19 + 4 * i) * t + i))
    air = filt(noise(L), 900, 5200); air /= np.abs(air).max(); return ((np.sin(ph + 1.6 * j) + .35 * np.sin(2.02 * ph + 2.4 * j)) * (.45 + .55 * np.abs(air) * 3) * .55 + air * .55 * np.sin(ph * .5)) * fl * np.exp(-t / .13) + filt(noise(L), 2500) * np.exp(-t / .010) * 1.1
put('rico', [std(rico(i), -19, 500, None, .7) for i in range(4)])

# ---------------------------------------------------------------- big things
ex = rd(find('chunky-explosion', 'Chunky_Explosion')); mu = rd(find('muffled-distant-explosion', 'NenadSimic_-_Muffled_Distant_Explosion'))
def boom(r, c): L = int(2.6 * SR); t = np.arange(L) / SR; sub = np.sin(2 * np.pi * np.cumsum(70 * np.exp(-t * 2.2) + 26) / SR) * np.exp(-t / .42); hit = filt(noise(L), 60, 6500) * np.exp(-t / .055) * np.minimum(1, t / .0008); deb = u(g(BF, 'bfh1_rock_falling_01')), u(g(BF, 'bfh1_rock_breaking_02')); return np.tanh(1.7 * mix((u(pitch(trim(ex, -30), r)), 0, .95), (sub, 0, .8), (hit / np.abs(hit).max(), 0, .9), (u(g('25-cc0-bang-firework-sfx', c)), 0, .6), (deb[0], .45, .16), (deb[1], .8, .12), (deb[0], 1.25, .07)))
put('boom', [std(dec(boom(1.0, 'cannon_01'), .62, .12), -8, 24, None, 2.4, -46, .5), std(dec(boom(.92, 'cannon_04'), .62, .12), -8, 24, None, 2.4, -46, .5)]); put('boomfar', [std(mu, -14, 24, 700, 2.2, -40, .6)]); hits('stomp', [mix((u(filt(g('jump-landing-sound', 'jumpland'), 30, 400)), 0, .9), (u(g(C2, 'stomp_01')), 0, .7), (u(g(S1, 'gong_02')), .0, .12)), mix((u(pitch(g(C2, 'stomp_01'), .85)), 0, .9), (u(g(BF, 'bfh1_hit_02')), 0, .5))], -12, lo=26, d=.6)
hits('hiss', [(S2, 'air_01')], -17, d=2.4); hits('steam', [(S2, 'air_02')], -17, d=1.1)

# ---------------------------------------------------------------- doors, lifts, switches, the building
hits('door_open', [(DO, 'qubodup-DoorOpen01'), (DO, 'qubodup-DoorOpen05'), (DO, 'qubodup-DoorOpen08'), (DO, 'qubodup-DoorOpen06')], -16, d=.7); hits('door_close', [(DO, 'qubodup-DoorClose01'), (DO, 'qubodup-DoorClose02'), (DO, 'qubodup-DoorClose08'), (DO, 'qubodup-DoorClose04')], -14, d=.7); hits('door_slam', [(MW, 'wood_slam_01'), (MW, 'wood_slam_03'), (S1, 'slam_02')], -11, d=.6); hits('creak', [(S1, 'door_01'), (S1, 'door_02'), ('tree-creaking', 'tree_creak')], -19, d=4.4); hits('mdoor', [(MW, 'metal_open_01'), (MW, 'metal_close_01'), (MW, 'metal_slam_01')], -13, d=1.1); hits('lock', [(MW, 'lock_open_01'), (S1, 'key_open_01'), (S1, 'key_open_02')], -17, d=.6); hits('lift', [('old-elevator-door', 'old_elevator_door')], -14, d=3.2)
hits('breaker', [mix((u(rd(find('sfx-circuit-breaker', 'switch off'))[int(.44 * SR):]), 0, .8), (u(pitch(g(MW, 'metal_slam_01'), .8)), 0, .6), (u(filt(noise(int(.5 * SR)), 40, 160) * env(int(.5 * SR), .5)), 0, .4))], -12, d=.9); hits('breaker_on', [mix((u(rd(find('sfx-circuit-breaker', 'switch on'))[int(.48 * SR):]), 0, .8), (u(pitch(g(MW, 'metal_hit_03'), .8)), 0, .6))], -13, d=.6)
hits('far_knock', [mix((u(filt(g(S1, 'metal_08'), 40, 420)), 0, 1)), mix((u(filt(g(S1, 'gong_02'), 40, 380)), 0, 1)), mix((u(filt(g(MW, 'wood_slam_04'), 40, 500)), 0, 1), (u(filt(g(MW, 'wood_slam_01'), 40, 400)), .42, .7)), mix((u(filt(g(BF, 'bfh1_metal_falling_01'), 60, 700)), 0, 1))], -18, lo=30, d=1.4)
hits('ui_tick', [pitch(g(M2, 'typewriter'), 1.7)], -24, lo=900, d=.05); hits('ui_ok', [(S2, 'switch_02')], -19, d=.2); hits('ui_no', [mix((u(filt(g(S1, 'door_close_04'), 60, 900)), 0, .8), (u(filt(g(S1, 'door_close_04'), 60, 900)), .09, .7))], -19, d=.35); hits('buy', [mix((u(g(MW, 'keys_03')), 0, .5), (u(CL1()), .05, .7), (u(g(*cl[0])), 0, .5))], -17, d=.5); hits('coin', [(MW, 'keys_01'), (MW, 'keys_04')], -22, d=.4); hits('pick', [mix((u(g(*cl[1])), 0, .7), (u(L2()), .03, .7)), mix((u(g(*cl[3])), 0, .7), (u(L1()), .02, .6))], -17, d=.4); hits('pickammo', [mix((u(g(MW, 'keys_07')), 0, .4), (u(CL1()), .03, .7)), mix((u(g(MW, 'keys_02')), 0, .5), (u(CL2()), .06, .5))], -17, d=.5)
heart = rd(find('heartbeat-sounds', 'heartbeat_slow_0')); put('heart', [std(heart, -14, 25, 300, .95)]); hits('syringe', [mix((u(g(M2, 'squeakyclick2', .05, .3)), 0, .6), (u(g(S2, 'air_03')), .12, .6))], -18, d=.5); hits('bandage', [mix((u(g(MX, 'Velcro_02')), 0, .5), (u(g(*cl[2])), .3, .6), (u(g(*cl[5])), .5, .6))], -18, d=.8); hits('plate', [mix((u(g(MX, 'Velcro_03')), 0, .4), (u(g(IM, 'thud2')), .32, .8), (u(g(MX, 'Velcro_01', 0, .35)), .55, .4))], -17, d=1.0)

# ---------------------------------------------------------------- throats
V = ORIG + '/vox/'; vox = {}; pv = {}
def vs(n, files, db=-15, lo=70, pit=1.0, d=None, hi=None): vox.setdefault(n, []).extend([std(pitch(rd(f), pit), db, lo, hi, d, -40, .04, .12) for f in files])
gl = lambda p: sorted(glob.glob(V + p + '.mp3'), key=lambda s: [int(t) if t.isdigit() else t for t in re.split(r'(\d+)', s)])
vs('death', gl('death_[0-9]*')); vs('pain', gl('pain_[0-9]*') + gl('pain_s*')); vs('agony', gl('pain_a*') + gl('scream_*'), -14); vs('groan', gl('zgroan_[0-9]*') + gl('zgroan_u*') + gl('zgroan_n*') + gl('zgroan_g*') + gl('zgroan_h*'), -16); vs('snarl', gl('zsnarl_*'), -14)
for k in ('alert', 'grenade', 'kill', 'reload'): vs('w_' + k, gl(k + '_otw0'))
vs('beast', [find(MB, n) for n in ('Beast Growl 1', 'Beast Growl 2', 'Beast Growl 3', 'Beast Growl 5', 'Yucky Beast 3', 'Yucky Beast 5', 'Yucky Beast 6')], -13, 40, .86); vs('roar', [find(C2, n) for n in ('roar_04', 'roar_05', 'roar_06')] + [find(CR, 'roar_02')], -11, 32, .74); vs('beastdie', [find(MB, 'Dieing Beast')], -12, 40, .72); vs('chitter', [find(CR, n) for n in ('bug_02', 'bug_04', 'burble_02')] + [find(C2, n) for n in ('bug_05', 'bug_08', 'bug_10', 'bug_12')], -17); vs('hollowscream', [find(CR, 'scream_01'), find(CR, 'scream_02'), find('high-pitch-scream-sounds2', 'high_pitch_scream')] + gl('scream_1') + gl('scream_7'), -12, 90, .84); vs('howl', [find('horror-scream1', 'scream_horror1')], -11, 60, .80, 7.5); vs('call', [find(MB, 'Spirit Shout'), find(MB, 'Demon Growl')], -13, 45, .9); vs('whisper', [find('ghost-breath', 'ghostbreath'), find(MB, 'Children Spirit Sounds')], -20, 120, 1.0, 6.5)
br = rd(find('breathing-tired', 'breathing_tired')); vox['breath'] = [fade(norm(filt(br, 140, 5000), -20, win=.2), .01, .02)]
for f in sorted(glob.glob(ORIG + '/vox-lic/*.mp3')): n = os.path.basename(f)[:-4]; k, i = n.split('_'); pv.setdefault('l_' + k, []).append(std(rd(f), -14, 90, None, None, -40, .04, .12))

# ---------------------------------------------------------------- places. Loops overlap their own beginning, so the seam is silent.
def loop(x, xf=.8, db=-20): n = int(min(xf, len(x) / SR * .3) * SR); a = x[:n], x[-n:]; w = np.linspace(0, 1, n) ** .5; y = x[:-n].copy(); y[:n] = a[0] * w + a[1] * w[::-1]; return norm(y, db, .9, .4)
def hum(f0, d=4.0, buzz=.5, hiss=.03):
    n = int(d * SR); t = np.arange(n) / SR; f0 = round(f0 * d) / d; x = np.zeros(n)
    for h, a in ((1, .55), (2, 1), (3, .10), (4, .55), (6, .34), (8, .26), (10, .17), (12, .13), (14, .09), (16, .07), (20, .05), (24, .035), (30, .02), (36, .014)): x += a * (1 if h < 5 else buzz * 1.6) * np.sin(2 * np.pi * f0 * h * t + rng.uniform(0, 6.28)) * (1 + .10 * np.sin(2 * np.pi * round(rng.uniform(.3, 2.2) * d) / d * t + rng.uniform(0, 6)))
    nz = filt(np.tile(noise(n), 3), 1500, 7500)[n:2 * n]; return x / np.abs(x).max() + nz * hiss * (1 + .8 * np.sign(np.sin(2 * np.pi * f0 * 2 * t)))
def bed(d, lo, hi, db): n = int(d * SR); return loop(filt(noise(n + int(SR * 1.5)), lo, hi, 1), 1.2, db)
amb = {'hum0': norm(hum(60, 4, .35), -18, .9, .4), 'hum1': norm(hum(60.25, 4, .75, .05), -18, .9, .4), 'hum2': norm(hum(59.75, 4, 1.25, .08), -18, .9, .4), 'buzz': loop(filt(g('electric-buzz', 'buzz'), 200), .2, -17), 'air': bed(7, 40, 260, -22), 'vent': bed(6, 90, 900, -22), 'dungeon': loop(filt(g('loopable-dungeon-ambience', 'dungeon_ambient_1', 6, 30), 28), 3, -17), 'eerie1': loop(filt(g('4-atmospheric-ghostly-loops', 'atmoseerie01'), 30), 2.5, -17), 'eerie3': loop(filt(g('4-atmospheric-ghostly-loops', 'atmoseerie03'), 30), 2.5, -18), 'eerie4': loop(filt(g('4-atmospheric-ghostly-loops', 'atmoseerie04'), 30), 2.5, -17), 'drips': loop(filt(g('dripping-water-loop', 'atmo'), 60), 1.5, -18), 'boiler': loop(filt(g('steam-boiler-sound-loop', 'generator_loop', 1, 9), 30), 1.5, -16), 'machine': loop(filt(g(S2, 'loop_machine_02'), 40), 1.2, -18), 'water': loop(filt(g(WA, 'loop_water_02'), 60), 1.2, -18), 'gen': loop(filt(g('generator-loop', 'loop_generator_1'), 30), .8, -16), 'pump': loop(filt(g(LO, 'machine_08'), 30), .8, -17), 'fan': loop(filt(g(LO, 'machine_11'), 30), 1.0, -18), 'steamloop': loop(filt(g(S2, 'air_01', .3, 1.7), 200), .5, -19), 'static': loop(filt(g('radio-noise-1', 'radio_noise_loop', 3, 5), 300, 3400), .5, -19), 'alarm': loop(filt(g(LO, 'alarm_01'), 100), .02, -17), 'boil': loop(filt(g(LO, 'water_boiling'), 60), .8, -19)}

# ---------------------------------------------------------------- packing
table, info = {}, {}
def sheet(name, sprites, ch, kbps, sr=SR, base=OUT, gap=.07):
    parts, t = [], 0; head = np.zeros((int(.35 * SR), ch)); head[int(.1 * SR):int(.1 * SR) + 24] = .9; parts.append(head); t = len(head)
    for n, L in sprites.items():
        for x in L: x = x if x.ndim > 1 else np.repeat(x[:, None], ch, 1); table.setdefault(n, []).append([name, round(t / SR, 5), round(len(x) / SR, 5)]); parts += [x, np.zeros((int(gap * SR), ch))]; t += len(x) + int(gap * SR)
    y = np.concatenate(parts + [np.zeros((int(.2 * SR), ch))]).astype(np.float32); f = f'{base}/{name}.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-', '-ar', str(sr), '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-joint_stereo', '1', f], input=y.tobytes(), check=True); info[name] = dict(ch=ch, s=round(len(y) / SR, 1), kb=round(os.path.getsize(f) / 1024)); return f
sheet('near', near, 2, 160); sheet('far', {'f_' + k: v for k, v in far.items()}, 1, 96); sheet('foley', foley, 1, 96); sheet('vox', vox, 1, 64, 32000)
def wrap(x): n = int(.12 * SR); return np.concatenate([x[-n:], x, x[:n]])  # a little of the other end on both sides
sheet('amb', {'a_' + k: [wrap(v)] for k, v in amb.items()}, 1, 64, 32000)
json.dump(table, open(OUT + '/audio.json', 'w'), separators=(',', ':')); pub = dict(table); table.clear(); sheet('voxp', pv, 1, 64, 32000, PRIV); json.dump(table, open(PRIV + '/audiop.json', 'w'), separators=(',', ':'))
print(json.dumps(info)); print(len(pub), 'kinds', sum(len(v) for v in pub.values()), 'sprites')
