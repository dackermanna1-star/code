"""Images for js/sites/music: satellites, static, morkfjord, tanuki, tinrobot, mp3shack.
   python3 tools/assets/site_music.py [satellites static ...]"""
import sys
from lib import *
SS = 4
A = 'assets/sites/'
# ── a one-stroke alphabet, for anything that should look drawn by a person ──
def _f(s): return [tuple(float(v) for v in p.split(',')) for p in s.split()]
GL = {k: [(x[0] == '~', _f(x.lstrip('~'))) for x in v.split('|')] for k, v in {
 'A': '0,1 .48,0 1,1|.2,.64 .82,.6', 'B': '.06,0 .05,1|~.05,.02 .66,.04 .8,.24 .6,.45 .08,.48|~.08,.48 .8,.55 .95,.78 .7,.98 .05,1',
 'C': '~.95,.17 .6,0 .15,.15 0,.5 .12,.85 .55,1 .95,.84', 'D': '.05,0 .06,1|~.03,.01 .6,.05 .95,.35 .95,.65 .6,.95 .05,1',
 'E': '.92,.02 .05,0 .05,1 .95,.98|.05,.5 .7,.47', 'F': '.95,0 .05,.02 .05,1|.05,.5 .7,.46', 'G': '~.95,.17 .55,0 .12,.15 0,.5 .12,.87 .55,1 .93,.86 .95,.6|.98,.58 .55,.6',
 'H': '.05,0 .06,1|.95,0 .93,1|.05,.52 .95,.47', 'I': '.5,0 .48,1', 'J': '~.8,0 .8,.72 .5,1 .1,.84', 'K': '.05,0 .06,1|.9,0 .08,.56|.3,.42 .95,1',
 'L': '.05,0 .05,1 .9,.98', 'M': '0,1 .1,0 .5,.68 .9,0 1,1', 'N': '.05,1 .05,0 .95,1 .95,0', 'O': '~.52,0 .12,.15 0,.5 .12,.85 .5,1 .88,.85 1,.5 .88,.15 .5,.01',
 'P': '.05,0 .06,1|~.03,.02 .75,.04 .95,.28 .75,.52 .05,.55', 'Q': '~.52,0 .12,.15 0,.5 .12,.85 .5,1 .88,.85 1,.5 .88,.15 .5,.01|.6,.72 1.02,1.08', 'R': '.05,0 .06,1|~.03,.02 .75,.04 .95,.28 .75,.52 .05,.55|.4,.55 .95,1',
 'S': '~.9,.12 .5,0 .1,.15 .15,.42 .6,.52 .92,.7 .8,.93 .4,1 .05,.86', 'T': '0,.01 1,0|.5,0 .49,1', 'U': '~.05,0 .05,.65 .25,.97 .5,1 .78,.95 .95,.65 .95,0', 'V': '0,0 .5,1 1,0',
 'W': '0,0 .25,1 .5,.35 .75,1 1,0', 'X': '0,0 1,1|1,0 0,1', 'Y': '0,0 .5,.52 1,0|.5,.52 .48,1', 'Z': '0,0 1,0 0,1 1,1',
 '0': '~.52,0 .12,.15 0,.5 .12,.85 .5,1 .88,.85 1,.5 .88,.15 .5,.01', '1': '.2,.2 .55,0 .55,1', '2': '~.05,.2 .4,0 .85,.1 .9,.35 .5,.7 .02,1|.02,1 .95,1', '3': '~.1,.08 .6,0 .9,.2 .5,.46 .92,.7 .6,1 .05,.9',
 '4': '.7,1 .7,0 0,.66 1,.66', '5': '.9,0 .15,0 .1,.42|~.1,.42 .7,.4 .95,.68 .6,1 .05,.9', '6': '~.8,0 .2,.35 .05,.75 .5,1 .92,.78 .6,.5 .1,.66', '7': '0,0 1,0 .4,1', '8': '~.5,.48 .1,.25 .5,0 .9,.25 .5,.48 .05,.78 .5,1 .95,.78 .5,.48', '9': '~.9,.35 .5,.5 .08,.25 .5,0 .9,.25 .7,1',
 '&': '~.95,1 .3,.35 .4,.03 .7,.2 .1,.65 .3,1 .7,.9 .95,.55', "'": '.5,0 .45,.2', '.': '.45,.95 .52,1', ',': '.5,.95 .35,1.15', '-': '.1,.52 .9,.5', '/': '.95,0 .05,1', ':': '.5,.3 .52,.34|.5,.85 .52,.89', '!': '.5,0 .5,.7|.5,.94 .5,1', '?': '~.1,.15 .5,0 .9,.2 .5,.5 .5,.7|.5,.94 .5,1', '(': '~.8,-.05 .3,.3 .3,.7 .8,1.05', ')': '~.2,-.05 .7,.3 .7,.7 .2,1.05', '+': '.5,.2 .5,.8|.15,.5 .85,.5', '*': '.5,.1 .5,.7|.2,.2 .8,.6|.8,.2 .2,.6', '<': '.9,.15 .1,.5 .9,.85', '>': '.1,.15 .9,.5 .1,.85', '~': '~.0,.55 .25,.4 .6,.6 1,.45', '#': '.35,.1 .2,.9|.8,.1 .65,.9|.05,.35 .98,.35|.02,.65 .95,.65', '$': '~.9,.2 .5,.08 .1,.22 .5,.5 .9,.75 .5,.93 .05,.8|.5,-.05 .5,1.05', '=': '.1,.38 .9,.36|.1,.66 .9,.64'}.items()}
WID = {'I': .3, "'": .2, '.': .25, ',': .25, ':': .25, '!': .25, '1': .6, 'M': 1.15, 'W': 1.25, '(': .4, ')': .4, 'J': .75, 'E': .78, 'F': .76, 'L': .74, 'O': 1.05, '-': .6, ' ': .55}
def smooth(p, n=9):
    if len(p) < 3: return p
    q = [p[0]] + list(p) + [p[-1]]; o = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1:i + 3]
        for k in range(n):
            t = k / n; o.append(tuple(.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) for j in (0, 1)))
    return o + [p[-1]]
def dense(p, step=3):
    o = [p[0]]
    for a, b in zip(p, p[1:]):
        n = max(1, int(math.dist(a, b) / step)); o += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(1, n + 1)]
    return o
def wob(d, pts, col, w=3, j=1.2, r=random, taper=True, curve=False, closed=False, fill=None):
    """Draw a wobbly pen line on a supersampled ImageDraw (all coordinates already scaled)."""
    if closed: pts = list(pts) + [pts[0]]
    if curve: pts = smooth(pts)
    p = dense(pts, 4); n = len(p); ph = [r.random() * 9 for _ in range(4)]; L = [0]
    for a, b in zip(p, p[1:]): L.append(L[-1] + math.dist(a, b))
    q = [(x + j * SS * (math.sin(l / 23 / SS * 2 + ph[0]) + .6 * math.sin(l / 9 / SS + ph[1])) * .5, y + j * SS * (math.sin(l / 19 / SS * 2 + ph[2]) + .6 * math.sin(l / 11 / SS + ph[3])) * .5) for (x, y), l in zip(p, L)]
    if fill: d.polygon(q, fill=fill)
    for i, (x, y) in enumerate(q):
        k = w * SS / 2 * (1 + .22 * math.sin(L[i] / 31 + ph[1])) * (min(1, .55 + min(i, n - 1 - i) / 9) if taper else 1); d.ellipse((x - k, y - k, x + k, y + k), fill=col)
    return q
def hand(s, size=30, col='#222', w=2.4, j=.9, track=.28, seed=1, twice=False, asp=.68, bounce=.06, pad=6, slant=0):
    """Hand-lettered text → RGBA."""
    r = random.Random(seed); s = s.upper(); H = size; W = pad * 2; xs = []
    for c in s: ww = WID.get(c, .9) * H * asp; xs.append((W, ww)); W += ww + H * track * asp
    im = Image.new('RGBA', (int(W + pad + H * slant) * SS, int(H * 1.3 + pad * 2) * SS), (0, 0, 0, 0)); d = ImageDraw.Draw(im); c4 = rgb(col) + (255,)
    for c, (x, ww) in zip(s, xs):
        dy = r.uniform(-1, 1) * bounce * H; sc = 1 + r.uniform(-1, 1) * bounce
        for cur, st in GL.get(c, []):
            for rep in range(2 if twice else 1):
                o = (r.uniform(-.03, .03) * rep, r.uniform(-.03, .03) * rep)
                wob(d, [((x + (px_ + o[0]) * ww + (1 - py_) * H * slant) * SS, (pad + H * .08 + dy + (py_ + o[1]) * H * sc) * SS) for px_, py_ in st], c4, w * (.6 if rep else 1), j * H / 40, r, curve=cur)
    return down(im, SS)
def kraft(w, h, c=('#b18a5c', '#c8a273', '#d3b083'), seed=3, fib=900, tile=True):
    n = fbm(w, h, 48, 5, seed, tile); im = ramp(.5 + (n - .5) * 1.1, *c); im = noise(im, 7, seed); d = ImageDraw.Draw(im, 'RGBA'); r = random.Random(seed)
    for _ in range(fib * w * h // 90000):
        x, y, a, l = r.random() * w, r.random() * h, r.random() * 6.3, r.uniform(2, 9); k = r.random() < .5
        for ox in ((0, -w, w) if tile else (0,)):
            for oy in ((0, -h, h) if tile else (0,)): d.line((x + ox, y + oy, x + ox + math.cos(a) * l, y + oy + math.sin(a) * l), fill=(70, 45, 20, 60) if k else (250, 230, 195, 70))
    return im
def torn(w, h, col='#f6efdf', seed=1, rough=3, shade=True, edges='tb'):
    """A torn strip of paper, RGBA."""
    r = np.random.default_rng(seed); im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); a = np.zeros((h, w), np.uint8)
    def edge(n, amt): k = np.cumsum(r.normal(0, .8, n)); k -= np.linspace(k[0], k[-1], n); return np.clip(amt + k * .7 + r.normal(0, .5, n), 0, amt * 2.2).astype(int)
    t = edge(w, rough) if 't' in edges else np.zeros(w, int); b = edge(w, rough) if 'b' in edges else np.zeros(w, int); l = edge(h, rough) if 'l' in edges else np.zeros(h, int); q = edge(h, rough) if 'r' in edges else np.zeros(h, int)
    yy, xx = np.mgrid[0:h, 0:w]; a = ((yy >= t[xx]) & (yy < h - b[xx]) & (xx >= l[yy]) & (xx < w - q[yy])).astype(np.uint8) * 255
    p = noise(ramp(.5 + (fbm(w, h, 60, 4, seed) - .5) * .5, '#e6dcc4', col, '#fffaf0'), 3, seed); im = Image.merge('RGBA', (*p.split(), Image.fromarray(a))); return im
def shadowed(im, off=3, blur=2, op=110, pad=8):
    o = Image.new('RGBA', (im.width + pad * 2, im.height + pad * 2), (0, 0, 0, 0)); m = im.split()[3].point(lambda v: v * op // 255); s = Image.new('RGBA', im.size, (40, 22, 5, 0)); s.putalpha(m); o.paste(s, (pad + off, pad + off)); o = o.filter(ImageFilter.GaussianBlur(blur)); return put(o, im, pad, pad)
def sat(size=90, ink='#2b2320', body='#f3ead6', panel='#c9572f', seed=1, ang=0, dish=True):
    """A hand-drawn satellite."""
    r = random.Random(seed); S = size * SS; im = Image.new('RGBA', (int(S * 1.5), int(S * 1.5)), (0, 0, 0, 0)); d = ImageDraw.Draw(im); cx, cy = im.width / 2, im.height / 2; I = rgb(ink) + (255,); u = S / 100
    P = lambda *a: [(cx + x * u, cy + y * u) for x, y in a]; w = max(1.1, size / 46)
    for sx in (-1, 1):
        wob(d, P((14 * sx, 0), (24 * sx, 0)), I, w, .5, r); wob(d, P((24 * sx, -15), (66 * sx, -17), (67 * sx, 14), (24 * sx, 15)), I, w, .7, r, closed=True, fill=rgb(panel) + (255,))
        for k in (34, 45, 56): wob(d, P((k * sx, -15), (k * sx, 14)), I, w * .7, .5, r)
        wob(d, P((24 * sx, 0), (66 * sx, -1)), I, w * .7, .5, r)
    wob(d, P((-14, -20), (14, -21), (15, 20), (-14, 21)), I, w * 1.1, .7, r, closed=True, fill=rgb(body) + (255,))
    wob(d, P((-14, -9), (14, -9)), I, w * .7, .4, r)
    if dish: wob(d, P((-13, 27), (0, 36), (13, 27)), I, w, .5, r, curve=True); wob(d, P((0, 21), (0, 42)), I, w * .8, .3, r)
    wob(d, P((5, -21), (9, -40)), I, w * .8, .4, r); d.ellipse((cx + 9 * u - 3 * u, cy - 43 * u - 3 * u, cx + 9 * u + 3 * u, cy - 43 * u + 3 * u), fill=rgb(panel) + (255,))
    d.ellipse((cx - 5 * u, cy + 1 * u, cx + 5 * u, cy + 11 * u), outline=I, width=int(w * SS * .8)); return down(im.rotate(ang, Image.BICUBIC), SS)
def tape(w, h, seed=1, ang=0):
    r = np.random.default_rng(seed); a = np.full((h, w, 4), (240, 226, 170, 150), np.uint8); a[..., 3] = np.clip(140 + r.normal(0, 8, (h, w)), 90, 190)
    for y in range(h): k = r.integers(0, 3); a[y, :k, 3] = 0; a[y, w - k:, 3] = 0
    return Image.fromarray(a, 'RGBA').rotate(ang, Image.BICUBIC, expand=True)
def polaroid(im, cap='', ang=0, f='Courier New', seed=1, sz=11):
    w, h = im.size; o = Image.new('RGBA', (w + 16, h + 36), (250, 246, 236, 255)); d = ImageDraw.Draw(o); d.rectangle((0, 0, w + 15, h + 35), outline=(205, 190, 165)); o.paste(im, (8, 8))
    if cap: ft = font(f, sz); d.text(((w + 16 - d.textlength(cap, font=ft)) / 2, h + 14), cap, font=ft, fill=(60, 48, 40))
    return shadowed(o.rotate(ang, Image.BICUBIC, expand=True), 2, 2, 120, 5)
def typed(s, size=13, col='#2c2420', seed=1, bold=False):
    """Typewriter text, slightly uneven."""
    f = font('Courier New Bold' if bold else 'Courier New', size); r = random.Random(seed); cw = f.getlength('M'); im = Image.new('RGBA', (int(cw * len(s)) + 6, size + 8), (0, 0, 0, 0))
    for i, c in enumerate(s):
        l = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(l).text((3 + i * cw, 2 + r.choice([0, 0, 0, 1, -1])), c, font=f, fill=rgb(col) + (r.randint(170, 255),)); im.alpha_composite(l)
    return im
def flat(im, bg): o = Image.new('RGB', im.size, rgb(bg)) if isinstance(bg, str) else bg.copy().convert('RGB'); o.paste(im, (0, 0), im); return o
def duo(im, *c): return ImageOps.colorize(ImageOps.autocontrast(ImageOps.grayscale(im), 1), c[0], c[-1], c[1] if len(c) > 2 else None).convert('RGB')

# ═════════════════════════ THE PAPER SATELLITES ═════════════════════════
def satellites():
    S = A + 'satellites/'; r = random.Random(4)
    K = kraft(256, 256); jpg(K, S + 'kraft.jpg', 52); big = kraft(780, 620, seed=3, tile=True)
    # header 720x166: night sky cut from blue sugar paper, satellites on strings
    def sky(w, h, hill=True, seed=7):
        b = ramp(.5 + (fbm(w, h, 50, 5, seed, False) - .5) * .6, '#22384a', '#2f4d61', '#3b5f72'); b = noise(b, 6, seed).convert('RGBA'); q = random.Random(seed); d = ImageDraw.Draw(b)
        for _ in range(w * h // 1500): x, y = q.random() * w, q.random() * h * .8; c = q.choice([150, 190, 230]); d.point((x, y), (c, c, c - 20, 255))
        return b
    H = flat(big.crop((0, 0, 720, 166)).convert('RGBA'), big.crop((0, 0, 720, 166))).convert('RGBA')
    st = sky(700, 128); m = torn(700, 128, seed=5, rough=4, edges='tblr').split()[3]; st.putalpha(m); put(H, shadowed(st, 3, 3, 130), 2, 6)
    def cord(im, x, y0, y1): b = Image.new('RGBA', (im.width * SS, im.height * SS), (0, 0, 0, 0)); wob(ImageDraw.Draw(b), [(x * SS, y0 * SS), ((x + 2) * SS, (y0 + y1) / 2 * SS), (x * SS, y1 * SS)], (236, 226, 200, 255), 1, .6, r); im.alpha_composite(down(b, SS))
    for x, y, z, a, sd, pn in ((92, 70, 80, -12, 2, '#d2622f'), (604, 50, 58, 14, 5, '#d9a441'), (668, 98, 40, -18, 8, '#7f9c6b')): cord(H, x, 8, y - z * .3); s_ = shadowed(sat(z, seed=sd, ang=a, panel=pn), 3, 2, 120, 4); put(H, s_, x - s_.width // 2, y - s_.height // 2)
    t = hand('the paper', 25, '#f4ead2', 2.2, seed=11, slant=.05); put(H, t, 206, 18); t = hand('satellites', 46, '#f4ead2', 3.2, seed=23, twice=True, slant=.05); put(H, t, 186, 48)
    hl = Image.new('RGBA', (700 * SS, 40 * SS), (0, 0, 0, 0)); d = ImageDraw.Draw(hl); p = [(0, 40), (0, 26), (90, 14), (190, 24), (300, 10), (430, 22), (560, 8), (700, 20), (700, 40)]; d.polygon([(x * SS, y * SS) for x, y in smooth(p[1:-1])] + [(700 * SS, 40 * SS), (0, 40 * SS)], fill=(58, 66, 48, 255))
    for hx, hy in ((250, 12), (268, 11), (470, 16), (520, 10)): d.polygon([((hx + a) * SS, (hy + b) * SS) for a, b in ((0, 6), (0, -3), (5, -8), (10, -3), (10, 6))], fill=(30, 26, 22, 255)); d.rectangle(((hx + 3) * SS, (hy - 2) * SS, (hx + 6) * SS, (hy + 1) * SS), fill=(255, 205, 90, 255))
    hl = down(hl, SS); hm = ImageChops.multiply(hl.split()[3], m.crop((0, 88, 700, 128))); hl.putalpha(hm); put(H, hl, 10, 102)
    for x, y, a in ((18, 4, -35), (648, 2, 30)): put(H, tape(58, 18, x, a), x, y)
    put(H, typed('static weather / dayton, ohio', 12, '#3a2c20', 3), 470, 143); jpg(H, S + 'head.jpg', 62)
    # nav tags
    for i, n in enumerate(('news', 'tour', 'diary', 'music', 'words', 'photos', 'stuff', 'band', 'links')):
        for on in (0, 1):
            g = K.crop((i * 9, 40, i * 9 + 78, 70)).convert('RGBA'); tt = torn(74, 26, '#f6efdf' if not on else '#f3c77a', i + 3, 2, edges='lrtb'); put(g, shadowed(tt, 1, 1, 130, 2), 0, 0); w_ = typed(n, 14, '#2b2320' if not on else '#8a2f10', i, True); put(g, w_, (78 - w_.width) // 2, 3); gif(g, S + f'nav_{n}{"_on" if on else ""}.gif', colors=48)
    for n, c in (('news', '#8a2f10'), ('tour dates', '#8a2f10'), ('tour diary', '#8a2f10'), ('music', '#8a2f10'), ('words', '#8a2f10'), ('photographs', '#8a2f10'), ('stuff for sale', '#8a2f10'), ('the band', '#8a2f10'), ('links', '#8a2f10'), ('questions', '#8a2f10'), ('mailing list', '#8a2f10'), ('mp3s', '#8a2f10')):
        gif(flat(hand(n, 24, c, 2.1, seed=len(n) * 7), '#f8f1e0'), S + 't_' + n.replace(' ', '') + '.gif', colors=24, transparent=False)
    gif(flat(hand('next show', 15, '#2b2320', 1.5, seed=3), '#f8f1e0'), S + 'l_next.gif', colors=16); gif(flat(hand('write to us', 15, '#2b2320', 1.5, seed=4), '#f8f1e0'), S + 'l_write.gif', colors=16); gif(flat(hand('the record', 15, '#2b2320', 1.5, seed=5), '#f8f1e0'), S + 'l_record.gif', colors=16)
    # a drawn rule
    b = Image.new('RGBA', (460 * SS, 10 * SS), (0, 0, 0, 0)); wob(ImageDraw.Draw(b), [(4 * SS, 5 * SS), (456 * SS, 5 * SS)], rgb('#a07a50') + (255,), 1.3, 1.1, r); gif(flat(down(b, SS), '#f8f1e0'), S + 'rule.gif', colors=12)
    for n, sd, pn, a in (('sat1', 2, '#c9572f', -10), ('sat2', 5, '#d9a441', 12), ('sat3', 9, '#7f9c6b', -20)): gif(sat(62, seed=sd, panel=pn, ang=a), S + n + '.gif', colors=32)
    jpg(big.crop((0, 0, 720, 24)), S + 'foot.jpg', 50)
    # splash pieces (transparent, over night paper)
    sp = sky(256, 256, seed=12); jpg(sp, S + 'night.jpg', 55)
    for n, z, sd, pn in (('fly1', 120, 2, '#d2622f'), ('fly2', 74, 5, '#d9a441'), ('fly3', 52, 9, '#7f9c6b')): gif(sat(z, seed=sd, panel=pn, ink='#16202a'), S + n + '.gif', colors=40)
    t = Image.new('RGBA', (460, 120), (0, 0, 0, 0)); put(t, hand('the paper', 30, '#f4ead2', 2.2, seed=11), 'c', 2); put(t, hand('satellites', 54, '#f4ead2', 3.4, seed=23, twice=True), 'c', 42); gif(t, S + 'splash_title.gif', colors=24)
    # record covers
    def cover(n, im): im = im.convert('RGBA'); jpg(im, S + n + '.jpg', 62); jpg(im.resize((110, 110), Image.LANCZOS), S + n + '_s.jpg', 62)
    c = duo(photo(69, 240, 240, .4, .5), '#2b2a26', '#a9926a', '#f4e6c4').convert('RGBA'); s_ = sat(70, seed=2, ang=-14); put(c, s_, 120, 12); put(c, torn(240, 42, seed=4, edges='t'), 0, 198); put(c, hand('static weather', 17, '#3a2c20', 1.7, seed=8), 14, 206); put(c, typed('the paper satellites', 10, '#3a2c20'), 10, 6); cover('cov_static', c)
    c = photo(619, 240, 240, .6, .5); c = ImageEnhance.Color(c).enhance(.7).convert('RGBA'); put(c, torn(240, 36, '#f0c060', 9, edges='tb'), 0, 20); put(c, hand('payphone', 19, '#7a1e10', 2, seed=5), 50, 21); put(c, typed('five songs / 35 cents', 11, '#ffffff', 2), 66, 214); cover('cov_payphone', c)
    c = flat(big.crop((0, 0, 240, 240)).convert('RGBA'), big.crop((0, 0, 240, 240))).convert('RGBA'); put(c, sat(84, seed=7, panel='#c9572f'), -4, 30); k = Image.new('RGBA', (240, 240), (0, 0, 0, 0)); dd = ImageDraw.Draw(k); dd.rectangle((136, 70, 206, 128), fill=(150, 170, 176, 255), outline=(30, 26, 22, 255), width=3); dd.rectangle((156, 128, 186, 142), fill=(150, 170, 176, 255), outline=(30, 26, 22, 255), width=3); dd.ellipse((150, 86, 166, 102), fill=(230, 80, 50, 255)); dd.ellipse((176, 86, 192, 102), fill=(230, 80, 50, 255)); dd.line((171, 70, 171, 52), fill=(30, 26, 22, 255), width=3); dd.ellipse((165, 42, 177, 54), fill=(230, 190, 60, 255)); c.alpha_composite(k); put(c, hand('satellites', 14, '#2b2320', 1.5, seed=3), 10, 166); put(c, hand('vs. the robot', 14, '#2b2320', 1.5, seed=6), 92, 194); cover('cov_split', c)
    # photographs: no faces, disposable-camera quality
    P = {'van1': (551, .45, .6, 1.3, "9 24 '04"), 'van2': (757, .5, .5, 1, "9 30 '04"), 'motel': (451, .5, .5, 1, "10 14 '04"), 'road1': (667, .5, .5, 1, "10  6 '04"), 'road2': (787, .5, .5, 1, None), 'field': (228, .5, .5, 1, "10 13 '04"), 'truck': (1072, .6, .5, 1.2, "10 18 '04"), 'duluth': (194, .5, .6, 1, "10  9 '04"), 'diner': (192, .5, .5, 1, "10 19 '04"), 'chicago': (985, .5, .5, 1, "10  5 '04"), 'coffee': (635, .5, .5, 1, "11  3 '04"), 'rain': (171, .5, .5, 1, "11  1 '04"), 'bridge': (554, .5, .5, 1, "11  6 '04"),
         'keys': (1082, .5, .5, 1, None), 'stage1': (453, .5, .3, 1.15, None), 'stage2': (117, .5, .5, 1.1, "10  5 '04"), 'hands': (452, .5, .5, 1, "11 13 '04"), 'guitar': (145, .5, .5, 1, None), 'shop': (535, .5, .5, 1, "9 20 '04"), 'lights': (195, .5, .5, 1, "7 17 '04"),
         'garage': (284, .5, .5, 1, "5  2 '03"), 'tools': (491, .5, .5, 1, "5  2 '03"), 'chair': (495, .5, .5, 1.1, "5  9 '03"), 'table': (39, .5, .5, 1, None), 'steps': (389, .5, .5, 1, "6  1 '03"), 'window': (208, .5, .5, 1, "5 18 '03"),
         'snow1': (559, .5, .5, 1, "1 26 '04"), 'snow2': (300, .5, .8, 1, "1 26 '04"), 'snow3': (971, .5, .5, 1, "1 27 '04"), 'wires': (69, .5, .4, 1, "3 14 '04"), 'field2': (1013, .9, .9, 1.9, None)}
    del P['field2'], P['road2']
    for i, (n, (pid, cx, cy, zm, stp)) in enumerate(P.items()):
        im = digicam(photo(pid, 380, 285, cx, cy, zm), stamp=stp, flash=.25 if n in ('garage', 'tools', 'chair', 'guitar', 'shop') else 0, warm=.5, grain=8, sat=.85, soft=.7, seed=i); jpg(im, S + f'p_{n}.jpg', 42); jpg(polaroid(im.resize((112, 84), Image.LANCZOS), ang=r.choice([-3, -2, 2, 3]), seed=i).convert('RGBA') if 0 else im.resize((112, 84), Image.LANCZOS), S + f'p_{n}_s.jpg', 48)
    for n, src, cap, a in (('pol1', 'van1', 'denise, mile 88,140', -4), ('pol2', 'keys', 'nadia', 3), ('pol3', 'duluth', 'gone fishing', -3)): g = polaroid(Image.open(out(S + f'p_{src}.jpg')).resize((126, 94), Image.LANCZOS), cap, a); bb = Image.new('RGB', g.size, rgb('#f8f1e0')); bb.paste(g, (0, 0), g); put2 = bb.convert('RGBA'); put(put2, tape(46, 15, 3, a), g.width // 2 - 23, 0); jpg(put2, S + n + '.jpg', 62)
    # merch
    def shirt(col, art, n):
        im = Image.new('RGBA', (150 * SS, 140 * SS), (0, 0, 0, 0)); d = ImageDraw.Draw(im); p = [(48, 14), (62, 20), (75, 22), (88, 20), (102, 14), (138, 36), (124, 62), (110, 54), (111, 130), (39, 130), (40, 54), (26, 62), (12, 36)]; wob(d, [(x * SS, y * SS) for x, y in p], rgb('#3a2c20') + (255,), 1.5, .6, random.Random(5), closed=True, fill=rgb(col) + (255,)); im = down(im, SS); put(im, art, 75 - art.width // 2, 78 - art.height // 2); gif(flat(im, '#f8f1e0'), S + n + '.gif', colors=48)
    shirt('#5b4632', sat(38, panel='#e9a23b', ink='#f6efdf', body='#5b4632', seed=2), 'm_shirt1'); a_ = Image.new('RGBA', (70, 46), (0, 0, 0, 0)); put(a_, hand('i saw', 9, '#22384a', 1.1, seed=2), 'c', -6); put(a_, hand('denise', 11, '#b3431d', 1.3, seed=4), 'c', 7); put(a_, hand('break down', 7, '#22384a', .9, seed=6), 'c', 24); shirt('#c9d3c2', a_, 'm_shirt2')
    b = Image.new('RGBA', (150, 110), (0, 0, 0, 0)); d = ImageDraw.Draw(b)
    for (x, y, c_) in ((34, 38, '#2f4d61'), (80, 30, '#c9572f'), (58, 78, '#d9a441'), (112, 74, '#7f9c6b')): d.ellipse((x - 20, y - 20, x + 20, y + 20), fill=rgb(c_) + (255,), outline=(40, 30, 20, 255), width=2); s_ = sat(20, ink='#1c1612', panel='#f6efdf', seed=x, dish=False); put(b, s_, x - s_.width // 2, y - s_.height // 2)
    gif(flat(b, '#f8f1e0'), S + 'm_pins.gif', colors=40)
    b = big.crop((100, 100, 200, 240)).convert('RGBA'); put(b, sat(50, seed=3, panel='#2b2320', body='#c8a273', ink='#2b2320'), 12, 18); put(b, hand('mapleton', 12, '#2b2320', 1.3, seed=2), 8, 92); put(b, typed('nov 27 2004', 9), 20, 114); jpg(b, S + 'm_poster.jpg', 62)
    # portraits nobody can be recognised in: drawn hands & things
    def icon(n, draw): b = Image.new('RGBA', (92 * SS, 92 * SS), rgb('#efe3c8') + (255,)); d = ImageDraw.Draw(b); q = random.Random(len(n)); W_ = lambda pts, c='#2b2320', w=1.6, **k: wob(d, [(x * SS, y * SS) for x, y in pts], rgb(c) + (255,), w, .6, q, **k); draw(W_); wob(d, [(3 * SS, 3 * SS), (89 * SS, 4 * SS), (88 * SS, 89 * SS), (4 * SS, 88 * SS)], rgb('#a07a50') + (255,), 1.2, .7, q, closed=True); gif(down(b, SS), S + n + '.gif', colors=32)
    F = lambda c: rgb(c) + (255,)
    icon('b_owen', lambda w: (w([(30, 60), (22, 74), (34, 84), (48, 76), (46, 62), (52, 52), (40, 46)], closed=True, curve=True, fill=F('#c9572f')), w([(44, 58), (76, 14)], w=3.4), w([(70, 12), (80, 8), (84, 16), (77, 20)], closed=True, fill=F('#2b2320')), w([(30, 72), (74, 14)], w=.6)))
    icon('b_tess', lambda w: (w([(20, 20), (72, 20), (72, 76), (20, 76)], closed=True, fill=F('#3d5a6b')), w([(46, 36), (62, 48), (46, 62), (31, 48)], closed=True, curve=True, fill=F('#efe3c8')), w([(46, 43), (52, 48), (46, 54), (40, 48)], closed=True, curve=True, fill=F('#2b2320')), w([(26, 26), (38, 26)], '#efe3c8'), w([(56, 26), (60, 26)], '#d9a441', w=3)))
    icon('b_bear', lambda w: (w([(22, 40), (46, 30), (72, 40), (72, 66), (46, 76), (22, 66)], closed=True, fill=F('#d9a441')), w([(22, 40), (46, 49), (72, 40)]), w([(30, 48), (40, 72)], w=1), w([(62, 48), (52, 72)], w=1), w([(14, 14), (50, 40)], w=2.4), w([(78, 12), (44, 40)], w=2.4)))
    icon('b_nadia', lambda w: (w([(10, 34), (82, 32), (82, 64), (10, 66)], closed=True, fill=F('#fff8ea')), [w([(x, 34), (x, 65)], w=1) for x in (20, 30, 40, 51, 61, 71)], [w([(x, 35), (x, 51)], w=4.4) for x in (20, 30, 51, 61, 71)], w([(18, 20), (26, 24)], '#c9572f'), w([(60, 18), (70, 24)], '#c9572f')))
    # wallpapers
    for n, sd in (('wall_kraft', 3), ('wall_night', 7)):
        w, h = 1024, 768
        if n == 'wall_kraft': b = kraft(w, h, seed=4).convert('RGBA'); ink, tc = '#2b2320', '#3a2c20'
        else: b = sky(w, h, seed=9); ink, tc = '#101820', '#f4ead2'
        for x, y, z, a, s2, pn in ((230, 300, 190, -12, 2, '#c9572f'), (760, 190, 120, 15, 5, '#d9a441'), (870, 430, 80, -20, 9, '#7f9c6b')): cord(b, x, 0, y - z * .36); g = shadowed(sat(z, seed=s2, ang=a, panel=pn, ink=ink), 5, 4, 120); put(b, g, x - g.width // 2, y - g.height // 2)
        put(b, hand('the paper satellites', 26, tc, 2.2, seed=9), 560, 690); jpg(b, S + n + '.jpg', 50); jpg(b.resize((160, 120), Image.LANCZOS), S + n + '_s.jpg', 55)
# ═════════════════════════ STATIC & SIGNAL ═════════════════════════
def grunge(w, h, seed=1, th=.52, scale=40, fall=True, splat=60, scratch=30):
    """A 2004 'grunge brush' mask."""
    n = fbm(w, h, scale, 6, seed, False); yy, xx = np.mgrid[0:h, 0:w]; d = np.hypot((xx - w / 2) / (w / 2), (yy - h / 2) / (h / 2)); k = n + (.28 - d * .42 if fall else 0); a = (np.clip((k - th) * 9, 0, 1) * 255).astype(np.uint8); m = Image.fromarray(a); dr = ImageDraw.Draw(m); r = random.Random(seed)
    for _ in range(splat): x, y, z = r.gauss(w / 2, w / 4), r.gauss(h / 2, h / 4), abs(r.gauss(0, 2.2)) + .4; dr.ellipse((x - z, y - z, x + z, y + z), fill=255)
    for _ in range(scratch): x, y, l = r.random() * w, r.random() * h, r.uniform(10, w / 3); dr.line((x, y, x + l, y + r.uniform(-6, 6)), fill=r.choice([0, 0, 255]), width=1)
    return m
def paint(im, mask, col, x=0, y=0, op=1.0):
    l = Image.new('RGBA', mask.size, rgb(col) + (0,)); l.putalpha(mask.point(lambda v: int(v * op))); return put(im, l, x, y)
def kite(size=90, seed=1, c=('#f58a1f', '#d4551a', '#ffc46b', '#e5701c'), ink='#0b1f33', ang=20, tail=True):
    r = random.Random(seed); S = size * SS; im = Image.new('RGBA', (int(S * 1.9), int(S * 1.9)), (0, 0, 0, 0)); d = ImageDraw.Draw(im); cx, cy = S * .95, S * .7; u = S / 100; P = lambda *a: [(cx + x * u, cy + y * u) for x, y in a]; I = rgb(ink) + (255,); w = max(1.2, size / 50)
    for tri, q in zip((((0, -50), (34, -8), (0, 0)), ((0, -50), (-34, -8), (0, 0)), ((34, -8), (0, 58), (0, 0)), ((-34, -8), (0, 58), (0, 0))), c): d.polygon(P(*tri), fill=rgb(q) + (255,))
    wob(d, P((0, -50), (34, -8), (0, 58), (-34, -8)), I, w, .7, r, closed=True); wob(d, P((0, -50), (0, 58)), I, w * .7, .5, r); wob(d, P((-34, -8), (34, -8)), I, w * .7, .5, r)
    if tail:
        t = P((0, 58), (14, 76), (-6, 92), (10, 112)); wob(d, t, I, w * .8, .6, r, curve=True)
        for x, y in t[1:]: d.polygon([(x - 7 * u, y - 4 * u), (x + 7 * u, y + 4 * u), (x + 7 * u, y - 4 * u), (x - 7 * u, y + 4 * u)], fill=rgb(c[2]) + (255,))
    return down(im.rotate(ang, Image.BICUBIC), SS)
def dots(w, h, col, n=5, mx=4): # halftone corner
    b = Image.new('RGBA', (w * 2, h * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(b)
    for y in range(0, h, n):
        for x in range(0, w, n): z = mx * (x / w) * (1 - y / h * .6); d.ellipse((x * 2 - z, y * 2 - z, x * 2 + z, y * 2 + z), fill=rgb(col) + (255,))
    return down(b, 2)
def pxt(s, size=10, col='#fff', f='Tahoma'): return text(s, f, size, col, aa=False, pad=1, ow=0)
def static():
    S = A + 'static/'; B0, B1, B2, OR = '#061726', '#15456b', '#9cc6dd', '#ff8a1e'
    H = duo(photo(363, 760, 180, .5, .35), '#04121f', '#15486e', '#7fb4d1').convert('RGBA'); H = Image.blend(H, Image.new('RGBA', H.size, rgb('#0d3350') + (255,)), .25)
    paint(H, grunge(420, 200, 5, .5, 60), '#04121f', -60, -10, .75); paint(H, grunge(420, 190, 9, .53, 50), OR, 380, 10, .92); paint(H, grunge(260, 150, 12, .56, 30), '#ffd9a0', 480, 40, .5); paint(H, grunge(760, 60, 21, .5, 30, False, 200, 90), '#e9f3f8', 0, 150, .9)
    put(H, kite(84, 2, ('#fff3dc', '#f4e0ba', '#ffffff', '#ead2a4'), ang=24), 560, 2); put(H, dots(150, 70, '#ffffff'), 606, 0)
    b = Image.new('RGBA', (760 * SS, 180 * SS), (0, 0, 0, 0)); wob(ImageDraw.Draw(b), [(x * SS, y * SS) for x, y in ((612, 118), (560, 150), (440, 120), (300, 160), (120, 130), (-10, 170))], (255, 243, 220, 255), 1.1, .7, random.Random(3), curve=True); H.alpha_composite(down(b, SS))
    put(H, text('static', 'Arial Black', 50, '#ffffff', shadow='#04121f', pad=6), 22, 40); put(H, text('&', 'Georgia Italic', 62, OR, shadow='#04121f', pad=6), 193, 28); put(H, text('signal', 'Arial Black', 50, '#ffffff', shadow='#04121f', pad=6), 250, 40)
    put(H, pxt('VERSION SEVEN :: KITE WEATHER', 10, '#ffd9a0'), 32, 108); put(H, pxt('the #1 paper satellites fansite // est. january 2002 // not official, just devoted', 10, '#bcd9e8'), 32, 121)
    for x, y in ((18, 18), (742, 18), (18, 150)): put(H, pxt('+', 11, '#ffffff'), x, y)
    put(H, pxt('i let out all the string i had', 10, '#04121f'), 462, 134); jpg(H, S + 'head.jpg', 58)
    g = Image.new('RGB', (8, 8), rgb('#0a2236')); d = ImageDraw.Draw(g); [g.putpixel((i, (7 - i)), rgb('#0e2c45')) for i in range(8)]; gif(g, S + 'bg.gif', colors=4, transparent=False)
    for i, n in enumerate(('the site', 'the band', 'the fans', 'downloads', 'exits', 'tagboard', 'next show', 'fan of the month', 'affiliates', 'status')):
        b = Image.new('RGBA', (150, 20), rgb('#15456b') + (255,)); paint(b, grunge(170, 30, 30 + i, .5, 24, False, 40, 0), OR, -10, -5); ImageDraw.Draw(b).rectangle((0, 0, 9 + font('Tahoma Bold', 11).getlength(n), 19), fill=rgb('#15456b') + (255,)); put(b, pxt(n, 11, '#ffffff', 'Tahoma Bold'), 8, 3); gif(b, S + 'm_' + n.replace(' ', '') + '.gif', colors=40, transparent=False)
    b = Image.new('RGBA', (430, 24), rgb('#dce9f1') + (255,)); paint(b, grunge(200, 34, 50, .48, 26, True, 60, 18), '#9cc6dd', 250, -5); paint(b, grunge(90, 34, 51, .47, 22, True, 40, 10), OR, 360, -5); gif(b, S + 'bar.gif', colors=40, transparent=False)
    gif(px(['O..', 'OO.', 'OOO', 'OO.', 'O..'], {'O': OR}, 1), S + 'arr.gif')
    # wallpapers
    def wallp(n, im): jpg(im, S + n + '.jpg', 46); jpg(im.resize((150, 112), Image.LANCZOS), S + n + '_s.jpg', 55)
    W = duo(photo(258, 1024, 768, .5, .5), '#0a2f4a', '#3f86a8', '#cfe6ee').convert('RGBA'); paint(W, grunge(900, 420, 61, .52, 120, True, 200, 90), OR, 200, 430, .9); put(W, kite(260, 4, ang=22), 560, 60); put(W, text('leave it alone', 'Georgia Italic', 46, '#ffffff'), 90, 590); put(W, text("and it'll come down when it's ready", 'Georgia Italic', 24, '#ffe6c0'), 96, 650); put(W, pxt('staticandsignal.net', 11), 900, 744); wallp('wall1', W)
    W = digicam(photo(765, 1024, 768, .5, .8), sat=.9, grain=4).convert('RGBA'); put(W, text("you're prettier when nobody's looking", 'Courier New', 24, '#e8c890'), 90, 250); put(W, text('OHIO BY NIGHT', 'Arial Black', 40, '#ffb060'), 86, 195); put(W, pxt('staticandsignal.net', 11), 900, 744); wallp('wall2', W)
    W = duo(photo(300, 1024, 768, .5, .5), '#35506a', '#b8cfdf', '#ffffff').convert('RGBA'); put(W, text('nobody owes anybody anything', 'Georgia', 40, '#35506a'), 190, 250); put(W, text('until tomorrow', 'Georgia Italic', 28, '#ff8a1e'), 620, 306); put(W, pxt('staticandsignal.net', 11, '#35506a'), 900, 744); wallp('wall3', W)
    W = duo(photo(619, 1024, 768, .5, .5), '#120a10', '#8a2f20', '#ffd9a0').convert('RGBA'); paint(W, grunge(700, 300, 71, .52, 90, True, 150, 60), '#04121f', -80, 480, .9); put(W, text('and i say', 'Courier New Bold', 30, '#ffd9a0'), 70, 570); put(W, text("i don't know", 'Courier New Bold', 54, '#ffffff'), 66, 606); put(W, pxt('staticandsignal.net', 11), 900, 744); wallp('wall4', W)
    # icons
    I = [(258, 'kite', 'weather', 'b'), (765, 'ohio', 'by night', 'n'), (619, 'who is', 'this', 'r'), (559, 'closed,', 'closed', 'w'), (41, 'static', 'cling', 'b'), (39, 'let it', 'play', 'n'), (145, 'owen', 'is terse', 's'), (1082, 'nadia', '<3', 'n'), (433, 'bear', 'irl', 's'), (451, 'denise', 'lives', 'b'), (695, 'the long', 'way', 's'), (232, 'leave that', 'one on', 'n')]
    for i, (pid, a_, b_, k) in enumerate(I):
        im = photo(pid, 100, 100, .5, .5, 1.3); im = duo(im, *{'b': ('#0a2f4a', '#5d9dbb', '#ffffff'), 'n': ('#05080f', '#50506a', '#ffe0b0'), 'r': ('#300808', '#b04030', '#ffe0c0'), 'w': ('#50687c', '#c8d8e4', '#ffffff'), 's': ('#2a1c10', '#a08058', '#fff0d0')}[k]).convert('RGBA'); d = ImageDraw.Draw(im); y = [58, 8, 62, 40, 10, 64, 58, 62, 70, 10, 62, 66][i]
        if k != 'w': d.rectangle((0, y, 99, y + 26), fill=(0, 0, 0, 255) if i % 2 else (255, 255, 255, 255))
        c_ = '#ffffff' if (i % 2 and k != 'w') else '#101820'; put(im, pxt(a_, 11, c_), 6, y + 1); put(im, text(b_, ['Georgia Italic', 'Impact', 'Courier New Bold', 'Arial Black'][i % 4], 13, '#ff8a1e', pad=1, ow=0), 24, y + 9); d = ImageDraw.Draw(im); d.rectangle((0, 0, 99, 99), outline=(0, 0, 0, 255)); d.rectangle((2, 2, 97, 97), outline=(255, 255, 255, 255)); gif(im, S + f'icon{i + 1:02d}.gif', colors=64, transparent=False, dither=True)
    # fan art
    pap = lambda w, h, s=1, c='#fbfaf4': noise(Image.new('RGB', (w, h), rgb(c)), 4, s).convert('RGBA')
    def drawn(w, h, fn, c='#fbfaf4', s=1): b = pap(w * 2, h * 2, s, c); l = Image.new('RGBA', (w * SS, h * SS), (0, 0, 0, 0)); d = ImageDraw.Draw(l); r = random.Random(s); fn(lambda pts, col='#333', wd=1.6, **k: wob(d, [(x * SS, y * SS) for x, y in pts], rgb(col) + (255,), wd, k.pop('j', 1), r, **{kk: (rgb(vv) + (255,) if kk == 'fill' else vv) for kk, vv in k.items()}), d); b = b.resize((w, h)); b.alpha_composite(down(l, SS)); return b
    def lisa(w, d):
        w([(0, 210), (80, 196), (200, 206), (320, 192)], '#3a7a3a', 3, curve=True)
        for x, c in ((70, '#c0392b'), (120, '#2e86c1'), (170, '#d68910'), (225, '#8e44ad')): w([(x, 200), (x, 150)], '#333'); w([(x - 14, 232), (x, 200), (x + 14, 232)], '#333'); w([(x - 20, 172), (x, 160), (x + 20, 172)], '#333'); w([(x - 14, 128), (x, 114), (x + 14, 128), (x, 146)], '#333', closed=True, curve=True, fill='#ffe2c4'); w([(x - 15, 126), (x - 10, 110), (x + 8, 108), (x + 16, 124)], c, 4, curve=True); w([(x - 10, 152), (x + 10, 152), (x + 12, 196), (x - 12, 196)], c, closed=True, fill=c)
        w([(20, 90), (110, 40), (210, 60), (262, 30)], '#333', 1); w([(262, 30), (290, 8), (300, 38), (276, 52)], '#e03030', closed=True, fill='#ff6a5a')
        for x, y in ((30, 20), (150, 18), (300, 90), (200, 24), (90, 60)): w([(x - 5, y), (x + 5, y)], '#e0a800'); w([(x, y - 5), (x, y + 5)], '#e0a800'); w([(x - 4, y - 4), (x + 4, y + 4)], '#e0a800', 1)
    im = drawn(320, 250, lisa, s=3); put(im, hand('the paper satellites', 15, '#c02080', 1.6, seed=4), 24, 228 - 2); put(im, hand('by lisa', 9, '#444', 1, seed=6), 250, 12); jpg(im, S + 'art1.jpg', 60)
    def px_band():
        b = Image.new('RGBA', (120, 64), rgb('#bfe3f5') + (255,)); d = ImageDraw.Draw(b); d.rectangle((0, 50, 120, 64), fill=rgb('#8cc86a') + (255,))
        for i, (hair, shirt, pant) in enumerate((('#3a2418', '#a83232', '#35507a'), ('#e8c060', '#35507a', '#3a3a3a'), ('#8a5a2a', '#d08a2a', '#5a4632'), ('#1a1418', '#6a4a8a', '#2a2a3a'))):
            x = 12 + i * 27; sk = '#f2cfa6' if i != 3 else '#c89468'; R = lambda a, c_, e=255: d.rectangle(tuple(a), fill=rgb(c_) + (e,))
            R((x + 3, 16, x + 12, 26), sk); R((x + 2, 13, x + 13, 18), hair); R((x + 2, 16, x + 3, 26 if i in (1, 3) else 20), hair); R((x + 12, 16, x + 13, 26 if i in (1, 3) else 20), hair); R((x + 5, 21, x + 6, 22), '#222222'); R((x + 9, 21, x + 10, 22), '#222222'); R((x + 7, 24, x + 8, 24), '#c05050'); R((x + 3, 27, x + 12, 39), shirt); R((x + 1, 28, x + 2, 37), sk); R((x + 13, 28, x + 14, 37), sk); R((x + 4, 40, x + 7, 52), pant); R((x + 9, 40, x + 12, 52), pant); R((x + 3, 52, x + 7, 53), '#222222'); R((x + 9, 52, x + 12, 53), '#222222')
            if i == 2: R((x + 4, 24, x + 11, 27), hair)
        return b.resize((360, 192), Image.NEAREST)
    im = px_band(); put(im, pxt('pixie_kay 2004 - DO NOT TAKE!!!', 11, '#c02080', 'Tahoma Bold'), 178, 176); gif(im, S + 'art2.gif', colors=48, transparent=False)
    def van(w, d):
        w([(40, 150), (40, 80), (70, 60), (230, 58), (262, 90), (286, 100), (286, 150)], '#333', 2, closed=True, fill='#d8b888'); w([(228, 66), (254, 92), (228, 94)], '#333', closed=True, fill='#cfe6f5'); w([(80, 74), (130, 72), (130, 98), (80, 99)], '#333', closed=True, fill='#cfe6f5'); w([(145, 72), (210, 70), (210, 97), (145, 98)], '#333', closed=True, fill='#cfe6f5')
        for x in (90, 236): w([(x - 20, 150), (x, 130), (x + 20, 150), (x, 170)], '#222', 2, closed=True, curve=True, fill='#444444'); w([(x - 7, 150), (x, 143), (x + 7, 150), (x, 157)], '#222', 1, closed=True, curve=True, fill='#dddddd')
        for k in range(4): w([(286 + k * 3, 90 - k * 18), (296 + k * 4, 76 - k * 18), (284 + k * 5, 64 - k * 18)], '#888', 2, curve=True)
        w([(10, 171), (330, 172)], '#333', 2)
    im = drawn(340, 200, van, s=8, c='#f4f4f0'); put(im, hand('denise', 22, '#8a2f10', 2.4, seed=4), 120, 100); put(im, hand('we had company', 9, '#555', 1.1, seed=4), 200, 178); jpg(im, S + 'art3.jpg', 60)
    im = duo(photo(228, 300, 380, .5, .5), '#3a2410', '#c08040', '#ffeac0').convert('RGBA'); paint(im, grunge(300, 200, 81, .5, 60), '#7a2010', 0, -30, .8); put(im, sat(110, seed=4, panel='#e9e0c8', body='#fff8e8', ink='#2a1408', ang=-16), 70, 40); put(im, text('ohio', 'Impact', 74, '#fff0d0'), 30, 260); put(im, text('BY NIGHT (gig poster, not real, i wish)', 'Arial', 11, '#fff0d0'), 32, 346); jpg(im, S + 'art4.jpg', 58)
    def tower(w, d):
        for a, b_ in (((140, 250), (160, 40)), ((180, 250), (160, 40))): w([a, b_], '#e8eef4', 2)
        for y in (220, 185, 150, 118, 90, 66): k = (250 - y) / 210 * 20; w([(140 + k, y), (180 - k, y)], '#e8eef4', 1.2); w([(140 + k, y), (180 - k - 3, y - 26)], '#e8eef4', 1)
        for z in (14, 26, 40): w([(160 - z, 34 - z * .5), (160 - z * 1.3, 40), (160 - z, 46 + z * .5)], '#ff8a1e', 1.4, curve=True); w([(160 + z, 34 - z * .5), (160 + z * 1.3, 40), (160 + z, 46 + z * .5)], '#ff8a1e', 1.4, curve=True)
        w([(40, 250), (40, 214), (64, 194), (90, 214), (90, 250)], '#e8eef4', 1.6); w([(56, 232), (70, 232), (70, 220), (56, 220)], '#ffc060', closed=True, fill='#ffc060')
    im = drawn(320, 262, tower, s=12, c='#10202e'); put(im, hand('goodnight to the hiss in his ear', 10, '#9cc6dd', 1.1, seed=9), 46, 246 - 4); jpg(im, S + 'art5.jpg', 60)
    im = pap(320, 220, 5, '#ffffff'); put(im, text('PAPPER SATELITES RULE!!!1', 'Comic Sans MS Bold', 18, '#ff0000'), 20, 12); d = ImageDraw.Draw(im); d.rectangle((60, 70, 120, 110), fill=(0, 0, 255, 255)); d.rectangle((140, 60, 180, 120), fill=(160, 160, 160, 255)); d.rectangle((200, 70, 260, 110), fill=(0, 0, 255, 255)); d.line((120, 90, 200, 90), fill=(0, 0, 0, 255), width=3); d.line((20, 150, 80, 120), fill=(255, 0, 0, 255), width=3); d.ellipse((240, 130, 300, 190), outline=(0, 160, 0, 255), width=4); put(im, text('PEW PEW (its got lazers)', 'Arial', 12, '#000000'), 30, 190); gif(im, S + 'art6.gif', colors=32, transparent=False)
    jpg(digicam(photo(103, 220, 165, .5, .6, 1.1), stamp="11 13 '04", warm=.4), S + 'fotm.jpg', 50); jpg(digicam(photo(452, 360, 240, .5, .5), stamp=None, grain=9), S + 'annex.jpg', 44); jpg(digicam(photo(998, 300, 210, .5, .5), warm=.6, grain=7), S + 'tapes.jpg', 46); jpg(duo(photo(495, 300, 220, .5, .5), '#0a1a26', '#4a6a7a', '#f0e6d0'), S + 'garage.jpg', 48)
    # old layouts
    V = [('v1', '#000000', '#ff66cc', 'Comic Sans MS Bold', 'bg'), ('v2', '#3a2a5a', '#ffe060', 'Times New Roman Bold', 'frames'), ('v3', '#ffffff', '#5aa0c8', 'Verdana Bold', 'left'), ('v4', '#efe3c8', '#8a2f10', 'Courier New Bold', 'mid'), ('v5', '#dfe8d0', '#4a7a3a', 'Georgia Bold', 'left'), ('v6', '#1a1a1a', '#d8d8d8', 'Arial Black', 'mid')]
    for i, (n, bgc, fg, f, k) in enumerate(V):
        im = Image.new('RGBA', (400, 300), rgb(bgc) + (255,)); d = ImageDraw.Draw(im); r = random.Random(i)
        if i == 0: [d.text((r.random() * 400, r.random() * 300), '*', font=font('Arial', 14), fill=(255, 255, 255, 255)) for _ in range(60)]
        ph = duo(photo([1082, 69, 41, 619, 228, 559][i], 340, 90), bgc if i != 2 and i != 3 and i != 4 else '#203040', fg, '#ffffff').convert('RGBA')
        if i: put(im, ph, 30, 12)
        put(im, text('static and signal' if i else '~*Static & Signal*~', f, 26, fg if i in (0, 1) else '#ffffff', outline='#000000' if i else None), 'c', 24 if i else 30)
        if k == 'frames': d.rectangle((0, 110, 90, 300), fill=rgb('#584a80') + (255,))
        x0, x1 = {'bg': (60, 340), 'frames': (104, 380), 'left': (130, 370), 'mid': (30, 370)}[k]
        for y in range(122, 290, 9): d.line((x0, y, x1 - r.randint(0, 80), y), fill=rgb(fg if i not in (2, 3, 4) else '#606060') + (255,), width=3)
        if k == 'left': d.rectangle((30, 114, 118, 290), fill=rgb(fg) + (255,))
        if k == 'mid': [d.rectangle((30 + j * 70, 104, 92 + j * 70, 114), fill=rgb(fg) + (255,)) for j in range(5)]
        gif(im.resize((160, 120), Image.LANCZOS), S + n + '.gif', colors=48, transparent=False)
    for n, t_, c1, c2 in (('af_lisa', "lisa's world", '#ff80c0', '#ffffff'), ('af_curb', 'curb appeal', '#222222', '#a0ff40'), ('af_tanuki', 'dj_tanuki', '#e8e4da', '#404040'), ('af_mork', 'MORKFJORD', '#000000', '#cccccc'), ('af_cookie', 'gloomcookie_', '#4a5a6a', '#ffffff'), ('af_bsides', 'b-sides club', '#8a2f10', '#ffe0b0')):
        b = Image.new('RGBA', (88, 31), rgb(c1) + (255,)); paint(b, grunge(100, 40, len(n) + 7, .5, 20), c2, -6, -4, .25); put(b, pxt(t_, 11, c2, 'Tahoma Bold'), 'c', 8); bevel(b); gif(b, S + n + '.gif', colors=24, transparent=False)
    b = Image.new('RGBA', (88, 31), rgb('#15456b') + (255,)); paint(b, grunge(70, 40, 90, .47, 20), OR, 30, -4); put(b, pxt('static&signal', 11, '#ffffff', 'Tahoma Bold'), 6, 4); put(b, pxt('v.7 kite weather', 10, '#ffd9a0'), 6, 16); bevel(b); gif(b, S + 'linkus.gif', colors=32, transparent=False)
    b = Image.new('RGBA', (120, 60), rgb('#0d3350') + (255,)); paint(b, grunge(120, 60, 91, .47, 30), OR, 20, 0); put(b, kite(30, 3, ('#fff3dc', '#f4e0ba', '#ffffff', '#ead2a4')), 64, -2); put(b, text('signal', 'Arial Black', 17, '#ffffff'), 2, 8); put(b, text('ring', 'Georgia Italic', 16, '#ffd9a0'), 18, 30); gif(b, S + 'ring.gif', colors=48, transparent=False)
# ═════════════════════════ MORKFJORD ═════════════════════════
def bmlogo(w=560, h=250, seed=6, col='#e8e8e8', word='MORKFJORD', k=3):
    """Nobody has ever read this."""
    r = random.Random(seed); im = Image.new('L', (w * k, h * k), 0); d = ImageDraw.Draw(im)
    def spike(x, y, a, l, t): # tapered thorn
        n = 14; c = r.uniform(-.5, .5); px0, py0 = x, y
        for i in range(n):
            a += c / n + r.uniform(-.05, .05); x += math.cos(a) * l / n; y += math.sin(a) * l / n; z = t * (1 - i / n) * k / 2 + .4; d.line((px0, py0, x, y), fill=255, width=max(1, int(z * 2))); px0, py0 = x, y
            if l > 26 * k and r.random() < .22: spike(x, y, a + r.choice([-1, 1]) * r.uniform(.4, 1.1), l * r.uniform(.25, .5), t * .6)
    n = len(word); cw = w * .78 / n; x0 = w * .11
    for i, c in enumerate(word):
        m = abs(i - (n - 1) / 2) / ((n - 1) / 2); H = h * (.36 + .26 * m ** 1.6); y0 = h * .5 - H * .52 + 6; X = x0 + i * cw
        for cur, st in GL[c]:
            p = [((X + (a * .92 + .04) * cw) * k, (y0 + b * H) * k) for a, b in st]; p = smooth(p) if cur else p; p = dense(p, 3)
            for j, (x, y) in enumerate(p):
                z = (2.6 + 1.4 * math.sin(j / 15)) * k / 1.6; d.ellipse((x - z * .8, y - z, x + z * .8, y + z), fill=255)
                if r.random() < .055: spike(x, y, r.choice([-1, 1]) * math.pi / 2 + r.uniform(-.5, .5), r.uniform(8, 26) * k, 3)
            for x, y in (p[0], p[-1]):
                up = y < (y0 + H / 2) * k; spike(x, y, (-1 if up else 1) * math.pi / 2 + r.uniform(-.35, .35), r.uniform(26, 62) * k * (.7 + m * .5), 5)
        if i in (0, n - 1):
            s = -1 if i == 0 else 1
            for q in range(7): spike((X + (0 if s < 0 else cw)) * k, (y0 + H * (.1 + .13 * q)) * k, (math.pi if s < 0 else 0) + r.uniform(-.7, .7), r.uniform(22, 52) * k, 5)
    for q in range(26): x = (x0 + r.random() * cw * n) * k; spike(x, h * .52 * k + r.uniform(-20, 30) * k, math.pi / 2 + r.uniform(-.12, .12), r.uniform(40, 86) * k, 3.4)
    a = np.asarray(im); m = np.maximum(a, a[:, ::-1] * (np.asarray(fbm(w * k, h * k, 60 * k, 3, 4, False)) > .6)); m = Image.fromarray(m.astype(np.uint8)).resize((w, h), Image.LANCZOS)
    o = Image.new('RGBA', (w, h), rgb(col) + (0,)); o.putalpha(m.point(lambda v: min(255, int(v * 1.35)))); return o
def grim(pid, w, h, cx=.5, cy=.5, z=1, con=1.7, br=.85, blur=0, seed=1):
    im = ImageOps.grayscale(photo(pid, w, h, cx, cy, z)); im = ImageOps.autocontrast(im, 2); im = ImageEnhance.Contrast(im).enhance(con); im = ImageEnhance.Brightness(im).enhance(br); return noise(im.convert('RGB'), 14, seed)
def morkfjord():
    S = A + 'morkfjord/'; k = lambda w, h: Image.new('RGBA', (w, h), (0, 0, 0, 255))
    LG = bmlogo()
    def lg(w, h): q = LG.resize((w, h), Image.LANCZOS); q.putalpha(q.split()[3].point(lambda v: min(255, int(v * 1.5)))); return q
    gif(LG, S + 'logo_t.gif', colors=6)
    b = k(560, 250); put(b, LG, 0, 0); gif(b, S + 'logo.gif', colors=12, transparent=False); gif(b.resize((240, 107), Image.LANCZOS), S + 'logo_s.gif', colors=10, transparent=False)
    t = np.zeros((200, 200), np.uint8); r = random.Random(2); im = Image.fromarray(t); d = ImageDraw.Draw(im)
    for _ in range(46): x, y = r.randrange(200), r.randrange(200); z = r.choice([0, 0, 0, 1]); d.ellipse((x, y, x + z, y + z), fill=r.choice([60, 90, 130]))
    gif(im.convert('RGB'), S + 'snow.gif', colors=6, transparent=False)
    f = digicam(photo(229, 800, 260, .5, .45), grain=10); f = ImageEnhance.Contrast(ImageOps.grayscale(f)).enhance(1.5); a = np.asarray(f).astype(float); yy = np.linspace(0, 1, 260)[:, None]; a *= np.clip(np.sin(yy * math.pi) * 1.25, 0, 1) * .62; jpg(Image.fromarray(a.astype(np.uint8)), S + 'forest.jpg', 48)
    def rune(s, n, sz=24, w=3): b = hand(s, sz, '#d8d8d8', w, j=1.4, seed=len(s) * 3, asp=.55, track=.3, twice=True); bb = k(b.width, b.height); put(bb, b, 0, 0); gif(bb, S + n + '.gif', colors=12, transparent=False)
    for s, n in (('tidings', 'h_tidings'), ('the horde', 'h_horde'), ('hymns', 'h_hymns'), ('battles', 'h_battles'), ('images', 'h_images'), ('wares', 'h_wares'), ('the press', 'h_press'), ('book of names', 'h_guest'), ('allies', 'h_links'), ('lore', 'h_lore')): rune(s, n)
    for s in ('tidings', 'horde', 'lore', 'hymns', 'battles', 'images', 'wares', 'press', 'guests', 'allies'):
        for on in (0, 1): b = hand(s, 15, '#ffffff' if on else '#a0a0a0', 1.9, j=1.2, seed=len(s), asp=.6, track=.32); bb = k(150, 30); put(bb, b, 'c', 2); gif(bb, S + f'n_{s}{"_on" if on else ""}.gif', colors=10, transparent=False)
    b = hand('enter the fjord', 26, '#e8e8e8', 3, j=1.5, seed=3, asp=.6, twice=True); bb = k(b.width + 10, b.height + 6); put(bb, b, 5, 3); gif(bb, S + 'enter.gif', colors=12, transparent=False); gif(b, S + 'enter_t.gif', colors=6)
    b = k(440, 14); d = ImageDraw.Draw(b); r = random.Random(8)
    for x in range(6, 434, 7): h_ = int((6 - abs(x - 220) / 50) * r.uniform(.5, 1.4)) + 1; d.polygon([(x - 3, 2), (x + 3, 2), (x, 3 + max(1, h_))], fill=(150, 150, 150, 255))
    d.line((6, 2, 434, 2), fill=(150, 150, 150, 255)); gif(b, S + 'icicle.gif', colors=6, transparent=False)
    P = {'woods1': (877, .5, .5, 1), 'woods2': (878, .5, .5, 1), 'lake': (552, .5, .5, 1), 'road': (559, .5, .5, 1), 'mtn': (260, .5, .5, 1), 'boots': (455, .5, .8, 1.1), 'boots2': (662, .5, .3, 1.1), 'wheel': (99, .5, .5, 1), 'garage': (284, .5, .5, 1), 'forks': (23, .5, .5, 1), 'cabin': (424, .1, .7, 1.8), 'plow': (964, .5, .5, 1), 'antler': (891, .5, .4, 1), 'eagle': (538, .5, .3, 1), 'swing': (820, .5, .5, 1), 'hood': (338, .7, .8, 1.3), 'trees': (254, .5, .5, 1), 'church': (510, .2, .6, 1.5), 'dog': (659, .5, .3, 1)}
    for i, (n, (p, cx, cy, z)) in enumerate(P.items()): im = grim(p, 360, 250, cx, cy, z, seed=i, con=1.5 if n not in ('woods1', 'hood') else 1.9); jpg(im, S + f'g_{n}.jpg', 44); jpg(im.resize((108, 75), Image.LANCZOS), S + f'g_{n}_s.jpg', 50)
    # the records
    def cov(n, im, sub): b = im.convert('RGBA'); l = lg(208, 93); put(b, l, 6, 8); put(b, text(sub, 'Times New Roman Italic', 13, '#d8d8d8', shadow='#000000'), 'c', 190); jpg(b, S + n + '.jpg', 55)
    cov('cov_plow', grim(964, 220, 220, .5, .5, 1, 1.6, .7), 'Frostbitten Snowplow'); cov('cov_lute', grim(1019, 220, 220, .5, .5, 1, 1.5, .8), 'Lutefisk Moon'); cov('cov_demo', grim(878, 220, 220, .5, .5, 1, 1.8, .6), 'demo 2001 (side B is blank)')
    def shirt(art, n, c='#141414'):
        im = Image.new('RGBA', (170 * SS, 160 * SS), (0, 0, 0, 255)); d = ImageDraw.Draw(im); p = [(54, 16), (70, 23), (85, 25), (100, 23), (116, 16), (156, 40), (140, 70), (125, 62), (126, 148), (44, 148), (45, 62), (30, 70), (14, 40)]; wob(d, [(x * SS, y * SS) for x, y in p], (120, 120, 120, 255), 1.4, .6, random.Random(5), closed=True, fill=rgb(c) + (255,)); im = down(im, SS); put(im, art, 85 - art.width // 2, 82 - art.height // 2); gif(im, S + n + '.gif', colors=20, transparent=False)
    shirt(lg(84, 38), 'm_shirt'); a = Image.new('RGBA', (80, 60), (0, 0, 0, 0)); put(a, lg(80, 36), 0, 0); put(a, pxt('PINE CO. MEAT', 10, '#c0c0c0'), 'c', 36); put(a, pxt('RAFFLE 2003', 10, '#c0c0c0'), 'c', 47); shirt(a, 'm_shirt2')
    b = k(170, 110); d = ImageDraw.Draw(b); d.rectangle((30, 34, 140, 86), fill=(70, 70, 70, 255), outline=(160, 160, 160, 255)); d.rectangle((20, 44, 30, 62), outline=(160, 160, 160, 255), width=3); d.rectangle((140, 44, 150, 62), outline=(160, 160, 160, 255), width=3); put(b, lg(100, 45), 36, 40); gif(b, S + 'm_dish.gif', colors=20, transparent=False)
    b = k(88, 31); put(b, lg(80, 36), 4, -2); bevel(b, 1, '#808080', '#303030'); gif(b, S + 'mf88.gif', colors=10, transparent=False)
# ═════════════════════════ dj_tanuki ═════════════════════════
def jtext(s, size=12, col='#333'):
    """Japanese bitmap-ish text, drawn (so nobody needs the font)."""
    f = ImageFont.truetype('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf', size); w = int(f.getlength(s)) + 2; im = Image.new('L', (w, size + 3), 0); d = ImageDraw.Draw(im); d.fontmode = '1'; d.text((1, 1), s, font=f, fill=255); o = Image.new('RGBA', im.size, rgb(col) + (0,)); o.putalpha(im); return o
TNK = ["..BB......BB..", ".BTTB....BTTB.", ".BTTBBBBBBTTB.", "..BTTTTTTTTB..", ".BTTTTTTTTTTB.", ".BTDDTTTTDDTB.", "BTDDWDTTDWDDTB", "BTDDDDTTDDDDTB", "BTTDDTBBTTDTTB", ".BTTTTBBTTTTB.", ".BTTTWWWWTTTB.", "..BBTTTTTTBB..", "....BBBBBB...."]
TP = {'B': '#3a2a20', 'T': '#b98a58', 'D': '#5a4030', 'W': '#ffffff'}
def street(day=False, W=240, H=50):
    im = Image.new('RGB', (W, H)); p = im.load(); r = random.Random(11); C = rgb
    top, mid, low = (C('#a8d0e0'), C('#c4e0e4'), C('#e8f0dc')) if day else (C('#0e1428'), C('#1c2644'), C('#3a3a60'))
    for y in range(H):
        for x in range(W): k = y / H * 2 + ((x + y * 2) % 4 < 2) * .16; p[x, y] = top if k < .55 else mid if k < 1.15 else low
    d = ImageDraw.Draw(im)
    if not day:
        for _ in range(40): x, y = r.randrange(W), r.randrange(22); p[x, y] = r.choice([C('#8890b0'), C('#d8dcf0'), C('#5a6488')])
        d.ellipse((204, 5, 213, 14), fill=C('#f0e8c0')); d.ellipse((201, 4, 210, 13), fill=C('#0e1428'))
    else: d.ellipse((200, 5, 212, 17), fill=C('#fff8d8')); [d.rectangle((x, y, x + w, y + 2), fill=C('#f4faf8')) for x, y, w in ((20, 8, 26), (26, 6, 14), (130, 12, 30), (138, 10, 16))]
    x = 0
    while x < W:
        w = r.randint(12, 26); h = r.randint(10, 26); c = C('#90b0b8') if day else C('#181e38'); d.rectangle((x, 40 - h, x + w, 42), fill=c)
        for wy in range(40 - h + 3, 38, 4):
            for wx in range(x + 2, x + w - 1, 4):
                if r.random() < (.9 if day else .28): d.rectangle((wx, wy, wx + 1, wy + 1), fill=C('#c8dce0') if day else r.choice([C('#f0d080'), C('#d8b060'), C('#90a8c8')]))
        x += w + 1
    d.rectangle((0, 42, W, H), fill=C('#788078') if day else C('#20222e')); d.line((0, 42, W, 42), fill=C('#a8b0a0') if day else C('#3c3e50'))
    for x in range(0, W, 14): d.line((x, 47, x + 6, 47), fill=C('#d8d8c8') if day else C('#5a5c60'))
    # konbini
    lit = C('#f4f8ff') if not day else C('#b8ccd0'); d.rectangle((84, 22, 142, 42), fill=C('#d8dcd8') if day else C('#8a90a0')); d.rectangle((84, 22, 142, 24), fill=C('#e07030')); d.rectangle((84, 25, 142, 25), fill=C('#ffffff')); d.rectangle((84, 26, 142, 27), fill=C('#2a8a50')); d.rectangle((87, 30, 121, 40), fill=lit); d.rectangle((125, 30, 139, 42), fill=lit); d.line((132, 30, 132, 42), fill=C('#7a8088'))
    for x in range(89, 120, 3): d.rectangle((x, 35, x + 1, 39), fill=r.choice([C('#d85050'), C('#e0a030'), C('#4080c0'), C('#50a060'), C('#c060a0')]))
    if not day:
        for x in range(82, 145): # spill of light
            for y in range(43, 47):
                if (x + y) % 2: p[x, y] = C('#5a6070')
    for vx, c in ((148, '#c03838'), (157, '#3868b0')): d.rectangle((vx, 28, vx + 7, 42), fill=C(c)); d.rectangle((vx + 1, 30, vx + 6, 35), fill=C('#f8f8f0') if not day else C('#c8d0c8')); [d.point((vx + 1 + k, 32), fill=C(q)) for k, q in enumerate(('#d04040', '#40a050', '#e0a030', '#4060c0', '#a04080'))]; d.rectangle((vx + 2, 38, vx + 5, 39), fill=C('#202020'))
    for px_ in (70, 178): d.line((px_, 8, px_, 44), fill=C('#504840') if day else C('#0a0c18')); d.line((px_ - 5, 11, px_ + 5, 11), fill=C('#504840') if day else C('#0a0c18')); d.line((px_ - 4, 14, px_ + 4, 14), fill=C('#504840') if day else C('#0a0c18'))
    for a, b_ in ((-40, 70), (70, 178), (178, 290)):
        for off in (11, 14):
            for x in range(max(0, a), min(W, b_)): t = (x - a) / (b_ - a); y = int(off + 7 * 4 * t * (1 - t) * .5); p[x, y] = C('#6a7070') if day else C('#0a0c18')
    im = im.convert('RGBA'); t = px(TNK, TP); put(im, t, 166, 30); return im.resize((W * 2, H * 2), Image.NEAREST)
def tanuki():
    S = A + 'tanuki/'; gif(street(False), S + 'head_night.gif', colors=48, transparent=False); gif(street(True), S + 'head_day.gif', colors=48, transparent=False)
    gif(px(TNK, TP), S + 'tnk.gif'); gif(px(TNK, TP, 4), S + 'tnk4.gif'); T2 = [l.replace('W', 'D') if i == 6 else l for i, l in enumerate(TNK)]; gif([px(TNK, TP, 2)] * 1 + [px(T2, TP, 2)], S + 'tnk_blink.gif', ms=[2600, 160])
    g = Image.new('RGB', (6, 6), rgb('#dfe3dc')); g.putpixel((1, 1), rgb('#cdd3ca')); g.putpixel((4, 4), rgb('#cdd3ca')); gif(g, S + 'bg.gif', colors=3, transparent=False); g = Image.new('RGB', (6, 6), rgb('#171b2c')); g.putpixel((1, 1), rgb('#20263c')); g.putpixel((4, 4), rgb('#20263c')); gif(g, S + 'bgn.gif', colors=3, transparent=False)
    K = {'K': '#404848', 'R': '#d05848', 'G': '#68a070', 'Y': '#e0b048', 'B': '#5880a8', 'W': '#ffffff', 'L': '#b8c0b8', 'P': '#c878a0'}
    IC = {
     'home': ["......KK......", ".....KRRK.....", "....KRRRRK....", "...KRRRRRRK...", "..KRRRRRRRRK..", ".KKKKKKKKKKKK.", "..KWWWWWWWWK..", "..KWBBWWKKWK..", "..KWBBWWKYWK..", "..KWWWWWKKWK..", "..KKKKKKKKKK.."],
     'note': ["....KKKKKKKK..", "....KRRRRRRK..", "....KKKKKKKK..", "....K......K..", "....K......K..", "....K......K..", "....K......K..", "..KKK....KKK..", ".KRRK...KRRK..", ".KRRK...KRRK..", "..KK.....KK..."],
     'cam': ["..............", "...KKKK.......", ".KKKLLKKKKKKK.", ".KLLLLLLLLYLK.", ".KLLLKKKKLLLK.", ".KLLKBBBBKLLK.", ".KLLKBWBBKLLK.", ".KLLKBBBBKLLK.", ".KLLLKKKKLLLK.", ".KKKKKKKKKKKK.", ".............."],
     'synth': ["..............", ".KKKKKKKKKKKK.", ".KLRLYLGLLLLK.", ".KLLLLLLLBBLK.", ".KKKKKKKKKKKK.", ".KWKWKWWKWKWK.", ".KWKWKWWKWKWK.", ".KWWWWWWWWWWK.", ".KWWWWWWWWWWK.", ".KKKKKKKKKKKK.", ".............."],
     'pen': ["..........KK..", ".........KYYK.", "........KYYYK.", ".......KYYYK..", "......KYYYK...", ".....KYYYK....", "....KYYYK.....", "...KWYYK......", "...KWWK.......", "..KKKK........", "..KK.........."],
     'bbs': ["..KKKKKKKKK...", ".KWWWWWWWWWK..", ".KWKKKKKKWWK..", ".KWWWWWWWWWK..", ".KWKKKKWWWWK..", ".KWWWWWWWWWK..", "..KKKWWKKKK...", "....KWK.......", "....KK........", "....K.........", ".............."],
     'link': ["..............", "..KKKKK.......", ".KGGGGGK......", ".KG...GKKKKK..", ".KG..KKGBBBBK.", ".KG..KG..G.BK.", ".KGGGGBK...BK.", "..KKKKBK...BK.", ".....KBBBBBBK.", "......KKKKKK..", ".............."],
     'toy': ["..............", ".KKK.KKK.KKK..", ".KRK.KWK.KRK..", ".KKK.KKK.KKK..", "..............", ".KKK.KKK.KKK..", ".KWK.KYK.KWK..", ".KKK.KKK.KKK..", "..............", ".KKKKKKKKKKK..", ".............."],
     'vend': ["..KKKKKKKKK...", "..KRRRRRRRK...", "..KWWWWWWRK...", "..KWRGYBWRK...", "..KWWWWWWYK...", "..KWBPRGWRK...", "..KWWWWWWRK...", "..KRRRRRRRK...", "..KRKKKKRRK...", "..KRRRRRRRK...", "..KKKKKKKKK..."],
     'who': ["..KK....KK....", ".KYYK..KYYK...", ".KYYYKKYYYK...", "..KYYYYYYK....", ".KYKKYYKKYK...", ".KYKKYYKKYK...", ".KYYYKKYYYK...", "..KYYYYYYK....", "...KKKKKK.....", "..............", ".............."]}
    for n, rows in IC.items(): gif(px(rows, K), S + f'i_{n}.gif')
    car = ["KKKKKKKKKKKKKKKKKKKKKKKK", "KLLLLLLLLLLLLLLLLLLLLLLK", "KLYYYLYYYLKKLYYYLYYYLLLK", "KLYYYLYYYLYYLYYYLYYYLLLK", "KLYYYLYYYLYYLYYYLYYYLLLK", "KLLLLLLLLLYYLLLLLLLLLLLK", "KGGGGGGGGGGGGGGGGGGGGGGK", "KLLLLLLLLLYYLLLLLLLLLLLK", "KKKKKKKKKKKKKKKKKKKKKKKK", "..KK.KK..........KK.KK.."]
    gif(px([(c + 'K') * 3 if i < 9 else (c + '.') * 3 for i, c in enumerate(car)], K), S + 'train.gif')
    for i, (c1, c2, hot) in enumerate((('#5a3820', '#e8c060', 1), ('#f0e0c0', '#b05030', 1), ('#50b870', '#ffffff', 0), ('#d8b880', '#705030', 0), ('#f0d040', '#d08020', 1), ('#f0b0b8', '#ffffff', 0), ('#c03030', '#ffffff', 0), ('#3868b0', '#ffffff', 0), ('#282828', '#d8d8d8', 1), ('#88c8d8', '#ffffff', 0), ('#a87848', '#3a2a20', 1), ('#787878', '#f0e040', 0))):
        b = Image.new('RGBA', (12, 20), (0, 0, 0, 0)); d = ImageDraw.Draw(b); d.rectangle((1, 1, 10, 18), fill=rgb(c1) + (255,), outline=(40, 48, 48, 255)); d.line((3, 0, 8, 0), fill=(120, 128, 128, 255)); d.line((3, 19, 8, 19), fill=(40, 48, 48, 255)); d.rectangle((2, 7, 9, 12), fill=rgb(c2) + (255,)); d.line((3, 2, 3, 17), fill=tuple(min(255, v + 50) for v in rgb(c1)) + (255,)); d.point((6, 9), fill=rgb(c1) + (255,)); d.point((7, 10), fill=rgb(c1) + (255,)); gif(b.resize((24, 40), Image.NEAREST), S + f'can{i:02d}.gif')
    for s_, n in (('\u97f3', 'j_oto'), ('\u5199\u771f', 'j_photo'), ('\u65e5\u8a18', 'j_nikki'), ('\u6a5f\u6750', 'j_gear'), ('\u63b2\u793a\u677f', 'j_bbs'), ('\u9023\u7d50', 'j_link'), ('\u904a\u3073', 'j_toy'), ('\u81ea\u8ca9\u6a5f', 'j_vend'), ('\u72f8', 'j_tnk'), ('\u304a\u3084\u3059\u307f', 'j_night'), ('\u5de5\u4e8b\u4e2d', 'j_koji'), ('\u30ad\u30ea\u756a', 'j_kiri')): gif(jtext(s_, 12, '#6a7468'), S + n + '.gif')
    gif(px(["Y.YYY.Y", ".YYYYY.", "YYWYWYY", "YYYYYYY", "YYWWWYY", ".YYYYY.", "Y.YYY.Y"], K), S + 'sun.gif'); gif(px(["..YYY..", ".YYY...", "YYY....", "YYY....", "YYYY..Y", ".YYYYY.", "..YYY.."], K), S + 'moon.gif')
    P = [('p01', 223, .5, .5, 1, '04 11 14  03:41'), ('p02', 579, .5, .5, 1, '04 11 09  02:10'), ('p03', 171, .5, .5, 1, '04 11 01  04:25'), ('p04', 797, .5, .6, 1.3, '04 10 22  00:52'), ('p05', 232, .5, .5, 1, '04 10 15  03:33'), ('p06', 242, .5, .5, 1, '04 10 08  05:02'), ('p07', 345, .5, .5, 1, '04 09 27  01:09'), ('p08', 781, .5, .5, 1, '04 09 26  01:16'), ('p09', 1078, .5, .5, 1, '04 09 12  23:58'), ('p10', 975, .5, .5, 1, '04 08 30  02:44'), ('p11', 1033, .5, .5, 1, '04 08 21  00:40'), ('p12', 351, .5, .5, 1, '04 08 03  03:19'), ('p13', 694, .5, .5, 1, '04 07 19  01:50'), ('p14', 460, .3, .3, 1.2, '04 06 30  02:02'), ('p15', 149, .5, .5, 1, '04 06 11  04:47'), ('p16', 827, .5, .5, 1, '03 08 15  19:20')]
    for i, (n, pid, cx, cy, z, s_) in enumerate(P):
        im = photo(pid, 320, 240, cx, cy, z); im = digicam(im, grain=11, sat=.8, dark=.95, soft=.9, seed=i); d = ImageDraw.Draw(im); d.text((6, 224), s_, font=font('Courier New Bold', 11), fill=(240, 170, 80)); jpg(im, S + n + '.jpg', 36); jpg(crop(im, 48, 48), S + n + '_s.jpg', 52)
    for n, t_, c in (('cov1', 'last train loop', ('#101828', '#48688a', '#f0d890')), ('cov2', 'vending machine heart', ('#280c10', '#b04048', '#fff0d8')), ('cov3', '3am konbini', ('#0c2018', '#489070', '#f4fff0'))):
        b = duo(photo({'cov1': 242, 'cov2': 619, 'cov3': 351}[n], 40, 40), *c).resize((120, 120), Image.NEAREST).convert('RGBA'); put(b, px(TNK, TP, 2), 86, 88); ImageDraw.Draw(b).rectangle((0, 0, 119, 11), fill=(255, 255, 255, 255)); put(b, pxt(t_, 9, '#303838', 'Verdana'), 3, 0); gif(b, S + n + '.gif', colors=40, transparent=False)
    b = Image.new('RGBA', (88, 31), rgb('#dfe3dc') + (255,)); put(b, px(TNK, TP, 1), 5, 9); put(b, pxt('dj_tanuki', 10, '#404848', 'Verdana'), 24, 5); put(b, pxt('bleeps, trains', 9, '#7a8478', 'Verdana'), 24, 16); ImageDraw.Draw(b).rectangle((0, 0, 87, 30), outline=(64, 72, 72, 255)); gif(b, S + 'b88.gif', colors=16, transparent=False)
# ═════════════════════════ TIN ROBOT RECORDS ═════════════════════════
TC = dict(cream='#f7ecd0', red='#c63a2b', teal='#2c7d7b', mus='#e2a636', ink='#2a211c', tin='#c9c4b4', dk='#8f8a7c', br='#7a4a2a')
def shades(c, *ks): return ['#%02x%02x%02x' % tuple(min(255, int(v * k)) for v in rgb(c)) for k in ks]
def robot(h=130, body='red', lim='teal', seed=3, eye='mus', corsage=False, mad=False, key=True):
    """Gil's robot: a wind-up tin toy with a speaker for a stomach."""
    r = random.Random(seed); u = h * SS / 140; W = int(150 * u); im = Image.new('RGBA', (W, int(146 * u)), (0, 0, 0, 0)); d = ImageDraw.Draw(im); I = rgb(TC['ink']) + (255,); w = max(1.2, h / 58); F = lambda c: rgb(TC.get(c, c)) + (255,); cx = 75
    P = lambda *a: [((cx + x) * u, y * u) for x, y in a]; L = lambda pts, f=None, k=1, c=I, **q: wob(d, P(*pts), c, w * k, .5, r, closed=f is not None, fill=F(f) if f else None, **q)
    R = lambda x0, y0, x1, y1, f, k=1: L([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], f, k)
    E = lambda x, y, q, f, k=1: (d.ellipse(((cx + x - q) * u, (y - q) * u, (cx + x + q) * u, (y + q) * u), fill=F(f) if f else None, outline=I, width=max(1, int(w * SS * k))))
    if key: R(34, 72, 46, 77, 'dk'); L([(46, 74), (52, 62), (60, 66), (56, 75), (60, 84), (52, 87)], 'mus', curve=True)
    for s in (-1, 1): R(8 * s, 108, 20 * s, 126, 'dk'); L([(4 * s, 138), (4 * s, 128), (10 * s, 124), (22 * s, 124), (28 * s, 131), (28 * s, 138)], lim)
    for s in (-1, 1): L([(34 * s, 58), (46 * s, 62), (50 * s, 80), (48 * s, 92), (41 * s, 92), (42 * s, 80), (34 * s, 70)], lim); L([(40 * s, 92), (38 * s, 102), (43 * s, 106)], k=1.4); L([(49 * s, 92), (53 * s, 101), (48 * s, 106)], k=1.4)
    R(-34, 52, 34, 110, body); R(-7, 44, 7, 52, 'dk'); R(-26, 12, 26, 45, 'tin'); [R(26 * s, 22, 32 * s, 34, body) for s in (-1, 1)]
    L([(0, 12), (0, 4)]); E(0, 3, 3.4, body)
    for s in (-1, 1): E(11 * s, 25, 7, eye); E(11 * s + 1, 25, 2.6, 'ink')
    if mad: [L([(3 * s, 16), (19 * s, 13)], k=1.3) for s in (-1, 1)]
    R(-14, 35, 14, 41, 'cream', .8); [L([(x, 35), (x, 41)], k=.6) for x in (-9, -4, 1, 6, 10)]
    E(-10, 83, 18, 'cream'); [E(-10, 83, q, None, .5) for q in (13, 8)]; E(-10, 83, 3.5, 'ink'); E(21, 64, 6.5, 'cream'); L([(21, 64), (24, 60)], k=.8); [E(21, y, 3, c, .7) for y, c in ((79, 'mus'), (89, 'teal' if body != 'teal' else 'red'), (99, 'cream'))]
    for x, y in ((-31, 55), (31, 55), (-31, 107), (31, 107), (-23, 15), (23, 15), (-23, 42), (23, 42)): d.ellipse(((cx + x - 1.1) * u, (y - 1.1) * u, (cx + x + 1.1) * u, (y + 1.1) * u), fill=I)
    d.line([p for p in P((-28, 58), (-28, 66))], fill=(255, 255, 255, 120), width=int(3 * u)); d.line([p for p in P((-20, 17), (-20, 27))], fill=(255, 255, 255, 150), width=int(3 * u))
    if corsage: [E(-26 + x, 60 + y, 4, '#f2b8c0', .6) for x, y in ((-4, 0), (4, 0), (0, -4), (0, 4))]; E(-26, 60, 2.5, 'mus', .5); L([(-7, 47), (-15, 43), (-15, 52), (-7, 48), (8, 48), (16, 43), (16, 52), (7, 47)], 'ink')
    return down(im, SS)
def tinrobot():
    S = A + 'tinrobot/'; r = random.Random(8); C = TC
    bg = ramp(.5 + (fbm(160, 160, 40, 4, 3) - .5) * .5, '#efe0bd', '#f7ecd0', '#fbf3de'); bg = noise(bg, 3, 2); jpg(bg, S + 'paper.jpg', 60)
    def panel(w, h, c, seed=1, riv=True):
        b = ramp(.5 + (fbm(w, h, 70, 4, seed, False) - .5) * .5, *shades(C.get(c, c), .9, 1, 1.07)); b = noise(b, 3, seed).convert('RGBA'); d = ImageDraw.Draw(b); d.rectangle((0, 0, w - 1, h - 1), outline=rgb(C['ink'])); d.line((1, 1, w - 2, 1), fill=(255, 255, 255, 90)); d.line((1, 1, 1, h - 2), fill=(255, 255, 255, 90)); d.line((1, h - 2, w - 2, h - 2), fill=(0, 0, 0, 70))
        o = Image.new('RGBA', b.size, (0, 0, 0, 0)); e = ImageDraw.Draw(o)
        if riv:
            for x in (5, w - 6):
                for y in (5, h - 6): e.ellipse((x - 2, y - 2, x + 2, y + 2), fill=(60, 45, 35, 150)); e.point((x - 1, y - 1), fill=(255, 255, 255, 220))
        b.alpha_composite(o); return b
    H = panel(740, 150, 'teal', 4); d = ImageDraw.Draw(H)
    o = Image.new('RGBA', H.size, (0, 0, 0, 0)); e = ImageDraw.Draw(o)
    for k in range(40): a0, a1 = k * math.pi / 20, (k + .5) * math.pi / 20; e.polygon([(92, 86), (92 + 900 * math.cos(a0), 86 + 900 * math.sin(a0)), (92 + 900 * math.cos(a1), 86 + 900 * math.sin(a1))], fill=(255, 245, 215, 26))
    H.alpha_composite(o); put(H, robot(138), 18, 6); q = hand('tin robot', 62, C['cream'], 6.5, .7, seed=5, asp=.7, bounce=.04); qs = hand('tin robot', 62, C['ink'], 6.5, .7, seed=5, asp=.7, bounce=.04); put(H, qs, 184, 21); put(H, q, 180, 17); p2 = panel(176, 30, 'red', 2, False); put(H, p2, 184, 100); put(H, hand('records', 17, C['cream'], 2.2, .4, seed=3, track=.5), 203, 101)
    put(H, typed('Dayton, Ohio  /  since 1998  /  we answer the mail', 12, C['cream'], 2), 372, 107)
    jpg(H, S + 'head.jpg', 66)
    for n in ('news', 'bands', 'catalog', 'order', 'mp3s', 'demos', 'history', 'contact', 'links'):
        for on in (0, 1): b = panel(82, 28, 'mus' if on else 'red', len(n) + on); g = hand(n, 11, C['ink'] if on else C['cream'], 1.8, .4, seed=len(n), track=.34); put(b, g, (82 - g.width) // 2, 2); gif(b, S + f'n_{n}{"_on" if on else ""}.gif', colors=40, transparent=False)
    for n in ('news', 'the bands', 'the catalog', 'mail order', 'mp3s', 'demo policy', 'how this happened', 'contact', 'links', 'out of print'): g = hand(n, 26, C['red'], 2.8, .7, seed=len(n) + 2); gif(g, S + 't_' + n.replace(' ', '') + '.gif', colors=12)
    b = Image.new('RGBA', (500, 9), (0, 0, 0, 0)); d = ImageDraw.Draw(b); d.rectangle((0, 3, 499, 5), fill=rgb(C['ink']) + (255,)); [(d.ellipse((x - 4, 0, x + 4, 8), fill=rgb(C['mus']) + (255,), outline=rgb(C['ink']) + (255,))) for x in range(10, 500, 48)]; gif(b, S + 'rule.gif', colors=8)
    gif(robot(150), S + 'robot.gif', colors=40); gif(robot(70, 'teal', 'red', 5), S + 'robot_s.gif', colors=32); gif(robot(90, 'mus', 'teal', 7, 'red', mad=True), S + 'robot_mad.gif', colors=32); gif([robot(96, seed=k, key=True).rotate(a, Image.BICUBIC, center=(50, 92)) for k, a in ((3, 0), (4, 3), (3, 0), (4, -3))], S + 'robot_walk.gif', ms=220)
    # covers
    def cov(n, im): im = im.convert('RGBA'); ImageDraw.Draw(im).rectangle((0, 0, im.width - 1, im.height - 1), outline=(60, 50, 40, 255)); jpg(im, S + n + '.jpg', 66); jpg(im.resize((96, 96), Image.LANCZOS), S + n + '_s.jpg', 66)
    N = lambda c, s=1: noise(ramp(.5 + (fbm(200, 200, 60, 4, s, False) - .5) * .4, *shades(c, .9, 1, 1.06)), 3, s).convert('RGBA')
    def canv(b): o = Image.new('RGBA', (b.width * SS, b.height * SS), (0, 0, 0, 0)); d = ImageDraw.Draw(o); q = random.Random(b.width + len(b.tobytes()) % 97); return o, lambda pts, c='ink', w=2, j=.6, **k: wob(d, [(x * SS, y * SS) for x, y in pts], rgb(C.get(c, c)) + (255,), w, j, q, **{a: (rgb(C.get(v, v)) + (255,) if a == 'fill' else v) for a, v in k.items()}), lambda x, y, r_, c, oc=None, w=2: d.ellipse(((x - r_) * SS, (y - r_) * SS, (x + r_) * SS, (y + r_) * SS), fill=rgb(C.get(c, c)) + (255,) if c else None, outline=rgb(C.get(oc, oc)) + (255,) if oc else None, width=w * SS)
    b = N('#ead9b0', 1); o, w_, e_ = canv(b); w_([(50, 78), (78, 70), (78, 142), (50, 134)], fill='red', closed=True); w_([(150, 78), (122, 70), (122, 142), (150, 134)], fill='red', closed=True)
    for k in range(6): w_([(78 + k * 8, 70 + (k % 2) * 6), (82 + k * 8, 76 - (k % 2) * 6), (82 + k * 8, 136 + (k % 2) * 6), (78 + k * 8, 142 - (k % 2) * 6)], fill='cream' if k % 2 else 'mus', closed=True, w=1.3)
    for k in range(5): e_(58, 86 + k * 10, 2.4, 'cream'); w_([(132, 84 + k * 10), (146, 84 + k * 10)], 'cream', 3)
    b.alpha_composite(down(o, SS)); put(b, hand('waltz for eleanor', 13, C['ink'], 1.7, seed=4), 'c', 14); put(b, typed('WALT PRUITT, accordion', 11), 'c', 168); cov('tr001', b)
    b = N('#f2c84a', 2); o, w_, e_ = canv(b); w_([(40, 150), (100, 164), (160, 150), (100, 138)], curve=True, closed=True, fill='#ffffff')
    for k in range(5): y = 140 - k * 14; w_([(56, y), (100, y + 12), (144, y), (144, y - 8), (100, y + 2), (56, y - 8)], closed=True, fill='#c98a3c'); w_([(56, y - 8), (100, y + 3), (144, y - 8), (100, y - 18)], curve=True, closed=True, fill='#e8b868')
    w_([(90, 68), (108, 72), (112, 62), (94, 58)], closed=True, fill='#fff2a0'); w_([(70, 78), (66, 96), (72, 108)], '#8a4a18', 5); b.alpha_composite(down(o, SS)); put(b, hand('sgt. pancake', 19, '#a8281c', 2.4, seed=8), 'c', 6); put(b, hand('breakfast for dinner', 11, C['ink'], 1.4, seed=5), 'c', 172); cov('tr002', b)
    b = N('#3fa6c8', 3); o, w_, e_ = canv(b)
    for y in (70, 110, 150): [w_([(x, y + math.sin(x / 9) * 2), (x + 9, y + math.sin((x + 9) / 9) * 2)], 'red' if (x // 10) % 2 else '#ffffff', 5, .2) for x in range(-4, 204, 10)]
    for y in (88, 92, 128, 132, 172, 176): w_([(x, y + math.sin(x / 7) * 3) for x in range(0, 201, 12)], '#8fd4ea', 1.4)
    b.alpha_composite(down(o, SS)); k = Image.new('RGBA', (128, 48), rgb('#ffffff') + (255,)); ImageDraw.Draw(k).rectangle((2, 2, 125, 45), outline=rgb('#c8281c') + (255,), width=3); put(k, pxt('NO RUNNING', 15, '#c8281c', 'Arial Black'), 'c', 12); put(b, k, 36, 84); put(b, hand('municipal pool', 16, '#ffffff', 2, seed=9), 'c', 12); cov('tr003', b)
    b = N('#b08a58', 4); k = Image.new('RGBA', (170, 120), rgb('#f2f23a') + (255,)); put(k, hand('garage', 27, '#181818', 4.2, seed=2), 'c', 4); put(k, hand('sale', 27, '#181818', 4.2, seed=3), 'c', 40); put(k, typed('11 bands. 46 min. no early birds', 8, '#181818', 2), 'c', 94); k = k.rotate(5, Image.BICUBIC, expand=True); put(b, shadowed(k, 3, 2), 2, 24); cov('tr004', b)
    b = duo(photo(635, 200, 200, .5, .5), '#2a1a10', '#9a6a3a', '#f4e2c0').convert('RGBA'); put(b, hand('hollis', 23, '#f7ecd0', 2.6, seed=3), 12, 8); put(b, typed('& the understudies', 11, '#f7ecd0', 2), 12, 40); put(b, hand('day-old', 23, '#e2a636', 2.8, seed=8), 52, 160); cov('tr005', b)
    b = N('#2c7d7b', 6); o, w_, e_ = canv(b); w_([(46, 44), (154, 44), (154, 178), (46, 178)], closed=True, fill='cream')
    for k, c in enumerate('123456789*0#'): x, y = 66 + k % 3 * 34, 62 + k // 3 * 33; w_([(x - 12, y - 11), (x + 12, y - 11), (x + 12, y + 11), (x - 12, y + 11)], closed=True, fill='red' if k in (7,) else 'tin', w=1.5)
    b.alpha_composite(down(o, SS)); [put(b, pxt(c, 13, C['ink'], 'Arial Black'), 61 + k % 3 * 34, 53 + k // 3 * 33) for k, c in enumerate('123456789*0#')]; put(b, hand('the dial tones', 15, C['cream'], 1.9, seed=6), 'c', 4); put(b, typed('please hold', 11, C['cream']), 'c', 181); cov('tr006', b)
    b = N('#d8d2c2', 7); o, w_, e_ = canv(b); [w_([(x, 20), (x + 10, 20)], 'dk', 2) for x in range(20, 180, 18)]; [w_([(x, 180), (x + 10, 180)], 'dk', 2) for x in range(20, 180, 18)]; [w_([(20, y), (20, y + 10)], 'dk', 2) for y in range(20, 180, 18)]; [w_([(180, y), (180, y + 10)], 'dk', 2) for y in range(20, 180, 18)]; b.alpha_composite(down(o, SS)); put(b, typed('black ice advisory', 12), 'c', 70); put(b, typed('if found please call gil', 10), 'c', 104); cov('tr007', b)
    def ph(n, pid, cols, t1, t2, s1=17, c1='#ffffff', y1=10, y2=176, **k): b = duo(photo(pid, 200, 200, k.get('x', .5), k.get('y', .5), k.get('z', 1)), *cols).convert('RGBA'); dk = Image.new('RGBA', (200, 200), (0, 0, 0, 0)); ImageDraw.Draw(dk).rectangle((0, 176, 200, 200), fill=(0, 0, 0, 120 if y2 > 170 else 0)); b.alpha_composite(dk); put(b, hand(t1, s1, c1, s1 / 8.5, seed=len(t1)), 'c', y1); put(b, typed(t2, 11, c1), 'c', y2); cov(n, b)
    ph('tr008', 194, ('#1c2830', '#6a7e88', '#d8e0e0'), 'ashtabula', 'lake effect', 18, '#f4f4ec', 14, 178)
    ph('tr010', 1053, ('#04202e', '#14607c', '#68b8d0'), 'deep end', 'municipal pool', 24, '#ffffff', 12, 176)
    ph('tr011', 284, ('#1a1a1a', '#808078', '#f4f2ea'), 'songs for an', 'the widow brandywine', 15, '#f4f2ea', 8, 180)
    b = Image.open(out(S + 'tr011.jpg')).convert('RGBA'); put(b, hand('unheated house', 15, '#f4f2ea', 1.8, seed=3), 'c', 28); cov('tr011', b)
    b = N('#ffd400', 12); o, w_, e_ = canv(b); w_([(100, 30), (176, 158), (24, 158)], closed=True, fill='#161616', w=5, c='#161616'); w_([(100, 52), (158, 148), (42, 148)], closed=True, fill='#ffd400', w=1, c='#ffd400'); w_([(108, 66), (84, 108), (102, 108), (90, 142), (118, 98), (100, 98)], closed=True, fill='#161616', w=1, c='#161616'); b.alpha_composite(down(o, SS)); put(b, typed('ELECTRIC FENCE', 14, '#161616', 2, True), 'c', 168); cov('tr012', b)
    b = N('#e88a98', 15); o = Image.new('RGBA', (400, 400), (0, 0, 0, 0)); e = ImageDraw.Draw(o)
    for k in range(12): a = k * math.pi / 6; e.polygon([(200, 250), (200 + 400 * math.cos(a), 250 + 400 * math.sin(a)), (200 + 400 * math.cos(a + .26), 250 + 400 * math.sin(a + .26))], fill=(255, 240, 220, 60))
    b.alpha_composite(down(o, 2)); put(b, robot(118, 'teal', 'ink', 4, corsage=True, key=False), 4, 66); put(b, robot(108, 'mus', 'red', 9, corsage=False, key=False), 84, 76); put(b, hand('robot prom', 21, '#ffffff', 3, seed=6), 'c', 6); put(b, typed('the dial tones', 11), 'c', 46); cov('tr015', b)
    b = Image.new('RGB', (40, 40), rgb('#a8281c')); pr = b.load(); M = ["....................", "..X...X...X...X...X.", ".X.X.X.X.X.X.X.X.X.X", "X...X...X...X...X...", "....................", ".....XX......XX.....", "....XXXX....XXXX....", "...X.XX.X..X.XX.X...", "....XXXX....XXXX....", "...XX..XX..XX..XX...", "....................", "GGGGGGGGGGGGGGGGGGGG", "....................", "..X....X....X....X..", ".XXX..XXX..XXX..XXX.", "..X....X....X....X..", "....................", "GG..GG..GG..GG..GG..", "..GG..GG..GG..GG..GG", "...................."]
    for y in range(40):
        for x in range(40): c = M[y % 20][x % 20]; pr[x, y] = rgb('#f7ecd0') if c == 'X' else rgb('#2c6a48') if c == 'G' else pr[x, y]
    b = b.resize((200, 200), Image.NEAREST); b = noise(b, 9, 3).convert('RGBA'); put(b, torn(160, 50, seed=3, edges='tblr'), 20, 74); put(b, hand('the sweater', 17, '#a8281c', 2, seed=4), 'c', 80); put(b, typed('a tin robot holiday', 9), 'c', 106); cov('tr016', b)
    ph('tr017', 300, ('#38485a', '#a8b8c4', '#fbfdff'), 'conneaut', 'lake effect', 18, '#22303c', 14, 46)
    b = N('#7a4a2a', 18); k = Image.new('RGBA', (150, 90), rgb('#f7ecd0') + (255,)); put(k, hand('delivery', 20, C['ink'], 2.6, seed=2), 'c', 2); put(k, hand('entrance', 20, C['ink'], 2.6, seed=7), 'c', 28); put(k, typed('ring bell. ring again.', 10, C['ink'], 3), 'c', 66); put(b, shadowed(k), 17, 40); put(b, hand('hollis & the u.', 13, C['cream'], 1.7, seed=3), 'c', 162); cov('tr018', b)
    for n, s in (('tr009', 'payphone'), ('tr014', 'static'), ('tr019', 'split')): cov(n, Image.open(out(A + f'satellites/cov_{s}.jpg')).convert('RGB').resize((200, 200), Image.LANCZOS))
    for n, pid, cap, st in (('h_garage', 284, "walt's garage, 1998", 1), ('h_lathe', 491, 'the lathe is not for sale', 1), ('h_boxes', 1073, 'packing material', 1), ('h_chair', 495, 'the chair', 1), ('h_reel', 145, 'somebody, tracking', 1)):
        im = digicam(photo(pid, 190, 140), grain=8, sat=.55, warm=.8, soft=.6, seed=len(n)); jpg(flat(polaroid(im, cap, 0, 'Courier New', 2, 11), '#f7ecd0'), S + n + '.jpg', 62)
    b = panel(88, 31, 'teal', 3, False); put(b, robot(30, seed=2), 1, 0); put(b, pxt('TIN ROBOT', 9, C['cream'], 'Verdana Bold'), 27, 4); put(b, pxt('RECORDS', 9, '#f2c870', 'Tahoma'), 31, 16); gif(b, S + 'tr88.gif', colors=40, transparent=False)
    b = Image.new('RGBA', (150, 62), (0, 0, 0, 0)); g = hand('no', 30, '#b02818', 4, seed=2); put(b, g, 46, 6); ImageDraw.Draw(b).rectangle((20, 4, 130, 54), outline=rgb('#b02818') + (255,), width=3); gif(b.rotate(-9, Image.BICUBIC), S + 'stamp_no.gif', colors=12)
    b = Image.new('RGBA', (190, 60), (0, 0, 0, 0)); g = hand('thank you', 22, '#2c7d7b', 3, seed=5); put(b, g, 'c', 10); ImageDraw.Draw(b).rectangle((6, 4, 183, 54), outline=rgb('#2c7d7b') + (255,), width=3); gif(b.rotate(6, Image.BICUBIC), S + 'stamp_ty.gif', colors=12)
# ═════════════════════════ MP3 SHACK ═════════════════════════
def mp3shack():
    S = A + 'mp3shack/'; O, B, K, T = '#f58a12', '#4a2a12', '#1c120a', '#fff3df'
    def bar(w, h, a, b, c=None): im = Image.new('RGB', (w, h)); d = ImageDraw.Draw(im); A_, B_ = rgb(a), rgb(b); [d.line((0, y, w, y), fill=tuple(int(A_[i] + (B_[i] - A_[i]) * y / max(1, h - 1)) for i in range(3))) for y in range(h)]; return im.convert('RGBA')
    def shack(h=70): # tin-roof shack with a speaker for a door & an antenna
        u = h * SS / 70; r = random.Random(3); im = Image.new('RGBA', (int(92 * u), int(72 * u)), (0, 0, 0, 0)); d = ImageDraw.Draw(im); P = lambda *a: [(x * u, y * u) for x, y in a]; I = rgb(K) + (255,); F = lambda c: rgb(c) + (255,)
        W = lambda pts, f=None, w=1.5: wob(d, P(*pts), I, w, .35, r, closed=f is not None, fill=F(f) if f else None)
        W([(14, 34), (78, 34), (78, 69), (14, 69)], '#b8743a'); [W([(x, 34), (x, 69)], w=.7) for x in range(22, 78, 8)]
        W([(6, 36), (20, 16), (74, 14), (87, 35)], '#d9d2c4'); [W([(20 + k * 9, 16), (8 + k * 13, 35)], w=.7) for k in range(1, 6)]
        W([(38, 40), (70, 40), (70, 69), (38, 69)], '#2c1c10'); d.ellipse([v * u for v in (43, 45, 65, 67)], fill=F('#5a5a5a'), outline=I, width=int(u)); d.ellipse([v * u for v in (48, 50, 60, 62)], fill=F('#888')); d.ellipse([v * u for v in (52, 54, 56, 58)], fill=F('#222'))
        W([(20, 42), (32, 42), (32, 53), (20, 53)], '#ffe07a'); W([(26, 42), (26, 53)], w=.8); W([(66, 14), (66, 2)]); W([(60, 5), (72, 5)], w=1.1); W([(62, 9), (70, 9)], w=1.1)
        for q in (6, 11): d.arc([v * u for v in (66 - q, 2 - q, 66 + q, 2 + q)], 300, 60, fill=F(O), width=int(1.6 * u))
        return down(im, SS)
    H = bar(760, 78, '#3a2212', '#140c06'); put(H, shack(70), 8, 5)
    for dx, dy, c in ((3, 3, '#000000'), (0, 0, O)): put(H, text('MP3', 'Arial Black', 42, c, aa=True, pad=2, ow=0), 104 + dx, 2 + dy); put(H, text('SHACK', 'Arial Black', 42, c if c != O else '#ffffff', aa=True, pad=2, ow=0), 204 + dx, 2 + dy)
    put(H, pxt('100% legal free MP3s from unsigned bands  *  since 1998  *  still here', 9, '#e8c89a', 'Verdana'), 108, 59); jpg(H, S + 'head.jpg', 74)
    for n in ('home', 'charts', 'genres', 'artists', 'picks', 'talk', 'upload', 'help'):
        for on in (0, 1): b = bar(80, 22, '#ffb04a' if on else '#8a5426', O if on else '#5a3416'); d = ImageDraw.Draw(b); d.rectangle((0, 0, 79, 25), outline=rgb(K)); d.line((1, 1, 78, 1), fill=rgb('#ffe0a8' if on else '#b88450')); [d.point(p, fill=rgb('#140c06')) for p in ((0, 0), (79, 0), (1, 0), (78, 0), (0, 1), (79, 1))]; g = pxt({'picks': 'STAFF PICKS', 'talk': 'SHACK TALK'}.get(n, n.upper()), 9, K if on else '#ffffff', 'Verdana Bold' if len(n) > 5 or n in ('home', 'help') else 'Verdana Bold'); put(b, g, (80 - g.width) // 2, 5); gif(b, S + f't_{n}{"_on" if on else ""}.gif', colors=40, transparent=False)
    gif(bar(8, 20, '#ffa83c', '#e06c00'), S + 'bar_o.gif', colors=24, transparent=False); gif(bar(8, 20, '#7a4a20', '#4a2a12'), S + 'bar_b.gif', colors=24, transparent=False)
    st = lambda c, e: px(["......K......", ".....KCK.....", ".....KCK.....", "....KCCCK....", "KKKKKCCCKKKKK", "KCCCCCCCCCCCK", ".KCCCCCCCCCK.", "..KCCCCCCCK..", "..KCCCCCCCK..", "..KCCCKCCCK..", ".KCCKK.KKCCK.", ".KKK.....KKK."], {'K': '#a86a20' if e else '#b0a090', 'C': c})
    full, emp = st('#ffc020', 1), st('#f0e8dc', 0); hf = emp.copy(); hf.paste(full.crop((0, 0, 7, 12)), (0, 0)); gif(full, S + 's1.gif'); gif(emp, S + 's0.gif'); gif(hf, S + 'sh.gif')
    def btn(t, c1, c2, w, ic): b = bar(w, 17, c1, c2); d = ImageDraw.Draw(b); d.rectangle((0, 0, w - 1, 16), outline=rgb(K)); ic(d); put(b, pxt(t, 9, '#ffffff', 'Verdana Bold'), 15, 2); return b
    gif(btn('GET MP3', '#58a838', '#2c7818', 66, lambda d: (d.rectangle((6, 4, 8, 8), fill='white'), d.polygon([(3, 8), (11, 8), (7, 12)], fill='white'))), S + 'b_get.gif', colors=32, transparent=False); gif(btn('INFO', '#a89888', '#786858', 46, lambda d: (d.rectangle((6, 7, 8, 12), fill='white'), d.rectangle((6, 4, 8, 5), fill='white'))), S + 'b_info.gif', colors=32, transparent=False)
    for n, rows, c in (('up', ["...G...", "..GGG..", ".GGGGG.", "GGGGGGG"], '#2c8818'), ('dn', ["GGGGGGG", ".GGGGG.", "..GGG..", "...G..."], '#c83020'), ('eq', ["GGGGG", ".....", "GGGGG"], '#888888')): gif(px(rows, {'G': c}), S + f'a_{n}.gif')
    gif(shack(44), S + 'shack_s.gif', colors=40)
    L = '/home/user/code/assets/lib/ph/'
    IM = {'curb-appeal': 'skateboard', 'walt-pruitt': 'tools', 'dj-tanuki': 'traffic_trails', 'morkfjord': 'forest_dark', 'the-paper-satellites': 'powerlines', 'the-dial-tones': 'projector', 'roman-candle-accident': 'fireworks', 'tall-ships-of-industry': 'boat_wreck', 'dj-dad': 'mug_bed', 'sister-mary-voltage': 'cross_sky', 'the-gentle-reminders': 'books_wall', 'lil-spreadsheet': 'coffee_red', 'gutterball-saints': 'cactus', 'mr-pockets': 'balloon', 'vespertine-hollow': 'palms', 'the-regional-managers': 'facade', 'analog-grandma': 'mug_cola', 'kid-cassette': 'rooftops', 'conjunto-medianoche': 'chapel', 'blast-radius-5': 'jalopy', 'whale-consultant': 'pelican', 'the-tuesday-people': 'mushroom', 'amber-dell': 'guitar_head', 'moth-hospital': 'lamps_night'}
    for i, (k, f) in enumerate(IM.items()):
        im = Image.open(L + f + '.jpg').convert('RGB'); w, h = im.size; z = min(w / 160, h / 120); im = crop(im, 160, 120) if min(w, h) > 130 else im.resize((160, 120)); im = digicam(im, grain=6, sat=1.05, soft=.5, seed=i)
        if k in ('morkfjord',): im = grim(0, 160, 120) if 0 else ImageOps.grayscale(im).convert('RGB')
        if k == 'sister-mary-voltage': im = duo(im, '#100010', '#a01030', '#ffe0e0')
        if k == 'vespertine-hollow': im = duo(im, '#0a0418', '#503080', '#e8d8ff')
        if k == 'kid-cassette': im = duo(im, '#1a1008', '#b07828', '#ffe8b0')
        jpg(im, S + f'ar_{k}.jpg', 56); jpg(im.resize((60, 45), Image.LANCZOS), S + f'ar_{k}_s.jpg', 60)
    for i, (k, f) in enumerate((('duane', 'mug_cola'), ('trish', 'cactus'), ('marcus', 'locks'))): im = crop(Image.open(L + f + '.jpg').convert('RGB'), 90, 90); jpg(digicam(im, grain=8, seed=i), S + f'st_{k}.jpg', 58)
    fr = []
    for k in range(4):
        b = bar(300, 200, '#ff3ca0' if k % 2 else '#7a30e0', '#3a0a90' if k % 2 else '#ff60b0'); d = ImageDraw.Draw(b)
        put(b, text('ShackTones!', 'Comic Sans MS Bold', 36, '#ffff40', aa=False, pad=2, ow=2, oc='#000000') if 0 else text('ShackTones!', 'Arial Black', 32, '#ffff40', aa=False, pad=2, ow=0), 'c', 6)
        d.rounded_rectangle((28, 62, 92, 186), 10, fill=rgb('#c8d0d8'), outline=(0, 0, 0), width=2); d.rectangle((36, 72, 84, 112), fill=rgb('#a8d070') if k % 2 else rgb('#d8f0a0'), outline=(0, 0, 0)); [d.rectangle((37 + x * 17, 122 + y * 15, 48 + x * 17, 131 + y * 15), fill=rgb('#ffffff'), outline=(60, 60, 60)) for x in range(3) for y in range(4)]; d.rectangle((78, 48, 84, 62), fill=rgb('#c8d0d8'), outline=(0, 0, 0)); put(b, pxt('RING!!' if k % 2 else 'ring...', 11, '#103008', 'Arial Black'), 38, 82)
        put(b, pxt('REAL SHACK BANDS', 12, '#ffffff', 'Arial Black'), 108, 66); put(b, pxt('on YOUR PHONE*', 12, '#ffffff', 'Arial Black'), 108, 84); put(b, pxt('16-voice POLYPHONIC', 11, '#ffff40', 'Verdana Bold'), 108, 110)
        bb = bar(150, 32, '#60e040' if k % 2 else '#a0ff70', '#209010'); ImageDraw.Draw(bb).rectangle((0, 0, 149, 31), outline=(0, 0, 0)); g = pxt('CLICK 4 TONES', 13, '#ffffff', 'Arial Black'); put(bb, g, (150 - g.width) // 2, 7); put(b, bb, 116, 134); put(b, pxt('*some phones', 9, '#ffffff', 'Verdana'), 150, 174); fr.append(b)
    gif(fr, S + 'pop.gif', ms=350, colors=48, transparent=False)
    b = bar(160, 90, '#fff8e8', '#ffe0a8'); ImageDraw.Draw(b).rectangle((0, 0, 159, 89), outline=rgb(B)); put(b, shack(40), 4, 8); put(b, pxt('UPLOAD', 16, '#c85000', 'Arial Black'), 64, 10); put(b, pxt('YOUR BAND', 11, B, 'Arial Black'), 64, 32); put(b, pxt('free! (there is a line)', 9, B, 'Verdana'), 18, 64); gif(b, S + 'promo.gif', colors=48, transparent=False)
#SITES#
if __name__ == '__main__':
    for n in sys.argv[1:] or ['satellites', 'static', 'morkfjord', 'tanuki', 'tinrobot', 'mp3shack']:
        if n in globals(): globals()[n](); print('ok', n)
