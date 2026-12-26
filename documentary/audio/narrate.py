"""Generate the narration with Qwen3-TTS (Apache-2.0), read in passages and cut into one file per line.

The narrator is a designed voice: it was written as a text description, not cloned from a real person.
Nothing is time-stretched; the slow pace is asked for in the description. Three takes are read of each passage, and the one
kept is accurate, unhurried, and closest in voice to the approved sample (voice/ref.wav).

usage: DOC_WORK=... narrate.py OUT_DIR [beat_id ...]     finished lines are skipped, so it can be interrupted
"""
import json, os, re, sys, time
import numpy as np, soundfile as sf, torch, librosa
from difflib import SequenceMatcher
HERE = os.path.dirname(os.path.abspath(__file__)); WORK = os.environ["DOC_WORK"]; sys.path.insert(0, HERE + "/../script"); os.chdir(WORK)
from narration import CHAPTERS, spoken
from qwen_tts import Qwen3TTSModel
from faster_whisper import WhisperModel
OUT = sys.argv[1]; only = set(sys.argv[2:]); os.makedirs(OUT, exist_ok=True); ROUNDS, SEED = int(os.environ.get("ROUNDS", 2)), int(os.environ.get("SEED", 21))
torch.set_num_threads(4); asr = WhisperModel("small.en", device="cpu", compute_type="int8", cpu_threads=4)
VOICE = "British man in his fifties, warm low voice with a slight rasp, talking quietly to one person, very slow and unhurried, long pauses, natural and conversational, reflective and a little sad, small hesitations, audible breaths. Not a presenter."
load = lambda n: Qwen3TTSModel.from_pretrained("models/Qwen3-TTS-12Hz-1.7B-" + n, device_map="cpu", dtype=torch.bfloat16)
tts, ear = load("VoiceDesign"), load("Base")
def print_of(w, sr): return ear.create_voice_clone_prompt(ref_audio=(w, sr), x_vector_only_mode=True)[0].ref_spk_embedding.float().flatten()
WANT = print_of(*sf.read(HERE + "/voice/ref.wav", dtype="float32"))

NUMW = set("one two three four five six seven eight nine ten eleven twelve thirteen fifteen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million billion fifteenth first percent".split())
def us(w): return w.replace("z", "s").replace("metre", "meter").replace("catalogue", "catalog").replace("our", "or").replace("labelled", "labeled").replace("centre", "center").replace("unliveable", "unlivable")
def norm(s): return [us(w) for w in re.sub(r"[^a-z ]", "", re.sub(r"[-\s]+", " ", s.lower())).split() if w not in NUMW]
def f0(y): p = librosa.yin(y, fmin=55, fmax=300, sr=16000, frame_length=1280); e = librosa.feature.rms(y=y, frame_length=1280, hop_length=320)[0]; n = min(len(p), len(e)); return float(np.median(p[:n][e[:n] > np.percentile(e[:n], 55)]))

def passages():
    """Neighbouring lines are read together, so the voice carries on from one to the next as a person's would."""
    for _, _, _, beats in CHAPTERS:
        g, n = [], 0
        for bid, text, _ in beats:
            say = spoken(text); k = len(say.split())
            if g and n + k > 62: yield g; g, n = [], 0
            g.append((bid, say)); n += k
        if g: yield g

def heard(w, sr):
    y = librosa.resample(w, orig_sr=sr, target_sr=16000); segs, _ = asr.transcribe(y, word_timestamps=True, beam_size=3, condition_on_previous_text=False)
    return y, [(x.word.strip(), x.start, x.end) for s in segs for x in s.words]

def cuts(y, ws, group):
    """Where each line starts and ends: the longest quiet stretch between the last word heard of one line and the first of the next."""
    A = [(t, i) for i, (_, say) in enumerate(group) for t in norm(say)]; B = [(t, x) for x in ws for t in norm(x[0])]
    hit = [[] for _ in group]
    for a, b, n in SequenceMatcher(None, [t for t, _ in A], [t for t, _ in B], autojunk=False).get_matching_blocks():
        for q in range(n): hit[A[a + q][1]].append(B[b + q][1])
    if not all(hit): return None, 0
    e = librosa.feature.rms(y=y, frame_length=480, hop_length=160)[0]; quiet = e < e.max() * .03; edges, short = [0.0], 9.0
    for l, r in zip(hit, hit[1:]):
        a, b = int(l[-1][1] * 100), int(r[0][2] * 100); run, best = 0, (0, 0)
        for i in range(a, min(b, len(quiet))):
            run = run + 1 if quiet[i] else 0; best = max(best, (run, i))
        if best[0] < 12: return None, 0
        short = min(short, best[0] / 100); edges.append((best[1] - best[0] / 2) / 100)
    return edges + [len(y) / 16000], short

for g in passages():
    if only and not only & {b for b, _ in g} or not only and all(os.path.exists(f"{OUT}/{b}.json") for b, _ in g): continue
    whole = "\n".join(s for _, s in g); n = len(whole.split()); cap = int(n / 80 * 60 * 12.5) + 60; best = None; accs = []; name = g[0][0] + ".." + g[-1][0]
    for k in range(ROUNDS):
        torch.manual_seed(SEED + 100 * k + n); t = time.time(); W, sr = tts.generate_voice_design(text=[whole] * 3, language=["English"] * 3, instruct=[VOICE] * 3, max_new_tokens=cap)
        for w in W:
            w = np.asarray(w, np.float32); y, ws = heard(w, sr); acc = SequenceMatcher(None, norm(whole), norm(" ".join(x[0] for x in ws)), autojunk=False).ratio(); accs.append(round(acc, 3)); at, gap = cuts(y, ws, g)
            p, like, rate = f0(y), float(torch.cosine_similarity(WANT, print_of(w, sr), 0)), n / (len(w) / sr) * 60
            s = acc * 3 - max(0, rate - 155) / 150 - max(0, 136 - rate) / 80 - .06 * max(0, abs(12 * np.log2(p / 101)) - .7) - 15 * max(0, .986 - like) - (0 if at else 3)
            m = dict(acc=round(acc, 3), like=round(like, 3), f0=round(p, 1), wpm=round(rate), gap=gap, score=round(float(s), 3)); print("PASSAGE", name, n, "words", m, round(time.time() - t), "s", flush=True)
            if best is None or s > best[0]: best = (s, w, m, ws, at)
        same = accs.count(best[2]["acc"]) > 1 and best[2]["acc"] == max(accs) and best[2]["acc"] > .9       # takes that agree differ from the script only in how the transcriber spells
        if (best[2]["acc"] > .97 or same) and best[4] and best[0] - 3 * best[2]["acc"] > -.6: break
    s, w, m, ws, at = best
    if at is None: print("FAILED", name, flush=True); continue
    w = librosa.resample(w, orig_sr=sr, target_sr=48000, res_type="soxr_vhq")
    for (b, _), a, z in zip(g, at, at[1:]):
        sf.write(f"{OUT}/{b}.wav", w[int(a * 48000):int(z * 48000)], 48000, subtype="PCM_24")
        json.dump({**m, "sec": round(z - a, 2), "words": [(x, round(max(0, i - a), 3), round(j - a, 3)) for x, i, j in ws if a <= (i + j) / 2 < z]}, open(f"{OUT}/{b}.json", "w"))
print("NARRATION DONE", flush=True)
