"""Someone Stayed Awake: the edit. Every shot starts on a spoken word."""
import bisect, json, re
from real import *
import drawn as D
TL = json.load(open(f"{WORK}/timeline.json")); B = TL["beats"]; TOTAL, STORY_END = TL["total"], TL["story_end"]; SHOTS = []

def key(s): return re.sub(r"[^a-z0-9]", "", s.lower())
def said(p, word, n=0):
    h = [s for x, s, e in B[p]["words"] if key(x).startswith(key(word))]; assert h, (p, word); return h[min(n, len(h) - 1)]
def when(p, at):
    if at is None: return B[p]["start"]
    if isinstance(at, (int, float)): return B[p]["start"] + at
    if at[0] == "end": return B[p]["end"] + at[1]
    return said(p, at[0], at[2] if len(at) > 2 else 0) + at[1]
def shot(p, at=None, x=1.0):
    """Begin a shot at a passage, some seconds into it, at a word ("word", offset), or after it ("end", offset). x: how long it takes to replace the last one (0: a cut)."""
    def deco(fn): SHOTS.append(dict(name=fn.__name__, start=when(p, at) if p else 0.0, x=x, fn=fn)); return fn
    return deco
def Q(t0): return lambda p, w, n=0: (B[p]["end"] if w == "end." else said(p, w, n)) - t0
def miss(name): f = black() + .05; text(f, "missing: " + name, W / 2, H / 2, 40, "sans", BONE, 1, anchor="c"); return f
def clip_(name, p, at=None, x=1.0, cap=None, found=True, sub=None, do=None, ca=1.0, **k):
    """Real footage, graded."""
    def scene(t, d, q):
        f = live(name, t, d=d, **k) if glob.glob(f"{WORK}/clips/{name}/*.jpg") else miss(name); f = do(f, t, d, q) if do else f; return mark(f, cap, window(t, ca, d - .5, .7, .6), found, sub=sub) if cap else f
    scene.__name__ = name; SHOTS.append(dict(name=name, start=when(p, at), x=x, fn=scene))
def still_(name, path, p, at=None, x=1.0, cap=None, found=True, sub=None, do=None, zoom=(1.02, 1.08), c=(.5, .5), c2=None, ca=.8, tn=None, **k):
    """A real photograph."""
    def scene(t, d, q):
        f = photo(pic(path), t, d, zoom, c, c2) if os.path.exists(f"{ROOT}/{path}") else miss(name); f = tone(f, **tn) if tn else f; f = do(f, t, d, q) if do else f; return mark(f, cap, window(t, ca, d - .5, .7, .6), found, sub=sub) if cap else f
    scene.__name__ = name; SHOTS.append(dict(name=name, start=when(p, at), x=x, fn=scene))
def has(cam, who, *l): return all(os.path.exists(f"{WORK}/camp/{cam}{'_' + who if who else ''}_{n}.npy") for n in l)
def campf(cam, who, w, t, fire=0.0, size=1.0, stars=0.0, lst=16.5, ev=1.0, amp=1.0, seed=0, ember=0.0, hz=0.0, **v):
    """One frame of the camp: lights w, a fire of some strength with real flames in it, the sky behind."""
    if not has(cam, who, *[k for k in w if w[k] > 0], *(["fire"] if fire or ember else [])): return miss(f"camp {cam} {who} {list(w)}")
    s = camp(cam, who); k = flick(t, seed); w = dict(w); w["fire"] = (fire * k + ember * .06) * (9.0 if cam == "top" else 3.2); L = s.light(w, t, stars, lst, ev=ev, haze=hz)
    if fire: s.flames(L, t, size * (.93 + .07 * k), ev * min(1.0, fire * 1.6), seed=seed * 1.7)
    return s.view(L, **v)
exec(open(os.path.join(HERE, "shots.py")).read())

SHOTS.sort(key=lambda s: s["start"])
for i, s in enumerate(SHOTS): s["end"] = SHOTS[i + 1]["start"] + SHOTS[i + 1]["x"] if i + 1 < len(SHOTS) else TOTAL
_st = [s["start"] for s in SHOTS]
CREDITS_ = json.load(open(os.path.join(HERE, "credits.json"))) if os.path.exists(os.path.join(HERE, "credits.json")) else []
def small(f, s, x, y, c, a):
    """one line of small type; the typeface has no c with a caron, so that gets its hook by hand"""
    text(f, s.replace("\u010d", "c"), x, y, 21, "sans", c, a)
    for i, ch in enumerate(s):
        if ch == "\u010d": F_ = font("sans", 50); q = s.replace("\u010d", "c"); m = x + (F_.getlength(q[:i]) + F_.getlength(q[:i + 1])) / 4 + .3; polyline(f, np.array([(m - 3.4, y - 18.0), (m, y - 14.9), (m + 3.4, y - 18.0)]), c, a * .9, 1.5, 0)
def credits(f, t):
    """two pages: who found it, and who filmed and recorded it"""
    n = (TOTAL - STORY_END) / max(1, len(CREDITS_)); k = min(int(t / n), len(CREDITS_) - 1); a = window(t - k * n, .7, n - .3, 1.1, 1.0)
    if a <= 0: return
    y = 170 if k == 0 else 215
    for h, b in CREDITS_[k]:
        if not b: text(f, h, 300, y, 50, "serif", BONE, a); y += 84; continue
        text(f, h, 300, y, 21, "sans", (.80, .795, .77), a); cur = ""
        for w_ in b.split():
            if len(cur) + len(w_) > 104: small(f, cur, 520, y, (.60, .595, .58), a); y += 31; cur = ""
            cur = (cur + " " + w_).strip()
        small(f, cur, 520, y, (.60, .595, .58), a); y += 52
def run(s, t): return s["fn"](t - s["start"], s["end"] - s["start"], Q(s["start"]))
def frame(i):
    t = i / FPS
    if t > STORY_END: f = black(); credits(f, t - STORY_END); return finish(f, i, bloom=.12, grain=.013)
    k = max(0, bisect.bisect_right(_st, t) - 1); s = SHOTS[k]; f = run(s, t)
    if k and s["x"] and t < s["start"] + s["x"]: u = smooth((t - s["start"]) / s["x"]); f = run(SHOTS[k - 1], t) * (1 - u) + f * u
    f = np.ascontiguousarray(f, np.float32)
    if t > STORY_END - 3.5: f *= 1 - ramp(t, STORY_END - 3.5, STORY_END)
    return finish(f, i, bloom=.12, grain=.013)

if __name__ == "__main__":                                                  # film.py: the cut as a table, for the sound
    json.dump([dict(name=s["name"], start=round(s["start"], 3), end=round(s["end"], 3)) for s in SHOTS], open(f"{WORK}/shots.json", "w")); [print(f"{s['start']:7.1f} {s['end'] - s['start']:5.1f}  {s['name']}") for s in SHOTS]
