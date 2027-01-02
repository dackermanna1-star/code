"""The shared pile of GIFs every 2004 page borrowed from: assets/lib/*  (counters, smileys, board buttons, dividers, tiles, ads, 88x31s)."""
from lib import *
L = 'assets/lib/'
R = random.Random(4)
W_, H_ = 0, 0
def dr(im): d = ImageDraw.Draw(im); return d
def c4(c, a=255): return rgb(c) + (a,)

# ── counters ────────────────────────────────────────────────────────────────
SEG = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg'}
def seg(ch, on, off, bg):
    im = canvas(15, 20, bg); d = dr(im); S = {'a': (4, 2, 10, 3), 'b': (11, 4, 12, 8), 'c': (11, 11, 12, 15), 'd': (4, 16, 10, 17), 'e': (2, 11, 3, 15), 'f': (2, 4, 3, 8), 'g': (4, 9, 10, 10)}
    for k, b in S.items(): d.rectangle(b, fill=c4(on if k in SEG[ch] else off))
    return im
for n in '0123456789':
    gif(seg(n, '#ff2a1a', '#3a0000', '#000000'), f'{L}cnt/led{n}.gif', transparent=False, colors=4)
    gif(seg(n, '#39ff3c', '#003a06', '#000000'), f'{L}cnt/green{n}.gif', transparent=False, colors=4)
    im = vgrad(15, 20, '#1a1a1a', '#555555', '#101010'); t = text(n, 'Arial Bold', 15, '#ffffff', pad=0, ow=0); put(im, t, 'c', 'c'); dr(im).line([(0, 10), (14, 10)], fill=(0, 0, 0, 255)); dr(im).rectangle((0, 0, 14, 19), outline=(120, 120, 120, 255)); gif(im, f'{L}cnt/odo{n}.gif', transparent=False, colors=24)
    im = vgrad(16, 20, '#ffd6ef', '#ff8fd0'); put(im, text(n, 'Comic Sans MS Bold', 14, '#ffffff', outline='#d0207f', pad=0), 'c', 'c'); bevel(im, 1, '#fff', '#c05090'); gif(im, f'{L}cnt/pink{n}.gif', transparent=False, colors=24)
    im = canvas(16, 22, '#000'); put(im, text(n, 'Times New Roman Bold', 19, '#e8e4d0', shadow='#7a0000', pad=0, ow=0), 'c', 'c'); gif(im, f'{L}cnt/bones{n}.gif', transparent=False, colors=16)

# ── smileys (drawn big, shrunk to 17px) ─────────────────────────────────────
def face(k=8, col=('#fff27a', '#f0b400'), n=17):
    im = canvas(n, n, k=k); y, x = np.mgrid[0:n * k, 0:n * k]; c = n * k / 2; dist = np.hypot(x - c, y - c); g = np.clip(np.hypot(x - c * .7, y - c * .6) / (n * k * .62), 0, 1); a, b = np.array(rgb(col[0])), np.array(rgb(col[1])); arr = np.zeros((n * k, n * k, 4), np.uint8); arr[..., :3] = a + (b - a) * g[..., None]; arr[..., 3] = (dist < c - 1) * 255; arr[(dist < c - 1) & (dist > c - k * 1.05)] = (110, 70, 0, 255); return Image.fromarray(arr), ImageDraw.Draw(Image.fromarray(arr))
def em(name, *draws, col=('#fff27a', '#f0b400'), ms=180):
    k = 8; fr = []
    for f in draws: im, _ = face(k, col); d = ImageDraw.Draw(im); f(d, k, im); fr.append(down(im, k))
    gif(fr, f'{L}em/{name}.gif', ms=ms, colors=24)
B = (60, 35, 0, 255); Wt = (255, 255, 255, 255)
eye = lambda d, k, x, y, r=1.1: d.ellipse(((x - r) * k, (y - r * 1.4) * k, (x + r) * k, (y + r * 1.4) * k), fill=B)
eyes = lambda d, k, y=6.5: (eye(d, k, 6, y), eye(d, k, 11, y))
arcs = lambda d, k, b, a0, a1, w=1.2: d.arc([v * k for v in b], a0, a1, fill=B, width=int(w * k))
em('smile', lambda d, k, i: (eyes(d, k), arcs(d, k, (4, 5, 13, 13.5), 20, 160)))
em('grin', lambda d, k, i: (eyes(d, k, 6), d.chord([4 * k, 5 * k, 13 * k, 14 * k], 0, 180, fill=(140, 20, 10, 255), outline=B, width=k), d.rectangle((5 * k, 9.5 * k, 12 * k, 10.6 * k), fill=Wt)))
em('wink', lambda d, k, i: (eye(d, k, 6, 6.5), d.line((9.5 * k, 6.6 * k, 12.5 * k, 6.2 * k), fill=B, width=int(1.2 * k)), arcs(d, k, (4, 5, 13, 13.5), 20, 160)))
em('sad', lambda d, k, i: (eyes(d, k), arcs(d, k, (4.5, 10, 12.5, 17), 205, 335)))
em('tongue', lambda d, k, i: (eyes(d, k, 6), arcs(d, k, (4, 4, 13, 12), 15, 165), d.ellipse((8 * k, 10.5 * k, 12 * k, 15 * k), fill=(240, 80, 90, 255), outline=(150, 20, 30, 255), width=k // 2)))
def roll(px_, py_): return lambda d, k, i: ([(d.ellipse(((x - 2) * k, 4 * k, (x + 2) * k, 8 * k), fill=Wt, outline=B, width=k // 2), d.ellipse(((x - .8 + px_) * k, (5.2 + py_) * k, (x + .8 + px_) * k, (6.8 + py_) * k), fill=B)) for x in (5.9, 11.1)], d.line((6 * k, 12 * k, 11 * k, 12 * k), fill=B, width=k))
em('roll', *[roll(math.cos(a) * 1, math.sin(a) * 1) for a in np.linspace(math.pi, 3 * math.pi, 9)[:-1]], ms=150)
em('mad', lambda d, k, i: (eyes(d, k, 7), d.line((3.6 * k, 4 * k, 7.5 * k, 6 * k), fill=B, width=k), d.line((13.4 * k, 4 * k, 9.5 * k, 6 * k), fill=B, width=k), arcs(d, k, (5, 10.5, 12, 16), 205, 335)), col=('#ff9a5a', '#d82a10'))
lolf = lambda o: lambda d, k, i: (arcs(d, k, (4, 5, 8, 8), 180, 360, 1), arcs(d, k, (9, 5, 13, 8), 180, 360, 1), d.chord([4 * k, (5 + o) * k, 13 * k, (14 + o) * k], 0, 180, fill=(140, 20, 10, 255), outline=B, width=k))
em('lol', lolf(0), lolf(-1), ms=120)
em('cool', lambda d, k, i: (d.rectangle((3 * k, 5 * k, 14 * k, 6 * k), fill=(20, 20, 30, 255)), d.chord([3 * k, 2.5 * k, 8 * k, 9 * k], 0, 180, fill=(20, 20, 30, 255)), d.chord([9 * k, 2.5 * k, 14 * k, 9 * k], 0, 180, fill=(20, 20, 30, 255)), arcs(d, k, (5, 7, 13, 13.5), 20, 150)))
cryf = lambda t: lambda d, k, i: (eyes(d, k), arcs(d, k, (5, 10.5, 12, 17), 205, 335), [d.ellipse(((x - 1) * k, (8 + (t + q) % 6) * k, (x + 1) * k, (10.5 + (t + q) % 6) * k), fill=(70, 150, 255, 255)) for x, q in ((4.5, 0), (12.5, 3))])
em('cry', *[cryf(t) for t in range(0, 6)], ms=110)
em('confused', lambda d, k, i: (eye(d, k, 6, 6.5), eye(d, k, 11, 5.8, 1.5), d.line((5.5 * k, 12 * k, 8 * k, 11 * k, 9 * k, 12.3 * k, 12 * k, 11 * k), fill=B, width=k)))
em('eek', lambda d, k, i: ([(d.ellipse(((x - 2.1) * k, 3.5 * k, (x + 2.1) * k, 8 * k), fill=Wt, outline=B, width=k // 2), eye(d, k, x, 5.8, .8)) for x in (5.7, 11.3)], d.ellipse((6.7 * k, 10 * k, 10.3 * k, 14.3 * k), fill=(120, 20, 10, 255))), col=('#c8e0ff', '#5a90e8'))
k = 8; im = canvas(17, 17, k=k); d = dr(im); d.rounded_rectangle((1 * k, 8 * k, 5 * k, 16 * k), k, fill=(60, 110, 220, 255)); d.rounded_rectangle((5 * k, 7 * k, 15 * k, 15.5 * k), 2 * k, fill=(255, 205, 90, 255), outline=B, width=k // 2); d.polygon([(6 * k, 8 * k), (8.5 * k, 1 * k), (11 * k, 1.5 * k), (10.5 * k, 8 * k)], fill=(255, 205, 90, 255), outline=B); [d.line((9 * k, y * k, 15 * k, y * k), fill=(190, 130, 20, 255), width=k // 2) for y in (9.2, 11.4, 13.4)]; gif(down(im, k), f'{L}em/thumb.gif', colors=24)
def heart(n, c1='#ff5a7a', c2='#c8002a', k=8):
    y, x = np.mgrid[0:n * k, 0:n * k]; X = (x / (n * k) - .5) * 2.5; Y = -(y / (n * k) - .47) * 2.5; m = (X ** 2 + Y ** 2 - 1) ** 3 - X ** 2 * Y ** 3 < 0; g = np.clip(np.hypot(X + .4, Y - .5) / 1.6, 0, 1); a = np.zeros((n * k, n * k, 4), np.uint8); a[..., :3] = np.array(rgb(c1)) + (np.array(rgb(c2)).astype(float) - np.array(rgb(c1))) * g[..., None]; a[..., 3] = m * 255; im = Image.fromarray(a); dr(im).ellipse((n * k * .22, n * k * .2, n * k * .38, n * k * .34), fill=(255, 255, 255, 200)); return down(im, k)
gif(heart(15), f'{L}em/heart.gif', colors=24)

# ── message-board furniture ─────────────────────────────────────────────────
def sheet(w, h, c1, c2, dot=None, lock=False, pin=False, hot=False, ann=False):
    k = 6; im = canvas(w, h, k=k); d = dr(im); d.polygon([(3 * k, 2 * k), (12 * k, 2 * k), (15 * k, 5 * k), (15 * k, 15 * k), (3 * k, 15 * k)], fill=c4(c1), outline=c4('#404a5a')); d.polygon([(12 * k, 2 * k), (12 * k, 5 * k), (15 * k, 5 * k)], fill=c4('#ffffff'), outline=c4('#404a5a'))
    for y in (6, 8, 10, 12): d.line((5 * k, y * k, (11 if y == 12 else 13) * k, y * k), fill=c4(c2), width=k // 2 + 1)
    if hot: d.polygon([(9 * k, 17 * k), (5 * k, 13 * k), (8 * k, 11 * k), (8 * k, 7 * k), (12 * k, 10 * k), (13 * k, 8 * k), (16 * k, 13 * k), (13 * k, 17 * k)], fill=c4('#ff7a00')), d.polygon([(10 * k, 17 * k), (8 * k, 14 * k), (11 * k, 11 * k), (13 * k, 14 * k), (12 * k, 17 * k)], fill=c4('#ffe000'))
    if lock: d.arc((9 * k, 8 * k, 15 * k, 15 * k), 180, 360, fill=c4('#777'), width=k), d.rectangle((8 * k, 11 * k, 16 * k, 17 * k), fill=c4('#f0b818'), outline=c4('#6a4a00'))
    if pin: d.ellipse((10 * k, 1 * k, 17 * k, 7 * k), fill=c4('#e03020'), outline=c4('#700')), d.line((13.5 * k, 6 * k, 9 * k, 13 * k), fill=c4('#555'), width=k // 2)
    if ann: d.polygon([(4 * k, 9 * k), (15 * k, 3 * k), (15 * k, 15 * k)], fill=c4('#f0b818'), outline=c4('#6a4a00')), d.rectangle((2 * k, 7 * k, 5 * k, 11 * k), fill=c4('#c83020'))
    return down(im, k)
for n, a in {'new': ('#ffe9a8', '#e08a00', {}), 'old': ('#f4f6f9', '#a8b2c0', {}), 'hot': ('#f4f6f9', '#a8b2c0', dict(hot=True)), 'hotnew': ('#ffe9a8', '#e08a00', dict(hot=True)), 'lock': ('#e8eaee', '#b0b8c4', dict(lock=True)), 'sticky': ('#f4f6f9', '#a8b2c0', dict(pin=True)), 'ann': ('#f4f6f9', '#d0d6de', dict(ann=True))}.items(): gif(sheet(19, 18, a[0], a[1], **a[2]), f'{L}f_{n}.gif', colors=32)
for n, c1, c2 in (('fnew', '#ffd46a', '#e07a00'), ('fold', '#dfe5ec', '#8d9aab')):
    k = 4; im = canvas(32, 27, k=k); d = dr(im); d.rounded_rectangle((2 * k, 6 * k, 30 * k, 25 * k), 2 * k, fill=c4(c1), outline=c4('#39485c'), width=k); d.polygon([(2 * k, 7 * k), (4 * k, 3 * k), (13 * k, 3 * k), (16 * k, 7 * k)], fill=c4(c1), outline=c4('#39485c')); d.rectangle((6 * k, 10 * k, 26 * k, 22 * k), fill=Wt, outline=c4(c2)); [d.line((8 * k, y * k, 24 * k, y * k), fill=c4(c2), width=k // 2) for y in (13, 16, 19)]; gif(down(im, k), f'{L}f_{n}.gif', colors=32)
im = canvas(18, 9, '#fff'); d = dr(im); d.rectangle((0, 0, 17, 8), outline=c4('#7a8a9c')); d.rectangle((3, 2, 9, 6), fill=c4('#e8b030')); d.polygon([(11, 1), (15, 4), (11, 7)], fill=c4('#c03010')); gif(im, f'{L}f_last.gif', transparent=False, colors=8)
im = canvas(15, 15); d = dr(im); d.polygon([(1, 3), (5, 3), (7, 5), (13, 5), (13, 12), (1, 12)], fill=c4('#f5c63c'), outline=c4('#7a5a00')); gif(im, f'{L}f_open.gif', colors=8)
im = canvas(32, 32, k=4); d = dr(im)
for x, c in ((11, '#5b8fd8'), (21, '#e08a3a')): d.pieslice(((x - 9) * 4, 17 * 4, (x + 9) * 4, 43 * 4), 180, 360, fill=c4(c), outline=c4('#333')); d.ellipse(((x - 5) * 4, 6 * 4, (x + 5) * 4, 17 * 4), fill=c4('#ffd9a8'), outline=c4('#333'))
gif(down(im, 4), f'{L}f_who.gif', colors=32)
def bbtn(t, w, h, size=10):
    im = vgrad(w, h, '#ffffff', '#e4e8ec', '#c6ced8'); bevel(im, 1, '#98aab1', '#5a6a78'); put(im, text(t, 'Verdana Bold', size, '#3a5570', pad=0, ow=0), 'c', 'c'); return im
for n, t, w, h, s in (('bnew', 'new topic', 82, 25, 11), ('breply', 'post reply', 82, 25, 11), ('block', 'locked', 82, 25, 11), ('bquote', 'quote', 59, 18, 10)): gif(bbtn(t, w, h, s), f'{L}f_{n}.gif', transparent=False, colors=32)
for n, c in (('pnew', '#e8901a'), ('pold', '#c8ced6')): im = canvas(12, 9, '#fff'); d = dr(im); d.rectangle((1, 0, 10, 8), outline=c4('#667')); d.rectangle((3, 2, 8, 6), fill=c4(c)); gif(im, f'{L}f_{n}.gif', colors=6)
for n, c, e in (('on', '#4ad84a', '#1a701a'), ('off', '#b8b8b8', '#666')): im = canvas(13, 13, k=4); dr(im).ellipse((4, 4, 47, 47), fill=c4(c), outline=c4(e), width=4); dr(im).ellipse((14, 10, 26, 20), fill=(255, 255, 255, 190)); gif(down(im, 4), f'{L}f_{n}.gif', colors=12)
for n in range(1, 6):
    im = canvas(n * 9, 8); d = dr(im)
    for i in range(n): d.rectangle((i * 9, 0, i * 9 + 7, 7), fill=c4('#4a7ab8'), outline=c4('#223a5a')); d.line((i * 9 + 1, 1, i * 9 + 6, 1), fill=c4('#a8c8f0'))
    gif(im, f'{L}f_pips{n}.gif', colors=6)
for n, c in enumerate(('#c83a2a', '#3a6ac8', '#3aa04a', '#e0a020', '#8a4ab8')): gif(vgrad(4, 12, '#ffffff', c, c), f'{L}f_poll{n}.gif', transparent=False, colors=16)
gif(canvas(1, 1), f'{L}spacer.gif')

# ── dividers, bullets, badges ───────────────────────────────────────────────
def scroll(w, h, fn, n, name, ms=90, colors=48, tr=False): gif([fn(i) for i in range(n)], f'{L}{name}.gif', ms=ms, colors=colors, transparent=tr)
def rainbow(i, w=450, h=6):
    import colorsys; a = np.zeros((h, w, 3), np.uint8)
    for x in range(w): a[:, x] = [int(v * 255) for v in colorsys.hsv_to_rgb(((x / 150 + i / 10) % 1), .9, 1)]
    a[0] = a[0] // 2 + 127; a[-1] = a[-1] // 2; return Image.fromarray(a).convert('RGBA')
scroll(0, 0, rainbow, 10, 'div_rainbow', 80, 120)
def row(sprite, n, gap, w=420): im = canvas(w, sprite.height + 2); [put(im, sprite, int((w - n * gap) / 2 + i * gap + (gap - sprite.width) / 2), 1) for i in range(n)]; return im
gif([row(heart(13 if f == 0 else 15, '#ffb0d0', '#ff2a8a'), 18, 23) if f == 0 else row(heart(15, '#ffc8e0', '#ff4a9a'), 18, 23).crop((0, 1, 420, 16)) for f in (0,)], f'{L}div_hearts.gif', colors=24)
def star(n, c='#ffe030', e='#c08000', k=8, pts=5, inner=.45, rot=0):
    im = canvas(n, n, k=k); q = []
    for i in range(pts * 2): r = n * k / 2 * (1 if i % 2 == 0 else inner) * .97; a = -math.pi / 2 + rot + i * math.pi / pts; q.append((n * k / 2 + math.cos(a) * r, n * k / 2 + math.sin(a) * r))
    dr(im).polygon(q, fill=c4(c), outline=c4(e), width=k // 2); return down(im, k)
gif([row(star(13, c if (i + f) % 2 else '#ffffff'), 1, 20, 20) for f in (0,) for i, c in enumerate(['#ffe030'])], f'{L}star.gif', colors=16)
def starrow(f): im = canvas(420, 15); [put(im, star(13, ['#ffe030', '#ff6ab0', '#6ad0ff', '#8aff6a'][(i + f) % 4], '#555'), 6 + i * 21, 1) for i in range(20)]; return im
gif([starrow(f) for f in range(4)], f'{L}div_stars.gif', ms=250, colors=40)
def vine():
    im = canvas(420, 18, k=3); d = dr(im)
    pts = [(x, 27 + math.sin(x / 40) * 12) for x in range(0, 1260, 4)]; d.line(pts, fill=c4('#2e8a2e'), width=6)
    for i, x in enumerate(range(10, 1250, 34)): y = 27 + math.sin(x / 40) * 12; s = -1 if i % 2 else 1; d.ellipse((x, min(y, y + s * 20), x + 22, max(y, y + s * 20)), fill=c4('#4ab84a'), outline=c4('#1e6a1e')); (i % 4 == 0) and d.ellipse((x - 9, y - 9, x + 9, y + 9), fill=c4('#e83a6a'), outline=c4('#8a1030'))
    return down(im, 3)
gif(vine(), f'{L}div_vine.gif', colors=40)
def blood(f):
    im = canvas(440, 34); d = dr(im); d.rectangle((0, 0, 439, 6), fill=c4('#8a0000')); r = random.Random(7)
    for x in range(2, 438, 7): L_ = r.randint(4, 24); o = (f * r.choice((1, 2)) + r.randint(0, 8)) % 9; h = 6 + L_ + (o if L_ > 14 else 0) * .6; d.rectangle((x, 5, x + 3, h), fill=c4('#9c0000')); d.ellipse((x - 1, h - 3, x + 4, h + 3), fill=c4('#b00000')); d.line((x, 5, x, h), fill=c4('#d83030'))
    return im
gif([blood(f) for f in range(9)], f'{L}div_blood.gif', ms=130, colors=16)
im = vgrad(450, 5, '#ffffff', '#3a7ae0', '#0a2a6a'); gif(im, f'{L}div_blue.gif', transparent=False); im = vgrad(450, 5, '#fff6c8', '#d8a020', '#6a4a00'); gif(im, f'{L}div_gold.gif', transparent=False); gif(vgrad(450, 4, '#eeeeee', '#888888', '#333333'), f'{L}div_silver.gif', transparent=False)
def constr(f): im = canvas(440, 16, '#ffd800'); d = dr(im); [d.polygon([(x + f * 4, 0), (x + 14 + f * 4, 0), (x - 2 + f * 4, 16), (x - 16 + f * 4, 16)], fill=c4('#111')) for x in range(-40, 480, 28)]; return im
gif([constr(f) for f in range(7)], f'{L}div_construct.gif', ms=90, transparent=False, colors=6)
def flames(f, w=420, h=34):
    b = fbm(w, 96, 26, 4, 5); y0 = (f * 12) % 96; n = np.roll(b, -y0, 0)[:h]; g = np.linspace(-.25, 1.15, h)[:, None]; v = n * .75 + g * .62 - .32; im = ramp(v * 1.5, '#300000', '#c81800', '#ff7a00', '#ffe040', '#fffbe0').convert('RGBA'); a = np.asarray(im).copy(); a[..., 3] = (v > .12) * 255; return Image.fromarray(a)
gif([flames(f) for f in range(8)], f'{L}div_flames.gif', ms=90, colors=40)
for n, c in {'red': '#e02010', 'blue': '#2050e0', 'green': '#20a020', 'purple': '#9030d0', 'pink': '#ff50b0', 'gold': '#e8b020', 'silver': '#b8b8c0', 'black': '#333333'}.items():
    k = 6; N = 12 * k; y, x = np.mgrid[0:N, 0:N]; cc = N / 2; dd = np.hypot(x - cc, y - cc); g = np.clip(np.hypot(x - N * .33, y - N * .3) / (N * .7), 0, 1); a = np.zeros((N, N, 4), np.uint8); C = np.array(rgb(c)).astype(float); a[..., :3] = np.clip(np.where(g[..., None] < .35, 255 + (C - 255) * (g[..., None] / .35), C * (1 - (g[..., None] - .35) * .9)), 0, 255); a[..., 3] = (dd < cc - 2) * 255; gif(down(Image.fromarray(a), k), f'{L}ball_{n}.gif', colors=24)
def badge(t, cols, fn='Impact', sz=17, w=None, rays=True, bg='#e02010'):
    fr = []
    for i, c in enumerate(cols): tx = text(t, fn, sz, c, outline='#000', pad=3); fr.append(tx)
    return fr
gif(badge('NEW!', ['#ffff00', '#ff3010', '#ffffff', '#ff3010'], sz=16), f'{L}new.gif', ms=200, colors=32)
gif(badge('HOT', ['#ffec40', '#ff9a10', '#ff3a00'], sz=16), f'{L}hot.gif', ms=140, colors=32); gif(badge('COOL!', ['#a0f0ff', '#3aa0ff', '#1050e0'], sz=16), f'{L}cool.gif', ms=200, colors=32); gif(badge('UPDATED', ['#40ff40', '#109010'], 'Arial Bold', 11), f'{L}updated.gif', ms=450, colors=24); gif(badge('FREE', ['#ff2020', '#ffff20'], sz=18), f'{L}free.gif', ms=260, colors=32)
# construction worker sign
def sign(f):
    k = 4; im = canvas(64, 64, k=k); d = dr(im); d.polygon([(32 * k, 2 * k), (62 * k, 32 * k), (32 * k, 62 * k), (2 * k, 32 * k)], fill=c4('#ffc800'), outline=c4('#000'), width=2 * k); d.polygon([(32 * k, 6 * k), (58 * k, 32 * k), (32 * k, 58 * k), (6 * k, 32 * k)], outline=c4('#000'), width=k); a = f * 5
    d.ellipse((27 * k, 15 * k, 34 * k, 22 * k), fill=c4('#000')); d.line((29 * k, 23 * k, 26 * k, 35 * k), fill=c4('#000'), width=5 * k); d.line((26 * k, 35 * k, 31 * k, 46 * k), fill=c4('#000'), width=3 * k); d.line((26 * k, 35 * k, 20 * k, 46 * k), fill=c4('#000'), width=3 * k); d.line((29 * k, 25 * k, 37 * k, (31 - a / 2) * k), fill=c4('#000'), width=3 * k); d.line((26 * k, (22 + a / 3) * k, 44 * k, (40 - a) * k), fill=c4('#000'), width=int(1.6 * k)); d.pieslice((38 * k, (38 - a) * k, 50 * k, (46 - a) * k), 180, 360, fill=c4('#000')); d.pieslice((36 * k, 40 * k, 54 * k, 56 * k), 190, 350, fill=c4('#000')); return down(im, k)
gif([sign(0), sign(1), sign(2), sign(1)], f'{L}construction.gif', ms=200, colors=16)
# envelope
def env(f):
    k = 4; im = canvas(40, 34, k=k); d = dr(im); o = [0, 4, 9, 13, 13, 9, 4][f]
    if o: d.rectangle((6 * k, (14 - o) * k, 34 * k, 26 * k), fill=Wt, outline=c4('#667')); [d.line((10 * k, (17 - o + y) * k, 30 * k, (17 - o + y) * k), fill=c4('#88a'), width=k // 2) for y in (0, 3, 6)]
    d.polygon([(2 * k, 14 * k), (20 * k, 25 * k), (38 * k, 14 * k), (38 * k, 32 * k), (2 * k, 32 * k)], fill=c4('#fff3b8'), outline=c4('#7a5a10'), width=k); d.line((2 * k, 32 * k, 16 * k, 23 * k), fill=c4('#b89a40'), width=k // 2); d.line((38 * k, 32 * k, 24 * k, 23 * k), fill=c4('#b89a40'), width=k // 2)
    if not o: d.polygon([(2 * k, 14 * k), (38 * k, 14 * k), (20 * k, 25 * k)], fill=c4('#ffe88a'), outline=c4('#7a5a10'), width=k)
    return down(im, k)
gif([env(f) for f in range(7)], f'{L}email.gif', ms=150, colors=32)
def at(f): w = abs(math.cos(f * math.pi / 8)); t = text('@', 'Times New Roman Bold', 34, '#3050ff' if f < 4 else '#2038b0', outline='#fff', pad=1); im = canvas(42, 42); t = t.resize((max(3, int(t.width * w)), t.height), Image.LANCZOS); return put(im, t, 'c', 'c')
gif([at(f) for f in range(8)], f'{L}at.gif', ms=90, colors=32)
# spinning globe (orthographic noise continents)
LAND = fbm(256, 128, 52, 5, 21)
def globe(f, N=48, k=3):
    M = N * k; y, x = np.mgrid[0:M, 0:M]; X = (x / M - .5) * 2.08; Y = (y / M - .5) * 2.08; r2 = X * X + Y * Y; m = r2 < 1; Z = np.sqrt(np.clip(1 - r2, 0, 1)); lon = np.arctan2(X, Z) + f / 12 * 2 * math.pi; lat = np.arcsin(np.clip(Y, -1, 1)); v = LAND[((lat / math.pi + .5) * 127).astype(int) % 128, ((lon / (2 * math.pi)) * 256).astype(int) % 256]; s = np.clip(Z * .85 + (-X - Y) * .25 + .15, .1, 1.15); a = np.zeros((M, M, 4), np.uint8); land = v > .53; col = np.where(land[..., None], np.array([60, 170, 60]), np.array([40, 110, 230])); col = np.where((np.abs(lat) > 1.25)[..., None], np.array([240, 245, 255]), col); a[..., :3] = np.clip(col * s[..., None] + 90 * np.clip(s - .85, 0, 1)[..., None], 0, 255); a[..., 3] = m * 255; return down(Image.fromarray(a), k)
gif([globe(f) for f in range(12)], f'{L}globe.gif', ms=110, colors=64)
def spinstar(f): w = math.cos(f * math.pi / 8); s = star(30, '#ffe84a' if w > 0 else '#d8a010', '#a06800'); im = canvas(32, 32); s = s.resize((max(2, int(30 * abs(w))), 30), Image.LANCZOS); return put(im, s, 'c', 'c')
gif([spinstar(f) for f in range(16)], f'{L}spinstar.gif', ms=70, colors=24)
def candle(f):
    k = 4; im = canvas(28, 60, k=k); d = dr(im); d.rectangle((8 * k, 24 * k, 20 * k, 56 * k), fill=c4('#fff4dc'), outline=c4('#c8a878')); d.ellipse((8 * k, 21 * k, 20 * k, 27 * k), fill=c4('#fffaf0'), outline=c4('#c8a878')); d.rectangle((9 * k, 27 * k, 12 * k, 40 * k), fill=c4('#fffdf8')); d.ellipse((4 * k, 53 * k, 24 * k, 59 * k), fill=c4('#d8a830'), outline=c4('#7a5a00')); d.line((14 * k, 24 * k, 14 * k, 19 * k), fill=c4('#333'), width=k); dx = [0, 1, 0, -1][f] * k; h = [0, 2, 1, 3][f] * k
    d.polygon([(14 * k + dx, 3 * k + h), (18 * k, 14 * k), (14 * k, 21 * k), (10 * k, 14 * k)], fill=c4('#ff9a10')); d.ellipse((10 * k, 11 * k, 18 * k, 21 * k), fill=c4('#ffb020')); d.ellipse((12 * k, 12 * k, 16 * k, 20 * k), fill=c4('#fff8b0')); return down(im, k)
gif([candle(f) for f in range(4)], f'{L}candle.gif', ms=130, colors=40)
def torch(f): im = canvas(26, 64); fl = flames(f * 2, 26, 36); a = np.asarray(fl).copy(); y, x = np.mgrid[0:36, 0:26]; a[..., 3] = np.where((np.hypot((x - 13) / (4 + y * .28), (y - 24) / 26) < 1), a[..., 3], 0); put(im, Image.fromarray(a), 0, 0); d = dr(im); d.polygon([(8, 32), (18, 32), (15, 62), (11, 62)], fill=c4('#7a4a1a'), outline=c4('#3a2008')); d.rectangle((6, 30, 20, 34), fill=c4('#888'), outline=c4('#333')); return im
gif([torch(f) for f in range(4)], f'{L}torch.gif', ms=100, colors=40)
SK = ["....XXXXXXXX....", "..XXWWWWWWWWXX..", ".XWWWWWWWWWWWWX.", ".XWWWWWWWWWWWWX.", "XWWWWWWWWWWWWWWX", "XWWRRRWWWWRRRWWX", "XWRRRRRWWRRRRRWX", "XWRRRRRWWRRRRRWX", "XWWRRRWWWWRRRWWX", ".XWWWWWXXWWWWWX.", "..XWWWWXXWWWWX..", "...XWWWWWWWWX...", "...XWXWXXWXWX...", "...XWXWXXWXWX...", "....XXXXXXXX...."]
gif([px(SK, {'X': '#222', 'W': '#eee', 'R': c}, 2) for c in ('#300', '#900', '#f00', '#900')], f'{L}skull.gif', ms=180, colors=8)
def butter(f): w = [1, .7, .3, .7][f]; k = 4; im = canvas(40, 34, k=k); d = dr(im); [(d.ellipse((20 * k + s * 2 * k - (s < 0) * 15 * w * k, 2 * k, 20 * k + s * 2 * k + (s > 0) * 15 * w * k, 18 * k), fill=c4('#d060ff'), outline=c4('#501070'), width=k), d.ellipse((20 * k + s * 2 * k - (s < 0) * 11 * w * k, 16 * k, 20 * k + s * 2 * k + (s > 0) * 11 * w * k, 31 * k), fill=c4('#70b0ff'), outline=c4('#102070'), width=k)) for s in (-1, 1)]; d.ellipse((18.5 * k, 6 * k, 21.5 * k, 29 * k), fill=c4('#222')); return down(im, k)
gif([butter(f) for f in range(4)], f'{L}butterfly.gif', ms=110, colors=32)
def note(f): t = text('\u266b', 'Arial', 30, ['#ff40a0', '#40a0ff', '#40d040', '#ffb020'][f], outline='#fff', pad=2); im = canvas(34, 40); return put(im, t, 'c', [2, 6, 2, 0][f])
NOTE = ["......XXXXXX", "......XXXXXX", "......X....X", "......X....X", "......X....X", "......X....X", "......X....X", "..XXX.X.XXXX", ".XXXXXXXXXXX", ".XXXXX.XXXX.", "..XXX...XX.."]
gif([put(canvas(30, 32), px(NOTE, {'X': c}, 2), 3, y) for c, y in (('#ff40a0', 2), ('#40a0ff', 7), ('#40c040', 3), ('#ffb020', 8))], f'{L}note.gif', ms=220, colors=12)
def welcome(f):
    im = canvas(300, 64, '#200040'); t = text('WELCOME', 'Arial Black', 36, '#fff', gradient=['#ffff80', '#ff9020', '#e02060'], outline='#000', pad=2); put(im, t, 'c', 'c'); d = dr(im); pts = [(x, y) for x in range(5, 298, 12) for y in (4, 59)] + [(x, y) for y in range(15, 55, 11) for x in (4, 295)]
    for i, (x, y) in enumerate(pts): on = (i + f) % 3 == 0; d.ellipse((x - 3, y - 3, x + 3, y + 3), fill=c4('#fff8a0' if on else '#a05010'))
    return im
gif([welcome(f) for f in range(3)], f'{L}welcome.gif', ms=160, colors=48, transparent=False)
def label(t, name, c1='#4a90ff', c2='#1030a0', fn='Verdana Bold', w=None, tc='#fff', sz=12):
    tx = text(t, fn, sz, tc, shadow='#000000', pad=2, ow=0); w = w or tx.width + 24; im = vgrad(w, 26, c1, c2); bevel(im, 2, '#ffffff', '#202040'); put(im, tx, 'c', 'c'); gif(im, f'{L}{name}.gif', transparent=False, colors=40)
for t, n, a, b in (('Home', 'btn_home', '#4a90ff', '#1030a0'), ('E-Mail Me', 'btn_email', '#ff9a4a', '#b03000'), ('Sign My Guestbook', 'btn_sign', '#5ad05a', '#0a6a0a'), ('View My Guestbook', 'btn_view', '#c070ff', '#5010a0'), ('Next', 'btn_next', '#c8c8c8', '#6a6a6a'), ('Back', 'btn_back', '#c8c8c8', '#6a6a6a'), ('Links', 'btn_links', '#4a90ff', '#1030a0'), ('Photos', 'btn_photos', '#4a90ff', '#1030a0'), ('About Me', 'btn_about', '#4a90ff', '#1030a0')): label(t, n, a, b)
def sparkle(f): im = canvas(24, 24); s = [5, 11, 17, 11][f]; c = ['#ffffff', '#fff8b0', '#ffffff', '#b0e8ff'][f]; d = dr(im); d.polygon([(12, 12 - s // 2), (13, 11), (12 + s // 2, 12), (13, 13), (12, 12 + s // 2), (11, 13), (12 - s // 2, 12), (11, 11)], fill=c4(c)); return im
gif([sparkle(f) for f in range(4)], f'{L}sparkle.gif', ms=140, colors=8)
def rose():
    k = 4; im = canvas(40, 70, k=k); d = dr(im); d.line([(20 * k, 20 * k), (21 * k, 45 * k), (18 * k, 68 * k)], fill=c4('#1e7a1e'), width=3 * k); d.ellipse((21 * k, 36 * k, 37 * k, 46 * k), fill=c4('#2e9a2e'), outline=c4('#0e4a0e')); d.ellipse((4 * k, 46 * k, 19 * k, 55 * k), fill=c4('#2e9a2e'), outline=c4('#0e4a0e'))
    for r, c in ((15, '#8a0018'), (12, '#b80828'), (9, '#d82040'), (6, '#f04060'), (3, '#a01030')): d.ellipse(((20 - r + (r % 2)) * k, (16 - r) * k, (20 + r) * k, (16 + r * .9) * k), fill=c4(c), outline=c4('#600010'))
    return down(im, k)
gif(rose(), f'{L}rose.gif', colors=40)
def angel(f):
    k = 4; im = canvas(60, 62, k=k); d = dr(im); w = [0, 3][f]
    for s in (-1, 1): d.polygon([(30 * k, 26 * k), ((30 + s * 26) * k, (12 + w) * k), ((30 + s * 24) * k, (26 + w) * k), ((30 + s * 18) * k, (34 + w) * k), ((30 + s * 8) * k, 36 * k)], fill=c4('#f0f6ff'), outline=c4('#8aa0d0'))
    d.polygon([(30 * k, 22 * k), (44 * k, 58 * k), (16 * k, 58 * k)], fill=c4('#c8dcff'), outline=c4('#6080c0')); d.ellipse((23 * k, 9 * k, 37 * k, 24 * k), fill=c4('#ffe0c0'), outline=c4('#a07050')); d.pieslice((22 * k, 7 * k, 38 * k, 23 * k), 180, 360, fill=c4('#ffe070')); d.ellipse((22 * k, 1 * k, 38 * k, 7 * k), outline=c4('#ffd020'), width=int(1.5 * k)); return down(im, k)
gif([angel(0), angel(1)], f'{L}angel.gif', ms=500, colors=48)
CAT = [".X.......X..........", ".XX.....XX........X.", ".XOXXXXXOX.........X", ".XOOOOOOOX.........X", ".XOGOOOGOX........XX", ".XOOOPOOOXXXXXXXXXX.", "..XOOOOOOOOOOOOOOX..", "...XXXOOOOOOOOOOOX..", "....XOOOOOOOOOOOOX..", "....XOOXXXXXXXOOOX..", "....XOX.......XOX...", "....XOX.......XOX...", "....XX........XX...."]
CAT2 = CAT[:9] + ["....XOOXXXXXXXOOOX..", ".....XOX.....XOX....", "......XOX...XOX.....", ".......XX...XX......"]
gif([px(c, {'X': '#333', 'O': '#f0902a', 'G': '#2a8a2a', 'P': '#ff80a0'}, 2) for c in (CAT, CAT2)], f'{L}cat.gif', ms=260, colors=8)
def snow(f): im = canvas(120, 90, '#0a1030'); r = random.Random(3); [dr(im).point(((int(x + math.sin((f + x) / 3) * 2)) % 120, (y + f * v) % 90), fill=c4('#fff' if v > 5 else '#889')) for x, y, v in ((r.randint(0, 119), r.randint(0, 89), r.choice((3, 6, 9))) for _ in range(70))]; return im

# ── tiles ───────────────────────────────────────────────────────────────────
def stars(n, name, bg, N=160, cols=('#fff', '#aac', '#667'), big=6):
    im = canvas(N, N, bg); r = random.Random(n); d = dr(im)
    for _ in range(n): d.point((r.randint(0, N - 1), r.randint(0, N - 1)), fill=c4(r.choice(cols)))
    for _ in range(big): x, y = r.randint(3, N - 4), r.randint(3, N - 4); d.line((x - 2, y, x + 2, y), fill=c4(cols[0])); d.line((x, y - 2, x, y + 2), fill=c4(cols[0]))
    gif(im, f'{L}{name}.gif', transparent=False, colors=16)
stars(110, 'bg_stars', '#000000'); stars(90, 'bg_stars_blue', '#00003a', cols=('#fff', '#8af', '#46a')); stars(80, 'bg_stars_purple', '#1a0030', cols=('#fff', '#d8f', '#739'))
def tw(f): im = canvas(128, 128, '#000'); r = random.Random(9); d = dr(im); [d.point((x, y), fill=c4(['#fff', '#888', '#333', '#888'][(f + p) % 4])) for x, y, p in ((r.randint(0, 127), r.randint(0, 127), r.randint(0, 3)) for _ in range(90))]; return im
gif([tw(f) for f in range(4)], f'{L}bg_twinkle.gif', ms=250, transparent=False, colors=6)
jpg(ramp(np.clip(fbm(256, 256, 96, 6, 3) * 1.9 - .5, 0, 1), '#5a9ae8', '#8ab8f0', '#ffffff'), f'{L}bg_clouds.jpg', 55)
jpg(ramp(np.clip(fbm(256, 256, 96, 6, 8) * 1.9 - .5, 0, 1), '#ffc0e0', '#ffe0f0', '#ffffff'), f'{L}bg_clouds_pink.jpg', 55)
jpg(ramp(fbm(200, 200, 90, 6, 5), '#c8a878', '#ecdcb4', '#f8eed0'), f'{L}bg_parchment.jpg', 55); jpg(ramp(np.abs(fbm(200, 200, 80, 6, 7) - .5) * 4, '#f4f4f8', '#d8d8e0', '#a8a8b8', '#e8e8f0'), f'{L}bg_marble.jpg', 55); jpg(ramp(np.abs(fbm(200, 200, 80, 6, 9) - .5) * 4, '#001a14', '#0a4030', '#2a8060', '#06281e'), f'{L}bg_marble_green.jpg', 50); jpg(ramp(np.abs(fbm(200, 200, 70, 6, 19) - .5) * 4, '#100000', '#400000', '#8a1010', '#200000'), f'{L}bg_marble_red.jpg', 50)
g = fbm(240, 240, 120, 3, 11); yy, xx = np.mgrid[0:240, 0:240]; w_ = (np.sin(xx / 240 * 2 * math.pi * 7 + g * 9) * .5 + .5) * .6 + np.roll(fbm(240, 240, 3, 2, 12), 3, 0) * .15 + .1; plank = ((xx % 60) < 2) * .5; jpg(ramp(np.clip(w_ - plank, 0, 1), '#3a1e0a', '#7a4a20', '#a87038'), f'{L}bg_wood.jpg', 50); jpg(ramp(np.clip(w_ - plank, 0, 1), '#5a3a1a', '#a8793f', '#cfa466'), f'{L}bg_panel.jpg', 50)
im = canvas(96, 64, '#b8b0a0'); d = dr(im); r = random.Random(2)
for ry in range(4):
    for rx in range(-1, 4): c = np.array(rgb('#9a3a28')) + r.randint(-16, 16); d.rectangle((rx * 32 + (ry % 2) * 16 + 1, ry * 16 + 1, rx * 32 + (ry % 2) * 16 + 30, ry * 16 + 14), fill=tuple(int(v) for v in np.clip(c, 0, 255)) + (255,))
gif(Image.fromarray(np.clip(np.asarray(noise(im.convert('RGB'), 9)), 0, 255)).convert('RGBA'), f'{L}bg_brick.gif', transparent=False, colors=48)
def tile(n, bg, sp, pos, name, colors=32): im = canvas(n, n, bg); [put(im, sp, x - ox, y - oy) for x, y in pos for ox in (0, n) for oy in (0, n) if x - ox > -40 and y - oy > -40]; gif(im, f'{L}{name}.gif', transparent=False, colors=colors)
tile(60, '#ffe0f0', heart(16, '#ffc0dc', '#ff90c0'), [(6, 6), (36, 36)], 'bg_hearts'); tile(60, '#000000', heart(16, '#ff3a6a', '#8a0020'), [(6, 6), (36, 36)], 'bg_hearts_black'); tile(70, '#1a1060', star(18, '#ffe84a', '#ffe84a'), [(6, 8), (42, 42)], 'bg_bigstars'); tile(70, '#c8e8ff', star(16, '#ffffff', '#a0d0f8'), [(6, 8), (42, 42)], 'bg_bluestars'); tile(64, '#101010', px(SK, {'X': '#1c1c1c', 'W': '#2c2c2c', 'R': '#101010'}, 1), [(6, 6), (38, 38)], 'bg_skulls')
def plaid(name, a, b, c):
    im = canvas(48, 48, a); l = canvas(48, 48); d = dr(l); d.rectangle((0, 0, 20, 47), fill=c4(b, 110)); im.alpha_composite(l); l = canvas(48, 48); dr(l).rectangle((0, 0, 47, 20), fill=c4(b, 110)); im.alpha_composite(l); d = dr(im); d.line((32, 0, 32, 47), fill=c4(c)); d.line((0, 32, 47, 32), fill=c4(c)); gif(im, f'{L}{name}.gif', transparent=False, colors=24)
plaid('bg_plaid_pink', '#ffe8f4', '#ff9acc', '#ffffff'); plaid('bg_plaid_green', '#1a4a2a', '#0a2a18', '#c8a030'); plaid('bg_plaid_red', '#a01818', '#400808', '#e8d070')
im = canvas(24, 24, '#ffffff'); dr(im).line((0, 23, 23, 23), fill=c4('#b8d0f0')); gif(im, f'{L}bg_lines.gif', transparent=False, colors=4); im = canvas(16, 16, '#ffffff'); dr(im).line((0, 15, 15, 15), fill=c4('#d0e4d8')); dr(im).line((15, 0, 15, 15), fill=c4('#d0e4d8')); gif(im, f'{L}bg_grid.gif', transparent=False, colors=4); im = canvas(4, 4, '#dfe3e8'); dr(im).line((0, 3, 3, 0), fill=c4('#ccd2da')); gif(im, f'{L}bg_diag.gif', transparent=False, colors=4); im = canvas(4, 4, '#1c1f24'); dr(im).line((0, 3, 3, 0), fill=c4('#2a2e35')); gif(im, f'{L}bg_diag_dark.gif', transparent=False, colors=4); im = canvas(2, 2, '#333'); dr(im).point((0, 0), fill=c4('#2a2a2a')); gif(im, f'{L}bg_scan.gif', transparent=False, colors=4)
n_ = fbm(128, 128, 2, 1, 2); jpg(ramp(n_ * .5 + .25, '#3a5a8a', '#5a7fb4', '#7a9ccc'), f'{L}bg_denim.jpg', 60); jpg(ramp(fbm(160, 160, 8, 4, 4), '#1e5a1a', '#3a8a2e', '#6ab04a'), f'{L}bg_grass.jpg', 50); jpg(ramp(fbm(160, 160, 40, 5, 31), '#0a3a7a', '#1a6ab0', '#6ac0e8'), f'{L}bg_water.jpg', 50); jpg(ramp(fbm(128, 128, 3, 2, 6) * .5 + .2, '#9a9a9a', '#c8c8c8', '#e8e8e8'), f'{L}bg_metal.jpg', 55)
s = fbm(120, 120, 22, 3, 14); jpg(Image.fromarray(np.where(((s > .56) & (s < .66))[..., None], np.array([40, 24, 8]), np.where((s >= .66)[..., None], np.array([168, 96, 28]), np.array([232, 176, 84]))).astype(np.uint8)), f'{L}bg_leopard.jpg', 60)
im = canvas(96, 96, '#021a08'); d = dr(im); r = random.Random(12)
for _ in range(16): x, y = r.randrange(0, 96, 8), r.randrange(0, 96, 8); ln = r.choice((16, 24, 40)); (d.line((x, y, x + ln, y), fill=c4('#0a5a20')), d.line((x + ln, y, x + ln, y + 16), fill=c4('#0a5a20'))); d.ellipse((x - 2, y - 2, x + 2, y + 2), fill=c4('#1a9a3a'))
gif(im, f'{L}bg_circuit.gif', transparent=False, colors=8)
def rain(f): im = canvas(120, 200, '#000'); r = random.Random(5); [put(im, text(chr(r.choice(range(0x30, 0x5a))), 'Courier New Bold', 11, '#d0ffd0' if k == 0 else ['#20e040', '#10a028', '#086018'][min(2, k // 4)], pad=0, ow=0), x * 12 + 1, ((y0 + f * 2 - k) % 17) * 12) for x in range(10) for y0 in (r.randrange(17),) for k in range(10)]; return im
gif([rain(f) for f in range(0, 8)], f'{L}bg_matrix.gif', ms=130, transparent=False, colors=12)
print('tiles ok')

# ── 88x31 ───────────────────────────────────────────────────────────────────
def b88(name, c1, c2, t1, t2='', f1='Arial Black', s1=11, f2='Tahoma', s2=10, tc='#fff', tc2=None, icon_=None, blink=None):
    fr = []
    for col in (blink or [tc]):
        im = vgrad(88, 31, c1, c2); x0 = 0
        if icon_: put(im, icon_, 3, (31 - icon_.height) // 2); x0 = icon_.width + 3
        a = text(t1, f1, s1, col, pad=0, ow=0, aa=False if s1 < 10 else True); put(im, a, x0 + max(0, (88 - x0 - a.width) // 2), 5 if t2 else (31 - a.height) // 2)
        if t2: b = text(t2, f2, s2, tc2 or tc, pad=0, ow=0, aa=False); put(im, b, x0 + max(0, (88 - x0 - b.width) // 2), 19)
        bevel(im, 1, '#ffffff', '#000000'); fr.append(im)
    gif(fr, f'{L}b88/{name}.gif', ms=600, colors=48, transparent=False)
gl = globe(0, 24); st = star(20, '#ffe030', '#a07000'); hr = heart(20)
b88('wanderer', '#ffffff', '#b8d0f0', 'Wanderer', 'best viewed in', 'Arial Bold', 11, tc='#103a90', icon_=gl); b88('800x600', '#000000', '#303030', '800x600', 'best viewed at', 'Impact', 13, tc='#40ff40'); b88('1024', '#202040', '#4040a0', '1024x768', 'or go home', 'Impact', 13, tc='#fff060')
b88('notepad', '#fffbe0', '#e8d890', 'Notepad', 'made with', 'Courier New Bold', 13, tc='#333'); b88('pigeon', '#ffffff', '#e8eef8', 'Pigeon', 'powered by', 'Times New Roman Bold', 17, tc='#2040c0'); b88('blip', '#9be26a', '#2f8f1c', 'Blip me!', 'instant messenger', 'Arial Black', 12); b88('tunamp', '#303848', '#101418', 'TUNAMP', 'get it now', 'Impact', 14, tc='#ff9a20'); b88('geoplots', '#ffe060', '#e08010', 'GeoPlots', 'get your free page', 'Arial Black', 11, tc='#402000')
b88('getfree', '#c00000', '#500000', 'FREE', 'homepages', 'Impact', 15, blink=['#ffffff', '#ffff00']); b88('basement', '#7a5228', '#3a220c', 'BASEMENT', 'come downstairs', 'Impact', 13, tc='#ffd890'); b88('bunker', '#3a4a2a', '#1a2210', 'BUNKER', 'free games', 'Impact', 14, tc='#ffcc00'); b88('papersat', '#e8e0d0', '#c8b898', 'paper satellites', 'static weather lp', 'Georgia', 10, tc='#803020'); b88('static', '#203850', '#0a1420', 'static&signal', 'fansite', 'Trebuchet MS Bold', 11, tc='#ff90b8')
b88('homely', '#f8f0d8', '#d8c090', 'HOMELY', 'ring member', 'Georgia Bold', 12, tc='#6a3a10', icon_=star(18, '#d04020', '#601000')); b88('night', '#101030', '#000000', 'up past 3', 'web ring', 'Courier New Bold', 11, tc='#a0b0ff'); b88('critter', '#a0e8a0', '#40a040', 'Critter', 'Hollow', 'Comic Sans MS Bold', 13, tc='#103a10'); b88('html', '#f0f0f0', '#b0b0b0', 'HTML 3.2', 'valid-ish!', 'Arial Black', 11, tc='#c03000'); b88('nopopups', '#ffffff', '#ffd0d0', 'NO POPUPS', 'ever', 'Arial Black', 10, tc='#c00000'); b88('linux', '#ffe880', '#c09000', 'LINUX', 'powered', 'Arial Black', 13, tc='#000'); b88('y2k', '#a0a0ff', '#4040c0', 'Y2K OK', 'certified 1999', 'Arial Black', 12); b88('penguin', '#000', '#333', 'FireFerret', 'get 1.0 today', 'Trebuchet MS Bold', 12, tc='#ff8a30')
b88('quiz', '#b0ff60', '#308a10', 'QuizGoblin', 'i took a quiz', 'Comic Sans MS Bold', 11, tc='#103000'); b88('deskcandy', '#ff80c0', '#c02080', 'DeskCandy', 'wallpapers', 'Arial Black', 10); b88('filebarn', '#d03020', '#801008', 'FileBarn', '5 bales!', 'Impact', 14, tc='#fff0c0'); b88('mp3shack', '#4a3a2a', '#1a1008', 'mp3shack', 'free & legal', 'Impact', 13, tc='#ffb040'); b88('candle', '#200040', '#000', 'hope', 'light a candle', 'Georgia Italic', 14, tc='#ffe0a0'); b88('sparkle', '#ffc0e8', '#ff60b0', '*sparkle*', 'ring member', 'Comic Sans MS Bold', 11, icon_=hr); b88('nosmoking', '#eee', '#bbb', 'table layouts', 'for life', 'Verdana Bold', 9, tc='#003'); b88('bench', '#b8c0c8', '#707880', 'daily bench', 'sit down', 'Georgia', 12, tc='#111')
b88('blank', '#c0c0c0', '#808080', 'your link', 'here?', 'Verdana Bold', 10, tc='#222')

# ── 468x60 banners ──────────────────────────────────────────────────────────
def ad(name, frames, ms=900): gif(frames, f'{L}ad_{name}.gif', ms=ms, colors=96, transparent=False)
def base(*c): im = vgrad(468, 60, *c); return im
def T(im, t, x, y, f='Arial Black', s=22, c='#fff', pad=2, **k): return put(im, text(t, f, s, c, pad=pad, **k), x, y)
def fin(im): dr(im).rectangle((0, 0, 467, 59), outline=(0, 0, 0, 255)); return im
def flash_(cs, t, sub, btn): r = []
fr = []
for i in range(4): im = base('#ffff00', '#ffd000') if i % 2 else base('#ff2020', '#c00000'); T(im, 'CONGRATULATIONS!!!', 'c', 0, 'Impact', 26, '#ff0000' if i % 2 else '#ffff00', outline='#000'); T(im, 'You are the 999,999th visitor!  >> CLICK HERE <<', 'c', 33, 'Arial Bold', 15, '#0000ff' if i % 2 else '#fff'); fr.append(fin(im))
ad('winner', fr, 300)
b1 = base('#b82818', '#7a1008'); [dr(b1).line((x, 0, x, 59), fill=c4('#6a0c06')) for x in range(0, 468, 18)]; dr(b1).polygon([(14, 30), (44, 6), (74, 30), (74, 56), (14, 56)], fill=c4('#d83a28'), outline=c4('#fff')); dr(b1).line((14, 56, 74, 30), fill=c4('#fff'), width=2); dr(b1).line((14, 30, 74, 56), fill=c4('#fff'), width=2); b2 = b1.copy(); T(b1, 'FileBarn.com', 92, 2, 'Impact', 30, '#fff4d0', outline='#400'); T(b1, '40,000 downloads. Zero cows harmed.', 94, 38, 'Verdana Bold', 11, '#ffd890'); T(b2, 'Shareware! Freeware!', 92, 6, 'Impact', 24, '#ffe060', outline='#400'); T(b2, 'Rated in HAY BALES since 1998', 94, 38, 'Verdana Bold', 11, '#fff'); ad('filebarn', [fin(b1), fin(b2)], 2200)
def crit(eye_, col='#e8a040'): k = 4; im = canvas(54, 50, k=k); d = dr(im); d.polygon([(8 * k, 18 * k), (12 * k, 2 * k), (22 * k, 12 * k)], fill=c4(col), outline=c4('#402000'), width=k); d.polygon([(46 * k, 18 * k), (42 * k, 2 * k), (32 * k, 12 * k)], fill=c4(col), outline=c4('#402000'), width=k); d.ellipse((5 * k, 8 * k, 49 * k, 48 * k), fill=c4(col), outline=c4('#402000'), width=k); [(d.ellipse(((x - 6) * k, 18 * k, (x + 6) * k, 32 * k), fill=Wt, outline=c4('#402000'), width=k // 2), d.ellipse(((x - 3) * k, 22 * k, (x + 3) * k, 30 * k), fill=c4('#000'))) if eye_ else d.arc(((x - 6) * k, 20 * k, (x + 6) * k, 30 * k), 0, 180, fill=c4('#402000'), width=k) for x in (18, 36)]; d.ellipse((24 * k, 32 * k, 30 * k, 36 * k), fill=c4('#803020')); d.arc((19 * k, 30 * k, 35 * k, 42 * k), 20, 160, fill=c4('#402000'), width=k); return down(im, k)
fr = []
for i in range(4): im = base('#b8f0a0', '#48a838'); put(im, crit(i != 2), 12, 5 + (i % 2) * 2); put(im, crit(i != 0, '#80b0ff'), 402, 5 + ((i + 1) % 2) * 2); T(im, 'Critter Hollow', 'c', 0, 'Comic Sans MS Bold', 25, '#fff', outline='#104010'); T(im, 'Adopt a critter today - FREE!' if i < 2 else 'They are waiting for you...', 'c', 35, 'Comic Sans MS Bold', 14, '#103a10'); fr.append(fin(im))
ad('critter', fr, 700)
g1 = base('#f8e8b0', '#d8b050'); T(g1, 'GavelHut', 14, 4, 'Georgia Bold', 32, '#7a2a08', shadow='#fff'); T(g1, 'Going once...', 220, 14, 'Georgia Italic', 24, '#333'); g2 = base('#f8e8b0', '#d8b050'); T(g2, 'GavelHut', 14, 4, 'Georgia Bold', 32, '#7a2a08', shadow='#fff'); T(g2, 'Going twice...', 220, 14, 'Georgia Italic', 24, '#333'); g3 = base('#7a2a08', '#4a1804'); T(g3, 'SOLD! To someone who is not you.', 'c', 14, 'Georgia Bold', 23, '#ffe8a0'); ad('gavel', [fin(g1), fin(g2), fin(g3)], 1100)
w1 = base('#1850c0', '#0a2060'); [dr(w1).arc((-60 - i * 14, -20 - i * 14, 90 + i * 14, 90 + i * 14), -40, 40, fill=c4('#50b0ff'), width=3) for i in range(5)]; w2 = w1.copy(); T(w1, 'CompuWave Online', 150, 3, 'Arial Black', 25, '#fff', shadow='#000'); T(w1, '500 HOURS FREE*  Ride the wave!', 154, 36, 'Arial Bold', 14, '#ffe040'); T(w2, 'Now with 56K V.92!', 150, 3, 'Arial Black', 25, '#ffe040', shadow='#000'); T(w2, '*must be used within 21 days. Yes, we know.', 154, 38, 'Arial', 12, '#c0d8ff'); ad('compuwave', [fin(w1), fin(w2)], 2400)
fr = []
for i in range(6): im = base('#20281a', '#0a0e06'); [dr(im).rectangle((x - i * 4, 52, x + 10 - i * 4, 59), fill=c4('#e8b800')) for x in range(0, 500, 24)]; T(im, 'BORED?', 16 + R.randint(-1, 1), 6 + R.randint(-1, 1), 'Impact', 38, '#ffcc00', outline='#000', ow=2); T(im, 'Get in the Bunker.', 170, 8, 'Impact', 26, '#fff'); T(im, 'Free games. No productivity.', 172, 36, 'Courier New Bold', 12, '#9ac060'); fr.append(fin(im))
ad('bunker', fr, 120)
fr = []
for i in range(3): im = base('#e8ffd8', '#8ad860'); [put(im, text(t, 'Arial Bold', 13, c, pad=6, outline='#3a8a20', ow=1), x, y) for t, c, x, y, s in (('hi!!', '#fff', 180, 2, 0), ('hey whats up', '#ffe', 250, 20, 1), ('nm u?', '#fff', 380, 2, 2)) if s <= i]; T(im, 'Blip!', 12, 2, 'Arial Black', 36, '#2f8f1c', outline='#fff', ow=2); T(im, 'The FREE instant messenger', 150, 38, 'Arial Bold', 13, '#1a5a0c'); fr.append(fin(im))
ad('blip', fr, 900)
fr = []
for i, (t, c) in enumerate((('Are you WHITE toast?', '#fff4d8'), ('Are you CINNAMON toast?', '#e8a860'), ('Are you BURNT toast??', '#5a3010'))): im = base('#a8f040', '#4a9a10'); dr(im).rounded_rectangle((14, 10, 58, 54), 6, fill=c4(c), outline=c4('#7a4a10'), width=4); dr(im).ellipse((10, 4, 62, 26), fill=c4(c), outline=c4('#7a4a10'), width=3); dr(im).rectangle((18, 16, 54, 30), fill=c4(c)); T(im, t, 78, 2, 'Comic Sans MS Bold', 22, '#1a3a00'); T(im, 'Find out NOW at QuizGoblin.com', 80, 35, 'Comic Sans MS Bold', 13, '#fff', shadow='#2a5a00'); fr.append(fin(im))
ad('quiz', fr, 1000)
fr = []
for i in range(6): im = base('#2a3040', '#0c0e14'); [dr(im).rectangle((340 + b * 9, 54 - h, 346 + b * 9, 54), fill=c4('#40e060' if h < 24 else '#ffe040' if h < 36 else '#ff4020')) for b in range(13) for h in (R.randint(6, 44),)]; T(im, 'TUNAMP 5', 14, 2, 'Impact', 34, '#ff9a20', outline='#000'); T(im, 'Play it loud. 100% dolphin safe.', 16, 39, 'Verdana Bold', 11, '#a8b8d0'); fr.append(fin(im))
ad('tunamp', fr, 130)
bg = crop(Image.open(out('assets/lib/ph/moonrock.jpg')), 468, 60, cy=.45).convert('RGBA'); l1 = bg.copy(); T(l1, 'LANTERNFALL', 14, 0, 'Times New Roman Bold', 34, '#ffe0a0', glow='#a04000', pad=5); T(l1, 'O N L I N E', 318, 16, 'Times New Roman', 17, '#ffe0a0'); T(l1, 'The Long Dark begins.', 18, 38, 'Times New Roman Italic', 15, '#c8d0ff'); l2 = bg.copy(); T(l2, 'Keep your light.', 'c', 10, 'Times New Roman Italic', 32, '#fff4d0', glow='#a04000', pad=5); ad('lantern', [fin(l1), fin(l2)], 2200)
print('done')
