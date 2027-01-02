"""Images for the ent pack: winner, umbrella, synergex, stickyfloor, quizgoblin, gavelhut, courier, critter.
   python3 tools/assets/site_ent.py [site ...]      (no arguments = everything)"""
import sys
from lib import *
S = 'assets/sites/'
SITES = {}
def site(f): SITES[f.__name__] = f; return f
K = 4
class V:
    """Little vector canvas: coordinates in final pixels, drawn 4x and shrunk."""
    def __init__(s, w, h, bg=None, k=K): s.k = k; s.im = canvas(w, h, bg, k=k); s.d = ImageDraw.Draw(s.im); s.w, s.h = w, h
    def _p(s, p): return [(x * s.k, y * s.k) for x, y in p]
    def c(s, c): return None if c is None else (rgb(c) + (255,) if isinstance(c, str) else c)
    def poly(s, p, f, o=None, w=1): s.d.polygon(s._p(p), fill=s.c(f)); o and s.d.line(s._p(list(p) + [p[0], p[1]]), fill=s.c(o), width=int(w * s.k), joint='curve'); return s
    def ell(s, x0, y0, x1, y1, f=None, o=None, w=1): s.d.ellipse([v * s.k for v in (x0, y0, x1, y1)], fill=s.c(f), outline=s.c(o), width=int(w * s.k)); return s
    def rect(s, x0, y0, x1, y1, f=None, o=None, w=1, r=0): s.d.rounded_rectangle([v * s.k for v in (x0, y0, x1, y1)], radius=r * s.k, fill=s.c(f), outline=s.c(o), width=int(w * s.k)); return s
    def line(s, p, f, w=1): s.d.line(s._p(p), fill=s.c(f), width=int(w * s.k), joint='curve'); [s.d.ellipse([(x - w / 2) * s.k, (y - w / 2) * s.k, (x + w / 2) * s.k, (y + w / 2) * s.k], fill=s.c(f)) for x, y in (p[0], p[-1])]; return s
    def arc(s, x0, y0, x1, y1, a, b, f, w=1): s.d.arc([v * s.k for v in (x0, y0, x1, y1)], a, b, fill=s.c(f), width=int(w * s.k)); return s
    def pie(s, x0, y0, x1, y1, a, b, f, o=None, w=1): s.d.pieslice([v * s.k for v in (x0, y0, x1, y1)], a, b, fill=s.c(f), outline=s.c(o), width=int(w * s.k)); return s
    def t(s, x, y, t, fn='Arial Bold', size=12, c='#000', anchor='mm', rot=0):
        f = font(fn, int(size * s.k))
        if rot:
            l = Image.new('RGBA', s.im.size, (0, 0, 0, 0)); ImageDraw.Draw(l).text((x * s.k, y * s.k), t, font=f, fill=s.c(c), anchor=anchor); s.im.alpha_composite(l.rotate(rot, center=(x * s.k, y * s.k), resample=Image.BICUBIC))
        else: s.d.text((x * s.k, y * s.k), t, font=f, fill=s.c(c), anchor=anchor)
        return s
    def out(s): return down(s.im, s.k)
def burst(w, h, n, col, line=None, inner=.78, rot=0):
    v = V(w, h); p = []
    for i in range(n * 2): a = math.pi * i / n + rot; r = (.49 if i % 2 == 0 else .49 * inner); p.append((w / 2 + math.cos(a) * w * r, h / 2 + math.sin(a) * h * r))
    v.poly(p, col, line, 2); return v

# ── WINNER!!! ────────────────────────────────────────────────────────────────
@site
def winner():
    D = S + 'winner/'
    fr = []
    for i in range(4):
        im = canvas(600, 110, ['#ff0000', '#ffff00', '#0000ff', '#ffff00'][i]); d = ImageDraw.Draw(im)
        for a in range(0, 24, 2): x = 300; d.polygon([(x, 55), (x + 700 * math.cos((a + i * .5) * math.pi / 12), 55 + 700 * math.sin((a + i * .5) * math.pi / 12)), (x + 700 * math.cos((a + 1 + i * .5) * math.pi / 12), 55 + 700 * math.sin((a + 1 + i * .5) * math.pi / 12))], fill=rgb(['#ffcc00', '#ff6600', '#00ccff', '#ff0000'][i]) + (255,))
        t = text('WINNER!!!', 'Impact', 92, ['#ffffff', '#ff0000', '#ffff00', '#ffffff'][i], outline='#000000', ow=4); put(im, t, 'c', 'c'); fr.append(im)
    gif(fr, D + 'head.gif', ms=220, colors=32, transparent=False)
    fr = []
    for i in range(2):
        v = V(60, 60); v.rect(12, 42, 48, 52, '#444', '#000', 1); v.pie(14, 14, 46, 72, 180, 360, '#ff2020' if i else '#aa0000', '#000', 1)
        if i: [v.line([(30 + math.cos(a) * 20, 34 + math.sin(a) * 20), (30 + math.cos(a) * 29, 34 + math.sin(a) * 29)], '#ffee00', 2.5) for a in np.linspace(math.pi * 1.05, math.pi * 1.95, 6)]
        v.ell(22, 22, 28, 34, '#ffaaaa'); fr.append(v.out())
    gif(fr, D + 'siren.gif', ms=260, colors=24)
    fr = []
    for i in range(3): v = V(60, 40); x = i * 5; v.poly([(2 + x, 14), (24 + x, 14), (24 + x, 4), (46 + x, 20), (24 + x, 36), (24 + x, 26), (2 + x, 26)], '#00dd00', '#004400', 2); fr.append(v.out())
    gif(fr, D + 'arrow.gif', ms=130, colors=16)
    gif([ImageOps.mirror(f) for f in fr], D + 'arrowl.gif', ms=130, colors=16)
    # prizes
    v = V(130, 110); v.rect(5, 12, 125, 84, '#222', '#000', 2, 3); v.rect(12, 18, 118, 76, '#3070d0'); v.poly([(12, 76), (50, 40), (78, 76)], '#60a040'); v.poly([(52, 76), (88, 48), (118, 76)], '#407030'); v.ell(88, 24, 104, 40, '#ffee60'); v.rect(52, 84, 78, 92, '#333'); v.rect(36, 92, 94, 98, '#222'); gif(v.out(), D + 'tv.gif', colors=32)
    v = V(130, 110); v.rect(8, 24, 122, 92, '#f4e4b8', '#8a6a20', 2); v.line([(8, 24), (65, 64), (122, 24)], '#8a6a20', 2); v.ell(50, 50, 80, 80, '#c02020', '#701010', 1.5); v.t(65, 65, '?', 'Georgia Bold', 24, '#ffe0a0'); gif(v.out(), D + 'env.gif', colors=32)
    v = V(130, 110); v.rect(6, 10, 124, 98, '#60c0f0', '#004080', 2); v.ell(20, 18, 44, 42, '#ffe040'); v.poly([(6, 70), (124, 70), (124, 98), (6, 98)], '#f0d890'); v.line([(88, 74), (82, 52), (86, 34)], '#7a5020', 5); [v.line([(86, 34), (86 + 26 * math.cos(a), 34 + 20 * math.sin(a))], '#208030', 5) for a in (-2.6, -2.0, -1.0, -.4, .2, 2.9)]; v.ell(30, 76, 62, 88, '#e04040', '#801010', 1); gif(v.out(), D + 'beach.gif', colors=32)
    # frog
    v = V(70, 56); v.ell(6, 18, 64, 54, '#38a838', '#104010', 2); v.ell(12, 4, 32, 24, '#50c850', '#104010', 2); v.ell(38, 4, 58, 24, '#50c850', '#104010', 2); v.ell(18, 9, 27, 18, '#fff', '#000', 1); v.ell(43, 9, 52, 18, '#fff', '#000', 1); v.ell(21, 11, 25, 16, '#000'); v.ell(46, 11, 50, 16, '#000'); v.arc(16, 20, 54, 44, 20, 160, '#104010', 2); gif(v.out(), D + 'frog.gif', colors=24)
    # wheel
    labs = ['CAR', 'NOTHING', 'BOAT', 'SO CLOSE', 'CASH', 'SPIN AGAIN', 'TERRY', 'HAM']; cs = ['#e02020', '#f0f0f0', '#2060e0', '#ffe020', '#20a020', '#f08000', '#a020c0', '#ff80c0']
    v = V(260, 260)
    for i in range(8):
        v.pie(5, 5, 255, 255, i * 45 - 90, i * 45 - 45, cs[i], '#000', 2)
    for i in range(8):
        a = i * 45 + 22.5; x, y = 130 + 84 * math.sin(math.radians(a)), 130 - 84 * math.cos(math.radians(a)); v.t(x, y, labs[i], 'Arial Black', 13, '#000' if cs[i] in ('#f0f0f0', '#ffe020', '#ff80c0') else '#fff', rot=90 - a)
    v.ell(112, 112, 148, 148, '#ffd000', '#000', 2); gif(v.out(), D + 'wheel.gif', colors=40)
    # certificate seal + corner
    v = burst(110, 110, 20, '#d8a820', '#8a6000', .88); v.ell(16, 16, 94, 94, '#f4cc50', '#a07010', 2); v.t(55, 42, 'OFFICIAL', 'Georgia Bold', 11, '#704800'); v.t(55, 57, 'WINNER', 'Georgia Bold', 15, '#704800'); v.t(55, 72, 'EST. 2001', 'Georgia Bold', 9, '#704800'); gif(v.out(), D + 'seal.gif', colors=32)
    t = V(24, 24, '#f8f0d0'); t.rect(2, 2, 22, 22, None, '#b89030', 1.5); t.ell(7, 7, 17, 17, None, '#b89030', 1.5); t.ell(10, 10, 14, 14, '#b89030'); gif(t.out(), D + 'certborder.gif', colors=12, transparent=False)
    # pop-ups
    v = V(64, 64); v.ell(4, 4, 60, 60, '#fff', '#c00000', 4); v.line([(32, 32), (32, 13)], '#000', 3); v.line([(32, 32), (45, 38)], '#000', 3); v.ell(29, 29, 35, 35, '#c00000'); gif(v.out(), D + 'clock.gif', colors=16)
    for n, sq in (('ham', 0), ('ham2', 1)):
        v = V(110, 80); v.ell(4, 10 + sq * 14, 84, 74, '#e07080', '#702030', 2.5); v.ell(16, 20 + sq * 12, 62, 60, '#f4a0a8'); v.ell(30, 32 + sq * 8, 46, 46 + sq * 4, '#fff4e8', '#c89080', 1.5); v.line([(80, 42), (102, 42)], '#fff4e0', 9); v.ell(95, 33, 107, 43, '#fff4e0', '#b0a080', 1); v.ell(95, 41, 107, 51, '#fff4e0', '#b0a080', 1); v.line([(24, 20 + sq * 12), (36, 12 + sq * 14)], '#a03040', 2); v.line([(44, 17 + sq * 13), (58, 14 + sq * 13)], '#a03040', 2)
        if sq: v.line([(34, 30), (42, 36)], '#000', 2); v.line([(42, 30), (34, 36)], '#000', 2); v.line([(54, 30), (62, 36)], '#000', 2); v.line([(62, 30), (54, 36)], '#000', 2)
        else: v.ell(52, 26, 62, 38, '#fff', '#000', 1); v.ell(56, 30, 61, 36, '#000')
        gif(v.out(), D + n + '.gif', colors=32)
    v = V(150, 120, '#ff69b4'); v.rect(18, 30, 132, 100, '#d8d8e0', '#404050', 2.5, 12); v.rect(34, 22, 62, 40, '#222', None, 1, 2); v.rect(78, 22, 116, 40, '#222', None, 1, 2); v.rect(38, 8, 58, 32, '#d8a050', '#7a4a10', 1.5, 5); v.rect(82, 8, 112, 32, '#d8a050', '#7a4a10', 1.5, 5); v.ell(60, 50, 96, 86, '#202028', '#000', 2); v.ell(67, 57, 89, 79, '#3050a0'); v.ell(71, 60, 78, 67, '#c0e0ff'); v.ell(112, 52, 120, 60, '#ff0000'); gif(v.out(), D + 'toastcam.gif', colors=40, transparent=False)
    v = V(56, 34); v.poly([(4, 17), (12, 6), (30, 5), (42, 14), (52, 5), (50, 17), (52, 29), (42, 20), (30, 29), (12, 28)], '#60a0a8', '#203840', 1.5); v.ell(12, 11, 18, 17, '#fff', '#000', 1); v.ell(14, 13, 17, 16, '#000'); v.line([(24, 9), (22, 17), (24, 25)], '#305860', 1.5); gif(v.out(), D + 'trout.gif', colors=20)
    fr = []
    for i in range(4):
        v = V(60, 90, '#ffffff'); dx = [-5, 0, 5, 0][i]; B = '#111'
        v.ell(24 + dx, 4, 38 + dx, 20, B); v.poly([(22 + dx, 22), (40 + dx, 22), (37, 54), (24, 54)], B)
        arms = [((22, 24), (8, 14), (4, 2)), ((22, 24), (8, 32), (14, 44)), ((22, 24), (6, 30), (2, 18)), ((22, 24), (10, 34), (20, 42))][i]; v.line([(x + dx, y) for x, y in arms], B, 5)
        arms = [((40, 24), (54, 34), (46, 44)), ((40, 24), (54, 16), (56, 2)), ((40, 24), (54, 18), (50, 4)), ((40, 24), (56, 32), (54, 46))][i]; v.line([(x + dx, y) for x, y in arms], B, 5)
        legs = [((26, 52), (16, 68), (20, 87)), ((26, 52), (24, 70), (16, 87)), ((26, 52), (24, 70), (22, 87)), ((26, 52), (12, 62), (18, 76))][i]; v.line(legs, B, 7)
        legs = [((35, 52), (38, 70), (38, 87)), ((35, 52), (44, 68), (42, 87)), ((35, 52), (50, 64), (44, 80)), ((35, 52), (38, 70), (42, 87))][i]; v.line(legs, B, 7); fr.append(v.out())
    gif(fr, D + 'dance.gif', ms=170, colors=6, transparent=False)
    v = V(70, 60); v.poly([(35, 8), (66, 22), (35, 36), (4, 22)], '#101030', '#000', 1.5); v.poly([(16, 28), (16, 44), (35, 52), (54, 44), (54, 28), (35, 37)], '#202050', '#000', 1.5); v.line([(35, 22), (60, 28), (60, 46)], '#e0b020', 2); v.ell(57, 44, 63, 54, '#e0b020'); gif(v.out(), D + 'cap.gif', colors=16)
    b = canvas(40, 40, '#ffff00'); d = ImageDraw.Draw(b); [d.polygon([(x, 0), (x + 10, 0), (x - 30, 40), (x - 40, 40)], fill=(255, 220, 0, 255)) for x in range(0, 100, 20)]; gif(b, D + 'bgstripe.gif', colors=4, transparent=False)

# ── e-Umbrella.com ───────────────────────────────────────────────────────────
def umb(v, cx, cy, r, col, dk, handle='#443322', tilt=0, closed=False, hook=True):
    """an umbrella; (cx,cy) = top of canopy centre, r = radius"""
    if closed:
        v.line([(cx, cy - 6), (cx, cy + r * 1.9)], handle, max(1.6, r * .07)); v.poly([(cx, cy), (cx + r * .2, cy + r * .9), (cx + r * .14, cy + r * 1.25), (cx - r * .14, cy + r * 1.25), (cx - r * .2, cy + r * .9)], col, '#222222', 1); v.line([(cx - r * .07, cy + r * .3), (cx - r * .06, cy + r * 1.2)], dk, 1.2); v.arc(cx - r * .34, cy + r * 1.7, cx, cy + r * 2.05, 0, 180, handle, max(1.6, r * .09)); return v
    v.line([(cx, cy - r * .12), (cx, cy + r * 1.55)], handle, max(1.5, r * .06))
    if hook: v.arc(cx - r * .36, cy + r * 1.38, cx, cy + r * 1.74, 0, 180, handle, max(1.5, r * .08))
    v.pie(cx - r, cy, cx + r, cy + r * 1.7, 180, 360, col, '#222222', 1.2)
    v.pie(cx - r * .36, cy, cx + r * .36, cy + r * 1.7, 180, 360, dk)
    for i in range(5): x = cx - r + i * r * .4; v.pie(x, cy + r * .74, x + r * .4, cy + r * .96, 180, 360, '#ffffff00' if 0 else (255, 255, 255, 255) if v.bgw else (0, 0, 0, 0))
    return v
@site
def umbrella():
    D = S + 'umbrella/'; TE, OR, LI, NV = '#009999', '#ff9900', '#99cc00', '#003366'
    def VV(w, h, bg=None): v = V(w, h, bg); v.bgw = bg == '#ffffff'; return v
    # logo
    v = VV(300, 62, '#ffffff'); umb(v, 30, 8, 26, OR, '#ffcc66'); v.arc(-40, 20, 300, 110, 200, 330, LI, 3); v.t(62, 32, 'e-', 'Trebuchet MS Bold', 34, OR, 'lm'); v.t(93, 32, 'Umbrella', 'Trebuchet MS Bold', 34, TE, 'lm'); v.t(244, 38, '.com', 'Trebuchet MS', 18, '#666666', 'lm'); v.t(150, 55, 'the future of staying dry', 'Verdana', 9, '#888888', 'lm'); gif(v.out(), D + 'logo.gif', colors=48, transparent=False)
    for n, t in (('home', 'home'), ('about', 'our vision'), ('shop', 'shop'), ('my', 'myUmbrella'), ('press', 'press'), ('careers', 'careers'), ('community', 'community'), ('investors', 'investors')):
        for st in (0, 1):
            v = V(86, 24, '#ffffff'); v.rect(1, 2, 84, 40, OR if st else TE, None, 1, 9); v.rect(4, 4, 80, 9, '#ffcc77' if st else '#55c4c4', None, 1, 3); v.t(43, 14, t, 'Verdana Bold', 9.5, '#ffffff'); gif(v.out(), D + f'tab_{n}{"_on" if st else ""}.gif', colors=24, transparent=False)
    # hero: photo duotone + type
    p = ImageOps.grayscale(photo(797, 740, 190, .5, .42)); p = ImageOps.colorize(p, '#002244', '#d8fff4', '#0a8f96').convert('RGBA'); v = V(740, 190); v.ell(-160, -240, 360, 330, (0, 51, 102, 150)); v.ell(540, 60, 900, 420, (255, 153, 0, 190)); p.alpha_composite(v.out()); put(p, text('rain happens.', 'Trebuchet MS Bold', 36, '#ffffff'), 24, 46); put(p, text('to other people.', 'Trebuchet MS', 26, '#ffcc66'), 26, 92); put(p, text('the world\'s first end-to-end dryness solution', 'Verdana', 11, '#ffffff'), 28, 134); jpg(p, D + 'hero.jpg', 62)
    # OPEN sign
    for on in (1, 0):
        fr = []
        for f in range(2 if on else 1):
            c = ('#ff3050' if f == 0 else '#ff6078') if on else '#3a2a30'; b = ('#40b0ff' if f == 0 else '#70c8ff') if on else '#26303a'
            m = V(150, 74, '#101014'); m.rect(7, 7, 143, 67, None, b, 3.5, 14); m.t(75, 37, 'OPEN', 'Arial Black', 32, c); im = m.out()
            if on: g = im.filter(ImageFilter.GaussianBlur(5)); im = ImageChops.add(im.convert('RGB'), g.convert('RGB')).convert('RGBA')
            d = ImageDraw.Draw(im); d.line([(40, 0), (40, 6)], fill=(90, 90, 90, 255)); d.line([(110, 0), (110, 6)], fill=(90, 90, 90, 255)); fr.append(im)
        gif(fr, D + ('open.gif' if on else 'closed.gif'), ms=[1400, 120] if on else 100, colors=40, transparent=False)
    # mascot: Puddles the raincloud
    for n, sad in (('puddles', 0), ('puddles_sad', 1)):
        v = V(130, 120)
        for x0, y0, x1, y1 in ((12, 34, 62, 80), (40, 12, 94, 70), (70, 30, 120, 80), (26, 44, 106, 88)): v.ell(x0 - 2, y0 - 2, x1 + 2, y1 + 2, '#224466')
        for x0, y0, x1, y1 in ((12, 34, 62, 80), (40, 12, 94, 70), (70, 30, 120, 80), (26, 44, 106, 88)): v.ell(x0, y0, x1, y1, '#9cc4e4' if sad else '#bfe4fa')
        v.ell(44, 38, 62, 60, '#ffffff', '#224466', 1.5); v.ell(70, 38, 88, 60, '#ffffff', '#224466', 1.5); dy = 6 if sad else 0; v.ell(50, 44 + dy, 58, 54 + dy, '#112233'); v.ell(74, 44 + dy, 82, 54 + dy, '#112233')
        if sad: v.arc(54, 70, 78, 86, 190, 350, '#224466', 2.5); v.line([(44, 36), (58, 32)], '#224466', 2); v.line([(74, 32), (88, 36)], '#224466', 2)
        else: v.pie(52, 54, 80, 80, 10, 170, '#cc3355', '#224466', 1.5)
        for x, y in ((36, 96), (56, 104), (76, 98), (96, 106)): v.poly([(x, y - 8), (x + 4, y + 2), (x - 4, y + 2)], '#3388cc'); v.ell(x - 4.5, y - 2, x + 4.5, y + 7, '#3388cc')
        gif(v.out(), D + n + '.gif', colors=32)
    # products
    def prod(n, f, bg='#ffffff'): v = VV(120, 110, bg); f(v); gif(v.out(), D + 'p_' + n + '.gif', colors=40, transparent=False)
    prod('classic', lambda v: umb(v, 60, 12, 44, '#cc2233', '#e85566'))
    prod('wireless', lambda v: (umb(v, 60, 20, 40, TE, '#55c4c4'), v.line([(60, 16), (60, 4)], '#333333', 2), v.arc(46, -4, 74, 16, 200, 340, OR, 2), v.arc(38, -10, 82, 22, 205, 335, OR, 2), v.rect(63, 62, 84, 80, '#333333', '#000000', 1, 2), v.rect(66, 65, 81, 73, LI)))
    prod('mini', lambda v: (umb(v, 60, 34, 20, '#8844aa', '#bb88dd'), v.line([(20, 86), (100, 86)], '#999999', 1), v.t(60, 94, 'actual size*', 'Verdana', 8, '#666666')))
    prod('family', lambda v: (umb(v, 60, 20, 56, '#336699', '#6699cc', hook=False), [v.ell(x - 5, 66, x + 5, 76, '#eebb99', '#333333', .8) for x in (26, 42, 78, 94)], [v.poly([(x - 7, 100), (x - 5, 77), (x + 5, 77), (x + 7, 100)], c) for x, c in ((26, OR), (42, LI), (78, TE), (94, '#cc2233'))]))
    prod('stand', lambda v: (v.rect(36, 52, 84, 100, '#999999', '#333333', 1.5, 4), v.ell(36, 46, 84, 58, '#444444', '#333333', 1), umb(v, 52, 10, 30, OR, '#ffcc66', closed=True), v.rect(36, 56, 84, 100, '#aaaaaa', '#333333', 1.5, 2), v.ell(54, 72, 66, 84, '#00cc33', '#333333', 1), v.t(60, 92, 'USB', 'Arial Bold', 7, '#333333')))
    prod('indoor', lambda v: (v.rect(6, 8, 114, 104, '#f4ecd8', '#aa9966', 1), v.line([(6, 86), (114, 86)], '#aa9966', 1), umb(v, 60, 20, 34, LI, '#ccee66')))
    prod('dog', lambda v: (umb(v, 62, 14, 34, '#ff6688', '#ffaabb', hook=False), v.rect(36, 70, 84, 88, '#aa7744', '#553311', 1.2, 8), v.ell(76, 56, 98, 78, '#aa7744', '#553311', 1.2), v.ell(88, 62, 91, 65, '#000000'), v.ell(95, 66, 100, 71, '#000000'), [v.line([(x, 86), (x, 100)], '#aa7744', 5) for x in (42, 50, 70, 78)], v.line([(37, 74), (26, 62)], '#aa7744', 4)))
    prod('shirt', lambda v: (v.poly([(36, 20), (48, 16), (60, 22), (72, 16), (84, 20), (104, 40), (92, 52), (84, 46), (84, 100), (36, 100), (36, 46), (28, 52), (16, 40)], '#222222', '#000000', 1), v.t(60, 54, 'GOT DRY?', 'Arial Black', 8.5, '#ffffff'), v.t(60, 66, 'e-umbrella.com', 'Arial', 6, OR)))
    prod('mug', lambda v: (v.rect(30, 30, 80, 92, '#ffffff', '#555555', 1.5, 3), v.arc(70, 42, 100, 78, -90, 90, '#555555', 5), v.t(55, 52, 'I SURVIVED', 'Arial Bold', 7, TE), v.t(55, 62, 'THE SOFT', 'Arial Bold', 7, TE), v.t(55, 72, 'LAUNCH', 'Arial Bold', 7, TE)))
    # team: faces behind umbrellas
    for i, (c, e, s) in enumerate(((OR, '#ffcc66', '#223355'), ('#cc2233', '#ee6677', '#444444'), (LI, '#ccee66', '#553377'), (TE, '#55c4c4', '#333333'), ('#8844aa', '#bb88dd', '#884422'), ('#336699', '#77aadd', '#666666'))):
        v = V(84, 92, '#e8f4f4'); v.bgw = False; v.ell(10, 56, 74, 140, s); v.poly([(36, 58), (48, 58), (42, 76)], '#ffffff'); v.ell(20, 8, 64, 62, c, '#222222', 1)
        for a in range(0, 360, 45): v.pie(20, 8, 64, 62, a, a + 22.5, e)
        v.ell(40, 33, 44, 37, '#222222'); v.ell(20, 8, 64, 62, None, '#222222', 1.2); gif(v.out(), D + f'team{i + 1}.gif', colors=24, transparent=False)
    # foosball
    v = V(240, 130, '#ffffff'); v.poly([(30, 40), (210, 40), (232, 86), (8, 86)], '#2a8a3a', '#5a3a1a', 5); v.rect(8, 86, 232, 104, '#7a4a20', '#3a2210', 1); v.line([(20, 104), (14, 128)], '#3a2210', 6); v.line([(220, 104), (226, 128)], '#3a2210', 6)
    for i, x in enumerate((48, 84, 120, 156, 192)):
        v.line([(x - (120 - x) * -.05, 34), (x + (x - 120) * .16, 96)], '#cccccc', 2.5); v.rect(x + (x - 120) * .16 - 3, 94, x + (x - 120) * .16 + 3, 108, '#222222')
        for y in (50, 64, 78): xx = x + (x - 120) * .16 * (y - 34) / 62; v.ell(xx - 3, y - 9, xx + 3, y - 3, '#eebb99'); v.rect(xx - 3.5, y - 3, xx + 3.5, y + 5, OR if i % 2 else '#3366cc')
    v.ell(112, 66, 117, 71, '#ffffff', '#000000', .6); gif(v.out(), D + 'foosball.gif', colors=40, transparent=False)
    # share price
    v = V(460, 200, '#ffffff'); v.rect(40, 10, 450, 170, '#f4fafa', '#999999', 1)
    for i in range(5): y = 170 - i * 32; v.line([(40, y), (450, y)], '#ccdddd', .6); v.t(36, y, str(i * 30), 'Verdana', 8, '#666666', 'rm')
    pts = [22, 114, 118, 96, 71, 40, 33, 28, 19, 12, 9, 6.5, 4, 2.2, 1.4, .8, .4, .2, .11, .06, .03, .03, .03]; n = len(pts); P = [(40 + 410 * i / (n + 14), 170 - p * 32 / 30) for i, p in enumerate(pts)]; P.append((450, 170 - .03)); v.line(P, '#cc2233', 2)
    for i, t in enumerate(("Feb '00", "Jul '00", "Jan '01", "Jun '01", '', '')): t and v.t(44 + i * 68, 182, t, 'Verdana', 8, '#666666', 'lm')
    v.t(300, 150, 'DRYY  $0.03', 'Verdana Bold', 11, '#cc2233', 'lm'); gif(v.out(), D + 'stock.gif', colors=32, transparent=False)
    for i, (a, b) in enumerate((('WEBBIE', 'NOMINEE'), ('TOP 500', 'DOT-COM'), ('BEST USE', 'OF BLUE'))): v = burst(74, 74, 16, [OR, TE, LI][i], None, .9); v.ell(10, 10, 64, 64, '#ffffff'); v.t(37, 30, a, 'Arial Bold', 9, '#333333'); v.t(37, 42, b, 'Arial Bold', 8, '#333333'); v.t(37, 53, '1999', 'Arial', 7.5, '#666666'); gif(v.out(), D + f'award{i + 1}.gif', colors=20)
    jpg(digicam(photo(625, 260, 170, .5, .5), sat=.8, soft=.8, grain=9, dark=.95, stamp="9 28 '01"), D + 'office_empty.jpg', 50)
    jpg(digicam(photo(1031, 200, 240, .5, .5), sat=.7, warm=.3), D + 'hq.jpg', 50)
    v = V(20, 20, '#ffffff'); v.pie(0, 0, 40, 40, 180, 270, TE); gif(v.out(), D + 'cor_tl.gif', colors=8, transparent=False); gif(ImageOps.mirror(v.out()), D + 'cor_tr.gif', colors=8, transparent=False)
    v = V(8, 60, '#ffffff'); gif(vgrad(4, 120, '#d8f0f0', '#ffffff'), D + 'bg.gif', colors=32, transparent=False)

# ── Synergex Global Solutions ────────────────────────────────────────────────
def duo(im, a='#001830', m='#3a6a98', b='#e8f2fa'): return ImageOps.colorize(ImageOps.autocontrast(ImageOps.grayscale(im), cutoff=1), a, b, m)
def handshake(w=400, h=200, seed=3):
    k = 3; v = V(w, h, '#9db4c8', k=k); d = v.d
    sky = vgrad(w * k, h * k, '#c8dcec', '#8aa8c4', '#6888a8'); v.im.paste(sky, (0, 0)); v.d = ImageDraw.Draw(v.im)
    for i in range(7): x = i * 62 - 10; v.rect(x, 20 + (i * 37) % 60, x + 44, h, (110, 140, 170, 255)); [v.rect(x + 5 + a * 10, 28 + (i * 37) % 60 + b * 12, x + 10 + a * 10, 34 + (i * 37) % 60 + b * 12, (160, 185, 208, 255)) for a in range(4) for b in range(12)]
    v.im = v.im.filter(ImageFilter.GaussianBlur(9)); v.d = ImageDraw.Draw(v.im)
    S1, S2 = '#26303c', '#3c444e'; SK, SKd, SKl = '#d8b090', '#a87c60', '#ecccb0'; TK, TKd = '#8a5c40', '#5c3a26'
    v.poly([(-10, 112), (118, 78), (132, 128), (-10, 190)], S1); v.poly([(110, 79), (132, 74), (146, 124), (126, 131)], '#f0f2f4')              # left sleeve, cuff
    v.poly([(w + 10, 84), (280, 66), (268, 120), (w + 10, 170)], S2); v.poly([(286, 66), (262, 64), (252, 116), (274, 121)], '#e8ecf0')        # right sleeve, cuff
    v.poly([(262, 66), (222, 62), (196, 70), (172, 92), (170, 112), (190, 128), (226, 126), (254, 114)], TK)                                    # right hand
    v.poly([(134, 76), (166, 66), (196, 62), (222, 70), (244, 86), (250, 98), (236, 104), (212, 96), (196, 98), (186, 120), (160, 126), (146, 122)], SK)   # left hand + index
    for i, (x, y) in enumerate(((204, 104), (194, 116), (182, 126), (170, 134))): v.line([(x + 46 - i * 6, y - 2 + i), (x, y)], TK if i % 2 == 9 else TKd, 13); v.line([(x + 46 - i * 6, y - 4 + i), (x + 1, y - 1)], TK, 10)   # right fingers wrap under
    v.line([(226, 66), (206, 54), (188, 58)], TKd, 15); v.line([(226, 65), (206, 54), (188, 57)], TK, 12)                                          # right thumb
    v.line([(160, 76), (186, 62), (210, 66)], SKd, 2); v.line([(200, 97), (236, 103)], SKd, 2); v.line([(178, 88), (210, 82), (238, 92)], SKl, 3)
    im = down(v.im, k).convert('RGB').filter(ImageFilter.GaussianBlur(1.1)); return im
@site
def synergex():
    D = S + 'synergex/'; N = '#003366'
    v = V(250, 54, '#ffffff'); v.ell(6, 6, 48, 48, N)
    for i in range(-2, 3): v.arc(6 + 8 * abs(i) * .0 + (0 if i == 0 else 10 * abs(i) / 1.3), 6, 48 - (0 if i == 0 else 10 * abs(i) / 1.3), 48, 90 if i < 0 else 270, 270 if i < 0 else 450, '#7fa8d0', .8)
    v.line([(6, 27), (48, 27)], '#7fa8d0', .8); v.line([(10, 16), (44, 16)], '#7fa8d0', .8); v.line([(10, 38), (44, 38)], '#7fa8d0', .8); v.arc(-2, 2, 66, 46, 20, 190, '#cc6600', 3)
    v.t(60, 23, 'SYNERGEX', 'Arial Bold', 24, N, 'lm'); v.t(61, 42, 'G L O B A L   S O L U T I O N S', 'Arial', 8.5, '#667788', 'lm'); gif(v.out(), D + 'logo.gif', colors=40, transparent=False)
    hs = handshake(); jpg(duo(hs), D + 'handshake.jpg', 60); jpg(duo(hs.crop((120, 30, 300, 150)).resize((180, 120)), '#201000', '#a07838', '#fbf2e0'), D + 'handshake_warm.jpg', 60); jpg(duo(ImageOps.mirror(hs).crop((90, 20, 330, 160)).resize((180, 105), Image.LANCZOS), '#002018', '#3a8068', '#e8faf2'), D + 'handshake_green.jpg', 60); jpg(hs.crop((60, 10, 340, 190)).resize((220, 141), Image.LANCZOS), D + 'handshake_color.jpg', 60)
    a = canvas(760, 150, '#003366'); a.paste(duo(photo(1048, 300, 150)), (0, 0)); a.paste(duo(hs.crop((60, 20, 340, 170)).resize((280, 150), Image.LANCZOS)), (240, 0)); a.paste(duo(photo(378, 260, 150, .5, .6)), (500, 0))
    m = np.asarray(a.convert('RGB')).astype(np.float32); x = np.arange(760); edge = np.minimum(np.abs(x - 240), np.abs(x - 510)); f = np.clip(edge / 26, 0, 1)[None, :, None]; m = m * f + np.array([40, 84, 128]) * (1 - f); a = Image.fromarray(m.astype(np.uint8)).convert('RGBA')
    o = V(760, 150); o.rect(0, 104, 760, 138, (0, 51, 102, 190)); a.alpha_composite(o.out()); put(a, text('Leveraging tomorrow, today.', 'Georgia Italic', 23, '#ffffff'), 24, 105); jpg(a, D + 'banner.jpg', 62)
    for n, i, cx, cy, z in (('lead1', 447, .5, .55, 1.5), ('lead2', 883, .5, .5, 1.3), ('lead3', 473, .5, .3, 1.1), ('lead4', 1009, .5, 1, 1.8), ('lead5', 661, .5, .8, 1.5), ('lead6', 550, .5, .8, 1.3)): jpg(duo(photo(i, 110, 140, cx, cy, z)), D + n + '.jpg', 62)
    for n, i in (('b_tower', 948), ('b_up', 972), ('b_glass', 1076), ('b_stairs', 444), ('b_hall', 692)): jpg(duo(photo(i, 180, 120)), D + n + '.jpg', 55)
    jpg(duo(photo(856, 180, 120, .6, .9, 1.2)), D + 'b_cup.jpg', 55)
    g = vgrad(8, 26, '#4a78a8', '#003366'); gif(g, D + 'navbg.gif', colors=32, transparent=False)
    # the tomatoes: drawn in the org chart program
    def lab(v, x, y, t, x2, y2, w=None, c='#dde8f4'): w = w or len(t) * 5.4 + 10; v.line([(x, y), (x2, y)], '#003366', 1); v.line([(x2, y), (x2, y2)], '#003366', 1); v.rect(x - w / 2, y - 8, x + w / 2, y + 8, c, '#003366', 1); v.t(x, y, t, 'Arial', 8.5, N)
    def plant(v, cx, gy, n, seed, sc=1, leaves=46):
        r = random.Random(seed); v.poly([(cx - 40 * sc, gy), (cx + 40 * sc, gy), (cx + 32 * sc, gy + 60 * sc), (cx - 32 * sc, gy + 60 * sc)], '#ffcc33', '#886600', 1.2); v.rect(cx - 43 * sc, gy - 6 * sc, cx + 43 * sc, gy + 3 * sc, '#ffdd66', '#886600', 1); v.line([(cx, gy - 4), (cx + 1, gy - 92 * sc)], '#a08050', 2.5 * sc)
        for i in range(leaves): a = r.uniform(0, 6.28); rr = r.uniform(5, 50) * sc; x, y = cx + math.cos(a) * rr * .9, gy - 50 * sc + math.sin(a) * rr * .8; c = r.choice(['#339933', '#44aa44', '#228822']); q = sc * .9; v.poly([(x, y - 9 * q), (x + 7 * q, y - 2 * q), (x + 12 * q, y + q), (x + 5 * q, y + 5 * q), (x + q, y + 11 * q), (x - 5 * q, y + 4 * q), (x - 12 * q, y + 2 * q), (x - 6 * q, y - 3 * q)], c)
        for i in range(n): x, y = cx + r.uniform(-42, 42) * sc, gy - (46 + r.uniform(-34, 30)) * sc; q = r.uniform(7, 10) * sc; v.ell(x - q, y - q * .9, x + q, y + q * .9, r.choice(['#dd3322', '#ee4422', '#ee8833', '#cc2211']), '#801810', .7); v.ell(x - q * .5, y - q * .6, x - q * .1, y - q * .25, '#ffc0a0')
    v = V(300, 190, '#ffffff'); plant(v, 130, 116, 0, 2, 1, 22); lab(v, 248, 40, 'TOMATO', 168, 64); lab(v, 250, 150, 'BUCKET', 168, 144); gif(v.out(), D + 'fig1.gif', colors=32, transparent=False)
    v = V(300, 190, '#ffffff'); plant(v, 130, 116, 6, 5); lab(v, 244, 30, 'TOMATOES (6)', 176, 62); lab(v, 250, 150, 'BUCKET', 168, 144); gif(v.out(), D + 'fig2.gif', colors=40, transparent=False)
    v = V(420, 190, '#ffffff'); [plant(v, x, 128, n, sd, .8) for x, n, sd in ((60, 9, 3), (150, 11, 9), (240, 8, 12), (330, 12, 21))]; lab(v, 210, 14, 'ROOF GARDEN (acting)', 210, 24, 120); v.line([(60, 24), (330, 24)], '#003366', 1); [v.line([(x, 24), (x, 36)], '#003366', 1) for x in (60, 150, 240, 330)]; lab(v, 388, 150, 'HVAC 3', 366, 150, 48, '#eeeeee'); gif(v.out(), D + 'fig3.gif', colors=40, transparent=False)
    v = V(300, 190, '#cce4ff'); v.rect(0, 120, 300, 190, '#cccccc'); v.ell(210, 60, 250, 100, '#ff9933'); v.rect(0, 112, 300, 122, '#888888'); [v.rect(20 + i * 34, 140, 44 + i * 34, 152, ['#cc3333', '#3366cc', '#eeeeee', '#336633', '#eeeeee', '#ccaa33', '#555555'][i], '#333333', 1) for i in range(7)]; v.rect(40, 70, 80, 112, '#99aabb', '#556677', 1); v.rect(90, 86, 150, 112, '#aabbcc', '#556677', 1); lab(v, 262, 30, 'SUN', 230, 58, 40, '#ffeecc'); lab(v, 60, 54, 'MALL', 60, 70, 40); lab(v, 150, 174, 'EVERYBODY\'S CARS', 150, 154, 110); gif(v.out(), D + 'fig4.gif', colors=40, transparent=False)

# ── Sticky Floor ─────────────────────────────────────────────────────────────
def grade(im, a, m, b): return ImageOps.colorize(ImageOps.autocontrast(ImageOps.grayscale(im), cutoff=1), a, b, m)
def fit(s, fn, w, mx):
    z = mx
    while font(fn, z).getlength(s) > w and z > 7: z -= 1
    return z
def poster(base, title, tag, fn='Impact', col='#ffffff', y='b', shadow='#000000', mx=34, tagc='#ffffff', credit=True, tfn='Arial'):
    W, H = 200, 290; im = base.convert('RGBA').resize((W, H), Image.LANCZOS) if base.size != (W, H) else base.convert('RGBA')
    L = title.split('|'); sz = [fit(t, fn, W - 22, mx) for t in L]; th = sum(z + 2 for z in sz); yy = {'b': H - th - 46, 't': 14, 'm': (H - th) // 2}[y]
    if shadow: o = Image.new('L', (W, H)); od = ImageDraw.Draw(o); od.rectangle((0, yy - 14, W, yy + th + 22), fill=130); im.paste(Image.new('RGBA', (W, H), rgb(shadow) + (255,)), (0, 0), o.filter(ImageFilter.GaussianBlur(14)))
    if shadow and y == 't' and tagc not in ('#6a100a',): o = Image.new('L', (W, H)); ImageDraw.Draw(o).rectangle((0, H - 44, W, H), fill=120); im.paste(Image.new('RGBA', (W, H), rgb(shadow) + (255,)), (0, 0), o.filter(ImageFilter.GaussianBlur(10)))
    d = ImageDraw.Draw(im)
    for t, z in zip(L, sz):
        f = font(fn, z); w = f.getlength(t); shadow and d.text(((W - w) / 2 + 1.5, yy + 1.5), t, font=f, fill=rgb(shadow)); d.text(((W - w) / 2, yy), t, font=f, fill=rgb(col)); yy += z + 2
    f = font(tfn, fit(tag, tfn, W - 16, 11)); w = f.getlength(tag); d.text(((W - w) / 2, yy + 5 if y != 't' else H - 40), tag, font=f, fill=rgb(tagc))
    if credit:
        r = random.Random(title); x = 20
        for ln in range(2):
            x = 24 + ln * 12
            while x < 172 - ln * 12: n = r.randint(3, 10); d.line([(x, H - 17 + ln * 6), (min(x + n, 176), H - 17 + ln * 6)], fill=rgb(tagc), width=2); x += n + 3
    d.rectangle((0, 0, W - 1, H - 1), outline=(20, 20, 20, 255)); return im.convert('RGB')
@site
def stickyfloor():
    D = S + 'stickyfloor/'; R, Y, CR = '#b01818', '#ffd24a', '#fff3c4'
    # curtain tile + bulbs
    x = np.arange(80); k = (np.sin(x / 80 * 2 * math.pi * 2) + np.sin(x / 80 * 2 * math.pi * 5 + 1) * .35) * .5 + .5; row = ramp(np.tile(k, (40, 1)), '#3a0406', '#8a1014', '#b82024'); gif(noise(row, 3), D + 'curtain.gif', colors=24, transparent=False)
    fr = []
    for f in range(3):
        v = V(36, 16, '#5a0a0c')
        for i in range(3): c = '#fff6c0' if i == f else '#c89020'; v.ell(2 + i * 12, 4, 10 + i * 12, 12, c, '#3a0406', .6)
        fr.append(v.out())
    gif(fr, D + 'bulbs.gif', ms=180, colors=16, transparent=False)
    v = V(420, 92, '#fff3c4'); v.rect(0, 0, 420, 92, '#fdeeb8')
    for i in range(0, 420, 6): v.line([(i, 20), (i, 92)], '#f4e0a0', .5)
    im = v.out(); put(im, text('STICKY FLOOR', 'Impact', 58, '#b01818', shadow='#e0b850', pad=2), 12, 6); dd = ImageDraw.Draw(im); put(im, text('movie reviews from the back row', 'Georgia Italic', 15, '#5a3a10'), 20, 66)
    # goo on the letters
    g = V(420, 92); [g.ell(x, 62, x + w, 62 + h, '#c06a80') for x, w, h in ((232, 46, 9), (300, 30, 7))]; [g.line([(x, 65), (x + dx, 52 - h)], '#d88098', 2) for x, dx, h in ((240, 2, 0), (250, -2, 3), (262, 1, 1), (308, 1, 2), (320, -1, 0))]; im.alpha_composite(g.out()); gif(im, D + 'title.gif', colors=40, transparent=False)
    def shoe(v, x, y, s, on):
        b, e = ('#7a2c1c', '#3a140c') if on else ('#e8d8a8', '#c8b480'); q = lambda p: [(x + a * s, y + c * s) for a, c in p]
        v.poly(q([(2, 4), (11, 4), (13, 9), (22, 12), (27, 15), (27, 19), (2, 19)]), b, e, 1); v.poly(q([(1, 19), (28, 19), (28, 22), (1, 22)]), e)
        if on: [v.line(q([(12 + i * 3, 8.5 + i * 1.2), (15 + i * 3, 7 + i * 1.2)]), '#f0e0c0', .9) for i in range(3)]; v.poly(q([(0, 24), (30, 24), (26, 27), (4, 27)]), '#e07898'); [v.line(q([(a, 22), (a + .6, 25)]), '#f090b0', 1.3) for a in (5, 11, 18, 24)]
    for n, on in (('shoe', 1), ('shoe0', 0)): v = V(31, 28); shoe(v, 0, 0, 1, on); gif(v.out(), D + n + '.gif', colors=16)
    v = V(31, 28); shoe(v, 0, 0, 1, 1); a = v.out(); v = V(31, 28); shoe(v, 0, 0, 1, 0); b = v.out(); b.paste(a.crop((0, 0, 15, 28)), (0, 0)); gif(b, D + 'shoeh.gif', colors=24)
    # ticket nav
    for n, t in (('now', 'NOW STICKING'), ('archive', 'ARCHIVE'), ('booth', 'BOOTH DIARY'), ('worst', 'WORST OF'), ('short', 'SHORT TAKES'), ('starlite', 'SHOWTIMES'), ('mail', 'MAIL'), ('about', 'ABOUT US')):
        v = V(132, 30, None); v.rect(1, 2, 131, 28, '#f4b83a', '#8a5a10', 1, 2); [v.ell(-4, y, 3, y + 5, (0, 0, 0, 0)) for y in ()]; v.line([(20, 3), (20, 27)], '#8a5a10', .8); v.t(11, 15, '$6', 'Arial Bold', 8, '#8a1014', rot=90); v.t(75, 15, t, 'Arial Black', 9.5, '#8a1014'); im = v.out(); a = np.asarray(im).copy()
        for y in range(3, 28, 5): a[y:y + 3, 0:2, 3] = 0; a[y:y + 3, 130:132, 3] = 0
        gif(Image.fromarray(a), D + f'tk_{n}.gif', colors=24)
    # popcorn box
    v = V(110, 130); r = random.Random(4); [v.ell(x, y, x + 18, y + 16, c, '#c89830', .8) for x, y, c in [(r.uniform(8, 84), r.uniform(14, 46), r.choice(['#fff4c8', '#ffe890', '#fff9e4'])) for _ in range(34)]]
    for i in range(6): a0, a1 = 12 + i * 14.4, 26.4 + i * 14.4; b0, b1 = 22 + i * 11, 33 + i * 11; v.poly([(a0, 48), (a1, 48), (b1, 126), (b0, 126)], '#c81e22' if i % 2 == 0 else '#ffffff')
    v.line([(12, 48), (98, 48)], '#8a1014', 1.5); v.ell(36, 70, 74, 100, '#ffd24a', '#8a1014', 1.5); v.t(55, 82, 'FRESH', 'Arial Black', 8, '#8a1014'); v.t(55, 91, '40 MIN', 'Arial', 6.5, '#8a1014'); gif(v.out(), D + 'popcorn.gif', colors=40)
    v = V(210, 60, '#1a1a1a'); v.rect(4, 4, 206, 56, '#f8f0d8', '#c81e22', 3); v.t(105, 22, 'NO ONE ADMITTED', 'Arial Black', 16, '#c81e22'); v.t(105, 42, 'PROJECTION STAFF ONLY', 'Arial Bold', 9, '#1a1a1a'); [v.ell(x, y, x + 4, y + 4, '#888888', '#333333', .5) for x in (9, 197) for y in (9, 47)]; gif(v.out(), D + 'noone.gif', colors=16, transparent=False)
    # starlite sign
    v = V(360, 120, '#1a1440'); [v.ell(x, y, x + s, y + s, '#ffffff') for x, y, s in [(random.Random(i).uniform(0, 360), random.Random(i + 99).uniform(0, 80), random.Random(i + 7).uniform(.6, 1.8)) for i in range(60)]]; v.poly([(30, 34), (330, 34), (346, 90), (14, 90)], '#f4ecd0', '#c81e22', 4); v.t(180, 15, 'STARLITE 6', 'Impact', 25, '#ffcc33'); v.t(180, 48, 'INCREDIBLES  NITE FERRY', 'Arial Bold', 13, '#1a1a1a'); v.t(180, 63, 'GOOSE MAYOR  POLAR XPRESS', 'Arial Bold', 13, '#1a1a1a'); v.t(180, 76, 'FAX  MAX CLEARENCE 3', 'Arial Bold', 13, '#1a1a1a'); v.rect(60, 92, 68, 120, '#666666'); v.rect(290, 92, 298, 120, '#666666'); gif(v.out(), D + 'starlite.gif', colors=40, transparent=False)
    jpg(digicam(photo(495, 320, 230, .4, .5), stamp="9 13 '03", flash=.35, soft=.9, grain=10), D + 'booth.jpg', 48); jpg(digicam(photo(535, 260, 170, .5, .5), sat=.3), D + 'x.jpg', 20); os.remove(out(D + 'x.jpg'))
    v = V(260, 110, '#2a1a10'); [v.rect(10 + i * 50, 14 + (i % 2) * 8, 54 + i * 50, 38 + (i % 2) * 8, ['#f4b83a', '#f8e8c0', '#f0c8c8', '#c8dcf0', '#f4b83a'][i], '#5a3a10', .8) for i in range(5)]; [v.t(32 + i * 50, 26 + (i % 2) * 8, t, 'Courier New Bold', 7, '#3a140c') for i, t in enumerate(('ADMIT 1', 'HSE 2', 'ADMIT 1', 'HSE 4', 'ROW G'))]; [v.rect(20 + i * 46, 58 + (i % 3) * 5, 64 + i * 46, 82 + (i % 3) * 5, ['#c8dcf0', '#f4b83a', '#f8e8c0', '#f4b83a', '#f0c8c8'][i], '#5a3a10', .8) for i in range(5)]; [v.t(42 + i * 46, 70 + (i % 3) * 5, t, 'Courier New Bold', 7, '#3a140c') for i, t in enumerate(('G 5', 'G 6', 'ADMIT 1', 'ADMIT 1', 'MATINEE'))]; gif(v.out(), D + 'stubs.gif', colors=32, transparent=False)
    # posters
    P = lambda i, **k: photo(i, 200, 290, k.get('cx', .5), k.get('cy', .5), k.get('z', 1))
    def draw(bg, f): v = V(200, 290, bg); f(v); return v.out()
    def goose(v):
        v.im.paste(vgrad(800, 1160, '#7ac4f4', '#d8f0ff'), (0, 0)); v.d = ImageDraw.Draw(v.im); v.rect(0, 225, 200, 290, '#4a9a3a'); v.rect(20, 150, 180, 232, '#d8b890', '#7a5a30', 1.5); [v.rect(30 + i * 30, 160, 38 + i * 30, 232, '#f4e4c8', '#7a5a30', 1) for i in range(5)]; v.poly([(12, 150), (100, 112), (188, 150)], '#e8cca4', '#7a5a30', 1.5)
        v.ell(56, 168, 156, 250, '#ffffff', '#555555', 2); v.line([(80, 200), (78, 120)], '#555555', 28); v.line([(80, 200), (78, 120)], '#ffffff', 24); v.ell(58, 88, 102, 130, '#ffffff', '#555555', 2); v.rect(66, 110, 92, 200, '#ffffff'); v.poly([(62, 104), (30, 114), (62, 120)], '#f09020', '#a05010', 1.5); v.ell(70, 100, 77, 109, '#111111'); v.poly([(62, 90), (70, 54), (100, 58), (100, 92)], '#1a1a2a', '#000000', 1); v.line([(54, 92), (108, 94)], '#1a1a2a', 5); v.poly([(70, 176), (92, 170), (150, 236), (128, 244)], '#c81e22', '#701010', 1); v.t(112, 208, 'MAYOR', 'Arial Bold', 11, '#ffffff', rot=-48)
    def fax(v):
        v.ell(20, 90, 180, 250, '#101c14'); v.rect(40, 170, 160, 214, '#3a403c', '#0a0a0a', 1.5, 4); v.rect(52, 162, 148, 176, '#202420'); v.rect(118, 182, 150, 204, '#1a201c'); [v.rect(122 + a * 9, 185 + b * 6, 128 + a * 9, 189 + b * 6, '#687068') for a in range(3) for b in range(3)]; v.ell(46, 188, 52, 194, '#ff2010'); v.poly([(62, 168), (138, 168), (132, 92), (66, 96)], '#dfe8d8', '#889080', 1); v.ell(80, 106, 120, 148, '#222822'); v.ell(86, 112, 114, 142, '#050505'); [v.line([(94 + i * 3, 124), (93 + i * 3.4, 158)], '#050505', 1.6) for i in range(5)]
    def crab(v):
        v.im.paste(vgrad(800, 1160, '#f09040', '#f8d070', '#60b0a8'), (0, 0)); v.d = ImageDraw.Draw(v.im); v.rect(0, 200, 200, 290, '#e8cc90'); [v.ell(30 + i * 24, 150, 46 + i * 24, 156, '#ffffff') for i in range(6)]
        for sx in (-1, 1): [v.line([(100 + sx * 40, 170 + i * 10), (100 + sx * 74, 160 + i * 14), (100 + sx * 84, 190 + i * 12)], '#8a1a10', 5) for i in range(3)]; v.line([(100 + sx * 38, 150), (100 + sx * 66, 118)], '#8a1a10', 9); v.pie(100 + sx * 66 - 24, 78, 100 + sx * 66 + 24, 128, 300 if sx > 0 else 290, 610 if sx > 0 else 600, '#d03020', '#6a100a', 2)
        v.ell(48, 128, 152, 202, '#d03020', '#6a100a', 2.5); v.line([(84, 134), (80, 112)], '#6a100a', 3); v.line([(116, 134), (120, 112)], '#6a100a', 3); v.ell(72, 102, 88, 118, '#ffffff', '#000000', 1.5); v.ell(112, 102, 128, 118, '#ffffff', '#000000', 1.5); v.ell(77, 107, 83, 114, '#000000'); v.ell(117, 107, 123, 114, '#000000'); v.arc(78, 156, 122, 186, 200, 340, '#3a0606', 3); v.poly([(34, 228), (40, 208), (46, 228), (50, 244), (30, 244)], '#3a5aa0'); v.ell(35, 198, 45, 209, '#9a5838'); v.line([(36, 216), (22, 202)], '#9a5838', 3.5); v.line([(44, 216), (58, 202)], '#9a5838', 3.5)
    def meteor(v):
        v.im.paste(vgrad(800, 1160, '#101040', '#402070'), (0, 0)); v.d = ImageDraw.Draw(v.im); v.poly([(60, 150), (200, 10), (200, 90), (130, 200)], '#ff8a20'); v.poly([(80, 150), (200, 40), (200, 70), (130, 180)], '#ffe060'); v.ell(34, 116, 150, 226, '#7a5a48', '#2a1a10', 2.5); [v.ell(x, y, x + s, y + s * .8, '#5a4030') for x, y, s in ((46, 180, 20), (118, 140, 18), (98, 196, 24), (52, 136, 14))]; v.ell(66, 148, 88, 172, '#ffffff', '#000000', 1.5); v.ell(96, 148, 118, 172, '#ffffff', '#000000', 1.5); v.ell(72, 156, 80, 166, '#000000'); v.ell(102, 156, 110, 166, '#000000'); v.ell(78, 180, 108, 206, '#3a0a0a', '#000000', 1.5); v.line([(62, 142), (88, 148)], '#2a1a10', 4); v.line([(122, 142), (96, 148)], '#2a1a10', 4); v.poly([(40, 214), (150, 208), (160, 236), (36, 240)], '#c8a040', '#604010', 1.5); v.t(98, 226, 'UNCLE', 'Arial Black', 13, '#604010')
    def table9(v):
        v.rect(0, 0, 200, 290, '#fbe4ec'); v.ell(34, 74, 166, 206, '#ffffff', '#d898ac', 2)
        for i in range(8): a = i * math.pi * 2 / 9; x, y = 100 + 84 * math.cos(a), 140 + 84 * math.sin(a); v.ell(x - 12, y - 12, x + 12, y + 12, '#d8a860', '#8a6020', 1.5)
        for i in range(9): a = i * math.pi * 2 / 9; x, y = 100 + 50 * math.cos(a), 140 + 50 * math.sin(a); v.ell(x - 11, y - 11, x + 11, y + 11, '#f4f4fa', '#a0a0b8', 1); v.ell(x - 7, y - 7, x + 7, y + 7, None, '#c8c8d8', .8)
        a = 8 * math.pi * 2 / 9; v.t(100 + 84 * math.cos(a), 140 + 84 * math.sin(a), '?', 'Georgia Bold', 24, '#c02050'); v.ell(90, 130, 110, 150, '#f080a0'); v.ell(94, 126, 106, 140, '#ffb0c4')
    sq = lambda im: im.resize((200, 290), Image.LANCZOS)
    jobs = {
        'night-ferry': (grade(P(271), '#020814', '#28506a', '#e8dcb8'), 'NIGHT FERRY', 'The last boat leaves every night.', 'Georgia', '#f4e8c8', 't', '#02060e', 27, '#d8c89a', 1, 'Georgia Italic'),
        'maximum-clearance-3': (grade(P(744, cx=.2), '#1a0400', '#c04010', '#ffe080'), 'MAXIMUM|CLEARANCE 3', 'THIS TIME THE BRIDGE MOVES', 'Impact', '#ffffff', 'b', '#000000', 40, '#ffd24a', 1, 'Arial Bold'),
        'fax': (draw('#060c08', fax), 'FAX', 'It has your number.', 'Courier New Bold', '#c8e8c8', 't', '#000000', 60, '#88a888', 1, 'Courier New'),
        'mister-mayor': (draw('#7ac4f4', goose), 'MISTER MAYOR|IS A GOOSE', 'He\'s got a lot of bills!', 'Comic Sans MS Bold', '#ffe040', 't', '#204080', 25, '#ffffff', 0, 'Comic Sans MS Bold'),
        'quiet-car': (grade(P(539), '#000000', '#3a4a58', '#dfe8ee'), 'quiet car', 'don\'t.', 'Trebuchet MS', '#ffffff', 'm', '#000000', 30, '#a8b8c4', 1, 'Trebuchet MS'),
        'gravel': (grade(P(609), '#181818', '#787470', '#e0dcd4'), 'G R A V E L', 'un film de 183 minutes', 'Arial', '#ffffff', 't', None, 20, '#ffffff', 1, 'Times New Roman Italic'),
        'load-bearing': (grade(P(948).rotate(-9, resample=Image.BICUBIC, expand=False).crop((24, 30, 176, 250)).resize((200, 290), Image.LANCZOS), '#060a14', '#8a4a20', '#ffd890'), 'LOAD-|BEARING', 'EVERYTHING IS HOLDING UP SOMETHING', 'Arial Black', '#ffffff', 'b', '#000000', 32, '#ffffff', 1, 'Arial Bold'),
        'olive-season': (digicam(P(116), warm=1.4, sat=1.2), 'The Olive Season', 'She came to sell. She stayed to squeeze.', 'Georgia Italic', '#fff8e0', 't', '#40280a', 24, '#fff8e0', 1, 'Georgia Italic'),
        'crab-summer': (draw('#f09040', crab), 'CRAB SUMMER', 'IT\'S HER BEACH.', 'Impact', '#fff0a0', 't', '#6a100a', 36, '#6a100a', 1, 'Arial Black'),
        'seating-for-nine': (draw('#fbe4ec', table9), 'Seating for Nine', 'Somebody\'s going to have to stand.', 'Georgia Italic', '#c02050', 't', None, 24, '#8a2040', 1, 'Georgia'),
        'colonel-biscuit': (grade(P(837, cx=.5, cy=.3), '#0a1408', '#6a7a40', '#f4ecc0'), 'COLONEL|BISCUIT', 'HE OUTRANKS YOU.', 'Arial Black', '#ffe080', 'b', '#0a1408', 29, '#ffffff', 1, 'Arial Bold'),
        'hedgerow': (grade(P(343) if 0 else P(958), '#020a04', '#1c4a24', '#a8c890'), 'HEDGEROW', 'DO NOT TELL ANYONE WHAT IS PAST IT', 'Times New Roman', '#e8f0d8', 'm', '#000000', 32, '#c8d8b8', 1, 'Times New Roman'),
        'grand-console': (grade(P(1082), '#180c20', '#885078', '#ffe8d0'), 'GRAND CONSOLE', 'Nine men. Forty blazers.', 'Georgia Bold', '#ffe8d0', 't', '#180c20', 22, '#ffe8d0', 1, 'Georgia Italic'),
        'death-and-taxidermy': (digicam(P(433, cy=.2), sat=.5, warm=.5), 'death and|taxidermy', 'a comedy, they said', 'Courier New Bold', '#f8f0d8', 'b', '#1a1008', 27, '#f8f0d8', 1, 'Courier New'),
        'bumper-to-bumper': (grade(P(382), '#200a08', '#a86038', '#ffe8b8'), 'BUMPER TO|BUMPER', '12 cars. 98 minutes. 0 miles.', 'Arial Bold', '#ffffff', 't', '#200a08', 28, '#ffffff', 1, 'Arial'),
        'uncle-meteor': (draw('#101040', meteor), 'UNCLE|METEOR', 'He\'s making an impact!', 'Comic Sans MS Bold', '#ffe040', 't', '#000000', 36, '#ffffff', 0, 'Comic Sans MS Bold'),
        'understudys-understudy': (grade(P(117), '#0a0200', '#8a3010', '#ffd890'), 'the understudy\'s|understudy', 'she knows all the words', 'Georgia', '#ffe8c0', 't', '#000000', 22, '#ffe8c0', 1, 'Georgia Italic'),
        'small-sheds': (digicam(P(76, cx=.45), sat=.9), 'A Gentleman\'s Guide|to SMALL SHEDS', '\"Level-headed.\" - a newspaper', 'Georgia Bold', '#fff8e0', 't', '#1a2a20', 21, '#fff8e0', 1, 'Georgia Italic'),
    }
    for k, a in jobs.items(): p = poster(a[0], *a[1:3], fn=a[3], col=a[4], y=a[5], shadow=a[6], mx=a[7], tagc=a[8], credit=a[9], tfn=a[10]); jpg(p, D + f'p_{k}.jpg', 58); jpg(p.resize((62, 90), Image.LANCZOS), D + f't_{k}.jpg', 62)

# ── QuizGoblin ───────────────────────────────────────────────────────────────
def gob(v, x, y, s=1, mood='grin', hat=None, skin='#7ac030', dark='#2a5008', ears=1, eye='#ffe840'):
    q = lambda *p: [(x + a * s, y + b * s) for a, b in p]; E = lambda a, b, c, d, f, o=None, w=1: v.ell(x + a * s, y + b * s, x + c * s, y + d * s, f, o, w * s)
    for m in (-1, 1): v.poly(q((m * 30, -4), (m * 74 * ears, -30), (m * 62 * ears, 4), (m * 32, 20)), skin, dark, 2 * s); v.poly(q((m * 36, 0), (m * 62 * ears, -20), (m * 54 * ears, 2)), '#e89a90')
    E(-40, -36, 40, 42, skin, dark, 2.4); E(-46, 2, -30, 20, None) if 0 else None
    for m in (-1, 1):
        if mood == 'sleep': v.arc(x + (m * 17 - 11) * s, y - 14 * s, x + (m * 17 + 11) * s, y + 4 * s, 20, 160, dark, 2.4 * s)
        else: E(m * 17 - 12, -18, m * 17 + 12, 6, eye, dark, 2); k = 4 if mood == 'shifty' else 0; E(m * 17 - 4 + k, -11, m * 17 + 4 + k, 0, '#101010')
    if mood == 'mad': v.line(q((-32, -24), (-8, -14)), dark, 4 * s); v.line(q((32, -24), (8, -14)), dark, 4 * s)
    v.poly(q((-6, 2), (0, -4), (6, 2), (9, 14), (-9, 14)), '#66a828', dark, 1.6 * s)
    if mood in ('grin', 'shifty', 'mad'): v.pie(x - 24 * s, y + 4 * s, x + 24 * s, y + 36 * s, 0, 180, '#4a0a10', dark, 2 * s); [v.poly(q((a, 20), (a + 8, 20), (a + 5, 29)), '#fffbe0', dark, .8 * s) for a in (-16, 8)]
    elif mood == 'oh': E(-8, 20, 8, 36, '#4a0a10', dark, 2)
    else: v.arc(x - 12 * s, y + 14 * s, x + 12 * s, y + 30 * s, 20, 160, dark, 2.4 * s)
    E(24, 12, 29, 17, '#66a828', dark, 1); [v.line(q((-4 + i * 4, -36), (-7 + i * 7, -48)), dark, 1.6 * s) for i in range(3)] if not hat else None
    if hat == 'pot': v.rect(x - 32 * s, y - 62 * s, x + 32 * s, y - 28 * s, '#8a94a0', '#3a444c', 2 * s, 3 * s); v.line(q((32, -50), (62, -56)), '#3a444c', 6 * s)
    if hat == 'cap': v.pie(x - 34 * s, y - 62 * s, x + 34 * s, y - 2 * s, 180, 360, '#c03020', '#601008', 2 * s); v.line(q((-40, -32), (52, -32)), '#601008', 5 * s)
    if hat == 'sock': v.poly(q((-30, -30), (-26, -66), (8, -66), (10, -50), (40, -48), (40, -32), (30, -28)), '#f4f4f4', '#606878', 2 * s); [v.line(q((-27, -60 + i * 6), (8, -60 + i * 6)), c, 3 * s) for i, c in enumerate(('#d02020', '#2040c0'))]
    if hat == 'gog': [E(m * 18 - 14, -46, m * 18 + 14, -20, '#a0e0f0', '#8a5a20', 4) for m in (-1, 1)]; v.line(q((-40, -32), (-32, -33)), '#5a3a10', 5 * s); v.line(q((32, -33), (40, -32)), '#5a3a10', 5 * s)
def slice_(v, x, y, s=1, crust='#b87830', face='#f0cc88', o='#5a3410', rot=0):
    pts = [(-34, 40), (-34, -8)]; pts += [(-25 + 19 * math.cos(a), -18 + 17 * math.sin(a)) for a in np.linspace(math.pi * .85, math.pi * 1.65, 9)]; pts += [(25 + 19 * math.cos(a), -18 + 17 * math.sin(a)) for a in np.linspace(math.pi * 1.35, math.pi * 2.15, 9)]; pts += [(34, -8), (34, 40)]
    c, n = math.cos(rot), math.sin(rot); T = lambda k: [(x + (a * c - b * n) * s * k, y + (a * n + b * c) * s * k) for a, b in pts]
    v.poly([(a + 3 * s, b + 3 * s) for a, b in T(1)], getattr(v, 'sh', '#d8c890')); v.poly(T(1), crust, o, 1.8 * s); v.poly(T(.84), face)
def toasty(v, x, y, s, kind):
    r = random.Random(kind); S_ = lambda c='#b87830', f='#f0cc88', **k: slice_(v, x, y, s, c, f, **k); E = lambda a, b, c, d, f, o=None, w=1: v.ell(x + a * s, y + b * s, x + c * s, y + d * s, f, o, w * s); q = lambda *p: [(x + a * s, y + b * s) for a, b in p]
    face = lambda c='#3a2008', m=1: (E(-14, -4, -8, 3, c), E(8, -4, 14, 3, c), v.arc(x - 10 * s, y - 2 * s, x + 10 * s, y + 16 * s, 20 if m else 200, 160 if m else 340, c, 2 * s))
    if kind == 'white': S_('#c89048', '#f8e8c0'); face()
    elif kind == 'buttered': S_(); E(-24, -14, 26, 28, '#ffe878'); v.rect(x - 11 * s, y - 5 * s, x + 11 * s, y + 13 * s, '#fff2a0', '#d0a020', 1.2 * s, 2 * s)
    elif kind == 'burnt': S_('#2a1c14', '#4a3428', o='#100804'); [E(a, b, a + w, b + w * .7, '#20140c') for a, b, w in [(r.uniform(-28, 12), r.uniform(-20, 24), r.uniform(6, 16)) for _ in range(9)]]; face('#c8a890', 0); [v.line(q((-14 + i * 14, -40), (-18 + i * 14, -48), (-11 + i * 14, -55)), (150, 150, 150, 170), 2.4 * s) for i in range(3)]
    elif kind in ('cinnamon', 'swirl'): S_('#a86428', '#f0c890'); v.line([(x + k * 1.9 * s * math.cos(k * .62), y + (6 + k * 1.75 * math.sin(k * .62)) * s) for k in np.arange(0, 14, .2)], '#8a4410', 3.6 * s)
    elif kind == 'french': slice_(v, x - 10 * s, y - 6 * s, s * .85, '#c07820', '#f0b850', rot=-.3); slice_(v, x + 8 * s, y + 6 * s, s * .85, '#c07820', '#f4c460', rot=.15); [E(a, b, a + 2, b + 2, '#ffffff') for a, b in [(r.uniform(-24, 34), r.uniform(-18, 34)) for _ in range(50)]]; v.rect(x, y - 4 * s, x + 16 * s, y + 9 * s, '#fff2a0', '#d0a020', 1 * s, 2 * s); E(-34, 18, -20, 32, '#d02030', '#801018'); v.poly(q((-31, 20), (-27, 14), (-23, 20)), '#30a030')
    elif kind == 'raisin': S_('#9a5a24', '#eac08a'); [E(a, b, a + 7, b + 5, '#3a1830') for a, b in [(-24, -12), (-8, -20), (12, -14), (-20, 6), (0, -2), (18, 4), (-12, 20), (8, 16), (22, 24), (-26, 28)]]
    elif kind == 'texas': v.poly(q((-34, 40), (34, 40), (46, 30), (46, -18), (34, -8)), '#a06420', '#5a3410', 1.8 * s); slice_(v, x, y, s, '#c08030', '#f4d070'); v.t(x, y + 10 * s, 'TX', 'Impact', 24 * s, '#a86818')
    elif kind == 'rye': S_('#4a2c14', '#a87c4c'); [v.line(q((a, b), (a + 3, b + 2)), '#4a2c14', 1.8 * s) for a, b in [(r.uniform(-26, 22), r.uniform(-18, 30)) for _ in range(22)]]
    elif kind == 'melba': [(v.rect(x + (-30 + i * 9) * s, y + (-20 + i * 9) * s, x + (12 + i * 9) * s, y + (16 + i * 9) * s, '#e8cc98', '#8a6430', 1.6 * s), [E(-24 + i * 9 + j * 10, -14 + i * 9 + k * 10, -21 + i * 9 + j * 10, -11 + i * 9 + k * 10, '#b08848') for j in range(4) for k in range(3)]) for i in range(3)]
    elif kind == 'heel': S_('#8a5420', '#b0743a'); v.arc(x - 24 * s, y - 20 * s, x + 24 * s, y + 30 * s, 200, 340, '#8a5420', 2 * s); face('#4a2808')
    elif kind in ('raw', 'bread'): S_('#d8a860', '#fffaf0'); face('#806040')
    elif kind == 'jam': S_(); E(-29, -27, 29, 34, '#d01838'); E(-26, 0, 26, 36, '#d01838'); [E(a, b, a + 2, b + 2.6, '#f8d060') for a, b in [(r.uniform(-20, 18), r.uniform(-18, 28)) for _ in range(20)]]; v.arc(x - 20 * s, y - 20 * s, x + 20 * s, y + 20 * s, 200, 260, '#ff90a0', 3 * s)
    elif kind == 'diag': slice_(v, x - 2 * s, y, s * .95); v.line(q((-38, 42), (38, -38)), '#dff2ff' if 0 else '#ffffff', 6 * s)
    elif kind == 'egg': S_(); E(-21, -16, 22, 26, '#ffffff', '#d8d8c8'); E(-9, -5, 10, 13, '#ffb818', '#d88808')
    elif kind == 'fairy': S_('#c89048', '#fff0b8'); [v.line(q((a, b), (a + r.uniform(-3, 3), b + 3)), r.choice(('#ff3090', '#30a0ff', '#30c040', '#ffd020', '#a040e0', '#ff7020')), 2 * s) for a, b in [(r.uniform(-26, 24), r.uniform(-22, 30)) for _ in range(75)]]
    elif kind == 'bean': S_(); [E(a, b, a + 10, b + 7, '#d86a20', '#8a3408', .8) for a, b in [(r.uniform(-28, 18), r.uniform(-16, 28)) for _ in range(40)]]
    elif kind == 'bite': S_(); [E(a, b, a + 24, b + 24, (0, 0, 0, 255)) for a, b in ()]; v.d.ellipse([(x + 12 * s) * v.k, (y - 46 * s) * v.k, (x + 48 * s) * v.k, (y - 8 * s) * v.k], fill=v.bgc)
    elif kind == 'char': S_('#0c0c0c', '#1c1a1a', o='#000000'); v.line(q((-20, -6), (-8, 8), (4, -4), (14, 14)), '#ff5010', 1.6 * s)
    elif kind == 'waffle': v.rect(x - 36 * s, y - 34 * s, x + 36 * s, y + 38 * s, '#d89a40', '#7a4a10', 2 * s, 8 * s); [v.rect(x + (-30 + i * 16) * s, y + (-28 + j * 16) * s, x + (-19 + i * 16) * s, y + (-17 + j * 16) * s, '#b87420', '#8a5410', 1 * s, 1) for i in range(4) for j in range(4)]; v.rect(x - 8 * s, y - 6 * s, x + 10 * s, y + 8 * s, '#fff2a0', '#d0a020', 1 * s, 2 * s)
    elif kind == 'ohio': p = q((-30, -26), (-8, -28), (4, -20), (18, -24), (32, -34), (33, 2), (26, 14), (14, 22), (6, 36), (-8, 28), (-30, 24)); v.poly(p, '#f0cc88', '#b87830', 5 * s); E(-3, -4, 3, 2, '#c02020')
    elif kind == 'recur': S_(); slice_(v, x, y + 4 * s, s * .58); slice_(v, x, y + 6 * s, s * .32); slice_(v, x, y + 7 * s, s * .16)
@site
def quizgoblin():
    D = S + 'quizgoblin/'; G, L = '#3a8a10', '#c8f070'
    def V2(w, h, bg): v = V(w, h, bg); v.bgc = rgb(bg) + (255,) if bg else (0, 0, 0, 0); return v
    # page tile, logo with blinking goblin, buttons
    v = V(48, 48, '#98d838'); [v.t(12 + (i % 2) * 24, 12 + (i // 2) * 24, '?', 'Comic Sans MS Bold', 20, ['#8ccc2e', '#a4e046', '#a4e046', '#8ccc2e'][i], rot=[-12, 14, 8, -10][i]) for i in range(4)]; gif(v.out(), D + 'bg.gif', colors=12, transparent=False)
    fr = []
    for m in ('grin', 'grin', 'sleep', 'grin', 'shifty'):
        v = V(470, 104, '#5a1e8a'); [v.poly([(68, 60), (68 + 620 * math.cos(a), 60 + 620 * math.sin(a)), (68 + 620 * math.cos(a + .13), 60 + 620 * math.sin(a + .13))], '#6a2aa0') for a in np.arange(0, 6.28, .26)]; gob(v, 70, 62, .88, m)
        v.t(146, 40, 'Quiz', 'Comic Sans MS Bold', 50, '#1a0430', 'lm'); v.t(143, 37, 'Quiz', 'Comic Sans MS Bold', 50, '#ffe020', 'lm'); v.t(261, 40, 'Goblin', 'Comic Sans MS Bold', 50, '#1a0430', 'lm'); v.t(258, 37, 'Goblin', 'Comic Sans MS Bold', 50, '#90f030', 'lm'); v.t(150, 84, 'he knows what kind of toast you are', 'Comic Sans MS', 15, '#ffffff', 'lm'); fr.append(v.out())
    gif(fr, D + 'logo.gif', ms=[2200, 1200, 160, 1800, 900], colors=40, transparent=False)
    for n, m, h in (('g_grin', 'grin', None), ('g_shifty', 'shifty', None), ('g_sleep', 'sleep', None), ('g_mad', 'mad', None), ('g_oh', 'oh', None)): v = V(120, 86); gob(v, 60, 46, .78, m, h); gif(v.out(), D + n + '.gif', colors=24)
    v = V(96, 24, None); v.rect(0, 0, 96, 24, '#ff5a10', '#7a2000', 2, 7); v.t(48, 12, 'TAKE IT!', 'Arial Black', 11, '#ffffff'); a = v.out(); v = V(96, 24, None); v.rect(0, 0, 96, 24, '#ffd010', '#7a2000', 2, 7); v.t(48, 12, 'TAKE IT!', 'Arial Black', 11, '#7a2000'); gif([a, v.out()], D + 'take.gif', ms=500, colors=24)
    for n, t, c in (('hot', 'HOT', '#ff2000'), ('new', 'NEW!', '#2060ff')): a, b = [text(t, 'Arial Black', 12, k, outline='#ffff60', pad=2) for k in (c, '#ff90ff')]; gif([a, b], D + n + '.gif', ms=300, colors=16)
    for k in ('white', 'buttered', 'burnt', 'cinnamon', 'french', 'raisin', 'texas', 'rye', 'melba', 'heel', 'raw'): v = V2(170, 140, '#fff4b8'); [v.rect(a * 20, 0, a * 20 + 10, 140, '#ffe890') for a in range(9)]; toasty(v, 85, 72, 1.25, k); v.rect(0, 0, 170, 140, None, '#d8a840', 3); gif(v.out(), D + f'r_toast_{k}.gif', colors=40, transparent=False)
    for i, k in enumerate(('white', 'buttered', 'burnt', 'jam', 'diag', 'egg', 'fairy', 'swirl', 'bean', 'heel', 'bite', 'char', 'raisin', 'waffle', 'ohio', 'recur')): bg = ['#d8ecf8', '#f8e0ec', '#e4f4d8', '#f4ecd0'][i % 4]; v = V2(200, 170, bg); v.sh = '#b8bcc4'; v.ell(30, 124, 170, 158, '#ffffff', '#a8b0b8', 1.5); v.ell(46, 128, 154, 152, '#f0f4f8'); toasty(v, 100, 86, 1.45, k); jpg(v.out(), D + f't{i + 1:02d}.jpg', 62)
    # paper satellites: little record sleeves
    def sl(k, bg, f): v = V2(170, 140, '#f4f0e4'); v.ell(66, 12, 162, 128, '#181818'); v.ell(104, 60, 124, 80, '#c86040'); v.im.alpha_composite(V(1, 1).im) if 0 else None; v.rect(10, 12, 126, 128, bg); f(v); v.rect(10, 12, 126, 128, None, '#404040', 1); gif(v.out(), D + f'r_papersat_{k}.gif', colors=40, transparent=False)
    def stat(v): r = random.Random(1); [v.rect(x, y, x + 3, y + 3, r.choice(('#ffffff', '#202838', '#8ab0c8'))) for x in range(20, 116, 4) for y in range(28, 112, 4)]; v.poly([(50, 50), (86, 50), (98, 62), (90, 74), (82, 68), (82, 100), (54, 100), (54, 68), (46, 74), (38, 62)], '#f4f0e4', '#202838', 1.5)
    def kite(v): v.ell(20, 90, 70, 110, '#ffffff'); v.ell(50, 84, 110, 110, '#ffffff'); v.poly([(80, 24), (100, 50), (72, 76), (58, 42)], '#e05030', '#802010', 1.5); v.line([(80, 24), (72, 76)], '#802010', 1); v.line([(58, 42), (100, 50)], '#802010', 1); v.line([(72, 76), (60, 88), (68, 98), (48, 122)], '#404040', 1)
    def ohio(v): v.poly([(68, 128), (70, 74), (74, 74), (110, 128)], '#303848'); [v.ell(x, 28 + (x * 7) % 30, x + 2, 30 + (x * 7) % 30, '#ffffff') for x in range(16, 122, 9)]; v.ell(58, 86, 66, 94, '#fff8b0'); v.ell(76, 86, 84, 94, '#fff8b0'); v.poly([(62, 90), (20, 128), (60, 128)], (255, 248, 176, 70)); v.poly([(80, 90), (90, 128), (124, 128)], (255, 248, 176, 70)); v.rect(56, 78, 86, 90, '#182030')
    def xen(v): v.rect(10, 84, 126, 128, '#7a8a50'); v.poly([(40, 84), (40, 58), (54, 44), (68, 58), (68, 84)], '#a83020', '#501008', 1.5); v.rect(48, 66, 60, 84, '#501008'); v.line([(10, 120), (40, 104), (80, 110), (126, 88)], '#d8d0a8', 5); v.rect(96, 62, 98, 88, '#504030'); v.rect(84, 56, 116, 68, '#f8f4e0', '#504030', 1); v.t(100, 62, 'XENIA', 'Arial Bold', 7, '#504030')
    def pay(v): v.rect(44, 26, 92, 118, '#c8ccd0', '#404448', 2, 3); v.rect(50, 32, 86, 44, '#2040a0'); v.t(68, 38, 'PHONE', 'Arial Bold', 8, '#ffffff'); [v.rect(66 + i * 7, 54 + j * 8, 71 + i * 7, 60 + j * 8, '#f4f4f4', '#606060', .6) for i in range(3) for j in range(4)]; v.rect(49, 52, 58, 88, '#181818', None, 1, 4); v.line([(54, 88), (52, 108), (66, 112), (70, 96)], '#707880', 2); v.ell(74, 94, 86, 106, '#e0c060', '#806010', 1)
    def snow(v): v.rect(10, 100, 126, 128, '#ffffff'); v.ell(50, 80, 86, 112, '#ffffff', '#90a8b8', 1.5); v.ell(56, 56, 80, 80, '#ffffff', '#90a8b8', 1.5); v.ell(63, 64, 66, 67, '#202020'); v.ell(70, 64, 73, 67, '#202020'); v.poly([(68, 69), (80, 71), (68, 73)], '#f08020'); v.line([(54, 80), (84, 82)], '#d02030', 4); r = random.Random(3); [v.ell(x, y, x + 3, y + 3, '#ffffff') for x, y in [(r.uniform(14, 120), r.uniform(16, 96)) for _ in range(40)]]
    def waltz(v): [v.line([(18, 44 + i * 9), (118, 44 + i * 9)], '#503060', 1) for i in range(5)]; [(v.ell(x, y, x + 11, y + 8, '#503060'), v.line([(x + 10.4, y + 4), (x + 10.4, y - 24)], '#503060', 1.6)) for x, y in ((34, 72), (58, 62), (82, 66), (100, 52))]; v.t(68, 104, '3/4', 'Georgia Bold', 22, '#503060')
    def nite(v): v.ell(84, 24, 108, 48, '#f8f0c0'); v.ell(92, 20, 116, 44, '#283050'); [v.rect(a, b, a + w, 128, '#141828') for a, b, w in ((16, 92, 22), (42, 82, 18), (64, 96, 24), (92, 88, 28))]; v.rect(48, 92, 54, 99, '#ffe070'); v.line([(51, 82), (51, 60)], '#141828', 1.5); v.poly([(42, 60), (60, 60), (51, 52)], '#141828')
    for k, bg, f in (('static', '#8ab0c8', stat), ('kite', '#88c0e8', kite), ('ohio', '#101830', ohio), ('xenia', '#e8c888', xen), ('payphone', '#b85040', pay), ('snow', '#a8c8dc', snow), ('waltz', '#d8c0e4', waltz), ('goodnight', '#283050', nite)): sl(k, bg, f)
    # file icons on teal desktop
    def ic(k, lab, f):
        v = V2(170, 140, '#3a6ea5'); v.poly([(56, 18), (100, 18), (116, 34), (116, 100), (56, 100)], '#ffffff', '#404858', 1.5); v.poly([(100, 18), (100, 34), (116, 34)], '#c8d0dc', '#404858', 1.5); f(v); v.rect(50, 108, 122, 126, '#0a246a'); v.t(86, 117, lab, 'Tahoma', 12, '#ffffff'); gif(v.out(), D + f'r_filext_{k}.gif', colors=32, transparent=False)
    ic('exe', 'you.exe', lambda v: (v.rect(62, 44, 110, 84, '#d8d4c8', '#404040', 1), v.rect(62, 44, 110, 53, '#0a50d8'), v.ell(78, 56, 96, 74, '#101010'), v.line([(92, 58), (100, 48)], '#806020', 2), v.ell(98, 42, 106, 50, '#ffb020')))
    ic('txt', 'you.txt', lambda v: [v.line([(64, 42 + i * 8), (108 - (i * 13) % 22, 42 + i * 8)], '#404858', 1.6) for i in range(7)])
    ic('zip', 'you.zip', lambda v: (v.poly([(60, 46), (78, 46), (82, 52), (112, 52), (112, 92), (60, 92)], '#f8d860', '#806010', 1.5), [v.rect(82 + (i % 2) * 5, 52 + i * 4, 87 + (i % 2) * 5, 56 + i * 4, '#404040') for i in range(10)]))
    ic('mp3', 'track01.mp3', lambda v: (v.ell(66, 76, 80, 88, '#208030'), v.ell(90, 70, 104, 82, '#208030'), v.line([(79, 80), (79, 50), (103, 44), (103, 74)], '#208030', 3)))
    ic('gif', 'you.gif', lambda v: [v.pie(64, 46, 108, 90, i * 45, i * 45 + 45, c) for i, c in enumerate(('#ff2020', '#ff9020', '#ffe020', '#30c030', '#20c0c0', '#3050ff', '#9030e0', '#ff40b0'))])
    ic('bak', 'you_old.bak', lambda v: (v.rect(64, 48, 102, 88, '#d8d0c0', '#807860', 1), v.rect(70, 54, 108, 94, '#f0e8d4', '#807860', 1), v.t(89, 74, '1998', 'Arial Bold', 12, '#807860')))
    ic('tmp', '~you0A3.tmp', lambda v: (v.poly([(74, 46), (98, 46), (88, 66), (98, 88), (74, 88), (84, 66)], '#e8f0f8', '#606880', 1.5), v.poly([(78, 86), (94, 86), (86, 74)], '#e0b050')))
    ic('dat', 'you.dat', lambda v: v.t(86, 68, '?', 'Georgia Bold', 44, '#404040'))
    for k, h, m in (('tink', 'gog', 'grin'), ('grub', 'pot', 'grin'), ('snatch', 'sock', 'shifty'), ('odd', None, 'oh')): v = V2(170, 140, '#3a2a5a'); v.ell(20, 100, 150, 150, '#2a1c44'); gob(v, 85, 82, .95, m, h, skin={'tink': '#98b830', 'grub': '#7ac030', 'snatch': '#8a90d0', 'odd': '#50b0a0'}[k], dark='#14200c'); gif(v.out(), D + f'r_goblin_{k}.gif', colors=40, transparent=False)
    # drawers
    def dr(k, f): v = V2(170, 140, '#e8dcc4'); v.rect(6, 92, 164, 134, '#b88048', '#5a3810', 2); v.rect(68, 106, 102, 114, '#d8c8a0', '#5a3810', 1.5, 4); v.poly([(6, 92), (22, 26), (148, 26), (164, 92)], '#8a5c30', '#5a3810', 2); v.poly([(14, 90), (28, 32), (142, 32), (156, 90)], '#a87848'); f(v); gif(v.out(), D + f'r_drawer_{k}.gif', colors=40, transparent=False)
    dr('junk', lambda v: (v.rect(34, 42, 54, 50, '#303030'), v.rect(54, 44, 57, 48, '#d0a020'), v.ell(64, 40, 86, 60, '#e8d8a0', '#a08040', 1.5), v.ell(70, 45, 80, 55, '#a87848'), v.line([(96, 44), (126, 54)], '#c02020', 4), v.line([(120, 52), (134, 57)], '#a0a8b0', 2), v.rect(34, 62, 50, 82, '#f0d020', '#605010', 1), v.t(42, 72, '9V', 'Arial Bold', 7, '#605010'), v.line([(60, 72), (90, 68)], '#f080a0', 3), v.line([(62, 80), (88, 78)], '#60a0e0', 3), v.ell(100, 64, 114, 78, None, '#808890', 2.5), v.line([(112, 74), (132, 82)], '#808890', 3)))
    dr('silver', lambda v: [(v.rect(28 + i * 29, 34, 54 + i * 29, 88, '#c8a070', '#5a3810', 1), [f2(v, 34 + i * 29 + j * 7) for j in range(3)]) for i, f2 in enumerate((lambda v, x: (v.line([(x, 82), (x, 52)], '#d8dce4', 2), [v.line([(x - 2 + e * 2, 50), (x - 2 + e * 2, 40)], '#d8dce4', .9) for e in range(3)]), lambda v, x: (v.line([(x, 82), (x, 60)], '#d8dce4', 2), v.line([(x, 58), (x, 40)], '#eef0f8', 3.4)), lambda v, x: (v.line([(x, 82), (x, 54)], '#d8dce4', 2), v.ell(x - 3, 38, x + 3, 54, '#eef0f8')), lambda v, x: (v.line([(x, 82), (x, 64)], '#d8dce4', 2), v.ell(x - 2.4, 54, x + 2.4, 66, '#eef0f8'))))])
    dr('utensil', lambda v: (v.line([(30, 84), (70, 44)], '#c89858', 5), v.ell(62, 34, 82, 54, '#c89858'), v.line([(60, 86), (110, 60)], '#a8b0b8', 3), [v.ell(104 - i * 3, 44 - i, 132 + i, 68 + i, None, '#a8b0b8', 1.3) for i in range(3)], v.line([(96, 86), (134, 78)], '#303840', 4), v.rect(120, 68, 144, 84, '#303840'), [v.line([(124 + i * 5, 70), (124 + i * 5, 82)], '#a87848', 1.5) for i in range(4)]))
    dr('towel', lambda v: [(v.rect(36 + i * 34, 38, 66 + i * 34, 84, c, '#606060', 1, 2), [v.line([(38 + i * 34, 48 + j * 10), (64 + i * 34, 48 + j * 10)], '#ffffff', 2) for j in range(4)] if i != 1 else v.t(85, 60, 'VT', 'Georgia Bold', 14, '#ffffff')) for i, c in enumerate(('#c03040', '#408050', '#4068b0'))])
    dr('bags', lambda v: [v.ell(x, y, x + 40, y + 30, c, '#b0b0c0', 1) for x, y, c in [(random.Random(i).uniform(18, 110), random.Random(i + 50).uniform(20, 64), ('#ffffff', '#f4f4ff', '#fff0f0', '#f0fff4')[i % 4]) for i in range(24)]])
    dr('menu', lambda v: [(v.rect(32 + i * 20, 38 + (i % 2) * 6, 66 + i * 20, 84 - (i % 3) * 4, c, '#604020', 1), v.t(49 + i * 20, 50 + (i % 2) * 6, t, 'Arial Bold', 7, '#604020')) for i, (c, t) in enumerate((('#f8f0c0', 'THAI'), ('#f0c0b0', 'PIZZA'), ('#c8e8c0', 'WOK'), ('#f8d8f0', 'SUBS'), ('#ffffff', 'DELI')))])
    def em(k, bg, f): v = V2(170, 140, '#14101c'); v.poly([(85, 8), (150, 30), (142, 96), (85, 134), (28, 96), (20, 30)], bg, '#d8b060', 3); f(v); gif(v.out(), D + f'r_lantern_{k}.gif', colors=40, transparent=False)
    em('wick', '#5a4a18', lambda v: (v.rect(76, 62, 94, 108, '#f4ecd0', '#a09060', 1.5), v.line([(85, 62), (85, 52)], '#302010', 2), v.poly([(85, 22), (97, 46), (85, 56), (73, 46)], '#ffc030'), v.poly([(85, 34), (91, 47), (85, 54), (79, 47)], '#fff8c0')))
    em('cinder', '#5a1808', lambda v: (v.poly([(85, 24), (112, 60), (106, 98), (85, 110), (64, 98), (58, 60), (72, 70)], '#ff6010'), v.poly([(86, 52), (100, 78), (86, 104), (72, 80)], '#ffd040')))
    em('warden', '#2c3844', lambda v: (v.poly([(85, 30), (116, 42), (110, 86), (85, 110), (60, 86), (54, 42)], '#8898a8', '#d8e0e8', 2), v.line([(85, 36), (85, 104)], '#d8e0e8', 3), v.line([(58, 60), (112, 60)], '#d8e0e8', 3)))
    em('moth', '#281c38', lambda v: ([v.poly([(85 + m * 3, 60), (85 + m * 46, 34), (85 + m * 50, 64), (85 + m * 24, 78)], '#8a78a0', '#c8b8d8', 1.5) for m in (-1, 1)], [v.poly([(85 + m * 3, 70), (85 + m * 32, 82), (85 + m * 20, 104)], '#6a5a80', '#c8b8d8', 1.5) for m in (-1, 1)], [v.ell(85 + m * 34 - 5, 46, 85 + m * 34 + 5, 56, '#f0d060') for m in (-1, 1)], v.ell(80, 46, 90, 100, '#c8b8d8'), [v.line([(85, 48), (85 + m * 12, 30)], '#c8b8d8', 1.5) for m in (-1, 1)]))
    # error dialogs
    def dlg(k, title, lines, btn, icon='x', bg='#3a6ea5'):
        v = V2(260, 120, bg); v.rect(10, 12, 250, 108, '#ece9d8', '#0831d9', 2, 4); v.rect(10, 12, 250, 32, '#0a50e0', None, 1, 4); v.t(18, 22, title, 'Trebuchet MS Bold', 10, '#ffffff', 'lm'); v.rect(232, 15, 246, 29, '#e04020', '#ffffff', 1, 2); v.t(239, 22, 'X', 'Arial Bold', 9, '#ffffff')
        if icon == 'x': v.ell(22, 42, 46, 66, '#e03020', '#801008', 1); v.line([(29, 49), (39, 59)], '#ffffff', 3); v.line([(39, 49), (29, 59)], '#ffffff', 3)
        else: v.poly([(34, 40), (49, 66), (19, 66)], '#ffd820', '#806000', 1); v.t(34, 57, icon, 'Arial Bold', 15, '#000000')
        [v.t(56, 48 + i * 13, l, 'Tahoma', 10, '#000000', 'lm') for i, l in enumerate(lines)]; [(v.rect(130 - len(btn) * 32 + i * 64 + 4, 84, 130 - len(btn) * 32 + i * 64 + 60, 101, '#f4f3ee', '#003c74', 1, 2), v.t(130 - len(btn) * 32 + i * 64 + 32, 92.5, b, 'Tahoma', 10, '#000000')) for i, b in enumerate(btn)]; gif(v.out(), D + f'r_error_{k}.gif', colors=40, transparent=False)
    dlg('illegal', 'You', ['This program has performed an', 'illegal operation and will be', 'thinking about it all night.'], ['OK']); dlg('notresp', 'You (Not Responding)', ['You are not responding.', 'To return to you and wait,', 'press Cancel.'], ['End Now', 'Cancel'], '!', '#9ab0c8'); dlg('sure', 'Confirm Delete', ['Are you sure you want to', 'delete this?', 'Are you really?'], ['Yes', 'No'], '?'); dlg('dll', 'you.exe - Unable To Locate', ['This person failed to start', 'because THEM.DLL was not', 'found.'], ['OK'])
    v = V2(260, 120, '#ffffff'); v.rect(0, 0, 260, 120, None, '#808080', 1); v.ell(14, 14, 34, 34, '#ffffff', '#2060c0', 2); v.t(24, 24, 'i', 'Georgia Bold', 14, '#2060c0'); v.t(42, 24, 'The page cannot be displayed', 'Verdana', 11, '#000000', 'lm'); v.line([(14, 42), (246, 42)], '#c0c0c0', 1); [v.t(14, 56 + i * 13, t, 'Verdana', 8, '#404040', 'lm') for i, t in enumerate(('The person you are looking for is currently', 'unavailable. They might be out, or you may', 'need to adjust your settings.', '- Click Refresh, or try them again later.'))]; gif(v.out(), D + 'r_error_page.gif', colors=24, transparent=False)
    v = V2(260, 120, '#0000a8'); v.rect(104, 14, 156, 26, '#a8a8a8'); v.t(130, 20, 'YOU', 'Courier New Bold', 11, '#0000a8'); [v.t(14, 42 + i * 14, t, 'Courier New Bold', 9, '#ffffff', 'lm') for i, t in enumerate(('A fatal feeling 0E has occurred at 2:14', 'AM. All unsaved work will be brought up', 'later.', '', '        Press any key to apologize _'))]; gif(v.out(), D + 'r_error_bsod.gif', colors=16, transparent=False)
    for i, k in enumerate((5, 12, 20, 99)):
        v = V2(260, 90, '#202028'); [v.rect(12 + j * 12, 20, 22 + j * 12, 56, (['#40d040', '#a0e030', '#f0e020', '#f0a020', '#f03020'][j // 4]) if j < [3, 8, 14, 20][i] else '#383840') for j in range(20)]; v.t(130, 73, ['GO OUTSIDE', 'ONE MORE PAGE', 'DRINK SOME WATER', 'WELCOME HOME'][i], 'Courier New Bold', 15, '#60ff60'); gif(v.out(), D + f'r_addict_{k}.gif', colors=24, transparent=False)
    def person(v, x, sq):
        sk = '#f0c8a0' if sq == 0 else '#d890b0' if sq == 1 else '#e07090'; 
        if sq == 2: v.poly([(x - 20, 46), (x, 4), (x + 20, 46)], sk, '#702040', 1.5); v.poly([(x - 12, 24), (x - 30, 34), (x - 15, 38)], sk, '#702040', 1.5); v.poly([(x + 12, 24), (x + 30, 34), (x + 15, 38)], sk, '#702040', 1.5)
        v.ell(x - 20, 24, x + 20, 68, sk, '#702040', 1.5); [v.ell(x + m * 9 - 6, 38, x + m * 9 + 6, 50, '#ffffff', '#302020', 1) for m in (-1, 1)]; [v.ell(x + m * 9 - 2.6, 41, x + m * 9 + 2.6, 47, '#101010') for m in (-1, 1)]; v.arc(x - 8, 48, x + 8, 60, 20, 160, '#702040', 1.5)
        if sq < 2: v.pie(x - 22, 18, x + 22, 56, 190, 350, '#503010')
        v.poly([(x - 30, 112), (x - 24, 74), (x + 24, 74), (x + 30, 112)], '#f4f8ff', '#506080', 1.5); v.poly([(x - 4, 74), (x + 4, 74), (x + 6, 100), (x, 108), (x - 6, 100)], '#c02030')
        if sq: [v.line([(x + m * 24, 80 + i * 7), (x + m * (40 + i * 7), 88 + i * 8), (x + m * (34 + i * 9), 104 + i * 5)], sk, 6 - i) for m in (-1, 1) for i in range(4 if sq == 2 else 1)]
        else: [v.line([(x + m * 26, 80), (x + m * 38, 108)], '#f4f8ff', 8) for m in (-1, 1)]
        v.rect(0, 112, 170, 140, '#a88050', '#604020', 1); v.rect(x + 34, 94, x + 46, 112, '#ffffff', '#506080', 1)
    for i, k in enumerate((4, 11, 99)): v = V2(170, 140, '#b8c8c0'); [v.line([(x, 0), (x, 112)], '#a8b8b0', 1) for x in range(0, 170, 34)]; person(v, 80, i); gif(v.out(), D + f'r_squid_{k}.gif', colors=40, transparent=False)
    for k in ('dial', 'squeal', 'bong', 'kshh', 'quiet'):
        v = V2(260, 90, '#001808'); [v.line([(x, 0), (x, 90)], '#003818', .6) for x in range(0, 260, 20)]; [v.line([(0, y), (260, y)], '#003818', .6) for y in range(5, 90, 20)]; r = random.Random(5)
        def w(x):
            if k == 'dial': return math.sin(x * (.5 + (x // 36 % 3) * .25)) * 24 if x % 36 < 24 else 0
            if k == 'squeal': return math.sin(x * 1.1) * (6 + x / 260 * 30)
            if k == 'bong': return math.sin(x * .45) * 38 * math.exp(-(x % 86) / 26)
            if k == 'kshh': return r.uniform(-38, 38)
            return r.uniform(-36, 36) * max(0, 1 - x / 40)
        v.line([(x / 2, 45 - w(x / 2)) for x in range(0, 520)], '#40ff70', 1.4); gif(v.out(), D + f'r_modem_{k}.gif', colors=24, transparent=False)
    # user quizzes: what the kids made in Paint
    for k, t, c in ((4, 'who r u', '#ffd0e8'), (9, 'ur ok!!', '#ffb0d8'), (99, '*BFF 4 LYFE*', '#ff90c8')):
        fr = []
        for f in range(3): v = V2(260, 70, c); r = random.Random(f + 3); [v.t(r.uniform(6, 254), r.uniform(6, 64), '*', 'Arial Bold', r.choice((14, 20, 26)), '#ffffff') for _ in range(18)]; v.t(130, 35, t, 'Comic Sans MS Bold', 30, ('#c01080', '#8020c0', '#e03090')[f]); v.rect(0, 0, 260, 70, None, '#c01080', 3); fr.append(v.out())
        gif(fr, D + f'r_lisa_{k}.gif', ms=260, colors=24, transparent=False)
    fr = []
    for f in range(2): im = Image.new('RGBA', (260, 90), ((0, 0, 0, 255), (255, 0, 0, 255))[f]); put(im, text('N00B', 'Impact', 66, ('#ff0000', '#ffff00')[f], aa=False), 'c', 'c'); fr.append(im)
    gif(fr, D + 'r_noob_noob.gif', ms=200, colors=8, transparent=False)
    for k in ('left', 'right'):
        v = V2(170, 140, '#dce4e8'); m = 1 if k == 'left' else -1; X = lambda a: 85 + m * a; c, o = ('#4a5c80', '#242e44') if k == 'left' else ('#8a5430', '#442410'); B = lambda a0, y0, a1, y1: v.rect(min(X(a0), X(a1)), y0, max(X(a0), X(a1)), y1, c, o, 1.5, 7)
        for a, t in ((-26, 30), (-11, 18), (4, 22), (19, 34)): B(a, t, a + 14, 84)
        v.poly([(X(26), 84), (X(48), 58), (X(54), 66), (X(36), 104)], c, o, 1.5); v.rect(min(X(-26), X(33)), 66, max(X(-26), X(33)), 108, c, None, 1, 6); v.rect(min(X(-24), X(31)), 104, max(X(-24), X(31)), 128, '#c8ccd4', o, 1.5, 2); [v.line([(X(-18 + i * 8), 107), (X(-18 + i * 8), 125)], '#9aa0ac', 1.5) for i in range(6)]; gif(v.out(), D + f'r_glove_{k}.gif', colors=24, transparent=False)
    def doll(v, x, hair, dress, tail=0):
        v.ell(x - 18, 16, x + 18, 58, hair); v.rect(x - 18, 36, x + 18, 84, hair, None, 1, 6); v.ell(x - 11, 22, x + 11, 48, '#f8d8c0', '#805040', 1); v.ell(x - 7, 33, x - 3, 38, '#204080'); v.ell(x + 3, 33, x + 7, 38, '#204080'); v.arc(x - 4, 36, x + 4, 44, 20, 160, '#c04060', 1.2); v.line([(x - 9, 56), (x - 18, 80)], '#f8d8c0', 4); v.line([(x + 9, 56), (x + 18, 80)], '#f8d8c0', 4); v.poly([(x - 9, 50), (x + 9, 50), (x + 7, 72), (x - 7, 72)], dress)
        if tail: v.poly([(x - 9, 70), (x + 9, 70), (x + 6, 104), (x + 20, 124), (x, 116), (x - 20, 124), (x - 6, 104)], '#40c0a0', '#108060', 1)
        else: v.poly([(x - 7, 70), (x + 7, 70), (x + 20, 102), (x - 20, 102)], dress); v.line([(x - 6, 102), (x - 6, 122)], '#f8d8c0', 4); v.line([(x + 6, 102), (x + 6, 122)], '#f8d8c0', 4)
    v = V2(170, 140, '#ffd8d8'); doll(v, 85, '#808080', '#a0a0a0'); v.ell(30, 16, 140, 126, None, '#e01020', 9); v.line([(48, 32), (122, 110)], '#e01020', 9); gif(v.out(), D + 'r_adopt_5.gif', colors=32, transparent=False)
    v = V2(170, 140, '#e8dcff'); doll(v, 85, '#a06020', '#7060d0'); v.t(85, 132, '(c) pixie_kay', 'Verdana', 8, '#6040a0'); gif(v.out(), D + 'r_adopt_11.gif', colors=32, transparent=False)
    v = V2(170, 140, '#c8ecff'); [v.ell(x, y, x + r, y + r, '#ffffff', '#80c0e0', 1) for x, y, r in ((20, 30, 10), (34, 70, 6), (136, 40, 12), (128, 90, 7), (24, 104, 8))]; doll(v, 85, '#d04020', '#f080c0', 1); v.t(85, 132, '(c) pixie_kay', 'Verdana', 8, '#2070a0'); gif(v.out(), D + 'r_adopt_99.gif', colors=32, transparent=False)
    for i, c in enumerate(('#ff6080', '#40a0ff', '#50c040', '#ffb020')): v = V2(170, 100, c); gob(v, 85, 56, .8, ('grin', 'shifty', 'oh', 'sleep')[i]); gif(v.out(), D + f'my_{i}.gif', colors=32, transparent=False)

if __name__ == '__main__':
    want = sys.argv[1:] or list(SITES)
    for w in want: SITES[w](); print(w, len(os.listdir(out(S + w + '/x').rsplit('/', 1)[0])), 'files', sum(os.path.getsize(os.path.join(ROOT, S, w, f)) for f in os.listdir(os.path.join(ROOT, S, w))) // 1024, 'KB')
