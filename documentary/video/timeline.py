"""Turns narration takes into the film's clock. Everything else (picture, music, subtitles) hangs off this.

usage: timeline.py    -> WORK/voice.wav, WORK/timeline.json, WORK/subs.srt
Breathing room is added at sentence breaks: the model reads a little faster than this film wants to go.
"""
import json, os, re, shutil, subprocess, sys
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + "/../script")
from narration import CHAPTERS, spoken
WORK = os.environ.get("DOC_WORK", "work"); SR = 48000
SENT_GAP, COMMA_GAP = 0.56, 0.24        # target silence after a sentence / minimum after a comma
def tempo(bid): return 1.04 if re.match("open|arith|visit|window|under", bid) else 1.0      # the first takes were read slower; this evens them out
PAUSE = 0.92                            # written pauses, scaled; the film has to stay under twenty minutes
DRAFT = "--draft" in sys.argv
HOLD = {"open9", "under7", "cat8", "ctrl7", "ctrl8"}      # silences that are never squeezed
SLOT = {"visit2": 19.4}                               # beat: fixed distance to the next line, so that a retake moves nothing after it
SLOW = {"open5": 1.05, "ctrl7": 1.05, "ctrl5": .95, "paper8": 1.0, "arith8": .75, "narrow9": .72, "sand6": .72, "ctrl1": .72}

def key(s): return re.sub(r"[^a-z0-9]", "", s.lower()).replace("z", "s").replace("metre", "meter").replace("catalogue", "catalog")

def draft_beat(text, wpm=142):
    """Silence of about the right length, so pictures can be cut before a take exists."""
    tk = text.split(); per = 60 / wpm; t, W_ = .05, []
    for w in tk: W_.append((w, t, t + per * .85)); t += per + (SENT_GAP if w[-1] in ".?!:" else COMMA_GAP * .5 if w[-1] == "," else 0)
    return np.zeros(int((t + .1) * SR), np.float32), W_

def load_beat(bid, text):
    kept = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../audio/takes", bid)
    if not os.path.exists(f"{WORK}/narr/{bid}.json") and os.path.exists(kept + ".json"):      # the takes used in the film
        os.makedirs(f"{WORK}/narr", exist_ok=True); subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", kept + ".opus", "-ar", str(SR), "-c:a", "pcm_s24le", f"{WORK}/narr/{bid}.wav"], check=True); shutil.copy(kept + ".json", f"{WORK}/narr/")
    if DRAFT and not os.path.exists(f"{WORK}/narr/{bid}.json"): return draft_beat(text)
    k = tempo(bid); src, tmp = f"{WORK}/narr/{bid}.wav", f"{WORK}/narr_t/{bid}_{k:.3f}.wav"; meta = json.load(open(f"{WORK}/narr/{bid}.json"))
    if k != 1:
        os.makedirs(f"{WORK}/narr_t", exist_ok=True)
        if not os.path.exists(tmp) or os.path.getmtime(tmp) < os.path.getmtime(src): subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-af", f"atempo={k}", "-c:a", "pcm_s24le", tmp], check=True)
        src = tmp
    w, sr = sf.read(src, dtype="float32"); assert sr == SR
    if w.ndim > 1: w = w.mean(1)
    words = [(a, float(s) / k, float(e) / k) for a, s, e in meta["words"]]
    e = np.convolve(w ** 2, np.ones(480) / 480, "same") ** .5; th = max(e.max() * .012, 1e-4); on = np.where(e > th)[0]
    a, b = max(0, on[0] - int(.06 * SR)), min(len(w), on[-1] + int(.16 * SR))
    # sentence ends, located by walking the written words against the transcript in proportion
    toks = spoken(text).split(); n, m = len(toks), len(words); cuts = []
    from difflib import SequenceMatcher
    sm = SequenceMatcher(None, [key(x) for x in toks], [key(x[0]) for x in words], autojunk=False); mp = {}
    for i, j, k in sm.get_matching_blocks():
        for q in range(k): mp[i + q] = j + q
    for i, tk in enumerate(toks[:-1]):
        c = tk[-1]
        if c not in ".,:?!": continue
        j = mp.get(i); j2 = mp.get(i + 1)
        if j is None and j2 is None: continue
        t0 = words[j][2] if j is not None else words[j2][1] - .3; t1 = words[j2][1] if j2 is not None else t0 + .3
        lo, hi = int(max(0, (t0 - .12)) * SR), int((max(t1, t0) + .10) * SR); hi = min(hi, len(w) - 1)
        if hi - lo < 400: continue
        q = lo + int(np.argmin(e[lo:hi])); quiet = e < th * 2.0
        l = q; r = q
        while l > lo - SR // 5 and l > 0 and quiet[l - 1]: l -= 1
        while r < hi + SR // 5 and r < len(w) - 1 and quiet[r + 1]: r += 1
        have = (r - l) / SR; want = SLOW.get(bid, SENT_GAP) if c in ".?!:" else COMMA_GAP
        if have > .04 and want > have: cuts.append((q, int((want - have) * SR)))
    out, pos, shifts = [], a, []
    rng = np.random.default_rng(1)
    for q, n_ in sorted(cuts):
        if q <= pos: continue
        f = min(240, q - pos); seg = w[pos:q].copy(); seg[-f:] *= np.linspace(1, 0, f); out += [seg, np.zeros(n_, np.float32)]; shifts.append((q / SR, n_ / SR)); pos = q
    out.append(w[pos:b].copy()); y = np.concatenate(out); f = 480; y[:f] *= np.linspace(0, 1, f); y[-1920:] *= np.linspace(1, 0, 1920)
    def mv(t): return t - a / SR + sum(d for q, d in shifts if q <= t + .02)
    return y, [(x, max(0, mv(s)), max(0, mv(z - .03) + .03)) for x, s, z in words]

def build():
    t = 0.0; ch, beats, parts = [], {}, []; loaded = {b[0]: load_beat(b[0], b[1]) for c in CHAPTERS for b in c[3]}
    for ck, title, lead, bs in CHAPTERS:
        ch.append(dict(key=ck, title=title, start=t, lead=lead)); t += lead
        for bid, text, pause in bs:
            y, words = loaded[bid]; d = len(y) / SR
            beats[bid] = dict(start=round(t, 3), end=round(t + d, 3), text=text, words=[(x, round(t + s, 3), round(t + e, 3)) for x, s, e in words]); parts.append((t, y)); t += SLOT[bid] if bid in SLOT else d + pause * (1 if bid in HOLD else PAUSE)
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
