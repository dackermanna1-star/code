"""Layered landscapes: silhouettes are rasterised once into masks, then tinted and moved per frame."""
from engine import *

CACHE = os.path.join(ROOT, ".cache"); os.makedirs(CACHE, exist_ok=True)

def cached(name, fn):
    f = f"{CACHE}/{name}.npy"
    if os.path.exists(f):
        try: return np.load(f)
        except Exception: pass
    a = fn(); tmp = f"{CACHE}/{name}.{os.getpid()}.tmp.npy"; np.save(tmp, a); os.replace(tmp, f); return a

def mask(name, w, h, draw):
    """Rasterise a white-on-clear mask once (kept as a mipmapped image)."""
    def make():
        s = skia.Surface(w, h); s.getCanvas().clear(0); draw(s.getCanvas()); return s.toarray()[..., 3]
    a = cached(name, make)
    rgba = np.repeat(a[..., None], 4, axis=2)
    return skia.Image.fromarray(np.ascontiguousarray(rgba), colorType=skia.kRGBA_8888_ColorType).withDefaultMipmaps()

WHITE = skia.Paint(AntiAlias=True, Color=0xffffffff)

def noise1(seed, n, octaves):
    """Periodic 1-D fractal noise of length n; octaves = [(cycles, amp), ...]"""
    r = np.random.default_rng(seed); x = np.arange(n) / n * 2 * np.pi; y = np.zeros(n)
    for cyc, amp in octaves:
        for _ in range(3):
            k = max(1, int(round(cyc * r.uniform(.6, 1.5)))); y += amp / 3 * np.sin(k * x + r.uniform(0, 6.28))
    return y

def ridged(seed, n, base, levels, rough=.5):
    """Periodic mountain profile with sharp crests."""
    r = np.random.default_rng(seed); y = np.zeros(n); amp = 1.0; x = np.arange(n)
    for l in range(levels):
        k = base * 2 ** l; pts = r.uniform(0, 1, k); pts = np.append(pts, pts[0])
        v = np.interp(x / n * k, np.arange(k + 1), pts)
        y += amp * v; amp *= rough
    return y / y.max()

# ------------------------------------------------------------------- trees
def conifer(c, x, y, h, r):
    n = int(7 + r.random() * 4); w = h * r.uniform(.15, .20); L, R = [], []
    for i in range(n):
        q = (i + 1) / n; yy = y - h * .97 + h * .90 * q ** 1.05; ww = w * q ** .85 * r.uniform(.82, 1.12)
        L += [(x - ww, yy + h * .012), (x - ww * .52, yy - h * .008)]; R += [(x + ww * r.uniform(.9, 1.1), yy + h * .012), (x + ww * .52, yy - h * .008)]
    c.drawPath(poly([(x, y - h)] + R + [(x + h * .012, y), (x - h * .012, y)] + L[::-1], True), WHITE)

def broadleaf(c, x, y, h, r):
    p = skia.Paint(WHITE); p.setStyle(skia.Paint.kStroke_Style); p.setStrokeWidth(max(1, h * .035)); c.drawLine(x, y, x, y - h * .5, p)
    rx = h * r.uniform(.26, .38); cy = y - h * .62; ry = h * .37
    for i in range(int(16 + h / 14)):
        a = r.uniform(0, 6.28); d = r.uniform(.25, .95) ** .6
        c.drawCircle(x + math.cos(a) * rx * d * .86, cy + math.sin(a) * ry * d * .84, h * r.uniform(.07, .125), WHITE)
    c.drawOval(skia.Rect.MakeLTRB(x - rx * .8, cy - ry * .8, x + rx * .8, cy + ry * .75), WHITE)

def treeline(name, w, h, seed, base, amp, th, dens, mixr, cyc=((2, 1), (5, .4))):
    """A ridge covered in trees. base: ground line from top (0..1); th: tree height px."""
    def draw(c):
        r = np.random.default_rng(seed); g = base * h + noise1(seed, w, [(k, a * amp) for k, a in cyc])
        p = [(0, h)] + [(x, g[x % w]) for x in range(0, w + 1, 8)] + [(w, h)]
        c.drawPath(poly(p, True), WHITE)
        clump = noise1(seed + 9, w, [(7, .6), (17, .4), (31, .3)])
        n = int(w / th * dens)
        for x in np.sort(r.uniform(0, w, n)):
            q = clump[int(x) % w]; hh = th * r.uniform(.62, 1.05) * (1 + .28 * q); gy = g[int(x) % w] + th * .06
            fn = broadleaf if r.random() < mixr + .5 * q else conifer
            for ox in (0, -w, w):
                if -th < x + ox < w + th: 
                    st = r.bit_generator.state; fn(c, x + ox, gy, hh, r)
                    if ox == 0 and (x < th or x > w - th): r.bit_generator.state = st
                    elif ox == 0: break
    return mask(name, w, h, draw)

def smooth_ridge(name, w, h, seed, base, amp, cyc, rough=0):
    def draw(c):
        g = base * h + noise1(seed, w, [(k, a * amp) for k, a in cyc])
        if rough: g = g + noise1(seed + 3, w, [(160, rough), (330, rough * .7), (700, rough * .5)])
        c.drawPath(poly([(0, h)] + [(x, g[x % w]) for x in range(0, w, 3)] + [(w, g[0]), (w, h)], True), WHITE)
    return mask(name, w, h, draw)

def grass(name, w, h, seed, base, amp, gh):
    def draw(c):
        r = np.random.default_rng(seed); g = base * h + noise1(seed, w, [(1, amp), (3, amp * .4)])
        c.drawPath(poly([(0, h)] + [(x, g[x % w]) for x in range(0, w, 6)] + [(w, g[0]), (w, h)], True), WHITE)
        d = noise1(seed + 1, w, [(9, .6), (23, .5), (61, .4)]); p = skia.Paint(WHITE); p.setStyle(skia.Paint.kStroke_Style); p.setStrokeCap(skia.Paint.kRound_Cap)
        for x in r.uniform(0, w, int(w * .85)):
            hh = gh * r.uniform(.25, 1) * (1 + .9 * max(-.7, d[int(x) % w])); b = r.normal(0, .35) * hh; y = g[int(x) % w] + 4
            p.setStrokeWidth(r.uniform(1.0, 2.4) * gh / 40 + .5); q = skia.Path(); q.moveTo(x, y); q.quadTo(x + b * .2, y - hh * .6, x + b, y - hh); c.drawPath(q, p)
            if r.random() < .05: c.drawCircle(x + b, y - hh, gh * .055, WHITE)
    return mask(name, w, h, draw)

def alps_masks():
    """Mountain silhouette + sunlit facets + snow, as three aligned masks."""
    w, h = 4096, 620
    y1 = ridged(41, w, 13, 8, .50); prof = h - 150 - (y1 ** 1.7) * 400
    def body(c): c.drawPath(poly([(0, h)] + [(x, prof[x % w]) for x in range(0, w + 1, 2)] + [(w, h)], True), WHITE)
    def facets(c):
        r = np.random.default_rng(7)
        pk = [x for x in range(6, w - 6) if prof[x] == prof[max(0, x - 22):x + 23].min()]
        big = {x for x in pk if prof[x] == prof[max(0, x - 260):x + 261].min()}
        for x in pk:
            # main peaks get a lit face that runs right down to the foot, minor ones a short wedge that ends in a point
            d = (h - prof[x]) * r.uniform(.38, .62); m = x in big; d2 = (h - prof[x]) if m else d; dr = .5 if m else 1.0; pts = [(x, prof[x])]; yy = prof[x]; xx = x
            for k in range(7):
                yy += d2 / 7; xx += r.uniform(-.25, .62) * d2 / 7 * dr; pts.append((xx, yy))
            back = []
            for k in range(1, 26):
                q = x + k * d / 22
                if q >= w: break
                gy = prof[int(q)]
                if gy > yy: break
                back.append((q, gy))
            if m and back: pts.append((back[-1][0] + 40, h))
            elif back: pts[-1] = (xx + (back[-1][0] - xx) * .35, yy + .22 * d)
            c.drawPath(poly(pts + back[::-1], True), WHITE)
    return mask("alps_body2", w, h, body), mask("alps_facet4", w, h, facets)

# ---------------------------------------------------------------- palettes
def pal(top, mid, low, sun, far, near, fog, sunglow=.5, haze=.55, facet=None):
    return dict(top=hexc(top), mid=hexc(mid), low=hexc(low), sun=hexc(sun), far=hexc(far), near=hexc(near), fog=hexc(fog),
                sunglow=sunglow, haze=haze, facet=hexc(facet) if facet else mix(hexc(far), (1, 1, 1), .35))
PAL = dict(
    dawn   = pal("#2f4a5c", "#8fa39c", "#f0c99a", "#fff0cf", "#93a09b", "#0f1c1d", "#e8c79e", .62, .62, "#e9c6a4"),
    morning= pal("#4f7f8d", "#a9c2b6", "#f2e2ba", "#fff6df", "#93ada8", "#10211f", "#dfe0c2", .50, .60, "#eef0de"),
    noon   = pal("#5f97a3", "#a6cbc6", "#e4ecd6", "#fffbe9", "#94b6b4", "#14281f", "#d3e2cf", .38, .55, "#f1f6ea"),
    late   = pal("#3f5f72", "#c0a98a", "#f3c27e", "#ffe9b8", "#a69a86", "#17201c", "#e9bd84", .66, .60, "#f0cd9a"),
    dusk   = pal("#141c33", "#5b3f5a", "#e0704a", "#ffb46a", "#5a4459", "#0a0c13", "#a4553f", .72, .55, "#b3624e"),
    blue   = pal("#070d1a", "#152538", "#40566a", "#c8d4da", "#223444", "#05080d", "#2c4152", .15, .45, "#30475a"),
    night  = pal("#03050a", "#070d17", "#0e1a29", "#c8d4da", "#0b1521", "#020304", "#0c1724", .08, .35, "#101d2c"),
    rain   = pal("#2b3338", "#47525a", "#6d7779", "#8d9797", "#4d585e", "#0c1113", "#66716f", .05, .80, "#5a666b"),
    snow   = pal("#8fa4ad", "#b9c7ca", "#dfe5e3", "#ffffff", "#b4c2c6", "#1a2429", "#dfe5e3", .30, .85, "#eef2f1"),
)
def lpal(a, b, t):
    a = PAL[a] if isinstance(a, str) else a; b = PAL[b] if isinstance(b, str) else b
    if t <= 0: return a
    if t >= 1: return b
    return {k: (mix(a[k], b[k], t) if isinstance(a[k], tuple) else lerp(a[k], b[k], t)) for k in a}

def sky(c, p, hor=640):
    c.drawPaint(P(shader=lgrad((0, -80), (0, hor + 60), [p["top"], p["mid"], p["low"]], [0, .55, 1])))

def disc(c, x, y, r, p, a=1.0, g=1.0):
    """Sun or moon: a flat disc with a wide soft halo."""
    c.drawCircle(x, y, r * 11, P(shader=rgrad((x, y), r * 11, [(p["sun"], p["sunglow"] * a * g), (p["sun"], p["sunglow"] * .34 * a * g), (p["sun"], p["sunglow"] * .09 * a * g), (p["sun"], 0)], [0, .16, .45, 1])))
    circle(c, x, y, r, p["sun"], a)

class Layer:
    def __init__(s, img, z, y, sc=1.0, shade=None, ox=0): s.img, s.z, s.y, s.sc, s.shade, s.ox = img, z, y, sc, shade, ox

_A8 = {}
_LINEAR = skia.SamplingOptions(skia.FilterMode.kLinear)
def a8(img, sc):
    """Alpha-only copy of a mask, pre-scaled so it is drawn 1:1 (much faster than live mip-mapping)."""
    k = (img.uniqueID(), round(sc * OUT(), 4))
    if k not in _A8:
        a = img.toarray()[..., 3]; w, h = max(1, round(img.width() * k[1])), max(1, round(img.height() * k[1]))
        b = np.ascontiguousarray(cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA if k[1] < 1 else cv2.INTER_CUBIC))
        info = skia.ImageInfo.Make(w, h, skia.kAlpha_8_ColorType, skia.kPremul_AlphaType)
        d = skia.Data.MakeWithoutCopy(b); _A8[k] = (skia.Image.MakeRasterData(info, d, w), d, b)   # keep buffers alive
    return _A8[k][0]

def put(c, img, x, y, sc, shader, repeat=True, a=1.0, below=True):
    """Draw a tinted mask, tiling horizontally. The tint shader is expressed in screen space."""
    w = img.width() * sc; h = img.height() * sc
    if y > H + 4: return
    im = a8(img, sc); o = 1 / OUT(); p = P(shader=shader, a=a)
    lm = skia.Matrix(); q = x % w - w if repeat else x
    while q < W + 60:
        if q + w > -60:
            c.save(); c.translate(q, y); c.scale(o, o)
            m = skia.Matrix(); m.setScale(1 / o, 1 / o); m.preTranslate(-q, -y)
            p.setShader(shader.makeWithLocalMatrix(m)); c.drawImage(im, 0, 0, _LINEAR, p); c.restore()
        q += w - 1.5
        if not repeat: break
    y1 = math.floor(y + h) - 1
    if below and y1 < H: c.drawRect(skia.Rect.MakeLTRB(-60, y1, W + 60, H + 60), P(shader=shader, a=a))

class Land:
    """One reusable valley. cam_x moves parallax; zoom is around the horizon."""
    def __init__(s):
        s.al, s.fa = alps_masks()
        s.h1 = smooth_ridge("hill1c", 4096, 420, 11, .42, 120, ((2, 1), (5, .45), (11, .2)), 2.2)
        s.h2 = smooth_ridge("hill2c", 4096, 420, 12, .40, 120, ((2, 1), (4, .5), (9, .25)), 3.6)
        s.f1 = treeline("forest1b", 5000, 420, 21, .52, 85, 36, 7.5, .16)
        s.f2 = treeline("forest2b", 5600, 520, 22, .56, 90, 78, 5.2, .20)
        s.f3 = treeline("forest3b", 6400, 760, 23, .62, 70, 180, 3.4, .22, ((1, 1), (3, .5)))
        s.m1 = smooth_ridge("mead1c", 4096, 420, 31, .22, 26, ((1, 1), (3, .5)), 1.0)
        s.g1 = grass("grass1c", 4096, 420, 32, .24, 16, 22)
        s.g2 = grass("grass2c", 4096, 460, 33, .34, 26, 64)
    def tone(s, p, d):
        """d: 0 far .. 1 near"""
        return mix(p["far"], p["near"], d ** .82)
    def strip(s, c, img, p, d, x, y, sc, cam, z, fogk=1.0, a=1.0, span=None):
        col = s.tone(p, d); fog = mix(col, p["fog"], p["haze"] * (1 - d) ** .7 * fogk + .02)
        h = img.height() * sc; y0 = y; y1 = y + (span or h * .92)
        put(c, img, x - cam * z, y, sc, lgrad((0, y0), (0, y1), [col, mix(col, fog, .45), fog], [0, .55, 1]), a=a)
    def draw(s, c, p, cam=0.0, hor=640, river=False, t=0.0, sun=None, sunr=46, near=True, alps=True, meadow=True, lift=0.0,
             forest3=False, sky_on=True, stars=None, grass_near=True, mist=1.0, sunk=1.0):
        """hor: y of the far meadow line. lift shifts near layers down (parallax tilt)."""
        if sky_on: sky(c, p, hor)
        if stars: stars(c)
        if sun: disc(c, sun[0], sun[1], sunr, p, sunk)
        L = lift
        if alps:
            y = hor - 318 + L * .10; sc = .50
            fogy = lgrad((0, y + 40), (0, y + 300), [mix(p["far"], p["low"], .28), mix(p["far"], p["low"], .78)])
            put(c, s.al, 300 - cam * .02, y, sc, fogy)
            put(c, s.fa, 300 - cam * .02, y, sc, lgrad((0, y + 40), (0, y + 250), [(mix(p["facet"], p["low"], .12), .9), (mix(p["far"], p["low"], .72), .0)]))
        s.strip(c, s.h1, p, .10, 100, hor - 205 + L * .16, .62, cam, .05)
        s.strip(c, s.h2, p, .22, 900, hor - 172 + L * .22, .66, cam, .09)
        s.strip(c, s.f1, p, .38, 0, hor - 178 + L * .30, .70, cam, .15)
        if mist: 
            c.drawRect(skia.Rect.MakeLTRB(0, hor - 90, W, hor + 40), P(shader=lgrad((0, hor - 90), (0, hor + 40), [(p["fog"], 0), (p["fog"], .30 * mist * p["haze"]), (p["fog"], 0)], [0, .6, 1])))
        s.strip(c, s.f2, p, .56, 500, hor - 232 + L * .42, .78, cam, .24)
        if meadow:
            s.strip(c, s.m1, p, .60, 0, hor - 62 + L * .5, 1.0, cam, .34, 1.5, span=330)
            if river is not False: s.river(c, p, cam - (0 if river is True else river), hor + L * .5, t)
        if near:
            if meadow: s.strip(c, s.g1, p, .80, 0, hor + 60 + L * .75, 1.1, cam, .62, .8)
            if forest3: s.strip(c, s.f3, p, .92, 1800, hor - 330 + L, 1.05, cam, .85, .4)
            if grass_near: s.strip(c, s.g2, p, 1.0, 0, hor + 215 + L * 1.3, 1.15, cam, 1.35, .3)
    def river(s, c, p, cam, y, t, a=1.0):
        """A winding band catching the colour of the low sky."""
        top, bot = [], []
        for i in range(61):
            q = i / 60; yy = y + 8 + 150 * q ** 1.6
            xx = 1180 - cam * (.34 + .28 * q) + 250 * math.sin(q * 3.4 + .4) * (1 - .3 * q) - 380 * q
            ww = 9 + 150 * q ** 1.7; top.append((xx - ww, yy)); bot.append((xx + ww * 1.05, yy))
        path = smooth_path(top + bot[::-1], True)
        c.save(); c.clipPath(path, skia.ClipOp.kIntersect, True)
        c.drawPaint(P(shader=lgrad((0, y), (0, y + 160), [mix(p["low"], p["sun"], .25), mix(p["mid"], p["low"], .35), mix(p["mid"], p["top"], .4)], [0, .5, 1])))
        r = np.random.default_rng(3)
        for i in range(130):
            q = r.random(); yy = y + 8 + 150 * q ** 1.6; xx = 1180 - cam * (.34 + .28 * q) + 250 * math.sin(q * 3.4 + .4) - 380 * q + r.uniform(-1, 1) * (9 + 150 * q ** 1.7)
            ln = (6 + 40 * q) * r.uniform(.5, 1.2); al = .35 * max(0, math.sin(t * r.uniform(.7, 1.6) + r.uniform(0, 6.28)))
            c.drawLine(xx - ln, yy, xx + ln, yy, P(p["sun"], al, .8 + 1.6 * q))
        c.restore()
_land = None
def land():
    global _land
    if _land is None: _land = Land()
    return _land

def birds(c, t, x, y, n=7, col=(0, 0, 0), a=.7, s=1.0, seed=4):
    r = np.random.default_rng(seed)
    for i in range(n):
        bx = x + r.uniform(-130, 130) * s + t * 26 * s; by = y + r.uniform(-46, 46) * s + 8 * math.sin(t * .6 + i)
        f = math.sin(t * 7 * r.uniform(.8, 1.15) + r.uniform(0, 6.28)) * .55 + .15; w = 8 * s * r.uniform(.8, 1.2)
        q = skia.Path(); q.moveTo(bx - w, by - w * f); q.quadTo(bx - w * .4, by - w * f * .75, bx, by); q.quadTo(bx + w * .4, by - w * f * .75, bx + w, by - w * f)
        c.drawPath(q, P(col, a, 1.7 * s))

def motes(c, t, n=60, col=INK, a=.35, seed=8, sp=1.0, r0=1.0, r1=2.6, drift=(9, -5)):
    """Slow floating dust."""
    r = np.random.default_rng(seed)
    x = (r.uniform(0, W, n) + drift[0] * sp * t * r.uniform(.4, 1.6, n) + 22 * np.sin(t * .3 * sp + r.uniform(0, 6.28, n))) % W
    y = (r.uniform(0, H, n) + drift[1] * sp * t * r.uniform(.4, 1.6, n) + 16 * np.sin(t * .37 * sp + r.uniform(0, 6.28, n))) % H
    rr = r.uniform(r0, r1, n); al = a * (.35 + .65 * np.abs(np.sin(t * .5 + r.uniform(0, 6.28, n))))
    for i in range(n): c.drawCircle(float(x[i]), float(y[i]), float(rr[i]), P(col, float(al[i])))

def fire(c, x, y, h, t, a=1.0, sparks=True):
    """Layered teardrop flames with sparks; additive."""
    glow(c, x, y - h * .35, h * 5.2, EMBER, .34 * a * (1 + .06 * wob(t, 3, 6)))
    glow(c, x, y - h * .3, h * 1.7, GOLD, .38 * a * (1 + .1 * wob(t, 5, 8)))
    for j, (sc, col, al) in enumerate(((1.0, EMBER, .78), (.72, (1, .60, .24), .9), (.44, (1, .86, .58), .95))):
        for i in range(3):
            ph = t * (2.6 + .5 * i) + i * 2.1 + j; hh = h * sc * (.72 + .24 * math.sin(ph * 1.7) + .10 * math.sin(ph * 3.9)) * (1 - .22 * abs(i - 1))
            bx = x + (i - 1) * h * .20 * sc; ww = h * .24 * sc; sw = h * .14 * math.sin(ph * 1.3) * sc
            q = skia.Path(); q.moveTo(bx - ww, y); q.cubicTo(bx - ww * 1.25, y - hh * .45, bx + sw - ww * .1, y - hh * .6, bx + sw, y - hh)
            q.cubicTo(bx + sw + ww * .2, y - hh * .6, bx + ww * 1.25, y - hh * .42, bx + ww, y); q.close()
            c.drawPath(q, P(col, al * a, blur=h * .018))
    p = P((.10, .06, .05), a, h * .10); c.drawLine(x - h * .46, y + h * .03, x + h * .40, y - h * .05, p); c.drawLine(x - h * .38, y - h * .06, x + h * .46, y + h * .03, p)
    if sparks:
        r = np.random.default_rng(12)
        for i in range(26):
            life = r.uniform(1.4, 3.2); u = ((t + r.uniform(0, 9)) % life) / life; sx = x + r.uniform(-.25, .25) * h + h * .45 * math.sin(u * 5 + i) * u; sy = y - h * .5 - u * h * r.uniform(2.0, 4.6)
            c.drawCircle(sx, sy, h * .016 * (1 - u) + .4, P(GOLD, a * .9 * (1 - u) ** 1.3, blend=ADD))
