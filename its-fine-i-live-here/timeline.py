"""Turn the screenplay + recorded takes into one narration track and a frame-accurate picture timeline."""
import json, os, re, sys
import numpy as np, soundfile as sf
from screenplay import LINES

FPS = 24
CUE = re.compile(r"\{(\w+):(\w+)\}")

def split_cues(text):
    """-> spoken text, [(word index, kind, name)]"""
    words, cues = [], []
    for part in re.split(r"(\{\w+:\w+\})", text):
        m = CUE.fullmatch(part)
        if m: cues.append((len(words), m[1], m[2]))
        else: words += part.split()
    return " ".join(words), cues

def build(take_dir, align_path, out_wav, out_json, lead=0.6):
    """align.json: {line id: [[start, end] per spoken word]}"""
    align = json.load(open(align_path)); sr = 48000
    audio, t = [np.zeros(int(lead*sr), np.float32)], lead
    visual, bg, host = [], "corner", "neutral"
    for lid, style, text, gap in LINES:
        spoken, cues = split_cues(text)
        if spoken:
            w, r = sf.read(f"{take_dir}/{lid}.wav", dtype="float32"); assert r == sr
            times = align[lid]; assert len(times) == len(spoken.split()), lid
        else:
            w, times = np.zeros(0, np.float32), []
        for i, kind, name in cues:
            at = t + (max(0, times[i][0]-.06) if times and i < len(times) and i > 0 else 0)
            if i == 0: at = max(0, t - .12) if t > lead else 0
            if kind == "bg": bg = name; continue
            visual.append(dict(t=round(at, 3), kind=kind, name=name, bg=bg, line=lid))
        audio += [w, np.zeros(int(gap*sr), np.float32)]
        t += len(w)/sr + int(gap*sr)/sr
    a = np.concatenate(audio); sf.write(out_wav, a, sr)
    words = []
    json.dump(dict(fps=FPS, duration=len(a)/sr, visual=visual), open(out_json, "w"), indent=1)
    return len(a)/sr, visual

if __name__ == "__main__":
    d, v = build(*sys.argv[1:5])
    L = np.diff([x["t"] for x in v] + [d])
    print("duration %.1fs = %d:%02d, %d cuts, median hold %.1fs, longest %.1fs (%s), shortest %.1fs (%s)" % (
        d, d//60, d % 60, len(v), np.median(L), L.max(), v[int(L.argmax())]["name"], L.min(), v[int(L.argmin())]["name"]))
