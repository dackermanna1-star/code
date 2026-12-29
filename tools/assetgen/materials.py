"""Material library: parametric builders for every tiling surface in the mod."""
import numpy as np

from texlib import (N, Tex, blur, bond, fbm, grid, hexrgb, per_unit, ramp, rng, smooth, tones, vnoise, white, worley)


# ================================================================ natural ground and rock

def rock(mid, seed, cells=9, crack=0.55, grain=0.25, strata=0.0, speckle=None, spread=0.34, bands=5):
    t = Tex()
    x, y = grid()
    f1, f2, cid = worley(cells, seed)
    edge = f2 - f1
    facet = per_unit(cid, f'{seed}f')
    big = fbm(3, 3, f'{seed}b', 3)
    fine = fbm(8, 8, f'{seed}g', 2)
    h = 0.42 * facet + 0.34 * big + grain * fine
    if strata:
        warp = (fbm(2, 3, f'{seed}w', 2) - 0.5) * 5
        s = vnoise(1, bands * 2, f'{seed}s')
        rows = np.clip((y + warp), 0, None).astype(int) % N
        layer = s[rows, 0]
        h = h * (1 - strata) + layer * strata
    cr = smooth(1.6, 0.0, edge) * crack * smooth(0.25, 0.6, fbm(3, 3, f'{seed}m', 2))
    t.h = h * 0.9 - cr * 0.8
    v = 0.12 + 0.76 * (h - h.min()) / np.ptp(h)
    t.rgb = ramp(v - cr * 0.45, tones(mid, spread, 6), 9)
    if speckle:
        w = white(f'{seed}sp')
        for k, col in enumerate(speckle):
            t.tint((w > 0.90 - 0.07 * k) & (w <= 0.97 - 0.07 * k), col, 0.55)
    t.rough[:] = 0.88
    return t


def soil(mid, seed, clods=26, stones=0, stone_col='8d8578', roots=False, spread=0.42, bits=None):
    t = Tex()
    f1, f2, cid = worley(clods, seed)
    lump = smooth(4.2, 0.4, f1)
    big = fbm(3, 3, f'{seed}b', 3)
    g = white(f'{seed}w')
    t.h = 0.55 * lump * per_unit(cid, f'{seed}i', 0.4, 1) + 0.3 * big + 0.16 * g
    v = (t.h - t.h.min()) / np.ptp(t.h)
    t.rgb = ramp(0.08 + 0.84 * v, tones(mid, spread, 6), 8)
    if bits:
        w = white(f'{seed}bits')
        for k, col in enumerate(bits):
            t.tint((w > 0.955 - 0.04 * k) & (w <= 0.995 - 0.04 * k), col, 0.8)
    if stones:
        r = rng(f'{seed}st')
        x, y = grid()
        for _ in range(stones):
            cx, cy, a, b = r.random() * N, r.random() * N, r.uniform(1.2, 2.7), r.uniform(1.0, 2.0)
            dx = (x - cx + N / 2) % N - N / 2
            dy = (y - cy + N / 2) % N - N / 2
            d = (dx / a) ** 2 + (dy / b) ** 2
            m = d < 1
            shade = 0.55 - 0.32 * (dx / a + dy / b) * 0.7
            col = ramp(np.clip(shade, 0, 1), tones(stone_col, 0.4))
            t.rgb[m] = col[m]
            t.h[m] = (0.75 + 0.4 * np.sqrt(np.clip(1 - d, 0, 1)))[m]
    if roots:
        r = rng(f'{seed}rt')
        for _ in range(3):
            px, py = r.random() * N, r.random() * N
            for s in range(r.integers(8, 16)):
                t.rgb[int(py) % N, int(px) % N] = hexrgb('b59a72') * r.uniform(0.8, 1.0)
                t.h[int(py) % N, int(px) % N] += 0.25
                px += r.uniform(0.4, 1.1)
                py += r.uniform(-0.9, 0.9)
    t.rough[:] = 0.95
    return t


def sand(mid, seed, ripple=0.6, grains=('fff3d0', '9b8460')):
    t = Tex()
    x, y = grid()
    warp = fbm(2, 2, f'{seed}w', 3) * 9
    wave = 0.5 + 0.5 * np.sin((y * 4 / N + warp / 9 * 1.6 + np.sin(x * 2 * np.pi / N) * 0.16) * 2 * np.pi)
    big = fbm(3, 3, f'{seed}b', 3)
    g = white(f'{seed}g')
    t.h = ripple * 0.5 * wave + 0.3 * big + 0.10 * g
    v = (t.h - t.h.min()) / np.ptp(t.h)
    t.rgb = ramp(0.2 + 0.66 * v, tones(mid, 0.24, 6), 8)
    t.tint(g > 0.965, grains[0], 0.7)
    t.tint(g < 0.03, grains[1], 0.5)
    t.rough[:] = 0.92
    t.shade = 0.4
    return t


def pebbles(cols, seed, count=36, matrix='6d6458', size=1.0):
    t = Tex()
    f1, f2, cid = worley(count, seed)
    r = 0.5 * N / count ** 0.5 * size
    d = np.clip((f2 - f1) / r, 0, 1)
    dome = np.sqrt(np.clip(d, 0, 1))
    gap = smooth(0.42, 0.12, d)
    pick = per_unit(cid, f'{seed}p')
    lum = per_unit(cid, f'{seed}l', -0.12, 0.12)
    base = np.zeros((N, N, 3))
    for k, c in enumerate(cols):
        m = (pick >= k / len(cols)) & (pick < (k + 1) / len(cols) + 1e-9)
        v = 0.38 + 0.34 * dome + lum + 0.1 * (white(f'{seed}n') - 0.5)
        base[m] = ramp(v, tones(c, 0.42, 6), 9)[m]
    t.rgb = base
    t.h = dome * per_unit(cid, f'{seed}h', 0.6, 1.0)
    t.tint(gap, matrix, 0.92)
    t.mul(gap, 0.8)
    t.rough[:] = 0.7
    return t


def cracked_mud(mid, seed, cells=12):
    t = Tex()
    f1, f2, cid = worley(cells, seed)
    e = f2 - f1 + (white(f'{seed}w') - 0.5) * 0.7
    crack = smooth(1.7, 0.5, e)
    curl = smooth(4.5, 1.2, e) * (1 - crack)
    t.h = 0.6 + 0.35 * curl - crack + 0.12 * fbm(6, 6, seed, 2)
    v = 0.45 + 0.22 * curl + per_unit(cid, f'{seed}c', -0.1, 0.1) + 0.14 * (fbm(6, 6, seed, 2) - 0.5)
    t.rgb = ramp(v, tones(mid, 0.34, 6), 9)
    t.tint(crack, '3b2e26', 0.85)
    return t


# ================================================================ weathering, applied over any material

def moss(t, seed, amount=0.45, col='5d7d34', top=0.0):
    x, y = grid()
    n = fbm(4, 4, f'{seed}moss', 3) + top * (1 - y / N) - 0.15 * (t.h - t.h.mean())
    m = smooth(1 - amount - 0.02, 1 - amount + 0.07, n)
    f = white(f'{seed}mf')
    lum = 0.28 + 0.44 * fbm(8, 8, f'{seed}ml', 2) + 0.24 * (f - 0.5)
    col = ramp(lum, tones(col, 0.5, 6), 7)
    t.rgb = t.rgb * (1 - m[..., None]) + col * m[..., None]
    t.h = t.h + m * (0.18 + 0.22 * f)
    t.rough = np.maximum(t.rough, m * 0.95)
    t.metal = t.metal * (1 - m)
    return t


def lichen(t, seed, cols=('b9b98f', 'd0c06a', '8fa08a'), amount=0.3):
    for k, c in enumerate(cols):
        f1, _, cid = worley(5, f'{seed}li{k}')
        keep = per_unit(cid, f'{seed}lk{k}') < amount
        rad = per_unit(cid, f'{seed}lr{k}', 1.5, 3.6)
        m = (f1 + (white(f'{seed}ln{k}') - 0.5) * 1.6 < rad) & keep
        t.tint(m, c, 0.55)
    return t


def grime(t, seed, amount=0.35, col='3a3028', rise=0.0, drip=0.0):
    x, y = grid()
    n = fbm(3, 3, f'{seed}gr', 3)
    m = smooth(0.45, 0.95, n + rise * (y / N - 0.4))
    if drip:
        s = vnoise(12, 1, f'{seed}dr')
        m = np.maximum(m, smooth(0.6, 0.95, s) * smooth(1.1, 0.0, y / N / (0.3 + 0.7 * vnoise(8, 1, f'{seed}dl'))) * drip)
    t.tint(m, col, amount)
    t.rough = np.clip(t.rough + m * 0.2, 0, 1)
    return t


def rust(t, seed, amount=0.5, streak=True):
    n = fbm(3, 3, f'{seed}ru', 4)
    if streak:
        n = 0.7 * n + 0.3 * vnoise(14, 2, f'{seed}rs')
    n = (n - n.min()) / np.ptp(n)
    m = smooth(1 - amount - 0.08, 1 - amount + 0.10, n)
    v = 0.15 + 0.75 * fbm(6, 6, f'{seed}rc', 2)
    col = ramp(v, ['3f1f14', '6b3018', '94461d', 'b8662b', 'c98444'], 7)
    t.rgb = t.rgb * (1 - m[..., None]) + col * m[..., None]
    t.h = t.h + m * (white(f'{seed}rh') - 0.5) * 0.35
    t.metal = t.metal * (1 - m)
    t.rough = t.rough * (1 - m) + 0.95 * m
    return t


def cracks(t, seed, cells=4, width=0.9, col='1f1c1a', amount=1.0, spread=0.55):
    f1, f2, _ = worley(cells, f'{seed}cr')
    e = f2 - f1 + (fbm(6, 6, f'{seed}ce', 2) - 0.5) * 3.0
    m = smooth(width + 0.5, width - 0.4, np.abs(e)) * (fbm(2, 2, f'{seed}cm', 2) > 1 - spread)
    t.tint(m, col, 0.75 * amount)
    t.h = t.h - m * 0.6 * amount
    return t


# ================================================================ masonry

def masonry(rows, cols, palette, mortar, seed, offset=0.5, gap=1.0, wobble=0.0, vary=0.0, rough=0.35, wear=0.3, lum=0.16,
            bevel=2.0, mortar_h=0.0, sheen=0.85):
    t = Tex()
    edge, uid, u, v = bond(rows, cols, offset, gap, N, seed, wobble, vary)
    inside = smooth(0.0, 0.9, edge)
    body = smooth(0, bevel, edge)
    pick = per_unit(uid, f'{seed}pk')
    tone = per_unit(uid, f'{seed}tn', -lum, lum)
    n = fbm(6, 6, f'{seed}n', 3)
    g = white(f'{seed}g')
    val = 0.5 + tone + rough * (n - 0.5) + 0.10 * (g - 0.5) + 0.10 * (body - 0.6)
    col = np.zeros((N, N, 3))
    for k, c in enumerate(palette):
        m = (pick >= k / len(palette)) & (pick < (k + 1) / len(palette) + 1e-9)
        col[m] = ramp(val, tones(c, 0.42, 6), 10)[m]
    chip = smooth(0.62, 0.8, fbm(8, 8, f'{seed}ch', 2)) * (edge < 2.2) * wear
    m_val = ramp(0.45 + 0.35 * (white(f'{seed}mg') - 0.5) + 0.2 * (n - 0.5), tones(mortar, 0.3), 6)
    k = np.clip(inside - chip, 0, 1)[..., None]
    t.rgb = col * k + m_val * (1 - k)
    t.h = (0.75 * body + per_unit(uid, f'{seed}h', -0.12, 0.12) + 0.22 * (n - 0.5)) * k[..., 0] + mortar_h * (1 - k[..., 0])
    t.rough[:] = sheen
    return t


def rubble(palette, mortar, seed, count=12, gap=1.5, squash=(0.8, 1.25)):
    """Irregular fieldstone fitted by hand: cellular units, flattened into courses."""
    t = Tex()
    f1, f2, cid = worley(count, seed, stretch=squash)
    e = f2 - f1 + (fbm(6, 6, f'{seed}e', 2) - 0.5) * 1.2
    k = smooth(gap * 0.5, gap * 0.5 + 0.9, e)
    dome = smooth(0, 5, e)
    n = fbm(6, 6, f'{seed}n', 3)
    pick = per_unit(cid, f'{seed}p')
    val = 0.42 + per_unit(cid, f'{seed}t', -0.16, 0.16) + 0.34 * (n - 0.5) + 0.12 * dome + 0.08 * (white(f'{seed}g') - 0.5)
    col = np.zeros((N, N, 3))
    for i, c in enumerate(palette):
        m = (pick >= i / len(palette)) & (pick < (i + 1) / len(palette) + 1e-9)
        col[m] = ramp(val, tones(c, 0.42, 6), 9)[m]
    mv = ramp(0.45 + 0.4 * (white(f'{seed}m') - 0.5), tones(mortar, 0.3), 5)
    t.rgb = col * k[..., None] + mv * (1 - k[..., None])
    t.h = k * (0.35 + 0.65 * dome + 0.2 * (n - 0.5))
    t.rough[:] = 0.9
    return t


def herringbone(palette, joint, seed, w=8, lum=0.15, wood=False, sheen=0.8):
    t = Tex()
    x, y = grid()
    # Four-by-one herringbone on a 32px tile: blocks of w by 2w.
    a = ((x + y) // w).astype(int)
    xi, yi = (x // w).astype(int), (y // w).astype(int)
    k = (xi - yi) % 4
    horiz = (k == 0) | (k == 1)
    ux = np.where(horiz, (x - (xi - k) * w), x % w)
    uy = np.where(horiz, y % w, (y - (yi - (3 - k)) * w))
    lw = np.where(horiz, 2 * w, w)
    lh = np.where(horiz, w, 2 * w)
    e = np.minimum(np.minimum(ux, lw - 1 - ux), np.minimum(uy, lh - 1 - uy))
    uid = np.where(horiz, ((xi - k) % (N // w)) * 7 + yi * 31, xi * 13 + ((yi - (3 - k)) % (N // w)) * 57 + 200)
    uid = np.unique(uid, return_inverse=True)[1].reshape(N, N)
    seam = smooth(0.9, 0.0, e)
    if wood:
        gr = np.where(horiz, vnoise(3, 32, f'{seed}gh'), vnoise(32, 3, f'{seed}gv'))
        n = 0.5 * gr + 0.5 * fbm(6, 6, seed, 2)
    else:
        n = fbm(6, 6, f'{seed}n', 3)
    val = 0.5 + per_unit(uid, f'{seed}t', -lum, lum) + 0.32 * (n - 0.5)
    pick = per_unit(uid, f'{seed}p')
    col = np.zeros((N, N, 3))
    for i, c in enumerate(palette):
        m = (pick >= i / len(palette)) & (pick < (i + 1) / len(palette) + 1e-9)
        col[m] = ramp(val, tones(c, 0.4, 6), 10)[m]
    t.rgb = col
    t.tint(seam, joint, 0.8 if not wood else 0.6)
    t.h = 0.7 - 0.7 * seam + 0.15 * n
    t.rough[:] = sheen
    return t


def tiles(n_side, palette, grout, seed, lum=0.05, sheen=0.18, gap=1.0, checker=False, dirt=0.0, bevel=0.3):
    t = Tex()
    x, y = grid()
    s = N / n_side
    fx, fy = x % s, y % s
    e = np.minimum(np.minimum(fx, s - gap - fx), np.minimum(fy, s - gap - fy)) + 0.5
    xi, yi = (x // s).astype(int), (y // s).astype(int)
    uid = yi * n_side + xi
    inside = smooth(0, 0.8, e)
    if checker:
        pick = (xi + yi) % len(palette)
    else:
        pick = np.floor(per_unit(uid, f'{seed}p') * len(palette)).astype(int)
    val = 0.55 + per_unit(uid, f'{seed}t', -lum, lum) + 0.10 * (fbm(3, 3, f'{seed}n', 2) - 0.5)
    glaze = smooth(0.75 * s, 0.1 * s, np.hypot(fx - s * 0.3, fy - s * 0.28)) * 0.12
    col = np.zeros((N, N, 3))
    for i, c in enumerate(palette):
        col[pick == i] = ramp(val + glaze, tones(c, 0.3, 6), 12)[pick == i]
    t.rgb = col * inside[..., None] + hexrgb(grout) * (1 - inside[..., None])
    t.h = 0.5 * smooth(0, 1.6, e) * bevel / 0.3 * 0.6
    t.rough = sheen * inside + 0.9 * (1 - inside)
    t.shade = 0.35
    if dirt:
        grime(t, seed, dirt)
    return t


def hex_tiles(palette, grout, seed, size=8):
    t = Tex()
    x, y = grid()
    best = np.full((N, N), 1e9)
    second = np.full((N, N), 1e9)
    uid = np.zeros((N, N), int)
    rows = N // 8
    k = 0
    for j in range(-1, rows + 1):
        for i in range(-1, N // size + 1):
            cx = i * size + (size / 2 if j % 2 else 0) + size / 2
            cy = j * 8 + 4
            d = np.hypot(x + 0.5 - cx, (y + 0.5 - cy))
            ident = (j % rows) * 10 + (i % (N // size))
            up = d < best
            second = np.where(up, best, np.minimum(second, d))
            uid = np.where(up, ident, uid)
            best = np.where(up, d, best)
            k += 1
    uid = np.unique(uid, return_inverse=True)[1].reshape(N, N)
    e = second - best
    inside = smooth(0.6, 1.6, e)
    pick = np.floor(per_unit(uid, f'{seed}p') * len(palette)).astype(int)
    val = 0.55 + per_unit(uid, f'{seed}t', -0.06, 0.06)
    col = np.zeros((N, N, 3))
    for i, c in enumerate(palette):
        col[pick == i] = ramp(val, tones(c, 0.3), 12)[pick == i]
    t.rgb = col * inside[..., None] + hexrgb(grout) * (1 - inside[..., None])
    t.h = 0.35 * inside
    t.rough = 0.25 * inside + 0.9 * (1 - inside)
    return t


def terrazzo(base, chips, seed):
    t = Tex()
    t.rgb = ramp(0.5 + 0.12 * (fbm(4, 4, seed, 2) - 0.5), tones(base, 0.2), 10)
    f1, f2, cid = worley(64, seed)
    keep = per_unit(cid, f'{seed}k') < 0.72
    r = per_unit(cid, f'{seed}r', 0.7, 1.7)
    m = (f1 < r) & keep
    pick = np.floor(per_unit(cid, f'{seed}p') * len(chips)).astype(int)
    for i, c in enumerate(chips):
        t.tint(m & (pick == i), c, 0.85)
    t.rough[:] = 0.22
    t.h = 0.05 * m
    return t


def marble(base, vein, seed, amount=0.7):
    t = Tex()
    x, y = grid()
    w = fbm(2, 2, f'{seed}a', 4) * 2.4 + fbm(4, 4, f'{seed}b', 3) * 0.7
    v = np.abs(np.sin((w + (x + y) / N) * np.pi))
    line = smooth(0.22, 0.0, v)
    t.rgb = ramp(0.55 + 0.25 * (fbm(3, 3, f'{seed}c', 3) - 0.5), tones(base, 0.18), 12)
    t.tint(line, vein, amount)
    t.tint(smooth(0.5, 0.1, v), vein, amount * 0.22)
    t.rough[:] = 0.15
    t.h = -line * 0.05
    t.shade = 0.2
    return t


# ================================================================ concrete, plaster, paint

def concrete(mid, seed, form=0, pores=0.5, stain=0.25):
    t = Tex()
    x, y = grid()
    n = fbm(3, 3, seed, 4)
    g = white(f'{seed}g')
    val = 0.5 + 0.34 * (n - 0.5) + 0.07 * (g - 0.5)
    t.h = 0.25 * n
    if form:
        b = N / form
        fy = y % b
        val = val + per_unit((y // b).astype(int), f'{seed}f', -0.07, 0.07) + 0.10 * (vnoise(4, 32, f'{seed}gr') - 0.5)
        seam = fy < 1
        t.h = t.h - seam * 0.45
        val = val - seam * 0.2
    t.rgb = ramp(val, tones(mid, 0.3, 6), 10)
    p = (white(f'{seed}p') > 0.985) * pores
    t.tint(p, '4a4844', 0.8)
    t.h -= p * 0.5
    if stain:
        grime(t, seed, stain, '4d463c', drip=0.7)
    t.rough[:] = 0.82
    t.shade = 0.45
    return t


def plaster(mid, seed, trowel=0.3, stain=0.12):
    t = Tex()
    n = fbm(3, 4, seed, 4)
    s = vnoise(5, 9, f'{seed}s')
    t.h = trowel * (0.6 * n + 0.4 * s)
    t.rgb = ramp(0.52 + 0.26 * (n - 0.5) + 0.10 * (s - 0.5) + 0.04 * (white(seed) - 0.5), tones(mid, 0.22, 6), 12)
    if stain:
        grime(t, seed, stain, '6b5a44', drip=0.5)
    t.rough[:] = 0.92
    t.shade = 0.4
    return t


def broken_plaster(t, under, seed, amount=0.45, rim='e8dcc4'):
    n = fbm(3, 3, f'{seed}bp', 3)
    m = n > 1 - amount
    edge = (blur(m.astype(float), 1) > 0.15) & ~m
    t.rgb = np.where(m[..., None], under.rgb, t.rgb)
    t.h = np.where(m, under.h * 0.6 - 0.5, t.h + 0.35)
    t.tint(edge, rim, 0.55)
    return t


def panel(mid, seed, cols=1, rows=1, inset=2, rough=0.4, metal=0, bolts=True, lum=0.06):
    t = Tex()
    x, y = grid()
    w, h = N / cols, N / rows
    fx, fy = x % w, y % h
    e = np.minimum(np.minimum(fx, w - 1 - fx), np.minimum(fy, h - 1 - fy))
    n = fbm(4, 4, seed, 3)
    uid = ((y // h) * cols + x // w).astype(int)
    t.h = 0.5 * smooth(0, 1.4, e) + 0.05 * n
    val = 0.52 + 0.14 * (n - 0.5) + per_unit(uid, f'{seed}u', -lum, lum) + 0.05 * (vnoise(2, 32, f'{seed}br') - 0.5)
    t.rgb = ramp(val, tones(mid, 0.3, 6), 12)
    t.tint(e < 1, '22242a', 0.55)
    if bolts:
        for bx, by in ((inset + 1, inset + 1), (w - inset - 2, inset + 1), (inset + 1, h - inset - 2), (w - inset - 2, h - inset - 2)):
            m = (np.abs(fx - bx) < 0.8) & (np.abs(fy - by) < 0.8)
            t.h += m * 0.4
            t.mul(m, 1.18)
    t.metal[:] = metal
    t.rough[:] = rough
    return t


def corrugated(mid, seed, waves=8, metal=1, rough=0.45):
    t = Tex()
    x, y = grid()
    w = 0.5 + 0.5 * np.cos(x / N * waves * 2 * np.pi)
    n = fbm(3, 3, seed, 3)
    t.h = w * 0.9
    t.rgb = ramp(0.30 + 0.38 * w + 0.12 * (n - 0.5), tones(mid, 0.36, 6), 11)
    seam = y < 1
    t.mul(seam, 0.7)
    t.metal[:] = metal
    t.rough[:] = rough
    return t


def grating(mid, seed, pitch=4, solid=False):
    t = Tex()
    x, y = grid()
    bar = (x % pitch < 1.0)
    cross = (y % 8 < 1.0)
    rim = (x < 1) | (x >= N - 1) | (y < 1) | (y >= N - 1)
    m = bar | cross | rim
    t.rgb = ramp(0.45 + 0.25 * cross + 0.12 * (fbm(4, 4, seed, 2) - 0.5), tones(mid, 0.4), 8)
    t.h = m * 0.8
    if solid:
        t.rgb[~m] = hexrgb('17181b')
    else:
        t.a = m.astype(float)
    t.metal[:] = 1
    t.rough[:] = 0.5
    return t


# ================================================================ timber

def grain(seed, along='x', knots=1, scale=1.0):
    x, y = grid()
    if along == 'y':
        x, y = y, x
    r = rng(f'{seed}k')
    warp = (vnoise(3, 6, f'{seed}w') if along == 'x' else vnoise(6, 3, f'{seed}w')) * 3
    k = np.zeros((N, N))
    ring = np.zeros((N, N))
    for _ in range(knots):
        kx, ky = r.random() * N, r.random() * N
        dx = (x - kx + N / 2) % N - N / 2
        dy = (y - ky + N / 2) % N - N / 2
        d = np.hypot(dx * 0.55, dy)
        ring += np.exp(-d * d / 9) * np.sign(dy + 0.01) * 2.4
        k = np.maximum(k, smooth(1.7, 0.7, d))
    base = vnoise(2, 32, f'{seed}g')[:, 0]
    idx = (y + warp + ring)
    i0 = np.floor(idx).astype(int) % N
    f = idx - np.floor(idx)
    line = base[i0] * (1 - f) + base[(i0 + 1) % N] * f
    streak = vnoise(2, 32, f'{seed}s') if along == 'x' else vnoise(32, 2, f'{seed}s')
    return np.clip(0.62 * line + 0.38 * streak, 0, 1), k


def planks(mid, seed, boards=4, vertical=False, wear=0.2, lum=0.12, nails=True, joints=True, gap=1.0, paint=None, peel=0.0, spread=0.38):
    t = Tex()
    x, y = grid()
    if vertical:
        x, y = y, x
    b = N / boards
    bi = (y // b).astype(int)
    fy = y % b
    r = rng(f'{seed}j')
    joint = np.array([r.integers(3, N - 3) for _ in range(boards)])[bi]
    side = (x >= joint) if joints else np.zeros_like(x, bool)
    uid = bi * 2 + side
    val = np.zeros((N, N))
    knot = np.zeros((N, N))
    for u in range(boards * 2):
        g, k = grain(f'{seed}{u}', 'y' if vertical else 'x', knots=1 if r.random() < 0.4 else 0)
        m = uid == u
        val[m] = g[m]
        knot[m] = k[m]
    tone = per_unit(uid, f'{seed}t', -lum, lum)
    v = 0.5 + 0.42 * (val - 0.5) + tone
    col = ramp(v, tones(mid, spread, 7), 11)
    t.rgb = col
    t.tint(knot, hexrgb(mid) * 0.42, 0.75)
    e = np.minimum(fy, b - 1 - fy)
    seam = fy >= b - gap
    ej = np.abs(x - joint) < 0.6 if joints else np.zeros_like(seam)
    t.h = 0.6 * smooth(0, 1.2, e + 0.4) + 0.16 * val - 0.3 * knot
    if paint:
        pv = 0.55 + 0.18 * (val - 0.5) + tone * 0.4
        pc = ramp(pv, tones(paint, 0.26, 6), 12)
        keep = np.ones((N, N))
        if peel:
            pn = 0.6 * fbm(4, 4, f'{seed}pl', 3) + 0.4 * val
            pn = (pn - pn.min()) / np.ptp(pn)
            keep = 1 - smooth(1 - peel, 1 - peel + 0.06, pn)
        t.rgb = pc * keep[..., None] + t.rgb * (0.8 * (1 - keep[..., None]))
        t.h += keep * 0.2
    dark = hexrgb(mid) * 0.26
    t.tint(seam | ej, dark, 0.74)
    t.h -= (seam | ej) * 0.5
    if nails:
        for u in range(boards):
            j = np.array(joint[bi == u])[0] if joints else 1
            for off in (-2, 2):
                m = (bi == u) & (np.abs(x - (j + off) % N) < 0.6) & (np.abs(fy - (b - gap) / 2) < 0.6)
                t.tint(m, '2e2822', 0.6)
    if wear:
        t.tint(smooth(0.66, 0.95, fbm(4, 4, f'{seed}wr', 3)), hexrgb(mid) * 0.55, wear)
    t.rough[:] = 0.78
    return t


def beam(mid, seed, vertical=True):
    t = Tex()
    g, k = grain(seed, 'y' if vertical else 'x', knots=2)
    x, y = grid()
    if not vertical:
        x, y = y, x
    t.rgb = ramp(0.48 + 0.55 * (g - 0.5), tones(mid, 0.42, 7), 11)
    t.tint(k, hexrgb(mid) * 0.4, 0.8)
    check = 0.6 * smooth(0.84, 0.95, vnoise(9, 2, f'{seed}ck') if vertical else vnoise(2, 9, f'{seed}ck'))
    t.tint(check, hexrgb(mid) * 0.25, 0.7)
    t.h = 0.35 * g - 0.5 * check
    e = np.minimum(x, N - 1 - x)
    t.mul(e < 1, 0.78)
    t.rough[:] = 0.8
    return t


def bark(mid, seed, style='furrowed', accent=None):
    t = Tex()
    x, y = grid()
    if style == 'furrowed':
        f1, f2, cid = worley(20, seed, stretch=(1.6, 0.42))
        e = f2 - f1
        ridge = smooth(0, 3.0, e)
        n = vnoise(16, 4, f'{seed}v')
        h = ridge * 0.75 + 0.25 * n
        v = 0.12 + 0.62 * ridge + 0.26 * n + per_unit(cid, f'{seed}c', -0.08, 0.08)
    elif style == 'plated':
        f1, f2, cid = worley(16, seed, stretch=(1.15, 0.62))
        e = f2 - f1
        ridge = smooth(0.4, 2.4, e)
        n = fbm(8, 5, f'{seed}v', 2)
        h = ridge * 0.8 + 0.2 * n
        v = 0.10 + 0.56 * ridge + 0.30 * n + per_unit(cid, f'{seed}c', -0.12, 0.12)
    elif style == 'smooth':
        n = fbm(3, 5, f'{seed}a', 3)
        l = vnoise(4, 16, f'{seed}l')
        h = 0.25 * n + 0.15 * smooth(0.7, 0.95, l)
        v = 0.5 + 0.45 * (n - 0.5) - 0.16 * smooth(0.78, 0.92, l)
    elif style == 'fibrous':
        n = vnoise(24, 2, f'{seed}a')
        m = vnoise(9, 3, f'{seed}b')
        h = 0.6 * n + 0.4 * m
        v = 0.12 + 0.76 * h
    elif style == 'papery':
        n = fbm(2, 6, f'{seed}a', 3)
        l = vnoise(6, 22, f'{seed}l') * (vnoise(5, 5, f'{seed}m') > 0.45)
        slit = smooth(0.74, 0.86, l)
        h = 0.2 * n - 0.4 * slit
        v = 0.62 + 0.3 * (n - 0.5) - 0.7 * slit
    elif style == 'ringed':
        s = 0.5 + 0.5 * np.sin((y / N * 6 + vnoise(4, 2, f'{seed}w') * 0.5) * 2 * np.pi)
        n = vnoise(16, 6, f'{seed}n')
        h = 0.6 * s + 0.3 * n
        v = 0.2 + 0.4 * s + 0.3 * n
    else:
        raise ValueError(style)
    t.h = h
    t.rgb = ramp(v, tones(mid, 0.46, 7), 10)
    if accent:
        t.tint(smooth(0.62, 0.85, fbm(4, 4, f'{seed}ac', 3)), accent, 0.5)
    t.rough[:] = 0.93
    return t


def log_end(mid, barkmid, seed):
    t = Tex()
    x, y = grid()
    cx, cy = 15.5 + rng(seed).uniform(-1.5, 1.5), 15.5 + rng(f'{seed}2').uniform(-1.5, 1.5)
    dx, dy = x - cx, y - cy
    r = np.hypot(dx, dy) * (1 + 0.10 * (fbm(3, 3, f'{seed}r', 2) - 0.5))
    sq = np.maximum(np.abs(x - 15.5), np.abs(y - 15.5))
    rr = 0.55 * r + 0.45 * sq
    ring = 0.5 + 0.5 * np.sin(rr * 2.15)
    n = fbm(6, 6, f'{seed}n', 2)
    v = 0.36 + 0.30 * ring + 0.18 * n + 0.012 * rr
    t.rgb = ramp(v, tones(mid, 0.36, 6), 10)
    ang = np.arctan2(dy, dx)
    for k in range(3):
        a = rng(f'{seed}{k}').uniform(-np.pi, np.pi)
        m = (np.abs((ang - a + np.pi) % (2 * np.pi) - np.pi) * np.maximum(r, 1) < 0.6) & (r < 11) & (r > 1)
        t.tint(m, hexrgb(mid) * 0.35, 0.6)
    b = sq > 13.4
    t.h = 0.2 * ring
    bk = bark(barkmid, f'{seed}bk')
    t.rgb[b] = (bk.rgb * 0.85)[b]
    t.h[b] = 0.6
    t.tint((sq > 12.4) & ~b, hexrgb(barkmid) * 0.6, 0.6)
    t.rough[:] = 0.85
    return t


# ================================================================ roofing

def pantiles(palette, seed, rows=4, cols=4, moss_amount=0.0):
    t = Tex()
    x, y = grid()
    rh, cw = N / rows, N / cols
    row = (y // rh).astype(int)
    fx = ((x + (row % 2) * cw / 2) % cw) / cw * 2 - 1
    col_i = ((x + (row % 2) * cw / 2) // cw).astype(int) % cols
    fy = (y % rh) / rh
    uid = row * cols + col_i
    lip = 0.80 + 0.16 * np.sqrt(np.clip(1 - fx * fx, 0, 1))
    bow = np.sqrt(np.clip(1 - fx * fx * 0.92, 0, 1))
    under = fy > lip
    h = bow * 0.8 + fy * 0.5
    h = np.where(under, 0.05, h)
    pick = np.floor(per_unit(uid, f'{seed}p') * len(palette)).astype(int)
    v = 0.18 + 0.44 * bow + 0.14 * fy + per_unit(uid, f'{seed}t', -0.10, 0.10) + 0.14 * (fbm(6, 6, seed, 2) - 0.5)
    col = np.zeros((N, N, 3))
    for i, c in enumerate(palette):
        col[pick == i] = ramp(v, tones(c, 0.44, 6), 10)[pick == i]
    t.rgb = col
    t.mul(under, 0.42)
    t.mul((fy > lip - 0.14) & ~under, 1.12)
    t.h = h
    t.rough[:] = 0.72
    if moss_amount:
        moss(t, seed, moss_amount)
    return t


def shingles(palette, seed, rows=4, cols=5, ragged=0.35, sheen=0.85, wood=True):
    t = Tex()
    x, y = grid()
    edge, uid, u, v = bond(rows, cols, 0.5, 1.0, N, seed, 0, 0.7)
    rh = N / rows
    cut = per_unit(uid, f'{seed}c', 0, ragged) * 0.5
    under = v > 1 - 0.10 - cut * 0.45
    side = (u * N / cols) < 0.9
    g = vnoise(24, 3, f'{seed}g') if wood else fbm(6, 6, f'{seed}g', 2)
    val = 0.42 + 0.30 * (g - 0.5) + per_unit(uid, f'{seed}t', -0.15, 0.15) + 0.16 * (v - 0.5)
    pick = np.floor(per_unit(uid, f'{seed}p') * len(palette)).astype(int)
    col = np.zeros((N, N, 3))
    for i, c in enumerate(palette):
        col[pick == i] = ramp(val, tones(c, 0.42, 6), 10)[pick == i]
    t.rgb = col
    t.h = np.where(under | side, 0.0, 0.3 + 0.6 * v + 0.12 * g)
    t.mul(under, 0.40)
    t.mul(side & ~under, 0.6)
    t.rough[:] = sheen
    return t


def thatch(mid, seed):
    t = Tex()
    x, y = grid()
    n = vnoise(32, 3, f'{seed}a') * 0.6 + vnoise(16, 5, f'{seed}b') * 0.4
    lay = ((y + vnoise(8, 1, f'{seed}e') * 5) % 16) / 16
    v = 0.18 + 0.52 * n + 0.28 * lay
    t.rgb = ramp(v, tones(mid, 0.44, 7), 11)
    t.h = 0.5 * n + 0.6 * lay
    t.mul(lay > 0.93, 0.6)
    t.rough[:] = 0.97
    return t


# ================================================================ interior finishes

def wallpaper(base, ink, seed, pattern='damask', aged=0.25):
    t = Tex()
    x, y = grid()
    if pattern == 'stripe':
        s = (x % 8 < 4)
        m = s * 0.9 + ((x % 8 == 4) | (x % 8 == 7)) * 0.5
    elif pattern == 'damask':
        u = (x % 16) - 7.5
        v = ((y + 8 * ((x // 16) % 2)) % 16) - 7.5
        r = np.hypot(u, v * 0.8)
        a = np.arctan2(v, u)
        m = ((np.abs(r - 5 - 1.4 * np.cos(4 * a)) < 0.8) | (r < 1.8) | (np.abs(u) + np.abs(v) > 13.4)).astype(float)
    elif pattern == 'floral':
        m = np.zeros((N, N))
        for cx, cy in ((7, 7), (23, 23)):
            for k in range(5):
                a = k * 2 * np.pi / 5
                m = np.maximum(m, np.hypot(x - cx - 2.6 * np.cos(a), y - cy - 2.6 * np.sin(a)) < 1.7)
        stem = (np.abs(x - 15 - 3 * np.sin(y / N * 2 * np.pi)) < 0.7)
        m = np.maximum(m, stem * 0.6)
    else:
        m = ((x % 8 == 3) & (y % 8 == 3)) | ((x % 8 == 7) & (y % 8 == 7))
        m = m.astype(float)
    n = fbm(3, 3, seed, 3)
    t.rgb = ramp(0.55 + 0.12 * (n - 0.5), tones(base, 0.22), 12)
    t.tint(m, ink, 0.62)
    t.rough[:] = 0.9
    t.shade = 0.2
    if aged:
        grime(t, seed, aged, '7a5a34', drip=0.8)
    return t


def carpet(cols, seed, flecks=0.25, border=False):
    t = Tex()
    g = white(seed)
    x, y = grid()
    w = 0.5 + 0.5 * np.sin(x * np.pi) * np.sin(y * np.pi)
    t.rgb = ramp(0.4 + 0.3 * g + 0.12 * fbm(3, 3, seed, 2), tones(cols[0], 0.3), 8)
    for i, c in enumerate(cols[1:]):
        t.tint((white(f'{seed}{i}') < flecks), c, 0.5)
    t.h = 0.5 * g
    if border:
        e = np.minimum(np.minimum(x, 31 - x), np.minimum(y, 31 - y))
        t.mul(e < 1, 0.82)
    t.rough[:] = 1
    t.shade = 0.35
    return t


def acoustic(seed, stained=0.0):
    t = Tex()
    x, y = grid()
    e = np.minimum(np.minimum(x, 31 - x), np.minimum(y, 31 - y))
    holes = white(seed) > 0.90
    t.rgb = ramp(0.6 + 0.10 * (fbm(4, 4, seed, 2) - 0.5), tones('d9d7cf', 0.2), 10)
    t.tint(holes, '8f8d86', 0.7)
    t.tint(e < 1, 'b5b4ae', 1)
    t.h = -0.4 * holes + 0.4 * (e < 1)
    if stained:
        f1, _, _ = worley(1, f'{seed}st')
        t.tint(smooth(13, 3, f1 + 4 * fbm(4, 4, f'{seed}q', 2)), 'a07c46', stained)
        t.tint(smooth(1.4, 0.2, np.abs(f1 + 4 * fbm(4, 4, f'{seed}q', 2) - 10)), '7a5628', stained)
    return t


def fabric(mid, seed, weave=2):
    t = Tex()
    x, y = grid()
    c = ((x // 1 + y // 1) % weave == 0)
    n = fbm(4, 4, seed, 3)
    t.rgb = ramp(0.46 + 0.12 * c + 0.26 * (n - 0.5) + 0.06 * white(seed), tones(mid, 0.34), 10)
    t.h = 0.15 * c + 0.25 * n
    t.rough[:] = 1
    return t


def flat(mid, seed, rough=0.5, metal=0, lum=0.16, brushed=False):
    t = Tex()
    n = fbm(3, 3, seed, 3)
    v = 0.5 + lum * (n - 0.5) + 0.03 * (white(seed) - 0.5)
    if brushed:
        v += 0.12 * (vnoise(2, 32, f'{seed}b') - 0.5)
    t.rgb = ramp(v, tones(mid, 0.3), 12)
    t.h = 0.08 * n
    t.metal[:] = metal
    t.rough[:] = rough
    return t


def glass(mid, seed, alpha=0.35, frame=None, cols=1, rows=1, grimeamt=0.0, bar=1, streaks=True, broken=0.0, shine=0.75):
    t = Tex()
    x, y = grid()
    t.rgb[:] = hexrgb(mid)
    t.a[:] = alpha
    t.rough[:] = 0.05
    if streaks:
        d = (x + y) % 32
        s = ((d > 9) & (d < 12)) | (d == 14)
        t.rgb[s] = hexrgb(mid) * 0.4 + 0.6
        t.a[s] = np.clip(alpha + 0.16 * shine, 0, 1)
    if grimeamt:
        g = smooth(0.35, 0.9, fbm(3, 3, f'{seed}g', 3) + 0.25 * (y / N - 0.5))
        t.rgb = t.rgb * (1 - g[..., None] * 0.6) + hexrgb('7a7256') * g[..., None] * 0.6
        t.a = np.clip(t.a + g * grimeamt, 0, 1)
        t.rough = np.clip(t.rough + g * 0.6, 0, 1)
    if broken:
        w, h = N / cols, N / rows
        uid = ((y // h) * cols + x // w).astype(int)
        gone = per_unit(uid, f'{seed}br') < broken
        fx, fy = x % w - w / 2, y % h - h / 2
        a = np.arctan2(fy, fx)
        jag = 0.55 + 0.35 * np.abs(((a * 3.5 / np.pi + per_unit(uid, f'{seed}ja', 0, 2)) % 1) - 0.5) * 2
        hole = np.maximum(np.abs(fx) / (w / 2), np.abs(fy) / (h / 2)) < jag
        t.a = np.where(gone & hole, 0, t.a)
    if frame:
        w, h = N / cols, N / rows
        fx, fy = x % w, y % h
        m = (fx < bar) | (fx >= w - bar) | (fy < bar) | (fy >= h - bar)
        n = fbm(4, 4, seed, 2)
        t.rgb[m] = ramp(0.42 + 0.3 * (n - 0.5) + 0.12 * (fx < bar), tones(frame, 0.4), 8)[m]
        t.a[m] = 1
        t.rough[m] = 0.6
        t.h[m] = 0.6
    return t
