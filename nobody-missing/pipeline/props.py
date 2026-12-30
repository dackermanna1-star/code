"""Paper, lettering and hand props drawn in vector."""
from rig import *
@functools.lru_cache(maxsize=60)
def font(n, sz):
    f = skia.Font(skia.Typeface.MakeFromFile({'bob': f'{R}/fonts/nothing-you-could-do-400.ttf', 'mom': f'{R}/fonts/homemade-apple-400.ttf', 'kid': f'{R}/fonts/reenie-beanie-400.ttf', 'type': f'{R}/fonts/special-elite-400.ttf', 'form': f'{R}/fonts/courier-prime-700.ttf', 'formr': f'{R}/fonts/courier-prime-400.ttf', 'sign': f'{R}/fonts/overpass-900.ttf', 'signr': f'{R}/fonts/overpass-700.ttf', 'slab': f'{R}/fonts/alfa-slab-one-400.ttf', 'dirt': f'{R}/fonts/rubik-dirt-400.ttf'}[n]), sz); f.setSubpixel(True); f.setEdging(skia.Font.Edging.kAntiAlias); return f
def text(c, s, x, y, n, sz, cl=INKC, a=255, align=0., track=0., bold=0.):
    f = font(n, sz); w = f.measureText(s) + track * (len(s) - 1); x -= w * align; p = fill(cl, a)
    if bold: p.setStyle(skia.Paint.kStrokeAndFill_Style); p.setStrokeWidth(bold); p.setStrokeJoin(skia.Paint.kRound_Join)
    if track:
        for ch in s: c.drawString(ch, x, y, f, p); x += f.measureText(ch) + track
    else: c.drawString(s, x, y, f, p)
    return w
def write(c, s, x, y, n, sz, u, cl=(38, 44, 86), **k):
    """handwriting appearing stroke by stroke (left to right wipe)"""
    f = font(n, sz); w = f.measureText(s); c.save(); c.clipRect(skia.Rect.MakeLTRB(x - 20, y - sz * 1.6, x + (w + 20) * min(max(u, 0), 1), y + sz * 1.2), skia.ClipOp.kIntersect, True); text(c, s, x, y, n, sz, cl, **k); c.restore(); return x + w * min(max(u, 0), 1)
def sheet(c, w, h, cl=(246, 242, 228), rules=0, margin=0, lw=4., torn=True, seed=1, shade=.1):
    r = np.random.RandomState(seed); P = [(0, 0), (w, 0), (w, h), (0, h)]; E = []
    for i in range(4):
        a, b = np.array(P[i], float), np.array(P[(i + 1) % 4], float); n = 9; q = [a + (b - a) * j / n + (r.randn(2) * (3.2 if torn and i == 0 else .8)) for j in range(n)]; E += q
    p = skia.Path(); p.addPoly(pts(E), True); c.drawPath(p, skia.Paint(Color=col((20, 16, 24), 70), AntiAlias=True, MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 9))) ; c.drawPath(p, fill(cl)); c.save(); c.clipPath(p, skia.ClipOp.kIntersect, True)
    if rules:
        y = rules * 1.6
        while y < h: c.drawLine(0, y, w, y, line(1.6, (150, 176, 206), 150)); y += rules
    if margin: c.drawLine(margin, 0, margin, h, line(1.8, (214, 120, 120), 150))
    c.drawPaint(skia.Paint(Shader=skia.GradientShader.MakeLinear([skia.Point(0, 0), skia.Point(w, h)], [col((90, 70, 50), 0), col((90, 70, 50), 255 * shade)]))); c.restore(); c.drawPath(p, line(lw)); return p
def crease(c, w, y, a=90): c.drawLine(0, y, w, y + 3, line(3, (120, 104, 84), a)); c.drawLine(0, y + 4, w, y + 7, line(3, (255, 255, 250), a))
NOTE = ["Forty Tannery Road.", "Come today, before supper.", "Don't tell Mom."]
def note(c, folded=False, w=830, h=620):
    """origin = top-left; the top third is what she hides"""
    if not folded:
        sheet(c, w, h, rules=52, margin=88, seed=4); y = 126; text(c, "You weren't the one", 118, y, 'bob', 58, (34, 40, 84), bold=1.2); text(c, "they pulled out.", 118, y + 78, 'bob', 58, (34, 40, 84), bold=1.2); crease(c, w, 236)
        for i, l in enumerate(NOTE): text(c, l, 118, 330 + i * 86, 'bob', 52, (34, 40, 84), bold=1.)
    else:
        c.save(); c.translate(0, 236); c.clipRect(skia.Rect.MakeLTRB(-20, -40, w + 20, h)); sheet(c, w, h - 236, rules=52, margin=88, seed=5, torn=False)
        for i, l in enumerate(NOTE): text(c, l, 118, 94 + i * 86, 'bob', 52, (34, 40, 84), bold=1.)
        p = skia.Path(); p.addPoly(pts([(0, 0), (w, 0), (w - 6, 26), (4, 22)]), True); c.drawPath(p, fill((226, 218, 198))); c.drawPath(p, line(3.4)); c.restore()
def form(c, u=(9,) * 6, page=1, w=1000, h=1240):
    """REQUEST FOR REPLACEMENT; u = seconds since each handwritten field starts to matter (all visible by default)"""
    sheet(c, w, h, (238, 232, 206), torn=False, seed=6, shade=.16); B = (44, 40, 44)
    def field(lb, val, y, x=70, wd=860, fn='type', sz=44, cl=(40, 38, 60)): text(c, lb, x, y - 46, 'form', 20, (96, 88, 84)); c.drawLine(x, y + 10, x + wd, y + 10, line(2, (120, 110, 100))); text(c, val, x + 14, y, fn, sz, cl)
    text(c, 'TOWN OF DERRY, MAINE', w / 2, 84, 'form', 30, B, align=.5, track=3); text(c, 'PARKS AND RECREATION', w / 2, 122, 'form', 22, (96, 88, 84), align=.5, track=2)
    if page == 1:
        text(c, 'REQUEST FOR REPLACEMENT', w / 2, 200, 'slab', 50, B, align=.5); c.drawLine(70, 226, w - 70, 226, line(5)); text(c, 'FORM 11-C   (IN TRIPLICATE)', w / 2, 262, 'formr', 21, (96, 88, 84), align=.5)
        field('CHILD', 'TIBBETTS, ROBERTA', 360); field('PREVIOUS REPLACEMENTS', 'SEE PAGE 2', 480); field('REASON FOR REQUEST', 'REMEMBERS', 610, sz=54); field('DATE NEEDED', 'TODAY, BEFORE SUPPER', 740)
        for i, (q, on) in enumerate((('DOES NOT SUSPECT', 0), ('SUSPECTS', 0), ('REMEMBERS', 1))): x = 84 + i * 300; c.drawRect(skia.Rect.MakeXYWH(x, 800, 28, 28), line(3)); text(c, q, x + 42, 823, 'formr', 23, B); on and c.drawPath(taper([(x + 2, 812), (x + 11, 826), (x + 38, 788)], 7, .6, .3), fill((40, 48, 110)))
        text(c, 'PARENT OR GUARDIAN', 70, 906, 'form', 20, (96, 88, 84)); c.drawLine(70, 1040, 930, 1040, line(2.4, (90, 80, 76))); text(c, 'Linda Tibbetts', 110, 1022, 'mom', 84, (30, 42, 110), bold=.8); text(c, 'PAGE 1 OF 2', w - 70, 1196, 'formr', 22, (96, 88, 84), align=1.)
        c.save(); c.translate(780, 1120); c.rotate(-11); c.drawRoundRect(skia.Rect.MakeLTRB(-150, -42, 130, 32), 8, 8, line(5, (168, 44, 40), 190)); text(c, 'APPROVED', -10, 14, 'dirt', 44, (168, 44, 40), 200, align=.5); c.restore()
    else:
        text(c, 'PREVIOUS REQUESTS, THIS GUARDIAN', w / 2, 200, 'slab', 38, B, align=.5); c.drawLine(70, 226, w - 70, 226, line(5)); R_ = [('2016', 'ICE'), ('2018', 'REMEMBERS'), ('2020', 'REMEMBERS'), ('2021', 'REMEMBERS'), ('2023', 'REMEMBERS'), ('2024', 'REMEMBERS')]
        for i, (a, b) in enumerate(R_): y = 310 + i * 116; text(c, a, 80, y, 'type', 40, B); text(c, b, 214, y, 'type', 40, B); text(c, 'Linda Tibbetts', 540, y, 'mom', 48, (30, 42, 110), bold=.6); c.drawLine(70, y + 26, 930, y + 26, line(1.6, (150, 140, 126)))
        c.drawRect(skia.Rect.MakeLTRB(70, 990, 930, 1120), line(4)); text(c, 'METHOD OF COLLECTION', 96, 1028, 'form', 22, (96, 88, 84)); text(c, 'SUPPER', 500, 1092, 'type', 72, (150, 40, 36), align=.5)
        text(c, 'PAGE 2 OF 2', w - 70, 1196, 'formr', 22, (96, 88, 84), align=1.)
def card(c, name='PELLETIER, AUGUSTE', rows=(('FINISHED', 'JULY 2018'), ('CAUSE', 'COLD'), ('DEFECTS', 'WHISTLES')), w=620, h=380):
    sheet(c, w, h, (236, 224, 190), torn=False, seed=9, lw=4.5); text(c, 'DERRY FIXTURE & DISPLAY CO.', w / 2, 50, 'form', 22, (110, 90, 76), align=.5, track=1); c.drawLine(34, 66, w - 34, 66, line(3)); text(c, name, 40, 128, 'type', 44)
    for i, (a, b) in enumerate(rows): y = 206 + i * 66; text(c, a, 40, y, 'form', 22, (110, 90, 76)); text(c, b, 210, y + 4, 'type', 42, (150, 40, 36) if a == 'DEFECTS' else INKC)
    c.drawCircle(w / 2, 20, 9, fill((60, 44, 40)))
def kylenote(c, w=640, h=400, u=9.):
    sheet(c, w, h, rules=52, seed=12); text(c, 'Kyle had the shits.', 70, 150, 'kid', 74, (60, 40, 90), bold=1.); text(c, 'God bless.', 70, 244, 'kid', 74, (60, 40, 90), bold=1.); text(c, 'Donna', 380, 330, 'kid', 66, (60, 40, 90), bold=1.)
def mininote(c, st, w=150, h=118):                                          # held in a hand
    c.save(); c.translate(-w / 2, -10); sheet(c, w, h, rules=15, lw=4.4, seed=3, torn=False)
    for i in range(4): c.drawPath(taper([(18, 28 + i * 21), (60, 25 + i * 21), (96, 30 + i * 21), (128 - (i % 2) * 30, 27 + i * 21)], 3.4, .4, .4), fill((44, 50, 96)))
    c.restore()
def artprop(name, s=1., rot=0, dx=0, dy=0, flip=False):
    """image prop for a hand; origin centred"""
    p = f'{ART}/prop/{name}.png'
    def d(c, st): im = tex(p)[0]; c.save(); c.rotate(rot); c.scale(-s if flip else s, s); c.drawImage(im, -im.width() / 2 + dx, -im.height() / 2 + dy, SMP); c.restore()
    return d

def pencil(c, tip, ang, L, w=17):
    """tip = writing point; ang = direction of the shaft away from the tip (0 = right, 90 = up)"""
    c.save(); c.translate(*map(float, tip)); c.rotate(float(-ang + 90)); q = lambda y0, y1, cl: (c.drawRect(skia.Rect.MakeLTRB(-w / 2, -y1, w / 2, -y0), fill(cl)), c.drawRect(skia.Rect.MakeLTRB(-w / 2, -y1, w / 2, -y0), line(4)))
    q(30, L - 34, (232, 172, 52)); q(L - 34, L - 20, (190, 190, 186)); q(L - 20, L, (222, 128, 122)); p = skia.Path(); p.addPoly(pts([(-w / 2, -30), (0, 0), (w / 2, -30)]), True); c.drawPath(p, fill((236, 206, 160))); c.drawPath(p, line(4)); p = skia.Path(); p.addPoly(pts([(-w / 6, -10), (0, 0), (w / 6, -10)]), True); c.drawPath(p, fill((40, 36, 40))); c.drawLine(w * .12, -32, w * .12, -L + 36, line(2, (180, 120, 30))); c.restore()
