"""Everything that grows. Drawn leaf by leaf as vectors, reduced to clean pixels."""
from mats import *
from reg import tex, put, Anim
from terrain import GRASS, MOSS, turf, DIRT, DRIP, mossify, dirt
from wood import FOL, PINK, MAG, AZ, PALEL, BARK, BAMG, blossoms, WOOD, canopy
from masonry import DYE, CORAL
import guide

GRN = ramp('#1e3d1c', '#2b5524', '#3c6f2c', '#528a36', '#6ea545', '#92c15d', '#bcd985')
SAGE = ramp('#28423a', '#365849', '#476f58', '#5c886a', '#78a27f', '#9abd9a', '#c1d8bb')
STEM = GRN[1:5]
def done(s, o=.30, l=.10, th=.45): return rim(s.render(th), o, l)
def P(name, fn, *a, **k): put('block/' + name, lambda: fn(*a, **k))

def blades(s, key, n, h, rmp, x=(4, 28), w=(1.5, 2.3), lean=.55, y=32.5, step=2, hs=.55):
    g = rng('bl', key); xs = np.linspace(*x, n) + g.uniform(-.8, .8, n)
    for i in g.permutation(n):
        u = (xs[i] - 16) / 16; H = h * (1 - hs * u * u) * g.uniform(.68, 1.06); k = int(g.integers(0, max(1, len(rmp) - 2)))
        tip = xs[i] + (u * lean + g.uniform(-.22, .22)) * H; mx = xs[i] * .72 + tip * .28
        s.stroke([(xs[i] * .8 + 16 * .2, y), (mx, y - H * .55), (tip, y - H)], 1, 1, rmp[k:k + 3], taper=lambda f, W_=g.uniform(*w): W_ * (1 - f) ** .55 + .45, k=.55)

def grass(key, h, n, rmp=GRASS, **k):
    s = Spr(); blades(s, key, n, h, rmp[:6], **k); return done(s, .22, 0)
P('short_grass', grass, 'sg', 23, 24); P('short_grass_1', grass, 'sg1', 19, 22); P('short_grass_2', grass, 'sg2', 26, 21)
DRYG = ramp('#7a5a35', '#977344', '#b38e57', '#cba96e', '#dfc48b', '#f0dcae')
P('short_dry_grass', grass, 'sdg', 15, 18, DRYG, x=(6, 26), lean=.9); P('tall_dry_grass', grass, 'tdg', 29, 24, DRYG, x=(6, 26), lean=.5)
@lru_cache(None)
def tallgrass(key='tg', rmp=GRASS, h=59, n=38):
    s = Spr(S, 64); blades(s, key, n, h, rmp[:6], y=64.5, w=(2.2, 3.1), lean=.2, hs=.28); return done(s, .22, 0)
P('tall_grass_top', lambda: tallgrass()[:S]); P('tall_grass_bottom', lambda: tallgrass()[S:])
SEAG = ramp('#0f3f2a', '#1a5a35', '#2a7540', '#42914b', '#66ad5c', '#96c97a')
def sway(fn, n=8): return Anim([fn(i / n) for i in range(n)], frametime=3, interpolate=False)
def seagrass(t, h, key, n, H=S, x=(5, 27)):
    s = Spr(S, H); g = rng('sea', key); xs = np.linspace(*x, n) + g.uniform(-1, 1, n)
    for i in g.permutation(n):
        L = h * g.uniform(.6, 1.02); ph = g.uniform(0, 1.2); k = int(g.integers(0, 4)); pts = [(xs[i] + f * f * 3.2 * np.sin(2 * np.pi * (t - f * .55) + ph) + f * (xs[i] - 16) * .12, H + .5 - f * L) for f in (0, .33, .66, 1)]
        s.stroke(pts, 1, 1, SEAG[k:k + 3], taper=lambda f: 2.3 * (1 - f) ** .5 + .5, k=.5)
    return done(s, .25, 0)
P('seagrass', lambda: sway(lambda t: seagrass(t, 26, 'a', 12))); P('tall_seagrass_top', lambda: sway(lambda t: seagrass(t, 58, 'b', 11, 64)[:S])); P('tall_seagrass_bottom', lambda: sway(lambda t: seagrass(t, 58, 'b', 11, 64)[S:]))

def frond(s, x0, y0, x1, y1, rmp, L=5., n=7, bend=0., w=1.7):
    """Fern frond: a rib with paired leaflets that shorten toward the tip."""
    a, b = np.array([x0, y0], float), np.array([x1, y1], float); d = b - a; ln = np.hypot(*d); d /= ln; nr = np.array([-d[1], d[0]]); mid = (a + b) / 2 + nr * bend; C = curve([a, mid, b], 24)
    for i in range(1, n + 1):
        f = i / (n + .6); p = C[int(f * (len(C) - 1))]; q_ = C[min(len(C) - 1, int(f * (len(C) - 1)) + 1)]; t = q_ - p; t = t / max(1e-6, np.hypot(*t)); m = np.array([-t[1], t[0]]); l = L * (1 - f) ** .7 * (.55 + .45 * min(1, f * 3)) + .8
        for sg in (-1, 1): e = p + (m * sg + t * .95) * l * .85; s.leaf(*(p - t * .4), *e, w * 1.25, rmp[1:4] if (m * sg) @ LIGHT < 0 else rmp[2:5], rib=False)
    s.stroke([a, mid, b], 1.15, .9, rmp[-1:] if len(rmp) < 6 else rmp[5:6])
def fern(key, fr, H=S, rmp=GRASS):
    s = Spr(S, H)
    for f in fr: frond(s, *f[:4], rmp, *(f[4:]))
    return done(s, .22, 0)
P('fern', fern, 'f', [(16, 32, 3, 17, 5, 6, 3), (16, 32, 29, 17, 5, 6, -3), (16, 32, 8, 7, 5, 7, 2), (16, 32, 24, 7, 5, 7, -2), (16, 32, 16, 2, 5, 8, 0)])
lf = lru_cache(None)(lambda: fern('lf', [(16, 64, 1, 46, 6, 8, 5, 2.2), (16, 64, 31, 46, 6, 8, -5, 2.2), (16, 62, 1, 28, 6, 12, 7, 2.2), (16, 62, 31, 28, 6, 12, -7, 2.2), (16, 60, 4, 12, 6, 16, 6, 2.2), (16, 60, 28, 12, 6, 16, -6, 2.2), (16, 60, 10, 4, 5.6, 18, 3, 2.2), (16, 60, 23, 5, 5.6, 18, -3, 2.2), (16, 60, 16, 1, 5, 20, 0, 2.2)], 64))
P('large_fern_top', lambda: lf()[:S]); P('large_fern_bottom', lambda: lf()[S:])

def shrub(key, rmp, box, n=(40, 32, 16), L=(4, 6), wd=(2.6, 3.6), rib=True, extra=None, stems=None, H=S):
    """A bush: leaves scattered inside an ellipse, dark inside, lit at the crown."""
    s = Spr(S, H); g = rng('shr', key); cx, cy, rx, ry = box
    if stems is not None:
        for t in np.linspace(-.6, .6, 4): s.stroke([(cx + t * 3, H + .5), (cx + t * rx * .8, cy + ry * .1)], 1.8, .9, stems)
    for lay, c in enumerate(n):
        for _ in range(c):
            a, r = g.uniform(0, 6.28), np.sqrt(g.uniform(0, 1)); x, y = cx + np.cos(a) * rx * r * .82, cy + np.sin(a) * ry * r * .82; ll = g.uniform(*L); d = np.arctan2(np.sin(a) * .9 - .35, np.cos(a)) + g.uniform(-.5, .5); k = min(len(rmp) - 3, lay + int(y < cy) * (lay > 0))
            s.leaf(x - np.cos(d) * ll * .4, y - np.sin(d) * ll * .4, x + np.cos(d) * ll * .6, y + np.sin(d) * ll * .6, g.uniform(*wd), rmp[k:k + 3], rib=(.99 if rib and lay else False), bend=g.uniform(-.3, .3))
    if extra: extra(s, g)
    return done(s, .30, .06)
P('bush', shrub, 'bush', GRASS, (16, 22, 14.5, 9.5), L=(4, 5.5))
FBR = ramp('#33421a', '#4b5c22', '#667a2e', '#86963f', '#a9ae58', '#cfc77c')
P('firefly_bush', lambda: Anim([grass('ffb', 26, 26, FBR, x=(4, 28), lean=.6)], frametime=1) if False else grass('ffb', 26, 26, FBR, x=(4, 28), lean=.6))
@tex('block/firefly_bush_emissive')
def ffe():
    fr = []; g = rng('ffe'); pts = [(g.uniform(3, 29), g.uniform(4, 26), g.uniform(0, 1)) for _ in range(9)]
    for t in range(10):
        s = Spr()
        for x, y, p in pts:
            v = np.sin(2 * np.pi * (t / 10 + p)); xx, yy = x + 1.6 * np.sin(2 * np.pi * (t / 10 + p * 2)), y + 1.2 * np.cos(2 * np.pi * (t / 10 + p))
            if v > -.1: s.blob(xx, yy, .5 + .75 * max(0, v), .5 + .75 * max(0, v), 0, ramp('#c7c23c', '#f1ea6e', '#fffcc9'), amb=.7)
        fr.append(s.render(.3))
    return Anim(fr, frametime=5, interpolate=True)
DEAD = ramp('#4a2e1c', '#6b452a', '#8c6039', '#a97c4d', '#c59a69')
@tex('block/dead_bush')
def dead_bush():
    s = Spr(); g = rng('dead')
    def br(x, y, a, L, w, d):
        x2, y2 = x + np.cos(a) * L, y + np.sin(a) * L; s.stroke([(x, y), ((x + x2) / 2 + g.uniform(-1, 1), (y + y2) / 2), (x2, y2)], w, w * .7, DEAD, k=.5)
        if d:
            for sg in (-1, 1): br(x2, y2, a + sg * g.uniform(.3, .65), L * g.uniform(.6, .8), w * .7, d - 1)
    for a in (-2.35, -1.57, -.8): br(16, 32, a, 9.5, 2.0, 3)
    return done(s, .3, 0)

# ---- flowers ------------------------------------------------------------------------
def stemmed(leaves, head, stem=((16, 32.5), (15.6, 24), (16, 14)), w=1.7, lr=GRN, th=.45):
    s = Spr(); s.stroke(stem, w, w * .8, STEM if lr is GRN else lr[1:5])
    for l in leaves: s.leaf(*l[:4], l[4], lr[1 + (l[5] if len(l) > 5 else 1):][:3], bend=l[6] if len(l) > 6 else 0)
    head(s); return done(s, .34, .10, th)
def petals(s, cx, cy, n, r, rmp, pr=(2.3, 1.7), heart=None, hr=1.7, a0=-1.57, sq=1.):
    for i in sorted(range(n), key=lambda i: np.sin(a0 + i * 6.283 / n)): a = a0 + i * 6.283 / n; s.blob(cx + np.cos(a) * r, cy + np.sin(a) * r * sq, pr[0], pr[1] * (.5 + .5 * sq), a if sq == 1 else 0, rmp, k=.46)
    if heart is not None: s.blob(cx, cy, hr, hr * sq, 0, heart, k=.5)
GLD = ramp('#a85f14', '#dd9422', '#f9c93d', '#ffed8f')
REDF = ramp('#6d0f14', '#9c1a1b', '#c92c25', '#e94f38', '#fb8460'); WHT = ramp('#a9b4c4', '#cfd8de', '#ebefee', '#fffef8')
basal = lambda y=32: [(16, y, 8, y - 9, 3, 0, 1), (16, y, 24, y - 8, 3, 1, -1)]
P('dandelion', lambda: stemmed([(16, 32, 7, 26, 3.2, 0), (16, 32, 25, 26, 3.2, 1), (16, 32, 11, 23, 3, 1)], lambda s: (petals(s, 16, 16.5, 10, 4.2, GLD[0:3], (2.2, 1.4)), petals(s, 16, 16, 8, 2.5, GLD[1:], (1.9, 1.3)), s.blob(16, 15.6, 1.5, 1.3, 0, GLD[2:])), ((16, 32.5), (16, 24), (16, 17))))
def poppy(s):
    s.blob(12.4, 14.6, 4.2, 4.4, .2, REDF[0:4]); s.blob(20, 14.4, 4.2, 4.4, -.2, REDF[0:4]); s.blob(16.2, 12, 4.8, 3.8, 0, REDF[1:]); s.blob(16, 17.3, 5, 3.2, 0, REDF[2:]); s.blob(16.2, 14.6, 1.8, 1.4, 0, ramp('#160c16', '#33202c')); s.blob(15.8, 14.1, .6, .5, 0, GLD[2:])
P('poppy', lambda: stemmed([(16, 31, 8, 27, 3, 0, 1), (16, 30, 23.5, 25, 3, 1, -1)], poppy, ((16, 32.5), (15, 25), (16.2, 16))))
P('allium', lambda: stemmed([(16, 32, 9, 21, 2.4, 0, 1.4), (16, 32, 23, 22, 2.4, 1, -1.4)], lambda s: allium(s), ((16, 32.5), (16, 22), (16, 13))))
def allium(s):
    r = ramp('#5d3a8c', '#7d52b0', '#9f74d0', '#c19ce8', '#e2c9fa'); s.blob(16, 9.4, 6.6, 6.4, 0, r[:4]); g = rng('all')
    for p in poisson(34, 'all'):
        x, y = 16 + (p[0] - .5) * 13, 9.4 + (p[1] - .5) * 12.6
        if np.hypot(x - 16, y - 9.4) < 6.4: s.blob(x, y, 1.05, 1.05, 0, r[2:4] if x + y > 26 else r[3:], amb=.6)
def bluet(s):
    for x, y in ((9, 16), (16, 11), (23, 15), (12, 22), (20, 21), (26, 20)): petals(s, x, y, 4, 1.9, WHT, (1.6, 1.3), GLD[1:], 1.05, .78)
P('azure_bluet', lambda: stemmed([(16, 32, 6, 25, 2.6, 0), (16, 32, 26, 25, 2.6, 1), (16, 32, 12, 24, 2.4, 1), (16, 32, 21, 24, 2.4, 0)], lambda s: ([s.stroke([(16, 32), ((16 + x) / 2, 26), (x, y)], 1.1, .9, STEM) for x, y in ((9, 16), (16, 11), (23, 15), (26, 20))], bluet(s))))
def orchid(s):
    r = ramp('#0e5a93', '#1a80bd', '#33a8dc', '#79d3f2', '#d3f5ff')
    for x, y, k in ((9, 13, 1), (17, 7.5, 1.12), (24.5, 12.5, 1), (13, 19, .85)): petals(s, x, y, 5, 2.4 * k, r, (2.1 * k, 1.5 * k), ramp('#f5e08a', '#fff8d0'), 1.1)
P('blue_orchid', lambda: stemmed([(16, 32, 5, 27, 3.4, 0, 1), (16, 32, 27, 27, 3.4, 1, -1)], lambda s: ([s.stroke([(16, 32), (16.5, 22), (x, y)], 1.4, 1, STEM) for x, y in ((9, 13), (17, 8), (24.5, 12.5), (13, 19))], orchid(s))))
def corn(s):
    r = ramp('#22307f', '#3349b0', '#4b69d8', '#7898f2', '#b9ccff')
    for a in np.linspace(-2.9, -.25, 8): s.leaf(16, 14, 16 + np.cos(a) * 7.4, 13 + np.sin(a) * 7, 3, r[1:] if np.cos(a) < .3 else r[0:4], rib=False, belly=.75)
    petals(s, 16, 11.6, 6, 2, r[2:], (1.5, 1), ramp('#5a2b86', '#8a4fc0'), 1.2); s.blob(16, 15.4, 2, 1.8, 0, STEM)
P('cornflower', lambda: stemmed([(16, 30, 9, 18, 2.4, 0, 1), (16, 27, 22, 17, 2.4, 1, -1)], corn))
def lotv(s):
    s.stroke([(17, 32), (15, 20), (13, 9), (8, 6)], 1.4, 1, STEM)
    for x, y in ((7.5, 9), (11.5, 11.4), (9, 15.4), (13, 17.4), (11, 21.6)): s.blob(x, y, 2.1, 2.3, 0, WHT, k=.5); s.blob(x - 1, y + 1.9, .7, .6, 0, WHT[2:]); s.blob(x + 1, y + 1.9, .7, .6, 0, WHT[1:3])
P('lily_of_the_valley', lambda: stemmed([(18, 32, 29, 10, 6, 1, -2), (17, 32, 21, 7, 5.4, 0, -1.5)], lotv, ((18, 32.5), (18, 30), (18, 28))))
P('oxeye_daisy', lambda: stemmed([(16, 32, 9, 24, 3, 0, 1), (16, 29, 23, 22, 2.8, 1, -1)], lambda s: petals(s, 16, 11, 12, 5.2, WHT, (2.7, 1.25), GLD, 2.7)))
def tulip(r):
    def f(s): s.leaf(16, 15.5, 11.2, 4.5, 5, r[0:3], rib=False, bend=-1); s.leaf(16, 15.5, 20.8, 4.5, 5, r[0:3], rib=False, bend=1); s.blob(16, 11.4, 4.4, 4.4, 0, r[1:4]); s.leaf(16, 15.8, 16, 3.2, 6, r[2:5], rib=.62)
    return lambda: stemmed([(16, 32, 6.5, 12, 4.6, 0, 3), (16, 32, 25, 14, 4.6, 1, -3), (16, 32, 20.5, 19, 3.6, 2, -1)], f, ((16, 32.5), (16, 22), (16, 14)), 2)
P('red_tulip', tulip(REDF)); P('orange_tulip', tulip(ramp('#9a3f0e', '#c96015', '#ee8424', '#fcae4c', '#ffd993'))); P('pink_tulip', tulip(ramp('#a34a7d', '#cc72a0', '#e99cbf', '#f9c5d9', '#fff0f4'))); P('white_tulip', tulip(ramp('#93a5a0', '#bccac2', '#dfe6dd', '#f4f6ec', '#fffff8')))
def wrose(s):
    r = ramp('#0b0910', '#17131c', '#26202b', '#3a323d', '#574c56'); s.blob(16, 10, 5.4, 5, 0, r[:4])
    for a, q_ in ((2.6, 3), (.4, 3), (1.5, 3), (-1.5, 2.6)): s.blob(16 + np.cos(a) * q_, 10 + np.sin(a) * q_ * .8, 2.8, 2.2, a, r[1:])
    s.blob(16, 9.6, 1.7, 1.4, 0, r[:2]); s.blob(15.4, 9, .7, .5, 0, r[4:])
W_ = ramp('#14130f', '#23221a', '#353426', '#4a4834', '#636046'); P('wither_rose', lambda: stemmed([(16, 28, 8, 22, 3.4, 0, 1), (16, 25, 24, 19, 3.4, 1, -1), (16, 31, 23, 28, 3, 0)], wrose, lr=W_))
TFL = ramp('#123f38', '#1a5a4c', '#257562', '#3b947a', '#66b896')
def torch(k):
    s = Spr(); g = rng('tf'); base = {0: 9, 1: 14, 2: 15}[k]
    for x, y, w in ((-1, -.5, 3), (1, -.5, 3), (-.75, -.85, 3), (.75, -.85, 3), (-.35, -1, 3), (.35, -1, 3)): s.leaf(16, 32, 16 + x * base * .95, 32 + y * base, w, TFL[int(x > 0):][:4], bend=x * 1.5)
    if k:
        for sg in (-1, 1): s.stroke([(16, 29), (16 + sg * 8, 23), (16 + sg * 14, 17 if k == 2 else 21)], 1.4, 1, ramp('#4e1f5e', '#7a3390', '#a85bbd'))
        s.stroke([(16, 31), (16, 14 if k == 2 else 20)], 2.4, 2.2, TFL)
    if k == 1: s.leaf(16, 24, 16, 13, 6, ramp('#a08a22', '#d5c23e', '#f7ee86'), rib=.99)
    if k == 2:
        f = ramp('#a82b1c', '#dd5524', '#f98f32', '#ffc74e', '#fff1a0'); s.leaf(16, 18, 10.5, 8, 5, f[:3], bend=-1); s.leaf(16, 18, 21.5, 7, 5, f[:3], bend=1); s.leaf(16, 19, 16.6, .6, 7.4, f[1:4], bend=1); s.leaf(16, 18, 16.2, 5, 4, f[3:], rib=False)
    return done(s)
P('torchflower', torch, 2); P('torchflower_crop_stage0', torch, 0); P('torchflower_crop_stage1', torch, 1)
GH = ramp('#3e3a42', '#5b555e', '#7c757c', '#a19a9e', '#c9c3c2', '#efeae6')
def eye(op):
    def f(s):
        if op:
            for a, l in ((-2.75, 9.5), (-2.2, 9.5), (-.95, 9.5), (-.4, 9.5), (-1.57, 8)): s.leaf(16, 14, 16 + np.cos(a) * l, 14 + np.sin(a) * l * .8, 4, GH[2:] if a < -1.5 else GH[1:5], rib=False)
            s.blob(16, 13.6, 3, 2.3, 0, GH[:2]); s.blob(16, 13.2, 2, 1.3, 0, ramp('#b8480e', '#f58a22', '#ffd07a'))
        else: s.blob(16, 10.6, 5, 5, 0, GH[:5]); s.leaf(16, 16, 12, 4.4, 4, GH[1:4], bend=-1); s.leaf(16, 16, 20, 4.4, 4, GH[:3], bend=1); s.leaf(16, 16, 16, 3.4, 4.4, GH[2:5])
    return f
P('open_eyeblossom', lambda: stemmed([(16, 32, 8, 25, 3, 0, 1), (16, 32, 24, 25, 3, 1, -1)], eye(1), lr=GH)); P('closed_eyeblossom', lambda: stemmed([(16, 32, 8, 25, 3, 0, 1), (16, 32, 24, 25, 3, 1, -1)], eye(0), lr=GH))
@tex('block/open_eyeblossom_emissive')
def oee(): s = Spr(); s.blob(16, 13.2, 2, 1.3, 0, ramp('#e0641a', '#ffa030', '#ffe49a'), amb=.65); return s.render()

def two(fn):
    f = lru_cache(None)(fn); return (lambda: f()[:S]), (lambda: f()[S:])
def lilac():
    s = Spr(S, 64); g = rng('lil'); r = ramp('#7b4a92', '#a070b4', '#c096d0', '#dcbce5', '#f6e6f8')
    for x, y in ((8, 30), (24, 26), (16, 12), (10, 16), (23, 12), (16, 34)): s.stroke([(16, 64.5), (16, 46), (x, y)], 1.8, 1.1, BARK['oak'][2:6])
    for _ in range(46): x, y = g.uniform(3, 29), g.uniform(18, 62); a = g.uniform(0, 6.28); s.leaf(x, y, x + np.cos(a) * 5.5, y + np.sin(a) * 5.5, 3.2, GRN[int(g.integers(0, 3)):][:3])
    for x, y, h in ((8, 27, 13), (24, 23, 13), (16, 10, 9), (9, 11, 10), (23, 9, 9), (15, 38, 12), (26, 42, 10), (5, 44, 9)):
        for i in range(26): f = g.random(); s.blob(x + g.uniform(-1, 1) * (3.4 * (1 - f * .75)), y + h * .45 - f * h, 1.25, 1.15, 0, r[int(g.integers(0, 2)) + int(f > .35):][:3], k=.5)
    return done(s)
def roses():
    s = Spr(S, 64); g = rng('ros')
    for x in (6, 12, 19, 26): s.stroke([(16, 64.5), (x, 44), (x + g.uniform(-2, 2), 10)], 1.6, 1.1, STEM)
    for _ in range(74): x, y = g.uniform(3, 29), 12 + 50 * g.random() ** .7; a = g.uniform(0, 6.28); s.leaf(x, y, x + np.cos(a) * 5, y + np.sin(a) * 5, 3, GRN[int(g.integers(0, 3)):][:3])
    for x, y, q_ in ((7, 8, 3.6), (19, 5, 3.2), (26, 13, 3.8), (13, 17, 4), (6, 27, 3.8), (22, 25, 4.2), (14, 34, 3.8), (27, 37, 3.6), (7, 42, 4), (19, 46, 4), (28, 52, 3.4)):
        s.blob(x, y, q_, q_ * .95, 0, REDF[:4]); s.blob(x - .3, y - .4, q_ * .66, q_ * .58, 0, REDF[1:]); s.ring(x - .2, y - .3, q_ * .26, q_ * .42, REDF[:2]); s.blob(x - .6, y - .8, .6, .5, 0, REDF[4:])
    return done(s)
def peony():
    s = Spr(S, 64); g = rng('peo'); r = ramp('#a85c9a', '#c985b8', '#e4add3', '#f5d0e6', '#fff0f7')
    for x in (8, 16, 24): s.stroke([(16, 64.5), (x, 40), (x, 12)], 1.7, 1.2, STEM)
    for _ in range(86): x, y = g.uniform(3, 29), 14 + 49 * g.random() ** .7; a = g.uniform(0, 6.28); s.leaf(x, y, x + np.cos(a) * 6, y + np.sin(a) * 6, 3, SAGE[int(g.integers(0, 3)):][:3])
    for x, y, q_ in ((8, 12, 5), (24, 9, 4.8), (16, 24, 5), (6, 35, 4.6), (26, 31, 5), (15, 46, 4.8), (27, 51, 4)):
        for a in np.linspace(0, 6.28, 7)[:-1]: s.blob(x + np.cos(a) * q_ * .5, y + np.sin(a) * q_ * .45, q_ * .58, q_ * .5, a, r[0:4] if np.sin(a) > 0 else r[1:])
        s.blob(x, y, q_ * .42, q_ * .38, 0, r[2:]); s.blob(x, y, .8, .7, 0, GLD[1:])
    return done(s)
for nm, f in (('lilac', lilac), ('rose_bush', roses), ('peony', peony)): t, b = two(f); put(f'block/{nm}_top', t); put(f'block/{nm}_bottom', b)
@lru_cache(None)
def sunstem():
    s = Spr(S, 64); s.stroke([(16, 64.5), (15, 44), (17, 28), (16, 18)], 3, 2.4, GRN[1:6])
    for x0, y0, x1, y1 in ((16, 58, 4, 48), (16, 52, 28, 42), (15, 44, 3, 34), (16, 38, 29, 29), (16, 30, 6, 23)): s.leaf(x0, y0, x1, y1, 7.5, GRN[1:5] if x1 > 16 else GRN[2:6], bend=1.2)
    return done(s)
P('sunflower_top', lambda: sunstem()[:S]); P('sunflower_bottom', lambda: sunstem()[S:])
@tex('block/sunflower_front')
def sunf():
    s = Spr(); r = ramp('#c47a14', '#eaa522', '#fccb3a', '#ffe873'); petals(s, 16, 16, 14, 8.8, r[:3], (4, 1.9)); petals(s, 16, 16, 14, 7.6, r[1:], (3.6, 1.6), a0=-1.35); s.blob(16, 16, 5.8, 5.8, 0, ramp('#3f2314', '#5e371c', '#7e4e26', '#a06a35')); g = rng('sun')
    for i in range(34): a = i * 2.39996; q_ = .92 * np.sqrt(i); s.blob(16 + np.cos(a) * q_, 16 + np.sin(a) * q_, .55, .55, 0, ramp('#c08a3c', '#e8bc62')) if i % 2 else None
    return done(s)
@tex('block/sunflower_back')
def sunb(): s = Spr(); petals(s, 16, 16, 14, 8.4, ramp('#a8690f', '#d08f1c', '#e8b12e'), (4, 1.9)); petals(s, 16, 16, 9, 4.6, GRN[1:5], (3.6, 2)); s.blob(16, 16, 3.4, 3.4, 0, GRN[2:6]); return done(s)

# ---- saplings ----------------------------------------------------------------------------
def sapling(sp, rmp, box, trunk, **k):
    def f():
        s = Spr(); tr = BARK[sp][2:6]; cx, cy, rx, ry = box
        for t in trunk: s.stroke(t, 2.3, 1.1, tr)
        g = rng('sap', sp)
        for lay, c in enumerate(k.get('n', (20, 18, 10))):
            for _ in range(c):
                a, r = g.uniform(0, 6.28), np.sqrt(g.uniform(0, 1)); x, y = cx + np.cos(a) * rx * r * .85, cy + np.sin(a) * ry * r * .85; L = g.uniform(*k.get('L', (4.4, 6))); d = g.uniform(0, 6.28) if not k.get('droop') else 1.57 + g.normal(0, .5); q_ = min(len(rmp) - 3, lay + (y < cy)); s.leaf(x - np.cos(d) * L / 2, y - np.sin(d) * L / 2, x + np.cos(d) * L / 2, y + np.sin(d) * L / 2, k.get('w', 3.1), rmp[q_:q_ + 3], rib=False)
        if k.get('extra'): k['extra'](s, g)
        return done(s)
    put(f'block/{sp}_sapling', f)
T1 = [[(16, 32.5), (16, 14)], [(16, 26), (9, 18)], [(16, 23), (23, 15)]]
sapling('oak', ramp('#24421a', '#345a20', '#497428', '#619034', '#82ac49', '#abc86a'), (16, 12.5, 12.5, 11), T1); sapling('birch', ramp('#3f5c2a', '#567837', '#719548', '#90b05d', '#b2cb7d', '#d5e3a6'), (16, 13, 9.5, 12), [[(16, 32.5), (16, 8)]], L=(3.4, 4.6), w=2.6, n=(24, 22, 14))
sapling('jungle', ramp('#16361a', '#205022', '#2f6c2b', '#458838', '#66a54d', '#91c26d'), (16, 11, 10, 10), [[(16, 32.5), (16.5, 20), (16, 8)]], L=(6, 8.5), w=3.6, n=(14, 13, 8)); sapling('acacia', ramp('#4a4e1c', '#636826', '#7f8332', '#9c9d43', '#b9b65b', '#d6d07f'), (16, 9.5, 14, 6.5), [[(16, 32.5), (15, 24), (8, 12)], [(15.4, 26), (22, 18), (25, 10)]], L=(3, 4.4), w=2, n=(30, 26, 14))
sapling('dark_oak', ramp('#152a14', '#1f3d1a', '#2c5322', '#3e6b2c', '#58863c', '#7ba256'), (16, 11, 13, 10), [[(16, 32.5), (16, 14)], [(17, 32), (18, 20)], [(16, 24), (7, 15)], [(16, 24), (25, 15)]], L=(5, 6.5), w=4)
sapling('cherry', PINK, (16, 11, 13, 10), [[(16, 32.5), (15, 22), (18, 14)], [(15.5, 25), (7, 15)], [(16, 22), (25, 14)]], n=(22, 14, 0), L=(3.4, 4.6), extra=lambda s, g: blossoms(s, g, [(8, 9), (16, 5), (24, 9), (12, 14), (20, 14), (27, 15), (5, 15)], PINK, 2.6)); sapling('pale_oak', PALEL, (16, 11.5, 11.5, 10.5), T1, droop=True, L=(5, 7), w=2.6)
@tex('block/spruce_sapling')
def sprs():
    s = Spr(); r = ramp('#122b20', '#1c3f2c', '#2a5539', '#3d6d48', '#58885d', '#7da67c'); s.stroke([(16, 32.5), (16, 6)], 2.2, 1, BARK['spruce'][2:6])
    for y, w in ((28, 11), (23.5, 10), (19, 8.4), (14.5, 6.6), (10, 4.8), (6, 3)):
        for f in (1, .62, .28):
            for sg in (-1, 1): s.leaf(16, y - 3.6, 16 + sg * w * f, y + 1.4 * f + .6, 3, r[(1 if sg > 0 else 2) + (f < .5):][:3], rib=False, bend=sg * -.6)
    s.leaf(16, 8, 16, 1, 2.6, r[3:]); return done(s)

# ---- crops ---------------------------------------------------------------------------------
def wheat(k):
    s = Spr(); g = rng('wh'); t = k / 7; h = 4 + 24 * min(1, (k + .3) / 6.6); base = [mix(GRN[i + 1], c, np.clip((t - .55) / .45, 0, 1)) for i, c in enumerate(('#7a5516', '#a87a22', '#cfa038', '#ecc75c', '#fbe695'))]; r = np.array(base)
    for j, x in enumerate((2.5, 6, 9.5, 13, 17, 20.5, 24, 28, 30.5)):
        x += g.uniform(-.7, .7); H = h * g.uniform(.82, 1.04); l = g.uniform(-1.6, 1.6); s.stroke([(x, 32.5), (x + l * .3, 32 - H * .55), (x + l, 32 - H)], 1.35, 1, r[1:4])
        if k > 0: s.leaf(x, 32 - H * .3, x + (3.6 if j % 2 else -3.6), 32 - H * .62, 1.7, r[1:4], rib=False, bend=.7); s.leaf(x, 32 - H * .1, x - (3 if j % 2 else -3), 32 - H * .38, 1.7, r[0:3], rib=False)
        if k >= 5 and j % 2 == 0 or k == 7:
            for q_ in range(5):
                for sg in (-1, 1): s.leaf(x + l + sg * .2, 32 - H + 4.6 - q_ * 1.5, x + l + sg * 1.9, 32 - H + 2.6 - q_ * 1.5, 1.5, r[2:5] if sg < 0 else r[1:4], rib=False)
            s.stroke([(x + l, 32 - H - 2.4), (x + l + g.uniform(-1, 1), 32 - H - 5)], .7, .5, r[4:])
    return done(s, .28, .05)
for k in range(8): P(f'wheat_stage{k}', wheat, k)
CARL = ramp('#1c4a1e', '#2a6628', '#3d8433', '#5ba345', '#86c263')
CARL_ = [np.vstack([CARL[:1], CARL[0:5]]), np.vstack([CARL[:1], CARL[:1], CARL[0:4]])]
def carrots(k):
    s = Spr(); g = rng('car'); h = (5, 9, 15, 21)[k]
    for x in (5, 12, 20, 27):
        if k == 3: s.poly([(x - 2.6, 28), (x + 2.6, 28), (x + 1.6, 33), (x - 1.6, 33)], ramp('#a8480c', '#dd7016', '#f7962c', '#ffc163'), bevel=1.2)
        for a in np.linspace(-.85, .85, 3 + k): e = (x + np.sin(a) * h * .55, 30.5 - np.cos(a) * h * g.uniform(.8, 1.05)); frond(s, x, 30.5, *e, CARL_[int(abs(a) > .5)], 1.4 + .5 * k, 3 + k, 0, 1.3)
    return done(s, .3, 0)
for k in range(4): P(f'carrots_stage{k}', carrots, k)
def potatoes(k):
    s = Spr(); g = rng('pot'); h = (6, 10, 15, 21)[k]; r = ramp('#27481f', '#386229', '#4d7e35', '#699a47', '#8fb866')
    for x in (6, 13, 20, 27):
        s.stroke([(x, 32), (x + 1, 32 - h * .8)], 1.4, 1, r[:3])
        for i in range(3 + k * 2): f = (i + 1) / (3 + k * 2); sg = 1 if i % 2 else -1; s.leaf(x + f, 32 - h * f * .8, x + sg * 4.2, 31 - h * f, 3, r[(i % 2):][:3])
        if k == 3: petals(s, x + 1, 31 - h, 5, 1.2, WHT, (1.1, .9), GLD[2:], .7); s.blob(x - 1.5, 31.4, 2.2, 1.5, 0, ramp('#8a6430', '#b98c4a', '#ddb873'))
    return done(s, .3, 0)
for k in range(4): P(f'potatoes_stage{k}', potatoes, k)
def beets(k):
    s = Spr(); g = rng('bee'); h = (5, 9, 15, 19)[k]; rs = ramp('#6d1530', '#9a2442', '#c14560')
    for x in (5, 12, 20, 27):
        if k == 3: s.blob(x, 31, 3, 3, 0, ramp('#4e0f1c', '#7c1a2a', '#a62c3a', '#cd5557'))
        for a in np.linspace(-.8, .8, 2 + k): e = (x + np.sin(a) * h * .6, 30 - np.cos(a) * h); m = (x + np.sin(a) * h * .3, 30 - np.cos(a) * h * .5); s.stroke([(x, 30.5), m], 1.2, 1, rs); s.leaf(*m, *e, 2.2 + .7 * k, GRN[1 + (a < 0):][:4], rib=False); s.stroke([m, (m[0] * .3 + e[0] * .7, m[1] * .3 + e[1] * .7)], .6, .5, rs[1:])
    return done(s, .3, 0)
for k in range(4): P(f'beetroots_stage{k}', beets, k)
NW = ramp('#3e0a10', '#5f1016', '#83181c', '#a82a26', '#cd4a38', '#e97d5c')
def wart(k):
    s = Spr(); r = (3.0, 4.2, 4.8)[k]; h = (6, 13, 20)[k]
    for x, f in ((7, .85), (24, 1), (15.5, .62), (29, .5), (2.5, .45)):
        if k == 0 and f < .6: continue
        s.stroke([(x, 32.5), (x + .6, 32 - h * f)], 3, 2.4, NW[:4]); s.blob(x + .6, 32 - h * f, r * (.6 + .4 * f), r * (.55 + .35 * f), 0, NW, k=.55); s.blob(x - .8, 30.8 - h * f, .8, .6, 0, NW[5:])
    return done(s)
for k in range(3): P(f'nether_wart_stage{k}', wart, k)
def berry(k):
    def ex(s, g):
        for x, y in {2: ((9, 13), (22, 10), (15, 21), (25, 21)), 3: ((9, 11), (21, 8), (14, 17), (25, 17), (7, 22), (19, 24))}.get(k, ()): s.blob(x, y, 2, 2, 0, REDF); s.blob(x + 2.6, y + 1.6, 1.6, 1.6, 0, REDF[:4])
    return shrub('swb', SAGE, (16, 25, 9.5, 7) if k == 0 else (16, 18, 14.5, 13.5), n=(20, 16, 8) if k == 0 else (34, 30, 16), L=(4, 5.5), extra=ex, stems=BARK['oak'][2:5])
for k in range(4): P(f'sweet_berry_bush_stage{k}', berry, k)

# ---- mushrooms, nether flora ---------------------------------------------------------------
def shroom(cap, stem, x, y, w, h, spots=None, sh='dome'):
    s = Spr(); s.stroke([(x, 32.5), (x - .3, y + 2)], 4, 3.2, stem); s.blob(x, y + h * .55, w * .92, h * .45, 0, cap[:2]); s.blob(x, y, w, h, 0, cap, k=.5, clip=s.y < y + h * .5); 
    if spots is not None:
        for a, b, q_ in spots: s.blob(x + a, y + b, q_, q_ * .8, 0, ramp('#e2cbb8', '#fff5e6'))
    return done(s)
P('red_mushroom', shroom, ramp('#7a1217', '#a51f1f', '#cc3329', '#e85a40', '#fa9272'), ramp('#a9977f', '#cdbd9f', '#eadfc4', '#fbf6e4'), 16, 20, 8.6, 6.8, ((-4.6, .6, 1.5), (0, -3.4, 1.7), (4.6, -.4, 1.5), (.6, 1.2, 1.1))); P('brown_mushroom', shroom, ramp('#543526', '#724a35', '#926248', '#af7f61', '#cda184'), ramp('#9d8a72', '#c0ad91', '#ddceb2', '#f2e9d3'), 16, 20, 9, 5)
def fungus(cap, stem, spots, y=13):
    s = Spr(); s.stroke([(16, 32.5), (15, 24), (16, y + 3)], 4, 3.2, stem); s.blob(16, y + 4.5, 10.5, 3, 0, cap[:2]); s.blob(16, y + 1.4, 10.5, 5, 0, cap[1:5], k=.5); s.blob(16.6, y - 3.2, 6.4, 4.4, 0, cap[2:], k=.5)
    for a, b, q_ in spots: s.blob(16 + a, y + b, q_, q_ * .85, 0, ramp('#e2641a', '#ffa43c', '#ffe08a'))
    return done(s)
P('crimson_fungus', fungus, ramp('#4e0a10', '#7a1218', '#a82320', '#cf4230', '#ee7650'), BARK['crimson'][2:6], ((-7, 1.6, 1.3), (6, 2.4, 1.5), (-1, -4.4, 1.6), (3.6, -2, 1))); P('warped_fungus', fungus, ramp('#0b4246', '#12625f', '#1b8a7c', '#35b096', '#79dcb8'), BARK['warped'][2:6], ((-6, 2, 1.5), (7, 1.4, 1.3), (1, -4, 1.4), (-3, -1.6, .9)))
P('nether_sprouts', grass, 'nsp', 12, 17, ramp('#0c4a4c', '#13685f', '#1f8c7a', '#3bb096', '#7bd7b8'), lean=.3)
def nroots(key, r, n, h, x=(5, 27), tips=None):
    s = Spr(); g = rng(key)
    for x0 in np.linspace(*x, n):
        x0 += g.uniform(-1, 1); H = h * g.uniform(.55, 1.05); pts = [(x0 * .6 + 6.4, 32.5), (x0 + g.uniform(-2, 2), 32 - H * .5), (x0 + g.uniform(-2.4, 2.4), 32 - H)]; s.stroke(pts, 2, 1.1, r[int(g.integers(0, 2)):][:4], k=.5)
        if tips is not None and g.random() < .55: s.blob(pts[2][0], pts[2][1], 2.2, 2, 0, tips)
        elif tips is None: s.stroke([pts[1], (pts[1][0] + g.choice([-3.4, 3.4]), pts[1][1] - 5)], 1.2, .8, r[2:])
    return done(s)
CRR = ramp('#4c0616', '#74091e', '#9f1428', '#cb2c36', '#ee5c50'); WRR = ramp('#0b4b4c', '#11685f', '#1a8c7b', '#33b39b', '#74dcba')
P('crimson_roots', nroots, 'cr', CRR, 11, 25, (2, 30)); P('crimson_roots_pot', nroots, 'crp', CRR, 7, 25, (8, 24)); P('warped_roots', nroots, 'wr', WRR, 9, 26, (3, 29), WRR[1:]); P('warped_roots_pot', nroots, 'wrp', WRR, 6, 26, (8, 24), WRR[1:])
def hang(key, r, tip, n=3, up=False, bud=None, H=64):
    """Nether vines, drawn as one continuous 32x64 strip so segments join."""
    s = Spr(S, H); g = rng(key)
    for i, x0 in enumerate(np.linspace(8, 24, n) if n > 1 else [16]):
        L = H * g.uniform(.82, 1.) if tip else H + 4; ph = g.uniform(0, 6); pts = [(x0 + 3 * np.sin(f * 9.42 * (1 if n > 1 else 1) + ph), f * L) for f in np.linspace(0, 1, 9)]
        s.stroke(pts, 4 if n == 1 else 3.2, 2 if tip else (4 if n == 1 else 3.2), r, k=.55, n=64)
        for q_ in range(3, len(pts) - 1, 2):
            a = pts[q_]; sg = 1 if q_ % 4 == 1 else -1; s.leaf(a[0], a[1], a[0] + sg * 5, a[1] + 3.4, 3, r[2:])
            if bud is not None: s.blob(a[0] - sg * 2, a[1] + 1, 1.5, 1.5, 0, bud)
    im = done(s); return im[::-1] if up else im
wv = lru_cache(None)(lambda: hang('wev', NW, True, 3, bud=ramp('#d8501a', '#ff9a3a', '#ffe08a'))); wvp = lambda: loopv('wevp', NW, 3, ramp('#d8501a', '#ff9a3a', '#ffe08a')); tvp = lambda: loopv('twvp', WRR, 1, None)
def loopv(key, r, n, bud):
    s = Spr(wrap=True); g = rng(key)
    for x0 in (np.linspace(7, 25, n) if n > 1 else [16]):
        ph = g.uniform(0, 6.28); pts = [(x0 + 2.8 * np.sin(f * 6.283 + ph), f * 32) for f in np.linspace(-.12, 1.12, 9)]; s.stroke(pts, 4.4 if n == 1 else 3.2, None, r, k=.55, n=48)
        for q_ in (2, 4, 6): a = pts[q_]; sg = 1 if q_ == 4 else -1; s.leaf(a[0], a[1], a[0] + sg * 5, a[1] + 3.2, 3, r[2:]); s.blob(a[0] - sg * 2, a[1] + 2, 1.5, 1.5, 0, bud) if bud is not None else None
    return done(s)
P('weeping_vines', lambda: wv()[20:52] if False else tipcut('wevp', NW, 3, ramp('#d8501a', '#ff9a3a', '#ffe08a'))); P('weeping_vines_plant', wvp); P('twisting_vines_plant', lambda: tvp()[::-1]); P('twisting_vines', lambda: tipcut('twvp', WRR, 1, None)[::-1])
def tipcut(key, r, n, bud):
    s = Spr(); g = rng(key)
    for x0 in (np.linspace(7, 25, n) if n > 1 else [16]):
        ph = g.uniform(0, 6.28); L = g.uniform(.66, .92); pts = [(x0 + 2.8 * np.sin(f * L * 6.283 + ph), f * 32 * L) for f in np.linspace(0, 1, 7)]; s.stroke(pts, 4.2 if n == 1 else 3.2, 1.2, r, k=.55, n=48)
        for q_ in (2, 4): a = pts[q_]; sg = 1 if q_ == 4 else -1; s.leaf(a[0], a[1], a[0] + sg * 4.4, a[1] + 3, 2.6, r[2:])
        if bud is not None: s.blob(*pts[-1], 1.6, 1.8, 0, bud)
    return done(s)

# ---- climbing, hanging, carpets --------------------------------------------------------------
@tex('block/vine')
def vine():
    s = Spr(wrap=True); g = rng('vine')
    for x0 in (5, 13, 21, 28): s.stroke([(x0 + 1.8 * np.sin(f * 6.283 + x0), f * 32) for f in np.linspace(-.1, 1.1, 8)], 1.3, None, FOL[1:4])
    for x0 in (5, 13, 21, 28):
        for y in np.arange(2, 32, 5.4): sg = g.choice([-1, 1]); y += g.uniform(-1, 1); a = 1.57 - sg * g.uniform(.5, 1.1); L = g.uniform(5, 6.6); s.leaf(x0, y, x0 + np.cos(a) * L, y + np.sin(a) * L, 4, FOL[int(g.integers(1, 4)):][:3])
    return done(s, .25, 0, .5)
def cavev(lit, tip):
    s = Spr(wrap=not tip); g = rng('cv', tip); r = ramp('#33431a', '#4a5e22', '#657c2c', '#849a3c', '#a8b858'); xs = (8, 17, 25)
    for i, x0 in enumerate(xs):
        L = 32 if not tip else (30, 24, 28)[i]; s.stroke([(x0 + 1.6 * np.sin(f * 6.283 + i * 2), f * L) for f in np.linspace(-.1 if not tip else 0, 1.1 if not tip else 1, 8)], 1.4, 1.2 if not tip else .7, BARK['oak'][2:6])
        for y in np.arange(3, L - 2, 5): sg = g.choice([-1, 1]); s.leaf(x0, y, x0 + sg * 5.4, y + 3.6, 3.8, r[int(g.integers(0, 3)):][:3])
    for x, y in ((10, 11), (21, 21), (27, 7)) if not tip else ((9, 20), (24, 15)):
        if lit: s.blob(x + .3, y + .6, 3.1, 3.2, 0, ramp('#6b3412')); s.blob(x, y, 2.7, 2.9, 0, ramp('#c26316', '#f0932a', '#ffc655', '#fff3b8'), amb=.6)
    return done(s, .25, 0, .5)
P('cave_vines', cavev, 0, True); P('cave_vines_lit', cavev, 1, True); P('cave_vines_plant', cavev, 0, False); P('cave_vines_plant_lit', cavev, 1, False)
def lichen(key, r, glow=None, n=11):
    s = Spr(wrap=True); g = rng(key)
    for p in poisson(n, key):
        x, y = p * S
        for _ in range(6): a = g.uniform(0, 6.28); d = g.uniform(1, 3.8); s.blob(x + np.cos(a) * d, y + np.sin(a) * d, g.uniform(1.1, 2.2), g.uniform(1, 1.8), a, r[int(g.integers(0, 2)):][:4], k=.5)
        if glow is not None: s.blob(x, y, 1, .9, 0, glow)
    return done(s, .35, .1)
P('glow_lichen', lichen, 'gl', ramp('#3c5a52', '#55786a', '#739985', '#98bba2', '#c6dcc2'), ramp('#d6e6a0', '#fbffd8'), 12)
@tex('block/moss_block')
def moss():
    return turf('moss', MOSS[0:6], n=130, ln=(3.4, 5.4), w=(2.6, 3.6), spread=6)
PMOSS = ramp('#4b534e', '#5c655e', '#6f7970', '#858e84', '#9da498', '#b8bdb0')
@lru_cache(None)
def pmoss(): return turf('pmoss', PMOSS, n=130, ln=(3.4, 5.4), w=(2.4, 3.4), spread=6)
P('pale_moss_block', pmoss); P('pale_moss_carpet', pmoss)
def mossside(h, key):
    s = Spr(); g = rng(key)
    for x in np.linspace(1, 31, 19): H = h * g.uniform(.5, 1.05); s.stroke([(x, 32.5), (x + g.uniform(-2, 2), 32 - H * .6), (x + g.uniform(-2.4, 2.4), 32 - H)], 1.8, .9, PMOSS[int(g.integers(0, 3)):][:3])
    return done(s, .2, 0)
P('pale_moss_carpet_side_small', mossside, 13, 'pms'); P('pale_moss_carpet_side_tall', mossside, 29, 'pmt')
def hmoss(tip):
    s = Spr(wrap=not tip); g = rng('hm')
    for x in np.linspace(3, 29, 12): L = 32 * (g.uniform(.4, .95) if tip else 1); ph = g.uniform(0, 6.28); s.stroke([(x + 1.3 * np.sin(f * L / 32 * 6.283 + ph), f * L) for f in np.linspace(0 if tip else -.1, 1 if tip else 1.1, 8)], 1.7, .8 if tip else 1.7, PMOSS[int(g.integers(0, 3)):][:3])
    return done(s, .2, 0)
P('pale_hanging_moss', hmoss, False); P('pale_hanging_moss_tip', hmoss, True)
@tex('block/hanging_roots')
def hroots():
    s = Spr(); g = rng('hr'); r = ramp('#6b4436', '#8f6250', '#b28572', '#d3ab95')
    for x in np.linspace(3, 29, 9):
        L = g.uniform(9, 21); m = (x + g.uniform(-2, 2), L * .5); e = (m[0] + g.uniform(-3, 3), L); s.stroke([(x, -1), m, e], 1.8, .7, r); s.stroke([m, (m[0] + g.choice([-4, 4]), m[1] + 5)], 1, .6, r)
    return done(s, .25, 0)
@tex('block/leaf_litter')
def litter():
    s = Spr(); g = rng('lit')
    for p in poisson(30, 'lit'): x, y = p * S; a = g.uniform(0, 6.28); L = g.uniform(5, 6.6); s.leaf(x - np.cos(a) * 3, y - np.sin(a) * 3, x + np.cos(a) * (L - 3), y + np.sin(a) * (L - 3), 3.6, FOL[int(g.integers(2, 5)):][:3])
    return done(s, .3, .0)
def ground(name, sets):
    """Petal carpets: the model samples quadrants, so blossoms keep to the vanilla layout."""
    v = guide.repaint(name, sigma=.05); return v
P('pink_petals', lambda: petalcarpet((PINK,), 'pp')); P('wildflowers', lambda: petalcarpet((GLD, WHT), 'wf'))
def petalcarpet(rs, key):
    s = Spr()
    for i, (x, y, q_) in enumerate(((23.4, 6.4, 3), (28, 13, 1.7), (17.8, 3, 1.5), (8.6, 23, 3), (3, 17, 1.6), (13.6, 28.2, 1.9), (3.4, 4, 1.8), (12.6, 12.6, 1.9), (6, 9.6, 1.5), (22, 20.6, 1.8), (27.4, 27.4, 2.3), (19.6, 28.4, 1.5))): r = rs[i % len(rs)]; petals(s, x, y, 5 if len(rs) == 1 else 4 + i % 2, q_ * .72, r[-4:], (q_ * .62, q_ * .5), GLD[1:] if r is not GLD else ramp('#a8541a', '#d98a2c'), q_ * .34, a0=i)
    return done(s, .35, .15, .4)
for n in ('pink_petals_stem', 'wildflowers_stem'): put('block/' + n, lambda n=n: guide.repaint('block/' + n))
SPB = ramp('#8f2a72', '#bb4696', '#e06bb6', '#f598d0', '#ffcfe9')
P('spore_blossom', lambda: guide.repaint('block/spore_blossom', vol=.06, ramps=[(dict(hue=(300, 10)), SPB), (dict(hue=(20, 110)), ramp('#a86a22', '#e0a63c', '#f8d87a'))])); P('spore_blossom_base', lambda: masked('block/spore_blossom_base', turf('spb', AZ, n=170, ln=(3, 5), w=(1.6, 2.4), spread=6)))

def masked(name, img, dark=.4, lite=.1):
    a = guide.recontour(guide.vanilla(name))[..., 3] > 127; o = img[:a.shape[0], :a.shape[1]].copy(); o[..., 3] = np.where(a, 255, 0); return rim(o, dark, lite)
azt = lru_cache(None)(lambda: canopy('aztp', AZ, (46, 42, 26), L=(4.4, 6), wd=(3, 3.8), thresh=.02)); 
def solid(im, c): o = paint(np.array([c]), np.zeros((S, S), int)); return over(o, im)
def aza(name, fl=False, plant=False):
    im = solid(azt(), AZ[0]); s = Spr(); g = rng('azf')
    if fl: blossoms(s, g, [(8, 6), (22, 9), (27, 24), (12, 24), (18, 17)] if 'top' in name else [(7, 7), (20, 5), (28, 13), (13, 14)], MAG, 2.8, ('#ffd9a0', '#fff3d0')); im = over(im, s.render())
    v = guide.vanilla('block/' + name); a = guide.recontour(v)[..., 3] > 127; o = im.copy(); o[..., 3] = np.where(a, 255, 0)
    if 'plant' in name:
        L = lab(v[..., :3]); br = np.kron((np.hypot(L[..., 1], L[..., 2]) > 0) & (np.degrees(np.arctan2(L[..., 2], L[..., 1])) < 95), np.ones((2, 2))) > 0; y, x = np.mgrid[0:S, 0:S]; m = a & br & (y > 14); o[m] = paint(BARK['oak'], 2 + (x // 2) % 3)[m]
        if fl: pass
    return rim(o, .4, .1)
for n in ('azalea_plant', 'azalea_side', 'azalea_top', 'potted_azalea_bush_plant', 'potted_azalea_bush_side', 'potted_azalea_bush_top'): put('block/' + n, lambda n=n: aza(n))
for n in ('flowering_azalea_side', 'flowering_azalea_top', 'potted_flowering_azalea_bush_plant', 'potted_flowering_azalea_bush_side', 'potted_flowering_azalea_bush_top'): put('block/' + n, lambda n=n: aza(n, True))

# ---- water plants, cane, bamboo, cactus ----------------------------------------------------------
@tex('block/sugar_cane')
def cane():
    s = Spr(wrap=True); r = ramp('#4c7a34', '#6a9c42', '#8bba58', '#aed477', '#d3eba6')
    for x, o in ((4, 3), (11.5, 9), (19.5, 5), (27.5, 12)):
        s.stroke([(x, -2), (x, 34)], 4, 4, r, k=.6)
        for y in (o, o + 11, o + 22): s.stroke([(x - 1.8, y), (x + 1.8, y)], 1.1, 1.1, r[0:1]); s.stroke([(x - 1.7, y + 1.2), (x + 1.7, y + 1.2)], .8, .8, r[4:])
        s.leaf(x + 1, o + 11, x + 6, o + 3, 2.4, r[1:4], bend=-1); s.leaf(x - 1, o + 22, x - 5.6, o + 15, 2.4, r[2:], bend=1)
    return done(s, .3, 0)
def bleaves(k):
    s = Spr(); r = ramp('#1f4414', '#2f6119', '#458022', '#639f30', '#8abd4c', '#b7d87c'); g = rng('bam', k)
    pts = [(14, 12), (22, 8), (8, 18), (20, 20), (12, 25), (26, 16), (6, 8), (25, 26)] if k == 'large' else [(12, 12), (21, 10), (9, 20), (20, 20), (15, 27)]
    for i, (x, y) in enumerate(pts):
        for a in (-.5, .15, .75): sg = 1 if i % 2 else -1; s.leaf(x, y - 3, x + sg * np.cos(a) * 8.6, y + 3.4 + np.sin(a) * 6.6, 2.9, r[int(g.integers(0, 4)):][:3], bend=sg * .8)
    return done(s, .3, 0)
P('bamboo_large_leaves', bleaves, 'large'); P('bamboo_small_leaves', bleaves, 'small'); P('bamboo_singleleaf', lambda: guide.repaint('block/bamboo_singleleaf', vol=.05))
P('bamboo_stalk', lambda: guide.repaint('block/bamboo_stalk', ramps=[(lambda L: np.ones(L.shape[:2], bool), BAMG)])); P('bamboo_stage0', lambda: guide.repaint('block/bamboo_stage0', vol=.08))
def kelp(tip):
    r = ramp('#1f4a1c', '#33672a', '#4d8538', '#70a44b', '#9dc46b'); fr = []
    for t in range(10):
        s = Spr(); w = lambda y: 1.7 * np.sin(2 * np.pi * (t / 10 + y / 32)); top = 9 if tip else -2; s.stroke([(16 + w(y) * (1 if True else 0), y) for y in np.linspace(34, top, 7)], 3, 2 if tip else 3, ramp('#4a4a1c', '#66662a', '#86853c', '#a8a556'))
        for i, y in enumerate((29, 22, 15) if tip else (30, 22, 14, 6)): sg = 1 if i % 2 else -1; s.leaf(16 + w(y), y, 16 + w(y) + sg * 13, y - 5 + 1.6 * np.sin(2 * np.pi * (t / 10 + .3 + y / 32)), 4.6, r[int(i % 2):][:4], bend=sg * 1.2)
        if tip: s.leaf(16 + w(10), 11, 19 + w(3), 1.5, 4.4, r[2:], bend=1)
        fr.append(done(s, .28, 0))
    return Anim(fr, frametime=3)
P('kelp', kelp, True); P('kelp_plant', kelp, False)
def coral(k, dead, fan):
    r = R('#8a837d', 6, lo=.18, hi=.16) if dead else R(CORAL[k], 6, lo=.22, hi=.2); s = Spr(); g = rng('cor', k, fan)
    if fan:
        for a in np.linspace(-1.35, 1.35, 13): L = g.uniform(17, 25) * (1 if k != 'tube' else .8); e = (16 + np.sin(a) * L * .78, 33 - np.cos(a) * L); s.stroke([(16, 33), (16 + np.sin(a) * L * .3, 33 - np.cos(a) * L * .55), e], 2.2, 1.5, r[int(g.integers(0, 3)):][:4], k=.5); [s.stroke([(16 + np.sin(a) * L * .45, 33 - np.cos(a) * L * .6), (e[0] + q_, e[1] + 3)], 1.3, 1, r[1:5]) for q_ in (-2.6, 2.6)]
    elif k == 'tube':
        for x, h, w in ((8, 14, 5), (24, 15, 5), (16, 23, 6), (12, 19, 5), (20.5, 18, 5), (4.5, 9, 4), (28, 9, 4)): s.stroke([(x * .5 + 8, 33), (x, 33 - h)], w * .7, w, r[:5], k=.55); s.blob(x, 33 - h, w / 2 + .3, 1.6, 0, r[4:]); s.blob(x, 33 - h + .1, w / 2 - 1, .8, 0, r[:1])
    elif k == 'bubble':
        for i, (x, y, q_) in enumerate(((16, 27, 6), (8, 25, 5), (24, 25, 5), (12, 19, 5), (21, 18, 5.2), (6, 18, 3.6), (27, 18, 3.4), (16, 12, 4.4), (10, 13, 3), (23, 11.5, 3))): s.blob(x, y, q_, q_ * .95, 0, r, k=.6); s.blob(x - q_ * .35, y - q_ * .4, .8, .7, 0, r[5:])
    else:
        def br(x, y, a, L, w, d):
            e = (x + np.cos(a) * L, y + np.sin(a) * L); s.stroke([(x, y), e], w, w * .82, r[:5], k=.55); s.blob(*e, w * .52, w * .52, 0, r[3:])
            if d: [br(*e, a + q_ * g.uniform(.35, .6), L * g.uniform(.62, .85), w * .8, d - 1) for q_ in ((-1, 1) if k != 'horn' else (-1, .9))]
        for a in {'brain': (-2.5, -1.9, -1.25, -.65), 'fire': (-2.3, -1.57, -.85), 'horn': (-2.2, -1.5, -.8)}[k]: br(16, 32.5, a, {'brain': 9, 'fire': 10.5, 'horn': 11}[k], {'brain': 2.4, 'fire': 3, 'horn': 4}[k], 2 if k != 'brain' else 3)
    return done(s, .35, .1)
for k in CORAL:
    for d in (0, 1): P(('dead_' if d else '') + f'{k}_coral', coral, k, d, 0); P(('dead_' if d else '') + f'{k}_coral_fan', coral, k, d, 1)
CAC = ramp('#1f4a24', '#2d642d', '#3f7f37', '#579a45', '#77b45a', '#9fce7c')
def spines(im, pts):
    s = Spr(); w = ramp('#7a6a48', '#e9dcb4', '#fffbe6')
    for x, y in pts: s.stroke([(x - 1, y - .6), (x + 1, y + .6)], .9, .9, w[1:]); s.stroke([(x + .9, y - .8), (x - .9, y + .8)], .9, .9, w[1:2])
    return over(im, s.render(.4))
@tex('block/cactus_side')
def cactus_side():
    y, x = np.mgrid[0:S, 0:S]; z = (x + 1) % 8; ix = np.array([4, 5, 4, 3, 3, 2, 1, 0])[z] + (strata('cac', 6, 2, (1, 4, 1), octv=2) - 1); im = paint(CAC, np.clip(ix, 0, 5)); a = guide.recontour(guide.vanilla('block/cactus_side'))[..., 3] > 127
    im = spines(im, [(xx, yy + (4 if i % 2 else 0)) for i, xx in enumerate((4.5, 12.5, 20.5, 28.5)) for yy in (4, 12, 20, 28)]); im[..., 3] = np.where((x >= 2) & (x < 30), 255, 0); s = Spr()
    for i, yy in enumerate((5, 13, 21, 29)): s.stroke([(0, yy), (2, yy)], .9, .9, ramp('#d9c99c')); s.stroke([(30, yy - 4), (32, yy - 4)], .9, .9, ramp('#d9c99c'))
    return over(im, s.render(.4))
def cactop(bot):
    y, x = np.mgrid[0:S, 0:S]; d = np.maximum(np.abs(x - 15.5), np.abs(y - 15.5)); im = paint(CAC, np.where(d > 12.6, np.where(x + y < 31, 4, 1), 2 + (strata('cact', 4, 4, (1, 2, 1), octv=2) > 0)), d < 14)
    if bot: r = ramp('#8ca04a', '#a8b85e', '#c4cd78', '#dde09a'); dd = np.hypot(x - 15.5, y - 15.5); m = d < 12; im[m] = paint(r, clean(np.where((d % 4) < 1, 0, np.where(d % 4 < 2, 3, 2))))[m]
    else:
        s = Spr()
        for a in np.arange(8) * np.pi / 4: s.stroke([(16 + np.cos(a) * 3, 16 + np.sin(a) * 3), (16 + np.cos(a) * 12, 16 + np.sin(a) * 12)], 1.2, 1.2, CAC[1:2])
        im = over(im, s.render()); im = spines(im, [(16 + np.cos(a) * q_, 16 + np.sin(a) * q_) for a in np.arange(8) * np.pi / 4 + .39 for q_ in (5.5, 10)])
    return im
P('cactus_top', cactop, 0); P('cactus_bottom', cactop, 1)
@tex('block/cactus_flower')
def cacf():
    s = Spr(); r = ramp('#a83560', '#d25a7d', '#ee8a9c', '#fcbcbb', '#ffe8dd')
    for a, l, k in ((-2.8, 13, 0), (-.34, 13, 0), (-2.35, 14, 0), (-.8, 14, 0), (-1.95, 15, 1), (-1.2, 15, 1), (-1.57, 15, 2)): s.leaf(16, 31, 16 + np.cos(a) * l, 31 + np.sin(a) * l * 1.05, 5.4, r[k:k + 3], rib=.99 if k else False, belly=.65)
    s.blob(16, 27.6, 3, 2, 0, GLD); s.leaf(16, 33, 9, 28, 3.6, GRN[2:5]); s.leaf(16, 33, 23, 28, 3.6, GRN[1:4]); return done(s)
@tex('block/lily_pad')
def lily():
    s = Spr(); s.blob(16, 16, 14.4, 14.4, 0, FOL[1:5], k=.22, amb=.55)
    for a in np.linspace(-1.1, 4.25, 9): s.stroke([(16, 17), (16 + np.cos(a) * 12.6, 17 + np.sin(a) * 12.6)], .9, .6, FOL[5:6])
    s.ring(16, 16, 13, 14.4, FOL[2:6]); a = np.arctan2(s.y - 17, s.x - 16); s.erase((np.abs(a + 1.57) < .24) & (s.y < 17)); return done(s, .4, .1)
def pumpkin_side(): 
    r = ramp('#8f420c', '#b75c10', '#d87a19', '#ee972a', '#fbb549', '#ffd57f'); y, x = np.mgrid[0:S, 0:S]; w = perlin(2, 2, 'pmk', w=S) * 1.0; z = ((x + w + 4) % 8); ix = np.interp(z, [0, 1, 3, 5, 7, 8], [0, 3.4, 4.4, 3.4, 1.6, 0]) - (y > 26) * .6 + (y < 5) * .5 + (strata('pms', 5, 2, (1, 4, 1), octv=2) - 1) * .7; return paint(r, clean(np.clip(np.round(ix), 0, 5).astype(int)))
P('pumpkin_side', pumpkin_side)
def face(lit):
    im = pumpkin_side(); s = Spr(); dk = ramp('#3a1a0a', '#5a2a0c') if not lit else ramp('#f08a1c', '#ffc23c', '#fff0a0', '#fffde0'); sh = ramp('#6b2f0a')
    for pts in ([(6, 9), (13, 9), (13, 15), (9.5, 15.5)], [(26, 9), (19, 9), (19, 15), (22.5, 15.5)], [(14.4, 18.6), (16, 16.4), (17.6, 18.6)], [(4, 20), (7.5, 22.5), (11, 20.8), (14, 23), (18, 23), (21, 20.8), (24.5, 22.5), (28, 20), (26, 26), (21.5, 25), (19, 28), (13, 28), (10.5, 25), (6, 26)]):
        s.poly([(a - .9, b - .9) for a, b in pts], sh, bevel=0); s.poly(pts, dk, bevel=1.4 if not lit else 0, amb=.35 if not lit else .7, grad=0 if not lit else -.5)
    return over(im, s.render())
P('carved_pumpkin', face, 0); P('jack_o_lantern', face, 1)
@tex('block/pumpkin_top')
def pmt():
    r = ramp('#8f420c', '#b75c10', '#d87a19', '#ee972a', '#fbb549', '#ffd57f'); y, x = np.mgrid[0:S, 0:S]; a = np.arctan2(y - 15.5, x - 15.5); d = np.hypot(x - 15.5, y - 15.5); z = np.abs(np.sin(a * 4)); ix = np.clip(np.round(1 + 3.2 * z + (x + y < 31) * .6 - (d < 5) * 1.5), 0, 5).astype(int); im = paint(r, clean(ix)); s = Spr(); s.blob(16, 16, 4, 4, 0, GRN[0:2]); s.stroke([(16, 17), (15.4, 14), (18.4, 11)], 4, 3, ramp('#4a5a1e', '#6e7e2c', '#97a443', '#c3c868')); return over(im, rim(s.render(), .4, .1))
MEL = ramp('#2f5518', '#42701e', '#588a27', '#74a534', '#97bf4c', '#c0d877')
@tex('block/melon_side')
def mels():
    y, x = np.mgrid[0:S, 0:S]; w = perlin(3, 4, 'mel', w=S) * 1.7; z = (x + w) % 8; ix = np.where(z < 3.2, 4, np.where(z < 4, 3, np.where(z < 7, 1, 2))); ix = np.where((z > .8) & (z < 1.8), 5, ix); return paint(MEL, clean(np.where(y > 27, np.maximum(ix - 1, 0), ix)))
@tex('block/melon_top')
def melt(): y, x = np.mgrid[0:S, 0:S]; a = np.arctan2(y - 15.5, x - 15.5) + .1 * perlin(4, 4, 'mlt', w=S); d = np.hypot(x - 15.5, y - 15.5); s = np.sin(a * 9); ix = np.where(s > .25, 4, np.where(s > -.1, 3, 1)); ix = np.where((s > .8), 5, ix); ix = np.where(d < 3, 2, ix); ix = np.where(d < 1.6, 0, ix); return paint(MEL, clean(ix))

# ---- crystals & stone growths -----------------------------------------------------------------------
from minerals import AME
def bud(sz):
    s = Spr(); r = np.vstack([AME, ramp('#fbeffc')]); cs = {'small': ((11, 25, -.35, 3.4), (20, 25.5, .35, 3.2), (15.5, 22.5, 0, 3.8)), 'medium': ((8, 23, -.45, 3.8), (23, 24, .4, 3.6), (12, 19, -.15, 4), (19, 20, .15, 4)), 'large': ((6, 20, -.5, 4), (26, 20, .45, 4), (11, 13, -.2, 4.6), (21, 15, .2, 4.4), (16, 17, 0, 4.4)), 'cluster': ((4.5, 17, -.55, 4.4), (27.5, 17, .5, 4.4), (10, 8, -.22, 5), (22, 10, .2, 5), (16, 2.5, 0, 6))}[sz]
    for x, y, a, w in cs:
        b = (16 + (x - 16) * .55, 33); d = np.array([x - b[0], y - b[1]]); L = np.hypot(*d); d /= L; n = np.array([-d[1], d[0]]); q0 = np.array(b); q1 = q0 + d * (L - w * .9); t = q0 + d * L
        s.poly([q0 - n * w * .42, q1 - n * w * .5, t, q1 + n * w * .5, q0 + n * w * .42], r[1:5], bevel=0); m = [q0 + n * w * .12, q1 + n * w * .1, t, q1 - n * w * .5, q0 - n * w * .42] if n @ LIGHT < 0 else [q0 - n * w * .12, q1 - n * w * .1, t, q1 + n * w * .5, q0 + n * w * .42]; s.poly(m, r[4:], bevel=0, amb=.3, grad=.6)
        s.stroke([tuple(q1), tuple(t)], .8, .5, r[6:])
    return done(s, .45, .2)
P('small_amethyst_bud', bud, 'small'); P('medium_amethyst_bud', bud, 'medium'); P('large_amethyst_bud', bud, 'large'); P('amethyst_cluster', bud, 'cluster')
for d in ('down', 'up'):
    for part in ('base', 'frustum', 'middle', 'tip', 'tip_merge'):
        n = f'block/pointed_dripstone_{d}_{part}'
        def drip(n=n, d=d):
            a = guide.recontour(guide.vanilla(n))[..., 3] > 127; y, x = np.mgrid[0:S, 0:S]; ix = np.zeros((S, S), int); nz = down(fbm(5, 7, 2, 'pdr'))
            for r_ in range(S):
                xs = np.where(a[r_])[0]
                if len(xs): u = (x[r_] - xs[0]) / max(1, xs[-1] - xs[0]); ix[r_] = np.clip(np.round(np.interp(u, [0, .15, .4, .75, 1], [4, 6, 4, 2, 1]) + nz[r_] * 3), 0, 6)
            ix = np.where((down(np.abs(fbm(3, 9, 2, 'pdr2', warp=(0, perlin(2, 2, 'pw') * .04)))) < .045), np.maximum(ix - 2, 0), ix); return rim(paint(DRIP, ix, a), .35, .1)
        put(n, drip)
@tex('block/cobweb')
def cobweb():
    s = Spr(); r = ramp('#9aa3ad', '#c9d0d6', '#eef2f3', '#ffffff')
    for a in np.arange(8) * np.pi / 4 + .1: s.stroke([(16, 16), (16 + np.cos(a) * 21, 16 + np.sin(a) * 21)], .95, .95, r[2:3])
    for q_ in (4.5, 8.5, 12.8, 17):
        P_ = [(16 + np.cos(a) * q_, 16 + np.sin(a) * q_) for a in np.arange(9) * np.pi / 4 + .1]
        for i in range(8): m = ((P_[i][0] + P_[i + 1][0]) / 2 * .94 + 16 * .06, (P_[i][1] + P_[i + 1][1]) / 2 * .94 + 16 * .06); s.stroke([P_[i], m, P_[i + 1]], .85, .85, r[1:2] if q_ > 9 else r[3:])
    s.blob(16, 16, 1.5, 1.5, 0, r); return s.render(.36)
G_ALL = lambda L: np.ones(L.shape[:2], bool)
CHO = ramp('#3a2145', '#4f2f5e', '#684178', '#835893', '#a077ae', '#c3a1cb')
P('chorus_plant', lambda: guide.repaint('block/chorus_plant', ramps=[(G_ALL, CHO)])); P('chorus_flower_dead', lambda: guide.repaint('block/chorus_flower_dead')); P('chorus_flower', lambda: guide.repaint('block/chorus_flower', vol=.03))
DRPL = ramp('#33481a', '#476222', '#5f7e2b', '#7c9b39', '#9db84f', '#c4d576')
for n in ('big_dripleaf_side', 'big_dripleaf_stem', 'big_dripleaf_tip', 'big_dripleaf_top', 'small_dripleaf_side', 'small_dripleaf_stem_bottom', 'small_dripleaf_stem_top', 'small_dripleaf_top'): P(n, lambda n=n: guide.repaint('block/' + n, vol=.03 if 'top' in n else .0, ramps=[(G_ALL, DRPL)]))
STM = ramp('#6a7a6e', '#8a9c88', '#a9b9a0', '#c8d3b6', '#e6ead0')
for n in ('melon_stem', 'pumpkin_stem', 'attached_melon_stem', 'attached_pumpkin_stem'): P(n, lambda n=n: guide.repaint('block/' + n, vol=.08, ramps=[(G_ALL, STM)]))
