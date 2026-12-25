"""Original score and sound design for the short. The narrator asks for slow, calm, sad ambient music, no piano and no beat: long strings, pads and air. Around it: wind, ice, an old steel hull."""
import os, sys; os.environ.setdefault("FILM", "baychimo"); sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "src")); import film
from compose import *; from compose import run
CH.update(I=[38, 50, 57, 62, 65], J=[34, 46, 53, 58, 65], K=[31, 43, 50, 58, 62], L=[33, 45, 52, 60, 64], Q=[41, 48, 53, 57, 60], N=[36, 48, 55, 60, 63], dark=[26, 38, 45, 53])
at = lambda i: s(i) - .10
A1, B1, B2, C1, C2, C3, D1, D2, D3, E1, E2, E3, F1, F2, G1, G2, H1 = (at(i) for i in ("a1", "b1", "b2", "c1", "c2", "c3", "d1", "d2", "d3", "e1", "e2", "e3", "f1", "f2", "g1", "g2", "h1")); HUT, LEFT, FIRST, STILL = w("c1", "They") - .1, w("d3", "And") - .1, w("g2", "But") - .1, w("e2", "And") - .1
def soft(t, m=74, g=-17): fx(t, bell(m, 3.5, .5), g, .6)
def gust(a, b, g=-18, lo=220, hi=900, fi=.5, fo=.6, howl=.25): n = b - a; y = wind(max(.8, n), 1.0, lo, hi, howl); X.add(a, y * env(len(y), min(fi, n / 2), min(fo, n / 2))[:, None], db(g), .15)
def sea(a, b, g=-22):
    n = int((b - a) * SR); x = pink(n); svf(x, slow(n, .5, 450, 1300), .6); X.add(a, x * (.55 + .45 * np.sin(np.arange(n) / SR * 1.1))[:, None] * env(n, .3, .5)[:, None], db(g), .1)
def groan(t, d=2.6, f=62, g=-14, seed=1):
    """Steel under strain: a slow, uneven slide of a few low partials"""
    r = np.random.default_rng(seed); n = int(d * SR); q = np.arange(n) / SR; c = np.cumsum(np.interp(q, np.linspace(0, d, 9), r.normal(0, .5, 9))) / SR; fr = f * 2 ** (.35 * np.interp(q, np.linspace(0, d, 7), np.cumsum(r.normal(0, .35, 7)))); ph = 2 * np.pi * np.cumsum(fr) / SR; rough = .6 + .4 * np.sign(np.sin(ph * .125 + 3 * c)) * np.interp(q, np.linspace(0, d, 40), r.random(40)); y = sum(np.sin(ph * k + r.random() * 6) / k ** 1.1 for k in (1, 2.02, 2.97, 4.1, 5.4)) * rough; y = np.stack([y, np.roll(y, 380)], 1); svf(y, np.full(n, 620.), .8); fx(t, y * env(n, d * .3, d * .45)[:, None] * .35, g, .7)
def crack(t, g=-12, seed=1):
    """Ice breaking: a sharp snap, a falling ring that runs away across the floe"""
    r = np.random.default_rng(seed); n = int(1.6 * SR); q = np.arange(n) / SR; y = noise(n); svf(y, 500 + 5200 * np.exp(-q / .03), .8); y *= (np.exp(-q / .05) + .12 * np.exp(-q / .4))[:, None]; ch = np.sin(2 * np.pi * np.cumsum(260 + 1900 * np.exp(-q / .07)) / SR) * np.exp(-q / .16) * .35; fx(t, y + ch[:, None], g, .6); fx(t, drum(54, 1, .3, .2), g - 2, .5)
def step(t, g=-26): n = int(.2 * SR); q = np.arange(n) / SR; y = noise(n); svf(y, 1500 + 900 * np.sin(q * 90), 1.0); fx(t, y * (np.minimum(1, q / .02) * np.exp(-q / .055))[:, None], g, .1)
def horn(t, d=3.0, g=-16):
    """A steam whistle a long way off"""
    n = int(d * SR); q = np.arange(n) / SR; b = 1 + .006 * np.minimum(1, q / .5) - .012 * np.maximum(0, (q - d + .7) / .7); y = sum(a * np.sin(2 * np.pi * f * np.cumsum(b) / SR * k) / k for f, a in ((110, 1), (138.6, .7), (164.8, .5)) for k in (1, 2, 3)); y = np.stack([y, np.roll(y, 200)], 1) * .2; svf(y, np.full(n, 520.), .7); fx(t, y * env(n, .35, .9)[:, None], g, 1.0)
def props(a, b, g=-18):
    """Old aeroplanes going over"""
    n = int((b - a) * SR); q = np.arange(n) / SR; dop = 1.04 - .10 / (1 + np.exp(-(q - (b - a) * .5) * 3)); ph = 2 * np.pi * np.cumsum(62 * dop) / SR; y = sum(np.sin(ph * k + .4 * k) / k ** .8 for k in range(1, 9)) * (.7 + .3 * np.sin(ph * .5)) + sum(np.sin(ph * 1.013 * k) / k ** .8 for k in range(1, 7)) * .7; u = q / (b - a); y = np.stack([y * (1 - .6 * u), y * (.4 + .6 * u)], 1) * .10; svf(y, np.full(n, 900.), .7); X.add(a, y * (np.exp(-((u - .5) / .26) ** 2))[:, None], db(g), .35)
def ping(t, g=-20): n = int(2.2 * SR); q = np.arange(n) / SR; fx(t, (np.sin(2 * np.pi * 1180 * q) * np.exp(-q / .35) * np.minimum(1, q / .004))[:, None].repeat(2, 1) * .4, g, .9)
def bed():
    """One slow, sad progression. It thins to almost nothing when the ship is gone, and opens for the last sighting"""
    prog(0, C2, ["I", "J", "K", "I", "J", "L"], -10, 620, 1.6, 3.2, .65, strings, airy=.4); low(0, C2, 26, -17, 2, 3)
    prog(C2, D1, ["dark", "I"], -15, 380, .6, 3.0, .8, strings); prog(D1, E1, ["K", "J", "I", "L"], -10, 620, 1.6, 3.0, .65, strings, airy=.35); low(D1, E1, 31, -17, 2, 3)
    prog(E1, F2, ["J", "Q", "K", "I", "L"], -8.5, 780, 1.2, 3.0, .65, strings, airy=.5); low(E1, F2, 34, -16, 1, 3)
    prog(F2, G2, ["J", "Q", "K", "L"], -8, 860, 1.6, 3.0, .75, strings, airy=.9); low(F2, G2, 34, -16, 1.5, 3); prog(G2, T.dur + .8, ["dark", "N", "J", "I"], -9, 560, 1.4, 3.0, .75, strings, airy=.5); low(G2, T.dur, 26, -15, 1.5, 2)
def one():
    fx(.03, boom(4.5, 84, 26), -8, .7); horn(.10, 2.6, -17); gust(0, B1 + .2, -20); sea(0, B1, -25); groan(1.7, 2.0, 66, -19, 3); gust(B1, B2, -31, fi=.3); soft(w("b1", "cargo"), 69, -20); X.add(w("b1", "A") - .3, whoosh(.9, 200, 1300), db(-20), .4)
def two():
    gust(B2 - .2, C1 + .2, -20); ic = w("b2", "ice"); crack(ic - .25, -14, 1); crack(ic + .35, -11, 2); crack(ic + .95, -16, 3); groan(ic + .1, 2.4, 52, -13, 5)
    props(C1 - .3, w("c1", "Fifteen") + .3, -11); soft(w("c1", "Fifteen"), 74, -17); gust(HUT - .1, C2, -23); amb(flames, HUT, C2, -31, .4, .6); [step(HUT + .3 + .52 * i, -27 - i * .5) for i in range(6)]
def three():
    gust(C2 - .25, C3 + 1.3, -7, 300, 1900, .7, 1.7, .5); n = int((C3 - C2 + 1.0) * SR); y = pink(n); svf(y, slow(n, 1.5, 300, 1500), .8); X.add(C2 - .1, y * env(n, .5, 1.2)[:, None], db(-10), .2); groan(C2 + .1, 2.2, 58, -13, 8); gust(C3 + .7, D2, -29, 180, 500, .8, .5, .1); [step(C3 + .55 + .5 * i, -25) for i in range(3)]; g = w("c3", "No") - .05; fx(g, boom(4, 60, 24), -13, .8)
def four():
    groan(D1, 1.8, 48, -20, 12); hu = w("d2", "hunter"); soft(hu, 74, -18); X.add(hu, whoosh(1.1, 180, 1200), db(-19), .5); soft(hu + .85, 81, -17); fx(w("d2", "Forty-five"), drum(58, 1, .3, .2), -15, .5); gust(D3, LEFT, -28); [step(D3 + .1 + .45 * i, -27) for i in range(3)]; gust(LEFT - .2, E1 + .2, -17, 220, 800); groan(LEFT + .2, 2.6, 56, -15, 21); crack(w("d3", "winter") - .1, -20, 7)
def five():
    sea(E1 - .1, E2 + .2, -15); amb(birds, E1, E2, -30, .3, .5); soft(w("e1", "lasted"), 77, -17); gust(E2, STILL, -31); soft(w("e2", "explorer"), 74, -20); gust(STILL - .1, F1 + .2, -19, 240, 1000, .2, .4, .5); groan(STILL + .2, 2.4, 70, -13, 31); groan(E3 + .5, 1.8, 92, -16, 33); [fx(STILL + .5 + .42 * i, tick(900 + 60 * i, 1, .02, .5), -20, .4) for i in range(5)]
def six():
    [soft(F1 + .15 + (F2 - F1 - .9) * (j / 3) ** .85, m, -17) for j, m in enumerate((69, 72, 74, 77))]; gust(F2 - .1, G1 + .1, -22); soft(w("f2", "1969"), 81, -16); fx(w("f2", "1969"), boom(4, 70, 26), -14, .8); crack(w("f2", "ice"), -19, 9)
    gust(G1, G2, -20, 180, 600); [ping(G1 + .25 + 1.05 * i, -17) for i in range(3) if G1 + .25 + 1.05 * i < w("g1", "never") - .2]; fx(w("g1", "never"), drum(50, 1, .4, .2), -14, .6)
def seven():
    n = int((FIRST - G2 + .5) * SR); y = pink(n); svf(y, slow(n, .4, 90, 240), .7); X.add(G2 - .2, y * env(n, .4, .5)[:, None], db(-9), .3); groan(G2 + .3, 2.6, 44, -11, 41); [fx(G2 + t, drop(300 + 90 * k, .5), -25, .7) for k, t in enumerate((.5, .72, .88, 1.6, 1.75))]; sea(FIRST, T.dur, -20); gust(FIRST, T.dur, -22); horn(w("g2", "time") + .15, 3.2, -15); groan(H1 + 1.6, 2.4, 60, -18, 44); [soft(w("h1", q), k, -16) for q, k in (("Like", 74), ("follow", 77))]
def cuts(): [X.add(t - .20, whoosh(.45, 240, 1500, 1, .45), db(-21), .25) for t in (B1, B2, C1, HUT, D2, D3, E2, F1, F2, G1)]
if __name__ == "__main__": run([bed, one, two, three, four, five, six, seven, cuts])
