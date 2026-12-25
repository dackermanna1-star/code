"""The score. Cues are written against the narration timeline and rendered in parallel, one file each.
The theme is eight bars long and wants to land on D. It never does. Notes that belong to the vision arrive backwards first."""
import json, math, os, random, sys
from concurrent.futures import ProcessPoolExecutor
from synth import *
OUT = "build/cues"
TL = json.load(open("build/timeline.json")); BT = TL["beats"]; END = TL["duration"]
def B(i): return BT[i]["start"]
def E(i): return BT[i]["end"]
def _k(s): return "".join(q for q in s.lower() if q.isalnum())
def Wd(i, w, n=0): return [q for q in BT[i]["words"] if _k(q[0]) == _k(w)][n][1]

V = {"Dm9": (38, 45, 53, 60, 64), "Bb": (34, 46, 53, 57, 62), "F/A": (33, 45, 53, 60, 67), "Gm9": (43, 50, 58, 65, 69), "C": (36, 43, 52, 62, 67), "Asus": (33, 45, 52, 62, 67), "F": (41, 48, 57, 64, 67),
     "Eb": (39, 46, 55, 62, 69), "Dm": (38, 45, 57, 62, 65), "Bb/D": (38, 46, 53, 58, 65), "A": (33, 45, 52, 61, 67), "Em7b5": (40, 46, 55, 62, 67), "Dsus": (38, 45, 55, 62, 64), "Am": (45, 52, 57, 64, 72)}
THEME = [[(0, 69, 2), (2, 72, 1), (3, 74, 1)], [(0, 77, 1.5), (1.5, 76, 2.5)], [(0, 74, 1), (1, 72, 1), (2, 69, 2)], [(0, 70, 1.5), (1.5, 69, 2.5)],
         [(0, 69, 2), (2, 72, 1), (3, 74, 1)], [(0, 77, 1.5), (1.5, 79, .5), (2, 81, 2)], [(0, 79, 1), (1, 77, 1), (2, 76, 2)], [(0, 74, 4)]]
THARM = ["Dm9", "Bb", "F/A", "Gm9", "Bb", "F/A", "C", "Dm9"]

class Cue:
    def __init__(s, name, t0, t1, tail=8.0, seed=1):
        s.name, s.t0, s.D = name, t0, t1 - t0; s.dry, s.wet = Bus(s.D + tail), Bus(s.D + tail); s.r = random.Random(seed); s.I = {}
    def i(s, n):
        if n not in s.I: s.I[n] = globals()[n]()
        return s.I[n]
    def put(s, y, t, g=1.0, p=0.0, send=.5): s.dry.add(y, t, g * (1 - .35 * send), p); s.wet.add(y, t, g * send, p * .6)
    def pno(s, m, t, v=.5, dur=7.0, p=None, send=.55, lay=None, soft=None, pre=0.0, human=.018):
        """felt piano. pre: a swell of the same note, played backwards, that arrives before it"""
        t += s.r.gauss(0, human); y = s.i("piano").note(m, lay or ("pp" if v < .62 else "mf"))[:int(dur * SR)]; y = lowpass(y, soft or (900 + 3300 * v)) * env(len(y), .001, min(2.2, dur * .5)); p = clampf((m - 62) / 40, -.45, .45) if p is None else p
        s.put(y, t, v * 1.05, p, send)
        if pre > 0: n = int(2.6 * SR); z = lowpass(y[:n], 1500)[::-1].copy(); z *= (np.linspace(0, 1, len(z)) ** 2.2)[:, None]; z[-int(.05 * SR):] *= np.linspace(1, 0, int(.05 * SR))[:, None]; s.put(z.astype("float32"), t - len(z) / SR, v * pre, -p, 1.0)
    def bow(s, inst, m, t, dur, g=.3, a=1.8, r=2.5, lay=None, lp=2600, p=0.0, send=.6): s.put(lowpass(sustain(s.i(inst).note(m, lay), dur, a, r), lp), t, g, p, send)
    def pad(s, m, t, dur, g=.4, a=4, r=5, bright=800, send=.6): s.put(pad(m, dur, a, r, bright, seed=s.r.randint(0, 999)), t, g, 0, send)
    def harm(s, seq, bar, t0=0, t1=None, pads=.35, strs=0.0, low=.3, bright=700, over=2.5, lay="v1", grow=None, lp=2200):
        """slow chords, overlapping"""
        t, k = t0, 0; t1 = s.D if t1 is None else t1
        while t < t1 - .5:
            ch = V[seq[k % len(seq)]]; L = min(bar, t1 - t) + over; u = (t - t0) / max(1, t1 - t0); gg = grow(u) if grow else 1.0
            for j, m in enumerate(ch):
                if pads: s.pad(m, t, L, pads * gg * (.9 if j == 0 else .55), a=min(3.5, L * .4), r=over + 1, bright=bright)
                if strs and j > 0: s.bow("cello" if m < 56 else "viola" if m < 66 else "violins", m, t + s.r.uniform(0, .25), L, strs * gg * .45, a=2.0, r=over, lay=lay, lp=lp, p=(-.5, -.3, .1, .35, .5)[j])
            if low: s.bow("bass", ch[0] if ch[0] >= 30 else ch[0] + 12, t, L, low * gg * .55, a=1.6, r=over, lay="v1", lp=700, send=.35)
            t += bar; k += 1
    def theme(s, t0, bpm, v=.5, bars=range(8), tr=0, pre=.4, inst=None, last=False, octave=0, g=.4, lay=None, lp=3000, lh=0.0, stretch=None):
        b = 60 / bpm; t = t0
        for n, i in enumerate(bars):
            if i == 7 and not last: break
            for (o, m, d) in THEME[i]:
                rub = s.r.uniform(-.02, .05) * b; tt = t + o * b + rub
                if inst: s.bow(inst, m + tr + 12 * octave, tt - .08, d * b + .45, g, a=.28, r=.6, lay=lay, lp=lp, p=.12)
                else: s.pno(m + tr + 12 * octave, tt, v * (1.0 if o == 0 else .84) * s.r.uniform(.92, 1.06), dur=max(4.5, d * b + 3), pre=pre if o == 0 else 0)
            if lh:
                ch = V[THARM[i]]
                for q, m in ((0, ch[0] + (12 if ch[0] < 38 else 0)), (1, ch[1] + (0 if ch[1] > 44 else 12)), (2, ch[2]), (3, ch[3])):
                    if q == 0 or s.r.random() < .72: s.pno(m, t + q * b, lh * (1 if q == 0 else .72), dur=6)
            t += 4 * b
        return t
    def arp(s, seq, bar, div, t0, t1, v=.35, inst="piano", keep=.7, shape=None, octave=0):
        t, k = t0, 0
        while t < t1 - .2:
            ch = V[seq[k % len(seq)]]; pat = [ch[1], ch[2], ch[3], ch[4], ch[3] + 12 if ch[3] < 62 else ch[4], ch[4], ch[3], ch[2]]
            for q in range(div):
                tt = t + q * bar / div
                if tt > t1: break
                if q and s.r.random() > keep: continue
                vv = v * (1.12 if q == 0 else .78 + .2 * s.r.random()) * (shape((tt - t0) / (t1 - t0)) if shape else 1); m = pat[q % len(pat)] + 12 * octave
                if inst == "harp": s.put(lowpass(s.i("harp").note(m)[:4 * SR] * env(min(4 * SR, len(s.i("harp").note(m))), .001, 1.5), 3200), tt + s.r.gauss(0, .012), vv * .9, .3 * (-1) ** q, .6)
                else: s.pno(m, tt, vv, dur=4.5)
            t += bar; k += 1
    def write(s, g=1.0, wet=.9, cut=None, fin=.02):
        h = ir(); w = reverb(highpass(s.wet.x, 110), h); y = s.dry.x + w * wet * .85; n = len(y); f = np.ones(n, "float32"); a = int(fin * SR); f[:a] = np.linspace(0, 1, a)
        if cut is not None: i = int(cut * SR); k = int(.045 * SR); f[i:i + k] *= np.linspace(1, 0, k); f[i + k:] = 0
        y = y * f[:, None] * g; y[-SR:] *= np.linspace(1, 0, SR)[:, None]; os.makedirs(OUT, exist_ok=True); sf.write(f"{OUT}/{s.name}.wav", y, SR, subtype="FLOAT"); json.dump({"t0": s.t0}, open(f"{OUT}/{s.name}.json", "w")); return s.name, round(s.t0, 1), round(s.D, 1), round(float(np.sqrt((y ** 2).mean())), 4)
def clampf(x, a, b): return max(a, min(b, x))

# ------------------------------------------------------------------ cues
def kitchen():
    z = B("c1"); c = Cue("01_kitchen", 0, z + 30.0, tail=1.5, seed=3); q = lambda i: B(i)
    c.pad(38, .5, c.D, .55, a=9, r=1, bright=260); c.pad(45, 6, c.D - 5, .34, a=9, r=1, bright=320)
    for m, t, g in ((69, q("c2"), .16), (76, q("c3"), .15), (77, q("c3") + 5, .13), (81, q("c4"), .12)): c.bow("violins", m, t, c.D - t + .3, g, a=7, r=.3, lp=2400, p=.3 * (-1) ** m, send=.8)
    for m, t in ((69, 2.2), (72, z + 7.4), (74, z + 15.2)): c.pno(m, t, .30, pre=.7)
    n = c.D - 7; t = np.linspace(0, 1, int(7 * SR)); c.put((lowpass(noise(int(7 * SR), 4, 1.4), 900) * (t ** 3)[:, None]).astype("float32"), n, .7, 0, .5)
    return c.write(cut=z + 30.0, wet=.9)

def title():
    t0 = E("c5") + .5; c = Cue("02_title", t0, B("d1") + 13, tail=8, seed=4); c.harm(["Dm9", "Bb", "F/A", "Gm9"], 4.62, 0, c.D, pads=.34, strs=0, low=.26, bright=600); c.theme(.35, 52, .52, range(0, 3), pre=.75, lh=.24); return c.write()

def days():
    t0 = B("d1") + 10; c = Cue("03_days", t0, E("d8") + .5, seed=5); d = B("d4") - t0; e = B("d6") - t0; s1 = ["F", "Dm9", "Bb", "C"]; s2 = ["Gm9", "Bb", "F/A", "Asus"]
    c.harm(s1, 7.2, 0, e, pads=.30, low=.18, bright=850); c.arp(s1, 7.2, 8, 0, e, .33, keep=.55); c.arp(s1, 7.2, 8, d, e, .30, "harp", keep=.4, octave=1); c.harm(s2, 8, e, c.D, pads=.34, strs=.20, low=.25, bright=600); c.arp(s2, 8, 6, e, c.D - 5, .28, keep=.5)
    for m, t, L in ((72, d + 3, 4), (74, d + 7.5, 3), (69, d + 12, 6), (77, e + 4, 4), (76, e + 9, 6)): c.bow("clarinet", m, t, L, .13, a=.7, r=1.4, lp=1700, p=.25)
    return c.write()

def physics():
    t0 = B("p1") - 1; c = Cue("04_physics", t0, E("p8") + 4, seed=6); s = ["Dm9", "Bb", "Eb", "Gm9", "Dsus", "Bb"]; g = lambda u: .75 + .6 * u ** 2
    c.harm(s, 9.5, 0, c.D, pads=.44, strs=.12, low=.24, bright=1100, over=4, grow=g); t = 2.0; r = c.r
    while t < c.D - 6: c.put(bell(r.choice((74, 77, 81, 84, 86, 89)), 7, k=.7), t, .16 * r.uniform(.5, 1), r.uniform(-.7, .7), .95); t += r.uniform(3.0, 7.0)
    for i, m in enumerate((81, 84, 86, 88)): L = 13; c.bow("violins", m, (c.D - 8) * (i + 1) / 5, L, .10, a=5, r=6, lp=3400, p=(-1) ** i * .5, send=.95)
    c.theme(c.D - 16, 54, .34, range(0, 2), pre=.9, octave=0); return c.write()

def test():
    t0 = B("t1") - .3; c = Cue("05_test", t0, E("t17") + 1.5, seed=7); D = c.D; a, b = B("t6") - t0, B("t12") - t0
    c.pad(38, 0, D, .42, a=6, r=4, bright=300); c.pad(50, a, D - a, .26, a=9, r=4, bright=420); t = 0.4; k = 0; bd = lowpass(load(f"{LIB}/VSCO_1_Percussion_drums_bass/bdrum_ppp_1.wav"), 180)
    bd = bd / (np.abs(bd).max() + 1e-9)
    while t < D - 4:
        hush = min(abs(t - (Wd("t9", BT["t9"]["words"][-1][0]) - t0)), 99); 
        if hush > 2.5: c.put(bd, t, .20 + .10 * t / D, 0, .4); c.put(bd, t + .34, .12 + .06 * t / D, 0, .4)
        if k % 4 == 0: c.pno((38, 38, 41, 36)[(k // 4) % 4], t, .34, dur=7, soft=700)
        if k % 4 == 2 and c.r.random() < .75: c.pno(c.r.choice((62, 65, 69, 64)), t + .5, .27, pre=.6)
        t += 2.0; k += 1
    for m, u, L in ((57, .08, 12), (58, .22, 12), (57, .36, 14), (62, .5, 12), (63, .64, 14), (62, .80, 13)): c.bow("clarinet", m, u * D, L, .13, a=3, r=5, lp=1100, p=-.3, send=.8)
    for m, u, L in ((74, .30, 16), (75, .56, 18), (73, .78, 14)): c.bow("violins", m, u * D, L, .085, a=6, r=6, lp=2200, p=.4, send=.9)
    return c.write(g=.95)

def powers():
    t0 = B("w1") - .6; e = E("w8") if "w8" in BT else E("w7"); c = Cue("06_powers", t0, e + 1.5, seed=8); s = ["F", "Bb", "Dm9", "C"]; x = B("w5") - t0; g = lambda u: .7 + .45 * min(1, u * 2.2)
    c.arp(s, 5.0, 8, 0, c.D - 3, .40, keep=.88, shape=g); c.arp(s, 5.0, 8, x * .5, c.D - 3, .34, "harp", keep=.6, octave=1); c.harm(s, 5.0, 0, c.D, pads=.26, strs=.18, low=.26, bright=1200, over=2, grow=g, lp=3000)
    for i, (m, L) in enumerate(((81, 5), (79, 5), (77, 5), (76, 5), (77, 5), (81, 5), (84, 10))): c.bow("violins", m, x + i * 5.0, L + 1, .14, a=1.2, r=2, lp=3600, p=.3) if x + i * 5 < c.D - 6 else None
    return c.write()

def motorway():
    t0 = E("w8") + .5; c = Cue("07_motorway", t0, E("w11") + 2, seed=9); h = B("w11") - t0; c.pad(38, 0, c.D, .5, a=5, r=6, bright=300); c.pad(45, 3, c.D - 3, .3, a=7, r=6, bright=380); c.pad(52, h, c.D - h, .26, a=7, r=7, bright=600); c.bow("cello", 50, h + 2, c.D - h - 2, .16, a=6, r=6, lp=900); 
    for i, m in enumerate((69, 72, 74, 77, 76)): c.pno(m, h + 5 + i * 3.6, .32, pre=.6) if h + 5 + i * 3.6 < c.D - 3 else None
    return c.write()

def limits():
    t0 = B("l1") - .4; e = E("l11"); c = Cue("08_limits", t0, e + 2, seed=10); s = ["Dm9", "Gm9", "Bb", "Asus"]; m1 = B("l6") - t0
    c.harm(s, 8.4, 0, c.D, pads=.32, strs=.17, low=.26, bright=620, over=3, grow=lambda u: .7 + .5 * u); c.arp(s, 8.4, 6, 0, m1, .30, keep=.5); c.theme(m1 + 3, 50, .36, range(0, 4), pre=.5)
    t = m1 + 24
    while t < c.D - 9: c.arp(s, 8.4, 6, t, min(t + 8.4, c.D - 4), .30, keep=.55); t += 16.8
    for i, (m, L) in enumerate(((53, 7), (57, 6), (55, 8), (50, 9))): c.bow("cello", m, c.D - 34 + i * 7.5, L, .22, a=1.6, r=2.5, lay="v1", lp=1500, p=-.2)
    return c.write()

def forgotten():
    t0 = E("l11") + 1.2; c = Cue("09_forgotten", t0, E("l13") + 2, seed=11); c.pad(62, 0, c.D, .16, a=6, r=6, bright=900); c.pad(45, 0, c.D, .22, a=6, r=6, bright=300); b = 60 / 46; t = 1.0
    notes = [q for br in (0, 1, 2) for q in [(br * 4 + o, m) for o, m, d in THEME[br]]]
    for rep in range(3):               # the tune comes back with holes in it
        for j, (o, m) in enumerate(notes):
            if rep and c.r.random() < .34 * rep: continue
            tt = t + o * b
            if tt < c.D - 2: c.pno(m, tt, .36 - .06 * rep, pre=0, soft=1700 - 420 * rep, send=.6 + .15 * rep)
        t += 12.6 * b
    return c.write()

def relay():
    t0 = B("r1") - 1.2; end = Wd("r8", "existed") + .35; c = Cue("10_relay", t0, end, tail=5, seed=12); b = .5; line = [(0, 74), (1, 77), (2, 76), (3, 72), (4, 74), (5.5, 69)]; t, k = 1.5, 0; D = c.D; go = B("r3") - t0
    c.pad(38, 0, D, .46, a=6, r=.4, bright=340); c.harm(["Dm9", "Bb", "Gm9", "Dsus"], 9.0, go, D, pads=.26, strs=.10, low=.22, bright=700, over=3, grow=lambda u: .6 + .9 * u)
    while t < D - 3.5:                 # one phrase, copied, and copied, and each copy a little worse
        u = max(0, (t - go) / (D - go)); copies = 1 + int(5.5 * u)
        for q in range(copies):
            f = 2700 * .62 ** q
            for o, m in line:
                if c.r.random() < .05 * q * (1 + 2 * u): continue
                bad = c.r.choice((-1, 1, 2, -2)) if c.r.random() < .035 * q * (1 + 2 * u) else 0; c.pno(m + bad + c.r.gauss(0, .035 * q), t + o * b + q * .75, .36 * .74 ** q, soft=max(320, f), p=(-1) ** q * min(.8, .18 * q), send=min(1, .45 + .12 * q), dur=4)
        t += 9.0 * (1 - .22 * u); k += 1
    n = int(7 * SR); t_ = np.linspace(0, 1, n); c.put((lowpass(noise(n, 9, 1.2), 1600) * (t_ ** 3)[:, None]).astype("float32"), D - 7, .55, 0, .6)
    return c.write(cut=D)

def alone():
    t0 = E("r8") + 1.8; c = Cue("11_alone", t0, E("y8") + 2.5, seed=13); D = c.D; seq = THARM[:7] + ["Bb"]; b4 = 4 * 60 / 50
    c.harm(seq, b4, 0, D, pads=.30, strs=.10, low=.24, bright=560, over=3); c.theme(2.4, 50, inst="cello", octave=-1, g=.36, lay="v1", lp=1900); u = 2.4 + 8 * b4 + 3
    if u + 30 < D: c.theme(u, 50, .32, range(0, 7), pre=.45); 
    v = u + 7 * b4 + 4
    if v + 20 < D: c.theme(v, 50, bars=range(0, 7), inst="violin", g=.16, lay="p", lp=2600)
    return c.write()

def dread():
    t0 = B("y9") - 1.4; c = Cue("12_dread", t0, E("y13") + .6, seed=14); D = c.D; w = Wd("y11", BT["y11"]["words"][0][0]) - t0; r = c.r
    c.pad(38, 0, D, .6, a=8, r=3, bright=230); c.pad(39, w, D - w, .34, a=9, r=3, bright=260); g = load(f"{LIB}/VSCO_1_Percussion_varMetal_Gong/gong_hit_pppp.wav"); g = lowpass(g / np.abs(g).max(), 500); [c.put(g, t, .30, 0, .8) for t in (.5, w - 1, B("y12") - t0 - .3)]
    bd = lowpass(load(f"{LIB}/VSCO_1_Percussion_drums_bass/bdrum_ppp_1.wav"), 150); bd /= np.abs(bd).max(); t = 2.5
    while t < D - 2: k = 1.12 - .34 * t / D; c.put(bd, t, .24 + .14 * t / D, 0, .3); c.put(bd, t + .28, .15 + .08 * t / D, 0, .3); t += k
    for m, u, L in ((62, .15, 15), (63, .32, 16), (61, .5, 16), (64, .62, 15), (69, .74, 13), (70, .78, 11)): c.bow("violins" if m > 63 else "viola", m, u * D, min(L, D - u * D + 1), .13, a=6, r=3, lp=1500, p=r.uniform(-.5, .5), send=.8)
    return c.write()

def question():
    t0 = B("q1") - 1.0; c = Cue("13_question", t0, E("q6") + 2.0, seed=15); D = c.D; h = B("q4") - t0; k5 = B("q5") - t0; k6 = B("q6") - t0
    c.theme(.8, 46, .34, range(0, 2), pre=.35, lh=.20); c.pad(45, 0, h, .20, a=6, r=3, bright=300); a = B("q3") - t0; c.bow("violins", 76, a, max(4, h - a), .10, a=5, r=2, lp=2000, send=.9); c.bow("violins", 77, a + 2, max(4, h - a - 2), .08, a=5, r=2, lp=2000, send=.9)
    for m, t in ((57, k5 + .3), (64, k5 + 2.0), (69, k5 + 3.9)): c.pno(m, t, .30, pre=.0)
    c.harm(["Bb", "F/A", "Gm9"], 6.5, k6 - .5, D, pads=.34, strs=.16, low=.24, bright=600, over=3.5); c.theme(k6 + .6, 50, .36, range(4, 6), pre=.5); return c.write()

def room():
    t0 = B("h1") - .5; c = Cue("14_room", t0, E("h6") + 3.4, seed=16); D = c.D; a = Wd("h5", "take") - t0
    c.pad(62, 0, B("h2") - t0 + 6, .10, a=6, r=6, bright=500); c.pno(69, 1.2, .24, pre=.4); c.pno(74, 5.2, .20, pre=.0)
    c.harm(["Bb", "F/A", "Gm9", "F/A", "Eb", "Bb", "C", "F"], (D - a) / 8, a - .8, D, pads=.20, strs=.40, low=.36, bright=600, over=3.6, lp=2400, grow=lambda u: .40 + .75 * math.sin(math.pi * min(1, u * .62 + .10)))
    for i, (m, L) in enumerate(((65, 6), (69, 5), (67, 7), (65, 6), (70, 6), (69, 8))): tt = a + 5 + i * (D - a - 8) / 6; c.bow("cello", m, tt, L, .20, a=1.2, r=2.4, lp=1900, p=-.15)
    return c.write()

def rail():
    t0 = B("f1") - 1.2; c = Cue("15_rail", t0, B("f6") + 1, seed=17); D = c.D; k = B("f4") - t0; f5 = B("f5") - t0; c.pad(38, 0, D, .42, a=6, r=6, bright=330); t = 1.6
    while t < k: c.pno((38, 41, 36, 38)[int(t / 4) % 4], t, .30, soft=750); c.pno(c.r.choice((62, 65, 69)), t + 1.9, .26, pre=.6); t += 4.0
    c.harm(["Eb", "Dm9", "Gm9", "Bb"], 7.5, k - 1, D, pads=.32, strs=.12, low=.22, bright=900, over=3.5); r = c.r
    for i in range(9): c.put(bell(r.choice((74, 77, 81, 84, 86)), 6, k=.8), k + 1 + i * 1.7, .12, r.uniform(-.7, .7), .95)
    for m, t in ((69, f5 + 1.4), (62, f5 + 4.1), (64, f5 + 7.2)): c.pno(m, t, .32, pre=.4)
    return c.write()

def blank():
    t0 = B("f6"); c = Cue("16_blank", t0, E("f7") + 5.2, seed=18); D = c.D; k = B("f7") - t0; rm = Wd("f7", "room") - t0
    c.harm(["Dm9", "Bb", "F/A", "C", "Bb", "F"], D / 6, 0, D, pads=.34, strs=.26, low=.30, bright=900, over=4, grow=lambda u: .45 + .75 * u ** 1.4, lp=2800); c.theme(k + .5, 50, .34, range(4, 7), pre=.55)
    for i, m in enumerate((81, 84, 88)): c.bow("violins", m, rm - 5 + i * 2, D - rm + 6 - i * 2, .11, a=5, r=4, lp=4200, p=(-1) ** i * .6, send=.95)
    return c.write()

def first():
    t0 = B("e1") - .8; c = Cue("17_first", t0, E("e5") + 4.4, seed=19); D = c.D; a, g, b4, e5 = B("e2") - t0, Wd("e3", "good") - t0, B("e4") - t0, B("e5") - t0
    c.pad(38, 0, a + 3, .40, a=5, r=4, bright=280); c.pad(39, 6, a - 6, .18, a=6, r=3, bright=320); c.bow("violins", 75, 4, a - 3, .075, a=6, r=4, lp=1800, send=.9)
    s = ["F", "C", "Dm9", "Bb"]; c.arp(s, 5.6, 8, a, g - .2, .32, keep=.6); c.harm(s, 5.6, a, g - .2, pads=.28, strs=.10, low=.2, bright=900, over=1.6)
    bb = 4 * 60 / 54; seq = ["F", "Bb", "F/A", "C", "Dm9", "Bb", "F/A", "C", "F", "Bb", "F"]; c.harm(seq, bb, g, D, pads=.32, strs=.40, low=.40, bright=1300, over=2.4, lp=3600, grow=lambda u: 1.12 - .75 * u ** 1.3)
    c.theme(g + .02, 54, bars=range(0, 7), inst="violins", octave=0, g=.27, lp=4200); c.theme(g + .02, 54, .55, range(0, 7), pre=.5, lh=.32)
    for i, (m, L) in enumerate(((53, 4), (55, 4), (57, 4), (60, 5), (57, 5), (53, 7))): c.bow("cello", m, g + 1 + i * bb, L + .6, .28, a=.8, r=1.6, lay="v3", lp=2200, p=-.25)
    return c.write()

def last():
    t0 = B("z1") - 1.4; c = Cue("18_last", t0, B("z1") + 30 - .30, tail=1.0, seed=20); D = c.D; c.pad(38, 0, D, .26, a=8, r=4, bright=260); c.pad(57, 3, D - 3, .13, a=9, r=4, bright=420); b = 60 / 52; t = 2.0
    # the theme one more time, by itself, up to the note before the last
    seq = [(0, 69, .40), (2, 72, .34), (3, 74, .34), (4, 77, .42), (5.5, 76, .36), (8.6, 69, .38), (10.6, 72, .32), (11.6, 74, .32), (12.8, 77, .40), (14.3, 79, .32), (15, 81, .42), (17.6, 79, .32), (18.8, 77, .30), (20.4, 76, .30)]
    for o, m, v in seq: c.pno(m, t + o * b * .985, v, dur=8, pre=.5 if o in (0, 8.6) else 0, send=.6)
    for o, m in ((0, 50), (4, 46), (8.6, 45), (12.8, 46), (17.6, 48)): c.pno(m, t + o * b * .985 + .02, .24, dur=8, soft=900)
    return c.write(cut=D)

CUES = [kitchen, title, days, physics, test, powers, motorway, limits, forgotten, relay, alone, dread, question, room, rail, blank, first, last]
def _run(i): return CUES[i]()
if __name__ == "__main__":
    want = [i for i, f in enumerate(CUES) if len(sys.argv) < 2 or f.__name__ in sys.argv[1:]]; os.makedirs(OUT, exist_ok=True)
    with ProcessPoolExecutor(int(os.environ.get("J", 4))) as ex:
        for r in ex.map(_run, want): print(*r, flush=True)
