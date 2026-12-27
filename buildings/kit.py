"""Small vocabulary for describing a real building: walls, openings and ornaments in metres.

Nothing in here knows about the game. A spec (pilot_5423.py) calls these helpers with measured numbers, compile.py writes the
result as plain JSON records, and any engine can turn the records into geometry (the game does it in web/js/geom/match.js).

Block frame: X runs along Parkville / Lawrence Avenue toward Ocean Parkway, Y toward Lawrence Avenue, z is height above sea level (NAVD88).
Every face is described the way you see it from outside: u runs left to right along the wall, z up, d out of the wall.
"""
import math, json, pathlib
HERE = pathlib.Path(__file__).parent

class Frame:                       # turned, local coordinates of one tax block; world = game metres
    def __init__(s, deg, cx, cy): s.a, s.c, s.s, s.cx, s.cy = math.radians(deg), math.cos(math.radians(deg)), math.sin(math.radians(deg)), cx, cy
    def world(s, X, Y): return (X*s.c + Y*s.s + s.cx, -X*s.s + Y*s.c + s.cy)
    def block(s, x, y): x -= s.cx; y -= s.cy; return (x*s.c - y*s.s, x*s.s + y*s.c)

ZKEYS = ('z', 'z0', 'z1')
class Face:
    """One wall from p to q (block X, Y), left to right as seen from outside. Heights are given relative to z0."""
    def __init__(s, p, q, z0, top, mats, outline=None):
        s.p, s.q, s.z0, s.l = p, q, z0, math.dist(p, q); s.o, s.x, s.tags = [], [], []
        s.s = [[z + z0, a, b] for z, a, b in outline] if outline else [[-9, 0, s.l], [top + z0, 0, s.l]]
        if isinstance(mats, str): mats = [[-99, mats]]
        s.m = [[z + z0, k] for z, k in mats]
    def win(s, u, z, w, h, **k): s.o.append(dict(u=u, z=z + s.z0, w=w, h=h, **k)); return s
    def wins(s, us, z, w, h, **k):
        for u in us: s.win(u, z, w, h, **k)
        return s
    def door(s, u, z, w, h, t='panel', **k): s.o.append(dict(k='d', u=u, z=z + s.z0, w=w, h=h, t=t, **k)); return s
    def add(s, k, /, **o):
        for q in ZKEYS:
            if o.get(q) is not None: o[q] += s.z0
        if k in ('b', 'r', 'sign'): o['p'] = [*o['p'][:4], o['p'][4] + s.z0, o['p'][5] + s.z0]
        if k in ('q', 'rail'): o['p'] = [[a, b, c + s.z0] for a, b, c in o['p']]
        if k == 'rust': o['holes'] = [[a, b, c + s.z0, d + s.z0] for a, b, c, d in o.get('holes', [])]
        s.x.append(dict(k=k, **{{'k': 'kk', 'or_': 'or'}.get(q, q): v for q, v in o.items()})); return s
    def box(s, u0, u1, d0, d1, z0, z1, c, **k): return s.add('b', p=[u0, u1, d0, d1, z0, z1], c=c, **k)

class Building:
    def __init__(s, blk, bin, lot): s.blk, s.bin, s.lot = blk, bin, lot; s.f, s.r, s.facts, s.c, s.skip = [], None, [], None, None
    def face(s, p, q, z0, top, mats, outline=None): f = Face(p, q, z0, top, mats, outline); s.f.append(f); return f
    # the four usual directions: along Parkville (front to -Y), along Lawrence (front to +Y), facing west and facing east
    def park(s, x0, x1, y, *a, **k): return s.face((x0, y), (x1, y), *a, **k)
    def lawr(s, x0, x1, y, *a, **k): return s.face((max(x0, x1), y), (min(x0, x1), y), *a, **k)
    def west(s, x, y0, y1, *a, **k): return s.face((x, max(y0, y1)), (x, min(y0, y1)), *a, **k)
    def east(s, x, y0, y1, *a, **k): return s.face((x, min(y0, y1)), (x, max(y0, y1)), *a, **k)
    def fact(s, what, value, source, conf, guess=False): s.facts.append(dict(what=what, value=value, source=source, confidence=conf, guessed=bool(guess))); return s
