"""Drawing toolkit for EVERYONE ELSE: torn prints, name tags, glowing marks,
word-synced type, parallax plates and the film finish."""
import skia, numpy as np, cv2, math, os, functools, random
W, H, FPS = 1920, 1080, 24
WORK = os.environ.get("FILM_WORK", "/home/user/work")
INK = (15, 15, 17); PAPER = (238, 235, 228); GREY = (142, 140, 136); DIM = (84, 83, 82)
EMBER = (255, 88, 56)     # ours: on the record
ICE = (96, 196, 255)      # theirs: conjecture
rgb = lambda c, a=1.0: skia.Color(int(c[0]), int(c[1]), int(c[2]), int(max(0, min(1, a)) * 255))

# ---------------------------------------------------------------- easing
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def lerp(a, b, t): return a + (b - a) * t
def mix(c1, c2, t): return tuple(lerp(a, b, clamp(t)) for a, b in zip(c1, c2))
def ss(t, a=0.0, b=1.0):
    if b == a: return float(t >= a)
    x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x)
def eo(t, a=0.0, b=1.0): x = clamp((t - a) / (b - a)); return 1 - (1 - x) ** 3
def env(t, d, i=.6, o=.6): return ss(t, 0, i) * (1 - ss(t, d - o, d))
def wob(t, s=0.0, f=.11): return math.sin(t * f * 6.283 + s) * .6 + math.sin(t * f * 2.71 * 6.283 + s * 1.7) * .4

# ---------------------------------------------------------------- type
@functools.lru_cache(None)
def face(w="Regular"): return skia.Typeface.MakeFromFile(f"{WORK}/fonts/DMMono-{w}.ttf")
@functools.lru_cache(None)
def font(size, w="Regular"):
    f = skia.Font(face(w), size); f.setSubpixel(True); f.setEdging(skia.Font.Edging.kAntiAlias); return f
def tw(s, size, w="Regular", track=0): return font(size, w).measureText(s) + track * max(0, len(s) - 1)
def text(c, s, x, y, size=28, col=PAPER, a=1.0, w="Regular", align="l", track=0, blur=0):
    if a <= .003 or not s: return
    p = skia.Paint(AntiAlias=True, Color=rgb(col, a))
    if blur > .3: p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur))
    ln = tw(s, size, w, track); f = font(size, w)
    if align == "c": x -= ln / 2
    elif align == "r": x -= ln
    if track == 0: c.drawString(s, x, y, f, p)
    else:
        for ch in s: c.drawString(ch, x, y, f, p); x += f.measureText(ch) + track

def wrap(s, size, width, w="Regular"):
    out, cur = [], ""
    for word in s.split():
        t = (cur + " " + word).strip()
        if tw(t, size, w) > width and cur: out.append(cur); cur = word
        else: cur = t
    return out + [cur]

# ---------------------------------------------------------------- noise
_rng = np.random.default_rng(7)
@functools.lru_cache(None)
def _n1(seed, n, wl):
    r = np.random.default_rng(seed); k = max(4, int(n / wl) + 3)
    return np.interp(np.linspace(0, k - 1, n), np.arange(k), r.standard_normal(k))
def torn_mask(w, h, x0, y0, x1, y1, amp, wl, seed, fuzz=1.2):
    """Boolean mask of a rectangle whose sides are eaten by noise."""
    X = np.arange(w)[None, :]; Y = np.arange(h)[:, None]
    e = lambda s, n: (_n1(seed + s, n, wl) * amp + _n1(seed + s + 50, n, max(2, wl / 5)) * amp * .45)
    top = y0 + np.abs(e(1, w))[None, :]; bot = y1 - np.abs(e(2, w))[None, :]
    lef = x0 + np.abs(e(3, h))[:, None]; rig = x1 - np.abs(e(4, h))[:, None]
    m = ((Y > top) & (Y < bot) & (X > lef) & (X < rig)).astype(np.float32)
    return cv2.GaussianBlur(m, (0, 0), fuzz) if fuzz else m

def to_img(rgba):  # premultiplied uint8 RGBA -> skia image
    return skia.Image.fromarray(np.ascontiguousarray(rgba), colorType=skia.kRGBA_8888_ColorType)

@functools.lru_cache(64)
def load_gray(path):
    im = cv2.imread(path, cv2.IMREAD_COLOR)
    if im is None: raise FileNotFoundError(path)
    return cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255

def find(name):
    for d in ("arch", "img", "data"):
        for e in ("jpg", "jpeg", "png", "webp"):
            p = f"{WORK}/{d}/{name}.{e}"
            if os.path.exists(p): return p
    raise FileNotFoundError(name)

def fit(im, w, h, cx=.5, cy=.5, zoom=1.0):
    ih, iw = im.shape[:2]; s = max(w / iw, h / ih) * zoom
    r = cv2.resize(im, (max(w, int(iw * s + .5)), max(h, int(ih * s + .5))), interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC)
    y = int((r.shape[0] - h) * cy); x = int((r.shape[1] - w) * cx); return r[y:y + h, x:x + w]

def grade(g, lo=.02, hi=.98, gamma=1.0, con=1.15):
    a, b = np.quantile(g, lo), np.quantile(g, hi); g = np.clip((g - a) / max(b - a, 1e-3), 0, 1) ** gamma
    return np.clip((g - .5) * con + .5, 0, 1)

@functools.lru_cache(96)
def print_sprite(name, w, h, seed=0, cx=.5, cy=.5, zoom=1.0, tint=None, gamma=1.0, halo=1.0, shade=.55, blank=False, inv=False):
    """A torn-edged photographic print with a stippled halo. Returns 3 'boil' variants."""
    out = []; pad = 90; B = 15
    if blank: g = np.full((h, w), .055, np.float32)
    else:
        g = grade(fit(load_gray(find(name)), w, h, cx, cy, zoom), gamma=gamma)
        if inv: g = 1 - g
        r = np.random.default_rng(seed); g = np.clip(g + r.normal(0, .035, g.shape), 0, 1) * .93 + .02
        g *= 1 - shade * ss_arr(np.linspace(0, 1, h)[:, None], .72, 1.0)      # darker foot for the name tag
    TW, TH = w + 2 * (pad + B), h + 2 * (pad + B)
    X = np.arange(TW)[None, :]; Y = np.arange(TH)[:, None]
    dx = np.maximum(np.maximum(pad - X, X - (TW - pad)), 0); dy = np.maximum(np.maximum(pad - Y, Y - (TH - pad)), 0)
    d = np.sqrt(dx ** 2 + dy ** 2)
    for v in range(3):
        r = np.random.default_rng(seed * 10 + v)
        paper = torn_mask(TW, TH, pad, pad, TW - pad, TH - pad, 1.6, 5, seed * 100 + v * 7, .7)
        inner = torn_mask(TW, TH, pad + B - 2, pad + B - 2, TW - pad - B + 2, TH - pad - B + 2, 2.4, 13, seed * 100 + 33 + v * 7, .9)
        fall = np.exp(-d / 26) * halo; st = r.random((TH, TW)).astype(np.float32)
        hal = np.clip((fall * 1.35 - st) * 1.6, 0, 1) * .62 + np.exp(-d / 34) * .16 * halo
        hal = cv2.GaussianBlur(hal.astype(np.float32), (0, 0), .55)
        G = np.zeros((TH, TW), np.float32); G[pad + B:pad + B + h, pad + B:pad + B + w] = g
        col = np.array(tint or (1, 1, 1), np.float32); P = np.array(PAPER, np.float32) / 255
        img = P[None, None] * (1 - inner[..., None]) + (G[..., None] * col) * inner[..., None]
        a = np.maximum(paper, hal * (1 - paper)); base = np.where(paper[..., None] > .5, img, P[None, None])
        rgba = np.dstack([base * a[..., None], a]); out.append(to_img((np.clip(rgba, 0, 1) * 255).astype(np.uint8)))
    return out, TW, TH
def ss_arr(x, a, b): y = np.clip((x - a) / (b - a), 0, 1); return y * y * (3 - 2 * y)

def draw_print(c, t, name, x, y, w, h, a=1.0, rot=0.0, scale=1.0, **k):
    """Centre (x,y). Border redraws itself about 7 times a second."""
    if a <= .003: return
    sp, TW, TH = print_sprite(name, w, h, **k); im = sp[int(t * 7) % 3]
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(scale, scale)
    c.drawImage(im, -TW / 2, -TH / 2, skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear), skia.Paint(Alphaf=clamp(a)))
    c.restore()

@functools.lru_cache(256)
def tag_sprite(w, h, seed, dark=True):
    pad = 10; out = []
    for v in range(3):
        TW, TH = w + 2 * pad, h + 2 * pad
        o = torn_mask(TW, TH, pad - 6, pad - 6, TW - pad + 6, TH - pad + 6, 1.5, 6, seed * 91 + v * 13, .7)
        i = torn_mask(TW, TH, pad + 2, pad + 2, TW - pad - 2, TH - pad - 2, 2.0, 11, seed * 91 + 40 + v * 13, .8)
        P = np.array(PAPER, np.float32) / 255; K = np.array((.055, .055, .062), np.float32)
        img = P[None, None] * (1 - i[..., None]) + K[None, None] * i[..., None]
        out.append(to_img((np.clip(np.dstack([img * o[..., None], o]), 0, 1) * 255).astype(np.uint8)))
    return out, TW, TH

def tag(c, t, s, x, y, size=30, a=1.0, col=PAPER, w="Medium", minw=0, seed=None, rot=0, scale=1.0, reveal=1.0, glyph=False):
    """Name tag centred on (x,y). An empty string gives a blank tag."""
    if a <= .003: return
    ln = glyph_w(s, size) if glyph else tw(s, size, w); bw = int(max(minw, ln) + size * 1.5); bh = int(size * 2.05)
    seed = seed if seed is not None else (sum(map(ord, s)) % 97 + 3)
    sp, TW, TH = tag_sprite(bw, bh, seed); im = sp[int(t * 7) % 3]
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(scale, scale)
    c.drawImage(im, -TW / 2, -TH / 2, skia.SamplingOptions(skia.FilterMode.kLinear), skia.Paint(Alphaf=clamp(a)))
    if s:
        n = len(s) if reveal >= 1 else int(len(s) * reveal)
        if glyph: glyphs(c, s[:n], -ln / 2, size * .1, size, col, a)
        else: text(c, s[:n], -ln / 2, size * .35, size, col, a, w)
    c.restore(); return bw

# ---------------------------------------------------------------- an alphabet nobody ever had to invent
def _glyph(ch):
    r = random.Random(ord(ch.lower()) * 7919 + 5); strokes = []
    k = r.choice([0, 1, 2, 3, 4, 5])
    strokes.append([("l", .5, -.62, .5, .30)] if k % 2 else [("a", .5, -.18, .34, r.choice([0, 90, 180, 270]), r.choice([200, 270, 300]))])
    if k in (0, 3): strokes.append([("a", .5, .12, .2, 0, 360)])
    if k in (1, 4): strokes.append([("a", .5, -.36, .26, r.choice([90, 270]), 180)])
    if k in (2, 5): strokes.append([("l", .18, r.choice([-.5, .0, .26]), .82, r.choice([-.5, .0, .26]))])
    if r.random() < .45: strokes.append([("d", r.choice([.2, .8, .5]), r.choice([-.72, .44]))])
    return strokes
def glyph_w(s, size): return sum(size * (.32 if ch == " " else .74) for ch in s)
def glyphs(c, s, x, y, size, col=PAPER, a=1.0, sw=None):
    p = skia.Paint(AntiAlias=True, Color=rgb(col, a), Style=skia.Paint.kStroke_Style, StrokeWidth=sw or size * .085, StrokeCap=skia.Paint.kRound_Cap)
    f = skia.Paint(AntiAlias=True, Color=rgb(col, a))
    for ch in s:
        if ch == " ": x += size * .32; continue
        for st in _glyph(ch):
            for o in st:
                X = lambda u: x + u * size * .68; Y = lambda v: y + v * size * .8
                if o[0] == "l": c.drawLine(X(o[1]), Y(o[2]), X(o[3]), Y(o[4]), p)
                elif o[0] == "a": q = o[3] * size * .7; c.drawArc(skia.Rect.MakeLTRB(X(o[1]) - q, Y(o[2]) - q, X(o[1]) + q, Y(o[2]) + q), o[4], o[5], False, p)
                else: c.drawCircle(X(o[1]), Y(o[2]), size * .055, f)
        x += size * .74

# ---------------------------------------------------------------- glowing marks
def glow_path(c, path, col, a=1.0, sw=6, glow=16, core=True):
    if a <= .003: return
    P = lambda w, al, bl: skia.Paint(AntiAlias=True, Color=rgb(col, al), Style=skia.Paint.kStroke_Style, StrokeWidth=w, StrokeCap=skia.Paint.kRound_Cap, StrokeJoin=skia.Paint.kRound_Join, MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, bl) if bl else None)
    if glow: c.drawPath(path, P(sw * 2.4, a * .42, glow)); c.drawPath(path, P(sw * 1.4, a * .5, glow * .35))
    if core: c.drawPath(path, P(sw, a, 0))
def partial(path, f, f0=0.0):
    m = skia.PathMeasure(path, False); out = skia.Path(); L = m.getLength(); m.getSegment(L * clamp(f0), L * clamp(f), out, True); return out
def poly(pts, closed=False):
    p = skia.Path(); p.moveTo(*map(float, pts[0]))
    for q in pts[1:]: p.lineTo(*map(float, q))
    if closed: p.close()
    return p
def smooth(pts):
    p = skia.Path(); pts = [tuple(map(float, q)) for q in pts]; p.moveTo(*pts[0])
    for i in range(1, len(pts) - 1):
        m = ((pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); p.quadTo(*pts[i], *m)
    p.lineTo(*pts[-1]); return p
@functools.lru_cache(64)
def hand_circle(cx, cy, rx, ry, seed=1):
    r = random.Random(seed); pts = []; n = 46; ph = r.uniform(2.2, 3.4)
    for i in range(n + 7):
        u = i / n * 6.283 + ph; k = 1 + .035 * math.sin(u * 2 + seed) + .02 * math.sin(u * 3.3) + i * .0011
        pts.append((cx + math.cos(u) * rx * k, cy + math.sin(u) * ry * k))
    return smooth(pts)
def hand_line(x0, y0, x1, y1, seed=1, amp=2.5):
    r = random.Random(seed); n = 12
    return smooth([(lerp(x0, x1, i / n) + r.uniform(-amp, amp) * .4, lerp(y0, y1, i / n) + r.uniform(-amp, amp)) for i in range(n + 1)])
def dashed(c, path, f, col, a=1.0, sw=5, glow=14, dash=(17, 15), phase=0):
    p = partial(path, f); e = skia.DashPathEffect.Make(list(dash), phase)
    for wd, al, bl in ((sw * 2.6, .4, glow), (sw, 1, 0)):
        q = skia.Paint(AntiAlias=True, Color=rgb(col, a * al), Style=skia.Paint.kStroke_Style, StrokeWidth=wd, StrokeCap=skia.Paint.kRound_Cap)
        if bl: q.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, bl))
        else: q.setPathEffect(e)
        c.drawPath(p, q)
def dot(c, x, y, r, col=PAPER, a=1.0, glow=0):
    if a <= .003: return
    if glow: c.drawCircle(x, y, r * 1.6, skia.Paint(AntiAlias=True, Color=rgb(col, a * .6), MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, glow)))
    c.drawCircle(x, y, r, skia.Paint(AntiAlias=True, Color=rgb(col, a)))
def rule(c, x0, x1, y, f=1.0, a=1.0, sw=9, col=PAPER, right=False):
    if f <= 0: return
    if right: x0 = lerp(x1, x0, f)
    else: x1 = lerp(x0, x1, f)
    c.drawLine(x0, y, x1, y + 1.5, skia.Paint(AntiAlias=True, Color=rgb(col, a), StrokeWidth=sw, StrokeCap=skia.Paint.kRound_Cap, Style=skia.Paint.kStroke_Style))
def qmark(c, x, y, s, a=1.0, col=PAPER, close=False):
    p = skia.Paint(AntiAlias=True, Color=rgb(col, a))
    for i in (0, 1):
        c.save(); c.translate(x + i * s * .52, y)
        if close: c.rotate(180, s * .2, 0)
        q = skia.Path(); q.moveTo(s * .30, -s * .5); q.quadTo(s * .02, -s * .35, 0, s * .22); q.lineTo(0, s * .5); q.lineTo(s * .38, s * .5); q.lineTo(s * .42, 0); q.lineTo(s * .22, 0); q.quadTo(s * .26, -s * .2, s * .48, -s * .34); q.close()
        c.skew(-.12, 0); c.drawPath(q, p); c.restore()

def quote(c, t, words, x, y, w, size=40, lead=1.95, a=1.0, src=(), t_out=None, hl=(), col=PAPER, open_at=0.0):
    """words: [(word, time_it_appears)]. Justified, one word at a time."""
    if a <= .003: return
    f = eo(t, open_at, open_at + .9); qmark(c, x, y, size * .95, a * f, col); rule(c, x + size * 1.9, x + w, y, f, a, max(5, size * .17), col)
    lines, cur = [], []
    for i, (wd, tm) in enumerate(words):
        if cur and tw(" ".join(q[0] for q in cur) + " " + wd, size) > w: lines.append(cur); cur = []
        cur.append((wd, tm, i))
    lines.append(cur); yy = y + size * 2.15
    for li, ln in enumerate(lines):
        tot = sum(tw(q[0], size) for q in ln); last = li == len(lines) - 1
        gap = tw(" ", size) if last or len(ln) < 2 else min((w - tot) / (len(ln) - 1), size * 1.9); xx = x
        for wd, tm, i in ln:
            k = ss(t, tm - .05, tm + .4); cc = EMBER if i in hl else col
            text(c, wd, xx, yy + (1 - k) * 9, size, cc, a * k, blur=(1 - k) * 5); xx += tw(wd, size) + gap
        yy += size * lead
    yb = yy - size * .45; rule(c, x, x + w - size * 1.9, yb, f, a, max(5, size * .17), col, right=True); qmark(c, x + w - size * 1.05, yb, size * .95, a * f, col, close=True)
    for i, s in enumerate(src): text(c, s, x, yb + size * 1.5 + i * size * 1.25, size * .72, GREY, a * eo(t, open_at + .5 + i * .2, open_at + 1.4 + i * .2))
    return yb

# ---------------------------------------------------------------- parallax plates
class Plate:
    cache = {}
    def __init__(s, name, gamma=1.0, con=1.12, bright=1.0, tint=None):
        g = grade(load_gray(find(name)), gamma=gamma, con=con); m = float(g.mean())
        if m > .20: g = g ** min(2.4, math.log(.20) / math.log(m)) * .92                       # everything in this film is seen at dusk
        h_, w_ = g.shape; yy, xx = np.mgrid[-1:1:h_ * 1j, -1:1:w_ * 1j]; g = g * bright * (1 - .42 * np.clip((xx ** 2 * .8 + yy ** 2 * .9) - .25, 0, 1)).astype(np.float32)
        s.im = cv2.resize(g, (2112, 1188), interpolation=cv2.INTER_CUBIC).astype(np.float32)
        s.im = np.clip(s.im + .35 * (s.im - cv2.GaussianBlur(s.im, (0, 0), 2.2)), 0, 1)
        dp = f"{WORK}/depth/{name}.png"
        if os.path.exists(dp):
            d = cv2.imread(dp, 0).astype(np.float32) / 255; d = cv2.resize(d, (W // 2, H // 2)); d = cv2.dilate(d, np.ones((7, 7))); s.d = cv2.resize(cv2.GaussianBlur(d, (0, 0), 42), (W, H))      # very soft: thin branches must never bend
        else: s.d = np.full((H, W), .5, np.float32)
        s.X, s.Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
    @classmethod
    def get(cls, *a, **k):
        key = (a, tuple(sorted(k.items())))
        if key not in cls.cache:
            if len(cls.cache) > 5: cls.cache.pop(next(iter(cls.cache)))
            cls.cache[key] = cls(*a, **k)
        return cls.cache[key]
    def frame(s, dx=0, dy=0, zoom=1.0, dz=0.0, cx=W / 2, cy=H / 2):
        """dx,dy: pixels of near/far slide. zoom: whole frame. dz: extra zoom for near things."""
        k = 1.1 / (zoom * (1 + dz * (s.d - .35)))
        mx = (s.X - cx) * k + cx * 1.1 - dx * (s.d - .4) * 1.0; my = (s.Y - cy) * k + cy * 1.1 - dy * (s.d - .4)
        return cv2.remap(s.im, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)

def put_gray(c, g, a=1.0, tint=(1.0, .99, .965)):
    if a <= .003: return
    v = np.clip(g, 0, 1) * 255; im = np.empty((g.shape[0], g.shape[1], 4), np.uint8)
    for i in range(3): im[..., i] = v * tint[i]
    im[..., 3] = 255
    c.drawImageRect(to_img(im), skia.Rect.MakeWH(W, H), skia.SamplingOptions(skia.FilterMode.kLinear), skia.Paint(Alphaf=clamp(a)))
WARM, COLD = (1.0, .975, .93), (.80, .93, 1.0)

@functools.lru_cache(16)
def _blurred(name, sig):
    g = grade(fit(load_gray(find(name)), W // 6, H // 6)); return cv2.GaussianBlur(g, (0, 0), sig)
def backdrop(c, t, name, a=.13, tint=(1, .96, .9), sig=7):
    """Barely-there memory of an image, drifting behind the graphics."""
    g = _blurred(name, sig); k = 1.12 + .05 * math.sin(t * .13); M = np.float32([[k, 0, -g.shape[1] * (k - 1) / 2 + wob(t, 1) * 5], [0, k, -g.shape[0] * (k - 1) / 2 + wob(t, 4) * 4]])
    put_gray(c, cv2.warpAffine(g, M, (g.shape[1], g.shape[0]), borderMode=cv2.BORDER_REFLECT), a, tint)

# ---------------------------------------------------------------- air
@functools.lru_cache(8)
def _parts(n, seed): r = np.random.default_rng(seed); return r.random((n, 5))
def snow(c, t, n=170, a=.6, wind=26, fall=52, seed=3, col=PAPER, size=1.0):
    P = _parts(n, seed)
    for u, v, z, p, q in P:
        s = .35 + z * z * 1.7; x = (u * (W + 200) + t * wind * s + math.sin(t * .6 + p * 6.28) * 14 * s) % (W + 200) - 100; y = (v * (H + 100) + t * fall * s) % (H + 100) - 50
        pt = skia.Paint(AntiAlias=True, Color=rgb(col, a * (.25 + .55 * q) * (1 if z < .85 else .5)))
        if z > .8: pt.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 2.0 * s))
        c.drawCircle(x, y, (.9 + 1.5 * s) * size, pt)
def dust(c, t, n=70, a=.32, seed=5, col=PAPER):
    for u, v, z, p, q in _parts(n, seed):
        x = (u * W + t * 7 * (z - .3) + math.sin(t * .23 + p * 6.28) * 40) % W; y = (v * H - t * 5 * z + math.cos(t * .19 + q * 6.28) * 30) % H
        c.drawCircle(x, y, 1.0 + z * 2.4, skia.Paint(AntiAlias=True, Color=rgb(col, a * (.3 + .7 * abs(math.sin(t * .4 + p * 9))) * (1 - z * .5)), MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 1 + z * 2)))
@functools.lru_cache(4)
def _fog(seed):
    r = np.random.default_rng(seed); o = np.zeros((270, 960), np.float32)
    for s, k in ((60, 1), (28, .55), (12, .25)): n = cv2.GaussianBlur(np.tile(r.standard_normal((270, 480)).astype(np.float32), (1, 2)), (0, 0), s, borderType=cv2.BORDER_WRAP if False else cv2.BORDER_REFLECT); o += n / n.std() * k
    o = (o - o.min()) / (o.max() - o.min()); return np.clip((o - .35) * 1.7, 0, 1)
def fog(c, t, a=.2, y0=.35, speed=5, tint=(1, 1, 1), seed=2):
    f = _fog(seed); x = (t * speed) % 480; M = np.float32([[1, 0, -x], [0, 1, 0]]); g = cv2.warpAffine(f, M, (480, 270)); m = ss_arr(np.linspace(0, 1, 270), y0, 1.0)[:, None]; g = g * m
    im = np.dstack([g * tint[0], g * tint[1], g * tint[2], g]); c.drawImageRect(to_img((im * 255 * a).astype(np.uint8)), skia.Rect.MakeWH(W, H), skia.SamplingOptions(skia.FilterMode.kLinear))

def status(c, t, kind, a=1.0):
    """Corner label that keeps fact and guesswork apart."""
    s, col, full = {"record": ("ON THE RECORD", EMBER, True), "illus": ("ILLUSTRATION", GREY, False), "guess": ("CONJECTURE", ICE, False), "dispute": ("DISPUTED", (255, 196, 84), False)}[kind]
    x, y = 74, H - 62
    shadow(c, x, y - 18, 40 + len(s) * 14.4, 22, .62 * a)
    if full: dot(c, x, y - 6, 5, col, a * .95, 6)
    else: c.drawCircle(x, y - 6, 5, skia.Paint(AntiAlias=True, Color=rgb(col, a * .95), Style=skia.Paint.kStroke_Style, StrokeWidth=2))
    text(c, s, x + 20, y, 20, mix(col, PAPER, .35), a * .85, "Regular", track=2.2)
def shadow(c, x, y, w, h, a):
    if a > .003: c.drawRoundRect(skia.Rect.MakeXYWH(x - 10, y - 10, w + 20, h + 20), 30, 30, skia.Paint(AntiAlias=True, Color=rgb((6, 6, 7), a), MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 34)))
def place(c, t, l1, l2=None, a=1.0, x=74, y=100):
    k = eo(t, .3, 1.3); shadow(c, x, y - 28, tw(l1, 30, "Medium"), 74 if l2 else 34, .72 * a * k); text(c, l1[:int(len(l1) * k + .99)], x, y, 30, PAPER, a, "Medium")
    if l2: k2 = eo(t, .8, 1.9); text(c, l2[:int(len(l2) * k2 + .99)], x, y + 38, 23, mix(GREY, PAPER, .45), a)

# ---------------------------------------------------------------- finish
_yy, _xx = np.mgrid[0:H, 0:W].astype(np.float32); _r = np.sqrt(((_xx - W / 2) / (W / 2)) ** 2 + ((_yy - H / 2) / (H / 2)) ** 2)
VIG = (1 - .34 * np.clip(_r - .45, 0, 1) ** 1.6)[..., None].astype(np.float32)
_ca = .0011; _mR = (cv2.convertMaps(((_xx - W / 2) * (1 + _ca) + W / 2), ((_yy - H / 2) * (1 + _ca) + H / 2), cv2.CV_16SC2)); _mB = (cv2.convertMaps(((_xx - W / 2) * (1 - _ca) + W / 2), ((_yy - H / 2) * (1 - _ca) + H / 2), cv2.CV_16SC2))
_gr = [cv2.GaussianBlur(np.random.default_rng(90 + i).normal(0, 1, (H + 128, W + 128)).astype(np.float32), (0, 0), 1.1) for i in range(4)]
_gr = [g / g.std() for g in _gr]
def finish(rgba, n, grain=.0055, bloom=.16):
    ch = list(cv2.split(rgba)[:3]); ch[0] = cv2.remap(ch[0], *_mR, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); ch[2] = cv2.remap(ch[2], *_mB, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    im = cv2.merge(ch).astype(np.float32); im *= 1 / 255
    if bloom:
        s = cv2.resize(im, (W // 8, H // 8), interpolation=cv2.INTER_AREA); s = cv2.GaussianBlur(np.maximum(s - .25, 0), (0, 0), 9); im = cv2.scaleAdd(cv2.resize(s, (W, H)), bloom, im)
    cv2.multiply(im, _VG, im); r = random.Random(n); g = _gr[n % 4]; x, y = r.randrange(128), r.randrange(128)
    lum = cv2.sqrt(cv2.max(cv2.transform(im, _M3), 0)); lum *= .9 * grain; lum += .55 * grain; lum *= g[y:y + H, x:x + W]; lum += .006 + .5 / 255; cv2.add(im, cv2.merge([lum] * 3), im); im *= 255
    return np.clip(im, 0, 255, out=im).astype(np.uint8)
_VG = np.repeat(VIG, 3, 2); _M3 = np.full((1, 3), 1 / 3, np.float32)
