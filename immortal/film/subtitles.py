"""Subtitles with the script's own spelling, broken where he breathes."""
import cue, re, os
OUT = os.path.join(cue.HERE, "..", "immortal.srt"); B = []
def figures(ws):
    """Years are said in words and easier to read as figures."""
    ws = list(ws)
    for x, y in (("thirteen forty-nine,", "1349,"), ("ten ten, to ten oh nine, B C.", "1010 to 1009 BC.")):
        n = len(x.split())
        for i in range(len(ws) - n + 1):
            if " ".join(w[0] for w in ws[i:i + n]) == x: ws[i:i + n] = [(y, ws[i][1], ws[i + n - 1][2])]; break
    return ws
for p in range(1, cue.N_P + 1):
    line = []
    for w, a, b in figures(cue.TIMES[p - 1][2]):
        line.append((w, a, b)); s = " ".join(q[0] for q in line)
        if w[-1] in ".?!" and len(s) > 24 or w[-1] == "," and len(s) > 46 or len(s) > 70: B.append(line); line = []
    if line:
        if B and len(line) < 3 and line[0][1] - B[-1][-1][2] < .8 and len(" ".join(q[0] for q in B[-1] + line)) < 84: B[-1] = B[-1] + line
        else: B.append(line)
f = lambda t: f"{int(t // 3600):02d}:{int(t // 60 % 60):02d}:{int(t % 60):02d},{int(t * 1000 % 1000):03d}"; o = []
for i, l in enumerate(B):
    a, b = l[0][1], l[-1][2] + .35; nx = B[i + 1][0][1] if i + 1 < len(B) else 1e9; b = min(max(b, a + 1.0), nx - .04); s = " ".join(q[0] for q in l)
    if len(s) > 42: c = min((m.start() for m in re.finditer(" ", s)), key=lambda k: abs(k - len(s) / 2) - (6 if s[k - 1] in ",." else 0)); s = s[:c] + "\n" + s[c + 1:]
    o.append(f"{i + 1}\n{f(a)} --> {f(b)}\n{s}\n")
open(OUT, "w").write("\n".join(o)); print(len(o), "subtitles")
