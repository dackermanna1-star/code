"""Things the empty world is made of: the ground's own noise, a street, rooms, cars, a bicycle, and the lights of the Earth at night."""
from world import *
from scenes import scene
from timeline import T
import engine as _E, geo, stars, functools
from dog import dog, gait as dgait

stars.EPOCH = 2026; stars.V = stars.vecs(2026)
DIM = (.30, .33, .37); NIGHT = (.016, .018, .023)
def h1(*a): v = math.sin(sum(q * k for q, k in zip(a, (12.9898, 78.233, 37.719, 4.581)))) * 43758.5453; return v % 1

# ------------------------------------------------------------- the ground's noise
def _noise():
    r = np.random.default_rng(12); n = 1 << 15; f = np.fft.rfftfreq(n, 1 / 60); X = np.fft.rfft(r.normal(0, 1, n)); y = np.fft.irfft(X * np.exp(-((f - 5.5) / 4.2) ** 2) + .55 * X * np.exp(-((f - 13) / 5) ** 2), n); e = np.convolve(np.abs(r.normal(0, 1, n)), np.hanning(150), "same"); y *= .55 + .45 * e / e.mean(); return y / np.abs(y).max()
_NZ = cached("gone_noise", _noise)
def tremor(tt):
    """Ground motion (-1..1) at times tt (array)"""
    u = (np.asarray(tt) + 200) * 60 % (len(_NZ) - 2); i = u.astype(int); f = u - i; return _NZ[i] * (1 - f) + _NZ[i + 1] * f
def trace(c, t, y, h, amp, x0=0, x1=W, speed=150.0, col=INK, a=1.0, w=1.8, steps=(), fade=160, gap=None, scol=EMBER):
    """A pen drawing the ground's motion, newest at the right. amp(times) -> 0..1. steps: moments of single footsteps."""
    x = np.arange(x0, x1 + 1, 1.5); tt = t - (x1 - x) / speed; v = tremor(tt) * amp(tt) * h; blip = np.zeros_like(x)
    for s in steps: d = tt - s; blip += np.where(d > 0, np.exp(-d * 7.5) * np.sin(d * 46), 0) * h * .55
    al = np.clip(np.minimum((x - x0) / max(1, fade), 1), 0, 1)
    if gap: al = al * np.clip((np.abs(x - gap[0]) - gap[1]) / 90, 0, 1)
    n = 24
    for i in range(0, len(x) - 1, n):
        q = al[min(i + n // 2, len(x) - 1)]
        if q <= .01: continue
        s = slice(i, min(i + n + 1, len(x))); b = np.abs(blip[s]).max() / (h * .10 + 1e-6); c.drawPath(poly(np.stack([x[s], y - v[s] - blip[s]], 1)), P(mix(col, scol, clamp(b)), a * q, w + .8 * clamp(b)))
def flat(q): return lambda tt: np.full_like(tt, q)
def card(c, t, t0, t1, title, amp, steps=()):
    """Chapter card: the ground's trace, a little quieter each time."""
    backdrop(c, .85); cx, cy = W / 2, H / 2; k = S(t, t0 + .1, t0 + 1.0); out = 1 - S(t, t1 - .8, t1); words = title.split(" ")
    wd = tw(words[-1], 84, 300, .26) / 2 + 70
    trace(c, t, cy + 16, 120, amp, 0, W, 210, INK, .62 * k * out, 1.8, [t0 + .9 + s for s in steps], 260, (cx, wd))
    reveal(c, " ".join(words[:-1]), cx, cy - 62, t, t0 + .6, t1 - .1, 26, 400, INK, .75, track=.34, stag=.03); reveal(c, words[-1], cx, cy + 46, t, t0 + .85, t1 - .1, 84, 300, INK, 1, track=.26, stag=.06, dur=1.4)

# -------------------------------------------------------------- lights of the Earth
_ND = np.load(f"{ASSETS}/geo/night.npz"); NLON, NLAT, NB, NPOP, NREG, NNAMES, NPP = [_ND[k] for k in ("lon", "lat", "b", "pop", "region", "names", "npp")]; NNAMES = [str(n) for n in NNAMES]
def _xyz(lon, lat): lo, la = np.radians(lon), np.radians(lat); return np.stack([np.cos(la) * np.sin(lo), np.sin(la), np.cos(la) * np.cos(lo)], 1).astype(np.float32)
_NV = _xyz(NLON, NLAT)
def rotm(rot, tilt):
    r, t = math.radians(rot), math.radians(tilt); A = np.array([[math.cos(r), 0, -math.sin(r)], [0, 1, 0], [math.sin(r), 0, math.cos(r)]]); B = np.array([[1, 0, 0], [0, math.cos(t), -math.sin(t)], [0, math.sin(t), math.cos(t)]]); return (B @ A).astype(np.float32)
def citylights(c, cx, cy, R, rot, tilt, on=1.0, a=1.0, col=(1.0, .80, .52), gain=1.0):
    """Every town on Earth as a point of light. on: brightness for each place (array) or a number."""
    s = OUT(); w, h = int(W * s), int(H * s); M = rotm(rot, tilt); q = _NV @ M.T; vis = q[:, 2] > .02; X = ((cx + q[:, 0] * R) * s).astype(np.float32); Y = ((cy - q[:, 1] * R) * s).astype(np.float32); vis &= (X > 1) & (X < w - 2) & (Y > 1) & (Y < h - 2)
    v = NB * np.clip(q[:, 2] * 3.2, 0, 1) * (on if np.isscalar(on) else on.astype(np.float32)); vis &= v > .002; X, Y, v = X[vis], Y[vis], v[vis]; i, j = X.astype(int), Y.astype(int); fx, fy = X - i, Y - j; im = np.zeros(w * h, np.float32)
    for dx, dy, k in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)): im += np.bincount((j + dy) * w + i + dx, v * k, w * h).astype(np.float32)
    im = im.reshape(h, w); g = gain * clamp((R / 850) ** 1.1, .18, 2.2) * s * 1.5; z = cv2.resize(im, (w // 2, h // 2), interpolation=cv2.INTER_AREA) * 4; b1 = cv2.resize(cv2.GaussianBlur(z, (0, 0), 1.6 * s), (w, h)); b2 = cv2.resize(cv2.GaussianBlur(z, (0, 0), 7 * s), (w, h)); L = 1 - np.exp(-(im * .62 + b1 * .22 + b2 * .035 * 4) * g * .55)
    o = np.empty((h, w, 4), np.float32); hot = L ** 2
    for k in range(3): o[..., k] = L * (col[k] + (1 - col[k]) * hot * .8)
    o[..., 3] = 1; p = skia.Paint(); p.setBlendMode(ADD); p.setAlphaf(clamp(a)); c.drawImageRect(np_image(o), skia.Rect.MakeWH(W, H), LIN, p)
def earth(c, cx, cy, R, rot, tilt, k=1.0, land=.10, rim=.16, coast=0.0):
    c.drawCircle(cx, cy, R * 1.4, P(shader=rgrad((cx, cy), R * 1.4, [(COLD, 0), (COLD, 0), (COLD, rim * k), (COLD, 0)], [0, .69, .715, 1])))
    c.drawCircle(cx, cy, R, P(shader=rgrad((cx - R * .3, cy - R * .4), R * 1.6, [((.030, .040, .056), k), ((.012, .015, .022), k)])))
    if land: geo.globe_dots(c, cx, cy, R, rot, tilt, (.42, .52, .60), land * 3.4 * k, 1.5 + .5 * seg(R, 300, 1200))
    if coast: geo.globe_coast(c, cx, cy, R, rot, tilt, (.55, .66, .74), coast * k, 1.2)
def place(lon, lat, cx, cy, R, rot, tilt): x, y, z = geo.ortho(lon, lat, rot, tilt); return cx + float(x) * R, cy - float(y) * R, float(z)

# --------------------------------------------------------------- the street
def _facades(seed, x0, x1, hmin, hmax, wmin, wmax, gap=0):
    r = np.random.default_rng(seed); x = x0; L = []
    while x < x1: w = r.uniform(wmin, wmax); L.append((x, w, r.uniform(hmin, hmax), int(r.integers(1e6)))); x += w + (r.uniform(0, gap) if gap else 0)
    return L
_ROW = [_facades(3, -1400, 6400, 330, 760, 230, 430), _facades(9, -1000, 5000, 420, 900, 130, 300, 60), _facades(21, -800, 4200, 300, 820, 90, 220, 90)]
_TINT = [hexc("#a9654c"), hexc("#c9b48e"), hexc("#7d95a0"), hexc("#a3a68f"), hexc("#b58a6a")]
SKY = dict(day=dict(top=hexc("#86a7b0"), mid=hexc("#c9d6cc"), low=hexc("#f6e9cb"), far=hexc("#bccac2"), near=hexc("#2c3b40"), road=hexc("#66757700"[:7]), walk=hexc("#a3afa9"), glass=hexc("#a9c0be"), sun=(1, .93, .76)),
    dusk=dict(top=hexc("#141b2e"), mid=hexc("#4c3f59"), low=hexc("#d87850"), far=hexc("#63506a"), near=hexc("#0b0d14"), road=hexc("#171922"), walk=hexc("#282735"), glass=hexc("#3b3547"), sun=(1, .62, .36)),
    night=dict(top=hexc("#04060b"), mid=hexc("#080d16"), low=hexc("#101a28"), far=hexc("#0e1622"), near=hexc("#05070b"), road=hexc("#080a0f"), walk=hexc("#0d1118"), glass=hexc("#0b1019"), sun=(.5, .6, .8)),
    grey=dict(top=hexc("#7f8d92"), mid=hexc("#aeb9b9"), low=hexc("#d6d9d1"), far=hexc("#a6b1b1"), near=hexc("#2a3336"), road=hexc("#5d6668"), walk=hexc("#8d9695"), glass=hexc("#93a0a1"), sun=(1, 1, .95)))
def smix(a, b, t): a = SKY[a] if isinstance(a, str) else a; b = SKY[b] if isinstance(b, str) else b; return {k: mix(a[k], b[k], t) for k in a}
def street(c, p, cam=0.0, gy=850, lit=None, wild=0.0, snow=0.0, sun=None, rows=(2, 1, 0), lamps=0.0, skyfn=None, t=0.0, hs=1.0, bare=False):
    """A city street seen from across the road. lit(row, building, i, j) -> brightness of a window. wild: years of plants."""
    if not bare: c.drawRect(skia.Rect.MakeLTRB(-300, -300, W + 300, H + 300), P(shader=lgrad((0, 0), (0, gy), [p["top"], p["mid"], p["low"]], [0, .55, 1])))
    if skyfn: skyfn()
    if sun: glow(c, sun[0], sun[1], 1100, p["sun"], (.42 - .24 * p["low"][1]) * sun[2]); circle(c, sun[0], sun[1], sun[3] if len(sun) > 3 else 34, mix(p["sun"], (1, 1, 1), .5), sun[2])
    for d in rows:
        z = (1.0, .62, .36)[d]; fog = (.0, .52, .80)[d]; base = mix(p["near"], p["far"], fog); body = base if d else mix(p["near"], p["far"], .36); X0 = lambda x: (x - cam) * z + (0 if d == 0 else W * .5 * (1 - z)); path = skia.Path(); gl = skia.Path(); L = {}
        for n, (x, w, h, sd) in enumerate(_ROW[d]):
            X = X0(x); w_, h_ = w * z, h * (z ** .5 if d else 1) * hs
            if X > W + 40 or X + w_ < -40: continue
            tone = mix(mix(body, p["far"], .16 * h1(sd % 997, 3)), mix(_TINT[sd % 5], p["near"], 1 - .9 * max(p["far"])), .42 * clamp(max(p["far"]) * 1.4 - .3)) if d == 0 else body; c.drawRect(skia.Rect.MakeLTRB(X, gy - h_, X + w_ + 1, gy + 4), P(shader=lgrad((0, gy - h_), (0, gy), [tone, mix(tone, p["far"] if d else p["near"], .10 if d else .35)])))
            if d == 0: c.drawRect(skia.Rect.MakeLTRB(X - 5, gy - h_ - 9, X + w_ + 5, gy - h_ + 3), P(mix(tone, p["near"], .35)))
            gw, gh = (46, 74) if d == 0 else (26 * z / .62, 34 * z / .62); ww, wh = (19, 34) if d == 0 else (9 * z / .62, 15 * z / .62); nx = max(1, int((w_ - 24) // gw)); mx = (w_ - nx * gw) / 2 + (gw - ww) / 2
            for i in range(nx):
                for j in range(int((h_ - (150 if d == 0 else 30)) // gh)):
                    wx, wy = X + mx + i * gw, gy - h_ + 26 + j * gh; b = lit(d, n, i, j) if lit else 0
                    if b > .02: q = min(5, int(b * 5.99)); L.setdefault(q, skia.Path()).addRect(skia.Rect.MakeXYWH(wx, wy, ww, wh))
                    if b < .98: gl.addRect(skia.Rect.MakeXYWH(wx, wy, ww, wh))
            if d == 0:                                            # shop fronts and a door
                m = max(1, int(w_ // 150)); s = w_ / m
                for i in range(m):
                    q = h1(sd % 997, i); X1 = X + i * s
                    if q < .68: gl.addRect(skia.Rect.MakeLTRB(X1 + 14, gy - 112, X1 + s - 14, gy - 16)); c.drawRect(skia.Rect.MakeLTRB(X1 + 6, gy - 132, X1 + s - 6, gy - 112), P(mix(tone, p["near"], .55)))
                    else: c.drawRect(skia.Rect.MakeLTRB(X1 + s / 2 - 24, gy - 104, X1 + s / 2 + 24, gy), P(mix(tone, p["near"], .8)))
        c.drawPath(gl, P(mix(body, p["glass"], (.62, .35, .22)[d]), 1))
        for q, pa in L.items(): c.drawPath(pa, P(mix(mix(body, p["glass"], .5), GOLD, .16 + .17 * q), 1))
        if d and p is not None: c.drawRect(skia.Rect.MakeLTRB(0, gy - 380, W, gy + 2), P(shader=lgrad((0, gy - 380), (0, gy), [(p["low"], 0), (p["low"], .42)])))
    c.drawRect(skia.Rect.MakeLTRB(-300, gy, W + 300, gy + 46), P(mix(p["walk"], (1, 1, 1), .55 * snow))); c.drawRect(skia.Rect.MakeLTRB(-300, gy + 44, W + 300, gy + 52), P(mix(p["near"], p["walk"], .5))); c.drawRect(skia.Rect.MakeLTRB(-300, gy + 52, W + 300, H + 300), P(shader=lgrad((0, gy + 52), (0, H), [mix(p["road"], (1, 1, 1), .5 * snow), mix(mix(p["road"], p["near"], .35), (1, 1, 1), .35 * snow)])))
    for i in range(-2, 20): x = (i * 240 - cam * 1.12) % (240 * 20) - 300; c.drawRect(skia.Rect.MakeXYWH(x, gy + 142, 120, 7), P(mix(p["walk"], (1, 1, 1), .3), .55 * (1 - snow)))
    if lamps is not None:
        for i in range(-2, 9):
            x = i * 620 + 250 - cam; 
            if -200 < x < W + 200: lamp(c, x, gy + 30, 330, mix(p["near"], p["road"], .25), lamps(i) if callable(lamps) else lamps)
def lamp(c, x, y, h, col, on=0.0):
    c.drawPath(poly([(x - 4, y), (x - 2.4, y - h), (x + 2.4, y - h), (x + 4, y)], True), P(col)); p = skia.Path(); p.moveTo(x, y - h + 6); p.quadTo(x + 4, y - h - 14, x + 52, y - h - 12); c.drawPath(p, P(col, 1, 4)); c.drawRect(skia.Rect.MakeXYWH(x + 40, y - h - 16, 40, 7), P(col))
    if on > .01:
        c.drawRect(skia.Rect.MakeXYWH(x + 43, y - h - 9, 34, 4), P((1, .92, .74), on)); glow(c, x + 60, y - h - 6, 150, (1, .74, .42), .60 * on)
        c.drawPath(poly([(x + 46, y - h - 6), (x + 74, y - h - 6), (x + 176, y + 10), (x - 56, y + 10)], True), P(shader=lgrad((0, y - h), (0, y + 10), [((1, .72, .40), .20 * on), ((1, .72, .40), .02 * on)]))); c.drawOval(skia.Rect.MakeLTRB(x - 80, y - 10, x + 200, y + 22), P(shader=rgrad((x + 60, y + 6), 140, [((1, .70, .38), .34 * on), ((1, .70, .38), 0)])))

# ------------------------------------------------------------------ vehicles
_SED = "M-2.2,-.42 C-2.24,-.74 -2.12,-.84 -1.78,-.90 L-1.22,-.97 C-.92,-1.28 -.62,-1.44 -.12,-1.44 C.46,-1.44 .74,-1.27 1.08,-.96 C1.62,-.90 2.06,-.82 2.17,-.60 L2.22,-.36 L2.14,-.24 L-2.14,-.24 Z"
_VAN = "M-2.5,-.42 L-2.5,-2.0 C-2.5,-2.2 -2.4,-2.26 -2.2,-2.26 L1.05,-2.26 C1.45,-2.26 1.62,-2.0 1.92,-1.34 C2.3,-1.22 2.52,-1.1 2.54,-.8 L2.56,-.36 L2.46,-.26 L-2.44,-.26 Z"
_GLS = ["M-1.02,-.99 C-.80,-1.22 -.58,-1.33 -.20,-1.34 L-.20,-.99 Z", "M-.10,-1.345 C.36,-1.34 .60,-1.22 .88,-.97 L-.10,-.99 Z"]
@functools.lru_cache(None)
def _sp(d): return svg_path(d)
def car(c, x, y, u, col, a=1.0, face=1, glass=None, light=0.0, kind="car", roll=0.0, flat_=0.0):
    """u: pixels per metre. light: headlamps."""
    c.save(); c.translate(x, y); c.scale(u * face, u); c.drawPath(_sp(_SED if kind == "car" else _VAN), P(col, a)); g = glass or mix(col, (1, 1, 1), .22); w = mix(col, (0, 0, 0), .55)
    if kind == "car": [c.drawPath(_sp(q), P(g, a)) for q in _GLS]
    else: c.drawPath(_sp("M1.0,-2.02 L1.18,-2.02 C1.36,-1.94 1.5,-1.66 1.66,-1.34 L1.0,-1.34 Z"), P(g, a))
    for q in (-1.36, 1.36) if kind == "car" else (-1.6, 1.62):
        c.drawOval(skia.Rect.MakeLTRB(q - .335, -.67 + .06 * flat_, q + .335, 0), P(w, a)); circle(c, q, -.33, .17, mix(col, (1, 1, 1), .30), a)
        for k in range(3): e = roll + k * 2.094; c.drawLine(q, -.33, q + .15 * math.cos(e), -.33 + .15 * math.sin(e), P(w, a, .03))
    if light > 0: circle(c, 2.08, -.64, .07, (1, .95, .8), a * light); c.drawPath(poly([(2.1, -.7), (6.4, -1.3), (6.4, -.02), (2.1, -.56)], True), P(shader=lgrad((2.1, 0), (6.4, 0), [((1, .9, .7), .30 * light * a), ((1, .9, .7), 0)])))
    c.restore()
def bicycle(c, x, y, u, col, ph=0.0, a=1.0, face=1):
    c.save(); c.translate(x, y); c.scale(u * face, u); w = P(col, a, .030); f = P(col, a, .042); L = lambda *q: c.drawLine(*q, f)
    for q in (-.52, .54):
        circle(c, q, -.34, .325, col, a, .034)
        for k in range(8): e = ph * .9 + k * math.pi / 4; c.drawLine(q, -.34, q + .31 * math.cos(e), -.34 + .31 * math.sin(e), P(col, a * .5, .008))
    L(-.52, -.34, -.03, -.30); L(-.52, -.34, -.20, -.80); L(-.03, -.30, -.24, -.93); L(-.20, -.80, .37, -.83); L(-.03, -.30, .39, -.74); L(.54, -.34, .35, -.92); L(.35, -.94, .46, -1.04); L(-.33, -.95, -.13, -.95)
    circle(c, -.03, -.30, .085, col, a, .026)
    for s in (0, math.pi): e = ph + s; L(-.03, -.30, -.03 + .17 * math.cos(e), -.30 + .17 * math.sin(e))
    c.restore()
def cyclist(c, x, y, u, ph, col, top=EMBER, face=1, **kw):
    """You on a bicycle; u: pixels per metre"""
    ft = [(-.03 + .17 * math.cos(ph + s), .30 - .17 * math.sin(ph + s)) for s in (0, math.pi)]; bicycle(c, x, y, u, mix(col, (0, 0, 0), .1), ph, 1, face)
    _E._POSES["bike"] = dict(hip=(0, 1.04, 0), pelvis=.38, spine=.30, neck=-.10, head=-.20, feet=((.09, ft[0][1] + .095, ft[0][0] + .19), (-.09, ft[1][1] + .095, ft[1][0] + .19)), knees=((.12, .7, 1), (-.12, .7, 1)), toes=(.12, .12), wrists=((.16, 1.10, .66), (-.16, 1.10, .66)), elbows=((.6, -.7, -.5), (-.6, -.7, -.5)), curl=.9)
    _E._SH["bike"] = (-.49, .3); lo = min(ft[0][1], ft[1][1]) + .005; return person(c, x - .22 * u * face, y - lo * u, 1.72 * u, col, pose="bike", top=top, face=face, turn=0.0, hem=.85, **kw)

# --------------------------------------------------------------- ghosts and home
def ghost(c, x, y, h, a=1.0, t=0.0, col=INK, who="man", pose="stand", face=1, **kw):
    """The outline of somebody who is not there"""
    if a <= .01: return
    s = max(1.0, OUT()); m = _ghost_mask(who, pose, face, int(h), round(kw.get("ph", 0), 2)); im, ox, oy = m; c.save(); c.translate(x, y); p = skia.Paint(); p.setAlphaf(a * .9); p.setColorFilter(skia.ColorFilters.Blend(skia.Color4f(*col, 1).toColor(), skia.BlendMode.kSrcIn)); c.drawImageRect(im, skia.Rect.MakeXYWH(-ox, -oy, im.width() / 2, im.height() / 2), LIN, p); c.restore()
@functools.lru_cache(96)
def _ghost_mask(who, pose, face, h, ph):
    w_, h_ = int(h * 1.5) * 2, int(h * 1.16) * 2; cv_ = skia.Surface.MakeRasterN32Premul(w_, h_); k = cv_.getCanvas(); k.scale(2, 2); q = CLOCKSAVE(); person(k, w_ / 4, h * 1.10, h, (1, 1, 1), pose=pose, face=face, who=who, top=None, ph=ph, form=0, seed=1.0); _E.CLOCK[0] = q
    a = cv_.makeImageSnapshot().toarray()[..., 3]; b = (cv2.GaussianBlur(a, (0, 0), 1.2) > 127).astype(np.uint8) * 255; cs, _ = cv2.findContours(b, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); s2 = skia.Surface.MakeRasterN32Premul(w_, h_); k2 = s2.getCanvas()
    for q in cs:
        if len(q) < 40: continue
        pp = q[:, 0].astype(float); e = np.linspace(0, len(pp), len(pp) // 5, endpoint=False).astype(int); pa = smooth_path([tuple(v) for v in pp[e]], True); z = P(WHITE_, 1, 2.6); z.setPathEffect(skia.DashPathEffect.Make([7, 7], 0)); k2.drawPath(pa, P(WHITE_, .06)); k2.drawPath(pa, z)
    return s2.makeImageSnapshot(), w_ / 4, h * 1.10
WHITE_ = (1, 1, 1)
def CLOCKSAVE(): q = _E.CLOCK[0]; _E.CLOCK[0] = 3.0; return q
def steam(c, x, y, h, t, a=1.0, w=26, col=(1, 1, 1)):
    for j in range(3):
        L_, R_ = [], []
        for i in range(30): u = i / 29; xx = x + (j - 1) * w * .5 * u + w * u * math.sin(u * 6 - t * 1.6 + j * 2.1); q = lerp(2, w * .55, u); L_.append((xx - q, y - h * u)); R_.append((xx + q, y - h * u))
        c.drawPath(smooth_path(L_ + R_[::-1], True), P(shader=lgrad((0, y), (0, y - h), [(col, 0), (col, .16 * a), (col, 0)], [0, .3, 1]), blur=4))

def kitchen(c, t, boil=0.0, on=1.0):
    """A kitchen in the morning, with the kettle still on"""
    c.drawPaint(P(shader=rgrad((620, 330), 1500, [(.80, .74, .62), (.50, .51, .49), (.27, .30, .31)], [0, .5, 1]))); wx, wy, ww, wh = 380, 170, 430, 420
    c.drawRect(skia.Rect.MakeXYWH(wx, wy, ww, wh), P(shader=lgrad((0, wy), (0, wy + wh), [(.75, .86, .88), (1, .95, .82)]))); [c.drawRect(skia.Rect.MakeXYWH(wx + q, wy + wh - hh, w_, hh), P((.66, .74, .72))) for q, w_, hh in ((0, 90, 150), (84, 70, 220), (170, 110, 120), (290, 80, 190), (370, 60, 100))]
    f = (.90, .88, .82); c.drawRect(skia.Rect.MakeXYWH(wx, wy, ww, wh), P(f, 1, 14, cap=False)); c.drawLine(wx + ww / 2, wy, wx + ww / 2, wy + wh, P(f, 1, 9)); c.drawLine(wx, wy + 150, wx + ww, wy + 150, P(f, 1, 9)); c.drawRect(skia.Rect.MakeLTRB(wx - 26, wy + wh + 4, wx + ww + 26, wy + wh + 24), P((.84, .81, .74)))
    c.drawPath(poly([(wx + 30, 830), (wx + ww + 40, 830), (wx + ww + 430, 1080), (wx + 260, 1080)], True), P((1, .93, .74), .16)); cab = (.23, .27, .28); c.drawRect(skia.Rect.MakeLTRB(-80, 760, W + 80, 1200), P(cab)); c.drawRect(skia.Rect.MakeLTRB(-80, 744, W + 80, 772), P((.62, .57, .48)))
    for i in range(7): c.drawRect(skia.Rect.MakeXYWH(-20 + i * 300, 800, 280, 300), P((.27, .31, .32))); c.drawRect(skia.Rect.MakeXYWH(108 + i * 300, 826, 34, 6), P((.62, .57, .48)))
    c.drawRect(skia.Rect.MakeLTRB(1000, 180, 1700, 400), P((.33, .37, .37))); c.drawLine(1350, 180, 1350, 400, P((.27, .31, .32), 1, 4)); hob = 1130; c.drawRect(skia.Rect.MakeXYWH(hob - 90, 734, 300, 12), P((.10, .11, .12))); hx = hob + 60
    for i in range(9): q = hx - 36 + i * 9; c.drawOval(skia.Rect.MakeLTRB(q - 3, 716 - 7 * math.sin(t * 11 + i * 2), q + 3, 734), P((.35, .62, 1), .75))
    body = smooth_path([(hx - 74, 712), (hx - 78, 660), (hx - 50, 612), (hx, 598), (hx + 50, 612), (hx + 78, 660), (hx + 74, 712)]); body.close(); c.drawPath(body, P(shader=lgrad((hx - 80, 0), (hx + 80, 0), [(1.0, .62, .34), (.86, .33, .12), (.40, .15, .08)]))); c.drawPath(smooth_path([(hx - 70, 672), (hx - 100, 650), (hx - 112, 622)]), P((.93, .42, .18), 1, 17)); c.drawPath(smooth_path([(hx - 48, 604), (hx - 40, 546), (hx + 40, 546), (hx + 48, 604)]), P((.13, .13, .14), 1, 9)); circle(c, hx, 592, 9, (.13, .13, .14)); j = 1 + .5 * boil; steam(c, hx - 116, 612, 210 * j, t, .55 + .75 * boil, 34)
    for x_, col in ((1390, (.86, .84, .78)), (1490, (.38, .50, .52))): c.drawRoundRect(skia.Rect.MakeXYWH(x_, 676, 60, 68), 8, 8, P(col)); c.drawArc(skia.Rect.MakeXYWH(x_ + 44, 690, 34, 36), -90, 180, False, P(col, 1, 8)); steam(c, x_ + 30, 672, 90, t + x_, .35, 14)
    c.drawRect(skia.Rect.MakeXYWH(1600, 730, 150, 12), P((.93, .90, .82))); c.drawOval(skia.Rect.MakeXYWH(1636, 700, 74, 34), P((.80, .60, .34)))
    c.drawRect(skia.Rect.MakeLTRB(-400, -400, W + 400, 1500), P(shader=rgrad((1000, 560), 1250, [((0, 0, 0), 0), ((0, 0, 0), .05), ((0, 0, 0), .45)], [0, .5, 1])))

def night_sky(c, lst, alt0, f=640, az=180.0, lat=40.0, mw=1.0, st=1.0, t=0.0, lim=6.4, emerge=1.0, cy=H / 2, gain=1.0, boost=1.05, top=("#03050b", "#070d18", "#111f30")):
    """The sky as it is today, from any latitude"""
    q = stars.LATO; stars.LATO = lat; v = stars.View(lst, alt0, f, az=az, cy=cy); stars.LATO = q
    if top: c.drawPaint(P(shader=lgrad((0, 0), (0, H), [hexc(x) for x in top], [0, .6, 1])))
    if mw > 0: stars.milky(c, v, mw, gain)
    if st > 0: stars.field(c, v, st, t, lim, emerge, boost)
    return v

# --------------------------------------------------------------- rooms and hills
def livingroom(c, t, on=1.0):
    """Lamp, record player, armchair, window on a dark street"""
    c.drawPaint(P(shader=rgrad((1240, 380), 1250, [mix((.03, .035, .045), (.44, .29, .18), on), mix((.026, .030, .040), (.16, .115, .09), on), (.03, .028, .03)], [0, .5, 1]))); gy = 890; c.drawRect(skia.Rect.MakeLTRB(-100, gy, W + 100, H + 100), P(shader=lgrad((0, gy), (0, H), [mix((.03, .033, .04), (.20, .125, .08), on), (.035, .028, .025)]))); wx, wy, ww, wh = 240, 200, 330, 400; c.drawRect(skia.Rect.MakeXYWH(wx, wy, ww, wh), P(shader=lgrad((0, wy), (0, wy + wh), [(.015, .022, .04), (.04, .06, .09)]))); [circle(c, wx + h1(i, 1) * ww, wy + h1(i, 2) * wh * .7, .8 + 1.4 * h1(i, 3), INK, .3 + .6 * h1(i, 4)) for i in range(60)]; [c.drawRect(skia.Rect.MakeXYWH(wx + q, wy + wh - hh, w_, hh), P((.012, .016, .024))) for q, w_, hh in ((0, 80, 120), (76, 70, 170), (150, 90, 90), (236, 94, 140))]; f = mix((.07, .075, .085), (.34, .23, .15), on); c.drawRect(skia.Rect.MakeXYWH(wx, wy, ww, wh), P(f, 1, 13, cap=False)); c.drawLine(wx + ww / 2, wy, wx + ww / 2, wy + wh, P(f, 1, 8)); c.drawLine(wx, wy + 150, wx + ww, wy + 150, P(f, 1, 8)); return gy
def sofa(c, x, y, w):
    m = lgrad((x, 0), (x + w, 0), [(.20, .13, .10), (.50, .30, .19)]); d = lgrad((x, 0), (x + w, 0), [(.15, .10, .08), (.38, .23, .15)]); c.drawRoundRect(skia.Rect.MakeXYWH(x + 14, y - 236, w - 28, 190), 34, 34, P(shader=d)); [c.drawRoundRect(skia.Rect.MakeXYWH(x + 44 + i * (w - 88) / 2, y - 128, (w - 88) / 2 - 4, 58), 14, 14, P(shader=m)) for i in (0, 1)]; c.drawRoundRect(skia.Rect.MakeXYWH(x + 20, y - 78, w - 40, 62), 10, 10, P(shader=d)); [c.drawRoundRect(skia.Rect.MakeXYWH(q, y - 166, 58, 152), 24, 24, P(shader=m)) for q in (x, x + w - 58)]; [c.drawRect(skia.Rect.MakeXYWH(q, y - 18, 12, 18), P((.09, .06, .05))) for q in (x + 30, x + w - 42)]
def lampstand(c, x, gy, on, h=430): c.drawLine(x, gy, x, gy - h, P((.10, .07, .055), 1, 7)); c.drawRect(skia.Rect.MakeXYWH(x - 44, gy - 8, 88, 8), P((.10, .07, .055))); c.drawPath(poly([(x - 74, gy - h + 60), (x - 44, gy - h - 40), (x + 44, gy - h - 40), (x + 74, gy - h + 60)], True), P(mix((.16, .13, .11), (1, .82, .52), on))); glow(c, x, gy - h + 20, 620, GOLD, .50 * on)
def hillfire(c, t, lst, day=0.0, fz=1.0, trail=0.0, man=True, dogp="sit", hor=760, az=0, dim=1.0, extra=None):
    q = stars.LATO; stars.LATO = 47.0; f = 620; al0 = math.degrees(2 * math.atan((hor - H / 2) / (2 * f))); v = stars.View(lst, al0, f, az=az); stars.LATO = q; tp = [mix(hexc("#03050b"), hexc("#5d8794"), day), mix(hexc("#08101c"), hexc("#a5c0ba"), day), mix(hexc("#15233a"), hexc("#efdcb4"), day)]; c.drawPaint(P(shader=lgrad((0, 0), (0, hor + 40), tp)))
    if day < .6: stars.milky(c, v, .9 * (1 - day / .6) * dim, 1.0); stars.field(c, v, (1 - day / .6), t, 6.3, 1, 1.05)
    if extra: extra(v)
    n = mix((.010, .014, .021), (.10, .165, .165), day); L = land(); put(c, L.f2, -500, hor - 176, .62, lgrad((0, hor - 200), (0, hor + 60), [mix(n, tp[2], .35), mix(n, tp[2], .22)])); c.drawPath(smooth_path([(-60, 1010), (300, 930), (700, 868), (1000, 856), (1320, 872), (1650, 938), (1990, 1000), (1990, 1300), (-60, 1300)], True), P(n)); fx, fy = 1010, 868
    glow(c, fx, fy - 40, 620, EMBER, .34 * fz * (1 - .6 * day)); c.drawOval(skia.Rect.MakeLTRB(fx - 430, fy - 20, fx + 430, fy + 90), P(shader=rgrad((fx, fy + 24), 430, [((.62, .27, .10), .62 * fz * (1 - .7 * day)), ((.4, .16, .07), 0)])))
    lt = (fx, fy - 60, 620, .95 * fz * (1 - .5 * day)); 
    if man: person(c, 760, fy + 30, 270, mix((.045, .040, .042), n, .3), pose="sit", light=lt); dog(c, 1240, fy + 34, 104, mix((.075, .055, .045), n, .3), pose=dogp, face=-1, light=lt)
    [c.drawLine(fx + x0, fy + 8, fx + x1, fy + y1, P((.13, .085, .06), 1, 13)) for x0, x1, y1 in ((-62, 40, -26), (60, -38, -22), (-20, 24, -44))]; fire(c, fx, fy - 4, 150, t, fz) if fz > .02 else None; return v
