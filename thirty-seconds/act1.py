"""Cold open, discovery, physics."""
from engine import *

# ------------------------------------------------------------------ the kitchen
EDGE, TOP, FLOOR = 1204, 742, 1012
def kitchen(c, t, night=0.0, lampon=1.0, view=None, wind=1.0):
    """The room the film begins and ends in. Table edge at x=EDGE."""
    wall = [(0, mix("#26315F", "#0D1330", night)), (1, mix("#4C4A78", "#1A2048", night))]
    sky(c, wall)
    # tiles
    for y in range(470, 742, 54):
        line(c, 0, y, W, y, "#FFFFFF", 1.4, .035)
        for x in range(0 if (y // 54) % 2 else 54, W, 108): line(c, x, y, x, y + 54, "#FFFFFF", 1.4, .03)
    # window and what is outside it
    wx, wy, ww, wh = 210, 120, 520, 400
    R = window(c, wx, wy, ww, wh, [(0, mix("#6F7FC4", "#141B40", night)), (.55, mix("#E3A3A0", "#2B2F62", night)), (1, mix("#FFD39B", "#4A4378", night))])
    with clip(c, R):
        if night > .3: stars(c, t, 60, 9, (night - .3) * 1.1, y1=wy + 260, x0=wx, x1=wx + ww)
        glow(c, wx + 400, wy + 330, 260, WARM, .5 * (1 - night)); circ(c, wx + 400, wy + 338, 30, WARM, .95 * (1 - night) )
        for k, (cc, yy, sd) in enumerate((("#8A6BA0", 372, 3), ("#5A4E8C", 410, 8), ("#33366B", 446, 5))):
            hills(c, wy + yy - 40, 16, sd, mix(cc, "#10163A", night), bottom=wy + wh + 10, x0=wx - 60, x1=wx + ww + 60, freq=3)
        for k in range(9):  # far lit windows
            circ(c, wx + 40 + k * 57 + (k * 37) % 19, wy + 372 + (k * 53) % 22, 2.4, WARM, .5 + .5 * night * abs(math.sin(k + t * .2)))
    window_bars(c, wx, wy, ww, wh, frame=mix("#232C58", "#10163A", night))
    # curtains, breathing
    for s, x0 in ((1, wx - 40), (-1, wx + ww + 40)):
        sw = 10 * wob(t * .6, 2 + s) * wind
        p = path('M', x0 - s * 26, wy - 44, 'L', x0 + s * 118, wy - 44, 'C', x0 + s * (112 + sw), wy + 160, x0 + s * (70 - sw), wy + 330, x0 + s * (92 + sw * 1.8), wy + 474, 'L', x0 - s * 26, wy + 474, close=True)
        c.drawPath(p, lin(x0 - 60, 0, x0 + 100, 0, [(0, mix("#A8788F", "#2C2A58", night), .95), (.5, mix("#C798A2", "#3A3568", night), .95), (1, mix("#94678A", "#26254F", night), .95)]))
        for q in (18, 48, 78): line(c, x0 + s * q, wy - 40, x0 + s * (q * .8 + sw), wy + 470, INK, 3, .10)
    rect(c, wx - 90, wy - 56, ww + 180, 13, mix("#1C2446", "#0B1022", night), r=6)
    # shelf
    rect(c, 1390, 330, 400, 14, mix("#6A4A5E", "#1F2145", night), r=4)
    for x, w, h, k in ((1420, 52, 74, "#D98E6A"), (1482, 52, 74, "#8A9CC8"), (1544, 52, 74, "#E5D2B8")): rect(c, x, 330 - h, w, h, mix(k, "#20264E", .25 + .55 * night), r=9); rect(c, x + 5, 330 - h - 10, w - 10, 12, mix("#4A3B55", "#171C3E", night), r=4)
    for k in range(4): rect(c, 1640 + k * 24, 330 - 92 + (k % 2) * 12, 20, 92 - (k % 2) * 12, mix(("#5B69A6", "#A65C6B", "#4D8E98", "#C9A05F")[k], "#151A3A", .3 + .5 * night), r=3)
    # plant on the shelf
    for q in range(7):
        a = -math.pi / 2 + (q - 3) * .32 + .03 * wob(t, q); L = 84 - abs(q - 3) * 7
        c.drawPath(path('M', 1762, 296, 'Q', 1762 + math.cos(a) * L * .5 - 6, 296 + math.sin(a) * L * .7, 1762 + math.cos(a) * L, 296 + math.sin(a) * L), stroke(mix("#4D8E7A", "#16203F", .1 + .6 * night), 9))
    rect(c, 1738, 288, 48, 42, mix("#C98BA6", "#20264E", .2 + .6 * night), r=8)
    # floor
    rect(c, -200, 930, W + 400, 400, lin(0, 930, 0, H, [(0, mix("#2A2C58", "#0E1330", night)), (1, mix("#171B3E", "#080B1C", night))]))
    line(c, 0, 930, W, 930, "#FFFFFF", 2, .05)
    # chair behind the table
    ch = mix("#3A2F52", "#121737", night)
    for x in (300, 470): rect(c, x, 560, 20, 400, ch, r=8)
    for y in (580, 640, 700): rect(c, 300, y, 190, 20, ch, r=8)
    table(c, -80, TOP, EDGE + 80, 34, mix("#8A5B50", "#2A2550", night * .8), ly=FLOOR + 30)
    if lampon: beam_lamp(c, t, lampon)
    else: lamp(c, 860, 210, 1.0, 0, shade="#232A55")

def beam_lamp(c, t, on):
    lamp(c, 860, 210, 1.0, on, shade="#3A4478"); glow(c, 860, TOP + 4, 620, AMBER, .22 * on, sy=.16)

def bowl(c, x, y, night=0):
    for dx, k in ((-34, "#D9664F"), (8, "#E8A24A"), (40, "#C94F4F")): circ(c, x + dx, y - 62, 30, mix(k, INK, .1 + .6 * night))
    c.drawPath(path('M', x - 92, y - 58, 'Q', x - 78, y, x - 26, y, 'L', x + 26, y, 'Q', x + 78, y, x + 92, y - 58, close=True), fill(mix("#7E8CC4", INK, .15 + .55 * night)))

def buzz(tt):
    """phone buzzes in the last ten seconds; returns (on, nudges so far)"""
    on = 0.0; n = 0.0
    for s in (20.4, 23.0, 25.6, 28.2):
        if s < tt < s + 1.2: on = 1.0
        n += clamp((tt - s) / 1.2)
    return on, n

FALL = 30.0
def glass_state(tt):
    """x, y, rot of the falling glass, tt seconds after 'In thirty seconds'."""
    on, n = buzz(tt); x = 1118 + 15.5 * n + (1.3 * math.sin(tt * 190) if on else 0)
    if tt < FALL - .55: return x, TOP, 0.0
    if tt < FALL: k = ein(tt, FALL - .55, FALL); return x + 10 * k, TOP - 4 * k, .5 * k
    u = tt - FALL; return x + 10 + 92 * u, TOP - 4 + 40 * u + 175 * u * u, .5 + 1.25 * u
HIT = 1.0
SHARDS = None
def shards():
    global SHARDS
    if SHARDS is None:
        r = random.Random(4); SHARDS = []
        for i in range(34):
            a = r.uniform(-2.9, -.25); v = r.uniform(120, 620); sz = r.uniform(7, 30); n = r.choice((3, 3, 4))
            poly_ = [(math.cos(q * 2 * math.pi / n + r.uniform(-.4, .4)) * sz * r.uniform(.6, 1.2), math.sin(q * 2 * math.pi / n + r.uniform(-.4, .4)) * sz * r.uniform(.5, 1.1)) for q in range(n)]
            SHARDS.append((math.cos(a) * v, math.sin(a) * v, poly_, r.uniform(-5, 5), r.uniform(0, 9), r.uniform(.2, 1)))
    return SHARDS

def shard_pos(s, u, x0, y0):
    vx, vy, p, w, ph, z = s; g = 1500; T_ = -2 * vy / g; e = 0; rot = ph + w * min(u, T_) * 1.3
    if u < T_: x, y = vx * u, vy * u + .5 * g * u * u
    else:
        x = vx * T_ + vx * .16 * (1 - math.exp(-(u - T_) * 5)); y = -abs(vy) * .22 * max(0, math.sin(min((u - T_) * 7, math.pi))) * .25
    return x0 + x, y0 + y + 26 * z * min(1, u * 3), rot

@scene("c1", -4.0)
def cold_open(c, T):
    tt = T.b("c1"); x, y, rot = glass_state(min(tt, FALL + HIT)); hit = tt - FALL - HIT
    foc = ease5(T.b("c3"), 0, 9); z = lerp(1.0, 1.10, ease(T.g, 0, 8)) + .75 * foc
    dive = ease5(tt, FALL + .1, FALL + 1.25); up = T.k("c5", .2, 5)
    cx = lerp(960, 1080, foc) + 50 * dive; cy = lerp(540, 640, foc) + 205 * dive - 0 * up
    c.save(); camera(c, cx, cy, z)
    kitchen(c, T.g); bowl(c, 560, TOP); phone(c, 985 + (1.6 * math.sin(tt * 170) if buzz(tt)[0] else 0), TOP, 1.0, lit=buzz(tt)[0])
    dim = .80 * T.k("c4", 0, 4) * (1 - .25 * ease(hit, 0, 1)); wash(c, INK, dim)
    if dim > .1:
        glow(c, x, y - 70, 520, AMBER, .16 * dim); line(c, 700, TOP + 1, EDGE, TOP + 1, WARM, 2, .5 * dim)
        if buzz(tt)[0]: phone(c, 985 + 1.6 * math.sin(tt * 170), TOP, 1.0, lit=1)
    # the future in the kitchen: a pale glass that keeps falling
    gk = T.k("c3", 6.2, 1.6) * (1 - ease(tt, FALL - 1.6, FALL - .4))
    if gk > .01:
        for q in range(2):
            u = ((tt * .34 + q * .5) % 1.0) * 2.0
            gx, gy, gr = glass_state(FALL - .55 + u * .775); al = gk * math.sin(math.pi * clamp(u / 2)) * .75
            glass(c, gx, gy, 1.0, gr, a=al, ghost=True)
        pts = [glass_state(FALL + i * .1)[:2] for i in range(11)]
        c.drawPath(curve([(a, b - 60) for a, b in pts]), stroke(CYAN, 2, .4 * gk, dash=(3, 12, -tt * 20)))
    ra = ease(tt, .2, 2.0) * (1 - ease(tt, FALL, FALL + .5))
    ring(c, x, TOP - 78, 150, lit=30 - clamp(tt, 0, 30), color=AMBER, a=.75 * ra, gl=.08)
    if hit < 0: glass(c, x, y, 1.0, rot, tilt=rot * .55)
    else:
        fx, fy = glass_state(FALL + HIT)[0], FLOOR
        sp = eout(hit, 0, 1.6); lift = ease(T.b("c5"), .3, 6.0)
        c.drawOval(skia.Rect.MakeLTRB(fx - 190 * sp, fy + 2 - 6 * sp, fx + 260 * sp, fy + 10 + 26 * sp), lin(0, fy - 6, 0, fy + 36, [(0, "#C7DAF2", .34 * (1 - lift)), (1, "#6C86C2", .20 * (1 - lift))]))
        for i, s in enumerate(shards()):
            sx, sy, sr = shard_pos(s, hit, fx, fy); L = lift * (300 + 900 * s[5]) * (.4 + lift)
            with at(c, sx + (sx - fx) * lift * .8, sy - L, 1 - .55 * lift, sr + lift * s[3]):
                c.drawPath(poly(s[2]), fill("#DCE9F5", lerp(.42, .95, lift))); c.drawPath(poly(s[2]), stroke("#FFFFFF", 1.6, .8))
        if hit < .5:
            for i in range(18):
                a = -math.pi * (.08 + .84 * i / 17); v = 260 + (i * 97) % 240; u = hit
                circ(c, fx + math.cos(a) * v * u, fy + math.sin(a) * v * u + 700 * u * u, 5 - 7 * u, "#DCE9F5", .8)
    c.restore()
    wash(c, INK, .93 * T.k("c5", 1.2, 4.2))

@scene("c5", 3.4, 2.2)
def title(c, T):
    sky(c, [(0, "#0A0E20"), (.6, "#121838"), (1, "#232450")])
    u = T.t; r = random.Random(4)
    stars(c, T.g, 240, 12, ease(u, 0, 3), color="#DCE9F5")
    for i, s in enumerate(shards()):  # the shards, risen
        k = eout(u, 0, 6); x = 960 + (s[0] * 1.9) * (.7 + .5 * k); y = 1000 - 860 * s[5] - 160 * k
        with at(c, x, y, .55 - .25 * k, s[4] + u * s[3] * .12):
            c.drawPath(poly(s[2]), fill("#DCE9F5", .8 * (1 - ease(u, 5, 9)) + .12)); glow(c, 0, 0, 46, "#DCE9F5", .3 * (1 - k * .5))
    q = T.w("c5", "thirty") ; a = ease(q, 0, 1.4) * (1 - ease(T.left, 1.6, .2))
    ring(c, W / 2, 470, lerp(208, 236, ease(q, 0, 8)), lit=30 * eout(q, 0, 2.2), color=AMBER, a=a, gl=.12)
    text(c, "THIRTY SECONDS", W / 2, 492, 58, BONE, a, wght=200, track=.0 + .02) if False else None
    text(c, "THIRTY", W / 2, 474, 46, BONE, a, wght=300, track=.34); text(c, "SECONDS", W / 2, 528, 30, BONE, a * .8, wght=300, track=.40)

# ------------------------------------------------------------------ discovery
def wallphone(c, x, y, s=1.0, lift=0.0, t=0, a=1.0):
    with at(c, x, y, s):
        rect(c, -62, -104, 124, 214, "#B2504A", a, r=26); rect(c, -62, -104, 124, 60, "#C9635A", a, r=26)
        for i in range(12): circ(c, -30 + (i % 3) * 30, 2 + (i // 3) * 25, 7.5, "#F3DCC8", .9 * a)
        c.drawPath(path('M', -46, 104, 'C', -70, 190, -10, 200, -28, 250, 'C', -40, 300, 40, 300, 22, 236, 'C', 10, 190, 60, 180, 46, 104), stroke("#7C3438", 7, a))
        with at(c, 0, -84 - lift, 1, .02 * math.sin(t * 60) if lift else 0):
            rect(c, -92, -26, 184, 34, "#8F3B3D", a, r=17); rect(c, -96, -22, 52, 48, "#8F3B3D", a, r=16); rect(c, 44, -22, 52, 48, "#8F3B3D", a, r=16)

def morning_room(c, t, warm=1.0):
    sky(c, [(0, "#6C7FC0"), (.6, "#A99BC4"), (1, "#C9A5B4")])
    rect(c, -300, 0, W + 600, H, lin(0, 0, W, 0, [(0, INDIGO, .55), (.4, INDIGO, .10), (1, INDIGO, .5)]))
    wx, wy, ww, wh = 430, 90, 620, 470
    R = window(c, wx, wy, ww, wh, [(0, "#9CC3E6"), (.6, "#F2D3C0"), (1, "#FFE4B8")], frame="#E9DDE4")
    with clip(c, R):
        glow(c, wx + 130, wy + 300, 380, "#FFF1CC", .45); circ(c, wx + 130, wy + 300, 40, "#FFF6DF")
        hills(c, wy + 380, 22, 4, "#A9B6D8", bottom=wy + wh + 9, x0=wx - 50, x1=wx + ww + 60, freq=2.4); hills(c, wy + 426, 18, 6, "#7F93BD", bottom=wy + wh + 9, x0=wx - 50, x1=wx + ww + 60, freq=3)
        for k in range(3):
            bx = wx + (t * 26 + k * 220) % (ww + 100) - 50; by = wy + 120 + k * 34 + 8 * math.sin(t + k); f = 9 * math.sin(t * 7 + k * 2)
            c.drawPath(path('M', bx - 15, by - f, 'Q', bx - 6, by - 7, bx, by, 'Q', bx + 6, by - 7, bx + 15, by - f), stroke("#4A5A8C", 3.4, .8))
    window_bars(c, wx, wy, ww, wh, frame="#E9DDE4")
    beam(c, wx + 330, wy + 300, 190, 1420, 1240, 430, "#FFE9C0", .16)
    motes(c, t, 46, 21, .6, "#FFF1CC", (500, 100, 1000, 800))

@scene("d1", -1.6, 2.0)
def sink(c, T):
    u = T.t; z = lerp(1.16, 1.0, ease5(u, 0, 13)); sh = T.k("d2", -.6, 3.0)
    c.save(); camera(c, lerp(840, 1010, sh), lerp(520, 540, sh), z)
    morning_room(c, T.g)
    # counter, tap, basin
    rect(c, -100, 742, W + 400, 460, lin(0, 742, 0, H, [(0, "#4B5796"), (1, "#2F386E")]))
    for x in range(-60, 2200, 330): rect(c, x, 800, 300, 330, "#FFFFFF", .05, r=8); circ(c, x + 268, 940, 9, "#E9DDE4", .7)
    rect(c, -100, 720, W + 400, 34, "#EFE3DE", r=4); rect(c, 560, 704, 330, 22, "#C9CFE6", r=6)
    c.drawPath(path('M', 760, 704, 'L', 760, 620, 'Q', 760, 582, 722, 582, 'Q', 690, 582, 690, 612), stroke("#D5DAEE", 17))
    run = 1 - T.k("d2", 3.0, .5)
    if run > .02: rect(c, 684, 618, 12, 90, "#DCEBFA", .7 * run, r=6)
    # plates
    for k in range(5): c.drawArc(skia.Rect.MakeXYWH(330 + k * 26, 610, 100, 112), 180, 180, False, stroke(mix("#F3EBDD", "#8A9CC8", k * .12), 9))
    # the phone, on the wall to the right
    px, py = 1500, 420; heard = T.w("d2", "phone") + .1; real = T.w("d3", "rings")
    ha = bump(heard, 0, 3.0, .4)
    if ha > .01:
        ripples(c, px, py, T.g, CYAN, .85 * ha, 3, 90, 330, 1.1, 6)
        with layer(c, .55 * ha, tint=CYAN): wallphone(c, px + 7 * math.sin(T.g * 50), py - 5, 1.12, lift=8, t=T.g)
    ra = ease(real, 0, .25)
    if ra > .01: ripples(c, px, py, T.g, AMBER, .95 * ra, 3, 90, 360, 1.1, 7); glow(c, px, py, 420, AMBER, .25 * ra)
    wallphone(c, px, py, 1.12, lift=9 * ra * abs(math.sin(T.g * 24)), t=T.g if ra else 0)
    # you
    turn = ease(T.w("d2", "turn"), 0, .55) - ease(T.b("d3"), .2, .75) + ease(real, .25, .75); sq = abs(math.cos(math.pi * clamp(turn)))
    wash_ = math.sin(T.g * 5) * 4 * run
    with at(c, 800, 1080, 2.45 * max(sq, .06), 0, 2.45):
        if turn < .5: standing_back(c, 0, 0, 1, YOU, T.g, arms=((-34 + wash_, -158), (30 - wash_, -160)) if run > .3 else ((-30, -140), (30, -146)))
        else: standing_front(c, 0, 0, 1, YOU, T.g, look=(.9, -.1), brow=.7, mouth=-.1, blink=bump(T.w("d2", "isnt"), .4, .7, .1))
    c.restore()

@scene("d4", -.9, 1.0)
def days(c, T):
    """Four days, each with an echo before the event."""
    sky(c, [(0, "#1B2350"), (1, "#54477F")]); stars(c, T.g, 70, 5, .3)
    lab = ("MON", "TUE", "WED", "THU"); e3 = T.w("d4", "third"); ill = ease(T.w("d4", "think"), -.3, .9)
    for i in range(4):
        st = (0.5, 1.6, e3 + 100, 0)[0] if False else None
        k = ease(T.t, .15 + i * .22, 1.0 + i * .22); x = 210 + i * 390; y = 250 + 40 * (1 - k)
        day = [(0, mix("#8FA8E0", "#C9A5B4", i / 3)), (1, mix("#F2D3C0", "#7C5A8E", i / 3))]
        rect(c, x, y, 330, 560, lin(0, y, 0, y + 560, day, a=k), r=26)
        with clip(c, skia.Rect.MakeXYWH(x, y, 330, 560)):
            circ(c, x + 80 + i * 56, y + 130 + 46 * abs(i - 1.2), 34, "#FFF3D8", .85 * k); hills(c, y + 410, 20, i + 2, mix("#5B69A6", "#3A3568", i / 3), bottom=y + 560, x0=x - 40, x1=x + 380, freq=3)
        rect(c, x, y, 330, 560, stroke("#FFFFFF", 2, .15 * k), r=26); text(c, lab[i], x + 165, y + 528, 30, BONE, .75 * k, track=.3, wght=400)
        t0 = (1.0, 2.6, 0, 0)[i] if i < 2 else None
        q = T.b("d4") - 0.7 if i == 0 else e3 - .5 if i == 1 else e3 + .3 if i == 2 else e3 + 1.0
        a, b = ease(q, 0, .4), ease(q, .8, 1.1)
        y2 = y + 290
        if a > 0: ripples(c, x + 100, y2, T.g + i, CYAN, .7 * a, 2, 14, 62, 1.4, 3.4); circ(c, x + 100, y2, 14, CYAN, a)
        line(c, x + 122, y2, x + 122 + 88 * ease(q, .3, .9), y2, BONE, 2.4, .6 * a, dash=(2, 9))
        if b > 0: ripples(c, x + 232, y2, T.g + i, AMBER, .8 * b, 2, 14, 62, 1.4, 3.4); circ(c, x + 232, y2, 14, AMBER, b)
    if ill > .01:
        wash(c, INK, .72 * ill)
        with layer(c, ill):
            sw = 16 * math.sin(T.g * .9); 
            with layer(c, .5, SCREEN, tint=CYAN): bust(c, 960 + 60 + sw, 560, 1.25, YOU, T.g + 1, brow=.9, mouth=-.5, look=(-.6, 0), tilt=.05)
            with layer(c, .35, SCREEN, tint=CORAL): bust(c, 960 - 52 - sw * .6, 566, 1.25, YOU, T.g, brow=.9, mouth=-.5, look=(-.6, 0), tilt=-.03)
            bust(c, 960, 560, 1.25, YOU, T.g, brow=.95, mouth=-.6, look=(.2 * wob(T.g, 3), .3), tilt=.03 * wob(T.g, 1), blink=bump(T.e("d4"), -.7, -.3, .15), hands=[(-88, -60), (140, 420)])

def dogart(c, x, y, bark):
    with at(c, x, y, 1.15):
        k = "#8A5F4A"; c.drawPath(path('M', -70, 90, 'C', -90, 0, -40, -30, -10, -40, 'L', 34, 90, close=True), fill(k)); line(c, -62, 70, -104, 24 + 16 * math.sin(bark * 9), k, 15)
        with at(c, 8, -56, 1, -.22 * bark):
            c.drawOval(skia.Rect.MakeLTRB(-46, -44, 44, 40), fill(k)); rect(c, 14, -8, 66, 26, mix(k, "#FFFFFF", .08), r=12); circ(c, 78, -4, 8, INK); circ(c, 18, -14, 5, INK)
            if bark > .1: c.drawPath(path('M', 22, 20, 'L', 76, 20 + 20 * bark, 'L', 26, 30 + 14 * bark, close=True), fill("#5E3A33"))
            c.drawPath(path('M', -34, -34, 'L', -52, 24, 'L', -14, 2, close=True), fill(mix(k, INK, .4)))
        rect(c, 4, 60, 18, 34, k, r=8); rect(c, -40, 60, 18, 34, mix(k, INK, .2), r=8)

def kettleart(c, x, y, k, t):
    with at(c, x, y + 20):
        c.drawPath(path('M', -66, 70, 'C', -78, -10, -52, -64, 0, -66, 'C', 52, -64, 78, -10, 66, 70, close=True), lin(-70, 0, 70, 0, [(0, "#D5DAEE"), (1, "#7E8CC4")]))
        c.drawArc(skia.Rect.MakeXYWH(-52, -124, 104, 110), 190, 160, False, stroke("#33406E", 12)); c.drawPath(path('M', 56, -10, 'L', 104, -44, 'L', 110, -30, 'L', 66, 30, close=True), fill("#9BA8D8")); rect(c, -78, 70, 156, 14, "#33406E", r=6)
        circ(c, 0, 40, 9, mix(CORAL, "#33406E", k), 1); glow(c, 0, 40, 40, CORAL, .7 * (1 - k))
        for i in range(4):
            u = (t * .5 + i / 4) % 1; circ(c, 108 + 20 * math.sin(u * 5 + i), -44 - 90 * u, 9 + 16 * u, "#FFFFFF", .28 * (1 - u) * (1 - k))

@scene("d5", -.5, 1.0)
def notebook(c, T):
    """What the untrusting mind does: evidence."""
    sky(c, [(0, "#4A3550"), (1, "#2B2145")]); 
    for i in range(12): line(c, 0, i * 98 + 10, W, i * 98 - 16, INK, 3, .16)
    glow(c, 640, 330, 980, WARM, .34)
    c.save(); u = T.t; camera(c, 960, 540, lerp(1.10, 1.0, ease5(u, 0, 9)), lerp(-.03, 0, ease5(u, 0, 9)))
    with at(c, 160, 110, 1, -.035):
        rect(c, 14, 20, 850, 900, INK, .35, r=16); rect(c, 0, 0, 850, 900, lin(0, 0, 850, 0, [(0, "#D9CDBE"), (.06, "#F3EBDD"), (1, "#F6F0E4")]), r=12)
        for i in range(11): line(c, 60, 150 + i * 70, 800, 150 + i * 70, "#8D93B5", 1.6, .5)
        line(c, 122, 20, 122, 880, CORAL, 1.8, .5)
        hand(c, "Thursday", 150, 98, 62, "#3A4478", 1, prog(T.b("d5"), 3.2, 4.4))
        rows = (("dog, two barks", T.b("d6")), ("kettle clicks off", T.w("d6", "kettle")), ("green coat, drops keys", T.w("d6", "green")), ("lift stops, nobody in it", T.b("d7") - .4), ("rain", T.b("d7") + .5), ("wrong number", T.b("d7") + 1.3), ("someone says my name", T.b("d7") + 2.3))
        for i, (s, q) in enumerate(rows):
            y = 220 + i * 70 + (18 if False else 0); hand(c, s, 150, y, 56, "#232A55", .95, prog(q, -.2, .9))
            d = T.w("d7", "true") + i * .24 - .6; kk = prog(d, 0, .35)
            if kk > 0: c.drawPath(partial(path('M', 706, y - 18, 'L', 724, y + 2, 'L', 764, y - 44), kk), stroke("#C9772E", 7))
    # three small round windows, first in the colour of the future
    evs = [(T.w("d6", "dog"), T.w("d6", "barks")), (T.w("d6", "kettle"), T.w("d6", "clicks")), (T.w("d6", "woman"), T.w("d6", "drops"))]
    for i, (q, ev) in enumerate(evs):
        k = back(q, -.3, .5); 
        if k <= 0: continue
        x, y = 1260 + (i % 2) * 330, 220 + i * 300 - (i == 2) * 10; real = ease(T.w("d7", "watch", 1), .3 + i * .6, 1.0 + i * .6)
        with at(c, x, y, k):
            p = skia.Path(); p.addCircle(0, 0, 150); circ(c, 6, 12, 156, INK, .3)
            def art():
                c.drawRect(skia.Rect.MakeXYWH(-160, -160, 320, 320), lin(0, -150, 0, 150, [(0, "#8FA8E0"), (1, "#F2D3C0")])); rect(c, -160, 88, 320, 80, "#6F7898")
                s2 = T.w("d7", "watch", 1) - .3 - i * .6
                if i == 0: b = max(bump(ev, 0, .22, .1), bump(ev, .35, .6, .1), bump(s2, .5, .75, .1), bump(s2, .9, 1.15, .1)); dogart(c, -14, 2, b)
                elif i == 1: kettleart(c, 0, 0, max(ease(ev, 0, .1) * (1 - ease(s2, -.2, 0)), ease(s2, .6, .7)), T.g)
                else:
                    u2 = max(0, ev) if s2 < 0 else max(0, s2 - .4); pal = dict(other(3), coat="#4D9A7A", coat2="#2F6E5A", hair="#5A3A2E")
                    walker(c, -10, 100, .78, pal, 0, stride=0, hd=dict(hair="bun", look=(0, .6)), arm=(34, -140)); ky = min(-16 + 420 * u2 * u2, 92)
                    circ(c, 26, ky, 8, None or "#F4D35E", 1); c.drawLine(26, ky, 26, ky + 18 if ky < 80 else ky, stroke("#F4D35E", 5)); line(c, 26, ky, 44 if ky > 80 else 32, ky + (0 if ky > 80 else 14), "#F4D35E", 5)
            with clip(c, p):
                with layer(c, 1, tint=CYAN): art()
                if real > .01:
                    with layer(c, real): art()
            circ(c, 0, 0, 150, stroke(mix(CYAN, AMBER, real), 7))
    # pen
    pk = T.t; 
    c.restore()

@scene("d7", 3.2, .9)
def delay(c, T):
    """Pairs of echo and event, always the same distance apart."""
    sky(c, [(0, "#10173A"), (1, "#2B2A5E")]); stars(c, T.g, 60, 8, .25)
    r = random.Random(12); q = T.t; out = T.w("d8", "Never")
    gone = ease(out, 0, 1.2)
    for i in range(13):
        y = 130 + i * 64; x = 190 + r.random() * 880; a = ease(q, .1 + i * .16, .5 + i * .16); b = ease(q, .75 + i * .16, 1.1 + i * .16)
        x = lerp(x, 610, ease5(T.b("d8"), -1.6, .6)); al = 1 - .82 * gone
        circ(c, x, y, 11, CYAN, a * al); glow(c, x, y, 60, CYAN, .35 * a * al)
        line(c, x + 20, y, x + 20 + 660 * b, y, BONE, 2, .35 * a * al, dash=(2, 11)); circ(c, x + 700, y, 11, AMBER, b * al); glow(c, x + 700, y, 60, AMBER, .35 * b * al)
    k = ease(T.b("d8"), -.2, 1.2)
    ring(c, 960, 520, lerp(300, 262, k), lit=30 * eout(T.b("d8"), 0, 1.4), color=AMBER, a=k, gl=.18)
    n9, n1 = ease(T.w("d8", "twentynine"), 0, .4), ease(T.w("d8", "thirtyone"), 0, .4)
    circ(c, 960, 520, 220, "#10173A", .75 * k); text(c, "30", 960, 572, 150, BONE, k, wght=200)
    for x, s, a in ((470, "29", n9), (1450, "31", n1)):
        text(c, s, x, 566, 130, CORAL, .5 * a * (1 - ease(T.e("d8"), .3, 1.2)), wght=200); line(c, x - 100 * a, 530 + 30, x - 100 + 200 * a, 530 - 40, CORAL, 4, .8 * a * (1 - ease(T.e("d8"), .3, 1.2)))

# ------------------------------------------------------------------ physics
def earth(c, x, y, r, t=0, a=1.0):
    glow(c, x, y, r * 1.9, "#7FB2F0", .4 * a); circ(c, x, y, r, lin(x - r, y - r, x + r, y + r, [(0, "#8CC6F2"), (1, "#2E4C96")], a=a)); p = skia.Path(); p.addCircle(x, y, r)
    with clip(c, p):
        for k, (u, v, s) in enumerate(((-.5, -.3, .5), (.3, .1, .42), (-.1, .7, .4), (.9, -.5, .35))):
            X = x + ((u + 1.3 + t * .03) % 2.6 - 1.3) * r; c.drawPath(curve([(X + math.cos(q) * r * s * (1 + .28 * math.sin(q * 3 + k)), y + v * r + math.sin(q) * r * s * .7) for q in [i * .785 for i in range(8)]], True), fill("#7DBE9A", .85 * a))
        circ(c, x + r * .45, y + r * .3, r * 1.12, stroke(INK, r * .9, .28 * a))

def moon(c, x, y, r, a=1.0):
    glow(c, x, y, r * 2.4, "#DCE0F5", .28 * a); circ(c, x, y, r, lin(x - r, y - r, x + r, y + r, [(0, "#EDEAF2"), (1, "#8D93B5")], a=a))
    for u, v, s in ((-.3, -.2, .24), (.3, .3, .3), (.1, -.5, .14), (-.4, .45, .16)): circ(c, x + u * r, y + v * r, s * r, "#7A80A6", .4 * a)

@scene("p1", -1.2, 1.6, "dip")
def honest(c, T):
    """An arrow that has only ever been seen pointing one way."""
    sky(c, [(0, "#070A18"), (1, "#141A3C")]); stars(c, T.g, 220, 31, .6)
    y = 700; k = ease5(T.t, .3, 3.2); line(c, 0, y, W * k, y, BONE, 2, .35)
    for i in range(48):
        x = ((i * 90 + T.g * 46) % (W + 90)) - 45
        if x < W * k: c.drawPath(path('M', x - 9, y - 8, 'L', x, y, 'L', x - 9, y + 8), stroke(BONE, 2.2, .35))
    px = 960; walker(c, px, y - 3, .98, YOU, T.g * .6, stride=.75); glow(c, px, y - 140, 360, AMBER, .22)
    # a message trying to come back, and failing
    q = T.w("p1", "cant"); a = ease(T.b("p1"), 2.0, 3.2)
    x = lerp(1760, 1130, eout(T.b("p1"), 2.2, 5.4)); fade = 1 - ease(q, -.1, .8)
    with at(c, x, y - 320 + 8 * math.sin(T.g * 2), 1.35):
        rect(c, -46, -30, 92, 60, stroke(CYAN, 4, a * fade), r=6); c.drawPath(path('M', -44, -28, 'L', 0, 8, 'L', 44, -28), stroke(CYAN, 4, a * fade)); glow(c, 0, 0, 130, CYAN, .3 * a * fade)
        br = ease(q, -.1, 1.4)
        if br > 0:
            r = random.Random(3)
            for i in range(26): an = r.random() * 6.28; d = br * r.uniform(30, 190); circ(c, math.cos(an) * d + br * 90, math.sin(an) * d, 3.5 * (1 - br) + .5, CYAN, 1 - br)

@scene("p2", -.4, 1.2)
def light(c, T):
    """Thirty seconds of light, drawn to scale: the Moon is the second tick."""
    sky(c, [(0, "#070A18"), (1, "#171D44")]); stars(c, T.g, 260, 32, .55)
    x0, x1, y = 170, 1790, 600; sc = (x1 - x0) / 30; far = T.w("p2", "nine")
    earth(c, x0, y, 58, T.g); mx = x0 + 1.282 * sc; 
    ax = ease(T.w("p2", "light"), .2, 1.6)
    for i in range(31):
        if i / 30 <= ax: line(c, x0 + i * sc, y + 116, x0 + i * sc, y + (142 if i % 10 == 0 else 130), BONE, 2.2, .65)
    line(c, x0, y + 116, x0 + (x1 - x0) * ax, y + 116, BONE, 1.6, .35)
    for i in (10, 20, 30): text(c, f"{i} s", x0 + i * sc, y + 190, 34, BONE, .7 * ease(ax, i / 30 - .03, i / 30), wght=300)
    ms = ease(T.w("p2", "light"), .6, 1.6); moon(c, mx + 30, y - 122, 17, ms); line(c, mx + 24, y - 96, mx, y - 14, BONE, 1.4, .3 * ms); text(c, "the Moon", mx + 66, y - 112, 34, BONE, .85 * ms, align="l")
    k = ease(T.w("p2", "thirty"), 0, 3.4); lx = x0 + (x1 - x0) * k
    if T.w("p2", "thirty") > 0:
        c.drawLine(x0 + 58, y, lx, y, lin(x0, 0, lx, 0, [(0, AMBER, .05), (1, WARM, .95)]).__class__(lin(x0, 0, lx + 1, 0, [(0, AMBER, .06), (1, WARM, .95)])) if False else stroke(AMBER, 3, .55)); la = ease(T.w("p2", "thirty"), 0, .45); glow(c, lx, y, 150, WARM, .9 * la); circ(c, lx, y, 7, "#FFFFFF", la)
    text(c, "9,000,000 km", (x0 + x1) / 2, y + 296, 64, BONE, ease(far, 0, .9), wght=200, track=.08)
    # everything it brings is old: a photograph yellowing
    o = ease(T.w("p2", "old"), -1.7, .1)
    if o > .01:
        with at(c, 1560, 300 - 20 * o, 1, .06):
            rect(c, -118, -140, 236, 280, "#F3EBDD", o, r=6); rect(c, -98, -120, 196, 190, lin(0, -120, 0, 70, [(0, mix("#8FA8E0", "#C2A06A", o)), (1, mix("#F2D3C0", "#8F6B44", o))], a=o), r=3)
            with layer(c, o * .9, tint="#D9B27A"): walker(c, 0, 62, .5, OLD, 0, stride=0)

@scene("p3", -.3, 1.0)
def late_sky(c, T):
    sky(c, [(0, "#0C1230"), (.6, "#33326A"), (1, "#8A5F86")]); stars(c, T.g, 200, 33, .8, y1=760)
    s = T.w("p3", "sun"); k = ease(s, -.4, 1.2); 
    mx, my = 560, 330 + 8 * math.sin(T.g * .3); sx, sy = 1370, 760 - 170 * k
    glow(c, sx, sy, 640, EMBER, .5 * k); circ(c, sx, sy, 96, "#FFD9A3", k); moon(c, mx, my, 100)
    with layer(c, .45): moon(c, mx + 26 * T.k("p3", .6, 1.4), my - 14 * T.k("p3", .6, 1.4), 100) if False else None
    c.drawCircle(mx + 34 * T.k("p3", .8, 1.4), my - 16 * T.k("p3", .8, 1.4), 100, stroke(BONE, 2.4, .6 * T.k("p3", .8, 1.0), dash=(3, 10)))
    c.drawCircle(sx + 80 * ease(s, .4, 2), sy - 34 * ease(s, .4, 2), 96, stroke(BONE, 2.4, .7 * k, dash=(3, 10)))
    text(c, "1.3 seconds ago", mx, my + 184, 42, BONE, T.k("p3", 1.0, .8)); text(c, "8 minutes ago", sx - 20, sy - 158, 42, BONE, ease(s, .5, 1.3))
    f = hills(c, 800, 34, 14, "#3B3266"); hills(c, 870, 30, 15, "#231F4A"); walker(c, 960, f(960) + 6, .46, YOU, 0, stride=0, turn="back"); hills(c, 960, 22, 17, "#12132E")

@scene("p4", -.4, 1.1)
def assembling(c, T):
    """The present, being put together, a tenth of a second late."""
    sky(c, [(0, "#1D2450"), (1, "#3E3768")]); u = T.t
    # a room on the right, made of coloured tiles that arrive at the head on the left
    rx, ry, n, m, cs = 1150, 230, 9, 8, 66
    def room():
        c.drawRect(skia.Rect.MakeXYWH(0, 0, n * cs, m * cs), lin(0, 0, 0, m * cs, [(0, "#C98BA6"), (1, "#6E5A92")])); rect(c, 60, 70, 180, 150, lin(0, 70, 0, 220, [(0, "#9CC3E6"), (1, "#FFE4B8")]), r=4)
        rect(c, 0, 440, n * cs, 100, "#3A3568"); rect(c, 300, 330, 230, 120, "#D98E6A", r=22); rect(c, 280, 290, 60, 160, "#C47752", r=18); rect(c, 490, 290, 60, 160, "#C47752", r=18)
        line(c, 130, 450, 130, 290, "#2A2140", 7); c.drawPath(path('M', 90, 300, 'L', 110, 250, 'L', 150, 250, 'L', 170, 300, close=True), fill("#FFD9A3")); glow(c, 130, 300, 150, WARM, .5)
    c.save(); c.translate(rx, ry); rect(c, -10, -10, n * cs + 20, m * cs + 20, INK, .35, r=10); room(); c.restore()
    hx, hy = 520, 560; r0 = 1.9
    with at(c, hx, hy, r0): 
        c.drawPath(path('M', -170, 330, 'C', -160, 210, -90, 190, -40, 160, 'L', 50, 150, 'C', 110, 200, 150, 220, 160, 330, close=True), fill("#141A3A")); head(c, 0, 0, 150, {**YOU, "skin": "#1C234C", "hair": "#141A3A"}, "side", eyes=False)
    # tiles flying and landing inside the head
    bx, by, sc = hx - 170, hy - 190, .52; per = 3.6
    with at(c, bx, by, sc):
        p = skia.Path(); p.addRoundRect(skia.Rect.MakeXYWH(0, 0, n * cs, m * cs), 60, 60)
        for i in range(n):
            for j in range(m):
                h = _pts_ = ((i * 37 + j * 91) % 100) / 100; ph = (T.g / per - h * .55) % 1.0; land = ease(ph, .0, .34) 
                if land > .02:
                    with clip(c, skia.Rect.MakeXYWH(i * cs, j * cs, cs + .6, cs + .6)):
                        with layer(c, land * (1 - ease(ph, .86, 1)) * .95): room()
    for i in range(26):
        h = (i * 61 % 100) / 100; ph = (T.g / 1.5 + h) % 1.0; k = ease(ph); sy = ry + 30 + (i * 83 % (m * cs - 60)); ex, ey = hx + 262, hy - 12
        x = lerp(rx - 20, ex, k); y = lerp(sy, ey, k ** 1.6); circ(c, x, y, 5.5, mix(WARM, ROSE, h), .9 * math.sin(math.pi * ph)); 
    a = ease(T.w("p4", "tenth"), -.2, .8)
    c.drawPath(path('M', rx - 20, ry - 46, 'C', 980, 90, 760, 90, hx + 60, hy - 330), stroke(BONE, 2.4, .5 * a, dash=(3, 10, -T.g * 20))); text(c, "0.1 s", 860, 92, 60, BONE, a, wght=300)
    nb = ease(T.w("p4", "nobody"), -.6, .5) ; wash(c, INK, .55 * nb); 
    if nb > 0: ring(c, hx + 10, hy - 20, 330, 30, BONE, .25 * nb)

@scene("p5", -.4, 1.0)
def catch(c, T):
    """The hand goes to where the ball will be."""
    sky(c, [(0, "#7F93D0"), (.55, "#E0B4B4"), (1, "#FFD9A3")]); glow(c, 1500, 720, 760, "#FFF1CC", .5)
    hills(c, 720, 46, 21, "#A98BB4"); hills(c, 800, 34, 22, "#7A6AA0"); f = hills(c, 900, 14, 23, "#4A4A84")
    B = lambda s: (300 + 760 * s, 860 - 1370 * s + 1010 * s * s)      # ball flight over ~1.3 s
    q = T.w("p5", "catch") + .2; per = 3.4; s = (q % per) if q > 0 else 0; s = min(s, 1.32) if q > 0 else 0
    slow = lambda v: v
    now = clamp(s / 1.32) * 1.30; bx, by = B(now); lead = .24; gx, gy = B(min(1.30, now + lead)); tx, ty = B(1.30)
    pts = [B(i * .05) for i in range(27)]; c.drawPath(curve(pts), stroke(BONE, 2.4, .4, dash=(2, 11)))
    px = 1390; gd = 905; sc = 1.75; rk = ease(now, .25, 1.05)
    hxl, hyl = (tx - px) / sc, (ty - gd) / sc
    walker(c, px, gd, sc, YOU, 0, face=-1, stride=0, arm=(lerp(8, -hxl, rk) if False else lerp(10, -(tx - px) / sc - 14, rk), lerp(-118, (ty - gd) / sc + 2, rk)), hd=dict(look=(.6, -.6)))
    walker(c, 250, 905, 1.45, LOVE, 0, stride=0, arm=(34 + 20 * (1 - rk), lerp(-240, -150, rk)), hd=dict(hair="long", mouth=.5))
    if now < 1.29: circ(c, gx, gy, 24, stroke(CYAN, 4, .95)); glow(c, gx, gy, 90, CYAN, .4); line(c, bx, by, gx, gy, CYAN, 2.4, .7)
    circ(c, bx, by, 24, EMBER); circ(c, bx - 7, by - 8, 7, "#FFFFFF", .5)
    text(c, "where it is", bx - 44, by + 66, 36, "#2A2140", .85 * bump(q, .15, 1.15, .2), align="r", wght=400); text(c, "where it will be", gx + 46, gy - 30, 36, "#0F5560", .95 * bump(q, .15, 1.15, .2), align="l", wght=400)

@scene("p6", -.35, .9)
def turning_up(c, T):
    """The gap between ball and forecast, stretched from a flicker to half a minute."""
    sky(c, [(0, "#141A40"), (1, "#3A336C")]); stars(c, T.g, 120, 35, .45); hills(c, 860, 28, 25, "#191C44"); 
    k = ease5(T.w("p6", "turning"), -.5, 2.4); y = 560; x0 = 250; x1 = lerp(330, 1690, k)
    line(c, x0, y, x1, y, CYAN, 2.4, .55, dash=(3, 10, -T.g * 40)); n = int(lerp(0, 30, k))
    for i in range(1, n + 1): xx = x0 + (1690 - x0) * i / 30; line(c, xx, y + 36, xx, y + (58 if i % 10 == 0 else 48), BONE, 2.4, .6)
    circ(c, x0, y, 26, EMBER); glow(c, x0, y, 130, AMBER, .5); circ(c, x1, y, 26, stroke(CYAN, 4.5)); glow(c, x1, y, 170, CYAN, .5)
    v = lerp(.2, 30, k ** 2.2); text(c, f"{v:.1f} s" if v < 10 else f"{v:.0f} s", (x0 + x1) / 2 if k > .2 else x1 + 90, y - 62, lerp(34, 92, k), BONE, .95, wght=200)

def night_window_room(c, t, z=1.0):
    sky(c, [(0, "#10173A"), (1, "#1D2150")]); rect(c, 0, 850, W, 240, lin(0, 850, 0, H, [(0, "#1A1D46"), (1, "#0D1028")]))
    glow(c, 250, 480, 640, AMBER, .30); line(c, 230, 850, 230, 420, "#0B1022", 9); c.drawPath(path('M', 150, 450, 'L', 190, 330, 'L', 270, 330, 'L', 310, 450, close=True), fill("#FFD9A3")); rect(c, 180, 846, 100, 12, "#0B1022", r=5)

WIN = (720, 130, 880, 620)
def city(c, t, x, y, w, h, seed=7, a=1.0):
    r = random.Random(seed); bx = x - 20
    while bx < x + w:
        bw = r.uniform(60, 120); bh = r.uniform(.25, .62) * h; rect(c, bx, y + h - bh, bw - 6, bh + 4, mix("#1A2150", "#2C2F68", r.random()), a)
        for yy in range(int(y + h - bh + 16), int(y + h), 27):
            for xx in range(int(bx + 11), int(bx + bw - 20), 21):
                if r.random() < .32: rect(c, xx, yy, 9, 13, WARM, (.35 + .5 * r.random()) * a, r=1)
        bx += bw

@scene("p7", -.4, 1.2)
def the_rules(c, T):
    """A reflection in a window."""
    z = lerp(1.0, 1.12, ease5(T.t, 0, 18)); go = ease5(T.b("p8"), -.4, 1.8); x, y, w, h = WIN
    zz = lerp(z, W / w, go); c.save(); camera(c, lerp(960, x + w / 2, go), lerp(540, y + h / 2, go), zz)
    night_window_room(c, T.g); R = window(c, x, y, w, h, [(0, "#0F1738"), (1, "#39366E")], frame="#0C1230", fw=16)
    with clip(c, R): stars(c, T.g, 90, 41, .6, y1=y + 300, x0=x, x1=x + w); city(c, T.g, x, y, w, h)
    ref = ease(T.w("p7", "reflection"), -2.2, .4)
    with clip(c, R):
        if go > .01 and T.depth == 0:            # the film itself, thirty seconds on
            s = skia.Rect.MakeXYWH(x, y, w, h)
            with layer(c, .62 * go, SCREEN, tint=CYAN):
                c.save(); c.translate(x, y); c.scale(w / W, w / W); c.translate(0, (h / (w / W) - H) / 2); draw_at(c, T.g + 30.0, 1); c.restore()
        with layer(c, .55 * ref * (1 - go), SCREEN, tint=CYAN): bust(c, 1210, 480, 1.05, YOU, T.g, look=(-.2, 0), brow=.4)
        c.drawPath(poly([(x + 60, y + h), (x + 320, y), (x + 390, y), (x + 130, y + h)]), fill("#FFFFFF", .05))
    window_bars(c, x, y, w, h, frame="#0C1230", bars=(0, 0)); 
    if go < .92:                                 # we walk through the figure and into the glass
        with layer(c, 1 - ease(go, .42, .92)): standing_back(c, 1010, 1130, 2.6, YOU, T.g)
    c.restore()
    if go > .5: text(c, "30 s from now", W - 90, 104, 38, CYAN, .8 * ease(go, .5, 1), align="r", track=.1)
