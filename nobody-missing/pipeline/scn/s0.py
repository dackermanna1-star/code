"""0 - UNDER THE ICE / 1 - TITLE / 2 - BEDROOM"""
from kit import *
KID = dict(x=880, y=800, h=150)
def spr(name): return tex(f'{ART}/prop/{name}.png')[0]
def cut(c, name, x, y, h, rot=0, flip=False, a=1., anchor=1.):
    im = spr(name); k = h / im.height(); c.save(); c.translate(float(x), float(y)); c.rotate(float(rot)); c.scale(-k if flip else k, k); c.drawImage(im, -im.width() / 2, -im.height() * anchor, SMP, skia.Paint(Alphaf=a)); c.restore()
def hairlock(c, x0, y0, L, ang, t, w, cl, k):
    P = []; a = ang; x, y = x0, y0
    for i in range(9): P.append((x, y)); a2 = a + .38 * math.sin(t * .8 + i * .55 + k) + .05 * i * math.sin(k); x += L / 8 * math.cos(a2); y += L / 8 * math.sin(a2)
    c.drawPath(taper(P, w + 9, .9, .05, 34), fill(INKC)); c.drawPath(taper(P, w, .9, .04, 34), fill(cl))
def build():
    s = shot('s001', 'pond', None, room='head', cam=(960, 620, 1.1), hand=.4); s.move(0, 960, 600, 1.0, 6.5); s.fadein = 1.0; T = LIP.get('b001', {}).get('dur', 3.6); t0 = 1.7; seq = LIP.get('b001', {}).get('seq', []); fall = t0 + (T * .55)
    def kid(c, t):
        x = KID['x'] + 38 * min(t, fall); st = abs(math.sin(min(t, fall) * 5.2)); y = KID['y'] - 7 * st; q = t - fall
        if q > 0:                                                            # no scream, no slapstick pause: she is simply gone
            p = skia.Path(); p.addPoly(pts([(x - 92, KID['y'] - 4), (x - 60, KID['y'] - 24), (x - 6, KID['y'] - 17), (x + 40, KID['y'] - 28), (x + 88, KID['y'] - 6), (x + 60, KID['y'] + 20), (x + 8, KID['y'] + 15), (x - 50, KID['y'] + 24)]), True); c.drawPath(p, fill((20, 32, 40))); c.drawPath(p, line(5)); c.save(); c.clipRect(skia.Rect.MakeLTRB(0, 0, W, KID['y'])); q < .3 and cut(c, 'p_kid_back', x, y + 2400 * q * q + 30, KID['h'], 0); c.restore()
            for i in range(14): r = np.random.RandomState(i); u = q / (.5 + .3 * r.rand()); 0 < u < 1 and c.drawCircle(float(x + (r.rand() - .5) * 260 * u), float(KID['y'] - 170 * r.rand() * 4 * u * (1 - u)), float(5 * (1 - u) + 1), fill((240, 248, 252)))
            for i in range(5): a = i * 1.26 + .3; r = 100 + 240 * min(1, q * 3) * (.6 + .4 * math.sin(i * 3)); c.drawPath(taper([(x + 80 * math.cos(a), KID['y'] + 20 * math.sin(a)), (x + r * .6 * math.cos(a + .1), KID['y'] + r * .16 * math.sin(a + .1)), (x + r * math.cos(a), KID['y'] + r * .27 * math.sin(a))], 5, .8, .1), fill(INKC))
        else: shadow(c, x, KID['y'] + 2, 50, 9, .28); cut(c, 'p_kid_back', x, y, KID['h'], 3.5 * math.sin(t * 5.2))
    s.draw(1, kid); s.over(lambda c, t: snow(c, t, 130)); s.sfx(0, 'wind', .4); s.sfx(.2, 'steps_snow', .3); s.sfx(fall - .5, 'ice_crack', .5); s.sfx(fall, 'ice_break', .8); s.say(None, t0, 'b001'); s.tail = 1.0; s.grade = grade_day
    s = shot('s002', 'pond_hole', None, room='head', cam=(960, 540, 1.0), hand=1.6); s.move(0, 960, 560, 1.16, 5.5)
    def rescue(c, t):                                                        # sleeves, a rope, one red mitten
        for i, (x0, dx, ph, cl) in enumerate(((420, 330, 0, (98, 66, 52)), (1520, -330, .4, (58, 70, 92)))):
            u = smooth((t - .5 - ph) / .5); y1 = lerp(-160, 470, u) - 210 * smooth((t - 2.9) / .9); P = [(x0, -260), (x0 + dx * .5, y1 * .5 - 60), (x0 + dx, y1)]; c.drawPath(taper(P, 150, 1, .9), fill(INKC)); c.drawPath(taper(P, 132, 1, .9), fill(cl)); hand(c, (x0 + dx, y1 - 14), -14 if dx > 0 else 14, 'fist' if t > 1.6 else 'spread', 1 if dx > 0 else -1, 3.0, (226, 170, 150), 6)
    s.draw(1, rescue); s.over(lambda c, t: snow(c, t, 90, s=1.5)); s.sfx(-.4, 'crowdscream1|far', .16); s.sfx(0, 'wind', .35); s.say(None, .15, 'b002'); s.tail = .1; s.grade = grade_cold
    s = shot('s003', None, None, room='head', cam=(960, 540, 1.15), hand=.5); s.move(0, 960, 500, 1.0, 5.4, 'soft'); nw = tex(f'{ART}/prop/c_news.png')[0]
    def paper(c, t):
        c.drawPaint(fill((112, 92, 76))); u = 1 - (1 - min(1, t / .42)) ** 3; c.save(); c.translate(960, 560); c.rotate(-7 + 420 * (1 - u)); k = .1 + .9 * u; c.scale(k, k); c.translate(-640, -500); sheet(c, 1280, 1240, (232, 226, 208), torn=False, seed=8, lw=5); text(c, 'THE DERRY LEDGER', 640, 104, 'slab', 78, align=.5); c.drawLine(50, 128, 1230, 128, line(5)); text(c, 'SATURDAY, JANUARY 16, 2016', 60, 160, 'form', 22); text(c, 'WEATHER: YES', 1220, 160, 'form', 22, align=1); c.drawLine(50, 176, 1230, 176, line(3)); text(c, 'MIRACLE GIRL GETS HAM', 640, 282, 'sign', 92, align=.5); im = nw; kk = 700 / im.width(); c.save(); c.translate(60, 330); c.scale(kk, kk); c.drawImage(im, 0, 0, SMP, skia.Paint(ColorFilter=skia.ColorFilters.Matrix(matrix((1, .98, .92), 0.)))); c.drawRect(skia.Rect.MakeWH(im.width(), im.height()), line(6 / kk)); c.restore()
        text(c, 'Local uncle: "I just grabbed what I saw."', 60, 890, 'formr', 25); [c.drawLine(800, 356 + i * 27, 1220 - (i % 5 == 4) * 150, 356 + i * 27, line(6, (150, 142, 128))) for i in range(20)]; [c.drawLine(60, 940 + i * 27, 1220 - (i % 4 == 3) * 300, 940 + i * 27, line(6, (150, 142, 128))) for i in range(10)]; c.restore()
    s.draw(1, paper); s.sfx(0, 'whoosh2', .4); s.sfx(.36, 'paper', .5); s.say(None, .45, 'b003'); s.tail = .15; s.grade = grade_warm
    s = shot('s004', 'party', None, room='room', cam=(960, 550, 1.0), hand=.9); b = put(s, 'bobbie', 760, 'mws', right=True, mood='grin', z=2); g = put(s, 'gus', 1290, 'mws', mood='sleepy', z=1.8, dy=-10); g.arm('R', 0, (.28, -.2, 1, 0), 0, 'hold'); g.chew(0, 9); b.arm('L', 0, 'shrug', 0, 'open'); b.arm('L', 1.4, 'pocket', .4, 'relax'); b.look(0, toward(b, g), 0); g.look(0, toward(g, b), 0)
    hat = lambda a, cl: (lambda c, t: partyhat(c, a, t, cl)); s.draw(2.1, hat(b, (214, 96, 70))); s.draw(1.9, hat(g, (90, 130, 170))); s.sfx(0, 'busy-market-crowd-murmur-walla-01', .22); t = s.say(b, .35, 'b004'); b.nod(1.1, .3); g.nod(t - .4, .25, .5); b.mood(t + .1, 'smile', .5); s.tail = .25; s.grade = grade_warm
    s = shot('s005', 'party', None, room='head', cam=(960, 540, 1.0), hand=.4); s.items.clear(); s.bg('party', scale=2.6, x=960, y=420, blur=8); b = put(s, 'bobbie', 960, 'cu', right=True, mood='smile', noarm='LR', act=.5); s.draw(2.1, hat(b, (214, 96, 70))); b.look(0, -.4, 0, head=.3); b.look(1.0, .02, .0, d=.1, head=.5); b.mood(.9, 'neutral', 1.); b.mood(2.4, 'hollow', 1.2); t = s.say(b, 1.5, 'b005'); s.move(0, 960, 470, 1.32, t + 1.2, 'soft'); s.sfx(-.2, 'busy-market-crowd-murmur-walla-01|under', .3); s.sfx(1.2, 'underwater', .5); s.sfx(t - .8, 'swell', .4); s.tail = .7; s.grade = lambda c, t: (wash(c, tuple(lerp(np.array((255, 238, 214)), np.array((150, 190, 206)), smooth((t - 1) / 2.5))), 1.), vignette(c, .36 + .4 * smooth((t - 1) / 2.5)))
    # ------------------------------------------------ from below
    hole = dict(x=HOLE[0], y=HOLE[1]); s = shot('s006', 'underice', None, room='under', cam=(HOLE[0], HOLE[1], 1.9), hand=1.8); s.move(0, (HOLE[0] + 960) / 2, (HOLE[1] + 540) / 2, 1.35, 6)
    KB = tex(f'{ART}/prop/p_kid_back.png')[0]
    def lift(c, t):                                                          # her own shape, going up without her
        x, y = HOLE; u = smooth((t - .6) / 2.4); D = (20, 38, 48); a = 4 * math.sin(t * 2.2); k = 250 / KB.height() * (1 - .5 * u); dy = 48 - 40 * u; c.save(); c.saveLayer(None, skia.Paint(Alphaf=1 - smooth((t - 1.9) / 1.0), ImageFilter=skia.ImageFilters.Blur(2.2 + 7 * u, 2.2 + 7 * u)))
        ho = skia.Path(); ho.addPoly(pts([(x - 172, y - 42), (x - 60, y - 96), (x + 70, y - 100), (x + 176, y - 36), (x + 186, y + 40), (x + 60, y + 230), (x - 80, y + 230), (x - 182, y + 30)]), True); c.clipPath(ho, skia.ClipOp.kIntersect, True)
        for q in (-1, 1):                                                    # two pairs of sleeves from the bright side, hooked under her arms
            b = 4 * math.sin(t * 2.6 + q); gx, gy = x + q * 41, y + dy + 26; P = [(x + q * 122, y - 190), (x + q * 96, (y - 120 + gy) / 2 + b), (gx + q * 12, gy)]; c.drawPath(taper(P, 46, 1, .66), fill(D)); hand(c, (gx + q * 13, gy - 14), -q * 38, 'fist', q, .78, D, 1)
        c.save(); c.translate(x, y + dy); c.rotate(a); c.scale(k, k); c.drawImage(KB, -KB.width() / 2, -KB.height() * .3, SMP, skia.Paint(ColorFilter=skia.ColorFilters.Blend(col(D), skia.BlendMode.kSrcIn))); c.restore(); c.drawPaint(skia.Paint(BlendMode=skia.BlendMode.kDstIn, Shader=skia.GradientShader.MakeLinear([skia.Point(x, y - 104), skia.Point(x, y - 12)], [col((0, 0, 0), 0), col((0, 0, 0), 255)]))); c.restore(); c.restore()
    s.draw(1, lift); s.over(lambda c, t: glow(c, 960, 500, 620, (196, 232, 236), .3)); s.over(bubbles); s.say(None, .7, 'b006|under'); s.sfx(0, 'underwater', .7); s.sfx(0, 'drone_low', .4); s.tail = .9
    s = shot('s007', 'underice', None, room='under', cam=(960, 520, 1.12), hand=1.4); s.move(0, 960, 540, 1.0, 7); T = LIP.get('b007', {}).get('dur', 4.); tt = .8 + T
    shut = lambda t: smooth((t - tt - .5) / 1.6)
    s.over(lambda c, t: (glow(c, HOLE[0], HOLE[1], 700, (196, 232, 236), .3 * (1 - shut(t))), bubbles(c, t)))
    def me(c, t):                                                            # it was never her memory of being saved
        cl = [(150, 78, 40), (176, 92, 46), (128, 64, 34)]; e = smooth(t / 3.0); y = lerp(1420, 1130, e)
        for i in range(17): hairlock(c, 330 + i * 78 + 20 * math.sin(i * 2.3), y + 34 * math.sin(i * 1.9), 520 + 130 * math.sin(i * 1.3), -math.pi / 2 + (i - 8) * .1, t, 62, cl[i % 3], i * 1.7)
        r = smooth((t - tt + 1.9) / 1.8); hx, hy = lerp(1560, 1400, r), lerp(1500, 700, r); P = [(hx + 330, hy + 640), (hx + 150, hy + 330), (hx, hy)]; c.drawPath(taper(P, 214, 1, .8), fill(INKC)); c.drawPath(taper(P, 194, 1, .8), fill((54, 84, 66))); c.save(); c.translate(hx, hy); c.rotate(-24 + 3 * math.sin(t * 1.4)); mit = spline([(-74, 40), (-84, -60), (-64, -160), (0, -196), (62, -160), (78, -70), (120, -120), (152, -92), (124, -10), (76, 44)], True, .9); c.drawPath(mit, fill((158, 48, 48))); c.drawPath(mit, line(9)); c.drawRoundRect(skia.Rect.MakeLTRB(-86, 26, 86, 78), 18, 18, fill((178, 62, 58))); c.drawRoundRect(skia.Rect.MakeLTRB(-86, 26, 86, 78), 18, 18, line(8)); c.restore(); c.drawPaint(skia.Paint(Color=col((10, 40, 50), 90)))
    s.over(me); s.over(lambda c, t: darkness(c, [(HOLE[0], HOLE[1], 900 * (1 - shut(t)) + 1, 800 * (1 - shut(t)) + 1, 0, .1)], .25 + .75 * shut(t))); s.say(None, .8, 'b007|under'); s.sfx(-3, 'underwater', .7); [s.sfx(tt + .5 + i * .42, 'sack-drop-01|under', .8) for i in range(4)]; s.sfx(tt + 2.2, 'boom', .9); s.dur = tt + 3.1
    title(); bedroom()
HOLE = [1000, 342]
def partyhat(c, a, t, cl):
    x, y, h, st = a.state(t); b = a.b; k = h / b.H; p = b.neckpos(st) + np.array(st.get('hoff', (0, 0))); tl = math.radians(st['tilt'] + (st['lean'] + st['bend']) * .55); hd = b.head; o = (np.array(hd.map([(hd.c[0] + 30, hd.d.get('crown', hd.c[1] - hd.r[1] * 1.75))], st['head'])[0]) - hd.d['pivot']) * b.hs; q = p + np.array([o[0] * math.cos(tl) - o[1] * math.sin(tl), o[0] * math.sin(tl) + o[1] * math.cos(tl)]) - b.ground; q = q * k; c.save(); c.translate(float(x + (-q[0] if a.flip else q[0])), float(y + q[1])); c.rotate(float(math.degrees(-tl if a.flip else tl) + (10 if a.flip else -8))); z = h / 1230.; c.scale(z, z); P = skia.Path(); P.addPoly(pts([(-62, 22), (0, -128), (62, 22)]), True); c.drawPath(P, fill(cl)); c.save(); c.clipPath(P); [c.drawCircle(u, v, 11, fill((250, 236, 200))) for u, v in ((-24, 0), (18, -14), (-4, -48), (10, -86))]; c.restore(); c.drawPath(P, line(6)); c.drawCircle(0, -132, 15, fill((250, 236, 200))); c.drawCircle(0, -132, 15, line(5)); c.restore()
def bubbles(c, t, n=26, seed=9):
    r = np.random.RandomState(seed)
    for i in range(n): z = 2 + 9 * r.rand() ** 2; x = r.rand() * W + 16 * math.sin(t * 1.4 + i); y = (r.rand() * (H + 200) - t * (60 + 9 * z)) % (H + 200) - 100; c.drawCircle(float(x), float(y), float(z), line(1.8, (206, 236, 240), 120))
# ================================================ TITLE
SIGN = dict(x=1500, y=352, w=600, h=290, rot=-4, px=1506, py=812, pw=270, ph=56)
def title():
    def T(id, bg, d, a, b, fogk=.5, **k): s = shot(id, bg, d, room='out', cam=a, hand=.3); s.move(0, *b, d + .3, 'lin'); s.over(lambda c, t: fog(c, t, fogk, seed=3, y0=200)); s.grade = lambda c, t: (wash(c, (222, 230, 234), 1.), vignette(c, .4)); return s
    s = T('s101', 'town_road', 3.3, (900, 560, 1.0), (980, 545, 1.06), .7); s.fadein = .8; s.over(lambda c, t: leaves(c, t, 7)); s.draw(1, lambda c, t: signtext(c, t, 0)); credit(s, .8, 3.0, 'A TOWN IN MAINE', 420, 300)
    s = T('s102', 'mitten', 3.1, (960, 560, 1.18), (960, 560, 1.06), .25); s.over(lambda c, t: rain(c, t, 60, .2))
    s = T('s103', 'main_street', 3.3, (900, 540, 1.04), (1010, 540, 1.08), .7); s.over(lambda c, t: leaves(c, t, 9))
    s = T('s104', 'corkboard', 3.4, (960, 560, 1.0), (960, 480, 1.22), 0.); s.draw(1, lambda c, t: plaque(c))
    s = T('s105', 'mill', 3.2, (960, 520, 1.0), (960, 500, 1.08), .7)
    s = T('s106', 'sign_close', 5.6, (960, 500, 1.0), (960, 600, 1.1), .6); s.draw(.9, lambda c, t: [text(c, a, 960, y, f, z, (232, 226, 206), al, align=.5, track=k) for a, y, f, z, k, al in (('WELCOME TO', 142, 'signr', 58, 8, 225), ('DERRY', 330, 'sign', 212, 16, 235))]); s.draw(1, title_sign); s.over(lambda c, t: leaves(c, t, 6)); s.over(lambda c, t: wash(c, tuple(lerp(np.array((255., 255, 255)), np.array((90., 100, 120)), smooth((t - 3.6) / 1.4))), 1.)); s.fadeout = .7; s.sfx(.4, 'creak3', .22); s.sfx(2.9, 'creak3', .16)
TS = dict(y=396, x=960, w=1000, h=250, L=165)
def title_sign(c, t):
    """the little board under WELCOME TO DERRY, swinging on two chains; somebody repaints the year"""
    g = TS; w, h, L = g['w'], g['h'], g['L']; a = 2.1 * math.exp(-t * .16) * math.sin(t * 1.75 + .6); dx = L * math.sin(math.radians(a * 2.2)); c.save(); c.translate(g['x'], g['y'])
    for sd in (-1, 1):
        x0 = sd * w * .37; x1 = x0 + dx; y1 = L + sd * w * .37 * math.sin(math.radians(a)); n = 7; ang = math.degrees(math.atan2(x1 - x0, y1))
        for i in range(n):
            u = (i + .5) / n; c.save(); c.translate(x0 + (x1 - x0) * u, y1 * u); c.rotate(-ang); r = skia.Rect.MakeLTRB(-11, -L / n * .68, 11, L / n * .68) if i % 2 else skia.Rect.MakeLTRB(-4.5, -L / n * .68, 4.5, L / n * .68); c.drawRoundRect(r, 10 if i % 2 else 4, 10 if i % 2 else 4, line(13)); c.drawRoundRect(r, 10 if i % 2 else 4, 10 if i % 2 else 4, line(6, (126, 128, 132))); c.restore()
    c.translate(dx, L); c.rotate(a); P = skia.Path(); r = np.random.RandomState(4); e = [(-w / 2 + w * i / 14, 2.4 * r.randn()) for i in range(15)]; f = [(w / 2 - w * i / 14, h + 2.4 * r.randn()) for i in range(15)]; P.addPoly(pts(e + f), True); Q = skia.Path(P); Q.offset(9, 11); c.drawPath(Q, fill((52, 44, 42))); c.drawPath(P, fill((226, 224, 212))); c.save(); c.clipPath(P); c.drawRect(skia.Rect.MakeLTRB(-w / 2, h - 34, w / 2, h), fill((150, 146, 140), 90))
    for i in range(34): x = (r.rand() - .5) * w; y = r.rand() * h; l = 40 + 190 * r.rand(); c.drawPath(taper([(x, y), (x + l * .5, y + 3 * r.randn()), (x + l, y + 3 * r.randn())], 2.6, .1, .1, 12), fill((120, 116, 110), 130))
    for i in range(9): x = (r.rand() - .5) * w; c.drawPath(taper([(x, h), (x + 2, h - 20 - 50 * r.rand())], 9, 1, .1, 8), fill((132, 104, 78), 70))
    text(c, 'NOBODY MISSING', 0, h * .55, 'sign', 104, (42, 38, 42), align=.5, track=4); text(c, 'SINCE', -88, h * .86, 'signr', 46, (42, 38, 42), align=.5, track=4); c.drawRect(skia.Rect.MakeLTRB(-10, h * .67, 162, h * .9), fill((236, 235, 226))); text(c, '1911', 76, h * .86, 'signr', 46, (120, 34, 30), align=.5, track=4); c.restore(); c.drawPath(P, line(8))
    for sd in (-1, 1): c.drawCircle(sd * w * .37, 13, 9, fill((92, 94, 98))); c.drawCircle(sd * w * .37, 13, 9, line(5))
    c.restore()
def credit(s, a, b, tx, x, y): pass
def plaque(c): x, y = PLQ; r = skia.Rect.MakeLTRB(x - 270, y - 40, x + 270, y + 40); c.drawRoundRect(r, 8, 8, fill((226, 214, 178))); c.drawRoundRect(r, 8, 8, line(6)); text(c, 'MISSING PERSONS', x, y + 17, 'sign', 50, align=.5, track=1)
PLQ = (928, 112)
def signtext(c, t, big):
    g = SIGN; c.save(); c.translate(g['x'], g['y']); c.rotate(g['rot']); text(c, 'WELCOME TO', 0, -g['h'] * .2, 'signr', g['h'] * .17, (236, 232, 214), align=.5, track=3); text(c, 'DERRY', 0, g['h'] * .2, 'sign', g['h'] * .42, (236, 232, 214), align=.5, track=6); text(c, 'MAINE', 0, g['h'] * .39, 'signr', g['h'] * .13, (236, 232, 214), align=.5, track=5); c.restore()
    c.save(); c.translate(g['px'], g['py']); c.rotate(3.2); text(c, 'NOBODY MISSING', 0, g['ph'] * .02, 'sign', g['ph'] * .52, (40, 34, 32), align=.5, track=1.5); text(c, 'SINCE 1911', 0, g['ph'] * .36, 'signr', g['ph'] * .26, (40, 34, 32), align=.5, track=2); c.restore()
# ================================================ BEDROOM
def bedroom():
    from scn.s8 import tee
    s = shot('s201', 'bedroom', None, room='room', cam=(960, 560, 1.12), hand=.5); s.move(0, 960, 545, 1.0, 5); s.fadein = .5; b = put(s, 'bobbie', 1020, 'full', view='34', right=True, mood='hollow', z=2, scale=.86, dy=-6); b.arm('L', 0, (.3, -.1, 1, 0), 0, 'pinch'); b.look(0, -.6, .1); s.sfx(0, 'birds1', .12); s.sfx(0, 'room', .2); t = 1.0; s.cues.append((t, 'v:m001|far', 1.5, -.5, 'V')); T = t + LIP.get('m001', {}).get('dur', 3.); b.mood(t + 1.1, 'worried', .3); b.look(t + .4, .7 * -1, -.2); b.arm('L', t + 1.2, 'rest', .4, 'relax'); s.dur = T + .35; s.grade = grade_day
    s = shot('s202', None, None, room='room', hand=.5); s.bg('bedroom', scale=2.6, x=700, y=420, blur=7); b = put(s, 'bobbie', 960, 'cu', right=True, mood='worried', noarm='LR'); b.look(0, -.5, -.1); t = s.say(b, .25, 'b010'); s.cues.append((t + .5, 'v:m002|far', 1.5, -.5, 'V')); T = t + .5 + LIP.get('m002', {}).get('dur', 2.8); b.mood(T - .7, 'hollow', .6); b.look(T - .3, -.05, .3, d=.3); s.sfx(T - .7, 'underwater', .25); s.dur = T + 1.1; s.move(0, 960, 500, 1.13, T + 1); s.grade = grade_day
    s = shot('s203', 'bedroom', None, room='room', cam=(960, 560, 1.05), hand=.6); s.cues.append((.2, 'v:m003|far', 1.5, -.5, 'V')); T = .2 + LIP.get('m003', {}).get('dur', 2.6); b = put(s, 'bobbie', 1100, 'full', view='side', right=False, mood='deadpan', z=2, scale=.86, dy=-6); b.walk(.9, 2.3, 760); b.set(2.32, .1, lean=9); b.set(2.5, .4, lean=0); s.sfx(1., 'steps_wood', .3); s.sfx(2.25, 'cereal', .8); b.mood(2.3, 'shock', .1); s.dur = 3.1; s.grade = grade_day
    s = shot('s204', 'bedroom_floor', None, room='room', cam=(930, 800, 1.42), hand=.5); s.move(0, 900, 850, 1.6, 2.4); t = s.say(None, .7, 'b011'); u = lambda q: 1 - smooth((q - t - .25) / .3)
    def toss(c, q):
        if q > t + .25: z = u(q); c.save(); c.translate(870 + 420 * z, 905 - 620 * z); c.rotate(-50 * z); c.scale(.62 + .25 * z, lerp(.27, .8, z)); c.skew(-.35 * (1 - z), 0); tee(c, z, q); c.restore()
    s.draw(1, toss); s.sfx(t + .45, 'cloth1', .5); s.sfx(t + 1.3, 'steps_wood', .3, .4); s.sfx(t + 2.0, 'door-close-01', .4, .5); s.dur = t + 2.3; s.grade = grade_day
