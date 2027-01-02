from lib import *
S = 'assets/sites/'; K = 4
def D(im): return ImageDraw.Draw(im)
def el(d, x0, y0, x1, y1, c, o=None, w=1): d.ellipse((x0 * K, y0 * K, x1 * K, y1 * K), fill=c and rgb(c) + (255,), outline=o and rgb(o) + (255,), width=round(w * K))
def pg(d, pts, c, o=None): d.polygon([(x * K, y * K) for x, y in pts], fill=c and rgb(c) + (255,), outline=o and rgb(o) + (255,))
def ln(d, pts, c, w=1): d.line([(x * K, y * K) for x, y in pts], fill=rgb(c) + (255,), width=round(w * K), joint='curve')
def rc(d, x0, y0, x1, y1, c, o=None, w=1): d.rectangle((x0 * K, y0 * K, x1 * K, y1 * K), fill=c and rgb(c) + (255,), outline=o and rgb(o) + (255,), width=round(w * K))

# ── Pigeon ──
def pigeon(size=64, flip=False, peck=0):
    im = canvas(64, 64, k=K); d = D(im)
    ln(d, [(29, 50), (28, 59)], '#e8703a', 2); ln(d, [(36, 50), (37, 59)], '#e8703a', 2); ln(d, [(23, 59), (32, 59)], '#e8703a', 2); ln(d, [(33, 59), (42, 59)], '#e8703a', 2)
    pg(d, [(44, 36), (63, 44), (62, 50), (42, 47)], '#56657a'); el(d, 14, 24, 52, 52, '#8d9db2'); pg(d, [(26, 30), (50, 32), (58, 44), (36, 47), (26, 42)], '#aab7c8'); pg(d, [(42, 36), (46, 35), (51, 45), (46, 46)], '#4a5668'); pg(d, [(35, 37), (39, 36), (43, 46), (38, 47)], '#4a5668')
    hx, hy = (18, 15) if not peck else (9, 34); m = Image.new('L', im.size); ImageDraw.Draw(m).polygon([(x * K, y * K) for x, y in ([(12, 16), (25, 16), (33, 34), (17, 42)] if not peck else [(8, 32), (18, 29), (32, 30), (20, 46)])], fill=255); g = vgrad(64, 64, '#7a5aa8', '#7a5aa8', '#2f8f86', '#4aa66a', '#8a5aa0').resize(im.size); im.paste(g, (0, 0), m); d = D(im)
    el(d, hx - 9, hy - 9, hx + 9, hy + 9, '#6f8098'); el(d, hx - 6, hy - 5, hx, hy + 1, '#ff8a2a', '#3a2a10', .5); el(d, hx - 4.3, hy - 3.3, hx - 1.7, hy - .7, '#111111'); pg(d, [(hx - 8, hy), (hx - 16, hy + 3), (hx - 8, hy + 5)], '#3a3f48'); el(d, hx - 10, hy - 1, hx - 6, hy + 2, '#f2f2ee')
    im = im.resize((size, size), Image.LANCZOS); return ImageOps.mirror(im) if flip else im
def plogo(h, sz):
    cs = ['#4a6a9a', '#3f8f80', '#d9822b', '#4a6a9a', '#7a5aa8', '#3f8f80']; ims = [text(c, 'Georgia', h, col, shadow='#c9ccd2', pad=2) for c, col in zip('Pigeon', cs)]
    f = font('Georgia', h); W = int(f.getlength('Pigeon')) + sz + 16; H = int(h * 1.42); im = canvas(W, H, '#ffffff'); x = 4
    for c, col in zip('Pigeon', cs):
        for dx, dy, cc in ((2, 2, '#d3d6dc'), (1, 1, '#aab0ba'), (0, 0, col)): D(im).text((x + dx, 2 + dy), c, font=f, fill=rgb(cc) + (255,))
        x += f.getlength(c)
    put(im, pigeon(sz), x + 1, int(h * 1.12) - sz + 2); return im
gif(plogo(74, 62), S + 'pigeon/logo.gif', transparent=False, colors=96); gif(plogo(38, 34), S + 'pigeon/logo_sm.gif', transparent=False, colors=64)
for n, c in (('P', '#4a6a9a'), ('i', '#3f8f80'), ('g', '#d9822b'), ('e', '#4a6a9a'), ('o', '#d9822b'), ('ol', '#4a6a9a'), ('n', '#3f8f80')): gif(text(n[0], 'Georgia', 26, c, pad=1, ow=0), S + f'pigeon/nav_{n}.gif', colors=16)
gif([pigeon(64), pigeon(64), pigeon(64), pigeon(64, peck=1), pigeon(64), pigeon(64, peck=1)], S + 'pigeon/peck.gif', ms=260, colors=64)

# ── Zowie! ──
def zlogo(h, out_):
    f = font('Comic Sans MS Bold', h); im = canvas(int(h * 3.9), int(h * 1.75), '#ffffff', k=2); f = font('Comic Sans MS Bold', h * 2); x = 10
    for i, c in enumerate('Zowie!'):
        l = Image.new('RGBA', (h * 5, h * 5), (0, 0, 0, 0)); dd = D(l)
        for o in range(7, 0, -1): dd.text((h + o, h + o), c, font=f, fill=rgb('#8a2a00') + (255,))
        dd.text((h, h), c, font=f, fill=rgb('#ff6a00' if c != '!' else '#00a08a') + (255,)); l = l.rotate([7, -6, 5, -4, 6, -9][i], resample=Image.BICUBIC, center=(h * 1.6, h * 2.2)); im.alpha_composite(l, (int(x) - h, [4, 14, 2, 12, 4, 0][i] * h // 40 + 2 - h // 2 if False else max(0, 0))) if False else im.paste(l, (int(x) - h, [2, 9, 0, 8, 2, -2][i] * h // 20 - h // 2), l); x += f.getlength(c) * .97
    gif(down(im, 2), S + out_, transparent=False, colors=48)
zlogo(52, 'zowie/logo.gif'); zlogo(28, 'zowie/logo_sm.gif')
def zic(name, fn):
    im = canvas(36, 36, k=K); fn(D(im)); gif(down(im, K), S + f'zowie/{name}.gif', colors=32)
zic('i_mail', lambda d: (rc(d, 4, 9, 32, 28, '#fffbe6', '#8a5a00', 1.5), ln(d, [(4, 9), (18, 21), (32, 9)], '#8a5a00', 1.5))); zic('i_wx', lambda d: (el(d, 5, 5, 22, 22, '#ffcc22', '#e08a00', 1.2), el(d, 11, 15, 24, 28, '#eaf2fb', '#8aa4c4', 1), el(d, 18, 13, 33, 28, '#eaf2fb', '#8aa4c4', 1), rc(d, 16, 21, 27, 27, '#eaf2fb')))
zic('i_star', lambda d: pg(d, [(18 + 15 * math.sin(i * math.pi / 5) * (1 if i % 2 == 0 else .42), 18 - 15 * math.cos(i * math.pi / 5) * (1 if i % 2 == 0 else .42)) for i in range(10)], '#ffcf33', '#b06a00')); zic('i_news', lambda d: (rc(d, 6, 5, 30, 31, '#ffffff', '#555555', 1.3), rc(d, 9, 8, 27, 12, '#333333'), [ln(d, [(9, y), (17, y)], '#888888') for y in (16, 19, 22, 25, 28)], rc(d, 19, 15, 27, 23, '#8ab4d8'))); zic('i_cool', lambda d: (el(d, 4, 4, 32, 32, '#ffe14a', '#a07000', 1.4), pg(d, [(7, 13), (29, 13), (28, 19), (21, 20), (18, 15), (15, 20), (8, 19)], '#111111'), d.arc((11 * K, 14 * K, 25 * K, 27 * K), 20, 160, fill=(0, 0, 0, 255), width=2 * K)))

# ── weather icons (CompuWave, Zowie!) ──
def wx(n, f):
    im = canvas(44, 36, k=K); f(D(im)); im = down(im, K); gif(im, S + f'compuwave/wx_{n}.gif', colors=48); gif(im, S + f'zowie/wx_{n}.gif', colors=48)
def sun(d, x=22, y=17, r=9): [ln(d, [(x + math.cos(a) * (r + 2), y + math.sin(a) * (r + 2)), (x + math.cos(a) * (r + 6), y + math.sin(a) * (r + 6))], '#f2a900', 2) for a in [i * math.pi / 4 for i in range(8)]]; el(d, x - r, y - r, x + r, y + r, '#ffd23c', '#d98a00', 1)
def cloud(d, x=8, y=12, c='#f2f6fb', o='#8096b4'):
    for a, e in ((o, 1), (c, 0)): el(d, x - e, y + 5 - e, x + 13 + e, y + 17 + e, a); el(d, x + 7 - e, y - e, x + 22 + e, y + 16 + e, a); el(d, x + 16 - e, y + 4 - e, x + 30 + e, y + 17 + e, a); rc(d, x + 6, y + 9, x + 24, y + 17 + e, a)
wx('sun', lambda d: sun(d)); wx('pc', lambda d: (sun(d, 15, 13, 7), cloud(d, 10, 13))); wx('cloud', lambda d: (cloud(d, 13, 5, '#d5dde8'), cloud(d, 5, 12))); wx('rain', lambda d: (cloud(d, 7, 5, '#c9d3e0'), [ln(d, [(x, 25), (x - 3, 33)], '#2a6ad0', 1.6) for x in (14, 21, 28, 35)])); wx('snow', lambda d: (cloud(d, 7, 4, '#dfe6ef'), [el(d, x - 1.5, y - 1.5, x + 1.5, y + 1.5, '#ffffff', '#6a8fc0', .6) for x, y in ((13, 26), (20, 30), (27, 26), (34, 30))])); wx('moon', lambda d: (el(d, 12, 5, 32, 25, '#fff2b8', '#c0a040', 1), el(d, 18, 2, 37, 20, '#ffffff'))); wx('fog', lambda d: [ln(d, [(6 + k % 2 * 3, 8 + k * 5), (38 - k % 2 * 3, 8 + k * 5)], '#9fb0c4', 2.4) for k in range(5)])

# ── CompuWave ──
def wave(w, h, *cs):
    im = vgrad(w * 2, h * 2, *cs); d = D(im)
    for k, (a, al, sp) in enumerate(((.24, 60, 3.1), (.3, 42, 2.2), (.18, 90, 4.2))): l = Image.new('RGBA', im.size, (0, 0, 0, 0)); D(l).line([(x, h * 1.15 + math.sin(x / (w * 2) * math.pi * sp + k * 1.3) * h * 2 * a) for x in range(0, w * 2, 3)], fill=(190, 225, 255, al + 40), width=3 + k); im.alpha_composite(l)
    return down(im, 2)
im = wave(470, 62, '#0a2a6b', '#1f67c9', '#58b2f2'); put(im, text('CompuWave', 'Trebuchet MS Bold', 34, '#ffffff', shadow='#06204f', pad=3), 12, 4); put(im, text('O N L I N E   9 . 0', 'Verdana', 10, '#cfe6ff', pad=1, ow=0), 20, 44); gif(im, S + 'compuwave/head.gif', transparent=False, colors=128, dither=True)
gif(wave(300, 62, '#0a2a6b', '#1f67c9', '#58b2f2'), S + 'compuwave/head2.gif', transparent=False, colors=128, dither=True)
p = crop(Image.open('assets/lib/ph/traffic_trails.jpg').convert('RGB'), 180, 116); jpg(digicam(p, grain=3), S + 'compuwave/promo_dsl.jpg', 55)
def cdrom():
    im = canvas(120, 120, k=3); d = D(im); d.ellipse((6, 6, 354, 354), fill=(216, 222, 232, 255), outline=(120, 130, 150, 255), width=3)
    for a in range(0, 360, 4): d.pieslice((12, 12, 348, 348), a, a + 4, fill=tuple(int(195 + 50 * math.sin(math.radians(a * 2 + o))) for o in (0, 120, 240)) + (255,))
    d.ellipse((14, 14, 346, 346), fill=(31, 103, 201, 235)); d.ellipse((118, 118, 242, 242), fill=(226, 230, 238, 255), outline=(130, 140, 160, 255), width=3); d.ellipse((152, 152, 208, 208), fill=(255, 255, 255, 255), outline=(130, 140, 160, 255), width=3); im = down(im, 3); put(im, text('CompuWave', 'Trebuchet MS Bold', 15, '#ffffff', pad=1, ow=0), 'c', 16); put(im, text('1099 HOURS', 'Arial Black', 11, '#ffe14a', pad=1, ow=0), 'c', 86); put(im, text('FREE!', 'Arial Black', 10, '#ffffff', pad=1, ow=0), 'c', 99); return im
gif(cdrom(), S + 'compuwave/cd.gif', colors=96)

# ── FileBarn ──
def barn(w=150, h=92):
    im = canvas(w, h, k=K); d = D(im); pg(d, [(14, 88), (14, 46), (28, 24), (56, 8), (84, 24), (98, 46), (98, 88)], '#b3271e', '#4a0c08'); pg(d, [(8, 50), (24, 22), (56, 3), (88, 22), (104, 50), (98, 50), (84, 26), (56, 10), (28, 26), (14, 50)], '#5a4a44', '#2a1c18'); rc(d, 38, 54, 74, 88, '#8a1a12', '#ffffff', 2); ln(d, [(38, 54), (74, 88)], '#ffffff', 2); ln(d, [(74, 54), (38, 88)], '#ffffff', 2); rc(d, 48, 26, 64, 40, '#3a0a06', '#ffffff', 2); rc(d, 112, 34, 136, 88, '#c9cdd2', '#555a60', 1); d.pieslice((112 * K, 20 * K, 136 * K, 48 * K), 180, 360, fill=(160, 166, 174, 255), outline=(85, 90, 96, 255), width=K); [ln(d, [(112, y), (136, y)], '#9aa0a8') for y in range(42, 88, 8)]
    for x in (18, 27, 78, 88): ln(d, [(x, 50), (x, 88)], '#8a1a12')
    return down(im, K)
im = canvas(440, 92, '#f7e3a8'); put(im, barn(), 4, 0); put(im, text('File', 'Impact', 52, '#b3271e', shadow='#d9b860', pad=3), 158, 6); put(im, text('Barn', 'Impact', 52, '#3a5a1e', shadow='#d9b860', pad=3), 246, 6); put(im, text("If it ain't here, it ain't worth stackin'.", 'Georgia Italic', 13, '#6a4a10', pad=1, ow=0), 166, 70); gif(im, S + 'filebarn/head.gif', transparent=False, colors=96)
def bale(on=True, s=24):
    im = canvas(24, 18, k=K); d = D(im); a, b, c = ('#e6bd3a', '#a87a10', '#f6dd82') if on else ('#e6e0cc', '#c4bda4', '#f3efe2'); rc(d, 1, 3, 22, 16, a, b, 1); [ln(d, [(x, 4 + (x * 7 % 3)), (x + 3, 15 - (x * 5 % 4))], c if x % 2 else b, .7) for x in range(3, 20, 2)]; ln(d, [(7, 3), (7, 16)], '#c03a2a' if on else '#d0c8b4', 1.2); ln(d, [(16, 3), (16, 16)], '#c03a2a' if on else '#d0c8b4', 1.2); return down(im, K)
gif(bale(), S + 'filebarn/bale.gif', transparent=True, colors=24); gif(bale(False), S + 'filebarn/bale0.gif', transparent=True, colors=12)
im = canvas(150, 34, k=3); d = D(im); d.rounded_rectangle((3, 3, 447, 99), 24, fill=(60, 120, 30, 255), outline=(20, 60, 10, 255), width=5); d.rounded_rectangle((14, 10, 436, 46), 18, fill=(112, 176, 64, 255)); im = down(im, 3); put(im, text('DOWNLOAD NOW', 'Arial Black', 12, '#ffffff', shadow='#1a4008', pad=2, ow=0), 'c', 6); gif(im, S + 'filebarn/dl.gif', colors=48)
for n, f in {'chat': lambda d: (el(d, 2, 3, 22, 18, '#9fd0ff', '#2a5a9a', 1), pg(d, [(6, 15), (5, 22), (12, 17)], '#9fd0ff')), 'media': lambda d: (ln(d, [(8, 18), (8, 4), (19, 2), (19, 16)], '#3a2a7a', 2), el(d, 3, 15, 9, 21, '#3a2a7a'), el(d, 14, 13, 20, 19, '#3a2a7a')), 'games': lambda d: (rc(d, 2, 8, 22, 18, '#777f8a', '#333a44', 1), ln(d, [(5, 13), (10, 13)], '#111111', 1.6), ln(d, [(7.5, 10.5), (7.5, 15.5)], '#111111', 1.6), el(d, 14, 10, 17, 13, '#e03a2a'), el(d, 18, 13, 21, 16, '#3a8ae0')), 'util': lambda d: (ln(d, [(5, 20), (17, 7)], '#8a8f96', 3.4), el(d, 13, 2, 23, 12, '#8a8f96'), el(d, 17, 1, 24, 7, '#f7e3a8')), 'desk': lambda d: (rc(d, 2, 3, 22, 17, '#dcd8c6', '#666666', 1), rc(d, 4, 5, 20, 15, '#3a8ae0'), rc(d, 8, 19, 16, 21, '#999999')), 'web': lambda d: (el(d, 2, 2, 22, 22, '#5ab0f0', '#1a4a8a', 1), pg(d, [(6, 7), (12, 5), (13, 11), (8, 13)], '#4aa63a'), pg(d, [(14, 12), (19, 11), (17, 18), (13, 17)], '#4aa63a')), 'odd': lambda d: (el(d, 3, 3, 21, 21, '#ffe14a', '#8a6a00', 1), el(d, 7, 8, 10, 11, '#111111'), el(d, 14, 8, 17, 11, '#111111'), ln(d, [(8, 16), (12, 15), (17, 17)], '#111111', 1.3))}.items(): im = canvas(24, 24, k=K); f(D(im)); gif(down(im, K), S + f'filebarn/c_{n}.gif', colors=32)

# ── Tunamp ──
def tuna(w=120, c1='#ffb52e', c2='#733c00'):
    im = canvas(120, 60, k=K); d = D(im); pg(d, [(86, 30), (116, 8), (109, 30), (116, 52)], c1, c2); pg(d, [(40, 12), (58, 2), (66, 13)], c1, c2); pg(d, [(44, 48), (52, 57), (62, 46)], c1, c2); el(d, 6, 10, 94, 50, c1, c2, 1.6); el(d, 14, 31, 84, 49, '#ffe3a0'); el(d, 18, 20, 30, 32, '#ffffff', c2, 1.2); el(d, 21, 23, 27, 29, '#111111'); ln(d, [(8, 35), (16, 38), (24, 36)], c2, 1.6); [d.arc(((44 + i * 12) * K, (18 + i) * K, (58 + i * 12) * K, (40 - i) * K), 300, 60, fill=rgb(c2) + (255,), width=K + 1) for i in range(3)]; d.arc((16 * K, 2 * K, 44 * K, 38 * K), 190, 350, fill=(40, 40, 50, 255), width=3 * K); rc(d, 12, 18, 18, 30, '#28282f'); rc(d, 40, 18, 47, 30, '#28282f'); im = down(im, K); return im.resize((w, w // 2), Image.LANCZOS)
im = vgrad(760, 84, '#3c4466', '#1a1e30', '#0c0e18'); put(im, tuna(140), 12, 8); put(im, text('TUNAMP', 'Arial Black', 42, '#ffb52e', shadow='#000000', gradient=['#fff1c8', '#ffb52e', '#c86a00'], pad=3), 164, 8); put(im, text('It really dries the llama\'s mouth out.', 'Verdana', 11, '#9aa6cc', pad=1, ow=0), 172, 62); [D(im).rectangle((560 + i * 9, 74 - h_, 566 + i * 9, 74), fill=(25, 240, 30, 255) if h_ < 40 else (255, 120, 40, 255)) for i, h_ in enumerate([12, 30, 48, 56, 38, 50, 28, 36, 44, 20, 32, 24, 12, 26, 18, 8, 14, 6, 10])]; gif(im, S + 'tunamp/head.gif', transparent=False, colors=128)
gif(tuna(64), S + 'tunamp/tuna.gif', colors=32)
import glob
SH = os.environ.get('SHOTS', '/tmp/claude-0/s/509893831527/scratchpad/s')
for f in glob.glob(SH + '/pl_*.png'): i = Image.open(f).convert('RGB'); jpg(i.resize((206, round(i.height * 206 / i.width)), Image.LANCZOS), S + 'tunamp/skin_' + os.path.basename(f)[3:-4] + '.jpg', 62)

# ── Blip ──
def blob(d, x, y, c, o, s=1): el(d, x - 7 * s, y - 14 * s, x + 7 * s, y, c, o, 1); d.pieslice(((x - 13 * s) * K, (y - 1 * s) * K, (x + 13 * s) * K, (y + 30 * s) * K), 180, 360, fill=rgb(c) + (255,), outline=rgb(o) + (255,), width=K)
im = canvas(330, 76, '#ffffff', k=1); b = canvas(70, 60, k=K); d = D(b); blob(d, 46, 26, '#7cc242', '#3a7a12', 1.05); blob(d, 26, 28, '#3a9ae8', '#0a4a9a', 1.3); put(im, down(b, K), 4, 8); put(im, text('blip', 'Trebuchet MS Bold', 52, '#1f6fd0', pad=2), 82, 0); put(im, text('messenger', 'Trebuchet MS', 25, '#7cc242', pad=2), 192, 27); gif(im, S + 'blip/logo.gif', transparent=False, colors=64)
im = vgrad(760, 150, '#dff0ff', '#a9d4fb'); [D(im).ellipse((x - r, 160 - r + y, x + r, 160 + r + y), outline=(255, 255, 255, 120), width=8) for x, y, r in ((610, -50, 120), (610, -50, 80), (610, -50, 40))]; b = canvas(150, 130, k=K); d = D(b); blob(d, 104, 52, '#7cc242', '#3a7a12', 2.1); blob(d, 56, 54, '#3a9ae8', '#0a4a9a', 2.6); put(im, down(b, K), 560, 22); put(im, text('Talk now.', 'Trebuchet MS Bold', 36, '#0a4a9a', pad=2), 24, 18); put(im, text('Type faster than your mom can pick up the phone.', 'Trebuchet MS', 17, '#2a5a8a', pad=2), 26, 66); gif(im, S + 'blip/hero.gif', transparent=False, colors=96, dither=True)

# ── Casement ──
def sash(d, ox=0, oy=0):
    q = lambda *p: [(x + ox, y + oy) for x, y in p]
    pg(d, q((3, 10), (22, 5), (22, 43), (3, 38)), '#f4ead0', '#6b5320'); pg(d, q((6.5, 13), (19, 9.7), (19, 22.5), (6.5, 23.3)), '#5aa8ee'); pg(d, q((6.5, 26.2), (19, 25.5), (19, 38.3), (6.5, 35)), '#6abf3a'); pg(d, q((26, 5), (45, 10), (45, 38), (26, 43)), '#f4ead0', '#6b5320'); pg(d, q((29, 9.7), (41.5, 13), (41.5, 23.3), (29, 22.5)), '#ffb84a'); pg(d, q((29, 25.5), (41.5, 26.2), (41.5, 35), (29, 38.3)), '#6abf3a')
im = vgrad(300, 52, '#ffffff', '#ffffff'); b = canvas(48, 48, k=K); sash(D(b)); put(im, down(b, K), 6, 2); put(im, text('Casement', 'Trebuchet MS Bold', 27, '#1c3f7c', pad=1, ow=0), 62, 4); put(im, text('S O F T W A R E', 'Verdana', 9, '#6b7a94', pad=1, ow=0), 66, 36); gif(im, S + 'casement/logo.gif', transparent=False, colors=64)
im = crop(Image.open('assets/lib/ph/skylight.jpg' if False else 'assets/lib/ph/clouds.jpg').convert('RGB'), 380, 170); g = vgrad(380, 170, '#0a2a6b', '#2f6fd0'); im = Image.blend(im.convert('RGBA'), g, .38); put(im, text('Open a Casement.', 'Trebuchet MS Bold', 27, '#ffffff', shadow='#0a2040', pad=3), 14, 90); put(im, text('Let some air in.', 'Trebuchet MS', 18, '#dbe9ff', shadow='#0a2040', pad=2), 18, 126); jpg(im, S + 'casement/hero.jpg', 62)
def box(t, s, c1, c2, f):
    im = canvas(104, 124, k=3); d = D(im); d.polygon([(15, 30), (225, 12), (225, 342), (15, 360)], fill=rgb(c1) + (255,)); d.polygon([(225, 12), (294, 42), (294, 318), (225, 342)], fill=rgb(c2) + (255,)); im = down(im, 3); put(im, text(t, 'Trebuchet MS Bold', 11, '#ffffff', pad=1, ow=0), 8, 90); put(im, text(s, 'Trebuchet MS', 10, '#ffffff', pad=1, ow=0), 8, 103); b = canvas(48, 48, k=K); sash(D(b)); put(im, down(b, K), 16, 26); gif(im, S + f'casement/{f}.gif', colors=64)
box('Casement', 'XP Home', '#2a6ad0', '#12408c', 'box_xp'); box('Casement', 'Office 2003', '#d9721e', '#8a4206', 'box_office'); box('Works', 'Mostly 8', '#5a9a2a', '#2c5a0c', 'box_works')

# ── DeskCandy ──
im = canvas(760, 96, '#ff4f9a'); d = D(im); [d.polygon([(x, 0), (x + 24, 0), (x - 24, 96), (x - 48, 96)], fill=(255, 130, 184, 255)) for x in range(0, 860, 48)]; d.rectangle((0, 84, 760, 96), fill=(90, 20, 70, 255)); put(im, text('DeskCandy', 'Comic Sans MS Bold', 52, '#ffffff', outline='#8a1060', ow=3, shadow='#5a0a40', pad=5), 86, 4)
c = canvas(80, 80, k=K); d = D(c); pg(d, [(16, 40), (0, 24), (2, 56)], '#ffe14a', '#8a5a00'); pg(d, [(60, 40), (78, 24), (76, 56)], '#ffe14a', '#8a5a00'); el(d, 14, 16, 62, 64, '#36c5e0', '#0a5a70', 1.5); [d.pieslice((16 * K, 18 * K, 60 * K, 62 * K), a, a + 30, fill=(255, 255, 255, 255)) for a in range(0, 360, 60)]; el(d, 20, 22, 36, 34, '#ffffff'); put(im, down(c, K), 6, 4); put(im, text('wallpaper * screensavers * skins * sugar', 'Comic Sans MS', 13, '#ffe9f3', shadow='#8a1060', pad=2), 404, 46); gif(im, S + 'deskcandy/head.gif', transparent=False, colors=64)

# ── GeoPlots ──
im = vgrad(460, 74, '#8fd0f5', '#dff3ff'); d = D(im); d.ellipse((-60, 46, 300, 160), fill=(90, 176, 70, 255)); d.ellipse((180, 52, 620, 180), fill=(66, 150, 54, 255))
for x, y, c in ((20, 34, '#e05a3a'), (54, 30, '#f0c040'), (330, 40, '#5a8ae0'), (364, 36, '#e08ab8'), (398, 40, '#f4f0e0')): d.rectangle((x, y, x + 24, y + 20), fill=rgb(c) + (255,), outline=(60, 50, 40, 255)); d.polygon([(x - 4, y), (x + 12, y - 13), (x + 28, y)], fill=(110, 60, 40, 255), outline=(50, 30, 20, 255)); d.rectangle((x + 9, y + 9, x + 15, y + 20), fill=(80, 50, 30, 255))
put(im, text('GeoPlots', 'Georgia Bold', 44, '#1a4a9a', outline='#ffffff', ow=2, shadow='#6a9ac0', pad=4), 92, 6); gif(im, S + 'geoplots/logo.gif', transparent=False, colors=96, dither=True)
HOODS = {'SunsetStrip': ('#ff8a4a', '#8a2a6a', 'palm'), 'EnchantedForest': ('#a8e08a', '#2a6a3a', 'tree'), 'Cloudland': ('#cfe8ff', '#8ab8f0', 'cloud'), 'MidnightRow': ('#3a2a5a', '#0a0a1a', 'moon'), 'Arcadia': ('#2a2a7a', '#0a0a2a', 'inv'), 'Heartland': ('#ffe9a0', '#8ac060', 'house'), 'PetPark': ('#bfe8a0', '#5aa84a', 'paw'), 'Chapel': ('#fff4f8', '#f0c0d4', 'heart'), 'Observatory': ('#1a2a5a', '#06081c', 'star'), 'MuseumMile': ('#efe6d0', '#b8a070', 'col'), 'GarageRow': ('#9aa4b0', '#5a6470', 'car'), 'ComputerAlley': ('#bfe0d0', '#3a8a7a', 'pc')}
for n, (a, b, k_) in HOODS.items():
    im = vgrad(72 * K, 54 * K, a, b); d = D(im)
    if k_ == 'palm': el(d, 24, 14, 50, 40, '#ffe14a'); rc(d, 0, 38, 72, 54, '#3a1a4a'); ln(d, [(18, 54), (21, 24)], '#1a0a1a', 3); [ln(d, [(21, 24), (21 + math.cos(t) * 13, 24 + math.sin(t) * 9)], '#1a0a1a', 2.4) for t in (-2.9, -2.2, -1.2, -.5, .2, 2.8)]
    if k_ == 'tree': [pg(d, [(x, 46), (x + 11, 12 + y), (x + 22, 46)], '#1a5a2a', '#0a3a14') for x, y in ((6, 6), (40, 2), (23, 0))]; [el(d, x, y, x + 3, y + 3, '#fff6a0') for x, y in ((12, 10), (60, 16), (34, 4), (52, 6))]
    if k_ == 'cloud': cloud(d, 8, 20, '#ffffff', '#a8c8ee'); cloud(d, 34, 8, '#ffffff', '#a8c8ee'); d.arc((40 * K, 4 * K, 60 * K, 12 * K), 0, 360, fill=(255, 215, 80, 255), width=2 * K)
    if k_ == 'moon': el(d, 40, 6, 62, 28, '#f4f0d0'); rc(d, 0, 34, 72, 54, '#000000'); [rc(d, x, y, x + 9, 54, '#0a0612') for x, y in ((4, 26), (17, 20), (32, 28), (48, 32))]; [rc(d, x, y, x + 2, y + 3, '#ffcf4a') for x, y in ((7, 30), (20, 26), (22, 36), (36, 34))]
    if k_ == 'inv': d2 = px(['..X..X..', '.XXXXXX.', 'XX.XX.XX', 'XXXXXXXX', 'X.XXXX.X', 'X.X..X.X'], {'X': '#5aff6a'}, 5 * K); im.alpha_composite(d2, (16 * K, 12 * K))
    if k_ == 'house': el(d, 50, 6, 62, 18, '#ffb02a'); rc(d, 20, 26, 48, 46, '#ffffff', '#6a5a4a', 1); pg(d, [(15, 27), (34, 11), (53, 27)], '#b03a2a'); rc(d, 30, 34, 38, 46, '#6a4a2a'); rc(d, 0, 45, 72, 54, '#5a9a3a')
    if k_ == 'paw': el(d, 26, 24, 46, 42, '#7a4a2a'); [el(d, x, y, x + 9, y + 12, '#7a4a2a') for x, y in ((16, 17), (26, 9), (37, 9), (47, 17))]
    if k_ == 'heart': el(d, 20, 12, 37, 30, '#e03a6a'); el(d, 34, 12, 51, 30, '#e03a6a'); pg(d, [(21.5, 25), (49.5, 25), (35.5, 44)], '#e03a6a')
    if k_ == 'star': [el(d, x, y, x + r, y + r, '#ffffff') for x, y, r in ((8, 8, 2), (20, 20, 1.3), (60, 10, 2), (50, 24, 1.3), (30, 6, 1.5), (14, 34, 1.2))]; d.pieslice((20 * K, 28 * K, 54 * K, 62 * K), 180, 360, fill=(200, 206, 216, 255)); rc(d, 34, 26, 39, 42, '#10142a')
    if k_ == 'col': pg(d, [(14, 20), (36, 8), (58, 20)], '#fffaf0', '#8a7a5a'); [rc(d, x, 21, x + 5, 42, '#fffaf0', '#8a7a5a', .6) for x in (17, 27, 38, 49)]; rc(d, 12, 42, 60, 47, '#fffaf0', '#8a7a5a', .6)
    if k_ == 'car': rc(d, 0, 40, 72, 54, '#3a3f46'); pg(d, [(10, 36), (14, 26), (26, 25), (32, 16), (48, 16), (55, 26), (63, 28), (64, 37)], '#d02a1a', '#4a0a04'); el(d, 15, 31, 27, 43, '#111111', '#aaaaaa', 2); el(d, 46, 31, 58, 43, '#111111', '#aaaaaa', 2); pg(d, [(30, 25), (35, 19), (46, 19), (50, 25)], '#bfe0f5')
    if k_ == 'pc': rc(d, 20, 8, 52, 34, '#dcd8c6', '#555555', 1); rc(d, 23, 11, 49, 30, '#0a3a6a'); [ln(d, [(25, y), (25 + w_, y)], '#5aff6a', 1.2) for y, w_ in ((14, 12), (18, 18), (22, 9), (26, 15))]; rc(d, 14, 37, 58, 45, '#dcd8c6', '#555555', 1)
    im = down(im, K); bevel(im, 1, '#ffffff', '#555555'); gif(im, S + f'geoplots/h_{n}.gif', transparent=False, colors=64)
print('ok')
