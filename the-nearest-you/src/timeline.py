"""Choose the best take of every group of lines and lay them on the timeline. The voice is never slowed down or sped up, and the
pauses inside a line are the speaker's own. Writes /opt/work/vo.wav, /opt/work/timeline.json and the subtitles."""
import json, os, re, sys, numpy as np, soundfile as sf
from scipy.signal import butter, sosfiltfilt, resample_poly, fftconvolve
from scipy.ndimage import uniform_filter1d, minimum_filter1d
from script import LINES, TOGETHER
SR = 48000; T = '/opt/work/takes2'; LEAD = 5.6; IN, OUT = float(os.environ.get('IN', 1.1)), float(os.environ.get('OUTP', 1.5))      # silence between two lines of one passage, and after a passage
OKERR = {('bombsight', 'bombsite'), ('windows', 'window is'), ('discs', 'disks')}
def words(s): return re.sub(r"[^a-z ]", '', s.lower())
def syl(w): w = re.sub('[^a-z]', '', w.lower()); n = len(re.findall('[aeiouy]+', w)); return max(1, n - (w.endswith('e') and n > 1 and not w.endswith('le')))
def score(r):
    """Lower is better: wrong words, a flat melody, dragged syllables, long holes, a hurry."""
    e = [x for x in r['err'] if tuple(map(words, x)) not in OKERR]; pace = sum(syl(w[0]) for w in r['words']) / (r['off'] - r['on'])
    return 6 * len(e) + 2.5 * max(0, 3. - r['sd']) + 25 * max(0, r['slow'] - .36) + 2 * max(0, r['longest'] - 1.3) + 6 * max(0, pace - 3.9) + 8 * max(0, 3.2 - pace) + abs(12 * np.log2(r['f0'] / F0)) * .6
F0 = 105.
def choose():
    R = json.load(open('/opt/work/takes2.json')); C = json.load(open('/opt/work/picks2.json')) if os.path.exists('/opt/work/picks2.json') else {}; P = {}; S = {i: t for i, t, _ in LINES}; global F0; F0 = float(np.median([r['f0'] for r in R.values()]))
    for g in TOGETHER:
        c = [(score(r), k) for k, r in R.items() if r['id'] == g[0] and r['text'] == ' '.join(S[i] for i in g)]
        if C.get(g[0]): P[g[0]] = C[g[0]]
        elif c: P[g[0]] = min(c)[1]
    return P, R
def env(x, ms=15): n = int(SR * ms / 1000); return np.sqrt(np.maximum(uniform_filter1d(x.astype(float) ** 2, n, mode='constant'), 0) + 1e-14)
def soft(g, n): h = np.hanning(n); return fftconvolve(g, h / h.sum(), 'same')
def onset(W, y, t0):
    """Recognisers stretch a word back over the silence before it. Move such starts to where the sound begins."""
    e = env(y, 20); q = e < np.percentile(e, 95) * .09
    for w in W:
        a, b = int((w[1] - t0) * SR), int((w[2] - t0) * SR)
        if b - a < .26 * SR: continue
        ed = np.flatnonzero(np.diff(np.r_[0, q[max(a, 0):b], 0].astype(int))).reshape(-1, 2); ed = [z for z in ed if z[1] - z[0] > .12 * SR and b - max(a, 0) - z[1] > .07 * SR]
        if ed: w[1] = round(t0 + (max(a, 0) + ed[-1][1]) / SR, 3)
    return W
def treat(x):
    """As little as possible: rumble out, the hardest esses eased, and slow, shallow levelling that leaves loud and soft words loud and soft."""
    x = sosfiltfilt(butter(2, 55, 'high', fs=SR, output='sos'), x); hs = sosfiltfilt(butter(2, [5200, 11500], 'band', fs=SR, output='sos'), x); es = env(hs, 8); em = env(sosfiltfilt(butter(2, [200, 3500], 'band', fs=SR, output='sos'), x), 20); r = 20 * np.log10(np.percentile(es, 99) / np.percentile(em, 90))
    if r > -8: k = np.clip(es / (np.percentile(es, 99) * .4) - .6, 0, 1); k = np.convolve(k, np.ones(480) / 480, 'same'); x = x - hs * k * (1 - 10 ** (-min(r + 8, 5.) / 20))
    e = env(x, 140); th = np.percentile(e, 90) * .6; g = np.where(e > th, (th / e) ** .22, 1.); return x * soft(np.pad(g, 9600, mode='edge'), 9600)[9600:-9600]
def cut(y, p, q):
    """The quietest moment between the end of one line and the start of the next."""
    a, b = int(max(0, p - .06) * SR), int((q + .04) * SR); n = int(.03 * SR); e = np.convolve(y[a:b] ** 2, np.ones(n) / n, 'same'); return a + n // 2 + int(np.argmin(e[n // 2:-n // 2])) if b - a > 2 * n else (a + b) // 2
def main():
    """Every line keeps the timing it was spoken with. Only the silence between two lines may be longer than it was in the take."""
    P, R = choose(); miss = [g[0] for g in TOGETHER if g[0] not in P]; print('missing', miss); cur = LEAD; V = []; L = {}; TX = {i: t for i, t, _ in LINES}; PA = {i: p for i, _, p in LINES}
    for g in TOGETHER:
        if g[0] not in P: continue
        k = P[g[0]]; r = R[k]; x, sr = sf.read(f'{T}/{k}.wav', dtype='float32'); x = x if x.ndim == 1 else x.mean(1); x = x if sr == SR else resample_poly(x, SR // sr, 1); y = treat(x); e = env(y, 50); act = e > np.percentile(e, 95) * .2; y = y / np.sqrt((y[act] ** 2).mean()); W = [list(w) for w in r['words']]; n = 0; seg = []
        for i in g: q = len(TX[i].split()); seg.append((i, W[n:n + q])); n += q
        assert n == len(W), g; C = [max(0, int((r['on'] - .12) * SR))] + [cut(y, s[1][-1][2], t[1][0][1]) for s, t in zip(seg, seg[1:])] + [min(len(y), int((r['off'] + .3) * SR))]
        for (i, w), a, b in zip(seg, C, C[1:]):
            z = y[a:b].copy(); n0, n1 = int(.012 * SR), int(.05 * SR); z[:n0] *= np.linspace(0, 1, n0); z[-n1:] *= np.linspace(1, 0, n1); t0 = a / SR; act = np.flatnonzero(env(z, 20) > .05); s0, s1 = act[0] / SR, act[-1] / SR; off = cur - s0; V.append((off, z))      # placed by the sound, not by the file
            w = onset([[p, round(off + u - t0, 3), round(off + v - t0, 3)] for p, u, v in w], z, off); L[i] = dict(t0=round(cur, 3), t1=round(cur + s1 - s0, 3), text=TX[i], take=k, words=w); inner = i != g[-1]; own = (len(z) / SR - s1) if inner else 0; cur += s1 - s0 + max((PA[i] * IN if inner else PA[i] + min(PA[i], 4.) * (OUT - 1)), .35, own)
    end = L['z08']['t1'] + 11.0 if 'z08' in L else cur; dur = round(end + 18.6, 2); o = np.zeros(int(dur * SR) + SR)
    for t, y in V: n = int(t * SR); o[n:n + len(y)] += y
    o = o * 10 ** (-19 / 20); pk = np.abs(o).max(); lim = 10 ** (-3 / 20)
    if pk > lim: g = np.minimum(1, lim / np.maximum(np.abs(o), 1e-9)); o = o * soft(minimum_filter1d(g, 961), 480)
    sf.write('/opt/work/vo.wav', o[:int(dur * SR)].astype(np.float32), SR, subtype='FLOAT'); json.dump(dict(dur=dur, end=round(end, 2), lines=L), open('/opt/work/timeline.json', 'w'), indent=0); print('total', dur, f'= {int(dur // 60)}:{dur % 60:04.1f}', 'speech', round(sum(l['t1'] - l['t0'] for l in L.values()), 1)); srt(L)
def srt(L):
    """Subtitles: broken at punctuation, two short lines at most."""
    O = []; ts = lambda t: f'{int(t // 3600):02d}:{int(t // 60 % 60):02d}:{int(t % 60):02d},{int(round(t % 1 * 1000)) % 1000:03d}'
    for i in L:
        W = L[i]['words']; n = len(W); ln = lambda p, q: len(' '.join(w[0] for w in W[p:q])); best = [0.] + [1e9] * n; prev = [0] * (n + 1)      # best places to break, over the whole line
        for q in range(1, n + 1):
            for p in range(q):
                c = ln(p, q)
                if c > 80: continue
                e = W[q - 1][0][-1]; g = W[q][1] - W[q - 1][2] if q < n else 1.; cost = best[p] + 1.0 + (0 if e in '.?!' or q == n else .5 if e in ',;:' else 2.6 - min(1.5, 4 * max(0, g))) + max(0, 26 - c) / 14 + max(0, c - 62) / 30 + sum(1.3 for w in W[p:q - 1] if w[0][-1] in '.?!' and c > 60)
                if cost < best[q]: best[q], prev[q] = cost, p
        q = n; Z = []
        while q: Z.append((prev[q], q)); q = prev[q]
        O += [[W[p][1], W[q - 1][2], ' '.join(w[0] for w in W[p:q])] for p, q in Z[::-1]]
    for a, b in zip(O, O[1:]): a[1] = min(max(a[1] + .35, a[0] + 1.1), b[0] - .04)
    def br(s):
        if len(s) <= 42: return s
        k = min((abs(m.start() - len(s) / 2) - (6 if s[m.start() - 1] in ',.' else 0), m.start()) for m in re.finditer(' ', s))[1]; return s[:k] + '\n' + s[k + 1:]
    open('/home/user/code/the-nearest-you/the-nearest-you.en.srt', 'w').write('\n'.join(f'{n}\n{ts(a)} --> {ts(b)}\n{br(s)}\n' for n, (a, b, s) in enumerate(O, 1)))
if __name__ == '__main__': main()
