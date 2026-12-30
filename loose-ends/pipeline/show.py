"""Shot language on top of the engine + parallel renderer."""
import sys, os, json, math, subprocess, time, functools, random
sys.path.insert(0, '/tmp/claude-0/s/580219458783/scratchpad/tools')
import numpy as np, cv2
from engine import *
from lines import IDX, plain
LIP = json.load(open(f'{R}/voices/lip.json')) if os.path.exists(f'{R}/voices/lip.json') else {}
def lip(i):
    if i in LIP: return LIP[i]
    d = .35 + .36 * len(plain(IDX[i][1]).split()); n = int(d * FPS) + 1; return dict(dur=d, vis=['open', 'open', 'closed', 'closed'] * (n // 4 + 1), env=[.6] * (n + 4), senv=[.5] * (n + 4))

class Prop:
    """any generated image as a layer: x,y = centre (or foot if anchor given) in world px; h = on-screen height"""
    def __init__(s, img, x=960, y=540, h=1080, z=0, rot=0, alpha=1, par=1., anchor=(.5, .5), boil=0, t0=-1, t1=1e9, twos=True, flip=False):
        s.img = img; s.x, s.y, s.h, s.rot, s.alpha = Track(x), Track(y), Track(h), Track(rot), Track(alpha); s.sx, s.sy = Track(1), Track(1)
        s.z, s.par, s.anchor, s.boil, s.t0, s.t1, s.twos, s.flip = z, par, anchor, boil, t0, t1, twos, flip
    def _im(s, lod):
        im = _prop_lod(s.img, lod) if isinstance(s.img, str) else (s.img if lod == 1 else cv2.resize(s.img, None, fx=lod, fy=lod, interpolation=cv2.INTER_AREA))
        return im
    def draw(s, frame, t, cam, _=None):
        if not (s.t0 <= t < s.t1): return
        t2 = math.floor(t * 12 + 1e-6) / 12. if s.twos else t; a = s.alpha(t)
        if a <= .003: return
        im = s._im(1); k0 = s.h(t2) / im.shape[0]; cx, cy, z = cam; z = 1 + (z - 1) * s.par
        lod = 1.
        for q in (.5, .25):
            if k0 * z <= q * 1.15: lod = q
        im = s._im(lod); k = k0 * z / lod; ih, iw = im.shape[:2]
        px = (s.x(t2) - (960 + (cx - 960) * s.par)) * z + W / 2; py = (s.y(t2) - (540 + (cy - 540) * s.par)) * z + H / 2
        r = math.radians(s.rot(t2)); c, si = math.cos(r), math.sin(r); kx, ky = k * s.sx(t2) * (-1 if s.flip else 1), k * s.sy(t2)
        ax, ay = s.anchor[0] * iw, s.anchor[1] * ih
        M = np.float32([[c * kx, -si * ky, 0], [si * kx, c * ky, 0]]); M[0, 2] = px - M[0, 0] * ax - M[0, 1] * ay; M[1, 2] = py - M[1, 0] * ax - M[1, 1] * ay
        P = M @ np.float32([[0, iw, iw, 0], [0, 0, ih, ih], [1, 1, 1, 1]]); x0, y0 = np.floor(np.maximum(P.min(1), 0)).astype(int); x1, y1 = np.ceil(np.minimum(P.max(1), [W, H])).astype(int)
        if x1 - x0 < 2 or y1 - y0 < 2: return
        M[0, 2] -= x0; M[1, 2] -= y0
        if s.boil:
            iM = cv2.invertAffineTransform(M); g = 14; gw, gh = (x1 - x0) // g + 2, (y1 - y0) // g + 2; n = boil(int(t * 8) + 1)
            X = np.linspace(0, x1 - x0 - 1, gw, dtype=np.float32)[None].repeat(gh, 0) + cv2.resize(n[0], (gw, gh)) * s.boil; Y = np.linspace(0, y1 - y0 - 1, gh, dtype=np.float32)[:, None].repeat(gw, 1) + cv2.resize(n[1], (gw, gh)) * s.boil
            mx = cv2.resize(iM[0, 0] * X + iM[0, 1] * Y + iM[0, 2], (x1 - x0, y1 - y0)); my = cv2.resize(iM[1, 0] * X + iM[1, 1] * Y + iM[1, 2], (x1 - x0, y1 - y0)); out = cv2.remap(im, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
        else: out = cv2.warpAffine(im, M, (x1 - x0, y1 - y0), flags=cv2.INTER_LINEAR if k < 1.4 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT)
        blend(frame, out, x0, y0, a)
@functools.lru_cache(maxsize=60)
def _prop_lod(p, lod):
    p2 = p if os.path.isabs(p) else f'{R}/art/props/{p}.png'
    im = load_rgba(p2); return im if lod == 1 else cv2.resize(im, None, fx=lod, fy=lod, interpolation=cv2.INTER_AREA)

class FG:
    """re-draw a polygon of the background in front of actors (counter tops, dashboards, beds)"""
    def __init__(s, bg, poly, z=50): s.bg, s.poly, s.z = bg, tuple(map(tuple, poly)), z
    def draw(s, frame, t, cam, _=None): Prop(_fg(s.bg, s.poly), 960, 540, 1080, twos=False).draw(frame, t, cam)
@functools.lru_cache(maxsize=12)
def _fg(bg, poly):
    b = load_bg(bg); h, w = b.shape[:2]; k = max(W / w, H / h); m = np.zeros((h, w), np.uint8); ox, oy = (W - w * k) / 2, (H - h * k) / 2
    pts = np.int32([[((x - ox) / k) * 8, ((y - oy) / k) * 8] for x, y in poly]); cv2.fillPoly(m, [pts], 255, cv2.LINE_AA, 3)
    im = np.dstack([(b.astype(np.float32) * (m[..., None] / 255.)).astype(np.uint8), m]); ch, cw = int(round(H / k)), int(round(W / k)); y0, x0 = (h - ch) // 2, (w - cw) // 2
    return im[y0:y0 + ch, x0:x0 + cw]

ALL = []
class Shot:
    def __init__(s, name, bg=None, cam=(960, 540, 1.), color=(0, 0, 0)):
        s.name, s.bg, s.color = name, bg, color; s.t = 0.; s.L = []; s.A = {}; s.audio = []; s.fx = []; s.bgpar = 1.; s.view = (960, 540, 1.); s.bgfn = None
        s.cx, s.cy, s.cz = Track(cam[0]), Track(cam[1]), Track(cam[2]); s.shakes = []; s.dur = None; s.caps = []; s.room = None; ALL.append(s)
    # --- cast & layers
    def actor(s, char, pose, x, y, h=800, name=None, **k): a = Actor(char, pose, x, y, h, seed=s.name, **k); s.A[name or char] = a; s.L.append(a); return a
    def prop(s, *a, **k): p = Prop(*a, **k); s.L.append(p); return p
    def fg(s, poly, z=50, bg=None): s.L.append(FG(bg or s.bg, poly, z))
    # --- time
    def wait(s, d): s.t += d; return s
    def pose(s, who, p, dt=0, tr='pop'): s.A[who].poses.append((s.t + dt, p, tr)); return s
    def flip(s, who, f, dt=0): s.A[who].flips.append((s.t + dt, f)); return s
    def say(s, i, pose=None, gap=.18, who=None, vol=1., fx=None, tr='pop', off=False, lead=.04, over=0.):
        """speak a line; over = seconds of overlap with the previous line"""
        s.t -= over; c = IDX[i][0]; a = None if off else s.A.get(who or c); inf = lip(i)
        if a is not None:
            if pose: a.poses.append((max(0, s.t - lead), pose, tr))
            a.says.append((s.t, inf))
        s.audio.append(('v', s.t, i, vol, fx)); s.caps.append((s.t, s.t + inf['dur'], i)); t0 = s.t; s.t += inf['dur'] + gap; return s
    def sfx(s, n, vol=.7, dt=0., rate=1., cut=None, pan=0., start=0., fade=0.): s.audio.append(('s', s.t + dt, n, vol, dict(rate=rate, cut=cut, pan=pan, start=start, fade=fade))); return s
    def music(s, n, vol=.35, dt=0., fin=.05, start=0.): s.audio.append(('m', s.t + dt, n, vol, dict(fin=fin, start=start))); return s
    def stop(s, dt=0., fade=.4): s.audio.append(('x', s.t + dt, None, 0, dict(fade=fade))); return s
    def amb(s, n, vol=.2): s.audio.append(('a', 0., n, vol, None)); return s
    # --- camera
    def cam(s, cx=None, cy=None, z=None, dur=0., e='io', dt=0.):
        for tr, v in ((s.cx, cx), (s.cy, cy), (s.cz, z)):
            if v is not None: tr.to(s.t + dt, v, dur, e)
        return s
    def shake(s, amp=14, dur=.4, dt=0.): s.shakes.append((s.t + dt, dur, amp)); return s
    def effect(s, fn, t0=None, t1=1e9): s.fx.append((s.t if t0 is None else t0, t1, fn)); return s
    def end(s, d=None): s.dur = max(s.t, .2) if d is None else d; return s
    @property
    def frames(s): return int(round((s.dur if s.dur is not None else s.t) * FPS))
    def render(s, n):
        t = n / FPS; jx = jy = 0.
        for (a, d, amp) in s.shakes:
            if a <= t < a + d: q = 1 - (t - a) / d; jx += amp * q * math.sin(n * 2.9 + 1) * (1 if n % 2 else -1); jy += amp * q * math.cos(n * 4.1)
        cx, cy, cz = s.cx(t), s.cy(t), s.cz(t); view = s.view
        if s.bg:                                                                                     # never look past the edge of the painting
            lim = lambda v, a, b: min(max(v, a), b) if a <= b else (a + b) / 2
            vx, vy, vz = view; vz = max(vz, 1.); view = (lim(vx, 960 / vz, 1920 - 960 / vz), lim(vy, 540 / vz, 1080 - 540 / vz), vz)
            if s.bgpar == 1.: cz = max(cz, 1.); cx = lim(cx, 960 - view[0] * vz + 960 / cz, 960 + (1920 - view[0]) * vz - 960 / cz); cy = lim(cy, 540 - view[1] * vz + 540 / cz, 540 + (1080 - view[1]) * vz - 540 / cz)
        cam = (cx + jx, cy + jy, cz); fr = np.empty((H, W, 3), np.uint8); fr[:] = s.color
        if s.bgfn: s.bgfn(fr, t, cam)
        elif s.bg: draw_bg(fr, load_bg(s.bg), cam, s.bgpar, t, view)
        for l in sorted(s.L, key=lambda q: q.z): l.draw(fr, t, cam, None)
        for (a, b, fn) in s.fx:
            if a <= t < b: r = fn(fr, t - a, n); fr = fr if r is None else r
        return fr

# ------------------------------------------------------------------ effects
def fx_flash(dur=.12, col=(255, 255, 255)):
    def f(fr, t, n):
        if t < dur: k = 1 - t / dur; return cv2.addWeighted(fr, 1 - k, np.full_like(fr, col), k, 0)
    return f
def fx_fade(d, out=True, col=(0, 0, 0)):
    def f(fr, t, n): k = min(1, t / d); k = k if out else 1 - k; return cv2.addWeighted(fr, 1 - k, np.full_like(fr, col), k, 0) if k > 0 else fr
    return f
@functools.lru_cache(maxsize=8)
def _vig(p): y, x = np.mgrid[0:H, 0:W].astype(np.float32); r = ((x / W - .5) ** 2 + (y / H - .5) ** 2) / .5; return np.clip(1 - p * r, 0, 1)[..., None]
def fx_vig(p=.9):
    def f(fr, t, n): return (fr * _vig(p)).astype(np.uint8)
    return f
def fx_grade(b=1., g=1., r=1., add=(0, 0, 0)):
    lut = np.stack([np.clip(np.arange(256) * k + a, 0, 255) for k, a in zip((b, g, r), add)], -1).astype(np.uint8)[None]
    def f(fr, t, n): return cv2.LUT(fr, lut)
    return f
def fx_flicker(seed=1, depth=.35, rate=.12):
    def f(fr, t, n):
        r = random.Random(seed * 1000 + n // 2)
        if r.random() < rate: return (fr * (1 - depth * r.random())).astype(np.uint8)
    return f
def fx_vhs(strength=1.):
    def f(fr, t, n):
        s = cv2.resize(fr, (640, 360), interpolation=cv2.INTER_AREA); yc = cv2.cvtColor(s, cv2.COLOR_BGR2YCrCb); ch = cv2.blur(yc[..., 1:], (17, 3)); ch = np.roll(ch, 5, 1); yc[..., 1:] = ch
        s = cv2.cvtColor(yc, cv2.COLOR_YCrCb2BGR).astype(np.float32); rng = np.random.RandomState(n); s += rng.randn(360, 640, 1) * 9 * strength
        for y in range(360):
            pass
        off = (np.sin(np.arange(360) * .05 + n * .7) * .8 + (rng.rand(360) - .5) * 1.2 * strength); by = int((n * 7) % 460) - 40; off[max(0, by):max(0, by + 22)] += rng.rand() * 14 * strength
        xm = (np.arange(640, dtype=np.float32)[None] + off[:, None]).astype(np.float32); ym = np.arange(360, dtype=np.float32)[:, None].repeat(640, 1); s = cv2.remap(s.clip(0, 255).astype(np.uint8), xm, ym, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        if by > 0: s[by:by + 3] = np.minimum(255, s[by:by + 3].astype(int) + 70).astype(np.uint8)
        o = cv2.resize(s, (W, H), interpolation=cv2.INTER_LINEAR); o[::4] = (o[::4] * .8).astype(np.uint8); o[1::4] = (o[1::4] * .9).astype(np.uint8); return cv2.convertScaleAbs(o, alpha=1.08, beta=6)
    return f
def fx_letterbox(h=120, d=.4):
    def f(fr, t, n): k = int(h * ease('out', t / d)); fr[:k] = 0; fr[H - k:] = 0
    return f
def fx_grain(a=7):
    def f(fr, t, n):
        g = _grain(a)[n % 6]; ox = (n * 397) % 200; g = np.roll(g, ox, 1); return cv2.add(cv2.subtract(fr, g[..., 0:1].repeat(3, 2)), g[..., 1:2].repeat(3, 2))
    return f
@functools.lru_cache(maxsize=2)
def _grain(a):
    rng = np.random.RandomState(3); o = []
    for i in range(6): g = cv2.GaussianBlur(rng.randn(H, W).astype(np.float32), (0, 0), .8) * a * 1.8; o.append(np.stack([np.clip(-g, 0, 255), np.clip(g, 0, 255)], -1).astype(np.uint8))
    return o

# ------------------------------------------------------------------ parallel render
def _seg(args):
    i, a, b, scale, out = args; s = ALL[i]; sz = (int(W * scale) // 2 * 2, int(H * scale) // 2 * 2)
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{sz[0]}x{sz[1]}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', '-pix_fmt', 'yuv420p', '-threads', '1', out + '.tmp.mp4'], stdin=subprocess.PIPE)
    try:
        for n in range(a, b):
            f = s.render(n); p.stdin.write((f if scale == 1 else cv2.resize(f, sz, interpolation=cv2.INTER_AREA)).tobytes())
    except Exception as e:
        import traceback; print('SHOT FAIL', s.name, n, repr(e)); traceback.print_exc(); p.stdin.close(); p.wait(); raise
    p.stdin.close(); p.wait(); os.rename(out + '.tmp.mp4', out); return i, a, b
def still(name, t, path, scale=.5):
    s = next(q for q in ALL if q.name == name); f = s.render(int(t * FPS)); cv2.imwrite(path, cv2.resize(f, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)); return f
