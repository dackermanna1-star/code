"""The film's own stage: paintings with depth, weather inside them, the 3D block of world, and the ruler of time.

Type, stars, globes, cameras and finishing come from the first film's engine (documentary/video/engine.py).
Every scene is a pure function of time, so any frame can be made on its own.
"""
import functools, glob, math, os, sys
import cv2, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../documentary/video"))
import engine
from engine import *                                                        # noqa: F401,F403
STANDIN = "STANDIN" in os.environ      # for checking the edit before every picture exists
IMG, DEP, DIO = f"{WORK}/up", f"{WORK}/depth", f"{WORK}/dio"
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)
smarr = lambda x: (lambda c: c * c * (3 - 2 * c))(np.clip(x, 0, 1))
L3 = np.float32([.30, .59, .11])


# ------------------------------------------------------------------ smooth moving noise, made once and slid about
@functools.lru_cache(12)
def cloudtex(seed, base=3, octaves=6, n=1024):
    """Tileable cloud texture, 0..1."""
    r = np.random.default_rng(seed); fy, fx = np.meshgrid(np.fft.fftfreq(n) * n, np.fft.rfftfreq(n) * n, indexing="ij"); k = np.hypot(fy, fx); top = base * 2.0 ** octaves
    amp = np.where(k > 0, np.maximum(k, .35 * base) ** -1.82, 0) * (1 - np.exp(-(k / (.55 * base)) ** 4)) * np.exp(-(k / top) ** 4); out = np.fft.irfft2((r.normal(size=k.shape) + 1j * r.normal(size=k.shape)) * amp, s=(n, n)).astype(np.float32)       # no lattice, so no blocks
    lo, hi = np.percentile(out, [1, 99]); return np.clip((out - lo) / (hi - lo), 0, 1)
def drift(seed, sx, sy, scale=1.0, base=3, octaves=6, warp=0.0, stretch=1.0, out=(W, H)):
    """Sample a cloud texture with an offset in pixels, wrapped."""
    t = cloudtex(seed, base, octaves); n = t.shape[0]; w, h = out; k = n / (1400 * scale)
    M = np.float32([[k, 0, (sx * k) % n], [0, k * stretch, (sy * k) % n]]); return cv2.warpAffine(t, M, (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_WRAP)


# ------------------------------------------------------------------ paintings that have depth
class Paint:
    """A painted picture and its depth map (1 = near). view() moves a camera through it."""
    def __init__(s, name):
        im = cv2.imread(f"{IMG}/{name}.png"); assert im is not None, name
        s.im = im[..., ::-1].astype(np.float32) / 255; s.h, s.w = im.shape[:2]; d = cv2.imread(f"{DEP}/{name}.png", cv2.IMREAD_UNCHANGED).astype(np.float32); d /= 65535 if d.max() > 255 else 255
        s.dfull = cv2.resize(d, (W, H), interpolation=cv2.INTER_CUBIC); d = cv2.resize(d, (960, 540), interpolation=cv2.INTER_AREA); s.d = cv2.GaussianBlur(cv2.dilate(d, np.ones((5, 5), np.uint8)), (0, 0), 2.2)       # near edges are widened a little, so that nothing tears
        s.D = cv2.resize(s.d, (W, H), interpolation=cv2.INTER_LINEAR)
    def view(s, dx=0.0, dy=0.0, zoom=1.03, push=0.0, cx=.5, cy=.5, pivot=.25, ripple=None):
        """dx, dy: sideways camera move in pixels for the nearest things; push: extra zoom of near things over far; zoom about (cx, cy). Returns picture and depth in frame space."""
        px, py = cx * W, cy * H; bx, by = (XX - px) / zoom + px, (YY - py) / zoom + py; x, y = bx, by
        for _ in range(3):
            d = cv2.remap(s.D, x, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) - pivot; k = 1 + push * d; x = (bx - px) / k + px - dx * d; y = (by - py) / k + py - dy * d
        if ripple is not None: x = (x + ripple[0]).astype(np.float32); y = (y + ripple[1]).astype(np.float32)
        q = s.w / W; f = cv2.remap(s.im, x * q, y * q, cv2.INTER_LINEAR if q >= 1.4 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101); return np.clip(f, 0, 1), cv2.remap(s.dfull, x, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
@functools.lru_cache(7)
def paint(name): return Paint(name if not STANDIN or os.path.exists(f"{IMG}/{name}.png") else "hill_now")

def grade(f, gain=1.0, gamma=1.0, sat=1.0, tint=(1, 1, 1), lift=0.0):
    l = (f @ L3)[..., None]; f = l + (f - l) * sat; return np.power(np.clip(f * gain, 0, 1), gamma) * np.float32(tint) + lift
def vig(f, a=.35):
    r2 = ((XX - W / 2) / (W * .62)) ** 2 + ((YY - H / 2) / (H * .72)) ** 2; f *= (1 - a * np.clip(r2 - .25, 0, 1.4))[..., None]; return f
def footlight(f, a=.55, y0=.70):
    """Darken the foot of the picture so that type can stand on it."""
    f *= (1 - a * smarr((YY / H - y0) / (1 - y0)))[..., None]; return f


# ------------------------------------------------------------------ weather and light, placed in the picture by its depth
def fog(f, d, t, a=.5, col=(.80, .84, .88), seed=3, near=.45, speed=14, low=.35, scale=1.5):
    """Mist that lies far off and low down, and moves."""
    if a <= 0: return f
    m = .55 * drift(seed, t * speed, 0, scale, 2, 5, stretch=2.2) + .45 * drift(seed + 1, -t * speed * .55 + 300, 80, scale * .6, 3, 5, stretch=1.8); m = smarr((m - .30) / .55) * smarr((near - d) / near + .12) * (low + (1 - low) * smarr((YY / H - .25) / .4)); m = np.clip(m * a, 0, 1)[..., None]
    f *= 1 - m; f += m * np.float32(col); return f
def haze(f, d, a, col): m = np.clip(a * (1 - d) ** 2, 0, 1)[..., None]; f *= 1 - m; f += m * np.float32(col); return f
def rays(f, t, a=.25, x=.7, y=-.2, col=(1, .86, .62), seed=5):
    """Slow shafts of light from a point above the frame."""
    if a <= 0: return f
    ang = np.arctan2(YY - y * H, (XX - x * W)); k = np.clip((ang * 420 + 2000 + t * 5).astype(np.int32) % 1024, 0, 1023); r = np.hypot(XX - x * W, YY - y * H) / W; m = smarr((cloudtex(seed, 7, 5)[40][k] - .45) / .5) * np.clip(1.25 - r * .85, 0, 1); f += (cv2.GaussianBlur(m, (0, 0), 6) * a)[..., None] * np.float32(col); return f

@functools.lru_cache(16)
def _pp(n, seed): return np.random.default_rng(seed).random((n, 6)).astype(np.float32)
def motes(f, t, n=140, a=.5, col=(1, .93, .8), size=(1.2, 4.2), wind=12, rise=-5, swirl=26, seed=4, twinkle=.5, d=None, layer=None, glowr=0.0):
    """Drifting specks: dust, seeds, embers, spores, snow, depending on the numbers. With a depth map they go behind near things."""
    if a <= 0: return f
    p = _pp(n, seed); z = .25 + .75 * p[:, 2] ** 1.6; x = (p[:, 0] * W * 1.2 + t * wind * z * 1.6 + swirl * np.sin(t * (.25 + .5 * p[:, 3]) + p[:, 4] * 6.28)) % (W * 1.2) - W * .1; y = (p[:, 1] * H * 1.2 + t * rise * z * 1.6 + swirl * .5 * np.cos(t * (.2 + .4 * p[:, 5]) + p[:, 3] * 6.28)) % (H * 1.2) - H * .1
    r = size[0] + (size[1] - size[0]) * z ** 2.2; al = a * (1 - twinkle + twinkle * np.sin(t * (.6 + 1.6 * p[:, 4]) + p[:, 5] * 6.28)) * (.35 + .65 * z); c = np.float32(col)
    for i in range(n):
        if al[i] <= .01 or not (-20 < x[i] < W + 20 and -20 < y[i] < H + 20): continue
        if d is not None:
            q = d[int(clamp(y[i], 0, H - 1)), int(clamp(x[i], 0, W - 1))]
            if q > z[i] + .12: continue
        if glowr: glow(f, x[i], y[i], r[i] * glowr, col, al[i] * .22)
        glow(f, x[i], y[i], r[i] * .62, col, al[i])
    return f
def snow(f, t, a=.8, n=420, wind=38, fall=70, d=None, seed=12): return motes(f, t, n, a, (.94, .96, 1), (1.0, 4.4), wind, fall, 22, seed, .15, d)
def rain(f, t, a=.35, n=260, seed=6, slant=.10, col=(.80, .86, .92)):
    """Fine streaks. Drawn once per frame on a small layer."""
    if a <= 0: return f
    p = _pp(n, seed); m = np.zeros((H, W), np.uint8)
    for i in range(n):
        v = 1500 + 900 * p[i, 2]; l = 26 + 46 * p[i, 2]; y = (p[i, 1] * (H + 200) + t * v) % (H + 200) - 100; x = p[i, 0] * W * 1.1 + (y * slant); cv2.line(m, (int(x * 8), int(y * 8)), (int((x + l * slant) * 8), int((y + l) * 8)), int(60 + 150 * p[i, 2]), 1, cv2.LINE_AA, 3)
    f += (cv2.GaussianBlur(m, (0, 0), .7).astype(np.float32) / 255 * a)[..., None] * np.float32(col); return f
def ripples(t, mask, amp=2.2, scale=.35, speed=22):
    """Offsets for Paint.view(): water that is alive wherever mask > 0."""
    a = drift(21, t * speed, t * speed * .4, scale, 4, 4, stretch=3.4) - .5; b = drift(22, -t * speed * .8, t * speed * .3, scale * .8, 4, 4, stretch=3.4) - .5; return (a + b) * amp * mask, (b - a) * amp * 1.4 * mask
def band(y0, y1, soft=60, x0=-1e5, x1=1e5, sx=80): return smarr((YY - y0) / soft) * smarr((y1 - YY) / soft) * smarr((XX - x0) / sx) * smarr((x1 - XX) / sx)
def glint(f, t, mask, a=.35, col=(1, .9, .75), seed=9):
    """Small moving sparks of light on water."""
    n = drift(seed, t * 30, t * 9, .16, 8, 3, stretch=2.6) * drift(seed + 1, -t * 26, t * 6, .13, 8, 3, stretch=2.6); f += (smarr((n - .42) / .3) * mask * a)[..., None] * np.float32(col); return f
def caustics(f, t, a=.3, col=(.8, 1, .95), mask=None):
    v = 0
    for i, (sx, sy, sc) in enumerate(((16, 7, .42), (-13, 10, .36), (5, -15, .5))): v = v + np.abs(drift(31 + i, t * sx, t * sy, sc, 5, 2) - .5)
    m = np.clip(1 - v * 1.65, 0, 1) ** 5
    if mask is not None: m = m * mask
    f += (m * a)[..., None] * np.float32(col); return f

def age(a, b, k, d=None, seed=17, soft=.16, edge=None, dirv=(0, 0)):
    """One picture grows into another as a ragged front (not a fade). k: 0..1. edge: a colour that burns along the front."""
    if k <= 0: return a
    if k >= 1: return b
    n = .62 * drift(seed, 0, 0, .55, 4, 6) + .38 * drift(seed + 1, 0, 0, .2, 6, 4)
    if d is not None: n = .60 * n + .40 * d
    if dirv != (0, 0): n = .5 * n + .5 * (.5 + dirv[0] * (XX / W - .5) + dirv[1] * (YY / H - .5))
    q = k * (1 + 2 * soft) - soft; m = smarr((q - n) / soft + .5)[..., None]; f = a * (1 - m) + b * m
    if edge is not None: e = np.clip(1 - np.abs((q - n) / soft) * 1.7, 0, 1)[..., None]; f = f + e * np.float32(edge) * math.sin(math.pi * clamp(k)) ** .5
    return f


# ------------------------------------------------------------------ windows that can be switched on and off
class Lights:
    """Finds the lit windows in a painting, takes them out, and gives each one its own switch."""
    def __init__(s, name, thr=.13, minl=.40, y0=.30, x0=0.0):
        im = paint(name).im; q = cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA); warm = q[..., 0] - q[..., 2]; l = q @ L3; base = cv2.GaussianBlur(l, (0, 0), 14); m = ((warm > thr) & (l > minl) & (l > base * 1.22) & (YY > y0 * H) & (XX > x0 * W)).astype(np.uint8); n, lab, st, ce = cv2.connectedComponentsWithStats(m, connectivity=8); keep = [i for i in range(1, n) if 2 <= st[i, 4] <= 900]
        s.lab = np.zeros((H, W), np.int32)
        for j, i in enumerate(keep): s.lab[lab == i] = j + 1
        s.n = len(keep); s.c = ce[keep]; s.area = st[keep, 4]; g = cv2.dilate((s.lab > 0).astype(np.uint8), np.ones((5, 5), np.uint8)); s.soft = cv2.GaussianBlur(cv2.dilate(m, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 1.6)
        near = cv2.morphologyEx((q * 255).astype(np.uint8), cv2.MORPH_OPEN, np.ones((9, 9), np.uint8)); near = cv2.GaussianBlur(near, (0, 0), 4).astype(np.float32) / 255; k = cv2.GaussianBlur(g.astype(np.float32), (0, 0), 1.6)[..., None]; s.on = q; s.off = q * (1 - k) + near * np.float32([.62, .74, .95]) * .82 * k
        # nearest-window map, so that the glow around a window belongs to its switch
        _, li = cv2.distanceTransformWithLabels((s.lab == 0).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); idx = np.zeros(li.max() + 1, np.int32); idx[li[s.lab > 0]] = s.lab[s.lab > 0]; s.near = idx[li]; s.order = np.random.default_rng(5).permutation(s.n) if s.n else np.zeros(0, int)
    def lit(s, level):
        """level: array of n brightnesses 0..1 -> full picture in the painting's own frame"""
        v = np.concatenate([[0], level]).astype(np.float32)[s.near]; v = cv2.GaussianBlur(v, (0, 0), 1.2)[..., None]; return s.off * (1 - v) + s.on * v
@functools.lru_cache(3)
def lights(name, *a): return Lights(name, *a)


# ------------------------------------------------------------------ the block of world, rendered by diorama.py
class Block:
    def __init__(s, shot): s.f = sorted(glob.glob(f"{DIO}/{shot}/[0-9]*.png")); s.f = [x for x in s.f if ".tmp." not in x]; assert s.f, shot; q = f"{DIO}/{shot}/fps"; s.fps = float(open(q).read()) if os.path.exists(q) else 8; s.sec = (len(s.f) - 1) / s.fps
    @functools.lru_cache(4)
    def raw(s, i): im = cv2.imread(s.f[int(clamp(i, 0, len(s.f) - 1))]); return im
    @functools.lru_cache(3)
    def flow(s, i):
        a, b = (cv2.cvtColor(cv2.resize(s.raw(j), (960, 540), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY) for j in (i, i + 1)); d = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); return d.calc(a, b, None), d.calc(b, a, None)
    def at(s, t, zoom=1.0, oy=0.0, ox=0.0):
        """Frames between the rendered ones follow the motion of the picture."""
        x = clamp(t * s.fps, 0, len(s.f) - 1.001); i = int(x); k = x - i; a, b = s.raw(i), s.raw(i + 1); h, w = a.shape[:2]
        if k > .02:
            fa, fb = (cv2.resize(q, (w, h)) * (w / 960) for q in s.flow(i)); yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); P = []
            for im, fl, m in ((a, fa, k), (b, fb, 1 - k)):       # what has just come into the picture exists in one of the two frames only
                u, v = xx - fl[..., 0] * m, yy - fl[..., 1] * m; P.append((cv2.remap(im, u, v, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float32), (1 - m) * np.clip(np.minimum(np.minimum(u, w - 1 - u), np.minimum(v, h - 1 - v)) / 6 + 1, 1e-3, 1)))
            n = P[0][1] + P[1][1]; q = P[0][0] * (P[0][1] / n)[..., None] + P[1][0] * (P[1][1] / n)[..., None]
        else: q = a
        z = W / w * zoom; M = np.float32([[z, 0, W / 2 - z * w / 2 + ox], [0, z, H / 2 - z * h / 2 + oy]]); q = cv2.warpAffine(q, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)[..., ::-1].astype(np.float32) / 255; return np.clip(q, 0, 1)
@functools.lru_cache(4)
def block(shot): return Block(shot if not STANDIN or glob.glob(f"{DIO}/{shot}/[0-9]*.png") else "intro")


# ------------------------------------------------------------------ the ruler: every age is ten times the last, so the whole past slides into the first tenth
AGES = [(10, "ten years"), (100, "a hundred years"), (1e3, "a thousand years"), (1e4, "ten thousand years"), (1e5, "a hundred thousand years"), (1e6, "a million years"), (1e7, "ten million years"), (1e8, "a hundred million years"), (2.5e8, "two hundred and fifty million years"), (6e8, "six hundred million years"), (1e9, "a billion years"), (5e9, "five billion years"), (7.5e9, "seven and a half billion years"), (1e14, "a hundred trillion years")]
RX0, RX1, RY = 420, 1500, 910
SHADE = {3: (270, .52), 4: (270, .52), 5: (330, .72), 7: (330, .70), 8: (330, .74)}       # how far up, and how much, the picture is darkened under the number where it is bright
def commas(v): return f"{int(v):,}"
def ruler(f, t, k, dur=4.6, y=RY, a=1.0):
    """The step into age k. The line zooms out; everything before is squeezed towards this evening."""
    al = window(t, 0, dur, .9, 1.0) * a
    if al <= 0: return f
    v, name = AGES[k]; v0 = AGES[k - 1][0] if k else 1.0; u = smoother((t - .55) / 2.0); span = v0 * (v / v0) ** u; X = lambda q: RX0 + (RX1 - RX0) * min(q / span, 1.15); up, dk = SHADE.get(k, (230, .42)); f *= 1 - al * dk * smarr((YY - y + up) / 260)[..., None]
    polyline(f, [(RX0, y), (RX1, y)], BONE, .8 * al, 1.7)
    for q, _ in AGES[:k + 1]:
        x = X(q)
        if x > RX1 + 2: continue
        e = 1 if q == v else .55; polyline(f, [(x, y - (15 if q == v else 9)), (x, y)], BONE, .95 * al * e * clamp((x - RX0) / 14), 1.6)
        if q == v0 and k: text(f, commas(q), x, y + 42, 24, "sans", (.62, .615, .59), al * clamp((x - RX0 - 170) / 260), anchor="c")
    point(f, RX0, y, AMBER, al, 3.0); text(f, "this evening", RX0, y + 42, 25, "sans", AMBER, al * .9, anchor="c"); q = al * ramp(t, 1.7, 2.6); text(f, commas(v), RX1, y - 34, 84, "serif2", BONE, q, anchor="r", track=8); text(f, "years", RX1, y + 42, 25, "sans", (.74, .735, .71), q, anchor="r"); return f
def yearmark(f, s, a):
    """Where we are, small, lower left."""
    if a > 0 and s: f[H - 260:] *= 1 - .34 * a * smarr((YY[H - 260:] - (H - 260)) / 210)[..., None]; point(f, 100, H - 90, AMBER, .9 * a, 2.6); text(f, s, 122, H - 81, 26, "sans", (.90, .89, .86), a)
    return f
def note(f, s, a, x=W - 96, y=H - 81, anchor="r"):
    if a > 0: text(f, s, x, y, 23, "sans", (.80, .795, .77), a * .95, anchor=anchor)
    return f

def path_reveal(f, pts, k, color=BONE, a=1.0, w=1.6, glow_=0.0):
    """Draw the first part of a line."""
    if k <= 0: return f
    pts = np.asarray(pts, np.float32)
    if k >= 1: return polyline(f, pts, color, a, w, glow_)
    s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(pts, axis=0).T))]); L_ = s[-1] * k; i = int(np.searchsorted(s, L_)); i = max(1, i); q = (L_ - s[i - 1]) / max(1e-6, s[i] - s[i - 1]); e = pts[i - 1] + (pts[min(i, len(pts) - 1)] - pts[i - 1]) * clamp(q); return polyline(f, np.vstack([pts[:i], e]), color, a, w, glow_)
