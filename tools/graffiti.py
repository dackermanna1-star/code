"""Stroke-based graffiti: hand-drawn letter skeletons, bent per instance, then
"painted" with models of a spray can, a mop, a chisel marker, a pen or a key.

Output alpha is paint *density*; the renderer thresholds it against a droplet
texture, so faint overspray breaks up into real specks when seen up close.
"""
import numpy as np, cv2, math

# ---- skeletons -------------------------------------------------------------
# unit height, y up. "x,y" points; '*' = sharp corner; '|' separates strokes.
CAPS = {
"A": ["0,0 .28,.98* .4,1.02* .62,0 .7,-.08|.02,.36 .3,.4 .72,.34", "-.05,-.05 .2,.6 .42,1* .5,.5 .6,-.12|-.1,.3 .8,.42"],
"B": ["0,1.02 .05,.5 .02,-.02*|-.12,.95 .35,1.05 .55,.82 .4,.58 .1,.52* .5,.48 .66,.22 .4,-.02 -.05,.02", ".04,1 0,0*|0,1 .5,.95 .5,.62 .08,.52* .62,.4 .55,.05 -.1,-.03"],
"C": [".62,.86 .4,1.03 .1,.85 0,.45 .12,.08 .4,-.03 .68,.16", ".7,1 .3,.96 .02,.6 .06,.15 .35,-.05 .75,.08"],
"D": [".05,1 .02,0*|-.1,.98 .4,1 .7,.7 .66,.3 .4,.02 -.08,-.02", "0,.95 .06,.02* .5,.05 .72,.5 .5,.95 -.12,1.02"],
"E": [".6,1 .1,1.0* .04,.5* .02,0* .62,-.04|.04,.52 .5,.56", ".62,.92 .3,1.04 .06,.84 .2,.58 .42,.55* .1,.5 0,.2 .25,-.03 .66,.1"],
"F": [".64,1.02 .08,.98* .06,.4 0,-.1|.05,.55 .5,.58", ".7,.95 .1,1.02* .04,.5 .1,-.15|-.08,.5 .52,.54"],
"G": [".62,.88 .36,1.03 .06,.8 0,.35 .2,0 .55,.02 .66,.4* .32,.42", ".7,.95 .3,1 .02,.6 .08,.12 .42,-.04 .66,.12 .62,.45* .3,.4|.62,.45 .66,-.25"],
"H": [".04,1.02 0,-.02|.62,1.04 .6,-.05|0,.48 .62,.56", "-.02,1 .08,.5 .02,-.05|.0,.4 .3,.6 .58,.5* .6,1.02|.58,.5 .66,-.1"],
"I": [".1,1 .08,0", "-.1,1 .3,1.02|.1,1 .08,0|-.12,0 .32,-.02"],
"J": [".5,1 .52,.3 .36,-.02 .08,.04 0,.25|.2,1 .72,1.02", ".45,1.02 .5,.2 .25,-.1 -.05,.12"],
"K": [".03,1.02 0,-.03|.62,1 .06,.46* .3,.4 .68,-.08", ".06,1 .02,-.02|.72,1.08 .04,.42* .4,.35 .8,-.2"],
"L": [".06,1.02 0,.02* .6,-.02", ".1,1 .02,.5 -.02,.02* .35,.05 .75,-.06"],
"M": ["-.02,0 .1,1.02* .36,.4* .66,1.03* .76,-.03", "0,-.1 .06,.9 .16,1* .36,.35* .62,1.05* .74,.5 .78,-.1"],
"N": ["0,0 .05,1* .55,.02* .6,1.04", "-.02,-.1 .08,1.02* .5,-.04* .66,1.15"],
"O": [".34,1.02 .06,.82 0,.42 .2,0 .5,.02 .68,.45 .58,.88 .26,1.02", ".45,1 .1,.9 0,.4 .3,-.03 .66,.3 .6,.85 .2,1.04"],
"P": [".05,1 .02,-.08|-.12,.94 .4,1.05 .64,.78 .42,.5 .04,.46", ".04,1.02 .06,.4 0,-.18|0,1 .55,.98 .58,.62 .05,.5"],
"Q": [".34,1.02 .06,.82 0,.42 .2,0 .5,.02 .68,.45 .58,.88 .26,1.02|.36,.28 .78,-.18", ".45,1 .1,.9 0,.4 .3,-.03 .66,.3 .6,.85 .2,1.04|.4,.3 .85,-.1"],
"R": [".04,1 0,-.03|-.12,.96 .4,1.04 .58,.78 .38,.52 .04,.48* .3,.44 .7,-.1", ".06,1.02 .02,0|0,1 .5,1 .54,.64 .08,.5* .4,.3 .78,-.16"],
"S": [".6,.9 .34,1.04 .06,.86 .16,.58 .5,.44 .62,.18 .36,-.04 -.02,.12", ".7,1.02 .1,.92* .04,.62* .6,.42* .56,.04* -.1,-.06"],
"T": [".32,1 .3,-.04|-.06,.98 .72,1.03", ".38,1 .3,.4 .34,-.12|-.1,.92 .3,1.04 .78,.98"],
"U": [".02,1.02 0,.35 .2,-.02 .48,.04 .62,.4 .62,1.03", "0,1 .04,.2 .3,-.05 .58,.15 .64,1.04|.64,.4 .72,-.06"],
"V": ["0,1.03 .3,-.03* .62,1.05", "-.05,.95 .06,1.04 .32,-.1* .7,1.12"],
"W": ["-.02,1.02 .16,-.02* .38,.66* .6,-.03* .82,1.05", "0,1 .1,.1 .24,-.02 .4,.5* .56,-.04 .74,.2 .84,1.08"],
"X": ["0,1.02 .62,-.04|.62,1.03 -.02,-.02", "-.06,.96 .7,-.12|.72,1.1 -.1,-.1"],
"Y": ["0,1.02 .3,.5* .6,1.04|.3,.5 .28,-.05", ".02,1 .1,.62 .4,.56 .6,1.02* .56,.1 .3,-.22 .02,-.1"],
"Z": ["0,.97 .6,1.02* .02,.02* .66,-.02", "-.06,.9 .64,1.04* .1,.46 .5,.4* 0,-.04* .8,.04"],
"0": [".3,1 .05,.8 0,.4 .2,0 .45,.05 .58,.5 .48,.9 .26,1"], "1": [".0,.78 .22,1.02* .2,-.02"],
"2": [".02,.78 .2,1.02 .5,.95 .52,.65 .02,0* .62,.02"], "3": [".04,.9 .3,1.03 .54,.8 .2,.54* .58,.36 .4,0 0,.06"],
"4": [".42,-.05 .45,1.02* 0,.32* .64,.36"], "5": [".56,1 .1,.98* .06,.56* .45,.58 .56,.25 .3,-.03 0,.06"],
"6": [".5,1 .12,.7 .02,.25 .26,-.03 .52,.18 .36,.46 .06,.34"], "7": [".0,.97 .6,1.0* .2,-.05|.12,.5 .5,.52"],
"8": [".3,.54 .06,.76 .3,1.02 .5,.78 .28,.54 .02,.26 .28,-.03 .58,.24 .3,.54"], "9": [".52,.7 .25,.52 .06,.78 .28,1.02 .52,.8 .5,.3 .3,-.05"],
"!": [".1,1.05 .06,.32|.04,.05 .06,.0"], "?": [".02,.8 .25,1.03 .5,.8 .24,.5 .22,.28|.2,.04 .22,0"],
".": [".05,.04 .07,.0"], "'": [".1,1.08 .04,.8"], "-": ["0,.45 .4,.48"], ",": [".08,.06 .0,-.16"], "&": [".6,0 .1,.75 .3,1 .42,.75 .02,.25 .22,-.02 .6,.35"],
"#": [".2,1 .1,0|.5,1 .4,0|0,.65 .65,.68|-.04,.32 .6,.34"], "=": ["0,.6 .5,.62|0,.35 .5,.37"], "+": [".25,.75 .25,.2|0,.47 .5,.48"], "/": [".5,1.05 0,-.1"], ":": [".05,.6 .07,.57|.05,.12 .07,.08"], "\"": [".02,1.08 0,.82|.2,1.08 .17,.82"],
}
LOW = {
"a": ".4,.42 .14,.5 .0,.24 .14,0 .36,.12 .42,.46* .42,.08 .52,0", "b": ".04,1 .02,.02* .1,.4 .32,.46 .42,.22 .24,-.02 .02,.06",
"c": ".4,.4 .18,.5 0,.24 .16,-.02 .42,.08", "d": ".4,.36 .16,.48 0,.2 .16,-.02 .38,.14 .46,1.0* .42,.02", "e": ".02,.24 .38,.3 .24,.5 .02,.3 .1,.0 .42,.08",
"f": ".4,.98 .2,.96 .14,.5 .12,-.04|-.04,.48 .34,.5", "g": ".38,.42 .14,.48 .02,.22 .18,.04 .4,.44* .38,-.25 .12,-.36 -.02,-.2",
"h": ".04,1 .02,0* .12,.38 .3,.48 .38,.26 .38,0", "i": ".04,.48 .05,.02|.05,.7 .07,.68", "j": ".14,.48 .12,-.24 -.08,-.28|.14,.7 .16,.68",
"k": ".04,1 .02,0|.34,.5 .04,.22* .38,-.02", "l": ".04,1 .04,.08 .14,0", "m": ".02,.48 .02,0* .12,.42 .24,.44 .28,.02* .38,.42 .5,.44 .56,0",
"n": ".02,.48 .02,0* .14,.42 .32,.44 .38,0", "o": ".2,.48 .02,.3 .1,.02 .32,.06 .38,.34 .18,.48", "p": ".02,.48 0,-.34|.02,.36 .26,.5 .4,.24 .2,-.02 .02,.08",
"q": ".38,.42 .14,.48 .02,.22 .18,0 .38,.2* .4,-.36", "r": ".02,.48 .02,0* .1,.36 .32,.46", "s": ".34,.42 .12,.48 .06,.32 .32,.18 .24,-.02 -.02,.06",
"t": ".14,.86 .12,.1 .3,.02|-.04,.52 .34,.54", "u": ".02,.48 .04,.08 .24,.02 .36,.46* .36,.06 .46,0", "v": "0,.48 .18,0* .38,.5",
"w": "0,.48 .12,0* .26,.34* .4,0* .54,.5", "x": "0,.48 .36,0|.36,.5 0,-.02", "y": "0,.48 .06,.14 .3,.12 .38,.48* .32,-.3 .04,-.34", "z": "0,.46 .36,.48* 0,.0* .4,.02",
}
def parse(s):
    out = []
    for st in s.split("|"):
        pts, sharp = [], []
        for t in st.split():
            sh = t.endswith("*"); x, y = t.rstrip("*").split(","); pts.append((float(x), float(y))); sharp.append(sh)
        out.append((np.array(pts), sharp))
    return out

def smooth(pts, sharp=None, step=.02):
    """Catmull-Rom through the points, broken at sharp corners."""
    pts = np.asarray(pts, float); n = len(pts)
    if n < 2: return np.vstack([pts, pts + 1e-3])
    sharp = sharp or [False] * n
    out = []
    for i in range(n - 1):
        p1, p2 = pts[i], pts[i + 1]
        p0 = pts[i - 1] if i > 0 and not sharp[i] else p1 - (p2 - p1) * .4
        p3 = pts[i + 2] if i + 2 < n and not sharp[i + 1] else p2 + (p2 - p1) * .4
        m = max(3, int(np.hypot(*(p2 - p1)) / step)); t = np.linspace(0, 1, m, endpoint=False)[:, None]
        out.append(.5 * (2*p1 + (p2 - p0)*t + (2*p0 - 5*p1 + 4*p2 - p3)*t**2 + (3*p1 - p0 - 3*p2 + p3)*t**3))
    out.append(pts[-1:]); return np.vstack(out)

def word(text, rng, style=None, wild=.06, slant=.12, gap=.16, stretch=(1, 1), bounce=.06, lower=False):
    """text -> list of polylines (unit cap height)."""
    x = 0; strokes = []
    for i, ch in enumerate(text):
        if ch == " ": x += .42; continue
        low = lower and ch in LOW
        g = [LOW[ch]] if low else CAPS.get(ch.upper())
        if not g: continue
        s = g[(style if style is not None else rng.integers(len(g))) % len(g)]
        kx = stretch[0] * rng.uniform(1 - wild*2, 1 + wild*2); ky = stretch[1] * rng.uniform(1 - wild, 1 + wild*1.4); dy = rng.normal(0, bounce); rot = rng.normal(0, wild * .6)
        w = 0; c, sn = math.cos(rot), math.sin(rot); w0 = 0
        for pts, sh in parse(s):
            p = pts + rng.normal(0, wild * .35, pts.shape)
            p = p @ np.array([[c, sn], [-sn, c]]); p = p * [kx, ky]
            p[:, 0] += p[:, 1] * slant; w = max(w, pts[:, 0].max() * kx); w0 = min(w0, pts[:, 0].min() * kx * .5)
            strokes.append(smooth(p + [x - w0, dy], sh))
        x += w - w0 + gap * rng.uniform(.6, 1.3)
    return strokes, x

def flourish(kind, w, rng):
    r = rng.uniform
    if kind == "under": return [smooth([(w*1.02, -.12), (w*.5, -.22 + r(-.04, .04)), (-.1, -.14)]) if r() < .5 else smooth([(-.15, -.2), (w*.6, -.26), (w*1.1, -.1), (w*.3, -.36), (w*.9, -.42)])]
    if kind == "arrow": return [smooth([(-.1, -.25), (w*.6, -.3), (w*1.18, -.12)]), smooth([(w*1.0, -.02), (w*1.2, -.12), (w*1.02, -.3)], [0, 1, 0])]
    if kind == "crown": x = w * .4; return [smooth([(x, 1.15), (x - .06, 1.5), (x + .14, 1.28), (x + .22, 1.58), (x + .34, 1.28), (x + .54, 1.5), (x + .46, 1.15), (x, 1.15)], [1]*8)]
    if kind == "halo": x = w * .5; return [smooth([(x - .3, 1.3), (x, 1.4), (x + .3, 1.3), (x, 1.22), (x - .32, 1.3)])]
    if kind == "star": x, y = w + .25, .9; a = [math.pi/2 + i * math.pi * 4 / 5 for i in range(6)]; return [smooth([(x + .18*math.cos(t), y + .18*math.sin(t)) for t in a], [1]*6)]
    if kind == "quotes": return [smooth([(-.2, 1.12), (-.24, .9)]), smooth([(-.32, 1.1), (-.36, .9)]), smooth([(w + .12, 1.12), (w + .08, .9)]), smooth([(w + .24, 1.1), (w + .2, .9)])]
    if kind == "box": return [smooth([(-.2, -.2), (w + .15, -.25), (w + .2, 1.2), (-.15, 1.25), (-.22, -.3)], [1]*5)]
    if kind == "x": return [smooth([(w + .1, .1), (w + .4, -.2)]), smooth([(w + .4, .1), (w + .1, -.2)])]
    if kind == "slash": return [smooth([(-.2, .3), (w + .3, .75)])]
    return []

DOODLES = {
"heart": ".5,.2* .02,.62 .2,.98 .5,.74* .8,1 .98,.62 .5,.2",
"eye": "0,.5 .5,.86 1,.5 .5,.16 0,.5|.5,.68 .34,.5 .5,.33 .66,.5 .5,.68|.05,.72 -.1,.95|.25,.86 .18,1.1|.5,.92 .5,1.18|.75,.86 .84,1.1|.95,.72 1.1,.95",
"smile": ".5,1 .05,.8 0,.4 .3,0 .7,.02 1,.4 .9,.85 .5,1|.32,.7 .32,.55|.66,.7 .66,.55|.2,.38 .5,.16 .8,.4",
"skull": ".25,.3 .05,.55 .2,.95 .55,1.05 .88,.85 .92,.5 .74,.3* .72,.02* .3,.02* .27,.3|.3,.62 .24,.5 .36,.44 .44,.56 .3,.62|.62,.62 .58,.48 .7,.44 .78,.56 .62,.62|.5,.42 .46,.32 .55,.32 .5,.42|.42,.18 .42,.02|.52,.18 .52,.02|.62,.18 .62,.02",
"arrow": "0,.5 1,.5|.75,.75 1,.5* .75,.25", "star": ".5,1* .2,.05* .98,.64* .02,.64* .8,.05* .5,1",
"peace": ".5,1 .05,.75 .05,.25 .5,0 .95,.25 .95,.75 .5,1|.5,1 .5,0|.5,.5 .16,.15|.5,.5 .84,.15",
"tally": "0,.1 .04,.9|.2,.08 .22,.92|.4,.1 .42,.9|.58,.08 .62,.92|-.1,.3 .75,.7", "bolt": ".6,1.1* .1,.45* .5,.5* .2,-.1* .95,.62* .52,.58* .6,1.1",
"cat": ".1,.2 .02,.6 .12,1.02* .32,.8* .66,.8* .88,1.02* .95,.6 .85,.2 .5,.05 .1,.2|.3,.55 .3,.45|.7,.55 .7,.45|.45,.35 .5,.28 .55,.35|.1,.4 -.2,.46|.1,.3 -.2,.28|.88,.4 1.2,.46|.88,.3 1.2,.28",
"cube": "0,0* .7,0* .7,.7* 0,.7* 0,0|.3,.3* 1,.3* 1,1* .3,1* .3,.3|0,0 .3,.3|.7,0 1,.3|.7,.7 1,1|0,.7 .3,1",
"mush": "0,.5 .1,.85 .5,1.05 .9,.85 1,.5* .5,.42 0,.5|.35,.42 .32,.05 .5,0 .68,.05 .65,.42|.3,.78 .22,.68 .34,.66 .3,.78|.62,.88 .56,.78 .7,.76 .62,.88",
"spiral": ".5,.5 .56,.44 .62,.54 .5,.66 .34,.56 .36,.34 .6,.26 .82,.44 .76,.78 .44,.9 .14,.7 .12,.3 .44,.04",
"drip": "0,.9 .5,1 1,.9 .9,.6 .85,.1 .75,.6 .6,.5 .52,-.2 .44,.5 .3,.62 .22,.3 .14,.62 0,.9",
}
def doodle(name, rng, wild=.04):
    out = []
    for pts, sh in parse(DOODLES[name]): out.append(smooth(pts + rng.normal(0, wild * .4, pts.shape), sh))
    return out, 1.0

# ---- paint models ----------------------------------------------------------
def _resample(p, d):
    seg = np.hypot(*np.diff(p, axis=0).T); s = np.r_[0, np.cumsum(seg)]
    n = max(2, int(s[-1] / d) + 1); t = np.linspace(0, s[-1], n)
    return np.c_[np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1])], t / max(s[-1], 1e-9)

def _discs(shape, P, R, val=255):
    """max-composited antialiased discs."""
    m = np.zeros(shape, np.uint8)
    for (x, y), r in zip(P, R): cv2.circle(m, (int(x * 16), int(y * 16)), max(4, int(r * 16)), int(val), -1, cv2.LINE_AA, 4)
    return m

class Canvas:
    """RGBA paint layer, straight alpha. Row 0 is the TOP of the panel."""
    def __init__(self, w_m, h_m, k, rng):
        self.k, self.wm, self.hm, self.rng = k, w_m, h_m, rng
        self.w, self.h = int(w_m * k), int(h_m * k)
        self.rgb = np.zeros((self.h, self.w, 3), np.float32); self.a = np.zeros((self.h, self.w), np.float32)
        self.scr = np.zeros((self.h, self.w), np.float32)   # scratches (glaze / paint removed)
        self.mask = None

    def _over(self, x0, y0, a, col):
        h, w = a.shape; X0, Y0 = max(0, x0), max(0, y0); X1, Y1 = min(self.w, x0 + w), min(self.h, y0 + h)
        if X1 <= X0 or Y1 <= Y0: return
        a = a[Y0-y0:Y1-y0, X0-x0:X1-x0]
        if self.mask is not None: a = a * self.mask[Y0:Y1, X0:X1]
        sl = (slice(Y0, Y1), slice(X0, X1)); A = self.a[sl]; na = a + A * (1 - a)
        t = np.where(na > 1e-5, a / np.maximum(na, 1e-5), 0)[..., None]
        self.rgb[sl] = self.rgb[sl] * (1 - t) + np.asarray(col, np.float32) * t; self.a[sl] = na

    def stroke(self, strokes, x, y, size, col, tool="spray", width=.02, op=1.0, drip=.5, rot=0.0):
        """strokes in unit space; (x, y) = lower-left in metres from panel bottom-left."""
        rng, k = self.rng, self.k; c, s = math.cos(rot), math.sin(rot); P = []
        for st in strokes:
            q = st * size @ np.array([[c, s], [-s, c]]) + [x, y]; P.append(np.c_[q[:, 0] * k, (self.hm - q[:, 1]) * k])
        wpx = width * k; pad = int(wpx * 4 + 10); allp = np.vstack(P)
        dripm = int((.55 if tool in ("spray", "mop") else 0) * k)
        x0, y0 = np.floor(allp.min(0)).astype(int) - pad; x1, y1 = np.ceil(allp.max(0)).astype(int) + pad; y1 += dripm
        x0, y0 = max(x0, -400), max(y0, -400); x1, y1 = min(x1, self.w + 400), min(y1, self.h + 400)
        if x1 <= x0 or y1 <= y0: return
        W, H = x1 - x0, y1 - y0; shape = (H, W); off = np.array([x0, y0])
        core = np.zeros(shape, np.uint8); heavy = []
        for p in P:
            q, t = _resample(p - off, max(.7, wpx * .16)); n = len(q)
            wob = 1 + .12 * np.sin(t * rng.uniform(4, 12) + rng.uniform(0, 6))
            if tool == "chisel":
                ang = -.7; d = np.array([math.cos(ang), math.sin(ang)]) * wpx * .5; th = max(1, int(round(wpx * .24)))
                for i in range(n - 1): cv2.fillConvexPoly(core, np.round(np.array([q[i]-d, q[i]+d, q[i+1]+d, q[i+1]-d]) * 16).astype(np.int32), 255, cv2.LINE_AA, 4)
                for e in (0, -1): cv2.line(core, tuple(np.round((q[e]-d)*16).astype(int).tolist()), tuple(np.round((q[e]+d)*16).astype(int).tolist()), 255, th, cv2.LINE_AA, 4)
            else:
                taper = np.clip(np.minimum(t, 1 - t) * (14 if tool == "spray" else 22) + (.62 if tool == "spray" else .55), 0, 1)
                np.maximum(core, _discs(shape, q, wpx * .5 * taper * wob), out=core)
            # paint pools where the hand slows: ends and tight turns
            if n > 6:
                v = np.gradient(q, axis=0); a = np.unwrap(np.arctan2(v[:, 1], v[:, 0])); curv = np.abs(np.gradient(a)); curv[:2] = curv[-2:] = .35
                heavy += [(q[i], curv[i]) for i in rng.choice(n, min(n, 10), p=(curv + .02) / (curv + .02).sum())]
        m = core.astype(np.float32) / 255
        if tool == "spray":
            soft = cv2.GaussianBlur(m, (0, 0), max(.6, wpx * .11)); halo = cv2.GaussianBlur(m, (0, 0), wpx * .55); wide = cv2.GaussianBlur(cv2.resize(m, (max(1, W//4), max(1, H//4)), interpolation=cv2.INTER_AREA), (0, 0), wpx * .32)
            wide = cv2.resize(wide, (W, H)); a = np.maximum(np.clip(soft * 1.25 - .06, 0, 1), halo * .34) + wide * .07
            # spat droplets
            nd = int(sum(len(p) for p in P) * .10)
            for _ in range(nd):
                p = P[rng.integers(len(P))]; b = p[rng.integers(len(p))] - off + rng.normal(0, wpx * 1.1, 2); r = rng.exponential(.32) + .25
                cv2.circle(core, (int(b[0]*16), int(b[1]*16)), int(r*16), 255, -1, cv2.LINE_AA, 4)
            a = np.maximum(a, cv2.GaussianBlur(core.astype(np.float32)/255, (0, 0), .55) * .9)
        elif tool == "mop": a = cv2.GaussianBlur(m, (0, 0), .7)
        elif tool == "chisel":
            a = cv2.GaussianBlur(m, (0, 0), .6); st = cv2.resize(rng.random((max(2, H//2), max(2, W//40))).astype(np.float32), (W, H)); a *= .84 + .16 * st
        elif tool == "pen": a = cv2.GaussianBlur(m, (0, 0), .5)
        else: a = cv2.GaussianBlur(m, (0, 0), .45); a *= np.clip(cv2.resize(rng.random((max(2, H//5), max(2, W//5))).astype(np.float32), (W, H)) * 1.9, .15, 1)
        # drips
        if tool in ("spray", "mop") and drip > 0 and heavy:
            nd = rng.poisson(drip * (3 + .5 * len(P))); dm = np.zeros(shape, np.uint8); wts = np.array([h[1] for h in heavy]) + .1
            for i in rng.choice(len(heavy), min(nd, len(heavy)), replace=False, p=wts / wts.sum()):
                q = heavy[i][0]; L = min(rng.exponential(.075) + .012, .5) * k * (1.3 if tool == "mop" else 1); r0 = rng.uniform(.0009, .0021) * k; r0 = min(r0, wpx * .3)
                n = max(4, int(L)); yy = np.linspace(0, L, n); xx = np.cumsum(rng.normal(0, .035, n)); xx -= xx[0]
                rr = r0 * (1.5 * np.exp(-yy / (6 * r0 + 1)) + .75); rr[-max(2, int(r0*3)):] = r0 * 1.25
                np.maximum(dm, _discs(shape, np.c_[q[0] + xx, q[1] + yy], rr), out=dm)
            a = np.maximum(a, cv2.GaussianBlur(dm.astype(np.float32) / 255, (0, 0), .6))
        a = np.clip(a, 0, 1) * op
        if tool == "scratch":
            X0, Y0, X1, Y1 = max(0, x0), max(0, y0), min(self.w, x1), min(self.h, y1)
            if X1 > X0 and Y1 > Y0: self.scr[Y0:Y1, X0:X1] = np.maximum(self.scr[Y0:Y1, X0:X1], a[Y0-y0:Y1-y0, X0-x0:X1-x0])
            return
        self._over(x0, y0, a, col)

    def tag(self, text, x, y, size, col, tool="spray", width=None, fl=(), rot=0.0, op=1.0, drip=.5, **kw):
        st, w = word(text, self.rng, **kw)
        for f in fl: st += flourish(f, w, self.rng)
        width = width or {"spray": .11, "mop": .085, "chisel": .1, "pen": .045, "scratch": .022}[tool] * size
        self.stroke(st, x, y, size, col, tool, width, op, drip, rot); return w * size

    def throwup(self, text, x, y, size, fill, line, fat=.34, lw=.05, hl=None, rot=0.0, op=1.0, drip=.4, **kw):
        """bubble letters: each letter a fat blob with its own outline."""
        rng, k = self.rng, self.k; kw.setdefault("gap", .02); cx = 0
        for ch in text:
            st, w = word(ch, rng, slant=.05, wild=.05, bounce=.05, **kw); c, s = math.cos(rot), math.sin(rot); P = []
            for q in st:
                q = (q * [1.05, 1] + [cx, 0]) * size @ np.array([[c, s], [-s, c]]) + [x, y]; P.append(np.c_[q[:, 0]*k, (self.hm - q[:, 1])*k])
            fp = fat * size * k; allp = np.vstack(P); x0, y0 = np.floor(allp.min(0) - fp - 20).astype(int); x1, y1 = np.ceil(allp.max(0) + fp + 20).astype(int)
            m = np.zeros((y1 - y0, x1 - x0), np.uint8)
            for p in P:
                q, t = _resample(p - [x0, y0], fp * .08); np.maximum(m, _discs(m.shape, q, fp * .5 * (1 + .12*np.sin(t*7 + rng.uniform(0, 6)))), out=m)
            d = cv2.distanceTransform((m > 127).astype(np.uint8), cv2.DIST_L2, 5) - cv2.distanceTransform((m <= 127).astype(np.uint8), cv2.DIST_L2, 5)
            d = cv2.GaussianBlur(d.astype(np.float32), (0, 0), fp * .07)
            nz = cv2.resize(rng.random((max(2, (y1-y0)//40), max(2, (x1-x0)//40))).astype(np.float32), (x1-x0, y1-y0), interpolation=cv2.INTER_CUBIC)
            if fill is not None: self._over(x0, y0, np.clip(d / 4 + .7, 0, 1) * np.clip(.55 + .7 * nz, 0, 1) * op, fill)
            cs, _ = cv2.findContours((d > 0).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
            sts = [np.c_[(q[:, 0, 0] + x0) / k, self.hm - (q[:, 0, 1] + y0) / k] for q in cs if len(q) > fp * .8]
            sts = [np.vstack([q, q[:max(2, len(q)//20)]]) for q in sts]
            if sts: self.stroke(sts, 0, 0, 1, line, "spray", lw * size, op, drip)
            if hl is not None and sts:
                q = sts[0]; i = np.argmin(q[:, 0] - q[:, 1]); seg = np.roll(q, -i + len(q)//24, axis=0)[:len(q)//9]
                ctr = q.mean(0); self.stroke([seg + (ctr - seg) * .14], 0, 0, 1, hl, "spray", lw * size * .5, op, 0)
            cx += w * .92
        return cx * size

    def out(self):
        return self.rgb, self.a, self.scr

if __name__ == "__main__":
    rng = np.random.default_rng(3); c = Canvas(3, 2.2, 700, rng)
    K = (.03, .03, .035)
    c.tag("KIDS", .1, 1.65, .33, K, "spray", width=.055, drip=1.2, fl=()); c.tag("RMAK", .1, 1.2, .33, K, "spray", width=.055, drip=1.5)
    c.tag("ABYSE", 1.4, 1.75, .2, K, "mop", drip=.8, fl=("under",)); c.throwup("SOFE", 1.3, 1.0, .4, None, (.75, .2, .45), fat=.36)
    c.throwup("NEK", .1, .45, .4, (.55, .58, .6), K, fat=.4, hl=(.9, .9, .9)); c.tag("KOZ ONE", 1.4, .55, .16, (.02, .3, .27), "mop", drip=2, fl=("arrow",))
    c.tag("CENTER...", 1.3, .2, .2, K, "chisel", fl=("under",)); c.tag("no paper since 2019", .1, .2, .05, (.1, .1, .3), "pen", lower=True)
    c.tag("VALTA Loves you!", .1, .05, .1, K, "mop", lower=True); 
    for i, n in enumerate(DOODLES): st, _ = doodle(n, rng); c.stroke(st, 2.1 + (i % 5) * .18, .9 - (i//5) * .2, .14, K, "mop", .008)
    rgb, a, s = c.out(); bg = np.full_like(rgb, .8); im = bg * (1 - a[..., None]) + rgb * a[..., None]
    n = rng.random(a.shape); th = (a > n * .9 + .05)[..., None]; im2 = bg * (1 - th) + rgb * th
    cv2.imwrite("/tmp/claude-0/s/034243557485/scratchpad/g.png", (np.clip(np.hstack([im]), 0, 1)[..., ::-1] ** (1/2.2) * 255).astype(np.uint8))
