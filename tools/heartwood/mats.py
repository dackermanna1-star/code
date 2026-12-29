"""Shared material builders: strata, cobbles, brickwork, cracks, speckles."""
from functools import lru_cache
from core import *

def cracks(ix, key, n, ln=(4, 10), dark=2, lite=1, wander=.45, vert=False, top=None):
    """Hairline cracks: dark walk with a lit lower lip."""
    g = rng('crack', *([key] if isinstance(key, str) else key)); o = ix.copy(); h, w = ix.shape
    top = ix.max() if top is None else top
    for _ in range(n):
        x, y = int(g.integers(0, w)), int(g.integers(0, h)); L = int(g.integers(*ln)); dr = g.choice([-1, 1])
        for i in range(L):
            a, b = (y % h, x % w) if not vert else (x % h, y % w)
            o[a, b] = max(0, ix[a, b] - dark)
            a2, b2 = ((y + 1) % h, x % w) if not vert else (x % h, (y + 1) % w)
            if lite and i % 5 != 4:
                o[a2, b2] = min(top, max(o[a2, b2], ix[a2, b2] + lite))
            x += 1
            if g.random() < wander:
                y += dr if g.random() < .8 else -dr
    return o

def strata(key, fx, fy, w=(6, 18, 30, 26, 14, 6), octv=4, warp=.05, relief=.0, gain=.55, size=W, flat=.75):
    wx = (perlin(3, 3, (key, 'wx')) * warp, perlin(3, 3, (key, 'wy')) * warp)
    f = fbm(fx, fy, octv, key, warp=wx, gain=gain)
    if flat:                       # remove the low band that would show up as a repeating blotch
        f = f - flat * blur(f, size * .13)
    if relief:
        f = f * (1 - relief) + relief * light(blur(f, 1.2), 3)
    return clean(qw(down(f), w), 2)

def stones(pts, key, gap=.045, dome=.16, aspect=(1, 1), warp=.012, tone=.14, k=1.2, rough=.05, steps=6, power=None, amb=.52):
    """Rounded, individually toned stones. Returns (index map with 0 = gap, stone id, gapmask)."""
    wf = (fbm(5, 5, 2, (key, 1)) * warp, fbm(5, 5, 2, (key, 2)) * warp)
    V = Vor(pts, aspect=aspect, warp=wf, power=power)
    h = smooth(V.edge, 0, dome) ** .7
    lit = light(blur(h, 1.6), k)
    tn = rng('tone', key).uniform(-1, 1, V.n)[V.id]
    v = down(amb + .30 * lit + tone * tn + rough * fbm(9, 9, 2, (key, 3)) * 2)
    gp = down((V.edge < gap).astype(float)) > .5
    ident = V.id[SS // 2::SS, SS // 2::SS]
    ix = 1 + np.clip(np.floor(v * (steps - 1)), 0, steps - 2).astype(int)
    ix = np.where(gp, 0, ix)
    ix = clean(ix, 1, mask=~gp)
    return ix, ident, gp

def bond(rows, cols, offs, gap=1, size=S):
    """Brick bond. Returns id, local x, local y, brick w, brick h, mortar mask (gap on the right/bottom)."""
    y, x = np.mgrid[0:size, 0:size]
    bh = size // rows; r = y // bh
    c = np.broadcast_to(np.asarray(cols), (rows,)) if not np.isscalar(cols) else np.full(rows, cols)
    bw = (size // c)[r]
    of = np.asarray(offs)[r % len(offs)]
    xx = (x + of) % size
    cx = xx // bw
    lx, ly = xx % bw, y % bh
    mort = (lx >= bw - gap) | (ly >= bh - gap)
    return r * 8 + cx, lx, ly, bw - gap, bh - gap, mort

def bevel(ix, lx, ly, bw, bh, hi=1, lo=1, top=None):
    """Light the upper/left arris, shade the lower/right one."""
    o = ix.copy()
    a = (ly == 0) | (lx == 0)
    b = (ly == bh - 1) | (lx == bw - 1)
    o = np.where(a & ~b, o + hi, o); o = np.where(b & ~a, o - lo, o)
    return o

def speck(ix, key, n, d, size=(1, 2), top=None):
    """Tiny 2-3px mineral flecks (never single-pixel noise unless asked)."""
    g = rng('speck', key); o = ix.copy(); h, w = ix.shape
    top = ix.max() if top is None else top
    for _ in range(n):
        x, y = g.integers(0, w), g.integers(0, h)
        for i in range(int(g.integers(*size, endpoint=True))):
            o[(y + (i // 2)) % h, (x + i % 2) % w] = np.clip(ix[y, x] + d, 0, top)
    return o

def multi(ramps, sel, ix):
    A = np.stack([np.asarray(r) for r in ramps])
    out = np.full(ix.shape + (4,), 255.); out[..., :3] = A[sel % len(ramps), ix]
    return out

def pebble_layer(key, n, r=(1.2, 2.2), rmp=None, wrap=True, shadow=None):
    s = Spr(wrap=True); g = rng('peb', key)
    for p in poisson(n, key):
        rx = g.uniform(*r); cx, cy = p * S
        if shadow is not None:
            s.blob(cx + .55, cy + .75, rx + .25, rx * .8 + .25, 0, np.asarray([shadow]))
        s.blob(cx, cy, rx, rx * g.uniform(.7, .95), g.uniform(-.5, .5), rmp, k=.55)
    return s.render()

def level(f, k=.75, r=.13):
    """High-pass a field so its large blotches do not reveal the tile."""
    return f - k * blur(f, f.shape[0] * r)
