"""things.py <repo assets dir>: what people carry and sit on.  Parametric surfaces + one painted atlas (1024) + ambient occlusion by ray casting.
Local frames: phone and newspaper centred, screen/readable side +z, up +y; bags hang from the origin; case, cart and floor things stand on y = 0."""
import bpy  # noqa: F401 (makes mathutils importable)
import sys, json, struct, gzip, base64, numpy as np, cv2
from mathutils.bvhtree import BVHTree
from PIL import Image, ImageDraw, ImageFont
A = 1024; dst = sys.argv[1]; R = np.random.default_rng(11); F = lambda s, w='Regular', d='': ImageFont.truetype(f'/usr/share/fonts/opentype/inter/Inter{d}-{w}.otf', s)
C = np.zeros((A, A, 3), np.float32) + .1; Hh = np.zeros((A, A), np.float32)                       # colour (srgb 0-1) and height
def noise(h, w, s, o=4, seed=0):
    r = np.random.default_rng(seed); n = np.zeros((h, w), np.float32); a = 1; t = 0
    for i in range(o): k = max(2, int(max(h, w) / s * 2 ** i)); g = r.random((max(2, k * h // max(h, w)) + 1, max(2, k * w // max(h, w)) + 1)).astype(np.float32); n += a * cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC); t += a; a *= .55
    return n / t - .5
RECT = {}
def put(name, x, y, im, h=None): hh, ww = im.shape[:2]; C[y:y + hh, x:x + ww] = np.clip(im, 0, 1); RECT[name] = (x + 1.5, y + 1.5, x + ww - 1.5, y + hh - 1.5); Hh[y:y + hh, x:x + ww] = 0 if h is None else h
def paint(w, h, bg, f, up=2): im = Image.new('RGB', (w * up, h * up), tuple(int(c * 255) for c in bg)); f(ImageDraw.Draw(im), up); return np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) / 255
# ---- phone screens: messages, a clip, a map, a feed
def chat(d, u):
    W, H = 100 * u, 216 * u; d.text((8 * u, 5 * u), '11:04', font=F(7 * u, 'SemiBold'), fill=(20, 20, 24)); d.ellipse((43 * u, 14 * u, 57 * u, 28 * u), fill=(150, 160, 190)); d.text((41 * u, 30 * u), 'Mom', font=F(6 * u, 'Medium'), fill=(20, 20, 24)); y = 44
    for me, w, n in [(0, 56, 1), (1, 62, 2), (0, 44, 1), (0, 66, 3), (1, 40, 1), (1, 58, 2), (0, 50, 1)]:
        h = 6 + n * 8; x = 94 - w if me else 6; d.rounded_rectangle((x * u, y * u, (x + w) * u, (y + h) * u), 6 * u, fill=(24, 122, 252) if me else (229, 229, 234))
        for k in range(n): d.rounded_rectangle(((x + 5) * u, (y + 5 + k * 8) * u, (x + w - (6 if k < n - 1 else w * .4)) * u, (y + 7.6 + k * 8) * u), u, fill=(205, 225, 255) if me else (110, 110, 118))
        y += h + 4
    d.rounded_rectangle((8 * u, 198 * u, 92 * u, 209 * u), 5 * u, outline=(190, 190, 195), width=u)
def clip(d, u):
    for y in range(216 * u): t = y / (216 * u); d.line((0, y, 100 * u, y), fill=(int(70 + 90 * t), int(40 + 40 * t), int(90 - 40 * t)))
    d.ellipse((30 * u, 60 * u, 70 * u, 104 * u), fill=(196, 146, 116)); d.rounded_rectangle((18 * u, 104 * u, 82 * u, 216 * u), 20 * u, fill=(36, 110, 120)); d.ellipse((27 * u, 50 * u, 73 * u, 82 * u), fill=(38, 26, 22))
    for k in range(4): d.ellipse((85 * u, (110 + 20 * k) * u, 95 * u, (120 + 20 * k) * u), fill=(250, 250, 250))
    d.rounded_rectangle((6 * u, 190 * u, 66 * u, 194 * u), 2 * u, fill=(250, 250, 250)); d.rounded_rectangle((6 * u, 199 * u, 50 * u, 202 * u), u, fill=(220, 220, 220))
def city(d, u):
    for k in range(9): x = 8 + k * 13; d.line((x * u, 0, (x - 24) * u, 216 * u), fill=(255, 255, 255), width=2 * u)
    for k in range(14): y = k * 17; d.line((0, y * u, 100 * u, (y + 13) * u), fill=(255, 255, 255), width=2 * u)
    d.line((84 * u, 0, 60 * u, 90 * u, 34 * u, 216 * u), fill=(206, 42, 40), width=4 * u); d.rectangle((0, 0, 20 * u, 60 * u), fill=(176, 216, 168)); d.ellipse((52 * u, 96 * u, 64 * u, 108 * u), fill=(40, 120, 250), outline=(255, 255, 255), width=2 * u); d.rounded_rectangle((5 * u, 160 * u, 95 * u, 210 * u), 7 * u, fill=(255, 255, 255)); d.ellipse((11 * u, 167 * u, 25 * u, 181 * u), fill=(206, 42, 40)); d.text((15.6 * u, 168.6 * u), '1', font=F(10 * u, 'Bold'), fill=(255, 255, 255)); d.text((30 * u, 168 * u), 'Uptown  6 min', font=F(8 * u, 'SemiBold'), fill=(20, 20, 24)); d.rounded_rectangle((12 * u, 190 * u, 80 * u, 193 * u), u, fill=(170, 170, 175))
def feed(d, u):
    y = 8
    for k, c in enumerate([(122, 96, 72), (64, 92, 120), (150, 120, 60)]): d.ellipse((6 * u, y * u, 15 * u, (y + 9) * u), fill=(190, 120, 110)); d.rounded_rectangle((19 * u, (y + 3) * u, 60 * u, (y + 6) * u), u, fill=(210, 210, 214)); d.rectangle((0, (y + 13) * u, 100 * u, (y + 58) * u), fill=c); d.ellipse((30 * u, (y + 22) * u, 62 * u, (y + 54) * u), fill=tuple(min(255, v + 60) for v in c)); d.rounded_rectangle((6 * u, (y + 62) * u, 76 * u, (y + 65) * u), u, fill=(150, 150, 156)); y += 72
for k, (n, bg, f) in enumerate([('s0', (.98, .98, 1), chat), ('s1', (.3, .2, .3), clip), ('s2', (.90, .89, .86), city), ('s3', (.05, .05, .06), feed)]): put(n, 4 + k * 104, 4, paint(100, 216, bg, f))
def back(d, u): d.rounded_rectangle((6 * u, 6 * u, 44 * u, 44 * u), 11 * u, fill=(24, 26, 32)); [d.ellipse((x * u, y * u, (x + 14) * u, (y + 14) * u), fill=(4, 4, 6), outline=(70, 72, 80), width=u) for x, y in [(9, 9), (9, 27), (27, 18)]]
put('back', 420, 4, paint(100, 216, (.09, .10, .13), back))
# ---- coffee cup: white paper, kraft sleeve, plastic lid
def cup(d, u): d.rectangle((0, 58 * u, 480 * u, 128 * u), fill=(176, 132, 88)); [d.line((x * u, 58 * u, x * u, 128 * u), fill=(160, 118, 78), width=u) for x in range(0, 480, 6)]; [(d.ellipse(((x + 12) * u, 78 * u, (x + 40) * u, 106 * u), outline=(92, 58, 34), width=2 * u), d.text(((x + 46) * u, 84 * u), 'HOT COFFEE', font=F(12 * u, 'Bold'), fill=(92, 58, 34))) for x in (20, 180, 340)]
im = paint(480, 170, (.93, .92, .89), cup); im += noise(170, 480, 90, 4, 3)[..., None] * .05; put('cup', 530, 4, im, np.where((np.arange(170)[:, None] > 58) & (np.arange(170)[:, None] < 128), 1 + .5 * np.sin(np.arange(480) * 2 * np.pi / 6), 0).astype(np.float32) * .8); put('lid', 530, 180, np.zeros((40, 200, 3)) + .93 + noise(40, 200, 60, 3, 4)[..., None] * .04); put('dark', 734, 180, np.zeros((40, 40, 3)) + .05); put('coin', 778, 180, np.array([.62, .55, .42]) + noise(40, 40, 6, 2, 5)[..., None] * .5)
put('metal', 822, 180, np.array([.70, .71, .73]) + noise(40, 60, 30, 3, 6)[..., None] * .10); put('black', 886, 180, np.zeros((40, 124, 3)) + .10 + noise(40, 124, 30, 4, 7)[..., None] * .05)
# ---- kraft paper
def fibres(im, seed, n=900, c=.05):
    r = np.random.default_rng(seed); h, w = im.shape[:2]; o = np.zeros((h, w), np.float32)
    for _ in range(n): x, y, a, l = r.random() * w, r.random() * h, r.random() * 3.14, r.uniform(3, 14); cv2.line(o, (int(x), int(y)), (int(x + np.cos(a) * l), int(y + np.sin(a) * l)), float(r.uniform(-1, 1)), 1, cv2.LINE_AA)
    return im + o[..., None] * c
def crease(h, w, n, seed):
    r = np.random.default_rng(seed); o = np.zeros((h, w), np.float32); yy, xx = np.mgrid[:h, :w].astype(np.float32); S = max(h, w)
    for _ in range(n): cx, cy, a = r.random() * w, r.random() * h, r.random() * 3.14; d = (xx - cx) * np.cos(a) + (yy - cy) * np.sin(a) + 6 * np.sin(((xx - cx) * -np.sin(a) + (yy - cy) * np.cos(a)) / S * 5 + a); t = np.abs((xx - cx) * -np.sin(a) + (yy - cy) * np.cos(a)) / (S * r.uniform(.12, .4)); o += r.uniform(-1, 1) * np.tanh(d / 5) * np.exp(-np.abs(d) / 60) * np.exp(-t ** 4)
    return o
def shop(d, u): d.rectangle((58 * u, 120 * u, 202 * u, 214 * u), outline=(28, 26, 24), width=3 * u); d.text((130 * u, 150 * u), 'MERCER', font=F(28 * u, 'Light', 'Display'), fill=(28, 26, 24), anchor='mm'); d.text((130 * u, 182 * u), '& VALE', font=F(20 * u, 'Light', 'Display'), fill=(28, 26, 24), anchor='mm')
h = crease(320, 260, 26, 21); put('kraft', 4, 226, fibres(paint(260, 320, (.70, .53, .36), shop), 22) + (h * .035 + noise(320, 260, 80, 4, 23) * .07)[..., None], h * 3); h = crease(320, 130, 16, 24); put('kside', 268, 226, fibres(np.zeros((320, 130, 3)) + [.68, .51, .345], 25, 500) + (h * .035 + noise(320, 130, 60, 4, 26) * .07)[..., None], h * 3)
def thanks(d, u): [d.text((100 * u, (74 + k * 27) * u), 'THANK YOU', font=F(int(27 - abs(k - 2) * 2) * u, 'Bold'), fill=(196, 28, 34), anchor='mm') for k in range(5)]; d.text((100 * u, 214 * u), 'HAVE A NICE DAY', font=F(12 * u, 'SemiBold'), fill=(196, 28, 34), anchor='mm')
h = crease(290, 200, 60, 31) + noise(290, 200, 60, 4, 32) * 2; put('plas', 402, 226, paint(200, 290, (.90, .90, .89), thanks) + h[..., None] * .03, h * 4); h = crease(290, 100, 40, 33); put('plasb', 606, 226, np.zeros((290, 100, 3)) + .90 + h[..., None] * .03, h * 4)
h = crease(290, 150, 80, 34) + noise(290, 150, 40, 4, 35) * 2; put('trash', 710, 226, np.zeros((290, 150, 3)) + .045 + np.maximum(h, 0)[..., None] * .03, h * 6)
# plaid tote, quilted moving blanket, luggage shell
yy, xx = np.mgrid[:290, :150]; p = np.zeros((290, 150, 3)) + [.80, .80, .82]; s = lambda v, a, b, m=21: ((v % m) >= a) & ((v % m) < b); wv = .5 + .5 * ((xx + yy) % 2)
for v in (xx, yy): p = np.where(s(v, 2, 8)[..., None], p * [.42, .50, .78], p); p = np.where(s(v, 12, 15)[..., None], p * [.85, .28, .30], p)
put('tote', 864, 226, p * (.86 + .14 * wv)[..., None] + noise(290, 150, 60, 3, 36)[..., None] * .08, wv * .6)
yy, xx = np.mgrid[:300, :300]; q = np.abs((xx / 25 + 2 * np.abs((yy / 50) % 1 - .5)) % 1 - .5) * 2; h = np.sqrt(q) * 3 + noise(300, 300, 40, 4, 41) * 2; put('blanket', 4, 552, np.array([.27, .29, .33]) + (np.minimum(q * 3, 1) * .07 - .05 + noise(300, 300, 90, 5, 42) * .20)[..., None], h * 2)
sh = np.zeros((130, 130), np.float32) + .5 + .5 * np.clip(np.sin(np.arange(130) * 2 * np.pi / 21.6) * 3, -1, 1); put('shell', 886, 520, np.zeros((130, 130, 3)) + [.30, .31, .33] + noise(130, 130, 40, 4, 43)[..., None] * .05, sh * 6)
# ---- cardboard: flattened box with tape, printed arrows, scuffs; and a hand-lettered sign
def card(d, u): d.text((60 * u, 70 * u), 'THIS SIDE UP', font=F(15 * u, 'Bold'), fill=(70, 50, 36)); [d.polygon([(x * u, 60 * u), ((x + 14) * u, 34 * u), ((x + 28) * u, 60 * u), ((x + 19) * u, 60 * u), ((x + 19) * u, 66 * u), ((x + 9) * u, 66 * u), ((x + 9) * u, 60 * u)], fill=(70, 50, 36)) for x in (62, 100)]; d.rectangle((0, 118 * u, 360 * u, 136 * u), fill=(196, 164, 112)); d.line((180 * u, 0, 180 * u, 250 * u), fill=(120, 88, 58), width=2 * u)
h = crease(250, 360, 14, 51); n = noise(250, 360, 120, 5, 52); put('card', 312, 552, fibres(paint(360, 250, (.64, .47, .31), card), 53, 1200) + (np.sin(np.arange(360) * 2 * np.pi / 5) * .012 + h * .03 + n * .10 - np.maximum(noise(250, 360, 60, 5, 54) - .1, 0) * .6)[..., None], h * 2 + np.sin(np.arange(360) * 2 * np.pi / 5) * .25)
LT = dict(A=[[(0, 1), (.5, 0), (1, 1)], [(.2, .62), (.8, .62)]], B=[[(0, 1), (0, 0), (.7, .05), (.8, .25), (.6, .46), (0, .5)], [(.6, .48), (1, .72), (.7, 1), (0, 1)]], D=[[(0, 0), (0, 1), (.6, .95), (1, .5), (.6, .05), (0, 0)]], E=[[(1, 0), (0, 0), (0, 1), (1, 1)], [(0, .5), (.8, .5)]], G=[[(1, .15), (.5, 0), (0, .5), (.45, 1), (1, .85), (1, .55), (.6, .55)]], H=[[(0, 0), (0, 1)], [(1, 0), (1, 1)], [(0, .5), (1, .5)]], I=[[(.5, 0), (.5, 1)]], K=[[(0, 0), (0, 1)], [(1, 0), (0, .55), (1, 1)]], L=[[(0, 0), (0, 1), (1, 1)]], M=[[(0, 1), (.05, 0), (.5, .6), (.95, 0), (1, 1)]], N=[[(0, 1), (0, 0), (1, 1), (1, 0)]], O=[[(.5, 0), (0, .35), (.1, .85), (.55, 1), (1, .6), (.9, .1), (.5, 0)]], P=[[(0, 1), (0, 0), (.8, .05), (.95, .3), (.7, .52), (0, .55)]], R=[[(0, 1), (0, 0), (.8, .05), (.9, .28), (.6, .5), (0, .52)], [(.4, .52), (1, 1)]], S=[[(1, .12), (.5, 0), (.05, .22), (.4, .48), (.95, .72), (.55, 1), (0, .88)]], T=[[(0, 0), (1, 0)], [(.5, 0), (.5, 1)]], U=[[(0, 0), (0, .8), (.5, 1), (1, .8), (1, 0)]], V=[[(0, 0), (.5, 1), (1, 0)]], W=[[(0, 0), (.25, 1), (.5, .4), (.75, 1), (1, 0)]], Y=[[(0, 0), (.5, .5), (1, 0)], [(.5, .5), (.5, 1)]])
sg = np.full((170 * 3, 240 * 3), 0, np.float32); r = np.random.default_rng(61)
for ln, (txt, y, sz) in enumerate([('TRYING TO', 16, 28), ('GET HOME', 55, 30), ('ANYTHING HELPS', 98, 20), ('GOD BLESS', 131, 22)]):
    w = sz * .62; tot = sum(w * (.45 if c == ' ' else .5 if c == 'I' else 1) + sz * .24 for c in txt); x = 120 - tot / 2
    for c in txt:
        cw = w * (.45 if c == ' ' else .5 if c == 'I' else 1); j = r.normal(0, sz * .045, 2)
        for stroke in LT.get(c, []): pts = np.array([[(x + j[0] + a * cw + r.normal(0, sz * .028)) * 3, (y + j[1] + b * sz + r.normal(0, sz * .028)) * 3] for a, b in stroke], np.int32); [cv2.polylines(sg, [pts + o], False, 1., int(sz * .36), cv2.LINE_AA) for o in (0, 1)]
        x += cw + sz * .24
sg = cv2.resize(sg, (240, 170), interpolation=cv2.INTER_AREA)[..., None]; base = fibres(np.zeros((170, 240, 3)) + [.66, .49, .33], 62, 600) + (noise(170, 240, 90, 5, 63) * .12 + np.sin(np.arange(170) * 2 * np.pi / 5)[:, None] * .012)[..., None]; put('sign', 312, 806, base * (1 - sg * .88) + sg * .02)
put('edge', 556, 806, np.array([.60, .44, .30]) + (np.sin(np.arange(60) * 1.6) * .08)[None, :, None] + np.zeros((40, 60, 3)))
# ---- newspaper: invented masthead and filler text
def page(k):
    def f(d, u):
        r = np.random.default_rng(70 + k); W, H = 170, 230
        if k == 0: d.rectangle((0, 0, W * u, 40 * u), fill=(178, 24, 28)); d.text((85 * u, 20 * u), 'CITY LEDGER', font=F(23 * u, 'Black', 'Display'), fill=(255, 255, 255), anchor='mm'); d.text((85 * u, 62 * u), 'LATE', font=F(30 * u, 'Black', 'Display'), fill=(15, 15, 15), anchor='mm'); d.text((85 * u, 92 * u), 'AGAIN', font=F(34 * u, 'Black', 'Display'), fill=(15, 15, 15), anchor='mm'); d.rectangle((10 * u, 114 * u, 160 * u, 216 * u), fill=(118, 116, 112)); d.rectangle((10 * u, 178 * u, 160 * u, 216 * u), fill=(70, 70, 70)); [d.rectangle(((18 + i * 24) * u, 128 * u, (36 + i * 24) * u, 170 * u), fill=(176, 176, 168)) for i in range(6)]; return
        d.text((8 * u, 8 * u), ['', 'Weekend track work', 'Bodega cat retires', 'Letters'][k], font=F(15 * u, 'Bold', 'Display'), fill=(15, 15, 15))
        for c in range(3):
            y = 34
            while y < 222:
                if c == 1 and k % 2 and y < 90: d.rectangle((62 * u, 34 * u, 164 * u, 92 * u), fill=(150, 148, 142)); d.ellipse((90 * u, 44 * u, 130 * u, 92 * u), fill=(90, 88, 84)); y = 98
                if c == 2 and k % 2 and y < 98: y = 98
                l = r.uniform(.5, 1) if r.random() < .15 else 1; d.rectangle(((8 + c * 54) * u, y * u, (8 + c * 54 + 46 * l) * u, (y + 1.5) * u), fill=(96, 95, 92)); y += 4 if r.random() > .06 else 9
    h = crease(230, 170, 14, 80 + k); return paint(170, 230, (.84, .83, .78), f) + (noise(230, 170, 90, 4, 85 + k) * .05 + h * .02)[..., None], h * 2
for k in range(2): put(f'p{k}', 676 + k * 172, 552 if k == 0 else 654, *page(k))
for k in range(2, 4): put(f'p{k}', 4 + (k - 2) * 150, 856, *[cv2.resize(np.asarray(v, np.float32), (146, 164), interpolation=cv2.INTER_AREA) for v in page(k)])
put('back2', 420, 4, paint(100, 216, (.09, .10, .13), back))
# ================================================================ geometry
def n3(p, s, seed=0):                                                                                # smooth 3-D value noise, -1..1
    q = p * s + seed * 17.3; i = np.floor(q).astype(int); f = q - i; f = f * f * (3 - 2 * f); T = np.random.default_rng(seed + 99).random(4096).astype(np.float32) * 2 - 1; h = lambda a, b, c: T[(a * 73 + b * 179 + c * 283) % 4096]; o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): o = o + h(i[..., 0] + a, i[..., 1] + b, i[..., 2] + c) * (f[..., 0] if a else 1 - f[..., 0]) * (f[..., 1] if b else 1 - f[..., 1]) * (f[..., 2] if c else 1 - f[..., 2])
    return o
class Mesh:
    def __init__(m, thin=False): m.P, m.N, m.T, m.K, m.I, m.n, m.thin = [], [], [], [], [], 0, thin
    def patch(m, f, nu, nv, rect, kind=12, slot=0, cu=False, disp=None, uvs=(0, 0, 1, 1)):              # f(u, v) -> xyz over a grid; cu: closed in u
        u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)); P = np.stack(np.broadcast_arrays(*f(u, v)), -1).astype(np.float64)
        def nrm(P):
            du = np.gradient(P, axis=1); dv = np.gradient(P, axis=0)
            if cu: du[:, 0] = du[:, -1] = (P[:, 1] - P[:, -2]) / 2
            n = np.cross(du, dv); l = np.linalg.norm(n, axis=-1, keepdims=True); return n / np.maximum(l, 1e-12)
        if disp: P = P + nrm(P) * disp(P)[..., None]
        n = nrm(P); bad = np.linalg.norm(n, axis=-1) < .5
        if bad.any(): n[bad] = n[~bad].mean(0) / max(np.linalg.norm(n[~bad].mean(0)), 1e-9)
        a, b, c, d = RECT[rect]; U = np.stack([a + (uvs[0] + u * (uvs[2] - uvs[0])) * (c - a), b + (uvs[1] + v * (uvs[3] - uvs[1])) * (d - b)], -1) / A; w = nu + 1; i = (np.arange(nv)[:, None] * w + np.arange(nu)[None]).ravel() + m.n
        m.P.append(P.reshape(-1, 3)); m.N.append(n.reshape(-1, 3)); m.T.append(U.reshape(-1, 2)); m.K.append(np.full(P.shape[0] * P.shape[1], kind + 16 * slot)); m.I.append(np.stack([i, i + 1, i + w, i + 1, i + w + 1, i + w], -1).reshape(-1, 3)); m.n += w * (nv + 1); return m
    def tube(m, pts, r, rect, kind=11, slot=0, k=7, sub=1):
        p = np.array(pts, float)
        if sub > 1: from scipy.interpolate import CubicSpline; t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; p = CubicSpline(t, p)(np.linspace(0, t[-1], sub * (len(p) - 1) + 1))
        t = np.gradient(p, axis=0); t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9); up = np.array([0, 1, 0]) if abs(t[0, 1]) < .9 else np.array([1, 0, 0]); B = []; x = np.cross(up, t[0])
        for q in t: x = x - q * (x @ q); x /= np.linalg.norm(x); B.append((x.copy(), np.cross(q, x)))
        X, Y = np.array([b[0] for b in B]), np.array([b[1] for b in B]); a = np.linspace(0, 2 * np.pi, k + 1); n = X[:, None] * np.cos(a)[None, :, None] + Y[:, None] * np.sin(a)[None, :, None]; P = p[:, None] + n * r
        return m.patch(lambda u, v: (P[..., 0], P[..., 1], P[..., 2]), k, len(p) - 1, rect, kind, slot, cu=True)
    def disc(m, c, r, ax, rect, kind=12, slot=0, k=20): e = np.eye(3)[ax]; x = np.eye(3)[(ax + 1) % 3]; y = np.cross(e, x); return m.patch(lambda u, v: tuple(c[i] + v * r * (np.cos(u * 2 * np.pi) * x[i] + np.sin(u * 2 * np.pi) * y[i]) for i in range(3)), k, 2, rect, kind, slot)
    def box(m, c, s, rect, kind=8, slot=0, rot=None):
        for ax in range(3):
            for sg in (-1, 1):
                e = np.eye(3); o = e[ax] * sg * s[ax] / 2; a, b = e[(ax + 1) % 3] * s[(ax + 1) % 3], e[(ax + 2) % 3] * s[(ax + 2) % 3]
                def f(u, v, o=o, a=a, b=b): q = o + (u[..., None] - .5) * a + (v[..., None] - .5) * b; q = q @ rot.T if rot is not None else q; q = q + np.array(c); return q[..., 0], q[..., 1], q[..., 2]
                m.patch(f, 1, 1, rect, kind, slot)
        return m
    def done(m):
        P, N, T, K, I = np.vstack(m.P), np.vstack(m.N), np.vstack(m.T), np.concatenate(m.K), np.vstack(m.I); a = P[I]; ok = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1) > 1e-10; I = I[ok]
        t = BVHTree.FromPolygons(P.tolist(), I.tolist()); g = np.random.default_rng(5).normal(size=(48, 3)); g /= np.linalg.norm(g, axis=1, keepdims=True); far = float(np.ptp(P, 0).max()) * .6; ao = np.ones(len(P))
        for i in range(len(P)):                                                                       # the lit side of an open sheet is whichever sees more sky
            o = []
            for s in (1, -1): n = N[i] * s; d = g * np.sign(g @ n)[:, None]; q = P[i] + n * 1.5e-3; w = d @ n; h = [t.ray_cast(q.tolist(), e.tolist(), far)[0] is None for e in d]; o.append((w * h).sum() / w.sum())
            if o[1] > o[0] + .02: N[i] *= -1
            ao[i] = max(o)
        return P, N, T, K, I, np.clip(ao, .12, 1)
TH = {}; pi = np.pi; sq = lambda t, p: np.sign(t) * np.abs(t) ** p
def rslab(w, h, r, n=40):                                                                            # rounded rectangle outline
    a = np.linspace(0, 2 * pi, n + 1); return lambda u: (np.sign(np.cos(2 * pi * u)) * (w / 2 - r) * (np.abs(np.cos(2 * pi * u)) > 1e-6) + r * np.cos(2 * pi * u), np.sign(np.sin(2 * pi * u)) * (h / 2 - r) * (np.abs(np.sin(2 * pi * u)) > 1e-6) + r * np.sin(2 * pi * u))
for k in range(4):
    m = Mesh(); w, h, d = .0735, .152, .0082; o = rslab(w, h, .011); prof = [(.94, .5), (1, .25), (1, -.25), (.94, -.5)]
    def side(u, v): x, y = o(u); i = np.clip((v * 3).round().astype(int), 0, 3); s = np.array([p[0] for p in prof])[i]; z = np.array([p[1] for p in prof])[i]; return x * (1 - (1 - s) * .3), y * (1 - (1 - s) * .15), z * d
    m.patch(side, 40, 3, 'metal' if k % 2 else 'black', 8, 0, cu=True); m.patch(lambda u, v: ((u - .5) * w * .955, (.5 - v) * h * .975, d * .5 + 0 * u + 2e-4), 1, 1, f's{k}', 8, 3); m.patch(lambda u, v: (sq(np.cos(u * 2 * pi), .35) * w * .49 * v, sq(np.sin(u * 2 * pi), .35) * h * .49 * v, d * .5 + 0 * u), 32, 1, 'dark', 8); m.patch(lambda u, v: ((.5 - u) * w * .96, (.5 - v) * h * .97, -d * .5 - 2e-4 + 0 * u), 1, 1, 'back', 8, 1); m.box((.017, .055, -.0052), (.031, .031, .003), 'dark', 8); TH[f'phone{k}'] = m
def cupm(lid=True, coins=False):
    m = Mesh(); rb, rt, h = .0285, .0425, .118; y0 = -.062; m.patch(lambda u, v: (np.cos(u * 2 * pi) * (rt + (rb - rt) * v + .0012 * ((v > .36) & (v < .75))), y0 + h * (1 - v), np.sin(u * 2 * pi) * (rt + (rb - rt) * v + .0012 * ((v > .36) & (v < .75)))), 36, 22, 'cup', 12, 0, cu=True); m.disc((0, y0 + .004, 0), rb, 1, 'lid', 12)
    if lid:
        pr = np.array([(.0428, -.004), (.0452, -.003), (.0455, .002), (.0428, .003), (.0405, .012), (.0385, .014), (.036, .0135), (.034, .009), (0, .009)]); m.patch(lambda u, v: (np.cos(u * 2 * pi) * pr[(v * 8).round().astype(int), 0], y0 + h + pr[(v * 8).round().astype(int), 1], np.sin(u * 2 * pi) * pr[(v * 8).round().astype(int), 0]), 36, 8, 'lid', 8, 1, cu=True); m.box((0, y0 + h + .0140, .037), (.011, .001, .0035), 'dark', 8)
    else: m.patch(lambda u, v: (np.cos(u * 2 * pi) * (rt - .001 + (rb - rt) * v), y0 + h * (1 - v), np.sin(u * 2 * pi) * (rt - .001 + (rb - rt) * v)), 30, 6, 'lid', 12, 0, cu=True); a = np.linspace(0, 2 * pi, 31); m.tube([(np.cos(t) * rt, y0 + h, np.sin(t) * rt) for t in a], .0014, 'lid', 12)
    if coins:
        for i in range(16): a, r = R.random() * 6.28, R.random() ** .5 * .022; m.disc((np.cos(a) * r, y0 + .02 + i * .0011, np.sin(a) * r), .0105, 1, 'coin', 11, k=12)
        m.patch(lambda u, v: ((u - .5) * .05, y0 + .042 + .012 * np.sin(u * 5) + .01 * v, (v - .5) * .03), 6, 3, 'p1', 12, 0)
    return m
TH['cup'] = cupm(); TH['mug'] = cupm(False, True)
def bag(w, h, d, rf, rs, crum, top, seed, kind, slot, bulge=.012, lean=0):                             # open-topped paper bag hung from its handles
    m = Mesh(); H0 = -top
    dz = lambda P: crum * (.7 * n3(P, 13, seed) + .4 * n3(P, 31, seed + 1)) * np.clip((H0 - P[..., 1]) / .05, .25, 1); fl = lambda v: 1 + .05 * np.sin(v * pi); q = lambda u, v: bulge * np.sin(u * pi) * np.sin(np.clip(v * 1.1, 0, 1) * pi) ** .8
    for s in (1, -1): m.patch(lambda u, v, s=s: ((u - .5) * w * fl(v) * s, H0 - v * h, s * (d / 2 * (.80 + .25 * v) + q(u, v))), 16, 20, rf, kind, slot, disp=dz); m.patch(lambda u, v, s=s: (s * (w / 2 * fl(v) - .018 * np.sin(u * pi) * (1 - v) ** 1.5), H0 - v * h, -s * (u - .5) * d * (.80 + .25 * v)), 8, 20, rs, kind, slot, disp=dz)
    m.patch(lambda u, v: ((u - .5) * w, H0 - h + 0 * u, (v - .5) * d * 1.05), 6, 4, rs, kind, slot, disp=lambda P: .002 * n3(P, 20, 4)); return m
m = bag(.27, .33, .125, 'kraft', 'kside', .0065, .105, 1, 12, 1)
for s in (1, -1): m.tube([(-.062, -.135, s * .052), (-.060, -.075, s * .046), (-.040, -.018, s * .016), (0, -.004, s * .006), (.040, -.018, s * .016), (.060, -.075, s * .046), (.062, -.135, s * .052)], .0026, 'kside', 12, 1, sub=5)
m.patch(lambda u, v: ((u - .5) * .20, -.095 - .05 * v + .018 * np.sin(u * 17) * (1 - v), .02 * np.sin(u * 11) + .03 * v), 18, 5, 'plasb', 12, 0, disp=lambda P: .008 * n3(P, 30, 8)); m.patch(lambda u, v: ((u - .5) * .22, -.09 - .06 * v + .014 * np.sin(u * 13 + 2) * (1 - v), -.028 + .014 * np.sin(u * 9 + 1)), 18, 5, 'plasb', 12, 0, disp=lambda P: .008 * n3(P, 26, 9)); TH['kraft'] = m
m = Mesh()                                                                                           # thin plastic carrier with something heavy in it
def pl(u, v): a = u * 2 * pi; y = -.13 - .30 * v; g = np.sin(np.clip(v * .93 + .05, 0, 1) * pi) ** .55; r = .045 + .085 * g; return np.cos(a) * r * 1.18 * (1 + .06 * np.cos(3 * a)), y - .012 * (1 - g), np.sin(a) * r * .74 * (1 + .05 * np.cos(2 * a + 1))
m.patch(pl, 44, 26, 'plas', 8, 1, cu=True, uvs=(1, 0, 0, 1), disp=lambda P: .012 * n3(P * [1, .45, 1], 24, 11) * np.clip((P[..., 1] + .46) * 9, .3, 1) + .005 * n3(P, 52, 12))
for s in (1, -1): m.patch(lambda u, v, s=s: ((u - .5) * (.012 + .10 * v ** 1.6) + s * .075 * v ** 1.2, -.002 - .15 * v, (.012 + .010 * np.sin(u * 9)) * (1 - v) * (u - .5) * 3 + .014 * np.sin(u * pi) * v), 8, 14, 'plasb', 8, 1, disp=lambda P: .004 * n3(P * [1, .3, 1], 60, 13))
m.patch(lambda u, v: (np.cos(u * 2 * pi) * .055 * v, -.427 - .012 * (1 - v ** 2), np.sin(u * 2 * pi) * .035 * v), 24, 4, 'plasb', 8, 1); TH['plastic'] = m
m = Mesh(True)                                                                                       # newspaper held open in both hands
for s in (1, -1):
    f = lambda u, v, e, s=s: (s * u * .275, (.5 - v) * .37 - .010 * np.sin(u * 2.4), e + .075 * u ** 1.3 - .020 * np.sin(u * pi) + .010 * np.sin(v * 5 + s) * u + .012 * (v - .5) ** 2 * 4 * u)
    m.patch(lambda u, v: f(u, v, 0), 14, 12, 'p2' if s < 0 else 'p3', 12, 0, uvs=(1, 0, 0, 1) if s < 0 else (0, 0, 1, 1)); m.patch(lambda u, v: f(u, v, -.0022), 14, 12, 'p0' if s < 0 else 'p1', 12, 0, uvs=(0, 0, 1, 1) if s < 0 else (1, 0, 0, 1))
TH['paper'] = m
m = Mesh(); w, h, d, y0 = .36, .54, .22, .045                                                         # cabin case
prof = lambda t: np.clip(np.minimum(t, 1 - t) / .07, 0, 1) ** .5
m.patch(lambda u, v: (sq(np.cos(u * 2 * pi), .30) * (w / 2 - .022 * (1 - prof(v))), y0 + h * v, sq(np.sin(u * 2 * pi), .30) * (d / 2 - .022 * (1 - prof(v)))), 64, 22, 'shell', 8, 1, cu=True, uvs=(0, 0, 3.98 / 4, 1))
for yy in (y0, y0 + h): m.patch(lambda u, v: (sq(np.cos(u * 2 * pi), .30) * (w / 2 - .022) * v, yy + 0 * u, sq(np.sin(u * 2 * pi), .30) * (d / 2 - .022) * v), 64, 2, 'black', 8, 0)
for x in (-.13, .13):
    for z in (-.075, .075): m.patch(lambda u, v: (x + (v - .5) * .022, .021 + .021 * np.cos(u * 2 * pi), z + .021 * np.sin(u * 2 * pi)), 16, 1, 'black', 8, 0, cu=True); [m.disc((x + s * .011, .021, z), .021, 0, 'black', 8) for s in (-1, 1)]; m.box((x, .046, z), (.03, .014, .03), 'black', 8)
for x in (-.085, .085): m.tube([(x, y0 + h - .02, -.085), (x, 1.00, -.085)], .006, 'metal', 11, k=8)
m.tube([(-.090, 1.0, -.085), (-.085, 1.012, -.085), (0, 1.016, -.085), (.085, 1.012, -.085), (.090, 1.0, -.085)], .011, 'black', 8, k=10, sub=3); m.tube([(-.06, y0 + h, .0), (-.05, y0 + h + .025, 0), (.05, y0 + h + .025, 0), (.06, y0 + h, 0)], .008, 'black', 8, sub=3); m.tube([(0, y0 + .02, d / 2 + .001), (0, y0 + h - .02, d / 2 + .001)], .003, 'metal', 11); TH['case'] = m
def sack(m, c, r, rect, seed, kind=4, slot=0, knot=True, sq_=(1, 1, 1), cr=.05, nu=36, nv=24, uvs=(0, 0, 1, 1)):
    def f(u, v): t = v * pi; y = np.cos(t); s = np.sin(t) ** .8; return c[0] + r * sq_[0] * s * np.cos(u * 2 * pi), c[1] + r * sq_[1] * np.maximum(y, -.62) + (r * .42 * np.exp(-(v / .065) ** 2) if knot else 0), c[2] + r * sq_[2] * s * np.sin(u * 2 * pi)
    m.patch(f, nu, nv, rect, kind, slot, cu=True, disp=lambda P: r * cr * (n3((P - c) * [1, .5, 1], 2.4 / r, seed) + .6 * n3(P - c, 5.5 / r, seed + 1)), uvs=uvs)
def tote(m, c, s, seed, ry=0):
    ca, sa = np.cos(ry), np.sin(ry); f = lambda u, v: (sq(np.cos(u * 2 * pi), .42) * s[0] / 2 * (1 + .05 * np.sin(v * pi)), s[1] * (1 - v), sq(np.sin(u * 2 * pi), .42) * s[2] / 2 * (1 - .28 * (1 - v) ** 2 + .08 * np.sin(v * pi))); g = lambda q: (c[0] + q[0] * ca + q[2] * sa, c[1] + q[1], c[2] - q[0] * sa + q[2] * ca); dz = lambda P: .016 * n3(P, 9, seed) + .006 * n3(P, 24, seed + 1)
    for a, b in ((0, .5), (.5, 1)): m.patch(lambda u, v: g(f(a + u * (b - a), v)), 24, 16, 'tote', 1, 1, disp=dz, uvs=(0, .1, 1, .95))
    m.patch(lambda u, v: g((sq(np.cos(u * 2 * pi), .42) * s[0] / 2 * v, s[1] + .02 * (1 - v ** 2), sq(np.sin(u * 2 * pi), .42) * s[2] / 2 * .72 * v)), 40, 5, 'tote', 1, 1, disp=dz)
    for z in (1, -1): m.tube([g((-.10, s[1] * .75, z * s[2] * .44)), g((-.08, s[1] + .05, z * s[2] * .28)), g((0, s[1] + .075, z * s[2] * .16)), g((.08, s[1] + .05, z * s[2] * .28)), g((.10, s[1] * .75, z * s[2] * .44))], .007, 'black', 1, sub=5)
m = Mesh()                                                                                           # folding shopping cart, full
X, Z0, Z1, Y0, Y1 = .19, -.15, .15, .16, .72
for y in np.linspace(Y0, Y1, 5): g = .0 if y < Y1 else .01; m.tube([(-X, y, Z0), (X, y, Z0), (X, y, Z1 + g), (-X, y, Z1 + g), (-X, y, Z0)], .0032 if y < Y1 else .005, 'metal', 11, k=6)
for x in np.linspace(-X, X, 7): m.tube([(x, Y1, Z1), (x, Y0, Z1), (x, Y0, Z0), (x, Y1, Z0)], .0024, 'metal', 11, k=5)
for z in np.linspace(Z0, Z1, 5)[1:-1]: m.tube([(-X, Y1, z), (-X, Y0, z), (X, Y0, z), (X, Y1, z)], .0024, 'metal', 11, k=5)
for x in (-X, X): m.tube([(x, .06, Z0 - .01), (x, .72, Z0 - .01), (x, .97, Z0 - .09), (x * .98, 1.0, Z0 - .13)], .008, 'metal', 11, k=8, sub=4); m.tube([(x, .16, Z1), (x, .06, Z1)], .006, 'metal', 11); [(m.patch(lambda u, v: (x * 1.1 + (v - .5) * .022, r + r * np.cos(u * 2 * pi), z + r * np.sin(u * 2 * pi)), 24, 1, 'black', 8, 0, cu=True), [m.disc((x * 1.1 + s * .011, r, z), r, 0, 'black', 8) for s in (-1, 1)], m.disc((x * 1.1 + np.sign(x) * .012, r, z), r * .62, 0, 'metal', 11)) for z, r in ((Z0 - .01, .088), (Z1, .045))]
m.tube([(-X * .98, 1.0, Z0 - .13), (X * .98, 1.0, Z0 - .13)], .013, 'black', 8, k=10); sack(m, np.array([-.04, .46, 0]), .20, 'trash', 41, slot=0, sq_=(.85, 1.25, .75)); sack(m, np.array([.05, .84, .02]), .185, 'trash', 43, sq_=(1.15, .85, .95)); sack(m, np.array([.02, .28, 0]), .15, 'plas', 45, 8, 0, False, (1.1, .8, .9), uvs=(1, .1, 0, .9)); m.patch(lambda u, v: ((u - .5) * .42, .74 + .30 * np.sin(np.clip(v * 1.12, 0, 1) * pi) ** .7 - .06 * u, (v - .5) * .40 + .02 * np.sin(u * 6)), 20, 26, 'blanket', 1, 1, disp=lambda P: .022 * n3(P, 10, 47) + .008 * n3(P, 26, 48)); TH['cart'] = m
m = Mesh(); cb = lambda u, v: .012 + .006 * n3(np.stack([u * 3, v * 2, 0 * u], -1), 1.7, 51) + .05 * np.maximum(u - .93, 0) ** 1.2 * 6 + .03 * np.maximum(.08 - v, 0) * 6                          # flattened box
m.patch(lambda u, v: ((u - .5) * 1.36, cb(u, v), (v - .5) * .86), 34, 20, 'card', 12, 0); m.patch(lambda u, v: ((u - .5) * 1.36, cb(u, 0 * v) - .006 * v, 0 * u - .43), 34, 1, 'edge', 12); m.patch(lambda u, v: ((u - .5) * 1.36, cb(u, 0 * v + 1) - .006 * v, 0 * u + .43), 34, 1, 'edge', 12); TH['card'] = m
m = Mesh(); m.patch(lambda u, v: ((u - .5) * .34, .005 + (1 - v) * .24, .012 * np.sin(u * 3) + .004), 10, 6, 'sign', 12, uvs=(0, 0, 1, 1)); m.patch(lambda u, v: ((u - .5) * .34, .005 + (1 - v) * .24, .012 * np.sin(u * 3)), 10, 6, 'card', 12); TH['sign'] = m
m = Mesh(); tote(m, (0, 0, 0), (.50, .36, .27), 61); sack(m, np.array([.46, .15, .03]), .20, 'trash', 62, sq_=(1, 1.02, .9)); sack(m, np.array([.36, .10, .28]), .13, 'plas', 64, 8, 0, True, (1.05, 1, .9), uvs=(1, .1, 0, .9)); TH['pile'] = m
m = Mesh(); s_ = .42; m.patch(lambda u, v: ((u - .5) * .40, .035 + .035 * np.sin(np.clip(v, 0, 1) * pi) ** .5, (v - .5) * .30), 14, 12, 'blanket', 1, 1, disp=lambda P: .006 * n3(P, 14, 66)); TH['fold'] = m
# blanket grid: shape is worked out at run time from the legs under it
gx, gz = 30, 34; m = Mesh(True); m.patch(lambda u, v: ((u - .5), 0 * u, v), gx, gz, 'blanket', 1, 1); TH['drape'] = m
J, B = {}, b''
for n, m in TH.items():
    P, N, T, K, I, ao = m.done(); c = (P.max(0) + P.min(0)) / 2; s = max(float(np.abs(P - c).max()), 1e-6) / 32700; q = np.concatenate([np.round((P - c) / s).astype(np.int16), K[:, None].astype(np.int16)], 1); nn = np.concatenate([np.round(N * 127), np.round(ao * 127)[:, None]], 1).astype(np.int8); o = len(B); pad = lambda b: b + b'\0' * (-len(b) % 4)
    B += pad(q.tobytes()) + pad(nn.tobytes()) + pad(np.round(np.clip(T, 0, 1) * 65535).astype(np.uint16).tobytes()) + pad(I.astype(np.uint16).tobytes()); J[n] = dict(o=o, nv=len(P), ni=int(I.size), c=[round(float(x), 5) for x in c], s=s); print(n, len(P), len(I), end='  ')
    if n == 'drape': J[n]['g'] = [gx + 1, gz + 1]
j = json.dumps(J).encode(); j += b' ' * (-(len(j)) % 4); z = base64.b64encode(gzip.compress(struct.pack('<I', len(j)) + j + B, 9)); open(f'{dst}/things.txt', 'wb').write(z)
C = np.clip(C, 0, 1); Image.fromarray((C * 255).round().astype(np.uint8)).save(f'{dst}/thingsc.webp', quality=90, method=6); g = cv2.GaussianBlur(Hh, (0, 0), .7); nx, ny = -np.gradient(g, axis=1) * .35, -np.gradient(g, axis=0) * .35; l = np.sqrt(nx ** 2 + ny ** 2 + 1); nm = np.stack([nx / l, -ny / l, 1 / l], -1) * .5 + .5; Image.fromarray((cv2.resize(nm.astype(np.float32), (512, 512), interpolation=cv2.INTER_AREA) * 255).round().astype(np.uint8)).save(f'{dst}/thingsn.webp', quality=88, method=6); print('\nKB', len(z) // 1024)
