"""Cut-out animation engine: puppets drawn by the art model, posed/warped/lip-synced on twos, multiplane camera."""
import numpy as np, cv2, json, os, math, random, functools, zlib
R = '/tmp/claude-0/s/580219458783/scratchpad'
W, H, FPS = 1920, 1080, 24
cv2.setNumThreads(1)
SPR = f'{R}/art/sprites'

# ------------------------------------------------------------------ easing / tracks
def ease(k, u):
    u = min(max(u, 0.), 1.)
    if k == 'lin': return u
    if k == 'in': return u * u * u
    if k == 'out': return 1 - (1 - u) ** 3
    if k == 'io': return u * u * (3 - 2 * u)
    if k == 'back': s = 2.2; v = u - 1; return v * v * ((s + 1) * v + s) + 1
    if k == 'bounce':
        if u < 1 / 2.75: return 7.5625 * u * u
        if u < 2 / 2.75: u -= 1.5 / 2.75; return 7.5625 * u * u + .75
        if u < 2.5 / 2.75: u -= 2.25 / 2.75; return 7.5625 * u * u + .9375
        u -= 2.625 / 2.75; return 7.5625 * u * u + .984375
    if k == 'elastic': return 1 if u >= 1 else (0 if u <= 0 else 1 + 2 ** (-9 * u) * math.sin((u - .08) * 2 * math.pi / .33))
    if k == 'step': return 1. if u >= 1 else 0.
    return u

class Track:
    """keyframes: (t_start, duration, target, ease)"""
    def __init__(s, v): s.v0 = v; s.k = []
    def to(s, t, v, dur=0., e='io'): s.k.append((t, dur, v, e)); return s
    def __call__(s, t):
        v = s.v0
        for (a, d, tv, e) in s.k:
            if t < a: break
            v = tv if d <= 0 else v + (tv - v) * ease(e, (t - a) / d)
        return v

# ------------------------------------------------------------------ images
@functools.lru_cache(maxsize=40)
def load_rgba(path):
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    if im is None: raise FileNotFoundError(path)
    if im.ndim == 2: im = cv2.cvtColor(im, cv2.COLOR_GRAY2BGRA)
    if im.shape[2] == 3: im = np.dstack([im, np.full(im.shape[:2], 255, np.uint8)])
    a = im[..., 3:].astype(np.float32) / 255
    im = im.astype(np.float32); im[..., :3] *= a
    return im.round().astype(np.uint8)

@functools.lru_cache(maxsize=24)
def load_bg(name):
    p = name if os.path.isabs(name) else f'{R}/art/bgx/{name}.png'
    im = cv2.imread(p, cv2.IMREAD_COLOR)
    if im is None: raise FileNotFoundError(p)
    return im

@functools.lru_cache(maxsize=200)
def meta(char, pose): return json.load(open(f'{SPR}/{char}/{pose}.json'))

@functools.lru_cache(maxsize=90)
def sprite(char, pose, vis, blink, lod):
    """premultiplied BGRA with mouth and eye patches applied, downsampled by lod"""
    d = f'{SPR}/{char}/{pose}'
    im = load_rgba(d + '.png'); m = meta(char, pose)
    im = im.copy()
    def patch(key):
        if key not in m.get('patches', {}): return
        x, y = m['patches'][key]; p = load_rgba(f'{d}.{key}.png'); h, w = p.shape[:2]
        a = p[..., 3:].astype(np.float32) / 255
        roi = im[y:y + h, x:x + w].astype(np.float32); base_a = roi[..., 3:] / 255
        if m.get('ext') and key != 'blink': base_a = np.maximum(base_a, a); im[y:y + h, x:x + w, 3] = (base_a[..., 0] * 255).round()      # jaw may leave the silhouette
        out = p[..., :3] * base_a + roi[..., :3] * (1 - a)       # keep silhouette
        im[y:y + h, x:x + w, :3] = out.clip(0, 255)
    if vis and vis != 'base': patch(vis if vis in m.get('patches', {}) else {'round': 'open', 'teeth': 'small', 'small': 'open', 'wide': 'open'}.get(vis, vis))
    if blink: patch('blink')
    if lod != 1: im = cv2.resize(im, None, fx=lod, fy=lod, interpolation=cv2.INTER_AREA)
    return im

_noise = None
def boil(k):
    global _noise
    if _noise is None:
        rng = np.random.RandomState(7); _noise = []
        for i in range(4):
            n = rng.randn(2, 40, 40).astype(np.float32); _noise.append(np.stack([cv2.GaussianBlur(c, (0, 0), 1.3) for c in n]))
        _noise = [n / np.abs(n).max() for n in _noise]
    return _noise[k % 4]

# ------------------------------------------------------------------ compositing
def blend(dst, src, x0, y0, alpha=1.):
    """src premultiplied BGRA uint8 over dst BGR uint8 at x0,y0 (already clipped)"""
    h, w = src.shape[:2]; roi = dst[y0:y0 + h, x0:x0 + w]
    a = src[..., 3]
    if alpha < 1: src = (src * alpha).astype(np.uint8); a = src[..., 3]
    ia = cv2.merge([255 - a] * 3)
    cv2.multiply(roi, ia, roi, scale=1 / 255.); cv2.add(roi, src[..., :3], roi)

STANDS = {c: d['stand'] for c, d in json.load(open(f'{R}/art/rig.json')).items()} if os.path.exists(f'{R}/art/rig.json') else {}
# how big each performer plays: (head tilt deg, nod, body lean deg, seconds a gesture is held)
ACT = dict(wendell=(7.5, 1.1, 2.0, (.45, 1.0)), denise=(4.5, .7, .9, (.9, 1.9)), gary=(7.0, .5, 1.6, (1.0, 2.0)), craig=(4.0, .5, 1.6, (.7, 1.5)), barb=(6.5, 1.0, 1.8, (.5, 1.1)), coffin=(6.5, 1.2, 2.2, (.4, .9)), harold=(7.5, 1.1, 0., (.5, 1.1)), karen=(7.0, 1.0, 1.4, (.5, 1.1)), timmy=(2.5, .6, .3, (1., 2.)), doctor=(1.6, .35, 0., (1.5, 2.5)))
INBED = {'harold'}                                       # drawn together with furniture: only the head may act
@functools.lru_cache(maxsize=600)
def gestures(char, st, dur):
    """keyed head poses for one line: a new attitude every beat, never a sine wave"""
    A = ACT.get(char, ACT['wendell']); r = random.Random(zlib.crc32(f'{char}{st:.2f}'.encode())); o = []; t = 0.; sg = r.choice((-1, 1))
    while t < dur: o.append((t, sg * r.uniform(.35, 1.) * A[0], r.uniform(-.6, 1.) * A[1], sg * r.uniform(.3, 1.) * A[2])); sg = -sg if r.random() < .75 else sg; t += r.uniform(*A[3])
    return o
def gesture(char, says, t2):
    a = b = c = 0.
    for (st, info) in says:
        q = t2 - st
        if q < 0 or q > info['dur'] + .45: continue
        p = (0., 0., 0.)
        for (g, *v) in gestures(char, round(st, 2), info['dur']):
            if q >= g: u = ease('back', (q - g) / .25); p = tuple(x + (y - x) * u for x, y in zip(p, v)) if q - g < .25 else tuple(v)
        if q > info['dur']: u = 1 - ease('io', (q - info['dur']) / .45); p = tuple(x * u for x in p)
        a, b, c = p
    return a, b, c
NODART = {'karen', 'timmy', 'doctor', 'denise', 'barb'}
class Actor:
    def __init__(s, char, pose, x, y, h=800, flip=False, z=0, head=1., seed=None, talk=1., still=False, par=1., anchor='foot'):
        s.anchor = anchor; s.stand = STANDS.get(char, 2.)
        s.char, s.z, s.flip = char, z, flip
        s.poses = [(-1, pose, 'cut')]
        s.x, s.y, s.h = Track(x), Track(y), Track(h)
        s.rot, s.sx, s.sy, s.alpha, s.head, s.jx = Track(0), Track(1), Track(1), Track(1), Track(0), Track(0)
        s.flips = [(-1, flip)]; s.says = []; s.pins = []; s.talk = talk; s.still = still; s.par = par
        s.rng = random.Random(zlib.crc32((char + str(seed)).encode())); s.blinks = None; s.noblink = False; s.eyes = []; s.vis_over = []; s.boil = 1.
        s.tint = None; s.looks = None; s.look_over = []; s.shadow = .26 if anchor == 'foot' else 0; s.dart = 1.
    def pose_at(s, t):
        cur = s.poses[0]
        for p in s.poses:
            if p[0] <= t + 1e-6: cur = p
        return cur
    def draw(s, frame, t, cam, talkinfo):
        t2 = math.floor(t * 12 + 1e-6) / 12.                       # on twos
        t0, pose, tr = s.pose_at(t2); m = meta(s.char, pose)
        a = s.alpha(t)
        if a <= 0.003: return
        fl = [f for tt, f in s.flips if tt <= t2 + 1e-6][-1]
        # ---- speech
        vis, env, senv = 'base', 0., 0.
        rest = 'closed' if 'closed' in m.get('patches', {}) and m.get('rest', 'base') == 'closed' else m.get('rest', 'base')
        vis = rest
        for (st, info) in s.says:
            if st <= t2 < st + info['dur']:
                i = min(int((t2 - st) * FPS), len(info['vis']) - 1)
                vis = info['vis'][i]; env = info['env'][i]; senv = info['senv'][i]
                if vis == 'closed' and 'closed' not in m.get('patches', {}): vis = 'base'
        for (st, en, v) in s.vis_over:
            if st <= t2 < en: vis = v
        # ---- blink
        if s.blinks is None:
            s.blinks = []; q = s.rng.uniform(.3, 2.5)
            while q < 240: s.blinks.append(q); q += s.rng.choice([.28, 2.1, 3.0, 3.9, 5.2]) + s.rng.random()
        bl = (not s.noblink) and any(b <= t2 < b + .13 for b in s.blinks)
        for (st, en, v) in s.eyes:
            if st <= t2 < en: bl = v
        # ---- body dynamics
        sx, sy = s.sx(t2), s.sy(t2); rot = s.rot(t2); hr = s.head(t2)
        ph = s.rng.__hash__() % 7 if False else (zlib.crc32(s.char.encode()) % 100) / 16.
        if not s.still:
            br = math.sin(t2 * 2.1 + ph) * (.15 if s.char in INBED else 1); sy *= 1 + .006 * br; sx *= 1 - .004 * br
            hr += 1.1 * math.sin(t2 * .9 + ph * 2)
        if env > 0:
            k = s.talk
            if s.char not in INBED: sy *= 1 + .035 * k * (senv - .35); sx *= 1 - .022 * k * (senv - .35)
        ga, gb, gc = gesture(s.char, s.says, t2) if s.says else (0., 0., 0.); hr += ga * s.talk; rot += gc * s.talk
        nod = (gb * .030 + (.045 * (senv - .35) * ACT.get(s.char, (0, 1))[1] if env > 0 else 0)) * m.get('headh', 400) * s.talk
        dt = t2 - t0
        if tr == 'pop' and t0 >= 0 and dt < .42:
            seq = [(1.12, .84), (.93, 1.09), (1.03, .97), (.99, 1.01), (1, 1)]
            i = min(int(dt * 12), 4); sx *= seq[i][0]; sy *= seq[i][1]
        elif tr == 'big' and t0 >= 0 and dt < .5:
            seq = [(1.3, .62), (.78, 1.28), (1.1, .9), (.96, 1.05), (1.01, .99), (1, 1)]
            i = min(int(dt * 12), 5); sx *= seq[i][0]; sy *= seq[i][1]
        # ---- placement
        scale = s.h(t) / m['h']; cx, cy, z = cam; z = 1 + (z - 1) * s.par
        X_, Y_ = s.x(t), s.y(t)
        if s.anchor == 'head': X_ += (m['foot'][0] - m['head'][0]) * scale * (-1 if fl else 1); Y_ += (m['foot'][1] - m['head'][1]) * scale
        px = (X_ - (960 + (cx - 960) * s.par)) * z + W / 2 + s.jx(t) * (1 if int(t * 24) % 2 else -1) * z
        py = (Y_ - (540 + (cy - 540) * s.par)) * z + H / 2
        k = scale * z
        lod = 1.
        for q in (.5, .25):
            if k <= q * 1.15: lod = q
        im = sprite(s.char, pose, vis, bl, lod); ih, iw = im.shape[:2]; k = k / lod
        fx, fy = m['foot'][0] * lod, m['foot'][1] * lod
        # bounds
        rx = max(fx, iw - fx) * k * sx; top = fy * k * sy; bot = (ih - fy) * k * sy
        ex = 40 + abs(math.sin(math.radians(rot))) * max(top, rx) + abs(hr) * k * 6
        x0, x1 = int(max(0, px - rx - ex)), int(min(W, px + rx + ex)); y0, y1 = int(max(0, py - top - ex)), int(min(H, py + bot + ex))
        if x1 - x0 < 2 or y1 - y0 < 2: return
        if s.shadow and a > .5:
            sw = m['h'] / s.stand * scale * z * 1.0; sh = sw * .13; gx, gy = px, py + sh * .1; lift = 1.
            X0, X1, Y0, Y1 = int(max(0, gx - sw)), int(min(W, gx + sw)), int(max(0, gy - sh * 1.6)), int(min(H, gy + sh * 1.6))
            if X1 > X0 + 2 and Y1 > Y0 + 2:
                yy, xx = np.ogrid[Y0:Y1, X0:X1]; e = np.clip((1 - ((xx - gx) / (sw * .66)) ** 2 - ((yy - gy) / sh) ** 2) * 3.2, 0, 1) * s.shadow; roi = frame[Y0:Y1, X0:X1]; roi[:] = (roi * (1 - e[..., None])).astype(np.uint8)
        # low-res inverse map
        g = 8; gw, gh = max(2, (x1 - x0) // g + 2), max(2, (y1 - y0) // g + 2)
        X = np.linspace(x0, x1 - 1, gw, dtype=np.float32)[None].repeat(gh, 0); Y = np.linspace(y0, y1 - 1, gh, dtype=np.float32)[:, None].repeat(gw, 1)
        lx, ly = X - px, Y - py
        if rot: c_, s_ = math.cos(math.radians(-rot)), math.sin(math.radians(-rot)); lx, ly = lx * c_ - ly * s_, lx * s_ + ly * c_
        lx = lx / (k * sx) * (-1 if fl else 1); ly = ly / (k * sy)
        ux, uy = fx + lx, fy + ly
        if 'neck' in m and (hr or nod):
            nx, ny = m['neck'][0] * lod, m['neck'][1] * lod; fall = m.get('neckfall', 90) * lod
            w = np.clip((ny + fall * .5 - uy) / fall, 0, 1); w = w * w * (3 - 2 * w)
            if s.char in INBED: hh = m['headh'] * lod; q = np.sqrt(((ux - m['head'][0] * lod) / (hh * .80)) ** 2 + ((uy - m['head'][1] * lod) / (hh * .66)) ** 2); e = np.clip((1.42 - q) / .42, 0, 1); w = w * e * e * (3 - 2 * e)
            uy = uy - w * nod * lod
            th = np.radians(-hr) * w * (-1 if fl else 1); c_, s_ = np.cos(th), np.sin(th)
            dx, dy = ux - nx, uy - ny; ux, uy = nx + dx * c_ - dy * s_, ny + dx * s_ + dy * c_
        for (name, fdx, fdy, rad) in s.pins:
            q = m.get('pins', {}).get(name, name if isinstance(name, (tuple, list)) else None)
            if q is None: continue
            qx, qy = q[0] * lod, q[1] * lod; rr = rad * lod
            w = np.exp(-((ux - qx) ** 2 + (uy - qy) ** 2) / (2 * rr * rr)); ux = ux - w * fdx(t2) * lod; uy = uy - w * fdy(t2) * lod
        if 'jaw' in m and env > .05:
            jx, jy, jr = [q * lod for q in m['jaw']]; w = np.exp(-(((ux - jx) / 1.35) ** 2 + (uy - jy) ** 2) / (2 * jr * jr)); uy = uy - w * jr * .42 * min(env, 1.) * (1 if int(t2 * 12) % 2 or env > .6 else .3)
        if m.get('eyes') and s.dart and not bl and s.char not in NODART:
            if s.looks is None:
                s.looks = []; q = s.rng.uniform(.4, 1.6)
                while q < 240: s.looks.append((q, s.rng.choice([(0, 0), (0, 0), (-.8, 0), (.8, .1), (.5, -.4), (-.5, .4)]))); q += s.rng.choice([.35, .9, 1.4, 2.2]) + s.rng.random() * .6
            lk = (0, 0)
            for q, v in s.looks:
                if q > t2: break
                lk = v
            for (st, en, v) in s.look_over:
                if st <= t2 < en: lk = v
            if lk != (0, 0):
                for ex, ey, erx, ery in m['eyes']:
                    qx, qy, rr = ex * lod, ey * lod, max(erx, ery) * lod * .62; w = np.exp(-((ux - qx) ** 2 + (uy - qy) ** 2) / (2 * rr * rr)) ** 1.5; ux = ux - w * lk[0] * s.dart * erx * lod * .42; uy = uy - w * lk[1] * s.dart * ery * lod * .34
        if s.boil:
            n = boil(int(t * 8) + zlib.crc32(s.char.encode())); amp = 1.15 * s.boil / max(k, .3)
            ux = ux + cv2.resize(n[0], (gw, gh)) * amp; uy = uy + cv2.resize(n[1], (gw, gh)) * amp
        mx = cv2.resize(ux.astype(np.float32), (x1 - x0, y1 - y0), interpolation=cv2.INTER_LINEAR); my = cv2.resize(uy.astype(np.float32), (x1 - x0, y1 - y0), interpolation=cv2.INTER_LINEAR)
        out = cv2.remap(im, mx, my, cv2.INTER_LINEAR if k < 1.3 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
        if s.tint is not None:
            tb, tg, tr_ = s.tint(t) if callable(s.tint) else s.tint
            out = out.astype(np.float32); out[..., 0] *= tb; out[..., 1] *= tg; out[..., 2] *= tr_; out[..., :3] = np.minimum(out[..., :3], out[..., 3:]); out = out.clip(0, 255).astype(np.uint8)
        blend(frame, out, x0, y0, a)

def draw_bg(frame, bg, cam, par=1., t=0, view=(960, 540, 1.)):
    """world (1920x1080, art cover-fitted) seen through a fixed view, then the moving camera"""
    cx, cy, z = cam; vx, vy, vz = view; ih, iw = bg.shape[:2]; k0 = max(W / iw, H / ih); z = 1 + (z - 1) * par; cx = 960 + (cx - 960) * par; cy = 540 + (cy - 540) * par
    ox, oy = (W - iw * k0) / 2, (H - ih * k0) / 2; k = k0 * vz * z
    M = np.float32([[k, 0, ((ox - vx) * vz + 960 - cx) * z + W / 2], [0, k, ((oy - vy) * vz + 540 - cy) * z + H / 2]])
    cv2.warpAffine(bg, M, (W, H), dst=frame, flags=cv2.INTER_LINEAR if k < 1.5 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101)
