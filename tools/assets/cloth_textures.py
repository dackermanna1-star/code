"""Re-colours MakeHuman clothing textures: tints, plaids, denim, scrubs, dirt."""
from PIL import Image, ImageFilter, ImageDraw
import numpy as np, os, random


def _noise(w, h, octaves=5, seed=1):
    r = np.random.default_rng(seed); out = np.zeros((h, w)); amp = 1; tot = 0
    for o in range(octaves):
        n = 4 * 2 ** o
        im = Image.fromarray((r.random((n, n)) * 255).astype('uint8')).resize((w, h), Image.BICUBIC)
        out += np.asarray(im) / 255 * amp; tot += amp; amp *= .55
    return out / tot


def _plaid(w, h, cols, scale):
    a, b, c = [np.array(x, float) / 255 for x in cols]
    u = (np.arange(w) / w * scale) % 1; v = (np.arange(h) / h * scale) % 1
    def band(t):
        m = np.zeros_like(t); m[(t > .05) & (t < .42)] = 1; return m
    def thin(t): return ((t > .68) & (t < .72) | (t > .78) & (t < .80)).astype(float)
    U, V = np.meshgrid(u, v)
    k = (band(U) + band(V)) / 2; img = a * (1 - k[..., None]) + b * k[..., None]
    t = np.clip(thin(U) * .6 + thin(V) * .6, 0, 1)[..., None]; img = img * (1 - t) + c * t
    twill = .93 + .07 * (((np.add.outer(np.arange(h), np.arange(w))) % 6) < 3)
    return img * twill[..., None]


def make_texture(src, dst, group, o, size):
    im = Image.open(src) if src else Image.new('RGBA', (512, 512), (128, 128, 128, 255))
    im = im.convert('RGBA')
    if max(im.size) > size: im.thumbnail((size, size), Image.LANCZOS)
    a = np.asarray(im).astype(float) / 255; rgb, al = a[..., :3], a[..., 3:]
    h, w = al.shape[:2]; lum = rgb @ [.3, .59, .11]
    vis = al[..., 0] > .1
    if o.get('uv'):   # average only over texels the garment really uses
        mk = Image.new('L', (w, h), 0); dr = ImageDraw.Draw(mk)
        for p in o['uv']: dr.polygon([(u * w, (1 - v) * h) for u, v in p], fill=255)
        mk = np.asarray(mk) > 0
        if (mk & vis).any(): vis = mk & vis
    mean = max(lum[vis].mean() if vis.any() else .5, .02)
    seed = sum(map(ord, os.path.basename(dst)))
    if 'plaid' in o:
        sh = np.clip(.55 + .5 * lum / mean, .35, 1.25)[..., None]; rgb = _plaid(w, h, o['plaid'], o.get('scale', 14)) * sh * .95
    elif 'color' in o:
        c = np.array(o['color'], float) / 255; k = o.get('keep', .85); d = lum / mean
        rgb = c * np.clip(1 + (d - 1) * k, .2, 2.2)[..., None]
    if 'gray' in o: rgb = rgb * (1 - o['gray']) + (np.clip(lum / mean * .55, 0, 1))[..., None] * np.array([.93, .94, .97]) * o['gray']
    if 'mul' in o: rgb = rgb * np.array(o['mul'])
    if group == 'cloth':
        n = _noise(w, h, 6, seed); rgb = rgb * (1 - o.get('dirt', .22) * np.clip(n * 1.6 - .45, 0, 1))[..., None]
        if o.get('denim'):
            r = np.random.default_rng(seed); g = np.asarray(Image.fromarray((r.random((h, w)) * 255).astype('uint8')).filter(ImageFilter.BoxBlur(1))) / 255
            rgb = rgb * (.8 + .4 * g[..., None]) + np.clip(n - .55, 0, 1)[..., None] * .22
    if group == 'skin':
        n = _noise(w, h, 7, seed)[..., None]; rgb = rgb * (.93 + .14 * n)
        if 'pale' in o: rgb = rgb * (1 - o['pale']) + (rgb @ [.3, .59, .11])[..., None] * np.array([.86, .93, .96]) * o['pale']
    out = np.concatenate([np.clip(rgb, 0, 1), al], -1)
    im = Image.fromarray((out * 255).astype('uint8'))
    if group in ('skin', 'cloth', 'mouth'): im = im.convert('RGB')
    im.save(dst); return dst
