"""Pictures the apartment needs: Lauren's prints, the rug, the city outside. python pictures.py <work dir with pht/ and hdri/>"""
import sys, os, numpy as np
from PIL import Image, ImageFilter, ImageDraw
sys.path.insert(0, sys.argv[1]); os.chdir(sys.argv[1]); rng = np.random.default_rng(9)
def noise2(h, w, scales, amps):
    o = np.zeros((h, w))
    for s, a in zip(scales, amps): o += a * np.asarray(Image.fromarray(rng.random((max(2, h // s), max(2, w // s))).astype(np.float32)).resize((w, h), Image.BICUBIC))
    return o
def rug():
    # hand-knotted wool, cream with an uneven charcoal lattice and a rust line
    W, H = 2048, 1460; y, x = np.mgrid[0:H, 0:W].astype(np.float32); wob = (noise2(H, W, (90, 30), (1, .35)) - .67) * 26
    X = x + wob; Y = y + (noise2(H, W, (110, 34), (1, .3)) - .65) * 26; P = 292.
    def line(a, w): d = np.abs((a % P) - P / 2); return np.clip((w - d) / 3.5 + .5, 0, 1)
    L = np.maximum(line(X + Y, 6.5), line(X - Y + 60, 6.5)); L2 = np.maximum(line(X + Y + 46, 2.6), line(X - Y + 106, 2.6))
    pile = noise2(H, W, (3, 9, 60, 300), (.10, .10, .10, .12)); base = np.array([.78, .72, .62]) * (.80 + pile[..., None])
    ink = np.array([.12, .105, .10]); rust = np.array([.50, .20, .10]); br = np.clip(noise2(H, W, (4, 14), (.6, .6)) + .25, 0, 1)
    c = base * (1 - (L * br)[..., None]) + ink * (L * br)[..., None]; c = c * (1 - .8 * (L2 * br)[..., None]) + rust * .8 * (L2 * br)[..., None]
    edge = np.minimum.reduce([x, y, W - x, H - y]); bd = ((edge > 44) & (edge < 60)) | ((edge > 72) & (edge < 78)); c[bd] = c[bd] * .25 + ink * .75
    Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).save('pht/rug_wool_diff.jpg', quality=92)
    h = pile * 3 + L * .5; gy, gx = np.gradient(h * 9); n = np.stack([-gx, gy, np.ones_like(gx)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); Image.fromarray(((n * .5 + .5) * 255).astype(np.uint8)).save('pht/rug_wool_nor.jpg', quality=90)
def bw(a, gamma=1.1, con=1.25, grain=.035, tone=(1.0, .985, .95), filt=(.45, .4, .15)):
    g = a @ np.array(filt); g = (g - np.percentile(g, 1)) / (np.percentile(g, 99.5) - np.percentile(g, 1)); g = np.clip(g, 0, 1) ** gamma; g = np.clip(.5 + (g - .5) * con, 0, 1); g = .03 + .9 * g
    g += rng.normal(0, grain, g.shape) * (1 - np.abs(g - .5)); return np.clip(g[..., None] * np.array(tone), 0, 1)
def mount(img, w, h, m, paper=(.93, .915, .88)):
    o = np.ones((h, w, 3)) * np.array(paper); im = np.asarray(Image.fromarray((img * 255).astype(np.uint8)).resize((w - 2 * m, h - 2 * m), Image.LANCZOS)) / 255.; o[m:h - m, m:w - m] = im; o[m - 2:m, m - 2:w - m + 2] *= .8; o[m - 2:h - m + 2, m - 2:m] *= .85; return Image.fromarray((o * 255).astype(np.uint8))
def prints():
    from photos import pano, view
    os.makedirs('img', exist_ok=True)
    a = view(pano('durban_pier_dawn'), 296, 3, 74, 1800, 1200); mount(bw(a, 1.25, 1.35, filt=(.7, .3, 0)), 1536, 1024, 96).save('img/print_big.webp', quality=88)
    mount(bw(view(pano('venetian_crossroads'), 5, 14, 52, 750, 1000), 1.1), 576, 768, 60).save('img/print_a.webp', quality=86); mount(bw(view(pano('stone_alley_03'), -20, 10, 50, 750, 1000), 1.15), 576, 768, 60).save('img/print_b.webp', quality=86)
def city():
    """Night skyline seen from the ninth floor: layered blocks, lit windows, haze, rain-soft."""
    W, H = 2048, 1024; hz = int(H * .56); y = np.linspace(0, 1, H)[:, None]; sky = np.zeros((H, W, 3)); t = np.clip(y / .56, 0, 1)
    sky[:] = (np.array([.020, .030, .058]) * (1 - t) + np.array([.115, .095, .105]) * t ** 2.4)[:, None, :].reshape(H, 1, 3); cl = noise2(H, W, (220, 80, 30), (.5, .3, .15)); sky *= (.72 + .6 * cl)[..., None]
    img = sky
    for layer in range(5):
        d = 1 - layer / 5; bw_ = 34 + layer * 26; x = -20; tone = np.array([.050, .055, .080]) * (d * 1.15 + .12)
        while x < W:
            w = int(bw_ * rng.uniform(.6, 1.7)); h = int((rng.uniform(.25, 1) ** 1.8 * 300 + 36) * (.95 - .10 * layer)); top = hz + 14 + layer * 62 - h; x0, x1 = max(0, x), min(W, x + w)
            if x1 > x0:
                img[max(0, top):, x0:x1] = tone * rng.uniform(.75, 1.2)
                ww, wh = 3 + layer, 4 + layer; gx, gy = ww + 2 + layer, wh + 4 + layer; lit = rng.uniform(.06, .34); office = rng.random() < .3
                for wy in range(top + 6, H, gy):
                    rowon = rng.random() < .35 if office else True
                    for wx in range(x + 4, x + w - ww - 2, gx):
                        if rng.random() < (lit * (1.9 if office and rowon else .1 if office else 1)):
                            c = np.array([1, .70, .38]) if rng.random() < .72 else np.array([.75, .86, 1]) if office or rng.random() < .5 else np.array([1, .86, .66]); a0, a1 = max(0, wx), min(W, wx + ww)
                            if a1 > a0: img[wy:wy + wh, a0:a1] = c * rng.uniform(.22, 1.15) * (.55 + .12 * layer)
                if rng.random() < .10 and layer < 3 and 0 < x + w // 2 < W - 3: img[top - 26:top, x + w // 2:x + w // 2 + 2] = tone; img[top - 28:top - 24, x + w // 2 - 1:x + w // 2 + 3] = (1.2, .10, .06)
            x += w + int(rng.uniform(-2, 16))
        img = img * .90 + np.array([.10, .082, .082]) * .10 * (1 if layer < 4 else .3)
    for _ in range(150):   # street glow
        cx, cy, r = rng.integers(0, W), rng.integers(int(H * .82), H), rng.integers(2, 5); img[cy - r:cy + r, max(0, cx - r):cx + r] = np.array([1.2, .62, .24]) if rng.random() < .7 else np.array([1.2, .16, .08]) if rng.random() < .5 else np.array([1, .95, .9])
    e = np.clip(img, 0, 1.6) / 1.6; chans = [Image.fromarray(e[..., i].astype(np.float32)) for i in range(3)]
    def bl(r): return np.stack([np.asarray(c.filter(ImageFilter.GaussianBlur(r))) if False else np.asarray(Image.fromarray((np.asarray(c) * 65535).astype(np.int32)).convert('F')) for c in chans], -1)
    from numpy.fft import rfft2, irfft2
    def g(im, s): fy = np.fft.fftfreq(H)[:, None]; fx = np.fft.rfftfreq(W)[None]; k = np.exp(-2 * np.pi ** 2 * s * s * (fx * fx + fy * fy)); return np.stack([irfft2(rfft2(im[..., i]) * k, s=(H, W)) for i in range(3)], -1)
    o = g(e, 1.1) * .82 + g(e, 7) * .55 + g(e, 34) * .5; Image.fromarray((np.clip(o, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save('img/city.webp', quality=88)
rug(); prints(); city()
