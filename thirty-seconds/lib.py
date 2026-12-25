"""Drawing toolkit for THIRTY SECONDS.

Everything is authored in a 1920x1080 space and rasterised by Skia. Colour is
semantic throughout the film: amber is now, cyan is thirty seconds from now,
coral is where the two disagree.
"""
import math, os, random
from functools import lru_cache
import numpy as np
import skia

W, H = 1920, 1080
HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.join(HERE, "fonts")

# ------------------------------------------------------------------ palette
INK, NAVY, INDIGO, SLATE = "#0B1022", "#141B36", "#232A55", "#3A4478"
VIOLET, MAUVE, ROSE = "#5A4E8C", "#8A6BA0", "#C98BA6"
AMBER, WARM, EMBER = "#F4B25C", "#FFD9A3", "#E8824A"
CYAN, TEAL, DEEP = "#86E6E8", "#2F929C", "#174A5C"
CORAL, BONE, GREY = "#F0685E", "#F3EBDD", "#8D93B5"
BLACK = "#05070F"

@lru_cache(4096)
def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

def col(h, a=1.0):
    if isinstance(h, int):
        return skia.ColorSetA(h, int(skia.ColorGetA(h) * clamp(a)))
    r, g, b = rgb(h)
    return skia.ColorSetARGB(int(255 * clamp(a)), r, g, b)

@lru_cache(8192)
def _mix(a, b, k):
    A, B = rgb(a), rgb(b)
    return "#%02X%02X%02X" % tuple(int(round(x + (y - x) * k)) for x, y in zip(A, B))

def mix(a, b, k):
    return _mix(a, b, round(clamp(k), 3))

# ------------------------------------------------------------------ time
def clamp(x, a=0.0, b=1.0): return a if x < a else b if x > b else x
def lerp(a, b, k): return a + (b - a) * k
def prog(t, a, b): return clamp((t - a) / (b - a)) if b != a else float(t >= a)
def smooth(k): k = clamp(k); return k * k * (3 - 2 * k)
def ease(t, a=0.0, b=1.0): return smooth(prog(t, a, b))
def ease5(t, a=0.0, b=1.0):
    k = prog(t, a, b); return k * k * k * (k * (6 * k - 15) + 10)
def eout(t, a=0.0, b=1.0): return 1 - (1 - prog(t, a, b)) ** 3
def ein(t, a=0.0, b=1.0): return prog(t, a, b) ** 3
def back(t, a=0.0, b=1.0, s=1.4):
    k = prog(t, a, b) - 1; return k * k * ((s + 1) * k + s) + 1
def bump(t, a, b, fade=0.5):
    """0 -> 1 -> 0 envelope between a and b."""
    return ease(t, a, a + fade) * (1 - ease(t, b - fade, b))
def wob(t, seed=0.0, f=1.0):
    """slow organic wobble in [-1, 1]."""
    return (math.sin(t * f * 1.0 + seed * 7.1) + math.sin(t * f * 1.73 + seed * 3.3) * .6
            + math.sin(t * f * 0.41 + seed * 11.7) * .8) / 2.4

# ------------------------------------------------------------------ paint
def fill(color, a=1.0, blend=None):
    p = skia.Paint(AntiAlias=True, Color=col(color, a))
    if blend: p.setBlendMode(blend)
    return p

ADD, SCREEN, MULT = skia.BlendMode.kPlus, skia.BlendMode.kScreen, skia.BlendMode.kMultiply
SOFT = skia.BlendMode.kSoftLight

def stroke(color, w=2.0, a=1.0, cap=True, dash=None, blend=None):
    p = skia.Paint(AntiAlias=True, Color=col(color, a), Style=skia.Paint.kStroke_Style, StrokeWidth=w)
    p.setStrokeJoin(skia.Paint.kRound_Join)
    if cap: p.setStrokeCap(skia.Paint.kRound_Cap)
    if dash: p.setPathEffect(skia.DashPathEffect.Make(list(dash[:2]), dash[2] if len(dash) > 2 else 0))
    if blend: p.setBlendMode(blend)
    return p

def lin(x0, y0, x1, y1, stops, blend=None, a=1.0):
    """linear gradient paint; stops = [(pos, color, alpha)]"""
    p = skia.Paint(AntiAlias=True)
    p.setShader(skia.GradientShader.MakeLinear(
        [skia.Point(x0, y0), skia.Point(x1, y1)],
        [col(s[1], (s[2] if len(s) > 2 else 1) * a) for s in stops], [s[0] for s in stops]))
    p.setDither(True)
    if blend: p.setBlendMode(blend)
    return p

def rad(x, y, r, stops, blend=None, a=1.0):
    p = skia.Paint(AntiAlias=True)
    p.setShader(skia.GradientShader.MakeRadial(
        skia.Point(x, y), max(r, .01),
        [col(s[1], (s[2] if len(s) > 2 else 1) * a) for s in stops], [s[0] for s in stops]))
    p.setDither(True)
    if blend: p.setBlendMode(blend)
    return p

def sky(c, stops, x0=0, y0=0, x1=0, y1=H):
    c.drawRect(skia.Rect.MakeLTRB(-900, -900, W + 900, H + 900), lin(x0, y0, x1, y1, stops))

def wash(c, color, a):
    if a > .002: c.drawRect(skia.Rect.MakeLTRB(-900, -900, W + 900, H + 900), fill(color, a))

def glow(c, x, y, r, color, a=1.0, blend=ADD, sy=1.0):
    if a <= .003 or r <= 0: return
    p = rad(0, 0, r, [(0, color, a), (.18, color, a * .56), (.42, color, a * .2), (.7, color, a * .05), (1, color, 0)], blend)
    c.save(); c.translate(x, y); c.scale(1, sy); c.drawCircle(0, 0, r, p); c.restore()

# ------------------------------------------------------------------ shapes
def circ(c, x, y, r, color, a=1.0, blend=None):
    if r > 0 and a > .003: c.drawCircle(x, y, r, fill(color, a, blend) if isinstance(color, (str, int)) else color)

def rect(c, x, y, w, h, color, a=1.0, r=0.0, blend=None):
    p = fill(color, a, blend) if isinstance(color, (str, int)) else color
    if r: c.drawRoundRect(skia.Rect.MakeXYWH(x, y, w, h), r, r, p)
    else: c.drawRect(skia.Rect.MakeXYWH(x, y, w, h), p)

def line(c, x0, y0, x1, y1, color, w=2.0, a=1.0, dash=None, blend=None):
    if a > .003: c.drawLine(x0, y0, x1, y1, stroke(color, w, a, dash=dash, blend=blend))

def path(*cmds, close=False):
    """path('M',x,y,'L',x,y,'C',x1,y1,x2,y2,x,y,'Q',...)"""
    p = skia.Path(); i = 0; cmds = list(cmds)
    while i < len(cmds):
        k = cmds[i]
        if k == 'M': p.moveTo(*cmds[i + 1:i + 3]); i += 3
        elif k == 'L': p.lineTo(*cmds[i + 1:i + 3]); i += 3
        elif k == 'C': p.cubicTo(*cmds[i + 1:i + 7]); i += 7
        elif k == 'Q': p.quadTo(*cmds[i + 1:i + 5]); i += 5
        elif k == 'Z': p.close(); i += 1
        else: raise ValueError(k)
    if close: p.close()
    return p

def poly(pts, close=True):
    p = skia.Path(); p.addPoly([skia.Point(float(x), float(y)) for x, y in pts], close); return p

def curve(pts, close=False):
    """Catmull-Rom through points."""
    p = skia.Path(); n = len(pts); p.moveTo(*pts[0])
    rng = range(n if close else n - 1)
    for i in rng:
        g = (lambda j: pts[j % n]) if close else (lambda j: pts[max(0, min(n - 1, j))])
        a, b, d, e = g(i - 1), g(i), g(i + 1), g(i + 2)
        p.cubicTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6,
                  d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1])
    if close: p.close()
    return p

def partial(p, k0, k1=None):
    """trimmed copy of a path; partial(p, k) draws the first k of it."""
    if k1 is None: k0, k1 = 0.0, k0
    m = skia.PathMeasure(p, False); L = m.getLength(); out = skia.Path()
    m.getSegment(clamp(k0) * L, clamp(k1) * L, out, True); return out

def along(p, k):
    m = skia.PathMeasure(p, False); pos, tan = m.getPosTan(clamp(k) * m.getLength())
    return pos.x(), pos.y(), math.atan2(tan.y(), tan.x())

class layer:
    """with layer(c, alpha, blend=None, blur=0): ... composited as one."""
    def __init__(s, c, a=1.0, blend=None, blur=0, tint=None):
        s.c, p = c, skia.Paint(AntiAlias=True)
        p.setAlphaf(clamp(a))
        if blend: p.setBlendMode(blend)
        if blur: p.setImageFilter(skia.ImageFilters.Blur(blur, blur))
        if tint:
            r, g, b = [v / 255 for v in rgb(tint)]
            L = (.35, .45, .2)
            p.setColorFilter(skia.ColorFilters.Matrix([
                L[0] * r, L[1] * r, L[2] * r, 0, r * .10, L[0] * g, L[1] * g, L[2] * g, 0, g * .10,
                L[0] * b, L[1] * b, L[2] * b, 0, b * .10, 0, 0, 0, 1, 0]))
        s.p = p
    def __enter__(s): s.c.saveLayer(None, s.p); return s.c
    def __exit__(s, *a): s.c.restore()

class at:
    """with at(c, x, y, scale, rot): local transform"""
    def __init__(s, c, x=0, y=0, k=1.0, rot=0.0, ky=None):
        s.c, s.v = c, (x, y, k, rot, k if ky is None else ky)
    def __enter__(s):
        x, y, k, r, ky = s.v; s.c.save(); s.c.translate(x, y)
        if r: s.c.rotate(math.degrees(r))
        s.c.scale(k, ky); return s.c
    def __exit__(s, *a): s.c.restore()

class clip:
    def __init__(s, c, shape): s.c, s.s = c, shape
    def __enter__(s):
        s.c.save()
        if isinstance(s.s, skia.Path): s.c.clipPath(s.s, doAntiAlias=True)
        else: s.c.clipRect(s.s, doAntiAlias=True)
        return s.c
    def __exit__(s, *a): s.c.restore()

def camera(c, cx, cy, z=1.0, rot=0.0):
    """look at (cx,cy) with zoom z; call inside save/restore."""
    c.translate(W / 2, H / 2); c.rotate(math.degrees(rot)); c.scale(z, z); c.translate(-cx, -cy)

# ------------------------------------------------------------------ type
@lru_cache(64)
def _face(name, wght):
    return skia.Typeface.MakeFromFile(os.path.join(FONTS, f"{name}-{wght}.ttf"))

@lru_cache(256)
def font(name, size, wght=300):
    f = skia.Font(_face(name, wght), size); f.setSubpixel(True)
    f.setEdging(skia.Font.Edging.kAntiAlias); f.setHinting(skia.FontHinting.kNone); return f

def text(c, s, x, y, size=40, color=BONE, a=1.0, face="Jost", wght=300, align="c", track=0.0, blend=None):
    """single line; track is letter-spacing in em."""
    if a <= .003: return 0
    f = font(face, size, wght); ws = f.getWidths(f.textToGlyphs(s)); sp = track * size
    total = sum(ws) + sp * (len(s) - 1)
    x0 = x - (total / 2 if align == "c" else total if align == "r" else 0); p = fill(color, a, blend)
    if not track: c.drawString(s, x0, y, f, p)
    else:
        for ch, w in zip(s, ws): c.drawString(ch, x0, y, f, p); x0 += w + sp
    return total

def hand(c, s, x, y, size=52, color=INK, a=1.0, k=1.0, align="l", wght=500):
    """handwriting, revealed left to right by k."""
    if k <= 0: return
    f = font("Caveat", size, wght); w = f.measureText(s)
    x0 = x - (w / 2 if align == "c" else 0)
    c.save()
    if k < 1: c.clipRect(skia.Rect.MakeLTRB(x0 - 10, y - size * 1.1, x0 + w * k + 2, y + size * .6), doAntiAlias=True)
    c.drawString(s, x0, y, f, fill(color, a)); c.restore()
    return w

# ------------------------------------------------------------------ motif: thirty ticks
def ring(c, x, y, r, lit=30.0, color=AMBER, a=1.0, dim=.16, w=None, n=30, L=None, rot=0.0, gl=0.0):
    """The film's clock: thirty ticks; `lit` of them remain, going out clockwise."""
    if a <= .003: return
    w = w or max(1.6, r * .022); L = L or r * .13
    if gl: glow(c, x, y, r * 1.7, color, gl * a)
    gone = n - lit
    for i in range(n):
        on = clamp(i + 1 - gone)
        th = -math.pi / 2 + (i + .5) * 2 * math.pi / n + rot
        cs, sn = math.cos(th), math.sin(th); aa = a * lerp(dim, 1, on)
        e = L * lerp(.55, 1, on)
        c.drawLine(x + cs * (r - e / 2), y + sn * (r - e / 2), x + cs * (r + e / 2), y + sn * (r + e / 2),
                   stroke(color, w, aa))

# ------------------------------------------------------------------ atmosphere
@lru_cache(32)
def _pts(seed, n):
    return np.random.default_rng(seed).random((n, 4))

def stars(c, t, n=260, seed=1, a=1.0, y1=H, color=BONE, tw=1.0, x0=0, x1=W, big=1.0):
    P = _pts(seed, n)
    for i, (u, v, s, q) in enumerate(P):
        b = (.25 + .75 * q) * (1 - .45 * tw * (.5 + .5 * math.sin(t * (0.6 + 1.3 * s) + q * 40)))
        circ(c, x0 + u * (x1 - x0), v * y1, (.6 + 1.5 * s ** 4) * big, color, a * b)

def motes(c, t, n=40, seed=3, a=.35, color=WARM, box=(0, 0, W, H), r=2.2, vy=-6, vx=4):
    """dust in light"""
    x, y, w, h = box
    for u, v, s, q in _pts(seed, n):
        px = x + ((u * w + vx * t * (.4 + s) + 26 * math.sin(t * .23 + q * 30)) % w)
        py = y + ((v * h + vy * t * (.4 + q)) % h)
        e = math.sin(math.pi * clamp((py - y) / h)) * math.sin(math.pi * clamp((px - x) / w))
        circ(c, px, py, r * (.4 + s), color, a * e * (.3 + .7 * abs(math.sin(t * .5 + q * 20))))

def rain(c, t, n=160, seed=5, a=.35, color=BONE, box=(0, 0, W, H), v=1100, slant=.12, L=34, stop=None):
    x, y, w, h = box
    for u, s, q, z in _pts(seed, n):
        sp = v * (.7 + .5 * q); py = y + ((s * h + sp * t) % (h + L)) - L; px = x + u * w + (py - y) * -slant
        if stop and py + L > stop(px): continue
        c.drawLine(px, py, px - slant * L, py + L * (.6 + q * .6), stroke(color, 1.2 + z, a * (.35 + .65 * q)))

def hills(c, y, amp, seed, color, step=60, freq=1.0, dx=0.0, bottom=H + 20, x0=-60, x1=W + 60):
    r = random.Random(seed); ph = [r.uniform(0, 9) for _ in range(4)]
    f = lambda x: y + amp * (math.sin(x * .0021 * freq + ph[0]) + .5 * math.sin(x * .0047 * freq + ph[1]) + .22 * math.sin(x * .011 * freq + ph[2]))
    pts = [(x, f(x + dx)) for x in range(int(x0), int(x1) + step, step)]
    p = curve(pts); p.lineTo(pts[-1][0], bottom); p.lineTo(pts[0][0], bottom); p.close()
    c.drawPath(p, fill(color) if isinstance(color, (str, int)) else color)
    return lambda x: f(x + dx)

@lru_cache(8)
def _grain_tiles(n=6, s=512):
    out = []
    for i in range(n):
        g = np.random.default_rng(90 + i).normal(0, 1, (s, s)).astype(np.float32)
        g = (g + np.roll(g, 1, 0) + np.roll(g, 1, 1) + np.roll(g, (1, 1), (0, 1))) / 2
        v = np.clip(128 + g * 30, 0, 255).astype(np.uint8)
        rgba = np.dstack([v, v, v, np.full_like(v, 255)])
        out.append(skia.Image.fromarray(rgba, colorType=skia.kRGBA_8888_ColorType))
    return out

def grain(c, frame, a=.10):
    tiles = _grain_tiles(); r = random.Random(frame // 2)
    m = skia.Matrix.Translate(r.randrange(512), r.randrange(512))
    p = skia.Paint(); p.setShader(tiles[(frame // 2) % len(tiles)].makeShader(skia.TileMode.kRepeat, skia.TileMode.kRepeat, skia.SamplingOptions(), m))
    p.setBlendMode(skia.BlendMode.kSoftLight); p.setAlphaf(a)
    c.drawRect(skia.Rect.MakeWH(W, H), p)

def vignette(c, a=.5):
    c.drawRect(skia.Rect.MakeWH(W, H), rad(W / 2, H * .48, W * .68, [(0, BLACK, 0), (.55, BLACK, 0), (1, BLACK, a)]))

def beam(c, x0, y0, w0, x1, y1, w1, color, a=.3):
    """soft shaft of light, feathered by stacking"""
    dx, dy = x1 - x0, y1 - y0; L = math.hypot(dx, dy); nx, ny = -dy / L, dx / L
    for q in (1.12, 1.0, .88, .74):
        u, v = w0 * (.9 + .1 * q), w1 * q
        p = poly([(x0 + nx * u, y0 + ny * u), (x1 + nx * v, y1 + ny * v), (x1 - nx * v, y1 - ny * v), (x0 - nx * u, y0 - ny * u)])
        c.drawPath(p, lin(x0, y0, x1, y1, [(0, color, a * .25), (.5, color, a * .1), (1, color, 0)], ADD))

# ------------------------------------------------------------------ people
SKIN = ["#E9B796", "#8C5A44", "#C98F6D", "#F0C9AE", "#6B4335"]
YOU = dict(coat="#D98E3F", coat2="#A95F2E", skin="#E3AE8B", hair="#2A2140", leg="#262B4F", shirt="#F3E2C4", shoe="#15182F")
LOVE = dict(coat="#6E7FC0", coat2="#48559A", skin="#8F5F49", hair="#1C1730", leg="#2B2F55", shirt="#E9D9E6", shoe="#15182F")
OLD = dict(coat="#8FB0B8", coat2="#6A8B98", skin="#E9C3AA", hair="#D8D6E2", leg="#3B4470", shirt="#EDF2F2", shoe="#15182F")

def other(i):
    r = random.Random(i * 77 + 5)
    coat = r.choice(["#5B69A6", "#8A6BA0", "#4D8E98", "#A65C6B", "#6F7898", "#3F5E8C", "#96627E", "#58799C"])
    return dict(coat=coat, coat2=mix(coat, INK, .35), skin=r.choice(SKIN), hair=r.choice(["#1C1730", "#3A2A3A", "#5A3A2E", "#B98B5E", "#2A2140"]),
                leg=mix("#262B4F", coat, .15), shirt="#E9DFD6", shoe="#15182F")

def ghosted(p, k=CYAN, m=.72):
    return {q: mix(v, k, m) for q, v in p.items()}

def ik(x0, y0, x1, y1, a, b, flip=1):
    dx, dy = x1 - x0, y1 - y0; d = clamp(math.hypot(dx, dy), abs(a - b) + .01, a + b - .01)
    th = math.atan2(dy, dx); g = math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1))
    ex, ey = x0 + a * math.cos(th + g * flip), y0 + a * math.sin(th + g * flip)
    return ex, ey, x0 + d * math.cos(th), y0 + d * math.sin(th)

def limb(c, x0, y0, x1, y1, a, b, color, w, flip=1, handc=None, hr=None, cuff=None):
    ex, ey, hx, hy = ik(x0, y0, x1, y1, a, b, flip)
    p = skia.Path(); p.moveTo(x0, y0); p.lineTo(ex, ey); p.lineTo(hx, hy)
    if handc:
        th = math.atan2(hy - ey, hx - ex); r = hr or w * .42
        circ(c, hx + math.cos(th) * (w * .5 + r * .25), hy + math.sin(th) * (w * .5 + r * .25), r, handc)
    c.drawPath(p, stroke(color, w))
    if cuff:
        th = math.atan2(hy - ey, hx - ex)
        c.drawLine(hx - math.sin(th) * w * .42, hy + math.cos(th) * w * .42, hx + math.sin(th) * w * .42, hy - math.cos(th) * w * .42, stroke(cuff, w * .16))
    return hx, hy

def longhair(c, r, k):
    """What hangs behind the face: drawn before neck and shoulders."""
    c.drawPath(path('M', 0, -r * 1.3, 'C', -r * 1.2, -r * 1.3, -r * 1.16, -r * .2, -r * 1.1, r * .5, 'C', -r * 1.08, r * 1.1, -r * 1.2, r * 1.4, -r * 1.02, r * 1.62, 'L', r * 1.02, r * 1.62,
                    'C', r * 1.2, r * 1.4, r * 1.08, r * 1.1, r * 1.1, r * .5, 'C', r * 1.16, -r * .2, r * 1.2, -r * 1.3, 0, -r * 1.3, close=True), fill(k))

def head(c, x, y, r, pal, view="front", look=(0, 0), blink=0.0, tilt=0.0, hair="short", mouth=0.0, brow=0.0, eyes=True, shade=.18, hairback=True):
    """A plain, slightly long head. look = eye offset (-1..1). mouth: -1 sad .. 1 smile."""
    with at(c, x, y, 1, tilt):
        sk, hr = pal["skin"], pal["hair"]
        if view == "back":
            rect(c, -r * .3, r * .5, r * .6, r * .9, mix(sk, INK, .25), r=r * .2)
            c.drawOval(skia.Rect.MakeLTRB(-r * .92, -r * 1.1, r * .92, r * 1.02), fill(hr))
            c.drawOval(skia.Rect.MakeLTRB(-r * 1.06, -r * .15, -r * .78, r * .28), fill(sk)); c.drawOval(skia.Rect.MakeLTRB(r * .78, -r * .15, r * 1.06, r * .28), fill(sk))
            if hair == "long": rect(c, -r * .95, -r * .2, r * 1.9, r * 1.75, hr, r=r * .55)
            return
        if view == "side":  # faces right
            rect(c, -r * .32, r * .45, r * .62, r * .95, mix(sk, INK, .22), r=r * .2)
            if hair == "long": c.drawPath(path('M', -r * .2, -r * 1.05, 'C', -r * 1.35, -r * 1.0, -r * 1.2, r * .6, -r * .95, r * 1.55, 'L', -r * .1, r * 1.35, 'L', r * .1, -r * .6, close=True), fill(hr))
            c.drawPath(path('M', -r * .75, -r * .1, 'C', -r * .85, -r * 1.1, r * .75, -r * 1.25, r * .82, -r * .3,
                            'C', r * .84, -r * .16, r * .86, -r * .08, r * 1.06, r * .14, 'C', r * 1.08, r * .22, r * .92, r * .24, r * .9, r * .28,
                            'C', r * .92, r * .5, r * .86, r * .92, r * .42, r * 1.0, 'C', -r * .1, r * 1.05, -r * .7, r * .7, -r * .75, -r * .1, close=True), fill(sk))
            if hair == "bun": circ(c, -r * .85, -r * .75, r * .42, hr)
            c.drawPath(path('M', r * .72, -r * .55, 'C', r * .8, -r * 1.35, -r * 1.05, -r * 1.45, -r * 1.0, -r * .05, 'C', -r * .98, r * .35, -r * .75, r * .55, -r * .5, r * .5,
                            'C', -r * .45, r * .1, -r * .3, -r * .1, -r * .12, -r * .22, 'C', r * .1, -r * .5, r * .4, -r * .62, r * .72, -r * .55, close=True), fill(hr))
            c.drawOval(skia.Rect.MakeLTRB(-r * .34, -r * .16, -r * .04, r * .24), fill(mix(sk, EMBER, .18)))
            if eyes:
                eh = r * .13 * (1 - blink)
                if blink > .85: line(c, r * .5, r * .02, r * .72, r * .04, INK, r * .05, .8)
                else: c.drawOval(skia.Rect.MakeLTRB(r * .54 + look[0] * r * .05, -eh + look[1] * r * .06, r * .68 + look[0] * r * .05, eh + look[1] * r * .06), fill(INK, .9))
                line(c, r * .5, -r * .3 - brow * r * .08, r * .76, -r * .27 + brow * r * .05, hr, r * .06, .8)
                mx = mouth * r * .08
                c.drawPath(path('M', r * .84, r * .52, 'Q', r * .7, r * .55 + mx, r * .55, r * .54 - mx), stroke(mix(sk, INK, .55), r * .05))
            return
        # front
        if hair == "long" and hairback: longhair(c, r, hr)
        rect(c, -r * .3, r * .5, r * .6, r * .95, mix(sk, INK, .22), r=r * .2)
        c.drawOval(skia.Rect.MakeLTRB(-r * 1.0, -r * .12, -r * .72, r * .3), fill(mix(sk, EMBER, .12))); c.drawOval(skia.Rect.MakeLTRB(r * .72, -r * .12, r * 1.0, r * .3), fill(mix(sk, EMBER, .12)))
        face = path('M', -r * .84, -r * .25, 'C', -r * .84, -r * 1.2, r * .84, -r * 1.2, r * .84, -r * .25, 'C', r * .84, r * .55, r * .5, r * 1.05, 0, r * 1.06, 'C', -r * .5, r * 1.05, -r * .84, r * .55, -r * .84, -r * .25, close=True)
        c.drawPath(face, fill(sk))
        if shade:
            with clip(c, face): rect(c, r * .12 + look[0] * r * .1, -r * 1.3, r * 1.3, r * 2.6, INK, shade * .55)
        c.drawPath(path('M', -r * .92, r * .02, 'C', -r * 1.12, -r * 1.45, r * 1.12, -r * 1.5, r * .92, r * .02, 'C', r * .8, -r * .3, r * .66, -r * .52, r * .3, -r * .58,
                        'C', -r * .1, -r * .62, -r * .5, -r * .5, -r * .7, -r * .3, 'C', -r * .8, -r * .2, -r * .88, -r * .1, -r * .92, r * .02, close=True), fill(hr))
        if hair == "bun": circ(c, 0, -r * 1.3, r * .42, hr)
        if eyes:
            ex, ey = look[0] * r * .16, look[1] * r * .12 + r * .1
            for sx in (-1, 1):
                X = sx * r * .34 + ex
                if blink > .85: line(c, X - r * .11, ey + r * .03, X + r * .11, ey + r * .03, INK, r * .055, .85)
                else: c.drawOval(skia.Rect.MakeLTRB(X - r * .075, ey - r * .12 * (1 - blink), X + r * .075, ey + r * .12 * (1 - blink)), fill(INK, .92))
                line(c, X - sx * r * .14, ey - r * .3 - brow * r * .1, X + sx * r * .14, ey - r * .28 + brow * r * .06, hr, r * .06, .75)
            c.drawPath(path('M', ex * .8 - r * .04, ey + r * .2, 'Q', ex * .8 + r * .07, ey + r * .34, ex * .8 - r * .02, ey + r * .36), stroke(mix(sk, INK, .4), r * .045))
            m = mouth * r * .12; mw = r * (.2 + .06 * abs(mouth))
            c.drawPath(path('M', ex * .7 - mw, r * .68 - m * .5, 'Q', ex * .7, r * .68 + m, ex * .7 + mw, r * .68 - m * .5), stroke(mix(sk, INK, .6), r * .055))

def bust(c, x, y, s, pal, t=0, view="front", hands=None, breathe=1.0, **hd):
    """Seated / waist-up figure. (x,y) is the centre of the collar line; s=1 -> 100px head radius.
    hands = [(x,y) left-of-frame, (x,y) right-of-frame] in local units, or None."""
    b = math.sin(t * 1.5) * 2.2 * breathe
    with at(c, x, y, s):
        co, c2 = pal["coat"], pal["coat2"]
        if view == "front" and hd.get("hair") == "long":
            with at(c, 0, -118 + b * 1.3, 1, hd.get("tilt", 0)): longhair(c, 100, pal["hair"])
            hd["hairback"] = False
        body = path('M', -58, 8 + b, 'C', -150, 24 + b, -212, 70 + b, -226, 170, 'L', -250, 620, 'L', 250, 620, 'L', 226, 170, 'C', 212, 70 + b, 150, 24 + b, 58, 8 + b, 'Q', 0, 46 + b, -58, 8 + b, close=True)
        c.drawPath(body, lin(-230, 0, 240, 200, [(0, co), (.55, co), (1, c2)]))
        if view == "front":
            c.drawPath(path('M', -44, 10 + b, 'L', 0, 130 + b, 'L', 44, 10 + b, 'Q', 0, 44 + b, -44, 10 + b, close=True), fill(pal["shirt"]))
            c.drawPath(path('M', -58, 8 + b, 'L', -86, 70 + b, 'L', 0, 230 + b, 'L', 0, 130 + b, 'L', -44, 10 + b, close=True), fill(mix(co, "#FFFFFF", .10)))
            c.drawPath(path('M', 58, 8 + b, 'L', 86, 70 + b, 'L', 0, 230 + b, 'L', 0, 130 + b, 'L', 44, 10 + b, close=True), fill(mix(c2, co, .5)))
            line(c, 0, 230 + b, 0, 620, c2, 5, .7)
        hd.setdefault("hair", "short")
        head(c, 0, -118 + b * 1.3, 100, pal, view=view, **hd)
        if hands:
            for i, hnd in enumerate(hands):
                if hnd is None: continue
                sx = -1 if i == 0 else 1
                limb(c, sx * 186, 128 + b, hnd[0], hnd[1], 210, 200, mix(co, c2, .25 if i == 0 else .7), 78, flip=(1 if i == 0 else -1) * (1 if hnd[1] > 60 else -1) * (hnd[2] if len(hnd) > 2 else 1), handc=pal["skin"], hr=33, cuff=pal["shirt"])

def walker(c, x, y, s, pal, ph=0.0, face=1, arm=None, stride=1.0, lean=0.0, hd=None, coatlen=1.0, arm2=None, turn=None):
    """Full figure, side view. (x,y) feet; s=1 -> 300px tall. ph = walk phase in cycles, stride 0 = standing.
    arm / arm2 = (x,y) hand target in local units (near/far arm)."""
    hd = dict(hd or {}); hd.setdefault("eyes", s > .28)
    with at(c, x, y, s * face, 0, s):
        bob = -abs(math.sin(ph * 2 * math.pi)) * 5 * stride
        hipx, hipy = 0, -138 + bob; shx, shy = lean * 40, -222 + bob
        for i, off in ((1, .5), (0, 0)):
            th = (ph + off) * 2 * math.pi; sw = math.sin(th) * 44 * stride; lift = max(0, math.cos(th)) * 18 * stride
            dx = (-7 if i else 7) * (1 - stride)
            fx, fy = hipx + sw + dx, -6 - lift
            lc = pal["leg"] if not i else mix(pal["leg"], INK, .4)
            kx, ky, ax, ay = ik(hipx, hipy, fx, fy, 67 + 4 * stride, 67 + 4 * stride, -1)
            c.drawPath(path('M', hipx, hipy, 'L', kx, ky, 'L', ax, ay), stroke(lc, 25))
            c.drawPath(path('M', ax - 9, ay + 6, 'L', ax + 20, ay + 6), stroke(pal["shoe"], 14))
        def armd(tgt, far):
            cl = mix(pal["coat2"], INK, .25) if far else mix(pal["coat"], pal["coat2"], .55)
            if tgt is None:
                sw = -math.sin((ph + (.5 if far else 0)) * 2 * math.pi) * 38 * stride; tgt = (shx + sw + 5, shy + 109 - abs(sw) * .24)
            limb(c, shx, shy + 14, tgt[0], tgt[1], 50, 48, cl, 23, flip=1, handc=pal["skin"], hr=10)
        armd(arm2, True)
        L = 60 * coatlen
        c.drawPath(path('M', shx - 22, shy + 2, 'C', shx - 40, shy + 30, hipx - 36, hipy - 20, hipx - 34 - 6 * stride, hipy + L, 'Q', hipx, hipy + L + 9, hipx + 33 + 4 * stride, hipy + L - 2,
                        'C', hipx + 36, hipy - 20, shx + 38, shy + 28, shx + 20, shy + 2, 'Q', shx, shy - 12, shx - 22, shy + 2, close=True), lin(-40, 0, 40, 0, [(0, pal["coat2"]), (.6, pal["coat"]), (1, pal["coat"])]))
        head(c, shx + 3 + lean * 8, shy - 40, 30, pal, view=turn or "side", **hd)
        armd(arm, False)

def standing_back(c, x, y, s, pal, t=0, arms=None, hair="short"):
    """Full figure from behind. s=1 -> 300px tall."""
    b = math.sin(t * 1.4) * .8
    with at(c, x, y, s):
        for sx in (-1, 1):
            line(c, sx * 13, -130, sx * 15, -10, pal["leg"], 27); line(c, sx * 13, -5, sx * 21, -5, pal["shoe"], 13)
        A = arms or ((-46, -110), (46, -110))
        for i, (hx, hy) in enumerate(A):
            sx = -1 if i == 0 else 1
            limb(c, sx * 34, -205 + b, hx, hy, 50, 48, pal["coat2"], 24, flip=-sx * (1 if hy > -215 else -1), handc=pal["skin"], hr=10)
        c.drawPath(path('M', -26, -224 + b, 'C', -48, -214 + b, -46, -150, -40, -74, 'Q', 0, -66, 40, -74, 'C', 46, -150, 48, -214 + b, 26, -224 + b, 'Q', 0, -232 + b, -26, -224 + b, close=True),
                   lin(-40, 0, 44, 0, [(0, pal["coat"]), (1, pal["coat2"])]))
        head(c, 0, -262 + b, 29, pal, view="back", hair=hair)

def standing_front(c, x, y, s, pal, t=0, arms=None, **hd):
    b = math.sin(t * 1.4) * .8; hd.setdefault("eyes", s > .28)
    with at(c, x, y, s):
        for sx in (-1, 1):
            line(c, sx * 13, -130, sx * 15, -10, pal["leg"], 27); line(c, sx * 13, -5, sx * 21, -4, pal["shoe"], 13)
        c.drawPath(path('M', -26, -224 + b, 'C', -48, -214 + b, -46, -150, -40, -74, 'Q', 0, -66, 40, -74, 'C', 46, -150, 48, -214 + b, 26, -224 + b, 'Q', 0, -210 + b, -26, -224 + b, close=True),
                   lin(-40, 0, 44, 0, [(0, pal["coat"]), (.5, pal["coat"]), (1, pal["coat2"])]))
        line(c, 0, -205 + b, 0, -76, pal["coat2"], 2.4, .8)
        c.drawOval(skia.Rect.MakeLTRB(-22, -230 + b, 22, -208 + b), fill(pal["shirt"]))
        head(c, 0, -262 + b, 29, pal, **hd)
        A = arms or ((-46, -110), (46, -110))
        for i, (hx, hy) in enumerate(A):
            sx = -1 if i == 0 else 1
            limb(c, sx * 34, -205 + b, hx, hy, 50, 48, mix(pal["coat"], pal["coat2"], .5), 24, flip=-sx * (1 if hy > -215 else -1), handc=pal["skin"], hr=10)

# ------------------------------------------------------------------ props
def glass(c, x, y, s=1.0, rot=0.0, water=.62, a=1.0, ghost=False, tilt=None):
    """Tumbler of water, base centre at (x,y). s=1 -> 150px tall."""
    k = CYAN if ghost else "#DCE9F5"
    with at(c, x, y, s, rot):
        h, w0, w1 = 150, 38, 50
        body = path('M', -w0, 0, 'Q', -w0 - 1, 5, -w0 + 6, 6, 'L', w0 - 6, 6, 'Q', w0 + 1, 5, w0, 0, 'L', w1, -h, 'L', -w1, -h, close=True)
        c.drawPath(body, fill(k, (.10 if not ghost else .10) * a))
        lv = -h * water; wl = lerp(w0, w1, water) - 3; sl = math.tan(clamp(-(tilt if tilt is not None else rot), -1, 1)) * wl
        wp = path('M', -w0 + 4, -5, 'L', w0 - 4, -5, 'L', wl, lv + sl, 'Q', 0, lv + 5, -wl, lv - sl, close=True)
        c.drawPath(wp, lin(0, lv, 0, 0, [(0, k, .42 * a), (1, "#7FA6D8" if not ghost else CYAN, .22 * a)]))
        c.drawPath(path('M', -wl, lv - sl, 'Q', 0, lv + 7, wl, lv + sl), stroke("#FFFFFF", 2, .55 * a))
        c.drawPath(body, stroke(k, 2.6, .75 * a))
        c.drawOval(skia.Rect.MakeLTRB(-w1, -h - 7, w1, -h + 7), stroke(k, 2.6, .85 * a))
        line(c, -w1 + 12, -h + 22, -w0 + 9, -24, "#FFFFFF", 5, .5 * a)
        line(c, w1 - 9, -h + 30, w1 - 13, -h + 66, "#FFFFFF", 3, .35 * a)

def phone(c, x, y, s=1.0, rot=0.0, lit=0.0, a=1.0):
    """a mobile lying on a surface, seen low"""
    with at(c, x, y, s, rot):
        rect(c, -74, -13, 148, 13, "#1B2142", a, r=6); rect(c, -70, -14, 140, 4, mix("#2C355F", WARM, lit), a, r=2)
        if lit > .01: glow(c, 0, -16, 170, WARM, .5 * lit * a, sy=.5)

def ripples(c, x, y, t, color, a=1.0, n=3, r0=30, r1=190, per=1.0, w=4, arc=None):
    for i in range(n):
        k = ((t / per) + i / n) % 1.0; r = lerp(r0, r1, k); al = a * math.sin(math.pi * k) ** .8
        if arc:
            c.drawArc(skia.Rect.MakeLTRB(x - r, y - r, x + r, y + r), arc[0], arc[1], False, stroke(color, w * (1 - k * .5), al))
        else: c.drawCircle(x, y, r, stroke(color, w * (1 - k * .5), al))

def lamp(c, x, y, s=1.0, on=1.0, cord=400, color=AMBER, shade="#33406E", spill=1.0):
    """pendant lamp, (x,y) = bottom centre of shade"""
    line(c, x, y - cord - 90 * s, x, y - 88 * s, "#1A2040", 4 * s)
    if on > .01:
        beam(c, x, y - 4 * s, 78 * s, x, y + 700 * s, 430 * s, WARM, .20 * on * spill)
        glow(c, x, y + 8 * s, 420 * s, color, .42 * on * spill)
    with at(c, x, y, s):
        c.drawPath(path('M', -92, 0, 'C', -86, -56, -40, -84, -14, -92, 'L', 14, -92, 'C', 40, -84, 86, -56, 92, 0, close=True), lin(-90, 0, 90, 0, [(0, mix(shade, "#FFFFFF", .08)), (1, mix(shade, INK, .4))]))
        c.drawOval(skia.Rect.MakeLTRB(-92, -10, 92, 10), fill(mix("#2A2F50", "#FFF1D2", on)))

def window(c, x, y, w, h, stops, frame="#1C2446", bars=(1, 1), fw=14, sill=True):
    rect(c, x - fw, y - fw, w + 2 * fw, h + 2 * fw, frame, r=5)
    rect(c, x, y, w, h, lin(0, y, 0, y + h, stops))
    return skia.Rect.MakeXYWH(x, y, w, h)

def window_bars(c, x, y, w, h, frame="#1C2446", bars=(1, 1), bw=9, sill=22):
    for i in range(1, bars[0] + 1): rect(c, x + w * i / (bars[0] + 1) - bw / 2, y, bw, h, frame)
    for i in range(1, bars[1] + 1): rect(c, x, y + h * i / (bars[1] + 1) - bw / 2, w, bw, frame)
    if sill: rect(c, x - 34, y + h + 12, w + 68, sill, mix(frame, "#FFFFFF", .10), r=4)

def table(c, x, y, w, h=30, color="#6A4A4E", legs=True, ly=H + 40, inset=70):
    if legs:
        for lx in (x + inset, x + w - inset - 26): rect(c, lx, y + h - 4, 26, ly - y, mix(color, INK, .45))
    rect(c, x, y, w, h, lin(0, y, 0, y + h, [(0, mix(color, "#FFE3B8", .16)), (.25, color), (1, mix(color, INK, .35))]), r=7)
