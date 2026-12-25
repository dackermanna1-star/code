"""The test. Two hands, one machine, a rail and a window."""
from engine import *
from act1 import city

REST_R, REST_L = (-120, 392), (120, 392)        # frame-left hand is the person's right
UP_R, UP_L = (-262, -196), (262, -196)
def mixp(a, b, k): return tuple(lerp(x, y, k) for x, y in zip(a, b))

def study(c, t, door=False, dark=0.0):
    sky(c, [(0, mix("#2A3268", INK, dark)), (.7, mix("#574A80", INK, dark)), (1, mix("#6B5488", INK, dark))])
    glow(c, 960, 260, 900, AMBER, .16)
    # wall clock and door
    rect(c, 1420, 210, 330, 900, "#232A55", r=6); rect(c, 1446, 238, 278, 860, "#2C3566", r=4); rect(c, 1476, 280, 218, 250, "#262E5C", r=4); circ(c, 1482, 690, 14, "#C9A05F")
    circ(c, 380, 300, 104, "#1D2450"); circ(c, 380, 300, 92, "#E9DFD6"); 
    for i in range(12): a = i * math.pi / 6; line(c, 380 + 74 * math.cos(a), 300 + 74 * math.sin(a), 380 + 84 * math.cos(a), 300 + 84 * math.sin(a), INK, 4, .8)
    a = math.floor(t) * math.pi / 30 + .1 * math.exp(-8 * (t % 1)) * math.sin(40 * (t % 1)); line(c, 380, 300, 380 + 72 * math.sin(a), 300 - 72 * math.cos(a), CORAL, 3); line(c, 380, 300, 404, 262, INK, 8); line(c, 380, 300, 344, 330, INK, 6)

def desk(c, y=880):
    rect(c, -400, y, W + 800, 46, lin(0, y, 0, y + 46, [(0, "#B98468"), (.3, "#8A5B50"), (1, "#5E3D42")])); rect(c, -400, y + 46, W + 800, 500, "#3A2A44")

@scene("t1", -1.1, 1.3)
def the_test(c, T):
    z = lerp(1.0, 1.07, ease5(T.t, 0, 22)); c.save(); camera(c, 960, 560, z)
    study(c, T.g); q3, q4, sep = T.b("t3"), T.b("t4"), T.b("t5")
    see = ease(T.w("t2", "look"), -.1, .9); gl = ease5(q3, -.7, .35); ar = ease5(q4, .15, 1.2)
    apart = ease5(sep, 1.2, 5.2); diss = ease(T.w("t5", "what"), -.3, 1.9)
    bx, by, s = 960, 470, 1.0
    if see > 0 and diss < 1:
        with layer(c, .82 * see * (1 - diss)):
            with layer(c, 1, tint=CYAN):
                bust(c, bx + 250 * apart, by - 6, s, YOU, T.g + .6, look=(.5 * gl, -.2), brow=.3, hands=[REST_R, mixp(REST_L, UP_L, gl)])
    if diss > 0:
        r = random.Random(8)
        for i in range(170):
            x, y = r.gauss(bx + 250, 120), r.gauss(by + 120, 190); v = r.uniform(.4, 1.3); circ(c, x + 210 * diss * v, y - 260 * diss * v, 4.2 * (1 - diss) + 1, CYAN, .8 * (1 - diss) * ease(diss, 0, .12))
    bust(c, bx - 250 * apart, by, s, YOU, T.g, look=(.6 * bump(q3, -.5, 2.0, .4) - .5 * ar, .1 - .3 * ar), brow=.35 + .4 * ar, mouth=.25 * ar, hands=[mixp(REST_R, UP_R, ar), REST_L], blink=bump(T.b("t2"), 2.2, 2.5, .1))
    tear = ease(sep, .2, 1.6) * (1 - diss)
    if tear > .01:
        pts = [(960 + 26 * math.sin(i * 2.3 + math.floor(T.g * 9) * .7) * (.4 + .6 * (i % 2)), 60 + i * 64) for i in range(14)]
        c.drawPath(partial(poly(pts, False), tear), stroke(CORAL, 4, .9 * tear)); glow(c, 960, 460, 330, CORAL, .16 * tear)
    desk(c); cd = T.w("t2", "raise")
    ring(c, 380, 300, 146, lit=30 - 30 * prog(cd, 0, q4 and max(.1, cd - q4 + .2)), a=.85 * ease(cd, -.6, .2) * (1 - ease(q4, 1, 2)), color=AMBER)
    c.restore()

# ------------------------------------------------------------------ the contrarian
def bulb(c, x, y, s, on, a=1.0):
    with at(c, x, y, s):
        if on > .01: glow(c, 0, -60, 330, AMBER, .75 * on * a); glow(c, 0, -60, 130, "#FFF1CC", .8 * on * a)
        c.drawPath(path('M', -26, 6, 'C', -28, -24, -62, -40, -62, -78, 'C', -62, -118, -34, -140, 0, -140, 'C', 34, -140, 62, -118, 62, -78, 'C', 62, -40, 28, -24, 26, 6, close=True), fill(mix("#3A4478", "#FFE7B0", on), a))
        c.drawPath(path('M', -20, -4, 'L', -14, -64, 'L', -4, -48, 'L', 4, -64, 'L', 14, -48, 'L', 20, -64, 'L', 20, -4), stroke(mix("#6F7898", "#FFFFFF", on), 4, a))
        for i in range(3): rect(c, -26 + i * 2, 8 + i * 12, 52 - i * 4, 9, "#9BA8D8", a, r=4)

def pcard(c, x, y, lit, s=1.0, a=1.0, bad=0.0, rot=0.0):
    with at(c, x, y, s, rot):
        rect(c, -74, -96, 154, 200, INK, .3 * a, r=14); rect(c, -80, -104, 160, 208, mix(CYAN, "#FFFFFF", .55), a, r=14); rect(c, -80, -104, 160, 208, stroke(TEAL, 4, a), r=14)
        circ(c, 0, -14, 40, "#F4B25C" if lit else "#2C3566", a); rect(c, -15, 26, 30, 24, "#5B69A6", a, r=5)
        if lit:
            for i in range(8): an = i * math.pi / 4; line(c, 54 * math.cos(an), -14 + 54 * math.sin(an), 66 * math.cos(an), -14 + 66 * math.sin(an), EMBER, 5, a)
        if bad > 0: c.drawPath(partial(path('M', -62, -86, 'L', 62, 86), clamp(bad * 2)), stroke(CORAL, 13, a)); c.drawPath(partial(path('M', 62, -86, 'L', -62, 86), clamp(bad * 2 - 1)), stroke(CORAL, 13, a))

def cycles(T):
    """(start, seen, lit?) for each prediction card"""
    a, b, d = T.b("t7"), T.w("t7", "dark"), T.w("t7", "There") ; g = T.g
    out = [(g - a - .9, True), (g - T.w("t7", "sees", 1) - .9, False)]
    for i in range(9): out.append((g - d + i * .62 + .1, i % 2 == 0))
    return out

@scene("t6", -.8, 1.0)
def machine(c, T):
    sky(c, [(0, "#1B2350"), (.7, "#3A3A74"), (1, "#554A84")]); rect(c, -300, 830, W + 600, 500, lin(0, 830, 0, H, [(0, "#2A2F62"), (1, "#171B3E")]))
    glow(c, 1080, 700, 900, VIOLET, .4)
    cyc = cycles(T); g = T.g; lit = 0.0; look = 0.0
    for i, (s, l) in enumerate(cyc):
        fast = i > 1; dr = 1.1 if not fast else .3; q = g - s
        nxt = cyc[i + 1][0] + (1.1 if i + 1 < 2 else .3) if i + 1 < len(cyc) else 1e9
        if s + dr <= g < nxt: lit = ease(q, dr, dr + .18) * (0 if l else 1)
        elif g >= nxt: lit = 0
    if T.b("t7") < 0: lit = .5 + .5 * math.sin(T.t * 2.2) if T.w("t6", "lamp") > -.4 else 0
    # belt
    rect(c, -100, 790, 960, 26, "#141A3C", r=13)
    for i in range(12): x = (i * 84 + T.g * 60) % 1000 - 80; circ(c, x if x < 850 else 850, 803, 8, "#4A5590")
    # body
    x, y = 1080, 830
    rect(c, x - 210, y - 330, 420, 330, lin(x - 210, 0, x + 210, 0, [(0, "#7E8CC4"), (1, "#4A5590")]), r=34); rect(c, x - 210, y - 60, 420, 60, "#33406E", r=20)
    rect(c, x - 92, y - 372, 184, 52, "#33406E", r=14); bulb(c, x, y - 388, 1.45, lit)
    # the eye
    ex, ey = x - 100, y - 200; circ(c, ex, ey, 74, "#232A55"); circ(c, ex, ey, 60, "#F3EBDD")
    near = min([abs(g - s - .9) for s, _ in cyc] + [9]); lk = clamp(1.6 - near); circ(c, ex - 24 * lk + 14 * (1 - lk) * wob(g, 2), ey + 10 * lk, 29, "#2F929C"); circ(c, ex - 28 * lk + 14 * (1 - lk) * wob(g, 2), ey + 11 * lk, 14, INK); circ(c, ex - 34 * lk, ey, 5, "#FFFFFF")
    bl = bump((g % 4.1), 0, .22, .1); rect(c, ex - 76, ey - 76, 152, 76 * bl + 2, "#5E6CA8", bl, r=20)
    # the lever
    th = lerp(-.5, .5, lit); lx, ly = x + 110, y - 150; rect(c, lx - 46, ly - 14, 92, 28, "#232A55", r=14); line(c, lx, ly, lx + 96 * math.sin(th), ly - 96 * math.cos(th), "#C9CFE6", 13); circ(c, lx + 96 * math.sin(th), ly - 96 * math.cos(th), 21, CORAL)
    for i in range(4): circ(c, x + 50 + i * 40, y - 30, 7, mix("#5B69A6", AMBER, lit if i % 2 else 1 - lit))
    # cards ride in and are proved wrong
    for i, (s, l) in enumerate(cyc):
        q = g - s; fast = i > 1; dr = 1.1 if not fast else .3
        if q < 0: continue
        cx = lerp(-120, 740, eout(q, 0, dr * .95)); done = ease(q, dr + .5 if not fast else dr + .12, dr + 1.1 if not fast else dr + .3)
        fall = max(0, q - (dr + 2.0 if not fast else dr + .34)); yy = 686 + 900 * fall * fall; a = 1
        if yy > 1300: continue
        pcard(c, cx - 60 * fall, yy, l, .95, a, done, -.9 * fall)

@scene("t8", -.3, 1.1)
def inside_head(c, T):
    """The same lamp, a different housing."""
    sky(c, [(0, "#141A40"), (1, "#3E3768")]); stars(c, T.g, 80, 51, .3); z = lerp(1.08, 1.0, ease5(T.t, 0, 7)); c.save(); camera(c, 960, 540, z)
    on = .5 + .5 * math.tanh(6 * math.sin(T.g * 1.9)); k = ease(T.w("t8", "you"), -.5, .8); glow(c, 930, 480, 620, AMBER, .22 * on)
    with at(c, 960, 640, 2.2):
        c.drawPath(path('M', -190, 330, 'C', -170, 200, -90, 190, -44, 160, 'L', 50, 150, 'C', 120, 200, 160, 220, 180, 330, close=True), fill(mix("#33406E", "#D98E3F", k)))
        head(c, 0, 0, 150, {**YOU, "skin": mix("#5E6CA8", YOU["skin"], k), "hair": mix("#33406E", YOU["hair"], k)}, "side", eyes=k > .6, look=(.3, 0), blink=bump(T.g % 3.7, 0, .24, .1))
    circ(c, 915, 520, 128, "#141A3C", .85); bulb(c, 915, 570, 1.05, on)
    circ(c, 915, 520, 128, stroke("#7E8CC4", 5, .7)); c.restore()

@scene("t9", -.5, 1.0)
def fork(c, T):
    sky(c, [(0, "#10173A"), (1, "#33326A")]); stars(c, T.g, 140, 52, .5)
    k = ease5(T.t, .3, 2.2); s = ease5(T.w("t9", "two"), -.4, 1.8)
    line(c, -20, 540, lerp(-20, 760, k), 540, BONE, 5, .9); glow(c, lerp(-20, 760, k), 540, 170, AMBER, .7 * (1 - s) + .2)
    a = path('M', 760, 540, 'C', 980, 540, 1000, 300, 1240, 300, 'L', 1980, 300); b = path('M', 760, 540, 'C', 980, 540, 1000, 780, 1240, 780, 'L', 1980, 780)
    if s > 0:
        c.drawPath(partial(a, s), stroke(BONE, 5, .9)); c.drawPath(partial(b, s), stroke(BONE, 5, .9, dash=(3, 16)))
        for i in range(10):
            x = 1290 + i * 70
            if 760 + 1240 * s > x: line(c, x, 280, x, 320, BONE, 5, .6)

# ------------------------------------------------------------------ the rail
def trolley(c, x, y, s, pal, up, t, tint=None):
    with at(c, x, y, s):
        for wx in (-52, 52): circ(c, wx, -16, 17, "#1B2142"); circ(c, wx, -16, 6, "#7E8CC4"); line(c, wx, -16, wx + 15 * math.cos(t * 5), -16 + 15 * math.sin(t * 5), "#7E8CC4", 4)
        rect(c, -88, -48, 176, 20, "#5E3D42", r=5)
    walker(c, x, y - 46 * s, s, pal, 0, stride=0, arm=(lerp(8, 58, up), lerp(-112, -300, up)))

@scene("t10", -.4, 1.0)
def rail(c, T):
    """Everything the pale figure does, the solid one will do, in the same place."""
    sky(c, [(0, "#24306A"), (.62, "#A97F9E"), (1, "#E8A87C")]); glow(c, 1500, 640, 620, "#FFD9A3", .4); circ(c, 1500, 640, 62, "#FFE7C2", .9)
    v = 150; g = T.t; cam = v * g
    hills(c, 690, 54, 61, "#8F6E98", dx=cam * .12, freq=1.2); hills(c, 770, 40, 62, "#5F5088", dx=cam * .3); hills(c, 850, 20, 63, "#34346A", dx=cam * .6, bottom=1200)
    y = 900; rect(c, -10, y, W + 20, 8, "#C9CFE6"); rect(c, -10, y + 8, W + 20, 300, "#1D2248")
    for i in range(26): x = (i * 84 - cam) % (26 * 84) - 100; rect(c, x, y + 10, 46, 13, "#6A4A4E", r=3)
    for i in range(-2, 40):                 # posts mark where each gesture happens
        px = i * 420 + 300 - cam
        if -60 < px < W + 60: rect(c, px - 5, y - 210, 10, 210, "#232A55"); circ(c, px, y - 218, 13, AMBER if px < 640 else CYAN, .9); glow(c, px, y - 218, 70, AMBER if px < 640 else CYAN, .5)
    lag = 3.4; X = 640
    def up(world): u = ((world - 300 + 210) % 420) - 210; return smooth(1 - abs(u) / 110) if abs(u) < 110 else 0
    gx = X + v * lag
    with layer(c, .8, tint=CYAN): trolley(c, gx, y, 1.35, YOU, up(cam + gx), T.g + lag)
    trolley(c, X, y, 1.35, YOU, up(cam + X), T.g)

BP0, BC, BA, BB, BEND = (190, 300), (930, 560), (1560, 860), (1330, 235), (470, 1010)
@scene("t11", -.3, 1.2)
def billiard(c, T):
    """A ball that causes its own past, consistently."""
    sky(c, [(0, "#0F3B46"), (1, "#0C2838")]); rect(c, -30, -30, W + 60, 62, "#5E3D42"); rect(c, -30, H - 32, W + 60, 62, "#5E3D42"); rect(c, -30, -30, 62, H + 60, "#5E3D42"); rect(c, W - 32, -30, 62, H + 60, "#5E3D42")
    glow(c, 960, 480, 1000, TEAL, .35); loop = T.b("t12") > 3.4
    for (x, y), k, sg in ((BA, "#7A6AC8", 1), (BB, "#7A6AC8", -1)):
        glow(c, x, y, 230, k, .6)
        for i in range(6): r = 98 - i * 15; c.drawArc(skia.Rect.MakeLTRB(x - r, y - r, x + r, y + r), (T.g * 60 * sg + i * 50) % 360, 285, False, stroke(mix(k, BLACK, i / 6.5), 14, .95))
        circ(c, x, y, 22, BLACK)
    per = 7.2; q = max(0, T.w("t11", "billiard") - .3); u = (q % per) / per * 6.4
    pre, post = poly([BP0, BC], False), poly([BC, BA], False); old1, old2 = poly([BB, BC], False), poly([BC, BEND], False)
    first = q < per; ap = 1 if not first else 0
    c.drawPath(poly([BP0, BC, (BC[0] + (BC[0] - BP0[0]) * .95, BC[1] + (BC[1] - BP0[1]) * .95)], False), stroke(BONE, 2.4, .22, dash=(3, 12)))
    lp = ease(T.w("t12", "nudges"), -.4, 1.0)
    for p, k in ((post, AMBER), (old1, CYAN)): c.drawPath(p, stroke(k, 3, .22 + .6 * lp))
    if lp > 0: c.drawPath(path('M', *BA, 'C', 1880, 640, 1800, 300, *BB), stroke("#A99BFF", 3, .7 * lp, dash=(4, 14, -T.g * 40)))
    def ball(p, k, col_, hi, a):
        x, y, _ = along(p, k); circ(c, x + 9, y + 13, 33, BLACK, .3 * a); circ(c, x, y, 33, rad(x - 11, y - 13, 52, [(0, hi), (.5, col_), (1, mix(col_, INK, .45))], a=a)); 
    v = u
    if v < 2: ball(pre, v / 2, EMBER, "#FFD9A3", 1)
    elif v < 4.1: k = (v - 2) / 2.1; ball(post, k, EMBER, "#FFD9A3", 1 - ease(k, .93, 1))
    if 1.0 < v < 2: ball(old1, v - 1, "#4DB6C0", "#D8FBFB", ease(v, 1.0, 1.12))
    elif 2 <= v < 5: ball(old2, eout((v - 2) / 3), "#4DB6C0", "#D8FBFB", 1 - ease(v, 4.2, 5))
    hitk = v - 2
    if 0 < hitk < .7: ripples(c, BC[0], BC[1], hitk * .9, "#FFFFFF", (1 - hitk / .7), 1, 20, 160, 1, 6)
    tr = ease(T.w("t12", "trap"), -1.2, .2)
    if tr > 0:                       # the closed loop, on its own
        wash(c, "#0A1C2A", .55 * tr); L = curve([BC, ((BC[0] + BA[0]) / 2, (BC[1] + BA[1]) / 2 + 10), BA, (1800, 520), BB, ((BB[0] + BC[0]) / 2 - 10, (BB[1] + BC[1]) / 2)], True)
        c.drawPath(L, stroke(CORAL, 5, .9 * tr)); 
        for i in range(3): x, y, _ = along(L, (T.g * .16 + i / 3) % 1); circ(c, x, y, 13, BONE, tr); glow(c, x, y, 90, CORAL, .7 * tr)

@scene("t13", -.5, 1.0)
def rail_name(c, T):
    sky(c, [(0, "#1B2350"), (.5, "#6B5488"), (.56, "#C98BA6"), (1, "#2A2A5C")]); vy = 590; glow(c, 960, vy, 700, "#FFD9A3", .5)
    c.drawRect(skia.Rect.MakeLTRB(-900, vy, W + 900, H + 900), lin(0, vy, 0, H, [(0, "#54477F"), (1, "#191C44")]))
    for i in range(46, -1, -1):
        z = (i - (T.g * 1.5) % 1) * .2 + .42
        if z < .3: continue
        s = 1 / z; y = vy + 200 * s; w = 330 * s
        if y < H + 80: rect(c, 960 - w, y, 2 * w, 30 * s, mix("#54477F", "#2A2140", clamp(s)), 1, r=4 * s)
    for sx in (-1, 1): c.drawPath(poly([(960, vy), (960 + sx * 640, H + 140), (960 + sx * 690, H + 140)]), lin(0, vy, 0, H, [(0, "#FFE7C2"), (1, "#9BA8D8")]))
    text(c, "the rail", 960, 330, 128, BONE, ease(T.w("t13", "rail"), -.25, .7), wght=200, track=.06)

# ------------------------------------------------------------------ the window
def futures(k0, seed, x, y, reach=1100, n=9):
    r = random.Random(seed); out = []
    for i in range(n):
        a = lerp(-.62, .5, (i + r.random() * .5) / n); pts = [(x, y)]; xx, yy = x, y
        for q in range(5): xx += reach / 5 * math.cos(a); yy += reach / 5 * math.sin(a); a += r.uniform(-.24, .24); pts.append((xx, yy))
        out.append(curve(pts))
    return out

@scene("t14", -.4, 1.1)
def window_kind(c, T):
    """What is ahead rearranges itself every time you move."""
    sky(c, [(0, "#0E1536"), (.7, "#2F3470"), (1, "#5A4E8C")]); stars(c, T.g, 200, 71, .6)
    steps = [0, T.w("t14", "act") - .1, T.w("t14", "new") - .2]; st = 0; mv = 0
    for i, s in enumerate(steps[1:]): mv += ease5(s, 0, .9); st += 1 if s > 0 else 0
    x, y = 330 + 130 * mv, 720 - 30 * mv
    hills(c, 860, 20, 72, "#1B1F4A"); 
    since = T.t if st == 0 else steps[st]
    for gen in (st - 1, st):
        if gen < 0: continue
        age = (T.t if gen == 0 else steps[gen]); fade = 1.0 if gen == st else 1 - ease(steps[st], 0, .8)
        gxx, gyy = 330 + 130 * gen, 720 - 30 * gen; paths = futures(0, 30 + gen * 7, gxx + 30, gyy - 60); best = (4, 2, 6)[gen % 3]; gr = eout(age, .1, 2.2)
        for i, p in enumerate(paths):
            if gen == st: c.drawPath(partial(p, gr), stroke(CYAN, 7 if i == best else 2.4, (.95 if i == best else .28)))
            else:
                for q in range(26):
                    px, py, _ = along(p, q / 25); d = 1 - fade; circ(c, px + 40 * d * math.sin(q * 9 + i), py - 90 * d * (.5 + (q * 37 % 10) / 10), 3.4 if i == best else 2, CYAN, fade * (.9 if i == best else .35))
            if i == best and gen == st: ex, ey, _ = along(p, gr); glow(c, ex, ey, 130, CYAN, .7); circ(c, ex, ey, 11, "#FFFFFF", .95)
    glow(c, x, y - 80, 300, AMBER, .3); walker(c, x, 872 - 8 * mv, .95, YOU, mv * .9, stride=1 - abs(2 * (mv % 1) - 1) if 0 < mv % 1 < 1 else 0)
    fr = ease5(T.b("t15"), -.7, .9)                    # and a frame comes down round it
    if fr > 0:
        wash(c, INK, .35 * fr); m = lerp(-80, 0, fr); fx, fy, fw, fh = 420 - m, 150 - m, 1080 + 2 * m, 700 + 2 * m; k = "#C9CFE6"
        for a in ((fx, fy, fw, 14), (fx, fy + fh, fw + 14, 14), (fx, fy, 14, fh), (fx + fw, fy, 14, fh), (fx + fw / 2, fy, 10, fh), (fx, fy + fh / 2, fw, 10)): rect(c, *a, k, .9 * fr, r=3)
        text(c, "the window", 960, 1000, 104, BONE, ease(T.w("t15", "window"), -.3, .6), wght=200, track=.06)

@scene("t16", -.5, 1.1)
def no_other_hand(c, T):
    """On the rail, the wrong hand never quite gets there."""
    c.save(); camera(c, 960, 560, lerp(1.04, 1.12, ease5(T.t, 0, 16))); study(c, T.g, dark=.28)
    kn = T.w("t16", "knocked"); tw = T.w("t16", "simply"); lift = .34 * ease(T.t, 1.0, 2.8) * (1 - ease(kn, .2, 1.0)) + .22 * ease(T.w("t16", "bothers"), -.6, .8) * (1 - ease5(tw, .1, 1.6)); lf = ease5(T.w("t16", "didnt"), -.9, 1.4)
    if kn > -.1:
        for i in range(3):
            q = kn - i * .28
            if 0 < q < .8: ripples(c, 1580, 560, q * 1.1, AMBER, 1 - q / .8, 1, 20, 170, 1, 6)
    with layer(c, .8 * (1 - ease(lf, .75, 1))):
        with layer(c, 1, tint=CYAN): bust(c, 960, 464, 1, YOU, T.g + .6, hands=[REST_R, UP_L], brow=0)
    d = bump(kn, 0, 2.2, .4)
    bust(c, 960, 470, 1, YOU, T.g, look=(.9 * d - .3 * (lift > .03) * (1 - d), 0), brow=.3 + .5 * lift - .5 * lf, mouth=-.1, hands=[mixp(REST_R, UP_R, lift), mixp(REST_L, UP_L, lf)], blink=bump(tw, .9, 1.4, .2))
    desk(c); c.restore()

@scene("t17", -.4, 1.1)
def choose_window(c, T):
    """Set one of them aside. Open the other."""
    sky(c, [(0, "#10173A"), (1, "#2B2A5E")]); stars(c, T.g, 120, 81, .4); o = ease5(T.w("t17", "window"), -1.4, 1.3); rl = 1 - .85 * ease(T.w("t17", "now"), -.4, 1.0)
    with layer(c, rl):
        for i in range(9): rect(c, 250, 250 + i * 66, 440, 20, "#5F5088", .8, r=4)
        for x in (330, 590): rect(c, x, 220, 16, 640, "#C9CFE6", r=4)
    x, y, w, h = 1130, 210, 560, 640
    glow(c, x + w / 2, y + h / 2, 760, WARM, .55 * o)
    rect(c, x - 18, y - 18, w + 36, h + 36, "#C9CFE6", r=6); rect(c, x, y, w, h, lin(0, y, 0, y + h, [(0, mix("#1B2350", "#A9CDEB", o)), (.7, mix("#33326A", "#FCE3C4", o)), (1, mix("#33326A", "#FFD39B", o))]))
    with clip(c, skia.Rect.MakeXYWH(x, y, w, h)): hills(c, y + 520, 26, 82, mix("#232450", "#A9B6D8", o), bottom=y + h + 9, x0=x - 60, x1=x + w + 60, freq=2); hills(c, y + 580, 20, 83, mix("#1B1F4A", "#7FB08E", o), bottom=y + h + 9, x0=x - 60, x1=x + w + 60, freq=2)
    for sg in (-1, 1):                    # casements swinging
        cx = x if sg < 0 else x + w; pw = (w / 2) * math.cos(o * 1.35); q = 60 * math.sin(o * 1.35)
        P = poly([(cx, y), (cx - sg * pw, y - q), (cx - sg * pw, y + h + q), (cx, y + h)]); c.drawPath(P, fill("#DCE9F5", .10)); c.drawPath(P, stroke("#C9CFE6", 11))
choose_window.iris = (1410, 530)
