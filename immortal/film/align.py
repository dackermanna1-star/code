"""Listens to the finished narration and writes down when every word falls: words.json, for the pictures and the subtitles."""
import json, re, os, difflib, librosa, soundfile as sf
from faster_whisper import WhisperModel
WORK = os.environ.get("FILM_WORK", "/tmp/claude-0/s/257400448162/scratchpad"); D = f"{WORK}/narrator-a2"; J = json.load(open(f"{D}/narration.json")); J = J if isinstance(J, list) else J.get("passages") or J["lines"]
y, sr = sf.read(f"{D}/narration.wav", dtype="float32", always_2d=True); y = y.mean(1); W = WhisperModel("small.en", device="cpu", compute_type="int8", cpu_threads=4, download_root=f"{WORK}/models/narr/whisper"); norm = lambda w: re.sub(r"[^a-z0-9]", "", w.lower()); out = []
for q in J:
    a, b = q["start"], q["end"]; x = librosa.resample(y[int(max(0, a - .15) * sr):int((b + .15) * sr)], orig_sr=sr, target_sr=16000); seg, _ = W.transcribe(x, word_timestamps=True, language="en", beam_size=3, initial_prompt=q["text"][:200]); h = [(w.word.strip(), w.start + max(0, a - .15), w.end + max(0, a - .15)) for s in seg for w in s.words]
    toks = q["text"].split(); m = difflib.SequenceMatcher(None, [norm(t) for t in toks], [norm(w[0]) for w in h], autojunk=False); T = [None] * len(toks)
    for i, j, n in m.get_matching_blocks():
        for k in range(n): T[i + k] = (h[j + k][1], h[j + k][2])
    known = [(-1, a, a)] + [(i, *t) for i, t in enumerate(T) if t] + [(len(toks), b, b)]
    for (i0, _, e0), (i1, s1, _) in zip(known, known[1:]):
        for i in range(i0 + 1, i1): u = (i - i0 - 1) / (i1 - i0 - 1); d = (s1 - e0) / (i1 - i0 - 1); T[i] = (e0 + u * (s1 - e0), e0 + u * (s1 - e0) + d)
    out.append(dict(start=a, end=b, words=[(t, round(float(s), 3), round(float(e), 3)) for t, (s, e) in zip(toks, T)])); miss = len(toks) - sum(n for *_, n in m.get_matching_blocks()); print(len(out), f"{a:.2f}-{b:.2f}", "missed", miss, q["text"][:50], flush=True)
json.dump(out, open(f"{D}/words.json", "w"))
