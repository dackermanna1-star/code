"""What it would have been for. The rail again, the dark, and the last thirty seconds."""
from engine import *
from act1 import kitchen, glass_state, bowl, FALL, EDGE, TOP, FLOOR

@scene("f1", -2.0, 2.4)
def rail_again(c, T):
    """The hand goes up. It was always going to."""
    t = T.t; sky(c, [(0, "#101A3C"), (.62, "#3F4C82"), (1, "#7F6E9C")]); stars(c, T.g, 120, 61, .5, y1=420); z = lerp(1.18, 1.0, ease5(t, 0, 12)); c.save(); camera(c, 960, 600, z)
    hills(c, 720, 34, 41, "#2E3A70", freq=1.6); hills(c, 790, 20, 43, "#232C5C", freq=2.2); y = 850; up = T.w("f3", "hand"); live = T.w("f3", "living")
    rect(c, -600, y + 10, W + 1200, 600, "#161D44")
    for i in range(-8, 40): rect(c, i * 74 - (t * 62) % 74, y + 14, 44, 11, "#2C356A")
    line(c, -600, y, W + 600, y, "#AEB8DC", 5, .8); line(c, -600, y + 36, W + 600, y + 36, "#AEB8DC", 5, .55)
    k = ease5(up, -1.6, .1); k2 = ease5(up, .9, 3.0)      # first the vision of it, then the hand itself
    x = 860; rect(c, x - 150, y - 40, 300, 34, "#6A4350", r=10); [ (circ(c, x + q, y - 4, 26, "#0E1330"), circ(c, x + q, y - 4, 9, "#AEB8DC")) for q in (-92, 92)]
    with layer(c, .85 * k * (1 - .8 * ease(up, 3.0, 4.6)), tint=CYAN): walker(c, x + 34, y - 40, 1.42, YOU, 0, stride=0, arm=(lerp(28, 66, k), lerp(-120, -330, k)), hd=dict(look=(.2, -.8)))
    walker(c, x, y - 40, 1.42, YOU, 0, stride=0, arm=(lerp(28, 66, k2), lerp(-120, -330, k2)), hd=dict(look=(.25, lerp(0, -1, k)), brow=.7 * k, mouth=-.35 * k, blink=bump(T.g % 4.7, 0, .24, .1)))
    ap = ease(T.w("f3", "appointment"), -2.4, .4)      # thirty stations on the line ahead
    if ap > 0:
        for i in range(30):
            a = ease(ap, i / 40, i / 40 + .25); xx = x + 210 + i * 40 - (t * 9) % 40; line(c, xx, y - 26, xx, y - 26 - 30 * a, CYAN, 4, .75 * a * (1 - i / 34))
    c.restore()

@scene("f4", -.6, 1.6)
def guess(c, T):
    """You can move it. So it was only ever a guess."""
    sky(c, [(0, "#0C1532"), (1, "#233058")]); t = T.t; stars(c, T.g, 90, 62, .5); r = random.Random(41); g_ = T.w("f4", "guess"); z = lerp(1.0, 1.08, ease5(t, 0, 14)); x, y, w, h = 470, 130, 980, 720; k = ease(t, 0, 1.6); poke = T.w("f4", "whatever")
    c.save(); camera(c, 960, 500, z); glow(c, 960, 490, 900, CYAN, .20 * k); rect(c, x - 18, y - 18, w + 36, h + 36, "#070A1C", r=5); rect(c, x, y, w, h, lin(0, y, 0, y + h, [(0, "#123A54"), (1, "#1D5868")]))
    o = (960, 800); pick = int(max(0, poke + .6) / .9) % 7 if poke > -.6 else 3; settle = ease(g_, -.4, .8)
    with clip(c, skia.Rect.MakeXYWH(x, y, w, h)):
        for j in range(7):
            pts = [o]; a0 = -math.pi / 2 + (j - 3) * .21
            for i in range(1, 7): a0 += r.uniform(-.13, .13) + (j - 3) * .012; pts.append((pts[-1][0] + 118 * math.cos(a0), pts[-1][1] + 104 * math.sin(a0)))
            sel = j == pick; p = curve(pts); c.drawPath(partial(p, ease(t, .3 + j * .1, 2.4 + j * .1)), stroke(CYAN if sel else "#8FC7D0", 5 if sel else 2, .95 if sel else .28))
            for i, (px, py) in enumerate(pts[1:]): 
                tw = .6 + .4 * math.sin(T.g * 2 + i + j); circ(c, px, py, 8 if sel else 4.5, "#E4FBFF" if sel else "#8FC7D0", (.95 if sel else .45) * ease(t, .6 + i * .25, 1.2 + i * .25)); 
                if sel: glow(c, px, py, 60, CYAN, .5 * tw)
        # a guess is a cloud, not a point
        for i in range(260):
            a = r.gauss(-math.pi / 2, .34); d = 560 + r.gauss(0, 46); circ(c, 960 + d * math.cos(a), 800 + d * .92 * math.sin(a), 2.6, "#E4FBFF", .6 * settle * (.5 + .5 * math.sin(T.g * 1.6 + i)))
    window_bars(c, x, y, w, h, frame="#070A1C", bars=(0, 0)); c.restore(); standing_back(c, 960, 1130, 1.62, YOU, T.g)

@scene("f5", -.6, 1.5)
def not_both(c, T):
    """Two lamps on one current."""
    sky(c, [(0, "#0A0F26"), (1, "#1A1E46")]); a = ease(T.w("f5", "truth"), -.5, .6); b = ease(T.w("f5", "choice"), -.5, .6); no = T.w("f5", "version"); sw = .5 + .5 * math.sin(max(0, no + .4) * 1.15 - math.pi / 2) if no > -.4 else 0
    end = ease(T.e("f5"), -.2, 1.6); L = a * (1 - b) + sw * ease(no, -.4, .4) * 1.0; L = L * (1 - .55 * end); R_ = b * (1 - sw * ease(no, -.4, .4)); 
    for X, k, v, lab, vis in ((560, CYAN, L, "the truth", a), (1360, AMBER, R_, "the choice", b)):
        line(c, X, -60, X, 330, "#3A4274", 5); glow(c, X, 420, 560, k, .55 * v); circ(c, X, 420, 86, mix("#232A55", k, .18 + .82 * v)); circ(c, X, 420, 86, stroke(mix("#4A5490", k, v), 4)); circ(c, X, 420, 42, "#FFFFFF", .75 * v); rect(c, X - 34, 306, 68, 44, "#3A4274", r=9)
        text(c, lab, X, 640, 66, mix("#6F78A8", BONE, v), vis, wght=300); c.drawOval(skia.Rect.MakeLTRB(X - 260, 868, X + 260, 938), rad(X, 903, 260, [(0, k, .28 * v), (1, k, 0)]))
    x = 960 + 170 * (L - R_) * -1; walker(c, 960, 930, 1.0, YOU, 0, face=-1 if L > R_ else 1, stride=0, hd=dict(look=(.2, -.5), brow=.4, mouth=-.2))

def lantern(c, x, y, s, a=1.0, t=0.0): 
    f = 1 + .05 * wob(t * 3, 4); glow(c, x, y, 420 * s * f, AMBER, .55 * a); line(c, x, y - 52 * s, x, y - 30 * s, "#3A2A3A", 5 * s); rect(c, x - 20 * s, y - 32 * s, 40 * s, 8 * s, "#3A2A3A", r=3); rect(c, x - 16 * s, y - 24 * s, 32 * s, 44 * s, "#FFE1A8", a, r=7 * s); rect(c, x - 20 * s, y + 18 * s, 40 * s, 9 * s, "#3A2A3A", r=3)

@scene("f6", -.8, 2.0)
def room_for_you(c, T):
    """Making up your mind needs somewhere you can't see."""
    t = T.t; q7 = T.b("f7"); k = ease5(q7, -1.5, 9.0); z = lerp(1.55, .92, k); part = ease(T.w("f7", "blank"), -.8, 1.4); rm = ease(T.w("f7", "room"), -2.0, 2.4)
    c.drawRect(skia.Rect.MakeWH(W, H), fill("#070A18")); c.save(); camera(c, lerp(760, 960, k), lerp(690, 540, k), z)
    X, Y = 760, 842; # behind: the lit, settled past. ahead: nothing drawn at all
    rect(c, -900, -600, 1760, 2400, lin(-300, 0, 860, 0, [(0, "#4A4378"), (.55, "#2B2A5E"), (1, "#070A18")])); rect(c, -900, Y, 1760, 900, lin(-300, 0, 860, 0, [(0, "#2A2C5E"), (.6, "#191D45"), (1, "#070A18")]))
    for i in range(7):                        # what has already happened, plainly lit
        xx = X - 210 - i * 150; a = .85 - i * .06; line(c, xx, Y, xx, Y - 120 - 16 * math.sin(i * 2), "#8A86B8", 4, a * .6); circ(c, xx, Y - 132 - 16 * math.sin(i * 2), 13, WARM, a); glow(c, xx, Y - 132, 90, AMBER, .35)
    ph = 0; walker(c, X, Y, 1.0, YOU, 0, stride=0, arm=(70, -186), hd=dict(look=(.5, 0), brow=.3, mouth=lerp(-.1, .25, rm), blink=bump(T.g % 4.3, 0, .24, .1))); lantern(c, X + 74, Y - 150, .9, 1, T.g)
    c.drawOval(skia.Rect.MakeLTRB(X - 160, Y - 10, X + 330, Y + 36), rad(X + 80, Y + 10, 250, [(0, WARM, .30), (1, WARM, 0)]))
    fk = ease(T.w("f6", "choose"), -2.5, 0) * (1 - ease(T.w("f6", "wait"), -.5, 1.0))        # paths that only exist while undecided
    for j in range(5): p = curve([(X + 120, Y + 6), (X + 300, Y - 10 - 34 * (j - 2)), (X + 560, Y - 30 - 92 * (j - 2)), (X + 900, Y - 50 - 150 * (j - 2))]); c.drawPath(partial(p, fk), stroke(BONE, 3, .5 * fk, dash=(2, 12)))
    c.restore()
    if rm > 0: r = random.Random(8); [circ(c, 1050 + 850 * r.random(), 90 + 760 * r.random(), r.uniform(1, 2.4), BONE, .5 * ease(rm, r.random() * .7, 1) * (.6 + .4 * math.sin(T.g * 1.3 + i))) for i in range(120)]

@scene("e1", -1.8, 2.4)
def not_knowing(c, T):
    """A phone that hasn't rung."""
    sky(c, [(0, "#10173A"), (1, "#2B2A5E")]); t = T.t; coin = T.w("e1", "fifty-fifty"); flip = bump(coin, -.6, 7.6, .5); hurt = T.w("e1", "hurts"); lt = ease(T.w("e1", "result"), -.8, .3); ph = ease(T.w("e1", "phone"), -.6, .5); z = lerp(1.0, 1.1, ease5(t, 0, 22)); c.save(); camera(c, 960, 560, z)
    glow(c, 960, 300, 900, "#4A5AA0", .3); rect(c, -300, 820, W + 600, 500, lin(0, 820, 0, H, [(0, "#4A3550"), (1, "#1C1833")])); rect(c, -300, 820, W + 600, 4, WARM, .25)
    # an envelope, face down; a phone, dark
    with layer(c, .25 + .75 * max(lt, 0) if hurt > -9 else .25):
        with at(c, 560, 742, 1, -.02): c.drawPath(poly([(-190, 80), (190, 80), (150, 24), (-150, 24)]), fill("#F3EBDD")); c.drawPath(poly([(-150, 24), (150, 24), (0, 62)], False), stroke("#A79BB4", 3))
    wallphone_dark(c, 1360, 800, ph, T.g); bust(c, 960, 560, .92, YOU, T.g, look=(lerp(lerp(0, -.8, lt), .9, ph), .55 * max(lt, ph)), brow=.8, mouth=-.45, blink=bump(T.g % 3.7, 0, .22, .1), hands=[(-116, 262), (116, 262)])
    rect(c, -300, 820, W + 600, 500, lin(0, 820, 0, H, [(0, "#4A3550"), (1, "#1C1833")])); 
    if flip > 0:
        a = t * 5.2; sx = math.cos(a); yy = 236 - 60 * abs(math.sin(t * 1.3)); glow(c, 960, yy, 260, CORAL if sx < 0 else CYAN, .4 * flip); c.drawOval(skia.Rect.MakeLTRB(960 - 84 * abs(sx) - 3, yy - 84, 960 + 84 * abs(sx) + 3, yy + 84), fill(CORAL if sx < 0 else CYAN, flip)); 
        if abs(sx) > .35 and sx < 0:
            c.save(); c.translate(960, yy); c.scale(abs(sx), 1); c.drawPath(boltp_(0, 0, .8), fill(BONE, flip)); c.restore()
    c.restore()

def boltp_(x, y, s): 
    from act4 import boltp
    return boltp(x, y, s)

def wallphone_dark(c, x, y, k, t):
    glow(c, x, y - 40, 240, WARM, .22 * k)
    with at(c, x, y - 8, 1.25):
        c.drawPath(path('M', -110, 20, 'L', -84, -58, 'L', 84, -58, 'L', 110, 20, close=True), fill(mix("#5A2A3A", "#A65C6B", k))); circ(c, 0, -14, 31, mix("#2A2348", "#E9DFD0", k * .8))
        for i in range(10): a = i * .55 - 2.4; circ(c, 22 * math.cos(a), -14 + 22 * math.sin(a), 4, mix("#5A2A3A", "#6E3A4C", k))
        c.drawPath(path('M', -118, -62, 'C', -120, -104, 120, -104, 118, -62, 'L', 76, -62, 'C', 70, -80, -70, -80, -76, -62, close=True), fill(mix("#4A2434", "#8F4A5C", k)))

@scene("e2", -.5, 1.6)
def first_time(c, T):
    """A song. A breath before a laugh. Everyone you haven't met."""
    s = T.w("e2", "song"); l = T.w("e2", "laughs"); m = T.w("e2", "everyone"); k1 = 1 - ease(T.w("e2", "half"), -.8, .3); k3 = ease(m, -.7, .8); k2 = (1 - k1) * (1 - k3)
    sky(c, [(0, mix("#3A2348", "#0E1330", k3)), (1, mix("#A65C6B", "#33326A", k3))])
    if k1 > 0:
        with layer(c, k1):
            glow(c, 960, 540, 760, AMBER, .35); c.save(); c.translate(960, 540); circ(c, 0, 0, 330, "#15122B"); c.rotate(T.t * 200 % 360)
            for i in range(9): circ(c, 0, 0, 140 + i * 21, stroke("#3A3358", 2, .8))
            c.drawArc(skia.Rect.MakeLTRB(-280, -280, 280, 280), 20, 40, False, stroke("#8A86B8", 46, .16)); c.drawArc(skia.Rect.MakeLTRB(-280, -280, 280, 280), 200, 40, False, stroke("#8A86B8", 46, .16)); circ(c, 0, 0, 108, AMBER); rect(c, -46, -40, 92, 7, "#6E3A2C"); circ(c, 0, 0, 10, "#15122B"); c.restore()
            c.save(); c.translate(1370, 190); c.rotate(lerp(8, 27, ease5(T.t, 0, 1.4))); line(c, 0, 0, 0, 380, "#E9DFD0", 12); line(c, 0, 380, -46, 448, "#E9DFD0", 12); circ(c, 0, 0, 34, "#C9B9C6"); c.restore()
            for i in range(5): u = (T.t * .22 + i / 5) % 1; c.drawCircle(960, 540, 340 + 620 * u, stroke(WARM, 3, .55 * (1 - u) * ease(s, -1, .6)))
    if k2 > 0:
        with layer(c, k2):
            glow(c, 960, 420, 800, WARM, .3); la = ease(l, -.1, .35); br = ease(l, -1.6, -.2) * (1 - la); j = 9 * abs(math.sin(T.g * 17)) * la; bust(c, 960, 640 - 14 * br - j, 1.5, dict(other(38), coat="#4D8E98", coat2="#2F5F70", hair="#1C1730"), T.g, hair="bun", blink=1 if la > .4 else 0, brow=.3 * br, mouth=lerp(.55 * br, 1.7, la), tilt=.05 * la, look=(.2, 0))
    if k3 > 0:
        with layer(c, k3):
            stars(c, T.g, 80, 71, .6, y1=400); r = random.Random(33); q = m
            for row in range(7):
                yy = 470 + row * row * 13 + row * 14; ss = .16 + .095 * row
                for i in range(30 - row * 3):
                    x = (r.random() * (W + 300) - 150 + (T.t * (8 + 6 * row)) * (1 if (row + i) % 2 else -1)) % (W + 300) - 150; a = ease(q, r.random() * 1.6, r.random() * 1.2 + 2.0); w_ = other(row * 40 + i); walker(c, x, yy, ss, {k_: mix(v, "#33326A", .72 - .09 * row) for k_, v in w_.items()}, T.g * .7 + i * .37, face=1 if (row + i) % 2 else -1, hd=dict(hair=("long", "short", "bun")[i % 3], eyes=row > 4)); glow(c, x, yy - 200 * ss, 130 * ss + 26, AMBER, .30 * a)

@scene("e3", -.8, 2.2)
def same_dark(c, T):
    """Dark, and then not."""
    g = T.w("e3", "good"); k = ease(g, -1.4, 5.0); k2 = ease(T.b("e4"), -2, 6); sky(c, [(0, mix("#04060F", "#2B3A78", k)), (.6, mix("#060814", "#A8789C", k)), (1, mix("#080A18", "#F2B38A", k))]); stars(c, T.g, 220, 81, .9 * (1 - .75 * k), y1=700); sy = 830 - 96 * k
    glow(c, 960, 800, 1200, "#FFB98A", .55 * k); circ(c, 960, sy, 74, "#FFE7C2", k); hills(c, 742, 40, 82, mix("#05070F", "#6A5A94", k), freq=1.3); hills(c, 822, 34, 83, mix("#04060D", "#433F7C", k), freq=1.8); f = hills(c, 905, 26, 84, mix("#03040A", "#232656", k), freq=1.2)
    r = random.Random(4)                 # birds, coming out of it
    for i in range(16): t0 = .4 + r.random() * 2.2; u = max(0, g - t0) / 7; a = clamp(u * 6) * k; x, y = 960 + (r.uniform(-1, 1) * 1100) * u ** .8 + 20 * (i - 8), 760 - (300 + 330 * r.random()) * u ** .8; w_ = 7 + 15 * u; fl = math.sin(T.g * 9 + i) * .6; c.drawPath(path('M', x - w_, y - w_ * fl, 'Q', x - w_ * .3, y - w_ * .3, x, y, 'Q', x + w_ * .3, y - w_ * .3, x + w_, y - w_ * fl), stroke("#2A2348", 3.4, a))

@scene("e4", -.6, 1.8)
def small_gift(c, T):
    """Enough to catch a ball."""
    t = T.t; ca = T.w("e4", "catch"); rc = T.w("e4", "reach"); sky(c, [(0, "#4A5AA0"), (.55, "#C98BA6"), (1, "#F6C79A")]); k5 = ease5(T.b("e5"), -2.2, 5); c.save(); camera(c, lerp(960, 1160, k5), lerp(540, 610, k5), lerp(1, 1.42, k5)); glow(c, 1500, 560, 900, "#FFE1B0", .5); circ(c, 1500, 640, 66, "#FFF1D6")
    hills(c, 730, 34, 91, "#8A6BA0", freq=1.5); hills(c, 800, 22, 92, "#5F5694", freq=1.8); rect(c, -500, 880, W + 1000, 700, lin(0, 880, 0, H, [(0, "#3A3C78"), (1, "#232656")])); y = 930
    x0, y0, x1, y1 = 470, y - 330, 1276, y - 344; u = clamp((ca + 1.55) / 1.6); f = lambda u: (lerp(x0, x1, u), lerp(y0, y1, u) - 420 * 4 * u * (1 - u)); thrown = ca > -1.55; got = ca > .05; gone = ease(ca, 1.2, 2.4)
    arm = (lerp(30, 66, ease(ca, -2.3, -1.5)), lerp(-126, -226, ease(ca, -2.3, -1.5))); walker(c, 420, y, 1.4, other(21), 0, stride=0, arm=arm, hd=dict(mouth=.7, look=(.2, -.3)))
    hu = ease5(ca, -1.0, -.05); hold = ease(ca, .3, 1.5); hx, hy = lerp(30, 78, hu), lerp(-126, -238, hu); hy = lerp(hy, -190, hold); lk = f(clamp(u + .2)) if thrown and not got else (x1, y1); walker(c, 1390, y, 1.4, YOU, 0, face=-1, stride=0, arm=(hx, hy), hd=dict(mouth=.2 + .8 * ease(ca, .1, .8), look=(.2, lerp(0, -.8, bump(ca, -1.4, .1, .3))), blink=bump(T.g % 4.1, 0, .24, .1)))
    if thrown and not got:             # the small stretch of future you're allowed
        for i in range(1, 9): uu = u + .028 * i; bx, by = f(min(1, uu)); circ(c, bx, by, 11 - i * .7, CYAN, .6 * (1 - i / 9.5)) if uu < 1 else None
    bx, by = f(u) if thrown and not got else (420 + 1.4 * (arm[0] + 8), y + 1.4 * (arm[1] - 14)) if not thrown else (1390 - 1.4 * (hx + 12), y + 1.4 * (hy - 14)); glow(c, bx, by, 90, WARM, .5); circ(c, bx, by, 25, "#E8573F"); circ(c, bx - 7, by - 8, 8, "#FFD9A3", .55); c.restore()

# ------------------------------------------------------------------ the last thirty seconds
@scene("z1", -2.6, 3.0)
def last_thirty(c, T):
    """The first room. The glass is still on the edge."""
    q = T.b("z1"); left = 30 - q; c.save(); z = lerp(1.0, 1.10, ease5(q, -2, 26)); camera(c, 1010, 610, z); out = ease(q, 29.35, 29.95); lamp_ = (1 - out) * (1 + .012 * wob(T.g * 2, 5))
    kitchen(c, T.g, night=1.0, lampon=lamp_); bowl(c, 560, TOP, night=1); gx, gy, _ = glass_state(FALL - .6); glass(c, gx, gy, 1.0, 0)
    n = clamp(left, 0, 30); x, y, r = 470, 312, 122; a = ease(q, -.4, 1.2); ring(c, x, y, r, lit=math.ceil(n - 1e-6) if n > 0 else 0, color=AMBER, a=a * (1 - out), gl=.10); c.restore()
    if out > 0: wash(c, "#02030A", out)
