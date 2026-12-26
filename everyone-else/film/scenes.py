"""Every shot in the film. A scene is (start, end, draw(c, t, d, g)): t local, d length, g global seconds."""
from engine import *; from geo import *; import json, re, glob, functools
TL = json.load(open(f"{WORK}/timeline.json")); SEG = TL["seg"]; END = TL["end"]
S = lambda i: SEG[i]["start"]; E = lambda i: SEG[i]["end"]
_n = lambda w: re.sub(r"[^a-z0-9]", "", w.lower())
def WD(i, word, k=0):
    """Global time at which the k-th 'word' of a segment is spoken."""
    h = [w for w in SEG[i]["words"] if _n(w[0]).startswith(_n(word))]
    return h[min(k, len(h) - 1)][1] if h else S(i)
def said(i, phrase, g0, after=None):
    """Pair each printed word with the moment it is spoken."""
    ws = SEG[i]["words"]; t0 = WD(i, after) if after else S(i); j = next((k for k, w in enumerate(ws) if w[1] >= t0 - .01), 0); out = []; last = t0
    for p in phrase.split():
        for k in range(j, min(j + 5, len(ws))):
            if _n(ws[k][0])[:4] == _n(p)[:4]: last = ws[k][1]; j = k + 1; break
        else: last += .22
        out.append((p, last - g0))
    return out
SC = []
def scene(a, b, fi=0.0, fo=0.0):
    def d(f): SC.append((a, b, f, fi, fo)); return f
    return d
# ---------------------------------------------------------------- clay playback
@functools.lru_cache(8)
def _track(s): return json.load(open(f"{WORK}/clay/{s}/track.json"))
DUR = dict(cottage=17, walk=13, sit=24, back=14, rings=17, other=10, wings=14, swap=14, bottleneck=27, rise=17); DUR["pass"] = 15
fit_ = lambda shot, d: min(1.0, (DUR[shot] - .1) / d)          # slow a shot down a touch if the narration outlasts it
_cl = {}
def clay(c, shot, t, a=1.0, tint=(1, 1, 1), gain=1.0, speed=1.0):
    d = f"{WORK}/clay/{shot}/i"; n = _cl.setdefault(shot, len(glob.glob(d + "/*.jpg"))); f = min(n - 1, max(0, int(t * 24 * speed + 1e-6)))
    im = cv2.imread(f"{d}/{f:05d}.jpg")[..., ::-1]; im = cv2.resize(im, (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32) / 255
    im = np.clip(im + .30 * (im - cv2.GaussianBlur(im, (0, 0), 1.6)), 0, 1) * gain * np.array(tint, np.float32)
    im = np.dstack([np.clip(im, 0, 1) * 255, np.full((H, W), 255, np.float32)]).astype(np.uint8); c.drawImage(to_img(im), 0, 0, skia.SamplingOptions(), skia.Paint(Alphaf=clamp(a)))
def pt(shot, name, t, speed=1.0):
    T = _track(shot)[name]; f = min(len(T) - 1.001, max(0, t * 12 * speed)); i = int(f); u = f - i; return lerp(T[i][0], T[i + 1][0], u) * W, lerp(T[i][1], T[i + 1][1], u) * H
def road(shot, t, i0=0, i1=30, speed=1.0): return smooth([pt(shot, f"l{i}", t, speed) for i in range(i0, i1)])
def pin(c, t, s, x, y, a, size=27, **k):
    if a <= .003: return
    c.drawPath(poly([(x - 9, y + size), (x + 9, y + size), (x, y + size + 17)], True), skia.Paint(AntiAlias=True, Color=rgb(PAPER, a))); tag(c, t, s, x, y, size, a, **k)
def plate(c, name, t, d, a=1.0, dx=26, dy=6, z0=1.0, z1=1.07, dz=.05, tint=WARM, gamma=1.0, bright=1.0, cx=W / 2, cy=H / 2):
    u = t / max(d, .01); put_gray(c, Plate.get(name, gamma=gamma, bright=bright).frame(lerp(-dx, dx, u), lerp(-dy, dy, u), lerp(z0, z1, u), dz * u, cx, cy), a, tint)
def black(c, a): c.drawRect(skia.Rect.MakeWH(W, H), skia.Paint(Color=rgb((8, 8, 9), a)))
def chapter(num, title):
    def f(c, t, d, g):
        a = env(t, d, .8, .7); k = eo(t, .5, 1.7); text(c, num, W / 2, H / 2 - 62, 26, GREY, a, "Regular", "c", track=5); tag(c, g, title, W / 2, H / 2 + 14, 50, a * ss(t, .25, .9), reveal=k, minw=tw(title, 50, "Medium"), seed=len(title))
    return f
CH = 4.3
def under(c, s, x, y, size=24, a=1.0, col=GREY): text(c, s, x, y, size, col, a, align="c")

# ================================================================ COLD OPEN
A1 = E("a01") + .5
@scene(0, A1, 2.6, .5)
def a01(c, t, d, g):
    clay(c, "cottage", max(0, t - .6)); snow(c, t, 150, .55 * ss(t, 1, 4)); place(c, t - 2.2, "Woolsthorpe, Lincolnshire", "25 December 1642 (Old Style)", ss(t, 2.4, 3.2))
@scene(A1, S("a03") - .5, .5, .35)
def a02(c, t, d, g):
    plate(c, "quartpot", t, d, dx=18, z1=1.10); dust(c, t); k = eo(t, 1.6, 2.8)
    x = 400; y0, y1 = 322, 862
    for q, a, b in ((hand_line(x, y0, x, y1, 3, 4), 1.6, 2.8), (hand_line(x - 26, y0, x + 26, y0, 5, 2), 1.5, 1.9), (hand_line(x - 26, y1, x + 26, y1, 6, 2), 2.6, 3)): glow_path(c, partial(q, eo(t, a, b)), EMBER, .95, 5)
    text(c, "1 quart", x - 52, 585, 38, PAPER, ss(t, 2.4, 3.2), "Medium", "r"); text(c, "about 1.1 litres", x - 52, 628, 23, mix(GREY, PAPER, .4), ss(t, 2.8, 3.6), align="r"); status(c, t, "illus", ss(t, .5, 1.2))
W1 = S("a04") - .45
@scene(S("a03") - .5, W1, .35, 0)
def a03(c, t, d, g):
    clay(c, "walk", t * fit_("walk", d)); k = ss(t, 3.0, d - .5); tt = t * fit_("walk", d); u = (tt * .92 + 1.15) / 1.5; i = int(u); front = lerp(pt("walk", f"l{i}", tt)[0], pt("walk", f"l{i + 1}", tt)[0], u - i)      # the road still ahead of them
    c.save(); c.clipRect(skia.Rect.MakeLTRB(front, 0, W, H)); dashed(c, road("walk", tt, 2, 30), k, EMBER, ss(t, 2.8, 3.4) * .95, 4.5); c.restore()
    x, y = pt("walk", "house", t * fit_("walk", d)); pin(c, g, "Woolsthorpe", max(230, x), max(90, y - 60), ss(t, .8, 1.5)); x, y = pt("walk", "church", t * fit_("walk", d)); pin(c, g, "North Witham", min(W - 230, x), max(90, y - 50), ss(t, WD("a03", "next") - S("a03"), WD("a03", "next") - S("a03") + .7)); snow(c, t + 20, 130, .5)
@scene(W1, S("a06") - .7, 0, .5)
def a04(c, t, d, g): clay(c, "sit", t * fit_("sit", d)); snow(c, t + 33, 150, .55)
@scene(S("a06") - .7, S("a07") - .55, .5, .25)
def a06(c, t, d, g):
    q = "two women were sent to Lady Packenham at North Witham for something for him they sate down on a stile by the way & said there was no occasion for making haste for they were sure the child would be dead before they could get back".split(); st = (d - 1.9) / len(q)
    backdrop(c, g, "stile", .16); quote(c, t, [(w, .35 + i * st * .8) for i, w in enumerate(q)], 300, 235, 1320, 42, src=("John Conduitt, notes of a conversation with Isaac Newton", "31 August 1726"), hl=range(27, 32)); status(c, t, "record")
@scene(S("a07") - .55, S("a08") - .5, .1, .4)
def a07(c, t, d, g):
    w = WD("a07", "Isaac") - S("a07") + .55; backdrop(c, g, "newton", .13); z = 1 + .035 * t / d
    draw_print(c, g, "newton", W / 2, 500, 560, 730, ss(t, .15, .9), scale=z, cy=.10, zoom=1.22, seed=2); tag(c, g, "Isaac Newton", W / 2, 500 + 372 * z, 38, ss(t, w - .1, w + .15), reveal=ss(t, w, w + .55), minw=tw("Isaac Newton", 38, "Medium"), scale=z); under(c, "1642 to 1727", W / 2, 985, 24, ss(t, w + .9, w + 1.7))
@scene(S("a08") - .5, S("a09") - .6, .5, .5)
def a08(c, t, d, g): clay(c, "back", t * fit_("back", d)); snow(c, t + 50, 150, .55)
@scene(S("a09") - .6, E("a10") + 1.2, .5, .6)
def a09(c, t, d, g):
    w = WD("a09", "they", 0) - (S("a09") - .6); k = ss(t, w, w + 2.4); plate(c, "stile", t, d, dx=22, z1=1.09, tint=mix(WARM, COLD, k), bright=.9); fog(c, t, .34, .25, 7); snow(c, t + 70, 120, .5, col=mix(PAPER, ICE, k * .5)); status(c, t, "guess", k)
NAMES = "Ada Lovelace;Alan Turing;Marie Curie;Louis Pasteur;Rosa Parks;Mozart;Cleopatra;Confucius;Frida Kahlo;Ibn Sina;Galileo;James Watt;Hypatia;Gutenberg;Rosalind Franklin;Sun Tzu;Joan of Arc;Tolstoy;Mansa Musa;Emmy Noether;Shakespeare;Genghis Khan;Edison;Virginia Woolf;Ramanujan;Bach;Darwin;Napoleon;Harriet Tubman;Aristotle;Grace Hopper;Buddha;Lise Meitner;Copernicus;Sappho;Tesla;Rumi;Van Gogh;Euclid;Beethoven".split(";")
@scene(E("a10") + 1.2, S("b01") - .35, .3, .6)
def title(c, t, d, g):
    r = random.Random(5); T0 = d * .50
    for i, n in enumerate(NAMES):
        col, row = i % 5, i // 5; x = 210 + col * 375 + (row % 2) * 40 - 20 + r.uniform(-34, 34); y = 90 + row * 130 + r.uniform(-16, 16); s = r.uniform(23, 34); on = r.uniform(0, 1.6); off = T0 - .9 + r.uniform(0, 1.2); dist = math.hypot((x - W / 2) / 900, (y - H / 2) / 500)
        tag(c, g, n if t < off else "", x, y, s, ss(t, on, on + .35) * (1 - ss(t, off + .5 + dist * .5, off + 1.6 + dist * .5)) * .92, minw=tw(n, s, "Medium"), seed=i + 3)
    k = ss(t, T0 + .7, T0 + 1.5); tag(c, g, "EVERYONE ELSE", W / 2, H / 2, 92, k, seed=44, scale=1 + .02 * (t - T0) / 4, minw=tw("EVERYONE ELSE", 92, "Medium"), reveal=ss(t, T0 + 1.0, T0 + 2.1))

# ================================================================ I
@scene(S("b01") - .35 - 0, S("b01") + 0.01, 0, 0)
def _b0(c, t, d, g): pass
@scene(S("b01") - .3, S("b02") - .3, .3, .3)
def b01(c, t, d, g): text(c, "I", W / 2, H / 2 - 62, 26, GREY, env(t, d, .6, .4), align="c"); tag(c, g, "Understudies", W / 2, H / 2 + 14, 50, env(t, d, .5, .4), reveal=ss(t, .3, 1.2), minw=tw("Understudies", 50, "Medium"), seed=12)
def duo(c, t, g, n1, l1, d1, n2, l2, d2, t2, k1={}, k2={}, a=1.0, w=440, h=580, y=480, t1=.1, x1=560, x2=1360):
    draw_print(c, g, n1, x1, y, w, h, a * ss(t, t1, t1 + .7), rot=-.7, **k1); tag(c, g, l1, x1, y + h / 2 + 22, 32, a * ss(t, t1 + .4, t1 + .8), seed=4, reveal=ss(t, t1 + .5, t1 + 1.2), minw=tw(l1, 32, "Medium")); under(c, d1, x1, y + h / 2 + 100, 24, a * ss(t, t1 + .9, t1 + 1.5))
    draw_print(c, g, n2, x2, y, w, h, a * ss(t, t2, t2 + .7), rot=.8, **k2); tag(c, g, l2, x2, y + h / 2 + 22, 32, a * ss(t, t2 + .4, t2 + .8), seed=9, reveal=ss(t, t2 + .5, t2 + 1.2), minw=tw(l2, 32, "Medium")); under(c, d2, x2, y + h / 2 + 100, 24, a * ss(t, t2 + .9, t2 + 1.5))
def vert(c, x, y, sz, a, dots):  # the two rival notations for the same idea
    if dots: text(c, "x", x, y, sz, PAPER, a, "Regular", "c"); dot(c, x + 2, y - sz * .72, sz * .055, EMBER, a, 8)
    else: text(c, "dx", x, y - sz * .16, sz * .62, PAPER, a, "Regular", "c"); rule(c, x - sz * .42, x + sz * .42, y, 1, a, 4, EMBER); text(c, "dt", x, y + sz * .56, sz * .62, PAPER, a, "Regular", "c")
@scene(S("b02") - .3, S("b03") - .3, .3, .3)
def b02(c, t, d, g):
    o = S("b02") - .3; backdrop(c, g, "newton", .10); t2 = WD("b02", "Paris") - o; duo(c, t, g, "newton", "Isaac Newton", "1665 to 1666, unpublished", "leibniz", "Gottfried Leibniz", "1675", t2, dict(cy=.10, zoom=1.22, seed=2), dict(cy=.05, zoom=1.12, seed=3))
    vert(c, W / 2, 400, 110, ss(t, 2.2, 3), True); vert(c, W / 2, 620, 110, ss(t, WD("b02", "worked", 1) - o, WD("b02", "worked", 1) - o + .7), False); status(c, t, "record")
@scene(S("b03") - .3, S("b04") - .3, .3, .3)
def b03(c, t, d, g):
    o = S("b03") - .3; tl = WD("b03", "letter") - o; tw_ = WD("b03", "Wallace") - o; k = eo(t, tl + .1, tl + 4.2); V = views((8, 47, 13), (62, 24, 11.5), ss(t, tl - .6, tl + 3.4)); m = ss(t, tl - 1.0, tl - .1)
    if m > 0: lines(c, V, coast("50"), GREY, .55 * m, 1.3)
    if m < 1: draw_print(c, g, "darwin", 560, 500, 470, 620, ss(t, 1.0, 1.7) * (1 - m), rot=-.6, cy=.1, seed=5); tag(c, g, "Charles Darwin", 560, 832, 32, ss(t, 1.4, 1.8) * (1 - m), seed=8); draw_print(c, g, "darwintree", 1290, 500, 420, 600, ss(t, WD("b03", "sitting") - o, WD("b03", "sitting") - o + .7) * (1 - m), rot=1.2, cy=0, zoom=1.0, seed=6, inv=False, shade=0); under(c, "Notebook B, 1837", 1290, 880, 24, ss(t, WD("b03", "sitting") - o + .8, WD("b03", "sitting") - o + 1.6) * (1 - m))
    if m > 0:
        route = [(127.4, .8), (118, -4), (106.8, -6), (95, 3), (80, 6), (58, 11), (45, 12), (38, 19), (32.5, 29.9), (25, 34), (11, 37.5), (-5.5, 36), (-10, 41), (-5, 49.4), (.05, 51.3)]; x, y = V.xy([p[0] for p in route], [p[1] for p in route]); dashed(c, smooth(list(zip(x, y))), k, EMBER, m, 4.5)
        pin(c, g, "Ternate", x[0], y[0] - 62, m * ss(t, tl + .1, tl + .6)); pin(c, g, "Down House, Kent", x[-1] + 10, y[-1] - 66, m * ss(t, tl + 3.7, tl + 4.3))
        draw_print(c, g, "wallace", 1610, 690, 300, 390, ss(t, tw_ - .2, tw_ + .5), rot=1, seed=7, cy=.08, zoom=1.75); tag(c, g, "Alfred Russel Wallace", 1610, 905, 24, ss(t, tw_ + .1, tw_ + .5), seed=11)
    status(c, t, "record")
@scene(S("b04") - .3, S("b05") - .35, .3, .3)
def b04(c, t, d, g):
    o = S("b04") - .3; tt = WD("b04", "different") - o; duo(c, t, g, "bell", "Alexander Graham Bell", "patent application", "gray", "Elisha Gray", "patent caveat", tt + .3, dict(cy=.1, seed=8), dict(cy=.1, seed=9), t1=tt - .4)
    a = ss(t, .3, 1.0); text(c, "14", W / 2, 420, 92, PAPER, a, "Medium", "c"); text(c, "FEBRUARY", W / 2, 470, 26, PAPER, a, "Regular", "c", 4); text(c, "1876", W / 2, 520, 34, GREY, a, "Regular", "c"); k = WD("b04", "day") - o; glow_path(c, partial(hand_circle(W / 2, 445, 118, 122, 4), eo(t, k - .3, k + .7)), EMBER, .95, 6); under(c, "US Patent Office", W / 2, 620, 24, ss(t, WD("b04", "office") - o, WD("b04", "office") - o + .7)); status(c, t, "record")
MULT = [("Solution of the three-body problem", "Clairaut, Euler, D'Alembert"), ("Discovery of the planet Neptune", "Adams, Leverrier"), ("Discovery of sun spots", "Galileo, Fabricius, Scheiner, Harriott"), ("Nebular hypothesis", "Kant, Laplace"), ("Parallax of a star", "Bessel, Struve, Henderson"), ("Decimal fractions", "Stevinus, Burgi, Rudolff"), ("Logarithms", "Burgi, Napier-Briggs"), ("Calculus", "Newton, Leibnitz"), ("Principle of least squares", "Gauss, Legendre"), ("Law of gases", "Boyle, Marriotte"), ("Discovery of oxygen", "Scheele, Priestley"), ("Isolation of nitrogen", "Rutherford, Scheele"), ("The periodic law", "Lothar Meyer, Mendeleeff"), ("Molecular theory", "Ampere, Avogadro"), ("Reduction of aluminum", "Hall, Heroult, Cowles"), ("Telescope", "Lippershey, Digges, Metius, Jansen"), ("Microscope", "Johannides, Drebbel, Galileo"), ("Photography", "Daguerre-Niepce, Talbot"), ("Color photography", "Cros, Du Hauron"), ("Thermometer", "Galileo, Drebbel, Sanctorius, Fludd"), ("Pendulum clock", "Burgi, Galileo, Huygens"), ("Conservation of energy", "Mayer, Joule, Helmholtz, Colding"), ("Telegraph", "Henry, Morse, Cooke-Wheatstone"), ("Microphone", "Hughes, Edison, Berliner, Blake"), ("The phonograph", "Edison, Scott, Cros"), ("Self-exciting dynamo", "Varley, Siemens, Wheatstone, Ladd"), ("Telephone", "Bell, Gray"), ("Ether as an anaesthetic", "Long, Robinson, Liston, Morton"), ("Theory of natural selection", "Darwin, Wallace"), ("Laws of heredity", "Mendel, De Vries, Correns"), ("Theory of the emotions", "James, Lange"), ("Theory of color", "Young, Helmholtz"), ("Sewing machine", "Thimmonier, Howe, Hunt"), ("Balloon", "Montgolfier, Rittenhouse-Hopkins"), ("Reapers", "Hussey, McCormick"), ("Steam boat", "Fulton, Jouffroy, Rumsey, Stevens"), ("Printing", "Gutenberg, Coster"), ("Typewriter", "Beach, Sholes, Wheatstone"), ("Trolley car", "Van Doeple, Sprague, Siemens, Daft"), ("Stereoscope", "Wheatstone, Elliott")]
@scene(S("b05") - .35, S("b06") - .4, .3, .4)
def b05(c, t, d, g):
    o = S("b05") - .35; t1 = WD("b05", "hundred") - o; tq = WD("b05", "Inventions", 0) - .3 - o; u = eo(t, .8, t1 + .6) if t < t1 + .6 else 1; k = ss(t, tq - 1.0, tq - .1); off = u * (len(MULT) * 76 - 420) + max(0, t - t1) * 6
    for i, (n, who) in enumerate(MULT):
        y = 700 + i * 76 - off
        if -40 < y < H - 60: a = min(1 - abs(y - H / 2) / 560, clamp((900 - y) / 160)) * (1 - k) * ss(t, .2, 1); text(c, n, 170, y, 31, PAPER, a, "Medium"); text(c, who, 170, y + 29, 20, GREY, a)
    text(c, str(int(round(148 * u))), 1720, 590, 190, EMBER if u >= 1 else PAPER, (1 - k) * ss(t, .6, 1.4), "Light", "r"); text(c, "cases, two or more people each", 1720, 650, 24, GREY, (1 - k) * ss(t, 1, 1.8), align="r")
    if k > 0:
        words = [("Are", WD("b05", "Are", 0) - o), ("Inventions", WD("b05", "Inventions") - o), ("Inevitable?", WD("b05", "Inevitable") - o)]; x = W / 2 - tw("Are Inventions Inevitable?", 78, "Light") / 2
        for w, tm in words: a = ss(t, tm - .1, tm + .3); text(c, w, x, 520, 78, PAPER, a, "Light", blur=(1 - a) * 6); x += tw(w + " ", 78, "Light")
        xe = W / 2 + tw("Are Inventions Inevitable?", 78, "Light") / 2 - 22; glow_path(c, partial(hand_circle(xe, 494, 46, 62, 2), eo(t, words[2][1] + .7, words[2][1] + 1.6)), EMBER, .95, 6); under(c, "William F. Ogburn and Dorothy Thomas, Political Science Quarterly, March 1922", W / 2, 640, 24, ss(t, words[2][1] + .5, words[2][1] + 1.3))
    status(c, t, "record")
@scene(S("b06") - .4, WD("b06", "father") - .5, .4, .4)
def b06(c, t, d, g):
    o = S("b06") - .4; k = ss(t, WD("b06", "cholera") - o - 1.2, WD("b06", "cholera") - o); draw_print(c, g, "tesla", W / 2 - 0, 480, 520, 680, ss(t, .5, 1.3) * (1 - k), cy=.12, zoom=1.12, seed=10, scale=1 + .02 * t); tag(c, g, "Nikola Tesla", W / 2, 842, 36, ss(t, 1.0, 1.4) * (1 - k), seed=13); backdrop(c, g, "tesla", .09 * (1 - k))
    if k > 0: tt = t - (WD("b06", "cholera") - o - 1.2); plate(c, "sickbed", tt, d - (WD("b06", "cholera") - o - 1.2), k, dx=20, z1=1.09); dust(c, t, 60, .3 * k); place(c, tt - .6, "Gospić, Austrian Empire", "1873", k); status(c, t, "illus", k)
@scene(WD("b06", "father") - .5, S("b08") - .3, .4, .4)
def b06b(c, t, d, g):
    o = WD("b06", "father") - .5; tq = WD("b06", "perhaps") - o; backdrop(c, g, "sickbed", .30); draw_print(c, g, "tesla", 440, 500, 470, 620, ss(t, .1, .9), cy=.12, zoom=1.12, seed=10); tag(c, g, "Nikola Tesla", 440, 832, 32, ss(t, .4, .8), seed=13)
    quote(c, t, said("b06", "Perhaps I may get well if you will let me study engineering.", o, "perhaps"), 830, 330, 920, 48, src=("Nikola Tesla, My Inventions, 1919",), open_at=tq - 1.4, a=ss(t, tq - 1.5, tq - .9)); status(c, t, "record")
E0, E1 = (15, 50, 24), (17, 49, 17)
def europe(c, t, V, amt, col, a=1.0, C=None): lines(c, V, coast("50"), GREY, .30 * a, 1.1); add_img(c, lights(V, C if C is not None else cities(), col, 1.0, None) * amt, a)
@scene(S("b08") - .3, S("b09") - .4, .4, .4)
def b08(c, t, d, g):
    o = S("b08") - .3; tk = WD("b08", "lights") - o; V = views(E0, E1, t / d); C = cities(); x = (C[:, 0] - 15.3) ** 2 + ((C[:, 1] - 44.5) * 1.4) ** 2; on = 1 - ss_arr((t - tk) * 26 - np.sqrt(x), 0, 5) * 1.0
    lines(c, V, coast("50"), GREY, .30, 1.1); add_img(c, lights(V, C, (255, 206, 140), 1.0, on)); X, Y = V.xy(15.37, 44.55); pin(c, g, "Gospić", float(X), float(Y) - 60, ss(t, WD("b08", "hinge") - o - .3, WD("b08", "hinge") - o + .3)); status(c, t, "guess", ss(t, tk - .5, tk + .4))
def field(c, cx, cy, R, ph, a, rot):
    """Two coils, two currents a quarter-turn apart, one field that rotates."""
    ring = skia.Paint(AntiAlias=True, Color=rgb(GREY, a), Style=skia.Paint.kStroke_Style, StrokeWidth=2.5); c.drawCircle(cx, cy, R, ring)
    for ax, v, col in ((0, math.cos(ph), EMBER), (90, math.sin(ph), PAPER)):
        for s in (0, 180):
            q = math.radians(ax + s); x, y = cx + math.cos(q) * R * 1.02, cy + math.sin(q) * R * 1.02; c.save(); c.translate(x, y); c.rotate(ax + s); c.drawRoundRect(skia.Rect.MakeXYWH(-34, -62, 68, 124), 8, 8, skia.Paint(AntiAlias=True, Color=rgb((26, 26, 29), a)))
            for i in range(7): yy = -48 + i * 16; c.drawLine(-34, yy, 34, yy + 5, skia.Paint(AntiAlias=True, Color=rgb(mix((70, 68, 66), col, abs(v)), a), StrokeWidth=7, StrokeCap=skia.Paint.kRound_Cap))
            c.restore()
    glow_path(c, poly([(cx - math.cos(ph) * R * .66, cy - math.sin(ph) * R * .66), (cx + math.cos(ph) * R * .66, cy + math.sin(ph) * R * .66)]), EMBER, a * .9, 5); hx, hy = cx + math.cos(ph) * R * .66, cy + math.sin(ph) * R * .66
    for s in (2.6, -2.6): glow_path(c, poly([(hx, hy), (hx + 26 * math.cos(ph + s), hy + 26 * math.sin(ph + s))]), EMBER, a * .9, 5, 8)
    c.drawCircle(cx, cy, R * .36, skia.Paint(AntiAlias=True, Color=rgb((38, 37, 37), a))); c.drawCircle(cx, cy, R * .36, skia.Paint(AntiAlias=True, Color=rgb(PAPER, a), Style=skia.Paint.kStroke_Style, StrokeWidth=5))
    for i in range(8): q = rot + i * math.pi / 4; c.drawCircle(cx + math.cos(q) * R * .29, cy + math.sin(q) * R * .29, 7, skia.Paint(AntiAlias=True, Color=rgb(PAPER if i else EMBER, a)))
@scene(S("b09") - .4, S("b10") - .3, .4, .4)
def b09(c, t, d, g):
    o = S("b09") - .4; tm = WD("b09", "small") - o; tp = WD("b09", "published") - o; a2 = 1 - ss(t, tp - .5, tp + .1); draw_print(c, g, "ferraris", 450, 480, 430, 560, ss(t, .8, 1.6), rot=-.6, cy=.02, zoom=1.15, seed=14); tag(c, g, "Galileo Ferraris", 450, 782, 32, ss(t, 1.2, 1.7), seed=15); under(c, "University of Turin", 450, 850, 24, ss(t, 1.7, 2.4)); u = max(0, t - tm); field(c, 1290, 500, 235, u * 2.2, ss(t, tm - .3, tm + .6) * a2, u * 1.75 * ss(u, 0, 2)); under(c, "copper cylinder, 1885", 1290, 860, 24, ss(t, tm + 1, tm + 1.8) * a2)
    k = ss(t, tp, tp + .7)
    if k > 0:
        x0, x1, y = 850, 1770, 520; X = lambda m: lerp(x0, x1, m / 90); rule(c, x0, x1, y, eo(t, tp, tp + 1), k, 4, GREY)
        for lab, m in (("March", 0), ("April", 31), ("May", 61)): c.drawLine(X(m), y - 9, X(m), y + 9, skia.Paint(AntiAlias=True, Color=rgb(GREY, k), StrokeWidth=3)); text(c, lab, X(m) + 8, y + 40, 21, GREY, k)
        q = ss(t, tp + .8, tp + 1.3); dot(c, X(17), y, 11, EMBER, q, 14); tag(c, g, "Ferraris, Turin", X(17) + 40, y - 78, 27, q); text(c, "18 March 1888", X(17) + 40, y - 130, 22, PAPER, q, align="c"); tt = WD("b09", "Tesla") - o; q = ss(t, tt, tt + .5); dot(c, X(61), y, 11, PAPER, q, 10); tag(c, g, "Tesla, New York", X(61) + 60, y + 120, 27, q); text(c, "patents granted 1 May 1888", X(61) + 60, y + 180, 22, PAPER, q, align="c")
    status(c, t, "record")
@scene(S("b10") - .3, S("b11") - .5, .4, .4)
def b10(c, t, d, g):
    o = S("b10") - .3; tk = WD("b10", "lights") - o; V = views(E1, (13, 48, 15), t / d); C = cities(); x = (C[:, 0] - 7.68) ** 2 + ((C[:, 1] - 45.07) * 1.4) ** 2; on = ss_arr((t - tk) * 13 - np.sqrt(x), 0, 9); lines(c, V, coast("50"), GREY, .30, 1.1); add_img(c, lights(V, C, mix((255, 206, 140), ICE, .75), 1.0, on)); tn = WD("b10", "name") - o; f = ss(t, tn + .1, tn + .9); X, Y = V.xy(7.68, 45.07); pin(c, g, "Turin", float(X), float(Y) - 60, ss(t, tk, tk + .6))
    tag(c, g, "TESLA" if f < .5 else "FERRARIS", 1560, 860, 44, ss(t, tk + 1.2, tk + 1.9), minw=tw("FERRARIS", 44, "Medium"), scale=1, seed=17, reveal=1 if f < .02 else (1 - f * 2 if f < .5 else f * 2 - 1), col=PAPER if f < .5 else ICE); under(c, "on the motor", 1560, 942, 22, ss(t, tk + 1.4, tk + 2.1)); status(c, t, "guess")
@scene(S("b11") - .5, E("b12") + 1.2, .5, 1.3)
def b11(c, t, d, g):
    clay(c, "wings", t * fit_("wings", d)); o = S("b11") - .5; dust(c, t, 60, .3); x, y = pt("wings", "star", t * fit_("wings", d)); tag(c, g, "Nikola Tesla", x, y - 30, 26, ss(t, 1.2, 1.8), seed=13); w = WD("b11", "understudies") - o
    for i, n in enumerate(("u0", "u2")): x, y = pt("wings", n, t * fit_("wings", d)); tag(c, g, ("Dolivo-Dobrovolsky", "Ferraris")[i], x, y - 40 - i * 34, 24, ss(t, w + i * .5, w + .6 + i * .5), seed=20 + i)
def _ch(a, b, num, ti): SC.append((a, b, chapter(num, ti), 0, 0))
_ch(S("c01") - CH, S("c01") - .15, "II", "The rummage sale")

# ================================================================ II
@scene(S("c01") - .3, WD("c01", "money") - .35, .5, .3)
def c01(c, t, d, g): plate(c, "rummage", t, d, dx=30, z1=1.08); dust(c, t, 80, .35); place(c, t, "Lakeside School, Seattle", "1968", ss(t, .3, 1)); status(c, t, "illus")
@scene(WD("c01", "money") - .35, S("c03") - .3, .3, .3)
def c02(c, t, d, g):
    o = WD("c01", "money") - .35; plate(c, "terminal", t, d, dx=18, z1=1.10, tint=WARM); dust(c, t, 60, .3); b, k = WD("c02", "Bill") - o, WD("c02", "Kent") - o; pin(c, g, "Bill Gates", 300, 462, ss(t, b, b + .4), 32, seed=21); pin(c, g, "Kent Evans", 1475, 482, ss(t, k, k + .4), 32, seed=22); status(c, t, "illus")
@scene(S("c03") - .3, S("c04") - .4, .3, .4)
def c03(c, t, d, g):
    o = S("c03") - .3; tq = WD("c03", "We") - o; backdrop(c, g, "terminal", .26); quote(c, t, said("c03", "We were going to conquer the world.", o, "We"), 480, 400, 960, 58, src=("Bill Gates, TIME, 13 January 1997",), open_at=max(0, tq - 1.6)); status(c, t, "record")
@scene(S("c04") - .4, S("c05") - .3, .4, .5)
def c04(c, t, d, g):
    o = S("c04") - .4; tf = WD("c04", "fell") - o; plate(c, "shuksan", t, d, dx=14, z1=1.10, tint=(1, 1, 1), bright=.8); snow(c, t, 90, .4, 60, 20); a = ss(t, 1.0, 1.8); place(c, t, "Mount Shuksan, Washington", "28 May 1972", ss(t, .5, 1.2))
    black(c, .45 * ss(t, tf - .1, tf + 1.6))
    tag(c, g, "Kent Evans", 1300, 510, 32, ss(t, tf + .9, tf + 1.6), seed=22); text(c, "1955 to 1972", 1300, 585, 23, GREY, ss(t, tf + 1.4, tf + 2.1), align="c")
@scene(S("c05") - .3, S("c06") - .4, .5, .9)
def c05(c, t, d, g):
    o = S("c05") - .3; tq = WD("c05", "still") - .3 - o; plate(c, "phone", t, d, dx=14, z1=1.12, bright=.82); k = ss(t, tq - 1.2, tq - .3); black(c, .62 * k); quote(c, t, said("c05", "I still remember his phone number.", o, "still"), 440, 400, 1040, 58, src=("Bill Gates, TIME, 13 January 1997",), open_at=tq - 1.0, a=k * (1 - ss(t, d - 1.8, d - .8))); status(c, t, "record", k)
@scene(S("c06") - .4, S("c07") - .35, .5, .3)
def c06(c, t, d, g):
    o = S("c06") - .4; plate(c, "terminal", t + 14, d + 22, dx=18, z1=1.10); black(c, .15); tk, tp = WD("c06", "gone") - o, WD("c06", "Paul") - o; pin(c, g, "Bill Gates", 300, 462, ss(t, .1, .6), 32, seed=21); n = "Kent Evans" if t < tk + .4 else ("" if t < tp else "Paul Allen"); r = 1 - ss(t, tk - .1, tk + .4) if t < tk + .4 else ss(t, tp, tp + .7); pin(c, g, n, 1475, 482, ss(t, .1, .6), 32, seed=22, minw=tw("Kent Evans", 32, "Medium"), reveal=r); status(c, t, "illus")
PARENTS = "Charles Babbage;Ada Lovelace;Alan Turing;Konrad Zuse;John von Neumann;Grace Hopper;Tommy Flowers;John Atanasoff;Clifford Berry;J. Presper Eckert;John Mauchly;Jean Bartik;Claude Shannon;Maurice Wilkes;Tom Kilburn;Jack Kilby;Robert Noyce;Kathleen Booth;Douglas Engelbart;Alan Kay;Gary Kildall;Federico Faggin;Ted Hoff;Mary Allen Wilkes;Ken Thompson;Dennis Ritchie;John Backus;Ivan Sutherland;Victor Glushkov;Kristen Nygaard;Ole-Johan Dahl;Edsger Dijkstra;Louis Pouzin;Steve Wozniak;Chuck Peddle;Barbara Liskov".split(";")
@scene(S("c07") - .35, S("c08") - .3, .3, .3)
def c07(c, t, d, g):
    o = S("c07") - .35; ta = WD("c07", "take") - o; f = ss(t, ta + .1, ta + .8); tc = WD("c07", "Of", 0) - o; k = ss(t, tc - .3, tc + .3); pin(c, g, "Bill Gates" if f < 1 else "", W / 2, 500, ss(t, 0, .4) * (1 - k), 44, reveal=1 - f, minw=tw("Bill Gates", 44, "Medium"), seed=21); r = random.Random(8); status(c, t, "guess", 1 - k); status(c, t, "record", k)
    for i, n in enumerate(PARENTS): x = 205 + (i % 6) * 302 + (i // 6 % 2) * 26 - 13 + r.uniform(-10, 10); y = 130 + (i // 6) * 162 + r.uniform(-14, 14); on = tc + r.uniform(0, 2.4); tag(c, g, n, x, y, 22, ss(t, on, on + .4), seed=i + 30)
@scene(S("c08") - .3, S("c10") - .4, .3, .4)
def c08(c, t, d, g):
    o = S("c08") - .3; t1, t2, t3 = WD("c08", "Microsoft") - o, WD("c08", "somebody") - o, WD("c08", "kept") - o; te = WD("c08", "everyone") - o; t9 = S("c09") - o; backdrop(c, g, "contract", .20); y = 330; zz = ss(t, t9 + .4, t9 + 4.0)
    A = 1 - ss(zz, 0, .45); draw_print(c, g, "ibmpc", 1500, 330, 390, 290, ss(t, .3, 1) * A, rot=1.0, seed=24, shade=0); tag(c, g, "IBM", 1500, 512, 32, ss(t, .6, 1) * A, seed=25)
    def box(s, x, yy, on, sub): tag(c, g, s, x, yy, 32, ss(t, on, on + .4) * A); under(c, sub, x, yy + 62, 21, ss(t, on + .4, on + 1) * A)
    box("Microsoft", 960, 350, t1, "1980"); box("Seattle Computer Products", 330, 350, t2, "wrote 86-DOS"); dashed(c, hand_line(560, 350, 838, 350, 3), eo(t, t2 + .3, t2 + 1.1), PAPER, .8 * A, 4, 8); dashed(c, hand_line(1080, 350, 1272, 345, 4), eo(t, t1 + .4, t1 + 1.1), PAPER, .8 * A, 4, 8)
    glow_path(c, partial(smooth([(960, 440), (956, 540), (962, 640)]), eo(t, t3 + .3, t3 + 1.4)), EMBER, .95 * (1 - ss(zz, 0, .4)), 6); tag(c, g, "everyone else", 960, 720, 44, ss(t, te, te + .5), seed=44, reveal=ss(t, te, te + .7), minw=tw("everyone else", 44, "Medium"))
    if zz > 0:
        gx, gy = np.meshgrid(np.arange(90, W - 60, 46.0), np.arange(84, H - 120, 42.0)); xx, yy = gx.ravel(), gy.ravel(); D_ = np.hypot(xx - 960, (yy - 720) * 1.25); od = np.argsort(D_ + np.random.default_rng(4).normal(0, 46, len(D_))); m = len(od) * zz
        for q, i in enumerate(od[: int(m) + 1]):
            if abs(xx[i] - 960) < 235 and abs(yy[i] - 720) < 66: continue
            x, y = float(xx[i]), float(yy[i]); al = clamp((m - q) / 60) * (.30 + .28 * ((i * 37) % 11) / 11); p = skia.Paint(AntiAlias=True, Color=rgb(EMBER, al)); c.drawRoundRect(skia.Rect.MakeXYWH(x - 8, y - 9, 16, 12), 2, 2, p); c.drawRect(skia.Rect.MakeXYWH(x - 11, y + 5, 22, 3), p)
    status(c, t, "record")
@scene(S("c10") - .4, S("c11") - .5, .4, .4)
def c10(c, t, d, g):
    o = S("c10") - .4; tf = WD("c10", "France") - o; tm = WD("c10", "Millions") - o; plate_a = 1 - ss(t, tf - 2.2, tf - 1.2)
    if plate_a > 0: plate(c, "phone", t, 12, plate_a * .8, dx=16, z1=1.06, tint=COLD); status(c, t, "guess", plate_a)
    k = 1 - plate_a
    if k > 0:
        V = views((2.6, 46.6, 84), (2.6, 46.6, 92), t / d); lines(c, V, coast("10"), GREY, .55 * k, 1.4); C = cities(); F = C[(C[:, 0] > -5) & (C[:, 0] < 8.3) & (C[:, 1] > 42.2) & (C[:, 1] < 51.2)]; r = np.random.default_rng(6); F = np.repeat(F, 7, 0); F[:, :2] += r.normal(0, .22, (len(F), 2)); fr = [(-1.8, 43.35), (3.1, 42.45), (7.5, 43.75), (7.0, 45.9), (6.1, 46.5), (7.55, 47.6), (8.2, 48.95), (6.1, 49.5), (2.5, 51.1), (1.6, 50.7), (-1.9, 49.7), (-4.8, 48.5), (-1.2, 46.0)]
        X, Y = V.xy(F[:, 0], F[:, 1]); fx, fy = V.xy([p[0] for p in fr], [p[1] for p in fr]); M = np.zeros((H, W), np.uint8); cv2.fillPoly(M, [np.column_stack([fx, fy]).astype(np.int32)], 1); ins = (X > 0) & (X < W) & (Y > 0) & (Y < H); X, Y = X[ins], Y[ins]; ins = M[Y.astype(int), X.astype(int)] > 0; X, Y = X[ins], Y[ins]; on = (r.random(len(X)) < ss(t, tm - .5, tm + 4.5)).astype(float); add_img(c, splat(X - 260, Y, on * .8, EMBER, 1.5, .5), k)
        draw_print(c, g, "minitel", 1480, 470, 500, 470, ss(t, tf - .6, tf + .1), rot=.8, seed=26, shade=0); tag(c, g, "Minitel", 1480, 730, 34, ss(t, tf, tf + .5), seed=27); under(c, "France Télécom, from 1982", 1480, 802, 23, ss(t, tf + .5, tf + 1.2)); status(c, t, "record", k)
@scene(S("c11") - .5, E("c11") + 1.5, .5, .9)
def c11(c, t, d, g): clay(c, "swap", t * fit_("swap", d)); dust(c, t, 60, .3); status(c, t, "guess", .0)
_ch(S("d01") - CH + .4, S("d01") - .15, "III", "The first Ludwig")

# ================================================================ III
@scene(S("d01") - .15, S("d02") - .4, .6, .5)
def d01(c, t, d, g): plate(c, "piano", t, d + 14, dx=14, z1=1.10, bright=.92, tint=(.93, .97, 1)); dust(c, t, 90, .5); status(c, t, "illus")
@scene(S("d02") - .4, S("d04") - .5, .6, .8)
def d02(c, t, d, g):
    o = S("d02") - .4; tl = WD("d02", "Ludwig", 1) - .25 - o; t6 = S("d03") - o; e = ss(t, t6 + 2.4, t6 + 3.9); backdrop(c, g, "piano", .20); n = "Ludwig Maria van Beethoven"; tag(c, g, n if e < 1 else "", W / 2, 440, 50, ss(t, tl - .4, tl + .1), reveal=(ss(t, tl, tl + 1.0)) * (1 - e), minw=tw(n, 50, "Medium"), seed=31); under(c, "baptised 2 April 1769, Bonn", W / 2, 540, 26, ss(t, tl + .9, tl + 1.6) * (1 - e))
    for i in range(6): x = W / 2 - 150 + i * 60; k = eo(t, t6 + .1 + i * .28, t6 + .35 + i * .28); glow_path(c, partial(hand_line(x + 4, 640, x - 3, 730, i + 2, 3), k), EMBER, .95 * (1 - ss(t, t6 + 2.6 + i * .16, t6 + 3.2 + i * .16)), 7) if k > 0 else None
    status(c, t, "record")
@scene(S("d04") - .5, S("d05") - .5, .6, .7)
def d04(c, t, d, g):
    o = S("d04") - .5; ts = WD("d04", "same") - o; backdrop(c, g, "beethoven", .14); z = 1 + .03 * t / d; k = ss(t, ts + .9, ts + 2.6); draw_print(c, g, "beethoven", W / 2, 440, 560, 690, k, cy=.05, zoom=1.1, seed=32, scale=z); y = lerp(440, 440 + 352 * z, ss(t, ts + .6, ts + 2.2)); n = "Ludwig van Beethoven"; tag(c, g, n, W / 2, y, 46, ss(t, ts - .5, ts), reveal=ss(t, ts, ts + .9), minw=tw(n, 46, "Medium"), seed=31); under(c, "baptised 17 December 1770", W / 2, 925, 26, ss(t, ts + 2.4, ts + 3.2)); status(c, t, "record")
@scene(S("d05") - .5, S("d06") - .4, .6, .5)
def d05(c, t, d, g):
    o = S("d05") - .5; tb = WD("d05", "never") - o; tc = WD("d05", "calendar") - o; k = ss(t, tb, tb + 1.8); draw_print(c, g, "beethoven", 520, 440, 440, 560, ss(t, 0, .6) * (1 - k), cy=.05, zoom=1.1, seed=32); draw_print(c, g, "beethoven", 520, 440, 440, 560, ss(t, 0, .6) * k, seed=32, blank=True); n = "Ludwig van Beethoven"; tag(c, g, n if k < 1 else "", 520, 742, 32, ss(t, 0, .5), reveal=1 - k, minw=tw(n, 32, "Medium"), seed=31)
    sh = eo(t, tc + .2, tc + 1.6) * 54; a = ss(t, tc - 1.0, tc - .2); text(c, "March 1770", 960, 250, 30, PAPER, a, "Medium")
    for i in range(31):
        q = i + 3; x, y = 975 + (q % 7) * 108, 340 + (q // 7) * 92; text(c, str(i + 1), x, y, 28, GREY, a * .9, align="c")
    q0 = 14 + 3; x, y = 975 + (q0 % 7) * 108, 340 + (q0 // 7) * 92; glow_path(c, hand_circle(int(x), int(y) - 10, 36, 34, 3), EMBER, a * (1 - ss(t, tc + .4, tc + 1.2)), 5); glow_path(c, partial(hand_circle(int(x) + 108, int(y) - 10, 36, 34, 7), eo(t, tc + .8, tc + 1.7)), ICE, a, 5); status(c, t, "guess")
def _score():
    p = f"{WORK}/moon_notes.json"; return json.load(open(p)) if os.path.exists(p) else dict(notes=[], start=0, stop=0)
MOON = _score()
@scene(S("d06") - .4, E("d06") + 5.1, .5, 0)
def d06(c, t, d, g):
    """The actual notes, as they are heard. When the music stops, only the stave is left."""
    stop = MOON["stop"]; X0 = 760; pps = 118; bright = 1.0 if g < stop else max(.0, .55 - (g - stop) * .14); L = 13.0; ya, yb = 420, 690
    for base in (ya, yb):
        for i in range(5): c.drawLine(120, base - i * L * 2, W - 120, base - i * L * 2, skia.Paint(AntiAlias=True, Color=rgb(GREY, .50 * (.35 + .65 * bright) * ss(t, 0, .8)), StrokeWidth=1.6))
    # diatonic position of a midi pitch, spelled in sharps
    dia = {0: 0, 1: 0, 2: 1, 3: 1, 4: 2, 5: 2, 6: 3, 7: 4, 8: 4, 9: 5, 10: 5, 11: 6}
    for tm, du, m, v in MOON["notes"]:
        x = X0 + (tm - g) * pps
        if x < 110 or x > W - 110 or tm >= stop: continue
        st = (m // 12 - 1) * 7 + dia[m % 12]; y = ya - (st - 30) * L if m >= 55 else yb - (st - 18) * L; hit = g >= tm; k = max(0, 1 - (g - tm) / 1.1) if hit else 0
        if not hit and g >= stop: continue
        a = (.42 if not hit else .5 + .5 * k) * clamp((x - 110) / 160) * clamp((W - 110 - x) / 260) * (1 if g < stop else max(0, 1 - (g - stop) / 1.6)); col = mix(PAPER, EMBER, k)
        c.save(); c.translate(x, y); c.rotate(-20); c.drawOval(skia.Rect.MakeLTRB(-13, -9, 13, 9), skia.Paint(AntiAlias=True, Color=rgb(col, a)))
        if k > .02: c.drawOval(skia.Rect.MakeLTRB(-20, -15, 20, 15), skia.Paint(AntiAlias=True, Color=rgb(EMBER, k * .6 * a), MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 14)))
        c.restore()
    text(c, "Piano Sonata No. 14 in C-sharp minor, 1801", 120, 850, 23, GREY, ss(t, .6, 1.4) * bright)
@scene(E("d06") + 5.1, S("e01") - CH + .3, 1.5, 1.6)
def d07(c, t, d, g): a = env(t, d, 1.5, 1.5); draw_print(c, g, "beethoven", W / 2, 480, 420, 540, .55 * a * (1 - ss(t, WD("d07", "exist") - (E("d06") + 5.1), WD("d07", "exist") - (E("d06") + 5.1) + 3.2)), seed=32, blank=True, halo=.5)
_ch(S("e01") - CH + .3, S("e01") - .15, "IV", "One second")

# ================================================================ IV
WALL = [("newton", "Isaac Newton", dict(cy=.10, zoom=1.22)), ("leibniz", "Leibniz", dict(cy=.05, zoom=1.12)), ("darwin", "Darwin", dict(cy=.05, zoom=1.35, cx=.55)), ("tesla", "Tesla", dict(cy=.12, zoom=1.12)), ("beethoven", "Beethoven", dict(cy=.05, zoom=1.15)), ("bell", "Bell", dict(cy=.1)), ("ferraris", "Ferraris", dict(cy=.02, zoom=1.15)), ("wallace", "Wallace", dict(cy=.08, zoom=1.9)), ("gray", "Gray", dict(cy=.1)), ("lovelace", "Lovelace", dict(cy=.10, cx=.55, zoom=1.7)), ("curie", "Curie", dict(cy=.15, zoom=1.25)), ("douglass", "Douglass", dict(cy=.2, zoom=1.35))]
WPOS = [(270 + (i % 6) * 276, 290 + (i // 6) * 470) for i in range(12)]
FACES = [("f02", "orvan telk"), ("f01", "ysse maron"), ("f04", "ido wakanu"), ("f10", "lenne fi"), ("f07", "tarsk olo"), ("f05", "keoa runi"), ("f08", "brenn hast"), ("f11", "sato emuri"), ("f09", "qila ontu"), ("f06", "mera divan"), ("f03", "adie coss"), ("f12", "jun petra")]
def wall(c, t, g, state, a=1.0, zoom=1.0, only=None):
    """state(i) -> (kind, alpha, reveal): kind 0 ours, 1 empty, 2 theirs"""
    c.save(); c.translate(W / 2, H / 2); c.scale(zoom, zoom); c.translate(-W / 2, -H / 2)
    for i, (n, nm, k) in enumerate(WALL):
        x, y = WPOS[i]; kind, al, rv = state(i)
        if al <= 0: continue
        if kind == 2: draw_print(c, g, FACES[i][0], x, y, 200, 262, a * al, rot=((i * 37) % 5 - 2) * .4, seed=60 + i, cy=.12, zoom=1.15, halo=.7, tint=(.86, .95, 1.0)); tag(c, g, FACES[i][1], x, y + 146, 21, a * al, glyph=True, reveal=rv, minw=150, seed=80 + i, col=mix(PAPER, ICE, .5))
        else: draw_print(c, g, n, x, y, 200, 262, a * al, rot=((i * 37) % 5 - 2) * .4, seed=60 + i, halo=.7, blank=kind == 1, **({} if kind == 1 else k)); tag(c, g, nm if kind == 0 else "", x, y + 146, 21, a * al, minw=150, seed=80 + i)
    c.restore()
@scene(S("e01") - .3, S("e03") - .4, .5, .5)
def e01(c, t, d, g):
    o = S("e01") - .3; tk = WD("e01", "one") - o; ty = S("e02") - o; f = ss(t, tk, tk + .9)
    wall(c, t, g, lambda i: (0, 1 - ss(t, ty + .1, ty + .25), 1) if i != 3 or f <= 0 else ((0, (1 - f) * (1 - ss(t, ty + .1, ty + .25)), 1)), ss(t, 0, .8), 1 + .012 * t)
    if f > 0: c.save(); z = 1 + .012 * t; c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-W / 2, -H / 2); draw_print(c, g, "tesla", *WPOS[3], 200, 262, f * (1 - ss(t, ty + .1, ty + .25)), seed=63, blank=True); tag(c, g, "", WPOS[3][0], WPOS[3][1] + 146, 21, f * (1 - ss(t, ty + .1, ty + .25)), minw=150, seed=83); c.restore()
@scene(S("e03") - .4, S("e05") - .5, .5, .6)
def e03(c, t, d, g):
    """Schematic: a race with a couple of hundred million entrants, run twice."""
    o = S("e03") - .4; tr = WD("e03", "reaching") - o; tc = WD("e03", "Change") - o; tb = WD("e03", "brother") - .6 - o; tn = S("e04") - o; X, Y = 1390, 540; Rr = 128
    r = np.random.default_rng(14); n = 1500; p = r.random((n, 5)); run2 = t > tc + 1.2; u = t if not run2 else t - tc - .2; col0 = PAPER
    c.drawCircle(X, Y, Rr * (1 + .01 * math.sin(t * 2)), skia.Paint(AntiAlias=True, Color=rgb((60, 58, 56), ss(t, .4, 1.4)), MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 22))); c.drawCircle(X, Y, Rr, skia.Paint(AntiAlias=True, Color=rgb(PAPER, ss(t, .4, 1.4) * .9), Style=skia.Paint.kStroke_Style, StrokeWidth=3)); c.drawCircle(X + 20, Y - 12, 34, skia.Paint(AntiAlias=True, Color=rgb((120, 116, 110), ss(t, .4, 1.4) * .5), MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 10)))
    pt_ = skia.Paint(AntiAlias=True, StrokeCap=skia.Paint.kRound_Cap, Style=skia.Paint.kStroke_Style); win = 7 if not run2 else 19; arrive = tr + .4 if not run2 else tb - .1
    fade = 1 - .85 * ss(t, tc + .7, tc + 1.2) * (1 - ss(t, tc + 1.2, tc + 1.7))
    for i in range(n):
        a_, sp, ph, z, q = p[i]; x = ((ph * 2400 + t * (70 + 60 * sp)) % 2300) - 380; y0 = Y + (a_ - .5) * 1050 * (1 - .72 * ss(x, 300, X)); y = y0 + math.sin(t * (3 + 3 * sp) + ph * 40) * 7; dx, dy = x - X, y - Y; rr = math.hypot(dx, dy)
        if rr < Rr + 22: continue
        if i == win: continue
        pt_.setColor(rgb(col0, (.10 + .30 * z) * ss(t, .3, 1.5) * fade)); pt_.setStrokeWidth(1.4 + z * 1.3); an = math.sin(t * (5 + 4 * sp) + ph * 40) * .35; l = 13 + 12 * z; c.drawLine(x, y, x - l, y - l * an, pt_); c.drawCircle(x, y, 1.5 + 1.6 * z, pt_)
    k = ss(t, arrive - 3.2, arrive); yy = Y + (150 if run2 else -190) * (1 - k); xx = lerp(180, X - Rr * .35, k); hc = ICE if run2 else EMBER; a = ss(t, arrive - 3.0, arrive - 2.4) * (fade if not run2 else 1)
    if a > 0: q = [(xx - j * 9, yy + math.sin(t * 9 - j * .7) * 5 * min(1, j / 3) * (1 - k * .8) + (150 if run2 else -190) * .02 * j * 0) for j in range(9)]; glow_path(c, smooth(q), hc, a, 5, 14); dot(c, xx, yy, 9, hc, a, 18)
    lab = "you" if not run2 else ("a brother" if t < tb + 1.35 else "a sister" if t < tn - .1 else "not you"); al = ss(t, arrive + .3, arrive + .8) * (1 - ss(t, tc + .3, tc + .8) if not run2 else 1); tag(c, g, lab, X, Y + 235, 40, al, col=PAPER if not run2 else mix(PAPER, ICE, .6), seed=36, minw=tw("a brother", 40, "Medium"))
    kk = ss(t, tc + .1, tc + .6) * (1 - ss(t, tb + 1.5, tb + 2.2)); text(c, "+1 second", 180, 200, 44, ICE, kk, "Light"); text(c, "not to scale", W - 74, H - 62, 20, GREY, .7, align="r")
@scene(S("e05") - .5, S("e06") - .4, .6, .5)
def e05(c, t, d, g):
    clay(c, "pass", t * fit_("pass", d), tint=mix((1, 1, 1), COLD, ss(t, 5, 9))); snow(c, t + 12, 150, .55); o = S("e05") - .5; place(c, t, "Woolsthorpe, Lincolnshire", "25 December 1642", ss(t, .4, 1)); tk = WD("e05", "quarter") - o; k = ss(t, tk - .3, tk + .4); text(c, "15 minutes earlier", W - 74, 96, 25, ICE, k, "Medium", "r"); status(c, t, "guess", ss(t, WD("e05", "sit") - o, WD("e05", "sit") - o + .8))
@scene(S("e06") - .4, S("e07") - .3, .5, .4)
def e06(c, t, d, g):
    o = S("e06") - .4; plate(c, "cradle", t, d, dx=16, z1=1.09, tint=COLD, bright=.8); tk = WD("e06", "shifts") - o; R = 150; cx, cy = 1450, 420; a = ss(t, .8, 1.8); c.drawCircle(cx, cy, R, skia.Paint(AntiAlias=True, Color=rgb(PAPER, a * .8), Style=skia.Paint.kStroke_Style, StrokeWidth=3))
    for i in range(60): q = i * math.pi / 30; r0 = R * (.90 if i % 5 else .82); c.drawLine(cx + math.sin(q) * r0, cy - math.cos(q) * r0, cx + math.sin(q) * R * .96, cy - math.cos(q) * R * .96, skia.Paint(AntiAlias=True, Color=rgb(GREY, a), StrokeWidth=2 if i % 5 else 4))
    s = int(t); f = eo(t - s, 0, .12); hand = lambda sec, col, al: glow_path(c, poly([(cx - math.sin(sec * math.pi / 30) * 26, cy + math.cos(sec * math.pi / 30) * 26), (cx + math.sin(sec * math.pi / 30) * R * .80, cy - math.cos(sec * math.pi / 30) * R * .80)]), col, al, 4, 12); p = 38 + s - 1 + f; k = ss(t, tk - .1, tk + .5); hand(p, EMBER, a * (1 - .6 * k)); hand(p + k, ICE, a * k); status(c, t, "guess")
@functools.lru_cache(1)
def family():
    r = random.Random(3); G, N = 9, 13; par = {}
    for q in range(1, G):
        for n in range(N): a = max(0, min(N - 1, n + r.choice([-1, 0, 0, 1]))); b = max(0, min(N - 1, a + r.choice([-2, -1, 1, 2]))); par[q, n] = (a, b)
    ch = {(1, 6)}; par[1, 6] = (6, 7)
    for q in range(2, G):
        for n in range(N):
            if (q - 1, par[q, n][0]) in ch or (q - 1, par[q, n][1]) in ch: ch.add((q, n))
    return G, N, par, ch
@scene(S("e07") - .3, S("e08") - .5, .4, .5)
def e07(c, t, d, g):
    G, N, par, ch = family(); o = S("e07") - .3; ty = WD("e07", "ancestors") - o; X = lambda q: 210 + q * 178; j = random.Random(5); J = {(q, n): (j.uniform(-14, 14), j.uniform(-15, 15)) for q in range(G) for n in range(N)}; P = lambda q, n: (X(q) + J[q, n][0], 128 + n * 66 + J[q, n][1]); front = lerp(.4, G + .6, ss(t, 1.2, d - 2.2) * .35 + .65 * clamp((t - 1.2) / (d - 3.4))); al = ss(t, 0, .8)
    for (q, n), ps in par.items():
        for a in ps:
            x0, y0 = P(q - 1, a); x1, y1 = P(q, n); hot = (q, n) in ch and front > q and ((q - 1, a) in ch or q == 1); p = skia.Path(); p.moveTo(x0, y0); p.cubicTo(x0 + 85, y0, x1 - 85, y1, x1, y1)
            c.drawPath(p, skia.Paint(AntiAlias=True, Color=rgb((116, 70, 54), .50 * al), Style=skia.Paint.kStroke_Style, StrokeWidth=1.6))
            if hot: glow_path(c, partial(p, clamp(front - q + .35)), ICE, .75 * al, 2.4, 7)
    for q in range(G):
        for n in range(N): x, y = P(q, n); f = ss(front, q + .1, q + .5) if (q, n) in ch else 0; dot(c, x, y, 7.5, mix(EMBER, ICE, f), al * (.80 + .2 * f), 9 * f)
    for q, yr in ((0, "1642"), (G - 1, "today")): text(c, yr, X(q), 82, 24, PAPER, al * .8, align="c")
    q, n = G - 1, 7; x, y = P(q, n); f = ss(front, q + .2, q + .8); tag(c, g, "you" if f < .5 else "", x + 130, y, 28, ss(t, .8, 1.4), minw=tw("you", 28, "Medium"), reveal=1 if f < .02 else 1 - f * 2, seed=36); text(c, "a schematic, not a real family tree", W - 74, H - 62, 20, GREY, .8, align="r"); status(c, t, "guess")
@scene(S("e08") - .5, S("e10") - .5, .6, .7)
def e08(c, t, d, g):
    A, T = ripple(); u = clamp((t - 1.0) / (d - 3.0)); yr = lerp(1642, 2026, u ** .92); V = views((ROAD[0], ROAD[1], 420), (14, 26, 5.5), ss(u, .03, .80)); lines(c, V, coast("10" if V.k > 60 else "50"), GREY, .45, 1.2); C = cities(); x, y = V.xy(A[:, 0], A[:, 1]); s = ss_arr((yr - T) / 9, 0, 1); base = np.where(np.arange(len(A)) < len(C), np.clip((A[:, 2] / 9e4) ** .5, .25, 4) * .42, .5 * clamp((V.k - 14) / 40)) * max(1, (V.k / 9) ** .35); col = np.array((205, 96, 62), np.float32)[None] * (1 - s)[:, None] + np.array(ICE, np.float32)[None] * s[:, None]; fl = 1 + 1.6 * np.exp(-((yr - T) / 7) ** 2); add_img(c, splat(x, y, base * fl, col, max(.9, min(2.4, V.k / 20)), .8), ss(t, 0, .8)); X, Y = V.xy(*ROAD); a = 1 - ss(u, .30, .5); pin(c, g, "Woolsthorpe", float(X), float(Y) - 62, a); dot(c, float(X), float(Y), 6, ICE, a, 14)
    shadow(c, W - 480, 60, 410, 112, .88 * ss(t, .3, 1)); text(c, str(int(yr)), W - 74, 130, 76, PAPER, .95 * ss(t, .3, 1), "Light", "r"); text(c, "an illustration, not a measurement", W - 74, 168, 21, mix(GREY, PAPER, .5), ss(t, .5, 1.3), align="r"); status(c, t, "guess")
@scene(S("e10") - .5, S("e11") - .35, .6, .5)
def e10(c, t, d, g): o = S("e10") - .5; backdrop(c, g, "crowd", .24); tq = WD("e10", "How") - o; quote(c, t, said("e10", "How many of us could truly claim, \u2018Even if railways had never been invented, I would still have been born\u2019?", o, "How"), 340, 290, 1240, 52, src=("Derek Parfit, Energy Policy and the Further Future, 1983",), open_at=tq - 1.8, a=ss(t, tq - 1.9, tq - 1.2)); status(c, t, "record")
@scene(S("e11") - .35, S("f01") - CH + .3, .5, .9)
def e11(c, t, d, g):
    o = S("e11") - .35; tn, tt = WD("e11", "Newton") - o, WD("e11", "Tesla") - o; tb = WD("e11", "But") - o; te = S("e12") - o; r = random.Random(2); fl = [te + .15 + (i % 6) * .16 + (i // 6) * .11 + r.uniform(0, .5) for i in range(12)]; back = lambda i, tm: ss(t, tm, tm + .5) * (1 - ss(t, tb - .2, tb + .5))
    def st(i):
        if t > fl[i]: k = (t - fl[i]) / .55; return (2, ss(k, .25, 1), ss(t, fl[i] + .5, fl[i] + 1.3))
        return (0, 1, 1)
    wall(c, t, g, st, ss(t, 0, .7), 1.0 + .018 * t / 5); z = 1.0 + .018 * t / 5; c.save(); c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-W / 2, -H / 2)
    for i, tm in ((0, tn), (3, tt)):
        k = back(i, tm)
        if k > 0: draw_print(c, g, "tesla", *WPOS[i], 200, 262, k, seed=60 + i, rot=((i * 37) % 5 - 2) * .4, blank=True, halo=.7); tag(c, g, "", WPOS[i][0], WPOS[i][1] + 146, 21, k, minw=150, seed=80 + i)
    c.restore(); status(c, t, "guess", ss(t, te, te + .8)); text(c, "generated portraits of people who never existed", W - 74, H - 62, 20, GREY, .8 * ss(t, te + 2.0, te + 2.8), align="r")
_ch(S("f01") - CH + .3, S("f01") - .15, "V", "The others")

# ================================================================ V
@scene(S("f01") - .3, S("f02") - .4, .5, .5)
def f01(c, t, d, g):
    u = ss(t, .6, d - .4); span = math.exp(lerp(math.log(420), math.log(1.02e6), u)); x0, x1, y = 160, 1760, 560; rule(c, x0, x1, y, 1, ss(t, 0, .6), 3, GREY); mk = [("Newton is born", 384), ("Rome falls", 1550), ("pyramids at Giza", 4580), ("farming begins", 11500), ("cave paintings at Chauvet", 36000), ("last Neanderthals", 40000), ("oldest known Homo sapiens", 300000), ("", 900000)]
    for i, (n, ago) in enumerate(mk):
        if ago > span: continue
        x = x1 - (x1 - x0) * ago / span; k = clamp((span / ago - 1) * 4) * clamp((x1 - 20 - x) / 130); dot(c, x, y, 7, PAPER, k); up = -1 if i % 2 else 1; c.drawLine(x, y, x, y - up * 70, skia.Paint(Color=rgb(GREY, k * .8), StrokeWidth=1.5)); text(c, n, x, y - up * 88 + (10 if up < 0 else 0) + (12 if up < 0 else 0), 24, PAPER, k, align="c")
    text(c, f"{int(span):,}", W / 2, 260, 96, PAPER, ss(t, .2, .9), "Light", "c"); under(c, "years", W / 2, 305, 26, ss(t, .2, .9)); text(c, "now", x1 + 16, y + 8, 22, GREY, ss(t, 0, .6))
@scene(S("f02") - .4, S("f05") - .5, .6, 1.0)
def f02(c, t, d, g):
    o = S("f02") - .4; clay(c, "bottleneck", t, speed=min(1, 26.8 / d)); snow(c, t, 80, .28); tw_ = WD("f02", "thirteen") - o; tn = E("f03") - o; te = WD("f04", "winter") - o; k = ss(t, tw_, tw_ + .6); shadow(c, 74, 80, 820, 176, .62 * ss(t, tw_ + .3, tw_ + 1.6)); text(c, "1,280", 74, 170, 110, PAPER, k, "Light"); text(c, "breeding individuals, about 930,000 to 813,000 years ago", 78, 216, 24, PAPER, ss(t, tw_ + .6, tw_ + 1.4)); text(c, "Hu et al., Science, 2023", 78, 250, 22, mix(GREY, PAPER, .5), ss(t, tw_ + .8, tw_ + 1.6) * .8)
    ds = WD("f03", "believe") - o; status(c, t, "dispute", ss(t, ds - .2, ds + .5)); black(c, .92 * ss(t, te, d - .6)); fw = tw("each figure is one of the 1,280", 22); shadow(c, W - 74 - fw, H - 82, fw, 24, .7 * ss(t, tn - 2, tn - 1) * (1 - ss(t, te, te + 1))); text(c, "each figure is one of the 1,280", W - 74, H - 62, 22, mix(GREY, PAPER, .5), ss(t, tn - 2, tn - 1) * (1 - ss(t, te, te + 1)), align="r")
HUM = [("Homo sapiens", 36, 5, EMBER), ("Neanderthals", 6, 47, PAPER), ("Denisovans", 96, 44, PAPER), ("Homo floresiensis", 120.4, -8.5, PAPER), ("Homo luzonensis", 121.7, 17.6, PAPER)]
@scene(S("f05") - .5, S("f06") - .4, .6, .4)
def f05(c, t, d, g):
    V = views((62, 20, 9.6), (62, 20, 10.3), t / d); lines(c, V, coast("50"), GREY, .55 * ss(t, 0, .8), 1.3); o = S("f05") - .5; t0 = WD("f05", "four") - o
    for i, (n, lo, la, col) in enumerate(HUM): x, y = V.xy(lo, la); k = ss(t, t0 - .4 + i * .42, t0 + .1 + i * .42); dot(c, float(x), float(y), 9, col, k, 18); pin(c, g, n, float(x) + (90 if i > 2 else 0), float(y) - 64 + (150 if i == 3 else 0) * 0, k, 27, seed=40 + i)
    text(c, "100,000 years ago", 74, 100, 34, PAPER, ss(t, .4, 1.1), "Medium"); status(c, t, "record")
RG = WD("f06", "rings") - .5
@scene(S("f06") - .4, RG, .4, .4)
def f06(c, t, d, g):
    """Walking in: 336 metres, measured by the light that is left."""
    o = S("f06") - .4; t1 = WD("f06", "three") - o; u = eo(t, 1.2, d - .3); m = 336 * u; r = np.random.default_rng(5)
    for i in range(26, -1, -1):
        z = (i + 1 - (m / 13) % 1) / 1.0; s = 1 / (z * .16 + .05); depth = m + z * 13; li = math.exp(-depth / 42) * .85 + .03 * (1 / z); col = (255 * clamp(li * 1.0), 252 * clamp(li), 244 * clamp(li)); k = int(m / 13) + i; q = np.random.default_rng(k); n = 40; ph = q.uniform(0, 6.28, 4); p = []
        for j in range(n): a = j / n * 6.283; rr = 95 * s * (1 + .16 * math.sin(a * 2 + ph[0]) + .10 * math.sin(a * 3 + ph[1]) + .07 * math.sin(a * 5 + ph[2]) + .04 * math.sin(a * 9 + ph[3])); p.append((W / 2 + math.cos(a) * rr * 1.45 + 26 * s * .3 * math.sin(k * .5), H / 2 + math.sin(a) * rr + 12 * s * .3 * math.cos(k * .7)))
        path = poly(p, True); path.setFillType(skia.PathFillType.kInverseWinding); c.drawPath(path, skia.Paint(AntiAlias=True, Color=rgb(tuple(v * .32 for v in col), 1)))
        path.setFillType(skia.PathFillType.kWinding); c.drawPath(path, skia.Paint(AntiAlias=True, Color=rgb(col, .5), Style=skia.Paint.kStroke_Style, StrokeWidth=1.2 + s * .3))
    if u < .4: c.drawCircle(W / 2, H / 2, 40, skia.Paint(Color=rgb((0, 0, 0), .0)))
    text(c, f"{int(m)} m", W / 2, H / 2 + 14, 74, PAPER, ss(t, .6, 1.3), "Light", "c"); text(c, "Bruniquel Cave, France", 74, 96, 25, PAPER, ss(t, .3, 1), "Medium"); status(c, t, "record")
@scene(RG, S("f07") - .3, .5, .3)
def f06b(c, t, d, g):
    clay(c, "rings", t, gain=1.15); dust(c, t, 80, .4, col=(255, 170, 110)); a = ss(t, 6.0, 6.7); x0, y0 = pt("rings", "bl", t); x1, y1 = pt("rings", "br", t); X, Y = pt("rings", "st", t); pin(c, g, "6.7 m", (x0 + x1) / 2, min(y0, y1) - 170, a, 26); pin(c, g, "2.2 m", X, Y - 95, ss(t, 6.8, 7.4), 24); tf = WD("f06", "stalagmite") - RG; text(c, "about 400 pieces, about 2.2 tonnes", 74, 100, 25, PAPER, ss(t, tf - .6, tf + .2), "Medium"); text(c, "reconstruction, layout simplified", W - 74, H - 62, 20, GREY, .7, align="r")
@scene(S("f07") - .3, S("f08") - .3, .3, .3)
def f07(c, t, d, g):
    o = S("f07") - .3; x0, x1, y = 170, 1750, 600; X = lambda a: x1 - (x1 - x0) * a / 185000; k = eo(t, .2, 2.4); rule(c, x0, x1, y, k, 1, 4, GREY); q = ss(t, .5, 1.1); dot(c, X(176500), y, 12, EMBER, q, 20); tag(c, g, "the rings", X(176500) + 90, y - 90, 32, q); text(c, "176,500 years ago", X(176500) - 20, y + 60, 24, PAPER, q)
    q = ss(t, 1.6, 2.3); dot(c, X(54000), y, 8, PAPER, q); text(c, "first firm trace of Homo sapiens", X(54000), y + 60, 22, GREY, q, align="c"); text(c, "in western Europe", X(54000), y + 90, 22, GREY, q, align="c"); q = ss(t, 2.3, 3.0); dot(c, X(4580), y, 8, PAPER, q); text(c, "pyramids", X(4580), y - 40, 22, PAPER, q, align="c"); tn = WD("f07", "only") - o; q = ss(t, tn, tn + 1.2); c.drawRect(skia.Rect.MakeLTRB(X(185000), y - 8, lerp(X(185000), X(54000), q), y + 8), skia.Paint(Color=rgb(EMBER, .55))); tag(c, g, "Neanderthals", (X(176500) + X(54000)) / 2 + 60, y - 90, 32, ss(t, WD("f07", "Neanderthals") - o - .1, WD("f07", "Neanderthals") - o + .4)); status(c, t, "record")
@scene(S("f08") - .3, S("f09") - .3, .4, .5)
def f08(c, t, d, g): plate(c, "cave", t, d, dx=20, z1=1.12); dust(c, t, 80, .4, col=(255, 200, 160)); black(c, .7 * ss(t, 2.0, d)); status(c, t, "illus")
@scene(S("f09") - .3, S("f10") - .3, .5, .4)
def f09(c, t, d, g):
    o = S("f09") - .3; tm = WD("f09", "few") - 1.0 - o; k = ss(t, tm - .8, tm + .4)
    if k < 1: clay(c, "rings", 9 + t * .7, gain=1.1); dust(c, t, 80, .4, col=(255, 170, 110))
    if k > 0: plate(c, "cavemoon", t - tm + .8, d - tm + .8, k, dx=20, dy=-10, z1=1.12, tint=COLD); fog(c, t, .22 * k, .5); status(c, t, "guess", k)
@scene(S("f10") - .3, S("g01") - CH + .3, .5, 1.1)
def f10(c, t, d, g):
    o = S("f10") - .3; tk = WD("f10", "human") - o; m = moon_disc(); s = 1.0 + .05 * t / d; R = 330 * s; c.drawImageRect(m, skia.Rect.MakeLTRB(W / 2 - R, 430 - R, W / 2 + R, 430 + R), skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear), skia.Paint(Alphaf=.9)); tag(c, g, "umari", W / 2, 900, 56, ss(t, tk - .1, tk + .4), glyph=True, reveal=ss(t, tk, tk + 1.1), minw=glyph_w("umari", 56), col=mix(PAPER, ICE, .6), seed=52); status(c, t, "guess")
@functools.lru_cache(1)
def moon_disc():
    g = load_gray(find("moon")); h, w = g.shape; b = cv2.GaussianBlur(g, (0, 0), 5) > .12; ys, xs = np.where(b); cy, cx = (ys.min() + ys.max()) / 2, (xs.min() + xs.max()) / 2; r = max(ys.max() - ys.min(), xs.max() - xs.min()) / 2; Y, X = np.mgrid[0:h, 0:w]; a = np.clip((r - 1 - np.hypot(X - cx, Y - cy)) / 3, 0, 1).astype(np.float32); y0, y1, x0, x1 = int(max(0, cy - r)), int(cy + r), int(max(0, cx - r)), int(cx + r); g, a = g[y0:y1, x0:x1], a[y0:y1, x0:x1]; g = np.clip(g * 1.05, 0, 1); im = np.dstack([g * a, g * a * .985, g * a * .96, a]); im = cv2.resize(im, (900, 900), interpolation=cv2.INTER_AREA); return to_img((im * 255).astype(np.uint8))
_ch(S("g01") - CH + .3, S("g01") - .15, "VI", "Everyone else")

# ================================================================ VI
@scene(S("g01") - .3, S("g03") - .4, .6, .6)
def g01(c, t, d, g): plate(c, "altcity", t, d, dx=30, z1=1.09, tint=COLD, bright=.9); fog(c, t, .22, .4, 6, (.8, .9, 1)); status(c, t, "guess")
FARM = [("Fertile Crescent", 40, 35), ("China", 110, 32), ("New Guinea", 144, -6), ("Mesoamerica", -99, 18), ("Andes", -75, -12), ("West Africa", -4, 13), ("eastern North America", -88, 37)]
@scene(S("g03") - .4, S("g04") - .4, .5, .5)
def g03(c, t, d, g):
    o = S("g03") - .4; V = views((14, 14, 5.15), (14, 14, 5.45), t / d); lines(c, V, coast("50"), PAPER, .75, 1.4, eo(t, .1, 2.6)); tr = WD("g03", "rivers") - o; lines(c, V, rivers(), ICE, .55 * ss(t, tr - .3, tr + .8), 1.3); tf = WD("g03", "invented") - o
    for i, (n, lo, la) in enumerate(FARM): x, y = V.xy(lo, la); k = ss(t, tf - .5 + i * .33, tf + i * .33); dot(c, float(x), float(y), 9, EMBER, k, 18); pin(c, g, n, float(x), float(y) - 56, k, 21, seed=50 + i)
    text(c, "places where farming began independently", 74, 100, 25, PAPER, ss(t, tf - .4, tf + .4), "Medium"); status(c, t, "record")
@scene(S("g04") - .4, S("g05") - .5, .5, .6)
def g04(c, t, d, g):
    o = S("g04") - .4; ti = WD("g04", "quite") - .4 - o; V = views((12, 46, 21), (14, 44, 17), t / d); k = ss(t, ti - 1.6, ti + 1.2); lines(c, V, coast("50"), GREY, .20, 1.0); add_img(c, lights(V, cities(), (255, 206, 140)) * (1 - k) + lights(V, alt_cities(), mix((255, 206, 140), ICE, .55)) * k * 1.1)
    f = ss(t, ti - 1.0, ti - .2)
    for n, lo, la in (("London", -.12, 51.5), ("Paris", 2.35, 48.85), ("Rome", 12.5, 41.9), ("Berlin", 13.4, 52.5), ("Istanbul", 28.97, 41.0), ("Madrid", -3.7, 40.4)): x, y = V.xy(lo, la); tag(c, g, n if f < 1 else "", float(x), float(y) - 34, 20, ss(t, .8, 1.6) * (1 - ss(t, ti + .2, ti + 1.4)), reveal=1 - f, minw=tw(n, 20, "Medium"), seed=len(n) + 50)
    status(c, t, "record", 1 - k); status(c, t, "guess", k)
@scene(S("g05") - .5, S("g06") - .4, .8, .6)
def g05(c, t, d, g):
    o = S("g05") - .5; X, Y, S_ = sky(86, 2, 17.5, .05 + .010 * t); mg = S_[:, 2]; bv = np.clip((S_[:, 3] + .2) / 1.8, 0, 1)[:, None]; col = np.array((190, 214, 255))[None] * (1 - bv) + np.array((255, 214, 170))[None] * bv; tw_ = 1 + .12 * np.sin(t * 3 + S_[:, 4] % 17); add_img(c, splat(X, Y, np.clip(10 ** (-.30 * (mg - 3.0)), .16, 9) * 4.2 * tw_, col, 1.35, .5), ss(t, 0, 1.0))
    def fig(pairs, f, col, a, sw=3):
        for i, (p, q) in enumerate(pairs):
            k = clamp(f * len(pairs) - i); i0, i1 = HIP(S_, p), HIP(S_, q); p0, p1 = np.array((X[i0], Y[i0])), np.array((X[i1], Y[i1])); v = (p1 - p0) / (np.linalg.norm(p1 - p0) + 1e-6); p0, p1 = p0 + v * 15, p1 - v * 15
            if k > 0: glow_path(c, poly([p0, p0 + (p1 - p0) * k]), col, a, sw, 9)
    tor = WD("g05", "Orion") - o; te = WD("g05", "They", 0) - o; td = WD("g05", "draw") - o; a = (1 - ss(t, te, te + 1.4)); fig(ORION, eo(t, 1.0, 2.8), EMBER, a); i = HIP(S_, 26311); tag(c, g, "Orion", float(X[i]) - 260, float(Y[i]) + 20, 34, ss(t, tor - .3, tor + .2) * a, seed=71)
    pr = lambda L: list(zip(L, L[1:])); fig(pr(ALT1), ss(t, td - .8, td + 1.4), ICE, .95); fig(pr(ALT2), ss(t, td + .2, td + 2.6), ICE, .95); fig(pr(ALT3), ss(t, td + 1.2, td + 2.8), ICE, .95); i = HIP(S_, 32349); tag(c, g, "olhane", float(X[i]) + 40, float(Y[i]) - 150, 30, ss(t, td + 1.6, td + 2.2), glyph=True, seed=72, col=mix(PAPER, ICE, .6)); i = HIP(S_, 25336); tag(c, g, "tivru", float(X[i]) + 170, float(Y[i]) - 120, 30, ss(t, td + 2.4, td + 3.0), glyph=True, seed=73, col=mix(PAPER, ICE, .6)); status(c, t, "record", a); status(c, t, "guess", 1 - a)
@scene(S("g06") - .4, S("g07") - .3, .5, .4)
def g06(c, t, d, g): o = S("g06") - .4; plate(c, "altstatue", t, d, dx=20, dy=10, z1=1.09, tint=COLD); fog(c, t, .22, .5, 7); k = WD("g06", "name") - o; tag(c, g, "ysse maron", 960, 930, 46, ss(t, 1.0, 1.6), glyph=True, reveal=ss(t, 1.1, 2.0), minw=glyph_w("ysse maron", 46), seed=74, col=mix(PAPER, ICE, .5)); status(c, t, "guess")
MB = WD("g07", "first") - .8
@scene(S("g07") - .3, MB, .4, .3)
def g07(c, t, d, g): draw_print(c, g, "f07", W / 2, 460, 520, 650, ss(t, 0, .6), scale=1 + .02 * t, seed=64, cy=.1, tint=(.86, .95, 1)); tag(c, g, "tarsk olo", W / 2, 808, 40, ss(t, .4, .8), glyph=True, reveal=ss(t, .5, 1.2), seed=75, col=mix(PAPER, ICE, .5)); status(c, t, "guess"); text(c, "generated portrait, not a real person", W - 74, H - 62, 20, GREY, .8, align="r")
@scene(MB, S("g07a") - .3, .3, .4)
def g07m(c, t, d, g):
    o = MB; tn = WD("g07", "nineteen") - .4 - o if any(_n(w[0]).startswith("nineteen") for w in SEG["g07"]["words"]) else WD("g07", "1910") - .4 - o; k = ss(t, tn - .6, tn + .1)
    draw_print(c, g, "bootprint", W / 2, 480, 700, 660, ss(t, .1, .7) * (1 - k), seed=66, shade=0); under(c, "Apollo 11, 20 July 1969", W / 2, 900, 24, ss(t, .6, 1.2) * (1 - k)); status(c, t, "record", 1 - k)
    if k > 0: plate(c, "moonbase", t - tn + .6, d - tn + .6, k, dx=20, z1=1.08, tint=COLD); status(c, t, "guess", k)
@scene(S("g07a") - .3, S("g07b") - .3, .4, .4)
def g07a(c, t, d, g):
    o = S("g07a") - .3; t0 = WD("g07a", "bronze") - 2.2 - o; te = WD("g07a", "nobody") - o; backdrop(c, g, "antikythera", .12); draw_print(c, g, "antikythera", 560, 480, 620, 560, ss(t, t0, t0 + .8), rot=-.6, seed=76, shade=.2); tag(c, g, "Antikythera mechanism", 560, 782, 32, ss(t, t0 + .5, t0 + 1), seed=77); under(c, "Greece, about 100 BC", 560, 852, 24, ss(t, t0 + 1, t0 + 1.7)); r = random.Random(4); a0 = ss(t, t0 + .6, t0 + 1.4) * (1 - .8 * ss(t, te, te + 2.5)); sp = t * .35 * (1 - .95 * ss(t, te, te + 1.6)) if t > te else t * .35
    for (x, y, R, n, s) in ((1350, 430, 190, 64, 1), (1350 + 190 + 88, 520, 98, 33, -64 / 33), (1240, 690, 78, 26, -64 / 26), (1500, 250, 60, 20, -64 / 20)):
        p = skia.Path(); m = n * 4
        for i in range(m): q = i / m * 6.2832 + sp * s; rr = R + (7 if (i % 4) in (1, 2) else -7); (p.moveTo if i == 0 else p.lineTo)(x + math.cos(q) * rr, y + math.sin(q) * rr)
        p.close(); glow_path(c, p, EMBER, a0 * .85, 2.4, 8); c.drawCircle(x, y, R * .16, skia.Paint(AntiAlias=True, Color=rgb(EMBER, a0), Style=skia.Paint.kStroke_Style, StrokeWidth=2.4))
        for j in range(4): q = sp * s + j * 1.5708; c.drawLine(x + math.cos(q) * R * .16, y + math.sin(q) * R * .16, x + math.cos(q) * (R - 12), y + math.sin(q) * (R - 12), skia.Paint(AntiAlias=True, Color=rgb(EMBER, a0 * .6), StrokeWidth=2))
    status(c, t, "record")
@scene(S("g07b") - .3, S("g07c") - .3, .4, .4)
def g07b(c, t, d, g):
    draw_print(c, g, "quipu", 560, 480, 680, 470, ss(t, .3, 1), rot=.5, seed=78, shade=0); tag(c, g, "khipu", 560, 740, 34, ss(t, .7, 1.2), seed=79); under(c, "Inca Empire, 15th century", 560, 810, 24, ss(t, 1.1, 1.8)); r = random.Random(6); a = ss(t, 1.2, 2.2); c.drawPath(smooth([(1080, 250), (1300, 232), (1560, 246), (1800, 236)]), skia.Paint(AntiAlias=True, Color=rgb(PAPER, a), Style=skia.Paint.kStroke_Style, StrokeWidth=7))
    for i in range(13):
        x = 1100 + i * 56; L = r.uniform(330, 600); pts = [(x + math.sin(t * .8 + i * .7 + j * .35) * 2.2 * j, 240 + L * j / 10) for j in range(11)]; k = eo(t, 1.4 + i * .09, 2.8 + i * .09); hot = i in (3, 8, 11); col = EMBER if hot else mix(GREY, PAPER, .4); c.drawPath(partial(smooth(pts), k), skia.Paint(AntiAlias=True, Color=rgb(col, a * .9), Style=skia.Paint.kStroke_Style, StrokeWidth=3.2, StrokeCap=skia.Paint.kRound_Cap))
        for h in range(3):
            for q in range(r.choice([1, 2, 3, 4])): j = 2.6 + h * 2.7 + q * .42; jj = int(j); 
            for q in range(1 + (i * 3 + h * 5) % 4): j = 2.4 + h * 2.6 + q * .42; jj = min(9, int(j)); u = j - jj; px, py = lerp(pts[jj][0], pts[jj + 1][0], u), lerp(pts[jj][1], pts[jj + 1][1], u); dot(c, px, py, 6.5, col, a * ss(k * 10, j, j + .6), 6 if hot else 0)
    text(c, "each knot is a digit", 1430, 940, 24, GREY, ss(t, 3.0, 3.8), align="c"); status(c, t, "record")
@scene(S("g07c") - .3, S("g07d") - .3, .4, .4)
def g07c(c, t, d, g):
    o = S("g07c") - .3; draw_print(c, g, "electric", 520, 470, 660, 470, ss(t, .2, .9), rot=-.6, seed=81, shade=.0); tag(c, g, "Thomas Parker's electric car", 520, 736, 27, ss(t, .6, 1.1), seed=82); under(c, "England, 1880s", 520, 800, 23, ss(t, 1, 1.6)); x0 = 1000; text(c, "Cars built in America, 1900", x0, 270, 28, PAPER, ss(t, .8, 1.5), "Medium")
    for i, (n, v, w) in enumerate((("steam", 1681, "steam"), ("electric", 1575, "electric"), ("petrol", 936, "petrol"))): tm = WD("g07c", w) - o; y = 350 + i * 130; k = eo(t, tm - .1, tm + 1.0); text(c, n, x0, y, 26, PAPER, ss(t, 1, 1.7)); c.drawRect(skia.Rect.MakeXYWH(x0, y + 16, 720 * v / 1681 * k, 34), skia.Paint(AntiAlias=True, Color=rgb(EMBER if i < 2 else DIM, 1))); text(c, f"{int(v * k):,}", x0 + 720 * v / 1681 * k + 14, y + 43, 26, PAPER, ss(t, tm, tm + .5))
    text(c, "U.S. Census, 1900", x0, 770, 20, GREY, ss(t, 2, 2.8)); status(c, t, "record")
AC, BR, LO = WD("g07d", "car") - 1.0, WD("g07d", "machines") - .7, WD("g07d", "thing") - .7
@scene(S("g07d") - .3, BR, .4, .3)
def g07d(c, t, d, g): plate(c, "altcity", t + 5, d + 8, dx=34, z1=1.08, tint=COLD); fog(c, t, .2, .5); status(c, t, "guess")
@scene(BR, LO, .3, .3)
def g07e(c, t, d, g): plate(c, "bronze", t, d, dx=26, z1=1.09, tint=COLD); dust(c, t, 80, .4); status(c, t, "guess")
@scene(LO, S("g08") - .4, .3, .5)
def g07f(c, t, d, g): plate(c, "loom", t, d, dx=30, z1=1.10, tint=COLD); dust(c, t, 80, .35); status(c, t, "guess")
@scene(S("g08") - .4, S("g09") - .4, .5, .5)
def g08(c, t, d, g): plate(c, "altmemorial", t, d, dx=20, z1=1.09, tint=COLD); fog(c, t, .36, .3, 8); status(c, t, "guess")
@scene(S("g09") - .4, S("g10") - .5, .5, .6)
def g09(c, t, d, g): plate(c, "altclass", t, d, dx=24, z1=1.09, tint=COLD); dust(c, t, 70, .35); status(c, t, "guess")
@scene(S("g10") - .5, S("g11") - .4, .6, .5)
def g10(c, t, d, g): plate(c, "altfilm", t, d, dx=18, z1=1.12, tint=COLD); dust(c, t, 50, .3); status(c, t, "guess")
@scene(S("g11") - .4, E("g12") + 2.6, .7, 1.8)
def g11(c, t, d, g):
    """Our faces, seen from over there: smudged, mislabelled, not quite believed."""
    o = S("g11") - .4; tk = S("g12") - o; k = ss(t, tk, tk + 3.2); a = ss(t, .1, 1.4)
    c.saveLayer(None, skia.Paint(ImageFilter=skia.ImageFilters.Blur(3 + 16 * k, 3 + 16 * k), Alphaf=.85 * a * (1 - .9 * k)))
    for i, (n, nm, kk) in enumerate(WALL): x, y = WPOS[i]; draw_print(c, g, n, x, y, 200, 262, 1, rot=((i * 37) % 5 - 2) * .4, seed=60 + i, halo=.6, tint=(.8, .92, 1), **kk)
    c.restore()
    for i, (n, nm, kk) in enumerate(WALL): tag(c, g, FACES[(i * 5 + 3) % 12][1][::-1], WPOS[i][0], WPOS[i][1] + 146, 21, a * (1 - k), glyph=True, minw=150, seed=80 + i, col=mix(PAPER, ICE, .5), reveal=ss(t, .6 + i * .08, 1.4 + i * .08))

# ================================================================ VII
@scene(S("h01") - .9, S("h02") - .3, .8, .4)
def h01(c, t, d, g): plate(c, "graves", t, d + 4, dx=20, z1=1.05, bright=.9, tint=WARM); fog(c, t, .3, .3, 6); snow(c, t, 80, .4); status(c, t, "illus")
@functools.lru_cache(1)
def halves(): r = np.random.default_rng(9); p = r.permutation(1200); q = np.zeros(1200, bool); q[p[:600]] = True; return q, r.random(1200)
@scene(S("h02") - .3, S("h03") - .3, .4, .5)
def h02(c, t, d, g):
    o = S("h02") - .3; th = WD("h02", "Half", 1) - .3 - o; go, ph = halves()
    for i in range(1200): x, y = 160 + (i % 50) * 32.6, 190 + (i // 50) * 29; f = ss(t, th + ph[i] * 2.4, th + ph[i] * 2.4 + .8) if go[i] else 0; k = ss(t, ph[i] * .9, ph[i] * .9 + .4); c.drawCircle(x, y, 7.2, skia.Paint(AntiAlias=True, Color=rgb(mix(PAPER, (44, 44, 47), f), k * .92)))
    text(c, "children who lived to grow up, for most of history: about 1 in 2", 160, 960, 24, PAPER, ss(t, th + 1.4, th + 2.2)); text(c, "Our World in Data; Volk and Atkinson, 2013", 160, 994, 19, GREY, ss(t, th + 1.8, th + 2.6)); status(c, t, "record", 0)
@functools.lru_cache(1)
def _drift():
    """Empty name tags around the centre, none touching another."""
    r = random.Random(12); L = []
    for _ in range(6000):
        x, y, sz, mw = r.uniform(110, W - 110), r.uniform(60, H - 130), r.uniform(12, 24), r.uniform(60, 190); dd = math.hypot((x - W / 2) / 620, (y - 520) / 360)
        if dd > .93 and not (abs(x - W / 2) < 440 and abs(y - 520) < 270) and all(abs(x - q[0]) > (mw + q[3]) / 2 + 44 or abs(y - q[1]) > (sz + q[2]) * .8 + 26 for q in L): L.append((x, y, sz, mw, dd))
        if len(L) >= 95: break
    return L
@scene(S("h03") - .3, S("h04") - .4, .4, .5)
def h03(c, t, d, g):
    o = S("h03") - .3; T3 = [WD("h03", "Newton") - o, WD("h03", "Tesla") - o, WD("h03", "Ludwig") - o]; tw_ = WD("h03", "possibly") - o; r = random.Random(12); k = ss(t, tw_, tw_ + 3.5)
    for i, (x, y, sz, mw, dd) in enumerate(_drift()[: int(len(_drift()) * k)]): tag(c, g, "", x, y, sz, .5 * clamp(dd - .5) * 1.2, minw=mw, seed=i % 24 + 100)
    for i, (n, s) in enumerate((("Isaac Newton", "born too soon"), ("Nikola Tesla", "nine months in bed"), ("Ludwig Maria van Beethoven", "six days"))): q = ss(t, T3[i] - .1, T3[i] + .4); y = 330 + i * 165; tag(c, g, n, W / 2, y, 42, q * (1 if i < 2 else 1 - .6 * ss(t, T3[2] + 1.2, T3[2] + 2.4)), seed=90 + i); under(c, s, W / 2, y + 74, 23, q)
@scene(S("h04") - .4, E("h05") + 3.4, .6, 2.0)
def h04(c, t, d, g):
    o = S("h04") - .4; tm = WD("h04", "music") - o; tg = WD("h05", "gap") - o; tw_ = WD("h05", "feels") - o; k = ss(t, tg, tw_ + .4); q = ss(t, tw_ - .4, tw_ + 1.6)
    if q > 0: plate(c, "crowd", t - tw_ + .4, d - tw_ + .4, q * .95, dx=26, z0=1.0, z1=1.08, tint=WARM); dust(c, t, 50, .3 * q)
    if k < 1: wall(c, t, g, lambda i: (1, ss(t, .1 + (i * 5 % 12) * .12, .8 + (i * 5 % 12) * .12), 1), 1 - k, 1.0 + .010 * t)
@scene(S("h06") - .8, S("h07") - .3, .8, .4)
def h06(c, t, d, g): clay(c, "rise", t * fit_("rise", d)); snow(c, t + 40, 150, .55); place(c, t - .4, "Woolsthorpe, Lincolnshire", "25 December 1642", ss(t, .8, 1.5))
@scene(S("h07") - .3, S("h08") - .5, .5, .9)
def h07(c, t, d, g): clay(c, "cottage", 11 + t * .7); snow(c, t + 60, 150, .5); tag(c, g, "Isaac Newton", W / 2 + 300, 840, 38, ss(t, .5, 1.1), reveal=ss(t, .5, 1.3), minw=tw("Isaac Newton", 38, "Medium"), seed=90); under(c, "1642 to 1727", W / 2 + 300, 918, 24, ss(t, 1.3, 2.1))
@scene(S("h08") - .5, S("h09") - .3, .9, .4)
def h08(c, t, d, g): clay(c, "other", t * fit_("other", d), tint=(.9, .96, 1)); snow(c, t + 80, 160, .55); k = ss(t, .9, 1.7); tag(c, g, "", 200, 100, 26, k, minw=220, seed=97); text(c, "that same winter", 74, 168, 22, GREY, ss(t, 1.3, 2.1))
@scene(S("h09") - .3, S("h10") - .5, .5, 1.6)
def h09(c, t, d, g): plate(c, "runner", t, d, dx=4, dy=8, z0=1.0, z1=1.16, dz=.05, tint=COLD, cy=H * .56); fog(c, t, .40, .15, 12, (.85, .93, 1)); snow(c, t, 200, .6, 70, 60)
@scene(S("h10") - .5, E("h10") + 5.6, .8, 2.4)
def h10(c, t, d, g): o = S("h10") - .5; tk = WD("h10", "name") - o; tag(c, g, "", W / 2, H / 2, 64, ss(t, tk - .1, tk + 1.0), minw=tw("Isaac Newton", 64, "Medium"), seed=97, scale=1 + .012 * t)

# ================================================================ CREDITS
CR0 = E("h10") + 5.8
SRC = ["John Conduitt, Keynes MS 130.10, King's College, Cambridge (The Newton Project)", "W. F. Ogburn and D. Thomas, Are Inventions Inevitable?, 1922", "Nikola Tesla, My Inventions, 1919", "W. Isaacson, In Search of the Real Bill Gates, TIME, 13 January 1997", "D. Parfit, Energy Policy and the Further Future, 1983", "W. Hu et al., Science, 2023; critiques in Genetics and MBE, 2024 and 2025", "J. Jaubert et al., Nature, 2016 (Bruniquel)", "A. Volk and J. Atkinson, 2013; Our World in Data (child mortality)"]
@scene(CR0, CR0 + 7.4, .8, .8)
def cr1(c, t, d, g):
    text(c, "Sources", W / 2, 215, 24, EMBER, 1, "Medium", "c", 3)
    for i, s in enumerate(SRC): text(c, s, W / 2, 290 + i * 62, 25, PAPER, ss(t, .2 + i * .1, .9 + i * .1), align="c")
IMC = ["Portraits: G. Kneller, B. C. Francke, J. K. Stieler, N. Sarony, Maull and Fox, Moffett Studio (public domain)", "Moon and bootprint: NASA.  Coastlines: Natural Earth.  Cities: GeoNames, CC BY", "Antikythera: Marsyas, CC BY 2.5.  Khipu: C. Ableiter, CC BY-SA 3.0.  IBM PC: Boffy b, CC BY-SA 3.0", "Minitel: Tieum, CC BY-SA 3.0.  Mount Shuksan: BiggusDiccus, CC BY-SA 4.0", "Star positions: d3-celestial.  Piano: Salamander Grand, A. Holm, CC BY 3.0", "L. van Beethoven, Piano Sonata No. 14, 1801", "Illustrations, dioramas and portraits of unknown people were generated for this film.", "None of those people ever existed."]
@scene(CR0 + 7.4, CR0 + 14.4, .8, .8)
def cr2(c, t, d, g):
    text(c, "Pictures and sound", W / 2, 215, 24, EMBER, 1, "Medium", "c", 3)
    for i, s in enumerate(IMC): text(c, s, W / 2, 290 + i * 62, 24, PAPER, ss(t, .2 + i * .1, .9 + i * .1), align="c")
@scene(CR0 + 14.4, CR0 + 23.0, 1.0, 2.2)
def cr3(c, t, d, g): text(c, "Narrated by", W / 2, H / 2 - 74, 25, GREY, ss(t, .3, 1.1), align="c"); tag(c, g, "no one", W / 2, H / 2 + 8, 56, ss(t, 1.0, 1.6), reveal=ss(t, 1.1, 1.9), minw=tw("no one", 56, "Medium"), seed=99); under(c, "The voice you have been listening to belongs to someone who was never born.", W / 2, H / 2 + 118, 26, ss(t, 2.6, 3.6))
TOTAL = CR0 + 23.4
SC.sort(key=lambda s: s[0])
def draw(c, g):
    c.clear(rgb(INK))
    for a, b, f, fi, fo in SC:
        if a <= g < b:
            t, d = g - a, b - a; f(c, t, d, g); k = 1.0
            if fi: k = min(k, ss(t, 0, fi))
            if fo: k = min(k, 1 - ss(t, d - fo, d))
            if k < 1: black(c, 1 - k)
