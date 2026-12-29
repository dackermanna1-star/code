"""Ores, metals, gems and the copper family with its four ages of patina."""
from mats import *
from reg import tex, put, Anim
from terrain import stone, DEEP, deep_ix, NRACK, nrack_ix, frame_rings, STONE, blackstone, polished
from masonry import QZ
import guide

GEM = dict(
    coal=ramp('#14131b', '#22212b', '#33323c', '#4a4953', '#6b6a72', '#96959a'), iron=ramp('#7a4f3c', '#a26f54', '#c6906f', '#dfb08e', '#f1cfb0', '#fdebd4'),
    copper=ramp('#7a3420', '#a94d2c', '#d26e3f', '#ee935c', '#fcbb86', '#ffe0ba'), gold=ramp('#8a4a12', '#bd7718', '#e6a727', '#fbd148', '#ffec86', '#fffcd4'),
    redstone=ramp('#4f0508', '#850a0c', '#bb1512', '#ea2b1c', '#ff6a4a', '#ffc0a0'), emerald=ramp('#06402a', '#0b6a3c', '#149752', '#2fc46c', '#79e898', '#d6ffd8'),
    lapis=ramp('#131f5c', '#1d3385', '#2b4db0', '#4570d2', '#7ba0ea', '#c4dafc'), diamond=ramp('#0e5a66', '#1c8c92', '#35bdb8', '#6fe3d6', '#b4f8ea', '#f4fffb'), quartz=ramp('#8f7f7e', '#b8a8a2', '#d8cac0', '#ece2d6', '#faf4ea', '#ffffff'))
def ore(base, kind, key, deep=False):
    im = base.copy(); r = GEM[kind] if not (deep and kind == 'coal') else ramp('#0c0b12', '#1d1c26', '#34333f', '#54535f', '#807f8a', '#b4b3ba'); s = Spr(wrap=True); sh = Spr(wrap=True); g = rng('ore', key)
    dk = unlab(lab(base[..., :3].reshape(-1, 3)).min(0) * .75 + INK * .25)[None]
    sites = dict(coal=((7, 7), (22, 5), (15, 16), (27, 19), (6, 24), (20, 28)), iron=((8, 6), (24, 8), (14, 17), (28, 23), (6, 26), (19, 29)), copper=((6, 8), (21, 6), (13, 18), (27, 17), (8, 28), (22, 27)),
                 gold=((9, 6), (25, 10), (15, 18), (5, 22), (25, 26), (14, 29)), redstone=((7, 6), (23, 7), (14, 15), (28, 18), (6, 23), (20, 26)), emerald=((8, 8), (23, 6), (17, 18), (6, 24), (27, 25)),
                 lapis=((7, 8), (22, 5), (14, 16), (27, 17), (7, 26), (20, 27)), diamond=((8, 7), (24, 9), (13, 19), (27, 25), (5, 29)), quartz=((7, 6), (22, 8), (13, 18), (27, 21), (6, 27), (19, 29)))[kind]
    for n, (x, y) in enumerate(sites):
        x += g.uniform(-1, 1); y += g.uniform(-1, 1); a = g.uniform(-.6, .6)
        if kind in ('coal', 'iron', 'copper', 'gold', 'lapis'):
            sz = dict(coal=(2.9, 2.2), iron=(2.6, 1.9), copper=(2.5, 2), gold=(2.5, 1.7), lapis=(2.2, 1.8))[kind]
            parts = [(0, 0, 1.)] + [(g.uniform(-3, 3), g.uniform(-2.4, 2.4), g.uniform(.5, .78)) for _ in range(2)]
            for px, py, q_ in parts: sh.blob(x + px + .2, y + py + .3, sz[0] * q_ + 1.0, sz[1] * q_ + 1.0, a, dk)
            for px, py, q_ in parts[::-1]:
                if kind == 'coal':
                    k = 6; an = np.sort(g.uniform(0, 6.28, k)); pts = [(x + px + np.cos(t) * sz[0] * q_ * 1.1, y + py + np.sin(t) * sz[1] * q_ * 1.15) for t in np.linspace(0, 6.28, k, endpoint=False) + a]; s.poly(pts, r, amb=.42, bevel=1.6, k=.5)
                else: s.blob(x + px, y + py, sz[0] * q_, sz[1] * q_, a, r, k=.62, amb=.46)
            if kind == 'copper': s.blob(x + parts[1][0], y + parts[1][1] + .7, .9, .7, 0, ramp('#3f8f7c', '#7cc7ab'))
            if kind == 'lapis': s.blob(x + parts[2][0] * .7, y + parts[2][1] * .7, .55, .55, 0, ramp('#f0cf6a'))
        elif kind == 'redstone':
            for px, py, q_ in [(0, 0, 1.)] + [(g.uniform(-3, 3), g.uniform(-3, 3), .6) for _ in range(3)]: sh.blob(x + px, y + py, 2.2 * q_ + 1.2, 2.0 * q_ + 1.2, 0, ramp('#3a0b12') if not deep else ramp('#2a0710')); s.blob(x + px, y + py, 2.2 * q_, 1.9 * q_, a, r, k=.6, amb=.5)
        else:
            H, Wd = dict(emerald=(3.6, 2.5), diamond=(3.3, 3.1), quartz=(3.4, 1.7))[kind]
            for px, py, q_ in ([(0, 0, 1.)] + ([(g.uniform(2.6, 3.8) * g.choice([-1, 1]), g.uniform(-2.4, 2.4), .55)] if kind != 'emerald' else [])):
                aa = a * (1.6 if kind == 'quartz' else .35); c_, s_ = np.cos(aa), np.sin(aa); rot = lambda P: [(x + px + (u * c_ - v * s_) * q_, y + py + (u * s_ + v * c_) * q_) for u, v in P]
                P = dict(emerald=[(-Wd * .5, -H), (Wd * .5, -H), (Wd, -H * .45), (Wd, H * .45), (Wd * .5, H), (-Wd * .5, H), (-Wd, H * .45), (-Wd, -H * .45)], diamond=[(-Wd * .6, -H * .8), (Wd * .6, -H * .8), (Wd, -H * .15), (0, H), (-Wd, -H * .15)], quartz=[(0, -H), (Wd, -H * .35), (Wd * .7, H * .8), (-Wd * .6, H), (-Wd, -H * .1)])[kind]
                sh.poly([(X * 1 + (X - x - px) * .42 + .1, Y + (Y - y - py) * .34 + .2) for X, Y in rot(P)], dk, bevel=0); s.poly(rot(P), r, amb=.52, bevel=1.3, k=.46, grad=.5)
                if q_ == 1.: s.poly(rot([(u * .42 - .3, v * .42 - .4) for u, v in P]), r[4:6], bevel=.8, amb=.6)
    im = over(im, sh.render(.45)); return over(im, s.render(.45))
def ore_all():
    for k in ('coal', 'iron', 'copper', 'gold', 'redstone', 'emerald', 'lapis', 'diamond'):
        put(f'block/{k}_ore', lambda k=k: ore(stone(1), k, k)); put(f'block/deepslate_{k}_ore', lambda k=k: ore(paint(DEEP, deep_ix(1)), k, k, True))
ore_all()
put('block/nether_gold_ore', lambda: ore(paint(NRACK, nrack_ix(1)), 'gold', 'ngold')); put('block/nether_quartz_ore', lambda: ore(paint(NRACK, nrack_ix(1)), 'quartz', 'nq'))
@tex('block/ancient_debris_side')
def debris():
    r = ramp('#33211f', '#48302b', '#5e4139', '#735349', '#8a685c', '#a78376', '#c9a99a'); f = level(fbm(3, 6, 3, 'deb', warp=(perlin(2, 2, 'dbw') * .1, perlin(2, 3, 'dbv') * .06))); ix = clean(qw(down(.6 * light(blur(f, 1.8), 2.4) + .5 * f), (8, 20, 28, 22, 14, 6, 2)), 2); return paint(r, cracks(ix, 'deb', 5, (5, 11), 2, 1, .5))
@tex('block/ancient_debris_top')
def debris_top():
    r = ramp('#33211f', '#48302b', '#5e4139', '#735349', '#8a685c', '#a78376', '#c9a99a'); y, x = np.mgrid[0:S, 0:S]; d = np.hypot(x - 15.5, y - 15.5) + 2.4 * perlin(4, 4, 'debt', w=S); a = np.arctan2(y - 15.5, x - 15.5); s = np.sin((d * .19 + a / 6.28) * 6.28); ix = q(np.clip(.5 + .3 * s + .12 * perlin(7, 7, 'debq', w=S), 0, .999), 6); return paint(r, clean(ix, 2))
GEM['netherite'] = ramp('#1a171d', '#292529', '#393336', '#4a4344', '#5f5655', '#7b706b', '#a39589')

# ---- storage blocks -------------------------------------------------------------------
def metal(r, key, style):
    y, x = np.mgrid[0:S, 0:S]; e = np.minimum(np.minimum(x, 31 - x), np.minimum(y, 31 - y)); n = len(r)
    br = strata(key, 1, 14, (1, 5, 1), octv=2, flat=0) - 1
    if style == 'iron':                      # rolled plates
        ix = 4 + br; ly = y % 8; ix = np.where(ly == 0, 6, ix); ix = np.where(ly == 7, 2, ix); ix = np.where(ly == 6, 3, ix); ix = np.where(x == 0, np.maximum(ix, 5), ix); ix = np.where(x == 31, 2, ix)
        for a in (3, 28):
            for b in (3, 11, 19, 27): ix[b, a] = 6; ix[b + 1, a] = 1; ix[b, a + 1 if a == 3 else a - 1] = 2
        return paint(r, np.clip(ix, 0, n - 1))
    if style == 'gold':                      # cast face with rolled rim and a diagonal gleam
        sh = down(fbm(2, 2, 2, key)); g = (x + y) / 62; v = .62 + .14 * sh - .10 * g; ix = q(np.clip(v, 0, .999), 6); d = (x - y) ; 
        ix = np.where(((x + y > 17) & (x + y < 24)) | ((x + y > 26) & (x + y < 29)), np.minimum(5, ix + 1), ix); ix = np.where(e == 0, np.where(x + y < 31, 5, 1), ix); ix = np.where(e == 1, np.where(x + y < 31, 4, 2), ix); ix = np.where(e == 2, np.where(x + y < 31, 2, 5), ix); return paint(r, ix)
def facet_block(r, key, k=16, inset=True):
    y, x = np.mgrid[0:S, 0:S]; n = S // k; lx, ly = x % k, y % k; e = np.minimum(np.minimum(lx, k - 1 - lx), np.minimum(ly, k - 1 - ly)); id_ = (x // k) + (y // k) * n; t = rng(key).integers(0, 2, 64)[id_]
    top, lef, bot = (ly <= lx) & (ly <= k - 1 - lx), (lx < ly) & (lx <= k - 1 - ly), (ly > lx) & (ly > k - 1 - lx); c = np.where(top, 4, np.where(lef, 4, np.where(bot, 1, 2))); f = 3
    b = k // 4; ix = np.where(e < b, c, f + (((lx + ly) > k * .62) & ((lx + ly) < k * .95)) * 1); ix = np.where(e == 0, np.where(top | lef, 5, 0), ix); ix = np.where((e == b), np.where(lx + ly < k, 2, 5), ix); ix[(lx == b + 1) & (ly == b + 1)] = 5; return paint(r, np.clip(ix, 0, 5))
IRONB = ramp('#83848c', '#a1a2a6', '#bcbcbc', '#d2d1cd', '#e2e0da', '#efede5', '#fdfbf2')
put('block/iron_block', lambda: metal(IRONB, 'ib', 'iron')); put('block/gold_block', lambda: metal(ramp('#a85f14', '#d08a1c', '#eeb02c', '#fbcb45', '#ffe272', '#fff6b8'), 'gb', 'gold'))
put('block/diamond_block', lambda: facet_block(ramp('#1f8f94', '#38b3b0', '#5dd0c8', '#86e4da', '#b6f3e9', '#efffFB'), 'db', 16)); put('block/emerald_block', lambda: facet_block(ramp('#0a5a34', '#118046', '#1ea65a', '#3cc974', '#7fe69c', '#d2ffd4'), 'eb', 32))
@tex('block/lapis_block')
def lapisb():
    r = GEM['lapis']; ix = np.clip(strata('lab', 3, 3, (12, 32, 34, 18, 4), octv=3), 0, 4); y, x = np.mgrid[0:S, 0:S]; e = np.minimum(np.minimum(x, 31 - x), np.minimum(y, 31 - y)); ix = np.where(e == 0, np.where(x + y < 31, 4, 0), ix); ix = np.where(e == 1, np.where(x + y < 31, 3, 1), ix); im = paint(r, ix); s = Spr(wrap=True); g = rng('lbg')
    for p in poisson(12, 'lbg'): xx, yy = p * S; s.stroke([(xx, yy), (xx + g.uniform(-3, 3), yy + g.uniform(-2, 2))], 1.05, .8, ramp('#c08a2a', '#f0cf6a', '#fff0b0'))
    return over(im, s.render(.45))
def crystal_block(r, key, n=20, bright=0):
    V = Vor(poisson(n, key)); g = rng(key); a = g.uniform(0, 6.28, V.n)[V.id]; f = down((np.cos(a) * V.dx + np.sin(a) * V.dy) * 3.6 + g.uniform(-.3, .3, V.n)[V.id]); ix = clean(qw(f, (12, 24, 28, 20, 11, 5)), 1); e = down((V.edge < .024).astype(float)) > .5; return paint(r, np.where(e, np.maximum(0, ix - 2), ix))
put('block/redstone_block', lambda: crystal_block(ramp('#4f0508', '#7a0a0c', '#a31412', '#c92219', '#ea4a30', '#ff9070'), 'rsb', 18)); put('block/coal_block', lambda: crystal_block(ramp('#0c0b12', '#15141c', '#201f28', '#2f2e38', '#474650', '#6b6a73'), 'cob', 22))
AME = ramp('#4a2f80', '#6442a2', '#7f58c0', '#9b75d6', '#bb9be8', '#e2cff9')
put('block/amethyst_block', lambda: crystal_block(AME, 'ame', 17))
@tex('block/budding_amethyst')
def budding():
    im = crystal_block(AME, 'ame', 17); s = Spr(); r = ramp('#3a2168', '#6a45a8', '#a784de', '#dcc4f8', '#fff4ff')
    for a in np.arange(4) * np.pi / 2 + .78: s.leaf(16, 16, 16 + np.cos(a) * 8, 16 + np.sin(a) * 8, 4, r, rib=.99)
    s.blob(16, 16, 2.2, 2.2, 0, r[3:]); return over(im, rim(s.render(), .5, .2))
def lumps(r, key): return paint(r, stones(poisson(19, key), key, gap=.03, dome=.16, k=1.35, tone=.13, steps=6, rough=.08)[0])
put('block/raw_iron_block', lambda: lumps(ramp('#6e4a3a', '#8f6650', '#ad8067', '#c79b80', '#ddb89d', '#f0d4bd'), 'rib')); put('block/raw_gold_block', lambda: lumps(ramp('#8f5512', '#b8781b', '#d99a28', '#efb93b', '#fcd662', '#fff0a0'), 'rgb')); put('block/raw_copper_block', lambda: over(lumps(ramp('#5c3024', '#7f4230', '#a3573d', '#c2704f', '#dc916c', '#f0b794'), 'rcb'), pebble_layer('rcp', 9, (.9, 1.8), ramp('#2f6b5c', '#4b9079', '#76b598'))))
@tex('block/netherite_block')
def netherite_block():
    ix, d, x, y, tl = frame_rings(GEM['netherite'], 'neb', [(1, -1), None, (-2, -2), (-1, 2)]); s = Spr(); r = GEM['netherite']
    for a, b in ((8, 8), (24, 8), (8, 24), (24, 24)): s.blob(a, b, 1.6, 1.6, 0, r[2:])
    s.poly([(16, 9), (23, 16), (16, 23), (9, 16)], r[1:6], bevel=1.6); s.poly([(16, 13), (19, 16), (16, 19), (13, 16)], ramp('#8a5a24', '#c98d3a', '#f0c46a'), bevel=1); return over(paint(r, ix), s.render())

# ---- copper -----------------------------------------------------------------------------
CU = [ramp('#6b2a1c', '#8c3e28', '#ad5538', '#c96f4b', '#de8c64', '#efac86', '#fdd3b2'), ramp('#523a32', '#6d5044', '#886857', '#a1806c', '#b89984', '#cdb49f', '#e4d2bf'), ramp('#3c4a3a', '#4f6349', '#64795a', '#7b906e', '#94a886', '#afc0a1', '#cfdbc2'), ramp('#1d4f47', '#296a5d', '#398573', '#4f9f8a', '#6cb7a0', '#91ceb7', '#c2e6d3')]
PAT = [None, ramp('#4c6353', '#5f7a65', '#749078', '#8ba78d', '#a6bea4', '#c4d5be', '#e0ead8'), ramp('#2a5a4d', '#387161', '#4a8a76', '#61a28b', '#7fb9a0', '#a3cfb7', '#cfe6d4'), ramp('#5c5240', '#6f6a52', '#838167', '#97987e', '#aeb097', '#c6c8b2', '#e0e1d0')]
AGE = ['', 'exposed_', 'weathered_', 'oxidized_']; COVER = [0, .24, .58, .08]
def patina(ix, age, key='pat', h=None, a=None):
    """Colour an index map as copper of a given age: verdigris gathers in recesses and runs downward."""
    h_, w_ = ix.shape; im = paint(CU[age], np.clip(ix, 0, 6), a)
    if age:
        f = np.tile(down(fbm(4, 3, 3, ('pat', key, age))), (-(-h_ // S), -(-w_ // S)))[:h_, :w_]; f = f - .035 * (ix - 3); m = clean((f > np.quantile(f, 1 - COVER[age])).astype(int), 2) > 0; p = paint(PAT[age], np.clip(ix + (m & ~np.roll(m, 1, 0)), 0, 6), a); im[m] = p[m]
    return im
@lru_cache(None)
def cu_plain():
    b = 3 + strata('cub', 2, 10, (1, 5, 1.4), octv=2) - 1; y, x = np.mgrid[0:S, 0:S]; e = np.minimum(np.minimum(x, 31 - x), np.minimum(y, 31 - y)); ix = np.where(e == 0, np.where(x + y < 31, 5, 1), b); ix = np.where((e == 1) & (x + y > 31), 2, ix); gl = ((x + y > 14) & (x + y < 19)) | ((x + y > 21) & (x + y < 23)); return np.where(gl & (e > 1), np.minimum(5, ix + 1), ix)
@lru_cache(None)
def cu_cut():
    y, x = np.mgrid[0:S, 0:S]; lx, ly = x % 16, y % 16; b = 3 + strata('cuc', 2, 9, (1, 5, 1.4), octv=2) - 1; ix = np.where((lx == 0) | (ly == 0), 5, b); ix = np.where((lx == 15) | (ly == 15), 0, ix); ix = np.where(((lx == 14) | (ly == 14)) & (lx < 15) & (ly < 15), 2, ix); return ix + ((x // 16 + y // 16) % 2) * ((ix > 1) & (ix < 5)) * 1
@lru_cache(None)
def cu_chis():
    ix, d, x, y, tl = frame_rings(CU[0], 'cuch', [(1, -1), None, (-3, -3), (-2, 2)]); r = np.hypot(x - 15.5, y - 15.5); a = np.arctan2(y - 15.5, x - 15.5); k = 9.6 * (.80 + .20 * np.cos(8 * a)); m = r < k; ix = np.where(m, np.where(x + y < 31, 5, 2), ix); ix = np.where((r < k - 1.4), 3 + (np.cos(8 * a) > .2), ix); ix = np.where(np.abs(r - 4.6) < .8, 1, ix); ix = np.where(r < 3.6, np.where(x + y < 31, 6, 4), ix); return ix
def cu_grate():
    s = np.mgrid[0:S, 0:S]; y, x = s; lx, ly = x % 8, y % 8; d = np.abs(lx - 3.5) + np.abs(ly - 3.5); a = d > 3.6; ix = np.full((S, S), 3); ix = np.where((d <= 4.6), np.where(ly < 4, 1, 5), ix); ix = np.where((lx == 7) & (ly == 7), 6, ix); e = np.minimum(np.minimum(x, 31 - x), np.minimum(y, 31 - y)); a |= e < 2; ix = np.where(e == 0, np.where(x + y < 31, 5, 1), np.where(e == 1, 3, ix)); return ix, a
def bulb(age, lit, pw):
    ix = np.array(cu_plain()); y, x = np.mgrid[0:S, 0:S]; ix, d, x, y, tl = frame_rings(CU[0], 'bulb', [(1, -1), None, (-3, -3), (-1, 2), None]); im = patina(ix, age, 'bulb'); gl = [('#5a1f10', '#9a3f16', '#de7a24', '#ffb84a', '#ffe590', '#fffbe0'), ('#4c2414', '#8a451c', '#cf7c30', '#f7b256', '#ffdf95', '#fff8dc'), ('#40281a', '#7a4a26', '#b97c3c', '#e6ac5e', '#fbd693', '#fff4d4'), ('#36281e', '#6a4a2e', '#a07644', '#cf9f60', '#eecb90', '#fdeecb')][age] if lit else ('#2a1a18', '#3d2823', '#54382f', '#6e4c3f', '#8d6856', '#b18e78'); s = Spr(); r = ramp(*gl)
    s.blob(16, 16, 9.4, 9.4, 0, CU[age][0:1]); s.blob(16, 16, 8.2, 8.2, 0, r, amb=.62 if lit else .42, k=.30 if lit else .45); s.blob(13, 12.6, 2, 1.5, -.6, r[5:6])
    im = over(im, s.render()); f = CU[age]
    for k in (10, 21):
        c = np.abs(x - k) < 1; m = c & (np.hypot(x - 15.5, y - 15.5) < 9.6); im[m, :3] = f[np.where(x[m] == k, 2, 4)]; m = (np.abs(y - k) < 1) & (np.hypot(x - 15.5, y - 15.5) < 9.6); im[m, :3] = f[np.where(y[m] == k, 2, 4)]
    if pw: s = Spr(); s.blob(16, 16, 2.2, 2.2, 0, ramp('#7a0a0c', '#d8201a', '#ff6a4a', '#ffd0b0')); im = over(im, rim(s.render(), .6, .4))
    return im
def cu_door():
    y, x = np.mgrid[0:64, 0:S]; ix = 3 + np.vstack([strata('cud', 2, 10, (1, 5, 1.4), octv=2)] * 2) - 1; a = np.ones((64, S), bool); e = np.minimum(np.minimum(x, 31 - x), np.minimum(y, 63 - y)); ix = np.where(e == 0, np.where((x == 0) | (y == 0), 5, 1), ix)
    u, v = x - 15.5, y - 15.5; bar = np.minimum(np.abs(u - v), np.abs(u + v)) / 1.414; win = (np.abs(u) < 10) & (np.abs(v) < 10); hub = np.hypot(u, v) < 4.4; op = win & (bar > 2) & ~hub; a &= ~op
    up, dn = np.roll(op, -1, 0) & ~op, np.roll(op, 1, 0) & ~op; ix[up] = 1; ix[dn] = 6; ix = np.where(hub, np.where(u + v < 0, 5, 2), ix); ix = np.where(np.hypot(u, v) < 2.6, 3, ix)
    def pan(x0, y0, x1, y1): ix[y0, x0:x1] = 1; ix[y0:y1, x0] = 1; ix[y1 - 1, x0:x1] = 5; ix[y0:y1, x1 - 1] = 5
    pan(5, 34, 27, 59); m = (np.abs((x - 16) - (y - 46) * .8) < 1.2) & (x > 5) & (x < 26) & (y > 34) & (y < 58); ix[m] = 5; ix[np.roll(m, 1, 0) & ~m & (x > 5) & (x < 26) & (y > 35) & (y < 58)] = 1
    for q_ in (2, 29):
        for w in (3, 28, 35, 60): ix[w, q_] = 6; ix[w + 1, q_] = 1
    return ix, a
def cu_trap():
    y, x = np.mgrid[0:S, 0:S]; ix = 3 + strata('cut', 2, 10, (1, 5, 1.4), octv=2) - 1; e = np.minimum(np.minimum(x, 31 - x), np.minimum(y, 31 - y)); ix = np.where(e == 0, np.where(x + y < 31, 5, 1), ix); u, v = x - 15.5, y - 15.5; bar = np.minimum(np.abs(u - v), np.abs(u + v)) / 1.414; hub = np.hypot(u, v) < 5; op = (np.maximum(np.abs(u), np.abs(v)) < 10) & (bar > 2) & ~hub; ix[np.roll(op, -1, 0) & ~op] = 1; ix[np.roll(op, 1, 0) & ~op] = 6; ix = np.where(hub, np.where(u + v < 0, 5, 2), ix); ix = np.where(np.hypot(u, v) < 3, 3, ix); return ix, ~op
def cu_guide(name, age, vname, **k):
    """Copper hardware with vanilla UV layouts: value structure from the guide, colour from the patina system."""
    im = guide.repaint(vname, sigma=.06, **k); a = im[..., 3] > 127; l = lab(im[..., :3])[..., 0]; mt = pickcu(im); lo, hi = np.quantile(l[a & mt], (.03, .97)) if (a & mt).any() else (0, 1); ix = np.clip(((l - lo) / max(.05, hi - lo) * 5.2 + .8), 0, 6).astype(int); c = patina(ix, age, name); out = im.copy(); m = a & mt; out[m, :3] = c[m, :3]; return out
def pickcu(im):
    return np.ones(im.shape[:2], bool)
def pickcu_lantern(im): return None
for i, p in enumerate(AGE):
    put(f'block/{p}copper' if i else 'block/copper_block', lambda i=i: patina(cu_plain(), i)); put(f'block/{p}cut_copper', lambda i=i: patina(cu_cut(), i, 'cut')); put(f'block/{p}chiseled_copper', lambda i=i: patina(cu_chis(), i, 'chi'))
    put(f'block/{p}copper_grate', lambda i=i: patina(cu_grate()[0], i, 'gr', a=cu_grate()[1]))
    for l in (0, 1):
        for w in (0, 1): put(f'block/{p}copper_bulb' + ('_lit' if l else '') + ('_powered' if w else ''), lambda i=i, l=l, w=w: bulb(i, l, w))
    put(f'block/{p}copper_door_top', lambda i=i: patina(cu_door()[0], i, 'door', a=cu_door()[1])[:S]); put(f'block/{p}copper_door_bottom', lambda i=i: door_lock(patina(cu_door()[0], i, 'door', a=cu_door()[1]))[S:]); put(f'block/{p}copper_trapdoor', lambda i=i: patina(cu_trap()[0], i, 'trap', a=cu_trap()[1]))
    put(f'block/{p}lightning_rod', lambda i=i, p=p: cu_guide('rod', i, f'block/{p}lightning_rod')); put(f'block/{p}copper_bars', lambda i=i, p=p: cu_guide('bars', i, f'block/{p}copper_bars')); put(f'block/{p}copper_chain', lambda i=i, p=p: cu_guide('chain', i, f'block/{p}copper_chain'))
def door_lock(im):
    s = Spr(S, 64); r = ramp('#22222c', '#3a3b45', '#575961', '#7b7d81', '#a4a5a3', '#cfcdc4'); s.poly([(24.6, 32.5), (29, 32.5), (29, 40), (24.6, 40)], r[1:5], bevel=1); s.ring(26.8, 40, 1.4, 2.8, r); return over(im, rim(s.render(), .5, .2))
