"""Works out which seconds of each diorama the finished edit actually shows, and renders only those.
python claysheet.py [--go] [--w 960 --spp 9 --step 2]"""
import sys, subprocess, math, os
import scenes as Z
class Stop(Exception): pass
use = {}
def rec(c, shot, t, a=1.0, tint=None, gain=1.0, speed=1.0): u = use.setdefault(shot, [1e9, 0]); u[0] = min(u[0], t * speed); u[1] = max(u[1], t * speed); raise Stop
def plan():
    Z.clay = rec
    for q in ('plate', 'fog', 'snow', 'dust', 'black', 'status', 'backdrop'): setattr(Z, q, lambda *a, **k: None)
    import skia; c = skia.Surface(Z.W, Z.H).getCanvas()
    for a, b, f, _, _ in Z.SC:
        if "clay" not in f.__code__.co_names: continue
        for k in range(13):
            t = (b - a - .02) * k / 12
            try: f(c, t, b - a, a + t)
            except Stop: pass
    return use
if __name__ == "__main__":
    A = sys.argv; opt = lambda k, d: type(d)(A[A.index(k) + 1]) if k in A else d; st = opt("--step", 2); n = 0
    DUR = Z.DUR
    P = plan(); only = opt("--only", "")
    for s, (lo, hi) in sorted(P.items(), key=lambda q: q[1][1]):
        if only and s not in only.split(","): continue
        st = opt("--step", 2) + (1 if s in ("back", "wings", "bottleneck", "cottage") else 0)          # nobody walks in these
        f0 = int(max(0, lo) * 12) // st * st; f1 = min(DUR[s] * 12, math.ceil(hi * 12 / st) * st + st); k = (f1 - f0) // st + 1; n += k; print("%-11s %5.1f to %5.1f s (has %d s) frames %d" % (s, lo, hi, DUR[s], k), "<<< too short" if hi > DUR[s] + .3 else "", flush=True)
        if "--go" in A: subprocess.run([sys.executable, "clay.py", s, f"{Z.WORK}/clay/{s}", "0", str(f1), str(st), "--w", str(opt("--w", 960)), "--spp", str(opt("--spp", 9))] + ([] if os.path.exists(f"{Z.WORK}/clay/{s}/track.json") else ["--track"]), stdout=open(f"{Z.WORK}/clay/{s}.log", "a"), stderr=subprocess.STDOUT)
    print("total frames", n)
