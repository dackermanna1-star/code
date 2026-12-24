"""Shared helpers for generated art: noise, ageing, atlas packing, text."""
import os, json, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops, ImageEnhance
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..')
RAW = os.path.join(ROOT, 'raw'); OUT = os.path.join(ROOT, 'web', 'assets', 'tex'); BUILD = os.path.join(RAW, 'build')
os.makedirs(OUT, exist_ok=True); os.makedirs(BUILD, exist_ok=True)

_f = {}
def F(name, size):
    k = (name, int(size))
    if k not in _f: _f[k] = ImageFont.truetype(f'{RAW}/fonts/{name}.ttf', int(size))
    return _f[k]

def noise(h, w, beta=2.0, seed=0, lo=0):
    """Tileable 1/f^beta noise, normalised 0..1"""
    r = np.random.default_rng(seed); f = np.fft.rfft2(r.standard_normal((h, w)))
    fy = np.fft.fftfreq(h)[:, None] * h; fx = np.fft.rfftfreq(w)[None, :] * w
    d = np.sqrt(fx*fx + fy*fy); d[0, 0] = 1; a = d ** (-beta/2); a[0, 0] = 0
    if lo: a = a * (d >= lo)
    n = np.fft.irfft2(f*a, s=(h, w)); n = (n - n.mean()) / (n.std() + 1e-9)
    return np.clip(n*0.18 + 0.5, 0, 1)
def smooth(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def arr(im): return np.asarray(im.convert('RGB'), np.float32)/255
def img(a): return Image.fromarray((np.clip(a, 0, 1)*255+.5).astype(np.uint8))

def fit(d, box, txt, font, fill, align='mm', stroke=0, sfill=None, maxsize=400, spacing=0.95):
    """Draw text (may contain newlines) as large as fits in box."""
    x0, y0, x1, y1 = box; W, H = x1-x0, y1-y0; lo, hi = 4, maxsize; lines = txt.split('\n')
    def meas(s):
        f = F(font, s); w = max(d.textlength(l, font=f) for l in lines); a, de = f.getmetrics(); return w + 2*stroke, (a+de)*spacing*len(lines) + 2*stroke
    while lo < hi:
        m = (lo+hi+1)//2; w, h = meas(m)
        if w <= W and h <= H*1.18: lo = m
        else: hi = m-1
    f = F(font, lo); a, de = f.getmetrics(); lh = (a+de)*spacing; ty = (y0+y1)/2 - lh*(len(lines)-1)/2
    for i, l in enumerate(lines):
        X = {'l': x0, 'm': (x0+x1)/2, 'r': x1}[align[0]]
        d.text((X, ty+i*lh), l, font=f, fill=fill, anchor=align[0]+'m', stroke_width=stroke, stroke_fill=sfill)
    return lo

def grad(w, h, c0, c1, horiz=False):
    t = np.linspace(0, 1, w if horiz else h, dtype=np.float32); c0, c1 = np.array(c0, np.float32)/255, np.array(c1, np.float32)/255
    g = c0[None]*(1-t[:, None]) + c1[None]*t[:, None]
    return img(np.broadcast_to(g[None] if horiz else g[:, None], (h, w, 3)))
def burst(d, cx, cy, r0, r1, n, fill, rot=0):
    d.polygon([(cx+math.cos(rot+i*math.pi/n)*(r1 if i % 2 == 0 else r0), cy+math.sin(rot+i*math.pi/n)*(r1 if i % 2 == 0 else r0)) for i in range(2*n)], fill=fill)

def age(im, fade=.25, grime=.3, scratch=.2, seed=0, warm=.5, edge=.3):
    """Sun-fade, yellowing, dirt blotches, edge wear, scuffs."""
    a = arr(im); h, w = a.shape[:2]; r = np.random.default_rng(seed)
    g = a.mean(2, keepdims=True); a = a*(1-fade*.55) + (g*.55+.36)*fade*.55
    a = a * (1 - warm*.16*np.array([0, .12, .42], np.float32))
    n = noise(h, w, 2.2, seed); n2 = noise(h, w, 1.1, seed+1)
    dirt = smooth(.52, .86, n*.7+n2*.3)*grime
    yy, xx = np.mgrid[0:h, 0:w]; e = np.minimum(np.minimum(xx, w-1-xx)/w, np.minimum(yy, h-1-yy)/h)
    dirt = np.maximum(dirt, smooth(.09, 0, e + n2*.05)*edge)
    a = a*(1-dirt[..., None]) + a*np.array([.42, .36, .27])*dirt[..., None]
    s = Image.new('L', (w, h)); d = ImageDraw.Draw(s)
    for _ in range(int(scratch*60)):
        x, y = r.uniform(0, w), r.uniform(0, h); t = r.normal(0, .5) if r.random() < .5 else r.uniform(0, 6.3); L = r.exponential(.08)*w
        d.line((x, y, x+math.cos(t)*L, y+math.sin(t)*L), fill=int(r.uniform(30, 150)), width=1)
    s = np.asarray(s, np.float32)[..., None]/255*scratch; a = a*(1-s)+s*(.75 if a.mean() < .5 else .5)
    return img(a)

class Atlas:
    """Skyline-ish shelf packer with bleed; stores uv rects (u0,v0,u1,v1), v up."""
    def __init__(s, name, w, h, pad=6): s.name, s.w, s.h, s.pad, s.items = name, w, h, pad, []
    def add(s, key, im, em=None): s.items.append((key, im, em))
    def save(s, alpha=False, q=88):
        A = Image.new('RGBA' if alpha else 'RGB', (s.w, s.h), (0, 0, 0, 0) if alpha else (90, 88, 84)); rects = {}
        x = y = s.pad; row = 0
        for key, im, _ in sorted(s.items, key=lambda t: (-t[1].size[1], -t[1].size[0])):
            w, h = im.size
            if x+w+s.pad > s.w: x = s.pad; y += row+2*s.pad; row = 0
            if y+h+s.pad > s.h: raise SystemExit(f'atlas {s.name} full at {key} y={y}')
            im = im.convert(A.mode); p = s.pad
            b = np.pad(np.asarray(im), ((p, p), (p, p), (0, 0)), 'edge')
            A.paste(Image.fromarray(b), (x-p, y-p)); rects[key] = [x/s.w, 1-(y+h)/s.h, (x+w)/s.w, 1-y/s.h, w/h]
            x += w+2*p; row = max(row, h)
        p = f'{OUT}/{s.name}.webp'; A.save(p, quality=q, method=4)
        json.dump(rects, open(f'{BUILD}/{s.name}.json', 'w')); print(s.name, len(rects), 'used', round((y+row)/s.h, 2), os.path.getsize(p)//1024, 'KB')
        return A
