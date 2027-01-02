"""Images for the personal homepages (js/sites/personal/*).
   python3 tools/assets/site_personal.py            → everything
   python3 tools/assets/site_personal.py kaylee …   → only those sites
Script / blackletter / handwriting lettering uses OFL fonts from npm (@fontsource/*@4, .woff) unpacked in $WEBFONTS;
without them it falls back to Georgia Italic so the script still runs."""
import sys, glob
from lib import *
S = 'assets/sites/'
WF = os.environ.get('WEBFONTS', '/tmp/claude-0/s/509893831527/scratchpad/wf4')
def _reg(n, pkg):
    g = glob.glob(f'{WF}/{pkg}/package/files/*-latin-400-normal.woff'); return g[0] if g else None
WEB = {'Script': _reg('Script', 'great-vibes'), 'Formal': _reg('Formal', 'petit-formal-script'), 'Blackletter': _reg('Blackletter', 'unifrakturmaguntia'), 'Hand': _reg('Hand', 'reenie-beanie'), 'Marker': _reg('Marker', 'rock-salt')}
_font = font
def font(name, size):
    if name in WEB: return ImageFont.truetype(WEB[name], size) if WEB[name] else _font('Georgia Italic', size)
    return _font(name, size)
import lib; lib.font = font
def frame_rgba(im): return im if im.mode == 'RGBA' else im.convert('RGBA')
def shade(c, k):
    r = rgb(c); return tuple(int(max(0, min(255, v * k if k <= 1 else v + (255 - v) * (k - 1)))) for v in r)
def hexs(t): return '#%02x%02x%02x' % tuple(t[:3])

# ── glitter lettering ───────────────────────────────────────────────────────
def glitter(s, fname, size, cols, path, outline='#ffffff', ow=2, shadow=None, n=3, w=None, pad=8, sparks=7, seed=1, glow=None, dens=.3):
    r = np.random.default_rng(seed); base = text(s, fname, size, '#ffffff', outline=outline, ow=ow, pad=pad, shadow=shadow, glow=glow); m = text(s, fname, size, '#ffffff', pad=pad + ow - 1, ow=1); mk = np.zeros((base.height, base.width), bool)
    a = np.asarray(m)[..., 3] > 110; mk[:min(a.shape[0], mk.shape[0]), :min(a.shape[1], mk.shape[1])] = a[:mk.shape[0], :mk.shape[1]]
    C = np.array([rgb(c) for c in cols]); fr = []; H, W = mk.shape; g = np.linspace(0, len(cols) - 1.01, W).astype(int); sp = [(int(r.integers(6, W - 6)), int(r.integers(6, H - 6)), int(r.integers(0, n))) for _ in range(sparks)]
    for f in range(n):
        b = np.asarray(base).copy(); z = C[np.minimum(g[None, :] + r.integers(0, 2, (H, W)), len(cols) - 1)]; k = r.random((H, W)); z = np.where((k < dens)[..., None], 255, z); z = np.where((k > .86)[..., None], (z * .72).astype(int), z); b[mk, :3] = z[mk]; b[mk, 3] = 255; im = Image.fromarray(b.astype(np.uint8), 'RGBA'); d = ImageDraw.Draw(im)
        for x, y, p in sp:
            q = (f - p) % n; L = [5, 3, 1][q % 3]; d.line([(x - L, y), (x + L, y)], fill=(255, 255, 255, 255)); d.line([(x, y - L), (x, y + L)], fill=(255, 255, 255, 255))
        fr.append(im)
    gif(fr, path, ms=150, colors=40); return fr[0].size
# ── blinkies: 150x20, chasing dotted border ─────────────────────────────────
def icon_heart(d, x, y, c): [d.point((x + i, y + j), fill=c) for j, r in enumerate((' ## ## ', '#######', '#######', ' ##### ', '  ###  ', '   #   ')) for i, k in enumerate(r) if k == '#']
def icon_star(d, x, y, c): [d.point((x + i, y + j), fill=c) for j, r in enumerate(('   #   ', '   #   ', '#######', ' ##### ', '  ###  ', ' ## ## ', ' #   # ')) for i, k in enumerate(r) if k == '#']
def icon_note(d, x, y, c): [d.point((x + i, y + j), fill=c) for j, r in enumerate(('  #####', '  #   #', '  #   #', '  #   #', ' ## ## ', '### ###', ' #   # ')) for i, k in enumerate(r) if k == '#']
def icon_skull(d, x, y, c): [d.point((x + i, y + j), fill=c) for j, r in enumerate((' ##### ', '#######', '#  #  #', '#  #  #', '### ###', ' ##### ', ' # # # ')) for i, k in enumerate(r) if k == '#']
ICON = dict(heart=icon_heart, star=icon_star, note=icon_note, skull=icon_skull)
def blinkie(s, path, bg, fg, b1, b2, icon='heart', ic=None, size=10, fname='Tahoma', alt=None, w=150, ms=260):
    fr = []
    for f in range(2):
        im = Image.new('RGBA', (w, 20), rgb(bg) + (255,)); d = ImageDraw.Draw(im); per = [(x, 0) for x in range(w)] + [(w - 1, y) for y in range(20)] + [(x, 19) for x in range(w - 1, -1, -1)] + [(0, y) for y in range(19, -1, -1)]
        for i, (x, y) in enumerate(per):
            c = rgb(b1 if ((i // 3) + f) % 2 else b2) + (255,); d.point((x, y), fill=c); xx = 1 if x == 0 else w - 2 if x == w - 1 else x; yy = 1 if y == 0 else 18 if y == 19 else y; d.point((xx, yy), fill=c)
        ft = font(fname, size); d.fontmode = '1'; l, t, r, b = ft.getbbox(s); tw = r - l; x0 = 14; col = (alt if alt and f else fg); d.text((x0 + (w - x0 - 4 - tw) // 2 - l, 10 - (t + b) / 2), s, font=ft, fill=rgb(col) + (255,))
        if icon: ICON[icon](d, 5, 7 - f, rgb(ic or fg) + (255,))
        fr.append(im)
    gif(fr, path, ms=ms, colors=16, transparent=False)

# ── pixel dollz ─────────────────────────────────────────────────────────────
DW, DH, CX = 96, 176, 48
def sp(keys):
    """[(y, left, right)] relative to the middle, straight lines in between"""
    m = np.zeros((DH, DW), bool)
    for (y0, a0, b0), (y1, a1, b1) in zip(keys, keys[1:]):
        for y in range(y0, y1 + 1): k = (y - y0) / max(1, y1 - y0); m[y, max(0, round(CX + a0 + (a1 - a0) * k)):min(DW, round(CX + b0 + (b1 - b0) * k))] = True
    return m
def sy(keys): return sp([(y, -h, h) for y, h in keys])
def mi(m): return m | m[:, ::-1]
def pol(*pts):
    im = Image.new('1', (DW, DH)); ImageDraw.Draw(im).polygon([(CX + x, y) for x, y in pts], fill=1, outline=1); return np.asarray(im).copy()
def ell(x0, y0, x1, y1): im = Image.new('1', (DW, DH)); ImageDraw.Draw(im).ellipse((CX + x0, y0, CX + x1, y1), fill=1); return np.asarray(im).copy()
def sh(m, dx, dy=0):
    o = np.zeros_like(m); H, W = m.shape; o[max(0, dy):H + min(0, dy), max(0, dx):W + min(0, dx)] = m[max(0, -dy):H + min(0, -dy), max(0, -dx):W + min(0, -dx)]; return o
def doll(): return np.zeros((DH, DW, 4), np.uint8)
def paint(a, m, c, s=None, h=None, o=None, pat=None, edge=True, sw=2):
    s = shade(c, .8) if s is None else rgb(s); h = shade(c, 1.4) if h is None else rgb(h); o = shade(c, .42) if o is None else rgb(o)
    a[m, :3] = rgb(c); a[m, 3] = 255; a[m & ~sh(m, -sw - 1), :3] = s; a[m & ~sh(m, 2), :3] = h
    if pat:
        ys, xs = np.nonzero(m)
        for y, x in zip(ys, xs):
            p = pat(x - CX, y)
            if p: a[y, x, :3] = rgb(p) if isinstance(p, str) else [int(v * p) for v in a[y, x, :3]]
    if edge: a[m & ~(sh(m, 1) & sh(m, -1) & sh(m, 0, 1) & sh(m, 0, -1)), :3] = o
    return a
def dot(a, pts, c):
    for x, y in pts: a[y, CX + x, :3] = rgb(c); a[y, CX + x, 3] = 255
def line(a, x0, y0, x1, y1, c, both=False):
    im = Image.new('1', (DW, DH)); ImageDraw.Draw(im).line([(CX + x0, y0), (CX + x1, y1)], fill=1); m = np.asarray(im); m = mi(m) if both else m; a[m, :3] = rgb(c); a[m, 3] = 255
def art(a, x, y, rows, pal):
    for j, r in enumerate(rows):
        for i, k in enumerate(r):
            if k in pal: a[y + j, CX + x + i, :3] = rgb(pal[k]); a[y + j, CX + x + i, 3] = 255
# the base
HEAD = sy([(13, 7), (15, 11), (18, 14), (22, 16), (32, 16), (37, 14), (41, 11), (44, 7), (46, 4)])
NECK = sy([(44, 4), (52, 4)]); TORSO = sy([(51, 5), (53, 11), (56, 13), (64, 12), (74, 8), (78, 8), (86, 12), (92, 13), (97, 13)])
LEG = sp([(92, -13, 0), (98, -13, -1), (112, -11, -2), (121, -10, -3), (128, -11, -3), (136, -10, -4), (152, -7, -4), (155, -8, -3), (158, -10, -3), (160, -11, -3)]); LEGS = mi(LEG)
ARM = sp([(53, -14, -9), (57, -16, -11), (68, -17, -13), (76, -19, -15), (88, -22, -18), (92, -23, -18), (97, -23, -19)]); ARMS = mi(ARM)
SKINS = [('#ffdcc0', '#f2b491', '#a85c3c'), ('#f2c096', '#d99a68', '#8a4c28'), ('#c98a5a', '#a86a3c', '#5c3418'), ('#8a5636', '#6c3e22', '#341a0c')]
def base(i):
    c, s, o = SKINS[i]; a = doll(); h = hexs(shade(c, 1.35))
    for m in (LEGS, ARMS, NECK, TORSO): paint(a, m, c, s, h, o)
    a[sy([(50, 3), (55, 3)]) , :3] = rgb(c); a[sy([(47, 3), (49, 3)]), :3] = rgb(s)
    paint(a, sy([(57, 10), (60, 12), (64, 12), (74, 8), (78, 8), (86, 12), (93, 12), (96, 7), (98, 3)]), '#f4f0ff', '#d8d0ee', '#ffffff', '#9a8cc0'); line(a, 8, 52, 8, 58, '#9a8cc0', True); line(a, -9, 52, -9, 58, '#9a8cc0')
    paint(a, HEAD, c, s, h, o); paint(a, mi(sp([(28, -18, -15), (30, -19, -15), (33, -18, -15), (34, -17, -15)])), c, s, h, o)
    for sx in (-1, 1):
        for x in (8, 9, 10, 11): dot(a, [(sx * x - (sx < 0), 37)], hexs([int(u * .55 + v * .45) for u, v in zip(rgb(c), (255, 120, 140))])); dot(a, [(sx * x - (sx < 0), 38)], hexs([int(u * .7 + v * .3) for u, v in zip(rgb(c), (255, 120, 140))]))
    dot(a, [(-1, 35), (0, 36)], s); dot(a, [(-3, 40), (2, 40)], '#a03048'); dot(a, [(-2, 41), (-1, 41), (0, 41), (1, 41)], '#c84868'); dot(a, [(-1, 42), (0, 42)], '#e88098'); dot(a, [(-2, 40), (-1, 40), (0, 40), (1, 40)], '#d86880'); return a
def eyes(iris, dark):
    a = doll(); E = (' KKKKK ', 'KKKKKKK', 'KWIIIWK', ' WIDIW ', ' WIDII ', ' WWIIW ', '  kkk  '); pal = dict(K='#281820', W='#ffffff', I=iris, D=dark, k='#906070')
    art(a, -11, 27, E, pal); art(a, 4, 27, [r[::-1] for r in E], pal); dot(a, [(-7, 29), (6, 29)], '#ffffff'); dot(a, [(-10, 24), (-9, 23), (-8, 23), (-7, 23), (-6, 24), (9, 24), (8, 23), (7, 23), (6, 23), (5, 24)], '#8a6050'); return a
# hair = back layer + front layer
def strands(c, n=3, dy=0): return lambda x, y: (.82 if (x * 3 + (y + dy) // 9) % (n * 2 + 1) == 0 else 1.0)
def hair(kind, c):
    b, f = doll(), doll(); P = dict(o=hexs(shade(c, .36)), pat=strands(c)); cap = sy([(8, 5), (9, 9), (11, 13), (14, 16), (18, 18), (24, 19), (27, 19)]); face = sy([(21, 11), (24, 13), (30, 14), (50, 14)])
    side = mi(sp([(22, -19, -14), (30, -19, -14), (40, -18, -14)]))
    if kind == 'long': paint(b, sy([(12, 14), (24, 19), (50, 21), (70, 22), (80, 20), (84, 15)]), c, **P); paint(f, (cap & ~face) | pol((-13, 20), (10, 15), (5, 22), (-4, 27), (-14, 29)) | pol((8, 14), (15, 22), (15, 28), (9, 22)) | mi(sp([(20, -19, -14), (40, -20, -15), (58, -20, -15), (64, -18, -16)])), c, **P)
    if kind == 'pigtails':
        t = mi(sp([(18, -25, -18), (22, -29, -19), (34, -31, -21), (46, -30, -22), (56, -28, -23), (60, -26, -25)])); paint(b, t, c, **P); paint(f, (cap & ~face) | pol((-15, 18), (0, 12), (-1, 20), (-7, 25), (-15, 28)) | pol((15, 18), (0, 12), (1, 20), (7, 25), (15, 28)), c, **P); line(f, 0, 9, 0, 17, hexs(shade(c, .5)))
        for x in (-22, 18): art(f, x, 17, ('XX.XX', 'XXOXX', 'XX.XX'), {'X': '#ff70b0', 'O': '#ffd0e8'})
    if kind == 'bob': paint(b, sy([(14, 16), (24, 20), (38, 21), (46, 20), (49, 17)]), c, **P); paint(f, cap & ~sy([(25, 15), (30, 15)]) | side | mi(sp([(38, -21, -14), (44, -21, -14), (48, -19, -15)])) | sy([(12, 14), (22, 15), (25, 14)]), c, **P); [line(f, x, 21, x, 25, hexs(shade(c, .55))) for x in (-9, -4, 1, 6, 10)]
    if kind == 'curly':
        r = [(-26, 18, -12, 32), (-28, 28, -14, 42), (-27, 38, -13, 52), (-25, 48, -12, 62), (-22, 56, -11, 68), (-22, 8, -8, 22), (-14, 3, 0, 17)]; m = np.zeros((DH, DW), bool)
        for q in r: m |= mi(ell(*q))
        for q in r: paint(b, mi(ell(*q)), c, **P)
        fm = np.zeros((DH, DW), bool)
        for q in ((-20, 9, -9, 20), (-13, 6, -2, 19), (-5, 5, 6, 18), (2, 6, 13, 19), (8, 9, 19, 20), (-22, 17, -13, 28), (12, 17, 21, 28)): paint(f, ell(*q), c, **P)
    if kind == 'buns':
        paint(b, mi(ell(-23, 3, -9, 17)), c, **P); paint(f, (cap & ~face) | pol((-13, 15), (13, 15), (15, 24), (6, 21), (0, 25), (-6, 21), (-15, 24)), c, **P); paint(f, mi(sp([(22, -19, -15), (36, -19, -16), (46, -18, -16)])), c, **P)
        for x in (-19, 12): art(f, x, 14, ('.XXXXX.', 'XOXOXOX'), {'X': '#80d0ff', 'O': '#ffffff'})
    if kind == 'spiky': paint(f, pol((-19, 28), (-25, 16), (-17, 16), (-20, 5), (-10, 10), (-6, 0), (0, 8), (7, 0), (10, 10), (20, 5), (17, 16), (25, 17), (19, 28), (14, 22), (9, 26), (5, 20), (0, 26), (-5, 20), (-9, 26), (-14, 22)), c, **P); paint(b, mi(pol((-17, 26), (-24, 36), (-18, 34), (-22, 44), (-15, 40))), c, **P)
    return b, f
TEE = sy([(52, 6), (54, 12), (57, 14), (64, 13), (74, 10), (80, 10)]); SLV = mi(sp([(53, -16, -9), (58, -18, -11), (64, -19, -12)])); LSLV = mi(sp([(53, -15, -9), (57, -17, -11), (68, -19, -12), (76, -20, -14), (88, -23, -17), (92, -24, -17)])); NK = sy([(50, 4), (54, 4), (56, 2)])
TANK = sy([(56, 11), (60, 13), (64, 13), (74, 9), (80, 10)])
def top(k):
    a = doll()
    if k == 'star': paint(a, SLV, '#ff9ccc'); paint(a, TEE & ~NK, '#ff9ccc'); art(a, -4, 61, ('...XX...', '...XX...', 'XXXXXXXX', '.XXXXXX.', '..XXXX..', '.XX..XX.'), {'X': '#fff8a0'})
    if k == 'stripe': q = lambda x, y: '#3050a0' if y % 6 < 3 else None; paint(a, LSLV, '#fff6e8', pat=q); paint(a, TEE & ~NK, '#fff6e8', pat=q)
    if k == 'band': paint(a, LSLV, '#f0f0f0', pat=lambda x, y: '#303038' if y % 6 < 3 else None); paint(a, SLV, '#26262e', h='#50505c'); paint(a, TEE & ~NK, '#26262e', h='#50505c'); art(a, -6, 60, ('XXXX......XX', 'XXXX.OO.XXXX', 'XXXXOOOOXXXX', 'XXXX.OO.XXXX', 'XX......XXXX'), {'X': '#9cc8e8', 'O': '#ffffff'}); art(a, -5, 67, ('X.XX.X.XX.X',), {'X': '#9cc8e8'})
    if k == 'hoodie':
        c = '#8cc878'; paint(a, LSLV, c); paint(a, sy([(52, 7), (54, 13), (57, 15), (64, 14), (76, 12), (84, 12)]) & ~NK, c); paint(a, mi(sp([(47, -9, -5), (52, -9, -3), (56, -5, -1)])), c); paint(a, sy([(74, 7), (76, 8), (81, 9)]), c, edge=True); line(a, 0, 57, 0, 72, '#3a6a30'); line(a, -3, 56, -3, 63, '#ffffff'); line(a, 2, 56, 2, 63, '#ffffff')
    if k == 'jacket': c = '#7ab8f0'; paint(a, LSLV, c, pat=lambda x, y: '#ffffff' if abs(x + (1 if x < 0 else 0)) in (17, 18) and y < 74 or (y > 74 and abs(x) in (19, 20)) else None); paint(a, sy([(51, 6), (54, 13), (57, 14), (64, 13), (74, 10), (80, 11)]), c); line(a, 0, 52, 0, 80, '#ffffff'); line(a, -1, 52, -1, 80, '#385888'); art(a, 4, 60, ('.X.', 'XXX', '.X.'), {'X': '#ffffff'})
    if k == 'tank': paint(a, TANK, '#b890e8'); line(a, 9, 52, 9, 57, '#5a3c80'); line(a, -10, 52, -10, 57, '#5a3c80'); art(a, -3, 64, ('XX.XX', 'XXXXX', '.XXX.', '..X..'), {'X': '#ffffff'}); paint(a, mi(sp([(74, -20, -13), (88, -24, -16), (91, -25, -16)])), '#303038', pat=lambda x, y: '#b890e8' if y % 5 < 2 else None)
    return a
def bottom(k):
    a = doll(); hip = sy([(80, 11), (86, 13), (92, 14), (98, 14)]); L = lambda ks: mi(sp([(96, -14, 1)] + ks))
    if k == 'flares': c = '#5878b8'; paint(a, L([(112, -13, -1), (126, -12, -2), (140, -14, -1), (157, -18, -1)]), c); paint(a, hip, c); line(a, 0, 86, 0, 98, '#283c68'); line(a, -10, 82, 9, 82, '#c8a850'); line(a, -12, 90, -7, 86, '#283c68'); line(a, 11, 90, 6, 86, '#283c68'); a[mi(sp([(110, -8, -6), (150, -11, -8)])), :3] = rgb('#88a8dc')
    if k == 'plaid': paint(a, sy([(80, 10), (84, 12), (96, 18), (108, 21)]), '#c03040', pat=lambda x, y: '#f4e8c0' if x % 9 == 0 or y % 10 == 4 else '#601828' if x % 9 in (4, 5) or y % 10 in (0, 9) else None); [line(a, x, 88, int(x * 1.5), 107, '#601020') for x in (-9, -3, 3, 8)]; line(a, -10, 82, 9, 82, '#e8d8a0')
    if k == 'cargo': c = '#9a8c60'; paint(a, L([(118, -16, 0), (140, -17, 0), (158, -18, 0)]), c); paint(a, hip, c); line(a, 0, 86, 0, 158, '#4c4428'); paint(a, mi(sp([(116, -18, -11), (127, -18, -11)])), c); line(a, -18, 119, -11, 119, '#4c4428', True); line(a, -10, 82, 9, 82, '#303030')
    if k == 'capri': paint(a, L([(112, -12, -1), (126, -12, -2), (136, -13, -2)]), '#f0a0c8'); paint(a, hip, '#f0a0c8'); line(a, 0, 86, 0, 97, '#8a3c68'); line(a, -13, 133, -3, 133, '#ffffff', True)
    if k == 'skate': paint(a, sy([(78, 9), (84, 12), (90, 19), (95, 24), (98, 25)]), '#a8dcff', pat=lambda x, y: '#ffffff' if (x * 7 + y * 5) % 23 == 0 else None); [line(a, int(x * .5), 84, x, 97, '#6098c8') for x in (-18, -9, 0, 9, 17)]
    if k == 'tutu':
        for q, c in ((0, '#ffb8e0'), (-5, '#ffd0ec'), (-10, '#ffe4f4')): paint(a, sy([(82, 10), (94 + q, 24 + q // 3), (102 + q, 27 + q // 2), (104 + q, 24 + q // 2)]), c, pat=lambda x, y: .88 if (x + y // 3) % 5 == 0 else None)
        paint(a, sy([(78, 9), (83, 11)]), '#ff80c0')
    return a
def dress(k):
    a = doll()
    if k == 'fairy':
        m = sy([(56, 10), (60, 13), (64, 13), (74, 8), (78, 8), (88, 16), (102, 22)])
        for x in range(-20, 21, 8): m |= pol((x - 5, 100), (x + 5, 100), (x, 113))
        paint(a, m, '#a8e0a0', pat=lambda x, y: '#e8ffd8' if (x * 5 + y * 3) % 29 == 0 else .9 if (x - (y // 4)) % 8 == 0 and y > 80 else None); line(a, -8, 77, 7, 77, '#ffe070'); line(a, -8, 78, 7, 78, '#c8a030'); line(a, 9, 52, 9, 57, '#508848'); line(a, -10, 52, -10, 57, '#508848')
        for x in (-7, -1, 5): art(a, x, 58, ('.X.', 'XOX', '.X.'), {'X': '#ffb0d8', 'O': '#ffff80'})
    if k == 'prom': paint(a, sy([(56, 10), (59, 13), (64, 13), (74, 8), (78, 8), (90, 17), (120, 26), (157, 33)]), '#7848a8', pat=lambda x, y: '#e0c8ff' if (x * 11 + y * 7) % 61 == 0 else .84 if y > 82 and abs(round(x * 40 / (y - 60))) % 9 == 4 else None); paint(a, sy([(75, 8), (80, 9)]), '#302048'); art(a, -3, 74, ('XX.XX', 'XXXXX', 'XX.XX'), {'X': '#ffd860'})
    if k == 'skater':
        c = '#e02858'; paint(a, LSLV, '#f8b0c4', o='#b04068'); paint(a, sy([(52, 7), (54, 12), (57, 14), (64, 13), (74, 9), (78, 9), (86, 13), (94, 13)]) & ~sy([(50, 5), (54, 5), (60, 0)]), c); paint(a, sy([(80, 10), (86, 15), (92, 21), (96, 22)]), c, pat=lambda x, y: '#ffffff' if (x * 7 + y * 5) % 19 == 0 else None); dot(a, [(x, y) for x in range(-10, 10, 4) for y in (62, 67, 72) if (x + y) % 3], '#fff0c0')
    if k == 'moon': paint(a, mi(sp([(53, -15, -9), (64, -19, -12), (80, -26, -14), (92, -32, -17), (94, -31, -18)])), '#283068'); paint(a, sy([(52, 7), (54, 12), (64, 13), (74, 10), (80, 11), (120, 20), (158, 24)]) & ~NK, '#283068', pat=lambda x, y: '#ffe890' if (x * 13 + y * 5) % 47 == 0 else None); art(a, -4, 60, ('..XXX.', '.XX...', 'XX....', 'XX....', '.XX..X', '..XXX.'), {'X': '#ffe890'}); paint(a, sy([(76, 10), (80, 11)]), '#c8b0ff')
    return a
def shoes(k):
    a = doll(); F = lambda ks: mi(sp(ks))
    if k == 'chucks': paint(a, F([(146, -8, -3), (152, -9, -3), (156, -12, -3), (160, -14, -3)]), '#d83048'); paint(a, F([(158, -14, -3), (161, -14, -3)]), '#ffffff', o='#808080'); [line(a, -7, y, -4, y, '#ffffff', True) for y in (149, 152, 155)]; paint(a, F([(155, -14, -10), (159, -14, -11)]), '#ffffff', o='#b0b0b0')
    if k == 'boots': paint(a, F([(126, -13, -2), (136, -12, -3), (150, -9, -3), (156, -11, -3), (160, -14, -3)]), '#302830', h='#685868'); paint(a, F([(159, -14, -3), (163, -14, -3)]), '#181418'); [line(a, -8, y, -5, y, '#c0b0c0', True) for y in range(132, 155, 4)]
    if k == 'skates': paint(a, F([(138, -11, -3), (148, -10, -3), (155, -11, -3), (160, -13, -3)]), '#ffffff', s='#d8dcec', o='#7880a0'); [line(a, -8, y, -5, y, '#a0a8c8', True) for y in (142, 146, 150, 154)]; line(a, -11, 162, -11, 164, '#8890a0', True); line(a, -5, 162, -5, 164, '#8890a0', True); line(a, -15, 165, -2, 165, '#a8b8d0', True); line(a, -14, 166, -3, 166, '#606880', True)
    if k == 'flops': paint(a, F([(160, -13, -3), (162, -13, -3)]), '#60d0c0'); line(a, -10, 157, -7, 160, '#ff70a0', True); line(a, -4, 157, -7, 160, '#ff70a0', True)
    if k == 'marys': paint(a, F([(140, -10, -3), (153, -8, -3), (156, -9, -3)]), '#ffffff', s='#e4e0f0', o='#a8a0c0', pat=lambda x, y: '#ffb0d0' if y % 5 == 0 else None); paint(a, F([(154, -11, -3), (158, -13, -3), (162, -13, -3)]), '#402030', h='#906078'); line(a, -9, 153, -3, 153, '#402030', True)
    return a
def extra(k):
    a = doll()
    if k == 'wings': w = mi(pol((-6, 58), (-20, 36), (-38, 30), (-44, 42), (-38, 60), (-22, 70)) | pol((-6, 66), (-22, 72), (-38, 84), (-36, 98), (-24, 98), (-8, 78))); paint(a, w, '#d8f0ff', s='#b8d8f8', o='#80a8d8', pat=lambda x, y: '#ffffff' if (x * 3 + y * 5) % 17 == 0 else '#f0d0ff' if (abs(x) + y // 2) % 11 == 0 else None); [line(a, -8, 62, x, y, '#98c0e8', True) for x, y in ((-36, 36), (-40, 50), (-30, 90))]
    if k == 'tiara': paint(a, pol((-10, 12), (-12, 3), (-6, 7), (0, 0), (5, 7), (11, 3), (9, 12)), '#ffe070', o='#a87820'); dot(a, [(-1, 5), (0, 5), (-1, 6), (0, 6), (-9, 8), (8, 8)], '#ff60a0')
    if k == 'catears': paint(a, mi(pol((-17, 15), (-17, -0), (-6, 9))), '#383040', h='#706080'); paint(a, mi(pol((-15, 12), (-15, 5), (-10, 10))), '#ffa0c0', edge=False)
    if k == 'phones': line(a, -14, 11, 0, 6, '#404850', True); line(a, -14, 12, 0, 7, '#404850', True); line(a, -18, 20, -14, 12, '#404850', True); line(a, -17, 20, -13, 12, '#404850', True); paint(a, mi(sp([(20, -22, -17), (24, -23, -17), (32, -23, -17), (35, -21, -17)])), '#ff8838')
    if k == 'scarf': q = lambda x, y: '#ffe890' if (x + y) % 8 < 3 else None; paint(a, sp([(66, 2, 9), (88, 3, 10)]), '#4878c0', pat=q); [line(a, x, 88, x, 92, '#4878c0') for x in (3, 5, 7, 9)]; paint(a, sy([(45, 7), (47, 10), (52, 11), (55, 8)]), '#4878c0', pat=q)
    if k == 'bag': line(a, -10, 53, 14, 86, '#6a4828'); line(a, -9, 53, 15, 86, '#a87848'); paint(a, sp([(84, 11, 27), (100, 11, 27)]), '#a87848'); paint(a, sp([(84, 11, 27), (91, 11, 27)]), '#8a5c30'); art(a, 14, 94, ('.X.', 'XXX', '.X.'), {'X': '#ff80c0'}); art(a, 21, 95, ('XX', 'XX'), {'X': '#90e0ff'})
    if k == 'wand': line(a, 21, 96, 30, 70, '#b080e0'); line(a, 22, 96, 31, 70, '#e0c0ff'); art(a, 25, 59, ('.....X.....', '....XOX....', '....XOX....', 'XXXXXOXXXXX', '.XOOOOOOOX.', '..XOOOOOX..', '...XOOOX...', '..XOOXOOX..', '..XXX.XXX..'), {'X': '#c89020', 'O': '#fff080'})
    if k == 'glasses': [art(a, x, 27, ('.XXXXXX.', 'X......X', 'X......X', 'X......X', 'X......X', '.XXXXXX.'), {'X': '#202028'}) for x in (-11, 3)]; line(a, -3, 29, 2, 29, '#202028'); line(a, -16, 28, -11, 29, '#202028', True)
    if k == 'guitar': paint(a, sp([(76, 2, 12), (80, 0, 14), (86, 2, 12), (92, -2, 16), (98, -2, 16), (102, 1, 13)]), '#e04838', h='#ff9080'); paint(a, ell(4, 86, 10, 92), '#fff4e0', o='#803020'); im = Image.new('1', (DW, DH)); ImageDraw.Draw(im).line([(CX + 7, 88), (CX + -24, 62)], fill=1, width=3); paint(a, np.asarray(im).copy(), '#8a5c30'); paint(a, pol((-24, 64), (-30, 60), (-28, 55), (-21, 60)), '#e04838'); line(a, 7, 88, -24, 62, '#f0e0c0')
    return a
OUTFIT = dict(hair=[('long', '#8a4c24'), ('pigtails', '#ffe080'), ('bob', '#302c40'), ('curly', '#d05820'), ('buns', '#c890e8'), ('spiky', '#68b8f0'), ('long2', '#f0d070'), ('bob2', '#ff80b0')], top=['star', 'stripe', 'band', 'hoodie', 'jacket', 'tank'], bottom=['flares', 'plaid', 'cargo', 'capri', 'skate', 'tutu'], dress=['fairy', 'prom', 'skater', 'moon'], shoes=['chucks', 'boots', 'skates', 'flops', 'marys'], extra=['wings', 'tiara', 'catears', 'phones', 'scarf', 'bag', 'wand', 'glasses', 'guitar'], eyes=[('blue', '#58a8f0', '#184878'), ('green', '#60c070', '#205830'), ('brown', '#a86838', '#4c2810'), ('violet', '#b080f0', '#482080')])
I = lambda a: Image.fromarray(a, 'RGBA')
def layers():
    L = {}
    for i in range(4): L[f'base{i}'] = I(base(i))
    for k, c in OUTFIT['hair']: b, f = hair(k.rstrip('2'), c); L[f'hair_{k}_b'] = I(b); L[f'hair_{k}'] = I(f)
    for n, fn in (('top', top), ('bottom', bottom), ('dress', dress), ('shoes', shoes), ('extra', extra)):
        for k in OUTFIT[n]: L[f'{n}_{k}'] = I(fn(k))
    for k, a, b in OUTFIT['eyes']: L[f'eyes_{k}'] = I(eyes(a, b))
    return L
def dressed(L, skin=0, eyes='blue', hair='long', wings=False, **kw):
    im = Image.new('RGBA', (DW, DH)); q = (['extra_wings'] if wings else []) + [f'hair_{hair}_b', f'base{skin}', f'eyes_{eyes}'] + [f'{k}_{kw[k]}' for k in ('shoes', 'bottom', 'top', 'dress') if kw.get(k)] + [f'hair_{hair}'] + [f'extra_{e}' for e in kw.get('extra', [])]
    for k in q: im.alpha_composite(L[k])
    return im

SITES = {}
def site(f): SITES[f.__name__] = f; return f

# ════════ Pixie Glade ═══════════════════════════════════════════════════════
def half(rows, pal, scale=3): return px([r.ljust(8, '.') + r.ljust(8, '.')[::-1] for r in rows], pal, scale)
K = '#5a4060'
CRIT = {
 'bunny': ('..KK....|.KWWK...|.KWPK...|.KWPK...|.KWPK...|.KWWKKKK|.KWWWWWW|KWWWWWWW|KWWKWWWW|KWWKWWWP|KWPPWWWK|.KWWWWWW|.KKWWWWW|KWWWWWWW|KWWKWWWW|.KK.KKKK', dict(W='#fffafd', P='#ffa8cc')),
 'kitty': ('.K......|.KK.....|.KOK....|.KOOKKKK|.KOOOOTO|KOOOOOTO|KOOKOOOO|KOOKOOOP|KKPPOOOK|KOOOOWWW|.KOOOWWW|..KKKWWW|.KOOOWWW|.KTOOOWW|.KWWKOOO|..KKKKKK', dict(O='#c8b8e8', T='#9880c8', W='#ffffff', P='#ff90b8')),
 'frog': ('......Y.|..KKKKYY|.KGGGKYY|.KGWKGKK|.KGKKGGG|KGGGGGGG|KGGGGGGG|KGPKGGGG|KGGGKKKK|.KGGGGGG|.KKLLLLL|KGKLLLLL|KGGKLLLL|KGGGKKLL|.KGGGKKK|..KKK...', dict(G='#98dc88', L='#e8ffd0', W='#ffffff', P='#ff98b8', Y='#ffd848')),
 'ghost': ('.....KKK|...KKWWW|..KWWWWW|.KWWWWWW|.KWWWWWW|.KWWKKWW|KWWWKKWW|KWWWKKWW|KWPPWWWK|KWWWWWWK|KWWWWWWW|.KWWWWWW|.KWWWWWL|.KWWWWLL|.KWKKLLL|..K..KKK', dict(W='#f4f8ff', L='#c8dcf8', P='#ffc0dc')),
 'mushie': ('.....KKK|...KKRRR|..KRRRWW|.KRWRRWW|KRWWWRRR|KRWWWRRR|KRRWRRRR|KKRRRRRR|.KKKKKKK|..KCCCCC|..KCKCCC|..KCKCCC|..KPCCCK|..KCCCCC|...KCCCC|....KKKK', dict(R='#ff88a8', W='#fff4f8', C='#fff0d8', P='#ffb0b8')),
 'jelly': ('.....KKK|...KKBBB|..KBBBBB|.KBBWBBB|.KBWBBBB|KBBBBBBB|KBBKBBBB|KBBKBBBB|KBPBBBBK|KBBBBBBB|.KKKKKKK|..KB.KB.|.KB..KB.|.KB...KB|..KB..KB|...K...K', dict(B='#a0d8f8', W='#ffffff', P='#ffb0d8')),
 'egg': ('......KK|....KKEE|...KEEEE|..KEEEEE|.KEEPEEE|.KEPPPEE|KEEEPEEE|KEEEEEEE|KEEEEEPE|KEPEEPPP|KPPPEEPE|KEPEEEEE|.KEEEEEE|.KLEEEEE|..KKLLLL|....KKKK', dict(E='#fff0c8', L='#e8d0a0', P='#98d8a0')),
 'dragon': ('.K....K.|.KK...KK|.KPK.KDD|.KPKKDDD|..KKDDDD|..KDDDDD|..KDKDDD|..KDKDDD|..KDDDDY|KK.KDDDK|KPKKKYYY|KPPKDYYY|KPPKDYYY|.KKKDDYY|..KDDKDD|..KKKKKK', dict(D='#98d8a0', P='#f8b0d8', Y='#fff0b8')),
 'penguin': ('.....KKK|...KKBBB|..KBBBBB|..KBWWBB|..KWWWWB|..KWKWWO|..KPWWOO|..KRRRRR|.KKRRRRR|KBKWWWWW|KBKWWWWW|.KKWWWWW|..KWWWWW|..KKWWWW|..KOOOK.|.SSSSSS.', dict(B='#587090', W='#ffffff', O='#ffb048', R='#ff7898', P='#ffc0d8', S='#a8b8d0')),
 'toast': ('.KKKKKKK|KTTTTTTT|KTBBBBBB|KTBBBBBB|KTBBBBBB|.KTBBBBB|.KTBKBBB|.KTBKBBB|.KTBBBBB|.KTPPBBK|.KTBBBBB|.KTBBBBB|.KTTTTTT|.KKKKKKK|...KT...|...KK...', dict(T='#d8a060', B='#ffe8b8', P='#ffb0a0')),
}
CUR = {
 'heart': ('.XX...XX.|XPPX.XPPX|XPWPXPPPX|XPPPPPPPX|XPPPPPPPX|.XPPPPPX.|..XPPPX..|...XPX...|....X....', {'X': '#a03868', 'P': '#ff90c0', 'W': '#ffffff'}),
 'star': ('....X....|...XYX...|...XYX...|XXXYYYXXX|XYYYYYYYX|.XYYWYYX.|..XYYYX..|.XYYXYYX.|.XXX.XXX.', {'X': '#a07820', 'Y': '#ffe878', 'W': '#ffffff'}),
 'paw': ('..XX.XX..|.XPX.XPX.|XXPX.XPXX|PXXX.XXXP|XPXXXXXPX|.XXPPPXX.|.XPPPPPX.|.XPPPPPX.|..XXXXX..', {'X': '#70508c', 'P': '#d8c0f0'}),
 'skate': ('..XXXX...|..XWWX...|..XWWX...|..XWWXXX.|..XWWWWWX|..XWWWWWX|..XXXXXXX|..S....S.|.SSSSSSSS', {'X': '#7080a8', 'W': '#ffffff', 'S': '#a0b0c8'}),
 'mushroom': ('..XXXXX..|.XRRWRRX.|XRWRRRWRX|XRRRRRRRX|XXXXXXXXX|..XCCCX..|..XCCCX..|..XCCCX..|...XXX...', {'X': '#884060', 'R': '#ff88a8', 'W': '#ffffff', 'C': '#fff0d8'}),
}
def glade_banner():
    w, h = 320, 92; r = np.random.default_rng(4); im = vgrad(w, h, '#fff0f8', '#e8e0fc', '#d0ecf4', '#d8f4d8'); d = ImageDraw.Draw(im); d.fontmode = '1'
    def tree(x, y, s, c, t):
        d.rectangle((x - s // 7, y, x + s // 7, 84), fill=rgb(t) + (255,)); bl = [(-.5, 0, .42), (.45, .02, .4), (0, -.32, .5), (-.25, .12, .36), (.25, .14, .36)]
        for q, col in ((1.0, shade(c, .62)), (.92, rgb(c)), (.6, shade(c, 1.35))):
            for bx, by, br in bl: R = s * br * q; ox = -s * .08 if q < .9 else 0; d.ellipse((x + bx * s + ox - R, y + by * s + ox - R, x + bx * s + ox + R, y + by * s + ox + R), fill=tuple(col) + (255,))
    for x in range(-6, 330, 17): tree(x, 40 + int(r.integers(-5, 8)), 20, '#b8e4cc', '#b8c8c0')
    for x, y, s, c in ((8, 34, 38, '#98d8a0'), (304, 30, 42, '#98d8a0'), (52, 46, 26, '#b0e0a0'), (268, 46, 25, '#f4b8d8'), (34, 52, 22, '#f8c0dc')): tree(x, y, s, c, '#b08c98')
    d.rectangle((0, 80, w, h), fill=(152, 216, 144, 255))
    for x in range(0, w, 2): y = 80 - int(r.integers(0, 4)); d.line((x, y, x, 84), fill=(152, 216, 144, 255))
    for _ in range(190): x, y = int(r.integers(0, w)), int(r.integers(81, h)); d.point((x, y), fill=(112, 184, 112, 255) if r.random() < .6 else (200, 244, 184, 255))
    for x, y in ((20, 84), (70, 87), (90, 83), (232, 86), (250, 83), (296, 88)): c = (255, 136, 170, 255); d.rectangle((x - 1, y - 4, x + 1, y), fill=(255, 244, 220, 255)); d.ellipse((x - 5, y - 9, x + 5, y - 3), fill=c, outline=(136, 64, 96, 255)); d.point([(x - 2, y - 7), (x + 2, y - 6)], fill=(255, 255, 255, 255))
    for x in range(8, w, 11): y = int(r.integers(83, 91)); c = [(255, 255, 255, 255), (255, 200, 224, 255), (216, 192, 248, 255)][int(r.integers(0, 3))]; d.point([(x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)], fill=c); d.point((x, y), fill=(255, 224, 96, 255))
    return im
def outlined(s, fname, size, col, ol, ol2=None):
    f = font(fname, size); l, t, r, b = f.getbbox(s); W, H = r - l + 10, b - t + 10; m = Image.new('1', (W, H)); d = ImageDraw.Draw(m); d.fontmode = '1'; d.text((5 - l, 5 - t), s, font=f, fill=1); m = np.asarray(m); o = np.zeros((H, W, 4), np.uint8)
    dil = lambda q: q | np.roll(q, 1, 0) | np.roll(q, -1, 0) | np.roll(q, 1, 1) | np.roll(q, -1, 1)
    m1 = dil(dil(m)); m2 = dil(m1)
    if ol2: o[m2] = (*rgb(ol2), 255)
    o[m1] = (*rgb(ol), 255); g = np.linspace(0, 1, H)[:, None, None] * (np.array(rgb(col[1])) - np.array(rgb(col[0]))) + np.array(rgb(col[0])); o[m, :3] = np.broadcast_to(g, (H, W, 3))[m]; return Image.fromarray(o, 'RGBA')
@site
def kaylee():
    A = S + 'kaylee/'; L = layers()
    for k, im in L.items(): gif(im, f'{A}{k}.gif', colors=40)
    for k, (rows, pal) in CRIT.items():
        b = half(rows.split('|'), {'K': K, **pal}); fr = []
        for dy, (sx, sy_) in ((3, (6, 9)), (3, (6, 9)), (0, (42, 3)), (0, (42, 3))):
            c = Image.new('RGBA', (54, 54)); c.alpha_composite(b, (3, 3 + dy)); d = ImageDraw.Draw(c); col = (255, 216, 96, 255)
            if dy == 0 and k != 'egg': pass
            d.rectangle((sx, sy_ - 3, sx + 2, sy_ + 5), fill=col); d.rectangle((sx - 3, sy_, sx + 5, sy_ + 2), fill=col); fr.append(c)
        if k == 'egg': fr = [Image.new('RGBA', (54, 54)) for _ in range(4)]; [f.alpha_composite(b, (3 + o, 5)) for f, o in zip(fr, (-2, 1, 0, 0))]
        gif(fr, f'{A}a_{k}.gif', ms=260, colors=20)
    for k, (rows, pal) in CUR.items(): gif(px(rows.split('|'), pal, 2), f'{A}cur_{k}.gif', colors=8)
    b = glade_banner()
    fa = dressed(L, hair='long2', dress='fairy', wings=True, extra=['wand'], eyes='green').crop((0, 0, 96, 168)).resize((48, 84), Image.NEAREST)
    fr = []
    for f in range(4):
        im = b.copy(); t = outlined('Pixie Glade', 'Comic Sans MS Bold', 36, ('#ff90c0', '#a070d8'), '#ffffff', '#8860a8'); im.alpha_composite(t, (62, 12)); t2 = outlined('est. 2002 ~ pixels by kaylee', 'Tahoma', 10, ('#6a8a6a', '#4a704a'), '#ffffff'); im.alpha_composite(t2, (92, 58)); d = ImageDraw.Draw(im)
        for i, (x, y) in enumerate(((60, 20), (118, 8), (196, 50), (258, 16), (30, 24), (284, 44), (150, 54), (222, 8))):
            q = (i + f) % 4; l = (3, 2, 1, 0)[q]; c = (255, 255, 255, 255) if i % 2 else (255, 240, 160, 255); d.line((x - l, y, x + l, y), fill=c); d.line((x, y - l, x, y + l), fill=c)
        im = im.resize((640, 184), Image.NEAREST); im.alpha_composite(dressed(L, hair='long2', dress='fairy', wings=True, extra=['tiara'], eyes='green'), (528, 8 + (2 if f % 4 < 2 else 0))); fr.append(im)
    gif(fr, A + 'banner.gif', ms=280, colors=120, transparent=False)
    im = b.crop((0, 62, 320, 92)); t = outlined('Pixie Glade', 'Comic Sans MS Bold', 18, ('#ff90c0', '#a070d8'), '#ffffff', '#8860a8'); im.alpha_composite(t, (6, 1)); im = im.resize((640, 60), Image.NEAREST); im.alpha_composite(Image.open(out(A + 'a_mushie.gif')).convert('RGBA'), (560, 4)); im.alpha_composite(Image.open(out(A + 'a_bunny.gif')).convert('RGBA'), (500, 6)); gif(im, A + 'banner_s.gif', colors=80, transparent=False)
    t = Image.new('RGBA', (32, 32), rgb('#dcf2d4') + (255,)); d = ImageDraw.Draw(t)
    for x, y, c in ((7, 7, '#c4e6ba'), (23, 23, '#c4e6ba')): [d.rectangle((x + i * 2 - 1, y + j * 2 - 1, x + i * 2, y + j * 2), fill=rgb(c) + (255,)) for i, j in ((-1, -1), (1, -1), (-1, 1), (1, 1))]; d.point((x, y), fill=rgb(c) + (255,)); d.line((x, y + 3, x + 1, y + 5), fill=rgb(c) + (255,))
    for x, y in ((23, 7), (7, 23)): d.point([(x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1)], fill=rgb('#f8d8e8') + (255,))
    gif(t, A + 'bg.gif', colors=8, transparent=False)
    t = Image.new('RGBA', (6, 6), rgb('#ffffff') + (255,)); d = ImageDraw.Draw(t); d.line((0, 0, 5, 5), fill=rgb('#f4fbf0') + (255,)); d.line((0, 1, 4, 5), fill=rgb('#f4fbf0') + (255,)); gif(t, A + 'bgbox.gif', colors=4, transparent=False)
    for k, tt, c in (('home', 'glade', '#ff9ac8'), ('me', 'me', '#c0a0e8'), ('maker', 'DOLL MAKER', '#ff78b0'), ('dollz', 'dollz', '#90c8f0'), ('tut', 'how 2 pixel', '#90d898'), ('adopt', 'adopt!', '#f8b068'), ('blink', 'blinkies', '#f09ad8'), ('curs', 'cursors', '#a0b8f0'), ('rules', 'RULES', '#f07890'), ('shame', 'hall of shame', '#b890a8'), ('ring', 'sparkle ring', '#e8a0f0'), ('links', 'links + credit', '#98d0c0'), ('gb', 'guestbook', '#f8a8a8')):
        b = canvas(120, 19, c); d = ImageDraw.Draw(b); d.rectangle((0, 0, 119, 8), fill=shade(c, 1.35) + (255,)); d.rectangle((0, 0, 119, 18), outline=shade(c, .62) + (255,)); d.point([(0, 0), (119, 0), (0, 18), (119, 18)], fill=(0, 0, 0, 0)); put(b, outlined(tt, 'Tahoma Bold', 10, ('#ffffff', '#ffffff'), hexs(shade(c, .5))), 'c', 'c'); gif(b, f'{A}n_{k}.gif', colors=16)
    for i, (s, *c, ic) in enumerate([('i <3 figure skating', '#e0f4ff', '#3878b0', '#68b0e8', '#ffffff', 'star'), ('DO NOT DIRECT LINK!!!', '#fff0f4', '#d02858', '#f04878', '#ffd0e0', 'heart'), ('dollz addict', '#f4e8ff', '#7840b0', '#a878e0', '#ffffff', 'heart'), ('sleepy 24/7', '#283060', '#ffffa0', '#6880d0', '#c0d0ff', 'star'), ('i believe in pixies', '#e4f8dc', '#3a8040', '#78c878', '#ffffff', 'star'), ('100% made in paint', '#fff8d8', '#a06810', '#e8b040', '#ffffff', 'star'), ('my brother is in a band', '#303030', '#ffffff', '#d83048', '#808080', 'note'), ('paper satellites <3', '#d8ecf8', '#305878', '#5088b0', '#ffffff', 'note'), ('kute sites only', '#ffe0f0', '#d04890', '#ff88c0', '#ffffff', 'heart'), ('fear the toepick', '#f0f4ff', '#4050a0', '#98a8e0', '#ffffff', 'star'), ('i brake for toast', '#fff0d8', '#985818', '#d8a060', '#ffffff', 'heart'), ('SpArKLe RiNg MeMbEr', '#fff0ff', '#b040c0', '#f080f0', '#ffe060', 'star'), ('proud 2 b a dork', '#e8ffe8', '#208868', '#58d0a8', '#ffffff', 'heart'), ('credit is kute', '#ffffe0', '#c05890', '#f0a0c8', '#c8e8a0', 'heart')]):
        blinkie(s, f'{A}blink{i + 1}.gif', *c, icon=ic)
    for i, k in enumerate([dict(hair='pigtails', top='star', bottom='flares', shoes='chucks', eyes='blue'), dict(hair='long', top='band', bottom='flares', shoes='chucks', eyes='brown', extra=['scarf']), dict(hair='bob', skin=1, top='stripe', bottom='plaid', shoes='boots', eyes='violet', extra=['glasses']), dict(hair='curly', dress='fairy', wings=True, eyes='green'), dict(hair='buns', skin=2, dress='skater', shoes='skates', eyes='brown', extra=['tiara']), dict(hair='long', skin=3, dress='moon', eyes='brown', extra=['wand']), dict(hair='spiky', skin=1, top='hoodie', bottom='cargo', shoes='chucks', eyes='green', extra=['phones']), dict(hair='bob2', top='tank', bottom='tutu', shoes='boots', eyes='violet', extra=['catears']), dict(hair='spiky', top='band', bottom='cargo', shoes='chucks', eyes='blue', extra=['guitar']), dict(hair='long2', dress='prom', eyes='blue', extra=['tiara'])]): gif(dressed(L, **k), f'{A}doll{i + 1}.gif', colors=60)
    # tutorial steps
    ln = np.asarray(L['base0']).copy(); al = ln[..., 3] > 0; lum = ln[..., :3].sum(-1) < 470; st = np.zeros_like(ln); st[al & lum] = (60, 40, 60, 255); gif(Image.fromarray(st, 'RGBA'), A + 'tut1.gif', colors=6)
    fl = ln.copy(); fl[al & ~lum, :3] = rgb('#ffdcc0'); gif(Image.fromarray(fl, 'RGBA'), A + 'tut2.gif', colors=12); gif(L['base0'], A + 'tut3.gif', colors=40); gif(dressed(L, hair='pigtails', eyes='green'), A + 'tut4.gif', colors=40); gif(dressed(L, hair='pigtails', eyes='green', top='hoodie', bottom='plaid', shoes='marys'), A + 'tut5.gif', colors=50)
    c = canvas(420, 260, '#fffaf0'); d = ImageDraw.Draw(c); d.rectangle((0, 0, 419, 259), outline=(232, 168, 200, 255), width=3); d.rectangle((6, 6, 413, 253), outline=(184, 224, 176, 255), width=2)
    for x in range(14, 410, 14): icon_heart(d, x, 11, (255, 192, 220, 255)); icon_heart(d, x, 242, (255, 192, 220, 255))
    gif(c, A + 'cert.gif', colors=16, transparent=False)
    b = canvas(88, 31, '#e8f8e0'); d = ImageDraw.Draw(b); d.rectangle((0, 22, 87, 30), fill=(152, 216, 144, 255)); d.rectangle((0, 0, 87, 30), outline=(136, 96, 168, 255)); b.alpha_composite(dressed(L, hair='long2', dress='fairy', wings=True, eyes='green').crop((20, 0, 76, 29)), (-6, 1)) if False else put(b, dressed(L, hair='long2', dress='fairy', wings=True, eyes='green').crop((18, 4, 78, 33)), -14, 1); put(b, outlined('pixie', 'Tahoma Bold', 10, ('#e060a0', '#c04890'), '#ffffff'), 44, 1); put(b, outlined('glade', 'Tahoma Bold', 10, ('#8a5ac8', '#6a40a8'), '#ffffff'), 44, 11); gif(b, A + 'mylink.gif', colors=40, transparent=False)

# ════════ LiSa'S wOrLd ══════════════════════════════════════════════════════
def paper(w, h, line='#a8c4e8', gap=18, top=34, c='#fffef8'):
    im = canvas(w, h, c); d = ImageDraw.Draw(im)
    for y in range(top, h, gap): d.line((0, y, w, y), fill=rgb(line) + (255,))
    d.line((34, 0, 34, h), fill=(240, 150, 160, 255)); return im
def hand(s, size, c='#30386a', rot=0, f='Hand', ow=0):
    t = text(s, f, size, c, pad=3); return t.rotate(rot, expand=True, resample=Image.BICUBIC) if rot else t
def wob(d, pts, c, w=2, r=None, j=1.2):
    r = r or random.Random(3); o = []
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        n = max(2, int(math.hypot(x1 - x0, y1 - y0) / 7))
        for i in range(n): k = i / n; o.append((x0 + (x1 - x0) * k + r.uniform(-j, j), y0 + (y1 - y0) * k + r.uniform(-j, j)))
    o.append(pts[-1]); d.line(o, fill=rgb(c) + (255,), width=w, joint='curve')
def circ(cx, cy, rx, ry, n=22, a0=0, a1=6.3): return [(cx + math.cos(a0 + (a1 - a0) * i / n) * rx, cy + math.sin(a0 + (a1 - a0) * i / n) * ry) for i in range(n + 1)]
def satellite(d, x, y, s, c, w=2, r=None):
    wob(d, [(x - s, y - s * .5), (x - s * .3, y - s * .35), (x - s * .3, y + s * .35), (x - s, y + s * .5), (x - s, y - s * .5)], c, w, r); wob(d, [(x + s, y - s * .5), (x + s * .3, y - s * .35), (x + s * .3, y + s * .35), (x + s, y + s * .5), (x + s, y - s * .5)], c, w, r)
    wob(d, circ(x, y, s * .32, s * .36), c, w, r); wob(d, [(x, y - s * .36), (x, y - s * .9)], c, w, r); wob(d, circ(x, y - s, s * .1, s * .1, 8), c, w, r)
@site
def lisa():
    A = S + 'lisa/'; r = random.Random(8)
    glitter("LiSa'S wOrLd", 'Comic Sans MS Bold', 62, ['#ff50a8', '#ff88c8', '#c060f0', '#ff60b0', '#ff98d0'], A + 'title.gif', outline='#ffffff', ow=3, shadow='#c86aa8', pad=12, sparks=14)
    # wallpaper: hearts + sparkles on pink, two of them twinkle
    fr = []
    for f in range(4):
        t = canvas(72, 72, '#ffd6ea'); d = ImageDraw.Draw(t); icon_heart(d, 8, 10, (255, 160, 205, 255)); icon_heart(d, 46, 44, (255, 160, 205, 255)); icon_star(d, 46, 8, (255, 240, 250, 255)); icon_star(d, 10, 48, (255, 240, 250, 255))
        for i, (x, y) in enumerate(((30, 28), (64, 66), (30, 62), (66, 30))): L = (4, 2, 0, 2)[(f + i) % 4]; L and (d.line((x - L, y, x + L, y), fill=(255, 255, 255, 255)), d.line((x, y - L, x, y + L), fill=(255, 255, 255, 255)))
        fr.append(t)
    gif(fr, A + 'bg.gif', ms=320, colors=8, transparent=False)
    for k, s, c in (('main', 'mAiN', '#ff7ab8'), ('me', 'aLL aBoUt mE', '#d080f0'), ('friends', 'fRiEnDs', '#ff7ab8'), ('pics', 'PiCs', '#d080f0'), ('poems', 'pOeMs', '#ff7ab8'), ('ps', 'PAPER SATS!!', '#60a8e0'), ('quiz', 'qUizZeS', '#d080f0'), ('test', 'dO u KnOw mE', '#ff7ab8'), ('link', 'LiNk mE', '#d080f0'), ('layouts', 'LaYoUtS', '#ff7ab8'), ('gb', 'gUeStBoOk', '#f0904a'), ('jj', 'jOtJoUrNaL', '#8a90a8')):
        b = canvas(132, 26, k=3); d = ImageDraw.Draw(b); d.rounded_rectangle((2, 2, 393, 75), 34, fill=rgb(c) + (255,), outline=(255, 255, 255, 255), width=5); d.rounded_rectangle((22, 9, 372, 34), 14, fill=shade(c, 1.45) + (255,)); b = down(b, 3); put(b, text(s, 'Comic Sans MS Bold', 13, '#ffffff', shadow=hexs(shade(c, .62)), pad=2), 20, 'c'); icon_heart(ImageDraw.Draw(b), 9, 10, (255, 255, 255, 255)); gif(b, f'{A}nav_{k}.gif', colors=24)
    for k, s in (('updates', 'uPdAtEs'), ('tag', 'TaG mE'), ('rightnow', 'rIgHt NoW'), ('blinks', 'bLiNkiEs'), ('about', '100 tHiNgS aBoUt mE'), ('friends', 'mY fRiEnDs'), ('pics', 'PiCs!!'), ('poems', 'pOeMs'), ('quiz', 'qUiZ rEsUlTs'), ('test', 'dO u KnOw mE??'), ('link', 'LiNk mE!'), ('layouts', 'oLd LaYoUtS'), ('gb', 'GuEsTbOoK')): glitter(s, 'Comic Sans MS Bold', 24 if len(s) > 8 or k not in ('tag', 'rightnow', 'blinks') else 15 if k == 'rightnow' else 17, ['#ff60b0', '#c070f0', '#ff88c8'], f'{A}h_{k}.gif', outline='#ffe8f4', ow=1, pad=4, sparks=4, dens=.06)
    glitter('the PAPER SATELLITES shrine', 'Trebuchet MS Bold', 30, ['#58a0e0', '#88c8f8', '#4878c8'], A + 'h_ps.gif', outline='#ffffff', ow=2, sparks=10, dens=.1, glow='#a8d8ff')
    for i, (s, *c, ic) in enumerate([('~*~ stargrrl ~*~', '#ffe0f0', '#d83890', '#ff80c0', '#ffffff', 'star'), ('I <3 PAPER SATELLITES', '#d8ecff', '#2860a8', '#60a8e8', '#ffffff', 'note'), ('BFF: kaylee', '#e8ffe0', '#2f8a48', '#80d088', '#ffffff', 'heart'), ('i put the FUN in dysfunctional', '#fff8d0', '#a07010', '#f0c040', '#ffffff', 'star'), ('boys = ew (mostly)', '#f0e0ff', '#7838b0', '#b080f0', '#ffffff', 'heart'), ('homework is a crime', '#303040', '#ffffff', '#ff60a0', '#80c0ff', 'skull'), ('i read the last page 1st', '#fff0e0', '#b05820', '#f0a060', '#ffffff', 'heart'), ('NOV 27 - VFW - BE THERE', '#202838', '#a8e0ff', '#58a8f0', '#ffe060', 'note'), ('my dog is smarter than u', '#f0f0e0', '#705838', '#b09868', '#ffffff', 'heart'), ('warning: may cry @ songs', '#e0e8f8', '#4860a0', '#90a8e0', '#ffffff', 'note')]): blinkie(s, f'{A}bl{i + 1}.gif', *c, icon=ic)
    # photos
    P = lambda i, n, w=300, h=225, cx=.5, cy=.5, z=1, **k: jpg(digicam(photo(i, w, h, cx, cy, z), **k), A + n + '.jpg', q=46)
    P(103, 'sneakers', cy=.9, z=1.05, stamp="10 9 '04", grain=7); P(389, 'kshoes', cx=.9, cy=.2, z=1.5, stamp="5 28 '04", warm=.3); P(239, 'dandelion', stamp="6 20 '04", flash=.4); P(452, 'concert', dark=.95, grain=11, stamp="2 21 '04", soft=.9); P(158, 'concert2', dark=.9, grain=12, soft=1, stamp="2 21 '04"); P(237, 'pickles', stamp="12 25 '03", flash=.5); P(820, 'swings', grain=6, stamp="4 3 '04"); P(639, 'ferris', cx=.3, stamp="8 14 '04", sat=1.2); P(407, 'sparkler', stamp="7 4 '04", soft=.9, grain=10); P(171, 'carwindow', grain=10, soft=.8, stamp="11 7 '04"); P(145, 'guitar', grain=9, warm=.4, stamp="7 24 '04")
    hp = photo(680, 300, 225, .3, .15, 1.9); jpg(digicam(hp, stamp="3 6 '04", grain=8), A + 'hand.jpg')
    # the locker
    im = vgrad(300, 225, '#7c8ca0', '#66778c', '#58687c').convert('RGBA'); d = ImageDraw.Draw(im); d.rectangle((0, 0, 26, 225), fill=(50, 60, 74, 255)); d.rectangle((262, 0, 300, 225), fill=(38, 44, 56, 255)); [d.line((34, y, 120, y), fill=(44, 54, 68, 255), width=3) for y in range(8, 32, 7)]
    def taped(q, x, y, rot, b=6):
        f = Image.new('RGBA', (q.width + b * 2, q.height + b * 2 + 8), (250, 250, 244, 255)); f.paste(q, (b, b)); f = f.rotate(rot, expand=True, resample=Image.BICUBIC); sh_ = Image.new('RGBA', f.size, (0, 0, 0, 0)); sh_.putalpha(f.split()[3].point(lambda v: v // 3)); put(im, sh_, x + 3, y + 4); put(im, f, x, y); ImageDraw.Draw(im).polygon([(x + f.width * .36, y + 1), (x + f.width * .62, y - 2), (x + f.width * .63, y + 7), (x + f.width * .37, y + 10)], fill=(236, 232, 200, 255))
    taped(photo(452, 84, 62), 40, 42, 5); taped(photo(237, 62, 62), 152, 24, -6); taped(photo(407, 66, 50), 168, 112, 7)
    fl = canvas(92, 88, '#a8d0ec'); fd = ImageDraw.Draw(fl); satellite(fd, 46, 34, 26, '#ffffff', 3); put(fl, text('PAPER SATELLITES', 'Arial Bold', 9, '#183858', pad=1), 'c', 62); put(fl, text('NOV 27 VFW HALL $5', 'Arial Bold', 7, '#183858', pad=1), 'c', 74); taped(fl, 44, 122, -4, 1)
    d = ImageDraw.Draw(im); d.ellipse((232, 96, 256, 120), fill=(255, 120, 180, 255), outline=(160, 40, 90, 255)); put(im, hand('LM', 20, '#ffffff'), 234, 97); d.rectangle((150, 196, 258, 216), fill=(255, 236, 120, 255)); put(im, hand('bio test THURS!!!', 20, '#303030', 1), 152, 194)
    jpg(digicam(im.convert('RGB'), stamp="11 12 '04", flash=.55, grain=8, soft=.7), A + 'locker.jpg', q=50)
    # notebook doodle
    im = paper(340, 250); d = ImageDraw.Draw(im); c = '#2f3f9a'; wob(d, [(70, 170), (70, 110), (92, 84), (230, 82), (244, 96), (246, 170), (70, 170)], c, 2, r); wob(d, [(72, 128), (245, 126)], c, 2, r); wob(d, [(84, 118), (98, 94), (126, 93), (126, 118), (84, 118)], c, 2, r); wob(d, [(140, 118), (140, 93), (180, 92), (180, 118), (140, 118)], c, 2, r); wob(d, [(192, 117), (192, 92), (228, 92), (232, 117), (192, 117)], c, 2, r)
    for x in (108, 210): wob(d, circ(x, 172, 18, 18), c, 3, r); wob(d, circ(x, 172, 7, 7), c, 2, r)
    satellite(d, 284, 46, 26, c, 2, r); satellite(d, 60, 48, 15, c, 2, r); put(im, hand('DENISE (the van)', 30, c, -2), 98, 194); put(im, hand('owen + tess + bear + nadia', 22, '#c04070', 2), 110, 36); put(im, hand('mrs lisa... NO', 15, '#9098b8', 4), 262, 214); wob(d, [(262, 226), (332, 222)], '#6070a8', 2, r); icon_heart(d, 250, 136, rgb('#c04070') + (255,))
    for k in range(5): x, y = r.randrange(50, 330), r.randrange(10, 80); wob(d, [(x - 4, y), (x + 4, y)], c, 1, r, .3); wob(d, [(x, y - 4), (x, y + 4)], c, 1, r, .3)
    jpg(digicam(im.convert('RGB'), grain=4, soft=.3, warm=.5), A + 'doodle.jpg', q=50)
    # burned cd + ticket stub
    k = 3; cd = canvas(150, 150, k=k); d = ImageDraw.Draw(cd); d.ellipse((3 * k, 3 * k, 147 * k, 147 * k), fill=(226, 230, 236, 255), outline=(150, 156, 168, 255), width=k); d.ellipse((8 * k, 8 * k, 142 * k, 142 * k), outline=(200, 206, 220, 255), width=k)
    for a, q in ((20, (210, 232, 250, 255)), (60, (244, 226, 246, 255)), (200, (214, 244, 226, 255)), (240, (246, 240, 214, 255))): d.pieslice((9 * k, 9 * k, 141 * k, 141 * k), a, a + 14, fill=q)
    d.ellipse((54 * k, 54 * k, 96 * k, 96 * k), fill=(240, 242, 246, 255), outline=(170, 176, 188, 255), width=k); d.ellipse((66 * k, 66 * k, 84 * k, 84 * k), fill=(0, 0, 0, 0)); cd = down(cd, k); put(cd, hand('STATIC WEATHER', 18, '#202028', 3), 24, 28); put(cd, hand("lisa's copy", 20, '#c03070', -3), 40, 98); put(cd, hand('josh do NOT touch', 15, '#202028', -2), 32, 116); gif(cd, A + 'cdr.gif', colors=48)
    t = canvas(250, 104, '#f8e8b0'); d = ImageDraw.Draw(t); [d.ellipse((-5, y, 5, y + 8), fill=(0, 0, 0, 0)) for y in range(2, 104, 13)]; d.line((188, 4, 188, 100), fill=(170, 140, 90, 255)); d.rectangle((8, 8, 180, 24), fill=(60, 90, 130, 255)); put(t, text('THE GRANGE - DAYTON OH', 'Arial Bold', 11, '#ffffff', pad=1), 14, 9); put(t, text('PAPER SATELLITES', 'Impact', 24, '#283848', pad=1), 12, 30); put(t, text('w/ Dial Tones + 1 TBA   ALL AGES', 'Arial', 10, '#40485a', pad=1), 13, 60); put(t, text('SAT FEB 21 2004  DOORS 7PM  $7.00', 'Courier New Bold', 9, '#40485a', pad=1), 12, 78); put(t, text('ADMIT ONE', 'Arial Bold', 12, '#a03030', pad=1).rotate(90, expand=True), 200, 12); put(t, text('No 00217', 'Courier New Bold', 11, '#303030', pad=1).rotate(90, expand=True), 220, 18); put(t, hand('best night!!', 20, '#3048b0', 8), 100, 62); gif(t, A + 'ticket.gif', colors=32)
    # old layouts, as tiny screenshots
    def mini(n, bg, box, hd, title, style, tile=None):
        im = canvas(150, 112, bg); d = ImageDraw.Draw(im)
        if tile: [tile(d, x, y) for x in range(0, 150, 15) for y in range(0, 112, 15)]
        B, H = rgb(box) + (255,), rgb(hd) + (255,); tx = lambda x, y, w, h: [d.line((x, yy, x + w - r.randrange(0, max(1, w // 3)), yy), fill=(150, 130, 150, 255)) for yy in range(y, y + h, 4)]
        if style == 1: put(im, text(title, 'Comic Sans MS Bold', 15, hd, pad=1), 'c', 6); [d.rectangle((20, y, 130, y + 1), fill=H) for y in (28, 64)]; tx(30, 36, 90, 24); tx(30, 72, 90, 34)
        if style == 2: d.rectangle((4, 24, 38, 108), fill=B); d.rectangle((44, 24, 146, 108), fill=B); put(im, text(title, 'Comic Sans MS Bold', 14, hd, outline='#ffffff', pad=1), 'c', 2); [d.rectangle((8, y, 34, y + 6), fill=H) for y in range(28, 90, 10)]; tx(50, 32, 88, 70)
        if style == 3: d.rectangle((30, 4, 120, 108), fill=B, outline=H); d.rectangle((30, 4, 120, 34), fill=H); put(im, text(title, 'Impact', 13, '#ffffff', pad=1), 'c', 10); tx(36, 42, 78, 60)
        if style == 4: d.rectangle((6, 6, 144, 36), fill=H); put(im, text(title, 'Trebuchet MS Bold', 12, '#ffffff', pad=1), 12, 12); d.rectangle((6, 38, 100, 108), fill=B); d.rectangle((103, 38, 144, 108), fill=B); tx(12, 44, 82, 58); tx(107, 44, 32, 58)
        bevel(im, 1, '#ffffff', '#806878'); gif(im, f'{A}{n}.gif', colors=32, transparent=False)
    mini('v1', '#ffffff', '#ffffff', '#ff40a0', "lisa's page", 1); mini('v2', '#201038', '#f0e0ff', '#a050e0', "LISAS WORLD", 2, lambda d, x, y: d.point((x + (y * 7) % 11, y), fill=(255, 255, 255, 255))); mini('v3', '#000000', '#181820', '#d02040', 'dark phase', 3); mini('v4', '#c8e4f8', '#ffffff', '#5090c8', 'static cling', 4); mini('v5', '#fff0c0', '#fffdf0', '#f09030', 'sUmMeR', 2, lambda d, x, y: d.ellipse((x + 4, y + 4, x + 8, y + 8), outline=(255, 210, 120, 255))); mini('v7', '#ffd6ea', '#ffffff', '#ff60b0', "LiSa'S wOrLd", 2, lambda d, x, y: icon_heart(d, x + 4, y + 4, (255, 190, 220, 255)))
    # link-me buttons
    for n, bgc, tc, s1, s2 in (('lm1', '#ffc8e4', '#d82888', "LiSa'S", 'wOrLd'), ('lm2', '#283850', '#a8e0ff', 'stargrrl', 'est. 2003'), ('lm3', '#ffffff', '#a050d0', "lisa's page", 'its ok')):
        b = canvas(88, 31, bgc); d = ImageDraw.Draw(b); [icon_heart(d, x, y, shade(bgc, .9) + (255,)) for x, y in ((3, 3), (74, 4), (5, 20), (76, 20))] if n != 'lm2' else satellite(d, 15, 17, 10, '#ffffff', 1); put(b, text(s1, 'Comic Sans MS Bold', 13, tc, pad=1, shadow=None), 30 if n == 'lm2' else 'c', 0); put(b, text(s2, 'Comic Sans MS Bold', 11, tc, pad=1), 30 if n == 'lm2' else 'c', 14); bevel(b, 1, hexs(shade(bgc, 1.4)), hexs(shade(bgc, .6))); gif(b, f'{A}{n}.gif', colors=32, transparent=False)
    glitter("LiSa'S wOrLd", 'Comic Sans MS Bold', 26, ['#ff50a8', '#ff88c8', '#c060f0'], A + 'lmbig.gif', outline='#ffffff', ow=2, sparks=6, pad=6)
    b = canvas(260, 16); d = ImageDraw.Draw(b); [icon_heart(d, x, 5 if i % 2 else 3, rgb(c) + (255,)) for i, (x, c) in enumerate(zip(range(4, 250, 14), ['#ff80c0', '#c890f0'] * 10))]; gif(b, A + 'div.gif', colors=6)
    q = dict(toast=('.KKKKKKK|KTTTTTTT|KTBBBBBB|KTBBBBBB|KTBBBBBB|.KTBBBBB|.KTBKBBB|.KTBKBBB|.KTBBBBB|.KTPPBBK|.KTBBBBB|.KTBBBBB|.KTTTTTT|.KKKKKKK', dict(T='#b07030', B='#f0c080', P='#ffb0a0')), moon=('.....KKK|...KKYYY|..KYYYYY|.KYYYYOY|.KYYYYYY|KYYOYYYY|KYYYYYYY|KYYYYYYY|KYYKYYYY|KYYYKKYY|.KYYYYYK|.KYOYYYY|..KYYYYY|...KKYYY|.....KKK', dict(Y='#fff0a8', O='#e8d080')), cloud=('........|.....KKK|...KKWWW|..KWWWWW|.KKWWWWW|KWWWWWWW|KWWKWWWW|KWWKWWWW|KWPWWWKK|.KWWWWWW|..KKKKKK|..B..B..|.B..B..B|..B..B..', dict(W='#e8f0fc', P='#ffb8d0', B='#70a8e0')))
    for n, (rows, pal) in q.items(): gif(half(rows.split('|'), {'K': '#503848', **pal}), f'{A}q_{n}.gif', colors=12)

# ════════ Angel Crystal's Heavenly Haven ════════════════════════════════════
def seal(size, c1, c2, lines, path, icon=None, ring='#ffffff', rays=24, sub='#ffffff', k=3, glint=True, font_='Georgia Bold'):
    R = size // 2; im = canvas(size, size, k=k); d = ImageDraw.Draw(im); q = lambda r, a: ((R + math.cos(a) * r) * k, (R + math.sin(a) * r) * k)
    d.polygon([q(R - 1 if i % 2 else R - 7, i * math.pi / rays) for i in range(rays * 2)], fill=rgb(c1) + (255,)); d.ellipse([(9) * k, 9 * k, (size - 9) * k, (size - 9) * k], fill=rgb(c2) + (255,), outline=rgb(ring) + (255,), width=2 * k); d.ellipse([14 * k, 14 * k, (size - 14) * k, (size - 14) * k], outline=rgb(c1) + (255,), width=k); im = down(im, k)
    y = size * (.5 if icon is None else .67) - sum(s for _, s in lines) * .62
    if icon is not None: put(im, icon, 'c', int(size * .11))
    for t, s in lines: put(im, text(t, font_, s, sub, pad=1, shadow=hexs(shade(c2, .5)) if sub == '#ffffff' else None), 'c', int(y)); y += s * 1.32
    fr = [im]
    if glint:
        fr = []
        for f in range(4):
            g = im.copy(); gd = ImageDraw.Draw(g)
            for i, (x, yy) in enumerate(((.25, .22), (.78, .3), (.7, .8), (.2, .72))): L = (4, 2, 0, 0)[(f + i) % 4]; X, Y = int(x * size), int(yy * size); L and (gd.line((X - L, Y, X + L, Y), fill=(255, 255, 255, 255)), gd.line((X, Y - L, X, Y + L), fill=(255, 255, 255, 255)))
            fr.append(g)
    gif(fr, path, ms=260, colors=48)
def angel(s, robe='#ffffff', wing='#e8f0ff', hair='#d8a850', edge='#90a0d0', halo='#ffd040', tilt=0, skin='#f6d8c0'):
    k = 4; W, H = s, int(s * 1.1); im = canvas(W, H, k=k); d = ImageDraw.Draw(im); p = lambda *q: [(x * W * k, y * H * k) for x, y in q]; E = rgb(edge) + (255,); u = W * k / 100
    for sx in (-1, 1):
        m = lambda x: .5 + sx * x
        for a, b, c_ in ((.0, .46, .0), (.05, .40, .12), (.10, .33, .22)): d.polygon(p((m(.05), .36), (m(.18), .22 + a), (m(b - .06), .12 + c_), (m(b), .2 + c_), (m(b - .05), .36 + c_), (m(.22), .52 + a), (m(.06), .55)), fill=rgb(wing) + (255,), outline=E, width=int(u))
    d.polygon(p((.42, .34), (.58, .34), (.63, .5), (.72, .97), (.6, .99), (.5, .965), (.4, .99), (.28, .97), (.37, .5)), fill=rgb(robe) + (255,), outline=E, width=int(u)); [d.line(p((.5 + x * .3, .56), (.5 + x, .95)), fill=shade(edge, 1.5) + (255,), width=int(u * .8)) for x in (-.13, -.05, .05, .13)]
    for sx in (-1, 1): d.polygon(p((.5 + sx * .1, .37), (.5 + sx * .17, .5), (.5 + sx * .05, .545), (.5, .46), (.5, .42)), fill=rgb(robe) + (255,), outline=E, width=int(u))
    d.ellipse(p((.465, .41), (.535, .475))[0] + p((.465, .41), (.535, .475))[1], fill=rgb(skin) + (255,), outline=E); B = lambda x0, y0, x1, y1: [x0 * W * k, y0 * H * k, x1 * W * k, y1 * H * k]
    d.ellipse(B(.385, .135, .615, .36), fill=rgb(hair) + (255,)); d.ellipse(B(.42, .165, .58, .335), fill=rgb(skin) + (255,)); d.pieslice(B(.4, .135, .6, .29), 180, 360, fill=rgb(hair) + (255,))
    for x in (.455, .52): d.arc(B(x, .235, x + .028, .262), 20, 160, fill=(110, 80, 70, 255), width=int(u))
    d.arc(B(.475, .265, .525, .3), 30, 150, fill=(200, 100, 100, 255), width=int(u)); d.ellipse(B(.37, .05, .63, .12), outline=rgb(halo) + (255,), width=int(u * 2)); return down(im, k)
def twinkly(im, path, n=10, seed=2, ms=200, colors=40, c=(255, 224, 120, 255)):
    r = random.Random(seed); a = np.asarray(im)[..., 3] > 128; ys, xs = np.nonzero(a); P = [(int(xs[i]), int(ys[i]), r.randrange(4)) for i in (r.randrange(len(xs)) for _ in range(n))]; fr = []
    for f in range(4):
        g = im.copy(); d = ImageDraw.Draw(g)
        for x, y, q in P: L = (3, 2, 1, 0)[(f + q) % 4]; L and (d.line((x - L, y, x + L, y), fill=c), d.line((x, y - L, x, y + L), fill=c), d.point((x, y), fill=(255, 255, 255, 255)))
        fr.append(g)
    gif(fr, path, ms=ms, colors=colors)
@site
def crystal():
    A = S + 'crystal/'
    t = text("Angel Crystal's", 'Script', 50, '#c89018', gradient=['#f8d860', '#c07808', '#f0c040'], glow='#fff8d8', shadow='#806020', pad=10); t2 = text('Heavenly Haven', 'Script', 66, '#4868c8', gradient=['#88b0f0', '#3858b8', '#7098e8'], glow='#ffffff', shadow='#203878', pad=10)
    fr = []
    sky = ramp(np.clip(fbm(600, 190, 150, 5, 7) * 1.7 - .35, 0, 1), '#8ab8ee', '#b8d8fa', '#ffffff', '#ffffff').convert('RGBA'); gl = Image.new('L', sky.size); gd = ImageDraw.Draw(gl)
    for a in range(-60, 61, 12): gd.polygon([(300, -30), (300 + math.tan(math.radians(a - 2.4)) * 260, 230), (300 + math.tan(math.radians(a + 2.4)) * 260, 230)], fill=70)
    sky = Image.composite(Image.new('RGBA', sky.size, (255, 246, 200, 255)), sky, gl.filter(ImageFilter.GaussianBlur(5)))
    for f in range(4):
        im = sky.copy(); put(im, angel(104), 6, 48); put(im, angel(104, robe='#fff0f6', hair='#7a4c28', wing='#f4ecff', edge='#a890c8'), 490, 48); put(im, t, 'c', 6); put(im, t2, 'c', 74); d = ImageDraw.Draw(im); r = random.Random(5)
        for i in range(26): x, y = r.randrange(600), r.randrange(190); L = (4, 2, 1, 0)[(f + i) % 4]; L and (d.line((x - L, y, x + L, y), fill=(255, 255, 255, 255)), d.line((x, y - L, x, y + L), fill=(255, 255, 255, 255)))
        for i in range(3): d.rectangle((i, i, 599 - i, 189 - i), outline=rgb(['#f8e090', '#c08820', '#f0c850'][i]) + (255,))
        fr.append(im)
    gif(fr, A + 'title.gif', ms=300, colors=110, transparent=False)
    for k, s in (('welcome', 'Welcome, Friend'), ('about', 'About Me'), ('poems', 'Angel Poems'), ('stories', 'Stories for the Soul'), ('candles', 'The Candle Room'), ('babies', 'Little Miracles'), ('prayers', 'The Prayer List'), ('awards', 'My Awards'), ('give', 'Win My Award'), ('graphics', 'Free Graphics'), ('angel', 'Who Is Your Guardian Angel?'), ('rings', 'Rings of Friendship'), ('gb', 'Book of Blessings')): gif(text(s, 'Script', 44, '#c08820', gradient=['#e8b838', '#a86c08', '#d8a020'], shadow='#e8d8b0', pad=5), f'{A}h_{k}.gif', colors=24)
    twinkly(angel(110), A + 'angel1.gif'); twinkly(angel(110, robe='#ffe0ee', wing='#fff4fa', hair='#8a5028', edge='#d080a8'), A + 'angel2.gif', seed=3); twinkly(angel(110, robe='#d8e8ff', wing='#f4f8ff', hair='#302820', edge='#6888c8', skin='#b07850'), A + 'angel3.gif', seed=4); twinkly(angel(60), A + 'angel_s.gif', n=5)
    gif(angel(28, edge='#7088c0'), A + 'bul.gif', colors=16)
    # candles: flame + stretchable wax
    for f0, nm in ((1, 'flame'),):
        fr = []
        for f in range(4):
            k = 4; im = canvas(30, 34, k=k); d = ImageDraw.Draw(im); s = (0, 1.2, -.8, .6)[f]; h = (0, 2, 1, 3)[f]
            for R, c in ((1, (255, 236, 170, 255)), (.68, (255, 184, 48, 255)), (.36, (255, 250, 220, 255))): d.polygon([((15 + s * 2.2 * R) * k, (31 - (29 - h) * (.35 + .65 * R)) * k)] + [((15 + math.cos(a) * 6.5 * R) * k, (24 + math.sin(a) * 7 * R) * k) for a in np.linspace(-.5, 3.64, 16)], fill=c)
            d.line((15 * k, 27 * k, 15 * k, 34 * k), fill=(70, 50, 40, 255), width=k); fr.append(down(im, k))
        gif(fr, A + 'flame.gif', ms=130, colors=20)
    fr = []
    for f in range(4): im = canvas(30, 34); d = ImageDraw.Draw(im); d.line((15, 28, 15, 34), fill=(70, 50, 40, 255)); [d.ellipse((15 + math.sin(y * .5 + f) * 3 - 1, y - 1, 15 + math.sin(y * .5 + f) * 3 + 1, y + 1), fill=(190, 190, 200, 255)) for y in range(24 - f, 2, -4)]; fr.append(im)
    gif(fr, A + 'smoke.gif', ms=220, colors=8)
    for n, c in (('white', '#f8f4ea'), ('pink', '#f8b8d0'), ('blue', '#a0c0f0'), ('gold', '#f0cc60'), ('lav', '#c8b0e8'), ('green', '#b0dcb0')):
        g = np.zeros((6, 22, 3), np.uint8)
        for x in range(22): v = 1.12 - abs(x - 7) / 22 * .9; g[:, x] = [min(255, int(q * v)) for q in rgb(c)]
        gif(Image.fromarray(g).convert('RGBA'), f'{A}wax_{n}.gif', colors=24, transparent=False)
    im = canvas(44, 8); d = ImageDraw.Draw(im); d.ellipse((0, 0, 43, 7), fill=rgb('#c89830') + (255,), outline=rgb('#806010') + (255,)); d.ellipse((6, 1, 37, 4), fill=rgb('#f0d070') + (255,)); gif(im, A + 'dish.gif', colors=8)
    # awards: the one she gives, and the ones she got
    seal(150, '#d8a020', '#5078c8', [("Angel Crystal's", 12), ('Heavenly Site', 15), ('AWARD 2004', 12)], A + 'award_give.gif', icon=angel(50)); seal(120, '#c03030', '#f8f0d8', [('HOMELY PAGE', 12), ('seal of approval', 10), ('- Ray -', 11)], A + 'aw_ray.gif', sub='#803018', glint=False, font_='Times New Roman Bold')
    b = canvas(130, 60, '#ffe0f0'); d = ImageDraw.Draw(b); put(b, outlined('SPARKLIEST', 'Tahoma Bold', 12, ('#e040a0', '#a040d0'), '#ffffff'), 'c', 8); put(b, outlined('site in the ring', 'Tahoma', 10, ('#8a5ac8', '#8a5ac8'), '#ffffff'), 'c', 24); put(b, outlined('(61 sparkles) -pixie_kay', 'Tahoma', 10, ('#c07090', '#c07090'), '#ffffff'), 'c', 38); d.rectangle((0, 0, 129, 59), outline=rgb('#f080c0') + (255,)); d.rectangle((2, 2, 127, 57), outline=rgb('#c0a0f0') + (255,)); gif(b, A + 'aw_kay.gif', colors=24, transparent=False)
    seal(120, '#3868c0', '#3868c0', [('BLUE RIBBON', 12), ("MARGE'S", 15), ('KITCHEN', 12)], A + 'aw_marge.gif', glint=False, font_='Arial Bold'); seal(120, '#e8c040', '#f8f4e0', [('Golden Halo', 15), ('of the Month', 11), ('August 2002', 11)], A + 'aw_halo.gif', sub='#a87810'); seal(120, '#a070c0', '#e8d8f8', [("Grandma's", 15), ('Favorite Site', 12), ('1 of 1', 10)], A + 'aw_gma.gif', sub='#603890', glint=False)
    # graphics to take
    for n, s, c, bgc in (('g_pray', 'Thank You for Your Prayers', ['#88a8e8', '#4058a8'], '#f4f8ff'), ('g_loving', 'In Loving Memory', ['#a890c8', '#604890'], '#faf6ff'), ('g_baby', 'Our Little Angel', ['#f0a0c0', '#c05080'], '#fff4f8'), ('g_bless', 'God Bless This Homepage', ['#e0b040', '#986008'], '#fffcf0')):
        t = text(s, 'Script', 30, '#000', gradient=c, pad=4); b = canvas(t.width + 84, 64, bgc); put(b, angel(44), 8, 8); put(b, t, 62, 'c'); d = ImageDraw.Draw(b); d.rectangle((0, 0, b.width - 1, 63), outline=rgb('#c89830') + (255,)); d.rectangle((3, 3, b.width - 4, 60), outline=rgb('#f0d890') + (255,)); gif(b, f'{A}{n}.gif', colors=48, transparent=False)
    b = canvas(420, 20); d = ImageDraw.Draw(b); [d.line((0, y, 419, y), fill=rgb(c) + (255,)) for y, c in ((8, '#fff0b0'), (9, '#e8b838'), (10, '#c08010'), (11, '#8a5c08'))]; put(b, angel(18, edge='#a08040'), 201, 0); gif(b, A + 'div_angel.gif', colors=24)
    jpg(digicam(photo(793, 260, 195), grain=3), A + 'cross.jpg'); jpg(digicam(photo(498, 260, 195) if False else photo(53, 260, 195), grain=3, soft=.6), A + 'cloudangel.jpg', q=48); jpg(digicam(photo(798, 200, 150), grain=3), A + 'daisy.jpg'); jpg(digicam(photo(822, 10, 10)) if False else digicam(photo(691, 240, 180), stamp="4 12 '04", warm=.5, soft=.8), A + 'hospital.jpg')

# ════════ .:: RavenTears ::. ════════════════════════════════════════════════
def duo(im, *cs, con=1.3, br=.9): g = ImageEnhance.Brightness(ImageEnhance.Contrast(ImageOps.grayscale(im)).enhance(con)).enhance(br); return ramp(np.asarray(g) / 255, *cs)
def rough(im, n=6, seed=1):
    a = np.asarray(im).astype(np.float32); h, w = a.shape[:2]; y, x = np.mgrid[0:h, 0:w]; e = np.minimum.reduce([x, y, w - 1 - x, h - 1 - y]) / (min(w, h) * .22); return Image.fromarray(np.clip(noise(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), n, seed) * np.clip(e, 0, 1)[..., None] ** .8, 0, 255).astype(np.uint8))
def raven_bird(d, x, y, s, c=(0, 0, 0, 255)):
    q = lambda *p: [(x + a * s, y + b * s) for a, b in p]
    d.polygon(q((-1, -.1), (-.62, -.34), (-.2, -.1), (-.05, -.16), (.05, -.3), (.22, -.34), (.3, -.24), (.48, -.2), (.3, -.14), (.2, .02), (.5, -.22), (.86, -.5), (1.25, -.55), (.9, -.2), (.5, .16), (.1, .24), (-.1, .42), (-.3, .46), (-.16, .22), (-.3, .1), (-.62, -.06)), fill=c)
@site
def raven():
    A = S + 'raven/'
    im = duo(photo(878, 560, 340, cy=.6), '#000000', '#1c0204', '#7a0c12', '#e0a090', con=1.5, br=.8); im = rough(im, 9).convert('RGBA'); d = ImageDraw.Draw(im); raven_bird(d, 396, 84, 42); raven_bird(d, 150, 60, 20); raven_bird(d, 206, 96, 13)
    put(im, text('RavenTears', 'Blackletter', 78, '#e8e0dc', glow='#700008', shadow='#000000', pad=14), 'c', 150); put(im, text('a  place  for  what  is  left', 'Georgia Italic', 15, '#c0a8a0', pad=3, shadow='#000000'), 'c', 250); jpg(im, A + 'splash.jpg', q=52)
    im = duo(photo(254, 600, 110, cy=.45), '#000000', '#200406', '#701016', '#c08078', con=1.5, br=.75); im = rough(im, 8).convert('RGBA'); put(im, text('RavenTears', 'Blackletter', 56, '#ece4e0', glow='#700008', shadow='#000000', pad=12), 14, 14); raven_bird(ImageDraw.Draw(im), 500, 50, 44); jpg(im, A + 'top.jpg', q=52)
    for k, t in (('main', 'the crypt'), ('about', 'her'), ('poetry', 'poetry'), ('rants', 'venom'), ('mask', 'the mask'), ('links', 'passages'), ('gb', 'the book'), ('out', 'leave')):
        fr = [canvas(104, 24, '#000000')]; put(fr[0], text(t, 'Blackletter', 20, '#b01018', pad=2), 2, -1); gif(fr, f'{A}n_{k}.gif', colors=12, transparent=False)
    for k, t in (('main', 'The Crypt'), ('about', 'Her'), ('poetry', 'Poetry'), ('rants', 'Venom'), ('mask', 'The Mask'), ('links', 'Passages'), ('gb', 'The Book')): b = canvas(440, 46, '#000000'); put(b, text(t, 'Blackletter', 38, '#a80c14', shadow='#300004', pad=2), 0, 0); gif(b, f'{A}h_{k}.gif', colors=20, transparent=False)
    # the mask
    k = 3; im = canvas(240, 170, '#000000', k=k); d = ImageDraw.Draw(im); q = lambda *p: [(x * k, y * k) for x, y in p]
    L = [(120, 62), (96, 48), (60, 40), (26, 46), (10, 66), (16, 98), (36, 124), (66, 132), (92, 120), (110, 100), (120, 106)]; M = L + [(240 - x, y) for x, y in reversed(L)]; d.polygon(q(*M), fill=rgb('#d8d0c8') + (255,)); d.polygon(q((120, 62), *[(240 - x, y) for x, y in L[1:]], (120, 106)), fill=rgb('#8c8480') + (255,)); d.line(q(*M, M[0]), fill=rgb('#f4f0e8') + (255,), width=k)
    for sx in (0, 1): X = lambda x: 240 - x if sx else x; d.polygon(q((X(38), 84), (X(58), 70), (X(84), 72), (X(98), 86), (X(80), 98), (X(54), 98)), fill=(0, 0, 0, 255), outline=rgb('#a01018') + (255,)); d.line(q((X(66), 102), (X(64), 116), (X(67), 130), (X(65), 146)), fill=rgb('#a80c14') + (255,), width=3 * k); d.ellipse([(X(65) - 4) * k, 144 * k, (X(65) + 4) * k, 155 * k], fill=rgb('#a80c14') + (255,)); [d.arc([(X(c) - 12) * k, 30 * k, (X(c) + 12) * k, 62 * k], 200, 340, fill=rgb('#a01018') + (255,), width=k) for c in (36, 62, 88)]
    d.line(q((10, 66), (0, 40)), fill=rgb('#601018') + (255,), width=2 * k); d.line(q((230, 66), (239, 40)), fill=rgb('#601018') + (255,), width=2 * k); gif(down(im, k), A + 'mask.gif', colors=48, transparent=False)
    for n, i, w, h, kw in (('branch', 1028, 200, 280, dict(cx=.3)), ('lily', 738, 200, 240, dict(cx=.8)), ('bridge', 545, 300, 150, {}), ('antler', 891, 300, 190, {})): jpg(rough(duo(photo(i, w, h, **kw), '#000000', '#300608', '#a02028', '#f0d0c8', con=1.35), 7), f'{A}{n}.jpg', q=48)
    jpg(rough(digicam(photo(946, 10, 10)) if False else duo(photo(312, 260, 200), '#000000', '#2c1410', '#7c5448', '#b09888', con=1.2, br=.8), 6), A + 'kitchen.jpg', q=48)
    b = canvas(420, 12, '#000000'); d = ImageDraw.Draw(b); [d.polygon([(x, 6), (x + 6, 3), (x + 12, 6), (x + 6, 9)], fill=rgb('#700810') + (255,)) for x in range(4, 410, 26)]; d.line((0, 6, 420, 6), fill=rgb('#500408') + (255,)); gif(b, A + 'div.gif', colors=6, transparent=False)
    for i, (t, *c) in enumerate((('i am not in a phase', '#000000', '#c01820', '#500008', '#000000', 'skull'), ('no preps past this point', '#100000', '#d8d0c8', '#a01018', '#200000', 'skull'), ('dead inside (since 2002)', '#000000', '#808080', '#404040', '#000000', 'skull'), ('black is not sad. its quiet', '#180408', '#e0a0a0', '#701018', '#000000', None))): blinkie(t, f'{A}b{i + 1}.gif', *c[:4], icon=c[4], ms=500)

# ════════ ZEROCOOL_JRS ELITE HQ ═════════════════════════════════════════════
@site
def zerocool():
    A = S + 'zerocool/'; fr = []
    for f in range(5):
        im = canvas(560, 96, '#000000'); d = ImageDraw.Draw(im); r = random.Random(f); col = '#00ff30' if f != 3 else '#d0ffd8'; dx = (0, 0, 0, 5, 0)[f]; put(im, text('ZEROCOOL_JRS', 'Courier New Bold', 58, col, glow='#006010', pad=8), 20 + dx, 4); put(im, text('*** ELITE HQ *** h4x0rz only ***', 'Courier New Bold', 16, '#00c020' if f % 2 else '#00ff30', pad=2), 60, 70)
        for _ in range(4): y = r.randrange(96); h = r.randrange(1, 5); q = im.crop((0, y, 560, y + h)); im.paste(q, (r.randrange(-8, 9), y))
        for y in range(0, 96, 3): d.line((0, y, 560, y), fill=(0, 20, 4, 255))
        fr.append(im)
    gif(fr, A + 'title.gif', ms=180, colors=16, transparent=False)
    fr = []
    for f in range(2): im = canvas(300, 40, '#100000'); put(im, text('HACKED BY ZEROCOOL', 'Impact', 28, '#ff2010' if f else '#ffd020', outline='#400000', pad=2), 'c', 'c'); fr.append(im)
    gif(fr, A + 'hackedby.gif', ms=350, colors=12, transparent=False)
    def shame(im, s='HACKED BY ZEROCOOL', size=22, x='c', y='c', rot=0, c='#ff0000', f='Courier New Bold', box='#000000'):
        im = im.convert('RGBA'); t = font(f, size); l, tt, r_, b = t.getbbox(s); q = canvas(r_ - l + 10, b - tt + 8, box); d = ImageDraw.Draw(q); d.fontmode = '1'; d.text((5 - l, 4 - tt), s, font=t, fill=rgb(c) + (255,)); q = q.rotate(rot, expand=True) if rot else q; return put(im, q, x, y)
    # 1. his own page  2. library catalog pc  3. kaylees blinkie  4. mom's recipe box page  5. the microwave
    w = canvas(240, 170, '#ece9d8'); d = ImageDraw.Draw(w); d.rectangle((0, 0, 239, 17), fill=(0, 80, 220, 255)); put(w, text("LIBRARY CATALOG - Search", 'Tahoma Bold', 10, '#ffffff', pad=1), 6, 2); d.rectangle((8, 30, 231, 160), fill=(255, 255, 255, 255), outline=(128, 128, 128, 255)); [put(w, text(s, 'Tahoma', 10, '#000000', pad=1), 16, y) for s, y in (('Search by title, author, or subject', 38), ('Title:', 62), ('Author:', 84))]; [d.rectangle((60, y, 210, y + 15), outline=(120, 140, 170, 255)) for y in (61, 83)]; put(w, text('ZEROCOOL RULEZ', 'Tahoma', 10, '#000000', pad=1), 62, 62); d.rectangle((60, 112, 120, 130), fill=(236, 233, 216, 255), outline=(90, 90, 90, 255)); put(w, text('Search', 'Tahoma', 10, '#000000', pad=1), 72, 114); put(w, text('0 results found.', 'Tahoma', 10, '#a00000', pad=1), 16, 142); gif(w, A + 'vic_library.gif', colors=32, transparent=False)
    b = Image.open(out(S + 'kaylee/blink4.gif')).convert('RGBA'); b = shame(b, 'HACKED BY ZEROCOOL', 9, 22, 4, c='#00ff00', f='Tahoma Bold'); gif(b, A + 'vic_blinkie.gif', colors=24, transparent=False)
    w = canvas(240, 170, '#fff4d8'); d = ImageDraw.Draw(w); put(w, text("Karen's Recipes", 'Comic Sans MS Bold', 17, '#a04010', pad=2), 'c', 6); [d.line((16, y, 224 - (y * 7) % 50, y), fill=(200, 170, 130, 255)) for y in range(44, 160, 9)]; w = shame(w, 'HACKED', 34, 'c', 74, 12, f='Impact'); gif(w, A + 'vic_mom.gif', colors=32, transparent=False)
    im = vgrad(240, 150, '#e8e6e0', '#c8c6c0'); d = ImageDraw.Draw(im); d.rectangle((10, 12, 168, 138), fill=(40, 42, 46, 255), outline=(20, 20, 20, 255)); d.rectangle((24, 26, 154, 124), fill=(20, 22, 26, 255)); d.rectangle((180, 18, 230, 42), fill=(8, 20, 12, 255)); put(im, text('13:37', 'Courier New Bold', 15, '#40ff80', glow='#108030', pad=3), 178, 18); [d.rectangle((182 + x * 17, 52 + y * 16, 194 + x * 17, 63 + y * 16), fill=(244, 244, 240, 255), outline=(150, 150, 146, 255)) for x in range(3) for y in range(5)]; jpg(digicam(im.convert('RGB'), flash=.7, grain=8, stamp="10 30 '04"), A + 'vic_microwave.jpg', q=48)
    # certificate of banned
    c = canvas(420, 250, '#f8f0d8'); d = ImageDraw.Draw(c); d.rectangle((4, 4, 415, 245), outline=(160, 120, 40, 255), width=3); d.rectangle((10, 10, 409, 239), outline=(160, 120, 40, 255)); [put(c, text(s, f, z, q, pad=2), 'c', y) for s, f, z, q, y in (('CERTIFICATE OF BEING BANNED', 'Times New Roman Bold', 21, '#802010', 20), ('this is to certify that', 'Times New Roman Italic', 14, '#402010', 56), ('KEVIN "n00b_slayer_x" DOYLE', 'Times New Roman Bold', 20, '#201008', 78), ('has been banned from The Basement', 'Times New Roman', 15, '#402010', 110), ('4 TIMES', 'Impact', 38, '#c02010', 130), ('a family record', 'Times New Roman Italic', 14, '#402010', 182))]; put(c, hand('zerocool', 30, '#2030a0', 3), 40, 196); put(c, hand('kevins mom (i forged it)', 20, '#2030a0', -2), 220, 204); d.ellipse((346, 160, 396, 210), fill=(200, 40, 30, 255)); put(c, text('BAN', 'Impact', 18, '#ffe080', pad=1), 353, 173); gif(c, A + 'cert.gif', colors=40, transparent=False)
    for n, s in (('menu', 'M3NU'),): gif(text(s, 'Courier New Bold', 30, '#00ff30', glow='#006010', pad=5), A + n + '.gif', colors=16)

# ════════ The Hendersons Online! ════════════════════════════════════════════
def person(d, x, y, h, k, shirt, pants, hair, skin='#f8d0b0', style='short', glasses=False, stache=False, arms='wave', frown=False, skirt=None, logo=None, ink='#201810'):
    """clip-art people: big round heads, thick outlines. (x, y) = between the feet, h = height"""
    u = h / 100; P = lambda *p: [((x + a * u) * k, (y - b * u) * k) for a, b in p]; lw = max(2, int(1.7 * k)); C = lambda c: rgb(c) + (255,); o = C(ink)
    def poly(c, *p): q = P(*p); d.polygon(q, fill=C(c)); d.line(q + [q[0], q[1]], fill=o, width=lw, joint='curve')
    def ell(c, a, b, r, r2=None, w=None): r2 = r2 or r; d.ellipse([(x + a - 0) * 0 + (x + a * u - r * u) * k, (y - b * u - r2 * u) * k, (x + a * u + r * u) * k, (y - b * u + r2 * u) * k], fill=C(c) if c else None, outline=o, width=w or lw)
    for sx in (-1, 1): poly(pants, (sx * 1, 34), (sx * 15, 34), (sx * 13, 4), (sx * 3, 4)); ell('#403028', sx * 10, 3, 8, 4)
    if skirt: poly(skirt, (-13, 42), (13, 42), (21, 17), (-21, 17))
    def arm(sx, pts): q = P(*[(sx * a, b) for a, b in pts]); d.line(q, fill=o, width=int(9.5 * u * k), joint='curve'); d.line(q, fill=C(shirt), width=int(9.5 * u * k - 2 * lw), joint='curve'); ell(skin, sx * pts[-1][0], pts[-1][1], 5)
    if arms == 'wave': arm(-1, [(14, 55), (27, 43), (24, 32)]); arm(1, [(14, 55), (28, 62), (34, 78)])
    elif arms == 'down': arm(-1, [(14, 55), (24, 42), (22, 30)]); arm(1, [(14, 55), (24, 42), (22, 30)])
    elif arms == 'hips': arm(-1, [(14, 55), (29, 46), (16, 36)]); arm(1, [(14, 55), (29, 46), (16, 36)])
    poly(shirt, (-16, 60), (16, 60), (18, 32), (-18, 32))
    if arms == 'cross': q = P((-20, 54), (-15, 44), (13, 43)); d.line(q, fill=o, width=int(9 * u * k), joint='curve'); d.line(q, fill=C(shirt), width=int(9 * u * k - 2 * lw), joint='curve'); q = P((20, 54), (15, 46), (-12, 48)); d.line(q, fill=o, width=int(9 * u * k), joint='curve'); d.line(q, fill=C(shirt), width=int(9 * u * k - 2 * lw), joint='curve'); ell(skin, -13, 48, 4)
    if logo: t = text(logo, 'Arial Black', int(13 * u * k), '#ffffff', pad=1); d._image.alpha_composite(t, (int(x * k - t.width / 2), int((y - 51 * u) * k - t.height / 2 + 4 * k)))
    if style in ('long', 'bob'): ell(hair, 0, 77, 22 if style == 'bob' else 21, 20 if style == 'bob' else 22)
    if style == 'pony': ell(hair, 23, 74, 7, 13)
    ell(skin, 0, 77, 18.5)
    H = C(hair); bb = lambda r, dy=0: [(x - r * u) * k, (y - (77 + dy + r) * u) * k, (x + r * u) * k, (y - (77 + dy - r) * u) * k]
    if style == 'bald': d.chord(bb(19.4), 150, 196, fill=H, outline=o, width=lw); d.chord(bb(19.4), 344, 390, fill=H, outline=o, width=lw); d.arc(bb(12, 9), 220, 300, fill=o, width=lw)
    elif style == 'mop': poly(hair, (-20, 74), (-19, 90), (-8, 98), (8, 98), (19, 91), (20, 76), (14, 72), (9, 79), (3, 71), (-3, 78), (-8, 70), (-13, 77))
    else: d.chord(bb(20), 196 if style != 'short' else 190, 344 if style != 'short' else 350, fill=H, outline=o, width=lw)
    if style == 'long': [poly(hair, (sx * 20, 86), (sx * 15, 84), (sx * 17, 58), (sx * 24, 56)) for sx in (-1, 1)]
    ey = 74
    if style != 'mop': [d.ellipse([(x + (sx * 7 - 2) * u) * k, (y - (ey + 2.6) * u) * k, (x + (sx * 7 + 2) * u) * k, (y - (ey - 2.6) * u) * k], fill=o) for sx in (-1, 1)]
    if glasses: [ell(None, sx * 7.5, ey, 6, 5, w=max(2, k)) for sx in (-1, 1)]
    d.arc([(x - 7 * u) * k, (y - 71 * u) * k, (x + 7 * u) * k, (y - 61 * u) * k] if not frown else [(x - 6 * u) * k, (y - 65 * u) * k, (x + 6 * u) * k, (y - 59 * u) * k], 20 if not frown else 200, 160 if not frown else 340, fill=o, width=lw)
    if stache: poly(hair, (-9, 68), (0, 72), (9, 68), (5, 65), (0, 67), (-5, 65))
def bulldog(d, x, y, h, k, tongue=True):
    u = h / 60; C = lambda c: rgb(c) + (255,); o = C('#201810'); lw = max(2, int(1.7 * k)); E = lambda c, a, b, r, r2: d.ellipse([(x + (a - r) * u) * k, (y - (b + r2) * u) * k, (x + (a + r) * u) * k, (y - (b - r2) * u) * k], fill=C(c), outline=o, width=lw)
    for a in (-22, -10, 12, 24): E('#ffffff', a, 5, 6, 6)
    E('#c88848', 2, 22, 31, 16); E('#ffffff', -4, 16, 20, 9); E('#c88848', 33, 32, 4, 4)
    E('#c88848', -36, 47, 6, 7); E('#c88848', -10, 47, 6, 7); E('#ffffff', -23, 38, 19, 17); d.chord([(x - 42 * u) * k, (y - 55 * u) * k, (x - 23 * u) * k, (y - 30 * u) * k], 130, 300, fill=C('#c88848'), outline=o, width=lw)
    [d.ellipse([(x + (a - 2) * u) * k, (y - 45 * u) * k, (x + (a + 2) * u) * k, (y - 40 * u) * k], fill=o) for a in (-31, -15)]
    E('#ffffff', -31, 30, 9, 8); E('#ffffff', -15, 30, 9, 8); E('#301818', -23, 37, 5, 3.4)
    if tongue: E('#f06080', -23, 23, 4.5, 6.5)
    d.line([((x - 38 * u) * k, (y - 21 * u) * k), ((x - 8 * u) * k, (y - 21 * u) * k)], fill=C('#d02020'), width=int(4 * u * k))
def leaf(c, size=30, rot=0, v=None):
    k = 4; im = Image.new('RGBA', (size * k, size * k)); d = ImageDraw.Draw(im); s_ = size * k / 32; pts = [(16, 1), (19, 8), (25, 5), (23, 12), (31, 13), (25, 18), (27, 24), (19, 21), (17, 31), (15, 31), (13, 21), (5, 24), (7, 18), (1, 13), (9, 12), (7, 5), (13, 8)]
    d.polygon([(a * s_, b * s_) for a, b in pts], fill=rgb(c) + (255,)); v = v or hexs(shade(c, .75)); [d.line([(16 * s_, 24 * s_), (a * s_, b * s_)], fill=rgb(v) + (255,), width=k // 2 + 1) for a, b in ((16, 4), (24, 7), (8, 7), (28, 14), (4, 14))]
    return im.rotate(rot, resample=Image.BICUBIC).resize((size, size), Image.LANCZOS)
def fogged(w, h, seed, peek=0):
    n = (fbm(w, h, 90, 4, seed) - .5) * 26; y = np.linspace(0, 1, h)[:, None]; g = 214 - 14 * y + n; im = Image.fromarray(np.clip(np.stack([g - 3, g, g + 3], -1), 0, 255).astype(np.uint8)).convert('RGBA')
    if peek: q = Image.new('RGBA', im.size); d = ImageDraw.Draw(q); d.polygon([(w * a, h * b) for a, b in ((.1, 1), (.16, .6), (.24, .42), (.3, .44), (.35, .36), (.42, .4), (.47, .35), (.55, .42), (.62, .4), (.68, .47), (.76, .45), (.84, .66), (.9, 1))], fill=(150, 152, 158, peek)); im.alpha_composite(q.filter(ImageFilter.GaussianBlur(5)))
    q = Image.new('RGBA', im.size); d = ImageDraw.Draw(q); r = random.Random(seed)
    for _ in range(9): x = r.randrange(-10, w); t = r.randrange(int(h * .74), int(h * .9)); [d.polygon([(x, t + j * 14), (x - 9 - j * 5, t + 22 + j * 14), (x + 9 + j * 5, t + 22 + j * 14)], fill=(96, 108, 108, 120)) for j in range(4)]
    im.alpha_composite(q.filter(ImageFilter.GaussianBlur(2.2))); return im.convert('RGB')
@site
def hendersons():
    A = S + 'hendersons/'; k = 4
    bg = canvas(150, 150, '#fdf6e4')
    for x, y, c, z, r in ((12, 10, '#f0c890', 34, 20), (88, 2, '#f4d8a0', 28, -40), (54, 62, '#f0b898', 36, 100), (112, 84, '#f2cc98', 32, 60), (10, 104, '#f4dca8', 30, -80)): bg.alpha_composite(leaf(c, z, r), (x, y))
    gif(bg, A + 'bg_leaves.gif', colors=24, transparent=False)
    im = text('The Hendersons Online!', 'Arial Black', 46, '#000', gradient=('#ffd020', '#f07010', '#c01818'), outline='#401008', ow=2, shadow='#a08868', pad=8); w, h = im.size; a = np.asarray(im); o = np.zeros((h + 44, w, 4), np.uint8)
    for x in range(w): dy = int(round(22 - 20 * math.sin(math.pi * x / w) + 0)); o[dy:dy + h, x] = a[:, x]
    gif(Image.fromarray(o, 'RGBA'), A + 'title.gif', colors=40)
    FAM = dict(bob=dict(h=128, shirt='#2f7a3a', pants='#c8b078', hair='#8a5a30', style='bald', glasses=True, stache=True, arms='wave'), carol=dict(h=116, shirt='#e878a0', pants='#f8d0b0', skirt='#5868b8', hair='#c87838', style='bob', arms='hips'), tyler=dict(h=130, shirt='#282830', pants='#485878', hair='#50301c', style='mop', arms='cross', frown=True), megan=dict(h=92, shirt='#a868d0', pants='#6898d8', hair='#e0a850', style='pony', arms='wave'))
    im = canvas(520, 170, k=k); d = ImageDraw.Draw(im); d._image = im
    for n, x in (('bob', 62), ('carol', 168), ('megan', 262), ('tyler', 462)): f = dict(FAM[n]); h = f.pop('h'); person(d, x, 158, h, k, **f)
    bulldog(d, 362, 158, 62, k); gif(down(im, k), A + 'family.gif', colors=48)
    for n, f in FAM.items(): f = dict(f); h = f.pop('h'); im = canvas(110, 150, k=k); d = ImageDraw.Draw(im); d._image = im; person(d, 52, 145, h, k, **f); gif(down(im, k), A + f'p_{n}.gif', colors=32)
    im = canvas(110, 80, k=k); bulldog(ImageDraw.Draw(im), 62, 76, 62, k); gif(down(im, k), A + 'p_brett.gif', colors=32)
    # waving flag
    fr = []
    for f in range(6):
        W, H = 90, 54; o = canvas(W + 8, H + 14); px_ = o.load()
        for x in range(W):
            dy = int(round(6 + 4 * math.sin(x / 13 - f * math.pi / 3) * min(1, x / 30 + .2))); sh_ = 1 - .16 * math.cos(x / 13 - f * math.pi / 3)
            for y in range(H): star = x < 40 and y < 29; c = ((255, 255, 255) if (x % 7 == 3 and y % 7 == 3 or (x % 7 in (2, 4) and y % 7 == 3) or (x % 7 == 3 and y % 7 in (2, 4))) else (40, 56, 130)) if star else ((200, 32, 40) if (y * 13 // H) % 2 == 0 else (255, 255, 255)); px_[x + 5, y + dy] = tuple(min(255, int(v * sh_)) for v in c) + (255,)
        ImageDraw.Draw(o).rectangle((0, 2, 4, H + 13), fill=(160, 120, 60, 255)); fr.append(o)
    gif(fr, A + 'flag.gif', ms=110, colors=32)
    # turkey clip art
    im = canvas(120, 110, k=k); d = ImageDraw.Draw(im); o_ = (40, 20, 10, 255)
    for i in range(7): a_ = math.pi * (i + .5) / 7; cx, cy = 60 - math.cos(a_) * 38, 66 - math.sin(a_) * 40; q = Image.new('RGBA', im.size); dd = ImageDraw.Draw(q); dd.ellipse([(60 - 12) * k, (66 - 62) * k, (60 + 12) * k, (66 - 8) * k], fill=rgb(('#d04020', '#f09020', '#f0c830', '#a05020')[i % 4]) + (255,), outline=o_, width=2 * k); im.alpha_composite(q.rotate(90 - math.degrees(a_), center=(60 * k, 66 * k)))
    d = ImageDraw.Draw(im); d.ellipse([38 * k, 50 * k, 82 * k, 98 * k], fill=rgb('#8a5028') + (255,), outline=o_, width=2 * k); d.ellipse([46 * k, 26 * k, 74 * k, 56 * k], fill=rgb('#a06838') + (255,), outline=o_, width=2 * k); [d.ellipse([(x - 2) * k, 36 * k, (x + 2) * k, 42 * k], fill=o_) for x in (55, 65)]; d.polygon([(56 * k, 43 * k), (64 * k, 43 * k), (60 * k, 50 * k)], fill=(250, 180, 30, 255), outline=o_); d.ellipse([57 * k, 48 * k, 63 * k, 60 * k], fill=(210, 40, 30, 255)); [d.line([x * k, 97 * k, x * k, 106 * k, (x - 6) * k, 108 * k], fill=(230, 150, 20, 255), width=2 * k) for x in (53, 70)]; put(im, text('VOTE HAM', 'Arial Black', 8 * k, '#ffffff', pad=2), 'c', 70 * k); gif(down(im, k), A + 'turkey.gif', colors=40)
    # photos
    for n, i_, st, kw, dk in (('brett', 837, None, dict(cy=.2), {}), ('car', 1070, "07 12 '03", {}, {}), ('motel', 451, "07 14 '03", {}, {}), ('buffalo', 200, "07 15 '03", {}, {}), ('viewer', 687, "07 16 '03", {}, {}), ('swings', 820, None, {}, {}), ('dellsrock', 1043, "08 07 '04", {}, {}), ('canoe', 469, "08 08 '04", {}, {}), ('ferris', 639, "08 08 '04", {}, {}), ('deer', 1003, "08 09 '04", {}, {}), ('barn', 'k22', "07 13 '03", {}, {}), ('dock', 434, "08 07 '04", {}, {}), ('snow', 964, "12 20 '03", {}, {}), ('workshop', 284, None, {}, dict(dark=1.25)), ('leaves', 167, "11 06 '04", {}, {}), ('picnic', 1080, "07 24 '04", {}, {})):
        jpg(digicam(photo(i_, *((240, 320) if n == 'deer' else (320, 240)), **kw), st, grain=8, soft=.8, **dk), A + f'{n}.jpg', q=46)
    for j, (n, pk) in enumerate((('george', 0), ('tom', 0), ('teddy', 0), ('abe', 0), ('maybe', 34))): jpg(digicam(fogged(240, 180, 3 + j, pk), f"07 16 '03", grain=7), A + f'fog_{n}.jpg', q=44)
    # Brett's wardrobe (by Megan)
    def hat(n, w, h, f): im = canvas(w, h, k=4); d = ImageDraw.Draw(im); L_ = lambda c, *p: (d.polygon([(a * 4, b * 4) for a, b in p], fill=rgb(c) + (255,)), d.line([(a * 4, b * 4) for a, b in p + (p[0], p[1])], fill=(40, 20, 40, 255), width=8, joint='curve')); E_ = lambda c, a, b, r, r2=None: d.ellipse([(a - r) * 4, (b - (r2 or r)) * 4, (a + r) * 4, (b + (r2 or r)) * 4], fill=rgb(c) + (255,), outline=(40, 20, 40, 255), width=8); f(L_, E_, d); gif(down(im, 4), A + f'hat_{n}.gif', colors=32)
    hat('party', 70, 90, lambda L_, E_, d: (L_('#ff70b0', (35, 12), (60, 84), (10, 84)), [E_(c, a, b, 4) for c, a, b in (('#ffe040', 34, 40), ('#60d0ff', 26, 62), ('#80e060', 44, 66), ('#ffe040', 34, 76))], E_('#ffe040', 35, 10, 8)))
    hat('cowboy', 130, 64, lambda L_, E_, d: (E_('#a8703c', 65, 48, 60, 12), L_('#b87c44', (36, 46), (40, 12), (54, 6), (65, 13), (76, 6), (90, 12), (94, 46)), L_('#502810', (37, 38), (93, 38), (94, 46), (36, 46))))
    hat('viking', 130, 76, lambda L_, E_, d: (L_('#f8f0d8', (28, 44), (10, 30), (6, 6), (20, 22), (36, 30)), L_('#f8f0d8', (102, 44), (120, 30), (124, 6), (110, 22), (94, 30)), E_('#a8b0b8', 65, 44, 38, 28), L_('#d8a838', (22, 48), (108, 48), (108, 64), (22, 64)), [E_('#fff0a0', x, 56, 4) for x in (34, 54, 76, 96)]))
    hat('wizard', 110, 116, lambda L_, E_, d: (E_('#4838a0', 55, 100, 52, 12), L_('#5848b8', (60, 4), (84, 98), (26, 98)), [E_('#ffe060', a, b, 5) for a, b in ((56, 40), (44, 70), (66, 80))], E_('#f0f0ff', 62, 60, 7)))
    hat('crown', 100, 56, lambda L_, E_, d: (L_('#ffd028', (8, 50), (4, 12), (26, 30), (50, 4), (74, 30), (96, 12), (92, 50)), [E_(c, a, 40, 5) for c, a in (('#e03048', 24), ('#3080f0', 50), ('#30b050', 76))]))
    hat('shades', 120, 40, lambda L_, E_, d: (L_('#181820', (4, 6), (116, 6), (114, 16), (6, 16)), E_('#181820', 32, 20, 24, 15), E_('#181820', 88, 20, 24, 15), [d.line([(a * 4, 14 * 4), ((a + 10) * 4, 26 * 4)], fill=(120, 130, 160, 255), width=10) for a in (22, 78)]))
    hat('bow', 90, 50, lambda L_, E_, d: (L_('#e83070', (45, 25), (6, 6), (6, 44)), L_('#e83070', (45, 25), (84, 6), (84, 44)), E_('#ff70a8', 45, 25, 10)))
    hat('stache', 100, 36, lambda L_, E_, d: (L_('#6a4020', (50, 10), (66, 4), (84, 14), (96, 10), (86, 28), (62, 28), (50, 20), (38, 28), (14, 28), (4, 10), (16, 14), (34, 4)),))
    hat('flower', 54, 54, lambda L_, E_, d: ([E_('#ffffff', 27 + 15 * math.cos(a), 27 + 15 * math.sin(a), 10) for a in np.arange(0, 6.2, 1.0472)], E_('#ffd028', 27, 27, 9)))
    hat('cape', 150, 110, lambda L_, E_, d: L_('#d02838', (50, 6), (100, 6), (144, 100), (118, 92), (96, 104), (74, 92), (50, 104), (28, 92), (6, 100)))
    # Megan's own graphics
    glitter("megan's page", 'Comic Sans MS Bold', 40, ['#8040c0', '#c070f0', '#60a0f0'], A + 'm_title.gif', outline='#ffffff', ow=2, shadow='#c8b0e8', pad=8, seed=5)
    L = layers(); gif(dressed(L, hair='pigtails', top='stripe', bottom='flares', shoes='chucks', eyes='blue'), A + 'm_doll3.gif', colors=40)
    b = np.asarray(L['base0']).copy(); m1 = Image.fromarray(b, 'RGBA'); d = ImageDraw.Draw(m1); CXX = m1.width // 2; d.ellipse((CXX - 20, 2, CXX + 20, 30), fill=(200, 140, 60, 255)); d.rectangle((CXX - 14, 22, CXX + 14, 44), fill=(255, 220, 192, 255)); [d.rectangle((CXX + a, 30, CXX + a + 3, 33), fill=(20, 20, 20, 255)) for a in (-9, 5)]; d.line((CXX - 5, 40, CXX + 5, 39), fill=(200, 40, 60, 255)); d.rectangle((CXX - 14, 54, CXX + 14, 92), fill=(120, 80, 200, 255)); d.rectangle((CXX - 14, 92, CXX + 14, 130), fill=(60, 90, 160, 255)); gif(m1, A + 'm_doll1.gif', colors=16)
    gif(dressed(L, hair='bob', top='stripe', bottom='flares', eyes='blue'), A + 'm_doll2.gif', colors=40)
    blinkie('i love my dog (brett)', A + 'm_b1.gif', '#f4ecff', '#8040c0', '#c090f0', '#ffffff', icon='heart', ic='#f06090'); blinkie('proud 2 b organized', A + 'm_b2.gif', '#e8f4ff', '#3060b0', '#80b0f0', '#ffffff', icon='star', ic='#f0b020'); blinkie('my dad made me do it', A + 'm_b3.gif', '#fff4e0', '#a06010', '#f0b050', '#ffffff', icon='note', ic='#a06010')
    b = canvas(40, 40, '#f8f4ff'); d = ImageDraw.Draw(b); [d.ellipse((x - 3, y - 3, x + 3, y + 3), fill=(232, 220, 250, 255)) for x, y in ((10, 10), (30, 30))]; gif(b, A + 'm_bg.gif', colors=6, transparent=False)
    # Henderson Insurance + holly strip + letterhead
    b = canvas(220, 54, '#ffffff'); d = ImageDraw.Draw(b); d.rectangle((0, 0, 219, 53), outline=rgb('#204878') + (255,), width=2); put(b, text('HENDERSON INSURANCE', 'Arial Black', 13, '#204878', pad=1), 'c', 9); put(b, text('"Somebody has to think about it."', 'Times New Roman Italic', 14, '#802020', pad=1), 'c', 29); gif(b, A + 'ins.gif', colors=12, transparent=False)
    b = canvas(96, 30); [b.alpha_composite(im_, (x, y)) for im_, x, y in ((leaf('#1f7a34', 26, 70, '#8ac890'), 6, 2), (leaf('#2a8a40', 26, -70, '#8ac890'), 34, 2), (leaf('#1f7a34', 26, 70, '#8ac890'), 62, 2))]; d = ImageDraw.Draw(b); [d.ellipse((x, y, x + 7, y + 7), fill=(208, 32, 40, 255), outline=(120, 10, 20, 255)) for x, y in ((28, 8), (33, 16), (58, 10), (88, 12), (1, 12))]; gif(b, A + 'holly.gif', colors=20)

if __name__ == '__main__':
    for n in (sys.argv[1:] or SITES): SITES[n](); print(n, sum(os.path.getsize(f) for f in glob.glob(os.path.join(ROOT, S, n, '*'))) // 1024, 'KB', len(glob.glob(os.path.join(ROOT, S, n, '*'))), 'files')
