"""Balance, glue, limit, measure.  -> renders/mix.wav (48 kHz / 24 bit)"""
from engine import *
import soundfile as sf
LV = dict(intro=-31., florida=-24.5, devonian=-26., future=-25.5, brooklyn=-25., iceland=-22.5, T1=-17., T2=-16., T3=-17., T4=-18., T5=-16.)        # K-weighted, gated level of each stem (dB)
def kw(x): return filt(filt(x, 38), None, None) + .58 * filt(x, 1700)
def level(x): y = kw(x); w = n_(.4); e = (y ** 2).sum(0); m = np.add.reduceat(e, np.arange(0, len(e) - w, w // 2)) / (w // 2); L_ = 10 * np.log10(m + 1e-12) - .691; L_ = L_[L_ > -60]; return 10 * math.log10((10 ** (L_[L_ > L_.max() - 24] / 10)).mean())
def limit(x, c=-1.5, look=.004, rel=.12):
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    c = db(c); up = np.abs(x).max(0); g = np.minimum(1., c / np.maximum(up, 1e-9)); k = n_(look); g = minimum_filter1d(g, 2 * k + 1); b = n_(rel) // 64; h = g[::1]; hh = np.minimum.reduceat(h, np.arange(0, len(h), 64)); o = np.empty_like(hh); a = math.exp(-1. / b); p = 1.
    for i, v in enumerate(hh): p = v if v < p else 1 - (1 - p) * a if 1 - (1 - p) * a < v else v; o[i] = p
    g2 = np.minimum(g, np.interp(np.arange(len(h)), np.arange(len(hh)) * 64 + 32, o)); return x * uniform_filter1d(g2, k).astype(np.float32)
def comp(x, th=-20., ratio=1.8, a=.03, r=.35):
    e = np.sqrt(np.add.reduceat((x ** 2).mean(0), np.arange(0, x.shape[1], 240)) / 240) + 1e-9; L_ = 20 * np.log10(e); red = np.maximum(L_ - th, 0) * (1 - 1 / ratio); o = np.empty_like(red); p = 0.; ca, cr = math.exp(-240 / SR / a), math.exp(-240 / SR / r)
    for i, v in enumerate(red): c = ca if v > p else cr; p = v + (p - v) * c; o[i] = p
    return x * db(-np.interp(np.arange(x.shape[1]), np.arange(len(o)) * 240 + 120, o)).astype(np.float32)
N_ = n_(TL.DUR); M = np.zeros((2, N_), np.float32)
for n, a, b in TL.SEG:
    x = np.load(f'{SP}/stems/{n}.npy'); g = LV[n] - level(x); u0 = a if n[0] == 'T' or a == 0 else a - PRE; o = n_(u0); k = min(x.shape[1], N_ - o); y = x * db(g); y = comp(y, -19., 2.2) if n[0] == 'T' else comp(y, -21., 1.6)
    M[:, o:o + k] += y[:, :k]; print(f'{n:9s} gain {g:+5.1f} dB  peak {20 * math.log10(np.abs(y).max()):+.1f}')
M = filt(M, 24, None); M *= db(6.5); M = limit(M, -3.4); M *= env(N_, [(0, 0), (.25, 1), (TL.DUR - .6, 1), (TL.DUR, 0)]); os.makedirs(f'{SP}/renders', exist_ok=True); sf.write(f'{SP}/renders/mix.wav', M.T, SR, subtype='PCM_24'); print('mix', M.shape[1] / SR, 's')
