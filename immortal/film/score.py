"""The music. One lullaby in F, for a child who could not sleep. One of its notes is missing, like her name, until he looks up in the station."""
import sys; from instruments import *; from cue import start, end, word, N_P; from cue import SCRIPT
TOTAL = end(73) + 9.6 + 14.5
P, C, L = Track(TOTAL), Track(TOTAL), Track(TOTAL)            # piano, strings and clouds, low
r = np.random.default_rng(1)
MEL = [("A4", 0, 2), ("C5", 2, 1), ("Bb4", 3, 2), ("G4", 5, 1), ("A4", 6, 2), ("F4", 8, 1), ("G4", 9, 3), ("A4", 12, 2), ("C5", 14, 1), ("D5", 15, 2), ("F5", 17, 1), ("C5", 18, 2), ("A4", 20, 1), ("F4", 21, 3)]
MISSING = 10                                                 # the F above everything else
MAJ = [["F2", "C3", "A3"], ["Bb2", "D3", "G3"], ["D2", "A2", "F3"], ["C2", "G2", "E3"], ["F2", "C3", "A3"], ["Bb2", "F3", "D4"], ["C2", "G2", "E3"], ["F2", "C3", "A3"]]
MIN = [["D2", "A2", "F3"], ["G2", "D3", "Bb3"], ["D2", "A2", "F3"], ["C2", "G2", "E3"], ["D2", "A2", "F3"], ["Bb1", "F2", "D3"], ["A1", "E2", "C#3"], ["D2", "A2", "D3"]]
def pn(n, t, g=.5, soft=.7, dur=8, pan=0.0): P.add(piano(n, round(soft, 2), dur), t + r.normal(0, .012), g, pan)
def lullaby(t, beat=.95, g=.5, soft=.75, oct_=0, first=0, last=14, whole=False, harm=None, hg=.32, name=False):
    """Plays part of the tune. Where the missing note should be there is only its place, unless name is True."""
    off = MEL[first][1]
    for i in range(first, last):
        n, b, d = MEL[i]
        if i == MISSING and not name: continue
        pn(midi(n) + 12 * oct_, t + (b - off) * beat * (1 + .02 * math.sin(i)), g * (1.0 + .12 * math.sin(i * 1.7) + (.35 if i == MISSING else 0)), soft, 7.5, .12)
    if harm:
        for b in range(8):
            t0 = b * 3 - off
            if t0 < -.01 or b * 3 >= MEL[last - 1][1] + MEL[last - 1][2]: continue
            for j, n in enumerate(harm[b]): pn(n, t + (t0 + j) * beat, g * hg * (1.15 if j == 0 else .8), min(1, soft + .15), 7, -.15 + .1 * j)
    return t + (MEL[last - 1][1] + MEL[last - 1][2] - off) * beat
def pad(notes, a, b, g=.5, src="cello", bright=1900, i=3.0, o=4.0, seed=0): C.add(cloudpad(notes, b - a, src, bright, min(i, (b - a) / 2), min(o, (b - a) / 2), seed), a, g)
def low(n, a, b, g=.6, i=3.0, o=4.0): L.add(sub(n, b - a, min(i, (b - a) / 2), min(o, (b - a) / 2)), a, g)
def bow(n, a, b, g=.5, dyn="pp", bright=1700, pl=3, i=1.2, o=2.0): C.add(cello(n, b - a, dyn, min(i, (b - a) / 2.5), min(o, (b - a) / 2.2), bright, pl), a, g)
def gl(n, t, g=.3, d=6): C.add(glass(n, d, int(t)), t, g, r.uniform(-.4, .4))
def pulse(notes, a, b, step, g=.2, soft=.9, swell=.25):
    t, i = a, 0
    while t < b - .2: k = min(1, (t - a) / 3) * min(1, (b - t) / 2.5); pn(notes[i % len(notes)], t, g * k * (1 + swell * (i % len(notes) == 0)), soft, 3.5, .25 * math.sin(i)); t += step; i += 1
S, E, WD = start, end, word
def compose():
    # -- the case: a room, almost nothing
    low("D1", .5, E(3) + 1, .30, 4, 3); pad(["D3", "A3"], 2, S(4) + .5, .16, bright=1100, i=6, o=3); pn("A4", E(1) + .3, .24, .85); pn("F4", E(2) + .5, .22, .85); pn("E4", E(2) + 1.5, .18, .9); pn("D4", E(3) + .5, .18, .9)
    # -- title: the first half of the tune, and the ring
    t = E(4) + 1.5; low("D1", t - .2, S(5) + 9, .75, 2.5, 6); pad(["D3", "A3", "F4", "C5"], t, S(5) + 6, .40, bright=1900, i=4, o=5, seed=2); bow("D2", t + .8, S(5) + 2, .38, i=3, o=3); lullaby(t + 2.0, .92, .42, .75, last=7, harm=MIN, hg=.42)
    # -- the village
    a = S(6) - 1.5; low("F1", a, E(7) + 3, .40); pad(["F3", "C4", "A4"], a, S(7) + 2, .26, bright=1500, seed=3); pulse(["F3", "C4", "A3", "C4", "D3", "A3", "F3", "A3", "Bb2", "F3", "D3", "F3", "C3", "G3", "E3", "G3"], a + 2.0, E(6) + .5, .92, .15, .9); pn("A4", E(6) + .6, .22); pn("C5", E(6) + 1.6, .20); pad(["D3", "A3", "E4"], S(7) - .5, S(8) + 1, .22, bright=1200, seed=4)
    a = S(8) - .6; b = WD(8, "bronze") - .4; pulse(["D3", "A3", "D4", "A3"], a + .4, E(8) + 2, .46, .15, .9); low("D1", a, E(8) + 3, .45); bow("A2", b - 3, E(8) + 2.5, .30); bow("D3", b, E(8) + 2.5, .22); pad(["D3", "F3", "C4"], a + 2, E(8) + 3.5, .22, bright=1500, seed=5)
    # -- he stops at thirty-eight
    a = S(9); low("D1", a - 1, S(11), .35); gl("A5", WD(10, "forty"), .30); gl("G5", WD(10, "fifty"), .28); gl("F5", WD(10, "sixty"), .26); pn("D4", WD(10, "forty"), .22, .9); pn("C4", WD(10, "fifty"), .20, .9); pn("A3", WD(10, "sixty"), .18, .95); bow("D2", E(10), S(11) + 1, .24)
    a = S(11) - .5; pad(["D3", "Eb3", "A3"], a, E(11) + 2.5, .24, bright=800, i=2, seed=6); low("C#1", a + 1, E(11) + 2, .4)
    a = S(12) - .4; pad(["Bb2", "F3", "D4"], a, S(13) + 1.2, .30, bright=1300, seed=7); bow("D3", a + 1, S(13), .22); pn("F4", E(12) + .3, .24); pn("D4", E(12) + 1.3, .20)
    o = WD(13, "older"); bow("A2", S(13), o + .6, .30, i=2, o=.8); bow("Bb2", o + .1, E(13) + 2, .34, i=.7); pn("F5", o + .15, .30, .8); pn("D5", o + 1.1, .22, .85); low("Bb0", o, E(13) + 2.5, .45)
    a = S(14); pad(["F3", "C4"], a, E(14) + 1.5, .17, bright=1100, seed=8); lullaby(WD(14, "father") + .2, 1.15, .22, .92, first=0, last=4); pn("D3", WD(14, "gone"), .22, .95)
    a = S(15) - .8; low("D1", a, S(16) - .5, .50); bow("D2", a, WD(15, "sink") + 1, .34, i=2.5); bow("A2", a + 3, WD(15, "sink") + 1, .26, i=2.5); t = WD(15, "sink") + .4; pad(["D3", "A3", "F4", "E4"], t - 1, S(16) + .3, .42, bright=2100, i=3, o=2.5, seed=9); lullaby(t + .6, .84, .36, .8, first=7, last=13)
    # -- moving on
    a = S(16) - .4; pad(["D3", "G3", "A3"], a, E(16) + 1, .20, bright=900, seed=10); low("D1", a, S(17), .35); a = S(17) - .3; b = E(19) + .8; seq = ["D3", "A3", "F3", "A3", "D3", "A3", "G3", "A3", "Bb2", "F3", "D3", "F3", "C3", "G3", "E3", "G3"]; pulse(seq, a, b, .40, .17, .88)
    for i, n in enumerate(["D2", "Bb1", "F2", "C2", "D2", "Bb1", "G1", "A1"]):
        t0 = lerp(a, b, i / 8); bow(n, t0, t0 + (b - a) / 8 + 1.2, .24, i=.8, o=1.2); low(midi(n) - 12, t0, t0 + (b - a) / 8 + .6, .28, .6, 1)
    pad(["D3", "A3", "E4"], S(18), E(19) + 2, .20, bright=1700, seed=11); pn("D3", E(19) + 1.0, .24, .9)
    # -- words for water
    a = S(20) - .6; low("F1", a, S(22) + 1, .30); pad(["F3", "C4", "G4"], a + 1, S(22) + 1.5, .22, bright=2400, src="piano", i=4, seed=12); sc = ["C5", "A4", "D5", "G5", "F5", "C6", "A5", "E5", "G5", "D6", "C5", "A5", "F5", "G5"]
    for i, n in enumerate(sc): t0 = lerp(S(21) + .3, E(21) - 1.6, i / 13); pn(n, t0, .13 + .04 * (i % 3 == 0), .8, 5, .5 * math.sin(i * 2.1)); gl(n, t0, .10, 4)
    a = S(22) + 1; pad(["D3", "A3", "C4"], a, E(22) + 2, .24, bright=900, seed=13); bow("D2", a + 2, E(22) + 1.5, .24); pn("A4", WD(22, "last", 1) - .1, .20, .9); pn("F4", E(22) + .4, .20, .95)
    # -- Rome: the one time he believes in it
    a = WD(23, "rome") - .2; b = E(24) + 1.4; low("F1", a, b + .5, .55, 2.5, 2); bow("F2", a, b, .34, "mf", 1500, 3, 2.5, 2.5); bow("C3", a + 1, b, .28, "mf", 1500, 3, 2.5, 2.5); pad(["F3", "A3", "C4", "F4", "C5"], a, b + 1, .40, bright=2600, i=3, o=3, seed=14); pulse(["F3", "C4", "A4", "C4", "G3", "C4", "A4", "C4", "Bb2", "F3", "D4", "F3", "C3", "G3", "E4", "G3"], a + .2, b - .5, .33, .17, .8); lullaby(S(24) + 1.2, .80, .28, .7, oct_=0, first=0, last=10)
    # -- and out: one voice after another stops
    a = S(25) - .4; e = S(26) - .2
    for i, n in enumerate(["F5", "C5", "A4", "F4", "C4", "A3", "F3"]): C.add(cloudpad([n], lerp(1.8, e - a, i / 6), "cello", 2200, .8, .25, 20 + i), a, .15 if i < 6 else .24)
    a = S(26); low("D1", a, E(26) + 2, .28); pad(["D3", "Eb4"], WD(26, "pipe"), E(26) + 3, .17, bright=900, seed=15); pn("F4", WD(26, "goats") + .4, .18, .92); pn("E4", E(26) + .5, .20, .92); pn("C4", E(26) + 1.6, .17, .95)
    # -- dry: silver and gods
    a = S(27) - .2; b = E(28) + .6
    for i in range(int((b - a) / .62)): pn(["D2", "A2", "D3", "A2", "F2", "C3", "F3", "C3"][i % 8], a + i * .62, .20 * min(1, i / 3), .95, 1.4, -.2)
    for i in range(11): pn(["A5", "F5", "D5", "E5", "C5", "A5", "G5", "D5", "F5", "C5", "E5"][i], WD(28, "buried") + i * .17, .09, .8, 3, .6 * math.sin(i))
    c = WD(28, "cathedral") - .4; pad(["D2", "A2", "D3", "A3", "F4"], c, S(29) + 1.5, .36, bright=2200, i=1.6, o=2.5, seed=16)
    for w, k, n in (("spring", 0, "D4"), ("bull", 0, "C4"), ("emperors", 0, "Bb3"), ("carpenter", 0, "A3")): pn(n, WD(29, w, k) + .1, .24, .85); pn(midi(n) - 12, WD(29, w, k) + .1, .18, .9)
    pn("F4", E(29) + .4, .22, .85); pn("C5", E(29) + 1.2, .20, .85)
    # -- nine rings, and grief
    a = S(30) - .5; low("Bb0", a, E(30) + 2, .36); pad(["Bb2", "F3", "D4", "A4"], a, E(30) + 2, .28, bright=1600, seed=17); lullaby(WD(30, "other"), 1.0, .22, .88, first=0, last=7); a = S(31) - .8; k = WD(31, "you") - .8; b = S(32) - .2
    for i, n in enumerate(["D5", "A4", "F4", "D4", "A3"]): bow(n, a + .2 * i, lerp(k + .4, b - .6, i / 4) + .5, .17, i=2, o=.8, pl=2, bright=2200)
    low("D1", a, b + .5, .55); bow("D2", a, b + 1, .36, i=2, o=2)
    a = S(32); b = S(33) - 2.4; low("D1", a, b + 3.0, .42); pulse(["D2", "D2", "D2", "Eb2"], a, b, .92, .22, 1.0, .0); pad(["D3", "A3", "Bb3"], a + 2, b + 3.4, .20, bright=700, seed=18); C.add(piano("D2", .2, 9), b + .6, .5); L.add(sub("D1", 6, .02, 5), b + .6, .7)
    # -- Basel: no tune at all
    a = S(33) + 1; low("D1", a, E(35) + 5.2, .40, 4, 1.5); pad(["D3", "Eb3"], a + 3, S(35) + 1, .16, bright=620, i=5, seed=19); bow("Bb1", S(34) + .2, E(34) + 3, .30, i=1.5, o=2, bright=600)
    pad(["D3", "Eb3", "E3", "Bb3"], S(35), E(35) + 5.4, .24, bright=760, i=7, o=.6, seed=20); bow("Eb2", WD(35, "island"), E(35) + 5.4, .28, i=3, o=.5, bright=700)
    low("C1", S(36) + .5, E(36) + 2, .34, 2, 2)              # and after this nothing, on purpose, until the scar
    t = E(37) + 6.4; low("D1", t, S(39) - .5, .50, 3, 2); bow("D2", t + 1, S(39), .34, i=3, o=2, bright=700); pn("D2", E(38) + .4, .30, 1.0)
    a = S(39) - .3; b = S(40) - 1.4; ch = [["D2", "A2", "D3", "F3"], ["Bb1", "F2", "D3", "F3"], ["F2", "C3", "C3", "A3"], ["C2", "G2", "E3", "G3"], ["D2", "A2", "F3", "A3"], ["G1", "D2", "D3", "Bb3"], ["A1", "E2", "C#3", "A3"], ["D2", "A2", "D3", "F#3"]]; d = (b - a) / 8
    for i, c_ in enumerate(ch): [bow(n, a + i * d, a + (i + 1) * d + .9, (.24 if j else .30) * (.6 + .05 * i), "pp", 1500, 2, .8, 1.2) for j, n in enumerate(c_)]
    # -- the sky
    a = S(40) - 1.0; b = S(42) - 1.2; low("F1", a, b + .4, .55, 4, 3); pad(["F3", "C4", "G4", "B4"], a + .8, S(41) + 2, .36, bright=3000, i=4, seed=21); pad(["F3", "C4", "A4", "E5"], S(41) - 1.5, b + 1.2, .46, bright=3400, i=3, o=3, seed=22)
    for i in range(16): t0 = lerp(a + 2.5, S(41), i / 16); pn(["C6", "G5", "E6", "B5", "D6", "A5", "G6", "C6"][i % 8], t0 + r.uniform(-.2, .2), .085, .65, 6, r.uniform(-.6, .6))
    dn = WD(41, "down"); lullaby(dn - .2, .82, .30, .65, oct_=1, first=7, last=13); bow("F2", dn - 3, b + 1, .36, i=3, o=2.5)
    # -- the train
    a = S(42) - .4; bow("D2", a, S(43) + 1, .26); pn("D3", a + 1, .2, .9); a = S(43) - .2; b = E(43) + 2.6
    q = ["D3", "A3", "D4", "F4", "D4", "A3", "C3", "G3", "C4", "E4", "C4", "G3", "Bb2", "F3", "Bb3", "D4", "Bb3", "F3", "C3", "G3", "C4", "E4", "G4", "E4"]; t0, i = a + 1.2, 0; st = .30
    while t0 < b: pn(q[i % 24], t0, .20 * min(1, (t0 - a) / 3) * min(1, (b - t0) / 1.4) * (1.25 if i % 6 == 0 else 1), .72, 2.5, .3 * math.sin(i)); t0 += st; st = max(.205, st * .985); i += 1
    for j, n in enumerate(["D2", "C2", "Bb1", "C2"]): t1 = lerp(a + 2, b, j / 4); bow(n, t1, t1 + (b - a) / 4 + .8, .28, "mf", 1500, 3, .5, .8)
    # -- posts out of the mud
    a = S(44) - .6; low("D1", a, S(45) + 2, .42); pad(["D3", "A3", "E4"], a, S(45) + 3, .24, bright=1200, seed=23); pn("A4", WD(44, "posts") + .2, .22, .85); pn("F4", E(44) + .6, .20, .88); pad(["Bb2", "F3", "C4"], S(45), S(46) - .2, .20, bright=1200, o=1.0, seed=24); lullaby(WD(45, "remember") - 1.5, 1.05, .20, .9, first=0, last=4)
    # -- a head: the same tune poured over itself until it is only colour
    a = S(47) - .6; low("D1", a, E(50) + 2, .36, 4, 4)
    for i in range(9): t0 = a + 1.5 + i * 1.05; lullaby(t0, .62, .070 + .006 * i, .55 + .05 * i, oct_=(1, 0, 0, -1)[i % 4], first=(0, 7, 3, 7)[i % 4], last=13)
    pad(["D3", "F3", "A3", "C4"], a + 5, S(49) + 1, .30, src="piano", bright=1000, seed=25); a = S(49) - .5; pad(["Bb2", "F3", "D4"], a, E(49) + 2, .22, bright=1000, i=3, seed=26); pn("C5", WD(49, "telling") + .2, .22, .92); pn("A4", E(49) + 1.2, .2, .95); k = WD(50, "eighty"); pad(["F3", "C4", "A4"], S(50), k, .24, bright=1700, i=2, o=.8, seed=27); bow("D2", k - .3, S(51) - 1, .34, i=.8, o=2.5)
    # -- the sentence: one hand, and the place where the note was
    t = E(51) + .2; lullaby(t, (E(53) - .6 - t) / 24, .30, .92, first=0, last=14); low("D1", E(53) + .5, S(54) - .8, .30, 3, 3); pad(["D3", "A3"], E(53), S(54) - .6, .15, bright=900, seed=28)
    # -- timetables
    a = S(54) - .4; b = S(55) - .35 - 1.55; bow("D2", a, b, .34, "mf", 1100, 3, 3, .03); bow("Eb2", a + 4, b, .26, "mf", 1000, 3, 3, .03); low("D1", a, b, .55, 2, .05)
    # -- now
    a = S(56) - .4; pad(["C4", "G4", "D5"], a, S(57) + .5, .16, bright=3500, src="piano", seed=29); low("C1", a, S(57), .25)
    h = WD(57, "half"); a = S(57); pad(["F3", "C4"], a, h + 1, .20, bright=1500, o=1.5, seed=30); bow("Bb1", h, S(58) + .3, .34, i=.3, o=2, bright=900); low("Bb0", h, S(58), .45, .3, 2); k = WD(58, "walk") - .3; a = k; b = S(59) - .5; low("F1", a, b + 1, .50); pad(["F3", "A3", "C4", "G4", "C5"], a, b + 2, .42, bright=2700, i=4, seed=31); bow("F2", a + 1, b + 1, .30, i=3); pulse(["F4", "C5", "A4", "C5", "G4", "C5", "Bb4", "D5"], a + .5, b, .44, .12, .75)
    # -- the trees were counting
    a = S(59) - .4; low("D1", a, S(60) + 2, .35); pad(["D3", "A3", "F4"], a, S(60) + 1, .24, bright=1400, seed=32); a = S(60); b = WD(61, "spring") - .3; pulse(["D3", "A3", "E3", "A3", "F3", "A3", "E3", "A3"], a + .3, b, .30, .13, .9); bow("D2", a, b, .24, i=3); bow("A2", S(61), b, .24)
    a = b; b = E(61) + 3.0; low("F1", a, b, .60, 4, 2.5); pad(["F2", "C3", "F3", "A3", "C4", "F4"], a, b + .6, .52, bright=2600, i=4.5, o=3, seed=33); bow("F2", a, b, .36, "mf", 1600, 4, 4, 2.5); bow("C3", a + 1.5, b, .32, "mf", 1700, 4, 3.5, 2.5)
    for i in range(18): pn(["F3", "C4", "F4", "A4", "C5", "F5"][i % 6], a + (E(61) - a) * (i / 18) ** .8, .10 + .008 * i, .7, 5, .4 * math.sin(i))
    # -- the bird again
    t = E(62) + .2; lullaby(t, .92, .30, .85, first=0, last=7); pad(["D3", "A3", "C4"], S(63) - .5, S(64) + .5, .26, bright=1300, seed=34); bow("D2", S(63), E(63) + 3, .28, i=2, o=2.5); lullaby(E(63) + .3, .90, .28, .88, first=7, last=13)
    # -- arithmetic: a canon that keeps doubling
    a = S(64) - .2; e = E(66) + 1.8; n0 = 0
    for i in range(20):
        t0 = a + (e - a) * (i / 20) ** .62; o_ = (0, 1, 0, -1, 1, 0)[i % 6]; lullaby(t0, .58, .045 + .0035 * i, .72, oct_=o_, first=(0, 3, 7)[i % 3], last=13)
    low("F1", a + 3, e + .5, .50, 6, 2); th = WD(65, "three") - .3; pad(["F3", "C4", "A4"], a + 5, th + 2, .26, bright=1700, i=6, seed=35); d_ = WD(66, "daughter"); pad(["Bb2", "F3", "D4", "F4", "A4"], th, d_ + 2, .36, bright=2300, seed=36); pad(["F2", "C3", "A3", "C4", "F4", "C5"], d_ - .5, e + 1.2, .52, bright=2900, i=2.5, o=2, seed=37); bow("F2", d_, e + .6, .34, "mf", i=2)
    # -- the station. The whole tune, with its note.
    up = WD(67, "looked", 0, True) + .35; low("C1", S(67), up, .34, 3, .1); pad(["G3", "C4"], S(67), up + .1, .20, bright=1300, i=3, o=.15, seed=38); there = WD(68, "there"); g0 = up + .15; beat = (there + 5.0 - g0) / 18; beat = min(1.02, max(.80, beat))
    lullaby(g0, beat, .60, .45, first=0, last=14, harm=MAJ, hg=.55, name=True); lullaby(g0, beat, .24, .4, oct_=1, first=7, last=14, name=True)
    for b in range(8):
        t0 = g0 + b * 3 * beat; ln = 3 * beat; f_ = (.45, .52, .58, .66, .80, 1.0, .85, .7)[b]
        for j, n in enumerate(MAJ[b]): bow(n, t0, t0 + ln + (1.0 if b < 7 else 3.5), .36 * f_, "mf" if b > 2 else "pp", 1700 + 200 * b, 4, .5, 1.1 if b < 7 else 3.2)
        low(midi(MAJ[b][0]) - 12, t0, t0 + ln + .4, .60 * f_, .4, .8)
    pad(["F3", "C4", "A4", "C5"], g0, g0 + 12 * beat, .44, bright=2800, i=3, seed=39); pad(["Bb3", "D4", "F4", "Bb4", "F5"], g0 + 14.5 * beat, g0 + 19 * beat, .62, bright=4200, i=1.6, o=2, seed=40); pad(["F3", "C4", "A4", "F5"], g0 + 18 * beat, S(69) - .5, .40, bright=2600, i=1.5, o=4, seed=41)
    for n, b, dl in MEL[7:]: bow(midi(n), g0 + b * beat, g0 + (b + dl) * beat + .7, .30, "pp", 3600, 3, .35, .7)
    globals()["NAME_AT"] = g0 + 17 * beat
    # -- afterwards
    a = S(69); low("D1", a, E(69) + 2, .28); pad(["D3", "A3"], a, WD(69, "warm"), .16, bright=900, seed=42); pad(["F3", "C4", "G4", "D5"], WD(69, "warm") - .5, WD(69, "open") + .3, .22, bright=2200, seed=43)
    a = S(70); t = WD(70, "opened"); pad(["F3", "C4"], a, t + 1, .24, bright=1500, seed=44); [pn(n, q, .30, .8) for n, q in (("F4", a + .5), ("A4", a + 1.5), ("C5", a + 2.5), ("F5", t), ("C5", t + .9), ("A4", WD(70, "closed")), ("F4", WD(70, "closed") + 1.0))]; m = WD(70, "mine"); C.add(cloudpad(["D5"], S(72) - m + 1.5, "cello", 3200, 3, .1, 45), m, .20); low("D1", m, S(71), .30)
    a = S(71); low("F1", a, E(72) + 3, .22, 3, 3)
    # -- silence, the stones, and then only the end of the tune
    t = E(73) + 9.6 + 1.0; lullaby(t, .98, .34, .85, first=7, last=14, harm=MAJ, hg=.42, name=True); pad(["F3", "C4", "A4"], t, TOTAL - .4, .20, bright=1500, i=3, o=4, seed=46)
lerp = lambda a, b, t: a + (b - a) * t
def shape():
    """How loud each part of his life is: most of it is quiet, so that a few places can be large."""
    q = [(0, -5), (E(4) + .5, -5), (E(4) + 1.4, 1), (S(5), -2), (S(6) - 1, -4), (S(8), -4), (S(9) - 1, -6), (S(11), -7), (S(13), -5), (S(14) - .5, -9), (S(15), -5), (WD(15, "sink"), 0), (S(16) - 1.5, -2), (S(16), -8), (S(17), -5), (E(19), -4), (S(20), -6), (S(22), -7), (S(23) - .5, -5), (WD(23, "rome") + .6, 0), (E(24), 0), (S(25), -3), (S(26), -10), (S(27), -7), (WD(28, "cathedral"), -3), (S(29), -7), (S(30), -6), (S(31), -4), (S(32), -8), (S(33) - 2, -4), (S(33) + 2, -10), (S(35), -7), (E(35) + 4, -4), (S(36), -12), (E(37) + 5, -6), (S(39), -5), (S(40) - 1, -4), (S(41), 0), (S(42) - 1.5, 0), (S(42), -6), (S(43), -4), (E(43), 0), (S(44), -7), (S(46), -10), (S(47), -6), (S(49), -8), (S(50), -6), (S(51), -12), (E(51), -6), (E(53), -7), (S(54), -7), (E(54) + 2, -1), (S(56), -10), (WD(57, "half"), -5), (S(58), -4), (WD(58, "greatest"), 0), (S(59) - 1.5, -1), (S(59) + 1, -7), (S(61), -5), (E(61), 2), (E(61) + 2, 0), (S(62) + 1, -7), (S(64), -8), (S(66), -2), (E(66) + .8, 1), (S(67), -7), (WD(67, "looked", 0, True), -8), (WD(67, "looked", 0, True) + .4, 1), (S(68), 1), (WD(68, "there"), 3), (S(69) - 5, 3), (S(69), -7), (S(70), -6), (S(71), -9), (E(73) + 9, -9), (E(73) + 10, -4), (TOTAL, -4)]
    x = np.arange(0, int(TOTAL * SR), 480) / SR; y = np.interp(x, [p for p, _ in q], [v for _, v in q]); return np.interp(np.arange(int(TOTAL * SR)) / SR, x, 10 ** (y / 20)).astype(np.float32)
if __name__ == "__main__":
    compose(); wet = room(P.a, .42, rt=4.4, dark=3000) * 1.0; st = room(C.a, .45, rt=5.0, dark=2600, seed=3); lo = filt(L.a, 30, "high"); out = wet * 1.0 + st * .95 + lo * .8
    out = out[:int(TOTAL * SR)] * shape()[:, None]; print("peak", np.abs(out).max(), "NAME", NAME_AT); sf.write(f"{WORK}/music.wav", out, SR, subtype="FLOAT")
