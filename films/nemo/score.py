"""Original score and sound design for the short: a quick pulse that keeps moving, a hit on every cut, and quiet where it gets dark."""
import os, sys; os.environ.setdefault("FILM", "nemo"); sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "src")); import film
from compose import *; from compose import run
CH.update(I=[38, 50, 57, 62, 65], J=[34, 46, 53, 58, 62], K=[31, 43, 50, 58, 62], L=[33, 45, 52, 57, 61], dark=[26, 38, 45, 51])
CUT = [s(i) - .06 for i in ("a2", "b1", "b2", "b3", "b4", "c1", "c3", "c4", "d1", "d2")]
def pop(t, m=74, g=-13): fx(t, pluck(m, 1, 5, .5, .22), g, .35); fx(t, drop(520, .6), g - 6, .3)
def splash(t, g=-8, d=1.8): n = int(d * SR); y = noise(n); svf(y, 500 + 3800 * np.exp(-np.arange(n) / SR / .35), .7); fx(t, y * (np.exp(-np.arange(n) / SR / .4) * np.minimum(1, np.arange(n) / SR / .008))[:, None], g, .4)
def sea(a, b, g=-24):
    n = int((b - a) * SR); x = pink(n); svf(x, slow(n, .5, 500, 1500), .6); X.add(a, x * (.55 + .45 * np.sin(np.arange(n) / SR * 1.6))[:, None] * env(n, .15, .3)[:, None], db(g), .1)
def beat(a, b, g=-12, st=.5):
    t = a; i = 0
    while t < b - .05: M.add(t, drum(58, 1, .20, .2), db(g if i % 2 == 0 else g - 5), .1); fx(t + st / 2, tick(5200, 1, .02), -24, .1); t += st; i += 1
def p0():
    """hook and rise"""
    hit(.02, -4, 26); M.add(0, riser(s("a2") - .1, 50), db(-15), .4); sea(0, 1.6, -18); prog(0, s("b1"), ["I", "J"], -11, 1100, .05, 1.5); beat(.25, s("b1"), -12)
    g, sp = w("a2", "closest") - .25, w("a2", "space"); sea(s("a2"), g + .8, -18); X.add(g, whoosh(sp - g + .5, 200, 3200, 1, .7), db(-12), .4); [M.add(sp + .09 * i, bell(m, 5, .3 + .1 * i), db(-14), .7) for i, m in enumerate((74, 77, 81, 86))]
def p1():
    """where it is, how far"""
    a, b = s("b1"), s("c1"); ostinato(a, b - .2, [50, 57, 62, 57, 65, 62, 57, 62], .125 * 2, -15, 3.2, (.2, .3), .3); prog(a, b - .1, ["I", "J", "K", "L", "I", "J"], -13, 950, .1, 1.5); beat(a, b - .4, -12)
    pop(w("b1", "Nemo"), 74, -8); fx(w("b1", "Nemo"), boom(2.0), -13, .3); si, an = w("b2", "sixteen"), w("b2", "any"); ticks(list(np.arange(s("b2") + .3, si, .07)), -23, 2400); [pop(si + .14 * i, 74 + 3 * i, -12) for i in range(3)]
    tw = w("b3", "two"); X.add(s("b3"), whoosh(1.4, 180, 1500), db(-14), .4); ticks(list(np.arange(w("b3", "flies") - .1, tw + .3, .06)), -23, 3000); pop(tw + .35, 81, -11); pop(w("b4", "over"), 77, -12); an = w("b4", "anybody"); X.add(an - .5, whoosh(1.1, 200, 1800), db(-14), .4); pop(an + .35, 70, -10)
def p2():
    """down"""
    a = s("c1"); lk = w("c1", "Look"); gr, sh = w("c2", "graveyard"), w("c2", "spaceships"); sea(a, lk + .3, -18); low(a, lk, 38, -14, .2, .3); splash(lk, -13, 1.0); X.add(lk, whoosh(gr - lk + .5, 1800, 120, 1, .4), db(-10), .5); M.add(lk, sub(26, s("c3") - lk, .4, .8), db(-7), .2); hit(gr, -4, 24); M.add(gr, strings([38, 45, 51, 57], s("c3") - gr + .6, 1100, .3, .8), db(-15), .6); [M.add(sh + .16 * i, bell(m, 5, .4), db(-15), .8) for i, m in enumerate((75, 74))]
def p3():
    """falling ships, the dark"""
    a, b = s("c3"), s("c4"); beat(a, b - .1, -12); prog(a, b, ["K", "J", "L"], -12, 1000, .1, 1.0); cr, no = w("c3", "crash"), w("c3", "nobody"); X.add(a, whoosh(cr - a + .2, 300, 2400, 1, .95), db(-9), .3)
    for t, g in ((cr + .06, -5), (cr + 1.1, -12), (cr + 1.6, -11), (no + .8, -14)): splash(t, g); fx(t, boom(2.5), g - 3, .3)
    pop(no, 70, -11); a, b = s("c4"), s("d1"); dk = w("c4", "dark"); low(a, b, 26, -9, .2, .5); prog(a, dk, ["I", "dark"], -13, 700, .2, .8); pop(w("c4", "hundreds"), 74, -11); M.add(dk - .1, strings([38, 45, 51], b - dk, 800, .3, .5), db(-16), .7); fx(dk, boom(3.0), -11, .4); X.add(w("c4", "More"), whoosh(1.5, 900, 150), db(-15), .5)
def p4():
    """the station, the night, the ask"""
    a, b = s("d1"), s("d2"); beat(a, b - .5, -12); prog(a, b, ["J", "K", "L"], -10, 1200, .1, .8); M.add(b - 2.4, riser(2.3, 50), db(-15), .4); fx(w("d1", "here"), boom(3.0), -7, .5); pop(w("d1", "station"), 74, -12); amb(flames, a + .4, b, -18, .4, .2)
    a = s("d2"); sea(a, T.dur, -20); prog(a, T.dur - .6, ["I", "J", "I"], -10, 1000, .3, 1.2, airy=.4); pno(a + .1, [(0, 62), (1, 65), (2, 69), (3, 74, 1.1), (5, 72), (6, 69), (8, 70), (9, 74), (10, 77)], .42, .36, -9, .6, .3); [pop(w("d3", q), m, -7) for q, m in (("comments", 74), ("like", 77), ("follow", 81))]; M.add(w("d3", "follow"), bell(86, 4, .5), db(-13), .8)
def p5(): [X.add(t - .22, whoosh(.5, 300, 3000, 1, .45), db(-14), .2) for t in CUT]; [M.add(t, drum(48, 1, .30, .1), db(-9), .2) for t in CUT]
if __name__ == "__main__": run([p0, p1, p2, p3, p4, p5])
