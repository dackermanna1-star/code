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
# ---- coverage: long conversations are cut like live action, wide first, then whoever is talking, then whoever has to listen to it
CAR = ('s602', 's607', 's1201', 's1204')
def heads(s): return [f for z, p, f, _ in s.items if isinstance(f, Actor) and f.view == '34' and not f.walks and f.char[:3] != 'stu'] + getattr(s, 'extra', [])
class Cheat:
    """position track plus per-angle offsets: actors slide out of each other's close-ups, the way they are 'cheated' on a real set"""
    def __init__(s, base): s.base = base; s.off = []
    def __call__(s, t): return s.base(t) + sum(d for a, b, d in s.off if a <= t < b)
    def __getattr__(s, n): return getattr(s.__dict__['base'], n)
def cover(s, k=1.72, first=1.7, react=True):
    A = heads(s); V = [(st, i, a, LIP[i]['dur']) for a in A for st, i in a.says if i in LIP]; V.sort(key=lambda q: q[0]); r = random.Random(zlib.crc32(s.id.encode())); base = s.cam.v0; L = s.length()
    if len(A) < 2 or not V: return
    def single(a, t, kk): h = a.h(t); face = 1 if a.flip else -1; return (a.x(t) + face * 46, a.y(t) - h * .855 + 62 / kk, kk)
    C = [(0., None)]                                                         # (time, actor or None for the wide)
    def cut(t, a, gap=1.25):
        if t - C[-1][0] < (first if len(C) == 1 else gap) or C[-1][1] is a or L - t < .7: return False
        C.append((t, a)); return True
    for j, (st, i, a, d) in enumerate(V):
        uni = any(q is not a and abs(o - st) < .3 for o, _, q, _ in V)
        if uni: cut(st - .1, None); continue
        if d > 1.05 or (j and C[-1][1] is not None): cut(max(st - .1, 0), a) or (st - .1 < first and d > first + 1.6 and cut(first + r.random() * .3, a))
        if react and d > 4.3:                                                # someone has to sit through it
            B = [b for b in LIP[i]['beats'] if d * .42 < b < d * .72] or [d * .55]; o = [q for q in A if q is not a and 0 < q.x(st) < W]; bo = sorted(o, key=lambda q: (q.name != 'bobbie', q.name != 'gus'))
            if bo:
                tr = st + B[0] - .1; e = min(tr + 1.75, st + d - .5)
                if cut(tr, bo[0] if r.random() < .75 else bo[-1]) and e - tr > 1.2: cut(e, a, 1.2) if d > 6.2 else cut(st + d + .05, None)
    e = V[-1][0] + V[-1][3]; L - e > 1.1 and cut(e + .12, None)
    if len(C) > 1:
        s.cam.k = [q for q in s.cam.k if q[0] < C[1][0]]
        for n, (t, a) in enumerate(C[1:], 1):
            t1 = C[n + 1][0] if n + 1 < len(C) else L; kk = (1.27 if s.id == 's703' else k) * ((.9 if s.id in CAR else 1.12) if a is not None and a.name == 'connie' else 1.) * r.uniform(.96, 1.06) if a is not None else base[2]; p = single(a, t, kk) if a is not None else base
            if a is not None and s.id in CAR: p = (p[0], min(p[1], 868 - 540 / kk), kk)
            if a is not None and s.id not in CAR and s.id != 's703':
                hw = 960 / kk; top, bot = p[1] - 540 / kk, p[1] + 540 / kk
                for o in A:
                    if o is a: continue
                    h = o.h(t); y = o.y(t); hi, lo = y - h * 1.0, y - h * .74; dx = o.x(t) - p[0]
                    if ((lo > bot > hi or lo > top > hi - 6) and abs(dx) < hw + 150) or (hw - 125 < abs(dx) < hw + 150 and o.name != 'double'):   # head cut by the frame
                        if not isinstance(o.x, Cheat): o.x = Cheat(o.x)
                        o.x.off.append((t, t1, (1 if dx > 0 else -1) * (hw + 205 - abs(dx))))
            s.cam.to(t, p, 0); a is not None and s.cam.to(t + .02, (p[0], p[1] - 4, p[2] * 1.035), max(t1 - t, .5), 'lin')
    s.cuts = C
