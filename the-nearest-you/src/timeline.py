"""Choose the best take of every line, treat the voice, open up its pauses, and lay it on the timeline.
Writes /opt/work/vo.wav, /opt/work/timeline.json and the subtitles."""
import json, os, re, subprocess, sys, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, sosfiltfilt
from script import LINES
SR = 48000; T = '/opt/work/takes'; LEAD = 5.6; TEMPO = float(os.environ.get('TEMPO', .955)); GAP = float(os.environ.get('GAPX', 1.32)); PS = float(os.environ.get('PS', 1.0))
OKERR = {('bombsight', 'bombsite')}
def words(s): return re.sub(r"[^a-z ]", '', s.lower())
def score(r):
    """Lower is better: wrong words, a hurried pace, an unsettled pitch."""
    e = [x for x in r['err'] if tuple(map(words, x)) not in OKERR]; return 6 * len(e) + max(0, r['wpm'] - 140) / 14 + max(0, 95 - r['wpm']) / 10 + abs(r['f0'] - 88) / 5 + max(0, r['gap'] - 1.6) * 2
def choose():
    R = json.load(open('/opt/work/takes.json')); C = json.load(open('/opt/work/picks.json')) if os.path.exists('/opt/work/picks.json') else {}; P = {}
    for i, t, _ in LINES:
        c = [(score(r), k) for k, r in R.items() if r['id'] == i and r['text'] == t]
        if C.get(i): P[i] = C[i]
        elif c: P[i] = min(c)[1]
    return P, R
def tempo(x, k):
    if abs(k - 1) < .002: return x
    p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', f'rubberband=tempo={k}:transients=smooth:formant=preserved:pitchq=quality:window=standard', '-f', 'f32le', '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True); return np.frombuffer(p.stdout, np.float32).copy()
def env(x, ms=15): n = int(SR * ms / 1000); return np.sqrt(np.convolve(x ** 2, np.ones(n) / n, 'same') + 1e-14)
def open_gaps(x, k, rng):
    """Lengthen the speaker's own pauses by holding the quietest moment inside each one. Returns audio and a time map."""
    e = env(x, 25); q = e < np.percentile(e, 97) * .055; ed = np.flatnonzero(np.diff(np.r_[0, q, 0].astype(int))).reshape(-1, 2); w, xf = int(.05 * SR), int(.025 * SR); H = np.hanning(w); cuts = []
    for a, b in ed:
        L = b - a
        if L < .17 * SR or a < .05 * SR or b > len(x) - .05 * SR: continue
        c = a + w + int(np.argmin(np.convolve(x[a + w:b - w] ** 2, np.ones(w) / w, 'valid'))) if L > 3.2 * w else (a + b) // 2 - w // 2; cuts.append((c + w // 2, int(min(L * (k - 1), .55 * SR)), x[c:c + w]))
    tot = sum(n for _, n, _ in cuts); out = np.zeros(len(x) + tot + xf); up = np.linspace(0, 1, xf); pos = 0; add = 0; mp = [(0., 0.)]
    def put(p, z, fi, fo):
        z = z.copy()
        if fi: z[:xf] *= up
        if fo: z[-xf:] *= 1 - up
        out[p:p + len(z)] += z
    for m, n, sn in cuts:
        put(pos + add, x[pos:m + xf], pos > 0, True); N = n + xf; fill = np.zeros(N + 2 * w)
        for s in range(0, N + w, w // 2): fill[s:s + w] += np.roll(sn, rng.integers(w)) * H * rng.choice((-1, 1))
        put(m + add, fill[w // 2:w // 2 + N], True, True); mp += [(m / SR, (m + add) / SR), (m / SR, (m + add + n) / SR)]; add += n; pos = m
    put(pos + add, x[pos:], pos > 0, False); mp.append((len(x) / SR, (len(x) + add) / SR)); return out[:len(x) + add], mp
def mapt(mp, t):
    a = np.array(mp); return float(np.interp(t, a[:, 0] + np.arange(len(a)) * 1e-7, a[:, 1]))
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
    """Clean and gently even out the voice: rumble out, a little warmth, esses held, slow compression."""
    x = sosfiltfilt(butter(2, 62, 'high', fs=SR, output='sos'), x); lo = sosfiltfilt(butter(1, 190, 'low', fs=SR, output='sos'), x); x = x + .22 * lo; mid = sosfiltfilt(butter(1, [260, 520], 'band', fs=SR, output='sos'), x); x = x - .13 * mid; hi = sosfiltfilt(butter(1, 5200, 'high', fs=SR, output='sos'), x); eh = env(hi, 6); ref = np.percentile(eh, 98) * .62; g = np.minimum(1, (ref / np.maximum(eh, 1e-9))) ** .6; g = np.convolve(g, np.ones(240) / 240, 'same'); x = x - hi * (1 - g)
    hs = sosfiltfilt(butter(2, [5200, 11500], 'band', fs=SR, output='sos'), x); es = env(hs, 8); em = env(sosfiltfilt(butter(2, [200, 3500], 'band', fs=SR, output='sos'), x), 20); r = 20 * np.log10(np.percentile(es, 99) / np.percentile(em, 90))
    if r > -9.5: k = np.clip(es / (np.percentile(es, 99) * .35) - .6, 0, 1); k = np.convolve(k, np.ones(480) / 480, 'same'); x = x - hs * k * (1 - 10 ** (-min(r + 9.5, 6.) / 20))      # a few takes hiss more than the rest
    e = env(x, 45); th = np.percentile(e, 90) * .50; g = np.where(e > th, (th / e) ** .38, 1.); g = np.convolve(g, np.hanning(3600) / np.hanning(3600).sum(), 'same'); return x * g
def main():
    P, R = choose(); miss = [i for i, _, _ in LINES if i not in P]; print('missing', miss); rng = np.random.default_rng(1); cur = LEAD; V = []; L = {}
    for i, txt, pause in LINES:
        if i not in P: continue
        k = P[i]; r = R[k]; x, sr = sf.read(f'{T}/{k}.wav', dtype='float32'); assert sr == SR; x = x if x.ndim == 1 else x.mean(1); a, b = max(0, int((r['on'] - .10) * SR)), min(len(x), int((r['off'] + .22) * SR)); y = x[a:b].copy(); tp = TEMPO if r['wpm'] < 175 else TEMPO - .02; y = tempo(y, tp); y = treat(y); y, mp = open_gaps(y, GAP, rng)
        e = env(y, 50); act = e > np.percentile(e, 95) * .2; y = y / np.sqrt((y[act] ** 2).mean()); n0, n1 = int(.05 * SR), int(.16 * SR); y[:n0] *= np.linspace(0, 1, n0) ** 2; y[-n1:] *= np.linspace(1, 0, n1) ** 2
        f = lambda t: round(cur + mapt(mp, max(0, (t - a / SR)) / tp), 3); W = onset([[w, f(p), f(q)] for w, p, q in r['words']], y, cur); V.append((cur, y)); L[i] = dict(t0=round(cur + .1, 3), t1=round(cur + len(y) / SR - .2, 3), text=txt, take=k, words=W); cur += len(y) / SR - .2 + pause * PS
    end = L['z08']['t1'] + 11.0 if 'z08' in L else cur; dur = round(end + 18.6, 2); o = np.zeros(int(dur * SR) + SR)
    for t, y in V: n = int(t * SR); o[n:n + len(y)] += y
    o = o * 10 ** (-19 / 20); pk = np.abs(o).max(); lim = 10 ** (-3 / 20)
    if pk > lim: g = np.minimum(1, lim / np.maximum(np.abs(o), 1e-9)); w = 480; from_ = -np.lib.stride_tricks.sliding_window_view(np.pad(-g, (w, w), constant_values=-1), 2 * w + 1).max(-1); o = o * np.convolve(from_, np.hanning(w) / np.hanning(w).sum(), 'same')
    sf.write('/opt/work/vo.wav', o[:int(dur * SR)].astype(np.float32), SR, subtype='FLOAT'); json.dump(dict(dur=dur, end=round(end, 2), lines=L), open('/opt/work/timeline.json', 'w'), indent=0); print('total', dur, f'= {int(dur // 60)}:{dur % 60:04.1f}', 'speech', round(sum(len(y) for _, y in V) / SR, 1)); srt(L)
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
