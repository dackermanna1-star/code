"""Maps narration to time. Uses the aligned timeline if it exists, otherwise estimates it from the text."""
import json, os, re
from film import HOME
from narration import LINES
LEAD = getattr(__import__("narration"), "LEAD", 4.0)      # seconds before the first word
FILE = os.path.join(HOME, "audio", "timeline.json")

def norm(w): return re.sub(r"[^a-z0-9]", "", w.lower().replace("ö", "o").replace("ó", "o"))

def estimate():
    t = LEAD; out = {}
    for i, txt, gap in LINES:
        ws = txt.split(); x = t; words = []
        for w in ws:
            d = .17 + .045 * len(w); words.append([w, round(x, 3), round(x + d, 3)])
            x += d + (.55 if w[-1] in "." else .28 if w[-1] in "," else 0)
            if w.endswith("..."): x += .4
        e = words[-1][2]; out[i] = dict(start=t, end=e, words=words); t = e + gap
    out["_dur"] = t
    return out

class Timeline:
    def __init__(s):
        s.d = json.load(open(FILE)) if os.path.exists(FILE) else estimate()
        s.dur = s.d["_dur"]
    def s(s, i): return s.d[i]["start"]
    def e(s, i): return s.d[i]["end"]
    def w(s, i, word, n=0):
        """Start time of the n-th occurrence of a word in a line."""
        k = 0
        for w, a, b in s.d[i]["words"]:
            if norm(w) == norm(word):
                if k == n: return a
                k += 1
        raise KeyError(f"{word!r} #{n} not in {i}")
T = Timeline()
if __name__ == "__main__": print(round(T.dur / 60, 2), "min")
