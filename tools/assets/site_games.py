"""Pictures for HardReset, The Lantern Keepers, Lanternfall Online and Continue Screen.
    python3 tools/assets/site_games.py [hardreset|keepers|lanternfall|trial|continue ...]
Most game "screenshots" come out of a tiny software renderer (R3): flat-shaded low-poly, chunky textures, fog. It is how 2004 looked."""
from lib import *
import sys
S = 'assets/sites/'
rnd = random.Random(7)

# ───────────────────────── a very small 3D engine ─────────────────────────
def _tex():
    n = fbm(128, 128, 16, 4, 3); t = {'noise': .55 + .9 * n, 'flat': np.ones((128, 128))}
    b = np.ones((128, 128)); y, x = np.mgrid[0:128, 0:128]; row = y // 16; bx = (x + (row % 2) * 16) % 32; b[(y % 16 < 2) | (bx < 2)] = .5; var = np.random.default_rng(1).random((8, 5)); b *= .75 + .45 * var[row, ((x + (row % 2) * 16) // 32) % 5]; t['brick'] = b * (.7 + .6 * n)
    p = np.ones((128, 128)); pl = x // 16; p[x % 16 < 1.5] = .4; v = np.random.default_rng(2).random(8); grain = fbm(128, 128, 6, 2, 9); p *= (.75 + .4 * v[pl]) * (.75 + .5 * grain); t['plank'] = p
    s = np.ones((128, 128)); s[(y % 32 < 1.5) | (x % 32 < 1.5)] = .55; vv = np.random.default_rng(4).random((4, 4)); s *= (.8 + .35 * vv[y // 32, x // 32]) * (.7 + .6 * n); t['slab'] = s
    c = np.where(((x // 16) + (y // 16)) % 2 == 0, 1.0, .55); t['check'] = c * (.8 + .4 * n)
    e = np.full((128, 128), .8); q = np.random.default_rng(6)
    for _ in range(90): a, b, w, h = q.integers(0, 120), q.integers(0, 120), q.integers(1, 30), 1; e[b:b + (w if q.random() < .5 else h), a:a + (h if q.random() < .5 else w)] = q.choice([.5, 1.15])
    for _ in range(46): a, b, w, h = q.integers(0, 120), q.integers(0, 120), q.integers(3, 14), q.integers(3, 9); e[b:b + h, a:a + w] = q.choice([.18, .25, 1.9, 2.4, .2])
    t['pcb'] = e * (.85 + .3 * n)
    g = np.ones((128, 128)); g[(y % 12 < 3)] = .7; t['stripe'] = g * (.8 + .4 * n)
    return t
TEX = _tex()
class R3:
    def __init__(s, w, h, eye, at, fov=60, ss=2):
        s.W, s.H, s.ss = w * ss, h * ss, ss; s.eye = np.array(eye, float); f = np.array(at, float) - s.eye; f /= np.linalg.norm(f); r = np.cross(f, [0, 1, 0]); r /= np.linalg.norm(r); u = np.cross(r, f); s.B = np.stack([r, u, f]); s.k = s.W / 2 / math.tan(math.radians(fov) / 2)
        s.z = np.full((s.H, s.W), np.inf); s.id = np.full((s.H, s.W), -1, np.int32); s.N, s.C, s.T, s.E = [], [], [], []; s.lights = []; s.blobs = []; s.glows = []
    def view(s, p): return (np.asarray(p, float) - s.eye) @ s.B.T
    def proj(s, p):
        """world → final image pixel (x, y, depth)"""
        v = s.view(p); return (s.W / 2 + v[0] / v[2] * s.k) / s.ss, (s.H / 2 - v[1] / v[2] * s.k) / s.ss, v[2]
    def poly(s, P, col, tex='noise', ts=1.0, emit=0, n=None):
        P = [np.asarray(p, float) for p in P]; nn = np.cross(P[1] - P[0], P[2] - P[0]); L = np.linalg.norm(nn)
        if L < 1e-9 and len(P) > 3: nn = np.cross(P[2] - P[0], P[3] - P[0]); L = np.linalg.norm(nn)
        if L < 1e-9: return
        nn = nn / L if n is None else np.array(n, float)
        if n is None and np.dot(nn, s.eye - P[0]) < 0: nn = -nn
        V = [s.view(p) for p in P]; O = []; near = .12
        for i in range(len(V)):
            a, b = V[i], V[(i + 1) % len(V)]
            if a[2] > near: O.append(a)
            if (a[2] > near) != (b[2] > near): O.append(a + (b - a) * (near - a[2]) / (b[2] - a[2]))
        if len(O) < 3: return
        i = len(s.N); s.N.append(nn); s.C.append(np.array(rgb(col), float) if isinstance(col, str) else np.array(col, float)); s.T.append((tex, ts)); s.E.append(emit)
        Q = [(s.W / 2 + v[0] / v[2] * s.k, s.H / 2 - v[1] / v[2] * s.k, 1 / v[2]) for v in O]
        for j in range(1, len(Q) - 1): s._tri(Q[0], Q[j], Q[j + 1], i)
    def _tri(s, a, b, c, i):
        x0, x1 = max(0, int(min(a[0], b[0], c[0]))), min(s.W - 1, int(max(a[0], b[0], c[0])) + 1); y0, y1 = max(0, int(min(a[1], b[1], c[1]))), min(s.H - 1, int(max(a[1], b[1], c[1])) + 1)
        if x0 > x1 or y0 > y1: return
        d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(d) < 1e-9: return
        y, x = np.mgrid[y0:y1 + 1, x0:x1 + 1]; x = x + .5; y = y + .5; l = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d; m = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d; n = 1 - l - m
        q = (l >= -1e-6) & (m >= -1e-6) & (n >= -1e-6)
        if not q.any(): return
        iz = l * a[2] + m * b[2] + n * c[2]; z = 1 / np.maximum(iz, 1e-9); zz = s.z[y0:y1 + 1, x0:x1 + 1]; q &= z < zz; zz[q] = z[q]; s.id[y0:y1 + 1, x0:x1 + 1][q] = i
    # shapes. R = rotation about y (radians) and an optional 3x3
    def hull(s, bot, top, col, **k):
        n = len(bot); [s.poly([bot[i], bot[(i + 1) % n], top[(i + 1) % n], top[i]], col, **k) for i in range(n)]; s.poly(top, col, **k); s.poly(bot, col, **k)
    def box(s, c, sz, col, ry=0, taper=1, M=None, o=None, **k):
        """c = centre of the base"""
        a, h, b = sz[0] / 2, sz[1], sz[2] / 2; M = rot(ry) if M is None else M; o = np.array(c if o is None else o, float)
        f = lambda X, Y, Z: o + M @ np.array([X, Y, Z], float); t = taper if isinstance(taper, tuple) else (taper, taper)
        s.hull([f(-a, 0, -b), f(a, 0, -b), f(a, 0, b), f(-a, 0, b)], [f(-a * t[0], h, -b * t[1]), f(a * t[0], h, -b * t[1]), f(a * t[0], h, b * t[1]), f(-a * t[0], h, b * t[1])], col, **k)
    def cyl(s, c, r0, r1, h, col, n=8, M=None, caps=True, **k):
        M = np.eye(3) if M is None else M; o = np.array(c, float); ring = lambda r, y: [o + M @ np.array([math.cos(i / n * 2 * math.pi) * r, y, math.sin(i / n * 2 * math.pi) * r]) for i in range(n)]
        b, t = ring(r0, 0), ring(max(r1, 1e-3), h); [s.poly([b[i], b[(i + 1) % n], t[(i + 1) % n], t[i]], col, **k) for i in range(n)]
        if caps: s.poly(t, col, **k)
    def ball(s, c, r, col, n=8, sy=1, **k):
        o = np.array(c, float); m = max(3, n // 2); P = [[o + [math.cos(j / n * 2 * math.pi) * r * math.sin(i / m * math.pi), math.cos(i / m * math.pi) * r * sy, math.sin(j / n * 2 * math.pi) * r * math.sin(i / m * math.pi)] for j in range(n)] for i in range(m + 1)]
        for i in range(m):
            for j in range(n): s.poly([P[i][j], P[i][(j + 1) % n], P[i + 1][(j + 1) % n], P[i + 1][j]] if i else [P[1][j], P[0][0], P[1][(j + 1) % n]], col, **k)
    def ground(s, fn, size=40, n=34, col='#4a4438', cx=0, cz=0, colfn=None, **k):
        g = np.linspace(-size / 2, size / 2, n + 1); H = [[fn(cx + x, cz + z) for x in g] for z in g]
        for j in range(n):
            for i in range(n):
                p = [(cx + g[i], H[j][i], cz + g[j]), (cx + g[i + 1], H[j][i + 1], cz + g[j]), (cx + g[i + 1], H[j + 1][i + 1], cz + g[j + 1]), (cx + g[i], H[j + 1][i], cz + g[j + 1])]; c = colfn(cx + g[i], cz + g[j], H[j][i]) if colfn else col
                s.poly(p[:3], c, **k); s.poly([p[0], p[2], p[3]], c, **k)
    def tree(s, x, y, z, h=5, col='#2a2420', seed=1, depth=3, r=.16):
        q = random.Random(seed)
        def br(o, M, L, r, d):
            s.cyl(o, r, r * .62, L, col, n=5, M=M, caps=False)
            if d == 0: return
            e = np.array(o) + M @ np.array([0, L, 0])
            for i in range(3 if d > 1 else 2): br(e, rot(q.uniform(0, 6.28)) @ rotx(q.uniform(.35, .95)) @ M if d < depth else rot(q.uniform(0, 6.28)) @ rotx(q.uniform(.25, .7)), L * q.uniform(.55, .78), r * .6, d - 1)
        br((x, y, z), rotx(q.uniform(-.1, .1)), h * .42, r * h / 5, depth)
    def light(s, p, col='#ffb050', power=1.0, rng=7, glow=1.0):
        s.lights.append((np.array(p, float), np.array(rgb(col), float) / 255 * power, rng))
        if glow: s.glows.append((p, col, glow))
    def render(s, sky, amb='#2a2e3c', sun=((.4, .8, .3), '#303848'), fog=('#0c0f18', 8, 40), bloom=.35, glowsize=1.0):
        H, W = s.H, s.W; y, x = np.mgrid[0:H, 0:W]; d = np.stack([(x + .5 - W / 2) / s.k, (H / 2 - y - .5) / s.k, np.ones((H, W))], -1); hit = s.id >= 0; z = np.where(hit, s.z, 1e6); P = s.eye + (d * z[..., None]) @ s.B
        i = np.maximum(s.id, 0); N = np.array(s.N)[i]; C = np.array(s.C)[i] / 255; E = np.array(s.E)[i]
        names = [t[0] for t in s.T]; ts = np.array([t[1] for t in s.T])[i]; a = np.abs(N); ax = a.argmax(-1); U = np.where(ax == 0, P[..., 2], P[..., 0]); V = np.where(ax == 1, P[..., 2], P[..., 1]); U = np.where(hit, U, 0); V = np.where(hit, V, 0)
        u = (np.floor(U * 32 / ts) % 128).astype(int); v = (np.floor(-V * 32 / ts) % 128).astype(int); kinds = list(dict.fromkeys(names)); kid = np.array([kinds.index(n) for n in names])[i]; T = np.ones((H, W))
        for q, n in enumerate(kinds): m = kid == q; T[m] = TEX[n][v[m], u[m]]
        L = np.array(rgb(amb), float)[None, None] / 255 * (1 + .25 * N[..., 1:2]); sd = np.array(sun[0], float); sd /= np.linalg.norm(sd); L = L + np.maximum(0, (N @ sd))[..., None] * np.array(rgb(sun[1]), float) / 255
        for p, c, r in s.lights: D = p - P; q = np.sqrt((D ** 2).sum(-1)) + 1e-6; L = L + ((.25 + .75 * np.maximum(0, (N * D).sum(-1) / q)) * np.clip(1 - q / r, 0, 1) ** 1.6 * 2.2)[..., None] * c
        for bx, bz, br, by in s.blobs: q = np.hypot(P[..., 0] - bx, P[..., 2] - bz) / br; m = np.clip(1 - q, 0, 1) * (np.abs(P[..., 1] - by) < .35) * (N[..., 1] > .5); L = L * (1 - .7 * m)[..., None]
        L = np.where(E[..., None] > 0, np.maximum(L, E[..., None]), L); c = C * T[..., None] * L; f = np.clip((z - fog[1]) / (fog[2] - fog[1]), 0, 1)[..., None]; f = np.where(E[..., None] > 0, f * .5, f); c = c * (1 - f) + np.array(rgb(fog[0]), float) / 255 * f
        sk = np.asarray(sky.convert('RGB').resize((W, H), Image.BILINEAR), float) / 255; c = np.where(hit[..., None], c, sk); im = Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).resize((W // s.ss, H // s.ss), Image.BOX if s.ss > 1 else Image.NEAREST)
        g = np.zeros((im.height, im.width, 3)); yy, xx = np.mgrid[0:im.height, 0:im.width]
        for p, col, k in s.glows:
            px_, py_, dz = s.proj(p)
            if dz < .1: continue
            X, Y = int(px_ * s.ss), int(py_ * s.ss); occ = 0 <= X < W and 0 <= Y < H and s.z[Y, X] < dz - .5; R = im.width * .16 * k * glowsize / max(.6, dz / 4); q = np.hypot(xx - px_, yy - py_) / max(R, 1); w = (np.exp(-(q * 2.2) ** 2) * .55 + np.exp(-(q * 7) ** 2) * .9) * (.25 if occ else 1); g += w[..., None] * np.array(rgb(col), float)
        im = Image.fromarray(np.clip(np.asarray(im, float) + g, 0, 255).astype(np.uint8))
        if bloom: b = im.filter(ImageFilter.GaussianBlur(im.width / 90)).point(lambda v: max(0, (v - 110)) * bloom); im = ImageChops.add(im, b)
        return im
def rot(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rotx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def rotz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def sky(w, h, *cs, clouds=.25, seed=5, ccol='#ffffff', moon=None, stars=0):
    im = vgrad(w, h, *cs).convert('RGB'); a = np.asarray(im, float)
    if clouds: n = fbm(w, h, w / 3, 5, seed, True); n = np.clip((n - .48) * 3.2, 0, 1)[..., None] * clouds; a = a * (1 - n) + np.array(rgb(ccol), float) * n
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im); q = random.Random(seed)
    for _ in range(stars): x, y = q.randrange(w), int(q.random() ** 1.5 * h * .7); v = q.randint(90, 230); d.point((x, y), (v, v, min(255, v + 15)))
    if moon: mx, my, mr, mc = moon; g = Image.new('RGB', im.size); ImageDraw.Draw(g).ellipse((mx - mr * 2, my - mr * 2, mx + mr * 2, my + mr * 2), fill=tuple(int(c * .35) for c in rgb(mc))); im = ImageChops.add(im, g.filter(ImageFilter.GaussianBlur(mr * .9))); ImageDraw.Draw(im).ellipse((mx - mr, my - mr, mx + mr, my + mr), fill=rgb(mc))
    return im
def person(r, x, y, z, ry=0, h=1.8, body='#5a3a2a', legs='#2a2622', skin='#c09070', hair='#3a2618', cloak=None, hat=None, lantern=None, weapon=None, shield=None, arm=.35, walk=.3, helm=None, hood=None):
    """a 2004 MMO avatar: about 200 polygons and proud of it"""
    k = h / 1.8; M = rot(ry); o = np.array([x, y, z], float); at = lambda X, Y, Z: o + M @ np.array([X, Y, Z]) * k; r.blobs.append((x, z, .6 * k, y))
    for sx, sw in ((-.13, walk), (.13, -walk)): r.box(None, (.17 * k, .86 * k, .2 * k), legs, M=M @ rotx(math.pi + sw) , o=at(sx, .9, 0), taper=.72); foot = at(sx, .9, 0) + M @ rotx(math.pi + sw) @ np.array([0, .84 * k, 0]); r.box(None, (.17 * k, .1 * k, .3 * k), '#1c1612', M=M, o=foot + M @ np.array([0, -.06 * k, .04 * k]))
    r.box(None, (.34 * k, .58 * k, .22 * k), body, M=M, o=at(0, .86, 0), taper=(1.4, 1.1)); r.box(None, (.36 * k, .08 * k, .25 * k), '#3a2a1a', M=M, o=at(0, .88, 0)); r.cyl(at(0, 1.42, 0), .07 * k, .06 * k, .1 * k, skin, n=6)
    if helm: r.cyl(at(0, 1.5, 0), .14 * k, .15 * k, .2 * k, helm, n=7); r.cyl(at(0, 1.7, 0), .15 * k, .03 * k, .12 * k, helm, n=7); r.box(None, (.16 * k, .04 * k, .02 * k), '#101010', M=M, o=at(0, 1.6, .145))
    else: r.ball(at(0, 1.62, 0), .135 * k, skin, n=8, sy=1.2); r.ball(at(0, 1.66, -.03), .145 * k, hair, n=8, sy=1.05) if not hood else None; r.box(None, (.17 * k, .11 * k, .02 * k), skin, M=M, o=at(0, 1.54, .128)) if not hood else None
    if hood: r.cyl(at(0, 1.44, -.03), .2 * k, .17 * k, .2 * k, hood, n=7); r.cyl(at(0, 1.64, -.04), .17 * k, .02 * k, .24 * k, hood, n=7); r.box(None, (.16 * k, .18 * k, .02 * k), '#140e0a', M=M, o=at(0, 1.5, .15))
    if hat: r.cyl(at(0, 1.72, 0), .3 * k, .3 * k, .03 * k, hat, n=9); r.cyl(at(0, 1.74, 0), .16 * k, .03 * k, .36 * k, hat, n=7)
    for side, a in ((-1, -arm * .4), (1, -1.15 if lantern else -arm)):
        A = M @ rotx(a) @ rotz(side * .12) @ rotx(math.pi); p = at(side * .29, 1.38, 0); r.box(None, (.14 * k, .6 * k, .15 * k), body, M=A, o=p, taper=.75); hand = p + A @ np.array([0, .64 * k, 0]); r.ball(hand, .065 * k, skin, n=6)
        if side == 1 and lantern: q = hand + np.array([0, -.3 * k, 0]); r.cyl(q + [0, -.02, 0], .07 * k, .07 * k, .02 * k, '#4a3a20', n=6); r.cyl(q, .055 * k, .055 * k, .15 * k, '#ffe6a0', n=6, emit=1.6, tex='flat'); r.cyl(q + [0, .15 * k, 0], .08 * k, .01, .08 * k, '#4a3a20', n=6); r.light(q + [0, .08 * k, 0], lantern if isinstance(lantern, str) else '#ffae4a', 1.1, 8, .9)
        if side == -1 and weapon: W = M @ rotx(weapon[2] if len(weapon) > 2 else .5) @ rotz(.1); r.box(None, (.05 * k, .22 * k, .05 * k), '#3a2414', M=W, o=hand - W @ np.array([0, .12 * k, 0])); r.box(None, (.07 * k, weapon[1] * k, .025 * k), weapon[0], M=W, o=hand + W @ np.array([0, .1 * k, 0]), taper=.6, tex='flat'); r.box(None, (.22 * k, .04 * k, .06 * k), '#8a7a4a', M=W, o=hand + W @ np.array([0, .08 * k, 0]))
        if side == 1 and shield: r.cyl(hand + M @ np.array([.08 * k, .05 * k, 0]), .36 * k, .3 * k, .05 * k, shield, n=8, M=M @ rotz(-math.pi / 2))
    if cloak: r.hull([at(-.24, 1.42, -.1), at(.24, 1.42, -.1), at(.24, 1.42, -.14), at(-.24, 1.42, -.14)], [at(-.36, .25, -.34), at(.36, .25, -.34), at(.36, .25, -.38), at(-.36, .25, -.38)], cloak)
def post_lamp(r, x, y, z, lit=True, h=3, col='#ffb050', power=1.2, rng=9):
    r.cyl((x, y, z), .16, .12, .3, '#26221e', n=6); r.cyl((x, y, z), .06, .05, h, '#26221e', n=6); r.cyl((x, y + h, z), .11, .17, .32, '#ffe2a0' if lit else '#20242c', n=6, emit=1.5 if lit else 0, tex='flat'); r.cyl((x, y + h + .32, z), .24, .02, .22, '#26221e', n=6)
    if lit: r.light((x, y + h + .16, z), col, power, rng, 1)
def house(r, x, y, z, w=4, d=4, h=3, wall='#6a5a48', roof='#3a2a28', ry=0, lit=2, tex='brick', rh=1.8, door=True):
    M = rot(ry); o = np.array([x, y, z], float); f = lambda X, Y, Z: o + M @ np.array([X, Y, Z]); r.box(None, (w, h, d), wall, M=M, o=o, tex=tex); e = .35
    for sx in (-1, 1): r.poly([f(sx * (w / 2 + e), h - .15, -d / 2 - e), f(sx * (w / 2 + e), h - .15, d / 2 + e), f(0, h + rh, d / 2 + e), f(0, h + rh, -d / 2 - e)], roof, tex='stripe')
    for sz in (-1, 1): r.poly([f(-w / 2, h, sz * d / 2), f(w / 2, h, sz * d / 2), f(0, h + rh, sz * d / 2)], wall, tex=tex)
    if door: r.poly([f(-.45, 0, d / 2 + .02), f(.45, 0, d / 2 + .02), f(.45, 1.9, d / 2 + .02), f(-.45, 1.9, d / 2 + .02)], '#3a2818', tex='plank')
    for i in range(lit): X = (-1, 1, 0)[i % 3] * w * .32; Y = h * .55 if i < 2 else h + .2; r.poly([f(X - .32, Y - .35, d / 2 + .03), f(X + .32, Y - .35, d / 2 + .03), f(X + .32, Y + .4, d / 2 + .03), f(X - .32, Y + .4, d / 2 + .03)], '#ffcf70', emit=1.3, tex='flat'); r.glows.append((f(X, Y, d / 2 + .1), '#ff9a30', .3))
def rock(r, x, y, z, s=1, col='#4a4a4e', seed=1):
    q = random.Random(seed); n = 6; b = [(x + math.cos(i / n * 6.283) * s * q.uniform(.7, 1.1), y - .1, z + math.sin(i / n * 6.283) * s * q.uniform(.7, 1.1)) for i in range(n)]; t = [(x + (p[0] - x) * q.uniform(.3, .7), y + s * q.uniform(.5, 1.1), z + (p[2] - z) * q.uniform(.3, .7)) for p in b]; c = (x + .1 * s, y + s * 1.15, z)
    for i in range(n): r.poly([b[i], b[(i + 1) % n], t[(i + 1) % n], t[i]], col); r.poly([t[i], t[(i + 1) % n], c], col)
def label(im, r, p, s, col='#ffffff', f='Tahoma Bold', size=9, guild=None):
    x, y, z = r.proj(p); d = ImageDraw.Draw(im); d.fontmode = '1'; lines = [(s, col)] + ([(guild, '#d8c890')] if guild else [])
    for i, (t, c) in enumerate(lines):
        F = font(f if not i else 'Tahoma', size); w = d.textlength(t, font=F); X, Y = int(x - w / 2), int(y - size * (len(lines) - i) * 1.15)
        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)): d.text((X + dx, Y + dy), t, font=F, fill=(0, 0, 0))
        d.text((X, Y), t, font=F, fill=rgb(c))

def tube(r, pts, rad, col, n=6, **k):
    """a bent hose / cable through points (Catmull-Rom)"""
    P = [np.array(p, float) for p in pts]; P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]; L = []
    for i in range(1, len(P) - 2):
        for t in np.linspace(0, 1, 7)[:-1]: a, b, c, d = P[i - 1:i + 3]; L.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    L.append(P[-2])
    for a, b in zip(L, L[1:]):
        v = b - a; q = np.linalg.norm(v)
        if q < 1e-6: continue
        v /= q; h = np.cross(v, [0, 0, 1]) if abs(v[2]) < .9 else np.cross(v, [0, 1, 0]); h /= np.linalg.norm(h); r.cyl(a, rad, rad, q * 1.05, col, n=n, M=np.stack([h, v, np.cross(h, v)], 1), caps=False, **k)

# ───────────────────────── HardReset ─────────────────────────
H = S + 'hardreset/'
def pc(r, x=0, y=0, z=0, shell='#22242a', pcb='#1a4a2a', lights=None, water=False, tidy=False, drives=2, gpu='#a02818', panel=None, fans='#30343c', floor='#4a3a2c'):
    w, h, d = 4.4, 4.5, 1.9; B = lambda c, sz, col, **k: r.box((x + c[0], y + c[1], z + c[2]), sz, col, **{'tex': 'flat', **k})
    r.poly([(-14, y - .02, -9), (14, y - .02, -9), (14, y - .02, 9), (-14, y - .02, 9)], floor, tex='plank', ts=3)
    B((0, 0, 0), (w, .08, d), shell); B((0, h, 0), (w, .08, d), shell); B((-w / 2, 0, 0), (.08, h, d), shell); B((w / 2, 0, 0), (.14, h, d), shell); B((0, 0, -d / 2), (w, h, .06), '#6a6e76' if panel is None else shell)
    if panel: return
    B((-.55, .7, -d / 2 + .08), (2.5, 2.9, .05), pcb, tex='pcb', ts=.72); B((-1.55, 3.55, -.05), (1.2, .85, 1.5), '#8a8e96', tex='stripe', ts=.5)
    for i in range(3): B((.25 + i * .13, 2.1, -d / 2 + .25), (.05, 1.25, .35), '#1a1a1e' if i != 1 else '#206a3a')
    for i in range(3): B((-1.1, .85 + i * .25, -d / 2 + .14), (1.5, .07, .1), '#e8e4d4')
    B((-.9, 1.75, -.45), (2, .07, .85), gpu); r.cyl((x - .5, y + 1.6, z - .3), .25, .25, .14, fans, n=10)
    if water:
        r.box((x - .75, y + 2.35, z - .68), (.55, .55, .3), '#b87a3a', tex='flat'); c = '#4aa8ff'
        for a in ([(-.85, 2.7, -.4), (-.7, 2.9, .4), (.7, 3.1, .5), (1.2, 2.3, .3), (1.3, .9, .2)], [(-.6, 2.5, -.4), (-.2, 2.2, .5), (-.3, 1.9, .3), (-.5, 1.72, 0)], [(-.9, 1.7, 0), (-1.4, 1.2, .5), (0, .5, .6), (1.1, .5, .2)]): tube(r, [(x + p[0], y + p[1], z + p[2]) for p in a], .1, c, tex='flat', emit=.35)
        r.cyl((x + 1.25, y + .1, z + .1), .32, .32, .8, '#2a5a9a', n=10, emit=.3, tex='flat')
    else: r.box((x - .75, y + 2.3, z - .5), (.75, .75, .6), '#b8bcc4', tex='stripe', ts=.25); r.cyl((x - .75, y + 2.67, z - .2), .34, .34, .12, fans, n=10, M=rotx(math.pi / 2))
    B((1.45, 2.9, 0), (1.35, 1.5, 1.5), '#5a5e66', tex='stripe', ts=1); [B((1.45, 1.5 - i * .42, 0), (1.2, .3, 1.3), '#a4a8b0') for i in range(drives)]
    if tidy: tube(r, [(x - .9, y + 3.6, z + .2), (x + .5, y + 3.5, z - .6), (x + .72, y + 2.2, z - .75), (x + .7, y + .8, z - .7)], .06, '#2a2a2e')
    else:
        for i, c in enumerate(['#c8c8cc', '#d04030', '#e0c030', '#202024', '#c8c8cc']): q = random.Random(i + 3); tube(r, [(x - 1.1 + i * .1, y + 3.6, z + .5), (x + q.uniform(-.6, .6), y + q.uniform(2.3, 3.4), z + .7), (x + q.uniform(-.2, .8), y + q.uniform(.9, 2.2), z + .8), (x + .95, y + 1.5 - .4 * (i % 2), z + .3)], .045 if i != 4 else .09, c, tex='flat')
    if lights: [r.light((x + a, y + b, z + .3), lights, 1.5, 4.5, .7) for a, b in ((-1.9, .35), (1.9, 4.1))]; r.box((x - .2, y + .12, z + .5), (2.6, .07, .07), lights, tex='flat', emit=2)
def room(c1='#2a2622', c2='#181614'): return vgrad(64, 48, c1, c2)
DAY = ((.3, .7, .9), '#c8beb0')
def hardreset():
    # header
    w, h = 470, 84; im = vgrad(w, h, '#4a637e', '#22303f', '#16212d'); d = ImageDraw.Draw(im); q = random.Random(5)
    bg = vgrad(96, h, '#4a637e', '#22303f', '#16212d'); db = ImageDraw.Draw(bg)
    for D, W in ((d, w), (db, 96)):
        for y in range(8, h, 9):
            x = q.randrange(-10, 20)
            while x < W:
                L = q.randrange(14, 60); c = (74, 104, 134, 255) if y < 50 else (48, 70, 92, 255)
                if D is db and x + L > 90: break
                D.line([(x, y), (x + L, y), (x + L + 5, y + 5)], fill=c); D.ellipse((x - 1, y - 1, x + 1, y + 1), fill=(120, 160, 196, 255)); x += L + q.randrange(12, 50)
    gif(bg, H + 'hr_hdbg.gif', transparent=False, colors=48)
    d.rectangle((12, 10, 74, 72), fill=(20, 28, 38, 255), outline=(130, 160, 190, 255)); d.rectangle((16, 14, 70, 68), outline=(52, 76, 100, 255))
    k = 6; b = canvas(50, 50, k=k); bd = ImageDraw.Draw(b); bd.ellipse((3 * k, 3 * k, 47 * k, 47 * k), fill=(60, 16, 10, 255)); bd.ellipse((6 * k, 6 * k, 44 * k, 44 * k), fill=(214, 60, 24, 255)); bd.pieslice((10 * k, 8 * k, 40 * k, 34 * k), 180, 360, fill=(246, 130, 80, 255)); bd.ellipse((11 * k, 14 * k, 39 * k, 42 * k), fill=(206, 52, 20, 255)); bd.arc((16 * k, 17 * k, 34 * k, 35 * k), -50, 230, fill=(255, 236, 220, 255), width=3 * k); bd.rectangle((23.4 * k, 13 * k, 26.6 * k, 25 * k), fill=(255, 236, 220, 255)); put(im, down(b, k), 18, 16)
    t = text('HARD', 'Arial Black', 38, '#dfeaf5', shadow='#0a1018', gradient=['#ffffff', '#cfe0f0', '#7fa4c6']); put(im, t, 82, 8); t2 = text('RESET', 'Arial Black', 38, '#ff7a30', shadow='#0a1018', gradient=['#ffc090', '#ff7a30', '#b83a08']); put(im, t2, 82 + t.width - 12, 8)
    f = font('Tahoma Bold', 10); d = ImageDraw.Draw(im); d.fontmode = '1'; d.text((90, 60), 'TURN IT OFF.  TURN IT ON.  THEN POST YOUR SPECS.', font=f, fill=rgb('#8fb4d4')); gif(im, H + 'hr_logo.gif', transparent=False, colors=96)
    # cases
    def shot(fn, name, eye=(1.1, 3.1, 7.2), at=(0, 2.1, 0), fov=50, w=360, h=270, amb='#50483e', sun=DAY, stamp=None, back=('#4a4238', '#2c2620'), bloom=.3, flash=.35, fog=('#201c18', 12, 30), warm=0, grain=8, q=46):
        r = R3(w, h, eye, at, fov); fn(r); im = r.render(room(*back), amb=amb, sun=sun, fog=fog, bloom=bloom); jpg(digicam(im, stamp=stamp, flash=flash, warm=warm, grain=grain), H + name, q)
    wall = lambda c: (lambda r: r.poly([(-14, 0, -4), (14, 0, -4), (14, 12, -4), (-14, 12, -4)], c, tex='noise', ts=4))
    shot(lambda r: (wall('#3a3a44')(r), pc(r, shell='#1a1c22', lights='#3aa0ff', water=True, pcb='#14202a', gpu='#184a8a')), 'lars_rig.jpg', amb='#1c2230', sun=((.3, .7, .9), '#303a4a'), flash=0, stamp="8 19 '03")
    def agnes(r):
        wall('#8a8070')(r); c = '#d8ccae'; r.poly([(-14, 0, -9), (14, 0, -9), (14, 0, 9), (-14, 0, 9)], '#5a6a5a', ts=1); r.box((0, 0, 0), (2.1, 6.2, 4.6), c, ry=-.5, tex='flat'); M = rot(-.5); f = lambda X, Y, Z: M @ np.array([X, Y, Z])
        for i in range(4): r.box(None, (1.5, .5, .08), '#c8bc9c' if i != 1 else '#e4dac0', M=M, o=f(0, 5.3 - i * .58, 2.3), tex='flat'); r.box(None, (.9, .05, .1), '#6a6250', M=M, o=f(.1, 5.5 - i * .58, 2.32), tex='flat')
        r.box(None, (1.1, .22, .08), '#bcb090', M=M, o=f(0, 3.1, 2.3), tex='flat'); r.box(None, (.6, .3, .08), '#1c3a1c', M=M, o=f(-.35, 2.45, 2.3), tex='flat'); [r.box(None, (.07, .18, .1), '#5aff6a', M=M, o=f(-.5 + .14 * i, 2.5, 2.32), tex='flat', emit=1.2) for i in range(3)]
        r.cyl(f(.5, 2.55, 2.3), .14, .14, .1, '#e8dfc6', n=8, M=M @ rotx(math.pi / 2), tex='flat'); r.cyl(f(.5, 2.15, 2.3), .1, .1, .12, '#a03828', n=8, M=M @ rotx(math.pi / 2), tex='flat'); [r.box(None, (1.5, .05, .06), '#8a8068', M=M, o=f(0, .4 + i * .18, 2.3), tex='flat') for i in range(8)]
        r.box((-3.6, 0, -1), (2, 1.2, 2.4), '#6a4a2e', tex='plank'); r.cyl((-3.4, 1.2, 0), .3, .34, .6, '#c84a3a', n=9, tex='flat')
    shot(agnes, 'agnes.jpg', eye=(1.5, 4.4, 9.5), at=(-.3, 3, 0), stamp="12 1 '03", w=300, h=300, amb='#5a5448')
    def owl():
        o = canvas(60, 60, k=4); D = ImageDraw.Draw(o); c = (150, 255, 190, 255); D.ellipse((48, 24, 192, 220), outline=c, width=7); D.ellipse((64, 52, 118, 106), outline=c, width=7); D.ellipse((122, 52, 176, 106), outline=c, width=7); D.polygon([(112, 100), (128, 100), (120, 124)], fill=c); D.line([(56, 30), (84, 48)], fill=c, width=8); D.line([(184, 30), (156, 48)], fill=c, width=8); [D.arc((76 + x * 30, 130 + y * 24, 106 + x * 30, 154 + y * 24), 0, 180, fill=c, width=5) for x in range(3) for y in range(3)]; D.line([(91, 79), (20, 20)], fill=(255, 60, 60, 255), width=5); D.line([(149, 79), (230, 20)], fill=(255, 60, 60, 255), width=5); return down(o, 4)
    r = R3(360, 270, (1.1, 3.1, 7.2), (0, 2.1, 0), 50); wall('#2c2434')(r); pc(r, shell='#14141a', lights='#50ff70', pcb='#2a1414', gpu='#c8281c'); im = r.render(room('#141018', '#0c0a10'), amb='#181420', sun=((.3, .7, .9), '#2c2434'), fog=('#100c14', 12, 30)).convert('RGBA'); ow = owl().resize((96, 96), Image.LANCZOS); put(im, ow, 206, 118); jpg(digicam(im.convert('RGB'), stamp="2 2 '03", grain=9), H + 'talon.jpg', 46)
    shot(lambda r: (wall('#b0a898')(r), pc(r, shell='#2c2e36', lights='#4a6aff', tidy=True, pcb='#1c5a30', drives=1, gpu='#286a3a')), 'nates_build.jpg', amb='#706a60', stamp="11 18 '04", back=('#a09888', '#807868'), fog=('#807868', 20, 50))
    def wrong(r):
        wall('#2a2a2e')(r); pc(r, shell='#24262c', panel=1); r.box((0, .7, .96), (3.1, 3.1, .02), '#50545c', tex='flat'); r.box((0, .62, .95), (3.3, .12, .1), '#101012'); r.box((0, 3.76, .95), (3.3, .12, .1), '#101012'); r.box((-1.62, .62, .95), (.12, 3.2, .1), '#101012'); r.box((1.62, .62, .95), (.12, 3.2, .1), '#101012'); tube(r, [(.5, 2.1, 1), (.62, 2.5, 1.15), (.5, 2.75, 1.05), (.36, 2.45, 1.15), (.5, 2.1, 1.02), (.8, 1.7, 1.1)], .04, '#e8e8e0', tex='flat'); r.light((0, .9, 1.5), '#50a0ff', 2, 3.6, .6); r.box((0, .76, 1), (2.8, .06, .06), '#80c0ff', emit=2, tex='flat'); [r.cyl((x, y, .97), .07, .07, .05, '#b0a060', n=6, M=rotx(math.pi / 2)) for x in (-1.2, 0, 1.2) for y in (1.1, 3.3)]
    shot(wrong, 'wrong_window.jpg', eye=(.5, 2.7, 7), amb='#1c1e24', sun=((.3, .7, .9), '#30343c'), flash=0, stamp="11 13 '04")
    def oil(r):
        wall('#4a3a34')(r); r.poly([(-14, -.02, -9), (14, -.02, -9), (14, -.02, 9), (-14, -.02, 9)], '#5a3c26', tex='plank', ts=3); r.box((0, .1, -.6), (3.6, 2.9, .06), '#1c4a2c', tex='pcb', ts=.9); r.box((-.6, 1.5, -.3), (.8, .8, .5), '#b8bcc4', tex='stripe', ts=.25); r.box((.2, .9, -.2), (2.2, .07, .8), '#a03020', tex='flat'); [r.box((1 + i * .16, 1.5, -.35), (.05, 1.2, .35), '#206a3a', tex='flat') for i in range(3)]; r.box((0, 0, 0), (5, .3, 2.2), '#c8b890', ts=.3)
        q = random.Random(2); [r.ball((q.uniform(-2.3, 2.3), q.uniform(.5, 3), q.uniform(-.2, .9)), q.uniform(.04, .1), '#fff4c0', n=5, tex='flat', emit=.8) for _ in range(40)]
        x, z = -1.7, .6; r.cyl((x, .3, z), .16, .2, .5, '#d8a020', n=7, tex='flat'); r.ball((x, 1, z), .2, '#c87a20', n=8, tex='flat'); r.ball((x, 1.02, z + .12), .1, '#80c0d0', n=6, tex='flat'); [r.box((x + s * .12, .1, z), (.1, .3, .12), '#a07818', tex='flat') for s in (-1, 1)]
        for a, b in (((-2.5, 0, 1.1), (.08, 3.6, .08)), ((2.5, 0, 1.1), (.08, 3.6, .08)), ((0, 3.5, 1.1), (5, .08, .08)), ((0, 3.5, -1.1), (5, .08, .08)), ((-2.5, 0, -1.1), (.08, 3.6, .08)), ((2.5, 0, -1.1), (.08, 3.6, .08))): r.box(a, b, '#20242a', tex='flat')
        tube(r, [(1.6, 2.4, -.3), (1.9, 3.4, .2), (2.7, 3.6, .5), (3.2, 2, .9), (4, .1, 1.5)], .05, '#202020', tex='flat'); r.light((0, 3.3, .2), '#ffe080', 1.4, 6, .5)
    r = R3(360, 270, (.8, 3, 7.4), (0, 1.8, 0), 50); oil(r); im = r.render(room(), amb='#3a3226', sun=((.3, .7, .9), '#504430'), fog=('#201c18', 12, 30)); x0, y0, _ = r.proj((-2.5, 3.15, 1.1)); x1, y1, _ = r.proj((2.5, 0, 1.1)); ov = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(ov).rectangle((x0, y0, x1, y1), fill=(230, 190, 60, 60)); ImageDraw.Draw(ov).line((x0, y0, x1, y0), fill=(255, 240, 180, 190), width=2); im = Image.alpha_composite(im.convert('RGBA'), ov).convert('RGB'); jpg(digicam(im, stamp="10 31 '04"), H + 'oilpc.jpg', 46)
    def toaster(done):
        def f(r):
            wall('#7a8a80' if done else '#6a6458')(r); r.poly([(-14, -.02, -9), (14, -.02, -9), (14, -.02, 9), (-14, -.02, 9)], '#c8c0a8' if done else '#8a7450', tex='check' if done else 'plank', ts=2)
            r.box((0, .2, 0), (4.4, 2.6, 2.3), '#c4ccd4', taper=(.9, .8), tex='flat'); r.box((0, 0, 0), (4.6, .25, 2.5), '#1c1a18', tex='flat'); [r.cyl((sx * 2.15, .25, 0), 1.1, .95, .12, '#1c1a18', n=12, M=rotz(-sx * .01)) for sx in ()]
            for z in (-.4, .4): r.box((0, 2.78, z), (3.2, .05, .36), '#ff9a30' if done else '#14100c', tex='flat', emit=1.8 if done else 0)
            r.box((2.1, .9 if done else 1.9, 0), (.6, .2, .5), '#1c1a18', tex='flat'); r.cyl((1.2, .8, 1.1), .28, .25, .16, '#1c1a18', n=10, M=rotx(math.pi / 2 - .1), tex='flat'); [r.box((-1 + i * .35, .9, 1.12 - .0), (.05, 1.2, .03), '#8a949e', tex='flat') for i in range(4)]
            if done: [r.light((x, 3.1, 0), '#ff9030', 1.4, 3.5, .5) for x in (-1, 1)]; r.cyl((.3, 2.75, .4), 1.05, 1.05, .04, '#d8e0f0', n=18, M=rotx(math.pi / 2), tex='flat')
            else: r.box((-3.4, 0, 1.3), (1.9, .08, 1.9), '#1c5a30', tex='pcb', ts=.5, ry=.4); r.box((-3.4, .08, 1.2), (.6, .35, .6), '#b8bcc4', tex='stripe', ts=.2, ry=.4); r.cyl((3.3, 0, 1.6), .25, .2, 1.1, '#e8ecf0', n=8, tex='flat'); tube(r, [(3.3, 1, 1.6), (3.6, 1.8, 1), (4.6, 2, 0)], .07, '#40464e', tex='flat'); r.cyl((2.7, 0, 2.2), .3, .3, .7, '#a8c0c8', n=8, tex='flat')
        return f
    shot(toaster(0), 'toaster1.jpg', eye=(1.4, 3.6, 7.6), at=(0, 1.2, 0), stamp="9 26 '04", amb='#4a443c', sun=((.5, .6, .7), '#7a7264'), flash=.12, back=('#6a6458', '#4a443a')); shot(toaster(1), 'toaster2.jpg', eye=(1.7, 3.8, 6.8), at=(0, 1.5, 0), stamp="11 14 '04", amb='#363a3a', sun=((.5, .6, .7), '#5c625e'), flash=.05, back=('#6a7a70', '#4a5a50'))
    def radi(r):
        r.poly([(-14, 0, -9), (14, 0, -9), (14, 0, 9), (-14, 0, 9)], '#c8c0b4', ts=.7); r.box((0, .02, 0), (5.2, .5, 3.4), '#30343a', ry=.2, tex='stripe', ts=.25); M = rot(.2); [r.box(None, (.5, .7, 3.5), '#484e58', M=M, o=M @ np.array([s * 2.7, 0, 0]), tex='flat') for s in (-1, 1)]; p = M @ np.array([2.7, .71, .5]); q = [p + M @ np.array(v) for v in ([-.02, 0, -.8], [.12, 0, 0], [-.02, 0, .8], [-.16, 0, 0])]; r.poly(q, '#080808', tex='flat'); r.poly([v + [0, .005, 0] for v in [p + M @ np.array(v) for v in ([-.0, 0, -1], [.2, 0, 0], [0, 0, 1], [-.24, 0, 0])]], '#8a929c', tex='flat'); r.poly([v + [0, .012, 0] for v in q], '#080808', tex='flat'); tube(r, [(-3, .4, 1), (-4, .6, 1.8), (-5, .2, 3), (-4, .1, 4.2)], .13, '#4aa8ff', tex='flat'); r.box((3.9, .0, 2.3), (1, .03, 2.4), '#f0e8d0', ry=-.3, tex='stripe', ts=.3)
    shot(radi, 'lars_radiator.jpg', eye=(2.4, 4.6, 4.9), at=(.9, .2, .2), stamp="11 17 '04", amb='#68645c', back=('#8a857a', '#8a857a'), fog=('#a09888', 20, 50), flash=.5)
    def caps(r):
        r.poly([(-9, 0, -9), (9, 0, -9), (9, 0, 9), (-9, 0, 9)], '#1c5a34', tex='pcb', ts=2); q = random.Random(4)
        for i in range(7):
            x, z = -3 + i * 1.02, -.6 + .35 * (i % 2); bad = i in (1, 2, 4, 5); r.cyl((x, 0, z), .42, .42, 1.3, '#24304e' if i % 3 else '#1e3a2e', n=14, tex='flat'); r.poly([(x + .05 + .42, .1, z - .1), (x + .42 + .01, .1, z + .18), (x + .43, 1.25, z + .18), (x + .43, 1.25, z - .1)], '#d0d4dc', tex='flat'); r.cyl((x, 1.3, z), .4, .1 if bad else .38, .2 if bad else .03, '#c8ccd2', n=14, tex='flat')
            if bad: r.ball((x + .05, 1.5, z), .13, '#6a3a14', n=7, sy=.6); r.ball((x + .2, 1.38, z + .16), .1, '#7a4a1c', n=6, sy=.6)
        r.box((0, 0, -2.6), (4, 1.8, 2), '#b8bcc4', tex='stripe', ts=.3); [r.box((-4 + i * 1.3, 0, 1.5), (.9, .16, .6), '#14161a', tex='flat') for i in range(7)]; [r.cyl((-3.4 + i * 1.3, 0, .8), .2, .2, .3, '#b8782c', n=9, tex='flat') for i in range(5)]
    shot(caps, 'badcaps.jpg', eye=(.8, 3.1, 4.3), at=(0, .7, -.5), amb='#504c44', stamp="3 15 '03", flash=.55)
    def cpu(r):
        r.poly([(-9, 0, -9), (9, 0, -9), (9, 0, 9), (-9, 0, 9)], '#a8814e', tex='plank', ts=3); M = rot(.25); r.box((0, .02, 0), (4, .14, 4), '#8a4a2a', ry=.25, tex='flat'); r.box((0, .15, 0), (1.15, .12, 1), '#20242c', ry=.25, tex='flat'); r.box(None, (1.5, .01, 1.5), '#3a62c8', M=M, o=M @ np.array([-1.05, .165, -1.05])); r.box(None, (1.5, .01, 1.2), '#3a62c8', M=M, o=M @ np.array([1.05, .165, -1.1])); r.box(None, (1.2, .01, 1.5), '#2e54b4', M=M, o=M @ np.array([-1.2, .165, 1.05]))
        [r.cyl(M @ np.array([a * 1.5, .16, b * 1.5]), .22, .22, .1, '#1c1c20', n=10, tex='flat') for a in (-1, 1) for b in (-1, 1)]; r.cyl((3.2, .14, 1.6), .13, .13, 3.6, '#2e50b0', n=6, M=rotx(-math.pi / 2) @ rotz(.2), tex='flat'); r.cyl(np.array([3.2, .14, 1.6]) + rotx(-math.pi / 2) @ rotz(.2) @ np.array([0, 3.6, 0]), .13, .02, .5, '#e0c090', n=6, M=rotx(-math.pi / 2) @ rotz(.2), tex='flat')
    shot(cpu, 'blue_cpu.jpg', eye=(.6, 4.8, 4.2), at=(.5, 0, .1), amb='#5a5448', stamp="2 16 '03", w=300, h=225, flash=.5)
    def lap(r):
        r.poly([(-9, 0, -9), (9, 0, -9), (9, 0, 9), (-9, 0, 9)], '#5a4630', tex='plank', ts=3); r.box((0, 0, 0), (3, 1.5, 3), '#a8acb4', ry=.5, tex='stripe', ts=.18); r.box((0, 1.5, 0), (3, .2, 3), '#c08050', ry=.5, tex='flat')
    r = R3(300, 225, (.8, 4.4, 5), (0, .9, 0), 48); lap(r); im = r.render(room(), amb='#5a5448', sun=DAY, fog=('#201c18', 14, 40)).convert('RGBA'); M = rot(.5); Q = [r.proj(M @ np.array([a * 1.4, 1.71, b * 1.4]))[:2] for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; refl = photo(56, 300, 225).transpose(Image.FLIP_TOP_BOTTOM).filter(ImageFilter.GaussianBlur(1.5)); m = Image.new('L', im.size); ImageDraw.Draw(m).polygon(Q, fill=150); im.paste(ImageEnhance.Brightness(refl).enhance(.9), (0, 0), m); jpg(digicam(im.convert('RGB'), stamp="6 7 '03"), H + 'lapped.jpg', 46)
    # a dying video card
    r = R3(360, 270, (0, 1.7, 6), (0, 1.5, 0), 68); q = random.Random(3); r.poly([(-8, 0, -14), (8, 0, -14), (8, 0, 8), (-8, 0, 8)], '#6a6860', tex='slab', ts=3); [r.poly([(s * 3.4, 0, -14), (s * 3.4, 0, 8), (s * 3.4, 4.5, 8), (s * 3.4, 4.5, -14)], '#7a5a48', tex='brick', ts=2) for s in (-1, 1)]; r.poly([(-4, 0, -12), (4, 0, -12), (4, 5, -12), (-4, 5, -12)], '#5a6068', tex='brick', ts=2); r.box((1.8, 0, -4), (1.3, 1.3, 1.3), '#8a6a3c', tex='plank', ry=.3); r.box((-2, 0, -7), (1.4, 1.4, 1.4), '#8a6a3c', tex='plank'); r.light((0, 3.6, -5), '#ffe8c0', 1.6, 12, .4); r.box((.55, 1.15, 4.6), (.2, .2, 1.4), '#2a2c30', tex='flat'); r.box((.55, .75, 5), (.14, .5, .2), '#2a2c30', tex='flat')
    im = r.render(vgrad(64, 48, '#101418', '#202428'), amb='#3c4048', fog=('#14181c', 10, 30)); D = ImageDraw.Draw(im)
    for _ in range(46):
        x, y = q.randrange(0, 360) // 8 * 8, q.randrange(20, 220) // 8 * 8
        for a in range(q.randrange(2, 7)):
            for b in range(q.randrange(1, 5)):
                if (a + b) % 2 == 0: D.rectangle((x + a * 8, y + b * 8, x + a * 8 + 7, y + b * 8 + 7), fill=(20, 255, 40) if q.random() < .8 else (255, 30, 220))
    D.fontmode = '1'; [D.text((x, 250), t, font=font('Impact', 15), fill=(255, 210, 60)) for x, t in ((10, '100'), (60, '38'), (310, '24/96'))]; jpg(im, H + 'artifacts.jpg', 55)
    # desktops
    tb = lambda d, w, h, c1='#2458c8', start='start', sc='#3a9a3a', clock='9:41 PM', items=(): (d.rectangle((0, h - 16, w, h), fill=rgb(c1)), d.line((0, h - 16, w, h - 16), fill=tuple(min(255, v + 50) for v in rgb(c1))), d.rectangle((0, h - 15, 42, h), fill=rgb(sc)), d.text((9, h - 14), start, font=font('Tahoma Bold', 10), fill='#fff' if sc != '#d4d0c8' else '#000'), d.text((w - 44, h - 13), clock, font=font('Tahoma', 9), fill='#fff' if c1 != '#d4d0c8' else '#000'), [d.rectangle((48 + i * 78, h - 14, 122 + i * 78, h - 2), fill=tuple(min(255, v + 22) for v in rgb(c1))) or d.text((52 + i * 78, h - 13), t, font=font('Tahoma', 9), fill='#fff' if c1 != '#d4d0c8' else '#000') for i, t in enumerate(items)])
    def icon(im, x, y, t, c, kind=0, tc='#fff'):
        x = max(12, min(x, 352)) if len(t) > 7 else x
        d = ImageDraw.Draw(im); d.fontmode = '1'; c = rgb(c)
        if kind == 0: d.rectangle((x + 8, y + 3, x + 16, y + 7), fill=c); d.rectangle((x + 8, y + 5, x + 28, y + 19), fill=c, outline=tuple(v // 2 for v in c))
        elif kind == 1: d.rectangle((x + 10, y + 1, x + 25, y + 20), fill=(250, 250, 250), outline=(90, 90, 90)); [d.line((x + 12, y + 5 + i * 3, x + 22, y + 5 + i * 3), fill=c) for i in range(4)]
        elif kind == 2: d.ellipse((x + 8, y + 1, x + 27, y + 20), fill=c, outline=(20, 20, 20)); d.arc((x + 12, y + 5, x + 23, y + 16), 30, 330, fill=(255, 255, 255), width=2)
        else: d.rectangle((x + 7, y + 3, x + 28, y + 17), fill=(60, 60, 70), outline=(200, 200, 210)); d.rectangle((x + 10, y + 6, x + 25, y + 14), fill=c)
        F = font('Tahoma', 8); [(lambda w, yy, l: (d.text((x + 18 - w / 2 + 1, yy + 1), l, font=F, fill='#000') if tc == '#fff' else None, d.text((x + 18 - w / 2, yy), l, font=F, fill=tc)))(d.textlength(l, font=F), y + 21 + i * 9, l) for i, l in enumerate(t.split('\n'))]
    def win(d, x, y, w, h, t, c='#2458c8', body='#fff'): d.rectangle((x, y, x + w, y + h), fill=rgb(body), outline=rgb(c)); d.rectangle((x, y, x + w, y + 12), fill=rgb(c)); d.text((x + 4, y), t, font=font('Tahoma Bold', 9), fill='#fff' if c != '#c0c0c0' else '#000'); d.rectangle((x + w - 11, y + 2, x + w - 3, y + 10), fill=(208, 70, 40))
    def dt(name, bg): bg = bg.convert('RGB'); d = ImageDraw.Draw(bg); d.fontmode = '1'; return bg, d
    im, d = dt('hex', photo(1002, 400, 300).point(lambda v: int(v * .8))); tb(d, 400, 300, '#30343c', 'foot', '#50545c', '19:00', ('xterm', 'xterm', 'make')); 
    for x, y, L in ((10, 14, ['hex@dumpling:~$ uptime', ' 19:00  up 212 days,  3 users', ' load average: 1.02, 0.98, 0.91', 'hex@dumpling:~$ _']), (206, 14, ['  CC  drivers/net/tulip.o', '  CC  drivers/net/8139too.o', '  CC  sound/core/pcm.o', '  LD  vmlinux']), (10, 150, ['$ ssh mother', 'mother:~$ ls Desktop', 'Internet  Solitaire', 'PhotosBaby'])): win(d, x, y, 186, 120 if y < 100 else 110, 'xterm', '#50586a', '#101418'); [d.text((x + 5, y + 17 + i * 11), t, font=font('Courier New', 9), fill=rgb('#a0e0a0')) for i, t in enumerate(L)]
    win(d, 260, 200, 128, 66, 'xmms', '#3a3a4a', '#1c1c28'); d.text((268, 218), 'dj_tanuki - last', font=font('Tahoma', 9), fill=rgb('#40ff60')); d.text((268, 230), 'train loop  (loop)', font=font('Tahoma', 9), fill=rgb('#40ff60')); jpg(im, H + 'desk_hex.jpg', 62)
    bg = vgrad(400, 300, '#200806', '#4a0c08', '#100404'); put(bg, text('[OWL]', 'Impact', 84, '#e03020', outline='#000', glow='#ff4020', pad=14), 'c', 74); put(bg, text('owls with lasers', 'Arial Bold', 14, '#c0c0c0'), 'c', 190); im, d = dt('pete', bg); [icon(im, 4, 4 + i * 36, t, c, k) for i, (t, c, k) in enumerate([('My Computer', '#4a8ae0', 3), ('New Folder', '#f0d060', 0), ('New Folder (2)', '#f0d060', 0), ('New Folder (3)', '#f0d060', 0), ('New Folder\n(actually new)', '#f0d060', 0), ('demos', '#f0d060', 0), ('FireFerret', '#e87020', 2)])]; [icon(im, 358, 6 + i * 38, t, c, k) for i, (t, c, k) in enumerate([('HL2', '#e09020', 2), ('Lanternfall', '#c88020', 2), ('owl server', '#303030', 1), ('work sched', '#5050a0', 1)])]; tb(d, 400, 300, items=('zIRC - #owl', 'Tunamp')); jpg(im, H + 'desk_pete.jpg', 60)
    im, d = dt('beige', Image.new('RGB', (400, 300), '#3a6ea5')); [icon(im, 4, 4 + i * 42, t, c, k) for i, (t, c, k) in enumerate([('My Computer', '#4a8ae0', 3), ('My\nDocuments', '#f0d060', 0), ('Internet\nWanderer', '#3a8ae8', 2)])]; icon(im, 360, 240, 'Recycle Bin', '#e0e0e0', 1); tb(d, 400, 300, '#d4d0c8', 'Start', '#d4d0c8', '11:02'); jpg(im, H + 'desk_beige.jpg', 66)
    bg = Image.new('RGB', (400, 300), '#0a0a12'); im, d = dt('mg', bg); d = ImageDraw.Draw(im); [(d.ellipse((x - 34, 86, x + 34, 128), fill=(232, 232, 240)), d.ellipse((x - 15, 91, x + 15, 123), fill=(70, 130, 90)), d.ellipse((x - 7, 99, x + 7, 115), fill=(0, 0, 0)), d.ellipse((x - 9, 97, x - 4, 102), fill=(255, 255, 255))) for x in (300, 300 + 74)]; d.fontmode = '1'; win(d, 14, 24, 236, 220, 'zIRC - #lobby (6)', '#2a2a6a', '#000018'); d.line((190, 37, 190, 243), fill=(80, 80, 120)); [d.text((20, 42 + i * 13), t, font=font('Courier New', 9), fill=rgb(c)) for i, (t, c) in enumerate([('* Topic: be nice, it is late', '#60c060'), ('<modemgirl> anyone up', '#c0c0c0'), ('<moth_> the lamp is on', '#c0c0c0'), ('<modemgirl> ok good', '#c0c0c0'), ('<dj_tanuki> hi', '#c0c0c0'), ('<dj_tanuki> printing menus', '#c0c0c0'), ('<modemgirl> what kind', '#c0c0c0'), ('<dj_tanuki> fish', '#c0c0c0')])]; [d.text((194, 42 + i * 12), t, font=font('Courier New', 9), fill=rgb('#a0a0e0')) for i, t in enumerate(['@modemgirl', 'dj_tanuki', 'moth_', 'nightjar_', 'quietkate', 'tomasz_w'])]; tb(d, 400, 300, '#1c1c3a', 'start', '#3a3a7a', '4:44 AM', ('zIRC',)); jpg(im, H + 'desk_modemgirl.jpg', 64)
    im, d = dt('fps', vgrad(400, 300, '#101010', '#303030')); q = random.Random(8); names = ['HL2', 'demo', 'fraps', 'setup(3)', 'setup(4)', 'cfg', '3dm05', 'Shortcut', 'Shortcut (2)', 'bench', 'map', 'x.zip', 'ff', 'old', 'pic', 'log', 'asdf', 'READ', 'skin', 'new']; [icon(im, 1 + (i % 11) * 36, 1 + (i // 11) * 35, q.choice(names), q.choice(['#f0d060', '#e04030', '#40a0e0', '#50c050', '#c060d0', '#e09020']), q.randrange(4)) for i in range(88)]; tb(d, 400, 300, items=('fraps', 'bench 7')); jpg(im, H + 'desk_fps.jpg', 58)
    im, d = dt('lars', crop(Image.open(out('assets/wall/fjord.jpg')), 400, 300)); win(d, 190, 120, 196, 130, 'TempWatch', '#1c4a8a', '#000a14'); [d.line((194, 140 + i * 18, 382, 140 + i * 18), fill=(20, 60, 50)) for i in range(6)]; [d.line([(194 + i * 4, y + q.choice((-1, 0, 0, 1))) for i in range(47)], fill=rgb(c)) for y, c in ((196, '#40ff60'), (212, '#40a0ff'), (226, '#ffb040'))]; [d.text((200, 136 + i * 12), t, font=font('Tahoma', 9), fill=rgb(c)) for i, (t, c) in enumerate([('CPU  38 C', '#40ff60'), ('GPU  41 C', '#40a0ff'), ('Water  31 C', '#ffb040')])]; [icon(im, 4, 6 + i * 38, t, c, k) for i, (t, c, k) in enumerate([('Den har datorn', '#4a8ae0', 3), ('prime', '#f0d060', 0), ('volvo', '#f0d060', 0)])]; tb(d, 400, 300, items=('TempWatch', 'Tunamp'), clock='07:10'); jpg(im, H + 'desk_lars.jpg', 62)
    # 41 toolbars
    im = Image.new('RGB', (420, 315), '#ece9d8'); d = ImageDraw.Draw(im); d.fontmode = '1'; d.rectangle((0, 0, 420, 14), fill=rgb('#2458c8')); d.text((4, 0), 'Mapleton... - Internet Wanderer', font=font('Tahoma Bold', 9), fill='#fff'); im.paste(Image.new('RGB', (420, 14), '#2458c8'), (0, 0)); d.text((4, 1), 'The Weather - Internet Wanderer', font=font('Tahoma Bold', 9), fill='#fff'); q = random.Random(12); y = 15
    bars = ['BargainPal', 'BargainPal', 'SmileyBuddy', 'My Prayer Bar', 'SearchHog', 'WeatherPup', 'CouponCritter', 'find4u', 'CursorFun', 'PopUp Blocker Plus', 'PopUp Blocker Plus Helper', 'HoroscopeNow', 'Parrot', 'DealDaddy', 'Ringtonez', 'SweepstakesMe', 'Address', 'Links', 'FreeScreensaverz', 'eCardz', 'TurboSurf 3000']
    for i, b in enumerate(bars):
        c = q.choice(['#ece9d8', '#fff4c0', '#d8ecff', '#ffe0e8', '#e0ffe0', '#f4e4ff']); d.rectangle((0, y, 420, y + 12), fill=rgb(c)); d.line((0, y + 12, 420, y + 12), fill=(150, 150, 140)); d.text((4, y), b, font=font('Tahoma Bold', 9), fill=q.choice(['#c00000', '#0040c0', '#007020', '#a04000', '#600080'])); x = 12 + int(d.textlength(b, font=font('Tahoma Bold', 9)))
        if i % 2: d.rectangle((x, y + 1, x + 90, y + 11), fill='#fff', outline='#808080'); x += 94; d.rectangle((x, y + 1, x + 34, y + 11), fill=rgb('#d0ccc0'), outline='#808080'); d.text((x + 3, y), 'Search', font=font('Tahoma', 8), fill='#000'); x += 40
        while x < 390: c = q.choice(['#ff4040', '#40a0ff', '#40c040', '#ffc020', '#c050e0']); (d.ellipse if q.random() < .6 else d.rectangle)((x, y + 2, x + 8, y + 10), fill=rgb(c)); t = q.choice(['Win!', 'FREE', 'Hot', 'Deals', 'Shop', '', '', 'News', 'Smile']); d.text((x + 10, y), t, font=font('Tahoma', 8), fill='#000'); x += 16 + int(d.textlength(t, font=font('Tahoma', 8)))
        y += 13
    d.rectangle((0, y, 420, y + 24), fill='#fff'); d.text((6, y + 1), 'Partly cloudy. High near 54. Tonight: a', font=font('Times New Roman', 12), fill='#000'); d.text((6, y + 13), 'chance of rain after', font=font('Times New Roman', 12), fill='#000'); d.rectangle((408, y, 420, y + 24), fill=rgb('#d0ccc0'), outline='#808080'); d.rectangle((0, y + 24, 420, 315), fill=rgb('#ece9d8')); gif(im.crop((0, 0, 420, y + 30)), H + 'toolbars.gif', transparent=False, colors=64)
    # avatars
    def av(n, im, t=None, c='#fff', f='Impact', sz=17, pos=58): im = crop(im.convert('RGB'), 80, 80).convert('RGBA'); t and put(im, text(t, f, sz, c, outline='#000', pad=2), 'c', pos); ImageDraw.Draw(im).rectangle((0, 0, 79, 79), outline=(20, 20, 24, 255)); gif(im, H + f'av_{n}.gif', transparent=False, colors=64, dither=True)
    L = lambda n: Image.open(out(f'assets/lib/ph/{n}.jpg')); av('gantry', L('door_latch'), 'closet', sz=15); av('sue', L('workshop'), 'SUE', '#ffd060'); av('hotplate', L('sparkler'), '92\u00b0C', '#ff7030'); av('hex', L('biscuits'), '0x6a', '#a0ffa0', 'Courier New Bold', 20, 54); av('lan', L('powerlines'), 'not me', '#ffffff', 'Tahoma Bold', 13, 60); av('otter', L('book_open'), 'p. 41', '#fff', 'Georgia Bold', 15); av('cat', L('cat_nose'), 'asdfgggg', '#fff', 'Courier New Bold', 12, 60); av('paste', L('biscuits').transpose(Image.ROTATE_90), 'yum', '#d0d0d0'); av('dremel', L('heels'), 'D.D.S.', '#fff', 'Georgia Bold', 14); av('pam', L('guitars_row'), 'PAM', '#ff90b0', 'Comic Sans MS Bold', 16, 54); av('slot', L('bokeh'), '7 7 7', '#ffe040', 'Impact', 22, 50); av('quiet', L('snow_road')); av('nate', vgrad(80, 80, '#90b8e8', '#2c5cb0'), 'NATE', '#fff', 'Trebuchet MS Bold', 20, 28); av('fps', vgrad(80, 80, '#101010', '#303030'), 'FPS', '#40ff40', 'Arial Black', 26, 20); av('gus', L('clock')); av('beige', Image.new('RGB', (80, 80), '#d8ccae')); av('raid', vgrad(80, 80, '#501010', '#c03020'), 'RAID 0', '#fff', 'Impact', 21, 28)
    fx = px(['..............', '.R..........R.', '.RR........RR.', '.ROR......ROR.', '.ROORRRRRROOR.', '.ROOOOOOOOOOR.', '.ROKOOOOOOKOR.', '.ROKOOOOOOKOR.', '.RWWOOOOOOWWR.', '..RWWOKKOWWR..', '...RWWKKWWR...', '....RWWWWR....', '.....RRRR.....', '..............'], {'R': '#8a2c08', 'O': '#f07820', 'K': '#180800', 'W': '#fff0e0'}, 5).resize((70, 70), Image.NEAREST); b = canvas(80, 80, '#204060'); put(b, fx, 5, 2); av('ph34r', b, 'ph34r', '#a0ff40', 'Courier New Bold', 15, 60)
    g = vgrad(80, 80, '#d0e4f8', '#a8c4e4'); gd = ImageDraw.Draw(g); [gd.ellipse((40 - r_, 40 - r_, 40 + r_, 40 + r_), fill=rgb(c) + (255,)) for r_, c in ((32, '#2858b0'), (24, '#ffffff'), (15, '#c83028'), (5, '#ffffff'))]; av('gord', g, 'GORD', '#fff', 'Tahoma Bold', 14, 60)

# ───────────────────────── Lanternfall: places, people, interface ─────────────────────────
NIGHT = lambda w, h, sd=5, stars=70: sky(w, h, '#03050b', '#0c1220', '#1c2030', ccol='#2a3044', stars=stars, seed=sd)
COL = ['#5a3a2a', '#3a3a4a', '#4a2a2a', '#3a4a3a', '#54503e', '#2e3446', '#5a4a30', '#3c2c3c']
def sitter(r, x, y, z, ry, body, lit=1, hat=None, skin='#c09070', power=.42):
    M = rot(ry); at = lambda X, Y, Z: np.array([x, y, z]) + M @ np.array([X, Y, Z]); r.box(None, (.52, .22, .62), '#2a2622', M=M, o=at(0, 0, .1), taper=.85); r.box(None, (.4, .56, .26), body, M=M, o=at(0, .2, -.08), taper=(1.15, .9)); r.ball(at(0, .92, -.06), .15, skin, n=6, sy=1.15); r.ball(at(0, .97, -.1), .16, random.Random(x * 9 + z).choice(['#2a1a10', '#5a3a1a', '#1a1a1e', '#7a5a2a', '#4a2014']), n=6)
    if hat: r.cyl(at(0, 1.02, -.06), .3, .3, .03, hat, n=7); r.cyl(at(0, 1.04, -.06), .16, .02, .34, hat, n=6)
    p = at(.34, .05, .3)
    if lit: r.cyl(p, .07, .07, .17, '#ffe8a8', n=5, emit=1.7, tex='flat'); r.cyl(p + [0, .17, 0], .09, .01, .09, '#3a2e1a', n=5); r.light(p + [0, .12, 0], '#ffac48', power, 4.2, .42)
def water(r, y=0, c='#1a2634', x0=-40, x1=40, z0=-60, z1=12):
    n = 14; q = random.Random(4); g = [[(x0 + (x1 - x0) * i / n, y + q.uniform(-.03, .03), z0 + (z1 - z0) * j / n) for i in range(n + 1)] for j in range(n + 1)]
    for j in range(n):
        for i in range(n): r.poly([g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]], c, tex='noise', ts=3)
def streaks(im, r, pts, y0):
    """reflections: a smear of light straight down the water from each lamp"""
    a = np.asarray(im, float).copy(); h, w = a.shape[:2]
    for p, c, k in pts:
        x, y, z = r.proj(p); xb, yb, _ = r.proj((p[0], y0, p[2])); X = int(x); hh = int((yb - y) * 1.3 + 14)
        for dy in range(max(0, hh)):
            Y = int(yb + dy); wd = max(1, int((1 - dy / hh) * 5 * k + (dy % 5 < 2) * 2))
            if 0 <= Y < h: a[Y, max(0, X - wd):min(w, X + wd)] += np.array(rgb(c), float) * (.5 * (1 - dy / hh)) * k
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
def mill(w=400, h=300, hud_=1, eye=(5.5, 3.2, 10), at=(-1.2, 1.5, -1), fisher=1, fov=56):
    r = R3(w, h, eye, at, fov); water(r, -.25, '#223040', z1=14); hf = lambda x, z: (.5 if x < -1.5 + .8 * math.sin(z * .4) else -.9) + .12 * math.sin(x * 2 + z); r.ground(hf, 44, 44, '#3e4a2e', cx=-6, cz=-4, ts=.7)
    house(r, -6, .45, -4, 5, 4.5, 4, wall='#6a6254', ry=.5, lit=2, rh=2.4); M = rot(.5); c = np.array([-3.2, 1.9, -3.9]) + M @ np.array([0, 0, 1.2]); A = M @ rotz(math.pi / 2)
    for k in range(10): a = k / 10 * 6.283; d = M @ np.array([0, math.cos(a), math.sin(a)]); r.box(None, (.9, 2.1, .1), '#4a3420', M=M @ rotx(a), o=c, tex='plank'); r.box(None, (1, .1, .7), '#4a3420', M=M @ rotx(a), o=c + d * 2, tex='plank')
    for i in range(7): rock(r, -1.9 + .25 * math.sin(i), .1, 5.5 - i * 1.35, .42, '#5a5850', seed=i)
    [r.tree(x, .4, z, 6, seed=i + 3) for i, (x, z) in enumerate([(-9, 1), (-12, -6), (-4, -11), (-2.5, 8.6)])]; post_lamp(r, -3.5, .45, 1.2, h=2.4, power=1, rng=8)
    if fisher: sitter(r, -1.75, .75, 2.9, 1.5, '#4a5238', hat=None, power=.9); tube(r, [(-1.5, 1.5, 2.9), (-.2, 2.3, 2.8), (1, 2.5, 2.7)], .02, '#8a6a40'); tube(r, [(1, 2.5, 2.7), (1.05, 1, 2.7), (1.06, -.2, 2.7)], .008, '#c0c0c0', tex='flat')
    hx = 3.6; r.cyl((hx, -.3, -4), .025, .025, 1, '#6a6a60', n=4); r.ball((hx, .95, -4), .3, '#8a9298', n=7, sy=.7); tube(r, [(hx + .2, 1, -4), (hx + .45, 1.5, -4), (hx + .35, 1.8, -4)], .05, '#8a9298'); r.cyl((hx + .35, 1.8, -4), .05, .01, .4, '#c0a040', n=4, M=rotz(-1.9))
    for gx, gz in ((-3.1, 4.4), (-2.6, 4.9)): r.ball((gx, .85, gz), .26, '#d0ccc0', n=7, sy=.75); tube(r, [(gx + .15, .95, gz), (gx + .28, 1.3, gz), (gx + .25, 1.45, gz)], .05, '#d0ccc0'); r.cyl((gx + .25, 1.45, gz), .05, .01, .16, '#e09030', n=4, M=rotz(-1.5))
    im = r.render(NIGHT(w, h, 8), amb='#323a4a', sun=((-.3, .8, .4), '#2a3446'), fog=('#141a28', 10, 46)); return streaks(im, r, [((-3.5, 3, 1.2), '#ffb050', .5), ((-1.4, .9, 3.2), '#ffb050', .5)], -.25) if 0 else im, r
def fountain(w=400, h=300, rings=4, eye=(7.5, 6.2, 12.5), at=(0, 1.2, -1), fov=58):
    r = R3(w, h, eye, at, fov); r.poly([(-26, 0, -24), (26, 0, -24), (26, 0, 16), (-26, 0, 16)], '#5c5448', tex='slab', ts=2.4); q = random.Random(3)
    r.cyl((0, 0, 0), 2.1, 2.1, .6, '#77706a', n=12, tex='slab'); r.cyl((0, .45, 0), 1.85, 1.85, .2, '#2e5068', n=12, tex='noise'); r.cyl((0, 0, 0), .4, .3, 2.1, '#77706a', n=8); r.cyl((0, 2, 0), .35, .95, .25, '#77706a', n=10); r.cyl((0, 2.2, 0), .2, .28, .6, '#ffe2a0', n=7, emit=1.5, tex='flat'); r.light((0, 2.7, 0), '#ffc060', 1.5, 11, 1.1)
    for i, (x, z, ry) in enumerate([(-12, -13, .5), (-5, -16, .1), (3, -16.5, -.1), (10, -14, -.5), (16, -9, -.9), (-17, -6, 1)]): house(r, x, 0, z, 5, 5, q.uniform(4, 6), wall=q.choice(['#5a4c40', '#4e4844', '#64503c']), ry=ry, lit=3, rh=2.6); r.box((x + 1, 7, z - .5), (.8, 2.8, .8), '#4a3a34', tex='brick')
    r.box((-1, 0, -19), (4, 15, 4), '#5c544c', tex='brick'); r.cyl((-1, 15, -19), 3.2, .1, 4, '#3a3034', n=8); r.cyl((-1, 12, -16.9), 1.3, 1.3, .1, '#f0e0b0', n=14, M=rotx(math.pi / 2), emit=1.1, tex='flat'); r.box(None, (.14, 1, .05), '#201810', M=rotz(-2.1), o=(-1, 12, -16.7), tex='flat'); r.box(None, (.12, 1, .05), '#201810', M=rotz(1.05 - 3.14), o=(-1, 12, -16.7), tex='flat')
    for k in range(rings):
        n = 11 + k * 5; R = 3.1 + k * 1.15
        for i in range(n):
            a = i / n * 6.283 + k * .2 + q.uniform(-.05, .05); x, z = math.cos(a) * R, math.sin(a) * R
            if (x - eye[0]) ** 2 + (z - eye[2]) ** 2 > 9: sitter(r, x, 0, z, math.atan2(-x, -z), q.choice(COL), hat=q.choice([None, None, None, '#2a2440', '#4a2a1a']), skin=q.choice(['#c09070', '#8a6248', '#d8b090', '#6a4834']))
    im = r.render(NIGHT(w, h, 4), amb='#2a2830', sun=((.3, .8, .3), '#20242e'), fog=('#1a1a24', 16, 55)); return im, r
def pier(w=400, h=300, eye=(4.6, 3.4, 9), at=(0, 1.2, -3), fov=60, crowd=1):
    r = R3(w, h, eye, at, fov); water(r, -.9, '#1e2c3e', z1=14); q = random.Random(6); r.box((0, -.2, -7), (4.6, .2, 24), '#6a543a', tex='plank', ts=2)
    for z in np.arange(4, -19, -2.6):
        for s_ in (-1, 1): r.cyl((s_ * 2.35, -2, z), .16, .14, 3, '#4a3a28', n=6)
        if int(z * 10) % 2 == 0: r.cyl((2.35, 1, z), .08, .08, .2, '#ffe2a0', n=6, emit=1.5, tex='flat'); r.light((2.35, 1.15, z), '#ffb050', .7, 5, .5); r.cyl((-2.35, 1, z), .08, .08, .2, '#ffe2a0', n=6, emit=1.5, tex='flat'); r.light((-2.35, 1.15, z), '#ffb050', .7, 5, .5)
    if crowd:
        for z in np.arange(3.2, -12, -1.05):
            for s_ in (-1, 1):
                for o in (1.45, 2.0):
                    if (s_ * o - eye[0]) ** 2 + (z - eye[2]) ** 2 > 20: person(r, s_ * o, 0, z + q.uniform(-.25, .25), -s_ * math.pi / 2 + q.uniform(-.3, .3), h=q.uniform(1.6, 1.95), body=q.choice(COL), hair=q.choice(['#2a1a10', '#6a4a20', '#1a1a1e', '#a08050']), hat=q.choice([None] * 5 + ['#3a2a4a']), skin=q.choice(['#c09070', '#8a6248', '#d8b090']), walk=0, arm=.1)
        person(r, 0, 0, -1, math.pi, body='#e8e0d0', legs='#e0d8c8', hair='#7a3a1a', cloak='#efe8dc', lantern=1, walk=.2); person(r, .1, 0, -6.2, 0, h=1.95, body='#8a90a0', hair='#3a2818', walk=0, shield='#4a5a8a'); person(r, -.9, 0, -7.2, .3, body='#3a2a4a', legs='#3a2a4a', hair='#b0a8a0', hat='#2a1c3a', walk=0)
    r.cyl((0, -1, -30), 1.6, 1, 11, '#b0aa9c', n=9); r.cyl((0, 10, -30), 1, 1, 1.3, '#ffe8b0', n=9, emit=1.6, tex='flat'); r.cyl((0, 11.3, -30), 1.3, .1, 1.2, '#6a2a20', n=9); r.light((0, 10.6, -30), '#ffd080', 1, 20, 3)
    for x, z in ((-9, -16), (10, -20), (8, -9)): r.box((x, -1, z), (1.6, .9, 4), '#4a3828', tex='plank', taper=(1.2, 1.1)); r.cyl((x, 0, z), .09, .06, 5, '#4a3828', n=5); r.poly([(x, 4.8, z), (x, 1.2, z + .1), (x + 2, 1.2, z + 1.2)], '#8a8272', tex='noise')
    return r.render(NIGHT(w, h, 12, 120), amb='#2c3240', sun=((-.3, .8, .4), '#26303e'), fog=('#121826', 14, 50)), r
def belfry(w=400, h=300, hero=1, eye=(2.4, 2.1, 7.4), at=(-.2, 2.2, 0), dark=0):
    r = R3(w, h, eye, at, 60); r.poly([(-9, 0, -9), (9, 0, -9), (9, 0, 10), (-9, 0, 10)], '#4a5050', tex='slab', ts=2.4)
    for i in range(10): a = math.pi + i / 9 * math.pi; x, z = math.cos(a) * 7.5, math.sin(a) * 7.5; r.cyl((x, 0, z), .55, .5, 9, '#555a5a', n=7, tex='brick'); b = math.pi + (i + 1) / 9 * math.pi; r.poly([(x, 0, z), (math.cos(b) * 7.5, 0, math.sin(b) * 7.5), (math.cos(b) * 7.5, 9, math.sin(b) * 7.5), (x, 9, z)], '#3a4242', tex='brick', ts=2)
    person(r, -.5, 0, -1.8, .25, h=4.6, body='#3c4a4e', legs='#2a3236', helm='#4a5a5e', walk=.15, arm=.9, skin='#4a5a5e', cloak='#1e2a2e'); c = np.array([1.35, 1.6, .2]); r.cyl(c, .95, .5, 1.5, '#9a7a30', n=12); r.cyl(c - [0, .08, 0], 1.05, .95, .1, '#b8923c', n=12); r.cyl(c + [0, 1.5, 0], .5, .12, .3, '#9a7a30', n=12); tube(r, [c + [0, 1.8, 0], c + [0, 3, -.8], (1, 4.4, -1.6)], .06, '#6a6a6a')
    if hero: person(r, 1.5, 0, 4, math.pi - .3, body='#8a8a94', legs='#4a4a54', helm='#a0a0aa', shield='#7a2a20', weapon=('#c8d0e0', 1.1, 1.0), lantern=None if dark else 1, cloak='#5a1a1a', walk=.35)
    [r.light((x, 5.5, -6), '#50a8a0', .8, 8, .7) for x in (-4, 4)]; return r.render(vgrad(8, 8, '#060a0c', '#0a1012'), amb='#1c2628', sun=((.3, .8, .5), '#1e2a2c'), fog=('#081012', 8, 26)), r
def stairs(w=400, h=300, lit=6):
    r = R3(w, h, (1.3, 1.9, 8.6), (-.1, 3.4, -3), 58); r.poly([(-5, 0, -2), (5, 0, -2), (5, 0, 12), (-5, 0, 12)], '#5a6064', tex='slab', ts=2); q = random.Random(2)
    for i in range(18): r.box((0, 0, -2.3 - i * .62), (6.4, .36 * (i + 1), .62), '#767e84', tex='slab', ts=2)
    for s_ in (-1, 1): r.poly([(s_ * 3.3, 0, 12), (s_ * 3.3, 0, -16), (s_ * 3.3, 14, -16), (s_ * 3.3, 14, 12)], '#5c646c', tex='brick', ts=2)
    r.poly([(-3.3, 0, -13.5), (3.3, 0, -13.5), (3.3, 14, -13.5), (-3.3, 14, -13.5)], '#3a4046', tex='brick', ts=2); r.box((0, 6.5, -13.4), (1.8, 3, .1), '#20180e', tex='plank')
    for i in range(0, 18):
        for x in np.linspace(-2.7, 2.7, 7):
            if q.random() < .88 and abs(x) > .2: person(r, x + q.uniform(-.15, .15), .36 * (i + 1), -2.3 - i * .62, q.uniform(-.25, .25), h=q.uniform(1.5, 1.85), body=q.choice(COL), hat=q.choice([None] * 6 + ['#3a2a4a']), hood=q.choice([None, None, None, '#3a3026']), walk=0, arm=.15, lantern=1 if i < 1 and x < -2 and lit > 1 else None, skin=q.choice(['#c09070', '#8a6248', '#d8b090']))
    person(r, .1, 0, .6, math.pi, body='#6a4a2c', legs='#5a3e26', hood=None, hair='#b8b0a8', lantern=1, walk=0, cloak='#5a4028'); r.lights[-1] = (r.lights[-1][0], r.lights[-1][1] * 1.15, 15)
    return r.render(vgrad(8, 8, '#05070a', '#0a0c10'), amb='#1a1f28', sun=((.2, .8, .6), '#151a22'), fog=('#080a10', 10, 30)), r
def toll(w=400, h=300, who=1):
    r = R3(w, h, (1.6, 2, 7.6), (-.3, 1.9, -2), 60); hf = lambda x, z: .5 * max(0, abs(x) - 2.2) ** .8 * .5 + .1 * math.sin(x * 2 + z * 1.3); r.ground(hf, 44, 44, '#3c3a38', cz=-6, colfn=lambda x, z, y: '#57504a' if abs(x + .4) < 1.5 else '#34342e', ts=.8)
    for s_ in (-1, 1): r.box((s_ * 2.3, 0, -3), (1.3, 5, 1.3), '#686460', tex='brick', ts=1.6); r.box((s_ * 2.3, 5, -3), (1.6, .3, 1.6), '#5a5652', tex='slab')
    r.box((0, 4.1, -3), (3.4, .9, .9), '#686460', tex='brick', ts=1.6); [r.cyl((x, 0, -3), .05, .05, 4.1, '#2a2826', n=5) for x in np.arange(-1.5, 1.6, .33)]; [r.box((0, y, -3), (3.3, .1, .1), '#2a2826') for y in (.8, 2.4)]; r.box((3.9, 0, -1.9), (.9, 1.2, .6), '#5e5a54', tex='brick'); r.cyl((3.9, 1.2, -1.9), .35, .45, .15, '#7a6a3a', n=9); r.light((0, 1.2, -9), '#7a90c8', .35, 9, .0)
    if who: person(r, -.4, 0, 1.2, math.pi + .2, body='#3a3440', legs='#26222a', hood='#3a3440', cloak='#2e2834', lantern=1, walk=.1)
    [r.tree(x, hf(x, z), z, 5, '#1e1a18', seed=i) for i, (x, z) in enumerate([(-6, -5), (6.5, -6), (-4.5, 1), (8, 0)])]; return r.render(vgrad(8, 8, '#020306', '#06080e'), amb='#14161e', sun=((.2, .8, .6), '#14161e'), fog=('#020306', 5, 20)), r
def city(w=400, h=300, eye=(0, 7.5, 15), at=(0, 5, -10), fov=62, seed=2):
    r = R3(w, h, eye, at, fov); q = random.Random(seed); hf = lambda x, z: max(0, -z - 2) * .22 + .1 * math.sin(x); r.ground(hf, 70, 36, '#4a443c', cz=-20, ts=1.2)
    for j in range(7):
        for i in range(9):
            x = (i - 4) * 5.4 + q.uniform(-1.2, 1.2) + (j % 2) * 2; z = -1 - j * 5.6 + q.uniform(-1, 1)
            if j == 0 and abs(x) < 5: continue
            y = hf(x, z) - .2; hh = q.uniform(3, 5.5); house(r, x, y, z, q.uniform(3.4, 4.6), 4, hh, wall=q.choice(['#5e4e40', '#544a44', '#6a5440', '#4a4440']), roof=q.choice(['#33282a', '#3c2c26', '#2c2a30']), ry=q.uniform(-.25, .25), lit=q.choice([1, 2, 2, 3]), rh=q.uniform(1.6, 2.8))
            for c in range(q.choice([1, 2, 2])): cx = x + q.uniform(-1.3, 1.3); r.box((cx, y + hh, z - .6), (.55, q.uniform(2.4, 4.2), .55), '#4c3a32', tex='brick')
    for x, z in ((-3, 4), (3, 4), (-3, -1), (3, -1)): post_lamp(r, x, 0, z, power=.9)
    im = r.render(NIGHT(w, h, seed), amb='#2c2a32', sun=((.3, .8, .4), '#2c2e3a'), fog=('#241e26', 14, 52)); sm = Image.fromarray((np.clip((fbm(w, h, w / 4, 5, 9) - .5) * 3, 0, 1) * 70 * np.linspace(1, .1, h)[:, None]).astype(np.uint8)); im = Image.composite(Image.new('RGB', im.size, '#4a3c3a'), im, sm); return im, r
def saltglass(w=400, h=300, eye=(3, 3.4, 13), at=(-2, 2.6, -6)):
    r = R3(w, h, eye, at, 60); q = random.Random(5); n = 16; g = [[(-50 + 100 * i / n + q.uniform(-1, 1), q.uniform(-.12, .12), -60 + 76 * j / n) for i in range(n + 1)] for j in range(n + 1)]
    for j in range(n):
        for i in range(n): r.poly([g[j][i], g[j][i + 1], g[j + 1][i + 1]], q.choice(['#9aa8ac', '#a8b4b6', '#8c9ca2']), tex='noise', ts=3); r.poly([g[j][i], g[j + 1][i + 1], g[j + 1][i]], q.choice(['#9aa8ac', '#a8b4b6', '#8c9ca2']), tex='noise', ts=3)
    for x, z, a in ((-6, 1, .5), (5.5, -5, -.3), (-1, -12, .2)):
        M = rot(a); o = np.array([x, .6, z]); r.box(None, (2, 1.1, 5), '#5a4430', M=M, o=o, tex='plank', taper=(1.25, 1.15)); [r.box(None, (.12, .5, 5.6), '#6a6a70', M=M, o=o + M @ np.array([s_ * .8, -.6, 0]), tex='flat') for s_ in (-1, 1)]; r.cyl(o + [0, 1, 0], .12, .08, 6.4, '#4a3828', n=6); p = lambda X, Y, Z: o + M @ np.array([X, Y, Z]); r.poly([p(0, 7, .1), p(0, 2, .2), p(0, 2, 2.6)], '#b8ae98', tex='noise', ts=.8); r.poly([p(0, 6.4, -.1), p(0, 2, -.2), p(0, 2, -2.2)], '#a89e88', tex='noise', ts=.8); r.cyl(p(0, 2.1, 2.6), .1, .1, .25, '#ffe2a0', n=6, emit=1.5, tex='flat'); r.light(p(0, 2.3, 2.7), '#ffb050', .9, 8, .7)
    for i in range(9): house(r, -24 + i * 5.2, 0, -26 - q.uniform(0, 4), 4, 4, q.uniform(3.5, 6), wall=q.choice(['#8a8880', '#7a8084', '#94907e']), roof='#3a4450', lit=3, rh=2)
    r.cyl((13, 0, -24), 1.8, 1.1, 13, '#c0bcae', n=10); r.cyl((13, 13, -24), 1.1, 1.1, 1.4, '#fff0c0', n=10, emit=1.7, tex='flat'); r.cyl((13, 14.4, -24), 1.5, .1, 1.4, '#3a5060', n=10); r.light((13, 13.7, -24), '#ffe0a0', 1.2, 22, 3)
    person(r, 1.2, 0, 7.4, 2.6, body='#4a5a6a', legs='#3a3a40', hood='#4a5a6a', cloak='#3c4a58', lantern=1); return r.render(sky(w, h, '#060a14', '#1a2a3c', '#4a5c68', ccol='#5a6a78', stars=60, seed=9), amb='#404a58', sun=((-.3, .8, .4), '#34404e'), fog=('#3a4a58', 14, 60)), r
def hollow(w=400, h=300, eye=(0, 4.5, 13), at=(0, 4.2, -5)):
    r = R3(w, h, eye, at, 62); q = random.Random(8); r.ground(lambda x, z: .15 * math.sin(x + z) + max(0, abs(x) - 9) * .9, 50, 34, '#4c4038', cz=-10, ts=1); N = 12
    for j in range(8):
        for i in range(N):
            a, b = math.pi * i / N, math.pi * (i + 1) / N; z0, z1 = 14 - j * 6, 8 - j * 6; R_ = lambda a, z: 12.5 + 1.1 * math.sin(a * 7 + z) ; p = lambda a, z: (math.cos(a) * R_(a, z) * 1.15, math.sin(a) * R_(a, z), z); r.poly([p(a, z0), p(b, z0), p(b, z1)], '#4a3c34', ts=2); r.poly([p(a, z0), p(b, z1), p(a, z1)], '#4a3c34', ts=2)
    for i in range(20): x = q.uniform(-10, 10); z = q.uniform(-22, 2); L = q.uniform(1, 4.5); r.cyl((x, 12 - abs(x) * .45, z), .5, .02, L, '#5a4a40', n=5, M=rotx(math.pi))
    for x, y, z in ((-7, 0, -4), (7.4, 0, -6), (-6.2, 0, -12), (6, 0, -15), (0, 0, -20)): house(r, x, y, z, 4, 4, 3, wall='#6a5a48', ry=.6 if x < 0 else -.6, lit=2)
    for x, y, z in ((-4.6, 6.4, -9), (4.4, 7, -11), (0, 7.6, -16), (-8, 5.6, -17)): r.cyl((x, y + 2.2, z), .04, .04, 5, '#2a221c', n=4); r.box((x, y, z), (2.6, 2.2, 2.6), '#6a5238', tex='plank'); r.poly([(x - .4, y + .8, z + 1.32), (x + .4, y + .8, z + 1.32), (x + .4, y + 1.6, z + 1.32), (x - .4, y + 1.6, z + 1.32)], '#ffcf70', emit=1.4, tex='flat'); r.light((x, y + 1, z + 2), '#ffa040', .9, 8, .6)
    for x, z in ((-2.6, 5), (2.6, 2), (-2.6, -4), (2.6, -9)): post_lamp(r, x, 0, z, h=2.3, power=.9, rng=8)
    person(r, .6, 0, 7, math.pi, body='#5a4a30', lantern=1); return r.render(vgrad(8, 8, '#0a0806', '#120e0a'), amb='#2a241e', sun=((.1, .8, .5), '#2a221a'), fog=('#140e0a', 12, 46)), r
def longdark(w=400, h=300, hush=1, eye=(1.8, 2.3, 7), at=(-.6, 1.8, -4)):
    r = R3(w, h, eye, at, 60); hf = lambda x, z: .14 * math.sin(x * 1.1) * math.cos(z * .8); r.ground(hf, 50, 44, '#3c3834', cz=-8, colfn=lambda x, z, y: '#5a5048' if abs(x + .6 * math.sin(z * .3)) < 1.3 else '#33322e', ts=.8); person(r, .3, hf(.3, 2.4), 2.4, math.pi, body='#4a3a2a', legs='#2a2622', cloak='#3c2e22', lantern=1, hood='#3c2e22')
    if hush: M = rot(.4); o = np.array([-4.3, 0, -3.4]); r.box(None, (.5, 2.6, .35), '#1a1a22', M=M, o=o, taper=(1.3, 1)); r.box(None, (.14, 2.2, .14), '#1a1a22', M=M @ rotz(.14) @ rotx(math.pi), o=o + [-.4, 2.5, 0]); r.box(None, (.14, 2.2, .14), '#1a1a22', M=M @ rotz(-.14) @ rotx(math.pi), o=o + [.4, 2.5, 0]); r.ball(o + [.02, 2.95, .1], .24, '#22222c', n=7, sy=1.4)
    rock(r, 2.6, 0, -1, .7, '#4a4640', 3); rock(r, -2.4, 0, 1.6, .4, '#4a4640', 5); r.box((1.9, 0, .2), (.45, 1.1, .3), '#6a665e', tex='slab'); im = r.render(vgrad(8, 8, '#010204', '#020306'), amb='#0c0e14', sun=((.2, .8, .6), '#0a0c12'), fog=('#010204', 5.5, 15)); return im, r
def battle(w=400, h=300):
    r = R3(w, h, (3.4, 3.1, 8.2), (-.3, 1.5, -1.5), 60); hf = lambda x, z: .1 * math.sin(x * 2) * math.cos(z); r.ground(hf, 44, 40, '#8a979a', cz=-6, colfn=lambda x, z, y: '#9aa6a8' if (int(x) + int(z)) % 3 else '#86949a', ts=1); q = random.Random(4); o = np.array([-1, 1.9, -3.2])
    r.ball(o, 1.15, '#cfd8d4', n=10, sy=.8); r.ball(o + [0, -.15, 1.25], .6, '#b8c4c2', n=8); [r.ball(o + [x, .12 + y, 1.72], .09, '#ff4020', n=5, emit=1.5, tex='flat') for x, y in ((-.25, 0), (.25, 0), (-.1, .2), (.1, .2))]; r.ball(o + [0, .3, -1.6], 1.4, '#d8e0dc', n=10, sy=.9)
    for i in range(8): a = (-.9 + .6 * (i % 4)) + (0 if i < 4 else math.pi); d = np.array([math.cos(a), 0, math.sin(a)]); tube(r, [o + d * .8, o + d * 2 + [0, 1.6, 0], o + d * 3.1 + [0, .3, 0], (o[0] + d[0] * 3.6, 0, o[2] + d[2] * 3.6)], .12, '#c0ccca')
    person(r, -.6, 0, 1, math.pi, body='#8a8a94', helm='#a0a0aa', legs='#4a4a54', shield='#3a5a8a', weapon=('#c8d0e0', 1.1, 1.2), h=1.95); person(r, 2, 0, 2.2, math.pi + .6, body='#7a2a1a', legs='#3a1a14', hat='#5a1a10', arm=1.5); person(r, -2.9, 0, 3.2, math.pi - .5, body='#e0d4b0', legs='#b0a480', hood='#e0d4b0', lantern=1); person(r, -3.9, 0, -2.6, 1.2, body='#2e2a38', legs='#1e1a26', hood='#2e2a38', weapon=('#b0b8c8', .6, 1.3))
    f = np.array([1.5, 1.6, 1.2]); t = o + [.2, .2, .8]; [r.ball(f + (t - f) * k, .2 * (1 - k * .4), '#ffb040', n=6, emit=1.8, tex='flat') for k in np.linspace(.15, 1, 7)]; r.light(f + (t - f) * .5, '#ff7020', 1.5, 7, 1.2); r.light(t, '#ffa040', 1.2, 5, 1.4); r.light((-.6, 2.4, 1), '#60ff90', .7, 3.5, .5)
    return r.render(sky(w, h, '#080c16', '#22303e', '#4a5a64', ccol='#5a6a74', stars=50), amb='#3a424e', sun=((-.3, .8, .4), '#3a4450'), fog=('#33414c', 12, 48)), r
ICON = ['#c83020', '#e0a030', '#50a050', '#5080d0', '#a050c0', '#b0b0b8', '#8a5a2a', '#e0e0a0']
def hud(im, name, lvl, hp, oil, zone, chat, bar=8, target=None):
    im = im.convert('RGBA'); w, h = im.size; o = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(o); d.fontmode = '1'; F = font('Tahoma', 9); B = font('Tahoma Bold', 9); G = (196, 158, 84, 255)
    def sh(p, t, c, f=F): d.text((p[0] + 1, p[1] + 1), t, font=f, fill=(0, 0, 0, 255)); d.text(p, t, font=f, fill=rgb(c) + (255,))
    def unit(x, y, n, l, a, b, face):
        d.rectangle((x, y, x + 30, y + 32), fill=(24, 18, 12, 230), outline=G); d.ellipse((x + 8, y + 5, x + 22, y + 20), fill=rgb(face) + (255,)); d.pieslice((x + 3, y + 18, x + 27, y + 42), 180, 360, fill=(90, 60, 40, 255)); d.rectangle((x + 1, y + 30, x + 29, y + 32), fill=(24, 18, 12, 255)); d.rectangle((x + 32, y, x + 122, y + 32), fill=(20, 15, 10, 170), outline=(110, 84, 40, 255)); sh((x + 35, y + 1), n, '#ffe6ac', B); sh((x + 108, y + 1), str(l), '#ffffff')
        for yy, v, c in ((y + 14, a, (196, 40, 30)), (y + 22, b, (240, 176, 50))): d.rectangle((x + 35, yy, x + 119, yy + 6), fill=(10, 8, 6, 255)); d.rectangle((x + 36, yy + 1, x + 36 + int(82 * v), yy + 5), fill=c + (255,)); d.line((x + 36, yy + 1, x + 36 + int(82 * v), yy + 1), fill=tuple(min(255, k + 50) for k in c) + (255,))
    unit(5, 5, name, lvl, hp, oil, '#c09070')
    if target: unit(134, 5, *target[:2], target[2], 0, target[3])
    cx, cy = w - 34, 34; d.ellipse((cx - 29, cy - 29, cx + 29, cy + 29), fill=(30, 24, 16, 255), outline=G, width=2); q = random.Random(zone); m = Image.fromarray((fbm(54, 54, 20, 4, len(zone)) * 255).astype(np.uint8)); m = ramp(np.asarray(m) / 255., '#14100c', '#3a3426', '#5a5238', '#2a3440').convert('RGBA'); mk = Image.new('L', (54, 54)); ImageDraw.Draw(mk).ellipse((0, 0, 53, 53), fill=255); o.paste(m, (cx - 27, cy - 27), mk); d = ImageDraw.Draw(o); d.fontmode = '1'; d.polygon([(cx, cy - 5), (cx - 3, cy + 4), (cx + 3, cy + 4)], fill=(255, 240, 180, 255)); [d.ellipse((X - 1, Y - 1, X + 1, Y + 1), fill=(255, 170, 60, 255)) for X, Y in [(cx + q.randint(-18, 18), cy + q.randint(-18, 18)) for _ in range(9)]]; tw = d.textlength(zone, font=F); sh((w - 6 - tw, cy + 31), zone, '#ffe6ac')
    H_ = 11 * len(chat) + 6; W_ = int(w * .56); y0 = h - 26 - H_; d.rectangle((4, y0, 4 + W_, h - 27), fill=(8, 6, 4, 150), outline=(80, 62, 32, 200)); [sh((8, y0 + 2 + i * 11), t, c) for i, (t, c) in enumerate(chat)]
    bx = (w - bar * 21) // 2; d.rectangle((bx - 4, h - 25, bx + bar * 21 + 3, h - 1), fill=(34, 26, 16, 240), outline=G)
    for i in range(bar):
        x = bx + i * 21; c = rgb(ICON[i % 8]); d.rectangle((x, h - 22, x + 19, h - 3), fill=tuple(v // 3 for v in c) + (255,), outline=(120, 92, 44, 255)); k = i % 5
        (d.ellipse((x + 4, h - 18, x + 15, h - 7), fill=c + (255,)) if k == 0 else d.polygon([(x + 10, h - 20), (x + 16, h - 6), (x + 4, h - 6)], fill=c + (255,)) if k == 1 else d.line((x + 4, h - 7, x + 15, h - 18), fill=c + (255,), width=3) if k == 2 else d.rectangle((x + 6, h - 18, x + 13, h - 6), fill=c + (255,)) if k == 3 else d.arc((x + 3, h - 19, x + 16, h - 6), 30, 300, fill=c + (255,), width=3)); sh((x + 1, h - 23), str(i + 1), '#ffffff')
    return Image.alpha_composite(im, o).convert('RGB')
W_, Y_, O_, G_, P_ = '#ffffff', '#ffe070', '#ffa050', '#70ff70', '#e0a0ff'
def keepers():
    K = S + 'keepers/'
    # header: a road, a light, and the letters
    r = R3(560, 120, (0, 2.1, 9), (-1.2, 1.9, -4), 84); hf = lambda x, z: .16 * math.sin(x * .9) * math.cos(z * .6) + max(0, abs(x) - 4) * .06; r.ground(hf, 60, 44, '#40392e', cz=-10, colfn=lambda x, z, y: '#6a5a42' if abs(x + 5.2 + 1.2 * math.sin(z * .22)) < 1 else '#3a382c', ts=.9)
    for i in range(7): x = -6.5 - 1.2 * math.sin((5 - i * 4.5) * .22); post_lamp(r, x, 0, 4.6 - i * 4.5, h=2.5, power=1.1, rng=7)
    [r.tree(x, 0, z, q_, '#1c1712', seed=i) for i, (x, z, q_) in enumerate([(-11, 1, 6), (-2.5, -6, 5), (4, -3, 7), (9, 0, 6), (1, -12, 7), (13, -6, 8)])]; person(r, -5, 0, 3.6, math.pi - .2, body='#4a3a2a', cloak='#5a2a1a', lantern=1, hood='#4a2a1a')
    im = r.render(sky(560, 120, '#0a0806', '#1a1410', '#2c2218', ccol='#3a2c1e', stars=40), amb='#2a241c', sun=((.3, .8, .4), '#241e16'), fog=('#17110b', 9, 34), glowsize=.7).convert('RGBA'); n = np.asarray(im, float).copy(); f = np.clip((560 - np.arange(560)) / 130, 0, 1)[None, :, None]; base = np.asarray(vgrad(1, 120, '#0a0806', '#17110b', '#211810'), float)[..., :3][:, :1]; n[..., :3] = n[..., :3] * f + base * (1 - f); im = Image.fromarray(n.astype(np.uint8), 'RGBA')
    t = text('The', 'Georgia Italic', 20, '#d8b878', shadow='#000'); put(im, t, 208, 10); t = text('LANTERN KEEPERS', 'Times New Roman Bold', 35, '#f0c060', shadow='#000', glow='#6a3a08', gradient=['#fff0c0', '#e8b040', '#8a5214'], pad=8); put(im, t, 196, 30); put(im, text('an unofficial Lanternfall Online community', 'Georgia Italic', 13, '#c8a870', shadow='#000'), 214, 82); jpg(im, K + 'kp_logo.jpg', 74); jpg(Image.fromarray(np.repeat(base.astype(np.uint8), 32, 1)), K + 'kp_bg.jpg', 90)
    def coin(k): c = canvas(32, 32, k=4); d = ImageDraw.Draw(c); w = abs(math.cos(k * math.pi / 6)) * 56 + 6; d.ellipse((64 - w, 8, 64 + w, 120), fill=(150, 100, 20, 255)); d.ellipse((64 - w * .88, 14, 64 + w * .88, 114), fill=(240, 184, 50, 255)); d.rectangle((64 - w * .16, 34, 64 + w * .16, 94), fill=(150, 100, 20, 255)); return down(c, 4)
    gif([coin(k) for k in range(6)], K + 'kp_coin.gif', ms=110, colors=32)
    im, r = mill(); jpg(hud(im, 'Fennimore', 9, 1, .62, 'Ninefold Mill', [('You have been waiting 41 minutes.', Y_), ('[Wind] it is a quiet night', '#a0b8c8')]), K + 'shot_mill.jpg', 58)
    im, r = fountain()
    for p, n_, g in (((-3.1, 1.5, 0), 'mothy', None), ((2.2, 1.5, 2.3), 'Mum of Moths', None), ((0, 1.5, 3.3), 'Snuffbringer', '<Wax On>'), ((-3, 1.5, 3.3), 'Duskrend', None), ((4, 1.5, -2), 'Pale Wing', None)): label(im, r, p, n_, '#a0e0ff', guild=g)
    jpg(hud(im, 'not telling', 31, 1, .97, 'Emberwick', [('[Shout] Duskrend: EIGHT SECONDS', O_), ('[Shout] Thorn: EIGHT SECONDS', O_), ('[Say] mothy: ok', W_), ('[Shout] Mum of Moths: who wants tea', O_), ('Gameplay may slow in crowded areas.', Y_)]), K + 'shot_sitin.jpg', 58)
    im, r = pier(); label(im, r, (0, 2.1, -1), 'Ysolde Tern', '#a0e0ff'); label(im, r, (.1, 2.25, -6.2), 'Corvane', '#a0e0ff'); jpg(hud(im, 'Grubwick', 54, 1, .71, 'Saltglass Pier', [('[Say] Mordrenna: I ask you not if you will', W_), ('keep the light, but if you will carry it', W_), ('[Guild] DoorHolder: im gonna lose it', G_), ('[Whisper] Olga: 214. The pier is for 60.', P_)]), K + 'shot_wedding.jpg', 58)
    im, r = belfry(); label(im, r, (-.5, 4.9, -1.8), 'The Bell Warden', '#ff6050'); jpg(hud(im, 'Petrovious', 52, .11, .01, 'The Drowned Belfry', [('The Bell Warden raises the bell.', '#ff8060'), ('You have 4 drams of oil.', Y_), ('[Guild] owl_steve: DO NOT DIE', G_)], target=('Bell Warden', '??', .04, '#4a5a5e')), K + 'shot_bell.jpg', 58)
    im, r = stairs(); label(im, r, (.1, 2.1, .6), 'Wickerbill', '#a0e0ff', guild='<The Gentle Flame>'); jpg(im, K + 'shot_stairs.jpg', 58)
    im, r = toll(); label(im, r, (-.4, 2.05, 1.2), 'Pale Wing', '#a0e0ff'); jpg(hud(im, 'Pale Wing', 51, .9, .44, 'The Toll Gate', [('PAY WHAT YOU WOULD MISS.', '#c8c8d8'), ('The gate does not want your boots.', Y_)]), K + 'shot_toll.jpg', 58)
    def av(n, im, t=None, c='#fff', f='Georgia Bold', sz=13, pos=60): im = crop(im.convert('RGB'), 80, 80).convert('RGBA'); t and put(im, text(t, f, sz, c, outline='#000', pad=2), 'c', pos); ImageDraw.Draw(im).rectangle((0, 0, 79, 79), outline=(138, 106, 48, 255)); gif(im, K + f'av_{n}.gif', transparent=False, colors=64, dither=True)
    L = lambda n: Image.open(out(f'assets/lib/ph/{n}.jpg'))
    def face(eye=(0, 1.62, 1.35), at=(0, 1.5, 0), bg='#1a1420', **k): r = R3(80, 80, eye, at, 50, ss=3); person(r, 0, 0, 0, .3, walk=0, **k); r.light((.9, 1.9, 1.5), '#ffb050', .75, 4.5, 0); return r.render(vgrad(8, 8, bg, '#0a0808'), amb='#3a3440', sun=((-.5, .5, .6), '#404a60'), fog=('#000000', 50, 90))
    av('tallow', L('lamps_night')); av('grub', face(body='#e0d4b0', hood='#e0d4b0', skin='#c89878')); av('olga', vgrad(80, 80, '#18301c', '#0a140c'), 'n =', '#a0e080', 'Courier New Bold', 24, 22); av('junie', L('typewriter').point(lambda v: int(v * .6)), 'HL', '#ffc860', 'Times New Roman Bold', 38, 14); av('pale', face(body='#2e2a38', hood='#2e2a38', skin='#d8b090', bg='#202838'), '8 sec', '#c0d8ff'); av('cinder', L('sparkler'), 'no changes', '#ffc040', 'Tahoma Bold', 10, 62); av('door', L('door_green')); av('mum', face(body='#4a4258', hood=None, hair='#c8c0b8', hat='#3a2a4a')); av('odd', face(body='#5a4028', hood='#5a4028', skin='#c8a080', bg='#20180e')); av('fenn', L('dock_lake')); av('trask', L('skylight').point(lambda v: int(v * .7)), '11,000', '#ffe0a0'); av('phare', L('lighthouse_bw')); av('hal', vgrad(80, 80, '#000040', '#000080'), 'page 3', '#fff', 'Courier New Bold', 15, 30); av('dusk', face(body='#101014', hood='#101014', skin='#101014', bg='#3a0808'), 'DUSKREND', '#ff3020', 'Impact', 15, 58); av('dave', L('wagonwheel')); av('char', face(body='#7a2a1a', hat='#5a1a10', skin='#d8b890')); av('jane', L('sailboats')); av('ysolde', L('pier_purple'), 'we fell in', '#fff', 'Georgia Italic', 13, 56); av('bill', face(body='#6a4a2c', hair='#d0c8c0', skin='#c8a080', bg='#1a1208'))

# ───────────────────────── Lanternfall Online, the official site ─────────────────────────
LF = S + 'lanternfall/'
from PIL import ImageFilter as IF, ImageChops as IC
def paint(im, n=3):
    """knock the polygons back until it could be a concept painting"""
    w, h = im.size; a = im.resize((w * 2, h * 2), Image.BICUBIC).filter(IF.ModeFilter(9)).filter(IF.ModeFilter(7)).resize((w, h), Image.LANCZOS); g = (fbm(w, h, 7, 3, 4) - .5)[..., None] * 26; c = (fbm(w, h, 60, 4, 8) - .5)[..., None] * 30; return Image.fromarray(np.clip(np.asarray(a.convert('RGB'), float) * 1.04 + g + c * np.array([1, .8, .5]), 0, 255).astype(np.uint8)).filter(IF.UnsharpMask(2, 60, 2))
def stone(w, h, c1='#4c463e', c2='#2a2622', seed=1, sc=14): n = fbm(w, h, sc, 4, seed); g = np.linspace(1.15, .75, h)[:, None]; return ramp(np.clip((n - .5) * 1.5 + .5, 0, 1), c2, c1).convert('RGB') if 0 else Image.fromarray(np.clip(np.asarray(ramp(np.clip((n - .5) * 1.6 + .5, 0, 1), c2, c1).convert('RGB'), float) * g[..., None], 0, 255).astype(np.uint8))
def frame(im, hi='#8a7a5e', lo='#14100c', rivets=0):
    d = ImageDraw.Draw(im); w, h = im.size; d.rectangle((0, 0, w - 1, h - 1), outline=rgb('#0a0806')); d.line((1, h - 2, 1, 1, w - 2, 1), fill=rgb(hi)); d.line((2, h - 2, w - 2, h - 2, w - 2, 2), fill=rgb(lo)); d.rectangle((3, 3, w - 4, h - 4), outline=rgb('#1c1712'))
    if rivets:
        for x, y in ((7, h // 2), (w - 8, h // 2)): d.ellipse((x - 2, y - 2, x + 2, y + 2), fill=rgb('#9a8a68'), outline=rgb('#14100c')); d.point((x - 1, y - 1), rgb('#e0d0a8'))
    return im
def biglantern(r, x, y, z, s=1, lit=1, col='#4a3c26'):
    at = lambda X, Y, Z: np.array([x, y, z]) + s * np.array([X, Y, Z], float)
    r.cyl(at(0, 0, 0), .5 * s, .42 * s, .12 * s, col, n=8); r.cyl(at(0, .12, 0), .36 * s, .36 * s, .08 * s, col, n=8)
    for i in range(8): a = i / 8 * 6.283 + .39; r.cyl(at(math.cos(a) * .36, .2, math.sin(a) * .36), .025 * s, .025 * s, .8 * s, col, n=4)
    r.cyl(at(0, .22, 0), .06 * s, .05 * s, .22 * s, '#e8dcc0', n=6); r.ball(at(0, .58, 0), .13 * s, '#fff0b0', n=8, sy=1.9, emit=2, tex='flat'); r.ball(at(0, .5, 0), .18 * s, '#ffb040', n=8, sy=1.3, emit=1.6, tex='flat') if 0 else None
    r.cyl(at(0, 1, 0), .44 * s, .4 * s, .08 * s, col, n=8); r.cyl(at(0, 1.08, 0), .42 * s, .1 * s, .32 * s, col, n=8); r.cyl(at(0, 1.4, 0), .1 * s, .12 * s, .07 * s, col, n=8); tube(r, [at(-.1, 1.45, 0), at(-.24, 1.68, 0), at(0, 1.86, 0), at(.24, 1.68, 0), at(.1, 1.45, 0)], .025 * s, col)
    if lit: r.light(at(0, .6, 0), '#ffb048', 2.1, 9 * s, 2.0)
BEAST = {}
def spider(r, o, c='#cfd8d4', s=1, eyes='#ff4020'):
    o = np.array(o, float); r.ball(o, .8 * s, c, n=9, sy=.8); r.ball(o + np.array([0, -.1, .9]) * s, .42 * s, c, n=8); r.ball(o + np.array([0, .25, -1.1]) * s, 1 * s, c, n=9, sy=.9); [r.ball(o + np.array([x, y, 1.24]) * s, .065 * s, eyes, n=5, emit=1.5, tex='flat') for x, y in ((-.18, 0), (.18, 0), (-.07, .13), (.07, .13))]
    for i in range(8): a = (-.9 + .6 * (i % 4)) + (0 if i < 4 else math.pi); d = np.array([math.cos(a), 0, math.sin(a)]); tube(r, [o + d * .5 * s, o + (d * 1.4 + [0, 1.1, 0]) * s, o + (d * 2.1 + [0, .1, 0]) * s, (o[0] + d[0] * 2.5 * s, 0, o[2] + d[2] * 2.5 * s)], .08 * s, c)
def gutterling(r, x, y, z, ry=0, s=1, c='#3a3c44'):
    M = rot(ry); at = lambda X, Y, Z: np.array([x, y, z]) + M @ np.array([X, Y, Z], float) * s; r.ball(at(0, .5, 0), .34 * s, c, n=7, sy=1.1); r.ball(at(0, .98, .08), .27 * s, c, n=7, sy=.95); [r.ball(at(a, 1.02, .32), .07 * s, '#f0f0d8', n=6, emit=1.2, tex='flat') for a in (-.11, .11)]; [r.ball(at(a, 1.01, .385), .03 * s, '#000', n=4, tex='flat') for a in (-.11, .11)]
    for a in (-1, 1): r.cyl(at(a * .2, 1.12, 0), .09 * s, .01, .34 * s, c, n=5, M=M @ rotz(-a * .9)); tube(r, [at(a * .3, .66, .05), at(a * .5, .55, .3), at(a * .3, .6, .62)], .055 * s, c); [tube(r, [at(a * .3, .6, .62), at(a * .3 + f * .07, .64, .78)], .018 * s, c) for f in (-1, 0, 1)]; r.box(None, (.14 * s, .26 * s, .16 * s), c, M=M, o=at(a * .16, 0, 0))
def goose(r, x, y, z, ry=0, s=1, c='#d8d4c8'):
    M = rot(ry); at = lambda X, Y, Z: np.array([x, y, z]) + M @ np.array([X, Y, Z], float) * s; r.ball(at(0, .5, 0), .36 * s, c, n=8, sy=.8); r.ball(at(-.3, .55, 0), .2 * s, c, n=6, sy=.6); tube(r, [at(.24, .6, 0), at(.44, .95, 0), at(.4, 1.25, 0), at(.5, 1.4, 0)], .075 * s, c); r.ball(at(.52, 1.42, 0), .12 * s, c, n=7); r.cyl(at(.6, 1.41, 0), .06 * s, .015 * s, .22 * s, '#e08a20', n=5, M=M @ rotz(-1.57)); [r.ball(at(.57, 1.46, a), .02 * s, '#000', n=4, tex='flat') for a in (-.1, .1)]; [r.cyl(at(0, 0, a), .025 * s, .025 * s, .3 * s, '#e08a20', n=4) for a in (-.12, .12)]; [r.box(None, (.5 * s, .06 * s, .1 * s), '#c0bcb0', M=M @ rotz(.1), o=at(-.05, .62, a), taper=.4) for a in (-.3, .3)]
def sheep(r, x, y, z, ry=0, s=1, c='#c8c0ac', horns=0, graze=0):
    M = rot(ry); at = lambda X, Y, Z: np.array([x, y, z]) + M @ np.array([X, Y, Z], float) * s; r.ball(at(0, .68, 0), .44 * s, c, n=8, sy=.8); r.ball(at(-.3, .68, 0), .38 * s, c, n=7, sy=.85); h = (.72, .36) if graze else (.62, .92); r.ball(at(h[0], h[1], 0), .17 * s, '#2a2622', n=6, sy=1.1); r.ball(at(h[0] - .1, h[1] + .12, 0), .15 * s, c, n=6); [r.cyl(at(a, 0, b), .05 * s, .05 * s, .42 * s, '#2a2622', n=4) for a in (-.35, .25) for b in (-.18, .18)]
    if horns: [tube(r, [at(h[0] - .05, h[1] + .14, a * .12), at(h[0] - .2, h[1] + .22, a * .3), at(h[0] - .05, h[1] - .02, a * .38), at(h[0] + .12, h[1] + .06, a * .34)], .05 * s, '#8a7a58') for a in (-1, 1)]
def hushfig(r, o, s=1, a=.4, c='#1a1a22'):
    M = rot(a); o = np.array(o, float); r.box(None, (.5 * s, 2.6 * s, .35 * s), c, M=M, o=o, taper=(1.3, 1)); [r.box(None, (.14 * s, 2.2 * s, .14 * s), c, M=M @ rotz(-q * .14) @ rotx(math.pi), o=o + M @ np.array([q * .4 * s, 2.5 * s, 0])) for q in (-1, 1)]; r.ball(o + np.array([.02, 2.95, .1]) * s, .24 * s, c, n=7, sy=1.4)
def lanternfall():
    import os
    R_ = random.Random(3)
    # header 780x180
    r = R3(780, 180, (0, 5.2, 15), (-1, 3.1, -6), 78); hf = lambda x, z: max(0, -z - 4) * .1 + max(0, abs(x + 3) - 6) * .18 + .2 * math.sin(x * .7) * math.cos(z * .5); r.ground(hf, 90, 46, '#3a352c', cz=-24, colfn=lambda x, z, y: '#5e5342' if abs(x + 3 - 2.4 * math.sin(z * .16)) < 1.1 else '#332f28', ts=1.4); q = R_
    for i in range(26): x = q.uniform(-26, 22); z = q.uniform(-34, -12); house(r, x, hf(x, z) - .3, z, q.uniform(2.6, 4), 3.5, q.uniform(2.4, 4.4), wall='#4a4038', roof='#2a2428', ry=q.uniform(-.5, .5), lit=q.choice([1, 2, 3]), rh=q.uniform(1.4, 2.4)); r.box((x + .6, hf(x, z) + 3, z), (.6, q.uniform(2, 5), .6), '#3c322c', tex='brick')
    r.box((-8, 2, -36), (3.5, 15, 3.5), '#4a4240', tex='brick'); r.cyl((-8, 17, -36), 2.8, .1, 5, '#2a2428', n=8); r.cyl((-8, 14, -34.1), 1.1, 1.1, .1, '#f0dca0', n=12, M=rotx(math.pi / 2), emit=1.1, tex='flat')
    for i in range(6): z = 7 - i * 5; post_lamp(r, -3 + 2.4 * math.sin(z * .16) - 1.6, hf(-4.6, z), z, h=2.4, power=.9, rng=7)
    biglantern(r, 7.6, 2.55, 9.4, 1.35); tube(r, [(7.6, 5.05, 9.4), (8.8, 5.3, 9.3), (11.5, 5.0, 9.1)], .12, '#3a2e22'); r.tree(12.6, 0, 7.4, 8, '#221c18', seed=3, r=.22); r.tree(-15, 0, 5, 7, '#1c1814', seed=9); r.tree(-11.6, 0, -2, 6, '#1c1814', seed=4)
    im = paint(r.render(sky(780, 180, '#06070d', '#141824', '#2e2a2c', ccol='#3e3a40', clouds=.5, stars=60, seed=6), amb='#2c2b34', sun=((-.3, .7, .5), '#2c3040'), fog=('#262228', 18, 64), glowsize=.55)).convert('RGBA')
    t = text('LANTERNFALL', 'Times New Roman Bold', 66, '#e8c070', shadow='#000', glow='#3a1e04', gradient=['#fff6d8', '#e0a840', '#6a3c10', '#c89038'], pad=12, outline='#140c04', ow=2); put(im, t, 118, 34); put(im, text('O   N   L   I   N   E', 'Times New Roman Bold', 15, '#d8c8a0', shadow='#000', outline='#140c04'), 300, 112); put(im, text('The sun went out. Somebody has to carry something.', 'Georgia Italic', 12, '#b8a888', shadow='#000'), 236, 140); jpg(im, LF + 'lf_head.jpg', 72)
    # interface pieces
    jpg(stone(128, 128, '#1e1a17', '#0e0c0a', 5, 32), LF + 'lf_bg.jpg', 60); jpg(stone(96, 96, '#2c2620', '#201b16', 9, 24), LF + 'lf_panel.jpg', 60)
    for k, t in (('news', 'NEWS'), ('world', 'THE WORLD'), ('classes', 'CLASSES'), ('bestiary', 'BESTIARY'), ('screens', 'SCREENS'), ('downloads', 'DOWNLOADS'), ('support', 'SUPPORT'), ('account', 'ACCOUNT')):
        for on in (0, 1):
            w = 97 if k in ('news', 'account', 'classes', 'support') else 98; b = frame(stone(w, 32, '#6a6052' if on else '#565048', '#3a342c' if on else '#2e2a26', len(t) + 3, 10), rivets=1).convert('RGBA'); put(b, text(t, 'Times New Roman Bold', 11, '#ffe9a8' if on else '#d8c8a0', shadow='#000', glow='#c06010' if on else None), 'c', 'c'); jpg(b, LF + f'n_{k}{"_on" if on else ""}.jpg', 78)
    for k, t, w in (('account', 'Account', 170), ('status', 'Server Status', 170), ('trial', 'Lantern Trial', 170), ('shot', 'Screenshot', 170), ('dark', 'The Long Dark', 170), ('fans', 'Out There', 170), ('ask', 'The Keepers\' Poll', 170), ('news', 'News from the Lamp Room', 420)):
        b = frame(stone(w, 26, '#5a4a34', '#33291c', w + len(t), 12), hi='#a8905c').convert('RGBA'); put(b, text(t, 'Times New Roman Bold', 14, '#f4dca0', shadow='#000'), 9, 0); jpg(b, LF + f'h_{k}.jpg', 78)
    b = frame(stone(152, 34, '#a8702a', '#5c3410', 4, 10), hi='#f0c070').convert('RGBA'); put(b, text('PLAY NOW, FREE', 'Times New Roman Bold', 14, '#fff4d0', shadow='#2a1000'), 'c', 'c'); jpg(b, LF + 'b_trial.jpg', 80)
    # boxes
    for fn, k, t in ((longdark, 'box_dark', ['THE', 'LONG DARK']), (city, 'box_core', ['LANTERNFALL', 'ONLINE'])):
        im, _ = fn(150, 205, **({'eye': (0, 7.5, 15), 'at': (0, 7, -10)} if fn is city else {'eye': (1.4, 2.2, 7.4), 'at': (-.6, 2.6, -4)})); im = paint(im).convert('RGBA'); put(im, text('LANTERNFALL ONLINE', 'Times New Roman Bold', 10, '#e8c070', shadow='#000'), 'c', 6) if k == 'box_dark' else 0; [put(im, text(s_, 'Times New Roman Bold', 24 if k == 'box_dark' else (19 if i == 0 else 13), '#f0d080', shadow='#000', gradient=['#fff6d8', '#c88828']), 'c', 20 + i * 24) for i, s_ in enumerate(t)]; put(im, text('EXPANSION SET' if k == 'box_dark' else '2 CDs + MAP', 'Tahoma Bold', 8, '#fff', shadow='#000', aa=False), 'c', 184)
        face = np.asarray(im.convert('RGB').resize((132, 205)), float); o = np.zeros((215, 156, 3)) + np.array(rgb('#241f1a')); [o.__setitem__((slice(4, 209), 20 + x), face[:, x] * (1 if x > 3 else 1.3)) for x in range(132)]
        for x in range(16): y0 = int((16 - x) * .45); o[4 + y0:209 - y0, 4 + x] = np.asarray(Image.fromarray(face[:, 2:3].astype(np.uint8)).resize((1, 205 - 2 * y0)), float)[:, 0] * .45
        jpg(Image.fromarray(np.clip(o, 0, 255).astype(np.uint8)), LF + k + '.jpg', 76)
    # the four trades
    def cls(n, back, eye=(1.1, 1.5, 3.1), at=(.1, 1.12, 0), **k):
        r = R3(190, 260, eye, at, 50, ss=3); r.poly([(-6, 0, -6), (6, 0, -6), (6, 0, 4), (-6, 0, 4)], '#4a443c', tex='slab', ts=1.6); person(r, 0, 0, 0, .25, **k.pop('p')); k.get('f') and k['f'](r); r.light((1.6, 2.4, 2.2), k.get('c', '#ffb868'), 1.0, 6, 0); im = r.render(vgrad(8, 8, back, '#0c0a08'), amb='#3a3640', sun=((-.6, .5, .4), '#4a5a80'), fog=('#0c0a08', 4, 9)); im = im.convert('RGBA'); jpg(im, LF + f'c_{n}.jpg', 74); i = im.crop((45, 20, 145, 120)).resize((56, 56), Image.LANCZOS); ImageDraw.Draw(i).rectangle((0, 0, 55, 55), outline=rgb('#a8905c') + (255,)); jpg(i, LF + f'i_{n}.jpg', 78)
    def ffire(r): [r.ball((-.55 + .1 * math.sin(i), 1.15 + i * .1, .75), .13 - i * .018, '#ffb040' if i < 3 else '#ff7020', n=7, emit=1.8, tex='flat') for i in range(5)]; r.light((-.5, 1.4, .8), '#ff8020', 1.5, 4, .6)
    def fdoor(r): r.box((-1.25, 0, -.9), (1.3, 2.5, .14), '#5a3c22', tex='plank', ry=.35); r.ball((-.85, 1.15, -.72), .06, '#c0a040', n=6)
    def fsheep(r): sheep(r, -1.05, 0, -.5, .5, .8)
    def fwin(r): r.box((-1.4, 0, -1.8), (.25, 3, .25), '#4a3a2c'); r.box((1.3, 0, -1.8), (.25, 3, .25), '#4a3a2c'); r.box((0, 2.75, -1.8), (3, .25, .25), '#4a3a2c'); r.box((0, .9, -1.8), (3, .2, .3), '#4a3a2c'); r.light((0, 2, -2.6), '#6080c0', 1.1, 4, 0)
    cls('wick', '#3a2e18', p=dict(body='#e4d8b4', legs='#b8a880', hair='#7a4a20', lantern=1, cloak='#d0c090', walk=.1), f=fsheep); cls('cinder', '#3a1408', p=dict(body='#7a2414', legs='#3a1610', hat='#5a1a10', arm=1.35, cloak='#5a1a10', walk=.2), f=ffire, c='#ffa060'); cls('warden', '#1c2430', p=dict(body='#8a8e9a', legs='#4a4e58', helm='#a4a8b2', shield='#3a5a8a', weapon=('#c8d0e0', 1.0, .5), h=1.95, walk=.1), f=fdoor, c='#ffd0a0'); cls('moth', '#101824', p=dict(body='#33304a', legs='#1e1c28', hood='#33304a', cloak='#262338', weapon=('#b8c0d0', .5, 1.1), walk=.5, arm=.7), f=fwin, c='#a0b0e0')
    # bestiary
    def beast(n, fn, eye=(1.4, 1.3, 3), at=(0, .7, 0), back='#1a1c24', amb='#34343e', lp=(1.6, 2, 2.2), lc='#ffb050', g='#48443c', pw=1.5):
        r = R3(200, 150, eye, at, 50, ss=3); r.ground(lambda x, z: .07 * math.sin(x * 2.3) * math.cos(z * 1.9), 16, 16, g, cz=-3, ts=.8); fn(r); r.light(lp, lc, pw, 7, 0); im = r.render(vgrad(8, 8, '#07080c', back), amb=amb, sun=((-.5, .7, .3), '#3c4860'), fog=(back, 5, 13)); frame(im, '#8a7a5e'); jpg(im, LF + f'm_{n}.jpg', 72)
    beast('gutterling', lambda r: (gutterling(r, 0, 0, 0, .35), r.cyl((.28, .02, .95), .05, .05, .2, '#ffe6a0', n=6, emit=1.5, tex='flat'), r.light((.28, .3, .95), '#ffae4a', .9, 3, .5)), at=(0, .65, 0)); beast('hush', lambda r: hushfig(r, (0, 0, -1.6)), eye=(.5, 1.2, 4), at=(0, 1.5, -1), pw=.45, amb='#16181e', back='#0a0c12'); beast('goose', lambda r: goose(r, -.1, 0, 0, -.5), at=(0, .75, 0), eye=(1, 1.1, 2.9), back='#22262c'); beast('sheep', lambda r: (sheep(r, 0, 0, 0, -.6), sheep(r, -1.6, 0, -1.6, .8, graze=1), sheep(r, 1.5, 0, -2.2, 2.4, graze=1)), at=(0, .6, -.2), g='#3e4a2e'); beast('ram', lambda r: sheep(r, 0, 0, 0, -.7, 1.15, '#a89e88', horns=1), at=(0, .65, 0), g='#3e4a2e', eye=(1.1, 1, 2.6)); beast('widow', lambda r: spider(r, (0, 1.2, -.4)), eye=(1.9, 1.7, 4), at=(0, .9, 0), g='#8a979a', back='#2a343c'); beast('pike', lambda r: (r.ball((0, .9, 0), .28, '#5c6a48', n=9, sy=1) , tube(r, [(-1.1, .85, -.1), (-.5, .92, 0), (.3, .92, .05), (1, .82, .15)], .2, '#5c6a48', n=8), r.cyl((.95, .83, .14), .19, .05, .5, '#6c7a54', n=8, M=rotz(-1.6)), r.poly([(-1.1, .85, -.1), (-1.6, 1.25, -.2), (-1.6, .5, -.2)], '#4c5a3c'), r.poly([(-.5, 1.1, 0), (-.1, 1.1, 0), (-.4, 1.42, 0)], '#4c5a3c'), r.ball((1.05, .9, .3), .035, '#ffe060', n=5, emit=1.2, tex='flat')), at=(0, .85, 0), eye=(.5, 1.1, 2.6), g='#22384a', back='#14222e')
    def warden(r): person(r, 0, 0, -1.2, .2, h=3.4, body='#3c4a4e', legs='#2a3236', helm='#4a5a5e', walk=.1, arm=.9, cloak='#1e2a2e'); c = np.array([1.2, .9, .3]); r.cyl(c, .6, .32, .95, '#9a7a30', n=10); r.cyl(c + [0, .95, 0], .32, .08, .2, '#9a7a30', n=10)
    beast('warden', warden, eye=(1.3, 1.3, 4.6), at=(.3, 1.6, 0), back='#10201f', g='#4a5050'); beast('tallyman', lambda r: (person(r, 0, 0, -.2, .3, h=2.3, body='#2a2a30', legs='#1c1c20', hat='#1a1a1e', skin='#8a8a80', hair='#d0d0c8', arm=1.1, walk=0), r.box((-.1, 1.02, .55), (.5, .04, .36), '#d8ccA8'.lower(), tex='flat'), [r.box((-1.2 + i * .18, .0, -1.5), (.04, .5 + .1 * (i % 3), .04), '#c8c0a8', tex='flat') for i in range(5)]), eye=(1, 1.5, 3.6), at=(0, 1.25, 0), pw=.9, back='#0c0c12'); beast('ringer', lambda r: (person(r, 0, 0, 0, .4, body='#3a5a58', legs='#2a4240', skin='#7a9a90', hair='#1a3a34', walk=.5, arm=1.2), r.cyl((-.45, 1.05, .75), .12, .06, .16, '#b8923c', n=8), [tube(r, [(.1 * i - .3, 1.3, .15), (.12 * i - .35, .9, .25), (.1 * i - .3, .6, .2)], .025, '#2e5a3a') for i in range(6)]), eye=(1, 1.3, 2.9), at=(0, 1.05, 0), back='#0e2024', lc='#70c0b0'); beast('door', lambda r: (r.box((0, 0, -.6), (2.6, 3, .2), '#4a4844', tex='brick', ts=1.4), r.box((0, .02, -.46), (1.1, 2.1, .08), '#2e6a4a', tex='plank'), r.ball((.4, 1, -.38), .06, '#e0c050', n=7), r.box((0, .02, .15), (1.1, .05, .55), '#8a6a3a', tex='stripe'), r.cyl((.95, .0, 0), .17, .22, .36, '#8a4a2a', n=8), r.ball((.95, .6, 0), .28, '#3e7a3a', n=7), [r.ball((.95 + a, .72, b), .08, '#e06070', n=5) for a, b in ((-.15, .18), (.14, .14), (0, .26))], post_lamp(r, -.95, 0, .1, h=1.5, power=.7)), at=(0, 1.05, 0), eye=(.7, 1.5, 3.6), back='#141210'); beast('soot', lambda r: (r.ball((0, .8, 0), .42, '#1a1816', n=8, sy=.8), r.ball((-.5, .78, 0), .32, '#1a1816', n=7), r.ball((.55, 1.05, .1), .24, '#1a1816', n=7), r.box((.82, .95, .12), (.3, .14, .18), '#1a1816'), [r.ball((.68, 1.12, .1 + a), .04, '#ff8020', n=5, emit=1.8, tex='flat') for a in (-.02, .2)], [r.cyl((a, 0, b), .07, .09, .7, '#1a1816', n=5) for a in (-.55, .35) for b in (-.15, .2)], [r.ball((-.8 - i * .22, .9 + i * .2, .05 * (-1) ** i), .2 + i * .04, '#2e2a28', n=6) for i in range(4)]), at=(0, .75, 0), eye=(.9, 1.2, 2.9), back='#1c1210', amb='#4a4048', pw=2)
    # screenshots: big and thumb
    def shot(n, im, r=None, labs=(), h=None):
        for l in labs: label(im, r, l[0], l[1], l[2] if len(l) > 2 else '#a0e0ff', guild=l[3] if len(l) > 3 else None)
        im = hud(im, *h[0], **h[1]) if h else im; jpg(im, LF + f's_{n}.jpg', 62); jpg(im.resize((132, 99), Image.LANCZOS), LF + f't_{n}.jpg', 66)
    im, r = city(); shot(1, im, h=(('Tom', 14, 1, .8, 'Emberwick, High Street', [('[Shout] Trask: CANDLES', O_), ('[Say] Wren: is that all chimneys', W_)]), {})); im, r = saltglass(); shot(2, im, r, [((1.2, 2.1, 7.4), 'Osgood')], (('Osgood', 22, 1, .55, 'Saltglass Harbour', [('The ice does not creak. It rings.', Y_)]), {})); im, r = hollow(); shot(3, im, r, [((.6, 2.1, 7), 'Junie')], (('Junie', 31, .9, .7, 'Low Hollow', [('You have arrived at Low Hollow.', Y_), ('[Say] Mason: Ah. That\'s the one.', W_)]), {})); im, r = battle(); shot(4, im, r, [((-.6, 2.25, 1), 'Halloran', '#a0e0ff', '<QA>'), ((2, 2.35, 2.2), 'Beck', '#a0e0ff', '<QA>'), ((-2.9, 2.05, 3.2), 'Junie', '#a0e0ff', '<QA>'), ((-3.9, 2.05, -2.6), 'Dov', '#a0e0ff', '<QA>'), ((-1, 3.5, -3.2), 'Salt Widow', '#ff6050')], (('Halloran', 38, .62, .5, 'The Salt Flats', [('Beck\'s Flashpan hits Salt Widow for 214.', '#ff9060'), ('[Party] Junie: say please', '#80c0ff')]), {'target': ('Salt Widow', 38, .4, '#cfd8d4')})); im, r = longdark(); shot(5, im, r, [], (('Dov', 50, 1, .33, '?', [('You have passed the last lamp.', Y_), ('It stops when you stop.', '#a0a8c0')]), {})); im, r = belfry(hero=1, dark=1); shot(6, im, r, [((-.5, 4.9, -1.8), 'The Bell Warden', '#ff6050')], (('Halloran', 50, .8, .0, 'The Drowned Belfry', [('The Bell Warden raises the bell.', '#ff8060'), ('Your lantern is out.', Y_)]), {'target': ('Bell Warden', '??', .7, '#4a5a5e')})); im, r = mill(fisher=0); shot(7, im, h=(('Beck', 6, 1, .9, 'Ninefold Mill', [('You see a goose.', Y_)]), {})); im, r = toll(); shot(8, im, r, h=(('Dov', 51, 1, .41, 'The Toll Gate', [('PAY WHAT YOU WOULD MISS.', '#c8c8d8')]), {}))
    # Tallow Road with a milestone
    r = R3(400, 300, (1.2, 1.9, 7), (.2, 1.3, -3), 60); hf = lambda x, z: .15 * math.sin(x + z * .4) + max(0, abs(x - .2) - 2.2) * .22; r.ground(hf, 46, 42, '#3c3a2c', cz=-8, colfn=lambda x, z, y: '#62584a' if abs(x + .9 * math.sin(z * .22)) < 1.25 else '#3a3c2a', ts=.8); r.box((2.3, .1, 2.2), (.75, 1.15, .4), '#8a867c', tex='noise', taper=(.85, .9), ry=-.25)
    for i in range(6): z = .5 - i * 5; post_lamp(r, -2 - .9 * math.sin(z * .22), .1, z, h=2.5, power=.9)
    [r.tree(x, .3, z, 6, seed=i) for i, (x, z) in enumerate([(-6, -2), (6, -5), (7, 1), (-7, -12)])]; person(r, -.3, .0, .8, math.pi, body='#5a3a2a', cloak='#4a2e22', lantern=1, hat='#3a2a20'); im = r.render(NIGHT(400, 300, 15), amb='#2c2a30', sun=((-.3, .8, .5), '#2a3040'), fog=('#141620', 10, 38)); d = ImageDraw.Draw(im); d.fontmode = '1'; x, y, _ = r.proj((2.32, .95, 2.42)); [d.text((x - d.textlength(t, font=font('Times New Roman Bold', 9)) / 2, y + i * 9 - 8), t, font=font('Times New Roman Bold', 9), fill=(36, 32, 28)) for i, t in enumerate(('FIVE', 'MILES', 'MIND', 'YOUR', 'LAMP'))]; shot(9, im, r, [((-.3, 2.3, .8), 'Mr Pell\'s Lodger')], (('Tom', 11, 1, .47, 'The Tallow Road', [('You read the milestone.', Y_)]), {}))
    # the nice door
    r = R3(400, 300, (.4, 1.7, 5.6), (0, 1.5, -1), 58); r.poly([(-4, 0, -2), (4, 0, -2), (4, 0, 7), (-4, 0, 7)], '#5a6064', tex='slab', ts=2); r.poly([(-4, 0, -2), (4, 0, -2), (4, 5, -2), (-4, 5, -2)], '#565c62', tex='brick', ts=2); [r.poly([(s_ * 3, 0, -2), (s_ * 3, 0, 7), (s_ * 3, 5, 7), (s_ * 3, 5, -2)], '#4a5056', tex='brick', ts=2) for s_ in (-1, 1)]; r.box((-1.9, 0, -1.9), (1, 2.1, .1), '#3a3e44', tex='flat'); r.box((1.9, 0, -1.9), (1, 2.1, .1), '#4a3420', tex='plank'); r.box((0, 0, -1.9), (1.15, 2.2, .1), '#2e6a4a', tex='plank'); r.ball((.42, 1.05, -1.78), .06, '#e0c050', n=7); r.box((0, 0, -1.2), (1.3, .05, .7), '#8a6a3a', tex='stripe'); r.cyl((.85, 0, -1.5), .17, .22, .36, '#8a4a2a', n=8); r.ball((.85, .58, -1.5), .28, '#3e7a3a', n=7); [r.ball((.85 + a, .7, -1.5 + b), .08, '#e06070', n=5) for a, b in ((-.15, .18), (.14, .14), (0, .26))]; r.cyl((0, 2.45, -1.75), .1, .13, .24, '#ffe2a0', n=6, emit=1.6, tex='flat'); r.light((0, 2.5, -1.4), '#ffb050', 1.4, 6, .8); person(r, -.6, 0, 1.6, math.pi - .1, body='#8a8e9a', helm='#a4a8b2', legs='#4a4e58', walk=0); person(r, .7, 0, 2.2, math.pi + .1, body='#7a2414', hat='#5a1a10', walk=0)
    im = r.render(vgrad(8, 8, '#08090c', '#08090c'), amb='#2a2e34', sun=((.2, .6, .7), '#2a2e34'), fog=('#08090c', 9, 20)); x, y, _ = r.proj((0, .06, -1.1)); d = ImageDraw.Draw(im); d.fontmode = '1'; d.text((x - 19, y - 5), 'WELCOME', font=font('Tahoma Bold', 8), fill=(40, 26, 14)); shot(10, im, r, [((-.6, 2.1, 1.6), 'Halloran', '#a0e0ff', '<QA>'), ((.7, 2.3, 2.2), 'Beck', '#a0e0ff', '<QA>')], (('Dov', 27, 1, .8, 'The Salt Stairs', [('[Party] Beck: no', '#80c0ff'), ('[Party] Halloran: it\'s got a MAT', '#80c0ff')]), {}))
    # a house past the last lamp
    r = R3(400, 300, (2.6, 2.2, 7.6), (-.6, 1.5, -1.5), 58); hf = lambda x, z: .12 * math.sin(x * 1.1) * math.cos(z * .8); r.ground(hf, 44, 40, '#35342e', cz=-7, ts=.8); house(r, -1.2, 0, -3, 4.6, 4, 2.6, wall='#5a5046', roof='#2c2622', ry=.35, lit=1, rh=1.9); person(r, .5, 0, .3, .5, h=1.5, body='#5a4a5a', legs='#4a3a4a', hair='#c0bcb4', lantern=1, walk=0); person(r, 2, 0, 1.5, math.pi + 1, body='#e0d4b0', hood='#e0d4b0', lantern=1); [r.cyl((-.1 + i * .22, 0, -.35), .08, .08, .26, '#e8e8e4', n=6) for i in range(3)]; im = r.render(vgrad(8, 8, '#020306', '#05060a'), amb='#16181e', sun=((.2, .8, .6), '#14161c'), fog=('#020306', 7, 18)); shot(11, im, r, [((.5, 1.9, .3), 'Old Woman', '#90ff90'), ((2, 2.1, 1.5), 'Junie')], (('Junie', 52, 1, .6, 'House 1', [('Old Woman: Nobody comes out this far.', '#90ff90')]), {}))
    im, r = fountain(rings=2); shot(12, im, r, [], (('Tom', 40, 1, .9, 'Emberwick Square', [('[Say] Wren: what are we waiting for', W_), ('[Say] Beck: nothing, this is it', W_)]), {}))
    # the map
    W, H = 600, 420; n = fbm(W, H, 110, 5, 11); par = np.asarray(ramp(np.clip(n * .9 + .05, 0, 1), '#6a5434', '#8a7248', '#a08858').convert('RGB'), float); yy, xx = np.mgrid[0:H, 0:W]; coast = 430 + 46 * np.sin(yy / 44) + 24 * np.sin(yy / 17 + 1) + (fbm(W, H, 30, 3, 5) - .5) * 30; sea = xx > coast; par[sea] = par[sea] * np.array([.62, .74, .84]); edge = np.abs(xx - coast) < 1.6; par[edge] = (50, 36, 20); dk = np.clip((110 - yy + 30 * np.sin(xx / 60)) / 70, 0, 1)[..., None]; par = par * (1 - dk * .93) + np.array([8, 8, 12]) * dk * .93; v = np.clip(1.15 - ((xx - W / 2) ** 2 / (W * .62) ** 2 + (yy - H / 2) ** 2 / (H * .68) ** 2), .35, 1)[..., None]; im = Image.fromarray(np.clip(par * v, 0, 255).astype(np.uint8)).convert('RGBA'); d = ImageDraw.Draw(im); I = (44, 30, 16, 255)
    road = [(372, 330), (340, 318), (300, 322), (262, 300), (232, 262), (206, 236), (196, 204), (214, 176), (250, 160), (270, 140), (276, 112)]; pts = []
    for a, b in zip(road, road[1:]): L = math.hypot(b[0] - a[0], b[1] - a[1]); pts += [(a[0] + (b[0] - a[0]) * t / L, a[1] + (b[1] - a[1]) * t / L) for t in np.arange(0, L, 7)]
    for i, (x, y) in enumerate(pts): d.ellipse((x - 1.5, y - 1.5, x + 1.5, y + 1.5), fill=I)
    for i in range(5): d.ellipse((276 + i * 9 - 1, 104 - i * 9 - 1, 276 + i * 9 + 1, 104 - i * 9 + 1), fill=(120, 110, 100, 255))
    def hill(x, y, s): d.arc((x - s, y - s * .8, x + s, y + s * .9), 190, 345, fill=I, width=2); d.line((x + s * .2, y - s * .5, x + s * .55, y), fill=I)
    [hill(x, y, s) for x, y, s in ((90, 210, 24), (126, 226, 20), (70, 244, 18), (150, 196, 22), (110, 180, 20), (180, 232, 15), (62, 190, 16), (330, 190, 16), (356, 204, 13))]; [(d.line((x, y, x, y - 9), fill=I), d.ellipse((x - 4, y - 18, x + 4, y - 7), outline=I)) for x, y in ((300, 236), (314, 244), (326, 232), (338, 246), (290, 250), (352, 238), (312, 228), (120, 318), (134, 326), (148, 316), (110, 330))]
    def town(x, y, s=1): [(d.rectangle((x + a, y - h_, x + a + 7 * s, y), outline=I, fill=(196, 168, 110, 255)), d.polygon([(x + a - 1, y - h_), (x + a + 3.5 * s, y - h_ - 6 * s), (x + a + 8 * s, y - h_)], fill=I)) for a, h_ in ((-12 * s, 7), (-4 * s, 11 * s), (5 * s, 8))]; g = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(g).ellipse((x - 26 * s, y - 28 * s, x + 26 * s, y + 20 * s), fill=(255, 190, 80, 90)); im.alpha_composite(g.filter(IF.GaussianBlur(9)))
    town(388, 334, 1.5); town(196, 226, 1.1); town(462, 228, 1.2); d = ImageDraw.Draw(im); d.line((412, 318, 440, 284, 452, 236), fill=I); T_ = lambda t, x, y, s=12, c='#2a1a0c', f='Times New Roman Bold': put(im, text(t, f, s, c), x, y)
    T_('EMBERWICK', 352, 344, 15); T_('LOW HOLLOW', 104, 250, 12); T_('SALTGLASS', 440, 234, 13); T_('Ninefold Mill', 268, 330, 11, f='Georgia Italic'); T_('The Tallow Road', 236, 268, 11, f='Georgia Italic'); T_('The Salt Stairs', 484, 300, 11, f='Georgia Italic'); T_('The Drowned Belfry', 484, 196, 11, f='Georgia Italic'); T_('The Sunken Bell', 398, 372, 10, f='Georgia Italic'); T_('The Hard Sea', 492, 122, 15, '#1c2a36', 'Georgia Italic'); T_('last lamp', 290, 120, 10, '#c8b080', 'Georgia Italic'); T_('THE LONG DARK', 210, 34, 20, '#3c3a44'); T_('61', 196, 196, 9); T_('Little Wake', 128, 292, 10, f='Georgia Italic'); d = ImageDraw.Draw(im)
    [d.rectangle((x - 2, y - 2, x + 2, y + 2), fill=I) for x, y in ((284, 322), (478, 306), (478, 204), (392, 378), (122, 298))]; c = (64, 352); [d.polygon([(c[0] + math.sin(a) * 30, c[1] - math.cos(a) * 30), (c[0] + math.sin(a + .35) * 7, c[1] - math.cos(a + .35) * 7), c], fill=I) for a in (0, math.pi / 2, math.pi, -math.pi / 2)]; d.ellipse((c[0] - 16, c[1] - 16, c[0] + 16, c[1] + 16), outline=I); T_('N', c[0] - 8, c[1] - 54, 12); frame(im := im.convert('RGB'), '#a8905c'); jpg(im, LF + 'lf_map.jpg', 72)
    # big things for the downloads page
    for k, f in (('longdark', longdark), ('emberwick', city), ('saltglass', saltglass)): im, _ = f(1024, 768); im = im.convert('RGBA'); put(im, text('LANTERNFALL', 'Times New Roman Bold', 30, '#e8c070', shadow='#000', gradient=['#fff6d8', '#a87828']), 760, 700); jpg(im, LF + f'wp_{k}.jpg', 56); jpg(im.resize((160, 120), Image.LANCZOS), LF + f'wt_{k}.jpg', 70)
    c = canvas(120, 46); put(c, text('HEARTHLIGHT', 'Times New Roman Bold', 14, '#e8c070'), 2, 2); put(c, text('S T U D I O S', 'Tahoma', 9, '#a89878'), 20, 22); gif(c, LF + 'lf_hearth.gif', colors=16)
JOBS = {'hardreset': hardreset, 'keepers': keepers, 'lanternfall': lanternfall}
if __name__ == '__main__':
    for j in sys.argv[1:] or JOBS: JOBS[j](); print('done', j)
