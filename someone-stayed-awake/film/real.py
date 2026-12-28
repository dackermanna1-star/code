"""The stage of this film: a camp that can be relit, the real sky of 780,000 years ago, real footage, and the mark that says what was found and what is a guess.

Frames are float32 RGB in display space, 0..1. Every scene is a pure function of time. The tools of the two earlier films do the rest (stage.py, engine.py).
"""
import functools, glob, math, os, sys
import cv2, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.append(os.path.join(HERE, "../../view-from-here/film"))
from stage import *                                                        # noqa: F401,F403
import sky as SKYF
VIEW, FIREAT = 38.0, (.75, 4.7)
SKYW = dict(gold=("late_afternoon", 104, 1.0), night=("moonrise", 170, .020), moon=("moonrise", 150, .05), dawn=("dawn", 62, .35), sunrise=("sunrise", 64, .7), morning=("morning", 78, 1.0), midmorning=("mid_morning", 105, 1.0), noon=("noon", 180, 1.0), afternoon=("afternoon", 255, 1.0), late=("late_afternoon", 280, 1.0), sunset=("sunset", 297, 1.0), dusk=("dusk_1", 298, .5), dusk2=("dusk_2", 298, .35))
ROOT = os.path.join(WORK, "..")

def filmic(x):
    """linear light -> the screen: a soft filmic curve. A little of every colour leaks into the others, as on film, so that a flame burns out to a warm white and not to yellow"""
    x = np.maximum(x, 0); x = x * .90 + (x @ np.float32([.45, .45, .10]))[..., None] * np.float32([.10, .10, .085]); y = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14); return np.sqrt(np.clip(y, 0, 1)) ** .909
def lin(f): return np.clip(f, 0, 1) ** 2.2
def flick(t, seed=0, deep=.16):
    """how bright the fire is just now: 1 on average, never the same twice"""
    s = seed * 7.3; return 1 + deep * (.55 * math.sin(t * 9.1 + s + 1.7 * math.sin(t * 2.3 + s)) + .35 * math.sin(t * 17.3 + 2 * s + 2.1 * math.sin(t * 3.7)) + .6 * math.sin(t * 1.27 + s) * math.sin(t * .61 + 2 + s))


# ------------------------------------------------------------------ footage
def cover(im, zoom=1.0, cx=.5, cy=.5, rot=0.0, out=(W, H)):
    h, w = im.shape[:2]; k = max(out[0] / w, out[1] / h) * zoom; M = cv2.getRotationMatrix2D((w * cx, h * cy), rot, k); M[0, 2] += out[0] / 2 - w * cx; M[1, 2] += out[1] / 2 - h * cy
    # never look past the edge of the picture
    if not rot: M[0, 2] = min(0, max(out[0] - k * w, M[0, 2])); M[1, 2] = min(0, max(out[1] - k * h, M[1, 2]))
    return cv2.warpAffine(im, M, out, flags=cv2.INTER_CUBIC if k > 1 else cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE)
class Foot:
    """Real footage, as numbered frames in WORK/clips/NAME."""
    def __init__(s, name): s.f = sorted(glob.glob(f"{WORK}/clips/{name}/*.jpg")); assert s.f, name; q = f"{WORK}/clips/{name}/fps"; s.fps = float(open(q).read()) if os.path.exists(q) else 24.0; s.sec = len(s.f) / s.fps
    @functools.lru_cache(4)
    def raw(s, i): return cv2.imread(s.f[int(clamp(i, 0, len(s.f) - 1))])[..., ::-1].astype(np.float32) / 255
    @functools.lru_cache(2)
    def flow(s, i):
        a, b = (cv2.cvtColor(cv2.resize((s.raw(j) * 255).astype(np.uint8), (960, 540), interpolation=cv2.INTER_AREA), cv2.COLOR_RGB2GRAY) for j in (i, i + 1)); d = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); return d.calc(a, b, None), d.calc(b, a, None)
    def at(s, t, slow=False):
        """slow: frames in between follow the motion (for slow motion); otherwise the nearest real frame is shown"""
        x = clamp(t * s.fps, 0, len(s.f) - 1.001); i = int(x + (0 if slow else .5)); k = x - i
        if not slow or k < .03: return s.raw(i)
        a, b = s.raw(i), s.raw(i + 1); h, w = a.shape[:2]; fa, fb = (cv2.resize(q, (w, h)) * (w / 960) for q in s.flow(i)); yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); return cv2.remap(a, xx - fa[..., 0] * k, yy - fa[..., 1] * k, 1, borderMode=cv2.BORDER_REPLICATE) * (1 - k) + cv2.remap(b, xx - fb[..., 0] * (1 - k), yy - fb[..., 1] * (1 - k), 1, borderMode=cv2.BORDER_REPLICATE) * k
@functools.lru_cache(6)
def foot(name): return Foot(name)
def tone(f, gain=1.0, gamma=1.12, sat=.78, warm=.0, green=.35, lift=0.0):
    """One look for footage from many cameras: quieter colour, greens pulled towards olive, a little more weight in the shadows."""
    f = np.clip(f * gain, 0, 1); l = (f @ L3)[..., None]; g = np.clip(f[..., 1:2] - np.maximum(f[..., 0:1], f[..., 2:3]), 0, 1); f = l + (f - l) * sat; f = f + g * green * np.float32([1.0, -.35, -.25]); f = np.clip(f, 0, 1); f = np.where(f < .5, .5 * (2 * f) ** gamma, 1 - .5 * (2 * (1 - f)) ** (gamma * .92)); return np.clip(f * np.float32([1 + warm, 1, 1 - warm]) + lift, 0, 1).astype(np.float32)
def live(name, t, zoom=(1.0, 1.05), c=(.5, .5), start=0.0, speed=1.0, d=6.0, slow=None, **k):
    p = foot(name); u = clamp(t / max(d, .1)); z = lerp(*zoom, u) if isinstance(zoom, tuple) else zoom; f = cover(p.at(start + t * speed, speed < .9 if slow is None else slow), z, *c); return tone(f, **k) if k.get("sat", 1) is not None else f


# ------------------------------------------------------------------ the sky, then
@functools.lru_cache(1)
def catalogue(): return SKYF.load(f"{ROOT}/stars/hyg.csv")
@functools.lru_cache(8)
def starfield(years=-780000):
    R = catalogue(); U, M, D = SKYF.at(R, years); ci = np.array([r[7] for r in R], np.float32); k = np.clip((ci + .3) / 1.9, 0, 1)[:, None]; col = np.where(k < .4, np.float32([.70, .82, 1.0]) * (1 - k / .4) + np.float32([1, .97, .93]) * (k / .4), np.float32([1, .97, .93]) * (1 - (k - .4) / .6) + np.float32([1.0, .70, .42]) * ((k - .4) / .6)); return U.astype(np.float32), M.astype(np.float32), col.astype(np.float32)
@functools.lru_cache(1)
def index(): return {r[8]: i for i, r in enumerate(catalogue())}
def eq(ra_h, dec): a, d = math.radians(ra_h * 15), math.radians(dec); return np.array([math.cos(d) * math.cos(a), math.cos(d) * math.sin(a), math.sin(d)])
def lookat(c, up=(0, 0, 1), roll=0.0):
    """camera axes (right, up, forward) looking at direction c on the celestial sphere, seen from inside"""
    f = np.asarray(c, float); f /= np.linalg.norm(f); r = np.cross(f, up); r /= np.linalg.norm(r); u = np.cross(r, f); a = math.radians(roll); return np.stack([r * math.cos(a) + u * math.sin(a), u * math.cos(a) - r * math.sin(a), f])
def project(M, F, V): v = np.atleast_2d(V) @ M.T; z = np.maximum(v[:, 2], 1e-6); return W / 2 + F * v[:, 0] / z, H / 2 - F * v[:, 1] / z, v[:, 2]
@functools.lru_cache(1)
def milky(): return np.load(f"{WORK}/sky/mw.npy").astype(np.float32)
def heavens(M, F, years=-780000, t=0.0, a=1.0, mw=1.0, lim=7.6, gain=1.0, twinkle=.25, skylight=.012):
    """The night sky through a camera with axes M (celestial) and focal length F in pixels. Real stars where they were; the Milky Way as Gaia maps it (NASA SVS)."""
    yy, xx = np.mgrid[0:270, 0:480].astype(np.float32) * 4 + 1.5; v = np.stack([(xx - W / 2) / F, -(yy - H / 2) / F, np.ones_like(xx)], -1) @ M.astype(np.float32); v /= np.linalg.norm(v, axis=-1, keepdims=True); m = milky(); h, w = m.shape[:2]; ra = np.arctan2(v[..., 1], v[..., 0]); g = cv2.remap(m, ((.5 - ra / (2 * math.pi)) % 1 * w).astype(np.float32), ((.5 - np.arcsin(np.clip(v[..., 2], -1, 1)) / math.pi) * h).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP); g = cv2.GaussianBlur(g, (0, 0), .7); g = cv2.resize(g, (W, H), interpolation=cv2.INTER_CUBIC); g = np.maximum(g, 0); l = (g @ L3)[..., None]; g = (l + (g - l) * .55) * np.float32([1.0, .97, 1.02]); g = g / np.maximum(l, 1e-4) * np.power(l, .78) * .95; f = g * mw + np.float32([.55, .75, 1.0]) * skylight
    U, mag, col = starfield(years); ok = mag < lim; U, mag, col = U[ok], mag[ok], col[ok]; x, y, z = project(M, F, U); q = (z > .05) & (x > -20) & (x < W + 20) & (y > -20) & (y < H + 20); x, y, mag, col = x[q], y[q], mag[q], col[q]; fl = 10 ** (-.4 * (mag - 2.0)); s = np.random.default_rng(3).random((len(U), 2))[q]; tw = 1 + twinkle * np.sin(t * (3 + 9 * s[:, 0]) + 6.28 * s[:, 1]) * np.sin(t * (1.3 + 3 * s[:, 1]) + 3); L = np.zeros((H, W, 3), np.float32); faint = fl < .25; amp = np.minimum(fl, 9) ** .50 * gain * tw
    splat(L, x[faint], y[faint], (amp[faint] * 1.5).astype(np.float32), .80, col[faint].astype(np.float32))
    for i in np.where(~faint)[0]: e = amp[i]; r = 1.05 + .62 * min(e, 4) ** .8; glow(L, x[i], y[i], r, tuple(map(float, col[i])), min(1.4, .55 + .55 * e)); glow(L, x[i], y[i], r * 6, tuple(map(float, col[i])), min(.22, .05 * e))
    return (f + L) * a
def groundsky(cam, lens, lst=5.2, lat=33.0, t=0.0, **k):
    """The same sky from the shore: the camera of the camp, a sidereal time in hours."""
    R = np.asarray(cam)[:3, :3]; th, ph = math.radians(lst * 15), math.radians(lat); up = np.array([math.cos(ph) * math.cos(th), math.cos(ph) * math.sin(th), math.sin(ph)]); east = np.array([-math.sin(th), math.cos(th), 0.0]); north = np.cross(up, east); b = math.radians(VIEW); fw = north * math.cos(b) + east * math.sin(b); rt = east * math.cos(b) - north * math.sin(b); B = np.stack([rt, fw, up]); return heavens(np.stack([R[:, 0], R[:, 1], -R[:, 2]]) @ B, W / 36 * lens, t=t, **k)


# ------------------------------------------------------------------ the camp
class Camp:
    """One camera, one cast; every light is a layer. mix() adds them, puts the right sky behind, and moves the eye a little."""
    def __init__(s, cam, who=""):
        s.tag = f"{WORK}/camp/{cam}{'_' + who if who else ''}"; q = np.load(s.tag + "_depth.npz"); s.cam, s.lens = q["cam"], float(q["lens"]); z = q["z"]; h, w = z.shape; s.id = cv2.resize(q["id"], (W, H), interpolation=cv2.INTER_NEAREST); s.z = cv2.resize(z, (W, H), interpolation=cv2.INTER_LINEAR if w >= W else cv2.INTER_NEAREST); near = max(.4, float(np.percentile(z, 1))); s.d = np.clip(near / np.maximum(s.z, near), 0, 1); d = cv2.resize(s.d, (960, 540), interpolation=cv2.INTER_AREA); s.D = cv2.resize(cv2.GaussianBlur(cv2.dilate(d, np.ones((5, 5), np.uint8)), (0, 0), 2.0), (W, H)); s.fx, s.fy = s.px(FIREAT[0], FIREAT[1], None); s.water = (s.id == 1).astype(np.float32); s.people = cv2.GaussianBlur((s.id == 3).astype(np.float32), (0, 0), 1.2)[..., None]
    def px(s, x, y, z=None):
        z = -.05 if z is None else z; v = np.linalg.inv(s.cam) @ np.array([x, y, z, 1.0]); k = W / 36 * s.lens / max(-v[2], .05); s.k = k; return W / 2 + v[0] * k, H / 2 - v[1] * k
    @functools.lru_cache(9)
    def layer(s, name):
        a = np.load(f"{s.tag}_{name}.npy").astype(np.float32); a = cv2.resize(a, (W, H), interpolation=cv2.INTER_CUBIC) if a.shape[1] != W else a; c = np.maximum(a[..., :3], 0)
        if name == "fire": l = cv2.GaussianBlur(c @ L3, (0, 0), 6)[..., None]; c = c * ((l + .0016) / .11) ** -.40          # the eye gets used to a fire: what's near it is held back, what's far from it is lifted
        return c, np.clip(a[..., 3:], 0, 1)
    @functools.lru_cache(9)
    def sky(s, name):
        f, brg, e = SKYW[name]; h = cv2.imread(f"{ROOT}/ph/a/s/qwantani_{f}_puresky.hdr", cv2.IMREAD_UNCHANGED)[..., ::-1]; h_, w_ = h.shape[:2]; F = W / 36 * s.lens; v = np.stack([(XX - W / 2 + .5) / F, -(YY - H / 2 + .5) / F, -np.ones_like(XX)], -1) @ s.cam[:3, :3].T.astype(np.float32); v /= np.linalg.norm(v, axis=-1, keepdims=True); b = VIEW + 90 - np.degrees(np.arctan2(v[..., 1], v[..., 0])); return cv2.remap(h, ((.6 + (b - brg) / 360) % 1 * w_).astype(np.float32), ((.5 - np.arcsin(np.clip(v[..., 2], -1, 1)) / math.pi) * h_).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP) * e
    def light(s, w, t=0.0, stars=0.0, lst=5.2, fire=None, ev=1.0, haze=0.0, hazec=(.55, .62, .72)):
        """w: {light: strength}. Returns linear light, before the eye moves."""
        L = np.zeros((H, W, 3), np.float32); A = None; S = np.zeros((H, W, 3), np.float32)
        for k, v in w.items():
            if v <= 0: continue
            q, A = s.layer(k); L += q * v
            if k not in ("fire", "ember"): nd = {"night": 1.0, "dawn": .42, "sunrise": .40, "dusk": .50, "dusk2": .55}.get(k, .55); S += s.sky(k) * v * nd; L -= q * v * s.water[..., None] * (1 - nd ** .5)          # a graduated filter, as on a real camera: sky and water are held back
        if A is None: A = s.layer("fire")[1]
        if haze: m = (np.clip(s.z / 9000, 0, 1) ** .6 * haze * (s.id == 2))[..., None]; L = L * (1 - m) + m * np.float32(hazec) * float(np.mean(S) + 1e-4)
        if stars > 0: q = lin(groundsky(s.cam, s.lens, lst, t=t)) * stars; S += q; r = cv2.resize(cv2.GaussianBlur(cv2.resize(q, (W // 4, H // 4), interpolation=cv2.INTER_AREA)[::-1], (0, 0), 2.25, sigmaY=5.5), (W, H), interpolation=cv2.INTER_LINEAR); hz = int(np.clip(H / 2 + W / 36 * s.lens * math.tan(math.asin(np.clip(-s.cam[2, 2], -1, 1))), 1, H - 1)); r = np.roll(r, 2 * hz - H, 0); L += r * s.water[..., None] * .45
        return (L + S * (1 - A)) * ev
    def flames(s, L, t, size=1.0, a=1.0, clipname="flame", seed=0.0, speed=1.0):
        """Real flames on the hearth, in linear light."""
        if a <= 0 or not glob.glob(f"{WORK}/clips/{clipname}/*.jpg"): return L
        p = foot(clipname); im = p.at((t * speed + seed) % (p.sec - .1), speed < .9); h, w = im.shape[:2]; hh = .62 * size * s.k; k = hh / h; ww = int(w * k); hh = int(hh); im = cv2.resize(im, (max(ww, 2), max(hh, 2)), interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_LINEAR); x0, y0 = int(s.fx - ww / 2), int(s.fy - hh * .93); X0, Y0, X1, Y1 = max(0, x0), max(0, y0), min(W, x0 + ww), min(H, y0 + hh)
        if X1 > X0 and Y1 > Y0:
            q = lin(cv2.GaussianBlur(im, (0, 0), .8 + .0012 * hh)); q[..., 1] = np.maximum(q[..., 1], .27 * q[..., 0]); q[..., 2] = np.maximum(q[..., 2], .035 * q[..., 0]); q = q[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0] * s.front(X0, Y0, X1, Y1) * a; L[Y0:Y1, X0:X1] += q * np.float32([1.9, 1.55, 1.2])
            g = np.zeros((H // 8, W // 8, 3), np.float32); u0, v0, u1, v1 = X0 // 8, Y0 // 8, X1 // 8, Y1 // 8  # light in the smoke and the damp air around it
            if u1 > u0 and v1 > v0: g[v0:v1, u0:u1] = cv2.resize(q, (u1 - u0, v1 - v0), interpolation=cv2.INTER_AREA); r = max(3.0, hh / 8 * .33); L += cv2.resize(cv2.GaussianBlur(g, (0, 0), r) * .30 + cv2.GaussianBlur(g, (0, 0), r * 3.2) * .42, (W, H), interpolation=cv2.INTER_LINEAR) * np.float32([1.0, .82, .62]) * (1 - .8 * s.people)
        return L
    def front(s, x0, y0, x1, y1):
        """what stands before the fire hides it"""
        v = np.linalg.inv(s.cam) @ np.array([*FIREAT, .1, 1.0]); return cv2.GaussianBlur((s.z[y0:y1, x0:x1] > -v[2] - .22).astype(np.float32), (0, 0), 1.0)[..., None]
    def view(s, L, dx=0.0, dy=0.0, zoom=1.02, push=0.0, cx=.5, cy=.5, pivot=.05, ripple=None):
        f = filmic(L); px, py = cx * W, cy * H; bx, by = (XX - px) / zoom + px, (YY - py) / zoom + py; x, y = bx, by
        for _ in range(3): d = cv2.remap(s.D, x, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) - pivot; k = 1 + push * d; x = (bx - px) / k + px - dx * d; y = (by - py) / k + py - dy * d
        if ripple is not None: x = (x + ripple[0]).astype(np.float32); y = (y + ripple[1]).astype(np.float32)
        s.vx = lambda u, v: ((u - px) * zoom * (1 + push * (.5 - pivot)) + px, (v - py) * zoom * (1 + push * (.5 - pivot)) + py); return cv2.remap(f, x, y, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101).clip(0, 1)
@functools.lru_cache(4)
def camp(cam, who=""): return Camp(cam, who)
def daymix(h):
    """The light of one hour (0..24) as a mix of the photographed skies."""
    K = [(0, "night"), (4.9, "night"), (5.7, "dawn"), (6.25, "sunrise"), (7.6, "morning"), (9.5, "midmorning"), (12, "noon"), (15, "afternoon"), (17, "late"), (18.1, "sunset"), (18.7, "dusk"), (19.2, "dusk2"), (20, "night"), (24, "night")]
    for (a, n), (b, m) in zip(K, K[1:]):
        if a <= h <= b: u = smooth((h - a) / (b - a)); return {n: 1.0} if n == m else {n: 1 - u, m: u}
    return {"night": 1.0}
EV = dict(night=1.25, moon=1.2, dawn=.80, sunrise=.40, morning=.52, midmorning=.50, noon=.45, afternoon=.48, late=.50, sunset=.50, dusk=.62, dusk2=.85)          # how far the eye opens for each


# ------------------------------------------------------------------ found, or guessed
def mark(f, s, a, found=True, x=96, y=H - 84, size=25, sub=None, color=None):
    """The film's one sign: a filled circle for what was dug up and measured, an empty one for a guess."""
    if a <= 0: return f
    w = textmask(s, "sans", size, 0)[1]; h = 60 if not sub else 92; m = np.clip(1.25 - np.hypot((XX[y - 170:y + 110, :int(w) + 420] - x - w * .4) / (w * .62 + 210), (YY[y - 170:y + 110, :int(w) + 420] - y + 6) / 120), 0, 1) ** 1.2; z_ = f[y - 170:y + 110, :int(w) + 420]; lum = float((z_[120:200, 90:int(w) + 150] @ L3).mean()); z_ *= 1 - (.42 + .26 * clamp(lum * 2.2)) * a * m[..., None]
    c = color or (AMBER if found else BONE); (disc(f, x + 8, y - 8, 7.2, c, a) if found else ring(f, x + 8, y - 8, 6.8, c, a * .95, 1.7)); text(f, s, x + 34, y, size, "sans", (.92, .91, .88), a)
    if sub: text(f, sub, x + 34, y + 33, 20, "sans", (.66, .655, .63), a)
    return f
def photo(im, t, d, zoom=(1.02, 1.08), c=(.5, .5), c2=None): u = smooth(t / max(d, .1)); c2 = c2 or c; return cover(im, lerp(*zoom, u), lerp(c[0], c2[0], u), lerp(c[1], c2[1], u))
@functools.lru_cache(8)
def pic(path, long=0):
    im = cv2.imread(path if path[0] == "/" else f"{ROOT}/{path}"); assert im is not None, path; k = long / max(im.shape[:2]) if long else 1; im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA) if k < 1 else im; return im[..., ::-1].astype(np.float32) / 255
