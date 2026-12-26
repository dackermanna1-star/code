"""Music and atmosphere for THE VIEW FROM HERE, on the same clock as the picture.

usage: DOC_WORK=... score.py     -> WORK/music.wav, WORK/sfx.wav (48 kHz stereo float)
The theme is five notes. Every age plays it more slowly, until the last ones hardly happen; on the hill, at the end, it comes back at its first speed.
Instruments and reverb come from the first film (documentary/audio/score.py). Everything is synthesised except the piano (Salamander Grand, Alexander Holm, CC BY 3.0).
"""
import importlib.util, math, os, sys, time
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); sp = importlib.util.spec_from_file_location("kit", HERE + "/../../documentary/audio/score.py"); K = importlib.util.module_from_spec(sp); sp.loader.exec_module(K)
from importlib import import_module
b, e, w, pad, chain, piano, toll, swell, bed, put, pan, env, slow, filt, noise, db, bus, SR, TL, WORK, thump = (getattr(K, k) for k in "b e w pad chain piano toll swell bed put pan env slow filt noise db bus SR TL WORK thump".split())
R = np.random.default_rng(21); END = TL["story_end"]; TOT = TL["total"]
# ------------------------------------------------------------------ harmony
Em, C, G, D, Am, Bm, Cl, Ga, Es, F = [40, 52, 59, 62, 66], [36, 48, 55, 59, 64], [43, 50, 55, 59, 62], [42, 50, 57, 62], [33, 45, 52, 59, 60], [35, 47, 54, 57, 62], [36, 48, 55, 59, 66], [31, 43, 50, 57, 59], [40, 47, 52, 57, 59], [41, 48, 52, 57, 59]
M1 = [(0, 64, .46), (1, 71, .44), (2, 69, .40), (3.4, 66, .42), (4.4, 67, .44)]; M2 = [(0, 64, .44), (1, 74, .44), (2, 71, .40), (3.4, 67, .40), (4.4, 69, .42)]; M3 = [(0, 67, .46), (1, 74, .46), (2, 71, .42), (3.4, 69, .42), (4.4, 67, .46)]
def theme(t, sp_=.9, seq=M1, g=0.0, up=0, low=None, wet=.6, dark=2100):
    for o, m, v in seq: piano(t + o * sp_, m + up, v + R.normal(0, .015), g, wet, dark, p=(m + up - 66) / 50)
    if low: piano(t + .02, low, .46, g - 1, wet); piano(t + .05, low + 12, .34, g - 2, wet)
def ost(t0, t1, chords, step=.42, g=-5.0, v=.34, hi=False):
    """A rocking figure, very soft; the only thing in the score that keeps time."""
    n = int((t1 - t0) / step); d = (t1 - t0) / len(chords)
    for i in range(n):
        t = t0 + i * step; c = chords[min(len(chords) - 1, int((t - t0) / d))]; n_ = sorted(set(m if m > 50 else m + 12 for m in c)); s = n_ + n_[-2:0:-1]; k = i / max(1, n - 1); a = math.sin(math.pi * min(1, max(.02, k))) ** .5; piano(t + R.normal(0, .008), s[i % len(s)] + (12 if hi else 0), v * (.7 + .3 * a) + R.normal(0, .02), g - 6 * (1 - a), .7, 1700, p=.5 * math.sin(i * .7))

def compose():
    # this evening
    pad(.3, b("p1", 9), [40, 47], "low", -24, a=4, r=5); w0 = w("p1", "windows", .2)
    for r, m in zip((0, 2, 5, 9, 14, 20, 27, 36, 47, 60), (71, 76, 69, 74, 79, 67, 71, 76, 62, 74)): piano(w0 + .30 * r ** .78, m, .36, -1, .8, 2600, p=R.uniform(-.7, .7))
    chain(b("p1", 8), b("p3", -.5), [Em, C, G], "warm", -23); theme(e("p1", .5), .62, M1[:3]); theme(e("p2", .3), .7, M1); chain(b("p3", -1), e("p4", 1.0), [Am, Cl, Es], "warm", -23.5); pad(b("p3", 3), e("p3"), [71, 76], "glass", -33)
    z = e("p4"); swell(z + 2.4, 64, -24, 4); toll(z + 2.5, 28, -15); chain(z + 2.2, z + 11.5, [C, G], "warm", -18.5, ov=4); pad(z + 2.6, z + 11, [64, 71, 76], "choir", -27, a=3, r=5); theme(z + 3.2, .95, M1, 2.5, 0, 36, .75, 2600)
    # ten, a hundred
    chain(b("p5"), b("p7"), [G, D, Em, C], "warm", -23); theme(e("p5", .1), .8, M3[:3]); theme(e("p6", .2), .85, M2[:3]); chain(b("p7"), b("p8", -1), [Am, D, G], "warm", -22.5); theme(e("p7", .7), 1.0, M1, .5, low=43)
    # a thousand: the lights go out, and the trees come
    pad(b("p8", -1), e("p8", 1), [40, 47, 52], "low", -21, a=2.5); pad(b("p8", 3), b("p9", 1), [55, 59, 62], "warm", -28); theme(w("p8", "terrible", .8), 1.1, M1[:3], -2); pad(b("p9"), b("p10"), [38, 45, 50], "low", -23); pad(w("p9", "first", -.4), w("p9", "second"), [74, 76, 81], "glass", -30, a=2.5, r=3); piano(w("p9", "nesting"), 71, .4); piano(w("p9", "nesting") + .5, 76, .36)
    t0 = b("p10"); chain(t0, e("p10", 1.5), [Am, C, Em, D, Cl], "warm", -22); ost(w("p10", "root", -.2), w("p10", "One", -.3), [Am, C, Em, D], .46, -7); q = w("p10", "towers")
    for i, m in enumerate((28, 31, 24)): toll(q - .8 + i * 1.5, m, -17 - i)
    chain(b("p11"), b("p12", -1), [C, G, Am, Cl], "warm", -21.5); theme(w("p11", "floor", .3), 1.2, M2[:3]); theme(e("p11", .5), 1.05, M1, 1, low=36, wet=.7); pad(b("p11", 4), e("p11", 4), [64, 67, 71], "choir", -31)
    # ten thousand
    pad(b("p12", -2), b("p13"), [40, 47, 52, 59], "bow", -25, a=4); pad(w("p12", "cathedral", -.4), w("p12", "faces", 1), [52, 59, 64, 67, 71], "choir", -26, a=2, r=4); toll(w("p12", "stone", -.2), 28, -20); piano(w("p12", "half"), 64, .4); piano(w("p12", "half") + 1.1, 66, .36)
    chain(b("p13"), b("p14"), [Es, Am, D, G], "warm", -22.5); ost(w("p13", "wobbles", -.2), w("p13", "There", -.3), [Es, Am, D], .56, -8); theme(e("p13", .1), 1.2, M3[:3])
    z = b("p14"); chain(z, e("p14", 5.5), [C, G, D, G], "warm", -20); pad(z + .5, e("p14", 5), [67, 71, 74], "choir", -27, a=4, r=6); theme(e("p14", .3), 1.15, M3, 2, low=43, wet=.7, dark=2400)
    # a hundred thousand: stars, ice, a lake
    chain(b("p15"), b("p16"), [Em, Bm, Es], "warm", -24); pad(b("p15"), e("p15", 2), [76, 83], "glass", -32, a=4)
    for i, m in enumerate((64, 71, 69, 66, 67, 74, 76)): piano(w("p15", "Plough", -1.8) + i * .75, m, .38, -1, .8, 2700, p=-.6 + .2 * i)
    pad(b("p16", -.5), b("p17", 1), [28, 40, 47], "low", -19, a=4); chain(b("p16", 2), b("p17"), [[40, 47, 55, 58], [38, 45, 53, 57], [36, 43, 55, 58]], "bow", -24); theme(e("p16", -.2), 1.4, M1[:2], -1); q = w("p17", "melts", -.6); pad(b("p17"), q, [35, 47, 54], "bow", -26); chain(q, e("p17", 5), [Cl, G, Cl], "warm", -21); pad(q + 1, e("p17", 4), [71, 78], "glass", -30, a=4); theme(w("p17", "blue", .3), 1.0, M2[:3]); theme(e("p17", .4), 1.35, M1[:4], 1)
    # a million
    pad(b("p18", -1.5), b("p19", .5), [28, 35], "low", -21, a=5); pad(b("p18", 2), e("p18", 2), [71, 74, 79], "glass", -32, a=4); theme(w("p18", "Moon"), 1.7, M1[:3], -1); chain(b("p19"), b("p20"), [Em, Am, D, Es], "warm", -23.5)
    for i in range(7): piano(w("p19", "star") + 2.6 * i, 83 if i % 2 else 76, .30 + .03 * min(i, 4), -2, .9, 2600, p=-.6 + .2 * i)
    chain(b("p20"), b("p21", -1), [Am, F, C], "warm", -23.5); theme(e("p20", .5), 1.5, M2[:4], .5, low=36)
    # ten million: the loveliest
    pad(b("p21", -1), w("p21", "extinction"), [35, 47, 50, 54], "bow", -25, a=4); toll(w("p21", "extinction", -.5), 23, -16); pad(w("p21", "extinction"), w("p21", "heals"), [28, 40], "low", -21, a=2)
    q = w("p21", "heals", -1.2); z = e("p22", 9.5); L = [C, G, D, Em]; n = 4; chain(q, z, (L * 3)[:10] + [C, G], "warm", -19.5, ov=5); pad(e("p21"), z, [64, 67, 71, 74], "choir", -26.5, a=7, r=8); pad(e("p21", 2), z - 2, [76, 79, 83], "glass", -31, a=6, r=7); pad(q, e("p22"), [48, 55, 59], "bow", -28, a=8, r=8)
    ost(q + 2, e("p22", 1), (L * 3)[:10], .40, -4.5, .37); ost(e("p21", .6), e("p22", 7), (L * 3)[2:], .40, -11, .30, True); theme(e("p21", .7), 1.15, M3, 3.5, low=43, dark=2800); theme(w("p22", "isn't", .2), 1.0, M3[:3], .5); theme(e("p22", .5), 1.2, M1, 3.5, 0, 36, .7, 2800); theme(e("p22", 6.2), 1.1, M3[2:], 2)
    # a hundred million
    chain(b("p23"), b("p25", -1), [Em, C, Am, Es], "warm", -23); theme(e("p23", 0), 1.6, M1[:2]); toll(w("p24", "mountain"), 24, -17); toll(w("p24", "beach"), 28, -19); piano(w("p24", "line"), 76, .42, 0, .9); piano(w("p24", "line") + .05, 64, .36); theme(e("p24", .3), 1.7, M1[:4], .5, low=33)
    # two hundred and fifty million
    chain(b("p25", -1), b("p26"), [[28, 40, 47, 52], [33, 45, 52, 57], [28, 40, 47, 55]], "bow", -21.5); [toll(w("p25", x), m, -17) for x, m in (("land", 28), ("coast", 31), ("ocean", 24))]; chain(b("p26"), b("p27"), [[40, 47, 53, 57], [38, 47, 53, 60], [40, 47, 52]], "bow", -24); pad(b("p26"), b("p27"), [28, 35], "low", -22)
    chain(b("p27", -1), e("p27", 6), [Am, F, C, G, Cl], "warm", -21); pad(w("p27", "night"), e("p27", 5), [71, 76, 81], "glass", -30, a=4, r=5); theme(w("p27", "small", .6), .62, M1[:3], -3, 12); theme(e("p27", .5), 1.8, M2[:4], 1, low=36)
    # six hundred million: the Moon
    chain(b("p28"), w("p28", "So"), [Es, Bm, Am], "warm", -24)
    for i in range(6): piano(b("p28", .3) + i * (1.5 + .16 * i), (71, 67, 64)[i % 3], .36 - .015 * i, -1, .85, 2000, p=(-.5, 0, .5)[i % 3])
    q = w("p28", "last", .2, 1); swell(q, 71, -23, 4); pad(q - .5, w("p28", "After"), [40, 52, 59, 64, 71], "choir", -24, a=2.5, r=3); pad(q - .5, w("p28", "After"), Em, "warm", -21, a=2.5, r=3); pad(w("p28", "After"), e("p28", 5), [38, 45, 52, 59], "warm", -24); theme(e("p28", .4), 1.9, M1[:2], 0)
    # a billion
    chain(b("p29"), b("p30"), [G, Bm, Em], "warm", -23.5); chain(b("p30"), e("p30", 2.5), [Am, [38, 45, 53, 57], [36, 43, 52, 57], [33, 45, 52]], "warm", -23.5)
    for x, m in (("forests", 71), ("grass", 67), ("green", 64)): piano(w("p30", x), m, .42, 0, .8); piano(w("p30", x) + .03, m - 24, .34, -2, .8)
    piano(w("p30", "shade", .6), 83, .34, 0, .95, 3000); chain(b("p31"), b("p32"), [[40, 47, 54, 59], [36, 47, 54, 58], [41, 47, 52, 58]], "warm", -23); pad(w("p31", "orange", -2), b("p32", 1), [70, 76], "glass", -31, a=4)
    q = w("p32", "goes"); chain(b("p32"), e("p32", 4.5), [Es, Am, C, D, G], "warm", -20.5); pad(q, e("p32", 4), [62, 67, 71, 74], "choir", -26, a=6, r=6); pad(w("p32", "while"), e("p32", 4), [79, 83], "glass", -31, a=4, r=5); theme(e("p32", -.2), 1.5, M3, 2.5, low=31, dark=2600)
    pad(b("p33", -1), b("p34"), [40, 47], "low", -22.5, a=4); pad(b("p33"), e("p33", 2), [59, 64, 66], "bow", -30, a=5); theme(e("p33", .2), 1.9, M1[:2], 0); pad(b("p34"), e("p34", 3), [33, 45, 52], "warm", -25)
    for i in range(6): piano(w("p34", "life") + i * (1.9 + .35 * i), (57, 64, 60, 57, 64, 57)[i], .40 - .025 * i, -1, .85, 1500)
    # five billion: another galaxy, then the Sun
    chain(b("p35", -2), e("p35", 3), [Em, Cl, Am, Em], "warm", -21.5); pad(b("p35"), e("p35", 2), [64, 71, 74, 78], "choir", -28, a=5, r=6); ost(w("p35", "another"), w("p35", "wouldn't"), [Em, Cl, Am], .62, -8, .33, True); theme(e("p35", .3), 2.1, M1[:2])
    q0, q1 = b("p36"), e("p36", 2.4); pad(q0 - 1, w("p36", "swells", -.2), [28, 40, 47], "low", -20, a=4); q = w("p36", "swells", -.6); pad(q, q1, [28, 40, 47, 52, 55], "bow", -18, a=q1 - q - 2, r=3); pad(q, q1, [59, 64, 66, 71], "choir", -23.5, a=q1 - q - 2, r=3); swell(q1 - .6, 64, -19, 6)
    pad(b("p37", -1), b("p38"), [28, 35, 40], "low", -20, a=2, r=5); [toll(w("p37", x), m, -14.5) for x, m in (("Mercury", 28), ("Venus", 26))]; toll(w("p37", "doesn't"), 24, -12.5); pad(b("p37", 2), e("p37", 2), [55, 59, 62], "warm", -28)
    z0, z1 = b("p38", -1), e("p38", 5.0); P = [Em, C, G, D, Am, Em, C, D]; chain(z0, z1, P, "warm", -18.5, ov=4); pad(z0 + 4, z1 + 1.5, [64, 67, 71, 76], "choir", -24, a=z1 - z0 - 6, r=2.5); pad(z0 + 6, z1 + 1.5, [40, 52, 59], "bow", -23, a=z1 - z0 - 8, r=2.5); ost(z0 + 1, z1 - .5, P, .40, -3.5, .40); theme(w("p38", "part", -.2, 1), 1.0, M3, 4, low=43, dark=3000); theme(e("p38", .6), .95, M1, 4.5, 0, 36, .7, 3000); toll(z1 + 1.0, 28, -12)
    # after: hardly anything
    piano(e("p39", .5), 64, .38, 0, .95); piano(e("p39", 1.9), 71, .34, 0, .95); pad(b("p39", -3), b("p40", 1), [40], "low", -26, a=4); pad(b("p40", -1), b("p41"), [76, 83, 88], "glass", -29.5, a=5, r=6); chain(b("p40"), b("p41"), [[40, 47, 54], [36, 47, 52]], "warm", -26); theme(w("p40", "slide"), 2.4, M1[:4], -1)
    q0, q1 = b("p41"), e("p41", 2.1); pad(q0 - 1, q1, [40, 47, 55], "bow", -28, a=5, r=4); t = q0 + 2; gap = 1.7
    for m in (71, 69, 66, 67, 64, 71, 69, 66, 64): 
        if t < q1 - 1: piano(t, m, .38, -1, .95, 1900); t += gap; gap *= 1.17
    pad(b("p42", -1), w("p42", "small"), [28, 35], "low", -20, a=5, r=3); pad(w("p42", "leak"), w("p42", "small"), [52, 58], "bow", -33, a=4); f_ = w("p42", "flash", -.1); swell(f_, 76, -20, 5); piano(f_, 88, .5, 3, 1.0, 5000); piano(f_ + .02, 76, .46, 2, 1.0, 4000); toll(f_, 28, -15); pad(f_, e("p42", 6), [76, 83], "glass", -26, a=.2, r=8); pad(e("p42", 1), b("p43", 2), [40], "low", -27, a=4)
    # the line, and the first point on it
    pad(b("p43", -1), w("p43", "All", 0, 1), [52, 59], "warm", -28, a=4); q = w("p43", "flash", -.6); chain(w("p43", "All", -1, 1), e("p44", 4.5), [Am, C, D, G, C, G], "warm", -20, ov=5); pad(q, e("p44", 4), [64, 67, 71, 74], "choir", -26.5, a=4, r=6); ost(w("p43", "All", 0, 1), e("p44", 1), [Am, C, D, G, C], .42, -5, .35); theme(e("p43", -.1), .9, M3, 2, low=43); theme(e("p44", .4), .9, M1, 3, 0, 36, .7, 2700)
    # and back, at the first speed
    chain(b("p45"), b("p47", -1), [Em, C, G], "warm", -23.5); w0 = w("p45", "windows", .2)
    for r, m in zip((0, 2, 5, 9, 14, 20, 27, 36), (71, 76, 69, 74, 79, 67, 71, 76)): piano(w0 + .30 * r ** .78, m, .36, -1, .8, 2600, p=R.uniform(-.7, .7))
    theme(e("p46", .4), .8, M2[:4], 0); z = e("p47"); chain(b("p47"), END + 1, [C, G], "warm", -20.5, ov=4); pad(z, END + 1, [62, 67, 71], "choir", -28.5, a=4, r=5); theme(z + .7, .9, M3, 2.5, low=43, dark=2600)
    # a thread through the short pauses, so that he never stops over nothing
    for p, q in (("p5", "p6"), ("p8", "p9"), ("p9", "p10"), ("p12", "p13"), ("p15", "p16"), ("p16", "p17"), ("p18", "p19"), ("p25", "p26"), ("p26", "p27"), ("p29", "p30"), ("p30", "p31"), ("p31", "p32"), ("p33", "p34"), ("p37", "p38"), ("p39", "p40")): pad(e(p, -2.2), b(q, 1.6), [40, 52, 59, 64], "warm", -22.5, a=2.0, r=2.6)
    chain(END - 1, TOT - .4, [C, G, D, G], "warm", -21.5); theme(END + 1.2, .85, M1, 2, low=36); theme(END + 7.0, .95, M3, 1.5, low=43)

# ================================================================== the world outside
def crickets(t0, t1, g=-40, f=4300, seed=1):
    r = np.random.default_rng(seed)
    for k in range(5):
        t = t0 + r.uniform(0, 1.2); p = r.uniform(-.8, .8); f1 = f * r.uniform(.9, 1.12); per = r.uniform(.75, 1.3)
        while t < t1:
            n = int(.30 * SR); q = np.arange(n) / SR; x = np.sin(2 * math.pi * f1 * q) * np.clip(np.sin(2 * math.pi * 15 * q), 0, 1) ** 2 * env(n, .04, .08) * .1; a = min(1, (t - t0) / 2, (t1 - t) / 2); put("fxdry", t, pan(x, p), db(g - 4 * r.random()) * 6 * max(a, 0)); t += per * r.uniform(.9, 1.15)
def birds(t0, t1, dens=1.2, g=-34, lo=1700, hi=4200, odd=0.0, seed=3, wet=.6):
    """Short glides of sound. odd > 0 makes them slower and stranger: nobody knows what sings in ten million years."""
    r = np.random.default_rng(seed)
    for _ in range(int((t1 - t0) * dens)):
        t = r.uniform(t0, t1 - .5); f0 = r.uniform(lo, hi) * (1 - .55 * odd * r.random()); p = r.uniform(-.9, .9); gg = g - 9 * r.random(); f1 = f0
        for j in range(r.integers(1, 5)):
            l = r.uniform(.06, .17) * (1 + 3.2 * odd * r.random()); n = int(l * SR); q = np.linspace(0, 1, n); f_ = f1 * (1 + r.uniform(-.22, .26) * q + (.03 + .06 * odd) * np.sin(2 * math.pi * r.uniform(1, 6) * q)); x = np.sin(2 * math.pi * np.cumsum(f_) / SR) * env(n, l * .3, l * .5) * .1; x += .25 * np.sin(4 * math.pi * np.cumsum(f_) / SR) * env(n, l * .3, l * .5) * .1 * odd; y = pan(x, p); put("fxdry", t, y, db(gg) * (1 - wet) * 5); put("fxwet", t, y, db(gg) * wet * 5); t += l + r.uniform(.03, .12) * (1 + 2 * odd); f1 = f0 * r.uniform(.8, 1.25)
def drips(t0, t1, dens=1.0, g=-28, seed=5):
    r = np.random.default_rng(seed)
    for _ in range(int((t1 - t0) * dens)): t = r.uniform(t0, t1); n = int(.10 * SR); q = np.arange(n) / SR; f = r.uniform(700, 1700); x = np.sin(2 * math.pi * (f * q + f * 2.2 * q ** 2)) * np.exp(-q / .018) * .1; put("fxwet", t, pan(x, r.uniform(-.8, .8)), db(g - 8 * r.random()) * 6)
def waves(t0, t1, g=-30, per=6.5, seed=7):
    r = np.random.default_rng(seed); t = t0 - 2
    while t < t1:
        n = int(per * 1.25 * SR); q = np.linspace(0, 1, n); x = filt(noise(n, int(t * 10) % 997 + 3, 1.0), "lowpass", 2400, 1); x = filt(x, "highpass", 120, 1); x *= np.where(q < .42, (q / .42) ** 2.2, np.exp(-(q - .42) * 4.2)) * .1; a = min(1, max(0, (t + per - t0) / 3), max(0, (t1 - t) / 3)); put("fxdry", max(t, 0), x, db(g) * a * 1.6); put("fxwet", max(t, 0), x, db(g) * a * .5); t += per * r.uniform(.8, 1.1)
def rainfall(t0, t1, g=-33, seed=11):
    bed(t0, t1, 900, 7500, g, 2, 2, seed=seed, color=.3, gust=(3, .75, 1)); r = np.random.default_rng(seed)
    for _ in range(int((t1 - t0) * 26)): t = r.uniform(t0, t1); n = int(.02 * SR); x = filt(r.normal(0, 1, n), "bandpass", (1800, 6500), 1) * np.exp(-np.arange(n) / SR / .003); put("fxdry", t, pan(x, r.uniform(-1, 1)), db(g - 6 - 8 * r.random()) * 1.6)
def rumble(t0, t1, g=-22, lo=26, hi=90, a=2, r=3, seed=13): bed(t0, t1, lo, hi, g, a, r, seed=seed, color=1.4, gust=(1.4, .45, 1), wet=.35)
def cracks(t0, t1, n=7, g=-24, seed=17, hi=2600):
    r = np.random.default_rng(seed)
    for _ in range(n): t = r.uniform(t0, t1); l = int(r.uniform(.25, .9) * SR); q = np.arange(l) / SR; x = filt(r.normal(0, 1, l), "bandpass", (110, hi * r.uniform(.3, 1)), 1) * (np.exp(-q / .02) + .22 * np.exp(-q / .20)); put("fxwet", t, pan(x, r.uniform(-.8, .8)), db(g - 8 * r.random()) * 1.2); put("fxdry", t, pan(x, 0), db(g - 8) * .5)
def thunder(t, g=-22, seed=19): n = int(6 * SR); q = np.arange(n) / SR; x = filt(noise(n, seed, 1.5), "lowpass", 160, 2) * (np.exp(-q / 1.5) * (1 - np.exp(-q / .10))) * (.6 + .4 * np.sin(q * 5 + np.sin(q * 3))); put("fxwet", t, x, db(g) * 1.1); put("fxdry", t, x, db(g) * .5)
wind = lambda t0, t1, g=-33, lo=170, hi=950, seed=1, a=2.5, r=2.5: bed(t0, t1, lo, hi, g, a, r, seed=seed, gust=(3.2, .25, 1.0), wet=.25)

def world():
    bed(0, TOT, 60, 4200, -46, 3, 4, seed=90, color=1.3, gust=(9, .8, 1.0), wet=0)
    # evening, and the city across the river
    wind(0, b("p3", 1), -36, 200, 1300, 2); crickets(.8, b("p3"), -41); bed(b("p1", 6), b("p3"), 70, 420, -38, 4, 3, seed=3, color=1.3, gust=(5, .7, 1)); bed(w("p3", "rocks", -.6), w("p3", "light"), 200, 1200, -42, 1, 1, seed=4); z = e("p4"); wind(z, b("p5"), -37, 170, 1000, 5); crickets(z + 1, b("p5"), -43)
    birds(b("p5"), b("p6"), 2.2, -35); wind(b("p5"), b("p7"), -38, 220, 1500, 6); bed(w("p6", "There"), b("p7"), 80, 700, -40, 2, 2, seed=7); wind(b("p7"), b("p8"), -38, seed=8); q = w("p7", "halfway"); waves(q - 1, e("p7", 2), -36, 5)
    # a thousand
    q = b("p8", -1); bed(q - 2, q + 3, 70, 420, -36, 2, 4, seed=9, color=1.3); wind(q + 2, b("p9"), -36, 140, 800, 10); q0, q1 = b("p9", -.5), w("p9", "first"); drips(q0, q1 + 1, 2.2, -27); bed(q0, q1 + .5, 60, 420, -31, 1.5, 1.5, seed=11, color=1.4, wet=.7); q2 = w("p9", "second", -.4); cracks(q1, q2, 14, -33, 21, 6000); wind(q1, q2, -36, 500, 2600, 12); birds(q2, b("p10"), 1.6, -36, seed=13); wind(q2, b("p10"), -37, seed=14)
    q = w("p10", "Steel"); rainfall(b("p10", -.4), q, -36); cracks(w("p10", "leans"), w("p10", "leans") + 2, 5, -27, 23, 900); cracks(q + .6, q + 4, 8, -28, 24, 1800); z = w("p10", "One", -.8); rumble(z, e("p10", 2.4), -17, 26, 110, 2, 3); cracks(z, e("p10", 1), 10, -27, 25, 700); wind(b("p11", -.5), b("p12"), -31, 260, 2400, 15); birds(b("p11"), e("p11", 4), .5, -39, seed=26)
    # ten thousand
    q = w("p12", "dam", -.7); bed(q, w("p12", "cathedral", .3), 90, 2600, -29, .8, 1.5, seed=27, color=.8, gust=(1.0, .85, 1)); birds(w("p12", "cathedral"), w("p12", "faces"), 2.0, -35, wet=.85, seed=28); wind(w("p12", "faces", -.4), b("p13", .5), -34, seed=29); wind(b("p13"), w("p13", "Earth"), -31, 300, 1700, 30); q = w("p13", "rains"); rainfall(q - 1, w("p13", "There", 1), -39, 31); thunder(q + .6, -20); thunder(w("p13", "hippos", 1.5), -24, 32); birds(w("p13", "There"), e("p14", 4), 1.8, -36, 900, 3200, seed=33); wind(b("p14"), e("p14", 5), -35, 260, 1900, 34); crickets(b("p14"), e("p14", 4), -46, 5200, 35)
    # stars, ice, a lake
    crickets(b("p15"), b("p16"), -42, 3900, 36); wind(b("p15"), b("p16"), -39, seed=37); wind(b("p16", -.6), b("p17", .5), -27, 210, 1500, 38); rumble(b("p16", 2), b("p17", 1), -20, 24, 75, 4, 3, 39); cracks(b("p16", 3), e("p16", 1), 9, -25, 40, 1500); q = w("p17", "melts", -.8); rumble(b("p17"), q, -18, 26, 130, 1, 2, 41); drips(b("p17"), q + 2, 2.6, -29, 42); waves(q + 1, b("p18", -1), -37, 4.2, 43); birds(q + 3, e("p17", 3), .5, -40, seed=44)
    # a million
    wind(b("p19"), b("p21"), -34, 240, 1700, 45); crickets(b("p19", 1), b("p20", 1), -44, 3300, 46); birds(b("p20"), e("p20", 3), .8, -36, 700, 1600, .5, 47)
    # ten million: it is full of voices
    wind(b("p21", -.5), w("p21", "heals"), -36, seed=48); q = w("p21", "heals"); z = b("p23"); birds(q, z - 1, 3.4, -33, 900, 3600, 1.0, 49, .75); birds(e("p21"), z - 2, 1.6, -35, 380, 1100, .9, 50, .85); crickets(w("p22", "just"), e("p22", 1), -42, 2600, 51); bed(e("p22", -.5), z - 1, 110, 2600, -33, 2, 2.5, seed=52, color=.9, gust=(2, .8, 1)); drips(e("p21"), e("p22"), 1.0, -34, 53); wind(q, z, -38, 300, 2200, 54)
    # a hundred million
    q = w("p24", "mountain"); wind(b("p23"), q + 3, -33, seed=55); rumble(q - 2, q + 3, -19, 24, 90, 2, 3, 56); waves(w("p24", "beach", -1), b("p25"), -30, 6.5, 57); birds(w("p24", "line"), e("p24", 3), .5, -39, 1200, 2200, .3, 58); cracks(w("p24", "Rust"), e("p24"), 5, -34, 59, 3000)
    # the desert
    rumble(b("p25"), e("p25", 2), -20, 22, 70, 3, 3, 60); wind(b("p26", -1), w("p27", "night"), -26, 260, 2100, 61); q = w("p26", "volcanoes"); rumble(q - 1, b("p27"), -17, 26, 120, 2, 3, 62); wind(w("p27", "night"), b("p28"), -40, 160, 700, 63)
    waves(w("p28", "So"), b("p29", 1), -36, 7.5, 64); wind(b("p28"), b("p29"), -39, seed=65); wind(b("p29", 5), b("p31"), -30, 320, 2600, 66); crickets(w("p30", "forests"), w("p30", "last"), -46, 6100, 67); waves(b("p31"), w("p32", "while"), -35, 8, 68); q = w("p32", "goes"); bed(q - 1, e("p32", 4), 200, 3800, -31, 4, 4, seed=69, color=.7, gust=(4, .7, 1), wet=.5); wind(b("p33", -1), b("p34"), -31, 220, 1500, 70); drips(b("p34"), e("p34", 3), 1.3, -29, 71); bed(b("p34"), e("p34", 4), 50, 300, -34, 2, 3, seed=72, color=1.4, wet=.7)
    # space has no sound; what is heard is closer to pressure
    rumble(b("p35"), e("p35", 3), -25, 22, 60, 4, 4, 73); q = w("p36", "swells", -1); rumble(b("p36"), q, -26, 24, 70, 3, 2, 74); rumble(q, e("p36", 2.6), -13, 24, 150, e("p36") - q, 3, 75); bed(w("p36", "half", 0, 1), e("p36", 2.4), 150, 1800, -28, 5, 2.5, seed=76, color=1.0, gust=(1.2, .7, 1)); rumble(b("p37"), e("p37", 2), -20, 24, 90, 1.5, 3, 77); [thump(w("p37", x, .2), -15, 38, .5, 0) for x in ("Mercury", "Venus", "doesn't")]
    z = e("p38", 5.4); wind(b("p38"), z - 4, -32, seed=78); rumble(b("p38", 5), z, -14, 24, 160, z - b("p38", 6), 1.2, 79); wind(z + 1, b("p42"), -42, 120, 500, 80); q = e("p41", 2.1); n = int(.05 * SR); x = filt(R.normal(0, 1, n), "bandpass", (700, 3000), 1) * np.exp(-np.arange(n) / SR / .004); put("fxdry", q, pan(x, .1), db(-17)); put("fxwet", q, pan(x, .1), db(-24)); wind(w("p41", "dramatic", -.6), b("p42"), -35, seed=81)
    rumble(b("p42"), w("p42", "small"), -21, 22, 60, 4, 2, 82); bed(w("p42", "flash", -.1), w("p42", "flash", 5), 300, 6000, -34, .05, 4.5, seed=83, color=.6, wet=.9); wind(b("p43"), w("p43", "All", 0, 1), -44, seed=84)
    # and the hill again
    q = w("p44", "late", -2); bed(q, b("p45", 1), 80, 900, -34, 2.5, 3, seed=85, color=1.2, gust=(4, .8, 1)); wind(b("p45", -1), TOT - 2, -35, 200, 1300, 86, 3, 8); crickets(b("p45", -.5), TOT - 4, -40.5, seed=87); bed(b("p45", -1), END, 70, 420, -37, 3, 6, seed=88, color=1.3, gust=(5, .7, 1))

if __name__ == "__main__":
    t = time.time(); compose(); print("music", round(time.time() - t), "s", flush=True); world(); print("world", round(time.time() - t), "s", flush=True)
    m = bus["dry"] + K.space(bus["wet"], 8.0, 5) * .85; bus["dry"] = bus["wet"] = None; m = np.stack([filt(c, "highpass", 28, 2) for c in m]); sf.write(f"{WORK}/music.wav", m.T, SR, subtype="FLOAT"); del m
    x = bus["fxdry"] + K.space(bus["fxwet"], 4.5, 8) * .8; sf.write(f"{WORK}/sfx.wav", x.T, SR, subtype="FLOAT"); print("done", round(time.time() - t), "s")
