"""Eleven woods and bamboo: boards, bark, heartwood, joinery and foliage."""
from mats import *
from reg import tex, put, Anim
from terrain import mossify

WOOD = dict(
    oak=ramp('#5c3f25', '#7a5630', '#97703f', '#ae8650', '#c29b61', '#d3b076', '#e5c993'),
    spruce=ramp('#38241a', '#4c3221', '#634329', '#785433', '#8c663f', '#a07a4e', '#b99463'),
    birch=ramp('#94794f', '#b19566', '#c8ae7c', '#d8c090', '#e4cfa3', '#eeddb7', '#f8ecd0'),
    jungle=ramp('#633b2b', '#824f38', '#9f6847', '#b57e58', '#c5926a', '#d5a77f', '#e6c09b'),
    acacia=ramp('#652a19', '#853a1f', '#a34b28', '#b95c33', '#c97043', '#d9875a', '#e9a478'),
    dark_oak=ramp('#1f1310', '#2e1c14', '#3f2819', '#4f3420', '#604229', '#745336', '#8e6a49'),
    mangrove=ramp('#3f0f16', '#551720', '#6c2229', '#803033', '#93413f', '#a7564e', '#bf7264'),
    cherry=ramp('#a5636c', '#c07e82', '#d59a99', '#e2b0ac', '#ebc2bb', '#f3d3ca', '#fbe5da'),
    pale_oak=ramp('#a08d90', '#bbaaaa', '#d0c2c0', '#dfd4d0', '#eae1db', '#f3ede6', '#fcf8f0'),
    crimson=ramp('#38132b', '#4e1b3a', '#66274a', '#7c3458', '#904468', '#a65a7a', '#c07890'),
    warped=ramp('#0f3236', '#16474a', '#1f5f5e', '#2b7670', '#3c8c82', '#56a294', '#7cbcaa'),
    bamboo=ramp('#84682a', '#a58637', '#c0a245', '#d2b654', '#dfc767', '#ead67f', '#f5e6a2'),
)
SPECIES = [k for k in WOOD if k != 'bamboo']

#            grain freq, warp, dark-line cut, knots, plank joints, tone spread
GRAIN = dict(oak=(1.9, .42, .50, 2, (14, 30, 6, 22), 1), spruce=(2.7, .22, .42, 4, (20, 8, 28, 14), 1),
             birch=(1.5, .30, .66, 0, (10, 26, 4, 18), 1), jungle=(1.7, .62, .52, 1, (24, 6, 16, 30), 1),
             acacia=(2.5, .52, .34, 1, (6, 22, 12, 28), 1), dark_oak=(1.6, .40, .40, 2, (16, 2, 24, 10), 1),
             mangrove=(2.2, .75, .46, 0, (28, 12, 20, 4), 1), cherry=(1.3, .34, .62, 1, (12, 28, 20, 4), 1),
             pale_oak=(2.1, .30, .56, 2, (18, 4, 26, 10), 1), crimson=(2.0, .95, .36, 0, (8, 24, 0, 16), 1),
             warped=(1.7, 1.15, .36, 1, (22, 6, 30, 14), 1))

@lru_cache(None)
def grain(sp, key, vert=False, freq=None, h=8, boards=4):
    """Index offsets (-2..+1) of figured timber running along x (or y). Knots push the grain aside."""
    f, wp, cut, knots, _, _ = GRAIN[sp]
    f = freq or f
    x, y = grid()
    yy = y * boards
    row = np.floor(yy).astype(int); v = yy - row
    lay = np.zeros(x.shape); core = np.zeros(x.shape); ph = np.zeros(x.shape)
    g = rng('grain', sp, key)
    lo = np.zeros(x.shape)
    for r in range(boards):
        n = fbm(2, 3, 2, ('gw', sp, key, r)); n2 = fbm(5, 2, 2, ('gv', sp, key, r))
        m = row == r
        ph = np.where(m, wp * 1.5 * n + .16 * n2 + g.uniform(0, 1), ph); lo = np.where(m, fbm(2, 1, 2, ('gl', sp, key, r)), lo)
    for _ in range(knots):
        kx, ky, kr = g.random(), g.uniform(.3, .7), int(g.integers(0, boards)); m = row == kr
        dx = x - kx; dx -= np.round(dx); d = np.hypot(dx * 9, (v - ky) * 2.2)
        ph = np.where(m, ph + 1.15 * np.exp(-d ** 2) * np.sign(v - ky + 1e-6), ph)
        core = np.where(m, np.maximum(core, np.exp(-(d * 2.6) ** 2)), core)
    s = np.sin(2 * np.pi * (v * f + ph))
    s, core, lo = down(s), down(core), down(lo)
    off = np.where(s > cut, -1, 0) + np.where((s < -.72) & (lo > -.05), 1, 0)
    off = np.where(core > .5, -2, np.where(core > .22, -1, off))
    off = clean(off + 2, 2) - 2
    return off.T if vert else off

def board_tones(key, n, spread=1):
    g = rng('btone', key); t = g.integers(-spread, spread + 1, n)
    return t

@lru_cache(None)
def planks_ix(sp, v=0):
    """Four boards, each with its own cut of timber, bevel, end joint and pegs."""
    G = grain(sp, ('pl', v)); jo = GRAIN[sp][4]
    y, x = np.mgrid[0:S, 0:S]; r = y // 8; ly = y % 8
    t = np.array({0: (0, 1, 0, 0), 1: (1, 0, 0, 1), 2: (0, 0, 1, 0)}[v % 3])[r]
    ix = 3 + G + t
    ix = np.where((ly == 0), np.maximum(ix + 1, 4), ix)
    ix = np.where((ly == 6), np.minimum(ix, 3) - (G < 0), ix)
    ix = np.where(ly == 7, 0 + (rng('gap', sp, v).random(ix.shape) < .22) * 1, ix)
    for i, j in enumerate(jo):
        m = (r == i) & (ly < 7)
        ix = np.where(m & (x == j), 1, ix); ix = np.where(m & (x == (j + 1) % S), np.minimum(ix + 1, 6), ix)
        for px in (-3, 4):                      # treenail pegs either side of the joint
            for py in (3,):
                X = (j + px) % S; Y = i * 8 + py
                ix[Y, X] = 1; ix[(Y + 1) % S, X] = min(6, ix[(Y + 1) % S, X] + 1)
    return np.clip(ix, 0, 6)

def planks(sp, v=0):
    return paint(WOOD[sp], planks_ix(sp, v))
for sp in SPECIES:
    put(f'block/{sp}_planks', lambda sp=sp: planks(sp))
    put(f'block/{sp}_planks_1', lambda sp=sp: planks(sp, 1))
    put(f'block/{sp}_planks_2', lambda sp=sp: planks(sp, 2))

# ---- bark --------------------------------------------------------------------
BARK = dict(
    oak=ramp('#2f2119', '#443024', '#5a4230', '#70543c', '#87694b', '#a0815e', '#bb9c77'),
    spruce=ramp('#1c120e', '#2b1c14', '#3c281b', '#4d3524', '#5f442e', '#74573c', '#8c6e50'),
    birch=ramp('#2b2728', '#8f8c8c', '#b9b6b1', '#d6d3cb', '#e9e6dd', '#f6f3ea', '#fffdf6'),
    jungle=ramp('#2f2614', '#43371c', '#5a4a25', '#6f5d30', '#85713d', '#9c8950', '#b5a469'),
    acacia=ramp('#38343a', '#4b464a', '#5f5a5b', '#736d6b', '#88827d', '#9f9890', '#b9b1a5'),
    dark_oak=ramp('#15100f', '#211815', '#31241c', '#423224', '#54412f', '#69543d', '#836c51'),
    mangrove=ramp('#2a1f1c', '#3d2c23', '#523c2b', '#674e36', '#7c6143', '#937755', '#ac906c'),
    cherry=ramp('#1b1020', '#281829', '#372234', '#472e41', '#5b3e50', '#735465', '#94727f'),
    pale_oak=ramp('#4b4549', '#615a5d', '#787072', '#8e8786', '#a39c99', '#b8b2ac', '#cfc9c0'),
    crimson=ramp('#2a0f1c', '#3d1524', '#521c2c', '#672535', '#7b3040', '#8f3f4d', '#a8565f'),
    warped=ramp('#1d1424', '#2a1c33', '#392641', '#48314f', '#583f5e', '#6b506f', '#826885'),
)

def plates(key, nx, ny, asp, gap=.03, dome=.12, k=1., tone=.13, jit=.3, warp=.02, shear=0., size=6):
    """Bark plates: elongated cells, optionally sheared into a twist."""
    x, y = grid(); wx = fbm(3, 4, 2, (key, 'px')) * warp + shear * np.sin(2 * np.pi * y) * .05
    V = Vor(jgrid(nx, ny, jit, key), aspect=asp, warp=(wx, fbm(4, 3, 2, (key, 'py')) * warp))
    h = smooth(V.edge, 0, dome); t = rng(key, 't').uniform(-1, 1, V.n)[V.id]
    fib = fbm(14, 2, 2, (key, 'fib'))
    v = down(.5 + .27 * light(blur(h, 1.4), k) + tone * t + .16 * fib)
    ix = 1 + clean(q(np.clip(v, 0, .999), size), 1); return np.where(down((V.edge < gap).astype(float)) > .5, 0, ix)

def edge_round(ix):
    """One pixel of roll-off at the trunk edges so single trunks read round without striping walls."""
    o = ix.copy(); g = rng('er').random((S, 2))
    o[:, 0] = np.maximum(0, o[:, 0] - (g[:, 0] < .75)); o[:, 31] = np.maximum(0, o[:, 31] - (g[:, 1] < .9)); return o

def ridges(key, fx, fy, gap=.05, warp=.05, k=1.6, w=(16, 26, 26, 20, 12), twist=0., plate=0.):
    """Ridged bark: fissures that split and rejoin down the trunk, ridges lit from the left."""
    x, y = grid(); tw = twist * np.sin(2 * np.pi * y) * .06
    wx = perlin(2, 3, (key, 'w')) * warp + perlin(5, 6, (key, 'w2')) * warp * .35 + tw
    n = fbm(fx, fy, 2, key, gain=.35, warp=(wx, 0)); e = np.abs(n)
    h = smooth(e, 0, .34) ** .8
    if plate:                                   # cross checks that break ridges into plates
        c = np.abs(perlin(fx, fy * 5, (key, 'pl'), warp=(wx, perlin(5, 3, (key, 'pw')) * .05))); h = h * (1 - plate * (1 - smooth(c, 0, .13)))
    fib = fbm(16, 2, 2, (key, 'f'), warp=(wx, 0))
    v = .75 * h + .34 * light(blur(h, 1.5), k) + .20 * fib
    fis = down((e < gap).astype(float)) > .5
    ix = 1 + clean(qw(down(v), w), 1)
    if plate: fis |= (down(h) < .16)
    return np.where(fis, 0, np.clip(ix, 1, 6))

@lru_cache(None)
def bark_ix(sp):
    if sp == 'oak': return ridges('boak', 5, 1, gap=.05, plate=.75, w=(14, 26, 28, 20, 12))
    if sp == 'spruce': return plates('bspr', 6, 6, (1, .62), gap=.012, dome=.11, k=1.3, tone=.2, warp=.03)
    if sp == 'acacia': return ridges('baca', 7, 2, gap=.045, warp=.09, w=(12, 24, 30, 22, 12), twist=.5)
    if sp == 'dark_oak': return ridges('bdo', 4, 1, gap=.075, warp=.045, k=2.1, w=(18, 28, 26, 18, 10))
    if sp == 'mangrove': return ridges('bman', 5, 1, gap=.06, warp=.06, k=2, twist=1.7, w=(14, 26, 28, 20, 12))
    if sp == 'pale_oak': return ridges('bpale', 5, 2, gap=.05, warp=.07, plate=.5, w=(12, 24, 30, 22, 12))
    if sp in ('jungle', 'cherry'):
        f = fbm(2, 9, 3, 'b' + sp, warp=(0, perlin(3, 2, 'bw' + sp) * .05))
        ix = clean(qw(down(.5 * light(blur(f, 1.6), 1.8) + .7 * f), (5, 16, 28, 28, 16, 7) if sp == 'jungle' else (8, 24, 32, 22, 10, 4)), 2)
        g = rng('len', sp)
        for _ in range(9 if sp == 'cherry' else 6):       # lenticels
            x0, y0, L = int(g.integers(0, S)), int(g.integers(0, S)), int(g.integers(4, 9))
            for i in range(L):
                X = (x0 + i) % S; ix[y0, X] = 6 if sp == 'cherry' and 0 < i < L - 1 else 5; ix[(y0 + 1) % S, X] = 0
        return ix
    if sp == 'birch':
        f = fbm(2, 6, 3, 'bbir'); ix = 3 + clean(qw(down(f), (10, 26, 44, 20)), 2); g = rng('bbir')
        for y0, x0, L, th in ((3, 18, 9, 2), (8, 3, 6, 1), (13, 12, 5, 1), (17, 25, 8, 2), (21, 6, 10, 2), (26, 19, 5, 1), (29, 30, 6, 1), (11, 27, 4, 1), (24, 28, 3, 1)):
            for i in range(L):
                X = (x0 + i) % S; e = i in (0, L - 1)
                for k in range(th): 
                    if not (e and k): ix[(y0 + k) % S, X] = 1 if (e or (k and i % 3 == 1)) else 0
                ix[(y0 + th) % S, X] = 6; ix[(y0 - 1) % S, X] = min(ix[(y0 - 1) % S, X], 3) if i % 2 else ix[(y0 - 1) % S, X]
        return ix

def stem(sp, t=0.):
    """Nether stems: bark ropes with living, pulsing veins."""
    ix = plates('b' + sp, 5, 3, (1, .3), gap=.03, dome=.12, tone=.12, warp=.03, shear=1.2)
    im = paint(BARK[sp], edge_round(ix))
    v = np.abs(fbm(3, 3, 2, 'vein' + sp, warp=(perlin(2, 2, 'vw' + sp) * .10, 0)))
    d = down(v); ph = down(fbm(2, 2, 1, 'vph' + sp))
    gl = ramp('#5c0f14', '#8f1513', '#c92a16', '#f05a22', '#ffa04a') if sp == 'crimson' else ramp('#0a4a52', '#0f7a78', '#1fae9c', '#58dfc0', '#b8ffe2')
    m = d < .052; b = np.clip(.62 - d * 9 + .30 * np.sin(2 * np.pi * (t + ph * 1.6)), 0, .999)
    halo = (d < .085) & ~m
    im[halo, :3] = unlab(lab(im[halo, :3]) * .72 + lab(gl[1]) * .28); im[m] = paint(gl, q(b, 5))[m]
    return im

def bark(sp):
    if sp in ('crimson', 'warped'): return stem(sp)
    im = paint(BARK[sp], edge_round(bark_ix(sp)) if sp != 'birch' else bark_ix(sp))
    if sp == 'jungle': im = mossify(im, 'jmoss', .20, rmp=ramp('#38421c', '#4a5722', '#5f6e29', '#768634', '#8f9e45', '#a9b75d', '#c4ce7d'))
    return im
for sp in SPECIES:
    if sp in ('crimson', 'warped'): put(f'block/{sp}_stem', lambda sp=sp: Anim([stem(sp, i / 8) for i in range(8)], frametime=8, interpolate=True))
    else: put(f'block/{sp}_log', lambda sp=sp: bark(sp))

def stripped_ix(sp):
    G = grain(sp, 'strip', vert=True, freq=GRAIN[sp][0] * 1.15, boards=3)
    lo = strata(('st', sp), 5, 1, (22, 56, 22), octv=2)
    return edge_round(np.clip(3 + G + (lo - 1), 1, 6))

def rings(sp, barked, key='r'):
    """End grain: softened-square growth rings, off-centre pith, radial checks."""
    x, y = grid(); cx, cy = x - .5, y - .5
    n = fbm(3, 3, 2, (sp, key)) * .035
    d = (np.abs(cx) ** 3.4 + np.abs(cy) ** 3.4) ** (1 / 3.4) + n * (np.hypot(cx, cy) * 3)
    a = np.arctan2(cy, cx); fr = dict(oak=6.5, spruce=8, birch=5.5, jungle=6, acacia=6.5, dark_oak=5.5, mangrove=7, cherry=6, pale_oak=7, crimson=5, warped=5)[sp]
    s = np.sin(2 * np.pi * d * fr * 2 / 1.0)
    ix = 4 + (down(s) > .45) * -1 + (down(s) < -.7) * 1
    D = down(d); ix = np.where(D < .22, ix - 1, ix); ix = np.where(D < .035, 1, ix)       # heartwood & pith
    g = rng(sp, 'chk')
    for _ in range(4):
        aa = g.uniform(-np.pi, np.pi); r0, r1 = g.uniform(.05, .16), g.uniform(.26, .40)
        for r in np.linspace(r0, r1, 14):
            X, Y = int((.5 + np.cos(aa) * r) * S), int((.5 + np.sin(aa) * r) * S); ix[Y, X] = max(0, ix[Y, X] - 2)
    ix = np.clip(clean(ix, 1), 0, 6)
    im = paint(WOOD[sp], ix); yy, xx = np.mgrid[0:S, 0:S]; e = np.minimum(np.minimum(xx, 31 - xx), np.minimum(yy, 31 - yy))
    if barked:
        w = 3 + (down(fbm(9, 9, 1, (sp, 'bk'))) > .18)
        b = bark(sp); m = e < w; im[m] = b[m]
        rim_ = (e == w); im[rim_] = paint(WOOD[sp], np.full((S, S), 1))[rim_]
        o = e == 0; im[o, :3] = unlab(lab(im[o, :3]) * .82 + INK * .18)
    else:
        im = np.where((e < 2)[..., None], paint(WOOD[sp], np.clip(np.where(e == 0, 2, 5) + (xx + yy > 31) * -1, 0, 6)), im)
    return im
for sp in SPECIES:
    log = 'stem' if sp in ('crimson', 'warped') else 'log'
    put(f'block/stripped_{sp}_{log}', lambda sp=sp: paint(WOOD[sp], stripped_ix(sp)))
    put(f'block/stripped_{sp}_{log}_top', lambda sp=sp: rings(sp, False))
    if log == 'log': put(f'block/{sp}_log_top', lambda sp=sp: rings(sp, True))
    else: put(f'block/{sp}_stem_top', lambda sp=sp: rings(sp, True))

# ---- joinery -------------------------------------------------------------------
IRON = ramp('#22222c', '#3a3b45', '#575961', '#7b7d81', '#a4a5a3', '#cfcdc4', '#f3efe2')
BRASS = ramp('#5a3414', '#87541d', '#b57e2b', '#dba843', '#f3cf6d', '#fff0b0')

class Join:
    """Joiner's bench: index canvas over real timber with mouldings, panels, openings and ironwork."""
    def __init__(s, sp, h=S, vert=True, boards=4, key='j'):
        s.sp, s.h = sp, h; s.r = WOOD[sp]
        G = np.vstack([grain(sp, (key, i), vert=vert, boards=boards) for i in range(h // S)])
        s.ix = np.clip(3 + G, 1, 6); s.a = np.ones((h, S), bool); s.top = np.zeros((h, S, 4))
        s.G = G
    def boards(s, w, x0=0, x1=S, y0=0, y1=None, horiz=False):
        y1 = y1 or s.h
        for p in range(x0 if not horiz else y0, x1 if not horiz else y1, w):
            if horiz: s.ix[p, x0:x1] = np.minimum(6, s.ix[p, x0:x1] + 1); s.ix[min(y1, p + w) - 1, x0:x1] = 1
            else: s.ix[y0:y1, p] = np.minimum(6, s.ix[y0:y1, p] + 1); s.ix[y0:y1, min(x1, p + w) - 1] = 1
    def raise_(s, x0, y0, x1, y1, d=1, fill=None, hgrain=False):
        """Raised member: lit top/left, shaded bottom/right."""
        if fill is not None:
            g = grain(s.sp, ('m', x0, y0), vert=not hgrain, boards=4); g = np.vstack([g, g])[y0:y1, x0:x1]; s.ix[y0:y1, x0:x1] = np.clip(fill + g, 0, 6)
        for i in range(d):
            s.ix[y0 + i, x0 + i:x1 - i] = np.clip(5 - i, 0, 6); s.ix[y0 + i:y1 - i, x0 + i] = np.clip(5 - i, 0, 6)
            s.ix[y1 - 1 - i, x0 + i:x1 - i] = 1 + i; s.ix[y0 + i + 1:y1 - i, x1 - 1 - i] = 1 + i
    def sink(s, x0, y0, x1, y1, fill=None):
        if fill is not None: s.ix[y0:y1, x0:x1] = np.clip(fill + s.G[y0:y1, x0:x1], 0, 6)
        s.ix[y0, x0:x1] = 0; s.ix[y0:y1, x0] = 1; s.ix[y1 - 1, x0:x1] = 5; s.ix[y0 + 1:y1, x1 - 1] = 5
    def hole(s, x0, y0, x1, y1, sill=True):
        s.a[y0:y1, x0:x1] = False
        if sill:
            if y0: s.ix[y0 - 1, max(0, x0 - 1):x1 + 1] = 1
            if x0: s.ix[max(0, y0 - 1):y1 + 1, x0 - 1] = 1
            if y1 < s.h: s.ix[y1, x0:x1 + 1] = 6
            if x1 < S: s.ix[y0:y1 + 1, x1] = 5
    def frame(s, d=1, x0=0, y0=0, x1=S, y1=None):
        s.raise_(x0, y0, x1, y1 or s.h, d)
    def metal(s, spr):
        s.top = over(s.top, rim(spr.render(), .55, .15))
    def out(s):
        im = paint(s.r, np.clip(s.ix, 0, 6), s.a); return over(im, s.top)

def put_door(name, fn):
    put(f'block/{name}_door_top', lambda: fn()[:S]); put(f'block/{name}_door_bottom', lambda: fn()[S:])

def handle(j, x=25, y=33, m=IRON, ring=False):
    s = Spr(S, j.h)
    if ring: s.blob(x, y - 1, 1.6, 1.6, 0, m); s.ring(x, y + 1.4, 1.7, 3.0, m, k=.6)
    else: s.poly([(x - 1.6, y - 4), (x + 1.6, y - 4), (x + 1.6, y + 4), (x - 1.6, y + 4)], m[1:4], bevel=1); s.blob(x, y - .4, 1.8, 1.8, 0, m[2:], k=.6)
    j.metal(s)
def hinges(j, ys, m=IRON, L=9, x=0):
    s = Spr(S, j.h)
    for y in ys: s.poly([(x, y - 1.5), (x + L - 2, y - 1.2), (x + L, y), (x + L - 2, y + 1.2), (x, y + 1.5)], m[1:5], bevel=1); s.blob(x + 2, y, .7, .7, 0, m[5:6]); s.blob(x + 6, y, .7, .7, 0, m[5:6])
    j.metal(s)

def stile_rail(sp, key):
    j = Join(sp, 64, key=key); j.frame(1); return j
def d_oak():
    j = stile_rail('oak', 'do')
    for (x0, x1) in ((6, 15), (17, 26)):
        for y0, y1 in ((6, 15), (17, 26)): j.hole(x0, y0, x1, y1)
        j.sink(x0 - 1, 32, x1 + 1, 43, 3); j.raise_(x0 + 1, 34, x1 - 1, 41, 1, 4); j.sink(x0 - 1, 46, x1 + 1, 59, 3); j.raise_(x0 + 1, 48, x1 - 1, 57, 1, 4)
    handle(j, 28, 31); hinges(j, (9, 53), L=5); return j.out()
def d_spruce():
    j = Join('spruce', 64, key='ds'); j.boards(8); j.frame(1)
    hinges(j, (9, 32, 55), L=30, x=1); handle(j, 26, 37, ring=True); return j.out()
PAPER = ramp('#c9b48a', '#dfcda3', '#eddfba', '#f7eed3', '#fffbea')
def d_birch():
    j = stile_rail('birch', 'db'); im = None
    j.sink(4, 4, 28, 39, 5); j.sink(4, 43, 28, 60, 3); j.raise_(7, 46, 25, 57, 1, 4)
    pap = paint(PAPER, 1 + np.vstack([strata('paper', 3, 3, (1, 3, 3), octv=3)] * 2)); m = np.zeros((64, S), bool); m[5:38, 5:27] = True
    for x in (15, 16): m[:, x] = False
    for y in (15, 16, 26, 27): m[y] = False
    j.top = over(j.top, pap, m); sh = m & ~np.roll(m, 1, 0); j.top[sh, :3] = PAPER[0]
    handle(j, 28, 40, BRASS); return j.out()
def d_jungle():
    j = Join('jungle', 64, key='dj'); j.boards(8, 4, 28, 30, 64); j.frame(1); y, x = np.mgrid[0:64, 0:S]
    arch = (np.hypot((x - 15.5), (y - 17) * .95) < 11.5) & (y < 18) | ((np.abs(x - 15.5) < 11.5) & (y >= 18) & (y < 25))
    rimm = ((np.hypot((x - 15.5), (y - 17) * .95) < 13) & (y < 18) | ((np.abs(x - 15.5) < 13) & (y >= 18) & (y < 27))) & ~arch
    j.ix[rimm] = np.where((x + y)[rimm] < 34, 1, 5); bars = (np.abs(x - 11.5) < 1.2) | (np.abs(x - 19.5) < 1.2)
    j.a &= ~(arch & ~bars); j.ix[arch & bars] = np.where(x[arch & bars] % 4 < 3, 4, 2)
    j.raise_(2, 28, 30, 33, 1, 3, True); j.raise_(2, 56, 30, 62, 1, 3, True); handle(j, 27, 38); return j.out()
def d_acacia():
    j = stile_rail('acacia', 'da')
    for x0 in (5, 13, 21): j.hole(x0, 6, x0 + 6, 29); j.sink(x0 - 1, 35, x0 + 7, 59, 2)
    j.raise_(3, 30, 29, 34, 1, 4, True); handle(j, 28, 38); hinges(j, (10, 52), L=4); return j.out()
def d_dark_oak():
    j = stile_rail('dark_oak', 'dd')
    for x0, x1 in ((4, 15), (17, 28)):
        for y0, y1 in ((4, 28), (33, 60)): j.sink(x0, y0, x1, y1, 2); j.raise_(x0 + 2, y0 + 3, x1 - 2, y1 - 3, 1, 3)
    handle(j, 28, 32, BRASS); hinges(j, (8, 54), BRASS, 4); return j.out()
def d_mangrove():
    j = stile_rail('mangrove', 'dm'); y, x = np.mgrid[0:64, 0:S]
    for k, r in enumerate((13, 10, 6.5)):
        d = np.maximum(np.abs(x - 15.5), np.where(y < 17, np.hypot(x - 15.5, y - 17), np.where(y > 47, np.hypot(x - 15.5, y - 47), 0)))
        m = np.abs(d - r) < .75; j.ix[m] = np.where((x + y * .5)[m] < 31, 0 if k % 2 == 0 else 6, 5 if k % 2 == 0 else 1)
    s = Spr(S, 64); s.blob(16, 32, 2.6, 3.2, 0, BRASS); j.metal(s); handle(j, 28, 33, BRASS); return j.out()
def d_cherry():
    j = stile_rail('cherry', 'dc'); y, x = np.mgrid[0:64, 0:S]
    for cy in (7, 15, 23):
        for cx in (8, 16, 24):                       # blossom-shaped lights
            dx, dy = x - cx + .5, y - cy + .5; m = (np.abs(dx) + np.abs(dy) < 3.6) if (cx + cy) % 16 == 15 or True else None
            j.a &= ~m; up = np.roll(m, -1, 0) & ~m; dn = np.roll(m, 1, 0) & ~m; j.ix[up] = 1; j.ix[dn] = 6
    for x0 in (3, 12, 21): j.sink(x0, 31, x0 + 8, 60, 4)
    s = Spr(S, 64); s.ring(16, 36, 2.6, 4.2, ramp('#8f8a93', '#c8c3c6', '#f5f0ec')); j.metal(s); return j.out()
def d_pale():
    j = Join('pale_oak', 64, key='dp'); j.boards(8); j.frame(1); hinges(j, (10, 49), IRON[:5], 24, 1); handle(j, 26, 33, ring=True); return j.out()
def d_crimson():
    j = Join('crimson', 64, vert=False, key='dcr'); j.boards(8, horiz=True)
    for y0 in (9, 25, 41, 57): j.raise_(1, y0, 31, y0 + 5, 1, 2, True)
    j.frame(1); s = Spr(S, 64); s.blob(27.4, 34, 1.7, 3, 0, ramp('#8f1513', '#f05a22', '#ffa04a', '#ffe0a0')); j.metal(s); return j.out()
def d_warped():
    j = Join('warped', 64, key='dw'); j.boards(8); j.frame(1); s = Spr(S, 64); v = ramp('#0f7a78', '#1fae9c', '#58dfc0', '#b8ffe2')
    s.stroke([(1, 14), (8, 12), (15, 18), (22, 13), (31, 17)], 2.4, 2.4, v, k=.6); s.stroke([(1, 48), (9, 52), (16, 46), (24, 51), (31, 47)], 2.4, 2.4, v, k=.6)
    s.stroke([(15, 18), (13, 30), (16, 46)], 1.8, 1.6, v, k=.6); j.metal(s); handle(j, 27, 34, v); return j.out()
for n, f in dict(oak=d_oak, spruce=d_spruce, birch=d_birch, jungle=d_jungle, acacia=d_acacia, dark_oak=d_dark_oak, mangrove=d_mangrove, cherry=d_cherry, pale_oak=d_pale, crimson=d_crimson, warped=d_warped).items():
    put_door(n, lru_cache(None)(f))

def trap(sp):
    j = Join(sp, S, key='tr'); r = WOOD[sp]
    if sp == 'oak':
        j.frame(2)
        for a in ((6, 14), (18, 26)):
            for b in ((6, 14), (18, 26)): j.hole(a[0], b[0], a[1], b[1])
    elif sp == 'spruce': j.boards(8); j.frame(1); hinges(j, (8, 24), L=30, x=1)
    elif sp == 'birch':
        j.frame(1); j.sink(5, 5, 27, 27, 5); pap = paint(PAPER, 1 + strata('paper', 3, 3, (1, 3, 3), octv=3)); m = np.zeros((S, S), bool); m[6:26, 6:26] = True
        m[15:17] = False; m[:, 15:17] = False; j.top = over(j.top, pap, m)
    elif sp == 'jungle':
        j.frame(2); y, x = np.mgrid[0:S, 0:S]; R_ = np.hypot(x - 15.5, y - 15.5); bars = (np.abs(x - 11.5) < 1.2) | (np.abs(x - 19.5) < 1.2) | (np.abs(y - 15.5) < 1.6)
        j.ix[(R_ < 12) & (R_ >= 10.6)] = 1; j.a &= ~((R_ < 10.6) & ~bars); m = (R_ < 10.6) & bars; j.ix[m] = 4
    elif sp == 'acacia':
        j.frame(2)
        for x0 in (6, 14, 22): j.hole(x0, 6, x0 + 5, 26)
    elif sp == 'dark_oak':
        j.frame(1)
        for a in ((4, 15), (17, 28)):
            for b in ((4, 15), (17, 28)): j.sink(a[0], b[0], a[1], b[1], 2); j.raise_(a[0] + 2, b[0] + 2, a[1] - 2, b[1] - 2, 1, 3)
    elif sp == 'mangrove':
        j.frame(2); y, x = np.mgrid[0:S, 0:S]; d = np.maximum(np.maximum(np.abs(x - 15.5), np.abs(y - 15.5)), (np.abs(x - 15.5) + np.abs(y - 15.5)) * .74)
        j.ix[np.abs(d - 11) < .8] = 1; j.ix[np.abs(d - 9.8) < .6] = 5; j.a &= ~(d < 6.5); m = (d >= 6.5) & (d < 7.6); j.ix[m] = np.where((x + y)[m] < 31, 1, 6)
    elif sp == 'cherry':
        j.frame(2)
        for a in (6, 13, 20):
            for b in (6, 13, 20): j.hole(a, b, a + 5, b + 5)
    elif sp == 'pale_oak': j.boards(8); j.frame(1); hinges(j, (9,), IRON[:5], 26, 1); s = Spr(); s.ring(16, 25, 1.7, 3.2, IRON); j.metal(s)
    elif sp == 'crimson':
        j = Join(sp, S, vert=False, key='tr'); j.frame(2)
        for y0 in (6, 14, 22): j.hole(5, y0, 27, y0 + 4)
    elif sp == 'warped':
        j.frame(2); y, x = np.mgrid[0:S, 0:S]
        for cx in (9, 22):
            m = np.abs(x - cx - 2.4 * np.sin(y / 4.2)) < 3; m &= (y > 5) & (y < 26); j.a &= ~m; j.ix[np.roll(m, -1, 1) & ~m] = 1; j.ix[np.roll(m, 1, 1) & ~m] = 6
    if sp in ('oak', 'acacia', 'jungle', 'cherry', 'dark_oak'):
        s = Spr(); s.poly([(13, 28.4), (19, 28.4), (19, 31), (13, 31)], IRON[1:5], bevel=1); j.metal(s)
    return j.out()
for sp in SPECIES: put(f'block/{sp}_trapdoor', lambda sp=sp: trap(sp))

# ---- bamboo ----------------------------------------------------------------------
BAMG = ramp('#2f4a14', '#43641a', '#5a7f22', '#73982f', '#8db044', '#a9c861', '#c9df8c')
def canes(rmp, key, w=4, vert=True, n=S, tone=1):
    """Bundled cane with nodes."""
    y, x = np.mgrid[0:n, 0:n]; 
    if not vert: x, y = y, x
    c = x // w; l = x % w; prof = {4: (4, 5, 3, 1), 8: (3, 5, 6, 5, 4, 3, 2, 0)}[w]
    ix = np.array(prof)[l]; g = rng('cane', key); no = g.integers(0, 16, 16)[c % 16] ; t = g.integers(-tone, 1, 16)[c % 16]
    ix = ix + t; yy = (y + no) % 16
    ix = np.where(yy == 0, np.minimum(6, ix + 1), ix); ix = np.where(yy == 1, 1, ix)
    ix = np.where((yy > 9) & (l == 1) & (w == 4), ix - 1, ix); return np.clip(ix, 0, 6)
put('block/bamboo_block', lambda: paint(BAMG, canes(BAMG, 'bb', 8)))
put('block/stripped_bamboo_block', lambda: paint(WOOD['bamboo'], canes(BAMG, 'sbb', 8)))
def cane_top(r):
    ix = np.full((S, S), 1); s = Spr(wrap=True); im = paint(r, ix)
    for j in range(4):
        for i in range(4):
            cx, cy = i * 8 + 4, j * 8 + 4; s.blob(cx, cy, 3.8, 3.8, 0, r[1:], k=.3, amb=.62); s.blob(cx, cy, 2.2, 2.2, 0, WOOD['bamboo'][1:5], k=-.4); s.blob(cx, cy, 1., 1., 0, r[:1])
    return over(im, s.render())
put('block/bamboo_block_top', lambda: cane_top(BAMG)); put('block/stripped_bamboo_block_top', lambda: cane_top(WOOD['bamboo']))
@lru_cache(None)
def bam_planks():
    ix = canes(None, 'bpl', 4, vert=False); y = np.arange(S)[:, None]; ix = np.where(y % 8 == 7, 0, ix)
    for i, j in enumerate((10, 26, 4, 18)): ix[i * 8:i * 8 + 7, j] = 1; ix[i * 8:i * 8 + 7, j + 1] = 6
    return paint(WOOD['bamboo'], ix)
put('block/bamboo_planks', bam_planks)
@tex('block/bamboo_mosaic')
def bam_mosaic():
    H, Vv = canes(None, 'bm1', 4, False), canes(None, 'bm2', 4, True); ix = H.copy()
    y, x = np.mgrid[0:S, 0:S]; m = ((x // 16 + y // 16) % 2) == 1; ix = np.where(m, Vv, H)
    lx, ly = x % 16, y % 16; ix = np.where((lx == 15) | (ly == 15), 0, ix); return paint(WOOD['bamboo'], ix)
def bj(h=S, key='b'):
    j = Join.__new__(Join); j.sp = 'oak'; j.h = h; j.r = WOOD['bamboo']; c = canes(None, key, 4)
    j.ix = np.vstack([c] * (h // S)); j.G = np.zeros((h, S), int); j.a = np.ones((h, S), bool); j.top = np.zeros((h, S, 4)); return j
def cane_frame(j, x0, y0, x1, y1):
    H = np.vstack([canes(None, 'cf', 4, False)] * 2); 
    j.ix[y0:y0 + 4, x0:x1] = H[0:4, x0:x1]; j.ix[y1 - 4:y1, x0:x1] = H[0:4, x0:x1]
@lru_cache(None)
def d_bamboo():
    j = bj(64, 'db'); cane_frame(j, 0, 0, 32, 64); j.ix[30:34] = np.vstack([canes(None, 'cf', 4, False)])[:4]
    j.hole(8, 8, 24, 26); y, x = np.mgrid[0:64, 0:S]; lat = ((x + y) % 8 < 2) | ((x - y) % 8 < 2); m = (x >= 8) & (x < 24) & (y >= 8) & (y < 26) & lat
    j.a |= m; j.ix[m] = np.where((x + y)[m] % 8 < 2, 5, 3); j.sink(8, 38, 24, 58); s = Spr(S, 64); s.ring(26, 35, 1.2, 2.8, WOOD['bamboo'][:4]); j.metal(s); return j.out()
put_door('bamboo', d_bamboo)
@tex('block/bamboo_trapdoor')
def t_bamboo():
    j = bj(S, 'tb'); cane_frame(j, 0, 0, 32, 32); j.hole(6, 6, 26, 26); y, x = np.mgrid[0:S, 0:S]; m = (x >= 6) & (x < 26) & (y >= 6) & (y < 26) & (((x + y) % 8 < 2) | ((x - y) % 8 < 2)); j.a |= m; j.ix[m] = np.where((x + y)[m] % 8 < 2, 5, 3); return j.out()

# ---- foliage ---------------------------------------------------------------------
FOL = ramp('#46525a', '#5d6c6b', '#78877b', '#93a08a', '#afb89a', '#cdcfab', '#e9e3bd')          # tinted by biome
def canopy(key, rmp, n=(46, 44, 24), L=(5.5, 7.5), wd=(3.4, 4.4), ang=(0, 6.28), rib=True, extra=None, bend=.6, droop=0., thresh=.5):
    """Layered leaves: dark understory, body, sunlit top sprays - with real gaps to the sky."""
    s = Spr(wrap=True); g = rng('can', key); N = len(rmp)
    for lay, cnt in enumerate(n):
        for p in poisson(cnt, (key, lay), 6):
            x, y = p * S; a = g.uniform(*ang) if droop == 0 else np.pi / 2 + g.normal(0, droop)
            l = g.uniform(*L) * (1.05 - .1 * lay); k = min(N - 3, lay + (lay > 0) * int(g.random() < .5))
            s.leaf(x - np.cos(a) * l / 2, y - np.sin(a) * l / 2, x + np.cos(a) * l / 2, y + np.sin(a) * l / 2, g.uniform(*wd), rmp[k:k + 3], bend=g.uniform(-bend, bend), rib=(.99 if rib and lay else False))
    if extra: extra(s, g)
    return s.render(thresh)
put('block/oak_leaves', lambda: canopy('oak', FOL, (40, 38, 20)))
put('block/dark_oak_leaves', lambda: canopy('doak', FOL[:6], (44, 40, 20), L=(6, 8), wd=(4, 5.2)))
put('block/birch_leaves', lambda: canopy('birch', FOL, (62, 60, 38), L=(3.6, 5), wd=(2.8, 3.4), rib=False))
put('block/acacia_leaves', lambda: canopy('aca', FOL, (90, 80, 46), L=(3.2, 4.6), wd=(1.7, 2.2), rib=False, ang=(-.7, .7)))
def jf(s, g):
    for x, y in ((9, 21), (25, 8)):
        s.blob(x + .4, y + .6, 2.5, 2.7, 0, ramp('#4a3320')); s.blob(x, y, 2.1, 2.3, 0, ramp('#a5682a', '#d9a441', '#f7dc7c'))
put('block/jungle_leaves', lambda: canopy('jun', FOL, (24, 22, 12), L=(8.5, 11.5), wd=(4.6, 6), extra=jf, bend=1.2))
put('block/mangrove_leaves', lambda: canopy('man', FOL, (34, 32, 17), L=(7, 9.5), wd=(3, 3.8), droop=.45))
def spruce_leaves():
    s = Spr(wrap=True); g = rng('sprl')
    for lay, n in enumerate((26, 24, 12)):
        for p in poisson(n, ('sprl', lay)):
            x, y = p * S; a = np.pi / 2 + g.normal(0, .75); L = g.uniform(6, 9); k = lay + int(g.random() < .4)
            d = np.array([np.cos(a), np.sin(a)]); nr = np.array([-d[1], d[0]])
            for t in np.linspace(0, 1, 6):
                b = np.array([x, y]) + d * L * t
                for sg in (-1, 1):
                    e = b + (d * .75 + nr * sg) * (2.5 - 1.2 * t); s.stroke([b, e], 1.05, .7, FOL[min(6, k + (1 if sg * (nr @ LIGHT) > 0 else 0))][None])
            s.stroke([(x, y), tuple(np.array([x, y]) + d * L)], .9, .7, FOL[max(0, k - 1)][None])
    return s.render(.42)
put('block/spruce_leaves', spruce_leaves)
PINK = ramp('#9c4a78', '#c26a95', '#dd8bb0', '#efaac8', '#f9c8db', '#ffe2ea', '#fff6f3')
def blossoms(s, g, pts, rmp, r=2.4, heart=('#f7d46b', '#fff3b5'), lo=2):
    for x, y in pts:
        a0 = g.uniform(0, 1.2); k = int(g.integers(lo, len(rmp) - 2))
        s.blob(x + .5, y + .7, r * 1.15, r * 1.1, 0, rmp[:1])
        for i in range(5):
            a = a0 + i * 2 * np.pi / 5; s.blob(x + np.cos(a) * r * .62, y + np.sin(a) * r * .62, r * .52, r * .46, a, rmp[k:k + 3], amb=.55, k=.4)
        s.blob(x, y, r * .28, r * .28, 0, ramp(*heart))
def cherry_ex(s, g):
    blossoms(s, g, poisson(17, 'chb') * S, PINK, 2.7)
put('block/cherry_leaves', lambda: canopy('che', PINK[:6], (50, 44, 0), L=(3.6, 5), wd=(3.2, 4), rib=False, extra=cherry_ex))
AZ = ramp('#26351c', '#374c21', '#4c652a', '#648035', '#7f9b45', '#9eb65e', '#c2d387')
MAG = ramp('#5e1d63', '#86308a', '#ad4bab', '#cd70c4', '#e79cda', '#f9cdea')
put('block/azalea_leaves', lambda: canopy('azl', AZ, (46, 42, 24), L=(5, 6.5), wd=(3.2, 4)))
AZF = [(5, 6), (19, 4), (28, 14), (11, 17), (22, 25), (4, 27)]
put('block/flowering_azalea_leaves', lambda: canopy('azl', AZ, (46, 42, 24), L=(5, 6.5), wd=(3.2, 4), extra=lambda s, g: blossoms(s, g, AZF, MAG, 2.9, ('#ffd9a0', '#fff3d0'))))
PALEL = ramp('#4d5a55', '#616f67', '#78867b', '#909d8e', '#a9b3a1', '#c3cab7', '#dfe2d1')
put('block/pale_oak_leaves', lambda: canopy('pal', PALEL, (38, 36, 18), L=(6, 8.5), wd=(2.8, 3.8), droop=.5))
