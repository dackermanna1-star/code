"""Branch and undergrowth cards: boughs assembled from Poly Haven (CC0) twig scans, bare branches drawn recursively. usage: foliage.py <polyhaven tex dir> <outdir>"""
import sys, math, random, numpy as np
from PIL import Image, ImageDraw, ImageFilter
SRC, OUT = sys.argv[1:3]; R = random.Random(7)
def rgba(n, a, box, mul=(1, 1, 1)):
    c = Image.open(f'{SRC}/{n}').convert('RGB').crop(box); m = Image.open(f'{SRC}/{a}').convert('L').crop(box); q = np.asarray(c, np.float32) * mul; return Image.merge('RGBA', [*Image.fromarray(q.clip(0, 255).astype(np.uint8)).split(), m])
def place(cv, tw, x, y, ang, w):  # twig images grow upward from their bottom centre
    h = int(tw.height * w / tw.width); t = tw.resize((max(2, int(w)), max(2, h)), Image.LANCZOS); p = Image.new('RGBA', (2 * h + 4, 2 * h + 4)); p.paste(t, (h + 2 - t.width // 2, 2)); p = p.rotate(-ang, Image.BICUBIC); cv.alpha_composite(p, (int(x - h - 2), int(y - h - 2))) if 0 <= x - h - 2 and 0 <= y - h - 2 else cv.alpha_composite(p.crop((max(0, int(h + 2 - x)), max(0, int(h + 2 - y)), p.width, p.height)), (max(0, int(x - h - 2)), max(0, int(y - h - 2))))
def bleed(im):  # push colour under the transparent texels so mips do not halo
    a = np.asarray(im, np.float32); c, m = a[..., :3], a[..., 3:] / 255; acc = c * m; w = m.copy()
    for s in (2, 6, 18, 50):
        b = np.dstack([np.asarray(Image.fromarray((acc[..., i]).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(s)), np.float32) for i in range(3)]); bw = np.asarray(Image.fromarray((w[..., 0] * 255).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(s)), np.float32)[..., None] / 255; f = (w < .02) & (bw > .02); acc = np.where(f, b / np.maximum(bw, .02), acc); w = np.where(f, 1, w)
    c = np.where(m > .02, c, acc); return Image.fromarray(np.dstack([c, a[..., 3]]).clip(0, 255).astype(np.uint8), 'RGBA')
S = 'fir_sapling_medium_twigs_diff_1k.jpg', 'fir_sapling_medium_alpha.png'; fir = [rgba(*S, b, (.8, .78, .72)) for b in ((315, 405, 670, 800), (640, 440, 985, 850), (650, 40, 985, 375), (200, 45, 430, 325))]; pn = [rgba('pine_tree_01_twig_diff_1k.jpg', 'pine_tree_01_alpha.png', (30, 40, 235, 455), (.85, .95, .8))]; _a = np.array(pn[0]); _yy, _xx = np.mgrid[0:_a.shape[0], 0:_a.shape[1]]; _a[..., 3][(np.abs(_xx - 112) > 104 - np.clip(_yy - 235, 0, 999) * .62)] = 0; pn = [Image.fromarray(_a, 'RGBA')]
def bough(tw, W, H, n, wid, ang, stem=(74, 58, 42), droop=.0, lead=1.0):
    cv = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(cv); cx = W / 2; pts = [(cx + math.sin(i / 20 * 2.2) * W * .03, H - 6 - i / 20 * (H * .84)) for i in range(21)]
    for i in range(20): d.line([pts[i], pts[i + 1]], fill=(*stem, 255), width=max(2, int(11 * (1 - i / 22))))
    for i in range(n):
        t = (i + .6) / n; t = .1 + .88 * t; k = int(t * 19.99); x, y = pts[k]; s = 1 if i % 2 else -1; w = wid * (1.05 - .62 * t ** 1.3) * R.uniform(.85, 1.15) * lead; a = s * (ang * (1 - .45 * t) + R.uniform(-9, 9)); place(cv, R.choice(tw), x, y, a, w)
    place(cv, tw[0], *pts[-2], 0, wid * .5 * lead); return cv
def tree(name, tw, args): im = Image.new('RGBA', (1024, 1024)); im.paste(bough(tw, 512, 1024, *args), (0, 0)); im.paste(bough(tw, 512, 1024, *args), (512, 0)); im = bleed(im); im.save(f'{OUT}/{name}.webp', quality=72, alpha_quality=80, method=5)
tree('spruce', fir, (17, 215, 58)); tree('pine', pn, (15, 128, 50, (84, 64, 46)))
def bare(W, H):
    k = 2; im = Image.new('RGBA', (W * k, H * k)); d = ImageDraw.Draw(im)
    def go(x, y, a, L, w, dep):
        n = 7
        for i in range(n):
            a += R.gauss(0, .11); x2, y2 = x + math.sin(a) * L / n, y - math.cos(a) * L / n; c = R.randint(58, 84); d.line([(x, y), (x2, y2)], fill=(c, int(c * .93), int(c * .84), 255), width=max(2, int(w * (1 - .5 * i / n)))); x, y = x2, y2
            if dep and R.random() < .62: go(x, y, a + R.choice((-1, 1)) * R.uniform(.45, .95), L * R.uniform(.38, .62), w * .5, dep - 1)
    go(W * k / 2, H * k - 4, 0, H * k * .86, 17, 4); return im.resize((W, H), Image.LANCZOS)
im = Image.new('RGBA', (1024, 1024)); im.paste(bare(512, 1024), (0, 0)); im.paste(bare(512, 1024), (512, 0)); bleed(im).save(f'{OUT}/bare.webp', quality=72, alpha_quality=85, method=5)
# undergrowth, four 512 cells: grass clump, tall dry grass, fern, dead weeds
im = Image.new('RGBA', (1024, 1024)); g = ('grass_medium_01_diff_1k.jpg', 'grass_medium_01_alpha.png'); cl = [rgba(*g, b, (.95, .9, .62)) for b in ((200, 775, 480, 905), (610, 780, 800, 890), (40, 895, 200, 1020), (260, 905, 500, 1020), (600, 900, 790, 1020))]
def cell(fn): c = Image.new('RGBA', (512, 512)); fn(c); return c
im.paste(cell(lambda c: [place(c, cl[R.randrange(5)], 256 + R.uniform(-120, 120), 508, R.uniform(-9, 9), R.uniform(260, 380)) for _ in range(6)]), (0, 0))
st = [rgba('grass_medium_02_diff_1k.jpg', 'grass_medium_02_alpha.png', b, (1.0, .9, .66)) for b in ((130, 180, 250, 1020), (670, 180, 790, 990), (900, 20, 1015, 1010), (30, 10, 160, 1000))]
im.paste(cell(lambda c: [place(c, R.choice(st), 256 + R.uniform(-90, 90), 510, R.uniform(-24, 24), R.uniform(38, 62)) for _ in range(26)]), (512, 0))
fr = [rgba('fern_02_diff_1k.jpg', 'fern_02_alpha.png', b, (.8, .66, .5)) for b in ((90, 100, 250, 850), (350, 30, 460, 780), (710, 100, 850, 800))]; im.paste(cell(lambda c: [place(c, R.choice(fr), 256, 510, a, R.uniform(74, 96)) for a in (-78, -56, -34, -14, 8, 28, 50, 72)]), (0, 512))
im.paste(cell(lambda c: [c.alpha_composite(bare(300, 480).rotate(R.uniform(-22, 22), Image.BICUBIC), (106 + int(R.uniform(-60, 60)), 30)) for _ in range(3)]), (512, 512)); bleed(im).save(f'{OUT}/scrub.webp', quality=74, alpha_quality=80, method=5)
