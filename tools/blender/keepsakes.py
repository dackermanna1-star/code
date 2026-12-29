"""The small framed photographs. Takes two green-screen stills of the characters and sets them in real places.
python keepsakes.py wedding.png parents.png hdri_dir out_dir"""
import sys, os, numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(__file__)); from photos import view
wed, par, hd, out = sys.argv[1:5]; Image.MAX_IMAGE_PIXELS = None; r = np.random.default_rng(4)
def pan(k): m = Image.open(f'{hd}/{k}.jpg').convert('RGB'); m.thumbnail((8192, 4096)); return np.asarray(m).astype(np.float32) / 255
def cut(f): a = np.asarray(Image.open(f).convert('RGB')).astype(np.float32) / 255; g = a[..., 1] - np.maximum(a[..., 0], a[..., 2]); m = 1 - np.clip((g - .03) / .09, 0, 1); m = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.8))).astype(np.float32) / 255; a = a.copy(); a[..., 1] = np.minimum(a[..., 1], np.maximum(a[..., 0], a[..., 2])); return a, m[..., None]
def blur(a, s): return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(s))).astype(np.float32) / 255
def save(a, n, box, size): Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).crop(box).resize(size, Image.LANCZOS).save(f'{out}/{n}.webp', quality=88); print(n, size)
a, m = cut(wed); H, W = m.shape[:2]; bg = blur(view(pan('venetian_crossroads'), 40, 6, 46, W, H), 7); c = a * m + bg * (1 - m); g = (c @ np.array([.36, .52, .12]))[..., None]; g = np.clip((g - .06) * 1.10, 0, 1) ** 1.05; g = g + r.normal(0, .020, g.shape); y, x = np.mgrid[0:H, 0:W]; g *= 1 - .30 * (((x - W / 2) / W) ** 2 + ((y - H / 2) / H) ** 2)[..., None] * 2; save(g * np.array([1., .985, .95]), 'wedding', (0, 0, 900, 1100), (512, 626))
a, m = cut(par); bg = blur(view(pan('palermo_sidewalk'), 200, 4, 50, W, H), 5); c = blur(a * m + bg * (1 - m), 1.6); g = c @ np.array([.4, .45, .15]); c = c * .45 + g[..., None] * .55; c = c * np.array([1.02, .93, .78]) * .86 + np.array([.10, .075, .05]) + r.normal(0, .015, c.shape); save(c, 'parents', (90, 100, 810, 980), (384, 469))
v = view(pan('san_giuseppe_bridge'), 100, 5, 52, 700, 900); g = v @ np.array([.3, .59, .11]); save((v * .5 + g[..., None] * .5) * .95 + .02, 'bridge', (0, 0, 700, 900), (420, 540))
