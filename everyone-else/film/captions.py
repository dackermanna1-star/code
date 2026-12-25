"""Writes captions (.srt) and YouTube chapters from the finished timeline."""
import json, os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")); from script import SCRIPT
WORK = os.environ.get("FILM_WORK", "/home/user/work"); TL = json.load(open(f"{WORK}/timeline.json"))["seg"]; OUT = sys.argv[1]
n_ = lambda w: re.sub(r"[^a-z0-9]", "", w.lower()); ts = lambda t: "%02d:%02d:%02d,%03d" % (t // 3600, t % 3600 // 60, t % 60, int(t % 1 * 1000)); cues = []
for sid, txt, _ in SCRIPT:
    g = TL[sid]; W = g["words"]; toks = txt.split(); tm = []; j = 0
    for i, w in enumerate(toks):                                                   # time every written word from the nearest heard one
        k = next((k for k in range(j, min(j + 5, len(W))) if n_(W[k][0])[:4] == n_(w)[:4] and n_(w)), None)
        if k is not None: tm.append((W[k][1], W[k][2])); j = k + 1
        else: tm.append(None)
    for i in range(len(tm)):
        if tm[i] is None: p = tm[i - 1][1] if i and tm[i - 1] else g["start"]; nx = next((x[0] for x in tm[i + 1:] if x), g["end"]); tm[i] = (p, max(p + .05, min(nx, p + .4)))
    cur = []; 
    for i, w in enumerate(toks):
        cur.append(i); L = len(" ".join(toks[a] for a in cur))
        if i == len(toks) - 1 or (w[-1] in ".?!:" and L > 14) or (w[-1] == "," and L > 42) or L + len(toks[i + 1]) > 76: cues.append([tm[cur[0]][0], tm[cur[-1]][1], " ".join(toks[a] for a in cur)]); cur = []
for a, b in zip(cues, cues[1:]): a[1] = min(max(a[1] + .35, a[0] + 1.0), b[0] - .04)
def two(s):
    if len(s) <= 42: return s
    k = min((i for i, c in enumerate(s) if c == " "), key=lambda i: abs(i - len(s) / 2)); return s[:k] + "\n" + s[k + 1:]
open(OUT + ".srt", "w").write("".join(f"{i}\n{ts(a)} --> {ts(b)}\n{two(s)}\n\n" for i, (a, b, s) in enumerate(cues, 1)))
CH = [("a01", "The stile", None), ("b01", "Understudies", 4), ("c01", "The rummage sale", 4), ("d01", "The first Ludwig", 4), ("e01", "One second", 4), ("f01", "The others", 4), ("g01", "Everyone else", 4), ("h01", "The stile, again", 4)]
open(OUT + "_chapters.txt", "w").write("\n".join("%d:%02d %s" % (*divmod(int(0 if p is None else TL[i]["start"] - p), 60), nm) for i, nm, p in CH) + "\n"); print(len(cues), "captions"); print(open(OUT + "_chapters.txt").read())
