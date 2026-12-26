"""The edit: every shot knows its place in the narration, and hands over to the next one by a cut or a dissolve."""
from core import *; import cue
from cue import start, end, word
SHOTS = []
class Now:
    """What a shot can ask: how long it has run, and when words fall, all in its own seconds."""
    def __init__(s, T, a, d): s.T, s.a, s.t, s.d = T, a, T - a, d; s.k = clamp(s.t / d)
    def w(s, p, w, k=0, off=False): return word(p, w, k, off) - s.a
    def p(s, p): return start(p) - s.a
    def e(s, p): return end(p) - s.a
class Shot:
    def __init__(s, f, a, x, kind): s.f, s.a, s.x, s.kind = f, a, x, kind; s.b = None; s.name = f.__name__
def shot(a, x=0.0, kind="mix"):
    """a: film time where it takes over; x: length of the dissolve, centred there; kind 'dip' goes through black."""
    def d(f): SHOTS.append(Shot(f, a, x, kind)); return f
    return d
def finalise(total):
    SHOTS.sort(key=lambda s: s.a)
    for p, n in zip(SHOTS, SHOTS[1:]): p.b = n.a; p.out = n.x
    SHOTS[-1].b = total; SHOTS[-1].out = 0.0
def run(s, T):
    a = s.a - s.x / 2; return s.f(Now(T, a, s.b + s.out / 2 - a))
def frame(T):
    i = max(j for j, s in enumerate(SHOTS) if s.a <= T or j == 0); s = SHOTS[i]; n = SHOTS[i + 1] if i + 1 < len(SHOTS) else None; o = None
    if T < s.a + s.x / 2 and i: o, s2 = SHOTS[i - 1], s; x = s
    elif n and T >= s.b - n.x / 2: o, s2 = s, n; x = n
    if o is None: return run(s, T)
    k = (T - (x.a - x.x / 2)) / x.x
    if x.kind == "dip": return run(o, T) * (1 - ss(k, 0, .48)) if k < .5 else run(s2, T) * ss(k, .52, 1)
    q = ss(k); A = run(o, T); B = run(s2, T); return A * (1 - q) + B * q
_inks = [Ink() for _ in range(3)]; _ii = [0]
def ink(): _ii[0] = (_ii[0] + 1) % 3; k = _inks[_ii[0]]; k.clear(); return k
_yy, _xx = np.mgrid[0:H, 0:W].astype(np.float32)
def glow(cx, cy, r, p=2.0): return np.exp(-(((_xx - cx) ** 2 + (_yy - cy) ** 2) / (r * r)) ** (p / 2))[..., None]
def lightning(im, m, a): return im * (1 - a + a * m)
def flick(t, a=.08): return 1 + a * (.5 * math.sin(t * 7.1) + .3 * math.sin(t * 12.7 + 1) + .35 * math.sin(t * 3.3 + 2))
def pic(name, s, age, zoom=(1.0, 1.06), dz=.06, dx=(0, 0), dy=(0, 0), c=(.5, .5), gain=1.0, sat=1.0, ease=None):
    k = s.k if ease is None else ease(s.k); im = Still.get(name).at(lerp(*zoom, k), dz * k, lerp(*dx, k), lerp(*dy, k), c[0] * W, c[1] * H); return grade(im, age, gain, sat)
