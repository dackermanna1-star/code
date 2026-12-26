"""Snap a rough transcript to the recording, word by word, and bundle it with the music analysis.

usage: align.py transcript.json vocals.wav beats.json cues.json out.js [fixes.json]
transcript.json: [{t0,t1,words:[[text,...],...]}]   fixes.json: [[regex, replacement], ...] applied per line
"""
import sys, json, re, torch, torchaudio, numpy as np, soundfile as sf
from scipy.signal import resample_poly
tr, voc, beats, cues, out = sys.argv[1:6]; fixes = json.load(open(sys.argv[6])) if len(sys.argv) > 6 else []
torch.set_num_threads(4); a, sr = sf.read(voc); a = resample_poly(a.mean(1), 160, 441).astype(np.float32)
B = torchaudio.pipelines.WAV2VEC2_ASR_BASE_960H; model = B.get_model(); lab = {c: i for i, c in enumerate(B.get_labels())}
NUM = {"1": "ONE", "2": "TWO", "3": "THREE", "6": "SIX"}
segs = json.load(open(tr)); beats = json.load(open(beats)); beats["bpm"], beats["down"] = 171.0, 12.36
last = beats.pop("last_line", 135.7); segs = [s for s in segs if s["t0"] < last]
# acoustic scores for the whole song, from overlapping windows so attention stays cheap
HOP, WIN, PAD = 320, 16, 2; F = int(last * 16000 / HOP) + 50; em = torch.full((F, len(lab)), -20.0); em[:, 0] = 0
def score(s):
    lo = max(0, s - PAD); x = torch.tensor(a[int(lo * 16000):int((s + WIN + PAD) * 16000)])[None]; x = (x - x.mean()) / (x.std() + 1e-5)
    with torch.inference_mode(): return s, lo, torch.log_softmax(model(x)[0], -1)[0]
for s in range(0, int(last) + 1, WIN):
    s, lo, e = score(s); o = (s - lo) * 16000 // HOP; n = min(WIN * 16000 // HOP, F - s * 50, len(e) - o)
    if n > 0: em[s * 50:s * 50 + n] = e[o:o + n]
tok, own, lines, rough = [], [], [], []
for i, s in enumerate(segs):
    txt = re.sub(r" -(?=\w)", "-", " ".join(w[0] for w in s["words"]))
    for p, r in fixes: txt = re.sub(p, r, txt)
    words = [w for w in (re.sub(r"[^\w'’\-]", "", x) for x in txt.split()) if w]; lines.append(words)
    lo, hi = max(0, int((s["t0"] - .6) * 50)), int(((segs[i + 1]["t0"] if i + 1 < len(segs) else last) + .6) * 50)
    for k, w in enumerate(words):
        for c in "".join(NUM.get(c, c) for c in w.upper()):
            if c in lab and c not in "-|": tok.append(lab[c]); own.append((i, k)); rough.append((lo, hi))
        tok.append(lab["|"]); own.append(None); rough.append((lo, hi))
tok, own, rough = tok[:-1], own[:-1], rough[:-1]
# one Viterbi pass over the whole song, each token fenced to its line's neighbourhood: words can never overlap or swap
T_, N_ = em.shape[0], len(tok); S_ = 2 * N_ + 1; E = em.numpy(); st = np.array([0 if j % 2 == 0 else tok[j // 2] for j in range(S_)]); same = np.array([j % 2 == 1 and j >= 2 and tok[j // 2] == tok[j // 2 - 1] for j in range(S_)])
lo = np.array([rough[min(j // 2, N_ - 1)][0] for j in range(S_)]); hi = np.array([rough[min(j // 2, N_ - 1)][1] for j in range(S_)]); hi[-1] = T_
D = np.full(S_, -1e9); D[0] = E[0, 0]; D[1] = E[0, st[1]]; bp = np.zeros((T_, S_), np.int8); odd = np.arange(S_) % 2 == 1
for t in range(1, T_):
    p1 = np.r_[-1e9, D[:-1]]; p2 = np.where(odd & ~same, np.r_[-1e9, -1e9, D[:-2]], -1e9); q = np.stack([D, p1, p2]); k = q.argmax(0); bp[t] = k
    D = q[k, np.arange(S_)] + E[t, st]; D[odd & ((t < lo) | (t > hi))] = -1e9
j = S_ - 1 if D[-1] > D[-2] else S_ - 2; path = np.zeros(T_, int)
for t in range(T_ - 1, -1, -1): path[t] = j; j -= int(bp[t, j])
out_lines = []
for i, words in enumerate(lines): out_lines.append(dict(words=[dict(w=w, t0=None) for w in words]))
hit = {}
for t, j in enumerate(path):
    if j % 2: hit.setdefault(j // 2, []).append(t)
for n, ts in hit.items():
    if own[n]:
        i, k = own[n]; w = out_lines[i]["words"][k]; w["t0"] = round(ts[0] / 50 - .02, 3) if w["t0"] is None else w["t0"]; w["t1"] = round(ts[-1] / 50 + .02, 3); w.setdefault("s", []).append(float(np.exp(E[ts, tok[n]].max())))
lines = out_lines
for l in lines:
    for w in l["words"]: w["p"] = round(float(np.mean(w.pop("s"))), 2)
bar = 8 * 60 / beats["bpm"]; C = []
for sc_, ln, o in json.load(open(cues)):
    a0 = lines[ln[0]]["words"][0]["t0"] - .05 if ln else last + .25
    near = beats["down"] + round((a0 - beats["down"]) / bar) * bar          # prefer the bar line when the first word is close to it
    if ln and 0 <= a0 - near < .5: a0 = near
    if ln and ln[0]:                                                        # but let the previous line's last word land first
        a0 = max(a0, min(lines[ln[0] - 1]["words"][-1]["t0"] + .16, lines[ln[0]]["words"][0]["t0"] - .01))
    o = dict(o); a0 = o.pop("a", a0)
    C.append(dict(scene=sc_, lines=ln, a=round(max(0, a0), 3), **o))
C[0]["a"] = 0
json.dump(dict(**beats, lines=lines, cues=C), open(out[:-3] + ".json", "w")); open(out, "w").write("window.SONG=" + open(out[:-3] + ".json").read())
g = [abs(w["p"]) for l in lines for w in l["words"]]; print("words", len(g), "mean conf", round(np.mean(g), 2)); print("weak lines", [(i, round(np.mean([w["p"] for w in l["words"]]), 2)) for i, l in enumerate(lines) if np.mean([w["p"] for w in l["words"]]) < .45])
print("cue lengths", [round(b["a"] - a["a"], 2) for a, b in zip(C, C[1:])])
