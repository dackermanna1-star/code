"""Default wallpaper ("Pasture", painted from noise), mouse cursors, log-on pictures and the favicon."""
from lib import *
import base64, io as _io

def smooth(n, seed, w, h, sx=1, sy=1):
    r = np.random.default_rng(seed); a = np.zeros((h, w), np.float32); amp = 1; tot = 0
    for o in range(n):
        gw, gh = max(2, int(2 ** (o + 1) * sx) + 1), max(2, int(2 ** (o + 1) * sy) + 1)
        g = Image.fromarray(r.random((gh, gw)).astype(np.float32), 'F').resize((w, h), Image.BICUBIC); a += np.asarray(g) * amp; tot += amp; amp *= .52
    return a / tot

def pasture(W=1440, H=900):
    y, x = np.mgrid[0:H, 0:W].astype(np.float32); u, v = x / W, y / H
    top, mid, low = np.array([22, 78, 178.]), np.array([78, 142, 222.]), np.array([190, 218, 244.])
    k = np.clip(v / .62, 0, 1)[..., None]; sky = np.where(k < .55, top + (mid - top) * (k / .55), mid + (low - mid) * np.clip((k - .55) / .45, 0, 1) ** 1.2)
    # clouds: a flat noise sheet seen in perspective, soft wisps high up and banks near the horizon
    horizon = .60; d = np.clip(horizon - v, .012, 1); px_, py_ = (u - .5) / (d * 2.2 + .16), 1 / (d * 2.6 + .2)
    sheet = smooth(9, 11, 2048, 2048, 3, 3); ix = ((px_ * 210 + 1024) % 2047).astype(int); iy = ((py_ * 520 + 130) % 2047).astype(int); c1 = sheet[iy, ix]
    c2 = smooth(9, 5, W, H, 3.2, 5); c = c1 * .45 + c2 * .55; cov = .505 - .05 * np.exp(-((u - .74) / .28) ** 2) - .03 * np.exp(-((v - .36) / .16) ** 2) + .05 * np.exp(-((u - .18) / .2) ** 2)
    a = np.clip((c - cov) / .12, 0, 1) ** 1.25 * np.clip((.66 - v) * 12, 0, 1)
    lit = smooth(9, 5, W, H, 3.2, 5); lit = np.clip((lit - np.roll(lit, 14, 0)) * 5 + .93, .80, 1); cloud = np.stack([250 * lit + 2, 240 * lit + 13, 208 * lit + 46], -1)
    img = sky * (1 - a[..., None] * .94) + cloud * a[..., None] * .94
    # far hills
    far = .585 + .028 * np.sin(u * 5.1 + 2.2) + .012 * np.sin(u * 13 + 1) + .004 * (smooth(8, 3, W, 4, 8, 1)[0] - .5) * 8; fm = np.clip((v - far) * H / 1.6, 0, 1)[..., None]
    n = smooth(9, 9, W, H, 10, 16); fc = np.stack([88 + 40 * n, 128 + 42 * n, 78 + 26 * n], -1) * (.96 + .12 * np.sin(u * 7)[..., None]); img = img * (1 - fm) + fc * fm
    # the hill
    hill = .735 - .205 * np.exp(-((u - .63) / .44) ** 2) + .055 * np.exp(-((u - .02) / .22) ** 2) - .012 * np.sin(u * 6); hm = np.clip((v - hill) * H / 1.4, 0, 1)[..., None]
    dep = np.clip((v - hill) / (1 - hill), 0, 1); g1 = smooth(9, 21, W, H, 7, 20); g2 = smooth(7, 33, W, H, 60, 46); blade = np.random.default_rng(4).normal(0, 1, (H, W)).astype(np.float32)
    blade = np.asarray(Image.fromarray(blade, 'F').resize((W, H))); blade = (blade + np.roll(blade, 1, 0) + np.roll(blade, 2, 0)) / 1.8
    light = .80 + .42 * np.exp(-((u - .56) / .34) ** 2) * (1 - dep * .55) - .22 * np.clip((u - .82) / .2, 0, 1) - .15 * dep
    shade = smooth(5, 77, W, H, 1.3, 2.4); light = light * (1 - .30 * np.clip((shade - .52) / .1, 0, 1))
    t = (g1 - .5) * .9 + (g2 - .5) * .55 + blade * (.022 + .075 * dep); L = np.clip(light + t * .42, .25, 1.3)
    grass = np.stack([114 * L + 30 * (g1 - .5), 160 * L + 12 * (g2 - .5), 52 * L + 6], -1); rows = np.sin((u * 46 + (v - hill) * 30)) * .5 + .5; grass *= (1 - .05 * rows * (1 - dep))[..., None]
    fl = (np.random.default_rng(8).random((H, W)) > .9988) & (dep > .1); grass[fl] = [232, 226, 120]
    img = img * (1 - hm) + grass * hm; haze = np.exp(-((v - .6) / .05) ** 2)[..., None] * .22 * (1 - hm); img = img * (1 - haze) + np.array([206, 224, 240]) * haze
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)); im = ImageEnhance.Color(im).enhance(1.12); return noise(im, 2.2, 3)
im = pasture(); jpg(im.resize((1280, 800), Image.LANCZOS), 'assets/wall/pasture.jpg', q=72); jpg(im.resize((160, 100), Image.LANCZOS), 'assets/wall/t_pasture.jpg', q=70)

for n, (src, cx, cy, z) in {'daisy': ('daisy', .95, .5, 1.1), 'pug': ('pug_blanket', .5, .3, 1.5), 'guitar': ('guitar_head', .5, .5, 1.2), 'jellyfish': ('jelly', .55, .4, 1.1), 'skateboard': ('skateboard', .5, .5, 1), 'pineapple': ('pineapple', .75, .5, 1.4), 'fox': ('fox', .5, .4, 1), 'cactus': ('cactus', .5, .5, 1), 'motorbikes': ('motorbikes', .5, .5, 1.3), 'mountain': ('snow_mtn', .5, .3, 1.2), 'turntable': ('turntable', .7, .5, 1.2), 'balloon': ('balloon', .52, .05, 2.6)}.items():
    jpg(crop(Image.open(f'{ROOT}/assets/lib/ph/{src}.jpg').convert('RGB'), 96, 96, cx, cy, z), f'assets/ui/user/{n}.jpg', q=78)

# ── cursors: drawn at 8x, delivered at 1x and 2x ──
S = 8
def draw(fn, hot, size=32):
    big = Image.new('RGBA', (size * S, size * S)); fn(ImageDraw.Draw(big), big); sh = Image.new('RGBA', big.size); a = big.split()[3].filter(ImageFilter.GaussianBlur(7)); sh.putalpha(a.point(lambda v: int(v * .42))); base = Image.new('RGBA', big.size); base.paste(sh, (int(1.6 * S), int(1.6 * S)), sh); base = Image.alpha_composite(base, big)
    o = []
    for k in (1, 2):
        b = _io.BytesIO(); base.resize((size * k, size * k), Image.LANCZOS).save(b, 'PNG', optimize=True); o.append(base64.b64encode(b.getvalue()).decode())
    return f'image-set(url("data:image/png;base64,{o[0]}") 1x,url("data:image/png;base64,{o[1]}") 2x) {hot[0]} {hot[1]}'
P = lambda pts, dx=0, dy=0: [((x + dx) * S, (y + dy) * S) for x, y in pts]
ARROW = [(1, 1), (1, 17.4), (4.9, 13.8), (7.6, 20), (10.5, 18.8), (7.9, 12.8), (13, 12.5)]
def poly(d, pts, fill='#fff', line='#000', w=1.1, **k): p = P(pts, **k); d.polygon(p, fill=fill); d.line(p + [p[0], p[1]], fill=line, width=int(w * S), joint='curve')
def arrow(d, b): poly(d, ARROW)
def glass(d, ox, oy, k=1):
    f = lambda x, y: ((ox + x * k) * S, (oy + y * k) * S); d.polygon([f(1, 2), f(11, 2), f(11, 5), f(6.8, 8.5), f(11, 12), f(11, 15), f(1, 15), f(1, 12), f(5.2, 8.5), f(1, 5)], fill='#fff', outline='#000', width=int(.9 * S)); d.polygon([f(2.4, 4.4), f(9.6, 4.4), f(6, 7.7)], fill='#3b78d8'); d.polygon([f(2.2, 14), f(9.8, 14), f(6, 11)], fill='#3b78d8'); d.line([f(6, 7), f(6, 12)], fill='#3b78d8', width=int(.8 * S))
    for yy in (1, 15): d.rounded_rectangle([f(0, yy), f(12, yy + 1.8)], radius=S * .6, fill='#c9a24a', outline='#000', width=int(.7 * S))
def hand(d, b):
    o = [(7.6, 1.2), (6, 2.6), (6, 12.2), (4.3, 10.6), (2.3, 11), (1.9, 12.8), (5.8, 18.6), (7.6, 21.2), (7.6, 23), (16.6, 23), (16.6, 21), (18.3, 17.2), (18.3, 9.8), (16.8, 8.4), (15.2, 9.2), (14.4, 7.8), (12.6, 7.4), (11.6, 8.4), (10.6, 7), (9.2, 7), (9.2, 2.6)]
    poly(d, o)
    for x, y0, y1 in ((9.2, 7.4, 12.4), (12.3, 8.4, 12.6), (15.3, 9.4, 13)): d.line(P([(x, y0), (x, y1)]), fill='#000', width=int(.9 * S))
def beam(d, b):
    for c, w in (('#fff', 2.6), ('#000', 1)):
        d.line(P([(8, 3), (8, 19)]), fill=c, width=int(w * S)); d.line(P([(5, 2), (7.4, 2.6), (8, 3.4), (8.6, 2.6), (11, 2)]), fill=c, width=int(w * S), joint='curve'); d.line(P([(5, 20), (7.4, 19.4), (8, 18.6), (8.6, 19.4), (11, 20)]), fill=c, width=int(w * S), joint='curve')
def no(d, b): d.ellipse(P([(2, 2), (20, 20)])[0] + P([(20, 20)])[0], outline='#000', width=int(4.4 * S)); d.ellipse(P([(2.7, 2.7)])[0] + P([(19.3, 19.3)])[0], outline='#fff', width=int(3 * S)); d.ellipse(P([(3.4, 3.4)])[0] + P([(18.6, 18.6)])[0], outline='#d01818', width=int(1.8 * S)); d.line(P([(6, 6), (16, 16)]), fill='#d01818', width=int(2 * S))
C = {'arrow': (draw(arrow, (1, 1)), 'default'), 'hand': (draw(hand, (7, 1)), 'pointer'), 'text': (draw(beam, (8, 11)), 'text'), 'wait': (draw(lambda d, b: glass(d, 6, 3, 1.3), (14, 14)), 'wait'), 'prog': (draw(lambda d, b: (arrow(d, b), glass(d, 14, 4, .95)), (1, 1)), 'progress')}
open(out('css/cursors.css'), 'w').write('/* generated by tools/assets/make_ui.py */\n:root {\n' + ''.join(f'  --cur-{k}: {v}, {f};\n' for k, (v, f) in C.items()) + '}\n')
fav = Image.new('RGBA', (256, 256)); d = ImageDraw.Draw(fav); d.rounded_rectangle((18, 30, 238, 190), 18, fill='#cfc9b4', outline='#6b6651', width=8); d.rectangle((44, 54, 212, 166), fill='#1f63d8'); d.pieslice((20, 100, 300, 330), 180, 360, fill='#4fb02c'); d.rectangle((18, 167, 238, 190), fill='#cfc9b4'); d.rectangle((44, 166, 212, 168), fill='#6b6651'); d.rectangle((96, 190, 160, 214), fill='#a49e88'); d.rounded_rectangle((60, 210, 196, 232), 6, fill='#cfc9b4', outline='#6b6651', width=6); d.ellipse((150, 66, 196, 96), fill='#fff'); d.ellipse((130, 74, 170, 98), fill='#fff')
fav.resize((64, 64), Image.LANCZOS).save(out('assets/ui/favicon.png'), optimize=True)
