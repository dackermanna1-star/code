"""Earth, stone, sand, snow and everything the world is dug from."""
from mats import *
from reg import tex, put, Anim

# ---- signature ramps -------------------------------------------------------
STONE = ramp('#4d4d5c', '#5f606d', '#71737e', '#81848c', '#92959a', '#a5a7a8', '#bcbcb6')
DIRT = ramp('#46292a', '#5b3730', '#714838', '#865a42', '#9b6d4d', '#b1845c', '#c69d70')
DEEP = ramp('#25242f', '#32323e', '#40414c', '#4e505a', '#5e6067', '#717378', '#87888a')
TUFF = ramp('#3d4048', '#4d5253', '#5f655f', '#70766b', '#838878', '#989b87', '#b0b09b')
SAND = ramp('#b99a6d', '#cdb07d', '#dac18b', '#e4cf9b', '#ecdbab', '#f4e7bf', '#fbf3d6')
RSAND = ramp('#87401f', '#a04e23', '#b45d29', '#c26b30', '#cd7b3c', '#d98f4e', '#e6a968')
GRASS = ramp('#565f63', '#6f7a75', '#889184', '#a0a792', '#b9bba0', '#d3cfae', '#ebe2bd')   # tinted by biome
SNOWR = ramp('#b9c9e4', '#cfdcef', '#e0e9f6', '#edf3fa', '#f7f9fb', '#fffdf7')
MOSS = ramp('#2c3d27', '#3c5329', '#4f6a2c', '#648132', '#7c973d', '#97ad50', '#b5c46c')

# ---- stone -----------------------------------------------------------------
@lru_cache(None)
def stone_ix(v=0):
    ix = strata(('stone', v), 2, 5, (4, 14, 34, 32, 13, 3), warp=.09)
    ix = np.clip(ix, 0, 5)
    ix = cracks(ix, ('stone', v), 4 + v % 2, (4, 9), 1, 1, .3, top=5)
    return ix

def stone(v=0):
    return paint(STONE[1:], stone_ix(v))

for i, n in enumerate(['stone', 'stone_1', 'stone_2', 'stone_3']):
    put('block/' + n, lambda i=i: stone(i))

def speckled(key, rmp, w, blot, flecks, fx=4, fy=4):
    """Granite-like rock: soft clouds + interlocking mineral grains."""
    base = strata(key, fx, fy, w, warp=.08, octv=3)
    V = Vor(poisson(blot, (key, 'g')), warp=(fbm(6, 6, 2, (key, 5)) * .02, fbm(6, 6, 2, (key, 6)) * .02))
    t = rng(key, 'v').uniform(-1, 1, V.n)
    g = down(np.where(V.edge < .02, 0, t[V.id]))
    ix = base + (g > .62) * 1 - (g < -.62) * 1
    ix = clean(np.clip(ix, 0, len(rmp) - 1), 2)
    for d, n in flecks:
        ix = speck(ix, (key, d), n, d, (2, 3), len(rmp) - 1)
    return ix

GRANITE = ramp('#5e3532', '#774640', '#8f5849', '#a46b57', '#b67f68', '#c99680', '#dcb49c')
DIORITE = ramp('#7f8290', '#9a9ca6', '#b4b5ba', '#c9c9c9', '#dadad6', '#e9e8e2', '#f7f5ec')
ANDESITE = ramp('#55595f', '#676b6e', '#787c7c', '#898d8a', '#9b9e98', '#aeb0a7', '#c4c4b8')

put('block/granite', lambda: paint(GRANITE, speckled('granite', GRANITE, (4, 16, 30, 30, 14, 5), 60, [(-2, 7), (2, 9)])))
put('block/diorite', lambda: paint(DIORITE, speckled('diorite', DIORITE, (3, 10, 22, 32, 24, 8), 48, [(-3, 11), (1, 6)])))
put('block/andesite', lambda: paint(ANDESITE, speckled('andesite', ANDESITE, (4, 16, 32, 30, 13, 4), 54, [(-1, 8), (1, 8)], 3, 5)))

def polished(rmp, key, w=(8, 24, 36, 24, 8), frame=True):
    """Cut slab: calm honed face, bevelled border."""
    ix = 1 + strata(key, 3, 3, w, octv=3, warp=.1)
    y, x = np.mgrid[0:S, 0:S]
    ix = np.clip(ix, 2, 4)
    o = ix
    tl = (x <= 1) | (y <= 1); br = (x >= 30) | (y >= 30)
    o = np.where(tl & ~br, ix + 1, o); o = np.where(br & ~tl, ix - 1, o)
    o = np.where((x == 0) | (y == 0), np.where(br, 3, 5), o)
    o = np.where((x == 31) | (y == 31), np.where((x <= 1) | (y <= 1), 2, 1), o)
    return paint(rmp, np.clip(o, 0, 6))

put('block/polished_granite', lambda: polished(GRANITE, 'pgran'))
put('block/polished_diorite', lambda: polished(DIORITE, 'pdior'))
put('block/polished_andesite', lambda: polished(ANDESITE, 'pand'))

# ---- cobble ----------------------------------------------------------------
COB_A = STONE
COB_B = ramp('#4b4654', '#5e5966', '#726d77', '#868187', '#9a9696', '#b0aba6', '#c8c2b7')
COB_C = ramp('#474f58', '#59626a', '#6c767b', '#80898b', '#959d9b', '#abb1ab', '#c4c7bd')

@lru_cache(None)
def cobble(v=0):
    pts = jgrid(4, 4, .27, ('cob', v))
    ix, ident, gp = stones(pts, ('cob', v), gap=.05, dome=.17, k=1.25, tone=.10, steps=7, rough=.05)
    return ix, ident, gp

def mossify(img, key, amt=.42, gp=None, rmp=MOSS, fx=3):
    """Moss that gathers in the joints and spills over the stones with a lit upper edge."""
    f = down(fbm(fx, fx, 3, (key, 'moss')))
    if gp is not None:
        f = f + .38 * blur(gp.astype(float), 1.1)
    m = f > np.quantile(f, 1 - amt)
    m = clean(m.astype(int), 2) > 0
    t = strata((key, 'mt'), 7, 7, (18, 28, 28, 18, 8), octv=2)
    edge_d = m & ~np.roll(m, -1, 0); edge_u = m & ~np.roll(m, 1, 0)
    t = np.clip(np.where(edge_u, t + 1, np.where(edge_d, 0, t)), 0, 5)
    o = img.copy(); o[m] = paint(rmp, t + 1)[m]
    under = ~m & np.roll(m, 1, 0)
    o[under, :3] = unlab(lab(o[under, :3]) * .84 + INK * .16)
    return o

def cobblestone(v=0):
    ix, ident, gp = cobble(v)
    return multi([COB_A, COB_B, COB_C, COB_A], ident, ix)

put('block/cobblestone', cobblestone)
put('block/cobblestone_1', lambda: cobblestone(3))
put('block/cobblestone_2', lambda: cobblestone(7))
put('block/mossy_cobblestone', lambda: mossify(cobblestone(0), 'mcob', .44, cobble(0)[2]))
put('block/mossy_cobblestone_1', lambda: mossify(cobblestone(3), 'mcob1', .5, cobble(3)[2]))

# ---- dressed stone ---------------------------------------------------------
def ashlar(rmp, key, rows=2, cols=1, offs=(0, 16), gap=1, w=(10, 28, 36, 20, 6), tone=1, chips=4, base=1, hl=1):
    id_, lx, ly, bw, bh, mort = bond(rows, cols, offs, gap)
    ix = base + strata(key, 3, 5, w, octv=3, warp=.08)
    tn = rng(key, 'bt').integers(-tone, tone + 1, 128)[id_]
    ix = np.clip(np.clip(ix, base + 1, base + 3) + np.where(rng(key, 'half').random(128)[id_] < .6, 0, tn), 1, 5)
    ix = cracks(ix, (key, 'c'), chips, (3, 6), 1, 0, .5, top=6)
    ix = bevel(ix, lx, ly, bw, bh, hl, 1)
    # soft inner arris so the block face reads as cushioned
    ix = np.where((ly == bh - 2) & (lx > 1) & (lx < bw - 1), ix - (rng(key, 'ar').random(ix.shape) < .55), ix)
    # nibbled corners
    corner = ((lx == 0) | (lx == bw - 1)) & ((ly == 0) | (ly == bh - 1))
    ix = np.where(corner, 1, ix)
    ix = np.where(mort, 0, ix)
    return np.clip(ix, 0, len(rmp) - 1), (id_, lx, ly, bw, bh, mort)

def break_up(ix, key, info, n=2):
    """Cracked brickwork: branching fractures with lit lips."""
    g = rng(key, 'brk'); o = ix.copy()
    id_, lx, ly, bw, bh, mort = info
    for _ in range(n):
        x, y = float(g.integers(4, 28)), float(g.integers(0, 32)); a = g.uniform(.6, 2.5)
        for br in range(3):
            px, py, aa = x, y, a + (br - 1) * 1.3
            for i in range(int(g.integers(7, 15))):
                X, Y = int(px) % S, int(py) % S
                o[Y, X] = 0
                if not mort[Y, (X + 1) % S]:
                    o[Y, (X + 1) % S] = min(6, max(o[Y, (X + 1) % S] + (1 if o[Y, (X + 1) % S] else 0), 0))
                px += np.cos(aa); py += np.sin(aa); aa += g.uniform(-.5, .5)
    return o

SB = STONE
@lru_cache(None)
def sbricks(v=0):
    return ashlar(SB, ('sbrick', v))

put('block/stone_bricks', lambda: paint(SB, sbricks()[0]))
put('block/stone_bricks_1', lambda: paint(SB, sbricks(4)[0]))
put('block/stone_bricks_2', lambda: paint(SB, sbricks(9)[0]))
put('block/cracked_stone_bricks', lambda: paint(SB, break_up(sbricks()[0], 'csb', sbricks()[1], 3)))
put('block/mossy_stone_bricks', lambda: mossify(paint(SB, sbricks()[0]), 'msb', .38, sbricks()[1][5]))
put('block/mossy_stone_bricks_1', lambda: mossify(paint(SB, sbricks(4)[0]), 'msb1', .46, sbricks(4)[1][5]))

def frame_rings(rmp, key, rings, face=None):
    """Concentric carved mouldings. rings: list of index offsets from outside in (d = dist to edge)."""
    y, x = np.mgrid[0:S, 0:S]
    d = np.minimum(np.minimum(x, 31 - x), np.minimum(y, 31 - y))
    ix = 1 + np.clip(strata(key, 3, 4, (10, 28, 36, 20, 6), octv=3), 1, 3)
    tl = (np.minimum(x, y) < np.minimum(31 - x, 31 - y))
    for i, r in enumerate(rings):
        if r is None: continue
        hi, lo = r
        ix = np.where(d == i, np.where(tl, ix + hi, ix + lo), ix)
    return np.clip(ix, 0, len(rmp) - 1), d, x, y, tl

@tex('block/chiseled_stone_bricks')
def chiseled_stone_bricks():
    ix, d, x, y, tl = frame_rings(STONE, 'chsb', [(1, -2), (1, -1), None, (-3, -3), (-2, 2), None, None, (1, -1), (-3, -3), (-2, 2)])
    cx, cy = x - 15.5, y - 15.5
    r = np.hypot(cx, cy)
    # a carved ring with a four-petal heartwood knot in the centre
    ix = np.where((r < 7.2), 2, ix)
    pet = np.abs(np.sin(2 * np.arctan2(cy, cx))) * 5.4 > r
    ix = np.where(pet, np.where(cx + cy < 0, 5, 4), ix)
    ix = np.where(r < 1.6, 6, ix)
    return paint(STONE, ix)

@tex('block/smooth_stone')
def smooth_stone():
    return polished(ramp('#6b6d78', '#7d808a', '#8f9298', '#9da0a3', '#abadae', '#bdbebb', '#d0cfc7'), 'smst')

@tex('block/smooth_stone_slab_side')
def sss():
    im = smooth_stone(); r = ramp('#6b6d78', '#7d808a', '#8f9298', '#9da0a3', '#abadae', '#bdbebb', '#d0cfc7')
    im[15, :, :3] = r[1]; im[16, :, :3] = r[5]; im[15, :1, :3] = r[2]
    return im

# ---- dirt ------------------------------------------------------------------
@lru_cache(None)
def dirt_ix(v=0):
    V = Vor(poisson(64, ('dirt', v)), warp=(fbm(5, 5, 2, ('dw', v)) * .03, fbm(5, 5, 2, ('dw2', v)) * .03))
    h = smooth(V.edge, 0, .12) ** .8
    t = rng('dirt', v, 't').uniform(-1, 1, V.n)[V.id]
    f = .32 * light(blur(h, 1.4), 1.) + .30 * t + .6 * level(fbm(3, 3, 3, ('dirt', v, 'f')))
    return clean(qw(down(f), (7, 20, 30, 26, 13, 4)), 2)

PEB = ramp('#6b5a58', '#8a7a72', '#a8998b', '#c4b7a3')
def dirt(v=0, peb=5):
    im = paint(DIRT, dirt_ix(v))
    if peb:
        im = over(im, pebble_layer(('dirt', v), peb, (.9, 1.6), PEB, shadow=DIRT[0]))
    return im
for i, n in enumerate(['dirt', 'dirt_1', 'dirt_2']):
    put('block/' + n, lambda i=i: dirt(i, 4 + i))

@tex('block/coarse_dirt')
def coarse_dirt():
    im = paint(ramp('#3e2828', '#51362f', '#654738', '#785843', '#8b6a4f', '#a07f60', '#b69874'), dirt_ix(5))
    im = over(im, pebble_layer('coarse', 13, (1.2, 2.6), ramp('#5d5353', '#7a6d66', '#96897b', '#b1a490', '#c9bea7'), shadow=hexrgb('#38242a')))
    return im

ROOT = ramp('#6d4a3a', '#97694a', '#bd8f62', '#dab886')
@tex('block/rooted_dirt')
def rooted_dirt():
    im = dirt(1, 0); s = Spr(wrap=True); g = rng('rooted')
    for p in poisson(7, 'rooted'):
        x, y = p * S; pts = [(x, y)]
        a = g.uniform(.9, 2.2)
        for _ in range(4):
            a += g.uniform(-.7, .7); pts.append((pts[-1][0] + np.cos(a) * 3.6, pts[-1][1] + np.sin(a) * 3.6))
        off = np.array(pts) + (.7, .9)
        s.stroke(off, 1.6, .6, DIRT[:1])
        s.stroke(pts, 1.7, .7, ROOT, k=.6)
    return over(im, s.render())

# ---- grass & friends --------------------------------------------------------
def turf(key, rmp, n=190, ln=(3.0, 5.6), w=(1.3, 2.0), dirs=None, base=(1, 2), clumps=9, spread=1.0):
    """A lawn painted blade by blade; blades fan out from soft tufts so repeats dissolve."""
    s = Spr(wrap=True); g = rng('turf', key)
    under = strata((key, 'u'), 4, 4, (1, 1), octv=2)
    c = poisson(clumps, (key, 'c')) * S
    P = poisson(n, (key, 'p'), 8) * S
    P = P[np.argsort(P[:, 1] + g.uniform(-5, 5, n))]
    tone = fbm(2, 2, 2, (key, 'tone'), w=S)
    for x, y in P:
        d = np.array([x, y]) - c; d -= np.round(d / S) * S
        i = np.argmin((d ** 2).sum(1)); v = d[i]
        a = np.arctan2(v[1] * .6 - 2.2, v[0]) + g.uniform(-.55, .55) * spread
        L = g.uniform(*ln)
        t = .5 + .55 * tone[int(y) % S, int(x) % S] + g.uniform(-.24, .24)
        k = int(np.clip(round(t * (len(rmp) - 3)) , 0, len(rmp) - 3))
        s.leaf(x, y, x + np.cos(a) * L, y + np.sin(a) * L, g.uniform(*w), rmp[k:k + 3], rib=False, bend=g.uniform(-.4, .4))
    r = s.render(.4)
    return over(paint(rmp, under + base[0]), r)

LAWN = mix(GRASS, GRASS[3], .42)          # tops carpet whole hillsides, so they get a quieter ramp than the side fringe
@lru_cache(None)
def grass_top(v=0):
    return turf(('gt', v), LAWN)
for i, n in enumerate(['grass_block_top', 'grass_block_top_1', 'grass_block_top_2', 'grass_block_top_3']):
    put('block/' + n, lambda i=i: grass_top(i))

def fringe(key, rmp, depth=(5, 12), n=26, w=(2.2, 3.4), roots=True):
    """Blades spilling over a block edge."""
    s = Spr(wrap=False); g = rng('fringe', key)
    xs = (np.arange(n) + g.uniform(-.3, .3, n)) * S / n + .6
    s.put(s.y < 3.2, rmp[2:4], (np.sin(s.x * 1.7) + 1) / 2)
    order = g.permutation(n)
    dep = .5 + .5 * np.interp(xs, np.arange(S), perlin(4, 1, (key, 'd'), w=S, h=1)[0] * 1.6)
    for j, i in enumerate(order):
        L = depth[0] + (depth[1] - depth[0]) * np.clip(dep[i] + g.uniform(-.25, .25), 0, 1)
        k = int(g.integers(1, len(rmp) - 2)) if j > n // 3 else int(g.integers(0, 2))
        for ox in (-S, 0, S):
            s.leaf(xs[i] + ox, -1.5, xs[i] + ox + g.uniform(-1.2, 1.2) * (1 if ox == 0 else 1), L, g.uniform(*w), rmp[k:k + 3], rib=False, belly=.3)
    s.leaf  # noqa
    im = s.render(.45)
    return im

@lru_cache(None)
def grass_fringe():
    return fringe('gfr', GRASS)

def drop_shadow(base, top, d=1, k=.30):
    m = top[..., 3] > 127
    sh = np.zeros_like(m)
    for i in range(1, d + 1):
        sh |= np.roll(m, i, 0) & (np.arange(S)[:, None] >= i)
    sh &= ~m
    o = base.copy(); o[sh, :3] = unlab(lab(o[sh, :3]) * (1 - k) + INK * k)
    return o

put('block/grass_block_side_overlay', lambda: grass_fringe())

@tex('block/grass_block_side')
def grass_side():
    f = grass_fringe(); im = drop_shadow(dirt(0, 4), f, 2, .28)
    g = f.copy(); g[..., :3] = f[..., :3] * hexrgb('#91bd59') / 255
    return over(im, g)

@lru_cache(None)
def snow_ix(v=0):
    f = fbm(2, 3, 3, ('snow', v), warp=(perlin(2, 2, 'snw') * .08, perlin(2, 2, 'snh') * .08))
    ix = 1 + clean(qw(down(.6 * light(blur(f, 5), 5) + .5 * f), (10, 30, 36, 24)), 3)
    return speck(ix, ('snowf', v), 5, 2, (1, 1), 5)
put('block/snow', lambda: paint(SNOWR, snow_ix()))

@tex('block/grass_block_snow')
def grass_snow():
    s = Spr(); g = rng('snowfr')
    s.put(s.y < 6, SNOWR[3:5], fbm(3, 2, 2, 'sfr') * .5 + .5)
    for i in range(9):
        x = (i + .5) * S / 9 + g.uniform(-.7, .7); r = g.uniform(2.2, 3.1)
        for ox in (-S, 0, S):
            s.blob(x + ox, 5.2 + g.uniform(-.6, 2.0), r, r * g.uniform(.9, 1.35), 0, SNOWR, amb=.62, k=.45)
    f = s.render()
    f[:4] = paint(SNOWR, snow_ix())[:4]
    return over(drop_shadow(dirt(0, 4), f, 2, .28), f)

PODZ = ramp('#3a2320', '#532f22', '#6e4126', '#8a562c', '#a56d37', '#bf8748', '#d6a561')
MYC = ramp('#463a4a', '#57495a', '#6a5b69', '#7d6e78', '#928489', '#aa9d9b', '#c5b9ae')
@lru_cache(None)
def podzol_top():
    im = turf('podz', PODZ, n=150, ln=(3, 5.5), w=(1.2, 1.8), spread=3.2)
    s = Spr(wrap=True); g = rng('podleaf')
    LEAF = [ramp('#6b3a20', '#a85f2a', '#d18a3d'), ramp('#59411f', '#8d6b2f', '#b8934a'), ramp('#5e2a22', '#8f4429', '#b9683a')]
    for p in poisson(9, 'podl'):
        a = g.uniform(0, 6.28); x, y = p * S
        s.leaf(x, y, x + np.cos(a) * 4.6, y + np.sin(a) * 4.6, 3, LEAF[g.integers(3)], rib=.1)
    return over(im, rim(s.render(), .3, .0, True))
put('block/podzol_top', podzol_top)

def capped(key, rmp, depth, n=24, w=(2.2, 3.2), body=None, k=.28):
    f = fringe(key, rmp, depth, n, w)
    return over(drop_shadow(dirt(0, 4) if body is None else body, f, 2, k), f)
put('block/podzol_side', lambda: capped('podz', PODZ, (4, 9)))

@lru_cache(None)
def mycelium_top():
    im = paint(MYC, 1 + strata('myc', 3, 3, (10, 25, 35, 22, 8), octv=3))
    s = Spr(wrap=True); g = rng('myc')
    for p in poisson(15, 'myc'):       # silver threads
        x, y = p * S; a = g.uniform(0, 6.28); pts = [(x, y)]
        for _ in range(3):
            a += g.uniform(-.8, .8); pts.append((pts[-1][0] + np.cos(a) * 2.6, pts[-1][1] + np.sin(a) * 2.6))
        s.stroke(pts, 1.1, .7, MYC[4:])
    im = over(im, s.render(.4))
    s = Spr(wrap=True)
    for p in poisson(9, 'mycd'):       # button caps
        x, y = p * S; r = g.uniform(1.1, 1.9)
        s.blob(x + .4, y + .7, r + .2, r * .8 + .2, 0, MYC[:1]); s.blob(x, y, r, r * .8, 0, ramp('#7d6577', '#ad93a0', '#d7c3c1', '#f1e6d8'), k=.6)
    return over(im, s.render())
put('block/mycelium_top', mycelium_top)
put('block/mycelium_side', lambda: capped('myc', MYC, (4, 9)))

PATH = ramp('#6b5033', '#806240', '#94764c', '#a78958', '#b79b67', '#c7ad7a', '#d8c293')
@lru_cache(None)
def path_top():
    ix = strata('path', 3, 3, (6, 20, 32, 28, 14), octv=3)
    y, x = np.mgrid[0:S, 0:S]
    im = paint(PATH, ix + 1)
    im = over(im, pebble_layer('path', 12, (1.3, 2.7), ramp('#8a7350', '#a38b62', '#b9a277', '#cdb98f', '#dfcfa8'), shadow=PATH[0]))
    return im
put('block/dirt_path_top', path_top)
@tex('block/dirt_path_side')
def path_side():
    im = dirt(0, 4); s = Spr()
    g = rng('pside'); top = path_top()
    n = np.round(4 + 1.6 * perlin(5, 1, 'pside', w=S, h=1)[0] + .5).astype(int)
    o = im.copy()
    for xx in range(S):
        d = n[xx] + 1
        o[2:2 + d, xx] = top[2:2 + d, xx]; o[2 + d, xx, :3] = DIRT[0]; o[2, xx, :3] = PATH[6]; o[:2, xx] = top[:2, xx]
    return o

FARM = ramp('#4a2f27', '#5f3e30', '#76503b', '#8d6447', '#a37a56', '#b99169')
MOISTF = ramp('#25161a', '#331f1f', '#432a25', '#54372c', '#664634', '#7b5840')
def farmland(rmp, key):
    """Ploughed furrows, one ridge every 8px, crumbled along the crest."""
    x, y = grid()
    w = fbm(4, 4, 3, key) * .022
    r = np.cos((y + w) * 2 * np.pi * 4)
    V = Vor(poisson(70, key))
    h = .8 * r + .35 * smooth(V.edge, 0, .1) + .3 * fbm(8, 8, 2, (key, 1))
    lit = light(blur(h, 1.3), .5)
    v = down(.42 + .26 * lit + .22 * r + .05 * rng(key).uniform(-1, 1, V.n)[V.id])
    return paint(rmp, clean(q(np.clip(v, 0, .999), 6), 1))
put('block/farmland', lambda: farmland(FARM, 'farm'))
put('block/farmland_moist', lambda: farmland(MOISTF, 'farm'))

MUD = ramp('#26222b', '#312d35', '#3e393e', '#4b4648', '#5a5552', '#6d675f', '#8b8779')
@lru_cache(None)
def mud_ix():
    f = fbm(3, 3, 3, 'mud', warp=(perlin(2, 2, 'mw') * .12, perlin(2, 2, 'mw2') * .12))
    v = .55 * light(blur(f, 3), 3.5) + .4 * f
    return clean(qw(down(v), (8, 24, 34, 22, 9, 3)), 2)
put('block/mud', lambda: paint(MUD, mud_ix()))
PMUD = ramp('#5f4336', '#745340', '#89654c', '#9b7758', '#ac8867', '#be9c7a', '#d1b390')
@tex('block/packed_mud')
def packed_mud():
    ix = 1 + strata('pmud', 4, 4, (8, 24, 34, 24, 10), octv=3)
    im = paint(PMUD, ix); s = Spr(wrap=True); g = rng('straw')
    for p in poisson(16, 'straw'):
        a = g.uniform(-.6, .6) + (np.pi / 2 if g.random() < .3 else 0); x, y = p * S; L = g.uniform(3, 5.5)
        s.stroke([(x + .3, y + .8), (x + np.cos(a) * L + .3, y + np.sin(a) * L + .8)], 1., 1., PMUD[:1])
        s.stroke([(x, y), (x + np.cos(a) * L, y + np.sin(a) * L)], 1.05, 1., ramp('#b8965f', '#d9bd84', '#ecd8a4'))
    return over(im, s.render(.45))
@tex('block/mud_bricks')
def mud_bricks():
    ix, _ = ashlar(PMUD, 'mudb', 4, 2, (0, 8), 1, tone=1, chips=5)
    return paint(ramp('#5a4238', '#735440', '#89674c', '#9c7a59', '#ad8c68', '#bfa07c', '#d2b793'), ix)

CLAY = ramp('#7f889b', '#8e97a9', '#9ca5b4', '#a9b1bd', '#b7bdc5', '#c6cacd', '#d8d8d5')
put('block/clay', lambda: paint(CLAY, 1 + clean(qw(down(fbm(2, 5, 3, 'clay', warp=(perlin(2, 2, 'cw') * .1, perlin(2, 2, 'cv') * .1))), (8, 26, 36, 22, 8)), 3)))

# ---- sand & gravel ---------------------------------------------------------
@lru_cache(None)
def sand_ix(v=0):
    """Wind ripples, very soft; a few glints."""
    x, y = grid()
    wv = fbm(2, 2, 2, ('sand', v)) * .16
    r = np.sin((y * 3 + x + wv * 3.2) * 2 * np.pi)
    f = .10 * r + .8 * level(fbm(5, 6, 3, ('sand2', v))) + .30 * fbm(14, 14, 1, ('sand3', v))      # ripples stay faint: strong ones line up into a grid across a dune
    ix = 1 + clean(qw(down(f), (9, 26, 36, 22, 7)), 2)
    ix = speck(ix, ('sg', v), 7, 2, (1, 2), 6); return speck(ix, ('sd', v), 7, -2, (1, 2), 6)
DUNE, RDUNE = mix(SAND, SAND[3], .35), mix(RSAND, RSAND[3], .35)
put('block/sand', lambda: paint(DUNE, sand_ix()))
put('block/sand_1', lambda: paint(DUNE, sand_ix(1)))
put('block/sand_2', lambda: paint(DUNE, sand_ix(2)))
put('block/red_sand', lambda: paint(RDUNE, sand_ix()))
put('block/red_sand_1', lambda: paint(RDUNE, sand_ix(1)))
put('block/red_sand_2', lambda: paint(RDUNE, sand_ix(2)))

GR = [ramp('#4a4450', '#625b66', '#79727a', '#918a8d', '#aaa39f', '#c4bdb3'),
      ramp('#4a4450', '#6c5d5c', '#87766f', '#a18f84', '#b8a798', '#d0c1ae'),
      ramp('#4a4450', '#566070', '#6b7582', '#828c95', '#9aa3a6', '#b6bcb8'),
      ramp('#4a4450', '#6f6a70', '#8b868a', '#a5a09f', '#beb9b2', '#d8d2c4')]
@lru_cache(None)
def gravel_ix(v=0):
    pts = np.vstack([poisson(34, ('grav', v))])
    pw = rng('gravp', v).uniform(0, .035, len(pts))
    return stones(pts, ('grav', v), gap=.03, dome=.10, k=1.1, tone=.17, steps=6, power=pw, rough=.03)
def gravel(v=0):
    ix, i, gp = gravel_ix(v)
    return multi(GR, rng('gsel', v).integers(0, 4, 64)[i], ix)
put('block/gravel', gravel)
put('block/gravel_1', lambda: gravel(1))

def suspicious(base, key, stage, rmp):
    """Brushable blocks: a disturbed hollow that deepens and reveals something."""
    im = base.copy(); y, x = np.mgrid[0:S, 0:S]; g = rng('sus', key)
    r = np.hypot(x - 15.5, (y - 15.5) * 1.1) + 2.0 * perlin(6, 6, ('sus', key), w=S)
    R0 = [5.5, 7.5, 9.5, 11][stage]
    ring = (r < R0) & (r > R0 - 2); inn = r <= R0 - 2
    L = lab(im[..., :3])
    lit = np.where((x + y) > 31, 1, -1)
    L[..., 0] = np.where(ring, L[..., 0] + .06 * lit, L[..., 0])
    L = np.where(inn[..., None], L * .80 + INK * .20 * (1 + .18 * stage), L)
    im[..., :3] = unlab(L)
    s = Spr()
    for i in range(2 + stage * 2):
        a = g.uniform(0, 6.28); d = g.uniform(0, 2.2 + stage * 1.6)
        s.blob(16 + np.cos(a) * d, 16 + np.sin(a) * d * .8, 1.1 + .25 * stage, .8 + .2 * stage, g.uniform(0, 3), rmp)
    return over(im, s.render())
SUS_S, SUS_G = ramp('#8a6a45', '#b08d5f', '#d5b886', '#f0dcae'), ramp('#4b4048', '#7d6a66', '#ab9587', '#d6c3a8')
for i in range(4):
    put(f'block/suspicious_sand_{i}', lambda i=i: suspicious(paint(DUNE, sand_ix()), 'ss', i, SUS_S))
    put(f'block/suspicious_gravel_{i}', lambda i=i: suspicious(gravel(), 'sg', i, SUS_G))

# ---- sandstone ---------------------------------------------------------------
def sandstone_set(rmp, pre):
    def side():
        x, y = grid()
        f = fbm(2, 9, 3, 'sst', warp=(0, perlin(2, 2, 'sstw') * .05))
        ix = 1 + clean(qw(down(f), (10, 26, 34, 22, 8)), 2)
        ix[:6] = 3 + (strata('sstc', 4, 4, (1, 2, 1), octv=2)[:6]) // 1
        ix[0] = 6; ix[1] = 5; ix[6] = 1; ix[7] = 2; ix[5] = 3
        ix[15, 3:29] = 1; ix[16, 2:28] = 5
        ix[24:26] = np.where(ix[24:26] > 2, ix[24:26] - 1, ix[24:26]); ix[30] = 2; ix[31] = 1
        return paint(rmp, np.clip(ix, 0, 6))
    def top():
        im = polished(rmp, 'sstt', (6, 24, 40, 24, 6)); return im
    def bottom():
        return paint(rmp, cracks(strata('sstb', 4, 4, (8, 22, 32, 24, 10, 4), octv=3), 'sstb', 5, (4, 8)))
    def cut():
        ix = 1 + np.clip(strata('sstcut', 2, 6, (8, 26, 36, 22, 8), octv=2), 1, 3)
        ix[0] = 6; ix[1] = 5; ix[6] = 5; ix[7] = 1; ix[8] = 5; ix[24] = 1; ix[23] = 3; ix[25] = 5; ix[31] = 1; ix[30] = 2
        ix[8:24, 0] = 5; ix[8:24, 31] = 1
        return paint(rmp, ix)
    def chis():
        ix = 1 + np.clip(strata('sstchi', 2, 5, (8, 26, 36, 22, 8), octv=2), 1, 3)
        ix[0] = 6; ix[1] = 5; ix[4] = 1; ix[5] = 5; ix[26] = 1; ix[27] = 5; ix[31] = 1; ix[30] = 2
        s = Spr()
        dk = rmp[0:1]
        def carve(pts, w=1.7):
            s.stroke([(a + .7, b + .8) for a, b in pts], w, w, rmp[6:7]); s.stroke(pts, w, w, dk)
        for k in (0, 16):                      # sun-and-dune frieze
            carve([(k + 2, 22), (k + 5, 17), (k + 8, 14.5), (k + 11, 17), (k + 14, 22)])
            carve([(k + 5.2, 22), (k + 8, 18.6), (k + 10.8, 22)])
            s.blob(k + 8.4, 10.6, 2.5, 2.5, 0, rmp[6:7]); s.blob(k + 8, 10, 2.4, 2.4, 0, dk); s.blob(k + 8, 10, 1.2, 1.2, 0, rmp[5:6])
        return over(paint(rmp, ix), s.render())
    p = 'block/' + pre
    put(p + 'sandstone', side); put(p + 'sandstone_top', top); put(p + 'sandstone_bottom', bottom)
    put('block/cut_' + pre + 'sandstone', cut); put('block/chiseled_' + pre + 'sandstone', chis)
SST = ramp('#a98a60', '#c2a574', '#d3b985', '#dfc896', '#e8d5a6', '#f1e2b9', '#faf0d2')
RSST = ramp('#7d3a1e', '#984a22', '#ad5927', '#bc682e', '#c87639', '#d68a4b', '#e6a664')
sandstone_set(SST, ''); sandstone_set(RSST, 'red_')

# ---- deepslate -----------------------------------------------------------------
@lru_cache(None)
def deep_ix(v=0):
    """Stacked, slightly slumped slates."""
    x, y = grid()
    wy = fbm(3, 2, 3, ('deep', v)) * .05
    V = Vor(jgrid(3, 6, .28, ('deep', v)), aspect=(.42, 1), warp=(fbm(4, 4, 2, ('dpx', v)) * .02, wy))
    h = smooth(V.edge, 0, .10)
    t = rng('deep', v, 't').uniform(-1, 1, V.n)[V.id]
    f = .5 + .30 * light(blur(h, 1.5), 1.) + .13 * t + .22 * fbm(3, 12, 2, ('dps', v))
    ix = 1 + clean(q(np.clip(down(f), 0, .999), 5), 1)
    return np.where(down((V.edge < .022).astype(float)) > .5, 0, ix)
put('block/deepslate', lambda: paint(DEEP, deep_ix()))
put('block/deepslate_1', lambda: paint(DEEP, deep_ix(1)))
put('block/deepslate_2', lambda: paint(DEEP, deep_ix(2)))
@tex('block/deepslate_top')
def deepslate_top():
    ix, i, gp = stones(jgrid(3, 3, .3, 'dtop'), 'dtop', gap=.03, dome=.12, k=.9, tone=.16, steps=6, rough=.08)
    return paint(DEEP, ix)
@tex('block/cobbled_deepslate')
def cobbled_deepslate():
    ix, i, gp = stones(jgrid(3, 5, .28, 'cdeep'), 'cdeep', gap=.05, dome=.15, k=1.2, tone=.13, aspect=(.75, 1), steps=7)
    return multi([DEEP, ramp('#25242f', '#373440', '#48454f', '#59555f', '#6c676e', '#827c7f', '#9a9490'), DEEP], i, ix)
put('block/polished_deepslate', lambda: polished(DEEP, 'pdeep'))
@lru_cache(None)
def dbricks():
    return ashlar(DEEP, 'dbrick', 4, 2, (0, 8), 1, chips=5)
@lru_cache(None)
def dtiles():
    return ashlar(ramp('#1c1b26', '#272732', '#33343f', '#40414c', '#4f515a', '#62646b', '#7a7c80'), 'dtile', 4, 4, (0, 4), 1, chips=2, tone=0)
DT = ramp('#1c1b26', '#272732', '#33343f', '#40414c', '#4f515a', '#62646b', '#7a7c80')
put('block/deepslate_bricks', lambda: paint(DEEP, dbricks()[0]))
put('block/cracked_deepslate_bricks', lambda: paint(DEEP, break_up(dbricks()[0], 'cdb', dbricks()[1], 3)))
put('block/deepslate_tiles', lambda: paint(DT, dtiles()[0]))
put('block/cracked_deepslate_tiles', lambda: paint(DT, break_up(dtiles()[0], 'cdt', dtiles()[1], 3)))
@tex('block/chiseled_deepslate')
def chiseled_deepslate():
    ix, d, x, y, tl = frame_rings(DEEP, 'chd', [(1, -1), (0, 0), (-3, -3), (-1, 2)])
    # a watchful warden-like glyph
    s = Spr(); hi, dk = DEEP[6:7], DEEP[0:1]
    for w, r, o in ((2.0, hi, .7), (2.0, dk, 0)):
        s.stroke([(8 + o, 9 + o), (12 + o, 7.5 + o), (16 + o, 11 + o), (20 + o, 7.5 + o), (24 + o, 9 + o)], w, w, r)
        s.stroke([(16 + o, 11 + o), (16 + o, 24 + o)], w, w, r)
        s.stroke([(10 + o, 23 + o), (11 + o, 18 + o), (16 + o, 16.5 + o), (21 + o, 18 + o), (22 + o, 23 + o)], w, w, r)
    return over(paint(DEEP, ix), s.render())
@tex('block/reinforced_deepslate_side')
def rein_side():
    im = paint(DEEP, 1 + np.clip(strata('rs', 3, 4, (1, 2, 2, 1)), 0, 3)); return reinforce(im, False)
@tex('block/reinforced_deepslate_top')
def rein_top():
    return reinforce(polished(DEEP, 'rst'), True)
put('block/reinforced_deepslate_bottom', lambda: polished(DEEP, 'rsb'))
def reinforce(im, top):
    b = ramp('#2f3a45', '#5b6b6e', '#8b9a90', '#bcc3ab', '#e4e3c8'); s = Spr()
    if top:
        for a, c in (((2, 2), (12, 12)), ((30, 2), (20, 12)), ((2, 30), (12, 20)), ((30, 30), (20, 20))):
            s.stroke([a, c], 3.2, 2.2, b)
        s.ring(16, 16, 4.6, 7, b); s.blob(16, 16, 2.6, 2.6, 0, ramp('#0b2b33', '#0f5560', '#27a0a0', '#8ff0dc'))
    else:
        for x in (3, 29):
            s.stroke([(x, 0), (x, 32)], 3.4, 3.4, b)
        s.stroke([(3, 10), (12, 16), (3, 22)], 2.4, 2.4, b); s.stroke([(29, 10), (20, 16), (29, 22)], 2.4, 2.4, b)
        s.blob(16, 16, 2.4, 3.4, 0, ramp('#0b2b33', '#0f5560', '#27a0a0', '#8ff0dc'))
    return over(im, rim(s.render(), .5, .2))

# ---- tuff, calcite, dripstone ---------------------------------------------------
@lru_cache(None)
def tuff_ix():
    b = strata('tuff', 3, 4, (6, 20, 32, 26, 12, 4), octv=3, warp=.1)
    V = Vor(poisson(22, 'tuffc')); t = rng('tuffc2').uniform(-1, 1, 22)[V.id]
    cl = down(((V.d1 < .055) & (t > -.1)).astype(float)) > .5
    lit = down(light(blur(-V.d1, 2), 2.4))
    return clean(np.where(cl, np.clip(b + np.where(lit > .1, 1, -1), 0, 5), b), 1)
put('block/tuff', lambda: paint(TUFF, tuff_ix()))
put('block/polished_tuff', lambda: polished(TUFF, 'ptuff'))
put('block/tuff_bricks', lambda: paint(TUFF, ashlar(TUFF, 'tbrick', 4, 2, (0, 8), 1, chips=4)[0]))
@tex('block/chiseled_tuff_bricks_top', 'block/chiseled_tuff_top')
def ctbt():
    ix, d, x, y, tl = frame_rings(TUFF, 'ctbt', [(1, -1), None, (-3, -3), (-2, 2), None, None, (1, -1), (-2, -2)])
    return paint(TUFF, ix)
@tex('block/chiseled_tuff')
def chiseled_tuff():
    ix, d, x, y, tl = frame_rings(TUFF, 'cht', [(1, -1), (0, 0), (-3, -3), (-2, 2)])
    a = np.maximum(np.abs(x - 15.5), np.abs(y - 15.5))
    ix = np.where((a < 10) & (a > 7), np.where(tl, 5, 3), ix); ix = np.where((a > 6.4) & (a < 7.6), 0, ix)
    dd = np.abs(x - 15.5) + np.abs(y - 15.5)
    ix = np.where(a < 5.6, np.where(np.minimum(x, y) < np.minimum(31 - x, 31 - y), 5, 2), ix); ix = np.where(dd < 4.2, np.where(y < 15.5, 1, 6), ix); ix = np.where(dd < 2.6, 3, ix)
    return paint(TUFF, ix)
@tex('block/chiseled_tuff_bricks')
def chiseled_tuff_bricks():
    ix = ashlar(TUFF, 'chtb', 4, 2, (0, 8), 1, chips=1)[0]
    b = 1 + np.clip(strata('chtb2', 4, 4, (1, 2, 1)), 1, 3)
    y, x = np.mgrid[0:S, 0:S]
    ix[8:24] = b[8:24] + 1; ix[8] = 6; ix[9] = 5; ix[23] = 0; ix[22] = 2
    z = (x % 16)
    dd = np.abs(z - 7.5) + np.abs(y - 15.5) * 1.1
    ix = np.where((dd < 5.6) & (y > 8) & (y < 23), np.where(z + (y - 8) < 15, 0, 6), ix); ix = np.where((dd < 3.8), 3, ix); ix = np.where((dd < 1.6), 6, ix)
    return paint(TUFF, np.clip(ix, 0, 6))

CALC = ramp('#a3a6ac', '#bcbdbd', '#cfcfcb', '#dddcd6', '#e9e7e0', '#f4f1e8', '#fffcf2')
@tex('block/calcite')
def calcite():
    ix = 1 + strata('calc', 2, 5, (5, 18, 38, 28, 10), octv=3, warp=.1)
    return paint(CALC, cracks(ix, 'calc', 4, (5, 11), 2, 1, .7, vert=True, top=6))
DRIP = ramp('#55392f', '#6a483a', '#7e5a47', '#917058', '#a4856b', '#b89c80', '#cfb799')
def drip_ix(key='drip'):
    f = level(fbm(4, 3, 3, key, warp=(perlin(2, 3, key + 'w') * .09, 0)))
    return clean(qw(down(f), (6, 18, 30, 26, 14, 6)), 2)
put('block/dripstone_block', lambda: paint(DRIP, drip_ix()))

# ---- nether & end ------------------------------------------------------------
NRACK = ramp('#3f1220', '#551a26', '#6c242b', '#833032', '#99403c', '#b2574b', '#cc7862')
@lru_cache(None)
def nrack_ix(v=0):
    f = fbm(3, 4, 4, ('nr', v), gain=.6, warp=(perlin(3, 3, ('nrw', v)) * .09, perlin(3, 3, ('nrx', v)) * .09))
    r = 1 - np.abs(fbm(3, 3, 2, ('nrr', v))) * 5
    v_ = .55 * light(blur(f, 1.8), 2.4) + .7 * level(f) - .12 * np.clip(r, 0, 1)
    return clean(qw(down(v_), (9, 21, 28, 24, 13, 5)), 2)
put('block/netherrack', lambda: paint(NRACK, nrack_ix()))
put('block/netherrack_1', lambda: paint(NRACK, nrack_ix(1)))
put('block/netherrack_2', lambda: paint(NRACK, nrack_ix(2)))
def nylium(key, top):
    t = turf(key, top, n=120, ln=(2, 3.6), w=(1.6, 2.4), spread=6)
    return t
CNYL = ramp('#3e0b22', '#5c1026', '#7d1a2b', '#9f2a31', '#bd4139', '#d9614a', '#f08d68')
WNYL = ramp('#0f2f3a', '#114a4e', '#156560', '#1f8272', '#35a085', '#5fbf9b', '#98dcb6')
put('block/crimson_nylium', lambda: nylium('cnyl', CNYL)); put('block/warped_nylium', lambda: nylium('wnyl', WNYL))
put('block/crimson_nylium_side', lambda: capped('cnyl', CNYL, (4, 10), body=paint(NRACK, nrack_ix())))
put('block/warped_nylium_side', lambda: capped('wnyl', WNYL, (4, 10), body=paint(NRACK, nrack_ix())))
NBR = ramp('#170a14', '#22101a', '#301720', '#3f1f26', '#4f2a2d', '#643a39', '#7e4f49')
RNB = ramp('#22060f', '#350a14', '#4a1018', '#5f181d', '#742324', '#8d3530', '#a84d41')
@lru_cache(None)
def nbricks(k='nbrick'):
    return ashlar(NBR, k, 4, 2, (0, 8), 1, chips=2)
put('block/nether_bricks', lambda: paint(NBR, nbricks()[0]))
put('block/red_nether_bricks', lambda: paint(RNB, nbricks('rnb')[0]))
put('block/cracked_nether_bricks', lambda: paint(NBR, break_up(nbricks()[0], 'cnb', nbricks()[1], 3)))
@tex('block/chiseled_nether_bricks')
def chiseled_nb():
    ix, d, x, y, tl = frame_rings(NBR, 'chnb', [(1, -1), (-3, -3), (-2, 2)])
    s = Spr(); hi, dk = NBR[6:7], NBR[0:1]
    for r, o in ((hi, .8), (dk, 0)):           # horned skull glyph
        s.stroke([(7 + o, 8 + o), (8.5 + o, 13 + o), (13 + o, 14 + o)], 2.2, 2.6, r); s.stroke([(25 + o, 8 + o), (23.5 + o, 13 + o), (19 + o, 14 + o)], 2.2, 2.6, r)
        s.blob(16 + o, 17 + o, 5.2, 5, 0, r); s.poly([(13 + o, 20 + o), (19 + o, 20 + o), (18.5 + o, 25 + o), (13.5 + o, 25 + o)], r)
    f = ramp('#55302f', '#7e4f49', '#a27264'); s.blob(16, 16.6, 4.4, 4.2, 0, f); s.poly([(13.6, 20), (18.4, 20), (18, 24), (14, 24)], f)
    s.blob(14, 17, 1.2, 1.4, 0, dk); s.blob(18, 17, 1.2, 1.4, 0, dk); s.stroke([(16, 21.5), (16, 24)], .9, .9, dk)
    return over(paint(NBR, ix), s.render())
SSAND = ramp('#2c1d1b', '#3b2824', '#4b352e', '#5c4438', '#6e5444', '#836754', '#9b7f69')
@tex('block/soul_sand')
def soul_sand():
    im = paint(SSAND, 1 + strata('ssand', 3, 4, (12, 26, 32, 21, 9), octv=3)); s = Spr(wrap=True)
    for x, y, r, a in ((9, 9, 4.6, -.2), (24, 14, 4.0, .25), (12, 25, 4.3, .1), (28, 29, 3.4, -.1)):    # sunken faces
        s.blob(x + .5, y + .7, r + .5, r * 1.18 + .5, a, SSAND[5:6]); s.blob(x, y, r, r * 1.18, a, SSAND[2:4], k=-.5)
        s.blob(x - r * .4, y - r * .25, r * .28, r * .36, a, SSAND[:1]); s.blob(x + r * .4, y - r * .25, r * .28, r * .36, a, SSAND[:1])
        s.blob(x, y + r * .5, r * .26, r * .42, a, SSAND[:1])
    return over(im, s.render())
@tex('block/soul_soil')
def soul_soil():
    return paint(SSAND, dirt_ix(8))
BAS = ramp('#2c2b37', '#3a3a45', '#4a4b54', '#5b5d63', '#6f7174', '#868887', '#a1a19b')
@tex('block/basalt_side')
def basalt_side():
    f = fbm(7, 1, 2, 'bas', warp=(perlin(2, 2, 'basw') * .04, 0)) + .4 * fbm(8, 5, 2, 'bas2')
    return paint(BAS, clean(qw(down(.6 * light(blur(f, 1.5), 1.8) + .6 * f), (8, 20, 28, 24, 14, 6)), 1))
def hexcols(rmp, key):
    ix, i, gp = stones(jgrid(3, 3, .12, key), key, gap=.045, dome=.09, k=1., tone=.14, steps=6); return paint(rmp, ix)
put('block/basalt_top', lambda: hexcols(BAS, 'bast'))
@tex('block/polished_basalt_side')
def pbs():
    y, x = np.mgrid[0:S, 0:S]; z = x % 8
    ix = np.array([5, 4, 4, 3, 3, 3, 2, 1])[z] + (strata('pbs', 4, 1, (1, 3, 1), octv=2) - 1)
    ix[0] = 5; ix[1] = 2; ix[30] = 4; ix[31] = 0
    return paint(BAS, np.clip(ix, 0, 6))
@tex('block/polished_basalt_top')
def pbt():
    ix, d, x, y, tl = frame_rings(BAS, 'pbt', [(1, -1), None, (-2, -2), (-1, 1)])
    r = np.hypot(x - 15.5, y - 15.5)
    for a, b in ((9.4, 0), (8.4, 4), (5, 1), (4, 5), (1.6, 2)):
        ix = np.where(r < a, b if b in (0, 1) else np.where(x + y < 31, b + 1, b - 1), ix)
    return paint(BAS, np.clip(ix, 0, 6))
put('block/smooth_basalt', lambda: paint(BAS, 1 + strata('sbas', 3, 3, (10, 26, 34, 22, 8), octv=3)))
BLK = ramp('#15121d', '#1f1c28', '#2a2733', '#36343e', '#44424a', '#565459', '#6e6b6b')
def blackstone():
    b = strata('blk', 3, 4, (8, 22, 30, 24, 12, 4), octv=4, relief=.35, warp=.1); return paint(BLK, cracks(b, 'blk', 5, (4, 9), 2, 1, .5))
put('block/blackstone', blackstone)
put('block/blackstone_top', lambda: hexcols(BLK, 'blkt'))
GOLDR = ramp('#7a3f16', '#b0681c', '#dd9a2b', '#f7c94b', '#ffe988', '#fffbd0')
@tex('block/gilded_blackstone')
def gilded():
    s = Spr(wrap=True); g = rng('gild')
    for p in poisson(9, 'gild'):
        x, y = p * S; a = g.uniform(-.5, .5); L = g.uniform(1.6, 3.2)
        s.blob(x + .5, y + .7, L + .3, 1.4, a, BLK[:1]); s.blob(x, y, L, 1.25, a, GOLDR, k=.6)
    return over(blackstone(), s.render())
put('block/polished_blackstone', lambda: polished(BLK, 'pblk'))
@lru_cache(None)
def pbb():
    return ashlar(BLK, 'pbb', 4, 2, (0, 8), 1, chips=2)
put('block/polished_blackstone_bricks', lambda: paint(BLK, pbb()[0]))
put('block/cracked_polished_blackstone_bricks', lambda: paint(BLK, break_up(pbb()[0], 'cpbb', pbb()[1], 3)))
@tex('block/chiseled_polished_blackstone')
def cpb():
    ix, d, x, y, tl = frame_rings(BLK, 'cpb', [(1, -1), (-2, -2), (-1, 2)])
    s = Spr(); hi, dk = BLK[6:7], BLK[0:1]
    for r, o in ((hi, .8), (dk, 0)):           # hog glyph
        s.blob(16 + o, 16 + o, 7, 6, 0, r); s.stroke([(8 + o, 9 + o), (11 + o, 12 + o)], 3, 3, r); s.stroke([(24 + o, 9 + o), (21 + o, 12 + o)], 3, 3, r)
        s.stroke([(9 + o, 24 + o), (8 + o, 20 + o), (11 + o, 18 + o)], 2.2, 2.6, r); s.stroke([(23 + o, 24 + o), (24 + o, 20 + o), (21 + o, 18 + o)], 2.2, 2.6, r)
    s.blob(16, 16, 5.8, 4.8, 0, BLK[3:6]); s.blob(16, 19, 3.2, 2, 0, BLK[5:6]); s.blob(14.8, 19, .7, .8, 0, dk); s.blob(17.2, 19, .7, .8, 0, dk)
    s.blob(12.6, 14.6, 1, 1, 0, dk); s.blob(19.4, 14.6, 1, 1, 0, dk)
    return over(paint(BLK, ix), s.render())
ENDS = ramp('#a59c6e', '#bdb67f', '#cfca90', '#ddd9a0', '#e8e5b1', '#f2f0c6', '#fdfbe0')
@lru_cache(None)
def end_ix(v=0):
    b = 1 + strata(('end', v), 3, 3, (6, 20, 38, 26, 10), octv=3, warp=.1)
    V = Vor(poisson(9, ('endc', v))); r = rng('endr', v).uniform(.045, .09, 9)[V.id]
    pit = down((V.d1 < r * .72).astype(float)) > .5; lip = (down((V.d1 < r).astype(float)) > .5) & ~pit
    side = down(-V.dx * LIGHT[0] - V.dy * LIGHT[1])
    b = np.where(lip, np.where(side > 0, 6, 2), b); return np.where(pit, np.where(side < -.008, 0, 1), b)
put('block/end_stone', lambda: paint(ENDS, end_ix())); put('block/end_stone_1', lambda: paint(ENDS, end_ix(1)))
put('block/end_stone_bricks', lambda: paint(ENDS, ashlar(ENDS, 'esb', 4, 2, (0, 8), 1, chips=4)[0]))
BED = ramp('#0f0e16', '#22212b', '#393841', '#54535a', '#737175', '#96938f', '#b9b5a9')
@tex('block/bedrock')
def bedrock():
    ix, i, gp = stones(poisson(22, 'bed'), 'bed', gap=.035, dome=.12, k=1.7, tone=.30, steps=7, rough=.12, amb=.42); return paint(BED, ix)
OBS = ramp('#07060f', '#0f0b1b', '#181128', '#241a3a', '#352650', '#4f3a72', '#7a5fa0')
def obsidian(key='obs'):
    """Volcanic glass: conchoidal facets with violet glints."""
    V = Vor(poisson(20, key), warp=(perlin(2, 2, key) * .05, 0)); g = rng(key)
    a = g.uniform(0, 6.28, V.n)[V.id]; f = (np.cos(a) * V.dx + np.sin(a) * V.dy) * 5 + g.uniform(-.25, .25, V.n)[V.id]
    v = down(f); ix = clean(qw(v, (16, 30, 27, 16, 7, 3)), 1)
    gl = (down((V.edge < .025).astype(float)) > .55) & (down(light(-V.d1, 1)) > -1); g2 = down(fbm(3, 3, 1, key + 'g')) > .12
    return paint(OBS, np.where(gl & g2, 5, ix))
put('block/obsidian', obsidian)
@tex('block/crying_obsidian')
def crying():
    s = Spr(wrap=True); c = ramp('#3a0f7a', '#6a1fd0', '#9a45ff', '#cf8cff', '#f6dcff')
    for x, y, L in ((5, 4, 9), (13, 17, 8), (21, 6, 12), (28, 22, 9), (9, 28, 6), (18, 27, 4)):
        s.stroke([(x, y), (x + .8, y + L * .5), (x, y + L)], 1.1, 2.3, c, amb=.55); s.blob(x, y + L, 1.5, 1.7, 0, c, amb=.65)
    return over(obsidian('cobs'), s.render())
@tex('block/magma')
def magma():
    fr = []
    ix, i, gp = stones(poisson(15, 'mag'), 'mag', gap=.075, dome=.12, k=1., tone=.13, steps=6)
    rock = paint(ramp('#2a1016', '#3a161a', '#52201f', '#6a2c26', '#833b2e', '#a35339', '#a35339'), ix)
    glow = down(1 - smooth(Vor(poisson(15, 'mag'), warp=(fbm(5, 5, 2, ('mag', 1)) * .012, fbm(5, 5, 2, ('mag', 2)) * .012)).edge, 0, .13))
    hot = ramp('#8f2410', '#c8420f', '#f0761a', '#ffae35', '#ffe27a')
    for t in range(8):
        ph = np.sin(2 * np.pi * (t / 8 + down(fbm(2, 2, 1, 'magp')) * 1.4))
        v = np.clip(glow * .85 + .16 * ph, 0, .999); m = gp | (glow > .62 + .05 * ph)
        im = rock.copy(); im[m] = paint(hot, q(v, 5))[m]; fr.append(im)
    return Anim(fr, frametime=6, interpolate=True)
GLOW = ramp('#8a4a1f', '#b56c2b', '#d99640', '#f2bf5c', '#ffe08a', '#fff6c8')
@tex('block/glowstone')
def glowstone():
    V = Vor(poisson(26, 'glow')); g = rng('glow'); a = g.uniform(0, 6.28, V.n)[V.id]
    f = (np.cos(a) * V.dx + np.sin(a) * V.dy) * 3 + g.uniform(-.3, .3, V.n)[V.id]
    ix = clean(qw(down(f), (8, 18, 26, 24, 16, 8)), 1); e = down((V.edge < .022).astype(float)) > .5
    return paint(GLOW, np.where(e, np.maximum(0, ix - 2), ix))
