"""ambientCG (CC0) 1K sets -> assets/tex/<name>_c.webp (albedo, light AO) and <name>_n.webp (normal XY in RG, roughness in B).
usage: textures.py rawdir outdir"""
import sys, glob, os, colorsys, numpy as np
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
RAW, OUT = sys.argv[1:3]
def load(i, k, mode='RGB'):
    f = glob.glob(f'{RAW}/{i}/*_{k}.jpg')
    return np.asarray(Image.open(f[0]).convert(mode).resize((1024, 1024), Image.LANCZOS), np.float32) / 255 if f else None
def lum(a): return a @ np.array([.3, .59, .11], np.float32)
def noise(n, seed, octs=5, base=4):
    r = np.random.default_rng(seed); o = np.zeros((n, n), np.float32); a = 1; t = 0
    for k in range(octs):
        c = base * 2 ** k; g = r.random((c, c)).astype(np.float32); g = np.pad(g, (0, 1), 'wrap')
        x = np.arange(n) * c / n; i = x.astype(int); f = x - i; f = f * f * (3 - 2 * f)
        gx = g[:, i] * (1 - f) + g[:, i + 1] * f; o += a * (gx[i] * (1 - f)[:, None] + gx[i + 1] * f[:, None]); t += a; a *= .55
    return o / t
def paint(c, col, ref=None):  # replace non-rust paint with a colour, keep its shading
    r, g, b = c[..., 0], c[..., 1], c[..., 2]; rust = np.clip((r - b) * 5 + .15, 0, 1)[..., None]
    l = lum(c); m = np.median(l[rust[..., 0] < .3]) if ref is None else ref
    p = np.array(col, np.float32) * np.clip(l / m, .3, 1.25)[..., None]
    return c * rust + p * (1 - rust)
def streaks(seed, n=1024):
    r = np.random.default_rng(seed); a = noise(n, seed, 6, 32)[:1].repeat(n, 0); b = noise(n, seed + 1, 4, 4); return np.clip((a - .5) * 3 + (b - .5) * 2, 0, 1)
def tile(c):  # two alternating vinyl-era tones, dirt gathering in the grout and in broad traffic patches
    l = lum(c) / .58; g = 6; i = (np.arange(1024) * g // 1024); chk = ((i[:, None] + i[None]) % 2)[..., None]
    base = np.where(chk, np.array([.66, .60, .46]), np.array([.72, .69, .59])); d = noise(1024, 1, 6, 3)[..., None]
    return base * l[..., None] ** 1.2 * (1 - np.clip(d - .46, 0, 1) * [.9, 1.1, 1.5])
def siding(c, col):  # clean sheet, letting the rusted variant through in patches that run down from the fixings
    a = load('CorrugatedSteel007A', 'Color'); p = np.array(col) * (lum(a) / .7)[..., None] * (1 - .3 * streaks(4)[..., None] * [.7, .9, 1])
    r = paint(c, col); m = np.clip((noise(1024, 31, 6, 4) - .56) * 9, 0, 1)[..., None]; return p * (1 - m) + r * m
JOBS = {
 'tile_floor': ('Tiles027', tile), 'tile_wall': ('Tiles010', lambda c: c * [.93, .95, .9]),
 'asphalt': ('Road015C', lambda c: c * .9), 'road': ('Road012C', lambda c: c * .85),
 'siding_white': ('CorrugatedSteel007B', lambda c: siding(c, (.7, .675, .61))), 'siding_red': ('CorrugatedSteel007B', lambda c: siding(c, (.4, .075, .06))),
 'siding_clean': ('CorrugatedSteel007A', lambda c: np.array([.72, .7, .65]) * (lum(c) / .78)[..., None] * (1 - .35 * streaks(4)[..., None] * [.6, .8, 1])),
 'brick': ('Bricks097', lambda c: c * .85), 'ceiling': ('OfficeCeiling001', lambda c: c * [.95, .92, .84] * (1 - .5 * np.clip(noise(1024, 9, 5, 3) - .64, 0, 1)[..., None] * [1, 1.7, 3.2])),
 'plaster': ('PaintedPlaster017', lambda c: lum(c)[..., None] * [1, .955, .85]), 'plaster_dirty': ('Plaster007', lambda c: c * [.95, .9, .8]),
 'concrete': ('Concrete036', lambda c: c), 'sidewalk': ('Concrete042A', lambda c: c * .95), 'concrete_raw': ('Concrete047A', lambda c: c),
 'wood_shelf': ('Wood049', lambda c: c * [1.1, 1, .85]), 'wood_dark': ('Wood066', lambda c: c), 'wood_old': ('WoodFloor041', lambda c: c), 'wood_panel': ('WoodFloor043', lambda c: c * .9),
 'gravel': ('Ground110', lambda c: c * .8), 'forest': ('ScatteredLeaves009', lambda c: c * [.62, .55, .5]), 'mud': ('Ground106', lambda c: c * [.62, .56, .5]), 'grass': ('Ground037', lambda c: lum(c)[..., None] * [.62, .6, .38]),
 'metal_paint': ('PaintedMetal004', lambda c: (lambda m: np.array([.8, .79, .75]) * m + (1 - m) * np.array([.33, .31, .29]) * (.5 + lum(c)[..., None]))(np.clip((c[..., 0:1] - c[..., 1:2] - .1) * 3, 0, 1))),
 'metal': ('Metal024', lambda c: c), 'metal_rust': ('Metal041B', lambda c: c), 'rust': ('Rust009', lambda c: c * .75), 'roof': ('Concrete044D', lambda c: c * .35), 'bark': ('Bark014', lambda c: c * .7),
 'carpet': ('Carpet008', lambda c: c), 'cork': ('Cork001', lambda c: lum(c)[..., None] * [1.0, .74, .47]), 'leaves': ('Ground078', lambda c: c * [.6, .55, .45]),
}
def run(name):
    i, f = JOBS[name]; c = load(i, 'Color'); c = np.clip(f(c), 0, 1); ao = load(i, 'AmbientOcclusion', 'L')
    if ao is not None: c = c * (.45 + .55 * ao)[..., None]
    n = load(i, 'NormalGL'); r = load(i, 'Roughness', 'L')
    Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/{name}_c.webp', quality=78, method=5)
    p = np.dstack([n[..., 0], n[..., 1], r if r is not None else np.full_like(n[..., 0], .7)])
    # chroma-subsampling-free: stored at 4:4:4 jpeg so the normals stay crisp
    Image.fromarray((np.clip(p, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/{name}_n.jpg', quality=82, subsampling=0, optimize=True)
    return name, [round(float(v), 3) for v in c.mean((0, 1))]
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    with ProcessPoolExecutor(3) as ex:
        for r in ex.map(run, JOBS): print(*r)
    # shared tiling noise: R fine grunge, G large blotches, B streak/scratches, A puddles
    a = noise(512, 21, 6, 8); b = noise(512, 22, 5, 3); s = noise(512, 23, 5, 6); p = noise(512, 24, 4, 3)
    st = lambda x: np.clip((x - x.min()) / (x.max() - x.min()), 0, 1)
    Image.fromarray((np.dstack([st(a), st(b), st(np.abs(s - .5) * -1), st(p)]) * 255).astype(np.uint8), 'RGBA').save(f'{OUT}/noise.png')
