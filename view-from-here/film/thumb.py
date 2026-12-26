"""The thumbnail, part 2: the Sun, the sky and the lettering. usage: KEY=1.25 thumb.py SCENE.png OUT.jpg 1330,470,520"""
import os, sys; os.environ["OPENCV_IO_ENABLE_OPENEXR"] = "1"
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont
fg, out = sys.argv[1:3]; W, H = 1920, 1080; CX, CY, RAD = [float(x) for x in (sys.argv[3].split(",") if len(sys.argv) > 3 else (1318, 520, 545))]
Y, X = np.mgrid[0:H, 0:W].astype(np.float32); rng = np.random.default_rng(5); sm = lambda x: (lambda t: t * t * (3 - 2 * t))(np.clip(x, 0, 1))
def noise(u, v, w, seed):          # smooth 3-D value noise on a lattice
    g = np.random.default_rng(seed).random((64, 64, 64), np.float32); a = [np.floor(q).astype(int) for q in (u, v, w)]; f = [sm(q - i) for q, i in zip((u, v, w), a)]; r = 0
    for i in (0, 1):
        for j in (0, 1):
            for k in (0, 1): r = r + g[(a[0] + i) & 63, (a[1] + j) & 63, (a[2] + k) & 63] * (f[0] if i else 1 - f[0]) * (f[1] if j else 1 - f[1]) * (f[2] if k else 1 - f[2])
    return r
def fbm(p, f, o, seed, gain=.55): return sum(gain ** i * noise(*(q * f * 2.03 ** i + 7 * i for q in p), seed + i) for i in range(o)) / sum(gain ** i for i in range(o))
dx, dy = (X - CX) / RAD, (Y - CY) / RAD; r = np.sqrt(dx * dx + dy * dy); mu = np.sqrt(np.clip(1 - r * r, 0, 1)); P = [dx + 3, dy + 3, mu + 3]
wx, wy, wz = [fbm(P, 2.2, 4, s) - .5 for s in (11, 21, 31)]; Q = [P[0] + .75 * wx, P[1] + .75 * wy, P[2] + .75 * wz]
cells = 1 - np.abs(2 * fbm(Q, 5.0, 5, 41) - 1) * 2.4; big = fbm(Q, 1.7, 4, 51); fine = fbm(P, 26, 3, 61); t = np.clip(.50 + 1.5 * (big - .5) + .42 * (cells - .55) + .28 * (fine - .5), 0, 1.25)
heat = np.clip((.30 + .80 * mu ** .62) * (.62 + .55 * t), 0, 1.15)
ramp = np.float32([[0, .10, .004, .004], [.25, .42, .025, .008], [.45, .86, .13, .015], [.65, 1.0, .33, .045], [.82, 1.0, .56, .13], [1.0, 1.0, .80, .36], [1.15, 1.0, .93, .66]])
sun = np.dstack([np.interp(heat, ramp[:, 0], ramp[:, i]) for i in (1, 2, 3)]).astype(np.float32); edge = np.clip((1 - r) * RAD / 1.6 + .5, 0, 1)[..., None]
d = np.clip(r - 1, 0, None); up = Y / H; sky = np.dstack([.020 + .10 * up, .008 + .016 * up, .022 + .012 * up]).astype(np.float32)
glow = .55 * np.exp(-d / .035)[..., None] * np.float32([1, .42, .10]) + .52 * np.exp(-d / .20)[..., None] * np.float32([.90, .15, .04]) + .26 * np.exp(-d / .75)[..., None] * np.float32([.75, .05, .04])
st = np.zeros((H, W), np.float32); n = 420; xs, ys = rng.integers(0, W, n), rng.integers(0, int(H * .8), n); st[ys, xs] = rng.random(n) ** 5 * 3 + .12; st = cv2.GaussianBlur(st, (0, 0), .9) * 4; sky += (st * np.clip((d - .25) / .5, 0, 1))[..., None]
f = sky + glow; f = f * (1 - edge) + sun * edge
g = cv2.imread(fg, cv2.IMREAD_UNCHANGED).astype(np.float32) / 65535; g[..., :3] *= g[..., 3:]; g = cv2.resize(g, (W, H), interpolation=cv2.INTER_AREA if g.shape[1] > W else cv2.INTER_CUBIC); a = np.clip(g[..., 3:], 0, 1); c = g[..., 2::-1].clip(0, None); c = np.clip(c * float(os.environ.get("KEY", 1)), 0, 1)
back = cv2.GaussianBlur(f, (0, 0), 14); f = f * (1 - a) + c * 1.0 + 0; f += back * a * .10 * (cv2.GaussianBlur(1 - a[..., 0], (0, 0), 10)[..., None])       # light spilling round the edges
b = np.clip(f - .72, 0, None); f = f + cv2.GaussianBlur(b, (0, 0), 28) * .55 + cv2.GaussianBlur(b, (0, 0), 90) * .5
f = np.clip(f, 0, None); f = np.where(f > .85, .85 + .15 * (1 - np.exp(-(f - .85) / .15)), f); im = Image.fromarray((np.clip(f + rng.normal(0, .006, (H, W, 1)), 0, 1) * 255).astype(np.uint8))
if "NOTEXT" not in os.environ:
    D = lambda w, s: ImageFont.truetype(f"/usr/share/fonts/opentype/inter/InterDisplay-{w}.otf", s)
    def line(txt, x, y, size, col, w="Black", track=-.035):
        global im; F = D(w, size); lay = Image.new("L", im.size, 0); q = ImageDraw.Draw(lay)
        for i, ch in enumerate(txt): q.text((x, y), ch, 255, F, anchor="ls"); x += F.getlength(ch) + size * track
        sh = cv2.GaussianBlur(np.asarray(lay).astype(np.float32) / 255, (0, 0), 16)[..., None] * .8; arr = np.asarray(im).astype(np.float32) * (1 - np.clip(sh, 0, .8)); m = np.asarray(lay).astype(np.float32)[..., None] / 255; im = Image.fromarray((arr * (1 - m) + np.float32(col) * m).astype(np.uint8)); return x
    line("7.5", 84, 480, 470, (255, 255, 255), track=-.05); line("BILLION", 92, 645, 156, (255, 255, 255), track=-.012); line("YEARS LATER", 94, 752, 92, (255, 184, 92), "ExtraBold", 0)
im.save(out, quality=94, subsampling=0); im.resize((1280, 720), Image.LANCZOS).save(out.replace(".jpg", "_720.jpg"), quality=92)
