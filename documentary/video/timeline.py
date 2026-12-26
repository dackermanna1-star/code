"""Turns narration takes into the film's clock. Everything else (picture, music, subtitles) hangs off this.

usage: timeline.py    -> WORK/voice.wav, WORK/timeline.json, WORK/subs.srt
The voice is never altered: no change of speed, no silence inserted inside a line. Only the pauses between lines are set here.
"""
import json, os, re, shutil, subprocess, sys
import numpy as np, soundfile as sf
from difflib import SequenceMatcher
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + "/../script")
from narration import CHAPTERS, spoken
WORK = os.environ.get("DOC_WORK", "work"); SR = 48000
SENT_GAP, COMMA_GAP = 0.56, 0.24        # only for drafts without a voice
PAUSE = 0.69                            # written pauses, scaled; the voice already rests between sentences, and the film has to stay under twenty minutes
DRAFT = "--draft" in sys.argv
HOLD = {"open9", "under7", "cat8", "ctrl7", "ctrl8"}      # silences that are never squeezed
def key(s): return re.sub(r"[^a-z0-9]", "", s.lower()).replace("z", "s").replace("metre", "meter").replace("catalogue", "catalog")

def draft_beat(text, wpm=142):
    """Silence of about the right length, so pictures can be cut before a take exists."""
    tk = text.split(); per = 60 / wpm; t, W_ = .05, []
    for w in tk: W_.append((w, t, t + per * .85)); t += per + (SENT_GAP if w[-1] in ".?!:" else COMMA_GAP * .5 if w[-1] == "," else 0)
    return np.zeros(int((t + .1) * SR), np.float32), W_

def by_script(toks, words):
    """The written words with the times they were heard at. Where the transcript spells differently (1990, 70,000), the time is shared out by length."""
    out, H = [], [key(w[0]) for w in words]; K = [key(t) for t in toks]
    for op, i, j, k, l in SequenceMatcher(None, K, H, autojunk=False).get_opcodes():
        if op == "equal": out += [(toks[i + q], *words[k + q][1:]) for q in range(j - i)]
        elif j > i:
            a = words[k][1] if l > k else words[k - 1][2] if k else 0.0; z = words[l - 1][2] if l > k else words[k][1] if k < len(words) else words[-1][2]
            n = [max(1, len(x)) for x in K[i:j]]; c = np.cumsum([0] + n) / sum(n); out += [(toks[i + q], a + (z - a) * c[q], a + (z - a) * c[q + 1]) for q in range(j - i)]
    return [(x, float(s), float(e)) for x, s, e in out]

def load_beat(bid, text):
    kept = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../audio/takes", bid)
    if not os.path.exists(f"{WORK}/narr/{bid}.json") and os.path.exists(kept + ".json"):      # the takes used in the film
        os.makedirs(f"{WORK}/narr", exist_ok=True); subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", kept + ".opus", "-ar", str(SR), "-c:a", "pcm_s24le", f"{WORK}/narr/{bid}.wav"], check=True); shutil.copy(kept + ".json", f"{WORK}/narr/")
    if DRAFT and not os.path.exists(f"{WORK}/narr/{bid}.json"): return draft_beat(text)
    src = f"{WORK}/narr/{bid}.wav"; meta = json.load(open(f"{WORK}/narr/{bid}.json"))
    w, sr = sf.read(src, dtype="float32"); assert sr == SR
    if w.ndim > 1: w = w.mean(1)
    words = [(a, float(s), float(e)) for a, s, e in meta["words"]]
    e = np.convolve(w ** 2, np.ones(480) / 480, "same") ** .5; th = max(e.max() * .012, 1e-4); on = np.where(e > th)[0]
    a, b = max(0, on[0] - int(.12 * SR)), min(len(w), on[-1] + int(.30 * SR))
    y = w[a:b].copy(); y[:480] *= np.linspace(0, 1, 480); y[-4800:] *= np.linspace(1, 0, 4800); d = len(y) / SR
    return y, by_script(spoken(text).split(), [(x, min(d, max(0, s - a / SR)), min(d, max(0, z - a / SR))) for x, s, z in words])

def build():
    t = 0.0; ch, beats, parts = [], {}, []; loaded = {b[0]: load_beat(b[0], b[1]) for c in CHAPTERS for b in c[3]}
    for ck, title, lead, bs in CHAPTERS:
        ch.append(dict(key=ck, title=title, start=t, lead=lead)); t += lead
        for bid, text, pause in bs:
            y, words = loaded[bid]; d = len(y) / SR
            beats[bid] = dict(start=round(t, 3), end=round(t + d, 3), text=text, words=[(x, round(t + s, 3), round(t + e, 3)) for x, s, e in words]); parts.append((t, y)); t += d + pause * (1 if bid in HOLD else PAUSE)
        ch[-1]["end"] = t
    total = t + CREDITS; v = np.zeros(int(total * SR) + SR, np.float32)
    for s, y in parts: i = int(s * SR); v[i:i + len(y)] += y
    return dict(total=round(total, 3), story_end=round(t, 3), chapters=ch, beats=beats), v
CREDITS = 17.0

def ts(x): x = max(0, x); return f"{int(x//3600):02d}:{int(x%3600//60):02d}:{int(x%60):02d},{int(x%1*1000):03d}"

def srt(tl):
    """Subtitles from the written script (not the transcript), split at sentence and clause breaks."""
    out = []
    for b in tl["beats"].values():
        chunks = []; cur = ""
        for part in re.findall(r"[^.,:?!]+[.,:?!]*\s*", b["text"]):
            if cur and (len(cur) + len(part) > 84 or cur.rstrip()[-1:] in ".?!" and len(cur) > 34): chunks.append(cur.strip()); cur = ""
            cur += part
        if cur.strip(): chunks.append(cur.strip())
        tot = sum(len(c) for c in chunks); W_ = b["words"]; nw = sum(len(c.split()) for c in chunks); acc = 0
        for i, c in enumerate(chunks):
            s = W_[min(len(W_) - 1, round(acc / nw * len(W_)))][1] if i else b["start"]; acc += len(c.split()); e = W_[min(len(W_) - 1, max(0, round(acc / nw * len(W_)) - 1))][2] if i < len(chunks) - 1 else b["end"]
            if len(c) > 44: ws = c.split(); k = min(range(1, len(ws)), key=lambda q: abs(len(" ".join(ws[:q])) - len(" ".join(ws[q:])))); c = " ".join(ws[:k]) + "\n" + " ".join(ws[k:])
            out.append([s, max(e + .15, s + .9), c])
    for p, q in zip(out, out[1:]): p[1] = min(p[1], q[0])          # never two at once
    return "\n".join(f"{i + 1}\n{ts(s)} --> {ts(e)}\n{c}\n" for i, (s, e, c) in enumerate(out))

if __name__ == "__main__":
    tl, v = build(); json.dump(tl, open(f"{WORK}/timeline.json", "w")); sf.write(f"{WORK}/voice.wav", v, SR, subtype="PCM_24"); open(f"{WORK}/subs.srt", "w").write(srt(tl))
    sp = sum(b["end"] - b["start"] for b in tl["beats"].values()); wc = sum(len(b["text"].split()) for b in tl["beats"].values())
    print(f"total {tl['total']/60:.2f} min  speech {sp/60:.2f} min  {wc/sp*60:.0f} wpm  pauses x{PAUSE:.2f}")
    for c in tl["chapters"]: print(f"  {c['start']/60:5.2f}  {c['key']:10s} {c['end']-c['start']:.0f}s")
