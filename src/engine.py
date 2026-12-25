"""Core drawing engine: 16-bit float Skia canvas, typography, easing, figure rig, film finish."""
import math, os, functools
import numpy as np, skia, cv2, numba as nb

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")
W, H = 1920, 1080                      # logical canvas; output scale is applied on top

# ------------------------------------------------------------------ palette
BG     = (0.035, 0.038, 0.045)
INK    = (0.930, 0.905, 0.855)
EMBER  = (1.000, 0.450, 0.170)
GOLD   = (1.000, 0.760, 0.420)
COLD   = (0.480, 0.660, 0.740)
MOSS   = (0.420, 0.530, 0.440)
RED    = (0.820, 0.220, 0.160)

def hexc(h):
    h = h.lstrip("#"); return tuple(int(h[i:i+2], 16) / 255 for i in (0, 2, 4))
def mix(a, b, t):
    t = min(1, max(0, t)); return tuple(x + (y - x) * t for x, y in zip(a, b))
def C4(c, a=1.0):
    return skia.Color4f(c[0], c[1], c[2], max(0.0, min(1.0, a)))
def I32(c, a=1.0):
    return C4(c, a).toColor()

# ------------------------------------------------------------------- easing
def clamp(x, a=0.0, b=1.0): return a if x < a else b if x > b else x
def seg(t, a, b): return clamp((t - a) / (b - a)) if b != a else float(t >= a)
def smooth(x): x = clamp(x); return x * x * (3 - 2 * x)
def smoother(x): x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10)
def outc(x): x = clamp(x); return 1 - (1 - x) ** 3
def outq(x): x = clamp(x); return 1 - (1 - x) ** 5
def oute(x): x = clamp(x); return 1.0 if x >= 1 else 1 - 2 ** (-10 * x)
def inc(x): x = clamp(x); return x ** 3
def ioc(x): x = clamp(x); return 4 * x ** 3 if x < .5 else 1 - (-2 * x + 2) ** 3 / 2
def lerp(a, b, t): return a + (b - a) * t
def S(t, a, b): return smooth(seg(t, a, b))
def E(t, a, d=1.0): return outq(seg(t, a, a + d))
def IO(t, a, b): return ioc(seg(t, a, b))
def pulse(t, a, b, fi=.6, fo=.6): return min(S(t, a, a + fi), 1 - S(t, b - fo, b))
def wob(t, seed=0.0, sp=1.0):
    """Smooth pseudo-random drift in [-1,1]."""
    t = t * sp + seed * 17.13
    return (math.sin(t) + math.sin(t * 1.73 + 1.3) * .6 + math.sin(t * .47 + 4.1) * .8) / 2.4

# -------------------------------------------------------------------- fonts
_W = {200: 1, 300: 2, 400: 3, 500: 4, 600: 5}
@functools.lru_cache(None)
def face(w=300):
    return skia.Typeface.MakeFromFile(f"{ASSETS}/fonts/jost{_W[w]}.ttf")
@functools.lru_cache(None)
def interface(w="Regular"):
    return skia.Typeface.MakeFromFile(f"{ASSETS}/fonts/Inter-{w}.otf")
@functools.lru_cache(4096)
def font(size, w=300, fam="jost"):
    f = skia.Font(face(w) if fam == "jost" else interface(), size)
    f.setSubpixel(True); f.setEdging(skia.Font.Edging.kAntiAlias); f.setHinting(skia.FontHinting.kNone)
    return f

@functools.lru_cache(8192)
def layout(s, size, w, track, fam="jost"):
    f = font(size, w, fam)
    g = f.textToGlyphs(s); ws = f.getWidths(g)
    # tabular figures so counters do not jitter
    dig = f.getWidths(f.textToGlyphs("0"))[0]
    xs, x = [], 0.0
    for ch, a in zip(s, ws):
        if ch.isdigit():
            xs.append(x + (dig - a) / 2); x += dig + track * size
        else:
            xs.append(x); x += a + track * size
    return g, xs, x - track * size

def tw(s, size, w=300, track=0.0): return layout(s, size, w, track)[2]

def text(c, s, x, y, size=28, w=300, col=INK, a=1.0, align="c", track=0.02, blur=0, fam="jost"):
    if a <= 0.003 or not s: return
    g, xs, width = layout(s, size, w, track, fam)
    x0 = x - width / 2 if align == "c" else x - width if align == "r" else x
    p = skia.Paint(AntiAlias=True, Color4f=C4(col, a))
    if blur > .3: p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur))
    b = skia.TextBlob.MakeFromPosTextH(s, [x0 + q for q in xs], y, font(size, w, fam))
    if b: c.drawTextBlob(b, 0, 0, p)

def reveal(c, s, x, y, t, t0, t1=1e9, size=28, w=300, col=INK, a=1.0, align="c", track=0.02,
           stag=0.022, dur=0.9, rise=0.28, fo=0.6):
    """Letter-by-letter rise and fade, with a common fade out."""
    if t < t0 or t > t1: return
    out = 1 - S(t, t1 - fo, t1)
    if out <= 0: return
    g, xs, width = layout(s, size, w, track)
    x0 = x - width / 2 if align == "c" else x - width if align == "r" else x
    if t > t0 + dur + stag * len(s):
        return text(c, s, x, y, size, w, col, a * out, align, track)
    f = font(size, w); p = skia.Paint(AntiAlias=True)
    for i, ch in enumerate(s):
        if ch == " ": continue
        k = outq(seg(t, t0 + i * stag, t0 + i * stag + dur))
        if k <= 0: continue
        p.setColor4f(C4(col, a * out * k))
        c.drawString(ch, x0 + xs[i], y + (1 - k) * size * rise, f, p)

def label(c, s, x, y, t, t0, t1=1e9, size=19, col=INK, a=.62, align="c", w=400, track=.22, **k):
    reveal(c, s.upper(), x, y, t, t0, t1, size=size, w=w, col=col, a=a, align=align, track=track, stag=.014, **k)

# --------------------------------------------------------------- primitives
def P(col=INK, a=1.0, w=0.0, cap=True, blur=0, shader=None, blend=None):
    p = skia.Paint(AntiAlias=True, Color4f=C4(col, a))
    if w:
        p.setStyle(skia.Paint.kStroke_Style); p.setStrokeWidth(w)
        if cap: p.setStrokeCap(skia.Paint.kRound_Cap); p.setStrokeJoin(skia.Paint.kRound_Join)
    if blur: p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur))
    if shader: p.setShader(shader)
    if blend: p.setBlendMode(blend)
    return p

ADD = skia.BlendMode.kPlus
SCREEN = skia.BlendMode.kScreen

def line(c, x0, y0, x1, y1, col=INK, a=1.0, w=1.6, k=1.0, dash=None, phase=0):
    if a <= 0.003 or k <= 0: return
    p = P(col, a, w)
    if dash: p.setPathEffect(skia.DashPathEffect.Make(list(dash), phase))
    c.drawLine(x0, y0, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, p)

def circle(c, x, y, r, col=INK, a=1.0, w=0, blur=0, dash=None, phase=0):
    if a <= 0.003 or r <= 0: return
    p = P(col, a, w, blur=blur)
    if dash: p.setPathEffect(skia.DashPathEffect.Make(list(dash), phase))
    c.drawCircle(x, y, r, p)

def arc(c, x, y, r, a0, sweep, col=INK, a=1.0, w=1.6, cap=True):
    if a <= 0.003 or abs(sweep) < .01: return
    c.drawArc(skia.Rect.MakeLTRB(x - r, y - r, x + r, y + r), a0, sweep, False, P(col, a, w, cap))

def glow(c, x, y, r, col=EMBER, a=1.0, core=0.0, blend=ADD):
    """Smooth radial falloff, additive."""
    if a <= 0.002 or r <= 0: return
    n = 9
    pos = [i / (n - 1) for i in range(n)]
    cols = [I32(col, a * (1 - q) ** 3.0) for q in pos]
    sh = skia.GradientShader.MakeRadial((x, y), r, [C4(col, a * (1 - q) ** 3.0).toColor() for q in pos], pos)
    c.drawCircle(x, y, r, P(shader=sh, blend=blend))

def rgrad(center, r, cols, pos=None):
    return skia.GradientShader.MakeRadial(center, r, [I32(*q) if len(q) == 2 else I32(q) for q in cols], pos)
def lgrad(p0, p1, cols, pos=None):
    return skia.GradientShader.MakeLinear([p0, p1], [I32(*q) if len(q) == 2 else I32(q) for q in cols], pos)

def poly(pts, close=False):
    path = skia.Path()
    path.addPoly([skia.Point(float(x), float(y)) for x, y in pts], close); return path

def smooth_path(pts, close=False):
    """Catmull-Rom through points."""
    n = len(pts); path = skia.Path(); path.moveTo(*map(float, pts[0]))
    g = (lambda i: pts[i % n]) if close else (lambda i: pts[min(n - 1, max(0, i))])
    for i in range(n if close else n - 1):
        p0, p1, p2, p3 = g(i - 1), g(i), g(i + 1), g(i + 2)
        path.cubicTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
                     p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1])
    if close: path.close()
    return path

def draw_on(c, path, k, col=INK, a=1.0, w=2.0, start=0.0, dash=None):
    """Trim-path stroke: draws the first k of the path."""
    if k <= 0 or a <= 0.003: return
    p = P(col, a, w)
    if k < .999 or start > 0:
        tr = skia.TrimPathEffect.Make(start, max(start + 1e-4, k))
        p.setPathEffect(tr)
        if dash:
            p.setPathEffect(skia.PathEffect.MakeCompose(skia.DashPathEffect.Make(list(dash), 0), tr))
    elif dash:
        p.setPathEffect(skia.DashPathEffect.Make(list(dash), 0))
    c.drawPath(path, p)

def dots(c, pts, r, col=INK, a=1.0):
    if len(pts) == 0 or a <= 0.003: return
    p = P(col, a, 2 * r)
    c.drawPoints(skia.Canvas.kPoints_PointMode, [skia.Point(float(x), float(y)) for x, y in pts], p)

class layer:
    """with layer(c, alpha): ...   composites a group with one opacity."""
    def __init__(s, c, a=1.0, blur=0, blend=None):
        s.c, s.a, s.blur, s.blend = c, a, blur, blend
    def __enter__(s):
        p = skia.Paint(); p.setAlphaf(clamp(s.a))
        if s.blur > .2: p.setImageFilter(skia.ImageFilters.Blur(s.blur, s.blur))
        if s.blend: p.setBlendMode(s.blend)
        s.c.saveLayer(None, p); return s.c
    def __exit__(s, *e): s.c.restore()

class xf:
    """with xf(c, x, y, scale, rot): transform group about (x,y)."""
    def __init__(s, c, x=0, y=0, sc=1.0, rot=0.0, sy=None, px=0, py=0):
        s.c, s.v = c, (x, y, sc, rot, sy if sy is not None else sc, px, py)
    def __enter__(s):
        x, y, sc, rot, sy, px, py = s.v
        s.c.save(); s.c.translate(x, y)
        if rot: s.c.rotate(rot)
        s.c.scale(sc, sy); s.c.translate(-px, -py); return s.c
    def __exit__(s, *e): s.c.restore()

def backdrop(c, lift=1.0, cx=.5, cy=.45, tint=(0.075, 0.082, 0.098)):
    """Near-black field with a barely visible lift in the middle."""
    c.drawPaint(P(BG))
    sh = rgrad((W * cx, H * cy), W * .62, [(tint, .95 * lift), (tint, .35 * lift), (tint, 0.0)], [0, .5, 1])
    c.drawPaint(P(shader=sh))

# --------------------------------------------------------------- silhouettes
def svg_path(d):
    from fontTools.svgLib.path import parse_path
    from fontTools.pens.basePen import BasePen
    out = skia.Path()
    class Pen(BasePen):
        def _moveTo(s, p): out.moveTo(*p)
        def _lineTo(s, p): out.lineTo(*p)
        def _curveToOne(s, a, b, p): out.cubicTo(*a, *b, *p)
        def _closePath(s): out.close()
        def _endPath(s): pass
    parse_path(d, Pen(None)); return out

@functools.lru_cache(None)
def silhouette(name):
    """Vector silhouette normalised to unit height, feet at y=0, centred on x=0."""
    import re
    from xml.etree import ElementTree as ET
    root = ET.parse(f"{ASSETS}/svg/{name}.svg").getroot()
    out = skia.Path()
    def tf(s):
        m = skia.Matrix()
        for fn, args in re.findall(r"(\w+)\(([^)]*)\)", s or ""):
            v = [float(q) for q in re.split(r"[ ,]+", args.strip())]
            if fn == "translate": n = skia.Matrix.Translate(v[0], v[1] if len(v) > 1 else 0)
            elif fn == "scale": n = skia.Matrix.Scale(v[0], v[1] if len(v) > 1 else v[0])
            elif fn == "matrix": n = skia.Matrix.MakeAll(v[0], v[2], v[4], v[1], v[3], v[5], 0, 0, 1)
            else: continue
            m = skia.Matrix.Concat(m, n)
        return m
    def walk(e, m):
        m = skia.Matrix.Concat(m, tf(e.get("transform")))
        if e.tag.endswith("path") and e.get("d"):
            p = svg_path(e.get("d"))
            p = skia.Path(p); p.transform(m); out.addPath(p)
        for ch in e: walk(ch, m)
    walk(root, skia.Matrix())
    b = out.computeTightBounds()
    s = 1 / b.height()
    out.transform(skia.Matrix.Concat(skia.Matrix.Scale(s, s), skia.Matrix.Translate(-(b.left() + b.width() / 2), -b.bottom())))
    return out

def sil(c, name, x, y, h, col, a=1.0, flip=False, shader=None, rot=0, blur=0):
    p = P(col, a, shader=shader, blur=blur / h if blur else 0)
    c.save(); c.translate(x, y)
    if rot: c.rotate(rot)
    c.scale(-h if flip else h, h); c.drawPath(silhouette(name), p); c.restore()

@functools.lru_cache(None)
def body_path():
    """Front-facing human outline, unit height, feet at y=0, centred on x=0."""
    half = [(.022, .888), (.027, .866), (.062, .846), (.108, .826), (.132, .790), (.141, .72), (.150, .63), (.163, .54), (.170, .475), (.171, .43), (.160, .405), (.149, .432), (.141, .50),
            (.121, .60), (.107, .69), (.099, .735), (.092, .68), (.084, .61), (.091, .54), (.099, .47), (.094, .37), (.079, .275), (.080, .21), (.061, .10), (.054, .05), (.074, .016), (.068, .002),
            (.030, .002), (.024, .04), (.025, .12), (.031, .22), (.026, .30), (.013, .41), (.0, .462)]
    pts = [(x, -y) for x, y in half] + [(-x, -y) for x, y in half[-2::-1]]
    p = smooth_path(pts, True); p.addOval(skia.Rect.MakeLTRB(-.047, -1.0, .047, -.872)); p.addRect(skia.Rect.MakeLTRB(-.023, -.90, .023, -.855)); return p
def human(c, x, y, h, col=INK, a=1.0, shader=None, w=0, blur=0):
    c.save(); c.translate(x, y); c.scale(h, h); p = P(col, a, w / h if w else 0, shader=shader, blur=blur / h if blur else 0)
    path = body_path() if not w else skia.Simplify(body_path()) or body_path(); c.drawPath(path, p); c.restore()

# --------------------------------------------------------------- figure rig
def _ik(ax, ay, bx, by, l1, l2, side):
    dx, dy = bx - ax, by - ay; d = min(l1 + l2 - 1e-3, max(1e-3, math.hypot(dx, dy)))
    a = math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)); th = math.atan2(dy, dx) + side * a
    return ax + l1 * math.cos(th), ay + l1 * math.sin(th)

def person(c, x, y, h, col=(0.05, .06, .07), a=1.0, pose="stand", ph=0.0, face=1, top=EMBER, cloak=False,
           lean=0.0, reach=0.0, hair=False, legs=None, skin=None, breath=0.0, h1_=None, h2_=None):
    """Minimal human figure. (x,y) is the ground point between the feet; h is standing height.
    top: colour of the shirt (None = same as body)."""
    if a <= 0.003: return
    c.save(); c.translate(x, y); c.scale(face * h, h)
    legs = legs or col; skin = skin or col; tc = top or col
    leg, arm = .245, .165
    def limb(pts, w0, w1, colr):
        for (p, q, wa) in zip(pts[:-1], pts[1:], np.linspace(w0, w1, len(pts) - 1)):
            c.drawLine(p[0], p[1], q[0], q[1], P(colr, a, float(wa)))
    hipy, tors = -.49, .315
    hx, hy = 0.0, hipy
    if pose == "walk":
        s = math.sin(ph); hy += .012 * abs(math.cos(ph))
        f1 = (.15 * s, -max(0, math.cos(ph)) * .055 - .012); f2 = (-.15 * s, -max(0, -math.cos(ph)) * .055 - .012)
        lean += .05; h1 = (-.13 * s + .02, .30); h2 = (.13 * s + .02, .30)
    elif pose == "sit":                       # on the ground, knees up
        hy = -.075; f1 = (.30, -.012); f2 = (.25, -.012); h1 = (.21, .14); h2 = (.18, .16); lean += .10
    elif pose == "curl":
        hy = -.075; f1 = (.21, -.012); f2 = (.18, -.012); h1 = (.17, .15); h2 = (.15, .17); lean += .30
    elif pose == "kneel":
        hy = -.26; f1 = (.13, -.012); f2 = (-.25, -.02); h1 = (.16, .27); h2 = (.13, .29); lean += .25
    elif pose == "drink":
        hy = -.24; f1 = (.02, -.012); f2 = (-.27, -.02); h1 = (.13, .20); h2 = (.10, .22); lean += .95
    elif pose == "hands":
        f1 = (.035, -.012); f2 = (-.035, -.012); h1 = (.25, -.02 - .10 * reach); h2 = (.23, .02 - .10 * reach)
    elif pose == "phone":
        f1 = (.035, -.012); f2 = (-.03, -.012); h1 = (.17, .10); h2 = (.03, .31); lean += .02
    elif pose == "lie":
        c.rotate(-90); c.translate(-.06, 0); hy = hipy; f1 = (.02, -.012); f2 = (-.02, -.012); h1 = (.05, .3); h2 = (.0, .3)
    else:
        f1 = (.035, -.012); f2 = (-.035, -.012); h1 = (.030, .322); h2 = (.0, .322)
    sh = (hx + math.sin(lean) * tors, hy - math.cos(lean) * tors)
    if pose == "sit" and reach: h1 = (.21 + .15 * reach, .14 - .02 * reach)
    if pose == "curl" and reach: h1 = (.17 + .15 * reach, .15)
    h1, h2 = h1_ or h1, h2_ or h2
    neck = (sh[0] + math.sin(lean * 1.15) * .055, sh[1] - math.cos(lean) * .055)
    hd = (neck[0] + math.sin(lean * 1.1 + .06) * .062, neck[1] - math.cos(lean) * .062)
    H1 = (sh[0] + h1[0], sh[1] + h1[1]); H2 = (sh[0] + h2[0], sh[1] + h2[1])
    # far limbs
    k2 = _ik(hx, hy, f2[0], f2[1], leg, leg, -1); e2 = _ik(sh[0], sh[1] + .02, H2[0], H2[1], arm, arm, 1)
    limb([(hx, hy), k2, f2], .078, .056, legs)
    c.drawLine(f2[0], f2[1], f2[0] + .045, f2[1], P(legs, a, .036))
    limb([(sh[0], sh[1] + .02), e2, H2], .052, .040, tc if not cloak else col)
    # torso
    if cloak:
        w0, w1 = .062, .125
        base = .22 if pose in ("stand", "walk", "hands") else .10
        q = skia.Path(); q.moveTo(sh[0] - w0, sh[1]); q.quadTo(sh[0], sh[1] - .045, sh[0] + w0, sh[1] + .005)
        q.quadTo(hx + w1 * .95, hy - .05, hx + w1, hy + base); q.lineTo(hx - w1 * 1.1, hy + base)
        q.quadTo(hx - w1 * 1.05, hy - .12, sh[0] - w0, sh[1]); q.close(); c.drawPath(q, P(col, a))
    q = skia.Path(); nx, ny = math.cos(lean), math.sin(lean)
    q.moveTo(sh[0] - .068 * nx, sh[1] - .068 * ny + .012); q.quadTo(sh[0], sh[1] - .05, sh[0] + .068 * nx, sh[1] + .068 * ny + .012)
    q.lineTo(hx + .058, hy + .015); q.quadTo(hx, hy + .055, hx - .058, hy + .015); q.close()
    p = P(tc if not cloak else col, a); c.drawPath(q, p)
    # near limbs
    k1 = _ik(hx, hy, f1[0], f1[1], leg, leg, -1); e1 = _ik(sh[0], sh[1] + .02, H1[0], H1[1], arm, arm, 1)
    limb([(hx, hy), k1, f1], .080, .058, legs)
    c.drawLine(f1[0], f1[1], f1[0] + .05, f1[1], P(legs, a, .036))
    limb([(sh[0], sh[1] + .02), e1, H1], .054, .042, tc if not cloak else col)
    c.drawCircle(H1[0], H1[1], .022, P(skin, a)); c.drawCircle(H2[0], H2[1], .021, P(skin, a))
    c.drawLine(neck[0], neck[1], sh[0], sh[1], P(skin, a, .045))
    c.drawOval(skia.Rect.MakeLTRB(hd[0] - .047, hd[1] - .060, hd[0] + .047, hd[1] + .058), P(skin, a))
    if hair:
        q = skia.Path(); q.moveTo(hd[0] + .03, hd[1] - .062); q.quadTo(hd[0] - .085, hd[1] - .06, hd[0] - .072, hd[1] + .10)
        q.quadTo(hd[0] - .03, hd[1] + .12, hd[0] - .015, hd[1] + .02); q.close(); c.drawPath(q, P(col, a))
    m = c.getTotalMatrix(); hand = m.mapXY(H1[0], H1[1]) if hasattr(m, "mapXY") else None
    c.restore()
    return hand

# ------------------------------------------------------------- film finish
_rng = np.random.default_rng(5)
_GRAIN = None
def _grain(w, h):
    global _GRAIN
    if _GRAIN is None or _GRAIN.shape[1:] != (h + 64, w + 64):
        g = []
        for i in range(6):
            n = _rng.normal(0, 1, (h + 64, w + 64)).astype(np.float32)
            n = cv2.GaussianBlur(n, (0, 0), .75 * w / 1920 + .05); n /= n.std(); g.append(n)
        _GRAIN = np.stack(g)
    return _GRAIN

@nb.njit(fastmath=True, cache=True)
def _finish(src, bloom, grain, vig, out, gox, goy, gamt):
    h, w = out.shape[0], out.shape[1]
    for y in range(h):
        for x in range(w):
            g = grain[y + goy, x + gox]
            v = vig[y, x]
            r = src[y, x, 0] + bloom[y, x, 0]; gg = src[y, x, 1] + bloom[y, x, 1]; b = src[y, x, 2] + bloom[y, x, 2]
            r *= v; gg *= v; b *= v
            l = .3 * r + .59 * gg + .11 * b
            k = gamt * (1.0 - .55 * min(1.0, l)) * (0.55 + min(1.0, l * 6.0) * .45) * g
            for i in range(3):
                q = (r if i == 0 else gg if i == 1 else b) + k
                # soft shoulder above .85
                if q > .85: q = .85 + (1 - math.exp(-(q - .85) / .15)) * .15
                q = q * 255.0 + .5
                out[y, x, i] = 0 if q < 0 else 255 if q > 255 else int(q)

_VIG = {}
def finish(arr16, frame, bloom=.6, grain=.0085, vig=.30, thr=.94):
    h, w = arr16.shape[:2]
    src = arr16 if arr16.dtype == np.float32 else arr16.astype(np.float32)
    small = cv2.resize(src, (w // 4, h // 4), interpolation=cv2.INTER_AREA)[..., :3]
    lum = small.max(axis=2, keepdims=True)
    hot = small * np.clip((lum - thr) / .06, 0, 1.6) * .8
    b1 = cv2.GaussianBlur(hot, (0, 0), w / 4 * .006)
    tiny = cv2.resize(hot, (w // 16, h // 16), interpolation=cv2.INTER_AREA)
    b2 = cv2.GaussianBlur(tiny, (0, 0), w / 16 * .028)
    b = b1 * .45 + cv2.resize(b2, (w // 4, h // 4), interpolation=cv2.INTER_LINEAR) * .75
    b = cv2.resize(b, (w, h), interpolation=cv2.INTER_LINEAR) * bloom
    key = (w, h, vig)
    if key not in _VIG:
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        d = ((xx / w - .5) ** 2 * 1.15 + (yy / h - .5) ** 2 * 1.35)
        _VIG[key] = np.clip(1 - vig * (d / .5) ** 1.25, 0, 1).astype(np.float32)
    g = _grain(w, h); r = np.random.default_rng(frame * 7919 + 13)
    out = np.empty((h, w, 3), np.uint8)
    _finish(src, b, g[frame % 6], _VIG[key], out, int(r.integers(0, 60)), int(r.integers(0, 60)), grain)
    return out

_OUT = [1.0]
def OUT(): return _OUT[0]
class Canvas:
    def __init__(s, w, h):
        s.w, s.h = w, h; _OUT[0] = w / W
        s.surf = skia.Surface.MakeRaster(skia.ImageInfo.Make(w, h, skia.kRGBA_F16_ColorType, skia.kPremul_AlphaType))
        s.c = s.surf.getCanvas()
        s.buf = np.zeros((h, w, 4), np.float32); s.info = skia.ImageInfo.Make(w, h, skia.kRGBA_F32_ColorType, skia.kPremul_AlphaType)
    @property
    def arr(s):
        """The current picture as 32-bit floats (Skia converts much faster than numpy)."""
        s.surf.readPixels(s.info, s.buf, s.w * 16, 0, 0); return s.buf
    def begin(s):
        s.c.restoreToCount(1); s.c.resetMatrix(); s.c.clear(skia.Color4f(0, 0, 0, 1)); s.c.save(); s.c.scale(s.w / W, s.h / H); return s.c

_KEEP = []
def np_image(rgba):
    """float32/uint8 HxWx4 -> skia image (premultiplied)."""
    if rgba.dtype == np.uint8:
        return skia.Image.fromarray(rgba, colorType=skia.kRGBA_8888_ColorType)
    a = rgba.astype(np.float16)
    info = skia.ImageInfo.Make(a.shape[1], a.shape[0], skia.kRGBA_F16_ColorType, skia.kPremul_AlphaType)
    a = np.ascontiguousarray(a); d = skia.Data.MakeWithoutCopy(a)
    im = skia.Image.MakeRasterData(info, d, a.shape[1] * 8); _KEEP.append((im, d, a))
    if len(_KEEP) > 40: _KEEP.pop(0)
    return im
LIN = skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear)
