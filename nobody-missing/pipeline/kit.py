"""Directing shorthand: shot sizes, conversations with automatic eyelines, extras, inserts."""
from stage import *
from props import *
SZ = dict(wide=(960, 560), full=(1030, 850), mws=(1430, 1230), med=(2060, 1740), mcu=(2520, 2280), cu=(3300, 3180), ecu=(4600, 4600))
CH = dict(bobbie=1., gus=1.09, connie=.86, mom=1.03, thib=1.08, coach=1.1, kyle=1.07, ames=1.02)          # real height differences
SHOTS = []
def shot(id, bg=None, dur=None, **k):
    room = k.pop('room', 'room'); s = Shot(id, bg, dur, **k); s.room = room; SHOTS.append(s); return s
def put(s, char, x, size='med', view='34', right=False, dy=0, scale=1., **k):
    """right=True: the character faces screen right (34 art faces left, side art faces right)"""
    y, h = SZ[size]; y -= .84 * h * (1 - CH[char] * scale) if size in ('mcu', 'cu', 'ecu') else 0; f = right if view in ('34', 'back') else not right; a = s.actor(char, x=x, y=y + dy, h=h * CH[char] * scale, view=view, flip=f, **k); a.name = char; return a
def toward(a, b, amt=.55):
    d = 1 if b.x(0) > a.x(0) else -1; return d * amt * (-1 if a.flip else 1)
def conv(s, t, seq, cast=None, gap=.22):
    """seq: (actor, line, mood|None, addressee|None, gap before|None). Everyone looks at whoever speaks, eyes first, slightly late, like people do."""
    cast = cast or []
    for q in seq:
        a, id = q[0], q[1]; md = q[2] if len(q) > 2 else None; to = q[3] if len(q) > 3 else None; g = q[4] if len(q) > 4 and q[4] is not None else gap; t += g
        if md and a: a.mood(max(0, t - .12), md)
        if a and to is not None: a.look(max(0, t - .1), *(to if isinstance(to, tuple) else (toward(a, to), 0)))
        for i, o in enumerate(cast):
            if a and o is not a and not getattr(o, 'stare', False): o.look(t + .16 + .09 * i, toward(o, a), 0)
        t = s.say(a, t, id)
    return t
def pen(c, st):                                                             # pencil gripped by a hand, tip at origin+down
    p = skia.Path(); p.addPoly(pts([(-5, -58), (5, -58), (5, 34), (0, 48), (-5, 34)]), True); c.drawPath(p, fill((226, 172, 52))); c.drawPath(p, line(3.6)); c.drawRect(skia.Rect.MakeLTRB(-5, -66, 5, -54), fill((214, 130, 130))); c.drawRect(skia.Rect.MakeLTRB(-5, -66, 5, -54), line(3))
def shadow(c, x, y, rx, ry=None, a=.3): ry = ry or rx * .2; c.save(); c.translate(x, y); c.scale(rx, ry); c.drawCircle(0, 0, 1, skia.Paint(AntiAlias=True, Shader=skia.GradientShader.MakeRadial(skia.Point(0, 0), 1, [col((14, 12, 24), 255 * a), col((14, 12, 24), 200 * a), col((14, 12, 24), 0)], [0, .5, 1]))); c.restore()
def ground(a, k=.17, al=.3): return lambda c, t: shadow(c, a.x(t), a.y(t) + 4, a.h(t) * k, a.h(t) * k * .2, al * a.a(t))
def letterbox(h=0): return lambda c, t: (c.drawRect(skia.Rect.MakeLTRB(0, 0, W, h), fill((0, 0, 0))), c.drawRect(skia.Rect.MakeLTRB(0, H - h, W, H), fill((0, 0, 0))))
def grade_day(c, t): wash(c, (236, 240, 246), 1.); vignette(c, .22)
def grade_cold(c, t): wash(c, (206, 220, 238), 1.); vignette(c, .4)
def grade_warm(c, t): wash(c, (255, 238, 214), 1.); vignette(c, .36)
def grade_dark(c, t): vignette(c, .62)
