"""Water, lava, fire, ice, portals and the living dark of sculk."""
from mats import *
from reg import tex, put, Anim
from terrain import SNOWR, SSAND
import guide

def loopf(fx, fy, key, t, w=W, h=None, n=2):
    """Noise that loops in t: walk two octave fields around a circle."""
    a = 2 * np.pi * t; o = 0
    for i, (dx, dy) in enumerate(((np.cos(a), np.sin(a)), (-np.sin(a), np.cos(a)))): o = o + perlin(fx * (1 + i), fy * (1 + i), (key, i), w, h, warp=(dx * .055, dy * .055)) * (1 if i == 0 else .6)
    return o
WAT = ramp('#6f7f9c', '#8595ac', '#9cabbb', '#b6c3c9', '#d6dfdb', '#ffffff')   # tinted by biome
def caustic(t, key='wat', fx=3):
    """Webbed caustic light."""
    a = 2 * np.pi * t; pts = poisson(13, key); g = rng(key); ph = g.uniform(0, 6.28, (13, 2)); p = (pts + .045 * np.stack([np.cos(a + ph[:, 0]), np.sin(a + ph[:, 1])], 1)) % 1
    V = Vor(p, warp=(loopf(2, 2, key + 'x', t) * .035, loopf(2, 2, key + 'y', t) * .035)); return 1 - smooth(V.edge, 0, .10), V
def water_px(t):
    c, V = caustic(t); n = loopf(2, 3, 'wsw', t); v = .34 + .16 * n + .20 * c; ix = clean(q(np.clip(down(v), 0, .999), 6), 1); im = paint(mix(WAT, WAT[3], .3), np.clip(ix, 0, 5)); im[..., 3] = 168 + 8 * np.clip(ix, 0, 5); return im
@tex('block/water_still')
def water_still(): return Anim([water_px(i / 32) for i in range(32)], frametime=2)
@tex('block/water_flow')
def water_flow():
    """64px flow sheet; streaks travel exactly one period."""
    n = 64; w = n * 2; f = fbm(5, 3, 3, 'wfl', w, warp=(perlin(3, 3, 'wfw', w) * .04, 0)); s2 = np.abs(fbm(9, 2, 2, 'wfs', w, warp=(perlin(3, 4, 'wfq', w) * .03, 0))); v = .36 + .22 * f + .34 * (1 - smooth(s2, 0, .10)); v = v.reshape(n, 2, n, 2).mean((1, 3)); ix = clean(q(np.clip(v, 0, .999), 6), 1); im = paint(WAT, ix); im[..., 3] = 168 + 8 * ix
    return Anim([np.roll(im, i * 2, 0) for i in range(32)], frametime=1)
@tex('block/water_overlay')
def wo(): im = water_px(0); im[..., 3] = 150; return im
LAV = ramp('#5e130c', '#8f220c', '#c43f0c', '#ea6a12', '#fb9a25', '#ffc94a', '#fff2a0')
def lava_px(t):
    c, V = caustic(t, 'lav'); n = loopf(2, 2, 'lsw', t); cr = rng('lav', 'c').uniform(-1, 1, 13)[V.id]; v = .50 + .34 * n + .13 * c + .07 * cr + .12 * loopf(4, 5, 'lsw2', t); return paint(LAV, clean(qw(down(v), (6, 13, 22, 25, 18, 11, 5)), 1))
@tex('block/lava_still')
def lava_still(): fr = [lava_px(i / 20) for i in range(20)]; return Anim(fr, frametime=4, interpolate=True)
@tex('block/lava_flow')
def lava_flow():
    n = 64; w = 128; c = Vor(poisson(34, 'lfl'), w, warp=(fbm(3, 3, 2, 'lfw', w) * .05, fbm(3, 3, 2, 'lfv', w) * .05), aspect=(1, .7)); v = .7 * fbm(5, 3, 3, 'lff', w) + .2 * (1 - smooth(c.edge, 0, .06)); v = v.reshape(n, 2, n, 2).mean((1, 3)); im = paint(LAV, clean(qw(v, (7, 14, 22, 24, 17, 11, 5)), 1)); return Anim([np.roll(im, i * 2, 0) for i in range(32)], frametime=3)
FIRE = ramp('#9c1f0c', '#d8440f', '#f7781a', '#ffaf35', '#ffdf6b', '#fffbd0'); SOUL = ramp('#0b4a63', '#0f7490', '#1fa7b8', '#55d4d6', '#a8f4ea', '#f4fffb')
def flame(t, r, key, h=30, n=7, w=S, base=32.5):
    """Tongues of fire: overlapping teardrops whose tips lick and detach."""
    s = Spr(w, S, 3); g = rng('fl', key); xs = (np.arange(n) + .5) * w / n + g.uniform(-1.2, 1.2, n); ph = g.uniform(0, 1, n); H = g.uniform(.6, 1.05, n)
    for lay, (kk, sc) in enumerate(((0, 1.), (1, .78), (3, .5))):
        for i in range(n):
            q_ = 2 * np.pi * (t + ph[i]); hh = h * H[i] * sc * (1 + .16 * np.sin(q_)); sw = 2.6 * np.sin(q_ + 1.1); wd = (w / n) * (2.1 - .5 * lay)
            s.leaf(xs[i], base + 1.5, xs[i] + sw, base - hh, wd, r[kk:kk + 3], rib=False, bend=1.4 * np.sin(q_ + 2.4), belly=.28)
    for i in range(4):
        f = (t + i * .27) % 1; x = xs[(i * 3) % n] + 2 * np.sin(6.28 * f + i); y = base - h * (.55 + .55 * f)
        if y > 0: s.blob(x, y, 1.1 * (1 - f) + .3, 1.5 * (1 - f) + .3, 0, r[2:4])
    return s.render(.45)
for n_, r_ in (('fire', FIRE), ('soul_fire', SOUL)):
    for k in (0, 1): put(f'block/{n_}_{k}', lambda k=k, r_=r_: Anim([flame(i / 16, r_, k) for i in range(16)], frametime=2))
put('block/campfire_fire', lambda: Anim([flame(i / 8, FIRE, 'c', 27, 4, base=31) for i in range(8)], frametime=3)); put('block/soul_campfire_fire', lambda: Anim([flame(i / 8, SOUL, 'c', 27, 4, base=31) for i in range(8)], frametime=3))

# ---- ice ---------------------------------------------------------------------------
ICE = ramp('#5f93d8', '#77a9e6', '#90bdf0', '#abd1f7', '#cbe5fc', '#eefaff')
def ice(r, key, nc, al=None, shine=True):
    f = level(fbm(3, 3, 3, key, warp=(perlin(2, 2, key + 'w') * .1, 0))); ix = 1 + clean(qw(down(f), (16, 34, 34, 16)), 2); s = Spr(wrap=True); g = rng(key)
    for p in poisson(nc, key):
        x, y = p * S; a = g.uniform(0, 6.28); pts = [(x, y)]
        for _ in range(3): a += g.uniform(-.6, .6); pts.append((pts[-1][0] + np.cos(a) * 4.4, pts[-1][1] + np.sin(a) * 4.4))
        s.stroke([(u + .7, v + .7) for u, v in pts], .9, .6, r[0:1]); s.stroke(pts, 1., .6, r[5:])
    im = over(paint(r, ix), s.render(.42)); 
    if al: im[..., 3] = al
    return im
put('block/ice', lambda: ice(ICE, 'ice', 5, 178)); put('block/packed_ice', lambda: ice(ramp('#6a93cf', '#7ea6dc', '#93b9e7', '#aaccf0', '#c5dff7', '#e8f6ff'), 'pice', 7)); put('block/blue_ice', lambda: ice(ramp('#3d74cf', '#4f88de', '#659ceb', '#7fb2f4', '#a2ccfb', '#d9f0ff'), 'bice', 6))
for k in range(4): put(f'block/frosted_ice_{k}', lambda k=k: ice(ICE, 'ice', 5 + 4 * k, 185))
@tex('block/powder_snow')
def pows():
    f = level(fbm(4, 4, 3, 'psn')); return paint(SNOWR, 1 + clean(qw(down(.5 * light(blur(f, 2), 3) + .5 * f), (12, 28, 34, 26)), 1))

# ---- portals & sculk --------------------------------------------------------------------
@tex('block/nether_portal')
def portal():
    r = ramp('#2a0a5e', '#4413a0', '#6424d4', '#8a45f2', '#b57aff', '#e6c8ff'); fr = []; x, y = grid()
    for t in range(32):
        w = loopf(2, 2, 'por', t / 32) * .16; a = np.arctan2(y - .5 + w, x - .5 - w); d = np.hypot(x - .5, y - .5); v = .46 + .24 * np.sin(2 * np.pi * (d * 2.6 - t / 32) + a * 2) + .22 * loopf(3, 3, 'por2', t / 32); ix = clean(q(np.clip(down(v), 0, .999), 6), 1); im = paint(r, ix); im[..., 3] = 176 + ix * 12; fr.append(im)
    return Anim(fr, frametime=2)
SCU = ramp('#04121a', '#071c26', '#0b2934', '#113a45', '#1a5058', '#2a6b6e'); GLO = ramp('#0a5a6b', '#0f8a98', '#1fc2c4', '#7ff2e2', '#e4fff8')
def sculkb(key='scu'): f = level(fbm(4, 4, 3, key, warp=(perlin(3, 3, key + 'w') * .09, 0))); return clean(qw(down(.6 * light(blur(f, 1.6), 2.4) + .5 * f), (14, 30, 28, 18, 8, 2)), 1)
def specks(s, key, n, t, r=(.55, 1.25)):
    g = rng(key, 'sp')
    for p in poisson(n, key): x, y = p * S; ph = g.random(); v = .5 + .5 * np.sin(2 * np.pi * (t + ph)); q_ = r[0] + (r[1] - r[0]) * v; s.blob(x, y, q_, q_, 0, GLO[int(1 + 2 * v):][:2], amb=.6)
@tex('block/sculk')
def sculk():
    im = paint(SCU, sculkb()); fr = []
    for t in range(12): s = Spr(wrap=True); specks(s, 'scu', 15, t / 12); fr.append(over(im, s.render(.4)))
    return Anim(fr, frametime=6, interpolate=True)
@tex('block/sculk_vein')
def sculk_vein():
    fr = []; g0 = rng('sv'); segs = [(p * S, g0.uniform(0, 6.28), g0.uniform(1.4, 2.8)) for p in poisson(24, 'sv')]
    for t in range(12):
        s = Spr(wrap=True); 
        for (x, y), a, r_ in segs:
            for q_ in (0, 2.1, 4.2): s.stroke([(x, y), (x + np.cos(a + q_) * 3, y + np.sin(a + q_) * 3), (x + np.cos(a + q_ + .5) * 5.4, y + np.sin(a + q_ + .5) * 5.4)], r_, .7, SCU[1:5])
        specks(s, 'scv', 13, t / 12); fr.append(s.render())
    return Anim(fr, frametime=6, interpolate=True)
