"""Shared helpers for making period-correct images: small palettised GIFs and over-compressed JPEGs.

    from lib import *           (run from anywhere:  python3 tools/assets/<your script>.py)

    img = photo(870, 400, 300)                     # CC0 photo by picsum id, cropped → PIL RGB image
    img = digicam(img, stamp="7 14 '03", flash=.3) # soft, noisy, cheap 2-megapixel look, optional orange date stamp
    jpg(img, 'assets/sites/lisa/beach.jpg', q=42)
    gif([frame, ...], 'assets/sites/lisa/x.gif', ms=120, colors=32, transparent=True)   # RGBA or RGB frames, animated if > 1
    px(["..XX..", ...], {'X':'#f00'}, scale=3)     # pixel art from strings ('.' or ' ' = transparent)
    text("Hello", 'Comic Sans MS', 24, '#f0f', outline='#fff', glow='#ff0', shadow='#000', bold=True)  # → RGBA image
"""
import os, io, math, random, urllib.request
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance, ImageChops, ImageOps
import numpy as np
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
CACHE = os.environ.get('PHOTO_CACHE', '/tmp/claude-0/s/509893831527/scratchpad/photos/full')
KODAK = os.path.join(os.path.dirname(CACHE), 'kodak')
FD = '/usr/local/share/fonts/test2004/'
FONTS = {'Arial': 'Arial.TTF', 'Arial Bold': 'Arialbd.TTF', 'Arial Black': 'AriBlk.TTF', 'Comic Sans MS': 'Comic.TTF', 'Comic Sans MS Bold': 'Comicbd.TTF', 'Courier New': 'cour.ttf', 'Courier New Bold': 'courbd.ttf', 'Georgia': 'Georgia.TTF', 'Georgia Bold': 'Georgiab.TTF', 'Georgia Italic': 'Georgiai.TTF', 'Impact': 'Impact.TTF', 'Times New Roman': 'Times.TTF', 'Times New Roman Bold': 'Timesbd.TTF', 'Times New Roman Italic': 'Timesi.TTF', 'Trebuchet MS': 'trebuc.ttf', 'Trebuchet MS Bold': 'trebucbd.ttf', 'Verdana': 'Verdana.TTF', 'Verdana Bold': 'Verdanab.TTF', 'Tahoma': 'tahoma.ttf', 'Tahoma Bold': 'tahomabd.ttf', 'Webdings': 'Webdings.TTF'}
def font(name, size):
    f = FONTS.get(name) or FONTS.get(name.replace(' Bold', ''), 'Arial.TTF')
    for c in (f, f.lower(), f.capitalize(), f.upper()):
        if os.path.exists(FD + c): return ImageFont.truetype(FD + c, size)
    for c in os.listdir(FD):
        if c.lower() == f.lower(): return ImageFont.truetype(FD + c, size)
    return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', size)
def out(p):
    p = p if os.path.isabs(p) else os.path.join(ROOT, p); os.makedirs(os.path.dirname(p), exist_ok=True); return p
def rgb(c): return tuple(int(c.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)) if len(c.lstrip('#')) == 6 else tuple(int(x * 2, 16) for x in c.lstrip('#'))
def fetch(i, w=1280):
    os.makedirs(CACHE, exist_ok=True); f = f'{CACHE}/{i}_{w}.jpg'
    if not os.path.exists(f):
        r = urllib.request.Request(f'https://picsum.photos/id/{i}/{w}/{w*3//4}', headers={'User-Agent': 'generic-client/1.0'}); open(f, 'wb').write(urllib.request.urlopen(r, timeout=40).read())
    return Image.open(f).convert('RGB')
def crop(im, w, h, cx=.5, cy=.5, zoom=1):
    k = max(w / im.width, h / im.height) * zoom; im = im.resize((max(w, round(im.width * k)), max(h, round(im.height * k))), Image.LANCZOS)
    x = round((im.width - w) * cx); y = round((im.height - h) * cy); return im.crop((x, y, x + w, y + h))
def photo(i, w=400, h=300, cx=.5, cy=.5, zoom=1):
    return crop(Image.open(f'{KODAK}/{int(i[1:]):02d}.png').convert('RGB') if isinstance(i, str) and i[0] == 'k' else fetch(i), w, h, cx, cy, zoom)
def noise(im, amt=7, seed=1):
    a = np.asarray(im).astype(np.float32); r = np.random.default_rng(seed); n = r.normal(0, amt, a.shape[:2] + (1,)) * .7 + r.normal(0, amt, a.shape) * .5; return Image.fromarray(np.clip(a + n, 0, 255).astype(np.uint8))
def stampit(im, s, col=(255, 150, 40), size=None):
    size = size or max(10, im.height // 18); f = font('Courier New Bold', size); d = ImageDraw.Draw(im); w = d.textlength(s, font=f); x, y = im.width - w - size * .8, im.height - size * 1.8
    g = Image.new('RGB', im.size); ImageDraw.Draw(g).text((x, y), s, font=f, fill=(160, 50, 0)); im = ImageChops.screen(im, g.filter(ImageFilter.GaussianBlur(1.6))); ImageDraw.Draw(im).text((x, y), s, font=f, fill=col); return im
def digicam(im, stamp=None, flash=0, sat=1.08, con=1.06, grain=6, warm=0, soft=.5, dark=1, sepia=False, seed=1):
    w, h = im.size; im = im.resize((int(w * (1 - soft * .35)), int(h * (1 - soft * .35))), Image.BILINEAR).resize((w, h), Image.BICUBIC)
    im = ImageEnhance.Color(im).enhance(sat); im = ImageEnhance.Contrast(im).enhance(con); im = ImageEnhance.Brightness(im).enhance(dark)
    if sepia: g = ImageOps.grayscale(im); im = ImageOps.colorize(g, '#1d1208', '#f6e7c8', '#a8875a')
    a = np.asarray(im).astype(np.float32)
    if flash:
        y, x = np.mgrid[0:h, 0:w]; d = np.hypot((x - w / 2) / w, (y - h * .45) / h); a = a * (1 - flash * .55 + flash * 1.3 * np.exp(-(d * 2.3) ** 2))[..., None]
    if warm: a[..., 0] += 14 * warm; a[..., 2] -= 16 * warm
    im = noise(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), grain, seed)
    im = im.filter(ImageFilter.UnsharpMask(1.2, 90, 2)); return stampit(im, stamp) if stamp else im
def jpg(im, path, q=45): im.convert('RGB').save(out(path), 'JPEG', quality=q, subsampling=2, optimize=True); return path
def gif(frames, path, ms=120, colors=64, transparent=True, dither=False, loop=0):
    """RGBA frames get 1-bit transparency (alpha < 128 = clear)."""
    frames = frames if isinstance(frames, (list, tuple)) else [frames]; fr = []
    has = transparent and any(f.mode == 'RGBA' and np.asarray(f)[..., 3].min() < 128 for f in frames)
    sheet = Image.new('RGB', (frames[0].width, frames[0].height * len(frames)))
    for i, f in enumerate(frames): sheet.paste(f.convert('RGBA').convert('RGB') if f.mode != 'RGBA' else Image.alpha_composite(Image.new('RGBA', f.size, (255, 255, 255, 255)), Image.merge('RGBA', (*f.split()[:3], f.split()[3].point(lambda v: 255 if v >= 128 else 0)))).convert('RGB'), (0, i * f.height))
    pal = sheet.quantize(min(255, colors), method=Image.MEDIANCUT if colors > 8 else Image.MAXCOVERAGE, dither=0)
    for i, f in enumerate(frames):
        q = sheet.crop((0, i * f.height, f.width, (i + 1) * f.height)).quantize(palette=pal, dither=Image.FLOYDSTEINBERG if dither else 0)
        if has:
            a = np.asarray(q).copy(); m = np.asarray(f.convert('RGBA'))[..., 3] < 128; a[m] = 255; q2 = Image.fromarray(a, 'P'); p = (pal.getpalette() or [])[:768]; p += [0] * (768 - len(p)); q2.putpalette(p); q = q2
        fr.append(q)
    kw = dict(transparency=255, disposal=2) if has else {}
    if len(fr) > 1: fr[0].save(out(path), save_all=True, append_images=fr[1:], duration=ms, loop=loop, optimize=False, **kw)
    else: fr[0].save(out(path), **({'transparency': 255} if has else {}))
    return path
def px(rows, pal, scale=1):
    w = max(map(len, rows)); im = Image.new('RGBA', (w, len(rows)), (0, 0, 0, 0))
    for y, r in enumerate(rows):
        for x, c in enumerate(r):
            if c in pal: im.putpixel((x, y), rgb(pal[c]) + (255,))
    return im.resize((w * scale, len(rows) * scale), Image.NEAREST)
def text(s, fname='Verdana', size=14, color='#000', outline=None, glow=None, shadow=None, pad=4, ow=1, aa=True, gradient=None, arc=0):
    f = font(fname, size); l, t, r, b = f.getbbox(s); W, H = r - l + pad * 2 + ow * 2, b - t + pad * 2 + ow * 2; m = Image.new('L', (W, H)); d = ImageDraw.Draw(m); d.fontmode = 'L' if aa else '1'; d.text((pad + ow - l, pad + ow - t), s, font=f, fill=255)
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    lay = lambda c, mask: im.alpha_composite(Image.merge('RGBA', (*Image.new('RGB', (W, H), rgb(c)).split(), mask)))
    if glow: lay(glow, m.filter(ImageFilter.GaussianBlur(pad * .6)).point(lambda v: min(255, v * 3)))
    if shadow: lay(shadow, ImageChops.offset(m, 2, 2))
    if outline:
        o = Image.new('L', (W, H)); od = ImageDraw.Draw(o)
        for dx in range(-ow, ow + 1):
            for dy in range(-ow, ow + 1): od.text((pad + ow - l + dx, pad + ow - t + dy), s, font=f, fill=255)
        lay(outline, o)
    if gradient:
        g = np.zeros((H, W, 3), np.uint8); c = [np.array(rgb(x)) for x in gradient]
        for y in range(H): k = y / max(1, H - 1) * (len(c) - 1); i = min(len(c) - 2, int(k)); g[y] = c[i] + (c[i + 1] - c[i]) * (k - i)
        im.alpha_composite(Image.merge('RGBA', (*Image.fromarray(g).split(), m)))
    else: lay(color, m)
    return im
def canvas(w, h, c=None, k=1): return Image.new('RGBA', (w * k, h * k), (rgb(c) + (255,)) if c else (0, 0, 0, 0))
def down(im, k): return im.resize((im.width // k, im.height // k), Image.LANCZOS)
def put(base, im, x, y):
    """alpha-paste (x,y may be 'c' to centre)"""
    x = (base.width - im.width) // 2 if x == 'c' else x; y = (base.height - im.height) // 2 if y == 'c' else y; l = Image.new('RGBA', base.size, (0, 0, 0, 0)); l.paste(im, (int(x), int(y))); base.alpha_composite(l); return base
def bevel(im, n=1, hi='#ffffff', lo='#606060'):
    d = ImageDraw.Draw(im); w, h = im.size
    for i in range(n): d.line([(i, h - 1 - i), (i, i), (w - 1 - i, i)], fill=rgb(hi) + (255,)); d.line([(w - 1 - i, i), (w - 1 - i, h - 1 - i), (i, h - 1 - i)], fill=rgb(lo) + (255,))
    return im
def vgrad(w, h, *cs):
    g = np.zeros((h, w, 3), np.uint8); c = [np.array(rgb(x)) for x in cs]
    for y in range(h): k = y / max(1, h - 1) * (len(c) - 1); i = min(len(c) - 2, int(k)); g[y] = c[i] + (c[i + 1] - c[i]) * (k - i)
    return Image.fromarray(g).convert('RGBA')
def fbm(w, h, scale=64, oct=5, seed=1, tile=True):
    r = np.random.default_rng(seed); o = np.zeros((h, w)); amp = 1; tot = 0; s = scale
    for _ in range(oct):
        gw, gh = max(1, round(w / s)), max(1, round(h / s)); g = r.random((gh, gw)); x = np.arange(w) * gw / w; y = np.arange(h) * gh / h; xi, yi = x.astype(int), y.astype(int); fx, fy = x - xi, y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy)
        a = g[yi % gh][:, xi % gw]; b = g[yi % gh][:, (xi + 1) % gw]; c = g[(yi + 1) % gh][:, xi % gw]; d = g[(yi + 1) % gh][:, (xi + 1) % gw]; o += amp * ((a * (1 - fx) + b * fx) * (1 - fy)[:, None] + (c * (1 - fx) + d * fx) * fy[:, None]); tot += amp; amp *= .5; s = max(1, s / 2)
    return o / tot
def ramp(n, *cs):
    c = np.array([rgb(x) for x in cs], float); k = np.clip(n, 0, 1) * (len(c) - 1); i = np.minimum(k.astype(int), len(c) - 2); f = (k - i)[..., None]; return Image.fromarray((c[i] * (1 - f) + c[i + 1] * f).astype(np.uint8))
