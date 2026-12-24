"""Composes one dense conifer bough from the scanned fir sprigs (Poly Haven, CC0). usage: make_conifer.py <repo>"""
import sys, math, random, json
import numpy as np
from PIL import Image, ImageFilter
R = sys.argv[1]; src = Image.open(f'{R}/assets/m/fir_sapling_medium_1_d.webp').convert('RGBA'); k = src.width / 700
_a = np.asarray(src).copy(); _a[int(490 * k):, int(612 * k):, 3] = 0; _a[int(470 * k):int(545 * k), int(200 * k):int(222 * k), 3] = 0; src = Image.fromarray(_a)  # stray twig in the scan sheet
box = lambda *b: src.crop([int(v * k) for v in b])
S = [box(135, 32, 302, 219), box(456, 27, 658, 259), box(213, 281, 450, 545), box(443, 316, 670, 582), box(343, 180, 444, 281)]; big, small = [S[1], S[2], S[3]], [S[0], S[4]]
N = 1024; C = Image.new('RGBA', (N, N), (0, 0, 0, 0)); rnd = random.Random(5)
def put(sp, x, y, ang, L, lum):  # base of the sprig at (x,y); ang from straight up, clockwise
    s = L / sp.height; w, h = max(2, int(sp.width * s)), max(2, int(L)); t = sp.resize((w, h), Image.LANCZOS); a = np.asarray(t).astype(np.float32); a[..., :3] = np.clip(a[..., :3] * lum, 0, 255); t = Image.fromarray(a.astype(np.uint8)); c = Image.new('RGBA', (2 * h + 4, 2 * h + 4)); c.paste(t, (h + 2 - w // 2, 2)); c = c.rotate(-math.degrees(ang), Image.BICUBIC); C.alpha_composite(c, (0, 0)) if False else paste(c, int(x - h - 2), int(y - h - 2))
def paste(c, x, y):
    L = Image.new('RGBA', (N, N), (0, 0, 0, 0)); L.paste(c, (x, y)); C.alpha_composite(L)
jobs = []
for i in range(17):
    t = .07 + .90 * (i / 16) ** .92; y0 = 1010 - t * 860
    for s in (-1, 1):
        a = s * (1.12 - .52 * t + rnd.uniform(-.07, .07)); Lb = 480 * (1 - t) ** .75 * min(1, .55 + t * 2.4) + 40; n = max(1, int(Lb / 74))
        for j in range(n):
            u = (j + .1) / n; x = 512 + math.sin(a) * Lb * u; y = y0 - math.cos(a) * Lb * u; jobs.append((u + t * .2, x, y, a * (1 - .25 * u) + rnd.uniform(-.2, .2), (205 - 50 * t) * rnd.uniform(.85, 1.1)))
        jobs.append((.9, 512 + math.sin(a) * 14, y0, a * .55, 150))
jobs.append((1, 512, 190, 0, 180)); jobs.sort(key=lambda j: j[0])
for (_, x, y, a, L) in jobs: put(rnd.choice(big if L > 150 else small + big), x, y, a, L, rnd.uniform(.72, 1.25))
A = np.asarray(C).astype(np.float32); al = A[..., 3:4] / 255; rgb = A[..., :3]
# bleed colour outward so mip levels never pick up the empty background
pre = Image.fromarray(np.uint8(np.clip(rgb * al, 0, 255))); m = Image.fromarray(np.uint8(al[..., 0] * 255)); acc = rgb * al; w = al.copy()
for r in (3, 9, 27, 81): b = np.asarray(pre.filter(ImageFilter.GaussianBlur(r))).astype(np.float32); q = np.asarray(m.filter(ImageFilter.GaussianBlur(r))).astype(np.float32)[..., None] / 255; f = np.clip(1 - w, 0, 1); acc += b * f; w += q * f
col = acc / np.maximum(w, 1e-3); g = np.array([1.02, 1.10, .74]); col = np.clip(col * g * 1.25, 0, 255); a2 = np.clip((al - .08) * 1.35, 0, 1)
out = np.concatenate([col, a2 * 255], -1).astype(np.uint8); Image.fromarray(out).save(f'{R}/assets/m/conifer_1_d.webp', quality=84, alpha_quality=88, method=6); print('coverage', float((a2 > .42).mean()))
lin = lambda c: float(np.mean(np.where(c <= 10, c / 3294.6, ((c / 255 + .055) / 1.055) ** 2.4))); mean = [round(lin(col[..., i][a2[..., 0] > .4]), 4) for i in range(3)]
bark = Image.open(f'{R}/assets/m/fir_sapling_medium_0_d.webp').convert('RGB'); b = np.asarray(bark).astype(np.float32); print('bark', bark.size, b.mean((0, 1)))
man = json.load(open(f'{R}/assets/models.json')); man['conifer'] = [dict(name='conifer_bark', color=[.09, .072, .055], rough=.9), dict(name='conifer_bough', alpha=1, d=1, mean=mean, metal=0, n=0)]; json.dump(man, open(f'{R}/assets/models.json', 'w'), separators=(',', ':')); print(mean)
bg = Image.new('RGBA', (N, N), (150, 170, 190, 255)); bg.alpha_composite(Image.fromarray(out)); bg.convert('RGB').resize((600, 600)).save(sys.argv[2])
