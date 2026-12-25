"""Timeline, scene scheduling and frame compositing."""
import json, os, re
from lib import *

TL_PATH = os.environ.get("TIMELINE", os.path.join(HERE, "build", "timeline.json"))
SCENES = []          # (name, anchor, offset, xfade, fn)

class Timeline:
    def __init__(s, path=TL_PATH):
        d = json.load(open(path)); s.b = d["beats"]; s.end = d["duration"]
    def start(s, i): return s.b[i]["start"]
    def stop(s, i): return s.b[i]["end"]
    def word(s, i, w, n=0):
        hits = [q for q in s.b[i]["words"] if re.sub(r"[^a-z0-9]", "", q[0].lower()) == re.sub(r"[^a-z0-9]", "", w.lower())]
        if len(hits) <= n: raise KeyError(f"{i}: {w!r}[{n}] not in {[q[0] for q in s.b[i]['words']]}")
        return hits[n][1]

TL = None
def tl():
    global TL
    if TL is None: TL = Timeline()
    return TL

class T:
    """Per-frame clock handed to a scene. All queries return seconds *since* the event."""
    def __init__(s, g, t0, t1): s.g, s.t, s.d, s.left = g, g - t0, t1 - t0, t1 - g
    def b(s, i): return s.g - tl().start(i)
    def e(s, i): return s.g - tl().stop(i)
    def w(s, i, word, n=0): return s.g - tl().word(i, word, n)
    def k(s, i, a=0.0, d=1.0): return ease(s.b(i), a, a + d)
    def wk(s, i, word, d=.6, a=0.0, n=0): return ease(s.w(i, word, n), a, a + d)

def scene(anchor, offset=0.0, xfade=.9, kind="fade"):
    """register a scene that begins `offset` seconds after beat `anchor` starts."""
    def deco(fn): SCENES.append([fn.__name__, anchor, offset, xfade, kind, fn]); return fn
    return deco

_sched = None
def schedule():
    global _sched
    if _sched is None:
        L = tl(); st = [max(0.0, L.start(s[1]) + s[2]) if i else 0.0 for i, s in enumerate(SCENES)]
        for a, b, s in zip(st, st[1:], SCENES[1:]): assert b > a, ("scene order", s[0], a, b)
        _sched = [(st[i], st[i + 1] if i + 1 < len(st) else L.end, *SCENES[i]) for i in range(len(st))]
    return _sched

def draw_at(c, g, depth=0):
    """draw the film at global time g"""
    S = schedule(); g = clamp(g, 0, tl().end - 1e-4)
    i = max(j for j, s in enumerate(S) if s[0] <= g)
    t0, t1, name, _, _, xf, kind, fn = S[i]; k = g - t0
    def run(j, cc): cc.save(); S[j][7](cc, _clock(g, S[j], depth)); cc.restore()
    if i and k < xf:
        if kind == "fade":
            run(i - 1, c)
            with layer(c, smooth(k / xf)): run(i, c)
        elif kind == "dip":
            h = xf / 2
            if k < h: run(i - 1, c); wash(c, BLACK, smooth(k / h))
            else: run(i, c); wash(c, BLACK, 1 - smooth((k - h) / h))
        elif kind == "iris":
            run(i - 1, c); x, y = getattr(S[i - 1][7], "iris", (W / 2, H / 2))    # opens from a point in the outgoing scene
            p = skia.Path(); p.addCircle(x, y, 1 + 2250 * ein(k / xf) ** .8)
            with clip(c, p): run(i, c)
        elif kind == "push":
            q = ease5(k / xf); c.save(); c.translate(-W * q, 0); run(i - 1, c); c.restore()
            c.save(); c.translate(W * (1 - q), 0)
            with clip(c, skia.Rect.MakeWH(W, H)): run(i, c)
            c.restore()
        elif kind == "rise":
            q = ease5(k / xf); c.save(); c.translate(0, -H * q); run(i - 1, c); c.restore()
            c.save(); c.translate(0, H * (1 - q))
            with clip(c, skia.Rect.MakeWH(W, H)): run(i, c)
            c.restore()
        else: run(i, c)
    else: run(i, c)

def _clock(g, s, depth):
    q = T(g, s[0], s[1]); q.depth = depth; return q

def frame(c, g, n):
    c.clear(skia.ColorBLACK); draw_at(c, g)
    vignette(c, .42); grain(c, n, .11)
