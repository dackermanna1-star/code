"""When things are said. Reads the finished narration's timing, or guesses it from the script until there is one."""
import json, os, re, functools
WORK = os.environ.get("FILM_WORK", "/tmp/claude-0/s/257400448162/scratchpad"); HERE = os.path.dirname(os.path.abspath(__file__))
LEAD = 5.0                                                   # seconds of picture before the first word
norm = lambda w: re.sub(r"[^a-z0-9]", "", w.lower())
def _script():
    out = []; p = 0.0
    for b in re.split(r"\n\s*\n", open(f"{HERE}/../script.txt").read().strip()):
        m = re.match(r"\[pause ([\d.]+)\]", b.strip())
        if m: out[-1][1] = float(m[1])
        else: out.append([" ".join(b.split()), 0.0])
    return out
SCRIPT = _script()
def _times():
    p = f"{WORK}/narrator-a2/words.json"
    if os.path.exists(p): return [(q["start"] + LEAD, q["end"] + LEAD, [(w, a + LEAD, b + LEAD) for w, a, b in q["words"]]) for q in json.load(open(p))]
    t = LEAD; out = []
    for s, pause in SCRIPT:
        a = t; ws = []
        for w in s.split(): d = .10 + .052 * len(w); ws.append((w, t, t + d)); t += d + (.75 if w[-1] in ".?!" else .3 if w[-1] == "," else 0)
        t = ws[-1][2]; out.append((a, t, ws)); t += pause
    return out
TIMES = _times(); N_P = len(TIMES)
def start(p): return TIMES[p - 1][0]                         # passages are numbered from 1
def end(p): return TIMES[p - 1][1]
def word(p, w, k=0, off=False):
    """When he says word w (the k-th time) in passage p."""
    hits = [q for q in TIMES[p - 1][2] if norm(q[0]) == norm(w)]
    if not hits: hits = [q for q in TIMES[p - 1][2] if norm(q[0])[:4] == norm(w)[:4]]
    if not hits:                                             # misheard by the listener: place it by its position in the script
        sw = [norm(q) for q in SCRIPT[p - 1][0].split()]; i = [j for j, q in enumerate(sw) if q == norm(w)][k]; a, b, _ = TIMES[p - 1]; return a + (b - a) * i / len(sw)
    q = hits[min(k, len(hits) - 1)]; return q[2] if off else q[1]
if __name__ == "__main__":
    for i, (a, b, _) in enumerate(TIMES): print(f"{i + 1:3d} {a:7.1f} {b:7.1f}  {SCRIPT[i][0][:90]}")
