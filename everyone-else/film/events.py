"""Finds the moment every print and name tag is put down, for the paper sounds."""
import json, skia, scenes as Z, numpy as np
seen = {}; now = 0; out = []
nop = lambda *a, **k: None
for f in ("clay", "plate", "backdrop", "snow", "dust", "fog", "add_img", "lines", "put_gray", "black", "text", "field", "under", "quote", "status", "place", "glow_path"): 
    if hasattr(Z, f): setattr(Z, f, nop)
def log(kind, key, a):
    if a > .25:
        if now - seen.get(key, -99) > 1.0: out.append((round(now, 3), kind))
        seen[key] = now
def tag(c, g, s, x, y, size=30, a=1.0, *r, **k): log("tag", ("t", k.get("seed", s), int(x) // 400, s if len(s) > 2 else ""), a)
def pr(c, g, n, x, y, w, h, a=1.0, *r, **k): log("print", ("p", n, k.get("seed", 0)), a)
Z.tag, Z.draw_print = tag, pr; c = skia.Surface(64, 64).getCanvas(); bad = set()
for i in range(int(Z.TOTAL * 8)):
    now = i / 8
    for a, b, f, _, _ in Z.SC:
        if a <= now < b:
            try: f(c, now - a, b - a, now)
            except Exception as e: bad.add((f.__name__, repr(e)[:80]))
keep = []; 
for t, k in out:                       # when many land together, only the first few are heard
    if sum(1 for u, _ in keep if t - u < .35) < 2: keep.append((t, k))
json.dump(keep, open(f"{Z.WORK}/events.json", "w")); print(len(out), "landings,", len(keep), "heard;", bad or "no errors")
