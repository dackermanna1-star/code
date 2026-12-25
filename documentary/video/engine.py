"""Rendering primitives for THE LONG QUIET.

Frames are float32 RGB arrays (H, W, 3) in display space, 0..1. Every scene is a pure function of time,
so any frame can be rendered on its own and the film can be split across processes.
"""
import math, os, functools
import cv2, numpy as np
from numba import njit
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1920, 1080, 24
WORK = os.environ.get("DOC_WORK", "work")
TEX, FONTS, GEO = f"{WORK}/tex", f"{WORK}/fonts", f"{WORK}/geo"
cv2.setNumThreads(1)
Image.MAX_IMAGE_PIXELS = None

BONE = (0.90, 0.885, 0.85)      # type and line work
DIM = (0.57, 0.565, 0.55)
AMBER = (0.93, 0.70, 0.42)      # reserved for "us": Earth, human artefacts, the single light
COLD = (0.52, 0.64, 0.76)       # reserved for "them": the hypothetical


# ---------------------------------------------------------------- time helpers
def clamp(x, a=0.0, b=1.0): return a if x < a else b if x > b else x
def lerp(a, b, t): return a + (b - a) * t
def smooth(x): x = clamp(x); return x * x * (3 - 2 * x)
def smoother(x): x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10)
def ramp(t, a, b): return smooth((t - a) / (b - a)) if b > a else float(t >= a)
def window(t, a, b, fi=0.8, fo=0.8): return ramp(t, a, a + fi) * (1 - ramp(t, b - fo, b))
def black(): return np.zeros((H, W, 3), np.float32)


# ---------------------------------------------------------------- drawing
def add(f, layer, a=1.0):
    if a > 0: f += layer * a
    return f

def over(f, color, mask, a=1.0):
    """Composite a flat colour through a mask."""
    m = (mask * a)[..., None]
    f *= 1 - m; f += np.asarray(color, np.float32) * m
    return f

def polyline(f, pts, color=BONE, a=1.0, w=1.0, glow=0.0):
    """Anti-aliased line on float frames. pts: (n, 2) pixels."""
    if a <= 0.002 or len(pts) < 2: return f
    pts = np.asarray(pts, np.float32)
    x0, y0 = np.floor(pts.min(0) - 14); x1, y1 = np.ceil(pts.max(0) + 14)
    x0, y0 = int(max(0, x0)), int(max(0, y0)); x1, y1 = int(min(W, x1)), int(min(H, y1))
    if x1 <= x0 or y1 <= y0: return f
    s = 2; m = np.zeros(((y1 - y0) * s, (x1 - x0) * s), np.uint8)
    q = np.round(((pts - (x0, y0)) * s) * 16).astype(np.int32)
    cv2.polylines(m, [q.reshape(-1, 1, 2)], False, 255, max(1, int(round(w * s))), cv2.LINE_AA, 4)
    m = cv2.resize(m, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    if w < 1: m *= w * 1.3
    r = f[y0:y1, x0:x1]; over(r, color, np.clip(m, 0, 1), a)
    if glow: r += cv2.GaussianBlur(m, (0, 0), 5)[..., None] * np.asarray(color, np.float32) * glow * a
    return f

def ring(f, cx, cy, r, color=BONE, a=1.0, w=1.0, a0=0.0, a1=2 * math.pi, glow=0.0):
    n = int(max(48, min(720, abs(r) * abs(a1 - a0) / 3)))
    th = np.linspace(a0, a1, n)
    return polyline(f, np.stack([cx + r * np.cos(th), cy + r * np.sin(th)], 1), color, a, w, glow)

def disc(f, cx, cy, r, color=BONE, a=1.0, soft=0.8):
    p = int(r + soft * 3 + 2); x0, x1 = max(0, int(cx) - p), min(W, int(cx) + p + 1); y0, y1 = max(0, int(cy) - p), min(H, int(cy) + p + 1)
    if x1 <= x0 or y1 <= y0 or a <= 0: return f
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    m = np.clip((r - np.hypot(xx - cx, yy - cy)) / soft + 0.5, 0, 1)
    over(f[y0:y1, x0:x1], color, m, a); return f

def glow(f, cx, cy, r, color=BONE, a=1.0):
    p = int(r * 3.2) + 1; x0, x1 = max(0, int(cx) - p), min(W, int(cx) + p + 1); y0, y1 = max(0, int(cy) - p), min(H, int(cy) + p + 1)
    if x1 <= x0 or y1 <= y0 or a <= 0: return f
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    m = np.exp(-((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * r * r))
    f[y0:y1, x0:x1] += m[..., None] * np.asarray(color, np.float32) * a; return f

def point(f, x, y, color=AMBER, a=1.0, r=1.5):
    glow(f, x, y, r * 7, color, 0.10 * a); glow(f, x, y, r * 2.4, color, 0.30 * a); return disc(f, x, y, r, color, a)


# ---------------------------------------------------------------- type
FONTFILE = {
    "serif": "newsreader-300", "serif2": "newsreader-200", "serifi": "newsreader-300i",
    "sans": "instrument-400", "mono": "plexmono-400", "mono3": "plexmono-300",
}
@functools.lru_cache(256)
def font(name, px): return ImageFont.truetype(f"{FONTS}/{FONTFILE[name]}.ttf", px)

SS = 2
@functools.lru_cache(512)
def textmask(s, name, px, track):
    """Mask at 2x with per-glyph tracking (em/1000). Returns (mask, advance_width_px, ascent_px)."""
    f = font(name, int(round(px * SS))); tr = track / 1000 * px * SS
    adv = [f.getlength(s[:i + 1]) - f.getlength(s[:i]) for i in range(len(s))]
    w = sum(adv) + tr * max(0, len(s) - 1); asc, desc = f.getmetrics(); pad = 24
    im = Image.new("L", (int(w) + pad * 2 + 4, asc + desc + pad * 2), 0); d = ImageDraw.Draw(im); x = float(pad)
    if track == 0: d.text((x, pad), s, font=f, fill=255)
    else:
        for c, ad in zip(s, adv): d.text((x, pad), c, font=f, fill=255); x += ad + tr
    return np.asarray(im, np.float32) / 255, w / SS, asc / SS, pad / SS

def text(f, s, x, y, size=28, face="sans", color=BONE, a=1.0, track=0, anchor="l", scale=1.0, blur=0.0):
    """y is the baseline. Sub-pixel placement, so slow moves do not step."""
    if a <= 0.003 or not s: return 0
    if size <= 24: size = round(size * 1.18)          # small print has to survive a laptop screen
    m, w, asc, pad = textmask(s, face, size, track)
    ax = {"l": 0, "c": w / 2, "r": w}[anchor]; k = scale / SS
    tx, ty = x - (ax + pad) * scale, y - (asc + pad) * scale
    x0, y0 = int(math.floor(tx)) - 2, int(math.floor(ty)) - 2
    ww, hh = int(m.shape[1] * k) + 6, int(m.shape[0] * k) + 6
    M = np.float32([[k, 0, tx - x0 + (k - 1) / 2], [0, k, ty - y0 + (k - 1) / 2]])
    r = cv2.warpAffine(m, M, (ww, hh), flags=cv2.INTER_AREA if k < .5 else cv2.INTER_LINEAR)
    if blur > 0.05: r = cv2.GaussianBlur(r, (0, 0), blur)
    X0, Y0, X1, Y1 = max(0, x0), max(0, y0), min(W, x0 + ww), min(H, y0 + hh)
    if X1 > X0 and Y1 > Y0: over(f[Y0:Y1, X0:X1], color, r[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0], a)
    return w * scale

def lines(f, rows, x, y, size, lead=1.5, **k):
    for i, s in enumerate(rows): text(f, s, x, y + i * size * lead, size, **k)
    return f

def marker(f, x, y, kind, r=6.0, a=1.0, color=BONE, w=1.2):
    """Evidence marks: measured = filled, argued = half, imagined = hollow."""
    if a <= 0: return f
    p = int(r + 4); xi, yi = int(x), int(y)
    yy, xx = np.mgrid[yi - p:yi + p + 1, xi - p:xi + p + 1].astype(np.float32); dx, dy = xx - x, yy - y; d = np.hypot(dx, dy)
    outer = np.clip(r - d + .5, 0, 1); ringm = outer - np.clip(r - w - d + .5, 0, 1)
    m = outer if kind == "measured" else np.maximum(ringm, outer * np.clip(.5 - dx, 0, 1)) if kind == "argued" else ringm
    over(f[yi - p:yi + p + 1, xi - p:xi + p + 1], color, m, a); return f


# ---------------------------------------------------------------- stills
class Still:
    """An image with mip levels that can be framed by a slowly moving virtual camera."""
    def __init__(s, path, gray=False, crop=None, fn=None):
        im = cv2.imread(path if os.path.isabs(path) else f"{TEX}/{path}", cv2.IMREAD_COLOR)
        assert im is not None, path
        if crop: x0, y0, x1, y1 = crop; hh, ww = im.shape[:2]; im = im[int(y0 * hh):int(y1 * hh), int(x0 * ww):int(x1 * ww)]
        im = im[..., ::-1].astype(np.float32) / 255
        if fn: im = fn(im).astype(np.float32)
        if gray: im = np.repeat(im @ np.float32([[.3], [.59], [.11]]), 3, 2)
        k = min(1.0, 5600 / max(im.shape[:2])); im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA) if k < 1 else im
        im = (np.clip(im, 0, 1) * 65535 + .5).astype(np.uint16); s.h, s.w = im.shape[:2]; s.mips = [im]          # 16-bit: half the memory, no banding
        while max(s.mips[-1].shape[:2]) > 1400: s.mips.append(cv2.pyrDown(s.mips[-1]))
    def view(s, cx, cy, width, rot=0.0, out=(W, H), border=cv2.BORDER_CONSTANT):
        """cx, cy as fractions; width = fraction of image width spanning the output frame."""
        ow, oh = out; k = ow / (width * s.w); lv = int(clamp(math.floor(math.log2(1 / k)) if k < 1 else 0, 0, len(s.mips) - 1))
        m = s.mips[lv]; kk = ow / (width * m.shape[1]); c, sn = math.cos(rot) * kk, math.sin(rot) * kk
        px, py = cx * m.shape[1] - .5, cy * m.shape[0] - .5
        M = np.float32([[c, -sn, ow / 2 - c * px + sn * py], [sn, c, oh / 2 - sn * px - c * py]])
        return cv2.warpAffine(m, M, out, flags=cv2.INTER_CUBIC if kk > .75 else cv2.INTER_LINEAR, borderMode=border).astype(np.float32) / 65535

@functools.lru_cache(4)
def still(path, gray=False, crop=None, tone=None): return Still(path, gray, crop, TONES.get(tone))

def _tone(gain=1.0, gamma=1.0, tint=(1, 1, 1), lift=0.0, sat=1.0):
    def fn(im):
        l = im @ np.float32([.3, .59, .11]); im = l[..., None] + (im - l[..., None]) * sat
        return np.clip(np.power(np.clip(im * gain, 0, 1), gamma) * np.float32(tint) + lift, 0, 1)
    return fn
TONES = {
    "archive": _tone(.92, 1.18, (1.0, .975, .93), 0, 0.0),
    "archive_dark": _tone(.80, 1.45, (1.0, .97, .925), 0, 0.0),
    "muted": _tone(.88, 1.25, (.98, .99, 1.0), 0, .55),
    "muted_dark": _tone(.70, 1.5, (.97, .99, 1.0), 0, .5),
    "space": _tone(1.0, 1.12, (1, 1, 1), 0, .85),
    "galaxy": _tone(.95, 1.55, (1.0, .97, .96), 0, .55),
}

def edge_fade(x0=0., y0=0., x1=0., y1=0.):
    """Mask that falls to black toward the given edges (fractions of the frame)."""
    xx = np.linspace(0, 1, W, dtype=np.float32)[None]; yy = np.linspace(0, 1, H, dtype=np.float32)[:, None]; m = np.ones((H, W), np.float32)
    s = lambda v: v * v * (3 - 2 * v)
    if x0: m = m * s(np.clip(xx / x0, 0, 1))
    if x1: m = m * s(np.clip((1 - xx) / x1, 0, 1))
    if y0: m = m * s(np.clip(yy / y0, 0, 1))
    if y1: m = m * s(np.clip((1 - yy) / y1, 0, 1))
    return m[..., None]
edge_fade = functools.lru_cache(32)(edge_fade)

@functools.lru_cache(8)
def lens_fade(r=.80):
    """Round falloff, like light through a loupe; r is where it reaches about half."""
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); q = np.hypot((xx - W / 2) / (W / 2), (yy - H / 2) / (H / 2) * .82) / r; return (1 / (1 + q ** 4.2))[..., None]

def framed(f, im, cx, cy, w, a=1.0, zoom=1.0, px=.5, py=.5):
    """A print lying on black: fixed window, slowly moving picture inside it."""
    h = w * im.h / im.w; ww, hh = int(w) // 2 * 2, int(h) // 2 * 2
    v = im.view(px, py, 1 / zoom, out=(ww, hh), border=cv2.BORDER_REPLICATE)
    x0, y0 = cx - ww / 2, cy - hh / 2; M = np.float32([[1, 0, x0], [0, 1, y0]])
    lay = cv2.warpAffine(v, M, (W, H), flags=cv2.INTER_LINEAR); m = cv2.warpAffine(np.ones((hh, ww), np.float32), M, (W, H))
    f *= 1 - (m * a)[..., None]; f += lay * a; return f


# ---------------------------------------------------------------- stars and particles
@njit(cache=True, fastmath=True)
def _splat(img, xs, ys, amp, sig, cr, cg, cb):
    h, w, _ = img.shape
    for i in range(xs.size):
        a = amp[i]
        if a <= 0.0004: continue
        x, y, s = xs[i], ys[i], sig[i]; r = int(s * 3) + 1
        x0, y0 = int(math.floor(x)), int(math.floor(y))
        if x0 + r < 0 or y0 + r < 0 or x0 - r >= w or y0 - r >= h: continue
        k = 1 / (2 * s * s)
        for yy in range(max(0, y0 - r), min(h, y0 + r + 1)):
            dy = yy - y; ey = math.exp(-dy * dy * k)
            for xx in range(max(0, x0 - r), min(w, x0 + r + 1)):
                dx = xx - x; v = a * ey * math.exp(-dx * dx * k)
                img[yy, xx, 0] += v * cr[i]; img[yy, xx, 1] += v * cg[i]; img[yy, xx, 2] += v * cb[i]

def splat(f, x, y, a, s=0.75, color=None):
    n = len(x); o = np.ones(n, np.float32)
    s = np.full(n, s, np.float32) if np.isscalar(s) else s.astype(np.float32)
    c = [o * v for v in color] if color is not None and np.ndim(color) == 1 else [color[:, i].astype(np.float32) for i in range(3)] if color is not None else [o, o, o]
    _splat(f, x.astype(np.float32), y.astype(np.float32), np.broadcast_to(np.asarray(a, np.float32), (n,)).copy(), s, *c); return f

def star_colors(rng, n):
    t = rng.normal(0, 1, n); c = np.stack([1 + .10 * t, np.ones(n), 1 - .13 * t], 1); return np.clip(c, .6, 1.2).astype(np.float32)

class Stars:
    """Directions on the sphere, viewed by a slowly turning pinhole camera."""
    def __init__(s, n=26000, seed=1, slope=1.15, hi=1.0):
        r = np.random.default_rng(seed); v = r.normal(size=(n, 3)); s.d = (v / np.linalg.norm(v, axis=1, keepdims=True)).astype(np.float32)
        s.a = np.clip(.082 * np.power(r.random(n), -1 / slope) * .55, 0, hi).astype(np.float32); s.c = star_colors(r, n); s.ph = r.random(n) * 6.28
        s.s = (.62 + .45 * np.clip(s.a, 0, 1)).astype(np.float32)
    def project(s, yaw, pitch, fov=50, roll=0.0):
        R = rot(yaw, pitch, roll); p = s.d @ R.T; z = p[:, 2]; F = (W / 2) / math.tan(math.radians(fov) / 2); ok = z > .05
        x = np.where(ok, W / 2 + F * p[:, 0] / np.maximum(z, .05), -99); y = np.where(ok, H / 2 - F * p[:, 1] / np.maximum(z, .05), -99); return x, y
    def draw(s, f, yaw, pitch, a=1.0, fov=50, roll=0.0, t=0.0, mask=None):
        x, y = s.project(yaw, pitch, fov, roll); amp = s.a * a * (1 + .10 * np.sin(s.ph + t * 1.7))
        if mask is not None: amp = amp * mask(x, y)
        return splat(f, x, y, amp, s.s, s.c)

def rot(yaw=0., pitch=0., roll=0.):
    cy, sy, cp, sp, cr, sr = math.cos(yaw), math.sin(yaw), math.cos(pitch), math.sin(pitch), math.cos(roll), math.sin(roll)
    Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]); P = np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]]); Z = np.array([[cr, -sr, 0], [sr, cr, 0], [0, 0, 1]])
    return (Z @ P @ Y).astype(np.float32)

@functools.lru_cache(8)
def stars(n=26000, seed=1, slope=1.15, hi=1.0): return Stars(n, seed, slope, hi)

class Cam:
    """Orbiting camera for 3-D points: target, distance, azimuth, elevation."""
    def __init__(s, target=(0, 0, 0), dist=5., az=0., el=.5, fov=40, ox=0., oy=0.):
        d = np.array([math.cos(el) * math.sin(az), math.sin(el), -math.cos(el) * math.cos(az)]); s.t = np.array(target, float); s.eye = s.t + d * dist
        fw = -d; r = np.cross([0, 1, 0], fw); r /= np.linalg.norm(r); u = np.cross(fw, r); s.R = np.stack([r, u, fw]); s.F = (W / 2) / math.tan(math.radians(fov) / 2); s.ox, s.oy = ox, oy
    def __call__(s, P):
        q = (np.asarray(P, float) - s.eye) @ s.R.T; z = np.maximum(q[..., 2], 1e-3)
        return W / 2 + s.ox + s.F * q[..., 0] / z, H / 2 + s.oy - s.F * q[..., 1] / z, q[..., 2]


# ---------------------------------------------------------------- the galaxy
class Galaxy:
    """R. Hurt's Milky Way map as a plane, with a thin 3-D population of stars above it."""
    LY = 1 / 50000.0          # plane units per light year (map radius ~ 50 kly at |x| = 1)
    SUN = (0.0, 26000 / 50000.0)
    def __init__(s, n=90000):
        s.im = Still("galaxy_hurt.jpg", fn=TONES["galaxy"]); g = s.im.mips[-1].mean(2, dtype=np.float32) / 65535; r = np.random.default_rng(5)
        p = np.clip(g - .05, 0, 1).ravel() ** 1.3; idx = r.choice(p.size, n, p=p / p.sum()); hh, ww = g.shape
        u = (idx % ww + r.random(n)) / ww; v = (idx // ww + r.random(n)) / hh; s.ext = 1.24
        x, z = (u - .5) * 2 * s.ext, (.5 - v) * 2 * s.ext; rad = np.hypot(x, z)
        s.p = np.stack([x, r.normal(0, 1, n) * (.012 + .055 * np.exp(-(rad / .16) ** 2)), z], 1); s.a = (.05 * r.random(n) ** -.45).clip(0, .5); s.c = star_colors(r, n)
    def draw(s, f, cam, a=1.0, sa=1.0):
        e = s.ext; X, Y, Z = cam(np.array([[-e, 0, e], [e, 0, e], [e, 0, -e], [-e, 0, -e]]))
        if (Z > .05).all():
            lv = min(len(s.im.mips) - 1, 1); m = s.im.mips[lv]; q = m.shape[1]
            M = cv2.getPerspectiveTransform(np.float32([[0, 0], [q, 0], [q, q], [0, q]]), np.stack([X, Y], 1).astype(np.float32))
            f += cv2.warpPerspective(m, M, (W, H), flags=cv2.INTER_LINEAR).astype(np.float32) * (a / 65535)
        x, y, z = cam(s.p); splat(f, x, y, np.where(z > .02, s.a * sa * a * np.clip(1.6 / np.maximum(z, .1), .2, 1.4), 0), .66, s.c); return f
galaxy = functools.lru_cache(1)(Galaxy)


# ---------------------------------------------------------------- planets
@njit(cache=True, fastmath=True)
def _tex(t, u, v):
    h, w, _ = t.shape; x = u * w - .5; y = v * h - .5; x0 = int(math.floor(x)); y0 = int(math.floor(y)); fx = x - x0; fy = y - y0
    x1 = (x0 + 1) % w; x0 = x0 % w; y1 = min(max(y0 + 1, 0), h - 1); y0 = min(max(y0, 0), h - 1); r = [0., 0., 0.]
    a = (1 - fx) * (1 - fy); b = fx * (1 - fy); c = (1 - fx) * fy; d = fx * fy
    return (t[y0, x0, 0] * a + t[y0, x1, 0] * b + t[y1, x0, 0] * c + t[y1, x1, 0] * d,
            t[y0, x0, 1] * a + t[y0, x1, 1] * b + t[y1, x0, 1] * c + t[y1, x1, 1] * d,
            t[y0, x0, 2] * a + t[y0, x1, 2] * b + t[y1, x0, 2] * c + t[y1, x1, 2] * d)

@njit(cache=True, fastmath=True)
def _globe(img, cx, cy, R, M, sx, sy, sz, day, night, cloud, has_n, has_c, cshift, nk, amb, atm, ar, ag, ab, rough, gain):
    h, w, _ = img.shape; ext = R * (1 + atm * 3.5) + 2; ip = 1 / math.pi
    for j in range(max(0, int(cy - ext)), min(h, int(cy + ext) + 1)):
        for i in range(max(0, int(cx - ext)), min(w, int(cx + ext) + 1)):
            x = (i - cx) / R; y = (cy - j) / R; r2 = x * x + y * y; r = math.sqrt(r2)
            cov = min(max((1 - r) * R + .5, 0.), 1.)
            if cov > 0:
                k = min(r2, .999999); z = math.sqrt(1 - k)
                px = M[0, 0] * x + M[1, 0] * y + M[2, 0] * z; py = M[0, 1] * x + M[1, 1] * y + M[2, 1] * z; pz = M[0, 2] * x + M[1, 2] * y + M[2, 2] * z
                u = .5 + math.atan2(px, pz) * .5 * ip; v = .5 - math.asin(min(max(py, -1.), 1.)) * ip
                c0, c1, c2 = _tex(day, u, v); mu = x * sx + y * sy + z * sz
                lit = max(mu, 0.) ** rough; lit = lit * gain + amb
                e0 = c0 / 255.; e1 = c1 / 255.; e2 = c2 / 255.; cl = 0.
                if has_c:
                    q0, q1, q2 = _tex(cloud, u + cshift, v); cl = min(q0 / 255. * 1.05, 1.); e0 = e0 * (1 - cl) + .93 * cl; e1 = e1 * (1 - cl) + .945 * cl; e2 = e2 * (1 - cl) + .96 * cl
                o0 = e0 * lit; o1 = e1 * lit; o2 = e2 * lit
                if atm > 0:
                    rim = (1 - z) ** 3.2 * min(max(mu * 1.6 + .25, 0.), 1.); o0 += rim * ar * .75; o1 += rim * ag * .75; o2 += rim * ab * .75
                if has_n:
                    n0, n1, n2 = _tex(night, u, v); d = min(max(-mu * 5 + .1, 0.), 1.) * (1 - cl * .75)
                    n0 = max(n0 / 255. - .10, 0.); n1 = max(n1 / 255. - .10, 0.); n2 = max(n2 / 255. - .13, 0.); o0 += n0 * d * nk; o1 += n1 * d * nk * .82; o2 += n2 * d * nk * .62
                img[j, i, 0] = img[j, i, 0] * (1 - cov) + o0 * cov; img[j, i, 1] = img[j, i, 1] * (1 - cov) + o1 * cov; img[j, i, 2] = img[j, i, 2] * (1 - cov) + o2 * cov
            if atm > 0 and r > 1 - 1 / R:
                g = math.exp(-(max(r - 1, 0.)) / (atm * .55)); mu = (x * sx + y * sy) / r; s = min(max(mu * 1.25 + .30 + sz * .55, 0.), 1.); s = s * s * g * .85 * (1 - cov)
                img[j, i, 0] += s * ar; img[j, i, 1] += s * ag; img[j, i, 2] += s * ab

@functools.lru_cache(8)
def texmips(name):
    im = cv2.imread(f"{TEX}/{name}")[..., ::-1]; m = [np.ascontiguousarray(im)]
    while m[-1].shape[1] > 900: m.append(np.ascontiguousarray(cv2.resize(m[-1], None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)))
    return m
NONE = np.zeros((2, 2, 3), np.uint8)

def globe(f, day, cx, cy, R, lon=0., lat=0., tilt=0., sun=(1, 0, .3), night=None, cloud=None, cshift=0., nk=1.5, amb=.004, atm=0., atmc=(.36, .58, 1.0), rough=.8, gain=1.05):
    """Orthographic sphere. lon/lat (degrees) face the camera; sun is a camera-space direction."""
    def pick(n):
        m = texmips(n); k = m[0].shape[1] / (2 * math.pi * R); return m[int(clamp(round(math.log2(max(k, 1e-6))), 0, len(m) - 1))]
    s = np.array(sun, float); s /= np.linalg.norm(s); M = rot(-math.radians(lon), 0, 0); M = rot(0, -math.radians(lat), 0) @ M; M = rot(0, 0, math.radians(tilt)) @ M
    _globe(f, cx, cy, float(R), M.astype(np.float64), *s, pick(day), pick(night) if night else NONE, pick(cloud) if cloud else NONE, night is not None, cloud is not None, cshift, nk, amb, atm, *atmc, rough, gain); return f


# ---------------------------------------------------------------- procedural texture
def fbm(shape, seed, base=4, octaves=6, gain=.55):
    r = np.random.default_rng(seed); h, w = shape; out = np.zeros(shape, np.float32); a = 1.; tot = 0
    for o in range(octaves):
        n = base * 2 ** o; g = r.random((int(n * h / w) + 3, n + 3)).astype(np.float32); out += a * cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC); tot += a; a *= gain
    return out / tot
fbm = functools.lru_cache(32)(fbm)

def shift(im, dx, dy, zoom=1.0, out=(W, H)):
    """Tileable-looking drift through a larger procedural plate."""
    h, w = im.shape[:2]; M = np.float32([[zoom, 0, out[0] / 2 - zoom * (w / 2 + dx)], [0, zoom, out[1] / 2 - zoom * (h / 2 + dy)]])
    return cv2.warpAffine(im, M, out, flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)


# ---------------------------------------------------------------- finishing
@functools.lru_cache(1)
def _finish():
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); d = np.hypot((xx - W / 2) / (W / 2), (yy - H / 2) / (H / 2) * .8); vig = (1 - .34 * np.clip(d - .25, 0, 2) ** 1.7)[..., None]
    r = np.random.default_rng(99); g = [cv2.GaussianBlur(r.normal(0, 1, (H + 64, W + 64)).astype(np.float32), (0, 0), .62) * 1.9 for _ in range(6)]; return vig, g

def finish(f, idx, bloom=.10, grain=.0105):
    """Bloom, vignette, soft shoulder, film grain (which also dithers the blacks)."""
    vig, G = _finish()
    if bloom:
        s = cv2.resize(f, (W // 4, H // 4), interpolation=cv2.INTER_AREA); b = cv2.GaussianBlur(np.clip(s - .12, 0, 2), (0, 0), 5) * .6 + cv2.GaussianBlur(np.clip(s - .12, 0, 2), (0, 0), 22) * .5
        f = f + cv2.resize(b, (W, H), interpolation=cv2.INTER_LINEAR) * bloom
    f = f * vig; f = np.where(f > .78, .78 + .22 * np.tanh((f - .78) / .22), f)
    r = np.random.default_rng(idx); g = G[idx % 6]; ox, oy = r.integers(0, 64, 2); g = g[oy:oy + H, ox:ox + W]; g = g[::-1] if idx & 1 else g
    l = f.mean(2); f = f + (g * grain * (.55 + 1.3 * np.sqrt(np.clip(l, 0, 1)) * (1 - .55 * np.clip(l, 0, 1))))[..., None] + .0055
    return (np.clip(f, 0, 1) * 255 + .5).astype(np.uint8)


# ---------------------------------------------------------------- archival footage
class Clip:
    """A folder of numbered frames with random access; fractional times are blended, so slow motion stays smooth."""
    def __init__(s, name, fps=24, tone="archive", start=0.0, end=None):
        s.p = f"{WORK}/clips/{name}"; s.n = len(os.listdir(s.p)); s.fps = fps; s.fn = TONES.get(tone); s.a = int(start * fps); s.b = min(s.n - 1, int(end * fps) if end else s.n - 1)
    @functools.lru_cache(6)
    def _f(s, i):
        im = cv2.imread(f"{s.p}/{i + 1:05d}.jpg")[..., ::-1].astype(np.float32) / 255; return s.fn(im).astype(np.float32) if s.fn else im
    def at(s, t):
        x = clamp(s.a + t * s.fps, s.a, s.b); i = int(x); k = x - i; a = s._f(i); return a if k < .02 or i >= s.b else cv2.addWeighted(a, 1 - k, s._f(i + 1), k, 0)
    def full(s, t, zoom=1.0, cx=.5, cy=.5):
        im = s.at(t); h, w = im.shape[:2]; k = max(W / w, H / h) * zoom
        M = np.float32([[k, 0, W / 2 - k * w * cx], [0, k, H / 2 - k * h * cy]]); return cv2.warpAffine(im, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
@functools.lru_cache(16)
def clip(name, **k): return Clip(name, **k)
