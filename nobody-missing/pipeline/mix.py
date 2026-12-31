"""Dialogue, effects, ambience and score -> stereo mix. Cues come from the same show file that draws the picture, so nothing can drift."""
import sys, json, os, numpy as np, soundfile as sf; sys.path.insert(0, '/tmp/claude-0/s/580219458783/scratchpad/derry/t')
from scipy.signal import resample_poly, butter, sosfilt, fftconvolve
import show
S = '/tmp/claude-0/s/580219458783/scratchpad'; R = f'{S}/derry'; SR = 48000
def load(n):
    if n.startswith('v:'): p = f'{R}/voices/final/{n[2:]}.wav'
    else: p = next((q for q in (f'{R}/sfx/{n}.wav', f'{R}/music/{n}.wav', f'{S}/sfx/raw/{n}.wav', f'{S}/sfx/raw/{n}.mp3') if os.path.exists(q)), None)
    if p is None or not os.path.exists(p): print('MISSING', n); return None
    x, r = sf.read(p, dtype='float32', always_2d=True); x = resample_poly(x, SR // np.gcd(SR, r), r // np.gcd(SR, r), axis=0) if r != SR else x; return x if x.shape[1] == 2 else np.repeat(x[:, :1], 2, 1)
_c = {}
def get(n):
    if n not in _c: x = load(n); _c[n] = x if x is None or n.startswith(('v:', 'mus_')) or n in LOUD else x / (np.abs(x).max() + 1e-9) * .7
    return _c[n]
LOUD = set()
lp = lambda x, f: sosfilt(butter(2, f / (SR / 2), 'low', output='sos'), x, axis=0); hp = lambda x, f: sosfilt(butter(2, f / (SR / 2), 'high', output='sos'), x, axis=0)
def ir(d, br, seed=1): r = np.random.RandomState(seed); t = np.arange(int(d * SR)) / SR; h = r.randn(len(t), 2) * np.exp(-6.9 * t / d)[:, None]; h = lp(h, br); return (h / np.sqrt((h ** 2).sum(0))).astype(np.float32)
ROOM = dict(dry=(.25, 5000, .04), room=(.45, 4200, .1), hall=(1.5, 3600, .2), big=(3.6, 2600, .3), car=(.16, 2600, .1), out=(.3, 3000, .03), under=(1.6, 700, .5), pa=(1.7, 3000, .34), phone=(.1, 3000, .02), head=(.5, 5000, .07))
def verb(x, k): d, br, m = ROOM[k]; w = np.stack([fftconvolve(x[:, i], ir(d, br)[:, i]) for i in (0, 1)], 1); y = np.zeros_like(w); y[:len(x)] = x; return y * (1 - m * .4) + w * m
def fxv(x, fx):
    if fx == 'phone': y = hp(lp(x, 3100), 420); return np.tanh(y * 3.2) * .42
    if fx == 'pa': y = hp(lp(x, 3800), 380); return np.tanh(y * 2.4) * .5
    if fx == 'under': return lp(x, 950) * 1.5
    if fx == 'far': return hp(lp(x, 2600), 250) * .6
    if fx == 'tape': y = hp(lp(x, 4200), 200); return np.tanh(y * 1.8) * .62
    return x
def tame(x, top):
    """look-ahead peak limiter: the gain dips smoothly before a hit instead of flattening it"""
    from scipy.ndimage import maximum_filter1d, uniform_filter1d; w = SR // 100; e = maximum_filter1d(np.abs(x).max(1), 2 * w + 1); g = np.minimum(1, top / np.maximum(e, 1e-6)); return x * uniform_filter1d(g, w)[:, None].astype(np.float32)
LIFT = dict(t009=2., t008=1.4, m010=1.4, b049=1.3, m005=1.35, b020=1.2, g004=1.2, b054=1.2, g016=1.2, m011=1.2, m004=1.15, c017=1.15, c023=.85)   # soft but important lines
CUT = dict(whistle=3.45)                                                  # sounds that must stop at a cut (Gus stops whistling when they notice)
def main():
    B = show.build(); t = 0.; N = 0; T = []
    for s in B: n = max(1, round(s.length() * 24)); T.append(t); t += n / 24
    N = int((t + 4) * SR); V = np.zeros((N, 2), np.float32); FX = np.zeros((N, 2), np.float32); A = np.zeros((N, 2), np.float32); M = np.zeros((N, 2), np.float32); log = []
    def put(bus, x, at):
        i = int(round(at * SR)); j = max(0, -i); i = max(i, 0); n = min(len(x) - j, N - i)
        if n > 0: bus[i:i + n] += x[j:j + n]
    for s, t0 in zip(B, T):
        for (q, name, gain, pan, bus) in s.cues:
            fx = None
            if '|' in name: name, fx = name.split('|')
            x = get(name)
            if x is None: continue
            gain = gain * LIFT.get(name[2:], 1.) if name.startswith('v:') else gain
            if name in CUT: x = x[:int(CUT[name] * SR)].copy(); x[-SR // 6:] *= np.linspace(1, 0, SR // 6)[:, None]
            if name.startswith('v:'):
                rm = getattr(s, 'room', 'room'); dry = np.sqrt((x ** 2).mean()); x = fxv(x, fx); x = x * (dry / (np.sqrt((x ** 2).mean()) + 1e-9) if fx else 1.)   # a filter may colour a voice, never make it louder
                x = verb(np.vstack([x, np.zeros((int(.4 * SR), 2), np.float32)]), {'pa': 'pa', 'phone': 'phone', 'under': 'under'}.get(fx, rm)); w = np.sqrt((x ** 2).mean()) / (dry + 1e-9); x = x * min(1., 1.15 / w); log.append((name[2:], round(t0 + q, 2)))
            elif fx: x = fxv(x, fx)
            x = x * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 1.414 * gain; put(V if bus == 'V' else FX, x.astype(np.float32), t0 + q)
    AT = dict(zip([s.id for s in B], T)); end = t
    for (name, a, b, g, fi, fo) in show.beds(AT, end):                       # loops: (sound, start, end, gain, fade in, fade out)
        x = get(name)
        if x is None: continue
        L = int((b - a) * SR)
        if name.startswith('mus_') and L > len(x): e = np.array([np.sqrt((x[i:i + SR // 2] ** 2).mean()) for i in range(0, len(x) - SR // 2, SR // 2)]); x = x[:(np.nonzero(e > np.median(e) * .45)[0][-1] + 1) * SR // 2]   # looping: drop the piece's own fade-out
        xf = min(int(.8 * SR), len(x) // 4); y = np.zeros((L + len(x), 2), np.float32); p = 0; w = np.linspace(0, 1, xf)[:, None] ** .5
        while p < L: z = x.copy(); z[:xf] *= w if p else 1; z[-xf:] *= w[::-1]; y[p:p + len(z)] += z; p += len(z) - xf
        y = y[:L]; e = np.ones(L); f1, f2 = int(fi * SR), int(fo * SR); e[:f1] *= np.linspace(0, 1, f1); e[L - f2:] *= np.linspace(1, 0, f2) if f2 else 1; put(M if name.startswith('mus_') else A, y * e[:, None] * g, a)
    V = tame(V, .95); FX = tame(FX, 1.1)
    # score and ambience duck under dialogue
    h = SR // 100; env = np.sqrt(np.add.reduceat((V ** 2).mean(1), np.arange(0, N, h)) / h + 1e-12); on = np.clip((20 * np.log10(env + 1e-9) + 44) / 14, 0, 1); k = np.exp(-np.arange(60) / 22.); k /= k.sum(); d = np.convolve(np.maximum(on, np.r_[on[12:], np.zeros(12)]), k)[:len(on)]; d = np.interp(np.arange(N), np.arange(len(d)) * h, 1 - np.clip(d * 1.3, 0, 1))[:, None]
    X = V * 1.25 + FX * .62 * (.7 + .3 * d) + A * (.5 + .5 * d) * .5 + M * (.42 + .58 * d); st = f'{R}/out/stems'; os.makedirs(st, exist_ok=True); X = X[:int(end * SR)]
    for n, b in (('V', V), ('FX', FX), ('A', A), ('M', M)): sf.write(f'{st}/{n}.wav', b[:int(end * SR)], SR, subtype='FLOAT')
    pk = np.abs(X).max(); sf.write(f'{R}/out/mix.wav', X / max(1, pk / .95), SR, subtype='FLOAT'); json.dump(log, open(f'{R}/out/lines_at.json', 'w')); print('mix', round(end, 2), 's peak', round(float(pk), 2), len(log), 'lines')
if __name__ == '__main__': main()
