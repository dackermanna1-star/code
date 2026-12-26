"""The film's clock: when every passage and every word is spoken. Picture, music and subtitles all hang off it.

usage: clock.py           reads narration.json/.wav from WORK/narrator-a2 and words.json (from hear.py) -> WORK/timeline.json, voice.wav, subs.srt
       clock.py --draft   the same from the script alone, with a guessed pace, so that scenes can be built before the recording is done
The voice is never altered; it only starts LEAD seconds into the film.
"""
import json, os, re, sys
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE + "/../../documentary/video"); sys.path.insert(0, HERE + "/../../documentary/script")
from timeline import by_script, srt
WORK = os.environ["DOC_WORK"]; SR = 48000; LEAD, CREDITS = 3.4, 17.0
CHAPTERS = [("p1", "This evening"), ("p5", "Ten years, and a hundred"), ("p8", "A thousand years"), ("p12", "Ten thousand years"), ("p15", "A hundred thousand years"), ("p18", "A million years"), ("p21", "Ten million years"), ("p23", "A hundred million years"), ("p25", "Two hundred and fifty million years"), ("p28", "The last eclipse"), ("p29", "A billion years"), ("p35", "Five billion years, and then the Sun"), ("p39", "Trillions"), ("p43", "One long line"), ("p45", "This evening")]

def passages():
    out = []
    for b in re.split(r"\n\s*\n", open(HERE + "/../script.txt").read().strip()):
        m = re.fullmatch(r"\[pause ([\d.]+)\]", b.strip())
        if m: out[-1][1] = float(m[1])
        else: out.append([" ".join(b.split()), 1.6])
    return out

def draft():
    t = LEAD; B = {}
    for i, (s, p) in enumerate(passages()):
        a = t; w = []
        for x in s.split(): w.append((x, round(t, 3), round(t + .3, 3))); t += .36 + (.55 if x[-1] in ".?!" else .22 if x[-1] == "," else 0)
        t -= .5; B[f"p{i + 1}"] = dict(start=round(a, 3), end=round(t, 3), text=s, words=w); t += p
    return B, t

def real():
    N = json.load(open(f"{WORK}/narrator-a2/narration.json")); H = json.load(open(f"{WORK}/words.json")); B = {}; P = passages(); assert len(N) == len(P), (len(N), len(P))
    for i, (n, (s, p)) in enumerate(zip(N, P)):
        assert " ".join(n["text"].split()) == s, (i + 1, n["text"][:60]); a, e = n["start"] + LEAD, n["end"] + LEAD; hw = [(w, x + LEAD, y + LEAD) for w, x, y in H if n["start"] - .3 <= (x + y) / 2 <= n["end"] + .3]; B[f"p{i + 1}"] = dict(start=round(a, 3), end=round(e, 3), text=s, words=[(w, round(clip_(x, a, e), 3), round(clip_(y, a, e), 3)) for w, x, y in by_script(s.split(), hw)])
    return B, B[f"p{len(P)}"]["end"] + P[-1][1]
clip_ = lambda v, a, b: max(a, min(b, v))

if __name__ == "__main__":
    B, end = draft() if "--draft" in sys.argv else real(); T = dict(total=round(end + CREDITS, 3), story_end=round(end, 3), beats=B, chapters=[dict(key=p, title=n, start=0.0 if p == "p1" else round(B[p]["start"] - 1.5, 3)) for p, n in CHAPTERS]); json.dump(T, open(f"{WORK}/timeline.json", "w")); open(f"{WORK}/subs.srt", "w").write(srt(T))
    if "--draft" not in sys.argv:
        y, sr = sf.read(f"{WORK}/narrator-a2/narration.wav", dtype="float32", always_2d=True); assert sr == SR; v = np.zeros((int(T["total"] * SR) + SR, 2), np.float32); i = int(LEAD * SR); v[i:i + len(y)] = y; sf.write(f"{WORK}/voice.wav", v, SR, subtype="PCM_24")
    sp = sum(b["end"] - b["start"] for b in B.values()); print(f"total {T['total'] / 60:.2f} min, speech {sp / 60:.2f} min, {sum(len(b['text'].split()) for b in B.values()) / sp * 60:.0f} words a minute")
