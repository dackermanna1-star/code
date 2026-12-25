"""Scene registry. Each scene draws itself for an absolute time t."""
from timeline import T
SCENES = []
def scene(a, b, fi=.7, fo=.7):
    def deco(fn): SCENES.append(dict(name=fn.__name__, a=a, b=b, fi=fi, fo=fo, fn=fn)); return fn
    return deco
def load():
    import importlib
    for m in ("sc1_open", "sc2_world", "sc3_hour", "sc4_day", "sc5_week", "sc6_people", "sc7_end"):
        try: importlib.import_module(m)
        except ModuleNotFoundError as e:
            if e.name != m: raise
    SCENES.sort(key=lambda s: s["a"]); return SCENES
def draw(c, t):
    from engine import layer, S, seg, CLOCK
    CLOCK[0] = t
    for s in SCENES:
        if s["a"] <= t < s["b"]:
            a = min(seg(t, s["a"], s["a"] + s["fi"]) if s["fi"] else 1, 1 - seg(t, s["b"] - s["fo"], s["b"]) if s["fo"] else 1)
            a = a * a * (3 - 2 * a)
            if a <= 0: continue
            if a >= .999:
                c.save(); s["fn"](c, t); c.restore()
            else:
                with layer(c, a): s["fn"](c, t)
