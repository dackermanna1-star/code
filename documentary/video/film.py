"""Edit list, chapter cards, evidence marks, credits. Scenes live in scenes_a / scenes_b and register with @shot."""
import json, re
from engine import *
from engine import _tone

TL = json.load(open(f"{WORK}/timeline.json")); BEATS = TL["beats"]; CH = {c["key"]: c for c in TL["chapters"]}
SHOTS = []; TOTAL = TL["total"]; STORY_END = TL["story_end"]

def key(s): return re.sub(r"[^a-z0-9]", "", s.lower()).replace("z", "s").replace("metre", "meter").replace("catalogue", "catalog")
def word_time(bid, w, n=0):
    b = BEATS[bid]; hits = [s for x, s, e in b["words"] if key(x).startswith(key(w))]
    if hits: return hits[min(n, len(hits) - 1)]
    toks = [key(x) for x in b["text"].split()]; i = next((i for i, x in enumerate(toks) if x.startswith(key(w))), 0); return b["start"] + (b["end"] - b["start"]) * i / max(1, len(toks))

def shot(anchor, off=0.0, x=1.0):
    """Start a shot at a beat (plus offset). x is the dissolve from the previous shot, in seconds; 0 is a cut."""
    def deco(fn):
        if not anchor.startswith("chap:") and anchor not in BEATS: return fn          # line was cut from the script
        if anchor.startswith("chap:"): t = CH[anchor[5:]]["start"] + off
        elif isinstance(off, tuple) and off[0] == "word": t = word_time(anchor, off[1]) + off[2]
        elif isinstance(off, tuple) and off[0] == "end": t = BEATS[anchor]["end"] + off[1]
        else: t = BEATS[anchor]["start"] + off
        SHOTS.append(dict(name=fn.__name__, start=t, x=x, fn=fn, src=f"{anchor}{off}")); return fn
    return deco

class T:
    """Clock handed to a scene: narration cues in the scene's own time."""
    def __init__(s, t0): s.t0 = t0
    def b(s, i): return BEATS[i]["start"] - s.t0
    def e(s, i): return BEATS[i]["end"] - s.t0
    def w(s, i, w, n=0): return word_time(i, w, n) - s.t0

def cap(f, a, b, al):
    """Archive caption, lower right."""
    if al > 0: text(f, a, W - 96, H - 108, 20, "sans", (.74, .735, .71), al, anchor="r"); text(f, b, W - 96, H - 82, 17, "sans", DIM, al, anchor="r")

@functools.lru_cache(2)
def _treeline(seed=5):
    r = np.random.default_rng(seed); xs = np.arange(2600); y = 26 * np.interp(xs, np.arange(0, 2700, 190), r.normal(0, 1, 15)) + 10 * np.interp(xs, np.arange(0, 2700, 46), r.normal(0, 1, 59)) + 5 * np.interp(xs, np.arange(0, 2610, 9), np.abs(r.normal(0, 1, 290))); return y.astype(np.float32)

def night_house(t, lit=1.0, push=0.0, sky=1.0):
    """A house on a dark plain with one lit window. Used for Earth, and later for its absence."""
    f = black(); z = 1 + .10 * push; stars(16000, 9).draw(f, .6 + t * .0008, .34, a=1.15 * sky, fov=52, t=t); yy = np.arange(H, dtype=np.float32)[:, None]; f += np.clip(1 - np.abs(yy - 760) / 420, 0, 1)[..., None] ** 2.2 * np.float32([.058, .072, .098]) * sky
    xs = (np.arange(W) - W / 2) / z + 1300; hy = 540 + (238 - np.interp(xs, np.arange(2600), _treeline())) * z; m = np.clip(yy - hy[None], 0, 1)[..., None]; f *= 1 - m; f += m * np.float32([.0035, .004, .0055])
    P = lambda x, y: ((x - W / 2) * z + W / 2, (y - 540) * z + 540); poly = np.array([P(*p) for p in ((1168, 800), (1168, 727), (1154, 727), (1212, 676), (1292, 676), (1338, 727), (1326, 727), (1326, 800))], np.float32); mk = np.zeros((H, W), np.uint8)
    cv2.fillPoly(mk, [np.round(poly * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); mm = (mk.astype(np.float32) / 255)[..., None]; f *= 1 - mm; f += mm * np.float32([.0025, .003, .004])
    if lit > 0:
        x0, y0 = P(1234, 742); x1, y1 = P(1254, 770); fl = lit * (1 + .025 * math.sin(t * 2.1) + .02 * math.sin(t * 5.3)); glow(f, (x0 + x1) / 2, (y0 + y1) / 2, 62, (1, .62, .28), .10 * fl); glow(f, (x0 + x1) / 2, (y0 + y1) / 2, 19, (1, .66, .32), .26 * fl); mk[:] = 0
        cv2.rectangle(mk, (int(x0 * 16), int(y0 * 16)), (int(x1 * 16), int(y1 * 16)), 255, -1, cv2.LINE_AA, 4); over(f, (1., .80, .50), mk.astype(np.float32) / 255, .95 * fl); xm = (x0 + x1) / 2; polyline(f, [(xm, y0), (xm, y1)], (.2, .12, .06), .8 * fl, 1.6)
        g = np.exp(-((np.arange(W) - xm) / 95) ** 2)[None] * np.clip(1 - np.abs(yy - 822 * z + 540 * (z - 1)) / 30, 0, 1); f += g[..., None].astype(np.float32) * np.float32([.10, .058, .024]) * fl
    return f


# Lower-left source lines. Mark: measured / argued / imagined, as introduced in "The Arithmetic".
CITES = [
    ("open7", "control", "measured", "Sagan et al., Nature 365, 715 (1993)", 6.5),
    ("arith2", "Enrico", "measured", "E. Jones, Los Alamos report LA-10311-MS (1985)", 5.5),
    ("arith7", "estimate", "argued", "Bryson et al., Astronomical Journal (2021)", 6.5),
    ("visit2", "Carl", "argued", "Sagan, Planetary and Space Science 11, 485 (1963)", 8),
    ("visit6", "logbook", "measured", "Papyrus Jarf A and B. Tallet (2017)", 8),
    ("visit8", "oldest", "argued", "Schmidt & Frank, Int. J. of Astrobiology (2019)", 8),
    ("visit10", "photographs", "measured", "Lunar Reconnaissance Orbiter, 2009 to present", 4.5),
    ("window3", "oxygen", "measured", "Great Oxidation Event, c. 2.4 billion years ago", 6),
    ("window4", "seventeen", "measured", "Kaltenegger & Faherty, Nature 594, 505 (2021)", 7),
    ("window5", "telescope", "argued", "Turyshev & Toth, solar gravitational lens studies (2020)", 7),
    ("window9", "sent", "imagined", "After Bracewell, Nature 186, 670 (1960)", 4.5),
    ("under3", "single", "measured", "Giraud, Pedersen & Keller, PNAS 99, 6075 (2002)", 5.5),
    ("under5", "suggested", "imagined", "The \u201czoo hypothesis\u201d. Ball, Icarus 19, 347 (1973)", 6.5),
    ("narrow3", "one", "measured", "Origin of complex cells, c. 2 billion years ago", 6),
    ("narrow6", "minds", "imagined", "After Stern (2017)", 6),
    ("narrow7", "Hanson", "argued", "Hanson, The Great Filter (1998)", 7),
    ("narrow9", "hope", "argued", "Bostrom, Where Are They? (2008)", 6),
    ("paper1", "measured", "measured", "Fermi, My Observations During the Explosion at Trinity (1945)", 7),
    ("paper4", "model", "argued", "Balbi & Lingam, Waste Heat and Habitability (2024)", 5.5),
    ("paper7", "million", "imagined", "Illustrative numbers", 6),
    ("sand2", "Voyager", "measured", "NASA. 18 November 2026", 6),
    ("sand5", "equations", "imagined", "Alcubierre, Classical and Quantum Gravity 11 (1994)", 6),
    ("tub2", "strong", "measured", "Big Ear, Ohio State University, 15 August 1977", 8),
    ("tub3", "cloud", "argued", "M\u00e9ndez et al. (2024, 2025)", 5),
    ("tub4", "three", "measured", "Wright, Kanodia & Lubar, Astronomical Journal 156, 260 (2018)", 8),
    ("tub6", "three", "argued", "Sandberg, Drexler & Ord, Dissolving the Fermi Paradox (2018)", 9),
    ("cat2", "Jocelyn", "measured", "Hewish, Bell et al., Nature 217, 709 (1968)", 7),
    ("cat5", "star", "measured", "KIC 8462852, Kepler photometry, 2009 to 2013", 5.5),
    ("cat7", "asleep", "imagined", "Sandberg, Armstrong & \u0106irkovi\u0107 (2017)", 7),
    ("ctrl3", "twenty", "measured", "NASA. End of mission, 21 September 2003", 6),
]
_C = [(word_time(b, w) - .3, word_time(b, w) - .3 + n, k, s) for b, w, k, s, n in CITES if b in BEATS]
def overlay(f, t):
    for a, b, k, s in _C:
        if a < t < b: al = window(t, a, b, .8, .9); marker(f, 104, H - 89, k, 7, al * .95, (.82, .81, .78), 1.3); text(f, s, 124, H - 82, 19, "sans", (.66, .655, .635), al)

CREDITS = [("The Long Quiet", None), ("Picture", "NASA, JPL-Caltech, SETI Institute, ESA, STScI, ESO / S. Brunier. Milky Way map by R. Hurt. Galileo, Voyager, Viking, Apollo, LRO and Kepler archives. U.S. Department of Energy. Library of Congress. The Metropolitan Museum of Art. UC Santa Barbara IZC. iNaturalist. Prelinger Archives. Hipparcos catalogue, via VizieR. Natural Earth. Planet maps by Solar System Scope, CC BY 4.0."), ("Music", "Composed and synthesised for this film. Piano: Salamander Grand by Alexander Holm, CC BY 3.0."), ("Voice", "A synthetic narrator, designed from a written description. It is not a copy of anyone."), ("Diagrams marked \u201cSchematic\u201d are illustrations, not data.", None)]

import scenes_a, scenes_b  # noqa: E402  (register shots)
SHOTS.sort(key=lambda s: s["start"])
for i, s in enumerate(SHOTS): s["end"] = SHOTS[i + 1]["start"] + SHOTS[i + 1]["x"] if i + 1 < len(SHOTS) else TOTAL
CARDS = [(c["start"], c["start"] + c["lead"], c["title"]) for c in TL["chapters"] if c["title"]]
_st = [s["start"] for s in SHOTS]

def run(s, t):
    lt = t - s["start"]; return s["fn"](lt, s["end"] - s["start"], T(s["start"]))

def frame(i):
    t = i / FPS; import bisect; k = max(0, bisect.bisect_right(_st, t) - 1); s = SHOTS[k]; f = None
    for a, b, title in CARDS:
        if a - 1.5 <= t < b:                    # end of chapter: to black, then the card, then the picture comes up under the first line
            if t < a: base = run(s, t) if not (k and t < s["start"] + s["x"]) else None; f = (base if base is not None else run(s, t)) * (1 - ramp(t, a - 1.5, a - .15))
            elif t < s["start"] or s["start"] < a: f = black()
            else: f = run(s, t) * ramp(t, s["start"], s["start"] + 1.1)
            if t >= a: al = window(t, a + .35, b - .25, .8, .8); text(f, title, W / 2, 558, 54, "serif", BONE, al, track=6, anchor="c", blur=1.6 * (1 - ramp(t, a + .3, a + 1.2)))
            break
    if f is None:
        f = run(s, t)
        if k and s["x"] > 0 and t < s["start"] + s["x"] and not any(c[0] <= s["start"] < c[1] for c in CARDS):
            u = smooth((t - s["start"]) / s["x"]); f = run(SHOTS[k - 1], t) * (1 - u) + f * u
    overlay(f, t)
    if t > STORY_END - 1: f *= 1 - ramp(t, STORY_END - 1, STORY_END); credits(f, t - STORY_END)
    return finish(f, i)

def credits(f, t):
    a = window(t, .8, TOTAL - STORY_END - .6, 1.2, 1.4); y = 330
    if a <= 0: return
    for h, b in CREDITS:
        if b is None: text(f, h, 560, y, 34 if h == "The Long Quiet" else 19, "serif" if h == "The Long Quiet" else "sans", BONE if h == "The Long Quiet" else DIM, a); y += 78 if h == "The Long Quiet" else 40; continue
        text(f, h, 560, y, 19, "sans", (.72, .715, .69), a); cur = ""
        for w_ in b.split():
            if len(cur) + len(w_) > 86: text(f, cur, 700, y, 19, "sans", DIM, a); y += 29; cur = ""
            cur = (cur + " " + w_).strip()
        text(f, cur, 700, y, 19, "sans", DIM, a); y += 56
