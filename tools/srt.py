"""Subtitles from the word timings."""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + "/src"); from film import HOME, BUILD; import narration; T = json.load(open(HOME + "/audio/timeline.json")); f = lambda t: "%02d:%02d:%02d,%03d" % (t // 3600, t // 60 % 60, t % 60, round(t % 1 * 1000) % 1000); cues = []
for i, l in T.items():
    if i == "_dur": continue
    cur = []
    for w in l["words"]:
        cur.append(w); s = " ".join(q[0] for q in cur)
        if (w[0][-1] in ".?!" and len(s) > 12) or len(s) > 74 or (w[0][-1] in ",:;" and len(s) > 44): cues.append(cur); cur = []
    if cur: cues.append(cur)
# no orphans: a very short tail joins the cue before it if they belong to the same sentence, or borrows words from it
k = 1
while k < len(cues):
    A, B_ = cues[k - 1], cues[k]; la, lb = (len(" ".join(q[0] for q in z)) for z in (A, B_))
    if lb < 16 and A[-1][0][-1] not in ".?!" and B_[0][1] - A[-1][2] < .4:
        if la + lb < 84: A += B_; cues.pop(k); continue
        while len(" ".join(q[0] for q in B_)) < la / 2 and len(A) > 3: B_.insert(0, A.pop())
    k += 1
out = []
for k, c in enumerate(cues):
    s = " ".join(q[0] for q in c); a, b = c[0][1], max(c[-1][2] + .35, c[0][1] + 1.0)
    if k + 1 < len(cues): b = min(b, cues[k + 1][0][1] - .04)
    if len(s) > 42: m = min((j for j, ch in enumerate(s) if ch == " "), key=lambda j: abs(j - len(s) / 2)); s = s[:m] + "\n" + s[m + 1:]
    out.append(f"{k+1}\n{f(a)} --> {f(b)}\n{s}\n")
p = f"{BUILD}/{narration.FILE}.srt"; open(p, "w").write("\n".join(out)); print(len(out), "cues")
