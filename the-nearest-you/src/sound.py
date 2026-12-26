"""Score and sound for THE NEAREST YOU. One theme, D minor, first heard in fragments, whole only once.
  python sound.py <part>      render one part (see PARTS) to /opt/work/stems/<part>.npy
  python sound.py mix         duck under the voice, balance, master"""
import json, os, sys; from instruments import *; from events import electron_times; from scipy.ndimage import uniform_filter1d
TL = json.load(open(os.environ.get('TL', '/opt/work/timeline.json'))); LN = TL['lines']; DUR = TL['dur']; O = '/opt/work/stems'; os.makedirs(O, exist_ok=True)
def A(i): return LN[i]['t0']
def B(i): return LN[i]['t1']
def X(i, w, n=0):
    h = [z for z in LN[i]['words'] if re.sub(r"[^a-z0-9']", '', z[0].lower()).startswith(w)]; return h[min(n, len(h) - 1)][1] if h else A(i)
R = np.random.default_rng(11)
class Bus:
    """Dry instruments, a shared hall, and things that need no room."""
    def __init__(s, a, b): s.a, s.b = a, b; s.dry, s.wet, s.raw = (Mix(b - a + 14) for _ in range(3))
    def pn(s, t, n, vel=.32, dur=6., p=0., wet=.55, felt=1.): t += R.normal(0, .010); x = pan(piano(n, vel, dur, felt), p + (m(n) - 60) * .012); s.dry.add(x, t - s.a, .62); s.wet.add(x, t - s.a, wet)
    def ce(s, t, n, dur=6., vel=.4, att=1.4, rel=2.6, p=.18, wet=.6, dark=1500, seed=0): x = pan(cello(n, dur, vel, att, rel, 'pp', dark, seed), p); s.dry.add(x, t - s.a, .55); s.wet.add(x, t - s.a, wet)
    def pd(s, t, ns, dur, vel=.30, att=5., rel=6., src='cello', dark=1100, seed=0, wet=.35): x = pad([m(n) for n in ns], dur, vel, att, rel, src, dark, seed); s.raw.add(x, t - s.a, .8); s.wet.add(x, t - s.a, wet)
    def fx(s, t, x, g=1., wet=0.): s.raw.add(x, t - s.a, g); s.wet.add(x, t - s.a, wet) if wet else None
    def done(s, rt=5.2, amt=.42):
        h = hall(rt, .45); w = s.wet.b; y = np.stack([fftconvolve(w[:, i], h[:, i])[:len(w)] for i in (0, 1)], 1).astype(np.float32); return hp(s.dry.b + s.raw.b + y * amt, 24)
# ------------------------------------------------------------------ the theme
#   eight bars of slow three; the last bar never lands
CH = [('D2', 'A2', 'E3', 'F3'), ('Bb1', 'F2', 'D3', 'A3'), ('A1', 'F2', 'C3', 'G3'), ('C2', 'G2', 'E3', 'A3'), ('G1', 'D2', 'Bb2', 'A3'), ('E2', 'C3', 'G3', 'C3'), ('Bb1', 'F2', 'D3', 'C4'), ('A1', 'E2', 'A2', 'D3')]
ME = [[(0, 'A4'), (1.5, 'F4'), (2, 'E4')], [(0, 'D4'), (2, 'F4')], [(0, 'C5'), (1.5, 'A4'), (2, 'G4')], [(0, 'A4')], [(0, 'Bb4'), (1.5, 'A4'), (2, 'F4')], [(0, 'E4'), (2, 'G4')], [(0, 'F4'), (1.5, 'E4'), (2, 'D4')], [(0, 'E4')]]
def theme(b, t, bars=range(8), bar=4.5, vel=.32, tr=0, left=True, right=True, sub=None, wet=.55, p=0., lv=.78, ret=.04, only=None):
    q = bar / 3
    for k, i in enumerate(bars):
        q2 = q * (1 + ret * k / max(1, len(bars) - 1)); 
        if left:
            for j, (n, o) in enumerate(zip(CH[i], (0, .5, 1.0, 1.5))): b.pn(t + o * q2, m(n) + tr, vel * lv * (.95 if j == 0 else .66), bar * 1.25, p - .12, wet)
        if right:
            for o, n in (sub or {}).get(i, ME[i]): b.pn(t + o * q2 + .012, m(n) + tr, vel * (1.12 if o == 0 else .86), bar * 1.1, p + .10, wet)
        t += q2 * 3
    return t
# ------------------------------------------------------------------ made sounds
def noise(d, c=1.): x = np.random.default_rng(int(d * 1000) + int(c * 77)).normal(0, 1, (int(d * SR), 2)).astype(np.float32); return x
def slow(n, f, seed, lo=0., hi=1.): r = np.random.default_rng(seed); k = max(4, int(n / SR * f) + 4); y = np.interp(np.linspace(0, k - 1, n), np.arange(k), r.random(k)); w = max(3, int(SR / f / 2)); y = np.convolve(np.pad(y, w, 'edge'), np.hanning(w) / np.hanning(w).sum(), 'same')[w:-w]; return (lo + (hi - lo) * y).astype(np.float32)
def air(d, a=140, b=900, g=.02, seed=1): x = bp(noise(d, seed), a, b, 1); return fade(x * slow(len(x), .22, seed, .45, 1.)[:, None] * g, 2.5, 3.)
def click(f=2300, g=.10, body=310):
    n = int(.12 * SR); t = np.arange(n) / SR; r = np.random.default_rng(int(f)); x = r.normal(0, 1, n) * np.exp(-t / .0016) * .8 + np.sin(2 * np.pi * f * t) * np.exp(-t / .004) * .4 + np.sin(2 * np.pi * body * t) * np.exp(-t / .016) * .5; y = np.zeros(n); d = int(.021 * SR); y += x; y[d:] += .45 * x[:-d]; return st(hp(st(y.astype(np.float32)), 160)[:, 0]) * g
def step(g=.12, f=66, seed=0, muff=420):
    n = int(.42 * SR); t = np.arange(n) / SR; r = np.random.default_rng(seed); f = f * r.uniform(.92, 1.08); x = np.sin(2 * np.pi * (f * t + 5 * (1 - np.exp(-t / .03)) * .3)) * np.exp(-t / .075) + .5 * r.normal(0, 1, n) * np.exp(-t / .013); h = int(r.uniform(.07, .10) * SR); y = x.copy(); y[h:] += .38 * x[:-h]; return st(lp(st(y.astype(np.float32)), muff, 2)[:, 0]) * g
def latch(g=.2): n = int(.7 * SR); y = np.zeros((n, 2), np.float32); s = step(1., 58, 3, 260); y[:len(s)] += s; c = click(1500, .20, 240); d = int(.030 * SR); y[d:d + len(c)] += c; return y * g
def bomber(d, g=.1, seed=2):
    """Four radial engines, far overhead, never quite in step."""
    n = int(d * SR); t = np.arange(n) / SR; y = np.zeros((n, 2), np.float32)
    for k, f in enumerate((54.2, 54.75, 55.4, 53.7)):
        ph = 2 * np.pi * np.cumsum(f * (1 + .0018 * (slow(n, .3, seed + k) - .5))) / SR; s = sum(np.sin(ph * h + k * h) / h ** 1.05 for h in range(1, 9)); y += pan(st(s.astype(np.float32)), (-.6, -.2, .25, .6)[k]) * .25
    y = lp(y, 260, 2) + bp(noise(d, 5), 70, 420, 1) * .10; return y * g
def gliss(d, f0, f1, g): n = int(d * SR); f = np.linspace(f0, f1, n); return fade(st((np.sin(2 * np.pi * np.cumsum(f) / SR)).astype(np.float32)), d * .4, d * .5) * g
def buzz(g=.05): n = int(1.05 * SR); t = np.arange(n) / SR; x = np.sign(np.sin(2 * np.pi * 157 * t)) * .5 + .3 * np.sin(2 * np.pi * 314 * t); x = x * (.75 + .25 * np.sin(2 * np.pi * 31 * t)); x = lp(st(x.astype(np.float32)), 620, 2) + bp(noise(1.05, 9), 900, 2600, 1) * .05; return fade(x, .03, .08) * g
def passing(d, g, lo, hi, peak=.5, w=.14, clack=0):
    n = int(d * SR); u = np.linspace(0, 1, n); e = np.exp(-((u - peak) / w) ** 2) + .12 * np.exp(-((u - peak) / (w * 2.4)) ** 2); x = bp(noise(d, lo), lo, hi, 1); y = x * e[:, None]; far_ = lp(x, 240, 1) * (e ** .5)[:, None] * 1.5; y = y * .8 + far_
    if clack:
        c = lp(noise(.09, 3) * np.exp(-np.arange(int(.09 * SR)) / SR / .014)[:, None], 1300, 1); tt = .1
        while tt < d - .4:
            for q in (0, .11): i = int((tt + q) * SR); y[i:i + len(c)] += c * e[i] * clack
            tt += .62
    a = (np.clip((u - peak) / w, -1, 1) + 1) * np.pi / 4; y = y * np.stack([np.cos(a), np.sin(a)], 1) * 1.3; return fade(y.astype(np.float32), .8, .8) * g
def reverse(x): return x[::-1].copy()
def loud(x): return float(np.sqrt((x ** 2).mean()) + 1e-9)

# ================================================================== parts
def cold():
    a, b = 0., A('m01') + 1; s = Bus(a, b); e = B('k05') + .55
    z = bomber(e, .115); n = len(z); u = np.arange(n) / SR; sw = sum(np.exp(-((u - c) / w) ** 2) for c, w in ((A('k01') + 4.5, 5.5), (X('k03', 'looked') + 1, 3.6), (X('k03', 'haze') + 1.5, 4.0), (X('k05', 'then') + 1.0, 4.2))); z = z * (np.clip(u / 7, 0, 1) * (.22 + .78 * np.clip(sw, 0, 1.15)))[:, None].astype(np.float32); s.fx(0, z)
    s.fx(0, pad([26, 38, 45], e, .30, 5., .5, 'cello', 700)[:n]); s.pn(1.2, 'D2', .30, 9); s.pn(X('k02', 'three'), 'A2', .22, 7); s.pn(X('k03', 'looked'), 'D3', .20, 7); s.pn(X('k03', "couldn't"), 'E3', .18, 7); s.pn(X('k03', 'haze'), 'F3', .18, 7); s.pn(B('k04') + .4, 'A2', .24, 8); s.pn(B('k04') + 1.6, 'E3', .20, 8); s.ce(X('k04', 'turned'), 'D2', 7, .30, 2.5, 3)
    s.fx(X('k05', 'then'), fade(pad([50, 57, 64], max(2., e - X('k05', 'then')), .30, 2.5, .05, 'cello', 2600)[:int((e - X('k05', 'then')) * SR)], 1.5, .02))
    for q in (s.dry.b, s.wet.b, s.raw.b): i = int((e - a) * SR); w = int(.02 * SR); q[i - w:i] *= np.linspace(1, 0, w)[:, None]; q[i:] = 0     # 11:02
    s2 = Bus(a, b); s2.fx(e + 2.2, gliss(8.5, 3520, 3515, .0016)); s2.pn(A('k06') + 1.2, 'D1', .30, 11, wet=.9); s2.pn(B('k06') + .6, 'D2', .22, 9, wet=.9)
    t = A('k07'); s2.pd(t - 1.8, ['Bb2', 'F3', 'A3', 'D4'], B('k07') - t + 1.5, .24, 4, 5, dark=1300); r = np.random.default_rng(3); q = t - .4; sc = ['D5', 'F5', 'A4', 'E5', 'C5', 'G4', 'A5', 'D4', 'F4']
    while q < B('k07') + .3: s2.pn(q, sc[r.integers(len(sc))], r.uniform(.13, .24), 5, r.uniform(-.5, .5), .8); q += r.uniform(.7, 1.9)
    t = A('k08'); s2.pd(t - .5, ['G2', 'D3', 'A3'], B('k08') - t + 1, .24, 3, 5, dark=900); L = B('k08') - X('k08', 'other') + 2; z = bomber(L, .05, 7); u = np.linspace(0, 1, len(z)); s2.fx(X('k08', 'other'), fade(z * (np.sin(np.pi * u) ** 1.3)[:, None].astype(np.float32), 2, 3)); s2.pn(X('k08', 'clear') + .2, 'A4', .20, 6); s2.pn(X('k08', 'just') + .1, 'E4', .16, 6); s2.pn(B('k08') + .5, 'D4', .18, 7)
    t = A('k09') - .6; s2.fx(t, air(B('k09') - t + 2, 200, 1500, .010, 4)); theme(s2, A('k09') + .2, [0, 1], 4.7, .24, left=False); q = theme(s2, A('k10') - .2, [2, 3, 4], 4.6, .27); s2.ce(A('k10') + 1, 'F3', 8, .24, 3, 4); s2.ce(A('k10') + 9, 'D3', 8, .26, 3, 5); s2.pd(A('k10') - 1, ['A2', 'E3', 'C4'], B('k11') - A('k10') + 2, .20, 5, 5, dark=1000)
    t = B('k11') + 1.6; s2.pn(t, 'Bb1', .42, 11, wet=.9); s2.pn(t + .03, 'F2', .30, 11, wet=.9); s2.pn(t + .06, 'D3', .28, 11, wet=.9); s2.pn(t + .09, 'A3', .28, 11, wet=.9); s2.pn(t + 1.7, 'F4', .28, 9, wet=.9); s2.pn(t + 3.4, 'E4', .24, 9, wet=.9); s2.ce(t + .2, 'Bb2', 5, .34, 2, 4); s2.ce(t + .2, 'F3', 5, .28, 2.5, 4, -.2)
    return a, s.done(5.5, .45)[:] + s2.done(6.0, .5)
MK = {2: ('D3', 'A3', 'D4', 'F4'), 1: ('D3', 'A3', 'E4'), 0: ('A5',)}
def chord(s, t, k, vel=.30):
    for i, n in enumerate(MK[k]): s.pn(t + .02 * i, n, vel * (1 if k else .8), 8, 0, .8)
def marks():
    a, b = A('m01') - 2, A('d01'); s = Bus(a, b); s.fx(a, air(b - a, 160, 700, .010, 6)); s.pd(A('m01') - .5, ['D2', 'A2'], B('m05') - A('m01'), .16, 4, 5, dark=700); chord(s, X('m02', 'circle') - .35, 2); chord(s, X('m03', 'circle') - .35, 1); chord(s, X('m04', 'empty') - .1, 0)
    t = B('m05') + 1.9; s.pn(t, 'D2', .32, 8, wet=.9); s.pn(t + .02, 'A2', .24, 8, wet=.9); return a, s.done()
def direction():
    a, b = A('d01') - 3, A('t01') - 1.5; s = Bus(a, b); s.pd(A('d01') - 1, ['D2', 'A2', 'E3'], A('d05') - A('d01'), .20, 4, 6, dark=800); s.ce(X('d02', 'direction') - .3, 'A3', 5, .28, .8, 3)
    for w, n, k in (('along', 'D3', 0), ('across', 'A3', 0), ('floors', 'D4', 0), ('time', 'E4', 0)): s.pn(X('d03', w, k), n, .27, 7)
    s.pn(X('d04', "that's"), 'D2', .30, 9); s.pn(X('d04', "that's") + .02, 'A2', .22, 9)
    t = A('d05') + 1.; r = 0; T = [81, 76, 74]
    while t < A('d06') + 1.5: k = min(1, (t - A('d05')) / 7); s.pn(t, T[r % 3] + (0 if r % 9 < 6 else -2), .07 + .10 * k, 2.6, .5 * np.sin(r * 2.1), .9, .8); t += .30 * (1 + .05 * np.sin(r)); r += 1        # a very small circle
    s.pd(A('d05') - .5, ['Bb1', 'F2', 'C3'], A('d06') - A('d05'), .22, 5, 5, dark=850); s.pd(A('d06') - 1, ['F2', 'C3', 'G3'], A('d07') - A('d06') + .5, .24, 3, 5, dark=1100); s.pd(X('d06', 'other') - .4, ['C3', 'G3', 'D4'], 5., .22, 1.6, 5, dark=1800, seed=4); s.pn(X('d06', 'other') - .1, 'D5', .18, 7, wet=.9)
    s.pd(A('d07') - .5, ['D2', 'D3'], B('d07') - A('d07') + 1.5, .19, 4, 4, dark=600); s.ce(A('d08') + .3, 'D3', B('d08') - A('d08') - .5, .20, 3, 3, -.1); s.pn(B('d08') + .4, 'A3', .20, 6); s.pn(B('d08') + 1.5, 'D4', .15, 6)
    s.fx(A('d10') - .4, air(B('d10') - A('d10') + 2, 180, 900, .008, 8)); s.pn(X('d10', 'two'), 'F3', .20, 7); s.pn(X('d10', 'pressed'), 'E3', .20, 7); s.pn(X('d10', 'no'), 'D3', .18, 7)
    q = Bus(a, b); theme(q, A('d11') + .3, [0, 1, 2, 3], 4.5, .36, left=True); z = q.done(4.5, .9); z = lp(z, 520, 2) * 1.15; s.fx(a, z[:int((b + 3 - a) * SR)], 1.); s.pd(A('d11') - .5, ['D2', 'A2', 'C3'], B('d11') - A('d11') + 3, .20, 4, 6, dark=700)     # the theme, as if from the next room
    return a, s.done()
def distance():
    a, b = A('t01') - 6, A('e01') - 1; s = Bus(a, b); t = B('d11') + 3.0; s.pn(t, 'G1', .32, 9, wet=.9); s.pn(t + .02, 'D2', .24, 9, wet=.9)
    s.pd(A('t01') - 1.4, ['G1', 'D2', 'A2', 'D3'], A('t04') - A('t01') + 1, .26, 6, 7, dark=900); s.pd(A('t01') + 2, ['A4', 'E5'], B('t03') - A('t01') - 3, .055, 8, 8, src='piano', dark=3200, seed=5); s.ce(X('t02', 'flat') - .3, 'D3', 9, .24, 3, 4); s.ce(X('t03', 'edge') - .5, 'A2', 9, .24, 3, 4, -.2)
    r = np.random.default_rng(9); q = A('t04') + .4; sc = ['D5', 'A4', 'E5', 'F4', 'C5', 'G4']
    while q < X('t05', 'ten', 1): s.pn(q, sc[r.integers(6)], r.uniform(.12, .20), 4, r.uniform(-.6, .6), .8); q += r.uniform(.5, 1.7) * (1 if q < A('t05') else .5)
    s.pd(A('t04') - .5, ['D2', 'A2', 'F3'], A('t06') - A('t04') + 1, .21, 4, 5, dark=900); s.pn(X('t05', 'somebody') - .1, 'D3', .30, 9); s.pn(X('t05', 'somebody') - .08, 'A3', .24, 9); s.pn(X('t05', 'room'), 'E4', .20, 8)
    pat = [62, 69, 64, 65, 72, 67, 69, 60]; q = A('t06') + .3; k = 0; rep = X('t06', 'repeating') - .4                     # every order of the same notes, until one comes round again
    while q < B('t06') + 2.0:
        P_ = pat if q > rep else list(np.random.default_rng(k // 8 + 40).permutation(pat)); s.pn(q, P_[k % 8] + (0 if k // 8 % 2 else 12), (.13 if q < rep else .19) * (1.15 if k % 8 == 0 else .9), 2.8, .4 * np.sin(k * 1.3), .7, .9); q += .34; k += 1
    s.pd(A('t06') - .5, ['Bb1', 'F2', 'C3'], A('t07') - A('t06'), .20, 4, 5, dark=800); s.pd(A('t07') - .8, ['G2', 'D3', 'Bb3'], A('t08') - A('t07'), .20, 3, 4, dark=900)
    for (i, w, k), n, v in zip((('t08', 'ten', 0), ('t08', 'ten', 1), ('t08', 'twenty', 0)), ('D3', 'D2', 'D1'), (.36, .42, .50)): s.pn(X(i, w, k) - .05, n, v, 11, wet=.9)
    e = B('t09') + .8; u = X('t09', 'write') - .5; z = pad([38, 45, 50, 57, 62, 64], e - u, .42, (e - u) * .85, .06, 'piano', 2600, 3)[:int((e - u) * SR)]; s.fx(u, fade(z, (e - u) * .7, .05), .8); w = bp(noise(e - u, 6), 500, 5000, 1); s.fx(u, fade(w * (np.linspace(0, 1, len(w)) ** 3)[:, None].astype(np.float32), .1, .03), .022)
    V = [{0: [(0, 'A4'), (1.5, 'F4'), (2, 'E4')]}, {0: [(0, 'A4'), (1.5, 'F4'), (2, 'G4')]}, {0: [(0, 'A4'), (1.5, 'E4'), (2, 'E4')]}, {0: [(0, 'A4'), (1.5, 'F4'), (2, 'D4')]}, {0: [(0, 'A4'), (1.5, 'A4'), (2, 'E4')]}]     # the same phrase, one note out
    for i, t in enumerate((A('t10') - .3, X('t11', 'one', 1), X('t11', 'one', 2), X('t11', 'one', 3), X('t11', 'one', 3) + 4.6)): theme(s, t + .1, [0], 3.3, .25, sub=V[i])
    s.pd(A('t10') - .5, ['D2', 'A2'], A('t12') - A('t10') + 1, .17, 4, 6, dark=700)
    t = X('t12', 'switched') - .06; s.fx(t, click(2300, .10), 1., .25); s.pd(A('t12') - .5, ['Bb1', 'F2', 'A2', 'D3'], B('t13') - A('t12') + 1.5, .22, 4, 7, dark=850); [s.pn(t + .25 + i * 1.5, 'A5', .19 * .78 ** i, 6, -.55, .95) for i in range(5)]; s.ce(A('t13') - .5, 'D3', B('t13') - A('t13') + 1, .24, 2.5, 4)
    s.pn(X('t13', 'coincidence'), 'F4', .20, 7); s.pn(X('t13', 'name'), 'E4', .20, 8); return a, s.done(6.5, .5)
def branch():
    a, b = A('e01') - 6, A('e11') - 1; s = Bus(a, b); t = B('t13') + 3.0; s.pn(t, 'Bb1', .32, 9, wet=.9); s.pn(t + .02, 'F2', .24, 9, wet=.9)
    s.fx(A('e01') - 1.6, air(B('e01') - A('e01') + 3.5, 250, 3200, .016, 12)); s.pd(A('e01') - 1, ['D2', 'A2', 'E3'], B('e01') - A('e01') + 1, .19, 4, 4, dark=800); s.pn(X('e01', 'mother'), 'F4', .19, 7); s.pn(X('e01', 'school'), 'E4', .17, 7); s.pn(X('e01', 'different'), 'C4', .18, 7); s.pn(X('e01', 'small'), 'A5', .15, 6)
    f = X('e02', 'dot') - .25; o1, o2 = X('e02', 'another') + .1, X('e02', 'another', 1) + .1; T_ = electron_times((f, o1, o2, X('e03', "that's") + .3), 90); r = np.random.default_rng(2); Q = [74, 81, 69, 77, 76, 86, 72, 84, 79, 65]        # one sound per electron, for as long as they can be counted
    for i, t in enumerate(T_): s.pn(t, Q[r.integers(len(Q))] if i else 74, .24 if i < 3 else r.uniform(.07, .17) * (1 - .6 * i / 90), 2.2 if i > 2 else 5, r.uniform(-.8, .8), .8, .7)
    e = X('e03', 'only') + .5; n0 = T_[-1] - 1.2; z = pad([74, 77, 81, 86], max(3., e - n0), .16, 2.5, 2.5, 'piano', 4200, 7); s.fx(n0, z); t = X('e03', 'only') - .8; L = A('e04') - t + 1; u = np.arange(int(L * SR)) / SR; w = sum(np.sin(2 * np.pi * h * u) for h in (146.83, 147.63, 220.0, 221.1, 293.66, 294.9)); s.fx(t, fade(st((w * .0065).astype(np.float32)), 2.2, 2.2), 1., .3)
    s.pd(A('e04') - .5, ['D2', 'A2'], B('e05') - A('e04'), .19, 3, .4, dark=700); t = X('e04', 'two')
    for q in np.arange(t, X('e05', "it's") - .3, 1.25): s.pn(q, 'D4', .20, 3, -.95, .5); s.pn(q + .004, 'D4', .20, 3, .95, .5)      # the same note, in two places
    s.pn(X('e05', "it's") + .1, 'D4', .24, 6, -.95, .5); s.pn(B('e06') + .5, 'D4', .09, 7, .95, 1.4)
    s.fx(A('e07') - .6, air(B('e07') - A('e07') + 2, 150, 700, .010, 3))
    for i, n in enumerate(('G2', 'F3', 'A3', 'D4')): s.pn(A('e07') + .4 + .03 * i, n, .22, 8)
    for i, n in enumerate(('C3', 'E3', 'Bb3', 'D4')): s.pn(X('e07', 'princeton') + .03 * i, n, .21, 8)
    for i, n in enumerate(('F2', 'E3', 'A3', 'C4')): s.pn(X('e07', 'slosh') + .03 * i, n, .21, 8)
    s.pn(X('e07', 'asked') + .2, 'A4', .22, 7); t = A('e08'); [s.pn(t + .02 * i, n, .30, 9, wet=.8) for i, n in enumerate(('D2', 'A2', 'F3', 'A3'))]
    # a canon that starts in unison and drifts apart
    ML = [69, 65, 64, 62, 65, 72, 69, 67, 69, 70, 69, 65, 64, 67, 65, 64]; lk = X('e09', 'look'); t = A('e09') + .4; i = 0; dl = 0.
    while t < B('e09') + 1.0: n = ML[i % 16]; s.pn(t, n, .21, 3.4, -.7, .6); d_ = 0 if t < lk else min(.62, (t - lk) * .034); n2 = n if t < lk + 5 or i % 4 else n + (3 if i % 8 else -5); s.pn(t + d_, n2 - (0 if t < lk else 0), .21, 3.4, .7, .6); t += 1.02; i += 1
    s.pd(A('e09') - .3, ['D2', 'A2'], B('e09') - A('e09') + 1, .17, 4, 4, dark=700); [s.pn(A('e10') - .2 + .03 * i, n, .30, 10, wet=.8) for i, n in enumerate(('Bb1', 'F2', 'D3', 'A3'))]; s.ce(X('e10', 'branches') - .4, 'F3', 6, .26, 2, 4); s.ce(X('e10', 'none') - .2, 'D3', 6, .28, 2, 4, -.2); [s.pn(X('e10', 'none') + .03 * i, n, .24, 9) for i, n in enumerate(('G1', 'D2', 'Bb2'))]; s.pn(B('e10') + .6, 'A4', .20, 8)
    return a, s.done(5.0, .45)
def branch2():
    a, b = A('e11') - 2, A('s01') - 1.; s = Bus(a, b); r = np.random.default_rng(6); s.pd(A('e11') - 1, ['D2', 'A2', 'E3'], A('e13') - A('e11'), .20, 4, 5, dark=850); T0 = A('e11') + .1; V = [(0., 0)]
    for g in range(4): V += [(v + .16 * (g + 1) * r.uniform(.5, 1.3), c + int(r.choice([-5, 3, 7, -2]))) for v, c in V[:2 ** g]]        # every note splits
    for i, n in enumerate([62, 65, 64, 60, 62, 69, 67, 64, 65, 62]):
        t = T0 + i * 1.75; k = min(16, 2 ** (i // 2))
        if t < B('e12') + .5: [s.pn(t + v, n + c, .20 / k ** .45, 3.2, (j % 5 - 2) * .4, .7) for j, (v, c) in enumerate(V[:k])]
    u = X('e13', 'disturb') - .4; e = B('e13') + 1.6; s.fx(u, air(e - u, 220, 1400, .030, 21)); s.fx(u, pan(air(e - u, 300, 900, .022, 22), .6)); pt = [57, 62, 64, 69, 65, 72, 67, 64]; t = u + .3; i = 0
    while t < e - .5: q = (t - u) / (e - u); n = pt[i % 8]; s.pn(t, n, .15, 2.4, -.7, .6); j = min(.5, max(0, q - .25) ** 2 * 1.4); s.pn(t + r.normal(0, j), n if r.random() > (q - .3) * 1.6 else int(r.choice(pt)) + int(r.choice([0, 12, -12])), .15, 2.4, .7, .6); t += .46; i += 1
    s.pd(A('e13') - .5, ['G1', 'D2', 'A2'], B('e13') - A('e13') + 1, .20, 4, 5, dark=800); t = A('e14') - .6; e = X('e14', 'and') - .3; z = bomber(e - t + 1, .085, 9); s.fx(t, fade(z, 4, 2.5)); s.pd(t, ['D2', 'A2', 'D3'], e - t, .22, 3, 3, dark=900)
    t = X('e14', 'and') - .4; s.pd(t, ['Bb1', 'F2', 'D3', 'A3', 'C4'], 9., .27, 3, 7, dark=1500); [s.pn(t + .3 + .05 * i, n, .28, 10, wet=.8) for i, n in enumerate(('Bb1', 'F2', 'D3', 'A3'))]; [s.pn(t + 2.4 + i * 1.6, n, .22, 7, wet=.8) for i, n in enumerate(('F4', 'C5', 'A4', 'G4', 'F4'))]; s.ce(t + 1, 'D3', 9, .26, 3, 5)
    t = B('e14') + 4.3; s.pn(t, 'D2', .32, 9, wet=.9); s.pn(t + .02, 'F2', .20, 9, wet=.9); return a, s.done(5.5, .47)
def stranger():
    a, b = A('s01') - 3, A('s09') - .5; s = Bus(a, b); s.fx(a, air(b - a, 150, 600, .008, 14)); s.pd(A('s01') - 1, ['D2', 'A2', 'E3'], A('s03') - A('s01') + 1, .18, 4, 4, dark=800); t = theme(s, A('s01') + .2, [0, 1, 2, 3], 4.7, .28)
    h = X('s03', 'and', 1); s.pn(A('s03') + .2, 'Bb3', .20, 6); s.fx(h - 1.15, latch(.26), 1., .35); s.pn(h + .15, 'D4', .26, 6, -.7); s.pn(h + .17, 'D4', .26, 6, .7); s.pn(h + 2.0, 'E4', .22, 6, .7); s.pn(h + 2.0, 'D4', .22, 6, -.7)
    t = A('s04') + .8; q = theme(s, t, [4, 5, 6, 7], 4.6, .26, p=-.35); theme(s, t + .22, [4, 5, 6], 4.75, .15, left=False, p=.75, sub={4: [(0, 'Bb4'), (1.5, 'A4'), (2, 'G4')], 5: [(0, 'E4'), (2, 'C5')], 6: [(0, 'F4'), (1.5, 'G4'), (2, 'A4')]}); s.pd(A('s05') - .5, ['Bb1', 'F2', 'D3'], A('s06') - A('s05') + .6, .19, 5, 5, dark=850); s.pn(X('s05', 'keys'), 'A5', .14, 5, .4, .9); s.pn(X('s05', 'coffee'), 'F4', .18, 6); s.pn(X('s05', 'someone'), 'D4', .18, 7)
    f = X('s06', 'sound') - .6
    for i in range(7): [s.fx(f + i * .95 + j * .475 - .10, pan(step(.085 + .012 * i, 70, i * 2 + j, 380 + 45 * i), -.2 + .06 * i), 1., .5) for j in (0, 1)]; s.fx(f + i * .95, click(2100 + i * 40, .022), 1., .6)
    s.pd(A('s06') - .8, ['G1', 'D2', 'A2', 'Bb2'], A('s07') - A('s06') + 1, .20, 4, 5, dark=850); s.ce(A('s06') + .5, 'D3', 9, .30, 3, 4); s.ce(X('s06', 'somebody', 1) - .3, 'F3', 8, .33, 2.5, 5); s.pn(X('s06', 'without'), 'A3', .22, 8)
    t = A('s07') - .3; L = B('s07') + 3.2 - t                      # two cellos that come within a semitone of meeting
    for k, (n0, n1, n2, p) in enumerate(((65, 63, 67, -.5), (57, 62, 55, .5))): s.ce(t, n0, L * .34, .33, 1.6, 2.2, p, seed=k); s.ce(t + L * .32, n1, L * .28, .36, 1.4, 2.0, p, seed=k + 3); s.ce(t + L * .60, n2, L * .32, .32, 1.6, 4, p, seed=k + 6)
    s.pd(t, ['D2', 'A2'], L, .17, 3, 5, dark=700); t = X('s08', 'over') - .9; d = A('s09') - .8 + .4 - t; s.fx(t, passing(d, .19, 70, 900, .5, .17, .5)); s.pd(A('s08') - .4, ['Bb1', 'F2'], B('s08') - A('s08') + 3, .19, 3, 4, dark=700); s.pn(X('s08', 'stranger'), 'D4', .21, 7); s.pn(B('s08') + 1.6, 'A3', .18, 8); return a, s.done(5.2, .45)
def stranger2():
    a, b = A('s09') - 2, A('h01') - 1.2; s = Bus(a, b); q0 = A('s16') - .9; s.fx(a, air(b - a, 150, 600, .008, 15)); s.pd(A('s09') - .5, ['D2', 'A2', 'C3'], A('s10') - A('s09'), .19, 4, 4, dark=750); s.pn(X('s09', 'first'), 'F3', .20, 7); s.pn(X('s09', 'longer'), 'E3', .20, 8); s.pn(X('s09', 'stay') + .1, 'D3', .22, 9)
    theme(s, A('s10') + .2, [4, 5, 6], 4.2, .27, tr=0); s.ce(A('s10') + 1, 'Bb2', 9, .25, 3, 4); t = X('s11', 'no'); s.fx(t - .08, click(2200, .12), 1., .3); s.fx(X('s11', 'that') + .32, click(1900, .07), 1., .4); s.pn(t, 'D1', .30, 10, wet=.8)
    c = X('s12', "didn't") - 1.9; s.fx(c - .8, passing(5.4, .22, 300, 4200, .52, .16)); s.pd(A('s12') - .5, ['D2', 'Eb3'], A('s14') - A('s12'), .19, 4, 5, dark=750); r = X('s12', 'phone') - .3; [s.fx(r + k, buzz(.075), 1., .15) for k in (0, 2.6, 5.2) if r + k < A('s13') - .6]
    s.pn(X('s12', 'car') + .3, 'D1', .34, 9, wet=.9); t = A('s13') + .2
    for w, n in (('late', 'F3'), ('yours', 'E3'), ('picture', 'C4'), ('never', 'A3')): s.pn(X('s13', w), n, .18, 8)
    z = Bus(a, b); theme(z, A('s14') + .2, [0, 1, 2], 4.4, .34); y = z.done(4., .8); y = lp(y, 620, 2) * 1.1; s.fx(a, y[:int((q0 - a) * SR)], .9)        # from the next room again
    for t0, d in ((X('s14', 'moving') - .2, 2.3), (X('s15', 'just') - .6, 1.9)): [s.fx(t0 + (k + .8) * d / 5.5, step(.075, 62, k, 300), 1., .4) for k in range(5)]
    s.ce(A('s15') + .1, 'A2', max(2., B('s15') - A('s15')), .26, 2, 2)
    for q in (s.dry.b, s.raw.b, s.wet.b): i = int((q0 - a) * SR); w = int(1.6 * SR); g = np.ones(len(q), np.float32); g[i - w:i] = np.linspace(1, 0, w) ** 1.5; g[i:] = 0; q *= g[:, None]
    e = Bus(a, b); e.fx(q0 - 2, air(b - q0 + 3, 150, 800, .012, 16)); t = B('s17') + 1.0                                  # silence, then all of it
    for i, n in enumerate(('D2', 'A2', 'F3', 'A3')): e.pn(t + .03 * i, n, .42, 8, wet=.8)
    theme(e, t, [0, 1], 4.6, .42); e.ce(t, 'D3', 5, .40, 1.4, 3); e.ce(t + 4.6, 'F3', 5, .40, 1.5, 4); e.ce(t, 'A3', 9, .28, 2, 4, -.3); e.pd(t - .5, ['D2', 'A2', 'D3', 'F3', 'A3'], 9, .30, 2.2, 5, dark=1500); return a, s.done(5.2, .45) + e.done(6., .5)
def everett():
    a, b = A('h01') - 4.5, A('z01') - 2; s = Bus(a, b); t = B('s17') + 9.6; s.pn(t, 'G1', .26, 9, wet=.9); s.fx(a + 2, air(b - a - 2, 140, 550, .008, 17)); ALT = {0: [(0, 'A4'), (2, 'F4')], 1: [(0, 'E4'), (1.5, 'F4')], 2: [(0, 'D4')]}
    theme(s, A('h01') + .4, [4, 5], 4.8, .24); theme(s, X('h02', 'copenhagen') + .8, [6, 7], 4.8, .22, sub={7: [(0, 'E4')]}); theme(s, X('h02', 'stationery') - .3, [2, 3], 4.8, .21)
    f = X('h03', 'pentagon') - .5; r = np.random.default_rng(5); sc = [86, 84, 81, 79, 77, 76, 74, 72, 69, 67, 65, 64, 62, 60, 57, 53, 50, 46, 41, 38]; q = f; e = B('h04') + 1.5; k = 0
    while q < e: u = (q - f) / (e - f); s.pn(q, sc[min(19, int(u * 19 + r.random()))], r.uniform(.10, .18) * (1 - .35 * u), 3.5, r.uniform(-.7, .7), .85); q += .24 + .9 * u ** 1.4 + r.uniform(0, .12); k += 1               # lights going out
    s.pd(X('h03', 'pentagon') - 1, ['G1', 'D2', 'Ab2'], e - f, .20, 5, 6, dark=650); t = A('h05'); s.pn(t + .3, 'D2', .24, 9); s.pn(t + .35, 'A2', .18, 9); s.pn(X('h05', 'smoked'), 'F3', .18, 7); s.pn(X('h05', 'say'), 'E3', .17, 7); s.ce(X('h05', 'july') - .4, 'D2', B('h05') - X('h05', 'july') + 1.5, .30, 3, 4); s.pn(X('h05', 'fifty'), 'D3', .20, 9)
    s.ce(A('h06') + 1.0, 'A2', B('h06') - A('h06') - 1, .17, 5, 5); s.pn(X('h06', 'arms'), 'F4', .17, 8); s.pn(X('h06', 'lifted'), 'E4', .16, 8); s.pn(B('h06') + .4, 'D4', .19, 10); s.pn(B('h06') + .42, 'Bb2', .16, 10)
    theme(s, A('h09') + .3, [6, 7, 4, 5], 5.0, .20, left=True); s.pn(B('h09') + .5, 'A2', .18, 10); s.pn(B('h09') + 1.9, 'E3', .14, 10)
    w = X('h07', 'every'); s.pd(w - 1, ['D2', 'A2', 'F3'], B('h07') - w + 1, .20, 4, 4, dark=1000); theme(s, w - .2, [0, 1, 2], (X('h07', 'says') - w) / 3.05, .31); s.ce(w + .5, 'D3', 7, .30, 2.5, 4); s.ce(X('h07', 'looks') - .5, 'F3', 6, .30, 2, 4); [s.pn(X('h07', 'says') + .1 + .03 * i, n, .30, 9, wet=.8) for i, n in enumerate(('C2', 'G2', 'E3', 'A4'))]
    t = A('h08') - .2; L = B('h08') + 3.6 - t                     # a major second that is held and never closes
    s.ce(t, 'D3', L, .30, 3, 4, -.6, seed=1); s.ce(t + .6, 'E3', L - .6, .30, 3, 4, .6, seed=2); s.pn(X('h08', 'cruel'), 'D2', .24, 10); s.pn(X('h08', 'touch') + .1, 'A2', .22, 9); s.pn(X('h08', 'none'), 'F2', .22, 9); s.pn(B('h08') + .5, 'D2', .24, 10); return a, s.done(5.5, .46)
def ending():
    a, b = A('z01') - 3, DUR; s = Bus(a, b); s.fx(a, air(A('z07') - a, 150, 600, .008, 18)); t0 = X('z02', 'nobody'); d = A('z03') - .7 + .5 - (A('z01') - 2.0 - .25); u = A('z01') - 2.25; k0 = t0 - u
    s.pd(A('z01') - 1.5, ['D2', 'A2', 'E3'], A('z03') - A('z01') + 1, .18, 3, 4, dark=750)
    for i, n in zip(range(5, -1, -1), ('A4', 'F4', 'D4', 'A3', 'E3', 'D3')): t = u + k0 + (5 - i) * (d - k0 - 1.8) / 6; s.fx(t, click(2000 + i * 70, .03 + .012 * (5 - i)), 1., .5); s.pn(t + .06, n, .20, 8)
    chord(s, X('z03', 'imagined') - .35, 0); chord(s, X('z04', 'proposed') - .35, 1); chord(s, X('z05', 'proposed') - .35, 1); t = X('z06', 'observed') + .3; [s.pn(t + .03 * i, n, .38, 11, wet=.9) for i, n in enumerate(('D2', 'A2', 'D3', 'F3', 'A3', 'D4'))]; s.ce(t, 'D3', 5, .30, 2, 4)
    l = X('z07', 'light') - .78; nb = X('z07', 'somebody') - .08; s.fx(l, click(2300, .05), 1., .3); s.pd(A('z07') - 1.2, ['Bb1', 'F2', 'D3'], B('z08') - A('z07') + 1, .22, 3, 5, dark=1000); s.pn(l + .15, 'Bb1', .28, 8); s.pn(l + .18, 'F2', .22, 8); s.pn(l + .21, 'D3', .22, 8); s.pn(l + 1.5, 'F4', .22, 7); s.fx(nb, click(2150, .03), 1., .5); [s.pn(nb + .15 + .03 * i, n, v, 9, wet=.8) for i, (n, v) in enumerate((('C2', .24), ('G2', .20), ('E3', .20), ('G4', .24)))]
    t = B('z08') + .5; [s.pn(t + .04 * i, n, v, 13, wet=.9) for i, (n, v) in enumerate((('D1', .34), ('D2', .36), ('A2', .30), ('E3', .28), ('A3', .28)))]; s.pn(t + 2.2, 'E4', .26, 11, wet=.9); s.pn(t + 4.6, 'F#4', .28, 12, wet=.9)        # minor, until the neighbour's light
    s.ce(t + .3, 'D3', 9, .36, 2.5, 6); s.ce(t + 4.5, 'F#3', 7, .28, 2.5, 6, -.3); s.ce(t + .3, 'A2', 11, .28, 3, 6, .4); s.pd(t, ['D2', 'A2', 'D3'], 10, .26, 3, 7, dark=1300); e = TL['end']; theme(s, e + .8, [0, 1, 2], 4.7, .26); q = e + .8 + 14.4; [s.pn(q + .04 * i, n, .24, 12, wet=.9) for i, n in enumerate(('D2', 'A2', 'E3', 'F#3'))]; return a, s.done(6.5, .5)
PARTS = dict(cold=cold, marks=marks, direction=direction, distance=distance, branch=branch, branch2=branch2, stranger=stranger, stranger2=stranger2, everett=everett, ending=ending)

def mix():
    import pyloudnorm as pl
    N = int(DUR * SR); bed = np.zeros((N, 2), np.float32)
    for p in PARTS: d = np.load(f'{O}/{p}.npz'); i = int(float(d['a']) * SR); x = d['x'].astype(np.float32); x = x[-i:] if i < 0 else x; i = max(i, 0); n = min(len(x), N - i); bed[i:i + n] += x[:n]
    vo, _ = sf.read('/opt/work/vo.wav', dtype='float32'); vo = vo[:N]; r = np.random.default_rng(3); n = int(.35 * SR); t = np.arange(n) / SR; ir = np.zeros((n, 2)); ir[:, 0] = r.normal(0, 1, n) * np.exp(-t / .055); ir[:, 1] = r.normal(0, 1, n) * np.exp(-t / .055); ir[:int(.004 * SR)] = 0; ir = bp(ir.astype(np.float32), 180, 5200, 1); ir /= np.sqrt((ir ** 2).sum(0)); rm = np.stack([fftconvolve(vo, ir[:, k])[:N] for k in (0, 1)], 1).astype(np.float32); V = st(vo) + rm * .05           # a small, dry room
    e = np.sqrt(np.maximum(uniform_filter1d(vo.astype(np.float64) ** 2, 4800, mode='constant'), 0)); on = (e > .012).astype(np.float32); w = int(.55 * SR); h = np.hanning(2 * w); on = np.clip(fftconvolve(np.pad(on, w), h / h.sum(), 'same')[w:-w] * 1.6, 0, 1); duck = 10 ** (-5.0 * on / 20); lowm = bp(bed, 220, 3200, 1); B_ = (bed - lowm * (.22 * on)[:, None]) * duck[:, None]
    hop = 480; pw = lambda z, w: np.sqrt(np.convolve((bp(st(z) if z.ndim == 1 else z, 300, 4000, 1) ** 2).mean(1)[:N // hop * hop].reshape(-1, hop).mean(1), np.hanning(w) / np.hanning(w).sum(), 'same')) + 1e-6
    q = np.clip(20 * np.log10(pw(vo, 150) / pw(B_, 150)) - 11, -8, 0) * on[:N // hop * hop:hop]; q = np.convolve(q, np.hanning(140) / np.hanning(140).sum(), 'same'); B_ = B_ * (10 ** (np.interp(np.arange(N), np.arange(len(q)) * hop, q) / 20)).astype(np.float32)[:, None]      # wherever the music still crowds a word, it steps back a little further
    bg = float(os.environ.get('BED', 1.)); M_ = V * 1.0 + B_ * bg; mt = pl.Meter(SR); L = mt.integrated_loudness(M_); g = 10 ** ((float(os.environ.get('LUFS', -16.5)) - L) / 20); M_ = M_ * g; pk = 10 ** (-1.3 / 20); a = np.abs(resample_poly(M_, 2, 1, axis=0)).max(1).reshape(-1, 2).max(1); w = 240; gr = np.minimum(1, pk / np.maximum(a, 1e-9)); k = -np.lib.stride_tricks.sliding_window_view(np.pad(-gr, (w, w), constant_values=-1), 2 * w + 1).max(-1); h = np.hanning(w); gr = fftconvolve(np.pad(k, w, mode='edge'), h / h.sum(), 'same')[w:-w]; M_ = M_ * gr[:, None].astype(np.float32); M_[-SR:] *= np.linspace(1, 0, SR)[:, None]
    sf.write('/opt/work/mix.wav', M_, SR, subtype='PCM_24'); sf.write('/opt/work/bed.wav', (B_ * g).astype(np.float32), SR, subtype='FLOAT'); sf.write('/opt/work/voice_only.wav', (V * g).astype(np.float32), SR, subtype='FLOAT'); print('gain', round(20 * np.log10(g), 1), 'integrated', round(mt.integrated_loudness(M_), 2), 'voice', round(mt.integrated_loudness(V * g), 2), 'bed', round(mt.integrated_loudness(B_ * g), 2), 'peak dB', round(20 * np.log10(np.abs(M_).max()), 2), 'min limiter dB', round(20 * np.log10(gr.min()), 2))
if __name__ == '__main__':
    p = sys.argv[1]
    if p == 'mix': mix()
    else: a, x = PARTS[p](); np.savez(f'{O}/{p}.npz', a=a, x=x); print(p, round(a, 1), round(len(x) / SR, 1), 'rms dB', round(20 * np.log10(loud(x)), 1), 'peak', round(20 * np.log10(np.abs(x).max()), 1), flush=True)
