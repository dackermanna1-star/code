#!/usr/bin/env python3
"""Rebuilds everything in assets/ from public sources (see CREDITS.md).

Surface scans and plant atlases: Poly Haven, CC0.
Field recordings: U.S. National Park Service sound library, public domain.

usage: python3 tools/build_assets.py [cache_dir]     needs Pillow, numpy, scipy, ffmpeg
"""
import json, math, os, random, subprocess, sys, urllib.request
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, '.asset-cache')
TEX, AUD = os.path.join(ROOT, 'assets/tex'), os.path.join(ROOT, 'assets/audio')
for d in (CACHE, TEX, AUD): os.makedirs(d, exist_ok=True)
UA = {'User-Agent': 'asset-fetch/1.0'}

def fetch(url, name):
    p = os.path.join(CACHE, name)
    if not os.path.exists(p):
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA)) as r, open(p + '.part', 'wb') as f: f.write(r.read())
        os.replace(p + '.part', p)
    return p

def ph_maps(asset):
    return json.load(open(fetch(f'https://api.polyhaven.com/files/{asset}', f'{asset}.json')))

def ph(asset, pattern, fmt='jpg'):
    f = ph_maps(asset)
    for k in f:
        if k.lower() in pattern and '1k' in f[k]:
            r = f[k]['1k']; r = r.get(fmt) or r.get('png') or r.get('jpg')
            return Image.open(fetch(r['url'], f"{asset}_{k.replace(' ', '_')}.{r['url'].split('.')[-1]}"))
    raise KeyError((asset, pattern, list(f)))

def save(img, name, q=82, **kw):
    img.save(os.path.join(TEX, name), 'WEBP', quality=q, method=6, **kw)
    print(name, os.path.getsize(os.path.join(TEX, name)) // 1024, 'KB')

def surface(idx, group, asset, size, sat=1.0, rot=0, gain=1.0, q=82):
    c = ph(asset, ('diffuse', 'col', 'col_01', 'coll1')).convert('RGB').resize((size, size), Image.LANCZOS)
    n = ph(asset, ('nor_gl',)).convert('RGB').resize((size, size), Image.LANCZOS)
    r = ph(asset, ('rough',)).convert('L').resize((size, size), Image.LANCZOS)
    if sat != 1: c = ImageEnhance.Color(c).enhance(sat)
    if gain != 1: c = Image.fromarray(np.clip(np.asarray(c, np.float32) * gain, 0, 255).astype(np.uint8))
    n = np.asarray(n, np.float32)
    if rot:
        c, r = c.rotate(90), r.rotate(90)
        n = np.rot90(n, 1).copy(); x, y = n[..., 0].copy(), n[..., 1].copy()
        n[..., 0], n[..., 1] = 255 - y, x
    nr = np.dstack([n[..., 0], n[..., 1], np.asarray(r, np.float32)]).astype(np.uint8)
    save(c, f'{group}{idx}_c.webp', q); save(Image.fromarray(nr), f'{group}{idx}_n.webp', q)

GROUND = ['asphalt_02', 'gravel_floor_02', 'grass_ground', 'withered_grass', 'farm_soil', 'red_dirt_mud_01', 'leafy_grass', 'dry_mud_field_001']
STRUCT = [('white_planks_clean', .15, 1, 1.18), ('distressed_painted_planks', .35, 0, 1.25), ('wood_planks_grey', 1, 0, 1.25), ('wood_planks', .9, 0, 1.1),
          ('corrugated_iron_02', .5, 0, 1.5), ('worn_corrugated_iron', .8, 0, 1.0), ('box_profile_metal_sheet', 0, 0, 2.6), ('red_brick_03', 1, 0, 1.05),
          ('grey_roof_01', .8, 0, 1.0), ('concrete_wall_008', .6, 0, 1.15), ('concrete_floor_worn_001', .3, 0, 1.6), ('bark_willow', 1, 0, 1.4), ('brown_leather', 0, 0, 2.2)]

# ---------------------------------------------------------------- plant cards
def sprites(asset, diff, min_area, max_area=1e9, alpha=('alpha',)):
    c = np.asarray(ph(asset, diff, 'png').convert('RGB')); a = np.asarray(ph(asset, alpha, 'png').convert('L'))
    lab, n = ndimage.label(a > 100); out = []
    for i, s in enumerate(ndimage.find_objects(lab)):
        m = lab[s] == i + 1; area = m.sum()
        if min_area < area < max_area:
            out.append(Image.fromarray(np.dstack([c[s], np.where(m, a[s], 0)]).astype(np.uint8), 'RGBA'))
    return out

def shade(im, k, tint=(1, 1, 1)):
    a = np.asarray(im, np.float32).copy()
    for i in range(3): a[..., i] *= k * tint[i]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')

def bleed(im):
    """push edge colour into transparent texels so mips and filtering do not halo"""
    a = np.asarray(im).copy(); m = a[..., 3] > 40
    idx = ndimage.distance_transform_edt(~m, return_distances=False, return_indices=True)
    a[..., :3] = a[..., :3][idx[0], idx[1]]
    return Image.fromarray(a, 'RGBA')

def cluster(rng, leaves, S=512, n=120, size=(.13, .2), tint=(1, 1, 1), twig=(74, 60, 46), pend=0.0):
    im = Image.new('RGBA', (S, S)); d = ImageDraw.Draw(im); tips = []
    def branch(x, y, a, l, w):
        for _ in range(6):
            nx, ny = x + math.cos(a) * l / 6, y - math.sin(a) * l / 6
            d.line([x, y, nx, ny], fill=twig + (255,), width=max(1, int(w))); x, y = nx, ny; a += rng.uniform(-.2, .2) - pend * .06; w *= .9
            tips.append((x, y, a))
            if l > S * .22 and rng.random() < .6: branch(x, y, a + rng.choice([-1, 1]) * rng.uniform(.4, .9), l * rng.uniform(.4, .6), w * .6)
    for a in (1.57, .9, 2.2, .35, 2.8): branch(S / 2, S * .95, a, S * rng.uniform(.55, .8), 5)
    tips = [t for t in tips if 0.04 * S < t[0] < .96 * S and .04 * S < t[1] < .96 * S]
    for i in range(n):
        x, y, a = rng.choice(tips); f = i / n
        lf = rng.choice(leaves); s = S * rng.uniform(*size) / max(lf.size)
        lf = lf.resize((max(2, int(lf.width * s * rng.uniform(.55, 1))), max(2, int(lf.height * s))), Image.LANCZOS)
        lf = shade(lf, .45 + .6 * f + rng.uniform(-.1, .12), tint).rotate(rng.uniform(0, 360), Image.BICUBIC, expand=True)
        im.alpha_composite(lf, (int(np.clip(x + rng.gauss(0, S * .055) - lf.width / 2, 2, S - lf.width - 2)), int(np.clip(y + rng.gauss(0, S * .055) - lf.height / 2, 2, S - lf.height - 2))))
    return im

def tuft(rng, blades, S=512, n=46, h=(.45, .95), spread=.5, tint=(1, 1, 1), heads=None, base=.12):
    im = Image.new('RGBA', (S, S)); H = S - 4
    for i in range(n):
        f = i / n; b = rng.choice(blades); L = S * rng.uniform(*h); k = L / b.height
        b = b.resize((max(4, int(b.width * k * rng.uniform(.35, .6))), int(L)), Image.LANCZOS)
        if rng.random() < .5: b = b.transpose(Image.FLIP_LEFT_RIGHT)
        c = Image.new('RGBA', (int(2 * L) + 8, int(2 * L) + 8)); c.alpha_composite(b, (int(L) - b.width // 2, 2))
        ang = rng.gauss(0, spread * 40); c = shade(c, .5 + .55 * f + rng.uniform(-.08, .1), tint).rotate(ang, Image.BICUBIC)
        x = S / 2 + rng.gauss(0, S * base)
        full = Image.new('RGBA', (S, S)); full.paste(c, (int(x - L - 4), int(H - L - 2))); im.alpha_composite(full)
        if heads and rng.random() < .5:
            r = math.radians(ang); heads(im, x - math.sin(r) * L * .92, H - math.cos(r) * L * .92, r, rng, .6 + .5 * f)
    a = np.asarray(im).copy(); y = np.linspace(1, 0, S)[:, None, None] ** .7
    a[..., :3] = (a[..., :3] * (.42 + .58 * np.clip(y * 1.5, 0, 1))).astype(np.uint8)
    return Image.fromarray(a, 'RGBA')

def wheat_head(im, x, y, r, rng, k):
    d = ImageDraw.Draw(im); r += rng.uniform(-.3, .3)
    ux, uy = -math.sin(r), -math.cos(r); col = tuple(int(c * k) for c in (226, 184, 104))
    for i in range(13):
        px, py = x + ux * i * 4.4, y + uy * i * 4.4; w = 6.5 * math.sin((i + 2) / 15 * math.pi)
        s = -1 if i % 2 else 1; qx, qy = px + uy * s * w * .6, py - ux * s * w * .6
        d.ellipse([qx - 4, qy - 4.5, qx + 4, qy + 4.5], fill=col + (255,))
        d.line([qx, qy, qx + ux * 40 + uy * s * 13, qy + uy * 40 - ux * s * 13], fill=tuple(int(c * 1.05) for c in col) + (205,), width=1)

def corn(rng, blades, S=512, tint=(.8, 1.08, .62)):
    im = Image.new('RGBA', (S, S)); d = ImageDraw.Draw(im)
    d.line([S / 2, S - 2, S / 2 + 4, S * .2], fill=(92, 122, 54, 255), width=11)
    wide = sorted(blades, key=lambda b: -b.width / b.height)[:3]
    for i in range(13):
        f = i / 13; L = S * (.52 - .2 * f) * rng.uniform(.85, 1.1); b = rng.choice(wide)
        b = b.resize((int(S * .13), int(L)), Image.LANCZOS); a = np.asarray(b); H, W = a.shape[:2]
        out = np.zeros((S, S, 4), np.uint8); s = -1 if i % 2 else 1; x, y, th = S / 2, S * (.93 - .66 * f), rng.uniform(.35, .6)
        for j in range(H):
            t = j / H; row = a[H - 1 - j]; x += s * math.sin(th); y -= math.cos(th); th += 2.35 / H * (.5 + t)
            for w in range(W):
                if row[w, 3] > 90:
                    o = (w - W / 2) * (1 if t < .6 else .8); xx, yy = int(x + math.cos(th) * o * s), int(y + math.sin(th) * o)
                    if 1 <= xx < S - 2 and 1 <= yy < S - 2: out[yy:yy + 2, xx:xx + 2] = row[w]; out[yy:yy + 2, xx:xx + 2, 3] = 255
        im.alpha_composite(shade(Image.fromarray(out, 'RGBA'), .6 + .5 * f + rng.uniform(-.08, .08), tint))
    return im

def plants():
    rng = random.Random(7)
    heart = sprites('shrub_03', ('diffuse',), 6000); oval = sprites('searsia_lucida', ('diffuse',), 2600, 9000)
    frond = sprites('jacaranda_tree', ('leaves_diff',), 20000, alpha=('leaves_alpha',))
    g2 = [b for b in sprites('grass_medium_02', ('diffuse',), 1500) if b.height > b.width * 2]
    d2 = [b for b in sprites('grass_medium_02', ('dry_diff',), 1500) if b.height > b.width * 2]
    print('sprites', len(heart), len(oval), len(frond), len(g2), len(d2))
    leaf = Image.new('RGBA', (1024, 1024))
    for i, c in enumerate([cluster(rng, heart, n=430, size=(.065, .105), tint=(.8, .95, .62), pend=.6), cluster(rng, oval, n=520, size=(.055, .095), tint=(.92, .98, .72)),
                           cluster(rng, frond, n=80, size=(.26, .42), tint=(.42, .5, .4), twig=(70, 48, 36)), cluster(rng, heart, n=12, size=(.05, .08), tint=(.9, .75, .5), twig=(98, 86, 74))]):
        leaf.paste(bleed(c), (i % 2 * 512, i // 2 * 512))
    save(leaf, 'leaves.webp', 86, exact=True)
    grass = Image.new('RGBA', (2048, 1024)); wt = (1.22, 1.02, .74)
    cells = [tuft(rng, g2, n=120, tint=(.85, 1, .8)), tuft(rng, g2 + d2, n=110, h=(.35, .9), tint=(1.02, .98, .84)), tuft(rng, d2, n=110, h=(.3, .95), tint=(1.1, 1.0, .82)),
             tuft(rng, d2, n=120, h=(.55, .8), spread=.2, tint=wt, heads=wheat_head, base=.2), tuft(rng, g2, n=130, h=(.5, .8), spread=.22, tint=(.8, 1.02, .86), base=.2), corn(rng, g2),
             cluster(rng, heart, n=260, size=(.07, .11), tint=(.7, .9, .6)), tuft(rng, d2, n=44, h=(.3, .7), spread=1.5, tint=(.9, .86, .78), base=.05)]
    for i, c in enumerate(cells): grass.paste(bleed(c), (i % 4 * 512, i // 4 * 512))
    save(grass, 'grass.webp', 84, exact=True)

# ---------------------------------------------------------------- audio
NPS = 'https://www.nps.gov/nps-audiovideo/legacy/mp3/'
def cut(url, name, start, dur, gain=-14, rate='80k', fade=(.02, .3), filt=''):
    src = fetch(NPS + url, os.path.basename(url))
    af = f'{filt}afade=t=in:d={fade[0]},afade=t=out:st={dur - fade[1]}:d={fade[1]},loudnorm=I={gain}:TP=-1.5:LRA=20'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(start), '-t', str(dur), '-i', src, '-ac', '1', '-ar', '44100', '-af', af, '-b:a', rate, os.path.join(AUD, name + '.mp3')], check=True)
    print(name, os.path.getsize(os.path.join(AUD, name + '.mp3')) // 1024, 'KB')

def audio():
    T, Y = 'nri/avElement/nri-Thunder.mp3', 'imr/avElement/yell-Thunderandbirds140704.mp3'
    cut(T, 'thunder_near', 2.6, 24, fade=(.01, 6)); cut(T, 'thunder_mid', 11.4, 26, fade=(.05, 8))
    cut(Y, 'thunder_far1', 9, 30, fade=(1, 8), filt='lowpass=f=900,'); cut(Y, 'thunder_far2', 145, 26, fade=(1, 7), filt='lowpass=f=700,')
    cut('nri/avElement/nri-RainDEPO.mp3', 'rain', .1, 4.7, -18, '96k', (.005, .005))
    W = 'imr/avElement/yell-'
    cut(W + '040201LowerGeyserBasinWindInTreesBinaural01011.mp3', 'wind_trees', 96, 26, -18, '72k', (.005, .005))
    cut(W + 'YELLCabinSoundsWind20160912T032.mp3', 'wind_cabin', 2, 22, -18, '64k', (.005, .005))
    cut(W + '050101NorrisGeyserBasinPorcelainBasinOverlookingHurricaneVentBinaural0101.mp3', 'roar', 4, 20, -16, '80k', (.005, .005))
    cut(W + 'YELLWEME20150425ms.mp3', 'meadowlark', 1.2, 22.6, -20, '64k'); cut('nri/avElement/nri-Cricket.mp3', 'crickets', 2, 16, -22, '64k', (.005, .005))
    # timber splitting -> cracks and snaps: eight one-second slots
    def pcm(u):
        r = subprocess.run(['ffmpeg', '-v', 'error', '-i', fetch(NPS + W + u, u), '-ac', '1', '-ar', '44100', '-f', 'f32le', '-'], capture_output=True).stdout
        return np.frombuffer(r, np.float32)
    out = []
    for u, n in (('YELLChopKindling20160913T0011.mp3', 5), ('YELLSplitLogs20160913T002.mp3', 3)):
        x = pcm(u); e = ndimage.uniform_filter1d(np.abs(x), 400); peaks = []
        while len(peaks) < n:
            i = int(np.argmax(e)); peaks.append(i); e[max(0, i - 44100):i + 44100] = 0
        for i in sorted(peaks):
            s = x[max(0, i - 900):][:44100].copy(); s /= np.abs(s).max(); s *= np.exp(-np.maximum(0, np.arange(len(s)) / 44100 - .35) * 7); out.append(np.pad(s * .8, (0, 44100 - len(s))))
    p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '44100', '-ac', '1', '-i', '-', '-b:a', '96k', os.path.join(AUD, 'cracks.mp3')], input=np.concatenate(out).astype(np.float32).tobytes(), check=True)

if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[2] == 'plants': plants(); sys.exit()
    for i, a in enumerate(GROUND): surface(i, 'g', a, 1024, q=78)
    for i, (a, sat, rot, gain) in enumerate(STRUCT): surface(i, 's', a, 512, sat, rot, gain)
    plants(); audio()
