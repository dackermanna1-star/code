"""The sounds around him: water under a floor, snow, fire, wood, crowds, and three stones in a clay bird. All made here from noise and filters."""
from instruments import *; from cue import start as S, end as E, word as WD
TOTAL = E(73) + 9.6 + 14.5; T = Track(TOTAL); rg = np.random.default_rng(3)
def noise(d, ch=2, seed=None): return (rg if seed is None else np.random.default_rng(seed)).standard_normal((int(d * SR), ch)).astype(np.float32)
def band(x, a, b, o=2): return sosfilt(butter(o, (a, min(b, 20000)), "band", fs=SR, output="sos"), x, axis=0).astype(np.float32)
def slow(d, f, seed=0, lo=0.0, hi=1.0, ch=1):
    """A wandering line between lo and hi that changes about f times a second."""
    r = np.random.default_rng(seed); n = max(4, int(d * f) + 4); p = r.random((n, ch)); x = np.linspace(0, n - 1.001, int(d * SR)); i = x.astype(int); u = (x - i)[:, None]; u = u * u * (3 - 2 * u); y = p[i] * (1 - u) + p[np.minimum(i + 1, n - 1)] * u; return (lo + (hi - lo) * y).astype(np.float32)
def wind(d, a=1, seed=0, tone=420): x = noise(d, 2, seed); y = band(x, 90, tone) * slow(d, .22, seed, .25, 1, 2) + band(x, tone, tone * 2.4) * slow(d, .5, seed + 1, 0, .5, 2) ** 2; return fade(y * a * .5, min(3, d / 3), min(3, d / 3))
def rumble(d, lo=28, hi=90, a=1, seed=0): return fade(band(noise(d, 2, seed), lo, hi) * a * slow(d, .3, seed, .6, 1), min(2, d / 3), min(2, d / 3))
def water(d, seed=0, near=1.0):
    """Small waves against posts: slaps and glugs with a pitch that rises as each bubble closes."""
    r = np.random.default_rng(seed); o = band(noise(d, 2, seed), 180, 900) * slow(d, .45, seed, .02, .16, 2) + band(noise(d, 2, seed + 5), 60, 240) * slow(d, .33, seed + 2, .05, .30, 2); n = int(d * 5.5 * near)
    for _ in range(n):
        f = r.uniform(170, 620); L_ = r.uniform(.03, .11); t = np.arange(int(L_ * SR)) / SR; y = np.sin(2 * np.pi * (f * t + f * r.uniform(1.2, 4.5) * t * t)) * np.exp(-t / L_ * 4.5) * np.minimum(1, t / .004); i = int(r.uniform(0, d - .2) * SR); g = r.uniform(.02, .13) ** 1.2; p = r.uniform(.15, .85); o[i:i + len(y), 0] += y * g * (1 - p); o[i:i + len(y), 1] += y * g * p
    return fade(filt(o, 2600, "low", 1), min(1.5, d / 3), min(2, d / 3))
def fire(d, seed=0):
    r = np.random.default_rng(seed); o = band(noise(d, 2, seed), 60, 320) * slow(d, 2.5, seed, .05, .20) ; n = int(d * 9)
    for _ in range(n): L_ = int(r.uniform(.002, .018) * SR); y = r.standard_normal(L_) * np.exp(-np.linspace(0, 6, L_)); i = int(r.uniform(0, d - .05) * SR); g = r.random() ** 4 * .8; p = r.uniform(.3, .7); o[i:i + L_, 0] += y * g * (1 - p); o[i:i + L_, 1] += y * g * p
    return fade(filt(o, 7000, "low", 1), min(1, d / 3), min(1.5, d / 3))
def crackle(d, rate, seed=0, lo=900, hi=5000, amp=.3):
    r = np.random.default_rng(seed); o = np.zeros((int(d * SR), 2), np.float32)
    for _ in range(int(d * rate)): L_ = int(r.uniform(.001, .006) * SR); i = int(r.uniform(0, d - .02) * SR); y = r.standard_normal(L_) * np.exp(-np.linspace(0, 5, L_)) * r.random() ** 3 * amp; p = r.uniform(.2, .8); o[i:i + L_, 0] += y * (1 - p); o[i:i + L_, 1] += y * p
    return band(o, lo, hi)
def hit(f, d, parts, seed=0, bright=6000):
    """Something struck: a few ringing tones that die away at their own speed."""
    t = np.arange(int(d * SR)) / SR; r = np.random.default_rng(seed); y = sum(g * np.sin(2 * np.pi * f * k * t + r.uniform(0, 6)) * np.exp(-t / q) for k, g, q in parts); c = r.standard_normal(len(t)) * np.exp(-t / .004) * .5; return filt((y + c).astype(np.float32), bright, "low", 1) * np.minimum(1, t / .0006).astype(np.float32)
wood = lambda f=190, seed=0, a=1: hit(f, .5, ((1, 1, .05), (2.41, .5, .03), (4.1, .25, .018), (6.7, .12, .01)), seed, 3200) * .35 * a
metal = lambda f=1400, seed=0, a=1, q=1.6: hit(f, q * 2.4, ((1, 1, q), (2.76, .5, q * .6), (5.4, .3, q * .35), (8.9, .15, q * .2)), seed, 12000) * .12 * a
def clack(f, seed, a):                                       # a pebble inside a small clay belly
    return hit(f, .16, ((1, 1, .014), (1.93, .55, .010), (3.17, .4, .006), (.31, .5, .030)), seed, 9000) * .30 * a
def rattle(shakes, seed=0, a=1.0):
    """Three small stones. Each shake throws them against the wall, never quite together."""
    r = np.random.default_rng(seed); o = np.zeros((int((max(q for q, _ in shakes) + 1.4) * SR), 2), np.float32)
    for t0, g in shakes:
        for j, f in enumerate((1510, 1890, 2320)):
            t = t0 + r.uniform(0, .030) + j * .013; v = g
            for b in range(4):
                y = clack(f * r.uniform(.97, 1.03), int(r.integers(1e6)), v * r.uniform(.6, 1)); i = int(t * SR); p = .5 + r.uniform(-.12, .12); o[i:i + len(y), 0] += y * (1 - p); o[i:i + len(y), 1] += y * p; t += r.uniform(.028, .075) * (1 - b * .15); v *= .46
    return o * a
def creak(d=1.1, f=95, seed=0, a=1):
    r = np.random.default_rng(seed); n = int(d * SR); t = np.arange(n) / SR; fr = f * (1 + .25 * np.sin(2 * np.pi * .7 * t + r.uniform(0, 6)) + .08 * slow(d, 9, seed, -1, 1)[:, 0]); ph = np.cumsum(fr) / SR; y = ((ph % 1) < .06).astype(np.float32); y = np.diff(np.concatenate([[0], y])); return fade((band(y, 260, 1500) * 2.2 + band(y, 90, 260)).astype(np.float32) * .5 * a, .15, .3)
def steps(d, every=.62, kind="snow", seed=0, a=1):
    r = np.random.default_rng(seed); o = np.zeros((int(d * SR) + SR, 2), np.float32); t = .1
    while t < d - .3:
        if kind == "snow": y = crackle(.30, 330, int(t * 100), 500, 5200, .6)[:, 0] * np.sin(np.linspace(0, np.pi, int(.30 * SR))) ** 1.5 * 1.8
        else: y = band(r.standard_normal(int(.10 * SR)), 90, 700) * np.exp(-np.linspace(0, 7, int(.10 * SR))) * .55 + np.pad(band(r.standard_normal(int(.03 * SR)), 1500, 5000) * np.exp(-np.linspace(0, 6, int(.03 * SR))) * .22, (0, int(.10 * SR) - int(.03 * SR)))
        i = int(t * SR); p = .45 + .1 * r.random(); g = r.uniform(.75, 1); o[i:i + len(y), 0] += y * g * (1 - p); o[i:i + len(y), 1] += y * g * p; t += every * r.uniform(.94, 1.07)
    return (o[:int(d * SR)] * a).astype(np.float32)
def crowd(d, n=70, seed=0, bright=1500):
    """The sound of many people talking where no word can be made out."""
    r = np.random.default_rng(seed); L_ = int(d * SR); o = np.zeros((L_, 2), np.float32); t = np.arange(L_) / SR
    for i in range(n):
        f0 = r.uniform(95, 230); syl = slow(d, r.uniform(3.2, 5.2), seed * 100 + i, 0, 1)[:, 0]; talk = (slow(d, .45, seed * 200 + i, 0, 1)[:, 0] > .42).astype(np.float32); talk = filt(talk, 6, "low", 1); f = f0 * (1 + .10 * slow(d, 2.1, seed * 300 + i, -1, 1)[:, 0]); ph = np.cumsum(f) / SR; src = ((ph % 1) ** 3 - .25).astype(np.float32) + .12 * r.standard_normal(L_).astype(np.float32); k = r.uniform(420, 760); y = band(src, k * .7, k * 1.3, 1) + .6 * band(src, 1000, 1900, 1) + .25 * band(src, 2200, 3200, 1); y *= np.maximum(syl - .30, 0) * talk * r.uniform(.4, 1); p = r.random(); o[:, 0] += y * math.cos(p * 1.57); o[:, 1] += y * math.sin(p * 1.57)
    return fade(filt(o * .35 / math.sqrt(n) * 2.4, bright, "low", 1), min(1.5, d / 4), min(2, d / 4))
def whoosh(d, seed=0, lo=70, hi=900, peak=.6):
    x = noise(d, 2, seed); t = np.linspace(0, 1, len(x))[:, None]; e = np.where(t < peak, (t / peak) ** 2.2, ((1 - t) / (1 - peak)) ** 1.6); return (band(x, lo, hi) * e * .7).astype(np.float32)
def boom(f=38, d=3.5): t = np.arange(int(d * SR)) / SR; return (np.sin(2 * np.pi * (f * t + 16 * (1 - np.exp(-t * 9)) / 9)) * np.exp(-t / d * 4.2) * np.minimum(1, t / .008) * .6).astype(np.float32)
def gull(seed=0): r = np.random.default_rng(seed); d = .55; t = np.arange(int(d * SR)) / SR; f = 1150 + 420 * np.sin(np.pi * t / d) + 40 * np.sin(2 * np.pi * 26 * t); y = np.sin(2 * np.pi * np.cumsum(f) / SR) + .5 * np.sin(4 * np.pi * np.cumsum(f) / SR); return fade((y * .1).astype(np.float32), .05, .25)
def tick(a=1, f=2600): return hit(f, .06, ((1, 1, .004), (1.7, .6, .003), (.42, .6, .008)), 5, 9000) * .2 * a
def swallow(seed): r = np.random.default_rng(seed); o = np.zeros(int(.5 * SR), np.float32); [o.__setitem__(slice(i, i + 1400), o[i:i + 1400] + np.sin(2 * np.pi * np.cumsum(np.linspace(r.uniform(4200, 5200), r.uniform(2800, 3600), 1400)) / SR) * np.hanning(1400) * .05) for i in range(0, int(.4 * SR), 2600)]; return o
def build():
    A = T.add
    # museum
    d = E(4) + .9; A(fade(band(noise(d), 60, 260) * .035 + band(noise(d), 1800, 5000) * .0016, 2, .02), 0); A(room(steps(5.2, .74, "stone", 2, .30), .6, rt=2.6), 1.0, .5, -.3)
    # title
    t = E(4) + 1.5; A(boom(34, 5), t + 1.0, .75); A(whoosh(4.2, 1, 50, 500), t - 1.2, .28); A(creak(1.6, 60, 2, .5), t + 6.6, .20)
    # village
    a = S(6) - 1.5; A(water(S(8) - a, 1), a, .95); A(wind(S(8) - a, .5, 2), a, .10); [A(gull(i), a + q, .16, p) for i, q, p in ((1, 2.2, .5), (2, 2.75, .45), (3, 6.4, -.6))]; [A(wood(f, i, .6), S(6) - 1 + q, .22, .2) for i, (q, f) in enumerate(((3.0, 170), (3.62, 180), (4.3, 165)))]; A(fire(S(8) - WD(6, "night"), 3), WD(6, "night"), .30); [A(creak(1.2, 80 + 10 * i, i, .6), WD(6, "night") + 1.2 + 2.6 * i, .16, .3) for i in range(3)]
    a = S(8) - .6; b = WD(8, "bronze") - .35; A(fire(b - a + .5, 4), a, .85); A(rumble(b - a, 40, 160, .5, 4), a, .30); x = band(noise(b - a - 1.0), 700, 5200) * .10; A(fade(x, 1.0, 1.0), a + .6, .22); [A(metal(1900, i, 1, 1.4), b + .15 + i * 1.6, .20 - .05 * i, .2) for i in range(2)]
    # the chart: lines being drawn, softly
    [A(tick(.8, 1900), WD(10, w), .5) for w in ("forty", "fifty", "sixty")]
    # ice
    a = S(11) - .5; A(wind(S(13) - a, 1, 5), a, .30); k = WD(11, "ice") + .1; A(hit(140, 1.6, ((1, 1, .3), (2.7, .6, .12), (5.1, .4, .06)), 7, 5000) * .4, k, .55); A(crackle(1.0, 160, 7, 900, 7000, .7), k, .5); y = np.sin(2 * np.pi * np.cumsum(np.geomspace(1500, 180, int(.9 * SR))) / SR) * np.exp(-np.linspace(0, 7, int(.9 * SR))); A((y * .12).astype(np.float32), k + .12, .5, .3); d = WD(11, "walked") - k - .4; A(fade(filt(rumble(d, 30, 200, 1.4, 9), 170), .3, .4), k + .4, .60); A(steps(E(11) + 1.6 - WD(11, "walked"), .66, "snow", 3), WD(11, "walked"), .30, -.1)
    A(steps(S(13) - S(12) - 1, .64, "snow", 4), S(12), .22, -.35); A(steps(S(13) - S(12) - 2, .80, "snow", 5), S(12) + 1.0, .11, .45)
    a = S(14) - .6; A(fire(S(15) - a - .5, 6), a, .75); A(wind(S(15) - a, .5, 7), a, .08)
    a = S(15) - 1; b = WD(15, "sink") - 1.1; A(water(b - a + .6, 8, .8), a, .75); A(wind(b - a + .5, .7, 8), a, .18); [A(creak(1.0, 70, 20 + i, .6), a + 2.4 + 3.4 * i, .20, .3) for i in range(2)]; A(boom(46, 2.2), b + .1, .55); y = noise(1.1, 2, 9); A(band(y, 300, 2600) * np.exp(-np.linspace(0, 7, len(y)))[:, None], b, .22); d = S(16) - 1.0 - b; A(fade(filt(rumble(d, 26, 260, 1.3, 10), 200), .2, 1.6), b + .1, .62)
    for i in range(26): t0 = b + .5 + rg.uniform(0, 1) ** 1.6 * (d - 1.4); f = rg.uniform(200, 520); L_ = np.arange(int(.09 * SR)) / SR; A((np.sin(2 * np.pi * (f * L_ + 1400 * L_ ** 2)) * np.exp(-L_ * 38) * .1).astype(np.float32), t0, .30, rg.uniform(-.4, .4))
    # a question
    a = S(16) - .6; A(wind(S(17) - a, .7, 11), a, .22); A(wood(120, 4, 1), E(16) + .5, .5, -.4); A(creak(1.3, 110, 30, .8), E(16) - .8, .26, -.4)
    for i in range(15): A(tick(.5, 1500 + 30 * i), np.interp(i, [0, 12, 12.01, 15], [WD(17, "twelve") - .4, WD(17, "twelve") + 1.6, WD(17, "fifteen") - .2, WD(17, "fifteen") + .9]), .45)
    h, c, k, g = WD(18, "harbours") - 1.2, WD(18, "armies") + .4, WD(18, "large") + .1, WD(18, "kings"); A(water(c - h + .3, 12, .7), h - .3, .70); [A(creak(1.1, 60 + 14 * i, 40 + i, .8), h + .1 + i * .8, .26, .5 - .5 * i) for i in range(2)]; A(gull(5), h + .5, .16, -.5); A(fire(k - c + .3, 12), c - .3, .5); A(wind(k - c + .3, .8, 12), c - .3, .22)
    for i, q in enumerate(np.arange(k, g - .2, .47)): A(metal(1650 + 60 * (i % 3), i, .8, .10), q + rg.uniform(-.05, .05), .26, .4 - .2 * (i % 4)); A(wood(210, i, .5), q + .02, .16, .2)
    A(wind(S(19) - g, .5, 13), g, .12); A(creak(2.0, 74, 50, 1), WD(18, "door") - .2, .34); a = S(19) - .4
    for i in range(int((S(20) - a - .8) / 1.18)): d = .62; y = band(noise(d, 2, 60 + i), 900, 5200) * (np.sin(np.linspace(0, np.pi, int(d * SR))) ** 1.4)[:, None]; A(y, a + i * 1.18, .13 * (1 if i % 3 else .7), -.2)
    [A(wood(230 - 20 * i, 70 + i, .7), a + q, .20, .4) for i, q in enumerate((1.0, 1.4, 1.8, 5.2, 5.6))]
    # water words: every word is a drop
    for i in range(14): f = 520 + 60 * ((i * 5) % 9); L_ = np.arange(int(.16 * SR)) / SR; A((np.sin(2 * np.pi * (f * L_ + 1500 * L_ ** 2)) * np.exp(-L_ * 30) * .2).astype(np.float32), S(21) + .3 + i * (E(21) - 1.9 - S(21)) / 13, .40, rg.uniform(-.5, .5))
    a = S(22) + .9; A(water(S(23) - a - 1, 14, .8), a, .70); A(rumble(S(23) - a, 60, 200, .5, 14), a, .2)
    # Aventicum, and after
    a = S(24) - .4; A(wind(S(25) - a - 1, .4, 15), a, .06); [A(swallow(i), a + q, .30, p) for i, q, p in ((1, 1.0, .5), (2, 3.1, -.4), (3, 6.6, .3), (4, 9.2, -.6))]; A(steps(5, .70, "stone", 8), a + .5, .10, .3); A(water(4.5, 15, .5), WD(24, "planted"), .16)
    for i in range(24): A(tick(.35, 900), S(25) + (S(26) - 1.4 - S(25)) * (i / 24), .4, rg.uniform(-.6, .6))
    a = S(26) - .5; A(wind(S(27) - a - .6, 1, 16, 360), a, .30); g_ = WD(26, "goats")
    for i, q in enumerate((-2.0, -1.2, -.1, .7)): A(metal(820 + 45 * (i % 2), 80 + i, .7, .30), g_ + q, .22, .5)
    A(crackle(E(26) + 2 - WD(26, "winter"), 26, 17, 2500, 9000, .25), WD(26, "winter"), .4)
    # silver
    [A(metal(2500 + 170 * ((i * 4) % 7), 90 + i, .5, .35), WD(28, "buried") + i * .17, .24, .7 * math.sin(i * 1.3)) for i in range(11)]; A(boom(32, 4), WD(28, "cathedral") - .4, .45)
    A(water(2.6, 18, .9), WD(29, "spring") - .5, .55); A(fire(2.0, 18), WD(29, "bull") - .3, .55); A(wind(4, .5, 18), WD(29, "several"), .12)
    a = S(30) - .4; [A(metal(1500 + 130 * ((i * 5) % 6), 110 + i, 1, .9), a + .8 + i * (WD(30, "laughed") - a) / 9, .13, .5 * math.sin(i)) for i in range(9)]
    # two hundred years
    a = S(32); b = S(33) - 2.4
    for i in range(int((b - a) / .30)): A(tick(.35, 700 + 40 * (i % 5)), a + i * .30, .34, .3 * math.sin(i * .7))
    A(whoosh(2.4, 20, 50, 420, .85), b - 1.6, .45); A(boom(36, 4), b + .6, .8)
    # Basel: snow, a river, and work far away
    a = S(33) + .3; A(wind(S(36) - a, .9, 21, 380), a, .30); A(rumble(S(36) - a, 50, 210, .7, 21), a, .20); [A(room(metal(392, 130 + i, 1, 2.6), .7, rt=4), a + 1.2 + 3.4 * i, .30, -.4) for i in range(3)]
    k = S(35) + .6
    for i, q in enumerate(np.arange(k, E(35) + 4.8, .92)): A(room(wood(150 + 14 * (i % 2), i, .9), .5, rt=2.2), q + (.31 if i % 3 == 2 else 0), .30 + .012 * i, .25)      # hammers. They stop.
    A(room(wood(140, 200, 1.1), .6, rt=3), E(35) + 5.35, .55, .25); A(wind(E(37) + 2.8 - S(36) - .5, .6, 22, 300), S(36) + .5, .16); A(room(wood(96, 210, 1.2), .6, rt=3), E(37) + 1.6, .5)
    t = E(37) + 5.4; A(creak(2.6, 42, 60, 1), t + .2, .34); A(boom(30, 5), t + .9, .6)
    a = S(39) - .8; b = WD(39, "names") - 1.5; A(wind(b - a + 1.2, .6, 23), a, .18); [A(creak(.7, 130 + 30 * (i % 2), 70 + i, .7), a + .6 + i * 1.02, .20, .2 - .1 * i) for i in range(int((b - a) / 1.02))]
    # stars, rider, train
    a = S(40) - 1; A(wind(S(42) - a - .6, .5, 24, 300), a, .12); a = S(42) - .8; A(wind(S(43) - a, 1, 25), a, .30)
    for i in range(int((S(43) - .6 - a) / .52)): [A(wood(130 + 20 * j, i * 5 + j, .35), a + i * .52 + j * .11, .13, -.5 + .16 * i) for j in range(3)]
    a = S(43) - .5; b = WD(43, "less") - .8; c = S(44) - .5; A(wind(b - a, .7, 26), a, .15); x = fade(band(noise(2.2, 2, 27), 500, 6500), .1, 1.6); A(x, a + .9, .20); y = sum(np.sin(2 * np.pi * f * np.arange(int(1.6 * SR)) / SR + i) for i, f in enumerate((587, 698, 880))) * np.hanning(int(1.6 * SR)) ** .4 * .05; A(room(np.column_stack([y, y]).astype(np.float32), .8, rt=3.5), a + 1.3, .28, .1); t, st, i = a + 2.4, .62, 0
    while t < c - .25:
        g = .10 + .17 * min(1, max(0, (t - b + .8) / 1.6)); e = min(1, (c - t) / .8 + .15); [A(wood(88 + 10 * j, i * 3 + j, 1.2), t + j * .10, g * e, -.1 + .2 * j) for j in range(2)]; A(band(noise(.16, 2, i), 200, 1800) * np.hanning(int(.16 * SR))[:, None], t, .10 * e); t += st; st = max(.40, st * .955); i += 1
    A(fade(rumble(c - b, 40, 170, 1, 28), .6, .5), b, .38)
    # the lake falls
    a = S(44) - .5; A(wind(S(45) - a, 1, 29, 460), a, .26); [A(gull(10 + i), a + q, .13, p) for i, q, p in ((1, 1.4, -.5), (2, 5.8, .5))]; A(crackle(S(45) - a, 7, 30, 300, 1500, .5), a, .3); A(room(steps(4.2, .8, "stone", 31, .7), .4, rt=1.6), S(45) + .3, .13)
    a = S(48) - .3; [A(fade(band(noise(.7, 2, 140 + i), 1200, 7000), .2, .4), a + q, .10) for i, q in enumerate((.6, 3.2))]; A(fire(E(48) + 2 - a, 32), a, .22)
    a = S(49) - .8; d = E(49) + 2.2 - a; w_ = water(d, 33) * np.linspace(1, 0, int(d * SR))[:, None] ** 1.3; A(w_, a, .85); a = S(51) - .9; A(water(S(52) - .6 - a, 34, .5), a, .35)
    # timetables
    a = S(54) - .6; b = S(55) - .35 - 1.55; i = 0
    while a + i * .5 < b: A(room(hit(1100 if i % 2 else 820, .12, ((1, 1, .010), (2.3, .5, .006), (.4, .8, .016)), 6, 7000), .25, rt=1.8), a + i * .5, .13 + .15 * i / ((b - a) / .5)); i += 1
    for j in range(int((b - a - 1) * 7)): t = a + 1 + j / 7 + rg.uniform(-.03, .03); A(tick(.5, 1700 + 500 * rg.random()), t, .12 + .20 * (t - a) / (b - a), rg.uniform(-.7, .7))
    A(fade(rumble(b - a, 34, 130, 1, 35), 4, .02), a, .5)
    # now: the city, all at once
    a = S(55) - .35; b = S(56) - .5; x = band(noise(b - a + .6, 2, 36), 70, 900) * .30 + band(noise(b - a + .6, 2, 37), 1500, 7000) * .10; A(fade(x, .01, .6), a, .62); y = room(np.column_stack([metal(1180, 150, 1, .5)] * 2), .3, rt=1.2); [A(y, a + q, .5, -.4) for q in (.35, .62)]; A(crowd(b - a + .6, 18, 38, 1800), a, .5)
    un = WD(56, "except") - .1; [A(fade((np.sin(2 * np.pi * f * np.arange(int(.18 * SR)) / SR) * .10).astype(np.float32), .01, .14), t, .5) for f, t in ((880, un + .1), (660, un + 1.25), (554, un + 1.40))]
    a = WD(57, "isn't") - 1.0; b = WD(57, "village") - .9; A(crowd(b - a + .5, 26, 39, 2600), a, .34); a2 = WD(58, "greatest") - .9; A(crowd(S(59) - 1.5 - a2, 30, 40, 2600), a2, .40); [A(gull(20 + i), a2 + q, .05, p) for i, q, p in ((1, 1.6, .5), (2, 4.0, -.3))]
    h = WD(57, "half"); 
    for i in range(110): A(tick(.4, 600 + 500 * rg.random()), h - .1 + rg.random() * 1.8, .10, rg.uniform(-.7, .7))
    k = WD(58, "walk") - .3
    for i in range(110): A(tick(.4, 1400 + 1600 * rg.random()), k + rg.random() * 2.6, .07, rg.uniform(-.7, .7))
    # the lake again, the glass case
    a = E(58) + 1.3; A(water(WD(59, "behind") - a, 41, .8), a, .55); a = WD(59, "behind") - .6; d = S(64) - a - 1; A(fade(band(noise(d, 2, 42), 60, 260) * .035, 1.5, 2), a, .9); a = S(60) + .3; b = S(61); n = 114
    for i in range(n): A(tick(.35, 1500 if i % 10 else 900), a + (b - a) * (.5 - math.asin(1 - 2 * (i + .5) / n * .999) / math.pi if False else (i + .5) / n), .16 if i % 10 else .36)
    A(creak(2.0, 50, 90, 1), S(61) - .2, .22); a = WD(61, "spring") - .3; A(whoosh(E(61) - a + 1.0, 43, 40, 500, .86), a, .45); A(boom(33, 5), E(61) - .15, .8); A(room(steps(4.5, .76, "stone", 44, .6), .7, rt=2.8), S(62) - .5, .24, -.2)
    # the station
    a = S(67) - .7; up = WD(67, "looked", 0, True) + .35; A(fade(band(noise(up - a, 2, 45), 80, 700), .8, .05) * .3, a, .35); A(steps(up - a - .1, .60, "stone", 46), a, .30); A(room(crowd(up - a, 24, 47, 900), .5, rt=3), a, .28)
    d = S(69) - .8 - up; x = room(crowd(d, 90, 48, 1900), .75, rt=4.6, dark=2600); e = np.interp(np.arange(len(x)) / SR, [0, .05, 2.5, 6, d - 5, d], [1, 1, .75, .34, .22, 0]).astype(np.float32); A(x * e[:, None], up, .62); y = sum(np.sin(2 * np.pi * f * np.arange(int(.9 * SR)) / SR) * np.exp(-np.arange(int(.9 * SR)) / SR * 3) * (np.arange(int(.9 * SR)) / SR > o_) for f, o_ in ((523, 0), (659, .22), (784, .44))) * .05; A(room(np.column_stack([y, y]).astype(np.float32), .85, rt=5), up + .4, .30); A(room(steps(6, .33, "stone", 49), .7, rt=4), up, .16)
    # winters
    a = S(69) - 1; w = WD(69, "warm") - 1; A(wind(w - a + 1, .8, 50, 330), a, .26); d = WD(69, "open") - w; x = band(noise(d, 2, 51), 1200, 9000) * .06 * slow(d, .4, 51, .5, 1, 2)
    for i in range(int(d * 2.2)): f = rg.uniform(2100, 5200); L_ = np.arange(int(rg.uniform(.05, .16) * SR)) / SR; y = np.sin(2 * np.pi * (f * L_ + rg.uniform(-3000, 3000) * L_ ** 2)) * np.hanning(len(L_)) * .03; j = int(rg.uniform(0, d - .3) * SR); p = rg.random(); x[j:j + len(y), 0] += y * p; x[j:j + len(y), 1] += y * (1 - p)
    A(fade(x, 1.2, 1.0), w, .75); A(boom(40, 2.5), WD(70, "closed"), .30)
    # X-ray
    a = S(71) - .8; d = E(72) + 3.4 - a; t = np.arange(int(d * SR)) / SR; y = (np.sin(2 * np.pi * 100 * t) + .4 * np.sin(2 * np.pi * 200 * t) + .2 * np.sin(2 * np.pi * 300 * t)) * .03; A(fade(np.column_stack([y, y]).astype(np.float32), 1.5, 2.6), a, .45); A(fade(band(noise(3.0, 2, 52), 2000, 6000) * .05, .3, .5), a + .3, .4)
    # three small stones
    A(room(rattle(((.0, .55), (.52, .75), (1.02, .60), (1.62, .85), (2.10, .5)), 7), .16, rt=1.3, dark=4000), E(73) + 5.2, .62)
if __name__ == "__main__":
    build(); o = T.a[:int(TOTAL * SR)]; o = filt(o, 26, "high"); print("peak", np.abs(o).max(), "rattle at", E(73) + 5.2); sf.write(f"{WORK}/foley.wav", o, SR, subtype="FLOAT")
