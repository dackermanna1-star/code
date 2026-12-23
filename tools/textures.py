"""Builds the station's material layers from CC0 ambientCG scans plus procedural tile layouts.
Each layer -> <n>_c.webp (RGB albedo sRGB, A roughness) and <n>_n.jpg (normal XY, B = tint mask).
usage: textures.py <scan_dir> <out_dir>"""
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage as nd
from concurrent.futures import ProcessPoolExecutor
SRC, OUT = sys.argv[1], sys.argv[2]
N = 2048                                   # working res; written at 1024

def img(aid, kind, n=N, mode='RGB'):
    d = os.path.join(SRC, aid)
    f = [x for x in os.listdir(d) if ('_' + kind + '.') in x][0]
    im = Image.open(os.path.join(d, f))
    if im.mode in ('I;16', 'I'):
        im = Image.fromarray((np.asarray(im).astype(np.float32) / 257).astype(np.uint8))
    a = np.asarray(im.convert(mode).resize((n, n), Image.LANCZOS)).astype(np.float32) / 255
    return a
def gray(aid, kind, n=N): return img(aid, kind, n, 'L')
def lum(c): return c @ np.array([.3, .59, .11], np.float32)
def noise(n, cells, seed, oct=4, gain=.5):
    """tileable fractal value noise 0..1"""
    r = np.random.default_rng(seed); out = np.zeros((n, n), np.float32); amp = 1; tot = 0
    for o in range(oct):
        c = cells * 2 ** o
        if c > n // 2: break
        g = r.random((c, c)).astype(np.float32); g = np.pad(g, 2, mode='wrap')
        z = nd.zoom(g, n / c, order=3, mode='grid-wrap', grid_mode=True)
        p = int(round(2 * n / c)); out += amp * z[p:p + n, p:p + n]; tot += amp; amp *= gain
    out /= tot; lo, hi = np.percentile(out, [1, 99]); return np.clip((out - lo) / (hi - lo), 0, 1)
def blur(a, s): return nd.gaussian_filter(a, s, mode='wrap')
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t):
    if a.ndim == 3 and t.ndim == 2: t = t[..., None]
    return a * (1 - t) + b * t
def slopes(h, strength):
    """height (in texels*strength) -> dx, dy"""
    return (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * strength, (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * strength
def nmap(aid, k=1., n=N):
    a = img(aid, 'NormalGL', n) * 2 - 1; z = np.maximum(a[..., 2], .2)
    return a[..., 0] / z * k, -a[..., 1] / z * k      # V runs down the image
def save(name, col, rough, sx, sy, mask=None, q=86):
    nz = 1 / np.sqrt(1 + sx * sx + sy * sy)
    m = np.ones(rough.shape, np.float32) if mask is None else mask
    c = np.dstack([np.clip(col, 0, 1), np.clip(rough, .03, 1)])
    # filter colour in linear light
    c[..., :3] = c[..., :3] ** 2.2
    f = lambda a: a.reshape(1024, 2, 1024, 2, -1).mean((1, 3))
    c = f(c); c[..., :3] = c[..., :3] ** (1 / 2.2)
    nn = f(np.dstack([sx * nz * .5 + .5, -sy * nz * -.5 + .5, m]))
    Image.fromarray((c * 255 + .5).clip(0, 255).astype(np.uint8), 'RGBA').save(f'{OUT}/{name}_c.webp', quality=q, alpha_quality=80, method=5)
    Image.fromarray((nn * 255 + .5).clip(0, 255).astype(np.uint8)).save(f'{OUT}/{name}_n.jpg', quality=88, subsampling=0)
    print(name, flush=True)

def grid(nx, ny, gap, seed, jitter=.0, round_=.012):
    """tile layout. returns dict: id, u,v (0..1 in tile), edge distance in tiles, random per tile"""
    y, x = np.mgrid[0:N, 0:N].astype(np.float32); x = (x + .5) / N * nx; y = (y + .5) / N * ny
    ix, iy = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - ix, y - iy
    r = np.random.default_rng(seed); R = r.random((ny, nx, 8)).astype(np.float32)
    P = R[iy % ny, ix % nx]
    wob = (noise(N, 24, seed + 5, 3) - .5) * jitter
    ex = np.minimum(u, 1 - u); ey = np.minimum(v, 1 - v)
    # rounded-corner distance
    qx = np.maximum(round_ - (ex - gap), 0); qy = np.maximum(round_ - (ey - gap), 0)
    e = np.where((qx > 0) & (qy > 0), round_ - np.hypot(qx, qy), np.minimum(ex, ey) - gap) + wob
    return dict(ix=ix, iy=iy, u=u, v=v, e=e, P=P, nx=nx, ny=ny)
def percrop(tex, g, seed):
    """sample a scan with a random offset/flip per tile so no two tiles match"""
    r = np.random.default_rng(seed); o = r.integers(0, N, (g['ny'], g['nx'], 2)); fl = r.random((g['ny'], g['nx'], 2)) > .5
    s = N // g['nx']; i, j = g['iy'], g['ix']
    px = (g['u'] * s).astype(int); py = (g['v'] * s).astype(int)
    px = np.where(fl[i, j, 0], s - px, px); py = np.where(fl[i, j, 1], s - py, py)
    return tex[(py + o[i, j, 1]) % N, (px + o[i, j, 0]) % N]

def floor_slate():
    g = grid(6, 6, .009, 3, .004, .02); P = g['P']
    base = percrop(img('Concrete032', 'Color'), g, 1); h0 = percrop(gray('Concrete032', 'Displacement'), g, 1)
    r0 = percrop(gray('Concrete032', 'Roughness'), g, 1)
    l = lum(base); l = l / l.mean()
    # cleft: fine directional ridges, direction per tile
    n1 = noise(N, 8, 21, 6, .62); str_ = nd.gaussian_filter(np.random.default_rng(4).random((N, N)).astype(np.float32), (1.2, 26), mode='wrap'); str_ = (str_ - str_.mean()) / str_.std()
    strV = str_.T; cl = np.where(P[..., 2] > .5, str_, strV)
    tone = .30 + (P[..., 0] - .5) * .055 + (P[..., 1] > .93) * .05 - (P[..., 1] < .06) * .05
    col = tone[..., None] * (1 + (l[..., None] - 1) * .55) * np.array([1., .985, .955], np.float32)
    col *= (1 + cl * .035)[..., None]
    # traffic scuffs and embedded pale dust
    sc = lum(img('Scratches003', 'Color')) if False else gray('Scratches003', 'Opacity')
    dust = ss(.55, .95, noise(N, 5, 9, 6, .6)); col = mix(col, np.full_like(col, .43) * [1, .97, .9], dust * .22)
    col = mix(col, np.full_like(col, .5), sc * .18)
    spots = ss(.90, .95, noise(N, 80, 31, 3)); col = mix(col, col * .72, spots * .4)
    edge = ss(0, .012, g['e']); wear = ss(.05, 0, g['e']) * noise(N, 60, 77, 3)
    col = mix(col, col * 1.28, wear * .5)
    grout = np.array([.125, .118, .105]) * (.7 + .7 * noise(N, 90, 8, 3))[..., None]
    chip = ss(.72, .8, noise(N, 70, 55, 3)) * ss(.035, .0, g['e']); m = edge * (1 - chip * .8)
    col = mix(grout.astype(np.float32), col, m)
    rough = mix(np.full((N, N), .92, np.float32), .36 + (r0 - r0.mean()) * .6 + dust * .22 + cl * .02 + (P[..., 3] - .5) * .1 + sc * .1, m)
    h = m * 9 + h0 * 5 + cl * .55 + n1 * 3 + P[..., 4] * 1.0
    sx, sy = slopes(h, .5)
    save('floor', col, rough, sx * .55, sy * .55)

def wall_tile():
    g = grid(8, 8, .011, 11, .003, .025); P = g['P']
    ox = percrop(gray('SurfaceImperfections014', 'Color') if False else noise(N, 6, 2, 6), g, 5)
    white = np.array([.80, .79, .745], np.float32)
    tone = 1 + (P[..., 0] - .5) * .07; col = white[None, None] * tone[..., None] * np.stack([1 + 0 * P[..., 1], 1 - P[..., 1] * .012, 1 - P[..., 1] * .07], -1)
    old = P[..., 5] > .92; col = np.where(old[..., None], col * [.93, .9, .82], col)
    col *= (1 - .05 * ox)[..., None]
    film = noise(N, 4, 40, 6, .6); drip = nd.gaussian_filter(np.random.default_rng(8).random((N, N)).astype(np.float32), (120, 7), mode='wrap'); drip = np.clip((drip - drip.mean()) / drip.std() * .4 + .3, 0, 1) * noise(N, 7, 43, 4)
    dirt = np.clip(film * .35 + drip * .35 * film + ss(.05, 0, g['e']) * .45, 0, 1)
    col = mix(col, np.ones_like(col) * [.42, .37, .29], dirt * .42)
    # crazing / hairline cracks on some tiles
    vor = noise(N, 26, 60, 2); cr = np.abs(vor - .5); line = ss(.012, .0, cr) * (P[..., 6] > .87)
    big = ss(.006, 0, np.abs((g['u'] - .5) * (P[..., 2] - .5) * 2.4 + (g['v'] - .5) * (P[..., 3] - .5) * 2 + (vor - .5) * .25)) * (P[..., 7] > .93)
    line = np.clip(line * .6 + big, 0, 1); col = mix(col, np.ones_like(col) * [.13, .11, .09], line * .8)
    chip = ss(.93, .95, noise(N, 34, 91, 3)) * ss(.09, .02, g['e'])
    m = ss(0, .014, g['e']); bis = np.ones_like(col) * [.58, .47, .36]
    col = mix(col, bis, chip); col = mix(np.ones_like(col) * np.array([.23, .215, .19]) * (.6 + .7 * noise(N, 70, 3, 3))[..., None], col, m)
    rough = mix(np.full((N, N), .93, np.float32), .10 + film * .16 + dirt * .33 + chip * .6 + line * .3, m)
    pill = np.minimum(ss(0, .10, g['e']), 1)   # pillowed edges on glazed tile
    h = m * 7 + pill * 6 - chip * 5 - line * 2 + noise(N, 20, 71, 3) * 2.2
    tx = (P[..., 2] - .5) * .035 * m; ty = (P[..., 3] - .5) * .035 * m
    sx, sy = slopes(h, .5); save('wtile', col, rough, sx * .5 + tx, sy * .5 + ty)

def tactile():
    y, x = np.mgrid[0:N, 0:N].astype(np.float32) / N
    k = 10; fx = (x * k) % 1 - .5; fy = (y * k) % 1 - .5; d = np.hypot(fx, fy)
    dome = 1 - ss(.10, .235, d); top = 1 - ss(.08, .13, d)
    n1 = noise(N, 6, 5, 6, .62); n2 = noise(N, 60, 6, 4)
    col = np.ones((N, N, 3), np.float32) * [.80, .61, .13]; col *= (.93 + .12 * n2)[..., None]
    ring = ss(.33, .2, d) * ss(.12, .2, d)
    dirt = np.clip(ss(.35, .85, n1) * .75 + ring * .55 + (1 - dome) * .18, 0, 1)
    col = mix(col, np.ones_like(col) * [.20, .165, .11], dirt * .62)
    wear = top * ss(.4, .7, noise(N, 30, 12, 4)); col = mix(col, np.ones_like(col) * [.62, .54, .34], wear * .65)
    sm = gray('SurfaceImperfections016', 'Color'); col *= (.72 + .5 * sm / max(sm.mean() * 2, .01))[..., None].clip(.6, 1.1)
    seam = np.maximum(ss(.004, .0015, np.minimum(x, 1 - x)), ss(.004, .0015, np.minimum(y, 1 - y))); col = mix(col, col * .25, seam)
    h = dome * 26 + n2 * 1.6 - seam * 6; sx, sy = slopes(h, .5)
    save('tactile', col, .55 + dirt * .3 - wear * .2, sx * .55, sy * .55)

def painted_plaster():      # cream enamel over concrete-encased beams
    c = img('PaintedPlaster017', 'Color'); l = lum(c); l /= l.mean(); c2 = img('Concrete036', 'Color'); l2 = lum(c2)
    n1 = noise(N, 4, 70, 6, .6); col = np.ones((N, N, 3), np.float32) * [.74, .70, .575] * (1 + (l - 1) * .9)[..., None]
    soot = ss(.35, .95, n1); col = mix(col, col * [.62, .56, .46], soot * .55)
    rustb = ss(.86, .99, noise(N, 5, 71, 6, .65)); col = mix(col, np.ones_like(col) * [.42, .27, .14], rustb * .42)
    p = noise(N, 7, 72, 7, .62); peel = ss(.975, .983, p); lip = ss(.955, .978, p) * (1 - peel)
    col = mix(col, c2 * .75, peel); col = mix(col, col * 1.12, lip)
    sx, sy = nmap('PaintedPlaster017', .9); hx, hy = slopes((1 - peel) * 7 * 1., .5)
    save('cream', col, .62 + soot * .2 + peel * .25, sx + hx * .6, sy + hy * .6, 1 - peel * .8)

def dark_concrete():
    c = img('Concrete042A', 'Color'); l = lum(c); l /= l.mean(); n1 = noise(N, 4, 80, 6, .6)
    d = nd.gaussian_filter(np.random.default_rng(9).random((N, N)).astype(np.float32), (140, 3), mode='wrap'); d = np.clip((d - d.mean()) / d.std() * .35 + .45, 0, 1)
    col = np.ones((N, N, 3), np.float32) * [.33, .31, .28] * (l * (.75 + .5 * n1) * (.8 + .4 * d))[..., None]
    min_ = ss(.8, .95, noise(N, 6, 81, 6)) * d; col = mix(col, np.ones_like(col) * [.62, .60, .54], min_ * .5)
    ru = ss(.84, .96, noise(N, 5, 82, 6)) * d; col = mix(col, np.ones_like(col) * [.40, .22, .10], ru * .5)
    sx, sy = nmap('Concrete042A', 1.2); r = gray('Concrete042A', 'Roughness'); save('concrete', col, .72 + (r - r.mean()) + n1 * .12, sx, sy)

def trackbed():
    c = img('Concrete035', 'Color'); l = lum(c); l /= l.mean(); c2 = img('Ground081', 'Color'); l2 = lum(c2)
    n1 = noise(N, 5, 90, 7, .65); col = np.ones((N, N, 3), np.float32) * [.235, .205, .17] * (l * (.6 + .8 * n1))[..., None]
    muck = ss(.5, .75, noise(N, 4, 91, 7, .6)); col = mix(col, c2 * [.33, .29, .24], muck * .8)
    oil = ss(.7, .85, noise(N, 6, 92, 5)); col = mix(col, np.ones_like(col) * [.06, .055, .05], oil * .7)
    ax, ay = nmap('Concrete035', 1.3); bx, by = nmap('Ground081', 1.2)
    save('trackbed', col, .85 - oil * .5, mix(ax, bx, muck), mix(ay, by, muck))

def paint_steel():          # neutral; tinted by vertex colour where mask = 1
    n1 = noise(N, 5, 100, 7, .62); n2 = noise(N, 9, 101, 7, .66); l = lum(img('PaintedMetal010', 'Color'))
    r3 = img('Rust004', 'Color'); r1 = img('Metal038', 'Color')
    chip = ss(.955, .962, n2); lip = ss(.935, .957, n2) * (1 - chip)
    col = np.ones((N, N, 3), np.float32) * .90; brush = nd.gaussian_filter(np.random.default_rng(3).random((N, N)).astype(np.float32), (40, 1.5), mode='wrap'); brush = (brush - brush.mean()) / brush.std()
    col *= (1 + brush * .02 - ss(.45, .95, n1) * .22)[..., None]
    layer2 = ss(.80, .81, noise(N, 8, 103, 7, .66)) * (1 - chip); col = mix(col, col * [.80, .82, .78], layer2 * .8)  # earlier coat showing
    rust = r3 * 1.15 * (1 - ss(.985, .995, n2))[..., None] + r1 * .8 * ss(.985, .995, n2)[..., None]
    col = mix(col, rust, chip)
    scr = gray('Scratches005', 'Opacity'); col = mix(col, col * .7, scr * .35)
    h = (1 - chip) * 5 + lip * 1.5 - layer2 * 1.4 + brush * .35 + noise(N, 48, 105, 3) * 1.6 + n1 * 4
    sx, sy = slopes(h, .5); save('paint', col, .34 + n1 * .16 + chip * .45 + scr * .15, sx * .5, sy * .5, 1 - chip)

def rusty():
    c = img('Rust004', 'Color'); c3 = img('Rust003', 'Color'); n1 = noise(N, 5, 110, 6); col = mix(c * [.62, .55, .5], c3 * [.7, .55, .45], n1)
    blk = ss(.45, .8, noise(N, 7, 111, 6)); col = mix(col, col * .38, blk * .8); sx, sy = nmap('Rust004', 1.2); save('rust', col, .78 - blk * .15, sx, sy)

def stainless(name, seed, tone, base_r, streak):
    r = np.random.default_rng(seed); b = nd.gaussian_filter(r.random((N, N)).astype(np.float32), (.7, 60), mode='wrap'); b = (b - b.mean()) / b.std()
    n1 = noise(N, 4, seed + 1, 6, .6); scr = gray('Scratches003', 'Opacity'); s2 = gray('Scratches002', 'Opacity'); fp = gray('SurfaceImperfections013', 'Opacity')
    d = nd.gaussian_filter(r.random((N, N)).astype(np.float32), (170, 14), mode='wrap'); d = np.clip((d - d.mean()) / d.std() * .3 + .4, 0, 1) * noise(N, 5, seed + 8, 4)
    col = np.ones((N, N, 3), np.float32) * tone * (1 + b * .012)[..., None]; grime = np.clip(n1 * .5 + d * .5 * streak, 0, 1)
    col = mix(col, col * [.70, .64, .56], grime * .6 * streak); col = mix(col, col * 1.15, scr * .35)
    h = b * .22 + scr * -.9 + noise(N, 3, seed + 3, 3) * 26   # slight oil-canning
    sx, sy = slopes(h, .5); save(name, col, base_r + b * .012 + grime * .22 * streak + scr * .12 + s2 * .08 + fp * .08, sx * .4, sy * .4)

def wood(name, aid, tint, r0, k):
    c = img(aid, 'Color'); l = lum(c); l /= l.mean(); n1 = noise(N, 4, 130, 6); col = np.ones((N, N, 3), np.float32) * tint * ((1 + (l - 1) * k) * (.75 + .45 * n1))[..., None]
    col = mix(col, col * .45, ss(.6, .9, noise(N, 8, 131, 6)) * .7); scr = gray('Scratches002', 'Opacity'); col = mix(col, col * 1.7 + .03, scr * .5)
    sx, sy = nmap(aid, 1.4); save(name, col, r0 + n1 * .15 + scr * .2, sx, sy)

def mezz_floor():
    g = grid(6, 6, .006, 33, .002, .01); P = g['P']; r = np.random.default_rng(12)
    col = np.ones((N, N, 3), np.float32) * [.47, .455, .425]
    for k, (cc, s, th) in enumerate([([.20, .19, .18], 1.6, 1.25), ([.72, .70, .66], 1.8, 1.45), ([.34, .30, .26], 1.3, 1.5), ([.11, .11, .11], 1.1, 1.9)]):
        f = nd.gaussian_filter(r.random((N, N)).astype(np.float32), s, mode='wrap'); f = (f - f.mean()) / f.std(); col = mix(col, np.ones_like(col) * cc, ss(th, th + .25, f))
    n1 = noise(N, 4, 140, 6, .6); col *= (1 + (P[..., 0] - .5) * .12)[..., None]; dirt = ss(.3, .95, n1); col = mix(col, col * [.60, .56, .49], dirt * .6)
    scr = gray('Scratches003', 'Opacity'); col = mix(col, col * 1.25, scr * .2)
    m = ss(0, .006, g['e']); col = mix(np.ones_like(col) * [.14, .13, .115], col, m)
    h = m * 5 + noise(N, 30, 141, 3) * 1.2 + P[..., 4] * .8; sx, sy = slopes(h, .5)
    save('mezz', col, mix(np.full((N, N), .9, np.float32), .27 + dirt * .28 + scr * .1, m), sx * .5, sy * .5)

def stair():        # tread: precast with abrasive grit strips; v runs front->back
    c = img('Concrete012', 'Color'); l = lum(c); l /= l.mean(); y, x = np.mgrid[0:N, 0:N].astype(np.float32) / N
    n1 = noise(N, 5, 150, 6, .6); col = np.ones((N, N, 3), np.float32) * [.235, .225, .21] * (l * (.75 + .5 * n1))[..., None]
    r = np.random.default_rng(1).random((N, N)).astype(np.float32); grit = nd.gaussian_filter(r, .8); grit = (grit - grit.mean()) / grit.std()
    col = mix(col, col * 1.9, ss(1.6, 2.4, grit) * .5); sx, sy = nmap('Concrete012', .8); gx, gy = slopes(grit * .9, .5)
    gum = ss(.975, .985, noise(N, 70, 151, 1)); col = mix(col, np.ones_like(col) * [.08, .075, .07], gum * .6)
    save('stair', col, .66 - n1 * .18, sx + gx * .3, sy + gy * .3)

def rubber():       # train floor: black speckled
    r = np.random.default_rng(5); col = np.ones((N, N, 3), np.float32) * .115
    for cc, s, th in [([.40, .39, .37], 1.7, 2.25), ([.28, .13, .11], 1.6, 2.6), ([.24, .25, .29], 1.6, 2.4), ([.03, .03, .03], 1.8, 1.7)]:
        f = nd.gaussian_filter(r.random((N, N)).astype(np.float32), s, mode='wrap'); f = (f - f.mean()) / f.std(); col = mix(col, np.ones_like(col) * cc, ss(th, th + .2, f))
    n1 = noise(N, 4, 160, 6, .6); scr = gray('Scratches002', 'Opacity'); col = mix(col, np.ones_like(col) * [.23, .215, .19], ss(.4, 1, n1) * .35 + scr * .2)
    sx, sy = slopes(noise(N, 60, 161, 3) * 1.5, .5); save('rubber', col, .30 + n1 * .25 + scr * .15, sx * .5, sy * .5)

def plastic():      # moulded fibreglass seats / melamine panels, tinted
    n1 = noise(N, 4, 170, 6, .6); scr = gray('Scratches003', 'Opacity'); s2 = gray('Scratches002', 'Opacity'); r = np.random.default_rng(6)
    col = np.ones((N, N, 3), np.float32) * .92 * (1 - .10 * n1)[..., None]; col = mix(col, col * .62, scr * .35 + s2 * .2)
    sp = nd.gaussian_filter(r.random((N, N)).astype(np.float32), 1.3, mode='wrap'); sp = (sp - sp.mean()) / sp.std(); col = mix(col, col * .86, ss(1.9, 2.3, sp) * .6)
    sx, sy = slopes(noise(N, 22, 171, 2) * 1.6 - scr * .8, .5); save('plastic', col, .20 + n1 * .14 + scr * .25 + s2 * .12, sx * .4, sy * .4)

def galv():
    c = img('Metal024', 'Color'); l = lum(c); l /= l.mean(); n1 = noise(N, 6, 180, 6); col = np.ones((N, N, 3), np.float32) * [.44, .42, .38] * (1 + (l - 1) * .6)[..., None]
    dust = ss(.3, .8, n1); col = mix(col, np.ones_like(col) * [.27, .24, .19], dust * .65); sx, sy = nmap('Metal024', .8); save('galv', col, .55 + dust * .3, sx, sy)

def macro():        # world-space variation: R blotches, G vertical runs, B fine mottling
    r = np.random.default_rng(77); d = nd.gaussian_filter(r.random((1024, 1024)).astype(np.float32), (70, 2.2), mode='wrap'); d = (d - d.mean()) / d.std()
    a = np.dstack([noise(1024, 4, 200, 7, .62), np.clip(d * .28 + .45, 0, 1) * (.4 + .6 * noise(1024, 8, 201, 5)), noise(1024, 24, 202, 6, .6)])
    Image.fromarray((a * 255).astype(np.uint8)).save(f'{OUT}/macro.jpg', quality=90, subsampling=0); print('macro')

JOBS = [macro, floor_slate, wall_tile, tactile, painted_plaster, dark_concrete, trackbed, paint_steel, rusty, mezz_floor, stair, rubber, plastic, galv]
CALLS = [(f, ()) for f in JOBS] + [(stainless, ('rail', 200, np.array([.60, .585, .555]), .24, .7)), (stainless, ('body', 300, np.array([.565, .55, .525]), .27, 1.)),
         (wood, ('bench', 'Wood051', np.array([.36, .215, .115]), .42, 1.1)), (wood, ('tie', 'Wood049', np.array([.13, .10, .075]), .8, 1.3))]
def run(i): f, a = CALLS[i]; f(*a)
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); want = sys.argv[3:]
    idx = [i for i, (f, a) in enumerate(CALLS) if not want or f.__name__ in want or (a and a[0] in want)]
    with ProcessPoolExecutor(4) as ex: list(ex.map(run, idx))
