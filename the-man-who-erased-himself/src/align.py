"""Find when every word of the finished narration is spoken.  python align.py  ->  /opt/m/work/timing.json
The recording itself is only read, never changed."""
import json, difflib, re, sys, os, numpy as np, soundfile as sf
from concurrent.futures import ProcessPoolExecutor
A = os.environ.get('NARR', '/opt/a2/narration'); N_ = lambda s: re.sub(r'[^a-z0-9]', '', s.lower())
NUM = {'one': '1', 'two': '2', 'three': '3', 'four': '4', 'five': '5', 'six': '6', 'seven': '7', 'eight': '8', 'nine': '9', 'ten': '10', 'thirteen': '13', 'fifteen': '15', 'sixteen': '16', 'twelfth': '12th', 'twenty': '20'}
def same(a): a = N_(a); return NUM.get(a, a)
def work(job):
    ids, T_ = job; from faster_whisper import WhisperModel; import glob; d = [os.path.dirname(f) for f in glob.glob('/opt/a2/cache/Systran--faster-whisper-small.en/**/model.bin', recursive=True)][0]; w = WhisperModel(d, device='cpu', compute_type='int8', cpu_threads=1); y, sr = sf.read(A + '.wav', dtype='float32'); y = y.mean(1) if y.ndim > 1 else y; out = []
    from scipy.signal import resample_poly
    for i in ids:
        x = T_[i]; a, b = max(0, int((x['start'] - .15) * sr)), int((x['end'] + .15) * sr); z = resample_poly(y[a:b], 16000, sr).astype(np.float32); seg, _ = w.transcribe(z, word_timestamps=True, beam_size=2, condition_on_previous_text=False); h = [(q.word, q.start + a / sr, q.end + a / sr) for s in seg for q in s.words]; W = x['text'].split(); sm = difflib.SequenceMatcher(None, [same(q) for q in W], [same(q[0]) for q in h], autojunk=False); t = [None] * len(W)
        for p, q, n in sm.get_matching_blocks():
            for k in range(n): t[p + k] = h[q + k][1]
        hit = sum(v is not None for v in t); k = [j for j, v in enumerate(t) if v is not None]; c = np.r_[0, np.cumsum([len(q) + 1 for q in W])].astype(float)
        xp = [c[j] for j in k]; fp = [t[j] for j in k]
        if not xp or xp[0] > 0: xp, fp = [0.] + xp, [x['start']] + fp
        xp, fp = xp + [c[-1]], fp + [x['end']]; tt = np.interp(c[:-1], xp, np.maximum.accumulate(fp)); tt[0] = min(tt[0], x['start'] + .12); out.append((i, [round(float(v), 3) for v in tt], round(hit / len(W), 2), ' '.join(q[0].strip() for q in h)))
    return out
if __name__ == '__main__':
    T_ = json.load(open(A + '.json')); n = int(sys.argv[1]) if len(sys.argv) > 1 else 4; R = {}
    with ProcessPoolExecutor(n) as ex:
        for o in ex.map(work, [(list(range(k, len(T_), n)), T_) for k in range(n)]):
            for i, t, h, s in o: R[i] = (t, h, s)
    json.dump([dict(start=x['start'], end=x['end'], text=' '.join(x['text'].split()), words=R[i][0]) for i, x in enumerate(T_)], open(os.environ.get('OUT', '/opt/m/work/timing.json'), 'w'), indent=0)
    for i, x in enumerate(T_):
        if R[i][1] < .93: print(i + 1, R[i][1], '\n   script:', x['text'][:200], '\n   heard: ', R[i][2][:200])
    print(len(T_), 'passages, words matched', round(np.mean([R[i][1] for i in R]), 3), 'end', T_[-1]['end'])
