"""Generate the narration with VoxCPM2 (Apache-2.0), one file per beat.

The narrator is a designed voice: it was written as a text description, not cloned from a real person.
A single designed take (ref.wav) is used as the continuation prompt for every beat so the voice stays put.
Each beat is transcribed and scored; weak takes are retried with another seed and the best is kept.

usage: narrate.py OUT_DIR [beat_id ...]      (needs DOC_WORK, and ref.wav / ref.txt in it)
"""
import json, os, re, sys, time
import numpy as np, soundfile as sf, torch, librosa
from difflib import SequenceMatcher
HERE = os.path.dirname(os.path.abspath(__file__)); WORK = os.environ["DOC_WORK"]
sys.path[:0] = [HERE + "/../script", HERE]
os.chdir(WORK)
from narration import CHAPTERS, spoken
from voxfast import load
from faster_whisper import WhisperModel

OUT = sys.argv[1]; only = set(sys.argv[2:]); os.makedirs(OUT, exist_ok=True)
REF, REFT = os.environ.get("REF", "ref_mid.wav"), open("ref.txt").read().strip()
TAKES = int(os.environ.get("TAKES", 3)); SEED = int(os.environ.get("SEED", 100))
torch.set_num_threads(4)
asr = WhisperModel("base.en", device="cpu", compute_type="int8", cpu_threads=4)
vox = load(); SR = vox.tts_model.sample_rate

NUMW = set("one two three four five six seven eight nine ten eleven twelve thirteen fifteen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million billion fifteenth first percent".split())
def us(w): return w.replace("z", "s").replace("metre", "meter").replace("catalogue", "catalog").replace("our", "or")      # the transcriber spells American; fold both sides together
def norm(s): return [us(w) for w in re.sub(r"[^a-z ]", "", re.sub(r"[-]", " ", s.lower())).split() if w not in NUMW]   # digits and number words drop out of both sides
def f0(y):
    y = librosa.resample(y, orig_sr=SR, target_sr=16000); p = librosa.yin(y, fmin=55, fmax=260, sr=16000, frame_length=1280); e = librosa.feature.rms(y=y, frame_length=1280, hop_length=320)[0]
    n = min(len(p), len(e)); p, e = p[:n], e[:n]; p = p[e > np.percentile(e, 55)]; return float(np.median(p)), float(np.std(12 * np.log2(p / np.median(p))))
F_REF = f0(librosa.load(REF, sr=SR)[0])[0]

def score(w, text):
    y16 = librosa.resample(w, orig_sr=SR, target_sr=16000)
    segs, _ = asr.transcribe(y16, word_timestamps=True, beam_size=3); ws = [(x.word.strip(), round(x.start, 3), round(x.end, 3)) for s in segs for x in s.words]
    a, b = [t for t in norm(text)], [t for t in norm(" ".join(x[0] for x in ws))]
    acc = SequenceMatcher(None, a, b, autojunk=False).ratio(); p, sd = f0(w); rate = len(text.split()) / (len(w) / SR) * 60
    s = acc - .035 * abs(12 * np.log2(p / F_REF)) - max(0, rate - 160) / 220 - max(0, 105 - rate) / 200
    return s, dict(acc=round(acc, 3), f0=round(p, 1), wpm=round(rate), words=ws)

for ck, _, _, beats in CHAPTERS:
    for bid, text, _ in beats:
        if only and bid not in only: continue
        if not only and os.path.exists(f"{OUT}/{bid}.json"): continue
        best = None; say = spoken(text)
        for k in range(TAKES):
            torch.manual_seed(SEED + k * 17 + len(say)); t = time.time()
            w = vox.generate(text=say, prompt_wav_path=REF, prompt_text=REFT, reference_wav_path=REF, cfg_value=2.0, inference_timesteps=7, retry_badcase=False)
            w = np.asarray(w, np.float32); s, m = score(w, say); m.update(take=k, score=round(float(s), 3), sec=round(len(w) / SR, 2))
            print("BEAT", bid, {q: v for q, v in m.items() if q != "words"}, round(time.time() - t), "s", flush=True)
            if best is None or s > best[0]: best = (s, w, m)
            if s > .88: break
        sf.write(f"{OUT}/{bid}.wav", best[1], SR, subtype="PCM_24"); json.dump(best[2], open(f"{OUT}/{bid}.json", "w"))
print("NARRATION DONE", flush=True)
