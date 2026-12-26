"""Scenes: Underfoot, The Narrow Places, Paper in the Desert, Grains of Sand, A Small Amount of Water, The Catalogue, The Control."""
from film import *
from engine import _tone
from scenes_a import receiver
from shared import PULSAR, PEN_LEAD, pulse_amp
WARM = "warm_dark"; TONES.setdefault(WARM, _tone(.58, 1.35, (1.0, .965, .91), 0, .55)); TONES.setdefault("rock", _tone(.95, 1.55, (1.0, .97, .93), 0, .45)); TONES.setdefault("clay", _tone(1.0, 1.35, (1.0, .97, .92), 0, .55)); TONES.setdefault("ice", _tone(.80, 1.45, (.97, 1.0, 1.04), 0, .35))


# ================================================================= UNDERFOOT
@shot("under1", -.6, x=.8)
def iberia(t, d, T): return still("iberia.jpg", tone="space").view(lerp(.47, .53, t / d), .57, lerp(.80, .74, t / d)) * .9

@functools.lru_cache(1)
def coast():
    """10 m coastline (Natural Earth), and the stretch the ants hold: Liguria, Gibraltar, Galicia."""
    j = json.load(open(f"{GEO}/land-10m.json")); s, o = j["transform"]["scale"], j["transform"]["translate"]; arcs = [np.cumsum(np.array(a, float), 0) * s + o for a in j["arcs"]]; rings = []
    def ringof(ids): return np.concatenate([arcs[i] if i >= 0 else arcs[~i][::-1] for i in ids])
    for g in j["objects"]["land"]["geometries"]:
        for p in (g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]]): rings += [ringof(r) for r in p]
    xy = lambda q: np.stack([(q[:, 0] - 3.0) * math.cos(math.radians(41)), q[:, 1] - 41.2], 1); near = [r for r in rings if ((r[:, 0] > -14) & (r[:, 0] < 22) & (r[:, 1] > 33) & (r[:, 1] < 50)).any()]
    eu = max(near, key=len); f = lambda lo, la: int(np.argmin(np.hypot((eu[:, 0] - lo) * .75, eu[:, 1] - la))); i, k = f(9.9, 44.05), f(-8.9, 43.2); a, b = min(i, k), max(i, k); seg = eu[a:b + 1]
    alt = np.concatenate([eu[b:], eu[:a + 1]]); L = lambda q: np.hypot(np.diff(q[:, 0]) * .75, np.diff(q[:, 1])).sum(); seg = seg if L(seg) < L(alt) else alt
    if seg[0, 0] < 0: seg = seg[::-1]
    return [xy(r) for r in near if len(r) > 6], xy(seg)

@shot("under2", -.6, x=1.4)
def supercolony(t, d, T):
    f = black(); R, seg = coast(); z = lerp(66, 73, t / d); a = ramp(t, 0, 1.6); P = lambda q: np.stack([W / 2 + 40 + q[:, 0] * z * 1.0, H / 2 + 10 - q[:, 1] * z], 1)
    m = np.zeros((H, W), np.uint8)
    for r in R:
        p = P(r); cv2.fillPoly(m, [np.round(p * 16).astype(np.int32)], 255, cv2.LINE_AA, 4) if len(r) > 30 else None
    f += (m.astype(np.float32) / 255)[..., None] * np.float32([.026, .027, .030]) * a
    for r in R:
        p = P(r); ok = (p[:, 0] > -60) & (p[:, 0] < W + 60) & (p[:, 1] > -60) & (p[:, 1] < H + 60)
        for s in np.split(np.arange(len(p)), np.where(np.diff(ok.astype(int)))[0] + 1):
            if ok[s[0]] and len(s) > 2: polyline(f, p[s], DIM, .34 * a, .8)
    p = P(seg); c = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))]); c /= c[-1]; q0 = T.w("under2", "six"); q1 = T.w("under2", "billions"); k = smooth((t - q0) / (q1 - q0)); n = int(np.searchsorted(c, k))
    if n > 2: polyline(f, p[:n], AMBER, .95, 1.6, glow=.30)
    if k > 0:
        text(f, f"{int(k * 60) * 100:,} km", 1770, 900, 46, "sans", BONE, ramp(t, q0, q0 + .6), anchor="r"); text(f, "one colony", 1770, 934, 19, "sans", DIM, ramp(t, T.w("under2", "take"), T.w("under2", "take") + 1), anchor="r")
        r = np.random.default_rng(4); u = (r.random(420) + t * r.normal(0, .004, 420)) % 1; u = u[u < k]; xs = np.interp(u, c, p[:, 0]) + r.normal(0, 2.2, len(u)); ys = np.interp(u, c, p[:, 1]) + r.normal(0, 2.2, len(u)); splat(f, xs, ys, .55, .8, (1, .86, .62))
    tk = T.w("under2", "take"); u = smooth((t - tk - .8) / (T.w("under2", "treated") - tk - .6))          # one citizen, carried from one end to the other
    if t > tk:
        A, B = p[0], p[-1]; al = window(t, tk, d + 2, .6, .1); pts = np.stack([lerp(A[0], B[0], np.linspace(0, 1, 90)), lerp(A[1], B[1], np.linspace(0, 1, 90)) - 150 * np.sin(np.linspace(0, math.pi, 90))], 1); m_ = max(2, int(u * 89)); polyline(f, pts[:m_], BONE, .35 * al, 1); point(f, *pts[m_ - 1], (1, .95, .86), al, 3)
    return f

@shot("under3", -.6, x=1.2)
def ants(t, d, T):
    f = still("ant3.jpg", tone=WARM).view(lerp(.42, .50, t / d), lerp(.56, .53, t / d), lerp(.66, .78, t / d)) * lens_fade(); cap(f, "Argentine ants", "iNaturalist, CC0", window(t, 1.6, d, 1, .8)); return f

@functools.lru_cache(1)
def nest():
    """An ant city in plan: chambers joined by a minimum spanning tree plus a few loops."""
    r = np.random.default_rng(17); P = []
    while len(P) < 230:
        q = r.random(2) * (W + 500, H + 400) - (250, 200)
        if all(np.hypot(*(q - p)) > 72 for p in P): P.append(q)
    P = np.array(P); D = np.hypot(*(P[:, None] - P[None]).transpose(2, 0, 1)); n = len(P); inn = {0}; E_ = []
    while len(inn) < n:
        I = np.array(sorted(inn)); O = np.array([i for i in range(n) if i not in inn]); s = D[np.ix_(I, O)]; a, b = np.unravel_index(s.argmin(), s.shape); E_.append((I[a], O[b])); inn.add(int(O[b]))
    for _ in range(60):
        a = r.integers(n); b = np.argsort(D[a])[r.integers(1, 5)]
        if (a, b) not in E_: E_.append((a, b))
    C = []
    for a, b in E_:
        u = np.linspace(0, 1, 26)[:, None]; v = P[b] - P[a]; nrm = np.array([-v[1], v[0]]); C.append(P[a] + v * u + nrm * (np.sin(u * math.pi) * r.normal(0, .16) + np.sin(u * 2 * math.pi) * r.normal(0, .09)))
    return P, C, r.random((n, 3))

@shot("under4", -.6, x=1.4)
def motorway(t, d, T):
    f = black(); P, C, R = nest(); q = T.w("under4", "motorways"); k = smoother((t - q + 1.1) / 2.2); z = lerp(1.12, 1.0, smooth(t / d)); a = ramp(t, 0, 1.8); th = -.20; ca, sa = math.cos(th), math.sin(th); V = lambda p: (np.asarray(p) - (W / 2, H / 2)) * z + (W / 2, H / 2)
    lay = np.zeros((H, W), np.uint8)
    for c in C: cv2.polylines(lay, [np.round(V(c) * 16).astype(np.int32).reshape(-1, 1, 2)], False, 120, 2, cv2.LINE_AA, 4)
    for p, r in zip(P, R): cv2.ellipse(lay, tuple(int(v) for v in V(p)), (int((8 + 11 * r[0]) * z), int((5 + 6 * r[1]) * z)), r[2] * 180, 0, 360, 175, -1, cv2.LINE_AA)
    f += (lay.astype(np.float32) / 255)[..., None] * np.float32([.42, .36, .29]) * a; r = np.random.default_rng(3); n = 520; e = r.integers(0, len(C), n); u = (r.random(n) + t * r.normal(0, .10, n)); u = 1 - np.abs(u % 2 - 1); pts = np.array([C[i][int(v * 25)] * (1 - (v * 25) % 1) + C[i][min(25, int(v * 25) + 1)] * ((v * 25) % 1) for i, v in zip(e, u)]); p = V(pts)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); X = (xx - W / 2) * ca + (yy - H / 2) * sa; Y = -(xx - W / 2) * sa + (yy - H / 2) * ca; half = 104; front = lerp(-1250, 1250, k); on = np.clip((front - X) / 60, 0, 1) * np.clip((half - np.abs(Y)) / 2.5, 0, 1)
    pY = -(p[:, 0] - W / 2) * sa + (p[:, 1] - H / 2) * ca; pX = (p[:, 0] - W / 2) * ca + (p[:, 1] - H / 2) * sa; splat(f, p[:, 0], p[:, 1], .55 * a * (1 - (np.abs(pY) < half + 4) * np.clip((front - pX) / 60, 0, 1)), 1.0, (1, .85, .62))
    f *= 1 - on[..., None]; f += on[..., None] * np.float32([.010, .0105, .012]); ed = np.exp(-((np.abs(Y) - half + 8) / 1.0) ** 2) * .16 + np.exp(-(Y / 1.2) ** 2) * .13 * (np.sin(X / 26) > .1) + np.exp(-((np.abs(Y) - 5) / 1.) ** 2) * .0; f += (ed * (on > .5))[..., None] * np.float32([.9, .88, .82])
    if k > .5:
        m = 26; s = r.random(m) * 2600; sp = r.uniform(250, 340, m); lane = r.integers(0, 2, m); dr = np.where(np.arange(m) % 2, 1, -1); x = ((s + dr * sp * t) % 2600) - 1300; y = dr * (30 + 36 * lane); al = ramp(k, .75, 1.)
        for i in range(m):
            for w_, o in ((-7, 0), (7, 0)):
                hx, hy = x[i], y[i] + w_; px, py = W / 2 + hx * ca - hy * sa, H / 2 + hx * sa + hy * ca
                if dr[i] > 0: glow(f, px + 30 * ca, py + 30 * sa, 26, (1, .95, .82), .045 * al); point(f, px, py, (1, .95, .82), .75 * al, 1.6)
                else: point(f, px, py, (.85, .14, .09), .75 * al, 1.5)
    return f

@shot("under5", -.6, x=1.4)
def crowd(t, d, T):
    f = clip("antcrowd", tone="archive_dark", start=2.0).full(t * .5, lerp(1.06, 1.16, t / d), .5, .55) * .66 * lens_fade(); return f

@shot("under5", ("word", "something", -.5), x=1.8)
def citylights(t, d, T): return still("mednight.jpg", tone="space").view(lerp(.225, .245, t / d), lerp(.78, .74, t / d), lerp(.33, .39, t / d)) * 1.15

MSG = ["If someone had left a message", "for us, it would not need to be", "hidden. It would only need", "to be large."]
@functools.lru_cache(1)
def page():
    w, h = 4200, 2500; r = np.random.default_rng(6); p = np.ones((h, w, 3), np.float32) * np.float32([.80, .755, .67]); fib = cv2.resize(fbm((h // 2, w // 2), 31, 260, 3, .8), (w, h)); p *= (.93 + .14 * fib)[..., None]; im = Image.new("L", (w, h), 0); d = ImageDraw.Draw(im); fo = ImageFont.truetype(f"{FONTS}/{FONTFILE['serif']}.ttf", 268)
    for i, s in enumerate(MSG): d.text((330, 330 + i * 420), s, font=fo, fill=255)
    m = np.asarray(im, np.float32) / 255; m = cv2.GaussianBlur(m, (0, 0), 1.6) * (.90 + .16 * (fib - .5)); return p * (1 - m[..., None]) + np.float32([.055, .048, .042]) * m[..., None]

def draw_ant(f, x, y, ang, L, ph, a=1.0):
    """A small ant from above, on float frames. L = body length in pixels, ph = gait phase."""
    S = 2; q = int(L * 1.25) + 6; m = np.zeros((2 * q * S, 2 * q * S), np.uint8); c, s = math.cos(ang), math.sin(ang); R = lambda u, v: (int((q + (u * c - v * s) * L) * S * 16), int((q + (u * s + v * c) * L) * S * 16)); th = max(1, int(L * .026 * S))
    for i, (u0, k) in enumerate(((.10, .42), (.02, 0.0), (-.06, -.42))):
        for sd in (-1, 1):
            g = math.sin(ph + math.pi * ((i + (sd > 0)) % 2)) * .09; kn = (u0 + k * .42 + g * .5, sd * .20); ft = (u0 + k * .95 + g, sd * .40); cv2.polylines(m, [np.array([R(u0, sd * .03), R(*kn), R(*ft)], np.int32)], False, 230, th, cv2.LINE_AA, 4)
    for sd in (-1, 1): w = math.sin(ph * .37 + sd) * .05; cv2.polylines(m, [np.array([R(.40, sd * .05), R(.52, sd * (.17 + w)), R(.72, sd * (.13 + w * 2))], np.int32)], False, 215, th, cv2.LINE_AA, 4)
    for u, rx, ry in ((.33, .115, .10), (.08, .155, .062), (-.12, .04, .035), (-.32, .185, .122)): X, Y = R(u, 0); cv2.ellipse(m, (X, Y), (int(rx * L * S * 16), int(ry * L * S * 16)), math.degrees(ang), 0, 360, 255, -1, cv2.LINE_AA, 4)
    m = cv2.resize(m, (2 * q, 2 * q), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; sh = cv2.GaussianBlur(m, (0, 0), max(.8, L * .035)); pad = 60; full = np.zeros((H + 2 * pad + 4 * q, W + 2 * pad + 4 * q), np.float32)
    for lay, dx, col, al in ((sh, L * .05, (.03, .026, .022), .42 * a), (m, 0, (.075, .045, .030), .97 * a)):
        full[:] = 0; X, Y = x - q + dx, y - q + dx * 1.2; M = np.float32([[1, 0, X], [0, 1, Y]]); lay_ = cv2.warpAffine(lay, M, (W, H)); over(f, col, lay_, al)
    return f

@functools.lru_cache(1)
def antpath():
    """Wanders along the second line of print, turning at strokes, never at words."""
    r = np.random.default_rng(23); n = 900; u = np.linspace(0, 1, n); x = 620 + 2650 * u + 95 * np.sin(u * 31) + 60 * np.sin(u * 13 + 1); y = 880 + 100 * np.sin(u * 23 + .5) + 62 * np.sin(u * 47) + 330 * smooth_arr((u - .55) / .4); return np.stack([x, y], 1)
def smooth_arr(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)

@shot("under6", -.6, x=1.4)
def printed(t, d, T):
    p = page(); h, w = p.shape[:2]; q = T.w("under6", "suspect"); k = smoother((t - 1.0) / (T.e("under6") - .4)); pth = antpath(); s = clamp(.05 + .80 * t / d); i = s * (len(pth) - 2); j = int(i); pos = pth[j] + (pth[j + 1] - pth[j]) * (i - j); tg = pth[min(j + 14, len(pth) - 1)] - pth[max(0, j - 2)]; ang = math.atan2(tg[1], tg[0])
    wd = math.exp(lerp(math.log(760), math.log(3950), k)); z = W / wd; cx = lerp(pos[0], w * .5, smooth(k * 1.05)); cy = lerp(pos[1], 1130, smooth(k * 1.05)); M = np.float32([[z, 0, W / 2 - z * cx], [0, z, H / 2 - z * cy]]); src = _pagemips(); lv = 0
    while lv < len(src) - 1 and z * 2 ** (lv + 1) <= 1.05: lv += 1
    f = cv2.warpAffine(src[lv], np.float32([[z * 2 ** lv, 0, M[0, 2]], [0, z * 2 ** lv, M[1, 2]]]), (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    tr = (pth[:j + 1:3] - (cx, cy)) * z + (W / 2, H / 2); polyline(f, tr, (.42, .20, .08), .34, 1.3); draw_ant(f, (pos[0] - cx) * z + W / 2, (pos[1] - cy) * z + H / 2, ang, 128 * z, t * 24)
    yy, xx = _grid(); lx, ly = lerp(W * .5, W * .44, k), H * .44; g = np.exp(-(((xx - lx) / 900) ** 2 + ((yy - ly) / 600) ** 2)); return f * (.05 + .72 * g)[..., None]
@functools.lru_cache(1)
def _pagemips(): a = page(); b = cv2.pyrDown(a); return [a, b, cv2.pyrDown(b)]
@functools.lru_cache(1)
def _grid(): return tuple(np.mgrid[0:H, 0:W].astype(np.float32))

@shot("under7", -.5, x=1.4)
def study(t, d, T): return clip("anthand", tone="archive_dark", start=13.4, end=17.4).full(t * .42, lerp(1.12, 1.22, t / d), .46, .62) * .76 * lens_fade()

@shot("under7", ("word", "remember", -.1), x=.7)
def pinned(t, d, T):
    f = still("pinned.jpg", tone=WARM).view(lerp(.572, .582, t / d), .932, lerp(.36, .32, t / d), border=cv2.BORDER_REPLICATE) * lens_fade(.66) * 1.05; cap(f, "Argentine ant", "specimen, UC Santa Barbara, CC0", window(t, 1.0, d, 1, .8)); return f


# ================================================================= THE NARROW PLACES
@shot("narrow1", -.6, x=.8)
def empty(t, d, T): f = black(); stars(3200, 15).draw(f, .3 + t * .0022, .2, a=1.1, fov=44, t=t); return f

@shot("narrow2", -.6, x=1.4)
def stromatolite(t, d, T):
    f = still("strom2.jpg", tone="rock").view(lerp(.555, .585, t / d), lerp(.40, .44, t / d), lerp(.40, .35, t / d), rot=.03) * lens_fade(.7) * .92; cap(f, "Stromatolite", "layers left by microbes", window(t, 1.4, d, 1, .8)); return f

@functools.lru_cache(1)
def _gran(): r = np.random.default_rng(9); n = 260; a = r.random(n) * 6.283; q = np.sqrt(r.random(n)) * .90; return np.stack([q * np.cos(a), q * np.sin(a)], 1), r.random(n), r.random(n) * 6.28

def cell_scene(t, eng, amber, z=1.0, a=1.0):
    """Dark-field view: a large cell closes around a small one. Signed distances, smooth subtraction, thin bright membranes."""
    f = black(); yy, xx = _grid(); X = (xx - W / 2) / z; Y = (yy - H / 2) / z; wob = lambda x, y, s, k: s * (np.sin(x / 61 + t * .35 + k) + np.sin(y / 53 - t * .29 + k * 2) + .6 * np.sin((x + y) / 37 + t * .5))
    bx, by = -110 + 60 * smooth(eng), 20; R = 285 + 14 * smooth(eng); d1 = np.hypot(X - bx, (Y - by) * 1.05) - R + wob(X, Y, 5.5, 0); sx, sy = lerp(430, 70, smoother(eng)), lerp(-120, -30, smoother(eng)); r = 62; d2 = np.hypot(X - sx, Y - sy) - r + wob(X, Y, 1.9, 3); gap = lerp(30, 9, smooth((eng - .8) / .2))
    k = 26.; h = np.clip(.5 + .5 * (d1 + (d2 - gap)) / k, 0, 1); body = d1 * h + (-(d2 - gap)) * (1 - h) + k * h * (1 - h)      # smooth max(d1, -(d2-gap))
    edge = lambda d, w: np.exp(-(d / w) ** 2); inn = np.clip(-body / 60, 0, 1); f += (edge(body, 1.5 / z ** .5) * .72 + np.exp(-np.abs(body) / 9) * .16 * (body < 0) + inn * .020)[..., None] * np.float32([.86, .90, .92]) * a
    am = np.float32(lerp(np.array([.86, .90, .92]), np.array(AMBER), amber)); f += (edge(d2, 1.4 / z ** .5) * (.62 + .25 * amber) + np.clip(-d2 / 50, 0, 1) * (.05 + .16 * amber) + np.exp(-np.maximum(d2, 0) / 26) * .10 * amber * (d2 > 0))[..., None] * am * a
    g, s, ph = _gran(); gx = bx + g[:, 0] * R + 5 * np.sin(ph + t * .9); gy = by + g[:, 1] * R * .95 + 5 * np.cos(ph * 1.7 + t * .7); clear = np.clip((np.hypot(gx - sx, gy - sy) - r - gap - 6) / 10, 0, 1); splat(f, gx * z + W / 2, gy * z + H / 2, (.10 + .34 * s ** 3) * clear * a, (1.0 + 1.6 * s) * max(z, .5), (.86, .9, .92)); return f

@shot("narrow3", -.6, x=1.4)
def engulf(t, d, T):
    q = T.w("narrow3", "until"); e = T.e("narrow3"); eng = clamp((t - q + .8) / (T.w("narrow3", "didn't") - q + 1.6)); am = ramp(t, T.w("narrow3", "every") - .3, e); f = cell_scene(t, eng, am, lerp(1.0, 1.10, t / d), ramp(t, 0, 2.4)); return f

@functools.lru_cache(1)
def _others():
    r = np.random.default_rng(31); P = []
    while len(P) < 150:
        q = (r.random(2) - .5) * (W * 1.15, H * 1.2)
        if np.hypot(*q) > 100 and all(np.hypot(*(q - p)) > 82 for p, _ in P): P.append((q, r.uniform(20, 39)))
    return P

@shot("narrow4", -.5, x=1.2)
def once(t, d, T):
    """Pull back: the same cell among all the ones to which it did not happen."""
    k = smoother(t / (d * .8)); z = math.exp(lerp(math.log(1.10), math.log(.135), k)); f = cell_scene(t, 1.0, 1.0, z, 1.0); s = z / .135; r = np.random.default_rng(2)
    for i, (p, R) in enumerate(_others()):
        x, y = W / 2 + p[0] * s, H / 2 + p[1] * s
        if -90 < x < W + 90 and -90 < y < H + 90 and R * s < 400:
            th = np.linspace(0, 2 * math.pi, 60); rr = R * s * (1 + .035 * np.sin(3 * th + i + t * .4) + .025 * np.sin(5 * th - i * 2 + t * .3)); polyline(f, np.stack([x + rr * np.cos(th), y + rr * np.sin(th)], 1), (.80, .84, .86), .44 * ramp(k, .25, .9), 1.0); g = r.normal(0, .42, (7, 2)) * R * s; splat(f, x + g[:, 0], y + g[:, 1], .16 * ramp(k, .3, .9), .9)
    return f

@shot("narrow5", -.6, x=1.4)
def radio_sliver(t, d, T):
    f = black(); x0, x1, y = 210, 1710, 560; X = lambda gy: x1 - gy / 4.0 * (x1 - x0); k = smooth((t - .2) / 2.4); polyline(f, [(x0, y), (lerp(x0, x1, k), y)], BONE, .75, 1.2)
    for gy, s in ((3.5, "Life"), (2.0, "Complex cells"), (.6, "Animals")): a = ramp(k, 1 - gy / 4.0 - .02, 1 - gy / 4.0 + .08) * float(k > 1 - gy / 4.); polyline(f, [(X(gy), y - 11), (X(gy), y + 11)], BONE, .8 * a, 1.2); text(f, s, X(gy), y - 30, 24, "sans", BONE, a, anchor="c"); text(f, f"{gy:g} billion years ago", X(gy), y + 42, 18, "sans", DIM, a, anchor="c")
    q = T.w("narrow5", "radio"); a = ramp(t, q - .1, q + .7); polyline(f, [(x1, y - 150 * a), (x1, y + 11)], AMBER, a, 1.0, glow=.25); text(f, "Radio", x1, y - 170, 24, "sans", AMBER, a, anchor="r"); text(f, "about 130 years", x1, y + 42, 18, "sans", DIM, a, anchor="r"); return f

@shot("narrow6", -.6, x=1.6)
def europa_far(t, d, T): return still("europa_hem.jpg", tone="muted").view(lerp(.50, .56, t / d), lerp(.60, .62, t / d), lerp(1.55, 1.15, smooth(t / d)), border=cv2.BORDER_CONSTANT) * .92

def under_ice(t, a=1.0, spark=0.0):
    """The ice from below: a ceiling, a little light, and drifting particles."""
    f = black(); tx = fbm((1400, 1400), 77, 9, 7, .58); yy, xx = _grid(); v = np.maximum(.52 - yy / H, 1e-3); z = .19 / v; U = ((xx / W - .5) * z * 1.9 * 520 + 3000 + t * 5.0); V_ = (z * 520 + 700 + t * 9.0); U = np.abs((U % 2798) - 1399); V_ = np.abs((V_ % 2798) - 1399); s = cv2.remap(tx, U.astype(np.float32), V_.astype(np.float32), cv2.INTER_LINEAR)
    ridge = np.clip(1 - np.abs(s - .5) * 9, 0, 1) ** 2; lum = (np.clip((s - .36) * 1.8, 0, 1) * .17 + ridge * .13) * np.exp(-z * .52) * np.clip((v - .004) / .05, 0, 1) * (.55 + .75 * np.exp(-((xx / W - .56) / .30) ** 2)); f += (lum * a)[..., None] * np.float32([.50, .74, .90]) * 1.5
    r = np.random.default_rng(12); n = 620; p = r.random((n, 3)) * (2.6, 2.0, 3.4) - (1.3, 1.0, 0); p[:, 1] = (p[:, 1] + t * .013 + 1) % 2 - 1; p[:, 0] = (p[:, 0] + t * .010 + 1.3) % 2.6 - 1.3; zz = p[:, 2] + .35; splat(f, W / 2 + p[:, 0] / zz * 1250, H / 2 + p[:, 1] / zz * 1250, .32 * np.clip(1 / zz, .2, 1.5) * a, np.clip(.85 / zz, .7, 2.6), (.66, .82, .92)); return f

@shot("narrow6", ("word", "under", -.6), x=2.0)
def dark_ocean(t, d, T): return under_ice(t, 1.0)

@functools.lru_cache(1)
def _flow(): r = np.random.default_rng(41); n = 5200; return r.random(n), r.normal(0, 1, n), r.uniform(.7, 1.3, n), r.random(n), r.random(n)
def filter_scene(t, bar, us=0.0, a=1.0, lab=0.0, bara=1.0):
    """Many paths move right; almost none survive the line."""
    f = black(); u, v, sp, s, w = _flow(); L = W + 200; x = (u * L + sp * 34 * t) % L - 100; y = H / 2 + np.sign(v) * np.abs(v) ** .85 * 200 + 6 * np.sin(x / 90 + u * 40); surv = s < .0035; before = np.clip((bar - x) / 14, 0, 1); after = np.where(surv, .9, .85 * np.exp(-np.maximum(x - bar, 0) / 13.) * (x > bar)); k = np.where(x < bar, before * (.30 + .55 * w ** 2), after * (.30 + .55 * w ** 2) * np.where(surv, 2.2, 1.0)); cl = np.clip((np.hypot(x - W / 2, y - H / 2) - 30) / 30, 0, 1) if us > .02 else 1
    splat(f, x, y, k * a * (cl if us > .02 else 1) * np.clip((x + 100) / 260, 0, 1), 1.05, (.80, .84, .88)); polyline(f, [(bar, 190), (bar, 890)], BONE, .80 * a * bara, 1.3)
    if us > 0: point(f, W / 2, H / 2, AMBER, us, 3.2)
    return f

@shot("narrow7", -.6, x=1.4)
def great_filter(t, d, T):
    q = T.w("narrow7", "least"); f = filter_scene(t, lerp(2300, 1080, smoother((t - q + 2.6) / 3.2)), a=ramp(t, .2, 2.4)); a1 = ramp(t, T.w("narrow7", "dead"), T.w("narrow7", "dead") + .8); text(f, "Dead rock", 130, 960, 22, "sans", DIM, a1); a2 = ramp(t, T.w("narrow7", "civilisation"), T.w("narrow7", "civilisation") + .8); text(f, "A civilisation that fills the galaxy", W - 130, 960, 22, "sans", DIM, a2, anchor="r"); q = T.w("narrow7", "called"); text(f, "The Great Filter", 1080, 160, 30, "serif", BONE, ramp(t, q + .3, q + 1.2), anchor="c"); return f

@shot("narrow8", -.5, x=1.2)
def behind_ahead(t, d, T):
    a, b = T.w("narrow8", "behind"), T.w("narrow8", "ahead"); bar = 620 if t < b - .9 else lerp(620, 1400, smoother((t - b + .9) / 1.8)); us = ramp(t, .3, 1.2); f = filter_scene(t + 40, bar, us); text(f, "us", W / 2, H / 2 + 44, 22, "sans", AMBER, us, anchor="c"); text(f, "behind us", 600, 960, 24, "sans", BONE, window(t, a - .2, b - .7, .6, .5), anchor="r"); text(f, "ahead of us", 1420, 960, 24, "sans", BONE, ramp(t, b + .2, b + .9)); return f

@shot("narrow9", -.6, x=1.4)
def mars(t, d, T):
    f = still("marsfirst.jpg", tone="archive").view(lerp(.56, .36, t / d), .50, .52, border=cv2.BORDER_REPLICATE) * .74 * edge_fade(y0=.14, y1=.14); cap(f, "The first photograph from the surface of Mars", "Viking 1, 1976. NASA / JPL", window(t, 1.2, min(d, 7.5), 1, .8)); return f

@shot("narrow9", ("word", "makes", -.5), x=1.4)
def closer(t, d, T):
    q = T.w("narrow9", "moves"); f = filter_scene(t + 70, lerp(1400, 1050, smoother((t - q) / 3.4)), 1.0); text(f, "us", W / 2, H / 2 + 44, 22, "sans", AMBER, 1, anchor="c"); return f


# ================================================================= PAPER IN THE DESERT
@shot("paper1", -.6, x=.8)
def tower(t, d, T): f = clip("trintower", tone="archive_dark", start=1.0).full(t * .6, lerp(1.10, 1.02, t / d), .5, .5) * .74; cap(f, "Trinity site, July 1945", "U.S. Department of Energy", window(t, 1.0, min(d, 6.0), .8, .8)); return f

@shot("paper1", ("word", "light", -.12), x=0)
def flash(t, d, T):
    c = clip("trinblast", tone="archive", start=6.6).full(t * .85, 1.04, .5, .42); k = math.exp(-t / 2.1); f = c * lerp(.68, 1.0, k); f = f * (1 - .75 * k) + np.float32([1.0, .985, .95]) * .75 * k; return f * lerp(.13, 1.0, math.exp(-(t / 2.0) ** 1.5))

@functools.lru_cache(1)
def _scraps(): r = np.random.default_rng(14); return [dict(x=r.uniform(-120, 90), d=r.uniform(0, 1.1), s=r.uniform(17, 31), r=r.uniform(1.6, 3.2), p=r.random() * 6.28, q=r.uniform(.6, 1.0), k=r.uniform(.72, 1.24), n=r.normal(0, 1, (6, 2)) * .13) for _ in range(9)]
@shot("paper1", ("word", "he", -.3), x=1.2)
def scraps(t, d, T):
    """The blast wave as Fermi recorded it: paper falls, is pushed sideways, and lands about two and a half metres away."""
    f = black(); gy = 850; q = T.w("paper1", "let"); fl = np.float32([.020, .019, .018]) * np.clip((_grid()[0] - gy) / 40, 0, 1)[..., None]; f += fl; x0 = 520; full = 790
    for s in _scraps():
        u = clamp((t - q - s["d"]) / 3.3); y = lerp(210, gy + 6 * s["q"], u ** 1.35); push = smooth((u - .28) / .72) * full * s["k"]; x = x0 + s["x"] * (.35 + .65 * u) + push + 46 * math.sin(u * 7 + s["p"]) * (1 - u) * min(1, u * 4); an = s["p"] + s["r"] * u * 3.2; tilt = lerp(abs(math.cos(s["p"] + u * 11 * s["r"])), .16, smooth((u - .92) / .08)); sz = s["s"]; P = (np.array([(-1, -.7), (.1, -.82), (1, -.6), (.92, .7), (-.1, .8), (-1, .62)]) + s["n"]) * sz; c, w = math.cos(an if u < .97 else 0), math.sin(an if u < .97 else 0); P = np.stack([P[:, 0] * c - P[:, 1] * w, (P[:, 0] * w + P[:, 1] * c) * max(.10, tilt)], 1) + (x, y)
        m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [np.round(P * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); over(f, np.array([.80, .765, .69]) * (.42 + .52 * tilt if u < .97 else .55), m.astype(np.float32) / 255, ramp(t, .1, .8))
    m = T.w("paper1", "measured"); a = ramp(t, m - .1, m + .9); polyline(f, [(x0, gy + 56), (lerp(x0, x0 + full, a), gy + 56)], AMBER, .9 * a, 1.3); [polyline(f, [(xx, gy + 47), (xx, gy + 65)], AMBER, al, 1.3) for xx, al in ((x0, a), (x0 + full, ramp(a, .9, 1)))]; text(f, "about 2.5 metres", x0 + full / 2, gy + 100, 24, "sans", BONE, ramp(t, m + .6, m + 1.4), anchor="c"); return f

@shot("paper2", -.6, x=1.2)
def mushroom(t, d, T):
    f = clip("trinblast", tone="archive_dark", start=19.6).full(t * .55, lerp(1.05, 1.12, t / d), .5, .40) * .62; a = ramp(t, T.b("paper2") - .1, T.b("paper2") + .8); b = T.w("paper2", "more"); b = ramp(t, b - .1, b + .8); f *= 1 - .35 * a
    text(f, "His estimate", 200, 860, 22, "sans", (.72, .71, .68), a); text(f, "10,000 tons", 200, 912, 44, "sans", BONE, a); text(f, "Later measurements", 620, 860, 22, "sans", (.72, .71, .68), b); text(f, "21,000 to 25,000 tons", 620, 912, 44, "sans", BONE, b); return f

@shot("paper3", -.6, x=1.4)
def fermi_close(t, d, T): return still("fermi.jpg", tone="archive_dark").view(lerp(.50, .505, t / d), lerp(.235, .225, t / d), lerp(.72, .56, smooth(t / d)), border=cv2.BORDER_REPLICATE) * edge_fade(x0=.32, x1=.32, y1=.35) * .92

@shot("paper4", -.6, x=1.4)
def growth(t, d, T):
    """Pure arithmetic: 1.01 to the power of n, on a linear scale."""
    f = black(); q0 = T.w("paper4", "growing"); q1 = T.w("paper4", "thousand") + .5; u = clamp((t - q0) / (q1 - q0)); yr = u * 1000; val = 1.01 ** yr; x0, x1, yb, top = 250, 1670, 800, 560; a = ramp(t, .6, 1.8); out = 1 - ramp(t, T.b("paper5") + .2, T.b("paper5") + 1.6)
    heat = (val / 1.01 ** 1000) ** .55; yy, xx = _grid(); f += (np.exp(-(((xx - 1700) / 760) ** 2 + ((yy - 760) / 620) ** 2)) * heat * .30 * out)[..., None] * np.float32([1.0, .34, .13]); polyline(f, [(x0, yb), (x1, yb)], DIM, .5 * a * out, 1); n = np.linspace(0, yr, 500); X = x0 + n / 1000 * (x1 - x0); Y = yb - 3 - 1.01 ** n / 1.01 ** 1000 * top; c = np.array(BONE) * (1 - heat) + np.array([1.0, .52, .28]) * heat
    if u > .004: polyline(f, np.stack([X, Y], 1), c, .95 * out, 1.8, glow=.25 * heat); point(f, X[-1], Y[-1], c, out, 2.6)
    for g in (0, 250, 500, 750, 1000): text(f, f"{g}", x0 + g / 1000 * (x1 - x0), yb + 34, 17, "mono", DIM, .9 * a * out, anchor="c")
    text(f, "years, growing by one percent a year", x0, yb + 72, 18, "sans", DIM, a * out); b = ramp(t, q0 - .2, q0 + .6) * (1 - ramp(t, d - 1.6, d - .5)); z = smooth((t - T.b("paper5") - .6) / 2.4); text(f, f"\u00d7{val:,.0f}" if val >= 10 else f"\u00d7{val:.1f}", x0, lerp(420, 420, z), 92, "sans", c, b); text(f, "energy use, compared with year zero", x0 + 4, 462, 20, "sans", DIM, b * out); return f

@shot("paper6", -.6, x=1.4)
def match(t, d, T):
    f = black(); q = T.w("paper6", "match"); s = t - q - .15; a = ramp(t, .6, 1.6) * (1 - ramp(t, q - 1.4, q - .3)); text(f, "10,000 years", W / 2, 548, 48, "sans", BONE, ramp(t, T.w("paper6", "ten") - .1, T.w("paper6", "ten") + .7) * (1 - ramp(t, q - 1.0, q - .2)), anchor="c")
    e = T.w("paper6", "one"); c = smoother((t - q + 1.1) / 1.1)
    if t > e and c < 1: x0, xe = 620, 620 + 740 * (1 - math.exp(-(t - e) / 5.5)); la = ramp(t, e, e + .8); xa, xb = lerp(x0, 960, c), lerp(xe, 960, c); polyline(f, [(xa, 640), (xb, 640)], AMBER, .9 * la, 1.6, glow=.3); point(f, xb, 640, AMBER, la, 2.2); text(f, "us, so far", x0, 676, 20, "sans", DIM, la * (1 - ramp(t, T.w("paper6", "say") - .3, T.w("paper6", "say") + .4)))
    if s <= 0: return f
    yy, xx = _grid(); fl = 1 + .05 * math.sin(s * 17) + .04 * math.sin(s * 29 + 1); fa = math.exp(-s * 3.0); st = clamp(s / .10); die = 1 - ramp(t, d - 1.5, d - .5); hgt = (150 * (1 - math.exp(-s * 2.4)) + 70 * fa) * fl * die + 1e-3; wd = 23 * (1 + 1.5 * fa) * (.55 + .45 * die); bx, by = 960, 640; polyline(f, [(960, 652), (962, 990)], (.40, .28, .16), .55 * st * die, 9); disc(f, 960, 650, 8, (.10, .05, .03), st)
    h = (by - yy) / hgt; sway = np.sin(yy / 42 - s * 9) * 5 * np.clip(h, 0, 1.4) ** 1.5; w = wd * np.sqrt(np.clip((h + .16) * 2.4, 0, 1)) * np.clip(1.04 - h, 0, 1) ** .62 + .01; r = np.abs(xx - bx - sway) / w; body = np.clip(1.25 - r, 0, 1) ** 1.1 * (h > -.16) * (h < 1.04); core = np.clip(1 - r * 1.5, 0, 1) * np.clip(1.1 - np.abs(h - .42) * 1.7, 0, 1); f += (body * st * die)[..., None] * np.float32([1.0, .56, .17]) * .92 + (core * st * die)[..., None] * np.float32([.55, .60, .42]) * .75 + (np.exp(-(((xx - bx) / 15) ** 2 + ((yy - by + 2) / 13) ** 2)) * .26 * st * die)[..., None] * np.float32([.2, .4, 1.])
    glow(f, bx, by - 60, 150, (1, .55, .22), .17 * fl * st * die + .30 * fa * st); glow(f, bx, by - 50, 420, (1, .5, .2), .055 * fl * st * die + .10 * fa * st); return f

@functools.lru_cache(1)
def lights():
    """Poisson arrivals: each civilisation is lit briefly; on average one is lit at a time."""
    r = np.random.default_rng(77); t, L = 0.0, []; g = galaxy(); idx = r.integers(0, 20000, 400)
    for i in range(400):
        t += r.exponential(1.25); p = g.p[idx[i]]
        if .15 < np.hypot(p[0], p[2]) < .95: L.append((t, r.uniform(.9, 1.6), p))
    return L
@shot("paper7", -.6, x=1.6)
def oneatatime(t, d, T):
    f = black(); last = T.b("paper8") + .4; cam = Cam((0, 0, 0), 2.35 - .012 * t, .5 + .006 * t, .95, 42); dim = 1 - ramp(t, last - .8, last + 4.5); galaxy().draw(f, cam, .115 * ramp(t, 0, 2) * dim, 2.0)
    for s, l, p in lights():
        if s > last - .6: break
        a = window(t, s + .8, s + .8 + l, .12, .5)
        if a > 0: x, y, _ = cam(p); point(f, x, y, AMBER, a, 2.3)
    a = ramp(t, last, last + .5) * (1 - ramp(t, d - 3.2, d - 1.7)); P = np.array([.42, 0, -.40]); x, y, _ = cam(P); k = smooth((t - last) / 7); point(f, lerp(x, W / 2, k * .5), lerp(y, H / 2, k * .5), AMBER, a, lerp(2.4, 3.0, k)); return f


# ================================================================= GRAINS OF SAND
@shot("sand1", -.6, x=.8)
def deep(t, d, T): return still("webbdeep.jpg", tone="space").view(.50, lerp(.42, .44, t / d), lerp(.62, .56, t / d)) * .85

@shot("sand2", -.6, x=1.4)
def voyager(t, d, T): f = still("record.jpg", tone="archive").view(.5, lerp(.40, .80, smoother(t / d)), lerp(1.0, .74, smooth(t / d)), border=cv2.BORDER_REPLICATE) * .74 * edge_fade(y0=.1, y1=.15); cap(f, "Voyager, before launch, with its golden record", "NASA / JPL, 1977", window(t, 1.0, min(d, 7), .8, .8)); return f

@shot("sand2", ("word", "light", -1.0), x=1.2)
def oneday(t, d, T):
    """4.24 light years is 1,549 light days: one pixel is one day."""
    f = black(); x0, y = 186, 540; n = 1549; q = T.w("sand2", "nearest"); u = smoother((t - q) / (T.w("sand2", "speed") - q)); a = ramp(t, .2, 1.0); k = int(n * u)
    if k > 1: f[y, x0:x0 + k] += np.float32(BONE) * .34
    f[y - 4:y + 5, x0] = np.float32(AMBER) * a; glow(f, x0, y, 14, AMBER, .16 * a); polyline(f, [(x0 + .5, y - 16), (x0 + .5, y - 92)], AMBER, .6 * a, 1); text(f, "One light day", x0, y - 126, 30, "sans", BONE, a); text(f, "Voyager 1, after 49 years", x0, y - 100, 18, "sans", DIM, a)
    b = ramp(u, .97, 1.0); disc(f, x0 + n, y, 4, (1, .72, .52), b); text(f, "Proxima Centauri", x0 + n, y - 58, 24, "sans", BONE, b, anchor="r"); text(f, "4.24 light years, to scale", x0 + n, y - 32, 18, "sans", DIM, b, anchor="r"); return f

def grain(f, x, y, r, a=1.0, seed=3):
    """A grain of sand: an irregular, faceted, translucent lump."""
    if r < 2.2: point(f, x, y, (1.0, .87, .66), a, max(1.1, r)); return
    yy, xx = _grid(); X, Y = (xx - x) / r, (yy - y) / r; q = np.hypot(X, Y); th = np.arctan2(Y, X); R = 1 + .10 * np.sin(2 * th + 1) + .06 * np.sin(3 * th + 2.2) + .035 * np.sin(5 * th) + .02 * np.sin(9 * th + 1); u = q / R; m = np.clip((1 - u) * r / 1.4 + .5, 0, 1); z = np.sqrt(np.clip(1 - u * u, 0, 1)); n = fbm((512, 512), 90 + seed, 6, 6, .6); tx = cv2.remap(n, np.clip((X * .5 + .5) * 380 + 60, 0, 511).astype(np.float32), np.clip((Y * .5 + .5) * 380 + 60, 0, 511).astype(np.float32), cv2.INTER_LINEAR); l = np.clip(-.62 * X - .52 * Y + .55 * z + (tx - .5) * 1.5, 0, 1.3); f *= 1 - (m * a)[..., None]; f += (m * a * (.05 + .80 * l ** 1.2))[..., None] * np.float32([1.0, .82, .58])

@shot("sand3", -.6, x=1.4)
def nextgrain(t, d, T):
    """Powers of ten: from one millimetre to thirty kilometres, true to scale throughout. Marks are drawn larger than life once they fall below a pixel."""
    f = black(); q1 = T.w("sand3", "earth"); q2 = T.w("sand3", "next"); e = T.e("sand3"); lw = np.interp(t, [0, q1 - .6, q1 + 1.6, q2 - .3, e - 1.2, d + 2], np.log([.010, .0072, .165, .19, 40000, 45000])); wd = math.exp(lw); ppm = W / wd; shiftx = np.interp(t, [q2, e], [0, 0]); cx = np.interp(t, [0, q1 - .6, q1 + 1.6, q2 - .3, e - 1.2], [0, 0, .048, .048, 14400]); cx = min(cx, 14400) if t > q2 else cx; cx = min(cx, wd * .34) if t > q2 - .3 else cx
    sx = W / 2 - cx * ppm; sy = 560; a = ramp(t, .1, 1.4); grain(f, sx, sy, .0005 * ppm, a); b = ramp(t, q1, q1 + 1.0) * (1 - ramp(t, q2, q2 + 1.6)); ex = sx + .10 * ppm; point(f, ex, sy, (.62, .76, .92), b, 1.2); ring(f, ex, sy, 15, BONE, .5 * b, 1); text(f, "Earth", ex, sy + 48, 22, "sans", BONE, b, anchor="c"); polyline(f, [(sx + 16, sy), (ex - 20, sy)], DIM, .45 * b, 1); text(f, "10 cm", (sx + ex) / 2, sy - 16, 20, "sans", DIM, b, anchor="c"); text(f, "Sun", sx, sy + (.0005 * ppm if ppm * .0005 > 20 else 0) + 48, 22, "sans", BONE, ramp(t, 1.0, 2.0), anchor="c")
    if t > q2 - .6:
        for m, s in ((1, "1 m"), (10, "10 m"), (100, "100 m"), (1000, "1 km"), (10000, "10 km")):
            R = m * ppm; al = clamp((math.log(max(R, 1)) - math.log(70)) / 1.0) * clamp((math.log(2100) - math.log(max(R, 1))) / .8) * .42
            if al > 0: ring(f, sx, sy, R, BONE, al * .6, 1); text(f, s, sx + R * .7071 + 8, sy - R * .7071 - 6, 18, "mono", DIM, min(1, al * 2.2))
    c = ramp(t, e - 2.0, e - 1.0); nx = sx + 28800 * ppm; grain(f, nx, sy, .5, c) if nx < W + 40 else None; text(f, "the next star", nx, sy + 48, 22, "sans", BONE, c, anchor="c"); polyline(f, [(sx + 16, sy), (nx - 16, sy)], DIM, .45 * c, 1); text(f, "28.8 km", (sx + nx) / 2, sy - 16, 20, "sans", DIM, c, anchor="c"); return f

@shot("sand4", -.6, x=1.6)
def sandgalaxy(t, d, T):
    """Begins between the grains, ends far enough out to see what they add up to."""
    f = black(); g = galaxy(); k = smoother(t / (d * .92)); s = np.array([Galaxy.SUN[0], 0, -Galaxy.SUN[1]]); dist = math.exp(lerp(math.log(.05), math.log(2.3), k)); cam = Cam(s * (1 - smooth(k * 1.15)), dist, .8 + .02 * t, lerp(.10, .62, k), 42); a = ramp(math.log(dist), math.log(.35), math.log(1.9)); x, y, z = cam(g.p); near = np.clip(1.6 / np.maximum(z, .03), .2, 5)
    splat(f, x, y, np.where(z > .012, np.clip(g.a * near * lerp(2.6, .8, a), 0, 1), 0), np.clip(.66 + .02 / np.maximum(z, .02), .66, 1.9), (1.0, .88, .70)); 
    if a > 0: b = black(); galaxy().draw(b, cam, .55, 0); f += b * a
    return f

@shot("sand5", -.6, x=1.4)
def lightcone(t, d, T):
    f = black(); a = ramp(t, .2, 1.4); ox, oy = 960, 860; L = 620; k = smooth((t - .8) / 3.0); yy, xx = _grid(); up = oy - yy; m = np.clip((up - np.abs(xx - ox)) / 3, 0, 1) * np.clip((k * L - up) / 60, 0, 1); f += (m * .035 * a)[..., None] * np.float32([1, .8, .55])
    for s in (-1, 1): polyline(f, [(ox, oy), (ox + s * L * k, oy - L * k)], AMBER, .85 * a, 1.4)
    r = np.random.default_rng(5); pts = r.random((44, 2)) * (1560, 640) + (180, 190); out = np.abs(pts[:, 0] - ox) > (oy - pts[:, 1]); al = ramp(t, 1.6, 3.6); splat(f, pts[:, 0], pts[:, 1], np.where(out, .28, .95) * al, 1.7, BONE); point(f, ox, oy, AMBER, a, 3.2); text(f, "here, now", ox, oy + 44, 20, "sans", DIM, a, anchor="c"); b = ramp(t, 2.2, 3.2); text(f, "can be reached", ox, 330, 22, "sans", BONE, b, anchor="c"); text(f, "cannot", 400, 560, 22, "sans", DIM, b, anchor="c"); text(f, "cannot", 1520, 560, 22, "sans", DIM, b, anchor="c"); q = T.w("sand5", "equations"); e = T.w("sand5", "nobody")
    if t > q:          # the hypothetical shortcut, drawn hollow
        u = np.linspace(0, 1, 60); X = ox + 520 * u ** .8; Y = oy - 300 * u ** 1.5; n = int(60 * clamp((t - q) / 2.6)); g = 1 - .82 * ramp(t, e, e + 1.4)
        for i in range(0, max(0, n - 2), 3): polyline(f, [(X[i], Y[i]), (X[i + 1], Y[i + 1])], COLD, .9 * g, 1.4)
        if n > 56: ring(f, X[-1] + 9, Y[-1], 9, COLD, g, 1.4)
    return f

@shot("sand6", -.6, x=1.6)
def question(t, d, T):
    f = black(); cam = Cam((0, 0, -.24), 1.72, 0, 1.5607, 42); galaxy().draw(f, cam, .34 * ramp(t, 0, 1.6), .7); S = np.array([0, 0, -Galaxy.SUN[1]]); x, y, _ = cam(S); cx, cy, _ = cam(np.zeros(3)); D = math.hypot(cx - x, cy - y); q = T.w("sand6", "send"); m = T.w("sand6", "answer"); e = T.e("sand6"); a = ramp(t, q - .3, q + .5)
    out = clamp((t - q) / (m - q)); back = clamp((t - m) / (e - m)); point(f, x, y, AMBER, 1, 2.8); w = window(t, q, e + 1.5, .3, 1.2)
    if out > 0 and back <= 0 or back > 0: ring(f, x, y, D * out, AMBER, .85 * w * (1 - ramp(back, 0, .3)), 1.5, glow=.18)
    if back > 0: ring(f, cx, cy, D * back, COLD, .85 * w, 1.5, glow=.18); point(f, cx, cy, COLD, 1, 2.4)
    yr = int((out + back) * 260) * 100; text(f, f"{yr:,}", 1770, 900, 46, "sans", BONE, a, anchor="r"); text(f, "years", 1770, 934, 19, "sans", DIM, a, anchor="r"); return f

@shot("sand7", -.6, x=1.8)
def hermit(t, d, T):
    """One old civilisation around one old star. Imagined."""
    f = black(); stars(5000, 33).draw(f, 1 + t * .001, .1, a=.32, fov=40); cx, cy = 960, 540; z = lerp(1.15, .80, smooth(t / d)); glow(f, cx, cy, 120 * z, (.95, .33, .14), .10); glow(f, cx, cy, 44 * z, (1, .42, .20), .20)
    n = 1600; th = np.linspace(0, 2 * math.pi, n); R = 330 * z; inc = .21; X = cx + R * np.cos(th); Y = cy + R * np.sin(th) * inc; X2 = cx + (X - cx) * math.cos(-.16) - (Y - cy) * math.sin(-.16); Y2 = cy + (X - cx) * math.sin(-.16) + (Y - cy) * math.cos(-.16); bk = np.sin(th) < 0; P = np.stack([X2, Y2], 1)
    polyline(f, P[bk], (.80, .46, .34), .62, 1.7); disc(f, cx, cy, 30 * z, (1, .60, .36), 1, 1.5); polyline(f, P[~bk], (.10, .06, .05), 1, 3.2); polyline(f, P[~bk], (.34, .25, .24), .62, 1.4); u = (th[::5] + t * .010) % (2 * math.pi); r = np.random.default_rng(8).random(len(u)) ** 6; splat(f, np.interp(u, th, X2), np.interp(u, th, Y2), .5 * r, .8, COLD); return f

def waterfall(t, a=1.0):
    f = black(); f[250:800, 210:1710] += receiver(t * 118., 1500, 550)[..., None] * np.float32([.96, .93, .86]) * a; return f
@shot("sand8", -.6, x=1.4)
def nothing(t, d, T):
    """The same plot as in the opening, with nothing in it."""
    return waterfall(t, ramp(t, 0, 1.4))


# ================================================================= A SMALL AMOUNT OF WATER
def noise_line(n, seed, amp): r = np.random.default_rng(seed); v = r.normal(0, 1, n); v = np.convolve(v, np.ones(3) / 3, "same"); return v * amp
@shot("tub1", -.6, x=.8)
def wow_curve(t, d, T):
    """The six published intensities (6 E Q U J 5), one every twelve seconds, and the beam shape they trace."""
    f = black(); x0, x1, yb = 250, 1670, 740; a = ramp(t, .2, 1.4); n = 1420; X = np.linspace(x0, x1, n); nz = noise_line(n, 5, 7.5); q = T.w("tub2", "strong"); q2 = T.w("tub2", "seventy"); tau = np.linspace(-150, 150, n); beam = 30.5 * np.exp(-(tau / 25.5) ** 2); prog = clamp((t - .3) / (q - .9)) * .36 if t < q - .6 else lerp(.36, 1, smooth((t - q + .6) / 3.6)); k = max(3, int(prog * n)); Y = yb - nz - beam * 13.0; polyline(f, np.stack([X[:k], Y[:k]], 1), BONE, .85 * a, 1.3)
    for i, v in enumerate((6, 14, 26, 30, 19, 5)):
        tt = -30 + 12 * i; x = x0 + (tt + 150) / 300 * (x1 - x0); al = ramp(prog, (tt + 150) / 300, (tt + 150) / 300 + .03) * float(t > q - .6); disc(f, x, yb - v * 13.0, 5, AMBER, al); text(f, "6EQUJ5"[i], x, yb - v * 13.0 - 22, 24, "mono", AMBER, al, anchor="c")
    b = ramp(t, q2 - .2, q2 + .8); xa, xb = x0 + (150 - 36) / 300 * (x1 - x0), x0 + (150 + 36) / 300 * (x1 - x0); polyline(f, [(xa, yb + 46), (lerp(xa, xb, b), yb + 46)], AMBER, .9 * b, 1.3); text(f, "72 seconds", (xa + xb) / 2, yb + 84, 22, "sans", BONE, b, anchor="c"); return f

@shot("tub2", ("word", "astronomer", -.7), x=1.4)
def wow(t, d, T):
    q = T.w("tub2", "circled"); s = still("wow.jpg", tone="archive"); k = smoother((t - q + 1.0) / 4.2); f = s.view(lerp(.26, .150, k), lerp(.70, .745, k), lerp(.52, .30, k), border=cv2.BORDER_REPLICATE); yy, xx = _grid(); f = f * (.10 + .74 * np.exp(-(((xx - 900) / 900) ** 2 + ((yy - 540) / 560) ** 2)))[..., None]; cap(f, "Printout from the Big Ear telescope, 1977", "Ohio History Connection / NAAPO", window(t, .8, min(d, 6.0), .8, .8)) if False else None; return f

@shot("tub3", -.6, x=1.6)
def cloud(t, d, T):
    q = T.w("tub3", "cloud"); k = window(t, q - .5, q + 3.4, 1.3, 2.1); s = still("m13.jpg", tone="muted"); base = s.view(lerp(.60, .62, t / d), .215, .46); yy, xx = _grid(); g = np.exp(-(((xx - 1180) / 420) ** 2 + ((yy - 470) / 330) ** 2)); l = base.mean(2, keepdims=True); f = l * np.float32([.62, .78, 1.0]) * (.26 + 1.9 * k * g[..., None]); return f

@shot("tub4", -.6, x=1.6)
def hottub(t, d, T):
    f = black(); q = T.w("tub4", "ocean"); globe(f, "earth_day.jpg", 610, 540, 350, lon=-160 + .7 * t, lat=-8, sun=(-.55, .30, .78), cloud="earth_clouds.jpg", atm=.014, gain=.92); a = ramp(t, q - .4, q + .6); x = 1110; text(f, "Everything there is to listen to", x, 440, 20, "sans", DIM, a); text(f, "1.3 billion cubic kilometres", x, 484, 42, "sans", BONE, a); b = T.w("tub4", "tub"); b = ramp(t, b - .3, b + .7); text(f, "Searched so far", x, 600, 20, "sans", DIM, b); text(f, "7,700 litres", x, 644, 42, "sans", AMBER, b); return f

@shot("tub5", -.6, x=1.6)
def listeners(t, d, T):
    """Everyone is receiving. One calls out, and is not there afterwards. Imagined."""
    f = black(); r = np.random.default_rng(21); P = []
    while len(P) < 19:
        p = np.array([r.uniform(170, W - 170), r.uniform(150, H - 170)])
        if all(np.hypot(*(p - o)) > 215 for o in P) and np.hypot(p[0] - 830, p[1] - 560) > 180: P.append(p)
    q = T.w("tub5", "go"); q = q + .3; talk = int(np.argmin([np.hypot(p[0] - 1330, p[1] - 330) for p in P])); th = r.random(len(P)) * 6.28
    def ear(x, y, ang, c, a):
        ring(f, x, y, 30, c, a * .80, 1.4, ang - .95, ang + .95)          # a dish, cupped round its star
    for i, p in enumerate(P):
        a = ramp(t, .5 + i * .16, 1.7 + i * .16); g = 1 - ramp(t, q + 1.7, q + 2.0) if i == talk else 1; point(f, *p, COLD, a * g, 2.8); w = 1 - ramp(t, q - .5, q) if i == talk else 1; ear(*p, th[i] + .05 * math.sin(t * .6 + i), COLD, a * g * w)
    a = ramp(t, 1.5, 2.5); point(f, 830, 560, AMBER, a, 3.0); ear(830, 560, -.4 + .05 * math.sin(t * .5), AMBER, a); s = t - q
    if 0 < s < 1.9: x, y = P[talk]; ring(f, x, y, 150 * (s / 1.6) ** .8, BONE, .8 * (1 - ramp(s, .5, 1.7)), 1.2)
    return f

@shot("tub6", -.6, x=1.6)
def odds(t, d, T):
    f = black(); q = T.w("tub6", "numbers"); p = T.w("tub6", "paradox"); b1 = T.w("tub6", "better"); b2 = T.w("tub6", "fair"); u = 1 - ramp(t, b1 - 1.2, b1 - .3); x0, x1, yb = 300, 1620, 760
    if u > 0:          # how many, given honest uncertainty: a curve instead of a number
        x = np.linspace(-1, 1, 900); g = np.where(x < .13, np.exp(-np.abs((x - .13) / .40) ** 1.7), np.exp(-np.abs((x - .13) / .27) ** 2.2)); g /= g.max(); X = lerp(x0, x1, (x + 1) / 2); Y = yb - g * 380; k = max(3, int(900 * smooth((t - q + .4) / 3.0))); a = ramp(t, T.w("tub6", "same") - .4, T.w("tub6", "same") + 1.2) * u; xm = lerp(x0, x1, .5)
        s = ramp(t, p, p + 1.2) * u
        if s > 0: m = np.zeros((H, W), np.uint8); i = X <= xm; cv2.fillPoly(m, [np.round(np.concatenate([np.stack([X[i], Y[i]], 1), [(xm, yb), (x0, yb)]]) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); over(f, AMBER, m.astype(np.float32) / 255, .20 * s); text(f, "just us", xm - 24, yb - 40, 24, "sans", AMBER, s, anchor="r")
        polyline(f, [(x0, yb), (x1, yb)], DIM, .6 * a, 1); polyline(f, np.stack([X[:k], Y[:k]], 1), BONE, .95 * a, 1.6); polyline(f, [(xm, yb - 420), (xm, yb + 10)], BONE, .35 * a, 1); text(f, "one", xm, yb + 40, 20, "sans", DIM, a, anchor="c"); text(f, "fewer", x0, yb + 40, 20, "sans", DIM, a); text(f, "civilisations in the galaxy, on average", x1, yb + 40, 20, "sans", DIM, a, anchor="r"); text(f, "Schematic", x0, 300, 17, "sans", DIM, .8 * a)
    for y, s1, lo, hi, q_ in ((430, "Alone in the galaxy", 53, 99.6, b1), (690, "Alone in the observable universe", 39, 85, b2)):
        a = ramp(t, q_ - .5, q_ + .5)
        if a > 0:
            k = smooth((t - q_ + .2) / 1.6); XX = lambda v: lerp(x0, x1, v / 100); text(f, s1, x0, y - 48, 30, "sans", BONE, a); polyline(f, [(x0, y), (x1, y)], DIM, .5 * a, 1)
            for v in (0, 50, 100): polyline(f, [(XX(v), y - 6), (XX(v), y + 6)], DIM, .7 * a, 1); text(f, f"{v}%", XX(v), y + 34, 17, "mono", DIM, .9 * a, anchor="c")
            polyline(f, [(XX(lo), y), (lerp(XX(lo), XX(hi), k), y)], AMBER, .95 * a, 7); text(f, f"{lo:g}\u2013{hi:g}%", x1, y - 48, 30, "sans", AMBER, ramp(k, .5, 1) * a, anchor="r")
    return f * (1 - ramp(t, d - 1.9, d - .4))

@shot("tub7", -.6, x=1.6)
def empty_house(t, d, T): q = T.w("tub7", "empty"); return night_house(t + 40, lit=1 - ramp(t, q + .5, q + .72), push=.55 + .45 * t / d)


# ================================================================= THE CATALOGUE
@shot("cat1", -.6, x=.8)
def cat_dark(t, d, T): f = black(); stars(26000, 12).draw(f, .9 + t * .002, -.1, a=.85, fov=46, t=t); return f

@shot("cat2", -.6, x=1.2)
def pulsar(t, d, T):
    f = black(); y = 560; sp = 210.; xe = 1500; a = ramp(t, .1, 1.0); x = np.arange(150, xe); tt = t - (xe - x) / sp; r = np.random.default_rng(6); base = noise_line(40000, 7, 5.0); g = base[np.clip((tt * sp + 9000).astype(int), 0, 39999)]; k = np.floor((tt - PEN_LEAD) / PULSAR + .5); amp = pulse_amp(k) * (k >= 0); dt = tt - PEN_LEAD - k * PULSAR; Y = y - g - 210 * amp * np.exp(-(dt / .026) ** 2) * (dt < .2); fade = np.clip((x - 150) / 260, 0, 1); polyline(f, np.stack([x[180:], Y[180:]], 1), BONE, .9 * a, 1.5); polyline(f, np.stack([x[:182], Y[:182]], 1), BONE, .45 * a, 1.5); point(f, xe, Y[-1], AMBER, a, 2.6)
    for j in range(-12, 40):
        xx = xe - (t - PEN_LEAD - j * PULSAR) * sp
        if 150 < xx < xe: polyline(f, [(xx, y + 92), (xx, y + 104)], DIM, .7 * a, 1)
    j = clamp((t - PEN_LEAD) / 1); text(f, "1.337 seconds", 1500, y + 148, 20, "sans", DIM, ramp(t, T.w("cat2", "every"), T.w("cat2", "every") + 1), anchor="r"); q = T.w("cat2", "labelled"); text(f, "LGM", 420, 290, 76, "serifi", AMBER, ramp(t, q + .2, q + 1.0)); return f

@shot("cat3", -.6, x=1.6)
def crab(t, d, T): f = still("crab.jpg", tone="muted_dark").view(lerp(.50, .515, t / d), lerp(.50, .495, t / d), lerp(.70, .50, smooth(t / d))) * .9; cap(f, "Crab Nebula, with a pulsar at its centre", "NASA / ESA", window(t, 1.0, d, 1, .8)); return f

@shot("cat4", -.6, x=1.8)
def cat_hold(t, d, T):
    """Everything gets looked at, and everything gets filed. One of them is flickering."""
    f = black(); s = stars(26000, 12); yaw = lambda u: 1.1 + u * .002; s.draw(f, yaw(t), -.1, a=.95 * ramp(t, 0, 1.5), fov=46, t=t); x, y = s.project(yaw(t), -.1, 46); ids = _filed(); q = T.w("cat4", "mistake"); step = max(.9, (d - 1.6 - q) / len(ids)); n = (t - q) / step
    for i, j in enumerate(ids):
        if n < i: break
        odd = i == len(ids) - 3; b = .55 + .45 * math.sin(t * 5.1) * math.sin(t * 2.3 + 1) if odd else 1.0; point(f, x[j], y[j], BONE, .75 * b, 1.7); a = ramp(n - i, .45, .75) * lerp(1, .5, ramp(n - i, 1.2, 2.6)); text(f, "star", x[j] + 24, y[j] + 7, 22, "sans", BONE, .72 * a)
    if 0 < n + .5:          # the cursor
        i = int(clamp(math.floor(n), 0, len(ids) - 1)); k = smoother(clamp((n - i) / .42)) if i > 0 else 1.0; j0, j1 = ids[max(0, i - 1)], ids[i]; cx, cy = lerp(x[j0], x[j1], k), lerp(y[j0], y[j1], k); r = 13; al = ramp(n, -.5, .1) * (1 - ramp(t, d - 1.4, d - .4))
        for u, v in ((-1, -1), (1, -1), (-1, 1), (1, 1)): polyline(f, [(cx + u * r, cy + v * (r - 6)), (cx + u * r, cy + v * r), (cx + u * (r - 6), cy + v * r)], BONE, .8 * al, 1.1)
    return f

@functools.lru_cache(1)
def _filed():
    """Fourteen bright, well separated stars of the field above, visited in a wandering order."""
    s = stars(26000, 12); x, y = s.project(1.1 + 11 * .002, -.1, 46); ok = np.where((x > 260) & (x < 1600) & (y > 170) & (y < 860))[0]; ok = ok[np.argsort(-s.a[ok])]; P = []
    for i in ok:
        if all(math.hypot(x[i] - x[j], (y[i] - y[j]) * 1.3) > 230 for j in P): P.append(int(i))
        if len(P) == 14: break
    o = [P[0]]; P = P[1:]
    while P: P.sort(key=lambda j: abs(math.hypot(x[j] - x[o[-1]], y[j] - y[o[-1]]) - 380)); o.append(P.pop(0))
    return o

@functools.lru_cache(1)
def _kic(): k = np.load(f"{WORK}/data/kic.npy"); return (k[0], k[1]) if k.shape[0] == 2 else (k[:, 0], k[:, 1])
@shot("cat5", ("word", "star", -1.4), x=1.4)
def three_oddities(t, d, T):
    f = black(); x0, x1, yb = 250, 1670, 760; q1 = T.w("cat5", "heat") - .9; q2 = T.w("cat5", "rule") - .8; a = window(t, .1, q1, .8, .6)
    if a > 0:
        tm, fl = _kic(); k = smooth((t - .3) / (q1 - 2.0)); n = int(len(tm) * k); X = lerp(x0, x1, (tm - tm.min()) / (tm.max() - tm.min())); Y = 430 + (1 - fl) * 2050
        g = np.where(np.diff(X[:n]) > 6)[0] + 1 if n > 3 else []
        for s in np.split(np.arange(n), g): polyline(f, np.stack([X[s], Y[s]], 1), BONE, .9 * a, 1.25) if len(s) > 1 else None
        polyline(f, [(x0, yb + 20), (x1, yb + 20)], DIM, .5 * a, 1); text(f, "Brightness of one star, 2009 to 2013", x0, yb + 58, 20, "sans", DIM, a); q = ramp(k, .62, .72) * a; xi = X[int(np.argmin(np.abs(tm - 792.7)))]; text(f, "\u221215%", xi + 22, 720, 24, "sans", AMBER, q)
    b = window(t, q1, q2, .7, .6)
    if b > 0:
        u = np.linspace(0, 1, 900); bb = lambda c: (lambda z: z ** 3 / (np.exp(z) - 1))(np.maximum(2.82 * c / np.maximum(u, 1e-3), 1e-3) ** 1.0 * 1.0) / 1.42; g = np.exp(-((np.log(np.maximum(u, .01)) - math.log(.24)) / .42) ** 2); ex = .17 * np.exp(-((np.log(np.maximum(u, .01)) - math.log(.70)) / .16) ** 2); X = lerp(x0, x1, u); k = max(3, int(900 * smooth((t - q1 - .1) / 1.8))); polyline(f, np.stack([X, yb - g * 420], 1)[:k], DIM, .7 * b, 1.2); polyline(f, np.stack([X, yb - (g + ex) * 420], 1)[:k], BONE, .95 * b, 1.6); s = ramp(t, q1 + 1.6, q1 + 2.4) * b; m = np.zeros((H, W), np.uint8); i = (u > .45); cv2.fillPoly(m, [np.round(np.concatenate([np.stack([X[i], yb - (g + ex)[i] * 420], 1), np.stack([X[i], yb - g[i] * 420], 1)[::-1]]) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); over(f, AMBER, m.astype(np.float32) / 255, .45 * s); polyline(f, [(x0, yb + 20), (x1, yb + 20)], DIM, .5 * b, 1); text(f, "visible light", x0 + 200, yb + 58, 20, "sans", DIM, b); text(f, "heat", x0 + 1010, yb + 58, 20, "sans", DIM, b, anchor="c"); text(f, "Schematic", x1, yb + 58, 17, "sans", DIM, .8 * b, anchor="r")
    c = ramp(t, q2, q2 + .7)
    if c > 0:
        r = np.random.default_rng(55); n = 260; u = r.random(n); X = lerp(x0 + 60, x1 - 60, u); Yl = lerp(yb - 30, 290, u); Y0 = r.uniform(260, yb, n); k = smoother((t - q2 - .3) / 3.0); Y = Yl + (Y0 - Yl) * (1 - k); splat(f, X, Y, .62 * c, 1.35, BONE); polyline(f, [(x0, yb + 20), (x1, yb + 20)], DIM, .5 * c, 1); text(f, "Schematic", x1, yb + 58, 17, "sans", DIM, .8 * c, anchor="r")
    return f

@functools.lru_cache(1)
def rows():
    L = []
    for l in open(f"{WORK}/data/hip.tsv"):
        if l.startswith("#") or not re.match(r"\s*\d+\t", l): continue
        p = [x.strip() for x in l.rstrip("\n").split("\t")]
        if len(p) >= 7 and all(p[:5]): L.append(p[:7])
    k = next(i for i, p in enumerate(L) if p[1] > "20 06 15.46"); L.insert(k, ["KIC 8462852", "20 06 15.46", "+44 27 24.8", "11.71", "2.22", "0.51", "F3"]); return L, k
@shot("cat6", -.6, x=1.4)
def catalogue(t, d, T):
    """Hipparcos, entries 98700 onward (real rows); the flickering star is filed among them."""
    f = black(); R, K = rows(); cols = (330, 640, 890, 1160, 1300, 1440, 1560); e = T.e("cat6"); k = clamp(t / (e - .5)); s = K - 16 * (1 - k) ** 2.2 * 6; y0 = 540; a = ramp(t, .1, 1.2); q = T.w("cat6", "number"); c = ramp(t, q, q + .8); z = T.w("cat6", "catalogue")
    for i in range(int(s) - 14, int(s) + 16):
        y = y0 + (i - s) * 40
        if not (120 < y < 960) or i >= len(R): continue
        p = R[i]; hot = i == K; v = math.exp(-((y - y0) / 330) ** 2) * a; col = np.array(BONE) * .80; col = col * (1 - c) + np.array(AMBER) * c if hot else col; v *= clamp((y - 196) / 90); al = v if not hot else a * lerp(v, 1, c) * (1 - .55 * ramp(t, e + .3, d - .8))
        for x, w in zip(cols, p): text(f, (("HIP " + w) if x == 330 and not hot else w), x, y, 21, "mono", tuple(col), al)
    for x, w in zip(cols, ("Object", "RA", "Dec", "V", "Plx", "B\u2212V", "Type")): text(f, w, x, 150, 18, "sans", DIM, a)
    return f

@shot("cat7", -.6, x=1.6)
def going_out(t, d, T):
    f = black(); s = stars(14000, 44); r = np.random.default_rng(3); q0 = T.w("cat7", "waiting"); q1 = T.w("cat7", "cold") + .6; die = lerp(q0, q1, r.random(14000) ** .62) + (s.a > .3) * .9; x, y = s.project(.4 + t * .0012, .12, 44); k = np.clip((die - t) / .9, 0, 1); c = s.c * np.stack([np.ones(14000), .35 + .65 * k, .15 + .85 * k], 1); splat(f, x, y, s.a * .95 * k * ramp(t, 0, 1.5), s.s * 1.05, c); q = T.w("cat7", "awake"); point(f, 1130, 610, AMBER, ramp(t, q - .5, q + .9), 2.4); return f

@shot("cat8", -.6, x=1.6)
def identical(t, d, T):
    f = black(); s = stars(26000, 61); g = black(); s.draw(g, .5, .1, a=.9, fov=50, t=t); q = T.w("cat8", "same"); half = g[:, 480:1440]; j = ramp(t, T.e("cat8") - 1.0, T.e("cat8") + 2.4); f[:, :960] += half; f[:, 960:] += half; a = ramp(t, .4, 1.4); polyline(f, [(960, 130), (960, 950)], BONE, .55 * a * (1 - j), 1.1); u = T.w("cat8", "full"); v = T.w("cat8", "none"); text(f, "Full", 480, 940, 34, "serif", BONE, ramp(t, u - .1, u + .8) * (1 - j), anchor="c"); text(f, "Empty", 1440, 940, 34, "serif", BONE, ramp(t, v - .4, v + .5) * (1 - j), anchor="c"); return f * (1 - .25 * j)


# ================================================================= THE CONTROL
SIL = (("Nobody was ever there", "nobody"), ("They were, and they\u2019ve gone", "they've"), ("Too far away", "far"), ("Nothing to say", "nothing"))
@shot("ctrl1", -.6, x=.8)
def silences(t, d, T):
    f = black(); x0, x1 = 690, 1690; nz = noise_line(4000, 12, 4.2); e = T.e("ctrl1"); m = smoother((t - e - .1) / 2.0)
    for i, (s, w) in enumerate(SIL):
        q = T.w("ctrl1", w) - (.5 if i != 1 else 1.6) - (.0 if i != 3 else 1.6); a = ramp(t, q, q + .8); y = lerp(345 + i * 130, 540, m); k = max(3, int(1000 * smooth((t - q) / 2.4))); off = int(t * 60) % 2500; X = np.linspace(x0, x1, 1000)[:k]
        if a > 0: polyline(f, np.stack([X, y - nz[off:off + 1000][:k]], 1), BONE, .85 * a * (1 if i == 0 else 1 - ramp(m, .9, 1)), 1.25); text(f, s, 230, y + 8, 25, "sans", BONE, a * (1 - ramp(m, 0, .5)))
    return f * (1 - ramp(t, d - 1.3, d - .2))

@shot("ctrl2", -.6, x=1.4)
def galileo(t, d, T): f = still("galdeploy.jpg", tone="space").view(lerp(.50, .52, t / d), lerp(.52, .47, t / d), lerp(.98, .88, t / d), border=cv2.BORDER_REPLICATE) * .72 * edge_fade(y1=.42); cap(f, "Galileo, leaving the Space Shuttle", "NASA, 1989", window(t, .9, d, .8, .8)); return f

@shot("ctrl2", ("word", "Jupiter", -.6), x=1.4)
def jupiter(t, d, T):
    f = black(); stars(9000, 4).draw(f, .9, .1, a=.35); globe(f, "jupiter.jpg", 1230, 560, 470, lon=40 + 1.1 * t, lat=3, tilt=-3, sun=(-.80, .12, .45), rough=.75, gain=.95, amb=.001); x = lerp(330, 640, t / d); globe(f, "moon.jpg", x, 480, 13, lon=0, sun=(-.80, .12, .45), gain=1.5, amb=.002); return f

@shot("ctrl2", ("word", "Europa", -.5), x=1.6)
def europa(t, d, T): f = still("europa_hem.jpg", tone="muted").view(lerp(.50, .47, t / d), lerp(.56, .50, t / d), lerp(1.45, .98, smooth(t / d)), border=cv2.BORDER_CONSTANT) * .95; cap(f, "Europa, as Galileo saw it", "NASA / JPL-Caltech / SETI Institute", window(t, 1.0, d, 1, .8)); return f

@shot("ctrl3", -.6, x=1.6)
def plunge(t, d, T):
    f = still("jupcas.jpg", tone="space").view(lerp(.40, .46, t / d), .50, lerp(1.90, 1.55, t / d), border=cv2.BORDER_CONSTANT) * .92; q = T.w("ctrl3", "steered") - .4; e = T.w("ctrl3", "destroyed") + .1; k = clamp((t - .8) / (e - .8)); z = 1; P = lambda u: (lerp(1840, 1218, u ** 1.15), lerp(205, 640, u ** 1.7)); u = np.linspace(max(0, k - .22), k, 40); a = ramp(t, .8, 2.0) * (1 - ramp(t, e - .02, e + .12)); pts = np.array([P(v) for v in u])
    for i in range(0, 38, 2): polyline(f, pts[i:i + 3], AMBER, .30 * a * (i / 38) ** 2, 1)
    point(f, *P(k), AMBER, a, 1.9); return f

@shot("ctrl4", -.6, x=1.8)
def ice(t, d, T): return still("europa_spots.jpg", tone="ice").view(lerp(.40, .60, t / d), lerp(.58, .46, t / d), lerp(.72, .64, t / d), border=cv2.BORDER_REPLICATE) * .84

@shot("ctrl5", -.7, x=2.2)
def ice2(t, d, T): return still("europa_ice.jpg", True).view(lerp(.44, .50, t / d), lerp(.50, .46, t / d), lerp(.62, .54, t / d), border=cv2.BORDER_REPLICATE) ** 1.5 * .62 * np.float32([.97, 1.0, 1.04])

@shot("ctrl6", -.7, x=2.0)
def passing(t, d, T):
    """During the silence after the line, something dark goes by, and keeps its distance."""
    f = black(); s = stars(120000, 8, 1.15); e = T.e("ctrl6") + .2; u = (t - e) / (d - e - .3); cx, cy = lerp(1900, 60, u), 300 + 210 * math.sin(clamp(u) * math.pi) * -1 + 130; th = .10
    def m(x, y):
        dx, dy = x - cx, y - cy; X, Y = dx * math.cos(th) + dy * math.sin(th), -dx * math.sin(th) + dy * math.cos(th); return 1 - np.clip(1 - (np.hypot(X / 118, Y / 44) - 1) * 12, 0, 1) * float(0 < u < 1)
    s.draw(f, 1.9 + t * .0006, .15, a=1.25 * ramp(t, 0, 2), fov=36, t=t, mask=m); point(f, 1000, 760, AMBER, .9 * ramp(t, .6, 2.4), 2.0); return f

@shot("ctrl7", -.6, x=1.8)
def nightside(t, d, T):
    f = black(); stars(9000, 6).draw(f, .8, .1, a=.42, t=t); globe(f, "earth_day.jpg", 960, 1210, 860, lon=2 + 1.0 * t, lat=-6, sun=(.66, .42, -.95), night="earth_night.jpg", cloud="earth_clouds.jpg", atm=.015, nk=1.9, gain=.9); return f

@shot("ctrl8", -.5, x=2.0)
def last(t, d, T):
    """All the way back out."""
    f = black(); e = T.e("ctrl8"); k = smooth(t / (e + 7.0)); R = math.exp(lerp(math.log(330), math.log(1.3), k)); stars(9000, 6).draw(f, .8, .1, a=lerp(.42, .75, k) * (1 - ramp(t, e + 6.0, e + 8.4)), t=t); cy = 540
    b = ramp(math.log(R), math.log(8), math.log(3.2)) if False else 1 - ramp(R, 2.5, 9); 
    if b < 1: g = black(); globe(g, "earth_day.jpg", 960, cy, R, lon=20 + 1.0 * t, lat=12, sun=(.80, .40, .02), night="earth_night.jpg", cloud="earth_clouds.jpg", atm=.03, nk=1.1); f += g * (1 - b)
    point(f, 960, cy, (.86, .90, 1.0), b * (1 - ramp(t, e + 8.4, e + 10.4)), 1.5); return f
