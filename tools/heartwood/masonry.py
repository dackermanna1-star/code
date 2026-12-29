"""Built materials: brick, quartz, prismarine, purpur, clay wares, cloth, concrete, glass."""
from mats import *
from reg import tex, put, Anim
from terrain import ashlar, polished, frame_rings, break_up, NBR
import guide

DYE = dict(white='#e9e7e0', orange='#e57f2a', magenta='#b9509f', light_blue='#5cabd6', yellow='#eec13c', lime='#82b833', pink='#ea9bb0', gray='#4e5259',
           light_gray='#a09f98', cyan='#1f8f94', purple='#7c3fa6', blue='#3a49a3', brown='#7d5033', green='#5a7a26', red='#ab2f2c', black='#24222b')
COLORS = list(DYE)
def dye(c, n=7, **k):
    d = dict(lo=.20, hi=.14); 
    if c == 'black': d = dict(lo=.10, hi=.26)
    if c == 'white': d = dict(lo=.26, hi=.10, sh=.5)
    if c == 'gray': d = dict(lo=.17, hi=.17)
    d.update(k); return R(DYE[c], n, **d)

# ---- brick -----------------------------------------------------------------
CLAYB = [ramp('#5d2c28', '#7a3b32', '#94493b', '#aa5a47', '#bd6f58', '#d08a70'), ramp('#52282a', '#6c3532', '#84413a', '#9a5145', '#ae6656', '#c4806c'), ramp('#663428', '#874634', '#a2563e', '#b7694c', '#c9805f', '#db9c79')]
MORT = ramp('#7d6e69', '#9b8b82', '#b7a899', '#cfc2b0')
def bricks(ramps, mort, key, rows=4, cols=2, offs=(0, 8), gap=2, chips=8, w=(12, 30, 34, 18, 6)):
    id_, lx, ly, bw, bh, m = bond(rows, cols, offs, gap)
    ix = 1 + strata(key, 5, 5, w, octv=3) - 1; ix = np.clip(ix, 0, 4)
    ix = np.where((ly == 0), np.minimum(ix + 1, 5), ix); ix = np.where(ly == bh - 1, np.maximum(ix - 1, 0), ix)
    ix = np.where((lx == 0) & (ly < bh - 1), np.minimum(ix + 1, 5), ix); ix = np.where(lx == bw - 1, np.maximum(ix - 1, 0), ix)
    ix = speck(ix, (key, 's'), chips, -2, (1, 2), 5)
    sel = rng(key, 'sel').integers(0, len(ramps), 256)[id_]
    im = multi(ramps, sel, np.clip(ix, 0, 5))
    mi = 1 + (strata((key, 'm'), 9, 9, (1, 2, 1), octv=2) - 1) + 1
    mi = np.where((ly == bh) | ((lx == bw) & (ly < bh)), 0, mi)          # shadow the course above casts
    im[m] = paint(mort, np.clip(mi, 0, 3))[m]
    return im
put('block/bricks', lambda: bricks(CLAYB, MORT, 'brick'))
@tex('block/resin_bricks')
def resin_bricks(): return bricks([RES[0:6], RES[1:7]], ramp('#5a1c10', '#7a2a12', '#93370f', '#a94512'), 'resinb', gap=1, chips=3)
RES = ramp('#8f2f0c', '#b8430c', '#d95a12', '#ee7520', '#fb9335', '#ffb55c', '#ffd995')
@tex('block/resin_block')
def resin_block():
    f = level(fbm(3, 3, 3, 'resin', warp=(perlin(2, 2, 'rw') * .12, 0))); ix = clean(qw(down(.6 * light(blur(f, 3), 4) + .5 * f), (6, 20, 30, 24, 14, 6)), 2)
    s = Spr(wrap=True); g = rng('rbub')
    for p in poisson(6, 'rbub'): x, y = p * S; r = g.uniform(.9, 1.7); s.ring(x, y, r * .5, r, RES[4:], k=.6)
    return over(paint(RES, ix), s.render(.4))
@tex('block/chiseled_resin_bricks')
def chres():
    ix, d, x, y, tl = frame_rings(RES, 'chres', [(1, -1), (-3, -3), (-2, 2)]); s = Spr(); hi, dk = RES[6:7], RES[0:1]
    for r, o in ((hi, .8), (dk, 0)):                      # creaking face
        for sx in (-1, 1): s.stroke([(16 + sx * 3 + o, 9 + o), (16 + sx * 6 + o, 13 + o), (16 + sx * 3 + o, 15 + o)], 2.2, 2.2, r)
        s.stroke([(9 + o, 21 + o), (13 + o, 19 + o), (16 + o, 22 + o), (19 + o, 19 + o), (23 + o, 21 + o)], 2.2, 2.2, r)
    return over(paint(RES, ix), s.render())
@tex('block/resin_clump')
def resin_clump():
    s = Spr(); g = rng('rclump')
    for x, y, r in ((9, 8, 5), (21, 6, 4), (25, 16, 5.4), (14, 18, 6), (6, 24, 4.4), (22, 26, 4.6), (15, 28, 3)): s.blob(x, y, r, r * g.uniform(.75, .95), g.uniform(-.5, .5), RES, k=.5)
    return rim(s.render(), .4, .15)

# ---- quartz ------------------------------------------------------------------
QZ = ramp('#a59a98', '#c3b8b2', '#d8cec6', '#e6ddd4', '#f0e9df', '#f8f3ea', '#fffdf6')
def qface(key='qz'): return 2 + clean(strata(key, 2, 4, (10, 30, 40, 20), octv=3, warp=.12), 1)
@tex('block/quartz_block_side', 'block/quartz_block_top')
def quartz():
    ix = np.clip(qface(), 3, 5); y, x = np.mgrid[0:S, 0:S]; ix = np.where((y == 0) | (x == 0), 6, ix); ix = np.where((y == 31) | (x == 31), 1, ix); ix = np.where(((y == 30) | (x == 30)) & (x < 31) & (y < 31), 3, ix)
    return paint(QZ, cracks(ix, 'qv', 2, (6, 12), 1, 0, .8))
put('block/quartz_block_bottom', lambda: paint(QZ, np.clip(qface('qzb'), 2, 5)))
@tex('block/quartz_bricks')
def quartz_bricks():
    ix, _ = ashlar(QZ, 'qzbr', 2, 2, (0, 8), 1, chips=1, tone=0); ix = np.where(ix == 0, 0, np.clip(ix + 1, 1, 6)); return paint(QZ, ix)
@tex('block/quartz_pillar')
def qpillar():
    y, x = np.mgrid[0:S, 0:S]; z = x % 8; ix = np.array([6, 5, 4, 4, 5, 4, 2, 1])[z] - (strata('qp', 6, 1, (1, 4), octv=1) == 0); ix[0] = 6; ix[1] = 2; ix[31] = 1; ix[30] = 5; return paint(QZ, np.clip(ix, 0, 6))
@tex('block/quartz_pillar_top')
def qpt():
    ix, d, x, y, tl = frame_rings(QZ, 'qpt', [(2, -1), None, (-1, 2)]); ix = np.clip(ix + 1, 1, 6); r = np.hypot(x - 15.5, y - 15.5)
    for a, hi, lo in ((11.5, 1, 5), (10.4, 5, 3), (7.2, 5, 2), (6, 4, 4), (2.4, 2, 6)): ix = np.where(r < a, np.where(x + y < 31, hi, lo), ix)
    return paint(QZ, ix)
@tex('block/chiseled_quartz_block_top')
def cqt():
    ix, d, x, y, tl = frame_rings(QZ, 'cqt', [(2, -1), None, (-2, -2), (-1, 2), None, (1, -1), (-2, -2), (-1, 2)]); return paint(QZ, np.clip(ix + 1, 0, 6))
@tex('block/chiseled_quartz_block')
def cq():
    ix, d, x, y, tl = frame_rings(QZ, 'cq', [(2, -1), None, (-2, -2), (-1, 2)]); im = paint(QZ, np.clip(ix + 1, 0, 6)); s = Spr(); hi, dk = QZ[6:7], QZ[0:1]
    for r, o in ((hi, .8), (dk, 0)):                                   # laurel sprig
        s.stroke([(16 + o, 26 + o), (16 + o, 7 + o)], 1.5, 1.2, r)
        for yy in (11, 16, 21):
            for sx in (-1, 1): s.leaf(16 + o, yy + 3 + o, 16 + sx * 7 + o, yy - 2 + o, 3.2, r, rib=False)
    return over(im, s.render())

# ---- prismarine --------------------------------------------------------------
PRI = ramp('#2b5a5e', '#3b7672', '#4f9184', '#66a895', '#82bda7', '#a4d1bb', '#cfe7d3')
PRI2 = ramp('#2f5468', '#3f6d80', '#548696', '#6d9eaa', '#8ab6bc', '#abcccc', '#d2e3dd')
@tex('block/prismarine')
def prismarine():
    ix, i, gp = stones(jgrid(4, 4, .28, 'pris'), 'pris', gap=.04, dome=.14, k=1., tone=.12, steps=6); fr = []; ph = rng('prisp').random(32)[i]
    gl = ramp('#2b5a5e', '#2f6a6e', '#3a8688', '#58aaa4')
    for t in range(6):
        w = (np.sin(2 * np.pi * (t / 6 + ph)) + 1) / 2; im = multi([PRI, PRI2], (rng('prs').random(32) < .4).astype(int)[i], ix); im = np.where((w > .55)[..., None], im * .72 + multi([PRI2, PRI], (rng('prs').random(32) < .4).astype(int)[i], ix) * .28, im)
        im[gp] = paint(gl, q(np.clip(.25 + .6 * w, 0, .99), 4))[gp]; im[..., 3] = 255; fr.append(im)
    return Anim(fr, frametime=30, interpolate=True)
@tex('block/prismarine_bricks')
def pbricks():
    r = ramp('#33686a', '#46847f', '#5c9f92', '#76b5a4', '#93c8b5', '#b4dac7', '#d9eedd'); ix, inf = ashlar(r, 'prb', 2, 2, (0, 0), 1, chips=2, tone=1); id_, lx, ly, bw, bh, m = inf
    d = np.minimum(np.minimum(lx, bw - 1 - lx), np.minimum(ly, bh - 1 - ly)); ix = np.where(d == 3, np.where(lx + ly < bw - 1, ix - 1, ix + 1), ix); return paint(r, np.clip(ix, 0, 6))
@tex('block/dark_prismarine')
def dprism():
    r = ramp('#173633', '#214a43', '#2c5e53', '#397264', '#4a8776', '#62a08b', '#87bda5'); ix, inf = ashlar(r, 'dpr', 4, 4, (0, 0), 1, chips=2, tone=1); return paint(r, ix)
@tex('block/sea_lantern')
def sea_lantern():
    r = ramp('#5f8f92', '#84b3b0', '#a9d0c7', '#c9e4d8', '#e2f3e6', '#f5fdf0'); y, x = np.mgrid[0:S, 0:S]; cx, cy = x - 15.5, y - 15.5; d = np.maximum(np.abs(cx), np.abs(cy)); a = np.arctan2(cy, cx); fr = []
    V = Vor(poisson(14, 'slan')); t0 = down(rng('slan').uniform(-1, 1, 14)[V.id]); e = down((V.edge < .03).astype(float)) > .5
    for t in range(5):
        v = .78 - d / 26 + .13 * t0 + .10 * np.sin(2 * np.pi * (t / 5) + t0 * 5); ix = q(np.clip(v, 0, .999), 6); ix = np.where(e & (d < 13), np.minimum(5, ix + 1), ix); ix = np.where(d > 14.6, 0, np.where(d > 13.6, 2, ix)); fr.append(paint(r, clean(ix)))
    return Anim(fr, frametime=6, interpolate=True)

# ---- purpur -------------------------------------------------------------------
PUR = ramp('#6d4a72', '#865e8a', '#9c73a0', '#b088b2', '#c29ec3', '#d5b7d3', '#ebd6e6')
@tex('block/purpur_block')
def purpur():
    ix, _ = ashlar(PUR, 'pur', 4, 4, (0, 0), 1, chips=2, tone=1); return paint(PUR, ix)
@tex('block/purpur_pillar')
def purp():
    y, x = np.mgrid[0:S, 0:S]; ix = np.array([5, 4, 3, 2, 4, 3, 2, 1])[x % 8]; ix[0] = 6; ix[1:3] = 3; ix[3] = 1; ix[28] = 5; ix[29:31] = 3; ix[31] = 0; return paint(PUR, ix)
@tex('block/purpur_pillar_top')
def purpt():
    ix, d, x, y, tl = frame_rings(PUR, 'purt', [(2, -1), (0, 0), (-2, -2), (-1, 2), None, None, (1, -1), (-2, -2)]); return paint(PUR, ix)

# ---- cloth & clay ---------------------------------------------------------------
@lru_cache(None)
def knit_ix():
    """Stocking stitch: 4x4 V-stitches, softly uneven like hand-knit wool."""
    y, x = np.mgrid[0:S, 0:S]; c = x // 4; l = x % 4; off = np.array([1, 0, 0, 1])[l]; yy = (y + off) % 4
    ix = np.array([4, 3, 3, 2])[yy] + np.array([0, 0, -1, 0])[l]; ix = np.where((yy == 3) & (l % 3 == 0), 1, ix)
    n = down(level(fbm(4, 4, 2, 'knit'))); return np.clip(ix + (n > .2) - (n < -.2), 0, 5)
@lru_cache(None)
def conc_ix(): return clean(strata('conc', 3, 4, (12, 74, 14), octv=2), 3)
@lru_cache(None)
def powder_ix():
    f = level(fbm(3, 3, 2, 'pow')) * .6 + .7 * fbm(12, 12, 2, 'pow2'); return clean(qw(down(f), (8, 24, 36, 23, 9)), 1)
@lru_cache(None)
def terra_ix():
    f = level(fbm(2, 9, 3, 'ter', warp=(0, perlin(2, 2, 'terw') * .03))); ix = clean(qw(down(f), (9, 27, 36, 21, 7)), 2); return speck(ix, 'terp', 7, -1, (1, 2))
TERRA = dict(white='#cfb1a0', orange='#a35628', magenta='#965a6c', light_blue='#71698a', yellow='#bb8627', lime='#687635', pink='#a35250', gray='#3b2c27', light_gray='#87695f', cyan='#575d5c', purple='#764858', blue='#4b3c5c', brown='#4e3426', green='#4c5530', red='#90402f', black='#271915')
for c in COLORS:
    put(f'block/{c}_wool', lambda c=c: paint(dye(c, 7, lo=.17, hi=.12)[0:6], knit_ix()))
    put(f'block/{c}_concrete', lambda c=c: paint(R(np.asarray(hexrgb(DYE[c])) * (.93 if c != 'white' else .95), 7, lo=.09, hi=.06, sh=.3, hl=.25)[2:5], conc_ix()))
    put(f'block/{c}_concrete_powder', lambda c=c: paint(R(mix(DYE[c], '#d9d2c4', .16), 7, lo=.14, hi=.11, sh=.35, hl=.35)[1:6], powder_ix()))
    put(f'block/{c}_terracotta', lambda c=c: paint(R(TERRA[c], 7, lo=.13, hi=.12, sh=.35, hl=.4)[1:6], terra_ix()))
    put(f'block/{c}_glazed_terracotta', lambda c=c: glazed(c))
    put(f'block/{c}_stained_glass', lambda c=c: sglass(c))
    put(f'block/{c}_stained_glass_pane_top', lambda c=c: pane_top(c))
    put(f'block/{c}_shulker_box', lambda c=c: shulker_particle(c))
put('block/terracotta', lambda: paint(R('#99604a', 7, lo=.13, hi=.12, sh=.35, hl=.4)[1:6], terra_ix()))
def shulker_particle(c): return guide.repaint(f'block/{c}_shulker_box', vol=.0)
put('block/shulker_box', lambda: guide.repaint('block/shulker_box'))
def glazed(c):
    """Majolica: the familiar motif, re-drawn with rounded slip lines, a pooled-glaze shine and a fired edge."""
    im = guide.repaint(f'block/{c}_glazed_terracotta', sigma=.05, sat=1.02, con=1.02); L = lab(im[..., :3]); y, x = np.mgrid[0:S, 0:S]
    sh = down(level(fbm(2, 3, 2, 'glz'))); L[..., 0] += np.where(sh > .22, .035, np.where(sh < -.25, -.025, 0))
    L[..., 0] = np.where((x == 0) | (y == 0), np.minimum(.98, L[..., 0] + .07), L[..., 0]); L[..., 0] = np.where((x == 31) | (y == 31), L[..., 0] - .09, L[..., 0])
    im[..., :3] = unlab(L); return im

# ---- glass ------------------------------------------------------------------------
def glints(s, r):
    for a, b, w in (((5, 11), (11, 5), 1.5), ((6, 15), (15, 6), .9), ((20, 27), (27, 20), 1.1)): s.stroke([a, b], w, w, r)
@tex('block/glass')
def glass():
    r = ramp('#7fa6ae', '#a9cbcc', '#d3e8e2', '#f7fffa'); y, x = np.mgrid[0:S, 0:S]; o = np.zeros((S, S, 4)); e = np.minimum(np.minimum(x, 31 - x), np.minimum(y, 31 - y))
    ix = np.where((x == 0) | (y == 0), 3, 1); ix = np.where((x + y > 31) & ((x == 31) | (y == 31)), 0, ix); o[e == 0] = paint(r, ix)[e == 0]
    s = Spr(); glints(s, r[2:4]); o = over(o, s.render()); 
    for (a, b) in ((1, 1), (1, 2), (2, 1), (30, 30), (29, 30), (30, 29)): o[a, b] = np.append(r[2], 255)
    return o
def sglass(c):
    r = dye(c, 7, sat=1.1); y, x = np.mgrid[0:S, 0:S]; e = np.minimum(np.minimum(x, 31 - x), np.minimum(y, 31 - y)); o = paint(r, np.full((S, S), 3)); o[..., 3] = 118
    f = down(level(fbm(2, 2, 2, 'sgl'))); o[f > .15, :3] = r[4]; o[f < -.2, :3] = r[2]
    b = e == 0; o[b] = paint(r, np.where((x == 0) | (y == 0), 5, 1))[b]; o[b, 3] = 205; m = e == 1; o[m, :3] = r[2]; o[m, 3] = 150
    s = Spr(); glints(s, r[5:7]); g = s.render(); gm = g[..., 3] > 0; o[gm, :3] = g[gm, :3]; o[gm, 3] = 175; return o
def pane_top(c=None):
    v = guide.vanilla('block/glass_pane_top' if c is None else f'block/{c}_stained_glass_pane_top'); a = np.kron(v[..., 3], np.ones((2, 2))); r = ramp('#7fa6ae', '#a9cbcc', '#d3e8e2', '#f7fffa') if c is None else dye(c)[1:6]
    y, x = np.mgrid[0:S, 0:S]; xs = np.where(a.any(0))[0]; l = (x - xs[0]) / max(1, xs[-1] - xs[0]); n = len(r); ix = np.clip(((1 - l) * n).astype(int), 0, n - 1); o = paint(r, ix, a > 0); 
    if c: o[..., 3] = np.where(a > 0, 190, 0)
    return o
put('block/glass_pane_top', pane_top)
@tex('block/tinted_glass')
def tinted():
    r = ramp('#1c1826', '#2a2438', '#3b334b', '#554a68', '#7d6f8f', '#b1a3bd'); y, x = np.mgrid[0:S, 0:S]; e = np.minimum(np.minimum(x, 31 - x), np.minimum(y, 31 - y)); o = paint(r, np.full((S, S), 1)); o[..., 3] = 168
    o[e == 0] = paint(r, np.where((x == 0) | (y == 0), 4, 2))[e == 0]; s = Spr(); glints(s, r[3:5]); g = s.render(); gm = g[..., 3] > 0; o[gm, :3] = g[gm, :3]; o[gm, 3] = 200; return o

# ---- misc cubes -----------------------------------------------------------------------
@tex('block/bookshelf')
def bookshelf():
    import wood; j = wood.Join('oak', key='bs', vert=False); j.frame(1); im = j.out(); return books(im, wood)
BOOKC = ['#9c3a2f', '#2f5d7c', '#4d7a3a', '#c08a2e', '#6d3f73', '#35606b', '#8a5a33', '#b56a3c', '#44506f', '#7b2f3d']
def books(im, wood, key='books', gap=.0):
    g = rng(key); o = im.copy()
    for y0 in (2, 18):
        o[y0:y0 + 12, 2:30] = np.append(hexrgb('#1f1412'), 255); x = 2
        while x < 30:
            w = int(g.choice([2, 3, 3, 4])); w = min(w, 30 - x); h = int(g.integers(8, 12)); r = R(BOOKC[g.integers(len(BOOKC))], 5, lo=.16, hi=.14)
            if w < 2: r = R('#6a5140', 5)
            top = y0 + 12 - h
            for i in range(w): o[top:y0 + 12, x + i, :3] = r[3 if i == 0 else (1 if i == w - 1 else 2)]
            o[top, x:x + w, :3] = r[4]
            if w >= 3: 
                b = hexrgb('#e8c66a') if g.random() < .55 else r[4]; o[top + 2, x:x + w - 1, :3] = b; o[y0 + 9, x:x + w - 1, :3] = b
                if g.random() < .5: o[top + 4:top + 6, x + 1, :3] = b
            x += w
        o[y0 + 12, 2:30, :3] = wood.WOOD['oak'][5]
    return o
@tex('block/hay_block_side')
def hay():
    r = ramp('#7a5a14', '#9c761c', '#bd9328', '#d6ad38', '#e8c652', '#f5dc7c'); f = fbm(12, 2, 2, 'hay', warp=(perlin(3, 3, 'hayw') * .02, 0)); ix = clean(qw(down(.7 * f + .3 * light(blur(f, 1), 2)), (10, 22, 28, 22, 13, 5)), 1); im = paint(r, ix); b = ramp('#5c231c', '#8b332a', '#b04a38', '#cf7053')
    for y0 in (6, 22): im[y0:y0 + 4] = paint(b, np.array([3, 2, 2, 0])[:, None] + (np.arange(S)[None] % 4 == 3) * 0)[..., :]; im[y0 + 4, :, :3] = r[0]
    return im
@tex('block/hay_block_top')
def hayt():
    r = ramp('#7a5a14', '#9c761c', '#bd9328', '#d6ad38', '#e8c652', '#f5dc7c'); s = Spr(); s.put(np.ones(s.x.shape, bool), r[1:2], 0)
    for p in poisson(110, 'hayt', 8): x, y = p * S; s.ring(x, y, .55, 1.35, r[2:]) if rng(x).random() < .5 else s.blob(x, y, 1.3, 1.3, 0, r[1:])
    im = s.render(); b = ramp('#5c231c', '#8b332a', '#b04a38', '#cf7053')
    for z in (6, 22): im[:, z:z + 4] = paint(b, np.array([3, 2, 2, 0])[None, :])
    return im
@tex('block/honeycomb_block')
def honeycomb():
    r = ramp('#9c4c10', '#c46a14', '#e0881c', '#f2a52c', '#fcc04c', '#ffdd85'); pts = [((i + .5 * (j % 2)) / 4 % 1, (j + .5) / 4) for j in range(4) for i in range(4)]; V = Vor(pts, aspect=(1, 1)); e = V.edge; ix = 1 + q(np.clip(down(.5 + .4 * light(blur(-smooth(e, .02, .12), 1.4), 1.2) + .1 * rng('hc').uniform(-1, 1, 16)[V.id]), 0, .999), 4); ix = np.where(down((e < .055).astype(float)) > .5, 5, ix); return paint(r, clean(ix))
SL = ramp('#4a7a38', '#5c9546', '#72b058', '#8dc76f', '#acdb8c', '#d2eeb4')
@tex('block/slime_block')
def slime():
    y, x = np.mgrid[0:S, 0:S]; e = np.minimum(np.minimum(x, 31 - x), np.minimum(y, 31 - y)); o = paint(SL, np.where(e == 0, np.where(x + y < 31, 4, 1), 2 + (down(level(fbm(3, 3, 2, 'sl'))) > .1))); o[..., 3] = np.where(e == 0, 215, 165); m = (e >= 6); o[m, :3] = SL[1]; mm = e == 6; o[mm, :3] = SL[3]; o[m, 3] = 190
    s = Spr(); s.blob(9.5, 9.5, 2, 1.6, -.6, SL[5:6]); s.blob(24, 25, 1.2, 1, 0, SL[4:5]); return over(o, s.render())
HON = ramp('#a35a10', '#c87614', '#e6951f', '#f8b233', '#ffcf5e', '#ffec9e')
def honey(k):
    y, x = np.mgrid[0:S, 0:S]; e = np.minimum(np.minimum(x, 31 - x), np.minimum(y, 31 - y)); o = paint(HON, np.where(e == 0, np.where(x + y < 31, 5, 1), 3 - (down(level(fbm(2, 3, 2, 'hon'))) < -.05))); o[..., 3] = np.where(e == 0, 230, 200)
    s = Spr(); s.blob(8, 8, 2.2, 1.5, -.6, HON[5:6]); 
    if k == 'side':
        for xx, L in ((5, 9), (11, 14), (18, 8), (25, 17)): s.stroke([(xx, 0), (xx, L)], 2.4, 3.4, HON[2:], k=.4)
    return over(o, s.render())
for k in ('top', 'bottom', 'side'): put(f'block/honey_block_{k}', lambda k=k: honey(k))
def froglight(c, side):
    b = dict(ochre='#f4dc8a', verdant='#bfe6b0', pearlescent='#eaccd9')[c]; r = R(b, 6, lo=.2, hi=.08, sh=.3); y, x = np.mgrid[0:S, 0:S]
    if side: f = level(fbm(6, 2, 2, 'frogs', warp=(perlin(2, 2, 'fgw') * .05, 0))); ix = clean(qw(down(f), (6, 18, 30, 28, 14, 4)), 1); ix[0] = 5; ix[31] = 1
    else: d = np.hypot(x - 15.5, y - 15.5) + 1.6 * perlin(5, 5, 'frogt', w=S); ix = q(np.clip(.9 - (d % 6) / 9 - (d > 14) * .3, 0, .999), 6); ix = clean(ix)
    return paint(r, ix)
for c in ('ochre', 'verdant', 'pearlescent'): put(f'block/{c}_froglight_side', lambda c=c: froglight(c, True)); put(f'block/{c}_froglight_top', lambda c=c: froglight(c, False))
@tex('block/shroomlight')
def shroomlight():
    r = ramp('#9c3d12', '#cc5f1c', '#ec8430', '#fba94f', '#ffcf7e', '#fff0b8'); ix, i, g = stones(poisson(20, 'shl'), 'shl', gap=.02, dome=.17, k=.9, tone=.10, steps=6, amb=.56); return paint(r, np.clip(ix, 0, 5))
def sponge(r, key):
    s = Spr(wrap=True); s.put(np.ones(s.x.shape, bool), r[2:5], np.clip(.5 + np.kron(down(level(fbm(4, 4, 2, key))), np.ones((SS, SS))) * 1.2, 0, .99)); g = rng(key)
    for p in poisson(17, key): x, y = p * S; q_ = g.uniform(1.1, 2.6); s.blob(x + .5, y + .6, q_ + .45, q_ + .35, 0, r[5:6]); s.blob(x, y, q_, q_ * .9, 0, r[0:2], k=-.5)
    return s.render()
put('block/sponge', lambda: sponge(ramp('#8a7524', '#a8912e', '#c6b03f', '#d9c654', '#e8d972', '#f6ec9e'), 'spg')); put('block/wet_sponge', lambda: sponge(ramp('#5b6426', '#747d30', '#8e9a42', '#a3b056', '#b9c673', '#d5dda0'), 'spg'))
MW = ramp('#4f0d12', '#6b1216', '#86191a', '#a02520', '#ba392c', '#d3573f')
put('block/nether_wart_block', lambda: paint(MW, np.clip(stones(poisson(40, 'nwb'), 'nwb', gap=.01, dome=.12, k=1.1, tone=.13, steps=6)[0], 0, 5)))
put('block/warped_wart_block', lambda: paint(ramp('#0a3d40', '#0f5452', '#146c66', '#1f8679', '#35a08d', '#5dbea6'), np.clip(stones(poisson(40, 'nwb'), 'nwb', gap=.01, dome=.12, k=1.1, tone=.13, steps=6)[0], 0, 5)))
BONE = ramp('#8d8467', '#b3aa88', '#cec6a5', '#dfd8bb', '#ece7d0', '#f9f6e6')
@tex('block/bone_block_side')
def bone_side():
    f = level(fbm(5, 1, 2, 'bone', warp=(perlin(2, 2, 'bnw') * .03, 0))); ix = 1 + clean(qw(down(f), (12, 28, 36, 24)), 1); ix = cracks(ix, 'bone', 4, (5, 10), 2, 0, .3, True); ix[0] = 5; ix[1] = 2; ix[30] = 4; ix[31] = 0; return paint(BONE, ix)
@tex('block/bone_block_top')
def bone_top():
    y, x = np.mgrid[0:S, 0:S]; e = np.minimum(np.minimum(x, 31 - x), np.minimum(y, 31 - y)); n = down(fbm(8, 8, 2, 'bnt')); ix = np.where(e < 5, np.where(x + y < 31, 4, 3), 1 + (n > .1) + (n > -.15)); ix = np.where(e == 5, np.where(x + y < 31, 0, 5), ix); ix = np.where(e == 0, np.where(x + y < 31, 5, 1), ix); ix = np.where((e > 5) & (n < -.28), 0, ix); return paint(BONE, ix)
KELP = ramp('#1e2415', '#2c351d', '#3c4726', '#4d5a31', '#61703f', '#7c8b54')
def dkelp(k):
    y, x = np.mgrid[0:S, 0:S]; f = level(fbm(3, 10, 2, 'dk', warp=(0, perlin(2, 2, 'dkw') * .05))); ix = clean(qw(down(f), (12, 26, 30, 21, 11)), 1); im = paint(KELP, ix); b = ramp('#5a4a2a', '#7e6a3e', '#a08a56')
    if k == 'side':
        for z in (7, 23): im[:, z:z + 3] = paint(b, np.array([2, 1, 0])[None, :])
    else:
        im[15:18] = paint(b, np.array([2, 1, 0])[:, None]); im[:, 15:18] = paint(b, np.array([2, 1, 0])[None, :])
    return im
for k in ('side', 'top', 'bottom'): put(f'block/dried_kelp_{k}', lambda k=k: dkelp(k))
CORAL = dict(tube='#3659c4', brain='#d0609e', bubble='#a622a8', fire='#b52a37', horn='#d9c13f')
def coral_block(k, dead=False):
    r = R('#8a837d', 6, lo=.18, hi=.16) if dead else R(CORAL[k], 6, lo=.2, hi=.18)
    if k == 'brain': n = np.abs(fbm(4, 4, 2, 'cbr', warp=(perlin(3, 3, 'cbw') * .06, 0))); return paint(r, clean(q(np.clip(down(n) * 3.1 + .12, 0, .999), 6)))
    if k == 'tube':
        s = Spr(wrap=True); s.put(np.ones(s.x.shape, bool), r[1:2], 0)
        for p in jgrid(4, 4, .16, 'ctb'): x, y = p * S; s.blob(x, y, 3.7, 3.7, 0, r[2:], k=.4); s.blob(x, y, 1.6, 1.6, 0, r[:2], k=-.4)
        return s.render()
    if k == 'bubble': return paint(r, np.clip(stones(poisson(34, 'cbb'), 'cbb', gap=.02, dome=.14, k=1.4, tone=.12, steps=6)[0], 0, 5))
    if k == 'fire': f = level(fbm(5, 3, 3, 'cfi', warp=(perlin(3, 3, 'cfw') * .1, 0))); return paint(r, clean(qw(down(.6 * light(blur(f, 1.5), 2.5) + .5 * f), (10, 22, 27, 22, 13, 6)), 1))
    ix, i, g = stones(jgrid(3, 5, .3, 'cho'), 'cho', gap=.03, dome=.12, k=1.2, tone=.14, steps=5); return paint(r, ix)
for k in CORAL: put(f'block/{k}_coral_block', lambda k=k: coral_block(k)); put(f'block/dead_{k}_coral_block', lambda k=k: coral_block(k, True))
@tex('block/mushroom_block_inside')
def mbi():
    r = ramp('#a58a5e', '#c2a878', '#d6bf92', '#e5d2aa', '#f2e4c4'); return paint(r, np.clip(stones(poisson(60, 'mbi'), 'mbi', gap=.0, dome=.08, k=-1.2, tone=.10, steps=5)[0], 0, 4))
def cap(r, spots, key):
    im = paint(r, 1 + strata(key, 3, 3, (12, 30, 36, 22), octv=3))
    if spots:
        s = Spr(wrap=True); w = ramp('#c9a99a', '#e3cdbd', '#f5e8da', '#fffaf0')
        for x, y, q_ in ((8, 9, 4.4), (24, 6, 3), (19, 19, 4.8), (5, 25, 3.2), (29, 27, 3.4), (13, 30, 1.8), (30, 15, 1.7)): s.blob(x + .4, y + .8, q_ + .3, q_ * .9 + .3, 0, r[:1]); s.blob(x, y, q_, q_ * .9, 0, w)
        im = over(im, s.render())
    return im
put('block/red_mushroom_block', lambda: cap(ramp('#6c1418', '#8e1d1e', '#ad2a26', '#c63a30', '#dc5843', '#ef8164'), True, 'rmb')); put('block/brown_mushroom_block', lambda: cap(ramp('#57392a', '#6d4a36', '#835c44', '#987056', '#ad876b', '#c4a286'), False, 'bmb'))
@tex('block/mushroom_stem')
def mstem():
    r = ramp('#9d9387', '#b7ada0', '#cbc2b4', '#dbd3c6', '#e9e3d7', '#f6f2e8'); f = level(fbm(6, 1, 2, 'mst', warp=(perlin(2, 2, 'msw') * .04, 0))); return paint(r, clean(qw(down(f), (8, 18, 30, 28, 16)), 1))
