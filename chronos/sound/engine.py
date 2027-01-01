"""Small spatial audio engine: every source lives at a world azimuth and distance, and is heard through a head that turns with the picture."""
import sys, os, math, subprocess, zlib
import numpy as np
from scipy.signal import fftconvolve, butter, sosfilt, sosfiltfilt
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import timeline as TL, watchpose as WP
SR = 48000; SP = '/tmp/claude-0/s/776947858829/scratchpad'; RAW = f'{SP}/dl/snd/raw'; PRE = POST = 2.5
n_ = lambda s: int(round(s * SR)); db = lambda d: 10 ** (d / 20.)
rng = lambda k: np.random.default_rng(zlib.crc32(str(k).encode()))
def filt(x, lo=None, hi=None, o=2, zero=False):
    f = sosfiltfilt if zero else sosfilt
    if lo: x = f(butter(o, lo, 'high', fs=SR, output='sos'), x, axis=-1)
    if hi: x = f(butter(o, min(hi, SR * .47), 'low', fs=SR, output='sos'), x, axis=-1)
    return x.astype(np.float32)
def load(name, t0=0., dur=None, lo=None, hi=None, rms=-20., peak=None):
    """recording -> (2, n) float, levelled to a known loudness so mix gains mean the same thing everywhere"""
    c = ['ffmpeg', '-nostdin', '-v', 'error', '-ss', str(t0)] + (['-t', str(dur)] if dur else []) + ['-i', f'{RAW}/{name}.mp3', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-']; x = np.frombuffer(subprocess.run(c, capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).T.copy(); assert x.shape[1] > 100, name
    x = filt(x, lo, hi); return x * db(peak) / (np.abs(x).max() + 1e-9) if peak is not None else x * db(rms) / (np.sqrt((x ** 2).mean()) + 1e-9)
def env(n, pts):
    """piecewise smooth envelope from (seconds, gain)"""
    t, g = zip(*pts); i = np.interp(np.arange(n) / SR, t, np.arange(len(t))); k = np.floor(i).astype(int).clip(0, len(t) - 2); f = i - k; f = f * f * (3 - 2 * f); g = np.array(g, np.float32); return (g[k] * (1 - f) + g[k + 1] * f).astype(np.float32)
def fit(x, n, seed=0, xf=1.6):
    """exactly n samples; if the take is too short it is re-entered at another point with a long cross-fade, never looped audibly"""
    m = x.shape[-1]
    if m >= n: o = int(rng(seed).integers(0, m - n + 1)); return x[..., o:o + n].copy()
    f = min(n_(xf), m // 3); tot = n + m; out = np.zeros(x.shape[:-1] + (tot,), np.float32); p = 0; w = np.sin(np.linspace(0, np.pi / 2, f)).astype(np.float32); r = rng(seed)
    while p < tot: y = x.copy(); y[..., :f] *= w if p else 1; y[..., -f:] *= w[::-1]; k = min(m, tot - p); out[..., p:p + k] += y[..., :k]; p += m - f
    o = int(r.integers(0, m)); return out[..., o:o + n].copy()
def noise(n, seed, lo=None, hi=None, ch=1): x = rng(seed).standard_normal((ch, n)).astype(np.float32) * .2; x = filt(x, lo, hi); return x if ch > 1 else x[0]
def slow(n, seed, rate, lo=0., hi=1.):
    """slow random control signal (gusts, drift)"""
    k = max(4, int(n / SR * rate) + 4); v = rng(seed).uniform(0, 1, k); return (lo + (hi - lo) * np.interp(np.arange(n) / SR * rate, np.arange(k), np.convolve(np.pad(v, 1, 'edge'), [.25, .5, .25], 'valid'))).astype(np.float32)
# ---------------------------------------------------------------- the head
_y = {}
def yaw(scene, u):
    if scene not in _y:
        a, b = TL.SEGD[scene]; g = np.arange(-PRE - .5, b - a + POST + .5, 1 / 60.); v = []
        for q in g: R = np.array(TL.cam(scene, q)[1]); v.append(math.degrees(math.atan2(R[0, 2], -R[1, 2])))
        _y[scene] = (g, np.unwrap(np.radians(v)))
    return np.interp(u, *_y[scene])
def spat(x, scene, u0, az, d=1., ref=1., occ=0.):
    """mono x starting at local time u0, at world azimuth az (deg, + = left; scalar or per-sample) and distance d (m) -> binaural pair, reverb send"""
    x = np.asarray(x, np.float32); x = x.mean(0) if x.ndim > 1 else x; n = len(x); t = np.arange(n) / SR; rel = np.radians(az) - yaw(scene, u0 + t); s, c = np.sin(rel), np.cos(rel); d = np.broadcast_to(np.asarray(d, float), (n,)); dm = float(d.mean()); g = ref / np.maximum(d, ref)
    fc = 19000. / (1 + dm / 70.) * (1 - .88 * occ); y = filt(x, None, fc, 1) if fc < 16000 else x; sh = filt(y, None, 1500, 1); i = np.arange(n, dtype=np.float64); dop = np.maximum(d - d.min(), 0) / 343. * SR; out = np.empty((2, n), np.float32); rear = np.clip(-c, 0, 1) * .45
    for e, sg in ((0, 1.), (1, -1.)):
        k = np.clip(np.clip(-sg * s, 0, 1) * .80 + rear, 0, .92); p = i - dop - .00034 * SR * (1 - sg * s); out[e] = (np.interp(p, i, y, left=0) * (1 - k) + np.interp(p, i, sh, left=0) * k) * np.sqrt((1 + .62 * sg * s) / 2) * g * 1.2
    return out, y * (np.sqrt(g) * (dm / (dm + 14.)) * .9).astype(np.float32)
class Stem:
    """one scene, heard from PRE s before arrival to POST s after departure"""
    def __init__(s, scene): s.sc = scene; a, b = TL.SEGD[scene]; s.a, s.T = a, b - a; s.u0 = -PRE if a > 0 else 0.; s.n = n_(s.T + POST - s.u0) if b < TL.DUR else n_(s.T - s.u0); s.x = np.zeros((2, s.n), np.float32); s.r = np.zeros(s.n, np.float32)
    def put(s, y, u, g=0., send=None, sg=1.):
        o = n_(u - s.u0); i0, i1 = max(0, -o), min(y.shape[-1], s.n - o)
        if i1 <= i0: return
        s.x[:, o + i0:o + i1] += y[..., i0:i1] * db(g)
        if send is not None: s.r[o + i0:o + i1] += send[i0:i1] * db(g) * sg
    def at(s, x, u, az, d=1., g=0., ref=1., occ=0., sg=1.): y, r = spat(x, s.sc, u, az, d, ref, occ); s.put(y, u, g, r, sg)
    def bed(s, x, g=0., seed=0, pts=None, ring=(50, 145, -130, -40), sg=.15):
        """surround bed: four decorrelated excerpts standing still around the listener while the head turns"""
        for k, az in enumerate(ring): y = fit(x[k % 2], s.n, (seed, k)); y = y if pts is None else y * env(s.n, [(t - s.u0, v) for t, v in pts]); s.at(y, s.u0, az, 1., g - 3., sg=sg)
    def reverb(s, rt, g, pre=.012, lo=180, hi=6500, echoes=()):
        m = n_(rt * 1.3 + pre); t = np.arange(m) / SR; ir = noise(m, (s.sc, 'ir'), lo, hi, 2); h2 = filt(ir, None, hi * .3); k = np.exp(-t / (rt * .35)); ir = (ir * k + h2 * (1 - k)) * np.exp(-6.9 * t / rt) * (t > pre); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True)) + 1e-9
        L_ = max([m] + [n_(e[0]) + n_(.05) for e in echoes]); I = np.zeros((2, L_), np.float32); I[:, :m] = ir
        for (dt, ge, pan) in echoes: b = noise(n_(.045), (s.sc, dt), 150, 3200) * np.hanning(n_(.045)); b = b / np.sqrt((b ** 2).sum()) * ge; o = n_(dt); I[0, o:o + len(b)] += b * math.sqrt((1 + pan) / 2); I[1, o:o + len(b)] += b * math.sqrt((1 - pan) / 2)
        s.x += np.stack([fftconvolve(s.r, I[e])[:s.n] for e in (0, 1)]).astype(np.float32) * db(g); return s
    def fades(s, i0, i1, o0, o1): s.x *= env(s.n, [(0, 0. if s.a > 0 else 1.), (i0 - s.u0, 0. if s.a > 0 else 1.), (i1 - s.u0, 1.), (o0 - s.u0, 1.), (o1 - s.u0, 0.), (s.n / SR + 1, 0.)]); return s
# ---------------------------------------------------------------- the watch: one vocabulary of small precise sounds
def modes(n, f, tau, a, seed=0): t = np.arange(n) / SR; r = rng(seed); return sum(A * np.sin(2 * np.pi * F_ * t * (1 + r.normal(0, .004)) + r.uniform(0, 6)) * np.exp(-t / T) for F_, T, A in zip(f, tau, a)).astype(np.float32)
def detent(seed): r = rng(('det', seed)); n = n_(.09); k = r.uniform(.94, 1.06); x = modes(n, [310 * k, 2150 * k, 3420 * k, 5230 * k, 7900 * k], [.012, .007, .005, .004, .0025], [.5, .45, .5, .35, .25], seed); x[:n_(.0012)] += noise(n_(.0012), seed) * 1.6; q = n_(r.uniform(.006, .010)); y = x.copy(); y[q:] += .45 * x[:-q]; return y * r.uniform(.75, 1.)
def bell(f, dur, seed=0, br=1.): n = n_(dur); t = np.arange(n) / SR; x = sum(a * np.sin(2 * np.pi * f * m * t + .8 * br * np.exp(-t * 7) * np.sin(2 * np.pi * f * 2.76 * t)) * np.exp(-t * d) for m, a, d in ((1, .6, 2.4), (2.0, .22, 3.6), (2.99, .12, 5.), (5.43, .05, 9.))); return (x * np.minimum(1, t / .004)).astype(np.float32)
def pad(n, fs, seed=0, bright=1800, det=.0025):
    t = np.arange(n) / SR; r = rng(seed); o = np.zeros((2, n), np.float32)
    for f in fs:
        for e in (0, 1):
            for k in range(3): f1 = f * (1 + r.normal(0, det)); ph = 2 * np.pi * f1 * t + .6 * np.sin(2 * np.pi * r.uniform(.05, .23) * t + r.uniform(0, 6)); o[e] += (np.sin(ph) + .22 * np.sin(2 * ph) + .07 * np.sin(3 * ph)) * (.7 + .3 * np.sin(2 * np.pi * r.uniform(.06, .3) * t + r.uniform(0, 6))) / 3
    return filt(o / math.sqrt(len(fs)) * .25, 60, bright)
def cloth(dur, seed, g=1.): n = n_(dur); x = noise(n, ('cl', seed), 350, 4200) * slow(n, seed, 26, 0, 1) ** 2 * np.sin(np.pi * np.linspace(0, 1, n)) ** 1.3; return x * g
def key_press(seed=0):
    """travel, contact, and the movement answering"""
    n = n_(.9); x = np.zeros(n, np.float32); a = modes(n, [180, 940, 1830, 2760, 4410], [.030, .022, .016, .012, .008], [.9, .5, .45, .35, .25], ('k', seed)); x += a; o = n_(.085); x[o:] += .55 * modes(n - o, [240, 1210, 2440, 5100], [.02, .018, .012, .007], [.6, .5, .4, .3], ('k2', seed)); t = np.arange(n) / SR; x += .9 * np.sin(2 * np.pi * (52 + 40 * np.exp(-t * 22)) * t) * np.exp(-t * 9); return x * .5
def ritual(S, lvl=0., final=False):
    """everything the watch does in this scene, placed at the exact animation times"""
    sc = S.sc; a, p = TL.CAM[sc]['watch']; W = 4.; y0 = float(np.degrees(yaw(sc, a + 2))); az = y0 + W; end = p if p < 90 else S.T; w = lambda x, u, g, sg=.5: S.at(x, u, az, .45, g + lvl, ref=.45, sg=sg)
    w(cloth(1.35, (sc, 1)), a - .02, -9); w(cloth(.8, (sc, 2)), WP.swipes(sc)[0][0] - .95, -15)
    for v in (.35, .62): w(modes(n_(.25), [1900 + 700 * v, 3300, 5200], [.03, .02, .01], [.3, .22, .15], (sc, v)), a + v, -19)                       # bracelet links settle
    n = S.n; u = S.u0 + np.arange(n) / SR; ug = np.arange(S.u0, S.u0 + n / SR + .05, 1 / 60.); near = np.interp(u, ug, [float(WP.spath(sc, q)) for q in ug]).astype(np.float32); tk = fit(load('watch', lo=900, rms=-24), n, sc); w(tk.mean(0) * near ** 1.5, S.u0, -14, .2)
    t_on = a + .95; m = n_(end - t_on + 1.0); hum = pad(m, [146.8, 220., 293.7, 440., 587.3], (sc, 'h'), 2600) * env(m, [(0, 0), (.9, .8), (end - t_on - .2, 1.), (end - t_on + .9, 0.)]); S.put(hum * (np.array([[1.08], [.92]], np.float32)), t_on, -27 + lvl)
    for i, f in enumerate((587.3, 880., 1174.7)): w(bell(f, 1.5, br=.5), t_on + .09 * i, -25 - i * 2)
    shim = noise(n_(1.1), (sc, 'sh'), 5200, 12000) * np.hanning(n_(1.1)); w(shim, t_on - .1, -28)
    for j, (b0, b1, nd) in enumerate(WP.swipes(sc)):
        for k in range(nd):                                                                                                                              # invert the eased stroke to find when each tooth drops
            g = np.linspace(0, 1, 400); th = np.array([float(WP.mj(q)) for q in g]); uk = b0 + (b1 - b0) * float(np.interp((k + .5) / nd, th, g)); w(detent((sc, j, k)), uk, -12)
        dr = n_(.95); tt = np.arange(dr) / SR; roll = np.zeros(dr, np.float32); q = 0.
        while q < .9: o = n_(q); c = bell(1760 * 2 ** (rng((sc, j, q)).choice([0, 2, 4, 7]) / 12), .05, br=.2) * .5; roll[o:o + len(c)] += c[:max(0, dr - o)]; q += .034 + .09 * (q / .9) ** 2
        w(roll, b0 + .05, -31); w(bell(1174.7, .9, br=.3), b1 + .28, -29)
    if not final:
        for f, dt in ((880., 0.), (1318.5, .11)): w(bell(f, 1.3, br=.4), p - .95 + dt, -24)
        w(detent((sc, 'lock')), p - .95, -16); w(cloth(.6, (sc, 3)), p - .75, -17); w(key_press(sc), p - .02, -3.5, .8)
        m = n_(2.2); t = np.arange(m) / SR; f = 73.4 * 2 ** (2.2 * (t / 2.2) ** 1.8); ch = (np.sin(2 * np.pi * np.cumsum(f) / SR) + .4 * np.sin(4 * np.pi * np.cumsum(f) / SR)) * (t / 2.2) ** 1.7; gear = np.zeros(m, np.float32); q = .05
        while q < 2.1: o = n_(q); c = detent((sc, q)); gear[o:o + len(c)] += c[:max(0, m - o)] * .5; q += .15 * math.exp(-q * 1.5) + .012
        fo = env(m, [(0, 1), (1.3, 1), (2.2, 0)]); w(ch.astype(np.float32) * fo * .5, p, -10); w(gear * fo * env(m, [(0, .3), (.8, 1), (2.2, .2)]), p + .04, -18); w(cloth(1.25, (sc, 4)), p + 2.5, -12)
    return S
def soft(x, c=.89): return np.where(np.abs(x) < c * .6, x, np.sign(x) * (c * .6 + c * .4 * np.tanh((np.abs(x) - c * .6) / (c * .4)))).astype(np.float32)
