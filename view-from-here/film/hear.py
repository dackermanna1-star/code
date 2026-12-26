"""Finds out when he says every word. WORK/narrator-a2/narration.wav -> WORK/words.json: [word, start, end] in seconds.

usage: DOC_WORK=... nar/bin/python hear.py       (faster-whisper small.en, the listener the narrator pack already uses; passages are heard one by one so a mistake can't spread)
"""
import json, os, sys, time
import numpy as np, soundfile as sf
from scipy.signal import resample_poly
from faster_whisper import WhisperModel
W_ = os.environ["DOC_WORK"]; D = f"{W_}/narrator-a2"; N = json.load(open(f"{D}/narration.json")); y, sr = sf.read(f"{D}/narration.wav", dtype="float32", always_2d=True); y = y.mean(1); t0 = time.time(); out = []
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + "/../voice"); from narrate import LISTENER_MODEL, HF, fetch
m = WhisperModel(fetch("Systran/faster-whisper-small.en", LISTENER_MODEL, [HF]), device="cpu", compute_type="int8", cpu_threads=4)
for n in N:
    a = max(0, n["start"] - .25); x = resample_poly(y[int(a * sr):int((n["end"] + .3) * sr)], 1, sr // 16000).astype(np.float32)
    s, _ = m.transcribe(x, language="en", beam_size=5, word_timestamps=True, condition_on_previous_text=False, initial_prompt=n["text"][:200]); ws = [[w.word.strip(), round(a + w.start, 3), round(a + w.end, 3)] for g in s for w in g.words]; out += ws
    if abs(len(ws) - len(n["text"].split())) > 1: print("passage", n["passage"], "has", len(n["text"].split()), "words, heard", len(ws), ":", " ".join(w[0] for w in ws)[:160])
json.dump(out, open(f"{W_}/words.json", "w")); print(len(out), "words in", round(time.time() - t0), "s")
