"""One frame of one lake, at any hour of three thousand years. Everything here is lit in linear light and developed at the end."""
from core import *
import OpenEXR
def exr(f): c = OpenEXR.File(f).channels(); return np.ascontiguousarray(next(iter(c.values())).pixels.astype(np.float32)) if len(c) == 1 else np.dstack([c[k].pixels.astype(np.float32) for k in "RGBA"])
HZ = 600; EYE = 2.6; F_ = 960 / math.tan(math.radians(44 * 1920 / 2304 / 2))
@functools.lru_cache(1)
def _view():
    q = np.load(f"{WORK}/data/view.npz"); g = lambda k: q[k].astype(np.float32); D, SX, SY, Z = g("D"), g("SX"), g("SY"), g("Z"); x = (D.shape[1] - W) // 2; D, SX, SY, Z = (a[-460:, x:x + W] for a in (D, SX, SY, Z)); return D, cv2.GaussianBlur(SX, (0, 0), .8), cv2.GaussianBlur(SY, (0, 0), .8), Z
@functools.lru_cache(8)
def _obj(what):
    o = {}
    for sd in ("up", "dn"):
        for p in ("sky", "sun", "fire"):
            f = f"{WORK}/ren/lake_{what}_{sd}_{p}.exr"
            if os.path.exists(f): i = exr(f); o[sd, p] = np.ascontiguousarray(i if sd == "up" else np.roll(i[::-1], 2 * HZ - H, 0))
    return o
@functools.lru_cache(2)
def _stars(n=2600, seed=8):
    r = np.random.default_rng(seed); im = np.zeros((HZ, W), np.float32); m = r.random(n) ** 5
    for x, y, k in zip(r.integers(2, W - 2, n), r.integers(2, HZ - 2, n), m): im[y, x] += .12 + 1.6 * k; im[y, x + 1] += .5 * k; im[y + 1, x] += .4 * k
    return cv2.GaussianBlur(im, (0, 0), .7) * 1.8
@njit(parallel=True, cache=True, fastmath=True)
def _water(up, dn, out, t, hz, eye, f, chop, deep, n0, wind, rx, rz, rt, ice):
    """up: everything above the waterline, mirrored for the far reflection. dn: things standing in the water, already seen from below (premultiplied, with alpha)."""
    h, w = up.shape[:2]; nh, nw = n0.shape
    def smp(u, v): u %= nw; v %= nh; a = int(u); b = int(v); fu = u - a; fv = v - b; a1 = (a + 1) % nw; b1 = (b + 1) % nh; return (n0[b, a] * (1 - fu) + n0[b, a1] * fu) * (1 - fv) + (n0[b1, a] * (1 - fu) + n0[b1, a1] * fu) * fv
    for y in prange(hz, h):
        d = eye * f / (y - hz + .5); 
        for x in range(w):
            X = (x - w / 2) * d / f; sx = 0.0; sz = 0.0
            for k in range(5):                                               # five sizes of ripple; each fades out once it is too small to see
                s = 7.0 * 2.1 ** k; am = .72 ** k * .8 * min(1.0, 9000.0 / (d * d * s * .55 + 1)); 
                if am < .01: continue
                U = X * s + t * wind * (3 + 2 * k); V = d * s * .55 + t * (5 + 3 * k); e = 1.4; a = smp(U, V); sx += (smp(U + e, V) - a) * am; sz += (smp(U, V + e) - a) * am
            if rt > 0:                                                       # rings spreading from the place where something went in
                q = math.sqrt((X - rx) ** 2 + (d - rz) ** 2) + 1e-3; g = math.exp(-((q - rt * .62) / (.35 + rt * .16)) ** 2) * math.exp(-rt * .16) * .030 * min(1.0, 2.2 / (q + .3) + .35); wv = math.sin((q - rt * .62) * 11.0) * g * 5; sx += wv * (X - rx) / q; sz += wv * (d - rz) / q
            sx *= chop; sz *= chop; dx = sx * f * .55; dy = sz * f * 1.9; far = min(1.0, d / 900.0)
            yy = 2 * hz - y - (math.sqrt(dy * dy + 1600.0) - 22) * min(1.0, (y - hz) / 60.0) - dy * .5; xx = min(max(x + dx, 0.0), w - 1.001); yy = min(max(yy, 0.0), hz - 1.001); a = int(xx); b = int(yy); fu = xx - a; fv = yy - b
            y2 = min(max(y + dy * .8, hz + 0.0), h - 1.001); b2 = int(y2); fr = .05 + .95 * (1 - min(1.0, (y - hz) / f / math.sqrt(1 + ((y - hz) / f) ** 2) + max(-sz * 1.2, -.05))) ** 4.2; fr = min(max(fr, 0.0), 1.0); al = 0.0
            for q in range(5): bb = int(min(max(y2 + (q - 2) * (2.5 + abs(dy) * .20 + (y - hz) * .075), hz + 0.0), h - 1.0)); al += (dn[bb, a, 3] * (1 - fu) + dn[bb, a + 1, 3] * fu) * .2
            for c in range(3):
                r = 0.0; o = 0.0
                for q in range(5):                                       # water is never perfectly smooth: each point mirrors a short streak
                    m = (q - 2) * (2.5 + abs(dy) * .20 + (y - hz) * .075); bb = int(min(max(yy + m, 0.0), hz - 1.0)); r += (up[bb, a, c] * (1 - fu) + up[bb, a + 1, c] * fu) * .2; bb = int(min(max(y2 + m, hz + 0.0), h - 1.0)); o += (dn[bb, a, c] * (1 - fu) + dn[bb, a + 1, c] * fu) * .2
                r = r * (1 - al) + o; out[y, x, c] = r * fr * (1 - ice) + deep[c] * (1 - fr * .8) + ice * r * .5
SKY = {  # zenith, middle, horizon, glow colour, glow place (x, height), haze colour, haze km, sky light, sun light, fire light, snow, stars, deep water, exposure
    "dawn": dict(z=(.030, .055, .105), m=(.13, .17, .235), h=(.62, .47, .36), g=(1.6, .72, .26), gx=.66, gs=.20, hz=(.40, .345, .32), km=30, sky=(.17, .20, .26), sun=(1.0, .55, .28), fire=1.0, snow=.55, stars=.10, deep=(.004, .009, .013), ex=1.9),
    "dusk": dict(z=(.012, .022, .050), m=(.040, .055, .095), h=(.26, .155, .125), g=(.55, .20, .09), gx=.30, gs=.24, hz=(.150, .105, .105), km=34, sky=(.052, .066, .10), sun=(.22, .10, .06), fire=1.25, snow=.55, stars=.75, deep=(.002, .004, .007), ex=2.1),
    "night": dict(z=(.003, .005, .012), m=(.006, .010, .022), h=(.016, .021, .038), g=(.02, .02, .03), gx=.5, gs=.3, hz=(.012, .016, .028), km=36, sky=(.010, .013, .022), sun=(0, 0, 0), fire=1.0, snow=.5, stars=1.6, deep=(.0007, .001, .002), ex=2.6),
    "grey": dict(z=(.21, .235, .26), m=(.30, .32, .34), h=(.44, .45, .45), g=(.10, .10, .09), gx=.55, gs=.3, hz=(.40, .415, .42), km=11, sky=(.30, .32, .34), sun=(.03, .03, .03), fire=0, snow=.4, stars=0, deep=(.010, .014, .016), ex=1.35),
    "white": dict(z=(.36, .39, .43), m=(.47, .50, .53), h=(.62, .64, .65), g=(.12, .11, .10), gx=.6, gs=.3, hz=(.60, .62, .64), km=9, sky=(.52, .54, .57), sun=(.05, .05, .05), fire=0, snow=1.0, stars=0, deep=(.014, .018, .021), ex=1.25),
    "now": dict(z=(.010, .024, .062), m=(.040, .072, .135), h=(.30, .235, .215), g=(.75, .33, .15), gx=.34, gs=.20, hz=(.165, .145, .165), km=42, sky=(.060, .080, .125), sun=(.12, .07, .05), fire=.42, snow=.5, stars=.35, deep=(.002, .005, .009), ex=2.0)}
def lamp(p, a): return {k: (tuple(lerp(np.array(v), np.array(a[k]), p)) if isinstance(v, tuple) else lerp(v, a[k], p)) for k, v in SKY["night"].items()} if False else None
def blend(a, b, k):
    A, B = SKY[a], SKY[b]; return {q: (tuple(np.array(A[q]) * (1 - k) + np.array(B[q]) * k) if isinstance(A[q], tuple) else lerp(A[q], B[q], k)) for q in A}
_yy = np.linspace(0, 1, HZ, dtype=np.float32)[:, None]; _xx = np.linspace(0, 1, W, dtype=np.float32)[None, :]
def lake(t, what=None, sky="dawn", chop=1.0, wind=1.0, objs=1.0, ring=None, clouds=.5, lights=0.0, smoke=0.0, cam=(0, 0, 1.0), fade=None, town=0.0, ice=0.0, develop=True):
    S = sky if isinstance(sky, dict) else SKY[sky]; c3 = lambda k: np.array(S[k], np.float32)[None, None]; up = np.empty((H, W, 3), np.float32)
    v = _yy[..., None]; s = c3("z") * (1 - ssa(v, 0, .62)) + c3("m") * ssa(v, 0, .62); s = s * (1 - ssa(v, .45, 1.0)) + c3("h") * ssa(v, .45, 1.0); gl = np.exp(-((_xx - S["gx"]) / (S["gs"] * 1.7)) ** 2 - ((1 - _yy) / .30) ** 2)[..., None]; s = s + c3("g") * gl * .55
    if clouds:
        n = slide(cloud(21, base=120), t * 1.4, 0, 1.0, W // 2, HZ // 2) * .55 + slide(cloud(33, base=60), t * 2.2, 80, 1.2, W // 2, HZ // 2) * .45; M = np.float32([[.62, 0, 0], [0, 2.7, 0]]); n = cv2.warpAffine(n, M, (W // 2, HZ // 2), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REFLECT); n = cv2.resize(ssa(n, .47, .72), (W, HZ))[..., None]; lit = c3("h") * .55 + c3("g") * (gl * .85 + .06) + c3("m") * .35; s = s * (1 - n * clouds * .75) + (lit * (.35 + .65 * ssa(v, .1, .9))) * n * clouds * .75
    if S["stars"] > .02: s = s + (_stars() * S["stars"] * .22 * (1 - ssa(_yy, .55, .98)) * (.8 + .2 * np.sin(_xx * 900 + _yy * 700 + t * 3)))[..., None] * (1 - .8 * (n if clouds else 0))
    D, SX, SY, Z = _view(); k = HZ - 460; land = D > 0; sh = np.clip(.34 - SX * 1.05 + SY * .55, .05, 1.3); sn = ssa(Z, 1500 - 900 * max(0, S["snow"] - .5) * 2, 2300 - 1100 * max(0, S["snow"] - .5) * 2) * S["snow"]; alb = np.array([.045, .055, .045], np.float32) * (1 - sn[..., None]) + np.array([.82, .85, .92], np.float32) * sn[..., None] + ssa(D, 0, 8)[..., None] * 0
    L = alb * (c3("sky") * 1.6 + c3("sun") * .9 * sh[..., None]) * (.55 + sh[..., None]); hz = 1 - np.exp(-(D / S["km"]) ** .85); hc = c3("hz") * (1 - .25 * ssa((HZ - np.arange(k, HZ)) / 460.0, 0, .8)[:, None, None]) + c3("g") * gl[k:] * .30; low = np.exp(-((HZ - np.arange(k, HZ, dtype=np.float32)) / 26.0))[:, None] * .55; hz = np.clip(hz + low * (1 - hz) * ssa(D, 3, 30), 0, 1)[..., None]
    a = np.where(land, 1.0, 0.0).astype(np.float32); a = cv2.GaussianBlur(a, (0, 0), .7)[..., None]; G = L * (1 - hz) + hc * hz
    for _ in range(3): G = np.where(land[..., None], G, np.roll(G, -1, 0)); land = land | np.roll(land, -1, 0)
    s[k:] = s[k:] * (1 - a) + G * a
    if town:                                                                 # the far shore, once there is electricity
        r = np.random.default_rng(5); q = np.zeros((HZ, W), np.float32); X = (r.random(170) ** 1.0 * W).astype(int); Y = (HZ - 6 - np.abs(r.normal(0, 13, 170))).astype(int); q[np.clip(Y, 0, HZ - 1), np.clip(X, 0, W - 1)] = r.uniform(.3, 1.0, 170); q *= .85 + .15 * np.sin(np.arange(W) * 7.7 + t * 5)[None]; q = cv2.GaussianBlur(q, (0, 0), .9) * 5 + cv2.GaussianBlur(q, (0, 0), 5) * 9; s = s + q[..., None] * np.array([1.0, .62, .30], np.float32) * town * .55
    up[:HZ] = s; dn = np.zeros((H, W, 4), np.float32); top = None
    if what and objs > 0:
        o = _obj(what); fl = S["fire"] * (.88 + .08 * math.sin(t * 7.3) + .05 * math.sin(t * 12.9 + 1) + .04 * math.sin(t * 3.1)) * 1.0
        def dev(sd):
            a = o[sd, "sky"]; c = a[..., :3] * c3("sky")
            if (sd, "sun") in o: c = c + o[sd, "sun"][..., :3] * c3("sun")
            if (sd, "fire") in o: c = c + o[sd, "fire"][..., :3] * fl
            return c, a[..., 3:4]
        c, al = dev("up"); m = objs if fade is None else fade[..., None]
        hzf = float(np.interp(S["km"], (14, 26), (.20, .10))); hcol = c3("h") * .5 + c3("hz") * .5; yb = np.arange(H, dtype=np.float32)[:, None, None]; dep = np.clip(1 - np.abs(yb - HZ) / 60, 0, 1) * hzf; top = (c * (1 - dep) + hcol * dep * al, al, m); up[:HZ] = up[:HZ] * (1 - al[:HZ] * (m if np.isscalar(m) else m[:HZ])) + top[0][:HZ] * (m if np.isscalar(m) else m[:HZ]); c, al = dev("dn"); mm = m if np.isscalar(m) else m * 0 + float(np.mean(fade)); dn[..., :3] = c * mm; dn[..., 3:4] = al * mm
    if smoke and what == "village":
        for i, (sx, sy) in enumerate(((330, 440), (610, 455), (905, 470), (120, 430))):
            yy = np.arange(0, sy, dtype=np.float32)[:, None]; hh = (sy - yy); xc = sx + 26 * np.sin(hh * .012 - t * .35 + i) + hh * .20 + 9 * np.sin(hh * .045 - t * .9 + i * 2); wd = 5 + hh * .085; q = np.exp(-((np.arange(W, dtype=np.float32)[None] - xc) / wd) ** 2) * np.exp(-hh / 210) * np.minimum(1, hh / 14) * .5 * smoke; nn = slide(cloud(40 + i, base=36), 0, t * 26, 1.4, W, H)[:sy]; q = (q * (.35 + 1.1 * nn))[..., None]; up[:sy] = up[:sy] * (1 - q) + (c3("h") * .55 + c3("m") * .3) * q
    out = up.copy(); rt, rx, rz = (ring if ring else (0, 0, 0)); _water(up, dn, out, float(t), HZ, EYE, F_, float(chop), np.array(S["deep"], np.float32) * 1.5, cloud(77, 512, 512, base=26, octs=4), float(wind), float(rx), float(rz), float(rt), float(ice))
    if top is not None:
        c, al, m = top
        if np.isscalar(m): out[HZ:] = out[HZ:] * (1 - al[HZ:] * m) + c[HZ:] * m
        else: out[HZ:] = out[HZ:] * (1 - al[HZ:] * m[HZ:]) + c[HZ:] * m[HZ:]
    if not develop: return out, S["ex"]
    x, y, z = cam
    if z != 1 or x or y: M = np.float32([[1 / z, 0, W / 2 - W / 2 / z + x], [0, 1 / z, HZ - HZ / z + y]]); out = cv2.warpAffine(out, M, (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REFLECT)
    return develop_(out, S["ex"])
@njit(parallel=True, cache=True, fastmath=True)
def develop_(im, ex):
    o = np.empty_like(im)
    for y in prange(im.shape[0]):
        for x in range(im.shape[1]):
            for c in range(3): v = max(im[y, x, c], 0.0) * ex; v = v * (2.51 * v * .6 + .03) / (v * .6 * (2.43 * v * .6 + .59) + .14) if False else (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .4329510) + .238081); o[y, x, c] = max(v, 0.0) ** (1 / 2.2)
    return o
