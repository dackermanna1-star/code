"""Paint + grime layers for every wall panel, composed after the reference photos.
usage: walls.py SRC_DIR OUT_DIR [panel ...]   (4 workers)"""
import sys, os, numpy as np, cv2, zlib, math
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(__file__))
import layout as L
from graffiti import Canvas, word, doodle, smooth, DOODLES
from signature import draw as sig
SRC, OUT = sys.argv[1], sys.argv[2]
K = L.DENS
C = dict(black=(.012,.012,.014), ink=(.02,.018,.03), blue=(.018,.09,.40), sky=(.06,.25,.62), teal=(.008,.20,.17), green=(.015,.18,.06), pink=(.58,.07,.27), red=(.42,.025,.018),
         white=(.74,.73,.69), orange=(.72,.15,.02), yellow=(.62,.50,.035), purple=(.15,.025,.20), silver=(.36,.37,.38), brown=(.12,.05,.02), navy=(.012,.02,.12), cyan=(.02,.38,.42), cream=(.62,.56,.42))
NAMES = "KOZ NEK ABYSE KURE SPIK RMAK TOAC ZINK DIRE LENK OZE MIRO SEMOS VOLT HAZE KREM JUNO FEBS GRIM SOAP BLEK TIKS ROACH NOVA ECHO DUST PWK ILK WERZ OTTO SNAX MOTH FUZZ YETI BORK KLAP EDGE RUST NAILS 3AM GUTS VEX LATE SKUM OHNO ZEKE FAME LOST SICK MOPE RATS DOZE KIDS WAX TRIP".split()
LINES = ["no paper since 2019", "wash ur hands", "help i dropped my phone", "you are here", "Stop the noise", "it smells like regret", "was here '09", "read this = already late", "dirty sofi", "love is a leaky tap", "who took the seat?", "call mum", "the end is flushed", "TEAM NO SLEEP", "BLOOD RED VIOLENCE!", "don't look up", "look left", "look right", "why r u reading this", "same time next week?", "M + J 4ever", "smile ur on toilet", "bring your own soap", "i miss 1998", "nothing lasts", "ask for Dave", "this wall is art", "PLEASE FIX DOOR", "free wifi (no)", "sorry mum", "rent is too high"]

def load(p, g=True):
    im = cv2.imread(os.path.join(SRC, p), cv2.IMREAD_UNCHANGED)
    if im.dtype == np.uint16: im = (im >> 8).astype(np.uint8)
    if im.ndim == 3 and g: im = im[..., :3].mean(-1)
    return im.astype(np.float32) / 255
_c = {}
def tex(p):
    if p not in _c: _c[p] = load(p)
    return _c[p]

def tiled(p, w, h, metres, k, rng, flip=True):
    """sample a tileable map over w x h px at k px/m, map covers `metres`."""
    t = tex(p); s = max(8, int(metres * k)); t = cv2.resize(t, (s, s), interpolation=cv2.INTER_AREA if s < t.shape[0] else cv2.INTER_CUBIC)
    if flip and rng.random() < .5: t = t[:, ::-1]
    ox, oy = rng.integers(s, size=2)
    return t[(np.arange(h)[:, None] + oy) % s, (np.arange(w)[None] + ox) % s]

def noise(w, h, cell, rng, oct=4):
    o = np.zeros((h, w), np.float32); a = 1; t = 0
    for _ in range(oct):
        g = rng.random((max(2, int(h / cell) + 2), max(2, int(w / cell) + 2))).astype(np.float32)
        o += a * cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC); t += a; a *= .5; cell = max(2, cell / 2)
    return np.clip(o / t, 0, 1)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ---- composition helpers ---------------------------------------------------
def scribble(rng, n=7):
    """an illegible signature: loops drifting to the right"""
    x = 0; p = []
    for i in range(n * 3): x += rng.uniform(.02, .16); p.append((x + rng.normal(0, .09), .5 + (.5 if i % 2 else -.5) * rng.uniform(.4, 1.1)))
    return [smooth(p)], x

CUT = os.environ.get("CUTOUTS", os.path.join(SRC, "..", "graf", "cut.pkl")); _q = {}
def cutset():
    if "R" not in _q:
        import pickle
        R = pickle.load(open(CUT, "rb")); _q["R"] = R; _q["n"] = np.zeros(len(R)); _q["cls"] = np.array([r["cls"] for r in R]); _q["ru"] = np.array([r["name"].startswith("ru") for r in R])
    return _q
GAIN = dict(pasig=.9, pink=1.1)
def real(c, x, y, s, which=None, col=None, rot=0., op=1., drip=0., cls=None, dark=None, stretch=1., scratch=False):
    """paste one real tag, lifted off a photograph. s = height in metres (width-limited), (x, y) = lower left"""
    q = cutset(); rng = c.rng
    if which is None:
        w = np.exp(-1.6 * q["n"]) * np.where(q["ru"], .35, 1.) * (q["cls"] == cls if cls else 1.); i = rng.choice(len(w), p=w / w.sum())
    else: i = next(k for k, r in enumerate(q["R"]) if r["name"] == which)
    r = q["R"][i]; q["n"][i] += 1; a = r["a"]; h0, w0 = a.shape; asp = w0 / h0; H = s * (1 if asp < 1.8 else 1.8 / asp); k = H * c.k / h0; W1, H1 = max(6, int(w0 * k * stretch)), max(6, int(h0 * k))
    A = cv2.resize(a, (W1, H1), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; rgb = None
    if col is None: rgb = (cv2.resize(r["rgb"], (W1, H1), interpolation=cv2.INTER_AREA).astype(np.float32) / 255) ** 2.2; rgb = rgb * (.55 if r["kind"] == "k" else 1.)
    A = np.clip(A * rng.uniform(1., 1.22) - rng.uniform(0, .06), 0, 1); d = int(.42 * c.k) if drip else 0
    # rotate + a little shear and keystone so repeats never line up
    co, si = math.cos(rot), math.sin(rot); sh = rng.uniform(-.16, .16); X = np.array([[0, 0], [W1, 0], [W1, H1], [0, H1]], np.float32) - [W1/2, H1/2]; X[:, 0] += sh * -X[:, 1]; X[:, 1] *= 1 + rng.uniform(-.1, .1) * X[:, 0] / W1; X = (X @ np.array([[co, -si], [si, co]])).astype(np.float32); lo = X.min(0) - 2; hi = X.max(0) + 2; sz = (int(hi[0]-lo[0]), int(hi[1]-lo[1]) + d)
    M = cv2.getPerspectiveTransform(np.array([[0, 0], [W1, 0], [W1, H1], [0, H1]], np.float32), (X - lo).astype(np.float32)); A = cv2.warpPerspective(A, M, sz, flags=cv2.INTER_LINEAR)
    if rgb is not None: rgb = cv2.warpPerspective(rgb, M, sz, borderMode=cv2.BORDER_REPLICATE)
    if drip:   # runs start where the wet paint has a lower edge
        E = (A[:-3] > .8) & (A[3:] < .3); ys, xs = np.where(E); n = min(rng.poisson(drip * 5), len(ys)); dm = np.zeros(A.shape, np.uint8)
        for j in (rng.choice(len(ys), n, replace=False) if n else []):
            Lh = min(rng.exponential(.085) + .015, .4) * c.k; r0 = rng.uniform(.0009, .0019) * c.k; m = max(4, int(Lh)); yy = np.linspace(-2, Lh, m); xx = np.cumsum(rng.normal(0, .035, m)); rr = r0 * (1.4 * np.exp(-np.maximum(yy, 0) / (6 * r0 + 1)) + .75); rr[-max(2, int(r0*3)):] = r0 * 1.25
            for u_, v_, r_ in zip(xs[j] + xx, ys[j] + yy, rr): cv2.circle(dm, (int(u_*16), int(v_*16)), max(4, int(r_*16)), 255, -1, cv2.LINE_AA, 4)
        A = np.maximum(A, cv2.GaussianBlur(dm.astype(np.float32) / 255, (0, 0), .6))
        if rgb is not None: med = np.median(rgb[A > .6], 0) if (A > .6).any() else 0; f = np.clip(dm / 255., 0, 1)[..., None]; rgb = rgb * (1 - f) + med * f
    if scratch: A = np.clip(cv2.erode(A, np.ones((3, 3), np.uint8)) * 1.5, 0, 1) * np.clip(cv2.resize(rng.random((A.shape[0]//4 + 2, A.shape[1]//4 + 2)).astype(np.float32), A.shape[::-1]) * 1.9, .2, 1)
    X0, Y0 = int(x * c.k), int((c.hm - y) * c.k) - (A.shape[0] - d); a_ = A * op; h, w = a_.shape
    x0, y0, x1, y1 = max(0, X0), max(0, Y0), min(c.w, X0 + w), min(c.h, Y0 + h)
    if x1 <= x0 or y1 <= y0: return
    if scratch: c.scr[y0:y1, x0:x1] = np.maximum(c.scr[y0:y1, x0:x1], a_[y0-Y0:y1-Y0, x0-X0:x1-X0]); return
    if rgb is None: c._over(X0, Y0, a_, col)
    else: c._over(x0, y0, a_[y0-Y0:y1-Y0, x0-X0:x1-X0], rgb[y0-Y0:y1-Y0, x0-X0:x1-X0])

def scatter(c, r, n, pal, size=(.05, .16), tools=("mop", "chisel", "pen", "spray"), pt=None, drip=.8, op=(.75, 1), rots=.12, small=0.0):
    """n real tags inside rect r=(u0,v0,u1,v1); `tools` only steers scale and wetness now"""
    rng = c.rng; W = r[2] - r[0]; hm = r[3] - r[1]
    for _ in range(n):
        t = rng.choice(tools, p=pt); o = rng.uniform(*op); s = rng.uniform(*size)
        if t == "scratch":   # keyed scratches stay hand drawn: thin gouges, not paint
            x, y = rng.uniform(r[0], max(r[0], r[2] - s)), rng.uniform(r[1], max(r[1], r[3] - s)); real(c, x, y, s * 1.6, rng.choice(["chez", "futa", "titaf", "kremz", "ale", "ru24", "cts", "veni", "stick", "sig3"]), C["white"], rng.normal(0, .25), o, 0, scratch=True); continue
        cls, k = {"spray": ("big" if rng.random() < .6 else "mid", 2.0), "mop": ("mid" if rng.random() < .7 else "big", 1.7), "chisel": ("small" if rng.random() < .6 else "mid", 1.5), "pen": ("small", 1.15)}[t]
        s *= k * (rng.uniform(.4, .65) if rng.random() < small else 1); x = rng.uniform(r[0] - .04, max(r[0], r[2] - s * 1.0)); y = rng.uniform(r[1], max(r[1], r[3] - s * .8)); rot = rng.normal(0, rots) + (rng.choice([-1.45, 1.5]) if rng.random() < .07 else 0)
        nm = rng.choice(pal); col = None if (nm in ("black", "ink") and rng.random() < .55) or rng.random() < .12 else C[nm]
        if nm in ("white", "cream", "silver"): col = C[nm]
        real(c, x, y, s, None, col, rot, o, drip * .35 if t in ("spray", "mop") and rng.random() < .5 else 0, cls, stretch=rng.uniform(.82, 1.2))

def notes(c, r, n, pal=("ink", "black", "navy", "red"), size=(.014, .03)):
    rng = c.rng
    for _ in range(int(n * .25 + .5)):
        s = rng.uniform(*size); t = rng.choice(LINES); x = rng.uniform(r[0], max(r[0] + .01, r[2] - len(t) * s * .5)); y = rng.uniform(r[1], r[3]); ws = t.split(); lines = [t] if len(ws) < 4 or rng.random() < .4 else [" ".join(ws[:len(ws)//2]), " ".join(ws[len(ws)//2:])]
        rot = rng.normal(0, .06); col = C[rng.choice(pal)]
        for i, l in enumerate(lines): c.tag(l, x, y - i * s * 1.6, s, col, "pen", max(.0011, s * .07), rot=rot, op=rng.uniform(.6, .95), lower=True, wild=.05, slant=rng.uniform(0, .25), gap=.12)

def scans(c, r, n, pal, size=(.25, .5), op=(.7, 1)):
    """photo-scanned marker tags (ambientCG GraffitiSet001, CC0)"""
    A = tex("acg/GraffitiSet001/Opacity.png"); H, W = A.shape; rng = c.rng
    for _ in range(n):
        i, j = rng.integers(4, size=2); t = A[j*H//4:(j+1)*H//4, i*W//4:(i+1)*W//4]; s = int(rng.uniform(*size) * c.k)
        t = cv2.resize(t, (s, s), interpolation=cv2.INTER_AREA); x = int(rng.uniform(r[0], max(r[0]+.01, r[2] - s / c.k)) * c.k); y = int((c.hm - rng.uniform(r[1] + s / c.k * .7, r[3])) * c.k)
        M = cv2.getRotationMatrix2D((s/2, s/2), rng.normal(0, 7), 1); c._over(x, y, np.clip(cv2.warpAffine(t, M, (s, s)) * 1.15, 0, 1) * rng.uniform(*op), C[rng.choice(pal)])

def buff(c, x, y, w, h, col, op=.93):
    """a council repaint patch rolled over older graffiti"""
    k = c.k; W, H = int(w * k), int(h * k); rng = c.rng; n = noise(W, H, .05 * k, rng, 3); e = np.minimum.outer(np.minimum(np.arange(H), np.arange(H)[::-1]), np.full(W, 1e9)); e = np.minimum(e, np.minimum(np.arange(W), np.arange(W)[::-1])[None]) / (.03 * k)
    st = cv2.resize(rng.random((1, max(2, int(w / .012)))).astype(np.float32), (W, H)); a = ss(.15, .75, e + n * .9 - .45) * (.86 + .14 * st) * op; c._over(int(x * k), int((c.hm - y - h) * k), a, np.array(col))

def fade(c, amount=.5, cell=.35, streak=True):
    """caretaker scrubbing + wear: some areas ghost out"""
    k = c.k; n = noise(c.w, c.h, cell * k, c.rng, 4); w = 1 - amount * ss(.52, .68, n)
    if streak: w *= 1 - .55 * amount * ss(.45, .9, tiled("acg/Smear002/Roughness.jpg", c.w, c.h, .9, k, c.rng))
    w *= 1 - .9 * ss(.30, .62, tiled("acg/Scratches002/Opacity.jpg", c.w, c.h, .8, k, c.rng)); c.a *= w

# ---- grime -----------------------------------------------------------------
def grime(name, w_m, h_m, rng, wet=.0, base=.25, low=.7, top=.25, damp=0, corner=.5, stain=.2):
    """channels: R dark dirt, G yellow/brown staining, B gloss (0 dull .5 neutral 1 wet), A glaze damage"""
    k = K * .5 * L.BY[name]["d"]; w, h = int(w_m * k), int(h_m * k)
    v = (np.linspace(h_m, 0, h)[:, None]); u = np.linspace(0, w_m, w)[None]
    n1 = noise(w, h, .5 * k, rng, 5); n2 = noise(w, h, .12 * k, rng, 4); g8 = tiled("acg/SurfaceImperfections008/Opacity.jpg", w, h, 1.3, k, rng); g1 = tiled("acg/SurfaceImperfections001/Opacity.jpg", w, h, .9, k, rng)
    R = base * (.35 + 1.1 * ss(.35, .75, n1)) * (.35 + .9 * g8)
    foot = np.exp(-v / .10) * .85 + np.exp(-v / .42) * .42; R = R + low * foot * (.35 + .95 * n2 + .3 * g1)
    cor = np.exp(-u / .06) + np.exp(-(w_m - u) / .06); R = R + corner * cor * (.25 + .75 * n2) * (.5 + .7 * np.exp(-v / .9))
    G = stain * ss(.45, .8, noise(w, h, .35 * k, rng, 4)) * (.4 + .8 * g1) + low * .35 * np.exp(-v / .3) * n1
    # runs: photo-scanned leak streaks from the ceiling line and from random ledges
    def run(tx, x0, top_v, wid, hei, s, ch):
        t = tex(tx); W, H = max(4, int(wid * k)), max(4, int(hei * k)); t = cv2.resize(t, (W, H), interpolation=cv2.INTER_AREA)
        if rng.random() < .5: t = t[:, ::-1]
        ex = np.minimum(np.arange(W), np.arange(W)[::-1]) / (.12 * W); t = t * np.clip(ex, 0, 1)[None]
        X, Y = int(x0 * k), int((h_m - top_v) * k); X0, Y0, X1, Y1 = max(0, X), max(0, Y), min(w, X + W), min(h, Y + H)
        if X1 > X0 and Y1 > Y0: ch[Y0:Y1, X0:X1] = np.maximum(ch[Y0:Y1, X0:X1], t[Y0-Y:Y1-Y, X0-X:X1-X] * s)
    for _ in range(int(w_m * 3.2 * (top + .3) * 2)):
        t = f"acg/Leaking00{rng.choice([1,3,4,5])}/Opacity.png"; run(t, rng.uniform(-.2, w_m), h_m + rng.uniform(-.02, .02) if rng.random() < .6 else rng.uniform(.6, h_m), rng.uniform(.25, .9), rng.uniform(.4, 1.7), rng.uniform(.25, .95) * top * 1.6, R if rng.random() < .72 else G)
    for _ in range(int(w_m * 1.6)): run(rng.choice(["acg/Leaking010C/Opacity.png", "acg/Leaking011C/Opacity.png", "acg/Leaking006/Opacity.png"]), rng.uniform(-.05, w_m), rng.uniform(.4, h_m * .95), rng.uniform(.06, .22), rng.uniform(.12, .5), rng.uniform(.35, .9), G)
    for x0 in np.arange(-.2, w_m, .55): run(f"acg/Leaking00{rng.choice([7,8,9])}/Opacity.png", x0, rng.uniform(.18, .5), .8, rng.uniform(.18, .5), rng.uniform(.4, .9) * low, R)
    # handled band: greasy finger marks 0.8 - 1.6 m
    band = np.exp(-((v - 1.2) / .38) ** 2); fp = tiled("acg/Fingerprints002/Opacity.jpg", w, h, .55, k, rng); R = R + .22 * band * ss(.35, .8, n1) * fp
    B = .5 - .28 * ss(.45, .8, n1) * g8 - .25 * foot * n2 + wet * ss(.55, .75, noise(w, h, .3 * k, rng, 3)) * .5 + .10 * band * fp
    for (du, dv, r, s) in ([] if not damp else [(rng.uniform(0, w_m), rng.uniform(0, 1.2), rng.uniform(.2, .6), rng.uniform(.4, .9)) for _ in range(damp)]):
        d = np.hypot(u - du, (v - dv) * .8) / r + (n2 - .5) * .9; m = ss(1.05, .55, d); R += .3 * s * m * n2; G += .45 * s * np.exp(-((d - .95) / .07) ** 2) * .8 + .12 * m * s; B += .25 * m * s
    # mould freckles in the damp corners
    sp = rng.random((h, w)).astype(np.float32); sp = cv2.GaussianBlur(sp, (0, 0), 1.1); sp = (sp - .5) / sp.std() * .16 + .5; mm = np.clip(cor * .7 + np.exp(-v / .35) * .6 + np.exp(-(h_m - v) / .2) * .5, 0, 1) * ss(.45, .7, n1); R = np.maximum(R, ss(.72, .82, sp + mm * .22) * mm)
    A = ss(.62, .72, noise(w, h, .035 * k, rng, 3)) * ss(.50, .72, noise(w, h, .4 * k, rng, 3)) * (.35 + .65 * np.exp(-v / .8))
    return np.stack([R, G, B, A], -1).clip(0, 1)

# ---- panels ----------------------------------------------------------------
def make(name):
    cutset()["n"][:] = 0; p = L.BY[name]; rng = np.random.default_rng(zlib.crc32(name.encode()) + 11); c = Canvas(p["w"], p["h"], K * p["d"], rng); w, h = p["w"], p["h"]
    BK = ["black"] * 6 + ["ink", "navy"]; MIX = ["black"] * 8 + ["blue", "blue", "red", "teal", "purple", "silver", "green"]; T1 = [.42, .24, .20, .14]; gk = dict(); post = None
    if name == "L":      # above basins: black/blue scrawl on the upper wall, markers between mirrors
        scatter(c, (0, .9, w, 2.65), 34, MIX, (.05, .13), pt=T1, op=(.12, .38), drip=.3); fade(c, .6)
        buff(c, 1.55, 2.12, .9, .42, (.52, .52, .47)); buff(c, 3.7, 2.1, .7, .5, (.56, .55, .5))
        scatter(c, (0, 2.08, w, 2.68), 30, ["black", "black", "blue", "navy", "silver"], (.12, .26), ("spray", "mop"), drip=.9)
        real(c, .45, 2.16, .36, "ego", C["blue"], .03, 1, .8); real(c, 2.5, 2.12, .42, "tusk", C["black"], -.02, 1, .6)
        scatter(c, (0, 1.0, w, 1.98), 46, MIX, (.05, .14), pt=T1, small=.3); scans(c, (0, 1.2, w, 1.95), 7, ["black", "blue", "purple"], (.2, .34)); notes(c, (0, 1.0, w, 1.8), 16); gk = dict(top=.35, stain=.3, wet=.2, damp=5)
    elif name == "B":    # photo 2 back wall
        m = 3.1; scatter(c, (0, .7, m, 2.6), 26, MIX, (.05, .15), pt=T1, op=(.12, .35), drip=.2); fade(c, .6)
        buff(c, .2, 2.1, .8, .45, (.55, .54, .49)); buff(c, 2.0, 2.12, 1.0, .5, (.5, .5, .46))
        real(c, .0, 2.16, .62, "subma", C["blue"], .0, 1, .4); real(c, .7, 2.1, .36, "ego", (.02, .06, .22), .0, 1, .4); real(c, .05, 2.42, .24, "saz", C["teal"], 1.45, 1, 0); real(c, .10, 2.09, .20, "once", C["blue"], .02, 1, .3); sig(c, "itrr", (1.28, 2.27), (95, 88), .0225, C["blue"], .040, drip=.6)
        real(c, 2.15, 2.24, .34, "koser", C["blue"], .0, 1, .5); real(c, 2.72, 2.24, .28, "raver", C["black"], .0, 1, .3)
        sig(c, "exo", (.92, 1.24), (81, 132), .0205, C["black"], .036, drip=1.2); sig(c, "bubble", (1.98, .66), (127, 160), .0195, C["pink"], .021, drip=.8)
        scatter(c, (0, .75, m, 1.9), 26, MIX, (.04, .12), pt=T1, small=.35); scatter(c, (0, 1.76, m, 1.97), 12, BK, (.07, .1), ("pen", "mop"), pt=[.5, .5]); scans(c, (0, 1.0, m, 1.9), 3, ["black", "green"], (.2, .3)); notes(c, (0, 1.0, m, 1.8), 12)
        scatter(c, (3.2, .55, w, 2.12), 42, BK + ["red", "blue", "white"], (.06, .22), pt=T1, drip=1.2); real(c, 3.24, 1.08, .62, "arrow", None, .0, 1, .8); scatter(c, (3.2, 2.1, w, 2.68), 9, ["black", "blue", "orange"], (.16, .3), ("spray",)); notes(c, (3.2, .8, w, 1.7), 9)
        gk = dict(top=.35, base=.24, stain=.25, damp=4)
    elif name == "F":
        scatter(c, (0, .5, w, 2.65), 34, MIX, (.06, .2), pt=T1, op=(.12, .4), drip=.3); fade(c, .6); buff(c, .3, .9, .95, .8, (.5, .5, .45)); buff(c, 1.7, 2.08, .9, .5, (.55, .54, .5))
        real(c, .2, .98, .72, "hobo", None, .02, 1, 1.); real(c, 1.15, 1.3, .55, "kaos", C["black"], .05, 1, .8); real(c, 1.85, 2.1, .5, "raver", C["black"], .0, 1, .5); real(c, .1, 2.12, .46, "heart", C["red"], .0, 1, 1.4)
        real(c, 4.0, 1.15, .5, "skull", None, .08, 1, .8); real(c, 4.05, 2.12, .4, "bsy", C["blue"], .0, 1, .7)
        scatter(c, (0, .5, w, 2.0), 62, MIX, (.05, .2), pt=T1, small=.25); scans(c, (0, .8, w, 1.95), 7, ["black", "red", "blue"], (.25, .45)); notes(c, (0, .9, w, 1.75), 26); gk = dict(top=.3, base=.3, low=.85, stain=.3, damp=5)
    elif name == "R":    # u = 5.6 - y : S3 back 0-1.1, S2 back 1.2-2.3 (photo 3), S1 back 2.4-3.5 (photo 1), urinals 3.6-5.6
        scatter(c, (0, .5, 1.1, 2.65), 36, BK + ["red", "blue", "orange", "white"], (.07, .22), pt=T1, drip=1.6); notes(c, (0, .7, 1.1, 1.7), 9); real(c, .1, 2.12, .44, "pasig", C["red"], .0, 1, 1.4)
        u = 1.2; k = C["black"]   # photo 3
        f = lambda n, x, y, col, w, tool="mop", dr=.5: sig(c, n, (u + (x - 205) * .0036, .70 + (570 - y) * .0036), (x, y), .0036, col, w, tool, 1, dr)
        f("leold", 249, 292, (.02, .015, .05), .019); real(c, u + .30, 1.70, .20, "guak", C["purple"], .05, .95, .2); real(c, u + .34, 1.62, .16, "beware", C["pink"], .0, 1, .2)
        real(c, u + .19, .84, .17, "cts", C["yellow"], 1.45, .9, 0); real(c, u + .17, .80, .13, "shc", C["yellow"], .0, .8, .2); real(c, u + .19, 1.38, .2, "regn", C["yellow"], 1.2, .9, 0); real(c, u + .20, 1.03, .13, "regn", C["yellow"], 0, .95, .3)
        f("kure", 203, 266, k, .0125); f("smicked", 285, 460, k, .0175, "spray", .6); f("center", 259, 579, k, .0245, "spray", 2.2); f("valeda", 280, 626, k, .0062, "mop", .2); f("loves", 279, 671, k, .0245, "spray", 2.4)
        real(c, u + .04, .46, .30, "lunats", C["white"], .3, .95, 0); real(c, u + .84, .36, .1, "chez", C["white"], .1, 1, 0); real(c, u + .72, 1.12, .32, "kremz", k, -.2, 1, .2); real(c, u + .93, .62, .42, "futa", k, -.9, 1, .2); c.tag("VAIDA", u + .16, 1.52, .06, k, "mop", .008, rot=-1.5)
        c.tag("BLOOD", u + .72, 1.52, .035, C["brown"], "pen", .004); c.tag("RED", u + .76, 1.48, .035, C["brown"], "pen", .004); c.tag("VIOLENCE!", u + .70, 1.44, .032, C["brown"], "pen", .004); c.tag("Stop the noise", u + .22, 1.25, .036, k, "pen", .0035, lower=True); c.tag("LENKS", u + .30, 1.57, .035, k, "pen", .005); c.tag("TOACH", u + .5, .955, .045, k, "mop", .006, gap=.2); c.tag("NOVA", u + .90, 1.66, .035, k, "pen", .004); real(c, u + .16, 2.42, .1, "titaf", k, .0, 1, .4); real(c, u + .62, 2.43, .1, "chez", k, .0, 1, .2)
        scatter(c, (u, .35, u + 1.1, 2.5), 26, ["black"] * 4 + ["pink", "white", "red", "yellow", "purple"], (.03, .09), ("pen", "mop", "chisel"), pt=[.55, .25, .2], drip=.3); notes(c, (u + .02, .5, u + 1.08, 2.0), 22, ("black", "ink", "brown", "white"), (.010, .022))
        u = 2.4   # photo 1 back wall
        scatter(c, (u, 1.0, u + 1.1, 2.65), 20, BK + ["teal", "red"], (.05, .13), pt=T1, op=(.15, .45)); fade(c, .25)
        q = lambda x, y: (u + .03 + (x - 184) * .00227, 1.01 + (128 - y) * .00227)
        sig(c, "kids", q(184, 128), (184, 128), .00227, k, .033, "spray", 1, 1.6); sig(c, "kros", q(184, 128), (184, 128), .00227, C["white"], .0030, "mop", .9, 0)
        real(c, u + .06, .60, .19, "skull", C["teal"], -.1, 1, .8); real(c, u + .10, .47, .15, "guak", C["teal"], .1, 1, 1.); real(c, u + .24, .66, .17, "kremz", k, -.3, 1, .2); real(c, u + .23, .40, .13, "chez", k, .1, 1, .2)
        real(c, u + .75, .50, .24, "ale", C["green"], .1, 1, 2.2); real(c, u + .84, .42, .18, "oyc", C["teal"], .2, 1, 1.6); real(c, u + .94, .36, .09, "cts", k, .1, 1, 0); real(c, u + 1.0, .74, .1, "wscrib", C["black"], .0, .9, 0)
        real(c, u + .66, 1.02, .16, "reik", k, .02, 1, .2); real(c, u + .40, 1.18, .2, "heart", C["orange"], .1, 1, .4); real(c, u + .70, 1.2, .15, "beware", C["red"], .0, 1, .2); real(c, u + .08, 1.20, .15, "ale", C["black"], -.05, 1, .2)
        real(c, u + .05, 1.55, .42, "askew", None, .0, 1, .6); real(c, u + .5, 1.55, .38, "guak", None, .0, 1, .2); real(c, u + .25, 1.98, .42, "ego", C["blue"], .0, 1, .9)
        scatter(c, (u, 1.05, u + 1.1, 2.68), 34, BK + ["red", "teal"], (.03, .11), ("pen", "chisel", "mop"), pt=[.45, .3, .25]); notes(c, (u, 1.0, u + 1.08, 2.0), 12)
        u = 3.6; scatter(c, (u, 1.1, w, 2.65), 30, MIX, (.07, .2), pt=T1, op=(.15, .5)); fade(c, .3); real(c, u + .3, 1.36, .62, "arrow", None, .0, 1, .9); real(c, u + .1, 2.12, .46, "koser", C["black"], .0, 1, .6); real(c, u + 1.1, 2.1, .5, "kaos", C["silver"], .04, 1, .4)
        scatter(c, (u, .85, w, 2.0), 40, MIX, (.05, .16), pt=T1, small=.3); notes(c, (u, 1.1, w, 1.8), 14); gk = dict(top=.35, base=.28, low=.9, stain=.35, damp=6)
    elif name in ("S1L", "S1R"):  # photo 1: packed with dripping black marker, darker towards the top
        rng2 = c.rng; scatter(c, (0, .7, w, h), 26, BK + ["teal"], (.05, .14), pt=T1, op=(.2, .5)); fade(c, .4)
        for _ in range(22):
            s = rng2.uniform(.12, .28); real(c, rng2.uniform(-.05, w - s * 1.6), rng2.uniform(.55, 1.9), s * 1.35, None, C["black"], rng2.normal(0, .12), 1, 2.2, rng2.choice(["big", "mid"]), stretch=rng2.uniform(.7, 1.05))
        scatter(c, (0, .7, w, h), 64, BK + ["black"] * 6 + ["red", "orange", "blue"], (.05, .15), pt=[.5, .25, .17, .08], drip=2.2); scatter(c, (0, .35, w, 1.1), 20, BK + ["red", "purple"], (.05, .12), pt=T1, drip=1); notes(c, (0, .7, w, 1.7), 18)
        if name == "S1R": real(c, .08, 1.68, .32, "heart", C["red"], .1, 1, 1.4); real(c, .55, 1.62, .4, "shc", C["orange"], .0, 1, .5)
        gk = dict(top=.4, base=.35, low=.8, stain=.55, damp=3)
    elif name in ("S2L", "S2R"):   # photo 3: star tile, white/teal scrawl left, almost clean right
        lft = name == "S2L"; n = 1 if lft else .45
        if lft:
            for nm, x, y, z, ro in (("sig1", .0, 1.55, .5, .2), ("lunats", .32, 1.6, .46, 0), ("pasig", .7, 1.55, .5, .1), ("sig2", .9, 1.2, .4, -.3), ("skull", .02, 1.15, .4, .1)): real(c, x, y, z, nm, C["white"], ro, .95, .5)
            real(c, .42, 1.38, .46, "skull", C["cyan"], .0, 1, 3.5); real(c, .5, 1.0, .42, "lunats", C["cyan"], .0, 1, 2.5); real(c, 1.02, .95, .16, "chez", C["pink"], .1, 1, 0)
            real(c, .08, .85, .36, "shenz", (.05, .04, .04), .3, 1, 0)
        scatter(c, (0, .9, w, h), int(26 * n), ["black", "ink", "white", "cyan", "pink", "silver"], (.05, .16), ("pen", "mop", "chisel"), pt=[.5, .3, .2], drip=1.2, op=(.5, 1)); scatter(c, (0, .15, w, .85), int(18 * n), ["white", "silver", "silver"], (.06, .16), ("scratch", "pen"), pt=[.7, .3]); notes(c, (0, .95, w, 1.7), int(9 * n)); gk = dict(top=.25, base=.28, low=.7, stain=.3)
    elif name == "S3L":
        scatter(c, (0, .5, w, h), 60, BK + ["red", "blue", "white", "orange"], (.06, .24), pt=T1, drip=1.6); real(c, .08, 1.0, .6, "cepi", C["orange"], .0, 1, .8); notes(c, (0, .7, w, 1.7), 12); gk = dict(top=.6, base=.5, low=1, stain=.6, damp=5)
    elif name == "PF":
        scatter(c, (0, .5, w, h), 60, MIX, (.04, .15), pt=[.38, .3, .2, .12], op=(.15, .45)); fade(c, .4); scatter(c, (0, .8, w, h), 74, BK + BK + ["blue", "red"], (.04, .14), pt=[.38, .3, .22, .1], small=.3, drip=1); notes(c, (0, .8, w, 1.8), 26); gk = dict(top=.3, base=.26, low=.85)
    elif name == "PE":
        scatter(c, (0, .6, w, 2.05), 18, MIX, (.06, .16), pt=T1, op=(.15, .4)); fade(c, .4); real(c, .15, 1.0, .62, "pink", C["blue"], .0, 1, .8); real(c, .75, 1.35, .34, "bsy", None, .05, 1, .3); scatter(c, (0, .7, w, 2.05), 24, MIX, (.05, .15), pt=T1, small=.3); scans(c, (0, .9, w, 2.0), 2, ["black"], (.3, .42)); notes(c, (0, .9, w, 1.8), 9); gk = dict(top=.25, base=.24, low=.9)
    elif name == "PI": scatter(c, (0, .5, w, h), 50, BK + ["blue", "red"], (.06, .16), pt=T1, drip=1.4); gk = dict(top=.3, base=.35)
    elif name == "ED":
        scatter(c, (0, .3, w, h), 40, ["black", "white", "silver", "blue", "red"], (.07, .22), pt=[.35, .2, .1, .35], drip=1.4); real(c, .1, 1.3, .5, "kaos", None, .0, 1, 1.); scatter(c, (0, .5, w, 1.8), 14, ["white"], (.05, .12), ("scratch",)); gk = dict(top=.3, base=.35, low=.9)
    elif name == "D2I":  # red door, photo 3
        real(c, -.02, 1.3, .5, "sig1", C["white"], .5, .95, 0); real(c, .15, 1.45, .42, "lunats", C["white"], .4, .95, .2); real(c, .02, 1.05, .3, "ale", C["white"], .3, .8, 0)
        real(c, .26, 1.28, .34, "funky", None, -.1, .95, 0); real(c, .30, 1.60, .2, "guak", C["ink"], .1, .9, 0); sig(c, "iam", (.04, .76), (566, 547), .0021, C["black"], .017, "mop", 1, .4, sx=2.1); sig(c, "scab", (.40, .56), (650, 622), .0024, C["orange"], .0125, "mop", 1, .4, sx=1.9); real(c, .24, .86, .34, "tusk", C["ink"], -1.45, .95, 0); real(c, .12, .45, .12, "ale", C["cream"], .0, .8, 0)
        scatter(c, (0, .3, w, h), 26, ["black", "ink", "white", "cream"], (.04, .12), ("pen", "scratch", "mop"), pt=[.5, .3, .2], drip=.2, op=(.4, 1)); notes(c, (0, .6, w, 1.6), 12, ("ink", "black", "white")); gk = dict(top=.15, base=.25, low=.7, stain=.1)
    else:  # brown doors
        scatter(c, (0, .15, w, h), 40, ["cream", "white", "black", "black", "silver"], (.06, .2), ("pen", "mop", "scratch", "spray"), pt=[.35, .25, .25, .15], op=(.3, .7), drip=.6); fade(c, .5); scatter(c, (0, .2, w, h), 46, ["cream", "white", "black", "black", "black", "blue"], (.05, .2), ("pen", "mop", "scratch", "spray"), pt=[.3, .3, .2, .2], drip=1.4); notes(c, (0, .6, w, 1.6), 10, ("white", "black", "cream")); gk = dict(top=.3, base=.4, low=1, stain=.35)
    fade(c, .28, .5); rgb, a, scr = c.out()
    # spread colour under transparent texels so filtering never pulls in black
    m = (a > .02).astype(np.float32); acc = rgb * m[..., None]; wt = m.copy()
    for s in (2, 6, 20): b = cv2.GaussianBlur(acc, (0, 0), s); q = cv2.GaussianBlur(wt, (0, 0), s); f = (wt < .5) & (q > 1e-4); acc[f] = b[f] / q[f][:, None]; wt[f] = 1
    g = grime(name, w, h, np.random.default_rng(zlib.crc32(name.encode())), **gk); sc = cv2.resize(scr, (g.shape[1], g.shape[0]), interpolation=cv2.INTER_AREA); g[..., 3] = np.maximum(g[..., 3], 0)
    # scratches lighten: painted in as pale paint
    acc = acc * (1 - scr[..., None]) + np.array([.55, .52, .46]) * scr[..., None]; a = np.maximum(a, scr * .8)
    srgb = np.where(acc <= .0031308, acc * 12.92, 1.055 * np.power(np.maximum(acc, 1e-6), 1 / 2.4) - .055)
    np.save(f"{OUT}/{name}_paint.npy", (np.dstack([srgb, a]).clip(0, 1) * 255 + .5).astype(np.uint8)); np.save(f"{OUT}/{name}_grime.npy", (g * 255 + .5).astype(np.uint8))
    bg = np.full_like(acc, .55); gg = cv2.resize(g, (acc.shape[1], acc.shape[0])); im = bg * (1 - a[..., None]) + acc * a[..., None]; im = im * (1 - .8 * gg[..., :1]) * (1 - gg[..., 1:2] * np.array([.1, .35, .7])); im = cv2.resize(im, None, fx=.3, fy=.3, interpolation=cv2.INTER_AREA)
    cv2.imwrite(f"{OUT}/prev_{name}.jpg", (im.clip(0, 1) ** (1/2.2) * 255)[..., ::-1].astype(np.uint8)); return name

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True); names = sys.argv[3:] or sorted(L.BY, key=lambda n: -L.BY[n]["w"] * L.BY[n]["h"])
    with Pool(4) as pool:
        for n in pool.imap_unordered(make, names, 1): print(n, flush=True)
