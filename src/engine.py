"""Core drawing engine: 16-bit float Skia canvas, typography, easing, figure rig, film finish."""
import math, os, functools
import numpy as np, skia, cv2, numba as nb

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")
from film import SIZE
W, H = SIZE                            # logical canvas; output scale is applied on top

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
    """The outline of a real body seen from the front, arms a little away from the sides; unit height, feet at y=0."""
    R, root = _B.built("bare", **_POSES["front"]); X, P_ = _B.skin(R, "bare", root); X[:, 1] -= X[:, 1].min(); hh = X[:, 1].max(); C, G, ox, oy = _B.render(X / hh, "bare", 0.0, 1400); m = cv2.GaussianBlur((C[..., 1:].sum(-1) > .5).astype(np.float32), (0, 0), 1.6)
    p = skia.Path(); cs, hi = cv2.findContours((m > .5).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    for q in cs:
        if len(q) < 60: continue
        q = q[:, 0].astype(float); q = np.stack([np.convolve(np.r_[q[-4:, k], q[:, k], q[:4, k]], np.ones(9) / 9, "valid") for k in (0, 1)], 1)[::3]; pts = [((x + .5 - ox) / 1400, (y + .5 - oy) / 1400) for x, y in q]; p.addPoly([skia.Point(*v) for v in pts], True)
    p.setFillType(skia.PathFillType.kEvenOdd); return p
def body_joints():
    """Where the joints of that outline are, in the same units."""
    R, root = _B.built("bare", **_POSES["front"]); X, J = _B.skin(R, "bare", root); lo = X[:, 1].min(); hh = X[:, 1].max() - lo; return {n: (J[k, 0] / hh, -(J[k, 1] - lo) / hh) for n, k in _B.ix.items()}
@functools.lru_cache(None)
def body_path_plain():
    """Front-facing human outline, unit height, feet at y=0, centred on x=0."""
    half = [(.022, .888), (.027, .866), (.062, .846), (.108, .826), (.132, .790), (.141, .72), (.150, .63), (.163, .54), (.170, .475), (.171, .43), (.160, .405), (.149, .432), (.141, .50),
            (.121, .60), (.107, .69), (.099, .735), (.092, .68), (.084, .61), (.091, .54), (.099, .47), (.094, .37), (.079, .275), (.080, .21), (.061, .10), (.054, .05), (.074, .016), (.068, .002),
            (.030, .002), (.024, .04), (.025, .12), (.031, .22), (.026, .30), (.013, .41), (.0, .462)]
    pts = [(x, -y) for x, y in half] + [(-x, -y) for x, y in half[-2::-1]]
    p = smooth_path(pts, True); p.addOval(skia.Rect.MakeLTRB(-.047, -1.0, .047, -.872)); p.addRect(skia.Rect.MakeLTRB(-.023, -.90, .023, -.855)); return p
def human(c, x, y, h, col=INK, a=1.0, shader=None, w=0, blur=0):
    c.save(); c.translate(x, y); c.scale(h, h); p = P(col, a, w / h if w else 0, shader=shader, blur=blur / h if blur else 0)
    path = body_path() if not w else skia.Simplify(body_path()) or body_path(); c.drawPath(path, p); c.restore()

# --------------------------------------------------------------- people
import body as _B
CLOCK = [0.0]                                  # film time, set for every frame, so standing people keep breathing and shifting
def arrive(x1, t, t1, v, h, e=.9):
    """Someone walks at v pixels a second and comes to rest at x1 at time t1. -> position, and the keywords for person()"""
    x = x1 if t >= t1 else x1 - v * (t1 - t) ** 2 / (2 * e) if t > t1 - e else x1 - v * e / 2 - v * (t1 - e - t); return x, dict(pose="walk", ph=gait(x - x1, h) + .6, pose2="stand", k2=smooth(seg(t, t1 - e * .8, t1 + .25)))
def gait(dist, h, name="walk"): return dist * 2 * math.pi / (float(_B.MV[name + "_stride"]) / 1.69 * h)      # walk phase that matches the distance covered (pixels), so feet do not slide
_POSES = dict(
    sit=dict(hip=(0, .125, 0), pelvis=-.42, spine=.62, neck=.12, head=-.05, feet=((.11, .085, .60), (-.13, .085, .52)), knees=((.18, 1, .3), (-.2, 1, .3)), wrists=((.10, .46, .50), (-.12, .47, .40)), elbows=((.9, -.4, -.2), (-.9, -.4, -.2)), curl=.6),
    curl=dict(hip=(0, .125, 0), pelvis=-.05, spine=.95, neck=.35, head=.25, feet=((.08, .085, .42), (-.08, .085, .38)), knees=((.05, 1, .35), (-.05, 1, .35)), wrists=((-.03, .24, .50), (.04, .28, .47)), elbows=((1, -.1, .2), (-1, -.1, .2)), shrug=.12),
    kneel=dict(hip=(0, .50, 0), pelvis=.18, spine=.34, neck=.15, head=.1, feet=((.12, .085, .34), (-.11, .165, -.36)), knees=((.1, .3, 1), (-.1, -1, .30)), toes=(0, 1.20), tuck=(0, -1.1), wrists=((.10, .60, .62), (-.12, .56, .56)), elbows=((.5, -1, -.3), (-.5, -1, -.3))),
    drink=dict(hip=(0, .46, 0), pelvis=1.05, spine=.72, neck=-.10, head=-.35, feet=((.13, .085, .30), (-.12, .165, -.40)), knees=((.35, .6, 1), (-.1, -1, .25)), toes=(0, 1.2), tuck=(0, -1.1), wrists=((.10, .10, .86), (-.09, .115, .88)), elbows=((.8, .2, -.6), (-.8, .2, -.6)), curl=.35),
    hands=dict(hip=(0, .925, 0), pelvis=.02, spine=.06, neck=.08, head=.08, feet=((.09, .085, .06), (-.10, .085, -.06)), wrists=((.12, 1.06, .40), (-.14, 1.05, .38)), elbows=((.4, -1, -.4), (-.4, -1, -.4)), level=.12, curl=.30),
    front=dict(hip=(0, .925, 0), spine=.02, feet=((.080, .085, 0), (-.080, .085, 0)), toes=(0, 0), wrists=((.245, .845, .04), (-.245, .845, .04)), elbows=((.7, .1, -1), (-.7, .1, -1)), palm=(.15, .15), curl=.42),
    bedreach=dict(hip=(0, .925, 0), spine=.10, neck=.12, head=.10, feet=((.080, .085, 0), (-.080, .085, 0)), toes=(0, 0), wrists=((.245, .845, .04), (-.10, 1.23, .31)), elbows=((.7, .1, -1), (-.6, -1, -.2)), curl=.25),
    wave1=dict(hip=(0, .925, 0), spine=.02, feet=((.080, .085, 0), (-.080, .085, 0)), toes=(0, 0), wrists=((.245, .845, .04), (-.41, 1.62, .16)), elbows=((.7, .1, -1), (-1, -.7, -.1)), curl=.12),
    wave2=dict(hip=(0, .925, 0), spine=.02, feet=((.080, .085, 0), (-.080, .085, 0)), toes=(0, 0), wrists=((.245, .845, .04), (-.58, 1.56, .14)), elbows=((.7, .1, -1), (-1, -.7, -.1)), curl=.12))
_SH = dict(sit=(-.075, .10), curl=(-.075, .30), kneel=(-.26, .25), drink=(-.24, .95), hands=(-.49, 0.), bedreach=(-.49, 0.), front=(-.49, 0.), stand=(-.49, 0.), walk=(-.49, .05))      # hip height and lean that hand positions in the scenes refer to
_UP = [_B.ix[n] for n in ("LowerBack", "Spine", "Spine1", "Neck", "Neck1", "Head", "LeftShoulder", "RightShoulder", "LeftArm", "LeftForeArm", "RightArm", "RightForeArm", "LeftHand", "RightHand")]
def _pose(who, pose, ph, lean, h1_, h2_, reach, gait_, seed):
    """-> joint rotations and the height of the hips (None: standing)"""
    HH = float(_B.D[who + "_H"]); u = float(_B.D[who + "_u"]); J0 = _B.D[who + "_J"][0].astype(float)
    if pose in _POSES:
        kw = dict(_POSES[pose])
        if pose == "hands": h1_, h2_ = h1_ or (.25, -.02 - .10 * reach), h2_ or (.23, .02 - .10 * reach)
        if h1_ or h2_:
            hy, ln = _SH[pose]; sx, sy = math.sin(ln + lean) * .315, hy - math.cos(ln + lean) * .315; w = list(kw["wrists"])
            for k, q in ((0, h1_), (1, h2_)):
                if q: w[k] = (w[k][0], -(sy + q[1]) * HH / u - .045, (sx + q[0]) * HH / u - .085); kw["level"] = .10; kw["curl"] = .30      # the open palm lies just under the thing it holds
            kw["wrists"] = tuple(w)
        if lean: kw["spine"] = kw.get("spine", 0) + lean
        return _B.built(who, **kw)
    if pose.startswith("walk"): R = _B.walk(gait_ if pose == "walk" else pose, ph)
    elif pose in _B.MV: R = _B.clip(pose, CLOCK[0] + seed)
    else: R = _B.clip("rest", CLOCK[0] * .8 + seed)
    if lean: M = _B.rx(lean); R = R.copy(); R[_UP] = M @ R[_UP]
    return _B.hands(R, .55, who), J0

class _Unseen(dict):
    """The joints of a figure too faint to draw, worked out only if a scene asks for one (on the first frame of a fade, say)."""
    def __init__(s, args): super().__init__(); s.args = args
    def __missing__(s, joint):
        off = skia.Surface(4, 4).getCanvas(); off.setMatrix(s.args["c"].getTotalMatrix()); s.update(person(**{**s.args, "c": off, "a": 1.0})); return dict.__getitem__(s, joint)
def person(c, x, y, h, col=(0.05, .06, .07), a=1.0, pose="stand", ph=0.0, face=1, top=EMBER, cloak=False,
           lean=0.0, reach=0.0, hair=False, legs=None, skin=None, breath=0.0, h1_=None, h2_=None, who=None, turn=None, gait_=None, pose2=None, k2=0.0, light=None, form=.55, seed=None, hem=None, rim=None, gaze=None, hairc=None):
    """A real human figure. (x, y) is the ground point under the hips; h is standing height. top: colour of the jacket (None: same as the body).
    turn: radians turned away from pure profile (positive shows the back). pose2/k2: blend towards a second pose. light=(x, y, reach, strength): fire.
    rim=(colour, strength): light from behind along every edge. gaze: lifts the head. Returns where the joints are, so things can be held and worn."""
    if a <= 0.003: return _Unseen(dict(locals()))
    who = who or ("woman" if cloak and hair else "man" if cloak else "you"); robe = cloak; HH = float(_B.D[who + "_H"]); seed = (abs(hash((round(h), who))) % 97) * .31 if seed is None else seed
    dflt = lambda p: (-.12 if p == "walk" else (.75 if who == "you" and p not in _POSES else -.18 if p in _POSES else -.25 + .5 * ((seed * 7.3) % 1)))
    R, root = _pose(who, pose, ph, lean, h1_, h2_, reach, gait_ or ("walk_old" if who == "elder" else "walk"), seed); tn = dflt(pose) if turn is None else turn
    if pose2 and k2 > 0: R2, r2 = _pose(who, pose2, ph, lean, h1_ if pose2 in _POSES else None, h2_ if pose2 in _POSES else None, reach, "walk", seed); R = _B.blend(R, R2, k2); root = root * (1 - k2) + r2 * k2; tn = lerp(tn, dflt(pose2) if turn is None else turn, k2)
    gz = gaze if gaze is not None else .20 if who == "child" and pose not in _POSES else .06
    if gz: R = R.copy(); R[_B.ix["Neck1"]] = R[_B.ix["Neck1"]] @ _B.rx(-gz * .4); R[_B.ix["Head"]] = R[_B.ix["Head"]] @ _B.rx(-gz)
    m = c.getTotalMatrix(); sx, sy = m.getScaleX(), m.getScaleY(); plain = abs(m.getSkewX()) + abs(m.getSkewY()) < 1e-6 and sx > 0 and abs(sx - sy) < 1e-3 * sx
    s = sx if plain else max(math.hypot(sx, m.getSkewY()), math.hypot(sy, m.getSkewX()), .3); px = h * s / HH; X, JP = _B.skin(R, who, root, hem if hem is not None else {"kneel": .60, "drink": .60, "sit": .82, "curl": .82}.get(pose, 1.0)); lo = X[:, 1].min(); X[:, 1] -= lo; X[:, 2] -= root[2]; JP = JP - [0, lo, root[2]]; yaw = face * (math.pi / 2 + tn)
    if plain: q = m.mapXY(x, y); fx, fy = q.x() - math.floor(q.x()), q.y() - math.floor(q.y())
    else: fx = fy = 0.0
    M = _B.ry(yaw); X = X @ M.T; JP = JP @ M.T; X[:, 0] += fx / px; X[:, 1] -= fy / px; C, G, ox, oy = _B.render(X, who, 0.0, px)
    legs, skin, tc = legs or col, skin or col, top or col; cols = {_B.LEGS: legs, _B.TOP: tc, _B.SKIN: skin, _B.HAIR: hairc or mix(col, (0, 0, 0), .25), _B.SHOES: mix(legs, (0, 0, 0), .15), _B.ROBE: tc}
    hh, ww = C.shape[:2]; im = np.zeros((hh, ww, 4), np.float32); al = np.minimum(1, C[..., 1:].sum(-1))
    if light: ly, lx = np.mgrid[0:hh, 0:ww].astype(np.float32); dx = (light[0] - x) * s + ox - lx; dy = (light[1] - y) * s + oy - ly; d = np.sqrt(dx * dx + dy * dy) + 1e-3; fall = light[3] / (1 + (d / (light[2] * s * .42)) ** 2); dx /= d; dy /= -d
    for r, cl in cols.items():
        cv_ = C[..., r]
        if not cv_.any(): continue
        gx, gy = G[..., r, 0], G[..., r, 1]; fm = form * (.12 if r in (_B.SKIN, _B.HAIR) else 1); L = cv_ * (1 - .30 * fm) + fm * (gy * .75 - gx * .30); L = np.maximum(L, 0)
        for k in range(3): im[..., k] += L * cl[k]
        if light:
            alb = {_B.HAIR: .45, _B.SHOES: .6, _B.SKIN: 1.1}.get(r, .85); lam = np.maximum(0, gx * dx + gy * dy + .10 * cv_) ** 1.35 * fall * alb
            warm = (1.0, .50, .20) if not (top and r == _B.TOP) else (1.0, .40, .13)
            for k in range(3): im[..., k] += lam * warm[k]
        if rim:
            if r == min(cols): n_ = max(3, int(px * .012)) | 1; edge = al - cv2.erode(cv2.GaussianBlur(np.pad(al, 4), (0, 0), .8), np.ones((n_, n_), np.uint8), borderValue=0)[4:-4, 4:-4]; edge = np.clip(cv2.GaussianBlur(edge, (0, 0), n_ * .35), 0, 1)
            e = np.minimum(1, np.sqrt(gx * gx + gy * gy) / np.maximum(cv_, 1e-3)); e = cv_ * np.maximum(0, (e - .72) / .28) ** 1.6 * rim[1] * edge
            for k in range(3): im[..., k] += e * rim[0][k]
    im[..., 3] = al; np.minimum(im[..., :3], al[..., None], out=im[..., :3]); im *= a; img = np_image(im)
    c.save()
    if plain: c.resetMatrix(); c.drawImage(img, math.floor(q.x()) - ox, math.floor(q.y()) - oy)
    else: c.translate(x, y); c.scale(1 / s, 1 / s); c.drawImageRect(img, skia.Rect.MakeXYWH(-ox, -oy, ww, hh), LIN)
    c.restore(); q_ = h / HH; return {n: (x + JP[i, 0] * q_, y - JP[i, 1] * q_) for n, i in _B.ix.items()}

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
def finish(arr16, frame, bloom=.6, grain=.0045, vig=.30, thr=.94):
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
