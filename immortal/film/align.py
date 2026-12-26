"""Listens to the finished narration and writes down when every word falls: words.json, for the pictures and the subtitles. What it has heard once it remembers."""
import json, re, os, difflib, librosa, soundfile as sf
from faster_whisper import WhisperModel
WORK = os.environ.get("FILM_WORK", "/tmp/claude-0/s/257400448162/scratchpad"); D = f"{WORK}/narrator-a2"; norm = lambda w: re.sub(r"[^a-z0-9]", "", w.lower()); PAD = .15; W = None
def hear(x, text, prompt):
    global W; W = W or WhisperModel(f"{WORK}/models/narr/Systran--faster-whisper-small.en", device="cpu", compute_type="int8", cpu_threads=4); seg, _ = W.transcribe(x, word_timestamps=True, language="en", beam_size=3, initial_prompt=text[:200] if prompt else None, condition_on_previous_text=False); h = [(w.word.strip(), w.start - PAD, w.end - PAD) for s in seg for w in s.words]
    toks = text.split(); m = difflib.SequenceMatcher(None, [norm(t) for t in toks], [norm(w[0]) for w in h], autojunk=False); T = [None] * len(toks)
    for i, j, n in m.get_matching_blocks():
        for k in range(n): T[i + k] = (h[j + k][1], h[j + k][2])
    return sum(t is None for t in T), T
if __name__ == "__main__":
    J = json.load(open(f"{D}/narration.json")); y, sr = sf.read(f"{D}/narration.wav", dtype="float32", always_2d=True); y = y.mean(1); C = f"{D}/heard.json"; M = json.load(open(C)) if os.path.exists(C) else {}; out = []
    for q in J:
        a, b = q["start"], q["end"]; key = f"{q['text']}|{b - a:.2f}"; toks = q["text"].split()
        if key not in M:
            x = librosa.resample(y[int(max(0, a - PAD) * sr):int((b + PAD) * sr)], orig_sr=sr, target_sr=16000); miss, T = min((hear(x, q["text"], p) for p in (False, True)), key=lambda r: r[0]); known = [(-1, 0, 0)] + [(i, *t) for i, t in enumerate(T) if t] + [(len(toks), b - a, b - a)]
            for (i0, _, e0), (i1, s1, _) in zip(known, known[1:]):
                for i in range(i0 + 1, i1): d = (s1 - e0) / (i1 - i0 - 1); T[i] = (e0 + (i - i0 - 1) * d, e0 + (i - i0) * d)
            M[key] = [miss, [[round(float(s), 3), round(float(e), 3)] for s, e in T]]; json.dump(M, open(C, "w")); print(len(out) + 1, "missed", miss, q["text"][:50], flush=True)
        out.append(dict(start=a, end=b, words=[(t, round(a + s, 3), round(a + e, 3)) for t, (s, e) in zip(toks, M[key][1])]))
    json.dump(out, open(f"{D}/words.json", "w")); print("all", len(out), "passages, worst", max(m for m, _ in M.values()))
