#!/usr/bin/env python3
"""Builds the game's surface textures from CC0 scans (ambientCG, Poly Haven) and procedural layers.
Each material becomes two WebP files: <name>_a (albedo, sRGB) and <name>_n, a grey 2x2 sheet of
normal.x | normal.y / roughness | occlusion (grey keeps full resolution through chroma subsampling;
the engine repacks it to one RGBA8 texture on the GPU).
usage: make_textures.py SRC_DIR OUT_DIR [names...]"""
import sys, os, glob
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

SRC, OUT = sys.argv[1], sys.argv[2]
ONLY = set(sys.argv[3:])
os.makedirs(OUT, exist_ok=True)

def load(name, kind, size, grey=False):
    f = glob.glob(f'{SRC}/{name}/*_{kind}.jpg') + glob.glob(f'{SRC}/{name}/*_{kind}.png')
    if not f: return None
    im = Image.open(f[0]).convert('L' if grey else 'RGB')
    if im.size != (size, size): im = im.resize((size, size), Image.LANCZOS)
    return np.asarray(im, np.float32) / 255

def lum(c): return c[..., 0] * .2126 + c[..., 1] * .7152 + c[..., 2] * .0722
def lerp(a, b, t): return a + (b - a) * t
def sstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def blur(a, s): return ndi.gaussian_filter(a, s, mode='wrap')
def col(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255

def noise(size, cells, seed, octaves=4, gain=.5):
    """tileable value noise, mean 0.5"""
    r = np.random.default_rng(seed); out = np.zeros((size, size), np.float32); amp = 1; tot = 0
    for o in range(octaves):
        n = cells * 2 ** o
        if n > size: break
        g = r.random((n, n), np.float32)
        g = np.pad(g, ((2, 2), (2, 2)), 'wrap')
        z = ndi.zoom(g, size / n, order=3, mode='nearest', grid_mode=True)
        k = int(round(2 * size / n)); z = z[k:k + size, k:k + size]
        out += z * amp; tot += amp; amp *= gain
    return out / tot

def normal_from_height(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * strength
    l = np.sqrt(dx * dx + dy * dy + 1)
    return np.stack([-dx / l * .5 + .5, -dy / l * .5 + .5], -1)

def add_normal(a, b, k=1.):
    """combine two tangent normals given as xy in 0..1 (partial derivative blend)"""
    ax, ay = a[..., 0] * 2 - 1, a[..., 1] * 2 - 1; bx, by = b[..., 0] * 2 - 1, b[..., 1] * 2 - 1
    az = np.sqrt(np.clip(1 - ax * ax - ay * ay, .05, 1)); bz = np.sqrt(np.clip(1 - bx * bx - by * by, .05, 1))
    px, py = ax / az + k * bx / bz, ay / az + k * by / bz
    l = np.sqrt(px * px + py * py + 1)
    return np.stack([px / l * .5 + .5, py / l * .5 + .5], -1)

def save(name, albedo, nxy, rough, ao, qa=80, qn=78):
    s = albedo.shape[0]
    q = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
    if albedo.ndim == 2: albedo = np.repeat(albedo[..., None], 3, -1)
    Image.fromarray(q(albedo)).save(f'{OUT}/{name}_a.webp', quality=qa, method=6)
    n = nxy.shape[0]; sheet = np.zeros((n * 2, n * 2), np.uint8)
    rs = lambda a: a if a.shape[0] == n else np.asarray(Image.fromarray(q(a)).resize((n, n), Image.LANCZOS), np.float32) / 255
    sheet[:n, :n] = q(nxy[..., 0]); sheet[:n, n:] = q(nxy[..., 1]); sheet[n:, :n] = q(rs(rough)); sheet[n:, n:] = q(rs(ao))
    Image.fromarray(sheet).save(f'{OUT}/{name}_n.webp', quality=qn, method=6)
    print(f'{name:18s} {os.path.getsize(f"{OUT}/{name}_a.webp") // 1024:5d} KB  {os.path.getsize(f"{OUT}/{name}_n.webp") // 1024:5d} KB', flush=True)

MATS = {}
def mat(f): MATS[f.__name__] = f; return f

def scan(name, src, size=1024, nsize=None, tint=None, sat=1., gain=1., gamma=1., rough=None, rk=1., rb=0., nk=1., ao_floor=0., crop=None, qa=80, qn=78):
    """a scanned material, optionally recoloured (tint: colour the scan's luminance is mapped to)"""
    def f():
        nsz = nsize or size
        c = load(src, 'Color', size); n = load(src, 'NormalGL', nsz); r = load(src, 'Roughness', nsz, True); a = load(src, 'AmbientOcclusion', nsz, True); h = load(src, 'Displacement', nsz, True)
        if tint is not None:
            l = lum(c); l = l / max(1e-3, l.mean()); c = np.clip(l, 0, 3)[..., None] ** gamma * np.asarray(tint, np.float32)
        elif gamma != 1 or gain != 1 or sat != 1:
            l = lum(c)[..., None]; c = np.clip(l + (c - l) * sat, 0, 1) ** gamma * gain
        nn = n[..., :2]
        if nk != 1: nn = add_normal(np.full_like(nn, .5), nn, nk)
        if a is None:
            a = np.ones((nsz, nsz), np.float32) if h is None else np.clip(1 - np.clip(blur(h, 6) - h, 0, 1) * 5, .4, 1)
        a = lerp(ao_floor, 1, a)
        rr = np.full((nsz, nsz), .8, np.float32) if r is None else np.clip(r * rk + rb, .02, 1)
        if rough is not None: rr = np.clip(rr / max(.01, rr.mean()) * rough, .02, 1)
        save(name, np.clip(c, 0, 1), nn, rr, a, qa, qn)
    MATS[name] = f

# ---- Level 0 ---------------------------------------------------------------------------------------
@mat
def lobby_wall():
    """1.2 m of mono-yellow wallpaper: two 0.6 m drops, faint stripes with a printed chevron, embossed
    paper, seams, handling marks. World-space grime, leaks and tears are added by the shader."""
    S = 1024; y, x = np.mgrid[0:S, 0:S].astype(np.float32) / S
    base = load('Wallpaper001A', 'Color', S); worn = load('Wallpaper001C', 'Color', S)
    nb = load('Wallpaper001A', 'NormalGL', S)[..., :2]; nw = load('Wallpaper001C', 'NormalGL', S)[..., :2]
    k = 10                                            # stripes over the width
    u = x * k; su = np.abs(u % 1 - .5) * 2            # 1 at the stripe's edge
    stripe = sstep(.42, .50, su)                      # broad band
    line = np.exp(-((su - .30) / .035) ** 2)          # thin line inside
    # chevrons run down the middle of every stripe, half a step out of phase on alternate stripes
    phase = np.floor(u) % 2 * .5
    v = (y * 14 + phase) % 1
    lx = (u % 1 - .5) * 2
    chev = np.exp(-(((v - .5) * 1.0 + np.abs(lx) * .55 - .14) / .055) ** 2) * (np.abs(lx) < .27)
    dot = np.exp(-((((v - .12)) / .05) ** 2 + (lx / .07) ** 2))
    ink = np.clip(stripe * .50 + line * .55 + chev * .85 + dot * .8, 0, 1)
    fade = noise(S, 5, 3, 4); ink *= lerp(.55, 1., sstep(.3, .7, fade))
    fibre = noise(S, 128, 5, 3); mott = noise(S, 7, 9, 5)
    c0, c1 = col('#cdb765'), col('#b39a48')
    c = lerp(c0, c1, ink[..., None] * .85)
    c = c * (lum(base) / lum(base).mean())[..., None] ** 1.3
    c = c * lerp(.94, 1.05, fibre)[..., None] * lerp(.93, 1.06, mott)[..., None]
    # rubbed patches show the paler paper underneath
    rub = sstep(.02, .10, lum(base).mean() - lum(worn)) * .35
    c = lerp(c, col('#c9bd8c') * .96, rub[..., None])
    # seams between drops: a hairline shadow and a slightly lifted, browned edge
    d = np.minimum(np.abs(x - .25), np.abs(x - .75)) * S
    seam = np.exp(-(d / 1.1) ** 2); lift = np.exp(-(d / 9.) ** 2) * lerp(.3, 1, noise(S, 6, 17, 3))
    c = c * (1 - seam * .42)[..., None] * (1 - lift[..., None] * np.array([.05, .08, .16]))
    h = -ink * .10 + blur(ink, 1.2) * .05 + lift * .22 - seam * .5 + (fibre - .5) * .05 + (noise(S, 3, 21, 3) - .5) * 1.1
    n = add_normal(normal_from_height(h, 1.1), nb, .85); n = add_normal(n, nw, .35)
    rough = np.clip(.70 + (mott - .5) * .18 - ink * .07 + rub * .14 + (fibre - .5) * .08, .3, 1)
    save('lobby_wall', np.clip(c, 0, 1), n, rough, np.clip(1 - seam * .5 - ink * .05, 0, 1))

@mat
def ceil_tile():
    """2 x 2 fissured mineral-fibre tiles, 0.6 m each: worm fissures, pin holes, soft sag, a crisp
    reveal at the edge. The T-bar grid is geometry."""
    S = 1024; T = S // 2; r = np.random.default_rng(11)
    pits = np.zeros((S, S), np.float32)
    # fissures: short meandering strokes with a shared grain direction
    from PIL import ImageDraw
    im = Image.new('L', (S * 2, S * 2)); d = ImageDraw.Draw(im)
    for _ in range(2600):
        x, y = r.random(2) * S * 2; a = r.normal(0, .55); n = r.integers(3, 9); w = r.choice([2, 3, 4, 5, 6], p=[.25, .3, .25, .13, .07]); g = int(r.uniform(120, 255))
        for _ in range(n):
            a += r.normal(0, .5); x2, y2 = x + np.cos(a) * 6, y + np.sin(a) * 6
            for ox in (-S * 2, 0, S * 2):
                for oy in (-S * 2, 0, S * 2):
                    if -60 < x + ox < S * 2 + 60 and -60 < y + oy < S * 2 + 60: d.line([x + ox, y + oy, x2 + ox, y2 + oy], fill=g, width=int(w))
            x, y = x2, y2
    for _ in range(9000):
        x, y = r.random(2) * S * 2; q = r.uniform(.8, 2.6); d.ellipse([x - q, y - q, x + q, y + q], fill=int(r.uniform(90, 255)))
    pits = np.asarray(im.resize((S, S), Image.LANCZOS), np.float32) / 255
    grain = noise(S, 170, 2, 2); mott = noise(S, 6, 4, 4)
    y, x = np.mgrid[0:S, 0:S].astype(np.float32); ex = np.minimum(x % T, T - 1 - x % T); ey = np.minimum(y % T, T - 1 - y % T); e = np.minimum(ex, ey)
    edge = np.clip(1 - e / 7, 0, 1)
    h = -blur(pits, .6) * 1.0 + (grain - .5) * .28 - edge ** 2 * 1.6 + (noise(S, 4, 7, 3) - .5) * 2.2
    c = lerp(col('#ded9c8'), col('#cfc8b2'), sstep(.35, .75, mott)[..., None]) * lerp(.95, 1.03, grain)[..., None]
    c = c * (1 - blur(pits, .5) * .58)[..., None] * (1 - edge * .25)[..., None]
    tone = np.ones((S, S)); tone[:T, T:] = .975; tone[T:, :T] = .96; c = c * tone[..., None]
    save('ceil_tile', np.clip(c, 0, 1), normal_from_height(h, 1.25), np.clip(.93 - (grain - .5) * .08, 0, 1), np.clip(1 - blur(pits, 1.2) * .75 - edge * .3, 0, 1))

def carpet(name, src, tint, rough, var=.35, seed=1, qa=80):
    def f():
        S = 1024; c = load(src, 'Color', S); l = lum(c); l = l / l.mean()
        l = np.clip(l, .1, 2.6) ** .75
        n = load(src, 'NormalGL', S)[..., :2]; r = load(src, 'Roughness', S, True); a = load(src, 'AmbientOcclusion', S, True); h = load(src, 'Displacement', S, True)
        if a is None: a = np.clip(1 - np.clip(blur(h, 5) - h, 0, 1) * 4, .3, 1)
        t = np.asarray(tint, np.float32); t2 = np.clip(t * np.array([1.22, 1.12, .92]), 0, 1); t3 = t * np.array([.70, .66, .62])
        sp = np.random.default_rng(seed).random((S, S), np.float32); sp = blur(sp, .8); sp = (sp - sp.mean()) / sp.std()
        fl = np.clip(sp * .5 + .5, 0, 1)[..., None]
        cc = lerp(t3, t2, fl) * var * 1.6 + t * (1 - var * .8); cc = cc * l[..., None]
        cc *= lerp(.9, 1.08, noise(S, 5, seed + 4, 4))[..., None]
        save(name, np.clip(cc, 0, 1), n, np.clip(r / r.mean() * rough, 0, 1), a, qa)
    MATS[name] = f
carpet('lobby_carpet', 'Carpet012', col('#8a7547'), .93, .4, 3)
carpet('office_carpet', 'Carpet012', col('#4c5054'), .94, .35, 8)

# ---- Level 1, the hotel ----------------------------------------------------------------------------
def damask(S, ku, kv):
    """a classic ogee damask: stacked leaves inside a pointed oval, half-drop repeat; returns ink, edge"""
    y, x = np.mgrid[0:S, 0:S].astype(np.float32) / S; out = np.zeros((S, S), np.float32)
    for ox, oy in ((0, 0), (.5, .5)):
        u = ((x * ku + ox) % 1 - .5) * 2; v = ((y * kv + oy) % 1 - .5) * 2
        au = np.abs(u); w = np.clip(1 - np.abs(v) ** 1.6, 0, 1) * .92                  # ogee outline
        ring = np.exp(-((au - w) / .045) ** 2) * (np.abs(v) < .985)
        inner = np.exp(-((au - w * .80) / .02) ** 2) * (np.abs(v) < .95) * .8
        r = np.hypot(u, v * 1.1); th = np.arctan2(v * 1.1, u)
        pal = .34 + .13 * np.cos(th * 8) + .05 * np.cos(th * 16); flower = sstep(.03, -.02, r - pal) * (1 - .8 * np.exp(-((r - .15) / .02) ** 2)) * (1 - .7 * np.exp(-((np.abs(np.sin(th * 4))) / .09) ** 2) * (r > .16))
        leaf = np.zeros_like(u)
        for s in (-1, 1):
            for vy, ang, ln in ((.50, .55, .34), (.72, .35, .22), (.30, 1.0, .30)):
                cx, cy = .02, s * vy; dx, dy = au - cx, (v - cy) * s
                a = dx * np.cos(ang) + dy * np.sin(ang); b = -dx * np.sin(ang) + dy * np.cos(ang)
                t = np.clip(a / ln, 0, 1); wd = .085 * np.sin(np.pi * t) ** .8 * (1 - .3 * t)
                leaf = np.maximum(leaf, sstep(.012, -.008, np.abs(b + .05 * np.sin(t * 3)) - wd) * (a > 0) * (a < ln) * (1 - .7 * np.exp(-(b / .008) ** 2)))
        stem = np.exp(-(u / .022) ** 2) * (np.abs(v) < .9) * (r > .4)
        out = np.maximum(out, np.clip(ring + inner + flower + leaf + stem, 0, 1))
    return out

@mat
def hotel_wall():
    """1.2 m of flocked burgundy damask: matt velvet pattern on a faintly metallic satin ground"""
    S = 1024; ink = damask(S, 3, 2); ink = blur(ink, .7); fib = noise(S, 200, 3, 2); mott = noise(S, 6, 5, 4)
    nb = load('Wallpaper002A' if glob.glob(f'{SRC}/Wallpaper002A/*') else 'Wallpaper001A', 'NormalGL', S)[..., :2]
    c = lerp(col('#5d1a1c'), col('#7e2a24'), 1 - ink[..., None]); c = lerp(c, c * np.array([1.12, 1.0, .82]), sstep(.4, .8, mott)[..., None])
    c = c * lerp(.88, 1.1, fib)[..., None] * lerp(.9, 1.06, noise(S, 4, 8, 3))[..., None]
    h = ink * .55 + (fib - .5) * .22 * ink + (noise(S, 3, 6, 3) - .5) * .8
    rough = lerp(.50, .95, ink) + (mott - .5) * .12
    save('hotel_wall', np.clip(c, 0, 1), add_normal(normal_from_height(h, 1.3), nb, .5), np.clip(rough, .25, 1), np.clip(1 - np.clip(blur(ink, 4) - ink, 0, 1) * .55, 0, 1))

@mat
def hotel_carpet():
    """2.4 m of cut-pile corridor carpet: interlocking hexagon bands in burgundy, black and old gold"""
    S = 1024; y, x = np.mgrid[0:S, 0:S].astype(np.float32) / S
    # hexagon lattice with 4 columns; distance to cell centre in hex metric gives the nested bands
    k = 4; X, Y = x * k, y * k * 2 / np.sqrt(3) * (np.sqrt(3) / 2)
    best = np.full((S, S), 9., np.float32); idx = np.zeros((S, S), np.int32)
    def hexd(u, v): return np.maximum(np.abs(u), np.abs(u) * .5 + np.abs(v) * .8660254)
    Yh = y * k
    for i in range(-1, k + 2):
        for j in range(-1, k + 2):
            cx = i + (.5 if j % 2 else 0); d = hexd(X - cx, (Yh - j)); m = d < best
            best = np.where(m, d, best); idx = np.where(m, (i * 7 + j * 13) % 3, idx)
    e = best * 2                                             # 0 centre .. ~1 at the border
    bands = [(0, .20, '#c08a3a'), (.20, .30, '#1a0d0c'), (.30, .56, '#8c1f1b'), (.56, .66, '#c08a3a'), (.66, .90, '#3a0f10'), (.90, 9, '#c9973f')]
    c = np.zeros((S, S, 3), np.float32)
    for a, b, h in bands: c = np.where(((e >= a) & (e < b))[..., None], col(h), c)
    c = np.stack([blur(c[..., q], .8) for q in range(3)], -1)
    s = load('Carpet013', 'Color', S); l = lum(s); l = np.clip(l / l.mean(), .3, 2) ** .55
    n = load('Carpet013', 'NormalGL', S)[..., :2]; r = load('Carpet013', 'Roughness', S, True); a = load('Carpet013', 'AmbientOcclusion', S, True)
    # tufts: 2.3 mm grid jitter so the pattern steps like woven pile
    c = c * l[..., None] * lerp(.86, 1.1, noise(S, 5, 2, 4))[..., None]
    save('hotel_carpet', np.clip(c * .9, 0, 1), n, np.clip(r / r.mean() * .94, 0, 1), a)

# ---- shared inner layers ---------------------------------------------------------------------------
@mat
def gypsum():
    """broken plasterboard core and torn liner paper"""
    S = 512; a = noise(S, 60, 1, 3); b = noise(S, 9, 2, 5); g = noise(S, 180, 5, 1)
    c = lerp(col('#d9d5cb'), col('#bfb9aa'), sstep(.35, .7, b)[..., None]) * lerp(.9, 1.05, g)[..., None]
    save('gypsum', c, normal_from_height(a * 2.2 + b * 3 + g * .5, 1.2), np.full((S, S), .95), np.clip(.7 + a * .4, 0, 1))
@mat
def insulation():
    """glass-wool batts: matted pink-yellow fibre"""
    S = 512; r = np.random.default_rng(4); h = np.zeros((S, S), np.float32)
    for ang, sc, sd in ((0, 30, 1), (.5, 40, 2), (-.6, 36, 3), (1.3, 30, 4)):
        w = r.random((S, S), np.float32); w = ndi.gaussian_filter1d(ndi.gaussian_filter1d(w, .7, axis=0, mode='wrap'), 9, axis=1, mode='wrap')
        w = ndi.rotate(np.tile(w, (3, 3)), np.degrees(ang), reshape=False, order=1)[S:2 * S, S:2 * S]; h += (w - w.mean()) / w.std()
    h = h / 4 + (noise(S, 6, 7, 4) - .5) * 5; t = sstep(-1.5, 1.8, h)
    c = lerp(col('#8d6a3f'), col('#e0c28a'), t[..., None]); c = lerp(c, col('#d9a6a0'), (noise(S, 3, 9, 3)[..., None] - .35).clip(0, 1) * .8)
    save('insulation', c, normal_from_height(blur(h, .5) * .8, 1.), np.full((S, S), .98), np.clip(.35 + t * .7, 0, 1))

@mat
def masks():
    """data texture for the architecture shader: r = drips running down from the top edge, g = blotchy
    grime, b = rising damp from the bottom edge, a kept free (stored as colour, tiles horizontally)"""
    S = 1024
    dr = load('Leaking001', 'Opacity', S, True); dr2 = load('Leaking003', 'Opacity', S, True)
    gr = load('SurfaceImperfections003', 'Opacity', S, True); gr = gr if gr is not None else lum(load('SurfaceImperfections003', 'Color', S))
    g2 = load('SurfaceImperfections008', 'Opacity', S, True); g2 = g2 if g2 is not None else lum(load('SurfaceImperfections008', 'Color', S))
    up = load('Leaking008', 'Opacity', S, True)
    d = np.clip(np.maximum(dr, np.roll(dr2, S // 3, 1) * .8), 0, 1)
    Image.fromarray((np.stack([d, np.clip(g2, 0, 1), up], -1) * 255).astype(np.uint8)).save(f'{OUT}/masks.webp', quality=74, method=6)
    print('masks', os.path.getsize(f'{OUT}/masks.webp') // 1024, 'KB', [round(float(v.mean()), 2) for v in (d, gr, g2, up)])

# ---- scans -----------------------------------------------------------------------------------------
scan('pool_tile', 'Tiles133A', rk=1.0, tint=col('#dcdccb'), gamma=1.0)
scan('pool_aqua', 'Tiles132A', size=1024, nsize=1024)
scan('tile_white', 'Tiles107', size=1024, nsize=1024)
scan('concrete_wall', 'Concrete034', size=1024)
scan('concrete_floor', 'concrete_floor_worn_001', size=1024)
scan('concrete_rough', 'Concrete042A', size=1024)
scan('block_wall', 'concrete_block_wall_02', size=1024)
scan('corrugated', 'CorrugatedSteel007A', size=1024)
scan('cardboard', 'Cardboard004', size=512, nsize=512)
scan('paint_metal', 'PaintedMetal006', size=512, nsize=512)
scan('rust_metal', 'rusty_metal_02', size=1024)
scan('steel', 'Metal049A', size=512, nsize=512)
scan('plaster', 'PaintedPlaster017', size=1024, nsize=1024)
scan('panel_wood', 'dark_paneled_wood', size=1024)
scan('wood_dark', 'Wood051', size=1024, nsize=512)
scan('wood_oak', 'Wood066', size=1024, nsize=512)
scan('planks', 'Planks037A', size=1024, nsize=512)
scan('terrazzo', 'Terrazzo005', size=1024, nsize=512)
scan('marble', 'Marble012', size=1024, nsize=512)

for n, f in MATS.items():
    if ONLY and n not in ONLY: continue
    f()
