"""Weathers sign pages and composes the decal atlas. usage: decals.py <scan_dir> <sign_dir> <out_dir>"""
import sys, os, json, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
SRC, SG, OUT = sys.argv[1:4]; sys.argv = ['x', SRC, OUT]
import importlib.util
sp = importlib.util.spec_from_file_location('T', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'textures.py')); T = importlib.util.module_from_spec(sp); sp.loader.exec_module(T)
ss, mix, noise = T.ss, T.mix, T.noise; N = 2048
scr = np.maximum(T.gray('Scratches002', 'Opacity'), T.gray('Scratches005', 'Opacity') * .8); n1 = noise(N, 6, 900, 7, .62); smg = T.gray('SurfaceImperfections003', 'Color') if any('Color' in f for f in os.listdir(SRC + '/SurfaceImperfections003')) else n1
drip = nd.gaussian_filter(np.random.default_rng(1).random((N, N)).astype(np.float32), (50, 2), mode='wrap'); drip = np.clip((drip - drip.mean()) / drip.std() * .4 + .3, 0, 1)
man = json.load(open(f'{SG}/signs.json')); npg = max(v['p'] for v in man.values()) + 1
for p in range(npg):
    c = np.asarray(Image.open(f'{SG}/sign{p}.png').convert('RGB')).astype(np.float32) / 255
    keep = np.ones((N, N), np.float32); rough = np.full((N, N), .34, np.float32)
    for k, v in man.items():
        if v['p'] != p: continue
        x0, y0, x1, y1 = [int(q * N) for q in v['u']]
        if k in ('white', 'black') or k.startswith(('led', 'front', 'bul', 'tap', 'news', 'mcard', 'rcpt', 'strip')): keep[y0 - 4:y1 + 4, x0 - 4:x1 + 4] = .15
        if k.startswith(('p', 'frieze')) and k in ('pTS', 'pT', 'p42', 'frieze'): rough[y0:y1, x0:x1] = .2
        if k.startswith(('news', 'rcpt', 'wrap', 'svc', 'rules', 'cup')): rough[y0:y1, x0:x1] = .75
        # edge grime on each sign
        yy, xx = np.mgrid[y0:y1, x0:x1]; e = np.minimum(np.minimum(xx - x0, x1 - xx), np.minimum(yy - y0, y1 - yy)) / 14.
        g = np.clip(1 - e, 0, 1) * keep[y0:y1, x0:x1] * (.3 + n1[y0:y1, x0:x1]); c[y0:y1, x0:x1] = mix(c[y0:y1, x0:x1], np.ones(3, np.float32) * [.2, .17, .13], g * .45)
        m = 6                                                                      # bleed gutters
        c[y0 - m:y0, x0:x1] = c[y0:y0 + 1, x0:x1]; c[y1:y1 + m, x0:x1] = c[y1 - 1:y1, x0:x1]; c[y0 - m:y1 + m, x0 - m:x0] = c[y0 - m:y1 + m, x0:x0 + 1]; c[y0 - m:y1 + m, x1:x1 + m] = c[y0 - m:y1 + m, x1 - 1:x1]
    film = (ss(.35, .95, n1) * .5 + drip * n1 * .5) * keep
    c = mix(c, np.ones_like(c) * [.33, .29, .22], film * .24); c = mix(c, np.ones_like(c) * .55, scr * keep * .3)
    a = np.dstack([c, np.clip(rough + film * .3 + scr * .2, .05, 1)])
    Image.fromarray((a * 255).clip(0, 255).astype(np.uint8), 'RGBA').save(f'{OUT}/sign{p}.webp', quality=88, alpha_quality=60, method=5)
json.dump(man, open(f'{OUT}/signs.json', 'w'))

# ---- decals: 2 pages of 1024, RGBA
M = 1024; D = {}; pages = [np.zeros((M, M, 4), np.float32) for _ in range(2)]
def put(name, p, x, y, a, w, h, size):
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8), 'RGBA').resize((w - 8, h - 8), Image.LANCZOS); pages[p][y + 4:y + h - 4, x + 4:x + w - 4] = np.asarray(im) / 255.
    D[name] = dict(p=p, u=[(x + 4) / M, (y + 4) / M, (x + w - 4) / M, (y + h - 4) / M], w=size[0], h=size[1])
def leak(aid, boost=1.): c = T.img(aid, 'Color', 1024); o = T.gray(aid, 'Opacity', 1024); return np.dstack([c * [.62, .55, .45], np.clip(o * boost, 0, 1)])
def edgefade(a, k=.08):
    h, w = a.shape[:2]; x = np.linspace(0, 1, w); a[..., 3] *= ss(0, k, np.minimum(x, 1 - x))[None]; return a
for i, (n, a) in enumerate([('leak0', 'Leaking001'), ('leak1', 'Leaking003'), ('leak2', 'Leaking004'), ('leak3', 'Leaking005')]): put(n, 0, (i % 2) * 512, (i // 2) * 256, edgefade(leak(a, 1.15)), 512, 256, (2.2, 1.5))
for i, a in enumerate(['Leaking007', 'Leaking008', 'Leaking009']): put(f'base{i}', 0, (i % 2) * 512, 512 + (i // 2) * 128, edgefade(leak(a, 1.5)), 512, 128, (2.2, .6))
r = leak('Leaking006', 1.3); r[..., :3] = r[..., :3] * .4 + np.array([.42, .20, .07]); w0 = np.where(r[..., 3].max(0) > .05)[0]; put('rust0', 0, 512, 640, r[:, w0[0]:w0[-1] + 1], 64, 384, (.14, 1.1))
S = 1024; g = np.mgrid[0:S, 0:S].astype(np.float32) / S - .5
def blob(seed, th=.27, k=.5, sq=1.):
    n = noise(S, 4, seed, 6, .55) - .5; d = np.hypot(g[1], g[0] * sq); return ss(th + .012, th - .012, d + n * k * .5)
wet = lambda seed, k=.5, sq=1.: np.dstack([np.ones((S, S, 3), np.float32) * [.055, .052, .047], blob(seed, .27, k, sq)])
for i in range(3): put(f'puddle{i}', 0, 576 + i * 128 if i < 3 else 0, 640, wet(300 + i, .55), 128, 128, (1, 1))
st = lambda seed, c, o: np.dstack([np.ones((S, S, 3), np.float32) * c * (.8 + .4 * noise(S, 9, seed + 1, 4))[..., None], blob(seed, .3, .7) * o * (.5 + .5 * noise(S, 7, seed + 2, 5))])
put('stain0', 0, 576, 768, st(400, [.10, .075, .05], .62), 128, 128, (1, 1)); put('stain1', 0, 704, 768, st(410, [.16, .13, .10], .5), 128, 128, (1, 1)); put('stain2', 0, 832, 768, st(420, [.62, .58, .5], .32), 128, 128, (1, 1))
# splatter
rr = np.random.default_rng(5); im = Image.new('L', (S, S)); d = ImageDraw.Draw(im)
for _ in range(120): x, y = rr.normal(512, 170, 2); q = rr.gamma(1.3, 9); d.ellipse([x - q, y - q * rr.uniform(.6, 1), x + q, y + q], fill=int(rr.uniform(120, 255)))
put('splat', 0, 576, 896, np.dstack([np.ones((S, S, 3)) * [.09, .07, .05], np.asarray(im.filter(ImageFilter.GaussianBlur(3))) / 255 * .8]), 128, 128, (.6, .6))
def cracks(seed):
    r = np.random.default_rng(seed); im = Image.new('L', (S, S)); d = ImageDraw.Draw(im)
    def go(x, y, a, w, n):
        for _ in range(n):
            nx, ny = x + np.cos(a) * 13, y + np.sin(a) * 13; d.line([x, y, nx, ny], fill=255, width=max(1, int(w))); x, y = nx, ny; a += r.normal(0, .33); w *= .985
            if r.random() < .06 and w > 2: go(x, y, a + r.choice([-1, 1]) * r.uniform(.5, 1.1), w * .6, n // 2)
    go(60, 512 + r.normal(0, 60), r.normal(0, .2), 6, 76); return np.dstack([np.ones((S, S, 3)) * [.05, .045, .04], np.asarray(im.filter(ImageFilter.GaussianBlur(1.6))) / 255 * .85])
put('crack0', 0, 704, 896, cracks(3), 128, 128, (1.6, 1.6)); put('crack1', 0, 832, 896, cracks(9), 128, 128, (1.6, 1.6))
# rust chips from scan
rc = T.img('Rust001', 'Color', 1024); ro = T.gray('Rust001', 'Opacity', 1024); put('chips', 0, 0, 640, edgefade(np.dstack([rc * .8, ro])), 512, 384, (1.0, .75))
# graffiti tags and scratchiti: spline pen strokes
def tag(seed, col, wid, letters=7, scratch=False):
    r = np.random.default_rng(seed); W, H = 1536, 768; im = Image.new('L', (W, H)); d = ImageDraw.Draw(im); x = 170.
    pts = [(120, 420)]
    for i in range(letters):
        w = (W - 380) / letters; k = r.integers(0, 5)
        shp = {0: [(.1, .8), (.2, .1), (.5, .75), (.8, .1), (.9, .85)], 1: [(.15, .15), (.2, .9), (.75, .7), (.6, .35), (.2, .45)], 2: [(.8, .2), (.2, .25), (.15, .8), (.8, .85), (.75, .5)], 3: [(.1, .2), (.9, .2), (.2, .85), (.95, .8)], 4: [(.2, .1), (.25, .9), (.8, .15), (.8, .9)]}[k]
        pts += [(x + a * w * 1.15 + r.normal(0, 9), 130 + b * 440 + r.normal(0, 22)) for a, b in shp]; x += w
    pts += [(W - 100, 300), (W - 300, 660), (200, 640)]
    P = np.array(pts); t = np.arange(len(P)); from scipy.interpolate import CubicSpline
    tt = np.linspace(0, len(P) - 1, 5200); q = CubicSpline(t, P)(tt); v = np.hypot(*np.gradient(q, axis=0).T); v = nd.gaussian_filter1d(v, 14)
    for (a, b), s in zip(q, v): z = wid * np.clip(1.35 - s * .16, .45, 1.3); d.ellipse([a - z, b - z, a + z, b + z], fill=255)
    a = np.asarray(im).astype(np.float32) / 255
    if not scratch:
        for _ in range(9):
            i = r.integers(0, len(q)); xx, yy = q[i].astype(int); L = r.integers(40, 170)
            if 0 < xx < W - 4 and yy + L < H: a[yy:yy + L, xx:xx + 4] = np.maximum(a[yy:yy + L, xx:xx + 4], np.linspace(1, .2, L)[:, None])
        a = np.maximum(nd.gaussian_filter(a, 1.4), nd.gaussian_filter(a, 9) * .25)
    return np.dstack([np.ones((H, W, 3)) * col, np.clip(a, 0, 1) * (.92 if not scratch else .75)])
G = [('tag0', [.04, .04, .05], 13), ('tag1', [.62, .05, .06], 10), ('tag2', [.75, .77, .80], 15), ('tag3', [.06, .12, .42], 11), ('tag4', [.03, .03, .03], 8), ('tag5', [.10, .38, .20], 12)]
for i, (n, c, w) in enumerate(G): put(n, 1, (i % 3) * 340, (i // 3) * 170, tag(50 + i * 7, c, w, 5 + i % 3), 340, 170, (1.1, .55))
for i in range(2): put(f'scr{i}', 1, i * 340, 340, tag(150 + i, [.80, .82, .82], 2.6, 8, True), 340, 170, (.6, .3))
# stickers
def sticker(seed, bg, fg, txt):
    r = np.random.default_rng(seed); im = Image.new('RGBA', (512, 384)); d = ImageDraw.Draw(im); d.rounded_rectangle([14, 14, 498, 370], 26, fill=bg + (255,)); from PIL import ImageFont
    f = ImageFont.truetype(os.path.join(SG, 'texgyreheros-bold.otf'), 92); 
    for k, l in enumerate(txt.split('\n')): d.text((44, 60 + k * 104), l, font=f, fill=fg + (255,))
    a = np.asarray(im).astype(np.float32) / 255; n = noise(512, 5, seed, 6, .65)[:384]; a[..., 3] *= 1 - ss(.72, .76, n); sc = noise(512, 9, seed + 3, 6, .6)[:384]; a[..., :3] = mix(a[..., :3], np.ones((384, 512, 3)) * .82, ss(.68, .72, n) * .9); a[..., :3] *= (.75 + .3 * sc)[..., None]; return a
for i, (b, f, t) in enumerate([((235, 60, 40), (255, 255, 255), 'SLEEP\nLESS'), ((240, 240, 235), (20, 20, 20), 'rent is\ntheft'), ((20, 20, 24), (90, 230, 190), 'NOVA\nBOYS'), ((250, 205, 40), (20, 20, 20), 'dj nite\nowl')]): put(f'stk{i}', 1, i * 128, 512, sticker(600 + i, b, f, t), 128, 96, (.13, .0975))
# cigarette-burn/gum cluster and tape
im = Image.new('L', (S, S)); d = ImageDraw.Draw(im)
for _ in range(46): x, y = rr.uniform(60, 960, 2); q = rr.uniform(9, 24); d.ellipse([x - q, y - q * rr.uniform(.7, 1.1), x + q, y + q], fill=int(rr.uniform(150, 255)))
put('gum', 1, 512, 512, np.dstack([np.ones((S, S, 3)) * [.06, .055, .05], np.asarray(im.filter(ImageFilter.GaussianBlur(3))) / 255 * .8]), 256, 256, (1.5, 1.5))
# dust/brake-dust mottling
b = noise(S, 5, 700, 7, .62); put('soot', 1, 768, 512, np.dstack([np.ones((S, S, 3)) * [.045, .04, .036], ss(.3, 1, b) * ss(.5, .2, np.hypot(*g)) * .85]), 256, 256, (2, 2))
put('scuff', 1, 0, 640, np.dstack([np.ones((S, S, 3)) * [.05, .05, .05], T.gray('Scratches002', 'Opacity', S) * ss(.5, .25, np.hypot(*g)) * .8]), 256, 256, (1.4, 1.4))
put('dustW', 1, 256, 768, np.dstack([np.ones((S, S, 3)) * [.42, .39, .33], ss(.4, 1, noise(S, 6, 710, 7, .62)) * ss(.5, .2, np.hypot(*g)) * .5]), 256, 256, (2, 2))
for i, p in enumerate(pages):
    # bleed colour under transparent texels so mips don't fringe
    c, a = p[..., :3], p[..., 3:]; k = nd.gaussian_filter(c * a, (12, 12, 0)); w = nd.gaussian_filter(a, (12, 12, 0)); c = np.where(a > .02, c, k / np.maximum(w, 1e-4))
    Image.fromarray((np.dstack([c, a]).clip(0, 1) * 255).astype(np.uint8), 'RGBA').save(f'{OUT}/decal{i}.webp', quality=88, alpha_quality=90, method=5, exact=True)
json.dump(D, open(f'{OUT}/decals.json', 'w')); print(len(D), 'decals', npg, 'sign pages')
