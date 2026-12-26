"""Check every take against the script, time its words, and measure how spoken it sounds. Run with the speech-recognition venv.
Writes takes2.json: {take: {id, words:[[script word, t0, t1]], err, wpm, sd (melody, semitones), slow (seconds per syllable of the slowest tenth), ...}}"""
import sys, os, re, json, glob, difflib, numpy as np, librosa, parselmouth
from faster_whisper import WhisperModel
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from script import LINES, TOGETHER
T = '/opt/work/takes2'; OUT = '/opt/work/takes2.json'
NUM = {'ninth': '9', '9th': '9', 'three': '3', 'four': '4', 'fourth': '4', '4th': '4', 'third': '3', '3rd': '3', 'fifty': '50', 'fiftyone': '51', 'ten': '10', 'thousand': '000', 'twentyeight': '28', 'twentythree': '23', 'two': '2', 'seven': '7', 'seventy': '70', 'one': '1', 'metre': 'meter', 'metres': 'meters', 'millimetre': 'millimeter', 'travelling': 'traveling', 'realised': 'realized', 'rubbish': 'rubbish', 'slits': 'slits', 'grey': 'gray'}
def norm(w): w = re.sub(r"[^a-z0-9]", '', w.lower().replace('’', "'")); return NUM.get(w, w)
def syl(w): w = re.sub('[^a-z]', '', w.lower()); n = len(re.findall('[aeiouy]+', w)); return max(1, n - (w.endswith('e') and n > 1 and not w.endswith('le')))
def main():
    R = json.load(open(OUT)) if os.path.exists(OUT) else {}; L = {i: t for i, t, _ in LINES}; S = {g[0]: ' '.join(L[i] for i in g) for g in TOGETHER}; m = None
    for f in sorted(glob.glob(T + '/*.wav'), key=os.path.getmtime):
        b = os.path.basename(f)[:-4]; i, seed = b.rsplit('_', 1)
        if i not in S or (b in R and R[b]['text'] == S[i]) or os.path.getsize(f) < 1000: continue
        try: y, sr = librosa.load(f, sr=None)
        except Exception: continue
        if m is None: m = WhisperModel('small.en', device='cpu', compute_type='int8', cpu_threads=int(os.environ.get('TH', 1)))
        z = librosa.resample(y, orig_sr=sr, target_sr=16000); seg, _ = m.transcribe(z, word_timestamps=True, language='en', initial_prompt='Kokura, Nagasaki, Tegmark, Oskar Klein, Hugh Everett, Niels Bohr.'); W = [(w.word.strip(), w.start, w.end) for q in seg for w in q.words]
        sw = S[i].split(); a = [norm(w) for w in sw]; h = [norm(w[0]) for w in W]; t = [None] * len(sw); bad = []
        for op, i0, i1, j0, j1 in difflib.SequenceMatcher(None, a, h, autojunk=False).get_opcodes():
            if op == 'equal':
                for k in range(i1 - i0): t[i0 + k] = [W[j0 + k][1], W[j0 + k][2]]
            else:
                if ''.join(a[i0:i1]) != ''.join(h[j0:j1]): bad.append((' '.join(sw[i0:i1]), ' '.join(w[0] for w in W[j0:j1])))
                if i1 > i0 and j1 > j0:
                    s, e = W[j0][1], W[j1 - 1][2]
                    for k in range(i0, i1): t[k] = [s + (e - s) * (k - i0) / (i1 - i0), s + (e - s) * (k + 1 - i0) / (i1 - i0)]
        env = np.sqrt(np.convolve(z ** 2, np.ones(320) / 320, 'same')); on = np.where(env > np.percentile(env, 97) * .06)[0]; on0, off = on[0] / 16000, on[-1] / 16000; last = on0
        for k in range(len(t)):
            if t[k] is None: n = next((t[q][0] for q in range(k, len(t)) if t[q]), off); t[k] = [last, max(last, n)]
            last = t[k][1]
        p = parselmouth.Sound(y.astype(float), sr).to_pitch(None, 50, 350).selected_array['frequency']; p = p[p > 0]; md = float(np.median(p)); st = 12 * np.log2(p / md); st = st[abs(st) < 14]; d = [(w[1] - w[0]) / syl(x) for w, x in zip(t, sw) if not re.search(r'[.,:?]$', x)]; pau = [y_[0] - x_[1] for x_, y_ in zip(t, t[1:]) if y_[0] - x_[1] > .18]
        r = R[b] = dict(id=i, seed=int(seed), text=S[i], dur=len(y) / sr, on=on0, off=off, words=[[w, round(x[0], 3), round(x[1], 3)] for w, x in zip(sw, t)], err=bad, f0=round(md, 1), sd=round(float(st.std()), 2), wpm=round(len(sw) / (off - on0) * 60, 1), slow=round(float(np.percentile(d, 90)), 3), longest=round(max(pau + [0]), 2))
        print(b, f"{off - on0:.1f}s f0 {r['f0']} sd {r['sd']} wpm {r['wpm']} slow {r['slow']} pause {r['longest']}", 'BAD ' + str(bad) if bad else '', flush=True); json.dump(R, open(OUT, 'w'))
if __name__ == '__main__': main()
