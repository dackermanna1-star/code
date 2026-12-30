"""Automated listening: is every line audible over the rest and understood word for word? any clipping or dead air? usage: qc.py"""
import sys, re, json, subprocess, numpy as np, soundfile as sf; R = __file__.rsplit('/t/', 1)[0]; sys.path.insert(0, R + '/t'); from lines import L, plain
from scipy.signal import butter, sosfilt; from faster_whisper import WhisperModel
T = {i: (c, plain(t)) for i, c, t in L}; AT = json.load(open(R + '/out/lines_at.json')); x, sr = sf.read(R + '/out/mix.wav', dtype='float32'); v, _ = sf.read(R + '/out/stems/V.wav', dtype='float32'); n = min(len(x), len(v)); x, v = x[:n].mean(1), v[:n].mean(1); print('peak', round(float(np.abs(x).max()), 3), 'clipped', int((np.abs(x) > .999).sum()), 'length', round(n / sr, 1))
S = butter(2, (300, 5000), 'band', fs=sr, output='sos'); xb, vb = sosfilt(S, x), sosfilt(S, v); low = []; lv = []
for i, a in AT:
    d = sf.info(f'{R}/voices/final/{i}.wav').duration; A, E = max(0, int(a * sr)), int((a + d) * sr); q, w = vb[A:E], xb[A:E]
    if len(w) < sr * .15 or i[0] == 'x' or '_' in i: continue
    g = float((q * w).sum() / ((q * q).sum() + 1e-9)); r = w - g * q; s = 10 * np.log10(((g * q) ** 2).mean() / ((r ** 2).mean() + 1e-12) + 1e-9); lv.append((round(float(20 * np.log10(np.sqrt(((g * q) ** 2).mean()) + 1e-9)), 1), i)); s < 8 and low.append((round(float(s), 1), i, round(a, 1)))
lv.sort(); print('hard to hear:', sorted(low)); print('quietest', lv[:8], 'loudest', lv[-6:], 'median', lv[len(lv) // 2][0])
h = sr // 2; e = np.array([20 * np.log10(np.sqrt((x[i:i + h] ** 2).mean()) + 1e-9) for i in range(0, n - h, h)]); i = 0
while i < len(e):
    j = i
    while j < len(e) and e[j] < -50: j += 1
    if j - i >= 4: print('near silence', i / 2, '-', j / 2)
    i = max(j, i + 1)
m = WhisperModel(R + '/../models/whisper', device='cpu', compute_type='int8', cpu_threads=3); raw = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', R + '/out/mix.wav', '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32); W = lambda q: re.sub(r"[^a-z0-9 ]", '', q.lower().replace('-', ' ')).split(); B = []; cur = []
for i, a in sorted([q for q in AT if '_' not in q[0]], key=lambda q: q[1]):
    if cur and a - cur[0][1] > 22: B.append(cur); cur = []
    cur.append((i, a))
B.append(cur); bad = []; tot = []
for b in B:
    a = max(0, b[0][1] - .3); e = b[-1][1] + sf.info(f'{R}/voices/final/{b[-1][0]}.wav').duration + .3; q, _ = m.transcribe(raw[int(a * 16000):int(e * 16000)].copy(), language='en', beam_size=2, condition_on_previous_text=False); hs = set(W(' '.join(z.text for z in q)))
    for i, t in b: w = W(T[i][1]); r = sum(z in hs for z in w) / max(1, len(w)); tot.append(r); r < .7 and bad.append((round(r, 2), i, round(t, 1), T[i][1][:60]))
print('words understood in the finished mix: %.0f%%' % (100 * np.mean(tot))); [print(*b) for b in sorted(bad)]
