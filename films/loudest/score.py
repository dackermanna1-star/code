"""Original score and sound design for the short. The narrator asks for slow, calm, sad ambient music, no piano and no beat: long strings, pads and air, and everything loud is an effect."""
import os, sys; os.environ.setdefault("FILM", "loudest"); sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "src")); import film
from compose import *; from compose import run
CH.update(I=[38, 50, 57, 62, 65], J=[34, 46, 53, 58, 65], K=[31, 43, 50, 58, 62], L=[33, 45, 52, 60, 64], Q=[41, 48, 53, 57, 60], dark=[26, 38, 45, 53])
CUT = [s(i) - .06 for i in ("a2", "a3", "b1", "b2", "b3", "c1", "c2", "c2w", "c3", "d1", "f1", "g1")]
def cannon(t, g=-4, far=1.0):
    """A gun far out at sea: a dull thump and its long roll over the water"""
    fx(t, boom(3.2, 88, 30), g, .7); n = int(2.6 * SR); y = pink(n); svf(y, 60 + 420 * np.exp(-np.arange(n) / SR / .5), .6); fx(t, y * (np.exp(-np.arange(n) / SR / .8) * np.minimum(1, np.arange(n) / SR / .012))[:, None], g + 2, .6)
def blast(t, g=0, d=5.0):
    """The eruption: thump, tearing noise that darkens, long rumble"""
    fx(t, boom(d + 1, 110, 24), g, .5); n = int(d * SR); q = np.arange(n) / SR; y = noise(n); svf(y, 90 + 2600 * np.exp(-q / .45), .6); fx(t, y * (np.exp(-q / (d * .22)) * np.minimum(1, q / .006))[:, None], g - 3, .5); rumble(t, t + d, g - 6, .1)
def rumble(a, b, g=-14, fi=.4, fo=.9): n = int((b - a) * SR); x = pink(n); svf(x, slow(n, 1.2, 70, 210), .7); X.add(a, x * (.7 + .3 * slow(n, 5, 0, 1))[:, None] * env(n, fi, fo)[:, None], db(g), .2)
def sea(a, b, g=-22):
    n = int((b - a) * SR); x = pink(n); svf(x, slow(n, .5, 450, 1300), .6); X.add(a, x * (.55 + .45 * np.sin(np.arange(n) / SR * 1.1))[:, None] * env(n, .25, .5)[:, None], db(g), .1)
def soft(t, m=74, g=-17): fx(t, bell(m, 3.5, .5), g, .6)
def bed():
    """One slow, sad progression under the whole story; it thins out for the dead and opens a little at the end"""
    a, b, c_, d = 0, s("c1"), s("e1"), s("f1"); prog(a, b, ["I", "J", "K", "I", "J", "L"], -10, 620, 2.2, 3.0, .6, strings, airy=.35); low(a, b, 26, -17, 3, 3)
    prog(b, c_, ["K", "J", "I", "L", "K", "J"], -9, 700, 1.4, 3.0, .6, strings, airy=.3); low(b, c_, 31, -16, 1, 3)
    prog(c_, d, ["I", "J", "K"], -8, 520, 1.6, 4.0, .75, strings, airy=.8); low(c_, d, 26, -15, 1.5, 3)
    prog(d, T.dur + .6, ["J", "Q", "K", "I"], -9, 760, 1.6, 2.4, .65, strings, airy=.5)
def one():
    """cannons, the island, the empty sea"""
    ca = w("a1", "cannons"); cannon(.02, -3); cannon(max(.55, ca - .1), -7); cannon(ca + .75, -10); sea(0, s("b1"), -21); amb(birds, .2, s("a3"), -31, .5, .6); soft(w("a2", "cop"), 77, -20); ti = w("a2", "tiny"); X.add(ti - .6, whoosh(w("a2", "ocean") - ti + 1.0, 200, 1500), db(-17), .4); cannon(w("a3", "look"), -13); soft(w("a3", "no"), 69, -17)
def two():
    """not cannons"""
    a = s("b1"); cannon(a - .06, -5); fx(w("b1", "cannons"), drum(60, 1, .2, .3), -12, .3); v = w("b1", "That", 1) - .05; blast(v, -2, max(3.5, w("b1", "Three") - v)); amb(flames, v, w("b1", "Three"), -22, .1, .4)
    m = w("b1", "Three"); X.add(m, whoosh(1.7, 180, 1200), db(-16), .5); soft(w("b1", "miles"), 74); h = w("b2", "something"); fx(w("b2", "Boston"), drop(420, .5), -21, .4); blast(h, -12, 3.2)
    a, b = s("b3"), s("c1"); n = max(2, int((b - a) / .5)); ticks([a + .5 * i for i in range(n)], -25, 1900, .2); X.add(a, whoosh(b - a, 160, 700, 1, .8), db(-18), .5); cannon(w("b3", "you"), -12)
def three():
    """Krakatoa, the sailors, the meter"""
    a, b = s("c1"), s("c2"); rumble(a, b, -12); blast(w("c1", "Krakatoa"), -5, 3.0); blast(w("c1", "loudest"), 0, 4.5); cannon(w("c1", "loudest") + .9, -7); sa = w("c2", "sailors") - .15; sea(b, s("c3"), -20); rumble(s("c2w") - .1, s("c3"), -19); soft(w("c2w", "wife"), 69, -17); X.add(b, whoosh(sa - b + .15, 200, 2600, 1, .92), db(-11), .3); blast(sa, -3, 3.2)
    ear = w("c2", "eardrums"); n = int(2.2 * SR); q = np.arange(n) / SR; fx(ear, (np.sin(2 * np.pi * 4150 * q) * env(n, .25, 1.2))[:, None].repeat(2, 1) * .10, -17, .3)          # ringing ears, kept faint
    a, b = s("c3"), s("d1"); rumble(a, b, -17); lo = w("c3", "louder"); X.add(a, whoosh(lo - a + .3, 150, 900, 1, .9), db(-17), .4); je = w("c3", "jet") - .5; n = int((b - je + .3) * SR); y = noise(n); svf(y, 900 + 900 * np.minimum(1, np.arange(n) / SR / .5), .9); X.add(je, y * env(n, .45, .35)[:, None], db(-22), .2)
def four():
    """round and round the planet"""
    a, b = s("d1"), s("e1"); t0, t1 = w("d1", "shockwave") - .2, w("d1", "times") + .25; blast(t0, -7, 3.5); n = 3
    for i in range(n): u = t0 + (t1 - t0) * (i + .1) / n; X.add(u, whoosh((t1 - t0) / n * 1.3, 160, 1100 - 200 * i, 1, .5), db(-13 - 2 * i), .6); soft(u + (t1 - t0) / n * .9, (69, 72, 74)[i], -18)
def five():
    """the people; then the island that isn't there"""
    a, m, b = s("e1"), w("e1", "More"), s("e2"); sea(a, m + .3, -23); rumble(w("e1", "giant") - .4, m + .4, -11, 1.0, 1.2); go = w("e2", "gone") - .12; sea(b, s("f1"), -21); rumble(go, go + 1.6, -15, .2, 1.0)
def six():
    """a new one, and goodbye"""
    a, b = s("f1"), s("g1"); sm = w("f1", "something") - .1; sea(a, T.dur, -21); rumble(sm, w("f2", "new") + .6, -15, .6, 1.2); amb(flames, sm, w("f2", "new"), -27, .3, .8); er = w("f2", "erupts"); cannon(er, -11); soft(w("f2", "Child"), 77, -18); amb(birds, b, T.dur, -30, .4, .6); [soft(w("g1", q), k, -15) for q, k in (("Like", 74), ("follow", 77))]
def pen(t0, t1, g=-27):
    """A nib on paper: short scratches"""
    r = np.random.default_rng(4); t = t0
    while t < t1: n = int(r.uniform(.05, .16) * SR); y = noise(n); svf(y, np.full(n, r.uniform(2600, 4200)), 1.1); fx(t, y * env(n, .015, .04)[:, None], g + r.uniform(-4, 2), .1); t += n / SR + r.uniform(.03, .13)
def seven(): pen(s("c2w") + .1, w("c2w", "Judgment"))
def cuts(): [X.add(t - .20, whoosh(.45, 240, 1500, 1, .45), db(-19), .25) for t in CUT]
if __name__ == "__main__": run([bed, one, two, three, four, five, six, seven, cuts])
