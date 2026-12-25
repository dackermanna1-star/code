"""Check every take against the script and get word times. Run with the speech-recognition venv.
Writes takes.json: {file: {id, seed, dur, on, off, words:[[script word, t0, t1]], err, f0, sd, wpm, gaps}}"""
import sys, os, re, json, glob, difflib, numpy as np, librosa, parselmouth
from faster_whisper import WhisperModel
sys.path.insert(0, os.path.dirname(__file__)); from script import LINES
T = '/opt/work/takes'; OUT = '/opt/work/takes.json'
NUM = {'ninth': '9', '9th': '9', 'three': '3', 'four': '4', 'fourth': '4', '4th': '4', 'third': '3', '3rd': '3', 'fifty': '50', 'fiftyone': '51', 'ten': '10', 'thousand': '000', 'twentyeight': '28', 'twentythree': '23', 'two': '2', 'seven': '7', 'seventy': '70', 'one': '1', 'metre': 'meter', 'metres': 'meters', 'millimetre': 'millimeter', 'travelling': 'traveling', 'realised': 'realized', 'rubbish': 'rubbish', 'slits': 'slits', 'grey': 'gray'}
def norm(w): w = re.sub(r"[^a-z0-9]", '', w.lower().replace('’', "'")); return NUM.get(w, w)
def main():
    R = json.load(open(OUT)) if os.path.exists(OUT) else {}; S = {i: t for i, t, _ in LINES}; m = None
    for f in sorted(glob.glob(T + '/*.wav'), key=os.path.getmtime):
        b = os.path.basename(f)[:-4]; i, seed = b.rsplit('_', 1)
        if b in R and R[b].get('text') == S.get(i) or i not in S or os.path.getsize(f) < 1000: continue
        try: y, sr = librosa.load(f, sr=None)
        except Exception: continue
        if m is None: m = WhisperModel('small.en', device='cpu', compute_type='int8', cpu_threads=int(os.environ.get('TH', 1)))
        z = librosa.resample(y, orig_sr=sr, target_sr=16000); seg, _ = m.transcribe(z, word_timestamps=True, language='en', initial_prompt='Kokura, Nagasaki, Tegmark, Oskar Klein, Hugh Everett, Niels Bohr.', condition_on_previous_text=False); W = [(w.word.strip(), w.start, w.end) for g in seg for w in g.words]
        sw = S[i].split(); a = [norm(w) for w in sw]; h = [norm(w[0]) for w in W]; sm = difflib.SequenceMatcher(None, a, h, autojunk=False); t = [None] * len(sw); bad = []
        for op, i0, i1, j0, j1 in sm.get_opcodes():
            if op == 'equal':
                for k in range(i1 - i0): t[i0 + k] = [W[j0 + k][1], W[j0 + k][2]]
            else:
                if ''.join(a[i0:i1]) != ''.join(h[j0:j1]): bad.append((' '.join(sw[i0:i1]), ' '.join(w[0] for w in W[j0:j1])))
                if i1 > i0 and j1 > j0:
                    s, e = W[j0][1], W[j1 - 1][2]
                    for k in range(i0, i1): t[k] = [s + (e - s) * (k - i0) / (i1 - i0), s + (e - s) * (k + 1 - i0) / (i1 - i0)]
        env = np.sqrt(np.convolve(z ** 2, np.ones(320) / 320, 'same')); on = np.where(env > np.percentile(env, 97) * .06)[0]; on0, off = on[0] / 16000, on[-1] / 16000
        last = on0
        for k in range(len(t)):
            if t[k] is None: n = next((t[q][0] for q in range(k, len(t)) if t[q]), off); t[k] = [last, max(last, n)]
            last = t[k][1]
        p = parselmouth.Sound(y.astype(float), sr).to_pitch(None, 50, 300).selected_array['frequency']; p = p[p > 0]; md = float(np.median(p)); fr = env[int(on0 * 16000):int(off * 16000)]; q = fr < np.percentile(fr, 97) * .05; runs = np.diff(np.flatnonzero(np.diff(np.r_[0, q, 0])).reshape(-1, 2)).ravel() / 16000 if q.any() else np.array([0.])
        R[b] = dict(id=i, seed=int(seed), text=S[i], dur=len(y) / sr, on=on0, off=off, words=[[w, round(x[0], 3), round(x[1], 3)] for w, x in zip(sw, t)], err=bad, heard=' '.join(w[0] for w in W), f0=round(md, 1), sd=round(float((12 * np.log2(p / md)).std()), 2), wpm=round(len(sw) / (off - on0) * 60, 1), gap=round(float(runs.max()), 2))
        d = R[b]; print(b, f"{off - on0:.1f}s f0 {d['f0']} sd {d['sd']} wpm {d['wpm']} gap {d['gap']}", 'BAD ' + str(bad) if bad else '', flush=True); json.dump(R, open(OUT, 'w'))
if __name__ == '__main__': main()
