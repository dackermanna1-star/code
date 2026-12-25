"""Lay the recorded beats end to end -> build/timeline.json.

Beats without a recording get an estimated length so scenes can be built first.
Two hard constraints: the glass falls exactly 30 s after the first word, and the
film ends exactly 30 s after "There are thirty seconds left".
"""
import json, os, sys
from narration import BEATS
HERE = os.path.dirname(os.path.abspath(__file__)); V = os.path.join(HERE, "build", "voice")
LEAD_IN, GLASS_TO_C5 = 4.0, 4.6

def main(est=False):
    t, out = LEAD_IN, {}
    for i, text, pause in BEATS:
        meta = os.path.join(V, i + ".json")
        if os.path.exists(meta) and not est:
            m = json.load(open(meta)); dur, words = m["duration"], m["words"]
        else:
            ws = text.split(); per = .40; words = []; q = 0
            for w in ws:
                d = per * (.55 + .09 * len(w)); words.append([w, q, q + d]); q += d + (.42 if w[-1] in ".?" else .22 if w[-1] in "," else 0)
            dur = q
        if i == "c5": t = out["c1"]["start"] + 30 + GLASS_TO_C5
        out[i] = dict(start=round(t, 3), end=round(t + dur, 3), text=text, words=[[w, round(t + a, 3), round(t + b, 3)] for w, a, b in words])
        t += dur + pause
    end = out["z1"]["start"] + 30.0
    assert out["z4"]["end"] < end - 5, "last words run past the ending"
    os.makedirs(os.path.join(HERE, "build"), exist_ok=True)
    json.dump(dict(duration=end, beats=out), open(os.path.join(HERE, "build", "timeline.json"), "w"), indent=0)
    print(f"{int(end // 60)}:{end % 60:05.2f}  c4 ends {out['c4']['end'] - out['c1']['start']:.1f}s after c1 (must be < 29)  z4 ends {end - out['z4']['end']:.1f}s before the end")

if __name__ == "__main__": main("--est" in sys.argv)
