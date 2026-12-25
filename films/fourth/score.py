"""Original score and sound design for The Fourth Direction.
Three rising fifths, D A E, are the three directions. One more fifth, B, is the direction nobody can point to: it is missing whenever the film sticks to what is known."""
import os, sys; os.environ.setdefault("FILM", "fourth"); sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "src")); import film
from compose import *; from compose import run
import compose, synth
CH.update(Q3=[38, 45, 52, 57, 64], Q4=[38, 45, 52, 59, 66], Qh=[50, 57, 64, 71], Em=[40, 47, 55, 59, 66], Gl=[43, 50, 57, 59, 66], Bm=[35, 47, 54, 57, 62], Fs=[42, 49, 57, 61, 64], Al=[45, 52, 59, 61, 64], Dl=[38, 45, 54, 57, 61], odd=[38, 45, 51, 56, 63], dark=[33, 40, 47, 54], Cl=[36, 43, 52, 59, 66])
D_, A_, E_, B_ = 62, 69, 76, 83
def note(t, m, g=-8, vel=.40, bl=.45, dur=5.): pno(t, [(0, m)], 1, vel, g, .75, 0, .8, seed=int(m)); M.add(t, bell(m, dur, .5), db(g) * bl, .8)
def three(t, gap=.9, g=-8, vel=.38, four=False, up=0): [note(t + i * gap, m + up, g, vel) for i, m in enumerate((D_, A_, E_, B_)[:4 if four else 3])]
def slc(dur, m, size, g=1.0):
    """Something from outside passing through: glassy partials that rise and thicken as the slice grows. size: [(seconds, 0..1), ...]"""
    n = int(dur * SR); t = np.arange(n) / SR; z = np.interp(t, *zip(*size)); z = signal.sosfiltfilt(signal.butter(1, 1.6, fs=SR, output="sos"), z).clip(0, 1); f0 = 440 * 2 ** ((m - 69) / 12) * (1 + .34 * z); out = np.zeros((n, 2)); r = rng()
    for i, (q, a) in enumerate(((1, 1), (1.4983, .7), (2.005, .5), (2.76, .34), (4.07, .20), (5.43, .12))):
        for ch in (0, 1): d = 1 + (r.uniform(-1, 1) * .0035); ph = 2 * np.pi * np.cumsum(f0 * q * d * (1 + .0022 * np.sin(2 * np.pi * r.uniform(.15, .5) * t + r.uniform(0, 6)))) / SR; out[:, ch] += np.sin(ph) * a * z ** (1 + .45 * i) * (.72 + .28 * np.sin(2 * np.pi * r.uniform(.2, .9) * t + r.uniform(0, 6)))
    y = noise(n); svf(y, 900 + 2600 * z, 1.8, 1); return (out * .17 + y * (z ** 2)[:, None] * .05) * env(n, .05, .3)[:, None] * g
def rev(y): return y[::-1]
def mirror(t, notes, beat, vel, g):                                                            # a piano phrase, played backwards
    L = int((max(q[0] for q in notes) * beat + 6) * SR); b = np.zeros((L, 2))
    for q in notes: p = piano(q[1], vel, 6, 1.0); i = int(q[0] * beat * SR); n = min(len(p), L - i); b[i:i + n] += p[:n]
    y = rev(b); M.add(t, y, db(g), .6)
def chirp(t1, dur=6.0, g=-12):
    """The two stars as they really sounded, moved up into hearing: frequency goes as the time left to the power of minus three eighths."""
    n = int(dur * SR); tau = (dur - np.arange(n) / SR).clip(.004); f = np.minimum(74 * tau ** -.375, 520); p = 2 * np.pi * np.cumsum(f) / SR; a = np.minimum(1, (f / 520) ** .7) * env(n, 1.5, .01); x = (np.sin(p) + .35 * np.sin(2 * p)) * a * .3; X.add(t1 - dur, np.stack([x, np.roll(x, 40)], 1), db(g), .5)
def wood(t, m=52, g=-14, pan=.5): X.add(t, pluck(m, .5, 5.0, pan, .09), db(g), .3); X.add(t, drum(150, .5, .05, .5), db(g - 6), .25)
def door(t, g=-9): X.add(t, drum(74, 1, .12, .3), db(g), .4); X.add(t + .015, tick(420, 1, .03), db(g - 6), .3)
def card(t0, chord="Q3", four=True): hit(t0 + .4, -5, 26); M.add(t0 + .2, pad(CH[chord], 6.0, 620, .8, 2.6), db(-10), .6); three(t0 + 1.0, .78, -9, .36, four)

def p00():
    """up, left, ahead, and one more"""
    t3 = w("a3", "mixture") - .8; note(w("a1", "up"), D_, -5, .46); note(w("a2", "left"), A_, -5, .44); note(w("a2", "ahead"), E_, -5, .46); prog(t3, s("a5") - .4, ["Q3", "Em", "Gl", "Q3"], -13, 700, 2.4, 2.4, airy=.25); ostinato(t3 + .8, s("a4"), [62, None, 69, 76, None, 69, 64, None], .27, -21, 2.6, (3, 2)); fv = w("a4", "more"); note(fv, B_, -6, .42, .7, 7); M.add(fv, air([71, 83], 5, 1.5, 3), db(-20), .8)
    a5 = s("a5"); low(a5 - .6, e("a6") + .4, 26, -11, 1.5, 1.0); st = w("a5", "standing"); M.add(a5, strings([38, 39, 50], e("a6") - a5 + .8, 700, 2.5, .3), db(-21), .5); X.add(st - 1.2, slc(e("a6") + 2.0 - st + 1.2, 74, [(0, 0), (1.2, .1), (3.2, .75), (e("a6") - st + 1.6, .9), (e("a6") + 1.4 - st + 1.2, 0)]), db(-13), .7)
    t = e("a6") + .9; hit(t + .3, -5, 26); prog(t, s("b1") - .6, ["Q4", "Gl"], -8, 1200, 1.0, 3.0, airy=.5); M.add(t, strings([50, 57, 64, 71], 7.0, 2200, 1.4, 2.8), db(-16), .6); three(t + .9, .92, -5, .46, True); note(t + 5.2, 86, -9, .32)
def p01():
    """the square"""
    a, b = s("b1") - .5, s("b3") - .2; pat = [62, 69, None, 66, 71, None, 69, 64]; ostinato(w("b2", "square") - .2, b, pat, .22, -16, 3.6, (1.5, 1.2)); prog(a, b, ["Dl", "Gl", "Dl", "Al"], -14, 720, 2, 2.0, airy=.15); fx(w("b2", "square") - .4, pluck(74, 1.2, 5, .5, .3), -9, .4)
    for wd, ms in (("left", (64, 67)), ("up", (74, 79))): t = w("b2", wd) - .3; [wood(t + i * 1.31 / 2 + .3, ms[i % 2], -13, .5 + (.36 if i % 2 else -.36) * (wd == "left")) for i in range(4)]
    a, b = s("b3"), s("b4"); pno(a, [(0, 50, .8), (0, 57, .5), (1.5, 66), (2, 69), (3, 73, .9), (4, 71, 1.05), (6, 43, .8), (6, 50, .5), (7, 66, .9), (8, 69), (9, 67, .85), (10, 66, .9)], .62, .36, -8, .5, .15)
def p02():
    """the house"""
    a, b = s("b4") - .4, s("b7") - .2; ho = w("b4", "wall") - .9; [wood(ho + .155 * i, (50, 57, 62, 64, 69)[i % 5], -18, .3 + .4 * ((i * .37) % 1)) for i in range(11)]; door(w("b4", "closes") + .25); prog(a, s("b6"), ["Gl", "Dl", "Em", "Al"], -14, 700, 2, 2.0, airy=.2); ostinato(s("b5"), s("b6") + .4, [62, 66, 69, 73, 69, 66], .24, -18, 3.2, (1.2, 1.0)); cu = w("b5", "cupboards") - .7; ticks([cu + .15 * i for i in range(12)], -21, 3000); [fx(w("b5", "inside") + .3 + i * 1.01, heart(.8), -15, .25) for i in range(3)]
    d = w("b6", "direction") - 1.6; prog(d, b, ["Q4"], -9, 1000, 2.2, 2.4, airy=.6); note(d + .4, B_, -8, .36, .8, 7); low(d, b, 26, -14)
def p03():
    """one finger"""
    a = s("b7"); tc = w("b7", "finger"); low(a - .4, s("b8") - .8, 26, -10, 1.5, 1.2); M.add(a, strings([38, 45, 51], s("b8") - a, 900, 2.2, .8), db(-18), .5); hit(tc + .5, -8, 26); ci, gr, hg, sk, gn = w("b8", "circle") - .8, w("b8", "grows"), w("b8", "hangs"), w("b8", "shrinks"), w("b8", "gone"); X.add(ci, slc(gn - ci + 1.4, 69, [(0, 0), (.6, .30), (gr - ci, .35), (gr - ci + 1.0, .95), (sk - ci, .9), (gn - ci, .0), (gn - ci + 1.4, 0)]), db(-11), .7); fx(gn, drop(880, 1), -14, .8); prog(ci, gn, ["odd"], -17, 600, 2, .6)
    a, b = s("b9"), e("b9") + 1.2; pno(a - .2, [(0, 50, .7), (1, 66), (2, 69), (3, 73, .9), (5, 71), (6, 69, .8), (8, 43, .7), (8, 62, .8)], .70, .32, -8, .6)
def p04():
    """nought, one, two, three, and up"""
    a = e("b9") + .7; hit(a + .3, -6, 26); fx(a + 1.0, tick(2400, 1, .03), -12, .6); note(a + 1.9, D_, -6, .42); note(a + 2.75, A_, -6, .42); note(a + 3.6, E_, -6, .44); up = w("c1", "up"); prog(a + .4, up, ["Q3"], -11, 640, 2.0, 2.0); note(up + .3, B_, -4, .48, .8, 8); prog(up, s("c3") - .3, ["Q4", "Gl"], -9, 1100, 1.4, 2.6, airy=.5); M.add(up, strings([50, 57, 64, 71], s("c3") - up, 2000, 1.2, 2.0), db(-18), .6); hit(w("c2", "drawing"), -7, 31)
def p05():
    """no walls"""
    a, b = s("c3"), s("c4"); ostinato(a, b + 3, [50, 57, 62, 64, 69, 64, 62, 57], .21, -15, 2.8, (2, 2.5), swell=lambda u: .6 + .5 * u); prog(a - .3, b, ["Em", "Gl", "Bm", "Q4"], -12, 900, 2, 2.2, airy=.3); [M.add(w("c3", x), pluck(m, 2.0, 5, p, .5), db(-9), .5) for x, m, p in (("door", 52, .3), ("walls", 57, .45), ("safes", 64, .6), ("skin", 71, .7))]; dw = w("c3", "Every", 1); ticks([dw + .07 * i for i in range(34)], -21, 3600, .5); M.add(w("c3", "inside") - .6, riser(1.6, 50), db(-21), .5)
    a, b = s("c4"), s("c5"); hb = w("c4", "heart") - .3; t = hb
    while t < b - .4: fx(t, heart(.95), -10, .3); t += 1 / 1.12
    prog(a, b - .3, ["Bm", "Gl"], -13, 800, 1.6, 2.2, airy=.3); note(w("c4", "one"), B_, -9, .34)
def p06():
    """a slice of one"""
    a = s("c5"); rc = w("c5", "reached"); X.add(a, slc(s("c6") - a, 71, [(0, 0), (rc - a - .3, 0), (rc - a + .8, .6), (s("c6") - a - .7, .55), (s("c6") - a, 0)]), db(-15), .7); prog(a - .2, s("c6"), ["Q3", "Cl"], -14, 700, 2, 2)
    a = s("c6"); K = [(w("c6", "sphere"), .18), (w("c6", "Five") - .3, .26), (w("c6", "Fingertips"), .45), (w("c6", "swell"), .55), (w("c6", "bigger") + .2, 1.0), (w("c6", "shrink"), .95), (w("c6", "nothing") + .3, 0)]; z = K[-1][0] - a + 1.5; X.add(a, slc(z, 64, [(0, 0), (max(.1, K[0][0] - a - .5), 0)] + [(t - a, v) for t, v in K] + [(z, 0)]), db(-9), .7); [fx(w("c6", "Five") + .3 + .22 * i, bell(76 + 3 * i, 3), -17, .7) for i in range(5)]; amb(hum, a - .4, s("c7") - .2, -27, 1, 1); bg = w("c6", "bigger"); hit(bg, -5, 26); prog(a, K[-1][0], ["odd", "dark"], -13, 620, 2, 1.0); low(w("c6", "swell"), K[-1][0], 26, -11, 1.5, .8)
    co = w("c7", "coin"); fx(co, bell(88, 2.5), -16, .6); X.add(co - .2, slc(2.8, 76, [(0, 0), (.6, .5), (1.6, .5), (2.6, 0)]), db(-17), .7); ap = w("c7", "appendix") - .9; X.add(ap, slc(3.0, 69, [(0, 0), (.6, .55), (1.8, .5), (2.8, 0)]), db(-16), .7); prog(s("c7"), s("c8") - .2, ["Gl", "Em"], -14, 700, 1.6, 2.0); pno(s("c7"), [(0, 55, .7), (2, 71), (3, 74, .9), (5, 52, .7), (6, 71, .8)], .72, .30, -10, .6)
def p07():
    """turned over"""
    a, b = s("c8"), s("c9"); tv = w("c8", "turned"); bk = w("c8", "back"); three(a + .2, .55, -10, .34, True); M.add(tv - .3, riser(max(1.0, bk - tv), 50), db(-20), .5); hit(bk + .3, -8, 31); mirror(bk + .1, [(0, 62), (1, 69), (2, 76), (3, 83), (4, 81), (5, 76), (6, 74), (7, 69)], .62, .42, -6); prog(bk, b, ["Gl", "Bm"], -13, 760, 1.6, 2.0); sg = w("c8", "backwards"); [fx(sg + .15 * i, tick(1500, 1, .02), -14, .4) for i in range(3)]
    a, b = s("c9"), e("c9") + 1.6; sv = w("c9", "starve"); prog(a, b, ["Bm", "Em", "dark"], -13, 620, 1.6, 2.6); so = w("c9", "so"); fx(so + 1.1, door_(), -10, .3); nw = w("c9", "Now"); [fx(nw + .6 + i * 1.49, drum(62, 1, .06, .4), -13, .3) for i in range(3)]; pno(a, [(0, 74), (1, 78, .9), (2, 73, .8), (4, 71), (5, 74, .9), (6, 66, .8)], .66, .30, -9, .6, .3); pno(nw, [(0, 73), (1, 78, .9), (2, 72, .8), (4, 70), (5, 74, .8), (7, 65, .7)], .74, .28, -10, .6, .4)
def door_(): return drum(90, 1, .08, .4)
def p08():
    """coloured cubes"""
    a, b = s("d1"), w("d2", "tesseract") - .5; wz = [50, 66, 69, 45, 64, 69, 43, 62, 71, 45, 61, 67]; ostinato(a, b + .6, wz, .30, -13, 4.2, (1, 1.2), .3, .22); prog(a, b, ["Dl", "Al", "Gl", "Al"], -16, 700, 2, 2); [wood(a + .2 + .06 * i, 62 + (i * 5) % 19, -20, .3 + .4 * ((i * .37) % 1)) for i in range(27)]
    ts = w("d2", "tesseract"); prog(ts - .2, s("d3") - .4, ["Q4", "Gl", "Q4"], -11, 1000, 1.2, 2.4, airy=.45); three(ts, .5, -9, .36, True); an, ka = w("d2", "Ana"), w("d2", "kata"); note(an, 83, -7, .40, .7); note(an + .22, 88, -9, .32, .7); note(ka, 64, -7, .40, .7); note(ka + .22, 59, -9, .34, .7)
    a, b = s("d3"), s("d4") - .2; amb(wind, a - .5, b + .4, -22, 1.5, 1.5); prog(a, b, ["Bm", "Em", "Q4"], -12, 640, 2, 2.4, airy=.2); al = w("d3", "already") - .6; X.add(al, slc(b - al + .8, 74, [(0, 0), (1.4, .35), (b - al, .45), (b - al + .7, 0)]), db(-15), .8); pno(a + .3, [(0, 47, .8), (1, 66), (2, 71, .9), (4, 69), (5, 66, .8), (7, 40, .7), (8, 67, .8)], .74, .30, -9, .6)
def p09():
    """a loop of cord"""
    a, b = s("d4"), s("d6") - .1; amb(flames, a - .4, b, -31, 1, 1); prog(a, s("d5"), ["Em", "Fs", "Em", "Q3", "odd"], -13, 600, 2.5, 2.5); se = w("d4", "sealed"); fx(se + .15, drum(110, .7, .07, .3), -12, .3); ostinato(w("d4", "tie") - .4, w("d4", "Not") - .1, [52, None, 59, None, 55, None, 59, None], .3, -18, 2.2, (.8, .6)); fr = w("d4", "fourth"); note(fr, B_, -8, .38, .8, 6); X.add(fr - .3, slc(4.6, 71, [(0, 0), (.8, .5), (2.4, .55), (4.4, 0)]), db(-15), .7)
    dn = w("d5", "down") - .4; M.add(dn - 1.5, riser(1.6, 38), db(-22), .5); fo = w("d5", "four"); hit(fo - .1, -7, 28); [M.add(fo - .3 + .14 * i, piano(m, .50, 6), db(-10), .7) for i, m in enumerate((52, 59, 66, 75))]; prog(fo - .3, b, ["odd"], -11, 900, .4, 1.6); low(dn, b, 28, -11, .8, .8)
def p10():
    """caught"""
    a, b = s("d6"), s("d7") - .3; ostinato(a + .3, b, [38, None, 45, None, 41, 45, None, 44, 38, None, 45, None, 48, 47, 46, 45], .25, -11, 3.4, (.3, .8), .2, .2); [wood(a + .55 + i * .5, 74 if i % 2 else 70, -23, .7) for i in range(int((b - a) / .5))]; ct = w("d6", "court"); [fx(ct + .1 + i * .34, drum(120, 1, .06, .6), -8, .45) for i in range(2)]; fx(w("d6", "technicality") + .1, pluck(81, 1, 6, .7, .2), -13, .4); prog(a, b, ["Dm", "Gm", "A"], -18, 600, 1.5, 1.5)
    a, b = s("d7"), e("d7") + 1.2; prog(a, b, ["Gl", "Dl", "Em", "Q4"], -11, 900, 1.8, 2.8, airy=.35); ostinato(a + .8, b, [62, 66, 69, 74, 78, 74, 69, 66], .19, -16, 3.2, (1.4, 1.6), .5); sl = w("d7", "slip"); [M.add(sl + .045 * i, pluck(62 + [0, 4, 7, 12, 14, 19][i % 6], 1.4, 4, .2 + .6 * ((i * .618) % 1), .3), db(-18), .6) for i in range(36)]; note(sl + .4, B_, -8, .4)
def p11():
    """something that leaks"""
    a = e("d7") + .8; card(a, "Q3", False); lk = w("e2", "leaks"); prog(s("e1"), s("e3"), ["Bm", "Em"], -13, 640, 2, 2); note(lk, B_, -8, .38, .7); X.add(lk - .2, slc(3.0, 78, [(0, 0), (.8, .3), (2.8, 0)]), db(-19), .8)
    a, b = s("e3"), s("e4") - .2; ostinato(a, b, [50, 57, None, 62, 57, None, 64, 57], .25, -17, 2.6, (1.2, 1.2)); prog(a, b, ["Dl", "Gl", "Em", "Q4"], -14, 700, 2, 2); [fx(w("e3", "four") - .3 + .12 * i, pluck(69 + 2 * i, 1, 5, .3 + .13 * i, .25), -13, .4) for i in range(4)]; [fx(w("e3", "eight") - .5 + .09 * i, pluck(71 + 2 * i, 1, 5, .2 + .08 * i, .25), -13, .5) for i in range(8)]
    a, b = s("e4"), s("e5") - .2; gv, fl, at = w("e4", "gravity"), w("e4", "fall"), w("e4", "atoms") - .4; prog(a, at, ["Em", "dark", "Bm"], -12, 700, 2, 2); t = gv; q = .62; m = 57; te = gv + .97 * max(1.5, fl + 1.3 - gv)
    while t < te: M.add(t, pluck(m, 1, 3.4, .5 + .4 * math.sin(m), .2), db(-13), .4); t += q; q = max(.07, q * .90); m += 1
    hit(te, -4, 26); note(w("e4", "drift"), 76, -9, .34); note(w("e4", "dark"), 71, -11, .30); ticks([at + .3 + .026 * i for i in range(90)], -23, 2600, .5); M.add(at + 3.0, sub(28, 3, .05, 2.5), db(-9), .3)
def p12():
    """measuring"""
    a, b = s("e5"), s("e6") - .2; ck = a; [fx(ck + i * .5, tick(2100 if i % 4 else 1500, 1, .012), -21, .3) for i in range(int((b - a) / .5))]; prog(a, b, ["Dl", "Gl", "Em", "Dl"], -14, 660, 2, 2, airy=.15); gp = w("e5", "gap"); M.add(gp - .6, whoosh(1.8, 200, 1600), db(-22), .5); ostinato(w("e5", "Seattle") - .3, b, [74, None, 78, None, 81, None, 78, None], .25, -20, 3.4, (1, 1)); pf = w("e5", "perfectly"); pno(pf, [(0, [50, 57, 66, 69], .9)], 1, .40, -8, .6, .4)
    co = w("e6", "collide"); L = min(6.5, co - s("e6") + .6); chirp(co + .02, L, -9); hit(co, -4, 24); M.add(co, strings([50, 57, 62, 66, 69], 6.5, 2600, .1, 5), db(-14), .7); prog(co + .4, s("e7") - .2, ["Gl", "Em", "Q3"], -11, 900, 1.0, 2.4, airy=.4); an = w("e6", "If"); ar = w("e6", "faint"); chirp(an + 1.9, 1.5, -20); chirp(ar + .4, 1.5, -30)
    td = w("e7", "Three"); [note(td + .22 * i, m, -5, .46) for i, m in enumerate((D_, A_, E_))]; ev = w("e7", "Every"); pno(ev, [(0, [38, 50, 57, 64], 1)], 1, .46, -6, .7); M.add(ev, pad(CH["Q3"], 5.0, 640, .5, 3), db(-13), .6)
def p13():
    """the loophole"""
    a = s("f1"); lo = w("f1", "loophole"); note(lo, B_, -8, .36, .9, 8); low(a - .4, s("f2"), 26, -14); a, b = s("f2"), s("f4") - .2; prog(a, b, ["Q4", "Gl", "Em", "Cl", "Q4"], -11, 880, 2.4, 3.0, airy=.45); ostinato(w("f2", "floating"), b - .8, [50, None, 57, 64, None, 71, None, 64], .29, -20, 2.4, (3, 3), .55); li = w("f2", "light"); ticks([li + .16 * i for i in range(20)], -23, 4200, .6)
    a, b = s("f4"), s("f5") - .3; low(a, b, 26, -12, 2, 1.5); M.add(a, strings([38, 45, 46], b - a, 760, 3, 1.4), db(-20), .5); nx = w("f4", "next"); X.add(nx - .6, slc(b - nx + .9, 71, [(0, 0), (1.6, .45), (4, .7), (b - nx, .6), (b - nx + .8, 0)]), db(-13), .8); dr = w("f4", "direction"); note(dr, B_, -10, .3, .8)
def p14():
    """only weight"""
    a = s("f5"); pno(a, [(0, 47, .7), (1, 62), (2, 66, .9), (3, 71), (5, 69, .85), (6, 66, .8)], .78, .32, -8, .6); ci, su, fa, al = w("f6", "city"), w("f6", "sunset"), w("f6", "face"), w("f6", "dark"); t0 = s("f6") - .6
    for m, t in (((59, 66), ci), ((55, 62), su), ((47, 54), fa)): M.add(t0, pad(m, t + .5 - t0, 800, 1.2, .35), db(-10), .5); fx(t + .55, tick(620, 1, .04), -12, .6)
    fx(al, boom(), -9, .5); a, b = s("f7"), e("f9") + 1.0; low(a, b, 26, -11, 3, 3); yo = w("f7", "weight"); fx(yo - .1, heart(1.0), -9, .3); ea, mo, y8, up, ly = w("f8", "Earth"), w("f8", "mountain"), w("f8", "you'd"), w("f8", "gets"), w("f8", "lies"); M.add(ea - .3, sub(21, mo - ea + 1.2, 1.2, 1.2), db(-5), .15); M.add(ea, strings([33, 40], mo - ea + 1, 420, 1.5, 1.4), db(-15), .5); M.add(mo - .1, sub(33, 2.4, .5, 1.6), db(-10), .2)
    t = y8
    while t < ly + 1.0: fx(t, heart(.6), -17, .3); t += 1.06
    pno(y8 + .3, [(0, 74), (1, 78, .9), (2, 81, 1.0), (4, 78, .85), (5, 76, .9), (7, 74, .8), (9, 69, .8), (11, 71, .7)], .72, .26, -9, .75, .25); le = w("f9", "leaning"); M.add(s("f9") - .2, strings([50, 57, 64, 71], b - s("f9"), 900, 3, 2.4), db(-17), .7); X.add(le - .8, slc(b - le + .6, 66, [(0, 0), (1.6, .35), (b - le - .8, .30), (b - le + .5, 0)]), db(-18), .8)
def p15():
    """saying nothing"""
    a = e("f9") + .8; card(a, "Q4", True); g1, b = s("g1"), s("g2") - .2; amb(hum, a + 2, b + .4, -24, 2, 1.2); X.add(a + 2.0, slc(b - a - 1.8, 76, [(0, 0), (2, .3), (b - a - 3, .35), (b - a - 1.9, 0)]), db(-19), .8); prog(g1, b, ["Em"], -15, 600, 2, 2)
    a, b = s("g2"), s("g3") - .1; prog(a, b, ["Gl", "Dl", "Em", "Bm", "Gl"], -13, 780, 2, 2.4, airy=.3); kn = w("g2", "know"); ticks([kn - 1.4 + .055 * i for i in range(44)], -24, 3000, .6); le = w("g2", "leave"); M.add(le, strings([54, 61, 66], 4.0, 1600, 1.0, 2.0), db(-19), .6); zo = w("g2", "zoo"); pno(zo, [(0, 66), (1, 69, .9), (2, 73, 1.0), (3, 71, .9)], .5, .34, -9, .6, .3)
    a = s("g3"); amb(hum, a, s("g5") - .4, -34, 1, .6); [fx(t, tick(900, 1, .03), -13, .5) for t in (a - .1, s("g4") - .2)]; pno(w("g4", "nobody"), [(0, 50, .8), (0, 57, .5)], 1, .3, -10, .6)
    a, b = s("g5"), s("h1") - .4; pno(a, [(0, 43, .8), (1, 62), (2, 66, .9), (3, 71), (5, 69, .9), (6, 66, .8), (8, 38, .8), (9, 64, .8), (10, 62, .8)], .72, .32, -8, .6, .15)
def p16():
    """one flat world"""
    a, b = s("h1"), s("h3"); prog(a - .2, b, ["Dl", "Gl", "Em", "Al", "Bm", "Gl"], -12, 760, 2.4, 2.6, airy=.3); amb(crickets, a - .5, s("h4") - .2, -27, 2, 1.0); pno(w("h2", "width") - .2, [(0, 62), (1, 69), (2, 76, .9)], .62, .34, -9, .6, .3); pno(w("h2", "houses"), [(0, 66), (1, 69, .9), (3, 71), (4, 74, .9), (6, 73), (7, 69, .8), (9, 66, .85), (10, 64, .8), (12, 62, .8)], .62, .32, -9, .6, .25)
    a, b = s("h3"), s("h4"); prog(a, b - .15, ["Bm", "Em", "Q3"], -11, 1000, 1.6, .5, airy=.4); low(a, b - .1, 26, -12, 2, .3); ostinato(a, b - .4, [50, 57, 62, 64, 57, 62, 64, 69], .19, -18, 3, (2.5, .3), .4, swell=lambda u: .4 + .8 * u); M.add(b - 3.2, riser(3.1, 50), db(-19), .4); M.add(a + .5, strings([50, 57, 64], b - a - .6, 1600, 3, .3), db(-19), .5)
def p17():
    """you"""
    a = s("h4"); note(w("h4", "you") + .02, B_, -5, .40, .8, 8); t = s("h5") - .5; prog(t, s("h6") - .2, ["Q4", "Gl"], -8, 1200, 1.4, 3.0, airy=.5); three(t + .3, .42, -6, .42, True); [fx(t + .2 + .16 * i, pluck(62 + [0, 7, 14, 21][i % 4], 1.2, 4, .2 + .08 * i, .3), -15, .6) for i in range(9)]; M.add(t, strings([50, 57, 64, 71], 5.5, 2000, 1.2, 2.4), db(-17), .6)
    a = s("h6"); lk, wv = w("h7", "looks"), w("h7", "wave"); amb(crickets, a - .4, T.dur - 3, -29, 2, 5); prog(a, wv + .2, ["Em", "Gl", "Dl", "Al"], -13, 760, 2, 2.0, airy=.25); pno(a + .2, [(0, 47, .7), (1, 66), (2, 71, .9), (4, 69), (5, 66, .8)], .7, .30, -9, .6, .2)
    t = wv + 1.0; prog(t, T.dur - 2.0, ["Q4", "Gl", "Em", "Al", "Q4", "Gl", "Q4"], -8, 1100, 1.6, 4.5, airy=.45); three(t, .62, -4, .46, True); M.add(t, strings([50, 57, 64, 71, 78], 9, 2200, 1.5, 4), db(-16), .6); bt = .66; TH = [(0, 62), (1, 69), (2, 76, 1.05), (4, 83, 1.1), (6, 81, .95), (7, 78, .9), (8, 76), (10, 74, .85), (12, 71), (13, 74, .9), (14, 78, 1.0), (16, 76, .9), (18, 69, .85)]; pno(t + 4.2, TH, bt, .38, -6, .55, .3); pno(t + 4.2, [(0, 38, .8), (2, 45, .5), (4, 43, .8), (6, 50, .5), (8, 40, .75), (10, 47, .5), (12, 35, .75), (14, 47, .5), (16, 45, .75), (18, 52, .5), (20, 38, .8), (20, 50, .5)], bt, .34, -7, .5)
    u = t + 4.2 + 22 * bt
    if u + 3 < T.dur - 1.5: three(u, .7, -7, .34, True)
PARTS = [p00, p01, p02, p03, p04, p05, p06, p07, p08, p09, p10, p11, p12, p13, p14, p15, p16, p17]
if __name__ == "__main__": run(PARTS)
